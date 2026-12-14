// ByteBroom: commands the page calls (scans, delete, system info) and app setup.
mod dupes;
mod fsutil;
mod junk;
// The sandbox blocks launchctl and System Events: the App Store build has no startup items.
#[cfg_attr(feature = "appstore", path = "startup_store.rs")]
mod startup;

use fsutil::{display_path, disk_size, home, is_protected, modified_secs, Progress, Walker};
use serde::Serialize;
use std::cmp::Reverse;
use std::collections::BinaryHeap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

#[derive(Default)]
struct ScanState {
    cancel: Arc<AtomicBool>,
    busy: Arc<AtomicBool>,
}

#[derive(Serialize, Clone)]
struct ProgressEvent {
    kind: &'static str,
    files: u64,
    bytes: u64,
    current: String,
    /// Duplicates only: 0 listing files, 1 comparing contents.
    phase: u64,
    done: u64,
    total: u64,
}

/// Sends the scan's counters to the page five times a second until `stop` is set.
fn report(app: AppHandle, kind: &'static str, p: Arc<Progress>, dp: Option<Arc<dupes::DupProgress>>, stop: Arc<AtomicBool>) {
    std::thread::spawn(move || {
        while !stop.load(Ordering::Relaxed) {
            let (phase, done, total) = dp
                .as_ref()
                .map(|d| (d.phase.load(Ordering::Relaxed), d.done.load(Ordering::Relaxed), d.total.load(Ordering::Relaxed)))
                .unwrap_or((0, 0, 0));
            let _ = app.emit(
                "scan-progress",
                ProgressEvent {
                    kind,
                    files: p.files.load(Ordering::Relaxed),
                    bytes: p.bytes.load(Ordering::Relaxed),
                    current: display_path(Path::new(&*p.current.lock().unwrap())),
                    phase,
                    done,
                    total,
                },
            );
            std::thread::sleep(Duration::from_millis(200));
        }
    });
}

/// Runs one scan at a time on a worker thread, with progress events and cancel.
async fn run_scan<T, F>(app: AppHandle, state: &ScanState, kind: &'static str, dup: bool, job: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce(&AtomicBool, &Progress, Option<&dupes::DupProgress>) -> T + Send + 'static,
{
    if state.busy.swap(true, Ordering::SeqCst) {
        return Err("busy".into());
    }
    state.cancel.store(false, Ordering::SeqCst);
    let cancel = state.cancel.clone();
    let busy = state.busy.clone();
    let progress = Arc::new(Progress::default());
    let dp = dup.then(|| Arc::new(dupes::DupProgress { phase: AtomicU64::new(0), done: AtomicU64::new(0), total: AtomicU64::new(0) }));
    let stop = Arc::new(AtomicBool::new(false));
    report(app, kind, progress.clone(), dp.clone(), stop.clone());
    let result = tauri::async_runtime::spawn_blocking(move || {
        let out = job(&cancel, &progress, dp.as_deref());
        stop.store(true, Ordering::SeqCst);
        busy.store(false, Ordering::SeqCst);
        (out, cancel.load(Ordering::SeqCst))
    })
    .await
    .map_err(|e| e.to_string())?;
    if result.1 {
        return Err("cancelled".into());
    }
    Ok(result.0)
}

// ---------------------------------------------------------------- system info

#[derive(Serialize)]
struct DiskInfo {
    name: String,
    mount: String,
    total: u64,
    free: u64,
    removable: bool,
}

#[derive(Serialize)]
struct SystemInfo {
    platform: &'static str,
    os: String,
    host: String,
    home: String,
    version: String,
    disks: Vec<DiskInfo>,
    /// Sandboxed Mac App Store build.
    store: bool,
    /// Microsoft Store (MSIX) build.
    ms_store: bool,
}

#[tauri::command]
fn system_info(app: AppHandle) -> SystemInfo {
    use sysinfo::{Disks, System};
    let platform = if cfg!(target_os = "macos") {
        "macos"
    } else if cfg!(windows) {
        "windows"
    } else {
        "linux"
    };
    let mut seen = std::collections::HashSet::new();
    let all = Disks::new_with_refreshed_list().ok();
    let disks = all
        .as_deref()
        .unwrap_or(&[])
        .iter()
        .filter(|d| {
            let m = d.mount_point().to_string_lossy();
            let shown = if cfg!(target_os = "macos") {
                m == "/" || (m.starts_with("/Volumes/") && !m.contains("/Volumes/Recovery"))
            } else if cfg!(target_os = "linux") {
                !(m.starts_with("/boot") || m.starts_with("/snap") || m.starts_with("/run") || m.starts_with("/var/lib"))
            } else {
                true
            };
            // One entry per volume (APFS lists the same container more than once).
            shown && d.total_space() > 0 && seen.insert((d.total_space(), d.available_space() / 1_000_000_000))
        })
        .map(|d| {
            let mount = d.mount_point().to_string_lossy().into_owned();
            let name = d.name().to_string_lossy().into_owned();
            DiskInfo {
                name: if name.is_empty() || name.starts_with("/dev/") { mount.clone() } else { name },
                mount,
                total: d.total_space(),
                free: d.available_space(),
                removable: d.is_removable(),
            }
        })
        .take(4)
        .collect();
    SystemInfo {
        platform,
        os: System::long_os_version().unwrap_or_default(),
        host: System::host_name().unwrap_or_default(),
        home: home().to_string_lossy().into_owned(),
        version: app.package_info().version.to_string(),
        disks,
        store: cfg!(feature = "appstore"),
        ms_store: cfg!(feature = "msstore"),
    }
}

// ---------------------------------------------------------------- large files

#[derive(Serialize)]
struct LargeFile {
    path: String,
    name: String,
    folder: String,
    size: u64,
    modified: u64,
}

#[derive(Serialize)]
struct FolderSize {
    path: String,
    name: String,
    size: u64,
    is_dir: bool,
}

#[derive(Serialize)]
struct LargeResult {
    files: Vec<LargeFile>,
    folders: Vec<FolderSize>,
    total: u64,
    count: u64,
}

#[tauri::command]
async fn scan_large(app: AppHandle, state: State<'_, ScanState>, root: String, min_size: u64) -> Result<LargeResult, String> {
    const LIMIT: usize = 1000;
    run_scan(app, &state, "large", false, move |cancel, progress, _| {
        let root = PathBuf::from(root);
        let heap: Mutex<BinaryHeap<Reverse<(u64, PathBuf, u64)>>> = Mutex::new(BinaryHeap::new());
        let walker = Walker {
            cancel,
            progress,
            enter: &|_, _| true,
            file: &|p, meta, size| {
                if size < min_size {
                    return;
                }
                let mut h = heap.lock().unwrap();
                if h.len() < LIMIT {
                    h.push(Reverse((size, p.to_path_buf(), modified_secs(meta))));
                } else if h.peek().is_some_and(|Reverse(top)| top.0 < size) {
                    h.pop();
                    h.push(Reverse((size, p.to_path_buf(), modified_secs(meta))));
                }
            },
        };
        let (total, children) = walker.walk_with_children(&root);
        let mut files: Vec<LargeFile> = heap
            .into_inner()
            .unwrap()
            .into_iter()
            .map(|Reverse((size, p, modified))| LargeFile {
                name: p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
                folder: p.parent().map(display_path).unwrap_or_default(),
                path: p.to_string_lossy().into_owned(),
                size,
                modified,
            })
            .collect();
        files.sort_by(|a, b| b.size.cmp(&a.size));
        let mut folders: Vec<FolderSize> = children
            .into_iter()
            .filter(|c| c.1 > 0)
            .map(|(p, size, is_dir)| FolderSize {
                name: p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
                path: p.to_string_lossy().into_owned(),
                size,
                is_dir,
            })
            .collect();
        folders.sort_by(|a, b| b.size.cmp(&a.size));
        folders.truncate(12);
        LargeResult { files, folders, total, count: progress.files.load(Ordering::Relaxed) }
    })
    .await
}

// ---------------------------------------------------------------- junk & duplicates

#[tauri::command]
async fn scan_junk(app: AppHandle, state: State<'_, ScanState>) -> Result<Vec<junk::JunkCategory>, String> {
    run_scan(app, &state, "junk", false, |cancel, _, _| if cfg!(feature = "appstore") { Vec::new() } else { junk::scan(cancel) }).await
}

#[tauri::command]
async fn scan_duplicates(app: AppHandle, state: State<'_, ScanState>, root: String, min_size: u64) -> Result<Vec<dupes::DupGroup>, String> {
    run_scan(app, &state, "dupes", true, move |cancel, progress, dp| {
        dupes::scan(Path::new(&root), min_size, cancel, progress, dp.expect("dup progress"))
    })
    .await
}

#[tauri::command]
fn cancel_scan(state: State<'_, ScanState>) {
    state.cancel.store(true, Ordering::SeqCst);
}

// ---------------------------------------------------------------- delete

#[derive(Serialize)]
struct DeleteResult {
    path: String,
    ok: bool,
    freed: u64,
}

/// Removes what it can below `path` and returns the bytes freed; files in use or
/// without permission stay where they are.
fn remove_tree(path: &Path) -> u64 {
    let Ok(meta) = fs::symlink_metadata(path) else { return 0 };
    if !meta.is_dir() || meta.file_type().is_symlink() {
        let size = if meta.is_file() { disk_size(&meta) } else { 0 };
        return if fs::remove_file(path).is_ok() { size } else { 0 };
    }
    let mut freed = 0;
    if let Ok(rd) = fs::read_dir(path) {
        for e in rd.flatten() {
            freed += remove_tree(&e.path());
        }
    }
    let _ = fs::remove_dir(path);
    freed
}

fn move_to_trash(path: &Path) -> Result<(), trash::Error> {
    #[allow(unused_mut)]
    let mut ctx = trash::TrashContext::default();
    #[cfg(target_os = "macos")]
    {
        // Through the file manager API: no Finder automation prompt, no sound.
        use trash::macos::{DeleteMethod, TrashContextExtMacos};
        ctx.set_delete_method(DeleteMethod::NsFileManager);
    }
    ctx.delete(path)
}

#[tauri::command]
async fn delete_items(paths: Vec<String>, permanent: bool) -> Vec<DeleteResult> {
    tauri::async_runtime::spawn_blocking(move || {
        paths
            .into_iter()
            .map(|p| {
                if p == junk::TRASH_TOKEN {
                    return empty_system_trash(p);
                }
                let path = PathBuf::from(&p);
                if is_protected(&path) || !path.exists() {
                    return DeleteResult { path: p, ok: false, freed: 0 };
                }
                if permanent {
                    let freed = remove_tree(&path);
                    let ok = !path.exists();
                    DeleteResult { path: p, ok, freed }
                } else {
                    let never = AtomicBool::new(false);
                    let size = fsutil::path_size(&path, &never);
                    let ok = move_to_trash(&path).is_ok();
                    DeleteResult { path: p, ok, freed: if ok { size } else { 0 } }
                }
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}

#[cfg(any(windows, target_os = "linux"))]
fn empty_system_trash(p: String) -> DeleteResult {
    use trash::os_limited::{list, metadata, purge_all};
    let items = list().unwrap_or_default();
    let freed = items
        .iter()
        .filter_map(|i| metadata(i).ok())
        .map(|m| if let trash::TrashItemSize::Bytes(b) = m.size { b } else { 0 })
        .sum();
    let ok = purge_all(items).is_ok();
    DeleteResult { path: p, ok, freed: if ok { freed } else { 0 } }
}

#[cfg(target_os = "macos")]
fn empty_system_trash(p: String) -> DeleteResult {
    DeleteResult { path: p, ok: false, freed: 0 }
}

// ---------------------------------------------------------------- startup items

#[tauri::command]
async fn startup_list() -> Result<Vec<startup::StartupItem>, String> {
    tauri::async_runtime::spawn_blocking(startup::list).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn startup_set(id: String, on: bool) -> Result<(), String> {
    // An MSIX package's registry writes stay private to it, so the switch would do
    // nothing: the page opens Windows' own Startup settings instead.
    if cfg!(feature = "msstore") {
        return Err("unavailable".into());
    }
    tauri::async_runtime::spawn_blocking(move || startup::set(&id, on)).await.map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- app

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(feature = "updater")]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(ScanState::default())
        .invoke_handler(tauri::generate_handler![
            system_info,
            scan_large,
            scan_junk,
            scan_duplicates,
            cancel_scan,
            delete_items,
            startup_list,
            startup_set
        ])
        .run(tauri::generate_context!())
        .expect("error while running ByteBroom");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("bytebroom-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn protected_paths() {
        let h = home();
        assert!(is_protected(Path::new("/")));
        assert!(is_protected(&h));
        assert!(is_protected(h.parent().unwrap()));
        assert!(is_protected(Path::new("relative/path")));
        assert!(!is_protected(&h.join("Downloads/big.iso")));
        #[cfg(target_os = "macos")]
        {
            assert!(is_protected(Path::new("/System/Library")));
            assert!(is_protected(Path::new("/Applications")));
            assert!(!is_protected(Path::new("/Applications/Old.app")));
        }
    }

    #[test]
    fn finds_duplicates_and_removes() {
        let d = temp_dir("dupes");
        let a = vec![7u8; 200_000];
        let mut b = a.clone();
        b[150_000] = 1; // same size and same first 64 KB, different content
        fs::write(d.join("one.bin"), &a).unwrap();
        fs::create_dir_all(d.join("sub")).unwrap();
        fs::write(d.join("sub/two.bin"), &a).unwrap();
        fs::write(d.join("near.bin"), &b).unwrap();
        fs::write(d.join("small.txt"), b"hi").unwrap();
        let cancel = AtomicBool::new(false);
        let p = Progress::default();
        let dp = dupes::DupProgress { phase: AtomicU64::new(0), done: AtomicU64::new(0), total: AtomicU64::new(0) };
        let groups = dupes::scan(&d, 1000, &cancel, &p, &dp);
        assert_eq!(groups.len(), 1, "only the identical pair is a group");
        assert_eq!(groups[0].files.len(), 2);
        assert!(groups[0].files.iter().all(|f| !f.path.ends_with("near.bin")));

        let freed = remove_tree(&d.join("sub"));
        assert!(freed >= 200_000);
        assert!(!d.join("sub").exists());
        fs::remove_dir_all(&d).unwrap();
    }

    /// Real scans of this machine: `cargo test real_scans -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn real_scans() {
        let cancel = AtomicBool::new(false);
        let t = std::time::Instant::now();
        let cats = junk::scan(&cancel);
        for c in &cats {
            println!("junk {:<10} {:>8.1} MB  {} items (safe={})", c.id, c.total as f64 / 1e6, c.items.len(), c.safe);
        }
        println!("junk scan: {:?}", t.elapsed());

        let t = std::time::Instant::now();
        let p = Progress::default();
        let w = Walker { cancel: &cancel, progress: &p, enter: &|_, _| true, file: &|_, _, _| {} };
        let (total, children) = w.walk_with_children(&home());
        println!("home: {:.1} GB in {} files, {} children, {:?}", total as f64 / 1e9, p.files.load(Ordering::Relaxed), children.len(), t.elapsed());

        let t = std::time::Instant::now();
        let p = Progress::default();
        let dp = dupes::DupProgress { phase: AtomicU64::new(0), done: AtomicU64::new(0), total: AtomicU64::new(0) };
        let groups = dupes::scan(&home(), 1_000_000, &cancel, &p, &dp);
        let wasted: u64 = groups.iter().map(|g| g.size * (g.files.len() as u64 - 1)).sum();
        println!("dupes: {} groups, {:.1} GB wasted, {:?}", groups.len(), wasted as f64 / 1e9, t.elapsed());
    }
}


#[cfg(all(test, not(feature = "appstore")))]
mod startup_tests {
    /// Lists this Mac's startup items (read-only): `cargo test startup_lists -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn startup_lists() {
        for i in crate::startup::list().unwrap() {
            println!("{:<8} {:<5} change={:<5} run={:<5} {} | {}", i.group, i.enabled, i.can_change, i.running, i.name, i.command);
        }
    }
}

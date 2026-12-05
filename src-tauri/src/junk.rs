// Junk finder: per-platform places that hold data the system or apps rebuild by
// themselves (caches, logs, temp files, developer build data), plus installers left in
// Downloads and the Trash / Recycle Bin.
use crate::fsutil::{home, path_size};
use rayon::prelude::*;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::time::{Duration, SystemTime};

/// Special path the delete command treats as "empty the Recycle Bin / Trash".
pub const TRASH_TOKEN: &str = "::trash::";
const OWN_ID: &str = "com.mcozcan.bytebroom";
/// Items under this size are folded into one "small items" row.
const SMALL: u64 = 1_000_000;

#[derive(Serialize, Clone)]
pub struct JunkItem {
    pub name: String,
    /// Shown under the name; the folder the item lives in.
    pub location: String,
    pub paths: Vec<String>,
    pub size: u64,
    /// Number of entries folded into this row (1 for a normal item).
    pub count: usize,
}

#[derive(Serialize)]
pub struct JunkCategory {
    pub id: &'static str,
    pub items: Vec<JunkItem>,
    pub total: u64,
    /// Rebuilt automatically, never the user's own files: checked when the scan ends.
    pub safe: bool,
    /// Removed for good instead of going to the Trash (moving a cache there frees nothing).
    pub permanent: bool,
}

struct Source {
    /// Each child of this folder becomes an item.
    dir: PathBuf,
    /// Skip children whose name matches.
    skip: fn(&str) -> bool,
    /// Only children with one of these extensions (lowercase); empty = all.
    exts: &'static [&'static str],
    /// Leave out entries changed in the last day (temp files that may still be in use).
    older_only: bool,
}

fn src(dir: PathBuf) -> Source {
    Source { dir, skip: |_| false, exts: &[], older_only: false }
}

/// A folder that is listed as one item when it exists (e.g. Xcode's DerivedData).
fn whole(path: PathBuf, cancel: &AtomicBool) -> Option<JunkItem> {
    if !path.exists() {
        return None;
    }
    let size = path_size(&path, cancel);
    (size > 0).then(|| JunkItem {
        name: path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
        location: display_parent(&path),
        paths: vec![path.to_string_lossy().into_owned()],
        size,
        count: 1,
    })
}

fn display_parent(path: &Path) -> String {
    path.parent().map(crate::fsutil::display_path).unwrap_or_default()
}

fn children(source: &Source, cancel: &AtomicBool) -> Vec<JunkItem> {
    let Ok(rd) = fs::read_dir(&source.dir) else { return vec![] };
    let day_ago = SystemTime::now() - Duration::from_secs(86_400);
    let paths: Vec<PathBuf> = rd
        .flatten()
        .filter(|e| {
            let name = e.file_name().to_string_lossy().into_owned();
            if (source.skip)(&name) || name == ".DS_Store" || name.contains(OWN_ID) {
                return false;
            }
            if !source.exts.is_empty() {
                let ext = Path::new(&name).extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
                if !source.exts.contains(&ext.as_str()) {
                    return false;
                }
            }
            if source.older_only {
                if let Ok(t) = e.metadata().and_then(|m| m.modified()) {
                    if t > day_ago {
                        return false;
                    }
                }
            }
            true
        })
        .map(|e| e.path())
        .collect();
    paths
        .par_iter()
        .map(|p| JunkItem {
            name: p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
            location: display_parent(p),
            paths: vec![p.to_string_lossy().into_owned()],
            size: path_size(p, cancel),
            count: 1,
        })
        .filter(|i| i.size > 0)
        .collect()
}

/// Sorts by size and folds the many tiny entries into one row.
fn finish(id: &'static str, mut items: Vec<JunkItem>, safe: bool, permanent: bool) -> Option<JunkCategory> {
    items.sort_by(|a, b| b.size.cmp(&a.size));
    let (mut big, small): (Vec<_>, Vec<_>) = items.into_iter().partition(|i| i.size >= SMALL);
    if small.len() == 1 {
        big.extend(small);
    } else if !small.is_empty() {
        big.push(JunkItem {
            name: String::new(), // the page shows "N small items"
            location: String::new(),
            paths: small.iter().flat_map(|i| i.paths.clone()).collect(),
            size: small.iter().map(|i| i.size).sum(),
            count: small.len(),
        });
    }
    let total = big.iter().map(|i| i.size).sum();
    (total > 0).then_some(JunkCategory { id, items: big, total, safe, permanent })
}

fn gather(sources: Vec<Source>, wholes: Vec<PathBuf>, cancel: &AtomicBool) -> Vec<JunkItem> {
    let mut items: Vec<JunkItem> = sources.iter().flat_map(|s| children(s, cancel)).collect();
    items.extend(wholes.into_iter().filter_map(|p| whole(p, cancel)));
    items
}

fn installers(exts: &'static [&'static str]) -> Source {
    let downloads = dirs::download_dir().unwrap_or_else(|| home().join("Downloads"));
    Source { dir: downloads, skip: |_| false, exts, older_only: false }
}

/// Recycle Bin (Windows) or freedesktop Trash (Linux), read through the trash crate.
#[cfg(any(windows, target_os = "linux"))]
fn system_trash() -> Option<JunkItem> {
    use trash::os_limited::{list, metadata};
    use trash::TrashItemSize;
    let items = list().ok()?;
    if items.is_empty() {
        return None;
    }
    let size: u64 = items
        .iter()
        .filter_map(|i| metadata(i).ok())
        .map(|m| match m.size {
            TrashItemSize::Bytes(b) => b,
            TrashItemSize::Entries(_) => 0,
        })
        .sum();
    Some(JunkItem {
        name: String::new(), // the page names it
        location: String::new(),
        paths: vec![TRASH_TOKEN.into()],
        size,
        count: items.len(),
    })
}

pub fn scan(cancel: &AtomicBool) -> Vec<JunkCategory> {
    let h = home();
    let mut out: Vec<Option<JunkCategory>> = Vec::new();

    #[cfg(target_os = "macos")]
    {
        let lib = h.join("Library");
        out.push(finish(
            "caches",
            gather(vec![Source { skip: |n| n.starts_with("com.apple."), ..src(lib.join("Caches")) }], vec![], cancel),
            true,
            true,
        ));
        out.push(finish("logs", gather(vec![src(lib.join("Logs"))], vec![], cancel), true, true));
        let dev = lib.join("Developer");
        out.push(finish(
            "dev",
            gather(
                vec![],
                vec![
                    dev.join("Xcode/DerivedData"),
                    dev.join("Xcode/iOS DeviceSupport"),
                    dev.join("CoreSimulator/Caches"),
                    h.join(".npm/_cacache"),
                    h.join(".gradle/caches"),
                    h.join(".cargo/registry/cache"),
                ],
                cancel,
            ),
            true,
            true,
        ));
        out.push(finish("installers", gather(vec![installers(&["dmg", "pkg", "mpkg", "xip", "iso"])], vec![], cancel), false, false));
        out.push(finish("trash", gather(vec![src(h.join(".Trash"))], vec![], cancel), false, true));
    }

    #[cfg(windows)]
    {
        let local = dirs::data_local_dir().unwrap_or_else(|| h.join("AppData/Local"));
        let roaming = dirs::data_dir().unwrap_or_else(|| h.join("AppData/Roaming"));
        out.push(finish(
            "temp",
            gather(vec![Source { older_only: true, ..src(std::env::temp_dir()) }], vec![], cancel),
            true,
            true,
        ));
        // Browser and app caches.
        let mut caches: Vec<PathBuf> = Vec::new();
        for browser in ["Google/Chrome", "Microsoft/Edge", "BraveSoftware/Brave-Browser", "Vivaldi", "Opera Software/Opera Stable"] {
            let data = local.join(browser).join("User Data");
            let profiles: Vec<PathBuf> = fs::read_dir(&data)
                .map(|rd| rd.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect())
                .unwrap_or_default();
            for p in profiles {
                for sub in ["Cache", "Code Cache", "GPUCache", "Service Worker/CacheStorage"] {
                    caches.push(p.join(sub));
                }
            }
        }
        if let Ok(rd) = fs::read_dir(local.join("Mozilla/Firefox/Profiles")) {
            for e in rd.flatten() {
                caches.push(e.path().join("cache2"));
            }
        }
        for app in ["discord", "Slack", "Code", "Microsoft/Teams"] {
            for sub in ["Cache", "Code Cache", "GPUCache"] {
                caches.push(roaming.join(app).join(sub));
            }
        }
        let caches: Vec<JunkItem> = caches
            .into_iter()
            .filter_map(|p| {
                let mut item = whole(p.clone(), cancel)?;
                // "Cache" alone says little: name it after the browser/app folder.
                item.name = p
                    .strip_prefix(&local)
                    .or_else(|_| p.strip_prefix(&roaming))
                    .map(|r| r.to_string_lossy().replace("User Data\\", "").replace('\\', " › "))
                    .unwrap_or(item.name);
                Some(item)
            })
            .collect();
        out.push(finish("caches", caches, true, true));
        out.push(finish(
            "logs",
            gather(
                vec![
                    src(local.join("CrashDumps")),
                    src(local.join("Microsoft/Windows/WER/ReportArchive")),
                    src(local.join("Microsoft/Windows/WER/ReportQueue")),
                    Source { skip: |n| !n.starts_with("thumbcache_"), ..src(local.join("Microsoft/Windows/Explorer")) },
                ],
                vec![],
                cancel,
            ),
            true,
            true,
        ));
        out.push(finish(
            "dev",
            gather(
                vec![],
                vec![
                    local.join("npm-cache"),
                    local.join("pip/Cache"),
                    local.join("Yarn/Cache"),
                    h.join(".gradle/caches"),
                    h.join(".cargo/registry/cache"),
                ],
                cancel,
            ),
            true,
            true,
        ));
        out.push(finish(
            "system",
            gather(vec![Source { older_only: true, ..src(PathBuf::from("C:\\Windows\\Temp")) }], vec![], cancel),
            false,
            true,
        ));
        out.push(finish("installers", gather(vec![installers(&["exe", "msi", "msix", "iso"])], vec![], cancel), false, false));
        out.push(finish("trash", system_trash().into_iter().collect(), false, true));
    }

    #[cfg(target_os = "linux")]
    {
        let cache = dirs::cache_dir().unwrap_or_else(|| h.join(".cache"));
        out.push(finish("caches", gather(vec![src(cache)], vec![], cancel), true, true));
        out.push(finish(
            "logs",
            gather(
                vec![Source { skip: |n| !n.ends_with(".log") && !n.ends_with(".old"), ..src(h.join(".local/share/xorg")) }],
                vec![h.join(".xsession-errors"), h.join(".xsession-errors.old")],
                cancel,
            ),
            true,
            true,
        ));
        out.push(finish(
            "dev",
            gather(vec![], vec![h.join(".npm/_cacache"), h.join(".gradle/caches"), h.join(".cargo/registry/cache")], cancel),
            true,
            true,
        ));
        out.push(finish("installers", gather(vec![installers(&["deb", "rpm", "appimage", "iso", "run"])], vec![], cancel), false, false));
        out.push(finish("trash", system_trash().into_iter().collect(), false, true));
    }

    out.into_iter().flatten().collect()
}

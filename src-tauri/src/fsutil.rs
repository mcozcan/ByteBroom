// Shared file system helpers: a parallel directory walk that returns folder sizes,
// on-disk size of a file, and the rules that keep system folders out of reach.
use rayon::prelude::*;
use std::fs::{self, Metadata};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;

/// Space a file really takes on disk. Sparse files (VM and Docker images) report a
/// huge length but use far less, so on Unix the allocated blocks are counted.
pub fn disk_size(meta: &Metadata) -> u64 {
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        let blocks = meta.blocks() * 512;
        if blocks > 0 { blocks } else { meta.len() }
    }
    #[cfg(not(unix))]
    {
        meta.len()
    }
}

pub fn modified_secs(meta: &Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Links, Windows junctions and other reparse points are not followed: they point at
/// data that is counted somewhere else (or loops back).
fn is_link(meta: &Metadata) -> bool {
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
        if meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
            return true;
        }
    }
    false
}

/// Folders a scan never enters: virtual file systems, other mounted volumes and
/// (on macOS) the second view of the data volume that would count everything twice.
pub fn skip_always(path: &Path) -> bool {
    #[cfg(target_os = "macos")]
    const SKIP: &[&str] = &["/System/Volumes", "/Volumes", "/dev", "/.vol", "/.MobileBackups", "/net", "/home"];
    #[cfg(target_os = "linux")]
    const SKIP: &[&str] = &["/proc", "/sys", "/dev", "/run", "/mnt", "/media", "/snap", "/tmp/.X11-unix"];
    #[cfg(windows)]
    const SKIP: &[&str] = &[];
    SKIP.iter().any(|s| path == Path::new(s))
}

/// Live counters a scan shares with the progress reporter.
#[derive(Default)]
pub struct Progress {
    pub files: AtomicU64,
    pub bytes: AtomicU64,
    pub current: Mutex<String>,
}

pub struct Walker<'a> {
    pub cancel: &'a AtomicBool,
    pub progress: &'a Progress,
    /// Return false to leave a folder out (its size is not counted either).
    pub enter: &'a (dyn Fn(&Path, &str) -> bool + Sync),
    /// Called for every regular file with its on-disk size.
    pub file: &'a (dyn Fn(&Path, &Metadata, u64) + Sync),
}

impl Walker<'_> {
    /// Size of everything below `dir`. Subfolders are walked in parallel.
    pub fn walk(&self, dir: &Path) -> u64 {
        if self.cancel.load(Ordering::Relaxed) {
            return 0;
        }
        let Ok(rd) = fs::read_dir(dir) else { return 0 };
        let mut total = 0u64;
        let mut subdirs: Vec<PathBuf> = Vec::new();
        for entry in rd.flatten() {
            let path = entry.path();
            let Ok(meta) = fs::symlink_metadata(&path) else { continue };
            if is_link(&meta) {
                continue;
            }
            if meta.is_dir() {
                let name = entry.file_name();
                if !skip_always(&path) && (self.enter)(&path, &name.to_string_lossy()) {
                    subdirs.push(path);
                }
            } else if meta.is_file() {
                let size = disk_size(&meta);
                total += size;
                (self.file)(&path, &meta, size);
                let n = self.progress.files.fetch_add(1, Ordering::Relaxed);
                self.progress.bytes.fetch_add(size, Ordering::Relaxed);
                if n % 400 == 0 {
                    if let Ok(mut c) = self.progress.current.try_lock() {
                        *c = path.to_string_lossy().into_owned();
                    }
                }
            }
        }
        total + subdirs.par_iter().map(|d| self.walk(d)).sum::<u64>()
    }

    /// Like `walk`, but also returns the size of each direct child of `root`
    /// (files count as their own entry).
    pub fn walk_with_children(&self, root: &Path) -> (u64, Vec<(PathBuf, u64, bool)>) {
        let Ok(rd) = fs::read_dir(root) else { return (0, vec![]) };
        let entries: Vec<(PathBuf, Metadata)> = rd
            .flatten()
            .filter_map(|e| {
                let p = e.path();
                let m = fs::symlink_metadata(&p).ok()?;
                (!is_link(&m)).then_some((p, m))
            })
            .collect();
        let children: Vec<(PathBuf, u64, bool)> = entries
            .par_iter()
            .filter_map(|(p, m)| {
                if m.is_dir() {
                    let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                    if skip_always(p) || !(self.enter)(p, &name) {
                        return None;
                    }
                    Some((p.clone(), self.walk(p), true))
                } else if m.is_file() {
                    let size = disk_size(m);
                    (self.file)(p, m, size);
                    self.progress.files.fetch_add(1, Ordering::Relaxed);
                    self.progress.bytes.fetch_add(size, Ordering::Relaxed);
                    Some((p.clone(), size, false))
                } else {
                    None
                }
            })
            .collect();
        (children.iter().map(|c| c.1).sum(), children)
    }
}

/// Plain size of a file or folder, for junk items and the delete summary.
pub fn path_size(path: &Path, cancel: &AtomicBool) -> u64 {
    let Ok(meta) = fs::symlink_metadata(path) else { return 0 };
    if is_link(&meta) {
        return 0;
    }
    if meta.is_file() {
        return disk_size(&meta);
    }
    let progress = Progress::default();
    let walker = Walker { cancel, progress: &progress, enter: &|_, _| true, file: &|_, _, _| {} };
    walker.walk(path)
}

pub fn home() -> PathBuf {
    let dir = dirs::home_dir().unwrap_or_else(|| PathBuf::from("/"));
    // Inside the sandbox HOME is the app's container; paths are shown and protected
    // relative to the user's real home folder.
    #[cfg(feature = "appstore")]
    if let Some((real, _)) = dir.to_string_lossy().split_once("/Library/Containers/") {
        return PathBuf::from(real);
    }
    dir
}

/// The path with the home folder written as "~".
pub fn display_path(path: &Path) -> String {
    let s = path.to_string_lossy().into_owned();
    let h = home().to_string_lossy().into_owned();
    match s.strip_prefix(&h) {
        Some(rest) if h.len() > 1 => format!("~{rest}"),
        _ => s,
    }
}

/// Paths that are never removed, whatever the page asks for: roots, the home folder
/// and anything above it, and the operating system's own folders.
pub fn is_protected(path: &Path) -> bool {
    if !path.is_absolute() {
        return true;
    }
    let normal = path.components().filter(|c| matches!(c, Component::Normal(_))).count();
    if normal < 2 {
        return true; // "/", "/Users", "C:\", "C:\Users"
    }
    let home = home();
    if home.starts_with(path) {
        return true; // the home folder or one of its parents
    }
    let lower = path.to_string_lossy().to_lowercase().replace('\\', "/");
    #[cfg(target_os = "macos")]
    let system: &[&str] = &["/system/", "/usr/", "/bin/", "/sbin/", "/private/etc/", "/library/apple/"];
    #[cfg(target_os = "linux")]
    let system: &[&str] = &["/usr/", "/bin/", "/sbin/", "/lib/", "/lib64/", "/etc/", "/boot/", "/var/lib/", "/opt/"];
    #[cfg(windows)]
    let system: &[&str] = &["c:/program files/", "c:/program files (x86)/", "c:/programdata/microsoft/", "c:/boot/"];
    let with_slash = format!("{lower}/");
    if system.iter().any(|s| with_slash.starts_with(s)) {
        return true;
    }
    #[cfg(windows)]
    {
        if with_slash.starts_with("c:/windows/") && !with_slash.starts_with("c:/windows/temp/") {
            return true;
        }
        if ["c:/windows/temp/", "c:/programdata/"].contains(&with_slash.as_str()) {
            return true;
        }
    }
    false
}

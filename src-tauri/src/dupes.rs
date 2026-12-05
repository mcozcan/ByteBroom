// Duplicate finder: files of the same size are compared by a hash of their first
// 64 KB, and the ones that still match by a hash of the whole file.
use crate::fsutil::{modified_secs, Progress, Walker};
use rayon::prelude::*;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;

#[derive(Serialize, Clone)]
pub struct DupFile {
    pub path: String,
    pub name: String,
    pub modified: u64,
}

#[derive(Serialize)]
pub struct DupGroup {
    pub size: u64,
    /// Oldest first: the page keeps the first one and checks the rest.
    pub files: Vec<DupFile>,
}

/// Folders that hold copies on purpose (app bundles, packages, version control,
/// app data): duplicates there are normal and removing them breaks things.
fn enter(path: &Path, name: &str, home: &Path) -> bool {
    if name.starts_with('.') || name == "node_modules" || name == "__pycache__" {
        return false;
    }
    let lower = name.to_lowercase();
    if [".app", ".framework", ".bundle", ".photoslibrary", ".musiclibrary", ".xcodeproj", ".lrlibrary"]
        .iter()
        .any(|ext| lower.ends_with(ext))
    {
        return false;
    }
    if path.parent() == Some(home) && ["Library", "AppData", "snap"].contains(&name) {
        return false;
    }
    !matches!(
        lower.as_str(),
        "windows" | "program files" | "program files (x86)" | "programdata" | "$recycle.bin" | "system volume information"
    )
}

fn hash(path: &Path, limit: Option<usize>) -> Option<[u8; 32]> {
    let mut f = File::open(path).ok()?;
    let mut hasher = blake3::Hasher::new();
    match limit {
        Some(n) => {
            let mut buf = vec![0u8; n];
            let mut read = 0;
            while read < n {
                let got = f.read(&mut buf[read..]).ok()?;
                if got == 0 {
                    break;
                }
                read += got;
            }
            hasher.update(&buf[..read]);
        }
        None => {
            hasher.update_reader(&mut f).ok()?;
        }
    }
    Some(*hasher.finalize().as_bytes())
}

/// Splits each group by `key`, keeping only sub-groups that still have 2+ files.
fn regroup<K, F>(groups: Vec<(u64, Vec<PathBuf>)>, cancel: &AtomicBool, done: &AtomicU64, key: F) -> Vec<(u64, Vec<PathBuf>)>
where
    K: std::hash::Hash + Eq + Send,
    F: Fn(&Path, u64) -> Option<K> + Sync,
{
    groups
        .into_par_iter()
        .flat_map_iter(|(size, paths)| {
            let mut by: HashMap<K, Vec<PathBuf>> = HashMap::new();
            for p in paths {
                if cancel.load(Ordering::Relaxed) {
                    break;
                }
                if let Some(k) = key(&p, size) {
                    by.entry(k).or_default().push(p);
                }
                done.fetch_add(1, Ordering::Relaxed);
            }
            by.into_values().filter(|v| v.len() > 1).map(move |v| (size, v)).collect::<Vec<_>>()
        })
        .collect()
}

pub struct DupProgress {
    pub phase: AtomicU64, // 0 listing, 1 comparing
    pub done: AtomicU64,
    pub total: AtomicU64,
}

pub fn scan(root: &Path, min_size: u64, cancel: &AtomicBool, progress: &Progress, dp: &DupProgress) -> Vec<DupGroup> {
    let home = crate::fsutil::home();
    let by_size: Mutex<HashMap<u64, Vec<PathBuf>>> = Mutex::new(HashMap::new());
    let seen: Mutex<HashSet<(u64, u64)>> = Mutex::new(HashSet::new());
    let walker = Walker {
        cancel,
        progress,
        enter: &|p, n| enter(p, n, &home),
        file: &|p, meta, _| {
            let len = meta.len();
            if len < min_size.max(1) {
                return;
            }
            // Hard links are the same data under two names, not a copy.
            #[cfg(unix)]
            {
                use std::os::unix::fs::MetadataExt;
                if meta.nlink() > 1 && !seen.lock().unwrap().insert((meta.dev(), meta.ino())) {
                    return;
                }
            }
            by_size.lock().unwrap().entry(len).or_default().push(p.to_path_buf());
        },
    };
    walker.walk(root);
    if cancel.load(Ordering::Relaxed) {
        return vec![];
    }

    let groups: Vec<(u64, Vec<PathBuf>)> = by_size.into_inner().unwrap().into_iter().filter(|(_, v)| v.len() > 1).collect();
    dp.phase.store(1, Ordering::Relaxed);
    dp.done.store(0, Ordering::Relaxed);
    dp.total.store(groups.iter().map(|g| g.1.len() as u64).sum(), Ordering::Relaxed);

    let groups = regroup(groups, cancel, &dp.done, |p, _| hash(p, Some(64 * 1024)));
    // Second pass: files bigger than the sample get a full hash.
    let (small, big): (Vec<_>, Vec<_>) = groups.into_iter().partition(|(size, _)| *size <= 64 * 1024);
    dp.done.store(0, Ordering::Relaxed);
    dp.total.store(big.iter().map(|g| g.1.len() as u64).sum(), Ordering::Relaxed);
    let mut groups = small;
    groups.extend(regroup(big, cancel, &dp.done, |p, _| hash(p, None)));
    if cancel.load(Ordering::Relaxed) {
        return vec![];
    }

    let mut out: Vec<DupGroup> = groups
        .into_iter()
        .map(|(size, paths)| {
            let mut files: Vec<DupFile> = paths
                .iter()
                .map(|p| DupFile {
                    path: p.to_string_lossy().into_owned(),
                    name: p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
                    modified: std::fs::metadata(p).map(|m| modified_secs(&m)).unwrap_or(0),
                })
                .collect();
            files.sort_by(|a, b| a.modified.cmp(&b.modified).then(a.path.len().cmp(&b.path.len())));
            DupGroup { size, files }
        })
        .collect();
    // Most space wasted first.
    out.sort_by(|a, b| (b.size * (b.files.len() as u64 - 1)).cmp(&(a.size * (a.files.len() as u64 - 1))));
    out
}

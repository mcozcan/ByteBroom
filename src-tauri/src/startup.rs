// Startup items: what opens when the user signs in, with an on/off switch that never
// uninstalls anything.
//   macOS:   login items (System Events) and launch agents (launchctl enable/disable)
//   Windows: Run keys and Startup folders, switched the way Task Manager does it
//            (StartupApproved values), so Task Manager shows the same state
//   Linux:   XDG autostart .desktop files (Hidden=true in a per-user copy)
use serde::Serialize;

#[derive(Serialize, Clone, Debug)]
pub struct StartupItem {
    /// Opaque key the page sends back to switch the item.
    pub id: String,
    pub name: String,
    /// Command line or file the item starts.
    pub command: String,
    /// "apps" (opens at sign-in), "helpers" (background agents), "system" (all users)
    pub group: &'static str,
    pub enabled: bool,
    pub can_change: bool,
    pub running: bool,
    /// File to show in the file manager, if there is one.
    pub reveal: Option<String>,
}

fn sort(mut v: Vec<StartupItem>) -> Vec<StartupItem> {
    v.sort_by(|a, b| a.group.cmp(b.group).then(a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    v
}

// ====================================================================== macOS
#[cfg(target_os = "macos")]
mod imp {
    use super::{sort, StartupItem};
    use std::collections::HashSet;
    use std::fs;
    use std::path::{Path, PathBuf};
    use std::process::Command;

    fn uid() -> u32 {
        use std::os::unix::fs::MetadataExt;
        fs::metadata(crate::fsutil::home()).map(|m| m.uid()).unwrap_or(501)
    }
    fn domain() -> String {
        format!("gui/{}", uid())
    }
    fn launchctl(args: &[&str]) -> String {
        Command::new("/bin/launchctl")
            .args(args)
            .output()
            .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
            .unwrap_or_default()
    }
    fn osascript(script: &str) -> Result<String, String> {
        let out = Command::new("/usr/bin/osascript").arg("-e").arg(script).output().map_err(|e| e.to_string())?;
        if out.status.success() {
            Ok(String::from_utf8_lossy(&out.stdout).into_owned())
        } else {
            Err(String::from_utf8_lossy(&out.stderr).into_owned())
        }
    }
    fn quoted(s: &str) -> String {
        format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
    }

    /// Login items macOS has no "off" state for: switching one off removes it and
    /// remembers it in this file, switching it on adds it back.
    fn off_file() -> PathBuf {
        dirs::config_dir().unwrap_or_else(crate::fsutil::home).join("com.mcozcan.bytebroom/login-items-off.json")
    }
    fn read_off() -> Vec<(String, String)> {
        fs::read_to_string(off_file()).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
    }
    fn write_off(v: &[(String, String)]) {
        let f = off_file();
        let _ = fs::create_dir_all(f.parent().unwrap());
        let _ = fs::write(f, serde_json::to_string(v).unwrap_or_default());
    }

    fn login_items() -> Result<Vec<StartupItem>, String> {
        let script = r#"set out to ""
tell application "System Events"
  repeat with li in login items
    set out to out & (name of li) & tab & (path of li) & linefeed
  end repeat
end tell
return out"#;
        let text = osascript(script)?;
        let mut items: Vec<StartupItem> = text
            .lines()
            .filter_map(|l| l.split_once('\t'))
            .filter(|(_, p)| !p.contains("ByteBroom.app"))
            .map(|(name, path)| StartupItem {
                id: format!("login:{path}"),
                name: name.to_string(),
                command: path.to_string(),
                group: "apps",
                enabled: true,
                can_change: true,
                running: false,
                reveal: Some(path.to_string()),
            })
            .collect();
        let present: HashSet<String> = items.iter().map(|i| i.command.clone()).collect();
        for (name, path) in read_off() {
            if !present.contains(&path) && Path::new(&path).exists() {
                items.push(StartupItem {
                    id: format!("login:{path}"),
                    name,
                    command: path.clone(),
                    group: "apps",
                    enabled: false,
                    can_change: true,
                    running: false,
                    reveal: Some(path),
                });
            }
        }
        Ok(items)
    }

    fn disabled_labels() -> HashSet<String> {
        launchctl(&["print-disabled", &domain()])
            .lines()
            .filter_map(|l| l.split_once("=>"))
            .filter(|(_, v)| {
                let v = v.trim();
                v.starts_with("disabled") || v.starts_with("true")
            })
            .map(|(k, _)| k.trim().trim_matches('"').to_string())
            .collect()
    }
    fn running_labels() -> HashSet<String> {
        launchctl(&["list"])
            .lines()
            .skip(1)
            .filter_map(|l| {
                let c: Vec<&str> = l.split('\t').collect();
                (c.len() == 3 && c[0] != "-").then(|| c[2].to_string())
            })
            .collect()
    }

    /// "/Applications/Foo.app/Contents/…" → "Foo"; otherwise a readable form of the label.
    fn display_name(program: &str, label: &str) -> String {
        if let Some(i) = program.find(".app/") {
            if let Some(name) = Path::new(&program[..i]).file_name() {
                return name.to_string_lossy().into_owned();
            }
        }
        let skip = ["com", "org", "net", "io", "de", "co", "app"];
        let words: Vec<&str> = label.split('.').filter(|w| !skip.contains(&w.to_lowercase().as_str())).collect();
        if words.is_empty() { label.to_string() } else { words.join(" ") }
    }

    fn jobs(folder: &Path, group: &'static str, can_change: bool, off: &HashSet<String>, running: &HashSet<String>) -> Vec<StartupItem> {
        let Ok(rd) = fs::read_dir(folder) else { return vec![] };
        rd.flatten()
            .map(|e| e.path())
            .filter(|p| p.extension().is_some_and(|x| x == "plist"))
            .filter_map(|p| {
                let v = plist::Value::from_file(&p).ok()?;
                let d = v.as_dictionary()?;
                let label = d.get("Label")?.as_string()?.to_string();
                if label.starts_with("com.apple.") {
                    return None;
                }
                let program = d
                    .get("Program")
                    .and_then(|x| x.as_string())
                    .or_else(|| d.get("ProgramArguments")?.as_array()?.first()?.as_string())
                    .unwrap_or("")
                    .to_string();
                let plist_off = d.get("Disabled").and_then(|x| x.as_boolean()).unwrap_or(false);
                Some(StartupItem {
                    id: format!("agent:{label}:{}", p.display()),
                    name: display_name(&program, &label),
                    command: if program.is_empty() { p.display().to_string() } else { program },
                    group,
                    enabled: !(plist_off || (can_change && off.contains(&label))),
                    can_change,
                    running: running.contains(&label),
                    reveal: Some(p.display().to_string()),
                })
            })
            .collect()
    }

    pub fn list() -> Result<Vec<StartupItem>, String> {
        let off = disabled_labels();
        let running = running_labels();
        let mut v = login_items().unwrap_or_default();
        v.extend(jobs(&crate::fsutil::home().join("Library/LaunchAgents"), "helpers", true, &off, &running));
        v.extend(jobs(Path::new("/Library/LaunchAgents"), "helpers", true, &off, &running));
        v.extend(jobs(Path::new("/Library/LaunchDaemons"), "system", false, &off, &running));
        Ok(sort(v))
    }

    pub fn set(id: &str, on: bool) -> Result<(), String> {
        if let Some(path) = id.strip_prefix("login:") {
            let name = Path::new(path).file_stem().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            if on {
                osascript(&format!(
                    "tell application \"System Events\" to make login item at end with properties {{path:{}, hidden:false}}",
                    quoted(path)
                ))?;
            } else {
                // Delete by path: names can repeat.
                osascript(&format!(
                    "tell application \"System Events\" to delete (every login item whose path is {})",
                    quoted(path)
                ))?;
            }
            let mut off: Vec<(String, String)> = read_off().into_iter().filter(|(_, p)| p != path).collect();
            if !on {
                off.push((name, path.to_string()));
            }
            write_off(&off);
            return Ok(());
        }
        if let Some(rest) = id.strip_prefix("agent:") {
            let (label, plist) = rest.split_once(':').ok_or("bad id")?;
            let d = domain();
            if on {
                launchctl(&["enable", &format!("{d}/{label}")]);
                launchctl(&["bootstrap", &d, plist]);
            } else {
                launchctl(&["disable", &format!("{d}/{label}")]);
                launchctl(&["bootout", &format!("{d}/{label}")]);
            }
            return Ok(());
        }
        Err("bad id".into())
    }
}

// ====================================================================== Windows
#[cfg(windows)]
mod imp {
    use super::{sort, StartupItem};
    use std::fs;
    use std::path::PathBuf;
    use winreg::enums::*;
    use winreg::{RegKey, RegValue};

    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const RUN32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run";
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved";

    /// Task Manager's switch: missing or an even first byte means on, an odd one off.
    fn approved(root: &RegKey, sub: &str, name: &str) -> bool {
        root.open_subkey(format!(r"{APPROVED}\{sub}"))
            .ok()
            .and_then(|k| k.get_raw_value(name).ok())
            .map(|v| v.bytes.first().map_or(true, |b| b & 1 == 0))
            .unwrap_or(true)
    }

    fn run_values(root: &RegKey, path: &str, approved_sub: &str, scope: &str, can_change: bool) -> Vec<StartupItem> {
        let Ok(key) = root.open_subkey(path) else { return vec![] };
        let approved_root = if scope == "hkcu" { RegKey::predef(HKEY_CURRENT_USER) } else { RegKey::predef(HKEY_LOCAL_MACHINE) };
        key.enum_values()
            .flatten()
            .map(|(name, value)| {
                let command = value.to_string().trim_matches('"').to_string();
                StartupItem {
                    id: format!("reg:{scope}:{approved_sub}:{name}"),
                    enabled: approved(&approved_root, approved_sub, &name),
                    name,
                    reveal: exe_of(&command),
                    command,
                    group: if can_change { "apps" } else { "system" },
                    can_change,
                    running: false,
                }
            })
            .collect()
    }

    /// The program path at the start of a command line, if it exists.
    fn exe_of(command: &str) -> Option<String> {
        let c = command.trim_start_matches('"');
        let end = c.to_lowercase().find(".exe").map(|i| i + 4)?;
        let p = &c[..end];
        std::path::Path::new(p).exists().then(|| p.to_string())
    }

    fn folder_items(dir: PathBuf, can_change: bool) -> Vec<StartupItem> {
        let Ok(rd) = fs::read_dir(&dir) else { return vec![] };
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        rd.flatten()
            .map(|e| e.path())
            .filter(|p| p.file_name().is_some_and(|n| n != "desktop.ini"))
            .map(|p| {
                let file = p.file_name().unwrap().to_string_lossy().into_owned();
                let root = if can_change { &hkcu } else { &hklm };
                StartupItem {
                    id: format!("folder:{}:{file}", if can_change { "hkcu" } else { "hklm" }),
                    name: p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or(file.clone()),
                    command: p.display().to_string(),
                    group: if can_change { "apps" } else { "system" },
                    enabled: approved(root, "StartupFolder", &file),
                    can_change,
                    running: false,
                    reveal: Some(p.display().to_string()),
                }
            })
            .collect()
    }

    pub fn list() -> Result<Vec<StartupItem>, String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let mut v = run_values(&hkcu, RUN, "Run", "hkcu", true);
        // All-users entries: switching them needs administrator rights, so they are shown only.
        v.extend(run_values(&hklm, RUN, "Run", "hklm", false));
        v.extend(run_values(&hklm, RUN32, "Run32", "hklm", false));
        if let Some(appdata) = dirs::data_dir() {
            v.extend(folder_items(appdata.join(r"Microsoft\Windows\Start Menu\Programs\Startup"), true));
        }
        let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
        v.extend(folder_items(PathBuf::from(program_data).join(r"Microsoft\Windows\Start Menu\Programs\StartUp"), false));
        Ok(sort(v))
    }

    pub fn set(id: &str, on: bool) -> Result<(), String> {
        let mut parts = id.splitn(4, ':');
        let kind = parts.next().unwrap_or("");
        let scope = parts.next().unwrap_or("");
        if scope != "hkcu" {
            return Err("admin".into());
        }
        let (sub, name) = match kind {
            "reg" => (parts.next().unwrap_or("Run").to_string(), parts.next().unwrap_or("").to_string()),
            "folder" => ("StartupFolder".to_string(), parts.next().unwrap_or("").to_string()),
            _ => return Err("bad id".into()),
        };
        if name.is_empty() {
            return Err("bad id".into());
        }
        let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
            .create_subkey(format!(r"{APPROVED}\{sub}"))
            .map_err(|e| e.to_string())?;
        let mut bytes = vec![0u8; 12];
        if on {
            bytes[0] = 2;
        } else {
            bytes[0] = 3;
            // Bytes 4..12: when it was switched off (FILETIME), as Task Manager writes it.
            let ft = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos() as u64 / 100 + 116_444_736_000_000_000)
                .unwrap_or(0);
            bytes[4..12].copy_from_slice(&ft.to_le_bytes());
        }
        key.set_raw_value(&name, &RegValue { bytes: bytes.into(), vtype: REG_BINARY }).map_err(|e| e.to_string())
    }
}

// ====================================================================== Linux
#[cfg(target_os = "linux")]
mod imp {
    use super::{sort, StartupItem};
    use std::collections::BTreeMap;
    use std::fs;
    use std::path::{Path, PathBuf};

    fn user_dir() -> PathBuf {
        dirs::config_dir().unwrap_or_else(|| crate::fsutil::home().join(".config")).join("autostart")
    }
    const SYSTEM_DIR: &str = "/etc/xdg/autostart";

    fn field<'a>(text: &'a str, key: &str) -> Option<&'a str> {
        let mut in_entry = false;
        for line in text.lines() {
            let l = line.trim();
            if l.starts_with('[') {
                in_entry = l == "[Desktop Entry]";
                continue;
            }
            if in_entry {
                if let Some(v) = l.strip_prefix(key).and_then(|r| r.trim_start().strip_prefix('=')) {
                    return Some(v.trim());
                }
            }
        }
        None
    }
    fn is_on(text: &str) -> bool {
        field(text, "Hidden") != Some("true") && field(text, "X-GNOME-Autostart-enabled") != Some("false")
    }
    fn desktop_files(dir: &Path) -> BTreeMap<String, PathBuf> {
        fs::read_dir(dir)
            .map(|rd| {
                rd.flatten()
                    .map(|e| e.path())
                    .filter(|p| p.extension().is_some_and(|x| x == "desktop"))
                    .map(|p| (p.file_name().unwrap().to_string_lossy().into_owned(), p))
                    .collect()
            })
            .unwrap_or_default()
    }

    pub fn list() -> Result<Vec<StartupItem>, String> {
        let user = desktop_files(&user_dir());
        let system = desktop_files(Path::new(SYSTEM_DIR));
        let mut names: Vec<&String> = user.keys().chain(system.keys()).collect();
        names.sort();
        names.dedup();
        let mut v = Vec::new();
        for file in names {
            // A file in the user folder overrides the system one with the same name.
            let path = user.get(file).or_else(|| system.get(file)).unwrap();
            let Ok(text) = fs::read_to_string(path) else { continue };
            let base = system.get(file).and_then(|p| fs::read_to_string(p).ok());
            let shown = base.as_deref().unwrap_or(&text);
            v.push(StartupItem {
                id: file.clone(),
                name: field(shown, "Name").unwrap_or(file).to_string(),
                command: field(shown, "Exec").unwrap_or("").to_string(),
                group: if system.contains_key(file) { "system" } else { "apps" },
                enabled: is_on(&text),
                can_change: true,
                running: false,
                reveal: Some(path.display().to_string()),
            });
        }
        Ok(sort(v))
    }

    /// Writes Hidden=true (off) or removes it (on) in the user's copy, creating the copy
    /// from the system file when needed. The system file itself is never touched.
    pub fn set(id: &str, on: bool) -> Result<(), String> {
        if id.contains('/') || !id.ends_with(".desktop") {
            return Err("bad id".into());
        }
        let user_path = user_dir().join(id);
        let text = fs::read_to_string(&user_path)
            .or_else(|_| fs::read_to_string(Path::new(SYSTEM_DIR).join(id)))
            .map_err(|e| e.to_string())?;
        let mut out = String::new();
        for line in text.lines() {
            let l = line.trim_start();
            if l.starts_with("Hidden=") || l.starts_with("X-GNOME-Autostart-enabled=") {
                continue;
            }
            out.push_str(line);
            out.push('\n');
            if l.trim() == "[Desktop Entry]" && !on {
                out.push_str("Hidden=true\n");
            }
        }
        fs::create_dir_all(user_dir()).map_err(|e| e.to_string())?;
        fs::write(&user_path, out).map_err(|e| e.to_string())
    }
}

pub use imp::{list, set};

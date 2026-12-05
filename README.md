<p align="center">
  <img src="assets/logo.png" alt="ByteBroom — free disk cleaner for Mac, Windows and Linux" width="620">
</p>

<h1 align="center">ByteBroom — free disk cleaner for Mac, Windows and Linux</h1>

<p align="center">
  <b>Find large files, junk and duplicates, and free up disk space in a few clicks.</b><br>
  One small, fast app for macOS, Windows and Linux. No account, no ads, no subscription.
</p>

<p align="center">
  <i>Mac, Windows ve Linux için ücretsiz disk temizleyici: büyük dosyaları, gereksiz dosyaları ve kopyaları bulur. <a href="README.tr.md">Türkçe sayfa →</a></i>
</p>

<p align="center">
  <a href="https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-mac.dmg"><img src="https://img.shields.io/badge/macOS-Download-4F7BFF?style=for-the-badge&logo=apple&logoColor=white" alt="Download ByteBroom for macOS"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-windows-setup.exe"><img src="https://img.shields.io/badge/Windows-Download-0A84FF?style=for-the-badge&logo=windows&logoColor=white" alt="Download ByteBroom for Windows"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-linux.AppImage"><img src="https://img.shields.io/badge/Linux-Download-FF7A59?style=for-the-badge&logo=linux&logoColor=white" alt="Download ByteBroom for Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/mcozcan/ByteBroom/releases"><img src="https://img.shields.io/github/downloads/mcozcan/ByteBroom/total?label=downloads&color=22E3FF" alt="Total downloads"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases/latest"><img src="https://img.shields.io/github/downloads/mcozcan/ByteBroom/latest/total?label=latest%20version%20downloads&color=43E97B" alt="Downloads of the latest version"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases/latest"><img src="https://img.shields.io/github/v/release/mcozcan/ByteBroom?label=version&color=4F7BFF" alt="Latest version"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases/latest"><img src="https://img.shields.io/github/release-date/mcozcan/ByteBroom?label=released&color=B06AFF" alt="Release date"></a>
  <a href="https://github.com/mcozcan/ByteBroom/stargazers"><img src="https://img.shields.io/github/stars/mcozcan/ByteBroom?color=C06BFF" alt="GitHub stars"></a>
  <br>
  <a href="https://github.com/mcozcan/ByteBroom/releases"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmcozcan%2Fmcozcan%2Fmain%2Fstats%2Fbytebroom-mac.json&logo=apple&logoColor=white" alt="macOS downloads"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmcozcan%2Fmcozcan%2Fmain%2Fstats%2Fbytebroom-windows.json&logo=windows&logoColor=white" alt="Windows downloads"></a>
  <a href="https://github.com/mcozcan/ByteBroom/releases"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmcozcan%2Fmcozcan%2Fmain%2Fstats%2Fbytebroom-linux.json&logo=linux&logoColor=white" alt="Linux downloads"></a>
  <br>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-0b1020" alt="macOS, Windows and Linux">
  <img src="https://img.shields.io/badge/languages-EN%20%7C%20TR%20%7C%20DE%20%7C%20ES%20%7C%20FR-22E3FF" alt="English, Turkish, German, Spanish, French">
  <img src="https://img.shields.io/github/repo-size/mcozcan/ByteBroom?label=repo%20size&color=FFB347" alt="Repository size">
</p>

<p align="center">
  <a href="README.tr.md">🇹🇷 Türkçe</a> · <a href="#install">Install</a> · <a href="#how-to-use-it">How to use it</a> · <a href="#is-it-safe">Is it safe?</a> · <a href="#build-from-source">Build from source</a>
</p>

<p align="center">
  <img src="assets/screenshots/large.png" alt="ByteBroom large files view: biggest folders and files with sizes" width="860">
</p>

## Why ByteBroom

- **See where your space went.** The biggest folders and files on any disk or folder, with sizes you can drill into.
- **Clean junk safely.** App caches, logs, temporary files, developer caches, old installers and the Trash, in categories you can review.
- **Find duplicates for real.** Files are compared by their contents, not their names, so only true copies show up.
- **Fast.** A parallel scanner written in Rust: about 100,000 files in two seconds on an SSD.
- **Faster startup.** Turn off apps and helpers that start with your computer, and turn them back on whenever you like.
- **Undo-friendly.** Large files and duplicates go to the Trash (Recycle Bin) by default, so you can get them back.
- **Stays up to date.** Checks for new versions and updates itself.
- **Free and private.** Everything happens on your computer. The only connection is the update check on GitHub.

## What it finds

| | |
| --- | --- |
| **Junk** | App and browser caches, logs and crash reports, temporary files, Xcode / npm / Gradle / Cargo caches, installers left in Downloads, the Trash or Recycle Bin |
| **Large files** | The largest files (50 MB to 1 GB and up) and the size of every folder, filtered by type: videos, archives, disk images, music, pictures, documents |
| **Duplicates** | Identical files anywhere in a folder, grouped, with the oldest copy kept by default |
| **Startup** | Apps and background helpers that start with your computer, each with an on/off switch. Nothing is uninstalled |

<p align="center">
  <img src="assets/screenshots/junk.png" alt="ByteBroom junk cleaner: caches, logs and developer data by category" width="860">
</p>

<p align="center">
  <img src="assets/screenshots/startup.png" alt="ByteBroom startup items with on/off switches" width="860">
</p>

<p align="center">
  <img src="assets/screenshots/duplicates.png" alt="ByteBroom duplicate finder: groups of identical files" width="860">
</p>

## Install

| System | Download | Notes |
| --- | --- | --- |
| **macOS** 11+ (Apple Silicon and Intel) | [ByteBroom-mac.dmg](https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-mac.dmg) | Drag ByteBroom into Applications |
| **Windows** 10 / 11 | [ByteBroom-windows-setup.exe](https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-windows-setup.exe) | Installs for your user, no admin rights needed |
| **Linux** (x86-64) | [ByteBroom-linux.AppImage](https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-linux.AppImage) · [.deb](https://github.com/mcozcan/ByteBroom/releases/latest/download/ByteBroom-linux.deb) | `chmod +x ByteBroom-linux.AppImage` then run it; the `.rpm` is on the [Releases](../../releases) page |

### First launch on macOS

ByteBroom is not notarized by Apple yet, so the first time macOS says it cannot verify the app. Click **Done**, then open **System Settings → Privacy & Security** and click **Open Anyway** next to ByteBroom. You do this once. Or in Terminal:

```sh
xattr -dr com.apple.quarantine /Applications/ByteBroom.app
```

When you scan your home folder, macOS asks once for access to Desktop, Documents and Downloads. Allow it so those folders are included. For a complete scan of `~/Library`, give ByteBroom **Full Disk Access** in Privacy & Security.

### First launch on Windows

The installer is not code-signed yet, so SmartScreen may say *Windows protected your PC*. Click **More info → Run anyway**.

## How to use it

- **Clean junk:** open the **Junk** tab and click **Scan**. Safe categories (caches, logs, developer caches) are ticked for you; installers and the Trash are left for you to decide. Open a category to see each item, then click **Clean**.
- **Find large files:** open **Large files**, pick a folder or a disk (or keep your home folder), choose the minimum size and click **Scan**. Click a folder in the left column to look inside it, the ↑ button to go back up. Filter by type with the chips above the list.
- **Find duplicates:** open **Duplicates**, pick a folder and a minimum size and click **Scan**. In each group the oldest copy is kept and the others are ticked. Change the ticks as you like.
- **Speed up startup:** open **Startup** and switch off what you don't need at sign-in. Switch it back on any time. On Windows this is the same switch Task Manager uses; on Linux it writes a per-user override and never touches system files.
- **Remove:** tick what you want gone and click **Clean** / **Remove** at the bottom. You confirm before anything happens.
- **Show a file:** hover a row and click the ↗ button to show it in Finder, Explorer or your file manager.
- **Settings** (gear at the top right): language, Trash or permanent delete, automatic updates.

ByteBroom follows your system language: English, Turkish, German, Spanish or French. You can also pick the language in Settings.

## Is it safe?

- Nothing is removed without your confirmation.
- Large files and duplicates go to the Trash / Recycle Bin by default. Turn this off in Settings to delete them for good.
- Caches, logs and temporary files are deleted for good, because apps create them again; moving them to the Trash would free nothing. Temporary files from the last 24 hours are left alone.
- ByteBroom refuses to delete disk roots, your home folder and system folders (`/System`, `/usr`, `C:\Windows`, `C:\Program Files` and similar), whatever is selected.
- The duplicate finder skips app bundles, libraries, `node_modules`, hidden folders and system folders, where copies are expected.
- Files in use or protected by the system are skipped and counted in the result message.

## Build from source

You need [Rust](https://rustup.rs) and [Node.js](https://nodejs.org). On Linux, also the WebKitGTK packages listed in the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
git clone https://github.com/mcozcan/ByteBroom.git
cd ByteBroom
npm install
npm run dev      # run it
npm run build    # installers in src-tauri/target/release/bundle
```

Run the tests with `cd src-tauri && cargo test`.

### Releases

Publish a GitHub release with a tag such as `v1.1.0`. The **Release** workflow builds macOS (universal), Windows and Linux, sets the version from the tag, signs the update files and attaches everything, including `latest.json` for the in-app updater. The repository needs two secrets: `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

## Add a language

Copy the `en` block in [src/i18n.js](src/i18n.js), translate the right-hand side, and add the language to `LANGS` at the bottom of the file.

## Project layout

| Path | What it is |
| --- | --- |
| `src/index.html`, `src/styles.css`, `src/app.js` | The interface |
| `src/i18n.js` | Text in five languages |
| `src-tauri/src/lib.rs` | Commands the interface calls: scans, delete, disk info |
| `src-tauri/src/fsutil.rs` | Parallel folder walker, size on disk, protected paths |
| `src-tauri/src/junk.rs` | Junk locations for each platform |
| `src-tauri/src/startup.rs` | Startup items: login items and launch agents (macOS), Run keys and Startup folders (Windows), XDG autostart (Linux) |
| `src-tauri/src/dupes.rs` | Duplicate finder (size → first 64 KB → full BLAKE3 hash) |
| `icon.swift` | Draws the icon and logo (macOS: `swift icon.swift assets`) |
| `scripts/snapshot.swift` | Renders the README screenshots from demo data |

## More from mcozcan.com

<a href="https://github.com/mcozcan/SystemPulse"><img src="src/img/systempulse.png" alt="SystemPulse icon" width="72" align="left"></a>

**[SystemPulse](https://github.com/mcozcan/SystemPulse): free system monitor for macOS.** See your Mac's CPU, memory, GPU, temperatures, network speed, battery and disk at a glance, with a menu bar readout you choose yourself. ByteBroom shows it inside the app on macOS too.

<br clear="left">

---

<p align="center">Made by <a href="https://mcozcan.com">mcozcan.com</a></p>

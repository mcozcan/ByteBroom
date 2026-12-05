// Fake Tauri API with made-up data, for screenshots (scripts/snapshot.swift). Not shipped.
(function () {
  const H = "/Users/alex";
  const now = Math.floor(Date.now() / 1000), day = 86400;
  const listeners = [];
  const GB = 1e9, MB = 1e6;
  const info = {
    platform: "macos", os: "macOS 15.2 Sequoia", host: "MacBook Pro", home: H, version: "1.0.0",
    disks: [{ name: "Macintosh HD", mount: "/", total: 494 * GB, free: 61.4 * GB, removable: false }],
  };
  const item = (name, loc, size, count = 1) => ({ name, location: loc, paths: [loc + "/" + name], size, count });
  const junk = [
    { id: "caches", safe: true, permanent: true, items: [
      item("com.spotify.client", "~/Library/Caches", 3.1 * GB), item("Google", "~/Library/Caches", 1.84 * GB),
      item("com.microsoft.VSCode.ShipIt", "~/Library/Caches", 612 * MB), item("Homebrew", "~/Library/Caches", 1.27 * GB),
      item("pip", "~/Library/Caches", 405 * MB), item("com.figma.Desktop", "~/Library/Caches", 318 * MB),
      { name: "", location: "", paths: ["a", "b"], size: 86 * MB, count: 214 }] },
    { id: "logs", safe: true, permanent: true, items: [item("DiagnosticReports", "~/Library/Logs", 212 * MB), item("JetBrains", "~/Library/Logs", 96 * MB)] },
    { id: "dev", safe: true, permanent: true, items: [item("DerivedData", "~/Library/Developer/Xcode", 7.6 * GB), item("iOS DeviceSupport", "~/Library/Developer/Xcode", 4.2 * GB), item("_cacache", "~/.npm", 1.1 * GB)] },
    { id: "installers", safe: false, permanent: false, items: [item("Docker.dmg", "~/Downloads", 584 * MB), item("Xcode_16.xip", "~/Downloads", 3.4 * GB)] },
    { id: "trash", safe: false, permanent: true, items: [item("old-project.zip", "~/.Trash", 1.2 * GB)] },
  ];
  junk.forEach((c) => { c.items.sort((a, b) => b.size - a.size); c.total = c.items.reduce((a, i) => a + i.size, 0); });
  const f = (name, folder, size, age) => ({ name, folder, path: folder.replace("~", H) + "/" + name, size, modified: now - age * day });
  const large = {
    files: [
      f("Docker.raw", "~/Library/Containers/com.docker.docker/Data/vms/0/data", 23.8 * GB, 2),
      f("Ubuntu 24.04.vmdk", "~/Virtual Machines/Ubuntu.vmwarevm", 18.2 * GB, 40),
      f("Wedding Video 4K.mov", "~/Movies", 12.6 * GB, 410),
      f("Final Cut Backup.zip", "~/Documents/Backups", 8.9 * GB, 220),
      f("Xcode_16.xip", "~/Downloads", 3.4 * GB, 65),
      f("Lightroom Catalog.lrcat", "~/Pictures/Lightroom", 2.8 * GB, 3),
      f("macOS Sequoia.iso", "~/Downloads", 14.1 * GB, 120),
      f("Conference Talk.mp4", "~/Movies", 2.2 * GB, 180),
      f("dataset-2025.csv", "~/Projects/analytics/data", 1.6 * GB, 30),
      f("Podcast Raw.wav", "~/Music/Recordings", 1.3 * GB, 90),
      f("node_modules.tar.gz", "~/Projects/archive", 980 * MB, 300),
      f("IMG_4821.heic", "~/Pictures/Export", 210 * MB, 12),
    ].sort((a, b) => b.size - a.size),
    folders: [["Library", 96.4], ["Movies", 41.2], ["Virtual Machines", 36.8], ["Documents", 22.5], ["Downloads", 19.3], ["Pictures", 14.7], ["Projects", 9.8], ["Music", 6.2], ["Desktop", 1.4]]
      .map(([n, s]) => ({ name: n, path: H + "/" + n, size: s * GB, is_dir: true })),
    total: 248.3 * GB, count: 612480,
  };
  const df = (dir, name, age) => ({ path: dir.replace("~", H) + "/" + name, name, modified: now - age * day });
  const dupes = [
    { size: 4.3 * GB, files: [df("~/Movies", "Holiday 2024.mp4", 300), df("~/Desktop/to sort", "Holiday 2024.mp4", 40), df("~/Downloads", "Holiday 2024.mp4", 12)] },
    { size: 1.9 * GB, files: [df("~/Documents/Backups", "photos-2023.zip", 500), df("~/Downloads", "photos-2023 (1).zip", 90)] },
    { size: 742 * MB, files: [df("~/Downloads", "Figma-installer.dmg", 200), df("~/Desktop", "Figma-installer.dmg", 30)] },
    { size: 88 * MB, files: [df("~/Documents/Invoices", "Annual Report.pdf", 120), df("~/Desktop", "Annual Report copy.pdf", 60), df("~/Downloads", "Annual Report.pdf", 58), df("~/Mail Downloads", "Annual Report.pdf", 57)] },
  ];
  const st = (name, command, group, enabled, can_change = true, running = false) =>
    ({ id: name, name, command, group, enabled, can_change, running, reveal: command });
  const startup = [
    st("Spotify", "/Applications/Spotify.app", "apps", true), st("Dropbox", "/Applications/Dropbox.app", "apps", true),
    st("Discord", "/Applications/Discord.app", "apps", false), st("Microsoft Teams", "/Applications/Microsoft Teams.app", "apps", false),
    st("Google Updater", "~/Library/Application Support/Google/GoogleUpdater/Current/GoogleUpdater.app", "helpers", true, true, true),
    st("Adobe Creative Cloud", "/Library/Application Support/Adobe/Adobe Desktop Common/ADS/Adobe Desktop Service.app", "helpers", false),
    st("Docker", "/Library/PrivilegedHelperTools/com.docker.vmnetd", "system", true, false, true),
  ];
  const results = { system_info: info, scan_junk: junk, scan_large: large, scan_duplicates: dupes, startup_list: startup };
  window.__TAURI__ = {
    core: { invoke: async (cmd) => (cmd === "delete_items" ? [] : JSON.parse(JSON.stringify(results[cmd] ?? null))) },
    event: { listen: async (n, cb) => { listeners.push(cb); return () => {}; } },
    dialog: { open: async () => null },
    opener: { openUrl: async () => {}, revealItemInDir: async () => {} },
    updater: { check: async () => null },
    process: { relaunch: async () => {} },
  };
  window.__demoProgress = (p) => listeners.forEach((cb) => cb({ payload: p }));
})();

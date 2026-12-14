// ByteBroom page: scans run in Rust (invoke), this file keeps the state and draws it.
const T = window.__TAURI__;
const invoke = T.core.invoke;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ------------------------------------------------------------------ icons (24×24 stroke)
const ICONS = {
  broom: '<path d="M20 3 12.5 10.5"/><path d="M10 8.5 15.5 14"/><path d="M10 8.5 5.5 13c-1.6 1.6-2 4-1.2 6l.7.7c2 .8 4.4.4 6-1.2l4.5-4.5"/><path d="M7.5 15.5 9 17"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M4 16V5.5A2.5 2.5 0 0 1 6.5 3H16"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.2h7.5A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  hdd: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M5 13 7.5 5h9L19 13"/><path d="M7 16.5h.01M10.5 16.5h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  minus: '<path d="M6 12h12"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  reveal: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  trash: '<path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M6 6l1 13.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  archive: '<rect x="3" y="4" width="18" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7.5 3v18M16.5 3v18M3 8h4.5M3 16h4.5M16.5 8H21M16.5 16H21"/>',
  disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  pkg: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  shield: '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  sparkles: '<path d="m12 3 1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="m19 14.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  pulse: '<path d="M3 12h4l2.5-6.5 5 13L17 12h4"/>',
  external: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  power: '<path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
};
const icon = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[name] || ""}</svg>`;

const PALETTE = {
  cpu: ["#4FACFE", "#00F2FE"], mem: ["#43E97B", "#38F9D7"], gpu: ["#B06AFF", "#FF6AD5"],
  disk: ["#FFB347", "#FF7A59"], red: ["#FF5C7A", "#FF8A5C"], grey: ["#8A93A6", "#B6BDCC"], blue: ["#5EC8FF", "#4F7BFF"],
};

// ------------------------------------------------------------------ state
// STORE: the sandboxed Mac App Store build. It only reaches folders the user picks,
// so junk cleaning, startup items and the updater are left out.
let STORE = false;
// MS_STORE: the Microsoft Store (MSIX) build. Windows updates it, and startup items are
// switched in Windows Settings, because a package cannot change them for other apps.
let MS_STORE = false;
const saved = JSON.parse(localStorage.getItem("settings") || "{}");
const S = {
  info: null,
  tab: localStorage.getItem("tab") || "junk",
  settings: { lang: saved.lang || "", useTrash: saved.useTrash ?? true, autoUpdate: saved.autoUpdate ?? true },
  scanning: null,
  progress: null,
  junk: { cats: null, sel: new Set(), open: new Set() },
  large: { root: "", minSize: 100e6, result: null, sel: new Set(), kind: "all" },
  dupes: { root: "", minSize: 1e6, groups: null, sel: new Set() },
  startup: { items: null, loading: false, busy: new Set() },
  update: { phase: "idle", version: "", pct: 0, obj: null, msg: "" },
};

function saveSettings() { localStorage.setItem("settings", JSON.stringify(S.settings)); }

// ------------------------------------------------------------------ formatting
function fmtBytes(n) {
  const base = PLATFORM === "windows" ? 1024 : 1000;
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  let v = n || 0;
  while (v >= base && i < units.length - 1) { v /= base; i++; }
  const digits = i === 0 ? 0 : v >= 100 ? 0 : 1;
  return `${new Intl.NumberFormat(LANG, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)} ${units[i]}`;
}
const fmtNum = (n) => new Intl.NumberFormat(LANG).format(n);
function fmtDate(secs) {
  if (!secs) return t("dateUnknown");
  return new Intl.DateTimeFormat(LANG, { year: "numeric", month: "short", day: "numeric" }).format(new Date(secs * 1000));
}
function parentOf(p) {
  const sep = p.includes("\\") && !p.includes("/") ? "\\" : "/";
  const trimmed = p.replace(/[\\/]+$/, "");
  const idx = trimmed.lastIndexOf(sep);
  if (idx < 0) return p;
  if (idx === 0) return sep;
  const parent = trimmed.slice(0, idx);
  return /^[A-Za-z]:$/.test(parent) ? parent + "\\" : parent;
}
function tilde(p) {
  const h = S.info?.home;
  return h && p.startsWith(h) ? "~" + p.slice(h.length) : p;
}

const KINDS = {
  video: { icon: "film", color: PALETTE.gpu, ext: "mp4 mov mkv avi wmv m4v webm flv mpg mpeg ts mts m2ts vob 3gp" },
  archive: { icon: "archive", color: PALETTE.disk, ext: "zip rar 7z tar gz tgz bz2 xz zst lz4 cab" },
  disk: { icon: "disc", color: PALETTE.cpu, ext: "dmg iso img vmdk vdi qcow2 vhd vhdx raw pkg ipsw xip appimage sparseimage sparsebundle wim esd" },
  audio: { icon: "music", color: PALETTE.mem, ext: "mp3 wav flac aac m4a ogg aiff aif alac wma opus" },
  image: { icon: "image", color: PALETTE.red, ext: "jpg jpeg png heic heif cr2 cr3 nef arw dng psd tif tiff gif webp bmp raf orf" },
  doc: { icon: "doc", color: PALETTE.blue, ext: "pdf doc docx xls xlsx ppt pptx key pages numbers txt csv sql json log epub" },
  other: { icon: "file", color: PALETTE.grey, ext: "" },
};
const EXT_KIND = {};
for (const [k, v] of Object.entries(KINDS)) v.ext.split(" ").filter(Boolean).forEach((e) => (EXT_KIND[e] = k));
function kindOf(name) {
  const m = /\.([^.]+)$/.exec(name);
  return (m && EXT_KIND[m[1].toLowerCase()]) || "other";
}
function fileIcon(kind) {
  const k = KINDS[kind];
  return `<div class="ficon" style="background:${k.color[0]}22;color:${k.color[0]}">${icon(k.icon)}</div>`;
}

// ------------------------------------------------------------------ shared pieces
let ringId = 0;
function ring(value, colors, glyph) {
  const r = 27, c = 2 * Math.PI * r, id = `rg${ringId++}`;
  const v = Math.max(0.004, Math.min(1, value || 0));
  return `<div class="ring">
    <svg viewBox="0 0 64 64">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient>
      <filter id="${id}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <circle class="track" cx="32" cy="32" r="${r}" fill="none" stroke-width="8"/>
      <circle class="bar" cx="32" cy="32" r="${r}" fill="none" stroke="url(#${id})" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" filter="url(#${id}g)" opacity="${value ? 1 : 0.35}"/>
    </svg>
    <div class="glyph" style="color:${colors[0]}">${icon(glyph)}</div>
  </div>`;
}
function checkbox(state, attrs = "") {
  const cls = state === true ? "on" : state === "mixed" ? "mixed" : "";
  return `<div class="check ${cls}" ${attrs}>${icon(state === "mixed" ? "minus" : "check")}</div>`;
}
function sectionTitle(ic, title, colorCls, right = "") {
  return `<div class="card-head"><div class="section-title"><span class="${colorCls}">${icon(ic)}</span>${esc(title)}</div>${right}</div>`;
}

let toastTimer;
function toast(msg) {
  const el = $("toast");
  el.innerHTML = `${icon("check")}<span>${esc(msg)}</span>`;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 4200);
}

// ------------------------------------------------------------------ header, stats, tabs
function renderHeader() {
  const i = S.info;
  $("sysline").innerHTML = i ? [i.host, i.os].filter(Boolean).map((s) => `<span data-tauri-drag-region>${esc(s)}</span>`).join("") : "";
  $("settingsBtn").innerHTML = icon("gear");
  $("settingsBtn").title = t("settings");
  $("credit").innerHTML = `${icon("pulse")}<span>${esc(t("madeBy", "mcozcan.com"))}</span>${icon("external")}`;
  renderUpdatePill();
}

function mainDisk() {
  const d = S.info?.disks || [];
  return d.find((x) => x.mount === "/" || /^C:\\?$/i.test(x.mount)) || d[0];
}

function junkTotals() {
  if (!S.junk.cats) return null;
  let size = 0, count = 0;
  for (const c of S.junk.cats) for (const it of c.items) { size += it.size; count += it.count; }
  return { size, count };
}
function dupeTotals() {
  if (!S.dupes.groups) return null;
  let wasted = 0;
  for (const g of S.dupes.groups) wasted += g.size * (g.files.length - 1);
  return { wasted, groups: S.dupes.groups.length };
}

function renderStats() {
  ringId = 0;
  const d = mainDisk();
  const used = d ? d.total - d.free : 0;
  const cards = [];
  if (d) {
    cards.push(statCard(null, t("stat.disk"), "hdd", used / d.total, new Intl.NumberFormat(LANG, { style: "percent" }).format(used / d.total),
      t("stat.free", fmtBytes(d.free), fmtBytes(d.total)), PALETTE.disk));
  }
  const j = junkTotals();
  if (!STORE) cards.push(statCard("junk", t("stat.junk"), "sparkles", j && used ? Math.max(j.size / used, j.size ? 0.03 : 0) : 0,
    j ? fmtBytes(j.size) : "—", j ? t("stat.items", fmtNum(j.count)) : t("stat.notScanned"), PALETTE.mem));
  const L = S.large.result;
  const lsize = L ? L.files.reduce((a, f) => a + f.size, 0) : 0;
  cards.push(statCard("large", t("stat.large"), "file", L && used ? Math.max(lsize / used, lsize ? 0.03 : 0) : 0,
    L ? fmtBytes(lsize) : "—", L ? t("stat.files", fmtNum(L.files.length)) : t("stat.notScanned"), PALETTE.cpu));
  const du = dupeTotals();
  cards.push(statCard("dupes", t("stat.dupes"), "copy", du && used ? Math.max(du.wasted / used, du.wasted ? 0.03 : 0) : 0,
    du ? fmtBytes(du.wasted) : "—", du ? t("stat.groups", fmtNum(du.groups)) : t("stat.notScanned"), PALETTE.gpu));
  $("stats").innerHTML = cards.join("");
  $("stats").querySelectorAll("[data-goto]").forEach((el) => (el.onclick = () => setTab(el.dataset.goto)));
}
function statCard(goto, label, glyph, value, big, detail, colors) {
  return `<div class="card stat ${goto ? "clickable" : ""}" ${goto ? `data-goto="${goto}"` : ""}>
    ${ring(value, colors, glyph)}
    <div class="meta"><div class="label">${esc(label)}</div><div class="big rounded num">${esc(big)}</div><div class="detail">${esc(detail)}</div></div>
  </div>`;
}

function renderTabs() {
  const tabs = [["junk", "sparkles"], ["large", "file"], ["dupes", "copy"], ["startup", "power"]]
    .filter(([id]) => !STORE || id === "large" || id === "dupes");
  $("tabs").innerHTML = tabs.map(([id, ic]) =>
    `<button class="${S.tab === id ? "on" : ""}" data-tab="${id}">${icon(ic)}${esc(t("tab." + id))}</button>`).join("");
  $("tabs").querySelectorAll("button").forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
  for (const id of ["junk", "large", "dupes", "startup"]) $("panel-" + id).classList.toggle("on", S.tab === id);
}
function setTab(id) {
  S.tab = id;
  localStorage.setItem("tab", id);
  renderTabs();
  if (id === "startup" && !S.startup.items) loadStartup();
  renderActionBar();
}

// ------------------------------------------------------------------ progress view (shared by the 3 scans)
function progressHero(kind, ic, colorCls) {
  const p = S.progress && S.progress.kind === kind ? S.progress : null;
  return `<div class="card"><div class="hero">
    <div class="badge ${colorCls}"><span class="spin">${icon("refresh")}</span></div>
    <h2>${esc(t("scanning"))}</h2>
    <div class="progress-wrap">
      <div class="progress indeterminate" id="pbar"><div class="fill"></div></div>
      <div class="progress-text num" id="ptext">${p ? esc(progressText(p)) : ""}</div>
      <div class="progress-path" id="ppath">${p ? esc(p.current) : ""}</div>
    </div>
    <div class="actions"><button class="btn" id="cancelScan">${esc(t("cancel"))}</button></div>
  </div></div>`;
}
function progressText(p) {
  if (p.kind === "dupes" && p.phase === 1) return t("comparing", fmtNum(p.done), fmtNum(p.total));
  return t("scanned", fmtNum(p.files), fmtBytes(p.bytes));
}
function bindCancel() {
  const b = $("cancelScan");
  if (b) b.onclick = () => invoke("cancel_scan");
}

async function runScan(kind, cmd, args) {
  if (S.scanning) { toast(t("busy")); return null; }
  S.scanning = kind;
  S.progress = null;
  renderPanel(kind);
  try {
    return await invoke(cmd, args);
  } catch (e) {
    if (String(e) === "busy") toast(t("busy"));
    return null;
  } finally {
    S.scanning = null;
  }
}

T.event.listen("scan-progress", (e) => {
  const p = e.payload;
  S.progress = p;
  if (S.scanning !== p.kind) return;
  const text = $("ptext"), path = $("ppath"), bar = $("pbar");
  if (text) text.textContent = progressText(p);
  if (path) path.textContent = p.kind === "dupes" && p.phase === 1 ? "" : p.current;
  if (bar && p.kind === "dupes" && p.phase === 1 && p.total > 0) {
    bar.classList.remove("indeterminate");
    bar.firstElementChild.style.width = `${(p.done / p.total) * 100}%`;
  }
});

function renderPanel(kind) {
  if (kind === "junk") renderJunk();
  else if (kind === "large") renderLarge();
  else renderDupes();
  renderActionBar();
}

// ------------------------------------------------------------------ junk
const CAT_LOOK = {
  caches: { icon: "archive", color: PALETTE.cpu },
  logs: { icon: "doc", color: PALETTE.blue },
  temp: { icon: "clock", color: PALETTE.disk },
  system: { icon: "shield", color: PALETTE.red },
  dev: { icon: "code", color: PALETTE.gpu },
  installers: { icon: "pkg", color: PALETTE.mem },
  trash: { icon: "trash", color: PALETTE.grey },
};
const itemKey = (it) => it.paths.join("\n");

async function scanJunk() {
  const cats = await runScan("junk", "scan_junk", {});
  if (cats) {
    S.junk.cats = cats;
    S.junk.sel = new Set(cats.filter((c) => c.safe).flatMap((c) => c.items.map(itemKey)));
  }
  renderJunk();
  renderStats();
  renderActionBar();
}

function renderJunk() {
  const el = $("panel-junk");
  if (S.scanning === "junk") { el.innerHTML = progressHero("junk", "sparkles", "grad-mem"); bindCancel(); return; }
  const J = S.junk;
  if (!J.cats) {
    el.innerHTML = `<div class="card"><div class="hero">
      <div class="badge grad-mem">${icon("sparkles")}</div>
      <h2>${esc(t("junk.title"))}</h2><p>${esc(t("junk.intro"))}</p>
      <div class="actions"><button class="btn primary big" id="junkScan">${icon("search")}${esc(t("scan"))}</button></div>
    </div></div>`;
    $("junkScan").onclick = scanJunk;
    return;
  }
  const total = junkTotals();
  const head = `<div class="card-head" style="margin-bottom:12px">
      <div class="section-title"><span class="grad-mem">${icon("sparkles")}</span>${esc(total.size ? t("junk.found", fmtBytes(total.size)) : t("junk.title"))}</div>
      <button class="btn" id="junkScan">${icon("refresh")}${esc(t("rescan"))}</button></div>`;
  if (!J.cats.length) {
    el.innerHTML = head + `<div class="card"><div class="hero"><div class="badge grad-mem">${icon("check")}</div><h2>${esc(t("junk.empty"))}</h2></div></div>`;
    $("junkScan").onclick = scanJunk;
    return;
  }
  const allKeys = J.cats.flatMap((c) => c.items.map(itemKey));
  el.innerHTML = head + `<div class="card select-all-card">${selectAllRow("junkAll", allKeys, J.sel, total.size)}</div>` + J.cats.map((c) => {
    const look = CAT_LOOK[c.id] || CAT_LOOK.caches;
    const keys = c.items.map(itemKey);
    const n = keys.filter((k) => J.sel.has(k)).length;
    const state = n === 0 ? false : n === keys.length ? true : "mixed";
    const rows = c.items.map((it) => {
      const k = itemKey(it);
      const name = it.count > 1 || !it.name ? (c.id === "trash" ? t("trashItems", fmtNum(it.count)) : t("small", fmtNum(it.count))) : it.name;
      const single = it.paths.length === 1 && it.paths[0] !== "::trash::";
      return `<div class="row ${J.sel.has(k) ? "checked" : ""}" data-key="${esc(k)}">
        ${checkbox(J.sel.has(k))}
        <div class="text"><div class="name">${esc(name)}</div>${it.location ? `<div class="sub">${esc(it.location)}</div>` : ""}</div>
        ${single ? `<button class="mini-btn act" data-reveal="${esc(it.paths[0])}" title="${esc(t("reveal"))}">${icon("reveal")}</button>` : ""}
        <div class="size num">${esc(fmtBytes(it.size))}</div>
      </div>`;
    }).join("");
    return `<div class="card cat ${J.open.has(c.id) ? "open" : ""}" data-cat="${c.id}">
      <div class="cat-head">
        ${checkbox(state, `data-catcheck="${c.id}"`)}
        <div class="cat-icon" style="background:${look.color[0]}1f;color:${look.color[0]}">${icon(look.icon)}</div>
        <div class="text" style="flex:1;min-width:0"><div class="cat-title">${esc(t("cat." + c.id))}</div><div class="cat-hint">${esc(t("cat." + c.id + ".hint"))}</div></div>
        <div class="cat-size rounded num">${esc(fmtBytes(c.total))}</div>
        <span class="chev">${icon("chevron")}</span>
      </div>
      <div class="cat-body"><div class="list">${rows}</div></div>
    </div>`;
  }).join("");

  $("junkScan").onclick = scanJunk;
  $("junkAll").onclick = () => { toggleAll(allKeys, J.sel); renderJunk(); renderActionBar(); };
  el.querySelectorAll(".cat-head").forEach((h) => (h.onclick = (e) => {
    const id = h.parentElement.dataset.cat;
    if (e.target.closest("[data-catcheck]")) {
      const c = J.cats.find((x) => x.id === id);
      const keys = c.items.map(itemKey);
      const all = keys.every((k) => J.sel.has(k));
      keys.forEach((k) => (all ? J.sel.delete(k) : J.sel.add(k)));
    } else {
      J.open.has(id) ? J.open.delete(id) : J.open.add(id);
    }
    renderJunk();
    renderActionBar();
  }));
  bindRows(el, J.sel, () => { renderJunk(); renderActionBar(); });
}

/** The "Select all" row above a list: ticks every key, or clears them when all are ticked. */
function selectAllRow(id, keys, sel, size) {
  const n = keys.filter((k) => sel.has(k)).length;
  const state = n === 0 ? false : n === keys.length ? true : "mixed";
  return `<div class="row select-all" id="${id}">${checkbox(state)}
    <div class="text"><div class="name">${esc(t("selectAll"))}</div></div>
    <div class="size num">${esc(fmtBytes(size))}</div></div>`;
}
function toggleAll(keys, sel) {
  const all = keys.every((k) => sel.has(k));
  keys.forEach((k) => (all ? sel.delete(k) : sel.add(k)));
}

/** Row click toggles its checkbox; the reveal button opens the file manager. */
function bindRows(el, sel, redraw) {
  el.querySelectorAll("[data-reveal]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    T.opener.revealItemInDir(b.dataset.reveal).catch(() => {});
  }));
  el.querySelectorAll(".row[data-key]").forEach((r) => (r.onclick = () => {
    const k = r.dataset.key;
    sel.has(k) ? sel.delete(k) : sel.add(k);
    redraw();
  }));
}

// ------------------------------------------------------------------ large files
async function scanLarge() {
  const L = S.large;
  if (!L.root) {
    const p = await chooseFolder("");
    if (!p) return;
    L.root = L.granted = p;
  }
  const res = await runScan("large", "scan_large", { root: L.root, minSize: L.minSize });
  if (res) {
    L.result = res;
    L.sel = new Set();
  }
  renderLarge();
  renderStats();
  renderActionBar();
}

async function chooseFolder(current) {
  try {
    const p = await T.dialog.open({ directory: true, defaultPath: current || S.info?.home });
    return typeof p === "string" ? p : null;
  } catch { return null; }
}

function largeToolbar() {
  const L = S.large;
  const sizes = [[50e6, "50 MB"], [100e6, "100 MB"], [500e6, "500 MB"], [1e9, "1 GB"]];
  return `<div class="toolbar">
    <span class="field-label">${esc(t("folder"))}</span>
    <div class="path-chip" id="largeRoot" title="${esc(L.root)}">${icon("folder")}<span class="txt">${esc(L.root ? tilde(L.root) : t("choose").replace("…", ""))}</span></div>
    ${diskChips(L.root, "large-disk")}
    <span class="grow"></span>
    <span class="field-label">${esc(t("atLeast"))}</span>
    <div class="segmented small" id="largeMin">${sizes.map(([v, l]) => `<button data-v="${v}" class="${L.minSize === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <button class="btn primary" id="largeScan">${icon("search")}${esc(L.result ? t("rescan") : t("scan"))}</button>
  </div>`;
}
function diskChips(current, attr) {
  if (STORE) return "";
  const disks = S.info?.disks || [];
  const home = S.info?.home;
  const choices = [[home, "~"], ...disks.map((d) => [d.mount, d.mount === "/" ? "/" : d.mount.replace(/^\/Volumes\//, "")])];
  return choices.filter(([p]) => p && !(p === home && current === home)).map(([p, l]) =>
    `<button class="chip ${p === current ? "on" : ""}" data-${attr}="${esc(p)}">${icon(p === home ? "folder" : "hdd")}${esc(l)}</button>`).join("");
}
function bindLargeToolbar() {
  const L = S.large;
  $("largeRoot").onclick = async () => { const p = await chooseFolder(L.root); if (p) { L.root = L.granted = p; scanLarge(); } };
  document.querySelectorAll("[data-large-disk]").forEach((b) => (b.onclick = () => { L.root = b.dataset.largeDisk; scanLarge(); }));
  $("largeMin").querySelectorAll("button").forEach((b) => (b.onclick = () => { L.minSize = +b.dataset.v; L.result ? scanLarge() : renderLarge(); }));
  $("largeScan").onclick = scanLarge;
}

function renderLarge() {
  const el = $("panel-large");
  const L = S.large;
  if (S.scanning === "large") { el.innerHTML = progressHero("large", "file", "grad-cpu"); bindCancel(); return; }
  if (!L.result) {
    el.innerHTML = `<div class="card" style="margin-bottom:16px">${largeToolbar()}</div>
      <div class="card"><div class="hero">
        <div class="badge grad-cpu">${icon("file")}</div>
        <h2>${esc(t("large.title"))}</h2><p>${esc(t("large.intro"))}</p>
        <div class="actions"><button class="btn primary big" id="largeScan2">${icon("search")}${esc(t("scan"))}</button></div>
      </div></div>`;
    bindLargeToolbar();
    $("largeScan2").onclick = scanLarge;
    return;
  }
  const R = L.result;
  const maxFolder = R.folders[0]?.size || 1;
  const colors = [PALETTE.cpu, PALETTE.mem, PALETTE.gpu, PALETTE.disk, PALETTE.blue, PALETTE.red];
  const atRoot = parentOf(L.root) === L.root || (STORE && L.root === L.granted);
  const folders = R.folders.map((f, i) => {
    const c = colors[i % colors.length];
    return `<div class="bar-row ${f.is_dir ? "" : "file"}" ${f.is_dir ? `data-drill="${esc(f.path)}"` : ""} title="${esc(f.path)}">
      <div class="top"><span class="n">${icon(f.is_dir ? "folder" : "file")}${esc(f.name)}</span><span class="s num">${esc(fmtBytes(f.size))}</span></div>
      <div class="track"><div style="width:${Math.max(1.5, (f.size / maxFolder) * 100)}%;background:linear-gradient(90deg,${c[0]},${c[1]})"></div></div>
    </div>`;
  }).join("");

  const counts = {};
  for (const f of R.files) { const k = kindOf(f.name); counts[k] = (counts[k] || 0) + 1; }
  const chips = ["all", ...Object.keys(KINDS).filter((k) => counts[k])].map((k) =>
    `<button class="chip ${L.kind === k ? "on" : ""}" data-kind="${k}">${esc(t("kind." + k))}<span class="c">${fmtNum(k === "all" ? R.files.length : counts[k])}</span></button>`).join("");
  // "Select all" covers only the rows on screen: the chosen kind, at most 500.
  const shown = R.files.filter((f) => L.kind === "all" || kindOf(f.name) === L.kind).slice(0, 500);
  const shownKeys = shown.map((f) => f.path);
  const rows = shown.map((f) => {
    const on = L.sel.has(f.path);
    return `<div class="row ${on ? "checked" : ""}" data-key="${esc(f.path)}">
      ${checkbox(on)}${fileIcon(kindOf(f.name))}
      <div class="text"><div class="name">${esc(f.name)}</div><div class="sub">${esc(f.folder)}</div></div>
      <button class="mini-btn act" data-reveal="${esc(f.path)}" title="${esc(t("reveal"))}">${icon("reveal")}</button>
      <div class="date">${esc(fmtDate(f.modified))}</div>
      <div class="size num">${esc(fmtBytes(f.size))}</div>
    </div>`;
  }).join("");

  el.innerHTML = `<div class="card">${largeToolbar()}</div>
    <div class="large-grid">
      <div class="card">
        ${sectionTitle("folder", t("folders"), "grad-disk", `<span class="right num">${esc(fmtBytes(R.total))}</span>`)}
        <div class="crumbs">${atRoot ? "" : `<button class="mini-btn" id="largeUp" title="${esc(t("up"))}">${icon("up")}</button>`}<span class="p">${esc(tilde(L.root))}</span></div>
        <div class="bars">${folders}</div>
      </div>
      <div class="card">
        ${sectionTitle("file", t("files"), "grad-cpu", `<span class="right">${esc(t("large.total", fmtBytes(R.total), fmtNum(R.count)))}</span>`)}
        ${R.files.length ? `<div class="chips">${chips}</div>${shown.length ? selectAllRow("largeAll", shownKeys, L.sel, shown.reduce((a, f) => a + f.size, 0)) : ""}<div class="list files-list">${rows}</div>`
          : `<div class="hero"><p>${esc(t("large.none", fmtBytes(L.minSize)))}</p></div>`}
      </div>
    </div>`;
  bindLargeToolbar();
  el.querySelectorAll("[data-drill]").forEach((b) => (b.onclick = () => { L.root = b.dataset.drill; scanLarge(); }));
  if ($("largeUp")) $("largeUp").onclick = () => { L.root = parentOf(L.root); scanLarge(); };
  el.querySelectorAll("[data-kind]").forEach((b) => (b.onclick = () => { L.kind = b.dataset.kind; renderLarge(); }));
  if ($("largeAll")) $("largeAll").onclick = () => { toggleAll(shownKeys, L.sel); renderLarge(); renderActionBar(); };
  bindRows(el, L.sel, () => { renderLarge(); renderActionBar(); });
}

// ------------------------------------------------------------------ duplicates
async function scanDupes() {
  const D = S.dupes;
  if (!D.root) {
    const p = await chooseFolder("");
    if (!p) return;
    D.root = p;
  }
  const groups = await runScan("dupes", "scan_duplicates", { root: D.root, minSize: D.minSize });
  if (groups) {
    D.groups = groups;
    autoSelectDupes();
  }
  renderDupes();
  renderStats();
  renderActionBar();
}
function autoSelectDupes() {
  S.dupes.sel = new Set(S.dupes.groups.flatMap((g) => g.files.slice(1).map((f) => f.path)));
}

function dupesToolbar() {
  const D = S.dupes;
  const sizes = [[1e5, "100 KB"], [1e6, "1 MB"], [10e6, "10 MB"], [100e6, "100 MB"]];
  return `<div class="toolbar">
    <span class="field-label">${esc(t("folder"))}</span>
    <div class="path-chip" id="dupRoot" title="${esc(D.root)}">${icon("folder")}<span class="txt">${esc(D.root ? tilde(D.root) : t("choose").replace("…", ""))}</span></div>
    ${diskChips(D.root, "dup-disk")}
    <span class="grow"></span>
    <span class="field-label">${esc(t("atLeast"))}</span>
    <div class="segmented small" id="dupMin">${sizes.map(([v, l]) => `<button data-v="${v}" class="${D.minSize === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <button class="btn primary" id="dupScan">${icon("search")}${esc(D.groups ? t("rescan") : t("scan"))}</button>
  </div>`;
}
function bindDupesToolbar() {
  const D = S.dupes;
  $("dupRoot").onclick = async () => { const p = await chooseFolder(D.root); if (p) { D.root = p; renderDupes(); } };
  document.querySelectorAll("[data-dup-disk]").forEach((b) => (b.onclick = () => { D.root = b.dataset.dupDisk; renderDupes(); }));
  $("dupMin").querySelectorAll("button").forEach((b) => (b.onclick = () => { D.minSize = +b.dataset.v; renderDupes(); }));
  $("dupScan").onclick = scanDupes;
}

function renderDupes() {
  const el = $("panel-dupes");
  const D = S.dupes;
  if (S.scanning === "dupes") {
    el.innerHTML = progressHero("dupes", "copy", "grad-gpu");
    bindCancel();
    return;
  }
  if (!D.groups) {
    el.innerHTML = `<div class="card" style="margin-bottom:16px">${dupesToolbar()}</div>
      <div class="card"><div class="hero">
        <div class="badge grad-gpu">${icon("copy")}</div>
        <h2>${esc(t("dupes.title"))}</h2><p>${esc(t("dupes.intro"))}</p>
        <div class="actions"><button class="btn primary big" id="dupScan2">${icon("search")}${esc(t("scan"))}</button></div>
      </div></div>`;
    bindDupesToolbar();
    $("dupScan2").onclick = scanDupes;
    return;
  }
  const tot = dupeTotals();
  const groups = D.groups.slice(0, 300).map((g) => {
    const k = kindOf(g.files[0].name);
    const rows = g.files.map((f, i) => {
      const on = D.sel.has(f.path);
      return `<div class="row ${on ? "checked" : ""}" data-key="${esc(f.path)}">
        ${checkbox(on)}
        <div class="text"><div class="name">${esc(tilde(parentOf(f.path)))}</div></div>
        ${i === 0 ? `<span class="tag">${esc(t("dupes.oldest"))}</span>` : ""}
        <button class="mini-btn act" data-reveal="${esc(f.path)}" title="${esc(t("reveal"))}">${icon("reveal")}</button>
        <div class="date">${esc(fmtDate(f.modified))}</div>
      </div>`;
    }).join("");
    return `<div class="card group">
      <div class="group-head">${fileIcon(k)}
        <div class="text" style="flex:1;min-width:0"><div class="name">${esc(g.files[0].name)}</div>
        <div class="sub">${esc(t("dupes.copies", g.files.length))} · ${esc(t("dupes.each", fmtBytes(g.size)))}</div></div>
        <div class="cat-size rounded num">${esc(fmtBytes(g.size * (g.files.length - 1)))}</div>
      </div>
      <div class="list">${rows}</div>
    </div>`;
  }).join("");
  el.innerHTML = `<div class="card" style="margin-bottom:16px">${dupesToolbar()}</div>
    ${D.groups.length ? `<div class="card-head" style="margin-bottom:12px">
        <div class="section-title"><span class="grad-gpu">${icon("copy")}</span>${esc(t("dupes.summary", fmtNum(tot.groups), fmtBytes(tot.wasted)))}</div>
        <button class="btn" id="dupAuto">${icon("check")}${esc(t("dupes.auto"))}</button></div>${groups}`
      : `<div class="card"><div class="hero"><div class="badge grad-gpu">${icon("check")}</div><h2>${esc(t("dupes.none"))}</h2></div></div>`}`;
  bindDupesToolbar();
  if ($("dupAuto")) $("dupAuto").onclick = () => { autoSelectDupes(); renderDupes(); renderActionBar(); };
  bindRows(el, D.sel, () => { renderDupes(); renderActionBar(); });
}

// ------------------------------------------------------------------ startup items
async function loadStartup() {
  S.startup.loading = true;
  renderStartup();
  try { S.startup.items = await invoke("startup_list"); } catch { S.startup.items = S.startup.items || []; }
  S.startup.loading = false;
  renderStartup();
}

async function toggleStartup(id, on) {
  const it = S.startup.items.find((x) => x.id === id);
  if (!it || S.startup.busy.has(id)) return;
  S.startup.busy.add(id);
  it.enabled = on; // switch at once, then confirm with a fresh list
  renderStartup();
  try {
    await invoke("startup_set", { id, on });
  } catch (e) {
    toast(String(e) === "admin" ? t("needsAdmin") : t("st.failed"));
  }
  S.startup.busy.delete(id);
  try { S.startup.items = await invoke("startup_list"); } catch {}
  renderStartup();
}

// Back from Windows Settings: show the new state.
window.addEventListener("focus", () => { if (MS_STORE && S.tab === "startup" && S.startup.items && !S.startup.loading) loadStartup(); });

function renderStartup() {
  const el = $("panel-startup");
  const st = S.startup;
  if (!st.items) {
    el.innerHTML = `<div class="card"><div class="hero">
      <div class="badge grad-gpu"><span class="spin">${icon("refresh")}</span></div>
      <h2>${esc(t("st.title"))}</h2><p>${esc(t(MS_STORE ? "st.intro.msstore" : "st.intro"))}</p></div></div>`;
    return;
  }
  const on = st.items.filter((i) => i.enabled).length;
  const groups = [["apps", PALETTE.cpu], ["helpers", PALETTE.gpu], ["system", PALETTE.grey]];
  const body = groups.map(([g, color]) => {
    const list = st.items.filter((i) => i.group === g);
    if (!list.length && g !== "apps") return "";
    const hint = g === "system" && PLATFORM === "linux" ? t("grp.system.hint.linux") : t(`grp.${g}.hint`);
    const rows = list.map((i) => `<div class="row" style="cursor:default">
        <div class="ficon" style="background:${color[0]}1f;color:${color[0]};opacity:${i.enabled ? 1 : 0.5}">${icon(g === "apps" ? "power" : g === "helpers" ? "refresh" : "shield")}</div>
        <div class="text"><div class="name" style="opacity:${i.enabled ? 1 : 0.55}">${esc(i.name)}${i.running ? ` <span class="tag" style="margin-left:6px">${esc(t("running"))}</span>` : ""}</div>
          <div class="sub" title="${esc(i.command)}">${esc(i.command)}</div></div>
        ${i.reveal ? `<button class="mini-btn act" data-reveal="${esc(i.reveal)}" title="${esc(t("reveal"))}">${icon("reveal")}</button>` : ""}
        ${MS_STORE
          ? `<span class="hint" style="margin:0;flex:none">${esc(t(i.enabled ? "st.on" : "st.off"))}</span>`
          : i.can_change
          ? `<button class="toggle ${i.enabled ? "on" : ""}" data-st="${esc(i.id)}" ${st.busy.has(i.id) ? "disabled" : ""}></button>`
          : `<span class="mini-btn" title="${esc(t("needsAdmin"))}" style="cursor:default;opacity:.6">${icon("lock")}</span>`}
      </div>`).join("");
    return `<div class="card" style="margin-top:12px">
      <div class="section-title" style="margin-bottom:2px">${esc(t("grp." + g))}</div>
      <div class="hint" style="margin:0 0 10px">${esc(hint)}</div>
      <div class="list">${rows || `<div class="hint">${esc(t("none"))}</div>`}</div>
    </div>`;
  }).join("");
  el.innerHTML = `<div class="card-head">
      <div class="section-title"><span class="grad-gpu">${icon("power")}</span>${esc(t("st.count", fmtNum(on), fmtNum(st.items.length)))}</div>
      <div style="display:flex;gap:8px">${MS_STORE ? `<button class="btn primary" id="stSettings">${icon("external")}${esc(t("st.openSettings"))}</button>` : ""}
        <button class="btn" id="stRefresh">${icon("refresh")}${esc(t("refresh"))}</button></div></div>
    <div class="hint" style="margin-top:6px">${esc(t(MS_STORE ? "st.intro.msstore" : "st.intro"))}</div>${body}`;
  $("stRefresh").onclick = loadStartup;
  if (MS_STORE) $("stSettings").onclick = () => T.opener.openUrl("ms-settings:startupapps").catch(() => toast(t("st.failed")));
  el.querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => {
    const it = st.items.find((x) => x.id === b.dataset.st);
    if (it) toggleStartup(it.id, !it.enabled);
  }));
  el.querySelectorAll("[data-reveal]").forEach((b) => (b.onclick = () => T.opener.revealItemInDir(b.dataset.reveal).catch(() => {})));
}

// ------------------------------------------------------------------ selection & removing
function selection() {
  if (S.tab === "junk" && S.junk.cats) {
    const items = S.junk.cats.flatMap((c) => c.items.map((it) => ({ ...it, cat: c }))).filter((it) => S.junk.sel.has(itemKey(it)));
    return { count: items.reduce((a, i) => a + i.count, 0), size: items.reduce((a, i) => a + i.size, 0), items };
  }
  if (S.tab === "large" && S.large.result) {
    const files = S.large.result.files.filter((f) => S.large.sel.has(f.path));
    return { count: files.length, size: files.reduce((a, f) => a + f.size, 0), files };
  }
  if (S.tab === "dupes" && S.dupes.groups) {
    const files = S.dupes.groups.flatMap((g) => g.files.filter((f) => S.dupes.sel.has(f.path)).map((f) => ({ ...f, size: g.size })));
    return { count: files.length, size: files.reduce((a, f) => a + f.size, 0), files };
  }
  return { count: 0, size: 0 };
}

function renderActionBar() {
  const s = selection();
  const bar = $("actionbar");
  bar.classList.toggle("on", s.count > 0 && !S.scanning);
  $("actionInfo").innerHTML = esc(t("selected", fmtNum(s.count), fmtBytes(s.size)));
  $("actionNone").textContent = t("selectNone");
  $("actionGo").innerHTML = `${icon(S.tab === "junk" ? "sparkles" : "trash")}${esc(S.tab === "junk" ? t("clean") : t("remove"))}`;
}
$("actionNone").onclick = () => {
  ({ junk: S.junk, large: S.large, dupes: S.dupes })[S.tab].sel.clear();
  renderPanel(S.tab);
};
$("actionGo").onclick = () => confirmRemove();

function confirmRemove() {
  const s = selection();
  if (!s.count) return;
  let text;
  if (S.tab === "junk") {
    text = t("confirm.junk");
    if (s.items.some((i) => !i.cat.permanent)) text += " " + (S.settings.useTrash ? t("confirm.trash") : t("confirm.permanent"));
  } else {
    text = S.settings.useTrash ? t("confirm.trash") : t("confirm.permanent");
  }
  openModal(`<div class="confirm">
      <div class="badge">${icon("trash")}</div>
      <h3>${esc(t("confirm.title", fmtNum(s.count), fmtBytes(s.size)))}</h3>
      <p>${esc(text)}</p>
      <div class="modal-foot"><button class="btn" id="cNo">${esc(t("cancel"))}</button><button class="btn danger" id="cYes">${esc(S.tab === "junk" ? t("clean") : t("remove"))}</button></div>
    </div>`, "confirm");
  $("cNo").onclick = closeModal;
  $("cYes").onclick = () => { closeModal(); doRemove(s); };
}

async function doRemove(s) {
  const trash = S.settings.useTrash;
  let results = [];
  $("actionGo").disabled = true;
  if (S.tab === "junk") {
    const perm = s.items.filter((i) => i.cat.permanent || !trash).flatMap((i) => i.paths);
    const soft = s.items.filter((i) => !i.cat.permanent && trash).flatMap((i) => i.paths);
    if (perm.length) results = results.concat(await invoke("delete_items", { paths: perm, permanent: true }));
    if (soft.length) results = results.concat(await invoke("delete_items", { paths: soft, permanent: false }));
  } else {
    results = await invoke("delete_items", { paths: s.files.map((f) => f.path), permanent: !trash });
  }
  $("actionGo").disabled = false;
  const ok = new Set(results.filter((r) => r.ok).map((r) => r.path));
  const freed = results.reduce((a, r) => a + r.freed, 0);
  const failed = results.filter((r) => !r.ok).length;

  if (S.tab === "junk") {
    for (const c of S.junk.cats) {
      for (const it of c.items) {
        const before = it.paths.length;
        it.paths = it.paths.filter((p) => !ok.has(p));
        if (it.paths.length !== before) {
          if (!it.paths.length) it.size = 0;
          else { it.size = Math.max(0, it.size * (it.paths.length / before)); it.count = it.paths.length; }
        }
      }
      c.items = c.items.filter((it) => it.paths.length);
      c.total = c.items.reduce((a, i) => a + i.size, 0);
    }
    S.junk.cats = S.junk.cats.filter((c) => c.items.length);
    S.junk.sel = new Set([...S.junk.sel].filter((k) => k.split("\n").every((p) => !ok.has(p))));
  } else if (S.tab === "large") {
    const R = S.large.result;
    for (const f of R.files) {
      if (!ok.has(f.path)) continue;
      R.total -= f.size;
      const folder = R.folders.find((d) => f.path === d.path || f.path.startsWith(d.path + "/") || f.path.startsWith(d.path + "\\"));
      if (folder) folder.size = Math.max(0, folder.size - f.size);
    }
    R.files = R.files.filter((f) => !ok.has(f.path));
    R.folders = R.folders.filter((d) => d.size > 0 && !ok.has(d.path)).sort((a, b) => b.size - a.size);
    ok.forEach((p) => S.large.sel.delete(p));
  } else {
    for (const g of S.dupes.groups) g.files = g.files.filter((f) => !ok.has(f.path));
    S.dupes.groups = S.dupes.groups.filter((g) => g.files.length > 1);
    ok.forEach((p) => S.dupes.sel.delete(p));
  }

  const allPermanent = S.tab === "junk" ? s.items.every((i) => i.cat.permanent || !trash) : !trash;
  let msg = allPermanent ? t("done.freed", fmtBytes(freed)) : t("done.trashed", fmtBytes(freed));
  if (failed) msg += " " + t("done.failed", fmtNum(failed));
  toast(msg);
  await refreshInfo();
  renderPanel(S.tab);
  renderStats();
}

// ------------------------------------------------------------------ sister app
// SystemPulse runs on macOS only, so it is offered there only.
const SP_URL = "https://github.com/mcozcan/SystemPulse";
function promoHTML(card = true) {
  return `<div class="${card ? "card " : ""}promo" data-promo>
    <img src="img/systempulse.png" alt="">
    <div class="text"><div class="title">SystemPulse${card ? `<span class="by">${esc(t("more", "mcozcan.com"))}</span>` : ""}</div>
    <div class="desc">${esc(t("sp.text"))}</div></div>
    <span class="get">${esc(t("getIt"))}${icon("external")}</span>
  </div>`;
}
function bindPromo(root) {
  root.querySelectorAll("[data-promo]").forEach((el) => (el.onclick = () => T.opener.openUrl(SP_URL)));
}
function renderPromo() {
  const el = $("promo");
  el.innerHTML = PLATFORM === "macos" && !STORE ? promoHTML() : "";
  bindPromo(el);
}

// ------------------------------------------------------------------ modal & settings
function openModal(html, cls = "") {
  $("modal").className = "modal " + cls;
  $("modal").innerHTML = html;
  $("overlay").classList.add("on");
}
function closeModal() { $("overlay").classList.remove("on"); }
$("overlay").onclick = (e) => { if (e.target.id === "overlay") closeModal(); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

function renderSettings() {
  const st = S.settings;
  const u = S.update;
  const status = {
    checking: t("checking"), upToDate: t("upToDate"), failed: t("checkFailed"),
    downloading: t("downloading", u.pct), ready: t("restartUpdate"), available: t("updateTo", u.version),
  }[u.phase] || "";
  openModal(`<h3>${esc(t("settings"))}</h3>
    <div class="card">
      <div class="section-title">${esc(t("general"))}</div>
      <div class="setting">${icon("globe")}<span class="lbl">${esc(t("language"))}</span>
        <select id="langSel"><option value="">${esc(t("system"))}</option>${LANGS.map(([c, n]) => `<option value="${c}" ${st.lang === c ? "selected" : ""}>${n}</option>`).join("")}</select></div>
    </div>
    <div class="card">
      <div class="section-title">${esc(t("removing"))}</div>
      <div class="setting">${icon("trash")}<span class="lbl">${esc(t("useTrash"))}</span><button class="toggle ${st.useTrash ? "on" : ""}" id="tgTrash"></button></div>
      <div class="hint">${esc(t("useTrash.hint"))}</div>
    </div>
    ${STORE || MS_STORE ? "" : `<div class="card">
      <div class="section-title">${esc(t("updates"))}</div>
      <div class="setting">${icon("download")}<span class="lbl">${esc(t("autoUpdate"))}</span><button class="toggle ${st.autoUpdate ? "on" : ""}" id="tgAuto"></button></div>
      <div class="setting">${icon("refresh")}<span class="lbl" id="updStatus" style="color:var(--dim)">${esc(status)}</span>
        <button class="btn" id="checkNow" ${["checking", "downloading"].includes(u.phase) ? "disabled" : ""}>${esc(u.phase === "ready" ? t("restartUpdate") : u.phase === "available" ? t("updateTo", u.version) : t("checkNow"))}</button></div>
    </div>`}
    ${PLATFORM === "macos" && !STORE ? `<div class="card"><div class="section-title">${esc(t("more", "mcozcan.com"))}</div>${promoHTML(false)}</div>` : ""}
    <div class="card">
      <div class="section-title">${esc(t("about"))}</div>
      <div class="setting">${icon("info")}<span class="lbl">ByteBroom · ${esc(t("version", S.info?.version || ""))}</span></div>
      ${STORE ? "" : `<div class="setting"><a class="credit" id="ghLink">${icon("code")}<span>${esc(t("source"))}</span>${icon("external")}</a></div>`}
      <div class="setting"><a class="credit" id="siteLink">${icon("pulse")}<span>${esc(t("madeBy", "mcozcan.com"))}</span>${icon("external")}</a></div>
    </div>
    <div class="modal-foot"><button class="btn primary" id="closeSettings">${esc(t("close"))}</button></div>`);
  $("langSel").onchange = (e) => { st.lang = e.target.value; saveSettings(); LANG = pickLanguage(st.lang); renderAll(); renderSettings(); };
  $("tgTrash").onclick = () => { st.useTrash = !st.useTrash; saveSettings(); renderSettings(); };
  if (!STORE && !MS_STORE) $("tgAuto").onclick = () => { st.autoUpdate = !st.autoUpdate; saveSettings(); renderSettings(); };
  if (!STORE && !MS_STORE) $("checkNow").onclick = () => (u.phase === "ready" || u.phase === "available" ? installUpdate() : checkUpdate(true));
  if (!STORE) $("ghLink").onclick = () => T.opener.openUrl("https://github.com/mcozcan/ByteBroom");
  $("siteLink").onclick = () => T.opener.openUrl("https://mcozcan.com");
  $("closeSettings").onclick = closeModal;
  bindPromo($("modal"));
}
$("settingsBtn").onclick = renderSettings;
$("credit").onclick = () => T.opener.openUrl("https://mcozcan.com");

// ------------------------------------------------------------------ updates
// Checked at launch and every 6 hours. With automatic updates on, a new version is
// downloaded in the background and the pill offers a restart; otherwise it offers the update.
function setUpdate(phase, extra = {}) {
  Object.assign(S.update, { phase }, extra);
  renderUpdatePill();
  if ($("overlay").classList.contains("on") && $("updStatus")) renderSettings();
}
function renderUpdatePill() {
  const u = S.update, pill = $("updatePill");
  const show = ["available", "ready", "downloading"].includes(u.phase);
  pill.hidden = !show;
  if (!show) return;
  pill.innerHTML = `${icon("download")}${esc(u.phase === "ready" ? t("restartUpdate") : u.phase === "downloading" ? t("downloading", u.pct) : t("updateTo", u.version))}`;
  pill.onclick = u.phase === "downloading" ? null : installUpdate;
}
async function checkUpdate(user) {
  if (["checking", "downloading", "ready"].includes(S.update.phase)) return;
  if (user) setUpdate("checking");
  try {
    const up = await T.updater.check();
    if (!up) { setUpdate(user ? "upToDate" : "idle"); return; }
    S.update.obj = up;
    setUpdate("available", { version: up.version });
    if (S.settings.autoUpdate && !user) await download();
  } catch {
    setUpdate(user ? "failed" : "idle");
  }
}
async function download() {
  const up = S.update.obj;
  let total = 0, got = 0;
  setUpdate("downloading", { pct: 0 });
  await up.download((ev) => {
    if (ev.event === "Started") total = ev.data.contentLength || 0;
    else if (ev.event === "Progress") {
      got += ev.data.chunkLength;
      const pct = total ? Math.min(100, Math.round((got / total) * 100)) : 0;
      if (pct !== S.update.pct) setUpdate("downloading", { pct });
    }
  });
  setUpdate("ready");
}
async function installUpdate() {
  try {
    if (S.update.phase === "available") await download();
    if (S.update.phase === "ready") {
      await S.update.obj.install();
      await T.process.relaunch();
    }
  } catch {
    setUpdate("failed");
  }
}

// ------------------------------------------------------------------ start
async function refreshInfo() {
  S.info = await invoke("system_info");
  PLATFORM = S.info.platform;
}
function renderAll() {
  document.documentElement.lang = LANG;
  renderHeader();
  renderStats();
  renderTabs();
  renderJunk();
  renderLarge();
  renderDupes();
  renderStartup();
  renderPromo();
  renderActionBar();
}

(async function start() {
  LANG = pickLanguage(S.settings.lang);
  await refreshInfo();
  document.body.classList.add(PLATFORM === "macos" ? "mac" : PLATFORM);
  STORE = !!S.info.store;
  MS_STORE = !!S.info.ms_store;
  if (STORE) {
    // Access to a folder lasts only for this run, so nothing is preselected.
    document.body.classList.add("store");
    if (S.tab !== "large" && S.tab !== "dupes") S.tab = "large";
  } else {
    S.large.root = S.info.home;
    S.dupes.root = S.info.home;
  }
  renderAll();
  if (S.tab === "startup") loadStartup();
  if (!STORE && !MS_STORE) {
    setTimeout(() => checkUpdate(false), 4000);
    setInterval(() => checkUpdate(false), 6 * 3600 * 1000);
  }
})();

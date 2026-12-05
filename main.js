var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => BzHomePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian10 = require("obsidian");

// src/known.ts
var COMPANION_ORDER = {
  "bz-reader": 40,
  "bz-review": 50,
  "bz-bill": 80
};
var KNOWN_ENTRIES = {
  "bz-diary-open": { name: "日记本", color: "#e67341", order: 10 },
  "bz-memo-open": { name: "备忘录", color: "#e8590c", order: 20 },
  "bz-cinema-open": { name: "影院", color: "#e6951d", order: 30 },
  "bz-pomodoro-open": { name: "番茄钟", color: "#e5534b", order: 60 },
  "bz-favorites-open": { name: "收藏本", color: "#f0b429", order: 70 },
  "bz-clipbook-open": { name: "剪藏本", color: "#2f9e5f", order: 90 },
  "bz-people-open": { name: "脸谱", color: "#8a8f99", order: 100 },
  "bz-knowledge-open": { name: "知识盒", color: "#c2559d", order: 110 },
  "bz-bookshelf-open": { name: "书库", color: "#3d7bd6", order: 120 },
  "bz-gameshelf-open": { name: "游戏库", color: "#8a8f99", order: 130 },
  "bz-secondbrain-open": { name: "第二大脑", color: "#a33d2a", order: 140 },
  "bz-belongings-open": { name: "归物本", color: "#45a35c", order: 150 },
  "bz-encrypt-open": { name: "保险库", color: "#8a8f99", order: 160 },
  "bz-password-vault-open": { name: "密码本", color: "#c9a227", order: 170 },
  "bz-dock-open": { name: "工具坞", color: "#5c7c9a", order: 180 },
  "bz-settings-panel-open": { name: "设置", color: "#8a8f99", order: 190 }
};
var SKIP_COMMANDS = /* @__PURE__ */ new Set(["bz-review-open"]);
var FALLBACK_ORDER = 900;
function knownOf(id) {
  return KNOWN_ENTRIES[id];
}

// src/registry.ts
function looksLikeEntryCommand(bare) {
  if (!(bare === "open" || /-open$/.test(bare) || /^open-/.test(bare))) return false;
  if (/(^|-)(quiz|report|analysis|stats|checkup|guide|changelog|help|sandbox|another)(-|$)/i.test(bare)) return false;
  if (/settings|setup/i.test(bare) && bare !== "settings-panel-open") return false;
  return true;
}
function stripPrefix(name, prefix) {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const out = name.replace(new RegExp(`^\\s*${escaped}\\s*[·:：\\-]\\s*`, "i"), "").trim();
  return out || name;
}
var EntryRegistry = class {
  constructor() {
    this.entries = /* @__PURE__ */ new Map();
  }
  /** 主动注册（重复 id 覆盖；owner 可用于分组/清理） */
  register(entry) {
    if (!(entry == null ? void 0 : entry.id) || !entry.name) return;
    this.entries.set(entry.id, {
      icon: "box",
      ...entry,
      owner: entry.owner || "external"
    });
  }
  unregister(id) {
    this.entries.delete(id);
  }
  unregisterByOwner(owner) {
    for (const [id, e] of [...this.entries]) {
      if (e.owner === owner) this.entries.delete(id);
    }
  }
  has(id) {
    return this.entries.has(id);
  }
  /** 全部入口（按 order 排；同 order 保持注册顺序，不再按名字重排） */
  list() {
    const all = [...this.entries.values()];
    all.sort((a, b) => {
      var _a, _b;
      return ((_a = a.order) != null ? _a : FALLBACK_ORDER) - ((_b = b.order) != null ? _b : FALLBACK_ORDER);
    });
    return all;
  }
  /** 与 list 同义，设置/管理界面用 */
  all() {
    return this.list();
  }
  /**
   * 从 Obsidian 命令表自动收入口。
   * 只收「已装插件」注册的「打开」类命令（核心命令的前缀不在插件清单里，天然排除），
   * 已注册的同 id 不覆盖（外部注册优先）；`exclude` 里的命令（内置配套插件）不重复收。
   *
   * 命令 id 有两种写法，都要认：
   *   - `插件id:命令id`（Obsidian 标准）；
   *   - `插件id-命令id`（bz 系的扁平写法，如 `bz-diary-open`）。
   * 扁平写法没有冒号，但第一段仍是插件 id，故按第一段去插件清单里核。
   */
  discover(app, exclude) {
    var _a, _b, _c, _d, _e;
    const a = app;
    const commands = (_a = a == null ? void 0 : a.commands) == null ? void 0 : _a.commands;
    const manifests = (_c = (_b = a == null ? void 0 : a.plugins) == null ? void 0 : _b.manifests) != null ? _c : {};
    const pluginIds = new Set(Object.keys(manifests));
    if (!commands || typeof commands !== "object") return 0;
    let added = 0;
    let fallback = 0;
    for (const [id, raw] of Object.entries(commands)) {
      if (exclude == null ? void 0 : exclude.has(id)) continue;
      if (SKIP_COMMANDS.has(id)) continue;
      const cmd = raw;
      if (!cmd || typeof cmd.name !== "string") continue;
      const sep = id.indexOf(":");
      let prefix;
      let bare;
      if (sep > 0) {
        prefix = id.slice(0, sep);
        bare = id.slice(sep + 1);
      } else {
        const flat = /^([a-z0-9]+)-(.+)$/.exec(id);
        if (!flat) continue;
        prefix = flat[1];
        bare = flat[2];
      }
      if (!pluginIds.has(prefix)) continue;
      if (prefix === "bz-home") continue;
      if (prefix === "bz" && bare === "home-open") continue;
      if (!looksLikeEntryCommand(bare)) continue;
      if (this.entries.has(id)) continue;
      const known = knownOf(id);
      this.register({
        id,
        name: (_d = known == null ? void 0 : known.name) != null ? _d : stripPrefix(cmd.name, prefix),
        icon: cmd.icon || "box",
        color: known == null ? void 0 : known.color,
        // 表外入口没有可信的副题（命令名已经说了是干什么的），留空比「来自 bz」干净
        desc: "",
        command: id,
        owner: prefix,
        order: (_e = known == null ? void 0 : known.order) != null ? _e : FALLBACK_ORDER + fallback++
      });
      added++;
    }
    return added;
  }
};
var BRIDGE_KEY = "bzHome";

// src/panel.ts
var import_obsidian = require("obsidian");
var SHAPES = [
  ["float", "浮窗"],
  ["left", "左栏页"],
  ["right", "右栏页"],
  ["tab", "标签页"],
  ["bottom", "底栏"],
  ["island", "灵动岛"],
  ["edge-left", "左贴边"],
  ["edge-right", "右贴边"],
  ["ribbon", "图标区"],
  ["statusbar", "状态栏"],
  ["header", "页眉图标"]
];
var MOBILE_SHAPES = /* @__PURE__ */ new Set(["float", "left", "right", "tab"]);
var shapesForUi = () => import_obsidian.Platform.isMobile ? SHAPES.filter(([kind]) => MOBILE_SHAPES.has(kind)) : SHAPES;
var ICONS = {
  float: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><rect x="6.2" y="7.4" width="7.6" height="4.8" rx="1"/>',
  left: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M8 4.5v11"/>',
  right: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M12 4.5v11"/>',
  tab: '<rect x="3" y="5.2" width="14" height="10.4" rx="2"/><path d="M3 8.6h14"/><path d="M6.2 8.6V5.2"/>',
  bottom: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M3 12.6h14"/>',
  island: '<rect x="4.2" y="3.6" width="11.6" height="4.6" rx="2.3"/>',
  "edge-left": '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M5.6 8v4"/>',
  "edge-right": '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M14.4 8v4"/>',
  ribbon: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><circle cx="6.6" cy="8.6" r=".85"/><circle cx="6.6" cy="11.4" r=".85"/>',
  statusbar: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M3 12.8h14"/><path d="M12.4 15.1h2.6"/>',
  header: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M3 8.2h14"/><circle cx="14.6" cy="6.3" r=".8"/>',
  book: '<path d="M5.2 3.4h9.1a1 1 0 0 1 1 1v11.2a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1Z"/><path d="M8.1 3.4v13.2"/>',
  cards: '<rect x="3.2" y="5.6" width="11.2" height="9.8" rx="2"/><path d="M6.2 3.6h9.5a1 1 0 0 1 1 1v9.5"/><path d="M6.4 9.2h5"/>',
  wallet: '<path d="M3.6 6.4a2 2 0 0 1 2-2h8.7a1 1 0 0 1 1 1v1.2"/><rect x="3.6" y="6.4" width="12.8" height="9.8" rx="2"/><path d="M12.6 11.3h3.8"/>',
  pen: '<path d="M12.9 3.7l3.4 3.4L7.2 16.2l-4 .9.9-4Z"/>',
  memo: '<rect x="4" y="3.6" width="12" height="12.8" rx="2"/><path d="M7.2 7.4h5.6M7.2 10.4h4.2"/>',
  shelf: '<path d="M4 3.8v12.4M8.6 3.8v12.4M13.2 3.8v12.4"/><path d="M3 16.6h14"/>',
  film: '<rect x="3.4" y="4.6" width="13.2" height="10.8" rx="2"/><path d="M7 4.6v10.8M13 4.6v10.8M3.4 10h13.2"/>',
  copy: '<rect x="7" y="7" width="9" height="9" rx="1.6"/><path d="M13 7V5.6A1.6 1.6 0 0 0 11.4 4H5.6A1.6 1.6 0 0 0 4 5.6v5.8A1.6 1.6 0 0 0 5.6 13H7"/>',
  x: '<path d="M5 5l10 10M15 5L5 15"/>',
  plus: '<path d="M10 4.5v11M4.5 10h11"/>',
  search: '<circle cx="9" cy="9" r="5"/><path d="M12.8 12.8l3.6 3.6"/>',
  more: '<circle cx="5" cy="10" r="1"/><circle cx="10" cy="10" r="1"/><circle cx="15" cy="10" r="1"/>',
  grip: '<circle cx="7" cy="6" r="1"/><circle cx="13" cy="6" r="1"/><circle cx="7" cy="10" r="1"/><circle cx="13" cy="10" r="1"/><circle cx="7" cy="14" r="1"/><circle cx="13" cy="14" r="1"/>',
  chevLeft: '<path d="M12 5l-5 5 5 5"/>',
  chevRight: '<path d="M8 5l5 5-5 5"/>',
  chevDown: '<path d="M6 8l4 4 4-4"/>',
  check: '<path d="M4.2 10.4l3.6 3.6 8-8.4"/>',
  file: '<path d="M5.2 3.4h5.9l3.9 3.9v9.4a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1Z"/><path d="M11 3.4v4h4"/>',
  folder: '<path d="M3.5 6.4a2 2 0 0 1 2-2h2.9l1.5 2h4.6a2 2 0 0 1 2 2v5.8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2Z"/>',
  graph: '<circle cx="6" cy="13.2" r="1.5"/><circle cx="10.5" cy="6.4" r="1.5"/><circle cx="15" cy="12" r="1.5"/><path d="M7.2 11.9l2.2-3.7M11.9 7.5l2.2 3.1"/>',
  settings: '<circle cx="10" cy="10" r="2.5"/><path d="M10 3.2v1.5M10 15.3v1.5M16.8 10h-1.5M4.7 10H3.2M14.8 5.2l-1 1M6.2 13.8l-1 1M14.8 14.8l-1-1M6.2 6.2l-1-1"/>',
  gear: '<path d="M8.3 3.6h3.4l.4 1.6 1.4.8 1.6-.5 1.7 2.9-1.2 1.2v1.6l1.2 1.2-1.7 2.9-1.6-.5-1.4.8-.4 1.6H8.3l-.4-1.6-1.4-.8-1.6.5-1.7-2.9 1.2-1.2v-1.6L3.2 8.4l1.7-2.9 1.6.5 1.4-.8Z"/><circle cx="10" cy="10" r="2.2"/>',
  layout: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M8 4.5v11"/>',
  calendar: '<rect x="3.5" y="5" width="13" height="11" rx="2"/><path d="M3.5 8.4h13M7 3.5v3M13 3.5v3"/>',
  todo: '<rect x="4" y="4" width="12" height="12" rx="3"/><path d="M7.2 10.2l2 2 3.8-4"/>',
  clock: '<circle cx="10" cy="10" r="6"/><path d="M10 6.4V10l2.5 1.5"/>',
  repeat: '<path d="M5 7.6A5 5 0 0 1 15 9M15 12.4A5 5 0 0 1 5 11"/><path d="M5 4.6v3h3M15 15.4v-3h-3"/>',
  plugin: '<path d="M7.7 3.6a2.1 2.1 0 0 1 4.2 0v1h2.2a1.3 1.3 0 0 1 1.3 1.3v2.1h1a2.1 2.1 0 0 1 0 4.2h-1v2.1a1.3 1.3 0 0 1-1.3 1.3h-2.2v-1a2.1 2.1 0 0 0-4.2 0v1H5.5a1.3 1.3 0 0 1-1.3-1.3v-2.1h1a2.1 2.1 0 0 0 0-4.2h-1V5.9a1.3 1.3 0 0 1 1.3-1.3h2.2Z"/>',
  command: '<rect x="3.5" y="4.5" width="13" height="11" rx="2.2"/><path d="M6.8 8l2.2 2.2-2.2 2.2M10.6 12.4h2.8"/>',
  link: '<path d="M8.2 11.8l3.6-3.6"/><path d="M7.3 6.2l1.4-1.4a3.2 3.2 0 0 1 4.5 4.5l-1.4 1.4"/><path d="M12.7 13.8l-1.4 1.4a3.2 3.2 0 0 1-4.5-4.5l1.4-1.4"/>',
  image: '<rect x="3.5" y="4.5" width="13" height="11" rx="2"/><circle cx="7.3" cy="8.1" r="1.1"/><path d="M4.6 13.6l3.4-3.4 2.3 2.3 1.6-1.6 3.5 3.5"/>',
  terminal: '<rect x="3.2" y="4.5" width="13.6" height="11" rx="2"/><path d="M3.2 7.8h13.6"/><path d="M6.3 10.4l1.9 1.7-1.9 1.7M10.3 13.8h3"/>',
  trash: '<path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.4a1.5 1.5 0 0 0 1.5 1.4h3.6a1.5 1.5 0 0 0 1.5-1.4L14 6"/><path d="M8.5 9v5M11.5 9v5"/>',
  download: '<path d="M10 4v8M6.5 9.5L10 13l3.5-3.5"/><path d="M4.5 15.5h11"/>'
};
var ENTRY_ICON = {
  "bz-reader": "book",
  "bz-review": "cards",
  "bz-bill": "wallet",
  "bz-diary-open": "pen",
  "bz-memo-open": "memo",
  "bz-bookshelf-open": "shelf",
  "bz-cinema-open": "film"
};
var WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
var SPLIT_KEY = "bz-home-panel-split";
var DEFAULT_SPLIT = 0.46;
function initialSplit() {
  try {
    const raw = parseFloat(localStorage.getItem(SPLIT_KEY) || "");
    if (raw >= 0.2 && raw <= 0.8) return raw;
  } catch (e) {
  }
  return DEFAULT_SPLIT;
}
var pad2 = (n) => String(n).padStart(2, "0");
function icon(name, size = 16) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}
function brand(size = 16) {
  return `<svg class="ic brandmark" width="${size}" height="${size}" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.6" cy="4.6" r="1.5"/><circle cx="10" cy="4.6" r="1.5"/><circle cx="15.4" cy="4.6" r="1.5"/><circle cx="4.6" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="15.4" cy="10" r="1.5"/><circle cx="4.6" cy="15.4" r="1.5"/><circle cx="10" cy="15.4" r="1.5"/><circle cx="15.4" cy="15.4" r="1.5"/></svg>`;
}
function iconHtml(name, size = 16) {
  return icon(name, size);
}
function brandHtml(size = 16) {
  return brand(size);
}
function formIconHtml(kind, size = 12) {
  return icon(ICONS[kind] ? kind : "grip", size);
}
function entryGlyphHtml(e, size = 17) {
  const name = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : "");
  if (name) return icon(name, size);
  return `<span data-bz-lucide="${escapeAttr(e.icon || "box")}" aria-hidden="true"></span>`;
}
var Panel = class {
  constructor(api) {
    this.root = null;
    this.hostLabel = "浮窗";
    this.hostKind = "float";
    this.copyName = "面板";
    /** 入口列表的滚动位置：形态切换只搬 DOM，不该回到顶部 */
    this.listScroll = 0;
    /** 时间线滚动位置，同理 */
    this.tlScroll = 0;
    /** 两栏比例：0.2–0.8，默认 46% */
    this.split = initialSplit();
    this.formMenu = null;
    this.formMenuTrigger = null;
    this.onDocClick = (e) => this.handleDocClick(e);
    this.onDocKey = (e) => this.handleDocKey(e);
    this.onSplitMove = (e) => this.dragSplit(e);
    this.onSplitUp = () => this.endSplitDrag();
    this.splitBody = null;
    this.closeFormMenuHandler = () => this.closeFormMenu();
    this.api = api;
    this.copyName = api.copyName || "面板";
  }
  /** 建根（幂等）；返回内容根 */
  ensure() {
    var _a;
    if ((_a = this.root) == null ? void 0 : _a.isConnected) return this.root;
    const root = document.createElement("div");
    root.className = "bz-home-host";
    root.innerHTML = this.frameHtml();
    this.root = root;
    this.bind(root);
    this.render();
    document.addEventListener("click", this.onDocClick);
    document.addEventListener("keydown", this.onDocKey);
    return root;
  }
  /** 已建好的根（可能不在 DOM 里） */
  get() {
    return this.root;
  }
  panelEl() {
    var _a, _b;
    return (_b = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-panel")) != null ? _b : null;
  }
  destroy() {
    var _a, _b, _c;
    this.closeFormMenu();
    this.endSplitDrag();
    (_b = (_a = this.api).destroy) == null ? void 0 : _b.call(_a);
    document.removeEventListener("click", this.onDocClick);
    document.removeEventListener("keydown", this.onDocKey);
    (_c = this.root) == null ? void 0 : _c.remove();
    this.root = null;
  }
  setHostLabel(label) {
    var _a;
    this.hostLabel = label;
    this.hostKind = this.hostKind || "float";
    (_a = this.root) == null ? void 0 : _a.querySelectorAll(".bzhm-fname").forEach((el) => {
      el.textContent = label;
    });
  }
  /** 当前形态：同步形态胶囊、下拉当前项、头部形态图标 */
  setHost(kind, label) {
    var _a;
    this.closeFormMenu();
    this.hostKind = kind;
    this.setHostLabel(label);
    const glyph = (_a = this.root) == null ? void 0 : _a.querySelector("[data-form-glyph]");
    if (glyph) glyph.innerHTML = icon(ICONS[kind] ? kind : "layout", 14);
    if (this.formMenu) this.syncMenuCurrent();
  }
  /** 设置里「复位 46%」用 */
  resetSplit() {
    this.split = DEFAULT_SPLIT;
    this.applySplit();
    try {
      localStorage.setItem(SPLIT_KEY, String(this.split));
    } catch (e) {
    }
  }
  setCopyName(name) {
    this.copyName = name;
  }
  applySplit() {
    var _a, _b;
    const body = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-p-body");
    const split = (_b = this.root) == null ? void 0 : _b.querySelector(".bzhm-p-split");
    if (!body) return;
    body.style.setProperty("--bzhm-p-left", `${(this.split * 100).toFixed(2)}%`);
    if (split) {
      const pct = Math.round(this.split * 100);
      split.setAttribute("aria-valuenow", String(pct));
      split.setAttribute("aria-valuetext", `入口 ${pct}% · 时间线 ${100 - pct}%`);
    }
  }
  startSplit(e) {
    var _a;
    if (e.button !== 0) return;
    const body = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-p-body");
    const split = e.currentTarget;
    if (!body) return;
    e.preventDefault();
    this.splitBody = body;
    split.classList.add("bzhm-p-split--drag");
    body.classList.add("bzhm-p-body--splitting");
    document.addEventListener("pointermove", this.onSplitMove);
    document.addEventListener("pointerup", this.onSplitUp);
    document.addEventListener("pointercancel", this.onSplitUp);
    this.dragSplit(e);
  }
  dragSplit(e) {
    const body = this.splitBody;
    if (!body) return;
    const styles = getComputedStyle(body);
    const padL = parseFloat(styles.paddingLeft) || 0;
    const padR = parseFloat(styles.paddingRight) || 0;
    const content = body.clientWidth - padL - padR;
    if (content <= 0) return;
    const rect = body.getBoundingClientRect();
    const x = e.clientX - rect.left - padL;
    const min = 200 / content;
    const max = (content - 240 - 14) / content;
    const next = Math.min(Math.max(x / content, Math.max(min, 0.2)), Math.min(max, 0.8));
    this.split = next;
    this.applySplit();
  }
  endSplitDrag() {
    var _a;
    const body = this.splitBody;
    const split = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-p-split");
    if (body) body.classList.remove("bzhm-p-body--splitting");
    split == null ? void 0 : split.classList.remove("bzhm-p-split--drag");
    this.splitBody = null;
    document.removeEventListener("pointermove", this.onSplitMove);
    document.removeEventListener("pointerup", this.onSplitUp);
    document.removeEventListener("pointercancel", this.onSplitUp);
    try {
      localStorage.setItem(SPLIT_KEY, String(this.split));
    } catch (e) {
    }
  }
  onSplitKey(e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    const step = e.key === "ArrowLeft" ? -0.02 : 0.02;
    this.split = Math.min(0.8, Math.max(0.2, this.split + step));
    this.applySplit();
    try {
      localStorage.setItem(SPLIT_KEY, String(this.split));
    } catch (e2) {
    }
  }
  /** 重新渲染（注册表变化 / 显示时）。重画前记住滚动位置：形态切换只搬 DOM，不该回到顶部 */
  render() {
    const root = this.root;
    if (!root) return;
    const list = root.querySelector(".bzhm-entries");
    if (!list) return;
    this.closeFormMenu();
    const all = this.api.entries();
    const count = all.length;
    const hot = all.filter((e) => {
      var _a, _b;
      return ((_b = (_a = this.api).hot) == null ? void 0 : _b.call(_a, e)) === true;
    }).length;
    const cnt = root.querySelector('[data-count="entries"]');
    if (cnt) cnt.textContent = pad2(count);
    const meta = root.querySelector(".bzhm-meta-t");
    if (meta) meta.textContent = hot > 0 ? `${hot} 个入口今天有动静` : "今天还没有动静";
    if (!count) {
      list.innerHTML = this.emptyHtml();
      list.scrollTop = 0;
    } else {
      list.innerHTML = all.map((e) => this.entryHtml(e)).join("");
      list.scrollTop = this.listScroll;
      for (const row of Array.from(root.querySelectorAll("[data-entry-id]"))) {
        const id = row.dataset.entryId || "";
        const entry = all.find((e) => e.id === id);
        const slot = row.querySelector(".bzhm-eic [data-lucide]");
        if (entry && slot) (0, import_obsidian.setIcon)(slot, slot.dataset.lucide || entry.icon || "box");
      }
    }
    this.renderTimeline(root, hot);
  }
  renderTimeline(root, hot) {
    var _a, _b, _c, _d, _e, _f;
    const list = root.querySelector(".bzhm-tl-list");
    if (!list) return;
    const items = (_f = (_b = (_a = this.api).timeline) == null ? void 0 : _b.call(_a)) != null ? _f : ((_e = (_d = (_c = this.api).recent) == null ? void 0 : _d.call(_c)) != null ? _e : []).map((r) => ({
      time: r.time,
      name: r.entry.name,
      title: "打开",
      sub: r.entry.desc || "最近动作",
      color: r.entry.color
    }));
    const count = root.querySelector("[data-tl-count]");
    if (count) count.textContent = String(items.length);
    const live = root.querySelector("[data-tl-live]");
    if (live) live.textContent = hot > 0 ? `${hot} 个入口` : "没有动静";
    if (!items.length) {
      list.innerHTML = '<div class="bzhm-tl-empty">还没有动作<br><span>打开左边任意入口，动作会出现在这里</span></div>';
      return;
    }
    const html = [];
    let lastDay = "";
    for (const it of items) {
      if (it.day && it.day !== lastDay) {
        lastDay = it.day;
        if (it.day !== "今天") {
          const n = items.filter((x) => x.day === it.day).length;
          html.push(`<div class="bzhm-tl-day"><span>${escapeHtml(it.day)}</span><span class="bzhm-mono">${n} 件</span></div>`);
        }
      }
      html.push(this.timelineItemHtml(it));
    }
    list.innerHTML = html.join("");
    list.scrollTop = this.tlScroll;
  }
  timelineItemHtml(it) {
    const color = it.color || "var(--accent)";
    return `<div class="bzhm-tl-item" style="--c:${escapeAttr(color)}"><span class="bzhm-tl-time">${escapeHtml(it.time)}</span><span class="bzhm-tl-node"><i></i></span><div class="bzhm-tl-main"><div class="bzhm-tl-title"><span class="bzhm-tl-en">${escapeHtml(it.name)}</span> ${escapeHtml(it.title)}</div><div class="bzhm-tl-sub">${escapeHtml(it.sub)}</div></div></div>`;
  }
  /* ---------------- 内部 ---------------- */
  frameHtml() {
    const pct = Math.round(this.split * 100);
    return `
      <div class="bzhm-panel">
        <div class="bzhm-grip" role="button" aria-label="拖动切换停靠形态" title="拖动：浮窗 / 左栏页 / 右栏页 / 标签页 / 底栏 / 灵动岛">
          <span class="bzhm-grip-bar"></span>
        </div>
        <div class="bzhm-head">
          <div class="bzhm-week" role="group" aria-label="近七天">${this.weekHtml()}</div>
          <span class="bzhm-head-div"></span>
          <span class="bzhm-date">${this.dateText()}</span>
          <div class="bzhm-head-acts">
            <button type="button" class="bzhm-icb" data-form-menu aria-haspopup="listbox" aria-expanded="false" aria-label="切换形态" title="切换形态"><span data-form-glyph>${icon(ICONS[this.hostKind] ? this.hostKind : "layout", 14)}</span></button>
            <button type="button" class="bzhm-icb" data-home-copy aria-label="复制面板" title="复制面板">${icon("copy", 14)}</button>
            <button type="button" class="bzhm-icb" data-settings-open aria-haspopup="dialog" aria-label="设置" title="设置">${icon("gear", 14)}</button>
            <button type="button" class="bzhm-icb" data-home-close aria-label="关闭" title="关闭">${icon("x", 14)}</button>
          </div>
        </div>
        <div class="bzhm-p-body" style="--bzhm-p-left:${(this.split * 100).toFixed(2)}%">
          <div class="bzhm-entries-col bzhm-p-entries">
            <div class="bzhm-col-head">
              <span class="bzhm-lbl">入口</span>
              <span class="bzhm-cnt" data-count="entries">00</span>
              <button type="button" class="bzhm-icb bzhm-icb-sm" data-add aria-haspopup="dialog" aria-label="添加入口" title="添加入口">${icon("plus", 13)}</button>
            </div>
            <div class="bzhm-entries" aria-label="入口"></div>
            <div class="bzhm-meta">
              <span class="bzhm-tdots"><i></i><i></i><i></i></span>
              <span class="bzhm-meta-t">今天还没有动静</span>
            </div>
          </div>
          <div class="bzhm-p-split" role="separator" aria-orientation="vertical" aria-label="分配入口与时间线的宽度" aria-valuemin="20" aria-valuemax="80" aria-valuenow="${pct}" aria-valuetext="入口 ${pct}% · 时间线 ${100 - pct}%" tabindex="0" title="拖动分配两栏宽度 · 双击复位"><i></i></div>
          <div class="bzhm-p-tl">
            <div class="bzhm-tl-card">
              <div class="bzhm-tl-head">
                <span class="bzhm-lbl">时间线</span>
                <span class="bzhm-tl-cnt">今天 <b data-tl-count>0</b> 件</span>
                <span class="bzhm-tl-live"><span class="bzhm-tdots"><i></i><i></i><i></i></span><span data-tl-live>没有动静</span></span>
              </div>
              <div class="bzhm-tl-scroll"><div class="bzhm-tl-list"></div></div>
              <div class="bzhm-tl-foot"><span>只记动作，不搬内容</span><span class="bzhm-mono">L2 · 动作级</span></div>
            </div>
          </div>
        </div>
        <div class="bzhm-narrow">
          <button type="button" class="bzhm-nz-sel" data-form-menu aria-haspopup="listbox" aria-expanded="false" title="切换形态">
            <span class="bzhm-lbl">形 态</span><b class="bzhm-fname">${escapeHtml(this.hostLabel)}</b>${icon("chevDown", 11)}
          </button>
          <div class="bzhm-nz-hint">拖住顶部横杠，可停靠到任意落点</div>
        </div>
      </div>`;
  }
  /** 近 7 天倒排：今天在最左，往右越早（bz 首页同款；今天用墨块标记） */
  weekHtml() {
    const now = /* @__PURE__ */ new Date();
    const out = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const wd = WEEKDAYS[(d.getDay() + 6) % 7];
      const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const today = i === 0;
      out.push(
        `<button type="button" class="bzhm-wk${today ? " bzhm-wk--sel" : ""}" data-day="${key}" aria-pressed="${today}" aria-label="${today ? "今天" : `周${wd}`}"><span>${wd}</span><b>${pad2(d.getDate())}</b></button>`
      );
    }
    return out.join("");
  }
  dateText() {
    const now = /* @__PURE__ */ new Date();
    const wd = WEEKDAYS[(now.getDay() + 6) % 7];
    return `${now.getFullYear()}.${pad2(now.getMonth() + 1)}.${pad2(now.getDate())} <span class="bzhm-dim">周${wd}</span>`;
  }
  flowDateText() {
    const now = /* @__PURE__ */ new Date();
    return `${pad2(now.getMonth() + 1)} / ${pad2(now.getDate())}`;
  }
  entryIcon(e) {
    const name = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : "");
    if (name) return icon(name, 17);
    return `<span data-lucide="${escapeAttr(e.icon || "box")}" aria-hidden="true"></span>`;
  }
  entryHtml(e) {
    var _a, _b, _c, _d, _e, _f;
    const dim = ((_b = (_a = this.api).dim) == null ? void 0 : _b.call(_a, e)) === true;
    const badge = ((_d = (_c = this.api).badge) == null ? void 0 : _d.call(_c, e)) || "";
    const hot = ((_f = (_e = this.api).hot) == null ? void 0 : _f.call(_e, e)) === true;
    const color = e.color || "var(--accent)";
    return `
      <div role="button" tabindex="0" class="bzhm-erow${dim ? " bzhm-erow--dim" : ""}" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bzhm-dot${hot ? " bzhm-dot--on" : ""}" aria-hidden="true"></span>
        <span class="bzhm-eic" style="color:${escapeAttr(color)}" aria-hidden="true">${this.entryIcon(e)}</span>
        <span class="bzhm-enm">${escapeHtml(e.name)}</span>
        ${badge ? `<span class="bzhm-ect">${escapeHtml(badge)}</span>` : ""}
      </div>`;
  }
  recentHtml(r) {
    const e = r.entry;
    const color = e.color || "var(--accent)";
    const inner = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : "");
    const ic = inner ? icon(inner, 14) : `<span data-lucide="${escapeAttr(e.icon || "box")}" aria-hidden="true"></span>`;
    return `<button type="button" class="bzhm-rrow" data-recent-id="${escapeAttr(e.id)}" title="打开${escapeAttr(e.name)}"><span class="bzhm-ric" style="color:${escapeAttr(color)}" aria-hidden="true">${ic}</span><span class="bzhm-rnm">${escapeHtml(e.name)}</span><span class="bzhm-rtm">${escapeHtml(r.time)}</span></button>`;
  }
  emptyHtml() {
    return `<div class="bzhm-empty">
      <span class="bzhm-empty-ic">${brand(20)}</span>
      <span class="bzhm-empty-t">还没有入口</span>
      <span class="bzhm-empty-d">在设置里添加入口，或安装 bz 后自动接入。</span>
    </div>`;
  }
  bind(root) {
    const list = root.querySelector(".bzhm-entries");
    list == null ? void 0 : list.addEventListener("scroll", () => {
      if (list.clientHeight > 0) this.listScroll = list.scrollTop;
    });
    const tl = root.querySelector(".bzhm-tl-list");
    tl == null ? void 0 : tl.addEventListener("scroll", () => {
      if (tl.clientHeight > 0) this.tlScroll = tl.scrollTop;
    });
    const split = root.querySelector(".bzhm-p-split");
    split == null ? void 0 : split.addEventListener("pointerdown", (e) => this.startSplit(e));
    split == null ? void 0 : split.addEventListener("dblclick", () => this.resetSplit());
    split == null ? void 0 : split.addEventListener("keydown", (e) => this.onSplitKey(e));
    this.applySplit();
    root.querySelectorAll(".bzhm-wk").forEach((el) => {
      el.addEventListener("click", () => {
        root.querySelectorAll(".bzhm-wk").forEach((x) => {
          const on = x === el;
          x.classList.toggle("bzhm-wk--sel", on);
          x.setAttribute("aria-pressed", String(on));
        });
      });
    });
    root.addEventListener("keydown", (e) => {
      const row = e.target.closest(".bzhm-erow");
      if (!row) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        row.click();
      }
    });
    root.addEventListener("click", (e) => {
      var _a, _b, _c, _d, _e, _f, _g, _h;
      const target = e.target;
      if (target.closest("[data-home-copy]")) {
        (_b = (_a = this.api).duplicate) == null ? void 0 : _b.call(_a);
        return;
      }
      if (target.closest("[data-home-close]")) {
        (_d = (_c = this.api).close) == null ? void 0 : _d.call(_c);
        return;
      }
      if (target.closest("[data-settings-open]")) {
        const panel = this.panelEl();
        if (panel) (_f = (_e = this.api).settings) == null ? void 0 : _f.call(_e, panel);
        return;
      }
      if (target.closest("[data-add]")) {
        const panel = this.panelEl();
        if (panel) (_h = (_g = this.api).add) == null ? void 0 : _h.call(_g, panel);
        return;
      }
      const trigger = target.closest("[data-form-menu]");
      if (trigger) {
        this.toggleFormMenu(trigger);
        return;
      }
      const row = target.closest("[data-entry-id]");
      if (!row) return;
      const id = row.dataset.entryId || "";
      const entry = this.api.entries().find((x) => x.id === id);
      if (entry) this.api.run(entry);
    });
  }
  /* ---------------- 形态菜单 ---------------- */
  toggleFormMenu(trigger) {
    if (this.formMenu && this.formMenuTrigger === trigger) {
      this.closeFormMenu();
      return;
    }
    this.openFormMenu(trigger);
  }
  openFormMenu(trigger) {
    this.closeFormMenu();
    const shapes = shapesForUi();
    const menu = document.createElement("div");
    menu.className = "bzhm-fmenu";
    menu.id = `bzhm-fmenu-${Math.random().toString(36).slice(2, 7)}`;
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", "切换形态");
    menu.innerHTML = `<div class="bzhm-fmenu-h"><span class="bzhm-lbl">切换形态</span><span class="bzhm-cnt">${shapes.length}</span><button type="button" class="bzhm-fmenu-x" data-menu-close aria-label="关闭">${icon("x", 12)}</button></div><div class="bzhm-fmenu-list">` + shapes.map(([kind, label]) => {
      const on = kind === this.hostKind;
      return `<button type="button" class="bzhm-fmi${on ? " on" : ""}" role="option" aria-selected="${on}" data-menu-form="${kind}"><span class="bzhm-fmi-ic">${icon(kind, 14)}</span><span class="bzhm-fmi-n">${label}</span><span class="bzhm-fmi-c">${icon("check", 12)}</span></button>`;
    }).join("") + `</div><div class="bzhm-fmenu-f">${icon("grip", 10)}<span>拖住顶部横杠，也能直接停靠</span></div>`;
    document.body.appendChild(menu);
    this.formMenu = menu;
    this.formMenuTrigger = trigger;
    trigger.setAttribute("aria-expanded", "true");
    const r = trigger.getBoundingClientRect();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const left = Math.min(Math.max(10, r.left), vw - w - 10);
    let top = r.top - h - 8;
    if (top < 10) top = Math.min(r.bottom + 8, vh - h - 10);
    menu.style.left = `${left}px`;
    menu.style.top = `${Math.max(10, top)}px`;
    const curBtn = menu.querySelector(".bzhm-fmi.on") || menu.querySelector(".bzhm-fmi");
    curBtn == null ? void 0 : curBtn.focus();
    window.addEventListener("scroll", this.closeFormMenuHandler, { passive: true });
    window.addEventListener("resize", this.closeFormMenuHandler, { passive: true });
  }
  closeFormMenu() {
    if (!this.formMenu) return;
    this.formMenu.remove();
    this.formMenu = null;
    window.removeEventListener("scroll", this.closeFormMenuHandler);
    window.removeEventListener("resize", this.closeFormMenuHandler);
    if (this.formMenuTrigger) {
      try {
        this.formMenuTrigger.setAttribute("aria-expanded", "false");
      } catch (e) {
      }
      this.formMenuTrigger = null;
    }
  }
  syncMenuCurrent() {
    if (!this.formMenu) return;
    this.formMenu.querySelectorAll("[data-menu-form]").forEach((el) => {
      const on = el.dataset.menuForm === this.hostKind;
      el.classList.toggle("on", on);
      el.setAttribute("aria-selected", String(on));
    });
  }
  handleDocClick(e) {
    var _a, _b;
    if (!this.formMenu) return;
    const target = e.target;
    const menu = this.formMenu;
    const item = target.closest("[data-menu-form]");
    if (item) {
      const kind = item.dataset.menuForm || "";
      this.closeFormMenu();
      if (kind && kind !== this.hostKind) (_b = (_a = this.api).place) == null ? void 0 : _b.call(_a, kind);
      return;
    }
    if (target.closest("[data-menu-close]")) {
      this.closeFormMenu();
      return;
    }
    if (menu.contains(target) || target.closest("[data-form-menu]")) return;
    this.closeFormMenu();
  }
  handleDocKey(e) {
    var _a;
    if (!this.formMenu) return;
    const items = Array.from(this.formMenu.querySelectorAll(".bzhm-fmi"));
    if (!items.length) return;
    const active = document.activeElement;
    const at = active ? items.indexOf(active) : -1;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this.closeFormMenu();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = at < 0 ? step > 0 ? 0 : items.length - 1 : (at + step + items.length) % items.length;
      (_a = items[next]) == null ? void 0 : _a.focus();
    }
  }
};
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function escapeAttr(s) {
  return escapeHtml(s);
}

// src/host/host.ts
var import_obsidian3 = require("obsidian");

// src/host/view.ts
var import_obsidian2 = require("obsidian");
var HOME_VIEW_PREFIX = "bz-home-view";
var HOME_VIEW_TYPE = HOME_VIEW_PREFIX;
function homeViewType(copyId) {
  return copyId === "main" ? HOME_VIEW_TYPE : `${HOME_VIEW_PREFIX}-${copyId}`;
}
var HomeView = class extends import_obsidian2.ItemView {
  constructor(leaf, manager, viewType, titleOf) {
    super(leaf);
    this.manager = manager;
    this.viewType = viewType;
    this.titleOf = titleOf;
  }
  getViewType() {
    return this.viewType;
  }
  getDisplayText() {
    return this.titleOf();
  }
  getIcon() {
    return "layout-grid";
  }
  async onOpen() {
    var _a;
    this.contentEl.addClass("bz-home-view-content");
    (_a = this.contentEl.closest(".workspace-leaf-content")) == null ? void 0 : _a.setAttribute("data-type", this.viewType);
    this.manager.attachToView(this);
  }
  async onClose() {
    this.manager.detachFromView(this);
  }
};

// src/host/host.ts
var KIND_NAME = {
  float: "浮窗",
  left: "左栏页",
  right: "右栏页",
  tab: "标签页",
  bottom: "底栏",
  island: "灵动岛",
  "edge-left": "左贴边",
  "edge-right": "右贴边",
  ribbon: "图标区",
  statusbar: "状态栏",
  header: "页眉图标"
};
var floatZ = 20;
var LEGACY_KIND = {
  dock: "bottom",
  status: "statusbar"
};
var HostManager = class {
  constructor(plugin, panel, copyId) {
    this.kind = "float";
    this.floatPos = null;
    this.floatSize = null;
    this.floatResizeObserver = null;
    this.floatLayer = null;
    this.shelf = null;
    this.ghost = null;
    this.drag = null;
    /** 标签头 → 它所属的 leaf，window 级拦截时用来认「这块标签是不是我们自己的」 */
    this.tabHeaderLeaves = /* @__PURE__ */ new WeakMap();
    /** 原生标签拖拽拦截器：只要装一次，dispose 时摘掉 */
    this.tabDragGuard = null;
    this.zone = null;
    this.dropEl = null;
    this.dropWashEl = null;
    this.dropHintEl = null;
    /** 浮窗拖动时跟着指针的纸片（原型 demo 里那张 84 层的纸） */
    this.dragPaper = null;
    this.dragPaperRect = null;
    /** 缩略形态点击兼作拖动：拖完的 click 要吞掉，别又展开浮窗 */
    this.suppressClickUntil = 0;
    this.bottomEl = null;
    this.islandEl = null;
    this.edgeEl = null;
    this.edgeCloseTimer = 0;
    this.ribbonEl = null;
    this.statusbarEl = null;
    this.headerViews = /* @__PURE__ */ new Set();
    this.headerActions = [];
    this.saveTimer = null;
    this.escHandler = null;
    /** 缩略形态（底栏 / 岛 / 图标区 / 状态栏 / 页眉）点开时挂在触发物旁的完整面板 */
    this.popEl = null;
    this.popKind = null;
    this.popOutside = null;
    /** 换形态纸片：连点两下时后一次作废前一次 */
    this.morphToken = 0;
    this.morphEl = null;
    var _a;
    this.plugin = plugin;
    this.panel = panel;
    this.copyId = copyId;
    const data = plugin.getCopyData(copyId);
    if (plugin.restoreFloat) {
      if ((data == null ? void 0 : data.float) && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
        this.floatPos = { x: data.float.x, y: data.float.y };
      }
      if ((data == null ? void 0 : data.floatSize) && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h) && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
        this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
      }
    }
    const raw = String((data == null ? void 0 : data.kind) || "");
    this.kind = (_a = LEGACY_KIND[raw]) != null ? _a : raw || "float";
  }
  get viewType() {
    return this.plugin.viewTypeOf(this.copyId);
  }
  /** 哪份面板被碰过，命令面板的 place/open 就作用于哪份 */
  markActive() {
    this.plugin.setActiveCopy(this.copyId);
  }
  raiseFloat() {
    var _a;
    if (!((_a = this.floatLayer) == null ? void 0 : _a.isConnected)) return;
    if (floatZ >= 44) floatZ = 20;
    this.floatLayer.style.zIndex = String(++floatZ);
  }
  get app() {
    return this.plugin.app;
  }
  /* ==================== 生命周期 ==================== */
  /** 启动恢复：只挂常驻形态（底栏 / 灵动岛 / 贴边 / 图标入口），内容不自动打开 */
  async restore() {
    var _a;
    const data = this.plugin.getCopyData(this.copyId);
    if (this.plugin.restoreFloat) {
      if ((data == null ? void 0 : data.float) && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
        this.floatPos = { x: data.float.x, y: data.float.y };
      }
      if ((data == null ? void 0 : data.floatSize) && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h) && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
        this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
      }
    }
    const raw = String((data == null ? void 0 : data.kind) || "");
    const kind = (_a = LEGACY_KIND[raw]) != null ? _a : raw;
    if (!kind) return;
    if (import_obsidian3.Platform.isMobile && !["float", "left", "right", "tab"].includes(kind)) {
      this.kind = "float";
      return;
    }
    this.kind = kind;
    if (kind === "bottom") this.mountBottom();
    else if (kind === "island") this.mountIsland();
    else if (kind === "edge-left") this.mountEdge("left");
    else if (kind === "edge-right") this.mountEdge("right");
    else if (kind === "ribbon") this.mountRibbonEntry();
    else if (kind === "statusbar") this.mountStatusbarEntry();
    else if (kind === "header") this.mountHeaderEntry();
    if (!["float", "left", "right", "tab"].includes(kind)) this.enter(kind);
  }
  /** 命令入口：按上次形态打开；已显示就收起 */
  open() {
    const root = this.panel.get();
    if (root && this.isVisible() && this.ownerOf(root) !== null) {
      this.close();
      return;
    }
    switch (this.kind) {
      case "left":
      case "right":
        void this.openSide(this.kind);
        return;
      case "tab":
        void this.openTab();
        return;
      case "edge-left":
      case "edge-right":
        this.openEdge();
        return;
      case "bottom":
      case "island":
      case "ribbon":
      case "statusbar":
      case "header":
        this.showPop(this.kind);
        return;
      case "float":
      default:
        this.showFloat();
    }
  }
  /** 关闭当前宿主（浮窗隐藏 / 关闭我们自己的 leaf / 收起缩略形态） */
  close() {
    var _a;
    const root = this.panel.get();
    if (!root) return;
    const owner = this.ownerOf(root);
    if (owner === "float") {
      this.hideFloat();
      return;
    }
    if (owner === "left" || owner === "right" || owner === "tab") {
      const leaf = this.hostLeaf(root);
      if (leaf) leaf.detach();
      else this.hidePanel();
      return;
    }
    if (owner === "edge-left" || owner === "edge-right") {
      (_a = this.edgeEl) == null ? void 0 : _a.classList.remove("bz-home-edge--open");
      this.hidePanel();
      return;
    }
    if (owner && (owner === "bottom" || owner === "island" || owner === "ribbon" || owner === "statusbar" || owner === "header")) {
      this.hidePop();
      return;
    }
    this.hidePanel();
  }
  isVisible() {
    const root = this.panel.get();
    if (!(root == null ? void 0 : root.isConnected)) return false;
    if (this.floatLayer && root.closest(".bz-home-float-layer")) {
      return this.floatLayer.style.display !== "none";
    }
    return true;
  }
  /* ==================== 浮窗 ==================== */
  showFloat() {
    this.markActive();
    this.hidePop();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar", "header");
    this.detachAllLeaves();
    const root = this.panel.ensure();
    const layer = this.ensureFloatLayer();
    layer.appendChild(root);
    if (!root.querySelector(".bz-home-resize")) {
      const corner = document.createElement("i");
      corner.className = "bz-home-resize";
      root.appendChild(corner);
    }
    layer.style.display = "";
    root.classList.add("bz-home-host--float");
    root.classList.remove("bz-home-host--embedded", "bz-home-host--edge", "bz-home-host--pop");
    if (this.floatSize) this.applyFloatSize(root, this.displayFloatSize());
    if (this.floatPos) this.applyFloatPos(root, this.clampFloatPos(root, this.floatPos));
    else {
      root.classList.remove("bz-home-host--positioned");
      root.style.left = "";
      root.style.top = "";
    }
    this.raiseFloat();
    this.observeFloatResize(root);
    this.panel.setHost("float", KIND_NAME.float);
    this.kind = "float";
    this.persist();
    this.installGrip(root);
    this.installEsc();
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.enter("float");
  }
  hideFloat() {
    if (this.floatLayer) this.floatLayer.style.display = "none";
    this.removeEsc();
  }
  ensureFloatLayer() {
    var _a;
    if ((_a = this.floatLayer) == null ? void 0 : _a.isConnected) return this.floatLayer;
    const layer = document.createElement("div");
    layer.className = "bz-home-float-layer";
    document.body.appendChild(layer);
    this.floatLayer = layer;
    return layer;
  }
  applyFloatPos(root, pos) {
    root.classList.add("bz-home-host--positioned");
    root.style.left = `${Math.round(pos.x)}px`;
    root.style.top = `${Math.round(pos.y)}px`;
  }
  /** 离开浮窗时清掉记忆尺寸：侧栏 / 标签页 / 贴边都有各自的 100% 宽度，不能带着 880 进去 */
  clearFloatSize(root) {
    const panel = root.querySelector(".bzhm-panel");
    if (!panel) return;
    panel.style.width = "";
    panel.style.height = "";
  }
  /** 浮窗尺寸按视口收一下：桌面存的是 840×600（与原型一致），手机 390 宽不能照搬 */
  displayFloatSize() {
    var _a;
    const saved = (_a = this.floatSize) != null ? _a : { w: 840, h: 600 };
    const maxW = Math.max(300, window.innerWidth - 16);
    const maxH = Math.max(260, window.innerHeight - 16);
    return { w: Math.min(saved.w, maxW), h: Math.min(saved.h, maxH) };
  }
  /** 记浮窗尺寸：resize 手柄作用在 .bzhm-panel 上，内联样式也落它 */
  applyFloatSize(root, size) {
    const panel = root.querySelector(".bzhm-panel");
    if (!panel) return;
    panel.style.width = `${Math.round(size.w)}px`;
    panel.style.height = `${Math.round(size.h)}px`;
  }
  /** 用户拖右下角改尺寸后记下来；只在浮窗态且桌面端记，嵌进侧栏/移动端全屏的不算 */
  observeFloatResize(root) {
    var _a;
    (_a = this.floatResizeObserver) == null ? void 0 : _a.disconnect();
    this.floatResizeObserver = null;
    if (typeof ResizeObserver === "undefined") return;
    const panel = root.querySelector(".bzhm-panel");
    if (!panel) return;
    this.floatResizeObserver = new ResizeObserver(() => {
      if (this.kind !== "float" || !root.closest(".bz-home-float-layer")) return;
      if (window.innerWidth <= 768) return;
      const w = Math.round(panel.offsetWidth);
      const h = Math.round(panel.offsetHeight);
      if (w < 300 || h < 260) return;
      if (this.floatSize && Math.abs(this.floatSize.w - w) < 1 && Math.abs(this.floatSize.h - h) < 1) return;
      this.floatSize = { w, h };
      this.persist();
    });
    this.floatResizeObserver.observe(panel);
  }
  /** 恢复记忆位置时夹回视口：换过显示器 / 改过缩放后，旧坐标可能整块落在屏幕外 */
  clampFloatPos(root, pos) {
    const r = root.getBoundingClientRect();
    const w = r.width || 840;
    const h = r.height || 600;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return {
      x: Math.min(Math.max(8, pos.x), maxX),
      y: Math.min(Math.max(8, pos.y), maxY)
    };
  }
  /* ==================== 原生侧栏 / 标签页 ==================== */
  async openSide(side) {
    this.hidePop();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar", "header");
    this.detachAllLeaves();
    let leaf = await this.app.workspace.ensureSideLeaf(this.viewType, side, {
      active: true,
      reveal: true
    });
    if (this.isStaleLeaf(leaf)) {
      leaf.detach();
      leaf = await this.app.workspace.ensureSideLeaf(this.viewType, side, {
        active: true,
        reveal: true
      });
    }
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.kind = side;
    this.plugin.refreshCompanionStates();
    this.persist();
  }
  async openTab() {
    this.hidePop();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar", "header");
    let existing = this.app.workspace.getLeavesOfType(this.viewType).find((l) => this.sideOf(l) === null);
    if (existing && this.isStaleLeaf(existing)) {
      existing.detach();
      existing = void 0;
    }
    const leaf = existing != null ? existing : this.app.workspace.getLeaf("tab");
    if (existing) this.app.workspace.revealLeaf(existing);
    else await leaf.setViewState({ type: this.viewType, active: true });
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.detachAllLeaves(leaf);
    this.kind = "tab";
    this.panel.setHost("tab", KIND_NAME.tab);
    this.plugin.refreshCompanionStates();
    this.persist();
  }
  /** 热重载后旧插件留下的同类型视图：instanceof 不认，得换一个真正属于本轮插件的视图 */
  isStaleLeaf(leaf) {
    var _a;
    if (!leaf) return false;
    const view = leaf.view;
    return ((_a = view == null ? void 0 : view.getViewType) == null ? void 0 : _a.call(view)) === this.viewType && !(view instanceof HomeView);
  }
  async ensureView(leaf) {
    if (!(leaf.view instanceof HomeView)) {
      await leaf.setViewState({ type: this.viewType, active: true });
    }
  }
  /** 视图打开：面板根搬进视图容器 */
  attachToView(view) {
    var _a;
    this.markActive();
    this.hidePop();
    const root = this.panel.ensure();
    if (root.parentElement !== view.contentEl) view.contentEl.appendChild(root);
    root.classList.add("bz-home-host--embedded");
    root.classList.remove("bz-home-host--float", "bz-home-host--positioned", "bz-home-host--edge", "bz-home-host--pop");
    root.style.left = "";
    root.style.top = "";
    this.clearFloatSize(root);
    this.hideFloat();
    this.installGrip(root);
    const leaf = view.leaf;
    this.kind = leaf ? (_a = this.sideOf(leaf)) != null ? _a : "tab" : "tab";
    const isTab = this.kind === "tab";
    view.contentEl.classList.toggle("bz-home-view-content--tab", isTab);
    view.contentEl.classList.toggle("bz-home-view-content--side", !isTab);
    if (leaf) this.bindTabHeader(leaf);
    this.panel.setHost(this.kind, KIND_NAME[this.kind]);
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.enter(this.kind);
    if (leaf && isTab) this.glowTabHeader(leaf);
    this.persist();
  }
  /** 视图关闭（用户点 × / 插件卸载）：面板根先寄存，不销毁 */
  detachFromView(view) {
    const root = this.panel.get();
    if (root && view.contentEl.contains(root)) this.hidePanel();
  }
  sideOf(leaf) {
    const el = leaf.containerEl;
    if (el == null ? void 0 : el.closest(".workspace-split.mod-left-split")) return "left";
    if (el == null ? void 0 : el.closest(".workspace-split.mod-right-split")) return "right";
    return null;
  }
  /* ==================== 底部 Dock ==================== */
  mountBottom() {
    var _a;
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral("island", "edge", "ribbon", "statusbar", "header");
    this.hideFloat();
    this.hidePanel();
    if ((_a = this.bottomEl) == null ? void 0 : _a.isConnected) return;
    const dock = document.createElement("div");
    dock.className = "bz-home-bottom";
    const grip = document.createElement("button");
    grip.type = "button";
    grip.className = "bz-home-bottom-grip";
    grip.title = "拖动换形态";
    grip.setAttribute("aria-label", "拖动换形态");
    grip.innerHTML = formIconHtml("grip", 14);
    this.bindCompactDrag(grip);
    const items = document.createElement("div");
    items.className = "bz-home-bottom-items";
    for (const e of this.plugin.entriesFor(this.copyId).slice(0, 3)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bz-home-bottom-item";
      btn.dataset.tip = e.name;
      btn.setAttribute("aria-label", e.name);
      if (e.color) btn.style.color = e.color;
      btn.innerHTML = entryGlyphHtml(e, 20);
      this.mountLucide(btn);
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.runEntry(e);
      });
      items.appendChild(btn);
    }
    const div = document.createElement("i");
    div.className = "bz-home-bottom-div";
    const home = document.createElement("button");
    home.type = "button";
    home.className = "bz-home-bottom-home bz-home-pop-trigger";
    home.title = "入口";
    home.setAttribute("aria-label", "入口");
    home.innerHTML = `<span class="bz-home-bottom-brand">${brandHtml(15)}</span><span class="bz-home-bottom-txt">入口</span><span class="bz-home-tdots"><i></i><i></i><i></i></span>`;
    home.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!this.clickAllowed()) return;
      this.togglePop("bottom");
    });
    dock.append(grip, items, div, home);
    document.body.appendChild(dock);
    this.bottomEl = dock;
    this.kind = "bottom";
    this.persist();
  }
  /* ==================== 顶部灵动岛 ==================== */
  mountIsland() {
    var _a;
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral("bottom", "edge", "ribbon", "statusbar", "header");
    this.hideFloat();
    this.hidePanel();
    if ((_a = this.islandEl) == null ? void 0 : _a.isConnected) return;
    const island = document.createElement("div");
    island.className = "bz-home-island bz-home-pop-trigger";
    island.title = "入口";
    island.setAttribute("role", "button");
    island.setAttribute("aria-label", "入口");
    const dots = document.createElement("span");
    dots.className = "bz-home-tdots bz-home-island-dots";
    for (let i = 0; i < 3; i += 1) dots.appendChild(document.createElement("i"));
    const time = document.createElement("span");
    time.className = "bz-home-island-time";
    const now = /* @__PURE__ */ new Date();
    time.textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const sub = document.createElement("span");
    sub.className = "bz-home-island-sub";
    const hot = this.plugin.hotCount(this.copyId);
    sub.textContent = hot > 0 ? `${hot} 个入口有动静` : "今天还没有动静";
    island.append(dots, time, sub);
    island.addEventListener("click", () => {
      if (!this.clickAllowed()) return;
      this.togglePop("island");
    });
    this.bindCompactDrag(island);
    document.body.appendChild(island);
    this.islandEl = island;
    this.kind = "island";
    this.persist();
  }
  /* ==================== 贴边自动显隐 ==================== */
  mountEdge(side) {
    var _a;
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral("bottom", "island", "ribbon", "statusbar", "header");
    this.hideFloat();
    if ((_a = this.edgeEl) == null ? void 0 : _a.isConnected) {
      if (this.kind === `edge-${side}`) return;
      this.clearPeripheral("edge");
    }
    const edge = document.createElement("div");
    edge.className = `bz-home-edge bz-home-edge--${side}`;
    const rail = document.createElement("div");
    rail.className = "bz-home-edge-rail";
    rail.setAttribute("role", "button");
    rail.setAttribute("aria-label", "入口（拖动换形态）");
    rail.title = "入口 · 拖动换形态";
    const dots = document.createElement("span");
    dots.className = "bz-home-edge-dots";
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement("i");
      dots.appendChild(dot);
    }
    const cap = document.createElement("span");
    cap.className = "bz-home-edge-cap";
    cap.innerHTML = formIconHtml(side === "left" ? "chevRight" : "chevLeft", 10);
    rail.append(dots, cap);
    const panel = document.createElement("div");
    panel.className = "bz-home-edge-panel";
    edge.append(rail, panel);
    document.body.appendChild(edge);
    this.edgeEl = edge;
    const open = () => {
      window.clearTimeout(this.edgeCloseTimer);
      if (edge.classList.contains("bz-home-edge--open")) return;
      this.hidePop();
      edge.classList.add("bz-home-edge--open");
      const root = this.panel.ensure();
      if (root.parentElement !== panel) {
        root.classList.add("bz-home-host--edge");
        root.classList.remove("bz-home-host--float", "bz-home-host--positioned", "bz-home-host--pop");
        root.style.left = "";
        root.style.top = "";
        this.clearFloatSize(root);
        panel.appendChild(root);
        this.hideFloat();
        this.installGrip(root);
        this.installEsc();
        this.panel.setHost(side === "left" ? "edge-left" : "edge-right", KIND_NAME[side === "left" ? "edge-left" : "edge-right"]);
        this.plugin.refreshCompanionStates();
        this.panel.render();
      }
    };
    const scheduleClose = () => {
      window.clearTimeout(this.edgeCloseTimer);
      this.edgeCloseTimer = window.setTimeout(() => edge.classList.remove("bz-home-edge--open"), 620);
    };
    if (this.plugin.hoverExpand) rail.addEventListener("mouseenter", open);
    rail.addEventListener("click", () => {
      if (!this.clickAllowed()) return;
      open();
    });
    this.bindCompactDrag(rail);
    panel.addEventListener("mouseenter", () => window.clearTimeout(this.edgeCloseTimer));
    panel.addEventListener("mouseleave", scheduleClose);
    edge.addEventListener("mouseleave", scheduleClose);
    this.kind = `edge-${side}`;
    this.persist();
  }
  openEdge() {
    const edge = this.edgeEl;
    if (!edge) return;
    this.hidePop();
    edge.classList.add("bz-home-edge--open");
    const panel = edge.querySelector(".bz-home-edge-panel");
    if (!panel) return;
    const root = this.panel.ensure();
    if (root.parentElement !== panel) {
      root.classList.add("bz-home-host--edge");
      root.classList.remove("bz-home-host--float", "bz-home-host--positioned", "bz-home-host--pop");
      root.style.left = "";
      root.style.top = "";
      this.clearFloatSize(root);
      panel.appendChild(root);
      this.installGrip(root);
      this.panel.setHost(this.kind === "edge-right" ? "edge-right" : "edge-left", KIND_NAME[this.kind === "edge-right" ? "edge-right" : "edge-left"]);
      this.plugin.refreshCompanionStates();
      this.panel.render();
    }
    this.installEsc();
  }
  /* ==================== 图标入口（ribbon / 状态栏 / 右上角） ==================== */
  mountRibbonEntry() {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral("bottom", "island", "edge", "statusbar", "header");
    this.hideFloat();
    this.hidePanel();
    if (!this.ribbonEl) {
      this.ribbonEl = this.plugin.addRibbonIcon("layout-grid", "入口", () => {
        if (!this.clickAllowed()) return;
        this.togglePop("ribbon");
      });
      this.ribbonEl.classList.add("bz-home-ribbon", "bz-home-pop-trigger");
      this.ribbonEl.innerHTML = brandHtml(17);
      this.bindCompactDrag(this.ribbonEl);
    }
    this.kind = "ribbon";
    this.persist();
  }
  mountStatusbarEntry() {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "header");
    this.hideFloat();
    this.hidePanel();
    if (!this.statusbarEl) {
      const el = this.plugin.addStatusBarItem();
      el.addClass("bz-home-statusbar", "bz-home-pop-trigger");
      const ic = el.createSpan({ cls: "bz-home-statusbar-ic" });
      ic.innerHTML = brandHtml(10);
      el.createSpan({ text: `入口 ${this.plugin.entriesFor(this.copyId).length}`, cls: "bz-home-statusbar-label" });
      el.title = "入口（拖动换形态）";
      el.addEventListener("click", () => {
        if (!this.clickAllowed()) return;
        this.togglePop("statusbar");
      });
      this.statusbarEl = el;
      this.bindCompactDrag(el);
    }
    this.kind = "statusbar";
    this.persist();
  }
  mountHeaderEntry() {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar");
    this.hideFloat();
    this.hidePanel();
    this.installHeaderAction();
    this.kind = "header";
    this.persist();
  }
  /** 在当前激活的主区域视图右上角加一枚操作图标（侧栏 leaf 没有可见页眉，不能选它） */
  installHeaderAction() {
    const leaf = this.mainLeaf();
    const view = leaf == null ? void 0 : leaf.view;
    if (!(view == null ? void 0 : view.addAction) || this.headerViews.has(view)) return;
    this.headerViews.add(view);
    const el = view.addAction("layout-grid", "入口", () => {
      if (!this.clickAllowed()) return;
      this.togglePop("header");
    });
    if (el) {
      el.classList.add("bz-home-header-action", "bz-home-pop-trigger");
      el.innerHTML = brandHtml(14);
      if (el.parentElement) el.parentElement.appendChild(el);
      this.headerActions.push(el);
      this.bindCompactDrag(el);
    }
  }
  /** 主区域最近的 leaf；activeLeaf 可能是侧栏书签/搜索页，页眉图标在那儿看不见 */
  mainLeaf() {
    var _a;
    const active = this.app.workspace.activeLeaf;
    if (active && this.sideOf(active) === null) return active;
    const ws = this.app.workspace;
    const recent = (_a = ws.getMostRecentLeaf) == null ? void 0 : _a.call(ws, ws.rootSplit);
    if (recent && this.sideOf(recent) === null) return recent;
    return null;
  }
  /* ==================== 面板动作 ==================== */
  /** 点入口：执行命令 / 回调；浮窗形态下让位 */
  runEntry(entry) {
    if (entry.target) {
      this.dismissForNavigation();
      void this.plugin.runEntry(entry, this.copyId);
      return;
    }
    let ok = false;
    try {
      if (entry.run) {
        void entry.run();
        ok = true;
      } else if (entry.command) {
        ok = this.app.commands.executeCommandById(entry.command) !== false;
      }
    } catch (e) {
      console.error("[bz-home] 入口执行失败", entry.id, e);
    }
    if (!ok) new import_obsidian3.Notice(`「${entry.name}」暂时不可用`);
    this.dismissForNavigation();
  }
  /** 打开内容后让出位置：浮窗/贴边收起；侧栏页、标签页留着，内容在新标签里打开 */
  dismissForNavigation() {
    var _a;
    const root = this.panel.get();
    if (!root) return;
    const owner = this.ownerOf(root);
    if (owner === "float") this.hideFloat();
    else if (owner === "bottom" || owner === "island" || owner === "ribbon" || owner === "statusbar" || owner === "header") {
      this.hidePop();
    } else if (owner === "edge-left" || owner === "edge-right") {
      (_a = this.edgeEl) == null ? void 0 : _a.classList.remove("bz-home-edge--open");
    }
  }
  /* ==================== 形态切换 / 清理 ==================== */
  /** 关掉所有由本插件创建的原生页（迁移到缩略形态时先收走，避免留下空标签） */
  detachAllLeaves(except) {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType)) {
      if (leaf === except) continue;
      leaf.detach();
    }
  }
  hidePanel() {
    const root = this.panel.get();
    if (!root) return;
    const shelf = this.ensureShelf();
    shelf.appendChild(root);
  }
  ensureShelf() {
    var _a;
    if ((_a = this.shelf) == null ? void 0 : _a.isConnected) return this.shelf;
    const el = document.createElement("div");
    el.className = "bz-home-shelf";
    el.style.display = "none";
    document.body.appendChild(el);
    this.shelf = el;
    return el;
  }
  clearPeripheral(...kinds) {
    for (const kind of kinds) {
      if (kind === "bottom" && this.bottomEl) {
        this.bottomEl.remove();
        this.bottomEl = null;
      } else if (kind === "island" && this.islandEl) {
        this.islandEl.remove();
        this.islandEl = null;
      } else if (kind === "edge" && this.edgeEl) {
        this.edgeEl.remove();
        this.edgeEl = null;
      } else if (kind === "ribbon" && this.ribbonEl) {
        this.ribbonEl.remove();
        this.ribbonEl = null;
      } else if (kind === "statusbar" && this.statusbarEl) {
        this.statusbarEl.remove();
        this.statusbarEl = null;
      } else if (kind === "header") {
        for (const el of this.headerActions) el.remove();
        this.headerActions = [];
        this.headerViews.clear();
      }
    }
  }
  /** 面板根当前挂在哪种宿主里 */
  ownerOf(root) {
    var _a, _b;
    if (root.closest(".bz-home-pop-layer")) return (_a = this.popKind) != null ? _a : this.kind;
    if (root.closest(".bz-home-float-layer")) return "float";
    if (root.closest(".bz-home-edge")) {
      return this.kind === "edge-right" ? "edge-right" : "edge-left";
    }
    const leaf = this.hostLeaf(root);
    if (leaf) return (_b = this.sideOf(leaf)) != null ? _b : "tab";
    return null;
  }
  hostLeaf(root) {
    var _a;
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType)) {
      const view = leaf.view;
      if ((_a = view == null ? void 0 : view.contentEl) == null ? void 0 : _a.contains(root)) return leaf;
    }
    return null;
  }
  /* ==================== ESC ==================== */
  installEsc() {
    if (this.escHandler) return;
    this.escHandler = (e) => {
      if (e.key !== "Escape") return;
      const root = this.panel.get();
      if (!root) return;
      if (document.querySelector(".modal-container")) return;
      this.close();
    };
    document.addEventListener("keydown", this.escHandler, true);
  }
  removeEsc() {
    if (!this.escHandler) return;
    document.removeEventListener("keydown", this.escHandler, true);
    this.escHandler = null;
  }
  /* ==================== 拖动（横杠 → 落点 → 搬家） ==================== */
  /**
   * 原生标签头也当拖动手柄：面板变成标签后，用户第一反应是拖标签本身，
   * 不是拖里面那条 12px 细杠。
   *
   * 这里必须把 Obsidian 自己的标签拖拽挡掉：标签头是 draggable 元素，原生
   * 拖拽一启动（dragstart → workspace.onDragLeaf）浏览器就会发 pointercancel，
   * 我们的 pointermove 链断在第 0.5 米，落点判定压根跑不到——于是拖到屏幕
   * 中间只会被原生拖成主区域标签，拖到功能区也没反应。
   *
   * 拦截点放在 window 的捕获阶段：比标签头自己的 dragstart 监听更早执行，
   * 还能顺手让 mousedown / pointerdown 不再往下传，原生拖拽连起手都不会有。
   */
  bindTabHeader(leaf) {
    const el = leaf.tabHeaderEl;
    if (!el) return;
    this.tabHeaderLeaves.set(el, leaf);
    this.guardNativeTabDrag();
    if (el.dataset.bzDragBound === "1") return;
    el.dataset.bzDragBound = "1";
    el.dataset.bzHomeTab = "1";
    el.setAttribute("title", "拖动标签换形态");
    el.setAttribute("draggable", "false");
  }
  /** 装一次 window 级拦截；点关闭按钮要放行，不能把关闭也吃了 */
  guardNativeTabDrag() {
    if (this.tabDragGuard) return;
    const headerOf = (target) => {
      const el = target;
      if (!el || typeof el.closest !== "function") return null;
      const header = el.closest('.workspace-tab-header[data-bz-home-tab="1"]');
      return header && this.tabHeaderLeaves.has(header) ? header : null;
    };
    const isCloseButton = (target) => {
      const el = target;
      return !!el && typeof el.closest === "function" && !!el.closest(".workspace-tab-header-inner-close-button");
    };
    const pointerdown = (e) => {
      if (e.button !== 0) return;
      const header = headerOf(e.target);
      if (!header || isCloseButton(e.target)) return;
      e.stopPropagation();
      this.beginDrag(e, true);
    };
    const mousedown = (e) => {
      if (e.button !== 0) return;
      if (!headerOf(e.target) || isCloseButton(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const dragstart = (e) => {
      if (!headerOf(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("pointerdown", pointerdown, true);
    window.addEventListener("mousedown", mousedown, true);
    window.addEventListener("dragstart", dragstart, true);
    this.tabDragGuard = { pointerdown, mousedown, dragstart };
  }
  /** 缩略形态：整个入口都能拖，点一下仍是原来的展开/打开行为 */
  bindCompactDrag(el) {
    if (!el || el.dataset.bzCompactDrag === "1") return;
    el.dataset.bzCompactDrag = "1";
    el.classList.add("bz-home-draggable");
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      this.beginDrag(e, false, true);
    });
  }
  /** 拖完缩略形态后，浏览器还会补一个 click；这个窗口内吞掉 */
  clickAllowed() {
    return Date.now() >= this.suppressClickUntil;
  }
  /** 面板图标表之外的入口图标仍用 Obsidian 自带的 Lucide */
  mountLucide(el) {
    for (const node of Array.from(el.querySelectorAll("[data-bz-lucide]"))) {
      (0, import_obsidian3.setIcon)(node, node.dataset.bzLucide || "box");
    }
  }
  /* ==================== 缩略形态：触发物旁弹出完整面板 ==================== */
  isPopOpen() {
    var _a;
    return !!((_a = this.popEl) == null ? void 0 : _a.isConnected);
  }
  showPop(kind) {
    var _a, _b, _c, _d;
    this.markActive();
    this.hidePop();
    this.hideFloat();
    this.detachAllLeaves();
    if (kind === "bottom" && !((_a = this.bottomEl) == null ? void 0 : _a.isConnected)) this.mountBottom();
    else if (kind === "island" && !((_b = this.islandEl) == null ? void 0 : _b.isConnected)) this.mountIsland();
    else if (kind === "ribbon" && !((_c = this.ribbonEl) == null ? void 0 : _c.isConnected)) this.mountRibbonEntry();
    else if (kind === "statusbar" && !((_d = this.statusbarEl) == null ? void 0 : _d.isConnected)) this.mountStatusbarEntry();
    else if (kind === "header" && this.headerActions.length === 0) this.mountHeaderEntry();
    const layer = document.createElement("div");
    layer.className = `bz-home-pop-layer bz-home-pop-layer--${kind}`;
    const root = this.panel.ensure();
    layer.appendChild(root);
    document.body.appendChild(layer);
    root.classList.add("bz-home-host--pop");
    root.classList.remove("bz-home-host--float", "bz-home-host--embedded", "bz-home-host--edge", "bz-home-host--positioned");
    root.style.left = "";
    root.style.top = "";
    this.clearFloatSize(root);
    this.panel.setHost(kind, KIND_NAME[kind]);
    this.kind = kind;
    this.popEl = layer;
    this.popKind = kind;
    this.persist();
    this.installGrip(root);
    this.installEsc();
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.bindPopOutside();
  }
  hidePop() {
    if (this.popOutside) {
      document.removeEventListener("pointerdown", this.popOutside, true);
      this.popOutside = null;
    }
    if (!this.popEl) return;
    this.popEl.remove();
    this.popEl = null;
    this.popKind = null;
    this.hidePanel();
    this.removeEsc();
  }
  togglePop(kind) {
    if (this.isPopOpen()) {
      this.hidePop();
      return;
    }
    this.showPop(kind);
  }
  bindPopOutside() {
    if (this.popOutside) return;
    this.popOutside = (e) => {
      var _a;
      if (!((_a = this.popEl) == null ? void 0 : _a.isConnected)) return;
      const target = e.target;
      if (!target) return;
      if (this.popEl.contains(target)) return;
      if (target.closest(".bzhm-fmenu")) return;
      if (target.closest(".bz-home-pop-trigger")) return;
      this.hidePop();
    };
    document.addEventListener("pointerdown", this.popOutside, true);
  }
  /** 直接打开（没有旧面板可量）时按落点方向入场；换形态走纸片，不走这里。
   *  与原型一致：左/右/标签页动的是「页」，底栏/岛/贴边/三枚小图标动的是触发物本身，
   *  浮窗与弹层直接出现（原型里它们的入场靠纸片 ghost）。 */
  enter(kind) {
    const root = this.panel.get();
    if (root) {
      for (const cls of Array.from(root.classList)) {
        if (cls.startsWith("bz-home-host--enter-")) root.classList.remove(cls);
      }
    }
    this.settleNote(kind);
    this.syncSpots(kind);
    if (kind === "bottom" || kind === "island" || kind === "edge-left" || kind === "edge-right" || kind === "ribbon" || kind === "statusbar" || kind === "header") {
      this.enterTrigger(kind);
      return;
    }
    if (kind === "float" || !root) return;
    void root.offsetWidth;
    root.classList.add(`bz-home-host--enter-${kind}`);
  }
  /** 小图标/状态栏/页眉入口：当前形态那一枚常驻借色描边（原型 .spot） */
  syncSpots(kind) {
    var _a, _b;
    (_a = this.ribbonEl) == null ? void 0 : _a.classList.toggle("bz-home-spot", kind === "ribbon");
    (_b = this.statusbarEl) == null ? void 0 : _b.classList.toggle("bz-home-spot", kind === "statusbar");
    const head = this.headerActions[this.headerActions.length - 1];
    head == null ? void 0 : head.classList.toggle("bz-home-spot", kind === "header");
  }
  /** 原型里正文会跟着形态变一下：左/右栏页推 12px，其余形态轻微下沉一次 */
  settleNote(kind) {
    var _a;
    if (kind === "tab") return;
    const leaf = this.mainLeaf();
    const view = leaf == null ? void 0 : leaf.view;
    if (!view || ((_a = view.getViewType) == null ? void 0 : _a.call(view)) !== "markdown" || !view.contentEl) return;
    const el = view.contentEl;
    const cls = kind === "left" ? "bz-home-note-settle-r" : kind === "right" ? "bz-home-note-settle-l" : "bz-home-note-sink";
    el.classList.remove("bz-home-note-sink", "bz-home-note-settle-l", "bz-home-note-settle-r");
    void el.offsetWidth;
    el.classList.add(cls);
    const done = () => {
      el.classList.remove(cls);
    };
    el.addEventListener("animationend", done, { once: true });
  }
  /** 触发物自己的入场：dockRise / islandDrop / railInL·R / spotPulse(.62s) */
  enterTrigger(kind) {
    var _a, _b, _c;
    let el = null;
    if (kind === "bottom") el = this.bottomEl;
    else if (kind === "island") el = this.islandEl;
    else if (kind === "edge-left" || kind === "edge-right") {
      el = (_b = (_a = this.edgeEl) == null ? void 0 : _a.querySelector(".bz-home-edge-rail")) != null ? _b : null;
    } else if (kind === "ribbon") el = this.ribbonEl;
    else if (kind === "statusbar") el = this.statusbarEl;
    else if (kind === "header") el = (_c = this.headerActions[this.headerActions.length - 1]) != null ? _c : null;
    if (!el) return;
    const cls = `bz-home-trigger-enter--${kind}`;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    const done = () => {
      el == null ? void 0 : el.classList.remove(cls);
    };
    el.addEventListener("animationend", done, { once: true });
  }
  /** 标签页进场时给标签头一道紫色内发光（原型 tabGlow） */
  glowTabHeader(leaf) {
    const run = () => {
      const el = leaf.tabHeaderEl;
      if (!el || !el.isConnected) return;
      el.classList.remove("bz-home-tab-glow");
      void el.offsetWidth;
      el.classList.add("bz-home-tab-glow");
      window.setTimeout(() => el.classList.remove("bz-home-tab-glow"), 760);
    };
    requestAnimationFrame(() => requestAnimationFrame(run));
    window.setTimeout(run, 120);
  }
  installGrip(root) {
    if (root.dataset.bzCloseBound !== "1") {
      root.dataset.bzCloseBound = "1";
      root.addEventListener("click", (e) => {
        if (e.target.closest("[data-home-close]")) this.close();
      });
    }
    if (root.dataset.bzRaiseBound !== "1") {
      root.dataset.bzRaiseBound = "1";
      root.addEventListener("pointerdown", () => {
        this.markActive();
        this.raiseFloat();
      }, true);
    }
    const grip = root.querySelector(".bzhm-grip");
    if (!grip || grip.dataset.bzBound === "1") return;
    grip.dataset.bzBound = "1";
    grip.addEventListener("pointerdown", (e) => this.beginDrag(e));
  }
  beginDrag(e, fromTabHeader = false, fromCompact = false) {
    var _a;
    if (e.button !== 0) return;
    const root = this.panel.ensure();
    if (!root) return;
    this.markActive();
    if (!fromTabHeader && !fromCompact) {
      e.preventDefault();
      e.stopPropagation();
    }
    const grip = fromTabHeader || fromCompact ? null : e.target.closest(".bzhm-grip");
    try {
      (_a = grip == null ? void 0 : grip.setPointerCapture) == null ? void 0 : _a.call(grip, e.pointerId);
    } catch (e2) {
    }
    const rect = root.getBoundingClientRect();
    const fromFloat = !fromCompact && !!root.closest(".bz-home-float-layer");
    this.drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origin: { x: rect.left, y: rect.top },
      size: { w: rect.width, h: rect.height },
      moved: false,
      fromFloat,
      fromCompact,
      fromTabHeader,
      root
    };
    if (fromFloat) {
      root.classList.add("bz-home-host--dragging", "bz-home-host--drag-ghost");
      this.showDragPaper(rect);
    } else {
      root.classList.add("bz-home-host--dragging-out");
    }
    const move = (ev) => this.onDragMove(ev);
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      void this.onDragEnd(ev);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  onDragMove(e) {
    var _a;
    const st = this.drag;
    if (!st) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    st.moved = true;
    if (st.fromFloat) {
      const x = Math.max(8, Math.min(window.innerWidth - 80, st.origin.x + dx));
      const y = Math.max(8, Math.min(window.innerHeight - 60, st.origin.y + dy));
      const zoneNow = this.hitTest(e.clientX, e.clientY);
      if ((zoneNow == null ? void 0 : zoneNow.rect) && zoneNow.rect.height >= 200) {
        const r = zoneNow.rect;
        const radius = zoneNow.kind === "left" || zoneNow.kind === "right" ? "0px" : "18px";
        this.positionDragPaper(r.left, r.top, r.width, r.height, radius);
      } else {
        this.positionDragPaper(x, y, st.size.w, st.size.h, "18px");
      }
    } else {
      this.showGhost(e.clientX, e.clientY);
    }
    const zone = this.hitTest(e.clientX, e.clientY);
    if ((zone == null ? void 0 : zone.kind) !== ((_a = this.zone) == null ? void 0 : _a.kind)) this.setZone(zone, e.clientX, e.clientY);
    else if (zone) this.positionHint(e.clientX, e.clientY);
  }
  /** 浮窗拖动时的纸片：和换形态的那张同一套皮（.bz-home-motion-ghost） */
  showDragPaper(rect) {
    var _a;
    this.clearDragPaper();
    const paper = document.createElement("div");
    paper.className = "bz-home-motion-ghost";
    paper.innerHTML = `<span class="bz-home-mg-grip"></span><span class="bz-home-mg-brand">${brandHtml(18)}</span>`;
    document.body.appendChild(paper);
    this.dragPaper = paper;
    const panelEl = (_a = this.panel.get()) == null ? void 0 : _a.querySelector(".bzhm-panel");
    const radius = panelEl ? getComputedStyle(panelEl).borderRadius : "18px";
    this.positionDragPaper(rect.left, rect.top, rect.width, rect.height, radius);
  }
  positionDragPaper(x, y, w, h, radius) {
    const paper = this.dragPaper;
    if (!paper) return;
    paper.style.left = `${Math.round(x)}px`;
    paper.style.top = `${Math.round(y)}px`;
    paper.style.width = `${Math.round(w)}px`;
    paper.style.height = `${Math.round(h)}px`;
    paper.style.borderRadius = radius;
    this.dragPaperRect = { x, y, w, h };
  }
  clearDragPaper() {
    var _a;
    (_a = this.dragPaper) == null ? void 0 : _a.remove();
    this.dragPaper = null;
    this.dragPaperRect = null;
  }
  fadeDragPaper() {
    const paper = this.dragPaper;
    if (!paper) return;
    this.dragPaper = null;
    paper.style.transition = "opacity .3s ease";
    paper.style.opacity = "0";
    window.setTimeout(() => paper.remove(), 320);
  }
  async onDragEnd(e) {
    const st = this.drag;
    this.drag = null;
    if (!st) return;
    const zone = this.zone;
    this.clearGhost();
    this.clearZone();
    st.root.classList.remove("bz-home-host--dragging", "bz-home-host--dragging-out", "bz-home-host--drag-ghost");
    if (!st.moved) {
      this.clearDragPaper();
      return;
    }
    if (st.fromCompact) this.suppressClickUntil = Date.now() + 350;
    if (st.fromFloat) {
      const paper = this.dragPaperRect;
      if (zone) {
        await this.migrate(zone.kind, true);
        this.fadeDragPaper();
        return;
      }
      this.clearDragPaper();
      if (paper) {
        const x = Math.max(8, Math.min(window.innerWidth - 80, paper.x));
        const y = Math.max(8, Math.min(window.innerHeight - 60, paper.y));
        this.floatPos = { x, y };
        this.applyFloatPos(st.root, this.floatPos);
      }
      this.persist();
      return;
    }
    if (!zone) {
      this.showFloat();
      return;
    }
    await this.migrate(zone.kind);
  }
  /** 拖动落点判定（按可见区域，不靠 elementFromPoint：浮窗自身会挡住指针） */
  hitTest(x, y) {
    var _a;
    const q = (sel) => document.querySelector(sel);
    const rectOf = (el) => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return r;
    };
    const within = (r) => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const status = rectOf(q(".status-bar"));
    if (within(status)) return { kind: "statusbar", rect: status };
    if (y <= 4) return { kind: "island" };
    const left = rectOf(q(".workspace-split.mod-left-split"));
    const right = rectOf(q(".workspace-split.mod-right-split"));
    const leftOpen = !!left && left.width > 40;
    const rightOpen = !!right && right.width > 40;
    if (x <= 6 && !leftOpen) return { kind: "edge-left" };
    if (x >= window.innerWidth - 6 && !rightOpen) return { kind: "edge-right" };
    const ribbon = rectOf(q(".workspace-ribbon.mod-left"));
    if (within(ribbon) && ribbon.width > 8) return { kind: "ribbon", rect: ribbon };
    const leftPane = rectOf(q(".workspace-split.mod-left-split .workspace-tab-container"));
    const rightPane = rectOf(q(".workspace-split.mod-right-split .workspace-tab-container"));
    if (within(leftPane) && leftOpen) return { kind: "left", rect: leftPane };
    if (within(rightPane) && rightOpen) return { kind: "right", rect: rightPane };
    const tabbar = (_a = rectOf(q(".workspace-split.mod-root .workspace-tab-header-container"))) != null ? _a : rectOf(q(".workspace-tab-header-container"));
    if (within(tabbar)) {
      if (tabbar && x >= tabbar.right - 140) return { kind: "header", rect: tabbar };
      return { kind: "tab", rect: tabbar != null ? tabbar : void 0 };
    }
    if (y >= window.innerHeight - 72) return { kind: "bottom" };
    return { kind: "float" };
  }
  setZone(zone, x, y) {
    this.clearZone();
    this.zone = zone && zone.kind !== "float" ? zone : null;
    if (!this.zone) return;
    zone = this.zone;
    const wash = document.createElement("div");
    wash.className = "bz-home-drop-wash";
    document.body.appendChild(wash);
    this.dropWashEl = wash;
    requestAnimationFrame(() => wash.classList.add("on"));
    if (zone.rect) {
      const r = zone.rect;
      const layer = document.createElement("div");
      layer.className = "bz-home-drop-zone";
      layer.style.left = `${r.left}px`;
      layer.style.top = `${r.top}px`;
      layer.style.width = `${r.width}px`;
      layer.style.height = `${r.height}px`;
      if (zone.kind === "left" || zone.kind === "right") layer.style.borderRadius = "0";
      const fill = document.createElement("div");
      fill.className = "bz-home-drop-fill";
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "bz-home-drop-svg");
      svg.setAttribute("viewBox", `0 0 ${Math.max(2, Math.round(r.width))} ${Math.max(2, Math.round(r.height))}`);
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M1 1 H${Math.max(2, Math.round(r.width) - 1)} V${Math.max(2, Math.round(r.height) - 1)} H1 Z`);
      svg.appendChild(path);
      layer.append(fill, svg);
      if (r.height >= 200) layer.appendChild(this.dropPill(zone.kind, true));
      document.body.appendChild(layer);
      this.dropEl = layer;
      requestAnimationFrame(() => layer.classList.add("on"));
    }
    if (!zone.rect || zone.rect.height < 200) {
      const hint = document.createElement("div");
      hint.className = "bz-home-drop-hint";
      hint.appendChild(this.dropPill(zone.kind, false));
      document.body.appendChild(hint);
      this.dropHintEl = hint;
      this.positionHint(x, y);
    }
  }
  dropPill(kind, centered) {
    const pill = document.createElement("div");
    pill.className = `bz-home-drop-pill${centered ? " bz-home-drop-pill--center" : ""}`;
    const ic = document.createElement("span");
    ic.className = "bz-home-drop-ic";
    ic.innerHTML = formIconHtml(kind, 14);
    const txt = document.createElement("span");
    txt.className = "bz-home-drop-txt";
    const name = document.createElement("span");
    name.className = "bz-home-drop-name";
    name.textContent = KIND_NAME[kind];
    const sub = document.createElement("span");
    sub.className = "bz-home-drop-sub";
    sub.textContent = "松手停靠";
    txt.append(name, sub);
    pill.append(ic, txt);
    return pill;
  }
  positionHint(x, y) {
    const hint = this.dropHintEl;
    if (!hint) return;
    const zone = this.zone;
    if (!zone) return;
    if (zone.kind === "bottom") {
      hint.style.left = "50%";
      hint.style.top = `${window.innerHeight - 116}px`;
      hint.style.transform = "translate(-50%, -100%)";
    } else if (zone.kind === "island") {
      hint.style.left = "50%";
      hint.style.top = "16px";
      hint.style.transform = "translate(-50%, 0)";
    } else if (zone.kind === "edge-left") {
      hint.style.left = "18px";
      hint.style.top = "50%";
      hint.style.transform = "translate(0, -50%)";
    } else if (zone.kind === "edge-right") {
      hint.style.left = `${window.innerWidth - 18}px`;
      hint.style.top = "50%";
      hint.style.transform = "translate(-100%, -50%)";
    } else {
      hint.style.left = `${x}px`;
      hint.style.top = `${y - 34}px`;
      hint.style.transform = "translate(-50%, -100%)";
    }
  }
  clearZone() {
    var _a, _b, _c;
    this.zone = null;
    (_a = this.dropEl) == null ? void 0 : _a.remove();
    this.dropEl = null;
    (_b = this.dropWashEl) == null ? void 0 : _b.remove();
    this.dropWashEl = null;
    (_c = this.dropHintEl) == null ? void 0 : _c.remove();
    this.dropHintEl = null;
    for (const el of document.querySelectorAll(".bz-home-drop-target")) {
      el.classList.remove("bz-home-drop-target");
    }
  }
  showGhost(x, y) {
    if (!this.ghost) {
      const g = document.createElement("div");
      g.className = "bz-home-drag-ghost";
      const ic = document.createElement("span");
      ic.className = "bz-home-drag-ghost-ic";
      (0, import_obsidian3.setIcon)(ic, "layout-grid");
      const t = document.createElement("span");
      t.className = "bz-home-drag-ghost-title";
      t.textContent = "入口";
      g.append(ic, t);
      document.body.appendChild(g);
      this.ghost = g;
    }
    this.ghost.style.left = `${x + 14}px`;
    this.ghost.style.top = `${y + 14}px`;
    this.ghost.style.display = "flex";
  }
  clearGhost() {
    var _a;
    (_a = this.ghost) == null ? void 0 : _a.remove();
    this.ghost = null;
  }
  /* ==================== 迁移 ==================== */
  /** 右栏下拉 / 右键菜单用：公开的形态迁移入口 */
  place(kind) {
    if (import_obsidian3.Platform.isMobile && !["float", "left", "right", "tab"].includes(kind)) kind = "float";
    return this.migrate(kind);
  }
  async migrate(kind, fromDrop = false) {
    if (kind === this.kind && this.isVisible()) return;
    const root = this.panel.ensure();
    if (!root) return;
    const owner = this.ownerOf(root);
    const oldPanel = root.querySelector(".bzhm-panel");
    const oldRect = owner && oldPanel ? oldPanel.getBoundingClientRect() : null;
    const oldRadius = oldPanel ? getComputedStyle(oldPanel).borderRadius : "18px";
    const oldLeaf = this.hostLeaf(root);
    switch (kind) {
      case "left":
      case "right":
        await this.openSide(kind);
        break;
      case "tab":
        await this.openTab();
        break;
      case "bottom":
        this.mountBottom();
        this.showPop("bottom");
        break;
      case "island":
        this.mountIsland();
        this.showPop("island");
        break;
      case "edge-left":
        this.mountEdge("left");
        this.openEdge();
        break;
      case "edge-right":
        this.mountEdge("right");
        this.openEdge();
        break;
      case "ribbon":
        this.mountRibbonEntry();
        this.showPop("ribbon");
        break;
      case "statusbar":
        this.mountStatusbarEntry();
        this.showPop("statusbar");
        break;
      case "header":
        this.mountHeaderEntry();
        this.showPop("header");
        break;
      default:
        this.showFloat();
    }
    if (kind === "bottom" || kind === "island" || kind === "edge-left" || kind === "edge-right" || kind === "ribbon" || kind === "statusbar" || kind === "header") {
      this.enter(kind);
    }
    const nowLeaf = this.hostLeaf(root);
    if (oldLeaf && oldLeaf !== nowLeaf) oldLeaf.detach();
    const newPanel = root.querySelector(".bzhm-panel");
    if (!fromDrop && oldRect && oldRect.width > 0 && newPanel) this.playMorph(oldRect, oldRadius, newPanel, kind);
  }
  /* ==================== 换形态动效：纸片 + 微移入场 ==================== */
  playMorph(from, radius, panel, kind) {
    var _a;
    const token = ++this.morphToken;
    const root = this.panel.get();
    if (root) {
      for (const cls of Array.from(root.classList)) {
        if (cls.startsWith("bz-home-host--enter-")) root.classList.remove(cls);
      }
    }
    panel.classList.add("bzhm-panel--waiting");
    const to = panel.getBoundingClientRect();
    if (to.width < 2 || to.height < 2) {
      panel.classList.remove("bzhm-panel--waiting");
      this.revealPanel(panel, kind);
      return;
    }
    (_a = this.morphEl) == null ? void 0 : _a.remove();
    const ghost = document.createElement("div");
    ghost.className = "bz-home-motion-ghost";
    ghost.style.left = `${from.left}px`;
    ghost.style.top = `${from.top}px`;
    ghost.style.width = `${from.width}px`;
    ghost.style.height = `${from.height}px`;
    ghost.style.borderRadius = radius;
    ghost.innerHTML = `<span class="bz-home-mg-grip"></span><span class="bz-home-mg-brand">${brandHtml(18)}</span>`;
    document.body.appendChild(ghost);
    this.morphEl = ghost;
    const a = ghost.animate([
      { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, borderRadius: radius },
      { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: getComputedStyle(panel).borderRadius }
    ], { duration: 340, easing: "cubic-bezier(.22,.8,.24,1)", fill: "forwards" });
    let landed = false;
    const land = () => {
      if (landed || token !== this.morphToken) return;
      landed = true;
      ghost.remove();
      if (this.morphEl === ghost) this.morphEl = null;
      panel.classList.remove("bzhm-panel--waiting");
      this.revealPanel(panel, kind);
    };
    a.onfinish = land;
    window.setTimeout(land, 700);
  }
  revealPanel(panel, kind) {
    const dir = {
      left: [-6, 0],
      right: [6, 0],
      tab: [0, 8],
      bottom: [0, 8],
      island: [0, -8],
      "edge-left": [-6, 0],
      "edge-right": [6, 0],
      ribbon: [-6, 0],
      statusbar: [0, 8],
      header: [0, -8],
      float: [0, 8]
    };
    const d = dir[kind] || [0, 8];
    panel.style.setProperty("--rx", `${d[0]}px`);
    panel.style.setProperty("--ry", `${d[1]}px`);
    panel.classList.add("bzhm-panel--reveal");
    window.setTimeout(() => {
      panel.classList.remove("bzhm-panel--reveal");
      panel.style.removeProperty("--rx");
      panel.style.removeProperty("--ry");
    }, 340);
  }
  /* ==================== 持久化 ==================== */
  persist() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      const data = { kind: this.kind, float: this.floatPos, floatSize: this.floatSize };
      this.plugin.patchCopy(this.copyId, data);
    }, 250);
  }
  /** 切 tab 时把「右上角图标」补到新的激活视图 */
  onActiveLeafChange() {
    if (this.kind === "header") this.installHeaderAction();
  }
  /** 删除整份副本：先关掉它自己的原生页，再摘宿主 */
  destroy() {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType)) {
      leaf.detach();
    }
    this.dispose();
  }
  /** 插件卸载：摘掉所有自绘宿主 */
  dispose() {
    var _a, _b, _c, _d;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.removeEsc();
    if (this.tabDragGuard) {
      window.removeEventListener("pointerdown", this.tabDragGuard.pointerdown, true);
      window.removeEventListener("mousedown", this.tabDragGuard.mousedown, true);
      window.removeEventListener("dragstart", this.tabDragGuard.dragstart, true);
      this.tabDragGuard = null;
    }
    (_a = this.floatResizeObserver) == null ? void 0 : _a.disconnect();
    this.floatResizeObserver = null;
    this.morphToken += 1;
    (_b = this.morphEl) == null ? void 0 : _b.remove();
    this.morphEl = null;
    this.hidePop();
    this.clearGhost();
    this.clearDragPaper();
    this.clearZone();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar", "header");
    (_c = this.floatLayer) == null ? void 0 : _c.remove();
    this.floatLayer = null;
    (_d = this.shelf) == null ? void 0 : _d.remove();
    this.shelf = null;
    this.panel.destroy();
  }
};

// src/paper-overlays.ts
var import_obsidian6 = require("obsidian");

// src/companions.ts
var import_obsidian4 = require("obsidian");
var COMPANIONS = [
  {
    id: "bz-reader",
    name: "bz reader",
    entryName: "读书",
    desc: "EPUB / PDF · 划线 · 听书",
    icon: "book-open-text",
    command: "bz-reader:open",
    repoSlug: "yeshimei/bz-reader",
    giteeSlug: "ntbl/bz-reader"
  },
  {
    id: "bz-review",
    name: "bz review",
    entryName: "复习",
    desc: "到期卡片队列",
    icon: "repeat-2",
    command: "bz-review:review-open",
    repoSlug: "yeshimei/bz-review",
    giteeSlug: "ntbl/bz-review"
  },
  {
    id: "bz-bill",
    name: "bz bill",
    entryName: "记账本",
    desc: "收支 · 分类 · 分析",
    icon: "wallet",
    command: "bz-bill:open-home",
    repoSlug: "yeshimei/bz-bill",
    giteeSlug: "ntbl/bz-bill"
  }
];
function companionOf(id) {
  var _a;
  return (_a = COMPANIONS.find((spec) => spec.id === id)) != null ? _a : null;
}
var COMPANION_COLOR = {
  "bz-reader": "#8a6a3a",
  "bz-review": "#7c5cd6",
  "bz-bill": "#5f7f57"
};
function withTimeout(p, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`请求超时（${label}，${ms}ms）`)), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}
function normalizeVersion(version) {
  return String(version || "").trim().replace(/^[vV]/, "");
}
function compareVersions(a, b) {
  const pa = normalizeVersion(a).split(".");
  const pb = normalizeVersion(b).split(".");
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = parseInt(pa[i] || "0", 10) || 0;
    const y = parseInt(pb[i] || "0", 10) || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
function messageOf(e) {
  const m = e instanceof Error ? e.message : String(e || "");
  return m.length > 160 ? `${m.slice(0, 160)}…` : m;
}
function trimSlashes(p) {
  return String(p || "").replace(/^[\\/]+|[\\/]+$/g, "");
}
function adapterOf(app) {
  var _a, _b;
  return (_b = (_a = app == null ? void 0 : app.vault) == null ? void 0 : _a.adapter) != null ? _b : null;
}
function pluginsOf(app) {
  var _a;
  return (_a = app == null ? void 0 : app.plugins) != null ? _a : null;
}
function configDirOf(app) {
  var _a;
  const raw = String(((_a = app == null ? void 0 : app.vault) == null ? void 0 : _a.configDir) || ".obsidian");
  return trimSlashes(raw) || ".obsidian";
}
function pluginDirOf(app, spec) {
  var _a, _b, _c;
  const fromManifests = trimSlashes(String(((_c = (_b = (_a = pluginsOf(app)) == null ? void 0 : _a.manifests) == null ? void 0 : _b[spec.id]) == null ? void 0 : _c.dir) || ""));
  if (fromManifests) return fromManifests;
  return `${configDirOf(app)}/plugins/${spec.id}`;
}
function isPluginEnabled(app, spec) {
  var _a;
  const plugins = pluginsOf(app);
  if (!plugins) return false;
  const enabled = plugins.enabledPlugins;
  if (enabled && typeof enabled.has === "function") {
    return enabled.has(spec.id);
  }
  if (Array.isArray(enabled)) return enabled.includes(spec.id);
  return !!((_a = plugins.plugins) == null ? void 0 : _a[spec.id]);
}
async function readCompanionState(app, spec) {
  var _a, _b;
  const record = (_b = (_a = pluginsOf(app)) == null ? void 0 : _a.manifests) == null ? void 0 : _b[spec.id];
  const dir = pluginDirOf(app, spec);
  const adapter = adapterOf(app);
  let installed = !!record;
  let version = normalizeVersion(String((record == null ? void 0 : record.version) || ""));
  let fileOk = false;
  if (adapter == null ? void 0 : adapter.read) {
    try {
      const raw = await adapter.read(`${dir}/manifest.json`);
      const json = JSON.parse(raw);
      if (json && json.id === spec.id) {
        fileOk = true;
        installed = true;
        const v = normalizeVersion(String(json.version || ""));
        if (v) version = v;
      }
    } catch (e) {
    }
  }
  let dirExists = null;
  if (!fileOk && (adapter == null ? void 0 : adapter.exists)) {
    try {
      dirExists = await adapter.exists(dir);
    } catch (e) {
      dirExists = null;
    }
  }
  if (dirExists !== null) installed = fileOk || dirExists;
  return {
    id: spec.id,
    dir,
    installed,
    version,
    enabled: isPluginEnabled(app, spec),
    broken: !fileOk && installed && !record
  };
}
function isCompanionHealthy(state) {
  return state.installed && !state.broken;
}
function companionBadge(state, spec) {
  if (!state) return spec.desc;
  if (!isCompanionHealthy(state)) return "未安装 · 点击安装";
  if (!state.enabled) return "已安装 · 点击启用";
  return spec.desc;
}
var MANIFEST_TIMEOUT_MS = 8e3;
var MAIN_TIMEOUT_MS = 6e4;
var STYLES_TIMEOUT_MS = 3e4;
async function fetchText(url, timeoutMs, label) {
  const work = (0, import_obsidian4.requestUrl)({ url, method: "GET", throw: false }).then((r) => {
    const status = Number(r == null ? void 0 : r.status) || 0;
    if (status < 200 || status >= 300) throw new Error(`HTTP ${status}`);
    return String((r == null ? void 0 : r.text) || "");
  });
  return withTimeout(work, timeoutMs, label);
}
function parseManifest(text, channel, spec) {
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error(`${channel} 返回的不是 manifest.json（可能被代理或镜像改写）`);
  }
  const obj = json;
  if (!obj || obj.id !== spec.id) throw new Error(`${channel} 的清单 id 不是 ${spec.id}`);
  const version = normalizeVersion(String(obj.version || ""));
  if (!version) throw new Error(`${channel} 的清单没有版本号`);
  return { version };
}
function githubLatestOf(spec) {
  return `https://github.com/${spec.repoSlug}/releases/latest/download`;
}
function giteeBaseOf(spec) {
  return `https://gitee.com/${spec.giteeSlug}`;
}
async function fetchLatestFromGithub(spec) {
  const text = await fetchText(`${githubLatestOf(spec)}/manifest.json`, MANIFEST_TIMEOUT_MS, `${spec.name} 最新版清单`);
  const { version } = parseManifest(text, "GitHub", spec);
  return { version, manifestText: text, tag: version, via: "github" };
}
async function fetchLatestFromGitee(spec) {
  var _a;
  let tag = "";
  try {
    const raw = await fetchText(
      `https://gitee.com/api/v5/repos/${spec.giteeSlug}/releases/latest`,
      MANIFEST_TIMEOUT_MS,
      `${spec.name} 最新版（码云 API）`
    );
    tag = String(((_a = JSON.parse(raw)) == null ? void 0 : _a.tag_name) || "");
  } catch (e) {
  }
  if (tag) {
    const text2 = await fetchText(
      `${giteeBaseOf(spec)}/releases/download/${encodeURIComponent(tag)}/manifest.json`,
      MANIFEST_TIMEOUT_MS,
      `${spec.name} 清单（码云 Release）`
    );
    const { version: version2 } = parseManifest(text2, "码云", spec);
    return { version: version2, manifestText: text2, tag, via: "gitee" };
  }
  const text = await fetchText(
    `${giteeBaseOf(spec)}/raw/master/manifest.json`,
    MANIFEST_TIMEOUT_MS,
    `${spec.name} 清单（码云 raw）`
  );
  const { version } = parseManifest(text, "码云 raw", spec);
  return { version, manifestText: text, tag: version, via: "gitee" };
}
async function fetchLatest(spec) {
  try {
    return await fetchLatestFromGithub(spec);
  } catch (ghErr) {
    try {
      return await fetchLatestFromGitee(spec);
    } catch (geErr) {
      throw new Error(`两条通道都拿不到最新版：GitHub ${messageOf(ghErr)}；码云 ${messageOf(geErr)}`);
    }
  }
}
async function fetchAssetsFrom(base, spec) {
  const mainJs = await fetchText(`${base}/main.js`, MAIN_TIMEOUT_MS, `${spec.name} main.js`);
  const styles = await fetchText(`${base}/styles.css`, STYLES_TIMEOUT_MS, `${spec.name} styles.css`);
  return { mainJs, styles };
}
async function downloadAssets(spec, tag) {
  try {
    const a = await fetchAssetsFrom(githubLatestOf(spec), spec);
    return { ...a, via: "github" };
  } catch (ghErr) {
    try {
      const a = await fetchAssetsFrom(`${giteeBaseOf(spec)}/releases/download/${encodeURIComponent(tag)}`, spec);
      return { ...a, via: "gitee" };
    } catch (geErr) {
      throw new Error(`两件套下载失败：GitHub ${messageOf(ghErr)}；码云 ${messageOf(geErr)}`);
    }
  }
}
function assertAsset(name, text, minBytes) {
  if (!text || text.length < minBytes) throw new Error(`${name} 内容不完整（${text.length} 字节）`);
  const head = text.slice(0, 200).toLowerCase();
  if (head.includes("<!doctype html") || head.includes("<html")) {
    throw new Error(`${name} 拿到的是网页而不是文件（通道被劫持或镜像配错）`);
  }
}
async function ensureDir(app, dir) {
  const adapter = adapterOf(app);
  if (!(adapter == null ? void 0 : adapter.mkdir)) return;
  let cur = "";
  for (const part of dir.split("/").filter(Boolean)) {
    cur = cur ? `${cur}/${part}` : part;
    try {
      await adapter.mkdir(cur);
    } catch (e) {
    }
  }
}
async function writeVaultText(app, path, text) {
  var _a;
  const adapter = adapterOf(app);
  if (!(adapter == null ? void 0 : adapter.write)) throw new Error("当前环境无法写入插件文件（需要在桌面端操作）");
  const tmp = `${path}.bz-tmp`;
  await adapter.write(tmp, text);
  if (adapter.rename) {
    try {
      await adapter.rename(tmp, path);
      return;
    } catch (e) {
    }
  }
  await adapter.write(path, text);
  try {
    await ((_a = adapter.remove) == null ? void 0 : _a.call(adapter, tmp));
  } catch (e) {
  }
}
async function enablePlugin(app, spec) {
  var _a, _b, _c, _d;
  const plugins = pluginsOf(app);
  if (!plugins) return false;
  if ((_a = plugins.plugins) == null ? void 0 : _a[spec.id]) return true;
  if (isPluginEnabled(app, spec)) {
    try {
      const disable = plugins.disablePlugin;
      if (typeof disable === "function") await disable.call(plugins, spec.id);
    } catch (e) {
      console.warn(`[bz-home] ${spec.name} 重载前关闭失败（继续尝试启用）:`, messageOf(e));
    }
  }
  try {
    if (typeof plugins.loadManifests === "function") await plugins.loadManifests();
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 清单刷新失败（继续尝试启用）:`, messageOf(e));
  }
  try {
    if (typeof plugins.enablePluginAndSave === "function") {
      await plugins.enablePluginAndSave(spec.id);
    } else if (typeof plugins.enablePlugin === "function") {
      await plugins.enablePlugin(spec.id);
      await ((_b = plugins.saveConfig) == null ? void 0 : _b.call(plugins));
    }
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 自动启用失败（已装好，需手动启用）:`, messageOf(e));
  }
  if ((_c = plugins.plugins) == null ? void 0 : _c[spec.id]) {
    await markEnabled(plugins, spec);
    return true;
  }
  try {
    const load = plugins.loadPlugin;
    if (typeof load === "function") await load.call(plugins, spec.id);
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 加载失败（已装好，需手动启用）:`, messageOf(e));
  }
  if ((_d = plugins.plugins) == null ? void 0 : _d[spec.id]) {
    await markEnabled(plugins, spec);
    return true;
  }
  return false;
}
async function markEnabled(plugins, spec) {
  var _a, _b;
  const enabled = plugins.enabledPlugins;
  try {
    if (enabled && typeof enabled.add === "function") {
      enabled.add(spec.id);
      await ((_a = plugins.saveConfig) == null ? void 0 : _a.call(plugins));
    } else if (Array.isArray(enabled) && !enabled.includes(spec.id)) {
      enabled.push(spec.id);
      await ((_b = plugins.saveConfig) == null ? void 0 : _b.call(plugins));
    }
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 启用状态写入失败:`, messageOf(e));
  }
}
function enableCompanion(app, spec) {
  return enablePlugin(app, spec);
}
var installInFlight = /* @__PURE__ */ new Map();
function installCompanion(app, spec, hooks = {}) {
  const running = installInFlight.get(spec.id);
  if (running) return running;
  const run = installOne(app, spec, hooks).finally(() => {
    if (installInFlight.get(spec.id) === run) installInFlight.delete(spec.id);
  });
  installInFlight.set(spec.id, run);
  return run;
}
async function installOne(app, spec, hooks) {
  const stage = (text) => {
    var _a;
    return (_a = hooks.onStage) == null ? void 0 : _a.call(hooks, text);
  };
  stage("获取最新版…");
  const release = await fetchLatest(spec);
  stage(`下载 ${release.version}…`);
  const assets = await downloadAssets(spec, release.tag);
  assertAsset("main.js", assets.mainJs, 1e3);
  assertAsset("styles.css", assets.styles, 1);
  stage("写入插件目录…");
  const dir = pluginDirOf(app, spec);
  await ensureDir(app, dir);
  await writeVaultText(app, `${dir}/main.js`, assets.mainJs);
  await writeVaultText(app, `${dir}/styles.css`, assets.styles);
  await writeVaultText(app, `${dir}/manifest.json`, release.manifestText);
  stage("核对安装结果…");
  const check = await readCompanionState(app, spec);
  if (!check.installed || compareVersions(check.version, release.version) !== 0) {
    throw new Error(
      `安装后版本对不上（磁盘 ${check.version || "读不到"}，期望 ${release.version}）；可重试一次`
    );
  }
  stage("启用插件…");
  const enabled = await enablePlugin(app, spec);
  return { version: release.version, dir, enabled, via: assets.via };
}
function companionRepoUrl(spec) {
  return `https://github.com/${spec.repoSlug}`;
}

// src/confirm-modal.ts
var import_obsidian5 = require("obsidian");
var ConfirmModal = class extends import_obsidian5.Modal {
  constructor(app, opts) {
    super(app);
    this.settled = false;
    this.opts = opts;
  }
  onOpen() {
    const { contentEl, titleEl } = this;
    this.containerEl.addClass("bz-home-confirm-container");
    this.modalEl.addClass("bz-home-confirm-modal");
    titleEl.setText(this.opts.title);
    contentEl.addClass("bz-home-confirm");
    contentEl.createEl("p", { text: this.opts.body });
    const bar = contentEl.createDiv({ cls: "bz-home-confirm-actions" });
    const cancel = bar.createEl("button", { text: this.opts.cancel || "取消" });
    cancel.addEventListener("click", () => {
      var _a, _b;
      this.settled = true;
      (_b = (_a = this.opts).onCancel) == null ? void 0 : _b.call(_a);
      this.close();
    });
    const ok = bar.createEl("button", {
      text: this.opts.cta || "确定",
      cls: this.opts.danger ? "mod-warning" : "mod-cta"
    });
    ok.addEventListener("click", () => {
      this.settled = true;
      this.opts.onConfirm();
      this.close();
    });
  }
  onClose() {
    var _a, _b;
    this.contentEl.empty();
    if (!this.settled) (_b = (_a = this.opts).onCancel) == null ? void 0 : _b.call(_a);
  }
};

// src/targets.ts
var TARGET_LABEL = {
  command: "命令",
  note: "笔记",
  file: "文件",
  image: "图片",
  video: "视频",
  audio: "音频",
  link: "链接",
  script: "脚本"
};
var TARGET_ICON = {
  command: "terminal",
  note: "file-text",
  file: "file",
  image: "image",
  video: "video",
  audio: "music",
  link: "link",
  script: "square-terminal"
};
var TARGET_COLOR = {
  command: "#7c6ee6",
  note: "#c08a3e",
  file: "#8a8f99",
  image: "#2f9e5f",
  video: "#c25555",
  audio: "#3d7bd6",
  link: "#3d7bd6",
  script: "#a33d2a"
};
var IMAGE_EXT = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp", "svg"]);
var VIDEO_EXT = /* @__PURE__ */ new Set(["mp4", "webm", "mov", "mkv", "avi", "m4v"]);
var AUDIO_EXT = /* @__PURE__ */ new Set(["mp3", "wav", "m4a", "flac", "ogg", "aac"]);
var SCRIPT_EXT = /* @__PURE__ */ new Set(["js"]);
function extOf(path) {
  const base = path.split("/").pop() || "";
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : "";
}
function inferTargetKind(path) {
  const ext = extOf(path);
  if (ext === "md" || ext === "markdown") return "note";
  if (IMAGE_EXT.has(ext)) return "image";
  if (VIDEO_EXT.has(ext)) return "video";
  if (AUDIO_EXT.has(ext)) return "audio";
  if (SCRIPT_EXT.has(ext)) return "script";
  return "file";
}
function targetOf(entry) {
  if (entry.target) return entry.target;
  if (entry.command) return { kind: "command", command: entry.command };
  return null;
}
function badgeOfTarget(entry) {
  const target = entry.target;
  if (!target) return "";
  return TARGET_LABEL[target.kind];
}
function nameFromPath(path) {
  const base = path.split("/").pop() || path;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}
function isSafeExternalUrl(url) {
  return /^(https?:|obsidian:|mailto:)/i.test(url.trim());
}

// src/paper-overlays.ts
var KIND_UI = {
  command: { icon: "command", color: "#6E56CF", tag: "命令", meta: "执行命令" },
  note: { icon: "file", color: "#B07A4A", tag: "Markdown", meta: "打开笔记" },
  file: { icon: "file", color: "#6B7A8F", tag: "文件", meta: "默认打开" },
  image: { icon: "image", color: "#3D7BD6", tag: "图片", meta: "预览" },
  video: { icon: "film", color: "#D98A1F", tag: "视频", meta: "内嵌播放" },
  audio: { icon: "film", color: "#3D7BD6", tag: "音频", meta: "播放" },
  link: { icon: "link", color: "#2F9E5F", tag: "链接", meta: "浏览器打开" },
  script: { icon: "terminal", color: "#C2410C", tag: "脚本", meta: "运行前确认" }
};
var KINDS = [
  { id: "all", n: "全部", i: "layout" },
  { id: "bz", n: "BZ 系列", i: "book" },
  { id: "plugin", n: "插件", i: "plugin" },
  { id: "command", n: "命令", i: "command" },
  { id: "note", n: "笔记", i: "file" },
  { id: "file", n: "文件", i: "file" },
  { id: "link", n: "链接", i: "link" },
  { id: "script", n: "脚本", i: "terminal" }
];
var GROUPS = [
  { id: "command", n: "命令", sub: "核心 / 插件" },
  { id: "note", n: "笔记", sub: "Markdown" },
  { id: "file", n: "文件", sub: "任意格式" },
  { id: "link", n: "链接", sub: "http(s) / obsidian / mailto" },
  { id: "script", n: "脚本", sub: "运行前确认" },
  { id: "bz", n: "BZ 系列", sub: "内置" },
  { id: "plugin", n: "插件", sub: "已注册命令" }
];
var BZ_ICON = {
  "bz-reader": "book",
  "bz-review": "repeat",
  "bz-bill": "wallet"
};
var BZ_COLOR = {
  "bz-reader": "#8A6A3A",
  "bz-review": "#6E56CF",
  "bz-bill": "#2F9E5F"
};
var SPLIT_KEY2 = "bz-home-panel-split";
function escapeHtml2(s) {
  return String(s != null ? s : "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function swatch(color) {
  return `style="color:${escapeHtml2(color)};background:color-mix(in srgb, ${escapeHtml2(color)} 12%, transparent)"`;
}
var PaperOverlay = class {
  constructor(app, plugin, copyId) {
    this.layer = null;
    this.mode = null;
    this.returnTo = null;
    this.addKind = "all";
    this.addQuery = "";
    this.setTab = "general";
    this.settingsScroll = 0;
    this.addResultsScroll = 0;
    this.onLayerClick = (e) => this.handleClick(e);
    this.onLayerInput = (e) => this.handleInput(e);
    this.onLayerChange = (e) => this.handleChange(e);
    this.onLayerKey = (e) => this.handleKey(e);
    this.lastAdded = null;
    this.app = app;
    this.plugin = plugin;
    this.copyId = copyId;
  }
  openAdd(back = null) {
    this.returnTo = back;
    this.mode = "add";
    this.addKind = "all";
    this.addQuery = "";
    this.addResultsScroll = 0;
    this.mount(this.addHTML());
    this.focusAddSearch();
  }
  /** 文件菜单 / 当前笔记：直接带着路径打开，落在「自定义」那一行 */
  openAddForPath(path, back = null) {
    this.returnTo = back;
    this.mode = "add";
    this.addKind = "all";
    this.addQuery = path;
    this.addResultsScroll = 0;
    this.mount(this.addHTML());
    this.focusAddSearch();
  }
  openSettings(tab = "general", back = null) {
    this.returnTo = back;
    this.mode = "settings";
    this.setTab = tab;
    this.settingsScroll = 0;
    this.mount(this.settingsHTML());
  }
  /** 面板销毁 / 插件卸载：只收层，不再按「返回上一层」跳回去 */
  dispose() {
    this.returnTo = null;
    this.destroyLayer();
  }
  close() {
    const back = this.returnTo;
    this.destroyLayer();
    if (back === "settings") this.openSettings("general", null);
    else if (back === "add") this.openAdd(null);
  }
  /* ---------------- 层 ---------------- */
  mount(html) {
    const mode = this.mode;
    this.destroyLayer();
    this.mode = mode;
    const layer = document.createElement("div");
    layer.className = "bzhm-mdl-layer";
    layer.setAttribute("data-bzhm-mdl", this.mode || "");
    layer.innerHTML = html;
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener("click", this.onLayerClick);
    layer.addEventListener("input", this.onLayerInput);
    layer.addEventListener("change", this.onLayerChange);
    document.addEventListener("keydown", this.onLayerKey, true);
    this.hydrateIcons(layer);
  }
  destroyLayer() {
    if (!this.layer) return;
    this.layer.removeEventListener("click", this.onLayerClick);
    this.layer.removeEventListener("input", this.onLayerInput);
    this.layer.removeEventListener("change", this.onLayerChange);
    document.removeEventListener("keydown", this.onLayerKey, true);
    this.layer.remove();
    this.layer = null;
    this.mode = null;
  }
  hydrateIcons(root) {
    for (const slot of Array.from(root.querySelectorAll("[data-bz-lucide]"))) {
      (0, import_obsidian6.setIcon)(slot, slot.dataset.bzLucide || "box");
    }
  }
  focusAddSearch() {
    window.setTimeout(() => {
      var _a, _b;
      (_b = (_a = this.layer) == null ? void 0 : _a.querySelector("[data-add-search]")) == null ? void 0 : _b.focus();
    }, 0);
  }
  /* ---------------- 添加 ---------------- */
  addHTML() {
    return `<div class="bzhm-mdl-card bzhm-mdl-card--add" role="dialog" aria-modal="true" aria-label="添加任何东西">
      ${this.modalHead("入口 · ANYTHING", "添加任何东西", "插件、命令、笔记、文件、链接、脚本，都能变成一页入口。海纳百川，有容乃大。")}
      <div class="bzhm-add-shell">
        <aside class="bzhm-add-side">
          <div class="bzhm-add-side-head">来源</div>
          ${KINDS.map((k) => this.addKindHTML(k)).join("")}
        </aside>
        <section class="bzhm-add-pane">
          <div class="bzhm-mdl-search">${iconHtml("search", 14)}<input data-add-search type="search" value="${escapeHtml2(this.addQuery)}" placeholder="搜命令、笔记、文件，或粘贴链接 / 路径…" aria-label="搜索或粘贴链接、路径" autofocus></div>
          <div class="bzhm-add-results">${this.addResultsHTML()}</div>
          <div class="bzhm-add-added">
            <div class="bzhm-add-added-head"><span class="bzhm-lbl">已添加</span><span class="bzhm-add-cnt"><span data-added-count>${this.plugin.entriesFor(this.copyId).length}</span> 个</span>
              <button type="button" class="bzhm-mdl-link" data-open-settings="entries">管理</button></div>
            <div class="bzhm-add-chips">${this.addChipsHTML()}</div>
          </div>
        </section>
      </div>
      <div class="bzhm-mdl-foot"><span>拖入文件也可以 · 只存指针，不搬内容 · 脚本运行前确认</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>完成</button></div>
    </div>`;
  }
  addKindHTML(k) {
    const ic = k.id === "all" ? brandHtml(12) : iconHtml(k.i, 13);
    return `<button type="button" class="bzhm-add-kind${this.addKind === k.id ? " bzhm-is-on" : ""}" data-add-kind="${k.id}">${ic}<span>${escapeHtml2(k.n)}</span></button>`;
  }
  addChipsHTML() {
    const entries = this.plugin.entriesFor(this.copyId);
    return entries.map((e) => {
      const color = e.color || "#6E56CF";
      return `<span class="bzhm-add-chip"><i style="background:${escapeHtml2(color)}"></i>${escapeHtml2(e.name)}</span>`;
    }).join("");
  }
  addResultsHTML() {
    const candidates = this.candidates();
    const q = this.addQuery.trim().toLowerCase();
    const groups = GROUPS.filter((g) => this.addKind === "all" || g.id === this.addKind).map((g) => {
      const items = candidates.filter((c) => c.source === g.id && !this.alreadyAdded(c) && (!q || `${c.name} ${c.sourceText} ${c.tag} ${c.meta}`.toLowerCase().includes(q)));
      return items.length ? this.addGroupHTML(g, items) : "";
    }).join("");
    const customRaw = this.customFromQuery(this.addQuery);
    const custom = customRaw && !this.alreadyAdded(customRaw) ? customRaw : null;
    const customHTML = custom ? `<div class="bzhm-add-query">${this.addRowHTML(custom, true)}</div>` : "";
    const empty = !groups && !custom;
    return `${customHTML}${groups}${empty ? '<div class="bzhm-add-empty">没有找到。可以直接粘贴链接，或拖入一个文件。</div>' : ""}`;
  }
  addGroupHTML(g, items) {
    return `<div class="bzhm-add-group" data-add-group="${g.id}">
      <div class="bzhm-add-group-head"><span class="bzhm-lbl">${escapeHtml2(g.n)}</span><span class="bzhm-add-meta">${escapeHtml2(g.sub)}</span></div>
      ${items.map((c) => this.addRowHTML(c, false)).join("")}
    </div>`;
  }
  addRowHTML(c, custom) {
    return `<div class="bzhm-add-row${custom ? " bzhm-add-row--query" : ""}" data-add-key="${escapeHtml2(c.key)}"${custom ? " data-add-custom" : ""} data-kind="${c.kind}">
      <span class="bzhm-add-ic" ${swatch(c.color)}>${iconHtml(c.icon, 16)}</span>
      <div class="bzhm-add-main"><div class="bzhm-add-name"><b>${escapeHtml2(c.name)}</b><span class="bzhm-add-tag" style="color:${escapeHtml2(c.color)};background:color-mix(in srgb, ${escapeHtml2(c.color)} 9%, transparent)">${escapeHtml2(c.tag)}</span></div>
        <span>${escapeHtml2(c.sourceText)} · ${escapeHtml2(c.meta)}</span></div>
      <button type="button" class="bzhm-add-btn" data-add-action>${iconHtml("plus", 12)}<span>添加</span></button>
    </div>`;
  }
  candidates() {
    const out = [];
    const entries = this.plugin.registry.all();
    const usedPaths = new Set(entries.map((e) => {
      var _a;
      return (_a = targetOf(e)) == null ? void 0 : _a.path;
    }).filter(Boolean));
    const usedCommands = new Set(entries.map((e) => {
      var _a;
      return ((_a = targetOf(e)) == null ? void 0 : _a.command) || e.command;
    }).filter(Boolean));
    const commands = this.listCommands();
    const commandIds = new Set(commands.map((c) => c.id));
    const core = [];
    const pluginCmds = [];
    for (const cmd of commands) {
      if (!cmd.id || !cmd.name) continue;
      if (cmd.id.startsWith("bz-home:")) continue;
      if (usedCommands.has(cmd.id)) continue;
      const prefix = this.pluginPrefix(cmd.id);
      const isPlugin = this.isPluginCommand(cmd.id);
      if (isPlugin && this.isBzCommand(cmd.id)) continue;
      const ui = KIND_UI.command;
      const item = {
        key: `command:${cmd.id}`,
        source: isPlugin ? "plugin" : "command",
        kind: "command",
        name: cmd.name,
        color: isPlugin ? "#3D7BD6" : ui.color,
        icon: isPlugin ? "plugin" : "command",
        sourceText: cmd.id,
        meta: "执行命令",
        tag: isPlugin ? "插件命令" : "核心命令",
        desc: cmd.id,
        command: cmd.id
      };
      (isPlugin ? pluginCmds : core).push(item);
    }
    out.push(...core.slice(0, 12), ...pluginCmds.slice(0, 12));
    for (const spec of COMPANIONS) {
      if (!commandIds.has(spec.command)) continue;
      if (usedCommands.has(spec.command)) continue;
      out.push({
        key: `bz:${spec.id}`,
        source: "bz",
        kind: "command",
        name: spec.entryName,
        color: BZ_COLOR[spec.id] || COMPANION_COLOR[spec.id] || "#6E56CF",
        icon: BZ_ICON[spec.id] || "book",
        sourceText: `${spec.name} · ${spec.command}`,
        meta: spec.desc,
        tag: "BZ",
        desc: spec.desc,
        command: spec.command
      });
    }
    const files = this.app.vault.getFiles().filter((f) => !usedPaths.has(f.path)).sort((a, b) => {
      var _a, _b;
      return (((_a = b.stat) == null ? void 0 : _a.mtime) || 0) - (((_b = a.stat) == null ? void 0 : _b.mtime) || 0);
    });
    const notes = files.filter((f) => f.extension === "md").slice(0, 8);
    const others = files.filter((f) => f.extension !== "md").slice(0, 8);
    for (const f of notes) out.push(this.fileCandidate(f, "note"));
    for (const f of others) out.push(this.fileCandidate(f, inferTargetKind(f.path)));
    return out;
  }
  fileCandidate(file, kind) {
    const ui = KIND_UI[kind];
    const epub = file.extension.toLowerCase() === "epub";
    const color = epub ? "#2F9E5F" : ui.color;
    const icon2 = epub ? "book" : ui.icon;
    const tag = epub ? "EPUB" : ui.tag;
    const meta = epub ? "用 bz Reader 打开" : ui.meta;
    return {
      key: `file:${file.path}`,
      source: kind === "note" ? "note" : "file",
      kind,
      name: nameFromPath(file.path),
      color,
      icon: icon2,
      sourceText: file.path,
      meta,
      tag,
      desc: file.path,
      path: file.path
    };
  }
  listCommands() {
    const commands = this.app.commands;
    if (!(commands == null ? void 0 : commands.listCommands)) return [];
    try {
      return commands.listCommands();
    } catch (e) {
      return [];
    }
  }
  pluginPrefix(id) {
    const sep = id.indexOf(":");
    if (sep > 0) return id.slice(0, sep);
    const flat = /^([a-z0-9]+)-/i.exec(id);
    return flat ? flat[1] : "";
  }
  isPluginCommand(id) {
    var _a;
    const prefix = this.pluginPrefix(id);
    if (!prefix) return false;
    const manifests = (_a = this.app.plugins) == null ? void 0 : _a.manifests;
    return !!manifests && Object.prototype.hasOwnProperty.call(manifests, prefix);
  }
  isBzCommand(id) {
    return id.startsWith("bz:") || id.startsWith("bz-") || COMPANIONS.some((s) => id.startsWith(`${s.id}:`) || id.startsWith(`${s.id}-`));
  }
  alreadyAdded(c) {
    const entries = this.plugin.registry.all();
    if (c.command) return entries.some((e) => {
      var _a;
      return (((_a = targetOf(e)) == null ? void 0 : _a.command) || e.command) === c.command;
    });
    if (c.path) return entries.some((e) => {
      var _a;
      return ((_a = targetOf(e)) == null ? void 0 : _a.path) === c.path;
    });
    if (c.url) return entries.some((e) => {
      var _a;
      return ((_a = targetOf(e)) == null ? void 0 : _a.url) === c.url;
    });
    return false;
  }
  customFromQuery(value) {
    const v = value.trim();
    if (!v) return null;
    if (/^(https?|obsidian|mailto):/i.test(v)) {
      const scheme = v.split(":")[0].toLowerCase();
      let host = "";
      try {
        host = new URL(v).hostname;
      } catch (e) {
      }
      const mail = scheme === "mailto";
      return {
        key: "custom",
        source: "link",
        kind: "link",
        name: host || (mail ? "邮件链接" : scheme === "obsidian" ? "Obsidian 链接" : "新链接"),
        color: "#2F9E5F",
        icon: "link",
        sourceText: v,
        meta: mail ? "邮件" : "浏览器打开",
        tag: "链接",
        desc: v,
        url: v
      };
    }
    const isPath = /^[A-Za-z]:[\\/]/.test(v) || /^\.{0,2}[\\/]/.test(v);
    const base = v.split(/[\\/]/).pop() || v;
    const ext = (base.split(".").pop() || "").toLowerCase();
    const known = ["epub", "pdf", "png", "jpg", "jpeg", "gif", "webp", "mp4", "mov", "webm", "mp3", "wav", "m4a", "md", "js", "json", "css", "zip"];
    if (!isPath && !known.includes(ext)) return null;
    const kind = ext === "epub" ? "file" : inferTargetKind(v);
    const ui = KIND_UI[kind];
    const epub = ext === "epub";
    return {
      key: "custom",
      source: epub ? "file" : kind === "script" ? "script" : kind === "link" ? "link" : kind === "note" ? "note" : "file",
      kind,
      name: nameFromPath(v),
      color: epub ? "#2F9E5F" : ui.color,
      icon: epub ? "book" : ui.icon,
      sourceText: v,
      meta: epub ? "用 bz Reader 打开" : ui.meta,
      tag: epub ? "EPUB" : ui.tag,
      desc: v,
      path: v
    };
  }
  addCandidate(c, row) {
    let ok = false;
    if (c.kind === "command" && c.command) {
      ok = this.plugin.addEntryFromForm({
        name: c.name,
        kind: "command",
        path: c.command,
        icon: c.icon,
        color: c.color,
        desc: c.desc
      });
    } else if (c.kind === "link" && c.url) {
      if (!isSafeExternalUrl(c.url)) {
        new import_obsidian6.Notice("链接只支持 http(s) / obsidian / mailto");
        return;
      }
      ok = this.plugin.addEntryFromForm({ name: c.name, kind: "link", url: c.url, icon: c.icon, color: c.color, desc: c.desc });
    } else if (c.path) {
      ok = this.plugin.addEntryFromForm({
        name: c.name,
        kind: c.kind,
        path: c.path,
        icon: c.icon,
        color: c.color,
        desc: c.desc
      });
    }
    if (!ok) return;
    this.lastAdded = c.key;
    row.classList.add("bzhm-is-added");
    this.plugin.renderAll();
    window.setTimeout(() => {
      if (this.mode !== "add" || !this.layer) return;
      this.refreshAddResults();
    }, 180);
  }
  refreshAddResults() {
    if (!this.layer) return;
    const box = this.layer.querySelector(".bzhm-add-results");
    if (box) {
      this.addResultsScroll = box.scrollTop;
      box.innerHTML = this.addResultsHTML();
      box.scrollTop = this.addResultsScroll;
    }
    const count = this.layer.querySelector("[data-added-count]");
    if (count) count.textContent = String(this.plugin.entriesFor(this.copyId).length);
    const chips = this.layer.querySelector(".bzhm-add-chips");
    if (chips) chips.innerHTML = this.addChipsHTML();
  }
  /* ---------------- 设置 ---------------- */
  settingsHTML() {
    const tabs = [
      { id: "general", n: "常规", i: "float" },
      { id: "entries", n: "入口", i: "grip", c: String(this.plugin.registry.all().length) },
      { id: "timeline", n: "时间线", i: "graph", c: "L2" }
    ];
    return `<div class="bzhm-mdl-card bzhm-mdl-card--set" role="dialog" aria-modal="true" aria-label="设置">
      ${this.modalHead("bz home · SETTINGS", "设置", "面板怎么出现、入口怎么排、时间线记多久。所有开关都在这里，不跳 Obsidian 原生设置。")}
      <div class="bzhm-set-shell">
        <nav class="bzhm-set-nav" aria-label="设置分组">
          ${tabs.map((t) => `<button type="button" class="bzhm-set-tab${this.setTab === t.id ? " bzhm-is-on" : ""}" data-set-tab="${t.id}">${iconHtml(t.i, 14)}<span>${t.n}</span>${t.c ? `<span class="bzhm-set-count">${t.c}</span>` : ""}</button>`).join("")}
          <div class="bzhm-set-nav-foot">bz home · 0.3</div>
        </nav>
        <div class="bzhm-set-pane">${this.settingsPaneHTML()}</div>
      </div>
      <div class="bzhm-mdl-foot"><span>设置只保存在本机 · 不写库</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>完成</button></div>
    </div>`;
  }
  settingsPaneHTML() {
    if (this.setTab === "entries") return this.entriesPaneHTML();
    if (this.setTab === "timeline") return this.timelinePaneHTML();
    return this.generalPaneHTML();
  }
  generalPaneHTML() {
    const pct = this.currentSplitPct();
    const form = this.plugin.defaultForm;
    return `<div class="bzhm-set-pane-head"><h4>常规</h4><p>面板怎么出现、默认停在哪儿。</p></div>
      <div class="bzhm-set-group"><h5>打开时</h5>
        ${this.setRowHTML("默认形态", "打开时先停在选中的形态；其余形态在右上角切换", this.segmentHTML("form", [
      { v: "float", n: "浮窗" },
      { v: "bottom", n: "底栏" },
      { v: "last", n: "上次" }
    ], form))}
        ${this.setRowHTML("缩略形态", "悬停短暂展开，移开自动收起", this.switchHTML("hover-expand", this.plugin.hoverExpand))}
        ${this.setRowHTML("恢复上次位置", "重启后回到上次的落点与尺寸", this.switchHTML("restore-float", this.plugin.restoreFloat))}
      </div>
      <div class="bzhm-set-group"><h5>浮窗</h5>
        ${this.setRowHTML("默认尺寸", "宽 × 高", '<span class="bzhm-set-value">840 × 600</span>')}
        ${this.setRowHTML("两栏比例", `入口 ${pct}% · 时间线 ${100 - pct}%`, `<button type="button" class="bzhm-mdl-link" data-split-reset>复位 46%</button>`)}
      </div>
      <p class="bzhm-set-note">拖动浮窗中间的分割线也能改比例；双击复位。设置只保存在本机。</p>`;
  }
  entriesPaneHTML() {
    const all = this.plugin.registry.all();
    const rows = all.map((e) => {
      var _a, _b;
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const sub = e.desc || ((_a = targetOf(e)) == null ? void 0 : _a.path) || ((_b = targetOf(e)) == null ? void 0 : _b.command) || e.id;
      return `<div class="bzhm-set-entry">
        <span class="bzhm-set-grip" title="拖动排序">${iconHtml("grip", 12)}</span>
        <span class="bzhm-set-ic" style="color:${escapeHtml2(e.color || "#6E56CF")};background:color-mix(in srgb, ${escapeHtml2(e.color || "#6E56CF")} 11%, transparent)">${entryGlyphHtml(e, 13)}</span>
        <div class="bzhm-set-main"><b>${escapeHtml2(e.name)}</b><span>${escapeHtml2(sub)}</span></div>
        ${this.switchHTML(`entry:${e.id}`, !hidden)}
      </div>`;
    }).join("");
    const confirm = this.plugin.getData().confirmScripts !== false;
    return `<div class="bzhm-set-pane-head"><h4>入口</h4><p>拖动排序；关掉的入口不删数据。</p></div>
      <div class="bzhm-set-entries">${rows || '<p class="bzhm-set-note">还没有入口。</p>'}</div>
      <button type="button" class="bzhm-set-addbtn" data-add-open>${iconHtml("plus", 13)}添加入口</button>
      <p class="bzhm-set-note">入口只存指针，不搬内容；关掉后数据仍在原处。</p>
      <div class="bzhm-set-group"><h5>脚本</h5>
        ${this.setRowHTML("执行脚本前确认", "关掉后，点击脚本入口会直接执行，不再弹确认窗。只建议在自己完全信任的库里关。", this.switchHTML("script-confirm", confirm))}
      </div>`;
  }
  timelinePaneHTML() {
    const days = this.plugin.timelineDays;
    return `<div class="bzhm-set-pane-head"><h4>时间线</h4><p>只记动作，不搬正文。</p></div>
      <div class="bzhm-set-group"><h5>记录</h5>
        ${this.setRowHTML("记录我的操作", "读书、复习、记账这些动作会出现在今天的时间线", this.switchHTML("record-timeline", this.plugin.recordTimeline))}
        ${this.setRowHTML("保留范围", "超过这个时间的记录自动收起", this.segmentHTML("days", [
      { v: "7", n: "7 天" },
      { v: "30", n: "30 天" },
      { v: "90", n: "90 天" }
    ], String(days)))}
        ${this.setRowHTML("数据源", "本机动作记录 · data.json", '<span class="bzhm-set-pill">已连接</span>')}
      </div>
      <p class="bzhm-set-note">时间线按 L2 动作级记录：入口、动作、数量与时间；不抓正文、不抓卡片内容。没有行为流的插件会留空。</p>
      <div class="bzhm-set-actions"><button type="button" class="bzhm-mdl-btn" data-timeline-export>${iconHtml("download", 12)}导出 JSON</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger" data-timeline-clear>${iconHtml("trash", 12)}清空记录</button></div>`;
  }
  modalHead(kicker, title, sub) {
    return `<div class="bzhm-mdl-head">
      <div class="bzhm-mdl-kicker">${brandHtml(12)}<span>${escapeHtml2(kicker)}</span></div>
      <div class="bzhm-mdl-title"><h3>${escapeHtml2(title)}</h3>
        <button type="button" class="bzhm-mdl-x" data-mdl-close aria-label="关闭">${iconHtml("x", 16)}</button></div>
      <p class="bzhm-mdl-sub">${escapeHtml2(sub)}</p>
    </div>`;
  }
  setRowHTML(title, sub, control) {
    return `<div class="bzhm-set-row"><div class="bzhm-set-l"><b>${escapeHtml2(title)}</b><span>${escapeHtml2(sub)}</span></div>${control}</div>`;
  }
  segmentHTML(key, options, value) {
    return `<div class="bzhm-set-seg">${options.map((o) => `<button type="button" data-set-seg="${escapeHtml2(key)}" data-value="${escapeHtml2(o.v)}"${o.v === value ? ' class="bzhm-is-on"' : ""}>${escapeHtml2(o.n)}</button>`).join("")}</div>`;
  }
  switchHTML(key, on) {
    return `<label class="bzhm-set-switch"><input type="checkbox" data-set-toggle="${escapeHtml2(key)}"${on ? " checked" : ""}><i></i></label>`;
  }
  currentSplitPct() {
    try {
      const raw = parseFloat(localStorage.getItem(SPLIT_KEY2) || "");
      if (raw >= 0.2 && raw <= 0.8) return Math.round(raw * 100);
    } catch (e) {
    }
    return 46;
  }
  exportTimeline() {
    const entries = new Map(this.plugin.registry.all().map((e) => [e.id, e]));
    const actions = [...this.plugin.getData().recent || []].sort((a2, b) => b.at - a2.at).map((r) => {
      var _a;
      return {
        id: r.id,
        name: ((_a = entries.get(r.id)) == null ? void 0 : _a.name) || r.id,
        at: r.at,
        time: new Date(r.at).toISOString()
      };
    });
    const payload = {
      app: "bz home",
      version: 0.3,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      rangeDays: this.plugin.timelineDays,
      actions
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bz-home-timeline-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    new import_obsidian6.Notice(`已导出 ${actions.length} 条时间线记录`);
  }
  confirmClearTimeline() {
    new ConfirmModal(this.app, {
      title: "清空时间线",
      body: "会删掉本机记录的所有动作历史；入口本身和原文件都不受影响。",
      cta: "清空记录",
      danger: true,
      onConfirm: () => {
        this.plugin.clearTimeline();
        this.renderSettings(true);
      }
    }).open();
  }
  /* ---------------- 事件 ---------------- */
  handleClick(e) {
    const target = e.target;
    if (target.closest("[data-mdl-close]")) {
      this.close();
      return;
    }
    const tab = target.closest("[data-set-tab]");
    if (tab) {
      this.setTab = tab.dataset.setTab || "general";
      this.settingsScroll = 0;
      this.renderSettings();
      return;
    }
    const kind = target.closest("[data-add-kind]");
    if (kind) {
      this.addKind = kind.dataset.addKind || "all";
      this.addResultsScroll = 0;
      this.renderAdd();
      return;
    }
    const add = target.closest("[data-add-action]");
    if (add) {
      const row = add.closest("[data-add-key]");
      const key = (row == null ? void 0 : row.dataset.addKey) || "";
      const candidate = key === "custom" ? this.customFromQuery(this.addQuery) : this.candidates().find((c) => c.key === key);
      if (row && candidate) this.addCandidate(candidate, row);
      return;
    }
    const manage = target.closest("[data-open-settings]");
    if (manage) {
      this.openSettings(manage.dataset.openSettings || "entries", "add");
      return;
    }
    if (target.closest("[data-add-open]")) {
      this.openAdd("settings");
      return;
    }
    if (target.closest("[data-split-reset]")) {
      this.plugin.resetSplit(this.copyId);
      this.renderSettings();
      return;
    }
    if (target.closest("[data-timeline-export]")) {
      this.exportTimeline();
      return;
    }
    if (target.closest("[data-timeline-clear]")) {
      this.confirmClearTimeline();
      return;
    }
    const seg = target.closest("[data-set-seg]");
    if (seg) {
      const key = seg.dataset.setSeg || "";
      const value = seg.dataset.value || "";
      if (key === "form" && (value === "float" || value === "bottom" || value === "last")) {
        this.plugin.setDefaultForm(value);
        this.renderSettings(true);
      } else if (key === "days" && (value === "7" || value === "30" || value === "90")) {
        this.plugin.setTimelineDays(Number(value));
        this.renderSettings(true);
      }
    }
  }
  handleInput(e) {
    const input = e.target;
    if (!input.matches("[data-add-search]")) return;
    this.addQuery = input.value;
    this.refreshAddResults();
  }
  handleChange(e) {
    const input = e.target;
    const key = input.dataset.setToggle;
    if (!key) return;
    if (key === "script-confirm") {
      this.plugin.setConfirmScripts(input.checked);
      return;
    }
    if (key === "hover-expand") {
      this.plugin.setHoverExpand(input.checked);
      return;
    }
    if (key === "restore-float") {
      this.plugin.setRestoreFloat(input.checked);
      return;
    }
    if (key === "record-timeline") {
      this.plugin.setRecordTimeline(input.checked);
      return;
    }
    if (key.startsWith("entry:")) {
      const id = key.slice("entry:".length);
      this.plugin.setCopyEntryHidden(this.copyId, id, !input.checked);
      this.plugin.renderAll();
      this.renderSettings(true);
    }
  }
  handleKey(e) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    this.close();
  }
  renderAdd() {
    if (!this.layer || this.mode !== "add") return;
    this.mount(this.addHTML());
    this.focusAddSearch();
  }
  renderSettings(preserveScroll = false) {
    var _a, _b;
    if (!this.layer || this.mode !== "settings") return;
    const pane = this.layer.querySelector(".bzhm-set-pane");
    const top = preserveScroll ? (_a = pane == null ? void 0 : pane.scrollTop) != null ? _a : this.settingsScroll : 0;
    this.mount(this.settingsHTML());
    const next = (_b = this.layer) == null ? void 0 : _b.querySelector(".bzhm-set-pane");
    if (next) next.scrollTop = top;
  }
  /** 给面板/设置页复用：把设置层滚动位置留住 */
  captureSettingsScroll() {
    var _a;
    const pane = (_a = this.layer) == null ? void 0 : _a.querySelector(".bzhm-set-pane");
    if (pane) this.settingsScroll = pane.scrollTop;
  }
};

// src/install-modal.ts
var import_obsidian7 = require("obsidian");
var CompanionInstallModal = class extends import_obsidian7.Modal {
  constructor(opts) {
    super(opts.app);
    this.busy = false;
    this.spec = opts.spec;
    this.broken = !!opts.broken;
    this.onInstalled = opts.onInstalled;
  }
  onOpen() {
    const { contentEl, modalEl, titleEl } = this;
    modalEl.addClass("bz-home-install-modal");
    titleEl == null ? void 0 : titleEl.addClass("bz-home-modal-title-hidden");
    contentEl.empty();
    contentEl.addClass("bz-home-ext");
    contentEl.style.setProperty("--hx-accent-base", COMPANION_COLOR[this.spec.id] || "#5f7f57");
    const hero = contentEl.createDiv("bz-home-ext-hero");
    const iconBox = hero.createSpan("bz-home-ext-ic");
    (0, import_obsidian7.setIcon)(iconBox, this.spec.icon);
    const meta = hero.createDiv("bz-home-ext-meta");
    meta.createDiv({ cls: "bz-home-ext-title", text: this.spec.entryName });
    meta.createDiv({
      cls: "bz-home-ext-sub",
      text: `${this.spec.name} · 独立插件${this.broken ? " · 安装不完整，重装一下" : ""}`
    });
    contentEl.createEl("p", { cls: "bz-home-ext-desc", text: companionDesc(this.spec) });
    contentEl.createEl("p", {
      cls: "bz-home-ext-note",
      text: "已在 Obsidian 社区插件市场上架。不用跳出去找：点下面的按钮就会装好、自动启用并打开。"
    });
    this.stageEl = contentEl.createDiv("bz-home-ext-stage");
    this.stageEl.hidden = true;
    const actions = contentEl.createDiv("bz-home-ext-actions");
    this.repoBtn = actions.createEl("button", { cls: "bz-home-ext-repo", text: "GitHub" });
    this.repoBtn.type = "button";
    actions.createSpan({ cls: "bz-home-ext-spacer" });
    this.laterBtn = actions.createEl("button", { cls: "bz-home-ext-later", text: "稍后" });
    this.laterBtn.type = "button";
    this.installBtn = actions.createEl("button", {
      cls: "bz-home-ext-install",
      text: this.broken ? "重新安装并打开" : "安装并打开"
    });
    this.installBtn.type = "button";
    this.installBtn.onclick = () => void this.doInstall();
    this.laterBtn.onclick = () => this.close();
    this.repoBtn.onclick = () => window.open(companionRepoUrl(this.spec), "_blank");
  }
  onClose() {
    this.contentEl.empty();
  }
  setStage(text, tone = "info") {
    this.stageEl.hidden = false;
    this.stageEl.setText(text);
    this.stageEl.toggleClass("is-warn", tone === "warn");
    this.stageEl.toggleClass("is-bad", tone === "bad");
  }
  async doInstall() {
    if (this.busy) return;
    this.busy = true;
    this.installBtn.disabled = true;
    this.laterBtn.disabled = true;
    this.repoBtn.disabled = true;
    this.installBtn.setText("安装中…");
    this.setStage("获取最新版…");
    try {
      const result = await installCompanion(this.app, this.spec, {
        onStage: (text) => this.setStage(text)
      });
      if (!result.enabled) {
        this.setStage(`已装好 ${result.version}，但没能自动启用：到「设置 → 第三方插件」里启用`, "warn");
        this.installBtn.setText("完成");
        this.installBtn.disabled = false;
        this.installBtn.onclick = () => this.close();
        this.laterBtn.disabled = false;
        this.busy = false;
        return;
      }
      this.setStage("已装好，正在打开…");
      this.close();
      await this.onInstalled();
    } catch (e) {
      const message = String((e == null ? void 0 : e.message) || e);
      this.setStage(`安装失败：${message}`, "bad");
      this.installBtn.setText("重试");
      this.installBtn.disabled = false;
      this.laterBtn.disabled = false;
      this.repoBtn.disabled = false;
      this.busy = false;
    }
  }
};
function companionDesc(spec) {
  switch (spec.id) {
    case "bz-reader":
      return "把 Obsidian 变成一个能读书的地方。桌面端 + 移动端、多格式（包括 PDF，漫画），多语言、AI 锚定追问 / 全书问答 / 语义搜索 / 知识库、离线听书、双链，统计，数据全部本地。";
    case "bz-review":
      return "bz review 把制卡、整卡交给 AI，让你专注阅读与复习。内置 FSRS 间隔重复算法，依据记忆稳定性动态排期，并按你的复习记录自适应拟合参数。用更少的复习次数，记得更牢。";
    case "bz-bill":
      return "AI 记账本，更快、更准，更懂你。认商户、标注分歧、给建议、截图速记，收支、分类、订阅与异常全掌握。";
    default:
      return spec.desc;
  }
}

// src/add-entry-modal.ts
var import_obsidian8 = require("obsidian");
var FileSuggestModal = class extends import_obsidian8.FuzzySuggestModal {
  constructor(app, onChoose) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder("选一个库内文件…");
  }
  getItems() {
    return this.app.vault.getFiles().slice().sort((a, b) => a.path.localeCompare(b.path, "zh-Hans-CN"));
  }
  getItemText(file) {
    return file.path;
  }
  onChooseItem(file) {
    this.onChoose(file);
  }
};

// src/copy-entries-modal.ts
var import_obsidian9 = require("obsidian");
var CopyEntriesModal = class extends import_obsidian9.Modal {
  constructor(app, plugin, copyId, onChanged) {
    super(app);
    this.filter = "";
    this.plugin = plugin;
    this.copyId = copyId;
    this.onChanged = onChanged;
  }
  onOpen() {
    const { contentEl } = this;
    const name = this.plugin.copyName(this.copyId);
    this.titleEl.setText(`配置入口 · ${name}`);
    contentEl.addClass("bz-home-copy-entries");
    contentEl.createEl("p", {
      text: "勾选在这份面板里显示的入口。隐藏只影响当前副本，其他副本不受影响。",
      cls: "bz-home-form-hint"
    });
    const tools = contentEl.createDiv({ cls: "bz-home-entries-tools" });
    const search = tools.createEl("input", {
      type: "search",
      placeholder: "筛选入口…",
      cls: "bz-home-entries-search"
    });
    search.addEventListener("input", () => {
      this.filter = search.value.trim().toLowerCase();
      this.renderList();
    });
    const allBtn = tools.createEl("button", { text: "全选" });
    allBtn.addEventListener("click", () => {
      this.plugin.resetCopyEntries(this.copyId);
      this.renderList();
    });
    const noneBtn = tools.createEl("button", { text: "全不选" });
    noneBtn.addEventListener("click", () => {
      const all = this.plugin.registry.all();
      for (const entry of all) this.plugin.setCopyEntryHidden(this.copyId, entry.id, true);
      this.renderList();
    });
    this.countEl = tools.createEl("span", { cls: "bz-home-entries-count" });
    this.listEl = contentEl.createDiv({ cls: "bz-home-entries-list" });
    this.renderList();
  }
  onClose() {
    var _a;
    this.contentEl.empty();
    (_a = this.onChanged) == null ? void 0 : _a.call(this);
  }
  renderList() {
    this.listEl.empty();
    const all = this.plugin.registry.all();
    const shown = all.filter((entry) => {
      if (!this.filter) return true;
      const hay = `${entry.name} ${entry.id} ${entry.desc || ""}`.toLowerCase();
      return hay.includes(this.filter);
    });
    const visibleCount = all.filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
    this.countEl.setText(`显示 ${visibleCount} / ${all.length}`);
    if (!shown.length) {
      this.listEl.createEl("p", { text: "没有匹配的入口。", cls: "bz-home-form-hint" });
      return;
    }
    for (const entry of shown) this.renderRow(entry);
  }
  renderRow(entry) {
    const target = targetOf(entry);
    const kind = target ? TARGET_LABEL[target.kind] : "";
    const parts = [target == null ? void 0 : target.path, target == null ? void 0 : target.url, entry.desc].filter(Boolean);
    const row = new import_obsidian9.Setting(this.listEl).setName(entry.name).setDesc([kind, entry.owner || "", parts[0] || ""].filter(Boolean).join(" · "));
    row.addToggle((toggle) => {
      toggle.setValue(!this.plugin.isCopyEntryHidden(this.copyId, entry.id)).onChange((value) => {
        this.plugin.setCopyEntryHidden(this.copyId, entry.id, !value);
        const count = this.plugin.registry.all().filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
        this.countEl.setText(`显示 ${count} / ${this.plugin.registry.all().length}`);
      });
    });
  }
};

// src/main.ts
var COMMAND_WAIT_MS = 12e3;
var CUSTOM_ORDER = 400;
var READER_EXTENSIONS = /* @__PURE__ */ new Set(["epub", "mobi", "azw3", "fb2", "cbz"]);
var BzHomePlugin = class extends import_obsidian10.Plugin {
  constructor() {
    super(...arguments);
    this.registry = new EntryRegistry();
    this.copies = /* @__PURE__ */ new Map();
    this.activeId = "main";
    this.data = {};
    this.companionStates = /* @__PURE__ */ new Map();
    this.companionRefreshAt = 0;
    this.saveTimer = null;
    this.scriptConfirmed = false;
  }
  async onload() {
    var _a;
    this.data = this.normalizeData(
      (_a = await this.loadData().catch(() => null)) != null ? _a : {}
    );
    this.scrubStaleDom();
    this.registerCompanions();
    this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    this.loadCustomEntries();
    for (const copy of this.data.copies || []) this.createRuntime(copy);
    this.activeId = this.data.active && this.copies.has(this.data.active) ? this.data.active : this.copies.keys().next().value || "main";
    this.app.workspace.onLayoutReady(() => {
      this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
      this.renderAll();
    });
    this.registerCommands();
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => {
      for (const rt of this.copies.values()) rt.host.onActiveLeafChange();
    }));
    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (!(file instanceof import_obsidian10.TFile)) return;
      menu.addItem((item) => item.setTitle("添加到 bz home").setIcon("layout-grid").onClick(() => {
        var _a2;
        return (_a2 = this.activeRuntime()) == null ? void 0 : _a2.paper.openAddForPath(file.path);
      }));
    }));
    this.installBridge();
    for (const rt of this.copies.values()) await rt.host.restore();
    void this.refreshCompanions();
  }
  /** 清掉上一轮插件实例留在 DOM 里的外壳（浮层、缩略触发物、落点层、临时类） */
  scrubStaleDom() {
    const junk = [
      ".bz-home-float-layer",
      ".bz-home-pop-layer",
      ".bz-home-bottom",
      ".bz-home-island",
      ".bz-home-edge",
      ".bz-home-statusbar",
      ".bz-home-ribbon",
      ".bz-home-header-action",
      ".bz-home-drop-zone",
      ".bz-home-drop-hint",
      ".bz-home-drop-wash",
      ".bz-home-motion-ghost",
      ".bz-home-host"
    ];
    for (const sel of junk) document.querySelectorAll(sel).forEach((el) => el.remove());
    const classes = [
      "bz-home-spot",
      "bz-home-tab-glow",
      "bz-home-view-content--tab",
      "bz-home-view-content--side",
      "bz-home-host--drag-ghost",
      "bz-home-host--dragging",
      "bz-home-trigger-enter--bottom",
      "bz-home-trigger-enter--island",
      "bz-home-trigger-enter--edge-left",
      "bz-home-trigger-enter--edge-right",
      "bz-home-trigger-enter--ribbon",
      "bz-home-trigger-enter--statusbar",
      "bz-home-trigger-enter--header"
    ];
    for (const cls of classes) document.querySelectorAll(`.${cls}`).forEach((el) => el.classList.remove(cls));
    document.querySelectorAll('.workspace-leaf-content[data-type^="bz-home-view"]').forEach((el) => el.removeAttribute("data-type"));
  }
  onunload() {
    if (window[BRIDGE_KEY]) {
      delete window[BRIDGE_KEY];
    }
    for (const rt of this.copies.values()) rt.host.dispose();
    this.flushData();
  }
  /* ---------------- 副本 ---------------- */
  viewTypeOf(copyId) {
    return homeViewType(copyId);
  }
  getCopyData(copyId) {
    var _a, _b, _c;
    return (_c = (_b = (_a = this.copies.get(copyId)) == null ? void 0 : _a.data) != null ? _b : (this.data.copies || []).find((c) => c.id === copyId)) != null ? _c : { id: copyId, name: "主面板" };
  }
  copyName(copyId) {
    return this.getCopyData(copyId).name;
  }
  activeRuntime() {
    const rt = this.copies.get(this.activeId);
    if (rt) return rt;
    const first = this.copies.values().next();
    return first.done ? null : first.value;
  }
  setActiveCopy(copyId) {
    if (!this.copies.has(copyId) || this.activeId === copyId) return;
    this.activeId = copyId;
    this.data.active = copyId;
    this.scheduleSave();
  }
  /** 这份副本实际显示的入口：全局注册表减去本副本隐藏的 id */
  entriesFor(copyId) {
    const hidden = new Set(this.getCopyData(copyId).hidden || []);
    return this.registry.list().filter((e) => !hidden.has(e.id));
  }
  patchCopy(copyId, patch) {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    Object.assign(rt.data, patch);
    this.scheduleSave();
  }
  /** 右栏形态下拉：直接迁移到目标形态 */
  placeCopy(copyId, kind) {
    var _a;
    void ((_a = this.copies.get(copyId)) == null ? void 0 : _a.host.place(kind));
  }
  setCopyEntryHidden(copyId, entryId, hidden) {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const set = new Set(rt.data.hidden || []);
    if (hidden) set.add(entryId);
    else set.delete(entryId);
    rt.data.hidden = [...set];
    rt.panel.render();
    this.scheduleSave();
  }
  isCopyEntryHidden(copyId, entryId) {
    return (this.getCopyData(copyId).hidden || []).includes(entryId);
  }
  resetCopyEntries(copyId) {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.hidden = [];
    rt.panel.render();
    this.scheduleSave();
  }
  setCopyName(copyId, name) {
    const rt = this.copies.get(copyId);
    const next = name.trim();
    if (!rt || !next) return;
    rt.data.name = next;
    rt.panel.setCopyName(next);
    this.scheduleSave();
  }
  /** 复制一份：入口显隐跟着源副本，落在浮窗，位置错开一点 */
  duplicateCopy(sourceId) {
    var _a;
    const src = this.copies.get(sourceId);
    if (!src) return null;
    const id = this.newCopyId();
    let float = null;
    if (src.data.float) float = { x: src.data.float.x + 28, y: src.data.float.y + 28 };
    else if (src.data.kind === "float") {
      const rect = (_a = src.panel.get()) == null ? void 0 : _a.getBoundingClientRect();
      if (rect) float = { x: rect.x + 28, y: rect.y + 28 };
    }
    const base = src.data.name.replace(/\s*副本(\s+\d+)?$/, "") || src.data.name;
    const copy = {
      id,
      name: this.uniqueName(`${base} 副本`),
      kind: "float",
      float,
      floatSize: src.data.floatSize ? { ...src.data.floatSize } : null,
      hidden: [...src.data.hidden || []]
    };
    const rt = this.createRuntimeAfterInsert(copy);
    this.activeId = id;
    this.scheduleSave();
    rt.host.showFloat();
    new import_obsidian10.Notice(`已复制为「${copy.name}」`);
    return rt;
  }
  /** 新建一份空副本：默认显示全部入口 */
  createCopy() {
    const copy = {
      id: this.newCopyId(),
      name: this.uniqueName("面板"),
      kind: "float",
      float: null,
      floatSize: null,
      hidden: []
    };
    const rt = this.createRuntimeAfterInsert(copy);
    this.activeId = copy.id;
    this.scheduleSave();
    rt.host.showFloat();
    return rt;
  }
  /** 先落进 data.copies，再建 runtime：HostManager 构造时要从数据里接住位置和尺寸 */
  createRuntimeAfterInsert(copy) {
    this.data.copies = [...this.data.copies || [], copy];
    return this.createRuntime(copy);
  }
  deleteCopy(copyId) {
    if (this.copies.size <= 1) {
      new import_obsidian10.Notice("至少留一个面板，不能删除最后一个");
      return false;
    }
    const rt = this.copies.get(copyId);
    if (!rt) return false;
    rt.host.destroy();
    this.copies.delete(copyId);
    this.data.copies = (this.data.copies || []).filter((c) => c.id !== copyId);
    if (this.activeId === copyId) this.activeId = this.copies.keys().next().value || "main";
    this.scheduleSave();
    new import_obsidian10.Notice(`已删除「${rt.data.name}」`);
    return true;
  }
  newCopyId() {
    let id = `copy-${Date.now().toString(36)}`;
    let n = 2;
    while (this.copies.has(id)) id = `copy-${Date.now().toString(36)}-${n++}`;
    return id;
  }
  uniqueName(base) {
    const names = new Set([...this.copies.values()].map((r) => r.data.name));
    if (!names.has(base)) return base;
    let n = 2;
    while (names.has(`${base} ${n}`)) n += 1;
    return `${base} ${n}`;
  }
  createRuntime(copy) {
    const paper = new PaperOverlay(this.app, this, copy.id);
    const panel = new Panel({
      entries: () => this.entriesFor(copy.id),
      run: (entry) => this.runEntry(entry, copy.id),
      badge: (entry) => this.badgeOf(entry),
      dim: (entry) => this.isDim(entry),
      hot: (entry) => this.hotOf(entry),
      duplicate: () => this.duplicateCopy(copy.id),
      close: () => {
        var _a;
        return (_a = this.copies.get(copy.id)) == null ? void 0 : _a.host.close();
      },
      add: () => paper.openAdd(),
      settings: () => paper.openSettings("general"),
      recent: () => this.recentFor(copy.id),
      timeline: () => this.timelineFor(copy.id),
      destroy: () => paper.dispose(),
      quick: (kind) => this.runQuick(kind),
      copyName: copy.name,
      place: (kind) => this.placeCopy(copy.id, kind)
    });
    const host = new HostManager(this, panel, copy.id);
    const rt = { data: copy, panel, host, paper };
    this.copies.set(copy.id, rt);
    this.registerView(
      this.viewTypeOf(copy.id),
      (leaf) => new HomeView(leaf, host, this.viewTypeOf(copy.id), () => this.copyName(copy.id))
    );
    return rt;
  }
  renderAll() {
    for (const rt of this.copies.values()) rt.panel.render();
  }
  /* ---------------- 入口执行 ---------------- */
  async runEntry(entry, copyId) {
    this.setActiveCopy(copyId);
    this.pushRecent(entry.id);
    this.renderAll();
    if (entry.run) {
      await entry.run();
      return;
    }
    const target = targetOf(entry);
    if (!target) {
      new import_obsidian10.Notice(`「${entry.name}」没有配置执行目标`);
      return;
    }
    if (target.kind === "command") {
      if (!target.command) {
        new import_obsidian10.Notice(`「${entry.name}」缺少命令`);
        return;
      }
      try {
        const commands = this.app.commands;
        commands.executeCommandById(target.command);
      } catch (e) {
        new import_obsidian10.Notice(`执行「${entry.name}」失败：${String((e == null ? void 0 : e.message) || e)}`);
      }
      return;
    }
    if (target.kind === "link") {
      await this.openExternal(target.url || "");
      return;
    }
    if (target.kind === "script") {
      await this.runScript(entry, target);
      return;
    }
    await this.openVaultTarget(entry, target);
  }
  async openVaultTarget(entry, target) {
    const path = target.path || "";
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian10.TFile)) {
      new import_obsidian10.Notice(`找不到文件：${path || "（空路径）"}`);
      return;
    }
    if (READER_EXTENSIONS.has(file.extension.toLowerCase())) {
      const result = await this.openBookWithReader(path);
      if (result === "opened") return;
      if (result === "no-reader") {
        new import_obsidian10.Notice(`打开「${file.name}」需要安装并启用 bz Reader`);
        return;
      }
      if (result === "not-indexed") {
        new import_obsidian10.Notice(`bz Reader 还没收录「${file.name}」，请先在 Reader 书架中导入`);
        return;
      }
      new import_obsidian10.Notice(`bz Reader 打开「${file.name}」失败，请到 Reader 里重试或检查文件`);
      return;
    }
    try {
      const leaf = this.app.workspace.getLeaf("tab");
      await leaf.openFile(file);
    } catch (e) {
      const fallback = this.app.openWithDefaultApp;
      if (typeof fallback === "function") {
        try {
          await fallback.call(this.app, path);
          return;
        } catch (e2) {
        }
      }
      new import_obsidian10.Notice(`打开「${entry.name}」失败：${String((e == null ? void 0 : e.message) || e)}`);
    }
  }
  /**
   * 把书交给 bz Reader：先查书架，查不到就登记一次再查。
   * 返回具体原因，让调用方决定是提示安装、提示导入，还是走普通打开。
   */
  async openBookWithReader(path) {
    var _a, _b, _c, _d, _e;
    const plugins = (_a = this.app.plugins) == null ? void 0 : _a.plugins;
    const reader = plugins == null ? void 0 : plugins["bz-reader"];
    if (!reader) return "no-reader";
    try {
      let book = (_c = (_b = reader.repo) == null ? void 0 : _b.byPath) == null ? void 0 : _c.call(_b, path);
      if (!book && typeof reader.addPathsToShelf === "function") {
        await reader.addPathsToShelf([path]);
        book = (_e = (_d = reader.repo) == null ? void 0 : _d.byPath) == null ? void 0 : _e.call(_d, path);
      }
      if (!book || typeof reader.openBook !== "function") return "not-indexed";
      await reader.openBook(book);
      return "opened";
    } catch (e) {
      console.warn("[bz-home] bz Reader 打开失败：", path, e);
      return "failed";
    }
  }
  async openExternal(raw) {
    var _a;
    const url = raw.trim();
    if (!isSafeExternalUrl(url)) {
      new import_obsidian10.Notice("只支持 http(s) / obsidian / mailto 链接");
      return;
    }
    const req = window.require;
    try {
      const electron = req == null ? void 0 : req("electron");
      if ((_a = electron == null ? void 0 : electron.shell) == null ? void 0 : _a.openExternal) {
        await electron.shell.openExternal(url);
        return;
      }
    } catch (e) {
    }
    window.open(url, "_blank");
  }
  async runScript(entry, target) {
    const path = target.path || "";
    if (!path.toLowerCase().endsWith(".js")) {
      new import_obsidian10.Notice("脚本入口只执行 .js 文件");
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian10.TFile)) {
      new import_obsidian10.Notice(`找不到脚本：${path}`);
      return;
    }
    if (this.data.confirmScripts !== false && !this.scriptConfirmed) {
      const ok = await this.confirmScript(entry.name, path);
      if (!ok) return;
    }
    const req = window.require;
    if (typeof req !== "function") {
      new import_obsidian10.Notice("当前环境不支持执行脚本（需要桌面端）");
      return;
    }
    try {
      const source = await this.app.vault.read(file);
      const runner = new Function(
        "app",
        "entry",
        "require",
        `"use strict";
return (async () => {
${source}
})();`
      );
      await runner.call(this, this.app, entry, req);
      new import_obsidian10.Notice(`脚本已执行：${entry.name}`);
    } catch (e) {
      console.error("[bz-home] 脚本执行失败", e);
      new import_obsidian10.Notice(`脚本执行失败：${String((e == null ? void 0 : e.message) || e)}`);
    }
  }
  confirmScript(name, path) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      new ConfirmModal(this.app, {
        title: "执行库内脚本",
        body: `「${name}」会执行 ${path} 里的 JavaScript。脚本能读写本机文件、调用 Obsidian API，只运行你信任的脚本。`,
        cta: "执行",
        onConfirm: () => finish(true),
        onCancel: () => finish(false)
      }).open();
    });
  }
  /* ---------------- 手动内容入口 ---------------- */
  addEntryFromForm(form) {
    const name = form.name.trim();
    if (!name) {
      new import_obsidian10.Notice("给入口起个名字");
      return false;
    }
    let target;
    if (form.kind === "command") {
      const command = (form.path || "").trim();
      if (!command) {
        new import_obsidian10.Notice("命令入口需要命令 id");
        return false;
      }
      target = { kind: "command", command };
    } else if (form.kind === "link") {
      const url = (form.url || "").trim();
      if (!isSafeExternalUrl(url)) {
        new import_obsidian10.Notice("链接只支持 http(s) / obsidian / mailto");
        return false;
      }
      target = { kind: "link", url };
    } else {
      const path = (form.path || "").trim();
      if (!path) {
        new import_obsidian10.Notice("先选一个库内文件");
        return false;
      }
      if (form.kind === "script" && !path.toLowerCase().endsWith(".js")) {
        new import_obsidian10.Notice("脚本入口只接受 .js 文件");
        return false;
      }
      target = { kind: form.kind, path };
    }
    const stored = {
      id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      icon: form.icon || TARGET_ICON[form.kind],
      color: form.color || TARGET_COLOR[form.kind],
      desc: form.desc || (target.kind === "link" ? target.url : target.path) || "",
      target
    };
    this.data.custom = [...this.data.custom || [], stored];
    this.registerStoredEntry(stored, this.data.custom.length - 1);
    this.scheduleSave();
    this.renderAll();
    new import_obsidian10.Notice(`已添加入口「${name}」`);
    return true;
  }
  removeCustomEntry(entryId) {
    this.data.custom = (this.data.custom || []).filter((e) => e.id !== entryId);
    this.registry.unregister(entryId);
    for (const rt of this.copies.values()) {
      if ((rt.data.hidden || []).includes(entryId)) {
        rt.data.hidden = (rt.data.hidden || []).filter((id) => id !== entryId);
      }
    }
    this.scheduleSave();
    this.renderAll();
  }
  isCustomEntry(entryId) {
    return (this.data.custom || []).some((e) => e.id === entryId);
  }
  getCustomEntries() {
    return [...this.data.custom || []];
  }
  loadCustomEntries() {
    let migrated = false;
    (this.data.custom || []).forEach((entry, index) => {
      var _a, _b;
      const path = ((_a = entry.target) == null ? void 0 : _a.path) || "";
      if (((_b = entry.target) == null ? void 0 : _b.kind) === "file" && /\.epub$/i.test(path) && (!entry.color || entry.color.toLowerCase() === TARGET_COLOR.file.toLowerCase())) {
        entry.color = "#2F9E5F";
        if (!entry.icon || entry.icon === TARGET_ICON.file) entry.icon = "book";
        migrated = true;
      }
      this.registerStoredEntry(entry, index);
    });
    if (migrated) this.scheduleSave();
  }
  registerStoredEntry(entry, index) {
    this.registry.register({
      id: entry.id,
      name: entry.name,
      icon: entry.icon || TARGET_ICON[entry.target.kind],
      color: entry.color || TARGET_COLOR[entry.target.kind],
      desc: entry.desc,
      target: entry.target,
      owner: "user",
      order: CUSTOM_ORDER + index
    });
  }
  /** 设置页「添加入口」：先选文件，再落进纸感添加层 */
  pickFileForEntry(_onAdded) {
    new FileSuggestModal(this.app, (file) => {
      var _a;
      (_a = this.activeRuntime()) == null ? void 0 : _a.paper.openAddForPath(file.path);
    }).open();
  }
  openCopyEntries(copyId) {
    if (!this.copies.has(copyId)) return;
    new CopyEntriesModal(this.app, this, copyId).open();
  }
  /* ---------------- 内置三个配套插件 ---------------- */
  /** 三条内置入口：名字 / 图标 / 命令固定，状态异步补上（先渲染，读完再灰） */
  registerCompanions() {
    COMPANIONS.forEach((spec) => {
      var _a;
      this.registry.register({
        id: spec.id,
        name: spec.entryName,
        icon: spec.icon,
        color: COMPANION_COLOR[spec.id],
        desc: spec.desc,
        owner: "companion",
        order: (_a = COMPANION_ORDER[spec.id]) != null ? _a : 900,
        run: () => void this.openCompanion(spec)
      });
    });
  }
  /** 行尾灰字：内置插件看安装状态；内容入口优先用自定义说明，没写才标类型 */
  badgeOf(entry) {
    const spec = companionOf(entry.id);
    if (spec) return companionBadge(this.companionStates.get(entry.id), spec);
    const desc = (entry.desc || "").trim();
    if (desc) return desc;
    return badgeOfTarget(entry);
  }
  /** 只有「没装好」才灰（装了但禁用着不灰，与 bz 首页同判据） */
  isDim(entry) {
    if (!companionOf(entry.id)) return false;
    const state = this.companionStates.get(entry.id);
    return !!state && !isCompanionHealthy(state);
  }
  /** 彩点口径：今天有动静的入口才落色（读书/复习有可继续的内容，日记本就是今天） */
  hotOf(entry) {
    if (entry.id === "bz-diary-open") return true;
    if (entry.id === "bz-reader" || entry.id === "bz-review") return !this.isDim(entry);
    return false;
  }
  pushRecent(id) {
    if (!this.recordTimeline) return;
    const list = (this.data.recent || []).filter((r) => r.id !== id);
    list.unshift({ id, at: Date.now() });
    this.data.recent = list.slice(0, 16);
    this.scheduleSave();
  }
  /** 「最近」：按这份副本可见的入口过滤，最多 4 条 */
  recentFor(copyId) {
    const visible = new Map(this.entriesFor(copyId).map((e) => [e.id, e]));
    const out = [];
    for (const r of [...this.data.recent || []].sort((a, b) => b.at - a.at)) {
      const entry = visible.get(r.id);
      if (!entry) continue;
      out.push({ entry, time: this.relativeTime(r.at) });
      if (out.length >= 4) break;
    }
    return out;
  }
  relativeTime(at) {
    const now = Date.now();
    const min = Math.floor(Math.max(0, now - at) / 6e4);
    if (min < 1) return "刚刚";
    if (min < 60) return `${min} 分钟前`;
    const today = /* @__PURE__ */ new Date();
    const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    if (at >= startToday) return `${Math.max(1, Math.floor(min / 60))} 小时前`;
    if (at >= startToday - 864e5) return "昨天";
    const days = Math.floor((startToday - at) / 864e5);
    if (days < 7) return `周${"日一二三四五六"[new Date(at).getDay()]}`;
    if (days < 14) return "上周";
    return `${Math.floor(days / 7)} 周前`;
  }
  /** 时间线（L2 动作级）：先用最近动作流，正文不搬 */
  timelineFor(copyId) {
    const visible = new Map(this.entriesFor(copyId).map((e) => [e.id, e]));
    const cutoff = Date.now() - this.timelineDays * 864e5;
    const out = [];
    for (const r of [...this.data.recent || []].sort((a, b) => b.at - a.at)) {
      if (r.at < cutoff) continue;
      const entry = visible.get(r.id);
      if (!entry) continue;
      const target = targetOf(entry);
      const verb = (target == null ? void 0 : target.kind) === "command" || (target == null ? void 0 : target.kind) === "script" ? "运行" : "打开";
      out.push({
        day: this.timelineDay(r.at),
        time: this.timelineTime(r.at),
        name: entry.name,
        title: verb,
        sub: badgeOfTarget(entry) || entry.desc || "入口",
        color: entry.color || (target ? TARGET_COLOR[target.kind] : void 0)
      });
      if (out.length >= 18) break;
    }
    return out;
  }
  timelineTime(at) {
    const d = new Date(at);
    const now = /* @__PURE__ */ new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (at >= today) return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    if (at >= today - 864e5) return "昨天";
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  timelineDay(at) {
    const d = new Date(at);
    const now = /* @__PURE__ */ new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (at >= today) return "今天";
    if (at >= today - 864e5) return "昨天";
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  resetSplit(copyId) {
    var _a;
    (_a = this.copies.get(copyId)) == null ? void 0 : _a.panel.resetSplit();
  }
  /** 灵动岛等缩略宿主用：今天有动静的入口数 */
  hotCount(copyId) {
    return this.entriesFor(copyId || this.activeId).filter((e) => this.hotOf(e)).length;
  }
  runQuick(kind) {
    var _a;
    if (kind === "settings") {
      (_a = this.activeRuntime()) == null ? void 0 : _a.paper.openSettings("general");
      return;
    }
    if (kind === "search") {
      const ok = this.execCommand("global-search:open");
      if (!ok) new import_obsidian10.Notice("全局搜索没有启用");
      return;
    }
    void this.createQuickNote();
  }
  execCommand(id) {
    var _a;
    try {
      const commands = this.app.commands;
      return ((_a = commands == null ? void 0 : commands.executeCommandById) == null ? void 0 : _a.call(commands, id)) !== false;
    } catch (e) {
      return false;
    }
  }
  async createQuickNote() {
    var _a, _b;
    const folder = ((_b = (_a = this.app.workspace.getActiveFile()) == null ? void 0 : _a.parent) == null ? void 0 : _b.path) || "";
    const base = folder ? `${folder}/未命名` : "未命名";
    let path = `${base}.md`;
    let n = 1;
    while (this.app.vault.getAbstractFileByPath(path)) path = `${base} ${++n}.md`;
    try {
      const file = await this.app.vault.create(path, "");
      await this.app.workspace.getLeaf("tab").openFile(file);
    } catch (e) {
      new import_obsidian10.Notice(`新建笔记失败：${String((e == null ? void 0 : e.message) || e)}`);
    }
  }
  /** 读三个插件的本机状态（读盘失败保持现状，点入口时会 fresh 重查） */
  async refreshCompanions() {
    await Promise.all(COMPANIONS.map(async (spec) => {
      try {
        this.companionStates.set(spec.id, await readCompanionState(this.app, spec));
      } catch (e) {
      }
    }));
    this.renderAll();
  }
  /** 面板每次显示时补一次状态（安装 / 启用后不必重开插件）；4 秒内不重复读盘 */
  refreshCompanionStates() {
    const now = Date.now();
    if (now - this.companionRefreshAt < 4e3) return;
    this.companionRefreshAt = now;
    const added = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    if (added > 0) this.renderAll();
    void this.refreshCompanions();
  }
  /** 点内置入口：没装 → 安装窗；装了没启用 → 先启用；再执行对方命令 */
  async openCompanion(spec) {
    var _a, _b;
    let state;
    try {
      state = await readCompanionState(this.app, spec);
      this.companionStates.set(spec.id, state);
    } catch (e) {
      state = { id: spec.id, dir: "", installed: false, version: "", enabled: false, broken: false };
    }
    if (!isCompanionHealthy(state)) {
      this.hideForLaunch();
      new CompanionInstallModal({
        app: this.app,
        spec,
        broken: state.broken,
        onInstalled: () => this.launchCompanion(spec)
      }).open();
      return;
    }
    const loaded = !!((_b = (_a = this.app.plugins) == null ? void 0 : _a.plugins) == null ? void 0 : _b[spec.id]);
    if (!state.enabled || !loaded) {
      const ok = await enableCompanion(this.app, spec);
      if (!ok) {
        new import_obsidian10.Notice(`${spec.name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用`);
        return;
      }
      void this.refreshCompanions();
    }
    await this.launchCompanion(spec);
  }
  /** 让位 → 等对方命令注册 → 执行 */
  async launchCompanion(spec) {
    this.hideForLaunch();
    const ready = await waitForCommand(this.app, spec.command, COMMAND_WAIT_MS);
    if (!ready) {
      new import_obsidian10.Notice(`${spec.name} 已就绪，但主面板没能自动打开：从它自己的侧边栏图标或命令面板进入`);
      return;
    }
    try {
      const commands = this.app.commands;
      commands.executeCommandById(spec.command);
    } catch (e) {
      new import_obsidian10.Notice(`打开 ${spec.name} 失败：${String((e == null ? void 0 : e.message) || e)}`);
    }
  }
  hideForLaunch() {
    var _a;
    (_a = this.activeRuntime()) == null ? void 0 : _a.host.close();
  }
  /* ---------------- 命令 ---------------- */
  registerCommands() {
    const activeHost = () => {
      var _a;
      return (_a = this.activeRuntime()) == null ? void 0 : _a.host;
    };
    this.addCommand({ id: "open", name: "打开入口面板", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.open();
    } });
    this.addCommand({ id: "place-float", name: "停靠：浮窗", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("float"));
    } });
    this.addCommand({ id: "place-left", name: "停靠：左栏页", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("left"));
    } });
    this.addCommand({ id: "place-right", name: "停靠：右栏页", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("right"));
    } });
    this.addCommand({ id: "place-tab", name: "停靠：标签页", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("tab"));
    } });
    this.addCommand({ id: "place-bottom", name: "停靠：底栏", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("bottom"));
    } });
    this.addCommand({ id: "place-island", name: "停靠：灵动岛", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("island"));
    } });
    this.addCommand({ id: "place-edge-left", name: "停靠：左贴边", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("edge-left"));
    } });
    this.addCommand({ id: "place-edge-right", name: "停靠：右贴边", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("edge-right"));
    } });
    this.addCommand({ id: "place-ribbon", name: "停靠：图标区", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("ribbon"));
    } });
    this.addCommand({ id: "place-statusbar", name: "停靠：状态栏", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("statusbar"));
    } });
    this.addCommand({ id: "place-header", name: "停靠：页眉图标", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.place("header"));
    } });
    this.addCommand({
      id: "duplicate-copy",
      name: "复制当前面板",
      callback: () => this.duplicateCopy(this.activeId)
    });
    this.addCommand({
      id: "new-copy",
      name: "新建空白面板",
      callback: () => {
        const rt = this.createCopy();
        new import_obsidian10.Notice(`已新建「${rt.data.name}」`);
      }
    });
    this.addCommand({
      id: "next-copy",
      name: "切换下一个面板",
      callback: () => {
        var _a;
        const ids = [...this.copies.keys()];
        if (!ids.length) return;
        const i = ids.indexOf(this.activeId);
        const next = ids[(i + 1) % ids.length];
        this.setActiveCopy(next);
        (_a = this.copies.get(next)) == null ? void 0 : _a.host.open();
        new import_obsidian10.Notice(`当前面板：${this.copyName(next)}`);
      }
    });
    this.addCommand({
      id: "add-entry",
      name: "添加内容入口",
      callback: () => {
        var _a;
        return (_a = this.activeRuntime()) == null ? void 0 : _a.paper.openAdd();
      }
    });
    this.addCommand({
      id: "add-file-entry",
      name: "添加文件为入口",
      callback: () => this.pickFileForEntry()
    });
    this.addCommand({
      id: "add-current-note",
      name: "把当前笔记添加为入口",
      callback: () => {
        var _a;
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof import_obsidian10.TFile)) {
          new import_obsidian10.Notice("先打开一篇笔记");
          return;
        }
        (_a = this.activeRuntime()) == null ? void 0 : _a.paper.openAddForPath(file.path);
      }
    });
    this.addCommand({
      id: "rescan-entries",
      name: "重新扫描入口",
      callback: () => {
        const n = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
        void this.refreshCompanions();
        this.renderAll();
        new import_obsidian10.Notice(n > 0 ? `新增 ${n} 个入口` : "没有发现新入口");
      }
    });
  }
  /* ---------------- 数据 ---------------- */
  getData() {
    return this.data;
  }
  /** 默认形态：只决定「下次打开」落在哪，切过去后仍可用顶部横杠改 */
  get defaultForm() {
    const value = this.data.defaultForm;
    return value === "float" || value === "bottom" || value === "last" ? value : "last";
  }
  setDefaultForm(value) {
    this.data.defaultForm = value;
    this.scheduleSave();
    if (value === "float" || value === "bottom") this.placeCopy(this.activeId, value);
  }
  /** 缩略形态：贴边条是否悬停展开；关掉后只能点开 */
  get hoverExpand() {
    return this.data.hoverExpand !== false;
  }
  setHoverExpand(value) {
    this.data.hoverExpand = value;
    this.scheduleSave();
  }
  /** 重启后是否恢复浮窗落点与尺寸 */
  get restoreFloat() {
    return this.data.restoreFloat !== false;
  }
  setRestoreFloat(value) {
    this.data.restoreFloat = value;
    this.scheduleSave();
  }
  /** 是否记录 L2 动作；关掉后时间线不再增长，旧记录保留 */
  get recordTimeline() {
    return this.data.recordTimeline !== false;
  }
  setRecordTimeline(value) {
    this.data.recordTimeline = value;
    this.scheduleSave();
  }
  /** 时间线保留范围（天） */
  get timelineDays() {
    const value = this.data.timelineDays;
    return value === 7 || value === 90 ? value : 30;
  }
  setTimelineDays(value) {
    this.data.timelineDays = value;
    this.scheduleSave();
  }
  clearTimeline() {
    this.data.recent = [];
    this.scheduleSave();
    this.renderAll();
  }
  /** 设置页开关：执行脚本前要不要确认 */
  setConfirmScripts(value) {
    this.data.confirmScripts = value;
    this.scheduleSave();
  }
  normalizeData(raw) {
    const data = raw && typeof raw === "object" ? raw : {};
    const copies = [];
    if (Array.isArray(data.copies)) {
      for (const item of data.copies) {
        if (!item || typeof item.id !== "string" || !item.id) continue;
        copies.push({
          id: item.id,
          name: String(item.name || "面板"),
          kind: typeof item.kind === "string" ? item.kind : "float",
          float: item.float && Number.isFinite(item.float.x) && Number.isFinite(item.float.y) ? { x: item.float.x, y: item.float.y } : null,
          floatSize: item.floatSize && Number.isFinite(item.floatSize.w) && Number.isFinite(item.floatSize.h) ? { w: item.floatSize.w, h: item.floatSize.h } : null,
          hidden: Array.isArray(item.hidden) ? item.hidden.map(String) : []
        });
      }
    }
    if (!copies.length) {
      copies.push({
        id: "main",
        name: "主面板",
        kind: typeof data.kind === "string" ? data.kind : "float",
        float: data.float && Number.isFinite(data.float.x) && Number.isFinite(data.float.y) ? { x: data.float.x, y: data.float.y } : null,
        floatSize: data.floatSize && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h) ? { w: data.floatSize.w, h: data.floatSize.h } : null,
        hidden: Array.isArray(data.hidden) ? data.hidden.map(String) : []
      });
    }
    data.copies = copies;
    data.custom = Array.isArray(data.custom) ? data.custom.filter((e) => e && e.id && e.name && e.target) : [];
    data.recent = Array.isArray(data.recent) ? data.recent.filter((r) => r && typeof r.id === "string" && Number.isFinite(r.at)).slice(0, 16).map((r) => ({ id: r.id, at: r.at })) : [];
    data.confirmScripts = data.confirmScripts !== false;
    data.defaultForm = data.defaultForm === "float" || data.defaultForm === "bottom" || data.defaultForm === "last" ? data.defaultForm : "last";
    data.hoverExpand = data.hoverExpand !== false;
    data.restoreFloat = data.restoreFloat !== false;
    data.recordTimeline = data.recordTimeline !== false;
    data.timelineDays = data.timelineDays === 7 || data.timelineDays === 90 ? data.timelineDays : 30;
    data.active = typeof data.active === "string" && copies.some((c) => c.id === data.active) ? data.active : copies[0].id;
    return data;
  }
  scheduleSave() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.flushData();
    }, 200);
  }
  flushData() {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.copies.size) {
      this.data.copies = [...this.copies.values()].map((rt) => rt.data);
      this.data.active = this.activeId;
    }
    delete this.data.kind;
    delete this.data.float;
    delete this.data.floatSize;
    delete this.data.hidden;
    void this.saveData(this.data).catch((e) => console.error("[bz-home] 保存数据失败", e));
  }
  /* ---------------- 全局桥 ---------------- */
  installBridge() {
    const bridge = {
      version: 1,
      register: (entry) => {
        this.registry.register(entry);
        this.renderAll();
      },
      unregister: (id) => {
        this.registry.unregister(id);
        this.renderAll();
      },
      unregisterOwner: (owner) => {
        this.registry.unregisterByOwner(owner);
        this.renderAll();
      },
      list: () => this.registry.list(),
      open: () => {
        var _a;
        return (_a = this.activeRuntime()) == null ? void 0 : _a.host.open();
      }
    };
    window[BRIDGE_KEY] = bridge;
  }
};
function commandReady(app, id) {
  var _a;
  const commands = (_a = app == null ? void 0 : app.commands) == null ? void 0 : _a.commands;
  return !!commands && Object.prototype.hasOwnProperty.call(commands, id);
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function waitForCommand(app, id, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  do {
    if (commandReady(app, id)) return true;
    await sleep(200);
  } while (Date.now() < deadline);
  return commandReady(app, id);
}
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2tub3duLnRzIiwgInNyYy9yZWdpc3RyeS50cyIsICJzcmMvcGFuZWwudHMiLCAic3JjL2hvc3QvaG9zdC50cyIsICJzcmMvaG9zdC92aWV3LnRzIiwgInNyYy9wYXBlci1vdmVybGF5cy50cyIsICJzcmMvY29tcGFuaW9ucy50cyIsICJzcmMvY29uZmlybS1tb2RhbC50cyIsICJzcmMvdGFyZ2V0cy50cyIsICJzcmMvaW5zdGFsbC1tb2RhbC50cyIsICJzcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgInNyYy9jb3B5LWVudHJpZXMtbW9kYWwudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogYnogaG9tZSDigJQg6YCa55So5YWl5Y+jICsg5Y+v5YGc6Z2g5aSW5aOz44CCXG4gKlxuICog5pys6Lqr5LiN5riy5p+T5Lu75L2V5Z+f55qE5YaF5a6577ya5YWl5Y+j5p2l6Ieq44CM5YaF572u55qE5LiJ5Liq6YWN5aWX5o+S5Lu244CNK1xuICog44CM6Ieq5Yqo5Y+R546w5YW25LuW5o+S5Lu255qEICotb3BlbiDlkb3ku6TjgI0r44CM5omL5Yqo5re75Yqg55qE56yU6K6wL+aWh+S7ti/pk77mjqUv6ISa5pys44CNK1xuICog44CM5YW25LuW5o+S5Lu26YCa6L+HIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIg5Li75Yqo5rOo5YaM44CN44CCXG4gKlxuICog5q+P5Liq44CM5Ymv5pys44CN5piv5LiA5aWX54us56uL55qEIFBhbmVsICsgSG9zdE1hbmFnZXIgKyB2aWV3IHR5cGXvvJpcbiAqIOWkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym+KApuKApu+8jFxuICog5q+P5Lu95Ymv5pys5ZCE6Ieq6ZqQ6JeP5LiN5ZCM55qE5YWl5Y+j44CCXG4gKi9cbmltcG9ydCB7IE5vdGljZSwgUGx1Z2luLCBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIEJSSURHRV9LRVksXG4gIEVudHJ5UmVnaXN0cnksXG4gIHR5cGUgQnpIb21lQnJpZGdlLFxuICB0eXBlIEJ6SG9tZUVudHJ5LFxuICB0eXBlIEVudHJ5VGFyZ2V0LFxuICB0eXBlIEVudHJ5VGFyZ2V0S2luZCxcbn0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBQYW5lbCwgdHlwZSBQYW5lbFJlY2VudCwgdHlwZSBQYW5lbFRpbWVsaW5lSXRlbSwgdHlwZSBRdWlja0tpbmQgfSBmcm9tICcuL3BhbmVsJztcbmltcG9ydCB7IEhvc3RNYW5hZ2VyLCB0eXBlIEhvc3RLaW5kIH0gZnJvbSAnLi9ob3N0L2hvc3QnO1xuaW1wb3J0IHsgSG9tZVZpZXcsIGhvbWVWaWV3VHlwZSB9IGZyb20gJy4vaG9zdC92aWV3JztcbmltcG9ydCB7IFBhcGVyT3ZlcmxheSB9IGZyb20gJy4vcGFwZXItb3ZlcmxheXMnO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OUyxcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25CYWRnZSxcbiAgY29tcGFuaW9uT2YsXG4gIGVuYWJsZUNvbXBhbmlvbixcbiAgaXNDb21wYW5pb25IZWFsdGh5LFxuICByZWFkQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3BlYyxcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcbmltcG9ydCB7IENvbXBhbmlvbkluc3RhbGxNb2RhbCB9IGZyb20gJy4vaW5zdGFsbC1tb2RhbCc7XG5pbXBvcnQgeyBDT01QQU5JT05fT1JERVIgfSBmcm9tICcuL2tub3duJztcbmltcG9ydCB7XG4gIFRBUkdFVF9DT0xPUixcbiAgVEFSR0VUX0lDT04sXG4gIGJhZGdlT2ZUYXJnZXQsXG4gIGlzU2FmZUV4dGVybmFsVXJsLFxuICB0YXJnZXRPZixcbn0gZnJvbSAnLi90YXJnZXRzJztcbmltcG9ydCB7IEZpbGVTdWdnZXN0TW9kYWwgfSBmcm9tICcuL2FkZC1lbnRyeS1tb2RhbCc7XG5pbXBvcnQgeyBDb25maXJtTW9kYWwgfSBmcm9tICcuL2NvbmZpcm0tbW9kYWwnO1xuaW1wb3J0IHsgQ29weUVudHJpZXNNb2RhbCB9IGZyb20gJy4vY29weS1lbnRyaWVzLW1vZGFsJztcblxuZXhwb3J0IGludGVyZmFjZSBDb3B5RGF0YSB7XG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAga2luZD86IHN0cmluZztcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xuICBmbG9hdFNpemU/OiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsO1xuICAvKiog6L+Z5Lu95Ymv5pys5LiN5pi+56S655qE5YWl5Y+jIGlkICovXG4gIGhpZGRlbj86IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFN0b3JlZEVudHJ5IHtcbiAgaWQ6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICBpY29uPzogc3RyaW5nO1xuICBjb2xvcj86IHN0cmluZztcbiAgZGVzYz86IHN0cmluZztcbiAgdGFyZ2V0OiBFbnRyeVRhcmdldDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQbHVnaW5EYXRhIHtcbiAgY29waWVzPzogQ29weURhdGFbXTtcbiAgYWN0aXZlPzogc3RyaW5nO1xuICBjdXN0b20/OiBTdG9yZWRFbnRyeVtdO1xuICBjb25maXJtU2NyaXB0cz86IGJvb2xlYW47XG4gIC8qKiDpu5jorqTlvaLmgIHvvJrmta7nqpcgLyDlupXmoI8gLyDkuIrmrKHvvJvlj6rlvbHlk43kuYvlkI7miZPlvIDnmoTpnaLmnb8gKi9cbiAgZGVmYXVsdEZvcm0/OiAnZmxvYXQnIHwgJ2JvdHRvbScgfCAnbGFzdCc7XG4gIC8qKiDnvKnnlaXlvaLmgIHmmK/lkKbmgqzlgZznn63mmoLlsZXlvIAgKi9cbiAgaG92ZXJFeHBhbmQ/OiBib29sZWFuO1xuICAvKiog6YeN5ZCv5ZCO5piv5ZCm5Zue5Yiw5LiK5qyh55qE6JC954K55LiO5bC65a+4ICovXG4gIHJlc3RvcmVGbG9hdD86IGJvb2xlYW47XG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c5Yiw5pe26Ze057q/ICovXG4gIHJlY29yZFRpbWVsaW5lPzogYm9vbGVhbjtcbiAgLyoqIOaXtumXtOe6v+S/neeVmeiMg+WbtO+8iOWkqe+8iSAqL1xuICB0aW1lbGluZURheXM/OiA3IHwgMzAgfCA5MDtcbiAgLyoqIOacgOi/keaJk+W8gOi/h+eahOWFpeWPo++8mui3qOWJr+acrOOAgeaMieaXtumXtOWAkuW6j++8jOacgOWkmueVmSAxNiDmnaEgKi9cbiAgcmVjZW50PzogQXJyYXk8eyBpZDogc3RyaW5nOyBhdDogbnVtYmVyIH0+O1xuICAvKiog5pen54mI5Y2V6Z2i5p2/5a2X5q6177yM5LuF55So5LqO6L+B56e7ICovXG4gIGtpbmQ/OiBzdHJpbmc7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbiAgaGlkZGVuPzogc3RyaW5nW107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29weVJ1bnRpbWUge1xuICBkYXRhOiBDb3B5RGF0YTtcbiAgcGFuZWw6IFBhbmVsO1xuICBob3N0OiBIb3N0TWFuYWdlcjtcbiAgcGFwZXI6IFBhcGVyT3ZlcmxheTtcbn1cblxuLyoqIOWGhee9ruaPkuS7tuWFpeWPo+etieeahOWRveS7pOazqOWGjOS4iumZkO+8muWImuWQr+eUqOaXtiBjb21tYW5kcyDooajopoHnrYkgb25sb2FkIOi3keWujCAqL1xuY29uc3QgQ09NTUFORF9XQUlUX01TID0gMTIwMDA7XG4vKiog5omL5Yqo5YWl5Y+j5o6S5Zyo5YaF572u5Z+f5LmL5ZCO44CB6Ieq5Yqo5Y+R546w5ZG95Luk5LmL5YmNICovXG5jb25zdCBDVVNUT01fT1JERVIgPSA0MDA7XG4vKiog6L+Z5Lqb5Lmm5paH5Lu25LiN6LWwIE9ic2lkaWFuIOeahOm7mOiupOaJk+W8gOaWueW8j++8jOS6pOe7mSBieiBSZWFkZXIgKi9cbmNvbnN0IFJFQURFUl9FWFRFTlNJT05TID0gbmV3IFNldChbJ2VwdWInLCAnbW9iaScsICdhenczJywgJ2ZiMicsICdjYnonXSk7XG5cbi8qKlxuICogYnogUmVhZGVyIOWcqOi/kOihjOacn+aMguWHuuadpeeahOacgOWwj+aOpeWPo+OAglxuICpcbiAqIGByZWFkZXJBcGlgIOWPquaJv+ivuuWkjeS5oOebuOWFs+iDveWKm++8jOayoeacieW8gOS5pu+8m+i/memHjOeUqOaPkuS7tuWunuS+i+S4iueahFxuICogYHJlcG8uYnlQYXRoYCDkuI4gcHVibGljIOeahCBgb3BlbkJvb2tg44CCYGFkZFBhdGhzVG9TaGVsZmAg5piv5YaF6YOo5pa55rOV77yMXG4gKiDku4XnlKjkuo7miorliJrmi5bov5vlupPjgIHov5jmsqHov5vkuabmnrbnmoTmlrDkuabnmbvorrDkuIDmrKHvvIzmi7/kuI3liLDlsLHmjInmnKrmlLblvZXlpITnkIbjgIJcbiAqL1xuaW50ZXJmYWNlIEJ6UmVhZGVyUGx1Z2luTGlrZSB7XG4gIHJlcG8/OiB7IGJ5UGF0aD86IChwYXRoOiBzdHJpbmcpID0+IHVua25vd24gfTtcbiAgb3BlbkJvb2s/OiAoYm9vazogdW5rbm93bikgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gIGFkZFBhdGhzVG9TaGVsZj86IChwYXRoczogc3RyaW5nW10pID0+IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEJ6SG9tZVBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIHJlZ2lzdHJ5ID0gbmV3IEVudHJ5UmVnaXN0cnkoKTtcbiAgY29waWVzID0gbmV3IE1hcDxzdHJpbmcsIENvcHlSdW50aW1lPigpO1xuICBhY3RpdmVJZCA9ICdtYWluJztcbiAgcHJpdmF0ZSBkYXRhOiBQbHVnaW5EYXRhID0ge307XG4gIHByaXZhdGUgY29tcGFuaW9uU3RhdGVzID0gbmV3IE1hcDxzdHJpbmcsIENvbXBhbmlvblN0YXRlPigpO1xuICBwcml2YXRlIGNvbXBhbmlvblJlZnJlc2hBdCA9IDA7XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY3JpcHRDb25maXJtZWQgPSBmYWxzZTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5kYXRhID0gdGhpcy5ub3JtYWxpemVEYXRhKFxuICAgICAgKChhd2FpdCB0aGlzLmxvYWREYXRhKCkuY2F0Y2goKCkgPT4gbnVsbCkpIGFzIFBsdWdpbkRhdGEgfCBudWxsKSA/PyB7fSxcbiAgICApO1xuXG4gICAgLy8g5LiK5LiA5qyh5ZCv55SoL+eDremHjei9veWPr+iDveeVmeS4i+ayoeaUtuWbnueahOa1ruWxgu+8iOaPkuS7tuiiq+emgeeUqOaXtuinhuWbvui/mOWcqOOAgWRpc3Bvc2Ug5rKh6L2u5Yiw77yJ77yaXG4gICAgLy8g5YWI5oqK6Ieq5bex5a6255qE5q6L55WZIERPTSDmlLblubLlh4DvvIzlkKbliJnkvJrlh7rnjrDkuKTku73pnaLmnb/lj6DlnKjkuIDotbdcbiAgICB0aGlzLnNjcnViU3RhbGVEb20oKTtcblxuICAgIHRoaXMucmVnaXN0ZXJDb21wYW5pb25zKCk7XG4gICAgdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xuICAgIHRoaXMubG9hZEN1c3RvbUVudHJpZXMoKTtcblxuICAgIGZvciAoY29uc3QgY29weSBvZiB0aGlzLmRhdGEuY29waWVzIHx8IFtdKSB0aGlzLmNyZWF0ZVJ1bnRpbWUoY29weSk7XG4gICAgdGhpcy5hY3RpdmVJZCA9IHRoaXMuZGF0YS5hY3RpdmUgJiYgdGhpcy5jb3BpZXMuaGFzKHRoaXMuZGF0YS5hY3RpdmUpXG4gICAgICA/IHRoaXMuZGF0YS5hY3RpdmVcbiAgICAgIDogKHRoaXMuY29waWVzLmtleXMoKS5uZXh0KCkudmFsdWUgfHwgJ21haW4nKTtcblxuICAgIC8vIOW4g+WxgOWwsee7quWQjuWGjeaJq+S4gOasoe+8muWIq+eahOaPkuS7tuWPr+iDveavlOacrOaPkuS7tuaZmiBvbmxvYWTvvIzpgqPml7blkb3ku6Tooajov5jmsqHpk7rmu6FcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG4gICAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yZWdpc3RlckNvbW1hbmRzKCk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKCkgPT4ge1xuICAgICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgcnQuaG9zdC5vbkFjdGl2ZUxlYWZDaGFuZ2UoKTtcbiAgICB9KSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignZmlsZS1tZW51JywgKG1lbnUsIGZpbGUpID0+IHtcbiAgICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHJldHVybjtcbiAgICAgIG1lbnUuYWRkSXRlbSgoaXRlbSkgPT4gaXRlbVxuICAgICAgICAuc2V0VGl0bGUoJ+a3u+WKoOWIsCBieiBob21lJylcbiAgICAgICAgLnNldEljb24oJ2xheW91dC1ncmlkJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCkpKTtcbiAgICB9KSk7XG5cbiAgICB0aGlzLmluc3RhbGxCcmlkZ2UoKTtcblxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIGF3YWl0IHJ0Lmhvc3QucmVzdG9yZSgpO1xuICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICB9XG5cbiAgLyoqIOa4heaOieS4iuS4gOi9ruaPkuS7tuWunuS+i+eVmeWcqCBET00g6YeM55qE5aSW5aOz77yI5rWu5bGC44CB57yp55Wl6Kem5Y+R54mp44CB6JC954K55bGC44CB5Li05pe257G777yJICovXG4gIHByaXZhdGUgc2NydWJTdGFsZURvbSgpOiB2b2lkIHtcbiAgICBjb25zdCBqdW5rID0gW1xuICAgICAgJy5iei1ob21lLWZsb2F0LWxheWVyJywgJy5iei1ob21lLXBvcC1sYXllcicsICcuYnotaG9tZS1ib3R0b20nLCAnLmJ6LWhvbWUtaXNsYW5kJyxcbiAgICAgICcuYnotaG9tZS1lZGdlJywgJy5iei1ob21lLXN0YXR1c2JhcicsICcuYnotaG9tZS1yaWJib24nLCAnLmJ6LWhvbWUtaGVhZGVyLWFjdGlvbicsXG4gICAgICAnLmJ6LWhvbWUtZHJvcC16b25lJywgJy5iei1ob21lLWRyb3AtaGludCcsICcuYnotaG9tZS1kcm9wLXdhc2gnLCAnLmJ6LWhvbWUtbW90aW9uLWdob3N0JyxcbiAgICAgICcuYnotaG9tZS1ob3N0JyxcbiAgICBdO1xuICAgIGZvciAoY29uc3Qgc2VsIG9mIGp1bmspIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoc2VsKS5mb3JFYWNoKChlbCkgPT4gZWwucmVtb3ZlKCkpO1xuICAgIGNvbnN0IGNsYXNzZXMgPSBbJ2J6LWhvbWUtc3BvdCcsICdiei1ob21lLXRhYi1nbG93JywgJ2J6LWhvbWUtdmlldy1jb250ZW50LS10YWInLFxuICAgICAgJ2J6LWhvbWUtdmlldy1jb250ZW50LS1zaWRlJywgJ2J6LWhvbWUtaG9zdC0tZHJhZy1naG9zdCcsICdiei1ob21lLWhvc3QtLWRyYWdnaW5nJyxcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLWJvdHRvbScsICdiei1ob21lLXRyaWdnZXItZW50ZXItLWlzbGFuZCcsXG4gICAgICAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1lZGdlLWxlZnQnLCAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1lZGdlLXJpZ2h0JyxcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLXJpYmJvbicsICdiei1ob21lLXRyaWdnZXItZW50ZXItLXN0YXR1c2JhcicsXG4gICAgICAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1oZWFkZXInXTtcbiAgICBmb3IgKGNvbnN0IGNscyBvZiBjbGFzc2VzKSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKGAuJHtjbHN9YCkuZm9yRWFjaCgoZWwpID0+IGVsLmNsYXNzTGlzdC5yZW1vdmUoY2xzKSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLndvcmtzcGFjZS1sZWFmLWNvbnRlbnRbZGF0YS10eXBlXj1cImJ6LWhvbWUtdmlld1wiXScpLmZvckVhY2goKGVsKSA9PiBlbC5yZW1vdmVBdHRyaWJ1dGUoJ2RhdGEtdHlwZScpKTtcbiAgfVxuXG4gIG9udW5sb2FkKCk6IHZvaWQge1xuICAgIGlmICgod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldKSB7XG4gICAgICBkZWxldGUgKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgcnQuaG9zdC5kaXNwb3NlKCk7XG4gICAgdGhpcy5mbHVzaERhdGEoKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5Ymv5pysIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICB2aWV3VHlwZU9mKGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gaG9tZVZpZXdUeXBlKGNvcHlJZCk7XG4gIH1cblxuICBnZXRDb3B5RGF0YShjb3B5SWQ6IHN0cmluZyk6IENvcHlEYXRhIHtcbiAgICByZXR1cm4gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk/LmRhdGFcbiAgICAgID8/ICh0aGlzLmRhdGEuY29waWVzIHx8IFtdKS5maW5kKChjKSA9PiBjLmlkID09PSBjb3B5SWQpXG4gICAgICA/PyB7IGlkOiBjb3B5SWQsIG5hbWU6ICfkuLvpnaLmnb8nIH07XG4gIH1cblxuICBjb3B5TmFtZShjb3B5SWQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMuZ2V0Q29weURhdGEoY29weUlkKS5uYW1lO1xuICB9XG5cbiAgYWN0aXZlUnVudGltZSgpOiBDb3B5UnVudGltZSB8IG51bGwge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KHRoaXMuYWN0aXZlSWQpO1xuICAgIGlmIChydCkgcmV0dXJuIHJ0O1xuICAgIGNvbnN0IGZpcnN0ID0gdGhpcy5jb3BpZXMudmFsdWVzKCkubmV4dCgpO1xuICAgIHJldHVybiBmaXJzdC5kb25lID8gbnVsbCA6IGZpcnN0LnZhbHVlO1xuICB9XG5cbiAgc2V0QWN0aXZlQ29weShjb3B5SWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5jb3BpZXMuaGFzKGNvcHlJZCkgfHwgdGhpcy5hY3RpdmVJZCA9PT0gY29weUlkKSByZXR1cm47XG4gICAgdGhpcy5hY3RpdmVJZCA9IGNvcHlJZDtcbiAgICB0aGlzLmRhdGEuYWN0aXZlID0gY29weUlkO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICAvKiog6L+Z5Lu95Ymv5pys5a6e6ZmF5pi+56S655qE5YWl5Y+j77ya5YWo5bGA5rOo5YaM6KGo5YeP5Y675pys5Ymv5pys6ZqQ6JeP55qEIGlkICovXG4gIGVudHJpZXNGb3IoY29weUlkOiBzdHJpbmcpOiBCekhvbWVFbnRyeVtdIHtcbiAgICBjb25zdCBoaWRkZW4gPSBuZXcgU2V0KHRoaXMuZ2V0Q29weURhdGEoY29weUlkKS5oaWRkZW4gfHwgW10pO1xuICAgIHJldHVybiB0aGlzLnJlZ2lzdHJ5Lmxpc3QoKS5maWx0ZXIoKGUpID0+ICFoaWRkZW4uaGFzKGUuaWQpKTtcbiAgfVxuXG4gIHBhdGNoQ29weShjb3B5SWQ6IHN0cmluZywgcGF0Y2g6IFBhcnRpYWw8Q29weURhdGE+KTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm47XG4gICAgT2JqZWN0LmFzc2lnbihydC5kYXRhLCBwYXRjaCk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIC8qKiDlj7PmoI/lvaLmgIHkuIvmi4nvvJrnm7TmjqXov4Hnp7vliLDnm67moIflvaLmgIEgKi9cbiAgcGxhY2VDb3B5KGNvcHlJZDogc3RyaW5nLCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk/Lmhvc3QucGxhY2Uoa2luZCk7XG4gIH1cblxuICBzZXRDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZywgaGlkZGVuOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm47XG4gICAgY29uc3Qgc2V0ID0gbmV3IFNldChydC5kYXRhLmhpZGRlbiB8fCBbXSk7XG4gICAgaWYgKGhpZGRlbikgc2V0LmFkZChlbnRyeUlkKTtcbiAgICBlbHNlIHNldC5kZWxldGUoZW50cnlJZCk7XG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbLi4uc2V0XTtcbiAgICBydC5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgaXNDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAodGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCk7XG4gIH1cblxuICByZXNldENvcHlFbnRyaWVzKGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm47XG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbXTtcbiAgICBydC5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgc2V0Q29weU5hbWUoY29weUlkOiBzdHJpbmcsIG5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgY29uc3QgbmV4dCA9IG5hbWUudHJpbSgpO1xuICAgIGlmICghcnQgfHwgIW5leHQpIHJldHVybjtcbiAgICBydC5kYXRhLm5hbWUgPSBuZXh0O1xuICAgIHJ0LnBhbmVsLnNldENvcHlOYW1lKG5leHQpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICAvKiog5aSN5Yi25LiA5Lu977ya5YWl5Y+j5pi+6ZqQ6Lef552A5rqQ5Ymv5pys77yM6JC95Zyo5rWu56qX77yM5L2N572u6ZSZ5byA5LiA54K5ICovXG4gIGR1cGxpY2F0ZUNvcHkoc291cmNlSWQ6IHN0cmluZyk6IENvcHlSdW50aW1lIHwgbnVsbCB7XG4gICAgY29uc3Qgc3JjID0gdGhpcy5jb3BpZXMuZ2V0KHNvdXJjZUlkKTtcbiAgICBpZiAoIXNyYykgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgaWQgPSB0aGlzLm5ld0NvcHlJZCgpO1xuICAgIGxldCBmbG9hdDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XG4gICAgaWYgKHNyYy5kYXRhLmZsb2F0KSBmbG9hdCA9IHsgeDogc3JjLmRhdGEuZmxvYXQueCArIDI4LCB5OiBzcmMuZGF0YS5mbG9hdC55ICsgMjggfTtcbiAgICBlbHNlIGlmIChzcmMuZGF0YS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICAvLyDmupDlia/mnKzku47msqHmi5bov4fvvJrmjInlroPlvZPliY3lsYXkuK3nmoTlrp7pmYXkvY3nva7plJnlvIDvvIzliKvorqnkuKTku73lrozlhajlj6DkvY9cbiAgICAgIGNvbnN0IHJlY3QgPSBzcmMucGFuZWwuZ2V0KCk/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHJlY3QpIGZsb2F0ID0geyB4OiByZWN0LnggKyAyOCwgeTogcmVjdC55ICsgMjggfTtcbiAgICB9XG4gICAgLy8g44CM5Li76Z2i5p2/IOWJr+acrCDlia/mnKzjgI3ov5nnp43lj6Dor43msqHmnInkv6Hmga/ph4/vvJrljrvmjonlsL7pg6jlia/mnKzmoIforrDvvIznlKjnvJblj7fpgJLlop5cbiAgICBjb25zdCBiYXNlID0gc3JjLmRhdGEubmFtZS5yZXBsYWNlKC9cXHMq5Ymv5pysKFxccytcXGQrKT8kLywgJycpIHx8IHNyYy5kYXRhLm5hbWU7XG4gICAgY29uc3QgY29weTogQ29weURhdGEgPSB7XG4gICAgICBpZCxcbiAgICAgIG5hbWU6IHRoaXMudW5pcXVlTmFtZShgJHtiYXNlfSDlia/mnKxgKSxcbiAgICAgIGtpbmQ6ICdmbG9hdCcsXG4gICAgICBmbG9hdCxcbiAgICAgIGZsb2F0U2l6ZTogc3JjLmRhdGEuZmxvYXRTaXplID8geyAuLi5zcmMuZGF0YS5mbG9hdFNpemUgfSA6IG51bGwsXG4gICAgICBoaWRkZW46IFsuLi4oc3JjLmRhdGEuaGlkZGVuIHx8IFtdKV0sXG4gICAgfTtcbiAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHkpO1xuICAgIHRoaXMuYWN0aXZlSWQgPSBpZDtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIHJ0Lmhvc3Quc2hvd0Zsb2F0KCk7XG4gICAgbmV3IE5vdGljZShg5bey5aSN5Yi25Li644CMJHtjb3B5Lm5hbWV944CNYCk7XG4gICAgcmV0dXJuIHJ0O1xuICB9XG5cbiAgLyoqIOaWsOW7uuS4gOS7veepuuWJr+acrO+8mum7mOiupOaYvuekuuWFqOmDqOWFpeWPoyAqL1xuICBjcmVhdGVDb3B5KCk6IENvcHlSdW50aW1lIHtcbiAgICBjb25zdCBjb3B5OiBDb3B5RGF0YSA9IHtcbiAgICAgIGlkOiB0aGlzLm5ld0NvcHlJZCgpLFxuICAgICAgbmFtZTogdGhpcy51bmlxdWVOYW1lKCfpnaLmnb8nKSxcbiAgICAgIGtpbmQ6ICdmbG9hdCcsXG4gICAgICBmbG9hdDogbnVsbCxcbiAgICAgIGZsb2F0U2l6ZTogbnVsbCxcbiAgICAgIGhpZGRlbjogW10sXG4gICAgfTtcbiAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHkpO1xuICAgIHRoaXMuYWN0aXZlSWQgPSBjb3B5LmlkO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgcnQuaG9zdC5zaG93RmxvYXQoKTtcbiAgICByZXR1cm4gcnQ7XG4gIH1cblxuICAvKiog5YWI6JC96L+bIGRhdGEuY29waWVz77yM5YaN5bu6IHJ1bnRpbWXvvJpIb3N0TWFuYWdlciDmnoTpgKDml7bopoHku47mlbDmja7ph4zmjqXkvY/kvY3nva7lkozlsLrlr7ggKi9cbiAgcHJpdmF0ZSBjcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XG4gICAgdGhpcy5kYXRhLmNvcGllcyA9IFsuLi4odGhpcy5kYXRhLmNvcGllcyB8fCBbXSksIGNvcHldO1xuICAgIHJldHVybiB0aGlzLmNyZWF0ZVJ1bnRpbWUoY29weSk7XG4gIH1cblxuICBkZWxldGVDb3B5KGNvcHlJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMuY29waWVzLnNpemUgPD0gMSkge1xuICAgICAgbmV3IE5vdGljZSgn6Iez5bCR55WZ5LiA5Liq6Z2i5p2/77yM5LiN6IO95Yig6Zmk5pyA5ZCO5LiA5LiqJyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuIGZhbHNlO1xuICAgIHJ0Lmhvc3QuZGVzdHJveSgpO1xuICAgIHRoaXMuY29waWVzLmRlbGV0ZShjb3B5SWQpO1xuICAgIHRoaXMuZGF0YS5jb3BpZXMgPSAodGhpcy5kYXRhLmNvcGllcyB8fCBbXSkuZmlsdGVyKChjKSA9PiBjLmlkICE9PSBjb3B5SWQpO1xuICAgIGlmICh0aGlzLmFjdGl2ZUlkID09PSBjb3B5SWQpIHRoaXMuYWN0aXZlSWQgPSB0aGlzLmNvcGllcy5rZXlzKCkubmV4dCgpLnZhbHVlIHx8ICdtYWluJztcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIG5ldyBOb3RpY2UoYOW3suWIoOmZpOOAjCR7cnQuZGF0YS5uYW1lfeOAjWApO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBuZXdDb3B5SWQoKTogc3RyaW5nIHtcbiAgICBsZXQgaWQgPSBgY29weS0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfWA7XG4gICAgbGV0IG4gPSAyO1xuICAgIHdoaWxlICh0aGlzLmNvcGllcy5oYXMoaWQpKSBpZCA9IGBjb3B5LSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9LSR7bisrfWA7XG4gICAgcmV0dXJuIGlkO1xuICB9XG5cbiAgcHJpdmF0ZSB1bmlxdWVOYW1lKGJhc2U6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgY29uc3QgbmFtZXMgPSBuZXcgU2V0KFsuLi50aGlzLmNvcGllcy52YWx1ZXMoKV0ubWFwKChyKSA9PiByLmRhdGEubmFtZSkpO1xuICAgIGlmICghbmFtZXMuaGFzKGJhc2UpKSByZXR1cm4gYmFzZTtcbiAgICBsZXQgbiA9IDI7XG4gICAgd2hpbGUgKG5hbWVzLmhhcyhgJHtiYXNlfSAke259YCkpIG4gKz0gMTtcbiAgICByZXR1cm4gYCR7YmFzZX0gJHtufWA7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZVJ1bnRpbWUoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XG4gICAgY29uc3QgcGFwZXIgPSBuZXcgUGFwZXJPdmVybGF5KHRoaXMuYXBwLCB0aGlzLCBjb3B5LmlkKTtcbiAgICBjb25zdCBwYW5lbCA9IG5ldyBQYW5lbCh7XG4gICAgICBlbnRyaWVzOiAoKSA9PiB0aGlzLmVudHJpZXNGb3IoY29weS5pZCksXG4gICAgICBydW46IChlbnRyeSkgPT4gdGhpcy5ydW5FbnRyeShlbnRyeSwgY29weS5pZCksXG4gICAgICBiYWRnZTogKGVudHJ5KSA9PiB0aGlzLmJhZGdlT2YoZW50cnkpLFxuICAgICAgZGltOiAoZW50cnkpID0+IHRoaXMuaXNEaW0oZW50cnkpLFxuICAgICAgaG90OiAoZW50cnkpID0+IHRoaXMuaG90T2YoZW50cnkpLFxuICAgICAgZHVwbGljYXRlOiAoKSA9PiB0aGlzLmR1cGxpY2F0ZUNvcHkoY29weS5pZCksXG4gICAgICBjbG9zZTogKCkgPT4gdGhpcy5jb3BpZXMuZ2V0KGNvcHkuaWQpPy5ob3N0LmNsb3NlKCksXG4gICAgICBhZGQ6ICgpID0+IHBhcGVyLm9wZW5BZGQoKSxcbiAgICAgIHNldHRpbmdzOiAoKSA9PiBwYXBlci5vcGVuU2V0dGluZ3MoJ2dlbmVyYWwnKSxcbiAgICAgIHJlY2VudDogKCkgPT4gdGhpcy5yZWNlbnRGb3IoY29weS5pZCksXG4gICAgICB0aW1lbGluZTogKCkgPT4gdGhpcy50aW1lbGluZUZvcihjb3B5LmlkKSxcbiAgICAgIGRlc3Ryb3k6ICgpID0+IHBhcGVyLmRpc3Bvc2UoKSxcbiAgICAgIHF1aWNrOiAoa2luZCkgPT4gdGhpcy5ydW5RdWljayhraW5kKSxcbiAgICAgIGNvcHlOYW1lOiBjb3B5Lm5hbWUsXG4gICAgICBwbGFjZTogKGtpbmQpID0+IHRoaXMucGxhY2VDb3B5KGNvcHkuaWQsIGtpbmQgYXMgSG9zdEtpbmQpLFxuICAgIH0pO1xuICAgIGNvbnN0IGhvc3QgPSBuZXcgSG9zdE1hbmFnZXIodGhpcywgcGFuZWwsIGNvcHkuaWQpO1xuICAgIGNvbnN0IHJ0OiBDb3B5UnVudGltZSA9IHsgZGF0YTogY29weSwgcGFuZWwsIGhvc3QsIHBhcGVyIH07XG4gICAgdGhpcy5jb3BpZXMuc2V0KGNvcHkuaWQsIHJ0KTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhcbiAgICAgIHRoaXMudmlld1R5cGVPZihjb3B5LmlkKSxcbiAgICAgIChsZWFmKSA9PiBuZXcgSG9tZVZpZXcobGVhZiwgaG9zdCwgdGhpcy52aWV3VHlwZU9mKGNvcHkuaWQpLCAoKSA9PiB0aGlzLmNvcHlOYW1lKGNvcHkuaWQpKSxcbiAgICApO1xuICAgIHJldHVybiBydDtcbiAgfVxuXG4gIHJlbmRlckFsbCgpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5omn6KGMIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBhc3luYyBydW5FbnRyeShlbnRyeTogQnpIb21lRW50cnksIGNvcHlJZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zZXRBY3RpdmVDb3B5KGNvcHlJZCk7XG4gICAgdGhpcy5wdXNoUmVjZW50KGVudHJ5LmlkKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIGlmIChlbnRyeS5ydW4pIHtcbiAgICAgIGF3YWl0IGVudHJ5LnJ1bigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB0YXJnZXQgPSB0YXJnZXRPZihlbnRyeSk7XG4gICAgaWYgKCF0YXJnZXQpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3msqHmnInphY3nva7miafooYznm67moIdgKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIGlmICghdGFyZ2V0LmNvbW1hbmQpIHtcbiAgICAgICAgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjee8uuWwkeWRveS7pGApO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcbiAgICAgICAgICBjb21tYW5kczogeyBleGVjdXRlQ29tbWFuZEJ5SWQ6IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH07XG4gICAgICAgIH0pLmNvbW1hbmRzO1xuICAgICAgICBjb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQodGFyZ2V0LmNvbW1hbmQpO1xuICAgICAgfSBjYXRjaCAoZSkge1xuICAgICAgICBuZXcgTm90aWNlKGDmiafooYzjgIwke2VudHJ5Lm5hbWV944CN5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdsaW5rJykge1xuICAgICAgYXdhaXQgdGhpcy5vcGVuRXh0ZXJuYWwodGFyZ2V0LnVybCB8fCAnJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ3NjcmlwdCcpIHtcbiAgICAgIGF3YWl0IHRoaXMucnVuU2NyaXB0KGVudHJ5LCB0YXJnZXQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLm9wZW5WYXVsdFRhcmdldChlbnRyeSwgdGFyZ2V0KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblZhdWx0VGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSwgdGFyZ2V0OiBFbnRyeVRhcmdldCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHBhdGggPSB0YXJnZXQucGF0aCB8fCAnJztcbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaJvuS4jeWIsOaWh+S7tu+8miR7cGF0aCB8fCAn77yI56m66Lev5b6E77yJJ31gKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKFJFQURFUl9FWFRFTlNJT05TLmhhcyhmaWxlLmV4dGVuc2lvbi50b0xvd2VyQ2FzZSgpKSkge1xuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5vcGVuQm9va1dpdGhSZWFkZXIocGF0aCk7XG4gICAgICBpZiAocmVzdWx0ID09PSAnb3BlbmVkJykgcmV0dXJuO1xuICAgICAgaWYgKHJlc3VsdCA9PT0gJ25vLXJlYWRlcicpIHtcbiAgICAgICAgbmV3IE5vdGljZShg5omT5byA44CMJHtmaWxlLm5hbWV944CN6ZyA6KaB5a6J6KOF5bm25ZCv55SoIGJ6IFJlYWRlcmApO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAocmVzdWx0ID09PSAnbm90LWluZGV4ZWQnKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoYGJ6IFJlYWRlciDov5jmsqHmlLblvZXjgIwke2ZpbGUubmFtZX3jgI3vvIzor7flhYjlnKggUmVhZGVyIOS5puaetuS4reWvvOWFpWApO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICAvKiDkuabnsbvmlofku7blj6rkuqTnu5kgUmVhZGVy77ya5aSx6LSl5pe25LiN5YaN6K6pIE9ic2lkaWFuIOWOu+W8gOS6jOi/m+WItu+8jOmBv+WFjeaJk+W8gOS4gOWghuS5seeggSAqL1xuICAgICAgbmV3IE5vdGljZShgYnogUmVhZGVyIOaJk+W8gOOAjCR7ZmlsZS5uYW1lfeOAjeWksei0pe+8jOivt+WIsCBSZWFkZXIg6YeM6YeN6K+V5oiW5qOA5p+l5paH5Lu2YCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xuICAgICAgYXdhaXQgbGVhZi5vcGVuRmlsZShmaWxlKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBmYWxsYmFjayA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcbiAgICAgICAgb3BlbldpdGhEZWZhdWx0QXBwPzogKHBhdGg6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gICAgICB9KS5vcGVuV2l0aERlZmF1bHRBcHA7XG4gICAgICBpZiAodHlwZW9mIGZhbGxiYWNrID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgYXdhaXQgZmFsbGJhY2suY2FsbCh0aGlzLmFwcCwgcGF0aCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAvKiDokL3liLDkuIvpnaLnu5/kuIDmj5DnpLogKi9cbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgbmV3IE5vdGljZShg5omT5byA44CMJHtlbnRyeS5uYW1lfeOAjeWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICB9XG4gIH1cblxuICAvKipcbiAgICog5oqK5Lmm5Lqk57uZIGJ6IFJlYWRlcu+8muWFiOafpeS5puaetu+8jOafpeS4jeWIsOWwseeZu+iusOS4gOasoeWGjeafpeOAglxuICAgKiDov5Tlm57lhbfkvZPljp/lm6DvvIzorqnosIPnlKjmlrnlhrPlrprmmK/mj5DnpLrlronoo4XjgIHmj5DnpLrlr7zlhaXvvIzov5jmmK/otbDmma7pgJrmiZPlvIDjgIJcbiAgICovXG4gIHByaXZhdGUgYXN5bmMgb3BlbkJvb2tXaXRoUmVhZGVyKFxuICAgIHBhdGg6IHN0cmluZyxcbiAgKTogUHJvbWlzZTwnb3BlbmVkJyB8ICduby1yZWFkZXInIHwgJ25vdC1pbmRleGVkJyB8ICdmYWlsZWQnPiB7XG4gICAgY29uc3QgcGx1Z2lucyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcbiAgICAgIHBsdWdpbnM/OiB7IHBsdWdpbnM/OiBSZWNvcmQ8c3RyaW5nLCBCelJlYWRlclBsdWdpbkxpa2UgfCB1bmRlZmluZWQ+IH07XG4gICAgfSkucGx1Z2lucz8ucGx1Z2lucztcbiAgICBjb25zdCByZWFkZXIgPSBwbHVnaW5zPy5bJ2J6LXJlYWRlciddO1xuICAgIGlmICghcmVhZGVyKSByZXR1cm4gJ25vLXJlYWRlcic7XG4gICAgdHJ5IHtcbiAgICAgIGxldCBib29rID0gcmVhZGVyLnJlcG8/LmJ5UGF0aD8uKHBhdGgpO1xuICAgICAgaWYgKCFib29rICYmIHR5cGVvZiByZWFkZXIuYWRkUGF0aHNUb1NoZWxmID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIGF3YWl0IHJlYWRlci5hZGRQYXRoc1RvU2hlbGYoW3BhdGhdKTtcbiAgICAgICAgYm9vayA9IHJlYWRlci5yZXBvPy5ieVBhdGg/LihwYXRoKTtcbiAgICAgIH1cbiAgICAgIGlmICghYm9vayB8fCB0eXBlb2YgcmVhZGVyLm9wZW5Cb29rICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gJ25vdC1pbmRleGVkJztcbiAgICAgIGF3YWl0IHJlYWRlci5vcGVuQm9vayhib29rKTtcbiAgICAgIHJldHVybiAnb3BlbmVkJztcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLndhcm4oJ1tiei1ob21lXSBieiBSZWFkZXIg5omT5byA5aSx6LSl77yaJywgcGF0aCwgZSk7XG4gICAgICByZXR1cm4gJ2ZhaWxlZCc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuRXh0ZXJuYWwocmF3OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB1cmwgPSByYXcudHJpbSgpO1xuICAgIGlmICghaXNTYWZlRXh0ZXJuYWxVcmwodXJsKSkge1xuICAgICAgbmV3IE5vdGljZSgn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0byDpk77mjqUnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgcmVxID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgcmVxdWlyZT86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0pLnJlcXVpcmU7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGVsZWN0cm9uID0gcmVxPy4oJ2VsZWN0cm9uJykgYXMgeyBzaGVsbD86IHsgb3BlbkV4dGVybmFsPzogKHU6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9IH0gfCB1bmRlZmluZWQ7XG4gICAgICBpZiAoZWxlY3Ryb24/LnNoZWxsPy5vcGVuRXh0ZXJuYWwpIHtcbiAgICAgICAgYXdhaXQgZWxlY3Ryb24uc2hlbGwub3BlbkV4dGVybmFsKHVybCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOahjOmdouerr+aLv+S4jeWIsCBlbGVjdHJvbiDlsLHpgIDlm54gd2luZG93Lm9wZW4gKi9cbiAgICB9XG4gICAgd2luZG93Lm9wZW4odXJsLCAnX2JsYW5rJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJ1blNjcmlwdChlbnRyeTogQnpIb21lRW50cnksIHRhcmdldDogRW50cnlUYXJnZXQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBwYXRoID0gdGFyZ2V0LnBhdGggfHwgJyc7XG4gICAgaWYgKCFwYXRoLnRvTG93ZXJDYXNlKCkuZW5kc1dpdGgoJy5qcycpKSB7XG4gICAgICBuZXcgTm90aWNlKCfohJrmnKzlhaXlj6Plj6rmiafooYwgLmpzIOaWh+S7ticpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaJvuS4jeWIsOiEmuacrO+8miR7cGF0aH1gKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMuZGF0YS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2UgJiYgIXRoaXMuc2NyaXB0Q29uZmlybWVkKSB7XG4gICAgICBjb25zdCBvayA9IGF3YWl0IHRoaXMuY29uZmlybVNjcmlwdChlbnRyeS5uYW1lLCBwYXRoKTtcbiAgICAgIGlmICghb2spIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgcmVxID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgcmVxdWlyZT86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0pLnJlcXVpcmU7XG4gICAgaWYgKHR5cGVvZiByZXEgIT09ICdmdW5jdGlvbicpIHtcbiAgICAgIG5ldyBOb3RpY2UoJ+W9k+WJjeeOr+Wig+S4jeaUr+aMgeaJp+ihjOiEmuacrO+8iOmcgOimgeahjOmdouerr++8iScpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3Qgc291cmNlID0gYXdhaXQgdGhpcy5hcHAudmF1bHQucmVhZChmaWxlKTtcbiAgICAgIGNvbnN0IHJ1bm5lciA9IG5ldyBGdW5jdGlvbihcbiAgICAgICAgJ2FwcCcsXG4gICAgICAgICdlbnRyeScsXG4gICAgICAgICdyZXF1aXJlJyxcbiAgICAgICAgYFwidXNlIHN0cmljdFwiO1xcbnJldHVybiAoYXN5bmMgKCkgPT4ge1xcbiR7c291cmNlfVxcbn0pKCk7YCxcbiAgICAgICk7XG4gICAgICBhd2FpdCBydW5uZXIuY2FsbCh0aGlzLCB0aGlzLmFwcCwgZW50cnksIHJlcSk7XG4gICAgICBuZXcgTm90aWNlKGDohJrmnKzlt7LmiafooYzvvJoke2VudHJ5Lm5hbWV9YCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOiEmuacrOaJp+ihjOWksei0pScsIGUpO1xuICAgICAgbmV3IE5vdGljZShg6ISa5pys5omn6KGM5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY29uZmlybVNjcmlwdChuYW1lOiBzdHJpbmcsIHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICAgIGNvbnN0IGZpbmlzaCA9IChvazogYm9vbGVhbikgPT4ge1xuICAgICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgcmVzb2x2ZShvayk7XG4gICAgICB9O1xuICAgICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xuICAgICAgICB0aXRsZTogJ+aJp+ihjOW6k+WGheiEmuacrCcsXG4gICAgICAgIGJvZHk6IGDjgIwke25hbWV944CN5Lya5omn6KGMICR7cGF0aH0g6YeM55qEIEphdmFTY3JpcHTjgILohJrmnKzog73or7vlhpnmnKzmnLrmlofku7bjgIHosIPnlKggT2JzaWRpYW4gQVBJ77yMYFxuICAgICAgICAgICsgJ+WPqui/kOihjOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgICAgIGN0YTogJ+aJp+ihjCcsXG4gICAgICAgIG9uQ29uZmlybTogKCkgPT4gZmluaXNoKHRydWUpLFxuICAgICAgICBvbkNhbmNlbDogKCkgPT4gZmluaXNoKGZhbHNlKSxcbiAgICAgIH0pLm9wZW4oKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5omL5Yqo5YaF5a655YWl5Y+jIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBhZGRFbnRyeUZyb21Gb3JtKGZvcm06IHtcbiAgICBuYW1lOiBzdHJpbmc7XG4gICAga2luZDogRW50cnlUYXJnZXRLaW5kO1xuICAgIHBhdGg/OiBzdHJpbmc7XG4gICAgdXJsPzogc3RyaW5nO1xuICAgIGljb24/OiBzdHJpbmc7XG4gICAgY29sb3I/OiBzdHJpbmc7XG4gICAgZGVzYz86IHN0cmluZztcbiAgfSk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IG5hbWUgPSBmb3JtLm5hbWUudHJpbSgpO1xuICAgIGlmICghbmFtZSkge1xuICAgICAgbmV3IE5vdGljZSgn57uZ5YWl5Y+j6LW35Liq5ZCN5a2XJyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGxldCB0YXJnZXQ6IEVudHJ5VGFyZ2V0O1xuICAgIGlmIChmb3JtLmtpbmQgPT09ICdjb21tYW5kJykge1xuICAgICAgY29uc3QgY29tbWFuZCA9IChmb3JtLnBhdGggfHwgJycpLnRyaW0oKTtcbiAgICAgIGlmICghY29tbWFuZCkge1xuICAgICAgICBuZXcgTm90aWNlKCflkb3ku6TlhaXlj6PpnIDopoHlkb3ku6QgaWQnKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgdGFyZ2V0ID0geyBraW5kOiAnY29tbWFuZCcsIGNvbW1hbmQgfTtcbiAgICB9IGVsc2UgaWYgKGZvcm0ua2luZCA9PT0gJ2xpbmsnKSB7XG4gICAgICBjb25zdCB1cmwgPSAoZm9ybS51cmwgfHwgJycpLnRyaW0oKTtcbiAgICAgIGlmICghaXNTYWZlRXh0ZXJuYWxVcmwodXJsKSkge1xuICAgICAgICBuZXcgTm90aWNlKCfpk77mjqXlj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyk7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIHRhcmdldCA9IHsga2luZDogJ2xpbmsnLCB1cmwgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgcGF0aCA9IChmb3JtLnBhdGggfHwgJycpLnRyaW0oKTtcbiAgICAgIGlmICghcGF0aCkge1xuICAgICAgICBuZXcgTm90aWNlKCflhYjpgInkuIDkuKrlupPlhoXmlofku7YnKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgaWYgKGZvcm0ua2luZCA9PT0gJ3NjcmlwdCcgJiYgIXBhdGgudG9Mb3dlckNhc2UoKS5lbmRzV2l0aCgnLmpzJykpIHtcbiAgICAgICAgbmV3IE5vdGljZSgn6ISa5pys5YWl5Y+j5Y+q5o6l5Y+XIC5qcyDmlofku7YnKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgdGFyZ2V0ID0geyBraW5kOiBmb3JtLmtpbmQsIHBhdGggfTtcbiAgICB9XG4gICAgY29uc3Qgc3RvcmVkOiBTdG9yZWRFbnRyeSA9IHtcbiAgICAgIGlkOiBgdXNlci0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDYpfWAsXG4gICAgICBuYW1lLFxuICAgICAgaWNvbjogZm9ybS5pY29uIHx8IFRBUkdFVF9JQ09OW2Zvcm0ua2luZF0sXG4gICAgICBjb2xvcjogZm9ybS5jb2xvciB8fCBUQVJHRVRfQ09MT1JbZm9ybS5raW5kXSxcbiAgICAgIGRlc2M6IGZvcm0uZGVzYyB8fCAodGFyZ2V0LmtpbmQgPT09ICdsaW5rJyA/IHRhcmdldC51cmwgOiB0YXJnZXQucGF0aCkgfHwgJycsXG4gICAgICB0YXJnZXQsXG4gICAgfTtcbiAgICB0aGlzLmRhdGEuY3VzdG9tID0gWy4uLih0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKSwgc3RvcmVkXTtcbiAgICB0aGlzLnJlZ2lzdGVyU3RvcmVkRW50cnkoc3RvcmVkLCAodGhpcy5kYXRhLmN1c3RvbS5sZW5ndGggLSAxKSk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIG5ldyBOb3RpY2UoYOW3sua3u+WKoOWFpeWPo+OAjCR7bmFtZX3jgI1gKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHJlbW92ZUN1c3RvbUVudHJ5KGVudHJ5SWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZGF0YS5jdXN0b20gPSAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuZmlsdGVyKChlKSA9PiBlLmlkICE9PSBlbnRyeUlkKTtcbiAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoZW50cnlJZCk7XG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xuICAgICAgaWYgKChydC5kYXRhLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCkpIHtcbiAgICAgICAgcnQuZGF0YS5oaWRkZW4gPSAocnQuZGF0YS5oaWRkZW4gfHwgW10pLmZpbHRlcigoaWQpID0+IGlkICE9PSBlbnRyeUlkKTtcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICB9XG5cbiAgaXNDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLnNvbWUoKGUpID0+IGUuaWQgPT09IGVudHJ5SWQpO1xuICB9XG5cbiAgZ2V0Q3VzdG9tRW50cmllcygpOiBTdG9yZWRFbnRyeVtdIHtcbiAgICByZXR1cm4gWy4uLih0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKV07XG4gIH1cblxuICBwcml2YXRlIGxvYWRDdXN0b21FbnRyaWVzKCk6IHZvaWQge1xuICAgIGxldCBtaWdyYXRlZCA9IGZhbHNlO1xuICAgICh0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKS5mb3JFYWNoKChlbnRyeSwgaW5kZXgpID0+IHtcbiAgICAgIC8qIOaXqeacn+a3u+WKoOWxgui/mOS4jeefpemBkyBFUFVCIOivpeeUqOe7v+S5puWbvuagh++8muW3sue7j+iQveebmOeahOWFpeWPo+WcqOWKoOi9veaXtuihpeS4gOasoe+8jFxuICAgICAgICAg55So5oi35LiN55So5Yig5o6J6YeN5Yqg44CC5Y+q5pS544CM6L+Y5piv5paH5Lu26buY6K6k6ImyL+m7mOiupOWbvuagh+OAjeeahOiusOW9le+8jOS4jeimhuebluiHquWumuS5ieOAgiAqL1xuICAgICAgY29uc3QgcGF0aCA9IGVudHJ5LnRhcmdldD8ucGF0aCB8fCAnJztcbiAgICAgIGlmIChcbiAgICAgICAgZW50cnkudGFyZ2V0Py5raW5kID09PSAnZmlsZSdcbiAgICAgICAgJiYgL1xcLmVwdWIkL2kudGVzdChwYXRoKVxuICAgICAgICAmJiAoIWVudHJ5LmNvbG9yIHx8IGVudHJ5LmNvbG9yLnRvTG93ZXJDYXNlKCkgPT09IFRBUkdFVF9DT0xPUi5maWxlLnRvTG93ZXJDYXNlKCkpXG4gICAgICApIHtcbiAgICAgICAgZW50cnkuY29sb3IgPSAnIzJGOUU1Ric7XG4gICAgICAgIGlmICghZW50cnkuaWNvbiB8fCBlbnRyeS5pY29uID09PSBUQVJHRVRfSUNPTi5maWxlKSBlbnRyeS5pY29uID0gJ2Jvb2snO1xuICAgICAgICBtaWdyYXRlZCA9IHRydWU7XG4gICAgICB9XG4gICAgICB0aGlzLnJlZ2lzdGVyU3RvcmVkRW50cnkoZW50cnksIGluZGV4KTtcbiAgICB9KTtcbiAgICBpZiAobWlncmF0ZWQpIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyU3RvcmVkRW50cnkoZW50cnk6IFN0b3JlZEVudHJ5LCBpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RyeS5yZWdpc3Rlcih7XG4gICAgICBpZDogZW50cnkuaWQsXG4gICAgICBuYW1lOiBlbnRyeS5uYW1lLFxuICAgICAgaWNvbjogZW50cnkuaWNvbiB8fCBUQVJHRVRfSUNPTltlbnRyeS50YXJnZXQua2luZF0sXG4gICAgICBjb2xvcjogZW50cnkuY29sb3IgfHwgVEFSR0VUX0NPTE9SW2VudHJ5LnRhcmdldC5raW5kXSxcbiAgICAgIGRlc2M6IGVudHJ5LmRlc2MsXG4gICAgICB0YXJnZXQ6IGVudHJ5LnRhcmdldCxcbiAgICAgIG93bmVyOiAndXNlcicsXG4gICAgICBvcmRlcjogQ1VTVE9NX09SREVSICsgaW5kZXgsXG4gICAgfSk7XG4gIH1cblxuICAvKiog6K6+572u6aG144CM5re75Yqg5YWl5Y+j44CN77ya5YWI6YCJ5paH5Lu277yM5YaN6JC96L+b57q45oSf5re75Yqg5bGCICovXG4gIHBpY2tGaWxlRm9yRW50cnkoX29uQWRkZWQ/OiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgbmV3IEZpbGVTdWdnZXN0TW9kYWwodGhpcy5hcHAsIChmaWxlKSA9PiB7XG4gICAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlbkFkZEZvclBhdGgoZmlsZS5wYXRoKTtcbiAgICB9KS5vcGVuKCk7XG4gIH1cblxuICBvcGVuQ29weUVudHJpZXMoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuY29waWVzLmhhcyhjb3B5SWQpKSByZXR1cm47XG4gICAgbmV3IENvcHlFbnRyaWVzTW9kYWwodGhpcy5hcHAsIHRoaXMsIGNvcHlJZCkub3BlbigpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhoXnva7kuInkuKrphY3lpZfmj5Lku7YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIC8qKiDkuInmnaHlhoXnva7lhaXlj6PvvJrlkI3lrZcgLyDlm77moIcgLyDlkb3ku6Tlm7rlrprvvIznirbmgIHlvILmraXooaXkuIrvvIjlhYjmuLLmn5PvvIzor7vlrozlho3ngbDvvIkgKi9cbiAgcHJpdmF0ZSByZWdpc3RlckNvbXBhbmlvbnMoKTogdm9pZCB7XG4gICAgQ09NUEFOSU9OUy5mb3JFYWNoKChzcGVjKSA9PiB7XG4gICAgICB0aGlzLnJlZ2lzdHJ5LnJlZ2lzdGVyKHtcbiAgICAgICAgaWQ6IHNwZWMuaWQsXG4gICAgICAgIG5hbWU6IHNwZWMuZW50cnlOYW1lLFxuICAgICAgICBpY29uOiBzcGVjLmljb24sXG4gICAgICAgIGNvbG9yOiBDT01QQU5JT05fQ09MT1Jbc3BlYy5pZF0sXG4gICAgICAgIGRlc2M6IHNwZWMuZGVzYyxcbiAgICAgICAgb3duZXI6ICdjb21wYW5pb24nLFxuICAgICAgICBvcmRlcjogQ09NUEFOSU9OX09SREVSW3NwZWMuaWRdID8/IDkwMCxcbiAgICAgICAgcnVuOiAoKSA9PiB2b2lkIHRoaXMub3BlbkNvbXBhbmlvbihzcGVjKSxcbiAgICAgIH0pO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIOihjOWwvueBsOWtl++8muWGhee9ruaPkuS7tueci+WuieijheeKtuaAge+8m+WGheWuueWFpeWPo+S8mOWFiOeUqOiHquWumuS5ieivtOaYju+8jOayoeWGmeaJjeagh+exu+WeiyAqL1xuICBwcml2YXRlIGJhZGdlT2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgICBjb25zdCBzcGVjID0gY29tcGFuaW9uT2YoZW50cnkuaWQpO1xuICAgIGlmIChzcGVjKSByZXR1cm4gY29tcGFuaW9uQmFkZ2UodGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKSwgc3BlYyk7XG4gICAgY29uc3QgZGVzYyA9IChlbnRyeS5kZXNjIHx8ICcnKS50cmltKCk7XG4gICAgaWYgKGRlc2MpIHJldHVybiBkZXNjO1xuICAgIHJldHVybiBiYWRnZU9mVGFyZ2V0KGVudHJ5KTtcbiAgfVxuXG4gIC8qKiDlj6rmnInjgIzmsqHoo4Xlpb3jgI3miY3ngbDvvIjoo4XkuobkvYbnpoHnlKjnnYDkuI3ngbDvvIzkuI4gYnog6aaW6aG15ZCM5Yik5o2u77yJICovXG4gIHByaXZhdGUgaXNEaW0oZW50cnk6IEJ6SG9tZUVudHJ5KTogYm9vbGVhbiB7XG4gICAgaWYgKCFjb21wYW5pb25PZihlbnRyeS5pZCkpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCk7XG4gICAgcmV0dXJuICEhc3RhdGUgJiYgIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSk7XG4gIH1cblxuICAvKiog5b2p54K55Y+j5b6E77ya5LuK5aSp5pyJ5Yqo6Z2Z55qE5YWl5Y+j5omN6JC96Imy77yI6K+75LmmL+WkjeS5oOacieWPr+e7p+e7reeahOWGheWuue+8jOaXpeiusOacrOWwseaYr+S7iuWkqe+8iSAqL1xuICBwcml2YXRlIGhvdE9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xuICAgIGlmIChlbnRyeS5pZCA9PT0gJ2J6LWRpYXJ5LW9wZW4nKSByZXR1cm4gdHJ1ZTtcbiAgICBpZiAoZW50cnkuaWQgPT09ICdiei1yZWFkZXInIHx8IGVudHJ5LmlkID09PSAnYnotcmV2aWV3JykgcmV0dXJuICF0aGlzLmlzRGltKGVudHJ5KTtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cblxuICBwcml2YXRlIHB1c2hSZWNlbnQoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5yZWNvcmRUaW1lbGluZSkgcmV0dXJuO1xuICAgIGNvbnN0IGxpc3QgPSAodGhpcy5kYXRhLnJlY2VudCB8fCBbXSkuZmlsdGVyKChyKSA9PiByLmlkICE9PSBpZCk7XG4gICAgbGlzdC51bnNoaWZ0KHsgaWQsIGF0OiBEYXRlLm5vdygpIH0pO1xuICAgIHRoaXMuZGF0YS5yZWNlbnQgPSBsaXN0LnNsaWNlKDAsIDE2KTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOOAjOacgOi/keOAje+8muaMiei/meS7veWJr+acrOWPr+ingeeahOWFpeWPo+i/h+a7pO+8jOacgOWkmiA0IOadoSAqL1xuICBwcml2YXRlIHJlY2VudEZvcihjb3B5SWQ6IHN0cmluZyk6IFBhbmVsUmVjZW50W10ge1xuICAgIGNvbnN0IHZpc2libGUgPSBuZXcgTWFwKHRoaXMuZW50cmllc0Zvcihjb3B5SWQpLm1hcCgoZSkgPT4gW2UuaWQsIGVdKSk7XG4gICAgY29uc3Qgb3V0OiBQYW5lbFJlY2VudFtdID0gW107XG4gICAgZm9yIChjb25zdCByIG9mIFsuLi4odGhpcy5kYXRhLnJlY2VudCB8fCBbXSldLnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0KSkge1xuICAgICAgY29uc3QgZW50cnkgPSB2aXNpYmxlLmdldChyLmlkKTtcbiAgICAgIGlmICghZW50cnkpIGNvbnRpbnVlO1xuICAgICAgb3V0LnB1c2goeyBlbnRyeSwgdGltZTogdGhpcy5yZWxhdGl2ZVRpbWUoci5hdCkgfSk7XG4gICAgICBpZiAob3V0Lmxlbmd0aCA+PSA0KSBicmVhaztcbiAgICB9XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIHByaXZhdGUgcmVsYXRpdmVUaW1lKGF0OiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IERhdGUubm93KCk7XG4gICAgY29uc3QgbWluID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCBub3cgLSBhdCkgLyA2MDAwMCk7XG4gICAgaWYgKG1pbiA8IDEpIHJldHVybiAn5Yia5YiaJztcbiAgICBpZiAobWluIDwgNjApIHJldHVybiBgJHttaW59IOWIhumSn+WJjWA7XG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xuICAgIGNvbnN0IHN0YXJ0VG9kYXkgPSBuZXcgRGF0ZSh0b2RheS5nZXRGdWxsWWVhcigpLCB0b2RheS5nZXRNb250aCgpLCB0b2RheS5nZXREYXRlKCkpLmdldFRpbWUoKTtcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSkgcmV0dXJuIGAke01hdGgubWF4KDEsIE1hdGguZmxvb3IobWluIC8gNjApKX0g5bCP5pe25YmNYDtcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSAtIDg2NDAwMDAwKSByZXR1cm4gJ+aYqOWkqSc7XG4gICAgY29uc3QgZGF5cyA9IE1hdGguZmxvb3IoKHN0YXJ0VG9kYXkgLSBhdCkgLyA4NjQwMDAwMCk7XG4gICAgaWYgKGRheXMgPCA3KSByZXR1cm4gYOWRqCR7J+aXpeS4gOS6jOS4ieWbm+S6lOWFrSdbbmV3IERhdGUoYXQpLmdldERheSgpXX1gO1xuICAgIGlmIChkYXlzIDwgMTQpIHJldHVybiAn5LiK5ZGoJztcbiAgICByZXR1cm4gYCR7TWF0aC5mbG9vcihkYXlzIC8gNyl9IOWRqOWJjWA7XG4gIH1cblxuICAvKiog5pe26Ze057q/77yITDIg5Yqo5L2c57qn77yJ77ya5YWI55So5pyA6L+R5Yqo5L2c5rWB77yM5q2j5paH5LiN5pCsICovXG4gIHByaXZhdGUgdGltZWxpbmVGb3IoY29weUlkOiBzdHJpbmcpOiBQYW5lbFRpbWVsaW5lSXRlbVtdIHtcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xuICAgIGNvbnN0IGN1dG9mZiA9IERhdGUubm93KCkgLSB0aGlzLnRpbWVsaW5lRGF5cyAqIDg2NDAwMDAwO1xuICAgIGNvbnN0IG91dDogUGFuZWxUaW1lbGluZUl0ZW1bXSA9IFtdO1xuICAgIGZvciAoY29uc3QgciBvZiBbLi4uKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pXS5zb3J0KChhLCBiKSA9PiBiLmF0IC0gYS5hdCkpIHtcbiAgICAgIGlmIChyLmF0IDwgY3V0b2ZmKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGVudHJ5ID0gdmlzaWJsZS5nZXQoci5pZCk7XG4gICAgICBpZiAoIWVudHJ5KSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRhcmdldCA9IHRhcmdldE9mKGVudHJ5KTtcbiAgICAgIGNvbnN0IHZlcmIgPSB0YXJnZXQ/LmtpbmQgPT09ICdjb21tYW5kJyB8fCB0YXJnZXQ/LmtpbmQgPT09ICdzY3JpcHQnID8gJ+i/kOihjCcgOiAn5omT5byAJztcbiAgICAgIG91dC5wdXNoKHtcbiAgICAgICAgZGF5OiB0aGlzLnRpbWVsaW5lRGF5KHIuYXQpLFxuICAgICAgICB0aW1lOiB0aGlzLnRpbWVsaW5lVGltZShyLmF0KSxcbiAgICAgICAgbmFtZTogZW50cnkubmFtZSxcbiAgICAgICAgdGl0bGU6IHZlcmIsXG4gICAgICAgIHN1YjogYmFkZ2VPZlRhcmdldChlbnRyeSkgfHwgZW50cnkuZGVzYyB8fCAn5YWl5Y+jJyxcbiAgICAgICAgY29sb3I6IGVudHJ5LmNvbG9yIHx8ICh0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkKSxcbiAgICAgIH0pO1xuICAgICAgaWYgKG91dC5sZW5ndGggPj0gMTgpIGJyZWFrO1xuICAgIH1cbiAgICByZXR1cm4gb3V0O1xuICB9XG5cbiAgcHJpdmF0ZSB0aW1lbGluZVRpbWUoYXQ6IG51bWJlcik6IHN0cmluZyB7XG4gICAgY29uc3QgZCA9IG5ldyBEYXRlKGF0KTtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIGNvbnN0IHRvZGF5ID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpKS5nZXRUaW1lKCk7XG4gICAgaWYgKGF0ID49IHRvZGF5KSByZXR1cm4gYCR7U3RyaW5nKGQuZ2V0SG91cnMoKSkucGFkU3RhcnQoMiwgJzAnKX06JHtTdHJpbmcoZC5nZXRNaW51dGVzKCkpLnBhZFN0YXJ0KDIsICcwJyl9YDtcbiAgICBpZiAoYXQgPj0gdG9kYXkgLSA4NjQwMDAwMCkgcmV0dXJuICfmmKjlpKknO1xuICAgIHJldHVybiBgJHtkLmdldE1vbnRoKCkgKyAxfeaciCR7ZC5nZXREYXRlKCl95pelYDtcbiAgfVxuXG4gIHByaXZhdGUgdGltZWxpbmVEYXkoYXQ6IG51bWJlcik6IHN0cmluZyB7XG4gICAgY29uc3QgZCA9IG5ldyBEYXRlKGF0KTtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIGNvbnN0IHRvZGF5ID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpKS5nZXRUaW1lKCk7XG4gICAgaWYgKGF0ID49IHRvZGF5KSByZXR1cm4gJ+S7iuWkqSc7XG4gICAgaWYgKGF0ID49IHRvZGF5IC0gODY0MDAwMDApIHJldHVybiAn5pio5aSpJztcbiAgICByZXR1cm4gYCR7ZC5nZXRNb250aCgpICsgMX3mnIgke2QuZ2V0RGF0ZSgpfeaXpWA7XG4gIH1cblxuICByZXNldFNwbGl0KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk/LnBhbmVsLnJlc2V0U3BsaXQoKTtcbiAgfVxuXG4gIC8qKiDngbXliqjlspvnrYnnvKnnlaXlrr/kuLvnlKjvvJrku4rlpKnmnInliqjpnZnnmoTlhaXlj6PmlbAgKi9cbiAgaG90Q291bnQoY29weUlkPzogc3RyaW5nKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzRm9yKGNvcHlJZCB8fCB0aGlzLmFjdGl2ZUlkKS5maWx0ZXIoKGUpID0+IHRoaXMuaG90T2YoZSkpLmxlbmd0aDtcbiAgfVxuXG4gIHByaXZhdGUgcnVuUXVpY2soa2luZDogUXVpY2tLaW5kKTogdm9pZCB7XG4gICAgaWYgKGtpbmQgPT09ICdzZXR0aW5ncycpIHtcbiAgICAgIHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuU2V0dGluZ3MoJ2dlbmVyYWwnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGtpbmQgPT09ICdzZWFyY2gnKSB7XG4gICAgICBjb25zdCBvayA9IHRoaXMuZXhlY0NvbW1hbmQoJ2dsb2JhbC1zZWFyY2g6b3BlbicpO1xuICAgICAgaWYgKCFvaykgbmV3IE5vdGljZSgn5YWo5bGA5pCc57Si5rKh5pyJ5ZCv55SoJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHZvaWQgdGhpcy5jcmVhdGVRdWlja05vdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZXhlY0NvbW1hbmQoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcbiAgICAgICAgY29tbWFuZHM/OiB7IGV4ZWN1dGVDb21tYW5kQnlJZD86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH07XG4gICAgICB9KS5jb21tYW5kcztcbiAgICAgIHJldHVybiBjb21tYW5kcz8uZXhlY3V0ZUNvbW1hbmRCeUlkPy4oaWQpICE9PSBmYWxzZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGNyZWF0ZVF1aWNrTm90ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBmb2xkZXIgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpPy5wYXJlbnQ/LnBhdGggfHwgJyc7XG4gICAgY29uc3QgYmFzZSA9IGZvbGRlciA/IGAke2ZvbGRlcn0v5pyq5ZG95ZCNYCA6ICfmnKrlkb3lkI0nO1xuICAgIGxldCBwYXRoID0gYCR7YmFzZX0ubWRgO1xuICAgIGxldCBuID0gMTtcbiAgICB3aGlsZSAodGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpKSBwYXRoID0gYCR7YmFzZX0gJHsrK259Lm1kYDtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZmlsZSA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LmNyZWF0ZShwYXRoLCAnJyk7XG4gICAgICBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykub3BlbkZpbGUoZmlsZSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgbmV3IE5vdGljZShg5paw5bu656yU6K6w5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgIH1cbiAgfVxuXG4gIC8qKiDor7vkuInkuKrmj5Lku7bnmoTmnKzmnLrnirbmgIHvvIjor7vnm5jlpLHotKXkv53mjIHnjrDnirbvvIzngrnlhaXlj6Pml7bkvJogZnJlc2gg6YeN5p+l77yJICovXG4gIHByaXZhdGUgYXN5bmMgcmVmcmVzaENvbXBhbmlvbnMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoQ09NUEFOSU9OUy5tYXAoYXN5bmMgKHNwZWMpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIHRoaXMuY29tcGFuaW9uU3RhdGVzLnNldChzcGVjLmlkLCBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvKiDljZXkuKrlpLHotKXkuI3ov57ntK/lj6blpJbkuKTkuKogKi9cbiAgICAgIH1cbiAgICB9KSk7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgfVxuXG4gIC8qKiDpnaLmnb/mr4/mrKHmmL7npLrml7booaXkuIDmrKHnirbmgIHvvIjlronoo4UgLyDlkK/nlKjlkI7kuI3lv4Xph43lvIDmj5Lku7bvvInvvJs0IOenkuWGheS4jemHjeWkjeivu+ebmCAqL1xuICByZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk6IHZvaWQge1xuICAgIGNvbnN0IG5vdyA9IERhdGUubm93KCk7XG4gICAgaWYgKG5vdyAtIHRoaXMuY29tcGFuaW9uUmVmcmVzaEF0IDwgNDAwMCkgcmV0dXJuO1xuICAgIHRoaXMuY29tcGFuaW9uUmVmcmVzaEF0ID0gbm93O1xuICAgIC8vIOmhuuW4puihpeaJq+WFpeWPo++8mueUqOaIt+WPr+iDveWcqOmdouadv+WFs+edgOeahOaXtuWAmeWQr+eUqOS6huWIq+eahOaPkuS7tlxuICAgIGNvbnN0IGFkZGVkID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xuICAgIGlmIChhZGRlZCA+IDApIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICAvKiog54K55YaF572u5YWl5Y+j77ya5rKh6KOFIOKGkiDlronoo4XnqpfvvJvoo4XkuobmsqHlkK/nlKgg4oaSIOWFiOWQr+eUqO+8m+WGjeaJp+ihjOWvueaWueWRveS7pCAqL1xuICBwcml2YXRlIGFzeW5jIG9wZW5Db21wYW5pb24oc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGxldCBzdGF0ZTogQ29tcGFuaW9uU3RhdGU7XG4gICAgdHJ5IHtcbiAgICAgIHN0YXRlID0gYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKHRoaXMuYXBwLCBzcGVjKTtcbiAgICAgIHRoaXMuY29tcGFuaW9uU3RhdGVzLnNldChzcGVjLmlkLCBzdGF0ZSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICBzdGF0ZSA9IHsgaWQ6IHNwZWMuaWQsIGRpcjogJycsIGluc3RhbGxlZDogZmFsc2UsIHZlcnNpb246ICcnLCBlbmFibGVkOiBmYWxzZSwgYnJva2VuOiBmYWxzZSB9O1xuICAgIH1cbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHtcbiAgICAgIHRoaXMuaGlkZUZvckxhdW5jaCgpO1xuICAgICAgbmV3IENvbXBhbmlvbkluc3RhbGxNb2RhbCh7XG4gICAgICAgIGFwcDogdGhpcy5hcHAsXG4gICAgICAgIHNwZWMsXG4gICAgICAgIGJyb2tlbjogc3RhdGUuYnJva2VuLFxuICAgICAgICBvbkluc3RhbGxlZDogKCkgPT4gdGhpcy5sYXVuY2hDb21wYW5pb24oc3BlYyksXG4gICAgICB9KS5vcGVuKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIC8vIOOAjOW8gOWFs+WGmeedgOW8gOOAgeWunuS+i+WFtuWunuayoeWKoOi9veOAjeS5n+imgei1sOS4gOmBjeWQr+eUqO+8iOecn+acuuWunua1i+S8mueisOWIsO+8iVxuICAgIGNvbnN0IGxvYWRlZCA9ICEhKHRoaXMuYXBwIGFzIHVua25vd24gYXMgeyBwbHVnaW5zPzogeyBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfSB9KVxuICAgICAgLnBsdWdpbnM/LnBsdWdpbnM/LltzcGVjLmlkXTtcbiAgICBpZiAoIXN0YXRlLmVuYWJsZWQgfHwgIWxvYWRlZCkge1xuICAgICAgY29uc3Qgb2sgPSBhd2FpdCBlbmFibGVDb21wYW5pb24odGhpcy5hcHAsIHNwZWMpO1xuICAgICAgaWYgKCFvaykge1xuICAgICAgICBuZXcgTm90aWNlKGAke3NwZWMubmFtZX0g5bey5a6J6KOF77yM5L2G5rKh6IO96Ieq5Yqo5ZCv55So77ya5Yiw44CM6K6+572uIOKGkiDnrKzkuInmlrnmj5Lku7bjgI3ph4zlkK/nlKhgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpO1xuICB9XG5cbiAgLyoqIOiuqeS9jSDihpIg562J5a+55pa55ZG95Luk5rOo5YaMIOKGkiDmiafooYwgKi9cbiAgcHJpdmF0ZSBhc3luYyBsYXVuY2hDb21wYW5pb24oc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuaGlkZUZvckxhdW5jaCgpO1xuICAgIGNvbnN0IHJlYWR5ID0gYXdhaXQgd2FpdEZvckNvbW1hbmQodGhpcy5hcHAsIHNwZWMuY29tbWFuZCwgQ09NTUFORF9XQUlUX01TKTtcbiAgICBpZiAoIXJlYWR5KSB7XG4gICAgICBuZXcgTm90aWNlKGAke3NwZWMubmFtZX0g5bey5bCx57uq77yM5L2G5Li76Z2i5p2/5rKh6IO96Ieq5Yqo5omT5byA77ya5LuO5a6D6Ieq5bex55qE5L6n6L655qCP5Zu+5qCH5oiW5ZG95Luk6Z2i5p2/6L+b5YWlYCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9IH0pLmNvbW1hbmRzO1xuICAgICAgY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKHNwZWMuY29tbWFuZCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgbmV3IE5vdGljZShg5omT5byAICR7c3BlYy5uYW1lfSDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoaWRlRm9yTGF1bmNoKCk6IHZvaWQge1xuICAgIHRoaXMuYWN0aXZlUnVudGltZSgpPy5ob3N0LmNsb3NlKCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWRveS7pCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSByZWdpc3RlckNvbW1hbmRzKCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZUhvc3QgPSAoKSA9PiB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdDtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAn5omT5byA5YWl5Y+j6Z2i5p2/JywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ub3BlbigpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtZmxvYXQnLCBuYW1lOiAn5YGc6Z2g77ya5rWu56qXJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnZmxvYXQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWxlZnQnLCBuYW1lOiAn5YGc6Z2g77ya5bem5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgncmlnaHQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXRhYicsIG5hbWU6ICflgZzpnaDvvJrmoIfnrb7pobUnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCd0YWInKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWJvdHRvbScsIG5hbWU6ICflgZzpnaDvvJrlupXmoI8nLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdib3R0b20nKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWlzbGFuZCcsIG5hbWU6ICflgZzpnaDvvJrngbXliqjlspsnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdpc2xhbmQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWVkZ2UtbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6botLTovrknLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdlZGdlLWxlZnQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWVkZ2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z6LS06L65JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnZWRnZS1yaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmliYm9uJywgbmFtZTogJ+WBnOmdoO+8muWbvuagh+WMuicsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3JpYmJvbicpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2Utc3RhdHVzYmFyJywgbmFtZTogJ+WBnOmdoO+8mueKtuaAgeagjycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3N0YXR1c2JhcicpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtaGVhZGVyJywgbmFtZTogJ+WBnOmdoO+8mumhteecieWbvuaghycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2hlYWRlcicpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ2R1cGxpY2F0ZS1jb3B5JyxcbiAgICAgIG5hbWU6ICflpI3liLblvZPliY3pnaLmnb8nLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weSh0aGlzLmFjdGl2ZUlkKSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICduZXctY29weScsXG4gICAgICBuYW1lOiAn5paw5bu656m655m96Z2i5p2/JyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVDb3B5KCk7XG4gICAgICAgIG5ldyBOb3RpY2UoYOW3suaWsOW7uuOAjCR7cnQuZGF0YS5uYW1lfeOAjWApO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICduZXh0LWNvcHknLFxuICAgICAgbmFtZTogJ+WIh+aNouS4i+S4gOS4qumdouadvycsXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xuICAgICAgICBjb25zdCBpZHMgPSBbLi4udGhpcy5jb3BpZXMua2V5cygpXTtcbiAgICAgICAgaWYgKCFpZHMubGVuZ3RoKSByZXR1cm47XG4gICAgICAgIGNvbnN0IGkgPSBpZHMuaW5kZXhPZih0aGlzLmFjdGl2ZUlkKTtcbiAgICAgICAgY29uc3QgbmV4dCA9IGlkc1soaSArIDEpICUgaWRzLmxlbmd0aF07XG4gICAgICAgIHRoaXMuc2V0QWN0aXZlQ29weShuZXh0KTtcbiAgICAgICAgdGhpcy5jb3BpZXMuZ2V0KG5leHQpPy5ob3N0Lm9wZW4oKTtcbiAgICAgICAgbmV3IE5vdGljZShg5b2T5YmN6Z2i5p2/77yaJHt0aGlzLmNvcHlOYW1lKG5leHQpfWApO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdhZGQtZW50cnknLFxuICAgICAgbmFtZTogJ+a3u+WKoOWGheWuueWFpeWPoycsXG4gICAgICBjYWxsYmFjazogKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGQoKSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdhZGQtZmlsZS1lbnRyeScsXG4gICAgICBuYW1lOiAn5re75Yqg5paH5Lu25Li65YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB0aGlzLnBpY2tGaWxlRm9yRW50cnkoKSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdhZGQtY3VycmVudC1ub3RlJyxcbiAgICAgIG5hbWU6ICfmiorlvZPliY3nrJTorrDmt7vliqDkuLrlhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk7XG4gICAgICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcbiAgICAgICAgICBuZXcgTm90aWNlKCflhYjmiZPlvIDkuIDnr4fnrJTorrAnKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ3Jlc2Nhbi1lbnRyaWVzJyxcbiAgICAgIG5hbWU6ICfph43mlrDmiavmj4/lhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgbiA9IHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICAgICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gICAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgICAgIG5ldyBOb3RpY2UobiA+IDAgPyBg5paw5aKeICR7bn0g5Liq5YWl5Y+jYCA6ICfmsqHmnInlj5HnjrDmlrDlhaXlj6MnKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOaVsOaNriAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgZ2V0RGF0YSgpOiBQbHVnaW5EYXRhIHtcbiAgICByZXR1cm4gdGhpcy5kYXRhO1xuICB9XG5cbiAgLyoqIOm7mOiupOW9ouaAge+8muWPquWGs+WumuOAjOS4i+asoeaJk+W8gOOAjeiQveWcqOWTqu+8jOWIh+i/h+WOu+WQjuS7jeWPr+eUqOmhtumDqOaoquadoOaUuSAqL1xuICBnZXQgZGVmYXVsdEZvcm0oKTogJ2Zsb2F0JyB8ICdib3R0b20nIHwgJ2xhc3QnIHtcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZGF0YS5kZWZhdWx0Rm9ybTtcbiAgICByZXR1cm4gdmFsdWUgPT09ICdmbG9hdCcgfHwgdmFsdWUgPT09ICdib3R0b20nIHx8IHZhbHVlID09PSAnbGFzdCcgPyB2YWx1ZSA6ICdsYXN0JztcbiAgfVxuXG4gIHNldERlZmF1bHRGb3JtKHZhbHVlOiAnZmxvYXQnIHwgJ2JvdHRvbScgfCAnbGFzdCcpOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEuZGVmYXVsdEZvcm0gPSB2YWx1ZTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIGlmICh2YWx1ZSA9PT0gJ2Zsb2F0JyB8fCB2YWx1ZSA9PT0gJ2JvdHRvbScpIHRoaXMucGxhY2VDb3B5KHRoaXMuYWN0aXZlSWQsIHZhbHVlKTtcbiAgfVxuXG4gIC8qKiDnvKnnlaXlvaLmgIHvvJrotLTovrnmnaHmmK/lkKbmgqzlgZzlsZXlvIDvvJvlhbPmjonlkI7lj6rog73ngrnlvIAgKi9cbiAgZ2V0IGhvdmVyRXhwYW5kKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmRhdGEuaG92ZXJFeHBhbmQgIT09IGZhbHNlO1xuICB9XG5cbiAgc2V0SG92ZXJFeHBhbmQodmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEuaG92ZXJFeHBhbmQgPSB2YWx1ZTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOmHjeWQr+WQjuaYr+WQpuaBouWkjea1rueql+iQveeCueS4juWwuuWvuCAqL1xuICBnZXQgcmVzdG9yZUZsb2F0KCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmRhdGEucmVzdG9yZUZsb2F0ICE9PSBmYWxzZTtcbiAgfVxuXG4gIHNldFJlc3RvcmVGbG9hdCh2YWx1ZTogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuZGF0YS5yZXN0b3JlRmxvYXQgPSB2YWx1ZTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOaYr+WQpuiusOW9lSBMMiDliqjkvZzvvJvlhbPmjonlkI7ml7bpl7Tnur/kuI3lho3lop7plb/vvIzml6forrDlvZXkv53nlZkgKi9cbiAgZ2V0IHJlY29yZFRpbWVsaW5lKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmRhdGEucmVjb3JkVGltZWxpbmUgIT09IGZhbHNlO1xuICB9XG5cbiAgc2V0UmVjb3JkVGltZWxpbmUodmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEucmVjb3JkVGltZWxpbmUgPSB2YWx1ZTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOaXtumXtOe6v+S/neeVmeiMg+WbtO+8iOWkqe+8iSAqL1xuICBnZXQgdGltZWxpbmVEYXlzKCk6IDcgfCAzMCB8IDkwIHtcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZGF0YS50aW1lbGluZURheXM7XG4gICAgcmV0dXJuIHZhbHVlID09PSA3IHx8IHZhbHVlID09PSA5MCA/IHZhbHVlIDogMzA7XG4gIH1cblxuICBzZXRUaW1lbGluZURheXModmFsdWU6IDcgfCAzMCB8IDkwKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhLnRpbWVsaW5lRGF5cyA9IHZhbHVlO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICBjbGVhclRpbWVsaW5lKCk6IHZvaWQge1xuICAgIHRoaXMuZGF0YS5yZWNlbnQgPSBbXTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gIH1cblxuICAvKiog6K6+572u6aG15byA5YWz77ya5omn6KGM6ISa5pys5YmN6KaB5LiN6KaB56Gu6K6kICovXG4gIHNldENvbmZpcm1TY3JpcHRzKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhLmNvbmZpcm1TY3JpcHRzID0gdmFsdWU7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbm9ybWFsaXplRGF0YShyYXc6IFBsdWdpbkRhdGEpOiBQbHVnaW5EYXRhIHtcbiAgICBjb25zdCBkYXRhOiBQbHVnaW5EYXRhID0gKHJhdyAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JykgPyByYXcgOiB7fTtcbiAgICBjb25zdCBjb3BpZXM6IENvcHlEYXRhW10gPSBbXTtcbiAgICBpZiAoQXJyYXkuaXNBcnJheShkYXRhLmNvcGllcykpIHtcbiAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBkYXRhLmNvcGllcykge1xuICAgICAgICBpZiAoIWl0ZW0gfHwgdHlwZW9mIGl0ZW0uaWQgIT09ICdzdHJpbmcnIHx8ICFpdGVtLmlkKSBjb250aW51ZTtcbiAgICAgICAgY29waWVzLnB1c2goe1xuICAgICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICAgIG5hbWU6IFN0cmluZyhpdGVtLm5hbWUgfHwgJ+mdouadvycpLFxuICAgICAgICAgIGtpbmQ6IHR5cGVvZiBpdGVtLmtpbmQgPT09ICdzdHJpbmcnID8gaXRlbS5raW5kIDogJ2Zsb2F0JyxcbiAgICAgICAgICBmbG9hdDogaXRlbS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC55KVxuICAgICAgICAgICAgPyB7IHg6IGl0ZW0uZmxvYXQueCwgeTogaXRlbS5mbG9hdC55IH1cbiAgICAgICAgICAgIDogbnVsbCxcbiAgICAgICAgICBmbG9hdFNpemU6IGl0ZW0uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdFNpemUuaClcbiAgICAgICAgICAgID8geyB3OiBpdGVtLmZsb2F0U2l6ZS53LCBoOiBpdGVtLmZsb2F0U2l6ZS5oIH1cbiAgICAgICAgICAgIDogbnVsbCxcbiAgICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoaXRlbS5oaWRkZW4pID8gaXRlbS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfVxuICAgIGlmICghY29waWVzLmxlbmd0aCkge1xuICAgICAgY29waWVzLnB1c2goe1xuICAgICAgICBpZDogJ21haW4nLFxuICAgICAgICBuYW1lOiAn5Li76Z2i5p2/JyxcbiAgICAgICAga2luZDogdHlwZW9mIGRhdGEua2luZCA9PT0gJ3N0cmluZycgPyBkYXRhLmtpbmQgOiAnZmxvYXQnLFxuICAgICAgICBmbG9hdDogZGF0YS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KVxuICAgICAgICAgID8geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9XG4gICAgICAgICAgOiBudWxsLFxuICAgICAgICBmbG9hdFNpemU6IGRhdGEuZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcbiAgICAgICAgICA/IHsgdzogZGF0YS5mbG9hdFNpemUudywgaDogZGF0YS5mbG9hdFNpemUuaCB9XG4gICAgICAgICAgOiBudWxsLFxuICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoZGF0YS5oaWRkZW4pID8gZGF0YS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBkYXRhLmNvcGllcyA9IGNvcGllcztcbiAgICBkYXRhLmN1c3RvbSA9IEFycmF5LmlzQXJyYXkoZGF0YS5jdXN0b20pID8gZGF0YS5jdXN0b20uZmlsdGVyKChlKSA9PiBlICYmIGUuaWQgJiYgZS5uYW1lICYmIGUudGFyZ2V0KSA6IFtdO1xuICAgIGRhdGEucmVjZW50ID0gQXJyYXkuaXNBcnJheShkYXRhLnJlY2VudClcbiAgICAgID8gZGF0YS5yZWNlbnRcbiAgICAgICAgLmZpbHRlcigocikgPT4gciAmJiB0eXBlb2Ygci5pZCA9PT0gJ3N0cmluZycgJiYgTnVtYmVyLmlzRmluaXRlKHIuYXQpKVxuICAgICAgICAuc2xpY2UoMCwgMTYpXG4gICAgICAgIC5tYXAoKHIpID0+ICh7IGlkOiByLmlkLCBhdDogci5hdCB9KSlcbiAgICAgIDogW107XG4gICAgZGF0YS5jb25maXJtU2NyaXB0cyA9IGRhdGEuY29uZmlybVNjcmlwdHMgIT09IGZhbHNlO1xuICAgIGRhdGEuZGVmYXVsdEZvcm0gPSBkYXRhLmRlZmF1bHRGb3JtID09PSAnZmxvYXQnIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdib3R0b20nIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdsYXN0J1xuICAgICAgPyBkYXRhLmRlZmF1bHRGb3JtXG4gICAgICA6ICdsYXN0JztcbiAgICBkYXRhLmhvdmVyRXhwYW5kID0gZGF0YS5ob3ZlckV4cGFuZCAhPT0gZmFsc2U7XG4gICAgZGF0YS5yZXN0b3JlRmxvYXQgPSBkYXRhLnJlc3RvcmVGbG9hdCAhPT0gZmFsc2U7XG4gICAgZGF0YS5yZWNvcmRUaW1lbGluZSA9IGRhdGEucmVjb3JkVGltZWxpbmUgIT09IGZhbHNlO1xuICAgIGRhdGEudGltZWxpbmVEYXlzID0gZGF0YS50aW1lbGluZURheXMgPT09IDcgfHwgZGF0YS50aW1lbGluZURheXMgPT09IDkwID8gZGF0YS50aW1lbGluZURheXMgOiAzMDtcbiAgICBkYXRhLmFjdGl2ZSA9IHR5cGVvZiBkYXRhLmFjdGl2ZSA9PT0gJ3N0cmluZycgJiYgY29waWVzLnNvbWUoKGMpID0+IGMuaWQgPT09IGRhdGEuYWN0aXZlKVxuICAgICAgPyBkYXRhLmFjdGl2ZVxuICAgICAgOiBjb3BpZXNbMF0uaWQ7XG4gICAgcmV0dXJuIGRhdGE7XG4gIH1cblxuICBwcml2YXRlIHNjaGVkdWxlU2F2ZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgICAgdGhpcy5mbHVzaERhdGEoKTtcbiAgICB9LCAyMDApO1xuICB9XG5cbiAgcHJpdmF0ZSBmbHVzaERhdGEoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcbiAgICB9XG4gICAgaWYgKHRoaXMuY29waWVzLnNpemUpIHtcbiAgICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocnQpID0+IHJ0LmRhdGEpO1xuICAgICAgdGhpcy5kYXRhLmFjdGl2ZSA9IHRoaXMuYWN0aXZlSWQ7XG4gICAgfVxuICAgIGRlbGV0ZSB0aGlzLmRhdGEua2luZDtcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0O1xuICAgIGRlbGV0ZSB0aGlzLmRhdGEuZmxvYXRTaXplO1xuICAgIGRlbGV0ZSB0aGlzLmRhdGEuaGlkZGVuO1xuICAgIHZvaWQgdGhpcy5zYXZlRGF0YSh0aGlzLmRhdGEpLmNhdGNoKChlKSA9PiBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g5L+d5a2Y5pWw5o2u5aSx6LSlJywgZSkpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhajlsYDmoaUgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEJyaWRnZSgpOiB2b2lkIHtcbiAgICBjb25zdCBicmlkZ2U6IEJ6SG9tZUJyaWRnZSA9IHtcbiAgICAgIHZlcnNpb246IDEsXG4gICAgICByZWdpc3RlcjogKGVudHJ5OiBCekhvbWVFbnRyeSkgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnJlZ2lzdGVyKGVudHJ5KTtcbiAgICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgIH0sXG4gICAgICB1bnJlZ2lzdGVyOiAoaWQ6IHN0cmluZykgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoaWQpO1xuICAgICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgICAgfSxcbiAgICAgIHVucmVnaXN0ZXJPd25lcjogKG93bmVyOiBzdHJpbmcpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyQnlPd25lcihvd25lcik7XG4gICAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgICB9LFxuICAgICAgbGlzdDogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXG4gICAgICBvcGVuOiAoKSA9PiB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5vcGVuKCksXG4gICAgfTtcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xuICB9XG59XG5cbi8qIC0tLS0tLS0tLS0tLS0tLS0g5ZG95Luk562J5b6FIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuaW50ZXJmYWNlIENvbW1hbmRzTGlrZSB7XG4gIGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGV4ZWN1dGVDb21tYW5kQnlJZD86IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xufVxuXG5mdW5jdGlvbiBjb21tYW5kUmVhZHkoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGNvbnN0IGNvbW1hbmRzID0gKGFwcCBhcyB7IGNvbW1hbmRzPzogQ29tbWFuZHNMaWtlIH0pPy5jb21tYW5kcz8uY29tbWFuZHM7XG4gIHJldHVybiAhIWNvbW1hbmRzICYmIE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChjb21tYW5kcywgaWQpO1xufVxuXG5mdW5jdGlvbiBzbGVlcChtczogbnVtYmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4gc2V0VGltZW91dChyZXNvbHZlLCBtcykpO1xufVxuXG5hc3luYyBmdW5jdGlvbiB3YWl0Rm9yQ29tbWFuZChhcHA6IHVua25vd24sIGlkOiBzdHJpbmcsIHRpbWVvdXRNczogbnVtYmVyKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIGNvbnN0IGRlYWRsaW5lID0gRGF0ZS5ub3coKSArIHRpbWVvdXRNcztcbiAgZG8ge1xuICAgIGlmIChjb21tYW5kUmVhZHkoYXBwLCBpZCkpIHJldHVybiB0cnVlO1xuICAgIGF3YWl0IHNsZWVwKDIwMCk7XG4gIH0gd2hpbGUgKERhdGUubm93KCkgPCBkZWFkbGluZSk7XG4gIHJldHVybiBjb21tYW5kUmVhZHkoYXBwLCBpZCk7XG59XG4iLCAiLyoqXG4gKiBieiDlhoXlrrnpppbpobXnmoTjgIzln5/lpJbop4LooajjgI3vvJrlkb3ku6QgaWQg4oaSIOWQjeWtlyAvIOWTgeeJjOiJsiAvIOaOkuS9jeOAglxuICpcbiAqIOi/meaYryoq5Y+q6K+755qE6KeG6KeJ5a+56b2Q6KGoKirvvIzkuI3mmK/kuJrliqHmlbDmja7vvJpcbiAqIOmAmueUqOWFpeWPo+acrOi6q+S4jeaJv+i9veS7u+S9leWfn+eahOefpeivhu+8jOS9huaXoueEtuimgeaxguOAjOa1rueql+WSjCBieiDpppbpobXplb/lvpfkuIDmoLfjgI3vvIxcbiAqIOWfn+WQjeOAgeWfn+iJsuOAgeihjOW6j+WwseW/hemhu+S4jiBieiDpppbpobXvvIhzcmMvaG9tZS9zaGFyZWQudHMg55qEIERPTUFJTlMgLyBET01BSU5fRE9U77yJ5ZCM5rqQ77yMXG4gKiDlkKbliJnlkIzkuIDku73niYjlvI/kuIvkvJrmmK/kuIDniYfpu5Hlm77moIfjgIHmi7zpn7Pluo/jgIHlkozluKbmj5Lku7bliY3nvIDnmoTooYzlkI3jgIJcbiAqXG4gKiDooajlpJbnmoTlkb3ku6TnhafmlLbvvIzokL3lnKjmnKvlsL7jgIHnlKjkuK3mgKfoibLigJTigJRieiDku6XlkI7liqDln5/kuI3pnIDopoHmlLnov5nph4zkuZ/kuI3kvJrmvI/lhaXlj6PjgIJcbiAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIEtub3duRW50cnkge1xuICAvKiog5pi+56S65ZCN77yIYnog6aaW6aG15Y+j5b6E77ya5Y675o6J5ZG95Luk5ZCN6YeM55qE44CMYnogwrcg44CN5YmN57yA5LiO44CM6K6h5YiSL+mdouadv+OAjei/meexu+WQjue8gO+8iSAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiDlk4HniYzoibLvvIhieiDpppbpobUgRE9NQUlOX0RPVCDlkIzlgLzvvIkgKi9cbiAgY29sb3I6IHN0cmluZztcbiAgLyoqIOaOkuS9je+8iGJ6IOmmlumhtSBET01BSU5TIOaVsOe7hOmhuuW6jyDDlzEw77yJICovXG4gIG9yZGVyOiBudW1iZXI7XG59XG5cbi8qKiDlhoXnva7kuInkuKrphY3lpZfmj5Lku7bnmoQgaWQg4oaSIOaOkuS9je+8iOS4jiBieiDpppbpobXmioror7vkuaYv5aSN5LmgL+iusOi0puacrOWkueWcqOWfn+S4remXtOeahOS9jee9ruS4gOiHtO+8iSAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTl9PUkRFUjogUmVjb3JkPHN0cmluZywgbnVtYmVyPiA9IHtcbiAgJ2J6LXJlYWRlcic6IDQwLFxuICAnYnotcmV2aWV3JzogNTAsXG4gICdiei1iaWxsJzogODAsXG59O1xuXG5leHBvcnQgY29uc3QgS05PV05fRU5UUklFUzogUmVjb3JkPHN0cmluZywgS25vd25FbnRyeT4gPSB7XG4gICdiei1kaWFyeS1vcGVuJzogeyBuYW1lOiAn5pel6K6w5pysJywgY29sb3I6ICcjZTY3MzQxJywgb3JkZXI6IDEwIH0sXG4gICdiei1tZW1vLW9wZW4nOiB7IG5hbWU6ICflpIflv5jlvZUnLCBjb2xvcjogJyNlODU5MGMnLCBvcmRlcjogMjAgfSxcbiAgJ2J6LWNpbmVtYS1vcGVuJzogeyBuYW1lOiAn5b2x6ZmiJywgY29sb3I6ICcjZTY5NTFkJywgb3JkZXI6IDMwIH0sXG4gICdiei1wb21vZG9yby1vcGVuJzogeyBuYW1lOiAn55Wq6IyE6ZKfJywgY29sb3I6ICcjZTU1MzRiJywgb3JkZXI6IDYwIH0sXG4gICdiei1mYXZvcml0ZXMtb3Blbic6IHsgbmFtZTogJ+aUtuiXj+acrCcsIGNvbG9yOiAnI2YwYjQyOScsIG9yZGVyOiA3MCB9LFxuICAnYnotY2xpcGJvb2stb3Blbic6IHsgbmFtZTogJ+WJquiXj+acrCcsIGNvbG9yOiAnIzJmOWU1ZicsIG9yZGVyOiA5MCB9LFxuICAnYnotcGVvcGxlLW9wZW4nOiB7IG5hbWU6ICfohLjosLEnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTAwIH0sXG4gICdiei1rbm93bGVkZ2Utb3Blbic6IHsgbmFtZTogJ+efpeivhuebkicsIGNvbG9yOiAnI2MyNTU5ZCcsIG9yZGVyOiAxMTAgfSxcbiAgJ2J6LWJvb2tzaGVsZi1vcGVuJzogeyBuYW1lOiAn5Lmm5bqTJywgY29sb3I6ICcjM2Q3YmQ2Jywgb3JkZXI6IDEyMCB9LFxuICAnYnotZ2FtZXNoZWxmLW9wZW4nOiB7IG5hbWU6ICfmuLjmiI/lupMnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTMwIH0sXG4gICdiei1zZWNvbmRicmFpbi1vcGVuJzogeyBuYW1lOiAn56ys5LqM5aSn6ISRJywgY29sb3I6ICcjYTMzZDJhJywgb3JkZXI6IDE0MCB9LFxuICAnYnotYmVsb25naW5ncy1vcGVuJzogeyBuYW1lOiAn5b2S54mp5pysJywgY29sb3I6ICcjNDVhMzVjJywgb3JkZXI6IDE1MCB9LFxuICAnYnotZW5jcnlwdC1vcGVuJzogeyBuYW1lOiAn5L+d6Zmp5bqTJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDE2MCB9LFxuICAnYnotcGFzc3dvcmQtdmF1bHQtb3Blbic6IHsgbmFtZTogJ+WvhueggeacrCcsIGNvbG9yOiAnI2M5YTIyNycsIG9yZGVyOiAxNzAgfSxcbiAgJ2J6LWRvY2stb3Blbic6IHsgbmFtZTogJ+W3peWFt+WdnicsIGNvbG9yOiAnIzVjN2M5YScsIG9yZGVyOiAxODAgfSxcbiAgJ2J6LXNldHRpbmdzLXBhbmVsLW9wZW4nOiB7IG5hbWU6ICforr7nva4nLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTkwIH0sXG59O1xuXG4vKipcbiAqIOS4juWGhee9ruWFpeWPo+WQjOS5ieeahCBieiDlkb3ku6TvvJrmlLbkuobkvJrlh7rnjrDkuKTooYzlkIzlkI3lhaXlj6PvvIjlhoXnva7nmoTjgIzlpI3kuaDjgI3kuI7lpJbpg6jnmoRcbiAqIOOAjOWkjeS5oOiuoeWIkuOAjeaYr+WQjOS4gOS7tuS6i++8ie+8jOaVheWcqOWPkeeOsOmYtuautei3s+i/h+OAglxuICovXG5leHBvcnQgY29uc3QgU0tJUF9DT01NQU5EUzogUmVhZG9ubHlTZXQ8c3RyaW5nPiA9IG5ldyBTZXQoWydiei1yZXZpZXctb3BlbiddKTtcblxuLyoqIOihqOWkluWRveS7pOeahOiQveS9je+8mumDveaOkuWcqOWGhee9ruS4juW3suefpeWfn+S5i+WQju+8jOW9vOatpOS/neaMgeWRveS7pOihqOmhuuW6jyAqL1xuZXhwb3J0IGNvbnN0IEZBTExCQUNLX09SREVSID0gOTAwO1xuXG5leHBvcnQgZnVuY3Rpb24ga25vd25PZihpZDogc3RyaW5nKTogS25vd25FbnRyeSB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiBLTk9XTl9FTlRSSUVTW2lkXTtcbn1cbiIsICIvKipcbiAqIOWFpeWPo+azqOWGjOihqO+8mkhvbWUg5LiN5YaF572u5Lu75L2V5Z+f77yM5Y+q5pS244CM5Yir5Lq657uZ55qE5YWl5Y+j44CN44CCXG4gKlxuICog5Lik5Liq5p2l5rqQ77yaXG4gKiAgMS4g6Ieq5Yqo5Y+R546w4oCU4oCU5ZCv5Yqo5pe25omr5LiA6YGNIE9ic2lkaWFuIOWRveS7pOihqO+8jOaKiuWQhOaPkuS7tuazqOWGjOeahCBgKi1vcGVuYCDnsbvlkb3ku6RcbiAqICAgICDvvIhieiDnmoTln5/lhaXlj6PlsLHmmK/ov5nmoLfmnaXnmoTvvIxgYnotZGlhcnktb3BlbmAg6L+Z56eN5omB5bmz5YaZ5rOV5Lmf6K6k77yJ5pS25oiQ5YWl5Y+j77ybXG4gKiAgMi4g5Li75Yqo5rOo5YaM4oCU4oCU5YW25LuW5o+S5Lu26YCa6L+H5YWo5bGA5qGlIGB3aW5kb3cuYnpIb21lLnJlZ2lzdGVyKC4uLilgIOaKiuiHquW3seeahOWFpeWPo1xuICogICAgIO+8iOWbvuaghyAvIOWQjeensCAvIOWRveS7pOaIluWbnuiwg++8ieS6pOe7mSBIb21l44CCXG4gKlxuICog5rOo5YaM6KGo5Y+q566h44CM5pS244CN77yM5LiN56KwIERPTe+8m+iusOS4jeS9j+OAjOeUqOaIt+makOiXj+S6huWTquS6m+OAjeeUseaPkuS7tuaVsOaNruWxgui0n+i0o+OAglxuICovXG5cbmltcG9ydCB7IEZBTExCQUNLX09SREVSLCBTS0lQX0NPTU1BTkRTLCBrbm93bk9mIH0gZnJvbSAnLi9rbm93bic7XG5cbmV4cG9ydCB0eXBlIEVudHJ5VGFyZ2V0S2luZCA9XG4gIHwgJ2NvbW1hbmQnXG4gIHwgJ25vdGUnXG4gIHwgJ2ZpbGUnXG4gIHwgJ2ltYWdlJ1xuICB8ICd2aWRlbydcbiAgfCAnYXVkaW8nXG4gIHwgJ2xpbmsnXG4gIHwgJ3NjcmlwdCc7XG5cbi8qKiDngrnlh7vlhaXlj6PlkI7ljrvlk6rvvJrlkb3ku6TjgIHlupPlhoXmlofku7bjgIHlpJbpk77miJbkuIDmrrXohJrmnKwgKi9cbmV4cG9ydCBpbnRlcmZhY2UgRW50cnlUYXJnZXQge1xuICBraW5kOiBFbnRyeVRhcmdldEtpbmQ7XG4gIC8qKiBjb21tYW5kIOeUqCAqL1xuICBjb21tYW5kPzogc3RyaW5nO1xuICAvKiog5bqT5YaF5paH5Lu277yIbm90ZS9maWxlL2ltYWdlL3ZpZGVvL2F1ZGlvL3NjcmlwdO+8ieeUqO+8jOi3r+W+hOebuOWvueW6k+aguSAqL1xuICBwYXRoPzogc3RyaW5nO1xuICAvKiogbGluayDnlKggKi9cbiAgdXJsPzogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUVudHJ5IHtcbiAgLyoqIOWUr+S4gCBpZO+8iOiHquWKqOWPkeeOsOeUqOWRveS7pCBpZO+8m+WklumDqOazqOWGjOeUqOWvueaWuee7meeahCBpZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCN77yb57y655yBIGJveCAqL1xuICBpY29uPzogc3RyaW5nO1xuICAvKiog5Zu+5qCH6aKc6Imy77yIYnog6aaW6aG15oyJ5Z+f6Imy552A6Imy77yb57y655yB57Sr77yJICovXG4gIGNvbG9yPzogc3RyaW5nO1xuICAvKiog5Ymv5qCH6aKY77ya5LiA5Y+l6K+d6K+06L+Z5Liq5YWl5Y+j5piv5bmy5Zib55qEICovXG4gIGRlc2M/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlkb3ku6QgaWTvvIjkuI4gcnVuIOS6jOmAieS4gO+8m+mDveacieaXtuS8mOWFiCBydW7vvIkgKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWbnuiwg++8iOWQjOi/m+eoi+aPkuS7tuWPr+ebtOaOpee7meWHveaVsO+8iSAqL1xuICBydW4/OiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgLyoqIOWGheWuueWFpeWPo++8muWRveS7pCAvIOeslOiusCAvIOaWh+S7tiAvIOmTvuaOpSAvIOiEmuacrO+8iOaciSB0YXJnZXQg5pe25LyY5YWI5LqOIGNvbW1hbmTvvIkgKi9cbiAgdGFyZ2V0PzogRW50cnlUYXJnZXQ7XG4gIC8qKiDmnaXmupDmoIfnrb7vvJpieiAvIOaPkuS7tiBpZCAvIOaJi+WKqCAqL1xuICBvd25lcj86IHN0cmluZztcbiAgLyoqIOaOkuW6j+adg+mHje+8iOWwj+eahOWcqOWJje+8m+e8uuecgeaMieWQjeensO+8iSAqL1xuICBvcmRlcj86IG51bWJlcjtcbn1cblxuLyoqIOiHquWKqOWPkeeOsOaXtueahOWRveS7pOWIpOWumu+8muaPkuS7tuazqOWGjOeahOOAjOaJk+W8gOOAjeexu+WRveS7pO+8iOaguOW/g+WRveS7pOS4jeaUtu+8iSAqL1xuZnVuY3Rpb24gbG9va3NMaWtlRW50cnlDb21tYW5kKGJhcmU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBpZiAoIShiYXJlID09PSAnb3BlbicgfHwgLy1vcGVuJC8udGVzdChiYXJlKSB8fCAvXm9wZW4tLy50ZXN0KGJhcmUpKSkgcmV0dXJuIGZhbHNlO1xuICAvLyDmiqXlkYogLyDliIbmnpAgLyDnu5/orqEgLyDnu4PkuaAg6L+Z57G75piv5p+Q5Liq5Z+f55qE5a2Q5YWl5Y+j77yM5LiN5piv6aaW6aG15LiK55qE5LiA6KGMXG4gIGlmICgvKF58LSkocXVpenxyZXBvcnR8YW5hbHlzaXN8c3RhdHN8Y2hlY2t1cHxndWlkZXxjaGFuZ2Vsb2d8aGVscHxzYW5kYm94fGFub3RoZXIpKC18JCkvaS50ZXN0KGJhcmUpKSByZXR1cm4gZmFsc2U7XG4gIC8vIOiuvue9rumdouadv+aYryBieiDpppbpobXnmoTkuIDooYzvvIzlhbbkvZnjgIzorr7nva7jgI3nsbvlkb3ku6Tku43mmK/lrZDlhaXlj6NcbiAgaWYgKC9zZXR0aW5nc3xzZXR1cC9pLnRlc3QoYmFyZSkgJiYgYmFyZSAhPT0gJ3NldHRpbmdzLXBhbmVsLW9wZW4nKSByZXR1cm4gZmFsc2U7XG4gIHJldHVybiB0cnVlO1xufVxuXG4vKiog5Yml5o6J5ZG95Luk5ZCN6YeM55qE5o+S5Lu25YmN57yA77yaYGJ6IMK3IOaXpeiusOacrGAg4oaSIGDml6XorrDmnKxg77yMYEZvbzog5omT5byA4oCmYCDihpIgYOaJk+W8gOKApmAgKi9cbmZ1bmN0aW9uIHN0cmlwUHJlZml4KG5hbWU6IHN0cmluZywgcHJlZml4OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBlc2NhcGVkID0gcHJlZml4LnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXS9nLCAnXFxcXCQmJyk7XG4gIGNvbnN0IG91dCA9IG5hbWUucmVwbGFjZShuZXcgUmVnRXhwKGBeXFxcXHMqJHtlc2NhcGVkfVxcXFxzKlvCtzrvvJpcXFxcLV1cXFxccypgLCAnaScpLCAnJykudHJpbSgpO1xuICByZXR1cm4gb3V0IHx8IG5hbWU7XG59XG5cbmV4cG9ydCBjbGFzcyBFbnRyeVJlZ2lzdHJ5IHtcbiAgcHJpdmF0ZSBlbnRyaWVzID0gbmV3IE1hcDxzdHJpbmcsIEJ6SG9tZUVudHJ5PigpO1xuXG4gIC8qKiDkuLvliqjms6jlhozvvIjph43lpI0gaWQg6KaG55uW77ybb3duZXIg5Y+v55So5LqO5YiG57uEL+a4heeQhu+8iSAqL1xuICByZWdpc3RlcihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkIHtcbiAgICBpZiAoIWVudHJ5Py5pZCB8fCAhZW50cnkubmFtZSkgcmV0dXJuO1xuICAgIHRoaXMuZW50cmllcy5zZXQoZW50cnkuaWQsIHtcbiAgICAgIGljb246ICdib3gnLFxuICAgICAgLi4uZW50cnksXG4gICAgICBvd25lcjogZW50cnkub3duZXIgfHwgJ2V4dGVybmFsJyxcbiAgICB9KTtcbiAgfVxuXG4gIHVucmVnaXN0ZXIoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICB9XG5cbiAgdW5yZWdpc3RlckJ5T3duZXIob3duZXI6IHN0cmluZyk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgW2lkLCBlXSBvZiBbLi4udGhpcy5lbnRyaWVzXSkge1xuICAgICAgaWYgKGUub3duZXIgPT09IG93bmVyKSB0aGlzLmVudHJpZXMuZGVsZXRlKGlkKTtcbiAgICB9XG4gIH1cblxuICBoYXMoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmVudHJpZXMuaGFzKGlkKTtcbiAgfVxuXG4gIC8qKiDlhajpg6jlhaXlj6PvvIjmjIkgb3JkZXIg5o6S77yb5ZCMIG9yZGVyIOS/neaMgeazqOWGjOmhuuW6j++8jOS4jeWGjeaMieWQjeWtl+mHjeaOku+8iSAqL1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIGNvbnN0IGFsbCA9IFsuLi50aGlzLmVudHJpZXMudmFsdWVzKCldO1xuICAgIC8vIEFycmF5LnByb3RvdHlwZS5zb3J0IOaYr+eos+WumuaOkuW6j++8mm9yZGVyIOebuOWQjOWNs+S/neaMgSBNYXAg55qE5o+S5YWl5bqP77yIPSBieiDlkb3ku6TooajnmoTms6jlhozluo/vvIlcbiAgICBhbGwuc29ydCgoYSwgYikgPT4gKGEub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIpIC0gKGIub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIpKTtcbiAgICByZXR1cm4gYWxsO1xuICB9XG5cbiAgLyoqIOS4jiBsaXN0IOWQjOS5ie+8jOiuvue9ri/nrqHnkIbnlYzpnaLnlKggKi9cbiAgYWxsKCk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIHJldHVybiB0aGlzLmxpc3QoKTtcbiAgfVxuXG4gIC8qKlxuICAgKiDku44gT2JzaWRpYW4g5ZG95Luk6KGo6Ieq5Yqo5pS25YWl5Y+j44CCXG4gICAqIOWPquaUtuOAjOW3suijheaPkuS7tuOAjeazqOWGjOeahOOAjOaJk+W8gOOAjeexu+WRveS7pO+8iOaguOW/g+WRveS7pOeahOWJjee8gOS4jeWcqOaPkuS7tua4heWNlemHjO+8jOWkqeeEtuaOkumZpO+8ie+8jFxuICAgKiDlt7Lms6jlhoznmoTlkIwgaWQg5LiN6KaG55uW77yI5aSW6YOo5rOo5YaM5LyY5YWI77yJ77ybYGV4Y2x1ZGVgIOmHjOeahOWRveS7pO+8iOWGhee9rumFjeWll+aPkuS7tu+8ieS4jemHjeWkjeaUtuOAglxuICAgKlxuICAgKiDlkb3ku6QgaWQg5pyJ5Lik56eN5YaZ5rOV77yM6YO96KaB6K6k77yaXG4gICAqICAgLSBg5o+S5Lu2aWQ65ZG95LukaWRg77yIT2JzaWRpYW4g5qCH5YeG77yJ77ybXG4gICAqICAgLSBg5o+S5Lu2aWQt5ZG95LukaWRg77yIYnog57O755qE5omB5bmz5YaZ5rOV77yM5aaCIGBiei1kaWFyeS1vcGVuYO+8ieOAglxuICAgKiDmiYHlubPlhpnms5XmsqHmnInlhpLlj7fvvIzkvYbnrKzkuIDmrrXku43mmK/mj5Lku7YgaWTvvIzmlYXmjInnrKzkuIDmrrXljrvmj5Lku7bmuIXljZXph4zmoLjjgIJcbiAgICovXG4gIGRpc2NvdmVyKGFwcDogdW5rbm93biwgZXhjbHVkZT86IFJlYWRvbmx5U2V0PHN0cmluZz4pOiBudW1iZXIge1xuICAgIGNvbnN0IGEgPSBhcHAgYXMge1xuICAgICAgY29tbWFuZHM/OiB7IGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICAgIHBsdWdpbnM/OiB7IG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgfTtcbiAgICBjb25zdCBjb21tYW5kcyA9IGE/LmNvbW1hbmRzPy5jb21tYW5kcztcbiAgICBjb25zdCBtYW5pZmVzdHMgPSBhPy5wbHVnaW5zPy5tYW5pZmVzdHMgPz8ge307XG4gICAgY29uc3QgcGx1Z2luSWRzID0gbmV3IFNldChPYmplY3Qua2V5cyhtYW5pZmVzdHMpKTtcbiAgICBpZiAoIWNvbW1hbmRzIHx8IHR5cGVvZiBjb21tYW5kcyAhPT0gJ29iamVjdCcpIHJldHVybiAwO1xuICAgIGxldCBhZGRlZCA9IDA7XG4gICAgbGV0IGZhbGxiYWNrID0gMDtcbiAgICBmb3IgKGNvbnN0IFtpZCwgcmF3XSBvZiBPYmplY3QuZW50cmllcyhjb21tYW5kcykpIHtcbiAgICAgIGlmIChleGNsdWRlPy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGlmIChTS0lQX0NPTU1BTkRTLmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgY21kID0gcmF3IGFzIHsgbmFtZT86IHN0cmluZzsgaWNvbj86IHN0cmluZyB9IHwgbnVsbDtcbiAgICAgIGlmICghY21kIHx8IHR5cGVvZiBjbWQubmFtZSAhPT0gJ3N0cmluZycpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2VwID0gaWQuaW5kZXhPZignOicpO1xuICAgICAgbGV0IHByZWZpeDogc3RyaW5nO1xuICAgICAgbGV0IGJhcmU6IHN0cmluZztcbiAgICAgIGlmIChzZXAgPiAwKSB7XG4gICAgICAgIHByZWZpeCA9IGlkLnNsaWNlKDAsIHNlcCk7XG4gICAgICAgIGJhcmUgPSBpZC5zbGljZShzZXAgKyAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGZsYXQgPSAvXihbYS16MC05XSspLSguKykkLy5leGVjKGlkKTtcbiAgICAgICAgaWYgKCFmbGF0KSBjb250aW51ZTtcbiAgICAgICAgcHJlZml4ID0gZmxhdFsxXTtcbiAgICAgICAgYmFyZSA9IGZsYXRbMl07XG4gICAgICB9XG4gICAgICBpZiAoIXBsdWdpbklkcy5oYXMocHJlZml4KSkgY29udGludWU7XG4gICAgICBpZiAocHJlZml4ID09PSAnYnotaG9tZScpIGNvbnRpbnVlOyAvLyDkuI3mlLboh6rlt7FcbiAgICAgIGlmIChwcmVmaXggPT09ICdieicgJiYgYmFyZSA9PT0gJ2hvbWUtb3BlbicpIGNvbnRpbnVlOyAvLyBieiDnmoTlhoXlrrnpppbpobXkuI4gSG9tZSDlkIzkuYnvvIzliKvmlLbmiJDlhaXlj6NcbiAgICAgIGlmICghbG9va3NMaWtlRW50cnlDb21tYW5kKGJhcmUpKSBjb250aW51ZTtcbiAgICAgIGlmICh0aGlzLmVudHJpZXMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBrbm93biA9IGtub3duT2YoaWQpO1xuICAgICAgdGhpcy5yZWdpc3Rlcih7XG4gICAgICAgIGlkLFxuICAgICAgICBuYW1lOiBrbm93bj8ubmFtZSA/PyBzdHJpcFByZWZpeChjbWQubmFtZSwgcHJlZml4KSxcbiAgICAgICAgaWNvbjogY21kLmljb24gfHwgJ2JveCcsXG4gICAgICAgIGNvbG9yOiBrbm93bj8uY29sb3IsXG4gICAgICAgIC8vIOihqOWkluWFpeWPo+ayoeacieWPr+S/oeeahOWJr+mimO+8iOWRveS7pOWQjeW3sue7j+ivtOS6huaYr+W5suS7gOS5iOeahO+8ie+8jOeVmeepuuavlOOAjOadpeiHqiBieuOAjeW5suWHgFxuICAgICAgICBkZXNjOiAnJyxcbiAgICAgICAgY29tbWFuZDogaWQsXG4gICAgICAgIG93bmVyOiBwcmVmaXgsXG4gICAgICAgIG9yZGVyOiBrbm93bj8ub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIgKyBmYWxsYmFjaysrLFxuICAgICAgfSk7XG4gICAgICBhZGRlZCsrO1xuICAgIH1cbiAgICByZXR1cm4gYWRkZWQ7XG4gIH1cbn1cblxuLyoqIOWFqOWxgOahpe+8muWFtuS7luaPkuS7tuWcqCBvbmxvYWQg6YeM5ou/5YiwIEhvbWUg5o+S5Lu25a6e5L6L5ZCO55SoICovXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUJyaWRnZSB7XG4gIHZlcnNpb246IDE7XG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQ7XG4gIHVucmVnaXN0ZXIoaWQ6IHN0cmluZyk6IHZvaWQ7XG4gIHVucmVnaXN0ZXJPd25lcihvd25lcjogc3RyaW5nKTogdm9pZDtcbiAgbGlzdCgpOiBCekhvbWVFbnRyeVtdO1xuICBvcGVuKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBjb25zdCBCUklER0VfS0VZID0gJ2J6SG9tZSc7XG4iLCAiLyoqXG4gKiDlhaXlj6PpnaLmnb/vvJpIb21lIOWUr+S4gOeahOWGheWuueW9ouaAgeKAlOKAlOS4gOW8oOOAjOWFpeWPo+a4heWNleOAjeOAglxuICpcbiAqIOeJiOW8jyAxOjEg5a+56b2QIGRlc2lnbi9mb3Jtcy1wcm90b3R5cGUuaHRtbO+8mlxuICogICDlpLTooYzvvJrov5EgNyDlpKnlkajljoYgKyDml6XmnJ8gKyDlpI3liLYv5YWz6ZetXG4gKiAgIOS4ieagj++8muWFpeWPo++8iOWQq+S7iuWkqeWKqOmdme+8iS8g5LuK5aSp55m95Y2hIC8g5pyA6L+RICsg5b+r5o235pON5L2cICsg5qiq5p2g5o+Q56S6ICsg5b2i5oCB5LiL5ouJXG4gKiAgIOWuueWZqOafpeivou+8muKJpDc3OSDkuKTmoI/vvIjmlLbmjonnmb3ljaHvvInjgIHiiaQ1NTkg5Y2V5YiX77yI5pS25o6J5Y+z5qCP77yM5bqV6YOo5Ye65b2i5oCB6IO25ZuK77yJXG4gKlxuICog57G75ZCN57uf5LiAIGJ6aG0tIOWJjee8gO+8mmJ6IOmmlumhteS5n+eUqCAuYnotaG9tZS0qIOS4gOWll++8jOS4pOS4quaPkuS7tuWQjOaXtuWQr+eUqOaXtuWQjOWQjeS8muS6kuebuFxuICog6KaG55uW77yM5pWF6L+Z6YeM5Yi75oSP5LiN5aSN55So5a6D55qE57G75ZCN44CCXG4gKi9cbmltcG9ydCB7IFBsYXRmb3JtLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsUmVjZW50IHtcbiAgZW50cnk6IEJ6SG9tZUVudHJ5O1xuICB0aW1lOiBzdHJpbmc7XG59XG5cbi8qKiDml7bpl7Tnur/kuIDmnaHvvJrlhaXlj6PlkI0gKyDliqjkvZwgKyDml7bpl7TvvJvlj6rorrDliqjkvZzvvIzkuI3mkKzmraPmlocgKi9cbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxUaW1lbGluZUl0ZW0ge1xuICAvKiog5LuK5aSpIC8g5pio5aSpIC8gOOaciDEy5pel77yb55So5LqO5YiG57uE5bCP5qCH6aKYICovXG4gIGRheT86IHN0cmluZztcbiAgdGltZTogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN1Yjogc3RyaW5nO1xuICBjb2xvcj86IHN0cmluZztcbn1cblxuZXhwb3J0IHR5cGUgUXVpY2tLaW5kID0gJ25ldycgfCAnc2VhcmNoJyB8ICdzZXR0aW5ncyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxBcGkge1xuICBlbnRyaWVzKCk6IEJ6SG9tZUVudHJ5W107XG4gIHJ1bihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkO1xuICAvKiog6KGM5bC+54Gw5a2X77ya5aSW6YOo5o+S5Lu255qE5a6J6KOF54q25oCB5LyY5YWI5LqO5Ymv6aKYICovXG4gIGJhZGdlPyhlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmc7XG4gIC8qKiDor6XooYzmmK/lkKbngbDljJbvvIjlpJbpg6jmj5Lku7bmsqHoo4Xlpb3vvIkgKi9cbiAgZGltPyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xuICAvKiog5LuK5aSp5pyJ5Yqo6Z2Z77ya5b2p54K56JC96Imy44CB6K6h5YWl44CMTiDkuKrlhaXlj6Pku4rlpKnmnInliqjpnZnjgI0gKi9cbiAgaG90PyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xuICAvKiog5aS06YOo5aSN5Yi26ZKu77ya5aSN5Yi25b2T5YmN6Z2i5p2/5Ymv5pysICovXG4gIGR1cGxpY2F0ZT8oKTogdm9pZDtcbiAgLyoqIOWktOmDqOWFs+mXremSriAqL1xuICBjbG9zZT8oKTogdm9pZDtcbiAgLyoqIOWFpeWPo+WIl+agh+mimOWPs+S+p+eahOWKoOWPtyAqL1xuICBhZGQ/KHBhbmVsRWw6IEhUTUxFbGVtZW50KTogdm9pZDtcbiAgLyoqIOWPs+S4iuinkum9v+i9ru+8mue6uOaEn+iuvue9ruWxgiAqL1xuICBzZXR0aW5ncz8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xuICAvKiog5pyA6L+R5omT5byA6L+H55qE5YWl5Y+j77yI5pyA5aSaIDQg5p2h77yJICovXG4gIHJlY2VudD8oKTogUGFuZWxSZWNlbnRbXTtcbiAgLyoqIOaXtumXtOe6v++8iEwyIOWKqOS9nOe6p++8ie+8m+ayoeacieaVsOaNruaXtuaYvuekuuepuuaAgSAqL1xuICB0aW1lbGluZT8oKTogUGFuZWxUaW1lbGluZUl0ZW1bXTtcbiAgLyoqIOmdouadv+mUgOavgeWJje+8jOWuv+S4u+eUqOadpeaUtuaOieaMguWcqOWklumdoueahOe6uOaEn+WxgiAqL1xuICBkZXN0cm95PygpOiB2b2lkO1xuICAvKiog5Y+z5qCP5b+r5o235pON5L2cICovXG4gIHF1aWNrPyhraW5kOiBRdWlja0tpbmQpOiB2b2lkO1xuICAvKiog5Ymv5pys5ZCN77yI5b2i5oCB6I+c5Y2V6YeM5LiN5bGV56S677yM5L+d55WZ57uZ5a6/5Li777yJICovXG4gIGNvcHlOYW1lPzogc3RyaW5nO1xuICAvKiog5b2i5oCB5LiL5ouJ77ya55u05o6l5YiH5Yiw5Y+m5LiA56eN5a6/5Li7ICovXG4gIHBsYWNlPyhraW5kOiBzdHJpbmcpOiB2b2lkO1xufVxuXG5jb25zdCBTSEFQRVM6IEFycmF5PFtzdHJpbmcsIHN0cmluZ10+ID0gW1xuICBbJ2Zsb2F0JywgJ+a1rueqlyddLFxuICBbJ2xlZnQnLCAn5bem5qCP6aG1J10sXG4gIFsncmlnaHQnLCAn5Y+z5qCP6aG1J10sXG4gIFsndGFiJywgJ+agh+etvumhtSddLFxuICBbJ2JvdHRvbScsICflupXmoI8nXSxcbiAgWydpc2xhbmQnLCAn54G15Yqo5bKbJ10sXG4gIFsnZWRnZS1sZWZ0JywgJ+W3pui0tOi+uSddLFxuICBbJ2VkZ2UtcmlnaHQnLCAn5Y+z6LS06L65J10sXG4gIFsncmliYm9uJywgJ+Wbvuagh+WMuiddLFxuICBbJ3N0YXR1c2JhcicsICfnirbmgIHmoI8nXSxcbiAgWydoZWFkZXInLCAn6aG155yJ5Zu+5qCHJ10sXG5dO1xuXG4vKiog56e75Yqo56uv54q25oCB5qCPIC8gcmliYm9uIC8g6aG155yJIC8g5bqV5qCP6L+Z5Lqb5Y6f55Sf5a6/5Li75LiN5LiA5a6a5a2Y5Zyo77yM5Yir5oqK55So5oi36YCB6L+b55yL5LiN6KeB55qE5b2i5oCBICovXG5jb25zdCBNT0JJTEVfU0hBUEVTID0gbmV3IFNldChbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10pO1xuY29uc3Qgc2hhcGVzRm9yVWkgPSAoKTogQXJyYXk8W3N0cmluZywgc3RyaW5nXT4gPT4gKFxuICBQbGF0Zm9ybS5pc01vYmlsZSA/IFNIQVBFUy5maWx0ZXIoKFtraW5kXSkgPT4gTU9CSUxFX1NIQVBFUy5oYXMoa2luZCkpIDogU0hBUEVTXG4pO1xuXG4vKiog5LiOIGZvcm1zLXByb3RvdHlwZSDlkIzkuIDlpZcgMjDDlzIwIOe6v+aAp+Wbvuagh++8iOWGheiBlO+8jOmBv+WFjSBMdWNpZGUg5ZyG6KeSL+avlOS+i+S4jeWQjO+8iSAqL1xuY29uc3QgSUNPTlM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGZsb2F0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHJlY3QgeD1cIjYuMlwiIHk9XCI3LjRcIiB3aWR0aD1cIjcuNlwiIGhlaWdodD1cIjQuOFwiIHJ4PVwiMVwiLz4nLFxuICBsZWZ0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk04IDQuNXYxMVwiLz4nLFxuICByaWdodDogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMTIgNC41djExXCIvPicsXG4gIHRhYjogJzxyZWN0IHg9XCIzXCIgeT1cIjUuMlwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMC40XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMyA4LjZoMTRcIi8+PHBhdGggZD1cIk02LjIgOC42VjUuMlwiLz4nLFxuICBib3R0b206ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuNmgxNFwiLz4nLFxuICBpc2xhbmQ6ICc8cmVjdCB4PVwiNC4yXCIgeT1cIjMuNlwiIHdpZHRoPVwiMTEuNlwiIGhlaWdodD1cIjQuNlwiIHJ4PVwiMi4zXCIvPicsXG4gICdlZGdlLWxlZnQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk01LjYgOHY0XCIvPicsXG4gICdlZGdlLXJpZ2h0JzogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMTQuNCA4djRcIi8+JyxcbiAgcmliYm9uOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PGNpcmNsZSBjeD1cIjYuNlwiIGN5PVwiOC42XCIgcj1cIi44NVwiLz48Y2lyY2xlIGN4PVwiNi42XCIgY3k9XCIxMS40XCIgcj1cIi44NVwiLz4nLFxuICBzdGF0dXNiYXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuOGgxNFwiLz48cGF0aCBkPVwiTTEyLjQgMTUuMWgyLjZcIi8+JyxcbiAgaGVhZGVyOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk0zIDguMmgxNFwiLz48Y2lyY2xlIGN4PVwiMTQuNlwiIGN5PVwiNi4zXCIgcj1cIi44XCIvPicsXG4gIGJvb2s6ICc8cGF0aCBkPVwiTTUuMiAzLjRoOS4xYTEgMSAwIDAgMSAxIDF2MTEuMmExIDEgMCAwIDEtMSAxSDUuMmExIDEgMCAwIDEtMS0xVjQuNGExIDEgMCAwIDEgMS0xWlwiLz48cGF0aCBkPVwiTTguMSAzLjR2MTMuMlwiLz4nLFxuICBjYXJkczogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNS42XCIgd2lkdGg9XCIxMS4yXCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNNi4yIDMuNmg5LjVhMSAxIDAgMCAxIDEgMXY5LjVcIi8+PHBhdGggZD1cIk02LjQgOS4yaDVcIi8+JyxcbiAgd2FsbGV0OiAnPHBhdGggZD1cIk0zLjYgNi40YTIgMiAwIDAgMSAyLTJoOC43YTEgMSAwIDAgMSAxIDF2MS4yXCIvPjxyZWN0IHg9XCIzLjZcIiB5PVwiNi40XCIgd2lkdGg9XCIxMi44XCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMTIuNiAxMS4zaDMuOFwiLz4nLFxuICBwZW46ICc8cGF0aCBkPVwiTTEyLjkgMy43bDMuNCAzLjRMNy4yIDE2LjJsLTQgLjkuOS00WlwiLz4nLFxuICBtZW1vOiAnPHJlY3QgeD1cIjRcIiB5PVwiMy42XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03LjIgNy40aDUuNk03LjIgMTAuNGg0LjJcIi8+JyxcbiAgc2hlbGY6ICc8cGF0aCBkPVwiTTQgMy44djEyLjRNOC42IDMuOHYxMi40TTEzLjIgMy44djEyLjRcIi8+PHBhdGggZD1cIk0zIDE2LjZoMTRcIi8+JyxcbiAgZmlsbTogJzxyZWN0IHg9XCIzLjRcIiB5PVwiNC42XCIgd2lkdGg9XCIxMy4yXCIgaGVpZ2h0PVwiMTAuOFwiIHJ4PVwiMlwiLz48cGF0aCBkPVwiTTcgNC42djEwLjhNMTMgNC42djEwLjhNMy40IDEwaDEzLjJcIi8+JyxcbiAgY29weTogJzxyZWN0IHg9XCI3XCIgeT1cIjdcIiB3aWR0aD1cIjlcIiBoZWlnaHQ9XCI5XCIgcng9XCIxLjZcIi8+PHBhdGggZD1cIk0xMyA3VjUuNkExLjYgMS42IDAgMCAwIDExLjQgNEg1LjZBMS42IDEuNiAwIDAgMCA0IDUuNnY1LjhBMS42IDEuNiAwIDAgMCA1LjYgMTNIN1wiLz4nLFxuICB4OiAnPHBhdGggZD1cIk01IDVsMTAgMTBNMTUgNUw1IDE1XCIvPicsXG4gIHBsdXM6ICc8cGF0aCBkPVwiTTEwIDQuNXYxMU00LjUgMTBoMTFcIi8+JyxcbiAgc2VhcmNoOiAnPGNpcmNsZSBjeD1cIjlcIiBjeT1cIjlcIiByPVwiNVwiLz48cGF0aCBkPVwiTTEyLjggMTIuOGwzLjYgMy42XCIvPicsXG4gIG1vcmU6ICc8Y2lyY2xlIGN4PVwiNVwiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjE1XCIgY3k9XCIxMFwiIHI9XCIxXCIvPicsXG4gIGdyaXA6ICc8Y2lyY2xlIGN4PVwiN1wiIGN5PVwiNlwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxM1wiIGN5PVwiNlwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCI3XCIgY3k9XCIxMFwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxM1wiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiN1wiIGN5PVwiMTRcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjE0XCIgcj1cIjFcIi8+JyxcbiAgY2hldkxlZnQ6ICc8cGF0aCBkPVwiTTEyIDVsLTUgNSA1IDVcIi8+JyxcbiAgY2hldlJpZ2h0OiAnPHBhdGggZD1cIk04IDVsNSA1LTUgNVwiLz4nLFxuICBjaGV2RG93bjogJzxwYXRoIGQ9XCJNNiA4bDQgNCA0LTRcIi8+JyxcbiAgY2hlY2s6ICc8cGF0aCBkPVwiTTQuMiAxMC40bDMuNiAzLjYgOC04LjRcIi8+JyxcbiAgZmlsZTogJzxwYXRoIGQ9XCJNNS4yIDMuNGg1LjlsMy45IDMuOXY5LjRhMSAxIDAgMCAxLTEgMUg1LjJhMSAxIDAgMCAxLTEtMVY0LjRhMSAxIDAgMCAxIDEtMVpcIi8+PHBhdGggZD1cIk0xMSAzLjR2NGg0XCIvPicsXG4gIGZvbGRlcjogJzxwYXRoIGQ9XCJNMy41IDYuNGEyIDIgMCAwIDEgMi0yaDIuOWwxLjUgMmg0LjZhMiAyIDAgMCAxIDIgMnY1LjhhMiAyIDAgMCAxLTIgMkg1LjVhMiAyIDAgMCAxLTItMlpcIi8+JyxcbiAgZ3JhcGg6ICc8Y2lyY2xlIGN4PVwiNlwiIGN5PVwiMTMuMlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwLjVcIiBjeT1cIjYuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1XCIgY3k9XCIxMlwiIHI9XCIxLjVcIi8+PHBhdGggZD1cIk03LjIgMTEuOWwyLjItMy43TTExLjkgNy41bDIuMiAzLjFcIi8+JyxcbiAgc2V0dGluZ3M6ICc8Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjIuNVwiLz48cGF0aCBkPVwiTTEwIDMuMnYxLjVNMTAgMTUuM3YxLjVNMTYuOCAxMGgtMS41TTQuNyAxMEgzLjJNMTQuOCA1LjJsLTEgMU02LjIgMTMuOGwtMSAxTTE0LjggMTQuOGwtMS0xTTYuMiA2LjJsLTEtMVwiLz4nLFxuICBnZWFyOiAnPHBhdGggZD1cIk04LjMgMy42aDMuNGwuNCAxLjYgMS40LjggMS42LS41IDEuNyAyLjktMS4yIDEuMnYxLjZsMS4yIDEuMi0xLjcgMi45LTEuNi0uNS0xLjQuOC0uNCAxLjZIOC4zbC0uNC0xLjYtMS40LS44LTEuNi41LTEuNy0yLjkgMS4yLTEuMnYtMS42TDMuMiA4LjRsMS43LTIuOSAxLjYuNSAxLjQtLjhaXCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMi4yXCIvPicsXG4gIGxheW91dDogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNOCA0LjV2MTFcIi8+JyxcbiAgY2FsZW5kYXI6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjVcIiB3aWR0aD1cIjEzXCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0zLjUgOC40aDEzTTcgMy41djNNMTMgMy41djNcIi8+JyxcbiAgdG9kbzogJzxyZWN0IHg9XCI0XCIgeT1cIjRcIiB3aWR0aD1cIjEyXCIgaGVpZ2h0PVwiMTJcIiByeD1cIjNcIi8+PHBhdGggZD1cIk03LjIgMTAuMmwyIDIgMy44LTRcIi8+JyxcbiAgY2xvY2s6ICc8Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjZcIi8+PHBhdGggZD1cIk0xMCA2LjRWMTBsMi41IDEuNVwiLz4nLFxuICByZXBlYXQ6ICc8cGF0aCBkPVwiTTUgNy42QTUgNSAwIDAgMSAxNSA5TTE1IDEyLjRBNSA1IDAgMCAxIDUgMTFcIi8+PHBhdGggZD1cIk01IDQuNnYzaDNNMTUgMTUuNHYtM2gtM1wiLz4nLFxuICBwbHVnaW46ICc8cGF0aCBkPVwiTTcuNyAzLjZhMi4xIDIuMSAwIDAgMSA0LjIgMHYxaDIuMmExLjMgMS4zIDAgMCAxIDEuMyAxLjN2Mi4xaDFhMi4xIDIuMSAwIDAgMSAwIDQuMmgtMXYyLjFhMS4zIDEuMyAwIDAgMS0xLjMgMS4zaC0yLjJ2LTFhMi4xIDIuMSAwIDAgMC00LjIgMHYxSDUuNWExLjMgMS4zIDAgMCAxLTEuMy0xLjN2LTIuMWgxYTIuMSAyLjEgMCAwIDAgMC00LjJoLTFWNS45YTEuMyAxLjMgMCAwIDEgMS4zLTEuM2gyLjJaXCIvPicsXG4gIGNvbW1hbmQ6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNNi44IDhsMi4yIDIuMi0yLjIgMi4yTTEwLjYgMTIuNGgyLjhcIi8+JyxcbiAgbGluazogJzxwYXRoIGQ9XCJNOC4yIDExLjhsMy42LTMuNlwiLz48cGF0aCBkPVwiTTcuMyA2LjJsMS40LTEuNGEzLjIgMy4yIDAgMCAxIDQuNSA0LjVsLTEuNCAxLjRcIi8+PHBhdGggZD1cIk0xMi43IDEzLjhsLTEuNCAxLjRhMy4yIDMuMiAwIDAgMS00LjUtNC41bDEuNC0xLjRcIi8+JyxcbiAgaW1hZ2U6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMlwiLz48Y2lyY2xlIGN4PVwiNy4zXCIgY3k9XCI4LjFcIiByPVwiMS4xXCIvPjxwYXRoIGQ9XCJNNC42IDEzLjZsMy40LTMuNCAyLjMgMi4zIDEuNi0xLjYgMy41IDMuNVwiLz4nLFxuICB0ZXJtaW5hbDogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNC41XCIgd2lkdGg9XCIxMy42XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0zLjIgNy44aDEzLjZcIi8+PHBhdGggZD1cIk02LjMgMTAuNGwxLjkgMS43LTEuOSAxLjdNMTAuMyAxMy44aDNcIi8+JyxcbiAgdHJhc2g6ICc8cGF0aCBkPVwiTTQuNSA2aDExTTggNlY0LjVoNFY2TTYgNmwuNyA5LjRhMS41IDEuNSAwIDAgMCAxLjUgMS40aDMuNmExLjUgMS41IDAgMCAwIDEuNS0xLjRMMTQgNlwiLz48cGF0aCBkPVwiTTguNSA5djVNMTEuNSA5djVcIi8+JyxcbiAgZG93bmxvYWQ6ICc8cGF0aCBkPVwiTTEwIDR2OE02LjUgOS41TDEwIDEzbDMuNS0zLjVcIi8+PHBhdGggZD1cIk00LjUgMTUuNWgxMVwiLz4nLFxufTtcblxuLyoqIOWGhee9riAvIOW3suefpeWfn+WcqOWOn+Wei+mHjOeahOWbvuagh+WPo+WQu++8iOWFtuS9meWFpeWPo+S7jeWwiumHjeaPkuS7tue7meeahCBMdWNpZGUg5Zu+5qCH77yJICovXG5jb25zdCBFTlRSWV9JQ09OOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAnYnotcmVhZGVyJzogJ2Jvb2snLFxuICAnYnotcmV2aWV3JzogJ2NhcmRzJyxcbiAgJ2J6LWJpbGwnOiAnd2FsbGV0JyxcbiAgJ2J6LWRpYXJ5LW9wZW4nOiAncGVuJyxcbiAgJ2J6LW1lbW8tb3Blbic6ICdtZW1vJyxcbiAgJ2J6LWJvb2tzaGVsZi1vcGVuJzogJ3NoZWxmJyxcbiAgJ2J6LWNpbmVtYS1vcGVuJzogJ2ZpbG0nLFxufTtcblxuY29uc3QgV0VFS0RBWVMgPSBbJ+S4gCcsICfkuownLCAn5LiJJywgJ+WbmycsICfkupQnLCAn5YWtJywgJ+aXpSddO1xuXG5jb25zdCBTUExJVF9LRVkgPSAnYnotaG9tZS1wYW5lbC1zcGxpdCc7XG5jb25zdCBERUZBVUxUX1NQTElUID0gMC40NjtcblxuZnVuY3Rpb24gaW5pdGlhbFNwbGl0KCk6IG51bWJlciB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gcGFyc2VGbG9hdChsb2NhbFN0b3JhZ2UuZ2V0SXRlbShTUExJVF9LRVkpIHx8ICcnKTtcbiAgICBpZiAocmF3ID49IDAuMiAmJiByYXcgPD0gMC44KSByZXR1cm4gcmF3O1xuICB9IGNhdGNoIHtcbiAgICAvKiDpmpDnp4HmqKHlvI8gLyDmspnnrrHph4wgbG9jYWxTdG9yYWdlIOS4jeWPr+eUqOWwseeUqOm7mOiupOWAvCAqL1xuICB9XG4gIHJldHVybiBERUZBVUxUX1NQTElUO1xufVxuXG5jb25zdCBwYWQyID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcblxuZnVuY3Rpb24gaWNvbihuYW1lOiBzdHJpbmcsIHNpemUgPSAxNik6IHN0cmluZyB7XG4gIHJldHVybiBgPHN2ZyBjbGFzcz1cImljXCIgd2lkdGg9XCIke3NpemV9XCIgaGVpZ2h0PVwiJHtzaXplfVwiIHZpZXdCb3g9XCIwIDAgMjAgMjBcIiBmaWxsPVwibm9uZVwiYFxuICAgICsgYCBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIxLjVcIiBzdHJva2UtbGluZWNhcD1cInJvdW5kXCIgc3Ryb2tlLWxpbmVqb2luPVwicm91bmRcIiBhcmlhLWhpZGRlbj1cInRydWVcIj5gXG4gICAgKyBgJHtJQ09OU1tuYW1lXSB8fCAnJ308L3N2Zz5gO1xufVxuXG5mdW5jdGlvbiBicmFuZChzaXplID0gMTYpOiBzdHJpbmcge1xuICByZXR1cm4gYDxzdmcgY2xhc3M9XCJpYyBicmFuZG1hcmtcIiB3aWR0aD1cIiR7c2l6ZX1cIiBoZWlnaHQ9XCIke3NpemV9XCIgdmlld0JveD1cIjAgMCAyMCAyMFwiIGZpbGw9XCJjdXJyZW50Q29sb3JcIiBhcmlhLWhpZGRlbj1cInRydWVcIj5gXG4gICAgKyAnPGNpcmNsZSBjeD1cIjQuNlwiIGN5PVwiNC42XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1LjRcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+J1xuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTUuNFwiIGN5PVwiMTBcIiByPVwiMS41XCIvPidcbiAgICArICc8Y2lyY2xlIGN4PVwiNC42XCIgY3k9XCIxNS40XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjE1LjRcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxNS40XCIgY3k9XCIxNS40XCIgcj1cIjEuNVwiLz4nXG4gICAgKyAnPC9zdmc+Jztcbn1cblxuLyoqIOe6uOaEn+W8ueWxguWkjeeUqOmdouadv+eahOWQjOS4gOWllyAyMMOXMjAg5Zu+5qCHICovXG5leHBvcnQgZnVuY3Rpb24gaWNvbkh0bWwobmFtZTogc3RyaW5nLCBzaXplID0gMTYpOiBzdHJpbmcge1xuICByZXR1cm4gaWNvbihuYW1lLCBzaXplKTtcbn1cblxuLyog5a6/5Li777yI5bqV5qCPIC8g5bKbIC8g6LS06L65IC8g6JC954K55o+Q56S6IC8g57q454mH77yJ5Lmf55So5ZCM5LiA5aWX5Zu+5b2i77yM6YG/5YWNIEx1Y2lkZSDkuI7pnaLmnb/ph4zkuKTlia/ohLggKi9cbmV4cG9ydCBmdW5jdGlvbiBicmFuZEh0bWwoc2l6ZSA9IDE2KTogc3RyaW5nIHtcbiAgcmV0dXJuIGJyYW5kKHNpemUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybUljb25IdG1sKGtpbmQ6IHN0cmluZywgc2l6ZSA9IDEyKTogc3RyaW5nIHtcbiAgcmV0dXJuIGljb24oSUNPTlNba2luZF0gPyBraW5kIDogJ2dyaXAnLCBzaXplKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVudHJ5R2x5cGhIdG1sKGU6IEJ6SG9tZUVudHJ5LCBzaXplID0gMTcpOiBzdHJpbmcge1xuICBjb25zdCBuYW1lID0gRU5UUllfSUNPTltlLmlkXSB8fCAoZS5pY29uICYmIElDT05TW2UuaWNvbl0gPyBlLmljb24gOiAnJyk7XG4gIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCBzaXplKTtcbiAgcmV0dXJuIGA8c3BhbiBkYXRhLWJ6LWx1Y2lkZT1cIiR7ZXNjYXBlQXR0cihlLmljb24gfHwgJ2JveCcpfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5gO1xufVxuXG5leHBvcnQgY2xhc3MgUGFuZWwge1xuICByb290OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFwaTogUGFuZWxBcGk7XG4gIHByaXZhdGUgaG9zdExhYmVsID0gJ+a1rueqlyc7XG4gIHByaXZhdGUgaG9zdEtpbmQgPSAnZmxvYXQnO1xuICBwcml2YXRlIGNvcHlOYW1lID0gJ+mdouadvyc7XG4gIC8qKiDlhaXlj6PliJfooajnmoTmu5rliqjkvY3nva7vvJrlvaLmgIHliIfmjaLlj6rmkKwgRE9N77yM5LiN6K+l5Zue5Yiw6aG26YOoICovXG4gIHByaXZhdGUgbGlzdFNjcm9sbCA9IDA7XG4gIC8qKiDml7bpl7Tnur/mu5rliqjkvY3nva7vvIzlkIznkIYgKi9cbiAgcHJpdmF0ZSB0bFNjcm9sbCA9IDA7XG4gIC8qKiDkuKTmoI/mr5TkvovvvJowLjLigJMwLjjvvIzpu5jorqQgNDYlICovXG4gIHByaXZhdGUgc3BsaXQgPSBpbml0aWFsU3BsaXQoKTtcbiAgcHJpdmF0ZSBmb3JtTWVudTogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmb3JtTWVudVRyaWdnZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgb25Eb2NDbGljayA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZURvY0NsaWNrKGUpO1xuICBwcml2YXRlIG9uRG9jS2V5ID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlRG9jS2V5KGUpO1xuICBwcml2YXRlIG9uU3BsaXRNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5kcmFnU3BsaXQoZSk7XG4gIHByaXZhdGUgb25TcGxpdFVwID0gKCk6IHZvaWQgPT4gdGhpcy5lbmRTcGxpdERyYWcoKTtcbiAgcHJpdmF0ZSBzcGxpdEJvZHk6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBpOiBQYW5lbEFwaSkge1xuICAgIHRoaXMuYXBpID0gYXBpO1xuICAgIHRoaXMuY29weU5hbWUgPSBhcGkuY29weU5hbWUgfHwgJ+mdouadvyc7XG4gIH1cblxuICAvKiog5bu65qC577yI5bmC562J77yJ77yb6L+U5Zue5YaF5a655qC5ICovXG4gIGVuc3VyZSgpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMucm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnJvb3Q7XG4gICAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJvb3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaG9zdCc7XG4gICAgcm9vdC5pbm5lckhUTUwgPSB0aGlzLmZyYW1lSHRtbCgpO1xuICAgIHRoaXMucm9vdCA9IHJvb3Q7XG4gICAgdGhpcy5iaW5kKHJvb3QpO1xuICAgIHRoaXMucmVuZGVyKCk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLm9uRG9jQ2xpY2spO1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uRG9jS2V5KTtcbiAgICByZXR1cm4gcm9vdDtcbiAgfVxuXG4gIC8qKiDlt7Llu7rlpb3nmoTmoLnvvIjlj6/og73kuI3lnKggRE9NIOmHjO+8iSAqL1xuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5yb290O1xuICB9XG5cbiAgcHJpdmF0ZSBwYW5lbEVsKCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJykgPz8gbnVsbDtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgdGhpcy5lbmRTcGxpdERyYWcoKTtcbiAgICB0aGlzLmFwaS5kZXN0cm95Py4oKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25Eb2NDbGljayk7XG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMub25Eb2NLZXkpO1xuICAgIHRoaXMucm9vdD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5yb290ID0gbnVsbDtcbiAgfVxuXG4gIHNldEhvc3RMYWJlbChsYWJlbDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5ob3N0TGFiZWwgPSBsYWJlbDtcbiAgICB0aGlzLmhvc3RLaW5kID0gdGhpcy5ob3N0S2luZCB8fCAnZmxvYXQnO1xuICAgIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLWZuYW1lJykuZm9yRWFjaCgoZWwpID0+IHtcbiAgICAgIGVsLnRleHRDb250ZW50ID0gbGFiZWw7XG4gICAgfSk7XG4gIH1cblxuICAvKiog5b2T5YmN5b2i5oCB77ya5ZCM5q2l5b2i5oCB6IO25ZuK44CB5LiL5ouJ5b2T5YmN6aG544CB5aS06YOo5b2i5oCB5Zu+5qCHICovXG4gIHNldEhvc3Qoa2luZDogc3RyaW5nLCBsYWJlbDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgdGhpcy5ob3N0S2luZCA9IGtpbmQ7XG4gICAgdGhpcy5zZXRIb3N0TGFiZWwobGFiZWwpO1xuICAgIGNvbnN0IGdseXBoID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1nbHlwaF0nKTtcbiAgICBpZiAoZ2x5cGgpIGdseXBoLmlubmVySFRNTCA9IGljb24oSUNPTlNba2luZF0gPyBraW5kIDogJ2xheW91dCcsIDE0KTtcbiAgICBpZiAodGhpcy5mb3JtTWVudSkgdGhpcy5zeW5jTWVudUN1cnJlbnQoKTtcbiAgfVxuXG4gIC8qKiDorr7nva7ph4zjgIzlpI3kvY0gNDYl44CN55SoICovXG4gIHJlc2V0U3BsaXQoKTogdm9pZCB7XG4gICAgdGhpcy5zcGxpdCA9IERFRkFVTFRfU1BMSVQ7XG4gICAgdGhpcy5hcHBseVNwbGl0KCk7XG4gICAgdHJ5IHtcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOS4jeaMgeS5heS5n+S4jeW9seWTjeW9k+WJjeS8muivnSAqL1xuICAgIH1cbiAgfVxuXG4gIHNldENvcHlOYW1lKG5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuY29weU5hbWUgPSBuYW1lO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseVNwbGl0KCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wLWJvZHknKTtcbiAgICBjb25zdCBzcGxpdCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtc3BsaXQnKTtcbiAgICBpZiAoIWJvZHkpIHJldHVybjtcbiAgICBib2R5LnN0eWxlLnNldFByb3BlcnR5KCctLWJ6aG0tcC1sZWZ0JywgYCR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JWApO1xuICAgIGlmIChzcGxpdCkge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZCh0aGlzLnNwbGl0ICogMTAwKTtcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZW5vdycsIFN0cmluZyhwY3QpKTtcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZXRleHQnLCBg5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVgKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0U3BsaXQoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgY29uc3QgYm9keSA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtYm9keScpO1xuICAgIGNvbnN0IHNwbGl0ID0gZS5jdXJyZW50VGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xuICAgIGlmICghYm9keSkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB0aGlzLnNwbGl0Qm9keSA9IGJvZHk7XG4gICAgc3BsaXQuY2xhc3NMaXN0LmFkZCgnYnpobS1wLXNwbGl0LS1kcmFnJyk7XG4gICAgYm9keS5jbGFzc0xpc3QuYWRkKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uU3BsaXRNb3ZlKTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uU3BsaXRVcCk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25TcGxpdFVwKTtcbiAgICB0aGlzLmRyYWdTcGxpdChlKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhZ1NwbGl0KGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcbiAgICBpZiAoIWJvZHkpIHJldHVybjtcbiAgICBjb25zdCBzdHlsZXMgPSBnZXRDb21wdXRlZFN0eWxlKGJvZHkpO1xuICAgIGNvbnN0IHBhZEwgPSBwYXJzZUZsb2F0KHN0eWxlcy5wYWRkaW5nTGVmdCkgfHwgMDtcbiAgICBjb25zdCBwYWRSID0gcGFyc2VGbG9hdChzdHlsZXMucGFkZGluZ1JpZ2h0KSB8fCAwO1xuICAgIGNvbnN0IGNvbnRlbnQgPSBib2R5LmNsaWVudFdpZHRoIC0gcGFkTCAtIHBhZFI7XG4gICAgaWYgKGNvbnRlbnQgPD0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IHJlY3QgPSBib2R5LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHggPSBlLmNsaWVudFggLSByZWN0LmxlZnQgLSBwYWRMO1xuICAgIGNvbnN0IG1pbiA9IDIwMCAvIGNvbnRlbnQ7XG4gICAgY29uc3QgbWF4ID0gKGNvbnRlbnQgLSAyNDAgLSAxNCkgLyBjb250ZW50O1xuICAgIGNvbnN0IG5leHQgPSBNYXRoLm1pbihNYXRoLm1heCh4IC8gY29udGVudCwgTWF0aC5tYXgobWluLCAwLjIpKSwgTWF0aC5taW4obWF4LCAwLjgpKTtcbiAgICB0aGlzLnNwbGl0ID0gbmV4dDtcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZW5kU3BsaXREcmFnKCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcbiAgICBjb25zdCBzcGxpdCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtc3BsaXQnKTtcbiAgICBpZiAoYm9keSkgYm9keS5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XG4gICAgc3BsaXQ/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcC1zcGxpdC0tZHJhZycpO1xuICAgIHRoaXMuc3BsaXRCb2R5ID0gbnVsbDtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25TcGxpdE1vdmUpO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25TcGxpdFVwKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vblNwbGl0VXApO1xuICAgIHRyeSB7XG4gICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShTUExJVF9LRVksIFN0cmluZyh0aGlzLnNwbGl0KSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9uU3BsaXRLZXkoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQge1xuICAgIGlmIChlLmtleSAhPT0gJ0Fycm93TGVmdCcgJiYgZS5rZXkgIT09ICdBcnJvd1JpZ2h0JykgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93TGVmdCcgPyAtMC4wMiA6IDAuMDI7XG4gICAgdGhpcy5zcGxpdCA9IE1hdGgubWluKDAuOCwgTWF0aC5tYXgoMC4yLCB0aGlzLnNwbGl0ICsgc3RlcCkpO1xuICAgIHRoaXMuYXBwbHlTcGxpdCgpO1xuICAgIHRyeSB7XG4gICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShTUExJVF9LRVksIFN0cmluZyh0aGlzLnNwbGl0KSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cbiAgICB9XG4gIH1cblxuICAvKiog6YeN5paw5riy5p+T77yI5rOo5YaM6KGo5Y+Y5YyWIC8g5pi+56S65pe277yJ44CC6YeN55S75YmN6K6w5L2P5rua5Yqo5L2N572u77ya5b2i5oCB5YiH5o2i5Y+q5pCsIERPTe+8jOS4jeivpeWbnuWIsOmhtumDqCAqL1xuICByZW5kZXIoKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBsaXN0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW50cmllcycpO1xuICAgIGlmICghbGlzdCkgcmV0dXJuO1xuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMuYXBpLmVudHJpZXMoKTtcbiAgICBjb25zdCBjb3VudCA9IGFsbC5sZW5ndGg7XG4gICAgY29uc3QgaG90ID0gYWxsLmZpbHRlcigoZSkgPT4gdGhpcy5hcGkuaG90Py4oZSkgPT09IHRydWUpLmxlbmd0aDtcbiAgICBjb25zdCBjbnQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1jb3VudD1cImVudHJpZXNcIl0nKTtcbiAgICBpZiAoY250KSBjbnQudGV4dENvbnRlbnQgPSBwYWQyKGNvdW50KTtcbiAgICBjb25zdCBtZXRhID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tbWV0YS10Jyk7XG4gICAgaWYgKG1ldGEpIG1ldGEudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6Pku4rlpKnmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XG4gICAgaWYgKCFjb3VudCkge1xuICAgICAgbGlzdC5pbm5lckhUTUwgPSB0aGlzLmVtcHR5SHRtbCgpO1xuICAgICAgbGlzdC5zY3JvbGxUb3AgPSAwO1xuICAgIH0gZWxzZSB7XG4gICAgICBsaXN0LmlubmVySFRNTCA9IGFsbC5tYXAoKGUpID0+IHRoaXMuZW50cnlIdG1sKGUpKS5qb2luKCcnKTtcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gdGhpcy5saXN0U2Nyb2xsO1xuICAgICAgZm9yIChjb25zdCByb3cgb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1lbnRyeS1pZF0nKSkpIHtcbiAgICAgICAgY29uc3QgaWQgPSByb3cuZGF0YXNldC5lbnRyeUlkIHx8ICcnO1xuICAgICAgICBjb25zdCBlbnRyeSA9IGFsbC5maW5kKChlKSA9PiBlLmlkID09PSBpZCk7XG4gICAgICAgIGNvbnN0IHNsb3QgPSByb3cucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVpYyBbZGF0YS1sdWNpZGVdJyk7XG4gICAgICAgIGlmIChlbnRyeSAmJiBzbG90KSBzZXRJY29uKHNsb3QsIHNsb3QuZGF0YXNldC5sdWNpZGUgfHwgZW50cnkuaWNvbiB8fCAnYm94Jyk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMucmVuZGVyVGltZWxpbmUocm9vdCwgaG90KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGltZWxpbmUocm9vdDogSFRNTEVsZW1lbnQsIGhvdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRsLWxpc3QnKTtcbiAgICBpZiAoIWxpc3QpIHJldHVybjtcbiAgICBjb25zdCBpdGVtczogUGFuZWxUaW1lbGluZUl0ZW1bXSA9IHRoaXMuYXBpLnRpbWVsaW5lPy4oKSA/PyAodGhpcy5hcGkucmVjZW50Py4oKSA/PyBbXSkubWFwKChyKSA9PiAoe1xuICAgICAgdGltZTogci50aW1lLFxuICAgICAgbmFtZTogci5lbnRyeS5uYW1lLFxuICAgICAgdGl0bGU6ICfmiZPlvIAnLFxuICAgICAgc3ViOiByLmVudHJ5LmRlc2MgfHwgJ+acgOi/keWKqOS9nCcsXG4gICAgICBjb2xvcjogci5lbnRyeS5jb2xvcixcbiAgICB9KSk7XG4gICAgY29uc3QgY291bnQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS10bC1jb3VudF0nKTtcbiAgICBpZiAoY291bnQpIGNvdW50LnRleHRDb250ZW50ID0gU3RyaW5nKGl0ZW1zLmxlbmd0aCk7XG4gICAgY29uc3QgbGl2ZSA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWxpdmVdJyk7XG4gICAgaWYgKGxpdmUpIGxpdmUudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6NgIDogJ+ayoeacieWKqOmdmSc7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHtcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gJzxkaXYgY2xhc3M9XCJiemhtLXRsLWVtcHR5XCI+6L+Y5rKh5pyJ5Yqo5L2cPGJyPjxzcGFuPuaJk+W8gOW3pui+ueS7u+aEj+WFpeWPo++8jOWKqOS9nOS8muWHuueOsOWcqOi/memHjDwvc3Bhbj48L2Rpdj4nO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBodG1sOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBsYXN0RGF5ID0gJyc7XG4gICAgZm9yIChjb25zdCBpdCBvZiBpdGVtcykge1xuICAgICAgaWYgKGl0LmRheSAmJiBpdC5kYXkgIT09IGxhc3REYXkpIHtcbiAgICAgICAgbGFzdERheSA9IGl0LmRheTtcbiAgICAgICAgLyog6aG26YOo5bey57uP5YaZ5LqG44CM5LuK5aSpIE4g5Lu244CN77yM5LuK5aSp5LiN5YaN6YeN5aSN5pel5aS077yb5Y+q5pyJ5pio5aSp5Y+K5pu05pep5omN5omT5YiG6ZqUICovXG4gICAgICAgIGlmIChpdC5kYXkgIT09ICfku4rlpKknKSB7XG4gICAgICAgICAgY29uc3QgbiA9IGl0ZW1zLmZpbHRlcigoeCkgPT4geC5kYXkgPT09IGl0LmRheSkubGVuZ3RoO1xuICAgICAgICAgIGh0bWwucHVzaChgPGRpdiBjbGFzcz1cImJ6aG0tdGwtZGF5XCI+PHNwYW4+JHtlc2NhcGVIdG1sKGl0LmRheSl9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1tb25vXCI+JHtufSDku7Y8L3NwYW4+PC9kaXY+YCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGh0bWwucHVzaCh0aGlzLnRpbWVsaW5lSXRlbUh0bWwoaXQpKTtcbiAgICB9XG4gICAgbGlzdC5pbm5lckhUTUwgPSBodG1sLmpvaW4oJycpO1xuICAgIGxpc3Quc2Nyb2xsVG9wID0gdGhpcy50bFNjcm9sbDtcbiAgfVxuXG4gIHByaXZhdGUgdGltZWxpbmVJdGVtSHRtbChpdDogUGFuZWxUaW1lbGluZUl0ZW0pOiBzdHJpbmcge1xuICAgIGNvbnN0IGNvbG9yID0gaXQuY29sb3IgfHwgJ3ZhcigtLWFjY2VudCknO1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtaXRlbVwiIHN0eWxlPVwiLS1jOiR7ZXNjYXBlQXR0cihjb2xvcil9XCI+YFxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLXRsLXRpbWVcIj4ke2VzY2FwZUh0bWwoaXQudGltZSl9PC9zcGFuPmBcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnpobS10bC1ub2RlXCI+PGk+PC9pPjwvc3Bhbj4nXG4gICAgICArICc8ZGl2IGNsYXNzPVwiYnpobS10bC1tYWluXCI+J1xuICAgICAgKyBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtdGl0bGVcIj48c3BhbiBjbGFzcz1cImJ6aG0tdGwtZW5cIj4ke2VzY2FwZUh0bWwoaXQubmFtZSl9PC9zcGFuPiAke2VzY2FwZUh0bWwoaXQudGl0bGUpfTwvZGl2PmBcbiAgICAgICsgYDxkaXYgY2xhc3M9XCJiemhtLXRsLXN1YlwiPiR7ZXNjYXBlSHRtbChpdC5zdWIpfTwvZGl2PmBcbiAgICAgICsgJzwvZGl2PjwvZGl2Pic7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWGhemDqCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBmcmFtZUh0bWwoKTogc3RyaW5nIHtcbiAgICBjb25zdCBwY3QgPSBNYXRoLnJvdW5kKHRoaXMuc3BsaXQgKiAxMDApO1xuICAgIHJldHVybiBgXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wYW5lbFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1ncmlwXCIgcm9sZT1cImJ1dHRvblwiIGFyaWEtbGFiZWw9XCLmi5bliqjliIfmjaLlgZzpnaDlvaLmgIFcIiB0aXRsZT1cIuaLluWKqO+8mua1rueqlyAvIOW3puagj+mhtSAvIOWPs+agj+mhtSAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym1wiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1ncmlwLWJhclwiPjwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWhlYWRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS13ZWVrXCIgcm9sZT1cImdyb3VwXCIgYXJpYS1sYWJlbD1cIui/keS4g+WkqVwiPiR7dGhpcy53ZWVrSHRtbCgpfTwvZGl2PlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1oZWFkLWRpdlwiPjwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZGF0ZVwiPiR7dGhpcy5kYXRlVGV4dCgpfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1oZWFkLWFjdHNcIj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2JcIiBkYXRhLWZvcm0tbWVudSBhcmlhLWhhc3BvcHVwPVwibGlzdGJveFwiIGFyaWEtZXhwYW5kZWQ9XCJmYWxzZVwiIGFyaWEtbGFiZWw9XCLliIfmjaLlvaLmgIFcIiB0aXRsZT1cIuWIh+aNouW9ouaAgVwiPjxzcGFuIGRhdGEtZm9ybS1nbHlwaD4ke2ljb24oSUNPTlNbdGhpcy5ob3N0S2luZF0gPyB0aGlzLmhvc3RLaW5kIDogJ2xheW91dCcsIDE0KX08L3NwYW4+PC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiXCIgZGF0YS1ob21lLWNvcHkgYXJpYS1sYWJlbD1cIuWkjeWItumdouadv1wiIHRpdGxlPVwi5aSN5Yi26Z2i5p2/XCI+JHtpY29uKCdjb3B5JywgMTQpfTwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWljYlwiIGRhdGEtc2V0dGluZ3Mtb3BlbiBhcmlhLWhhc3BvcHVwPVwiZGlhbG9nXCIgYXJpYS1sYWJlbD1cIuiuvue9rlwiIHRpdGxlPVwi6K6+572uXCI+JHtpY29uKCdnZWFyJywgMTQpfTwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWljYlwiIGRhdGEtaG9tZS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCIgdGl0bGU9XCLlhbPpl61cIj4ke2ljb24oJ3gnLCAxNCl9PC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wLWJvZHlcIiBzdHlsZT1cIi0tYnpobS1wLWxlZnQ6JHsodGhpcy5zcGxpdCAqIDEwMCkudG9GaXhlZCgyKX0lXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZW50cmllcy1jb2wgYnpobS1wLWVudHJpZXNcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWNvbC1oZWFkXCI+XG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7lhaXlj6M8L3NwYW4+XG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1jbnRcIiBkYXRhLWNvdW50PVwiZW50cmllc1wiPjAwPC9zcGFuPlxuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLXNtXCIgZGF0YS1hZGQgYXJpYS1oYXNwb3B1cD1cImRpYWxvZ1wiIGFyaWEtbGFiZWw9XCLmt7vliqDlhaXlj6NcIiB0aXRsZT1cIua3u+WKoOWFpeWPo1wiPiR7aWNvbigncGx1cycsIDEzKX08L2J1dHRvbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZW50cmllc1wiIGFyaWEtbGFiZWw9XCLlhaXlj6NcIj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1ldGFcIj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXRkb3RzXCI+PGk+PC9pPjxpPjwvaT48aT48L2k+PC9zcGFuPlxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tbWV0YS10XCI+5LuK5aSp6L+Y5rKh5pyJ5Yqo6Z2ZPC9zcGFuPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcC1zcGxpdFwiIHJvbGU9XCJzZXBhcmF0b3JcIiBhcmlhLW9yaWVudGF0aW9uPVwidmVydGljYWxcIiBhcmlhLWxhYmVsPVwi5YiG6YWN5YWl5Y+j5LiO5pe26Ze057q/55qE5a695bqmXCIgYXJpYS12YWx1ZW1pbj1cIjIwXCIgYXJpYS12YWx1ZW1heD1cIjgwXCIgYXJpYS12YWx1ZW5vdz1cIiR7cGN0fVwiIGFyaWEtdmFsdWV0ZXh0PVwi5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVcIiB0YWJpbmRleD1cIjBcIiB0aXRsZT1cIuaLluWKqOWIhumFjeS4pOagj+WuveW6piDCtyDlj4zlh7vlpI3kvY1cIj48aT48L2k+PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcC10bFwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtY2FyZFwiPlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS10bC1oZWFkXCI+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuaXtumXtOe6vzwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tdGwtY250XCI+5LuK5aSpIDxiIGRhdGEtdGwtY291bnQ+MDwvYj4g5Lu2PC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS10bC1saXZlXCI+PHNwYW4gY2xhc3M9XCJiemhtLXRkb3RzXCI+PGk+PC9pPjxpPjwvaT48aT48L2k+PC9zcGFuPjxzcGFuIGRhdGEtdGwtbGl2ZT7msqHmnInliqjpnZk8L3NwYW4+PC9zcGFuPlxuICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtc2Nyb2xsXCI+PGRpdiBjbGFzcz1cImJ6aG0tdGwtbGlzdFwiPjwvZGl2PjwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS10bC1mb290XCI+PHNwYW4+5Y+q6K6w5Yqo5L2c77yM5LiN5pCs5YaF5a65PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1tb25vXCI+TDIgwrcg5Yqo5L2c57qnPC9zcGFuPjwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1uYXJyb3dcIj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbnotc2VsXCIgZGF0YS1mb3JtLW1lbnUgYXJpYS1oYXNwb3B1cD1cImxpc3Rib3hcIiBhcmlhLWV4cGFuZGVkPVwiZmFsc2VcIiB0aXRsZT1cIuWIh+aNouW9ouaAgVwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuW9oiDmgIE8L3NwYW4+PGIgY2xhc3M9XCJiemhtLWZuYW1lXCI+JHtlc2NhcGVIdG1sKHRoaXMuaG9zdExhYmVsKX08L2I+JHtpY29uKCdjaGV2RG93bicsIDExKX1cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1uei1oaW50XCI+5ouW5L2P6aG26YOo5qiq5p2g77yM5Y+v5YGc6Z2g5Yiw5Lu75oSP6JC954K5PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+YDtcbiAgfVxuXG4gIC8qKiDov5EgNyDlpKnlgJLmjpLvvJrku4rlpKnlnKjmnIDlt6bvvIzlvoDlj7Potorml6nvvIhieiDpppbpobXlkIzmrL7vvJvku4rlpKnnlKjloqjlnZfmoIforrDvvIkgKi9cbiAgcHJpdmF0ZSB3ZWVrSHRtbCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSArPSAxKSB7XG4gICAgICBjb25zdCBkID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gaSk7XG4gICAgICBjb25zdCB3ZCA9IFdFRUtEQVlTWyhkLmdldERheSgpICsgNikgJSA3XTtcbiAgICAgIGNvbnN0IGtleSA9IGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIoZC5nZXREYXRlKCkpfWA7XG4gICAgICBjb25zdCB0b2RheSA9IGkgPT09IDA7XG4gICAgICBvdXQucHVzaChcbiAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS13ayR7dG9kYXkgPyAnIGJ6aG0td2stLXNlbCcgOiAnJ31cImBcbiAgICAgICAgKyBgIGRhdGEtZGF5PVwiJHtrZXl9XCIgYXJpYS1wcmVzc2VkPVwiJHt0b2RheX1cIiBhcmlhLWxhYmVsPVwiJHt0b2RheSA/ICfku4rlpKknIDogYOWRqCR7d2R9YH1cIj5gXG4gICAgICAgICsgYDxzcGFuPiR7d2R9PC9zcGFuPjxiPiR7cGFkMihkLmdldERhdGUoKSl9PC9iPjwvYnV0dG9uPmAsXG4gICAgICApO1xuICAgIH1cbiAgICByZXR1cm4gb3V0LmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBkYXRlVGV4dCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3Qgd2QgPSBXRUVLREFZU1sobm93LmdldERheSgpICsgNikgJSA3XTtcbiAgICByZXR1cm4gYCR7bm93LmdldEZ1bGxZZWFyKCl9LiR7cGFkMihub3cuZ2V0TW9udGgoKSArIDEpfS4ke3BhZDIobm93LmdldERhdGUoKSl9IGBcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1kaW1cIj7lkagke3dkfTwvc3Bhbj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBmbG93RGF0ZVRleHQoKTogc3RyaW5nIHtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIHJldHVybiBgJHtwYWQyKG5vdy5nZXRNb250aCgpICsgMSl9IC8gJHtwYWQyKG5vdy5nZXREYXRlKCkpfWA7XG4gIH1cblxuICBwcml2YXRlIGVudHJ5SWNvbihlOiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gICAgY29uc3QgbmFtZSA9IEVOVFJZX0lDT05bZS5pZF0gfHwgKGUuaWNvbiAmJiBJQ09OU1tlLmljb25dID8gZS5pY29uIDogJycpO1xuICAgIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCAxNyk7XG4gICAgcmV0dXJuIGA8c3BhbiBkYXRhLWx1Y2lkZT1cIiR7ZXNjYXBlQXR0cihlLmljb24gfHwgJ2JveCcpfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnRyeUh0bWwoZTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICAgIGNvbnN0IGRpbSA9IHRoaXMuYXBpLmRpbT8uKGUpID09PSB0cnVlO1xuICAgIGNvbnN0IGJhZGdlID0gdGhpcy5hcGkuYmFkZ2U/LihlKSB8fCAnJztcbiAgICBjb25zdCBob3QgPSB0aGlzLmFwaS5ob3Q/LihlKSA9PT0gdHJ1ZTtcbiAgICBjb25zdCBjb2xvciA9IGUuY29sb3IgfHwgJ3ZhcigtLWFjY2VudCknO1xuICAgIHJldHVybiBgXG4gICAgICA8ZGl2IHJvbGU9XCJidXR0b25cIiB0YWJpbmRleD1cIjBcIiBjbGFzcz1cImJ6aG0tZXJvdyR7ZGltID8gJyBiemhtLWVyb3ctLWRpbScgOiAnJ31cIiBkYXRhLWVudHJ5LWlkPVwiJHtlc2NhcGVBdHRyKGUuaWQpfVwiIHRpdGxlPVwiJHtlc2NhcGVBdHRyKGUuZGVzYyB8fCBlLm5hbWUpfVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZG90JHtob3QgPyAnIGJ6aG0tZG90LS1vbicgOiAnJ31cIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1laWNcIiBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlQXR0cihjb2xvcil9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+JHt0aGlzLmVudHJ5SWNvbihlKX08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbm1cIj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+XG4gICAgICAgICR7YmFkZ2UgPyBgPHNwYW4gY2xhc3M9XCJiemhtLWVjdFwiPiR7ZXNjYXBlSHRtbChiYWRnZSl9PC9zcGFuPmAgOiAnJ31cbiAgICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIHJlY2VudEh0bWwocjogUGFuZWxSZWNlbnQpOiBzdHJpbmcge1xuICAgIGNvbnN0IGUgPSByLmVudHJ5O1xuICAgIGNvbnN0IGNvbG9yID0gZS5jb2xvciB8fCAndmFyKC0tYWNjZW50KSc7XG4gICAgY29uc3QgaW5uZXIgPSBFTlRSWV9JQ09OW2UuaWRdIHx8IChlLmljb24gJiYgSUNPTlNbZS5pY29uXSA/IGUuaWNvbiA6ICcnKTtcbiAgICBjb25zdCBpYyA9IGlubmVyID8gaWNvbihpbm5lciwgMTQpIDogYDxzcGFuIGRhdGEtbHVjaWRlPVwiJHtlc2NhcGVBdHRyKGUuaWNvbiB8fCAnYm94Jyl9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPmA7XG4gICAgcmV0dXJuIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tcnJvd1wiIGRhdGEtcmVjZW50LWlkPVwiJHtlc2NhcGVBdHRyKGUuaWQpfVwiIHRpdGxlPVwi5omT5byAJHtlc2NhcGVBdHRyKGUubmFtZSl9XCI+YFxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLXJpY1wiIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVBdHRyKGNvbG9yKX1cIiBhcmlhLWhpZGRlbj1cInRydWVcIj4ke2ljfTwvc3Bhbj5gXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tcm5tXCI+JHtlc2NhcGVIdG1sKGUubmFtZSl9PC9zcGFuPmBcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1ydG1cIj4ke2VzY2FwZUh0bWwoci50aW1lKX08L3NwYW4+PC9idXR0b24+YDtcbiAgfVxuXG4gIHByaXZhdGUgZW1wdHlIdG1sKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1lbXB0eVwiPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LWljXCI+JHticmFuZCgyMCl9PC9zcGFuPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LXRcIj7ov5jmsqHmnInlhaXlj6M8L3NwYW4+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktZFwiPuWcqOiuvue9rumHjOa3u+WKoOWFpeWPo++8jOaIluWuieijhSBieiDlkI7oh6rliqjmjqXlhaXjgII8L3NwYW4+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgYmluZChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGxpc3QgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbnRyaWVzJyk7XG4gICAgbGlzdD8uYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4ge1xuICAgICAgaWYgKGxpc3QuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy5saXN0U2Nyb2xsID0gbGlzdC5zY3JvbGxUb3A7XG4gICAgfSk7XG4gICAgY29uc3QgdGwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1saXN0Jyk7XG4gICAgdGw/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHtcbiAgICAgIGlmICh0bC5jbGllbnRIZWlnaHQgPiAwKSB0aGlzLnRsU2Nyb2xsID0gdGwuc2Nyb2xsVG9wO1xuICAgIH0pO1xuICAgIGNvbnN0IHNwbGl0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xuICAgIHNwbGl0Py5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB0aGlzLnN0YXJ0U3BsaXQoZSkpO1xuICAgIHNwbGl0Py5hZGRFdmVudExpc3RlbmVyKCdkYmxjbGljaycsICgpID0+IHRoaXMucmVzZXRTcGxpdCgpKTtcbiAgICBzcGxpdD8uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB0aGlzLm9uU3BsaXRLZXkoZSkpO1xuICAgIHRoaXMuYXBwbHlTcGxpdCgpO1xuICAgIHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXdrJykuZm9yRWFjaCgoZWwpID0+IHtcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICByb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS13aycpLmZvckVhY2goKHgpID0+IHtcbiAgICAgICAgICBjb25zdCBvbiA9IHggPT09IGVsO1xuICAgICAgICAgIHguY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS13ay0tc2VsJywgb24pO1xuICAgICAgICAgIHguc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBTdHJpbmcob24pKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgY29uc3Qgcm93ID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tZXJvdycpO1xuICAgICAgaWYgKCFyb3cpIHJldHVybjtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgcm93LmNsaWNrKCk7XG4gICAgICB9XG4gICAgfSk7XG4gICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jb3B5XScpKSB7XG4gICAgICAgIHRoaXMuYXBpLmR1cGxpY2F0ZT8uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkge1xuICAgICAgICB0aGlzLmFwaS5jbG9zZT8uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtc2V0dGluZ3Mtb3Blbl0nKSkge1xuICAgICAgICBjb25zdCBwYW5lbCA9IHRoaXMucGFuZWxFbCgpO1xuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLnNldHRpbmdzPy4ocGFuZWwpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLWFkZF0nKSkge1xuICAgICAgICBjb25zdCBwYW5lbCA9IHRoaXMucGFuZWxFbCgpO1xuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLmFkZD8uKHBhbmVsKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3QgdHJpZ2dlciA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1tZW51XScpO1xuICAgICAgaWYgKHRyaWdnZXIpIHtcbiAgICAgICAgdGhpcy50b2dnbGVGb3JtTWVudSh0cmlnZ2VyKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgcm93ID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1lbnRyeS1pZF0nKTtcbiAgICAgIGlmICghcm93KSByZXR1cm47XG4gICAgICBjb25zdCBpZCA9IHJvdy5kYXRhc2V0LmVudHJ5SWQgfHwgJyc7XG4gICAgICBjb25zdCBlbnRyeSA9IHRoaXMuYXBpLmVudHJpZXMoKS5maW5kKCh4KSA9PiB4LmlkID09PSBpZCk7XG4gICAgICBpZiAoZW50cnkpIHRoaXMuYXBpLnJ1bihlbnRyeSk7XG4gICAgfSk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOW9ouaAgeiPnOWNlSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSB0b2dnbGVGb3JtTWVudSh0cmlnZ2VyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmZvcm1NZW51ICYmIHRoaXMuZm9ybU1lbnVUcmlnZ2VyID09PSB0cmlnZ2VyKSB7XG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5vcGVuRm9ybU1lbnUodHJpZ2dlcik7XG4gIH1cblxuICBwcml2YXRlIG9wZW5Gb3JtTWVudSh0cmlnZ2VyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xuICAgIGNvbnN0IHNoYXBlcyA9IHNoYXBlc0ZvclVpKCk7XG4gICAgY29uc3QgbWVudSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIG1lbnUuY2xhc3NOYW1lID0gJ2J6aG0tZm1lbnUnO1xuICAgIG1lbnUuaWQgPSBgYnpobS1mbWVudS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDcpfWA7XG4gICAgbWVudS5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnbGlzdGJveCcpO1xuICAgIG1lbnUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WIh+aNouW9ouaAgScpO1xuICAgIG1lbnUuaW5uZXJIVE1MID1cbiAgICAgICc8ZGl2IGNsYXNzPVwiYnpobS1mbWVudS1oXCI+PHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuWIh+aNouW9ouaAgTwvc3Bhbj4nXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tY250XCI+JHtzaGFwZXMubGVuZ3RofTwvc3Bhbj5gXG4gICAgICArIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tZm1lbnUteFwiIGRhdGEtbWVudS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTIpfTwvYnV0dG9uPjwvZGl2PmBcbiAgICAgICsgJzxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWxpc3RcIj4nXG4gICAgICArIHNoYXBlcy5tYXAoKFtraW5kLCBsYWJlbF0pID0+IHtcbiAgICAgICAgY29uc3Qgb24gPSBraW5kID09PSB0aGlzLmhvc3RLaW5kO1xuICAgICAgICByZXR1cm4gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1mbWkke29uID8gJyBvbicgOiAnJ31cIiByb2xlPVwib3B0aW9uXCJgXG4gICAgICAgICAgKyBgIGFyaWEtc2VsZWN0ZWQ9XCIke29ufVwiIGRhdGEtbWVudS1mb3JtPVwiJHtraW5kfVwiPmBcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWljXCI+JHtpY29uKGtpbmQsIDE0KX08L3NwYW4+YFxuICAgICAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1mbWktblwiPiR7bGFiZWx9PC9zcGFuPmBcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWNcIj4ke2ljb24oJ2NoZWNrJywgMTIpfTwvc3Bhbj48L2J1dHRvbj5gO1xuICAgICAgfSkuam9pbignJylcbiAgICAgICsgJzwvZGl2PidcbiAgICAgICsgYDxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWZcIj4ke2ljb24oJ2dyaXAnLCAxMCl9PHNwYW4+5ouW5L2P6aG26YOo5qiq5p2g77yM5Lmf6IO955u05o6l5YGc6Z2gPC9zcGFuPjwvZGl2PmA7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChtZW51KTtcbiAgICB0aGlzLmZvcm1NZW51ID0gbWVudTtcbiAgICB0aGlzLmZvcm1NZW51VHJpZ2dlciA9IHRyaWdnZXI7XG4gICAgdHJpZ2dlci5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xuXG4gICAgY29uc3QgciA9IHRyaWdnZXIuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IG1lbnUub2Zmc2V0V2lkdGg7XG4gICAgY29uc3QgaCA9IG1lbnUub2Zmc2V0SGVpZ2h0O1xuICAgIGNvbnN0IHZ3ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudFdpZHRoO1xuICAgIGNvbnN0IHZoID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudEhlaWdodDtcbiAgICBjb25zdCBsZWZ0ID0gTWF0aC5taW4oTWF0aC5tYXgoMTAsIHIubGVmdCksIHZ3IC0gdyAtIDEwKTtcbiAgICBsZXQgdG9wID0gci50b3AgLSBoIC0gODtcbiAgICBpZiAodG9wIDwgMTApIHRvcCA9IE1hdGgubWluKHIuYm90dG9tICsgOCwgdmggLSBoIC0gMTApO1xuICAgIG1lbnUuc3R5bGUubGVmdCA9IGAke2xlZnR9cHhgO1xuICAgIG1lbnUuc3R5bGUudG9wID0gYCR7TWF0aC5tYXgoMTAsIHRvcCl9cHhgO1xuXG4gICAgY29uc3QgY3VyQnRuID0gbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pLm9uJykgfHwgbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJyk7XG4gICAgY3VyQnRuPy5mb2N1cygpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCB0aGlzLmNsb3NlRm9ybU1lbnVIYW5kbGVyLCB7IHBhc3NpdmU6IHRydWUgfSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIsIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgY2xvc2VGb3JtTWVudUhhbmRsZXIgPSAoKTogdm9pZCA9PiB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcblxuICBwcml2YXRlIGNsb3NlRm9ybU1lbnUoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XG4gICAgdGhpcy5mb3JtTWVudS5yZW1vdmUoKTtcbiAgICB0aGlzLmZvcm1NZW51ID0gbnVsbDtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlcik7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIpO1xuICAgIGlmICh0aGlzLmZvcm1NZW51VHJpZ2dlcikge1xuICAgICAgdHJ5IHtcbiAgICAgICAgdGhpcy5mb3JtTWVudVRyaWdnZXIuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ2ZhbHNlJyk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLyog6Kem5Y+R5Zmo5bey6ZqP6Z2i5p2/6ZSA5q+BICovXG4gICAgICB9XG4gICAgICB0aGlzLmZvcm1NZW51VHJpZ2dlciA9IG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzeW5jTWVudUN1cnJlbnQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XG4gICAgdGhpcy5mb3JtTWVudS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtbWVudS1mb3JtXScpLmZvckVhY2goKGVsKSA9PiB7XG4gICAgICBjb25zdCBvbiA9IGVsLmRhdGFzZXQubWVudUZvcm0gPT09IHRoaXMuaG9zdEtpbmQ7XG4gICAgICBlbC5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIG9uKTtcbiAgICAgIGVsLnNldEF0dHJpYnV0ZSgnYXJpYS1zZWxlY3RlZCcsIFN0cmluZyhvbikpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVEb2NDbGljayhlOiBNb3VzZUV2ZW50KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XG4gICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgY29uc3QgbWVudSA9IHRoaXMuZm9ybU1lbnU7XG4gICAgY29uc3QgaXRlbSA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtbWVudS1mb3JtXScpO1xuICAgIGlmIChpdGVtKSB7XG4gICAgICBjb25zdCBraW5kID0gaXRlbS5kYXRhc2V0Lm1lbnVGb3JtIHx8ICcnO1xuICAgICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgICBpZiAoa2luZCAmJiBraW5kICE9PSB0aGlzLmhvc3RLaW5kKSB0aGlzLmFwaS5wbGFjZT8uKGtpbmQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLW1lbnUtY2xvc2VdJykpIHtcbiAgICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAobWVudS5jb250YWlucyh0YXJnZXQpIHx8IHRhcmdldC5jbG9zZXN0KCdbZGF0YS1mb3JtLW1lbnVdJykpIHJldHVybjtcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlRG9jS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZm9ybU1lbnUpIHJldHVybjtcbiAgICBjb25zdCBpdGVtcyA9IEFycmF5LmZyb20odGhpcy5mb3JtTWVudS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJykpO1xuICAgIGlmICghaXRlbXMubGVuZ3RoKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudCBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgY29uc3QgYXQgPSBhY3RpdmUgPyBpdGVtcy5pbmRleE9mKGFjdGl2ZSkgOiAtMTtcbiAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicgfHwgZS5rZXkgPT09ICdBcnJvd1VwJykge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93RG93bicgPyAxIDogLTE7XG4gICAgICBjb25zdCBuZXh0ID0gYXQgPCAwID8gKHN0ZXAgPiAwID8gMCA6IGl0ZW1zLmxlbmd0aCAtIDEpIDogKGF0ICsgc3RlcCArIGl0ZW1zLmxlbmd0aCkgJSBpdGVtcy5sZW5ndGg7XG4gICAgICBpdGVtc1tuZXh0XT8uZm9jdXMoKTtcbiAgICB9XG4gIH1cbn1cblxuZnVuY3Rpb24gZXNjYXBlSHRtbChzOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHMpXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcbiAgICAucmVwbGFjZSgvPC9nLCAnJmx0OycpXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcbiAgICAucmVwbGFjZSgvJy9nLCAnJiMzOTsnKTtcbn1cblxuZnVuY3Rpb24gZXNjYXBlQXR0cihzOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gZXNjYXBlSHRtbChzKTtcbn1cbiIsICIvKipcbiAqIOWuv+S4u+euoeeQhuWZqO+8muaKiuWQjOS4gOS7veWFpeWPo+mdouadv++8iC5iei1ob21lLWhvc3TvvInlgZzpnaDliLAgT2JzaWRpYW4g5ZCE5aSE44CCXG4gKlxuICog5b2i5oCB77yaXG4gKiAgLSBmbG9hdCAgICAgIOiHqueUsea1rueql++8iOWPr+aLluWKqOOAgeWPr+e8qeaUvuOAgeS9jee9ruiusOW/hu+8iVxuICogIC0gbGVmdC9yaWdodCDljp/nlJ/kvqfovrnmoI/pobXvvIhJdGVtVmlldyBsZWFm77yM5Y+v6KKr5Y6f55Sf5ouW5Ye65p2l77yJXG4gKiAgLSB0YWIgICAgICAgIOWOn+eUn+agh+etvumhte+8iEl0ZW1WaWV3IGxlYWbvvIlcbiAqICAtIGRvY2sgICAgICAg5bqV6YOo5bel5YW35p2h77yIbWFjT1MgRG9jayDlvI/vvIlcbiAqICAtIGlzbGFuZCAgICAg6aG26YOo54G15Yqo5bKbXG4gKiAgLSBlZGdlLWxlZnQgLyBlZGdlLXJpZ2h0ICDkvqfmoI/lhbPpl63ml7bnmoTotLTovrnoh6rliqjmmL7pmpBcbiAqICAtIHJpYmJvbiAgICAg5bem5L6n5Zu+5qCH5Yy6XG4gKiAgLSBzdGF0dXMgICAgIOeKtuaAgeagj1xuICogIC0gaGVhZGVyICAgICDmoIfnrb7pobXlj7PkuIrop5Lmk43kvZzlm77moIfljLpcbiAqXG4gKiDmi5bliqjlhaXlj6PmmK/pnaLmnb/pobbpg6jmlbTmnaEgMTJweO+8iC5iemhtLWdyaXDvvInvvJrmi5bliqjml7bpgJDljLrpq5jkuq7vvIzmnb7miYvlsLHmkKzlrrbvvJtcbiAqIOaQrOWutuWPquenu+WKqOWQjOS4gOS4qiBET00g6IqC54K577yM5LiN6YeN5bu65YaF5a6544CCXG4gKi9cbmltcG9ydCB0eXBlIHsgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IE5vdGljZSwgUGxhdGZvcm0sIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi4vcmVnaXN0cnknO1xuaW1wb3J0IHR5cGUgeyBQYW5lbCB9IGZyb20gJy4uL3BhbmVsJztcbmltcG9ydCB7IGJyYW5kSHRtbCwgZW50cnlHbHlwaEh0bWwsIGZvcm1JY29uSHRtbCB9IGZyb20gJy4uL3BhbmVsJztcbmltcG9ydCB7IEhvbWVWaWV3IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IHR5cGUgSG9zdEtpbmQgPVxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcbiAgfCAnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UtbGVmdCcgfCAnZWRnZS1yaWdodCdcbiAgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic7XG5cbmV4cG9ydCBjb25zdCBLSU5EX05BTUU6IFJlY29yZDxIb3N0S2luZCwgc3RyaW5nPiA9IHtcbiAgZmxvYXQ6ICfmta7nqpcnLFxuICBsZWZ0OiAn5bem5qCP6aG1JyxcbiAgcmlnaHQ6ICflj7PmoI/pobUnLFxuICB0YWI6ICfmoIfnrb7pobUnLFxuICBib3R0b206ICflupXmoI8nLFxuICBpc2xhbmQ6ICfngbXliqjlspsnLFxuICAnZWRnZS1sZWZ0JzogJ+W3pui0tOi+uScsXG4gICdlZGdlLXJpZ2h0JzogJ+WPs+i0tOi+uScsXG4gIHJpYmJvbjogJ+Wbvuagh+WMuicsXG4gIHN0YXR1c2JhcjogJ+eKtuaAgeagjycsXG4gIGhlYWRlcjogJ+mhteecieWbvuaghycsXG59O1xuXG4vKiog5aSa5Lu95rWu56qX5Y+g5Zyo5LiA6LW35pe277yM5pyA6L+R56Kw6L+H55qE6YKj5Lu95Zyo5pyA5LiK6Z2i77yb5LiK6ZmQ5Y6L5Zyo5Y6f55Sf5by556qXIDUwIOS5i+S4iyAqL1xubGV0IGZsb2F0WiA9IDIwO1xuXG4vKiog5pen54mIIGRhdGEuanNvbiDph4znmoTlvaLmgIEgaWTvvIhkb2NrIC8gc3RhdHVz77yJ4oaSIOeOsOihjCBpZO+8jOivu+WIsOaXtumdmem7mOi/geenuyAqL1xuY29uc3QgTEVHQUNZX0tJTkQ6IFJlY29yZDxzdHJpbmcsIEhvc3RLaW5kPiA9IHtcbiAgZG9jazogJ2JvdHRvbScsXG4gIHN0YXR1czogJ3N0YXR1c2JhcicsXG59O1xuXG5pbnRlcmZhY2UgSG9zdERhdGEge1xuICBraW5kPzogSG9zdEtpbmQ7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbn1cblxuaW50ZXJmYWNlIERyb3Bab25lIHtcbiAga2luZDogSG9zdEtpbmQ7XG4gIHJlY3Q/OiBET01SZWN0O1xufVxuXG5leHBvcnQgY2xhc3MgSG9zdE1hbmFnZXIge1xuICBraW5kOiBIb3N0S2luZCA9ICdmbG9hdCc7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgcGFuZWw6IFBhbmVsO1xuICBwcml2YXRlIGNvcHlJZDogc3RyaW5nO1xuICBwcml2YXRlIGZsb2F0UG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmbG9hdFNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0UmVzaXplT2JzZXJ2ZXI6IFJlc2l6ZU9ic2VydmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZmxvYXRMYXllcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzaGVsZjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBnaG9zdDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkcmFnOiB7XG4gICAgcG9pbnRlcklkOiBudW1iZXI7XG4gICAgc3RhcnRYOiBudW1iZXI7XG4gICAgc3RhcnRZOiBudW1iZXI7XG4gICAgb3JpZ2luOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH07XG4gICAgc2l6ZTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9O1xuICAgIG1vdmVkOiBib29sZWFuO1xuICAgIGZyb21GbG9hdDogYm9vbGVhbjtcbiAgICBmcm9tQ29tcGFjdDogYm9vbGVhbjtcbiAgICBmcm9tVGFiSGVhZGVyOiBib29sZWFuO1xuICAgIHJvb3Q6IEhUTUxFbGVtZW50O1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIC8qKiDmoIfnrb7lpLQg4oaSIOWug+aJgOWxnueahCBsZWFm77yMd2luZG93IOe6p+aLpuaIquaXtueUqOadpeiupOOAjOi/meWdl+agh+etvuaYr+S4jeaYr+aIkeS7rOiHquW3seeahOOAjSAqL1xuICBwcml2YXRlIHRhYkhlYWRlckxlYXZlcyA9IG5ldyBXZWFrTWFwPEhUTUxFbGVtZW50LCBXb3Jrc3BhY2VMZWFmPigpO1xuICAvKiog5Y6f55Sf5qCH562+5ouW5ou95oum5oiq5Zmo77ya5Y+q6KaB6KOF5LiA5qyh77yMZGlzcG9zZSDml7bmkZjmjokgKi9cbiAgcHJpdmF0ZSB0YWJEcmFnR3VhcmQ6IHtcbiAgICBwb2ludGVyZG93bjogKGU6IFBvaW50ZXJFdmVudCkgPT4gdm9pZDtcbiAgICBtb3VzZWRvd246IChlOiBNb3VzZUV2ZW50KSA9PiB2b2lkO1xuICAgIGRyYWdzdGFydDogKGU6IERyYWdFdmVudCkgPT4gdm9pZDtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyb3BXYXNoRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJvcEhpbnRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgLyoqIOa1rueql+aLluWKqOaXtui3n+edgOaMh+mSiOeahOe6uOeJh++8iOWOn+WeiyBkZW1vIOmHjOmCo+W8oCA4NCDlsYLnmoTnurjvvIkgKi9cbiAgcHJpdmF0ZSBkcmFnUGFwZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZ1BhcGVyUmVjdDogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICAvKiog57yp55Wl5b2i5oCB54K55Ye75YW85L2c5ouW5Yqo77ya5ouW5a6M55qEIGNsaWNrIOimgeWQnuaOie+8jOWIq+WPiOWxleW8gOa1rueqlyAqL1xuICBwcml2YXRlIHN1cHByZXNzQ2xpY2tVbnRpbCA9IDA7XG4gIHByaXZhdGUgYm90dG9tRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNsYW5kRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZWRnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVkZ2VDbG9zZVRpbWVyID0gMDtcbiAgcHJpdmF0ZSByaWJib25FbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGF0dXNiYXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBoZWFkZXJWaWV3cyA9IG5ldyBTZXQ8dW5rbm93bj4oKTtcbiAgcHJpdmF0ZSBoZWFkZXJBY3Rpb25zOiBIVE1MRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlc2NIYW5kbGVyOiAoKGU6IEtleWJvYXJkRXZlbnQpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG4gIC8qKiDnvKnnlaXlvaLmgIHvvIjlupXmoI8gLyDlspsgLyDlm77moIfljLogLyDnirbmgIHmoI8gLyDpobXnnInvvInngrnlvIDml7bmjILlnKjop6blj5Hnianml4HnmoTlrozmlbTpnaLmnb8gKi9cbiAgcHJpdmF0ZSBwb3BFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwb3BLaW5kOiBIb3N0S2luZCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBvcE91dHNpZGU6ICgoZTogUG9pbnRlckV2ZW50KSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuICAvKiog5o2i5b2i5oCB57q454mH77ya6L+e54K55Lik5LiL5pe25ZCO5LiA5qyh5L2c5bqf5YmN5LiA5qyhICovXG4gIHByaXZhdGUgbW9ycGhUb2tlbiA9IDA7XG4gIHByaXZhdGUgbW9ycGhFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihwbHVnaW46IEJ6SG9tZVBsdWdpbiwgcGFuZWw6IFBhbmVsLCBjb3B5SWQ6IHN0cmluZykge1xuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIHRoaXMucGFuZWwgPSBwYW5lbDtcbiAgICB0aGlzLmNvcHlJZCA9IGNvcHlJZDtcbiAgICAvLyDmlrDlu7rlia/mnKzml7YgcmVzdG9yZSgpIOi/mOayoei3ke+8jOWFiOaKiuaMgeS5heWMlueahOS9jee9ri/lsLrlr7jmjqXkvY/vvJvlkKbliJkgc2hvd0Zsb2F0IOeahCBwZXJzaXN0IOS8muaKiuWug+WGmeWbniBudWxsXG4gICAgY29uc3QgZGF0YSA9IHBsdWdpbi5nZXRDb3B5RGF0YShjb3B5SWQpIGFzIEhvc3REYXRhO1xuICAgIGlmIChwbHVnaW4ucmVzdG9yZUZsb2F0KSB7XG4gICAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcbiAgICAgICAgdGhpcy5mbG9hdFBvcyA9IHsgeDogZGF0YS5mbG9hdC54LCB5OiBkYXRhLmZsb2F0LnkgfTtcbiAgICAgIH1cbiAgICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxuICAgICAgICAmJiBkYXRhLmZsb2F0U2l6ZS53ID49IDMwMCAmJiBkYXRhLmZsb2F0U2l6ZS5oID49IDI2MCkge1xuICAgICAgICB0aGlzLmZsb2F0U2l6ZSA9IHsgdzogZGF0YS5mbG9hdFNpemUudywgaDogZGF0YS5mbG9hdFNpemUuaCB9O1xuICAgICAgfVxuICAgIH1cbiAgICBjb25zdCByYXcgPSBTdHJpbmcoZGF0YT8ua2luZCB8fCAnJyk7XG4gICAgdGhpcy5raW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gKHJhdyB8fCAnZmxvYXQnKSkgYXMgSG9zdEtpbmQ7XG4gIH1cblxuICBwcml2YXRlIGdldCB2aWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi52aWV3VHlwZU9mKHRoaXMuY29weUlkKTtcbiAgfVxuXG4gIC8qKiDlk6rku73pnaLmnb/ooqvnorDov4fvvIzlkb3ku6TpnaLmnb/nmoQgcGxhY2Uvb3BlbiDlsLHkvZznlKjkuo7lk6rku70gKi9cbiAgcHJpdmF0ZSBtYXJrQWN0aXZlKCk6IHZvaWQge1xuICAgIHRoaXMucGx1Z2luLnNldEFjdGl2ZUNvcHkodGhpcy5jb3B5SWQpO1xuICB9XG5cbiAgcHJpdmF0ZSByYWlzZUZsb2F0KCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5mbG9hdExheWVyPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGlmIChmbG9hdFogPj0gNDQpIGZsb2F0WiA9IDIwO1xuICAgIHRoaXMuZmxvYXRMYXllci5zdHlsZS56SW5kZXggPSBTdHJpbmcoKytmbG9hdFopO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXQgYXBwKCk6IGFueSB7XG4gICAgcmV0dXJuIHRoaXMucGx1Z2luLmFwcDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOeUn+WRveWRqOacnyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDlkK/liqjmgaLlpI3vvJrlj6rmjILluLjpqbvlvaLmgIHvvIjlupXmoI8gLyDngbXliqjlspsgLyDotLTovrkgLyDlm77moIflhaXlj6PvvInvvIzlhoXlrrnkuI3oh6rliqjmiZPlvIAgKi9cbiAgYXN5bmMgcmVzdG9yZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkYXRhID0gdGhpcy5wbHVnaW4uZ2V0Q29weURhdGEodGhpcy5jb3B5SWQpIGFzIEhvc3REYXRhO1xuICAgIGlmICh0aGlzLnBsdWdpbi5yZXN0b3JlRmxvYXQpIHtcbiAgICAgIGlmIChkYXRhPy5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KSkge1xuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xuICAgICAgfVxuICAgICAgaWYgKGRhdGE/LmZsb2F0U2l6ZSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUudykgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLmgpXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XG4gICAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XG4gICAgICB9XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICBjb25zdCBraW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gcmF3KSBhcyBIb3N0S2luZCB8ICcnO1xuICAgIGlmICgha2luZCkgcmV0dXJuO1xuICAgIC8vIOahjOmdouWtmOeahCByaWJib24gLyDlupXmoI8gLyDotLTovrnvvIzlnKjnp7vliqjnq6/msqHmnInokL3ohJrngrnvvJvkuIvmrKHmiZPlvIDnm7TmjqXnu5nmta7nqpdcbiAgICBpZiAoUGxhdGZvcm0uaXNNb2JpbGUgJiYgIVsnZmxvYXQnLCAnbGVmdCcsICdyaWdodCcsICd0YWInXS5pbmNsdWRlcyhraW5kKSkge1xuICAgICAgdGhpcy5raW5kID0gJ2Zsb2F0JztcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5raW5kID0ga2luZCBhcyBIb3N0S2luZDtcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScpIHRoaXMubW91bnRCb3R0b20oKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJykgdGhpcy5tb3VudElzbGFuZCgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnKSB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLXJpZ2h0JykgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicpIHRoaXMubW91bnRSaWJib25FbnRyeSgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInKSB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG4gICAgLy8g6YeN5ZCv5ZCO5bi46am76Kem5Y+R54mp5Lmf6L276L276LW35LiA5qyh77yI5Y6f5Z6L6YeM55qEIGRvY2tSaXNlIC8gaXNsYW5kRHJvcCAvIHJhaWxJbiAvIHNwb3RQdWxzZe+8iVxuICAgIGlmICghWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSB0aGlzLmVudGVyKGtpbmQgYXMgSG9zdEtpbmQpO1xuICB9XG5cbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xuICBvcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5vcGVuRWRnZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICBjYXNlICdib3R0b20nOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgICAgdGhpcy5zaG93UG9wKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChvd25lciAmJiAob3duZXIgPT09ICdib3R0b20nIHx8IG93bmVyID09PSAnaXNsYW5kJyB8fCBvd25lciA9PT0gJ3JpYmJvbicgfHwgb3duZXIgPT09ICdzdGF0dXNiYXInIHx8IG93bmVyID09PSAnaGVhZGVyJykpIHtcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICB9XG5cbiAgaXNWaXNpYmxlKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGhpcy5mbG9hdExheWVyICYmIHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkge1xuICAgICAgcmV0dXJuIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ICE9PSAnbm9uZSc7XG4gICAgfVxuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5rWu56qXID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgc2hvd0Zsb2F0KCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGNvbnN0IGxheWVyID0gdGhpcy5lbnN1cmVGbG9hdExheWVyKCk7XG4gICAgbGF5ZXIuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgaWYgKCFyb290LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLXJlc2l6ZScpKSB7XG4gICAgICBjb25zdCBjb3JuZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XG4gICAgICBjb3JuZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtcmVzaXplJztcbiAgICAgIHJvb3QuYXBwZW5kQ2hpbGQoY29ybmVyKTtcbiAgICB9XG4gICAgbGF5ZXIuc3R5bGUuZGlzcGxheSA9ICcnO1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1mbG9hdCcpO1xuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1lbWJlZGRlZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnLCAnYnotaG9tZS1ob3N0LS1wb3AnKTtcbiAgICBpZiAodGhpcy5mbG9hdFNpemUpIHRoaXMuYXBwbHlGbG9hdFNpemUocm9vdCwgdGhpcy5kaXNwbGF5RmxvYXRTaXplKCkpO1xuICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5jbGFtcEZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpKTtcbiAgICBlbHNlIHtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgfVxuICAgIHRoaXMucmFpc2VGbG9hdCgpO1xuICAgIHRoaXMub2JzZXJ2ZUZsb2F0UmVzaXplKHJvb3QpO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdCgnZmxvYXQnLCBLSU5EX05BTUUuZmxvYXQpO1xuICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLmVudGVyKCdmbG9hdCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlRmxvYXQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcikgdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgdGhpcy5yZW1vdmVFc2MoKTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlRmxvYXRMYXllcigpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLmZsb2F0TGF5ZXI7XG4gICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBsYXllci5jbGFzc05hbWUgPSAnYnotaG9tZS1mbG9hdC1sYXllcic7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XG4gICAgdGhpcy5mbG9hdExheWVyID0gbGF5ZXI7XG4gICAgcmV0dXJuIGxheWVyO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseUZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHZvaWQge1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChwb3MueCl9cHhgO1xuICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChwb3MueSl9cHhgO1xuICB9XG5cbiAgLyoqIOemu+W8gOa1rueql+aXtua4heaOieiusOW/huWwuuWvuO+8muS+p+agjyAvIOagh+etvumhtSAvIOi0tOi+uemDveacieWQhOiHqueahCAxMDAlIOWuveW6pu+8jOS4jeiDveW4puedgCA4ODAg6L+b5Y67ICovXG4gIHByaXZhdGUgY2xlYXJGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gJyc7XG4gICAgcGFuZWwuc3R5bGUuaGVpZ2h0ID0gJyc7XG4gIH1cblxuICAvKiog5rWu56qX5bC65a+45oyJ6KeG5Y+j5pS25LiA5LiL77ya5qGM6Z2i5a2Y55qE5pivIDg0MMOXNjAw77yI5LiO5Y6f5Z6L5LiA6Ie077yJ77yM5omL5py6IDM5MCDlrr3kuI3og73nhafmkKwgKi9cbiAgcHJpdmF0ZSBkaXNwbGF5RmxvYXRTaXplKCk6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB7XG4gICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmZsb2F0U2l6ZSA/PyB7IHc6IDg0MCwgaDogNjAwIH07XG4gICAgY29uc3QgbWF4VyA9IE1hdGgubWF4KDMwMCwgd2luZG93LmlubmVyV2lkdGggLSAxNik7XG4gICAgY29uc3QgbWF4SCA9IE1hdGgubWF4KDI2MCwgd2luZG93LmlubmVySGVpZ2h0IC0gMTYpO1xuICAgIHJldHVybiB7IHc6IE1hdGgubWluKHNhdmVkLncsIG1heFcpLCBoOiBNYXRoLm1pbihzYXZlZC5oLCBtYXhIKSB9O1xuICB9XG5cbiAgLyoqIOiusOa1rueql+WwuuWvuO+8mnJlc2l6ZSDmiYvmn4TkvZznlKjlnKggLmJ6aG0tcGFuZWwg5LiK77yM5YaF6IGU5qC35byP5Lmf6JC95a6DICovXG4gIHByaXZhdGUgYXBwbHlGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQsIHNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSk6IHZvaWQge1xuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XG4gICAgcGFuZWwuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNpemUudyl9cHhgO1xuICAgIHBhbmVsLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoc2l6ZS5oKX1weGA7XG4gIH1cblxuICAvKiog55So5oi35ouW5Y+z5LiL6KeS5pS55bC65a+45ZCO6K6w5LiL5p2l77yb5Y+q5Zyo5rWu56qX5oCB5LiU5qGM6Z2i56uv6K6w77yM5bWM6L+b5L6n5qCPL+enu+WKqOerr+WFqOWxj+eahOS4jeeulyAqL1xuICBwcml2YXRlIG9ic2VydmVGbG9hdFJlc2l6ZShyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlcj8uZGlzY29ubmVjdCgpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XG4gICAgaWYgKHR5cGVvZiBSZXNpemVPYnNlcnZlciA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybjtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICBpZiAodGhpcy5raW5kICE9PSAnZmxvYXQnIHx8ICFyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHJldHVybjtcbiAgICAgIGlmICh3aW5kb3cuaW5uZXJXaWR0aCA8PSA3NjgpIHJldHVybjtcbiAgICAgIC8vIOeUqCBvZmZzZXRXaWR0aCAvIG9mZnNldEhlaWdodCDluIPlsYDlsLrlr7jvvJrlhaXlnLrliqjnlLvluKYgc2NhbGXvvIxnZXRCb3VuZGluZ0NsaWVudFJlY3Qg5Lya5oqKIDc2MCDph4/miJAgNzQ5XG4gICAgICBjb25zdCB3ID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRXaWR0aCk7XG4gICAgICBjb25zdCBoID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRIZWlnaHQpO1xuICAgICAgaWYgKHcgPCAzMDAgfHwgaCA8IDI2MCkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuZmxvYXRTaXplICYmIE1hdGguYWJzKHRoaXMuZmxvYXRTaXplLncgLSB3KSA8IDEgJiYgTWF0aC5hYnModGhpcy5mbG9hdFNpemUuaCAtIGgpIDwgMSkgcmV0dXJuO1xuICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHcsIGggfTtcbiAgICAgIHRoaXMucGVyc2lzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlci5vYnNlcnZlKHBhbmVsKTtcbiAgfVxuXG4gIC8qKiDmgaLlpI3orrDlv4bkvY3nva7ml7blpLnlm57op4blj6PvvJrmjaLov4fmmL7npLrlmaggLyDmlLnov4fnvKnmlL7lkI7vvIzml6flnZDmoIflj6/og73mlbTlnZfokL3lnKjlsY/luZXlpJYgKi9cbiAgcHJpdmF0ZSBjbGFtcEZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gICAgY29uc3QgciA9IHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IHIud2lkdGggfHwgODQwO1xuICAgIGNvbnN0IGggPSByLmhlaWdodCB8fCA2MDA7XG4gICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KDgsIHdpbmRvdy5pbm5lcldpZHRoIC0gdyAtIDgpO1xuICAgIGNvbnN0IG1heFkgPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJIZWlnaHQgLSBoIC0gOCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IE1hdGgubWluKE1hdGgubWF4KDgsIHBvcy54KSwgbWF4WCksXG4gICAgICB5OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueSksIG1heFkpLFxuICAgIH07XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDljp/nlJ/kvqfmoI8gLyDmoIfnrb7pobUgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBhc3luYyBvcGVuU2lkZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgbGV0IGxlYWYgPSBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYodGhpcy52aWV3VHlwZSwgc2lkZSwge1xuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgIH0pO1xuICAgIGlmICh0aGlzLmlzU3RhbGVMZWFmKGxlYWYpKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgICAgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZih0aGlzLnZpZXdUeXBlLCBzaWRlLCB7XG4gICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5raW5kID0gc2lkZTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBhc3luYyBvcGVuVGFiKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICAvLyDlj6rlpI3nlKjkuLvljLrln5/nmoTpppbpobXmoIfnrb7vvJvkvqfmoI/ph4zpgqPku73kuI3nrpfvvIjlkKbliJnjgIzmi5bliLDmoIfnrb7moI/jgI3kvJrmiorpnaLmnb/nlZnlnKjkvqfmoI/vvIlcbiAgICBsZXQgZXhpc3RpbmcgPSAodGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pXG4gICAgICAuZmluZCgobCkgPT4gdGhpcy5zaWRlT2YobCkgPT09IG51bGwpO1xuICAgIGlmIChleGlzdGluZyAmJiB0aGlzLmlzU3RhbGVMZWFmKGV4aXN0aW5nKSkge1xuICAgICAgZXhpc3RpbmcuZGV0YWNoKCk7XG4gICAgICBleGlzdGluZyA9IHVuZGVmaW5lZDtcbiAgICB9XG4gICAgY29uc3QgbGVhZjogV29ya3NwYWNlTGVhZiA9IGV4aXN0aW5nID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcbiAgICBlbHNlIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogdGhpcy52aWV3VHlwZSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMobGVhZik7XG4gICAgdGhpcy5raW5kID0gJ3RhYic7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCd0YWInLCBLSU5EX05BTUUudGFiKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog54Ot6YeN6L295ZCO5pen5o+S5Lu255WZ5LiL55qE5ZCM57G75Z6L6KeG5Zu+77yaaW5zdGFuY2VvZiDkuI3orqTvvIzlvpfmjaLkuIDkuKrnnJ/mraPlsZ7kuo7mnKzova7mj5Lku7bnmoTop4blm74gKi9cbiAgcHJpdmF0ZSBpc1N0YWxlTGVhZihsZWFmOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB8IHVuZGVmaW5lZCk6IGJvb2xlYW4ge1xuICAgIGlmICghbGVhZikgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgeyBnZXRWaWV3VHlwZT86ICgpID0+IHN0cmluZyB9IHwgbnVsbDtcbiAgICByZXR1cm4gdmlldz8uZ2V0Vmlld1R5cGU/LigpID09PSB0aGlzLnZpZXdUeXBlICYmICEodmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IHRoaXMudmlld1R5cGUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB9XG4gIH1cblxuICAvKiog6KeG5Zu+5omT5byA77ya6Z2i5p2/5qC55pCs6L+b6KeG5Zu+5a655ZmoICovXG4gIGF0dGFjaFRvVmlldyh2aWV3OiBIb21lVmlldyk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHZpZXcuY29udGVudEVsKSB2aWV3LmNvbnRlbnRFbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnKTtcbiAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvcCcpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgY29uc3QgbGVhZiA9ICh2aWV3IGFzIHVua25vd24gYXMgeyBsZWFmPzogV29ya3NwYWNlTGVhZiB9KS5sZWFmO1xuICAgIHRoaXMua2luZCA9IGxlYWYgPyAodGhpcy5zaWRlT2YobGVhZikgPz8gJ3RhYicpIDogJ3RhYic7XG4gICAgY29uc3QgaXNUYWIgPSB0aGlzLmtpbmQgPT09ICd0YWInO1xuICAgIC8vIOagh+etvumhteS4juS+p+agj+mhteeahOWuueWZqOeVmeeZveS4jeWQjO+8muagh+etvumhteeFp+edgOWOn+WeiyAucGFuZS0tdGFiIOeahCAyNC8zNi8xOCDkuI4gOTYwIOWxheS4rVxuICAgIHZpZXcuY29udGVudEVsLmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtdmlldy1jb250ZW50LS10YWInLCBpc1RhYik7XG4gICAgdmlldy5jb250ZW50RWwuY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS12aWV3LWNvbnRlbnQtLXNpZGUnLCAhaXNUYWIpO1xuICAgIGlmIChsZWFmKSB0aGlzLmJpbmRUYWJIZWFkZXIobGVhZik7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KHRoaXMua2luZCwgS0lORF9OQU1FW3RoaXMua2luZF0pO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgIHRoaXMuZW50ZXIodGhpcy5raW5kKTtcbiAgICBpZiAobGVhZiAmJiBpc1RhYikgdGhpcy5nbG93VGFiSGVhZGVyKGxlYWYpO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyoqIOinhuWbvuWFs+mXre+8iOeUqOaIt+eCuSDDlyAvIOaPkuS7tuWNuOi9ve+8ie+8mumdouadv+agueWFiOWvhOWtmO+8jOS4jemUgOavgSAqL1xuICBkZXRhY2hGcm9tVmlldyh2aWV3OiBIb21lVmlldyk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHZpZXcuY29udGVudEVsLmNvbnRhaW5zKHJvb3QpKSB0aGlzLmhpZGVQYW5lbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaWRlT2YobGVhZjogV29ya3NwYWNlTGVhZik6ICdsZWZ0JyB8ICdyaWdodCcgfCBudWxsIHtcbiAgICBjb25zdCBlbCA9IChsZWFmIGFzIHVua25vd24gYXMgeyBjb250YWluZXJFbD86IEhUTUxFbGVtZW50IH0pLmNvbnRhaW5lckVsO1xuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKSByZXR1cm4gJ2xlZnQnO1xuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtcmlnaHQtc3BsaXQnKSkgcmV0dXJuICdyaWdodCc7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlupXpg6ggRG9jayA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50Qm90dG9tKCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICh0aGlzLmJvdHRvbUVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGRvY2sgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBkb2NrLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbSc7XG4gICAgY29uc3QgZ3JpcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIGdyaXAudHlwZSA9ICdidXR0b24nO1xuICAgIGdyaXAuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWdyaXAnO1xuICAgIGdyaXAudGl0bGUgPSAn5ouW5Yqo5o2i5b2i5oCBJztcbiAgICBncmlwLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICfmi5bliqjmjaLlvaLmgIEnKTtcbiAgICBncmlwLmlubmVySFRNTCA9IGZvcm1JY29uSHRtbCgnZ3JpcCcsIDE0KTtcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhncmlwKTtcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGl0ZW1zLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtcyc7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLnNsaWNlKDAsIDMpKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0nO1xuICAgICAgYnRuLmRhdGFzZXQudGlwID0gZS5uYW1lO1xuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGUubmFtZSk7XG4gICAgICBpZiAoZS5jb2xvcikgYnRuLnN0eWxlLmNvbG9yID0gZS5jb2xvcjtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBlbnRyeUdseXBoSHRtbChlLCAyMCk7XG4gICAgICB0aGlzLm1vdW50THVjaWRlKGJ0bik7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgIHRoaXMucnVuRW50cnkoZSk7XG4gICAgICB9KTtcbiAgICAgIGl0ZW1zLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuICAgIGNvbnN0IGRpdiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2knKTtcbiAgICBkaXYuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWRpdic7XG4gICAgY29uc3QgaG9tZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIGhvbWUudHlwZSA9ICdidXR0b24nO1xuICAgIGhvbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWhvbWUgYnotaG9tZS1wb3AtdHJpZ2dlcic7XG4gICAgaG9tZS50aXRsZSA9ICflhaXlj6MnO1xuICAgIGhvbWUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGhvbWUuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1ib3R0b20tYnJhbmRcIj4ke2JyYW5kSHRtbCgxNSl9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1ib3R0b20tdHh0XCI+5YWl5Y+jPC9zcGFuPmBcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnotaG9tZS10ZG90c1wiPjxpPjwvaT48aT48L2k+PGk+PC9pPjwvc3Bhbj4nO1xuICAgIGhvbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XG4gICAgICB0aGlzLnRvZ2dsZVBvcCgnYm90dG9tJyk7XG4gICAgfSk7XG4gICAgZG9jay5hcHBlbmQoZ3JpcCwgaXRlbXMsIGRpdiwgaG9tZSk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChkb2NrKTtcbiAgICB0aGlzLmJvdHRvbUVsID0gZG9jaztcbiAgICB0aGlzLmtpbmQgPSAnYm90dG9tJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmhtumDqOeBteWKqOWymyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICh0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGlzbGFuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGlzbGFuZC5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQgYnotaG9tZS1wb3AtdHJpZ2dlcic7XG4gICAgaXNsYW5kLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgZG90cy5jbGFzc05hbWUgPSAnYnotaG9tZS10ZG90cyBiei1ob21lLWlzbGFuZC1kb3RzJztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkgKz0gMSkgZG90cy5hcHBlbmRDaGlsZChkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJykpO1xuICAgIGNvbnN0IHRpbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgdGltZS5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtdGltZSc7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICB0aW1lLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG5vdy5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhub3cuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHN1Yi5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtc3ViJztcbiAgICBjb25zdCBob3QgPSB0aGlzLnBsdWdpbi5ob3RDb3VudCh0aGlzLmNvcHlJZCk7XG4gICAgc3ViLnRleHRDb250ZW50ID0gaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+j5pyJ5Yqo6Z2ZYCA6ICfku4rlpKnov5jmsqHmnInliqjpnZknO1xuICAgIGlzbGFuZC5hcHBlbmQoZG90cywgdGltZSwgc3ViKTtcbiAgICBpc2xhbmQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcbiAgICAgIHRoaXMudG9nZ2xlUG9wKCdpc2xhbmQnKTtcbiAgICB9KTtcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhpc2xhbmQpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaXNsYW5kKTtcbiAgICB0aGlzLmlzbGFuZEVsID0gaXNsYW5kO1xuICAgIHRoaXMua2luZCA9ICdpc2xhbmQnO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6LS06L656Ieq5Yqo5pi+6ZqQID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRFZGdlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICBpZiAodGhpcy5lZGdlRWw/LmlzQ29ubmVjdGVkKSB7XG4gICAgICBpZiAodGhpcy5raW5kID09PSBgZWRnZS0ke3NpZGV9YCkgcmV0dXJuO1xuICAgICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2VkZ2UnKTtcbiAgICB9XG4gICAgY29uc3QgZWRnZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGVkZ2UuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZWRnZSBiei1ob21lLWVkZ2UtLSR7c2lkZX1gO1xuICAgIGNvbnN0IHJhaWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByYWlsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcmFpbCc7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+j77yI5ouW5Yqo5o2i5b2i5oCB77yJJyk7XG4gICAgcmFpbC50aXRsZSA9ICflhaXlj6Mgwrcg5ouW5Yqo5o2i5b2i5oCBJztcbiAgICBjb25zdCBkb3RzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGRvdHMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1kb3RzJztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkgKz0gMSkge1xuICAgICAgY29uc3QgZG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaScpO1xuICAgICAgZG90cy5hcHBlbmRDaGlsZChkb3QpO1xuICAgIH1cbiAgICBjb25zdCBjYXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgY2FwLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtY2FwJztcbiAgICBjYXAuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKHNpZGUgPT09ICdsZWZ0JyA/ICdjaGV2UmlnaHQnIDogJ2NoZXZMZWZ0JywgMTApO1xuICAgIHJhaWwuYXBwZW5kKGRvdHMsIGNhcCk7XG4gICAgY29uc3QgcGFuZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBwYW5lbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXBhbmVsJztcbiAgICBlZGdlLmFwcGVuZChyYWlsLCBwYW5lbCk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlZGdlKTtcbiAgICB0aGlzLmVkZ2VFbCA9IGVkZ2U7XG5cbiAgICBjb25zdCBvcGVuID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIGlmIChlZGdlLmNsYXNzTGlzdC5jb250YWlucygnYnotaG9tZS1lZGdlLS1vcGVuJykpIHJldHVybjtcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgICAgZWRnZS5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgICAgaWYgKHJvb3QucGFyZW50RWxlbWVudCAhPT0gcGFuZWwpIHtcbiAgICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcsICdiei1ob21lLWhvc3QtLXBvcCcpO1xuICAgICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICAgICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICAgICAgcGFuZWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICAgICAgICB0aGlzLnBhbmVsLnNldEhvc3Qoc2lkZSA9PT0gJ2xlZnQnID8gJ2VkZ2UtbGVmdCcgOiAnZWRnZS1yaWdodCcsIEtJTkRfTkFNRVtzaWRlID09PSAnbGVmdCcgPyAnZWRnZS1sZWZ0JyA6ICdlZGdlLXJpZ2h0J10pO1xuICAgICAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgICB9XG4gICAgfTtcbiAgICBjb25zdCBzY2hlZHVsZUNsb3NlID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIHRoaXMuZWRnZUNsb3NlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBlZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZWRnZS0tb3BlbicpLCA2MjApO1xuICAgIH07XG4gICAgaWYgKHRoaXMucGx1Z2luLmhvdmVyRXhwYW5kKSByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBvcGVuKTtcbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XG4gICAgICBvcGVuKCk7XG4gICAgfSk7XG4gICAgdGhpcy5iaW5kQ29tcGFjdERyYWcocmFpbCk7XG4gICAgcGFuZWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VlbnRlcicsICgpID0+IHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5lZGdlQ2xvc2VUaW1lcikpO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcbiAgICBlZGdlLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcbiAgICB0aGlzLmtpbmQgPSBgZWRnZS0ke3NpZGV9YDtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlbkVkZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWRnZSA9IHRoaXMuZWRnZUVsO1xuICAgIGlmICghZWRnZSkgcmV0dXJuO1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIGVkZ2UuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XG4gICAgY29uc3QgcGFuZWwgPSBlZGdlLnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVkZ2UtcGFuZWwnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHBhbmVsKSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcsICdiei1ob21lLWhvc3QtLXBvcCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xuICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICAgIHRoaXMucGFuZWwuc2V0SG9zdCh0aGlzLmtpbmQgPT09ICdlZGdlLXJpZ2h0JyA/ICdlZGdlLXJpZ2h0JyA6ICdlZGdlLWxlZnQnLCBLSU5EX05BTUVbdGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0J10pO1xuICAgICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB9XG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlm77moIflhaXlj6PvvIhyaWJib24gLyDnirbmgIHmoI8gLyDlj7PkuIrop5LvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBtb3VudFJpYmJvbkVudHJ5KCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICghdGhpcy5yaWJib25FbCkge1xuICAgICAgdGhpcy5yaWJib25FbCA9IHRoaXMucGx1Z2luLmFkZFJpYmJvbkljb24oJ2xheW91dC1ncmlkJywgJ+WFpeWPoycsICgpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XG4gICAgICAgIHRoaXMudG9nZ2xlUG9wKCdyaWJib24nKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5yaWJib25FbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLXJpYmJvbicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XG4gICAgICB0aGlzLnJpYmJvbkVsLmlubmVySFRNTCA9IGJyYW5kSHRtbCgxNyk7XG4gICAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyh0aGlzLnJpYmJvbkVsKTtcbiAgICB9XG4gICAgdGhpcy5raW5kID0gJ3JpYmJvbic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBtb3VudFN0YXR1c2JhckVudHJ5KCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICghdGhpcy5zdGF0dXNiYXJFbCkge1xuICAgICAgY29uc3QgZWwgPSB0aGlzLnBsdWdpbi5hZGRTdGF0dXNCYXJJdGVtKCk7XG4gICAgICBlbC5hZGRDbGFzcygnYnotaG9tZS1zdGF0dXNiYXInLCAnYnotaG9tZS1wb3AtdHJpZ2dlcicpO1xuICAgICAgY29uc3QgaWMgPSBlbC5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1zdGF0dXNiYXItaWMnIH0pO1xuICAgICAgaWMuaW5uZXJIVE1MID0gYnJhbmRIdG1sKDEwKTtcbiAgICAgIGVsLmNyZWF0ZVNwYW4oeyB0ZXh0OiBg5YWl5Y+jICR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofWAsIGNsczogJ2J6LWhvbWUtc3RhdHVzYmFyLWxhYmVsJyB9KTtcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPo++8iOaLluWKqOaNouW9ouaAge+8iSc7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XG4gICAgICAgIHRoaXMudG9nZ2xlUG9wKCdzdGF0dXNiYXInKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IGVsO1xuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZWwpO1xuICAgIH1cbiAgICB0aGlzLmtpbmQgPSAnc3RhdHVzYmFyJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIG1vdW50SGVhZGVyRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gICAgdGhpcy5raW5kID0gJ2hlYWRlcic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog5Zyo5b2T5YmN5r+A5rS755qE5Li75Yy65Z+f6KeG5Zu+5Y+z5LiK6KeS5Yqg5LiA5p6a5pON5L2c5Zu+5qCH77yI5L6n5qCPIGxlYWYg5rKh5pyJ5Y+v6KeB6aG155yJ77yM5LiN6IO96YCJ5a6D77yJICovXG4gIGluc3RhbGxIZWFkZXJBY3Rpb24oKTogdm9pZCB7XG4gICAgY29uc3QgbGVhZiA9IHRoaXMubWFpbkxlYWYoKTtcbiAgICBjb25zdCB2aWV3ID0gbGVhZj8udmlldyBhcyB1bmtub3duIGFzIHtcbiAgICAgIGFkZEFjdGlvbj86IChpY29uOiBzdHJpbmcsIHRpdGxlOiBzdHJpbmcsIGNiOiAoZTogTW91c2VFdmVudCkgPT4gdm9pZCkgPT4gSFRNTEVsZW1lbnQ7XG4gICAgfSB8IG51bGw7XG4gICAgaWYgKCF2aWV3Py5hZGRBY3Rpb24gfHwgdGhpcy5oZWFkZXJWaWV3cy5oYXModmlldykpIHJldHVybjtcbiAgICB0aGlzLmhlYWRlclZpZXdzLmFkZCh2aWV3KTtcbiAgICBjb25zdCBlbCA9IHZpZXcuYWRkQWN0aW9uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcbiAgICAgIHRoaXMudG9nZ2xlUG9wKCdoZWFkZXInKTtcbiAgICB9KTtcbiAgICBpZiAoZWwpIHtcbiAgICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaGVhZGVyLWFjdGlvbicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XG4gICAgICBlbC5pbm5lckhUTUwgPSBicmFuZEh0bWwoMTQpO1xuICAgICAgLy8g5Y6f5Z6LIC50YWN0LWVudHJ5IOWcqOacgOWPs+OAgeKApiDkuYvlkI5cbiAgICAgIGlmIChlbC5wYXJlbnRFbGVtZW50KSBlbC5wYXJlbnRFbGVtZW50LmFwcGVuZENoaWxkKGVsKTtcbiAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucy5wdXNoKGVsKTtcbiAgICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGVsKTtcbiAgICB9XG4gIH1cblxuICAvKiog5Li75Yy65Z+f5pyA6L+R55qEIGxlYWbvvJthY3RpdmVMZWFmIOWPr+iDveaYr+S+p+agj+S5puetvi/mkJzntKLpobXvvIzpobXnnInlm77moIflnKjpgqPlhL/nnIvkuI3op4EgKi9cbiAgcHJpdmF0ZSBtYWluTGVhZigpOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB7XG4gICAgY29uc3QgYWN0aXZlID0gdGhpcy5hcHAud29ya3NwYWNlLmFjdGl2ZUxlYWY7XG4gICAgaWYgKGFjdGl2ZSAmJiB0aGlzLnNpZGVPZihhY3RpdmUpID09PSBudWxsKSByZXR1cm4gYWN0aXZlO1xuICAgIGNvbnN0IHdzID0gdGhpcy5hcHAud29ya3NwYWNlIGFzIHVua25vd24gYXMge1xuICAgICAgcm9vdFNwbGl0PzogdW5rbm93bjtcbiAgICAgIGdldE1vc3RSZWNlbnRMZWFmPzogKHJvb3Q/OiB1bmtub3duKSA9PiBXb3Jrc3BhY2VMZWFmIHwgbnVsbDtcbiAgICB9O1xuICAgIGNvbnN0IHJlY2VudCA9IHdzLmdldE1vc3RSZWNlbnRMZWFmPy4od3Mucm9vdFNwbGl0KTtcbiAgICBpZiAocmVjZW50ICYmIHRoaXMuc2lkZU9mKHJlY2VudCkgPT09IG51bGwpIHJldHVybiByZWNlbnQ7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpnaLmnb/liqjkvZwgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog54K55YWl5Y+j77ya5omn6KGM5ZG95LukIC8g5Zue6LCD77yb5rWu56qX5b2i5oCB5LiL6K6p5L2NICovXG4gIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmIChlbnRyeS50YXJnZXQpIHtcbiAgICAgIHRoaXMuZGlzbWlzc0Zvck5hdmlnYXRpb24oKTtcbiAgICAgIHZvaWQgdGhpcy5wbHVnaW4ucnVuRW50cnkoZW50cnksIHRoaXMuY29weUlkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgbGV0IG9rID0gZmFsc2U7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChlbnRyeS5ydW4pIHtcbiAgICAgICAgdm9pZCBlbnRyeS5ydW4oKTtcbiAgICAgICAgb2sgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChlbnRyeS5jb21tYW5kKSB7XG4gICAgICAgIG9rID0gdGhpcy5hcHAuY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKGVudHJ5LmNvbW1hbmQpICE9PSBmYWxzZTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g5YWl5Y+j5omn6KGM5aSx6LSlJywgZW50cnkuaWQsIGUpO1xuICAgIH1cbiAgICBpZiAoIW9rKSBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN5pqC5pe25LiN5Y+v55SoYCk7XG4gICAgdGhpcy5kaXNtaXNzRm9yTmF2aWdhdGlvbigpO1xuICB9XG5cbiAgLyoqIOaJk+W8gOWGheWuueWQjuiuqeWHuuS9jee9ru+8mua1rueqly/otLTovrnmlLbotbfvvJvkvqfmoI/pobXjgIHmoIfnrb7pobXnlZnnnYDvvIzlhoXlrrnlnKjmlrDmoIfnrb7ph4zmiZPlvIAgKi9cbiAgcHJpdmF0ZSBkaXNtaXNzRm9yTmF2aWdhdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBvd25lciA9IHRoaXMub3duZXJPZihyb290KTtcbiAgICBpZiAob3duZXIgPT09ICdmbG9hdCcpIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgZWxzZSBpZiAob3duZXIgPT09ICdib3R0b20nIHx8IG93bmVyID09PSAnaXNsYW5kJyB8fCBvd25lciA9PT0gJ3JpYmJvbicgfHwgb3duZXIgPT09ICdzdGF0dXNiYXInIHx8IG93bmVyID09PSAnaGVhZGVyJykge1xuICAgICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgfVxuICAgIGVsc2UgaWYgKG93bmVyID09PSAnZWRnZS1sZWZ0JyB8fCBvd25lciA9PT0gJ2VkZ2UtcmlnaHQnKSB7XG4gICAgICB0aGlzLmVkZ2VFbD8uY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XG4gICAgfVxuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5b2i5oCB5YiH5o2iIC8g5riF55CGID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqIOWFs+aOieaJgOacieeUseacrOaPkuS7tuWIm+W7uueahOWOn+eUn+mhte+8iOi/geenu+WIsOe8qeeVpeW9ouaAgeaXtuWFiOaUtui1sO+8jOmBv+WFjeeVmeS4i+epuuagh+etvu+8iSAqL1xuICBwcml2YXRlIGRldGFjaEFsbExlYXZlcyhleGNlcHQ/OiBXb3Jrc3BhY2VMZWFmKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBpZiAobGVhZiA9PT0gZXhjZXB0KSBjb250aW51ZTtcbiAgICAgIGxlYWYuZGV0YWNoKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoaWRlUGFuZWwoKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3Qgc2hlbGYgPSB0aGlzLmVuc3VyZVNoZWxmKCk7XG4gICAgc2hlbGYuYXBwZW5kQ2hpbGQocm9vdCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZVNoZWxmKCk6IEhUTUxFbGVtZW50IHtcbiAgICBpZiAodGhpcy5zaGVsZj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnNoZWxmO1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtc2hlbGYnO1xuICAgIGVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlbCk7XG4gICAgdGhpcy5zaGVsZiA9IGVsO1xuICAgIHJldHVybiBlbDtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJQZXJpcGhlcmFsKC4uLmtpbmRzOiBBcnJheTwnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UnIHwgJ3JpYmJvbicgfCAnc3RhdHVzYmFyJyB8ICdoZWFkZXInPik6IHZvaWQge1xuICAgIGZvciAoY29uc3Qga2luZCBvZiBraW5kcykge1xuICAgICAgaWYgKGtpbmQgPT09ICdib3R0b20nICYmIHRoaXMuYm90dG9tRWwpIHtcbiAgICAgICAgdGhpcy5ib3R0b21FbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5ib3R0b21FbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdpc2xhbmQnICYmIHRoaXMuaXNsYW5kRWwpIHtcbiAgICAgICAgdGhpcy5pc2xhbmRFbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5pc2xhbmRFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlJyAmJiB0aGlzLmVkZ2VFbCkge1xuICAgICAgICB0aGlzLmVkZ2VFbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5lZGdlRWwgPSBudWxsO1xuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAncmliYm9uJyAmJiB0aGlzLnJpYmJvbkVsKSB7XG4gICAgICAgIHRoaXMucmliYm9uRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMucmliYm9uRWwgPSBudWxsO1xuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJyAmJiB0aGlzLnN0YXR1c2JhckVsKSB7XG4gICAgICAgIHRoaXMuc3RhdHVzYmFyRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuc3RhdHVzYmFyRWwgPSBudWxsO1xuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykge1xuICAgICAgICBmb3IgKGNvbnN0IGVsIG9mIHRoaXMuaGVhZGVyQWN0aW9ucykgZWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucyA9IFtdO1xuICAgICAgICB0aGlzLmhlYWRlclZpZXdzLmNsZWFyKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLyoqIOmdouadv+agueW9k+WJjeaMguWcqOWTquenjeWuv+S4u+mHjCAqL1xuICBwcml2YXRlIG93bmVyT2Yocm9vdDogSFRNTEVsZW1lbnQpOiBIb3N0S2luZCB8IG51bGwge1xuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLXBvcC1sYXllcicpKSByZXR1cm4gdGhpcy5wb3BLaW5kID8/IHRoaXMua2luZDtcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm4gJ2Zsb2F0JztcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1lZGdlJykpIHtcbiAgICAgIHJldHVybiAodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0JykgYXMgSG9zdEtpbmQ7XG4gICAgfVxuICAgIGNvbnN0IGxlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIGlmIChsZWFmKSByZXR1cm4gdGhpcy5zaWRlT2YobGVhZikgPz8gJ3RhYic7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICBwcml2YXRlIGhvc3RMZWFmKHJvb3Q6IEhUTUxFbGVtZW50KTogV29ya3NwYWNlTGVhZiB8IG51bGwge1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKHRoaXMudmlld1R5cGUpIGFzIFdvcmtzcGFjZUxlYWZbXSkge1xuICAgICAgY29uc3QgdmlldyA9IGxlYWYudmlldyBhcyB1bmtub3duIGFzIHsgY29udGVudEVsPzogSFRNTEVsZW1lbnQgfTtcbiAgICAgIGlmICh2aWV3Py5jb250ZW50RWw/LmNvbnRhaW5zKHJvb3QpKSByZXR1cm4gbGVhZjtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSBFU0MgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBwcml2YXRlIGluc3RhbGxFc2MoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xuICAgIHRoaXMuZXNjSGFuZGxlciA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB7XG4gICAgICBpZiAoZS5rZXkgIT09ICdFc2NhcGUnKSByZXR1cm47XG4gICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgICAgLy8g5pyJ5qih5oCB5qGG5byA552A77yI5a6J6KOF56qXIC8g5Yir55qE5o+S5Lu255qE5byV5a+856qX77yJ5pe277yMRXNjIOW9kuWug++8jOWIq+mhuuW4puaKiumdouadv+S5n+WFs+S6hlxuICAgICAgaWYgKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5tb2RhbC1jb250YWluZXInKSkgcmV0dXJuO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH07XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuZXNjSGFuZGxlciwgdHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIHJlbW92ZUVzYygpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xuICAgIHRoaXMuZXNjSGFuZGxlciA9IG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmi5bliqjvvIjmqKrmnaAg4oaSIOiQveeCuSDihpIg5pCs5a6277yJID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqXG4gICAqIOWOn+eUn+agh+etvuWktOS5n+W9k+aLluWKqOaJi+afhO+8mumdouadv+WPmOaIkOagh+etvuWQju+8jOeUqOaIt+esrOS4gOWPjeW6lOaYr+aLluagh+etvuacrOi6q++8jFxuICAgKiDkuI3mmK/mi5bph4zpnaLpgqPmnaEgMTJweCDnu4bmnaDjgIJcbiAgICpcbiAgICog6L+Z6YeM5b+F6aG75oqKIE9ic2lkaWFuIOiHquW3seeahOagh+etvuaLluaLveaMoeaOie+8muagh+etvuWktOaYryBkcmFnZ2FibGUg5YWD57Sg77yM5Y6f55SfXG4gICAqIOaLluaLveS4gOWQr+WKqO+8iGRyYWdzdGFydCDihpIgd29ya3NwYWNlLm9uRHJhZ0xlYWbvvInmtY/op4jlmajlsLHkvJrlj5EgcG9pbnRlcmNhbmNlbO+8jFxuICAgKiDmiJHku6znmoQgcG9pbnRlcm1vdmUg6ZO+5pat5Zyo56ysIDAuNSDnsbPvvIzokL3ngrnliKTlrprljovmoLnot5HkuI3liLDigJTigJTkuo7mmK/mi5bliLDlsY/luZVcbiAgICog5Lit6Ze05Y+q5Lya6KKr5Y6f55Sf5ouW5oiQ5Li75Yy65Z+f5qCH562+77yM5ouW5Yiw5Yqf6IO95Yy65Lmf5rKh5Y+N5bqU44CCXG4gICAqXG4gICAqIOaLpuaIqueCueaUvuWcqCB3aW5kb3cg55qE5o2V6I636Zi25q6177ya5q+U5qCH562+5aS06Ieq5bex55qEIGRyYWdzdGFydCDnm5HlkKzmm7Tml6nmiafooYzvvIxcbiAgICog6L+Y6IO96aG65omL6K6pIG1vdXNlZG93biAvIHBvaW50ZXJkb3duIOS4jeWGjeW+gOS4i+S8oO+8jOWOn+eUn+aLluaLvei/nui1t+aJi+mDveS4jeS8muacieOAglxuICAgKi9cbiAgcHJpdmF0ZSBiaW5kVGFiSGVhZGVyKGxlYWY6IFdvcmtzcGFjZUxlYWYpOiB2b2lkIHtcbiAgICBjb25zdCBlbCA9IChsZWFmIGFzIHVua25vd24gYXMgeyB0YWJIZWFkZXJFbD86IEhUTUxFbGVtZW50IH0pLnRhYkhlYWRlckVsO1xuICAgIGlmICghZWwpIHJldHVybjtcbiAgICB0aGlzLnRhYkhlYWRlckxlYXZlcy5zZXQoZWwsIGxlYWYpO1xuICAgIHRoaXMuZ3VhcmROYXRpdmVUYWJEcmFnKCk7XG4gICAgaWYgKGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPT09ICcxJykgcmV0dXJuO1xuICAgIGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPSAnMSc7XG4gICAgZWwuZGF0YXNldC5iekhvbWVUYWIgPSAnMSc7XG4gICAgZWwuc2V0QXR0cmlidXRlKCd0aXRsZScsICfmi5bliqjmoIfnrb7mjaLlvaLmgIEnKTtcbiAgICAvLyDlj4zkv53pmanvvJrmnInkupvniYjmnKzkvJrph43mlrDmiormoIfnrb7lpLTorr7miJDlj6/mi5bvvIznqpflj6PnuqcgZHJhZ3N0YXJ0IOaLpuaIquS7jeWFnOW6lVxuICAgIGVsLnNldEF0dHJpYnV0ZSgnZHJhZ2dhYmxlJywgJ2ZhbHNlJyk7XG4gIH1cblxuICAvKiog6KOF5LiA5qyhIHdpbmRvdyDnuqfmi6bmiKrvvJvngrnlhbPpl63mjInpkq7opoHmlL7ooYzvvIzkuI3og73miorlhbPpl63kuZ/lkIPkuoYgKi9cbiAgcHJpdmF0ZSBndWFyZE5hdGl2ZVRhYkRyYWcoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMudGFiRHJhZ0d1YXJkKSByZXR1cm47XG4gICAgY29uc3QgaGVhZGVyT2YgPSAodGFyZ2V0OiBFdmVudFRhcmdldCB8IG51bGwpOiBIVE1MRWxlbWVudCB8IG51bGwgPT4ge1xuICAgICAgY29uc3QgZWwgPSB0YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoIWVsIHx8IHR5cGVvZiBlbC5jbG9zZXN0ICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gbnVsbDtcbiAgICAgIGNvbnN0IGhlYWRlciA9IGVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtdGFiLWhlYWRlcltkYXRhLWJ6LWhvbWUtdGFiPVwiMVwiXScpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIHJldHVybiBoZWFkZXIgJiYgdGhpcy50YWJIZWFkZXJMZWF2ZXMuaGFzKGhlYWRlcikgPyBoZWFkZXIgOiBudWxsO1xuICAgIH07XG4gICAgY29uc3QgaXNDbG9zZUJ1dHRvbiA9ICh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IGJvb2xlYW4gPT4ge1xuICAgICAgY29uc3QgZWwgPSB0YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XG4gICAgICByZXR1cm4gISFlbCAmJiB0eXBlb2YgZWwuY2xvc2VzdCA9PT0gJ2Z1bmN0aW9uJ1xuICAgICAgICAmJiAhIWVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1pbm5lci1jbG9zZS1idXR0b24nKTtcbiAgICB9O1xuICAgIGNvbnN0IHBvaW50ZXJkb3duID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgICBjb25zdCBoZWFkZXIgPSBoZWFkZXJPZihlLnRhcmdldCk7XG4gICAgICBpZiAoIWhlYWRlciB8fCBpc0Nsb3NlQnV0dG9uKGUudGFyZ2V0KSkgcmV0dXJuO1xuICAgICAgLy8g5oum5ZyoIE9ic2lkaWFuIOWJjemdou+8muagh+etvuWktOeahCBwb2ludGVyZG93bi9tb3VzZWRvd24g55uR5ZCs6YO95LiN5YaN5pS25YiwXG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy5iZWdpbkRyYWcoZSwgdHJ1ZSk7XG4gICAgfTtcbiAgICBjb25zdCBtb3VzZWRvd24gPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgICBpZiAoIWhlYWRlck9mKGUudGFyZ2V0KSB8fCBpc0Nsb3NlQnV0dG9uKGUudGFyZ2V0KSkgcmV0dXJuO1xuICAgICAgLy8g5qCH562+5aS06buY6K6k6IGa54SmL+mAieWtl+S8mui3n+aIkeS7rOeahOaLluWKqOaJk+aetu+8m2NsaWNrIOS4jeWPlyBwcmV2ZW50RGVmYXVsdCDlvbHlk41cbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgfTtcbiAgICBjb25zdCBkcmFnc3RhcnQgPSAoZTogRHJhZ0V2ZW50KTogdm9pZCA9PiB7XG4gICAgICBpZiAoIWhlYWRlck9mKGUudGFyZ2V0KSkgcmV0dXJuO1xuICAgICAgLy8g5qC45b+D77ya5Y6f55Sf5qCH562+5ouW5ou977yId29ya3NwYWNlLm9uRHJhZ0xlYWbvvInliLDkuI3kuobmoIfnrb7lpLRcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgfTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBwb2ludGVyZG93biwgdHJ1ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG1vdXNlZG93biwgdHJ1ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2RyYWdzdGFydCcsIGRyYWdzdGFydCwgdHJ1ZSk7XG4gICAgdGhpcy50YWJEcmFnR3VhcmQgPSB7IHBvaW50ZXJkb3duLCBtb3VzZWRvd24sIGRyYWdzdGFydCB9O1xuICB9XG5cbiAgLyoqIOe8qeeVpeW9ouaAge+8muaVtOS4quWFpeWPo+mDveiDveaLlu+8jOeCueS4gOS4i+S7jeaYr+WOn+adpeeahOWxleW8gC/miZPlvIDooYzkuLogKi9cbiAgcHJpdmF0ZSBiaW5kQ29tcGFjdERyYWcoZWw6IEhUTUxFbGVtZW50IHwgbnVsbCB8IHVuZGVmaW5lZCk6IHZvaWQge1xuICAgIGlmICghZWwgfHwgZWwuZGF0YXNldC5iekNvbXBhY3REcmFnID09PSAnMScpIHJldHVybjtcbiAgICBlbC5kYXRhc2V0LmJ6Q29tcGFjdERyYWcgPSAnMSc7XG4gICAgZWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcmFnZ2FibGUnKTtcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICAgIHRoaXMuYmVnaW5EcmFnKGUsIGZhbHNlLCB0cnVlKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiDmi5blroznvKnnlaXlvaLmgIHlkI7vvIzmtY/op4jlmajov5jkvJrooaXkuIDkuKogY2xpY2vvvJvov5nkuKrnqpflj6PlhoXlkJ7mjokgKi9cbiAgcHJpdmF0ZSBjbGlja0FsbG93ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIERhdGUubm93KCkgPj0gdGhpcy5zdXBwcmVzc0NsaWNrVW50aWw7XG4gIH1cblxuICAvKiog6Z2i5p2/5Zu+5qCH6KGo5LmL5aSW55qE5YWl5Y+j5Zu+5qCH5LuN55SoIE9ic2lkaWFuIOiHquW4pueahCBMdWNpZGUgKi9cbiAgcHJpdmF0ZSBtb3VudEx1Y2lkZShlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IG5vZGUgb2YgQXJyYXkuZnJvbShlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYnotbHVjaWRlXScpKSkge1xuICAgICAgc2V0SWNvbihub2RlLCBub2RlLmRhdGFzZXQuYnpMdWNpZGUgfHwgJ2JveCcpO1xuICAgIH1cbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOe8qeeVpeW9ouaAge+8muinpuWPkeeJqeaXgeW8ueWHuuWujOaVtOmdouadvyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaXNQb3BPcGVuKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAhIXRoaXMucG9wRWw/LmlzQ29ubmVjdGVkO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93UG9wKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIGlmIChraW5kID09PSAnYm90dG9tJyAmJiAhdGhpcy5ib3R0b21FbD8uaXNDb25uZWN0ZWQpIHRoaXMubW91bnRCb3R0b20oKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJyAmJiAhdGhpcy5pc2xhbmRFbD8uaXNDb25uZWN0ZWQpIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAncmliYm9uJyAmJiAhdGhpcy5yaWJib25FbD8uaXNDb25uZWN0ZWQpIHRoaXMubW91bnRSaWJib25FbnRyeSgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmICF0aGlzLnN0YXR1c2JhckVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicgJiYgdGhpcy5oZWFkZXJBY3Rpb25zLmxlbmd0aCA9PT0gMCkgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG5cbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGxheWVyLmNsYXNzTmFtZSA9IGBiei1ob21lLXBvcC1sYXllciBiei1ob21lLXBvcC1sYXllci0tJHtraW5kfWA7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgbGF5ZXIuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvcCcpO1xuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KGtpbmQsIEtJTkRfTkFNRVtraW5kXSk7XG4gICAgdGhpcy5raW5kID0ga2luZDtcbiAgICB0aGlzLnBvcEVsID0gbGF5ZXI7XG4gICAgdGhpcy5wb3BLaW5kID0ga2luZDtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgIHRoaXMuYmluZFBvcE91dHNpZGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGlkZVBvcCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wb3BPdXRzaWRlKSB7XG4gICAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHRoaXMucG9wT3V0c2lkZSwgdHJ1ZSk7XG4gICAgICB0aGlzLnBvcE91dHNpZGUgPSBudWxsO1xuICAgIH1cbiAgICBpZiAoIXRoaXMucG9wRWwpIHJldHVybjtcbiAgICB0aGlzLnBvcEVsLnJlbW92ZSgpO1xuICAgIHRoaXMucG9wRWwgPSBudWxsO1xuICAgIHRoaXMucG9wS2luZCA9IG51bGw7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGVQb3Aoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5pc1BvcE9wZW4oKSkge1xuICAgICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuc2hvd1BvcChraW5kKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFBvcE91dHNpZGUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucG9wT3V0c2lkZSkgcmV0dXJuO1xuICAgIHRoaXMucG9wT3V0c2lkZSA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIGlmICghdGhpcy5wb3BFbD8uaXNDb25uZWN0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEVsZW1lbnQgfCBudWxsO1xuICAgICAgaWYgKCF0YXJnZXQpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLnBvcEVsLmNvbnRhaW5zKHRhcmdldCkpIHJldHVybjtcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnLmJ6aG0tZm1lbnUnKSkgcmV0dXJuO1xuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCcuYnotaG9tZS1wb3AtdHJpZ2dlcicpKSByZXR1cm47XG4gICAgICB0aGlzLmhpZGVQb3AoKTtcbiAgICB9O1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5wb3BPdXRzaWRlLCB0cnVlKTtcbiAgfVxuXG4gIC8qKiDnm7TmjqXmiZPlvIDvvIjmsqHmnInml6fpnaLmnb/lj6/ph4/vvInml7bmjInokL3ngrnmlrnlkJHlhaXlnLrvvJvmjaLlvaLmgIHotbDnurjniYfvvIzkuI3otbDov5nph4zjgIJcbiAgICogIOS4juWOn+Wei+S4gOiHtO+8muW3pi/lj7Mv5qCH562+6aG15Yqo55qE5piv44CM6aG144CN77yM5bqV5qCPL+Wymy/otLTovrkv5LiJ5p6a5bCP5Zu+5qCH5Yqo55qE5piv6Kem5Y+R54mp5pys6Lqr77yMXG4gICAqICDmta7nqpfkuI7lvLnlsYLnm7TmjqXlh7rnjrDvvIjljp/lnovph4zlroPku6znmoTlhaXlnLrpnaDnurjniYcgZ2hvc3TvvInjgIIgKi9cbiAgcHJpdmF0ZSBlbnRlcihraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290KSB7XG4gICAgICBmb3IgKGNvbnN0IGNscyBvZiBBcnJheS5mcm9tKHJvb3QuY2xhc3NMaXN0KSkge1xuICAgICAgICBpZiAoY2xzLnN0YXJ0c1dpdGgoJ2J6LWhvbWUtaG9zdC0tZW50ZXItJykpIHJvb3QuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnNldHRsZU5vdGUoa2luZCk7XG4gICAgdGhpcy5zeW5jU3BvdHMoa2luZCk7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nIHx8IGtpbmQgPT09ICdpc2xhbmQnIHx8IGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0J1xuICAgICAgfHwga2luZCA9PT0gJ3JpYmJvbicgfHwga2luZCA9PT0gJ3N0YXR1c2JhcicgfHwga2luZCA9PT0gJ2hlYWRlcicpIHtcbiAgICAgIHRoaXMuZW50ZXJUcmlnZ2VyKGtpbmQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoa2luZCA9PT0gJ2Zsb2F0JyB8fCAhcm9vdCkgcmV0dXJuO1xuICAgIHZvaWQgcm9vdC5vZmZzZXRXaWR0aDtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoYGJ6LWhvbWUtaG9zdC0tZW50ZXItJHtraW5kfWApO1xuICB9XG5cbiAgLyoqIOWwj+Wbvuaghy/nirbmgIHmoI8v6aG155yJ5YWl5Y+j77ya5b2T5YmN5b2i5oCB6YKj5LiA5p6a5bi46am75YCf6Imy5o+P6L6577yI5Y6f5Z6LIC5zcG9077yJICovXG4gIHByaXZhdGUgc3luY1Nwb3RzKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XG4gICAgdGhpcy5yaWJib25FbD8uY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS1zcG90Jywga2luZCA9PT0gJ3JpYmJvbicpO1xuICAgIHRoaXMuc3RhdHVzYmFyRWw/LmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtc3BvdCcsIGtpbmQgPT09ICdzdGF0dXNiYXInKTtcbiAgICBjb25zdCBoZWFkID0gdGhpcy5oZWFkZXJBY3Rpb25zW3RoaXMuaGVhZGVyQWN0aW9ucy5sZW5ndGggLSAxXTtcbiAgICBoZWFkPy5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXNwb3QnLCBraW5kID09PSAnaGVhZGVyJyk7XG4gIH1cblxuICAvKiog5Y6f5Z6L6YeM5q2j5paH5Lya6Lef552A5b2i5oCB5Y+Y5LiA5LiL77ya5bemL+WPs+agj+mhteaOqCAxMnB477yM5YW25L2Z5b2i5oCB6L275b6u5LiL5rKJ5LiA5qyhICovXG4gIHByaXZhdGUgc2V0dGxlTm90ZShraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGlmIChraW5kID09PSAndGFiJykgcmV0dXJuO1xuICAgIGNvbnN0IGxlYWYgPSB0aGlzLm1haW5MZWFmKCk7XG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7IGdldFZpZXdUeXBlPzogKCkgPT4gc3RyaW5nOyBjb250ZW50RWw/OiBIVE1MRWxlbWVudCB9IHwgbnVsbDtcbiAgICBpZiAoIXZpZXcgfHwgdmlldy5nZXRWaWV3VHlwZT8uKCkgIT09ICdtYXJrZG93bicgfHwgIXZpZXcuY29udGVudEVsKSByZXR1cm47XG4gICAgY29uc3QgZWwgPSB2aWV3LmNvbnRlbnRFbDtcbiAgICBjb25zdCBjbHMgPSBraW5kID09PSAnbGVmdCcgPyAnYnotaG9tZS1ub3RlLXNldHRsZS1yJ1xuICAgICAgOiBraW5kID09PSAncmlnaHQnID8gJ2J6LWhvbWUtbm90ZS1zZXR0bGUtbCdcbiAgICAgICAgOiAnYnotaG9tZS1ub3RlLXNpbmsnO1xuICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtbm90ZS1zaW5rJywgJ2J6LWhvbWUtbm90ZS1zZXR0bGUtbCcsICdiei1ob21lLW5vdGUtc2V0dGxlLXInKTtcbiAgICB2b2lkIGVsLm9mZnNldFdpZHRoO1xuICAgIGVsLmNsYXNzTGlzdC5hZGQoY2xzKTtcbiAgICBjb25zdCBkb25lID0gKCk6IHZvaWQgPT4geyBlbC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7IH07XG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignYW5pbWF0aW9uZW5kJywgZG9uZSwgeyBvbmNlOiB0cnVlIH0pO1xuICB9XG5cbiAgLyoqIOinpuWPkeeJqeiHquW3seeahOWFpeWcuu+8mmRvY2tSaXNlIC8gaXNsYW5kRHJvcCAvIHJhaWxJbkzCt1IgLyBzcG90UHVsc2UoLjYycykgKi9cbiAgcHJpdmF0ZSBlbnRlclRyaWdnZXIoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcbiAgICBsZXQgZWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nKSBlbCA9IHRoaXMuYm90dG9tRWw7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIGVsID0gdGhpcy5pc2xhbmRFbDtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JyB8fCBraW5kID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIGVsID0gdGhpcy5lZGdlRWw/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1lZGdlLXJhaWwnKSA/PyBudWxsO1xuICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicpIGVsID0gdGhpcy5yaWJib25FbDtcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgZWwgPSB0aGlzLnN0YXR1c2JhckVsO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSBlbCA9IHRoaXMuaGVhZGVyQWN0aW9uc1t0aGlzLmhlYWRlckFjdGlvbnMubGVuZ3RoIC0gMV0gPz8gbnVsbDtcbiAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgY29uc3QgY2xzID0gYGJ6LWhvbWUtdHJpZ2dlci1lbnRlci0tJHtraW5kfWA7XG4gICAgZWwuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xuICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XG4gICAgZWwuY2xhc3NMaXN0LmFkZChjbHMpO1xuICAgIGNvbnN0IGRvbmUgPSAoKTogdm9pZCA9PiB7IGVsPy5jbGFzc0xpc3QucmVtb3ZlKGNscyk7IH07XG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignYW5pbWF0aW9uZW5kJywgZG9uZSwgeyBvbmNlOiB0cnVlIH0pO1xuICB9XG5cbiAgLyoqIOagh+etvumhtei/m+WcuuaXtue7meagh+etvuWktOS4gOmBk+e0q+iJsuWGheWPkeWFie+8iOWOn+WeiyB0YWJHbG9377yJICovXG4gIHByaXZhdGUgZ2xvd1RhYkhlYWRlcihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogdm9pZCB7XG4gICAgLy8g6KeG5Zu+IG9uT3BlbiDml7bmoIfnrb7lpLTlj6/og73ov5jmsqHmjaLmiJDmnKwgbGVhZiDnmoTvvJvnrYnkuKTluKflho3lj5bkuIDmrKHvvIzlj5bkuI3liLDlsLEgMTIwbXMg5YWc5bqVXG4gICAgY29uc3QgcnVuID0gKCkgPT4ge1xuICAgICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgdGFiSGVhZGVyRWw/OiBIVE1MRWxlbWVudCB9KS50YWJIZWFkZXJFbDtcbiAgICAgIGlmICghZWwgfHwgIWVsLmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLXRhYi1nbG93Jyk7XG4gICAgICB2b2lkIGVsLm9mZnNldFdpZHRoO1xuICAgICAgZWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS10YWItZ2xvdycpO1xuICAgICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4gZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS10YWItZ2xvdycpLCA3NjApO1xuICAgIH07XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZShydW4pKTtcbiAgICB3aW5kb3cuc2V0VGltZW91dChydW4sIDEyMCk7XG4gIH1cblxuICBwcml2YXRlIGluc3RhbGxHcmlwKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgaWYgKHJvb3QuZGF0YXNldC5iekNsb3NlQm91bmQgIT09ICcxJykge1xuICAgICAgcm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCA9ICcxJztcbiAgICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgICBpZiAoKGUudGFyZ2V0IGFzIEVsZW1lbnQpLmNsb3Nlc3QoJ1tkYXRhLWhvbWUtY2xvc2VdJykpIHRoaXMuY2xvc2UoKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6UmFpc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpSYWlzZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgICAgIHRoaXMucmFpc2VGbG9hdCgpO1xuICAgICAgfSwgdHJ1ZSk7XG4gICAgfVxuICAgIGNvbnN0IGdyaXAgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1ncmlwJyk7XG4gICAgaWYgKCFncmlwIHx8IGdyaXAuZGF0YXNldC5iekJvdW5kID09PSAnMScpIHJldHVybjtcbiAgICBncmlwLmRhdGFzZXQuYnpCb3VuZCA9ICcxJztcbiAgICBncmlwLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuYmVnaW5EcmFnKGUpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmVnaW5EcmFnKGU6IFBvaW50ZXJFdmVudCwgZnJvbVRhYkhlYWRlciA9IGZhbHNlLCBmcm9tQ29tcGFjdCA9IGZhbHNlKTogdm9pZCB7XG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgLy8g5qCH562+5aS06L+Y6KaB6LSf6LSj44CM54K55Ye75r+A5rS744CN44CB57yp55Wl5b2i5oCB6L+Y6KaB6LSf6LSj44CM54K55Ye75bGV5byA44CN77yMcG9pbnRlcmRvd24g5LiN6IO95oumXG4gICAgaWYgKCFmcm9tVGFiSGVhZGVyICYmICFmcm9tQ29tcGFjdCkge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICB9XG4gICAgY29uc3QgZ3JpcCA9IGZyb21UYWJIZWFkZXIgfHwgZnJvbUNvbXBhY3RcbiAgICAgID8gbnVsbFxuICAgICAgOiAoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnLmJ6aG0tZ3JpcCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICB0cnkge1xuICAgICAgZ3JpcD8uc2V0UG9pbnRlckNhcHR1cmU/LihlLnBvaW50ZXJJZCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDlkIjmiJDkuovku7Yv5bey6YeK5pS+55qE5oyH6ZKI77ya5rKh5pyJIGNhcHR1cmUg5Lmf6IO96Z2gIHdpbmRvdyDnm5HlkKzlrozmiJDmi5bliqggKi9cbiAgICB9XG4gICAgY29uc3QgcmVjdCA9IHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgZnJvbUZsb2F0ID0gIWZyb21Db21wYWN0ICYmICEhcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpO1xuICAgIHRoaXMuZHJhZyA9IHtcbiAgICAgIHBvaW50ZXJJZDogZS5wb2ludGVySWQsXG4gICAgICBzdGFydFg6IGUuY2xpZW50WCxcbiAgICAgIHN0YXJ0WTogZS5jbGllbnRZLFxuICAgICAgb3JpZ2luOiB7IHg6IHJlY3QubGVmdCwgeTogcmVjdC50b3AgfSxcbiAgICAgIHNpemU6IHsgdzogcmVjdC53aWR0aCwgaDogcmVjdC5oZWlnaHQgfSxcbiAgICAgIG1vdmVkOiBmYWxzZSxcbiAgICAgIGZyb21GbG9hdCxcbiAgICAgIGZyb21Db21wYWN0LFxuICAgICAgZnJvbVRhYkhlYWRlcixcbiAgICAgIHJvb3QsXG4gICAgfTtcbiAgICBpZiAoZnJvbUZsb2F0KSB7XG4gICAgICAvLyDljp/lnovvvJrmta7nqpfljp/lnLDmt6HkuIvljrvvvIzkuIDlvKDnurjniYfot5/nnYDmjIfpkojvvJvmnb7miYvokL3lnKjliKvlpITlsLHmmK/mjaLkvY3nva7vvIzokL3lnKjokL3ngrnlsLHlgZzpnaBcbiAgICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycsICdiei1ob21lLWhvc3QtLWRyYWctZ2hvc3QnKTtcbiAgICAgIHRoaXMuc2hvd0RyYWdQYXBlcihyZWN0KTtcbiAgICB9IGVsc2Uge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nLW91dCcpO1xuICAgIH1cbiAgICBjb25zdCBtb3ZlID0gKGV2OiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMub25EcmFnTW92ZShldik7XG4gICAgY29uc3QgdXAgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdXApO1xuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB1cCk7XG4gICAgICB2b2lkIHRoaXMub25EcmFnRW5kKGV2KTtcbiAgICB9O1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIG1vdmUpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB1cCk7XG4gIH1cblxuICBwcml2YXRlIG9uRHJhZ01vdmUoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgY29uc3Qgc3QgPSB0aGlzLmRyYWc7XG4gICAgaWYgKCFzdCkgcmV0dXJuO1xuICAgIGNvbnN0IGR4ID0gZS5jbGllbnRYIC0gc3Quc3RhcnRYO1xuICAgIGNvbnN0IGR5ID0gZS5jbGllbnRZIC0gc3Quc3RhcnRZO1xuICAgIGlmICghc3QubW92ZWQgJiYgTWF0aC5hYnMoZHgpICsgTWF0aC5hYnMoZHkpIDwgNCkgcmV0dXJuO1xuICAgIHN0Lm1vdmVkID0gdHJ1ZTtcbiAgICBpZiAoc3QuZnJvbUZsb2F0KSB7XG4gICAgICBjb25zdCB4ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVyV2lkdGggLSA4MCwgc3Qub3JpZ2luLnggKyBkeCkpO1xuICAgICAgY29uc3QgeSA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lckhlaWdodCAtIDYwLCBzdC5vcmlnaW4ueSArIGR5KSk7XG4gICAgICBjb25zdCB6b25lTm93ID0gdGhpcy5oaXRUZXN0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICAgIC8vIOaMh+WIsOacieW9oueKtueahOiQveeCue+8jOe6uOeJh+WFiOabv+ebruagh+WNoOS9je+8m+WQpuWImee6uOeJh+WwseaYr+a1rueql+eahOaWsOS9jee9rlxuICAgICAgaWYgKHpvbmVOb3c/LnJlY3QgJiYgem9uZU5vdy5yZWN0LmhlaWdodCA+PSAyMDApIHtcbiAgICAgICAgY29uc3QgciA9IHpvbmVOb3cucmVjdDtcbiAgICAgICAgY29uc3QgcmFkaXVzID0gem9uZU5vdy5raW5kID09PSAnbGVmdCcgfHwgem9uZU5vdy5raW5kID09PSAncmlnaHQnID8gJzBweCcgOiAnMThweCc7XG4gICAgICAgIHRoaXMucG9zaXRpb25EcmFnUGFwZXIoci5sZWZ0LCByLnRvcCwgci53aWR0aCwgci5oZWlnaHQsIHJhZGl1cyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnBvc2l0aW9uRHJhZ1BhcGVyKHgsIHksIHN0LnNpemUudywgc3Quc2l6ZS5oLCAnMThweCcpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNob3dHaG9zdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgfVxuICAgIGNvbnN0IHpvbmUgPSB0aGlzLmhpdFRlc3QoZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICAgIGlmICh6b25lPy5raW5kICE9PSB0aGlzLnpvbmU/LmtpbmQpIHRoaXMuc2V0Wm9uZSh6b25lLCBlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgZWxzZSBpZiAoem9uZSkgdGhpcy5wb3NpdGlvbkhpbnQoZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICB9XG5cbiAgLyoqIOa1rueql+aLluWKqOaXtueahOe6uOeJh++8muWSjOaNouW9ouaAgeeahOmCo+W8oOWQjOS4gOWll+earu+8iC5iei1ob21lLW1vdGlvbi1naG9zdO+8iSAqL1xuICBwcml2YXRlIHNob3dEcmFnUGFwZXIocmVjdDogRE9NUmVjdCk6IHZvaWQge1xuICAgIHRoaXMuY2xlYXJEcmFnUGFwZXIoKTtcbiAgICBjb25zdCBwYXBlciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHBhcGVyLmNsYXNzTmFtZSA9ICdiei1ob21lLW1vdGlvbi1naG9zdCc7XG4gICAgcGFwZXIuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1ncmlwXCI+PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1icmFuZFwiPiR7YnJhbmRIdG1sKDE4KX08L3NwYW4+YDtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKHBhcGVyKTtcbiAgICB0aGlzLmRyYWdQYXBlciA9IHBhcGVyO1xuICAgIGNvbnN0IHBhbmVsRWwgPSB0aGlzLnBhbmVsLmdldCgpPy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcbiAgICBjb25zdCByYWRpdXMgPSBwYW5lbEVsID8gZ2V0Q29tcHV0ZWRTdHlsZShwYW5lbEVsKS5ib3JkZXJSYWRpdXMgOiAnMThweCc7XG4gICAgdGhpcy5wb3NpdGlvbkRyYWdQYXBlcihyZWN0LmxlZnQsIHJlY3QudG9wLCByZWN0LndpZHRoLCByZWN0LmhlaWdodCwgcmFkaXVzKTtcbiAgfVxuXG4gIHByaXZhdGUgcG9zaXRpb25EcmFnUGFwZXIoeDogbnVtYmVyLCB5OiBudW1iZXIsIHc6IG51bWJlciwgaDogbnVtYmVyLCByYWRpdXM6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHBhcGVyID0gdGhpcy5kcmFnUGFwZXI7XG4gICAgaWYgKCFwYXBlcikgcmV0dXJuO1xuICAgIHBhcGVyLnN0eWxlLmxlZnQgPSBgJHtNYXRoLnJvdW5kKHgpfXB4YDtcbiAgICBwYXBlci5zdHlsZS50b3AgPSBgJHtNYXRoLnJvdW5kKHkpfXB4YDtcbiAgICBwYXBlci5zdHlsZS53aWR0aCA9IGAke01hdGgucm91bmQodyl9cHhgO1xuICAgIHBhcGVyLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoaCl9cHhgO1xuICAgIHBhcGVyLnN0eWxlLmJvcmRlclJhZGl1cyA9IHJhZGl1cztcbiAgICB0aGlzLmRyYWdQYXBlclJlY3QgPSB7IHgsIHksIHcsIGggfTtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJEcmFnUGFwZXIoKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnUGFwZXI/LnJlbW92ZSgpO1xuICAgIHRoaXMuZHJhZ1BhcGVyID0gbnVsbDtcbiAgICB0aGlzLmRyYWdQYXBlclJlY3QgPSBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBmYWRlRHJhZ1BhcGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhcGVyID0gdGhpcy5kcmFnUGFwZXI7XG4gICAgaWYgKCFwYXBlcikgcmV0dXJuO1xuICAgIHRoaXMuZHJhZ1BhcGVyID0gbnVsbDtcbiAgICBwYXBlci5zdHlsZS50cmFuc2l0aW9uID0gJ29wYWNpdHkgLjNzIGVhc2UnO1xuICAgIHBhcGVyLnN0eWxlLm9wYWNpdHkgPSAnMCc7XG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4gcGFwZXIucmVtb3ZlKCksIDMyMCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xuICAgIGlmICghc3QpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0JywgJ2J6LWhvbWUtaG9zdC0tZHJhZy1naG9zdCcpO1xuICAgIGlmICghc3QubW92ZWQpIHtcbiAgICAgIHRoaXMuY2xlYXJEcmFnUGFwZXIoKTtcbiAgICAgIHJldHVybjsgLy8g5Y2V5Ye75qiq5p2g5LiN5pCs5a62XG4gICAgfVxuICAgIGlmIChzdC5mcm9tQ29tcGFjdCkgdGhpcy5zdXBwcmVzc0NsaWNrVW50aWwgPSBEYXRlLm5vdygpICsgMzUwO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHBhcGVyID0gdGhpcy5kcmFnUGFwZXJSZWN0O1xuICAgICAgaWYgKHpvbmUpIHtcbiAgICAgICAgLy8g57q454mH5bey57uP5pu/55uu5qCH5Y2g5aW95L2N77yM55u05o6l6ZW/5Ye655yf6Z2i5p2/77yM57q454mH5reh5Ye677yI5Y6f5Z6LIGRlbW8g55qE6JC95Zyw77yJXG4gICAgICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQsIHRydWUpO1xuICAgICAgICB0aGlzLmZhZGVEcmFnUGFwZXIoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xuICAgICAgaWYgKHBhcGVyKSB7XG4gICAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBwYXBlci54KSk7XG4gICAgICAgIGNvbnN0IHkgPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJIZWlnaHQgLSA2MCwgcGFwZXIueSkpO1xuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4LCB5IH07XG4gICAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB0aGlzLmZsb2F0UG9zKTtcbiAgICAgIH1cbiAgICAgIHRoaXMucGVyc2lzdCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoIXpvbmUpIHtcbiAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xuICB9XG5cbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMieWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gcjtcbiAgICB9O1xuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XG5cbiAgICBjb25zdCBzdGF0dXMgPSByZWN0T2YocSgnLnN0YXR1cy1iYXInKSk7XG4gICAgaWYgKHdpdGhpbihzdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzYmFyJywgcmVjdDogc3RhdHVzISB9O1xuXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcblxuICAgIGNvbnN0IGxlZnQgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKTtcbiAgICBjb25zdCByaWdodCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKTtcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhbGVmdCAmJiBsZWZ0LndpZHRoID4gNDA7XG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFyaWdodCAmJiByaWdodC53aWR0aCA+IDQwO1xuXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XG4gICAgaWYgKHggPj0gd2luZG93LmlubmVyV2lkdGggLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xuXG4gICAgY29uc3QgcmliYm9uID0gcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpO1xuICAgIGlmICh3aXRoaW4ocmliYm9uKSAmJiByaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IHJpYmJvbiEgfTtcblxuICAgIC8vIOiQveeCueWvuem9kOS+p+agj+WPr+aUvumdouadv+eahOmCo+Wdl++8iOagh+etvuadoeS7peS4i+OAgeeKtuaAgeagj+S7peS4iu+8ie+8jOWSjOWOn+WeiyBkeiDnmoQgMzYuOCAvIDI2Ljgg5ZCM5Y+j5b6EXG4gICAgY29uc3QgbGVmdFBhbmUgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCAud29ya3NwYWNlLXRhYi1jb250YWluZXInKSk7XG4gICAgY29uc3QgcmlnaHRQYW5lID0gcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJpZ2h0LXNwbGl0IC53b3Jrc3BhY2UtdGFiLWNvbnRhaW5lcicpKTtcbiAgICBpZiAod2l0aGluKGxlZnRQYW5lKSAmJiBsZWZ0T3BlbikgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBsZWZ0UGFuZSEgfTtcbiAgICBpZiAod2l0aGluKHJpZ2h0UGFuZSkgJiYgcmlnaHRPcGVuKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiByaWdodFBhbmUhIH07XG5cbiAgICBjb25zdCB0YWJiYXIgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpXG4gICAgICA/PyByZWN0T2YocSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpKTtcbiAgICBpZiAod2l0aGluKHRhYmJhcikpIHtcbiAgICAgIC8vIOagh+etvuadoeWPs+err+mCo+S4gOautSA9IOWPs+S4iuinkuWbvuagh+WMuu+8m+WFtuS9mSA9IOagh+etvumhtVxuICAgICAgaWYgKHRhYmJhciAmJiB4ID49IHRhYmJhci5yaWdodCAtIDE0MCkgcmV0dXJuIHsga2luZDogJ2hlYWRlcicsIHJlY3Q6IHRhYmJhciB9O1xuICAgICAgcmV0dXJuIHsga2luZDogJ3RhYicsIHJlY3Q6IHRhYmJhciA/PyB1bmRlZmluZWQgfTtcbiAgICB9XG5cbiAgICBpZiAoeSA+PSB3aW5kb3cuaW5uZXJIZWlnaHQgLSA3MikgcmV0dXJuIHsga2luZDogJ2JvdHRvbScgfTtcblxuICAgIHJldHVybiB7IGtpbmQ6ICdmbG9hdCcgfTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0Wm9uZSh6b25lOiBEcm9wWm9uZSB8IG51bGwsIHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhclpvbmUoKTtcbiAgICAvLyDmjIfpkojkuI3lnKjku7vkvZXokL3ngrnml7YgaGl0VGVzdCDnu5kgZmxvYXTvvJrpgqPmmK/jgIzkuI3liqjjgI3vvIzkuI3mmK/kuIDnp43okL3ngrlcbiAgICB0aGlzLnpvbmUgPSB6b25lICYmIHpvbmUua2luZCAhPT0gJ2Zsb2F0JyA/IHpvbmUgOiBudWxsO1xuICAgIGlmICghdGhpcy56b25lKSByZXR1cm47XG4gICAgem9uZSA9IHRoaXMuem9uZTtcbiAgICAvLyDmlbTnqpfljovkuIDlsYLmt6HloqjvvIzokL3ngrnmiY3lg4/ku47lt6XkvZzljLrph4zmta7lh7rmnaXvvIjljp/lnosgLmRsLXdhc2jvvIlcbiAgICBjb25zdCB3YXNoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgd2FzaC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLXdhc2gnO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQod2FzaCk7XG4gICAgdGhpcy5kcm9wV2FzaEVsID0gd2FzaDtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gd2FzaC5jbGFzc0xpc3QuYWRkKCdvbicpKTtcbiAgICBpZiAoem9uZS5yZWN0KSB7XG4gICAgICBjb25zdCByID0gem9uZS5yZWN0O1xuICAgICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGxheWVyLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3Atem9uZSc7XG4gICAgICBsYXllci5zdHlsZS5sZWZ0ID0gYCR7ci5sZWZ0fXB4YDtcbiAgICAgIGxheWVyLnN0eWxlLnRvcCA9IGAke3IudG9wfXB4YDtcbiAgICAgIGxheWVyLnN0eWxlLndpZHRoID0gYCR7ci53aWR0aH1weGA7XG4gICAgICBsYXllci5zdHlsZS5oZWlnaHQgPSBgJHtyLmhlaWdodH1weGA7XG4gICAgICAvLyDkvqfmoI/okL3ngrnotLTnnYDnqpflj6PovrnvvIzmlrnop5LvvJvlhbbkvZnokL3ngrnot5/pnaLmnb/lnIbop5JcbiAgICAgIGlmICh6b25lLmtpbmQgPT09ICdsZWZ0JyB8fCB6b25lLmtpbmQgPT09ICdyaWdodCcpIGxheWVyLnN0eWxlLmJvcmRlclJhZGl1cyA9ICcwJztcbiAgICAgIGNvbnN0IGZpbGwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGZpbGwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1maWxsJztcbiAgICAgIGNvbnN0IHN2ZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUygnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnLCAnc3ZnJyk7XG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCdjbGFzcycsICdiei1ob21lLWRyb3Atc3ZnJyk7XG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCd2aWV3Qm94JywgYDAgMCAke01hdGgubWF4KDIsIE1hdGgucm91bmQoci53aWR0aCkpfSAke01hdGgubWF4KDIsIE1hdGgucm91bmQoci5oZWlnaHQpKX1gKTtcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ3ByZXNlcnZlQXNwZWN0UmF0aW8nLCAnbm9uZScpO1xuICAgICAgc3ZnLnNldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nLCAndHJ1ZScpO1xuICAgICAgY29uc3QgcGF0aCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUygnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnLCAncGF0aCcpO1xuICAgICAgcGF0aC5zZXRBdHRyaWJ1dGUoJ2QnLCBgTTEgMSBIJHtNYXRoLm1heCgyLCBNYXRoLnJvdW5kKHIud2lkdGgpIC0gMSl9IFYke01hdGgubWF4KDIsIE1hdGgucm91bmQoci5oZWlnaHQpIC0gMSl9IEgxIFpgKTtcbiAgICAgIHN2Zy5hcHBlbmRDaGlsZChwYXRoKTtcbiAgICAgIGxheWVyLmFwcGVuZChmaWxsLCBzdmcpO1xuICAgICAgLy8g6auY5qCP5L2N77yI5L6n5qCP77yJ5oqK6IO25ZuK5pS+5Zyo5q2j5Lit77yb5qCH562+5p2h6L+Z57G76JaE5p2h5LiN5aGe77yM6IO25ZuK6Lef552A5oyH6ZKI6LWwXG4gICAgICBpZiAoci5oZWlnaHQgPj0gMjAwKSBsYXllci5hcHBlbmRDaGlsZCh0aGlzLmRyb3BQaWxsKHpvbmUua2luZCwgdHJ1ZSkpO1xuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XG4gICAgICB0aGlzLmRyb3BFbCA9IGxheWVyO1xuICAgICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IGxheWVyLmNsYXNzTGlzdC5hZGQoJ29uJykpO1xuICAgIH1cbiAgICBpZiAoIXpvbmUucmVjdCB8fCB6b25lLnJlY3QuaGVpZ2h0IDwgMjAwKSB7XG4gICAgICBjb25zdCBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBoaW50LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtaGludCc7XG4gICAgICBoaW50LmFwcGVuZENoaWxkKHRoaXMuZHJvcFBpbGwoem9uZS5raW5kLCBmYWxzZSkpO1xuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcbiAgICAgIHRoaXMuZHJvcEhpbnRFbCA9IGhpbnQ7XG4gICAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyb3BQaWxsKGtpbmQ6IEhvc3RLaW5kLCBjZW50ZXJlZDogYm9vbGVhbik6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBwaWxsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcGlsbC5jbGFzc05hbWUgPSBgYnotaG9tZS1kcm9wLXBpbGwke2NlbnRlcmVkID8gJyBiei1ob21lLWRyb3AtcGlsbC0tY2VudGVyJyA6ICcnfWA7XG4gICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1pYyc7XG4gICAgaWMuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKGtpbmQsIDE0KTtcbiAgICBjb25zdCB0eHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgdHh0LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtdHh0JztcbiAgICBjb25zdCBuYW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIG5hbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1uYW1lJztcbiAgICBuYW1lLnRleHRDb250ZW50ID0gS0lORF9OQU1FW2tpbmRdO1xuICAgIGNvbnN0IHN1YiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1zdWInO1xuICAgIHN1Yi50ZXh0Q29udGVudCA9ICfmnb7miYvlgZzpnaAnO1xuICAgIHR4dC5hcHBlbmQobmFtZSwgc3ViKTtcbiAgICBwaWxsLmFwcGVuZChpYywgdHh0KTtcbiAgICByZXR1cm4gcGlsbDtcbiAgfVxuXG4gIHByaXZhdGUgcG9zaXRpb25IaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaGludCA9IHRoaXMuZHJvcEhpbnRFbDtcbiAgICBpZiAoIWhpbnQpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIGlmICghem9uZSkgcmV0dXJuO1xuICAgIGlmICh6b25lLmtpbmQgPT09ICdib3R0b20nKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7d2luZG93LmlubmVySGVpZ2h0IC0gMTE2fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAtMTAwJSknO1xuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnaXNsYW5kJykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICcxNnB4JztcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAwKSc7XG4gICAgfSBlbHNlIGlmICh6b25lLmtpbmQgPT09ICdlZGdlLWxlZnQnKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnMThweCc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICc1MCUnO1xuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKDAsIC01MCUpJztcbiAgICB9IGVsc2UgaWYgKHpvbmUua2luZCA9PT0gJ2VkZ2UtcmlnaHQnKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt3aW5kb3cuaW5uZXJXaWR0aCAtIDE4fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTEwMCUsIC01MCUpJztcbiAgICB9IGVsc2Uge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gYCR7eH1weGA7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9IGAke3kgLSAzNH1weGA7XG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgLTEwMCUpJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNsZWFyWm9uZSgpOiB2b2lkIHtcbiAgICB0aGlzLnpvbmUgPSBudWxsO1xuICAgIHRoaXMuZHJvcEVsPy5yZW1vdmUoKTtcbiAgICB0aGlzLmRyb3BFbCA9IG51bGw7XG4gICAgdGhpcy5kcm9wV2FzaEVsPy5yZW1vdmUoKTtcbiAgICB0aGlzLmRyb3BXYXNoRWwgPSBudWxsO1xuICAgIHRoaXMuZHJvcEhpbnRFbD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5kcm9wSGludEVsID0gbnVsbDtcbiAgICBmb3IgKGNvbnN0IGVsIG9mIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5iei1ob21lLWRyb3AtdGFyZ2V0JykpIHtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dHaG9zdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5naG9zdCkge1xuICAgICAgY29uc3QgZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgZy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0JztcbiAgICAgIGNvbnN0IGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC1pYyc7XG4gICAgICBzZXRJY29uKGljLCAnbGF5b3V0LWdyaWQnKTtcbiAgICAgIGNvbnN0IHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICB0LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QtdGl0bGUnO1xuICAgICAgdC50ZXh0Q29udGVudCA9ICflhaXlj6MnO1xuICAgICAgZy5hcHBlbmQoaWMsIHQpO1xuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChnKTtcbiAgICAgIHRoaXMuZ2hvc3QgPSBnO1xuICAgIH1cbiAgICB0aGlzLmdob3N0LnN0eWxlLmxlZnQgPSBgJHt4ICsgMTR9cHhgO1xuICAgIHRoaXMuZ2hvc3Quc3R5bGUudG9wID0gYCR7eSArIDE0fXB4YDtcbiAgICB0aGlzLmdob3N0LnN0eWxlLmRpc3BsYXkgPSAnZmxleCc7XG4gIH1cblxuICBwcml2YXRlIGNsZWFyR2hvc3QoKTogdm9pZCB7XG4gICAgdGhpcy5naG9zdD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5naG9zdCA9IG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDov4Hnp7sgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5Y+z5qCP5LiL5ouJIC8g5Y+z6ZSu6I+c5Y2V55So77ya5YWs5byA55qE5b2i5oCB6L+B56e75YWl5Y+jICovXG4gIHBsYWNlKGtpbmQ6IEhvc3RLaW5kKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgLy8g56e75Yqo56uv5rKh5pyJIHJpYmJvbi/nirbmgIHmoI/nrYnljp/nlJ/lrr/kuLvvvIzlkb3ku6TooYzliIfov4fljrvkvJrlg4/pnaLmnb/mtojlpLHvvJvokL3liLDmta7nqpdcbiAgICBpZiAoUGxhdGZvcm0uaXNNb2JpbGUgJiYgIVsnZmxvYXQnLCAnbGVmdCcsICdyaWdodCcsICd0YWInXS5pbmNsdWRlcyhraW5kKSkga2luZCA9ICdmbG9hdCc7XG4gICAgcmV0dXJuIHRoaXMubWlncmF0ZShraW5kKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgbWlncmF0ZShraW5kOiBIb3N0S2luZCwgZnJvbURyb3AgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIC8vIOWOn+WeiyBzZXRGb3JtIOWvueWQjOS4gOW9ouaAgeebtOaOpei/lOWbnu+8muS4jemHjeW7uuOAgeS4jemHjeaSreWFpeWculxuICAgIGlmIChraW5kID09PSB0aGlzLmtpbmQgJiYgdGhpcy5pc1Zpc2libGUoKSkgcmV0dXJuO1xuICAgIC8vIOe8qeeVpeW9ouaAge+8iOi0tOi+uS/lupXmoI8v5bKb77yJ5rKh5pyJ5Y+v6KeB6Z2i5p2/77yMcm9vdCDlj6/og73ov5jkuI3lrZjlnKjvvJvlhYjpgKDlh7rmnaXlho3mkKxcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBvd25lciA9IHRoaXMub3duZXJPZihyb290KTtcbiAgICBjb25zdCBvbGRQYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgY29uc3Qgb2xkUmVjdCA9IG93bmVyICYmIG9sZFBhbmVsID8gb2xkUGFuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkgOiBudWxsO1xuICAgIGNvbnN0IG9sZFJhZGl1cyA9IG9sZFBhbmVsID8gZ2V0Q29tcHV0ZWRTdHlsZShvbGRQYW5lbCkuYm9yZGVyUmFkaXVzIDogJzE4cHgnO1xuICAgIGNvbnN0IG9sZExlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6XG4gICAgICBjYXNlICdyaWdodCc6XG4gICAgICAgIGF3YWl0IHRoaXMub3BlblNpZGUoa2luZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAndGFiJzpcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnYm90dG9tJzpcbiAgICAgICAgdGhpcy5tb3VudEJvdHRvbSgpO1xuICAgICAgICB0aGlzLnNob3dQb3AoJ2JvdHRvbScpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XG4gICAgICAgIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICAgICAgdGhpcy5zaG93UG9wKCdpc2xhbmQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgICAgICB0aGlzLm9wZW5FZGdlKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnZWRnZS1yaWdodCc6XG4gICAgICAgIHRoaXMubW91bnRFZGdlKCdyaWdodCcpO1xuICAgICAgICB0aGlzLm9wZW5FZGdlKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAncmliYm9uJzpcbiAgICAgICAgdGhpcy5tb3VudFJpYmJvbkVudHJ5KCk7XG4gICAgICAgIHRoaXMuc2hvd1BvcCgncmliYm9uJyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnc3RhdHVzYmFyJzpcbiAgICAgICAgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgICAgIHRoaXMuc2hvd1BvcCgnc3RhdHVzYmFyJyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgICAgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG4gICAgICAgIHRoaXMuc2hvd1BvcCgnaGVhZGVyJyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgZGVmYXVsdDpcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICB9XG4gICAgLy8g57yp55Wl5b2i5oCB55qE5YWl5Zy65Yqo5Zyo6Kem5Y+R54mp5pys6Lqr77yIZG9ja1Jpc2UgLyBpc2xhbmREcm9wIC8gcmFpbEluIC8gc3BvdFB1bHNl77yJ77yMXG4gICAgLy8g6Z2i5p2/5LiO5by55bGC6Ieq5bex5LiN5YGa5L2N56e74oCU4oCU5LiO5Y6f5Z6L5LiA6Ie044CCXG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nIHx8IGtpbmQgPT09ICdpc2xhbmQnIHx8IGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0J1xuICAgICAgfHwga2luZCA9PT0gJ3JpYmJvbicgfHwga2luZCA9PT0gJ3N0YXR1c2JhcicgfHwga2luZCA9PT0gJ2hlYWRlcicpIHtcbiAgICAgIHRoaXMuZW50ZXIoa2luZCk7XG4gICAgfVxuICAgIC8vIOWGheWuueW3sue7j+aMguWIsOaWsOWuv+S4u+WQjuWGjeWFs+aXp+eahOWOn+eUn+mhte+8mm9uQ2xvc2Ug6YeMIGNvbnRhaW5zKHJvb3QpIOS4uuWBh++8jFxuICAgIC8vIOS4jeS8muaKiuWImuaQrOi1sOeahOmdouadv+WPiOaUtuWbnuWvhOWtmOaKveWxieOAglxuICAgIGNvbnN0IG5vd0xlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIGlmIChvbGRMZWFmICYmIG9sZExlYWYgIT09IG5vd0xlYWYpIG9sZExlYWYuZGV0YWNoKCk7XG4gICAgY29uc3QgbmV3UGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xuICAgIGlmICghZnJvbURyb3AgJiYgb2xkUmVjdCAmJiBvbGRSZWN0LndpZHRoID4gMCAmJiBuZXdQYW5lbCkgdGhpcy5wbGF5TW9ycGgob2xkUmVjdCwgb2xkUmFkaXVzLCBuZXdQYW5lbCwga2luZCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmjaLlvaLmgIHliqjmlYjvvJrnurjniYcgKyDlvq7np7vlhaXlnLogPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBwcml2YXRlIHBsYXlNb3JwaChmcm9tOiBET01SZWN0LCByYWRpdXM6IHN0cmluZywgcGFuZWw6IEhUTUxFbGVtZW50LCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGNvbnN0IHRva2VuID0gKyt0aGlzLm1vcnBoVG9rZW47XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgLy8g55u05o6l5omT5byA5pe25oyC5LiK55qE5YWl5Zy65Yqo55S75q+UIC0tcmV2ZWFsIOabtOWFt+S9k++8jOWFiOaRmOaOie+8jOWQpuWImeW+ruenu+S4jeS8muaSreaUvlxuICAgIGlmIChyb290KSB7XG4gICAgICBmb3IgKGNvbnN0IGNscyBvZiBBcnJheS5mcm9tKHJvb3QuY2xhc3NMaXN0KSkge1xuICAgICAgICBpZiAoY2xzLnN0YXJ0c1dpdGgoJ2J6LWhvbWUtaG9zdC0tZW50ZXItJykpIHJvb3QuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xuICAgICAgfVxuICAgIH1cbiAgICBwYW5lbC5jbGFzc0xpc3QuYWRkKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XG4gICAgY29uc3QgdG8gPSBwYW5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAodG8ud2lkdGggPCAyIHx8IHRvLmhlaWdodCA8IDIpIHtcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLm1vcnBoRWw/LnJlbW92ZSgpO1xuICAgIGNvbnN0IGdob3N0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZ2hvc3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtbW90aW9uLWdob3N0JztcbiAgICBnaG9zdC5zdHlsZS5sZWZ0ID0gYCR7ZnJvbS5sZWZ0fXB4YDtcbiAgICBnaG9zdC5zdHlsZS50b3AgPSBgJHtmcm9tLnRvcH1weGA7XG4gICAgZ2hvc3Quc3R5bGUud2lkdGggPSBgJHtmcm9tLndpZHRofXB4YDtcbiAgICBnaG9zdC5zdHlsZS5oZWlnaHQgPSBgJHtmcm9tLmhlaWdodH1weGA7XG4gICAgZ2hvc3Quc3R5bGUuYm9yZGVyUmFkaXVzID0gcmFkaXVzO1xuICAgIGdob3N0LmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctZ3JpcFwiPjwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctYnJhbmRcIj4ke2JyYW5kSHRtbCgxOCl9PC9zcGFuPmA7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChnaG9zdCk7XG4gICAgdGhpcy5tb3JwaEVsID0gZ2hvc3Q7XG4gICAgY29uc3QgYSA9IGdob3N0LmFuaW1hdGUoW1xuICAgICAgeyBsZWZ0OiBgJHtmcm9tLmxlZnR9cHhgLCB0b3A6IGAke2Zyb20udG9wfXB4YCwgd2lkdGg6IGAke2Zyb20ud2lkdGh9cHhgLCBoZWlnaHQ6IGAke2Zyb20uaGVpZ2h0fXB4YCwgYm9yZGVyUmFkaXVzOiByYWRpdXMgfSxcbiAgICAgIHsgbGVmdDogYCR7dG8ubGVmdH1weGAsIHRvcDogYCR7dG8udG9wfXB4YCwgd2lkdGg6IGAke3RvLndpZHRofXB4YCwgaGVpZ2h0OiBgJHt0by5oZWlnaHR9cHhgLCBib3JkZXJSYWRpdXM6IGdldENvbXB1dGVkU3R5bGUocGFuZWwpLmJvcmRlclJhZGl1cyB9LFxuICAgIF0sIHsgZHVyYXRpb246IDM0MCwgZWFzaW5nOiAnY3ViaWMtYmV6aWVyKC4yMiwuOCwuMjQsMSknLCBmaWxsOiAnZm9yd2FyZHMnIH0pO1xuICAgIGxldCBsYW5kZWQgPSBmYWxzZTtcbiAgICBjb25zdCBsYW5kID0gKCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKGxhbmRlZCB8fCB0b2tlbiAhPT0gdGhpcy5tb3JwaFRva2VuKSByZXR1cm47XG4gICAgICBsYW5kZWQgPSB0cnVlO1xuICAgICAgZ2hvc3QucmVtb3ZlKCk7XG4gICAgICBpZiAodGhpcy5tb3JwaEVsID09PSBnaG9zdCkgdGhpcy5tb3JwaEVsID0gbnVsbDtcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xuICAgIH07XG4gICAgYS5vbmZpbmlzaCA9IGxhbmQ7XG4gICAgd2luZG93LnNldFRpbWVvdXQobGFuZCwgNzAwKTtcbiAgfVxuXG4gIHByaXZhdGUgcmV2ZWFsUGFuZWwocGFuZWw6IEhUTUxFbGVtZW50LCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGNvbnN0IGRpcjogUmVjb3JkPHN0cmluZywgW251bWJlciwgbnVtYmVyXT4gPSB7XG4gICAgICBsZWZ0OiBbLTYsIDBdLCByaWdodDogWzYsIDBdLCB0YWI6IFswLCA4XSwgYm90dG9tOiBbMCwgOF0sIGlzbGFuZDogWzAsIC04XSxcbiAgICAgICdlZGdlLWxlZnQnOiBbLTYsIDBdLCAnZWRnZS1yaWdodCc6IFs2LCAwXSwgcmliYm9uOiBbLTYsIDBdLCBzdGF0dXNiYXI6IFswLCA4XSwgaGVhZGVyOiBbMCwgLThdLCBmbG9hdDogWzAsIDhdLFxuICAgIH07XG4gICAgY29uc3QgZCA9IGRpcltraW5kXSB8fCBbMCwgOF07XG4gICAgcGFuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0tcngnLCBgJHtkWzBdfXB4YCk7XG4gICAgcGFuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0tcnknLCBgJHtkWzFdfXB4YCk7XG4gICAgcGFuZWwuY2xhc3NMaXN0LmFkZCgnYnpobS1wYW5lbC0tcmV2ZWFsJyk7XG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0tcmV2ZWFsJyk7XG4gICAgICBwYW5lbC5zdHlsZS5yZW1vdmVQcm9wZXJ0eSgnLS1yeCcpO1xuICAgICAgcGFuZWwuc3R5bGUucmVtb3ZlUHJvcGVydHkoJy0tcnknKTtcbiAgICB9LCAzNDApO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcywgZmxvYXRTaXplOiB0aGlzLmZsb2F0U2l6ZSB9O1xuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCBkYXRhKTtcbiAgICB9LCAyNTApO1xuICB9XG5cbiAgLyoqIOWIhyB0YWIg5pe25oqK44CM5Y+z5LiK6KeS5Zu+5qCH44CN6KGl5Yiw5paw55qE5r+A5rS76KeG5Zu+ICovXG4gIG9uQWN0aXZlTGVhZkNoYW5nZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5raW5kID09PSAnaGVhZGVyJykgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gIH1cblxuICAvKiog5Yig6Zmk5pW05Lu95Ymv5pys77ya5YWI5YWz5o6J5a6D6Ieq5bex55qE5Y6f55Sf6aG177yM5YaN5pGY5a6/5Li7ICovXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgIH1cbiAgICB0aGlzLmRpc3Bvc2UoKTtcbiAgfVxuXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICAgIGlmICh0aGlzLnRhYkRyYWdHdWFyZCkge1xuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy50YWJEcmFnR3VhcmQucG9pbnRlcmRvd24sIHRydWUpO1xuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIHRoaXMudGFiRHJhZ0d1YXJkLm1vdXNlZG93biwgdHJ1ZSk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignZHJhZ3N0YXJ0JywgdGhpcy50YWJEcmFnR3VhcmQuZHJhZ3N0YXJ0LCB0cnVlKTtcbiAgICAgIHRoaXMudGFiRHJhZ0d1YXJkID0gbnVsbDtcbiAgICB9XG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyPy5kaXNjb25uZWN0KCk7XG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyID0gbnVsbDtcbiAgICB0aGlzLm1vcnBoVG9rZW4gKz0gMTtcbiAgICB0aGlzLm1vcnBoRWw/LnJlbW92ZSgpO1xuICAgIHRoaXMubW9ycGhFbCA9IG51bGw7XG4gICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgdGhpcy5jbGVhckdob3N0KCk7XG4gICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuZmxvYXRMYXllcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5mbG9hdExheWVyID0gbnVsbDtcbiAgICB0aGlzLnNoZWxmPy5yZW1vdmUoKTtcbiAgICB0aGlzLnNoZWxmID0gbnVsbDtcbiAgICB0aGlzLnBhbmVsLmRlc3Ryb3koKTtcbiAgfVxufVxuIiwgIi8qKlxuICog6aaW6aG155qE5Y6f55Sf6KeG5Zu+77yI5L6n5qCP6aG1IC8g5qCH562+6aG15a6/5Li755qE6L295L2T77yJ44CCXG4gKiDop4blm77mnKzouqvkuI3muLLmn5PlhoXlrrnvvJrlhoXlrrnmoLnvvIguYnotaG9tZS1ob3N077yJ55Sx5a6/5Li7566h55CG5Zmo5pCs6L+b5p2l77yM6KeG5Zu+5Y+q5o+Q5L6b5a655Zmo44CCXG4gKlxuICog5q+P5Liq6Z2i5p2/5Ymv5pys5LiA5Liq54us56uL55qEIHZpZXcgdHlwZe+8jOi/meagt+WkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOS+p+agjy/moIfnrb7pobXph4zvvIxcbiAqIGRldGFjaCDml7bkuZ/lj6rliqjoh6rlt7HpgqPkuIDku73jgIJcbiAqL1xuaW1wb3J0IHsgSXRlbVZpZXcsIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEhvc3RNYW5hZ2VyIH0gZnJvbSAnLi9ob3N0JztcblxuZXhwb3J0IGNvbnN0IEhPTUVfVklFV19QUkVGSVggPSAnYnotaG9tZS12aWV3Jztcbi8qKiDkuLvlia/mnKzmsr/nlKjml6cgdmlldyB0eXBl77yM5Y2H57qn5ZCO5L6n5qCP6YeM5Y6f5pyJ55qE5YWl5Y+j6aG15LiN5Lya5Y+Y5oiQ56m66KeG5Zu+ICovXG5leHBvcnQgY29uc3QgSE9NRV9WSUVXX1RZUEUgPSBIT01FX1ZJRVdfUFJFRklYO1xuXG5leHBvcnQgZnVuY3Rpb24gaG9tZVZpZXdUeXBlKGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGNvcHlJZCA9PT0gJ21haW4nID8gSE9NRV9WSUVXX1RZUEUgOiBgJHtIT01FX1ZJRVdfUFJFRklYfS0ke2NvcHlJZH1gO1xufVxuXG5leHBvcnQgY2xhc3MgSG9tZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgbWFuYWdlcjogSG9zdE1hbmFnZXI7XG4gIHByaXZhdGUgdmlld1R5cGU6IHN0cmluZztcbiAgcHJpdmF0ZSB0aXRsZU9mOiAoKSA9PiBzdHJpbmc7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgbWFuYWdlcjogSG9zdE1hbmFnZXIsIHZpZXdUeXBlOiBzdHJpbmcsIHRpdGxlT2Y6ICgpID0+IHN0cmluZykge1xuICAgIHN1cGVyKGxlYWYpO1xuICAgIHRoaXMubWFuYWdlciA9IG1hbmFnZXI7XG4gICAgdGhpcy52aWV3VHlwZSA9IHZpZXdUeXBlO1xuICAgIHRoaXMudGl0bGVPZiA9IHRpdGxlT2Y7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnZpZXdUeXBlO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy50aXRsZU9mKCk7XG4gIH1cblxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdsYXlvdXQtZ3JpZCc7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtdmlldy1jb250ZW50Jyk7XG4gICAgLy8gT2JzaWRpYW4g5Y+q57uZ5YaF572u6KeG5Zu+5oyCIGRhdGEtdHlwZe+8m+iHquW3seihpeS4iu+8jOagt+W8j+S4juWklumDqOiEmuacrOaJjeiupOW+l+WHuui/meaYr+mmlumhtVxuICAgIHRoaXMuY29udGVudEVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtbGVhZi1jb250ZW50Jyk/LnNldEF0dHJpYnV0ZSgnZGF0YS10eXBlJywgdGhpcy52aWV3VHlwZSk7XG4gICAgdGhpcy5tYW5hZ2VyLmF0dGFjaFRvVmlldyh0aGlzKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5tYW5hZ2VyLmRldGFjaEZyb21WaWV3KHRoaXMpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDnurjmhJ/lvLnlsYLvvJrmt7vliqDlhaXlj6MgLyDorr7nva7jgIJcbiAqXG4gKiDkuI3nu6fmib8gT2JzaWRpYW4g5Y6f55SfIE1vZGFsIOeahOWkluWjs++8muWxguaMguWcqCBib2R577yM5qC35byP5YWo6YOo6LWwIGJ6aG0tbWRsLSrvvIxcbiAqIOi/meagt+i+ueahhuOAgemYtOW9seOAgemXtOi3neaJjeiDveWSjCBkZXNpZ24vZm9ybXMtcHJvdG90eXBlLmh0bWwg5a+56b2Q44CCXG4gKi9cbmltcG9ydCB7IEFwcCwgTm90aWNlLCBURmlsZSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgYnJhbmRIdG1sLCBlbnRyeUdseXBoSHRtbCwgaWNvbkh0bWwgfSBmcm9tICcuL3BhbmVsJztcbmltcG9ydCB7IENPTVBBTklPTlMsIENPTVBBTklPTl9DT0xPUiB9IGZyb20gJy4vY29tcGFuaW9ucyc7XG5pbXBvcnQgeyBDb25maXJtTW9kYWwgfSBmcm9tICcuL2NvbmZpcm0tbW9kYWwnO1xuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7XG4gIGluZmVyVGFyZ2V0S2luZCxcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXG4gIG5hbWVGcm9tUGF0aCxcbiAgdGFyZ2V0T2YsXG59IGZyb20gJy4vdGFyZ2V0cyc7XG5cbnR5cGUgU291cmNlSWQgPSAnYWxsJyB8ICdieicgfCAncGx1Z2luJyB8ICdjb21tYW5kJyB8ICdub3RlJyB8ICdmaWxlJyB8ICdsaW5rJyB8ICdzY3JpcHQnO1xudHlwZSBBZGRLaW5kID0gRXhjbHVkZTxTb3VyY2VJZCwgJ2FsbCc+O1xuXG5pbnRlcmZhY2UgQWRkQ2FuZGlkYXRlIHtcbiAga2V5OiBzdHJpbmc7XG4gIHNvdXJjZTogQWRkS2luZDtcbiAga2luZDogRW50cnlUYXJnZXRLaW5kO1xuICBuYW1lOiBzdHJpbmc7XG4gIGNvbG9yOiBzdHJpbmc7XG4gIGljb246IHN0cmluZztcbiAgLyoqIOesrOS6jOihjO+8muadpea6kCAvIOi3r+W+hCAvIOWRveS7pCBpZCAqL1xuICBzb3VyY2VUZXh0OiBzdHJpbmc7XG4gIC8qKiDooYzlsL7ooYzkuLror7TmmI4gKi9cbiAgbWV0YTogc3RyaW5nO1xuICB0YWc6IHN0cmluZztcbiAgZGVzYz86IHN0cmluZztcbiAgY29tbWFuZD86IHN0cmluZztcbiAgcGF0aD86IHN0cmluZztcbiAgdXJsPzogc3RyaW5nO1xufVxuXG5pbnRlcmZhY2UgQWRkR3JvdXAge1xuICBpZDogQWRkS2luZDtcbiAgbjogc3RyaW5nO1xuICBzdWI6IHN0cmluZztcbn1cblxuY29uc3QgS0lORF9VSTogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgeyBpY29uOiBzdHJpbmc7IGNvbG9yOiBzdHJpbmc7IHRhZzogc3RyaW5nOyBtZXRhOiBzdHJpbmcgfT4gPSB7XG4gIGNvbW1hbmQ6IHsgaWNvbjogJ2NvbW1hbmQnLCBjb2xvcjogJyM2RTU2Q0YnLCB0YWc6ICflkb3ku6QnLCBtZXRhOiAn5omn6KGM5ZG95LukJyB9LFxuICBub3RlOiB7IGljb246ICdmaWxlJywgY29sb3I6ICcjQjA3QTRBJywgdGFnOiAnTWFya2Rvd24nLCBtZXRhOiAn5omT5byA56yU6K6wJyB9LFxuICBmaWxlOiB7IGljb246ICdmaWxlJywgY29sb3I6ICcjNkI3QThGJywgdGFnOiAn5paH5Lu2JywgbWV0YTogJ+m7mOiupOaJk+W8gCcgfSxcbiAgaW1hZ2U6IHsgaWNvbjogJ2ltYWdlJywgY29sb3I6ICcjM0Q3QkQ2JywgdGFnOiAn5Zu+54mHJywgbWV0YTogJ+mihOiniCcgfSxcbiAgdmlkZW86IHsgaWNvbjogJ2ZpbG0nLCBjb2xvcjogJyNEOThBMUYnLCB0YWc6ICfop4bpopEnLCBtZXRhOiAn5YaF5bWM5pKt5pS+JyB9LFxuICBhdWRpbzogeyBpY29uOiAnZmlsbScsIGNvbG9yOiAnIzNEN0JENicsIHRhZzogJ+mfs+mikScsIG1ldGE6ICfmkq3mlL4nIH0sXG4gIGxpbms6IHsgaWNvbjogJ2xpbmsnLCBjb2xvcjogJyMyRjlFNUYnLCB0YWc6ICfpk77mjqUnLCBtZXRhOiAn5rWP6KeI5Zmo5omT5byAJyB9LFxuICBzY3JpcHQ6IHsgaWNvbjogJ3Rlcm1pbmFsJywgY29sb3I6ICcjQzI0MTBDJywgdGFnOiAn6ISa5pysJywgbWV0YTogJ+i/kOihjOWJjeehruiupCcgfSxcbn07XG5cbmNvbnN0IEtJTkRTOiBBcnJheTx7IGlkOiBTb3VyY2VJZDsgbjogc3RyaW5nOyBpOiBzdHJpbmcgfT4gPSBbXG4gIHsgaWQ6ICdhbGwnLCBuOiAn5YWo6YOoJywgaTogJ2xheW91dCcgfSxcbiAgeyBpZDogJ2J6JywgbjogJ0JaIOezu+WIlycsIGk6ICdib29rJyB9LFxuICB7IGlkOiAncGx1Z2luJywgbjogJ+aPkuS7ticsIGk6ICdwbHVnaW4nIH0sXG4gIHsgaWQ6ICdjb21tYW5kJywgbjogJ+WRveS7pCcsIGk6ICdjb21tYW5kJyB9LFxuICB7IGlkOiAnbm90ZScsIG46ICfnrJTorrAnLCBpOiAnZmlsZScgfSxcbiAgeyBpZDogJ2ZpbGUnLCBuOiAn5paH5Lu2JywgaTogJ2ZpbGUnIH0sXG4gIHsgaWQ6ICdsaW5rJywgbjogJ+mTvuaOpScsIGk6ICdsaW5rJyB9LFxuICB7IGlkOiAnc2NyaXB0JywgbjogJ+iEmuacrCcsIGk6ICd0ZXJtaW5hbCcgfSxcbl07XG5cbi8qKiDkuI7ljp/lnovjgIzlhajpg6jjgI3pppblsY/pobrluo/kuIDoh7TvvJrlkb3ku6Qg4oaSIOeslOiusCDihpIg5paH5Lu2IOKGkiDpk77mjqUg4oaSIOiEmuacrCDihpIgQlog4oaSIOaPkuS7tiAqL1xuY29uc3QgR1JPVVBTOiBBZGRHcm91cFtdID0gW1xuICB7IGlkOiAnY29tbWFuZCcsIG46ICflkb3ku6QnLCBzdWI6ICfmoLjlv4MgLyDmj5Lku7YnIH0sXG4gIHsgaWQ6ICdub3RlJywgbjogJ+eslOiusCcsIHN1YjogJ01hcmtkb3duJyB9LFxuICB7IGlkOiAnZmlsZScsIG46ICfmlofku7YnLCBzdWI6ICfku7vmhI/moLzlvI8nIH0sXG4gIHsgaWQ6ICdsaW5rJywgbjogJ+mTvuaOpScsIHN1YjogJ2h0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycgfSxcbiAgeyBpZDogJ3NjcmlwdCcsIG46ICfohJrmnKwnLCBzdWI6ICfov5DooYzliY3noa7orqQnIH0sXG4gIHsgaWQ6ICdieicsIG46ICdCWiDns7vliJcnLCBzdWI6ICflhoXnva4nIH0sXG4gIHsgaWQ6ICdwbHVnaW4nLCBuOiAn5o+S5Lu2Jywgc3ViOiAn5bey5rOo5YaM5ZG95LukJyB9LFxuXTtcblxuY29uc3QgQlpfSUNPTjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2J6LXJlYWRlcic6ICdib29rJyxcbiAgJ2J6LXJldmlldyc6ICdyZXBlYXQnLFxuICAnYnotYmlsbCc6ICd3YWxsZXQnLFxufTtcblxuY29uc3QgQlpfQ09MT1I6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gICdiei1yZWFkZXInOiAnIzhBNkEzQScsXG4gICdiei1yZXZpZXcnOiAnIzZFNTZDRicsXG4gICdiei1iaWxsJzogJyMyRjlFNUYnLFxufTtcblxuY29uc3QgU1BMSVRfS0VZID0gJ2J6LWhvbWUtcGFuZWwtc3BsaXQnO1xuXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHM6IHVua25vd24pOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHMgPz8gJycpXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcbiAgICAucmVwbGFjZSgvPC9nLCAnJmx0OycpXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcbiAgICAucmVwbGFjZSgvJy9nLCAnJiMzOTsnKTtcbn1cblxuZnVuY3Rpb24gc3dhdGNoKGNvbG9yOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gYHN0eWxlPVwiY29sb3I6JHtlc2NhcGVIdG1sKGNvbG9yKX07YmFja2dyb3VuZDpjb2xvci1taXgoaW4gc3JnYiwgJHtlc2NhcGVIdG1sKGNvbG9yKX0gMTIlLCB0cmFuc3BhcmVudClcImA7XG59XG5cbi8qKlxuICog5Y+q6LSf6LSj57q45oSf5bGC5pys6Lqr77yb5LiA5Liq6Z2i5p2/5Ymv5pys5LiA5Liq5a6e5L6L44CCXG4gKiBhZGQvc2V0dGluZ3Mg5YWx55So5ZCM5LiA5LiqIGxheWVy77yM5p2l5Zue5YiH5o2i5pe25L+d55WZ44CM6L+U5Zue5LiK5LiA5bGC44CN44CCXG4gKi9cbmV4cG9ydCBjbGFzcyBQYXBlck92ZXJsYXkge1xuICBwcml2YXRlIGFwcDogQXBwO1xuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xuICBwcml2YXRlIGNvcHlJZDogc3RyaW5nO1xuICBwcml2YXRlIGxheWVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIG1vZGU6ICdhZGQnIHwgJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHJldHVyblRvOiAnYWRkJyB8ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhZGRLaW5kOiBTb3VyY2VJZCA9ICdhbGwnO1xuICBwcml2YXRlIGFkZFF1ZXJ5ID0gJyc7XG4gIHByaXZhdGUgc2V0VGFiID0gJ2dlbmVyYWwnO1xuICBwcml2YXRlIHNldHRpbmdzU2Nyb2xsID0gMDtcbiAgcHJpdmF0ZSBhZGRSZXN1bHRzU2Nyb2xsID0gMDtcbiAgcHJpdmF0ZSBvbkxheWVyQ2xpY2sgPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVDbGljayhlKTtcbiAgcHJpdmF0ZSBvbkxheWVySW5wdXQgPSAoZTogRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlSW5wdXQoZSk7XG4gIHByaXZhdGUgb25MYXllckNoYW5nZSA9IChlOiBFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVDaGFuZ2UoZSk7XG4gIHByaXZhdGUgb25MYXllcktleSA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUtleShlKTtcbiAgcHJpdmF0ZSBsYXN0QWRkZWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwbHVnaW46IEJ6SG9tZVBsdWdpbiwgY29weUlkOiBzdHJpbmcpIHtcbiAgICB0aGlzLmFwcCA9IGFwcDtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLmNvcHlJZCA9IGNvcHlJZDtcbiAgfVxuXG4gIG9wZW5BZGQoYmFjazogJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5yZXR1cm5UbyA9IGJhY2s7XG4gICAgdGhpcy5tb2RlID0gJ2FkZCc7XG4gICAgdGhpcy5hZGRLaW5kID0gJ2FsbCc7XG4gICAgdGhpcy5hZGRRdWVyeSA9ICcnO1xuICAgIHRoaXMuYWRkUmVzdWx0c1Njcm9sbCA9IDA7XG4gICAgdGhpcy5tb3VudCh0aGlzLmFkZEhUTUwoKSk7XG4gICAgdGhpcy5mb2N1c0FkZFNlYXJjaCgpO1xuICB9XG5cbiAgLyoqIOaWh+S7tuiPnOWNlSAvIOW9k+WJjeeslOiusO+8muebtOaOpeW4puedgOi3r+W+hOaJk+W8gO+8jOiQveWcqOOAjOiHquWumuS5ieOAjemCo+S4gOihjCAqL1xuICBvcGVuQWRkRm9yUGF0aChwYXRoOiBzdHJpbmcsIGJhY2s6ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbCk6IHZvaWQge1xuICAgIHRoaXMucmV0dXJuVG8gPSBiYWNrO1xuICAgIHRoaXMubW9kZSA9ICdhZGQnO1xuICAgIHRoaXMuYWRkS2luZCA9ICdhbGwnO1xuICAgIHRoaXMuYWRkUXVlcnkgPSBwYXRoO1xuICAgIHRoaXMuYWRkUmVzdWx0c1Njcm9sbCA9IDA7XG4gICAgdGhpcy5tb3VudCh0aGlzLmFkZEhUTUwoKSk7XG4gICAgdGhpcy5mb2N1c0FkZFNlYXJjaCgpO1xuICB9XG5cbiAgb3BlblNldHRpbmdzKHRhYiA9ICdnZW5lcmFsJywgYmFjazogJ2FkZCcgfCBudWxsID0gbnVsbCk6IHZvaWQge1xuICAgIHRoaXMucmV0dXJuVG8gPSBiYWNrO1xuICAgIHRoaXMubW9kZSA9ICdzZXR0aW5ncyc7XG4gICAgdGhpcy5zZXRUYWIgPSB0YWI7XG4gICAgdGhpcy5zZXR0aW5nc1Njcm9sbCA9IDA7XG4gICAgdGhpcy5tb3VudCh0aGlzLnNldHRpbmdzSFRNTCgpKTtcbiAgfVxuXG4gIC8qKiDpnaLmnb/plIDmr4EgLyDmj5Lku7bljbjovb3vvJrlj6rmlLblsYLvvIzkuI3lho3mjInjgIzov5Tlm57kuIrkuIDlsYLjgI3ot7Plm57ljrsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJldHVyblRvID0gbnVsbDtcbiAgICB0aGlzLmRlc3Ryb3lMYXllcigpO1xuICB9XG5cbiAgY2xvc2UoKTogdm9pZCB7XG4gICAgY29uc3QgYmFjayA9IHRoaXMucmV0dXJuVG87XG4gICAgdGhpcy5kZXN0cm95TGF5ZXIoKTtcbiAgICBpZiAoYmFjayA9PT0gJ3NldHRpbmdzJykgdGhpcy5vcGVuU2V0dGluZ3MoJ2dlbmVyYWwnLCBudWxsKTtcbiAgICBlbHNlIGlmIChiYWNrID09PSAnYWRkJykgdGhpcy5vcGVuQWRkKG51bGwpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlsYIgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgbW91bnQoaHRtbDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgbW9kZSA9IHRoaXMubW9kZTtcbiAgICB0aGlzLmRlc3Ryb3lMYXllcigpO1xuICAgIHRoaXMubW9kZSA9IG1vZGU7XG4gICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBsYXllci5jbGFzc05hbWUgPSAnYnpobS1tZGwtbGF5ZXInO1xuICAgIGxheWVyLnNldEF0dHJpYnV0ZSgnZGF0YS1iemhtLW1kbCcsIHRoaXMubW9kZSB8fCAnJyk7XG4gICAgbGF5ZXIuaW5uZXJIVE1MID0gaHRtbDtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGxheWVyKTtcbiAgICB0aGlzLmxheWVyID0gbGF5ZXI7XG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLm9uTGF5ZXJDbGljayk7XG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCB0aGlzLm9uTGF5ZXJJbnB1dCk7XG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbkxheWVyQ2hhbmdlKTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkxheWVyS2V5LCB0cnVlKTtcbiAgICB0aGlzLmh5ZHJhdGVJY29ucyhsYXllcik7XG4gIH1cblxuICBwcml2YXRlIGRlc3Ryb3lMYXllcigpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubGF5ZXIpIHJldHVybjtcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcy5vbkxheWVyQ2xpY2spO1xuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcignaW5wdXQnLCB0aGlzLm9uTGF5ZXJJbnB1dCk7XG4gICAgdGhpcy5sYXllci5yZW1vdmVFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCB0aGlzLm9uTGF5ZXJDaGFuZ2UpO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uTGF5ZXJLZXksIHRydWUpO1xuICAgIHRoaXMubGF5ZXIucmVtb3ZlKCk7XG4gICAgdGhpcy5sYXllciA9IG51bGw7XG4gICAgdGhpcy5tb2RlID0gbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgaHlkcmF0ZUljb25zKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBzbG90IG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYnotbHVjaWRlXScpKSkge1xuICAgICAgc2V0SWNvbihzbG90LCBzbG90LmRhdGFzZXQuYnpMdWNpZGUgfHwgJ2JveCcpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZm9jdXNBZGRTZWFyY2goKTogdm9pZCB7XG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignW2RhdGEtYWRkLXNlYXJjaF0nKT8uZm9jdXMoKTtcbiAgICB9LCAwKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5re75YqgIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIGFkZEhUTUwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1jYXJkIGJ6aG0tbWRsLWNhcmQtLWFkZFwiIHJvbGU9XCJkaWFsb2dcIiBhcmlhLW1vZGFsPVwidHJ1ZVwiIGFyaWEtbGFiZWw9XCLmt7vliqDku7vkvZXkuJzopb9cIj5cbiAgICAgICR7dGhpcy5tb2RhbEhlYWQoJ+WFpeWPoyDCtyBBTllUSElORycsICfmt7vliqDku7vkvZXkuJzopb8nLCAn5o+S5Lu244CB5ZG95Luk44CB56yU6K6w44CB5paH5Lu244CB6ZO+5o6l44CB6ISa5pys77yM6YO96IO95Y+Y5oiQ5LiA6aG15YWl5Y+j44CC5rW357qz55m+5bed77yM5pyJ5a655LmD5aSn44CCJyl9XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtc2hlbGxcIj5cbiAgICAgICAgPGFzaWRlIGNsYXNzPVwiYnpobS1hZGQtc2lkZVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1zaWRlLWhlYWRcIj7mnaXmupA8L2Rpdj5cbiAgICAgICAgICAke0tJTkRTLm1hcCgoaykgPT4gdGhpcy5hZGRLaW5kSFRNTChrKSkuam9pbignJyl9XG4gICAgICAgIDwvYXNpZGU+XG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwiYnpobS1hZGQtcGFuZVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC1zZWFyY2hcIj4ke2ljb25IdG1sKCdzZWFyY2gnLCAxNCl9PGlucHV0IGRhdGEtYWRkLXNlYXJjaCB0eXBlPVwic2VhcmNoXCIgdmFsdWU9XCIke2VzY2FwZUh0bWwodGhpcy5hZGRRdWVyeSl9XCIgcGxhY2Vob2xkZXI9XCLmkJzlkb3ku6TjgIHnrJTorrDjgIHmlofku7bvvIzmiJbnspjotLTpk77mjqUgLyDot6/lvoTigKZcIiBhcmlhLWxhYmVsPVwi5pCc57Si5oiW57KY6LS06ZO+5o6l44CB6Lev5b6EXCIgYXV0b2ZvY3VzPjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1yZXN1bHRzXCI+JHt0aGlzLmFkZFJlc3VsdHNIVE1MKCl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWFkZGVkXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtYWRkZWQtaGVhZFwiPjxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7lt7Lmt7vliqA8L3NwYW4+PHNwYW4gY2xhc3M9XCJiemhtLWFkZC1jbnRcIj48c3BhbiBkYXRhLWFkZGVkLWNvdW50PiR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofTwvc3Bhbj4g5LiqPC9zcGFuPlxuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLWxpbmtcIiBkYXRhLW9wZW4tc2V0dGluZ3M9XCJlbnRyaWVzXCI+566h55CGPC9idXR0b24+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtY2hpcHNcIj4ke3RoaXMuYWRkQ2hpcHNIVE1MKCl9PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvc2VjdGlvbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWZvb3RcIj48c3Bhbj7mi5blhaXmlofku7bkuZ/lj6/ku6Ugwrcg5Y+q5a2Y5oyH6ZKI77yM5LiN5pCs5YaF5a65IMK3IOiEmuacrOi/kOihjOWJjeehruiupDwvc3Bhbj5cbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG4gYnpobS1tZGwtYnRuLS1wcmltYXJ5XCIgZGF0YS1tZGwtY2xvc2U+5a6M5oiQPC9idXR0b24+PC9kaXY+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgYWRkS2luZEhUTUwoazogeyBpZDogU291cmNlSWQ7IG46IHN0cmluZzsgaTogc3RyaW5nIH0pOiBzdHJpbmcge1xuICAgIGNvbnN0IGljID0gay5pZCA9PT0gJ2FsbCcgPyBicmFuZEh0bWwoMTIpIDogaWNvbkh0bWwoay5pLCAxMyk7XG4gICAgcmV0dXJuIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tYWRkLWtpbmQke3RoaXMuYWRkS2luZCA9PT0gay5pZCA/ICcgYnpobS1pcy1vbicgOiAnJ31cIiBkYXRhLWFkZC1raW5kPVwiJHtrLmlkfVwiPiR7aWN9PHNwYW4+JHtlc2NhcGVIdG1sKGsubil9PC9zcGFuPjwvYnV0dG9uPmA7XG4gIH1cblxuICBwcml2YXRlIGFkZENoaXBzSFRNTCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IGVudHJpZXMgPSB0aGlzLnBsdWdpbi5lbnRyaWVzRm9yKHRoaXMuY29weUlkKTtcbiAgICByZXR1cm4gZW50cmllcy5tYXAoKGUpID0+IHtcbiAgICAgIGNvbnN0IGNvbG9yID0gZS5jb2xvciB8fCAnIzZFNTZDRic7XG4gICAgICByZXR1cm4gYDxzcGFuIGNsYXNzPVwiYnpobS1hZGQtY2hpcFwiPjxpIHN0eWxlPVwiYmFja2dyb3VuZDoke2VzY2FwZUh0bWwoY29sb3IpfVwiPjwvaT4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+YDtcbiAgICB9KS5qb2luKCcnKTtcbiAgfVxuXG4gIHByaXZhdGUgYWRkUmVzdWx0c0hUTUwoKTogc3RyaW5nIHtcbiAgICBjb25zdCBjYW5kaWRhdGVzID0gdGhpcy5jYW5kaWRhdGVzKCk7XG4gICAgY29uc3QgcSA9IHRoaXMuYWRkUXVlcnkudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgZ3JvdXBzID0gR1JPVVBTXG4gICAgICAuZmlsdGVyKChnKSA9PiB0aGlzLmFkZEtpbmQgPT09ICdhbGwnIHx8IGcuaWQgPT09IHRoaXMuYWRkS2luZClcbiAgICAgIC5tYXAoKGcpID0+IHtcbiAgICAgICAgY29uc3QgaXRlbXMgPSBjYW5kaWRhdGVzLmZpbHRlcigoYykgPT4gYy5zb3VyY2UgPT09IGcuaWRcbiAgICAgICAgICAmJiAhdGhpcy5hbHJlYWR5QWRkZWQoYylcbiAgICAgICAgICAmJiAoIXEgfHwgYCR7Yy5uYW1lfSAke2Muc291cmNlVGV4dH0gJHtjLnRhZ30gJHtjLm1ldGF9YC50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEpKSk7XG4gICAgICAgIHJldHVybiBpdGVtcy5sZW5ndGggPyB0aGlzLmFkZEdyb3VwSFRNTChnLCBpdGVtcykgOiAnJztcbiAgICAgIH0pLmpvaW4oJycpO1xuICAgIGNvbnN0IGN1c3RvbVJhdyA9IHRoaXMuY3VzdG9tRnJvbVF1ZXJ5KHRoaXMuYWRkUXVlcnkpO1xuICAgIGNvbnN0IGN1c3RvbSA9IGN1c3RvbVJhdyAmJiAhdGhpcy5hbHJlYWR5QWRkZWQoY3VzdG9tUmF3KSA/IGN1c3RvbVJhdyA6IG51bGw7XG4gICAgY29uc3QgY3VzdG9tSFRNTCA9IGN1c3RvbSA/IGA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtcXVlcnlcIj4ke3RoaXMuYWRkUm93SFRNTChjdXN0b20sIHRydWUpfTwvZGl2PmAgOiAnJztcbiAgICBjb25zdCBlbXB0eSA9ICFncm91cHMgJiYgIWN1c3RvbTtcbiAgICByZXR1cm4gYCR7Y3VzdG9tSFRNTH0ke2dyb3Vwc30ke2VtcHR5ID8gJzxkaXYgY2xhc3M9XCJiemhtLWFkZC1lbXB0eVwiPuayoeacieaJvuWIsOOAguWPr+S7peebtOaOpeeymOi0tOmTvuaOpe+8jOaIluaLluWFpeS4gOS4quaWh+S7tuOAgjwvZGl2PicgOiAnJ31gO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRHcm91cEhUTUwoZzogQWRkR3JvdXAsIGl0ZW1zOiBBZGRDYW5kaWRhdGVbXSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtZ3JvdXBcIiBkYXRhLWFkZC1ncm91cD1cIiR7Zy5pZH1cIj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1ncm91cC1oZWFkXCI+PHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPiR7ZXNjYXBlSHRtbChnLm4pfTwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6aG0tYWRkLW1ldGFcIj4ke2VzY2FwZUh0bWwoZy5zdWIpfTwvc3Bhbj48L2Rpdj5cbiAgICAgICR7aXRlbXMubWFwKChjKSA9PiB0aGlzLmFkZFJvd0hUTUwoYywgZmFsc2UpKS5qb2luKCcnKX1cbiAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRSb3dIVE1MKGM6IEFkZENhbmRpZGF0ZSwgY3VzdG9tOiBib29sZWFuKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1yb3cke2N1c3RvbSA/ICcgYnpobS1hZGQtcm93LS1xdWVyeScgOiAnJ31cIiBkYXRhLWFkZC1rZXk9XCIke2VzY2FwZUh0bWwoYy5rZXkpfVwiJHtjdXN0b20gPyAnIGRhdGEtYWRkLWN1c3RvbScgOiAnJ30gZGF0YS1raW5kPVwiJHtjLmtpbmR9XCI+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tYWRkLWljXCIgJHtzd2F0Y2goYy5jb2xvcil9PiR7aWNvbkh0bWwoYy5pY29uLCAxNil9PC9zcGFuPlxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLW1haW5cIj48ZGl2IGNsYXNzPVwiYnpobS1hZGQtbmFtZVwiPjxiPiR7ZXNjYXBlSHRtbChjLm5hbWUpfTwvYj48c3BhbiBjbGFzcz1cImJ6aG0tYWRkLXRhZ1wiIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVIdG1sKGMuY29sb3IpfTtiYWNrZ3JvdW5kOmNvbG9yLW1peChpbiBzcmdiLCAke2VzY2FwZUh0bWwoYy5jb2xvcil9IDklLCB0cmFuc3BhcmVudClcIj4ke2VzY2FwZUh0bWwoYy50YWcpfTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgPHNwYW4+JHtlc2NhcGVIdG1sKGMuc291cmNlVGV4dCl9IMK3ICR7ZXNjYXBlSHRtbChjLm1ldGEpfTwvc3Bhbj48L2Rpdj5cbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1hZGQtYnRuXCIgZGF0YS1hZGQtYWN0aW9uPiR7aWNvbkh0bWwoJ3BsdXMnLCAxMil9PHNwYW4+5re75YqgPC9zcGFuPjwvYnV0dG9uPlxuICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIGNhbmRpZGF0ZXMoKTogQWRkQ2FuZGlkYXRlW10ge1xuICAgIGNvbnN0IG91dDogQWRkQ2FuZGlkYXRlW10gPSBbXTtcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XG4gICAgY29uc3QgdXNlZFBhdGhzID0gbmV3IFNldChlbnRyaWVzLm1hcCgoZSkgPT4gdGFyZ2V0T2YoZSk/LnBhdGgpLmZpbHRlcihCb29sZWFuKSBhcyBzdHJpbmdbXSk7XG4gICAgY29uc3QgdXNlZENvbW1hbmRzID0gbmV3IFNldChlbnRyaWVzLm1hcCgoZSkgPT4gdGFyZ2V0T2YoZSk/LmNvbW1hbmQgfHwgZS5jb21tYW5kKS5maWx0ZXIoQm9vbGVhbikgYXMgc3RyaW5nW10pO1xuICAgIGNvbnN0IGNvbW1hbmRzID0gdGhpcy5saXN0Q29tbWFuZHMoKTtcbiAgICBjb25zdCBjb21tYW5kSWRzID0gbmV3IFNldChjb21tYW5kcy5tYXAoKGMpID0+IGMuaWQpKTtcblxuICAgIC8vIOaguOW/g+WRveS7pCAvIOaPkuS7tuWRveS7pFxuICAgIGNvbnN0IGNvcmU6IEFkZENhbmRpZGF0ZVtdID0gW107XG4gICAgY29uc3QgcGx1Z2luQ21kczogQWRkQ2FuZGlkYXRlW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IGNtZCBvZiBjb21tYW5kcykge1xuICAgICAgaWYgKCFjbWQuaWQgfHwgIWNtZC5uYW1lKSBjb250aW51ZTtcbiAgICAgIGlmIChjbWQuaWQuc3RhcnRzV2l0aCgnYnotaG9tZTonKSkgY29udGludWU7XG4gICAgICBpZiAodXNlZENvbW1hbmRzLmhhcyhjbWQuaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHByZWZpeCA9IHRoaXMucGx1Z2luUHJlZml4KGNtZC5pZCk7XG4gICAgICBjb25zdCBpc1BsdWdpbiA9IHRoaXMuaXNQbHVnaW5Db21tYW5kKGNtZC5pZCk7XG4gICAgICBpZiAoaXNQbHVnaW4gJiYgdGhpcy5pc0J6Q29tbWFuZChjbWQuaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHVpID0gS0lORF9VSS5jb21tYW5kO1xuICAgICAgY29uc3QgaXRlbTogQWRkQ2FuZGlkYXRlID0ge1xuICAgICAgICBrZXk6IGBjb21tYW5kOiR7Y21kLmlkfWAsXG4gICAgICAgIHNvdXJjZTogaXNQbHVnaW4gPyAncGx1Z2luJyA6ICdjb21tYW5kJyxcbiAgICAgICAga2luZDogJ2NvbW1hbmQnLFxuICAgICAgICBuYW1lOiBjbWQubmFtZSxcbiAgICAgICAgY29sb3I6IGlzUGx1Z2luID8gJyMzRDdCRDYnIDogdWkuY29sb3IsXG4gICAgICAgIGljb246IGlzUGx1Z2luID8gJ3BsdWdpbicgOiAnY29tbWFuZCcsXG4gICAgICAgIHNvdXJjZVRleHQ6IGNtZC5pZCxcbiAgICAgICAgbWV0YTogJ+aJp+ihjOWRveS7pCcsXG4gICAgICAgIHRhZzogaXNQbHVnaW4gPyAn5o+S5Lu25ZG95LukJyA6ICfmoLjlv4Plkb3ku6QnLFxuICAgICAgICBkZXNjOiBjbWQuaWQsXG4gICAgICAgIGNvbW1hbmQ6IGNtZC5pZCxcbiAgICAgIH07XG4gICAgICAoaXNQbHVnaW4gPyBwbHVnaW5DbWRzIDogY29yZSkucHVzaChpdGVtKTtcbiAgICB9XG4gICAgb3V0LnB1c2goLi4uY29yZS5zbGljZSgwLCAxMiksIC4uLnBsdWdpbkNtZHMuc2xpY2UoMCwgMTIpKTtcblxuICAgIC8vIEJaIOezu+WIl++8muWPquWIl+acrOacuuW3suazqOWGjOeahOWRveS7pO+8jOmBv+WFjeaKiuOAjOeCueS6huayoeWPjeW6lOOAjeeahOWFpeWPo+aUvui/m+adpVxuICAgIGZvciAoY29uc3Qgc3BlYyBvZiBDT01QQU5JT05TKSB7XG4gICAgICBpZiAoIWNvbW1hbmRJZHMuaGFzKHNwZWMuY29tbWFuZCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHVzZWRDb21tYW5kcy5oYXMoc3BlYy5jb21tYW5kKSkgY29udGludWU7XG4gICAgICBvdXQucHVzaCh7XG4gICAgICAgIGtleTogYGJ6OiR7c3BlYy5pZH1gLFxuICAgICAgICBzb3VyY2U6ICdieicsXG4gICAgICAgIGtpbmQ6ICdjb21tYW5kJyxcbiAgICAgICAgbmFtZTogc3BlYy5lbnRyeU5hbWUsXG4gICAgICAgIGNvbG9yOiBCWl9DT0xPUltzcGVjLmlkXSB8fCBDT01QQU5JT05fQ09MT1Jbc3BlYy5pZF0gfHwgJyM2RTU2Q0YnLFxuICAgICAgICBpY29uOiBCWl9JQ09OW3NwZWMuaWRdIHx8ICdib29rJyxcbiAgICAgICAgc291cmNlVGV4dDogYCR7c3BlYy5uYW1lfSDCtyAke3NwZWMuY29tbWFuZH1gLFxuICAgICAgICBtZXRhOiBzcGVjLmRlc2MsXG4gICAgICAgIHRhZzogJ0JaJyxcbiAgICAgICAgZGVzYzogc3BlYy5kZXNjLFxuICAgICAgICBjb21tYW5kOiBzcGVjLmNvbW1hbmQsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyDnrJTorrAgLyDmlofku7ZcbiAgICBjb25zdCBmaWxlcyA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcbiAgICAgIC5maWx0ZXIoKGYpID0+ICF1c2VkUGF0aHMuaGFzKGYucGF0aCkpXG4gICAgICAuc29ydCgoYSwgYikgPT4gKGIuc3RhdD8ubXRpbWUgfHwgMCkgLSAoYS5zdGF0Py5tdGltZSB8fCAwKSk7XG4gICAgY29uc3Qgbm90ZXMgPSBmaWxlcy5maWx0ZXIoKGYpID0+IGYuZXh0ZW5zaW9uID09PSAnbWQnKS5zbGljZSgwLCA4KTtcbiAgICBjb25zdCBvdGhlcnMgPSBmaWxlcy5maWx0ZXIoKGYpID0+IGYuZXh0ZW5zaW9uICE9PSAnbWQnKS5zbGljZSgwLCA4KTtcbiAgICBmb3IgKGNvbnN0IGYgb2Ygbm90ZXMpIG91dC5wdXNoKHRoaXMuZmlsZUNhbmRpZGF0ZShmLCAnbm90ZScpKTtcbiAgICBmb3IgKGNvbnN0IGYgb2Ygb3RoZXJzKSBvdXQucHVzaCh0aGlzLmZpbGVDYW5kaWRhdGUoZiwgaW5mZXJUYXJnZXRLaW5kKGYucGF0aCkpKTtcbiAgICByZXR1cm4gb3V0O1xuICB9XG5cbiAgcHJpdmF0ZSBmaWxlQ2FuZGlkYXRlKGZpbGU6IFRGaWxlLCBraW5kOiBFbnRyeVRhcmdldEtpbmQpOiBBZGRDYW5kaWRhdGUge1xuICAgIGNvbnN0IHVpID0gS0lORF9VSVtraW5kXTtcbiAgICBjb25zdCBlcHViID0gZmlsZS5leHRlbnNpb24udG9Mb3dlckNhc2UoKSA9PT0gJ2VwdWInO1xuICAgIGNvbnN0IGNvbG9yID0gZXB1YiA/ICcjMkY5RTVGJyA6IHVpLmNvbG9yO1xuICAgIGNvbnN0IGljb24gPSBlcHViID8gJ2Jvb2snIDogdWkuaWNvbjtcbiAgICBjb25zdCB0YWcgPSBlcHViID8gJ0VQVUInIDogdWkudGFnO1xuICAgIGNvbnN0IG1ldGEgPSBlcHViID8gJ+eUqCBieiBSZWFkZXIg5omT5byAJyA6IHVpLm1ldGE7XG4gICAgcmV0dXJuIHtcbiAgICAgIGtleTogYGZpbGU6JHtmaWxlLnBhdGh9YCxcbiAgICAgIHNvdXJjZToga2luZCA9PT0gJ25vdGUnID8gJ25vdGUnIDogJ2ZpbGUnLFxuICAgICAga2luZCxcbiAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aChmaWxlLnBhdGgpLFxuICAgICAgY29sb3IsXG4gICAgICBpY29uLFxuICAgICAgc291cmNlVGV4dDogZmlsZS5wYXRoLFxuICAgICAgbWV0YSxcbiAgICAgIHRhZyxcbiAgICAgIGRlc2M6IGZpbGUucGF0aCxcbiAgICAgIHBhdGg6IGZpbGUucGF0aCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBsaXN0Q29tbWFuZHMoKTogQXJyYXk8eyBpZDogc3RyaW5nOyBuYW1lOiBzdHJpbmc7IGljb24/OiBzdHJpbmcgfT4ge1xuICAgIGNvbnN0IGNvbW1hbmRzID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xuICAgICAgY29tbWFuZHM/OiB7IGxpc3RDb21tYW5kcz86ICgpID0+IEFycmF5PHsgaWQ6IHN0cmluZzsgbmFtZTogc3RyaW5nOyBpY29uPzogc3RyaW5nIH0+IH07XG4gICAgfSkuY29tbWFuZHM7XG4gICAgaWYgKCFjb21tYW5kcz8ubGlzdENvbW1hbmRzKSByZXR1cm4gW107XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBjb21tYW5kcy5saXN0Q29tbWFuZHMoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBbXTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBsdWdpblByZWZpeChpZDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBjb25zdCBzZXAgPSBpZC5pbmRleE9mKCc6Jyk7XG4gICAgaWYgKHNlcCA+IDApIHJldHVybiBpZC5zbGljZSgwLCBzZXApO1xuICAgIGNvbnN0IGZsYXQgPSAvXihbYS16MC05XSspLS9pLmV4ZWMoaWQpO1xuICAgIHJldHVybiBmbGF0ID8gZmxhdFsxXSA6ICcnO1xuICB9XG5cbiAgcHJpdmF0ZSBpc1BsdWdpbkNvbW1hbmQoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHByZWZpeCA9IHRoaXMucGx1Z2luUHJlZml4KGlkKTtcbiAgICBpZiAoIXByZWZpeCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IG1hbmlmZXN0cyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfSB9KS5wbHVnaW5zPy5tYW5pZmVzdHM7XG4gICAgcmV0dXJuICEhbWFuaWZlc3RzICYmIE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChtYW5pZmVzdHMsIHByZWZpeCk7XG4gIH1cblxuICBwcml2YXRlIGlzQnpDb21tYW5kKGlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gaWQuc3RhcnRzV2l0aCgnYno6JykgfHwgaWQuc3RhcnRzV2l0aCgnYnotJykgfHwgQ09NUEFOSU9OUy5zb21lKChzKSA9PiBpZC5zdGFydHNXaXRoKGAke3MuaWR9OmApIHx8IGlkLnN0YXJ0c1dpdGgoYCR7cy5pZH0tYCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBhbHJlYWR5QWRkZWQoYzogQWRkQ2FuZGlkYXRlKTogYm9vbGVhbiB7XG4gICAgY29uc3QgZW50cmllcyA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGlmIChjLmNvbW1hbmQpIHJldHVybiBlbnRyaWVzLnNvbWUoKGUpID0+ICh0YXJnZXRPZihlKT8uY29tbWFuZCB8fCBlLmNvbW1hbmQpID09PSBjLmNvbW1hbmQpO1xuICAgIGlmIChjLnBhdGgpIHJldHVybiBlbnRyaWVzLnNvbWUoKGUpID0+IHRhcmdldE9mKGUpPy5wYXRoID09PSBjLnBhdGgpO1xuICAgIGlmIChjLnVybCkgcmV0dXJuIGVudHJpZXMuc29tZSgoZSkgPT4gdGFyZ2V0T2YoZSk/LnVybCA9PT0gYy51cmwpO1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxuXG4gIHByaXZhdGUgY3VzdG9tRnJvbVF1ZXJ5KHZhbHVlOiBzdHJpbmcpOiBBZGRDYW5kaWRhdGUgfCBudWxsIHtcbiAgICBjb25zdCB2ID0gdmFsdWUudHJpbSgpO1xuICAgIGlmICghdikgcmV0dXJuIG51bGw7XG4gICAgaWYgKC9eKGh0dHBzP3xvYnNpZGlhbnxtYWlsdG8pOi9pLnRlc3QodikpIHtcbiAgICAgIGNvbnN0IHNjaGVtZSA9IHYuc3BsaXQoJzonKVswXS50b0xvd2VyQ2FzZSgpO1xuICAgICAgbGV0IGhvc3QgPSAnJztcbiAgICAgIHRyeSB7IGhvc3QgPSBuZXcgVVJMKHYpLmhvc3RuYW1lOyB9IGNhdGNoIHsgLyogbWFpbHRvIC8g6Z2e5qCH5YeG6ZO+5o6lICovIH1cbiAgICAgIGNvbnN0IG1haWwgPSBzY2hlbWUgPT09ICdtYWlsdG8nO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAga2V5OiAnY3VzdG9tJyxcbiAgICAgICAgc291cmNlOiAnbGluaycsXG4gICAgICAgIGtpbmQ6ICdsaW5rJyxcbiAgICAgICAgbmFtZTogaG9zdCB8fCAobWFpbCA/ICfpgq7ku7bpk77mjqUnIDogc2NoZW1lID09PSAnb2JzaWRpYW4nID8gJ09ic2lkaWFuIOmTvuaOpScgOiAn5paw6ZO+5o6lJyksXG4gICAgICAgIGNvbG9yOiAnIzJGOUU1RicsXG4gICAgICAgIGljb246ICdsaW5rJyxcbiAgICAgICAgc291cmNlVGV4dDogdixcbiAgICAgICAgbWV0YTogbWFpbCA/ICfpgq7ku7YnIDogJ+a1j+iniOWZqOaJk+W8gCcsXG4gICAgICAgIHRhZzogJ+mTvuaOpScsXG4gICAgICAgIGRlc2M6IHYsXG4gICAgICAgIHVybDogdixcbiAgICAgIH07XG4gICAgfVxuICAgIGNvbnN0IGlzUGF0aCA9IC9eW0EtWmEtel06W1xcXFwvXS8udGVzdCh2KSB8fCAvXlxcLnswLDJ9W1xcXFwvXS8udGVzdCh2KTtcbiAgICBjb25zdCBiYXNlID0gdi5zcGxpdCgvW1xcXFwvXS8pLnBvcCgpIHx8IHY7XG4gICAgY29uc3QgZXh0ID0gKGJhc2Uuc3BsaXQoJy4nKS5wb3AoKSB8fCAnJykudG9Mb3dlckNhc2UoKTtcbiAgICBjb25zdCBrbm93biA9IFsnZXB1YicsICdwZGYnLCAncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICd3ZWJwJywgJ21wNCcsICdtb3YnLCAnd2VibScsICdtcDMnLCAnd2F2JywgJ200YScsICdtZCcsICdqcycsICdqc29uJywgJ2NzcycsICd6aXAnXTtcbiAgICBpZiAoIWlzUGF0aCAmJiAha25vd24uaW5jbHVkZXMoZXh0KSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3Qga2luZCA9IGV4dCA9PT0gJ2VwdWInID8gJ2ZpbGUnIDogaW5mZXJUYXJnZXRLaW5kKHYpO1xuICAgIGNvbnN0IHVpID0gS0lORF9VSVtraW5kXTtcbiAgICBjb25zdCBlcHViID0gZXh0ID09PSAnZXB1Yic7XG4gICAgcmV0dXJuIHtcbiAgICAgIGtleTogJ2N1c3RvbScsXG4gICAgICBzb3VyY2U6IGVwdWIgPyAnZmlsZScgOiBraW5kID09PSAnc2NyaXB0JyA/ICdzY3JpcHQnIDoga2luZCA9PT0gJ2xpbmsnID8gJ2xpbmsnIDoga2luZCA9PT0gJ25vdGUnID8gJ25vdGUnIDogJ2ZpbGUnLFxuICAgICAga2luZCxcbiAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aCh2KSxcbiAgICAgIGNvbG9yOiBlcHViID8gJyMyRjlFNUYnIDogdWkuY29sb3IsXG4gICAgICBpY29uOiBlcHViID8gJ2Jvb2snIDogdWkuaWNvbixcbiAgICAgIHNvdXJjZVRleHQ6IHYsXG4gICAgICBtZXRhOiBlcHViID8gJ+eUqCBieiBSZWFkZXIg5omT5byAJyA6IHVpLm1ldGEsXG4gICAgICB0YWc6IGVwdWIgPyAnRVBVQicgOiB1aS50YWcsXG4gICAgICBkZXNjOiB2LFxuICAgICAgcGF0aDogdixcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRDYW5kaWRhdGUoYzogQWRkQ2FuZGlkYXRlLCByb3c6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgbGV0IG9rID0gZmFsc2U7XG4gICAgaWYgKGMua2luZCA9PT0gJ2NvbW1hbmQnICYmIGMuY29tbWFuZCkge1xuICAgICAgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcbiAgICAgICAgbmFtZTogYy5uYW1lLFxuICAgICAgICBraW5kOiAnY29tbWFuZCcsXG4gICAgICAgIHBhdGg6IGMuY29tbWFuZCxcbiAgICAgICAgaWNvbjogYy5pY29uLFxuICAgICAgICBjb2xvcjogYy5jb2xvcixcbiAgICAgICAgZGVzYzogYy5kZXNjLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChjLmtpbmQgPT09ICdsaW5rJyAmJiBjLnVybCkge1xuICAgICAgaWYgKCFpc1NhZmVFeHRlcm5hbFVybChjLnVybCkpIHtcbiAgICAgICAgbmV3IE5vdGljZSgn6ZO+5o6l5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oeyBuYW1lOiBjLm5hbWUsIGtpbmQ6ICdsaW5rJywgdXJsOiBjLnVybCwgaWNvbjogYy5pY29uLCBjb2xvcjogYy5jb2xvciwgZGVzYzogYy5kZXNjIH0pO1xuICAgIH0gZWxzZSBpZiAoYy5wYXRoKSB7XG4gICAgICBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oe1xuICAgICAgICBuYW1lOiBjLm5hbWUsXG4gICAgICAgIGtpbmQ6IGMua2luZCxcbiAgICAgICAgcGF0aDogYy5wYXRoLFxuICAgICAgICBpY29uOiBjLmljb24sXG4gICAgICAgIGNvbG9yOiBjLmNvbG9yLFxuICAgICAgICBkZXNjOiBjLmRlc2MsXG4gICAgICB9KTtcbiAgICB9XG4gICAgaWYgKCFvaykgcmV0dXJuO1xuICAgIHRoaXMubGFzdEFkZGVkID0gYy5rZXk7XG4gICAgcm93LmNsYXNzTGlzdC5hZGQoJ2J6aG0taXMtYWRkZWQnKTtcbiAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAodGhpcy5tb2RlICE9PSAnYWRkJyB8fCAhdGhpcy5sYXllcikgcmV0dXJuO1xuICAgICAgdGhpcy5yZWZyZXNoQWRkUmVzdWx0cygpO1xuICAgIH0sIDE4MCk7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hBZGRSZXN1bHRzKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xuICAgIGNvbnN0IGJveCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWFkZC1yZXN1bHRzJyk7XG4gICAgaWYgKGJveCkge1xuICAgICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gYm94LnNjcm9sbFRvcDtcbiAgICAgIGJveC5pbm5lckhUTUwgPSB0aGlzLmFkZFJlc3VsdHNIVE1MKCk7XG4gICAgICBib3guc2Nyb2xsVG9wID0gdGhpcy5hZGRSZXN1bHRzU2Nyb2xsO1xuICAgIH1cbiAgICBjb25zdCBjb3VudCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLWFkZGVkLWNvdW50XScpO1xuICAgIGlmIChjb3VudCkgY291bnQudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RoKTtcbiAgICBjb25zdCBjaGlwcyA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWFkZC1jaGlwcycpO1xuICAgIGlmIChjaGlwcykgY2hpcHMuaW5uZXJIVE1MID0gdGhpcy5hZGRDaGlwc0hUTUwoKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g6K6+572uIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIHNldHRpbmdzSFRNTCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IHRhYnMgPSBbXG4gICAgICB7IGlkOiAnZ2VuZXJhbCcsIG46ICfluLjop4QnLCBpOiAnZmxvYXQnIH0sXG4gICAgICB7IGlkOiAnZW50cmllcycsIG46ICflhaXlj6MnLCBpOiAnZ3JpcCcsIGM6IFN0cmluZyh0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKS5sZW5ndGgpIH0sXG4gICAgICB7IGlkOiAndGltZWxpbmUnLCBuOiAn5pe26Ze057q/JywgaTogJ2dyYXBoJywgYzogJ0wyJyB9LFxuICAgIF07XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtY2FyZCBiemhtLW1kbC1jYXJkLS1zZXRcIiByb2xlPVwiZGlhbG9nXCIgYXJpYS1tb2RhbD1cInRydWVcIiBhcmlhLWxhYmVsPVwi6K6+572uXCI+XG4gICAgICAke3RoaXMubW9kYWxIZWFkKCdieiBob21lIMK3IFNFVFRJTkdTJywgJ+iuvue9ricsICfpnaLmnb/mgI7kuYjlh7rnjrDjgIHlhaXlj6PmgI7kuYjmjpLjgIHml7bpl7Tnur/orrDlpJrkuYXjgILmiYDmnInlvIDlhbPpg73lnKjov5nph4zvvIzkuI3ot7MgT2JzaWRpYW4g5Y6f55Sf6K6+572u44CCJyl9XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtc2hlbGxcIj5cbiAgICAgICAgPG5hdiBjbGFzcz1cImJ6aG0tc2V0LW5hdlwiIGFyaWEtbGFiZWw9XCLorr7nva7liIbnu4RcIj5cbiAgICAgICAgICAke3RhYnMubWFwKCh0KSA9PiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLXNldC10YWIke3RoaXMuc2V0VGFiID09PSB0LmlkID8gJyBiemhtLWlzLW9uJyA6ICcnfVwiIGRhdGEtc2V0LXRhYj1cIiR7dC5pZH1cIj4ke2ljb25IdG1sKHQuaSwgMTQpfTxzcGFuPiR7dC5ufTwvc3Bhbj4ke3QuYyA/IGA8c3BhbiBjbGFzcz1cImJ6aG0tc2V0LWNvdW50XCI+JHt0LmN9PC9zcGFuPmAgOiAnJ308L2J1dHRvbj5gKS5qb2luKCcnKX1cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtbmF2LWZvb3RcIj5ieiBob21lIMK3IDAuMzwvZGl2PlxuICAgICAgICA8L25hdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmVcIj4ke3RoaXMuc2V0dGluZ3NQYW5lSFRNTCgpfTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtZm9vdFwiPjxzcGFuPuiuvue9ruWPquS/neWtmOWcqOacrOacuiDCtyDkuI3lhpnlupM8L3NwYW4+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tcHJpbWFyeVwiIGRhdGEtbWRsLWNsb3NlPuWujOaIkDwvYnV0dG9uPjwvZGl2PlxuICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIHNldHRpbmdzUGFuZUhUTUwoKTogc3RyaW5nIHtcbiAgICBpZiAodGhpcy5zZXRUYWIgPT09ICdlbnRyaWVzJykgcmV0dXJuIHRoaXMuZW50cmllc1BhbmVIVE1MKCk7XG4gICAgaWYgKHRoaXMuc2V0VGFiID09PSAndGltZWxpbmUnKSByZXR1cm4gdGhpcy50aW1lbGluZVBhbmVIVE1MKCk7XG4gICAgcmV0dXJuIHRoaXMuZ2VuZXJhbFBhbmVIVE1MKCk7XG4gIH1cblxuICBwcml2YXRlIGdlbmVyYWxQYW5lSFRNTCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IHBjdCA9IHRoaXMuY3VycmVudFNwbGl0UGN0KCk7XG4gICAgY29uc3QgZm9ybSA9IHRoaXMucGx1Z2luLmRlZmF1bHRGb3JtO1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmUtaGVhZFwiPjxoND7luLjop4Q8L2g0PjxwPumdouadv+aAjuS5iOWHuueOsOOAgem7mOiupOWBnOWcqOWTquWEv+OAgjwvcD48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7miZPlvIDml7Y8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6buY6K6k5b2i5oCBJywgJ+aJk+W8gOaXtuWFiOWBnOWcqOmAieS4reeahOW9ouaAge+8m+WFtuS9meW9ouaAgeWcqOWPs+S4iuinkuWIh+aNoicsIHRoaXMuc2VnbWVudEhUTUwoJ2Zvcm0nLCBbXG4gICAgICAgICAgeyB2OiAnZmxvYXQnLCBuOiAn5rWu56qXJyB9LFxuICAgICAgICAgIHsgdjogJ2JvdHRvbScsIG46ICflupXmoI8nIH0sXG4gICAgICAgICAgeyB2OiAnbGFzdCcsIG46ICfkuIrmrKEnIH0sXG4gICAgICAgIF0sIGZvcm0pKX1cbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+e8qeeVpeW9ouaAgScsICfmgqzlgZznn63mmoLlsZXlvIDvvIznp7vlvIDoh6rliqjmlLbotbcnLCB0aGlzLnN3aXRjaEhUTUwoJ2hvdmVyLWV4cGFuZCcsIHRoaXMucGx1Z2luLmhvdmVyRXhwYW5kKSl9XG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmgaLlpI3kuIrmrKHkvY3nva4nLCAn6YeN5ZCv5ZCO5Zue5Yiw5LiK5qyh55qE6JC954K55LiO5bC65a+4JywgdGhpcy5zd2l0Y2hIVE1MKCdyZXN0b3JlLWZsb2F0JywgdGhpcy5wbHVnaW4ucmVzdG9yZUZsb2F0KSl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7mta7nqpc8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6buY6K6k5bC65a+4JywgJ+WuvSDDlyDpq5gnLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC12YWx1ZVwiPjg0MCDDlyA2MDA8L3NwYW4+Jyl9XG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkuKTmoI/mr5TkvosnLCBg5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVgLCBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1saW5rXCIgZGF0YS1zcGxpdC1yZXNldD7lpI3kvY0gNDYlPC9idXR0b24+YCl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxwIGNsYXNzPVwiYnpobS1zZXQtbm90ZVwiPuaLluWKqOa1rueql+S4remXtOeahOWIhuWJsue6v+S5n+iDveaUueavlOS+i++8m+WPjOWHu+WkjeS9jeOAguiuvue9ruWPquS/neWtmOWcqOacrOacuuOAgjwvcD5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnRyaWVzUGFuZUhUTUwoKTogc3RyaW5nIHtcbiAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICBjb25zdCByb3dzID0gYWxsLm1hcCgoZSkgPT4ge1xuICAgICAgY29uc3QgaGlkZGVuID0gdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGUuaWQpO1xuICAgICAgY29uc3Qgc3ViID0gZS5kZXNjIHx8IHRhcmdldE9mKGUpPy5wYXRoIHx8IHRhcmdldE9mKGUpPy5jb21tYW5kIHx8IGUuaWQ7XG4gICAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1lbnRyeVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tc2V0LWdyaXBcIiB0aXRsZT1cIuaLluWKqOaOkuW6j1wiPiR7aWNvbkh0bWwoJ2dyaXAnLCAxMil9PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tc2V0LWljXCIgc3R5bGU9XCJjb2xvcjoke2VzY2FwZUh0bWwoZS5jb2xvciB8fCAnIzZFNTZDRicpfTtiYWNrZ3JvdW5kOmNvbG9yLW1peChpbiBzcmdiLCAke2VzY2FwZUh0bWwoZS5jb2xvciB8fCAnIzZFNTZDRicpfSAxMSUsIHRyYW5zcGFyZW50KVwiPiR7ZW50cnlHbHlwaEh0bWwoZSwgMTMpfTwvc3Bhbj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LW1haW5cIj48Yj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L2I+PHNwYW4+JHtlc2NhcGVIdG1sKHN1Yil9PC9zcGFuPjwvZGl2PlxuICAgICAgICAke3RoaXMuc3dpdGNoSFRNTChgZW50cnk6JHtlLmlkfWAsICFoaWRkZW4pfVxuICAgICAgPC9kaXY+YDtcbiAgICB9KS5qb2luKCcnKTtcbiAgICBjb25zdCBjb25maXJtID0gdGhpcy5wbHVnaW4uZ2V0RGF0YSgpLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZTtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5YWl5Y+jPC9oND48cD7mi5bliqjmjpLluo/vvJvlhbPmjonnmoTlhaXlj6PkuI3liKDmlbDmja7jgII8L3A+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZW50cmllc1wiPiR7cm93cyB8fCAnPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+6L+Y5rKh5pyJ5YWl5Y+j44CCPC9wPid9PC9kaXY+XG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tc2V0LWFkZGJ0blwiIGRhdGEtYWRkLW9wZW4+JHtpY29uSHRtbCgncGx1cycsIDEzKX3mt7vliqDlhaXlj6M8L2J1dHRvbj5cbiAgICAgIDxwIGNsYXNzPVwiYnpobS1zZXQtbm90ZVwiPuWFpeWPo+WPquWtmOaMh+mSiO+8jOS4jeaQrOWGheWuue+8m+WFs+aOieWQjuaVsOaNruS7jeWcqOWOn+WkhOOAgjwvcD5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7ohJrmnKw8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5omn6KGM6ISa5pys5YmN56Gu6K6kJywgJ+WFs+aOieWQju+8jOeCueWHu+iEmuacrOWFpeWPo+S8muebtOaOpeaJp+ihjO+8jOS4jeWGjeW8ueehruiupOeql+OAguWPquW7uuiuruWcqOiHquW3seWujOWFqOS/oeS7u+eahOW6k+mHjOWFs+OAgicsIHRoaXMuc3dpdGNoSFRNTCgnc2NyaXB0LWNvbmZpcm0nLCBjb25maXJtKSl9XG4gICAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSB0aW1lbGluZVBhbmVIVE1MKCk6IHN0cmluZyB7XG4gICAgY29uc3QgZGF5cyA9IHRoaXMucGx1Z2luLnRpbWVsaW5lRGF5cztcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5pe26Ze057q/PC9oND48cD7lj6rorrDliqjkvZzvvIzkuI3mkKzmraPmlofjgII8L3A+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZ3JvdXBcIj48aDU+6K6w5b2VPC9oNT5cbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+iusOW9leaIkeeahOaTjeS9nCcsICfor7vkuabjgIHlpI3kuaDjgIHorrDotKbov5nkupvliqjkvZzkvJrlh7rnjrDlnKjku4rlpKnnmoTml7bpl7Tnur8nLCB0aGlzLnN3aXRjaEhUTUwoJ3JlY29yZC10aW1lbGluZScsIHRoaXMucGx1Z2luLnJlY29yZFRpbWVsaW5lKSl9XG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkv53nlZnojIPlm7QnLCAn6LaF6L+H6L+Z5Liq5pe26Ze055qE6K6w5b2V6Ieq5Yqo5pS26LW3JywgdGhpcy5zZWdtZW50SFRNTCgnZGF5cycsIFtcbiAgICAgICAgICB7IHY6ICc3JywgbjogJzcg5aSpJyB9LFxuICAgICAgICAgIHsgdjogJzMwJywgbjogJzMwIOWkqScgfSxcbiAgICAgICAgICB7IHY6ICc5MCcsIG46ICc5MCDlpKknIH0sXG4gICAgICAgIF0sIFN0cmluZyhkYXlzKSkpfVxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5pWw5o2u5rqQJywgJ+acrOacuuWKqOS9nOiusOW9lSDCtyBkYXRhLmpzb24nLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC1waWxsXCI+5bey6L+e5o6lPC9zcGFuPicpfVxuICAgICAgPC9kaXY+XG4gICAgICA8cCBjbGFzcz1cImJ6aG0tc2V0LW5vdGVcIj7ml7bpl7Tnur/mjIkgTDIg5Yqo5L2c57qn6K6w5b2V77ya5YWl5Y+j44CB5Yqo5L2c44CB5pWw6YeP5LiO5pe26Ze077yb5LiN5oqT5q2j5paH44CB5LiN5oqT5Y2h54mH5YaF5a6544CC5rKh5pyJ6KGM5Li65rWB55qE5o+S5Lu25Lya55WZ56m644CCPC9wPlxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWFjdGlvbnNcIj48YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLWJ0blwiIGRhdGEtdGltZWxpbmUtZXhwb3J0PiR7aWNvbkh0bWwoJ2Rvd25sb2FkJywgMTIpfeWvvOWHuiBKU09OPC9idXR0b24+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tZGFuZ2VyXCIgZGF0YS10aW1lbGluZS1jbGVhcj4ke2ljb25IdG1sKCd0cmFzaCcsIDEyKX3muIXnqbrorrDlvZU8L2J1dHRvbj48L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBtb2RhbEhlYWQoa2lja2VyOiBzdHJpbmcsIHRpdGxlOiBzdHJpbmcsIHN1Yjogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1oZWFkXCI+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwta2lja2VyXCI+JHticmFuZEh0bWwoMTIpfTxzcGFuPiR7ZXNjYXBlSHRtbChraWNrZXIpfTwvc3Bhbj48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC10aXRsZVwiPjxoMz4ke2VzY2FwZUh0bWwodGl0bGUpfTwvaDM+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwteFwiIGRhdGEtbWRsLWNsb3NlIGFyaWEtbGFiZWw9XCLlhbPpl61cIj4ke2ljb25IdG1sKCd4JywgMTYpfTwvYnV0dG9uPjwvZGl2PlxuICAgICAgPHAgY2xhc3M9XCJiemhtLW1kbC1zdWJcIj4ke2VzY2FwZUh0bWwoc3ViKX08L3A+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgc2V0Um93SFRNTCh0aXRsZTogc3RyaW5nLCBzdWI6IHN0cmluZywgY29udHJvbDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1yb3dcIj48ZGl2IGNsYXNzPVwiYnpobS1zZXQtbFwiPjxiPiR7ZXNjYXBlSHRtbCh0aXRsZSl9PC9iPjxzcGFuPiR7ZXNjYXBlSHRtbChzdWIpfTwvc3Bhbj48L2Rpdj4ke2NvbnRyb2x9PC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgc2VnbWVudEhUTUwoXG4gICAga2V5OiBzdHJpbmcsXG4gICAgb3B0aW9uczogQXJyYXk8eyB2OiBzdHJpbmc7IG46IHN0cmluZyB9PixcbiAgICB2YWx1ZTogc3RyaW5nLFxuICApOiBzdHJpbmcge1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXNlZ1wiPiR7b3B0aW9ucy5tYXAoKG8pID0+IGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBkYXRhLXNldC1zZWc9XCIke2VzY2FwZUh0bWwoa2V5KX1cIiBkYXRhLXZhbHVlPVwiJHtlc2NhcGVIdG1sKG8udil9XCIke28udiA9PT0gdmFsdWUgPyAnIGNsYXNzPVwiYnpobS1pcy1vblwiJyA6ICcnfT4ke2VzY2FwZUh0bWwoby5uKX08L2J1dHRvbj5gKS5qb2luKCcnKX08L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBzd2l0Y2hIVE1MKGtleTogc3RyaW5nLCBvbjogYm9vbGVhbik6IHN0cmluZyB7XG4gICAgcmV0dXJuIGA8bGFiZWwgY2xhc3M9XCJiemhtLXNldC1zd2l0Y2hcIj48aW5wdXQgdHlwZT1cImNoZWNrYm94XCIgZGF0YS1zZXQtdG9nZ2xlPVwiJHtlc2NhcGVIdG1sKGtleSl9XCIke29uID8gJyBjaGVja2VkJyA6ICcnfT48aT48L2k+PC9sYWJlbD5gO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50U3BsaXRQY3QoKTogbnVtYmVyIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmF3ID0gcGFyc2VGbG9hdChsb2NhbFN0b3JhZ2UuZ2V0SXRlbShTUExJVF9LRVkpIHx8ICcnKTtcbiAgICAgIGlmIChyYXcgPj0gMC4yICYmIHJhdyA8PSAwLjgpIHJldHVybiBNYXRoLnJvdW5kKHJhdyAqIDEwMCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDlj5bkuI3liLDlsLHmjInpu5jorqQgKi9cbiAgICB9XG4gICAgcmV0dXJuIDQ2O1xuICB9XG5cbiAgcHJpdmF0ZSBleHBvcnRUaW1lbGluZSgpOiB2b2lkIHtcbiAgICBjb25zdCBlbnRyaWVzID0gbmV3IE1hcCh0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xuICAgIGNvbnN0IGFjdGlvbnMgPSBbLi4uKHRoaXMucGx1Z2luLmdldERhdGEoKS5yZWNlbnQgfHwgW10pXVxuICAgICAgLnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0KVxuICAgICAgLm1hcCgocikgPT4gKHtcbiAgICAgICAgaWQ6IHIuaWQsXG4gICAgICAgIG5hbWU6IGVudHJpZXMuZ2V0KHIuaWQpPy5uYW1lIHx8IHIuaWQsXG4gICAgICAgIGF0OiByLmF0LFxuICAgICAgICB0aW1lOiBuZXcgRGF0ZShyLmF0KS50b0lTT1N0cmluZygpLFxuICAgICAgfSkpO1xuICAgIGNvbnN0IHBheWxvYWQgPSB7XG4gICAgICBhcHA6ICdieiBob21lJyxcbiAgICAgIHZlcnNpb246IDAuMyxcbiAgICAgIGV4cG9ydGVkQXQ6IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKSxcbiAgICAgIHJhbmdlRGF5czogdGhpcy5wbHVnaW4udGltZWxpbmVEYXlzLFxuICAgICAgYWN0aW9ucyxcbiAgICB9O1xuICAgIGNvbnN0IGJsb2IgPSBuZXcgQmxvYihbSlNPTi5zdHJpbmdpZnkocGF5bG9hZCwgbnVsbCwgMildLCB7IHR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJyB9KTtcbiAgICBjb25zdCB1cmwgPSBVUkwuY3JlYXRlT2JqZWN0VVJMKGJsb2IpO1xuICAgIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgYS5ocmVmID0gdXJsO1xuICAgIGEuZG93bmxvYWQgPSBgYnotaG9tZS10aW1lbGluZS0ke25ldyBEYXRlKCkudG9JU09TdHJpbmcoKS5zbGljZSgwLCAxMCl9Lmpzb25gO1xuICAgIGEuY2xpY2soKTtcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBVUkwucmV2b2tlT2JqZWN0VVJMKHVybCksIDE1MDApO1xuICAgIG5ldyBOb3RpY2UoYOW3suWvvOWHuiAke2FjdGlvbnMubGVuZ3RofSDmnaHml7bpl7Tnur/orrDlvZVgKTtcbiAgfVxuXG4gIHByaXZhdGUgY29uZmlybUNsZWFyVGltZWxpbmUoKTogdm9pZCB7XG4gICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICfmuIXnqbrml7bpl7Tnur8nLFxuICAgICAgYm9keTogJ+S8muWIoOaOieacrOacuuiusOW9leeahOaJgOacieWKqOS9nOWOhuWPsu+8m+WFpeWPo+acrOi6q+WSjOWOn+aWh+S7tumDveS4jeWPl+W9seWTjeOAgicsXG4gICAgICBjdGE6ICfmuIXnqbrorrDlvZUnLFxuICAgICAgZGFuZ2VyOiB0cnVlLFxuICAgICAgb25Db25maXJtOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGx1Z2luLmNsZWFyVGltZWxpbmUoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcbiAgICAgIH0sXG4gICAgfSkub3BlbigpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDkuovku7YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgaGFuZGxlQ2xpY2soZTogTW91c2VFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtbWRsLWNsb3NlXScpKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHRhYiA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXRhYl0nKTtcbiAgICBpZiAodGFiKSB7XG4gICAgICB0aGlzLnNldFRhYiA9IHRhYi5kYXRhc2V0LnNldFRhYiB8fCAnZ2VuZXJhbCc7XG4gICAgICB0aGlzLnNldHRpbmdzU2Nyb2xsID0gMDtcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3MoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qga2luZCA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtpbmRdJyk7XG4gICAgaWYgKGtpbmQpIHtcbiAgICAgIHRoaXMuYWRkS2luZCA9IChraW5kLmRhdGFzZXQuYWRkS2luZCB8fCAnYWxsJykgYXMgU291cmNlSWQ7XG4gICAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xuICAgICAgdGhpcy5yZW5kZXJBZGQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgYWRkID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1hZGQtYWN0aW9uXScpO1xuICAgIGlmIChhZGQpIHtcbiAgICAgIGNvbnN0IHJvdyA9IGFkZC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtleV0nKTtcbiAgICAgIGNvbnN0IGtleSA9IHJvdz8uZGF0YXNldC5hZGRLZXkgfHwgJyc7XG4gICAgICBjb25zdCBjYW5kaWRhdGUgPSBrZXkgPT09ICdjdXN0b20nXG4gICAgICAgID8gdGhpcy5jdXN0b21Gcm9tUXVlcnkodGhpcy5hZGRRdWVyeSlcbiAgICAgICAgOiB0aGlzLmNhbmRpZGF0ZXMoKS5maW5kKChjKSA9PiBjLmtleSA9PT0ga2V5KTtcbiAgICAgIGlmIChyb3cgJiYgY2FuZGlkYXRlKSB0aGlzLmFkZENhbmRpZGF0ZShjYW5kaWRhdGUsIHJvdyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG1hbmFnZSA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtb3Blbi1zZXR0aW5nc10nKTtcbiAgICBpZiAobWFuYWdlKSB7XG4gICAgICB0aGlzLm9wZW5TZXR0aW5ncyhtYW5hZ2UuZGF0YXNldC5vcGVuU2V0dGluZ3MgfHwgJ2VudHJpZXMnLCAnYWRkJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtYWRkLW9wZW5dJykpIHtcbiAgICAgIHRoaXMub3BlbkFkZCgnc2V0dGluZ3MnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1zcGxpdC1yZXNldF0nKSkge1xuICAgICAgdGhpcy5wbHVnaW4ucmVzZXRTcGxpdCh0aGlzLmNvcHlJZCk7XG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtdGltZWxpbmUtZXhwb3J0XScpKSB7XG4gICAgICB0aGlzLmV4cG9ydFRpbWVsaW5lKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtdGltZWxpbmUtY2xlYXJdJykpIHtcbiAgICAgIHRoaXMuY29uZmlybUNsZWFyVGltZWxpbmUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VnID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtc2VnXScpO1xuICAgIGlmIChzZWcpIHtcbiAgICAgIGNvbnN0IGtleSA9IHNlZy5kYXRhc2V0LnNldFNlZyB8fCAnJztcbiAgICAgIGNvbnN0IHZhbHVlID0gc2VnLmRhdGFzZXQudmFsdWUgfHwgJyc7XG4gICAgICBpZiAoa2V5ID09PSAnZm9ybScgJiYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJyB8fCB2YWx1ZSA9PT0gJ2xhc3QnKSkge1xuICAgICAgICB0aGlzLnBsdWdpbi5zZXREZWZhdWx0Rm9ybSh2YWx1ZSk7XG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ2RheXMnICYmICh2YWx1ZSA9PT0gJzcnIHx8IHZhbHVlID09PSAnMzAnIHx8IHZhbHVlID09PSAnOTAnKSkge1xuICAgICAgICB0aGlzLnBsdWdpbi5zZXRUaW1lbGluZURheXMoTnVtYmVyKHZhbHVlKSBhcyA3IHwgMzAgfCA5MCk7XG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVJbnB1dChlOiBFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGlucHV0ID0gZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICBpZiAoIWlucHV0Lm1hdGNoZXMoJ1tkYXRhLWFkZC1zZWFyY2hdJykpIHJldHVybjtcbiAgICB0aGlzLmFkZFF1ZXJ5ID0gaW5wdXQudmFsdWU7XG4gICAgdGhpcy5yZWZyZXNoQWRkUmVzdWx0cygpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVDaGFuZ2UoZTogRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgY29uc3Qga2V5ID0gaW5wdXQuZGF0YXNldC5zZXRUb2dnbGU7XG4gICAgaWYgKCFrZXkpIHJldHVybjtcbiAgICBpZiAoa2V5ID09PSAnc2NyaXB0LWNvbmZpcm0nKSB7XG4gICAgICB0aGlzLnBsdWdpbi5zZXRDb25maXJtU2NyaXB0cyhpbnB1dC5jaGVja2VkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGtleSA9PT0gJ2hvdmVyLWV4cGFuZCcpIHtcbiAgICAgIHRoaXMucGx1Z2luLnNldEhvdmVyRXhwYW5kKGlucHV0LmNoZWNrZWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoa2V5ID09PSAncmVzdG9yZS1mbG9hdCcpIHtcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlc3RvcmVGbG9hdChpbnB1dC5jaGVja2VkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGtleSA9PT0gJ3JlY29yZC10aW1lbGluZScpIHtcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlY29yZFRpbWVsaW5lKGlucHV0LmNoZWNrZWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoa2V5LnN0YXJ0c1dpdGgoJ2VudHJ5OicpKSB7XG4gICAgICBjb25zdCBpZCA9IGtleS5zbGljZSgnZW50cnk6Jy5sZW5ndGgpO1xuICAgICAgdGhpcy5wbHVnaW4uc2V0Q29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBpZCwgIWlucHV0LmNoZWNrZWQpO1xuICAgICAgdGhpcy5wbHVnaW4ucmVuZGVyQWxsKCk7XG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5rZXkgIT09ICdFc2NhcGUnKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgdGhpcy5jbG9zZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJBZGQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxheWVyIHx8IHRoaXMubW9kZSAhPT0gJ2FkZCcpIHJldHVybjtcbiAgICB0aGlzLm1vdW50KHRoaXMuYWRkSFRNTCgpKTtcbiAgICB0aGlzLmZvY3VzQWRkU2VhcmNoKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclNldHRpbmdzKHByZXNlcnZlU2Nyb2xsID0gZmFsc2UpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubGF5ZXIgfHwgdGhpcy5tb2RlICE9PSAnc2V0dGluZ3MnKSByZXR1cm47XG4gICAgY29uc3QgcGFuZSA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XG4gICAgY29uc3QgdG9wID0gcHJlc2VydmVTY3JvbGwgPyAocGFuZT8uc2Nyb2xsVG9wID8/IHRoaXMuc2V0dGluZ3NTY3JvbGwpIDogMDtcbiAgICB0aGlzLm1vdW50KHRoaXMuc2V0dGluZ3NIVE1MKCkpO1xuICAgIGNvbnN0IG5leHQgPSB0aGlzLmxheWVyPy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tc2V0LXBhbmUnKTtcbiAgICBpZiAobmV4dCkgbmV4dC5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cblxuICAvKiog57uZ6Z2i5p2/L+iuvue9rumhteWkjeeUqO+8muaKiuiuvue9ruWxgua7muWKqOS9jee9rueVmeS9jyAqL1xuICBwcml2YXRlIGNhcHR1cmVTZXR0aW5nc1Njcm9sbCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYW5lID0gdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XG4gICAgaWYgKHBhbmUpIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSBwYW5lLnNjcm9sbFRvcDtcbiAgfVxufVxuIiwgIi8qKlxuICog5YaF572u5YWl5Y+j77ya5LiJ5Liq5bey5LiK5p6255qE6YWN5aWX5o+S5Lu277yIYnogcmVhZGVyIC8gYnogcmV2aWV3IC8gYnogYmlsbO+8ieOAglxuICpcbiAqIEhvbWUg5LiN5riy5p+T5a6D5Lus55qE5Lu75L2V5YaF5a6577yM5Y+q5YGa5Lik5Lu25LqL77yaXG4gKiAgMS4g6K+75pys5py654q25oCB77yI6KOF5rKh6KOF44CB5ZCv55So5rKh5ZCv55So77yJ4oaSIOWFpeWPo+ihjOeahOeBsOWMluS4juihjOWwvueBsOWtl++8m1xuICogIDIuIOayoeijheaXtuS4gOmUruijhSDigJTigJQg5LiOIGJ6IOW8leWvvOmhteWQjOS4gOadoemTvui3r++8mkdpdEh1YiDkuLvpgJrpgZPvvIjlhY0gdGFnIOWIq+WQje+8iVxuICogICAgIOKGkiDnoIHkupHlpIfnlKjvvIzlhpkgbWFpbi5qcyAvIHN0eWxlcy5jc3MgLyBtYW5pZmVzdC5qc29u77yM5pyA5ZCO6L2v5Yqg6L295ZCv55So44CCXG4gKlxuICog5a6J6KOF6ZO+6Lev5LuOIGJ6IOeahCBjb3JlL3JlYWRlci1pbnN0YWxsIOeyvueugOiAjOadpe+8jOWPquS/neeVmSBIb21lIOeUqOW+l+WIsOeahOmCo+mDqOWIhuOAglxuICog5LiJ5Liq5o+S5Lu255qE5beu5byC5YWo5ZyoIENPTVBBTklPTlMg55qE5LiJ6KGM5pWw5o2u6YeM77yM5Yqg56ys5Zub5Liq5o+S5Lu25Y+q5Yqg5LiA6KGM44CCXG4gKi9cbmltcG9ydCB7IHJlcXVlc3RVcmwgfSBmcm9tICdvYnNpZGlhbic7XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOaPkuS7tuaPj+i/sCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvblNwZWMge1xuICAvKiogT2JzaWRpYW4g5o+S5Lu2IGlk77yIPSDnpL7ljLrnm67lvZXplK4gPSDlhbYgbWFuaWZlc3QuaWTvvIkgKi9cbiAgaWQ6IHN0cmluZztcbiAgLyoqIOWxleekuuWQje+8iOWuieijheeql+WJr+mimOeUqO+8iSAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiDpppbpobXlhaXlj6PlkI0gKi9cbiAgZW50cnlOYW1lOiBzdHJpbmc7XG4gIC8qKiDlhaXlj6Plia/popjvvIjlt7Llronoo4Xml7booYzlsL7nmoTngbDlrZfvvIkgKi9cbiAgZGVzYzogc3RyaW5nO1xuICAvKiogbHVjaWRlIOWbvuagh+WQjSAqL1xuICBpY29uOiBzdHJpbmc7XG4gIC8qKiDlr7nmlrnmj5Lku7bnmoTkuLvpnaLmnb/lkb3ku6QgKi9cbiAgY29tbWFuZDogc3RyaW5nO1xuICAvKiog5rqQ56CB5LuT5bqT77yI5LiOIGJ6IOeahCBSRVBPX1NMVUcg5LiN5piv5ZCM5LiA5Liq77yJICovXG4gIHJlcG9TbHVnOiBzdHJpbmc7XG4gIC8qKiDnoIHkupHplZzlg4/vvIjlpIfnlKjpgJrpgZPvvIkgKi9cbiAgZ2l0ZWVTbHVnOiBzdHJpbmc7XG59XG5cbi8qKiDpobrluo/mnInlkKvkuYnvvJpyZWFkZXIg4oaSIHJldmlldyDmnInnnJ/lrp7kvp3otZbvvIjlpI3kuaDnmoTljaHmnaXoh6rpmIXor7vnmoTliJLnur/vvInvvIxiaWxsIOeLrOeri+aOkuacgOWQjiAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTlM6IHJlYWRvbmx5IENvbXBhbmlvblNwZWNbXSA9IFtcbiAge1xuICAgIGlkOiAnYnotcmVhZGVyJyxcbiAgICBuYW1lOiAnYnogcmVhZGVyJyxcbiAgICBlbnRyeU5hbWU6ICfor7vkuaYnLFxuICAgIGRlc2M6ICdFUFVCIC8gUERGIMK3IOWIkue6vyDCtyDlkKzkuaYnLFxuICAgIGljb246ICdib29rLW9wZW4tdGV4dCcsXG4gICAgY29tbWFuZDogJ2J6LXJlYWRlcjpvcGVuJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LXJlYWRlcicsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1yZWFkZXInLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiei1yZXZpZXcnLFxuICAgIG5hbWU6ICdieiByZXZpZXcnLFxuICAgIGVudHJ5TmFtZTogJ+WkjeS5oCcsXG4gICAgZGVzYzogJ+WIsOacn+WNoeeJh+mYn+WIlycsXG4gICAgaWNvbjogJ3JlcGVhdC0yJyxcbiAgICBjb21tYW5kOiAnYnotcmV2aWV3OnJldmlldy1vcGVuJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LXJldmlldycsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1yZXZpZXcnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiei1iaWxsJyxcbiAgICBuYW1lOiAnYnogYmlsbCcsXG4gICAgZW50cnlOYW1lOiAn6K6w6LSm5pysJyxcbiAgICBkZXNjOiAn5pS25pSvIMK3IOWIhuexuyDCtyDliIbmnpAnLFxuICAgIGljb246ICd3YWxsZXQnLFxuICAgIGNvbW1hbmQ6ICdiei1iaWxsOm9wZW4taG9tZScsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1iaWxsJyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LWJpbGwnLFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvbk9mKGlkOiBzdHJpbmcpOiBDb21wYW5pb25TcGVjIHwgbnVsbCB7XG4gIHJldHVybiBDT01QQU5JT05TLmZpbmQoKHNwZWMpID0+IHNwZWMuaWQgPT09IGlkKSA/PyBudWxsO1xufVxuXG4vKiog5LiJ5Liq5YaF572u5YWl5Y+j55qE5Zu+5qCH6Imy77yI5LiOIGJ6IOmmlumhtSBET01BSU5fRE9UIOWQjOWAvO+8iSAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTl9DT0xPUjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2J6LXJlYWRlcic6ICcjOGE2YTNhJyxcbiAgJ2J6LXJldmlldyc6ICcjN2M1Y2Q2JyxcbiAgJ2J6LWJpbGwnOiAnIzVmN2Y1NycsXG59O1xuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDlsI/lt6XlhbcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZnVuY3Rpb24gd2l0aFRpbWVvdXQ8VD4ocDogUHJvbWlzZTxUPiwgbXM6IG51bWJlciwgbGFiZWw6IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiByZWplY3QobmV3IEVycm9yKGDor7fmsYLotoXml7bvvIgke2xhYmVsfe+8jCR7bXN9bXPvvIlgKSksIG1zKTtcbiAgICBwLnRoZW4oXG4gICAgICAodikgPT4geyBjbGVhclRpbWVvdXQodGltZXIpOyByZXNvbHZlKHYpOyB9LFxuICAgICAgKGUpID0+IHsgY2xlYXJUaW1lb3V0KHRpbWVyKTsgcmVqZWN0KGUpOyB9LFxuICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemVWZXJzaW9uKHZlcnNpb246IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcodmVyc2lvbiB8fCAnJykudHJpbSgpLnJlcGxhY2UoL15bdlZdLywgJycpO1xufVxuXG5mdW5jdGlvbiBjb21wYXJlVmVyc2lvbnMoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICBjb25zdCBwYSA9IG5vcm1hbGl6ZVZlcnNpb24oYSkuc3BsaXQoJy4nKTtcbiAgY29uc3QgcGIgPSBub3JtYWxpemVWZXJzaW9uKGIpLnNwbGl0KCcuJyk7XG4gIGNvbnN0IG4gPSBNYXRoLm1heChwYS5sZW5ndGgsIHBiLmxlbmd0aCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgY29uc3QgeCA9IHBhcnNlSW50KHBhW2ldIHx8ICcwJywgMTApIHx8IDA7XG4gICAgY29uc3QgeSA9IHBhcnNlSW50KHBiW2ldIHx8ICcwJywgMTApIHx8IDA7XG4gICAgaWYgKHggIT09IHkpIHJldHVybiB4ID4geSA/IDEgOiAtMTtcbiAgfVxuICByZXR1cm4gMDtcbn1cblxuZnVuY3Rpb24gbWVzc2FnZU9mKGU6IHVua25vd24pOiBzdHJpbmcge1xuICBjb25zdCBtID0gZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUgfHwgJycpO1xuICByZXR1cm4gbS5sZW5ndGggPiAxNjAgPyBgJHttLnNsaWNlKDAsIDE2MCl94oCmYCA6IG07XG59XG5cbmZ1bmN0aW9uIHRyaW1TbGFzaGVzKHA6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocCB8fCAnJykucmVwbGFjZSgvXltcXFxcL10rfFtcXFxcL10rJC9nLCAnJyk7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IGFwcCDlvaLnirYgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIEFkYXB0ZXJMaWtlIHtcbiAgcmVhZD86IChwOiBzdHJpbmcpID0+IFByb21pc2U8c3RyaW5nPjtcbiAgd3JpdGU/OiAocDogc3RyaW5nLCBkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIG1rZGlyPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgcmVuYW1lPzogKGE6IHN0cmluZywgYjogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICByZW1vdmU/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBleGlzdHM/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPGJvb2xlYW4+O1xufVxuXG5pbnRlcmZhY2UgTWFuaWZlc3RSZWNvcmQge1xuICBkaXI/OiBzdHJpbmc7XG4gIHZlcnNpb24/OiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBQbHVnaW5zTGlrZSB7XG4gIG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIE1hbmlmZXN0UmVjb3JkPjtcbiAgZW5hYmxlZFBsdWdpbnM/OiBTZXQ8c3RyaW5nPiB8IHN0cmluZ1tdO1xuICBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGxvYWRNYW5pZmVzdHM/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbiAgZW5hYmxlUGx1Z2luQW5kU2F2ZT86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBlbmFibGVQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgc2F2ZUNvbmZpZz86ICgpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xufVxuXG5mdW5jdGlvbiBhZGFwdGVyT2YoYXBwOiB1bmtub3duKTogQWRhcHRlckxpa2UgfCBudWxsIHtcbiAgcmV0dXJuIChhcHAgYXMgeyB2YXVsdD86IHsgYWRhcHRlcj86IEFkYXB0ZXJMaWtlIH0gfSk/LnZhdWx0Py5hZGFwdGVyID8/IG51bGw7XG59XG5cbmZ1bmN0aW9uIHBsdWdpbnNPZihhcHA6IHVua25vd24pOiBQbHVnaW5zTGlrZSB8IG51bGwge1xuICByZXR1cm4gKGFwcCBhcyB7IHBsdWdpbnM/OiBQbHVnaW5zTGlrZSB9KT8ucGx1Z2lucyA/PyBudWxsO1xufVxuXG5mdW5jdGlvbiBjb25maWdEaXJPZihhcHA6IHVua25vd24pOiBzdHJpbmcge1xuICBjb25zdCByYXcgPSBTdHJpbmcoKGFwcCBhcyB7IHZhdWx0PzogeyBjb25maWdEaXI/OiBzdHJpbmcgfSB9KT8udmF1bHQ/LmNvbmZpZ0RpciB8fCAnLm9ic2lkaWFuJyk7XG4gIHJldHVybiB0cmltU2xhc2hlcyhyYXcpIHx8ICcub2JzaWRpYW4nO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDnirbmgIHor7vlj5YgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuLyoqIHZhdWx0IOmHjOS4gOS4qumFjeWll+aPkuS7tueahOiQveS9jeeKtuaAgSAqL1xuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25TdGF0ZSB7XG4gIGlkOiBzdHJpbmc7XG4gIC8qKiB2YXVsdCDnm7jlr7nmj5Lku7bnm67lvZXvvIhPYnNpZGlhbiDorrDlvZXnmoTnnJ/lrp7nm67lvZXkvJjlhYjvvIkgKi9cbiAgZGlyOiBzdHJpbmc7XG4gIGluc3RhbGxlZDogYm9vbGVhbjtcbiAgLyoqIOejgeebmOS4iueahOeJiOacrO+8iOivu+S4jeWIsCA9IOepuuS4su+8iSAqL1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIC8qKiDnm67lvZXlnKjjgIHkvYYgbWFuaWZlc3QuanNvbiDor7vkuI3lh7ov5LiN5piv6L+Z5Liq5o+S5Lu277yI5Y2K6KOF5oiW5Z2P5LqG77yM5bu66K6u6YeN6KOF77yJICovXG4gIGJyb2tlbjogYm9vbGVhbjtcbn1cblxuLyoqIOaPkuS7tueahOebruW9le+8iHZhdWx0IOebuOWvue+8ie+8mk9ic2lkaWFuIOa4heWNleiusOW9leeahOi3r+W+hOS8mOWFiO+8jOWFtuasoeagh+WHhuS9jee9riAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBsdWdpbkRpck9mKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIGNvbnN0IGZyb21NYW5pZmVzdHMgPSB0cmltU2xhc2hlcyhTdHJpbmcocGx1Z2luc09mKGFwcCk/Lm1hbmlmZXN0cz8uW3NwZWMuaWRdPy5kaXIgfHwgJycpKTtcbiAgaWYgKGZyb21NYW5pZmVzdHMpIHJldHVybiBmcm9tTWFuaWZlc3RzO1xuICByZXR1cm4gYCR7Y29uZmlnRGlyT2YoYXBwKX0vcGx1Z2lucy8ke3NwZWMuaWR9YDtcbn1cblxuLyoqIE9ic2lkaWFuIOaYr+WQpuWQr+eUqOS6hui/meS4quaPkuS7tu+8iOWGhemDqCBBUEnvvJvmi7/kuI3liLDmjInjgIzmsqHlkK/nlKjjgI3nrpfvvIkgKi9cbmZ1bmN0aW9uIGlzUGx1Z2luRW5hYmxlZChhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBib29sZWFuIHtcbiAgY29uc3QgcGx1Z2lucyA9IHBsdWdpbnNPZihhcHApO1xuICBpZiAoIXBsdWdpbnMpIHJldHVybiBmYWxzZTtcbiAgY29uc3QgZW5hYmxlZCA9IHBsdWdpbnMuZW5hYmxlZFBsdWdpbnM7XG4gIGlmIChlbmFibGVkICYmIHR5cGVvZiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuaGFzID09PSAnZnVuY3Rpb24nKSB7XG4gICAgcmV0dXJuIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5oYXMoc3BlYy5pZCk7XG4gIH1cbiAgaWYgKEFycmF5LmlzQXJyYXkoZW5hYmxlZCkpIHJldHVybiBlbmFibGVkLmluY2x1ZGVzKHNwZWMuaWQpO1xuICByZXR1cm4gISFwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXTtcbn1cblxuLyoqXG4gKiDor7vmnKzmnLrnirbmgIHvvIjlj6ror7vno4Hnm5ggKyDlhoXlrZjmuIXljZXvvIzkuI3ogZTnvZHvvInjgIJcbiAqIOejgeebmOaYr+WUr+S4gOecn+WAvO+8muWGheWtmOa4heWNleWPr+iDveeVmeedgOOAjOebruW9leW3suiiq+WIoOaOieOAjeeahOaXp+iusOW9leOAglxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZENvbXBhbmlvblN0YXRlKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uU3RhdGU+IHtcbiAgY29uc3QgcmVjb3JkID0gcGx1Z2luc09mKGFwcCk/Lm1hbmlmZXN0cz8uW3NwZWMuaWRdO1xuICBjb25zdCBkaXIgPSBwbHVnaW5EaXJPZihhcHAsIHNwZWMpO1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG5cbiAgbGV0IGluc3RhbGxlZCA9ICEhcmVjb3JkO1xuICBsZXQgdmVyc2lvbiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKHJlY29yZD8udmVyc2lvbiB8fCAnJykpO1xuICBsZXQgZmlsZU9rID0gZmFsc2U7XG5cbiAgaWYgKGFkYXB0ZXI/LnJlYWQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmF3ID0gYXdhaXQgYWRhcHRlci5yZWFkKGAke2Rpcn0vbWFuaWZlc3QuanNvbmApO1xuICAgICAgY29uc3QganNvbiA9IEpTT04ucGFyc2UocmF3KSBhcyB7IGlkPzogc3RyaW5nOyB2ZXJzaW9uPzogc3RyaW5nIH07XG4gICAgICBpZiAoanNvbiAmJiBqc29uLmlkID09PSBzcGVjLmlkKSB7XG4gICAgICAgIGZpbGVPayA9IHRydWU7XG4gICAgICAgIGluc3RhbGxlZCA9IHRydWU7XG4gICAgICAgIGNvbnN0IHYgPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhqc29uLnZlcnNpb24gfHwgJycpKTtcbiAgICAgICAgaWYgKHYpIHZlcnNpb24gPSB2O1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5pyq5a6J6KOFIC8g5paH5Lu25Z2P5LqG77ya55SxIGJyb2tlbiDliKTmja7lhZwgKi9cbiAgICB9XG4gIH1cblxuICAvLyBudWxsID0g5rKh5p+l5oiQ77yIYWRhcHRlciDmnKrlsLHnu6ogLyDmipvplJnvvInvvJrkuI3mi7/lroPopobnm5blhoXlrZjmuIXljZXnmoTliKTmlq1cbiAgbGV0IGRpckV4aXN0czogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuICBpZiAoIWZpbGVPayAmJiBhZGFwdGVyPy5leGlzdHMpIHtcbiAgICB0cnkge1xuICAgICAgZGlyRXhpc3RzID0gYXdhaXQgYWRhcHRlci5leGlzdHMoZGlyKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGRpckV4aXN0cyA9IG51bGw7XG4gICAgfVxuICB9XG4gIGlmIChkaXJFeGlzdHMgIT09IG51bGwpIGluc3RhbGxlZCA9IGZpbGVPayB8fCBkaXJFeGlzdHM7XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogc3BlYy5pZCxcbiAgICBkaXIsXG4gICAgaW5zdGFsbGVkLFxuICAgIHZlcnNpb24sXG4gICAgZW5hYmxlZDogaXNQbHVnaW5FbmFibGVkKGFwcCwgc3BlYyksXG4gICAgYnJva2VuOiAhZmlsZU9rICYmIGluc3RhbGxlZCAmJiAhcmVjb3JkLFxuICB9O1xufVxuXG4vKiog6KOF5aW95LiU5Y+v55So77yI5pyq6KOFIC8g5Y2K6KOF6YO95LiN566X77yJICovXG5leHBvcnQgZnVuY3Rpb24gaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlOiBDb21wYW5pb25TdGF0ZSk6IGJvb2xlYW4ge1xuICByZXR1cm4gc3RhdGUuaW5zdGFsbGVkICYmICFzdGF0ZS5icm9rZW47XG59XG5cbi8qKiDlhaXlj6PooYzlsL7nmoTngbDlrZfvvIjmnKroo4Xml7bmj5DnpLrlronoo4XvvJvlt7Loo4XmnKrlkK/nlKjml7bmj5DnpLrlkK/nlKjvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25CYWRnZShzdGF0ZTogQ29tcGFuaW9uU3RhdGUgfCBudWxsIHwgdW5kZWZpbmVkLCBzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgaWYgKCFzdGF0ZSkgcmV0dXJuIHNwZWMuZGVzYztcbiAgaWYgKCFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpKSByZXR1cm4gJ+acquWuieijhSDCtyDngrnlh7vlronoo4UnO1xuICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAn5bey5a6J6KOFIMK3IOeCueWHu+WQr+eUqCc7XG4gIHJldHVybiBzcGVjLmRlc2M7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOacgOaWsOeJiO+8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQ29tcGFuaW9uUmVsZWFzZSB7XG4gIHZlcnNpb246IHN0cmluZztcbiAgbWFuaWZlc3RUZXh0OiBzdHJpbmc7XG4gIHRhZzogc3RyaW5nO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuY29uc3QgTUFOSUZFU1RfVElNRU9VVF9NUyA9IDgwMDA7XG5jb25zdCBNQUlOX1RJTUVPVVRfTVMgPSA2MDAwMDtcbmNvbnN0IFNUWUxFU19USU1FT1VUX01TID0gMzAwMDA7XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoVGV4dCh1cmw6IHN0cmluZywgdGltZW91dE1zOiBudW1iZXIsIGxhYmVsOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICBjb25zdCB3b3JrID0gcmVxdWVzdFVybCh7IHVybCwgbWV0aG9kOiAnR0VUJywgdGhyb3c6IGZhbHNlIH0pLnRoZW4oKHIpID0+IHtcbiAgICBjb25zdCBzdGF0dXMgPSBOdW1iZXIoKHIgYXMgeyBzdGF0dXM/OiBudW1iZXIgfSk/LnN0YXR1cykgfHwgMDtcbiAgICBpZiAoc3RhdHVzIDwgMjAwIHx8IHN0YXR1cyA+PSAzMDApIHRocm93IG5ldyBFcnJvcihgSFRUUCAke3N0YXR1c31gKTtcbiAgICByZXR1cm4gU3RyaW5nKChyIGFzIHsgdGV4dD86IHN0cmluZyB9KT8udGV4dCB8fCAnJyk7XG4gIH0pO1xuICByZXR1cm4gd2l0aFRpbWVvdXQod29yaywgdGltZW91dE1zLCBsYWJlbCk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlTWFuaWZlc3QodGV4dDogc3RyaW5nLCBjaGFubmVsOiBzdHJpbmcsIHNwZWM6IENvbXBhbmlvblNwZWMpOiB7IHZlcnNpb246IHN0cmluZyB9IHtcbiAgbGV0IGpzb246IHVua25vd247XG4gIHRyeSB7XG4gICAganNvbiA9IEpTT04ucGFyc2UodGV4dCk7XG4gIH0gY2F0Y2gge1xuICAgIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDov5Tlm57nmoTkuI3mmK8gbWFuaWZlc3QuanNvbu+8iOWPr+iDveiiq+S7o+eQhuaIlumVnOWDj+aUueWGme+8iWApO1xuICB9XG4gIGNvbnN0IG9iaiA9IGpzb24gYXMgeyBpZD86IHN0cmluZzsgdmVyc2lvbj86IHN0cmluZyB9O1xuICBpZiAoIW9iaiB8fCBvYmouaWQgIT09IHNwZWMuaWQpIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDnmoTmuIXljZUgaWQg5LiN5pivICR7c3BlYy5pZH1gKTtcbiAgY29uc3QgdmVyc2lvbiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKG9iai52ZXJzaW9uIHx8ICcnKSk7XG4gIGlmICghdmVyc2lvbikgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOeahOa4heWNleayoeacieeJiOacrOWPt2ApO1xuICByZXR1cm4geyB2ZXJzaW9uIH07XG59XG5cbmZ1bmN0aW9uIGdpdGh1YkxhdGVzdE9mKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0aHViLmNvbS8ke3NwZWMucmVwb1NsdWd9L3JlbGVhc2VzL2xhdGVzdC9kb3dubG9hZGA7XG59XG5cbmZ1bmN0aW9uIGdpdGVlQmFzZU9mKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0ZWUuY29tLyR7c3BlYy5naXRlZVNsdWd9YDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3RGcm9tR2l0aHViKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChgJHtnaXRodWJMYXRlc3RPZihzcGVjKX0vbWFuaWZlc3QuanNvbmAsIE1BTklGRVNUX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0g5pyA5paw54mI5riF5Y2VYCk7XG4gIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAnR2l0SHViJywgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnOiB2ZXJzaW9uLCB2aWE6ICdnaXRodWInIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0RnJvbUdpdGVlKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgbGV0IHRhZyA9ICcnO1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IGZldGNoVGV4dChcbiAgICAgIGBodHRwczovL2dpdGVlLmNvbS9hcGkvdjUvcmVwb3MvJHtzcGVjLmdpdGVlU2x1Z30vcmVsZWFzZXMvbGF0ZXN0YCxcbiAgICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgICBgJHtzcGVjLm5hbWV9IOacgOaWsOeJiO+8iOeggeS6kSBBUEnvvIlgLFxuICAgICk7XG4gICAgdGFnID0gU3RyaW5nKChKU09OLnBhcnNlKHJhdykgYXMgeyB0YWdfbmFtZT86IHN0cmluZyB9KT8udGFnX25hbWUgfHwgJycpO1xuICB9IGNhdGNoIHtcbiAgICAvKiBBUEkg6ZmQ5rWBIC8g5aSx6LSl77ya5LiL6Z2i55SoIHJhdyBtYXN0ZXIg5YWc5bqVICovXG4gIH1cbiAgaWYgKHRhZykge1xuICAgIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgICBgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmVsZWFzZXMvZG93bmxvYWQvJHtlbmNvZGVVUklDb21wb25lbnQodGFnKX0vbWFuaWZlc3QuanNvbmAsXG4gICAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgICAgYCR7c3BlYy5uYW1lfSDmuIXljZXvvIjnoIHkupEgUmVsZWFzZe+8iWAsXG4gICAgKTtcbiAgICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ+eggeS6kScsIHNwZWMpO1xuICAgIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnLCB2aWE6ICdnaXRlZScgfTtcbiAgfVxuICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgIGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yYXcvbWFzdGVyL21hbmlmZXN0Lmpzb25gLFxuICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgYCR7c3BlYy5uYW1lfSDmuIXljZXvvIjnoIHkupEgcmF377yJYCxcbiAgKTtcbiAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICfnoIHkupEgcmF3Jywgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnOiB2ZXJzaW9uLCB2aWE6ICdnaXRlZScgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3Qoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICB0cnkge1xuICAgIHJldHVybiBhd2FpdCBmZXRjaExhdGVzdEZyb21HaXRodWIoc3BlYyk7XG4gIH0gY2F0Y2ggKGdoRXJyKSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBmZXRjaExhdGVzdEZyb21HaXRlZShzcGVjKTtcbiAgICB9IGNhdGNoIChnZUVycikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGDkuKTmnaHpgJrpgZPpg73mi7/kuI3liLDmnIDmlrDniYjvvJpHaXRIdWIgJHttZXNzYWdlT2YoZ2hFcnIpfe+8m+eggeS6kSAke21lc3NhZ2VPZihnZUVycil9YCk7XG4gICAgfVxuICB9XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOS4i+i9vSAvIOWGmeebmCAvIOWQr+eUqCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQ29tcGFuaW9uQXNzZXRzIHtcbiAgbWFpbkpzOiBzdHJpbmc7XG4gIHN0eWxlczogc3RyaW5nO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hBc3NldHNGcm9tKGJhc2U6IHN0cmluZywgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8eyBtYWluSnM6IHN0cmluZzsgc3R5bGVzOiBzdHJpbmcgfT4ge1xuICBjb25zdCBtYWluSnMgPSBhd2FpdCBmZXRjaFRleHQoYCR7YmFzZX0vbWFpbi5qc2AsIE1BSU5fVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSBtYWluLmpzYCk7XG4gIGNvbnN0IHN0eWxlcyA9IGF3YWl0IGZldGNoVGV4dChgJHtiYXNlfS9zdHlsZXMuY3NzYCwgU1RZTEVTX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0gc3R5bGVzLmNzc2ApO1xuICByZXR1cm4geyBtYWluSnMsIHN0eWxlcyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBkb3dubG9hZEFzc2V0cyhzcGVjOiBDb21wYW5pb25TcGVjLCB0YWc6IHN0cmluZyk6IFByb21pc2U8Q29tcGFuaW9uQXNzZXRzPiB7XG4gIHRyeSB7XG4gICAgY29uc3QgYSA9IGF3YWl0IGZldGNoQXNzZXRzRnJvbShnaXRodWJMYXRlc3RPZihzcGVjKSwgc3BlYyk7XG4gICAgcmV0dXJuIHsgLi4uYSwgdmlhOiAnZ2l0aHViJyB9O1xuICB9IGNhdGNoIChnaEVycikge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBhID0gYXdhaXQgZmV0Y2hBc3NldHNGcm9tKGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yZWxlYXNlcy9kb3dubG9hZC8ke2VuY29kZVVSSUNvbXBvbmVudCh0YWcpfWAsIHNwZWMpO1xuICAgICAgcmV0dXJuIHsgLi4uYSwgdmlhOiAnZ2l0ZWUnIH07XG4gICAgfSBjYXRjaCAoZ2VFcnIpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihg5Lik5Lu25aWX5LiL6L295aSx6LSl77yaR2l0SHViICR7bWVzc2FnZU9mKGdoRXJyKX3vvJvnoIHkupEgJHttZXNzYWdlT2YoZ2VFcnIpfWApO1xuICAgIH1cbiAgfVxufVxuXG5mdW5jdGlvbiBhc3NlcnRBc3NldChuYW1lOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgbWluQnl0ZXM6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIXRleHQgfHwgdGV4dC5sZW5ndGggPCBtaW5CeXRlcykgdGhyb3cgbmV3IEVycm9yKGAke25hbWV9IOWGheWuueS4jeWujOaVtO+8iCR7dGV4dC5sZW5ndGh9IOWtl+iKgu+8iWApO1xuICBjb25zdCBoZWFkID0gdGV4dC5zbGljZSgwLCAyMDApLnRvTG93ZXJDYXNlKCk7XG4gIGlmIChoZWFkLmluY2x1ZGVzKCc8IWRvY3R5cGUgaHRtbCcpIHx8IGhlYWQuaW5jbHVkZXMoJzxodG1sJykpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0g5ou/5Yiw55qE5piv572R6aG16ICM5LiN5piv5paH5Lu277yI6YCa6YGT6KKr5Yqr5oyB5oiW6ZWc5YOP6YWN6ZSZ77yJYCk7XG4gIH1cbn1cblxuLyoqIOmAkOe6pyBta2Rpcu+8iE9ic2lkaWFuIOeahCBhZGFwdGVyLm1rZGlyIOS4jeS/neivgemAkuW9kuW7uueItue6p++8iSAqL1xuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRGlyKGFwcDogdW5rbm93biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuICBpZiAoIWFkYXB0ZXI/Lm1rZGlyKSByZXR1cm47XG4gIGxldCBjdXIgPSAnJztcbiAgZm9yIChjb25zdCBwYXJ0IG9mIGRpci5zcGxpdCgnLycpLmZpbHRlcihCb29sZWFuKSkge1xuICAgIGN1ciA9IGN1ciA/IGAke2N1cn0vJHtwYXJ0fWAgOiBwYXJ0O1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBhZGFwdGVyLm1rZGlyKGN1cik7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDlt7LlrZjlnKggKi9cbiAgICB9XG4gIH1cbn1cblxuLyoqIOWFiOiQvSAuYnotdG1wIOWGjSByZW5hbWUg6KaG55uW77ybcmVuYW1lIOWksei0pemAgOWbnuebtOWGmSAqL1xuYXN5bmMgZnVuY3Rpb24gd3JpdGVWYXVsdFRleHQoYXBwOiB1bmtub3duLCBwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG4gIGlmICghYWRhcHRlcj8ud3JpdGUpIHRocm93IG5ldyBFcnJvcign5b2T5YmN546v5aKD5peg5rOV5YaZ5YWl5o+S5Lu25paH5Lu277yI6ZyA6KaB5Zyo5qGM6Z2i56uv5pON5L2c77yJJyk7XG4gIGNvbnN0IHRtcCA9IGAke3BhdGh9LmJ6LXRtcGA7XG4gIGF3YWl0IGFkYXB0ZXIud3JpdGUodG1wLCB0ZXh0KTtcbiAgaWYgKGFkYXB0ZXIucmVuYW1lKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGFkYXB0ZXIucmVuYW1lKHRtcCwgcGF0aCk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDpgIDlm57nm7TlhpkgKi9cbiAgICB9XG4gIH1cbiAgYXdhaXQgYWRhcHRlci53cml0ZShwYXRoLCB0ZXh0KTtcbiAgdHJ5IHtcbiAgICBhd2FpdCBhZGFwdGVyLnJlbW92ZT8uKHRtcCk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIOW5guetiSAqL1xuICB9XG59XG5cbi8qKiDova/liqDovb3vvJrpppbmrKHlronoo4Xml7blhoXlrZjmuIXljZXov5jmsqHov5nkuKrnm67lvZXvvIzlhYjliLfmlrDlho3lkK/nlKggKi9cbmFzeW5jIGZ1bmN0aW9uIGVuYWJsZVBsdWdpbihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgcGx1Z2lucyA9IHBsdWdpbnNPZihhcHApO1xuICBpZiAoIXBsdWdpbnMpIHJldHVybiBmYWxzZTtcbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSByZXR1cm4gdHJ1ZTtcbiAgLy8g5bey5ZCv55So5L2G5a6e5L6L5rKh5Yqg6L2977yI6YWN572u5YaZ552A5byA44CB5a6e6ZmF5rKh5Yqg6L2977yJ77ya5YWI5YWz5o6J5YaN5byA77yMZW5hYmxlUGx1Z2luQW5kU2F2ZSDmiY3kvJrnnJ/mraMgbG9hZFxuICBpZiAoaXNQbHVnaW5FbmFibGVkKGFwcCwgc3BlYykpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGlzYWJsZSA9IChwbHVnaW5zIGFzIHsgZGlzYWJsZVBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0pLmRpc2FibGVQbHVnaW47XG4gICAgICBpZiAodHlwZW9mIGRpc2FibGUgPT09ICdmdW5jdGlvbicpIGF3YWl0IGRpc2FibGUuY2FsbChwbHVnaW5zLCBzcGVjLmlkKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g6YeN6L295YmN5YWz6Zet5aSx6LSl77yI57un57ut5bCd6K+V5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiBwbHVnaW5zLmxvYWRNYW5pZmVzdHMgPT09ICdmdW5jdGlvbicpIGF3YWl0IHBsdWdpbnMubG9hZE1hbmlmZXN0cygpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOa4heWNleWIt+aWsOWksei0pe+8iOe7p+e7reWwneivleWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiBwbHVnaW5zLmVuYWJsZVBsdWdpbkFuZFNhdmUgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGF3YWl0IHBsdWdpbnMuZW5hYmxlUGx1Z2luQW5kU2F2ZShzcGVjLmlkKTtcbiAgICB9IGVsc2UgaWYgKHR5cGVvZiBwbHVnaW5zLmVuYWJsZVBsdWdpbiA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgYXdhaXQgcGx1Z2lucy5lbmFibGVQbHVnaW4oc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDoh6rliqjlkK/nlKjlpLHotKXvvIjlt7Loo4Xlpb3vvIzpnIDmiYvliqjlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICAvLyDlhoXpg6ggQVBJIOeahCBlbmFibGUg5Y+q5pS55LqG5byA5YWz44CB5rKh55yf5q2j5Yqg6L2955qE5oOF5Ya177yI55yf5py65a6e5rWL77yJ77ya6KGl5LiA5qyhIGxvYWRQbHVnaW5cbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSB7XG4gICAgYXdhaXQgbWFya0VuYWJsZWQocGx1Z2lucywgc3BlYyk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBsb2FkID0gKHBsdWdpbnMgYXMgeyBsb2FkUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSkubG9hZFBsdWdpbjtcbiAgICBpZiAodHlwZW9mIGxvYWQgPT09ICdmdW5jdGlvbicpIGF3YWl0IGxvYWQuY2FsbChwbHVnaW5zLCBzcGVjLmlkKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDliqDovb3lpLHotKXvvIjlt7Loo4Xlpb3vvIzpnIDmiYvliqjlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHtcbiAgICBhd2FpdCBtYXJrRW5hYmxlZChwbHVnaW5zLCBzcGVjKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuICByZXR1cm4gZmFsc2U7XG59XG5cbi8qKiDmiormj5Lku7YgaWQg6KGl5Zue5ZCv55So6ZuG5ZCI5bm26JC955uY77yIbG9hZFBsdWdpbiDlj6rliqDovb3lrp7kvovjgIHkuI3kuIDlrprlhpnlvIDlhbPvvIkgKi9cbmFzeW5jIGZ1bmN0aW9uIG1hcmtFbmFibGVkKHBsdWdpbnM6IFBsdWdpbnNMaWtlLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGVuYWJsZWQgPSBwbHVnaW5zLmVuYWJsZWRQbHVnaW5zO1xuICB0cnkge1xuICAgIGlmIChlbmFibGVkICYmIHR5cGVvZiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuYWRkID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuYWRkKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoZW5hYmxlZCkgJiYgIWVuYWJsZWQuaW5jbHVkZXMoc3BlYy5pZCkpIHtcbiAgICAgIGVuYWJsZWQucHVzaChzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOWQr+eUqOeKtuaAgeWGmeWFpeWksei0pTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG59XG5cbi8qKiDlj6rlgZrlkK/nlKjvvIjkuI3ph43kuIvkuInku7blpZfvvInvvJrlt7Loo4XkvYbnpoHnlKjnnYDnmoTlhaXlj6Pngrnlh7vml7botbDov5nmnaEgKi9cbmV4cG9ydCBmdW5jdGlvbiBlbmFibGVDb21wYW5pb24oYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHJldHVybiBlbmFibGVQbHVnaW4oYXBwLCBzcGVjKTtcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5a6J6KOFID09PT09PT09PT09PT09PT09PT09ICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uSW5zdGFsbFJlc3VsdCB7XG4gIHZlcnNpb246IHN0cmluZztcbiAgZGlyOiBzdHJpbmc7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvbkluc3RhbGxIb29rcyB7XG4gIG9uU3RhZ2U/OiAodGV4dDogc3RyaW5nKSA9PiB2b2lkO1xufVxuXG5jb25zdCBpbnN0YWxsSW5GbGlnaHQgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0Pj4oKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb21wYW5pb24oXG4gIGFwcDogdW5rbm93bixcbiAgc3BlYzogQ29tcGFuaW9uU3BlYyxcbiAgaG9va3M6IENvbXBhbmlvbkluc3RhbGxIb29rcyA9IHt9LFxuKTogUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0PiB7XG4gIGNvbnN0IHJ1bm5pbmcgPSBpbnN0YWxsSW5GbGlnaHQuZ2V0KHNwZWMuaWQpO1xuICBpZiAocnVubmluZykgcmV0dXJuIHJ1bm5pbmc7XG4gIGNvbnN0IHJ1biA9IGluc3RhbGxPbmUoYXBwLCBzcGVjLCBob29rcykuZmluYWxseSgoKSA9PiB7XG4gICAgaWYgKGluc3RhbGxJbkZsaWdodC5nZXQoc3BlYy5pZCkgPT09IHJ1bikgaW5zdGFsbEluRmxpZ2h0LmRlbGV0ZShzcGVjLmlkKTtcbiAgfSk7XG4gIGluc3RhbGxJbkZsaWdodC5zZXQoc3BlYy5pZCwgcnVuKTtcbiAgcmV0dXJuIHJ1bjtcbn1cblxuYXN5bmMgZnVuY3Rpb24gaW5zdGFsbE9uZShcbiAgYXBwOiB1bmtub3duLFxuICBzcGVjOiBDb21wYW5pb25TcGVjLFxuICBob29rczogQ29tcGFuaW9uSW5zdGFsbEhvb2tzLFxuKTogUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0PiB7XG4gIGNvbnN0IHN0YWdlID0gKHRleHQ6IHN0cmluZyk6IHZvaWQgPT4gaG9va3Mub25TdGFnZT8uKHRleHQpO1xuXG4gIHN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgY29uc3QgcmVsZWFzZSA9IGF3YWl0IGZldGNoTGF0ZXN0KHNwZWMpO1xuXG4gIHN0YWdlKGDkuIvovb0gJHtyZWxlYXNlLnZlcnNpb2594oCmYCk7XG4gIGNvbnN0IGFzc2V0cyA9IGF3YWl0IGRvd25sb2FkQXNzZXRzKHNwZWMsIHJlbGVhc2UudGFnKTtcbiAgYXNzZXJ0QXNzZXQoJ21haW4uanMnLCBhc3NldHMubWFpbkpzLCAxMDAwKTtcbiAgYXNzZXJ0QXNzZXQoJ3N0eWxlcy5jc3MnLCBhc3NldHMuc3R5bGVzLCAxKTtcblxuICBzdGFnZSgn5YaZ5YWl5o+S5Lu255uu5b2V4oCmJyk7XG4gIGNvbnN0IGRpciA9IHBsdWdpbkRpck9mKGFwcCwgc3BlYyk7XG4gIGF3YWl0IGVuc3VyZURpcihhcHAsIGRpcik7XG4gIC8vIG1hbmlmZXN0IOacgOWQjuWGme+8muS4remAlOWksei0peaXtiBPYnNpZGlhbiDku43mjInml6fniYjliqDovb3vvIzkuI3kvJrnlZnkuIvjgIzlo7Dnp7Doo4Xlpb3ljbTmiZPkuI3lvIDjgI3nmoTlnY/mnaHnm65cbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L21haW4uanNgLCBhc3NldHMubWFpbkpzKTtcbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L3N0eWxlcy5jc3NgLCBhc3NldHMuc3R5bGVzKTtcbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L21hbmlmZXN0Lmpzb25gLCByZWxlYXNlLm1hbmlmZXN0VGV4dCk7XG5cbiAgc3RhZ2UoJ+aguOWvueWuieijhee7k+aenOKApicpO1xuICBjb25zdCBjaGVjayA9IGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZShhcHAsIHNwZWMpO1xuICBpZiAoIWNoZWNrLmluc3RhbGxlZCB8fCBjb21wYXJlVmVyc2lvbnMoY2hlY2sudmVyc2lvbiwgcmVsZWFzZS52ZXJzaW9uKSAhPT0gMCkge1xuICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgIGDlronoo4XlkI7niYjmnKzlr7nkuI3kuIrvvIjno4Hnm5ggJHtjaGVjay52ZXJzaW9uIHx8ICfor7vkuI3liLAnfe+8jOacn+acmyAke3JlbGVhc2UudmVyc2lvbn3vvInvvJvlj6/ph43or5XkuIDmrKFgLFxuICAgICk7XG4gIH1cblxuICBzdGFnZSgn5ZCv55So5o+S5Lu24oCmJyk7XG4gIGNvbnN0IGVuYWJsZWQgPSBhd2FpdCBlbmFibGVQbHVnaW4oYXBwLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbjogcmVsZWFzZS52ZXJzaW9uLCBkaXIsIGVuYWJsZWQsIHZpYTogYXNzZXRzLnZpYSB9O1xufVxuXG4vKiog5omT5byA5LuT5bqT6aG177yI5a6J6KOF56qX55qEIEdpdEh1YiDmjInpkq7vvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25SZXBvVXJsKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0aHViLmNvbS8ke3NwZWMucmVwb1NsdWd9YDtcbn1cbiIsICIvKipcbiAqIOmAmueUqOehruiupOeql++8muaJp+ihjOW6k+WGheiEmuacrOWJjeeahOacgOWQjuS4gOmBk+mXuOOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbmZpcm1PcHRpb25zIHtcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keTogc3RyaW5nO1xuICBjdGE/OiBzdHJpbmc7XG4gIGNhbmNlbD86IHN0cmluZztcbiAgZGFuZ2VyPzogYm9vbGVhbjtcbiAgb25Db25maXJtOiAoKSA9PiB2b2lkO1xuICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBDb25maXJtTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgb3B0czogQ29uZmlybU9wdGlvbnM7XG4gIHByaXZhdGUgc2V0dGxlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBvcHRzOiBDb25maXJtT3B0aW9ucykge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vcHRzID0gb3B0cztcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCwgdGl0bGVFbCB9ID0gdGhpcztcbiAgICAvKiDnurjmhJ/lvLnlsYLmmK8gZml4ZWQgei1pbmRleCA5OTnvvJvnoa7orqTnqpflv4Xpobvlho3pq5jkuIDmoaPvvIzlkKbliJnkvJrooqvorr7nva7ljaHlrozmlbTnm5bkvY8gKi9cbiAgICB0aGlzLmNvbnRhaW5lckVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0tY29udGFpbmVyJyk7XG4gICAgdGhpcy5tb2RhbEVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0tbW9kYWwnKTtcbiAgICB0aXRsZUVsLnNldFRleHQodGhpcy5vcHRzLnRpdGxlKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29uZmlybScpO1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGhpcy5vcHRzLmJvZHkgfSk7XG5cbiAgICBjb25zdCBiYXIgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1jb25maXJtLWFjdGlvbnMnIH0pO1xuICAgIGNvbnN0IGNhbmNlbCA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiB0aGlzLm9wdHMuY2FuY2VsIHx8ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICAgIGNvbnN0IG9rID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7XG4gICAgICB0ZXh0OiB0aGlzLm9wdHMuY3RhIHx8ICfnoa7lrponLFxuICAgICAgY2xzOiB0aGlzLm9wdHMuZGFuZ2VyID8gJ21vZC13YXJuaW5nJyA6ICdtb2QtY3RhJyxcbiAgICB9KTtcbiAgICBvay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25Db25maXJtKCk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgaWYgKCF0aGlzLnNldHRsZWQpIHRoaXMub3B0cy5vbkNhbmNlbD8uKCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGheWuueWFpeWPo+eahOexu+Wei+Wkluingu+8muaWh+S7tuWQjue8gCDihpIg57G75Z6LIC8g5Zu+5qCHIC8g6aKc6ImyIC8g6KGM5bC+54Gw5a2X44CCXG4gKiDov5nph4zlj6rlgZrnuq/lh73mlbDvvIzkuI3norAgT2JzaWRpYW4gQVBJ77yM5pa55L6/6Z2i5p2/5ZKM6K6+572u6aG15YWx55So44CCXG4gKi9cbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnksIEVudHJ5VGFyZ2V0LCBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcblxuZXhwb3J0IGNvbnN0IFRBUkdFVF9MQUJFTDogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJ+WRveS7pCcsXG4gIG5vdGU6ICfnrJTorrAnLFxuICBmaWxlOiAn5paH5Lu2JyxcbiAgaW1hZ2U6ICflm77niYcnLFxuICB2aWRlbzogJ+inhumikScsXG4gIGF1ZGlvOiAn6Z+z6aKRJyxcbiAgbGluazogJ+mTvuaOpScsXG4gIHNjcmlwdDogJ+iEmuacrCcsXG59O1xuXG4vKiogbHVjaWRlIOWbvuagh++8m09ic2lkaWFuIOWGhee9ruWbvuagh+mbhumHjOmDveaJvuW+l+WIsCAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9JQ09OOiBSZWNvcmQ8RW50cnlUYXJnZXRLaW5kLCBzdHJpbmc+ID0ge1xuICBjb21tYW5kOiAndGVybWluYWwnLFxuICBub3RlOiAnZmlsZS10ZXh0JyxcbiAgZmlsZTogJ2ZpbGUnLFxuICBpbWFnZTogJ2ltYWdlJyxcbiAgdmlkZW86ICd2aWRlbycsXG4gIGF1ZGlvOiAnbXVzaWMnLFxuICBsaW5rOiAnbGluaycsXG4gIHNjcmlwdDogJ3NxdWFyZS10ZXJtaW5hbCcsXG59O1xuXG4vKiog5LiOIGJ6IOmmlumhteWfn+iJsuWQjOS4gOWll+aYjuW6pu+8jOWGheWuueexu+Wei+eUqOS9jumlseWSjOeahOWMuuWIhuiJsiAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9DT0xPUjogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJyM3YzZlZTYnLFxuICBub3RlOiAnI2MwOGEzZScsXG4gIGZpbGU6ICcjOGE4Zjk5JyxcbiAgaW1hZ2U6ICcjMmY5ZTVmJyxcbiAgdmlkZW86ICcjYzI1NTU1JyxcbiAgYXVkaW86ICcjM2Q3YmQ2JyxcbiAgbGluazogJyMzZDdiZDYnLFxuICBzY3JpcHQ6ICcjYTMzZDJhJyxcbn07XG5cbmNvbnN0IElNQUdFX0VYVCA9IG5ldyBTZXQoWydwbmcnLCAnanBnJywgJ2pwZWcnLCAnZ2lmJywgJ3dlYnAnLCAnYXZpZicsICdibXAnLCAnc3ZnJ10pO1xuY29uc3QgVklERU9fRVhUID0gbmV3IFNldChbJ21wNCcsICd3ZWJtJywgJ21vdicsICdta3YnLCAnYXZpJywgJ200diddKTtcbmNvbnN0IEFVRElPX0VYVCA9IG5ldyBTZXQoWydtcDMnLCAnd2F2JywgJ200YScsICdmbGFjJywgJ29nZycsICdhYWMnXSk7XG5jb25zdCBTQ1JJUFRfRVhUID0gbmV3IFNldChbJ2pzJ10pO1xuXG5leHBvcnQgZnVuY3Rpb24gZXh0T2YocGF0aDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgYmFzZSA9IHBhdGguc3BsaXQoJy8nKS5wb3AoKSB8fCAnJztcbiAgY29uc3QgZG90ID0gYmFzZS5sYXN0SW5kZXhPZignLicpO1xuICByZXR1cm4gZG90ID49IDAgPyBiYXNlLnNsaWNlKGRvdCArIDEpLnRvTG93ZXJDYXNlKCkgOiAnJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGluZmVyVGFyZ2V0S2luZChwYXRoOiBzdHJpbmcpOiBFbnRyeVRhcmdldEtpbmQge1xuICBjb25zdCBleHQgPSBleHRPZihwYXRoKTtcbiAgaWYgKGV4dCA9PT0gJ21kJyB8fCBleHQgPT09ICdtYXJrZG93bicpIHJldHVybiAnbm90ZSc7XG4gIGlmIChJTUFHRV9FWFQuaGFzKGV4dCkpIHJldHVybiAnaW1hZ2UnO1xuICBpZiAoVklERU9fRVhULmhhcyhleHQpKSByZXR1cm4gJ3ZpZGVvJztcbiAgaWYgKEFVRElPX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdhdWRpbyc7XG4gIGlmIChTQ1JJUFRfRVhULmhhcyhleHQpKSByZXR1cm4gJ3NjcmlwdCc7XG4gIHJldHVybiAnZmlsZSc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB0YXJnZXRPZihlbnRyeTogQnpIb21lRW50cnkpOiBFbnRyeVRhcmdldCB8IG51bGwge1xuICBpZiAoZW50cnkudGFyZ2V0KSByZXR1cm4gZW50cnkudGFyZ2V0O1xuICBpZiAoZW50cnkuY29tbWFuZCkgcmV0dXJuIHsga2luZDogJ2NvbW1hbmQnLCBjb21tYW5kOiBlbnRyeS5jb21tYW5kIH07XG4gIHJldHVybiBudWxsO1xufVxuXG4vKiog6KGM5bC+54Gw5a2X77ya5YaF5a655YWl5Y+j5qCH57G75Z6L77yb5ZG95Luk5YWl5Y+j5LiN5qCH77yI5ZG95Luk5ZCN5bey57uP6K+05piO55So6YCU77yJICovXG5leHBvcnQgZnVuY3Rpb24gYmFkZ2VPZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIGlmICghdGFyZ2V0KSByZXR1cm4gJyc7XG4gIHJldHVybiBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdO1xufVxuXG4vKiog5YWl5Y+j6buY6K6k5Zu+5qCH77yb55So5oi35rKh5oyH5a6a5pe25oyJ55uu5qCH57G75Z6L57uZICovXG5leHBvcnQgZnVuY3Rpb24gaWNvbk9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gIGlmIChlbnRyeS5pY29uICYmIGVudHJ5Lmljb24gIT09ICdib3gnKSByZXR1cm4gZW50cnkuaWNvbjtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICByZXR1cm4gdGFyZ2V0ID8gVEFSR0VUX0lDT05bdGFyZ2V0LmtpbmRdIDogJ2JveCc7XG59XG5cbi8qKiDlhaXlj6Ppu5jorqTpopzoibLvvJvnlKjmiLfmsqHmjIflrprml7bmjInnm67moIfnsbvlnovnu5kgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb2xvck9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGlmIChlbnRyeS5jb2xvcikgcmV0dXJuIGVudHJ5LmNvbG9yO1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIHJldHVybiB0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkO1xufVxuXG4vKiog5LuO5LiA5p2h5bqT5YaF6Lev5b6E55Sf5oiQ5YWl5Y+j6buY6K6k5ZCN77ya5Y675omp5bGV5ZCN77yM5Y+W5paH5Lu25ZCNICovXG5leHBvcnQgZnVuY3Rpb24gbmFtZUZyb21QYXRoKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJhc2UgPSBwYXRoLnNwbGl0KCcvJykucG9wKCkgfHwgcGF0aDtcbiAgY29uc3QgZG90ID0gYmFzZS5sYXN0SW5kZXhPZignLicpO1xuICByZXR1cm4gZG90ID4gMCA/IGJhc2Uuc2xpY2UoMCwgZG90KSA6IGJhc2U7XG59XG5cbi8qKiDlpJbpg6jpk77mjqXlj6rmlL7ooYwgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRv77yM6YG/5YWN5oqKIGZpbGU6Ly8g5LmL57G75aGe6L+b6Z2i5p2/ICovXG5leHBvcnQgZnVuY3Rpb24gaXNTYWZlRXh0ZXJuYWxVcmwodXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgcmV0dXJuIC9eKGh0dHBzPzp8b2JzaWRpYW46fG1haWx0bzopL2kudGVzdCh1cmwudHJpbSgpKTtcbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo+acquWuieijheaXtueahOivtOaYjiAvIOWuieijheWwj+eql+OAglxuICpcbiAqIOS6pOS6kuS4jiBieiDpppbpobXjgIzorrDotKbmnKwgLyDlpI3kuaDjgI3pgqPmnaHlpJbpg6jlhaXlj6PkuIDoh7TvvJpcbiAqIOivtOaYjuWug+aYr+S7gOS5iCDihpIg54K544CM5a6J6KOF5bm25omT5byA44CN4oaSIOi1sCBjb21wYW5pb25zLnRzIOeahOWuieijhemTvui3r++8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iVxuICog4oaSIOijheWlveiHquWKqOWQr+eUqCDihpIg5YWz56qXIOKGkiDorqnkvY3lubbmiZPlvIDlroPjgIJcbiAqL1xuaW1wb3J0IHsgTW9kYWwsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIENPTVBBTklPTl9DT0xPUixcbiAgY29tcGFuaW9uUmVwb1VybCxcbiAgaW5zdGFsbENvbXBhbmlvbixcbiAgdHlwZSBDb21wYW5pb25TcGVjLFxufSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEluc3RhbGxNb2RhbE9wdGlvbnMge1xuICBhcHA6IEFwcDtcbiAgc3BlYzogQ29tcGFuaW9uU3BlYztcbiAgLyoqIOWNiuijhe+8iOebruW9leWcqOOAgW1hbmlmZXN0IOivu+S4jeWHuu+8ie+8muaMiemSruaUueOAjOmHjeaWsOWuieijheOAjSAqL1xuICBicm9rZW4/OiBib29sZWFuO1xuICAvKiog6KOF5aW95bm25ZCv55So5ZCO6LCD55So77ya6LCD55So5pa56LSf6LSj6K6p5L2N77yI5pS26LW36aaW6aG177yJ5bm25omT5byA5a+55pa5ICovXG4gIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIENvbXBhbmlvbkluc3RhbGxNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBzcGVjOiBDb21wYW5pb25TcGVjO1xuICBwcml2YXRlIGJyb2tlbjogYm9vbGVhbjtcbiAgcHJpdmF0ZSBvbkluc3RhbGxlZDogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIHByaXZhdGUgYnVzeSA9IGZhbHNlO1xuICBwcml2YXRlIHN0YWdlRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpbnN0YWxsQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGF0ZXJCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3Iob3B0czogSW5zdGFsbE1vZGFsT3B0aW9ucykge1xuICAgIHN1cGVyKG9wdHMuYXBwKTtcbiAgICB0aGlzLnNwZWMgPSBvcHRzLnNwZWM7XG4gICAgdGhpcy5icm9rZW4gPSAhIW9wdHMuYnJva2VuO1xuICAgIHRoaXMub25JbnN0YWxsZWQgPSBvcHRzLm9uSW5zdGFsbGVkO1xuICB9XG5cbiAgb25PcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVudEVsLCBtb2RhbEVsLCB0aXRsZUVsIH0gPSB0aGlzO1xuICAgIG1vZGFsRWwuYWRkQ2xhc3MoJ2J6LWhvbWUtaW5zdGFsbC1tb2RhbCcpO1xuICAgIC8vIOagh+mimOWPqueVmeWcqOWGheWuueWMuueahCBoZXJvIOmHjO+8iOS4jiBieiDpppbpobXnmoTlronoo4XlsI/nqpflkIzniYjlvI/vvInvvIzljp/nlJ/moIfpopjmoI/kuI3ph43lpI3mmL7npLpcbiAgICB0aXRsZUVsPy5hZGRDbGFzcygnYnotaG9tZS1tb2RhbC10aXRsZS1oaWRkZW4nKTtcbiAgICBjb250ZW50RWwuZW1wdHkoKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtZXh0Jyk7XG4gICAgY29udGVudEVsLnN0eWxlLnNldFByb3BlcnR5KCctLWh4LWFjY2VudC1iYXNlJywgQ09NUEFOSU9OX0NPTE9SW3RoaXMuc3BlYy5pZF0gfHwgJyM1ZjdmNTcnKTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5aS06YOo77ya5Zu+5qCHICsg5ZCN5a2XIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBoZXJvID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtaGVybycpO1xuICAgIGNvbnN0IGljb25Cb3ggPSBoZXJvLmNyZWF0ZVNwYW4oJ2J6LWhvbWUtZXh0LWljJyk7XG4gICAgc2V0SWNvbihpY29uQm94LCB0aGlzLnNwZWMuaWNvbik7XG4gICAgY29uc3QgbWV0YSA9IGhlcm8uY3JlYXRlRGl2KCdiei1ob21lLWV4dC1tZXRhJyk7XG4gICAgbWV0YS5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWV4dC10aXRsZScsIHRleHQ6IHRoaXMuc3BlYy5lbnRyeU5hbWUgfSk7XG4gICAgbWV0YS5jcmVhdGVEaXYoe1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtc3ViJyxcbiAgICAgIHRleHQ6IGAke3RoaXMuc3BlYy5uYW1lfSDCtyDni6znq4vmj5Lku7Yke3RoaXMuYnJva2VuID8gJyDCtyDlronoo4XkuI3lrozmlbTvvIzph43oo4XkuIDkuIsnIDogJyd9YCxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5o+P6L+w5LiO6K+05piOIC0tLS0tLS0tLS0gKi9cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IGNsczogJ2J6LWhvbWUtZXh0LWRlc2MnLCB0ZXh0OiBjb21wYW5pb25EZXNjKHRoaXMuc3BlYykgfSk7XG4gICAgY29udGVudEVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtbm90ZScsXG4gICAgICB0ZXh0OiAn5bey5ZyoIE9ic2lkaWFuIOekvuWMuuaPkuS7tuW4guWcuuS4iuaetuOAguS4jeeUqOi3s+WHuuWOu+aJvu+8mueCueS4i+mdoueahOaMiemSruWwseS8muijheWlveOAgeiHquWKqOWQr+eUqOW5tuaJk+W8gOOAgicsXG4gICAgfSk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOmYtuauteaPkOekuu+8iOWuieijheaXtuaJjeWHuueOsO+8iSAtLS0tLS0tLS0tICovXG4gICAgdGhpcy5zdGFnZUVsID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtc3RhZ2UnKTtcbiAgICB0aGlzLnN0YWdlRWwuaGlkZGVuID0gdHJ1ZTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5Yqo5L2cIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtYWN0aW9ucycpO1xuICAgIHRoaXMucmVwb0J0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgY2xzOiAnYnotaG9tZS1leHQtcmVwbycsIHRleHQ6ICdHaXRIdWInIH0pO1xuICAgIHRoaXMucmVwb0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgYWN0aW9ucy5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1leHQtc3BhY2VyJyB9KTtcbiAgICB0aGlzLmxhdGVyQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1sYXRlcicsIHRleHQ6ICfnqI3lkI4nIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4udHlwZSA9ICdidXR0b24nO1xuICAgIHRoaXMuaW5zdGFsbEJ0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LWluc3RhbGwnLFxuICAgICAgdGV4dDogdGhpcy5icm9rZW4gPyAn6YeN5paw5a6J6KOF5bm25omT5byAJyA6ICflronoo4XlubbmiZPlvIAnLFxuICAgIH0pO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi50eXBlID0gJ2J1dHRvbic7XG5cbiAgICB0aGlzLmluc3RhbGxCdG4ub25jbGljayA9ICgpID0+IHZvaWQgdGhpcy5kb0luc3RhbGwoKTtcbiAgICB0aGlzLmxhdGVyQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5yZXBvQnRuLm9uY2xpY2sgPSAoKSA9PiB3aW5kb3cub3Blbihjb21wYW5pb25SZXBvVXJsKHRoaXMuc3BlYyksICdfYmxhbmsnKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U3RhZ2UodGV4dDogc3RyaW5nLCB0b25lOiAnaW5mbycgfCAnd2FybicgfCAnYmFkJyA9ICdpbmZvJyk6IHZvaWQge1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLnN0YWdlRWwuc2V0VGV4dCh0ZXh0KTtcbiAgICB0aGlzLnN0YWdlRWwudG9nZ2xlQ2xhc3MoJ2lzLXdhcm4nLCB0b25lID09PSAnd2FybicpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtYmFkJywgdG9uZSA9PT0gJ2JhZCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0luc3RhbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMuYnVzeSkgcmV0dXJuO1xuICAgIHRoaXMuYnVzeSA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlcG9CdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflronoo4XkuK3igKYnKTtcbiAgICB0aGlzLnNldFN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgaW5zdGFsbENvbXBhbmlvbih0aGlzLmFwcCwgdGhpcy5zcGVjLCB7XG4gICAgICAgIG9uU3RhZ2U6ICh0ZXh0KSA9PiB0aGlzLnNldFN0YWdlKHRleHQpLFxuICAgICAgfSk7XG4gICAgICBpZiAoIXJlc3VsdC5lbmFibGVkKSB7XG4gICAgICAgIC8vIOS4ieS7tuWll+W3suiQveebmO+8jOWPquaYr+ayoeiDveiHquWKqOWQr+eUqO+8muivtOa4heWOu+WTquW8gO+8jOWIq+aKiuOAjOijheWlveS6huOAjeivtOaIkOOAjOijheWksei0peOAjVxuICAgICAgICB0aGlzLnNldFN0YWdlKGDlt7Loo4Xlpb0gJHtyZXN1bHQudmVyc2lvbn3vvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGAsICd3YXJuJyk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflrozmiJAnKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdGhpcy5jbG9zZSgpO1xuICAgICAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuYnVzeSA9IGZhbHNlO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNldFN0YWdlKCflt7Loo4Xlpb3vvIzmraPlnKjmiZPlvIDigKYnKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIGF3YWl0IHRoaXMub25JbnN0YWxsZWQoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gU3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKTtcbiAgICAgIHRoaXMuc2V0U3RhZ2UoYOWuieijheWksei0pe+8miR7bWVzc2FnZX1gLCAnYmFkJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn6YeN6K+VJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgfVxuICB9XG59XG5cbi8qIEdpdEh1YiBBYm91dCDnmoTkuK3mlofljp/mlofvvIjkuI4gYnog6aaW6aG15YWl5Y+j5ZCM5rqQ77yMMjAyNi0xMi0wMSDlr7nov4fvvIkgKi9cbmZ1bmN0aW9uIGNvbXBhbmlvbkRlc2Moc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHN3aXRjaCAoc3BlYy5pZCkge1xuICAgIGNhc2UgJ2J6LXJlYWRlcic6XG4gICAgICByZXR1cm4gJ+aKiiBPYnNpZGlhbiDlj5jmiJDkuIDkuKrog73or7vkuabnmoTlnLDmlrnjgILmoYzpnaLnq68gKyDnp7vliqjnq6/jgIHlpJrmoLzlvI/vvIjljIXmi6wgUERG77yM5ryr55S777yJ77yMJ1xuICAgICAgICArICflpJror63oqIDjgIFBSSDplJrlrprov73pl64gLyDlhajkuabpl67nrZQgLyDor63kuYnmkJzntKIgLyDnn6Xor4blupPjgIHnprvnur/lkKzkuabjgIHlj4zpk77vvIznu5/orqHvvIzmlbDmja7lhajpg6jmnKzlnLDjgIInO1xuICAgIGNhc2UgJ2J6LXJldmlldyc6XG4gICAgICByZXR1cm4gJ2J6IHJldmlldyDmiorliLbljaHjgIHmlbTljaHkuqTnu5kgQUnvvIzorqnkvaDkuJPms6jpmIXor7vkuI7lpI3kuaDjgIInXG4gICAgICAgICsgJ+WGhee9riBGU1JTIOmXtOmalOmHjeWkjeeul+azle+8jOS+neaNruiusOW/hueos+WumuaAp+WKqOaAgeaOkuacn++8jOW5tuaMieS9oOeahOWkjeS5oOiusOW9leiHqumAguW6lOaLn+WQiOWPguaVsOOAgidcbiAgICAgICAgKyAn55So5pu05bCR55qE5aSN5Lmg5qyh5pWw77yM6K6w5b6X5pu054mi44CCJztcbiAgICBjYXNlICdiei1iaWxsJzpcbiAgICAgIHJldHVybiAnQUkg6K6w6LSm5pys77yM5pu05b+r44CB5pu05YeG77yM5pu05oeC5L2g44CC6K6k5ZWG5oi344CB5qCH5rOo5YiG5q2n44CB57uZ5bu66K6u44CB5oiq5Zu+6YCf6K6w77yMJ1xuICAgICAgICArICfmlLbmlK/jgIHliIbnsbvjgIHorqLpmIXkuI7lvILluLjlhajmjozmj6HjgIInO1xuICAgIGRlZmF1bHQ6XG4gICAgICByZXR1cm4gc3BlYy5kZXNjO1xuICB9XG59XG4iLCAiLyoqXG4gKiDmt7vliqDlhaXlj6PvvJrnrJTorrAgLyDmlofku7YgLyDlm77niYcgLyDop4bpopEgLyDpn7PpopEgLyDpk77mjqUgLyDohJrmnKwgLyDlkb3ku6TjgIJcbiAqIOaWh+S7tuS7juW6k+WGhemAie+8jOmTvuaOpeWPquaUtuWuieWFqOWNj+iuru+8jOiEmuacrOWPquaUtiAuanPjgIJcbiAqL1xuaW1wb3J0IHtcbiAgQXBwLFxuICBGdXp6eVN1Z2dlc3RNb2RhbCxcbiAgTW9kYWwsXG4gIFNldHRpbmcsXG4gIFRGaWxlLFxuICB0eXBlIFRleHRDb21wb25lbnQsXG59IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7XG4gIFRBUkdFVF9MQUJFTCxcbiAgaW5mZXJUYXJnZXRLaW5kLFxuICBpc1NhZmVFeHRlcm5hbFVybCxcbiAgbmFtZUZyb21QYXRoLFxufSBmcm9tICcuL3RhcmdldHMnO1xuXG5jb25zdCBGSUxFX0tJTkRTOiBFbnRyeVRhcmdldEtpbmRbXSA9IFsnbm90ZScsICdmaWxlJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2F1ZGlvJywgJ3NjcmlwdCddO1xuXG5leHBvcnQgY2xhc3MgRmlsZVN1Z2dlc3RNb2RhbCBleHRlbmRzIEZ1enp5U3VnZ2VzdE1vZGFsPFRGaWxlPiB7XG4gIHByaXZhdGUgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vbkNob29zZSA9IG9uQ2hvb3NlO1xuICAgIHRoaXMuc2V0UGxhY2Vob2xkZXIoJ+mAieS4gOS4quW6k+WGheaWh+S7tuKApicpO1xuICB9XG5cbiAgZ2V0SXRlbXMoKTogVEZpbGVbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcbiAgICAgIC5zbGljZSgpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYS5wYXRoLmxvY2FsZUNvbXBhcmUoYi5wYXRoLCAnemgtSGFucy1DTicpKTtcbiAgfVxuXG4gIGdldEl0ZW1UZXh0KGZpbGU6IFRGaWxlKTogc3RyaW5nIHtcbiAgICByZXR1cm4gZmlsZS5wYXRoO1xuICB9XG5cbiAgb25DaG9vc2VJdGVtKGZpbGU6IFRGaWxlKTogdm9pZCB7XG4gICAgdGhpcy5vbkNob29zZShmaWxlKTtcbiAgfVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFkZEVudHJ5UHJlc2V0IHtcbiAgbmFtZT86IHN0cmluZztcbiAgcGF0aD86IHN0cmluZztcbiAgdXJsPzogc3RyaW5nO1xuICBraW5kPzogRW50cnlUYXJnZXRLaW5kO1xufVxuXG5leHBvcnQgY2xhc3MgQWRkRW50cnlNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0O1xuICBwcml2YXRlIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgcHJpdmF0ZSBwYXRoVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSB1cmxWYWx1ZSA9ICcnO1xuICBwcml2YXRlIG5hbWVWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGljb25WYWx1ZSA9ICcnO1xuICBwcml2YXRlIGRlc2NWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGxhc3RLaW5kOiBFbnRyeVRhcmdldEtpbmQ7XG5cbiAgcHJpdmF0ZSB0YXJnZXRTZXR0aW5nITogU2V0dGluZztcbiAgcHJpdmF0ZSB0YXJnZXRJbnB1dCE6IFRleHRDb21wb25lbnQ7XG4gIHByaXZhdGUgYnJvd3NlQnV0dG9uOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcmlwdEhpbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0ID0ge30sIG9uQWRkZWQ/OiAoKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnByZXNldCA9IHByZXNldDtcbiAgICB0aGlzLm9uQWRkZWQgPSBvbkFkZGVkO1xuICAgIHRoaXMucGF0aFZhbHVlID0gcHJlc2V0LnBhdGggfHwgJyc7XG4gICAgdGhpcy51cmxWYWx1ZSA9IHByZXNldC51cmwgfHwgJyc7XG4gICAgdGhpcy5uYW1lVmFsdWUgPSBwcmVzZXQubmFtZSB8fCAnJztcbiAgICB0aGlzLmtpbmQgPSBwcmVzZXQua2luZCB8fCAocHJlc2V0LnVybCA/ICdsaW5rJyA6IChwcmVzZXQucGF0aCA/IGluZmVyVGFyZ2V0S2luZChwcmVzZXQucGF0aCkgOiAnbm90ZScpKTtcbiAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkFkZGVkPzogKCkgPT4gdm9pZDtcblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgdGhpcy50aXRsZUVsLnNldFRleHQoJ+a3u+WKoOWIsCBieiBob21lJyk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWFkZC1lbnRyeScpO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuc2V0RGVzYygn6Z2i5p2/6YeM5pi+56S655qE5ZCN5a2XJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG4gICAgICAgIHRleHQuc2V0UGxhY2Vob2xkZXIoJ+avlOWmgu+8mumhueebrueslOiusCcpLnNldFZhbHVlKHRoaXMubmFtZVZhbHVlKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIHRoaXMubmFtZVZhbHVlID0gdjtcbiAgICAgICAgfSk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn57G75Z6LJylcbiAgICAgIC5zZXREZXNjKCfmlofku7bnsbvlhaXlj6PkvJrmjInnsbvlnovnu5nlm77moIflkozpopzoibInKVxuICAgICAgLmFkZERyb3Bkb3duKChkZCkgPT4ge1xuICAgICAgICBmb3IgKGNvbnN0IGtpbmQgb2YgWydub3RlJywgJ2ZpbGUnLCAnaW1hZ2UnLCAndmlkZW8nLCAnYXVkaW8nLCAnbGluaycsICdzY3JpcHQnLCAnY29tbWFuZCddIGFzIEVudHJ5VGFyZ2V0S2luZFtdKSB7XG4gICAgICAgICAgZGQuYWRkT3B0aW9uKGtpbmQsIFRBUkdFVF9MQUJFTFtraW5kXSk7XG4gICAgICAgIH1cbiAgICAgICAgZGQuc2V0VmFsdWUodGhpcy5raW5kKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIC8vIOaNouexu+Wei+WJjeaKiuW9k+WJjei+k+WFpeWtmOWbnuWvueW6lOanveS9je+8jOWIq+aKiui3r+W+hOWGmei/myBVUkxcbiAgICAgICAgICBpZiAodGhpcy5sYXN0S2luZCA9PT0gJ2xpbmsnKSB0aGlzLnVybFZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpO1xuICAgICAgICAgIGVsc2UgdGhpcy5wYXRoVmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCk7XG4gICAgICAgICAgdGhpcy5raW5kID0gdiBhcyBFbnRyeVRhcmdldEtpbmQ7XG4gICAgICAgICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgICAgICAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIHRoaXMudGFyZ2V0U2V0dGluZyA9IG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCfnm67moIcnKVxuICAgICAgLnNldERlc2MoJ+W6k+WGheaWh+S7tui3r+W+hCAvIOWklumDqOmTvuaOpSAvIOWRveS7pCBpZCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLnRhcmdldElucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnRUYXJnZXRWYWx1ZSgpKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdsaW5rJykgdGhpcy51cmxWYWx1ZSA9IHY7XG4gICAgICAgICAgZWxzZSB0aGlzLnBhdGhWYWx1ZSA9IHY7XG4gICAgICAgIH0pO1xuICAgICAgfSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4ge1xuICAgICAgICB0aGlzLmJyb3dzZUJ1dHRvbiA9IGJ0bi5idXR0b25FbDtcbiAgICAgICAgYnRuLnNldEJ1dHRvblRleHQoJ+mAieaLqeaWh+S7ticpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgICAgICAgdGhpcy5wYXRoVmFsdWUgPSBmaWxlLnBhdGg7XG4gICAgICAgICAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICAgICAgICAgICAgdGhpcy50YXJnZXRJbnB1dC5zZXRWYWx1ZShmaWxlLnBhdGgpO1xuICAgICAgICAgICAgaWYgKCF0aGlzLm5hbWVWYWx1ZS50cmltKCkpIHtcbiAgICAgICAgICAgICAgdGhpcy5uYW1lVmFsdWUgPSBuYW1lRnJvbVBhdGgoZmlsZS5wYXRoKTtcbiAgICAgICAgICAgICAgaWYgKHRoaXMubmFtZUlucHV0KSB0aGlzLm5hbWVJbnB1dC52YWx1ZSA9IHRoaXMubmFtZVZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflm77moIcnKVxuICAgICAgLnNldERlc2MoJ2x1Y2lkZSDlm77moIflkI3vvJvnlZnnqbrmjInnsbvlnovoh6rliqgnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ2ZpbGUtdGV4dCcpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuaWNvblZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5Ymv5qCH6aKYJylcbiAgICAgIC5zZXREZXNjKCflj6/pgInvvJvnlZnnqbrmmL7npLrmlofku7bot6/lvoQgLyDpk77mjqUnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ+S4gOWPpeivneivtOaYjicpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuZGVzY1ZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICB0aGlzLnNjcmlwdEhpbnQgPSBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWZvcm0taGludCcsXG4gICAgICB0ZXh0OiAn6ISa5pys5YWl5Y+j5Lya5Zyo54K55Ye75pe25omn6KGMIC5qcyDmlofku7bvvIzog73orr/pl64gT2JzaWRpYW4gQVBJIOS4juacrOacuuaWh+S7tu+8m+WPqua3u+WKoOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgfSk7XG5cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZm9ybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc3VibWl0ID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5re75YqgJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc3VibWl0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3Qgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcbiAgICAgICAgbmFtZTogdGhpcy5uYW1lVmFsdWUsXG4gICAgICAgIGtpbmQ6IHRoaXMua2luZCxcbiAgICAgICAgcGF0aDogdGhpcy5raW5kID09PSAnbGluaycgPyB1bmRlZmluZWQgOiB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpLFxuICAgICAgICB1cmw6IHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKSA6IHVuZGVmaW5lZCxcbiAgICAgICAgaWNvbjogdGhpcy5pY29uVmFsdWUgfHwgdW5kZWZpbmVkLFxuICAgICAgICBkZXNjOiB0aGlzLmRlc2NWYWx1ZSB8fCB1bmRlZmluZWQsXG4gICAgICB9KTtcbiAgICAgIGlmIChvaykge1xuICAgICAgICB0aGlzLm9uQWRkZWQ/LigpO1xuICAgICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm5hbWVJbnB1dCA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCcuYnotaG9tZS1hZGQtZW50cnkgaW5wdXQnKTtcbiAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgbmFtZUlucHV0OiBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50VGFyZ2V0VmFsdWUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5raW5kID09PSAnbGluaycgPyB0aGlzLnVybFZhbHVlIDogdGhpcy5wYXRoVmFsdWU7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUYXJnZXQoKTogdm9pZCB7XG4gICAgY29uc3QgaXNMaW5rID0gdGhpcy5raW5kID09PSAnbGluayc7XG4gICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldE5hbWUoaXNMaW5rID8gJ+mTvuaOpScgOiB0aGlzLmtpbmQgPT09ICdjb21tYW5kJyA/ICflkb3ku6QgaWQnIDogJ+aWh+S7tui3r+W+hCcpO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0UGxhY2Vob2xkZXIoXG4gICAgICBpc0xpbmsgPyAnaHR0cHM6Ly/igKYnIDogdGhpcy5raW5kID09PSAnY29tbWFuZCcgPyAncGx1Z2luLWlkOmNvbW1hbmQtaWQnIDogJ+eslOiusC/pobnnm64v5paH5Lu2Lm1kJyxcbiAgICApO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0VmFsdWUodGhpcy5jdXJyZW50VGFyZ2V0VmFsdWUoKSk7XG4gICAgaWYgKHRoaXMuYnJvd3NlQnV0dG9uKSB7XG4gICAgICB0aGlzLmJyb3dzZUJ1dHRvbi5zdHlsZS5kaXNwbGF5ID0gRklMRV9LSU5EUy5pbmNsdWRlcyh0aGlzLmtpbmQpID8gJycgOiAnbm9uZSc7XG4gICAgfVxuICAgIGlmICh0aGlzLnNjcmlwdEhpbnQpIHtcbiAgICAgIHRoaXMuc2NyaXB0SGludC5zdHlsZS5kaXNwbGF5ID0gdGhpcy5raW5kID09PSAnc2NyaXB0JyA/ICcnIDogJ25vbmUnO1xuICAgIH1cbiAgICBpZiAoaXNMaW5rKSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCk7XG4gICAgICBpZiAodmFsdWUgJiYgIWlzU2FmZUV4dGVybmFsVXJsKHZhbHVlKSkge1xuICAgICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+WklumDqOmTvuaOpScpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCdPYnNpZGlhbiDlkb3ku6QgaWTvvIzmr5TlpoIgd29ya3NwYWNlOnNwbGl0LXJpZ2h0Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflupPlhoXmlofku7bot6/lvoTvvJvkuZ/lj6/ku6Xngrnlj7PkvqfpgInmi6knKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvKipcbiAqIOWNleS7vemdouadv+WJr+acrOeahOWFpeWPo+WLvumAie+8mumakOiXj+WPquW9seWTjeW9k+WJjeWJr+acrO+8jOWIq+eahOWJr+acrOS7jeaMieiHquW3seeahOa4heWNleaYvuekuuOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsLCBTZXR0aW5nIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcblxuZXhwb3J0IGNsYXNzIENvcHlFbnRyaWVzTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgb25DaGFuZ2VkPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBsaXN0RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb3VudEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlsdGVyID0gJyc7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZywgb25DaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5vbkNoYW5nZWQgPSBvbkNoYW5nZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dChg6YWN572u5YWl5Y+jIMK3ICR7bmFtZX1gKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29weS1lbnRyaWVzJyk7XG5cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICB0ZXh0OiAn5Yu+6YCJ5Zyo6L+Z5Lu96Z2i5p2/6YeM5pi+56S655qE5YWl5Y+j44CC6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvb2xzID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZW50cmllcy10b29scycgfSk7XG4gICAgY29uc3Qgc2VhcmNoID0gdG9vbHMuY3JlYXRlRWwoJ2lucHV0Jywge1xuICAgICAgdHlwZTogJ3NlYXJjaCcsXG4gICAgICBwbGFjZWhvbGRlcjogJ+etm+mAieWFpeWPo+KApicsXG4gICAgICBjbHM6ICdiei1ob21lLWVudHJpZXMtc2VhcmNoJyxcbiAgICB9KTtcbiAgICBzZWFyY2guYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZpbHRlciA9IHNlYXJjaC52YWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGFsbEJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajpgIknIH0pO1xuICAgIGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGx1Z2luLnJlc2V0Q29weUVudHJpZXModGhpcy5jb3B5SWQpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3Qgbm9uZUJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajkuI3pgIknIH0pO1xuICAgIG5vbmVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsKSB0aGlzLnBsdWdpbi5zZXRDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkLCB0cnVlKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuY291bnRFbCA9IHRvb2xzLmNyZWF0ZUVsKCdzcGFuJywgeyBjbHM6ICdiei1ob21lLWVudHJpZXMtY291bnQnIH0pO1xuXG4gICAgdGhpcy5saXN0RWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLWxpc3QnIH0pO1xuICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMub25DaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGlzdCgpOiB2b2lkIHtcbiAgICB0aGlzLmxpc3RFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGNvbnN0IHNob3duID0gYWxsLmZpbHRlcigoZW50cnkpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWx0ZXIpIHJldHVybiB0cnVlO1xuICAgICAgY29uc3QgaGF5ID0gYCR7ZW50cnkubmFtZX0gJHtlbnRyeS5pZH0gJHtlbnRyeS5kZXNjIHx8ICcnfWAudG9Mb3dlckNhc2UoKTtcbiAgICAgIHJldHVybiBoYXkuaW5jbHVkZXModGhpcy5maWx0ZXIpO1xuICAgIH0pO1xuICAgIGNvbnN0IHZpc2libGVDb3VudCA9IGFsbC5maWx0ZXIoKGUpID0+ICF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCkpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50RWwuc2V0VGV4dChg5pi+56S6ICR7dmlzaWJsZUNvdW50fSAvICR7YWxsLmxlbmd0aH1gKTtcblxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICB0aGlzLmxpc3RFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+ayoeacieWMuemFjeeahOWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZm9yIChjb25zdCBlbnRyeSBvZiBzaG93bikgdGhpcy5yZW5kZXJSb3coZW50cnkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3coZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGNvbnN0IGtpbmQgPSB0YXJnZXQgPyBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdIDogJyc7XG4gICAgY29uc3QgcGFydHMgPSBbdGFyZ2V0Py5wYXRoLCB0YXJnZXQ/LnVybCwgZW50cnkuZGVzY10uZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdO1xuICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKHRoaXMubGlzdEVsKVxuICAgICAgLnNldE5hbWUoZW50cnkubmFtZSlcbiAgICAgIC5zZXREZXNjKFtraW5kLCBlbnRyeS5vd25lciB8fCAnJywgcGFydHNbMF0gfHwgJyddLmZpbHRlcihCb29sZWFuKS5qb2luKCcgwrcgJykpO1xuICAgIHJvdy5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4ge1xuICAgICAgdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkKSlcbiAgICAgICAgLm9uQ2hhbmdlKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsICF2YWx1ZSk7XG4gICAgICAgICAgY29uc3QgY291bnQgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKVxuICAgICAgICAgICAgLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHtjb3VudH0gLyAke3RoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aH1gKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBV0EsSUFBQUEsb0JBQXNDOzs7QUNVL0IsSUFBTSxrQkFBMEM7QUFBQSxFQUNyRCxhQUFhO0FBQUEsRUFDYixhQUFhO0FBQUEsRUFDYixXQUFXO0FBQ2I7QUFFTyxJQUFNLGdCQUE0QztBQUFBLEVBQ3ZELGlCQUFpQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDNUQsZ0JBQWdCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUMzRCxrQkFBa0IsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQzVELG9CQUFvQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDL0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUNoRSxvQkFBb0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQy9ELGtCQUFrQixFQUFFLE1BQU0sTUFBTSxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDN0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNqRSxxQkFBcUIsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2hFLHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDakUsdUJBQXVCLEVBQUUsTUFBTSxRQUFRLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNwRSxzQkFBc0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2xFLG1CQUFtQixFQUFFLE1BQU0sT0FBTyxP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ckN6RDtBQWtyQ0UsUUFBTSxZQUFZLGdDQUFxQyxhQUFyQyxtQkFBK0M7QUFDakUsU0FBTyxDQUFDLENBQUMsWUFBWSxPQUFPLFVBQVUsZUFBZSxLQUFLLFVBQVUsRUFBRTtBQUN4RTtBQUVBLFNBQVMsTUFBTSxJQUEyQjtBQUN4QyxTQUFPLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLEVBQUUsQ0FBQztBQUN6RDtBQUVBLGVBQWUsZUFBZSxLQUFjLElBQVksV0FBcUM7QUFDM0YsUUFBTSxXQUFXLEtBQUssSUFBSSxJQUFJO0FBQzlCLEtBQUc7QUFDRCxRQUFJLGFBQWEsS0FBSyxFQUFFLEVBQUcsUUFBTztBQUNsQyxVQUFNLE1BQU0sR0FBRztBQUFBLEVBQ2pCLFNBQVMsS0FBSyxJQUFJLElBQUk7QUFDdEIsU0FBTyxhQUFhLEtBQUssRUFBRTtBQUM3QjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAidGV4dCIsICJ2ZXJzaW9uIiwgImltcG9ydF9vYnNpZGlhbiIsICJTUExJVF9LRVkiLCAiZXNjYXBlSHRtbCIsICJpY29uIiwgImEiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiX2EiLCAiZSJdCn0K

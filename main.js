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
    var _a, _b, _c;
    const root = this.root;
    if (!root) return;
    const list = root.querySelector(".bzhm-entries");
    if (!list) return;
    this.closeFormMenu();
    const all = this.api.entries();
    const count = all.length;
    const hot = (_c = (_b = (_a = this.api).timelineHot) == null ? void 0 : _b.call(_a)) != null ? _c : all.filter((e) => {
      var _a2, _b2;
      return ((_b2 = (_a2 = this.api).hot) == null ? void 0 : _b2.call(_a2, e)) === true;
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
    var _a, _b, _c, _d, _e, _f, _g, _h;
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
    if (count) count.textContent = String(items.filter((it) => !it.day || it.day === "今天").length);
    const live = root.querySelector("[data-tl-live]");
    if (live) live.textContent = hot > 0 ? `${hot} 个入口` : "没有动静";
    const level = root.querySelector("[data-tl-level]");
    if (level) level.textContent = ((_h = (_g = this.api).timelineLevel) == null ? void 0 : _h.call(_g)) || "L1 · 打开记录";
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
    return `<div class="bzhm-tl-item" style="--c:${escapeAttr(color)}"><span class="bzhm-tl-time">${escapeHtml(it.time)}</span><span class="bzhm-tl-node"><i></i></span><div class="bzhm-tl-main"><div class="bzhm-tl-title"><span class="bzhm-tl-en">${escapeHtml(it.name)}</span> ${escapeHtml(it.title)}</div>` + (it.sub ? `<div class="bzhm-tl-sub">${escapeHtml(it.sub)}</div>` : "") + "</div></div>";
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
            <button type="button" class="bzhm-icb bzhm-icb--form" data-form-menu aria-haspopup="listbox" aria-expanded="false" aria-label="切换形态" title="切换形态"><span data-form-glyph>${icon(ICONS[this.hostKind] ? this.hostKind : "layout", 14)}</span></button>
            <button type="button" class="bzhm-icb bzhm-icb--copy" data-home-copy aria-label="复制面板" title="复制面板">${icon("copy", 14)}</button>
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
              <div class="bzhm-tl-foot"><span>只记动作，不搬内容</span><span class="bzhm-mono" data-tl-level>L1 · 打开记录</span></div>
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
    this.bottomItemsEl = null;
    this.bottomHomeEl = null;
    this.islandEl = null;
    this.islandSubEl = null;
    this.statusbarLabelEl = null;
    this.edgeEl = null;
    this.edgeCloseTimer = 0;
    this.ribbonEl = null;
    this.statusbarEl = null;
    this.headerViews = /* @__PURE__ */ new Set();
    this.headerActions = [];
    this.saveTimer = null;
    this.escHandler = null;
    this.resizeHandler = null;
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
    this.resizeHandler = () => this.refreshChrome();
    window.addEventListener("resize", this.resizeHandler);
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
    if ((_a = this.bottomEl) == null ? void 0 : _a.isConnected) {
      this.syncBottomItems();
      return;
    }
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
    this.bottomItemsEl = items;
    this.bottomHomeEl = home;
    this.kind = "bottom";
    this.syncBottomItems();
    this.persist();
  }
  /**
   * 底栏入口全显（原型改动 02）：≤7 用 40px、8–12 用 34、13–18 用 28、>18 用 24，最低 22；
   * 窗口 72% 仍装不下就末尾补「⋯」，点开完整面板。
   */
  syncBottomItems() {
    var _a;
    const dock = this.bottomEl;
    const items = this.bottomItemsEl;
    if (!dock || !items || !dock.isConnected) return;
    const entries = this.plugin.entriesFor(this.copyId);
    const count = entries.length;
    const tier = count <= 7 ? 40 : count <= 12 ? 34 : count <= 18 ? 28 : 24;
    const maxWidth = Math.max(240, Math.floor(window.innerWidth * 0.72));
    dock.style.maxWidth = `${maxWidth}px`;
    const gripW = 20;
    const homeW = ((_a = this.bottomHomeEl) == null ? void 0 : _a.offsetWidth) || 82;
    const fixed = 18 + 5 * 3 + 9 + gripW + homeW;
    const fitFor = (size2) => Math.max(1, Math.floor((maxWidth - fixed + 4) / (size2 + 4)));
    let size = tier;
    let fit = fitFor(size);
    while (fit < count && size > 22) {
      size -= 2;
      fit = fitFor(size);
    }
    dock.style.setProperty("--bz-dock-item", `${size}px`);
    const limit = fit >= count ? count : Math.max(1, fit - 1);
    items.innerHTML = "";
    for (const e of entries.slice(0, limit)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bz-home-bottom-item";
      btn.dataset.tip = e.name;
      btn.setAttribute("aria-label", e.name);
      if (e.color) btn.style.color = e.color;
      btn.innerHTML = entryGlyphHtml(e, Math.max(12, Math.round(size * 0.5)));
      this.mountLucide(btn);
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.runEntry(e);
      });
      items.appendChild(btn);
    }
    if (limit < count) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "bz-home-bottom-item bz-home-bottom-more";
      more.dataset.tip = `还有 ${count - limit} 个入口 · 点开完整面板`;
      more.setAttribute("aria-label", `还有 ${count - limit} 个入口`);
      more.textContent = "⋯";
      more.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!this.clickAllowed()) return;
        this.showPop("bottom");
      });
      items.appendChild(more);
    }
  }
  /** 入口增删 / 时间线变动后，缩略形态上的计数与底栏排布跟着刷新 */
  refreshChrome() {
    if (this.kind === "bottom") this.syncBottomItems();
    if (this.kind === "island" && this.islandSubEl) {
      const hot = this.plugin.hotCount(this.copyId);
      this.islandSubEl.textContent = hot > 0 ? `${hot} 个入口有动静` : "今天还没有动静";
    }
    if (this.kind === "statusbar" && this.statusbarLabelEl) {
      this.statusbarLabelEl.textContent = `入口 ${this.plugin.entriesFor(this.copyId).length}`;
    }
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
    this.islandSubEl = sub;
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
      const label = el.createSpan({ text: `入口 ${this.plugin.entriesFor(this.copyId).length}`, cls: "bz-home-statusbar-label" });
      this.statusbarLabelEl = label;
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
      } else if (kind === "ribbon") {
        this.removeRibbonAction();
        if (this.ribbonEl) {
          this.ribbonEl.remove();
          this.ribbonEl = null;
        }
      } else if (kind === "statusbar" && this.statusbarEl) {
        this.statusbarEl.remove();
        this.statusbarEl = null;
        this.statusbarLabelEl = null;
      } else if (kind === "header") {
        for (const el of this.headerActions) el.remove();
        this.headerActions = [];
        this.headerViews.clear();
      }
    }
  }
  /**
   * 图标区停靠后把这枚还给原生栏（原型改动 05）。
   * addRibbonIcon 返回的只是元素，直接 remove 只是 DOM 没了，action 还留在 leftRibbon.items 里，
   * 重载后会重新长出来；必须调内部 removeRibbonAction(pluginId:title) 才算真移除。
   */
  removeRibbonAction() {
    var _a;
    const left = (_a = this.app.workspace) == null ? void 0 : _a.leftRibbon;
    if (!(left == null ? void 0 : left.removeRibbonAction)) return;
    try {
      left.removeRibbonAction(`${this.plugin.manifest.id}:入口`);
    } catch (e) {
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
      const narrow = r.width < 120 || r.height < 64;
      if (r.height >= 200) layer.appendChild(this.dropPill(zone.kind, true, narrow));
      document.body.appendChild(layer);
      this.dropEl = layer;
      requestAnimationFrame(() => layer.classList.add("on"));
    }
    if (!zone.rect || zone.rect.height < 200) {
      const hint = document.createElement("div");
      hint.className = "bz-home-drop-hint";
      const narrow = !!zone.rect && (zone.rect.width < 120 || zone.rect.height < 64);
      hint.appendChild(this.dropPill(zone.kind, false, narrow));
      document.body.appendChild(hint);
      this.dropHintEl = hint;
      this.positionHint(x, y);
    }
  }
  dropPill(kind, centered, dot = false) {
    const pill = document.createElement("div");
    pill.className = `bz-home-drop-pill${centered ? " bz-home-drop-pill--center" : ""}${dot ? " bz-home-drop-pill--dot" : ""}`;
    const ic = document.createElement("span");
    ic.className = "bz-home-drop-ic";
    ic.innerHTML = formIconHtml(kind, dot ? 15 : 14);
    pill.appendChild(ic);
    if (dot) return pill;
    const txt = document.createElement("span");
    txt.className = "bz-home-drop-txt";
    const name = document.createElement("span");
    name.className = "bz-home-drop-name";
    name.textContent = KIND_NAME[kind];
    const sub = document.createElement("span");
    sub.className = "bz-home-drop-sub";
    sub.textContent = "松手停靠";
    txt.append(name, sub);
    pill.appendChild(txt);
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
        break;
      case "island":
        this.mountIsland();
        break;
      case "edge-left":
        this.mountEdge("left");
        break;
      case "edge-right":
        this.mountEdge("right");
        break;
      case "ribbon":
        this.mountRibbonEntry();
        break;
      case "statusbar":
        this.mountStatusbarEntry();
        break;
      case "header":
        this.mountHeaderEntry();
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
    if (this.resizeHandler) {
      window.removeEventListener("resize", this.resizeHandler);
      this.resizeHandler = null;
    }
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
    this.onLayerPointerDown = (e) => this.startEntryDrag(e);
    this.onDragMove = (e) => this.moveEntryDrag(e);
    this.onDragUp = () => this.endEntryDrag();
    this.dragEntry = null;
    this.dragList = null;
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
    layer.addEventListener("pointerdown", this.onLayerPointerDown);
    document.addEventListener("keydown", this.onLayerKey, true);
    this.hydrateIcons(layer);
  }
  destroyLayer() {
    this.cancelEntryDrag();
    if (!this.layer) return;
    this.layer.removeEventListener("click", this.onLayerClick);
    this.layer.removeEventListener("input", this.onLayerInput);
    this.layer.removeEventListener("change", this.onLayerChange);
    this.layer.removeEventListener("pointerdown", this.onLayerPointerDown);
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
  /* ---------------- 入口排序 ---------------- */
  /** 按住设置页入口行的抓手拖动：只改 DOM 顺序，松手才落盘，列表不重画、滚动位置不动 */
  startEntryDrag(e) {
    if (e.button !== 0) return;
    const grip = e.target.closest(".bzhm-set-grip");
    if (!grip) return;
    const row = grip.closest(".bzhm-set-entry");
    const list = row == null ? void 0 : row.parentElement;
    if (!row || !list) return;
    e.preventDefault();
    this.cancelEntryDrag();
    this.dragEntry = row;
    this.dragList = list;
    row.classList.add("bzhm-set-entry--drag");
    document.addEventListener("pointermove", this.onDragMove);
    document.addEventListener("pointerup", this.onDragUp);
    document.addEventListener("pointercancel", this.onDragUp);
  }
  moveEntryDrag(e) {
    var _a;
    const row = this.dragEntry;
    const list = this.dragList;
    if (!row || !list) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const over = (_a = hit == null ? void 0 : hit.closest(".bzhm-set-entry")) != null ? _a : null;
    if (over && over !== row && over.parentElement === list) {
      const rect = over.getBoundingClientRect();
      list.insertBefore(row, e.clientY < rect.top + rect.height / 2 ? over : over.nextSibling);
    }
    const box = list.getBoundingClientRect();
    if (e.clientY < box.top + 28) list.scrollTop -= 12;
    else if (e.clientY > box.bottom - 28) list.scrollTop += 12;
  }
  endEntryDrag() {
    const row = this.dragEntry;
    const list = this.dragList;
    if (row && list) {
      const ids = Array.from(list.querySelectorAll(".bzhm-set-entry")).map((el) => el.dataset.entryId || "").filter(Boolean);
      this.plugin.setEntryOrder(ids);
    }
    this.cancelEntryDrag();
  }
  cancelEntryDrag() {
    var _a;
    document.removeEventListener("pointermove", this.onDragMove);
    document.removeEventListener("pointerup", this.onDragUp);
    document.removeEventListener("pointercancel", this.onDragUp);
    (_a = this.dragEntry) == null ? void 0 : _a.classList.remove("bzhm-set-entry--drag");
    this.dragEntry = null;
    this.dragList = null;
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
          <div class="bzhm-set-nav-foot">bz home · ${escapeHtml2(this.plugin.manifest.version)}</div>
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
      <div class="bzhm-set-group"><h5>脚本</h5>
        ${this.setRowHTML("执行脚本前确认", "关掉后，点击脚本入口会直接执行，不再弹确认窗。只建议在自己完全信任的库里关。", this.switchHTML("script-confirm", this.plugin.getData().confirmScripts !== false))}
      </div>
      <p class="bzhm-set-note">拖动浮窗中间的分割线也能改比例；双击复位。设置只保存在本机。</p>`;
  }
  entriesPaneHTML() {
    const all = this.plugin.registry.all();
    const rows = all.map((e) => {
      var _a, _b;
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const sub = e.desc || ((_a = targetOf(e)) == null ? void 0 : _a.path) || ((_b = targetOf(e)) == null ? void 0 : _b.command) || e.id;
      return `<div class="bzhm-set-entry" data-entry-id="${escapeHtml2(e.id)}">
        <span class="bzhm-set-grip" title="拖动排序">${iconHtml("grip", 12)}</span>
        <span class="bzhm-set-ic" style="color:${escapeHtml2(e.color || "#6E56CF")};background:color-mix(in srgb, ${escapeHtml2(e.color || "#6E56CF")} 11%, transparent)">${entryGlyphHtml(e, 13)}</span>
        <div class="bzhm-set-main"><b>${escapeHtml2(e.name)}</b><span>${escapeHtml2(sub)}</span></div>
        ${this.switchHTML(`entry:${e.id}`, !hidden)}
      </div>`;
    }).join("");
    return `<div class="bzhm-set-pane-head"><h4>入口</h4><p>拖动排序；关掉的入口不删数据。</p></div>
      <div class="bzhm-set-entries">${rows || '<p class="bzhm-set-note">还没有入口。</p>'}</div>
      <button type="button" class="bzhm-set-addbtn" data-add-open>${iconHtml("plus", 13)}添加入口</button>
      <p class="bzhm-set-note">入口只存指针，不搬内容；关掉后数据仍在原处。</p>`;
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
        ${this.setRowHTML("数据源", "本机行为流 · smartcat-behavior.json", '<span class="bzhm-set-pill">只读</span>')}
      </div>
      <p class="bzhm-set-note">优先读 bz 的小橘行为流（smartcat-behavior.json），缺失或损坏时回退本机「打开记录」；不抓正文、不抓卡片内容，也不补假数据。</p>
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
    const items = this.plugin.timelineRecords();
    const actions = items.map((it) => ({
      name: it.name,
      title: it.title,
      sub: it.sub,
      at: it.at || 0,
      time: it.at ? new Date(it.at).toISOString() : `${it.day || ""} ${it.time}`.trim()
    }));
    const payload = {
      app: "bz home",
      version: this.plugin.manifest.version,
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
      body: "会清掉本机打开记录，并把此刻之前的 bz 行为流从本面板隐藏；入口、行为流原文件都不受影响。",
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

// src/behavior.ts
var DOMAINS = {
  cinema: { name: "影院", color: "#e6951d", sub: "" },
  clipping: { name: "剪藏本", color: "#2f9e5f", sub: "" },
  memo: { name: "备忘录", color: "#e8590c", sub: "" },
  knowledge: { name: "知识盒", color: "#c2559d", sub: "" },
  favorites: { name: "收藏本", color: "#f0b429", sub: "" },
  review: { name: "复习", color: "#6E56CF", sub: "" },
  diary: { name: "日记本", color: "#e67341", sub: "" },
  pomodoro: { name: "番茄钟", color: "#e5534b", sub: "" },
  belongings: { name: "归物本", color: "#45a35c", sub: "" },
  bookshelf: { name: "书库", color: "#3d7bd6", sub: "" }
};
var SOURCE_DOMAIN = {
  movie: "cinema",
  news: "clipping",
  memo: "memo",
  knowledge: "knowledge",
  literature: "knowledge",
  "bili-downloader": "knowledge",
  favorites: "favorites",
  review: "review",
  diary: "diary",
  pomodoro: "pomodoro",
  belongings: "belongings",
  library: "bookshelf"
};
var pad22 = (n) => String(n).padStart(2, "0");
function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad22(d.getMonth() + 1)}-${pad22(d.getDate())}`;
}
function normalizeItem(raw) {
  var _a, _b, _c;
  if (!raw || typeof raw !== "object") return null;
  const it = raw;
  const source = typeof it.source === "string" ? it.source : "";
  const type = typeof it.type === "string" ? it.type : "";
  if (!source || !type) return null;
  const ts = Date.parse(String((_a = it.timestamp) != null ? _a : ""));
  if (!Number.isFinite(ts)) return null;
  const meta = (_b = it.metadata) != null ? _b : {};
  let name = typeof meta.name === "string" ? meta.name.trim() : "";
  if (!name) {
    const desc = String((_c = it.description) != null ? _c : "");
    name = desc.replace(/^[a-z-]+:[a-z-]+\s*/i, "").trim();
  }
  const rating = typeof meta.rating === "number" && Number.isFinite(meta.rating) ? meta.rating : null;
  return { source, type, name, rating, ts };
}
var wrap = (name, open, close) => name ? `${open}${name}${close}` : "";
function mapEvent(item) {
  const key = `${item.source}:${item.type}`;
  if (key === "review:started") return { text: "开始复习" };
  const name = item.name.trim();
  if (!name) return null;
  switch (key) {
    case "movie:want":
      return { text: `${wrap(name, "《", "》")}加入片单` };
    case "movie:watching":
      return { text: `开始看${wrap(name, "《", "》")}` };
    case "movie:watched":
      return { text: `标记${wrap(name, "《", "》")}已看` };
    case "movie:rated":
      return { text: `评价${wrap(name, "《", "》")}${item.rating !== null ? ` ★${item.rating}` : ""}` };
    case "news:saved":
      return { text: `收藏文章${wrap(name, "『", "』")}` };
    case "news:skipped":
      return { text: `已跳过${wrap(name, "『", "』")}` };
    case "memo:added":
      return { text: `新增备忘录『${name}』` };
    case "memo:completed":
      return { text: `完成『${name}』` };
    case "knowledge:term-generated":
    case "literature:term-generated":
      return { text: `生成术语${wrap(name, "『", "』")}` };
    case "knowledge:passage-generated":
      return { text: `整理段落${wrap(name, "『", "』")}` };
    case "knowledge:image-generated":
      return { text: `读图${wrap(name, "『", "』")}` };
    case "knowledge:converted":
    case "literature:converted":
      return { text: `转化${wrap(name, "『", "』")}` };
    case "favorites:added":
      return { text: `收藏站点${wrap(name, "『", "』")}` };
    case "bili-downloader:added":
      return { text: `添加下载${wrap(name, "『", "』")}` };
    case "bili-downloader:converted":
      return { text: `下载完成${wrap(name, "『", "』")}` };
    default:
      return null;
  }
}
function normalizeDir(value) {
  return String(value || "").trim().replace(/\\/g, "/").replace(/\/+$/, "").replace(/\.json$/i, "").replace(/\/[^/]+\.json$/i, "");
}
function behaviorCandidates(app) {
  var _a, _b, _c, _d, _e, _f, _g;
  const anyApp = app;
  const config = String(((_a = anyApp.vault) == null ? void 0 : _a.configDir) || ".obsidian");
  const bz = (_c = (_b = anyApp.plugins) == null ? void 0 : _b.plugins) == null ? void 0 : _c["bz"];
  const manifest = (_e = (_d = anyApp.plugins) == null ? void 0 : _d.manifests) == null ? void 0 : _e["bz"];
  const out = [];
  const push = (dir) => {
    const d = normalizeDir(dir);
    if (d) out.push(`${d}/smartcat-behavior.json`);
  };
  if ((_f = bz == null ? void 0 : bz.settings) == null ? void 0 : _f.storagePath) push(String(bz.settings.storagePath));
  const rel = String(((_g = bz == null ? void 0 : bz.manifest) == null ? void 0 : _g.dir) || (manifest == null ? void 0 : manifest.dir) || "").replace(/^\/+|\/+$/g, "");
  const pluginDir = rel ? `${config}/plugins/${rel}` : `${config}/plugins/bz`;
  push(`${pluginDir}/storage`);
  push(`${pluginDir}/CONFIG/STORAGE`);
  push("CONFIG/STORAGE");
  return [...new Set(out)];
}
async function readBehaviorTimeline(app, days, limit = 18, after = 0) {
  var _a, _b;
  const anyApp = app;
  const adapter = (_a = anyApp.vault) == null ? void 0 : _a.adapter;
  if (!(adapter == null ? void 0 : adapter.read)) return [];
  let raw = null;
  for (const path of behaviorCandidates(app)) {
    try {
      if (await adapter.exists(path)) {
        raw = await adapter.read(path);
        break;
      }
    } catch (e) {
    }
  }
  if (!raw) return [];
  let items;
  try {
    items = (_b = JSON.parse(raw)) == null ? void 0 : _b.items;
  } catch (e) {
    return [];
  }
  if (!Array.isArray(items)) return [];
  const cutoff = Date.now() - Math.max(1, days) * 864e5;
  const today = /* @__PURE__ */ new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const collected = [];
  for (const rawItem of items) {
    const item = normalizeItem(rawItem);
    if (!item || item.ts < cutoff || item.ts <= after) continue;
    const ev = mapEvent(item);
    if (!ev) continue;
    const domainId = SOURCE_DOMAIN[item.source] || item.source;
    const meta = DOMAINS[domainId] || { name: domainId, color: "#8a8f99", sub: "" };
    const d = new Date(item.ts);
    collected.push({
      ts: item.ts,
      item: {
        day: dayKey(item.ts) === dayKey(todayStart) ? "今天" : item.ts >= todayStart - 864e5 && item.ts < todayStart ? "昨天" : `${d.getMonth() + 1}月${d.getDate()}日`,
        time: `${pad22(d.getHours())}:${pad22(d.getMinutes())}`,
        name: meta.name,
        title: ev.text,
        sub: meta.sub,
        color: meta.color,
        at: item.ts
      }
    });
  }
  return collected.sort((a, b) => b.ts - a.ts).slice(0, limit).map((x) => x.item);
}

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
    /** bz 行为流映射出的时间线；为空时回退本机打开记录 */
    this.behaviorTimeline = [];
    this.behaviorReading = false;
    this.behaviorReadAt = 0;
    this.behaviorRefreshTimer = null;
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
      void this.refreshBehavior(true);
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
    const list = this.registry.list().filter((e) => !hidden.has(e.id));
    const order = this.data.entryOrder || [];
    if (!order.length) return list;
    const rank = new Map(order.map((id, i) => [id, i]));
    return list.sort((a, b) => {
      var _a, _b;
      return ((_a = rank.get(a.id)) != null ? _a : Number.MAX_SAFE_INTEGER) - ((_b = rank.get(b.id)) != null ? _b : Number.MAX_SAFE_INTEGER);
    });
  }
  /** 设置页「入口」拖动排序后写回；全局生效，所有副本的入口列同步重画 */
  setEntryOrder(ids) {
    const next = [...new Set(ids.filter((id) => typeof id === "string" && id))];
    const prev = this.data.entryOrder || [];
    if (next.length === prev.length && next.every((id, i) => id === prev[i])) return;
    this.data.entryOrder = next;
    this.renderAll();
    this.scheduleSave();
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
    this.renderAll();
    this.scheduleSave();
  }
  isCopyEntryHidden(copyId, entryId) {
    return (this.getCopyData(copyId).hidden || []).includes(entryId);
  }
  resetCopyEntries(copyId) {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.hidden = [];
    this.renderAll();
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
      timelineLevel: () => this.recordTimeline && this.behaviorTimeline.length ? "L2 · 动作级" : "L1 · 打开记录",
      timelineHot: () => this.hotCount(copy.id),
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
    for (const rt of this.copies.values()) {
      rt.panel.render();
      rt.host.refreshChrome();
    }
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
    if (this.behaviorRefreshTimer) window.clearTimeout(this.behaviorRefreshTimer);
    this.behaviorRefreshTimer = window.setTimeout(() => {
      this.behaviorRefreshTimer = null;
      void this.refreshBehavior(true);
    }, 1500);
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
  /** 时间线：优先 bz 行为流的动作级记录（L2），没有就回退本机打开记录（L1），正文不搬 */
  timelineFor(copyId) {
    if (!this.recordTimeline) return [];
    if (this.behaviorTimeline.length) return this.behaviorTimeline;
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
        color: entry.color || (target ? TARGET_COLOR[target.kind] : void 0),
        at: r.at
      });
      if (out.length >= 18) break;
    }
    return out;
  }
  /** 设置页导出用：当前实际显示的时间线（有行为流就是 L2） */
  timelineRecords() {
    return this.timelineFor(this.activeId);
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
  /** 只读 bz 的小橘行为流（CONFIG/STORAGE/smartcat-behavior.json）；变了才重画面板 */
  async refreshBehavior(force = false) {
    if (this.behaviorReading) return;
    if (!force && Date.now() - this.behaviorReadAt < 4e3) return;
    this.behaviorReading = true;
    this.behaviorReadAt = Date.now();
    try {
      const next = await readBehaviorTimeline(this.app, this.timelineDays, 18, this.data.behaviorClearedAt || 0);
      const sig = (list) => list.map((x) => `${x.time}|${x.name}|${x.title}`).join("\n");
      if (sig(next) === sig(this.behaviorTimeline)) return;
      this.behaviorTimeline = next;
      this.renderAll();
    } catch (e) {
    } finally {
      this.behaviorReading = false;
    }
  }
  resetSplit(copyId) {
    var _a;
    (_a = this.copies.get(copyId)) == null ? void 0 : _a.panel.resetSplit();
  }
  /** 灵动岛等缩略宿主用：今天有动静的入口数 */
  hotCount(copyId) {
    if (!this.recordTimeline) return 0;
    if (this.behaviorTimeline.length) {
      return new Set(this.behaviorTimeline.filter((x) => x.day === "今天").map((x) => x.name)).size;
    }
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
    this.renderAll();
    if (value) void this.refreshBehavior(true);
  }
  /** 时间线保留范围（天） */
  get timelineDays() {
    const value = this.data.timelineDays;
    return value === 7 || value === 90 ? value : 30;
  }
  setTimelineDays(value) {
    this.data.timelineDays = value;
    this.scheduleSave();
    void this.refreshBehavior(true);
  }
  clearTimeline() {
    this.data.recent = [];
    this.data.behaviorClearedAt = Date.now();
    this.behaviorTimeline = [];
    this.scheduleSave();
    this.renderAll();
    void this.refreshBehavior(true);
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
    data.entryOrder = Array.isArray(data.entryOrder) ? [...new Set(data.entryOrder.filter((id) => typeof id === "string" && id))] : [];
    data.behaviorClearedAt = typeof data.behaviorClearedAt === "number" && Number.isFinite(data.behaviorClearedAt) ? data.behaviorClearedAt : 0;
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvbWFpbi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9rbm93bi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9yZWdpc3RyeS50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9wYW5lbC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9ob3N0L2hvc3QudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvaG9zdC92aWV3LnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL3BhcGVyLW92ZXJsYXlzLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvbXBhbmlvbnMudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvY29uZmlybS1tb2RhbC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy90YXJnZXRzLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2JlaGF2aW9yLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2luc3RhbGwtbW9kYWwudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvcHktZW50cmllcy1tb2RhbC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBieiBob21lIOKAlCDpgJrnlKjlhaXlj6MgKyDlj6/lgZzpnaDlpJblo7PjgIJcbiAqXG4gKiDmnKzouqvkuI3muLLmn5Pku7vkvZXln5/nmoTlhoXlrrnvvJrlhaXlj6PmnaXoh6rjgIzlhoXnva7nmoTkuInkuKrphY3lpZfmj5Lku7bjgI0rXG4gKiDjgIzoh6rliqjlj5HnjrDlhbbku5bmj5Lku7bnmoQgKi1vcGVuIOWRveS7pOOAjSvjgIzmiYvliqjmt7vliqDnmoTnrJTorrAv5paH5Lu2L+mTvuaOpS/ohJrmnKzjgI0rXG4gKiDjgIzlhbbku5bmj5Lku7bpgJrov4cgd2luZG93LmJ6SG9tZS5yZWdpc3RlciDkuLvliqjms6jlhozjgI3jgIJcbiAqXG4gKiDmr4/kuKrjgIzlia/mnKzjgI3mmK/kuIDlpZfni6znq4vnmoQgUGFuZWwgKyBIb3N0TWFuYWdlciArIHZpZXcgdHlwZe+8mlxuICog5aSa5Lu96Z2i5p2/5Y+v5Lul5ZCM5pe25YGc5Zyo5rWu56qXIC8g5L6n5qCPIC8g5qCH562+6aG1IC8g5bqV5qCPIC8g54G15Yqo5bKb4oCm4oCm77yMXG4gKiDmr4/ku73lia/mnKzlkIToh6rpmpDol4/kuI3lkIznmoTlhaXlj6PjgIJcbiAqL1xuaW1wb3J0IHsgTm90aWNlLCBQbHVnaW4sIFRGaWxlIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHtcbiAgQlJJREdFX0tFWSxcbiAgRW50cnlSZWdpc3RyeSxcbiAgdHlwZSBCekhvbWVCcmlkZ2UsXG4gIHR5cGUgQnpIb21lRW50cnksXG4gIHR5cGUgRW50cnlUYXJnZXQsXG4gIHR5cGUgRW50cnlUYXJnZXRLaW5kLFxufSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7IFBhbmVsLCB0eXBlIFBhbmVsUmVjZW50LCB0eXBlIFBhbmVsVGltZWxpbmVJdGVtLCB0eXBlIFF1aWNrS2luZCB9IGZyb20gJy4vcGFuZWwnO1xuaW1wb3J0IHsgSG9zdE1hbmFnZXIsIHR5cGUgSG9zdEtpbmQgfSBmcm9tICcuL2hvc3QvaG9zdCc7XG5pbXBvcnQgeyBIb21lVmlldywgaG9tZVZpZXdUeXBlIH0gZnJvbSAnLi9ob3N0L3ZpZXcnO1xuaW1wb3J0IHsgUGFwZXJPdmVybGF5IH0gZnJvbSAnLi9wYXBlci1vdmVybGF5cyc7XG5pbXBvcnQgeyByZWFkQmVoYXZpb3JUaW1lbGluZSB9IGZyb20gJy4vYmVoYXZpb3InO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OUyxcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25CYWRnZSxcbiAgY29tcGFuaW9uT2YsXG4gIGVuYWJsZUNvbXBhbmlvbixcbiAgaXNDb21wYW5pb25IZWFsdGh5LFxuICByZWFkQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3BlYyxcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcbmltcG9ydCB7IENvbXBhbmlvbkluc3RhbGxNb2RhbCB9IGZyb20gJy4vaW5zdGFsbC1tb2RhbCc7XG5pbXBvcnQgeyBDT01QQU5JT05fT1JERVIgfSBmcm9tICcuL2tub3duJztcbmltcG9ydCB7XG4gIFRBUkdFVF9DT0xPUixcbiAgVEFSR0VUX0lDT04sXG4gIGJhZGdlT2ZUYXJnZXQsXG4gIGlzU2FmZUV4dGVybmFsVXJsLFxuICB0YXJnZXRPZixcbn0gZnJvbSAnLi90YXJnZXRzJztcbmltcG9ydCB7IEZpbGVTdWdnZXN0TW9kYWwgfSBmcm9tICcuL2FkZC1lbnRyeS1tb2RhbCc7XG5pbXBvcnQgeyBDb25maXJtTW9kYWwgfSBmcm9tICcuL2NvbmZpcm0tbW9kYWwnO1xuaW1wb3J0IHsgQ29weUVudHJpZXNNb2RhbCB9IGZyb20gJy4vY29weS1lbnRyaWVzLW1vZGFsJztcblxuZXhwb3J0IGludGVyZmFjZSBDb3B5RGF0YSB7XG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAga2luZD86IHN0cmluZztcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xuICBmbG9hdFNpemU/OiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsO1xuICAvKiog6L+Z5Lu95Ymv5pys5LiN5pi+56S655qE5YWl5Y+jIGlkICovXG4gIGhpZGRlbj86IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFN0b3JlZEVudHJ5IHtcbiAgaWQ6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICBpY29uPzogc3RyaW5nO1xuICBjb2xvcj86IHN0cmluZztcbiAgZGVzYz86IHN0cmluZztcbiAgdGFyZ2V0OiBFbnRyeVRhcmdldDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQbHVnaW5EYXRhIHtcbiAgY29waWVzPzogQ29weURhdGFbXTtcbiAgYWN0aXZlPzogc3RyaW5nO1xuICBjdXN0b20/OiBTdG9yZWRFbnRyeVtdO1xuICBjb25maXJtU2NyaXB0cz86IGJvb2xlYW47XG4gIC8qKiDpu5jorqTlvaLmgIHvvJrmta7nqpcgLyDlupXmoI8gLyDkuIrmrKHvvJvlj6rlvbHlk43kuYvlkI7miZPlvIDnmoTpnaLmnb8gKi9cbiAgZGVmYXVsdEZvcm0/OiAnZmxvYXQnIHwgJ2JvdHRvbScgfCAnbGFzdCc7XG4gIC8qKiDnvKnnlaXlvaLmgIHmmK/lkKbmgqzlgZznn63mmoLlsZXlvIAgKi9cbiAgaG92ZXJFeHBhbmQ/OiBib29sZWFuO1xuICAvKiog6YeN5ZCv5ZCO5piv5ZCm5Zue5Yiw5LiK5qyh55qE6JC954K55LiO5bC65a+4ICovXG4gIHJlc3RvcmVGbG9hdD86IGJvb2xlYW47XG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c5Yiw5pe26Ze057q/ICovXG4gIHJlY29yZFRpbWVsaW5lPzogYm9vbGVhbjtcbiAgLyoqIOaXtumXtOe6v+S/neeVmeiMg+WbtO+8iOWkqe+8iSAqL1xuICB0aW1lbGluZURheXM/OiA3IHwgMzAgfCA5MDtcbiAgLyoqIOacgOi/keaJk+W8gOi/h+eahOWFpeWPo++8mui3qOWJr+acrOOAgeaMieaXtumXtOWAkuW6j++8jOacgOWkmueVmSAxNiDmnaEgKi9cbiAgcmVjZW50PzogQXJyYXk8eyBpZDogc3RyaW5nOyBhdDogbnVtYmVyIH0+O1xuICAvKiog55So5oi35Zyo6K6+572u6aG15ouW6L+H5LmL5ZCO55qE5YWo5bGA6Z2i5p2/5YWl5Y+j6aG65bqP77yIaWQg5YiX6KGo77yb5pyq5YiX5Yiw55qE5oyJ5Y6fIG9yZGVyIOaOkuWcqOWQjumdou+8iSAqL1xuICBlbnRyeU9yZGVyPzogc3RyaW5nW107XG4gIC8qKiDnlKjmiLfngrnjgIzmuIXnqbrorrDlvZXjgI3nmoTml7bpl7TvvJrml6nkuo7lroPnmoTooYzkuLrmtYHkuI3lho3mmL7npLrvvIzkuYvlkI7nmoTmlrDliqjkvZznhafluLjlh7rnjrAgKi9cbiAgYmVoYXZpb3JDbGVhcmVkQXQ/OiBudW1iZXI7XG4gIC8qKiDml6fniYjljZXpnaLmnb/lrZfmrrXvvIzku4XnlKjkuo7ov4Hnp7sgKi9cbiAga2luZD86IHN0cmluZztcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xuICBmbG9hdFNpemU/OiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsO1xuICBoaWRkZW4/OiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb3B5UnVudGltZSB7XG4gIGRhdGE6IENvcHlEYXRhO1xuICBwYW5lbDogUGFuZWw7XG4gIGhvc3Q6IEhvc3RNYW5hZ2VyO1xuICBwYXBlcjogUGFwZXJPdmVybGF5O1xufVxuXG4vKiog5YaF572u5o+S5Lu25YWl5Y+j562J55qE5ZG95Luk5rOo5YaM5LiK6ZmQ77ya5Yia5ZCv55So5pe2IGNvbW1hbmRzIOihqOimgeetiSBvbmxvYWQg6LeR5a6MICovXG5jb25zdCBDT01NQU5EX1dBSVRfTVMgPSAxMjAwMDtcbi8qKiDmiYvliqjlhaXlj6PmjpLlnKjlhoXnva7ln5/kuYvlkI7jgIHoh6rliqjlj5HnjrDlkb3ku6TkuYvliY0gKi9cbmNvbnN0IENVU1RPTV9PUkRFUiA9IDQwMDtcbi8qKiDov5nkupvkuabmlofku7bkuI3otbAgT2JzaWRpYW4g55qE6buY6K6k5omT5byA5pa55byP77yM5Lqk57uZIGJ6IFJlYWRlciAqL1xuY29uc3QgUkVBREVSX0VYVEVOU0lPTlMgPSBuZXcgU2V0KFsnZXB1YicsICdtb2JpJywgJ2F6dzMnLCAnZmIyJywgJ2NieiddKTtcblxuLyoqXG4gKiBieiBSZWFkZXIg5Zyo6L+Q6KGM5pyf5oyC5Ye65p2l55qE5pyA5bCP5o6l5Y+j44CCXG4gKlxuICogYHJlYWRlckFwaWAg5Y+q5om/6K+65aSN5Lmg55u45YWz6IO95Yqb77yM5rKh5pyJ5byA5Lmm77yb6L+Z6YeM55So5o+S5Lu25a6e5L6L5LiK55qEXG4gKiBgcmVwby5ieVBhdGhgIOS4jiBwdWJsaWMg55qEIGBvcGVuQm9va2DjgIJgYWRkUGF0aHNUb1NoZWxmYCDmmK/lhoXpg6jmlrnms5XvvIxcbiAqIOS7heeUqOS6juaKiuWImuaLlui/m+W6k+OAgei/mOayoei/m+S5puaetueahOaWsOS5pueZu+iusOS4gOasoe+8jOaLv+S4jeWIsOWwseaMieacquaUtuW9leWkhOeQhuOAglxuICovXG5pbnRlcmZhY2UgQnpSZWFkZXJQbHVnaW5MaWtlIHtcbiAgcmVwbz86IHsgYnlQYXRoPzogKHBhdGg6IHN0cmluZykgPT4gdW5rbm93biB9O1xuICBvcGVuQm9vaz86IChib29rOiB1bmtub3duKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbiAgYWRkUGF0aHNUb1NoZWxmPzogKHBhdGhzOiBzdHJpbmdbXSkgPT4gUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQnpIb21lUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgcmVnaXN0cnkgPSBuZXcgRW50cnlSZWdpc3RyeSgpO1xuICBjb3BpZXMgPSBuZXcgTWFwPHN0cmluZywgQ29weVJ1bnRpbWU+KCk7XG4gIGFjdGl2ZUlkID0gJ21haW4nO1xuICBwcml2YXRlIGRhdGE6IFBsdWdpbkRhdGEgPSB7fTtcbiAgcHJpdmF0ZSBjb21wYW5pb25TdGF0ZXMgPSBuZXcgTWFwPHN0cmluZywgQ29tcGFuaW9uU3RhdGU+KCk7XG4gIHByaXZhdGUgY29tcGFuaW9uUmVmcmVzaEF0ID0gMDtcbiAgcHJpdmF0ZSBzYXZlVGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcmlwdENvbmZpcm1lZCA9IGZhbHNlO1xuICAvKiogYnog6KGM5Li65rWB5pig5bCE5Ye655qE5pe26Ze057q/77yb5Li656m65pe25Zue6YCA5pys5py65omT5byA6K6w5b2VICovXG4gIHByaXZhdGUgYmVoYXZpb3JUaW1lbGluZTogUGFuZWxUaW1lbGluZUl0ZW1bXSA9IFtdO1xuICBwcml2YXRlIGJlaGF2aW9yUmVhZGluZyA9IGZhbHNlO1xuICBwcml2YXRlIGJlaGF2aW9yUmVhZEF0ID0gMDtcbiAgcHJpdmF0ZSBiZWhhdmlvclJlZnJlc2hUaW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHRoaXMubm9ybWFsaXplRGF0YShcbiAgICAgICgoYXdhaXQgdGhpcy5sb2FkRGF0YSgpLmNhdGNoKCgpID0+IG51bGwpKSBhcyBQbHVnaW5EYXRhIHwgbnVsbCkgPz8ge30sXG4gICAgKTtcblxuICAgIC8vIOS4iuS4gOasoeWQr+eUqC/ng63ph43ovb3lj6/og73nlZnkuIvmsqHmlLblm57nmoTmta7lsYLvvIjmj5Lku7booqvnpoHnlKjml7bop4blm77ov5jlnKjjgIFkaXNwb3NlIOayoei9ruWIsO+8ie+8mlxuICAgIC8vIOWFiOaKiuiHquW3seWutueahOaui+eVmSBET00g5pS25bmy5YeA77yM5ZCm5YiZ5Lya5Ye6546w5Lik5Lu96Z2i5p2/5Y+g5Zyo5LiA6LW3XG4gICAgdGhpcy5zY3J1YlN0YWxlRG9tKCk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyQ29tcGFuaW9ucygpO1xuICAgIHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICB0aGlzLmxvYWRDdXN0b21FbnRyaWVzKCk7XG5cbiAgICBmb3IgKGNvbnN0IGNvcHkgb2YgdGhpcy5kYXRhLmNvcGllcyB8fCBbXSkgdGhpcy5jcmVhdGVSdW50aW1lKGNvcHkpO1xuICAgIHRoaXMuYWN0aXZlSWQgPSB0aGlzLmRhdGEuYWN0aXZlICYmIHRoaXMuY29waWVzLmhhcyh0aGlzLmRhdGEuYWN0aXZlKVxuICAgICAgPyB0aGlzLmRhdGEuYWN0aXZlXG4gICAgICA6ICh0aGlzLmNvcGllcy5rZXlzKCkubmV4dCgpLnZhbHVlIHx8ICdtYWluJyk7XG5cbiAgICAvLyDluIPlsYDlsLHnu6rlkI7lho3miavkuIDmrKHvvJrliKvnmoTmj5Lku7blj6/og73mr5TmnKzmj5Lku7bmmZogb25sb2Fk77yM6YKj5pe25ZG95Luk6KGo6L+Y5rKh6ZO65ruhXG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4ge1xuICAgICAgdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xuICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQmVoYXZpb3IodHJ1ZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyQ29tbWFuZHMoKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAoKSA9PiB7XG4gICAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpO1xuICAgIH0pKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdmaWxlLW1lbnUnLCAobWVudSwgZmlsZSkgPT4ge1xuICAgICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xuICAgICAgbWVudS5hZGRJdGVtKChpdGVtKSA9PiBpdGVtXG4gICAgICAgIC5zZXRUaXRsZSgn5re75Yqg5YiwIGJ6IGhvbWUnKVxuICAgICAgICAuc2V0SWNvbignbGF5b3V0LWdyaWQnKVxuICAgICAgICAub25DbGljaygoKSA9PiB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlbkFkZEZvclBhdGgoZmlsZS5wYXRoKSkpO1xuICAgIH0pKTtcblxuICAgIHRoaXMuaW5zdGFsbEJyaWRnZSgpO1xuXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgYXdhaXQgcnQuaG9zdC5yZXN0b3JlKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICAvKiog5riF5o6J5LiK5LiA6L2u5o+S5Lu25a6e5L6L55WZ5ZyoIERPTSDph4znmoTlpJblo7PvvIjmta7lsYLjgIHnvKnnlaXop6blj5HnianjgIHokL3ngrnlsYLjgIHkuLTml7bnsbvvvIkgKi9cbiAgcHJpdmF0ZSBzY3J1YlN0YWxlRG9tKCk6IHZvaWQge1xuICAgIGNvbnN0IGp1bmsgPSBbXG4gICAgICAnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInLCAnLmJ6LWhvbWUtcG9wLWxheWVyJywgJy5iei1ob21lLWJvdHRvbScsICcuYnotaG9tZS1pc2xhbmQnLFxuICAgICAgJy5iei1ob21lLWVkZ2UnLCAnLmJ6LWhvbWUtc3RhdHVzYmFyJywgJy5iei1ob21lLXJpYmJvbicsICcuYnotaG9tZS1oZWFkZXItYWN0aW9uJyxcbiAgICAgICcuYnotaG9tZS1kcm9wLXpvbmUnLCAnLmJ6LWhvbWUtZHJvcC1oaW50JywgJy5iei1ob21lLWRyb3Atd2FzaCcsICcuYnotaG9tZS1tb3Rpb24tZ2hvc3QnLFxuICAgICAgJy5iei1ob21lLWhvc3QnLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBzZWwgb2YganVuaykgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChzZWwpLmZvckVhY2goKGVsKSA9PiBlbC5yZW1vdmUoKSk7XG4gICAgY29uc3QgY2xhc3NlcyA9IFsnYnotaG9tZS1zcG90JywgJ2J6LWhvbWUtdGFiLWdsb3cnLCAnYnotaG9tZS12aWV3LWNvbnRlbnQtLXRhYicsXG4gICAgICAnYnotaG9tZS12aWV3LWNvbnRlbnQtLXNpZGUnLCAnYnotaG9tZS1ob3N0LS1kcmFnLWdob3N0JywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmcnLFxuICAgICAgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tYm90dG9tJywgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0taXNsYW5kJyxcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLWVkZ2UtbGVmdCcsICdiei1ob21lLXRyaWdnZXItZW50ZXItLWVkZ2UtcmlnaHQnLFxuICAgICAgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tcmliYm9uJywgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tc3RhdHVzYmFyJyxcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLWhlYWRlciddO1xuICAgIGZvciAoY29uc3QgY2xzIG9mIGNsYXNzZXMpIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoYC4ke2Nsc31gKS5mb3JFYWNoKChlbCkgPT4gZWwuY2xhc3NMaXN0LnJlbW92ZShjbHMpKTtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcud29ya3NwYWNlLWxlYWYtY29udGVudFtkYXRhLXR5cGVePVwiYnotaG9tZS12aWV3XCJdJykuZm9yRWFjaCgoZWwpID0+IGVsLnJlbW92ZUF0dHJpYnV0ZSgnZGF0YS10eXBlJykpO1xuICB9XG5cbiAgb251bmxvYWQoKTogdm9pZCB7XG4gICAgaWYgKCh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV0pIHtcbiAgICAgIGRlbGV0ZSAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5ob3N0LmRpc3Bvc2UoKTtcbiAgICB0aGlzLmZsdXNoRGF0YSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlia/mnKwgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHZpZXdUeXBlT2YoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiBob21lVmlld1R5cGUoY29weUlkKTtcbiAgfVxuXG4gIGdldENvcHlEYXRhKGNvcHlJZDogc3RyaW5nKTogQ29weURhdGEge1xuICAgIHJldHVybiB0aGlzLmNvcGllcy5nZXQoY29weUlkKT8uZGF0YVxuICAgICAgPz8gKHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pLmZpbmQoKGMpID0+IGMuaWQgPT09IGNvcHlJZClcbiAgICAgID8/IHsgaWQ6IGNvcHlJZCwgbmFtZTogJ+S4u+mdouadvycgfTtcbiAgfVxuXG4gIGNvcHlOYW1lKGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLm5hbWU7XG4gIH1cblxuICBhY3RpdmVSdW50aW1lKCk6IENvcHlSdW50aW1lIHwgbnVsbCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQodGhpcy5hY3RpdmVJZCk7XG4gICAgaWYgKHJ0KSByZXR1cm4gcnQ7XG4gICAgY29uc3QgZmlyc3QgPSB0aGlzLmNvcGllcy52YWx1ZXMoKS5uZXh0KCk7XG4gICAgcmV0dXJuIGZpcnN0LmRvbmUgPyBudWxsIDogZmlyc3QudmFsdWU7XG4gIH1cblxuICBzZXRBY3RpdmVDb3B5KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmNvcGllcy5oYXMoY29weUlkKSB8fCB0aGlzLmFjdGl2ZUlkID09PSBjb3B5SWQpIHJldHVybjtcbiAgICB0aGlzLmFjdGl2ZUlkID0gY29weUlkO1xuICAgIHRoaXMuZGF0YS5hY3RpdmUgPSBjb3B5SWQ7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIC8qKiDov5nku73lia/mnKzlrp7pmYXmmL7npLrnmoTlhaXlj6PvvJrlhajlsYDms6jlhozooajlh4/ljrvmnKzlia/mnKzpmpDol4/nmoQgaWQgKi9cbiAgZW50cmllc0Zvcihjb3B5SWQ6IHN0cmluZyk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIGNvbnN0IGhpZGRlbiA9IG5ldyBTZXQodGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLmhpZGRlbiB8fCBbXSk7XG4gICAgY29uc3QgbGlzdCA9IHRoaXMucmVnaXN0cnkubGlzdCgpLmZpbHRlcigoZSkgPT4gIWhpZGRlbi5oYXMoZS5pZCkpO1xuICAgIGNvbnN0IG9yZGVyID0gdGhpcy5kYXRhLmVudHJ5T3JkZXIgfHwgW107XG4gICAgaWYgKCFvcmRlci5sZW5ndGgpIHJldHVybiBsaXN0O1xuICAgIGNvbnN0IHJhbmsgPSBuZXcgTWFwKG9yZGVyLm1hcCgoaWQsIGkpID0+IFtpZCwgaV0pKTtcbiAgICAvLyDnqLPlrprmjpLluo/vvJrnlKjmiLfmjpLov4fnmoTmjInnlKjmiLfpobrluo/vvIzmsqHmjpLov4fnmoTkv53mjIHljp8gb3JkZXLvvIjmlrDoo4XnmoTlhaXlj6PokL3lnKjmnKvlsL7vvIlcbiAgICByZXR1cm4gbGlzdC5zb3J0KChhLCBiKSA9PiAocmFuay5nZXQoYS5pZCkgPz8gTnVtYmVyLk1BWF9TQUZFX0lOVEVHRVIpXG4gICAgICAtIChyYW5rLmdldChiLmlkKSA/PyBOdW1iZXIuTUFYX1NBRkVfSU5URUdFUikpO1xuICB9XG5cbiAgLyoqIOiuvue9rumhteOAjOWFpeWPo+OAjeaLluWKqOaOkuW6j+WQjuWGmeWbnu+8m+WFqOWxgOeUn+aViO+8jOaJgOacieWJr+acrOeahOWFpeWPo+WIl+WQjOatpemHjeeUuyAqL1xuICBzZXRFbnRyeU9yZGVyKGlkczogc3RyaW5nW10pOiB2b2lkIHtcbiAgICBjb25zdCBuZXh0ID0gWy4uLm5ldyBTZXQoaWRzLmZpbHRlcigoaWQpID0+IHR5cGVvZiBpZCA9PT0gJ3N0cmluZycgJiYgaWQpKV07XG4gICAgY29uc3QgcHJldiA9IHRoaXMuZGF0YS5lbnRyeU9yZGVyIHx8IFtdO1xuICAgIGlmIChuZXh0Lmxlbmd0aCA9PT0gcHJldi5sZW5ndGggJiYgbmV4dC5ldmVyeSgoaWQsIGkpID0+IGlkID09PSBwcmV2W2ldKSkgcmV0dXJuO1xuICAgIHRoaXMuZGF0YS5lbnRyeU9yZGVyID0gbmV4dDtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICBwYXRjaENvcHkoY29weUlkOiBzdHJpbmcsIHBhdGNoOiBQYXJ0aWFsPENvcHlEYXRhPik6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuO1xuICAgIE9iamVjdC5hc3NpZ24ocnQuZGF0YSwgcGF0Y2gpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICAvKiog5Y+z5qCP5b2i5oCB5LiL5ouJ77ya55u05o6l6L+B56e75Yiw55uu5qCH5b2i5oCBICovXG4gIHBsYWNlQ29weShjb3B5SWQ6IHN0cmluZywga2luZDogSG9zdEtpbmQpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMuY29waWVzLmdldChjb3B5SWQpPy5ob3N0LnBsYWNlKGtpbmQpO1xuICB9XG5cbiAgc2V0Q29weUVudHJ5SGlkZGVuKGNvcHlJZDogc3RyaW5nLCBlbnRyeUlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuO1xuICAgIGNvbnN0IHNldCA9IG5ldyBTZXQocnQuZGF0YS5oaWRkZW4gfHwgW10pO1xuICAgIGlmIChoaWRkZW4pIHNldC5hZGQoZW50cnlJZCk7XG4gICAgZWxzZSBzZXQuZGVsZXRlKGVudHJ5SWQpO1xuICAgIHJ0LmRhdGEuaGlkZGVuID0gWy4uLnNldF07XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgaXNDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAodGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCk7XG4gIH1cblxuICByZXNldENvcHlFbnRyaWVzKGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm47XG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbXTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICBzZXRDb3B5TmFtZShjb3B5SWQ6IHN0cmluZywgbmFtZTogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBjb25zdCBuZXh0ID0gbmFtZS50cmltKCk7XG4gICAgaWYgKCFydCB8fCAhbmV4dCkgcmV0dXJuO1xuICAgIHJ0LmRhdGEubmFtZSA9IG5leHQ7XG4gICAgcnQucGFuZWwuc2V0Q29weU5hbWUobmV4dCk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIC8qKiDlpI3liLbkuIDku73vvJrlhaXlj6PmmL7pmpDot5/nnYDmupDlia/mnKzvvIzokL3lnKjmta7nqpfvvIzkvY3nva7plJnlvIDkuIDngrkgKi9cbiAgZHVwbGljYXRlQ29weShzb3VyY2VJZDogc3RyaW5nKTogQ29weVJ1bnRpbWUgfCBudWxsIHtcbiAgICBjb25zdCBzcmMgPSB0aGlzLmNvcGllcy5nZXQoc291cmNlSWQpO1xuICAgIGlmICghc3JjKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBpZCA9IHRoaXMubmV3Q29weUlkKCk7XG4gICAgbGV0IGZsb2F0OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgICBpZiAoc3JjLmRhdGEuZmxvYXQpIGZsb2F0ID0geyB4OiBzcmMuZGF0YS5mbG9hdC54ICsgMjgsIHk6IHNyYy5kYXRhLmZsb2F0LnkgKyAyOCB9O1xuICAgIGVsc2UgaWYgKHNyYy5kYXRhLmtpbmQgPT09ICdmbG9hdCcpIHtcbiAgICAgIC8vIOa6kOWJr+acrOS7juayoeaLlui/h++8muaMieWug+W9k+WJjeWxheS4reeahOWunumZheS9jee9rumUmeW8gO+8jOWIq+iuqeS4pOS7veWujOWFqOWPoOS9j1xuICAgICAgY29uc3QgcmVjdCA9IHNyYy5wYW5lbC5nZXQoKT8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBpZiAocmVjdCkgZmxvYXQgPSB7IHg6IHJlY3QueCArIDI4LCB5OiByZWN0LnkgKyAyOCB9O1xuICAgIH1cbiAgICAvLyDjgIzkuLvpnaLmnb8g5Ymv5pysIOWJr+acrOOAjei/meenjeWPoOivjeayoeacieS/oeaBr+mHj++8muWOu+aOieWwvumDqOWJr+acrOagh+iusO+8jOeUqOe8luWPt+mAkuWinlxuICAgIGNvbnN0IGJhc2UgPSBzcmMuZGF0YS5uYW1lLnJlcGxhY2UoL1xccyrlia/mnKwoXFxzK1xcZCspPyQvLCAnJykgfHwgc3JjLmRhdGEubmFtZTtcbiAgICBjb25zdCBjb3B5OiBDb3B5RGF0YSA9IHtcbiAgICAgIGlkLFxuICAgICAgbmFtZTogdGhpcy51bmlxdWVOYW1lKGAke2Jhc2V9IOWJr+acrGApLFxuICAgICAga2luZDogJ2Zsb2F0JyxcbiAgICAgIGZsb2F0LFxuICAgICAgZmxvYXRTaXplOiBzcmMuZGF0YS5mbG9hdFNpemUgPyB7IC4uLnNyYy5kYXRhLmZsb2F0U2l6ZSB9IDogbnVsbCxcbiAgICAgIGhpZGRlbjogWy4uLihzcmMuZGF0YS5oaWRkZW4gfHwgW10pXSxcbiAgICB9O1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weSk7XG4gICAgdGhpcy5hY3RpdmVJZCA9IGlkO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgcnQuaG9zdC5zaG93RmxvYXQoKTtcbiAgICBuZXcgTm90aWNlKGDlt7LlpI3liLbkuLrjgIwke2NvcHkubmFtZX3jgI1gKTtcbiAgICByZXR1cm4gcnQ7XG4gIH1cblxuICAvKiog5paw5bu65LiA5Lu956m65Ymv5pys77ya6buY6K6k5pi+56S65YWo6YOo5YWl5Y+jICovXG4gIGNyZWF0ZUNvcHkoKTogQ29weVJ1bnRpbWUge1xuICAgIGNvbnN0IGNvcHk6IENvcHlEYXRhID0ge1xuICAgICAgaWQ6IHRoaXMubmV3Q29weUlkKCksXG4gICAgICBuYW1lOiB0aGlzLnVuaXF1ZU5hbWUoJ+mdouadvycpLFxuICAgICAga2luZDogJ2Zsb2F0JyxcbiAgICAgIGZsb2F0OiBudWxsLFxuICAgICAgZmxvYXRTaXplOiBudWxsLFxuICAgICAgaGlkZGVuOiBbXSxcbiAgICB9O1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weSk7XG4gICAgdGhpcy5hY3RpdmVJZCA9IGNvcHkuaWQ7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICBydC5ob3N0LnNob3dGbG9hdCgpO1xuICAgIHJldHVybiBydDtcbiAgfVxuXG4gIC8qKiDlhYjokL3ov5sgZGF0YS5jb3BpZXPvvIzlho3lu7ogcnVudGltZe+8mkhvc3RNYW5hZ2VyIOaehOmAoOaXtuimgeS7juaVsOaNrumHjOaOpeS9j+S9jee9ruWSjOWwuuWvuCAqL1xuICBwcml2YXRlIGNyZWF0ZVJ1bnRpbWVBZnRlckluc2VydChjb3B5OiBDb3B5RGF0YSk6IENvcHlSdW50aW1lIHtcbiAgICB0aGlzLmRhdGEuY29waWVzID0gWy4uLih0aGlzLmRhdGEuY29waWVzIHx8IFtdKSwgY29weV07XG4gICAgcmV0dXJuIHRoaXMuY3JlYXRlUnVudGltZShjb3B5KTtcbiAgfVxuXG4gIGRlbGV0ZUNvcHkoY29weUlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5jb3BpZXMuc2l6ZSA8PSAxKSB7XG4gICAgICBuZXcgTm90aWNlKCfoh7PlsJHnlZnkuIDkuKrpnaLmnb/vvIzkuI3og73liKDpmaTmnIDlkI7kuIDkuKonKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm4gZmFsc2U7XG4gICAgcnQuaG9zdC5kZXN0cm95KCk7XG4gICAgdGhpcy5jb3BpZXMuZGVsZXRlKGNvcHlJZCk7XG4gICAgdGhpcy5kYXRhLmNvcGllcyA9ICh0aGlzLmRhdGEuY29waWVzIHx8IFtdKS5maWx0ZXIoKGMpID0+IGMuaWQgIT09IGNvcHlJZCk7XG4gICAgaWYgKHRoaXMuYWN0aXZlSWQgPT09IGNvcHlJZCkgdGhpcy5hY3RpdmVJZCA9IHRoaXMuY29waWVzLmtleXMoKS5uZXh0KCkudmFsdWUgfHwgJ21haW4nO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgbmV3IE5vdGljZShg5bey5Yig6Zmk44CMJHtydC5kYXRhLm5hbWV944CNYCk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwcml2YXRlIG5ld0NvcHlJZCgpOiBzdHJpbmcge1xuICAgIGxldCBpZCA9IGBjb3B5LSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9YDtcbiAgICBsZXQgbiA9IDI7XG4gICAgd2hpbGUgKHRoaXMuY29waWVzLmhhcyhpZCkpIGlkID0gYGNvcHktJHtEYXRlLm5vdygpLnRvU3RyaW5nKDM2KX0tJHtuKyt9YDtcbiAgICByZXR1cm4gaWQ7XG4gIH1cblxuICBwcml2YXRlIHVuaXF1ZU5hbWUoYmFzZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICBjb25zdCBuYW1lcyA9IG5ldyBTZXQoWy4uLnRoaXMuY29waWVzLnZhbHVlcygpXS5tYXAoKHIpID0+IHIuZGF0YS5uYW1lKSk7XG4gICAgaWYgKCFuYW1lcy5oYXMoYmFzZSkpIHJldHVybiBiYXNlO1xuICAgIGxldCBuID0gMjtcbiAgICB3aGlsZSAobmFtZXMuaGFzKGAke2Jhc2V9ICR7bn1gKSkgbiArPSAxO1xuICAgIHJldHVybiBgJHtiYXNlfSAke259YDtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlUnVudGltZShjb3B5OiBDb3B5RGF0YSk6IENvcHlSdW50aW1lIHtcbiAgICBjb25zdCBwYXBlciA9IG5ldyBQYXBlck92ZXJsYXkodGhpcy5hcHAsIHRoaXMsIGNvcHkuaWQpO1xuICAgIGNvbnN0IHBhbmVsID0gbmV3IFBhbmVsKHtcbiAgICAgIGVudHJpZXM6ICgpID0+IHRoaXMuZW50cmllc0Zvcihjb3B5LmlkKSxcbiAgICAgIHJ1bjogKGVudHJ5KSA9PiB0aGlzLnJ1bkVudHJ5KGVudHJ5LCBjb3B5LmlkKSxcbiAgICAgIGJhZGdlOiAoZW50cnkpID0+IHRoaXMuYmFkZ2VPZihlbnRyeSksXG4gICAgICBkaW06IChlbnRyeSkgPT4gdGhpcy5pc0RpbShlbnRyeSksXG4gICAgICBob3Q6IChlbnRyeSkgPT4gdGhpcy5ob3RPZihlbnRyeSksXG4gICAgICBkdXBsaWNhdGU6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weShjb3B5LmlkKSxcbiAgICAgIGNsb3NlOiAoKSA9PiB0aGlzLmNvcGllcy5nZXQoY29weS5pZCk/Lmhvc3QuY2xvc2UoKSxcbiAgICAgIGFkZDogKCkgPT4gcGFwZXIub3BlbkFkZCgpLFxuICAgICAgc2V0dGluZ3M6ICgpID0+IHBhcGVyLm9wZW5TZXR0aW5ncygnZ2VuZXJhbCcpLFxuICAgICAgcmVjZW50OiAoKSA9PiB0aGlzLnJlY2VudEZvcihjb3B5LmlkKSxcbiAgICAgIHRpbWVsaW5lOiAoKSA9PiB0aGlzLnRpbWVsaW5lRm9yKGNvcHkuaWQpLFxuICAgICAgdGltZWxpbmVMZXZlbDogKCkgPT4gKHRoaXMucmVjb3JkVGltZWxpbmUgJiYgdGhpcy5iZWhhdmlvclRpbWVsaW5lLmxlbmd0aCA/ICdMMiDCtyDliqjkvZznuqcnIDogJ0wxIMK3IOaJk+W8gOiusOW9lScpLFxuICAgICAgdGltZWxpbmVIb3Q6ICgpID0+IHRoaXMuaG90Q291bnQoY29weS5pZCksXG4gICAgICBkZXN0cm95OiAoKSA9PiBwYXBlci5kaXNwb3NlKCksXG4gICAgICBxdWljazogKGtpbmQpID0+IHRoaXMucnVuUXVpY2soa2luZCksXG4gICAgICBjb3B5TmFtZTogY29weS5uYW1lLFxuICAgICAgcGxhY2U6IChraW5kKSA9PiB0aGlzLnBsYWNlQ29weShjb3B5LmlkLCBraW5kIGFzIEhvc3RLaW5kKSxcbiAgICB9KTtcbiAgICBjb25zdCBob3N0ID0gbmV3IEhvc3RNYW5hZ2VyKHRoaXMsIHBhbmVsLCBjb3B5LmlkKTtcbiAgICBjb25zdCBydDogQ29weVJ1bnRpbWUgPSB7IGRhdGE6IGNvcHksIHBhbmVsLCBob3N0LCBwYXBlciB9O1xuICAgIHRoaXMuY29waWVzLnNldChjb3B5LmlkLCBydCk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoXG4gICAgICB0aGlzLnZpZXdUeXBlT2YoY29weS5pZCksXG4gICAgICAobGVhZikgPT4gbmV3IEhvbWVWaWV3KGxlYWYsIGhvc3QsIHRoaXMudmlld1R5cGVPZihjb3B5LmlkKSwgKCkgPT4gdGhpcy5jb3B5TmFtZShjb3B5LmlkKSksXG4gICAgKTtcbiAgICByZXR1cm4gcnQ7XG4gIH1cblxuICByZW5kZXJBbGwoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xuICAgICAgcnQucGFuZWwucmVuZGVyKCk7XG4gICAgICBydC5ob3N0LnJlZnJlc2hDaHJvbWUoKTtcbiAgICB9XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFpeWPo+aJp+ihjCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgYXN5bmMgcnVuRW50cnkoZW50cnk6IEJ6SG9tZUVudHJ5LCBjb3B5SWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0QWN0aXZlQ29weShjb3B5SWQpO1xuICAgIHRoaXMucHVzaFJlY2VudChlbnRyeS5pZCk7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICBpZiAoZW50cnkucnVuKSB7XG4gICAgICBhd2FpdCBlbnRyeS5ydW4oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGlmICghdGFyZ2V0KSB7XG4gICAgICBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN5rKh5pyJ6YWN572u5omn6KGM55uu5qCHYCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ2NvbW1hbmQnKSB7XG4gICAgICBpZiAoIXRhcmdldC5jb21tYW5kKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3nvLrlsJHlkb3ku6RgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICAgICAgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9O1xuICAgICAgICB9KS5jb21tYW5kcztcbiAgICAgICAgY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKHRhcmdldC5jb21tYW5kKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgbmV3IE5vdGljZShg5omn6KGM44CMJHtlbnRyeS5uYW1lfeOAjeWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnbGluaycpIHtcbiAgICAgIGF3YWl0IHRoaXMub3BlbkV4dGVybmFsKHRhcmdldC51cmwgfHwgJycpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdzY3JpcHQnKSB7XG4gICAgICBhd2FpdCB0aGlzLnJ1blNjcmlwdChlbnRyeSwgdGFyZ2V0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5vcGVuVmF1bHRUYXJnZXQoZW50cnksIHRhcmdldCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9wZW5WYXVsdFRhcmdldChlbnRyeTogQnpIb21lRW50cnksIHRhcmdldDogRW50cnlUYXJnZXQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBwYXRoID0gdGFyZ2V0LnBhdGggfHwgJyc7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XG4gICAgICBuZXcgTm90aWNlKGDmib7kuI3liLDmlofku7bvvJoke3BhdGggfHwgJ++8iOepuui3r+W+hO+8iSd9YCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChSRUFERVJfRVhURU5TSU9OUy5oYXMoZmlsZS5leHRlbnNpb24udG9Mb3dlckNhc2UoKSkpIHtcbiAgICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IHRoaXMub3BlbkJvb2tXaXRoUmVhZGVyKHBhdGgpO1xuICAgICAgaWYgKHJlc3VsdCA9PT0gJ29wZW5lZCcpIHJldHVybjtcbiAgICAgIGlmIChyZXN1bHQgPT09ICduby1yZWFkZXInKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gOOAjCR7ZmlsZS5uYW1lfeOAjemcgOimgeWuieijheW5tuWQr+eUqCBieiBSZWFkZXJgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHJlc3VsdCA9PT0gJ25vdC1pbmRleGVkJykge1xuICAgICAgICBuZXcgTm90aWNlKGBieiBSZWFkZXIg6L+Y5rKh5pS25b2V44CMJHtmaWxlLm5hbWV944CN77yM6K+35YWI5ZyoIFJlYWRlciDkuabmnrbkuK3lr7zlhaVgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgLyog5Lmm57G75paH5Lu25Y+q5Lqk57uZIFJlYWRlcu+8muWksei0peaXtuS4jeWGjeiuqSBPYnNpZGlhbiDljrvlvIDkuozov5vliLbvvIzpgb/lhY3miZPlvIDkuIDloIbkubHnoIEgKi9cbiAgICAgIG5ldyBOb3RpY2UoYGJ6IFJlYWRlciDmiZPlvIDjgIwke2ZpbGUubmFtZX3jgI3lpLHotKXvvIzor7fliLAgUmVhZGVyIOmHjOmHjeivleaIluajgOafpeaWh+S7tmApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgbGVhZiA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICAgIGF3YWl0IGxlYWYub3BlbkZpbGUoZmlsZSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc3QgZmFsbGJhY2sgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICAgIG9wZW5XaXRoRGVmYXVsdEFwcD86IChwYXRoOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xuICAgICAgfSkub3BlbldpdGhEZWZhdWx0QXBwO1xuICAgICAgaWYgKHR5cGVvZiBmYWxsYmFjayA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICB0cnkge1xuICAgICAgICAgIGF3YWl0IGZhbGxiYWNrLmNhbGwodGhpcy5hcHAsIHBhdGgpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgLyog6JC95Yiw5LiL6Z2i57uf5LiA5o+Q56S6ICovXG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gOOAjCR7ZW50cnkubmFtZX3jgI3lpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XG4gICAgfVxuICB9XG5cbiAgLyoqXG4gICAqIOaKiuS5puS6pOe7mSBieiBSZWFkZXLvvJrlhYjmn6XkuabmnrbvvIzmn6XkuI3liLDlsLHnmbvorrDkuIDmrKHlho3mn6XjgIJcbiAgICog6L+U5Zue5YW35L2T5Y6f5Zug77yM6K6p6LCD55So5pa55Yaz5a6a5piv5o+Q56S65a6J6KOF44CB5o+Q56S65a+85YWl77yM6L+Y5piv6LWw5pmu6YCa5omT5byA44CCXG4gICAqL1xuICBwcml2YXRlIGFzeW5jIG9wZW5Cb29rV2l0aFJlYWRlcihcbiAgICBwYXRoOiBzdHJpbmcsXG4gICk6IFByb21pc2U8J29wZW5lZCcgfCAnbm8tcmVhZGVyJyB8ICdub3QtaW5kZXhlZCcgfCAnZmFpbGVkJz4ge1xuICAgIGNvbnN0IHBsdWdpbnMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICBwbHVnaW5zPzogeyBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgQnpSZWFkZXJQbHVnaW5MaWtlIHwgdW5kZWZpbmVkPiB9O1xuICAgIH0pLnBsdWdpbnM/LnBsdWdpbnM7XG4gICAgY29uc3QgcmVhZGVyID0gcGx1Z2lucz8uWydiei1yZWFkZXInXTtcbiAgICBpZiAoIXJlYWRlcikgcmV0dXJuICduby1yZWFkZXInO1xuICAgIHRyeSB7XG4gICAgICBsZXQgYm9vayA9IHJlYWRlci5yZXBvPy5ieVBhdGg/LihwYXRoKTtcbiAgICAgIGlmICghYm9vayAmJiB0eXBlb2YgcmVhZGVyLmFkZFBhdGhzVG9TaGVsZiA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBhd2FpdCByZWFkZXIuYWRkUGF0aHNUb1NoZWxmKFtwYXRoXSk7XG4gICAgICAgIGJvb2sgPSByZWFkZXIucmVwbz8uYnlQYXRoPy4ocGF0aCk7XG4gICAgICB9XG4gICAgICBpZiAoIWJvb2sgfHwgdHlwZW9mIHJlYWRlci5vcGVuQm9vayAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuICdub3QtaW5kZXhlZCc7XG4gICAgICBhd2FpdCByZWFkZXIub3BlbkJvb2soYm9vayk7XG4gICAgICByZXR1cm4gJ29wZW5lZCc7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKCdbYnotaG9tZV0gYnogUmVhZGVyIOaJk+W8gOWksei0pe+8micsIHBhdGgsIGUpO1xuICAgICAgcmV0dXJuICdmYWlsZWQnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlbkV4dGVybmFsKHJhdzogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdXJsID0gcmF3LnRyaW0oKTtcbiAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKHVybCkpIHtcbiAgICAgIG5ldyBOb3RpY2UoJ+WPquaUr+aMgSBodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG8g6ZO+5o6lJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHJlcSA9ICh3aW5kb3cgYXMgdW5rbm93biBhcyB7IHJlcXVpcmU/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9KS5yZXF1aXJlO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBlbGVjdHJvbiA9IHJlcT8uKCdlbGVjdHJvbicpIGFzIHsgc2hlbGw/OiB7IG9wZW5FeHRlcm5hbD86ICh1OiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSB9IHwgdW5kZWZpbmVkO1xuICAgICAgaWYgKGVsZWN0cm9uPy5zaGVsbD8ub3BlbkV4dGVybmFsKSB7XG4gICAgICAgIGF3YWl0IGVsZWN0cm9uLnNoZWxsLm9wZW5FeHRlcm5hbCh1cmwpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDmoYzpnaLnq6/mi7/kuI3liLAgZWxlY3Ryb24g5bCx6YCA5ZueIHdpbmRvdy5vcGVuICovXG4gICAgfVxuICAgIHdpbmRvdy5vcGVuKHVybCwgJ19ibGFuaycpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBydW5TY3JpcHQoZW50cnk6IEJ6SG9tZUVudHJ5LCB0YXJnZXQ6IEVudHJ5VGFyZ2V0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgcGF0aCA9IHRhcmdldC5wYXRoIHx8ICcnO1xuICAgIGlmICghcGF0aC50b0xvd2VyQ2FzZSgpLmVuZHNXaXRoKCcuanMnKSkge1xuICAgICAgbmV3IE5vdGljZSgn6ISa5pys5YWl5Y+j5Y+q5omn6KGMIC5qcyDmlofku7YnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XG4gICAgICBuZXcgTm90aWNlKGDmib7kuI3liLDohJrmnKzvvJoke3BhdGh9YCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0aGlzLmRhdGEuY29uZmlybVNjcmlwdHMgIT09IGZhbHNlICYmICF0aGlzLnNjcmlwdENvbmZpcm1lZCkge1xuICAgICAgY29uc3Qgb2sgPSBhd2FpdCB0aGlzLmNvbmZpcm1TY3JpcHQoZW50cnkubmFtZSwgcGF0aCk7XG4gICAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHJlcSA9ICh3aW5kb3cgYXMgdW5rbm93biBhcyB7IHJlcXVpcmU/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9KS5yZXF1aXJlO1xuICAgIGlmICh0eXBlb2YgcmVxICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgICBuZXcgTm90aWNlKCflvZPliY3njq/looPkuI3mlK/mjIHmiafooYzohJrmnKzvvIjpnIDopoHmoYzpnaLnq6/vvIknKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHNvdXJjZSA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQoZmlsZSk7XG4gICAgICBjb25zdCBydW5uZXIgPSBuZXcgRnVuY3Rpb24oXG4gICAgICAgICdhcHAnLFxuICAgICAgICAnZW50cnknLFxuICAgICAgICAncmVxdWlyZScsXG4gICAgICAgIGBcInVzZSBzdHJpY3RcIjtcXG5yZXR1cm4gKGFzeW5jICgpID0+IHtcXG4ke3NvdXJjZX1cXG59KSgpO2AsXG4gICAgICApO1xuICAgICAgYXdhaXQgcnVubmVyLmNhbGwodGhpcywgdGhpcy5hcHAsIGVudHJ5LCByZXEpO1xuICAgICAgbmV3IE5vdGljZShg6ISa5pys5bey5omn6KGM77yaJHtlbnRyeS5uYW1lfWApO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDohJrmnKzmiafooYzlpLHotKUnLCBlKTtcbiAgICAgIG5ldyBOb3RpY2UoYOiEmuacrOaJp+ihjOWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNvbmZpcm1TY3JpcHQobmFtZTogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgICBjb25zdCBmaW5pc2ggPSAob2s6IGJvb2xlYW4pID0+IHtcbiAgICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgIHJlc29sdmUob2spO1xuICAgICAgfTtcbiAgICAgIG5ldyBDb25maXJtTW9kYWwodGhpcy5hcHAsIHtcbiAgICAgICAgdGl0bGU6ICfmiafooYzlupPlhoXohJrmnKwnLFxuICAgICAgICBib2R5OiBg44CMJHtuYW1lfeOAjeS8muaJp+ihjCAke3BhdGh9IOmHjOeahCBKYXZhU2NyaXB044CC6ISa5pys6IO96K+75YaZ5pys5py65paH5Lu244CB6LCD55SoIE9ic2lkaWFuIEFQSe+8jGBcbiAgICAgICAgICArICflj6rov5DooYzkvaDkv6Hku7vnmoTohJrmnKzjgIInLFxuICAgICAgICBjdGE6ICfmiafooYwnLFxuICAgICAgICBvbkNvbmZpcm06ICgpID0+IGZpbmlzaCh0cnVlKSxcbiAgICAgICAgb25DYW5jZWw6ICgpID0+IGZpbmlzaChmYWxzZSksXG4gICAgICB9KS5vcGVuKCk7XG4gICAgfSk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOaJi+WKqOWGheWuueWFpeWPoyAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgYWRkRW50cnlGcm9tRm9ybShmb3JtOiB7XG4gICAgbmFtZTogc3RyaW5nO1xuICAgIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgICBwYXRoPzogc3RyaW5nO1xuICAgIHVybD86IHN0cmluZztcbiAgICBpY29uPzogc3RyaW5nO1xuICAgIGNvbG9yPzogc3RyaW5nO1xuICAgIGRlc2M/OiBzdHJpbmc7XG4gIH0pOiBib29sZWFuIHtcbiAgICBjb25zdCBuYW1lID0gZm9ybS5uYW1lLnRyaW0oKTtcbiAgICBpZiAoIW5hbWUpIHtcbiAgICAgIG5ldyBOb3RpY2UoJ+e7meWFpeWPo+i1t+S4quWQjeWtlycpO1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBsZXQgdGFyZ2V0OiBFbnRyeVRhcmdldDtcbiAgICBpZiAoZm9ybS5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIGNvbnN0IGNvbW1hbmQgPSAoZm9ybS5wYXRoIHx8ICcnKS50cmltKCk7XG4gICAgICBpZiAoIWNvbW1hbmQpIHtcbiAgICAgICAgbmV3IE5vdGljZSgn5ZG95Luk5YWl5Y+j6ZyA6KaB5ZG95LukIGlkJyk7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIHRhcmdldCA9IHsga2luZDogJ2NvbW1hbmQnLCBjb21tYW5kIH07XG4gICAgfSBlbHNlIGlmIChmb3JtLmtpbmQgPT09ICdsaW5rJykge1xuICAgICAgY29uc3QgdXJsID0gKGZvcm0udXJsIHx8ICcnKS50cmltKCk7XG4gICAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKHVybCkpIHtcbiAgICAgICAgbmV3IE5vdGljZSgn6ZO+5o6l5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6ICdsaW5rJywgdXJsIH07XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IHBhdGggPSAoZm9ybS5wYXRoIHx8ICcnKS50cmltKCk7XG4gICAgICBpZiAoIXBhdGgpIHtcbiAgICAgICAgbmV3IE5vdGljZSgn5YWI6YCJ5LiA5Liq5bqT5YaF5paH5Lu2Jyk7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIGlmIChmb3JtLmtpbmQgPT09ICdzY3JpcHQnICYmICFwYXRoLnRvTG93ZXJDYXNlKCkuZW5kc1dpdGgoJy5qcycpKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoJ+iEmuacrOWFpeWPo+WPquaOpeWPlyAuanMg5paH5Lu2Jyk7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIHRhcmdldCA9IHsga2luZDogZm9ybS5raW5kLCBwYXRoIH07XG4gICAgfVxuICAgIGNvbnN0IHN0b3JlZDogU3RvcmVkRW50cnkgPSB7XG4gICAgICBpZDogYHVzZXItJHtEYXRlLm5vdygpLnRvU3RyaW5nKDM2KX0tJHtNYXRoLnJhbmRvbSgpLnRvU3RyaW5nKDM2KS5zbGljZSgyLCA2KX1gLFxuICAgICAgbmFtZSxcbiAgICAgIGljb246IGZvcm0uaWNvbiB8fCBUQVJHRVRfSUNPTltmb3JtLmtpbmRdLFxuICAgICAgY29sb3I6IGZvcm0uY29sb3IgfHwgVEFSR0VUX0NPTE9SW2Zvcm0ua2luZF0sXG4gICAgICBkZXNjOiBmb3JtLmRlc2MgfHwgKHRhcmdldC5raW5kID09PSAnbGluaycgPyB0YXJnZXQudXJsIDogdGFyZ2V0LnBhdGgpIHx8ICcnLFxuICAgICAgdGFyZ2V0LFxuICAgIH07XG4gICAgdGhpcy5kYXRhLmN1c3RvbSA9IFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSksIHN0b3JlZF07XG4gICAgdGhpcy5yZWdpc3RlclN0b3JlZEVudHJ5KHN0b3JlZCwgKHRoaXMuZGF0YS5jdXN0b20ubGVuZ3RoIC0gMSkpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICBuZXcgTm90aWNlKGDlt7Lmt7vliqDlhaXlj6PjgIwke25hbWV944CNYCk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICByZW1vdmVDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEuY3VzdG9tID0gKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLmZpbHRlcigoZSkgPT4gZS5pZCAhPT0gZW50cnlJZCk7XG4gICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyKGVudHJ5SWQpO1xuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcbiAgICAgIGlmICgocnQuZGF0YS5oaWRkZW4gfHwgW10pLmluY2x1ZGVzKGVudHJ5SWQpKSB7XG4gICAgICAgIHJ0LmRhdGEuaGlkZGVuID0gKHJ0LmRhdGEuaGlkZGVuIHx8IFtdKS5maWx0ZXIoKGlkKSA9PiBpZCAhPT0gZW50cnlJZCk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgfVxuXG4gIGlzQ3VzdG9tRW50cnkoZW50cnlJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuICh0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKS5zb21lKChlKSA9PiBlLmlkID09PSBlbnRyeUlkKTtcbiAgfVxuXG4gIGdldEN1c3RvbUVudHJpZXMoKTogU3RvcmVkRW50cnlbXSB7XG4gICAgcmV0dXJuIFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSldO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkQ3VzdG9tRW50cmllcygpOiB2b2lkIHtcbiAgICBsZXQgbWlncmF0ZWQgPSBmYWxzZTtcbiAgICAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuZm9yRWFjaCgoZW50cnksIGluZGV4KSA9PiB7XG4gICAgICAvKiDml6nmnJ/mt7vliqDlsYLov5jkuI3nn6XpgZMgRVBVQiDor6XnlKjnu7/kuablm77moIfvvJrlt7Lnu4/okL3nm5jnmoTlhaXlj6PlnKjliqDovb3ml7booaXkuIDmrKHvvIxcbiAgICAgICAgIOeUqOaIt+S4jeeUqOWIoOaOiemHjeWKoOOAguWPquaUueOAjOi/mOaYr+aWh+S7tum7mOiupOiJsi/pu5jorqTlm77moIfjgI3nmoTorrDlvZXvvIzkuI3opobnm5boh6rlrprkuYnjgIIgKi9cbiAgICAgIGNvbnN0IHBhdGggPSBlbnRyeS50YXJnZXQ/LnBhdGggfHwgJyc7XG4gICAgICBpZiAoXG4gICAgICAgIGVudHJ5LnRhcmdldD8ua2luZCA9PT0gJ2ZpbGUnXG4gICAgICAgICYmIC9cXC5lcHViJC9pLnRlc3QocGF0aClcbiAgICAgICAgJiYgKCFlbnRyeS5jb2xvciB8fCBlbnRyeS5jb2xvci50b0xvd2VyQ2FzZSgpID09PSBUQVJHRVRfQ09MT1IuZmlsZS50b0xvd2VyQ2FzZSgpKVxuICAgICAgKSB7XG4gICAgICAgIGVudHJ5LmNvbG9yID0gJyMyRjlFNUYnO1xuICAgICAgICBpZiAoIWVudHJ5Lmljb24gfHwgZW50cnkuaWNvbiA9PT0gVEFSR0VUX0lDT04uZmlsZSkgZW50cnkuaWNvbiA9ICdib29rJztcbiAgICAgICAgbWlncmF0ZWQgPSB0cnVlO1xuICAgICAgfVxuICAgICAgdGhpcy5yZWdpc3RlclN0b3JlZEVudHJ5KGVudHJ5LCBpbmRleCk7XG4gICAgfSk7XG4gICAgaWYgKG1pZ3JhdGVkKSB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlclN0b3JlZEVudHJ5KGVudHJ5OiBTdG9yZWRFbnRyeSwgaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xuICAgICAgaWQ6IGVudHJ5LmlkLFxuICAgICAgbmFtZTogZW50cnkubmFtZSxcbiAgICAgIGljb246IGVudHJ5Lmljb24gfHwgVEFSR0VUX0lDT05bZW50cnkudGFyZ2V0LmtpbmRdLFxuICAgICAgY29sb3I6IGVudHJ5LmNvbG9yIHx8IFRBUkdFVF9DT0xPUltlbnRyeS50YXJnZXQua2luZF0sXG4gICAgICBkZXNjOiBlbnRyeS5kZXNjLFxuICAgICAgdGFyZ2V0OiBlbnRyeS50YXJnZXQsXG4gICAgICBvd25lcjogJ3VzZXInLFxuICAgICAgb3JkZXI6IENVU1RPTV9PUkRFUiArIGluZGV4LFxuICAgIH0pO1xuICB9XG5cbiAgLyoqIOiuvue9rumhteOAjOa3u+WKoOWFpeWPo+OAje+8muWFiOmAieaWh+S7tu+8jOWGjeiQvei/m+e6uOaEn+a3u+WKoOWxgiAqL1xuICBwaWNrRmlsZUZvckVudHJ5KF9vbkFkZGVkPzogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XG4gICAgfSkub3BlbigpO1xuICB9XG5cbiAgb3BlbkNvcHlFbnRyaWVzKGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmNvcGllcy5oYXMoY29weUlkKSkgcmV0dXJuO1xuICAgIG5ldyBDb3B5RW50cmllc01vZGFsKHRoaXMuYXBwLCB0aGlzLCBjb3B5SWQpLm9wZW4oKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICAvKiog5LiJ5p2h5YaF572u5YWl5Y+j77ya5ZCN5a2XIC8g5Zu+5qCHIC8g5ZG95Luk5Zu65a6a77yM54q25oCB5byC5q2l6KGl5LiK77yI5YWI5riy5p+T77yM6K+75a6M5YaN54Gw77yJICovXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21wYW5pb25zKCk6IHZvaWQge1xuICAgIENPTVBBTklPTlMuZm9yRWFjaCgoc3BlYykgPT4ge1xuICAgICAgdGhpcy5yZWdpc3RyeS5yZWdpc3Rlcih7XG4gICAgICAgIGlkOiBzcGVjLmlkLFxuICAgICAgICBuYW1lOiBzcGVjLmVudHJ5TmFtZSxcbiAgICAgICAgaWNvbjogc3BlYy5pY29uLFxuICAgICAgICBjb2xvcjogQ09NUEFOSU9OX0NPTE9SW3NwZWMuaWRdLFxuICAgICAgICBkZXNjOiBzcGVjLmRlc2MsXG4gICAgICAgIG93bmVyOiAnY29tcGFuaW9uJyxcbiAgICAgICAgb3JkZXI6IENPTVBBTklPTl9PUkRFUltzcGVjLmlkXSA/PyA5MDAsXG4gICAgICAgIHJ1bjogKCkgPT4gdm9pZCB0aGlzLm9wZW5Db21wYW5pb24oc3BlYyksXG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiDooYzlsL7ngbDlrZfvvJrlhoXnva7mj5Lku7bnnIvlronoo4XnirbmgIHvvJvlhoXlrrnlhaXlj6PkvJjlhYjnlKjoh6rlrprkuYnor7TmmI7vvIzmsqHlhpnmiY3moIfnsbvlnosgKi9cbiAgcHJpdmF0ZSBiYWRnZU9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gICAgY29uc3Qgc3BlYyA9IGNvbXBhbmlvbk9mKGVudHJ5LmlkKTtcbiAgICBpZiAoc3BlYykgcmV0dXJuIGNvbXBhbmlvbkJhZGdlKHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCksIHNwZWMpO1xuICAgIGNvbnN0IGRlc2MgPSAoZW50cnkuZGVzYyB8fCAnJykudHJpbSgpO1xuICAgIGlmIChkZXNjKSByZXR1cm4gZGVzYztcbiAgICByZXR1cm4gYmFkZ2VPZlRhcmdldChlbnRyeSk7XG4gIH1cblxuICAvKiog5Y+q5pyJ44CM5rKh6KOF5aW944CN5omN54Gw77yI6KOF5LqG5L2G56aB55So552A5LiN54Gw77yM5LiOIGJ6IOmmlumhteWQjOWIpOaNru+8iSAqL1xuICBwcml2YXRlIGlzRGltKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xuICAgIGlmICghY29tcGFuaW9uT2YoZW50cnkuaWQpKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3Qgc3RhdGUgPSB0aGlzLmNvbXBhbmlvblN0YXRlcy5nZXQoZW50cnkuaWQpO1xuICAgIHJldHVybiAhIXN0YXRlICYmICFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpO1xuICB9XG5cbiAgLyoqIOW9qeeCueWPo+W+hO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aJjeiQveiJsu+8iOivu+S5pi/lpI3kuaDmnInlj6/nu6fnu63nmoTlhoXlrrnvvIzml6XorrDmnKzlsLHmmK/ku4rlpKnvvIkgKi9cbiAgcHJpdmF0ZSBob3RPZihlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuIHtcbiAgICBpZiAoZW50cnkuaWQgPT09ICdiei1kaWFyeS1vcGVuJykgcmV0dXJuIHRydWU7XG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotcmVhZGVyJyB8fCBlbnRyeS5pZCA9PT0gJ2J6LXJldmlldycpIHJldHVybiAhdGhpcy5pc0RpbShlbnRyeSk7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG5cbiAgcHJpdmF0ZSBwdXNoUmVjZW50KGlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMucmVjb3JkVGltZWxpbmUpIHJldHVybjtcbiAgICBjb25zdCBsaXN0ID0gKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pLmZpbHRlcigocikgPT4gci5pZCAhPT0gaWQpO1xuICAgIGxpc3QudW5zaGlmdCh7IGlkLCBhdDogRGF0ZS5ub3coKSB9KTtcbiAgICB0aGlzLmRhdGEucmVjZW50ID0gbGlzdC5zbGljZSgwLCAxNik7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICAvLyBieiDln5/liqjkvZzokL3ooYzkuLrmtYHmnInlu7bov5/vvJrmiZPlvIDlhaXlj6PlkI7nrYnkuIDmi43lho3or7vvvIzor7vliLDlsLHmjaLmiJDliqjkvZznuqdcbiAgICBpZiAodGhpcy5iZWhhdmlvclJlZnJlc2hUaW1lcikgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyKTtcbiAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5iZWhhdmlvclJlZnJlc2hUaW1lciA9IG51bGw7XG4gICAgICB2b2lkIHRoaXMucmVmcmVzaEJlaGF2aW9yKHRydWUpO1xuICAgIH0sIDE1MDApO1xuICB9XG5cbiAgLyoqIOOAjOacgOi/keOAje+8muaMiei/meS7veWJr+acrOWPr+ingeeahOWFpeWPo+i/h+a7pO+8jOacgOWkmiA0IOadoSAqL1xuICBwcml2YXRlIHJlY2VudEZvcihjb3B5SWQ6IHN0cmluZyk6IFBhbmVsUmVjZW50W10ge1xuICAgIGNvbnN0IHZpc2libGUgPSBuZXcgTWFwKHRoaXMuZW50cmllc0Zvcihjb3B5SWQpLm1hcCgoZSkgPT4gW2UuaWQsIGVdKSk7XG4gICAgY29uc3Qgb3V0OiBQYW5lbFJlY2VudFtdID0gW107XG4gICAgZm9yIChjb25zdCByIG9mIFsuLi4odGhpcy5kYXRhLnJlY2VudCB8fCBbXSldLnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0KSkge1xuICAgICAgY29uc3QgZW50cnkgPSB2aXNpYmxlLmdldChyLmlkKTtcbiAgICAgIGlmICghZW50cnkpIGNvbnRpbnVlO1xuICAgICAgb3V0LnB1c2goeyBlbnRyeSwgdGltZTogdGhpcy5yZWxhdGl2ZVRpbWUoci5hdCkgfSk7XG4gICAgICBpZiAob3V0Lmxlbmd0aCA+PSA0KSBicmVhaztcbiAgICB9XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIHByaXZhdGUgcmVsYXRpdmVUaW1lKGF0OiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IERhdGUubm93KCk7XG4gICAgY29uc3QgbWluID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCBub3cgLSBhdCkgLyA2MDAwMCk7XG4gICAgaWYgKG1pbiA8IDEpIHJldHVybiAn5Yia5YiaJztcbiAgICBpZiAobWluIDwgNjApIHJldHVybiBgJHttaW59IOWIhumSn+WJjWA7XG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xuICAgIGNvbnN0IHN0YXJ0VG9kYXkgPSBuZXcgRGF0ZSh0b2RheS5nZXRGdWxsWWVhcigpLCB0b2RheS5nZXRNb250aCgpLCB0b2RheS5nZXREYXRlKCkpLmdldFRpbWUoKTtcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSkgcmV0dXJuIGAke01hdGgubWF4KDEsIE1hdGguZmxvb3IobWluIC8gNjApKX0g5bCP5pe25YmNYDtcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSAtIDg2NDAwMDAwKSByZXR1cm4gJ+aYqOWkqSc7XG4gICAgY29uc3QgZGF5cyA9IE1hdGguZmxvb3IoKHN0YXJ0VG9kYXkgLSBhdCkgLyA4NjQwMDAwMCk7XG4gICAgaWYgKGRheXMgPCA3KSByZXR1cm4gYOWRqCR7J+aXpeS4gOS6jOS4ieWbm+S6lOWFrSdbbmV3IERhdGUoYXQpLmdldERheSgpXX1gO1xuICAgIGlmIChkYXlzIDwgMTQpIHJldHVybiAn5LiK5ZGoJztcbiAgICByZXR1cm4gYCR7TWF0aC5mbG9vcihkYXlzIC8gNyl9IOWRqOWJjWA7XG4gIH1cblxuICAvKiog5pe26Ze057q/77ya5LyY5YWIIGJ6IOihjOS4uua1geeahOWKqOS9nOe6p+iusOW9le+8iEwy77yJ77yM5rKh5pyJ5bCx5Zue6YCA5pys5py65omT5byA6K6w5b2V77yITDHvvInvvIzmraPmlofkuI3mkKwgKi9cbiAgcHJpdmF0ZSB0aW1lbGluZUZvcihjb3B5SWQ6IHN0cmluZyk6IFBhbmVsVGltZWxpbmVJdGVtW10ge1xuICAgIGlmICghdGhpcy5yZWNvcmRUaW1lbGluZSkgcmV0dXJuIFtdO1xuICAgIGlmICh0aGlzLmJlaGF2aW9yVGltZWxpbmUubGVuZ3RoKSByZXR1cm4gdGhpcy5iZWhhdmlvclRpbWVsaW5lO1xuICAgIGNvbnN0IHZpc2libGUgPSBuZXcgTWFwKHRoaXMuZW50cmllc0Zvcihjb3B5SWQpLm1hcCgoZSkgPT4gW2UuaWQsIGVdKSk7XG4gICAgY29uc3QgY3V0b2ZmID0gRGF0ZS5ub3coKSAtIHRoaXMudGltZWxpbmVEYXlzICogODY0MDAwMDA7XG4gICAgY29uc3Qgb3V0OiBQYW5lbFRpbWVsaW5lSXRlbVtdID0gW107XG4gICAgZm9yIChjb25zdCByIG9mIFsuLi4odGhpcy5kYXRhLnJlY2VudCB8fCBbXSldLnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0KSkge1xuICAgICAgaWYgKHIuYXQgPCBjdXRvZmYpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZW50cnkgPSB2aXNpYmxlLmdldChyLmlkKTtcbiAgICAgIGlmICghZW50cnkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgICAgY29uc3QgdmVyYiA9IHRhcmdldD8ua2luZCA9PT0gJ2NvbW1hbmQnIHx8IHRhcmdldD8ua2luZCA9PT0gJ3NjcmlwdCcgPyAn6L+Q6KGMJyA6ICfmiZPlvIAnO1xuICAgICAgb3V0LnB1c2goe1xuICAgICAgICBkYXk6IHRoaXMudGltZWxpbmVEYXkoci5hdCksXG4gICAgICAgIHRpbWU6IHRoaXMudGltZWxpbmVUaW1lKHIuYXQpLFxuICAgICAgICBuYW1lOiBlbnRyeS5uYW1lLFxuICAgICAgICB0aXRsZTogdmVyYixcbiAgICAgICAgc3ViOiBiYWRnZU9mVGFyZ2V0KGVudHJ5KSB8fCBlbnRyeS5kZXNjIHx8ICflhaXlj6MnLFxuICAgICAgICBjb2xvcjogZW50cnkuY29sb3IgfHwgKHRhcmdldCA/IFRBUkdFVF9DT0xPUlt0YXJnZXQua2luZF0gOiB1bmRlZmluZWQpLFxuICAgICAgICBhdDogci5hdCxcbiAgICAgIH0pO1xuICAgICAgaWYgKG91dC5sZW5ndGggPj0gMTgpIGJyZWFrO1xuICAgIH1cbiAgICByZXR1cm4gb3V0O1xuICB9XG5cbiAgLyoqIOiuvue9rumhteWvvOWHuueUqO+8muW9k+WJjeWunumZheaYvuekuueahOaXtumXtOe6v++8iOacieihjOS4uua1geWwseaYryBMMu+8iSAqL1xuICB0aW1lbGluZVJlY29yZHMoKTogUGFuZWxUaW1lbGluZUl0ZW1bXSB7XG4gICAgcmV0dXJuIHRoaXMudGltZWxpbmVGb3IodGhpcy5hY3RpdmVJZCk7XG4gIH1cblxuICBwcml2YXRlIHRpbWVsaW5lVGltZShhdDogbnVtYmVyKTogc3RyaW5nIHtcbiAgICBjb25zdCBkID0gbmV3IERhdGUoYXQpO1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcbiAgICBpZiAoYXQgPj0gdG9kYXkpIHJldHVybiBgJHtTdHJpbmcoZC5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhkLmdldE1pbnV0ZXMoKSkucGFkU3RhcnQoMiwgJzAnKX1gO1xuICAgIGlmIChhdCA+PSB0b2RheSAtIDg2NDAwMDAwKSByZXR1cm4gJ+aYqOWkqSc7XG4gICAgcmV0dXJuIGAke2QuZ2V0TW9udGgoKSArIDF95pyIJHtkLmdldERhdGUoKX3ml6VgO1xuICB9XG5cbiAgcHJpdmF0ZSB0aW1lbGluZURheShhdDogbnVtYmVyKTogc3RyaW5nIHtcbiAgICBjb25zdCBkID0gbmV3IERhdGUoYXQpO1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcbiAgICBpZiAoYXQgPj0gdG9kYXkpIHJldHVybiAn5LuK5aSpJztcbiAgICBpZiAoYXQgPj0gdG9kYXkgLSA4NjQwMDAwMCkgcmV0dXJuICfmmKjlpKknO1xuICAgIHJldHVybiBgJHtkLmdldE1vbnRoKCkgKyAxfeaciCR7ZC5nZXREYXRlKCl95pelYDtcbiAgfVxuXG4gIC8qKiDlj6ror7sgYnog55qE5bCP5qmY6KGM5Li65rWB77yIQ09ORklHL1NUT1JBR0Uvc21hcnRjYXQtYmVoYXZpb3IuanNvbu+8ie+8m+WPmOS6huaJjemHjeeUu+mdouadvyAqL1xuICBhc3luYyByZWZyZXNoQmVoYXZpb3IoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmJlaGF2aW9yUmVhZGluZykgcmV0dXJuO1xuICAgIGlmICghZm9yY2UgJiYgRGF0ZS5ub3coKSAtIHRoaXMuYmVoYXZpb3JSZWFkQXQgPCA0MDAwKSByZXR1cm47XG4gICAgdGhpcy5iZWhhdmlvclJlYWRpbmcgPSB0cnVlO1xuICAgIHRoaXMuYmVoYXZpb3JSZWFkQXQgPSBEYXRlLm5vdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBuZXh0ID0gYXdhaXQgcmVhZEJlaGF2aW9yVGltZWxpbmUodGhpcy5hcHAsIHRoaXMudGltZWxpbmVEYXlzLCAxOCwgdGhpcy5kYXRhLmJlaGF2aW9yQ2xlYXJlZEF0IHx8IDApO1xuICAgICAgY29uc3Qgc2lnID0gKGxpc3Q6IFBhbmVsVGltZWxpbmVJdGVtW10pOiBzdHJpbmcgPT4gbGlzdC5tYXAoKHgpID0+IGAke3gudGltZX18JHt4Lm5hbWV9fCR7eC50aXRsZX1gKS5qb2luKCdcXG4nKTtcbiAgICAgIGlmIChzaWcobmV4dCkgPT09IHNpZyh0aGlzLmJlaGF2aW9yVGltZWxpbmUpKSByZXR1cm47XG4gICAgICB0aGlzLmJlaGF2aW9yVGltZWxpbmUgPSBuZXh0O1xuICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOihjOS4uua1gee8uuWksS/mjZ/lnY/vvJrkv53nlZnlvZPliY0gTDHvvIzkuI3miZPmibDnlKjmiLcgKi9cbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5iZWhhdmlvclJlYWRpbmcgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICByZXNldFNwbGl0KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk/LnBhbmVsLnJlc2V0U3BsaXQoKTtcbiAgfVxuXG4gIC8qKiDngbXliqjlspvnrYnnvKnnlaXlrr/kuLvnlKjvvJrku4rlpKnmnInliqjpnZnnmoTlhaXlj6PmlbAgKi9cbiAgaG90Q291bnQoY29weUlkPzogc3RyaW5nKTogbnVtYmVyIHtcbiAgICBpZiAoIXRoaXMucmVjb3JkVGltZWxpbmUpIHJldHVybiAwO1xuICAgIGlmICh0aGlzLmJlaGF2aW9yVGltZWxpbmUubGVuZ3RoKSB7XG4gICAgICByZXR1cm4gbmV3IFNldCh0aGlzLmJlaGF2aW9yVGltZWxpbmUuZmlsdGVyKCh4KSA9PiB4LmRheSA9PT0gJ+S7iuWkqScpLm1hcCgoeCkgPT4geC5uYW1lKSkuc2l6ZTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMuZW50cmllc0Zvcihjb3B5SWQgfHwgdGhpcy5hY3RpdmVJZCkuZmlsdGVyKChlKSA9PiB0aGlzLmhvdE9mKGUpKS5sZW5ndGg7XG4gIH1cblxuICBwcml2YXRlIHJ1blF1aWNrKGtpbmQ6IFF1aWNrS2luZCk6IHZvaWQge1xuICAgIGlmIChraW5kID09PSAnc2V0dGluZ3MnKSB7XG4gICAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlblNldHRpbmdzKCdnZW5lcmFsJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChraW5kID09PSAnc2VhcmNoJykge1xuICAgICAgY29uc3Qgb2sgPSB0aGlzLmV4ZWNDb21tYW5kKCdnbG9iYWwtc2VhcmNoOm9wZW4nKTtcbiAgICAgIGlmICghb2spIG5ldyBOb3RpY2UoJ+WFqOWxgOaQnOe0ouayoeacieWQr+eUqCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB2b2lkIHRoaXMuY3JlYXRlUXVpY2tOb3RlKCk7XG4gIH1cblxuICBwcml2YXRlIGV4ZWNDb21tYW5kKGlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICAgIGNvbW1hbmRzPzogeyBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9O1xuICAgICAgfSkuY29tbWFuZHM7XG4gICAgICByZXR1cm4gY29tbWFuZHM/LmV4ZWN1dGVDb21tYW5kQnlJZD8uKGlkKSAhPT0gZmFsc2U7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBjcmVhdGVRdWlja05vdGUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZm9sZGVyID0gdGhpcy5hcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKT8ucGFyZW50Py5wYXRoIHx8ICcnO1xuICAgIGNvbnN0IGJhc2UgPSBmb2xkZXIgPyBgJHtmb2xkZXJ9L+acquWRveWQjWAgOiAn5pyq5ZG95ZCNJztcbiAgICBsZXQgcGF0aCA9IGAke2Jhc2V9Lm1kYDtcbiAgICBsZXQgbiA9IDE7XG4gICAgd2hpbGUgKHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKSkgcGF0aCA9IGAke2Jhc2V9ICR7KytufS5tZGA7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGZpbGUgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5jcmVhdGUocGF0aCwgJycpO1xuICAgICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpLm9wZW5GaWxlKGZpbGUpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaWsOW7uueslOiusOWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICB9XG4gIH1cblxuICAvKiog6K+75LiJ5Liq5o+S5Lu255qE5pys5py654q25oCB77yI6K+755uY5aSx6LSl5L+d5oyB546w54q277yM54K55YWl5Y+j5pe25LyaIGZyZXNoIOmHjeafpe+8iSAqL1xuICBwcml2YXRlIGFzeW5jIHJlZnJlc2hDb21wYW5pb25zKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKENPTVBBTklPTlMubWFwKGFzeW5jIChzcGVjKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKHRoaXMuYXBwLCBzcGVjKSk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLyog5Y2V5Liq5aSx6LSl5LiN6L+e57Sv5Y+m5aSW5Lik5LiqICovXG4gICAgICB9XG4gICAgfSkpO1xuICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gIH1cblxuICAvKiog6Z2i5p2/5q+P5qyh5pi+56S65pe26KGl5LiA5qyh54q25oCB77yI5a6J6KOFIC8g5ZCv55So5ZCO5LiN5b+F6YeN5byA5o+S5Lu277yJ77ybNCDnp5LlhoXkuI3ph43lpI3or7vnm5ggKi9cbiAgcmVmcmVzaENvbXBhbmlvblN0YXRlcygpOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xuICAgIGlmIChub3cgLSB0aGlzLmNvbXBhbmlvblJlZnJlc2hBdCA8IDQwMDApIHJldHVybjtcbiAgICB0aGlzLmNvbXBhbmlvblJlZnJlc2hBdCA9IG5vdztcbiAgICAvLyDpobrluKbooaXmiavlhaXlj6PvvJrnlKjmiLflj6/og73lnKjpnaLmnb/lhbPnnYDnmoTml7blgJnlkK/nlKjkuobliKvnmoTmj5Lku7ZcbiAgICBjb25zdCBhZGRlZCA9IHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICBpZiAoYWRkZWQgPiAwKSB0aGlzLnJlbmRlckFsbCgpO1xuICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICB9XG5cbiAgLyoqIOeCueWGhee9ruWFpeWPo++8muayoeijhSDihpIg5a6J6KOF56qX77yb6KOF5LqG5rKh5ZCv55SoIOKGkiDlhYjlkK/nlKjvvJvlho3miafooYzlr7nmlrnlkb3ku6QgKi9cbiAgcHJpdmF0ZSBhc3luYyBvcGVuQ29tcGFuaW9uKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBsZXQgc3RhdGU6IENvbXBhbmlvblN0YXRlO1xuICAgIHRyeSB7XG4gICAgICBzdGF0ZSA9IGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZSh0aGlzLmFwcCwgc3BlYyk7XG4gICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgc3RhdGUpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgc3RhdGUgPSB7IGlkOiBzcGVjLmlkLCBkaXI6ICcnLCBpbnN0YWxsZWQ6IGZhbHNlLCB2ZXJzaW9uOiAnJywgZW5hYmxlZDogZmFsc2UsIGJyb2tlbjogZmFsc2UgfTtcbiAgICB9XG4gICAgaWYgKCFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpKSB7XG4gICAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcbiAgICAgIG5ldyBDb21wYW5pb25JbnN0YWxsTW9kYWwoe1xuICAgICAgICBhcHA6IHRoaXMuYXBwLFxuICAgICAgICBzcGVjLFxuICAgICAgICBicm9rZW46IHN0YXRlLmJyb2tlbixcbiAgICAgICAgb25JbnN0YWxsZWQ6ICgpID0+IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpLFxuICAgICAgfSkub3BlbigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyDjgIzlvIDlhbPlhpnnnYDlvIDjgIHlrp7kvovlhbblrp7msqHliqDovb3jgI3kuZ/opoHotbDkuIDpgY3lkK/nlKjvvIjnnJ/mnLrlrp7mtYvkvJrnorDliLDvvIlcbiAgICBjb25zdCBsb2FkZWQgPSAhISh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0gfSlcbiAgICAgIC5wbHVnaW5zPy5wbHVnaW5zPy5bc3BlYy5pZF07XG4gICAgaWYgKCFzdGF0ZS5lbmFibGVkIHx8ICFsb2FkZWQpIHtcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgZW5hYmxlQ29tcGFuaW9uKHRoaXMuYXBwLCBzcGVjKTtcbiAgICAgIGlmICghb2spIHtcbiAgICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWuieijhe+8jOS9huayoeiDveiHquWKqOWQr+eUqO+8muWIsOOAjOiuvue9riDihpIg56ys5LiJ5pa55o+S5Lu244CN6YeM5ZCv55SoYCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLmxhdW5jaENvbXBhbmlvbihzcGVjKTtcbiAgfVxuXG4gIC8qKiDorqnkvY0g4oaSIOetieWvueaWueWRveS7pOazqOWGjCDihpIg5omn6KGMICovXG4gIHByaXZhdGUgYXN5bmMgbGF1bmNoQ29tcGFuaW9uKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcbiAgICBjb25zdCByZWFkeSA9IGF3YWl0IHdhaXRGb3JDb21tYW5kKHRoaXMuYXBwLCBzcGVjLmNvbW1hbmQsIENPTU1BTkRfV0FJVF9NUyk7XG4gICAgaWYgKCFyZWFkeSkge1xuICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWwsee7qu+8jOS9huS4u+mdouadv+ayoeiDveiHquWKqOaJk+W8gO+8muS7juWug+iHquW3seeahOS+p+i+ueagj+Wbvuagh+aIluWRveS7pOmdouadv+i/m+WFpWApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7IGNvbW1hbmRzOiB7IGV4ZWN1dGVDb21tYW5kQnlJZDogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSB9KS5jb21tYW5kcztcbiAgICAgIGNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZChzcGVjLmNvbW1hbmQpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gCAke3NwZWMubmFtZX0g5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGlkZUZvckxhdW5jaCgpOiB2b2lkIHtcbiAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5jbG9zZSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6QgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21tYW5kcygpOiB2b2lkIHtcbiAgICBjb25zdCBhY3RpdmVIb3N0ID0gKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Q7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ+aJk+W8gOWFpeWPo+mdouadvycsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm9wZW4oKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWZsb2F0JywgbmFtZTogJ+WBnOmdoO+8mua1rueqlycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2Zsb2F0JykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3puagj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2xlZnQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+agj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3JpZ2h0JykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS10YWInLCBuYW1lOiAn5YGc6Z2g77ya5qCH562+6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgndGFiJykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1ib3R0b20nLCBuYW1lOiAn5YGc6Z2g77ya5bqV5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnYm90dG9tJykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1pc2xhbmQnLCBuYW1lOiAn5YGc6Z2g77ya54G15Yqo5bKbJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnaXNsYW5kJykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLWxlZnQnLCBuYW1lOiAn5YGc6Z2g77ya5bem6LS06L65JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnZWRnZS1sZWZ0JykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+i0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtcmlnaHQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXJpYmJvbicsIG5hbWU6ICflgZzpnaDvvJrlm77moIfljLonLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdyaWJib24nKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXN0YXR1c2JhcicsIG5hbWU6ICflgZzpnaDvvJrnirbmgIHmoI8nLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdzdGF0dXNiYXInKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWhlYWRlcicsIG5hbWU6ICflgZzpnaDvvJrpobXnnInlm77moIcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdoZWFkZXInKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdkdXBsaWNhdGUtY29weScsXG4gICAgICBuYW1lOiAn5aSN5Yi25b2T5YmN6Z2i5p2/JyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmR1cGxpY2F0ZUNvcHkodGhpcy5hY3RpdmVJZCksXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnbmV3LWNvcHknLFxuICAgICAgbmFtZTogJ+aWsOW7uuepuueZvemdouadvycsXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xuICAgICAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlQ29weSgpO1xuICAgICAgICBuZXcgTm90aWNlKGDlt7LmlrDlu7rjgIwke3J0LmRhdGEubmFtZX3jgI1gKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnbmV4dC1jb3B5JyxcbiAgICAgIG5hbWU6ICfliIfmjaLkuIvkuIDkuKrpnaLmnb8nLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgaWRzID0gWy4uLnRoaXMuY29waWVzLmtleXMoKV07XG4gICAgICAgIGlmICghaWRzLmxlbmd0aCkgcmV0dXJuO1xuICAgICAgICBjb25zdCBpID0gaWRzLmluZGV4T2YodGhpcy5hY3RpdmVJZCk7XG4gICAgICAgIGNvbnN0IG5leHQgPSBpZHNbKGkgKyAxKSAlIGlkcy5sZW5ndGhdO1xuICAgICAgICB0aGlzLnNldEFjdGl2ZUNvcHkobmV4dCk7XG4gICAgICAgIHRoaXMuY29waWVzLmdldChuZXh0KT8uaG9zdC5vcGVuKCk7XG4gICAgICAgIG5ldyBOb3RpY2UoYOW9k+WJjemdouadv++8miR7dGhpcy5jb3B5TmFtZShuZXh0KX1gKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnYWRkLWVudHJ5JyxcbiAgICAgIG5hbWU6ICfmt7vliqDlhoXlrrnlhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuQWRkKCksXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnYWRkLWZpbGUtZW50cnknLFxuICAgICAgbmFtZTogJ+a3u+WKoOaWh+S7tuS4uuWFpeWPoycsXG4gICAgICBjYWxsYmFjazogKCkgPT4gdGhpcy5waWNrRmlsZUZvckVudHJ5KCksXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnYWRkLWN1cnJlbnQtbm90ZScsXG4gICAgICBuYW1lOiAn5oqK5b2T5YmN56yU6K6w5re75Yqg5Li65YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpO1xuICAgICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XG4gICAgICAgICAgbmV3IE5vdGljZSgn5YWI5omT5byA5LiA56+H56yU6K6wJyk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuQWRkRm9yUGF0aChmaWxlLnBhdGgpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdyZXNjYW4tZW50cmllcycsXG4gICAgICBuYW1lOiAn6YeN5paw5omr5o+P5YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IG4gPSB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICAgICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XG4gICAgICB9LFxuICAgIH0pO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmlbDmja4gLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIGdldERhdGEoKTogUGx1Z2luRGF0YSB7XG4gICAgcmV0dXJuIHRoaXMuZGF0YTtcbiAgfVxuXG4gIC8qKiDpu5jorqTlvaLmgIHvvJrlj6rlhrPlrprjgIzkuIvmrKHmiZPlvIDjgI3okL3lnKjlk6rvvIzliIfov4fljrvlkI7ku43lj6/nlKjpobbpg6jmqKrmnaDmlLkgKi9cbiAgZ2V0IGRlZmF1bHRGb3JtKCk6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0JyB7XG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEuZGVmYXVsdEZvcm07XG4gICAgcmV0dXJuIHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJyB8fCB2YWx1ZSA9PT0gJ2xhc3QnID8gdmFsdWUgOiAnbGFzdCc7XG4gIH1cblxuICBzZXREZWZhdWx0Rm9ybSh2YWx1ZTogJ2Zsb2F0JyB8ICdib3R0b20nIHwgJ2xhc3QnKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhLmRlZmF1bHRGb3JtID0gdmFsdWU7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICBpZiAodmFsdWUgPT09ICdmbG9hdCcgfHwgdmFsdWUgPT09ICdib3R0b20nKSB0aGlzLnBsYWNlQ29weSh0aGlzLmFjdGl2ZUlkLCB2YWx1ZSk7XG4gIH1cblxuICAvKiog57yp55Wl5b2i5oCB77ya6LS06L655p2h5piv5ZCm5oKs5YGc5bGV5byA77yb5YWz5o6J5ZCO5Y+q6IO954K55byAICovXG4gIGdldCBob3ZlckV4cGFuZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5kYXRhLmhvdmVyRXhwYW5kICE9PSBmYWxzZTtcbiAgfVxuXG4gIHNldEhvdmVyRXhwYW5kKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhLmhvdmVyRXhwYW5kID0gdmFsdWU7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIC8qKiDph43lkK/lkI7mmK/lkKbmgaLlpI3mta7nqpfokL3ngrnkuI7lsLrlr7ggKi9cbiAgZ2V0IHJlc3RvcmVGbG9hdCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5kYXRhLnJlc3RvcmVGbG9hdCAhPT0gZmFsc2U7XG4gIH1cblxuICBzZXRSZXN0b3JlRmxvYXQodmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEucmVzdG9yZUZsb2F0ID0gdmFsdWU7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c77yb5YWz5o6J5ZCO5pe26Ze057q/5LiN5YaN5aKe6ZW/77yM5pen6K6w5b2V5L+d55WZICovXG4gIGdldCByZWNvcmRUaW1lbGluZSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5kYXRhLnJlY29yZFRpbWVsaW5lICE9PSBmYWxzZTtcbiAgfVxuXG4gIHNldFJlY29yZFRpbWVsaW5lKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhLnJlY29yZFRpbWVsaW5lID0gdmFsdWU7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIGlmICh2YWx1ZSkgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcbiAgfVxuXG4gIC8qKiDml7bpl7Tnur/kv53nlZnojIPlm7TvvIjlpKnvvIkgKi9cbiAgZ2V0IHRpbWVsaW5lRGF5cygpOiA3IHwgMzAgfCA5MCB7XG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEudGltZWxpbmVEYXlzO1xuICAgIHJldHVybiB2YWx1ZSA9PT0gNyB8fCB2YWx1ZSA9PT0gOTAgPyB2YWx1ZSA6IDMwO1xuICB9XG5cbiAgc2V0VGltZWxpbmVEYXlzKHZhbHVlOiA3IHwgMzAgfCA5MCk6IHZvaWQge1xuICAgIHRoaXMuZGF0YS50aW1lbGluZURheXMgPSB2YWx1ZTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIHZvaWQgdGhpcy5yZWZyZXNoQmVoYXZpb3IodHJ1ZSk7XG4gIH1cblxuICBjbGVhclRpbWVsaW5lKCk6IHZvaWQge1xuICAgIHRoaXMuZGF0YS5yZWNlbnQgPSBbXTtcbiAgICAvLyDooYzkuLrmtYHmmK8gYnog55qE5pWw5o2u77yM5LiN5Yig77yb5Y+q5oqK44CM5q2k5Yi75LmL5YmN44CN55qE5LuO5pys6Z2i5p2/6ZqQ6JeP77yM5LmL5ZCO5paw5Yqo5L2c54Wn5bi45Ye6546wXG4gICAgdGhpcy5kYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gRGF0ZS5ub3coKTtcbiAgICB0aGlzLmJlaGF2aW9yVGltZWxpbmUgPSBbXTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcbiAgfVxuXG4gIC8qKiDorr7nva7pobXlvIDlhbPvvJrmiafooYzohJrmnKzliY3opoHkuI3opoHnoa7orqQgKi9cbiAgc2V0Q29uZmlybVNjcmlwdHModmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEuY29uZmlybVNjcmlwdHMgPSB2YWx1ZTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBub3JtYWxpemVEYXRhKHJhdzogUGx1Z2luRGF0YSk6IFBsdWdpbkRhdGEge1xuICAgIGNvbnN0IGRhdGE6IFBsdWdpbkRhdGEgPSAocmF3ICYmIHR5cGVvZiByYXcgPT09ICdvYmplY3QnKSA/IHJhdyA6IHt9O1xuICAgIGNvbnN0IGNvcGllczogQ29weURhdGFbXSA9IFtdO1xuICAgIGlmIChBcnJheS5pc0FycmF5KGRhdGEuY29waWVzKSkge1xuICAgICAgZm9yIChjb25zdCBpdGVtIG9mIGRhdGEuY29waWVzKSB7XG4gICAgICAgIGlmICghaXRlbSB8fCB0eXBlb2YgaXRlbS5pZCAhPT0gJ3N0cmluZycgfHwgIWl0ZW0uaWQpIGNvbnRpbnVlO1xuICAgICAgICBjb3BpZXMucHVzaCh7XG4gICAgICAgICAgaWQ6IGl0ZW0uaWQsXG4gICAgICAgICAgbmFtZTogU3RyaW5nKGl0ZW0ubmFtZSB8fCAn6Z2i5p2/JyksXG4gICAgICAgICAga2luZDogdHlwZW9mIGl0ZW0ua2luZCA9PT0gJ3N0cmluZycgPyBpdGVtLmtpbmQgOiAnZmxvYXQnLFxuICAgICAgICAgIGZsb2F0OiBpdGVtLmZsb2F0ICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0LngpICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0LnkpXG4gICAgICAgICAgICA/IHsgeDogaXRlbS5mbG9hdC54LCB5OiBpdGVtLmZsb2F0LnkgfVxuICAgICAgICAgICAgOiBudWxsLFxuICAgICAgICAgIGZsb2F0U2l6ZTogaXRlbS5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGl0ZW0uZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0U2l6ZS5oKVxuICAgICAgICAgICAgPyB7IHc6IGl0ZW0uZmxvYXRTaXplLncsIGg6IGl0ZW0uZmxvYXRTaXplLmggfVxuICAgICAgICAgICAgOiBudWxsLFxuICAgICAgICAgIGhpZGRlbjogQXJyYXkuaXNBcnJheShpdGVtLmhpZGRlbikgPyBpdGVtLmhpZGRlbi5tYXAoU3RyaW5nKSA6IFtdLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKCFjb3BpZXMubGVuZ3RoKSB7XG4gICAgICBjb3BpZXMucHVzaCh7XG4gICAgICAgIGlkOiAnbWFpbicsXG4gICAgICAgIG5hbWU6ICfkuLvpnaLmnb8nLFxuICAgICAgICBraW5kOiB0eXBlb2YgZGF0YS5raW5kID09PSAnc3RyaW5nJyA/IGRhdGEua2luZCA6ICdmbG9hdCcsXG4gICAgICAgIGZsb2F0OiBkYXRhLmZsb2F0ICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LngpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LnkpXG4gICAgICAgICAgPyB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH1cbiAgICAgICAgICA6IG51bGwsXG4gICAgICAgIGZsb2F0U2l6ZTogZGF0YS5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxuICAgICAgICAgID8geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH1cbiAgICAgICAgICA6IG51bGwsXG4gICAgICAgIGhpZGRlbjogQXJyYXkuaXNBcnJheShkYXRhLmhpZGRlbikgPyBkYXRhLmhpZGRlbi5tYXAoU3RyaW5nKSA6IFtdLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGRhdGEuY29waWVzID0gY29waWVzO1xuICAgIGRhdGEuY3VzdG9tID0gQXJyYXkuaXNBcnJheShkYXRhLmN1c3RvbSkgPyBkYXRhLmN1c3RvbS5maWx0ZXIoKGUpID0+IGUgJiYgZS5pZCAmJiBlLm5hbWUgJiYgZS50YXJnZXQpIDogW107XG4gICAgZGF0YS5yZWNlbnQgPSBBcnJheS5pc0FycmF5KGRhdGEucmVjZW50KVxuICAgICAgPyBkYXRhLnJlY2VudFxuICAgICAgICAuZmlsdGVyKChyKSA9PiByICYmIHR5cGVvZiByLmlkID09PSAnc3RyaW5nJyAmJiBOdW1iZXIuaXNGaW5pdGUoci5hdCkpXG4gICAgICAgIC5zbGljZSgwLCAxNilcbiAgICAgICAgLm1hcCgocikgPT4gKHsgaWQ6IHIuaWQsIGF0OiByLmF0IH0pKVxuICAgICAgOiBbXTtcbiAgICBkYXRhLmNvbmZpcm1TY3JpcHRzID0gZGF0YS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2U7XG4gICAgZGF0YS5kZWZhdWx0Rm9ybSA9IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdmbG9hdCcgfHwgZGF0YS5kZWZhdWx0Rm9ybSA9PT0gJ2JvdHRvbScgfHwgZGF0YS5kZWZhdWx0Rm9ybSA9PT0gJ2xhc3QnXG4gICAgICA/IGRhdGEuZGVmYXVsdEZvcm1cbiAgICAgIDogJ2xhc3QnO1xuICAgIGRhdGEuaG92ZXJFeHBhbmQgPSBkYXRhLmhvdmVyRXhwYW5kICE9PSBmYWxzZTtcbiAgICBkYXRhLnJlc3RvcmVGbG9hdCA9IGRhdGEucmVzdG9yZUZsb2F0ICE9PSBmYWxzZTtcbiAgICBkYXRhLnJlY29yZFRpbWVsaW5lID0gZGF0YS5yZWNvcmRUaW1lbGluZSAhPT0gZmFsc2U7XG4gICAgZGF0YS50aW1lbGluZURheXMgPSBkYXRhLnRpbWVsaW5lRGF5cyA9PT0gNyB8fCBkYXRhLnRpbWVsaW5lRGF5cyA9PT0gOTAgPyBkYXRhLnRpbWVsaW5lRGF5cyA6IDMwO1xuICAgIGRhdGEuZW50cnlPcmRlciA9IEFycmF5LmlzQXJyYXkoZGF0YS5lbnRyeU9yZGVyKVxuICAgICAgPyBbLi4ubmV3IFNldChkYXRhLmVudHJ5T3JkZXIuZmlsdGVyKChpZCkgPT4gdHlwZW9mIGlkID09PSAnc3RyaW5nJyAmJiBpZCkpXVxuICAgICAgOiBbXTtcbiAgICBkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gdHlwZW9mIGRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0KVxuICAgICAgPyBkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0XG4gICAgICA6IDA7XG4gICAgZGF0YS5hY3RpdmUgPSB0eXBlb2YgZGF0YS5hY3RpdmUgPT09ICdzdHJpbmcnICYmIGNvcGllcy5zb21lKChjKSA9PiBjLmlkID09PSBkYXRhLmFjdGl2ZSlcbiAgICAgID8gZGF0YS5hY3RpdmVcbiAgICAgIDogY29waWVzWzBdLmlkO1xuICAgIHJldHVybiBkYXRhO1xuICB9XG5cbiAgcHJpdmF0ZSBzY2hlZHVsZVNhdmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcbiAgICB0aGlzLnNhdmVUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcbiAgICAgIHRoaXMuZmx1c2hEYXRhKCk7XG4gICAgfSwgMjAwKTtcbiAgfVxuXG4gIHByaXZhdGUgZmx1c2hEYXRhKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgfVxuICAgIGlmICh0aGlzLmNvcGllcy5zaXplKSB7XG4gICAgICB0aGlzLmRhdGEuY29waWVzID0gWy4uLnRoaXMuY29waWVzLnZhbHVlcygpXS5tYXAoKHJ0KSA9PiBydC5kYXRhKTtcbiAgICAgIHRoaXMuZGF0YS5hY3RpdmUgPSB0aGlzLmFjdGl2ZUlkO1xuICAgIH1cbiAgICBkZWxldGUgdGhpcy5kYXRhLmtpbmQ7XG4gICAgZGVsZXRlIHRoaXMuZGF0YS5mbG9hdDtcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0U2l6ZTtcbiAgICBkZWxldGUgdGhpcy5kYXRhLmhpZGRlbjtcbiAgICB2b2lkIHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKS5jYXRjaCgoZSkgPT4gY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOS/neWtmOaVsOaNruWksei0pScsIGUpKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWo5bGA5qGlIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIGluc3RhbGxCcmlkZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgYnJpZGdlOiBCekhvbWVCcmlkZ2UgPSB7XG4gICAgICB2ZXJzaW9uOiAxLFxuICAgICAgcmVnaXN0ZXI6IChlbnRyeTogQnpIb21lRW50cnkpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS5yZWdpc3RlcihlbnRyeSk7XG4gICAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgICB9LFxuICAgICAgdW5yZWdpc3RlcjogKGlkOiBzdHJpbmcpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyKGlkKTtcbiAgICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgIH0sXG4gICAgICB1bnJlZ2lzdGVyT3duZXI6IChvd25lcjogc3RyaW5nKSA9PiB7XG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlckJ5T3duZXIob3duZXIpO1xuICAgICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgICAgfSxcbiAgICAgIGxpc3Q6ICgpID0+IHRoaXMucmVnaXN0cnkubGlzdCgpLFxuICAgICAgb3BlbjogKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Qub3BlbigpLFxuICAgIH07XG4gICAgKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSA9IGJyaWRnZTtcbiAgfVxufVxuXG4vKiAtLS0tLS0tLS0tLS0tLS0tIOWRveS7pOetieW+hSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbmludGVyZmFjZSBDb21tYW5kc0xpa2Uge1xuICBjb21tYW5kcz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bjtcbn1cblxuZnVuY3Rpb24gY29tbWFuZFJlYWR5KGFwcDogdW5rbm93biwgaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCBjb21tYW5kcyA9IChhcHAgYXMgeyBjb21tYW5kcz86IENvbW1hbmRzTGlrZSB9KT8uY29tbWFuZHM/LmNvbW1hbmRzO1xuICByZXR1cm4gISFjb21tYW5kcyAmJiBPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5LmNhbGwoY29tbWFuZHMsIGlkKTtcbn1cblxuZnVuY3Rpb24gc2xlZXAobXM6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgbXMpKTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gd2FpdEZvckNvbW1hbmQoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBkZWFkbGluZSA9IERhdGUubm93KCkgKyB0aW1lb3V0TXM7XG4gIGRvIHtcbiAgICBpZiAoY29tbWFuZFJlYWR5KGFwcCwgaWQpKSByZXR1cm4gdHJ1ZTtcbiAgICBhd2FpdCBzbGVlcCgyMDApO1xuICB9IHdoaWxlIChEYXRlLm5vdygpIDwgZGVhZGxpbmUpO1xuICByZXR1cm4gY29tbWFuZFJlYWR5KGFwcCwgaWQpO1xufVxuIiwgIi8qKlxuICogYnog5YaF5a656aaW6aG155qE44CM5Z+f5aSW6KeC6KGo44CN77ya5ZG95LukIGlkIOKGkiDlkI3lrZcgLyDlk4HniYzoibIgLyDmjpLkvY3jgIJcbiAqXG4gKiDov5nmmK8qKuWPquivu+eahOinhuinieWvuem9kOihqCoq77yM5LiN5piv5Lia5Yqh5pWw5o2u77yaXG4gKiDpgJrnlKjlhaXlj6PmnKzouqvkuI3mib/ovb3ku7vkvZXln5/nmoTnn6Xor4bvvIzkvYbml6LnhLbopoHmsYLjgIzmta7nqpflkowgYnog6aaW6aG16ZW/5b6X5LiA5qC344CN77yMXG4gKiDln5/lkI3jgIHln5/oibLjgIHooYzluo/lsLHlv4XpobvkuI4gYnog6aaW6aG177yIc3JjL2hvbWUvc2hhcmVkLnRzIOeahCBET01BSU5TIC8gRE9NQUlOX0RPVO+8ieWQjOa6kO+8jFxuICog5ZCm5YiZ5ZCM5LiA5Lu954mI5byP5LiL5Lya5piv5LiA54mH6buR5Zu+5qCH44CB5ou86Z+z5bqP44CB5ZKM5bim5o+S5Lu25YmN57yA55qE6KGM5ZCN44CCXG4gKlxuICog6KGo5aSW55qE5ZG95Luk54Wn5pS277yM6JC95Zyo5pyr5bC+44CB55So5Lit5oCn6Imy4oCU4oCUYnog5Lul5ZCO5Yqg5Z+f5LiN6ZyA6KaB5pS56L+Z6YeM5Lmf5LiN5Lya5ryP5YWl5Y+j44CCXG4gKi9cblxuZXhwb3J0IGludGVyZmFjZSBLbm93bkVudHJ5IHtcbiAgLyoqIOaYvuekuuWQje+8iGJ6IOmmlumhteWPo+W+hO+8muWOu+aOieWRveS7pOWQjemHjOeahOOAjGJ6IMK3IOOAjeWJjee8gOS4juOAjOiuoeWIki/pnaLmnb/jgI3ov5nnsbvlkI7nvIDvvIkgKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiog5ZOB54mM6Imy77yIYnog6aaW6aG1IERPTUFJTl9ET1Qg5ZCM5YC877yJICovXG4gIGNvbG9yOiBzdHJpbmc7XG4gIC8qKiDmjpLkvY3vvIhieiDpppbpobUgRE9NQUlOUyDmlbDnu4Tpobrluo8gw5cxMO+8iSAqL1xuICBvcmRlcjogbnVtYmVyO1xufVxuXG4vKiog5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu255qEIGlkIOKGkiDmjpLkvY3vvIjkuI4gYnog6aaW6aG15oqK6K+75LmmL+WkjeS5oC/orrDotKbmnKzlpLnlnKjln5/kuK3pl7TnmoTkvY3nva7kuIDoh7TvvIkgKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05fT1JERVI6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7XG4gICdiei1yZWFkZXInOiA0MCxcbiAgJ2J6LXJldmlldyc6IDUwLFxuICAnYnotYmlsbCc6IDgwLFxufTtcblxuZXhwb3J0IGNvbnN0IEtOT1dOX0VOVFJJRVM6IFJlY29yZDxzdHJpbmcsIEtub3duRW50cnk+ID0ge1xuICAnYnotZGlhcnktb3Blbic6IHsgbmFtZTogJ+aXpeiusOacrCcsIGNvbG9yOiAnI2U2NzM0MScsIG9yZGVyOiAxMCB9LFxuICAnYnotbWVtby1vcGVuJzogeyBuYW1lOiAn5aSH5b+Y5b2VJywgY29sb3I6ICcjZTg1OTBjJywgb3JkZXI6IDIwIH0sXG4gICdiei1jaW5lbWEtb3Blbic6IHsgbmFtZTogJ+W9semZoicsIGNvbG9yOiAnI2U2OTUxZCcsIG9yZGVyOiAzMCB9LFxuICAnYnotcG9tb2Rvcm8tb3Blbic6IHsgbmFtZTogJ+eVquiMhOmSnycsIGNvbG9yOiAnI2U1NTM0YicsIG9yZGVyOiA2MCB9LFxuICAnYnotZmF2b3JpdGVzLW9wZW4nOiB7IG5hbWU6ICfmlLbol4/mnKwnLCBjb2xvcjogJyNmMGI0MjknLCBvcmRlcjogNzAgfSxcbiAgJ2J6LWNsaXBib29rLW9wZW4nOiB7IG5hbWU6ICfliarol4/mnKwnLCBjb2xvcjogJyMyZjllNWYnLCBvcmRlcjogOTAgfSxcbiAgJ2J6LXBlb3BsZS1vcGVuJzogeyBuYW1lOiAn6IS46LCxJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDEwMCB9LFxuICAnYnota25vd2xlZGdlLW9wZW4nOiB7IG5hbWU6ICfnn6Xor4bnm5InLCBjb2xvcjogJyNjMjU1OWQnLCBvcmRlcjogMTEwIH0sXG4gICdiei1ib29rc2hlbGYtb3Blbic6IHsgbmFtZTogJ+S5puW6kycsIGNvbG9yOiAnIzNkN2JkNicsIG9yZGVyOiAxMjAgfSxcbiAgJ2J6LWdhbWVzaGVsZi1vcGVuJzogeyBuYW1lOiAn5ri45oiP5bqTJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDEzMCB9LFxuICAnYnotc2Vjb25kYnJhaW4tb3Blbic6IHsgbmFtZTogJ+esrOS6jOWkp+iEkScsIGNvbG9yOiAnI2EzM2QyYScsIG9yZGVyOiAxNDAgfSxcbiAgJ2J6LWJlbG9uZ2luZ3Mtb3Blbic6IHsgbmFtZTogJ+W9kueJqeacrCcsIGNvbG9yOiAnIzQ1YTM1YycsIG9yZGVyOiAxNTAgfSxcbiAgJ2J6LWVuY3J5cHQtb3Blbic6IHsgbmFtZTogJ+S/nemZqeW6kycsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxNjAgfSxcbiAgJ2J6LXBhc3N3b3JkLXZhdWx0LW9wZW4nOiB7IG5hbWU6ICflr4bnoIHmnKwnLCBjb2xvcjogJyNjOWEyMjcnLCBvcmRlcjogMTcwIH0sXG4gICdiei1kb2NrLW9wZW4nOiB7IG5hbWU6ICflt6XlhbflnZ4nLCBjb2xvcjogJyM1YzdjOWEnLCBvcmRlcjogMTgwIH0sXG4gICdiei1zZXR0aW5ncy1wYW5lbC1vcGVuJzogeyBuYW1lOiAn6K6+572uJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDE5MCB9LFxufTtcblxuLyoqXG4gKiDkuI7lhoXnva7lhaXlj6PlkIzkuYnnmoQgYnog5ZG95Luk77ya5pS25LqG5Lya5Ye6546w5Lik6KGM5ZCM5ZCN5YWl5Y+j77yI5YaF572u55qE44CM5aSN5Lmg44CN5LiO5aSW6YOo55qEXG4gKiDjgIzlpI3kuaDorqHliJLjgI3mmK/lkIzkuIDku7bkuovvvInvvIzmlYXlnKjlj5HnjrDpmLbmrrXot7Pov4fjgIJcbiAqL1xuZXhwb3J0IGNvbnN0IFNLSVBfQ09NTUFORFM6IFJlYWRvbmx5U2V0PHN0cmluZz4gPSBuZXcgU2V0KFsnYnotcmV2aWV3LW9wZW4nXSk7XG5cbi8qKiDooajlpJblkb3ku6TnmoTokL3kvY3vvJrpg73mjpLlnKjlhoXnva7kuI7lt7Lnn6Xln5/kuYvlkI7vvIzlvbzmraTkv53mjIHlkb3ku6Tooajpobrluo8gKi9cbmV4cG9ydCBjb25zdCBGQUxMQkFDS19PUkRFUiA9IDkwMDtcblxuZXhwb3J0IGZ1bmN0aW9uIGtub3duT2YoaWQ6IHN0cmluZyk6IEtub3duRW50cnkgfCB1bmRlZmluZWQge1xuICByZXR1cm4gS05PV05fRU5UUklFU1tpZF07XG59XG4iLCAiLyoqXG4gKiDlhaXlj6Pms6jlhozooajvvJpIb21lIOS4jeWGhee9ruS7u+S9leWfn++8jOWPquaUtuOAjOWIq+S6uue7meeahOWFpeWPo+OAjeOAglxuICpcbiAqIOS4pOS4quadpea6kO+8mlxuICogIDEuIOiHquWKqOWPkeeOsOKAlOKAlOWQr+WKqOaXtuaJq+S4gOmBjSBPYnNpZGlhbiDlkb3ku6TooajvvIzmiorlkITmj5Lku7bms6jlhoznmoQgYCotb3BlbmAg57G75ZG95LukXG4gKiAgICAg77yIYnog55qE5Z+f5YWl5Y+j5bCx5piv6L+Z5qC35p2l55qE77yMYGJ6LWRpYXJ5LW9wZW5gIOi/meenjeaJgeW5s+WGmeazleS5n+iupO+8ieaUtuaIkOWFpeWPo++8m1xuICogIDIuIOS4u+WKqOazqOWGjOKAlOKAlOWFtuS7luaPkuS7tumAmui/h+WFqOWxgOahpSBgd2luZG93LmJ6SG9tZS5yZWdpc3RlciguLi4pYCDmioroh6rlt7HnmoTlhaXlj6NcbiAqICAgICDvvIjlm77moIcgLyDlkI3np7AgLyDlkb3ku6TmiJblm57osIPvvInkuqTnu5kgSG9tZeOAglxuICpcbiAqIOazqOWGjOihqOWPqueuoeOAjOaUtuOAje+8jOS4jeeisCBET03vvJvorrDkuI3kvY/jgIznlKjmiLfpmpDol4/kuoblk6rkupvjgI3nlLHmj5Lku7bmlbDmja7lsYLotJ/otKPjgIJcbiAqL1xuXG5pbXBvcnQgeyBGQUxMQkFDS19PUkRFUiwgU0tJUF9DT01NQU5EUywga25vd25PZiB9IGZyb20gJy4va25vd24nO1xuXG5leHBvcnQgdHlwZSBFbnRyeVRhcmdldEtpbmQgPVxuICB8ICdjb21tYW5kJ1xuICB8ICdub3RlJ1xuICB8ICdmaWxlJ1xuICB8ICdpbWFnZSdcbiAgfCAndmlkZW8nXG4gIHwgJ2F1ZGlvJ1xuICB8ICdsaW5rJ1xuICB8ICdzY3JpcHQnO1xuXG4vKiog54K55Ye75YWl5Y+j5ZCO5Y675ZOq77ya5ZG95Luk44CB5bqT5YaF5paH5Lu244CB5aSW6ZO+5oiW5LiA5q616ISa5pysICovXG5leHBvcnQgaW50ZXJmYWNlIEVudHJ5VGFyZ2V0IHtcbiAga2luZDogRW50cnlUYXJnZXRLaW5kO1xuICAvKiogY29tbWFuZCDnlKggKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOW6k+WGheaWh+S7tu+8iG5vdGUvZmlsZS9pbWFnZS92aWRlby9hdWRpby9zY3JpcHTvvInnlKjvvIzot6/lvoTnm7jlr7nlupPmoLkgKi9cbiAgcGF0aD86IHN0cmluZztcbiAgLyoqIGxpbmsg55SoICovXG4gIHVybD86IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCekhvbWVFbnRyeSB7XG4gIC8qKiDllK/kuIAgaWTvvIjoh6rliqjlj5HnjrDnlKjlkb3ku6QgaWTvvJvlpJbpg6jms6jlhoznlKjlr7nmlrnnu5nnmoQgaWTvvIkgKi9cbiAgaWQ6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICAvKiogbHVjaWRlIOWbvuagh+WQje+8m+e8uuecgSBib3ggKi9cbiAgaWNvbj86IHN0cmluZztcbiAgLyoqIOWbvuagh+minOiJsu+8iGJ6IOmmlumhteaMieWfn+iJsuedgOiJsu+8m+e8uuecgee0q++8iSAqL1xuICBjb2xvcj86IHN0cmluZztcbiAgLyoqIOWJr+agh+mimO+8muS4gOWPpeivneivtOi/meS4quWFpeWPo+aYr+W5suWYm+eahCAqL1xuICBkZXNjPzogc3RyaW5nO1xuICAvKiog54K55Ye75omn6KGM55qE5ZG95LukIGlk77yI5LiOIHJ1biDkuozpgInkuIDvvJvpg73mnInml7bkvJjlhYggcnVu77yJICovXG4gIGNvbW1hbmQ/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlm57osIPvvIjlkIzov5vnqIvmj5Lku7blj6/nm7TmjqXnu5nlh73mlbDvvIkgKi9cbiAgcnVuPzogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIC8qKiDlhoXlrrnlhaXlj6PvvJrlkb3ku6QgLyDnrJTorrAgLyDmlofku7YgLyDpk77mjqUgLyDohJrmnKzvvIjmnIkgdGFyZ2V0IOaXtuS8mOWFiOS6jiBjb21tYW5k77yJICovXG4gIHRhcmdldD86IEVudHJ5VGFyZ2V0O1xuICAvKiog5p2l5rqQ5qCH562+77yaYnogLyDmj5Lku7YgaWQgLyDmiYvliqggKi9cbiAgb3duZXI/OiBzdHJpbmc7XG4gIC8qKiDmjpLluo/mnYPph43vvIjlsI/nmoTlnKjliY3vvJvnvLrnnIHmjInlkI3np7DvvIkgKi9cbiAgb3JkZXI/OiBudW1iZXI7XG59XG5cbi8qKiDoh6rliqjlj5HnjrDml7bnmoTlkb3ku6TliKTlrprvvJrmj5Lku7bms6jlhoznmoTjgIzmiZPlvIDjgI3nsbvlkb3ku6TvvIjmoLjlv4Plkb3ku6TkuI3mlLbvvIkgKi9cbmZ1bmN0aW9uIGxvb2tzTGlrZUVudHJ5Q29tbWFuZChiYXJlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgaWYgKCEoYmFyZSA9PT0gJ29wZW4nIHx8IC8tb3BlbiQvLnRlc3QoYmFyZSkgfHwgL15vcGVuLS8udGVzdChiYXJlKSkpIHJldHVybiBmYWxzZTtcbiAgLy8g5oql5ZGKIC8g5YiG5p6QIC8g57uf6K6hIC8g57uD5LmgIOi/meexu+aYr+afkOS4quWfn+eahOWtkOWFpeWPo++8jOS4jeaYr+mmlumhteS4iueahOS4gOihjFxuICBpZiAoLyhefC0pKHF1aXp8cmVwb3J0fGFuYWx5c2lzfHN0YXRzfGNoZWNrdXB8Z3VpZGV8Y2hhbmdlbG9nfGhlbHB8c2FuZGJveHxhbm90aGVyKSgtfCQpL2kudGVzdChiYXJlKSkgcmV0dXJuIGZhbHNlO1xuICAvLyDorr7nva7pnaLmnb/mmK8gYnog6aaW6aG155qE5LiA6KGM77yM5YW25L2Z44CM6K6+572u44CN57G75ZG95Luk5LuN5piv5a2Q5YWl5Y+jXG4gIGlmICgvc2V0dGluZ3N8c2V0dXAvaS50ZXN0KGJhcmUpICYmIGJhcmUgIT09ICdzZXR0aW5ncy1wYW5lbC1vcGVuJykgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuLyoqIOWJpeaOieWRveS7pOWQjemHjOeahOaPkuS7tuWJjee8gO+8mmBieiDCtyDml6XorrDmnKxgIOKGkiBg5pel6K6w5pysYO+8jGBGb286IOaJk+W8gOKApmAg4oaSIGDmiZPlvIDigKZgICovXG5mdW5jdGlvbiBzdHJpcFByZWZpeChuYW1lOiBzdHJpbmcsIHByZWZpeDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgZXNjYXBlZCA9IHByZWZpeC5yZXBsYWNlKC9bLiorP14ke30oKXxbXFxdXFxcXF0vZywgJ1xcXFwkJicpO1xuICBjb25zdCBvdXQgPSBuYW1lLnJlcGxhY2UobmV3IFJlZ0V4cChgXlxcXFxzKiR7ZXNjYXBlZH1cXFxccypbwrc677yaXFxcXC1dXFxcXHMqYCwgJ2knKSwgJycpLnRyaW0oKTtcbiAgcmV0dXJuIG91dCB8fCBuYW1lO1xufVxuXG5leHBvcnQgY2xhc3MgRW50cnlSZWdpc3RyeSB7XG4gIHByaXZhdGUgZW50cmllcyA9IG5ldyBNYXA8c3RyaW5nLCBCekhvbWVFbnRyeT4oKTtcblxuICAvKiog5Li75Yqo5rOo5YaM77yI6YeN5aSNIGlkIOimhueblu+8m293bmVyIOWPr+eUqOS6juWIhue7hC/muIXnkIbvvIkgKi9cbiAgcmVnaXN0ZXIoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgaWYgKCFlbnRyeT8uaWQgfHwgIWVudHJ5Lm5hbWUpIHJldHVybjtcbiAgICB0aGlzLmVudHJpZXMuc2V0KGVudHJ5LmlkLCB7XG4gICAgICBpY29uOiAnYm94JyxcbiAgICAgIC4uLmVudHJ5LFxuICAgICAgb3duZXI6IGVudHJ5Lm93bmVyIHx8ICdleHRlcm5hbCcsXG4gICAgfSk7XG4gIH1cblxuICB1bnJlZ2lzdGVyKGlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmVudHJpZXMuZGVsZXRlKGlkKTtcbiAgfVxuXG4gIHVucmVnaXN0ZXJCeU93bmVyKG93bmVyOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IFtpZCwgZV0gb2YgWy4uLnRoaXMuZW50cmllc10pIHtcbiAgICAgIGlmIChlLm93bmVyID09PSBvd25lcikgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gICAgfVxuICB9XG5cbiAgaGFzKGlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzLmhhcyhpZCk7XG4gIH1cblxuICAvKiog5YWo6YOo5YWl5Y+j77yI5oyJIG9yZGVyIOaOku+8m+WQjCBvcmRlciDkv53mjIHms6jlhozpobrluo/vvIzkuI3lho3mjInlkI3lrZfph43mjpLvvIkgKi9cbiAgbGlzdCgpOiBCekhvbWVFbnRyeVtdIHtcbiAgICBjb25zdCBhbGwgPSBbLi4udGhpcy5lbnRyaWVzLnZhbHVlcygpXTtcbiAgICAvLyBBcnJheS5wcm90b3R5cGUuc29ydCDmmK/nqLPlrprmjpLluo/vvJpvcmRlciDnm7jlkIzljbPkv53mjIEgTWFwIOeahOaPkuWFpeW6j++8iD0gYnog5ZG95Luk6KGo55qE5rOo5YaM5bqP77yJXG4gICAgYWxsLnNvcnQoKGEsIGIpID0+IChhLm9yZGVyID8/IEZBTExCQUNLX09SREVSKSAtIChiLm9yZGVyID8/IEZBTExCQUNLX09SREVSKSk7XG4gICAgcmV0dXJuIGFsbDtcbiAgfVxuXG4gIC8qKiDkuI4gbGlzdCDlkIzkuYnvvIzorr7nva4v566h55CG55WM6Z2i55SoICovXG4gIGFsbCgpOiBCekhvbWVFbnRyeVtdIHtcbiAgICByZXR1cm4gdGhpcy5saXN0KCk7XG4gIH1cblxuICAvKipcbiAgICog5LuOIE9ic2lkaWFuIOWRveS7pOihqOiHquWKqOaUtuWFpeWPo+OAglxuICAgKiDlj6rmlLbjgIzlt7Loo4Xmj5Lku7bjgI3ms6jlhoznmoTjgIzmiZPlvIDjgI3nsbvlkb3ku6TvvIjmoLjlv4Plkb3ku6TnmoTliY3nvIDkuI3lnKjmj5Lku7bmuIXljZXph4zvvIzlpKnnhLbmjpLpmaTvvInvvIxcbiAgICog5bey5rOo5YaM55qE5ZCMIGlkIOS4jeimhueblu+8iOWklumDqOazqOWGjOS8mOWFiO+8ie+8m2BleGNsdWRlYCDph4znmoTlkb3ku6TvvIjlhoXnva7phY3lpZfmj5Lku7bvvInkuI3ph43lpI3mlLbjgIJcbiAgICpcbiAgICog5ZG95LukIGlkIOacieS4pOenjeWGmeazle+8jOmDveimgeiupO+8mlxuICAgKiAgIC0gYOaPkuS7tmlkOuWRveS7pGlkYO+8iE9ic2lkaWFuIOagh+WHhu+8ie+8m1xuICAgKiAgIC0gYOaPkuS7tmlkLeWRveS7pGlkYO+8iGJ6IOezu+eahOaJgeW5s+WGmeazle+8jOWmgiBgYnotZGlhcnktb3BlbmDvvInjgIJcbiAgICog5omB5bmz5YaZ5rOV5rKh5pyJ5YaS5Y+377yM5L2G56ys5LiA5q615LuN5piv5o+S5Lu2IGlk77yM5pWF5oyJ56ys5LiA5q615Y675o+S5Lu25riF5Y2V6YeM5qC444CCXG4gICAqL1xuICBkaXNjb3ZlcihhcHA6IHVua25vd24sIGV4Y2x1ZGU/OiBSZWFkb25seVNldDxzdHJpbmc+KTogbnVtYmVyIHtcbiAgICBjb25zdCBhID0gYXBwIGFzIHtcbiAgICAgIGNvbW1hbmRzPzogeyBjb21tYW5kcz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgICBwbHVnaW5zPzogeyBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9O1xuICAgIH07XG4gICAgY29uc3QgY29tbWFuZHMgPSBhPy5jb21tYW5kcz8uY29tbWFuZHM7XG4gICAgY29uc3QgbWFuaWZlc3RzID0gYT8ucGx1Z2lucz8ubWFuaWZlc3RzID8/IHt9O1xuICAgIGNvbnN0IHBsdWdpbklkcyA9IG5ldyBTZXQoT2JqZWN0LmtleXMobWFuaWZlc3RzKSk7XG4gICAgaWYgKCFjb21tYW5kcyB8fCB0eXBlb2YgY29tbWFuZHMgIT09ICdvYmplY3QnKSByZXR1cm4gMDtcbiAgICBsZXQgYWRkZWQgPSAwO1xuICAgIGxldCBmYWxsYmFjayA9IDA7XG4gICAgZm9yIChjb25zdCBbaWQsIHJhd10gb2YgT2JqZWN0LmVudHJpZXMoY29tbWFuZHMpKSB7XG4gICAgICBpZiAoZXhjbHVkZT8uaGFzKGlkKSkgY29udGludWU7XG4gICAgICBpZiAoU0tJUF9DT01NQU5EUy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGNtZCA9IHJhdyBhcyB7IG5hbWU/OiBzdHJpbmc7IGljb24/OiBzdHJpbmcgfSB8IG51bGw7XG4gICAgICBpZiAoIWNtZCB8fCB0eXBlb2YgY21kLm5hbWUgIT09ICdzdHJpbmcnKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHNlcCA9IGlkLmluZGV4T2YoJzonKTtcbiAgICAgIGxldCBwcmVmaXg6IHN0cmluZztcbiAgICAgIGxldCBiYXJlOiBzdHJpbmc7XG4gICAgICBpZiAoc2VwID4gMCkge1xuICAgICAgICBwcmVmaXggPSBpZC5zbGljZSgwLCBzZXApO1xuICAgICAgICBiYXJlID0gaWQuc2xpY2Uoc2VwICsgMSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBmbGF0ID0gL14oW2EtejAtOV0rKS0oLispJC8uZXhlYyhpZCk7XG4gICAgICAgIGlmICghZmxhdCkgY29udGludWU7XG4gICAgICAgIHByZWZpeCA9IGZsYXRbMV07XG4gICAgICAgIGJhcmUgPSBmbGF0WzJdO1xuICAgICAgfVxuICAgICAgaWYgKCFwbHVnaW5JZHMuaGFzKHByZWZpeCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHByZWZpeCA9PT0gJ2J6LWhvbWUnKSBjb250aW51ZTsgLy8g5LiN5pS26Ieq5bexXG4gICAgICBpZiAocHJlZml4ID09PSAnYnonICYmIGJhcmUgPT09ICdob21lLW9wZW4nKSBjb250aW51ZTsgLy8gYnog55qE5YaF5a656aaW6aG15LiOIEhvbWUg5ZCM5LmJ77yM5Yir5pS25oiQ5YWl5Y+jXG4gICAgICBpZiAoIWxvb2tzTGlrZUVudHJ5Q29tbWFuZChiYXJlKSkgY29udGludWU7XG4gICAgICBpZiAodGhpcy5lbnRyaWVzLmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qga25vd24gPSBrbm93bk9mKGlkKTtcbiAgICAgIHRoaXMucmVnaXN0ZXIoe1xuICAgICAgICBpZCxcbiAgICAgICAgbmFtZToga25vd24/Lm5hbWUgPz8gc3RyaXBQcmVmaXgoY21kLm5hbWUsIHByZWZpeCksXG4gICAgICAgIGljb246IGNtZC5pY29uIHx8ICdib3gnLFxuICAgICAgICBjb2xvcjoga25vd24/LmNvbG9yLFxuICAgICAgICAvLyDooajlpJblhaXlj6PmsqHmnInlj6/kv6HnmoTlia/popjvvIjlkb3ku6TlkI3lt7Lnu4/or7TkuobmmK/lubLku4DkuYjnmoTvvInvvIznlZnnqbrmr5TjgIzmnaXoh6ogYnrjgI3lubLlh4BcbiAgICAgICAgZGVzYzogJycsXG4gICAgICAgIGNvbW1hbmQ6IGlkLFxuICAgICAgICBvd25lcjogcHJlZml4LFxuICAgICAgICBvcmRlcjoga25vd24/Lm9yZGVyID8/IEZBTExCQUNLX09SREVSICsgZmFsbGJhY2srKyxcbiAgICAgIH0pO1xuICAgICAgYWRkZWQrKztcbiAgICB9XG4gICAgcmV0dXJuIGFkZGVkO1xuICB9XG59XG5cbi8qKiDlhajlsYDmoaXvvJrlhbbku5bmj5Lku7blnKggb25sb2FkIOmHjOaLv+WIsCBIb21lIOaPkuS7tuWunuS+i+WQjueUqCAqL1xuZXhwb3J0IGludGVyZmFjZSBCekhvbWVCcmlkZ2Uge1xuICB2ZXJzaW9uOiAxO1xuICByZWdpc3RlcihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkO1xuICB1bnJlZ2lzdGVyKGlkOiBzdHJpbmcpOiB2b2lkO1xuICB1bnJlZ2lzdGVyT3duZXIob3duZXI6IHN0cmluZyk6IHZvaWQ7XG4gIGxpc3QoKTogQnpIb21lRW50cnlbXTtcbiAgb3BlbigpOiB2b2lkO1xufVxuXG5leHBvcnQgY29uc3QgQlJJREdFX0tFWSA9ICdiekhvbWUnO1xuIiwgIi8qKlxuICog5YWl5Y+j6Z2i5p2/77yaSG9tZSDllK/kuIDnmoTlhoXlrrnlvaLmgIHigJTigJTkuIDlvKDjgIzlhaXlj6PmuIXljZXjgI3jgIJcbiAqXG4gKiDniYjlvI8gMToxIOWvuem9kCBkZXNpZ24vZm9ybXMtcHJvdG90eXBlLmh0bWzvvJpcbiAqICAg5aS06KGM77ya6L+RIDcg5aSp5ZGo5Y6GICsg5pel5pyfICsg5aSN5Yi2L+WFs+mXrVxuICogICDkuInmoI/vvJrlhaXlj6PvvIjlkKvku4rlpKnliqjpnZnvvIkvIOS7iuWkqeeZveWNoSAvIOacgOi/kSArIOW/q+aNt+aTjeS9nCArIOaoquadoOaPkOekuiArIOW9ouaAgeS4i+aLiVxuICogICDlrrnlmajmn6Xor6LvvJriiaQ3Nzkg5Lik5qCP77yI5pS25o6J55m95Y2h77yJ44CB4omkNTU5IOWNleWIl++8iOaUtuaOieWPs+agj++8jOW6lemDqOWHuuW9ouaAgeiDtuWbiu+8iVxuICpcbiAqIOexu+WQjee7n+S4gCBiemhtLSDliY3nvIDvvJpieiDpppbpobXkuZ/nlKggLmJ6LWhvbWUtKiDkuIDlpZfvvIzkuKTkuKrmj5Lku7blkIzml7blkK/nlKjml7blkIzlkI3kvJrkupLnm7hcbiAqIOimhueblu+8jOaVhei/memHjOWIu+aEj+S4jeWkjeeUqOWug+eahOexu+WQjeOAglxuICovXG5pbXBvcnQgeyBQbGF0Zm9ybSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuL3JlZ2lzdHJ5JztcblxuZXhwb3J0IGludGVyZmFjZSBQYW5lbFJlY2VudCB7XG4gIGVudHJ5OiBCekhvbWVFbnRyeTtcbiAgdGltZTogc3RyaW5nO1xufVxuXG4vKiog5pe26Ze057q/5LiA5p2h77ya5YWl5Y+j5ZCNICsg5Yqo5L2cICsg5pe26Ze077yb5Y+q6K6w5Yqo5L2c77yM5LiN5pCs5q2j5paHICovXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsVGltZWxpbmVJdGVtIHtcbiAgLyoqIOS7iuWkqSAvIOaYqOWkqSAvIDjmnIgxMuaXpe+8m+eUqOS6juWIhue7hOWwj+agh+mimCAqL1xuICBkYXk/OiBzdHJpbmc7XG4gIHRpbWU6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICB0aXRsZTogc3RyaW5nO1xuICBzdWI6IHN0cmluZztcbiAgY29sb3I/OiBzdHJpbmc7XG4gIC8qKiDljp/lp4vml7bpl7TmiLPvvIjlr7zlh7rnlKjvvJvmuLLmn5Plj6rorqQgZGF5L3RpbWXvvIkgKi9cbiAgYXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCB0eXBlIFF1aWNrS2luZCA9ICduZXcnIHwgJ3NlYXJjaCcgfCAnc2V0dGluZ3MnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsQXBpIHtcbiAgZW50cmllcygpOiBCekhvbWVFbnRyeVtdO1xuICBydW4oZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbiAgLyoqIOihjOWwvueBsOWtl++8muWklumDqOaPkuS7tueahOWuieijheeKtuaAgeS8mOWFiOS6juWJr+mimCAqL1xuICBiYWRnZT8oZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nO1xuICAvKiog6K+l6KGM5piv5ZCm54Gw5YyW77yI5aSW6YOo5o+S5Lu25rKh6KOF5aW977yJICovXG4gIGRpbT8oZW50cnk6IEJ6SG9tZUVudHJ5KTogYm9vbGVhbjtcbiAgLyoqIOS7iuWkqeacieWKqOmdme+8muW9qeeCueiQveiJsuOAgeiuoeWFpeOAjE4g5Liq5YWl5Y+j5LuK5aSp5pyJ5Yqo6Z2Z44CNICovXG4gIGhvdD8oZW50cnk6IEJ6SG9tZUVudHJ5KTogYm9vbGVhbjtcbiAgLyoqIOWktOmDqOWkjeWItumSru+8muWkjeWItuW9k+WJjemdouadv+WJr+acrCAqL1xuICBkdXBsaWNhdGU/KCk6IHZvaWQ7XG4gIC8qKiDlpLTpg6jlhbPpl63pkq4gKi9cbiAgY2xvc2U/KCk6IHZvaWQ7XG4gIC8qKiDlhaXlj6PliJfmoIfpopjlj7PkvqfnmoTliqDlj7cgKi9cbiAgYWRkPyhwYW5lbEVsOiBIVE1MRWxlbWVudCk6IHZvaWQ7XG4gIC8qKiDlj7PkuIrop5Lpvb/ova7vvJrnurjmhJ/orr7nva7lsYIgKi9cbiAgc2V0dGluZ3M/KHBhbmVsRWw6IEhUTUxFbGVtZW50KTogdm9pZDtcbiAgLyoqIOacgOi/keaJk+W8gOi/h+eahOWFpeWPo++8iOacgOWkmiA0IOadoe+8iSAqL1xuICByZWNlbnQ/KCk6IFBhbmVsUmVjZW50W107XG4gIC8qKiDml7bpl7Tnur/vvIhMMiDliqjkvZznuqfvvInvvJvmsqHmnInmlbDmja7ml7bmmL7npLrnqbrmgIEgKi9cbiAgdGltZWxpbmU/KCk6IFBhbmVsVGltZWxpbmVJdGVtW107XG4gIC8qKiDml7bpl7Tnur/ohJrms6jnmoTmlbDmja7nuqfliKvvvJrmnInooYzkuLrmtYHlhpkgTDLvvIzlj6rmnInmnKzmnLrmiZPlvIDorrDlvZXlhpkgTDEgKi9cbiAgdGltZWxpbmVMZXZlbD8oKTogc3RyaW5nO1xuICAvKiog5pe26Ze057q/44CMTiDkuKrlhaXlj6PmnInliqjpnZnjgI3vvJrmnInooYzkuLrmtYHml7bmjInooYzkuLrmtYHph4znmoTln5/nrpcgKi9cbiAgdGltZWxpbmVIb3Q/KCk6IG51bWJlcjtcbiAgLyoqIOmdouadv+mUgOavgeWJje+8jOWuv+S4u+eUqOadpeaUtuaOieaMguWcqOWklumdoueahOe6uOaEn+WxgiAqL1xuICBkZXN0cm95PygpOiB2b2lkO1xuICAvKiog5Y+z5qCP5b+r5o235pON5L2cICovXG4gIHF1aWNrPyhraW5kOiBRdWlja0tpbmQpOiB2b2lkO1xuICAvKiog5Ymv5pys5ZCN77yI5b2i5oCB6I+c5Y2V6YeM5LiN5bGV56S677yM5L+d55WZ57uZ5a6/5Li777yJICovXG4gIGNvcHlOYW1lPzogc3RyaW5nO1xuICAvKiog5b2i5oCB5LiL5ouJ77ya55u05o6l5YiH5Yiw5Y+m5LiA56eN5a6/5Li7ICovXG4gIHBsYWNlPyhraW5kOiBzdHJpbmcpOiB2b2lkO1xufVxuXG5jb25zdCBTSEFQRVM6IEFycmF5PFtzdHJpbmcsIHN0cmluZ10+ID0gW1xuICBbJ2Zsb2F0JywgJ+a1rueqlyddLFxuICBbJ2xlZnQnLCAn5bem5qCP6aG1J10sXG4gIFsncmlnaHQnLCAn5Y+z5qCP6aG1J10sXG4gIFsndGFiJywgJ+agh+etvumhtSddLFxuICBbJ2JvdHRvbScsICflupXmoI8nXSxcbiAgWydpc2xhbmQnLCAn54G15Yqo5bKbJ10sXG4gIFsnZWRnZS1sZWZ0JywgJ+W3pui0tOi+uSddLFxuICBbJ2VkZ2UtcmlnaHQnLCAn5Y+z6LS06L65J10sXG4gIFsncmliYm9uJywgJ+Wbvuagh+WMuiddLFxuICBbJ3N0YXR1c2JhcicsICfnirbmgIHmoI8nXSxcbiAgWydoZWFkZXInLCAn6aG155yJ5Zu+5qCHJ10sXG5dO1xuXG4vKiog56e75Yqo56uv54q25oCB5qCPIC8gcmliYm9uIC8g6aG155yJIC8g5bqV5qCP6L+Z5Lqb5Y6f55Sf5a6/5Li75LiN5LiA5a6a5a2Y5Zyo77yM5Yir5oqK55So5oi36YCB6L+b55yL5LiN6KeB55qE5b2i5oCBICovXG5jb25zdCBNT0JJTEVfU0hBUEVTID0gbmV3IFNldChbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10pO1xuY29uc3Qgc2hhcGVzRm9yVWkgPSAoKTogQXJyYXk8W3N0cmluZywgc3RyaW5nXT4gPT4gKFxuICBQbGF0Zm9ybS5pc01vYmlsZSA/IFNIQVBFUy5maWx0ZXIoKFtraW5kXSkgPT4gTU9CSUxFX1NIQVBFUy5oYXMoa2luZCkpIDogU0hBUEVTXG4pO1xuXG4vKiog5LiOIGZvcm1zLXByb3RvdHlwZSDlkIzkuIDlpZcgMjDDlzIwIOe6v+aAp+Wbvuagh++8iOWGheiBlO+8jOmBv+WFjSBMdWNpZGUg5ZyG6KeSL+avlOS+i+S4jeWQjO+8iSAqL1xuY29uc3QgSUNPTlM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGZsb2F0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHJlY3QgeD1cIjYuMlwiIHk9XCI3LjRcIiB3aWR0aD1cIjcuNlwiIGhlaWdodD1cIjQuOFwiIHJ4PVwiMVwiLz4nLFxuICBsZWZ0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk04IDQuNXYxMVwiLz4nLFxuICByaWdodDogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMTIgNC41djExXCIvPicsXG4gIHRhYjogJzxyZWN0IHg9XCIzXCIgeT1cIjUuMlwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMC40XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMyA4LjZoMTRcIi8+PHBhdGggZD1cIk02LjIgOC42VjUuMlwiLz4nLFxuICBib3R0b206ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuNmgxNFwiLz4nLFxuICBpc2xhbmQ6ICc8cmVjdCB4PVwiNC4yXCIgeT1cIjMuNlwiIHdpZHRoPVwiMTEuNlwiIGhlaWdodD1cIjQuNlwiIHJ4PVwiMi4zXCIvPicsXG4gICdlZGdlLWxlZnQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk01LjYgOHY0XCIvPicsXG4gICdlZGdlLXJpZ2h0JzogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMTQuNCA4djRcIi8+JyxcbiAgcmliYm9uOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PGNpcmNsZSBjeD1cIjYuNlwiIGN5PVwiOC42XCIgcj1cIi44NVwiLz48Y2lyY2xlIGN4PVwiNi42XCIgY3k9XCIxMS40XCIgcj1cIi44NVwiLz4nLFxuICBzdGF0dXNiYXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuOGgxNFwiLz48cGF0aCBkPVwiTTEyLjQgMTUuMWgyLjZcIi8+JyxcbiAgaGVhZGVyOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk0zIDguMmgxNFwiLz48Y2lyY2xlIGN4PVwiMTQuNlwiIGN5PVwiNi4zXCIgcj1cIi44XCIvPicsXG4gIGJvb2s6ICc8cGF0aCBkPVwiTTUuMiAzLjRoOS4xYTEgMSAwIDAgMSAxIDF2MTEuMmExIDEgMCAwIDEtMSAxSDUuMmExIDEgMCAwIDEtMS0xVjQuNGExIDEgMCAwIDEgMS0xWlwiLz48cGF0aCBkPVwiTTguMSAzLjR2MTMuMlwiLz4nLFxuICBjYXJkczogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNS42XCIgd2lkdGg9XCIxMS4yXCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNNi4yIDMuNmg5LjVhMSAxIDAgMCAxIDEgMXY5LjVcIi8+PHBhdGggZD1cIk02LjQgOS4yaDVcIi8+JyxcbiAgd2FsbGV0OiAnPHBhdGggZD1cIk0zLjYgNi40YTIgMiAwIDAgMSAyLTJoOC43YTEgMSAwIDAgMSAxIDF2MS4yXCIvPjxyZWN0IHg9XCIzLjZcIiB5PVwiNi40XCIgd2lkdGg9XCIxMi44XCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMTIuNiAxMS4zaDMuOFwiLz4nLFxuICBwZW46ICc8cGF0aCBkPVwiTTEyLjkgMy43bDMuNCAzLjRMNy4yIDE2LjJsLTQgLjkuOS00WlwiLz4nLFxuICBtZW1vOiAnPHJlY3QgeD1cIjRcIiB5PVwiMy42XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03LjIgNy40aDUuNk03LjIgMTAuNGg0LjJcIi8+JyxcbiAgc2hlbGY6ICc8cGF0aCBkPVwiTTQgMy44djEyLjRNOC42IDMuOHYxMi40TTEzLjIgMy44djEyLjRcIi8+PHBhdGggZD1cIk0zIDE2LjZoMTRcIi8+JyxcbiAgZmlsbTogJzxyZWN0IHg9XCIzLjRcIiB5PVwiNC42XCIgd2lkdGg9XCIxMy4yXCIgaGVpZ2h0PVwiMTAuOFwiIHJ4PVwiMlwiLz48cGF0aCBkPVwiTTcgNC42djEwLjhNMTMgNC42djEwLjhNMy40IDEwaDEzLjJcIi8+JyxcbiAgY29weTogJzxyZWN0IHg9XCI3XCIgeT1cIjdcIiB3aWR0aD1cIjlcIiBoZWlnaHQ9XCI5XCIgcng9XCIxLjZcIi8+PHBhdGggZD1cIk0xMyA3VjUuNkExLjYgMS42IDAgMCAwIDExLjQgNEg1LjZBMS42IDEuNiAwIDAgMCA0IDUuNnY1LjhBMS42IDEuNiAwIDAgMCA1LjYgMTNIN1wiLz4nLFxuICB4OiAnPHBhdGggZD1cIk01IDVsMTAgMTBNMTUgNUw1IDE1XCIvPicsXG4gIHBsdXM6ICc8cGF0aCBkPVwiTTEwIDQuNXYxMU00LjUgMTBoMTFcIi8+JyxcbiAgc2VhcmNoOiAnPGNpcmNsZSBjeD1cIjlcIiBjeT1cIjlcIiByPVwiNVwiLz48cGF0aCBkPVwiTTEyLjggMTIuOGwzLjYgMy42XCIvPicsXG4gIG1vcmU6ICc8Y2lyY2xlIGN4PVwiNVwiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjE1XCIgY3k9XCIxMFwiIHI9XCIxXCIvPicsXG4gIGdyaXA6ICc8Y2lyY2xlIGN4PVwiN1wiIGN5PVwiNlwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxM1wiIGN5PVwiNlwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCI3XCIgY3k9XCIxMFwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxM1wiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiN1wiIGN5PVwiMTRcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjE0XCIgcj1cIjFcIi8+JyxcbiAgY2hldkxlZnQ6ICc8cGF0aCBkPVwiTTEyIDVsLTUgNSA1IDVcIi8+JyxcbiAgY2hldlJpZ2h0OiAnPHBhdGggZD1cIk04IDVsNSA1LTUgNVwiLz4nLFxuICBjaGV2RG93bjogJzxwYXRoIGQ9XCJNNiA4bDQgNCA0LTRcIi8+JyxcbiAgY2hlY2s6ICc8cGF0aCBkPVwiTTQuMiAxMC40bDMuNiAzLjYgOC04LjRcIi8+JyxcbiAgZmlsZTogJzxwYXRoIGQ9XCJNNS4yIDMuNGg1LjlsMy45IDMuOXY5LjRhMSAxIDAgMCAxLTEgMUg1LjJhMSAxIDAgMCAxLTEtMVY0LjRhMSAxIDAgMCAxIDEtMVpcIi8+PHBhdGggZD1cIk0xMSAzLjR2NGg0XCIvPicsXG4gIGZvbGRlcjogJzxwYXRoIGQ9XCJNMy41IDYuNGEyIDIgMCAwIDEgMi0yaDIuOWwxLjUgMmg0LjZhMiAyIDAgMCAxIDIgMnY1LjhhMiAyIDAgMCAxLTIgMkg1LjVhMiAyIDAgMCAxLTItMlpcIi8+JyxcbiAgZ3JhcGg6ICc8Y2lyY2xlIGN4PVwiNlwiIGN5PVwiMTMuMlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwLjVcIiBjeT1cIjYuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1XCIgY3k9XCIxMlwiIHI9XCIxLjVcIi8+PHBhdGggZD1cIk03LjIgMTEuOWwyLjItMy43TTExLjkgNy41bDIuMiAzLjFcIi8+JyxcbiAgc2V0dGluZ3M6ICc8Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjIuNVwiLz48cGF0aCBkPVwiTTEwIDMuMnYxLjVNMTAgMTUuM3YxLjVNMTYuOCAxMGgtMS41TTQuNyAxMEgzLjJNMTQuOCA1LjJsLTEgMU02LjIgMTMuOGwtMSAxTTE0LjggMTQuOGwtMS0xTTYuMiA2LjJsLTEtMVwiLz4nLFxuICBnZWFyOiAnPHBhdGggZD1cIk04LjMgMy42aDMuNGwuNCAxLjYgMS40LjggMS42LS41IDEuNyAyLjktMS4yIDEuMnYxLjZsMS4yIDEuMi0xLjcgMi45LTEuNi0uNS0xLjQuOC0uNCAxLjZIOC4zbC0uNC0xLjYtMS40LS44LTEuNi41LTEuNy0yLjkgMS4yLTEuMnYtMS42TDMuMiA4LjRsMS43LTIuOSAxLjYuNSAxLjQtLjhaXCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMi4yXCIvPicsXG4gIGxheW91dDogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNOCA0LjV2MTFcIi8+JyxcbiAgY2FsZW5kYXI6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjVcIiB3aWR0aD1cIjEzXCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0zLjUgOC40aDEzTTcgMy41djNNMTMgMy41djNcIi8+JyxcbiAgdG9kbzogJzxyZWN0IHg9XCI0XCIgeT1cIjRcIiB3aWR0aD1cIjEyXCIgaGVpZ2h0PVwiMTJcIiByeD1cIjNcIi8+PHBhdGggZD1cIk03LjIgMTAuMmwyIDIgMy44LTRcIi8+JyxcbiAgY2xvY2s6ICc8Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjZcIi8+PHBhdGggZD1cIk0xMCA2LjRWMTBsMi41IDEuNVwiLz4nLFxuICByZXBlYXQ6ICc8cGF0aCBkPVwiTTUgNy42QTUgNSAwIDAgMSAxNSA5TTE1IDEyLjRBNSA1IDAgMCAxIDUgMTFcIi8+PHBhdGggZD1cIk01IDQuNnYzaDNNMTUgMTUuNHYtM2gtM1wiLz4nLFxuICBwbHVnaW46ICc8cGF0aCBkPVwiTTcuNyAzLjZhMi4xIDIuMSAwIDAgMSA0LjIgMHYxaDIuMmExLjMgMS4zIDAgMCAxIDEuMyAxLjN2Mi4xaDFhMi4xIDIuMSAwIDAgMSAwIDQuMmgtMXYyLjFhMS4zIDEuMyAwIDAgMS0xLjMgMS4zaC0yLjJ2LTFhMi4xIDIuMSAwIDAgMC00LjIgMHYxSDUuNWExLjMgMS4zIDAgMCAxLTEuMy0xLjN2LTIuMWgxYTIuMSAyLjEgMCAwIDAgMC00LjJoLTFWNS45YTEuMyAxLjMgMCAwIDEgMS4zLTEuM2gyLjJaXCIvPicsXG4gIGNvbW1hbmQ6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNNi44IDhsMi4yIDIuMi0yLjIgMi4yTTEwLjYgMTIuNGgyLjhcIi8+JyxcbiAgbGluazogJzxwYXRoIGQ9XCJNOC4yIDExLjhsMy42LTMuNlwiLz48cGF0aCBkPVwiTTcuMyA2LjJsMS40LTEuNGEzLjIgMy4yIDAgMCAxIDQuNSA0LjVsLTEuNCAxLjRcIi8+PHBhdGggZD1cIk0xMi43IDEzLjhsLTEuNCAxLjRhMy4yIDMuMiAwIDAgMS00LjUtNC41bDEuNC0xLjRcIi8+JyxcbiAgaW1hZ2U6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMlwiLz48Y2lyY2xlIGN4PVwiNy4zXCIgY3k9XCI4LjFcIiByPVwiMS4xXCIvPjxwYXRoIGQ9XCJNNC42IDEzLjZsMy40LTMuNCAyLjMgMi4zIDEuNi0xLjYgMy41IDMuNVwiLz4nLFxuICB0ZXJtaW5hbDogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNC41XCIgd2lkdGg9XCIxMy42XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0zLjIgNy44aDEzLjZcIi8+PHBhdGggZD1cIk02LjMgMTAuNGwxLjkgMS43LTEuOSAxLjdNMTAuMyAxMy44aDNcIi8+JyxcbiAgdHJhc2g6ICc8cGF0aCBkPVwiTTQuNSA2aDExTTggNlY0LjVoNFY2TTYgNmwuNyA5LjRhMS41IDEuNSAwIDAgMCAxLjUgMS40aDMuNmExLjUgMS41IDAgMCAwIDEuNS0xLjRMMTQgNlwiLz48cGF0aCBkPVwiTTguNSA5djVNMTEuNSA5djVcIi8+JyxcbiAgZG93bmxvYWQ6ICc8cGF0aCBkPVwiTTEwIDR2OE02LjUgOS41TDEwIDEzbDMuNS0zLjVcIi8+PHBhdGggZD1cIk00LjUgMTUuNWgxMVwiLz4nLFxufTtcblxuLyoqIOWGhee9riAvIOW3suefpeWfn+WcqOWOn+Wei+mHjOeahOWbvuagh+WPo+WQu++8iOWFtuS9meWFpeWPo+S7jeWwiumHjeaPkuS7tue7meeahCBMdWNpZGUg5Zu+5qCH77yJICovXG5jb25zdCBFTlRSWV9JQ09OOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAnYnotcmVhZGVyJzogJ2Jvb2snLFxuICAnYnotcmV2aWV3JzogJ2NhcmRzJyxcbiAgJ2J6LWJpbGwnOiAnd2FsbGV0JyxcbiAgJ2J6LWRpYXJ5LW9wZW4nOiAncGVuJyxcbiAgJ2J6LW1lbW8tb3Blbic6ICdtZW1vJyxcbiAgJ2J6LWJvb2tzaGVsZi1vcGVuJzogJ3NoZWxmJyxcbiAgJ2J6LWNpbmVtYS1vcGVuJzogJ2ZpbG0nLFxufTtcblxuY29uc3QgV0VFS0RBWVMgPSBbJ+S4gCcsICfkuownLCAn5LiJJywgJ+WbmycsICfkupQnLCAn5YWtJywgJ+aXpSddO1xuXG5jb25zdCBTUExJVF9LRVkgPSAnYnotaG9tZS1wYW5lbC1zcGxpdCc7XG5jb25zdCBERUZBVUxUX1NQTElUID0gMC40NjtcblxuZnVuY3Rpb24gaW5pdGlhbFNwbGl0KCk6IG51bWJlciB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gcGFyc2VGbG9hdChsb2NhbFN0b3JhZ2UuZ2V0SXRlbShTUExJVF9LRVkpIHx8ICcnKTtcbiAgICBpZiAocmF3ID49IDAuMiAmJiByYXcgPD0gMC44KSByZXR1cm4gcmF3O1xuICB9IGNhdGNoIHtcbiAgICAvKiDpmpDnp4HmqKHlvI8gLyDmspnnrrHph4wgbG9jYWxTdG9yYWdlIOS4jeWPr+eUqOWwseeUqOm7mOiupOWAvCAqL1xuICB9XG4gIHJldHVybiBERUZBVUxUX1NQTElUO1xufVxuXG5jb25zdCBwYWQyID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcblxuZnVuY3Rpb24gaWNvbihuYW1lOiBzdHJpbmcsIHNpemUgPSAxNik6IHN0cmluZyB7XG4gIHJldHVybiBgPHN2ZyBjbGFzcz1cImljXCIgd2lkdGg9XCIke3NpemV9XCIgaGVpZ2h0PVwiJHtzaXplfVwiIHZpZXdCb3g9XCIwIDAgMjAgMjBcIiBmaWxsPVwibm9uZVwiYFxuICAgICsgYCBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIxLjVcIiBzdHJva2UtbGluZWNhcD1cInJvdW5kXCIgc3Ryb2tlLWxpbmVqb2luPVwicm91bmRcIiBhcmlhLWhpZGRlbj1cInRydWVcIj5gXG4gICAgKyBgJHtJQ09OU1tuYW1lXSB8fCAnJ308L3N2Zz5gO1xufVxuXG5mdW5jdGlvbiBicmFuZChzaXplID0gMTYpOiBzdHJpbmcge1xuICByZXR1cm4gYDxzdmcgY2xhc3M9XCJpYyBicmFuZG1hcmtcIiB3aWR0aD1cIiR7c2l6ZX1cIiBoZWlnaHQ9XCIke3NpemV9XCIgdmlld0JveD1cIjAgMCAyMCAyMFwiIGZpbGw9XCJjdXJyZW50Q29sb3JcIiBhcmlhLWhpZGRlbj1cInRydWVcIj5gXG4gICAgKyAnPGNpcmNsZSBjeD1cIjQuNlwiIGN5PVwiNC42XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1LjRcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+J1xuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTUuNFwiIGN5PVwiMTBcIiByPVwiMS41XCIvPidcbiAgICArICc8Y2lyY2xlIGN4PVwiNC42XCIgY3k9XCIxNS40XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjE1LjRcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxNS40XCIgY3k9XCIxNS40XCIgcj1cIjEuNVwiLz4nXG4gICAgKyAnPC9zdmc+Jztcbn1cblxuLyoqIOe6uOaEn+W8ueWxguWkjeeUqOmdouadv+eahOWQjOS4gOWllyAyMMOXMjAg5Zu+5qCHICovXG5leHBvcnQgZnVuY3Rpb24gaWNvbkh0bWwobmFtZTogc3RyaW5nLCBzaXplID0gMTYpOiBzdHJpbmcge1xuICByZXR1cm4gaWNvbihuYW1lLCBzaXplKTtcbn1cblxuLyog5a6/5Li777yI5bqV5qCPIC8g5bKbIC8g6LS06L65IC8g6JC954K55o+Q56S6IC8g57q454mH77yJ5Lmf55So5ZCM5LiA5aWX5Zu+5b2i77yM6YG/5YWNIEx1Y2lkZSDkuI7pnaLmnb/ph4zkuKTlia/ohLggKi9cbmV4cG9ydCBmdW5jdGlvbiBicmFuZEh0bWwoc2l6ZSA9IDE2KTogc3RyaW5nIHtcbiAgcmV0dXJuIGJyYW5kKHNpemUpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybUljb25IdG1sKGtpbmQ6IHN0cmluZywgc2l6ZSA9IDEyKTogc3RyaW5nIHtcbiAgcmV0dXJuIGljb24oSUNPTlNba2luZF0gPyBraW5kIDogJ2dyaXAnLCBzaXplKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVudHJ5R2x5cGhIdG1sKGU6IEJ6SG9tZUVudHJ5LCBzaXplID0gMTcpOiBzdHJpbmcge1xuICBjb25zdCBuYW1lID0gRU5UUllfSUNPTltlLmlkXSB8fCAoZS5pY29uICYmIElDT05TW2UuaWNvbl0gPyBlLmljb24gOiAnJyk7XG4gIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCBzaXplKTtcbiAgcmV0dXJuIGA8c3BhbiBkYXRhLWJ6LWx1Y2lkZT1cIiR7ZXNjYXBlQXR0cihlLmljb24gfHwgJ2JveCcpfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5gO1xufVxuXG5leHBvcnQgY2xhc3MgUGFuZWwge1xuICByb290OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFwaTogUGFuZWxBcGk7XG4gIHByaXZhdGUgaG9zdExhYmVsID0gJ+a1rueqlyc7XG4gIHByaXZhdGUgaG9zdEtpbmQgPSAnZmxvYXQnO1xuICBwcml2YXRlIGNvcHlOYW1lID0gJ+mdouadvyc7XG4gIC8qKiDlhaXlj6PliJfooajnmoTmu5rliqjkvY3nva7vvJrlvaLmgIHliIfmjaLlj6rmkKwgRE9N77yM5LiN6K+l5Zue5Yiw6aG26YOoICovXG4gIHByaXZhdGUgbGlzdFNjcm9sbCA9IDA7XG4gIC8qKiDml7bpl7Tnur/mu5rliqjkvY3nva7vvIzlkIznkIYgKi9cbiAgcHJpdmF0ZSB0bFNjcm9sbCA9IDA7XG4gIC8qKiDkuKTmoI/mr5TkvovvvJowLjLigJMwLjjvvIzpu5jorqQgNDYlICovXG4gIHByaXZhdGUgc3BsaXQgPSBpbml0aWFsU3BsaXQoKTtcbiAgcHJpdmF0ZSBmb3JtTWVudTogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmb3JtTWVudVRyaWdnZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgb25Eb2NDbGljayA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZURvY0NsaWNrKGUpO1xuICBwcml2YXRlIG9uRG9jS2V5ID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlRG9jS2V5KGUpO1xuICBwcml2YXRlIG9uU3BsaXRNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5kcmFnU3BsaXQoZSk7XG4gIHByaXZhdGUgb25TcGxpdFVwID0gKCk6IHZvaWQgPT4gdGhpcy5lbmRTcGxpdERyYWcoKTtcbiAgcHJpdmF0ZSBzcGxpdEJvZHk6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBpOiBQYW5lbEFwaSkge1xuICAgIHRoaXMuYXBpID0gYXBpO1xuICAgIHRoaXMuY29weU5hbWUgPSBhcGkuY29weU5hbWUgfHwgJ+mdouadvyc7XG4gIH1cblxuICAvKiog5bu65qC577yI5bmC562J77yJ77yb6L+U5Zue5YaF5a655qC5ICovXG4gIGVuc3VyZSgpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMucm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnJvb3Q7XG4gICAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJvb3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaG9zdCc7XG4gICAgcm9vdC5pbm5lckhUTUwgPSB0aGlzLmZyYW1lSHRtbCgpO1xuICAgIHRoaXMucm9vdCA9IHJvb3Q7XG4gICAgdGhpcy5iaW5kKHJvb3QpO1xuICAgIHRoaXMucmVuZGVyKCk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLm9uRG9jQ2xpY2spO1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uRG9jS2V5KTtcbiAgICByZXR1cm4gcm9vdDtcbiAgfVxuXG4gIC8qKiDlt7Llu7rlpb3nmoTmoLnvvIjlj6/og73kuI3lnKggRE9NIOmHjO+8iSAqL1xuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5yb290O1xuICB9XG5cbiAgcHJpdmF0ZSBwYW5lbEVsKCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJykgPz8gbnVsbDtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgdGhpcy5lbmRTcGxpdERyYWcoKTtcbiAgICB0aGlzLmFwaS5kZXN0cm95Py4oKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25Eb2NDbGljayk7XG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMub25Eb2NLZXkpO1xuICAgIHRoaXMucm9vdD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5yb290ID0gbnVsbDtcbiAgfVxuXG4gIHNldEhvc3RMYWJlbChsYWJlbDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5ob3N0TGFiZWwgPSBsYWJlbDtcbiAgICB0aGlzLmhvc3RLaW5kID0gdGhpcy5ob3N0S2luZCB8fCAnZmxvYXQnO1xuICAgIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLWZuYW1lJykuZm9yRWFjaCgoZWwpID0+IHtcbiAgICAgIGVsLnRleHRDb250ZW50ID0gbGFiZWw7XG4gICAgfSk7XG4gIH1cblxuICAvKiog5b2T5YmN5b2i5oCB77ya5ZCM5q2l5b2i5oCB6IO25ZuK44CB5LiL5ouJ5b2T5YmN6aG544CB5aS06YOo5b2i5oCB5Zu+5qCHICovXG4gIHNldEhvc3Qoa2luZDogc3RyaW5nLCBsYWJlbDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgdGhpcy5ob3N0S2luZCA9IGtpbmQ7XG4gICAgdGhpcy5zZXRIb3N0TGFiZWwobGFiZWwpO1xuICAgIGNvbnN0IGdseXBoID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1nbHlwaF0nKTtcbiAgICBpZiAoZ2x5cGgpIGdseXBoLmlubmVySFRNTCA9IGljb24oSUNPTlNba2luZF0gPyBraW5kIDogJ2xheW91dCcsIDE0KTtcbiAgICBpZiAodGhpcy5mb3JtTWVudSkgdGhpcy5zeW5jTWVudUN1cnJlbnQoKTtcbiAgfVxuXG4gIC8qKiDorr7nva7ph4zjgIzlpI3kvY0gNDYl44CN55SoICovXG4gIHJlc2V0U3BsaXQoKTogdm9pZCB7XG4gICAgdGhpcy5zcGxpdCA9IERFRkFVTFRfU1BMSVQ7XG4gICAgdGhpcy5hcHBseVNwbGl0KCk7XG4gICAgdHJ5IHtcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOS4jeaMgeS5heS5n+S4jeW9seWTjeW9k+WJjeS8muivnSAqL1xuICAgIH1cbiAgfVxuXG4gIHNldENvcHlOYW1lKG5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuY29weU5hbWUgPSBuYW1lO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseVNwbGl0KCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wLWJvZHknKTtcbiAgICBjb25zdCBzcGxpdCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtc3BsaXQnKTtcbiAgICBpZiAoIWJvZHkpIHJldHVybjtcbiAgICBib2R5LnN0eWxlLnNldFByb3BlcnR5KCctLWJ6aG0tcC1sZWZ0JywgYCR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JWApO1xuICAgIGlmIChzcGxpdCkge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZCh0aGlzLnNwbGl0ICogMTAwKTtcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZW5vdycsIFN0cmluZyhwY3QpKTtcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZXRleHQnLCBg5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVgKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0U3BsaXQoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgY29uc3QgYm9keSA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtYm9keScpO1xuICAgIGNvbnN0IHNwbGl0ID0gZS5jdXJyZW50VGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xuICAgIGlmICghYm9keSkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB0aGlzLnNwbGl0Qm9keSA9IGJvZHk7XG4gICAgc3BsaXQuY2xhc3NMaXN0LmFkZCgnYnpobS1wLXNwbGl0LS1kcmFnJyk7XG4gICAgYm9keS5jbGFzc0xpc3QuYWRkKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uU3BsaXRNb3ZlKTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uU3BsaXRVcCk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25TcGxpdFVwKTtcbiAgICB0aGlzLmRyYWdTcGxpdChlKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhZ1NwbGl0KGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcbiAgICBpZiAoIWJvZHkpIHJldHVybjtcbiAgICBjb25zdCBzdHlsZXMgPSBnZXRDb21wdXRlZFN0eWxlKGJvZHkpO1xuICAgIGNvbnN0IHBhZEwgPSBwYXJzZUZsb2F0KHN0eWxlcy5wYWRkaW5nTGVmdCkgfHwgMDtcbiAgICBjb25zdCBwYWRSID0gcGFyc2VGbG9hdChzdHlsZXMucGFkZGluZ1JpZ2h0KSB8fCAwO1xuICAgIGNvbnN0IGNvbnRlbnQgPSBib2R5LmNsaWVudFdpZHRoIC0gcGFkTCAtIHBhZFI7XG4gICAgaWYgKGNvbnRlbnQgPD0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IHJlY3QgPSBib2R5LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHggPSBlLmNsaWVudFggLSByZWN0LmxlZnQgLSBwYWRMO1xuICAgIGNvbnN0IG1pbiA9IDIwMCAvIGNvbnRlbnQ7XG4gICAgY29uc3QgbWF4ID0gKGNvbnRlbnQgLSAyNDAgLSAxNCkgLyBjb250ZW50O1xuICAgIGNvbnN0IG5leHQgPSBNYXRoLm1pbihNYXRoLm1heCh4IC8gY29udGVudCwgTWF0aC5tYXgobWluLCAwLjIpKSwgTWF0aC5taW4obWF4LCAwLjgpKTtcbiAgICB0aGlzLnNwbGl0ID0gbmV4dDtcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZW5kU3BsaXREcmFnKCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcbiAgICBjb25zdCBzcGxpdCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtc3BsaXQnKTtcbiAgICBpZiAoYm9keSkgYm9keS5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XG4gICAgc3BsaXQ/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcC1zcGxpdC0tZHJhZycpO1xuICAgIHRoaXMuc3BsaXRCb2R5ID0gbnVsbDtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25TcGxpdE1vdmUpO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25TcGxpdFVwKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vblNwbGl0VXApO1xuICAgIHRyeSB7XG4gICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShTUExJVF9LRVksIFN0cmluZyh0aGlzLnNwbGl0KSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9uU3BsaXRLZXkoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQge1xuICAgIGlmIChlLmtleSAhPT0gJ0Fycm93TGVmdCcgJiYgZS5rZXkgIT09ICdBcnJvd1JpZ2h0JykgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93TGVmdCcgPyAtMC4wMiA6IDAuMDI7XG4gICAgdGhpcy5zcGxpdCA9IE1hdGgubWluKDAuOCwgTWF0aC5tYXgoMC4yLCB0aGlzLnNwbGl0ICsgc3RlcCkpO1xuICAgIHRoaXMuYXBwbHlTcGxpdCgpO1xuICAgIHRyeSB7XG4gICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShTUExJVF9LRVksIFN0cmluZyh0aGlzLnNwbGl0KSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cbiAgICB9XG4gIH1cblxuICAvKiog6YeN5paw5riy5p+T77yI5rOo5YaM6KGo5Y+Y5YyWIC8g5pi+56S65pe277yJ44CC6YeN55S75YmN6K6w5L2P5rua5Yqo5L2N572u77ya5b2i5oCB5YiH5o2i5Y+q5pCsIERPTe+8jOS4jeivpeWbnuWIsOmhtumDqCAqL1xuICByZW5kZXIoKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBsaXN0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW50cmllcycpO1xuICAgIGlmICghbGlzdCkgcmV0dXJuO1xuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMuYXBpLmVudHJpZXMoKTtcbiAgICBjb25zdCBjb3VudCA9IGFsbC5sZW5ndGg7XG4gICAgY29uc3QgaG90ID0gdGhpcy5hcGkudGltZWxpbmVIb3Q/LigpID8/IGFsbC5maWx0ZXIoKGUpID0+IHRoaXMuYXBpLmhvdD8uKGUpID09PSB0cnVlKS5sZW5ndGg7XG4gICAgY29uc3QgY250ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtY291bnQ9XCJlbnRyaWVzXCJdJyk7XG4gICAgaWYgKGNudCkgY250LnRleHRDb250ZW50ID0gcGFkMihjb3VudCk7XG4gICAgY29uc3QgbWV0YSA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLW1ldGEtdCcpO1xuICAgIGlmIChtZXRhKSBtZXRhLnRleHRDb250ZW50ID0gaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+j5LuK5aSp5pyJ5Yqo6Z2ZYCA6ICfku4rlpKnov5jmsqHmnInliqjpnZknO1xuICAgIGlmICghY291bnQpIHtcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gdGhpcy5lbXB0eUh0bWwoKTtcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gMDtcbiAgICB9IGVsc2Uge1xuICAgICAgbGlzdC5pbm5lckhUTUwgPSBhbGwubWFwKChlKSA9PiB0aGlzLmVudHJ5SHRtbChlKSkuam9pbignJyk7XG4gICAgICBsaXN0LnNjcm9sbFRvcCA9IHRoaXMubGlzdFNjcm9sbDtcbiAgICAgIGZvciAoY29uc3Qgcm93IG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtZW50cnktaWRdJykpKSB7XG4gICAgICAgIGNvbnN0IGlkID0gcm93LmRhdGFzZXQuZW50cnlJZCB8fCAnJztcbiAgICAgICAgY29uc3QgZW50cnkgPSBhbGwuZmluZCgoZSkgPT4gZS5pZCA9PT0gaWQpO1xuICAgICAgICBjb25zdCBzbG90ID0gcm93LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1laWMgW2RhdGEtbHVjaWRlXScpO1xuICAgICAgICBpZiAoZW50cnkgJiYgc2xvdCkgc2V0SWNvbihzbG90LCBzbG90LmRhdGFzZXQubHVjaWRlIHx8IGVudHJ5Lmljb24gfHwgJ2JveCcpO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnJlbmRlclRpbWVsaW5lKHJvb3QsIGhvdCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclRpbWVsaW5lKHJvb3Q6IEhUTUxFbGVtZW50LCBob3Q6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGxpc3QgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1saXN0Jyk7XG4gICAgaWYgKCFsaXN0KSByZXR1cm47XG4gICAgY29uc3QgaXRlbXM6IFBhbmVsVGltZWxpbmVJdGVtW10gPSB0aGlzLmFwaS50aW1lbGluZT8uKCkgPz8gKHRoaXMuYXBpLnJlY2VudD8uKCkgPz8gW10pLm1hcCgocikgPT4gKHtcbiAgICAgIHRpbWU6IHIudGltZSxcbiAgICAgIG5hbWU6IHIuZW50cnkubmFtZSxcbiAgICAgIHRpdGxlOiAn5omT5byAJyxcbiAgICAgIHN1Yjogci5lbnRyeS5kZXNjIHx8ICfmnIDov5HliqjkvZwnLFxuICAgICAgY29sb3I6IHIuZW50cnkuY29sb3IsXG4gICAgfSkpO1xuICAgIGNvbnN0IGNvdW50ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtdGwtY291bnRdJyk7XG4gICAgaWYgKGNvdW50KSBjb3VudC50ZXh0Q29udGVudCA9IFN0cmluZyhpdGVtcy5maWx0ZXIoKGl0KSA9PiAhaXQuZGF5IHx8IGl0LmRheSA9PT0gJ+S7iuWkqScpLmxlbmd0aCk7XG4gICAgY29uc3QgbGl2ZSA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWxpdmVdJyk7XG4gICAgaWYgKGxpdmUpIGxpdmUudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6NgIDogJ+ayoeacieWKqOmdmSc7XG4gICAgY29uc3QgbGV2ZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS10bC1sZXZlbF0nKTtcbiAgICBpZiAobGV2ZWwpIGxldmVsLnRleHRDb250ZW50ID0gdGhpcy5hcGkudGltZWxpbmVMZXZlbD8uKCkgfHwgJ0wxIMK3IOaJk+W8gOiusOW9lSc7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHtcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gJzxkaXYgY2xhc3M9XCJiemhtLXRsLWVtcHR5XCI+6L+Y5rKh5pyJ5Yqo5L2cPGJyPjxzcGFuPuaJk+W8gOW3pui+ueS7u+aEj+WFpeWPo++8jOWKqOS9nOS8muWHuueOsOWcqOi/memHjDwvc3Bhbj48L2Rpdj4nO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBodG1sOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBsYXN0RGF5ID0gJyc7XG4gICAgZm9yIChjb25zdCBpdCBvZiBpdGVtcykge1xuICAgICAgaWYgKGl0LmRheSAmJiBpdC5kYXkgIT09IGxhc3REYXkpIHtcbiAgICAgICAgbGFzdERheSA9IGl0LmRheTtcbiAgICAgICAgLyog6aG26YOo5bey57uP5YaZ5LqG44CM5LuK5aSpIE4g5Lu244CN77yM5LuK5aSp5LiN5YaN6YeN5aSN5pel5aS077yb5Y+q5pyJ5pio5aSp5Y+K5pu05pep5omN5omT5YiG6ZqUICovXG4gICAgICAgIGlmIChpdC5kYXkgIT09ICfku4rlpKknKSB7XG4gICAgICAgICAgY29uc3QgbiA9IGl0ZW1zLmZpbHRlcigoeCkgPT4geC5kYXkgPT09IGl0LmRheSkubGVuZ3RoO1xuICAgICAgICAgIGh0bWwucHVzaChgPGRpdiBjbGFzcz1cImJ6aG0tdGwtZGF5XCI+PHNwYW4+JHtlc2NhcGVIdG1sKGl0LmRheSl9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1tb25vXCI+JHtufSDku7Y8L3NwYW4+PC9kaXY+YCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGh0bWwucHVzaCh0aGlzLnRpbWVsaW5lSXRlbUh0bWwoaXQpKTtcbiAgICB9XG4gICAgbGlzdC5pbm5lckhUTUwgPSBodG1sLmpvaW4oJycpO1xuICAgIGxpc3Quc2Nyb2xsVG9wID0gdGhpcy50bFNjcm9sbDtcbiAgfVxuXG4gIHByaXZhdGUgdGltZWxpbmVJdGVtSHRtbChpdDogUGFuZWxUaW1lbGluZUl0ZW0pOiBzdHJpbmcge1xuICAgIGNvbnN0IGNvbG9yID0gaXQuY29sb3IgfHwgJ3ZhcigtLWFjY2VudCknO1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtaXRlbVwiIHN0eWxlPVwiLS1jOiR7ZXNjYXBlQXR0cihjb2xvcil9XCI+YFxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLXRsLXRpbWVcIj4ke2VzY2FwZUh0bWwoaXQudGltZSl9PC9zcGFuPmBcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnpobS10bC1ub2RlXCI+PGk+PC9pPjwvc3Bhbj4nXG4gICAgICArICc8ZGl2IGNsYXNzPVwiYnpobS10bC1tYWluXCI+J1xuICAgICAgKyBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtdGl0bGVcIj48c3BhbiBjbGFzcz1cImJ6aG0tdGwtZW5cIj4ke2VzY2FwZUh0bWwoaXQubmFtZSl9PC9zcGFuPiAke2VzY2FwZUh0bWwoaXQudGl0bGUpfTwvZGl2PmBcbiAgICAgICsgKGl0LnN1YiA/IGA8ZGl2IGNsYXNzPVwiYnpobS10bC1zdWJcIj4ke2VzY2FwZUh0bWwoaXQuc3ViKX08L2Rpdj5gIDogJycpXG4gICAgICArICc8L2Rpdj48L2Rpdj4nO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhoXpg6ggLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgZnJhbWVIdG1sKCk6IHN0cmluZyB7XG4gICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZCh0aGlzLnNwbGl0ICogMTAwKTtcbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcGFuZWxcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZ3JpcFwiIHJvbGU9XCJidXR0b25cIiBhcmlhLWxhYmVsPVwi5ouW5Yqo5YiH5o2i5YGc6Z2g5b2i5oCBXCIgdGl0bGU9XCLmi5bliqjvvJrmta7nqpcgLyDlt6bmoI/pobUgLyDlj7PmoI/pobUgLyDmoIfnrb7pobUgLyDlupXmoI8gLyDngbXliqjlsptcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZ3JpcC1iYXJcIj48L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1oZWFkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0td2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLov5HkuIPlpKlcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0taGVhZC1kaXZcIj48L3NwYW4+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWRhdGVcIj4ke3RoaXMuZGF0ZVRleHQoKX08L3NwYW4+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0taGVhZC1hY3RzXCI+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLS1mb3JtXCIgZGF0YS1mb3JtLW1lbnUgYXJpYS1oYXNwb3B1cD1cImxpc3Rib3hcIiBhcmlhLWV4cGFuZGVkPVwiZmFsc2VcIiBhcmlhLWxhYmVsPVwi5YiH5o2i5b2i5oCBXCIgdGl0bGU9XCLliIfmjaLlvaLmgIFcIj48c3BhbiBkYXRhLWZvcm0tZ2x5cGg+JHtpY29uKElDT05TW3RoaXMuaG9zdEtpbmRdID8gdGhpcy5ob3N0S2luZCA6ICdsYXlvdXQnLCAxNCl9PC9zcGFuPjwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWljYiBiemhtLWljYi0tY29weVwiIGRhdGEtaG9tZS1jb3B5IGFyaWEtbGFiZWw9XCLlpI3liLbpnaLmnb9cIiB0aXRsZT1cIuWkjeWItumdouadv1wiPiR7aWNvbignY29weScsIDE0KX08L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2JcIiBkYXRhLXNldHRpbmdzLW9wZW4gYXJpYS1oYXNwb3B1cD1cImRpYWxvZ1wiIGFyaWEtbGFiZWw9XCLorr7nva5cIiB0aXRsZT1cIuiuvue9rlwiPiR7aWNvbignZ2VhcicsIDE0KX08L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2JcIiBkYXRhLWhvbWUtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiIHRpdGxlPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTQpfTwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcC1ib2R5XCIgc3R5bGU9XCItLWJ6aG0tcC1sZWZ0OiR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWVudHJpZXMtY29sIGJ6aG0tcC1lbnRyaWVzXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1jb2wtaGVhZFwiPlxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+5YWl5Y+jPC9zcGFuPlxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tY250XCIgZGF0YS1jb3VudD1cImVudHJpZXNcIj4wMDwvc3Bhbj5cbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWljYiBiemhtLWljYi1zbVwiIGRhdGEtYWRkIGFyaWEtaGFzcG9wdXA9XCJkaWFsb2dcIiBhcmlhLWxhYmVsPVwi5re75Yqg5YWl5Y+jXCIgdGl0bGU9XCLmt7vliqDlhaXlj6NcIj4ke2ljb24oJ3BsdXMnLCAxMyl9PC9idXR0b24+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWVudHJpZXNcIiBhcmlhLWxhYmVsPVwi5YWl5Y+jXCI+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZXRhXCI+XG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS10ZG90c1wiPjxpPjwvaT48aT48L2k+PGk+PC9pPjwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLW1ldGEtdFwiPuS7iuWkqei/mOayoeacieWKqOmdmTwvc3Bhbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXAtc3BsaXRcIiByb2xlPVwic2VwYXJhdG9yXCIgYXJpYS1vcmllbnRhdGlvbj1cInZlcnRpY2FsXCIgYXJpYS1sYWJlbD1cIuWIhumFjeWFpeWPo+S4juaXtumXtOe6v+eahOWuveW6plwiIGFyaWEtdmFsdWVtaW49XCIyMFwiIGFyaWEtdmFsdWVtYXg9XCI4MFwiIGFyaWEtdmFsdWVub3c9XCIke3BjdH1cIiBhcmlhLXZhbHVldGV4dD1cIuWFpeWPoyAke3BjdH0lIMK3IOaXtumXtOe6vyAkezEwMCAtIHBjdH0lXCIgdGFiaW5kZXg9XCIwXCIgdGl0bGU9XCLmi5bliqjliIbphY3kuKTmoI/lrr3luqYgwrcg5Y+M5Ye75aSN5L2NXCI+PGk+PC9pPjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXAtdGxcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRsLWNhcmRcIj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtaGVhZFwiPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7ml7bpl7Tnur88L3NwYW4+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXRsLWNudFwiPuS7iuWkqSA8YiBkYXRhLXRsLWNvdW50PjA8L2I+IOS7tjwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tdGwtbGl2ZVwiPjxzcGFuIGNsYXNzPVwiYnpobS10ZG90c1wiPjxpPjwvaT48aT48L2k+PGk+PC9pPjwvc3Bhbj48c3BhbiBkYXRhLXRsLWxpdmU+5rKh5pyJ5Yqo6Z2ZPC9zcGFuPjwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRsLXNjcm9sbFwiPjxkaXYgY2xhc3M9XCJiemhtLXRsLWxpc3RcIj48L2Rpdj48L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtZm9vdFwiPjxzcGFuPuWPquiusOWKqOS9nO+8jOS4jeaQrOWGheWuuTwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6aG0tbW9ub1wiIGRhdGEtdGwtbGV2ZWw+TDEgwrcg5omT5byA6K6w5b2VPC9zcGFuPjwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1uYXJyb3dcIj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbnotc2VsXCIgZGF0YS1mb3JtLW1lbnUgYXJpYS1oYXNwb3B1cD1cImxpc3Rib3hcIiBhcmlhLWV4cGFuZGVkPVwiZmFsc2VcIiB0aXRsZT1cIuWIh+aNouW9ouaAgVwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuW9oiDmgIE8L3NwYW4+PGIgY2xhc3M9XCJiemhtLWZuYW1lXCI+JHtlc2NhcGVIdG1sKHRoaXMuaG9zdExhYmVsKX08L2I+JHtpY29uKCdjaGV2RG93bicsIDExKX1cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1uei1oaW50XCI+5ouW5L2P6aG26YOo5qiq5p2g77yM5Y+v5YGc6Z2g5Yiw5Lu75oSP6JC954K5PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+YDtcbiAgfVxuXG4gIC8qKiDov5EgNyDlpKnlgJLmjpLvvJrku4rlpKnlnKjmnIDlt6bvvIzlvoDlj7Potorml6nvvIhieiDpppbpobXlkIzmrL7vvJvku4rlpKnnlKjloqjlnZfmoIforrDvvIkgKi9cbiAgcHJpdmF0ZSB3ZWVrSHRtbCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSArPSAxKSB7XG4gICAgICBjb25zdCBkID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gaSk7XG4gICAgICBjb25zdCB3ZCA9IFdFRUtEQVlTWyhkLmdldERheSgpICsgNikgJSA3XTtcbiAgICAgIGNvbnN0IGtleSA9IGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIoZC5nZXREYXRlKCkpfWA7XG4gICAgICBjb25zdCB0b2RheSA9IGkgPT09IDA7XG4gICAgICBvdXQucHVzaChcbiAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS13ayR7dG9kYXkgPyAnIGJ6aG0td2stLXNlbCcgOiAnJ31cImBcbiAgICAgICAgKyBgIGRhdGEtZGF5PVwiJHtrZXl9XCIgYXJpYS1wcmVzc2VkPVwiJHt0b2RheX1cIiBhcmlhLWxhYmVsPVwiJHt0b2RheSA/ICfku4rlpKknIDogYOWRqCR7d2R9YH1cIj5gXG4gICAgICAgICsgYDxzcGFuPiR7d2R9PC9zcGFuPjxiPiR7cGFkMihkLmdldERhdGUoKSl9PC9iPjwvYnV0dG9uPmAsXG4gICAgICApO1xuICAgIH1cbiAgICByZXR1cm4gb3V0LmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBkYXRlVGV4dCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3Qgd2QgPSBXRUVLREFZU1sobm93LmdldERheSgpICsgNikgJSA3XTtcbiAgICByZXR1cm4gYCR7bm93LmdldEZ1bGxZZWFyKCl9LiR7cGFkMihub3cuZ2V0TW9udGgoKSArIDEpfS4ke3BhZDIobm93LmdldERhdGUoKSl9IGBcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1kaW1cIj7lkagke3dkfTwvc3Bhbj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBmbG93RGF0ZVRleHQoKTogc3RyaW5nIHtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIHJldHVybiBgJHtwYWQyKG5vdy5nZXRNb250aCgpICsgMSl9IC8gJHtwYWQyKG5vdy5nZXREYXRlKCkpfWA7XG4gIH1cblxuICBwcml2YXRlIGVudHJ5SWNvbihlOiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gICAgY29uc3QgbmFtZSA9IEVOVFJZX0lDT05bZS5pZF0gfHwgKGUuaWNvbiAmJiBJQ09OU1tlLmljb25dID8gZS5pY29uIDogJycpO1xuICAgIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCAxNyk7XG4gICAgcmV0dXJuIGA8c3BhbiBkYXRhLWx1Y2lkZT1cIiR7ZXNjYXBlQXR0cihlLmljb24gfHwgJ2JveCcpfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnRyeUh0bWwoZTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICAgIGNvbnN0IGRpbSA9IHRoaXMuYXBpLmRpbT8uKGUpID09PSB0cnVlO1xuICAgIGNvbnN0IGJhZGdlID0gdGhpcy5hcGkuYmFkZ2U/LihlKSB8fCAnJztcbiAgICBjb25zdCBob3QgPSB0aGlzLmFwaS5ob3Q/LihlKSA9PT0gdHJ1ZTtcbiAgICBjb25zdCBjb2xvciA9IGUuY29sb3IgfHwgJ3ZhcigtLWFjY2VudCknO1xuICAgIHJldHVybiBgXG4gICAgICA8ZGl2IHJvbGU9XCJidXR0b25cIiB0YWJpbmRleD1cIjBcIiBjbGFzcz1cImJ6aG0tZXJvdyR7ZGltID8gJyBiemhtLWVyb3ctLWRpbScgOiAnJ31cIiBkYXRhLWVudHJ5LWlkPVwiJHtlc2NhcGVBdHRyKGUuaWQpfVwiIHRpdGxlPVwiJHtlc2NhcGVBdHRyKGUuZGVzYyB8fCBlLm5hbWUpfVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZG90JHtob3QgPyAnIGJ6aG0tZG90LS1vbicgOiAnJ31cIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1laWNcIiBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlQXR0cihjb2xvcil9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+JHt0aGlzLmVudHJ5SWNvbihlKX08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbm1cIj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+XG4gICAgICAgICR7YmFkZ2UgPyBgPHNwYW4gY2xhc3M9XCJiemhtLWVjdFwiPiR7ZXNjYXBlSHRtbChiYWRnZSl9PC9zcGFuPmAgOiAnJ31cbiAgICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIHJlY2VudEh0bWwocjogUGFuZWxSZWNlbnQpOiBzdHJpbmcge1xuICAgIGNvbnN0IGUgPSByLmVudHJ5O1xuICAgIGNvbnN0IGNvbG9yID0gZS5jb2xvciB8fCAndmFyKC0tYWNjZW50KSc7XG4gICAgY29uc3QgaW5uZXIgPSBFTlRSWV9JQ09OW2UuaWRdIHx8IChlLmljb24gJiYgSUNPTlNbZS5pY29uXSA/IGUuaWNvbiA6ICcnKTtcbiAgICBjb25zdCBpYyA9IGlubmVyID8gaWNvbihpbm5lciwgMTQpIDogYDxzcGFuIGRhdGEtbHVjaWRlPVwiJHtlc2NhcGVBdHRyKGUuaWNvbiB8fCAnYm94Jyl9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPmA7XG4gICAgcmV0dXJuIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tcnJvd1wiIGRhdGEtcmVjZW50LWlkPVwiJHtlc2NhcGVBdHRyKGUuaWQpfVwiIHRpdGxlPVwi5omT5byAJHtlc2NhcGVBdHRyKGUubmFtZSl9XCI+YFxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLXJpY1wiIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVBdHRyKGNvbG9yKX1cIiBhcmlhLWhpZGRlbj1cInRydWVcIj4ke2ljfTwvc3Bhbj5gXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tcm5tXCI+JHtlc2NhcGVIdG1sKGUubmFtZSl9PC9zcGFuPmBcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1ydG1cIj4ke2VzY2FwZUh0bWwoci50aW1lKX08L3NwYW4+PC9idXR0b24+YDtcbiAgfVxuXG4gIHByaXZhdGUgZW1wdHlIdG1sKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1lbXB0eVwiPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LWljXCI+JHticmFuZCgyMCl9PC9zcGFuPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LXRcIj7ov5jmsqHmnInlhaXlj6M8L3NwYW4+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktZFwiPuWcqOiuvue9rumHjOa3u+WKoOWFpeWPo++8jOaIluWuieijhSBieiDlkI7oh6rliqjmjqXlhaXjgII8L3NwYW4+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgYmluZChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGxpc3QgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbnRyaWVzJyk7XG4gICAgbGlzdD8uYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4ge1xuICAgICAgaWYgKGxpc3QuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy5saXN0U2Nyb2xsID0gbGlzdC5zY3JvbGxUb3A7XG4gICAgfSk7XG4gICAgY29uc3QgdGwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1saXN0Jyk7XG4gICAgdGw/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHtcbiAgICAgIGlmICh0bC5jbGllbnRIZWlnaHQgPiAwKSB0aGlzLnRsU2Nyb2xsID0gdGwuc2Nyb2xsVG9wO1xuICAgIH0pO1xuICAgIGNvbnN0IHNwbGl0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xuICAgIHNwbGl0Py5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB0aGlzLnN0YXJ0U3BsaXQoZSkpO1xuICAgIHNwbGl0Py5hZGRFdmVudExpc3RlbmVyKCdkYmxjbGljaycsICgpID0+IHRoaXMucmVzZXRTcGxpdCgpKTtcbiAgICBzcGxpdD8uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB0aGlzLm9uU3BsaXRLZXkoZSkpO1xuICAgIHRoaXMuYXBwbHlTcGxpdCgpO1xuICAgIHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXdrJykuZm9yRWFjaCgoZWwpID0+IHtcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICByb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS13aycpLmZvckVhY2goKHgpID0+IHtcbiAgICAgICAgICBjb25zdCBvbiA9IHggPT09IGVsO1xuICAgICAgICAgIHguY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS13ay0tc2VsJywgb24pO1xuICAgICAgICAgIHguc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBTdHJpbmcob24pKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgY29uc3Qgcm93ID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tZXJvdycpO1xuICAgICAgaWYgKCFyb3cpIHJldHVybjtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgcm93LmNsaWNrKCk7XG4gICAgICB9XG4gICAgfSk7XG4gICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jb3B5XScpKSB7XG4gICAgICAgIHRoaXMuYXBpLmR1cGxpY2F0ZT8uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkge1xuICAgICAgICB0aGlzLmFwaS5jbG9zZT8uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtc2V0dGluZ3Mtb3Blbl0nKSkge1xuICAgICAgICBjb25zdCBwYW5lbCA9IHRoaXMucGFuZWxFbCgpO1xuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLnNldHRpbmdzPy4ocGFuZWwpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLWFkZF0nKSkge1xuICAgICAgICBjb25zdCBwYW5lbCA9IHRoaXMucGFuZWxFbCgpO1xuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLmFkZD8uKHBhbmVsKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3QgdHJpZ2dlciA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1tZW51XScpO1xuICAgICAgaWYgKHRyaWdnZXIpIHtcbiAgICAgICAgdGhpcy50b2dnbGVGb3JtTWVudSh0cmlnZ2VyKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgcm93ID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1lbnRyeS1pZF0nKTtcbiAgICAgIGlmICghcm93KSByZXR1cm47XG4gICAgICBjb25zdCBpZCA9IHJvdy5kYXRhc2V0LmVudHJ5SWQgfHwgJyc7XG4gICAgICBjb25zdCBlbnRyeSA9IHRoaXMuYXBpLmVudHJpZXMoKS5maW5kKCh4KSA9PiB4LmlkID09PSBpZCk7XG4gICAgICBpZiAoZW50cnkpIHRoaXMuYXBpLnJ1bihlbnRyeSk7XG4gICAgfSk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOW9ouaAgeiPnOWNlSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSB0b2dnbGVGb3JtTWVudSh0cmlnZ2VyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmZvcm1NZW51ICYmIHRoaXMuZm9ybU1lbnVUcmlnZ2VyID09PSB0cmlnZ2VyKSB7XG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5vcGVuRm9ybU1lbnUodHJpZ2dlcik7XG4gIH1cblxuICBwcml2YXRlIG9wZW5Gb3JtTWVudSh0cmlnZ2VyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xuICAgIGNvbnN0IHNoYXBlcyA9IHNoYXBlc0ZvclVpKCk7XG4gICAgY29uc3QgbWVudSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIG1lbnUuY2xhc3NOYW1lID0gJ2J6aG0tZm1lbnUnO1xuICAgIG1lbnUuaWQgPSBgYnpobS1mbWVudS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDcpfWA7XG4gICAgbWVudS5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnbGlzdGJveCcpO1xuICAgIG1lbnUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WIh+aNouW9ouaAgScpO1xuICAgIG1lbnUuaW5uZXJIVE1MID1cbiAgICAgICc8ZGl2IGNsYXNzPVwiYnpobS1mbWVudS1oXCI+PHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuWIh+aNouW9ouaAgTwvc3Bhbj4nXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tY250XCI+JHtzaGFwZXMubGVuZ3RofTwvc3Bhbj5gXG4gICAgICArIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tZm1lbnUteFwiIGRhdGEtbWVudS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTIpfTwvYnV0dG9uPjwvZGl2PmBcbiAgICAgICsgJzxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWxpc3RcIj4nXG4gICAgICArIHNoYXBlcy5tYXAoKFtraW5kLCBsYWJlbF0pID0+IHtcbiAgICAgICAgY29uc3Qgb24gPSBraW5kID09PSB0aGlzLmhvc3RLaW5kO1xuICAgICAgICByZXR1cm4gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1mbWkke29uID8gJyBvbicgOiAnJ31cIiByb2xlPVwib3B0aW9uXCJgXG4gICAgICAgICAgKyBgIGFyaWEtc2VsZWN0ZWQ9XCIke29ufVwiIGRhdGEtbWVudS1mb3JtPVwiJHtraW5kfVwiPmBcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWljXCI+JHtpY29uKGtpbmQsIDE0KX08L3NwYW4+YFxuICAgICAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1mbWktblwiPiR7bGFiZWx9PC9zcGFuPmBcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWNcIj4ke2ljb24oJ2NoZWNrJywgMTIpfTwvc3Bhbj48L2J1dHRvbj5gO1xuICAgICAgfSkuam9pbignJylcbiAgICAgICsgJzwvZGl2PidcbiAgICAgICsgYDxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWZcIj4ke2ljb24oJ2dyaXAnLCAxMCl9PHNwYW4+5ouW5L2P6aG26YOo5qiq5p2g77yM5Lmf6IO955u05o6l5YGc6Z2gPC9zcGFuPjwvZGl2PmA7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChtZW51KTtcbiAgICB0aGlzLmZvcm1NZW51ID0gbWVudTtcbiAgICB0aGlzLmZvcm1NZW51VHJpZ2dlciA9IHRyaWdnZXI7XG4gICAgdHJpZ2dlci5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xuXG4gICAgY29uc3QgciA9IHRyaWdnZXIuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IG1lbnUub2Zmc2V0V2lkdGg7XG4gICAgY29uc3QgaCA9IG1lbnUub2Zmc2V0SGVpZ2h0O1xuICAgIGNvbnN0IHZ3ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudFdpZHRoO1xuICAgIGNvbnN0IHZoID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudEhlaWdodDtcbiAgICBjb25zdCBsZWZ0ID0gTWF0aC5taW4oTWF0aC5tYXgoMTAsIHIubGVmdCksIHZ3IC0gdyAtIDEwKTtcbiAgICBsZXQgdG9wID0gci50b3AgLSBoIC0gODtcbiAgICBpZiAodG9wIDwgMTApIHRvcCA9IE1hdGgubWluKHIuYm90dG9tICsgOCwgdmggLSBoIC0gMTApO1xuICAgIG1lbnUuc3R5bGUubGVmdCA9IGAke2xlZnR9cHhgO1xuICAgIG1lbnUuc3R5bGUudG9wID0gYCR7TWF0aC5tYXgoMTAsIHRvcCl9cHhgO1xuXG4gICAgY29uc3QgY3VyQnRuID0gbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pLm9uJykgfHwgbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJyk7XG4gICAgY3VyQnRuPy5mb2N1cygpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCB0aGlzLmNsb3NlRm9ybU1lbnVIYW5kbGVyLCB7IHBhc3NpdmU6IHRydWUgfSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIsIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgY2xvc2VGb3JtTWVudUhhbmRsZXIgPSAoKTogdm9pZCA9PiB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcblxuICBwcml2YXRlIGNsb3NlRm9ybU1lbnUoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XG4gICAgdGhpcy5mb3JtTWVudS5yZW1vdmUoKTtcbiAgICB0aGlzLmZvcm1NZW51ID0gbnVsbDtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlcik7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIpO1xuICAgIGlmICh0aGlzLmZvcm1NZW51VHJpZ2dlcikge1xuICAgICAgdHJ5IHtcbiAgICAgICAgdGhpcy5mb3JtTWVudVRyaWdnZXIuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ2ZhbHNlJyk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLyog6Kem5Y+R5Zmo5bey6ZqP6Z2i5p2/6ZSA5q+BICovXG4gICAgICB9XG4gICAgICB0aGlzLmZvcm1NZW51VHJpZ2dlciA9IG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzeW5jTWVudUN1cnJlbnQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XG4gICAgdGhpcy5mb3JtTWVudS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtbWVudS1mb3JtXScpLmZvckVhY2goKGVsKSA9PiB7XG4gICAgICBjb25zdCBvbiA9IGVsLmRhdGFzZXQubWVudUZvcm0gPT09IHRoaXMuaG9zdEtpbmQ7XG4gICAgICBlbC5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIG9uKTtcbiAgICAgIGVsLnNldEF0dHJpYnV0ZSgnYXJpYS1zZWxlY3RlZCcsIFN0cmluZyhvbikpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVEb2NDbGljayhlOiBNb3VzZUV2ZW50KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XG4gICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgY29uc3QgbWVudSA9IHRoaXMuZm9ybU1lbnU7XG4gICAgY29uc3QgaXRlbSA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtbWVudS1mb3JtXScpO1xuICAgIGlmIChpdGVtKSB7XG4gICAgICBjb25zdCBraW5kID0gaXRlbS5kYXRhc2V0Lm1lbnVGb3JtIHx8ICcnO1xuICAgICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgICBpZiAoa2luZCAmJiBraW5kICE9PSB0aGlzLmhvc3RLaW5kKSB0aGlzLmFwaS5wbGFjZT8uKGtpbmQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLW1lbnUtY2xvc2VdJykpIHtcbiAgICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAobWVudS5jb250YWlucyh0YXJnZXQpIHx8IHRhcmdldC5jbG9zZXN0KCdbZGF0YS1mb3JtLW1lbnVdJykpIHJldHVybjtcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlRG9jS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZm9ybU1lbnUpIHJldHVybjtcbiAgICBjb25zdCBpdGVtcyA9IEFycmF5LmZyb20odGhpcy5mb3JtTWVudS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJykpO1xuICAgIGlmICghaXRlbXMubGVuZ3RoKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudCBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgY29uc3QgYXQgPSBhY3RpdmUgPyBpdGVtcy5pbmRleE9mKGFjdGl2ZSkgOiAtMTtcbiAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicgfHwgZS5rZXkgPT09ICdBcnJvd1VwJykge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93RG93bicgPyAxIDogLTE7XG4gICAgICBjb25zdCBuZXh0ID0gYXQgPCAwID8gKHN0ZXAgPiAwID8gMCA6IGl0ZW1zLmxlbmd0aCAtIDEpIDogKGF0ICsgc3RlcCArIGl0ZW1zLmxlbmd0aCkgJSBpdGVtcy5sZW5ndGg7XG4gICAgICBpdGVtc1tuZXh0XT8uZm9jdXMoKTtcbiAgICB9XG4gIH1cbn1cblxuZnVuY3Rpb24gZXNjYXBlSHRtbChzOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHMpXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcbiAgICAucmVwbGFjZSgvPC9nLCAnJmx0OycpXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcbiAgICAucmVwbGFjZSgvJy9nLCAnJiMzOTsnKTtcbn1cblxuZnVuY3Rpb24gZXNjYXBlQXR0cihzOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gZXNjYXBlSHRtbChzKTtcbn1cbiIsICIvKipcbiAqIOWuv+S4u+euoeeQhuWZqO+8muaKiuWQjOS4gOS7veWFpeWPo+mdouadv++8iC5iei1ob21lLWhvc3TvvInlgZzpnaDliLAgT2JzaWRpYW4g5ZCE5aSE44CCXG4gKlxuICog5b2i5oCB77yaXG4gKiAgLSBmbG9hdCAgICAgIOiHqueUsea1rueql++8iOWPr+aLluWKqOOAgeWPr+e8qeaUvuOAgeS9jee9ruiusOW/hu+8iVxuICogIC0gbGVmdC9yaWdodCDljp/nlJ/kvqfovrnmoI/pobXvvIhJdGVtVmlldyBsZWFm77yM5Y+v6KKr5Y6f55Sf5ouW5Ye65p2l77yJXG4gKiAgLSB0YWIgICAgICAgIOWOn+eUn+agh+etvumhte+8iEl0ZW1WaWV3IGxlYWbvvIlcbiAqICAtIGRvY2sgICAgICAg5bqV6YOo5bel5YW35p2h77yIbWFjT1MgRG9jayDlvI/vvIlcbiAqICAtIGlzbGFuZCAgICAg6aG26YOo54G15Yqo5bKbXG4gKiAgLSBlZGdlLWxlZnQgLyBlZGdlLXJpZ2h0ICDkvqfmoI/lhbPpl63ml7bnmoTotLTovrnoh6rliqjmmL7pmpBcbiAqICAtIHJpYmJvbiAgICAg5bem5L6n5Zu+5qCH5Yy6XG4gKiAgLSBzdGF0dXMgICAgIOeKtuaAgeagj1xuICogIC0gaGVhZGVyICAgICDmoIfnrb7pobXlj7PkuIrop5Lmk43kvZzlm77moIfljLpcbiAqXG4gKiDmi5bliqjlhaXlj6PmmK/pnaLmnb/pobbpg6jmlbTmnaEgMTJweO+8iC5iemhtLWdyaXDvvInvvJrmi5bliqjml7bpgJDljLrpq5jkuq7vvIzmnb7miYvlsLHmkKzlrrbvvJtcbiAqIOaQrOWutuWPquenu+WKqOWQjOS4gOS4qiBET00g6IqC54K577yM5LiN6YeN5bu65YaF5a6544CCXG4gKi9cbmltcG9ydCB0eXBlIHsgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IE5vdGljZSwgUGxhdGZvcm0sIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi4vcmVnaXN0cnknO1xuaW1wb3J0IHR5cGUgeyBQYW5lbCB9IGZyb20gJy4uL3BhbmVsJztcbmltcG9ydCB7IGJyYW5kSHRtbCwgZW50cnlHbHlwaEh0bWwsIGZvcm1JY29uSHRtbCB9IGZyb20gJy4uL3BhbmVsJztcbmltcG9ydCB7IEhvbWVWaWV3IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IHR5cGUgSG9zdEtpbmQgPVxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcbiAgfCAnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UtbGVmdCcgfCAnZWRnZS1yaWdodCdcbiAgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic7XG5cbmV4cG9ydCBjb25zdCBLSU5EX05BTUU6IFJlY29yZDxIb3N0S2luZCwgc3RyaW5nPiA9IHtcbiAgZmxvYXQ6ICfmta7nqpcnLFxuICBsZWZ0OiAn5bem5qCP6aG1JyxcbiAgcmlnaHQ6ICflj7PmoI/pobUnLFxuICB0YWI6ICfmoIfnrb7pobUnLFxuICBib3R0b206ICflupXmoI8nLFxuICBpc2xhbmQ6ICfngbXliqjlspsnLFxuICAnZWRnZS1sZWZ0JzogJ+W3pui0tOi+uScsXG4gICdlZGdlLXJpZ2h0JzogJ+WPs+i0tOi+uScsXG4gIHJpYmJvbjogJ+Wbvuagh+WMuicsXG4gIHN0YXR1c2JhcjogJ+eKtuaAgeagjycsXG4gIGhlYWRlcjogJ+mhteecieWbvuaghycsXG59O1xuXG4vKiog5aSa5Lu95rWu56qX5Y+g5Zyo5LiA6LW35pe277yM5pyA6L+R56Kw6L+H55qE6YKj5Lu95Zyo5pyA5LiK6Z2i77yb5LiK6ZmQ5Y6L5Zyo5Y6f55Sf5by556qXIDUwIOS5i+S4iyAqL1xubGV0IGZsb2F0WiA9IDIwO1xuXG4vKiog5pen54mIIGRhdGEuanNvbiDph4znmoTlvaLmgIEgaWTvvIhkb2NrIC8gc3RhdHVz77yJ4oaSIOeOsOihjCBpZO+8jOivu+WIsOaXtumdmem7mOi/geenuyAqL1xuY29uc3QgTEVHQUNZX0tJTkQ6IFJlY29yZDxzdHJpbmcsIEhvc3RLaW5kPiA9IHtcbiAgZG9jazogJ2JvdHRvbScsXG4gIHN0YXR1czogJ3N0YXR1c2JhcicsXG59O1xuXG5pbnRlcmZhY2UgSG9zdERhdGEge1xuICBraW5kPzogSG9zdEtpbmQ7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbn1cblxuaW50ZXJmYWNlIERyb3Bab25lIHtcbiAga2luZDogSG9zdEtpbmQ7XG4gIHJlY3Q/OiBET01SZWN0O1xufVxuXG5leHBvcnQgY2xhc3MgSG9zdE1hbmFnZXIge1xuICBraW5kOiBIb3N0S2luZCA9ICdmbG9hdCc7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgcGFuZWw6IFBhbmVsO1xuICBwcml2YXRlIGNvcHlJZDogc3RyaW5nO1xuICBwcml2YXRlIGZsb2F0UG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmbG9hdFNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0UmVzaXplT2JzZXJ2ZXI6IFJlc2l6ZU9ic2VydmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZmxvYXRMYXllcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzaGVsZjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBnaG9zdDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkcmFnOiB7XG4gICAgcG9pbnRlcklkOiBudW1iZXI7XG4gICAgc3RhcnRYOiBudW1iZXI7XG4gICAgc3RhcnRZOiBudW1iZXI7XG4gICAgb3JpZ2luOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH07XG4gICAgc2l6ZTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9O1xuICAgIG1vdmVkOiBib29sZWFuO1xuICAgIGZyb21GbG9hdDogYm9vbGVhbjtcbiAgICBmcm9tQ29tcGFjdDogYm9vbGVhbjtcbiAgICBmcm9tVGFiSGVhZGVyOiBib29sZWFuO1xuICAgIHJvb3Q6IEhUTUxFbGVtZW50O1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIC8qKiDmoIfnrb7lpLQg4oaSIOWug+aJgOWxnueahCBsZWFm77yMd2luZG93IOe6p+aLpuaIquaXtueUqOadpeiupOOAjOi/meWdl+agh+etvuaYr+S4jeaYr+aIkeS7rOiHquW3seeahOOAjSAqL1xuICBwcml2YXRlIHRhYkhlYWRlckxlYXZlcyA9IG5ldyBXZWFrTWFwPEhUTUxFbGVtZW50LCBXb3Jrc3BhY2VMZWFmPigpO1xuICAvKiog5Y6f55Sf5qCH562+5ouW5ou95oum5oiq5Zmo77ya5Y+q6KaB6KOF5LiA5qyh77yMZGlzcG9zZSDml7bmkZjmjokgKi9cbiAgcHJpdmF0ZSB0YWJEcmFnR3VhcmQ6IHtcbiAgICBwb2ludGVyZG93bjogKGU6IFBvaW50ZXJFdmVudCkgPT4gdm9pZDtcbiAgICBtb3VzZWRvd246IChlOiBNb3VzZUV2ZW50KSA9PiB2b2lkO1xuICAgIGRyYWdzdGFydDogKGU6IERyYWdFdmVudCkgPT4gdm9pZDtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyb3BXYXNoRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJvcEhpbnRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgLyoqIOa1rueql+aLluWKqOaXtui3n+edgOaMh+mSiOeahOe6uOeJh++8iOWOn+WeiyBkZW1vIOmHjOmCo+W8oCA4NCDlsYLnmoTnurjvvIkgKi9cbiAgcHJpdmF0ZSBkcmFnUGFwZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZ1BhcGVyUmVjdDogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICAvKiog57yp55Wl5b2i5oCB54K55Ye75YW85L2c5ouW5Yqo77ya5ouW5a6M55qEIGNsaWNrIOimgeWQnuaOie+8jOWIq+WPiOWxleW8gOa1rueqlyAqL1xuICBwcml2YXRlIHN1cHByZXNzQ2xpY2tVbnRpbCA9IDA7XG4gIHByaXZhdGUgYm90dG9tRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90dG9tSXRlbXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib3R0b21Ib21lRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNsYW5kRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNsYW5kU3ViRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc3RhdHVzYmFyTGFiZWxFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlZGdlRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZWRnZUNsb3NlVGltZXIgPSAwO1xuICBwcml2YXRlIHJpYmJvbkVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHN0YXR1c2JhckVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhlYWRlclZpZXdzID0gbmV3IFNldDx1bmtub3duPigpO1xuICBwcml2YXRlIGhlYWRlckFjdGlvbnM6IEhUTUxFbGVtZW50W10gPSBbXTtcbiAgcHJpdmF0ZSBzYXZlVGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVzY0hhbmRsZXI6ICgoZTogS2V5Ym9hcmRFdmVudCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSByZXNpemVIYW5kbGVyOiAoKCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcbiAgLyoqIOe8qeeVpeW9ouaAge+8iOW6leagjyAvIOWymyAvIOWbvuagh+WMuiAvIOeKtuaAgeagjyAvIOmhteecie+8ieeCueW8gOaXtuaMguWcqOinpuWPkeeJqeaXgeeahOWujOaVtOmdouadvyAqL1xuICBwcml2YXRlIHBvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBvcEtpbmQ6IEhvc3RLaW5kIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcG9wT3V0c2lkZTogKChlOiBQb2ludGVyRXZlbnQpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG4gIC8qKiDmjaLlvaLmgIHnurjniYfvvJrov57ngrnkuKTkuIvml7blkI7kuIDmrKHkvZzlup/liY3kuIDmrKEgKi9cbiAgcHJpdmF0ZSBtb3JwaFRva2VuID0gMDtcbiAgcHJpdmF0ZSBtb3JwaEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKHBsdWdpbjogQnpIb21lUGx1Z2luLCBwYW5lbDogUGFuZWwsIGNvcHlJZDogc3RyaW5nKSB7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5wYW5lbCA9IHBhbmVsO1xuICAgIHRoaXMuY29weUlkID0gY29weUlkO1xuICAgIC8vIOaWsOW7uuWJr+acrOaXtiByZXN0b3JlKCkg6L+Y5rKh6LeR77yM5YWI5oqK5oyB5LmF5YyW55qE5L2N572uL+WwuuWvuOaOpeS9j++8m+WQpuWImSBzaG93RmxvYXQg55qEIHBlcnNpc3Qg5Lya5oqK5a6D5YaZ5ZueIG51bGxcbiAgICBjb25zdCBkYXRhID0gcGx1Z2luLmdldENvcHlEYXRhKGNvcHlJZCkgYXMgSG9zdERhdGE7XG4gICAgaWYgKHBsdWdpbi5yZXN0b3JlRmxvYXQpIHtcbiAgICAgIGlmIChkYXRhPy5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KSkge1xuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xuICAgICAgfVxuICAgICAgaWYgKGRhdGE/LmZsb2F0U2l6ZSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUudykgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLmgpXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XG4gICAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XG4gICAgICB9XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICB0aGlzLmtpbmQgPSAoTEVHQUNZX0tJTkRbcmF3XSA/PyAocmF3IHx8ICdmbG9hdCcpKSBhcyBIb3N0S2luZDtcbiAgICAvLyDlupXmoI/mjInmlbDph4/pmY3moaPjgIE3MiUg5LiK6ZmQ6YO96Lef6KeG5Y+j5a695bqm5pyJ5YWz77yb56qX5Y+j5Y+Y5LqG6KaB6YeN5paw5o6SXG4gICAgdGhpcy5yZXNpemVIYW5kbGVyID0gKCkgPT4gdGhpcy5yZWZyZXNoQ2hyb21lKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XG4gIH1cblxuICBwcml2YXRlIGdldCB2aWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi52aWV3VHlwZU9mKHRoaXMuY29weUlkKTtcbiAgfVxuXG4gIC8qKiDlk6rku73pnaLmnb/ooqvnorDov4fvvIzlkb3ku6TpnaLmnb/nmoQgcGxhY2Uvb3BlbiDlsLHkvZznlKjkuo7lk6rku70gKi9cbiAgcHJpdmF0ZSBtYXJrQWN0aXZlKCk6IHZvaWQge1xuICAgIHRoaXMucGx1Z2luLnNldEFjdGl2ZUNvcHkodGhpcy5jb3B5SWQpO1xuICB9XG5cbiAgcHJpdmF0ZSByYWlzZUZsb2F0KCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5mbG9hdExheWVyPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGlmIChmbG9hdFogPj0gNDQpIGZsb2F0WiA9IDIwO1xuICAgIHRoaXMuZmxvYXRMYXllci5zdHlsZS56SW5kZXggPSBTdHJpbmcoKytmbG9hdFopO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXQgYXBwKCk6IGFueSB7XG4gICAgcmV0dXJuIHRoaXMucGx1Z2luLmFwcDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOeUn+WRveWRqOacnyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDlkK/liqjmgaLlpI3vvJrlj6rmjILluLjpqbvlvaLmgIHvvIjlupXmoI8gLyDngbXliqjlspsgLyDotLTovrkgLyDlm77moIflhaXlj6PvvInvvIzlhoXlrrnkuI3oh6rliqjmiZPlvIAgKi9cbiAgYXN5bmMgcmVzdG9yZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkYXRhID0gdGhpcy5wbHVnaW4uZ2V0Q29weURhdGEodGhpcy5jb3B5SWQpIGFzIEhvc3REYXRhO1xuICAgIGlmICh0aGlzLnBsdWdpbi5yZXN0b3JlRmxvYXQpIHtcbiAgICAgIGlmIChkYXRhPy5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KSkge1xuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xuICAgICAgfVxuICAgICAgaWYgKGRhdGE/LmZsb2F0U2l6ZSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUudykgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLmgpXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XG4gICAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XG4gICAgICB9XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICBjb25zdCBraW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gcmF3KSBhcyBIb3N0S2luZCB8ICcnO1xuICAgIGlmICgha2luZCkgcmV0dXJuO1xuICAgIC8vIOahjOmdouWtmOeahCByaWJib24gLyDlupXmoI8gLyDotLTovrnvvIzlnKjnp7vliqjnq6/msqHmnInokL3ohJrngrnvvJvkuIvmrKHmiZPlvIDnm7TmjqXnu5nmta7nqpdcbiAgICBpZiAoUGxhdGZvcm0uaXNNb2JpbGUgJiYgIVsnZmxvYXQnLCAnbGVmdCcsICdyaWdodCcsICd0YWInXS5pbmNsdWRlcyhraW5kKSkge1xuICAgICAgdGhpcy5raW5kID0gJ2Zsb2F0JztcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5raW5kID0ga2luZCBhcyBIb3N0S2luZDtcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScpIHRoaXMubW91bnRCb3R0b20oKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJykgdGhpcy5tb3VudElzbGFuZCgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnKSB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLXJpZ2h0JykgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicpIHRoaXMubW91bnRSaWJib25FbnRyeSgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInKSB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG4gICAgLy8g6YeN5ZCv5ZCO5bi46am76Kem5Y+R54mp5Lmf6L276L276LW35LiA5qyh77yI5Y6f5Z6L6YeM55qEIGRvY2tSaXNlIC8gaXNsYW5kRHJvcCAvIHJhaWxJbiAvIHNwb3RQdWxzZe+8iVxuICAgIGlmICghWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSB0aGlzLmVudGVyKGtpbmQgYXMgSG9zdEtpbmQpO1xuICB9XG5cbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xuICBvcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5vcGVuRWRnZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICBjYXNlICdib3R0b20nOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgICAgdGhpcy5zaG93UG9wKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChvd25lciAmJiAob3duZXIgPT09ICdib3R0b20nIHx8IG93bmVyID09PSAnaXNsYW5kJyB8fCBvd25lciA9PT0gJ3JpYmJvbicgfHwgb3duZXIgPT09ICdzdGF0dXNiYXInIHx8IG93bmVyID09PSAnaGVhZGVyJykpIHtcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICB9XG5cbiAgaXNWaXNpYmxlKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGhpcy5mbG9hdExheWVyICYmIHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkge1xuICAgICAgcmV0dXJuIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ICE9PSAnbm9uZSc7XG4gICAgfVxuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5rWu56qXID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgc2hvd0Zsb2F0KCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGNvbnN0IGxheWVyID0gdGhpcy5lbnN1cmVGbG9hdExheWVyKCk7XG4gICAgbGF5ZXIuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgaWYgKCFyb290LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLXJlc2l6ZScpKSB7XG4gICAgICBjb25zdCBjb3JuZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XG4gICAgICBjb3JuZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtcmVzaXplJztcbiAgICAgIHJvb3QuYXBwZW5kQ2hpbGQoY29ybmVyKTtcbiAgICB9XG4gICAgbGF5ZXIuc3R5bGUuZGlzcGxheSA9ICcnO1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1mbG9hdCcpO1xuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1lbWJlZGRlZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnLCAnYnotaG9tZS1ob3N0LS1wb3AnKTtcbiAgICBpZiAodGhpcy5mbG9hdFNpemUpIHRoaXMuYXBwbHlGbG9hdFNpemUocm9vdCwgdGhpcy5kaXNwbGF5RmxvYXRTaXplKCkpO1xuICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5jbGFtcEZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpKTtcbiAgICBlbHNlIHtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgfVxuICAgIHRoaXMucmFpc2VGbG9hdCgpO1xuICAgIHRoaXMub2JzZXJ2ZUZsb2F0UmVzaXplKHJvb3QpO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdCgnZmxvYXQnLCBLSU5EX05BTUUuZmxvYXQpO1xuICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLmVudGVyKCdmbG9hdCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlRmxvYXQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcikgdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgdGhpcy5yZW1vdmVFc2MoKTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlRmxvYXRMYXllcigpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLmZsb2F0TGF5ZXI7XG4gICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBsYXllci5jbGFzc05hbWUgPSAnYnotaG9tZS1mbG9hdC1sYXllcic7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XG4gICAgdGhpcy5mbG9hdExheWVyID0gbGF5ZXI7XG4gICAgcmV0dXJuIGxheWVyO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseUZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHZvaWQge1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChwb3MueCl9cHhgO1xuICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChwb3MueSl9cHhgO1xuICB9XG5cbiAgLyoqIOemu+W8gOa1rueql+aXtua4heaOieiusOW/huWwuuWvuO+8muS+p+agjyAvIOagh+etvumhtSAvIOi0tOi+uemDveacieWQhOiHqueahCAxMDAlIOWuveW6pu+8jOS4jeiDveW4puedgCA4ODAg6L+b5Y67ICovXG4gIHByaXZhdGUgY2xlYXJGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gJyc7XG4gICAgcGFuZWwuc3R5bGUuaGVpZ2h0ID0gJyc7XG4gIH1cblxuICAvKiog5rWu56qX5bC65a+45oyJ6KeG5Y+j5pS25LiA5LiL77ya5qGM6Z2i5a2Y55qE5pivIDg0MMOXNjAw77yI5LiO5Y6f5Z6L5LiA6Ie077yJ77yM5omL5py6IDM5MCDlrr3kuI3og73nhafmkKwgKi9cbiAgcHJpdmF0ZSBkaXNwbGF5RmxvYXRTaXplKCk6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB7XG4gICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmZsb2F0U2l6ZSA/PyB7IHc6IDg0MCwgaDogNjAwIH07XG4gICAgY29uc3QgbWF4VyA9IE1hdGgubWF4KDMwMCwgd2luZG93LmlubmVyV2lkdGggLSAxNik7XG4gICAgY29uc3QgbWF4SCA9IE1hdGgubWF4KDI2MCwgd2luZG93LmlubmVySGVpZ2h0IC0gMTYpO1xuICAgIHJldHVybiB7IHc6IE1hdGgubWluKHNhdmVkLncsIG1heFcpLCBoOiBNYXRoLm1pbihzYXZlZC5oLCBtYXhIKSB9O1xuICB9XG5cbiAgLyoqIOiusOa1rueql+WwuuWvuO+8mnJlc2l6ZSDmiYvmn4TkvZznlKjlnKggLmJ6aG0tcGFuZWwg5LiK77yM5YaF6IGU5qC35byP5Lmf6JC95a6DICovXG4gIHByaXZhdGUgYXBwbHlGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQsIHNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSk6IHZvaWQge1xuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XG4gICAgcGFuZWwuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNpemUudyl9cHhgO1xuICAgIHBhbmVsLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoc2l6ZS5oKX1weGA7XG4gIH1cblxuICAvKiog55So5oi35ouW5Y+z5LiL6KeS5pS55bC65a+45ZCO6K6w5LiL5p2l77yb5Y+q5Zyo5rWu56qX5oCB5LiU5qGM6Z2i56uv6K6w77yM5bWM6L+b5L6n5qCPL+enu+WKqOerr+WFqOWxj+eahOS4jeeulyAqL1xuICBwcml2YXRlIG9ic2VydmVGbG9hdFJlc2l6ZShyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlcj8uZGlzY29ubmVjdCgpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XG4gICAgaWYgKHR5cGVvZiBSZXNpemVPYnNlcnZlciA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybjtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICBpZiAodGhpcy5raW5kICE9PSAnZmxvYXQnIHx8ICFyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHJldHVybjtcbiAgICAgIGlmICh3aW5kb3cuaW5uZXJXaWR0aCA8PSA3NjgpIHJldHVybjtcbiAgICAgIC8vIOeUqCBvZmZzZXRXaWR0aCAvIG9mZnNldEhlaWdodCDluIPlsYDlsLrlr7jvvJrlhaXlnLrliqjnlLvluKYgc2NhbGXvvIxnZXRCb3VuZGluZ0NsaWVudFJlY3Qg5Lya5oqKIDc2MCDph4/miJAgNzQ5XG4gICAgICBjb25zdCB3ID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRXaWR0aCk7XG4gICAgICBjb25zdCBoID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRIZWlnaHQpO1xuICAgICAgaWYgKHcgPCAzMDAgfHwgaCA8IDI2MCkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuZmxvYXRTaXplICYmIE1hdGguYWJzKHRoaXMuZmxvYXRTaXplLncgLSB3KSA8IDEgJiYgTWF0aC5hYnModGhpcy5mbG9hdFNpemUuaCAtIGgpIDwgMSkgcmV0dXJuO1xuICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHcsIGggfTtcbiAgICAgIHRoaXMucGVyc2lzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlci5vYnNlcnZlKHBhbmVsKTtcbiAgfVxuXG4gIC8qKiDmgaLlpI3orrDlv4bkvY3nva7ml7blpLnlm57op4blj6PvvJrmjaLov4fmmL7npLrlmaggLyDmlLnov4fnvKnmlL7lkI7vvIzml6flnZDmoIflj6/og73mlbTlnZfokL3lnKjlsY/luZXlpJYgKi9cbiAgcHJpdmF0ZSBjbGFtcEZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gICAgY29uc3QgciA9IHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IHIud2lkdGggfHwgODQwO1xuICAgIGNvbnN0IGggPSByLmhlaWdodCB8fCA2MDA7XG4gICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KDgsIHdpbmRvdy5pbm5lcldpZHRoIC0gdyAtIDgpO1xuICAgIGNvbnN0IG1heFkgPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJIZWlnaHQgLSBoIC0gOCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IE1hdGgubWluKE1hdGgubWF4KDgsIHBvcy54KSwgbWF4WCksXG4gICAgICB5OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueSksIG1heFkpLFxuICAgIH07XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDljp/nlJ/kvqfmoI8gLyDmoIfnrb7pobUgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBhc3luYyBvcGVuU2lkZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgbGV0IGxlYWYgPSBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYodGhpcy52aWV3VHlwZSwgc2lkZSwge1xuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgIH0pO1xuICAgIGlmICh0aGlzLmlzU3RhbGVMZWFmKGxlYWYpKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgICAgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZih0aGlzLnZpZXdUeXBlLCBzaWRlLCB7XG4gICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5raW5kID0gc2lkZTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBhc3luYyBvcGVuVGFiKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICAvLyDlj6rlpI3nlKjkuLvljLrln5/nmoTpppbpobXmoIfnrb7vvJvkvqfmoI/ph4zpgqPku73kuI3nrpfvvIjlkKbliJnjgIzmi5bliLDmoIfnrb7moI/jgI3kvJrmiorpnaLmnb/nlZnlnKjkvqfmoI/vvIlcbiAgICBsZXQgZXhpc3RpbmcgPSAodGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pXG4gICAgICAuZmluZCgobCkgPT4gdGhpcy5zaWRlT2YobCkgPT09IG51bGwpO1xuICAgIGlmIChleGlzdGluZyAmJiB0aGlzLmlzU3RhbGVMZWFmKGV4aXN0aW5nKSkge1xuICAgICAgZXhpc3RpbmcuZGV0YWNoKCk7XG4gICAgICBleGlzdGluZyA9IHVuZGVmaW5lZDtcbiAgICB9XG4gICAgY29uc3QgbGVhZjogV29ya3NwYWNlTGVhZiA9IGV4aXN0aW5nID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcbiAgICBlbHNlIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogdGhpcy52aWV3VHlwZSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMobGVhZik7XG4gICAgdGhpcy5raW5kID0gJ3RhYic7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCd0YWInLCBLSU5EX05BTUUudGFiKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog54Ot6YeN6L295ZCO5pen5o+S5Lu255WZ5LiL55qE5ZCM57G75Z6L6KeG5Zu+77yaaW5zdGFuY2VvZiDkuI3orqTvvIzlvpfmjaLkuIDkuKrnnJ/mraPlsZ7kuo7mnKzova7mj5Lku7bnmoTop4blm74gKi9cbiAgcHJpdmF0ZSBpc1N0YWxlTGVhZihsZWFmOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB8IHVuZGVmaW5lZCk6IGJvb2xlYW4ge1xuICAgIGlmICghbGVhZikgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgeyBnZXRWaWV3VHlwZT86ICgpID0+IHN0cmluZyB9IHwgbnVsbDtcbiAgICByZXR1cm4gdmlldz8uZ2V0Vmlld1R5cGU/LigpID09PSB0aGlzLnZpZXdUeXBlICYmICEodmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IHRoaXMudmlld1R5cGUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB9XG4gIH1cblxuICAvKiog6KeG5Zu+5omT5byA77ya6Z2i5p2/5qC55pCs6L+b6KeG5Zu+5a655ZmoICovXG4gIGF0dGFjaFRvVmlldyh2aWV3OiBIb21lVmlldyk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHZpZXcuY29udGVudEVsKSB2aWV3LmNvbnRlbnRFbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnKTtcbiAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvcCcpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgY29uc3QgbGVhZiA9ICh2aWV3IGFzIHVua25vd24gYXMgeyBsZWFmPzogV29ya3NwYWNlTGVhZiB9KS5sZWFmO1xuICAgIHRoaXMua2luZCA9IGxlYWYgPyAodGhpcy5zaWRlT2YobGVhZikgPz8gJ3RhYicpIDogJ3RhYic7XG4gICAgY29uc3QgaXNUYWIgPSB0aGlzLmtpbmQgPT09ICd0YWInO1xuICAgIC8vIOagh+etvumhteS4juS+p+agj+mhteeahOWuueWZqOeVmeeZveS4jeWQjO+8muagh+etvumhteeFp+edgOWOn+WeiyAucGFuZS0tdGFiIOeahCAyNC8zNi8xOCDkuI4gOTYwIOWxheS4rVxuICAgIHZpZXcuY29udGVudEVsLmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtdmlldy1jb250ZW50LS10YWInLCBpc1RhYik7XG4gICAgdmlldy5jb250ZW50RWwuY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS12aWV3LWNvbnRlbnQtLXNpZGUnLCAhaXNUYWIpO1xuICAgIGlmIChsZWFmKSB0aGlzLmJpbmRUYWJIZWFkZXIobGVhZik7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KHRoaXMua2luZCwgS0lORF9OQU1FW3RoaXMua2luZF0pO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgIHRoaXMuZW50ZXIodGhpcy5raW5kKTtcbiAgICBpZiAobGVhZiAmJiBpc1RhYikgdGhpcy5nbG93VGFiSGVhZGVyKGxlYWYpO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyoqIOinhuWbvuWFs+mXre+8iOeUqOaIt+eCuSDDlyAvIOaPkuS7tuWNuOi9ve+8ie+8mumdouadv+agueWFiOWvhOWtmO+8jOS4jemUgOavgSAqL1xuICBkZXRhY2hGcm9tVmlldyh2aWV3OiBIb21lVmlldyk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHZpZXcuY29udGVudEVsLmNvbnRhaW5zKHJvb3QpKSB0aGlzLmhpZGVQYW5lbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaWRlT2YobGVhZjogV29ya3NwYWNlTGVhZik6ICdsZWZ0JyB8ICdyaWdodCcgfCBudWxsIHtcbiAgICBjb25zdCBlbCA9IChsZWFmIGFzIHVua25vd24gYXMgeyBjb250YWluZXJFbD86IEhUTUxFbGVtZW50IH0pLmNvbnRhaW5lckVsO1xuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKSByZXR1cm4gJ2xlZnQnO1xuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtcmlnaHQtc3BsaXQnKSkgcmV0dXJuICdyaWdodCc7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlupXpg6ggRG9jayA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50Qm90dG9tKCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICh0aGlzLmJvdHRvbUVsPy5pc0Nvbm5lY3RlZCkge1xuICAgICAgdGhpcy5zeW5jQm90dG9tSXRlbXMoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgZG9jayA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcbiAgICBjb25zdCBncmlwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgZ3JpcC50eXBlID0gJ2J1dHRvbic7XG4gICAgZ3JpcC5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20tZ3JpcCc7XG4gICAgZ3JpcC50aXRsZSA9ICfmi5bliqjmjaLlvaLmgIEnO1xuICAgIGdyaXAuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+aLluWKqOaNouW9ouaAgScpO1xuICAgIGdyaXAuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKCdncmlwJywgMTQpO1xuICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGdyaXApO1xuICAgIGNvbnN0IGl0ZW1zID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgaXRlbXMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW1zJztcbiAgICBjb25zdCBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XG4gICAgZGl2LmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1kaXYnO1xuICAgIGNvbnN0IGhvbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBob21lLnR5cGUgPSAnYnV0dG9uJztcbiAgICBob21lLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1ob21lIGJ6LWhvbWUtcG9wLXRyaWdnZXInO1xuICAgIGhvbWUudGl0bGUgPSAn5YWl5Y+jJztcbiAgICBob21lLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcbiAgICBob21lLmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtYm90dG9tLWJyYW5kXCI+JHticmFuZEh0bWwoMTUpfTwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtYm90dG9tLXR4dFwiPuWFpeWPozwvc3Bhbj5gXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6LWhvbWUtdGRvdHNcIj48aT48L2k+PGk+PC9pPjxpPjwvaT48L3NwYW4+JztcbiAgICBob21lLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XG4gICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xuICAgICAgdGhpcy50b2dnbGVQb3AoJ2JvdHRvbScpO1xuICAgIH0pO1xuICAgIGRvY2suYXBwZW5kKGdyaXAsIGl0ZW1zLCBkaXYsIGhvbWUpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZG9jayk7XG4gICAgdGhpcy5ib3R0b21FbCA9IGRvY2s7XG4gICAgdGhpcy5ib3R0b21JdGVtc0VsID0gaXRlbXM7XG4gICAgdGhpcy5ib3R0b21Ib21lRWwgPSBob21lO1xuICAgIHRoaXMua2luZCA9ICdib3R0b20nO1xuICAgIHRoaXMuc3luY0JvdHRvbUl0ZW1zKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKipcbiAgICog5bqV5qCP5YWl5Y+j5YWo5pi+77yI5Y6f5Z6L5pS55YqoIDAy77yJ77ya4omkNyDnlKggNDBweOOAgTjigJMxMiDnlKggMzTjgIExM+KAkzE4IOeUqCAyOOOAgT4xOCDnlKggMjTvvIzmnIDkvY4gMjLvvJtcbiAgICog56qX5Y+jIDcyJSDku43oo4XkuI3kuIvlsLHmnKvlsL7ooaXjgIzii6/jgI3vvIzngrnlvIDlrozmlbTpnaLmnb/jgIJcbiAgICovXG4gIHByaXZhdGUgc3luY0JvdHRvbUl0ZW1zKCk6IHZvaWQge1xuICAgIGNvbnN0IGRvY2sgPSB0aGlzLmJvdHRvbUVsO1xuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5ib3R0b21JdGVtc0VsO1xuICAgIGlmICghZG9jayB8fCAhaXRlbXMgfHwgIWRvY2suaXNDb25uZWN0ZWQpIHJldHVybjtcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCk7XG4gICAgY29uc3QgY291bnQgPSBlbnRyaWVzLmxlbmd0aDtcbiAgICBjb25zdCB0aWVyID0gY291bnQgPD0gNyA/IDQwIDogY291bnQgPD0gMTIgPyAzNCA6IGNvdW50IDw9IDE4ID8gMjggOiAyNDtcbiAgICBjb25zdCBtYXhXaWR0aCA9IE1hdGgubWF4KDI0MCwgTWF0aC5mbG9vcih3aW5kb3cuaW5uZXJXaWR0aCAqIDAuNzIpKTtcbiAgICBkb2NrLnN0eWxlLm1heFdpZHRoID0gYCR7bWF4V2lkdGh9cHhgO1xuXG4gICAgY29uc3QgZ3JpcFcgPSAyMDtcbiAgICBjb25zdCBob21lVyA9IHRoaXMuYm90dG9tSG9tZUVsPy5vZmZzZXRXaWR0aCB8fCA4MjtcbiAgICBjb25zdCBmaXhlZCA9IDE4ICsgNSAqIDMgKyA5ICsgZ3JpcFcgKyBob21lVzsgLy8gcGFkZGluZyArIGRvY2sgZ2FwICsg5YiG6ZqU57q/ICsg5oqK5omLICsg5YWl5Y+jXG4gICAgY29uc3QgZml0Rm9yID0gKHNpemU6IG51bWJlcik6IG51bWJlciA9PiBNYXRoLm1heCgxLCBNYXRoLmZsb29yKChtYXhXaWR0aCAtIGZpeGVkICsgNCkgLyAoc2l6ZSArIDQpKSk7XG4gICAgbGV0IHNpemUgPSB0aWVyO1xuICAgIGxldCBmaXQgPSBmaXRGb3Ioc2l6ZSk7XG4gICAgd2hpbGUgKGZpdCA8IGNvdW50ICYmIHNpemUgPiAyMikge1xuICAgICAgc2l6ZSAtPSAyO1xuICAgICAgZml0ID0gZml0Rm9yKHNpemUpO1xuICAgIH1cbiAgICBkb2NrLnN0eWxlLnNldFByb3BlcnR5KCctLWJ6LWRvY2staXRlbScsIGAke3NpemV9cHhgKTtcbiAgICBjb25zdCBsaW1pdCA9IGZpdCA+PSBjb3VudCA/IGNvdW50IDogTWF0aC5tYXgoMSwgZml0IC0gMSk7XG5cbiAgICBpdGVtcy5pbm5lckhUTUwgPSAnJztcbiAgICBmb3IgKGNvbnN0IGUgb2YgZW50cmllcy5zbGljZSgwLCBsaW1pdCkpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSc7XG4gICAgICBidG4uZGF0YXNldC50aXAgPSBlLm5hbWU7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgZS5uYW1lKTtcbiAgICAgIGlmIChlLmNvbG9yKSBidG4uc3R5bGUuY29sb3IgPSBlLmNvbG9yO1xuICAgICAgYnRuLmlubmVySFRNTCA9IGVudHJ5R2x5cGhIdG1sKGUsIE1hdGgubWF4KDEyLCBNYXRoLnJvdW5kKHNpemUgKiAwLjUpKSk7XG4gICAgICB0aGlzLm1vdW50THVjaWRlKGJ0bik7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgIHRoaXMucnVuRW50cnkoZSk7XG4gICAgICB9KTtcbiAgICAgIGl0ZW1zLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuICAgIGlmIChsaW1pdCA8IGNvdW50KSB7XG4gICAgICBjb25zdCBtb3JlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBtb3JlLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIG1vcmUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0gYnotaG9tZS1ib3R0b20tbW9yZSc7XG4gICAgICBtb3JlLmRhdGFzZXQudGlwID0gYOi/mOaciSAke2NvdW50IC0gbGltaXR9IOS4quWFpeWPoyDCtyDngrnlvIDlrozmlbTpnaLmnb9gO1xuICAgICAgbW9yZS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCBg6L+Y5pyJICR7Y291bnQgLSBsaW1pdH0g5Liq5YWl5Y+jYCk7XG4gICAgICBtb3JlLnRleHRDb250ZW50ID0gJ+KLryc7XG4gICAgICBtb3JlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XG4gICAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcbiAgICAgICAgdGhpcy5zaG93UG9wKCdib3R0b20nKTtcbiAgICAgIH0pO1xuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQobW9yZSk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFpeWPo+WinuWIoCAvIOaXtumXtOe6v+WPmOWKqOWQju+8jOe8qeeVpeW9ouaAgeS4iueahOiuoeaVsOS4juW6leagj+aOkuW4g+i3n+edgOWIt+aWsCAqL1xuICByZWZyZXNoQ2hyb21lKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmtpbmQgPT09ICdib3R0b20nKSB0aGlzLnN5bmNCb3R0b21JdGVtcygpO1xuICAgIGlmICh0aGlzLmtpbmQgPT09ICdpc2xhbmQnICYmIHRoaXMuaXNsYW5kU3ViRWwpIHtcbiAgICAgIGNvbnN0IGhvdCA9IHRoaXMucGx1Z2luLmhvdENvdW50KHRoaXMuY29weUlkKTtcbiAgICAgIHRoaXMuaXNsYW5kU3ViRWwudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6PmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XG4gICAgfVxuICAgIGlmICh0aGlzLmtpbmQgPT09ICdzdGF0dXNiYXInICYmIHRoaXMuc3RhdHVzYmFyTGFiZWxFbCkge1xuICAgICAgdGhpcy5zdGF0dXNiYXJMYWJlbEVsLnRleHRDb250ZW50ID0gYOWFpeWPoyAke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH1gO1xuICAgIH1cbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmhtumDqOeBteWKqOWymyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICh0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGlzbGFuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGlzbGFuZC5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQgYnotaG9tZS1wb3AtdHJpZ2dlcic7XG4gICAgaXNsYW5kLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgZG90cy5jbGFzc05hbWUgPSAnYnotaG9tZS10ZG90cyBiei1ob21lLWlzbGFuZC1kb3RzJztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkgKz0gMSkgZG90cy5hcHBlbmRDaGlsZChkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJykpO1xuICAgIGNvbnN0IHRpbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgdGltZS5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtdGltZSc7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICB0aW1lLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG5vdy5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhub3cuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHN1Yi5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtc3ViJztcbiAgICBjb25zdCBob3QgPSB0aGlzLnBsdWdpbi5ob3RDb3VudCh0aGlzLmNvcHlJZCk7XG4gICAgc3ViLnRleHRDb250ZW50ID0gaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+j5pyJ5Yqo6Z2ZYCA6ICfku4rlpKnov5jmsqHmnInliqjpnZknO1xuICAgIGlzbGFuZC5hcHBlbmQoZG90cywgdGltZSwgc3ViKTtcbiAgICB0aGlzLmlzbGFuZFN1YkVsID0gc3ViO1xuICAgIGlzbGFuZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xuICAgICAgdGhpcy50b2dnbGVQb3AoJ2lzbGFuZCcpO1xuICAgIH0pO1xuICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGlzbGFuZCk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChpc2xhbmQpO1xuICAgIHRoaXMuaXNsYW5kRWwgPSBpc2xhbmQ7XG4gICAgdGhpcy5raW5kID0gJ2lzbGFuZCc7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDotLTovrnoh6rliqjmmL7pmpAgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBtb3VudEVkZ2Uoc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0Jyk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIGlmICh0aGlzLmVkZ2VFbD8uaXNDb25uZWN0ZWQpIHtcbiAgICAgIGlmICh0aGlzLmtpbmQgPT09IGBlZGdlLSR7c2lkZX1gKSByZXR1cm47XG4gICAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZWRnZScpO1xuICAgIH1cbiAgICBjb25zdCBlZGdlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZWRnZS5jbGFzc05hbWUgPSBgYnotaG9tZS1lZGdlIGJ6LWhvbWUtZWRnZS0tJHtzaWRlfWA7XG4gICAgY29uc3QgcmFpbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJhaWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1yYWlsJztcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6PvvIjmi5bliqjmjaLlvaLmgIHvvIknKTtcbiAgICByYWlsLnRpdGxlID0gJ+WFpeWPoyDCtyDmi5bliqjmjaLlvaLmgIEnO1xuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgZG90cy5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLWRvdHMnO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSArPSAxKSB7XG4gICAgICBjb25zdCBkb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XG4gICAgICBkb3RzLmFwcGVuZENoaWxkKGRvdCk7XG4gICAgfVxuICAgIGNvbnN0IGNhcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBjYXAuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1jYXAnO1xuICAgIGNhcC5pbm5lckhUTUwgPSBmb3JtSWNvbkh0bWwoc2lkZSA9PT0gJ2xlZnQnID8gJ2NoZXZSaWdodCcgOiAnY2hldkxlZnQnLCAxMCk7XG4gICAgcmFpbC5hcHBlbmQoZG90cywgY2FwKTtcbiAgICBjb25zdCBwYW5lbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHBhbmVsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcGFuZWwnO1xuICAgIGVkZ2UuYXBwZW5kKHJhaWwsIHBhbmVsKTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVkZ2UpO1xuICAgIHRoaXMuZWRnZUVsID0gZWRnZTtcblxuICAgIGNvbnN0IG9wZW4gPSAoKTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xuICAgICAgaWYgKGVkZ2UuY2xhc3NMaXN0LmNvbnRhaW5zKCdiei1ob21lLWVkZ2UtLW9wZW4nKSkgcmV0dXJuO1xuICAgICAgdGhpcy5oaWRlUG9wKCk7XG4gICAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xuICAgICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XG4gICAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgICAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xuICAgICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICAgICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gICAgICAgIHRoaXMucGFuZWwuc2V0SG9zdChzaWRlID09PSAnbGVmdCcgPyAnZWRnZS1sZWZ0JyA6ICdlZGdlLXJpZ2h0JywgS0lORF9OQU1FW3NpZGUgPT09ICdsZWZ0JyA/ICdlZGdlLWxlZnQnIDogJ2VkZ2UtcmlnaHQnXSk7XG4gICAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICAgIH1cbiAgICB9O1xuICAgIGNvbnN0IHNjaGVkdWxlQ2xvc2UgPSAoKTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xuICAgICAgdGhpcy5lZGdlQ2xvc2VUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IGVkZ2UuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyksIDYyMCk7XG4gICAgfTtcbiAgICBpZiAodGhpcy5wbHVnaW4uaG92ZXJFeHBhbmQpIHJhaWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VlbnRlcicsIG9wZW4pO1xuICAgIHJhaWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcbiAgICAgIC8vIOaCrOWBnOW3sue7j+WxleW8gOaXtu+8jOi/meS4gOS4i+eCueWHu+S4jeivpeWPjeaJi+aUtui1t++8iOm8oOagh+enu+W8gOaJjeaUtu+8iVxuICAgICAgb3BlbigpO1xuICAgIH0pO1xuICAgIHRoaXMuYmluZENvbXBhY3REcmFnKHJhaWwpO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpKTtcbiAgICBwYW5lbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgZWRnZS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgdGhpcy5raW5kID0gYGVkZ2UtJHtzaWRlfWA7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5FZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IGVkZ2UgPSB0aGlzLmVkZ2VFbDtcbiAgICBpZiAoIWVkZ2UpIHJldHVybjtcbiAgICB0aGlzLmhpZGVQb3AoKTtcbiAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgIGNvbnN0IHBhbmVsID0gZWRnZS5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lZGdlLXBhbmVsJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGlmICghcGFuZWwpIHJldHVybjtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1wb3AnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XG4gICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgICB0aGlzLnBhbmVsLnNldEhvc3QodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0JywgS0lORF9OQU1FW3RoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCddKTtcbiAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgfVxuICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5Zu+5qCH5YWl5Y+j77yIcmliYm9uIC8g54q25oCB5qCPIC8g5Y+z5LiK6KeS77yJID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRSaWJib25FbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMucmliYm9uRWwpIHtcbiAgICAgIHRoaXMucmliYm9uRWwgPSB0aGlzLnBsdWdpbi5hZGRSaWJib25JY29uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB7XG4gICAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xuICAgICAgICB0aGlzLnRvZ2dsZVBvcCgncmliYm9uJyk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMucmliYm9uRWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1yaWJib24nLCAnYnotaG9tZS1wb3AtdHJpZ2dlcicpO1xuICAgICAgdGhpcy5yaWJib25FbC5pbm5lckhUTUwgPSBicmFuZEh0bWwoMTcpO1xuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcodGhpcy5yaWJib25FbCk7XG4gICAgfVxuICAgIHRoaXMua2luZCA9ICdyaWJib24nO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5wbHVnaW4uYWRkU3RhdHVzQmFySXRlbSgpO1xuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzYmFyJywgJ2J6LWhvbWUtcG9wLXRyaWdnZXInKTtcbiAgICAgIGNvbnN0IGljID0gZWwuY3JlYXRlU3Bhbih7IGNsczogJ2J6LWhvbWUtc3RhdHVzYmFyLWljJyB9KTtcbiAgICAgIGljLmlubmVySFRNTCA9IGJyYW5kSHRtbCgxMCk7XG4gICAgICBjb25zdCBsYWJlbCA9IGVsLmNyZWF0ZVNwYW4oeyB0ZXh0OiBg5YWl5Y+jICR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofWAsIGNsczogJ2J6LWhvbWUtc3RhdHVzYmFyLWxhYmVsJyB9KTtcbiAgICAgIHRoaXMuc3RhdHVzYmFyTGFiZWxFbCA9IGxhYmVsO1xuICAgICAgZWwudGl0bGUgPSAn5YWl5Y+j77yI5ouW5Yqo5o2i5b2i5oCB77yJJztcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcbiAgICAgICAgdGhpcy50b2dnbGVQb3AoJ3N0YXR1c2JhcicpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLnN0YXR1c2JhckVsID0gZWw7XG4gICAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhlbCk7XG4gICAgfVxuICAgIHRoaXMua2luZCA9ICdzdGF0dXNiYXInO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgbW91bnRIZWFkZXJFbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICB0aGlzLmluc3RhbGxIZWFkZXJBY3Rpb24oKTtcbiAgICB0aGlzLmtpbmQgPSAnaGVhZGVyJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qKiDlnKjlvZPliY3mv4DmtLvnmoTkuLvljLrln5/op4blm77lj7PkuIrop5LliqDkuIDmnprmk43kvZzlm77moIfvvIjkvqfmoI8gbGVhZiDmsqHmnInlj6/op4HpobXnnInvvIzkuI3og73pgInlroPvvIkgKi9cbiAgaW5zdGFsbEhlYWRlckFjdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCBsZWFmID0gdGhpcy5tYWluTGVhZigpO1xuICAgIGNvbnN0IHZpZXcgPSBsZWFmPy52aWV3IGFzIHVua25vd24gYXMge1xuICAgICAgYWRkQWN0aW9uPzogKGljb246IHN0cmluZywgdGl0bGU6IHN0cmluZywgY2I6IChlOiBNb3VzZUV2ZW50KSA9PiB2b2lkKSA9PiBIVE1MRWxlbWVudDtcbiAgICB9IHwgbnVsbDtcbiAgICBpZiAoIXZpZXc/LmFkZEFjdGlvbiB8fCB0aGlzLmhlYWRlclZpZXdzLmhhcyh2aWV3KSkgcmV0dXJuO1xuICAgIHRoaXMuaGVhZGVyVmlld3MuYWRkKHZpZXcpO1xuICAgIGNvbnN0IGVsID0gdmlldy5hZGRBY3Rpb24oJ2xheW91dC1ncmlkJywgJ+WFpeWPoycsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xuICAgICAgdGhpcy50b2dnbGVQb3AoJ2hlYWRlcicpO1xuICAgIH0pO1xuICAgIGlmIChlbCkge1xuICAgICAgZWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1oZWFkZXItYWN0aW9uJywgJ2J6LWhvbWUtcG9wLXRyaWdnZXInKTtcbiAgICAgIGVsLmlubmVySFRNTCA9IGJyYW5kSHRtbCgxNCk7XG4gICAgICAvLyDljp/lnosgLnRhY3QtZW50cnkg5Zyo5pyA5Y+z44CB4oCmIOS5i+WQjlxuICAgICAgaWYgKGVsLnBhcmVudEVsZW1lbnQpIGVsLnBhcmVudEVsZW1lbnQuYXBwZW5kQ2hpbGQoZWwpO1xuICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zLnB1c2goZWwpO1xuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZWwpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiDkuLvljLrln5/mnIDov5HnmoQgbGVhZu+8m2FjdGl2ZUxlYWYg5Y+v6IO95piv5L6n5qCP5Lmm562+L+aQnOe0oumhte+8jOmhteecieWbvuagh+WcqOmCo+WEv+eci+S4jeingSAqL1xuICBwcml2YXRlIG1haW5MZWFmKCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuYWN0aXZlTGVhZjtcbiAgICBpZiAoYWN0aXZlICYmIHRoaXMuc2lkZU9mKGFjdGl2ZSkgPT09IG51bGwpIHJldHVybiBhY3RpdmU7XG4gICAgY29uc3Qgd3MgPSB0aGlzLmFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyB7XG4gICAgICByb290U3BsaXQ/OiB1bmtub3duO1xuICAgICAgZ2V0TW9zdFJlY2VudExlYWY/OiAocm9vdD86IHVua25vd24pID0+IFdvcmtzcGFjZUxlYWYgfCBudWxsO1xuICAgIH07XG4gICAgY29uc3QgcmVjZW50ID0gd3MuZ2V0TW9zdFJlY2VudExlYWY/Lih3cy5yb290U3BsaXQpO1xuICAgIGlmIChyZWNlbnQgJiYgdGhpcy5zaWRlT2YocmVjZW50KSA9PT0gbnVsbCkgcmV0dXJuIHJlY2VudDtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmdouadv+WKqOS9nCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDngrnlhaXlj6PvvJrmiafooYzlkb3ku6QgLyDlm57osIPvvJvmta7nqpflvaLmgIHkuIvorqnkvY0gKi9cbiAgcnVuRW50cnkoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgaWYgKGVudHJ5LnRhcmdldCkge1xuICAgICAgdGhpcy5kaXNtaXNzRm9yTmF2aWdhdGlvbigpO1xuICAgICAgdm9pZCB0aGlzLnBsdWdpbi5ydW5FbnRyeShlbnRyeSwgdGhpcy5jb3B5SWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsZXQgb2sgPSBmYWxzZTtcbiAgICB0cnkge1xuICAgICAgaWYgKGVudHJ5LnJ1bikge1xuICAgICAgICB2b2lkIGVudHJ5LnJ1bigpO1xuICAgICAgICBvayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKGVudHJ5LmNvbW1hbmQpIHtcbiAgICAgICAgb2sgPSB0aGlzLmFwcC5jb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoZW50cnkuY29tbWFuZCkgIT09IGZhbHNlO1xuICAgICAgfVxuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDlhaXlj6PmiafooYzlpLHotKUnLCBlbnRyeS5pZCwgZSk7XG4gICAgfVxuICAgIGlmICghb2spIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3mmoLml7bkuI3lj6/nlKhgKTtcbiAgICB0aGlzLmRpc21pc3NGb3JOYXZpZ2F0aW9uKCk7XG4gIH1cblxuICAvKiog5omT5byA5YaF5a655ZCO6K6p5Ye65L2N572u77ya5rWu56qXL+i0tOi+ueaUtui1t++8m+S+p+agj+mhteOAgeagh+etvumhteeVmeedgO+8jOWGheWuueWcqOaWsOagh+etvumHjOaJk+W8gCAqL1xuICBwcml2YXRlIGRpc21pc3NGb3JOYXZpZ2F0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0JykgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICBlbHNlIGlmIChvd25lciA9PT0gJ2JvdHRvbScgfHwgb3duZXIgPT09ICdpc2xhbmQnIHx8IG93bmVyID09PSAncmliYm9uJyB8fCBvd25lciA9PT0gJ3N0YXR1c2JhcicgfHwgb3duZXIgPT09ICdoZWFkZXInKSB7XG4gICAgICB0aGlzLmhpZGVQb3AoKTtcbiAgICB9XG4gICAgZWxzZSBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICB9XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlvaLmgIHliIfmjaIgLyDmuIXnkIYgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5YWz5o6J5omA5pyJ55Sx5pys5o+S5Lu25Yib5bu655qE5Y6f55Sf6aG177yI6L+B56e75Yiw57yp55Wl5b2i5oCB5pe25YWI5pS26LWw77yM6YG/5YWN55WZ5LiL56m65qCH562+77yJICovXG4gIHByaXZhdGUgZGV0YWNoQWxsTGVhdmVzKGV4Y2VwdD86IFdvcmtzcGFjZUxlYWYpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcbiAgICAgIGlmIChsZWFmID09PSBleGNlcHQpIGNvbnRpbnVlO1xuICAgICAgbGVhZi5kZXRhY2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhpZGVQYW5lbCgpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBzaGVsZiA9IHRoaXMuZW5zdXJlU2hlbGYoKTtcbiAgICBzaGVsZi5hcHBlbmRDaGlsZChyb290KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlU2hlbGYoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnNoZWxmPy5pc0Nvbm5lY3RlZCkgcmV0dXJuIHRoaXMuc2hlbGY7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlbC5jbGFzc05hbWUgPSAnYnotaG9tZS1zaGVsZic7XG4gICAgZWwuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcbiAgICB0aGlzLnNoZWxmID0gZWw7XG4gICAgcmV0dXJuIGVsO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclBlcmlwaGVyYWwoLi4ua2luZHM6IEFycmF5PCdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZScgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic+KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBraW5kIG9mIGtpbmRzKSB7XG4gICAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgJiYgdGhpcy5ib3R0b21FbCkge1xuICAgICAgICB0aGlzLmJvdHRvbUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmJvdHRvbUVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xuICAgICAgICB0aGlzLmlzbGFuZEVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmlzbGFuZEVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XG4gICAgICAgIHRoaXMuZWRnZUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmVkZ2VFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB7XG4gICAgICAgIHRoaXMucmVtb3ZlUmliYm9uQWN0aW9uKCk7XG4gICAgICAgIGlmICh0aGlzLnJpYmJvbkVsKSB7XG4gICAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcbiAgICAgICAgICB0aGlzLnJpYmJvbkVsID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJyAmJiB0aGlzLnN0YXR1c2JhckVsKSB7XG4gICAgICAgIHRoaXMuc3RhdHVzYmFyRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuc3RhdHVzYmFyRWwgPSBudWxsO1xuICAgICAgICB0aGlzLnN0YXR1c2JhckxhYmVsRWwgPSBudWxsO1xuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykge1xuICAgICAgICBmb3IgKGNvbnN0IGVsIG9mIHRoaXMuaGVhZGVyQWN0aW9ucykgZWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucyA9IFtdO1xuICAgICAgICB0aGlzLmhlYWRlclZpZXdzLmNsZWFyKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLyoqXG4gICAqIOWbvuagh+WMuuWBnOmdoOWQjuaKiui/meaemui/mOe7meWOn+eUn+agj++8iOWOn+Wei+aUueWKqCAwNe+8ieOAglxuICAgKiBhZGRSaWJib25JY29uIOi/lOWbnueahOWPquaYr+WFg+e0oO+8jOebtOaOpSByZW1vdmUg5Y+q5pivIERPTSDmsqHkuobvvIxhY3Rpb24g6L+Y55WZ5ZyoIGxlZnRSaWJib24uaXRlbXMg6YeM77yMXG4gICAqIOmHjei9veWQjuS8mumHjeaWsOmVv+WHuuadpe+8m+W/hemhu+iwg+WGhemDqCByZW1vdmVSaWJib25BY3Rpb24ocGx1Z2luSWQ6dGl0bGUpIOaJjeeul+ecn+enu+mZpOOAglxuICAgKi9cbiAgcHJpdmF0ZSByZW1vdmVSaWJib25BY3Rpb24oKTogdm9pZCB7XG4gICAgY29uc3QgbGVmdCA9ICh0aGlzLmFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyB7XG4gICAgICBsZWZ0UmliYm9uPzogeyByZW1vdmVSaWJib25BY3Rpb24/OiAoaWQ6IHN0cmluZykgPT4gdm9pZCB9O1xuICAgIH0pPy5sZWZ0UmliYm9uO1xuICAgIGlmICghbGVmdD8ucmVtb3ZlUmliYm9uQWN0aW9uKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGxlZnQucmVtb3ZlUmliYm9uQWN0aW9uKGAke3RoaXMucGx1Z2luLm1hbmlmZXN0LmlkfTrlhaXlj6NgKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWGhemDqCBBUEkg5Y+Y5Yqo5pe26Z2Z6buY77ya6Iez5bCRIERPTSDlt7Lnu4/mkZjmjokgKi9cbiAgICB9XG4gIH1cblxuICAvKiog6Z2i5p2/5qC55b2T5YmN5oyC5Zyo5ZOq56eN5a6/5Li76YeMICovXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtcG9wLWxheWVyJykpIHJldHVybiB0aGlzLnBvcEtpbmQgPz8gdGhpcy5raW5kO1xuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHJldHVybiAnZmxvYXQnO1xuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLWVkZ2UnKSkge1xuICAgICAgcmV0dXJuICh0aGlzLmtpbmQgPT09ICdlZGdlLXJpZ2h0JyA/ICdlZGdlLXJpZ2h0JyA6ICdlZGdlLWxlZnQnKSBhcyBIb3N0S2luZDtcbiAgICB9XG4gICAgY29uc3QgbGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XG4gICAgaWYgKGxlYWYpIHJldHVybiB0aGlzLnNpZGVPZihsZWFmKSA/PyAndGFiJztcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgaG9zdExlYWYocm9vdDogSFRNTEVsZW1lbnQpOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHVua25vd24gYXMgeyBjb250ZW50RWw/OiBIVE1MRWxlbWVudCB9O1xuICAgICAgaWYgKHZpZXc/LmNvbnRlbnRFbD8uY29udGFpbnMocm9vdCkpIHJldHVybiBsZWFmO1xuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IEVTQyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEVzYygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5lc2NIYW5kbGVyKSByZXR1cm47XG4gICAgdGhpcy5lc2NIYW5kbGVyID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScpIHJldHVybjtcbiAgICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgICAvLyDmnInmqKHmgIHmoYblvIDnnYDvvIjlronoo4XnqpcgLyDliKvnmoTmj5Lku7bnmoTlvJXlr7znqpfvvInml7bvvIxFc2Mg5b2S5a6D77yM5Yir6aG65bim5oqK6Z2i5p2/5Lmf5YWz5LqGXG4gICAgICBpZiAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLm1vZGFsLWNvbnRhaW5lcicpKSByZXR1cm47XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5lc2NIYW5kbGVyLCB0cnVlKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVtb3ZlRXNjKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5lc2NIYW5kbGVyKSByZXR1cm47XG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuZXNjSGFuZGxlciwgdHJ1ZSk7XG4gICAgdGhpcy5lc2NIYW5kbGVyID0gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOaLluWKqO+8iOaoquadoCDihpIg6JC954K5IOKGkiDmkKzlrrbvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKipcbiAgICog5Y6f55Sf5qCH562+5aS05Lmf5b2T5ouW5Yqo5omL5p+E77ya6Z2i5p2/5Y+Y5oiQ5qCH562+5ZCO77yM55So5oi356ys5LiA5Y+N5bqU5piv5ouW5qCH562+5pys6Lqr77yMXG4gICAqIOS4jeaYr+aLlumHjOmdoumCo+adoSAxMnB4IOe7huadoOOAglxuICAgKlxuICAgKiDov5nph4zlv4XpobvmioogT2JzaWRpYW4g6Ieq5bex55qE5qCH562+5ouW5ou95oyh5o6J77ya5qCH562+5aS05pivIGRyYWdnYWJsZSDlhYPntKDvvIzljp/nlJ9cbiAgICog5ouW5ou95LiA5ZCv5Yqo77yIZHJhZ3N0YXJ0IOKGkiB3b3Jrc3BhY2Uub25EcmFnTGVhZu+8iea1j+iniOWZqOWwseS8muWPkSBwb2ludGVyY2FuY2Vs77yMXG4gICAqIOaIkeS7rOeahCBwb2ludGVybW92ZSDpk77mlq3lnKjnrKwgMC41IOexs++8jOiQveeCueWIpOWumuWOi+aguei3keS4jeWIsOKAlOKAlOS6juaYr+aLluWIsOWxj+W5lVxuICAgKiDkuK3pl7Tlj6rkvJrooqvljp/nlJ/mi5bmiJDkuLvljLrln5/moIfnrb7vvIzmi5bliLDlip/og73ljLrkuZ/msqHlj43lupTjgIJcbiAgICpcbiAgICog5oum5oiq54K55pS+5ZyoIHdpbmRvdyDnmoTmjZXojrfpmLbmrrXvvJrmr5TmoIfnrb7lpLToh6rlt7HnmoQgZHJhZ3N0YXJ0IOebkeWQrOabtOaXqeaJp+ihjO+8jFxuICAgKiDov5jog73pobrmiYvorqkgbW91c2Vkb3duIC8gcG9pbnRlcmRvd24g5LiN5YaN5b6A5LiL5Lyg77yM5Y6f55Sf5ouW5ou96L+e6LW35omL6YO95LiN5Lya5pyJ44CCXG4gICAqL1xuICBwcml2YXRlIGJpbmRUYWJIZWFkZXIobGVhZjogV29ya3NwYWNlTGVhZik6IHZvaWQge1xuICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IHRhYkhlYWRlckVsPzogSFRNTEVsZW1lbnQgfSkudGFiSGVhZGVyRWw7XG4gICAgaWYgKCFlbCkgcmV0dXJuO1xuICAgIHRoaXMudGFiSGVhZGVyTGVhdmVzLnNldChlbCwgbGVhZik7XG4gICAgdGhpcy5ndWFyZE5hdGl2ZVRhYkRyYWcoKTtcbiAgICBpZiAoZWwuZGF0YXNldC5iekRyYWdCb3VuZCA9PT0gJzEnKSByZXR1cm47XG4gICAgZWwuZGF0YXNldC5iekRyYWdCb3VuZCA9ICcxJztcbiAgICBlbC5kYXRhc2V0LmJ6SG9tZVRhYiA9ICcxJztcbiAgICBlbC5zZXRBdHRyaWJ1dGUoJ3RpdGxlJywgJ+aLluWKqOagh+etvuaNouW9ouaAgScpO1xuICAgIC8vIOWPjOS/nemZqe+8muacieS6m+eJiOacrOS8mumHjeaWsOaKiuagh+etvuWktOiuvuaIkOWPr+aLlu+8jOeql+WPo+e6pyBkcmFnc3RhcnQg5oum5oiq5LuN5YWc5bqVXG4gICAgZWwuc2V0QXR0cmlidXRlKCdkcmFnZ2FibGUnLCAnZmFsc2UnKTtcbiAgfVxuXG4gIC8qKiDoo4XkuIDmrKEgd2luZG93IOe6p+aLpuaIqu+8m+eCueWFs+mXreaMiemSruimgeaUvuihjO+8jOS4jeiDveaKiuWFs+mXreS5n+WQg+S6hiAqL1xuICBwcml2YXRlIGd1YXJkTmF0aXZlVGFiRHJhZygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy50YWJEcmFnR3VhcmQpIHJldHVybjtcbiAgICBjb25zdCBoZWFkZXJPZiA9ICh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiB7XG4gICAgICBjb25zdCBlbCA9IHRhcmdldCBhcyBFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmICghZWwgfHwgdHlwZW9mIGVsLmNsb3Nlc3QgIT09ICdmdW5jdGlvbicpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgaGVhZGVyID0gZWwuY2xvc2VzdCgnLndvcmtzcGFjZS10YWItaGVhZGVyW2RhdGEtYnotaG9tZS10YWI9XCIxXCJdJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgICAgcmV0dXJuIGhlYWRlciAmJiB0aGlzLnRhYkhlYWRlckxlYXZlcy5oYXMoaGVhZGVyKSA/IGhlYWRlciA6IG51bGw7XG4gICAgfTtcbiAgICBjb25zdCBpc0Nsb3NlQnV0dG9uID0gKHRhcmdldDogRXZlbnRUYXJnZXQgfCBudWxsKTogYm9vbGVhbiA9PiB7XG4gICAgICBjb25zdCBlbCA9IHRhcmdldCBhcyBFbGVtZW50IHwgbnVsbDtcbiAgICAgIHJldHVybiAhIWVsICYmIHR5cGVvZiBlbC5jbG9zZXN0ID09PSAnZnVuY3Rpb24nXG4gICAgICAgICYmICEhZWwuY2xvc2VzdCgnLndvcmtzcGFjZS10YWItaGVhZGVyLWlubmVyLWNsb3NlLWJ1dHRvbicpO1xuICAgIH07XG4gICAgY29uc3QgcG9pbnRlcmRvd24gPSAoZTogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICAgIGNvbnN0IGhlYWRlciA9IGhlYWRlck9mKGUudGFyZ2V0KTtcbiAgICAgIGlmICghaGVhZGVyIHx8IGlzQ2xvc2VCdXR0b24oZS50YXJnZXQpKSByZXR1cm47XG4gICAgICAvLyDmi6blnKggT2JzaWRpYW4g5YmN6Z2i77ya5qCH562+5aS055qEIHBvaW50ZXJkb3duL21vdXNlZG93biDnm5HlkKzpg73kuI3lho3mlLbliLBcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICB0aGlzLmJlZ2luRHJhZyhlLCB0cnVlKTtcbiAgICB9O1xuICAgIGNvbnN0IG1vdXNlZG93biA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB7XG4gICAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICAgIGlmICghaGVhZGVyT2YoZS50YXJnZXQpIHx8IGlzQ2xvc2VCdXR0b24oZS50YXJnZXQpKSByZXR1cm47XG4gICAgICAvLyDmoIfnrb7lpLTpu5jorqTogZrnhKYv6YCJ5a2X5Lya6Lef5oiR5Lus55qE5ouW5Yqo5omT5p6277ybY2xpY2sg5LiN5Y+XIHByZXZlbnREZWZhdWx0IOW9seWTjVxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICB9O1xuICAgIGNvbnN0IGRyYWdzdGFydCA9IChlOiBEcmFnRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIGlmICghaGVhZGVyT2YoZS50YXJnZXQpKSByZXR1cm47XG4gICAgICAvLyDmoLjlv4PvvJrljp/nlJ/moIfnrb7mi5bmi73vvIh3b3Jrc3BhY2Uub25EcmFnTGVhZu+8ieWIsOS4jeS6huagh+etvuWktFxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICB9O1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHBvaW50ZXJkb3duLCB0cnVlKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgbW91c2Vkb3duLCB0cnVlKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignZHJhZ3N0YXJ0JywgZHJhZ3N0YXJ0LCB0cnVlKTtcbiAgICB0aGlzLnRhYkRyYWdHdWFyZCA9IHsgcG9pbnRlcmRvd24sIG1vdXNlZG93biwgZHJhZ3N0YXJ0IH07XG4gIH1cblxuICAvKiog57yp55Wl5b2i5oCB77ya5pW05Liq5YWl5Y+j6YO96IO95ouW77yM54K55LiA5LiL5LuN5piv5Y6f5p2l55qE5bGV5byAL+aJk+W8gOihjOS4uiAqL1xuICBwcml2YXRlIGJpbmRDb21wYWN0RHJhZyhlbDogSFRNTEVsZW1lbnQgfCBudWxsIHwgdW5kZWZpbmVkKTogdm9pZCB7XG4gICAgaWYgKCFlbCB8fCBlbC5kYXRhc2V0LmJ6Q29tcGFjdERyYWcgPT09ICcxJykgcmV0dXJuO1xuICAgIGVsLmRhdGFzZXQuYnpDb21wYWN0RHJhZyA9ICcxJztcbiAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWRyYWdnYWJsZScpO1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xuICAgICAgdGhpcy5iZWdpbkRyYWcoZSwgZmFsc2UsIHRydWUpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIOaLluWujOe8qeeVpeW9ouaAgeWQju+8jOa1j+iniOWZqOi/mOS8muihpeS4gOS4qiBjbGlja++8m+i/meS4queql+WPo+WGheWQnuaOiSAqL1xuICBwcml2YXRlIGNsaWNrQWxsb3dlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gRGF0ZS5ub3coKSA+PSB0aGlzLnN1cHByZXNzQ2xpY2tVbnRpbDtcbiAgfVxuXG4gIC8qKiDpnaLmnb/lm77moIfooajkuYvlpJbnmoTlhaXlj6Plm77moIfku43nlKggT2JzaWRpYW4g6Ieq5bim55qEIEx1Y2lkZSAqL1xuICBwcml2YXRlIG1vdW50THVjaWRlKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGZvciAoY29uc3Qgbm9kZSBvZiBBcnJheS5mcm9tKGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1iei1sdWNpZGVdJykpKSB7XG4gICAgICBzZXRJY29uKG5vZGUsIG5vZGUuZGF0YXNldC5iekx1Y2lkZSB8fCAnYm94Jyk7XG4gICAgfVxuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g57yp55Wl5b2i5oCB77ya6Kem5Y+R54mp5peB5by55Ye65a6M5pW06Z2i5p2/ID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBpc1BvcE9wZW4oKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuICEhdGhpcy5wb3BFbD8uaXNDb25uZWN0ZWQ7XG4gIH1cblxuICBwcml2YXRlIHNob3dQb3Aoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmhpZGVQb3AoKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nICYmICF0aGlzLmJvdHRvbUVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudEJvdHRvbSgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdpc2xhbmQnICYmICF0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudElzbGFuZCgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nICYmICF0aGlzLnJpYmJvbkVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudFJpYmJvbkVudHJ5KCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3N0YXR1c2JhcicgJiYgIXRoaXMuc3RhdHVzYmFyRWw/LmlzQ29ubmVjdGVkKSB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJyAmJiB0aGlzLmhlYWRlckFjdGlvbnMubGVuZ3RoID09PSAwKSB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcblxuICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gYGJ6LWhvbWUtcG9wLWxheWVyIGJ6LWhvbWUtcG9wLWxheWVyLS0ke2tpbmR9YDtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGxheWVyKTtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnLCAnYnotaG9tZS1ob3N0LS1lZGdlJywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICB0aGlzLnBhbmVsLnNldEhvc3Qoa2luZCwgS0lORF9OQU1FW2tpbmRdKTtcbiAgICB0aGlzLmtpbmQgPSBraW5kO1xuICAgIHRoaXMucG9wRWwgPSBsYXllcjtcbiAgICB0aGlzLnBvcEtpbmQgPSBraW5kO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5iaW5kUG9wT3V0c2lkZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlUG9wKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBvcE91dHNpZGUpIHtcbiAgICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5wb3BPdXRzaWRlLCB0cnVlKTtcbiAgICAgIHRoaXMucG9wT3V0c2lkZSA9IG51bGw7XG4gICAgfVxuICAgIGlmICghdGhpcy5wb3BFbCkgcmV0dXJuO1xuICAgIHRoaXMucG9wRWwucmVtb3ZlKCk7XG4gICAgdGhpcy5wb3BFbCA9IG51bGw7XG4gICAgdGhpcy5wb3BLaW5kID0gbnVsbDtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIHRoaXMucmVtb3ZlRXNjKCk7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZVBvcChraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmlzUG9wT3BlbigpKSB7XG4gICAgICB0aGlzLmhpZGVQb3AoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5zaG93UG9wKGtpbmQpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kUG9wT3V0c2lkZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wb3BPdXRzaWRlKSByZXR1cm47XG4gICAgdGhpcy5wb3BPdXRzaWRlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKCF0aGlzLnBvcEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoIXRhcmdldCkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMucG9wRWwuY29udGFpbnModGFyZ2V0KSkgcmV0dXJuO1xuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCcuYnpobS1mbWVudScpKSByZXR1cm47XG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJy5iei1ob21lLXBvcC10cmlnZ2VyJykpIHJldHVybjtcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xuICAgIH07XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLnBvcE91dHNpZGUsIHRydWUpO1xuICB9XG5cbiAgLyoqIOebtOaOpeaJk+W8gO+8iOayoeacieaXp+mdouadv+WPr+mHj++8ieaXtuaMieiQveeCueaWueWQkeWFpeWcuu+8m+aNouW9ouaAgei1sOe6uOeJh++8jOS4jei1sOi/memHjOOAglxuICAgKiAg5LiO5Y6f5Z6L5LiA6Ie077ya5bemL+WPsy/moIfnrb7pobXliqjnmoTmmK/jgIzpobXjgI3vvIzlupXmoI8v5bKbL+i0tOi+uS/kuInmnprlsI/lm77moIfliqjnmoTmmK/op6blj5HnianmnKzouqvvvIxcbiAgICogIOa1rueql+S4juW8ueWxguebtOaOpeWHuueOsO+8iOWOn+Wei+mHjOWug+S7rOeahOWFpeWcuumdoOe6uOeJhyBnaG9zdO+8ieOAgiAqL1xuICBwcml2YXRlIGVudGVyKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKHJvb3QpIHtcbiAgICAgIGZvciAoY29uc3QgY2xzIG9mIEFycmF5LmZyb20ocm9vdC5jbGFzc0xpc3QpKSB7XG4gICAgICAgIGlmIChjbHMuc3RhcnRzV2l0aCgnYnotaG9tZS1ob3N0LS1lbnRlci0nKSkgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuc2V0dGxlTm90ZShraW5kKTtcbiAgICB0aGlzLnN5bmNTcG90cyhraW5kKTtcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgfHwga2luZCA9PT0gJ2lzbGFuZCcgfHwga2luZCA9PT0gJ2VkZ2UtbGVmdCcgfHwga2luZCA9PT0gJ2VkZ2UtcmlnaHQnXG4gICAgICB8fCBraW5kID09PSAncmliYm9uJyB8fCBraW5kID09PSAnc3RhdHVzYmFyJyB8fCBraW5kID09PSAnaGVhZGVyJykge1xuICAgICAgdGhpcy5lbnRlclRyaWdnZXIoa2luZCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChraW5kID09PSAnZmxvYXQnIHx8ICFyb290KSByZXR1cm47XG4gICAgdm9pZCByb290Lm9mZnNldFdpZHRoO1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZChgYnotaG9tZS1ob3N0LS1lbnRlci0ke2tpbmR9YCk7XG4gIH1cblxuICAvKiog5bCP5Zu+5qCHL+eKtuaAgeagjy/pobXnnInlhaXlj6PvvJrlvZPliY3lvaLmgIHpgqPkuIDmnprluLjpqbvlgJ/oibLmj4/ovrnvvIjljp/lnosgLnNwb3TvvIkgKi9cbiAgcHJpdmF0ZSBzeW5jU3BvdHMoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcbiAgICB0aGlzLnJpYmJvbkVsPy5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXNwb3QnLCBraW5kID09PSAncmliYm9uJyk7XG4gICAgdGhpcy5zdGF0dXNiYXJFbD8uY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS1zcG90Jywga2luZCA9PT0gJ3N0YXR1c2JhcicpO1xuICAgIGNvbnN0IGhlYWQgPSB0aGlzLmhlYWRlckFjdGlvbnNbdGhpcy5oZWFkZXJBY3Rpb25zLmxlbmd0aCAtIDFdO1xuICAgIGhlYWQ/LmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtc3BvdCcsIGtpbmQgPT09ICdoZWFkZXInKTtcbiAgfVxuXG4gIC8qKiDljp/lnovph4zmraPmlofkvJrot5/nnYDlvaLmgIHlj5jkuIDkuIvvvJrlt6Yv5Y+z5qCP6aG15o6oIDEycHjvvIzlhbbkvZnlvaLmgIHovbvlvq7kuIvmsonkuIDmrKEgKi9cbiAgcHJpdmF0ZSBzZXR0bGVOb3RlKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XG4gICAgaWYgKGtpbmQgPT09ICd0YWInKSByZXR1cm47XG4gICAgY29uc3QgbGVhZiA9IHRoaXMubWFpbkxlYWYoKTtcbiAgICBjb25zdCB2aWV3ID0gbGVhZj8udmlldyBhcyB1bmtub3duIGFzIHsgZ2V0Vmlld1R5cGU/OiAoKSA9PiBzdHJpbmc7IGNvbnRlbnRFbD86IEhUTUxFbGVtZW50IH0gfCBudWxsO1xuICAgIGlmICghdmlldyB8fCB2aWV3LmdldFZpZXdUeXBlPy4oKSAhPT0gJ21hcmtkb3duJyB8fCAhdmlldy5jb250ZW50RWwpIHJldHVybjtcbiAgICBjb25zdCBlbCA9IHZpZXcuY29udGVudEVsO1xuICAgIGNvbnN0IGNscyA9IGtpbmQgPT09ICdsZWZ0JyA/ICdiei1ob21lLW5vdGUtc2V0dGxlLXInXG4gICAgICA6IGtpbmQgPT09ICdyaWdodCcgPyAnYnotaG9tZS1ub3RlLXNldHRsZS1sJ1xuICAgICAgICA6ICdiei1ob21lLW5vdGUtc2luayc7XG4gICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ub3RlLXNpbmsnLCAnYnotaG9tZS1ub3RlLXNldHRsZS1sJywgJ2J6LWhvbWUtbm90ZS1zZXR0bGUtcicpO1xuICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XG4gICAgZWwuY2xhc3NMaXN0LmFkZChjbHMpO1xuICAgIGNvbnN0IGRvbmUgPSAoKTogdm9pZCA9PiB7IGVsLmNsYXNzTGlzdC5yZW1vdmUoY2xzKTsgfTtcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdhbmltYXRpb25lbmQnLCBkb25lLCB7IG9uY2U6IHRydWUgfSk7XG4gIH1cblxuICAvKiog6Kem5Y+R54mp6Ieq5bex55qE5YWl5Zy677yaZG9ja1Jpc2UgLyBpc2xhbmREcm9wIC8gcmFpbEluTMK3UiAvIHNwb3RQdWxzZSguNjJzKSAqL1xuICBwcml2YXRlIGVudGVyVHJpZ2dlcihraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGxldCBlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScpIGVsID0gdGhpcy5ib3R0b21FbDtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJykgZWwgPSB0aGlzLmlzbGFuZEVsO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0Jykge1xuICAgICAgZWwgPSB0aGlzLmVkZ2VFbD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iei1ob21lLWVkZ2UtcmFpbCcpID8/IG51bGw7XG4gICAgfSBlbHNlIGlmIChraW5kID09PSAncmliYm9uJykgZWwgPSB0aGlzLnJpYmJvbkVsO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInKSBlbCA9IHRoaXMuc3RhdHVzYmFyRWw7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIGVsID0gdGhpcy5oZWFkZXJBY3Rpb25zW3RoaXMuaGVhZGVyQWN0aW9ucy5sZW5ndGggLSAxXSA/PyBudWxsO1xuICAgIGlmICghZWwpIHJldHVybjtcbiAgICBjb25zdCBjbHMgPSBgYnotaG9tZS10cmlnZ2VyLWVudGVyLS0ke2tpbmR9YDtcbiAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7XG4gICAgdm9pZCBlbC5vZmZzZXRXaWR0aDtcbiAgICBlbC5jbGFzc0xpc3QuYWRkKGNscyk7XG4gICAgY29uc3QgZG9uZSA9ICgpOiB2b2lkID0+IHsgZWw/LmNsYXNzTGlzdC5yZW1vdmUoY2xzKTsgfTtcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdhbmltYXRpb25lbmQnLCBkb25lLCB7IG9uY2U6IHRydWUgfSk7XG4gIH1cblxuICAvKiog5qCH562+6aG16L+b5Zy65pe257uZ5qCH562+5aS05LiA6YGT57Sr6Imy5YaF5Y+R5YWJ77yI5Y6f5Z6LIHRhYkdsb3fvvIkgKi9cbiAgcHJpdmF0ZSBnbG93VGFiSGVhZGVyKGxlYWY6IFdvcmtzcGFjZUxlYWYpOiB2b2lkIHtcbiAgICAvLyDop4blm74gb25PcGVuIOaXtuagh+etvuWktOWPr+iDvei/mOayoeaNouaIkOacrCBsZWFmIOeahO+8m+etieS4pOW4p+WGjeWPluS4gOasoe+8jOWPluS4jeWIsOWwsSAxMjBtcyDlhZzlupVcbiAgICBjb25zdCBydW4gPSAoKSA9PiB7XG4gICAgICBjb25zdCBlbCA9IChsZWFmIGFzIHVua25vd24gYXMgeyB0YWJIZWFkZXJFbD86IEhUTUxFbGVtZW50IH0pLnRhYkhlYWRlckVsO1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybjtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtdGFiLWdsb3cnKTtcbiAgICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XG4gICAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLXRhYi1nbG93Jyk7XG4gICAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLXRhYi1nbG93JyksIDc2MCk7XG4gICAgfTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHJ1bikpO1xuICAgIHdpbmRvdy5zZXRUaW1lb3V0KHJ1biwgMTIwKTtcbiAgfVxuXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIGlmIChyb290LmRhdGFzZXQuYnpSYWlzZUJvdW5kICE9PSAnMScpIHtcbiAgICAgIHJvb3QuZGF0YXNldC5ielJhaXNlQm91bmQgPSAnMSc7XG4gICAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICAgICAgdGhpcy5yYWlzZUZsb2F0KCk7XG4gICAgICB9LCB0cnVlKTtcbiAgICB9XG4gICAgY29uc3QgZ3JpcCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWdyaXAnKTtcbiAgICBpZiAoIWdyaXAgfHwgZ3JpcC5kYXRhc2V0LmJ6Qm91bmQgPT09ICcxJykgcmV0dXJuO1xuICAgIGdyaXAuZGF0YXNldC5iekJvdW5kID0gJzEnO1xuICAgIGdyaXAuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4gdGhpcy5iZWdpbkRyYWcoZSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBiZWdpbkRyYWcoZTogUG9pbnRlckV2ZW50LCBmcm9tVGFiSGVhZGVyID0gZmFsc2UsIGZyb21Db21wYWN0ID0gZmFsc2UpOiB2b2lkIHtcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICAvLyDmoIfnrb7lpLTov5jopoHotJ/otKPjgIzngrnlh7vmv4DmtLvjgI3jgIHnvKnnlaXlvaLmgIHov5jopoHotJ/otKPjgIzngrnlh7vlsZXlvIDjgI3vvIxwb2ludGVyZG93biDkuI3og73mi6ZcbiAgICBpZiAoIWZyb21UYWJIZWFkZXIgJiYgIWZyb21Db21wYWN0KSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIH1cbiAgICBjb25zdCBncmlwID0gZnJvbVRhYkhlYWRlciB8fCBmcm9tQ29tcGFjdFxuICAgICAgPyBudWxsXG4gICAgICA6IChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCcuYnpobS1ncmlwJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHRyeSB7XG4gICAgICBncmlwPy5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xuICAgIH1cbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhZnJvbUNvbXBhY3QgJiYgISFyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJyk7XG4gICAgdGhpcy5kcmFnID0ge1xuICAgICAgcG9pbnRlcklkOiBlLnBvaW50ZXJJZCxcbiAgICAgIHN0YXJ0WDogZS5jbGllbnRYLFxuICAgICAgc3RhcnRZOiBlLmNsaWVudFksXG4gICAgICBvcmlnaW46IHsgeDogcmVjdC5sZWZ0LCB5OiByZWN0LnRvcCB9LFxuICAgICAgc2l6ZTogeyB3OiByZWN0LndpZHRoLCBoOiByZWN0LmhlaWdodCB9LFxuICAgICAgbW92ZWQ6IGZhbHNlLFxuICAgICAgZnJvbUZsb2F0LFxuICAgICAgZnJvbUNvbXBhY3QsXG4gICAgICBmcm9tVGFiSGVhZGVyLFxuICAgICAgcm9vdCxcbiAgICB9O1xuICAgIGlmIChmcm9tRmxvYXQpIHtcbiAgICAgIC8vIOWOn+Wei++8mua1rueql+WOn+WcsOa3oeS4i+WOu++8jOS4gOW8oOe6uOeJh+i3n+edgOaMh+mSiO+8m+advuaJi+iQveWcqOWIq+WkhOWwseaYr+aNouS9jee9ru+8jOiQveWcqOiQveeCueWwseWBnOmdoFxuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZy1naG9zdCcpO1xuICAgICAgdGhpcy5zaG93RHJhZ1BhcGVyKHJlY3QpO1xuICAgIH0gZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgfVxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5vbkRyYWdNb3ZlKGV2KTtcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EcmFnTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICBpZiAoIXN0KSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBzdC5zdGFydFg7XG4gICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSBzdC5zdGFydFk7XG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmFicyhkeCkgKyBNYXRoLmFicyhkeSkgPCA0KSByZXR1cm47XG4gICAgc3QubW92ZWQgPSB0cnVlO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XG4gICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcbiAgICAgIGNvbnN0IHpvbmVOb3cgPSB0aGlzLmhpdFRlc3QoZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICAgICAgLy8g5oyH5Yiw5pyJ5b2i54q255qE6JC954K577yM57q454mH5YWI5pu/55uu5qCH5Y2g5L2N77yb5ZCm5YiZ57q454mH5bCx5piv5rWu56qX55qE5paw5L2N572uXG4gICAgICBpZiAoem9uZU5vdz8ucmVjdCAmJiB6b25lTm93LnJlY3QuaGVpZ2h0ID49IDIwMCkge1xuICAgICAgICBjb25zdCByID0gem9uZU5vdy5yZWN0O1xuICAgICAgICBjb25zdCByYWRpdXMgPSB6b25lTm93LmtpbmQgPT09ICdsZWZ0JyB8fCB6b25lTm93LmtpbmQgPT09ICdyaWdodCcgPyAnMHB4JyA6ICcxOHB4JztcbiAgICAgICAgdGhpcy5wb3NpdGlvbkRyYWdQYXBlcihyLmxlZnQsIHIudG9wLCByLndpZHRoLCByLmhlaWdodCwgcmFkaXVzKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMucG9zaXRpb25EcmFnUGFwZXIoeCwgeSwgc3Quc2l6ZS53LCBzdC5zaXplLmgsICcxOHB4Jyk7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hvd0dob3N0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gIH1cblxuICAvKiog5rWu56qX5ouW5Yqo5pe255qE57q454mH77ya5ZKM5o2i5b2i5oCB55qE6YKj5byg5ZCM5LiA5aWX55qu77yILmJ6LWhvbWUtbW90aW9uLWdob3N077yJICovXG4gIHByaXZhdGUgc2hvd0RyYWdQYXBlcihyZWN0OiBET01SZWN0KTogdm9pZCB7XG4gICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xuICAgIGNvbnN0IHBhcGVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcGFwZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtbW90aW9uLWdob3N0JztcbiAgICBwYXBlci5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWdyaXBcIj48L3NwYW4+PHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWJyYW5kXCI+JHticmFuZEh0bWwoMTgpfTwvc3Bhbj5gO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQocGFwZXIpO1xuICAgIHRoaXMuZHJhZ1BhcGVyID0gcGFwZXI7XG4gICAgY29uc3QgcGFuZWxFbCA9IHRoaXMucGFuZWwuZ2V0KCk/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xuICAgIGNvbnN0IHJhZGl1cyA9IHBhbmVsRWwgPyBnZXRDb21wdXRlZFN0eWxlKHBhbmVsRWwpLmJvcmRlclJhZGl1cyA6ICcxOHB4JztcbiAgICB0aGlzLnBvc2l0aW9uRHJhZ1BhcGVyKHJlY3QubGVmdCwgcmVjdC50b3AsIHJlY3Qud2lkdGgsIHJlY3QuaGVpZ2h0LCByYWRpdXMpO1xuICB9XG5cbiAgcHJpdmF0ZSBwb3NpdGlvbkRyYWdQYXBlcih4OiBudW1iZXIsIHk6IG51bWJlciwgdzogbnVtYmVyLCBoOiBudW1iZXIsIHJhZGl1czogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgcGFwZXIgPSB0aGlzLmRyYWdQYXBlcjtcbiAgICBpZiAoIXBhcGVyKSByZXR1cm47XG4gICAgcGFwZXIuc3R5bGUubGVmdCA9IGAke01hdGgucm91bmQoeCl9cHhgO1xuICAgIHBhcGVyLnN0eWxlLnRvcCA9IGAke01hdGgucm91bmQoeSl9cHhgO1xuICAgIHBhcGVyLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZCh3KX1weGA7XG4gICAgcGFwZXIuc3R5bGUuaGVpZ2h0ID0gYCR7TWF0aC5yb3VuZChoKX1weGA7XG4gICAgcGFwZXIuc3R5bGUuYm9yZGVyUmFkaXVzID0gcmFkaXVzO1xuICAgIHRoaXMuZHJhZ1BhcGVyUmVjdCA9IHsgeCwgeSwgdywgaCB9O1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckRyYWdQYXBlcigpOiB2b2lkIHtcbiAgICB0aGlzLmRyYWdQYXBlcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5kcmFnUGFwZXIgPSBudWxsO1xuICAgIHRoaXMuZHJhZ1BhcGVyUmVjdCA9IG51bGw7XG4gIH1cblxuICBwcml2YXRlIGZhZGVEcmFnUGFwZXIoKTogdm9pZCB7XG4gICAgY29uc3QgcGFwZXIgPSB0aGlzLmRyYWdQYXBlcjtcbiAgICBpZiAoIXBhcGVyKSByZXR1cm47XG4gICAgdGhpcy5kcmFnUGFwZXIgPSBudWxsO1xuICAgIHBhcGVyLnN0eWxlLnRyYW5zaXRpb24gPSAnb3BhY2l0eSAuM3MgZWFzZSc7XG4gICAgcGFwZXIuc3R5bGUub3BhY2l0eSA9ICcwJztcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBwYXBlci5yZW1vdmUoKSwgMzIwKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb25EcmFnRW5kKGU6IFBvaW50ZXJFdmVudCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHN0ID0gdGhpcy5kcmFnO1xuICAgIHRoaXMuZHJhZyA9IG51bGw7XG4gICAgaWYgKCFzdCkgcmV0dXJuO1xuICAgIGNvbnN0IHpvbmUgPSB0aGlzLnpvbmU7XG4gICAgdGhpcy5jbGVhckdob3N0KCk7XG4gICAgdGhpcy5jbGVhclpvbmUoKTtcbiAgICBzdC5yb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmcnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZy1vdXQnLCAnYnotaG9tZS1ob3N0LS1kcmFnLWdob3N0Jyk7XG4gICAgaWYgKCFzdC5tb3ZlZCkge1xuICAgICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xuICAgICAgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcbiAgICB9XG4gICAgaWYgKHN0LmZyb21Db21wYWN0KSB0aGlzLnN1cHByZXNzQ2xpY2tVbnRpbCA9IERhdGUubm93KCkgKyAzNTA7XG4gICAgaWYgKHN0LmZyb21GbG9hdCkge1xuICAgICAgY29uc3QgcGFwZXIgPSB0aGlzLmRyYWdQYXBlclJlY3Q7XG4gICAgICBpZiAoem9uZSkge1xuICAgICAgICAvLyDnurjniYflt7Lnu4/mm7/nm67moIfljaDlpb3kvY3vvIznm7TmjqXplb/lh7rnnJ/pnaLmnb/vvIznurjniYfmt6Hlh7rvvIjljp/lnosgZGVtbyDnmoTokL3lnLDvvIlcbiAgICAgICAgYXdhaXQgdGhpcy5taWdyYXRlKHpvbmUua2luZCwgdHJ1ZSk7XG4gICAgICAgIHRoaXMuZmFkZURyYWdQYXBlcigpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLmNsZWFyRHJhZ1BhcGVyKCk7XG4gICAgICBpZiAocGFwZXIpIHtcbiAgICAgICAgY29uc3QgeCA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lcldpZHRoIC0gODAsIHBhcGVyLngpKTtcbiAgICAgICAgY29uc3QgeSA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lckhlaWdodCAtIDYwLCBwYXBlci55KSk7XG4gICAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcbiAgICAgICAgdGhpcy5hcHBseUZsb2F0UG9zKHN0LnJvb3QsIHRoaXMuZmxvYXRQb3MpO1xuICAgICAgfVxuICAgICAgdGhpcy5wZXJzaXN0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICghem9uZSkge1xuICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5taWdyYXRlKHpvbmUua2luZCk7XG4gIH1cblxuICAvKiog5ouW5Yqo6JC954K55Yik5a6a77yI5oyJ5Y+v6KeB5Yy65Z+f77yM5LiN6Z2gIGVsZW1lbnRGcm9tUG9pbnTvvJrmta7nqpfoh6rouqvkvJrmjKHkvY/mjIfpkojvvIkgKi9cbiAgcHJpdmF0ZSBoaXRUZXN0KHg6IG51bWJlciwgeTogbnVtYmVyKTogRHJvcFpvbmUgfCBudWxsIHtcbiAgICBjb25zdCBxID0gKHNlbDogc3RyaW5nKTogSFRNTEVsZW1lbnQgfCBudWxsID0+IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3Ioc2VsKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgY29uc3QgcmVjdE9mID0gKGVsOiBIVE1MRWxlbWVudCB8IG51bGwpOiBET01SZWN0IHwgbnVsbCA9PiB7XG4gICAgICBpZiAoIWVsIHx8ICFlbC5pc0Nvbm5lY3RlZCkgcmV0dXJuIG51bGw7XG4gICAgICBjb25zdCByID0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBpZiAoci53aWR0aCA8IDIgfHwgci5oZWlnaHQgPCAyKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiByO1xuICAgIH07XG4gICAgY29uc3Qgd2l0aGluID0gKHI6IERPTVJlY3QgfCBudWxsKTogYm9vbGVhbiA9PiAhIXIgJiYgeCA+PSByLmxlZnQgJiYgeCA8PSByLnJpZ2h0ICYmIHkgPj0gci50b3AgJiYgeSA8PSByLmJvdHRvbTtcblxuICAgIGNvbnN0IHN0YXR1cyA9IHJlY3RPZihxKCcuc3RhdHVzLWJhcicpKTtcbiAgICBpZiAod2l0aGluKHN0YXR1cykpIHJldHVybiB7IGtpbmQ6ICdzdGF0dXNiYXInLCByZWN0OiBzdGF0dXMhIH07XG5cbiAgICAvLyDnqpflj6PmnIDpobbovrkgPSDngbXliqjlspvvvIjlhYjkuo7moIfnrb7mnaHvvJrmoIfnrb7mnaHkuZ/otLTnnYDpobbovrnvvIlcbiAgICBpZiAoeSA8PSA0KSByZXR1cm4geyBraW5kOiAnaXNsYW5kJyB9O1xuXG4gICAgY29uc3QgbGVmdCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0JykpO1xuICAgIGNvbnN0IHJpZ2h0ID0gcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJpZ2h0LXNwbGl0JykpO1xuICAgIGNvbnN0IGxlZnRPcGVuID0gISFsZWZ0ICYmIGxlZnQud2lkdGggPiA0MDtcbiAgICBjb25zdCByaWdodE9wZW4gPSAhIXJpZ2h0ICYmIHJpZ2h0LndpZHRoID4gNDA7XG5cbiAgICAvLyDkvqfmoI/lhbPnnYDml7bvvIznqpflj6PmnIDlt6Yv5pyA5Y+zIDZweCDmmK/lkLjpmYTljLrvvJvlho3lvoDph4zmiY3mmK/lm77moIfljLpcbiAgICBpZiAoeCA8PSA2ICYmICFsZWZ0T3BlbikgcmV0dXJuIHsga2luZDogJ2VkZ2UtbGVmdCcgfTtcbiAgICBpZiAoeCA+PSB3aW5kb3cuaW5uZXJXaWR0aCAtIDYgJiYgIXJpZ2h0T3BlbikgcmV0dXJuIHsga2luZDogJ2VkZ2UtcmlnaHQnIH07XG5cbiAgICBjb25zdCByaWJib24gPSByZWN0T2YocSgnLndvcmtzcGFjZS1yaWJib24ubW9kLWxlZnQnKSk7XG4gICAgaWYgKHdpdGhpbihyaWJib24pICYmIHJpYmJvbiEud2lkdGggPiA4KSByZXR1cm4geyBraW5kOiAncmliYm9uJywgcmVjdDogcmliYm9uISB9O1xuXG4gICAgLy8g6JC954K55a+56b2Q5L6n5qCP5Y+v5pS+6Z2i5p2/55qE6YKj5Z2X77yI5qCH562+5p2h5Lul5LiL44CB54q25oCB5qCP5Lul5LiK77yJ77yM5ZKM5Y6f5Z6LIGR6IOeahCAzNi44IC8gMjYuOCDlkIzlj6PlvoRcbiAgICBjb25zdCBsZWZ0UGFuZSA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0IC53b3Jrc3BhY2UtdGFiLWNvbnRhaW5lcicpKTtcbiAgICBjb25zdCByaWdodFBhbmUgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtcmlnaHQtc3BsaXQgLndvcmtzcGFjZS10YWItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4obGVmdFBhbmUpICYmIGxlZnRPcGVuKSByZXR1cm4geyBraW5kOiAnbGVmdCcsIHJlY3Q6IGxlZnRQYW5lISB9O1xuICAgIGlmICh3aXRoaW4ocmlnaHRQYW5lKSAmJiByaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdyaWdodCcsIHJlY3Q6IHJpZ2h0UGFuZSEgfTtcblxuICAgIGNvbnN0IHRhYmJhciA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcbiAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4odGFiYmFyKSkge1xuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XG4gICAgICBpZiAodGFiYmFyICYmIHggPj0gdGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogdGFiYmFyIH07XG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogdGFiYmFyID8/IHVuZGVmaW5lZCB9O1xuICAgIH1cblxuICAgIGlmICh5ID49IHdpbmRvdy5pbm5lckhlaWdodCAtIDcyKSByZXR1cm4geyBraW5kOiAnYm90dG9tJyB9O1xuXG4gICAgcmV0dXJuIHsga2luZDogJ2Zsb2F0JyB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRab25lKHpvbmU6IERyb3Bab25lIHwgbnVsbCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xuICAgIC8vIOaMh+mSiOS4jeWcqOS7u+S9leiQveeCueaXtiBoaXRUZXN0IOe7mSBmbG9hdO+8mumCo+aYr+OAjOS4jeWKqOOAje+8jOS4jeaYr+S4gOenjeiQveeCuVxuICAgIHRoaXMuem9uZSA9IHpvbmUgJiYgem9uZS5raW5kICE9PSAnZmxvYXQnID8gem9uZSA6IG51bGw7XG4gICAgaWYgKCF0aGlzLnpvbmUpIHJldHVybjtcbiAgICB6b25lID0gdGhpcy56b25lO1xuICAgIC8vIOaVtOeql+WOi+S4gOWxgua3oeWiqO+8jOiQveeCueaJjeWDj+S7juW3peS9nOWMuumHjOa1ruWHuuadpe+8iOWOn+WeiyAuZGwtd2FzaO+8iVxuICAgIGNvbnN0IHdhc2ggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICB3YXNoLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3Atd2FzaCc7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZCh3YXNoKTtcbiAgICB0aGlzLmRyb3BXYXNoRWwgPSB3YXNoO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB3YXNoLmNsYXNzTGlzdC5hZGQoJ29uJykpO1xuICAgIGlmICh6b25lLnJlY3QpIHtcbiAgICAgIGNvbnN0IHIgPSB6b25lLnJlY3Q7XG4gICAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC16b25lJztcbiAgICAgIGxheWVyLnN0eWxlLmxlZnQgPSBgJHtyLmxlZnR9cHhgO1xuICAgICAgbGF5ZXIuc3R5bGUudG9wID0gYCR7ci50b3B9cHhgO1xuICAgICAgbGF5ZXIuc3R5bGUud2lkdGggPSBgJHtyLndpZHRofXB4YDtcbiAgICAgIGxheWVyLnN0eWxlLmhlaWdodCA9IGAke3IuaGVpZ2h0fXB4YDtcbiAgICAgIC8vIOS+p+agj+iQveeCuei0tOedgOeql+WPo+i+ue+8jOaWueinku+8m+WFtuS9meiQveeCuei3n+mdouadv+WchuinklxuICAgICAgaWYgKHpvbmUua2luZCA9PT0gJ2xlZnQnIHx8IHpvbmUua2luZCA9PT0gJ3JpZ2h0JykgbGF5ZXIuc3R5bGUuYm9yZGVyUmFkaXVzID0gJzAnO1xuICAgICAgY29uc3QgZmlsbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgZmlsbC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLWZpbGwnO1xuICAgICAgY29uc3Qgc3ZnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKCdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZycsICdzdmcnKTtcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgJ2J6LWhvbWUtZHJvcC1zdmcnKTtcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ3ZpZXdCb3gnLCBgMCAwICR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLndpZHRoKSl9ICR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLmhlaWdodCkpfWApO1xuICAgICAgc3ZnLnNldEF0dHJpYnV0ZSgncHJlc2VydmVBc3BlY3RSYXRpbycsICdub25lJyk7XG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XG4gICAgICBjb25zdCBwYXRoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKCdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZycsICdwYXRoJyk7XG4gICAgICBwYXRoLnNldEF0dHJpYnV0ZSgnZCcsIGBNMSAxIEgke01hdGgubWF4KDIsIE1hdGgucm91bmQoci53aWR0aCkgLSAxKX0gViR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLmhlaWdodCkgLSAxKX0gSDEgWmApO1xuICAgICAgc3ZnLmFwcGVuZENoaWxkKHBhdGgpO1xuICAgICAgbGF5ZXIuYXBwZW5kKGZpbGwsIHN2Zyk7XG4gICAgICAvLyDpq5jmoI/kvY3vvIjkvqfmoI/vvInmiorog7blm4rmlL7lnKjmraPkuK3vvJvmoIfnrb7mnaHov5nnsbvoloTmnaHkuI3loZ7vvIzog7blm4rot5/nnYDmjIfpkojotbBcbiAgICAgIGNvbnN0IG5hcnJvdyA9IHIud2lkdGggPCAxMjAgfHwgci5oZWlnaHQgPCA2NDtcbiAgICAgIGlmIChyLmhlaWdodCA+PSAyMDApIGxheWVyLmFwcGVuZENoaWxkKHRoaXMuZHJvcFBpbGwoem9uZS5raW5kLCB0cnVlLCBuYXJyb3cpKTtcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xuICAgICAgdGhpcy5kcm9wRWwgPSBsYXllcjtcbiAgICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiBsYXllci5jbGFzc0xpc3QuYWRkKCdvbicpKTtcbiAgICB9XG4gICAgaWYgKCF6b25lLnJlY3QgfHwgem9uZS5yZWN0LmhlaWdodCA8IDIwMCkge1xuICAgICAgY29uc3QgaGludCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgaGludC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLWhpbnQnO1xuICAgICAgY29uc3QgbmFycm93ID0gISF6b25lLnJlY3QgJiYgKHpvbmUucmVjdC53aWR0aCA8IDEyMCB8fCB6b25lLnJlY3QuaGVpZ2h0IDwgNjQpO1xuICAgICAgaGludC5hcHBlbmRDaGlsZCh0aGlzLmRyb3BQaWxsKHpvbmUua2luZCwgZmFsc2UsIG5hcnJvdykpO1xuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcbiAgICAgIHRoaXMuZHJvcEhpbnRFbCA9IGhpbnQ7XG4gICAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyb3BQaWxsKGtpbmQ6IEhvc3RLaW5kLCBjZW50ZXJlZDogYm9vbGVhbiwgZG90ID0gZmFsc2UpOiBIVE1MRWxlbWVudCB7XG4gICAgY29uc3QgcGlsbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHBpbGwuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZHJvcC1waWxsJHtjZW50ZXJlZCA/ICcgYnotaG9tZS1kcm9wLXBpbGwtLWNlbnRlcicgOiAnJ30ke2RvdCA/ICcgYnotaG9tZS1kcm9wLXBpbGwtLWRvdCcgOiAnJ31gO1xuICAgIGNvbnN0IGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGljLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtaWMnO1xuICAgIGljLmlubmVySFRNTCA9IGZvcm1JY29uSHRtbChraW5kLCBkb3QgPyAxNSA6IDE0KTtcbiAgICBwaWxsLmFwcGVuZENoaWxkKGljKTtcbiAgICBpZiAoZG90KSByZXR1cm4gcGlsbDtcbiAgICBjb25zdCB0eHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgdHh0LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtdHh0JztcbiAgICBjb25zdCBuYW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIG5hbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1uYW1lJztcbiAgICBuYW1lLnRleHRDb250ZW50ID0gS0lORF9OQU1FW2tpbmRdO1xuICAgIGNvbnN0IHN1YiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1zdWInO1xuICAgIHN1Yi50ZXh0Q29udGVudCA9ICfmnb7miYvlgZzpnaAnO1xuICAgIHR4dC5hcHBlbmQobmFtZSwgc3ViKTtcbiAgICBwaWxsLmFwcGVuZENoaWxkKHR4dCk7XG4gICAgcmV0dXJuIHBpbGw7XG4gIH1cblxuICBwcml2YXRlIHBvc2l0aW9uSGludCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGhpbnQgPSB0aGlzLmRyb3BIaW50RWw7XG4gICAgaWYgKCFoaW50KSByZXR1cm47XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuem9uZTtcbiAgICBpZiAoIXpvbmUpIHJldHVybjtcbiAgICBpZiAoem9uZS5raW5kID09PSAnYm90dG9tJykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9IGAke3dpbmRvdy5pbm5lckhlaWdodCAtIDExNn1weGA7XG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgLTEwMCUpJztcbiAgICB9IGVsc2UgaWYgKHpvbmUua2luZCA9PT0gJ2lzbGFuZCcpIHtcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9ICc1MCUnO1xuICAgICAgaGludC5zdHlsZS50b3AgPSAnMTZweCc7XG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgMCknO1xuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnZWRnZS1sZWZ0Jykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzE4cHgnO1xuICAgICAgaGludC5zdHlsZS50b3AgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwLCAtNTAlKSc7XG4gICAgfSBlbHNlIGlmICh6b25lLmtpbmQgPT09ICdlZGdlLXJpZ2h0Jykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gYCR7d2luZG93LmlubmVyV2lkdGggLSAxOH1weGA7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICc1MCUnO1xuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC0xMDAlLCAtNTAlKSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9IGAke3h9cHhgO1xuICAgICAgaGludC5zdHlsZS50b3AgPSBgJHt5IC0gMzR9cHhgO1xuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC01MCUsIC0xMDAlKSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclpvbmUoKTogdm9pZCB7XG4gICAgdGhpcy56b25lID0gbnVsbDtcbiAgICB0aGlzLmRyb3BFbD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5kcm9wRWwgPSBudWxsO1xuICAgIHRoaXMuZHJvcFdhc2hFbD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5kcm9wV2FzaEVsID0gbnVsbDtcbiAgICB0aGlzLmRyb3BIaW50RWw/LnJlbW92ZSgpO1xuICAgIHRoaXMuZHJvcEhpbnRFbCA9IG51bGw7XG4gICAgZm9yIChjb25zdCBlbCBvZiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcuYnotaG9tZS1kcm9wLXRhcmdldCcpKSB7XG4gICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWRyb3AtdGFyZ2V0Jyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaG93R2hvc3QoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZ2hvc3QpIHtcbiAgICAgIGNvbnN0IGcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGcuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdCc7XG4gICAgICBjb25zdCBpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIGljLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QtaWMnO1xuICAgICAgc2V0SWNvbihpYywgJ2xheW91dC1ncmlkJyk7XG4gICAgICBjb25zdCB0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgdC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LXRpdGxlJztcbiAgICAgIHQudGV4dENvbnRlbnQgPSAn5YWl5Y+jJztcbiAgICAgIGcuYXBwZW5kKGljLCB0KTtcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZyk7XG4gICAgICB0aGlzLmdob3N0ID0gZztcbiAgICB9XG4gICAgdGhpcy5naG9zdC5zdHlsZS5sZWZ0ID0gYCR7eCArIDE0fXB4YDtcbiAgICB0aGlzLmdob3N0LnN0eWxlLnRvcCA9IGAke3kgKyAxNH1weGA7XG4gICAgdGhpcy5naG9zdC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckdob3N0KCk6IHZvaWQge1xuICAgIHRoaXMuZ2hvc3Q/LnJlbW92ZSgpO1xuICAgIHRoaXMuZ2hvc3QgPSBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6L+B56e7ID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqIOWPs+agj+S4i+aLiSAvIOWPs+mUruiPnOWNleeUqO+8muWFrOW8gOeahOW9ouaAgei/geenu+WFpeWPoyAqL1xuICBwbGFjZShraW5kOiBIb3N0S2luZCk6IFByb21pc2U8dm9pZD4ge1xuICAgIC8vIOenu+WKqOerr+ayoeaciSByaWJib24v54q25oCB5qCP562J5Y6f55Sf5a6/5Li777yM5ZG95Luk6KGM5YiH6L+H5Y675Lya5YOP6Z2i5p2/5raI5aSx77yb6JC95Yiw5rWu56qXXG4gICAgaWYgKFBsYXRmb3JtLmlzTW9iaWxlICYmICFbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10uaW5jbHVkZXMoa2luZCkpIGtpbmQgPSAnZmxvYXQnO1xuICAgIHJldHVybiB0aGlzLm1pZ3JhdGUoa2luZCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG1pZ3JhdGUoa2luZDogSG9zdEtpbmQsIGZyb21Ecm9wID0gZmFsc2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAvLyDljp/lnosgc2V0Rm9ybSDlr7nlkIzkuIDlvaLmgIHnm7TmjqXov5Tlm57vvJrkuI3ph43lu7rjgIHkuI3ph43mkq3lhaXlnLpcbiAgICBpZiAoa2luZCA9PT0gdGhpcy5raW5kICYmIHRoaXMuaXNWaXNpYmxlKCkpIHJldHVybjtcbiAgICAvLyDnvKnnlaXlvaLmgIHvvIjotLTovrkv5bqV5qCPL+Wym++8ieayoeacieWPr+ingemdouadv++8jHJvb3Qg5Y+v6IO96L+Y5LiN5a2Y5Zyo77yb5YWI6YCg5Ye65p2l5YaN5pCsXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3Qgb3duZXIgPSB0aGlzLm93bmVyT2Yocm9vdCk7XG4gICAgY29uc3Qgb2xkUGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xuICAgIGNvbnN0IG9sZFJlY3QgPSBvd25lciAmJiBvbGRQYW5lbCA/IG9sZFBhbmVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpIDogbnVsbDtcbiAgICBjb25zdCBvbGRSYWRpdXMgPSBvbGRQYW5lbCA/IGdldENvbXB1dGVkU3R5bGUob2xkUGFuZWwpLmJvcmRlclJhZGl1cyA6ICcxOHB4JztcbiAgICBjb25zdCBvbGRMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBzd2l0Y2ggKGtpbmQpIHtcbiAgICAgIGNhc2UgJ2xlZnQnOlxuICAgICAgY2FzZSAncmlnaHQnOlxuICAgICAgICBhd2FpdCB0aGlzLm9wZW5TaWRlKGtpbmQpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIGF3YWl0IHRoaXMub3BlblRhYigpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2JvdHRvbSc6XG4gICAgICAgIHRoaXMubW91bnRCb3R0b20oKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdpc2xhbmQnOlxuICAgICAgICB0aGlzLm1vdW50SXNsYW5kKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnZWRnZS1sZWZ0JzpcbiAgICAgICAgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAncmliYm9uJzpcbiAgICAgICAgdGhpcy5tb3VudFJpYmJvbkVudHJ5KCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnc3RhdHVzYmFyJzpcbiAgICAgICAgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgICAgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgZGVmYXVsdDpcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICB9XG4gICAgLy8g57yp55Wl5b2i5oCB55qE5YWl5Zy65Yqo5Zyo6Kem5Y+R54mp5pys6Lqr77yIZG9ja1Jpc2UgLyBpc2xhbmREcm9wIC8gcmFpbEluIC8gc3BvdFB1bHNl77yJ77yMXG4gICAgLy8g6Z2i5p2/5LiO5by55bGC6Ieq5bex5LiN5YGa5L2N56e74oCU4oCU5LiO5Y6f5Z6L5LiA6Ie044CCXG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nIHx8IGtpbmQgPT09ICdpc2xhbmQnIHx8IGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0J1xuICAgICAgfHwga2luZCA9PT0gJ3JpYmJvbicgfHwga2luZCA9PT0gJ3N0YXR1c2JhcicgfHwga2luZCA9PT0gJ2hlYWRlcicpIHtcbiAgICAgIHRoaXMuZW50ZXIoa2luZCk7XG4gICAgfVxuICAgIC8vIOWGheWuueW3sue7j+aMguWIsOaWsOWuv+S4u+WQjuWGjeWFs+aXp+eahOWOn+eUn+mhte+8mm9uQ2xvc2Ug6YeMIGNvbnRhaW5zKHJvb3QpIOS4uuWBh++8jFxuICAgIC8vIOS4jeS8muaKiuWImuaQrOi1sOeahOmdouadv+WPiOaUtuWbnuWvhOWtmOaKveWxieOAglxuICAgIGNvbnN0IG5vd0xlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIGlmIChvbGRMZWFmICYmIG9sZExlYWYgIT09IG5vd0xlYWYpIG9sZExlYWYuZGV0YWNoKCk7XG4gICAgY29uc3QgbmV3UGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xuICAgIGlmICghZnJvbURyb3AgJiYgb2xkUmVjdCAmJiBvbGRSZWN0LndpZHRoID4gMCAmJiBuZXdQYW5lbCkgdGhpcy5wbGF5TW9ycGgob2xkUmVjdCwgb2xkUmFkaXVzLCBuZXdQYW5lbCwga2luZCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmjaLlvaLmgIHliqjmlYjvvJrnurjniYcgKyDlvq7np7vlhaXlnLogPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBwcml2YXRlIHBsYXlNb3JwaChmcm9tOiBET01SZWN0LCByYWRpdXM6IHN0cmluZywgcGFuZWw6IEhUTUxFbGVtZW50LCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGNvbnN0IHRva2VuID0gKyt0aGlzLm1vcnBoVG9rZW47XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgLy8g55u05o6l5omT5byA5pe25oyC5LiK55qE5YWl5Zy65Yqo55S75q+UIC0tcmV2ZWFsIOabtOWFt+S9k++8jOWFiOaRmOaOie+8jOWQpuWImeW+ruenu+S4jeS8muaSreaUvlxuICAgIGlmIChyb290KSB7XG4gICAgICBmb3IgKGNvbnN0IGNscyBvZiBBcnJheS5mcm9tKHJvb3QuY2xhc3NMaXN0KSkge1xuICAgICAgICBpZiAoY2xzLnN0YXJ0c1dpdGgoJ2J6LWhvbWUtaG9zdC0tZW50ZXItJykpIHJvb3QuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xuICAgICAgfVxuICAgIH1cbiAgICBwYW5lbC5jbGFzc0xpc3QuYWRkKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XG4gICAgY29uc3QgdG8gPSBwYW5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAodG8ud2lkdGggPCAyIHx8IHRvLmhlaWdodCA8IDIpIHtcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLm1vcnBoRWw/LnJlbW92ZSgpO1xuICAgIGNvbnN0IGdob3N0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZ2hvc3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtbW90aW9uLWdob3N0JztcbiAgICBnaG9zdC5zdHlsZS5sZWZ0ID0gYCR7ZnJvbS5sZWZ0fXB4YDtcbiAgICBnaG9zdC5zdHlsZS50b3AgPSBgJHtmcm9tLnRvcH1weGA7XG4gICAgZ2hvc3Quc3R5bGUud2lkdGggPSBgJHtmcm9tLndpZHRofXB4YDtcbiAgICBnaG9zdC5zdHlsZS5oZWlnaHQgPSBgJHtmcm9tLmhlaWdodH1weGA7XG4gICAgZ2hvc3Quc3R5bGUuYm9yZGVyUmFkaXVzID0gcmFkaXVzO1xuICAgIGdob3N0LmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctZ3JpcFwiPjwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctYnJhbmRcIj4ke2JyYW5kSHRtbCgxOCl9PC9zcGFuPmA7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChnaG9zdCk7XG4gICAgdGhpcy5tb3JwaEVsID0gZ2hvc3Q7XG4gICAgY29uc3QgYSA9IGdob3N0LmFuaW1hdGUoW1xuICAgICAgeyBsZWZ0OiBgJHtmcm9tLmxlZnR9cHhgLCB0b3A6IGAke2Zyb20udG9wfXB4YCwgd2lkdGg6IGAke2Zyb20ud2lkdGh9cHhgLCBoZWlnaHQ6IGAke2Zyb20uaGVpZ2h0fXB4YCwgYm9yZGVyUmFkaXVzOiByYWRpdXMgfSxcbiAgICAgIHsgbGVmdDogYCR7dG8ubGVmdH1weGAsIHRvcDogYCR7dG8udG9wfXB4YCwgd2lkdGg6IGAke3RvLndpZHRofXB4YCwgaGVpZ2h0OiBgJHt0by5oZWlnaHR9cHhgLCBib3JkZXJSYWRpdXM6IGdldENvbXB1dGVkU3R5bGUocGFuZWwpLmJvcmRlclJhZGl1cyB9LFxuICAgIF0sIHsgZHVyYXRpb246IDM0MCwgZWFzaW5nOiAnY3ViaWMtYmV6aWVyKC4yMiwuOCwuMjQsMSknLCBmaWxsOiAnZm9yd2FyZHMnIH0pO1xuICAgIGxldCBsYW5kZWQgPSBmYWxzZTtcbiAgICBjb25zdCBsYW5kID0gKCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKGxhbmRlZCB8fCB0b2tlbiAhPT0gdGhpcy5tb3JwaFRva2VuKSByZXR1cm47XG4gICAgICBsYW5kZWQgPSB0cnVlO1xuICAgICAgZ2hvc3QucmVtb3ZlKCk7XG4gICAgICBpZiAodGhpcy5tb3JwaEVsID09PSBnaG9zdCkgdGhpcy5tb3JwaEVsID0gbnVsbDtcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xuICAgIH07XG4gICAgYS5vbmZpbmlzaCA9IGxhbmQ7XG4gICAgd2luZG93LnNldFRpbWVvdXQobGFuZCwgNzAwKTtcbiAgfVxuXG4gIHByaXZhdGUgcmV2ZWFsUGFuZWwocGFuZWw6IEhUTUxFbGVtZW50LCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xuICAgIGNvbnN0IGRpcjogUmVjb3JkPHN0cmluZywgW251bWJlciwgbnVtYmVyXT4gPSB7XG4gICAgICBsZWZ0OiBbLTYsIDBdLCByaWdodDogWzYsIDBdLCB0YWI6IFswLCA4XSwgYm90dG9tOiBbMCwgOF0sIGlzbGFuZDogWzAsIC04XSxcbiAgICAgICdlZGdlLWxlZnQnOiBbLTYsIDBdLCAnZWRnZS1yaWdodCc6IFs2LCAwXSwgcmliYm9uOiBbLTYsIDBdLCBzdGF0dXNiYXI6IFswLCA4XSwgaGVhZGVyOiBbMCwgLThdLCBmbG9hdDogWzAsIDhdLFxuICAgIH07XG4gICAgY29uc3QgZCA9IGRpcltraW5kXSB8fCBbMCwgOF07XG4gICAgcGFuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0tcngnLCBgJHtkWzBdfXB4YCk7XG4gICAgcGFuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0tcnknLCBgJHtkWzFdfXB4YCk7XG4gICAgcGFuZWwuY2xhc3NMaXN0LmFkZCgnYnpobS1wYW5lbC0tcmV2ZWFsJyk7XG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0tcmV2ZWFsJyk7XG4gICAgICBwYW5lbC5zdHlsZS5yZW1vdmVQcm9wZXJ0eSgnLS1yeCcpO1xuICAgICAgcGFuZWwuc3R5bGUucmVtb3ZlUHJvcGVydHkoJy0tcnknKTtcbiAgICB9LCAzNDApO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcywgZmxvYXRTaXplOiB0aGlzLmZsb2F0U2l6ZSB9O1xuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCBkYXRhKTtcbiAgICB9LCAyNTApO1xuICB9XG5cbiAgLyoqIOWIhyB0YWIg5pe25oqK44CM5Y+z5LiK6KeS5Zu+5qCH44CN6KGl5Yiw5paw55qE5r+A5rS76KeG5Zu+ICovXG4gIG9uQWN0aXZlTGVhZkNoYW5nZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5raW5kID09PSAnaGVhZGVyJykgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gIH1cblxuICAvKiog5Yig6Zmk5pW05Lu95Ymv5pys77ya5YWI5YWz5o6J5a6D6Ieq5bex55qE5Y6f55Sf6aG177yM5YaN5pGY5a6/5Li7ICovXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgIH1cbiAgICB0aGlzLmRpc3Bvc2UoKTtcbiAgfVxuXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICAgIGlmICh0aGlzLnJlc2l6ZUhhbmRsZXIpIHtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICAgICAgdGhpcy5yZXNpemVIYW5kbGVyID0gbnVsbDtcbiAgICB9XG4gICAgaWYgKHRoaXMudGFiRHJhZ0d1YXJkKSB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLnRhYkRyYWdHdWFyZC5wb2ludGVyZG93biwgdHJ1ZSk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgdGhpcy50YWJEcmFnR3VhcmQubW91c2Vkb3duLCB0cnVlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdkcmFnc3RhcnQnLCB0aGlzLnRhYkRyYWdHdWFyZC5kcmFnc3RhcnQsIHRydWUpO1xuICAgICAgdGhpcy50YWJEcmFnR3VhcmQgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIgPSBudWxsO1xuICAgIHRoaXMubW9ycGhUb2tlbiArPSAxO1xuICAgIHRoaXMubW9ycGhFbD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5tb3JwaEVsID0gbnVsbDtcbiAgICB0aGlzLmhpZGVQb3AoKTtcbiAgICB0aGlzLmNsZWFyR2hvc3QoKTtcbiAgICB0aGlzLmNsZWFyRHJhZ1BhcGVyKCk7XG4gICAgdGhpcy5jbGVhclpvbmUoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5mbG9hdExheWVyPy5yZW1vdmUoKTtcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBudWxsO1xuICAgIHRoaXMuc2hlbGY/LnJlbW92ZSgpO1xuICAgIHRoaXMuc2hlbGYgPSBudWxsO1xuICAgIHRoaXMucGFuZWwuZGVzdHJveSgpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDpppbpobXnmoTljp/nlJ/op4blm77vvIjkvqfmoI/pobUgLyDmoIfnrb7pobXlrr/kuLvnmoTovb3kvZPvvInjgIJcbiAqIOinhuWbvuacrOi6q+S4jea4suafk+WGheWuue+8muWGheWuueague+8iC5iei1ob21lLWhvc3TvvInnlLHlrr/kuLvnrqHnkIblmajmkKzov5vmnaXvvIzop4blm77lj6rmj5DkvpvlrrnlmajjgIJcbiAqXG4gKiDmr4/kuKrpnaLmnb/lia/mnKzkuIDkuKrni6znq4vnmoQgdmlldyB0eXBl77yM6L+Z5qC35aSa5Lu96Z2i5p2/5Y+v5Lul5ZCM5pe25YGc5Zyo5L6n5qCPL+agh+etvumhtemHjO+8jFxuICogZGV0YWNoIOaXtuS5n+WPquWKqOiHquW3semCo+S4gOS7veOAglxuICovXG5pbXBvcnQgeyBJdGVtVmlldywgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgSG9zdE1hbmFnZXIgfSBmcm9tICcuL2hvc3QnO1xuXG5leHBvcnQgY29uc3QgSE9NRV9WSUVXX1BSRUZJWCA9ICdiei1ob21lLXZpZXcnO1xuLyoqIOS4u+WJr+acrOayv+eUqOaXpyB2aWV3IHR5cGXvvIzljYfnuqflkI7kvqfmoI/ph4zljp/mnInnmoTlhaXlj6PpobXkuI3kvJrlj5jmiJDnqbrop4blm74gKi9cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfVFlQRSA9IEhPTUVfVklFV19QUkVGSVg7XG5cbmV4cG9ydCBmdW5jdGlvbiBob21lVmlld1R5cGUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gY29weUlkID09PSAnbWFpbicgPyBIT01FX1ZJRVdfVFlQRSA6IGAke0hPTUVfVklFV19QUkVGSVh9LSR7Y29weUlkfWA7XG59XG5cbmV4cG9ydCBjbGFzcyBIb21lVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBIb3N0TWFuYWdlcjtcbiAgcHJpdmF0ZSB2aWV3VHlwZTogc3RyaW5nO1xuICBwcml2YXRlIHRpdGxlT2Y6ICgpID0+IHN0cmluZztcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBtYW5hZ2VyOiBIb3N0TWFuYWdlciwgdmlld1R5cGU6IHN0cmluZywgdGl0bGVPZjogKCkgPT4gc3RyaW5nKSB7XG4gICAgc3VwZXIobGVhZik7XG4gICAgdGhpcy5tYW5hZ2VyID0gbWFuYWdlcjtcbiAgICB0aGlzLnZpZXdUeXBlID0gdmlld1R5cGU7XG4gICAgdGhpcy50aXRsZU9mID0gdGl0bGVPZjtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMudmlld1R5cGU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnRpdGxlT2YoKTtcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xheW91dC1ncmlkJztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS12aWV3LWNvbnRlbnQnKTtcbiAgICAvLyBPYnNpZGlhbiDlj6rnu5nlhoXnva7op4blm77mjIIgZGF0YS10eXBl77yb6Ieq5bex6KGl5LiK77yM5qC35byP5LiO5aSW6YOo6ISa5pys5omN6K6k5b6X5Ye66L+Z5piv6aaW6aG1XG4gICAgdGhpcy5jb250ZW50RWwuY2xvc2VzdCgnLndvcmtzcGFjZS1sZWFmLWNvbnRlbnQnKT8uc2V0QXR0cmlidXRlKCdkYXRhLXR5cGUnLCB0aGlzLnZpZXdUeXBlKTtcbiAgICB0aGlzLm1hbmFnZXIuYXR0YWNoVG9WaWV3KHRoaXMpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1hbmFnZXIuZGV0YWNoRnJvbVZpZXcodGhpcyk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOe6uOaEn+W8ueWxgu+8mua3u+WKoOWFpeWPoyAvIOiuvue9ruOAglxuICpcbiAqIOS4jee7p+aJvyBPYnNpZGlhbiDljp/nlJ8gTW9kYWwg55qE5aSW5aOz77ya5bGC5oyC5ZyoIGJvZHnvvIzmoLflvI/lhajpg6jotbAgYnpobS1tZGwtKu+8jFxuICog6L+Z5qC36L655qGG44CB6Zi05b2x44CB6Ze06Led5omN6IO95ZKMIGRlc2lnbi9mb3Jtcy1wcm90b3R5cGUuaHRtbCDlr7npvZDjgIJcbiAqL1xuaW1wb3J0IHsgQXBwLCBOb3RpY2UsIFRGaWxlLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgeyBicmFuZEh0bWwsIGVudHJ5R2x5cGhIdG1sLCBpY29uSHRtbCB9IGZyb20gJy4vcGFuZWwnO1xuaW1wb3J0IHsgQ09NUEFOSU9OUywgQ09NUEFOSU9OX0NPTE9SIH0gZnJvbSAnLi9jb21wYW5pb25zJztcbmltcG9ydCB7IENvbmZpcm1Nb2RhbCB9IGZyb20gJy4vY29uZmlybS1tb2RhbCc7XG5pbXBvcnQgdHlwZSB7IEVudHJ5VGFyZ2V0S2luZCB9IGZyb20gJy4vcmVnaXN0cnknO1xuaW1wb3J0IHtcbiAgaW5mZXJUYXJnZXRLaW5kLFxuICBpc1NhZmVFeHRlcm5hbFVybCxcbiAgbmFtZUZyb21QYXRoLFxuICB0YXJnZXRPZixcbn0gZnJvbSAnLi90YXJnZXRzJztcblxudHlwZSBTb3VyY2VJZCA9ICdhbGwnIHwgJ2J6JyB8ICdwbHVnaW4nIHwgJ2NvbW1hbmQnIHwgJ25vdGUnIHwgJ2ZpbGUnIHwgJ2xpbmsnIHwgJ3NjcmlwdCc7XG50eXBlIEFkZEtpbmQgPSBFeGNsdWRlPFNvdXJjZUlkLCAnYWxsJz47XG5cbmludGVyZmFjZSBBZGRDYW5kaWRhdGUge1xuICBrZXk6IHN0cmluZztcbiAgc291cmNlOiBBZGRLaW5kO1xuICBraW5kOiBFbnRyeVRhcmdldEtpbmQ7XG4gIG5hbWU6IHN0cmluZztcbiAgY29sb3I6IHN0cmluZztcbiAgaWNvbjogc3RyaW5nO1xuICAvKiog56ys5LqM6KGM77ya5p2l5rqQIC8g6Lev5b6EIC8g5ZG95LukIGlkICovXG4gIHNvdXJjZVRleHQ6IHN0cmluZztcbiAgLyoqIOihjOWwvuihjOS4uuivtOaYjiAqL1xuICBtZXRhOiBzdHJpbmc7XG4gIHRhZzogc3RyaW5nO1xuICBkZXNjPzogc3RyaW5nO1xuICBjb21tYW5kPzogc3RyaW5nO1xuICBwYXRoPzogc3RyaW5nO1xuICB1cmw/OiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBBZGRHcm91cCB7XG4gIGlkOiBBZGRLaW5kO1xuICBuOiBzdHJpbmc7XG4gIHN1Yjogc3RyaW5nO1xufVxuXG5jb25zdCBLSU5EX1VJOiBSZWNvcmQ8RW50cnlUYXJnZXRLaW5kLCB7IGljb246IHN0cmluZzsgY29sb3I6IHN0cmluZzsgdGFnOiBzdHJpbmc7IG1ldGE6IHN0cmluZyB9PiA9IHtcbiAgY29tbWFuZDogeyBpY29uOiAnY29tbWFuZCcsIGNvbG9yOiAnIzZFNTZDRicsIHRhZzogJ+WRveS7pCcsIG1ldGE6ICfmiafooYzlkb3ku6QnIH0sXG4gIG5vdGU6IHsgaWNvbjogJ2ZpbGUnLCBjb2xvcjogJyNCMDdBNEEnLCB0YWc6ICdNYXJrZG93bicsIG1ldGE6ICfmiZPlvIDnrJTorrAnIH0sXG4gIGZpbGU6IHsgaWNvbjogJ2ZpbGUnLCBjb2xvcjogJyM2QjdBOEYnLCB0YWc6ICfmlofku7YnLCBtZXRhOiAn6buY6K6k5omT5byAJyB9LFxuICBpbWFnZTogeyBpY29uOiAnaW1hZ2UnLCBjb2xvcjogJyMzRDdCRDYnLCB0YWc6ICflm77niYcnLCBtZXRhOiAn6aKE6KeIJyB9LFxuICB2aWRlbzogeyBpY29uOiAnZmlsbScsIGNvbG9yOiAnI0Q5OEExRicsIHRhZzogJ+inhumikScsIG1ldGE6ICflhoXltYzmkq3mlL4nIH0sXG4gIGF1ZGlvOiB7IGljb246ICdmaWxtJywgY29sb3I6ICcjM0Q3QkQ2JywgdGFnOiAn6Z+z6aKRJywgbWV0YTogJ+aSreaUvicgfSxcbiAgbGluazogeyBpY29uOiAnbGluaycsIGNvbG9yOiAnIzJGOUU1RicsIHRhZzogJ+mTvuaOpScsIG1ldGE6ICfmtY/op4jlmajmiZPlvIAnIH0sXG4gIHNjcmlwdDogeyBpY29uOiAndGVybWluYWwnLCBjb2xvcjogJyNDMjQxMEMnLCB0YWc6ICfohJrmnKwnLCBtZXRhOiAn6L+Q6KGM5YmN56Gu6K6kJyB9LFxufTtcblxuY29uc3QgS0lORFM6IEFycmF5PHsgaWQ6IFNvdXJjZUlkOyBuOiBzdHJpbmc7IGk6IHN0cmluZyB9PiA9IFtcbiAgeyBpZDogJ2FsbCcsIG46ICflhajpg6gnLCBpOiAnbGF5b3V0JyB9LFxuICB7IGlkOiAnYnonLCBuOiAnQlog57O75YiXJywgaTogJ2Jvb2snIH0sXG4gIHsgaWQ6ICdwbHVnaW4nLCBuOiAn5o+S5Lu2JywgaTogJ3BsdWdpbicgfSxcbiAgeyBpZDogJ2NvbW1hbmQnLCBuOiAn5ZG95LukJywgaTogJ2NvbW1hbmQnIH0sXG4gIHsgaWQ6ICdub3RlJywgbjogJ+eslOiusCcsIGk6ICdmaWxlJyB9LFxuICB7IGlkOiAnZmlsZScsIG46ICfmlofku7YnLCBpOiAnZmlsZScgfSxcbiAgeyBpZDogJ2xpbmsnLCBuOiAn6ZO+5o6lJywgaTogJ2xpbmsnIH0sXG4gIHsgaWQ6ICdzY3JpcHQnLCBuOiAn6ISa5pysJywgaTogJ3Rlcm1pbmFsJyB9LFxuXTtcblxuLyoqIOS4juWOn+Wei+OAjOWFqOmDqOOAjemmluWxj+mhuuW6j+S4gOiHtO+8muWRveS7pCDihpIg56yU6K6wIOKGkiDmlofku7Yg4oaSIOmTvuaOpSDihpIg6ISa5pysIOKGkiBCWiDihpIg5o+S5Lu2ICovXG5jb25zdCBHUk9VUFM6IEFkZEdyb3VwW10gPSBbXG4gIHsgaWQ6ICdjb21tYW5kJywgbjogJ+WRveS7pCcsIHN1YjogJ+aguOW/gyAvIOaPkuS7ticgfSxcbiAgeyBpZDogJ25vdGUnLCBuOiAn56yU6K6wJywgc3ViOiAnTWFya2Rvd24nIH0sXG4gIHsgaWQ6ICdmaWxlJywgbjogJ+aWh+S7ticsIHN1YjogJ+S7u+aEj+agvOW8jycgfSxcbiAgeyBpZDogJ2xpbmsnLCBuOiAn6ZO+5o6lJywgc3ViOiAnaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyB9LFxuICB7IGlkOiAnc2NyaXB0JywgbjogJ+iEmuacrCcsIHN1YjogJ+i/kOihjOWJjeehruiupCcgfSxcbiAgeyBpZDogJ2J6JywgbjogJ0JaIOezu+WIlycsIHN1YjogJ+WGhee9ricgfSxcbiAgeyBpZDogJ3BsdWdpbicsIG46ICfmj5Lku7YnLCBzdWI6ICflt7Lms6jlhozlkb3ku6QnIH0sXG5dO1xuXG5jb25zdCBCWl9JQ09OOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAnYnotcmVhZGVyJzogJ2Jvb2snLFxuICAnYnotcmV2aWV3JzogJ3JlcGVhdCcsXG4gICdiei1iaWxsJzogJ3dhbGxldCcsXG59O1xuXG5jb25zdCBCWl9DT0xPUjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2J6LXJlYWRlcic6ICcjOEE2QTNBJyxcbiAgJ2J6LXJldmlldyc6ICcjNkU1NkNGJyxcbiAgJ2J6LWJpbGwnOiAnIzJGOUU1RicsXG59O1xuXG5jb25zdCBTUExJVF9LRVkgPSAnYnotaG9tZS1wYW5lbC1zcGxpdCc7XG5cbmZ1bmN0aW9uIGVzY2FwZUh0bWwoczogdW5rbm93bik6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocyA/PyAnJylcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcbiAgICAucmVwbGFjZSgvPi9nLCAnJmd0OycpXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xufVxuXG5mdW5jdGlvbiBzd2F0Y2goY29sb3I6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBgc3R5bGU9XCJjb2xvcjoke2VzY2FwZUh0bWwoY29sb3IpfTtiYWNrZ3JvdW5kOmNvbG9yLW1peChpbiBzcmdiLCAke2VzY2FwZUh0bWwoY29sb3IpfSAxMiUsIHRyYW5zcGFyZW50KVwiYDtcbn1cblxuLyoqXG4gKiDlj6rotJ/otKPnurjmhJ/lsYLmnKzouqvvvJvkuIDkuKrpnaLmnb/lia/mnKzkuIDkuKrlrp7kvovjgIJcbiAqIGFkZC9zZXR0aW5ncyDlhbHnlKjlkIzkuIDkuKogbGF5ZXLvvIzmnaXlm57liIfmjaLml7bkv53nlZnjgIzov5Tlm57kuIrkuIDlsYLjgI3jgIJcbiAqL1xuZXhwb3J0IGNsYXNzIFBhcGVyT3ZlcmxheSB7XG4gIHByaXZhdGUgYXBwOiBBcHA7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgbGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbW9kZTogJ2FkZCcgfCAnc2V0dGluZ3MnIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmV0dXJuVG86ICdhZGQnIHwgJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFkZEtpbmQ6IFNvdXJjZUlkID0gJ2FsbCc7XG4gIHByaXZhdGUgYWRkUXVlcnkgPSAnJztcbiAgcHJpdmF0ZSBzZXRUYWIgPSAnZ2VuZXJhbCc7XG4gIHByaXZhdGUgc2V0dGluZ3NTY3JvbGwgPSAwO1xuICBwcml2YXRlIGFkZFJlc3VsdHNTY3JvbGwgPSAwO1xuICBwcml2YXRlIG9uTGF5ZXJDbGljayA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUNsaWNrKGUpO1xuICBwcml2YXRlIG9uTGF5ZXJJbnB1dCA9IChlOiBFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVJbnB1dChlKTtcbiAgcHJpdmF0ZSBvbkxheWVyQ2hhbmdlID0gKGU6IEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUNoYW5nZShlKTtcbiAgcHJpdmF0ZSBvbkxheWVyS2V5ID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlS2V5KGUpO1xuICBwcml2YXRlIG9uTGF5ZXJQb2ludGVyRG93biA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMuc3RhcnRFbnRyeURyYWcoZSk7XG4gIHByaXZhdGUgb25EcmFnTW92ZSA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMubW92ZUVudHJ5RHJhZyhlKTtcbiAgcHJpdmF0ZSBvbkRyYWdVcCA9ICgpOiB2b2lkID0+IHRoaXMuZW5kRW50cnlEcmFnKCk7XG4gIHByaXZhdGUgZHJhZ0VudHJ5OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdMaXN0OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RBZGRlZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZykge1xuICAgIHRoaXMuYXBwID0gYXBwO1xuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIHRoaXMuY29weUlkID0gY29weUlkO1xuICB9XG5cbiAgb3BlbkFkZChiYWNrOiAnc2V0dGluZ3MnIHwgbnVsbCA9IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLnJldHVyblRvID0gYmFjaztcbiAgICB0aGlzLm1vZGUgPSAnYWRkJztcbiAgICB0aGlzLmFkZEtpbmQgPSAnYWxsJztcbiAgICB0aGlzLmFkZFF1ZXJ5ID0gJyc7XG4gICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gMDtcbiAgICB0aGlzLm1vdW50KHRoaXMuYWRkSFRNTCgpKTtcbiAgICB0aGlzLmZvY3VzQWRkU2VhcmNoKCk7XG4gIH1cblxuICAvKiog5paH5Lu26I+c5Y2VIC8g5b2T5YmN56yU6K6w77ya55u05o6l5bim552A6Lev5b6E5omT5byA77yM6JC95Zyo44CM6Ieq5a6a5LmJ44CN6YKj5LiA6KGMICovXG4gIG9wZW5BZGRGb3JQYXRoKHBhdGg6IHN0cmluZywgYmFjazogJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5yZXR1cm5UbyA9IGJhY2s7XG4gICAgdGhpcy5tb2RlID0gJ2FkZCc7XG4gICAgdGhpcy5hZGRLaW5kID0gJ2FsbCc7XG4gICAgdGhpcy5hZGRRdWVyeSA9IHBhdGg7XG4gICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gMDtcbiAgICB0aGlzLm1vdW50KHRoaXMuYWRkSFRNTCgpKTtcbiAgICB0aGlzLmZvY3VzQWRkU2VhcmNoKCk7XG4gIH1cblxuICBvcGVuU2V0dGluZ3ModGFiID0gJ2dlbmVyYWwnLCBiYWNrOiAnYWRkJyB8IG51bGwgPSBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5yZXR1cm5UbyA9IGJhY2s7XG4gICAgdGhpcy5tb2RlID0gJ3NldHRpbmdzJztcbiAgICB0aGlzLnNldFRhYiA9IHRhYjtcbiAgICB0aGlzLnNldHRpbmdzU2Nyb2xsID0gMDtcbiAgICB0aGlzLm1vdW50KHRoaXMuc2V0dGluZ3NIVE1MKCkpO1xuICB9XG5cbiAgLyoqIOmdouadv+mUgOavgSAvIOaPkuS7tuWNuOi9ve+8muWPquaUtuWxgu+8jOS4jeWGjeaMieOAjOi/lOWbnuS4iuS4gOWxguOAjei3s+WbnuWOuyAqL1xuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMucmV0dXJuVG8gPSBudWxsO1xuICAgIHRoaXMuZGVzdHJveUxheWVyKCk7XG4gIH1cblxuICBjbG9zZSgpOiB2b2lkIHtcbiAgICBjb25zdCBiYWNrID0gdGhpcy5yZXR1cm5UbztcbiAgICB0aGlzLmRlc3Ryb3lMYXllcigpO1xuICAgIGlmIChiYWNrID09PSAnc2V0dGluZ3MnKSB0aGlzLm9wZW5TZXR0aW5ncygnZ2VuZXJhbCcsIG51bGwpO1xuICAgIGVsc2UgaWYgKGJhY2sgPT09ICdhZGQnKSB0aGlzLm9wZW5BZGQobnVsbCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWxgiAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBtb3VudChodG1sOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBtb2RlID0gdGhpcy5tb2RlO1xuICAgIHRoaXMuZGVzdHJveUxheWVyKCk7XG4gICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGxheWVyLmNsYXNzTmFtZSA9ICdiemhtLW1kbC1sYXllcic7XG4gICAgbGF5ZXIuc2V0QXR0cmlidXRlKCdkYXRhLWJ6aG0tbWRsJywgdGhpcy5tb2RlIHx8ICcnKTtcbiAgICBsYXllci5pbm5lckhUTUwgPSBodG1sO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xuICAgIHRoaXMubGF5ZXIgPSBsYXllcjtcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25MYXllckNsaWNrKTtcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIHRoaXMub25MYXllcklucHV0KTtcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCB0aGlzLm9uTGF5ZXJDaGFuZ2UpO1xuICAgIGxheWVyLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5vbkxheWVyUG9pbnRlckRvd24pO1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uTGF5ZXJLZXksIHRydWUpO1xuICAgIHRoaXMuaHlkcmF0ZUljb25zKGxheWVyKTtcbiAgfVxuXG4gIHByaXZhdGUgZGVzdHJveUxheWVyKCk6IHZvaWQge1xuICAgIHRoaXMuY2FuY2VsRW50cnlEcmFnKCk7XG4gICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XG4gICAgdGhpcy5sYXllci5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25MYXllckNsaWNrKTtcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2lucHV0JywgdGhpcy5vbkxheWVySW5wdXQpO1xuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbkxheWVyQ2hhbmdlKTtcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5vbkxheWVyUG9pbnRlckRvd24pO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uTGF5ZXJLZXksIHRydWUpO1xuICAgIHRoaXMubGF5ZXIucmVtb3ZlKCk7XG4gICAgdGhpcy5sYXllciA9IG51bGw7XG4gICAgdGhpcy5tb2RlID0gbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgaHlkcmF0ZUljb25zKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBzbG90IG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYnotbHVjaWRlXScpKSkge1xuICAgICAgc2V0SWNvbihzbG90LCBzbG90LmRhdGFzZXQuYnpMdWNpZGUgfHwgJ2JveCcpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZm9jdXNBZGRTZWFyY2goKTogdm9pZCB7XG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignW2RhdGEtYWRkLXNlYXJjaF0nKT8uZm9jdXMoKTtcbiAgICB9LCAwKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5o6S5bqPIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICAvKiog5oyJ5L2P6K6+572u6aG15YWl5Y+j6KGM55qE5oqT5omL5ouW5Yqo77ya5Y+q5pS5IERPTSDpobrluo/vvIzmnb7miYvmiY3okL3nm5jvvIzliJfooajkuI3ph43nlLvjgIHmu5rliqjkvY3nva7kuI3liqggKi9cbiAgcHJpdmF0ZSBzdGFydEVudHJ5RHJhZyhlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICBjb25zdCBncmlwID0gKGUudGFyZ2V0IGFzIEVsZW1lbnQpLmNsb3Nlc3QoJy5iemhtLXNldC1ncmlwJyk7XG4gICAgaWYgKCFncmlwKSByZXR1cm47XG4gICAgY29uc3Qgcm93ID0gZ3JpcC5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tc2V0LWVudHJ5Jyk7XG4gICAgY29uc3QgbGlzdCA9IHJvdz8ucGFyZW50RWxlbWVudDtcbiAgICBpZiAoIXJvdyB8fCAhbGlzdCkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB0aGlzLmNhbmNlbEVudHJ5RHJhZygpO1xuICAgIHRoaXMuZHJhZ0VudHJ5ID0gcm93O1xuICAgIHRoaXMuZHJhZ0xpc3QgPSBsaXN0O1xuICAgIHJvdy5jbGFzc0xpc3QuYWRkKCdiemhtLXNldC1lbnRyeS0tZHJhZycpO1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vbkRyYWdNb3ZlKTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uRHJhZ1VwKTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vbkRyYWdVcCk7XG4gIH1cblxuICBwcml2YXRlIG1vdmVFbnRyeURyYWcoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgY29uc3Qgcm93ID0gdGhpcy5kcmFnRW50cnk7XG4gICAgY29uc3QgbGlzdCA9IHRoaXMuZHJhZ0xpc3Q7XG4gICAgaWYgKCFyb3cgfHwgIWxpc3QpIHJldHVybjtcbiAgICBjb25zdCBoaXQgPSBkb2N1bWVudC5lbGVtZW50RnJvbVBvaW50KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBjb25zdCBvdmVyID0gaGl0Py5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tc2V0LWVudHJ5JykgPz8gbnVsbDtcbiAgICBpZiAob3ZlciAmJiBvdmVyICE9PSByb3cgJiYgb3Zlci5wYXJlbnRFbGVtZW50ID09PSBsaXN0KSB7XG4gICAgICBjb25zdCByZWN0ID0gb3Zlci5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGxpc3QuaW5zZXJ0QmVmb3JlKHJvdywgZS5jbGllbnRZIDwgcmVjdC50b3AgKyByZWN0LmhlaWdodCAvIDIgPyBvdmVyIDogb3Zlci5uZXh0U2libGluZyk7XG4gICAgfVxuICAgIC8vIOaLluWIsOWIl+ihqOS4iuS4i+i+uee8mOaXtuiHquW3sea7mu+8jOmVv+WIl+ihqOS4jeeUqOWFiOadvuaJi+WGjea7mlxuICAgIGNvbnN0IGJveCA9IGxpc3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKGUuY2xpZW50WSA8IGJveC50b3AgKyAyOCkgbGlzdC5zY3JvbGxUb3AgLT0gMTI7XG4gICAgZWxzZSBpZiAoZS5jbGllbnRZID4gYm94LmJvdHRvbSAtIDI4KSBsaXN0LnNjcm9sbFRvcCArPSAxMjtcbiAgfVxuXG4gIHByaXZhdGUgZW5kRW50cnlEcmFnKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvdyA9IHRoaXMuZHJhZ0VudHJ5O1xuICAgIGNvbnN0IGxpc3QgPSB0aGlzLmRyYWdMaXN0O1xuICAgIGlmIChyb3cgJiYgbGlzdCkge1xuICAgICAgY29uc3QgaWRzID0gQXJyYXkuZnJvbShsaXN0LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtZW50cnknKSlcbiAgICAgICAgLm1hcCgoZWwpID0+IGVsLmRhdGFzZXQuZW50cnlJZCB8fCAnJylcbiAgICAgICAgLmZpbHRlcihCb29sZWFuKTtcbiAgICAgIHRoaXMucGx1Z2luLnNldEVudHJ5T3JkZXIoaWRzKTtcbiAgICB9XG4gICAgdGhpcy5jYW5jZWxFbnRyeURyYWcoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2FuY2VsRW50cnlEcmFnKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vbkRyYWdNb3ZlKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uRHJhZ1VwKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vbkRyYWdVcCk7XG4gICAgdGhpcy5kcmFnRW50cnk/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tc2V0LWVudHJ5LS1kcmFnJyk7XG4gICAgdGhpcy5kcmFnRW50cnkgPSBudWxsO1xuICAgIHRoaXMuZHJhZ0xpc3QgPSBudWxsO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmt7vliqAgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgYWRkSFRNTCgpOiBzdHJpbmcge1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWNhcmQgYnpobS1tZGwtY2FyZC0tYWRkXCIgcm9sZT1cImRpYWxvZ1wiIGFyaWEtbW9kYWw9XCJ0cnVlXCIgYXJpYS1sYWJlbD1cIua3u+WKoOS7u+S9leS4nOilv1wiPlxuICAgICAgJHt0aGlzLm1vZGFsSGVhZCgn5YWl5Y+jIMK3IEFOWVRISU5HJywgJ+a3u+WKoOS7u+S9leS4nOilvycsICfmj5Lku7bjgIHlkb3ku6TjgIHnrJTorrDjgIHmlofku7bjgIHpk77mjqXjgIHohJrmnKzvvIzpg73og73lj5jmiJDkuIDpobXlhaXlj6PjgILmtbfnurPnmb7lt53vvIzmnInlrrnkuYPlpKfjgIInKX1cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1zaGVsbFwiPlxuICAgICAgICA8YXNpZGUgY2xhc3M9XCJiemhtLWFkZC1zaWRlXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXNpZGUtaGVhZFwiPuadpea6kDwvZGl2PlxuICAgICAgICAgICR7S0lORFMubWFwKChrKSA9PiB0aGlzLmFkZEtpbmRIVE1MKGspKS5qb2luKCcnKX1cbiAgICAgICAgPC9hc2lkZT5cbiAgICAgICAgPHNlY3Rpb24gY2xhc3M9XCJiemhtLWFkZC1wYW5lXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLXNlYXJjaFwiPiR7aWNvbkh0bWwoJ3NlYXJjaCcsIDE0KX08aW5wdXQgZGF0YS1hZGQtc2VhcmNoIHR5cGU9XCJzZWFyY2hcIiB2YWx1ZT1cIiR7ZXNjYXBlSHRtbCh0aGlzLmFkZFF1ZXJ5KX1cIiBwbGFjZWhvbGRlcj1cIuaQnOWRveS7pOOAgeeslOiusOOAgeaWh+S7tu+8jOaIlueymOi0tOmTvuaOpSAvIOi3r+W+hOKAplwiIGFyaWEtbGFiZWw9XCLmkJzntKLmiJbnspjotLTpk77mjqXjgIHot6/lvoRcIiBhdXRvZm9jdXM+PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXJlc3VsdHNcIj4ke3RoaXMuYWRkUmVzdWx0c0hUTUwoKX08L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtYWRkZWRcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1hZGRlZC1oZWFkXCI+PHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuW3sua3u+WKoDwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6aG0tYWRkLWNudFwiPjxzcGFuIGRhdGEtYWRkZWQtY291bnQ+JHt0aGlzLnBsdWdpbi5lbnRyaWVzRm9yKHRoaXMuY29weUlkKS5sZW5ndGh9PC9zcGFuPiDkuKo8L3NwYW4+XG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtb3Blbi1zZXR0aW5ncz1cImVudHJpZXNcIj7nrqHnkIY8L2J1dHRvbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1jaGlwc1wiPiR7dGhpcy5hZGRDaGlwc0hUTUwoKX08L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtZm9vdFwiPjxzcGFuPuaLluWFpeaWh+S7tuS5n+WPr+S7pSDCtyDlj6rlrZjmjIfpkojvvIzkuI3mkKzlhoXlrrkgwrcg6ISa5pys6L+Q6KGM5YmN56Gu6K6kPC9zcGFuPlxuICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLWJ0biBiemhtLW1kbC1idG4tLXByaW1hcnlcIiBkYXRhLW1kbC1jbG9zZT7lrozmiJA8L2J1dHRvbj48L2Rpdj5cbiAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRLaW5kSFRNTChrOiB7IGlkOiBTb3VyY2VJZDsgbjogc3RyaW5nOyBpOiBzdHJpbmcgfSk6IHN0cmluZyB7XG4gICAgY29uc3QgaWMgPSBrLmlkID09PSAnYWxsJyA/IGJyYW5kSHRtbCgxMikgOiBpY29uSHRtbChrLmksIDEzKTtcbiAgICByZXR1cm4gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1hZGQta2luZCR7dGhpcy5hZGRLaW5kID09PSBrLmlkID8gJyBiemhtLWlzLW9uJyA6ICcnfVwiIGRhdGEtYWRkLWtpbmQ9XCIke2suaWR9XCI+JHtpY308c3Bhbj4ke2VzY2FwZUh0bWwoay5uKX08L3NwYW4+PC9idXR0b24+YDtcbiAgfVxuXG4gIHByaXZhdGUgYWRkQ2hpcHNIVE1MKCk6IHN0cmluZyB7XG4gICAgY29uc3QgZW50cmllcyA9IHRoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpO1xuICAgIHJldHVybiBlbnRyaWVzLm1hcCgoZSkgPT4ge1xuICAgICAgY29uc3QgY29sb3IgPSBlLmNvbG9yIHx8ICcjNkU1NkNGJztcbiAgICAgIHJldHVybiBgPHNwYW4gY2xhc3M9XCJiemhtLWFkZC1jaGlwXCI+PGkgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7ZXNjYXBlSHRtbChjb2xvcil9XCI+PC9pPiR7ZXNjYXBlSHRtbChlLm5hbWUpfTwvc3Bhbj5gO1xuICAgIH0pLmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRSZXN1bHRzSFRNTCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IGNhbmRpZGF0ZXMgPSB0aGlzLmNhbmRpZGF0ZXMoKTtcbiAgICBjb25zdCBxID0gdGhpcy5hZGRRdWVyeS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICBjb25zdCBncm91cHMgPSBHUk9VUFNcbiAgICAgIC5maWx0ZXIoKGcpID0+IHRoaXMuYWRkS2luZCA9PT0gJ2FsbCcgfHwgZy5pZCA9PT0gdGhpcy5hZGRLaW5kKVxuICAgICAgLm1hcCgoZykgPT4ge1xuICAgICAgICBjb25zdCBpdGVtcyA9IGNhbmRpZGF0ZXMuZmlsdGVyKChjKSA9PiBjLnNvdXJjZSA9PT0gZy5pZFxuICAgICAgICAgICYmICF0aGlzLmFscmVhZHlBZGRlZChjKVxuICAgICAgICAgICYmICghcSB8fCBgJHtjLm5hbWV9ICR7Yy5zb3VyY2VUZXh0fSAke2MudGFnfSAke2MubWV0YX1gLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkpKTtcbiAgICAgICAgcmV0dXJuIGl0ZW1zLmxlbmd0aCA/IHRoaXMuYWRkR3JvdXBIVE1MKGcsIGl0ZW1zKSA6ICcnO1xuICAgICAgfSkuam9pbignJyk7XG4gICAgY29uc3QgY3VzdG9tUmF3ID0gdGhpcy5jdXN0b21Gcm9tUXVlcnkodGhpcy5hZGRRdWVyeSk7XG4gICAgY29uc3QgY3VzdG9tID0gY3VzdG9tUmF3ICYmICF0aGlzLmFscmVhZHlBZGRlZChjdXN0b21SYXcpID8gY3VzdG9tUmF3IDogbnVsbDtcbiAgICBjb25zdCBjdXN0b21IVE1MID0gY3VzdG9tID8gYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1xdWVyeVwiPiR7dGhpcy5hZGRSb3dIVE1MKGN1c3RvbSwgdHJ1ZSl9PC9kaXY+YCA6ICcnO1xuICAgIGNvbnN0IGVtcHR5ID0gIWdyb3VwcyAmJiAhY3VzdG9tO1xuICAgIHJldHVybiBgJHtjdXN0b21IVE1MfSR7Z3JvdXBzfSR7ZW1wdHkgPyAnPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWVtcHR5XCI+5rKh5pyJ5om+5Yiw44CC5Y+v5Lul55u05o6l57KY6LS06ZO+5o6l77yM5oiW5ouW5YWl5LiA5Liq5paH5Lu244CCPC9kaXY+JyA6ICcnfWA7XG4gIH1cblxuICBwcml2YXRlIGFkZEdyb3VwSFRNTChnOiBBZGRHcm91cCwgaXRlbXM6IEFkZENhbmRpZGF0ZVtdKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1ncm91cFwiIGRhdGEtYWRkLWdyb3VwPVwiJHtnLmlkfVwiPlxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWdyb3VwLWhlYWRcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+JHtlc2NhcGVIdG1sKGcubil9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1hZGQtbWV0YVwiPiR7ZXNjYXBlSHRtbChnLnN1Yil9PC9zcGFuPjwvZGl2PlxuICAgICAgJHtpdGVtcy5tYXAoKGMpID0+IHRoaXMuYWRkUm93SFRNTChjLCBmYWxzZSkpLmpvaW4oJycpfVxuICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIGFkZFJvd0hUTUwoYzogQWRkQ2FuZGlkYXRlLCBjdXN0b206IGJvb2xlYW4pOiBzdHJpbmcge1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXJvdyR7Y3VzdG9tID8gJyBiemhtLWFkZC1yb3ctLXF1ZXJ5JyA6ICcnfVwiIGRhdGEtYWRkLWtleT1cIiR7ZXNjYXBlSHRtbChjLmtleSl9XCIke2N1c3RvbSA/ICcgZGF0YS1hZGQtY3VzdG9tJyA6ICcnfSBkYXRhLWtpbmQ9XCIke2Mua2luZH1cIj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1hZGQtaWNcIiAke3N3YXRjaChjLmNvbG9yKX0+JHtpY29uSHRtbChjLmljb24sIDE2KX08L3NwYW4+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtbWFpblwiPjxkaXYgY2xhc3M9XCJiemhtLWFkZC1uYW1lXCI+PGI+JHtlc2NhcGVIdG1sKGMubmFtZSl9PC9iPjxzcGFuIGNsYXNzPVwiYnpobS1hZGQtdGFnXCIgc3R5bGU9XCJjb2xvcjoke2VzY2FwZUh0bWwoYy5jb2xvcil9O2JhY2tncm91bmQ6Y29sb3ItbWl4KGluIHNyZ2IsICR7ZXNjYXBlSHRtbChjLmNvbG9yKX0gOSUsIHRyYW5zcGFyZW50KVwiPiR7ZXNjYXBlSHRtbChjLnRhZyl9PC9zcGFuPjwvZGl2PlxuICAgICAgICA8c3Bhbj4ke2VzY2FwZUh0bWwoYy5zb3VyY2VUZXh0KX0gwrcgJHtlc2NhcGVIdG1sKGMubWV0YSl9PC9zcGFuPjwvZGl2PlxuICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWFkZC1idG5cIiBkYXRhLWFkZC1hY3Rpb24+JHtpY29uSHRtbCgncGx1cycsIDEyKX08c3Bhbj7mt7vliqA8L3NwYW4+PC9idXR0b24+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgY2FuZGlkYXRlcygpOiBBZGRDYW5kaWRhdGVbXSB7XG4gICAgY29uc3Qgb3V0OiBBZGRDYW5kaWRhdGVbXSA9IFtdO1xuICAgIGNvbnN0IGVudHJpZXMgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICBjb25zdCB1c2VkUGF0aHMgPSBuZXcgU2V0KGVudHJpZXMubWFwKChlKSA9PiB0YXJnZXRPZihlKT8ucGF0aCkuZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdKTtcbiAgICBjb25zdCB1c2VkQ29tbWFuZHMgPSBuZXcgU2V0KGVudHJpZXMubWFwKChlKSA9PiB0YXJnZXRPZihlKT8uY29tbWFuZCB8fCBlLmNvbW1hbmQpLmZpbHRlcihCb29sZWFuKSBhcyBzdHJpbmdbXSk7XG4gICAgY29uc3QgY29tbWFuZHMgPSB0aGlzLmxpc3RDb21tYW5kcygpO1xuICAgIGNvbnN0IGNvbW1hbmRJZHMgPSBuZXcgU2V0KGNvbW1hbmRzLm1hcCgoYykgPT4gYy5pZCkpO1xuXG4gICAgLy8g5qC45b+D5ZG95LukIC8g5o+S5Lu25ZG95LukXG4gICAgY29uc3QgY29yZTogQWRkQ2FuZGlkYXRlW10gPSBbXTtcbiAgICBjb25zdCBwbHVnaW5DbWRzOiBBZGRDYW5kaWRhdGVbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgY21kIG9mIGNvbW1hbmRzKSB7XG4gICAgICBpZiAoIWNtZC5pZCB8fCAhY21kLm5hbWUpIGNvbnRpbnVlO1xuICAgICAgaWYgKGNtZC5pZC5zdGFydHNXaXRoKCdiei1ob21lOicpKSBjb250aW51ZTtcbiAgICAgIGlmICh1c2VkQ29tbWFuZHMuaGFzKGNtZC5pZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgcHJlZml4ID0gdGhpcy5wbHVnaW5QcmVmaXgoY21kLmlkKTtcbiAgICAgIGNvbnN0IGlzUGx1Z2luID0gdGhpcy5pc1BsdWdpbkNvbW1hbmQoY21kLmlkKTtcbiAgICAgIGlmIChpc1BsdWdpbiAmJiB0aGlzLmlzQnpDb21tYW5kKGNtZC5pZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgdWkgPSBLSU5EX1VJLmNvbW1hbmQ7XG4gICAgICBjb25zdCBpdGVtOiBBZGRDYW5kaWRhdGUgPSB7XG4gICAgICAgIGtleTogYGNvbW1hbmQ6JHtjbWQuaWR9YCxcbiAgICAgICAgc291cmNlOiBpc1BsdWdpbiA/ICdwbHVnaW4nIDogJ2NvbW1hbmQnLFxuICAgICAgICBraW5kOiAnY29tbWFuZCcsXG4gICAgICAgIG5hbWU6IGNtZC5uYW1lLFxuICAgICAgICBjb2xvcjogaXNQbHVnaW4gPyAnIzNEN0JENicgOiB1aS5jb2xvcixcbiAgICAgICAgaWNvbjogaXNQbHVnaW4gPyAncGx1Z2luJyA6ICdjb21tYW5kJyxcbiAgICAgICAgc291cmNlVGV4dDogY21kLmlkLFxuICAgICAgICBtZXRhOiAn5omn6KGM5ZG95LukJyxcbiAgICAgICAgdGFnOiBpc1BsdWdpbiA/ICfmj5Lku7blkb3ku6QnIDogJ+aguOW/g+WRveS7pCcsXG4gICAgICAgIGRlc2M6IGNtZC5pZCxcbiAgICAgICAgY29tbWFuZDogY21kLmlkLFxuICAgICAgfTtcbiAgICAgIChpc1BsdWdpbiA/IHBsdWdpbkNtZHMgOiBjb3JlKS5wdXNoKGl0ZW0pO1xuICAgIH1cbiAgICBvdXQucHVzaCguLi5jb3JlLnNsaWNlKDAsIDEyKSwgLi4ucGx1Z2luQ21kcy5zbGljZSgwLCAxMikpO1xuXG4gICAgLy8gQlog57O75YiX77ya5Y+q5YiX5pys5py65bey5rOo5YaM55qE5ZG95Luk77yM6YG/5YWN5oqK44CM54K55LqG5rKh5Y+N5bqU44CN55qE5YWl5Y+j5pS+6L+b5p2lXG4gICAgZm9yIChjb25zdCBzcGVjIG9mIENPTVBBTklPTlMpIHtcbiAgICAgIGlmICghY29tbWFuZElkcy5oYXMoc3BlYy5jb21tYW5kKSkgY29udGludWU7XG4gICAgICBpZiAodXNlZENvbW1hbmRzLmhhcyhzcGVjLmNvbW1hbmQpKSBjb250aW51ZTtcbiAgICAgIG91dC5wdXNoKHtcbiAgICAgICAga2V5OiBgYno6JHtzcGVjLmlkfWAsXG4gICAgICAgIHNvdXJjZTogJ2J6JyxcbiAgICAgICAga2luZDogJ2NvbW1hbmQnLFxuICAgICAgICBuYW1lOiBzcGVjLmVudHJ5TmFtZSxcbiAgICAgICAgY29sb3I6IEJaX0NPTE9SW3NwZWMuaWRdIHx8IENPTVBBTklPTl9DT0xPUltzcGVjLmlkXSB8fCAnIzZFNTZDRicsXG4gICAgICAgIGljb246IEJaX0lDT05bc3BlYy5pZF0gfHwgJ2Jvb2snLFxuICAgICAgICBzb3VyY2VUZXh0OiBgJHtzcGVjLm5hbWV9IMK3ICR7c3BlYy5jb21tYW5kfWAsXG4gICAgICAgIG1ldGE6IHNwZWMuZGVzYyxcbiAgICAgICAgdGFnOiAnQlonLFxuICAgICAgICBkZXNjOiBzcGVjLmRlc2MsXG4gICAgICAgIGNvbW1hbmQ6IHNwZWMuY29tbWFuZCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIOeslOiusCAvIOaWh+S7tlxuICAgIGNvbnN0IGZpbGVzID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZXMoKVxuICAgICAgLmZpbHRlcigoZikgPT4gIXVzZWRQYXRocy5oYXMoZi5wYXRoKSlcbiAgICAgIC5zb3J0KChhLCBiKSA9PiAoYi5zdGF0Py5tdGltZSB8fCAwKSAtIChhLnN0YXQ/Lm10aW1lIHx8IDApKTtcbiAgICBjb25zdCBub3RlcyA9IGZpbGVzLmZpbHRlcigoZikgPT4gZi5leHRlbnNpb24gPT09ICdtZCcpLnNsaWNlKDAsIDgpO1xuICAgIGNvbnN0IG90aGVycyA9IGZpbGVzLmZpbHRlcigoZikgPT4gZi5leHRlbnNpb24gIT09ICdtZCcpLnNsaWNlKDAsIDgpO1xuICAgIGZvciAoY29uc3QgZiBvZiBub3Rlcykgb3V0LnB1c2godGhpcy5maWxlQ2FuZGlkYXRlKGYsICdub3RlJykpO1xuICAgIGZvciAoY29uc3QgZiBvZiBvdGhlcnMpIG91dC5wdXNoKHRoaXMuZmlsZUNhbmRpZGF0ZShmLCBpbmZlclRhcmdldEtpbmQoZi5wYXRoKSkpO1xuICAgIHJldHVybiBvdXQ7XG4gIH1cblxuICBwcml2YXRlIGZpbGVDYW5kaWRhdGUoZmlsZTogVEZpbGUsIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZCk6IEFkZENhbmRpZGF0ZSB7XG4gICAgY29uc3QgdWkgPSBLSU5EX1VJW2tpbmRdO1xuICAgIGNvbnN0IGVwdWIgPSBmaWxlLmV4dGVuc2lvbi50b0xvd2VyQ2FzZSgpID09PSAnZXB1Yic7XG4gICAgY29uc3QgY29sb3IgPSBlcHViID8gJyMyRjlFNUYnIDogdWkuY29sb3I7XG4gICAgY29uc3QgaWNvbiA9IGVwdWIgPyAnYm9vaycgOiB1aS5pY29uO1xuICAgIGNvbnN0IHRhZyA9IGVwdWIgPyAnRVBVQicgOiB1aS50YWc7XG4gICAgY29uc3QgbWV0YSA9IGVwdWIgPyAn55SoIGJ6IFJlYWRlciDmiZPlvIAnIDogdWkubWV0YTtcbiAgICByZXR1cm4ge1xuICAgICAga2V5OiBgZmlsZToke2ZpbGUucGF0aH1gLFxuICAgICAgc291cmNlOiBraW5kID09PSAnbm90ZScgPyAnbm90ZScgOiAnZmlsZScsXG4gICAgICBraW5kLFxuICAgICAgbmFtZTogbmFtZUZyb21QYXRoKGZpbGUucGF0aCksXG4gICAgICBjb2xvcixcbiAgICAgIGljb24sXG4gICAgICBzb3VyY2VUZXh0OiBmaWxlLnBhdGgsXG4gICAgICBtZXRhLFxuICAgICAgdGFnLFxuICAgICAgZGVzYzogZmlsZS5wYXRoLFxuICAgICAgcGF0aDogZmlsZS5wYXRoLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGxpc3RDb21tYW5kcygpOiBBcnJheTx7IGlkOiBzdHJpbmc7IG5hbWU6IHN0cmluZzsgaWNvbj86IHN0cmluZyB9PiB7XG4gICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICBjb21tYW5kcz86IHsgbGlzdENvbW1hbmRzPzogKCkgPT4gQXJyYXk8eyBpZDogc3RyaW5nOyBuYW1lOiBzdHJpbmc7IGljb24/OiBzdHJpbmcgfT4gfTtcbiAgICB9KS5jb21tYW5kcztcbiAgICBpZiAoIWNvbW1hbmRzPy5saXN0Q29tbWFuZHMpIHJldHVybiBbXTtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGNvbW1hbmRzLmxpc3RDb21tYW5kcygpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIFtdO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGx1Z2luUHJlZml4KGlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IHNlcCA9IGlkLmluZGV4T2YoJzonKTtcbiAgICBpZiAoc2VwID4gMCkgcmV0dXJuIGlkLnNsaWNlKDAsIHNlcCk7XG4gICAgY29uc3QgZmxhdCA9IC9eKFthLXowLTldKyktL2kuZXhlYyhpZCk7XG4gICAgcmV0dXJuIGZsYXQgPyBmbGF0WzFdIDogJyc7XG4gIH1cblxuICBwcml2YXRlIGlzUGx1Z2luQ29tbWFuZChpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgY29uc3QgcHJlZml4ID0gdGhpcy5wbHVnaW5QcmVmaXgoaWQpO1xuICAgIGlmICghcHJlZml4KSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgbWFuaWZlc3RzID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMgeyBwbHVnaW5zPzogeyBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9IH0pLnBsdWdpbnM/Lm1hbmlmZXN0cztcbiAgICByZXR1cm4gISFtYW5pZmVzdHMgJiYgT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eS5jYWxsKG1hbmlmZXN0cywgcHJlZml4KTtcbiAgfVxuXG4gIHByaXZhdGUgaXNCekNvbW1hbmQoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBpZC5zdGFydHNXaXRoKCdiejonKSB8fCBpZC5zdGFydHNXaXRoKCdiei0nKSB8fCBDT01QQU5JT05TLnNvbWUoKHMpID0+IGlkLnN0YXJ0c1dpdGgoYCR7cy5pZH06YCkgfHwgaWQuc3RhcnRzV2l0aChgJHtzLmlkfS1gKSk7XG4gIH1cblxuICBwcml2YXRlIGFscmVhZHlBZGRlZChjOiBBZGRDYW5kaWRhdGUpOiBib29sZWFuIHtcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XG4gICAgaWYgKGMuY29tbWFuZCkgcmV0dXJuIGVudHJpZXMuc29tZSgoZSkgPT4gKHRhcmdldE9mKGUpPy5jb21tYW5kIHx8IGUuY29tbWFuZCkgPT09IGMuY29tbWFuZCk7XG4gICAgaWYgKGMucGF0aCkgcmV0dXJuIGVudHJpZXMuc29tZSgoZSkgPT4gdGFyZ2V0T2YoZSk/LnBhdGggPT09IGMucGF0aCk7XG4gICAgaWYgKGMudXJsKSByZXR1cm4gZW50cmllcy5zb21lKChlKSA9PiB0YXJnZXRPZihlKT8udXJsID09PSBjLnVybCk7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXN0b21Gcm9tUXVlcnkodmFsdWU6IHN0cmluZyk6IEFkZENhbmRpZGF0ZSB8IG51bGwge1xuICAgIGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XG4gICAgaWYgKCF2KSByZXR1cm4gbnVsbDtcbiAgICBpZiAoL14oaHR0cHM/fG9ic2lkaWFufG1haWx0byk6L2kudGVzdCh2KSkge1xuICAgICAgY29uc3Qgc2NoZW1lID0gdi5zcGxpdCgnOicpWzBdLnRvTG93ZXJDYXNlKCk7XG4gICAgICBsZXQgaG9zdCA9ICcnO1xuICAgICAgdHJ5IHsgaG9zdCA9IG5ldyBVUkwodikuaG9zdG5hbWU7IH0gY2F0Y2ggeyAvKiBtYWlsdG8gLyDpnZ7moIflh4bpk77mjqUgKi8gfVxuICAgICAgY29uc3QgbWFpbCA9IHNjaGVtZSA9PT0gJ21haWx0byc7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBrZXk6ICdjdXN0b20nLFxuICAgICAgICBzb3VyY2U6ICdsaW5rJyxcbiAgICAgICAga2luZDogJ2xpbmsnLFxuICAgICAgICBuYW1lOiBob3N0IHx8IChtYWlsID8gJ+mCruS7tumTvuaOpScgOiBzY2hlbWUgPT09ICdvYnNpZGlhbicgPyAnT2JzaWRpYW4g6ZO+5o6lJyA6ICfmlrDpk77mjqUnKSxcbiAgICAgICAgY29sb3I6ICcjMkY5RTVGJyxcbiAgICAgICAgaWNvbjogJ2xpbmsnLFxuICAgICAgICBzb3VyY2VUZXh0OiB2LFxuICAgICAgICBtZXRhOiBtYWlsID8gJ+mCruS7ticgOiAn5rWP6KeI5Zmo5omT5byAJyxcbiAgICAgICAgdGFnOiAn6ZO+5o6lJyxcbiAgICAgICAgZGVzYzogdixcbiAgICAgICAgdXJsOiB2LFxuICAgICAgfTtcbiAgICB9XG4gICAgY29uc3QgaXNQYXRoID0gL15bQS1aYS16XTpbXFxcXC9dLy50ZXN0KHYpIHx8IC9eXFwuezAsMn1bXFxcXC9dLy50ZXN0KHYpO1xuICAgIGNvbnN0IGJhc2UgPSB2LnNwbGl0KC9bXFxcXC9dLykucG9wKCkgfHwgdjtcbiAgICBjb25zdCBleHQgPSAoYmFzZS5zcGxpdCgnLicpLnBvcCgpIHx8ICcnKS50b0xvd2VyQ2FzZSgpO1xuICAgIGNvbnN0IGtub3duID0gWydlcHViJywgJ3BkZicsICdwbmcnLCAnanBnJywgJ2pwZWcnLCAnZ2lmJywgJ3dlYnAnLCAnbXA0JywgJ21vdicsICd3ZWJtJywgJ21wMycsICd3YXYnLCAnbTRhJywgJ21kJywgJ2pzJywgJ2pzb24nLCAnY3NzJywgJ3ppcCddO1xuICAgIGlmICghaXNQYXRoICYmICFrbm93bi5pbmNsdWRlcyhleHQpKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBraW5kID0gZXh0ID09PSAnZXB1YicgPyAnZmlsZScgOiBpbmZlclRhcmdldEtpbmQodik7XG4gICAgY29uc3QgdWkgPSBLSU5EX1VJW2tpbmRdO1xuICAgIGNvbnN0IGVwdWIgPSBleHQgPT09ICdlcHViJztcbiAgICByZXR1cm4ge1xuICAgICAga2V5OiAnY3VzdG9tJyxcbiAgICAgIHNvdXJjZTogZXB1YiA/ICdmaWxlJyA6IGtpbmQgPT09ICdzY3JpcHQnID8gJ3NjcmlwdCcgOiBraW5kID09PSAnbGluaycgPyAnbGluaycgOiBraW5kID09PSAnbm90ZScgPyAnbm90ZScgOiAnZmlsZScsXG4gICAgICBraW5kLFxuICAgICAgbmFtZTogbmFtZUZyb21QYXRoKHYpLFxuICAgICAgY29sb3I6IGVwdWIgPyAnIzJGOUU1RicgOiB1aS5jb2xvcixcbiAgICAgIGljb246IGVwdWIgPyAnYm9vaycgOiB1aS5pY29uLFxuICAgICAgc291cmNlVGV4dDogdixcbiAgICAgIG1ldGE6IGVwdWIgPyAn55SoIGJ6IFJlYWRlciDmiZPlvIAnIDogdWkubWV0YSxcbiAgICAgIHRhZzogZXB1YiA/ICdFUFVCJyA6IHVpLnRhZyxcbiAgICAgIGRlc2M6IHYsXG4gICAgICBwYXRoOiB2LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGFkZENhbmRpZGF0ZShjOiBBZGRDYW5kaWRhdGUsIHJvdzogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBsZXQgb2sgPSBmYWxzZTtcbiAgICBpZiAoYy5raW5kID09PSAnY29tbWFuZCcgJiYgYy5jb21tYW5kKSB7XG4gICAgICBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oe1xuICAgICAgICBuYW1lOiBjLm5hbWUsXG4gICAgICAgIGtpbmQ6ICdjb21tYW5kJyxcbiAgICAgICAgcGF0aDogYy5jb21tYW5kLFxuICAgICAgICBpY29uOiBjLmljb24sXG4gICAgICAgIGNvbG9yOiBjLmNvbG9yLFxuICAgICAgICBkZXNjOiBjLmRlc2MsXG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKGMua2luZCA9PT0gJ2xpbmsnICYmIGMudXJsKSB7XG4gICAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKGMudXJsKSkge1xuICAgICAgICBuZXcgTm90aWNlKCfpk77mjqXlj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIG9rID0gdGhpcy5wbHVnaW4uYWRkRW50cnlGcm9tRm9ybSh7IG5hbWU6IGMubmFtZSwga2luZDogJ2xpbmsnLCB1cmw6IGMudXJsLCBpY29uOiBjLmljb24sIGNvbG9yOiBjLmNvbG9yLCBkZXNjOiBjLmRlc2MgfSk7XG4gICAgfSBlbHNlIGlmIChjLnBhdGgpIHtcbiAgICAgIG9rID0gdGhpcy5wbHVnaW4uYWRkRW50cnlGcm9tRm9ybSh7XG4gICAgICAgIG5hbWU6IGMubmFtZSxcbiAgICAgICAga2luZDogYy5raW5kLFxuICAgICAgICBwYXRoOiBjLnBhdGgsXG4gICAgICAgIGljb246IGMuaWNvbixcbiAgICAgICAgY29sb3I6IGMuY29sb3IsXG4gICAgICAgIGRlc2M6IGMuZGVzYyxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgdGhpcy5sYXN0QWRkZWQgPSBjLmtleTtcbiAgICByb3cuY2xhc3NMaXN0LmFkZCgnYnpobS1pcy1hZGRlZCcpO1xuICAgIHRoaXMucGx1Z2luLnJlbmRlckFsbCgpO1xuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmICh0aGlzLm1vZGUgIT09ICdhZGQnIHx8ICF0aGlzLmxheWVyKSByZXR1cm47XG4gICAgICB0aGlzLnJlZnJlc2hBZGRSZXN1bHRzKCk7XG4gICAgfSwgMTgwKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmcmVzaEFkZFJlc3VsdHMoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XG4gICAgY29uc3QgYm94ID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tYWRkLXJlc3VsdHMnKTtcbiAgICBpZiAoYm94KSB7XG4gICAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSBib3guc2Nyb2xsVG9wO1xuICAgICAgYm94LmlubmVySFRNTCA9IHRoaXMuYWRkUmVzdWx0c0hUTUwoKTtcbiAgICAgIGJveC5zY3JvbGxUb3AgPSB0aGlzLmFkZFJlc3VsdHNTY3JvbGw7XG4gICAgfVxuICAgIGNvbnN0IGNvdW50ID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtYWRkZWQtY291bnRdJyk7XG4gICAgaWYgKGNvdW50KSBjb3VudC50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnBsdWdpbi5lbnRyaWVzRm9yKHRoaXMuY29weUlkKS5sZW5ndGgpO1xuICAgIGNvbnN0IGNoaXBzID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tYWRkLWNoaXBzJyk7XG4gICAgaWYgKGNoaXBzKSBjaGlwcy5pbm5lckhUTUwgPSB0aGlzLmFkZENoaXBzSFRNTCgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDorr7nva4gLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgc2V0dGluZ3NIVE1MKCk6IHN0cmluZyB7XG4gICAgY29uc3QgdGFicyA9IFtcbiAgICAgIHsgaWQ6ICdnZW5lcmFsJywgbjogJ+W4uOinhCcsIGk6ICdmbG9hdCcgfSxcbiAgICAgIHsgaWQ6ICdlbnRyaWVzJywgbjogJ+WFpeWPoycsIGk6ICdncmlwJywgYzogU3RyaW5nKHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aCkgfSxcbiAgICAgIHsgaWQ6ICd0aW1lbGluZScsIG46ICfml7bpl7Tnur8nLCBpOiAnZ3JhcGgnLCBjOiAnTDInIH0sXG4gICAgXTtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1jYXJkIGJ6aG0tbWRsLWNhcmQtLXNldFwiIHJvbGU9XCJkaWFsb2dcIiBhcmlhLW1vZGFsPVwidHJ1ZVwiIGFyaWEtbGFiZWw9XCLorr7nva5cIj5cbiAgICAgICR7dGhpcy5tb2RhbEhlYWQoJ2J6IGhvbWUgwrcgU0VUVElOR1MnLCAn6K6+572uJywgJ+mdouadv+aAjuS5iOWHuueOsOOAgeWFpeWPo+aAjuS5iOaOkuOAgeaXtumXtOe6v+iusOWkmuS5heOAguaJgOacieW8gOWFs+mDveWcqOi/memHjO+8jOS4jei3syBPYnNpZGlhbiDljp/nlJ/orr7nva7jgIInKX1cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1zaGVsbFwiPlxuICAgICAgICA8bmF2IGNsYXNzPVwiYnpobS1zZXQtbmF2XCIgYXJpYS1sYWJlbD1cIuiuvue9ruWIhue7hFwiPlxuICAgICAgICAgICR7dGFicy5tYXAoKHQpID0+IGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tc2V0LXRhYiR7dGhpcy5zZXRUYWIgPT09IHQuaWQgPyAnIGJ6aG0taXMtb24nIDogJyd9XCIgZGF0YS1zZXQtdGFiPVwiJHt0LmlkfVwiPiR7aWNvbkh0bWwodC5pLCAxNCl9PHNwYW4+JHt0Lm59PC9zcGFuPiR7dC5jID8gYDxzcGFuIGNsYXNzPVwiYnpobS1zZXQtY291bnRcIj4ke3QuY308L3NwYW4+YCA6ICcnfTwvYnV0dG9uPmApLmpvaW4oJycpfVxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1uYXYtZm9vdFwiPmJ6IGhvbWUgwrcgJHtlc2NhcGVIdG1sKHRoaXMucGx1Z2luLm1hbmlmZXN0LnZlcnNpb24pfTwvZGl2PlxuICAgICAgICA8L25hdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmVcIj4ke3RoaXMuc2V0dGluZ3NQYW5lSFRNTCgpfTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtZm9vdFwiPjxzcGFuPuiuvue9ruWPquS/neWtmOWcqOacrOacuiDCtyDkuI3lhpnlupM8L3NwYW4+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tcHJpbWFyeVwiIGRhdGEtbWRsLWNsb3NlPuWujOaIkDwvYnV0dG9uPjwvZGl2PlxuICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIHNldHRpbmdzUGFuZUhUTUwoKTogc3RyaW5nIHtcbiAgICBpZiAodGhpcy5zZXRUYWIgPT09ICdlbnRyaWVzJykgcmV0dXJuIHRoaXMuZW50cmllc1BhbmVIVE1MKCk7XG4gICAgaWYgKHRoaXMuc2V0VGFiID09PSAndGltZWxpbmUnKSByZXR1cm4gdGhpcy50aW1lbGluZVBhbmVIVE1MKCk7XG4gICAgcmV0dXJuIHRoaXMuZ2VuZXJhbFBhbmVIVE1MKCk7XG4gIH1cblxuICBwcml2YXRlIGdlbmVyYWxQYW5lSFRNTCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IHBjdCA9IHRoaXMuY3VycmVudFNwbGl0UGN0KCk7XG4gICAgY29uc3QgZm9ybSA9IHRoaXMucGx1Z2luLmRlZmF1bHRGb3JtO1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmUtaGVhZFwiPjxoND7luLjop4Q8L2g0PjxwPumdouadv+aAjuS5iOWHuueOsOOAgem7mOiupOWBnOWcqOWTquWEv+OAgjwvcD48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7miZPlvIDml7Y8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6buY6K6k5b2i5oCBJywgJ+aJk+W8gOaXtuWFiOWBnOWcqOmAieS4reeahOW9ouaAge+8m+WFtuS9meW9ouaAgeWcqOWPs+S4iuinkuWIh+aNoicsIHRoaXMuc2VnbWVudEhUTUwoJ2Zvcm0nLCBbXG4gICAgICAgICAgeyB2OiAnZmxvYXQnLCBuOiAn5rWu56qXJyB9LFxuICAgICAgICAgIHsgdjogJ2JvdHRvbScsIG46ICflupXmoI8nIH0sXG4gICAgICAgICAgeyB2OiAnbGFzdCcsIG46ICfkuIrmrKEnIH0sXG4gICAgICAgIF0sIGZvcm0pKX1cbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+e8qeeVpeW9ouaAgScsICfmgqzlgZznn63mmoLlsZXlvIDvvIznp7vlvIDoh6rliqjmlLbotbcnLCB0aGlzLnN3aXRjaEhUTUwoJ2hvdmVyLWV4cGFuZCcsIHRoaXMucGx1Z2luLmhvdmVyRXhwYW5kKSl9XG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmgaLlpI3kuIrmrKHkvY3nva4nLCAn6YeN5ZCv5ZCO5Zue5Yiw5LiK5qyh55qE6JC954K55LiO5bC65a+4JywgdGhpcy5zd2l0Y2hIVE1MKCdyZXN0b3JlLWZsb2F0JywgdGhpcy5wbHVnaW4ucmVzdG9yZUZsb2F0KSl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7mta7nqpc8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6buY6K6k5bC65a+4JywgJ+WuvSDDlyDpq5gnLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC12YWx1ZVwiPjg0MCDDlyA2MDA8L3NwYW4+Jyl9XG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkuKTmoI/mr5TkvosnLCBg5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVgLCBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1saW5rXCIgZGF0YS1zcGxpdC1yZXNldD7lpI3kvY0gNDYlPC9idXR0b24+YCl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7ohJrmnKw8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5omn6KGM6ISa5pys5YmN56Gu6K6kJywgJ+WFs+aOieWQju+8jOeCueWHu+iEmuacrOWFpeWPo+S8muebtOaOpeaJp+ihjO+8jOS4jeWGjeW8ueehruiupOeql+OAguWPquW7uuiuruWcqOiHquW3seWujOWFqOS/oeS7u+eahOW6k+mHjOWFs+OAgicsIHRoaXMuc3dpdGNoSFRNTCgnc2NyaXB0LWNvbmZpcm0nLCB0aGlzLnBsdWdpbi5nZXREYXRhKCkuY29uZmlybVNjcmlwdHMgIT09IGZhbHNlKSl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxwIGNsYXNzPVwiYnpobS1zZXQtbm90ZVwiPuaLluWKqOa1rueql+S4remXtOeahOWIhuWJsue6v+S5n+iDveaUueavlOS+i++8m+WPjOWHu+WkjeS9jeOAguiuvue9ruWPquS/neWtmOWcqOacrOacuuOAgjwvcD5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnRyaWVzUGFuZUhUTUwoKTogc3RyaW5nIHtcbiAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICBjb25zdCByb3dzID0gYWxsLm1hcCgoZSkgPT4ge1xuICAgICAgY29uc3QgaGlkZGVuID0gdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGUuaWQpO1xuICAgICAgY29uc3Qgc3ViID0gZS5kZXNjIHx8IHRhcmdldE9mKGUpPy5wYXRoIHx8IHRhcmdldE9mKGUpPy5jb21tYW5kIHx8IGUuaWQ7XG4gICAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1lbnRyeVwiIGRhdGEtZW50cnktaWQ9XCIke2VzY2FwZUh0bWwoZS5pZCl9XCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1zZXQtZ3JpcFwiIHRpdGxlPVwi5ouW5Yqo5o6S5bqPXCI+JHtpY29uSHRtbCgnZ3JpcCcsIDEyKX08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1zZXQtaWNcIiBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlSHRtbChlLmNvbG9yIHx8ICcjNkU1NkNGJyl9O2JhY2tncm91bmQ6Y29sb3ItbWl4KGluIHNyZ2IsICR7ZXNjYXBlSHRtbChlLmNvbG9yIHx8ICcjNkU1NkNGJyl9IDExJSwgdHJhbnNwYXJlbnQpXCI+JHtlbnRyeUdseXBoSHRtbChlLCAxMyl9PC9zcGFuPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtbWFpblwiPjxiPiR7ZXNjYXBlSHRtbChlLm5hbWUpfTwvYj48c3Bhbj4ke2VzY2FwZUh0bWwoc3ViKX08L3NwYW4+PC9kaXY+XG4gICAgICAgICR7dGhpcy5zd2l0Y2hIVE1MKGBlbnRyeToke2UuaWR9YCwgIWhpZGRlbil9XG4gICAgICA8L2Rpdj5gO1xuICAgIH0pLmpvaW4oJycpO1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmUtaGVhZFwiPjxoND7lhaXlj6M8L2g0PjxwPuaLluWKqOaOkuW6j++8m+WFs+aOieeahOWFpeWPo+S4jeWIoOaVsOaNruOAgjwvcD48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1lbnRyaWVzXCI+JHtyb3dzIHx8ICc8cCBjbGFzcz1cImJ6aG0tc2V0LW5vdGVcIj7ov5jmsqHmnInlhaXlj6PjgII8L3A+J308L2Rpdj5cbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1zZXQtYWRkYnRuXCIgZGF0YS1hZGQtb3Blbj4ke2ljb25IdG1sKCdwbHVzJywgMTMpfea3u+WKoOWFpeWPozwvYnV0dG9uPlxuICAgICAgPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+5YWl5Y+j5Y+q5a2Y5oyH6ZKI77yM5LiN5pCs5YaF5a6577yb5YWz5o6J5ZCO5pWw5o2u5LuN5Zyo5Y6f5aSE44CCPC9wPmA7XG4gIH1cblxuICBwcml2YXRlIHRpbWVsaW5lUGFuZUhUTUwoKTogc3RyaW5nIHtcbiAgICBjb25zdCBkYXlzID0gdGhpcy5wbHVnaW4udGltZWxpbmVEYXlzO1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmUtaGVhZFwiPjxoND7ml7bpl7Tnur88L2g0PjxwPuWPquiusOWKqOS9nO+8jOS4jeaQrOato+aWh+OAgjwvcD48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7orrDlvZU8L2g1PlxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6K6w5b2V5oiR55qE5pON5L2cJywgJ+ivu+S5puOAgeWkjeS5oOOAgeiusOi0pui/meS6m+WKqOS9nOS8muWHuueOsOWcqOS7iuWkqeeahOaXtumXtOe6vycsIHRoaXMuc3dpdGNoSFRNTCgncmVjb3JkLXRpbWVsaW5lJywgdGhpcy5wbHVnaW4ucmVjb3JkVGltZWxpbmUpKX1cbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+S/neeVmeiMg+WbtCcsICfotoXov4fov5nkuKrml7bpl7TnmoTorrDlvZXoh6rliqjmlLbotbcnLCB0aGlzLnNlZ21lbnRIVE1MKCdkYXlzJywgW1xuICAgICAgICAgIHsgdjogJzcnLCBuOiAnNyDlpKknIH0sXG4gICAgICAgICAgeyB2OiAnMzAnLCBuOiAnMzAg5aSpJyB9LFxuICAgICAgICAgIHsgdjogJzkwJywgbjogJzkwIOWkqScgfSxcbiAgICAgICAgXSwgU3RyaW5nKGRheXMpKSl9XG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmlbDmja7mupAnLCAn5pys5py66KGM5Li65rWBIMK3IHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb24nLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC1waWxsXCI+5Y+q6K+7PC9zcGFuPicpfVxuICAgICAgPC9kaXY+XG4gICAgICA8cCBjbGFzcz1cImJ6aG0tc2V0LW5vdGVcIj7kvJjlhYjor7sgYnog55qE5bCP5qmY6KGM5Li65rWB77yIc21hcnRjYXQtYmVoYXZpb3IuanNvbu+8ie+8jOe8uuWkseaIluaNn+Wdj+aXtuWbnumAgOacrOacuuOAjOaJk+W8gOiusOW9leOAje+8m+S4jeaKk+ato+aWh+OAgeS4jeaKk+WNoeeJh+WGheWuue+8jOS5n+S4jeihpeWBh+aVsOaNruOAgjwvcD5cbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1hY3Rpb25zXCI+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG5cIiBkYXRhLXRpbWVsaW5lLWV4cG9ydD4ke2ljb25IdG1sKCdkb3dubG9hZCcsIDEyKX3lr7zlh7ogSlNPTjwvYnV0dG9uPlxuICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLWJ0biBiemhtLW1kbC1idG4tLWRhbmdlclwiIGRhdGEtdGltZWxpbmUtY2xlYXI+JHtpY29uSHRtbCgndHJhc2gnLCAxMil95riF56m66K6w5b2VPC9idXR0b24+PC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgbW9kYWxIZWFkKGtpY2tlcjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBzdWI6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtaGVhZFwiPlxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWtpY2tlclwiPiR7YnJhbmRIdG1sKDEyKX08c3Bhbj4ke2VzY2FwZUh0bWwoa2lja2VyKX08L3NwYW4+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtdGl0bGVcIj48aDM+JHtlc2NhcGVIdG1sKHRpdGxlKX08L2gzPlxuICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLXhcIiBkYXRhLW1kbC1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCI+JHtpY29uSHRtbCgneCcsIDE2KX08L2J1dHRvbj48L2Rpdj5cbiAgICAgIDxwIGNsYXNzPVwiYnpobS1tZGwtc3ViXCI+JHtlc2NhcGVIdG1sKHN1Yil9PC9wPlxuICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIHNldFJvd0hUTUwodGl0bGU6IHN0cmluZywgc3ViOiBzdHJpbmcsIGNvbnRyb2w6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcm93XCI+PGRpdiBjbGFzcz1cImJ6aG0tc2V0LWxcIj48Yj4ke2VzY2FwZUh0bWwodGl0bGUpfTwvYj48c3Bhbj4ke2VzY2FwZUh0bWwoc3ViKX08L3NwYW4+PC9kaXY+JHtjb250cm9sfTwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIHNlZ21lbnRIVE1MKFxuICAgIGtleTogc3RyaW5nLFxuICAgIG9wdGlvbnM6IEFycmF5PHsgdjogc3RyaW5nOyBuOiBzdHJpbmcgfT4sXG4gICAgdmFsdWU6IHN0cmluZyxcbiAgKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1zZWdcIj4ke29wdGlvbnMubWFwKChvKSA9PiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgZGF0YS1zZXQtc2VnPVwiJHtlc2NhcGVIdG1sKGtleSl9XCIgZGF0YS12YWx1ZT1cIiR7ZXNjYXBlSHRtbChvLnYpfVwiJHtvLnYgPT09IHZhbHVlID8gJyBjbGFzcz1cImJ6aG0taXMtb25cIicgOiAnJ30+JHtlc2NhcGVIdG1sKG8ubil9PC9idXR0b24+YCkuam9pbignJyl9PC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgc3dpdGNoSFRNTChrZXk6IHN0cmluZywgb246IGJvb2xlYW4pOiBzdHJpbmcge1xuICAgIHJldHVybiBgPGxhYmVsIGNsYXNzPVwiYnpobS1zZXQtc3dpdGNoXCI+PGlucHV0IHR5cGU9XCJjaGVja2JveFwiIGRhdGEtc2V0LXRvZ2dsZT1cIiR7ZXNjYXBlSHRtbChrZXkpfVwiJHtvbiA/ICcgY2hlY2tlZCcgOiAnJ30+PGk+PC9pPjwvbGFiZWw+YDtcbiAgfVxuXG4gIHByaXZhdGUgY3VycmVudFNwbGl0UGN0KCk6IG51bWJlciB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJhdyA9IHBhcnNlRmxvYXQobG9jYWxTdG9yYWdlLmdldEl0ZW0oU1BMSVRfS0VZKSB8fCAnJyk7XG4gICAgICBpZiAocmF3ID49IDAuMiAmJiByYXcgPD0gMC44KSByZXR1cm4gTWF0aC5yb3VuZChyYXcgKiAxMDApO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5Y+W5LiN5Yiw5bCx5oyJ6buY6K6kICovXG4gICAgfVxuICAgIHJldHVybiA0NjtcbiAgfVxuXG4gIHByaXZhdGUgZXhwb3J0VGltZWxpbmUoKTogdm9pZCB7XG4gICAgY29uc3QgaXRlbXMgPSB0aGlzLnBsdWdpbi50aW1lbGluZVJlY29yZHMoKTtcbiAgICBjb25zdCBhY3Rpb25zID0gaXRlbXMubWFwKChpdCkgPT4gKHtcbiAgICAgIG5hbWU6IGl0Lm5hbWUsXG4gICAgICB0aXRsZTogaXQudGl0bGUsXG4gICAgICBzdWI6IGl0LnN1YixcbiAgICAgIGF0OiBpdC5hdCB8fCAwLFxuICAgICAgdGltZTogaXQuYXQgPyBuZXcgRGF0ZShpdC5hdCkudG9JU09TdHJpbmcoKSA6IGAke2l0LmRheSB8fCAnJ30gJHtpdC50aW1lfWAudHJpbSgpLFxuICAgIH0pKTtcbiAgICBjb25zdCBwYXlsb2FkID0ge1xuICAgICAgYXBwOiAnYnogaG9tZScsXG4gICAgICB2ZXJzaW9uOiB0aGlzLnBsdWdpbi5tYW5pZmVzdC52ZXJzaW9uLFxuICAgICAgZXhwb3J0ZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxuICAgICAgcmFuZ2VEYXlzOiB0aGlzLnBsdWdpbi50aW1lbGluZURheXMsXG4gICAgICBhY3Rpb25zLFxuICAgIH07XG4gICAgY29uc3QgYmxvYiA9IG5ldyBCbG9iKFtKU09OLnN0cmluZ2lmeShwYXlsb2FkLCBudWxsLCAyKV0sIHsgdHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nIH0pO1xuICAgIGNvbnN0IHVybCA9IFVSTC5jcmVhdGVPYmplY3RVUkwoYmxvYik7XG4gICAgY29uc3QgYSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcbiAgICBhLmhyZWYgPSB1cmw7XG4gICAgYS5kb3dubG9hZCA9IGBiei1ob21lLXRpbWVsaW5lLSR7bmV3IERhdGUoKS50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKX0uanNvbmA7XG4gICAgYS5jbGljaygpO1xuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IFVSTC5yZXZva2VPYmplY3RVUkwodXJsKSwgMTUwMCk7XG4gICAgbmV3IE5vdGljZShg5bey5a+85Ye6ICR7YWN0aW9ucy5sZW5ndGh9IOadoeaXtumXtOe6v+iusOW9lWApO1xuICB9XG5cbiAgcHJpdmF0ZSBjb25maXJtQ2xlYXJUaW1lbGluZSgpOiB2b2lkIHtcbiAgICBuZXcgQ29uZmlybU1vZGFsKHRoaXMuYXBwLCB7XG4gICAgICB0aXRsZTogJ+a4heepuuaXtumXtOe6vycsXG4gICAgICBib2R5OiAn5Lya5riF5o6J5pys5py65omT5byA6K6w5b2V77yM5bm25oqK5q2k5Yi75LmL5YmN55qEIGJ6IOihjOS4uua1geS7juacrOmdouadv+makOiXj++8m+WFpeWPo+OAgeihjOS4uua1geWOn+aWh+S7tumDveS4jeWPl+W9seWTjeOAgicsXG4gICAgICBjdGE6ICfmuIXnqbrorrDlvZUnLFxuICAgICAgZGFuZ2VyOiB0cnVlLFxuICAgICAgb25Db25maXJtOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGx1Z2luLmNsZWFyVGltZWxpbmUoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcbiAgICAgIH0sXG4gICAgfSkub3BlbigpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDkuovku7YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgaGFuZGxlQ2xpY2soZTogTW91c2VFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtbWRsLWNsb3NlXScpKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHRhYiA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXRhYl0nKTtcbiAgICBpZiAodGFiKSB7XG4gICAgICB0aGlzLnNldFRhYiA9IHRhYi5kYXRhc2V0LnNldFRhYiB8fCAnZ2VuZXJhbCc7XG4gICAgICB0aGlzLnNldHRpbmdzU2Nyb2xsID0gMDtcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3MoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qga2luZCA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtpbmRdJyk7XG4gICAgaWYgKGtpbmQpIHtcbiAgICAgIHRoaXMuYWRkS2luZCA9IChraW5kLmRhdGFzZXQuYWRkS2luZCB8fCAnYWxsJykgYXMgU291cmNlSWQ7XG4gICAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xuICAgICAgdGhpcy5yZW5kZXJBZGQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgYWRkID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1hZGQtYWN0aW9uXScpO1xuICAgIGlmIChhZGQpIHtcbiAgICAgIGNvbnN0IHJvdyA9IGFkZC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtleV0nKTtcbiAgICAgIGNvbnN0IGtleSA9IHJvdz8uZGF0YXNldC5hZGRLZXkgfHwgJyc7XG4gICAgICBjb25zdCBjYW5kaWRhdGUgPSBrZXkgPT09ICdjdXN0b20nXG4gICAgICAgID8gdGhpcy5jdXN0b21Gcm9tUXVlcnkodGhpcy5hZGRRdWVyeSlcbiAgICAgICAgOiB0aGlzLmNhbmRpZGF0ZXMoKS5maW5kKChjKSA9PiBjLmtleSA9PT0ga2V5KTtcbiAgICAgIGlmIChyb3cgJiYgY2FuZGlkYXRlKSB0aGlzLmFkZENhbmRpZGF0ZShjYW5kaWRhdGUsIHJvdyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG1hbmFnZSA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtb3Blbi1zZXR0aW5nc10nKTtcbiAgICBpZiAobWFuYWdlKSB7XG4gICAgICB0aGlzLm9wZW5TZXR0aW5ncyhtYW5hZ2UuZGF0YXNldC5vcGVuU2V0dGluZ3MgfHwgJ2VudHJpZXMnLCAnYWRkJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtYWRkLW9wZW5dJykpIHtcbiAgICAgIHRoaXMub3BlbkFkZCgnc2V0dGluZ3MnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1zcGxpdC1yZXNldF0nKSkge1xuICAgICAgdGhpcy5wbHVnaW4ucmVzZXRTcGxpdCh0aGlzLmNvcHlJZCk7XG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtdGltZWxpbmUtZXhwb3J0XScpKSB7XG4gICAgICB0aGlzLmV4cG9ydFRpbWVsaW5lKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtdGltZWxpbmUtY2xlYXJdJykpIHtcbiAgICAgIHRoaXMuY29uZmlybUNsZWFyVGltZWxpbmUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VnID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtc2VnXScpO1xuICAgIGlmIChzZWcpIHtcbiAgICAgIGNvbnN0IGtleSA9IHNlZy5kYXRhc2V0LnNldFNlZyB8fCAnJztcbiAgICAgIGNvbnN0IHZhbHVlID0gc2VnLmRhdGFzZXQudmFsdWUgfHwgJyc7XG4gICAgICBpZiAoa2V5ID09PSAnZm9ybScgJiYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJyB8fCB2YWx1ZSA9PT0gJ2xhc3QnKSkge1xuICAgICAgICB0aGlzLnBsdWdpbi5zZXREZWZhdWx0Rm9ybSh2YWx1ZSk7XG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ2RheXMnICYmICh2YWx1ZSA9PT0gJzcnIHx8IHZhbHVlID09PSAnMzAnIHx8IHZhbHVlID09PSAnOTAnKSkge1xuICAgICAgICB0aGlzLnBsdWdpbi5zZXRUaW1lbGluZURheXMoTnVtYmVyKHZhbHVlKSBhcyA3IHwgMzAgfCA5MCk7XG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVJbnB1dChlOiBFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGlucHV0ID0gZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICBpZiAoIWlucHV0Lm1hdGNoZXMoJ1tkYXRhLWFkZC1zZWFyY2hdJykpIHJldHVybjtcbiAgICB0aGlzLmFkZFF1ZXJ5ID0gaW5wdXQudmFsdWU7XG4gICAgdGhpcy5yZWZyZXNoQWRkUmVzdWx0cygpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVDaGFuZ2UoZTogRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgY29uc3Qga2V5ID0gaW5wdXQuZGF0YXNldC5zZXRUb2dnbGU7XG4gICAgaWYgKCFrZXkpIHJldHVybjtcbiAgICBpZiAoa2V5ID09PSAnc2NyaXB0LWNvbmZpcm0nKSB7XG4gICAgICB0aGlzLnBsdWdpbi5zZXRDb25maXJtU2NyaXB0cyhpbnB1dC5jaGVja2VkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGtleSA9PT0gJ2hvdmVyLWV4cGFuZCcpIHtcbiAgICAgIHRoaXMucGx1Z2luLnNldEhvdmVyRXhwYW5kKGlucHV0LmNoZWNrZWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoa2V5ID09PSAncmVzdG9yZS1mbG9hdCcpIHtcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlc3RvcmVGbG9hdChpbnB1dC5jaGVja2VkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGtleSA9PT0gJ3JlY29yZC10aW1lbGluZScpIHtcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlY29yZFRpbWVsaW5lKGlucHV0LmNoZWNrZWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoa2V5LnN0YXJ0c1dpdGgoJ2VudHJ5OicpKSB7XG4gICAgICBjb25zdCBpZCA9IGtleS5zbGljZSgnZW50cnk6Jy5sZW5ndGgpO1xuICAgICAgdGhpcy5wbHVnaW4uc2V0Q29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBpZCwgIWlucHV0LmNoZWNrZWQpO1xuICAgICAgdGhpcy5wbHVnaW4ucmVuZGVyQWxsKCk7XG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5rZXkgIT09ICdFc2NhcGUnKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgdGhpcy5jbG9zZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJBZGQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxheWVyIHx8IHRoaXMubW9kZSAhPT0gJ2FkZCcpIHJldHVybjtcbiAgICB0aGlzLm1vdW50KHRoaXMuYWRkSFRNTCgpKTtcbiAgICB0aGlzLmZvY3VzQWRkU2VhcmNoKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclNldHRpbmdzKHByZXNlcnZlU2Nyb2xsID0gZmFsc2UpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubGF5ZXIgfHwgdGhpcy5tb2RlICE9PSAnc2V0dGluZ3MnKSByZXR1cm47XG4gICAgY29uc3QgcGFuZSA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XG4gICAgY29uc3QgdG9wID0gcHJlc2VydmVTY3JvbGwgPyAocGFuZT8uc2Nyb2xsVG9wID8/IHRoaXMuc2V0dGluZ3NTY3JvbGwpIDogMDtcbiAgICB0aGlzLm1vdW50KHRoaXMuc2V0dGluZ3NIVE1MKCkpO1xuICAgIGNvbnN0IG5leHQgPSB0aGlzLmxheWVyPy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tc2V0LXBhbmUnKTtcbiAgICBpZiAobmV4dCkgbmV4dC5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cblxuICAvKiog57uZ6Z2i5p2/L+iuvue9rumhteWkjeeUqO+8muaKiuiuvue9ruWxgua7muWKqOS9jee9rueVmeS9jyAqL1xuICBwcml2YXRlIGNhcHR1cmVTZXR0aW5nc1Njcm9sbCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYW5lID0gdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XG4gICAgaWYgKHBhbmUpIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSBwYW5lLnNjcm9sbFRvcDtcbiAgfVxufVxuIiwgIi8qKlxuICog5YaF572u5YWl5Y+j77ya5LiJ5Liq5bey5LiK5p6255qE6YWN5aWX5o+S5Lu277yIYnogcmVhZGVyIC8gYnogcmV2aWV3IC8gYnogYmlsbO+8ieOAglxuICpcbiAqIEhvbWUg5LiN5riy5p+T5a6D5Lus55qE5Lu75L2V5YaF5a6577yM5Y+q5YGa5Lik5Lu25LqL77yaXG4gKiAgMS4g6K+75pys5py654q25oCB77yI6KOF5rKh6KOF44CB5ZCv55So5rKh5ZCv55So77yJ4oaSIOWFpeWPo+ihjOeahOeBsOWMluS4juihjOWwvueBsOWtl++8m1xuICogIDIuIOayoeijheaXtuS4gOmUruijhSDigJTigJQg5LiOIGJ6IOW8leWvvOmhteWQjOS4gOadoemTvui3r++8mkdpdEh1YiDkuLvpgJrpgZPvvIjlhY0gdGFnIOWIq+WQje+8iVxuICogICAgIOKGkiDnoIHkupHlpIfnlKjvvIzlhpkgbWFpbi5qcyAvIHN0eWxlcy5jc3MgLyBtYW5pZmVzdC5qc29u77yM5pyA5ZCO6L2v5Yqg6L295ZCv55So44CCXG4gKlxuICog5a6J6KOF6ZO+6Lev5LuOIGJ6IOeahCBjb3JlL3JlYWRlci1pbnN0YWxsIOeyvueugOiAjOadpe+8jOWPquS/neeVmSBIb21lIOeUqOW+l+WIsOeahOmCo+mDqOWIhuOAglxuICog5LiJ5Liq5o+S5Lu255qE5beu5byC5YWo5ZyoIENPTVBBTklPTlMg55qE5LiJ6KGM5pWw5o2u6YeM77yM5Yqg56ys5Zub5Liq5o+S5Lu25Y+q5Yqg5LiA6KGM44CCXG4gKi9cbmltcG9ydCB7IHJlcXVlc3RVcmwgfSBmcm9tICdvYnNpZGlhbic7XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOaPkuS7tuaPj+i/sCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvblNwZWMge1xuICAvKiogT2JzaWRpYW4g5o+S5Lu2IGlk77yIPSDnpL7ljLrnm67lvZXplK4gPSDlhbYgbWFuaWZlc3QuaWTvvIkgKi9cbiAgaWQ6IHN0cmluZztcbiAgLyoqIOWxleekuuWQje+8iOWuieijheeql+WJr+mimOeUqO+8iSAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiDpppbpobXlhaXlj6PlkI0gKi9cbiAgZW50cnlOYW1lOiBzdHJpbmc7XG4gIC8qKiDlhaXlj6Plia/popjvvIjlt7Llronoo4Xml7booYzlsL7nmoTngbDlrZfvvIkgKi9cbiAgZGVzYzogc3RyaW5nO1xuICAvKiogbHVjaWRlIOWbvuagh+WQjSAqL1xuICBpY29uOiBzdHJpbmc7XG4gIC8qKiDlr7nmlrnmj5Lku7bnmoTkuLvpnaLmnb/lkb3ku6QgKi9cbiAgY29tbWFuZDogc3RyaW5nO1xuICAvKiog5rqQ56CB5LuT5bqT77yI5LiOIGJ6IOeahCBSRVBPX1NMVUcg5LiN5piv5ZCM5LiA5Liq77yJICovXG4gIHJlcG9TbHVnOiBzdHJpbmc7XG4gIC8qKiDnoIHkupHplZzlg4/vvIjlpIfnlKjpgJrpgZPvvIkgKi9cbiAgZ2l0ZWVTbHVnOiBzdHJpbmc7XG59XG5cbi8qKiDpobrluo/mnInlkKvkuYnvvJpyZWFkZXIg4oaSIHJldmlldyDmnInnnJ/lrp7kvp3otZbvvIjlpI3kuaDnmoTljaHmnaXoh6rpmIXor7vnmoTliJLnur/vvInvvIxiaWxsIOeLrOeri+aOkuacgOWQjiAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTlM6IHJlYWRvbmx5IENvbXBhbmlvblNwZWNbXSA9IFtcbiAge1xuICAgIGlkOiAnYnotcmVhZGVyJyxcbiAgICBuYW1lOiAnYnogcmVhZGVyJyxcbiAgICBlbnRyeU5hbWU6ICfor7vkuaYnLFxuICAgIGRlc2M6ICdFUFVCIC8gUERGIMK3IOWIkue6vyDCtyDlkKzkuaYnLFxuICAgIGljb246ICdib29rLW9wZW4tdGV4dCcsXG4gICAgY29tbWFuZDogJ2J6LXJlYWRlcjpvcGVuJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LXJlYWRlcicsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1yZWFkZXInLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiei1yZXZpZXcnLFxuICAgIG5hbWU6ICdieiByZXZpZXcnLFxuICAgIGVudHJ5TmFtZTogJ+WkjeS5oCcsXG4gICAgZGVzYzogJ+WIsOacn+WNoeeJh+mYn+WIlycsXG4gICAgaWNvbjogJ3JlcGVhdC0yJyxcbiAgICBjb21tYW5kOiAnYnotcmV2aWV3OnJldmlldy1vcGVuJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LXJldmlldycsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1yZXZpZXcnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiei1iaWxsJyxcbiAgICBuYW1lOiAnYnogYmlsbCcsXG4gICAgZW50cnlOYW1lOiAn6K6w6LSm5pysJyxcbiAgICBkZXNjOiAn5pS25pSvIMK3IOWIhuexuyDCtyDliIbmnpAnLFxuICAgIGljb246ICd3YWxsZXQnLFxuICAgIGNvbW1hbmQ6ICdiei1iaWxsOm9wZW4taG9tZScsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1iaWxsJyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LWJpbGwnLFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvbk9mKGlkOiBzdHJpbmcpOiBDb21wYW5pb25TcGVjIHwgbnVsbCB7XG4gIHJldHVybiBDT01QQU5JT05TLmZpbmQoKHNwZWMpID0+IHNwZWMuaWQgPT09IGlkKSA/PyBudWxsO1xufVxuXG4vKiog5LiJ5Liq5YaF572u5YWl5Y+j55qE5Zu+5qCH6Imy77yI5LiOIGJ6IOmmlumhtSBET01BSU5fRE9UIOWQjOWAvO+8iSAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTl9DT0xPUjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2J6LXJlYWRlcic6ICcjOGE2YTNhJyxcbiAgJ2J6LXJldmlldyc6ICcjN2M1Y2Q2JyxcbiAgJ2J6LWJpbGwnOiAnIzVmN2Y1NycsXG59O1xuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDlsI/lt6XlhbcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZnVuY3Rpb24gd2l0aFRpbWVvdXQ8VD4ocDogUHJvbWlzZTxUPiwgbXM6IG51bWJlciwgbGFiZWw6IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiByZWplY3QobmV3IEVycm9yKGDor7fmsYLotoXml7bvvIgke2xhYmVsfe+8jCR7bXN9bXPvvIlgKSksIG1zKTtcbiAgICBwLnRoZW4oXG4gICAgICAodikgPT4geyBjbGVhclRpbWVvdXQodGltZXIpOyByZXNvbHZlKHYpOyB9LFxuICAgICAgKGUpID0+IHsgY2xlYXJUaW1lb3V0KHRpbWVyKTsgcmVqZWN0KGUpOyB9LFxuICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemVWZXJzaW9uKHZlcnNpb246IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcodmVyc2lvbiB8fCAnJykudHJpbSgpLnJlcGxhY2UoL15bdlZdLywgJycpO1xufVxuXG5mdW5jdGlvbiBjb21wYXJlVmVyc2lvbnMoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICBjb25zdCBwYSA9IG5vcm1hbGl6ZVZlcnNpb24oYSkuc3BsaXQoJy4nKTtcbiAgY29uc3QgcGIgPSBub3JtYWxpemVWZXJzaW9uKGIpLnNwbGl0KCcuJyk7XG4gIGNvbnN0IG4gPSBNYXRoLm1heChwYS5sZW5ndGgsIHBiLmxlbmd0aCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgY29uc3QgeCA9IHBhcnNlSW50KHBhW2ldIHx8ICcwJywgMTApIHx8IDA7XG4gICAgY29uc3QgeSA9IHBhcnNlSW50KHBiW2ldIHx8ICcwJywgMTApIHx8IDA7XG4gICAgaWYgKHggIT09IHkpIHJldHVybiB4ID4geSA/IDEgOiAtMTtcbiAgfVxuICByZXR1cm4gMDtcbn1cblxuZnVuY3Rpb24gbWVzc2FnZU9mKGU6IHVua25vd24pOiBzdHJpbmcge1xuICBjb25zdCBtID0gZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUgfHwgJycpO1xuICByZXR1cm4gbS5sZW5ndGggPiAxNjAgPyBgJHttLnNsaWNlKDAsIDE2MCl94oCmYCA6IG07XG59XG5cbmZ1bmN0aW9uIHRyaW1TbGFzaGVzKHA6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocCB8fCAnJykucmVwbGFjZSgvXltcXFxcL10rfFtcXFxcL10rJC9nLCAnJyk7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IGFwcCDlvaLnirYgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIEFkYXB0ZXJMaWtlIHtcbiAgcmVhZD86IChwOiBzdHJpbmcpID0+IFByb21pc2U8c3RyaW5nPjtcbiAgd3JpdGU/OiAocDogc3RyaW5nLCBkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIG1rZGlyPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgcmVuYW1lPzogKGE6IHN0cmluZywgYjogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICByZW1vdmU/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBleGlzdHM/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPGJvb2xlYW4+O1xufVxuXG5pbnRlcmZhY2UgTWFuaWZlc3RSZWNvcmQge1xuICBkaXI/OiBzdHJpbmc7XG4gIHZlcnNpb24/OiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBQbHVnaW5zTGlrZSB7XG4gIG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIE1hbmlmZXN0UmVjb3JkPjtcbiAgZW5hYmxlZFBsdWdpbnM/OiBTZXQ8c3RyaW5nPiB8IHN0cmluZ1tdO1xuICBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGxvYWRNYW5pZmVzdHM/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbiAgZW5hYmxlUGx1Z2luQW5kU2F2ZT86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBlbmFibGVQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgc2F2ZUNvbmZpZz86ICgpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xufVxuXG5mdW5jdGlvbiBhZGFwdGVyT2YoYXBwOiB1bmtub3duKTogQWRhcHRlckxpa2UgfCBudWxsIHtcbiAgcmV0dXJuIChhcHAgYXMgeyB2YXVsdD86IHsgYWRhcHRlcj86IEFkYXB0ZXJMaWtlIH0gfSk/LnZhdWx0Py5hZGFwdGVyID8/IG51bGw7XG59XG5cbmZ1bmN0aW9uIHBsdWdpbnNPZihhcHA6IHVua25vd24pOiBQbHVnaW5zTGlrZSB8IG51bGwge1xuICByZXR1cm4gKGFwcCBhcyB7IHBsdWdpbnM/OiBQbHVnaW5zTGlrZSB9KT8ucGx1Z2lucyA/PyBudWxsO1xufVxuXG5mdW5jdGlvbiBjb25maWdEaXJPZihhcHA6IHVua25vd24pOiBzdHJpbmcge1xuICBjb25zdCByYXcgPSBTdHJpbmcoKGFwcCBhcyB7IHZhdWx0PzogeyBjb25maWdEaXI/OiBzdHJpbmcgfSB9KT8udmF1bHQ/LmNvbmZpZ0RpciB8fCAnLm9ic2lkaWFuJyk7XG4gIHJldHVybiB0cmltU2xhc2hlcyhyYXcpIHx8ICcub2JzaWRpYW4nO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDnirbmgIHor7vlj5YgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuLyoqIHZhdWx0IOmHjOS4gOS4qumFjeWll+aPkuS7tueahOiQveS9jeeKtuaAgSAqL1xuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25TdGF0ZSB7XG4gIGlkOiBzdHJpbmc7XG4gIC8qKiB2YXVsdCDnm7jlr7nmj5Lku7bnm67lvZXvvIhPYnNpZGlhbiDorrDlvZXnmoTnnJ/lrp7nm67lvZXkvJjlhYjvvIkgKi9cbiAgZGlyOiBzdHJpbmc7XG4gIGluc3RhbGxlZDogYm9vbGVhbjtcbiAgLyoqIOejgeebmOS4iueahOeJiOacrO+8iOivu+S4jeWIsCA9IOepuuS4su+8iSAqL1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIC8qKiDnm67lvZXlnKjjgIHkvYYgbWFuaWZlc3QuanNvbiDor7vkuI3lh7ov5LiN5piv6L+Z5Liq5o+S5Lu277yI5Y2K6KOF5oiW5Z2P5LqG77yM5bu66K6u6YeN6KOF77yJICovXG4gIGJyb2tlbjogYm9vbGVhbjtcbn1cblxuLyoqIOaPkuS7tueahOebruW9le+8iHZhdWx0IOebuOWvue+8ie+8mk9ic2lkaWFuIOa4heWNleiusOW9leeahOi3r+W+hOS8mOWFiO+8jOWFtuasoeagh+WHhuS9jee9riAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBsdWdpbkRpck9mKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIGNvbnN0IGZyb21NYW5pZmVzdHMgPSB0cmltU2xhc2hlcyhTdHJpbmcocGx1Z2luc09mKGFwcCk/Lm1hbmlmZXN0cz8uW3NwZWMuaWRdPy5kaXIgfHwgJycpKTtcbiAgaWYgKGZyb21NYW5pZmVzdHMpIHJldHVybiBmcm9tTWFuaWZlc3RzO1xuICByZXR1cm4gYCR7Y29uZmlnRGlyT2YoYXBwKX0vcGx1Z2lucy8ke3NwZWMuaWR9YDtcbn1cblxuLyoqIE9ic2lkaWFuIOaYr+WQpuWQr+eUqOS6hui/meS4quaPkuS7tu+8iOWGhemDqCBBUEnvvJvmi7/kuI3liLDmjInjgIzmsqHlkK/nlKjjgI3nrpfvvIkgKi9cbmZ1bmN0aW9uIGlzUGx1Z2luRW5hYmxlZChhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBib29sZWFuIHtcbiAgY29uc3QgcGx1Z2lucyA9IHBsdWdpbnNPZihhcHApO1xuICBpZiAoIXBsdWdpbnMpIHJldHVybiBmYWxzZTtcbiAgY29uc3QgZW5hYmxlZCA9IHBsdWdpbnMuZW5hYmxlZFBsdWdpbnM7XG4gIGlmIChlbmFibGVkICYmIHR5cGVvZiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuaGFzID09PSAnZnVuY3Rpb24nKSB7XG4gICAgcmV0dXJuIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5oYXMoc3BlYy5pZCk7XG4gIH1cbiAgaWYgKEFycmF5LmlzQXJyYXkoZW5hYmxlZCkpIHJldHVybiBlbmFibGVkLmluY2x1ZGVzKHNwZWMuaWQpO1xuICByZXR1cm4gISFwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXTtcbn1cblxuLyoqXG4gKiDor7vmnKzmnLrnirbmgIHvvIjlj6ror7vno4Hnm5ggKyDlhoXlrZjmuIXljZXvvIzkuI3ogZTnvZHvvInjgIJcbiAqIOejgeebmOaYr+WUr+S4gOecn+WAvO+8muWGheWtmOa4heWNleWPr+iDveeVmeedgOOAjOebruW9leW3suiiq+WIoOaOieOAjeeahOaXp+iusOW9leOAglxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZENvbXBhbmlvblN0YXRlKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uU3RhdGU+IHtcbiAgY29uc3QgcmVjb3JkID0gcGx1Z2luc09mKGFwcCk/Lm1hbmlmZXN0cz8uW3NwZWMuaWRdO1xuICBjb25zdCBkaXIgPSBwbHVnaW5EaXJPZihhcHAsIHNwZWMpO1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG5cbiAgbGV0IGluc3RhbGxlZCA9ICEhcmVjb3JkO1xuICBsZXQgdmVyc2lvbiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKHJlY29yZD8udmVyc2lvbiB8fCAnJykpO1xuICBsZXQgZmlsZU9rID0gZmFsc2U7XG5cbiAgaWYgKGFkYXB0ZXI/LnJlYWQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmF3ID0gYXdhaXQgYWRhcHRlci5yZWFkKGAke2Rpcn0vbWFuaWZlc3QuanNvbmApO1xuICAgICAgY29uc3QganNvbiA9IEpTT04ucGFyc2UocmF3KSBhcyB7IGlkPzogc3RyaW5nOyB2ZXJzaW9uPzogc3RyaW5nIH07XG4gICAgICBpZiAoanNvbiAmJiBqc29uLmlkID09PSBzcGVjLmlkKSB7XG4gICAgICAgIGZpbGVPayA9IHRydWU7XG4gICAgICAgIGluc3RhbGxlZCA9IHRydWU7XG4gICAgICAgIGNvbnN0IHYgPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhqc29uLnZlcnNpb24gfHwgJycpKTtcbiAgICAgICAgaWYgKHYpIHZlcnNpb24gPSB2O1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5pyq5a6J6KOFIC8g5paH5Lu25Z2P5LqG77ya55SxIGJyb2tlbiDliKTmja7lhZwgKi9cbiAgICB9XG4gIH1cblxuICAvLyBudWxsID0g5rKh5p+l5oiQ77yIYWRhcHRlciDmnKrlsLHnu6ogLyDmipvplJnvvInvvJrkuI3mi7/lroPopobnm5blhoXlrZjmuIXljZXnmoTliKTmlq1cbiAgbGV0IGRpckV4aXN0czogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuICBpZiAoIWZpbGVPayAmJiBhZGFwdGVyPy5leGlzdHMpIHtcbiAgICB0cnkge1xuICAgICAgZGlyRXhpc3RzID0gYXdhaXQgYWRhcHRlci5leGlzdHMoZGlyKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGRpckV4aXN0cyA9IG51bGw7XG4gICAgfVxuICB9XG4gIGlmIChkaXJFeGlzdHMgIT09IG51bGwpIGluc3RhbGxlZCA9IGZpbGVPayB8fCBkaXJFeGlzdHM7XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogc3BlYy5pZCxcbiAgICBkaXIsXG4gICAgaW5zdGFsbGVkLFxuICAgIHZlcnNpb24sXG4gICAgZW5hYmxlZDogaXNQbHVnaW5FbmFibGVkKGFwcCwgc3BlYyksXG4gICAgYnJva2VuOiAhZmlsZU9rICYmIGluc3RhbGxlZCAmJiAhcmVjb3JkLFxuICB9O1xufVxuXG4vKiog6KOF5aW95LiU5Y+v55So77yI5pyq6KOFIC8g5Y2K6KOF6YO95LiN566X77yJICovXG5leHBvcnQgZnVuY3Rpb24gaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlOiBDb21wYW5pb25TdGF0ZSk6IGJvb2xlYW4ge1xuICByZXR1cm4gc3RhdGUuaW5zdGFsbGVkICYmICFzdGF0ZS5icm9rZW47XG59XG5cbi8qKiDlhaXlj6PooYzlsL7nmoTngbDlrZfvvIjmnKroo4Xml7bmj5DnpLrlronoo4XvvJvlt7Loo4XmnKrlkK/nlKjml7bmj5DnpLrlkK/nlKjvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25CYWRnZShzdGF0ZTogQ29tcGFuaW9uU3RhdGUgfCBudWxsIHwgdW5kZWZpbmVkLCBzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgaWYgKCFzdGF0ZSkgcmV0dXJuIHNwZWMuZGVzYztcbiAgaWYgKCFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpKSByZXR1cm4gJ+acquWuieijhSDCtyDngrnlh7vlronoo4UnO1xuICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAn5bey5a6J6KOFIMK3IOeCueWHu+WQr+eUqCc7XG4gIHJldHVybiBzcGVjLmRlc2M7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOacgOaWsOeJiO+8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQ29tcGFuaW9uUmVsZWFzZSB7XG4gIHZlcnNpb246IHN0cmluZztcbiAgbWFuaWZlc3RUZXh0OiBzdHJpbmc7XG4gIHRhZzogc3RyaW5nO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuY29uc3QgTUFOSUZFU1RfVElNRU9VVF9NUyA9IDgwMDA7XG5jb25zdCBNQUlOX1RJTUVPVVRfTVMgPSA2MDAwMDtcbmNvbnN0IFNUWUxFU19USU1FT1VUX01TID0gMzAwMDA7XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoVGV4dCh1cmw6IHN0cmluZywgdGltZW91dE1zOiBudW1iZXIsIGxhYmVsOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICBjb25zdCB3b3JrID0gcmVxdWVzdFVybCh7IHVybCwgbWV0aG9kOiAnR0VUJywgdGhyb3c6IGZhbHNlIH0pLnRoZW4oKHIpID0+IHtcbiAgICBjb25zdCBzdGF0dXMgPSBOdW1iZXIoKHIgYXMgeyBzdGF0dXM/OiBudW1iZXIgfSk/LnN0YXR1cykgfHwgMDtcbiAgICBpZiAoc3RhdHVzIDwgMjAwIHx8IHN0YXR1cyA+PSAzMDApIHRocm93IG5ldyBFcnJvcihgSFRUUCAke3N0YXR1c31gKTtcbiAgICByZXR1cm4gU3RyaW5nKChyIGFzIHsgdGV4dD86IHN0cmluZyB9KT8udGV4dCB8fCAnJyk7XG4gIH0pO1xuICByZXR1cm4gd2l0aFRpbWVvdXQod29yaywgdGltZW91dE1zLCBsYWJlbCk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlTWFuaWZlc3QodGV4dDogc3RyaW5nLCBjaGFubmVsOiBzdHJpbmcsIHNwZWM6IENvbXBhbmlvblNwZWMpOiB7IHZlcnNpb246IHN0cmluZyB9IHtcbiAgbGV0IGpzb246IHVua25vd247XG4gIHRyeSB7XG4gICAganNvbiA9IEpTT04ucGFyc2UodGV4dCk7XG4gIH0gY2F0Y2gge1xuICAgIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDov5Tlm57nmoTkuI3mmK8gbWFuaWZlc3QuanNvbu+8iOWPr+iDveiiq+S7o+eQhuaIlumVnOWDj+aUueWGme+8iWApO1xuICB9XG4gIGNvbnN0IG9iaiA9IGpzb24gYXMgeyBpZD86IHN0cmluZzsgdmVyc2lvbj86IHN0cmluZyB9O1xuICBpZiAoIW9iaiB8fCBvYmouaWQgIT09IHNwZWMuaWQpIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDnmoTmuIXljZUgaWQg5LiN5pivICR7c3BlYy5pZH1gKTtcbiAgY29uc3QgdmVyc2lvbiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKG9iai52ZXJzaW9uIHx8ICcnKSk7XG4gIGlmICghdmVyc2lvbikgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOeahOa4heWNleayoeacieeJiOacrOWPt2ApO1xuICByZXR1cm4geyB2ZXJzaW9uIH07XG59XG5cbmZ1bmN0aW9uIGdpdGh1YkxhdGVzdE9mKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0aHViLmNvbS8ke3NwZWMucmVwb1NsdWd9L3JlbGVhc2VzL2xhdGVzdC9kb3dubG9hZGA7XG59XG5cbmZ1bmN0aW9uIGdpdGVlQmFzZU9mKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0ZWUuY29tLyR7c3BlYy5naXRlZVNsdWd9YDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3RGcm9tR2l0aHViKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChgJHtnaXRodWJMYXRlc3RPZihzcGVjKX0vbWFuaWZlc3QuanNvbmAsIE1BTklGRVNUX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0g5pyA5paw54mI5riF5Y2VYCk7XG4gIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAnR2l0SHViJywgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnOiB2ZXJzaW9uLCB2aWE6ICdnaXRodWInIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0RnJvbUdpdGVlKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgbGV0IHRhZyA9ICcnO1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IGZldGNoVGV4dChcbiAgICAgIGBodHRwczovL2dpdGVlLmNvbS9hcGkvdjUvcmVwb3MvJHtzcGVjLmdpdGVlU2x1Z30vcmVsZWFzZXMvbGF0ZXN0YCxcbiAgICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgICBgJHtzcGVjLm5hbWV9IOacgOaWsOeJiO+8iOeggeS6kSBBUEnvvIlgLFxuICAgICk7XG4gICAgdGFnID0gU3RyaW5nKChKU09OLnBhcnNlKHJhdykgYXMgeyB0YWdfbmFtZT86IHN0cmluZyB9KT8udGFnX25hbWUgfHwgJycpO1xuICB9IGNhdGNoIHtcbiAgICAvKiBBUEkg6ZmQ5rWBIC8g5aSx6LSl77ya5LiL6Z2i55SoIHJhdyBtYXN0ZXIg5YWc5bqVICovXG4gIH1cbiAgaWYgKHRhZykge1xuICAgIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgICBgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmVsZWFzZXMvZG93bmxvYWQvJHtlbmNvZGVVUklDb21wb25lbnQodGFnKX0vbWFuaWZlc3QuanNvbmAsXG4gICAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgICAgYCR7c3BlYy5uYW1lfSDmuIXljZXvvIjnoIHkupEgUmVsZWFzZe+8iWAsXG4gICAgKTtcbiAgICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ+eggeS6kScsIHNwZWMpO1xuICAgIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnLCB2aWE6ICdnaXRlZScgfTtcbiAgfVxuICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgIGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yYXcvbWFzdGVyL21hbmlmZXN0Lmpzb25gLFxuICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgYCR7c3BlYy5uYW1lfSDmuIXljZXvvIjnoIHkupEgcmF377yJYCxcbiAgKTtcbiAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICfnoIHkupEgcmF3Jywgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnOiB2ZXJzaW9uLCB2aWE6ICdnaXRlZScgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3Qoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICB0cnkge1xuICAgIHJldHVybiBhd2FpdCBmZXRjaExhdGVzdEZyb21HaXRodWIoc3BlYyk7XG4gIH0gY2F0Y2ggKGdoRXJyKSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBmZXRjaExhdGVzdEZyb21HaXRlZShzcGVjKTtcbiAgICB9IGNhdGNoIChnZUVycikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGDkuKTmnaHpgJrpgZPpg73mi7/kuI3liLDmnIDmlrDniYjvvJpHaXRIdWIgJHttZXNzYWdlT2YoZ2hFcnIpfe+8m+eggeS6kSAke21lc3NhZ2VPZihnZUVycil9YCk7XG4gICAgfVxuICB9XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOS4i+i9vSAvIOWGmeebmCAvIOWQr+eUqCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQ29tcGFuaW9uQXNzZXRzIHtcbiAgbWFpbkpzOiBzdHJpbmc7XG4gIHN0eWxlczogc3RyaW5nO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hBc3NldHNGcm9tKGJhc2U6IHN0cmluZywgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8eyBtYWluSnM6IHN0cmluZzsgc3R5bGVzOiBzdHJpbmcgfT4ge1xuICBjb25zdCBtYWluSnMgPSBhd2FpdCBmZXRjaFRleHQoYCR7YmFzZX0vbWFpbi5qc2AsIE1BSU5fVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSBtYWluLmpzYCk7XG4gIGNvbnN0IHN0eWxlcyA9IGF3YWl0IGZldGNoVGV4dChgJHtiYXNlfS9zdHlsZXMuY3NzYCwgU1RZTEVTX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0gc3R5bGVzLmNzc2ApO1xuICByZXR1cm4geyBtYWluSnMsIHN0eWxlcyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBkb3dubG9hZEFzc2V0cyhzcGVjOiBDb21wYW5pb25TcGVjLCB0YWc6IHN0cmluZyk6IFByb21pc2U8Q29tcGFuaW9uQXNzZXRzPiB7XG4gIHRyeSB7XG4gICAgY29uc3QgYSA9IGF3YWl0IGZldGNoQXNzZXRzRnJvbShnaXRodWJMYXRlc3RPZihzcGVjKSwgc3BlYyk7XG4gICAgcmV0dXJuIHsgLi4uYSwgdmlhOiAnZ2l0aHViJyB9O1xuICB9IGNhdGNoIChnaEVycikge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBhID0gYXdhaXQgZmV0Y2hBc3NldHNGcm9tKGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yZWxlYXNlcy9kb3dubG9hZC8ke2VuY29kZVVSSUNvbXBvbmVudCh0YWcpfWAsIHNwZWMpO1xuICAgICAgcmV0dXJuIHsgLi4uYSwgdmlhOiAnZ2l0ZWUnIH07XG4gICAgfSBjYXRjaCAoZ2VFcnIpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihg5Lik5Lu25aWX5LiL6L295aSx6LSl77yaR2l0SHViICR7bWVzc2FnZU9mKGdoRXJyKX3vvJvnoIHkupEgJHttZXNzYWdlT2YoZ2VFcnIpfWApO1xuICAgIH1cbiAgfVxufVxuXG5mdW5jdGlvbiBhc3NlcnRBc3NldChuYW1lOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgbWluQnl0ZXM6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIXRleHQgfHwgdGV4dC5sZW5ndGggPCBtaW5CeXRlcykgdGhyb3cgbmV3IEVycm9yKGAke25hbWV9IOWGheWuueS4jeWujOaVtO+8iCR7dGV4dC5sZW5ndGh9IOWtl+iKgu+8iWApO1xuICBjb25zdCBoZWFkID0gdGV4dC5zbGljZSgwLCAyMDApLnRvTG93ZXJDYXNlKCk7XG4gIGlmIChoZWFkLmluY2x1ZGVzKCc8IWRvY3R5cGUgaHRtbCcpIHx8IGhlYWQuaW5jbHVkZXMoJzxodG1sJykpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0g5ou/5Yiw55qE5piv572R6aG16ICM5LiN5piv5paH5Lu277yI6YCa6YGT6KKr5Yqr5oyB5oiW6ZWc5YOP6YWN6ZSZ77yJYCk7XG4gIH1cbn1cblxuLyoqIOmAkOe6pyBta2Rpcu+8iE9ic2lkaWFuIOeahCBhZGFwdGVyLm1rZGlyIOS4jeS/neivgemAkuW9kuW7uueItue6p++8iSAqL1xuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRGlyKGFwcDogdW5rbm93biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuICBpZiAoIWFkYXB0ZXI/Lm1rZGlyKSByZXR1cm47XG4gIGxldCBjdXIgPSAnJztcbiAgZm9yIChjb25zdCBwYXJ0IG9mIGRpci5zcGxpdCgnLycpLmZpbHRlcihCb29sZWFuKSkge1xuICAgIGN1ciA9IGN1ciA/IGAke2N1cn0vJHtwYXJ0fWAgOiBwYXJ0O1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBhZGFwdGVyLm1rZGlyKGN1cik7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDlt7LlrZjlnKggKi9cbiAgICB9XG4gIH1cbn1cblxuLyoqIOWFiOiQvSAuYnotdG1wIOWGjSByZW5hbWUg6KaG55uW77ybcmVuYW1lIOWksei0pemAgOWbnuebtOWGmSAqL1xuYXN5bmMgZnVuY3Rpb24gd3JpdGVWYXVsdFRleHQoYXBwOiB1bmtub3duLCBwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG4gIGlmICghYWRhcHRlcj8ud3JpdGUpIHRocm93IG5ldyBFcnJvcign5b2T5YmN546v5aKD5peg5rOV5YaZ5YWl5o+S5Lu25paH5Lu277yI6ZyA6KaB5Zyo5qGM6Z2i56uv5pON5L2c77yJJyk7XG4gIGNvbnN0IHRtcCA9IGAke3BhdGh9LmJ6LXRtcGA7XG4gIGF3YWl0IGFkYXB0ZXIud3JpdGUodG1wLCB0ZXh0KTtcbiAgaWYgKGFkYXB0ZXIucmVuYW1lKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGFkYXB0ZXIucmVuYW1lKHRtcCwgcGF0aCk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDpgIDlm57nm7TlhpkgKi9cbiAgICB9XG4gIH1cbiAgYXdhaXQgYWRhcHRlci53cml0ZShwYXRoLCB0ZXh0KTtcbiAgdHJ5IHtcbiAgICBhd2FpdCBhZGFwdGVyLnJlbW92ZT8uKHRtcCk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIOW5guetiSAqL1xuICB9XG59XG5cbi8qKiDova/liqDovb3vvJrpppbmrKHlronoo4Xml7blhoXlrZjmuIXljZXov5jmsqHov5nkuKrnm67lvZXvvIzlhYjliLfmlrDlho3lkK/nlKggKi9cbmFzeW5jIGZ1bmN0aW9uIGVuYWJsZVBsdWdpbihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgcGx1Z2lucyA9IHBsdWdpbnNPZihhcHApO1xuICBpZiAoIXBsdWdpbnMpIHJldHVybiBmYWxzZTtcbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSByZXR1cm4gdHJ1ZTtcbiAgLy8g5bey5ZCv55So5L2G5a6e5L6L5rKh5Yqg6L2977yI6YWN572u5YaZ552A5byA44CB5a6e6ZmF5rKh5Yqg6L2977yJ77ya5YWI5YWz5o6J5YaN5byA77yMZW5hYmxlUGx1Z2luQW5kU2F2ZSDmiY3kvJrnnJ/mraMgbG9hZFxuICBpZiAoaXNQbHVnaW5FbmFibGVkKGFwcCwgc3BlYykpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGlzYWJsZSA9IChwbHVnaW5zIGFzIHsgZGlzYWJsZVBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0pLmRpc2FibGVQbHVnaW47XG4gICAgICBpZiAodHlwZW9mIGRpc2FibGUgPT09ICdmdW5jdGlvbicpIGF3YWl0IGRpc2FibGUuY2FsbChwbHVnaW5zLCBzcGVjLmlkKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g6YeN6L295YmN5YWz6Zet5aSx6LSl77yI57un57ut5bCd6K+V5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiBwbHVnaW5zLmxvYWRNYW5pZmVzdHMgPT09ICdmdW5jdGlvbicpIGF3YWl0IHBsdWdpbnMubG9hZE1hbmlmZXN0cygpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOa4heWNleWIt+aWsOWksei0pe+8iOe7p+e7reWwneivleWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiBwbHVnaW5zLmVuYWJsZVBsdWdpbkFuZFNhdmUgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGF3YWl0IHBsdWdpbnMuZW5hYmxlUGx1Z2luQW5kU2F2ZShzcGVjLmlkKTtcbiAgICB9IGVsc2UgaWYgKHR5cGVvZiBwbHVnaW5zLmVuYWJsZVBsdWdpbiA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgYXdhaXQgcGx1Z2lucy5lbmFibGVQbHVnaW4oc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDoh6rliqjlkK/nlKjlpLHotKXvvIjlt7Loo4Xlpb3vvIzpnIDmiYvliqjlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICAvLyDlhoXpg6ggQVBJIOeahCBlbmFibGUg5Y+q5pS55LqG5byA5YWz44CB5rKh55yf5q2j5Yqg6L2955qE5oOF5Ya177yI55yf5py65a6e5rWL77yJ77ya6KGl5LiA5qyhIGxvYWRQbHVnaW5cbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSB7XG4gICAgYXdhaXQgbWFya0VuYWJsZWQocGx1Z2lucywgc3BlYyk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBsb2FkID0gKHBsdWdpbnMgYXMgeyBsb2FkUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSkubG9hZFBsdWdpbjtcbiAgICBpZiAodHlwZW9mIGxvYWQgPT09ICdmdW5jdGlvbicpIGF3YWl0IGxvYWQuY2FsbChwbHVnaW5zLCBzcGVjLmlkKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDliqDovb3lpLHotKXvvIjlt7Loo4Xlpb3vvIzpnIDmiYvliqjlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHtcbiAgICBhd2FpdCBtYXJrRW5hYmxlZChwbHVnaW5zLCBzcGVjKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuICByZXR1cm4gZmFsc2U7XG59XG5cbi8qKiDmiormj5Lku7YgaWQg6KGl5Zue5ZCv55So6ZuG5ZCI5bm26JC955uY77yIbG9hZFBsdWdpbiDlj6rliqDovb3lrp7kvovjgIHkuI3kuIDlrprlhpnlvIDlhbPvvIkgKi9cbmFzeW5jIGZ1bmN0aW9uIG1hcmtFbmFibGVkKHBsdWdpbnM6IFBsdWdpbnNMaWtlLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGVuYWJsZWQgPSBwbHVnaW5zLmVuYWJsZWRQbHVnaW5zO1xuICB0cnkge1xuICAgIGlmIChlbmFibGVkICYmIHR5cGVvZiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuYWRkID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuYWRkKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoZW5hYmxlZCkgJiYgIWVuYWJsZWQuaW5jbHVkZXMoc3BlYy5pZCkpIHtcbiAgICAgIGVuYWJsZWQucHVzaChzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOWQr+eUqOeKtuaAgeWGmeWFpeWksei0pTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG59XG5cbi8qKiDlj6rlgZrlkK/nlKjvvIjkuI3ph43kuIvkuInku7blpZfvvInvvJrlt7Loo4XkvYbnpoHnlKjnnYDnmoTlhaXlj6Pngrnlh7vml7botbDov5nmnaEgKi9cbmV4cG9ydCBmdW5jdGlvbiBlbmFibGVDb21wYW5pb24oYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHJldHVybiBlbmFibGVQbHVnaW4oYXBwLCBzcGVjKTtcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5a6J6KOFID09PT09PT09PT09PT09PT09PT09ICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uSW5zdGFsbFJlc3VsdCB7XG4gIHZlcnNpb246IHN0cmluZztcbiAgZGlyOiBzdHJpbmc7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvbkluc3RhbGxIb29rcyB7XG4gIG9uU3RhZ2U/OiAodGV4dDogc3RyaW5nKSA9PiB2b2lkO1xufVxuXG5jb25zdCBpbnN0YWxsSW5GbGlnaHQgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0Pj4oKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb21wYW5pb24oXG4gIGFwcDogdW5rbm93bixcbiAgc3BlYzogQ29tcGFuaW9uU3BlYyxcbiAgaG9va3M6IENvbXBhbmlvbkluc3RhbGxIb29rcyA9IHt9LFxuKTogUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0PiB7XG4gIGNvbnN0IHJ1bm5pbmcgPSBpbnN0YWxsSW5GbGlnaHQuZ2V0KHNwZWMuaWQpO1xuICBpZiAocnVubmluZykgcmV0dXJuIHJ1bm5pbmc7XG4gIGNvbnN0IHJ1biA9IGluc3RhbGxPbmUoYXBwLCBzcGVjLCBob29rcykuZmluYWxseSgoKSA9PiB7XG4gICAgaWYgKGluc3RhbGxJbkZsaWdodC5nZXQoc3BlYy5pZCkgPT09IHJ1bikgaW5zdGFsbEluRmxpZ2h0LmRlbGV0ZShzcGVjLmlkKTtcbiAgfSk7XG4gIGluc3RhbGxJbkZsaWdodC5zZXQoc3BlYy5pZCwgcnVuKTtcbiAgcmV0dXJuIHJ1bjtcbn1cblxuYXN5bmMgZnVuY3Rpb24gaW5zdGFsbE9uZShcbiAgYXBwOiB1bmtub3duLFxuICBzcGVjOiBDb21wYW5pb25TcGVjLFxuICBob29rczogQ29tcGFuaW9uSW5zdGFsbEhvb2tzLFxuKTogUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0PiB7XG4gIGNvbnN0IHN0YWdlID0gKHRleHQ6IHN0cmluZyk6IHZvaWQgPT4gaG9va3Mub25TdGFnZT8uKHRleHQpO1xuXG4gIHN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgY29uc3QgcmVsZWFzZSA9IGF3YWl0IGZldGNoTGF0ZXN0KHNwZWMpO1xuXG4gIHN0YWdlKGDkuIvovb0gJHtyZWxlYXNlLnZlcnNpb2594oCmYCk7XG4gIGNvbnN0IGFzc2V0cyA9IGF3YWl0IGRvd25sb2FkQXNzZXRzKHNwZWMsIHJlbGVhc2UudGFnKTtcbiAgYXNzZXJ0QXNzZXQoJ21haW4uanMnLCBhc3NldHMubWFpbkpzLCAxMDAwKTtcbiAgYXNzZXJ0QXNzZXQoJ3N0eWxlcy5jc3MnLCBhc3NldHMuc3R5bGVzLCAxKTtcblxuICBzdGFnZSgn5YaZ5YWl5o+S5Lu255uu5b2V4oCmJyk7XG4gIGNvbnN0IGRpciA9IHBsdWdpbkRpck9mKGFwcCwgc3BlYyk7XG4gIGF3YWl0IGVuc3VyZURpcihhcHAsIGRpcik7XG4gIC8vIG1hbmlmZXN0IOacgOWQjuWGme+8muS4remAlOWksei0peaXtiBPYnNpZGlhbiDku43mjInml6fniYjliqDovb3vvIzkuI3kvJrnlZnkuIvjgIzlo7Dnp7Doo4Xlpb3ljbTmiZPkuI3lvIDjgI3nmoTlnY/mnaHnm65cbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L21haW4uanNgLCBhc3NldHMubWFpbkpzKTtcbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L3N0eWxlcy5jc3NgLCBhc3NldHMuc3R5bGVzKTtcbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L21hbmlmZXN0Lmpzb25gLCByZWxlYXNlLm1hbmlmZXN0VGV4dCk7XG5cbiAgc3RhZ2UoJ+aguOWvueWuieijhee7k+aenOKApicpO1xuICBjb25zdCBjaGVjayA9IGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZShhcHAsIHNwZWMpO1xuICBpZiAoIWNoZWNrLmluc3RhbGxlZCB8fCBjb21wYXJlVmVyc2lvbnMoY2hlY2sudmVyc2lvbiwgcmVsZWFzZS52ZXJzaW9uKSAhPT0gMCkge1xuICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgIGDlronoo4XlkI7niYjmnKzlr7nkuI3kuIrvvIjno4Hnm5ggJHtjaGVjay52ZXJzaW9uIHx8ICfor7vkuI3liLAnfe+8jOacn+acmyAke3JlbGVhc2UudmVyc2lvbn3vvInvvJvlj6/ph43or5XkuIDmrKFgLFxuICAgICk7XG4gIH1cblxuICBzdGFnZSgn5ZCv55So5o+S5Lu24oCmJyk7XG4gIGNvbnN0IGVuYWJsZWQgPSBhd2FpdCBlbmFibGVQbHVnaW4oYXBwLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbjogcmVsZWFzZS52ZXJzaW9uLCBkaXIsIGVuYWJsZWQsIHZpYTogYXNzZXRzLnZpYSB9O1xufVxuXG4vKiog5omT5byA5LuT5bqT6aG177yI5a6J6KOF56qX55qEIEdpdEh1YiDmjInpkq7vvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25SZXBvVXJsKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0aHViLmNvbS8ke3NwZWMucmVwb1NsdWd9YDtcbn1cbiIsICIvKipcbiAqIOmAmueUqOehruiupOeql++8muaJp+ihjOW6k+WGheiEmuacrOWJjeeahOacgOWQjuS4gOmBk+mXuOOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbmZpcm1PcHRpb25zIHtcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keTogc3RyaW5nO1xuICBjdGE/OiBzdHJpbmc7XG4gIGNhbmNlbD86IHN0cmluZztcbiAgZGFuZ2VyPzogYm9vbGVhbjtcbiAgb25Db25maXJtOiAoKSA9PiB2b2lkO1xuICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBDb25maXJtTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgb3B0czogQ29uZmlybU9wdGlvbnM7XG4gIHByaXZhdGUgc2V0dGxlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBvcHRzOiBDb25maXJtT3B0aW9ucykge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vcHRzID0gb3B0cztcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCwgdGl0bGVFbCB9ID0gdGhpcztcbiAgICAvKiDnurjmhJ/lvLnlsYLmmK8gZml4ZWQgei1pbmRleCA5OTnvvJvnoa7orqTnqpflv4Xpobvlho3pq5jkuIDmoaPvvIzlkKbliJnkvJrooqvorr7nva7ljaHlrozmlbTnm5bkvY8gKi9cbiAgICB0aGlzLmNvbnRhaW5lckVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0tY29udGFpbmVyJyk7XG4gICAgdGhpcy5tb2RhbEVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0tbW9kYWwnKTtcbiAgICB0aXRsZUVsLnNldFRleHQodGhpcy5vcHRzLnRpdGxlKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29uZmlybScpO1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGhpcy5vcHRzLmJvZHkgfSk7XG5cbiAgICBjb25zdCBiYXIgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1jb25maXJtLWFjdGlvbnMnIH0pO1xuICAgIGNvbnN0IGNhbmNlbCA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiB0aGlzLm9wdHMuY2FuY2VsIHx8ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICAgIGNvbnN0IG9rID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7XG4gICAgICB0ZXh0OiB0aGlzLm9wdHMuY3RhIHx8ICfnoa7lrponLFxuICAgICAgY2xzOiB0aGlzLm9wdHMuZGFuZ2VyID8gJ21vZC13YXJuaW5nJyA6ICdtb2QtY3RhJyxcbiAgICB9KTtcbiAgICBvay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25Db25maXJtKCk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgaWYgKCF0aGlzLnNldHRsZWQpIHRoaXMub3B0cy5vbkNhbmNlbD8uKCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGheWuueWFpeWPo+eahOexu+Wei+Wkluingu+8muaWh+S7tuWQjue8gCDihpIg57G75Z6LIC8g5Zu+5qCHIC8g6aKc6ImyIC8g6KGM5bC+54Gw5a2X44CCXG4gKiDov5nph4zlj6rlgZrnuq/lh73mlbDvvIzkuI3norAgT2JzaWRpYW4gQVBJ77yM5pa55L6/6Z2i5p2/5ZKM6K6+572u6aG15YWx55So44CCXG4gKi9cbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnksIEVudHJ5VGFyZ2V0LCBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcblxuZXhwb3J0IGNvbnN0IFRBUkdFVF9MQUJFTDogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJ+WRveS7pCcsXG4gIG5vdGU6ICfnrJTorrAnLFxuICBmaWxlOiAn5paH5Lu2JyxcbiAgaW1hZ2U6ICflm77niYcnLFxuICB2aWRlbzogJ+inhumikScsXG4gIGF1ZGlvOiAn6Z+z6aKRJyxcbiAgbGluazogJ+mTvuaOpScsXG4gIHNjcmlwdDogJ+iEmuacrCcsXG59O1xuXG4vKiogbHVjaWRlIOWbvuagh++8m09ic2lkaWFuIOWGhee9ruWbvuagh+mbhumHjOmDveaJvuW+l+WIsCAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9JQ09OOiBSZWNvcmQ8RW50cnlUYXJnZXRLaW5kLCBzdHJpbmc+ID0ge1xuICBjb21tYW5kOiAndGVybWluYWwnLFxuICBub3RlOiAnZmlsZS10ZXh0JyxcbiAgZmlsZTogJ2ZpbGUnLFxuICBpbWFnZTogJ2ltYWdlJyxcbiAgdmlkZW86ICd2aWRlbycsXG4gIGF1ZGlvOiAnbXVzaWMnLFxuICBsaW5rOiAnbGluaycsXG4gIHNjcmlwdDogJ3NxdWFyZS10ZXJtaW5hbCcsXG59O1xuXG4vKiog5LiOIGJ6IOmmlumhteWfn+iJsuWQjOS4gOWll+aYjuW6pu+8jOWGheWuueexu+Wei+eUqOS9jumlseWSjOeahOWMuuWIhuiJsiAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9DT0xPUjogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJyM3YzZlZTYnLFxuICBub3RlOiAnI2MwOGEzZScsXG4gIGZpbGU6ICcjOGE4Zjk5JyxcbiAgaW1hZ2U6ICcjMmY5ZTVmJyxcbiAgdmlkZW86ICcjYzI1NTU1JyxcbiAgYXVkaW86ICcjM2Q3YmQ2JyxcbiAgbGluazogJyMzZDdiZDYnLFxuICBzY3JpcHQ6ICcjYTMzZDJhJyxcbn07XG5cbmNvbnN0IElNQUdFX0VYVCA9IG5ldyBTZXQoWydwbmcnLCAnanBnJywgJ2pwZWcnLCAnZ2lmJywgJ3dlYnAnLCAnYXZpZicsICdibXAnLCAnc3ZnJ10pO1xuY29uc3QgVklERU9fRVhUID0gbmV3IFNldChbJ21wNCcsICd3ZWJtJywgJ21vdicsICdta3YnLCAnYXZpJywgJ200diddKTtcbmNvbnN0IEFVRElPX0VYVCA9IG5ldyBTZXQoWydtcDMnLCAnd2F2JywgJ200YScsICdmbGFjJywgJ29nZycsICdhYWMnXSk7XG5jb25zdCBTQ1JJUFRfRVhUID0gbmV3IFNldChbJ2pzJ10pO1xuXG5leHBvcnQgZnVuY3Rpb24gZXh0T2YocGF0aDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgYmFzZSA9IHBhdGguc3BsaXQoJy8nKS5wb3AoKSB8fCAnJztcbiAgY29uc3QgZG90ID0gYmFzZS5sYXN0SW5kZXhPZignLicpO1xuICByZXR1cm4gZG90ID49IDAgPyBiYXNlLnNsaWNlKGRvdCArIDEpLnRvTG93ZXJDYXNlKCkgOiAnJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGluZmVyVGFyZ2V0S2luZChwYXRoOiBzdHJpbmcpOiBFbnRyeVRhcmdldEtpbmQge1xuICBjb25zdCBleHQgPSBleHRPZihwYXRoKTtcbiAgaWYgKGV4dCA9PT0gJ21kJyB8fCBleHQgPT09ICdtYXJrZG93bicpIHJldHVybiAnbm90ZSc7XG4gIGlmIChJTUFHRV9FWFQuaGFzKGV4dCkpIHJldHVybiAnaW1hZ2UnO1xuICBpZiAoVklERU9fRVhULmhhcyhleHQpKSByZXR1cm4gJ3ZpZGVvJztcbiAgaWYgKEFVRElPX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdhdWRpbyc7XG4gIGlmIChTQ1JJUFRfRVhULmhhcyhleHQpKSByZXR1cm4gJ3NjcmlwdCc7XG4gIHJldHVybiAnZmlsZSc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB0YXJnZXRPZihlbnRyeTogQnpIb21lRW50cnkpOiBFbnRyeVRhcmdldCB8IG51bGwge1xuICBpZiAoZW50cnkudGFyZ2V0KSByZXR1cm4gZW50cnkudGFyZ2V0O1xuICBpZiAoZW50cnkuY29tbWFuZCkgcmV0dXJuIHsga2luZDogJ2NvbW1hbmQnLCBjb21tYW5kOiBlbnRyeS5jb21tYW5kIH07XG4gIHJldHVybiBudWxsO1xufVxuXG4vKiog6KGM5bC+54Gw5a2X77ya5YaF5a655YWl5Y+j5qCH57G75Z6L77yb5ZG95Luk5YWl5Y+j5LiN5qCH77yI5ZG95Luk5ZCN5bey57uP6K+05piO55So6YCU77yJICovXG5leHBvcnQgZnVuY3Rpb24gYmFkZ2VPZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIGlmICghdGFyZ2V0KSByZXR1cm4gJyc7XG4gIHJldHVybiBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdO1xufVxuXG4vKiog5YWl5Y+j6buY6K6k5Zu+5qCH77yb55So5oi35rKh5oyH5a6a5pe25oyJ55uu5qCH57G75Z6L57uZICovXG5leHBvcnQgZnVuY3Rpb24gaWNvbk9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gIGlmIChlbnRyeS5pY29uICYmIGVudHJ5Lmljb24gIT09ICdib3gnKSByZXR1cm4gZW50cnkuaWNvbjtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICByZXR1cm4gdGFyZ2V0ID8gVEFSR0VUX0lDT05bdGFyZ2V0LmtpbmRdIDogJ2JveCc7XG59XG5cbi8qKiDlhaXlj6Ppu5jorqTpopzoibLvvJvnlKjmiLfmsqHmjIflrprml7bmjInnm67moIfnsbvlnovnu5kgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb2xvck9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGlmIChlbnRyeS5jb2xvcikgcmV0dXJuIGVudHJ5LmNvbG9yO1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIHJldHVybiB0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkO1xufVxuXG4vKiog5LuO5LiA5p2h5bqT5YaF6Lev5b6E55Sf5oiQ5YWl5Y+j6buY6K6k5ZCN77ya5Y675omp5bGV5ZCN77yM5Y+W5paH5Lu25ZCNICovXG5leHBvcnQgZnVuY3Rpb24gbmFtZUZyb21QYXRoKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJhc2UgPSBwYXRoLnNwbGl0KCcvJykucG9wKCkgfHwgcGF0aDtcbiAgY29uc3QgZG90ID0gYmFzZS5sYXN0SW5kZXhPZignLicpO1xuICByZXR1cm4gZG90ID4gMCA/IGJhc2Uuc2xpY2UoMCwgZG90KSA6IGJhc2U7XG59XG5cbi8qKiDlpJbpg6jpk77mjqXlj6rmlL7ooYwgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRv77yM6YG/5YWN5oqKIGZpbGU6Ly8g5LmL57G75aGe6L+b6Z2i5p2/ICovXG5leHBvcnQgZnVuY3Rpb24gaXNTYWZlRXh0ZXJuYWxVcmwodXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgcmV0dXJuIC9eKGh0dHBzPzp8b2JzaWRpYW46fG1haWx0bzopL2kudGVzdCh1cmwudHJpbSgpKTtcbn1cbiIsICIvKipcbiAqIGJ6IOmmlumhteaXtumXtOe6v+eahOaVsOaNrua6kO+8muWPquivu+Wwj+apmOihjOS4uua1gSBgc21hcnRjYXQtYmVoYXZpb3IuanNvbmDvvIhBRFItMDEzMiDlpZHnuqbvvInjgIJcbiAqXG4gKiDkuLrku4DkuYjkuI3lgZrmiJAgYnotaG9tZSDoh6rlt7HorrDvvJrlhaXlj6PlsYLlj6rnn6XpgZPjgIzmiZPlvIDkuoblk6rkuKrlhaXlj6PjgI3vvIzkuI3nn6XpgZPor7vkuoblh6DpobXjgIFcbiAqIOi/h+S6huWHoOW8oOWNoe+8m+i/meS6m+WKqOS9nOWPquaciSBieiDlkITln5/oh6rlt7Hnn6XpgZPjgILooYzkuLrmtYHmmK8gYnog5bey57uP6JC955uY55qE546w5oiQ5aWR57qm77yMXG4gKiDov5nph4zlj6ror7vjgIHkuI3lhpnvvIznvLrlpLHmiJbmjZ/lnY/lsLHlm57pgIDliLDmnKzmnLogTDEg55qE44CM5omT5byA6K6w5b2V44CN77yM5LiN54yc44CB5LiN6KGl5YGH5pWw5o2u44CCXG4gKlxuICog5paH5Lu25Zyo54K555uu5b2VIC8g5o+S5Lu255uu5b2V6YeM77yMdmF1bHQg57Si5byV55yL5LiN6KeB77yM5b+F6aG76LWwIGFkYXB0ZXIg55u06K+744CCXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBQYW5lbFRpbWVsaW5lSXRlbSB9IGZyb20gJy4vcGFuZWwnO1xuXG5pbnRlcmZhY2UgQmVoYXZpb3JJdGVtIHtcbiAgc291cmNlOiBzdHJpbmc7XG4gIHR5cGU6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICByYXRpbmc6IG51bWJlciB8IG51bGw7XG4gIHRzOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEb21haW5NZXRhIHtcbiAgbmFtZTogc3RyaW5nO1xuICBjb2xvcjogc3RyaW5nO1xuICAvKiog5pe26Ze057q/5LiA6KGM5LiL5pa555qE5Ymv6aKY77yb6KGM5Li65rWB5rKh5pyJ5Y+v6Z2g57uG6IqC77yM55WZ56m65bCx5LiN55S76L+Z5LiA6KGMICovXG4gIHN1Yjogc3RyaW5nO1xufVxuXG5jb25zdCBET01BSU5TOiBSZWNvcmQ8c3RyaW5nLCBEb21haW5NZXRhPiA9IHtcbiAgY2luZW1hOiB7IG5hbWU6ICflvbHpmaInLCBjb2xvcjogJyNlNjk1MWQnLCBzdWI6ICcnIH0sXG4gIGNsaXBwaW5nOiB7IG5hbWU6ICfliarol4/mnKwnLCBjb2xvcjogJyMyZjllNWYnLCBzdWI6ICcnIH0sXG4gIG1lbW86IHsgbmFtZTogJ+Wkh+W/mOW9lScsIGNvbG9yOiAnI2U4NTkwYycsIHN1YjogJycgfSxcbiAga25vd2xlZGdlOiB7IG5hbWU6ICfnn6Xor4bnm5InLCBjb2xvcjogJyNjMjU1OWQnLCBzdWI6ICcnIH0sXG4gIGZhdm9yaXRlczogeyBuYW1lOiAn5pS26JeP5pysJywgY29sb3I6ICcjZjBiNDI5Jywgc3ViOiAnJyB9LFxuICByZXZpZXc6IHsgbmFtZTogJ+WkjeS5oCcsIGNvbG9yOiAnIzZFNTZDRicsIHN1YjogJycgfSxcbiAgZGlhcnk6IHsgbmFtZTogJ+aXpeiusOacrCcsIGNvbG9yOiAnI2U2NzM0MScsIHN1YjogJycgfSxcbiAgcG9tb2Rvcm86IHsgbmFtZTogJ+eVquiMhOmSnycsIGNvbG9yOiAnI2U1NTM0YicsIHN1YjogJycgfSxcbiAgYmVsb25naW5nczogeyBuYW1lOiAn5b2S54mp5pysJywgY29sb3I6ICcjNDVhMzVjJywgc3ViOiAnJyB9LFxuICBib29rc2hlbGY6IHsgbmFtZTogJ+S5puW6kycsIGNvbG9yOiAnIzNkN2JkNicsIHN1YjogJycgfSxcbn07XG5cbi8qKiDooYzkuLrmtYEgc291cmNlIOKGkiDpppbpobXln58gaWTvvIjkuI4gYnogYGhvbWUvYmVoYXZpb3ItdGltZWxpbmUudHNgIOeahCBTT1VSQ0VfRE9NQUlOIOWQjOihqO+8iSAqL1xuY29uc3QgU09VUkNFX0RPTUFJTjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgbW92aWU6ICdjaW5lbWEnLFxuICBuZXdzOiAnY2xpcHBpbmcnLFxuICBtZW1vOiAnbWVtbycsXG4gIGtub3dsZWRnZTogJ2tub3dsZWRnZScsXG4gIGxpdGVyYXR1cmU6ICdrbm93bGVkZ2UnLFxuICAnYmlsaS1kb3dubG9hZGVyJzogJ2tub3dsZWRnZScsXG4gIGZhdm9yaXRlczogJ2Zhdm9yaXRlcycsXG4gIHJldmlldzogJ3JldmlldycsXG4gIGRpYXJ5OiAnZGlhcnknLFxuICBwb21vZG9ybzogJ3BvbW9kb3JvJyxcbiAgYmVsb25naW5nczogJ2JlbG9uZ2luZ3MnLFxuICBsaWJyYXJ5OiAnYm9va3NoZWxmJyxcbn07XG5cbmNvbnN0IHBhZDIgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xuXG5mdW5jdGlvbiBkYXlLZXkodHM6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0cyk7XG4gIHJldHVybiBgJHtkLmdldEZ1bGxZZWFyKCl9LSR7cGFkMihkLmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKGQuZ2V0RGF0ZSgpKX1gO1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemVJdGVtKHJhdzogdW5rbm93bik6IEJlaGF2aW9ySXRlbSB8IG51bGwge1xuICBpZiAoIXJhdyB8fCB0eXBlb2YgcmF3ICE9PSAnb2JqZWN0JykgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGl0ID0gcmF3IGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBjb25zdCBzb3VyY2UgPSB0eXBlb2YgaXQuc291cmNlID09PSAnc3RyaW5nJyA/IGl0LnNvdXJjZSA6ICcnO1xuICBjb25zdCB0eXBlID0gdHlwZW9mIGl0LnR5cGUgPT09ICdzdHJpbmcnID8gaXQudHlwZSA6ICcnO1xuICBpZiAoIXNvdXJjZSB8fCAhdHlwZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRzID0gRGF0ZS5wYXJzZShTdHJpbmcoaXQudGltZXN0YW1wID8/ICcnKSk7XG4gIGlmICghTnVtYmVyLmlzRmluaXRlKHRzKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IG1ldGEgPSAoaXQubWV0YWRhdGEgPz8ge30pIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBsZXQgbmFtZSA9IHR5cGVvZiBtZXRhLm5hbWUgPT09ICdzdHJpbmcnID8gbWV0YS5uYW1lLnRyaW0oKSA6ICcnO1xuICBpZiAoIW5hbWUpIHtcbiAgICBjb25zdCBkZXNjID0gU3RyaW5nKGl0LmRlc2NyaXB0aW9uID8/ICcnKTtcbiAgICBuYW1lID0gZGVzYy5yZXBsYWNlKC9eW2Etei1dKzpbYS16LV0rXFxzKi9pLCAnJykudHJpbSgpO1xuICB9XG4gIGNvbnN0IHJhdGluZyA9IHR5cGVvZiBtZXRhLnJhdGluZyA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKG1ldGEucmF0aW5nKSA/IG1ldGEucmF0aW5nIDogbnVsbDtcbiAgcmV0dXJuIHsgc291cmNlLCB0eXBlLCBuYW1lLCByYXRpbmcsIHRzIH07XG59XG5cbmNvbnN0IHdyYXAgPSAobmFtZTogc3RyaW5nLCBvcGVuOiBzdHJpbmcsIGNsb3NlOiBzdHJpbmcpOiBzdHJpbmcgPT4gKG5hbWUgPyBgJHtvcGVufSR7bmFtZX0ke2Nsb3NlfWAgOiAnJyk7XG5cbi8qKiDooYzkuLrmnaHnm64g4oaSIOS4gOadoeaXtumXtOe6v+aWh+ahiO+8m+WZquWjsOWKqOS9nOi/lOWbniBudWxs77yI5LiOIGJ6IOeahOaYoOWwhOihqOmAkOadoeWvuem9kO+8iSAqL1xuZnVuY3Rpb24gbWFwRXZlbnQoaXRlbTogQmVoYXZpb3JJdGVtKTogeyB0ZXh0OiBzdHJpbmcgfSB8IG51bGwge1xuICBjb25zdCBrZXkgPSBgJHtpdGVtLnNvdXJjZX06JHtpdGVtLnR5cGV9YDtcbiAgLy8g5aSN5Lmg5ZCv5Yqo5p2h55uu5rKh5pyJ5ZCN5a2X77yIY292ZXJhZ2Utc291cmNlIOWPquWPkSB7cmV2aWV3LCBzdGFydGVkfe+8iVxuICBpZiAoa2V5ID09PSAncmV2aWV3OnN0YXJ0ZWQnKSByZXR1cm4geyB0ZXh0OiAn5byA5aeL5aSN5LmgJyB9O1xuICBjb25zdCBuYW1lID0gaXRlbS5uYW1lLnRyaW0oKTtcbiAgaWYgKCFuYW1lKSByZXR1cm4gbnVsbDtcbiAgc3dpdGNoIChrZXkpIHtcbiAgICBjYXNlICdtb3ZpZTp3YW50JzogcmV0dXJuIHsgdGV4dDogYCR7d3JhcChuYW1lLCAn44CKJywgJ+OAiycpfeWKoOWFpeeJh+WNlWAgfTtcbiAgICBjYXNlICdtb3ZpZTp3YXRjaGluZyc6IHJldHVybiB7IHRleHQ6IGDlvIDlp4vnnIske3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX1gIH07XG4gICAgY2FzZSAnbW92aWU6d2F0Y2hlZCc6IHJldHVybiB7IHRleHQ6IGDmoIforrAke3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX3lt7LnnItgIH07XG4gICAgY2FzZSAnbW92aWU6cmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg6K+E5Lu3JHt3cmFwKG5hbWUsICfjgIonLCAn44CLJyl9JHtpdGVtLnJhdGluZyAhPT0gbnVsbCA/IGAg4piFJHtpdGVtLnJhdGluZ31gIDogJyd9YCB9O1xuICAgIGNhc2UgJ25ld3M6c2F2ZWQnOiByZXR1cm4geyB0ZXh0OiBg5pS26JeP5paH56ugJHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ25ld3M6c2tpcHBlZCc6IHJldHVybiB7IHRleHQ6IGDlt7Lot7Pov4cke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnbWVtbzphZGRlZCc6IHJldHVybiB7IHRleHQ6IGDmlrDlop7lpIflv5jlvZXjgI4ke25hbWV944CPYCB9O1xuICAgIGNhc2UgJ21lbW86Y29tcGxldGVkJzogcmV0dXJuIHsgdGV4dDogYOWujOaIkOOAjiR7bmFtZX3jgI9gIH07XG4gICAgY2FzZSAna25vd2xlZGdlOnRlcm0tZ2VuZXJhdGVkJzpcbiAgICBjYXNlICdsaXRlcmF0dXJlOnRlcm0tZ2VuZXJhdGVkJzogcmV0dXJuIHsgdGV4dDogYOeUn+aIkOacr+ivrSR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdrbm93bGVkZ2U6cGFzc2FnZS1nZW5lcmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg5pW055CG5q616JC9JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTppbWFnZS1nZW5lcmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg6K+75Zu+JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTpjb252ZXJ0ZWQnOlxuICAgIGNhc2UgJ2xpdGVyYXR1cmU6Y29udmVydGVkJzogcmV0dXJuIHsgdGV4dDogYOi9rOWMliR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdmYXZvcml0ZXM6YWRkZWQnOiByZXR1cm4geyB0ZXh0OiBg5pS26JeP56uZ54K5JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2JpbGktZG93bmxvYWRlcjphZGRlZCc6IHJldHVybiB7IHRleHQ6IGDmt7vliqDkuIvovb0ke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnYmlsaS1kb3dubG9hZGVyOmNvbnZlcnRlZCc6IHJldHVybiB7IHRleHQ6IGDkuIvovb3lrozmiJAke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplRGlyKHZhbHVlOiB1bmtub3duKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyh2YWx1ZSB8fCAnJylcbiAgICAudHJpbSgpXG4gICAgLnJlcGxhY2UoL1xcXFwvZywgJy8nKVxuICAgIC5yZXBsYWNlKC9cXC8rJC8sICcnKVxuICAgIC5yZXBsYWNlKC9cXC5qc29uJC9pLCAnJylcbiAgICAucmVwbGFjZSgvXFwvW14vXStcXC5qc29uJC9pLCAnJyk7XG59XG5cbi8qKiDlgJnpgInot6/lvoTvvJpieiDorr7nva7ph4znmoQgc3RvcmFnZVBhdGgg5LyY5YWI77yM5YW25qyh5o+S5Lu255uu5b2VIC8g6ICBIENPTkZJRy9TVE9SQUdFICovXG5leHBvcnQgZnVuY3Rpb24gYmVoYXZpb3JDYW5kaWRhdGVzKGFwcDogQXBwKTogc3RyaW5nW10ge1xuICBjb25zdCBhbnlBcHAgPSBhcHAgYXMgYW55O1xuICBjb25zdCBjb25maWcgPSBTdHJpbmcoYW55QXBwLnZhdWx0Py5jb25maWdEaXIgfHwgJy5vYnNpZGlhbicpO1xuICBjb25zdCBieiA9IGFueUFwcC5wbHVnaW5zPy5wbHVnaW5zPy5bJ2J6J107XG4gIGNvbnN0IG1hbmlmZXN0ID0gYW55QXBwLnBsdWdpbnM/Lm1hbmlmZXN0cz8uWydieiddO1xuICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XG4gIGNvbnN0IHB1c2ggPSAoZGlyOiBzdHJpbmcpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkID0gbm9ybWFsaXplRGlyKGRpcik7XG4gICAgaWYgKGQpIG91dC5wdXNoKGAke2R9L3NtYXJ0Y2F0LWJlaGF2aW9yLmpzb25gKTtcbiAgfTtcblxuICBpZiAoYno/LnNldHRpbmdzPy5zdG9yYWdlUGF0aCkgcHVzaChTdHJpbmcoYnouc2V0dGluZ3Muc3RvcmFnZVBhdGgpKTtcbiAgY29uc3QgcmVsID0gU3RyaW5nKGJ6Py5tYW5pZmVzdD8uZGlyIHx8IG1hbmlmZXN0Py5kaXIgfHwgJycpLnJlcGxhY2UoL15cXC8rfFxcLyskL2csICcnKTtcbiAgY29uc3QgcGx1Z2luRGlyID0gcmVsID8gYCR7Y29uZmlnfS9wbHVnaW5zLyR7cmVsfWAgOiBgJHtjb25maWd9L3BsdWdpbnMvYnpgO1xuICBwdXNoKGAke3BsdWdpbkRpcn0vc3RvcmFnZWApO1xuICBwdXNoKGAke3BsdWdpbkRpcn0vQ09ORklHL1NUT1JBR0VgKTtcbiAgcHVzaCgnQ09ORklHL1NUT1JBR0UnKTtcbiAgcmV0dXJuIFsuLi5uZXcgU2V0KG91dCldO1xufVxuXG4vKiog6K+76KGM5Li65rWB5bm25oyJ5pys5Zyw5pel5YiG5qG277yM6L+U5Zue5LuO5paw5Yiw5pen55qE5pe26Ze057q/5p2h55uu77yI5pyA5aSaIGxpbWl0IOadoe+8iSAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRCZWhhdmlvclRpbWVsaW5lKFxuICBhcHA6IEFwcCxcbiAgZGF5czogbnVtYmVyLFxuICBsaW1pdCA9IDE4LFxuICBhZnRlciA9IDAsXG4pOiBQcm9taXNlPFBhbmVsVGltZWxpbmVJdGVtW10+IHtcbiAgY29uc3QgYW55QXBwID0gYXBwIGFzIGFueTtcbiAgY29uc3QgYWRhcHRlciA9IGFueUFwcC52YXVsdD8uYWRhcHRlcjtcbiAgaWYgKCFhZGFwdGVyPy5yZWFkKSByZXR1cm4gW107XG4gIGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBmb3IgKGNvbnN0IHBhdGggb2YgYmVoYXZpb3JDYW5kaWRhdGVzKGFwcCkpIHtcbiAgICB0cnkge1xuICAgICAgaWYgKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKHBhdGgpKSB7XG4gICAgICAgIHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChwYXRoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDnm67lvZXkuI3lrZjlnKggLyDmsqHmnYPpmZDvvJror5XkuIvkuIDkuKrlgJnpgIkgKi9cbiAgICB9XG4gIH1cbiAgaWYgKCFyYXcpIHJldHVybiBbXTtcbiAgbGV0IGl0ZW1zOiB1bmtub3duO1xuICB0cnkge1xuICAgIGl0ZW1zID0gKEpTT04ucGFyc2UocmF3KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik/Lml0ZW1zO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gW107XG4gIH1cbiAgaWYgKCFBcnJheS5pc0FycmF5KGl0ZW1zKSkgcmV0dXJuIFtdO1xuICBjb25zdCBjdXRvZmYgPSBEYXRlLm5vdygpIC0gTWF0aC5tYXgoMSwgZGF5cykgKiA4NjQwMDAwMDtcbiAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xuICBjb25zdCB0b2RheVN0YXJ0ID0gbmV3IERhdGUodG9kYXkuZ2V0RnVsbFllYXIoKSwgdG9kYXkuZ2V0TW9udGgoKSwgdG9kYXkuZ2V0RGF0ZSgpKS5nZXRUaW1lKCk7XG5cbiAgY29uc3QgY29sbGVjdGVkOiBBcnJheTx7IHRzOiBudW1iZXI7IGl0ZW06IFBhbmVsVGltZWxpbmVJdGVtIH0+ID0gW107XG4gIGZvciAoY29uc3QgcmF3SXRlbSBvZiBpdGVtcykge1xuICAgIGNvbnN0IGl0ZW0gPSBub3JtYWxpemVJdGVtKHJhd0l0ZW0pO1xuICAgIGlmICghaXRlbSB8fCBpdGVtLnRzIDwgY3V0b2ZmIHx8IGl0ZW0udHMgPD0gYWZ0ZXIpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGV2ID0gbWFwRXZlbnQoaXRlbSk7XG4gICAgaWYgKCFldikgY29udGludWU7XG4gICAgY29uc3QgZG9tYWluSWQgPSBTT1VSQ0VfRE9NQUlOW2l0ZW0uc291cmNlXSB8fCBpdGVtLnNvdXJjZTtcbiAgICBjb25zdCBtZXRhID0gRE9NQUlOU1tkb21haW5JZF0gfHwgeyBuYW1lOiBkb21haW5JZCwgY29sb3I6ICcjOGE4Zjk5Jywgc3ViOiAnJyB9O1xuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShpdGVtLnRzKTtcbiAgICBjb2xsZWN0ZWQucHVzaCh7XG4gICAgICB0czogaXRlbS50cyxcbiAgICAgIGl0ZW06IHtcbiAgICAgICAgZGF5OiBkYXlLZXkoaXRlbS50cykgPT09IGRheUtleSh0b2RheVN0YXJ0KVxuICAgICAgICAgID8gJ+S7iuWkqSdcbiAgICAgICAgICA6IChpdGVtLnRzID49IHRvZGF5U3RhcnQgLSA4NjQwMDAwMCAmJiBpdGVtLnRzIDwgdG9kYXlTdGFydCA/ICfmmKjlpKknIDogYCR7ZC5nZXRNb250aCgpICsgMX3mnIgke2QuZ2V0RGF0ZSgpfeaXpWApLFxuICAgICAgICB0aW1lOiBgJHtwYWQyKGQuZ2V0SG91cnMoKSl9OiR7cGFkMihkLmdldE1pbnV0ZXMoKSl9YCxcbiAgICAgICAgbmFtZTogbWV0YS5uYW1lLFxuICAgICAgICB0aXRsZTogZXYudGV4dCxcbiAgICAgICAgc3ViOiBtZXRhLnN1YixcbiAgICAgICAgY29sb3I6IG1ldGEuY29sb3IsXG4gICAgICAgIGF0OiBpdGVtLnRzLFxuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuICAvLyDooYzkuLrmtYHmjInml7bpl7TljYfluo/okL3nm5jvvJvml7bpl7Tnur/ku47mlrDliLDml6dcbiAgcmV0dXJuIGNvbGxlY3RlZFxuICAgIC5zb3J0KChhLCBiKSA9PiBiLnRzIC0gYS50cylcbiAgICAuc2xpY2UoMCwgbGltaXQpXG4gICAgLm1hcCgoeCkgPT4geC5pdGVtKTtcbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo+acquWuieijheaXtueahOivtOaYjiAvIOWuieijheWwj+eql+OAglxuICpcbiAqIOS6pOS6kuS4jiBieiDpppbpobXjgIzorrDotKbmnKwgLyDlpI3kuaDjgI3pgqPmnaHlpJbpg6jlhaXlj6PkuIDoh7TvvJpcbiAqIOivtOaYjuWug+aYr+S7gOS5iCDihpIg54K544CM5a6J6KOF5bm25omT5byA44CN4oaSIOi1sCBjb21wYW5pb25zLnRzIOeahOWuieijhemTvui3r++8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iVxuICog4oaSIOijheWlveiHquWKqOWQr+eUqCDihpIg5YWz56qXIOKGkiDorqnkvY3lubbmiZPlvIDlroPjgIJcbiAqL1xuaW1wb3J0IHsgTW9kYWwsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIENPTVBBTklPTl9DT0xPUixcbiAgY29tcGFuaW9uUmVwb1VybCxcbiAgaW5zdGFsbENvbXBhbmlvbixcbiAgdHlwZSBDb21wYW5pb25TcGVjLFxufSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEluc3RhbGxNb2RhbE9wdGlvbnMge1xuICBhcHA6IEFwcDtcbiAgc3BlYzogQ29tcGFuaW9uU3BlYztcbiAgLyoqIOWNiuijhe+8iOebruW9leWcqOOAgW1hbmlmZXN0IOivu+S4jeWHuu+8ie+8muaMiemSruaUueOAjOmHjeaWsOWuieijheOAjSAqL1xuICBicm9rZW4/OiBib29sZWFuO1xuICAvKiog6KOF5aW95bm25ZCv55So5ZCO6LCD55So77ya6LCD55So5pa56LSf6LSj6K6p5L2N77yI5pS26LW36aaW6aG177yJ5bm25omT5byA5a+55pa5ICovXG4gIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIENvbXBhbmlvbkluc3RhbGxNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBzcGVjOiBDb21wYW5pb25TcGVjO1xuICBwcml2YXRlIGJyb2tlbjogYm9vbGVhbjtcbiAgcHJpdmF0ZSBvbkluc3RhbGxlZDogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIHByaXZhdGUgYnVzeSA9IGZhbHNlO1xuICBwcml2YXRlIHN0YWdlRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpbnN0YWxsQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGF0ZXJCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3Iob3B0czogSW5zdGFsbE1vZGFsT3B0aW9ucykge1xuICAgIHN1cGVyKG9wdHMuYXBwKTtcbiAgICB0aGlzLnNwZWMgPSBvcHRzLnNwZWM7XG4gICAgdGhpcy5icm9rZW4gPSAhIW9wdHMuYnJva2VuO1xuICAgIHRoaXMub25JbnN0YWxsZWQgPSBvcHRzLm9uSW5zdGFsbGVkO1xuICB9XG5cbiAgb25PcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVudEVsLCBtb2RhbEVsLCB0aXRsZUVsIH0gPSB0aGlzO1xuICAgIG1vZGFsRWwuYWRkQ2xhc3MoJ2J6LWhvbWUtaW5zdGFsbC1tb2RhbCcpO1xuICAgIC8vIOagh+mimOWPqueVmeWcqOWGheWuueWMuueahCBoZXJvIOmHjO+8iOS4jiBieiDpppbpobXnmoTlronoo4XlsI/nqpflkIzniYjlvI/vvInvvIzljp/nlJ/moIfpopjmoI/kuI3ph43lpI3mmL7npLpcbiAgICB0aXRsZUVsPy5hZGRDbGFzcygnYnotaG9tZS1tb2RhbC10aXRsZS1oaWRkZW4nKTtcbiAgICBjb250ZW50RWwuZW1wdHkoKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtZXh0Jyk7XG4gICAgY29udGVudEVsLnN0eWxlLnNldFByb3BlcnR5KCctLWh4LWFjY2VudC1iYXNlJywgQ09NUEFOSU9OX0NPTE9SW3RoaXMuc3BlYy5pZF0gfHwgJyM1ZjdmNTcnKTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5aS06YOo77ya5Zu+5qCHICsg5ZCN5a2XIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBoZXJvID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtaGVybycpO1xuICAgIGNvbnN0IGljb25Cb3ggPSBoZXJvLmNyZWF0ZVNwYW4oJ2J6LWhvbWUtZXh0LWljJyk7XG4gICAgc2V0SWNvbihpY29uQm94LCB0aGlzLnNwZWMuaWNvbik7XG4gICAgY29uc3QgbWV0YSA9IGhlcm8uY3JlYXRlRGl2KCdiei1ob21lLWV4dC1tZXRhJyk7XG4gICAgbWV0YS5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWV4dC10aXRsZScsIHRleHQ6IHRoaXMuc3BlYy5lbnRyeU5hbWUgfSk7XG4gICAgbWV0YS5jcmVhdGVEaXYoe1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtc3ViJyxcbiAgICAgIHRleHQ6IGAke3RoaXMuc3BlYy5uYW1lfSDCtyDni6znq4vmj5Lku7Yke3RoaXMuYnJva2VuID8gJyDCtyDlronoo4XkuI3lrozmlbTvvIzph43oo4XkuIDkuIsnIDogJyd9YCxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5o+P6L+w5LiO6K+05piOIC0tLS0tLS0tLS0gKi9cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IGNsczogJ2J6LWhvbWUtZXh0LWRlc2MnLCB0ZXh0OiBjb21wYW5pb25EZXNjKHRoaXMuc3BlYykgfSk7XG4gICAgY29udGVudEVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtbm90ZScsXG4gICAgICB0ZXh0OiAn5bey5ZyoIE9ic2lkaWFuIOekvuWMuuaPkuS7tuW4guWcuuS4iuaetuOAguS4jeeUqOi3s+WHuuWOu+aJvu+8mueCueS4i+mdoueahOaMiemSruWwseS8muijheWlveOAgeiHquWKqOWQr+eUqOW5tuaJk+W8gOOAgicsXG4gICAgfSk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOmYtuauteaPkOekuu+8iOWuieijheaXtuaJjeWHuueOsO+8iSAtLS0tLS0tLS0tICovXG4gICAgdGhpcy5zdGFnZUVsID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtc3RhZ2UnKTtcbiAgICB0aGlzLnN0YWdlRWwuaGlkZGVuID0gdHJ1ZTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5Yqo5L2cIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtYWN0aW9ucycpO1xuICAgIHRoaXMucmVwb0J0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgY2xzOiAnYnotaG9tZS1leHQtcmVwbycsIHRleHQ6ICdHaXRIdWInIH0pO1xuICAgIHRoaXMucmVwb0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgYWN0aW9ucy5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1leHQtc3BhY2VyJyB9KTtcbiAgICB0aGlzLmxhdGVyQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1sYXRlcicsIHRleHQ6ICfnqI3lkI4nIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4udHlwZSA9ICdidXR0b24nO1xuICAgIHRoaXMuaW5zdGFsbEJ0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LWluc3RhbGwnLFxuICAgICAgdGV4dDogdGhpcy5icm9rZW4gPyAn6YeN5paw5a6J6KOF5bm25omT5byAJyA6ICflronoo4XlubbmiZPlvIAnLFxuICAgIH0pO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi50eXBlID0gJ2J1dHRvbic7XG5cbiAgICB0aGlzLmluc3RhbGxCdG4ub25jbGljayA9ICgpID0+IHZvaWQgdGhpcy5kb0luc3RhbGwoKTtcbiAgICB0aGlzLmxhdGVyQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5yZXBvQnRuLm9uY2xpY2sgPSAoKSA9PiB3aW5kb3cub3Blbihjb21wYW5pb25SZXBvVXJsKHRoaXMuc3BlYyksICdfYmxhbmsnKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U3RhZ2UodGV4dDogc3RyaW5nLCB0b25lOiAnaW5mbycgfCAnd2FybicgfCAnYmFkJyA9ICdpbmZvJyk6IHZvaWQge1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLnN0YWdlRWwuc2V0VGV4dCh0ZXh0KTtcbiAgICB0aGlzLnN0YWdlRWwudG9nZ2xlQ2xhc3MoJ2lzLXdhcm4nLCB0b25lID09PSAnd2FybicpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtYmFkJywgdG9uZSA9PT0gJ2JhZCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0luc3RhbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMuYnVzeSkgcmV0dXJuO1xuICAgIHRoaXMuYnVzeSA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlcG9CdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflronoo4XkuK3igKYnKTtcbiAgICB0aGlzLnNldFN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgaW5zdGFsbENvbXBhbmlvbih0aGlzLmFwcCwgdGhpcy5zcGVjLCB7XG4gICAgICAgIG9uU3RhZ2U6ICh0ZXh0KSA9PiB0aGlzLnNldFN0YWdlKHRleHQpLFxuICAgICAgfSk7XG4gICAgICBpZiAoIXJlc3VsdC5lbmFibGVkKSB7XG4gICAgICAgIC8vIOS4ieS7tuWll+W3suiQveebmO+8jOWPquaYr+ayoeiDveiHquWKqOWQr+eUqO+8muivtOa4heWOu+WTquW8gO+8jOWIq+aKiuOAjOijheWlveS6huOAjeivtOaIkOOAjOijheWksei0peOAjVxuICAgICAgICB0aGlzLnNldFN0YWdlKGDlt7Loo4Xlpb0gJHtyZXN1bHQudmVyc2lvbn3vvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGAsICd3YXJuJyk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflrozmiJAnKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdGhpcy5jbG9zZSgpO1xuICAgICAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuYnVzeSA9IGZhbHNlO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNldFN0YWdlKCflt7Loo4Xlpb3vvIzmraPlnKjmiZPlvIDigKYnKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIGF3YWl0IHRoaXMub25JbnN0YWxsZWQoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gU3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKTtcbiAgICAgIHRoaXMuc2V0U3RhZ2UoYOWuieijheWksei0pe+8miR7bWVzc2FnZX1gLCAnYmFkJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn6YeN6K+VJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgfVxuICB9XG59XG5cbi8qIEdpdEh1YiBBYm91dCDnmoTkuK3mlofljp/mlofvvIjkuI4gYnog6aaW6aG15YWl5Y+j5ZCM5rqQ77yMMjAyNi0xMi0wMSDlr7nov4fvvIkgKi9cbmZ1bmN0aW9uIGNvbXBhbmlvbkRlc2Moc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHN3aXRjaCAoc3BlYy5pZCkge1xuICAgIGNhc2UgJ2J6LXJlYWRlcic6XG4gICAgICByZXR1cm4gJ+aKiiBPYnNpZGlhbiDlj5jmiJDkuIDkuKrog73or7vkuabnmoTlnLDmlrnjgILmoYzpnaLnq68gKyDnp7vliqjnq6/jgIHlpJrmoLzlvI/vvIjljIXmi6wgUERG77yM5ryr55S777yJ77yMJ1xuICAgICAgICArICflpJror63oqIDjgIFBSSDplJrlrprov73pl64gLyDlhajkuabpl67nrZQgLyDor63kuYnmkJzntKIgLyDnn6Xor4blupPjgIHnprvnur/lkKzkuabjgIHlj4zpk77vvIznu5/orqHvvIzmlbDmja7lhajpg6jmnKzlnLDjgIInO1xuICAgIGNhc2UgJ2J6LXJldmlldyc6XG4gICAgICByZXR1cm4gJ2J6IHJldmlldyDmiorliLbljaHjgIHmlbTljaHkuqTnu5kgQUnvvIzorqnkvaDkuJPms6jpmIXor7vkuI7lpI3kuaDjgIInXG4gICAgICAgICsgJ+WGhee9riBGU1JTIOmXtOmalOmHjeWkjeeul+azle+8jOS+neaNruiusOW/hueos+WumuaAp+WKqOaAgeaOkuacn++8jOW5tuaMieS9oOeahOWkjeS5oOiusOW9leiHqumAguW6lOaLn+WQiOWPguaVsOOAgidcbiAgICAgICAgKyAn55So5pu05bCR55qE5aSN5Lmg5qyh5pWw77yM6K6w5b6X5pu054mi44CCJztcbiAgICBjYXNlICdiei1iaWxsJzpcbiAgICAgIHJldHVybiAnQUkg6K6w6LSm5pys77yM5pu05b+r44CB5pu05YeG77yM5pu05oeC5L2g44CC6K6k5ZWG5oi344CB5qCH5rOo5YiG5q2n44CB57uZ5bu66K6u44CB5oiq5Zu+6YCf6K6w77yMJ1xuICAgICAgICArICfmlLbmlK/jgIHliIbnsbvjgIHorqLpmIXkuI7lvILluLjlhajmjozmj6HjgIInO1xuICAgIGRlZmF1bHQ6XG4gICAgICByZXR1cm4gc3BlYy5kZXNjO1xuICB9XG59XG4iLCAiLyoqXG4gKiDmt7vliqDlhaXlj6PvvJrnrJTorrAgLyDmlofku7YgLyDlm77niYcgLyDop4bpopEgLyDpn7PpopEgLyDpk77mjqUgLyDohJrmnKwgLyDlkb3ku6TjgIJcbiAqIOaWh+S7tuS7juW6k+WGhemAie+8jOmTvuaOpeWPquaUtuWuieWFqOWNj+iuru+8jOiEmuacrOWPquaUtiAuanPjgIJcbiAqL1xuaW1wb3J0IHtcbiAgQXBwLFxuICBGdXp6eVN1Z2dlc3RNb2RhbCxcbiAgTW9kYWwsXG4gIFNldHRpbmcsXG4gIFRGaWxlLFxuICB0eXBlIFRleHRDb21wb25lbnQsXG59IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7XG4gIFRBUkdFVF9MQUJFTCxcbiAgaW5mZXJUYXJnZXRLaW5kLFxuICBpc1NhZmVFeHRlcm5hbFVybCxcbiAgbmFtZUZyb21QYXRoLFxufSBmcm9tICcuL3RhcmdldHMnO1xuXG5jb25zdCBGSUxFX0tJTkRTOiBFbnRyeVRhcmdldEtpbmRbXSA9IFsnbm90ZScsICdmaWxlJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2F1ZGlvJywgJ3NjcmlwdCddO1xuXG5leHBvcnQgY2xhc3MgRmlsZVN1Z2dlc3RNb2RhbCBleHRlbmRzIEZ1enp5U3VnZ2VzdE1vZGFsPFRGaWxlPiB7XG4gIHByaXZhdGUgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vbkNob29zZSA9IG9uQ2hvb3NlO1xuICAgIHRoaXMuc2V0UGxhY2Vob2xkZXIoJ+mAieS4gOS4quW6k+WGheaWh+S7tuKApicpO1xuICB9XG5cbiAgZ2V0SXRlbXMoKTogVEZpbGVbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcbiAgICAgIC5zbGljZSgpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYS5wYXRoLmxvY2FsZUNvbXBhcmUoYi5wYXRoLCAnemgtSGFucy1DTicpKTtcbiAgfVxuXG4gIGdldEl0ZW1UZXh0KGZpbGU6IFRGaWxlKTogc3RyaW5nIHtcbiAgICByZXR1cm4gZmlsZS5wYXRoO1xuICB9XG5cbiAgb25DaG9vc2VJdGVtKGZpbGU6IFRGaWxlKTogdm9pZCB7XG4gICAgdGhpcy5vbkNob29zZShmaWxlKTtcbiAgfVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFkZEVudHJ5UHJlc2V0IHtcbiAgbmFtZT86IHN0cmluZztcbiAgcGF0aD86IHN0cmluZztcbiAgdXJsPzogc3RyaW5nO1xuICBraW5kPzogRW50cnlUYXJnZXRLaW5kO1xufVxuXG5leHBvcnQgY2xhc3MgQWRkRW50cnlNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0O1xuICBwcml2YXRlIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgcHJpdmF0ZSBwYXRoVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSB1cmxWYWx1ZSA9ICcnO1xuICBwcml2YXRlIG5hbWVWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGljb25WYWx1ZSA9ICcnO1xuICBwcml2YXRlIGRlc2NWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGxhc3RLaW5kOiBFbnRyeVRhcmdldEtpbmQ7XG5cbiAgcHJpdmF0ZSB0YXJnZXRTZXR0aW5nITogU2V0dGluZztcbiAgcHJpdmF0ZSB0YXJnZXRJbnB1dCE6IFRleHRDb21wb25lbnQ7XG4gIHByaXZhdGUgYnJvd3NlQnV0dG9uOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcmlwdEhpbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0ID0ge30sIG9uQWRkZWQ/OiAoKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnByZXNldCA9IHByZXNldDtcbiAgICB0aGlzLm9uQWRkZWQgPSBvbkFkZGVkO1xuICAgIHRoaXMucGF0aFZhbHVlID0gcHJlc2V0LnBhdGggfHwgJyc7XG4gICAgdGhpcy51cmxWYWx1ZSA9IHByZXNldC51cmwgfHwgJyc7XG4gICAgdGhpcy5uYW1lVmFsdWUgPSBwcmVzZXQubmFtZSB8fCAnJztcbiAgICB0aGlzLmtpbmQgPSBwcmVzZXQua2luZCB8fCAocHJlc2V0LnVybCA/ICdsaW5rJyA6IChwcmVzZXQucGF0aCA/IGluZmVyVGFyZ2V0S2luZChwcmVzZXQucGF0aCkgOiAnbm90ZScpKTtcbiAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkFkZGVkPzogKCkgPT4gdm9pZDtcblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgdGhpcy50aXRsZUVsLnNldFRleHQoJ+a3u+WKoOWIsCBieiBob21lJyk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWFkZC1lbnRyeScpO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuc2V0RGVzYygn6Z2i5p2/6YeM5pi+56S655qE5ZCN5a2XJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG4gICAgICAgIHRleHQuc2V0UGxhY2Vob2xkZXIoJ+avlOWmgu+8mumhueebrueslOiusCcpLnNldFZhbHVlKHRoaXMubmFtZVZhbHVlKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIHRoaXMubmFtZVZhbHVlID0gdjtcbiAgICAgICAgfSk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn57G75Z6LJylcbiAgICAgIC5zZXREZXNjKCfmlofku7bnsbvlhaXlj6PkvJrmjInnsbvlnovnu5nlm77moIflkozpopzoibInKVxuICAgICAgLmFkZERyb3Bkb3duKChkZCkgPT4ge1xuICAgICAgICBmb3IgKGNvbnN0IGtpbmQgb2YgWydub3RlJywgJ2ZpbGUnLCAnaW1hZ2UnLCAndmlkZW8nLCAnYXVkaW8nLCAnbGluaycsICdzY3JpcHQnLCAnY29tbWFuZCddIGFzIEVudHJ5VGFyZ2V0S2luZFtdKSB7XG4gICAgICAgICAgZGQuYWRkT3B0aW9uKGtpbmQsIFRBUkdFVF9MQUJFTFtraW5kXSk7XG4gICAgICAgIH1cbiAgICAgICAgZGQuc2V0VmFsdWUodGhpcy5raW5kKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIC8vIOaNouexu+Wei+WJjeaKiuW9k+WJjei+k+WFpeWtmOWbnuWvueW6lOanveS9je+8jOWIq+aKiui3r+W+hOWGmei/myBVUkxcbiAgICAgICAgICBpZiAodGhpcy5sYXN0S2luZCA9PT0gJ2xpbmsnKSB0aGlzLnVybFZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpO1xuICAgICAgICAgIGVsc2UgdGhpcy5wYXRoVmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCk7XG4gICAgICAgICAgdGhpcy5raW5kID0gdiBhcyBFbnRyeVRhcmdldEtpbmQ7XG4gICAgICAgICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgICAgICAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIHRoaXMudGFyZ2V0U2V0dGluZyA9IG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCfnm67moIcnKVxuICAgICAgLnNldERlc2MoJ+W6k+WGheaWh+S7tui3r+W+hCAvIOWklumDqOmTvuaOpSAvIOWRveS7pCBpZCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLnRhcmdldElucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnRUYXJnZXRWYWx1ZSgpKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdsaW5rJykgdGhpcy51cmxWYWx1ZSA9IHY7XG4gICAgICAgICAgZWxzZSB0aGlzLnBhdGhWYWx1ZSA9IHY7XG4gICAgICAgIH0pO1xuICAgICAgfSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4ge1xuICAgICAgICB0aGlzLmJyb3dzZUJ1dHRvbiA9IGJ0bi5idXR0b25FbDtcbiAgICAgICAgYnRuLnNldEJ1dHRvblRleHQoJ+mAieaLqeaWh+S7ticpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgICAgICAgdGhpcy5wYXRoVmFsdWUgPSBmaWxlLnBhdGg7XG4gICAgICAgICAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICAgICAgICAgICAgdGhpcy50YXJnZXRJbnB1dC5zZXRWYWx1ZShmaWxlLnBhdGgpO1xuICAgICAgICAgICAgaWYgKCF0aGlzLm5hbWVWYWx1ZS50cmltKCkpIHtcbiAgICAgICAgICAgICAgdGhpcy5uYW1lVmFsdWUgPSBuYW1lRnJvbVBhdGgoZmlsZS5wYXRoKTtcbiAgICAgICAgICAgICAgaWYgKHRoaXMubmFtZUlucHV0KSB0aGlzLm5hbWVJbnB1dC52YWx1ZSA9IHRoaXMubmFtZVZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflm77moIcnKVxuICAgICAgLnNldERlc2MoJ2x1Y2lkZSDlm77moIflkI3vvJvnlZnnqbrmjInnsbvlnovoh6rliqgnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ2ZpbGUtdGV4dCcpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuaWNvblZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5Ymv5qCH6aKYJylcbiAgICAgIC5zZXREZXNjKCflj6/pgInvvJvnlZnnqbrmmL7npLrmlofku7bot6/lvoQgLyDpk77mjqUnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ+S4gOWPpeivneivtOaYjicpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuZGVzY1ZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICB0aGlzLnNjcmlwdEhpbnQgPSBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWZvcm0taGludCcsXG4gICAgICB0ZXh0OiAn6ISa5pys5YWl5Y+j5Lya5Zyo54K55Ye75pe25omn6KGMIC5qcyDmlofku7bvvIzog73orr/pl64gT2JzaWRpYW4gQVBJIOS4juacrOacuuaWh+S7tu+8m+WPqua3u+WKoOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgfSk7XG5cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZm9ybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc3VibWl0ID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5re75YqgJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc3VibWl0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3Qgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcbiAgICAgICAgbmFtZTogdGhpcy5uYW1lVmFsdWUsXG4gICAgICAgIGtpbmQ6IHRoaXMua2luZCxcbiAgICAgICAgcGF0aDogdGhpcy5raW5kID09PSAnbGluaycgPyB1bmRlZmluZWQgOiB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpLFxuICAgICAgICB1cmw6IHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKSA6IHVuZGVmaW5lZCxcbiAgICAgICAgaWNvbjogdGhpcy5pY29uVmFsdWUgfHwgdW5kZWZpbmVkLFxuICAgICAgICBkZXNjOiB0aGlzLmRlc2NWYWx1ZSB8fCB1bmRlZmluZWQsXG4gICAgICB9KTtcbiAgICAgIGlmIChvaykge1xuICAgICAgICB0aGlzLm9uQWRkZWQ/LigpO1xuICAgICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm5hbWVJbnB1dCA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCcuYnotaG9tZS1hZGQtZW50cnkgaW5wdXQnKTtcbiAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgbmFtZUlucHV0OiBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50VGFyZ2V0VmFsdWUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5raW5kID09PSAnbGluaycgPyB0aGlzLnVybFZhbHVlIDogdGhpcy5wYXRoVmFsdWU7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUYXJnZXQoKTogdm9pZCB7XG4gICAgY29uc3QgaXNMaW5rID0gdGhpcy5raW5kID09PSAnbGluayc7XG4gICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldE5hbWUoaXNMaW5rID8gJ+mTvuaOpScgOiB0aGlzLmtpbmQgPT09ICdjb21tYW5kJyA/ICflkb3ku6QgaWQnIDogJ+aWh+S7tui3r+W+hCcpO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0UGxhY2Vob2xkZXIoXG4gICAgICBpc0xpbmsgPyAnaHR0cHM6Ly/igKYnIDogdGhpcy5raW5kID09PSAnY29tbWFuZCcgPyAncGx1Z2luLWlkOmNvbW1hbmQtaWQnIDogJ+eslOiusC/pobnnm64v5paH5Lu2Lm1kJyxcbiAgICApO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0VmFsdWUodGhpcy5jdXJyZW50VGFyZ2V0VmFsdWUoKSk7XG4gICAgaWYgKHRoaXMuYnJvd3NlQnV0dG9uKSB7XG4gICAgICB0aGlzLmJyb3dzZUJ1dHRvbi5zdHlsZS5kaXNwbGF5ID0gRklMRV9LSU5EUy5pbmNsdWRlcyh0aGlzLmtpbmQpID8gJycgOiAnbm9uZSc7XG4gICAgfVxuICAgIGlmICh0aGlzLnNjcmlwdEhpbnQpIHtcbiAgICAgIHRoaXMuc2NyaXB0SGludC5zdHlsZS5kaXNwbGF5ID0gdGhpcy5raW5kID09PSAnc2NyaXB0JyA/ICcnIDogJ25vbmUnO1xuICAgIH1cbiAgICBpZiAoaXNMaW5rKSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCk7XG4gICAgICBpZiAodmFsdWUgJiYgIWlzU2FmZUV4dGVybmFsVXJsKHZhbHVlKSkge1xuICAgICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+WklumDqOmTvuaOpScpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCdPYnNpZGlhbiDlkb3ku6QgaWTvvIzmr5TlpoIgd29ya3NwYWNlOnNwbGl0LXJpZ2h0Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflupPlhoXmlofku7bot6/lvoTvvJvkuZ/lj6/ku6Xngrnlj7PkvqfpgInmi6knKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvKipcbiAqIOWNleS7vemdouadv+WJr+acrOeahOWFpeWPo+WLvumAie+8mumakOiXj+WPquW9seWTjeW9k+WJjeWJr+acrO+8jOWIq+eahOWJr+acrOS7jeaMieiHquW3seeahOa4heWNleaYvuekuuOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsLCBTZXR0aW5nIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcblxuZXhwb3J0IGNsYXNzIENvcHlFbnRyaWVzTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgb25DaGFuZ2VkPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBsaXN0RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb3VudEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlsdGVyID0gJyc7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZywgb25DaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5vbkNoYW5nZWQgPSBvbkNoYW5nZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dChg6YWN572u5YWl5Y+jIMK3ICR7bmFtZX1gKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29weS1lbnRyaWVzJyk7XG5cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICB0ZXh0OiAn5Yu+6YCJ5Zyo6L+Z5Lu96Z2i5p2/6YeM5pi+56S655qE5YWl5Y+j44CC6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvb2xzID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZW50cmllcy10b29scycgfSk7XG4gICAgY29uc3Qgc2VhcmNoID0gdG9vbHMuY3JlYXRlRWwoJ2lucHV0Jywge1xuICAgICAgdHlwZTogJ3NlYXJjaCcsXG4gICAgICBwbGFjZWhvbGRlcjogJ+etm+mAieWFpeWPo+KApicsXG4gICAgICBjbHM6ICdiei1ob21lLWVudHJpZXMtc2VhcmNoJyxcbiAgICB9KTtcbiAgICBzZWFyY2guYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZpbHRlciA9IHNlYXJjaC52YWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGFsbEJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajpgIknIH0pO1xuICAgIGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGx1Z2luLnJlc2V0Q29weUVudHJpZXModGhpcy5jb3B5SWQpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3Qgbm9uZUJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajkuI3pgIknIH0pO1xuICAgIG5vbmVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsKSB0aGlzLnBsdWdpbi5zZXRDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkLCB0cnVlKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuY291bnRFbCA9IHRvb2xzLmNyZWF0ZUVsKCdzcGFuJywgeyBjbHM6ICdiei1ob21lLWVudHJpZXMtY291bnQnIH0pO1xuXG4gICAgdGhpcy5saXN0RWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLWxpc3QnIH0pO1xuICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMub25DaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGlzdCgpOiB2b2lkIHtcbiAgICB0aGlzLmxpc3RFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGNvbnN0IHNob3duID0gYWxsLmZpbHRlcigoZW50cnkpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWx0ZXIpIHJldHVybiB0cnVlO1xuICAgICAgY29uc3QgaGF5ID0gYCR7ZW50cnkubmFtZX0gJHtlbnRyeS5pZH0gJHtlbnRyeS5kZXNjIHx8ICcnfWAudG9Mb3dlckNhc2UoKTtcbiAgICAgIHJldHVybiBoYXkuaW5jbHVkZXModGhpcy5maWx0ZXIpO1xuICAgIH0pO1xuICAgIGNvbnN0IHZpc2libGVDb3VudCA9IGFsbC5maWx0ZXIoKGUpID0+ICF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCkpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50RWwuc2V0VGV4dChg5pi+56S6ICR7dmlzaWJsZUNvdW50fSAvICR7YWxsLmxlbmd0aH1gKTtcblxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICB0aGlzLmxpc3RFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+ayoeacieWMuemFjeeahOWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZm9yIChjb25zdCBlbnRyeSBvZiBzaG93bikgdGhpcy5yZW5kZXJSb3coZW50cnkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3coZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGNvbnN0IGtpbmQgPSB0YXJnZXQgPyBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdIDogJyc7XG4gICAgY29uc3QgcGFydHMgPSBbdGFyZ2V0Py5wYXRoLCB0YXJnZXQ/LnVybCwgZW50cnkuZGVzY10uZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdO1xuICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKHRoaXMubGlzdEVsKVxuICAgICAgLnNldE5hbWUoZW50cnkubmFtZSlcbiAgICAgIC5zZXREZXNjKFtraW5kLCBlbnRyeS5vd25lciB8fCAnJywgcGFydHNbMF0gfHwgJyddLmZpbHRlcihCb29sZWFuKS5qb2luKCcgwrcgJykpO1xuICAgIHJvdy5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4ge1xuICAgICAgdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkKSlcbiAgICAgICAgLm9uQ2hhbmdlKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsICF2YWx1ZSk7XG4gICAgICAgICAgY29uc3QgY291bnQgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKVxuICAgICAgICAgICAgLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHtjb3VudH0gLyAke3RoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aH1gKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBV0EsSUFBQUEsb0JBQXNDOzs7QUNVL0IsSUFBTSxrQkFBMEM7QUFBQSxFQUNyRCxhQUFhO0FBQUEsRUFDYixhQUFhO0FBQUEsRUFDYixXQUFXO0FBQ2I7QUFFTyxJQUFNLGdCQUE0QztBQUFBLEVBQ3ZELGlCQUFpQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDNUQsZ0JBQWdCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUMzRCxrQkFBa0IsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQzVELG9CQUFvQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDL0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUNoRSxvQkFBb0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQy9ELGtCQUFrQixFQUFFLE1BQU0sTUFBTSxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDN0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNqRSxxQkFBcUIsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2hFLHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDakUsdUJBQXVCLEVBQUUsTUFBTSxRQUFRLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNwRSxzQkFBc0IsRUFBRSxNQUFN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QUssS0FBSyxTQUFTLEtBQUssSUFBSSxFQUFFLE1BQU0sQ0FBQyxNQUFNLFFBQVEsTUFBTSxvQkFBb0IsQ0FBQyxDQUFDO0FBQUEsRUFDakY7QUFBQTtBQUFBLEVBSVEsZ0JBQXNCO0FBQzVCLFVBQU0sU0FBdUI7QUFBQSxNQUMzQixTQUFTO0FBQUEsTUFDVCxVQUFVLENBQUMsVUFBdUI7QUFDaEMsYUFBSyxTQUFTLFNBQVMsS0FBSztBQUM1QixhQUFLLFVBQVU7QUFBQSxNQUNqQjtBQUFBLE1BQ0EsWUFBWSxDQUFDLE9BQWU7QUFDMUIsYUFBSyxTQUFTLFdBQVcsRUFBRTtBQUMzQixhQUFLLFVBQVU7QUFBQSxNQUNqQjtBQUFBLE1BQ0EsaUJBQWlCLENBQUMsVUFBa0I7QUFDbEMsYUFBSyxTQUFTLGtCQUFrQixLQUFLO0FBQ3JDLGFBQUssVUFBVTtBQUFBLE1BQ2pCO0FBQUEsTUFDQSxNQUFNLE1BQU0sS0FBSyxTQUFTLEtBQUs7QUFBQSxNQUMvQixNQUFNLE1BQUc7QUF0dkNmO0FBc3ZDa0IsMEJBQUssY0FBYyxNQUFuQixtQkFBc0IsS0FBSztBQUFBO0FBQUEsSUFDekM7QUFDQSxJQUFDLE9BQThDLFVBQVUsSUFBSTtBQUFBLEVBQy9EO0FBQ0Y7QUFTQSxTQUFTLGFBQWEsS0FBYyxJQUFxQjtBQW53Q3pEO0FBb3dDRSxRQUFNLFlBQVksZ0NBQXFDLGFBQXJDLG1CQUErQztBQUNqRSxTQUFPLENBQUMsQ0FBQyxZQUFZLE9BQU8sVUFBVSxlQUFlLEtBQUssVUFBVSxFQUFFO0FBQ3hFO0FBRUEsU0FBUyxNQUFNLElBQTJCO0FBQ3hDLFNBQU8sSUFBSSxRQUFRLENBQUMsWUFBWSxXQUFXLFNBQVMsRUFBRSxDQUFDO0FBQ3pEO0FBRUEsZUFBZSxlQUFlLEtBQWMsSUFBWSxXQUFxQztBQUMzRixRQUFNLFdBQVcsS0FBSyxJQUFJLElBQUk7QUFDOUIsS0FBRztBQUNELFFBQUksYUFBYSxLQUFLLEVBQUUsRUFBRyxRQUFPO0FBQ2xDLFVBQU0sTUFBTSxHQUFHO0FBQUEsRUFDakIsU0FBUyxLQUFLLElBQUksSUFBSTtBQUN0QixTQUFPLGFBQWEsS0FBSyxFQUFFO0FBQzdCOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiZSIsICJfYSIsICJfYiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgInNpemUiLCAiZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgInRleHQiLCAidmVyc2lvbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiU1BMSVRfS0VZIiwgImVzY2FwZUh0bWwiLCAiaWNvbiIsICJwYWQyIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgIl9hIiwgImUiXQp9Cg==

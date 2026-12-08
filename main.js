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
  "file-text": '<path d="M5.2 3.4h5.9l3.9 3.9v9.4a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1Z"/><path d="M11 3.4v4h4"/><path d="M7 10.6h6M7 13.2h4.2"/>',
  music: '<path d="M8.2 14.6V6.2l6.2-1.4v8.4"/><circle cx="6.4" cy="14.8" r="1.7"/><circle cx="12.6" cy="13.2" r="1.7"/>',
  "square-terminal": '<rect x="3.4" y="4.2" width="13.2" height="11.6" rx="2.2"/><path d="M6.6 8.2l2 1.9-2 1.9M10.6 12.2h3.2"/>',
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
function dayKeyOf(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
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
    /** 周历选中的日期 key（YYYY-MM-DD）；null = 今天（不过滤） */
    this.selectedDay = null;
    /** 入口列本地过滤词 */
    this.entryQuery = "";
    /** 不可见期间被标脏：下次显示时整份重画 */
    this.dirty = false;
    this.formMenu = null;
    this.formMenuTrigger = null;
    this.onDocClick = (e) => this.handleDocClick(e);
    this.onDocKey = (e) => this.handleDocKey(e);
    this.onSplitMove = (e) => this.queueSplitFrame(e);
    this.onSplitUp = () => this.endSplitDrag();
    this.splitBody = null;
    this.splitCache = null;
    this.onResize = () => this.refreshScrollHints();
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
  /** 不可见副本只标脏：show 流程里宿主会再调一次 render() */
  markDirty() {
    this.dirty = true;
  }
  destroy() {
    var _a, _b, _c;
    this.closeFormMenu();
    this.endSplitDrag();
    window.removeEventListener("resize", this.onResize);
    (_b = (_a = this.api).destroy) == null ? void 0 : _b.call(_a);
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
    var _a;
    this.copyName = name;
    const menuCopy = (_a = this.formMenu) == null ? void 0 : _a.querySelector(".bzhm-fmenu-copy");
    if (menuCopy) {
      menuCopy.title = name;
      menuCopy.replaceChildren(name);
    }
  }
  /* ---------------- 分块重渲染 ---------------- */
  /** 整份重画：入口 + 时间线 + meta。宿主 show 流程调用 */
  render() {
    const root = this.root;
    if (!root) return;
    this.dirty = false;
    this.renderEntries();
    this.renderTimeline();
    this.renderMeta();
  }
  /** 只重画入口列（注册表 / 显隐 / 顺序 / 徽章状态变化） */
  renderEntries() {
    const root = this.root;
    const list = root == null ? void 0 : root.querySelector(".bzhm-entries");
    if (!root || !list) return;
    const prevScroll = list.scrollTop;
    const all = this.api.entries();
    const q = this.entryQuery.trim().toLowerCase();
    const visible = q ? all.filter((e) => e.name.toLowerCase().includes(q)) : all;
    if (!visible.length) {
      list.replaceChildren();
      list.innerHTML = this.emptyHtml();
      list.scrollTop = 0;
    } else {
      const existing = /* @__PURE__ */ new Map();
      for (const row of Array.from(list.children)) {
        const id = row.dataset.entryId || "";
        if (id) existing.set(id, row);
      }
      const used = /* @__PURE__ */ new Set();
      const frag = document.createDocumentFragment();
      for (const e of visible) {
        let row = existing.get(e.id);
        if (row) this.updateRow(row, e);
        else {
          row = this.buildRow(e);
          this.updateRow(row, e);
        }
        used.add(e.id);
        frag.appendChild(row);
      }
      for (const [id, row] of existing) if (!used.has(id)) row.remove();
      list.replaceChildren(frag);
      list.scrollTop = prevScroll;
      for (const row of Array.from(list.children)) {
        const rowEl = row;
        const slot = rowEl.querySelector(".bzhm-eic [data-lucide]");
        const entry = visible.find((x) => x.id === rowEl.dataset.entryId);
        if (entry && slot) (0, import_obsidian.setIcon)(slot, slot.dataset.lucide || entry.icon || "box");
      }
    }
    const cnt = root.querySelector('[data-count="entries"]');
    if (cnt) cnt.textContent = pad2(visible.length);
    this.refreshScrollHint(list);
  }
  /** 只重画时间线（行为流 / 打开记录 / 周历筛选变化） */
  renderTimeline() {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const root = this.root;
    const list = root == null ? void 0 : root.querySelector(".bzhm-tl-list");
    if (!root || !list) return;
    const raw = (_f = (_b = (_a = this.api).timeline) == null ? void 0 : _b.call(_a)) != null ? _f : ((_e = (_d = (_c = this.api).recent) == null ? void 0 : _d.call(_c)) != null ? _e : []).map((r) => ({
      time: r.time,
      name: r.entry.name,
      title: "打开",
      sub: r.entry.desc || "最近动作",
      color: r.entry.color
    }));
    const items = this.selectedDay ? raw.filter((it) => it.at !== void 0 && dayKeyOf(it.at) === this.selectedDay) : raw;
    const cnt = root.querySelector("[data-tl-cnt]");
    if (cnt) {
      if (this.selectedDay) {
        const d = /* @__PURE__ */ new Date(`${this.selectedDay}T00:00:00`);
        cnt.textContent = `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} · ${items.length} 件`;
      } else {
        const todayCount = raw.filter((x) => !x.day || x.day === "今天").length;
        cnt.textContent = `今天 ${todayCount} 件`;
      }
    }
    const level = root.querySelector("[data-tl-level]");
    if (level) level.textContent = ((_h = (_g = this.api).timelineLevel) == null ? void 0 : _h.call(_g)) || "L1 · 打开记录";
    if (!items.length) {
      list.replaceChildren();
      list.innerHTML = this.selectedDay ? '<div class="bzhm-tl-empty">这一天没有记录</div>' : '<div class="bzhm-tl-empty">还没有动作</div>';
      list.scrollTop = 0;
    } else {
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
      list.replaceChildren();
      list.innerHTML = html.join("");
      list.scrollTop = this.tlScroll;
    }
    this.refreshScrollHint(root.querySelector(".bzhm-tl-scroll"));
  }
  /** 只重画 meta 行与两处 live dot（动静计数 / 读取状态变化） */
  renderMeta() {
    var _a, _b, _c, _d, _e;
    const root = this.root;
    if (!root) return;
    const hot = (_c = (_b = (_a = this.api).timelineHot) == null ? void 0 : _b.call(_a)) != null ? _c : this.api.entries().filter((e) => {
      var _a2, _b2;
      return ((_b2 = (_a2 = this.api).hot) == null ? void 0 : _b2.call(_a2, e)) === true;
    }).length;
    const err = ((_e = (_d = this.api).timelineError) == null ? void 0 : _e.call(_d)) === true;
    const state = err ? "err" : hot > 0 ? "on" : "off";
    const metaText = root.querySelector("[data-meta-t]");
    if (metaText) metaText.textContent = err ? "动作记录读取失败" : hot > 0 ? `${hot} 个入口今天有动静` : "今天还没有动静";
    this.setLiveDot(root.querySelector("[data-meta-dot]"), state);
    const liveText = root.querySelector("[data-tl-live]");
    if (liveText) liveText.textContent = err ? "读取失败" : hot > 0 ? `${hot} 个入口` : "没有动静";
    this.setLiveDot(root.querySelector("[data-tl-dot]"), state);
  }
  setLiveDot(el, state) {
    if (!el) return;
    el.className = `bzhm-live bzhm-live--${state}`;
  }
  timelineItemHtml(it) {
    const color = it.color || "var(--accent)";
    return `<div class="bzhm-tl-item" style="--c:${escapeAttr(color)}"><span class="bzhm-tl-time">${escapeHtml(it.time)}</span><span class="bzhm-tl-node"><i></i></span><div class="bzhm-tl-main"><div class="bzhm-tl-title"><span class="bzhm-tl-en">${escapeHtml(it.name)}</span> ${escapeHtml(it.title)}</div>` + (it.sub ? `<div class="bzhm-tl-sub">${escapeHtml(it.sub)}</div>` : "") + "</div></div>";
  }
  /* ---------------- 入口行 ---------------- */
  buildRow(e) {
    const row = document.createElement("div");
    row.className = "bzhm-erow";
    row.role = "button";
    row.tabIndex = 0;
    row.dataset.entryId = e.id;
    row.innerHTML = '<span class="bzhm-dot" aria-hidden="true"></span><span class="bzhm-eic" aria-hidden="true"></span><span class="bzhm-enm"></span><span class="bzhm-ect"></span>';
    return row;
  }
  updateRow(row, e) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
    const dim = ((_b = (_a = this.api).dim) == null ? void 0 : _b.call(_a, e)) === true;
    const badge = ((_d = (_c = this.api).badge) == null ? void 0 : _d.call(_c, e)) || "";
    const kind = (_f = (_e = this.api).badgeKind) == null ? void 0 : _f.call(_e, e);
    const action = (_h = (_g = this.api).badgeAction) == null ? void 0 : _h.call(_g, e);
    const hot = ((_j = (_i = this.api).hot) == null ? void 0 : _j.call(_i, e)) === true;
    const color = e.color || "var(--accent)";
    row.classList.toggle("bzhm-erow--dim", dim);
    row.title = e.desc || e.name;
    const dot = row.querySelector(".bzhm-dot");
    dot == null ? void 0 : dot.classList.toggle("bzhm-dot--on", hot);
    const eic = row.querySelector(".bzhm-eic");
    if (eic) {
      eic.style.color = color;
      eic.innerHTML = this.entryIcon(e);
    }
    (_k = row.querySelector(".bzhm-enm")) == null ? void 0 : _k.replaceChildren(e.name);
    const ect = row.querySelector(".bzhm-ect");
    if (ect) {
      ect.className = "bzhm-ect" + (kind === "warn" ? " bzhm-ect--warn" : "") + (kind === "off" ? " bzhm-ect--off" : "");
      const badgeHtml = badge ? `<span class="bzhm-ect-badge">${escapeHtml(badge)}</span>` : "";
      const actHtml = action ? `<span class="bzhm-ect-act">${escapeHtml(action)}</span>` : "";
      ect.innerHTML = badgeHtml + actHtml;
    }
  }
  entryIcon(e) {
    const name = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : "");
    if (name) return icon(name, 17);
    return `<span data-lucide="${escapeAttr(e.icon || "box")}" aria-hidden="true"></span>`;
  }
  emptyHtml() {
    return `<div class="bzhm-empty">
      <span class="bzhm-empty-ic">${brand(20)}</span>
      <span class="bzhm-empty-t">还没有入口</span>
    </div>`;
  }
  /* ---------------- 骨架与事件绑定 ---------------- */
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
              <div class="bzhm-col-acts">
                <button type="button" class="bzhm-icb bzhm-icb-sm" data-search-toggle aria-label="过滤入口" title="过滤入口">${icon("search", 13)}</button>
                <input type="text" class="bzhm-search" data-search-input placeholder="过滤入口" aria-label="按名称过滤入口" hidden>
                <button type="button" class="bzhm-icb bzhm-icb-sm" data-add aria-haspopup="dialog" aria-label="添加入口" title="添加入口">${icon("plus", 13)}</button>
              </div>
            </div>
            <div class="bzhm-entries bzhm-noscroll" aria-label="入口"></div>
            <div class="bzhm-meta">
              <span class="bzhm-live bzhm-live--off" data-meta-dot aria-hidden="true"></span>
              <span class="bzhm-meta-t" data-meta-t>今天还没有动静</span>
            </div>
          </div>
          <div class="bzhm-p-split" role="separator" aria-orientation="vertical" aria-label="分配入口与时间线的宽度" aria-valuemin="20" aria-valuemax="80" aria-valuenow="${pct}" aria-valuetext="入口 ${pct}% · 时间线 ${100 - pct}%" tabindex="0" title="拖动分配两栏宽度 · 双击复位"><i></i></div>
          <div class="bzhm-p-tl">
            <div class="bzhm-tl-card">
              <div class="bzhm-tl-head">
                <span class="bzhm-lbl">时间线</span>
                <span class="bzhm-tl-cnt" data-tl-cnt>今天 0 件</span>
                <span class="bzhm-tl-live"><span class="bzhm-live bzhm-live--off" data-tl-dot aria-hidden="true"></span><span data-tl-live>没有动静</span></span>
              </div>
              <div class="bzhm-tl-scroll bzhm-noscroll"><div class="bzhm-tl-list"></div></div>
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
  bind(root) {
    const list = root.querySelector(".bzhm-entries");
    list == null ? void 0 : list.addEventListener("scroll", () => {
      if (list.clientHeight > 0) this.listScroll = list.scrollTop;
      this.refreshScrollHint(list);
    });
    const tl = root.querySelector(".bzhm-tl-list");
    const tlScroll = root.querySelector(".bzhm-tl-scroll");
    tl == null ? void 0 : tl.addEventListener("scroll", () => {
      if (tl.clientHeight > 0) this.tlScroll = tl.scrollTop;
    });
    tlScroll == null ? void 0 : tlScroll.addEventListener("scroll", () => this.refreshScrollHint(tlScroll));
    window.addEventListener("resize", this.onResize);
    const split = root.querySelector(".bzhm-p-split");
    split == null ? void 0 : split.addEventListener("pointerdown", (e) => this.startSplit(e));
    split == null ? void 0 : split.addEventListener("dblclick", () => this.resetSplit());
    split == null ? void 0 : split.addEventListener("keydown", (e) => this.onSplitKey(e));
    this.applySplit();
    root.querySelectorAll(".bzhm-wk").forEach((el) => {
      el.addEventListener("click", () => this.selectDay(el));
    });
    this.bindSearch(root);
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
  /* ---------------- 入口本地过滤 ---------------- */
  bindSearch(root) {
    const toggle = root.querySelector("[data-search-toggle]");
    const input = root.querySelector("[data-search-input]");
    if (!toggle || !input) return;
    const showInput = (show) => {
      input.hidden = !show;
      toggle.classList.toggle("bzhm-is-on", show);
      if (show) input.focus();
    };
    toggle.addEventListener("click", () => {
      if (input.hidden) {
        showInput(true);
      } else {
        this.entryQuery = "";
        input.value = "";
        showInput(false);
        this.renderEntries();
      }
    });
    input.addEventListener("input", () => {
      this.entryQuery = input.value;
      this.renderEntries();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this.entryQuery = "";
        input.value = "";
        this.renderEntries();
        input.blur();
      }
    });
  }
  /* ---------------- 周历筛选 ---------------- */
  selectDay(el) {
    var _a;
    const key = el.dataset.day || "";
    const todayKey = dayKeyOf(Date.now());
    this.selectedDay = key === todayKey ? null : this.selectedDay === key ? null : key;
    (_a = this.root) == null ? void 0 : _a.querySelectorAll(".bzhm-wk").forEach((x) => {
      const on = this.selectedDay ? x.dataset.day === this.selectedDay : x.dataset.day === todayKey;
      x.classList.toggle("bzhm-wk--sel", on);
      x.setAttribute("aria-pressed", String(on));
    });
    this.renderTimeline();
  }
  /* ---------------- 分割线 ---------------- */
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
    const styles = getComputedStyle(body);
    const padL = parseFloat(styles.paddingLeft) || 0;
    const padR = parseFloat(styles.paddingRight) || 0;
    const rect = body.getBoundingClientRect();
    const content = body.clientWidth - padL - padR;
    this.splitBody = body;
    this.splitCache = { padL, padR, content, left: rect.left, raf: 0, x: e.clientX };
    split.classList.add("bzhm-p-split--drag");
    body.classList.add("bzhm-p-body--splitting");
    document.addEventListener("pointermove", this.onSplitMove);
    document.addEventListener("pointerup", this.onSplitUp);
    document.addEventListener("pointercancel", this.onSplitUp);
    this.queueSplitFrame(e);
  }
  queueSplitFrame(e) {
    if (!this.splitCache) return;
    this.splitCache.x = e.clientX;
    if (this.splitCache.raf) return;
    this.splitCache.raf = requestAnimationFrame(() => this.applySplitDrag());
  }
  applySplitDrag() {
    const cache = this.splitCache;
    if (!cache) return;
    cache.raf = 0;
    const body = this.splitBody;
    if (!body || cache.content <= 0) return;
    const x = cache.x - cache.left - cache.padL;
    const min = 200 / cache.content;
    const max = (cache.content - 240 - 14) / cache.content;
    const next = Math.min(Math.max(x / cache.content, Math.max(min, 0.2)), Math.min(max, 0.8));
    this.split = next;
    this.applySplit();
  }
  endSplitDrag() {
    var _a, _b;
    const body = this.splitBody;
    const split = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-p-split");
    if ((_b = this.splitCache) == null ? void 0 : _b.raf) cancelAnimationFrame(this.splitCache.raf);
    this.splitCache = null;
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
  /* ---------------- 滚动暗示 ---------------- */
  refreshScrollHint(wrap2) {
    if (!wrap2) return;
    wrap2.classList.toggle("bzhm-scroll-more", wrap2.scrollHeight > wrap2.clientHeight + 2);
  }
  refreshScrollHints() {
    var _a, _b, _c, _d;
    this.refreshScrollHint((_b = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-entries")) != null ? _b : null);
    this.refreshScrollHint((_d = (_c = this.root) == null ? void 0 : _c.querySelector(".bzhm-tl-scroll")) != null ? _d : null);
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
    menu.innerHTML = `<div class="bzhm-fmenu-h"><span class="bzhm-lbl">切换形态</span><span class="bzhm-fmenu-copy" title="${escapeHtml(this.copyName)}">${escapeHtml(this.copyName)}</span><span class="bzhm-cnt">${shapes.length}</span><button type="button" class="bzhm-fmenu-x" data-menu-close aria-label="关闭">${icon("x", 12)}</button></div><div class="bzhm-fmenu-list bzhm-noscroll">` + shapes.map(([kind, label]) => {
      const on = kind === this.hostKind;
      return `<button type="button" class="bzhm-fmi${on ? " on" : ""}" role="option" aria-selected="${on}" data-menu-form="${kind}"><span class="bzhm-fmi-ic">${icon(kind, 14)}</span><span class="bzhm-fmi-n">${label}</span><span class="bzhm-fmi-c">${icon("check", 12)}</span></button>`;
    }).join("") + "</div>";
    document.body.appendChild(menu);
    this.formMenu = menu;
    this.formMenuTrigger = trigger;
    trigger.setAttribute("aria-expanded", "true");
    document.addEventListener("click", this.onDocClick);
    document.addEventListener("keydown", this.onDocKey);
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
    document.removeEventListener("click", this.onDocClick);
    document.removeEventListener("keydown", this.onDocKey);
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
var tabGuardOwners = /* @__PURE__ */ new WeakMap();
var tabGuardInstalled = false;
function installTabGuard() {
  if (tabGuardInstalled) return;
  tabGuardInstalled = true;
  const headerOf = (target) => {
    const el = target;
    if (!el || typeof el.closest !== "function") return null;
    const header = el.closest('.workspace-tab-header[data-bz-home-tab="1"]');
    return header && tabGuardOwners.has(header) ? header : null;
  };
  const ownerOf = (el) => tabGuardOwners.get(el);
  const isCloseButton = (target) => {
    const el = target;
    return !!el && typeof el.closest === "function" && !!el.closest(".workspace-tab-header-inner-close-button");
  };
  const pointerdown = (e) => {
    if (e.button !== 0) return;
    const header = headerOf(e.target);
    if (!header || isCloseButton(e.target)) return;
    const owner = ownerOf(header);
    if (!owner || owner.disposed) return;
    e.stopPropagation();
    owner.beginDrag(e, true);
  };
  const mousedown = (e) => {
    if (e.button !== 0) return;
    const header = headerOf(e.target);
    if (!header || isCloseButton(e.target)) return;
    const owner = ownerOf(header);
    if (!owner || owner.disposed) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const dragstart = (e) => {
    const header = headerOf(e.target);
    if (!header) return;
    const owner = ownerOf(header);
    if (!owner || owner.disposed) return;
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener("pointerdown", pointerdown, true);
  window.addEventListener("mousedown", mousedown, true);
  window.addEventListener("dragstart", dragstart, true);
}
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
    this.tabHeaders = /* @__PURE__ */ new Set();
    /** 模块级守卫回调要判断副本是否已销毁，故对外可见 */
    this.disposed = false;
    /** 拖动矩形缓存：起手量一次，resize 失效；move 不再逐次 getBoundingClientRect */
    this.dragRects = null;
    /** pointermove 用 rAF 合并：只处理最后一帧坐标 */
    this.dragRaf = 0;
    this.pendingMove = null;
    /** 缩略形态拖到空白处的「浮窗 · 松手」提示胶囊 */
    this.blankHintEl = null;
    this.zone = null;
    this.dropEl = null;
    this.dropWashEl = null;
    this.dropHintEl = null;
    /** 浮窗拖动时跟着指针的纸片（原型 demo 里那张 84 层的纸） */
    this.dragPaper = null;
    this.dragPaperRect = null;
    /** 纸片当前宽高/圆角：宽高只在落点切换时写，move 帧只动 transform */
    this.paperMetrics = null;
    /** 首次拖动引导：提示条 2 秒后收起的定时器 */
    this.gripHintTimer = 0;
    /** 弹层离场动画定时器：先加 --leaving 再摘 DOM */
    this.popLeaveTimer = 0;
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
    this.resizeHandler = () => {
      this.dragRects = null;
      this.refreshChrome();
      if (this.kind === "float") {
        const root = this.panel.get();
        if (root && this.isVisible()) {
          this.applyFloatSize(root, this.displayFloatSize());
          if (this.floatPos) this.applyFloatPos(root, this.clampFloatPos(root, this.floatPos));
        }
      }
    };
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
    this.applyFloatSize(root, this.displayFloatSize());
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
    this.armGripHint();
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
  /** 浮窗尺寸按视口收一下：桌面存的是 840×600（与原型一致），手机 390 宽不能照搬；
      首开预设取插件 sizePreset（840 / 720 / 跟随上次），再用视口夹住。 */
  displayFloatSize() {
    var _a, _b;
    const preset = this.plugin.sizePreset;
    const base = preset === "720" ? (_a = this.floatSize) != null ? _a : { w: 720, h: 520 } : (_b = this.floatSize) != null ? _b : { w: 840, h: 600 };
    const maxW = Math.max(300, window.innerWidth - 48);
    const maxH = Math.max(260, window.innerHeight - 72);
    return { w: Math.min(base.w, maxW), h: Math.min(base.h, maxH) };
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
    this.armGripHint();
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
   * 底栏入口封顶：可见入口最多 12 个；≤7 用 40px、8–12 用 34px，
   * 空间不够再 2px 一档往下让，但不低于 28px；第 13 个起全部进末尾「⋯」，点开完整面板。
   */
  syncBottomItems() {
    var _a;
    const dock = this.bottomEl;
    const items = this.bottomItemsEl;
    if (!dock || !items || !dock.isConnected) return;
    const entries = this.plugin.entriesFor(this.copyId);
    const count = entries.length;
    const limit = Math.min(count, 12);
    const maxWidth = Math.max(240, Math.floor(window.innerWidth * 0.72));
    dock.style.maxWidth = `${maxWidth}px`;
    const gripW = 20;
    const homeW = ((_a = this.bottomHomeEl) == null ? void 0 : _a.offsetWidth) || 82;
    const fixed = 18 + 5 * 3 + 9 + gripW + homeW;
    const fitFor = (size2) => Math.max(1, Math.floor((maxWidth - fixed + 4) / (size2 + 4)));
    let size = count <= 7 ? 40 : 34;
    let fit = fitFor(size);
    while (fit < limit && size > 28) {
      size -= 2;
      fit = fitFor(size);
    }
    dock.style.setProperty("--bz-dock-item", `${size}px`);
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
    panel.className = "bz-home-edge-panel bzhm-noscroll";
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
      if (document.querySelector(".bzhm-mdl-layer")) return;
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
    this.tabHeaders.add(el);
    tabGuardOwners.set(el, this);
    installTabGuard();
    if (el.dataset.bzDragBound === "1") return;
    el.dataset.bzDragBound = "1";
    el.dataset.bzHomeTab = "1";
    el.setAttribute("title", "拖动标签换形态");
    el.setAttribute("draggable", "false");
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
    layer.className = `bz-home-pop-layer bz-home-pop-layer--${kind} bzhm-noscroll`;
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
    this.armGripHint();
    this.bindPopOutside();
  }
  hidePop() {
    var _a;
    if (this.popOutside) {
      document.removeEventListener("pointerdown", this.popOutside, true);
      this.popOutside = null;
    }
    if (this.popLeaveTimer) {
      window.clearTimeout(this.popLeaveTimer);
      this.popLeaveTimer = 0;
      (_a = this.popEl) == null ? void 0 : _a.remove();
    }
    const layer = this.popEl;
    if (!layer) return;
    const root = this.panel.get();
    const animate = !!root && root.classList.contains("bz-home-host--pop") && this.plugin.effectiveMotion !== "off";
    this.popEl = null;
    this.popKind = null;
    this.removeEsc();
    if (!animate) {
      layer.remove();
      this.hidePanel();
      return;
    }
    root.classList.add("bz-home-host--pop--leaving");
    this.popLeaveTimer = window.setTimeout(() => {
      this.popLeaveTimer = 0;
      layer.remove();
      root.classList.remove("bz-home-host--pop", "bz-home-host--pop--leaving");
      this.hidePanel();
    }, 160);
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
  /* ---------- 首次拖动引导 ---------- */
  get hintData() {
    return this.plugin.getCopyData(this.copyId);
  }
  /** 前 3 次打开：grip 常显 60%，下方浮一条 2 秒提示；成功拖过一次后永久收起 */
  armGripHint() {
    var _a;
    if (import_obsidian3.Platform.isMobile || this.disposed) return;
    if (this.hintData.gripHintDone) return;
    const root = this.panel.get();
    if (!root) return;
    const opens = ((_a = this.hintData.gripOpens) != null ? _a : 0) + 1;
    if (opens > 3) return;
    this.plugin.patchCopy(this.copyId, { gripOpens: opens });
    this.ensureGripTip(root);
    root.classList.add("bz-home-grip-hint", "bz-home-grip-hint-tip");
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    this.gripHintTimer = window.setTimeout(() => {
      this.gripHintTimer = 0;
      root.classList.remove("bz-home-grip-hint-tip");
    }, 2e3);
  }
  ensureGripTip(root) {
    let tip = root.querySelector(".bz-home-grip-tip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "bz-home-grip-tip";
      tip.textContent = "拖住这里，停靠到任意位置";
      root.appendChild(tip);
    }
    return tip;
  }
  /** 成功停靠一次后收起引导；状态写进副本数据 */
  markGripHintDone() {
    if (this.hintData.gripHintDone) return;
    this.plugin.patchCopy(this.copyId, { gripHintDone: true });
    const root = this.panel.get();
    root == null ? void 0 : root.classList.remove("bz-home-grip-hint", "bz-home-grip-hint-tip");
  }
  /** 设置页「再看一次引导」入口：重置状态并立刻把提示显示一次 */
  replayGripHint() {
    this.plugin.patchCopy(this.copyId, { gripHintDone: false, gripOpens: 0 });
    const root = this.panel.get();
    if (!root || import_obsidian3.Platform.isMobile) return;
    this.ensureGripTip(root);
    root.classList.add("bz-home-grip-hint", "bz-home-grip-hint-tip");
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    this.gripHintTimer = window.setTimeout(() => {
      this.gripHintTimer = 0;
      root.classList.remove("bz-home-grip-hint-tip");
    }, 2e3);
  }
  beginDrag(e, fromTabHeader = false, fromCompact = false) {
    var _a, _b;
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
    const sourceEl = fromCompact ? e.currentTarget : null;
    const sourceRect = (_b = sourceEl == null ? void 0 : sourceEl.getBoundingClientRect()) != null ? _b : null;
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
      root,
      sourceRect
    };
    this.dragRects = null;
    this.pendingMove = null;
    if (this.dragRaf) {
      cancelAnimationFrame(this.dragRaf);
      this.dragRaf = 0;
    }
    this.clearBlankHint();
    if (fromFloat) {
      root.classList.add("bz-home-host--dragging", "bz-home-host--drag-ghost");
      this.showDragPaper(rect);
    } else {
      root.classList.add("bz-home-host--dragging-out");
    }
    const move = (ev) => this.queueMove(ev);
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (this.dragRaf) {
        cancelAnimationFrame(this.dragRaf);
        this.dragRaf = 0;
      }
      this.pendingMove = null;
      void this.onDragEnd(ev);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  /** pointermove 高频回调：只挂最后一帧坐标，rAF 里合并跑落点判定与纸片位移 */
  queueMove(e) {
    this.pendingMove = { x: e.clientX, y: e.clientY };
    if (this.dragRaf) return;
    this.dragRaf = requestAnimationFrame(() => {
      this.dragRaf = 0;
      const p = this.pendingMove;
      this.pendingMove = null;
      if (p) this.onDragMove(p.x, p.y);
    });
  }
  onDragMove(x, y) {
    var _a;
    const st = this.drag;
    if (!st) return;
    const dx = x - st.startX;
    const dy = y - st.startY;
    if (!st.moved && Math.hypot(dx, dy) < 8) return;
    st.moved = true;
    if (st.fromFloat) {
      const px = Math.max(8, Math.min(window.innerWidth - 80, st.origin.x + dx));
      const py = Math.max(8, Math.min(window.innerHeight - 60, st.origin.y + dy));
      const zoneNow = this.hitTest(x, y);
      if ((zoneNow == null ? void 0 : zoneNow.rect) && zoneNow.rect.height >= 200) {
        const r = zoneNow.rect;
        const radius = zoneNow.kind === "left" || zoneNow.kind === "right" ? "0px" : "18px";
        this.positionDragPaper(r.left, r.top, r.width, r.height, radius);
      } else {
        this.positionDragPaper(px, py, st.size.w, st.size.h, "18px");
      }
    } else {
      this.showGhost(x, y);
      if (this.outsideSource(x, y) >= 24) this.showBlankHint(x, y);
      else this.clearBlankHint();
    }
    const zone = this.hitTest(x, y);
    if ((zone == null ? void 0 : zone.kind) !== ((_a = this.zone) == null ? void 0 : _a.kind)) this.setZone(zone, x, y);
    else if (zone) this.positionHint(x, y);
  }
  /** 指针离触发物矩形的距离（px）；量不到矩形就退回离起手点的距离 */
  outsideSource(x, y) {
    const st = this.drag;
    const r = st == null ? void 0 : st.sourceRect;
    if (!r) return st ? Math.hypot(x - st.startX, y - st.startY) : 0;
    const ox = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const oy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    return Math.hypot(ox, oy);
  }
  /** 浮窗拖动时的纸片：和换形态的那张同一套皮（.bz-home-motion-ghost） */
  showDragPaper(rect) {
    var _a;
    this.clearDragPaper();
    const paper = document.createElement("div");
    paper.className = "bz-home-motion-ghost";
    paper.style.left = "0px";
    paper.style.top = "0px";
    paper.style.transformOrigin = "top left";
    paper.style.willChange = "transform";
    paper.innerHTML = `<span class="bz-home-mg-grip"></span><span class="bz-home-mg-brand">${brandHtml(18)}</span><span class="bz-home-mg-label">${this.ghostLabel()}</span>`;
    document.body.appendChild(paper);
    this.dragPaper = paper;
    const panelEl = (_a = this.panel.get()) == null ? void 0 : _a.querySelector(".bzhm-panel");
    const radius = panelEl ? getComputedStyle(panelEl).borderRadius : "18px";
    this.positionDragPaper(rect.left, rect.top, rect.width, rect.height, radius);
  }
  /**
   * 纸片位移：固定在 0,0，宽高/圆角只在落点切换时写一次，move 帧只动 transform。
   * transform-origin 固定 top left，translate3d 跟手，不走 left/top 布局属性。
   */
  positionDragPaper(x, y, w, h, radius) {
    const paper = this.dragPaper;
    if (!paper) return;
    const m = this.paperMetrics;
    if (!m || Math.abs(m.w - w) > 1 || Math.abs(m.h - h) > 1 || m.radius !== radius) {
      paper.style.width = `${Math.round(w)}px`;
      paper.style.height = `${Math.round(h)}px`;
      paper.style.borderRadius = radius;
      this.paperMetrics = { w, h, radius };
    }
    paper.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    this.dragPaperRect = { x, y, w, h };
  }
  clearDragPaper() {
    var _a;
    (_a = this.dragPaper) == null ? void 0 : _a.remove();
    this.dragPaper = null;
    this.dragPaperRect = null;
    this.paperMetrics = null;
  }
  fadeDragPaper() {
    const paper = this.dragPaper;
    if (!paper) return;
    this.dragPaper = null;
    if (this.plugin.effectiveMotion === "off") {
      paper.remove();
      return;
    }
    paper.style.transition = "opacity var(--bzhm-dur-1, 120ms) ease";
    paper.style.opacity = "0";
    window.setTimeout(() => paper.remove(), 320);
  }
  async onDragEnd(e) {
    const st = this.drag;
    this.drag = null;
    if (!st) return;
    const zone = this.zone;
    const endX = e.clientX;
    const endY = e.clientY;
    this.clearGhost();
    this.clearBlankHint();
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
        this.markGripHintDone();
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
      if (this.outsideSourceAt(st, endX, endY) >= 24) {
        this.showFloat();
        this.markGripHintDone();
      } else {
        new import_obsidian3.Notice("已保持原形态：拖住面板，停到底栏、侧栏等落点");
      }
      return;
    }
    await this.migrate(zone.kind);
    this.markGripHintDone();
  }
  /** 松手点离触发物矩形的距离（与拖动中同一口径） */
  outsideSourceAt(st, x, y) {
    const r = st.sourceRect;
    if (!r) return Math.hypot(x - st.startX, y - st.startY);
    const ox = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const oy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    return Math.hypot(ox, oy);
  }
  /** 空白处的「浮窗 · 松手」落点胶囊：只在缩略形态拖出触发物后出现 */
  showBlankHint(x, y) {
    var _a;
    if ((_a = this.blankHintEl) == null ? void 0 : _a.isConnected) {
      this.positionHintEl(this.blankHintEl, x, y);
      return;
    }
    const hint = document.createElement("div");
    hint.className = "bz-home-drop-hint bz-home-blank-hint";
    hint.appendChild(this.dropPill("float", false, false));
    document.body.appendChild(hint);
    this.blankHintEl = hint;
    this.positionHintEl(hint, x, y);
  }
  clearBlankHint() {
    var _a;
    (_a = this.blankHintEl) == null ? void 0 : _a.remove();
    this.blankHintEl = null;
  }
  positionHintEl(el, x, y) {
    el.style.left = `${x}px`;
    el.style.top = `${y - 34}px`;
    el.style.transform = "translate(-50%, -100%)";
  }
  /** 起手量一次各落点矩形与视口尺寸；resize 时缓存失效，move 帧不再逐次 getBoundingClientRect */
  ensureDragRects() {
    var _a;
    if (this.dragRects) return this.dragRects;
    const q = (sel) => document.querySelector(sel);
    const rectOf = (el) => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return r;
    };
    this.dragRects = {
      vw: window.innerWidth,
      vh: window.innerHeight,
      status: rectOf(q(".status-bar")),
      left: rectOf(q(".workspace-split.mod-left-split")),
      right: rectOf(q(".workspace-split.mod-right-split")),
      leftPane: rectOf(q(".workspace-split.mod-left-split .workspace-tab-container")),
      rightPane: rectOf(q(".workspace-split.mod-right-split .workspace-tab-container")),
      ribbon: rectOf(q(".workspace-ribbon.mod-left")),
      tabbar: (_a = rectOf(q(".workspace-split.mod-root .workspace-tab-header-container"))) != null ? _a : rectOf(q(".workspace-tab-header-container"))
    };
    return this.dragRects;
  }
  /** 拖动落点判定（按缓存可见区域，不靠 elementFromPoint：浮窗自身会挡住指针） */
  hitTest(x, y) {
    var _a;
    const c = this.ensureDragRects();
    const within = (r) => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    if (within(c.status)) return { kind: "statusbar", rect: c.status };
    if (y <= 4) return { kind: "island" };
    const leftOpen = !!c.left && c.left.width > 40;
    const rightOpen = !!c.right && c.right.width > 40;
    if (x <= 6 && !leftOpen) return { kind: "edge-left" };
    if (x >= c.vw - 6 && !rightOpen) return { kind: "edge-right" };
    if (within(c.ribbon) && c.ribbon.width > 8) return { kind: "ribbon", rect: c.ribbon };
    if (within(c.leftPane) && leftOpen) return { kind: "left", rect: c.leftPane };
    if (within(c.rightPane) && rightOpen) return { kind: "right", rect: c.rightPane };
    if (within(c.tabbar)) {
      if (c.tabbar && x >= c.tabbar.right - 140) return { kind: "header", rect: c.tabbar };
      return { kind: "tab", rect: (_a = c.tabbar) != null ? _a : void 0 };
    }
    if (y >= c.vh - 72) return { kind: "bottom" };
    return { kind: "float" };
  }
  setZone(zone, x, y) {
    this.clearZone();
    this.zone = zone && zone.kind !== "float" ? zone : null;
    if (!this.zone) return;
    this.clearBlankHint();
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
  /** 拖动纸片/ghost 上的文案：用当前副本名，缺省回退「面板 · 拖到落点停靠」 */
  ghostLabel() {
    const name = this.plugin.copyName(this.copyId);
    return name && name.trim() && name !== "主面板" ? name : "面板";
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
      t.textContent = this.ghostLabel();
      const sub = document.createElement("span");
      sub.className = "bz-home-drag-ghost-sub";
      sub.textContent = "拖到落点停靠";
      g.append(ic, t, sub);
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
    if (this.plugin.effectiveMotion === "off") {
      panel.classList.remove("bzhm-panel--waiting");
      this.revealPanel(panel, kind);
      return;
    }
    const to = panel.getBoundingClientRect();
    if (to.width < 2 || to.height < 2) {
      panel.classList.remove("bzhm-panel--waiting");
      this.revealPanel(panel, kind);
      return;
    }
    (_a = this.morphEl) == null ? void 0 : _a.remove();
    const ghost = document.createElement("div");
    ghost.className = "bz-home-motion-ghost";
    ghost.style.left = "0px";
    ghost.style.top = "0px";
    ghost.style.width = `${Math.round(from.width)}px`;
    ghost.style.height = `${Math.round(from.height)}px`;
    ghost.style.transformOrigin = "top left";
    ghost.style.borderRadius = radius;
    ghost.innerHTML = `<span class="bz-home-mg-grip"></span><span class="bz-home-mg-brand">${brandHtml(18)}</span><span class="bz-home-mg-label">${this.ghostLabel()}</span>`;
    document.body.appendChild(ghost);
    this.morphEl = ghost;
    const toRadius = getComputedStyle(panel).borderRadius;
    const sx = from.width > 0 ? to.width / from.width : 1;
    const sy = from.height > 0 ? to.height / from.height : 1;
    ghost.style.transition = "border-radius var(--bzhm-dur-3, 320ms) var(--bzhm-ease-out, cubic-bezier(.22,.8,.24,1))";
    ghost.style.borderRadius = toRadius;
    ghost.style.willChange = "transform";
    const duration = this.plugin.effectiveMotion === "lite" ? 200 : 320;
    const a = ghost.animate([
      { transform: `translate(${from.left}px, ${from.top}px) scale(1, 1)` },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${sx}, ${sy})` }
    ], { duration, easing: "cubic-bezier(.22,.8,.24,1)", fill: "forwards" });
    let landed = false;
    const land = () => {
      if (landed || token !== this.morphToken) return;
      landed = true;
      ghost.style.willChange = "";
      ghost.remove();
      if (this.morphEl === ghost) this.morphEl = null;
      panel.classList.remove("bzhm-panel--waiting");
      this.revealPanel(panel, kind);
    };
    a.onfinish = land;
    window.setTimeout(land, duration + 380);
  }
  revealPanel(panel, kind) {
    panel.classList.remove("bzhm-panel--waiting");
    if (this.plugin.effectiveMotion === "off") return;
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
    this.disposed = true;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    if (this.popLeaveTimer) window.clearTimeout(this.popLeaveTimer);
    if (this.dragRaf) cancelAnimationFrame(this.dragRaf);
    this.removeEsc();
    if (this.resizeHandler) {
      window.removeEventListener("resize", this.resizeHandler);
      this.resizeHandler = null;
    }
    for (const el of this.tabHeaders) tabGuardOwners.delete(el);
    this.tabHeaders.clear();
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
var import_obsidian5 = require("obsidian");

// src/confirm-modal.ts
var import_obsidian4 = require("obsidian");
var ConfirmModal = class extends import_obsidian4.Modal {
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
  video: "film",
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
function isUrlText(value) {
  return /^(https?:|obsidian:|mailto:)/i.test((value || "").trim());
}
var LINK_ACTION_NAMES = {
  open: "打开笔记",
  new: "新建笔记",
  search: "搜索笔记",
  "advanced-uri": "命令",
  "adv-uri": "命令"
};
function linkInfoOf(url) {
  const raw = (url || "").trim();
  const sep = raw.indexOf(":");
  if (sep <= 0) return null;
  const scheme = raw.slice(0, sep).toLowerCase();
  if (!/^(https?|obsidian|mailto)$/.test(scheme)) return null;
  if (scheme === "mailto") return { scheme, action: raw.slice(sep + 1), vault: "", file: "" };
  try {
    const u = new URL(raw);
    return {
      scheme,
      action: u.hostname || "",
      vault: u.searchParams.get("vault") || "",
      file: u.searchParams.get("file") || ""
    };
  } catch (e) {
    return { scheme, action: "", vault: "", file: "" };
  }
}
function nameFromLink(url) {
  const info = linkInfoOf(url);
  if (!info) return "";
  if (info.scheme === "obsidian") {
    if (info.file) {
      const base = info.file.split("/").filter(Boolean).pop() || info.file;
      return nameFromPath(base).trim() || "打开笔记";
    }
    return LINK_ACTION_NAMES[info.action.toLowerCase()] || "Obsidian 链接";
  }
  if (info.scheme === "mailto") return "邮件链接";
  const host = info.action.replace(/^www\./i, "");
  return host || "网页链接";
}
function descFromLink(url) {
  const info = linkInfoOf(url);
  if (!info) return url;
  if (info.scheme === "obsidian") {
    if (info.file) return `库内笔记 · ${info.file}`;
    if (info.vault) return `Obsidian · ${info.vault}`;
    return LINK_ACTION_NAMES[info.action.toLowerCase()] || "Obsidian 链接";
  }
  if (info.scheme === "mailto") return "邮件链接";
  const host = info.action.replace(/^www\./i, "");
  return host ? `网页 · ${host}` : "网页链接";
}
function entrySubText(entry) {
  const target = targetOf(entry);
  const desc = (entry.desc || "").trim();
  if (desc && !isUrlText(desc)) return desc;
  if ((target == null ? void 0 : target.kind) === "link" && target.url) return descFromLink(target.url);
  if (target == null ? void 0 : target.path) return target.path;
  if (target == null ? void 0 : target.command) return target.command;
  return entry.id;
}
function isMachineLinkName(name, url) {
  const trimmed = (name || "").trim();
  if (!trimmed) return true;
  if (trimmed === (url || "").trim()) return true;
  const info = linkInfoOf(url);
  if (!info) return false;
  return trimmed.toLowerCase() === info.action.toLowerCase();
}

// src/vault-index.ts
var KIND_BY_EXT = {
  md: "note",
  markdown: "note",
  canvas: "note",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  bmp: "image",
  avif: "image",
  mp4: "video",
  mov: "video",
  mkv: "video",
  webm: "video",
  avi: "video",
  m4v: "video",
  flv: "video",
  wmv: "video",
  mp3: "audio",
  wav: "audio",
  m4a: "audio",
  flac: "audio",
  ogg: "audio",
  aac: "audio",
  pdf: "pdf",
  js: "script"
};
function kindOfExt(ext) {
  return KIND_BY_EXT[ext.toLowerCase()] || "file";
}
function splitPath(path) {
  const slash = path.lastIndexOf("/");
  const dir = slash >= 0 ? path.slice(0, slash) : "";
  const name = slash >= 0 ? path.slice(slash + 1) : path;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const base = dot > 0 ? name.slice(0, dot) : name;
  return { dir, name, ext, base };
}
var VaultIndex = class {
  constructor(host) {
    this.entries = [];
    this.nameLower = [];
    this.pathLower = [];
    this.pathDepth = [];
    this.byPathMap = /* @__PURE__ */ new Map();
    this.byNameMap = /* @__PURE__ */ new Map();
    this.byBaseNameMap = /* @__PURE__ */ new Map();
    this.built = false;
    this.dirty = false;
    this.source = "vault" in host ? host.vault : host;
  }
  get size() {
    return this.entries.length;
  }
  get isBuilt() {
    return this.built;
  }
  /**
   * 扫描建索引。已构建且未置脏时直接返回条目数（O(1)）；
   * force = true 强制重建。
   */
  build(force = false) {
    var _a;
    if (this.built && !force && !this.dirty) return this.entries.length;
    const files = this.source.getFiles();
    const count = files.length;
    const entries = new Array(count);
    const nameLower = new Array(count);
    const pathLower = new Array(count);
    const pathDepth = new Array(count);
    const byPathMap = /* @__PURE__ */ new Map();
    const byNameMap = /* @__PURE__ */ new Map();
    const byBaseNameMap = /* @__PURE__ */ new Map();
    for (let i = 0; i < count; i++) {
      const f = files[i];
      const { dir, name, ext, base } = splitPath(f.path);
      const entry = {
        path: f.path,
        name,
        dir,
        ext,
        kind: kindOfExt(ext),
        mtime: ((_a = f.stat) == null ? void 0 : _a.mtime) || 0
      };
      entries[i] = entry;
      nameLower[i] = name.toLowerCase();
      pathLower[i] = f.path.toLowerCase();
      pathDepth[i] = dir === "" ? 0 : dir.split("/").length;
      byPathMap.set(entry.path, entry);
      const nameKey = nameLower[i];
      if (!byNameMap.has(nameKey)) byNameMap.set(nameKey, entry);
      const baseKey = base.toLowerCase();
      if (!byBaseNameMap.has(baseKey)) byBaseNameMap.set(baseKey, entry);
    }
    this.entries = entries;
    this.nameLower = nameLower;
    this.pathLower = pathLower;
    this.pathDepth = pathDepth;
    this.byPathMap = byPathMap;
    this.byNameMap = byNameMap;
    this.byBaseNameMap = byBaseNameMap;
    this.built = true;
    this.dirty = false;
    return count;
  }
  /** 库发生 create/delete/rename 后置脏；下次 build/search 自动重建。 */
  invalidate() {
    this.dirty = true;
    this.built = false;
  }
  byPath(path) {
    this.build();
    return this.byPathMap.get(path) || null;
  }
  byName(name) {
    this.build();
    const q = name.trim().toLowerCase();
    if (!q) return null;
    return this.byNameMap.get(q) || this.byBaseNameMap.get(q) || null;
  }
  /**
   * 内存搜索。空查询返回空数组（界面自行决定空态文案）。
   * 优先级：名称前缀 > 名称包含 > 路径包含；同档内短名优先，
   * 同名多文件按路径层级浅深（层级少在前）、路径长短排序。
   */
  search(query, limit = 50) {
    this.build();
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const n = this.entries.length;
    const hits = [];
    for (let i = 0; i < n; i++) {
      const nl = this.nameLower[i];
      let tier = 0;
      const atName = nl.indexOf(q);
      if (atName === 0) tier = 3;
      else if (atName > 0) tier = 2;
      else if (this.pathLower[i].indexOf(q) >= 0) tier = 1;
      if (tier === 0) continue;
      const e = this.entries[i];
      hits.push({
        entry: e,
        score: tier * 100,
        tier,
        nameLen: e.name.length,
        depth: this.pathDepth[i],
        pathLen: e.path.length
      });
    }
    hits.sort(
      (a, b) => b.tier - a.tier || a.nameLen - b.nameLen || a.depth - b.depth || a.pathLen - b.pathLen || a.entry.path.localeCompare(b.entry.path)
    );
    const lim = limit > 0 ? limit : hits.length;
    return hits.slice(0, lim).map((h) => ({ entry: h.entry, score: h.score }));
  }
};
function debounce(fn, ms) {
  let timer;
  const clear = () => {
    if (timer !== void 0) {
      clearTimeout(timer);
      timer = void 0;
    }
  };
  const wrapped = (...args) => {
    clear();
    timer = setTimeout(() => {
      timer = void 0;
      fn(...args);
    }, ms);
  };
  wrapped.cancel = clear;
  return wrapped;
}

// src/paper-overlays.ts
var GROUP_ORDER = [
  { index: "note", kind: "note", n: "笔记", tag: "Markdown" },
  { index: "image", kind: "image", n: "图片", tag: "图片" },
  { index: "video", kind: "video", n: "视频", tag: "视频" },
  { index: "audio", kind: "audio", n: "音频", tag: "音频" },
  { index: "pdf", kind: "file", n: "PDF", tag: "PDF" },
  { index: "script", kind: "script", n: "脚本", tag: "脚本" },
  { index: "file", kind: "file", n: "文件", tag: "文件" }
];
var SPLIT_KEY2 = "bz-home-panel-split";
function escapeHtml2(s) {
  return String(s != null ? s : "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function swatch(color) {
  return `style="color:${escapeHtml2(color)};background:color-mix(in srgb, ${escapeHtml2(color)} 12%, transparent)"`;
}
var _PaperOverlay = class _PaperOverlay {
  constructor(app, plugin, copyId) {
    this.layer = null;
    this.mode = null;
    this.returnTo = null;
    this.addQuery = "";
    this.setTab = "general";
    this.settingsScroll = 0;
    this.addResultsScroll = 0;
    /** 结果分批渲染：首屏 20 条，滚到底追加 20 条 */
    this.addRendered = 20;
    this.addCustom = null;
    this.addGroups = [];
    this.addTruncated = false;
    this.searchDebounced = debounce(() => {
      if (this.mode !== "add" || !this.layer) return;
      this.refreshAddResults();
    }, 140);
    this.onLayerClick = (e) => this.handleClick(e);
    this.onLayerInput = (e) => this.handleInput(e);
    this.onLayerChange = (e) => this.handleChange(e);
    this.onLayerScroll = (e) => this.handleScroll(e);
    this.onLayerKey = (e) => this.handleKey(e);
    this.onLayerPointerDown = (e) => this.startEntryDrag(e);
    this.onDragMove = (e) => this.moveEntryDrag(e);
    this.onDragUp = () => this.endEntryDrag();
    this.dragEntry = null;
    this.dragList = null;
    this.lastAdded = null;
    /** 打开弹层前的触发元素：关闭后把焦点还回面板，不让焦点落在背景 Obsidian */
    this.triggerEl = null;
    this.app = app;
    this.plugin = plugin;
    this.copyId = copyId;
  }
  openAdd(back = null, opts = {}) {
    this.returnTo = back;
    this.mode = "add";
    this.addQuery = "";
    this.addRendered = 20;
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }
  /** 文件菜单 / 当前笔记：直接带着路径打开，落在路径匹配那一行 */
  openAddForPath(path, back = null, opts = {}) {
    this.returnTo = back;
    this.mode = "add";
    this.addQuery = path;
    this.addRendered = 20;
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }
  openSettings(tab = "general", back = null, opts = {}) {
    this.returnTo = back;
    this.mode = "settings";
    this.setTab = tab;
    this.settingsScroll = 0;
    this.mount(this.settingsHTML(), opts);
  }
  /** 面板销毁 / 插件卸载：只收层，不再按「返回上一层」跳回去 */
  dispose() {
    this.returnTo = null;
    this.triggerEl = null;
    this.destroyLayer();
  }
  close() {
    const back = this.returnTo;
    this.destroyLayer();
    this.restoreTriggerFocus();
    if (back === "settings") this.openSettings("general", null, { quiet: true });
    else if (back === "add") this.openAdd(null, { quiet: true });
  }
  /* ---------------- 层 ---------------- */
  mount(html, opts = {}) {
    const mode = this.mode;
    this.destroyLayer();
    this.mode = mode;
    const layer = document.createElement("div");
    layer.className = "bzhm-mdl-layer";
    if (opts.quiet) layer.classList.add("bzhm-is-quiet");
    layer.setAttribute("data-bzhm-mdl", this.mode || "");
    layer.innerHTML = html;
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener("click", this.onLayerClick);
    layer.addEventListener("input", this.onLayerInput);
    layer.addEventListener("change", this.onLayerChange);
    layer.addEventListener("scroll", this.onLayerScroll, true);
    layer.addEventListener("pointerdown", this.onLayerPointerDown);
    document.addEventListener("keydown", this.onLayerKey, true);
    this.hydrateIcons(layer);
    this.captureTrigger();
    this.focusOnOpen();
  }
  destroyLayer() {
    this.cancelEntryDrag();
    if (!this.layer) return;
    this.layer.removeEventListener("click", this.onLayerClick);
    this.layer.removeEventListener("input", this.onLayerInput);
    this.layer.removeEventListener("change", this.onLayerChange);
    this.layer.removeEventListener("scroll", this.onLayerScroll, true);
    this.layer.removeEventListener("pointerdown", this.onLayerPointerDown);
    document.removeEventListener("keydown", this.onLayerKey, true);
    this.layer.remove();
    this.layer = null;
    this.mode = null;
  }
  hydrateIcons(root) {
    for (const slot of Array.from(root.querySelectorAll("[data-bz-lucide]"))) {
      (0, import_obsidian5.setIcon)(slot, slot.dataset.bzLucide || "box");
    }
  }
  focusAddSearch() {
    window.setTimeout(() => {
      var _a, _b;
      (_b = (_a = this.layer) == null ? void 0 : _a.querySelector("[data-add-search]")) == null ? void 0 : _b.focus();
    }, 0);
  }
  focusableInLayer() {
    if (!this.layer) return [];
    return Array.from(this.layer.querySelectorAll(_PaperOverlay.FOCUSABLE)).filter((el) => el === document.activeElement || el.offsetParent !== null);
  }
  /** 记录打开弹层时的焦点元素，关闭后还回去；拿不到就回面板根 */
  captureTrigger() {
    const active = document.activeElement;
    this.triggerEl = active && active !== document.body && typeof active.focus === "function" ? active : null;
  }
  restoreTriggerFocus() {
    var _a, _b, _c;
    const trigger = this.triggerEl;
    this.triggerEl = null;
    if (trigger && trigger.isConnected) {
      trigger.focus();
      return;
    }
    const root = (_a = this.plugin.copies.get(this.copyId)) == null ? void 0 : _a.panel.get();
    const btn = root == null ? void 0 : root.querySelector("[data-settings-open], [data-add]");
    (_c = (_b = btn != null ? btn : root) == null ? void 0 : _b.focus) == null ? void 0 : _c.call(_b);
  }
  /** 首焦：添加落搜索框；设置落第一个导航标签，避免直接停在头行关闭钮上 */
  focusOnOpen() {
    window.setTimeout(() => {
      var _a, _b;
      if (!this.layer) return;
      if (this.mode === "add") {
        (_a = this.layer.querySelector("[data-add-search]")) == null ? void 0 : _a.focus();
        return;
      }
      const first = (_b = this.layer.querySelector("[data-set-tab]")) != null ? _b : this.focusableInLayer()[0];
      first == null ? void 0 : first.focus();
    }, 0);
  }
  /** 重绘前记下当前控件 key，重绘后按 key 把焦点还到同一个控件 */
  captureFocusKey() {
    var _a;
    const el = document.activeElement;
    if (!el || !((_a = this.layer) == null ? void 0 : _a.contains(el))) return null;
    const toggle = el.closest("[data-set-toggle]");
    if (toggle == null ? void 0 : toggle.dataset.setToggle) return `t:${toggle.dataset.setToggle}`;
    const seg = el.closest("[data-set-seg]");
    if (seg == null ? void 0 : seg.dataset.setSeg) return `s:${seg.dataset.setSeg}:${seg.dataset.value || ""}`;
    const tab = el.closest("[data-set-tab]");
    if (tab == null ? void 0 : tab.dataset.setTab) return `tab:${tab.dataset.setTab}`;
    return null;
  }
  restoreFocus(key) {
    if (!key || !this.layer) return;
    const sep = key.indexOf(":");
    const kind = key.slice(0, sep);
    const rest = key.slice(sep + 1);
    let el = null;
    if (kind === "t") {
      el = this.layer.querySelector(`[data-set-toggle="${this.cssEscape(rest)}"]`);
    } else if (kind === "s") {
      const ci = rest.indexOf(":");
      const k = rest.slice(0, ci);
      const v = rest.slice(ci + 1);
      el = this.layer.querySelector(`[data-set-seg="${this.cssEscape(k)}"][data-value="${this.cssEscape(v)}"]`);
    } else if (kind === "tab") {
      el = this.layer.querySelector(`[data-set-tab="${this.cssEscape(rest)}"]`);
    }
    el == null ? void 0 : el.focus();
  }
  cssEscape(s) {
    return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(s) : s.replace(/"/g, '\\"');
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
    return `<div class="bzhm-mdl-card bzhm-mdl-card--add" role="dialog" aria-modal="true" aria-label="添加">
      ${this.modalHead("添加")}
      <div class="bzhm-add-shell">
        <section class="bzhm-add-pane">
          <div class="bzhm-mdl-search">${iconHtml("search", 14)}<input data-add-search type="search" value="${escapeHtml2(this.addQuery)}" placeholder="搜索笔记、文件、视频、图片、PDF、脚本，或粘贴 obsidian:// 链接 / 库内路径…" aria-label="搜索或粘贴链接、路径" autofocus></div>
          <div class="bzhm-add-results bzhm-noscroll" data-add-results>${this.addResultsHTML()}</div>
          <div class="bzhm-add-added">
            <div class="bzhm-add-added-head"><span class="bzhm-lbl">已添加</span><span class="bzhm-add-cnt"><span data-added-count>${this.plugin.entriesFor(this.copyId).length}</span> 个</span>
              <button type="button" class="bzhm-mdl-link" data-open-settings="entries">管理</button></div>
            <div class="bzhm-add-chips bzhm-noscroll">${this.addChipsHTML()}</div>
          </div>
        </section>
      </div>
      <div class="bzhm-mdl-foot"><span class="bzhm-add-safe">仅库内 .js，运行前确认 · 链接限 http(s)/obsidian</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>完成</button></div>
    </div>`;
  }
  addChipsHTML() {
    const entries = this.plugin.entriesFor(this.copyId);
    return entries.map((e) => {
      const color = e.color || "#6E56CF";
      return `<span class="bzhm-add-chip"><i style="background:${escapeHtml2(color)}"></i>${escapeHtml2(e.name)}</span>`;
    }).join("");
  }
  /** 计算当前查询的候选：链接行置顶，其余按类型分组；结果上限 50，超限标记截断 */
  computeAddResults() {
    const q = this.addQuery.trim();
    this.addCustom = this.linkCandidate(q);
    const groups = GROUP_ORDER.map((g) => ({ id: g.index, n: g.n, items: [] }));
    const byId = new Map(groups.map((g) => [g.id, g]));
    const push = (entry) => {
      var _a;
      const meta = GROUP_ORDER.find((g) => g.index === entry.kind) || GROUP_ORDER[GROUP_ORDER.length - 1];
      const cand = this.candidateFromIndex(entry, meta);
      if (this.alreadyAdded(cand)) return;
      (_a = byId.get(meta.index)) == null ? void 0 : _a.items.push(cand);
    };
    if (q) {
      const hits = this.plugin.vaultIndex.search(q, 50);
      this.addTruncated = hits.length >= 50;
      for (const h of hits) push(h.entry);
      const direct = this.plugin.vaultIndex.byPath(q);
      if (direct && !hits.some((h) => h.entry.path === direct.path)) push(direct);
    } else {
      this.addTruncated = false;
      const recent = this.app.vault.getFiles().sort((a, b) => {
        var _a, _b;
        return (((_a = b.stat) == null ? void 0 : _a.mtime) || 0) - (((_b = a.stat) == null ? void 0 : _b.mtime) || 0);
      }).slice(0, 20);
      for (const f of recent) {
        const entry = this.plugin.vaultIndex.byPath(f.path);
        if (entry) push(entry);
      }
    }
    this.addGroups = groups.filter((g) => g.items.length > 0);
  }
  candidateFromIndex(entry, meta) {
    const epub = entry.ext === "epub";
    const kind = epub ? "file" : meta.kind;
    return {
      key: `file:${entry.path}`,
      kind,
      name: nameFromPath(entry.name),
      color: epub ? "#2F9E5F" : TARGET_COLOR[kind] || "#6E56CF",
      icon: epub ? "book" : TARGET_ICON[kind] || "box",
      sourceText: entry.path,
      tag: epub ? "EPUB" : meta.tag,
      desc: entry.path,
      path: entry.path
    };
  }
  addResultsHTML() {
    this.computeAddResults();
    const parts = [];
    if (this.addCustom) {
      parts.push(`<div class="bzhm-add-query">${this.addRowHTML(this.addCustom, true)}</div>`);
    }
    let budget = this.addRendered;
    for (const g of this.addGroups) {
      if (budget <= 0) break;
      const slice = g.items.slice(0, budget);
      budget -= slice.length;
      if (!slice.length) continue;
      parts.push(this.addGroupHTML(g, slice, g.items.length));
    }
    if (this.addTruncated) parts.push('<div class="bzhm-add-truncated">继续输入缩小范围</div>');
    if (!parts.length) parts.push('<div class="bzhm-add-empty">没有找到</div>');
    return parts.join("");
  }
  addGroupHTML(g, items, total) {
    return `<div class="bzhm-add-group" data-add-group="${g.id}">
      <div class="bzhm-add-group-head"><span class="bzhm-lbl">${escapeHtml2(g.n)}</span><span class="bzhm-add-meta">${total}</span></div>
      ${items.map((c) => this.addRowHTML(c, false)).join("")}
    </div>`;
  }
  addRowHTML(c, custom) {
    return `<div class="bzhm-add-row${custom ? " bzhm-add-row--query" : ""}" data-add-key="${escapeHtml2(c.key)}"${custom ? " data-add-custom" : ""} data-kind="${c.kind}">
      <span class="bzhm-add-ic" ${swatch(c.color)}>${iconHtml(c.icon, 16)}</span>
      <div class="bzhm-add-main"><div class="bzhm-add-name"><b>${escapeHtml2(c.name)}</b><span class="bzhm-add-tag" style="color:${escapeHtml2(c.color)};background:color-mix(in srgb, ${escapeHtml2(c.color)} 9%, transparent)">${escapeHtml2(c.tag)}</span></div>
        <span>${escapeHtml2(c.sourceText)}</span></div>
      <button type="button" class="bzhm-add-btn" data-add-action>${iconHtml("plus", 12)}<span>添加</span></button>
    </div>`;
  }
  alreadyAdded(c) {
    const entries = this.plugin.registry.all();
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
  /** 粘贴的链接：http(s) / obsidian / mailto；obsidian:// 执行时走原生协议 */
  linkCandidate(value) {
    const v = value.trim();
    if (!v) return null;
    if (!/^(https?|obsidian|mailto):/i.test(v)) return null;
    return {
      key: "custom",
      kind: "link",
      name: nameFromLink(v) || "链接",
      color: TARGET_COLOR.link,
      icon: TARGET_ICON.link,
      sourceText: descFromLink(v),
      tag: "链接",
      desc: descFromLink(v),
      url: v
    };
  }
  flatCandidates() {
    return this.addGroups.flatMap((g) => g.items);
  }
  addCandidate(c, row) {
    let ok = false;
    if (c.kind === "link" && c.url) {
      if (!isSafeExternalUrl(c.url)) {
        new import_obsidian5.Notice("链接只支持 http(s) / obsidian / mailto");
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
      this.hydrateIcons(box);
      box.scrollTop = this.addResultsScroll;
    }
    const count = this.layer.querySelector("[data-added-count]");
    if (count) count.textContent = String(this.plugin.entriesFor(this.copyId).length);
    const chips = this.layer.querySelector(".bzhm-add-chips");
    if (chips) chips.innerHTML = this.addChipsHTML();
  }
  /** 结果滚到底：还有未渲染的就追加一批，保留当前滚动位置 */
  handleScroll(e) {
    var _a, _b, _c;
    const box = (_b = (_a = e.target) == null ? void 0 : _a.closest) == null ? void 0 : _b.call(_a, "[data-add-results]");
    if (!box || !((_c = this.layer) == null ? void 0 : _c.contains(box))) return;
    const total = this.addGroups.reduce((n, g) => n + g.items.length, 0) + (this.addCustom ? 1 : 0);
    if (this.addRendered >= total) return;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 24) {
      this.addRendered += 20;
      const top = box.scrollTop;
      box.innerHTML = this.addResultsHTML();
      this.hydrateIcons(box);
      box.scrollTop = top;
    }
  }
  /* ---------------- 设置 ---------------- */
  settingsHTML() {
    const tabs = [
      { id: "general", n: "常规", i: "float" },
      { id: "entries", n: "入口", i: "grip", c: String(this.plugin.registry.all().length) },
      { id: "timeline", n: "时间线", i: "graph", c: "L2" }
    ];
    return `<div class="bzhm-mdl-card bzhm-mdl-card--set" role="dialog" aria-modal="true" aria-label="设置">
      ${this.modalHead("设置")}
      <div class="bzhm-set-shell">
        <nav class="bzhm-set-nav" aria-label="设置分组">
          ${tabs.map((t) => `<button type="button" class="bzhm-set-tab${this.setTab === t.id ? " bzhm-is-on" : ""}" data-set-tab="${t.id}">${iconHtml(t.i, 14)}<span>${t.n}</span>${t.c ? `<span class="bzhm-set-count">${t.c}</span>` : ""}</button>`).join("")}
        </nav>
        <div class="bzhm-set-pane bzhm-noscroll">${this.settingsPaneHTML()}</div>
      </div>
      <div class="bzhm-mdl-foot">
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
    return `<div class="bzhm-set-pane-head"><h4>常规</h4></div>
      <div class="bzhm-set-group"><h5>打开时</h5>
        ${this.setRowHTML("默认形态", void 0, this.segmentHTML("form", [
      { v: "float", n: "浮窗" },
      { v: "bottom", n: "底栏" },
      { v: "last", n: "上次" }
    ], form, "默认形态"))}
        ${this.setRowHTML("缩略形态", void 0, this.switchHTML("hover-expand", this.plugin.hoverExpand, "缩略形态"))}
        ${this.setRowHTML("恢复上次位置", void 0, this.switchHTML("restore-float", this.plugin.restoreFloat, "恢复上次位置"))}
        ${this.setRowHTML(
      "拖动引导",
      void 0,
      '<button type="button" class="bzhm-mdl-link" data-replay-hint>再看一次</button>'
    )}
      </div>
      <div class="bzhm-set-group"><h5>外观</h5>
        ${this.setRowHTML("动效", void 0, this.segmentHTML("motion", [
      { v: "full", n: "完整" },
      { v: "lite", n: "轻" },
      { v: "off", n: "关" }
    ], this.plugin.motionPref, "动效档位"))}
        ${this.setRowHTML("舒适密度", void 0, this.switchHTML("density", this.plugin.density === "comfort", "舒适密度"))}
      </div>
      <div class="bzhm-set-group"><h5>浮窗</h5>
        ${this.setRowHTML("默认尺寸", void 0, this.segmentHTML("size", [
      { v: "840", n: "840 × 600" },
      { v: "720", n: "720 × 520" },
      { v: "last", n: "跟随上次" }
    ], this.plugin.sizePreset, "默认尺寸预设"))}
        ${this.setRowHTML("两栏比例", `入口 ${pct}% · 时间线 ${100 - pct}%`, `<button type="button" class="bzhm-mdl-link" data-split-reset>复位 46%</button>`)}
      </div>
      <div class="bzhm-set-group"><h5>脚本</h5>
        ${this.setRowHTML("执行脚本前确认", void 0, this.switchHTML("script-confirm", this.plugin.getData().confirmScripts !== false, "执行脚本前确认"))}
      </div>`;
  }
  entriesPaneHTML() {
    const all = this.plugin.registry.all();
    const rows = all.map((e) => {
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const sub = entrySubText(e);
      return `<div class="bzhm-set-entry" data-entry-id="${escapeHtml2(e.id)}">
        <span class="bzhm-set-grip" title="拖动排序">${iconHtml("grip", 12)}</span>
        <span class="bzhm-set-ic" style="color:${escapeHtml2(e.color || "#6E56CF")};background:color-mix(in srgb, ${escapeHtml2(e.color || "#6E56CF")} 11%, transparent)">${entryGlyphHtml(e, 13)}</span>
        <div class="bzhm-set-main"><b>${escapeHtml2(e.name)}</b><span>${escapeHtml2(sub)}</span></div>
        ${this.switchHTML(`entry:${e.id}`, !hidden, `显示入口 ${e.name}`)}
      </div>`;
    }).join("");
    return `<div class="bzhm-set-pane-head"><h4>入口</h4></div>
      <div class="bzhm-set-entries bzhm-noscroll">${rows || '<p class="bzhm-set-note">还没有入口</p>'}</div>
      <button type="button" class="bzhm-set-addbtn" data-add-open>${iconHtml("plus", 13)}添加入口</button>`;
  }
  timelinePaneHTML() {
    const days = this.plugin.timelineDays;
    return `<div class="bzhm-set-pane-head"><h4>时间线</h4></div>
      <div class="bzhm-set-group"><h5>记录</h5>
        ${this.setRowHTML("记录我的操作", "读书、复习、记账这些动作会出现在今天的时间线", this.switchHTML("record-timeline", this.plugin.recordTimeline, "记录我的操作"))}
        ${this.setRowHTML("保留范围", "超过这个时间的记录自动收起", this.segmentHTML("days", [
      { v: "7", n: "7 天" },
      { v: "30", n: "30 天" },
      { v: "90", n: "90 天" }
    ], String(days), "保留范围"))}
        ${this.setRowHTML("数据源", "本机行为流 · smartcat-behavior.json", '<span class="bzhm-set-pill">只读</span>')}
      </div>
      <p class="bzhm-set-note">优先读 bz 的小橘行为流（smartcat-behavior.json），缺失或损坏时回退本机「打开记录」；不抓正文、不抓卡片内容，也不补假数据。</p>
      <div class="bzhm-set-actions"><button type="button" class="bzhm-mdl-btn" data-timeline-export>${iconHtml("download", 12)}导出 JSON</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger" data-timeline-clear>${iconHtml("trash", 12)}清空记录</button></div>`;
  }
  modalHead(title) {
    return `<div class="bzhm-mdl-head">
      <div class="bzhm-mdl-title"><h3>${escapeHtml2(title)}</h3>
        <button type="button" class="bzhm-mdl-x" data-mdl-close aria-label="关闭">${iconHtml("x", 16)}</button></div>
    </div>`;
  }
  setRowHTML(title, sub, control) {
    const subHTML = sub ? `<span>${escapeHtml2(sub)}</span>` : "";
    return `<div class="bzhm-set-row"><div class="bzhm-set-l"><b>${escapeHtml2(title)}</b>${subHTML}</div>${control}</div>`;
  }
  segmentHTML(key, options, value, label) {
    return `<div class="bzhm-set-seg" role="group"${label ? ` aria-label="${escapeHtml2(label)}"` : ""}>${options.map((o) => `<button type="button" data-set-seg="${escapeHtml2(key)}" data-value="${escapeHtml2(o.v)}" aria-pressed="${o.v === value ? "true" : "false"}"${o.v === value ? ' class="bzhm-is-on"' : ""}>${escapeHtml2(o.n)}</button>`).join("")}</div>`;
  }
  switchHTML(key, on, label) {
    return `<label class="bzhm-set-switch"><input type="checkbox" data-set-toggle="${escapeHtml2(key)}"${label ? ` aria-label="${escapeHtml2(label)}"` : ""}${on ? " checked" : ""}><i></i></label>`;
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
    new import_obsidian5.Notice(`已导出 ${actions.length} 条时间线记录`);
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
      tab.focus();
      return;
    }
    const add = target.closest("[data-add-action]");
    if (add) {
      const row = add.closest("[data-add-key]");
      const key = (row == null ? void 0 : row.dataset.addKey) || "";
      const candidate = key === "custom" ? this.addCustom : this.flatCandidates().find((c) => c.key === key);
      if (row && candidate) this.addCandidate(candidate, row);
      return;
    }
    const manage = target.closest("[data-open-settings]");
    if (manage) {
      this.openSettings(manage.dataset.openSettings || "entries", "add", { quiet: true });
      return;
    }
    if (target.closest("[data-add-open]")) {
      this.openAdd("settings", { quiet: true });
      return;
    }
    if (target.closest("[data-replay-hint]")) {
      this.replayGripHint();
      return;
    }
    if (target.closest("[data-split-reset]")) {
      this.plugin.resetSplit(this.copyId);
      this.renderSettings(true);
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
      } else if (key === "motion" && (value === "full" || value === "lite" || value === "off")) {
        this.plugin.setMotion(value);
        this.renderSettings(true);
      } else if (key === "size" && (value === "840" || value === "720" || value === "last")) {
        this.plugin.setSizePreset(value);
        this.renderSettings(true);
      }
    }
  }
  /** 再看一次拖动引导：宿主侧提供 replayGripHint()；拿不到时留交接，不阻塞设置层 */
  replayGripHint() {
    const rt = this.plugin.copies.get(this.copyId);
    const host = rt == null ? void 0 : rt.host;
    if (typeof (host == null ? void 0 : host.replayGripHint) === "function") {
      host.replayGripHint();
    } else {
      new import_obsidian5.Notice("拖动引导待宿主侧接入 replayGripHint()");
    }
  }
  handleInput(e) {
    const input = e.target;
    if (!input.matches("[data-add-search]")) return;
    this.addQuery = input.value;
    this.addRendered = 20;
    this.addResultsScroll = 0;
    this.searchDebounced();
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
    if (key === "density") {
      this.plugin.setDensity(input.checked ? "comfort" : "normal");
      this.renderSettings(true);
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
    if (!this.layer) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this.close();
      return;
    }
    if (e.key !== "Tab") return;
    const items = this.focusableInLayer();
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement;
    const inside = !!active && this.layer.contains(active);
    const first = items[0];
    const last = items[items.length - 1];
    e.preventDefault();
    const idx = active ? items.indexOf(active) : -1;
    if (e.shiftKey) {
      if (!inside || idx <= 0) last.focus();
      else items[idx - 1].focus();
    } else if (!inside || idx === items.length - 1) {
      first.focus();
    } else if (idx < 0) {
      first.focus();
    } else {
      items[idx + 1].focus();
    }
  }
  /**
   * 设置层原地更新：复用 layer 与遮罩，只替换 `.bzhm-set-pane` 的 innerHTML，
   * 不整窗重挂（不重播入场、不缩放）；保留滚动位置，重绘后按 key 恢复焦点。
   */
  renderSettings(preserveScroll = false) {
    if (!this.layer || this.mode !== "settings") return;
    const pane = this.layer.querySelector(".bzhm-set-pane");
    if (!pane) {
      this.mount(this.settingsHTML(), { quiet: true });
      return;
    }
    const top = preserveScroll ? pane.scrollTop : 0;
    const focusKey = this.captureFocusKey();
    pane.innerHTML = this.settingsPaneHTML();
    this.syncSetTabs();
    this.hydrateIcons(pane);
    pane.scrollTop = top;
    this.settingsScroll = top;
    this.restoreFocus(focusKey);
  }
  /** 原地更新后同步左侧导航的选中态（导航按钮本身不重绘） */
  syncSetTabs() {
    var _a;
    (_a = this.layer) == null ? void 0 : _a.querySelectorAll("[data-set-tab]").forEach((btn) => {
      btn.classList.toggle("bzhm-is-on", btn.dataset.setTab === this.setTab);
    });
  }
  /** 给面板/设置页复用：把设置层滚动位置留住 */
  captureSettingsScroll() {
    var _a;
    const pane = (_a = this.layer) == null ? void 0 : _a.querySelector(".bzhm-set-pane");
    if (pane) this.settingsScroll = pane.scrollTop;
  }
};
/* ---------------- 焦点：陷阱 / 还原 ---------------- */
_PaperOverlay.FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [href], [tabindex]:not([tabindex="-1"])';
var PaperOverlay = _PaperOverlay;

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

// src/companions.ts
var import_obsidian6 = require("obsidian");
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
var MANIFEST_TIMEOUT_MS = 8e3;
var MAIN_TIMEOUT_MS = 6e4;
var STYLES_TIMEOUT_MS = 3e4;
async function fetchText(url, timeoutMs, label) {
  const work = (0, import_obsidian6.requestUrl)({ url, method: "GET", throw: false }).then((r) => {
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
    const owner = entry.owner === "user" ? "手动" : "";
    const row = new import_obsidian9.Setting(this.listEl).setName(entry.name).setDesc([kind, owner, entrySubText(entry)].filter(Boolean).join(" · "));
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
    /** 行为流读取失败：面板 live dot 落琥珀，不清掉已有 L1 记录 */
    this.behaviorError = false;
    this.motionQuery = null;
    this.onMotionChange = () => this.applyBodyAttrs();
  }
  async onload() {
    var _a;
    this.data = this.normalizeData(
      (_a = await this.loadData().catch(() => null)) != null ? _a : {}
    );
    this.applyBodyAttrs();
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.motionQuery.addEventListener("change", this.onMotionChange);
    }
    this.scrubStaleDom();
    this.registerCompanions();
    this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    this.loadCustomEntries();
    this.vaultIndex = new VaultIndex(this.app);
    this.registerEvent(this.app.vault.on("create", () => this.vaultIndex.invalidate()));
    this.registerEvent(this.app.vault.on("delete", () => this.vaultIndex.invalidate()));
    this.registerEvent(this.app.vault.on("rename", () => this.vaultIndex.invalidate()));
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
    if (this.motionQuery) {
      this.motionQuery.removeEventListener("change", this.onMotionChange);
      this.motionQuery = null;
    }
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
    this.refreshEntries();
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
    this.refreshEntries();
    this.scheduleSave();
  }
  isCopyEntryHidden(copyId, entryId) {
    return (this.getCopyData(copyId).hidden || []).includes(entryId);
  }
  resetCopyEntries(copyId) {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.hidden = [];
    this.refreshEntries();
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
      badgeKind: (entry) => this.badgeKind(entry),
      badgeAction: (entry) => this.badgeAction(entry),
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
      timelineError: () => this.behaviorError,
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
  /** 整份重画：不可见副本只标脏，下次 show 时由宿主流程再画；不做全量 innerHTML 重建 */
  renderAll() {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) {
        rt.panel.markDirty();
        continue;
      }
      rt.panel.render();
      rt.host.refreshChrome();
    }
  }
  /** 只刷新可见副本的入口列（注册表 / 显隐 / 顺序 / 徽章状态变化） */
  refreshEntries() {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) {
        rt.panel.markDirty();
        continue;
      }
      rt.panel.renderEntries();
    }
  }
  /** 只刷新可见副本的时间线（行为流 / 打开记录 / 周历筛选变化） */
  refreshTimeline() {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) {
        rt.panel.markDirty();
        continue;
      }
      rt.panel.renderTimeline();
    }
  }
  /** 只刷新可见副本的 meta 行与 live dot（动静计数 / 读取状态变化） */
  refreshMeta() {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) {
        rt.panel.markDirty();
        continue;
      }
      rt.panel.renderMeta();
    }
  }
  /* ---------------- 入口执行 ---------------- */
  async runEntry(entry, copyId) {
    this.setActiveCopy(copyId);
    this.pushRecent(entry.id);
    this.refreshTimeline();
    this.refreshMeta();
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
    if (target.kind === "video") {
      await this.openWithDefaultPlayer(file);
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
  /** 视频走系统默认播放器：先 Obsidian 的 openWithDefaultApp，失败回退 Electron shell.openPath */
  async openWithDefaultPlayer(file) {
    var _a;
    const fallback = this.app.openWithDefaultApp;
    if (typeof fallback === "function") {
      try {
        await fallback.call(this.app, file.path);
        return;
      } catch (e) {
      }
    }
    const req = window.require;
    const shell = req == null ? void 0 : req("electron");
    if ((_a = shell == null ? void 0 : shell.shell) == null ? void 0 : _a.openPath) {
      try {
        const adapter = this.app.vault.adapter;
        const full = adapter.getFullPath ? adapter.getFullPath(file.path) : file.path;
        const err = await shell.shell.openPath(full);
        if (!err) return;
      } catch (e) {
      }
    }
    new import_obsidian10.Notice(`打开「${file.name}」失败：未找到可用的默认播放器`);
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
      desc: form.desc || (target.kind === "link" ? descFromLink(target.url || "") : target.path) || "",
      target
    };
    this.data.custom = [...this.data.custom || [], stored];
    this.registerStoredEntry(stored, this.data.custom.length - 1);
    this.scheduleSave();
    this.refreshEntries();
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
    this.refreshEntries();
  }
  isCustomEntry(entryId) {
    return (this.data.custom || []).some((e) => e.id === entryId);
  }
  getCustomEntries() {
    return [...this.data.custom || []];
  }
  loadCustomEntries() {
    var _a, _b, _c;
    let migrated = false;
    for (const entry of this.data.custom || []) {
      const path = ((_a = entry.target) == null ? void 0 : _a.path) || "";
      if (((_b = entry.target) == null ? void 0 : _b.kind) === "file" && /\.epub$/i.test(path) && (!entry.color || entry.color.toLowerCase() === TARGET_COLOR.file.toLowerCase())) {
        entry.color = "#2F9E5F";
        if (!entry.icon || entry.icon === TARGET_ICON.file) entry.icon = "book";
        migrated = true;
      }
      if (((_c = entry.target) == null ? void 0 : _c.kind) === "link" && entry.target.url) {
        const url = entry.target.url;
        if (isMachineLinkName(entry.name, url)) {
          const friendly = nameFromLink(url);
          if (friendly && friendly !== entry.name) {
            entry.name = friendly;
            migrated = true;
          }
        }
        if (!entry.desc || isUrlText(entry.desc)) {
          const friendly = descFromLink(url);
          if (friendly && friendly !== entry.desc) {
            entry.desc = friendly;
            migrated = true;
          }
        }
      }
    }
    if (this.mergeDuplicateLinkEntries()) migrated = true;
    (this.data.custom || []).forEach((entry, index) => this.registerStoredEntry(entry, index));
    if (migrated) this.scheduleSave();
  }
  /** 同一条链接被反复粘贴时只留一条；副本显隐、全局排序、最近记录一起收口 */
  mergeDuplicateLinkEntries() {
    var _a, _b, _c;
    const seen = /* @__PURE__ */ new Map();
    const next = [];
    for (const entry of this.data.custom || []) {
      const url = ((_a = entry.target) == null ? void 0 : _a.kind) === "link" ? (entry.target.url || "").trim() : "";
      if (!url) {
        next.push(entry);
        continue;
      }
      const key = this.linkMergeKey(url);
      const group = seen.get(key);
      if (!group) {
        seen.set(key, { keep: entry, dropped: [] });
        next.push(entry);
        continue;
      }
      this.mergeLinkEntry(group.keep, entry, url);
      group.dropped.push(entry);
    }
    const groups = [...seen.values()].filter((g) => g.dropped.length > 0);
    if (!groups.length) return false;
    this.data.custom = next;
    const removed = /* @__PURE__ */ new Set();
    for (const g of groups) for (const e of g.dropped) removed.add(e.id);
    for (const copy of this.data.copies || []) {
      const hidden = new Set(copy.hidden || []);
      for (const g of groups) {
        const ids = [g.keep.id, ...g.dropped.map((e) => e.id)];
        const anyVisible = ids.some((id) => !hidden.has(id));
        ids.forEach((id) => hidden.delete(id));
        if (!anyVisible) hidden.add(g.keep.id);
      }
      copy.hidden = [...hidden];
    }
    if ((_b = this.data.entryOrder) == null ? void 0 : _b.length) {
      this.data.entryOrder = this.data.entryOrder.filter((id) => !removed.has(id));
    }
    if ((_c = this.data.recent) == null ? void 0 : _c.length) {
      const latest = /* @__PURE__ */ new Map();
      for (const g of groups) {
        for (const e of g.dropped) {
          const hit = this.data.recent.find((r) => r.id === e.id);
          if (hit) latest.set(g.keep.id, Math.max(latest.get(g.keep.id) || 0, hit.at));
        }
      }
      this.data.recent = this.data.recent.filter((r) => !removed.has(r.id));
      for (const [id, at] of latest) {
        const existing = this.data.recent.find((r) => r.id === id);
        if (existing) existing.at = Math.max(existing.at, at);
        else this.data.recent.push({ id, at });
      }
      this.data.recent = this.data.recent.sort((a, b) => b.at - a.at).slice(0, 16);
    }
    return true;
  }
  /** 同一条链接的合并键：obsidian:// 按动作 + 库 + 解码后的笔记路径比较，避免编码差异 */
  linkMergeKey(url) {
    const info = linkInfoOf(url);
    if ((info == null ? void 0 : info.scheme) === "obsidian") {
      return `obsidian://${info.action.toLowerCase()}?vault=${info.vault}&file=${info.file}`;
    }
    return url;
  }
  /** 保留第一条；后来那条如果带用户自己起的名字 / 说明 / 图标，就补到保留项上 */
  mergeLinkEntry(into, from, url) {
    const defaultName = nameFromLink(url);
    const defaultDesc = descFromLink(url);
    const intoName = (into.name || "").trim();
    const fromName = (from.name || "").trim();
    if (fromName && fromName !== defaultName && (!intoName || intoName === defaultName)) {
      into.name = from.name;
    }
    const intoDesc = (into.desc || "").trim();
    const fromDesc = (from.desc || "").trim();
    if (fromDesc && fromDesc !== defaultDesc && (!intoDesc || intoDesc === defaultDesc || isUrlText(intoDesc))) {
      into.desc = from.desc;
    }
    if (!into.icon && from.icon) into.icon = from.icon;
    if (!into.color && from.color) into.color = from.color;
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
    if (spec) {
      const state = this.companionStates.get(entry.id);
      if (!state) return spec.desc;
      if (!isCompanionHealthy(state)) return "未安装";
      if (!state.enabled) return "已停用";
      return spec.desc;
    }
    const desc = (entry.desc || "").trim();
    if (desc) return desc;
    return badgeOfTarget(entry);
  }
  /** 徽章状态色：未安装琥珀 / 已停用灰；其余内容入口不着色 */
  badgeKind(entry) {
    if (!companionOf(entry.id)) return void 0;
    const state = this.companionStates.get(entry.id);
    if (!state) return void 0;
    if (!isCompanionHealthy(state)) return "warn";
    if (!state.enabled) return "off";
    return void 0;
  }
  /** hover 行时徽章换成的下一步文案 */
  badgeAction(entry) {
    const kind = this.badgeKind(entry);
    if (kind === "warn") return "点击安装 →";
    if (kind === "off") return "点击启用 →";
    return void 0;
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
      const changed = sig(next) !== sig(this.behaviorTimeline);
      this.behaviorTimeline = next;
      const hadError = this.behaviorError;
      this.behaviorError = false;
      if (changed) {
        this.refreshTimeline();
        this.refreshMeta();
      } else if (hadError) {
        this.refreshMeta();
      }
    } catch (e) {
      this.behaviorError = true;
      this.refreshMeta();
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
    this.refreshEntries();
    this.refreshMeta();
  }
  /** 面板每次显示时补一次状态（安装 / 启用后不必重开插件）；4 秒内不重复读盘 */
  refreshCompanionStates() {
    const now = Date.now();
    if (now - this.companionRefreshAt < 4e3) return;
    this.companionRefreshAt = now;
    const added = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    if (added > 0) this.refreshEntries();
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
        this.refreshEntries();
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
  /* ---------------- 显示档位：动效 / 密度 / 首次尺寸 ---------------- */
  /** 动效档位（用户在设置里选的原始值） */
  get motionPref() {
    const value = this.data.motion;
    return value === "lite" || value === "off" ? value : "full";
  }
  setMotion(value) {
    this.data.motion = value;
    this.scheduleSave();
    this.applyBodyAttrs();
  }
  /** 实际生效的档位：系统「减少动效」时按 off 走，JS 与 CSS 都读这个值 */
  get effectiveMotion() {
    var _a;
    if (this.motionPref === "off") return "off";
    if (typeof window !== "undefined" && ((_a = window.matchMedia) == null ? void 0 : _a.call(window, "(prefers-reduced-motion: reduce)").matches)) return "off";
    return this.motionPref;
  }
  /** 辅助字号密度 */
  get density() {
    return this.data.density === "comfort" ? "comfort" : "normal";
  }
  setDensity(value) {
    this.data.density = value;
    this.scheduleSave();
    this.applyBodyAttrs();
  }
  /** 首次打开浮窗用的尺寸预设；'last' 表示沿用上次尺寸 */
  get sizePreset() {
    const value = this.data.sizePreset;
    return value === "720" || value === "last" ? value : "840";
  }
  setSizePreset(value) {
    this.data.sizePreset = value;
    this.scheduleSave();
  }
  /** 把档位写到 body，CSS 与各宿主统一按属性取，不再各自读设置 */
  applyBodyAttrs() {
    if (typeof document === "undefined" || !document.body) return;
    const body = document.body;
    body.dataset.bzhmMotion = this.effectiveMotion;
    body.dataset.bzhmDensity = this.density;
    body.dataset.bzhmPlatform = import_obsidian10.Platform.isWin ? "win" : import_obsidian10.Platform.isMacOS ? "mac" : "other";
  }
  /** 是否记录 L2 动作；关掉后时间线不再增长，旧记录保留 */
  get recordTimeline() {
    return this.data.recordTimeline !== false;
  }
  setRecordTimeline(value) {
    this.data.recordTimeline = value;
    this.scheduleSave();
    this.refreshTimeline();
    this.refreshMeta();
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
    this.refreshTimeline();
    this.refreshMeta();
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
          hidden: Array.isArray(item.hidden) ? item.hidden.map(String) : [],
          gripHintDone: item.gripHintDone === true,
          gripOpens: Number.isFinite(item.gripOpens) ? Math.max(0, Math.floor(item.gripOpens)) : 0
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
    data.motion = data.motion === "lite" || data.motion === "off" ? data.motion : "full";
    data.density = data.density === "comfort" ? "comfort" : "normal";
    data.sizePreset = data.sizePreset === "720" || data.sizePreset === "last" ? data.sizePreset : "840";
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
        this.refreshEntries();
      },
      unregister: (id) => {
        this.registry.unregister(id);
        this.refreshEntries();
      },
      unregisterOwner: (owner) => {
        this.registry.unregisterByOwner(owner);
        this.refreshEntries();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvbWFpbi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9rbm93bi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9yZWdpc3RyeS50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9wYW5lbC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9ob3N0L2hvc3QudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvaG9zdC92aWV3LnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL3BhcGVyLW92ZXJsYXlzLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvbmZpcm0tbW9kYWwudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvdGFyZ2V0cy50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy92YXVsdC1pbmRleC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9iZWhhdmlvci50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9jb21wYW5pb25zLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2luc3RhbGwtbW9kYWwudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvcHktZW50cmllcy1tb2RhbC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXHJcbiAqIGJ6IGhvbWUg4oCUIOmAmueUqOWFpeWPoyArIOWPr+WBnOmdoOWkluWjs+OAglxyXG4gKlxyXG4gKiDmnKzouqvkuI3muLLmn5Pku7vkvZXln5/nmoTlhoXlrrnvvJrlhaXlj6PmnaXoh6rjgIzlhoXnva7nmoTkuInkuKrphY3lpZfmj5Lku7bjgI0rXHJcbiAqIOOAjOiHquWKqOWPkeeOsOWFtuS7luaPkuS7tueahCAqLW9wZW4g5ZG95Luk44CNK+OAjOaJi+WKqOa3u+WKoOeahOeslOiusC/mlofku7Yv6ZO+5o6lL+iEmuacrOOAjStcclxuICog44CM5YW25LuW5o+S5Lu26YCa6L+HIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIg5Li75Yqo5rOo5YaM44CN44CCXHJcbiAqXHJcbiAqIOavj+S4quOAjOWJr+acrOOAjeaYr+S4gOWll+eLrOeri+eahCBQYW5lbCArIEhvc3RNYW5hZ2VyICsgdmlldyB0eXBl77yaXHJcbiAqIOWkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym+KApuKApu+8jFxyXG4gKiDmr4/ku73lia/mnKzlkIToh6rpmpDol4/kuI3lkIznmoTlhaXlj6PjgIJcclxuICovXHJcbmltcG9ydCB7IE5vdGljZSwgUGxhdGZvcm0sIFBsdWdpbiwgVEZpbGUgfSBmcm9tICdvYnNpZGlhbic7XHJcbmltcG9ydCB7XHJcbiAgQlJJREdFX0tFWSxcclxuICBFbnRyeVJlZ2lzdHJ5LFxyXG4gIHR5cGUgQnpIb21lQnJpZGdlLFxyXG4gIHR5cGUgQnpIb21lRW50cnksXHJcbiAgdHlwZSBFbnRyeVRhcmdldCxcclxuICB0eXBlIEVudHJ5VGFyZ2V0S2luZCxcclxufSBmcm9tICcuL3JlZ2lzdHJ5JztcclxuaW1wb3J0IHsgUGFuZWwsIHR5cGUgQmFkZ2VLaW5kLCB0eXBlIFBhbmVsUmVjZW50LCB0eXBlIFBhbmVsVGltZWxpbmVJdGVtLCB0eXBlIFF1aWNrS2luZCB9IGZyb20gJy4vcGFuZWwnO1xyXG5pbXBvcnQgeyBIb3N0TWFuYWdlciwgdHlwZSBIb3N0S2luZCB9IGZyb20gJy4vaG9zdC9ob3N0JztcclxuaW1wb3J0IHsgSG9tZVZpZXcsIGhvbWVWaWV3VHlwZSB9IGZyb20gJy4vaG9zdC92aWV3JztcclxuaW1wb3J0IHsgUGFwZXJPdmVybGF5IH0gZnJvbSAnLi9wYXBlci1vdmVybGF5cyc7XHJcbmltcG9ydCB7IHJlYWRCZWhhdmlvclRpbWVsaW5lIH0gZnJvbSAnLi9iZWhhdmlvcic7XHJcbmltcG9ydCB7XHJcbiAgQ09NUEFOSU9OUyxcclxuICBDT01QQU5JT05fQ09MT1IsXHJcbiAgY29tcGFuaW9uT2YsXHJcbiAgZW5hYmxlQ29tcGFuaW9uLFxyXG4gIGlzQ29tcGFuaW9uSGVhbHRoeSxcclxuICByZWFkQ29tcGFuaW9uU3RhdGUsXHJcbiAgdHlwZSBDb21wYW5pb25TdGF0ZSxcclxuICB0eXBlIENvbXBhbmlvblNwZWMsXHJcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcclxuaW1wb3J0IHsgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIH0gZnJvbSAnLi9pbnN0YWxsLW1vZGFsJztcclxuaW1wb3J0IHsgQ09NUEFOSU9OX09SREVSIH0gZnJvbSAnLi9rbm93bic7XHJcbmltcG9ydCB7XHJcbiAgVEFSR0VUX0NPTE9SLFxyXG4gIFRBUkdFVF9JQ09OLFxyXG4gIGJhZGdlT2ZUYXJnZXQsXHJcbiAgZGVzY0Zyb21MaW5rLFxyXG4gIGlzTWFjaGluZUxpbmtOYW1lLFxyXG4gIGlzU2FmZUV4dGVybmFsVXJsLFxyXG4gIGlzVXJsVGV4dCxcclxuICBsaW5rSW5mb09mLFxyXG4gIG5hbWVGcm9tTGluayxcclxuICB0YXJnZXRPZixcclxufSBmcm9tICcuL3RhcmdldHMnO1xyXG5pbXBvcnQgeyBWYXVsdEluZGV4IH0gZnJvbSAnLi92YXVsdC1pbmRleCc7XHJcbmltcG9ydCB7IEZpbGVTdWdnZXN0TW9kYWwgfSBmcm9tICcuL2FkZC1lbnRyeS1tb2RhbCc7XHJcbmltcG9ydCB7IENvbmZpcm1Nb2RhbCB9IGZyb20gJy4vY29uZmlybS1tb2RhbCc7XHJcbmltcG9ydCB7IENvcHlFbnRyaWVzTW9kYWwgfSBmcm9tICcuL2NvcHktZW50cmllcy1tb2RhbCc7XHJcblxyXG5leHBvcnQgaW50ZXJmYWNlIENvcHlEYXRhIHtcclxuICBpZDogc3RyaW5nO1xyXG4gIG5hbWU6IHN0cmluZztcclxuICBraW5kPzogc3RyaW5nO1xyXG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcclxuICBmbG9hdFNpemU/OiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsO1xyXG4gIC8qKiDov5nku73lia/mnKzkuI3mmL7npLrnmoTlhaXlj6MgaWQgKi9cclxuICBoaWRkZW4/OiBzdHJpbmdbXTtcclxuICAvKiog6aaW5qyh5ouW5Yqo5byV5a+877ya5bey57uP5YGc6Z2g6L+H77yI5rC45LmF5pS26LW35o+Q56S677yJICovXHJcbiAgZ3JpcEhpbnREb25lPzogYm9vbGVhbjtcclxuICAvKiog6aaW5qyh5ouW5Yqo5byV5a+877ya5omT5byA6L+H5Yeg5qyh77yI5YmNIDMg5qyh5bi45pi+IGdyaXDvvIkgKi9cclxuICBncmlwT3BlbnM/OiBudW1iZXI7XHJcbn1cclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgU3RvcmVkRW50cnkge1xyXG4gIGlkOiBzdHJpbmc7XHJcbiAgbmFtZTogc3RyaW5nO1xyXG4gIGljb24/OiBzdHJpbmc7XHJcbiAgY29sb3I/OiBzdHJpbmc7XHJcbiAgZGVzYz86IHN0cmluZztcclxuICB0YXJnZXQ6IEVudHJ5VGFyZ2V0O1xyXG59XHJcblxyXG5leHBvcnQgaW50ZXJmYWNlIFBsdWdpbkRhdGEge1xyXG4gIGNvcGllcz86IENvcHlEYXRhW107XHJcbiAgYWN0aXZlPzogc3RyaW5nO1xyXG4gIGN1c3RvbT86IFN0b3JlZEVudHJ5W107XHJcbiAgY29uZmlybVNjcmlwdHM/OiBib29sZWFuO1xyXG4gIC8qKiDpu5jorqTlvaLmgIHvvJrmta7nqpcgLyDlupXmoI8gLyDkuIrmrKHvvJvlj6rlvbHlk43kuYvlkI7miZPlvIDnmoTpnaLmnb8gKi9cclxuICBkZWZhdWx0Rm9ybT86ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0JztcclxuICAvKiog57yp55Wl5b2i5oCB5piv5ZCm5oKs5YGc55+t5pqC5bGV5byAICovXHJcbiAgaG92ZXJFeHBhbmQ/OiBib29sZWFuO1xyXG4gIC8qKiDph43lkK/lkI7mmK/lkKblm57liLDkuIrmrKHnmoTokL3ngrnkuI7lsLrlr7ggKi9cclxuICByZXN0b3JlRmxvYXQ/OiBib29sZWFuO1xyXG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c5Yiw5pe26Ze057q/ICovXHJcbiAgcmVjb3JkVGltZWxpbmU/OiBib29sZWFuO1xyXG4gIC8qKiDml7bpl7Tnur/kv53nlZnojIPlm7TvvIjlpKnvvIkgKi9cclxuICB0aW1lbGluZURheXM/OiA3IHwgMzAgfCA5MDtcclxuICAvKiog5pyA6L+R5omT5byA6L+H55qE5YWl5Y+j77ya6Leo5Ymv5pys44CB5oyJ5pe26Ze05YCS5bqP77yM5pyA5aSa55WZIDE2IOadoSAqL1xyXG4gIHJlY2VudD86IEFycmF5PHsgaWQ6IHN0cmluZzsgYXQ6IG51bWJlciB9PjtcclxuICAvKiog55So5oi35Zyo6K6+572u6aG15ouW6L+H5LmL5ZCO55qE5YWo5bGA6Z2i5p2/5YWl5Y+j6aG65bqP77yIaWQg5YiX6KGo77yb5pyq5YiX5Yiw55qE5oyJ5Y6fIG9yZGVyIOaOkuWcqOWQjumdou+8iSAqL1xyXG4gIGVudHJ5T3JkZXI/OiBzdHJpbmdbXTtcclxuICAvKiog5Yqo5pWI5qGj5L2N77ya5a6M5pW0IC8g6L27IC8g5YWz77yb5Y+m5Y+X57O757uf44CM5YeP5bCR5Yqo5pWI44CN5b2x5ZONICovXHJcbiAgbW90aW9uPzogJ2Z1bGwnIHwgJ2xpdGUnIHwgJ29mZic7XHJcbiAgLyoqIOmmluasoeaJk+W8gOa1rueql+eahOWwuuWvuOmihOiuviAqL1xyXG4gIHNpemVQcmVzZXQ/OiAnODQwJyB8ICc3MjAnIHwgJ2xhc3QnO1xyXG4gIC8qKiDovoXliqnlrZflj7flr4bluqbvvJrmoIflh4YgLyDoiJLpgIIgKi9cclxuICBkZW5zaXR5PzogJ25vcm1hbCcgfCAnY29tZm9ydCc7XHJcbiAgLyoqIOeUqOaIt+eCueOAjOa4heepuuiusOW9leOAjeeahOaXtumXtO+8muaXqeS6juWug+eahOihjOS4uua1geS4jeWGjeaYvuekuu+8jOS5i+WQjueahOaWsOWKqOS9nOeFp+W4uOWHuueOsCAqL1xyXG4gIGJlaGF2aW9yQ2xlYXJlZEF0PzogbnVtYmVyO1xyXG4gIC8qKiDml6fniYjljZXpnaLmnb/lrZfmrrXvvIzku4XnlKjkuo7ov4Hnp7sgKi9cclxuICBraW5kPzogc3RyaW5nO1xyXG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcclxuICBmbG9hdFNpemU/OiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsO1xyXG4gIGhpZGRlbj86IHN0cmluZ1tdO1xyXG59XHJcblxyXG5leHBvcnQgaW50ZXJmYWNlIENvcHlSdW50aW1lIHtcclxuICBkYXRhOiBDb3B5RGF0YTtcclxuICBwYW5lbDogUGFuZWw7XHJcbiAgaG9zdDogSG9zdE1hbmFnZXI7XHJcbiAgcGFwZXI6IFBhcGVyT3ZlcmxheTtcclxufVxyXG5cclxuLyoqIOWGhee9ruaPkuS7tuWFpeWPo+etieeahOWRveS7pOazqOWGjOS4iumZkO+8muWImuWQr+eUqOaXtiBjb21tYW5kcyDooajopoHnrYkgb25sb2FkIOi3keWujCAqL1xyXG5jb25zdCBDT01NQU5EX1dBSVRfTVMgPSAxMjAwMDtcclxuLyoqIOaJi+WKqOWFpeWPo+aOkuWcqOWGhee9ruWfn+S5i+WQjuOAgeiHquWKqOWPkeeOsOWRveS7pOS5i+WJjSAqL1xyXG5jb25zdCBDVVNUT01fT1JERVIgPSA0MDA7XHJcbi8qKiDov5nkupvkuabmlofku7bkuI3otbAgT2JzaWRpYW4g55qE6buY6K6k5omT5byA5pa55byP77yM5Lqk57uZIGJ6IFJlYWRlciAqL1xyXG5jb25zdCBSRUFERVJfRVhURU5TSU9OUyA9IG5ldyBTZXQoWydlcHViJywgJ21vYmknLCAnYXp3MycsICdmYjInLCAnY2J6J10pO1xyXG5cclxuLyoqXHJcbiAqIGJ6IFJlYWRlciDlnKjov5DooYzmnJ/mjILlh7rmnaXnmoTmnIDlsI/mjqXlj6PjgIJcclxuICpcclxuICogYHJlYWRlckFwaWAg5Y+q5om/6K+65aSN5Lmg55u45YWz6IO95Yqb77yM5rKh5pyJ5byA5Lmm77yb6L+Z6YeM55So5o+S5Lu25a6e5L6L5LiK55qEXHJcbiAqIGByZXBvLmJ5UGF0aGAg5LiOIHB1YmxpYyDnmoQgYG9wZW5Cb29rYOOAgmBhZGRQYXRoc1RvU2hlbGZgIOaYr+WGhemDqOaWueazle+8jFxyXG4gKiDku4XnlKjkuo7miorliJrmi5bov5vlupPjgIHov5jmsqHov5vkuabmnrbnmoTmlrDkuabnmbvorrDkuIDmrKHvvIzmi7/kuI3liLDlsLHmjInmnKrmlLblvZXlpITnkIbjgIJcclxuICovXHJcbmludGVyZmFjZSBCelJlYWRlclBsdWdpbkxpa2Uge1xyXG4gIHJlcG8/OiB7IGJ5UGF0aD86IChwYXRoOiBzdHJpbmcpID0+IHVua25vd24gfTtcclxuICBvcGVuQm9vaz86IChib29rOiB1bmtub3duKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcclxuICBhZGRQYXRoc1RvU2hlbGY/OiAocGF0aHM6IHN0cmluZ1tdKSA9PiBQcm9taXNlPHZvaWQ+O1xyXG59XHJcblxyXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBCekhvbWVQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xyXG4gIHJlZ2lzdHJ5ID0gbmV3IEVudHJ5UmVnaXN0cnkoKTtcclxuICBjb3BpZXMgPSBuZXcgTWFwPHN0cmluZywgQ29weVJ1bnRpbWU+KCk7XHJcbiAgYWN0aXZlSWQgPSAnbWFpbic7XHJcbiAgcHJpdmF0ZSBkYXRhOiBQbHVnaW5EYXRhID0ge307XHJcbiAgcHJpdmF0ZSBjb21wYW5pb25TdGF0ZXMgPSBuZXcgTWFwPHN0cmluZywgQ29tcGFuaW9uU3RhdGU+KCk7XHJcbiAgcHJpdmF0ZSBjb21wYW5pb25SZWZyZXNoQXQgPSAwO1xyXG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHNjcmlwdENvbmZpcm1lZCA9IGZhbHNlO1xyXG4gIC8qKiBieiDooYzkuLrmtYHmmKDlsITlh7rnmoTml7bpl7Tnur/vvJvkuLrnqbrml7blm57pgIDmnKzmnLrmiZPlvIDorrDlvZUgKi9cclxuICBwcml2YXRlIGJlaGF2aW9yVGltZWxpbmU6IFBhbmVsVGltZWxpbmVJdGVtW10gPSBbXTtcclxuICBwcml2YXRlIGJlaGF2aW9yUmVhZGluZyA9IGZhbHNlO1xyXG4gIHByaXZhdGUgYmVoYXZpb3JSZWFkQXQgPSAwO1xyXG4gIHByaXZhdGUgYmVoYXZpb3JSZWZyZXNoVGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDooYzkuLrmtYHor7vlj5blpLHotKXvvJrpnaLmnb8gbGl2ZSBkb3Qg6JC955Cl54+A77yM5LiN5riF5o6J5bey5pyJIEwxIOiusOW9lSAqL1xyXG4gIHByaXZhdGUgYmVoYXZpb3JFcnJvciA9IGZhbHNlO1xyXG4gIHByaXZhdGUgbW90aW9uUXVlcnk6IE1lZGlhUXVlcnlMaXN0IHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOW6k+WGheaWh+S7tue0ouW8le+8mummluasoeaJk+W8gOa3u+WKoOmhteaXtuaehOW7uu+8jOW6k+WPmOabtOWQjue9ruiEj+mHjeW7uiAqL1xyXG4gIHZhdWx0SW5kZXg6IFZhdWx0SW5kZXg7XHJcblxyXG4gIHByaXZhdGUgb25Nb3Rpb25DaGFuZ2UgPSAoKTogdm9pZCA9PiB0aGlzLmFwcGx5Qm9keUF0dHJzKCk7XHJcblxyXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIHRoaXMuZGF0YSA9IHRoaXMubm9ybWFsaXplRGF0YShcclxuICAgICAgKChhd2FpdCB0aGlzLmxvYWREYXRhKCkuY2F0Y2goKCkgPT4gbnVsbCkpIGFzIFBsdWdpbkRhdGEgfCBudWxsKSA/PyB7fSxcclxuICAgICk7XHJcbiAgICB0aGlzLmFwcGx5Qm9keUF0dHJzKCk7XHJcbiAgICAvLyDns7vnu5/jgIzlh4/lsJHliqjmlYjjgI3lvIDlhbPlj5jljJbml7bliLfmlrAgYm9keSDmoaPkvY3vvIhlZmZlY3RpdmVNb3Rpb24g5Lya5oyJIHJlZHVjZSDokL3liLAgb2Zm77yJXHJcbiAgICBpZiAodHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiYgdHlwZW9mIHdpbmRvdy5tYXRjaE1lZGlhID09PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgIHRoaXMubW90aW9uUXVlcnkgPSB3aW5kb3cubWF0Y2hNZWRpYSgnKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKTtcclxuICAgICAgdGhpcy5tb3Rpb25RdWVyeS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCB0aGlzLm9uTW90aW9uQ2hhbmdlKTtcclxuICAgIH1cclxuXHJcbiAgICAvLyDkuIrkuIDmrKHlkK/nlKgv54Ot6YeN6L295Y+v6IO955WZ5LiL5rKh5pS25Zue55qE5rWu5bGC77yI5o+S5Lu26KKr56aB55So5pe26KeG5Zu+6L+Y5Zyo44CBZGlzcG9zZSDmsqHova7liLDvvInvvJpcclxuICAgIC8vIOWFiOaKiuiHquW3seWutueahOaui+eVmSBET00g5pS25bmy5YeA77yM5ZCm5YiZ5Lya5Ye6546w5Lik5Lu96Z2i5p2/5Y+g5Zyo5LiA6LW3XHJcbiAgICB0aGlzLnNjcnViU3RhbGVEb20oKTtcclxuXHJcbiAgICB0aGlzLnJlZ2lzdGVyQ29tcGFuaW9ucygpO1xyXG4gICAgdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgdGhpcy5sb2FkQ3VzdG9tRW50cmllcygpO1xyXG5cclxuICAgIHRoaXMudmF1bHRJbmRleCA9IG5ldyBWYXVsdEluZGV4KHRoaXMuYXBwKTtcclxuICAgIC8vIOW6k+WGheWiniAvIOWIoCAvIOaUueWQjeWQjue9ruiEj++8muS4i+asoeaQnOe0ouaIluWPlui3r+W+hOaXtumHjeW7uu+8jOS4jeWcqOS6i+S7tumHjOWQjOatpeaJq+ebmFxyXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdjcmVhdGUnLCAoKSA9PiB0aGlzLnZhdWx0SW5kZXguaW52YWxpZGF0ZSgpKSk7XHJcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ2RlbGV0ZScsICgpID0+IHRoaXMudmF1bHRJbmRleC5pbnZhbGlkYXRlKCkpKTtcclxuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC52YXVsdC5vbigncmVuYW1lJywgKCkgPT4gdGhpcy52YXVsdEluZGV4LmludmFsaWRhdGUoKSkpO1xyXG5cclxuICAgIGZvciAoY29uc3QgY29weSBvZiB0aGlzLmRhdGEuY29waWVzIHx8IFtdKSB0aGlzLmNyZWF0ZVJ1bnRpbWUoY29weSk7XHJcbiAgICB0aGlzLmFjdGl2ZUlkID0gdGhpcy5kYXRhLmFjdGl2ZSAmJiB0aGlzLmNvcGllcy5oYXModGhpcy5kYXRhLmFjdGl2ZSlcclxuICAgICAgPyB0aGlzLmRhdGEuYWN0aXZlXHJcbiAgICAgIDogKHRoaXMuY29waWVzLmtleXMoKS5uZXh0KCkudmFsdWUgfHwgJ21haW4nKTtcclxuXHJcbiAgICAvLyDluIPlsYDlsLHnu6rlkI7lho3miavkuIDmrKHvvJrliKvnmoTmj5Lku7blj6/og73mr5TmnKzmj5Lku7bmmZogb25sb2Fk77yM6YKj5pe25ZG95Luk6KGo6L+Y5rKh6ZO65ruhXHJcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XHJcbiAgICAgIHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcclxuICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcclxuICAgICAgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICAgIH0pO1xyXG5cclxuICAgIHRoaXMucmVnaXN0ZXJDb21tYW5kcygpO1xyXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKCkgPT4ge1xyXG4gICAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpO1xyXG4gICAgfSkpO1xyXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignZmlsZS1tZW51JywgKG1lbnUsIGZpbGUpID0+IHtcclxuICAgICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xyXG4gICAgICBtZW51LmFkZEl0ZW0oKGl0ZW0pID0+IGl0ZW1cclxuICAgICAgICAuc2V0VGl0bGUoJ+a3u+WKoOWIsCBieiBob21lJylcclxuICAgICAgICAuc2V0SWNvbignbGF5b3V0LWdyaWQnKVxyXG4gICAgICAgIC5vbkNsaWNrKCgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuQWRkRm9yUGF0aChmaWxlLnBhdGgpKSk7XHJcbiAgICB9KSk7XHJcblxyXG4gICAgdGhpcy5pbnN0YWxsQnJpZGdlKCk7XHJcblxyXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgYXdhaXQgcnQuaG9zdC5yZXN0b3JlKCk7XHJcbiAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcclxuICB9XHJcblxyXG4gIC8qKiDmuIXmjonkuIrkuIDova7mj5Lku7blrp7kvovnlZnlnKggRE9NIOmHjOeahOWkluWjs++8iOa1ruWxguOAgee8qeeVpeinpuWPkeeJqeOAgeiQveeCueWxguOAgeS4tOaXtuexu++8iSAqL1xyXG4gIHByaXZhdGUgc2NydWJTdGFsZURvbSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGp1bmsgPSBbXHJcbiAgICAgICcuYnotaG9tZS1mbG9hdC1sYXllcicsICcuYnotaG9tZS1wb3AtbGF5ZXInLCAnLmJ6LWhvbWUtYm90dG9tJywgJy5iei1ob21lLWlzbGFuZCcsXHJcbiAgICAgICcuYnotaG9tZS1lZGdlJywgJy5iei1ob21lLXN0YXR1c2JhcicsICcuYnotaG9tZS1yaWJib24nLCAnLmJ6LWhvbWUtaGVhZGVyLWFjdGlvbicsXHJcbiAgICAgICcuYnotaG9tZS1kcm9wLXpvbmUnLCAnLmJ6LWhvbWUtZHJvcC1oaW50JywgJy5iei1ob21lLWRyb3Atd2FzaCcsICcuYnotaG9tZS1tb3Rpb24tZ2hvc3QnLFxyXG4gICAgICAnLmJ6LWhvbWUtaG9zdCcsXHJcbiAgICBdO1xyXG4gICAgZm9yIChjb25zdCBzZWwgb2YganVuaykgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChzZWwpLmZvckVhY2goKGVsKSA9PiBlbC5yZW1vdmUoKSk7XHJcbiAgICBjb25zdCBjbGFzc2VzID0gWydiei1ob21lLXNwb3QnLCAnYnotaG9tZS10YWItZ2xvdycsICdiei1ob21lLXZpZXctY29udGVudC0tdGFiJyxcclxuICAgICAgJ2J6LWhvbWUtdmlldy1jb250ZW50LS1zaWRlJywgJ2J6LWhvbWUtaG9zdC0tZHJhZy1naG9zdCcsICdiei1ob21lLWhvc3QtLWRyYWdnaW5nJyxcclxuICAgICAgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tYm90dG9tJywgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0taXNsYW5kJyxcclxuICAgICAgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tZWRnZS1sZWZ0JywgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tZWRnZS1yaWdodCcsXHJcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLXJpYmJvbicsICdiei1ob21lLXRyaWdnZXItZW50ZXItLXN0YXR1c2JhcicsXHJcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLWhlYWRlciddO1xyXG4gICAgZm9yIChjb25zdCBjbHMgb2YgY2xhc3NlcykgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChgLiR7Y2xzfWApLmZvckVhY2goKGVsKSA9PiBlbC5jbGFzc0xpc3QucmVtb3ZlKGNscykpO1xyXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLndvcmtzcGFjZS1sZWFmLWNvbnRlbnRbZGF0YS10eXBlXj1cImJ6LWhvbWUtdmlld1wiXScpLmZvckVhY2goKGVsKSA9PiBlbC5yZW1vdmVBdHRyaWJ1dGUoJ2RhdGEtdHlwZScpKTtcclxuICB9XHJcblxyXG4gIG9udW5sb2FkKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMubW90aW9uUXVlcnkpIHtcclxuICAgICAgdGhpcy5tb3Rpb25RdWVyeS5yZW1vdmVFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCB0aGlzLm9uTW90aW9uQ2hhbmdlKTtcclxuICAgICAgdGhpcy5tb3Rpb25RdWVyeSA9IG51bGw7XHJcbiAgICB9XHJcbiAgICBpZiAoKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSkge1xyXG4gICAgICBkZWxldGUgKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXTtcclxuICAgIH1cclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHJ0Lmhvc3QuZGlzcG9zZSgpO1xyXG4gICAgdGhpcy5mbHVzaERhdGEoKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5Ymv5pysIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgdmlld1R5cGVPZihjb3B5SWQ6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gaG9tZVZpZXdUeXBlKGNvcHlJZCk7XHJcbiAgfVxyXG5cclxuICBnZXRDb3B5RGF0YShjb3B5SWQ6IHN0cmluZyk6IENvcHlEYXRhIHtcclxuICAgIHJldHVybiB0aGlzLmNvcGllcy5nZXQoY29weUlkKT8uZGF0YVxyXG4gICAgICA/PyAodGhpcy5kYXRhLmNvcGllcyB8fCBbXSkuZmluZCgoYykgPT4gYy5pZCA9PT0gY29weUlkKVxyXG4gICAgICA/PyB7IGlkOiBjb3B5SWQsIG5hbWU6ICfkuLvpnaLmnb8nIH07XHJcbiAgfVxyXG5cclxuICBjb3B5TmFtZShjb3B5SWQ6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gdGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLm5hbWU7XHJcbiAgfVxyXG5cclxuICBhY3RpdmVSdW50aW1lKCk6IENvcHlSdW50aW1lIHwgbnVsbCB7XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldCh0aGlzLmFjdGl2ZUlkKTtcclxuICAgIGlmIChydCkgcmV0dXJuIHJ0O1xyXG4gICAgY29uc3QgZmlyc3QgPSB0aGlzLmNvcGllcy52YWx1ZXMoKS5uZXh0KCk7XHJcbiAgICByZXR1cm4gZmlyc3QuZG9uZSA/IG51bGwgOiBmaXJzdC52YWx1ZTtcclxuICB9XHJcblxyXG4gIHNldEFjdGl2ZUNvcHkoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5jb3BpZXMuaGFzKGNvcHlJZCkgfHwgdGhpcy5hY3RpdmVJZCA9PT0gY29weUlkKSByZXR1cm47XHJcbiAgICB0aGlzLmFjdGl2ZUlkID0gY29weUlkO1xyXG4gICAgdGhpcy5kYXRhLmFjdGl2ZSA9IGNvcHlJZDtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICAvKiog6L+Z5Lu95Ymv5pys5a6e6ZmF5pi+56S655qE5YWl5Y+j77ya5YWo5bGA5rOo5YaM6KGo5YeP5Y675pys5Ymv5pys6ZqQ6JeP55qEIGlkICovXHJcbiAgZW50cmllc0Zvcihjb3B5SWQ6IHN0cmluZyk6IEJ6SG9tZUVudHJ5W10ge1xyXG4gICAgY29uc3QgaGlkZGVuID0gbmV3IFNldCh0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkuaGlkZGVuIHx8IFtdKTtcclxuICAgIGNvbnN0IGxpc3QgPSB0aGlzLnJlZ2lzdHJ5Lmxpc3QoKS5maWx0ZXIoKGUpID0+ICFoaWRkZW4uaGFzKGUuaWQpKTtcclxuICAgIGNvbnN0IG9yZGVyID0gdGhpcy5kYXRhLmVudHJ5T3JkZXIgfHwgW107XHJcbiAgICBpZiAoIW9yZGVyLmxlbmd0aCkgcmV0dXJuIGxpc3Q7XHJcbiAgICBjb25zdCByYW5rID0gbmV3IE1hcChvcmRlci5tYXAoKGlkLCBpKSA9PiBbaWQsIGldKSk7XHJcbiAgICAvLyDnqLPlrprmjpLluo/vvJrnlKjmiLfmjpLov4fnmoTmjInnlKjmiLfpobrluo/vvIzmsqHmjpLov4fnmoTkv53mjIHljp8gb3JkZXLvvIjmlrDoo4XnmoTlhaXlj6PokL3lnKjmnKvlsL7vvIlcclxuICAgIHJldHVybiBsaXN0LnNvcnQoKGEsIGIpID0+IChyYW5rLmdldChhLmlkKSA/PyBOdW1iZXIuTUFYX1NBRkVfSU5URUdFUilcclxuICAgICAgLSAocmFuay5nZXQoYi5pZCkgPz8gTnVtYmVyLk1BWF9TQUZFX0lOVEVHRVIpKTtcclxuICB9XHJcblxyXG4gIC8qKiDorr7nva7pobXjgIzlhaXlj6PjgI3mi5bliqjmjpLluo/lkI7lhpnlm57vvJvlhajlsYDnlJ/mlYjvvIzmiYDmnInlia/mnKznmoTlhaXlj6PliJflkIzmraXph43nlLsgKi9cclxuICBzZXRFbnRyeU9yZGVyKGlkczogc3RyaW5nW10pOiB2b2lkIHtcclxuICAgIGNvbnN0IG5leHQgPSBbLi4ubmV3IFNldChpZHMuZmlsdGVyKChpZCkgPT4gdHlwZW9mIGlkID09PSAnc3RyaW5nJyAmJiBpZCkpXTtcclxuICAgIGNvbnN0IHByZXYgPSB0aGlzLmRhdGEuZW50cnlPcmRlciB8fCBbXTtcclxuICAgIGlmIChuZXh0Lmxlbmd0aCA9PT0gcHJldi5sZW5ndGggJiYgbmV4dC5ldmVyeSgoaWQsIGkpID0+IGlkID09PSBwcmV2W2ldKSkgcmV0dXJuO1xyXG4gICAgdGhpcy5kYXRhLmVudHJ5T3JkZXIgPSBuZXh0O1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIHBhdGNoQ29weShjb3B5SWQ6IHN0cmluZywgcGF0Y2g6IFBhcnRpYWw8Q29weURhdGE+KTogdm9pZCB7XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xyXG4gICAgaWYgKCFydCkgcmV0dXJuO1xyXG4gICAgT2JqZWN0LmFzc2lnbihydC5kYXRhLCBwYXRjaCk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWPs+agj+W9ouaAgeS4i+aLie+8muebtOaOpei/geenu+WIsOebruagh+W9ouaAgSAqL1xyXG4gIHBsYWNlQ29weShjb3B5SWQ6IHN0cmluZywga2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIHZvaWQgdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk/Lmhvc3QucGxhY2Uoa2luZCk7XHJcbiAgfVxyXG5cclxuICBzZXRDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZywgaGlkZGVuOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xyXG4gICAgaWYgKCFydCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgc2V0ID0gbmV3IFNldChydC5kYXRhLmhpZGRlbiB8fCBbXSk7XHJcbiAgICBpZiAoaGlkZGVuKSBzZXQuYWRkKGVudHJ5SWQpO1xyXG4gICAgZWxzZSBzZXQuZGVsZXRlKGVudHJ5SWQpO1xyXG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbLi4uc2V0XTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICBpc0NvcHlFbnRyeUhpZGRlbihjb3B5SWQ6IHN0cmluZywgZW50cnlJZDogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgICByZXR1cm4gKHRoaXMuZ2V0Q29weURhdGEoY29weUlkKS5oaWRkZW4gfHwgW10pLmluY2x1ZGVzKGVudHJ5SWQpO1xyXG4gIH1cclxuXHJcbiAgcmVzZXRDb3B5RW50cmllcyhjb3B5SWQ6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcclxuICAgIGlmICghcnQpIHJldHVybjtcclxuICAgIHJ0LmRhdGEuaGlkZGVuID0gW107XHJcbiAgICB0aGlzLnJlZnJlc2hFbnRyaWVzKCk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgc2V0Q29weU5hbWUoY29weUlkOiBzdHJpbmcsIG5hbWU6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcclxuICAgIGNvbnN0IG5leHQgPSBuYW1lLnRyaW0oKTtcclxuICAgIGlmICghcnQgfHwgIW5leHQpIHJldHVybjtcclxuICAgIHJ0LmRhdGEubmFtZSA9IG5leHQ7XHJcbiAgICBydC5wYW5lbC5zZXRDb3B5TmFtZShuZXh0KTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5aSN5Yi25LiA5Lu977ya5YWl5Y+j5pi+6ZqQ6Lef552A5rqQ5Ymv5pys77yM6JC95Zyo5rWu56qX77yM5L2N572u6ZSZ5byA5LiA54K5ICovXHJcbiAgZHVwbGljYXRlQ29weShzb3VyY2VJZDogc3RyaW5nKTogQ29weVJ1bnRpbWUgfCBudWxsIHtcclxuICAgIGNvbnN0IHNyYyA9IHRoaXMuY29waWVzLmdldChzb3VyY2VJZCk7XHJcbiAgICBpZiAoIXNyYykgcmV0dXJuIG51bGw7XHJcbiAgICBjb25zdCBpZCA9IHRoaXMubmV3Q29weUlkKCk7XHJcbiAgICBsZXQgZmxvYXQ6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gICAgaWYgKHNyYy5kYXRhLmZsb2F0KSBmbG9hdCA9IHsgeDogc3JjLmRhdGEuZmxvYXQueCArIDI4LCB5OiBzcmMuZGF0YS5mbG9hdC55ICsgMjggfTtcclxuICAgIGVsc2UgaWYgKHNyYy5kYXRhLmtpbmQgPT09ICdmbG9hdCcpIHtcclxuICAgICAgLy8g5rqQ5Ymv5pys5LuO5rKh5ouW6L+H77ya5oyJ5a6D5b2T5YmN5bGF5Lit55qE5a6e6ZmF5L2N572u6ZSZ5byA77yM5Yir6K6p5Lik5Lu95a6M5YWo5Y+g5L2PXHJcbiAgICAgIGNvbnN0IHJlY3QgPSBzcmMucGFuZWwuZ2V0KCk/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG4gICAgICBpZiAocmVjdCkgZmxvYXQgPSB7IHg6IHJlY3QueCArIDI4LCB5OiByZWN0LnkgKyAyOCB9O1xyXG4gICAgfVxyXG4gICAgLy8g44CM5Li76Z2i5p2/IOWJr+acrCDlia/mnKzjgI3ov5nnp43lj6Dor43msqHmnInkv6Hmga/ph4/vvJrljrvmjonlsL7pg6jlia/mnKzmoIforrDvvIznlKjnvJblj7fpgJLlop5cclxuICAgIGNvbnN0IGJhc2UgPSBzcmMuZGF0YS5uYW1lLnJlcGxhY2UoL1xccyrlia/mnKwoXFxzK1xcZCspPyQvLCAnJykgfHwgc3JjLmRhdGEubmFtZTtcclxuICAgIGNvbnN0IGNvcHk6IENvcHlEYXRhID0ge1xyXG4gICAgICBpZCxcclxuICAgICAgbmFtZTogdGhpcy51bmlxdWVOYW1lKGAke2Jhc2V9IOWJr+acrGApLFxyXG4gICAgICBraW5kOiAnZmxvYXQnLFxyXG4gICAgICBmbG9hdCxcclxuICAgICAgZmxvYXRTaXplOiBzcmMuZGF0YS5mbG9hdFNpemUgPyB7IC4uLnNyYy5kYXRhLmZsb2F0U2l6ZSB9IDogbnVsbCxcclxuICAgICAgaGlkZGVuOiBbLi4uKHNyYy5kYXRhLmhpZGRlbiB8fCBbXSldLFxyXG4gICAgfTtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weSk7XHJcbiAgICB0aGlzLmFjdGl2ZUlkID0gaWQ7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgcnQuaG9zdC5zaG93RmxvYXQoKTtcclxuICAgIG5ldyBOb3RpY2UoYOW3suWkjeWItuS4uuOAjCR7Y29weS5uYW1lfeOAjWApO1xyXG4gICAgcmV0dXJuIHJ0O1xyXG4gIH1cclxuXHJcbiAgLyoqIOaWsOW7uuS4gOS7veepuuWJr+acrO+8mum7mOiupOaYvuekuuWFqOmDqOWFpeWPoyAqL1xyXG4gIGNyZWF0ZUNvcHkoKTogQ29weVJ1bnRpbWUge1xyXG4gICAgY29uc3QgY29weTogQ29weURhdGEgPSB7XHJcbiAgICAgIGlkOiB0aGlzLm5ld0NvcHlJZCgpLFxyXG4gICAgICBuYW1lOiB0aGlzLnVuaXF1ZU5hbWUoJ+mdouadvycpLFxyXG4gICAgICBraW5kOiAnZmxvYXQnLFxyXG4gICAgICBmbG9hdDogbnVsbCxcclxuICAgICAgZmxvYXRTaXplOiBudWxsLFxyXG4gICAgICBoaWRkZW46IFtdLFxyXG4gICAgfTtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weSk7XHJcbiAgICB0aGlzLmFjdGl2ZUlkID0gY29weS5pZDtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgICBydC5ob3N0LnNob3dGbG9hdCgpO1xyXG4gICAgcmV0dXJuIHJ0O1xyXG4gIH1cclxuXHJcbiAgLyoqIOWFiOiQvei/myBkYXRhLmNvcGllc++8jOWGjeW7uiBydW50aW1l77yaSG9zdE1hbmFnZXIg5p6E6YCg5pe26KaB5LuO5pWw5o2u6YeM5o6l5L2P5L2N572u5ZKM5bC65a+4ICovXHJcbiAgcHJpdmF0ZSBjcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XHJcbiAgICB0aGlzLmRhdGEuY29waWVzID0gWy4uLih0aGlzLmRhdGEuY29waWVzIHx8IFtdKSwgY29weV07XHJcbiAgICByZXR1cm4gdGhpcy5jcmVhdGVSdW50aW1lKGNvcHkpO1xyXG4gIH1cclxuXHJcbiAgZGVsZXRlQ29weShjb3B5SWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKHRoaXMuY29waWVzLnNpemUgPD0gMSkge1xyXG4gICAgICBuZXcgTm90aWNlKCfoh7PlsJHnlZnkuIDkuKrpnaLmnb/vvIzkuI3og73liKDpmaTmnIDlkI7kuIDkuKonKTtcclxuICAgICAgcmV0dXJuIGZhbHNlO1xyXG4gICAgfVxyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcclxuICAgIGlmICghcnQpIHJldHVybiBmYWxzZTtcclxuICAgIHJ0Lmhvc3QuZGVzdHJveSgpO1xyXG4gICAgdGhpcy5jb3BpZXMuZGVsZXRlKGNvcHlJZCk7XHJcbiAgICB0aGlzLmRhdGEuY29waWVzID0gKHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pLmZpbHRlcigoYykgPT4gYy5pZCAhPT0gY29weUlkKTtcclxuICAgIGlmICh0aGlzLmFjdGl2ZUlkID09PSBjb3B5SWQpIHRoaXMuYWN0aXZlSWQgPSB0aGlzLmNvcGllcy5rZXlzKCkubmV4dCgpLnZhbHVlIHx8ICdtYWluJztcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgICBuZXcgTm90aWNlKGDlt7LliKDpmaTjgIwke3J0LmRhdGEubmFtZX3jgI1gKTtcclxuICAgIHJldHVybiB0cnVlO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBuZXdDb3B5SWQoKTogc3RyaW5nIHtcclxuICAgIGxldCBpZCA9IGBjb3B5LSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9YDtcclxuICAgIGxldCBuID0gMjtcclxuICAgIHdoaWxlICh0aGlzLmNvcGllcy5oYXMoaWQpKSBpZCA9IGBjb3B5LSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9LSR7bisrfWA7XHJcbiAgICByZXR1cm4gaWQ7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHVuaXF1ZU5hbWUoYmFzZTogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IG5hbWVzID0gbmV3IFNldChbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocikgPT4gci5kYXRhLm5hbWUpKTtcclxuICAgIGlmICghbmFtZXMuaGFzKGJhc2UpKSByZXR1cm4gYmFzZTtcclxuICAgIGxldCBuID0gMjtcclxuICAgIHdoaWxlIChuYW1lcy5oYXMoYCR7YmFzZX0gJHtufWApKSBuICs9IDE7XHJcbiAgICByZXR1cm4gYCR7YmFzZX0gJHtufWA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNyZWF0ZVJ1bnRpbWUoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XHJcbiAgICBjb25zdCBwYXBlciA9IG5ldyBQYXBlck92ZXJsYXkodGhpcy5hcHAsIHRoaXMsIGNvcHkuaWQpO1xyXG4gICAgY29uc3QgcGFuZWwgPSBuZXcgUGFuZWwoe1xyXG4gICAgICBlbnRyaWVzOiAoKSA9PiB0aGlzLmVudHJpZXNGb3IoY29weS5pZCksXHJcbiAgICAgIHJ1bjogKGVudHJ5KSA9PiB0aGlzLnJ1bkVudHJ5KGVudHJ5LCBjb3B5LmlkKSxcclxuICAgICAgYmFkZ2U6IChlbnRyeSkgPT4gdGhpcy5iYWRnZU9mKGVudHJ5KSxcclxuICAgICAgZGltOiAoZW50cnkpID0+IHRoaXMuaXNEaW0oZW50cnkpLFxyXG4gICAgICBiYWRnZUtpbmQ6IChlbnRyeSkgPT4gdGhpcy5iYWRnZUtpbmQoZW50cnkpLFxyXG4gICAgICBiYWRnZUFjdGlvbjogKGVudHJ5KSA9PiB0aGlzLmJhZGdlQWN0aW9uKGVudHJ5KSxcclxuICAgICAgaG90OiAoZW50cnkpID0+IHRoaXMuaG90T2YoZW50cnkpLFxyXG4gICAgICBkdXBsaWNhdGU6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weShjb3B5LmlkKSxcclxuICAgICAgY2xvc2U6ICgpID0+IHRoaXMuY29waWVzLmdldChjb3B5LmlkKT8uaG9zdC5jbG9zZSgpLFxyXG4gICAgICBhZGQ6ICgpID0+IHBhcGVyLm9wZW5BZGQoKSxcclxuICAgICAgc2V0dGluZ3M6ICgpID0+IHBhcGVyLm9wZW5TZXR0aW5ncygnZ2VuZXJhbCcpLFxyXG4gICAgICByZWNlbnQ6ICgpID0+IHRoaXMucmVjZW50Rm9yKGNvcHkuaWQpLFxyXG4gICAgICB0aW1lbGluZTogKCkgPT4gdGhpcy50aW1lbGluZUZvcihjb3B5LmlkKSxcclxuICAgICAgdGltZWxpbmVMZXZlbDogKCkgPT4gKHRoaXMucmVjb3JkVGltZWxpbmUgJiYgdGhpcy5iZWhhdmlvclRpbWVsaW5lLmxlbmd0aCA/ICdMMiDCtyDliqjkvZznuqcnIDogJ0wxIMK3IOaJk+W8gOiusOW9lScpLFxyXG4gICAgICB0aW1lbGluZUhvdDogKCkgPT4gdGhpcy5ob3RDb3VudChjb3B5LmlkKSxcclxuICAgICAgdGltZWxpbmVFcnJvcjogKCkgPT4gdGhpcy5iZWhhdmlvckVycm9yLFxyXG4gICAgICBkZXN0cm95OiAoKSA9PiBwYXBlci5kaXNwb3NlKCksXHJcbiAgICAgIHF1aWNrOiAoa2luZCkgPT4gdGhpcy5ydW5RdWljayhraW5kKSxcclxuICAgICAgY29weU5hbWU6IGNvcHkubmFtZSxcclxuICAgICAgcGxhY2U6IChraW5kKSA9PiB0aGlzLnBsYWNlQ29weShjb3B5LmlkLCBraW5kIGFzIEhvc3RLaW5kKSxcclxuICAgIH0pO1xyXG4gICAgY29uc3QgaG9zdCA9IG5ldyBIb3N0TWFuYWdlcih0aGlzLCBwYW5lbCwgY29weS5pZCk7XHJcbiAgICBjb25zdCBydDogQ29weVJ1bnRpbWUgPSB7IGRhdGE6IGNvcHksIHBhbmVsLCBob3N0LCBwYXBlciB9O1xyXG4gICAgdGhpcy5jb3BpZXMuc2V0KGNvcHkuaWQsIHJ0KTtcclxuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFxyXG4gICAgICB0aGlzLnZpZXdUeXBlT2YoY29weS5pZCksXHJcbiAgICAgIChsZWFmKSA9PiBuZXcgSG9tZVZpZXcobGVhZiwgaG9zdCwgdGhpcy52aWV3VHlwZU9mKGNvcHkuaWQpLCAoKSA9PiB0aGlzLmNvcHlOYW1lKGNvcHkuaWQpKSxcclxuICAgICk7XHJcbiAgICByZXR1cm4gcnQ7XHJcbiAgfVxyXG5cclxuICAvKiog5pW05Lu96YeN55S777ya5LiN5Y+v6KeB5Ymv5pys5Y+q5qCH6ISP77yM5LiL5qyhIHNob3cg5pe255Sx5a6/5Li75rWB56iL5YaN55S777yb5LiN5YGa5YWo6YePIGlubmVySFRNTCDph43lu7ogKi9cclxuICByZW5kZXJBbGwoKTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSB7XHJcbiAgICAgIGlmICghcnQuaG9zdC5pc1Zpc2libGUoKSkge1xyXG4gICAgICAgIHJ0LnBhbmVsLm1hcmtEaXJ0eSgpO1xyXG4gICAgICAgIGNvbnRpbnVlO1xyXG4gICAgICB9XHJcbiAgICAgIHJ0LnBhbmVsLnJlbmRlcigpO1xyXG4gICAgICBydC5ob3N0LnJlZnJlc2hDaHJvbWUoKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qKiDlj6rliLfmlrDlj6/op4Hlia/mnKznmoTlhaXlj6PliJfvvIjms6jlhozooaggLyDmmL7pmpAgLyDpobrluo8gLyDlvr3nq6DnirbmgIHlj5jljJbvvIkgKi9cclxuICBwcml2YXRlIHJlZnJlc2hFbnRyaWVzKCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xyXG4gICAgICBpZiAoIXJ0Lmhvc3QuaXNWaXNpYmxlKCkpIHsgcnQucGFuZWwubWFya0RpcnR5KCk7IGNvbnRpbnVlOyB9XHJcbiAgICAgIHJ0LnBhbmVsLnJlbmRlckVudHJpZXMoKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qKiDlj6rliLfmlrDlj6/op4Hlia/mnKznmoTml7bpl7Tnur/vvIjooYzkuLrmtYEgLyDmiZPlvIDorrDlvZUgLyDlkajljobnrZvpgInlj5jljJbvvIkgKi9cclxuICBwcml2YXRlIHJlZnJlc2hUaW1lbGluZSgpOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcclxuICAgICAgaWYgKCFydC5ob3N0LmlzVmlzaWJsZSgpKSB7IHJ0LnBhbmVsLm1hcmtEaXJ0eSgpOyBjb250aW51ZTsgfVxyXG4gICAgICBydC5wYW5lbC5yZW5kZXJUaW1lbGluZSgpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOWPquWIt+aWsOWPr+ingeWJr+acrOeahCBtZXRhIOihjOS4jiBsaXZlIGRvdO+8iOWKqOmdmeiuoeaVsCAvIOivu+WPlueKtuaAgeWPmOWMlu+8iSAqL1xyXG4gIHByaXZhdGUgcmVmcmVzaE1ldGEoKTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSB7XHJcbiAgICAgIGlmICghcnQuaG9zdC5pc1Zpc2libGUoKSkgeyBydC5wYW5lbC5tYXJrRGlydHkoKTsgY29udGludWU7IH1cclxuICAgICAgcnQucGFuZWwucmVuZGVyTWV0YSgpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhaXlj6PmiafooYwgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBhc3luYyBydW5FbnRyeShlbnRyeTogQnpIb21lRW50cnksIGNvcHlJZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLnNldEFjdGl2ZUNvcHkoY29weUlkKTtcclxuICAgIHRoaXMucHVzaFJlY2VudChlbnRyeS5pZCk7XHJcbiAgICB0aGlzLnJlZnJlc2hUaW1lbGluZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoTWV0YSgpO1xyXG4gICAgaWYgKGVudHJ5LnJ1bikge1xyXG4gICAgICBhd2FpdCBlbnRyeS5ydW4oKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xyXG4gICAgaWYgKCF0YXJnZXQpIHtcclxuICAgICAgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjeayoeaciemFjee9ruaJp+ihjOebruagh2ApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdjb21tYW5kJykge1xyXG4gICAgICBpZiAoIXRhcmdldC5jb21tYW5kKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjee8uuWwkeWRveS7pGApO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICB0cnkge1xyXG4gICAgICAgIGNvbnN0IGNvbW1hbmRzID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xyXG4gICAgICAgICAgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9O1xyXG4gICAgICAgIH0pLmNvbW1hbmRzO1xyXG4gICAgICAgIGNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZCh0YXJnZXQuY29tbWFuZCk7XHJcbiAgICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgICBuZXcgTm90aWNlKGDmiafooYzjgIwke2VudHJ5Lm5hbWV944CN5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xyXG4gICAgICB9XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ2xpbmsnKSB7XHJcbiAgICAgIGF3YWl0IHRoaXMub3BlbkV4dGVybmFsKHRhcmdldC51cmwgfHwgJycpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdzY3JpcHQnKSB7XHJcbiAgICAgIGF3YWl0IHRoaXMucnVuU2NyaXB0KGVudHJ5LCB0YXJnZXQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBhd2FpdCB0aGlzLm9wZW5WYXVsdFRhcmdldChlbnRyeSwgdGFyZ2V0KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgb3BlblZhdWx0VGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSwgdGFyZ2V0OiBFbnRyeVRhcmdldCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3QgcGF0aCA9IHRhcmdldC5wYXRoIHx8ICcnO1xyXG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcclxuICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcclxuICAgICAgbmV3IE5vdGljZShg5om+5LiN5Yiw5paH5Lu277yaJHtwYXRoIHx8ICfvvIjnqbrot6/lvoTvvIknfWApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAoUkVBREVSX0VYVEVOU0lPTlMuaGFzKGZpbGUuZXh0ZW5zaW9uLnRvTG93ZXJDYXNlKCkpKSB7XHJcbiAgICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IHRoaXMub3BlbkJvb2tXaXRoUmVhZGVyKHBhdGgpO1xyXG4gICAgICBpZiAocmVzdWx0ID09PSAnb3BlbmVkJykgcmV0dXJuO1xyXG4gICAgICBpZiAocmVzdWx0ID09PSAnbm8tcmVhZGVyJykge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gOOAjCR7ZmlsZS5uYW1lfeOAjemcgOimgeWuieijheW5tuWQr+eUqCBieiBSZWFkZXJgKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgaWYgKHJlc3VsdCA9PT0gJ25vdC1pbmRleGVkJykge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYGJ6IFJlYWRlciDov5jmsqHmlLblvZXjgIwke2ZpbGUubmFtZX3jgI3vvIzor7flhYjlnKggUmVhZGVyIOS5puaetuS4reWvvOWFpWApO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICAvKiDkuabnsbvmlofku7blj6rkuqTnu5kgUmVhZGVy77ya5aSx6LSl5pe25LiN5YaN6K6pIE9ic2lkaWFuIOWOu+W8gOS6jOi/m+WItu+8jOmBv+WFjeaJk+W8gOS4gOWghuS5seeggSAqL1xyXG4gICAgICBuZXcgTm90aWNlKGBieiBSZWFkZXIg5omT5byA44CMJHtmaWxlLm5hbWV944CN5aSx6LSl77yM6K+35YiwIFJlYWRlciDph4zph43or5XmiJbmo4Dmn6Xmlofku7ZgKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgLy8g6KeG6aKR5LiN6L+bIE9ic2lkaWFuIOagh+etvumhte+8muS6pOezu+e7n+m7mOiupOaSreaUvuWZqO+8jOWksei0peWGjeWbnumAgCBFbGVjdHJvbiBzaGVsbFxyXG4gICAgaWYgKHRhcmdldC5raW5kID09PSAndmlkZW8nKSB7XHJcbiAgICAgIGF3YWl0IHRoaXMub3BlbldpdGhEZWZhdWx0UGxheWVyKGZpbGUpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xyXG4gICAgICBhd2FpdCBsZWFmLm9wZW5GaWxlKGZpbGUpO1xyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBjb25zdCBmYWxsYmFjayA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcclxuICAgICAgICBvcGVuV2l0aERlZmF1bHRBcHA/OiAocGF0aDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcclxuICAgICAgfSkub3BlbldpdGhEZWZhdWx0QXBwO1xyXG4gICAgICBpZiAodHlwZW9mIGZhbGxiYWNrID09PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgICAgdHJ5IHtcclxuICAgICAgICAgIGF3YWl0IGZhbGxiYWNrLmNhbGwodGhpcy5hcHAsIHBhdGgpO1xyXG4gICAgICAgICAgcmV0dXJuO1xyXG4gICAgICAgIH0gY2F0Y2gge1xyXG4gICAgICAgICAgLyog6JC95Yiw5LiL6Z2i57uf5LiA5o+Q56S6ICovXHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gOOAjCR7ZW50cnkubmFtZX3jgI3lpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6KeG6aKR6LWw57O757uf6buY6K6k5pKt5pS+5Zmo77ya5YWIIE9ic2lkaWFuIOeahCBvcGVuV2l0aERlZmF1bHRBcHDvvIzlpLHotKXlm57pgIAgRWxlY3Ryb24gc2hlbGwub3BlblBhdGggKi9cclxuICBwcml2YXRlIGFzeW5jIG9wZW5XaXRoRGVmYXVsdFBsYXllcihmaWxlOiBURmlsZSk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3QgZmFsbGJhY2sgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgIG9wZW5XaXRoRGVmYXVsdEFwcD86IChwYXRoOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xyXG4gICAgfSkub3BlbldpdGhEZWZhdWx0QXBwO1xyXG4gICAgaWYgKHR5cGVvZiBmYWxsYmFjayA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICB0cnkge1xyXG4gICAgICAgIGF3YWl0IGZhbGxiYWNrLmNhbGwodGhpcy5hcHAsIGZpbGUucGF0aCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9IGNhdGNoIHtcclxuICAgICAgICAvKiDokL3liLDkuIvpnaIgc2hlbGwg5Zue6YCAICovXHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIGNvbnN0IHJlcSA9ICh3aW5kb3cgYXMgdW5rbm93biBhcyB7IHJlcXVpcmU/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9KS5yZXF1aXJlO1xyXG4gICAgY29uc3Qgc2hlbGwgPSByZXE/LignZWxlY3Ryb24nKSBhcyB7IHNoZWxsPzogeyBvcGVuUGF0aD86IChwOiBzdHJpbmcpID0+IFByb21pc2U8c3RyaW5nPiB9IH0gfCB1bmRlZmluZWQ7XHJcbiAgICBpZiAoc2hlbGw/LnNoZWxsPy5vcGVuUGF0aCkge1xyXG4gICAgICB0cnkge1xyXG4gICAgICAgIGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgeyBnZXRGdWxsUGF0aD86IChwOiBzdHJpbmcpID0+IHN0cmluZyB9O1xyXG4gICAgICAgIGNvbnN0IGZ1bGwgPSBhZGFwdGVyLmdldEZ1bGxQYXRoID8gYWRhcHRlci5nZXRGdWxsUGF0aChmaWxlLnBhdGgpIDogZmlsZS5wYXRoO1xyXG4gICAgICAgIGNvbnN0IGVyciA9IGF3YWl0IHNoZWxsLnNoZWxsLm9wZW5QYXRoKGZ1bGwpO1xyXG4gICAgICAgIGlmICghZXJyKSByZXR1cm47XHJcbiAgICAgIH0gY2F0Y2gge1xyXG4gICAgICAgIC8qIOiQveWIsOe7n+S4gOaPkOekuiAqL1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICBuZXcgTm90aWNlKGDmiZPlvIDjgIwke2ZpbGUubmFtZX3jgI3lpLHotKXvvJrmnKrmib7liLDlj6/nlKjnmoTpu5jorqTmkq3mlL7lmahgKTtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOaKiuS5puS6pOe7mSBieiBSZWFkZXLvvJrlhYjmn6XkuabmnrbvvIzmn6XkuI3liLDlsLHnmbvorrDkuIDmrKHlho3mn6XjgIJcclxuICAgKiDov5Tlm57lhbfkvZPljp/lm6DvvIzorqnosIPnlKjmlrnlhrPlrprmmK/mj5DnpLrlronoo4XjgIHmj5DnpLrlr7zlhaXvvIzov5jmmK/otbDmma7pgJrmiZPlvIDjgIJcclxuICAgKi9cclxuICBwcml2YXRlIGFzeW5jIG9wZW5Cb29rV2l0aFJlYWRlcihcclxuICAgIHBhdGg6IHN0cmluZyxcclxuICApOiBQcm9taXNlPCdvcGVuZWQnIHwgJ25vLXJlYWRlcicgfCAnbm90LWluZGV4ZWQnIHwgJ2ZhaWxlZCc+IHtcclxuICAgIGNvbnN0IHBsdWdpbnMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgIHBsdWdpbnM/OiB7IHBsdWdpbnM/OiBSZWNvcmQ8c3RyaW5nLCBCelJlYWRlclBsdWdpbkxpa2UgfCB1bmRlZmluZWQ+IH07XHJcbiAgICB9KS5wbHVnaW5zPy5wbHVnaW5zO1xyXG4gICAgY29uc3QgcmVhZGVyID0gcGx1Z2lucz8uWydiei1yZWFkZXInXTtcclxuICAgIGlmICghcmVhZGVyKSByZXR1cm4gJ25vLXJlYWRlcic7XHJcbiAgICB0cnkge1xyXG4gICAgICBsZXQgYm9vayA9IHJlYWRlci5yZXBvPy5ieVBhdGg/LihwYXRoKTtcclxuICAgICAgaWYgKCFib29rICYmIHR5cGVvZiByZWFkZXIuYWRkUGF0aHNUb1NoZWxmID09PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgICAgYXdhaXQgcmVhZGVyLmFkZFBhdGhzVG9TaGVsZihbcGF0aF0pO1xyXG4gICAgICAgIGJvb2sgPSByZWFkZXIucmVwbz8uYnlQYXRoPy4ocGF0aCk7XHJcbiAgICAgIH1cclxuICAgICAgaWYgKCFib29rIHx8IHR5cGVvZiByZWFkZXIub3BlbkJvb2sgIT09ICdmdW5jdGlvbicpIHJldHVybiAnbm90LWluZGV4ZWQnO1xyXG4gICAgICBhd2FpdCByZWFkZXIub3BlbkJvb2soYm9vayk7XHJcbiAgICAgIHJldHVybiAnb3BlbmVkJztcclxuICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgY29uc29sZS53YXJuKCdbYnotaG9tZV0gYnogUmVhZGVyIOaJk+W8gOWksei0pe+8micsIHBhdGgsIGUpO1xyXG4gICAgICByZXR1cm4gJ2ZhaWxlZCc7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIG9wZW5FeHRlcm5hbChyYXc6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3QgdXJsID0gcmF3LnRyaW0oKTtcclxuICAgIGlmICghaXNTYWZlRXh0ZXJuYWxVcmwodXJsKSkge1xyXG4gICAgICBuZXcgTm90aWNlKCflj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvIOmTvuaOpScpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCByZXEgPSAod2luZG93IGFzIHVua25vd24gYXMgeyByZXF1aXJlPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSkucmVxdWlyZTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IGVsZWN0cm9uID0gcmVxPy4oJ2VsZWN0cm9uJykgYXMgeyBzaGVsbD86IHsgb3BlbkV4dGVybmFsPzogKHU6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9IH0gfCB1bmRlZmluZWQ7XHJcbiAgICAgIGlmIChlbGVjdHJvbj8uc2hlbGw/Lm9wZW5FeHRlcm5hbCkge1xyXG4gICAgICAgIGF3YWl0IGVsZWN0cm9uLnNoZWxsLm9wZW5FeHRlcm5hbCh1cmwpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIC8qIOahjOmdouerr+aLv+S4jeWIsCBlbGVjdHJvbiDlsLHpgIDlm54gd2luZG93Lm9wZW4gKi9cclxuICAgIH1cclxuICAgIHdpbmRvdy5vcGVuKHVybCwgJ19ibGFuaycpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhc3luYyBydW5TY3JpcHQoZW50cnk6IEJ6SG9tZUVudHJ5LCB0YXJnZXQ6IEVudHJ5VGFyZ2V0KTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBjb25zdCBwYXRoID0gdGFyZ2V0LnBhdGggfHwgJyc7XHJcbiAgICBpZiAoIXBhdGgudG9Mb3dlckNhc2UoKS5lbmRzV2l0aCgnLmpzJykpIHtcclxuICAgICAgbmV3IE5vdGljZSgn6ISa5pys5YWl5Y+j5Y+q5omn6KGMIC5qcyDmlofku7YnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcclxuICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcclxuICAgICAgbmV3IE5vdGljZShg5om+5LiN5Yiw6ISa5pys77yaJHtwYXRofWApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGhpcy5kYXRhLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZSAmJiAhdGhpcy5zY3JpcHRDb25maXJtZWQpIHtcclxuICAgICAgY29uc3Qgb2sgPSBhd2FpdCB0aGlzLmNvbmZpcm1TY3JpcHQoZW50cnkubmFtZSwgcGF0aCk7XHJcbiAgICAgIGlmICghb2spIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IHJlcSA9ICh3aW5kb3cgYXMgdW5rbm93biBhcyB7IHJlcXVpcmU/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9KS5yZXF1aXJlO1xyXG4gICAgaWYgKHR5cGVvZiByZXEgIT09ICdmdW5jdGlvbicpIHtcclxuICAgICAgbmV3IE5vdGljZSgn5b2T5YmN546v5aKD5LiN5pSv5oyB5omn6KGM6ISa5pys77yI6ZyA6KaB5qGM6Z2i56uv77yJJyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHNvdXJjZSA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQoZmlsZSk7XHJcbiAgICAgIGNvbnN0IHJ1bm5lciA9IG5ldyBGdW5jdGlvbihcclxuICAgICAgICAnYXBwJyxcclxuICAgICAgICAnZW50cnknLFxyXG4gICAgICAgICdyZXF1aXJlJyxcclxuICAgICAgICBgXCJ1c2Ugc3RyaWN0XCI7XFxucmV0dXJuIChhc3luYyAoKSA9PiB7XFxuJHtzb3VyY2V9XFxufSkoKTtgLFxyXG4gICAgICApO1xyXG4gICAgICBhd2FpdCBydW5uZXIuY2FsbCh0aGlzLCB0aGlzLmFwcCwgZW50cnksIHJlcSk7XHJcbiAgICAgIG5ldyBOb3RpY2UoYOiEmuacrOW3suaJp+ihjO+8miR7ZW50cnkubmFtZX1gKTtcclxuICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOiEmuacrOaJp+ihjOWksei0pScsIGUpO1xyXG4gICAgICBuZXcgTm90aWNlKGDohJrmnKzmiafooYzlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNvbmZpcm1TY3JpcHQobmFtZTogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcclxuICAgIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xyXG4gICAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xyXG4gICAgICBjb25zdCBmaW5pc2ggPSAob2s6IGJvb2xlYW4pID0+IHtcclxuICAgICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xyXG4gICAgICAgIHNldHRsZWQgPSB0cnVlO1xyXG4gICAgICAgIHJlc29sdmUob2spO1xyXG4gICAgICB9O1xyXG4gICAgICBuZXcgQ29uZmlybU1vZGFsKHRoaXMuYXBwLCB7XHJcbiAgICAgICAgdGl0bGU6ICfmiafooYzlupPlhoXohJrmnKwnLFxyXG4gICAgICAgIGJvZHk6IGDjgIwke25hbWV944CN5Lya5omn6KGMICR7cGF0aH0g6YeM55qEIEphdmFTY3JpcHTjgILohJrmnKzog73or7vlhpnmnKzmnLrmlofku7bjgIHosIPnlKggT2JzaWRpYW4gQVBJ77yMYFxyXG4gICAgICAgICAgKyAn5Y+q6L+Q6KGM5L2g5L+h5Lu755qE6ISa5pys44CCJyxcclxuICAgICAgICBjdGE6ICfmiafooYwnLFxyXG4gICAgICAgIG9uQ29uZmlybTogKCkgPT4gZmluaXNoKHRydWUpLFxyXG4gICAgICAgIG9uQ2FuY2VsOiAoKSA9PiBmaW5pc2goZmFsc2UpLFxyXG4gICAgICB9KS5vcGVuKCk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5omL5Yqo5YaF5a655YWl5Y+jIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgYWRkRW50cnlGcm9tRm9ybShmb3JtOiB7XHJcbiAgICBuYW1lOiBzdHJpbmc7XHJcbiAgICBraW5kOiBFbnRyeVRhcmdldEtpbmQ7XHJcbiAgICBwYXRoPzogc3RyaW5nO1xyXG4gICAgdXJsPzogc3RyaW5nO1xyXG4gICAgaWNvbj86IHN0cmluZztcclxuICAgIGNvbG9yPzogc3RyaW5nO1xyXG4gICAgZGVzYz86IHN0cmluZztcclxuICB9KTogYm9vbGVhbiB7XHJcbiAgICBjb25zdCBuYW1lID0gZm9ybS5uYW1lLnRyaW0oKTtcclxuICAgIGlmICghbmFtZSkge1xyXG4gICAgICBuZXcgTm90aWNlKCfnu5nlhaXlj6PotbfkuKrlkI3lrZcnKTtcclxuICAgICAgcmV0dXJuIGZhbHNlO1xyXG4gICAgfVxyXG4gICAgbGV0IHRhcmdldDogRW50cnlUYXJnZXQ7XHJcbiAgICBpZiAoZm9ybS5raW5kID09PSAnY29tbWFuZCcpIHtcclxuICAgICAgY29uc3QgY29tbWFuZCA9IChmb3JtLnBhdGggfHwgJycpLnRyaW0oKTtcclxuICAgICAgaWYgKCFjb21tYW5kKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZSgn5ZG95Luk5YWl5Y+j6ZyA6KaB5ZG95LukIGlkJyk7XHJcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xyXG4gICAgICB9XHJcbiAgICAgIHRhcmdldCA9IHsga2luZDogJ2NvbW1hbmQnLCBjb21tYW5kIH07XHJcbiAgICB9IGVsc2UgaWYgKGZvcm0ua2luZCA9PT0gJ2xpbmsnKSB7XHJcbiAgICAgIGNvbnN0IHVybCA9IChmb3JtLnVybCB8fCAnJykudHJpbSgpO1xyXG4gICAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKHVybCkpIHtcclxuICAgICAgICBuZXcgTm90aWNlKCfpk77mjqXlj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyk7XHJcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xyXG4gICAgICB9XHJcbiAgICAgIHRhcmdldCA9IHsga2luZDogJ2xpbmsnLCB1cmwgfTtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIGNvbnN0IHBhdGggPSAoZm9ybS5wYXRoIHx8ICcnKS50cmltKCk7XHJcbiAgICAgIGlmICghcGF0aCkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoJ+WFiOmAieS4gOS4quW6k+WGheaWh+S7ticpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICBpZiAoZm9ybS5raW5kID09PSAnc2NyaXB0JyAmJiAhcGF0aC50b0xvd2VyQ2FzZSgpLmVuZHNXaXRoKCcuanMnKSkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoJ+iEmuacrOWFpeWPo+WPquaOpeWPlyAuanMg5paH5Lu2Jyk7XHJcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xyXG4gICAgICB9XHJcbiAgICAgIHRhcmdldCA9IHsga2luZDogZm9ybS5raW5kLCBwYXRoIH07XHJcbiAgICB9XHJcbiAgICBjb25zdCBzdG9yZWQ6IFN0b3JlZEVudHJ5ID0ge1xyXG4gICAgICBpZDogYHVzZXItJHtEYXRlLm5vdygpLnRvU3RyaW5nKDM2KX0tJHtNYXRoLnJhbmRvbSgpLnRvU3RyaW5nKDM2KS5zbGljZSgyLCA2KX1gLFxyXG4gICAgICBuYW1lLFxyXG4gICAgICBpY29uOiBmb3JtLmljb24gfHwgVEFSR0VUX0lDT05bZm9ybS5raW5kXSxcclxuICAgICAgY29sb3I6IGZvcm0uY29sb3IgfHwgVEFSR0VUX0NPTE9SW2Zvcm0ua2luZF0sXHJcbiAgICAgIGRlc2M6IGZvcm0uZGVzYyB8fCAodGFyZ2V0LmtpbmQgPT09ICdsaW5rJyA/IGRlc2NGcm9tTGluayh0YXJnZXQudXJsIHx8ICcnKSA6IHRhcmdldC5wYXRoKSB8fCAnJyxcclxuICAgICAgdGFyZ2V0LFxyXG4gICAgfTtcclxuICAgIHRoaXMuZGF0YS5jdXN0b20gPSBbLi4uKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLCBzdG9yZWRdO1xyXG4gICAgdGhpcy5yZWdpc3RlclN0b3JlZEVudHJ5KHN0b3JlZCwgKHRoaXMuZGF0YS5jdXN0b20ubGVuZ3RoIC0gMSkpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIG5ldyBOb3RpY2UoYOW3sua3u+WKoOWFpeWPo+OAjCR7bmFtZX3jgI1gKTtcclxuICAgIHJldHVybiB0cnVlO1xyXG4gIH1cclxuXHJcbiAgcmVtb3ZlQ3VzdG9tRW50cnkoZW50cnlJZDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuY3VzdG9tID0gKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLmZpbHRlcigoZSkgPT4gZS5pZCAhPT0gZW50cnlJZCk7XHJcbiAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoZW50cnlJZCk7XHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSB7XHJcbiAgICAgIGlmICgocnQuZGF0YS5oaWRkZW4gfHwgW10pLmluY2x1ZGVzKGVudHJ5SWQpKSB7XHJcbiAgICAgICAgcnQuZGF0YS5oaWRkZW4gPSAocnQuZGF0YS5oaWRkZW4gfHwgW10pLmZpbHRlcigoaWQpID0+IGlkICE9PSBlbnRyeUlkKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICB9XHJcblxyXG4gIGlzQ3VzdG9tRW50cnkoZW50cnlJZDogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgICByZXR1cm4gKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLnNvbWUoKGUpID0+IGUuaWQgPT09IGVudHJ5SWQpO1xyXG4gIH1cclxuXHJcbiAgZ2V0Q3VzdG9tRW50cmllcygpOiBTdG9yZWRFbnRyeVtdIHtcclxuICAgIHJldHVybiBbLi4uKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pXTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgbG9hZEN1c3RvbUVudHJpZXMoKTogdm9pZCB7XHJcbiAgICBsZXQgbWlncmF0ZWQgPSBmYWxzZTtcclxuICAgIGZvciAoY29uc3QgZW50cnkgb2YgdGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkge1xyXG4gICAgICAvKiDml6nmnJ/mt7vliqDlsYLov5jkuI3nn6XpgZMgRVBVQiDor6XnlKjnu7/kuablm77moIfvvJrlt7Lnu4/okL3nm5jnmoTlhaXlj6PlnKjliqDovb3ml7booaXkuIDmrKHvvIxcclxuICAgICAgICAg55So5oi35LiN55So5Yig5o6J6YeN5Yqg44CC5Y+q5pS544CM6L+Y5piv5paH5Lu26buY6K6k6ImyL+m7mOiupOWbvuagh+OAjeeahOiusOW9le+8jOS4jeimhuebluiHquWumuS5ieOAgiAqL1xyXG4gICAgICBjb25zdCBwYXRoID0gZW50cnkudGFyZ2V0Py5wYXRoIHx8ICcnO1xyXG4gICAgICBpZiAoXHJcbiAgICAgICAgZW50cnkudGFyZ2V0Py5raW5kID09PSAnZmlsZSdcclxuICAgICAgICAmJiAvXFwuZXB1YiQvaS50ZXN0KHBhdGgpXHJcbiAgICAgICAgJiYgKCFlbnRyeS5jb2xvciB8fCBlbnRyeS5jb2xvci50b0xvd2VyQ2FzZSgpID09PSBUQVJHRVRfQ09MT1IuZmlsZS50b0xvd2VyQ2FzZSgpKVxyXG4gICAgICApIHtcclxuICAgICAgICBlbnRyeS5jb2xvciA9ICcjMkY5RTVGJztcclxuICAgICAgICBpZiAoIWVudHJ5Lmljb24gfHwgZW50cnkuaWNvbiA9PT0gVEFSR0VUX0lDT04uZmlsZSkgZW50cnkuaWNvbiA9ICdib29rJztcclxuICAgICAgICBtaWdyYXRlZCA9IHRydWU7XHJcbiAgICAgIH1cclxuICAgICAgLyog5pen54mI6ZO+5o6l5YWl5Y+j5ou/IG9ic2lkaWFuOi8vIOeahCBhY3Rpb24g5b2T5ZCN5a2X77yIb3Blbu+8ie+8jOWJr+agh+mimOS5n+WtmOaVtOadoSBVUkzjgIJcclxuICAgICAgICAg5Yqg6L295pe25o2i5oiQ44CM5aSN5Lmg56yU6K6w44CN44CM5bqT5YaF56yU6K6wIMK3IOWkjeS5oOeslOiusOOAje+8m+eUqOaIt+iHquW3sei1t+eahOWQjeWtlyAvIOWGmeeahOivtOaYjuS4jeWKqOOAgiAqL1xyXG4gICAgICBpZiAoZW50cnkudGFyZ2V0Py5raW5kID09PSAnbGluaycgJiYgZW50cnkudGFyZ2V0LnVybCkge1xyXG4gICAgICAgIGNvbnN0IHVybCA9IGVudHJ5LnRhcmdldC51cmw7XHJcbiAgICAgICAgaWYgKGlzTWFjaGluZUxpbmtOYW1lKGVudHJ5Lm5hbWUsIHVybCkpIHtcclxuICAgICAgICAgIGNvbnN0IGZyaWVuZGx5ID0gbmFtZUZyb21MaW5rKHVybCk7XHJcbiAgICAgICAgICBpZiAoZnJpZW5kbHkgJiYgZnJpZW5kbHkgIT09IGVudHJ5Lm5hbWUpIHtcclxuICAgICAgICAgICAgZW50cnkubmFtZSA9IGZyaWVuZGx5O1xyXG4gICAgICAgICAgICBtaWdyYXRlZCA9IHRydWU7XHJcbiAgICAgICAgICB9XHJcbiAgICAgICAgfVxyXG4gICAgICAgIGlmICghZW50cnkuZGVzYyB8fCBpc1VybFRleHQoZW50cnkuZGVzYykpIHtcclxuICAgICAgICAgIGNvbnN0IGZyaWVuZGx5ID0gZGVzY0Zyb21MaW5rKHVybCk7XHJcbiAgICAgICAgICBpZiAoZnJpZW5kbHkgJiYgZnJpZW5kbHkgIT09IGVudHJ5LmRlc2MpIHtcclxuICAgICAgICAgICAgZW50cnkuZGVzYyA9IGZyaWVuZGx5O1xyXG4gICAgICAgICAgICBtaWdyYXRlZCA9IHRydWU7XHJcbiAgICAgICAgICB9XHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICBpZiAodGhpcy5tZXJnZUR1cGxpY2F0ZUxpbmtFbnRyaWVzKCkpIG1pZ3JhdGVkID0gdHJ1ZTtcclxuICAgICh0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKS5mb3JFYWNoKChlbnRyeSwgaW5kZXgpID0+IHRoaXMucmVnaXN0ZXJTdG9yZWRFbnRyeShlbnRyeSwgaW5kZXgpKTtcclxuICAgIGlmIChtaWdyYXRlZCkgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlkIzkuIDmnaHpk77mjqXooqvlj43lpI3nspjotLTml7blj6rnlZnkuIDmnaHvvJvlia/mnKzmmL7pmpDjgIHlhajlsYDmjpLluo/jgIHmnIDov5HorrDlvZXkuIDotbfmlLblj6MgKi9cclxuICBwcml2YXRlIG1lcmdlRHVwbGljYXRlTGlua0VudHJpZXMoKTogYm9vbGVhbiB7XHJcbiAgICBjb25zdCBzZWVuID0gbmV3IE1hcDxzdHJpbmcsIHsga2VlcDogU3RvcmVkRW50cnk7IGRyb3BwZWQ6IFN0b3JlZEVudHJ5W10gfT4oKTtcclxuICAgIGNvbnN0IG5leHQ6IFN0b3JlZEVudHJ5W10gPSBbXTtcclxuICAgIGZvciAoY29uc3QgZW50cnkgb2YgdGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkge1xyXG4gICAgICBjb25zdCB1cmwgPSBlbnRyeS50YXJnZXQ/LmtpbmQgPT09ICdsaW5rJyA/IChlbnRyeS50YXJnZXQudXJsIHx8ICcnKS50cmltKCkgOiAnJztcclxuICAgICAgaWYgKCF1cmwpIHtcclxuICAgICAgICBuZXh0LnB1c2goZW50cnkpO1xyXG4gICAgICAgIGNvbnRpbnVlO1xyXG4gICAgICB9XHJcbiAgICAgIGNvbnN0IGtleSA9IHRoaXMubGlua01lcmdlS2V5KHVybCk7XHJcbiAgICAgIGNvbnN0IGdyb3VwID0gc2Vlbi5nZXQoa2V5KTtcclxuICAgICAgaWYgKCFncm91cCkge1xyXG4gICAgICAgIHNlZW4uc2V0KGtleSwgeyBrZWVwOiBlbnRyeSwgZHJvcHBlZDogW10gfSk7XHJcbiAgICAgICAgbmV4dC5wdXNoKGVudHJ5KTtcclxuICAgICAgICBjb250aW51ZTtcclxuICAgICAgfVxyXG4gICAgICB0aGlzLm1lcmdlTGlua0VudHJ5KGdyb3VwLmtlZXAsIGVudHJ5LCB1cmwpO1xyXG4gICAgICBncm91cC5kcm9wcGVkLnB1c2goZW50cnkpO1xyXG4gICAgfVxyXG5cclxuICAgIGNvbnN0IGdyb3VwcyA9IFsuLi5zZWVuLnZhbHVlcygpXS5maWx0ZXIoKGcpID0+IGcuZHJvcHBlZC5sZW5ndGggPiAwKTtcclxuICAgIGlmICghZ3JvdXBzLmxlbmd0aCkgcmV0dXJuIGZhbHNlO1xyXG5cclxuICAgIHRoaXMuZGF0YS5jdXN0b20gPSBuZXh0O1xyXG4gICAgY29uc3QgcmVtb3ZlZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xyXG4gICAgZm9yIChjb25zdCBnIG9mIGdyb3VwcykgZm9yIChjb25zdCBlIG9mIGcuZHJvcHBlZCkgcmVtb3ZlZC5hZGQoZS5pZCk7XHJcblxyXG4gICAgZm9yIChjb25zdCBjb3B5IG9mIHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pIHtcclxuICAgICAgY29uc3QgaGlkZGVuID0gbmV3IFNldChjb3B5LmhpZGRlbiB8fCBbXSk7XHJcbiAgICAgIGZvciAoY29uc3QgZyBvZiBncm91cHMpIHtcclxuICAgICAgICBjb25zdCBpZHMgPSBbZy5rZWVwLmlkLCAuLi5nLmRyb3BwZWQubWFwKChlKSA9PiBlLmlkKV07XHJcbiAgICAgICAgY29uc3QgYW55VmlzaWJsZSA9IGlkcy5zb21lKChpZCkgPT4gIWhpZGRlbi5oYXMoaWQpKTtcclxuICAgICAgICBpZHMuZm9yRWFjaCgoaWQpID0+IGhpZGRlbi5kZWxldGUoaWQpKTtcclxuICAgICAgICAvKiDov5nkuIDku73lia/mnKzph4zlhajooqvol4/otbfmnaXkuobmiY3nu6fnu63ol4/vvJvlj6ropoHmnInkuIDmnaHmmL7npLrnnYDvvIzlkIjlubblkI7lsLHkv53mjIHmmL7npLogKi9cclxuICAgICAgICBpZiAoIWFueVZpc2libGUpIGhpZGRlbi5hZGQoZy5rZWVwLmlkKTtcclxuICAgICAgfVxyXG4gICAgICBjb3B5LmhpZGRlbiA9IFsuLi5oaWRkZW5dO1xyXG4gICAgfVxyXG5cclxuICAgIGlmICh0aGlzLmRhdGEuZW50cnlPcmRlcj8ubGVuZ3RoKSB7XHJcbiAgICAgIHRoaXMuZGF0YS5lbnRyeU9yZGVyID0gdGhpcy5kYXRhLmVudHJ5T3JkZXIuZmlsdGVyKChpZCkgPT4gIXJlbW92ZWQuaGFzKGlkKSk7XHJcbiAgICB9XHJcblxyXG4gICAgaWYgKHRoaXMuZGF0YS5yZWNlbnQ/Lmxlbmd0aCkge1xyXG4gICAgICBjb25zdCBsYXRlc3QgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xyXG4gICAgICBmb3IgKGNvbnN0IGcgb2YgZ3JvdXBzKSB7XHJcbiAgICAgICAgZm9yIChjb25zdCBlIG9mIGcuZHJvcHBlZCkge1xyXG4gICAgICAgICAgY29uc3QgaGl0ID0gdGhpcy5kYXRhLnJlY2VudC5maW5kKChyKSA9PiByLmlkID09PSBlLmlkKTtcclxuICAgICAgICAgIGlmIChoaXQpIGxhdGVzdC5zZXQoZy5rZWVwLmlkLCBNYXRoLm1heChsYXRlc3QuZ2V0KGcua2VlcC5pZCkgfHwgMCwgaGl0LmF0KSk7XHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcbiAgICAgIHRoaXMuZGF0YS5yZWNlbnQgPSB0aGlzLmRhdGEucmVjZW50LmZpbHRlcigocikgPT4gIXJlbW92ZWQuaGFzKHIuaWQpKTtcclxuICAgICAgZm9yIChjb25zdCBbaWQsIGF0XSBvZiBsYXRlc3QpIHtcclxuICAgICAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuZGF0YS5yZWNlbnQuZmluZCgocikgPT4gci5pZCA9PT0gaWQpO1xyXG4gICAgICAgIGlmIChleGlzdGluZykgZXhpc3RpbmcuYXQgPSBNYXRoLm1heChleGlzdGluZy5hdCwgYXQpO1xyXG4gICAgICAgIGVsc2UgdGhpcy5kYXRhLnJlY2VudC5wdXNoKHsgaWQsIGF0IH0pO1xyXG4gICAgICB9XHJcbiAgICAgIHRoaXMuZGF0YS5yZWNlbnQgPSB0aGlzLmRhdGEucmVjZW50LnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0KS5zbGljZSgwLCAxNik7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9XHJcblxyXG4gIC8qKiDlkIzkuIDmnaHpk77mjqXnmoTlkIjlubbplK7vvJpvYnNpZGlhbjovLyDmjInliqjkvZwgKyDlupMgKyDop6PnoIHlkI7nmoTnrJTorrDot6/lvoTmr5TovoPvvIzpgb/lhY3nvJbnoIHlt67lvIIgKi9cclxuICBwcml2YXRlIGxpbmtNZXJnZUtleSh1cmw6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBpbmZvID0gbGlua0luZm9PZih1cmwpO1xyXG4gICAgaWYgKGluZm8/LnNjaGVtZSA9PT0gJ29ic2lkaWFuJykge1xyXG4gICAgICByZXR1cm4gYG9ic2lkaWFuOi8vJHtpbmZvLmFjdGlvbi50b0xvd2VyQ2FzZSgpfT92YXVsdD0ke2luZm8udmF1bHR9JmZpbGU9JHtpbmZvLmZpbGV9YDtcclxuICAgIH1cclxuICAgIHJldHVybiB1cmw7XHJcbiAgfVxyXG5cclxuICAvKiog5L+d55WZ56ys5LiA5p2h77yb5ZCO5p2l6YKj5p2h5aaC5p6c5bim55So5oi36Ieq5bex6LW355qE5ZCN5a2XIC8g6K+05piOIC8g5Zu+5qCH77yM5bCx6KGl5Yiw5L+d55WZ6aG55LiKICovXHJcbiAgcHJpdmF0ZSBtZXJnZUxpbmtFbnRyeShpbnRvOiBTdG9yZWRFbnRyeSwgZnJvbTogU3RvcmVkRW50cnksIHVybDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICBjb25zdCBkZWZhdWx0TmFtZSA9IG5hbWVGcm9tTGluayh1cmwpO1xyXG4gICAgY29uc3QgZGVmYXVsdERlc2MgPSBkZXNjRnJvbUxpbmsodXJsKTtcclxuICAgIGNvbnN0IGludG9OYW1lID0gKGludG8ubmFtZSB8fCAnJykudHJpbSgpO1xyXG4gICAgY29uc3QgZnJvbU5hbWUgPSAoZnJvbS5uYW1lIHx8ICcnKS50cmltKCk7XHJcbiAgICBpZiAoZnJvbU5hbWUgJiYgZnJvbU5hbWUgIT09IGRlZmF1bHROYW1lICYmICghaW50b05hbWUgfHwgaW50b05hbWUgPT09IGRlZmF1bHROYW1lKSkge1xyXG4gICAgICBpbnRvLm5hbWUgPSBmcm9tLm5hbWU7XHJcbiAgICB9XHJcbiAgICBjb25zdCBpbnRvRGVzYyA9IChpbnRvLmRlc2MgfHwgJycpLnRyaW0oKTtcclxuICAgIGNvbnN0IGZyb21EZXNjID0gKGZyb20uZGVzYyB8fCAnJykudHJpbSgpO1xyXG4gICAgaWYgKFxyXG4gICAgICBmcm9tRGVzY1xyXG4gICAgICAmJiBmcm9tRGVzYyAhPT0gZGVmYXVsdERlc2NcclxuICAgICAgJiYgKCFpbnRvRGVzYyB8fCBpbnRvRGVzYyA9PT0gZGVmYXVsdERlc2MgfHwgaXNVcmxUZXh0KGludG9EZXNjKSlcclxuICAgICkge1xyXG4gICAgICBpbnRvLmRlc2MgPSBmcm9tLmRlc2M7XHJcbiAgICB9XHJcbiAgICBpZiAoIWludG8uaWNvbiAmJiBmcm9tLmljb24pIGludG8uaWNvbiA9IGZyb20uaWNvbjtcclxuICAgIGlmICghaW50by5jb2xvciAmJiBmcm9tLmNvbG9yKSBpbnRvLmNvbG9yID0gZnJvbS5jb2xvcjtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVnaXN0ZXJTdG9yZWRFbnRyeShlbnRyeTogU3RvcmVkRW50cnksIGluZGV4OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xyXG4gICAgICBpZDogZW50cnkuaWQsXHJcbiAgICAgIG5hbWU6IGVudHJ5Lm5hbWUsXHJcbiAgICAgIGljb246IGVudHJ5Lmljb24gfHwgVEFSR0VUX0lDT05bZW50cnkudGFyZ2V0LmtpbmRdLFxyXG4gICAgICBjb2xvcjogZW50cnkuY29sb3IgfHwgVEFSR0VUX0NPTE9SW2VudHJ5LnRhcmdldC5raW5kXSxcclxuICAgICAgZGVzYzogZW50cnkuZGVzYyxcclxuICAgICAgdGFyZ2V0OiBlbnRyeS50YXJnZXQsXHJcbiAgICAgIG93bmVyOiAndXNlcicsXHJcbiAgICAgIG9yZGVyOiBDVVNUT01fT1JERVIgKyBpbmRleCxcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteOAjOa3u+WKoOWFpeWPo+OAje+8muWFiOmAieaWh+S7tu+8jOWGjeiQvei/m+e6uOaEn+a3u+WKoOWxgiAqL1xyXG4gIHBpY2tGaWxlRm9yRW50cnkoX29uQWRkZWQ/OiAoKSA9PiB2b2lkKTogdm9pZCB7XHJcbiAgICBuZXcgRmlsZVN1Z2dlc3RNb2RhbCh0aGlzLmFwcCwgKGZpbGUpID0+IHtcclxuICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XHJcbiAgICB9KS5vcGVuKCk7XHJcbiAgfVxyXG5cclxuICBvcGVuQ29weUVudHJpZXMoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5jb3BpZXMuaGFzKGNvcHlJZCkpIHJldHVybjtcclxuICAgIG5ldyBDb3B5RW50cmllc01vZGFsKHRoaXMuYXBwLCB0aGlzLCBjb3B5SWQpLm9wZW4oKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgLyoqIOS4ieadoeWGhee9ruWFpeWPo++8muWQjeWtlyAvIOWbvuaghyAvIOWRveS7pOWbuuWumu+8jOeKtuaAgeW8guatpeihpeS4iu+8iOWFiOa4suafk++8jOivu+WujOWGjeeBsO+8iSAqL1xyXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21wYW5pb25zKCk6IHZvaWQge1xyXG4gICAgQ09NUEFOSU9OUy5mb3JFYWNoKChzcGVjKSA9PiB7XHJcbiAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xyXG4gICAgICAgIGlkOiBzcGVjLmlkLFxyXG4gICAgICAgIG5hbWU6IHNwZWMuZW50cnlOYW1lLFxyXG4gICAgICAgIGljb246IHNwZWMuaWNvbixcclxuICAgICAgICBjb2xvcjogQ09NUEFOSU9OX0NPTE9SW3NwZWMuaWRdLFxyXG4gICAgICAgIGRlc2M6IHNwZWMuZGVzYyxcclxuICAgICAgICBvd25lcjogJ2NvbXBhbmlvbicsXHJcbiAgICAgICAgb3JkZXI6IENPTVBBTklPTl9PUkRFUltzcGVjLmlkXSA/PyA5MDAsXHJcbiAgICAgICAgcnVuOiAoKSA9PiB2b2lkIHRoaXMub3BlbkNvbXBhbmlvbihzcGVjKSxcclxuICAgICAgfSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDooYzlsL7ngbDlrZfvvJrlhoXnva7mj5Lku7bnnIvlronoo4XnirbmgIHvvJvlhoXlrrnlhaXlj6PkvJjlhYjnlKjoh6rlrprkuYnor7TmmI7vvIzmsqHlhpnmiY3moIfnsbvlnosgKi9cclxuICBwcml2YXRlIGJhZGdlT2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcclxuICAgIGNvbnN0IHNwZWMgPSBjb21wYW5pb25PZihlbnRyeS5pZCk7XHJcbiAgICBpZiAoc3BlYykge1xyXG4gICAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCk7XHJcbiAgICAgIGlmICghc3RhdGUpIHJldHVybiBzcGVjLmRlc2M7XHJcbiAgICAgIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkgcmV0dXJuICfmnKrlronoo4UnO1xyXG4gICAgICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAn5bey5YGc55SoJztcclxuICAgICAgcmV0dXJuIHNwZWMuZGVzYztcclxuICAgIH1cclxuICAgIGNvbnN0IGRlc2MgPSAoZW50cnkuZGVzYyB8fCAnJykudHJpbSgpO1xyXG4gICAgaWYgKGRlc2MpIHJldHVybiBkZXNjO1xyXG4gICAgcmV0dXJuIGJhZGdlT2ZUYXJnZXQoZW50cnkpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOW+veeroOeKtuaAgeiJsu+8muacquWuieijheeQpeePgCAvIOW3suWBnOeUqOeBsO+8m+WFtuS9meWGheWuueWFpeWPo+S4jeedgOiJsiAqL1xyXG4gIHByaXZhdGUgYmFkZ2VLaW5kKGVudHJ5OiBCekhvbWVFbnRyeSk6IEJhZGdlS2luZCB7XHJcbiAgICBpZiAoIWNvbXBhbmlvbk9mKGVudHJ5LmlkKSkgcmV0dXJuIHVuZGVmaW5lZDtcclxuICAgIGNvbnN0IHN0YXRlID0gdGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKTtcclxuICAgIGlmICghc3RhdGUpIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHJldHVybiAnd2Fybic7XHJcbiAgICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAnb2ZmJztcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICAvKiogaG92ZXIg6KGM5pe25b6956ug5o2i5oiQ55qE5LiL5LiA5q2l5paH5qGIICovXHJcbiAgcHJpdmF0ZSBiYWRnZUFjdGlvbihlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xyXG4gICAgY29uc3Qga2luZCA9IHRoaXMuYmFkZ2VLaW5kKGVudHJ5KTtcclxuICAgIGlmIChraW5kID09PSAnd2FybicpIHJldHVybiAn54K55Ye75a6J6KOFIOKGkic7XHJcbiAgICBpZiAoa2luZCA9PT0gJ29mZicpIHJldHVybiAn54K55Ye75ZCv55SoIOKGkic7XHJcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWPquacieOAjOayoeijheWlveOAjeaJjeeBsO+8iOijheS6huS9huemgeeUqOedgOS4jeeBsO+8jOS4jiBieiDpppbpobXlkIzliKTmja7vvIkgKi9cclxuICBwcml2YXRlIGlzRGltKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKCFjb21wYW5pb25PZihlbnRyeS5pZCkpIHJldHVybiBmYWxzZTtcclxuICAgIGNvbnN0IHN0YXRlID0gdGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKTtcclxuICAgIHJldHVybiAhIXN0YXRlICYmICFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOW9qeeCueWPo+W+hO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aJjeiQveiJsu+8iOivu+S5pi/lpI3kuaDmnInlj6/nu6fnu63nmoTlhoXlrrnvvIzml6XorrDmnKzlsLHmmK/ku4rlpKnvvIkgKi9cclxuICBwcml2YXRlIGhvdE9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotZGlhcnktb3BlbicpIHJldHVybiB0cnVlO1xyXG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotcmVhZGVyJyB8fCBlbnRyeS5pZCA9PT0gJ2J6LXJldmlldycpIHJldHVybiAhdGhpcy5pc0RpbShlbnRyeSk7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHB1c2hSZWNlbnQoaWQ6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLnJlY29yZFRpbWVsaW5lKSByZXR1cm47XHJcbiAgICBjb25zdCBsaXN0ID0gKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pLmZpbHRlcigocikgPT4gci5pZCAhPT0gaWQpO1xyXG4gICAgbGlzdC51bnNoaWZ0KHsgaWQsIGF0OiBEYXRlLm5vdygpIH0pO1xyXG4gICAgdGhpcy5kYXRhLnJlY2VudCA9IGxpc3Quc2xpY2UoMCwgMTYpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIC8vIGJ6IOWfn+WKqOS9nOiQveihjOS4uua1geacieW7tui/n++8muaJk+W8gOWFpeWPo+WQjuetieS4gOaLjeWGjeivu++8jOivu+WIsOWwseaNouaIkOWKqOS9nOe6p1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JSZWZyZXNoVGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5iZWhhdmlvclJlZnJlc2hUaW1lcik7XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gbnVsbDtcclxuICAgICAgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICAgIH0sIDE1MDApO1xyXG4gIH1cclxuXHJcbiAgLyoqIOOAjOacgOi/keOAje+8muaMiei/meS7veWJr+acrOWPr+ingeeahOWFpeWPo+i/h+a7pO+8jOacgOWkmiA0IOadoSAqL1xyXG4gIHByaXZhdGUgcmVjZW50Rm9yKGNvcHlJZDogc3RyaW5nKTogUGFuZWxSZWNlbnRbXSB7XHJcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xyXG4gICAgY29uc3Qgb3V0OiBQYW5lbFJlY2VudFtdID0gW107XHJcbiAgICBmb3IgKGNvbnN0IHIgb2YgWy4uLih0aGlzLmRhdGEucmVjZW50IHx8IFtdKV0uc29ydCgoYSwgYikgPT4gYi5hdCAtIGEuYXQpKSB7XHJcbiAgICAgIGNvbnN0IGVudHJ5ID0gdmlzaWJsZS5nZXQoci5pZCk7XHJcbiAgICAgIGlmICghZW50cnkpIGNvbnRpbnVlO1xyXG4gICAgICBvdXQucHVzaCh7IGVudHJ5LCB0aW1lOiB0aGlzLnJlbGF0aXZlVGltZShyLmF0KSB9KTtcclxuICAgICAgaWYgKG91dC5sZW5ndGggPj0gNCkgYnJlYWs7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gb3V0O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZWxhdGl2ZVRpbWUoYXQ6IG51bWJlcik6IHN0cmluZyB7XHJcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xyXG4gICAgY29uc3QgbWluID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCBub3cgLSBhdCkgLyA2MDAwMCk7XHJcbiAgICBpZiAobWluIDwgMSkgcmV0dXJuICfliJrliJonO1xyXG4gICAgaWYgKG1pbiA8IDYwKSByZXR1cm4gYCR7bWlufSDliIbpkp/liY1gO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3Qgc3RhcnRUb2RheSA9IG5ldyBEYXRlKHRvZGF5LmdldEZ1bGxZZWFyKCksIHRvZGF5LmdldE1vbnRoKCksIHRvZGF5LmdldERhdGUoKSkuZ2V0VGltZSgpO1xyXG4gICAgaWYgKGF0ID49IHN0YXJ0VG9kYXkpIHJldHVybiBgJHtNYXRoLm1heCgxLCBNYXRoLmZsb29yKG1pbiAvIDYwKSl9IOWwj+aXtuWJjWA7XHJcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSAtIDg2NDAwMDAwKSByZXR1cm4gJ+aYqOWkqSc7XHJcbiAgICBjb25zdCBkYXlzID0gTWF0aC5mbG9vcigoc3RhcnRUb2RheSAtIGF0KSAvIDg2NDAwMDAwKTtcclxuICAgIGlmIChkYXlzIDwgNykgcmV0dXJuIGDlkagkeyfml6XkuIDkuozkuInlm5vkupTlha0nW25ldyBEYXRlKGF0KS5nZXREYXkoKV19YDtcclxuICAgIGlmIChkYXlzIDwgMTQpIHJldHVybiAn5LiK5ZGoJztcclxuICAgIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyA3KX0g5ZGo5YmNYDtcclxuICB9XHJcblxyXG4gIC8qKiDml7bpl7Tnur/vvJrkvJjlhYggYnog6KGM5Li65rWB55qE5Yqo5L2c57qn6K6w5b2V77yITDLvvInvvIzmsqHmnInlsLHlm57pgIDmnKzmnLrmiZPlvIDorrDlvZXvvIhMMe+8ie+8jOato+aWh+S4jeaQrCAqL1xyXG4gIHByaXZhdGUgdGltZWxpbmVGb3IoY29weUlkOiBzdHJpbmcpOiBQYW5lbFRpbWVsaW5lSXRlbVtdIHtcclxuICAgIGlmICghdGhpcy5yZWNvcmRUaW1lbGluZSkgcmV0dXJuIFtdO1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JUaW1lbGluZS5sZW5ndGgpIHJldHVybiB0aGlzLmJlaGF2aW9yVGltZWxpbmU7XHJcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xyXG4gICAgY29uc3QgY3V0b2ZmID0gRGF0ZS5ub3coKSAtIHRoaXMudGltZWxpbmVEYXlzICogODY0MDAwMDA7XHJcbiAgICBjb25zdCBvdXQ6IFBhbmVsVGltZWxpbmVJdGVtW10gPSBbXTtcclxuICAgIGZvciAoY29uc3QgciBvZiBbLi4uKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pXS5zb3J0KChhLCBiKSA9PiBiLmF0IC0gYS5hdCkpIHtcclxuICAgICAgaWYgKHIuYXQgPCBjdXRvZmYpIGNvbnRpbnVlO1xyXG4gICAgICBjb25zdCBlbnRyeSA9IHZpc2libGUuZ2V0KHIuaWQpO1xyXG4gICAgICBpZiAoIWVudHJ5KSBjb250aW51ZTtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xyXG4gICAgICBjb25zdCB2ZXJiID0gdGFyZ2V0Py5raW5kID09PSAnY29tbWFuZCcgfHwgdGFyZ2V0Py5raW5kID09PSAnc2NyaXB0JyA/ICfov5DooYwnIDogJ+aJk+W8gCc7XHJcbiAgICAgIG91dC5wdXNoKHtcclxuICAgICAgICBkYXk6IHRoaXMudGltZWxpbmVEYXkoci5hdCksXHJcbiAgICAgICAgdGltZTogdGhpcy50aW1lbGluZVRpbWUoci5hdCksXHJcbiAgICAgICAgbmFtZTogZW50cnkubmFtZSxcclxuICAgICAgICB0aXRsZTogdmVyYixcclxuICAgICAgICBzdWI6IGJhZGdlT2ZUYXJnZXQoZW50cnkpIHx8IGVudHJ5LmRlc2MgfHwgJ+WFpeWPoycsXHJcbiAgICAgICAgY29sb3I6IGVudHJ5LmNvbG9yIHx8ICh0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkKSxcclxuICAgICAgICBhdDogci5hdCxcclxuICAgICAgfSk7XHJcbiAgICAgIGlmIChvdXQubGVuZ3RoID49IDE4KSBicmVhaztcclxuICAgIH1cclxuICAgIHJldHVybiBvdXQ7XHJcbiAgfVxyXG5cclxuICAvKiog6K6+572u6aG15a+85Ye655So77ya5b2T5YmN5a6e6ZmF5pi+56S655qE5pe26Ze057q/77yI5pyJ6KGM5Li65rWB5bCx5pivIEwy77yJICovXHJcbiAgdGltZWxpbmVSZWNvcmRzKCk6IFBhbmVsVGltZWxpbmVJdGVtW10ge1xyXG4gICAgcmV0dXJuIHRoaXMudGltZWxpbmVGb3IodGhpcy5hY3RpdmVJZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRpbWVsaW5lVGltZShhdDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShhdCk7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcclxuICAgIGlmIChhdCA+PSB0b2RheSkgcmV0dXJuIGAke1N0cmluZyhkLmdldEhvdXJzKCkpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKGQuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XHJcbiAgICBpZiAoYXQgPj0gdG9kYXkgLSA4NjQwMDAwMCkgcmV0dXJuICfmmKjlpKknO1xyXG4gICAgcmV0dXJuIGAke2QuZ2V0TW9udGgoKSArIDF95pyIJHtkLmdldERhdGUoKX3ml6VgO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB0aW1lbGluZURheShhdDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShhdCk7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcclxuICAgIGlmIChhdCA+PSB0b2RheSkgcmV0dXJuICfku4rlpKknO1xyXG4gICAgaWYgKGF0ID49IHRvZGF5IC0gODY0MDAwMDApIHJldHVybiAn5pio5aSpJztcclxuICAgIHJldHVybiBgJHtkLmdldE1vbnRoKCkgKyAxfeaciCR7ZC5nZXREYXRlKCl95pelYDtcclxuICB9XHJcblxyXG4gIC8qKiDlj6ror7sgYnog55qE5bCP5qmY6KGM5Li65rWB77yIQ09ORklHL1NUT1JBR0Uvc21hcnRjYXQtYmVoYXZpb3IuanNvbu+8ie+8m+WPmOS6huaJjemHjeeUu+mdouadvyAqL1xyXG4gIGFzeW5jIHJlZnJlc2hCZWhhdmlvcihmb3JjZSA9IGZhbHNlKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBpZiAodGhpcy5iZWhhdmlvclJlYWRpbmcpIHJldHVybjtcclxuICAgIGlmICghZm9yY2UgJiYgRGF0ZS5ub3coKSAtIHRoaXMuYmVoYXZpb3JSZWFkQXQgPCA0MDAwKSByZXR1cm47XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVhZGluZyA9IHRydWU7XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVhZEF0ID0gRGF0ZS5ub3coKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IG5leHQgPSBhd2FpdCByZWFkQmVoYXZpb3JUaW1lbGluZSh0aGlzLmFwcCwgdGhpcy50aW1lbGluZURheXMsIDE4LCB0aGlzLmRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgfHwgMCk7XHJcbiAgICAgIGNvbnN0IHNpZyA9IChsaXN0OiBQYW5lbFRpbWVsaW5lSXRlbVtdKTogc3RyaW5nID0+IGxpc3QubWFwKCh4KSA9PiBgJHt4LnRpbWV9fCR7eC5uYW1lfXwke3gudGl0bGV9YCkuam9pbignXFxuJyk7XHJcbiAgICAgIGNvbnN0IGNoYW5nZWQgPSBzaWcobmV4dCkgIT09IHNpZyh0aGlzLmJlaGF2aW9yVGltZWxpbmUpO1xyXG4gICAgICB0aGlzLmJlaGF2aW9yVGltZWxpbmUgPSBuZXh0O1xyXG4gICAgICBjb25zdCBoYWRFcnJvciA9IHRoaXMuYmVoYXZpb3JFcnJvcjtcclxuICAgICAgdGhpcy5iZWhhdmlvckVycm9yID0gZmFsc2U7XHJcbiAgICAgIGlmIChjaGFuZ2VkKSB7XHJcbiAgICAgICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgICAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICAgIH0gZWxzZSBpZiAoaGFkRXJyb3IpIHtcclxuICAgICAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDooYzkuLrmtYHnvLrlpLEv5o2f5Z2P77ya5L+d55WZ5b2T5YmNIEwx77yMbGl2ZSBkb3Qg6JC955Cl54+A77yM5LiN5omT5omw55So5oi3ICovXHJcbiAgICAgIHRoaXMuYmVoYXZpb3JFcnJvciA9IHRydWU7XHJcbiAgICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIH0gZmluYWxseSB7XHJcbiAgICAgIHRoaXMuYmVoYXZpb3JSZWFkaW5nID0gZmFsc2U7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICByZXNldFNwbGl0KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICB0aGlzLmNvcGllcy5nZXQoY29weUlkKT8ucGFuZWwucmVzZXRTcGxpdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOeBteWKqOWym+etiee8qeeVpeWuv+S4u+eUqO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aVsCAqL1xyXG4gIGhvdENvdW50KGNvcHlJZD86IHN0cmluZyk6IG51bWJlciB7XHJcbiAgICBpZiAoIXRoaXMucmVjb3JkVGltZWxpbmUpIHJldHVybiAwO1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JUaW1lbGluZS5sZW5ndGgpIHtcclxuICAgICAgcmV0dXJuIG5ldyBTZXQodGhpcy5iZWhhdmlvclRpbWVsaW5lLmZpbHRlcigoeCkgPT4geC5kYXkgPT09ICfku4rlpKknKS5tYXAoKHgpID0+IHgubmFtZSkpLnNpemU7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzRm9yKGNvcHlJZCB8fCB0aGlzLmFjdGl2ZUlkKS5maWx0ZXIoKGUpID0+IHRoaXMuaG90T2YoZSkpLmxlbmd0aDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcnVuUXVpY2soa2luZDogUXVpY2tLaW5kKTogdm9pZCB7XHJcbiAgICBpZiAoa2luZCA9PT0gJ3NldHRpbmdzJykge1xyXG4gICAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlblNldHRpbmdzKCdnZW5lcmFsJyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChraW5kID09PSAnc2VhcmNoJykge1xyXG4gICAgICBjb25zdCBvayA9IHRoaXMuZXhlY0NvbW1hbmQoJ2dsb2JhbC1zZWFyY2g6b3BlbicpO1xyXG4gICAgICBpZiAoIW9rKSBuZXcgTm90aWNlKCflhajlsYDmkJzntKLmsqHmnInlkK/nlKgnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdm9pZCB0aGlzLmNyZWF0ZVF1aWNrTm90ZSgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBleGVjQ29tbWFuZChpZDogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcclxuICAgICAgICBjb21tYW5kcz86IHsgZXhlY3V0ZUNvbW1hbmRCeUlkPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfTtcclxuICAgICAgfSkuY29tbWFuZHM7XHJcbiAgICAgIHJldHVybiBjb21tYW5kcz8uZXhlY3V0ZUNvbW1hbmRCeUlkPy4oaWQpICE9PSBmYWxzZTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICByZXR1cm4gZmFsc2U7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIGNyZWF0ZVF1aWNrTm90ZSgpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IGZvbGRlciA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk/LnBhcmVudD8ucGF0aCB8fCAnJztcclxuICAgIGNvbnN0IGJhc2UgPSBmb2xkZXIgPyBgJHtmb2xkZXJ9L+acquWRveWQjWAgOiAn5pyq5ZG95ZCNJztcclxuICAgIGxldCBwYXRoID0gYCR7YmFzZX0ubWRgO1xyXG4gICAgbGV0IG4gPSAxO1xyXG4gICAgd2hpbGUgKHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKSkgcGF0aCA9IGAke2Jhc2V9ICR7KytufS5tZGA7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBmaWxlID0gYXdhaXQgdGhpcy5hcHAudmF1bHQuY3JlYXRlKHBhdGgsICcnKTtcclxuICAgICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpLm9wZW5GaWxlKGZpbGUpO1xyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBuZXcgTm90aWNlKGDmlrDlu7rnrJTorrDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6K+75LiJ5Liq5o+S5Lu255qE5pys5py654q25oCB77yI6K+755uY5aSx6LSl5L+d5oyB546w54q277yM54K55YWl5Y+j5pe25LyaIGZyZXNoIOmHjeafpe+8iSAqL1xyXG4gIHByaXZhdGUgYXN5bmMgcmVmcmVzaENvbXBhbmlvbnMoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBhd2FpdCBQcm9taXNlLmFsbChDT01QQU5JT05TLm1hcChhc3luYyAoc3BlYykgPT4ge1xyXG4gICAgICB0cnkge1xyXG4gICAgICAgIHRoaXMuY29tcGFuaW9uU3RhdGVzLnNldChzcGVjLmlkLCBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpKTtcclxuICAgICAgfSBjYXRjaCB7XHJcbiAgICAgICAgLyog5Y2V5Liq5aSx6LSl5LiN6L+e57Sv5Y+m5aSW5Lik5LiqICovXHJcbiAgICAgIH1cclxuICAgIH0pKTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICB9XHJcblxyXG4gIC8qKiDpnaLmnb/mr4/mrKHmmL7npLrml7booaXkuIDmrKHnirbmgIHvvIjlronoo4UgLyDlkK/nlKjlkI7kuI3lv4Xph43lvIDmj5Lku7bvvInvvJs0IOenkuWGheS4jemHjeWkjeivu+ebmCAqL1xyXG4gIHJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xyXG4gICAgaWYgKG5vdyAtIHRoaXMuY29tcGFuaW9uUmVmcmVzaEF0IDwgNDAwMCkgcmV0dXJuO1xyXG4gICAgdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPSBub3c7XHJcbiAgICAvLyDpobrluKbooaXmiavlhaXlj6PvvJrnlKjmiLflj6/og73lnKjpnaLmnb/lhbPnnYDnmoTml7blgJnlkK/nlKjkuobliKvnmoTmj5Lku7ZcclxuICAgIGNvbnN0IGFkZGVkID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgaWYgKGFkZGVkID4gMCkgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XHJcbiAgfVxyXG5cclxuICAvKiog54K55YaF572u5YWl5Y+j77ya5rKh6KOFIOKGkiDlronoo4XnqpfvvJvoo4XkuobmsqHlkK/nlKgg4oaSIOWFiOWQr+eUqO+8m+WGjeaJp+ihjOWvueaWueWRveS7pCAqL1xyXG4gIHByaXZhdGUgYXN5bmMgb3BlbkNvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBsZXQgc3RhdGU6IENvbXBhbmlvblN0YXRlO1xyXG4gICAgdHJ5IHtcclxuICAgICAgc3RhdGUgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpO1xyXG4gICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgc3RhdGUpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIHN0YXRlID0geyBpZDogc3BlYy5pZCwgZGlyOiAnJywgaW5zdGFsbGVkOiBmYWxzZSwgdmVyc2lvbjogJycsIGVuYWJsZWQ6IGZhbHNlLCBicm9rZW46IGZhbHNlIH07XHJcbiAgICB9XHJcbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHtcclxuICAgICAgdGhpcy5oaWRlRm9yTGF1bmNoKCk7XHJcbiAgICAgIG5ldyBDb21wYW5pb25JbnN0YWxsTW9kYWwoe1xyXG4gICAgICAgIGFwcDogdGhpcy5hcHAsXHJcbiAgICAgICAgc3BlYyxcclxuICAgICAgICBicm9rZW46IHN0YXRlLmJyb2tlbixcclxuICAgICAgICBvbkluc3RhbGxlZDogKCkgPT4gdGhpcy5sYXVuY2hDb21wYW5pb24oc3BlYyksXHJcbiAgICAgIH0pLm9wZW4oKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgLy8g44CM5byA5YWz5YaZ552A5byA44CB5a6e5L6L5YW25a6e5rKh5Yqg6L2944CN5Lmf6KaB6LWw5LiA6YGN5ZCv55So77yI55yf5py65a6e5rWL5Lya56Kw5Yiw77yJXHJcbiAgICBjb25zdCBsb2FkZWQgPSAhISh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0gfSlcclxuICAgICAgLnBsdWdpbnM/LnBsdWdpbnM/LltzcGVjLmlkXTtcclxuICAgIGlmICghc3RhdGUuZW5hYmxlZCB8fCAhbG9hZGVkKSB7XHJcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgZW5hYmxlQ29tcGFuaW9uKHRoaXMuYXBwLCBzcGVjKTtcclxuICAgICAgaWYgKCFvaykge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYCR7c3BlYy5uYW1lfSDlt7Llronoo4XvvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGApO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuqeS9jSDihpIg562J5a+55pa55ZG95Luk5rOo5YaMIOKGkiDmiafooYwgKi9cclxuICBwcml2YXRlIGFzeW5jIGxhdW5jaENvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcclxuICAgIGNvbnN0IHJlYWR5ID0gYXdhaXQgd2FpdEZvckNvbW1hbmQodGhpcy5hcHAsIHNwZWMuY29tbWFuZCwgQ09NTUFORF9XQUlUX01TKTtcclxuICAgIGlmICghcmVhZHkpIHtcclxuICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWwsee7qu+8jOS9huS4u+mdouadv+ayoeiDveiHquWKqOaJk+W8gO+8muS7juWug+iHquW3seeahOS+p+i+ueagj+Wbvuagh+aIluWRveS7pOmdouadv+i/m+WFpWApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9IH0pLmNvbW1hbmRzO1xyXG4gICAgICBjb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoc3BlYy5jb21tYW5kKTtcclxuICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgbmV3IE5vdGljZShg5omT5byAICR7c3BlYy5uYW1lfSDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhpZGVGb3JMYXVuY2goKTogdm9pZCB7XHJcbiAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5jbG9zZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6QgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHJlZ2lzdGVyQ29tbWFuZHMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBhY3RpdmVIb3N0ID0gKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Q7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAn5omT5byA5YWl5Y+j6Z2i5p2/JywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ub3BlbigpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1mbG9hdCcsIG5hbWU6ICflgZzpnaDvvJrmta7nqpcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdmbG9hdCcpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3puagj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2xlZnQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgncmlnaHQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtdGFiJywgbmFtZTogJ+WBnOmdoO+8muagh+etvumhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3RhYicpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1ib3R0b20nLCBuYW1lOiAn5YGc6Z2g77ya5bqV5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnYm90dG9tJykgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWlzbGFuZCcsIG5hbWU6ICflgZzpnaDvvJrngbXliqjlspsnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdpc2xhbmQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtZWRnZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3pui0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtbGVmdCcpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+i0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtcmlnaHQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmliYm9uJywgbmFtZTogJ+WBnOmdoO+8muWbvuagh+WMuicsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3JpYmJvbicpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1zdGF0dXNiYXInLCBuYW1lOiAn5YGc6Z2g77ya54q25oCB5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnc3RhdHVzYmFyJykgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWhlYWRlcicsIG5hbWU6ICflgZzpnaDvvJrpobXnnInlm77moIcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdoZWFkZXInKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnZHVwbGljYXRlLWNvcHknLFxyXG4gICAgICBuYW1lOiAn5aSN5Yi25b2T5YmN6Z2i5p2/JyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weSh0aGlzLmFjdGl2ZUlkKSxcclxuICAgIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHtcclxuICAgICAgaWQ6ICduZXctY29weScsXHJcbiAgICAgIG5hbWU6ICfmlrDlu7rnqbrnmb3pnaLmnb8nLFxyXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xyXG4gICAgICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVDb3B5KCk7XHJcbiAgICAgICAgbmV3IE5vdGljZShg5bey5paw5bu644CMJHtydC5kYXRhLm5hbWV944CNYCk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnbmV4dC1jb3B5JyxcclxuICAgICAgbmFtZTogJ+WIh+aNouS4i+S4gOS4qumdouadvycsXHJcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XHJcbiAgICAgICAgY29uc3QgaWRzID0gWy4uLnRoaXMuY29waWVzLmtleXMoKV07XHJcbiAgICAgICAgaWYgKCFpZHMubGVuZ3RoKSByZXR1cm47XHJcbiAgICAgICAgY29uc3QgaSA9IGlkcy5pbmRleE9mKHRoaXMuYWN0aXZlSWQpO1xyXG4gICAgICAgIGNvbnN0IG5leHQgPSBpZHNbKGkgKyAxKSAlIGlkcy5sZW5ndGhdO1xyXG4gICAgICAgIHRoaXMuc2V0QWN0aXZlQ29weShuZXh0KTtcclxuICAgICAgICB0aGlzLmNvcGllcy5nZXQobmV4dCk/Lmhvc3Qub3BlbigpO1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYOW9k+WJjemdouadv++8miR7dGhpcy5jb3B5TmFtZShuZXh0KX1gKTtcclxuICAgICAgfSxcclxuICAgIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHtcclxuICAgICAgaWQ6ICdhZGQtZW50cnknLFxyXG4gICAgICBuYW1lOiAn5re75Yqg5YaF5a655YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuQWRkKCksXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnYWRkLWZpbGUtZW50cnknLFxyXG4gICAgICBuYW1lOiAn5re75Yqg5paH5Lu25Li65YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMucGlja0ZpbGVGb3JFbnRyeSgpLFxyXG4gICAgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xyXG4gICAgICBpZDogJ2FkZC1jdXJyZW50LW5vdGUnLFxyXG4gICAgICBuYW1lOiAn5oqK5b2T5YmN56yU6K6w5re75Yqg5Li65YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcclxuICAgICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKTtcclxuICAgICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XHJcbiAgICAgICAgICBuZXcgTm90aWNlKCflhYjmiZPlvIDkuIDnr4fnrJTorrAnKTtcclxuICAgICAgICAgIHJldHVybjtcclxuICAgICAgICB9XHJcbiAgICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAncmVzY2FuLWVudHJpZXMnLFxyXG4gICAgICBuYW1lOiAn6YeN5paw5omr5o+P5YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcclxuICAgICAgICBjb25zdCBuID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5pWw5o2uIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgZ2V0RGF0YSgpOiBQbHVnaW5EYXRhIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGE7XHJcbiAgfVxyXG5cclxuICAvKiog6buY6K6k5b2i5oCB77ya5Y+q5Yaz5a6a44CM5LiL5qyh5omT5byA44CN6JC95Zyo5ZOq77yM5YiH6L+H5Y675ZCO5LuN5Y+v55So6aG26YOo5qiq5p2g5pS5ICovXHJcbiAgZ2V0IGRlZmF1bHRGb3JtKCk6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0JyB7XHJcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZGF0YS5kZWZhdWx0Rm9ybTtcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gJ2Zsb2F0JyB8fCB2YWx1ZSA9PT0gJ2JvdHRvbScgfHwgdmFsdWUgPT09ICdsYXN0JyA/IHZhbHVlIDogJ2xhc3QnO1xyXG4gIH1cclxuXHJcbiAgc2V0RGVmYXVsdEZvcm0odmFsdWU6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0Jyk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLmRlZmF1bHRGb3JtID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgaWYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJykgdGhpcy5wbGFjZUNvcHkodGhpcy5hY3RpdmVJZCwgdmFsdWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOe8qeeVpeW9ouaAge+8mui0tOi+ueadoeaYr+WQpuaCrOWBnOWxleW8gO+8m+WFs+aOieWQjuWPquiDveeCueW8gCAqL1xyXG4gIGdldCBob3ZlckV4cGFuZCgpOiBib29sZWFuIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGEuaG92ZXJFeHBhbmQgIT09IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgc2V0SG92ZXJFeHBhbmQodmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcclxuICAgIHRoaXMuZGF0YS5ob3ZlckV4cGFuZCA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDph43lkK/lkI7mmK/lkKbmgaLlpI3mta7nqpfokL3ngrnkuI7lsLrlr7ggKi9cclxuICBnZXQgcmVzdG9yZUZsb2F0KCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuZGF0YS5yZXN0b3JlRmxvYXQgIT09IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgc2V0UmVzdG9yZUZsb2F0KHZhbHVlOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEucmVzdG9yZUZsb2F0ID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmmL7npLrmoaPkvY3vvJrliqjmlYggLyDlr4bluqYgLyDpppbmrKHlsLrlr7ggLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICAvKiog5Yqo5pWI5qGj5L2N77yI55So5oi35Zyo6K6+572u6YeM6YCJ55qE5Y6f5aeL5YC877yJICovXHJcbiAgZ2V0IG1vdGlvblByZWYoKTogJ2Z1bGwnIHwgJ2xpdGUnIHwgJ29mZicge1xyXG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEubW90aW9uO1xyXG4gICAgcmV0dXJuIHZhbHVlID09PSAnbGl0ZScgfHwgdmFsdWUgPT09ICdvZmYnID8gdmFsdWUgOiAnZnVsbCc7XHJcbiAgfVxyXG5cclxuICBzZXRNb3Rpb24odmFsdWU6ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEubW90aW9uID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5hcHBseUJvZHlBdHRycygpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWunumZheeUn+aViOeahOaho+S9je+8muezu+e7n+OAjOWHj+WwkeWKqOaViOOAjeaXtuaMiSBvZmYg6LWw77yMSlMg5LiOIENTUyDpg73or7vov5nkuKrlgLwgKi9cclxuICBnZXQgZWZmZWN0aXZlTW90aW9uKCk6ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnIHtcclxuICAgIGlmICh0aGlzLm1vdGlvblByZWYgPT09ICdvZmYnKSByZXR1cm4gJ29mZic7XHJcbiAgICBpZiAodHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiYgd2luZG93Lm1hdGNoTWVkaWE/LignKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKS5tYXRjaGVzKSByZXR1cm4gJ29mZic7XHJcbiAgICByZXR1cm4gdGhpcy5tb3Rpb25QcmVmO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi+heWKqeWtl+WPt+WvhuW6piAqL1xyXG4gIGdldCBkZW5zaXR5KCk6ICdub3JtYWwnIHwgJ2NvbWZvcnQnIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGEuZGVuc2l0eSA9PT0gJ2NvbWZvcnQnID8gJ2NvbWZvcnQnIDogJ25vcm1hbCc7XHJcbiAgfVxyXG5cclxuICBzZXREZW5zaXR5KHZhbHVlOiAnbm9ybWFsJyB8ICdjb21mb3J0Jyk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLmRlbnNpdHkgPSB2YWx1ZTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgICB0aGlzLmFwcGx5Qm9keUF0dHJzKCk7XHJcbiAgfVxyXG5cclxuICAvKiog6aaW5qyh5omT5byA5rWu56qX55So55qE5bC65a+46aKE6K6+77ybJ2xhc3QnIOihqOekuuayv+eUqOS4iuasoeWwuuWvuCAqL1xyXG4gIGdldCBzaXplUHJlc2V0KCk6ICc4NDAnIHwgJzcyMCcgfCAnbGFzdCcge1xyXG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEuc2l6ZVByZXNldDtcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gJzcyMCcgfHwgdmFsdWUgPT09ICdsYXN0JyA/IHZhbHVlIDogJzg0MCc7XHJcbiAgfVxyXG5cclxuICBzZXRTaXplUHJlc2V0KHZhbHVlOiAnODQwJyB8ICc3MjAnIHwgJ2xhc3QnKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuc2l6ZVByZXNldCA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDmiormoaPkvY3lhpnliLAgYm9kee+8jENTUyDkuI7lkITlrr/kuLvnu5/kuIDmjInlsZ7mgKflj5bvvIzkuI3lho3lkIToh6ror7vorr7nva4gKi9cclxuICBwcml2YXRlIGFwcGx5Qm9keUF0dHJzKCk6IHZvaWQge1xyXG4gICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcgfHwgIWRvY3VtZW50LmJvZHkpIHJldHVybjtcclxuICAgIGNvbnN0IGJvZHkgPSBkb2N1bWVudC5ib2R5O1xyXG4gICAgYm9keS5kYXRhc2V0LmJ6aG1Nb3Rpb24gPSB0aGlzLmVmZmVjdGl2ZU1vdGlvbjtcclxuICAgIGJvZHkuZGF0YXNldC5iemhtRGVuc2l0eSA9IHRoaXMuZGVuc2l0eTtcclxuICAgIGJvZHkuZGF0YXNldC5iemhtUGxhdGZvcm0gPSBQbGF0Zm9ybS5pc1dpbiA/ICd3aW4nIDogUGxhdGZvcm0uaXNNYWNPUyA/ICdtYWMnIDogJ290aGVyJztcclxuICB9XHJcblxyXG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c77yb5YWz5o6J5ZCO5pe26Ze057q/5LiN5YaN5aKe6ZW/77yM5pen6K6w5b2V5L+d55WZICovXHJcbiAgZ2V0IHJlY29yZFRpbWVsaW5lKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuZGF0YS5yZWNvcmRUaW1lbGluZSAhPT0gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBzZXRSZWNvcmRUaW1lbGluZSh2YWx1ZTogYm9vbGVhbik6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnJlY29yZFRpbWVsaW5lID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIGlmICh2YWx1ZSkgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICB9XHJcblxyXG4gIC8qKiDml7bpl7Tnur/kv53nlZnojIPlm7TvvIjlpKnvvIkgKi9cclxuICBnZXQgdGltZWxpbmVEYXlzKCk6IDcgfCAzMCB8IDkwIHtcclxuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5kYXRhLnRpbWVsaW5lRGF5cztcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gNyB8fCB2YWx1ZSA9PT0gOTAgPyB2YWx1ZSA6IDMwO1xyXG4gIH1cclxuXHJcbiAgc2V0VGltZWxpbmVEYXlzKHZhbHVlOiA3IHwgMzAgfCA5MCk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnRpbWVsaW5lRGF5cyA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHZvaWQgdGhpcy5yZWZyZXNoQmVoYXZpb3IodHJ1ZSk7XHJcbiAgfVxyXG5cclxuICBjbGVhclRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnJlY2VudCA9IFtdO1xyXG4gICAgLy8g6KGM5Li65rWB5pivIGJ6IOeahOaVsOaNru+8jOS4jeWIoO+8m+WPquaKiuOAjOatpOWIu+S5i+WJjeOAjeeahOS7juacrOmdouadv+makOiXj++8jOS5i+WQjuaWsOWKqOS9nOeFp+W4uOWHuueOsFxyXG4gICAgdGhpcy5kYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gRGF0ZS5ub3coKTtcclxuICAgIHRoaXMuYmVoYXZpb3JUaW1lbGluZSA9IFtdO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHRoaXMucmVmcmVzaFRpbWVsaW5lKCk7XHJcbiAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICB2b2lkIHRoaXMucmVmcmVzaEJlaGF2aW9yKHRydWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteW8gOWFs++8muaJp+ihjOiEmuacrOWJjeimgeS4jeimgeehruiupCAqL1xyXG4gIHNldENvbmZpcm1TY3JpcHRzKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuY29uZmlybVNjcmlwdHMgPSB2YWx1ZTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIG5vcm1hbGl6ZURhdGEocmF3OiBQbHVnaW5EYXRhKTogUGx1Z2luRGF0YSB7XHJcbiAgICBjb25zdCBkYXRhOiBQbHVnaW5EYXRhID0gKHJhdyAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JykgPyByYXcgOiB7fTtcclxuICAgIGNvbnN0IGNvcGllczogQ29weURhdGFbXSA9IFtdO1xyXG4gICAgaWYgKEFycmF5LmlzQXJyYXkoZGF0YS5jb3BpZXMpKSB7XHJcbiAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBkYXRhLmNvcGllcykge1xyXG4gICAgICAgIGlmICghaXRlbSB8fCB0eXBlb2YgaXRlbS5pZCAhPT0gJ3N0cmluZycgfHwgIWl0ZW0uaWQpIGNvbnRpbnVlO1xyXG4gICAgICAgIGNvcGllcy5wdXNoKHtcclxuICAgICAgICAgIGlkOiBpdGVtLmlkLFxyXG4gICAgICAgICAgbmFtZTogU3RyaW5nKGl0ZW0ubmFtZSB8fCAn6Z2i5p2/JyksXHJcbiAgICAgICAgICBraW5kOiB0eXBlb2YgaXRlbS5raW5kID09PSAnc3RyaW5nJyA/IGl0ZW0ua2luZCA6ICdmbG9hdCcsXHJcbiAgICAgICAgICBmbG9hdDogaXRlbS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC55KVxyXG4gICAgICAgICAgICA/IHsgeDogaXRlbS5mbG9hdC54LCB5OiBpdGVtLmZsb2F0LnkgfVxyXG4gICAgICAgICAgICA6IG51bGwsXHJcbiAgICAgICAgICBmbG9hdFNpemU6IGl0ZW0uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdFNpemUuaClcclxuICAgICAgICAgICAgPyB7IHc6IGl0ZW0uZmxvYXRTaXplLncsIGg6IGl0ZW0uZmxvYXRTaXplLmggfVxyXG4gICAgICAgICAgICA6IG51bGwsXHJcbiAgICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoaXRlbS5oaWRkZW4pID8gaXRlbS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcclxuICAgICAgICAgIGdyaXBIaW50RG9uZTogaXRlbS5ncmlwSGludERvbmUgPT09IHRydWUsXHJcbiAgICAgICAgICBncmlwT3BlbnM6IE51bWJlci5pc0Zpbml0ZShpdGVtLmdyaXBPcGVucykgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKGl0ZW0uZ3JpcE9wZW5zIGFzIG51bWJlcikpIDogMCxcclxuICAgICAgICB9KTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgaWYgKCFjb3BpZXMubGVuZ3RoKSB7XHJcbiAgICAgIGNvcGllcy5wdXNoKHtcclxuICAgICAgICBpZDogJ21haW4nLFxyXG4gICAgICAgIG5hbWU6ICfkuLvpnaLmnb8nLFxyXG4gICAgICAgIGtpbmQ6IHR5cGVvZiBkYXRhLmtpbmQgPT09ICdzdHJpbmcnID8gZGF0YS5raW5kIDogJ2Zsb2F0JyxcclxuICAgICAgICBmbG9hdDogZGF0YS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KVxyXG4gICAgICAgICAgPyB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH1cclxuICAgICAgICAgIDogbnVsbCxcclxuICAgICAgICBmbG9hdFNpemU6IGRhdGEuZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcclxuICAgICAgICAgID8geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH1cclxuICAgICAgICAgIDogbnVsbCxcclxuICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoZGF0YS5oaWRkZW4pID8gZGF0YS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcbiAgICBkYXRhLmNvcGllcyA9IGNvcGllcztcclxuICAgIGRhdGEuY3VzdG9tID0gQXJyYXkuaXNBcnJheShkYXRhLmN1c3RvbSkgPyBkYXRhLmN1c3RvbS5maWx0ZXIoKGUpID0+IGUgJiYgZS5pZCAmJiBlLm5hbWUgJiYgZS50YXJnZXQpIDogW107XHJcbiAgICBkYXRhLnJlY2VudCA9IEFycmF5LmlzQXJyYXkoZGF0YS5yZWNlbnQpXHJcbiAgICAgID8gZGF0YS5yZWNlbnRcclxuICAgICAgICAuZmlsdGVyKChyKSA9PiByICYmIHR5cGVvZiByLmlkID09PSAnc3RyaW5nJyAmJiBOdW1iZXIuaXNGaW5pdGUoci5hdCkpXHJcbiAgICAgICAgLnNsaWNlKDAsIDE2KVxyXG4gICAgICAgIC5tYXAoKHIpID0+ICh7IGlkOiByLmlkLCBhdDogci5hdCB9KSlcclxuICAgICAgOiBbXTtcclxuICAgIGRhdGEuY29uZmlybVNjcmlwdHMgPSBkYXRhLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZTtcclxuICAgIGRhdGEuZGVmYXVsdEZvcm0gPSBkYXRhLmRlZmF1bHRGb3JtID09PSAnZmxvYXQnIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdib3R0b20nIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdsYXN0J1xyXG4gICAgICA/IGRhdGEuZGVmYXVsdEZvcm1cclxuICAgICAgOiAnbGFzdCc7XHJcbiAgICBkYXRhLmhvdmVyRXhwYW5kID0gZGF0YS5ob3ZlckV4cGFuZCAhPT0gZmFsc2U7XHJcbiAgICBkYXRhLnJlc3RvcmVGbG9hdCA9IGRhdGEucmVzdG9yZUZsb2F0ICE9PSBmYWxzZTtcclxuICAgIGRhdGEucmVjb3JkVGltZWxpbmUgPSBkYXRhLnJlY29yZFRpbWVsaW5lICE9PSBmYWxzZTtcclxuICAgIGRhdGEudGltZWxpbmVEYXlzID0gZGF0YS50aW1lbGluZURheXMgPT09IDcgfHwgZGF0YS50aW1lbGluZURheXMgPT09IDkwID8gZGF0YS50aW1lbGluZURheXMgOiAzMDtcclxuICAgIGRhdGEuZW50cnlPcmRlciA9IEFycmF5LmlzQXJyYXkoZGF0YS5lbnRyeU9yZGVyKVxyXG4gICAgICA/IFsuLi5uZXcgU2V0KGRhdGEuZW50cnlPcmRlci5maWx0ZXIoKGlkKSA9PiB0eXBlb2YgaWQgPT09ICdzdHJpbmcnICYmIGlkKSldXHJcbiAgICAgIDogW107XHJcbiAgICBkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gdHlwZW9mIGRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0KVxyXG4gICAgICA/IGRhdGEuYmVoYXZpb3JDbGVhcmVkQXRcclxuICAgICAgOiAwO1xyXG4gICAgZGF0YS5tb3Rpb24gPSBkYXRhLm1vdGlvbiA9PT0gJ2xpdGUnIHx8IGRhdGEubW90aW9uID09PSAnb2ZmJyA/IGRhdGEubW90aW9uIDogJ2Z1bGwnO1xyXG4gICAgZGF0YS5kZW5zaXR5ID0gZGF0YS5kZW5zaXR5ID09PSAnY29tZm9ydCcgPyAnY29tZm9ydCcgOiAnbm9ybWFsJztcclxuICAgIGRhdGEuc2l6ZVByZXNldCA9IGRhdGEuc2l6ZVByZXNldCA9PT0gJzcyMCcgfHwgZGF0YS5zaXplUHJlc2V0ID09PSAnbGFzdCcgPyBkYXRhLnNpemVQcmVzZXQgOiAnODQwJztcclxuICAgIGRhdGEuYWN0aXZlID0gdHlwZW9mIGRhdGEuYWN0aXZlID09PSAnc3RyaW5nJyAmJiBjb3BpZXMuc29tZSgoYykgPT4gYy5pZCA9PT0gZGF0YS5hY3RpdmUpXHJcbiAgICAgID8gZGF0YS5hY3RpdmVcclxuICAgICAgOiBjb3BpZXNbMF0uaWQ7XHJcbiAgICByZXR1cm4gZGF0YTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2NoZWR1bGVTYXZlKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcclxuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XHJcbiAgICAgIHRoaXMuZmx1c2hEYXRhKCk7XHJcbiAgICB9LCAyMDApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBmbHVzaERhdGEoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XHJcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcclxuICAgIH1cclxuICAgIGlmICh0aGlzLmNvcGllcy5zaXplKSB7XHJcbiAgICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocnQpID0+IHJ0LmRhdGEpO1xyXG4gICAgICB0aGlzLmRhdGEuYWN0aXZlID0gdGhpcy5hY3RpdmVJZDtcclxuICAgIH1cclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEua2luZDtcclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEuZmxvYXQ7XHJcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0U2l6ZTtcclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEuaGlkZGVuO1xyXG4gICAgdm9pZCB0aGlzLnNhdmVEYXRhKHRoaXMuZGF0YSkuY2F0Y2goKGUpID0+IGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDkv53lrZjmlbDmja7lpLHotKUnLCBlKSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFqOWxgOahpSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgaW5zdGFsbEJyaWRnZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJyaWRnZTogQnpIb21lQnJpZGdlID0ge1xyXG4gICAgICB2ZXJzaW9uOiAxLFxyXG4gICAgICByZWdpc3RlcjogKGVudHJ5OiBCekhvbWVFbnRyeSkgPT4ge1xyXG4gICAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoZW50cnkpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgdW5yZWdpc3RlcjogKGlkOiBzdHJpbmcpID0+IHtcclxuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoaWQpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgdW5yZWdpc3Rlck93bmVyOiAob3duZXI6IHN0cmluZykgPT4ge1xyXG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlckJ5T3duZXIob3duZXIpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgbGlzdDogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXHJcbiAgICAgIG9wZW46ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5ob3N0Lm9wZW4oKSxcclxuICAgIH07XHJcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xyXG4gIH1cclxufVxyXG5cclxuLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6TnrYnlvoUgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuaW50ZXJmYWNlIENvbW1hbmRzTGlrZSB7XHJcbiAgY29tbWFuZHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcclxuICBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bjtcclxufVxyXG5cclxuZnVuY3Rpb24gY29tbWFuZFJlYWR5KGFwcDogdW5rbm93biwgaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gIGNvbnN0IGNvbW1hbmRzID0gKGFwcCBhcyB7IGNvbW1hbmRzPzogQ29tbWFuZHNMaWtlIH0pPy5jb21tYW5kcz8uY29tbWFuZHM7XHJcbiAgcmV0dXJuICEhY29tbWFuZHMgJiYgT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eS5jYWxsKGNvbW1hbmRzLCBpZCk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHNsZWVwKG1zOiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcclxuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgbXMpKTtcclxufVxyXG5cclxuYXN5bmMgZnVuY3Rpb24gd2FpdEZvckNvbW1hbmQoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xyXG4gIGNvbnN0IGRlYWRsaW5lID0gRGF0ZS5ub3coKSArIHRpbWVvdXRNcztcclxuICBkbyB7XHJcbiAgICBpZiAoY29tbWFuZFJlYWR5KGFwcCwgaWQpKSByZXR1cm4gdHJ1ZTtcclxuICAgIGF3YWl0IHNsZWVwKDIwMCk7XHJcbiAgfSB3aGlsZSAoRGF0ZS5ub3coKSA8IGRlYWRsaW5lKTtcclxuICByZXR1cm4gY29tbWFuZFJlYWR5KGFwcCwgaWQpO1xyXG59XHJcbiIsICIvKipcbiAqIGJ6IOWGheWuuemmlumhteeahOOAjOWfn+WkluinguihqOOAje+8muWRveS7pCBpZCDihpIg5ZCN5a2XIC8g5ZOB54mM6ImyIC8g5o6S5L2N44CCXG4gKlxuICog6L+Z5pivKirlj6ror7vnmoTop4bop4nlr7npvZDooagqKu+8jOS4jeaYr+S4muWKoeaVsOaNru+8mlxuICog6YCa55So5YWl5Y+j5pys6Lqr5LiN5om/6L295Lu75L2V5Z+f55qE55+l6K+G77yM5L2G5pei54S26KaB5rGC44CM5rWu56qX5ZKMIGJ6IOmmlumhtemVv+W+l+S4gOagt+OAje+8jFxuICog5Z+f5ZCN44CB5Z+f6Imy44CB6KGM5bqP5bCx5b+F6aG75LiOIGJ6IOmmlumhte+8iHNyYy9ob21lL3NoYXJlZC50cyDnmoQgRE9NQUlOUyAvIERPTUFJTl9ET1TvvInlkIzmupDvvIxcbiAqIOWQpuWImeWQjOS4gOS7veeJiOW8j+S4i+S8muaYr+S4gOeJh+m7keWbvuagh+OAgeaLvOmfs+W6j+OAgeWSjOW4puaPkuS7tuWJjee8gOeahOihjOWQjeOAglxuICpcbiAqIOihqOWklueahOWRveS7pOeFp+aUtu+8jOiQveWcqOacq+WwvuOAgeeUqOS4reaAp+iJsuKAlOKAlGJ6IOS7peWQjuWKoOWfn+S4jemcgOimgeaUuei/memHjOS5n+S4jeS8mua8j+WFpeWPo+OAglxuICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgS25vd25FbnRyeSB7XG4gIC8qKiDmmL7npLrlkI3vvIhieiDpppbpobXlj6PlvoTvvJrljrvmjonlkb3ku6TlkI3ph4znmoTjgIxieiDCtyDjgI3liY3nvIDkuI7jgIzorqHliJIv6Z2i5p2/44CN6L+Z57G75ZCO57yA77yJICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIOWTgeeJjOiJsu+8iGJ6IOmmlumhtSBET01BSU5fRE9UIOWQjOWAvO+8iSAqL1xuICBjb2xvcjogc3RyaW5nO1xuICAvKiog5o6S5L2N77yIYnog6aaW6aG1IERPTUFJTlMg5pWw57uE6aG65bqPIMOXMTDvvIkgKi9cbiAgb3JkZXI6IG51bWJlcjtcbn1cblxuLyoqIOWGhee9ruS4ieS4qumFjeWll+aPkuS7tueahCBpZCDihpIg5o6S5L2N77yI5LiOIGJ6IOmmlumhteaKiuivu+S5pi/lpI3kuaAv6K6w6LSm5pys5aS55Zyo5Z+f5Lit6Ze055qE5L2N572u5LiA6Ie077yJICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OX09SREVSOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge1xuICAnYnotcmVhZGVyJzogNDAsXG4gICdiei1yZXZpZXcnOiA1MCxcbiAgJ2J6LWJpbGwnOiA4MCxcbn07XG5cbmV4cG9ydCBjb25zdCBLTk9XTl9FTlRSSUVTOiBSZWNvcmQ8c3RyaW5nLCBLbm93bkVudHJ5PiA9IHtcbiAgJ2J6LWRpYXJ5LW9wZW4nOiB7IG5hbWU6ICfml6XorrDmnKwnLCBjb2xvcjogJyNlNjczNDEnLCBvcmRlcjogMTAgfSxcbiAgJ2J6LW1lbW8tb3Blbic6IHsgbmFtZTogJ+Wkh+W/mOW9lScsIGNvbG9yOiAnI2U4NTkwYycsIG9yZGVyOiAyMCB9LFxuICAnYnotY2luZW1hLW9wZW4nOiB7IG5hbWU6ICflvbHpmaInLCBjb2xvcjogJyNlNjk1MWQnLCBvcmRlcjogMzAgfSxcbiAgJ2J6LXBvbW9kb3JvLW9wZW4nOiB7IG5hbWU6ICfnlarojITpkp8nLCBjb2xvcjogJyNlNTUzNGInLCBvcmRlcjogNjAgfSxcbiAgJ2J6LWZhdm9yaXRlcy1vcGVuJzogeyBuYW1lOiAn5pS26JeP5pysJywgY29sb3I6ICcjZjBiNDI5Jywgb3JkZXI6IDcwIH0sXG4gICdiei1jbGlwYm9vay1vcGVuJzogeyBuYW1lOiAn5Ymq6JeP5pysJywgY29sb3I6ICcjMmY5ZTVmJywgb3JkZXI6IDkwIH0sXG4gICdiei1wZW9wbGUtb3Blbic6IHsgbmFtZTogJ+iEuOiwsScsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxMDAgfSxcbiAgJ2J6LWtub3dsZWRnZS1vcGVuJzogeyBuYW1lOiAn55+l6K+G55uSJywgY29sb3I6ICcjYzI1NTlkJywgb3JkZXI6IDExMCB9LFxuICAnYnotYm9va3NoZWxmLW9wZW4nOiB7IG5hbWU6ICfkuablupMnLCBjb2xvcjogJyMzZDdiZDYnLCBvcmRlcjogMTIwIH0sXG4gICdiei1nYW1lc2hlbGYtb3Blbic6IHsgbmFtZTogJ+a4uOaIj+W6kycsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxMzAgfSxcbiAgJ2J6LXNlY29uZGJyYWluLW9wZW4nOiB7IG5hbWU6ICfnrKzkuozlpKfohJEnLCBjb2xvcjogJyNhMzNkMmEnLCBvcmRlcjogMTQwIH0sXG4gICdiei1iZWxvbmdpbmdzLW9wZW4nOiB7IG5hbWU6ICflvZLnianmnKwnLCBjb2xvcjogJyM0NWEzNWMnLCBvcmRlcjogMTUwIH0sXG4gICdiei1lbmNyeXB0LW9wZW4nOiB7IG5hbWU6ICfkv53pmanlupMnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTYwIH0sXG4gICdiei1wYXNzd29yZC12YXVsdC1vcGVuJzogeyBuYW1lOiAn5a+G56CB5pysJywgY29sb3I6ICcjYzlhMjI3Jywgb3JkZXI6IDE3MCB9LFxuICAnYnotZG9jay1vcGVuJzogeyBuYW1lOiAn5bel5YW35Z2eJywgY29sb3I6ICcjNWM3YzlhJywgb3JkZXI6IDE4MCB9LFxuICAnYnotc2V0dGluZ3MtcGFuZWwtb3Blbic6IHsgbmFtZTogJ+iuvue9ricsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxOTAgfSxcbn07XG5cbi8qKlxuICog5LiO5YaF572u5YWl5Y+j5ZCM5LmJ55qEIGJ6IOWRveS7pO+8muaUtuS6huS8muWHuueOsOS4pOihjOWQjOWQjeWFpeWPo++8iOWGhee9rueahOOAjOWkjeS5oOOAjeS4juWklumDqOeahFxuICog44CM5aSN5Lmg6K6h5YiS44CN5piv5ZCM5LiA5Lu25LqL77yJ77yM5pWF5Zyo5Y+R546w6Zi25q616Lez6L+H44CCXG4gKi9cbmV4cG9ydCBjb25zdCBTS0lQX0NPTU1BTkRTOiBSZWFkb25seVNldDxzdHJpbmc+ID0gbmV3IFNldChbJ2J6LXJldmlldy1vcGVuJ10pO1xuXG4vKiog6KGo5aSW5ZG95Luk55qE6JC95L2N77ya6YO95o6S5Zyo5YaF572u5LiO5bey55+l5Z+f5LmL5ZCO77yM5b285q2k5L+d5oyB5ZG95Luk6KGo6aG65bqPICovXG5leHBvcnQgY29uc3QgRkFMTEJBQ0tfT1JERVIgPSA5MDA7XG5cbmV4cG9ydCBmdW5jdGlvbiBrbm93bk9mKGlkOiBzdHJpbmcpOiBLbm93bkVudHJ5IHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIEtOT1dOX0VOVFJJRVNbaWRdO1xufVxuIiwgIi8qKlxuICog5YWl5Y+j5rOo5YaM6KGo77yaSG9tZSDkuI3lhoXnva7ku7vkvZXln5/vvIzlj6rmlLbjgIzliKvkurrnu5nnmoTlhaXlj6PjgI3jgIJcbiAqXG4gKiDkuKTkuKrmnaXmupDvvJpcbiAqICAxLiDoh6rliqjlj5HnjrDigJTigJTlkK/liqjml7bmiavkuIDpgY0gT2JzaWRpYW4g5ZG95Luk6KGo77yM5oqK5ZCE5o+S5Lu25rOo5YaM55qEIGAqLW9wZW5gIOexu+WRveS7pFxuICogICAgIO+8iGJ6IOeahOWfn+WFpeWPo+WwseaYr+i/meagt+adpeeahO+8jGBiei1kaWFyeS1vcGVuYCDov5nnp43miYHlubPlhpnms5XkuZ/orqTvvInmlLbmiJDlhaXlj6PvvJtcbiAqICAyLiDkuLvliqjms6jlhozigJTigJTlhbbku5bmj5Lku7bpgJrov4flhajlsYDmoaUgYHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKWAg5oqK6Ieq5bex55qE5YWl5Y+jXG4gKiAgICAg77yI5Zu+5qCHIC8g5ZCN56ewIC8g5ZG95Luk5oiW5Zue6LCD77yJ5Lqk57uZIEhvbWXjgIJcbiAqXG4gKiDms6jlhozooajlj6rnrqHjgIzmlLbjgI3vvIzkuI3norAgRE9N77yb6K6w5LiN5L2P44CM55So5oi36ZqQ6JeP5LqG5ZOq5Lqb44CN55Sx5o+S5Lu25pWw5o2u5bGC6LSf6LSj44CCXG4gKi9cblxuaW1wb3J0IHsgRkFMTEJBQ0tfT1JERVIsIFNLSVBfQ09NTUFORFMsIGtub3duT2YgfSBmcm9tICcuL2tub3duJztcblxuZXhwb3J0IHR5cGUgRW50cnlUYXJnZXRLaW5kID1cbiAgfCAnY29tbWFuZCdcbiAgfCAnbm90ZSdcbiAgfCAnZmlsZSdcbiAgfCAnaW1hZ2UnXG4gIHwgJ3ZpZGVvJ1xuICB8ICdhdWRpbydcbiAgfCAnbGluaydcbiAgfCAnc2NyaXB0JztcblxuLyoqIOeCueWHu+WFpeWPo+WQjuWOu+WTqu+8muWRveS7pOOAgeW6k+WGheaWh+S7tuOAgeWklumTvuaIluS4gOauteiEmuacrCAqL1xuZXhwb3J0IGludGVyZmFjZSBFbnRyeVRhcmdldCB7XG4gIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgLyoqIGNvbW1hbmQg55SoICovXG4gIGNvbW1hbmQ/OiBzdHJpbmc7XG4gIC8qKiDlupPlhoXmlofku7bvvIhub3RlL2ZpbGUvaW1hZ2UvdmlkZW8vYXVkaW8vc2NyaXB077yJ55So77yM6Lev5b6E55u45a+55bqT5qC5ICovXG4gIHBhdGg/OiBzdHJpbmc7XG4gIC8qKiBsaW5rIOeUqCAqL1xuICB1cmw/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lRW50cnkge1xuICAvKiog5ZSv5LiAIGlk77yI6Ieq5Yqo5Y+R546w55So5ZG95LukIGlk77yb5aSW6YOo5rOo5YaM55So5a+55pa557uZ55qEIGlk77yJICovXG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIGx1Y2lkZSDlm77moIflkI3vvJvnvLrnnIEgYm94ICovXG4gIGljb24/OiBzdHJpbmc7XG4gIC8qKiDlm77moIfpopzoibLvvIhieiDpppbpobXmjInln5/oibLnnYDoibLvvJvnvLrnnIHntKvvvIkgKi9cbiAgY29sb3I/OiBzdHJpbmc7XG4gIC8qKiDlia/moIfpopjvvJrkuIDlj6Xor53or7Tov5nkuKrlhaXlj6PmmK/lubLlmJvnmoQgKi9cbiAgZGVzYz86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWRveS7pCBpZO+8iOS4jiBydW4g5LqM6YCJ5LiA77yb6YO95pyJ5pe25LyY5YWIIHJ1bu+8iSAqL1xuICBjb21tYW5kPzogc3RyaW5nO1xuICAvKiog54K55Ye75omn6KGM55qE5Zue6LCD77yI5ZCM6L+b56iL5o+S5Lu25Y+v55u05o6l57uZ5Ye95pWw77yJICovXG4gIHJ1bj86ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xuICAvKiog5YaF5a655YWl5Y+j77ya5ZG95LukIC8g56yU6K6wIC8g5paH5Lu2IC8g6ZO+5o6lIC8g6ISa5pys77yI5pyJIHRhcmdldCDml7bkvJjlhYjkuo4gY29tbWFuZO+8iSAqL1xuICB0YXJnZXQ/OiBFbnRyeVRhcmdldDtcbiAgLyoqIOadpea6kOagh+etvu+8mmJ6IC8g5o+S5Lu2IGlkIC8g5omL5YqoICovXG4gIG93bmVyPzogc3RyaW5nO1xuICAvKiog5o6S5bqP5p2D6YeN77yI5bCP55qE5Zyo5YmN77yb57y655yB5oyJ5ZCN56ew77yJICovXG4gIG9yZGVyPzogbnVtYmVyO1xufVxuXG4vKiog6Ieq5Yqo5Y+R546w5pe255qE5ZG95Luk5Yik5a6a77ya5o+S5Lu25rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk5LiN5pS277yJICovXG5mdW5jdGlvbiBsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGlmICghKGJhcmUgPT09ICdvcGVuJyB8fCAvLW9wZW4kLy50ZXN0KGJhcmUpIHx8IC9eb3Blbi0vLnRlc3QoYmFyZSkpKSByZXR1cm4gZmFsc2U7XG4gIC8vIOaKpeWRiiAvIOWIhuaekCAvIOe7n+iuoSAvIOe7g+S5oCDov5nnsbvmmK/mn5DkuKrln5/nmoTlrZDlhaXlj6PvvIzkuI3mmK/pppbpobXkuIrnmoTkuIDooYxcbiAgaWYgKC8oXnwtKShxdWl6fHJlcG9ydHxhbmFseXNpc3xzdGF0c3xjaGVja3VwfGd1aWRlfGNoYW5nZWxvZ3xoZWxwfHNhbmRib3h8YW5vdGhlcikoLXwkKS9pLnRlc3QoYmFyZSkpIHJldHVybiBmYWxzZTtcbiAgLy8g6K6+572u6Z2i5p2/5pivIGJ6IOmmlumhteeahOS4gOihjO+8jOWFtuS9meOAjOiuvue9ruOAjeexu+WRveS7pOS7jeaYr+WtkOWFpeWPo1xuICBpZiAoL3NldHRpbmdzfHNldHVwL2kudGVzdChiYXJlKSAmJiBiYXJlICE9PSAnc2V0dGluZ3MtcGFuZWwtb3BlbicpIHJldHVybiBmYWxzZTtcbiAgcmV0dXJuIHRydWU7XG59XG5cbi8qKiDliaXmjonlkb3ku6TlkI3ph4znmoTmj5Lku7bliY3nvIDvvJpgYnogwrcg5pel6K6w5pysYCDihpIgYOaXpeiusOacrGDvvIxgRm9vOiDmiZPlvIDigKZgIOKGkiBg5omT5byA4oCmYCAqL1xuZnVuY3Rpb24gc3RyaXBQcmVmaXgobmFtZTogc3RyaW5nLCBwcmVmaXg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGVzY2FwZWQgPSBwcmVmaXgucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcbiAgY29uc3Qgb3V0ID0gbmFtZS5yZXBsYWNlKG5ldyBSZWdFeHAoYF5cXFxccyoke2VzY2FwZWR9XFxcXHMqW8K3Ou+8mlxcXFwtXVxcXFxzKmAsICdpJyksICcnKS50cmltKCk7XG4gIHJldHVybiBvdXQgfHwgbmFtZTtcbn1cblxuZXhwb3J0IGNsYXNzIEVudHJ5UmVnaXN0cnkge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgQnpIb21lRW50cnk+KCk7XG5cbiAgLyoqIOS4u+WKqOazqOWGjO+8iOmHjeWkjSBpZCDopobnm5bvvJtvd25lciDlj6/nlKjkuo7liIbnu4Qv5riF55CG77yJICovXG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmICghZW50cnk/LmlkIHx8ICFlbnRyeS5uYW1lKSByZXR1cm47XG4gICAgdGhpcy5lbnRyaWVzLnNldChlbnRyeS5pZCwge1xuICAgICAgaWNvbjogJ2JveCcsXG4gICAgICAuLi5lbnRyeSxcbiAgICAgIG93bmVyOiBlbnRyeS5vd25lciB8fCAnZXh0ZXJuYWwnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gIH1cblxuICB1bnJlZ2lzdGVyQnlPd25lcihvd25lcjogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBbaWQsIGVdIG9mIFsuLi50aGlzLmVudHJpZXNdKSB7XG4gICAgICBpZiAoZS5vd25lciA9PT0gb3duZXIpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgIH1cbiAgfVxuXG4gIGhhcyhpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5oYXMoaWQpO1xuICB9XG5cbiAgLyoqIOWFqOmDqOWFpeWPo++8iOaMiSBvcmRlciDmjpLvvJvlkIwgb3JkZXIg5L+d5oyB5rOo5YaM6aG65bqP77yM5LiN5YaN5oyJ5ZCN5a2X6YeN5o6S77yJICovXG4gIGxpc3QoKTogQnpIb21lRW50cnlbXSB7XG4gICAgY29uc3QgYWxsID0gWy4uLnRoaXMuZW50cmllcy52YWx1ZXMoKV07XG4gICAgLy8gQXJyYXkucHJvdG90eXBlLnNvcnQg5piv56iz5a6a5o6S5bqP77yab3JkZXIg55u45ZCM5Y2z5L+d5oyBIE1hcCDnmoTmj5LlhaXluo/vvIg9IGJ6IOWRveS7pOihqOeahOazqOWGjOW6j++8iVxuICAgIGFsbC5zb3J0KChhLCBiKSA9PiAoYS5vcmRlciA/PyBGQUxMQkFDS19PUkRFUikgLSAoYi5vcmRlciA/PyBGQUxMQkFDS19PUkRFUikpO1xuICAgIHJldHVybiBhbGw7XG4gIH1cblxuICAvKiog5LiOIGxpc3Qg5ZCM5LmJ77yM6K6+572uL+euoeeQhueVjOmdoueUqCAqL1xuICBhbGwoKTogQnpIb21lRW50cnlbXSB7XG4gICAgcmV0dXJuIHRoaXMubGlzdCgpO1xuICB9XG5cbiAgLyoqXG4gICAqIOS7jiBPYnNpZGlhbiDlkb3ku6Tooajoh6rliqjmlLblhaXlj6PjgIJcbiAgICog5Y+q5pS244CM5bey6KOF5o+S5Lu244CN5rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk55qE5YmN57yA5LiN5Zyo5o+S5Lu25riF5Y2V6YeM77yM5aSp54S25o6S6Zmk77yJ77yMXG4gICAqIOW3suazqOWGjOeahOWQjCBpZCDkuI3opobnm5bvvIjlpJbpg6jms6jlhozkvJjlhYjvvInvvJtgZXhjbHVkZWAg6YeM55qE5ZG95Luk77yI5YaF572u6YWN5aWX5o+S5Lu277yJ5LiN6YeN5aSN5pS244CCXG4gICAqXG4gICAqIOWRveS7pCBpZCDmnInkuKTnp43lhpnms5XvvIzpg73opoHorqTvvJpcbiAgICogICAtIGDmj5Lku7ZpZDrlkb3ku6RpZGDvvIhPYnNpZGlhbiDmoIflh4bvvInvvJtcbiAgICogICAtIGDmj5Lku7ZpZC3lkb3ku6RpZGDvvIhieiDns7vnmoTmiYHlubPlhpnms5XvvIzlpoIgYGJ6LWRpYXJ5LW9wZW5g77yJ44CCXG4gICAqIOaJgeW5s+WGmeazleayoeacieWGkuWPt++8jOS9huesrOS4gOauteS7jeaYr+aPkuS7tiBpZO+8jOaVheaMieesrOS4gOauteWOu+aPkuS7tua4heWNlemHjOaguOOAglxuICAgKi9cbiAgZGlzY292ZXIoYXBwOiB1bmtub3duLCBleGNsdWRlPzogUmVhZG9ubHlTZXQ8c3RyaW5nPik6IG51bWJlciB7XG4gICAgY29uc3QgYSA9IGFwcCBhcyB7XG4gICAgICBjb21tYW5kcz86IHsgY29tbWFuZHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9O1xuICAgICAgcGx1Z2lucz86IHsgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICB9O1xuICAgIGNvbnN0IGNvbW1hbmRzID0gYT8uY29tbWFuZHM/LmNvbW1hbmRzO1xuICAgIGNvbnN0IG1hbmlmZXN0cyA9IGE/LnBsdWdpbnM/Lm1hbmlmZXN0cyA/PyB7fTtcbiAgICBjb25zdCBwbHVnaW5JZHMgPSBuZXcgU2V0KE9iamVjdC5rZXlzKG1hbmlmZXN0cykpO1xuICAgIGlmICghY29tbWFuZHMgfHwgdHlwZW9mIGNvbW1hbmRzICE9PSAnb2JqZWN0JykgcmV0dXJuIDA7XG4gICAgbGV0IGFkZGVkID0gMDtcbiAgICBsZXQgZmFsbGJhY2sgPSAwO1xuICAgIGZvciAoY29uc3QgW2lkLCByYXddIG9mIE9iamVjdC5lbnRyaWVzKGNvbW1hbmRzKSkge1xuICAgICAgaWYgKGV4Y2x1ZGU/LmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKFNLSVBfQ09NTUFORFMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBjbWQgPSByYXcgYXMgeyBuYW1lPzogc3RyaW5nOyBpY29uPzogc3RyaW5nIH0gfCBudWxsO1xuICAgICAgaWYgKCFjbWQgfHwgdHlwZW9mIGNtZC5uYW1lICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgICBjb25zdCBzZXAgPSBpZC5pbmRleE9mKCc6Jyk7XG4gICAgICBsZXQgcHJlZml4OiBzdHJpbmc7XG4gICAgICBsZXQgYmFyZTogc3RyaW5nO1xuICAgICAgaWYgKHNlcCA+IDApIHtcbiAgICAgICAgcHJlZml4ID0gaWQuc2xpY2UoMCwgc2VwKTtcbiAgICAgICAgYmFyZSA9IGlkLnNsaWNlKHNlcCArIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZmxhdCA9IC9eKFthLXowLTldKyktKC4rKSQvLmV4ZWMoaWQpO1xuICAgICAgICBpZiAoIWZsYXQpIGNvbnRpbnVlO1xuICAgICAgICBwcmVmaXggPSBmbGF0WzFdO1xuICAgICAgICBiYXJlID0gZmxhdFsyXTtcbiAgICAgIH1cbiAgICAgIGlmICghcGx1Z2luSWRzLmhhcyhwcmVmaXgpKSBjb250aW51ZTtcbiAgICAgIGlmIChwcmVmaXggPT09ICdiei1ob21lJykgY29udGludWU7IC8vIOS4jeaUtuiHquW3sVxuICAgICAgaWYgKHByZWZpeCA9PT0gJ2J6JyAmJiBiYXJlID09PSAnaG9tZS1vcGVuJykgY29udGludWU7IC8vIGJ6IOeahOWGheWuuemmlumhteS4jiBIb21lIOWQjOS5ie+8jOWIq+aUtuaIkOWFpeWPo1xuICAgICAgaWYgKCFsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZSkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHRoaXMuZW50cmllcy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGtub3duID0ga25vd25PZihpZCk7XG4gICAgICB0aGlzLnJlZ2lzdGVyKHtcbiAgICAgICAgaWQsXG4gICAgICAgIG5hbWU6IGtub3duPy5uYW1lID8/IHN0cmlwUHJlZml4KGNtZC5uYW1lLCBwcmVmaXgpLFxuICAgICAgICBpY29uOiBjbWQuaWNvbiB8fCAnYm94JyxcbiAgICAgICAgY29sb3I6IGtub3duPy5jb2xvcixcbiAgICAgICAgLy8g6KGo5aSW5YWl5Y+j5rKh5pyJ5Y+v5L+h55qE5Ymv6aKY77yI5ZG95Luk5ZCN5bey57uP6K+05LqG5piv5bmy5LuA5LmI55qE77yJ77yM55WZ56m65q+U44CM5p2l6IeqIGJ644CN5bmy5YeAXG4gICAgICAgIGRlc2M6ICcnLFxuICAgICAgICBjb21tYW5kOiBpZCxcbiAgICAgICAgb3duZXI6IHByZWZpeCxcbiAgICAgICAgb3JkZXI6IGtub3duPy5vcmRlciA/PyBGQUxMQkFDS19PUkRFUiArIGZhbGxiYWNrKyssXG4gICAgICB9KTtcbiAgICAgIGFkZGVkKys7XG4gICAgfVxuICAgIHJldHVybiBhZGRlZDtcbiAgfVxufVxuXG4vKiog5YWo5bGA5qGl77ya5YW25LuW5o+S5Lu25ZyoIG9ubG9hZCDph4zmi7/liLAgSG9tZSDmj5Lku7blrp7kvovlkI7nlKggKi9cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lQnJpZGdlIHtcbiAgdmVyc2lvbjogMTtcbiAgcmVnaXN0ZXIoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZDtcbiAgdW5yZWdpc3Rlck93bmVyKG93bmVyOiBzdHJpbmcpOiB2b2lkO1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W107XG4gIG9wZW4oKTogdm9pZDtcbn1cblxuZXhwb3J0IGNvbnN0IEJSSURHRV9LRVkgPSAnYnpIb21lJztcbiIsICIvKipcclxuICog5YWl5Y+j6Z2i5p2/77yaSG9tZSDllK/kuIDnmoTlhoXlrrnlvaLmgIHigJTigJTkuIDlvKDjgIzlhaXlj6PmuIXljZXjgI3jgIJcclxuICpcclxuICog54mI5byPIDE6MSDlr7npvZAgZGVzaWduL2Zvcm1zLXByb3RvdHlwZS5odG1s77yaXHJcbiAqICAg5aS06KGM77ya6L+RIDcg5aSp5ZGo5Y6GICsg5pel5pyfICsg5Ymv5pysIGNoaXAgKyDlpI3liLYv5YWz6ZetXHJcbiAqICAg5Lik5qCP77ya5YWl5Y+j77yI5ZCr5LuK5aSp5Yqo6Z2Z77yJLyBMMiDliqjkvZzml7bpl7Tnur8gKyDmqKrmnaDmj5DnpLogKyDlvaLmgIHkuIvmi4lcclxuICogICDlrrnlmajmn6Xor6LvvJriiaQ1NTkg5Y2V5YiX77yI5pS25o6J5Y+z5qCP77yM5bqV6YOo5Ye65b2i5oCB6IO25ZuK77yJXHJcbiAqXHJcbiAqIOexu+WQjee7n+S4gCBiemhtLSDliY3nvIDvvJpieiDpppbpobXkuZ/nlKggLmJ6LWhvbWUtKiDkuIDlpZfvvIzkuKTkuKrmj5Lku7blkIzml7blkK/nlKjml7blkIzlkI3kvJrkupLnm7hcclxuICog6KaG55uW77yM5pWF6L+Z6YeM5Yi75oSP5LiN5aSN55So5a6D55qE57G75ZCN44CCXHJcbiAqL1xyXG5pbXBvcnQgeyBQbGF0Zm9ybSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcclxuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xyXG5cclxuZXhwb3J0IGludGVyZmFjZSBQYW5lbFJlY2VudCB7XHJcbiAgZW50cnk6IEJ6SG9tZUVudHJ5O1xyXG4gIHRpbWU6IHN0cmluZztcclxufVxyXG5cclxuLyoqIOaXtumXtOe6v+S4gOadoe+8muWFpeWPo+WQjSArIOWKqOS9nCArIOaXtumXtO+8m+WPquiusOWKqOS9nO+8jOS4jeaQrOato+aWhyAqL1xyXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsVGltZWxpbmVJdGVtIHtcclxuICAvKiog5LuK5aSpIC8g5pio5aSpIC8gOOaciDEy5pel77yb55So5LqO5YiG57uE5bCP5qCH6aKYICovXHJcbiAgZGF5Pzogc3RyaW5nO1xyXG4gIHRpbWU6IHN0cmluZztcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgdGl0bGU6IHN0cmluZztcclxuICBzdWI6IHN0cmluZztcclxuICBjb2xvcj86IHN0cmluZztcclxuICAvKiog5Y6f5aeL5pe26Ze05oiz77yI5a+85Ye655So77yb5ZGo5Y6G562b6YCJ5oyJ5a6D55qE5pys5Zyw5pelIGtleSDliIbnu4TvvIkgKi9cclxuICBhdD86IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IHR5cGUgUXVpY2tLaW5kID0gJ25ldycgfCAnc2VhcmNoJyB8ICdzZXR0aW5ncyc7XHJcblxyXG4vKiog6KGM5bC+5b6956ug55qE54q25oCB6Imy77yad2FybiA9IOacquWuieijhe+8iOeQpeePgO+8ie+8jG9mZiA9IOW3suWBnOeUqO+8iOeBsO+8iSAqL1xyXG5leHBvcnQgdHlwZSBCYWRnZUtpbmQgPSAnd2FybicgfCAnb2ZmJyB8IHVuZGVmaW5lZDtcclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxBcGkge1xyXG4gIGVudHJpZXMoKTogQnpIb21lRW50cnlbXTtcclxuICBydW4oZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcclxuICAvKiog6KGM5bC+54Gw5a2X77ya5aSW6YOo5o+S5Lu255qE5a6J6KOF54q25oCB5LyY5YWI5LqO5Ymv6aKYICovXHJcbiAgYmFkZ2U/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZztcclxuICAvKiog6K+l6KGM5piv5ZCm54Gw5YyW77yI5aSW6YOo5o+S5Lu25rKh6KOF5aW977yJICovXHJcbiAgZGltPyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xyXG4gIC8qKiDlvr3nq6DnirbmgIHoibLvvJrmnKrlronoo4UgLyDlt7LlgZznlKggKi9cclxuICBiYWRnZUtpbmQ/KGVudHJ5OiBCekhvbWVFbnRyeSk6IEJhZGdlS2luZDtcclxuICAvKiogaG92ZXIg6KGM5pe25b6956ug5o2i5oiQ55qE5LiL5LiA5q2l5paH5qGIICovXHJcbiAgYmFkZ2VBY3Rpb24/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB8IHVuZGVmaW5lZDtcclxuICAvKiog5LuK5aSp5pyJ5Yqo6Z2Z77ya5b2p54K56JC96Imy44CB6K6h5YWl44CMTiDkuKrlhaXlj6Pku4rlpKnmnInliqjpnZnjgI0gKi9cclxuICBob3Q/KGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW47XHJcbiAgLyoqIOWktOmDqOWkjeWItumSru+8muWkjeWItuW9k+WJjemdouadv+WJr+acrCAqL1xyXG4gIGR1cGxpY2F0ZT8oKTogdm9pZDtcclxuICAvKiog5aS06YOo5YWz6Zet6ZKuICovXHJcbiAgY2xvc2U/KCk6IHZvaWQ7XHJcbiAgLyoqIOWFpeWPo+WIl+agh+mimOWPs+S+p+eahOWKoOWPtyAqL1xyXG4gIGFkZD8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xyXG4gIC8qKiDlj7PkuIrop5Lpvb/ova7vvJrnurjmhJ/orr7nva7lsYIgKi9cclxuICBzZXR0aW5ncz8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xyXG4gIC8qKiDmnIDov5HmiZPlvIDov4fnmoTlhaXlj6PvvIjmnIDlpJogNCDmnaHvvJvml7bpl7Tnur/nvLrmlbDmja7ml7blm57pgIDnlKjvvIkgKi9cclxuICByZWNlbnQ/KCk6IFBhbmVsUmVjZW50W107XHJcbiAgLyoqIOaXtumXtOe6v++8iEwyIOWKqOS9nOe6p++8ie+8m+ayoeacieaVsOaNruaXtuaYvuekuuepuuaAgSAqL1xyXG4gIHRpbWVsaW5lPygpOiBQYW5lbFRpbWVsaW5lSXRlbVtdO1xyXG4gIC8qKiDml7bpl7Tnur/ohJrms6jnmoTmlbDmja7nuqfliKvvvJrmnInooYzkuLrmtYHlhpkgTDLvvIzlj6rmnInmnKzmnLrmiZPlvIDorrDlvZXlhpkgTDEgKi9cclxuICB0aW1lbGluZUxldmVsPygpOiBzdHJpbmc7XHJcbiAgLyoqIOaXtumXtOe6v+OAjE4g5Liq5YWl5Y+j5pyJ5Yqo6Z2Z44CN77ya5pyJ6KGM5Li65rWB5pe25oyJ6KGM5Li65rWB6YeM55qE5Z+f566XICovXHJcbiAgdGltZWxpbmVIb3Q/KCk6IG51bWJlcjtcclxuICAvKiog6KGM5Li65rWB6K+75Y+W5aSx6LSl77yabGl2ZSBkb3Qg6JC955Cl54+AICovXHJcbiAgdGltZWxpbmVFcnJvcj8oKTogYm9vbGVhbjtcclxuICAvKiog6Z2i5p2/6ZSA5q+B5YmN77yM5a6/5Li755So5p2l5pS25o6J5oyC5Zyo5aSW6Z2i55qE57q45oSf5bGCICovXHJcbiAgZGVzdHJveT8oKTogdm9pZDtcclxuICAvKiog5Y+z5qCP5b+r5o235pON5L2cICovXHJcbiAgcXVpY2s/KGtpbmQ6IFF1aWNrS2luZCk6IHZvaWQ7XHJcbiAgLyoqIOWJr+acrOWQje+8iOW9ouaAgeiPnOWNleWktOmDqOWxleekuu+8iSAqL1xyXG4gIGNvcHlOYW1lPzogc3RyaW5nO1xyXG4gIC8qKiDlvaLmgIHkuIvmi4nvvJrnm7TmjqXliIfliLDlj6bkuIDnp43lrr/kuLsgKi9cclxuICBwbGFjZT8oa2luZDogc3RyaW5nKTogdm9pZDtcclxufVxyXG5cclxuY29uc3QgU0hBUEVTOiBBcnJheTxbc3RyaW5nLCBzdHJpbmddPiA9IFtcclxuICBbJ2Zsb2F0JywgJ+a1rueqlyddLFxyXG4gIFsnbGVmdCcsICflt6bmoI/pobUnXSxcclxuICBbJ3JpZ2h0JywgJ+WPs+agj+mhtSddLFxyXG4gIFsndGFiJywgJ+agh+etvumhtSddLFxyXG4gIFsnYm90dG9tJywgJ+W6leagjyddLFxyXG4gIFsnaXNsYW5kJywgJ+eBteWKqOWymyddLFxyXG4gIFsnZWRnZS1sZWZ0JywgJ+W3pui0tOi+uSddLFxyXG4gIFsnZWRnZS1yaWdodCcsICflj7PotLTovrknXSxcclxuICBbJ3JpYmJvbicsICflm77moIfljLonXSxcclxuICBbJ3N0YXR1c2JhcicsICfnirbmgIHmoI8nXSxcclxuICBbJ2hlYWRlcicsICfpobXnnInlm77moIcnXSxcclxuXTtcclxuXHJcbi8qKiDnp7vliqjnq6/nirbmgIHmoI8gLyByaWJib24gLyDpobXnnIkgLyDlupXmoI/ov5nkupvljp/nlJ/lrr/kuLvkuI3kuIDlrprlrZjlnKjvvIzliKvmiornlKjmiLfpgIHov5vnnIvkuI3op4HnmoTlvaLmgIEgKi9cclxuY29uc3QgTU9CSUxFX1NIQVBFUyA9IG5ldyBTZXQoWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddKTtcclxuY29uc3Qgc2hhcGVzRm9yVWkgPSAoKTogQXJyYXk8W3N0cmluZywgc3RyaW5nXT4gPT4gKFxyXG4gIFBsYXRmb3JtLmlzTW9iaWxlID8gU0hBUEVTLmZpbHRlcigoW2tpbmRdKSA9PiBNT0JJTEVfU0hBUEVTLmhhcyhraW5kKSkgOiBTSEFQRVNcclxuKTtcclxuXHJcbi8qKiDkuI4gZm9ybXMtcHJvdG90eXBlIOWQjOS4gOWllyAyMMOXMjAg57q/5oCn5Zu+5qCH77yI5YaF6IGU77yM6YG/5YWNIEx1Y2lkZSDlnIbop5Iv5q+U5L6L5LiN5ZCM77yJICovXHJcbmNvbnN0IElDT05TOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gIGZsb2F0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHJlY3QgeD1cIjYuMlwiIHk9XCI3LjRcIiB3aWR0aD1cIjcuNlwiIGhlaWdodD1cIjQuOFwiIHJ4PVwiMVwiLz4nLFxyXG4gIGxlZnQ6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTggNC41djExXCIvPicsXHJcbiAgcmlnaHQ6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTEyIDQuNXYxMVwiLz4nLFxyXG4gIHRhYjogJzxyZWN0IHg9XCIzXCIgeT1cIjUuMlwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMC40XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMyA4LjZoMTRcIi8+PHBhdGggZD1cIk02LjIgOC42VjUuMlwiLz4nLFxyXG4gIGJvdHRvbTogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMyAxMi42aDE0XCIvPicsXHJcbiAgaXNsYW5kOiAnPHJlY3QgeD1cIjQuMlwiIHk9XCIzLjZcIiB3aWR0aD1cIjExLjZcIiBoZWlnaHQ9XCI0LjZcIiByeD1cIjIuM1wiLz4nLFxyXG4gICdlZGdlLWxlZnQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk01LjYgOHY0XCIvPicsXHJcbiAgJ2VkZ2UtcmlnaHQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk0xNC40IDh2NFwiLz4nLFxyXG4gIHJpYmJvbjogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxjaXJjbGUgY3g9XCI2LjZcIiBjeT1cIjguNlwiIHI9XCIuODVcIi8+PGNpcmNsZSBjeD1cIjYuNlwiIGN5PVwiMTEuNFwiIHI9XCIuODVcIi8+JyxcclxuICBzdGF0dXNiYXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuOGgxNFwiLz48cGF0aCBkPVwiTTEyLjQgMTUuMWgyLjZcIi8+JyxcclxuICBoZWFkZXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgOC4yaDE0XCIvPjxjaXJjbGUgY3g9XCIxNC42XCIgY3k9XCI2LjNcIiByPVwiLjhcIi8+JyxcclxuICBib29rOiAnPHBhdGggZD1cIk01LjIgMy40aDkuMWExIDEgMCAwIDEgMSAxdjExLjJhMSAxIDAgMCAxLTEgMUg1LjJhMSAxIDAgMCAxLTEtMVY0LjRhMSAxIDAgMCAxIDEtMVpcIi8+PHBhdGggZD1cIk04LjEgMy40djEzLjJcIi8+JyxcclxuICBjYXJkczogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNS42XCIgd2lkdGg9XCIxMS4yXCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNNi4yIDMuNmg5LjVhMSAxIDAgMCAxIDEgMXY5LjVcIi8+PHBhdGggZD1cIk02LjQgOS4yaDVcIi8+JyxcclxuICB3YWxsZXQ6ICc8cGF0aCBkPVwiTTMuNiA2LjRhMiAyIDAgMCAxIDItMmg4LjdhMSAxIDAgMCAxIDEgMXYxLjJcIi8+PHJlY3QgeD1cIjMuNlwiIHk9XCI2LjRcIiB3aWR0aD1cIjEyLjhcIiBoZWlnaHQ9XCI5LjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0xMi42IDExLjNoMy44XCIvPicsXHJcbiAgcGVuOiAnPHBhdGggZD1cIk0xMi45IDMuN2wzLjQgMy40TDcuMiAxNi4ybC00IC45LjktNFpcIi8+JyxcclxuICBtZW1vOiAnPHJlY3QgeD1cIjRcIiB5PVwiMy42XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03LjIgNy40aDUuNk03LjIgMTAuNGg0LjJcIi8+JyxcclxuICBzaGVsZjogJzxwYXRoIGQ9XCJNNCAzLjh2MTIuNE04LjYgMy44djEyLjRNMTMuMiAzLjh2MTIuNFwiLz48cGF0aCBkPVwiTTMgMTYuNmgxNFwiLz4nLFxyXG4gIGZpbG06ICc8cmVjdCB4PVwiMy40XCIgeT1cIjQuNlwiIHdpZHRoPVwiMTMuMlwiIGhlaWdodD1cIjEwLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03IDQuNnYxMC44TTEzIDQuNnYxMC44TTMuNCAxMGgxMy4yXCIvPicsXHJcbiAgY29weTogJzxyZWN0IHg9XCI3XCIgeT1cIjdcIiB3aWR0aD1cIjlcIiBoZWlnaHQ9XCI5XCIgcng9XCIxLjZcIi8+PHBhdGggZD1cIk0xMyA3VjUuNkExLjYgMS42IDAgMCAwIDExLjQgNEg1LjZBMS42IDEuNiAwIDAgMCA0IDUuNnY1LjhBMS42IDEuNiAwIDAgMCA1LjYgMTNIN1wiLz4nLFxyXG4gIHg6ICc8cGF0aCBkPVwiTTUgNWwxMCAxME0xNSA1TDUgMTVcIi8+JyxcclxuICBwbHVzOiAnPHBhdGggZD1cIk0xMCA0LjV2MTFNNC41IDEwaDExXCIvPicsXHJcbiAgc2VhcmNoOiAnPGNpcmNsZSBjeD1cIjlcIiBjeT1cIjlcIiByPVwiNVwiLz48cGF0aCBkPVwiTTEyLjggMTIuOGwzLjYgMy42XCIvPicsXHJcbiAgbW9yZTogJzxjaXJjbGUgY3g9XCI1XCIgY3k9XCIxMFwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTVcIiBjeT1cIjEwXCIgcj1cIjFcIi8+JyxcclxuICBncmlwOiAnPGNpcmNsZSBjeD1cIjdcIiBjeT1cIjZcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjZcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiN1wiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjEwXCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjdcIiBjeT1cIjE0XCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjEzXCIgY3k9XCIxNFwiIHI9XCIxXCIvPicsXHJcbiAgY2hldkxlZnQ6ICc8cGF0aCBkPVwiTTEyIDVsLTUgNSA1IDVcIi8+JyxcclxuICBjaGV2UmlnaHQ6ICc8cGF0aCBkPVwiTTggNWw1IDUtNSA1XCIvPicsXHJcbiAgY2hldkRvd246ICc8cGF0aCBkPVwiTTYgOGw0IDQgNC00XCIvPicsXHJcbiAgY2hlY2s6ICc8cGF0aCBkPVwiTTQuMiAxMC40bDMuNiAzLjYgOC04LjRcIi8+JyxcclxuICBmaWxlOiAnPHBhdGggZD1cIk01LjIgMy40aDUuOWwzLjkgMy45djkuNGExIDEgMCAwIDEtMSAxSDUuMmExIDEgMCAwIDEtMS0xVjQuNGExIDEgMCAwIDEgMS0xWlwiLz48cGF0aCBkPVwiTTExIDMuNHY0aDRcIi8+JyxcclxuICAnZmlsZS10ZXh0JzogJzxwYXRoIGQ9XCJNNS4yIDMuNGg1LjlsMy45IDMuOXY5LjRhMSAxIDAgMCAxLTEgMUg1LjJhMSAxIDAgMCAxLTEtMVY0LjRhMSAxIDAgMCAxIDEtMVpcIi8+PHBhdGggZD1cIk0xMSAzLjR2NGg0XCIvPjxwYXRoIGQ9XCJNNyAxMC42aDZNNyAxMy4yaDQuMlwiLz4nLFxyXG4gIG11c2ljOiAnPHBhdGggZD1cIk04LjIgMTQuNlY2LjJsNi4yLTEuNHY4LjRcIi8+PGNpcmNsZSBjeD1cIjYuNFwiIGN5PVwiMTQuOFwiIHI9XCIxLjdcIi8+PGNpcmNsZSBjeD1cIjEyLjZcIiBjeT1cIjEzLjJcIiByPVwiMS43XCIvPicsXHJcbiAgJ3NxdWFyZS10ZXJtaW5hbCc6ICc8cmVjdCB4PVwiMy40XCIgeT1cIjQuMlwiIHdpZHRoPVwiMTMuMlwiIGhlaWdodD1cIjExLjZcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTYuNiA4LjJsMiAxLjktMiAxLjlNMTAuNiAxMi4yaDMuMlwiLz4nLFxyXG4gIGZvbGRlcjogJzxwYXRoIGQ9XCJNMy41IDYuNGEyIDIgMCAwIDEgMi0yaDIuOWwxLjUgMmg0LjZhMiAyIDAgMCAxIDIgMnY1LjhhMiAyIDAgMCAxLTIgMkg1LjVhMiAyIDAgMCAxLTItMlpcIi8+JyxcclxuICBncmFwaDogJzxjaXJjbGUgY3g9XCI2XCIgY3k9XCIxMy4yXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTAuNVwiIGN5PVwiNi40XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTVcIiBjeT1cIjEyXCIgcj1cIjEuNVwiLz48cGF0aCBkPVwiTTcuMiAxMS45bDIuMi0zLjdNMTEuOSA3LjVsMi4yIDMuMVwiLz4nLFxyXG4gIHNldHRpbmdzOiAnPGNpcmNsZSBjeD1cIjEwXCIgY3k9XCIxMFwiIHI9XCIyLjVcIi8+PHBhdGggZD1cIk0xMCAzLjJ2MS41TTEwIDE1LjN2MS41TTE2LjggMTBoLTEuNU00LjcgMTBIMy4yTTE0LjggNS4ybC0xIDFNNi4yIDEzLjhsLTEgMU0xNC44IDE0LjhsLTEtMU02LjIgNi4ybC0xLTFcIi8+JyxcclxuICBnZWFyOiAnPHBhdGggZD1cIk04LjMgMy42aDMuNGwuNCAxLjYgMS40LjggMS42LS41IDEuNyAyLjktMS4yIDEuMnYxLjZsMS4yIDEuMi0xLjcgMi45LTEuNi0uNS0xLjQuOC0uNCAxLjZIOC4zbC0uNC0xLjYtMS40LS44LTEuNi41LTEuNy0yLjkgMS4yLTEuMnYtMS42TDMuMiA4LjRsMS43LTIuOSAxLjYuNSAxLjQtLjhaXCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMi4yXCIvPicsXHJcbiAgbGF5b3V0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk04IDQuNXYxMVwiLz4nLFxyXG4gIGNhbGVuZGFyOiAnPHJlY3QgeD1cIjMuNVwiIHk9XCI1XCIgd2lkdGg9XCIxM1wiIGhlaWdodD1cIjExXCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMy41IDguNGgxM003IDMuNXYzTTEzIDMuNXYzXCIvPicsXHJcbiAgdG9kbzogJzxyZWN0IHg9XCI0XCIgeT1cIjRcIiB3aWR0aD1cIjEyXCIgaGVpZ2h0PVwiMTJcIiByeD1cIjNcIi8+PHBhdGggZD1cIk03LjIgMTAuMmwyIDIgMy44LTRcIi8+JyxcclxuICBjbG9jazogJzxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiNlwiLz48cGF0aCBkPVwiTTEwIDYuNFYxMGwyLjUgMS41XCIvPicsXHJcbiAgcmVwZWF0OiAnPHBhdGggZD1cIk01IDcuNkE1IDUgMCAwIDEgMTUgOU0xNSAxMi40QTUgNSAwIDAgMSA1IDExXCIvPjxwYXRoIGQ9XCJNNSA0LjZ2M2gzTTE1IDE1LjR2LTNoLTNcIi8+JyxcclxuICBwbHVnaW46ICc8cGF0aCBkPVwiTTcuNyAzLjZhMi4xIDIuMSAwIDAgMSA0LjIgMHYxaDIuMmExLjMgMS4zIDAgMCAxIDEuMyAxLjN2Mi4xaDFhMi4xIDIuMSAwIDAgMSAwIDQuMmgtMXYyLjFhMS4zIDEuMyAwIDAgMS0xLjMgMS4zaC0yLjJ2LTFhMi4xIDIuMSAwIDAgMC00LjIgMHYxSDUuNWExLjMgMS4zIDAgMCAxLTEuMy0xLjN2LTIuMWgxYTIuMSAyLjEgMCAwIDAgMC00LjJoLTFWNS45YTEuMyAxLjMgMCAwIDEgMS4zLTEuM2gyLjJaXCIvPicsXHJcbiAgY29tbWFuZDogJzxyZWN0IHg9XCIzLjVcIiB5PVwiNC41XCIgd2lkdGg9XCIxM1wiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk02LjggOGwyLjIgMi4yLTIuMiAyLjJNMTAuNiAxMi40aDIuOFwiLz4nLFxyXG4gIGxpbms6ICc8cGF0aCBkPVwiTTguMiAxMS44bDMuNi0zLjZcIi8+PHBhdGggZD1cIk03LjMgNi4ybDEuNC0xLjRhMy4yIDMuMiAwIDAgMSA0LjUgNC41bC0xLjQgMS40XCIvPjxwYXRoIGQ9XCJNMTIuNyAxMy44bC0xLjQgMS40YTMuMiAzLjIgMCAwIDEtNC41LTQuNWwxLjQtMS40XCIvPicsXHJcbiAgaW1hZ2U6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMlwiLz48Y2lyY2xlIGN4PVwiNy4zXCIgY3k9XCI4LjFcIiByPVwiMS4xXCIvPjxwYXRoIGQ9XCJNNC42IDEzLjZsMy40LTMuNCAyLjMgMi4zIDEuNi0xLjYgMy41IDMuNVwiLz4nLFxyXG4gIHRlcm1pbmFsOiAnPHJlY3QgeD1cIjMuMlwiIHk9XCI0LjVcIiB3aWR0aD1cIjEzLjZcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMlwiLz48cGF0aCBkPVwiTTMuMiA3LjhoMTMuNlwiLz48cGF0aCBkPVwiTTYuMyAxMC40bDEuOSAxLjctMS45IDEuN00xMC4zIDEzLjhoM1wiLz4nLFxyXG4gIHRyYXNoOiAnPHBhdGggZD1cIk00LjUgNmgxMU04IDZWNC41aDRWNk02IDZsLjcgOS40YTEuNSAxLjUgMCAwIDAgMS41IDEuNGgzLjZhMS41IDEuNSAwIDAgMCAxLjUtMS40TDE0IDZcIi8+PHBhdGggZD1cIk04LjUgOXY1TTExLjUgOXY1XCIvPicsXHJcbiAgZG93bmxvYWQ6ICc8cGF0aCBkPVwiTTEwIDR2OE02LjUgOS41TDEwIDEzbDMuNS0zLjVcIi8+PHBhdGggZD1cIk00LjUgMTUuNWgxMVwiLz4nLFxyXG59O1xyXG5cclxuLyoqIOWGhee9riAvIOW3suefpeWfn+WcqOWOn+Wei+mHjOeahOWbvuagh+WPo+WQu++8iOWFtuS9meWFpeWPo+S7jeWwiumHjeaPkuS7tue7meeahCBMdWNpZGUg5Zu+5qCH77yJICovXHJcbmNvbnN0IEVOVFJZX0lDT046IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgJ2J6LXJlYWRlcic6ICdib29rJyxcclxuICAnYnotcmV2aWV3JzogJ2NhcmRzJyxcclxuICAnYnotYmlsbCc6ICd3YWxsZXQnLFxyXG4gICdiei1kaWFyeS1vcGVuJzogJ3BlbicsXHJcbiAgJ2J6LW1lbW8tb3Blbic6ICdtZW1vJyxcclxuICAnYnotYm9va3NoZWxmLW9wZW4nOiAnc2hlbGYnLFxyXG4gICdiei1jaW5lbWEtb3Blbic6ICdmaWxtJyxcclxufTtcclxuXHJcbmNvbnN0IFdFRUtEQVlTID0gWyfkuIAnLCAn5LqMJywgJ+S4iScsICflm5snLCAn5LqUJywgJ+WFrScsICfml6UnXTtcclxuXHJcbmNvbnN0IFNQTElUX0tFWSA9ICdiei1ob21lLXBhbmVsLXNwbGl0JztcclxuY29uc3QgREVGQVVMVF9TUExJVCA9IDAuNDY7XHJcblxyXG5mdW5jdGlvbiBpbml0aWFsU3BsaXQoKTogbnVtYmVyIHtcclxuICB0cnkge1xyXG4gICAgY29uc3QgcmF3ID0gcGFyc2VGbG9hdChsb2NhbFN0b3JhZ2UuZ2V0SXRlbShTUExJVF9LRVkpIHx8ICcnKTtcclxuICAgIGlmIChyYXcgPj0gMC4yICYmIHJhdyA8PSAwLjgpIHJldHVybiByYXc7XHJcbiAgfSBjYXRjaCB7XHJcbiAgICAvKiDpmpDnp4HmqKHlvI8gLyDmspnnrrHph4wgbG9jYWxTdG9yYWdlIOS4jeWPr+eUqOWwseeUqOm7mOiupOWAvCAqL1xyXG4gIH1cclxuICByZXR1cm4gREVGQVVMVF9TUExJVDtcclxufVxyXG5cclxuY29uc3QgcGFkMiA9IChuOiBudW1iZXIpOiBzdHJpbmcgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XHJcblxyXG5mdW5jdGlvbiBpY29uKG5hbWU6IHN0cmluZywgc2l6ZSA9IDE2KTogc3RyaW5nIHtcclxuICByZXR1cm4gYDxzdmcgY2xhc3M9XCJpY1wiIHdpZHRoPVwiJHtzaXplfVwiIGhlaWdodD1cIiR7c2l6ZX1cIiB2aWV3Qm94PVwiMCAwIDIwIDIwXCIgZmlsbD1cIm5vbmVcImBcclxuICAgICsgYCBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIxLjVcIiBzdHJva2UtbGluZWNhcD1cInJvdW5kXCIgc3Ryb2tlLWxpbmVqb2luPVwicm91bmRcIiBhcmlhLWhpZGRlbj1cInRydWVcIj5gXHJcbiAgICArIGAke0lDT05TW25hbWVdIHx8ICcnfTwvc3ZnPmA7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGJyYW5kKHNpemUgPSAxNik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGA8c3ZnIGNsYXNzPVwiaWMgYnJhbmRtYXJrXCIgd2lkdGg9XCIke3NpemV9XCIgaGVpZ2h0PVwiJHtzaXplfVwiIHZpZXdCb3g9XCIwIDAgMjAgMjBcIiBmaWxsPVwiY3VycmVudENvbG9yXCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+YFxyXG4gICAgKyAnPGNpcmNsZSBjeD1cIjQuNlwiIGN5PVwiNC42XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1LjRcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+J1xyXG4gICAgKyAnPGNpcmNsZSBjeD1cIjQuNlwiIGN5PVwiMTBcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxNS40XCIgY3k9XCIxMFwiIHI9XCIxLjVcIi8+J1xyXG4gICAgKyAnPGNpcmNsZSBjeD1cIjQuNlwiIGN5PVwiMTUuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwXCIgY3k9XCIxNS40XCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTUuNFwiIGN5PVwiMTUuNFwiIHI9XCIxLjVcIi8+J1xyXG4gICAgKyAnPC9zdmc+JztcclxufVxyXG5cclxuLyoqIOe6uOaEn+W8ueWxguWkjeeUqOmdouadv+eahOWQjOS4gOWllyAyMMOXMjAg5Zu+5qCHICovXHJcbmV4cG9ydCBmdW5jdGlvbiBpY29uSHRtbChuYW1lOiBzdHJpbmcsIHNpemUgPSAxNik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGljb24obmFtZSwgc2l6ZSk7XHJcbn1cclxuXHJcbi8qIOWuv+S4u++8iOW6leagjyAvIOWymyAvIOi0tOi+uSAvIOiQveeCueaPkOekuiAvIOe6uOeJh++8ieS5n+eUqOWQjOS4gOWll+WbvuW9ou+8jOmBv+WFjSBMdWNpZGUg5LiO6Z2i5p2/6YeM5Lik5Ymv6IS4ICovXHJcbmV4cG9ydCBmdW5jdGlvbiBicmFuZEh0bWwoc2l6ZSA9IDE2KTogc3RyaW5nIHtcclxuICByZXR1cm4gYnJhbmQoc2l6ZSk7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBmb3JtSWNvbkh0bWwoa2luZDogc3RyaW5nLCBzaXplID0gMTIpOiBzdHJpbmcge1xyXG4gIHJldHVybiBpY29uKElDT05TW2tpbmRdID8ga2luZCA6ICdncmlwJywgc2l6ZSk7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBlbnRyeUdseXBoSHRtbChlOiBCekhvbWVFbnRyeSwgc2l6ZSA9IDE3KTogc3RyaW5nIHtcclxuICBjb25zdCBuYW1lID0gRU5UUllfSUNPTltlLmlkXSB8fCAoZS5pY29uICYmIElDT05TW2UuaWNvbl0gPyBlLmljb24gOiAnJyk7XHJcbiAgaWYgKG5hbWUpIHJldHVybiBpY29uKG5hbWUsIHNpemUpO1xyXG4gIHJldHVybiBgPHNwYW4gZGF0YS1iei1sdWNpZGU9XCIke2VzY2FwZUF0dHIoZS5pY29uIHx8ICdib3gnKX1cIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+YDtcclxufVxyXG5cclxuZnVuY3Rpb24gZGF5S2V5T2YodHM6IG51bWJlcik6IHN0cmluZyB7XHJcbiAgY29uc3QgZCA9IG5ldyBEYXRlKHRzKTtcclxuICByZXR1cm4gYCR7ZC5nZXRGdWxsWWVhcigpfS0ke3BhZDIoZC5nZXRNb250aCgpICsgMSl9LSR7cGFkMihkLmdldERhdGUoKSl9YDtcclxufVxyXG5cclxuZXhwb3J0IGNsYXNzIFBhbmVsIHtcclxuICByb290OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgYXBpOiBQYW5lbEFwaTtcclxuICBwcml2YXRlIGhvc3RMYWJlbCA9ICfmta7nqpcnO1xyXG4gIHByaXZhdGUgaG9zdEtpbmQgPSAnZmxvYXQnO1xyXG4gIHByaXZhdGUgY29weU5hbWUgPSAn6Z2i5p2/JztcclxuICAvKiog5YWl5Y+j5YiX6KGo55qE5rua5Yqo5L2N572u77ya5b2i5oCB5YiH5o2i5Y+q5pCsIERPTe+8jOS4jeivpeWbnuWIsOmhtumDqCAqL1xyXG4gIHByaXZhdGUgbGlzdFNjcm9sbCA9IDA7XHJcbiAgLyoqIOaXtumXtOe6v+a7muWKqOS9jee9ru+8jOWQjOeQhiAqL1xyXG4gIHByaXZhdGUgdGxTY3JvbGwgPSAwO1xyXG4gIC8qKiDkuKTmoI/mr5TkvovvvJowLjLigJMwLjjvvIzpu5jorqQgNDYlICovXHJcbiAgcHJpdmF0ZSBzcGxpdCA9IGluaXRpYWxTcGxpdCgpO1xyXG4gIC8qKiDlkajljobpgInkuK3nmoTml6XmnJ8ga2V577yIWVlZWS1NTS1ERO+8ie+8m251bGwgPSDku4rlpKnvvIjkuI3ov4fmu6TvvIkgKi9cclxuICBwcml2YXRlIHNlbGVjdGVkRGF5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcclxuICAvKiog5YWl5Y+j5YiX5pys5Zyw6L+H5ruk6K+NICovXHJcbiAgcHJpdmF0ZSBlbnRyeVF1ZXJ5ID0gJyc7XHJcbiAgLyoqIOS4jeWPr+ingeacn+mXtOiiq+agh+iEj++8muS4i+asoeaYvuekuuaXtuaVtOS7vemHjeeUuyAqL1xyXG4gIHByaXZhdGUgZGlydHkgPSBmYWxzZTtcclxuXHJcbiAgcHJpdmF0ZSBmb3JtTWVudTogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGZvcm1NZW51VHJpZ2dlcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIG9uRG9jQ2xpY2sgPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVEb2NDbGljayhlKTtcclxuICBwcml2YXRlIG9uRG9jS2V5ID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlRG9jS2V5KGUpO1xyXG4gIHByaXZhdGUgb25TcGxpdE1vdmUgPSAoZTogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB0aGlzLnF1ZXVlU3BsaXRGcmFtZShlKTtcclxuICBwcml2YXRlIG9uU3BsaXRVcCA9ICgpOiB2b2lkID0+IHRoaXMuZW5kU3BsaXREcmFnKCk7XHJcbiAgcHJpdmF0ZSBzcGxpdEJvZHk6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzcGxpdENhY2hlOiB7IHBhZEw6IG51bWJlcjsgcGFkUjogbnVtYmVyOyBjb250ZW50OiBudW1iZXI7IGxlZnQ6IG51bWJlcjsgcmFmOiBudW1iZXI7IHg6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBvblJlc2l6ZSA9ICgpOiB2b2lkID0+IHRoaXMucmVmcmVzaFNjcm9sbEhpbnRzKCk7XHJcblxyXG4gIGNvbnN0cnVjdG9yKGFwaTogUGFuZWxBcGkpIHtcclxuICAgIHRoaXMuYXBpID0gYXBpO1xyXG4gICAgdGhpcy5jb3B5TmFtZSA9IGFwaS5jb3B5TmFtZSB8fCAn6Z2i5p2/JztcclxuICB9XHJcblxyXG4gIC8qKiDlu7rmoLnvvIjluYLnrYnvvInvvJvov5Tlm57lhoXlrrnmoLkgKi9cclxuICBlbnN1cmUoKTogSFRNTEVsZW1lbnQge1xyXG4gICAgaWYgKHRoaXMucm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnJvb3Q7XHJcbiAgICBjb25zdCByb290ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICByb290LmNsYXNzTmFtZSA9ICdiei1ob21lLWhvc3QnO1xyXG4gICAgcm9vdC5pbm5lckhUTUwgPSB0aGlzLmZyYW1lSHRtbCgpO1xyXG4gICAgdGhpcy5yb290ID0gcm9vdDtcclxuICAgIHRoaXMuYmluZChyb290KTtcclxuICAgIHRoaXMucmVuZGVyKCk7XHJcbiAgICByZXR1cm4gcm9vdDtcclxuICB9XHJcblxyXG4gIC8qKiDlt7Llu7rlpb3nmoTmoLnvvIjlj6/og73kuI3lnKggRE9NIOmHjO+8iSAqL1xyXG4gIGdldCgpOiBIVE1MRWxlbWVudCB8IG51bGwge1xyXG4gICAgcmV0dXJuIHRoaXMucm9vdDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcGFuZWxFbCgpOiBIVE1MRWxlbWVudCB8IG51bGwge1xyXG4gICAgcmV0dXJuIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJykgPz8gbnVsbDtcclxuICB9XHJcblxyXG4gIC8qKiDkuI3lj6/op4Hlia/mnKzlj6rmoIfohI/vvJpzaG93IOa1geeoi+mHjOWuv+S4u+S8muWGjeiwg+S4gOasoSByZW5kZXIoKSAqL1xyXG4gIG1hcmtEaXJ0eSgpOiB2b2lkIHtcclxuICAgIHRoaXMuZGlydHkgPSB0cnVlO1xyXG4gIH1cclxuXHJcbiAgZGVzdHJveSgpOiB2b2lkIHtcclxuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgdGhpcy5lbmRTcGxpdERyYWcoKTtcclxuICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplKTtcclxuICAgIHRoaXMuYXBpLmRlc3Ryb3k/LigpO1xyXG4gICAgdGhpcy5yb290Py5yZW1vdmUoKTtcclxuICAgIHRoaXMucm9vdCA9IG51bGw7XHJcbiAgfVxyXG5cclxuICBzZXRIb3N0TGFiZWwobGFiZWw6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgdGhpcy5ob3N0TGFiZWwgPSBsYWJlbDtcclxuICAgIHRoaXMuaG9zdEtpbmQgPSB0aGlzLmhvc3RLaW5kIHx8ICdmbG9hdCc7XHJcbiAgICB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS1mbmFtZScpLmZvckVhY2goKGVsKSA9PiB7XHJcbiAgICAgIGVsLnRleHRDb250ZW50ID0gbGFiZWw7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDlvZPliY3lvaLmgIHvvJrlkIzmraXlvaLmgIHog7blm4rjgIHkuIvmi4nlvZPliY3pobnjgIHlpLTpg6jlvaLmgIHlm77moIcgKi9cclxuICBzZXRIb3N0KGtpbmQ6IHN0cmluZywgbGFiZWw6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XHJcbiAgICB0aGlzLmhvc3RLaW5kID0ga2luZDtcclxuICAgIHRoaXMuc2V0SG9zdExhYmVsKGxhYmVsKTtcclxuICAgIGNvbnN0IGdseXBoID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1nbHlwaF0nKTtcclxuICAgIGlmIChnbHlwaCkgZ2x5cGguaW5uZXJIVE1MID0gaWNvbihJQ09OU1traW5kXSA/IGtpbmQgOiAnbGF5b3V0JywgMTQpO1xyXG4gICAgaWYgKHRoaXMuZm9ybU1lbnUpIHRoaXMuc3luY01lbnVDdXJyZW50KCk7XHJcbiAgfVxyXG5cclxuICAvKiog6K6+572u6YeM44CM5aSN5L2NIDQ2JeOAjeeUqCAqL1xyXG4gIHJlc2V0U3BsaXQoKTogdm9pZCB7XHJcbiAgICB0aGlzLnNwbGl0ID0gREVGQVVMVF9TUExJVDtcclxuICAgIHRoaXMuYXBwbHlTcGxpdCgpO1xyXG4gICAgdHJ5IHtcclxuICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oU1BMSVRfS0VZLCBTdHJpbmcodGhpcy5zcGxpdCkpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIC8qIOS4jeaMgeS5heS5n+S4jeW9seWTjeW9k+WJjeS8muivnSAqL1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgc2V0Q29weU5hbWUobmFtZTogc3RyaW5nKTogdm9pZCB7XHJcbiAgICB0aGlzLmNvcHlOYW1lID0gbmFtZTtcclxuICAgIGNvbnN0IG1lbnVDb3B5ID0gdGhpcy5mb3JtTWVudT8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWZtZW51LWNvcHknKTtcclxuICAgIGlmIChtZW51Q29weSkge1xyXG4gICAgICBtZW51Q29weS50aXRsZSA9IG5hbWU7XHJcbiAgICAgIG1lbnVDb3B5LnJlcGxhY2VDaGlsZHJlbihuYW1lKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YiG5Z2X6YeN5riy5p+TIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgLyoqIOaVtOS7vemHjeeUu++8muWFpeWPoyArIOaXtumXtOe6vyArIG1ldGHjgILlrr/kuLsgc2hvdyDmtYHnqIvosIPnlKggKi9cclxuICByZW5kZXIoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5yb290O1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICB0aGlzLmRpcnR5ID0gZmFsc2U7XHJcbiAgICB0aGlzLnJlbmRlckVudHJpZXMoKTtcclxuICAgIHRoaXMucmVuZGVyVGltZWxpbmUoKTtcclxuICAgIHRoaXMucmVuZGVyTWV0YSgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWPqumHjeeUu+WFpeWPo+WIl++8iOazqOWGjOihqCAvIOaYvumakCAvIOmhuuW6jyAvIOW+veeroOeKtuaAgeWPmOWMlu+8iSAqL1xyXG4gIHJlbmRlckVudHJpZXMoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5yb290O1xyXG4gICAgY29uc3QgbGlzdCA9IHJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbnRyaWVzJyk7XHJcbiAgICBpZiAoIXJvb3QgfHwgIWxpc3QpIHJldHVybjtcclxuICAgIC8vIOS7peW9k+WJjeWPr+inhua7muWKqOS9jee9ruS4uuWHhu+8mua7muWKqOS6i+S7tuWPr+iDvei/mOayoeWbnuWGmSBsaXN0U2Nyb2xs77yM5LiN6IO95ou/IDAg5Y676aG25o6J55So5oi35L2N572uXHJcbiAgICBjb25zdCBwcmV2U2Nyb2xsID0gbGlzdC5zY3JvbGxUb3A7XHJcbiAgICBjb25zdCBhbGwgPSB0aGlzLmFwaS5lbnRyaWVzKCk7XHJcbiAgICBjb25zdCBxID0gdGhpcy5lbnRyeVF1ZXJ5LnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgY29uc3QgdmlzaWJsZSA9IHEgPyBhbGwuZmlsdGVyKChlKSA9PiBlLm5hbWUudG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhxKSkgOiBhbGw7XHJcblxyXG4gICAgaWYgKCF2aXNpYmxlLmxlbmd0aCkge1xyXG4gICAgICBsaXN0LnJlcGxhY2VDaGlsZHJlbigpO1xyXG4gICAgICBsaXN0LmlubmVySFRNTCA9IHRoaXMuZW1wdHlIdG1sKCk7XHJcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gMDtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIC8vIOaMiSBpZCBrZXllZCBkaWZm77ya5bey5pyJ55qE6KGM5Y6f5Zyw5pu05paw77yM57y655qE6KGl77yM5aSa5L2Z55qE5Yig77yM5LiN5YaN5pW05q61IGlubmVySFRNTFxyXG4gICAgICBjb25zdCBleGlzdGluZyA9IG5ldyBNYXA8c3RyaW5nLCBIVE1MRWxlbWVudD4oKTtcclxuICAgICAgZm9yIChjb25zdCByb3cgb2YgQXJyYXkuZnJvbShsaXN0LmNoaWxkcmVuKSkge1xyXG4gICAgICAgIGNvbnN0IGlkID0gKHJvdyBhcyBIVE1MRWxlbWVudCkuZGF0YXNldC5lbnRyeUlkIHx8ICcnO1xyXG4gICAgICAgIGlmIChpZCkgZXhpc3Rpbmcuc2V0KGlkLCByb3cgYXMgSFRNTEVsZW1lbnQpO1xyXG4gICAgICB9XHJcbiAgICAgIGNvbnN0IHVzZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcclxuICAgICAgY29uc3QgZnJhZyA9IGRvY3VtZW50LmNyZWF0ZURvY3VtZW50RnJhZ21lbnQoKTtcclxuICAgICAgZm9yIChjb25zdCBlIG9mIHZpc2libGUpIHtcclxuICAgICAgICBsZXQgcm93ID0gZXhpc3RpbmcuZ2V0KGUuaWQpO1xyXG4gICAgICAgIGlmIChyb3cpIHRoaXMudXBkYXRlUm93KHJvdywgZSk7XHJcbiAgICAgICAgZWxzZSB7XHJcbiAgICAgICAgICByb3cgPSB0aGlzLmJ1aWxkUm93KGUpO1xyXG4gICAgICAgICAgdGhpcy51cGRhdGVSb3cocm93LCBlKTtcclxuICAgICAgICB9XHJcbiAgICAgICAgdXNlZC5hZGQoZS5pZCk7XHJcbiAgICAgICAgZnJhZy5hcHBlbmRDaGlsZChyb3cpO1xyXG4gICAgICB9XHJcbiAgICAgIGZvciAoY29uc3QgW2lkLCByb3ddIG9mIGV4aXN0aW5nKSBpZiAoIXVzZWQuaGFzKGlkKSkgcm93LnJlbW92ZSgpO1xyXG4gICAgICBsaXN0LnJlcGxhY2VDaGlsZHJlbihmcmFnKTtcclxuICAgICAgbGlzdC5zY3JvbGxUb3AgPSBwcmV2U2Nyb2xsO1xyXG4gICAgICBmb3IgKGNvbnN0IHJvdyBvZiBBcnJheS5mcm9tKGxpc3QuY2hpbGRyZW4pKSB7XHJcbiAgICAgICAgY29uc3Qgcm93RWwgPSByb3cgYXMgSFRNTEVsZW1lbnQ7XHJcbiAgICAgICAgY29uc3Qgc2xvdCA9IHJvd0VsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1laWMgW2RhdGEtbHVjaWRlXScpO1xyXG4gICAgICAgIGNvbnN0IGVudHJ5ID0gdmlzaWJsZS5maW5kKCh4KSA9PiB4LmlkID09PSByb3dFbC5kYXRhc2V0LmVudHJ5SWQpO1xyXG4gICAgICAgIGlmIChlbnRyeSAmJiBzbG90KSBzZXRJY29uKHNsb3QsIHNsb3QuZGF0YXNldC5sdWNpZGUgfHwgZW50cnkuaWNvbiB8fCAnYm94Jyk7XHJcbiAgICAgIH1cclxuICAgIH1cclxuXHJcbiAgICBjb25zdCBjbnQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1jb3VudD1cImVudHJpZXNcIl0nKTtcclxuICAgIGlmIChjbnQpIGNudC50ZXh0Q29udGVudCA9IHBhZDIodmlzaWJsZS5sZW5ndGgpO1xyXG4gICAgdGhpcy5yZWZyZXNoU2Nyb2xsSGludChsaXN0KTtcclxuICB9XHJcblxyXG4gIC8qKiDlj6rph43nlLvml7bpl7Tnur/vvIjooYzkuLrmtYEgLyDmiZPlvIDorrDlvZUgLyDlkajljobnrZvpgInlj5jljJbvvIkgKi9cclxuICByZW5kZXJUaW1lbGluZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnJvb3Q7XHJcbiAgICBjb25zdCBsaXN0ID0gcm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRsLWxpc3QnKTtcclxuICAgIGlmICghcm9vdCB8fCAhbGlzdCkgcmV0dXJuO1xyXG4gICAgY29uc3QgcmF3OiBQYW5lbFRpbWVsaW5lSXRlbVtdID0gdGhpcy5hcGkudGltZWxpbmU/LigpID8/ICh0aGlzLmFwaS5yZWNlbnQ/LigpID8/IFtdKS5tYXAoKHIpID0+ICh7XHJcbiAgICAgIHRpbWU6IHIudGltZSxcclxuICAgICAgbmFtZTogci5lbnRyeS5uYW1lLFxyXG4gICAgICB0aXRsZTogJ+aJk+W8gCcsXHJcbiAgICAgIHN1Yjogci5lbnRyeS5kZXNjIHx8ICfmnIDov5HliqjkvZwnLFxyXG4gICAgICBjb2xvcjogci5lbnRyeS5jb2xvcixcclxuICAgIH0pKTtcclxuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5zZWxlY3RlZERheVxyXG4gICAgICA/IHJhdy5maWx0ZXIoKGl0KSA9PiBpdC5hdCAhPT0gdW5kZWZpbmVkICYmIGRheUtleU9mKGl0LmF0KSA9PT0gdGhpcy5zZWxlY3RlZERheSlcclxuICAgICAgOiByYXc7XHJcblxyXG4gICAgY29uc3QgY250ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtdGwtY250XScpO1xyXG4gICAgaWYgKGNudCkge1xyXG4gICAgICBpZiAodGhpcy5zZWxlY3RlZERheSkge1xyXG4gICAgICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShgJHt0aGlzLnNlbGVjdGVkRGF5fVQwMDowMDowMGApO1xyXG4gICAgICAgIGNudC50ZXh0Q29udGVudCA9IGAke3BhZDIoZC5nZXRNb250aCgpICsgMSl9LiR7cGFkMihkLmdldERhdGUoKSl9IMK3ICR7aXRlbXMubGVuZ3RofSDku7ZgO1xyXG4gICAgICB9IGVsc2Uge1xyXG4gICAgICAgIGNvbnN0IHRvZGF5Q291bnQgPSByYXcuZmlsdGVyKCh4KSA9PiAheC5kYXkgfHwgeC5kYXkgPT09ICfku4rlpKknKS5sZW5ndGg7XHJcbiAgICAgICAgY250LnRleHRDb250ZW50ID0gYOS7iuWkqSAke3RvZGF5Q291bnR9IOS7tmA7XHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIGNvbnN0IGxldmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtdGwtbGV2ZWxdJyk7XHJcbiAgICBpZiAobGV2ZWwpIGxldmVsLnRleHRDb250ZW50ID0gdGhpcy5hcGkudGltZWxpbmVMZXZlbD8uKCkgfHwgJ0wxIMK3IOaJk+W8gOiusOW9lSc7XHJcblxyXG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHtcclxuICAgICAgbGlzdC5yZXBsYWNlQ2hpbGRyZW4oKTtcclxuICAgICAgbGlzdC5pbm5lckhUTUwgPSB0aGlzLnNlbGVjdGVkRGF5XHJcbiAgICAgICAgPyAnPGRpdiBjbGFzcz1cImJ6aG0tdGwtZW1wdHlcIj7ov5nkuIDlpKnmsqHmnInorrDlvZU8L2Rpdj4nXHJcbiAgICAgICAgOiAnPGRpdiBjbGFzcz1cImJ6aG0tdGwtZW1wdHlcIj7ov5jmsqHmnInliqjkvZw8L2Rpdj4nO1xyXG4gICAgICBsaXN0LnNjcm9sbFRvcCA9IDA7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBjb25zdCBodG1sOiBzdHJpbmdbXSA9IFtdO1xyXG4gICAgICBsZXQgbGFzdERheSA9ICcnO1xyXG4gICAgICBmb3IgKGNvbnN0IGl0IG9mIGl0ZW1zKSB7XHJcbiAgICAgICAgaWYgKGl0LmRheSAmJiBpdC5kYXkgIT09IGxhc3REYXkpIHtcclxuICAgICAgICAgIGxhc3REYXkgPSBpdC5kYXk7XHJcbiAgICAgICAgICAvKiDpobbpg6jlt7Lnu4/lhpnkuobjgIzku4rlpKkgTiDku7bjgI3vvIzku4rlpKnkuI3lho3ph43lpI3ml6XlpLTvvJvlj6rmnInmmKjlpKnlj4rmm7Tml6nmiY3miZPliIbpmpQgKi9cclxuICAgICAgICAgIGlmIChpdC5kYXkgIT09ICfku4rlpKknKSB7XHJcbiAgICAgICAgICAgIGNvbnN0IG4gPSBpdGVtcy5maWx0ZXIoKHgpID0+IHguZGF5ID09PSBpdC5kYXkpLmxlbmd0aDtcclxuICAgICAgICAgICAgaHRtbC5wdXNoKGA8ZGl2IGNsYXNzPVwiYnpobS10bC1kYXlcIj48c3Bhbj4ke2VzY2FwZUh0bWwoaXQuZGF5KX08L3NwYW4+PHNwYW4gY2xhc3M9XCJiemhtLW1vbm9cIj4ke259IOS7tjwvc3Bhbj48L2Rpdj5gKTtcclxuICAgICAgICAgIH1cclxuICAgICAgICB9XHJcbiAgICAgICAgaHRtbC5wdXNoKHRoaXMudGltZWxpbmVJdGVtSHRtbChpdCkpO1xyXG4gICAgICB9XHJcbiAgICAgIGxpc3QucmVwbGFjZUNoaWxkcmVuKCk7XHJcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gaHRtbC5qb2luKCcnKTtcclxuICAgICAgbGlzdC5zY3JvbGxUb3AgPSB0aGlzLnRsU2Nyb2xsO1xyXG4gICAgfVxyXG4gICAgdGhpcy5yZWZyZXNoU2Nyb2xsSGludChyb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1zY3JvbGwnKSk7XHJcbiAgfVxyXG5cclxuICAvKiog5Y+q6YeN55S7IG1ldGEg6KGM5LiO5Lik5aSEIGxpdmUgZG9077yI5Yqo6Z2Z6K6h5pWwIC8g6K+75Y+W54q25oCB5Y+Y5YyW77yJICovXHJcbiAgcmVuZGVyTWV0YSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnJvb3Q7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IGhvdCA9IHRoaXMuYXBpLnRpbWVsaW5lSG90Py4oKSA/PyB0aGlzLmFwaS5lbnRyaWVzKCkuZmlsdGVyKChlKSA9PiB0aGlzLmFwaS5ob3Q/LihlKSA9PT0gdHJ1ZSkubGVuZ3RoO1xyXG4gICAgY29uc3QgZXJyID0gdGhpcy5hcGkudGltZWxpbmVFcnJvcj8uKCkgPT09IHRydWU7XHJcbiAgICBjb25zdCBzdGF0ZSA9IGVyciA/ICdlcnInIDogaG90ID4gMCA/ICdvbicgOiAnb2ZmJztcclxuXHJcbiAgICBjb25zdCBtZXRhVGV4dCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLW1ldGEtdF0nKTtcclxuICAgIGlmIChtZXRhVGV4dCkgbWV0YVRleHQudGV4dENvbnRlbnQgPSBlcnIgPyAn5Yqo5L2c6K6w5b2V6K+75Y+W5aSx6LSlJyA6IGhvdCA+IDAgPyBgJHtob3R9IOS4quWFpeWPo+S7iuWkqeacieWKqOmdmWAgOiAn5LuK5aSp6L+Y5rKh5pyJ5Yqo6Z2ZJztcclxuICAgIHRoaXMuc2V0TGl2ZURvdChyb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1tZXRhLWRvdF0nKSwgc3RhdGUpO1xyXG5cclxuICAgIGNvbnN0IGxpdmVUZXh0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtdGwtbGl2ZV0nKTtcclxuICAgIGlmIChsaXZlVGV4dCkgbGl2ZVRleHQudGV4dENvbnRlbnQgPSBlcnIgPyAn6K+75Y+W5aSx6LSlJyA6IGhvdCA+IDAgPyBgJHtob3R9IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Yqo6Z2ZJztcclxuICAgIHRoaXMuc2V0TGl2ZURvdChyb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS10bC1kb3RdJyksIHN0YXRlKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2V0TGl2ZURvdChlbDogSFRNTEVsZW1lbnQgfCBudWxsLCBzdGF0ZTogJ29uJyB8ICdvZmYnIHwgJ2VycicpOiB2b2lkIHtcclxuICAgIGlmICghZWwpIHJldHVybjtcclxuICAgIGVsLmNsYXNzTmFtZSA9IGBiemhtLWxpdmUgYnpobS1saXZlLS0ke3N0YXRlfWA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRpbWVsaW5lSXRlbUh0bWwoaXQ6IFBhbmVsVGltZWxpbmVJdGVtKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGNvbG9yID0gaXQuY29sb3IgfHwgJ3ZhcigtLWFjY2VudCknO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS10bC1pdGVtXCIgc3R5bGU9XCItLWM6JHtlc2NhcGVBdHRyKGNvbG9yKX1cIj5gXHJcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS10bC10aW1lXCI+JHtlc2NhcGVIdG1sKGl0LnRpbWUpfTwvc3Bhbj5gXHJcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnpobS10bC1ub2RlXCI+PGk+PC9pPjwvc3Bhbj4nXHJcbiAgICAgICsgJzxkaXYgY2xhc3M9XCJiemhtLXRsLW1haW5cIj4nXHJcbiAgICAgICsgYDxkaXYgY2xhc3M9XCJiemhtLXRsLXRpdGxlXCI+PHNwYW4gY2xhc3M9XCJiemhtLXRsLWVuXCI+JHtlc2NhcGVIdG1sKGl0Lm5hbWUpfTwvc3Bhbj4gJHtlc2NhcGVIdG1sKGl0LnRpdGxlKX08L2Rpdj5gXHJcbiAgICAgICsgKGl0LnN1YiA/IGA8ZGl2IGNsYXNzPVwiYnpobS10bC1zdWJcIj4ke2VzY2FwZUh0bWwoaXQuc3ViKX08L2Rpdj5gIDogJycpXHJcbiAgICAgICsgJzwvZGl2PjwvZGl2Pic7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFpeWPo+ihjCAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgYnVpbGRSb3coZTogQnpIb21lRW50cnkpOiBIVE1MRWxlbWVudCB7XHJcbiAgICBjb25zdCByb3cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIHJvdy5jbGFzc05hbWUgPSAnYnpobS1lcm93JztcclxuICAgIHJvdy5yb2xlID0gJ2J1dHRvbic7XHJcbiAgICByb3cudGFiSW5kZXggPSAwO1xyXG4gICAgcm93LmRhdGFzZXQuZW50cnlJZCA9IGUuaWQ7XHJcbiAgICByb3cuaW5uZXJIVE1MID1cclxuICAgICAgJzxzcGFuIGNsYXNzPVwiYnpobS1kb3RcIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+J1xyXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6aG0tZWljXCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPidcclxuICAgICAgKyAnPHNwYW4gY2xhc3M9XCJiemhtLWVubVwiPjwvc3Bhbj4nXHJcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnpobS1lY3RcIj48L3NwYW4+JztcclxuICAgIHJldHVybiByb3c7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHVwZGF0ZVJvdyhyb3c6IEhUTUxFbGVtZW50LCBlOiBCekhvbWVFbnRyeSk6IHZvaWQge1xyXG4gICAgY29uc3QgZGltID0gdGhpcy5hcGkuZGltPy4oZSkgPT09IHRydWU7XHJcbiAgICBjb25zdCBiYWRnZSA9IHRoaXMuYXBpLmJhZGdlPy4oZSkgfHwgJyc7XHJcbiAgICBjb25zdCBraW5kID0gdGhpcy5hcGkuYmFkZ2VLaW5kPy4oZSk7XHJcbiAgICBjb25zdCBhY3Rpb24gPSB0aGlzLmFwaS5iYWRnZUFjdGlvbj8uKGUpO1xyXG4gICAgY29uc3QgaG90ID0gdGhpcy5hcGkuaG90Py4oZSkgPT09IHRydWU7XHJcbiAgICBjb25zdCBjb2xvciA9IGUuY29sb3IgfHwgJ3ZhcigtLWFjY2VudCknO1xyXG5cclxuICAgIHJvdy5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLWVyb3ctLWRpbScsIGRpbSk7XHJcbiAgICByb3cudGl0bGUgPSBlLmRlc2MgfHwgZS5uYW1lO1xyXG5cclxuICAgIGNvbnN0IGRvdCA9IHJvdy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZG90Jyk7XHJcbiAgICBkb3Q/LmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0tZG90LS1vbicsIGhvdCk7XHJcblxyXG4gICAgY29uc3QgZWljID0gcm93LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1laWMnKTtcclxuICAgIGlmIChlaWMpIHtcclxuICAgICAgZWljLnN0eWxlLmNvbG9yID0gY29sb3I7XHJcbiAgICAgIGVpYy5pbm5lckhUTUwgPSB0aGlzLmVudHJ5SWNvbihlKTtcclxuICAgIH1cclxuICAgIHJvdy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW5tJyk/LnJlcGxhY2VDaGlsZHJlbihlLm5hbWUpO1xyXG5cclxuICAgIGNvbnN0IGVjdCA9IHJvdy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZWN0Jyk7XHJcbiAgICBpZiAoZWN0KSB7XHJcbiAgICAgIGVjdC5jbGFzc05hbWUgPSAnYnpobS1lY3QnXHJcbiAgICAgICAgKyAoa2luZCA9PT0gJ3dhcm4nID8gJyBiemhtLWVjdC0td2FybicgOiAnJylcclxuICAgICAgICArIChraW5kID09PSAnb2ZmJyA/ICcgYnpobS1lY3QtLW9mZicgOiAnJyk7XHJcbiAgICAgIGNvbnN0IGJhZGdlSHRtbCA9IGJhZGdlID8gYDxzcGFuIGNsYXNzPVwiYnpobS1lY3QtYmFkZ2VcIj4ke2VzY2FwZUh0bWwoYmFkZ2UpfTwvc3Bhbj5gIDogJyc7XHJcbiAgICAgIGNvbnN0IGFjdEh0bWwgPSBhY3Rpb24gPyBgPHNwYW4gY2xhc3M9XCJiemhtLWVjdC1hY3RcIj4ke2VzY2FwZUh0bWwoYWN0aW9uKX08L3NwYW4+YCA6ICcnO1xyXG4gICAgICBlY3QuaW5uZXJIVE1MID0gYmFkZ2VIdG1sICsgYWN0SHRtbDtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW50cnlJY29uKGU6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcclxuICAgIGNvbnN0IG5hbWUgPSBFTlRSWV9JQ09OW2UuaWRdIHx8IChlLmljb24gJiYgSUNPTlNbZS5pY29uXSA/IGUuaWNvbiA6ICcnKTtcclxuICAgIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCAxNyk7XHJcbiAgICByZXR1cm4gYDxzcGFuIGRhdGEtbHVjaWRlPVwiJHtlc2NhcGVBdHRyKGUuaWNvbiB8fCAnYm94Jyl9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVtcHR5SHRtbCgpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1lbXB0eVwiPlxyXG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktaWNcIj4ke2JyYW5kKDIwKX08L3NwYW4+XHJcbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS10XCI+6L+Y5rKh5pyJ5YWl5Y+jPC9zcGFuPlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g6aqo5p625LiO5LqL5Lu257uR5a6aIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBmcmFtZUh0bWwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IHBjdCA9IE1hdGgucm91bmQodGhpcy5zcGxpdCAqIDEwMCk7XHJcbiAgICByZXR1cm4gYFxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wYW5lbFwiPlxyXG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWdyaXBcIiByb2xlPVwiYnV0dG9uXCIgYXJpYS1sYWJlbD1cIuaLluWKqOWIh+aNouWBnOmdoOW9ouaAgVwiIHRpdGxlPVwi5ouW5Yqo77ya5rWu56qXIC8g5bem5qCP6aG1IC8g5Y+z5qCP6aG1IC8g5qCH562+6aG1IC8g5bqV5qCPIC8g54G15Yqo5bKbXCI+XHJcbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZ3JpcC1iYXJcIj48L3NwYW4+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0taGVhZFwiPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0td2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLov5HkuIPlpKlcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cclxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1oZWFkLWRpdlwiPjwvc3Bhbj5cclxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1kYXRlXCI+JHt0aGlzLmRhdGVUZXh0KCl9PC9zcGFuPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0taGVhZC1hY3RzXCI+XHJcbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2IgYnpobS1pY2ItLWZvcm1cIiBkYXRhLWZvcm0tbWVudSBhcmlhLWhhc3BvcHVwPVwibGlzdGJveFwiIGFyaWEtZXhwYW5kZWQ9XCJmYWxzZVwiIGFyaWEtbGFiZWw9XCLliIfmjaLlvaLmgIFcIiB0aXRsZT1cIuWIh+aNouW9ouaAgVwiPjxzcGFuIGRhdGEtZm9ybS1nbHlwaD4ke2ljb24oSUNPTlNbdGhpcy5ob3N0S2luZF0gPyB0aGlzLmhvc3RLaW5kIDogJ2xheW91dCcsIDE0KX08L3NwYW4+PC9idXR0b24+XHJcbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2IgYnpobS1pY2ItLWNvcHlcIiBkYXRhLWhvbWUtY29weSBhcmlhLWxhYmVsPVwi5aSN5Yi26Z2i5p2/XCIgdGl0bGU9XCLlpI3liLbpnaLmnb9cIj4ke2ljb24oJ2NvcHknLCAxNCl9PC9idXR0b24+XHJcbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2JcIiBkYXRhLXNldHRpbmdzLW9wZW4gYXJpYS1oYXNwb3B1cD1cImRpYWxvZ1wiIGFyaWEtbGFiZWw9XCLorr7nva5cIiB0aXRsZT1cIuiuvue9rlwiPiR7aWNvbignZ2VhcicsIDE0KX08L2J1dHRvbj5cclxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWljYlwiIGRhdGEtaG9tZS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCIgdGl0bGU9XCLlhbPpl61cIj4ke2ljb24oJ3gnLCAxNCl9PC9idXR0b24+XHJcbiAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wLWJvZHlcIiBzdHlsZT1cIi0tYnpobS1wLWxlZnQ6JHsodGhpcy5zcGxpdCAqIDEwMCkudG9GaXhlZCgyKX0lXCI+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1lbnRyaWVzLWNvbCBiemhtLXAtZW50cmllc1wiPlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1jb2wtaGVhZFwiPlxyXG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7lhaXlj6M8L3NwYW4+XHJcbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWNudFwiIGRhdGEtY291bnQ9XCJlbnRyaWVzXCI+MDA8L3NwYW4+XHJcbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tY29sLWFjdHNcIj5cclxuICAgICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2IgYnpobS1pY2Itc21cIiBkYXRhLXNlYXJjaC10b2dnbGUgYXJpYS1sYWJlbD1cIui/h+a7pOWFpeWPo1wiIHRpdGxlPVwi6L+H5ruk5YWl5Y+jXCI+JHtpY29uKCdzZWFyY2gnLCAxMyl9PC9idXR0b24+XHJcbiAgICAgICAgICAgICAgICA8aW5wdXQgdHlwZT1cInRleHRcIiBjbGFzcz1cImJ6aG0tc2VhcmNoXCIgZGF0YS1zZWFyY2gtaW5wdXQgcGxhY2Vob2xkZXI9XCLov4fmu6TlhaXlj6NcIiBhcmlhLWxhYmVsPVwi5oyJ5ZCN56ew6L+H5ruk5YWl5Y+jXCIgaGlkZGVuPlxyXG4gICAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWljYiBiemhtLWljYi1zbVwiIGRhdGEtYWRkIGFyaWEtaGFzcG9wdXA9XCJkaWFsb2dcIiBhcmlhLWxhYmVsPVwi5re75Yqg5YWl5Y+jXCIgdGl0bGU9XCLmt7vliqDlhaXlj6NcIj4ke2ljb24oJ3BsdXMnLCAxMyl9PC9idXR0b24+XHJcbiAgICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1lbnRyaWVzIGJ6aG0tbm9zY3JvbGxcIiBhcmlhLWxhYmVsPVwi5YWl5Y+jXCI+PC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1ldGFcIj5cclxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tbGl2ZSBiemhtLWxpdmUtLW9mZlwiIGRhdGEtbWV0YS1kb3QgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1tZXRhLXRcIiBkYXRhLW1ldGEtdD7ku4rlpKnov5jmsqHmnInliqjpnZk8L3NwYW4+XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wLXNwbGl0XCIgcm9sZT1cInNlcGFyYXRvclwiIGFyaWEtb3JpZW50YXRpb249XCJ2ZXJ0aWNhbFwiIGFyaWEtbGFiZWw9XCLliIbphY3lhaXlj6PkuI7ml7bpl7Tnur/nmoTlrr3luqZcIiBhcmlhLXZhbHVlbWluPVwiMjBcIiBhcmlhLXZhbHVlbWF4PVwiODBcIiBhcmlhLXZhbHVlbm93PVwiJHtwY3R9XCIgYXJpYS12YWx1ZXRleHQ9XCLlhaXlj6MgJHtwY3R9JSDCtyDml7bpl7Tnur8gJHsxMDAgLSBwY3R9JVwiIHRhYmluZGV4PVwiMFwiIHRpdGxlPVwi5ouW5Yqo5YiG6YWN5Lik5qCP5a695bqmIMK3IOWPjOWHu+WkjeS9jVwiPjxpPjwvaT48L2Rpdj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXAtdGxcIj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtY2FyZFwiPlxyXG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRsLWhlYWRcIj5cclxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7ml7bpl7Tnur88L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tdGwtY250XCIgZGF0YS10bC1jbnQ+5LuK5aSpIDAg5Lu2PC9zcGFuPlxyXG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXRsLWxpdmVcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGl2ZSBiemhtLWxpdmUtLW9mZlwiIGRhdGEtdGwtZG90IGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj48c3BhbiBkYXRhLXRsLWxpdmU+5rKh5pyJ5Yqo6Z2ZPC9zcGFuPjwvc3Bhbj5cclxuICAgICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS10bC1zY3JvbGwgYnpobS1ub3Njcm9sbFwiPjxkaXYgY2xhc3M9XCJiemhtLXRsLWxpc3RcIj48L2Rpdj48L2Rpdj5cclxuICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1uYXJyb3dcIj5cclxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1uei1zZWxcIiBkYXRhLWZvcm0tbWVudSBhcmlhLWhhc3BvcHVwPVwibGlzdGJveFwiIGFyaWEtZXhwYW5kZWQ9XCJmYWxzZVwiIHRpdGxlPVwi5YiH5o2i5b2i5oCBXCI+XHJcbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7lvaIg5oCBPC9zcGFuPjxiIGNsYXNzPVwiYnpobS1mbmFtZVwiPiR7ZXNjYXBlSHRtbCh0aGlzLmhvc3RMYWJlbCl9PC9iPiR7aWNvbignY2hldkRvd24nLCAxMSl9XHJcbiAgICAgICAgICA8L2J1dHRvbj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW56LWhpbnRcIj7mi5bkvY/pobbpg6jmqKrmnaDvvIzlj6/lgZzpnaDliLDku7vmhI/okL3ngrk8L2Rpdj5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIC8qKiDov5EgNyDlpKnlgJLmjpLvvJrku4rlpKnlnKjmnIDlt6bvvIzlvoDlj7Potorml6nvvIhieiDpppbpobXlkIzmrL7vvJvku4rlpKnnlKjloqjlnZfmoIforrDvvIkgKi9cclxuICBwcml2YXRlIHdlZWtIdG1sKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xyXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA3OyBpICs9IDEpIHtcclxuICAgICAgY29uc3QgZCA9IG5ldyBEYXRlKG5vdy5nZXRGdWxsWWVhcigpLCBub3cuZ2V0TW9udGgoKSwgbm93LmdldERhdGUoKSAtIGkpO1xyXG4gICAgICBjb25zdCB3ZCA9IFdFRUtEQVlTWyhkLmdldERheSgpICsgNikgJSA3XTtcclxuICAgICAgY29uc3Qga2V5ID0gYCR7ZC5nZXRGdWxsWWVhcigpfS0ke3BhZDIoZC5nZXRNb250aCgpICsgMSl9LSR7cGFkMihkLmdldERhdGUoKSl9YDtcclxuICAgICAgY29uc3QgdG9kYXkgPSBpID09PSAwO1xyXG4gICAgICBvdXQucHVzaChcclxuICAgICAgICBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLXdrJHt0b2RheSA/ICcgYnpobS13ay0tc2VsJyA6ICcnfVwiYFxyXG4gICAgICAgICsgYCBkYXRhLWRheT1cIiR7a2V5fVwiIGFyaWEtcHJlc3NlZD1cIiR7dG9kYXl9XCIgYXJpYS1sYWJlbD1cIiR7dG9kYXkgPyAn5LuK5aSpJyA6IGDlkagke3dkfWB9XCI+YFxyXG4gICAgICAgICsgYDxzcGFuPiR7d2R9PC9zcGFuPjxiPiR7cGFkMihkLmdldERhdGUoKSl9PC9iPjwvYnV0dG9uPmAsXHJcbiAgICAgICk7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gb3V0LmpvaW4oJycpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBkYXRlVGV4dCgpOiBzdHJpbmcge1xyXG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcclxuICAgIGNvbnN0IHdkID0gV0VFS0RBWVNbKG5vdy5nZXREYXkoKSArIDYpICUgN107XHJcbiAgICByZXR1cm4gYCR7bm93LmdldEZ1bGxZZWFyKCl9LiR7cGFkMihub3cuZ2V0TW9udGgoKSArIDEpfS4ke3BhZDIobm93LmdldERhdGUoKSl9IGBcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWRpbVwiPuWRqCR7d2R9PC9zcGFuPmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGJpbmQocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGNvbnN0IGxpc3QgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbnRyaWVzJyk7XHJcbiAgICBsaXN0Py5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7XHJcbiAgICAgIGlmIChsaXN0LmNsaWVudEhlaWdodCA+IDApIHRoaXMubGlzdFNjcm9sbCA9IGxpc3Quc2Nyb2xsVG9wO1xyXG4gICAgICB0aGlzLnJlZnJlc2hTY3JvbGxIaW50KGxpc3QpO1xyXG4gICAgfSk7XHJcbiAgICBjb25zdCB0bCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRsLWxpc3QnKTtcclxuICAgIGNvbnN0IHRsU2Nyb2xsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tdGwtc2Nyb2xsJyk7XHJcbiAgICB0bD8uYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4ge1xyXG4gICAgICBpZiAodGwuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy50bFNjcm9sbCA9IHRsLnNjcm9sbFRvcDtcclxuICAgIH0pO1xyXG4gICAgdGxTY3JvbGw/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHRoaXMucmVmcmVzaFNjcm9sbEhpbnQodGxTY3JvbGwpKTtcclxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplKTtcclxuXHJcbiAgICBjb25zdCBzcGxpdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtc3BsaXQnKTtcclxuICAgIHNwbGl0Py5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB0aGlzLnN0YXJ0U3BsaXQoZSkpO1xyXG4gICAgc3BsaXQ/LmFkZEV2ZW50TGlzdGVuZXIoJ2RibGNsaWNrJywgKCkgPT4gdGhpcy5yZXNldFNwbGl0KCkpO1xyXG4gICAgc3BsaXQ/LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4gdGhpcy5vblNwbGl0S2V5KGUpKTtcclxuICAgIHRoaXMuYXBwbHlTcGxpdCgpO1xyXG5cclxuICAgIHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXdrJykuZm9yRWFjaCgoZWwpID0+IHtcclxuICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNlbGVjdERheShlbCkpO1xyXG4gICAgfSk7XHJcblxyXG4gICAgdGhpcy5iaW5kU2VhcmNoKHJvb3QpO1xyXG5cclxuICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XHJcbiAgICAgIGNvbnN0IHJvdyA9IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCkuY2xvc2VzdDxIVE1MRWxlbWVudD4oJy5iemhtLWVyb3cnKTtcclxuICAgICAgaWYgKCFyb3cpIHJldHVybjtcclxuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcclxuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgICAgcm93LmNsaWNrKCk7XHJcbiAgICAgIH1cclxuICAgIH0pO1xyXG4gICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XHJcbiAgICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xyXG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLWhvbWUtY29weV0nKSkge1xyXG4gICAgICAgIHRoaXMuYXBpLmR1cGxpY2F0ZT8uKCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkge1xyXG4gICAgICAgIHRoaXMuYXBpLmNsb3NlPy4oKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1zZXR0aW5ncy1vcGVuXScpKSB7XHJcbiAgICAgICAgY29uc3QgcGFuZWwgPSB0aGlzLnBhbmVsRWwoKTtcclxuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLnNldHRpbmdzPy4ocGFuZWwpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLWFkZF0nKSkge1xyXG4gICAgICAgIGNvbnN0IHBhbmVsID0gdGhpcy5wYW5lbEVsKCk7XHJcbiAgICAgICAgaWYgKHBhbmVsKSB0aGlzLmFwaS5hZGQ/LihwYW5lbCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGNvbnN0IHRyaWdnZXIgPSB0YXJnZXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWZvcm0tbWVudV0nKTtcclxuICAgICAgaWYgKHRyaWdnZXIpIHtcclxuICAgICAgICB0aGlzLnRvZ2dsZUZvcm1NZW51KHRyaWdnZXIpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBjb25zdCByb3cgPSB0YXJnZXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWVudHJ5LWlkXScpO1xyXG4gICAgICBpZiAoIXJvdykgcmV0dXJuO1xyXG4gICAgICBjb25zdCBpZCA9IHJvdy5kYXRhc2V0LmVudHJ5SWQgfHwgJyc7XHJcbiAgICAgIGNvbnN0IGVudHJ5ID0gdGhpcy5hcGkuZW50cmllcygpLmZpbmQoKHgpID0+IHguaWQgPT09IGlkKTtcclxuICAgICAgaWYgKGVudHJ5KSB0aGlzLmFwaS5ydW4oZW50cnkpO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFpeWPo+acrOWcsOi/h+a7pCAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgYmluZFNlYXJjaChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgdG9nZ2xlID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtc2VhcmNoLXRvZ2dsZV0nKTtcclxuICAgIGNvbnN0IGlucHV0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCdbZGF0YS1zZWFyY2gtaW5wdXRdJyk7XHJcbiAgICBpZiAoIXRvZ2dsZSB8fCAhaW5wdXQpIHJldHVybjtcclxuXHJcbiAgICBjb25zdCBzaG93SW5wdXQgPSAoc2hvdzogYm9vbGVhbik6IHZvaWQgPT4ge1xyXG4gICAgICBpbnB1dC5oaWRkZW4gPSAhc2hvdztcclxuICAgICAgdG9nZ2xlLmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0taXMtb24nLCBzaG93KTtcclxuICAgICAgaWYgKHNob3cpIGlucHV0LmZvY3VzKCk7XHJcbiAgICB9O1xyXG5cclxuICAgIHRvZ2dsZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcclxuICAgICAgaWYgKGlucHV0LmhpZGRlbikge1xyXG4gICAgICAgIHNob3dJbnB1dCh0cnVlKTtcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICB0aGlzLmVudHJ5UXVlcnkgPSAnJztcclxuICAgICAgICBpbnB1dC52YWx1ZSA9ICcnO1xyXG4gICAgICAgIHNob3dJbnB1dChmYWxzZSk7XHJcbiAgICAgICAgdGhpcy5yZW5kZXJFbnRyaWVzKCk7XHJcbiAgICAgIH1cclxuICAgIH0pO1xyXG5cclxuICAgIGlucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xyXG4gICAgICB0aGlzLmVudHJ5UXVlcnkgPSBpbnB1dC52YWx1ZTtcclxuICAgICAgdGhpcy5yZW5kZXJFbnRyaWVzKCk7XHJcbiAgICB9KTtcclxuICAgIC8vIOWPquWcqOi+k+WFpeahhuWGheWkhOeQhuaMiemUru+8jOS4jeaKoiBPYnNpZGlhbiDlhajlsYDlv6vmjbfplK5cclxuICAgIGlucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xyXG4gICAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XHJcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgICAgdGhpcy5lbnRyeVF1ZXJ5ID0gJyc7XHJcbiAgICAgICAgaW5wdXQudmFsdWUgPSAnJztcclxuICAgICAgICB0aGlzLnJlbmRlckVudHJpZXMoKTtcclxuICAgICAgICBpbnB1dC5ibHVyKCk7XHJcbiAgICAgIH1cclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlkajljobnrZvpgIkgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHNlbGVjdERheShlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGNvbnN0IGtleSA9IGVsLmRhdGFzZXQuZGF5IHx8ICcnO1xyXG4gICAgY29uc3QgdG9kYXlLZXkgPSBkYXlLZXlPZihEYXRlLm5vdygpKTtcclxuICAgIC8vIOeCueS7iuWkqSA9IOWkjeS9jeWIsOS4jei/h+a7pO+8m+eCuemdnuS7iuWkqeWGjeWIhy/lj5bmtojpgInkuK1cclxuICAgIHRoaXMuc2VsZWN0ZWREYXkgPSBrZXkgPT09IHRvZGF5S2V5ID8gbnVsbCA6IHRoaXMuc2VsZWN0ZWREYXkgPT09IGtleSA/IG51bGwgOiBrZXk7XHJcbiAgICB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS13aycpLmZvckVhY2goKHgpID0+IHtcclxuICAgICAgY29uc3Qgb24gPSB0aGlzLnNlbGVjdGVkRGF5XHJcbiAgICAgICAgPyB4LmRhdGFzZXQuZGF5ID09PSB0aGlzLnNlbGVjdGVkRGF5XHJcbiAgICAgICAgOiB4LmRhdGFzZXQuZGF5ID09PSB0b2RheUtleTtcclxuICAgICAgeC5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLXdrLS1zZWwnLCBvbik7XHJcbiAgICAgIHguc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBTdHJpbmcob24pKTtcclxuICAgIH0pO1xyXG4gICAgdGhpcy5yZW5kZXJUaW1lbGluZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDliIblibLnur8gLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIGFwcGx5U3BsaXQoKTogdm9pZCB7XHJcbiAgICBjb25zdCBib2R5ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1ib2R5Jyk7XHJcbiAgICBjb25zdCBzcGxpdCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtc3BsaXQnKTtcclxuICAgIGlmICghYm9keSkgcmV0dXJuO1xyXG4gICAgYm9keS5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1iemhtLXAtbGVmdCcsIGAkeyh0aGlzLnNwbGl0ICogMTAwKS50b0ZpeGVkKDIpfSVgKTtcclxuICAgIGlmIChzcGxpdCkge1xyXG4gICAgICBjb25zdCBwY3QgPSBNYXRoLnJvdW5kKHRoaXMuc3BsaXQgKiAxMDApO1xyXG4gICAgICBzcGxpdC5zZXRBdHRyaWJ1dGUoJ2FyaWEtdmFsdWVub3cnLCBTdHJpbmcocGN0KSk7XHJcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZXRleHQnLCBg5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVgKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgc3RhcnRTcGxpdChlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3QgYm9keSA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXAtYm9keScpO1xyXG4gICAgY29uc3Qgc3BsaXQgPSBlLmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQ7XHJcbiAgICBpZiAoIWJvZHkpIHJldHVybjtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIC8vIOaLluWKqOW8gOWni+e8k+WtmOW4g+WxgOWAvO+8mm1vdmUg5bin6YeM5Y+q566X5q+U5L6L77yM5LiN5YaN6K+7IGNvbXB1dGVkIHN0eWxlIC8gY2xpZW50V2lkdGhcclxuICAgIGNvbnN0IHN0eWxlcyA9IGdldENvbXB1dGVkU3R5bGUoYm9keSk7XHJcbiAgICBjb25zdCBwYWRMID0gcGFyc2VGbG9hdChzdHlsZXMucGFkZGluZ0xlZnQpIHx8IDA7XHJcbiAgICBjb25zdCBwYWRSID0gcGFyc2VGbG9hdChzdHlsZXMucGFkZGluZ1JpZ2h0KSB8fCAwO1xyXG4gICAgY29uc3QgcmVjdCA9IGJvZHkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICBjb25zdCBjb250ZW50ID0gYm9keS5jbGllbnRXaWR0aCAtIHBhZEwgLSBwYWRSO1xyXG4gICAgdGhpcy5zcGxpdEJvZHkgPSBib2R5O1xyXG4gICAgdGhpcy5zcGxpdENhY2hlID0geyBwYWRMLCBwYWRSLCBjb250ZW50LCBsZWZ0OiByZWN0LmxlZnQsIHJhZjogMCwgeDogZS5jbGllbnRYIH07XHJcbiAgICBzcGxpdC5jbGFzc0xpc3QuYWRkKCdiemhtLXAtc3BsaXQtLWRyYWcnKTtcclxuICAgIGJvZHkuY2xhc3NMaXN0LmFkZCgnYnpobS1wLWJvZHktLXNwbGl0dGluZycpO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uU3BsaXRNb3ZlKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25TcGxpdFVwKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB0aGlzLm9uU3BsaXRVcCk7XHJcbiAgICB0aGlzLnF1ZXVlU3BsaXRGcmFtZShlKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcXVldWVTcGxpdEZyYW1lKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLnNwbGl0Q2FjaGUpIHJldHVybjtcclxuICAgIHRoaXMuc3BsaXRDYWNoZS54ID0gZS5jbGllbnRYO1xyXG4gICAgaWYgKHRoaXMuc3BsaXRDYWNoZS5yYWYpIHJldHVybjtcclxuICAgIHRoaXMuc3BsaXRDYWNoZS5yYWYgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gdGhpcy5hcHBseVNwbGl0RHJhZygpKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXBwbHlTcGxpdERyYWcoKTogdm9pZCB7XHJcbiAgICBjb25zdCBjYWNoZSA9IHRoaXMuc3BsaXRDYWNoZTtcclxuICAgIGlmICghY2FjaGUpIHJldHVybjtcclxuICAgIGNhY2hlLnJhZiA9IDA7XHJcbiAgICBjb25zdCBib2R5ID0gdGhpcy5zcGxpdEJvZHk7XHJcbiAgICBpZiAoIWJvZHkgfHwgY2FjaGUuY29udGVudCA8PSAwKSByZXR1cm47XHJcbiAgICBjb25zdCB4ID0gY2FjaGUueCAtIGNhY2hlLmxlZnQgLSBjYWNoZS5wYWRMO1xyXG4gICAgY29uc3QgbWluID0gMjAwIC8gY2FjaGUuY29udGVudDtcclxuICAgIGNvbnN0IG1heCA9IChjYWNoZS5jb250ZW50IC0gMjQwIC0gMTQpIC8gY2FjaGUuY29udGVudDtcclxuICAgIGNvbnN0IG5leHQgPSBNYXRoLm1pbihNYXRoLm1heCh4IC8gY2FjaGUuY29udGVudCwgTWF0aC5tYXgobWluLCAwLjIpKSwgTWF0aC5taW4obWF4LCAwLjgpKTtcclxuICAgIHRoaXMuc3BsaXQgPSBuZXh0O1xyXG4gICAgdGhpcy5hcHBseVNwbGl0KCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVuZFNwbGl0RHJhZygpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcclxuICAgIGNvbnN0IHNwbGl0ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xyXG4gICAgaWYgKHRoaXMuc3BsaXRDYWNoZT8ucmFmKSBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLnNwbGl0Q2FjaGUucmFmKTtcclxuICAgIHRoaXMuc3BsaXRDYWNoZSA9IG51bGw7XHJcbiAgICBpZiAoYm9keSkgYm9keS5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XHJcbiAgICBzcGxpdD8uY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wLXNwbGl0LS1kcmFnJyk7XHJcbiAgICB0aGlzLnNwbGl0Qm9keSA9IG51bGw7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25TcGxpdE1vdmUpO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdGhpcy5vblNwbGl0VXApO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25TcGxpdFVwKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgb25TcGxpdEtleShlOiBLZXlib2FyZEV2ZW50KTogdm9pZCB7XHJcbiAgICBpZiAoZS5rZXkgIT09ICdBcnJvd0xlZnQnICYmIGUua2V5ICE9PSAnQXJyb3dSaWdodCcpIHJldHVybjtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICBjb25zdCBzdGVwID0gZS5rZXkgPT09ICdBcnJvd0xlZnQnID8gLTAuMDIgOiAwLjAyO1xyXG4gICAgdGhpcy5zcGxpdCA9IE1hdGgubWluKDAuOCwgTWF0aC5tYXgoMC4yLCB0aGlzLnNwbGl0ICsgc3RlcCkpO1xyXG4gICAgdGhpcy5hcHBseVNwbGl0KCk7XHJcbiAgICB0cnkge1xyXG4gICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShTUExJVF9LRVksIFN0cmluZyh0aGlzLnNwbGl0KSk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgLyog5LiN5oyB5LmF5Lmf5LiN5b2x5ZON5b2T5YmN5Lya6K+dICovXHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOa7muWKqOaal+ekuiAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgcmVmcmVzaFNjcm9sbEhpbnQod3JhcDogSFRNTEVsZW1lbnQgfCBudWxsKTogdm9pZCB7XHJcbiAgICBpZiAoIXdyYXApIHJldHVybjtcclxuICAgIHdyYXAuY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS1zY3JvbGwtbW9yZScsIHdyYXAuc2Nyb2xsSGVpZ2h0ID4gd3JhcC5jbGllbnRIZWlnaHQgKyAyKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVmcmVzaFNjcm9sbEhpbnRzKCk6IHZvaWQge1xyXG4gICAgdGhpcy5yZWZyZXNoU2Nyb2xsSGludCh0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbnRyaWVzJykgPz8gbnVsbCk7XHJcbiAgICB0aGlzLnJlZnJlc2hTY3JvbGxIaW50KHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRsLXNjcm9sbCcpID8/IG51bGwpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlvaLmgIHoj5zljZUgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHRvZ2dsZUZvcm1NZW51KHRyaWdnZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5mb3JtTWVudSAmJiB0aGlzLmZvcm1NZW51VHJpZ2dlciA9PT0gdHJpZ2dlcikge1xyXG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5vcGVuRm9ybU1lbnUodHJpZ2dlcik7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIG9wZW5Gb3JtTWVudSh0cmlnZ2VyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XHJcbiAgICBjb25zdCBzaGFwZXMgPSBzaGFwZXNGb3JVaSgpO1xyXG4gICAgY29uc3QgbWVudSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbWVudS5jbGFzc05hbWUgPSAnYnpobS1mbWVudSc7XHJcbiAgICBtZW51LmlkID0gYGJ6aG0tZm1lbnUtJHtNYXRoLnJhbmRvbSgpLnRvU3RyaW5nKDM2KS5zbGljZSgyLCA3KX1gO1xyXG4gICAgbWVudS5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnbGlzdGJveCcpO1xyXG4gICAgbWVudS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YiH5o2i5b2i5oCBJyk7XHJcbiAgICBtZW51LmlubmVySFRNTCA9XHJcbiAgICAgICc8ZGl2IGNsYXNzPVwiYnpobS1mbWVudS1oXCI+PHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuWIh+aNouW9ouaAgTwvc3Bhbj4nXHJcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1mbWVudS1jb3B5XCIgdGl0bGU9XCIke2VzY2FwZUh0bWwodGhpcy5jb3B5TmFtZSl9XCI+JHtlc2NhcGVIdG1sKHRoaXMuY29weU5hbWUpfTwvc3Bhbj5gXHJcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1jbnRcIj4ke3NoYXBlcy5sZW5ndGh9PC9zcGFuPmBcclxuICAgICAgKyBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWZtZW51LXhcIiBkYXRhLW1lbnUtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiPiR7aWNvbigneCcsIDEyKX08L2J1dHRvbj48L2Rpdj5gXHJcbiAgICAgICsgJzxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWxpc3QgYnpobS1ub3Njcm9sbFwiPidcclxuICAgICAgKyBzaGFwZXMubWFwKChba2luZCwgbGFiZWxdKSA9PiB7XHJcbiAgICAgICAgY29uc3Qgb24gPSBraW5kID09PSB0aGlzLmhvc3RLaW5kO1xyXG4gICAgICAgIHJldHVybiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWZtaSR7b24gPyAnIG9uJyA6ICcnfVwiIHJvbGU9XCJvcHRpb25cImBcclxuICAgICAgICAgICsgYCBhcmlhLXNlbGVjdGVkPVwiJHtvbn1cIiBkYXRhLW1lbnUtZm9ybT1cIiR7a2luZH1cIj5gXHJcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWljXCI+JHtpY29uKGtpbmQsIDE0KX08L3NwYW4+YFxyXG4gICAgICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWZtaS1uXCI+JHtsYWJlbH08L3NwYW4+YFxyXG4gICAgICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWZtaS1jXCI+JHtpY29uKCdjaGVjaycsIDEyKX08L3NwYW4+PC9idXR0b24+YDtcclxuICAgICAgfSkuam9pbignJylcclxuICAgICAgKyAnPC9kaXY+JztcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobWVudSk7XHJcbiAgICB0aGlzLmZvcm1NZW51ID0gbWVudTtcclxuICAgIHRoaXMuZm9ybU1lbnVUcmlnZ2VyID0gdHJpZ2dlcjtcclxuICAgIHRyaWdnZXIuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ3RydWUnKTtcclxuXHJcbiAgICAvLyDoj5zljZXkuI3lvIDlsLHkuI3mjIIgZG9jdW1lbnQg55uR5ZCs77ya6YG/5YWN5aSa5Ymv5pys5pe25LiA5Lu954K55Ye76LeRIE4g5aWX6I+c5Y2V5Yik5patXHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25Eb2NDbGljayk7XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkRvY0tleSk7XHJcblxyXG4gICAgY29uc3QgciA9IHRyaWdnZXIuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICBjb25zdCB3ID0gbWVudS5vZmZzZXRXaWR0aDtcclxuICAgIGNvbnN0IGggPSBtZW51Lm9mZnNldEhlaWdodDtcclxuICAgIGNvbnN0IHZ3ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmNsaWVudFdpZHRoO1xyXG4gICAgY29uc3QgdmggPSBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xpZW50SGVpZ2h0O1xyXG4gICAgY29uc3QgbGVmdCA9IE1hdGgubWluKE1hdGgubWF4KDEwLCByLmxlZnQpLCB2dyAtIHcgLSAxMCk7XHJcbiAgICBsZXQgdG9wID0gci50b3AgLSBoIC0gODtcclxuICAgIGlmICh0b3AgPCAxMCkgdG9wID0gTWF0aC5taW4oci5ib3R0b20gKyA4LCB2aCAtIGggLSAxMCk7XHJcbiAgICBtZW51LnN0eWxlLmxlZnQgPSBgJHtsZWZ0fXB4YDtcclxuICAgIG1lbnUuc3R5bGUudG9wID0gYCR7TWF0aC5tYXgoMTAsIHRvcCl9cHhgO1xyXG5cclxuICAgIGNvbnN0IGN1ckJ0biA9IG1lbnUucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWZtaS5vbicpIHx8IG1lbnUucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWZtaScpO1xyXG4gICAgY3VyQnRuPy5mb2N1cygpO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIsIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcclxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLmNsb3NlRm9ybU1lbnVIYW5kbGVyLCB7IHBhc3NpdmU6IHRydWUgfSk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsb3NlRm9ybU1lbnVIYW5kbGVyID0gKCk6IHZvaWQgPT4gdGhpcy5jbG9zZUZvcm1NZW51KCk7XHJcblxyXG4gIHByaXZhdGUgY2xvc2VGb3JtTWVudSgpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5mb3JtTWVudSkgcmV0dXJuO1xyXG4gICAgdGhpcy5mb3JtTWVudS5yZW1vdmUoKTtcclxuICAgIHRoaXMuZm9ybU1lbnUgPSBudWxsO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLm9uRG9jQ2xpY2spO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMub25Eb2NLZXkpO1xyXG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIpO1xyXG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIpO1xyXG4gICAgaWYgKHRoaXMuZm9ybU1lbnVUcmlnZ2VyKSB7XHJcbiAgICAgIHRyeSB7XHJcbiAgICAgICAgdGhpcy5mb3JtTWVudVRyaWdnZXIuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ2ZhbHNlJyk7XHJcbiAgICAgIH0gY2F0Y2gge1xyXG4gICAgICAgIC8qIOinpuWPkeWZqOW3sumaj+mdouadv+mUgOavgSAqL1xyXG4gICAgICB9XHJcbiAgICAgIHRoaXMuZm9ybU1lbnVUcmlnZ2VyID0gbnVsbDtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgc3luY01lbnVDdXJyZW50KCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XHJcbiAgICB0aGlzLmZvcm1NZW51LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1tZW51LWZvcm1dJykuZm9yRWFjaCgoZWwpID0+IHtcclxuICAgICAgY29uc3Qgb24gPSBlbC5kYXRhc2V0Lm1lbnVGb3JtID09PSB0aGlzLmhvc3RLaW5kO1xyXG4gICAgICBlbC5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIG9uKTtcclxuICAgICAgZWwuc2V0QXR0cmlidXRlKCdhcmlhLXNlbGVjdGVkJywgU3RyaW5nKG9uKSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlRG9jQ2xpY2soZTogTW91c2VFdmVudCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XHJcbiAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcclxuICAgIGNvbnN0IG1lbnUgPSB0aGlzLmZvcm1NZW51O1xyXG4gICAgY29uc3QgaXRlbSA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtbWVudS1mb3JtXScpO1xyXG4gICAgaWYgKGl0ZW0pIHtcclxuICAgICAgY29uc3Qga2luZCA9IGl0ZW0uZGF0YXNldC5tZW51Rm9ybSB8fCAnJztcclxuICAgICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XHJcbiAgICAgIGlmIChraW5kICYmIGtpbmQgIT09IHRoaXMuaG9zdEtpbmQpIHRoaXMuYXBpLnBsYWNlPy4oa2luZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtbWVudS1jbG9zZV0nKSkge1xyXG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKG1lbnUuY29udGFpbnModGFyZ2V0KSB8fCB0YXJnZXQuY2xvc2VzdCgnW2RhdGEtZm9ybS1tZW51XScpKSByZXR1cm47XHJcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlRG9jS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5mb3JtTWVudSkgcmV0dXJuO1xyXG4gICAgY29uc3QgaXRlbXMgPSBBcnJheS5mcm9tKHRoaXMuZm9ybU1lbnUucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLWZtaScpKTtcclxuICAgIGlmICghaXRlbXMubGVuZ3RoKSByZXR1cm47XHJcbiAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIGNvbnN0IGF0ID0gYWN0aXZlID8gaXRlbXMuaW5kZXhPZihhY3RpdmUpIDogLTE7XHJcbiAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XHJcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgdGhpcy5jbG9zZUZvcm1NZW51KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicgfHwgZS5rZXkgPT09ICdBcnJvd1VwJykge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93RG93bicgPyAxIDogLTE7XHJcbiAgICAgIGNvbnN0IG5leHQgPSBhdCA8IDAgPyAoc3RlcCA+IDAgPyAwIDogaXRlbXMubGVuZ3RoIC0gMSkgOiAoYXQgKyBzdGVwICsgaXRlbXMubGVuZ3RoKSAlIGl0ZW1zLmxlbmd0aDtcclxuICAgICAgaXRlbXNbbmV4dF0/LmZvY3VzKCk7XHJcbiAgICB9XHJcbiAgfVxyXG59XHJcblxyXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHM6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgcmV0dXJuIFN0cmluZyhzKVxyXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcclxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcclxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7JylcclxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcclxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xyXG59XHJcblxyXG5mdW5jdGlvbiBlc2NhcGVBdHRyKHM6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGVzY2FwZUh0bWwocyk7XHJcbn1cclxuIiwgIi8qKlxyXG4gKiDlrr/kuLvnrqHnkIblmajvvJrmiorlkIzkuIDku73lhaXlj6PpnaLmnb/vvIguYnotaG9tZS1ob3N077yJ5YGc6Z2g5YiwIE9ic2lkaWFuIOWQhOWkhOOAglxyXG4gKlxyXG4gKiDlvaLmgIHvvJpcclxuICogIC0gZmxvYXQgICAgICDoh6rnlLHmta7nqpfvvIjlj6/mi5bliqjjgIHlj6/nvKnmlL7jgIHkvY3nva7orrDlv4bvvIlcclxuICogIC0gbGVmdC9yaWdodCDljp/nlJ/kvqfovrnmoI/pobXvvIhJdGVtVmlldyBsZWFm77yM5Y+v6KKr5Y6f55Sf5ouW5Ye65p2l77yJXHJcbiAqICAtIHRhYiAgICAgICAg5Y6f55Sf5qCH562+6aG177yISXRlbVZpZXcgbGVhZu+8iVxyXG4gKiAgLSBkb2NrICAgICAgIOW6lemDqOW3peWFt+adoe+8iG1hY09TIERvY2sg5byP77yJXHJcbiAqICAtIGlzbGFuZCAgICAg6aG26YOo54G15Yqo5bKbXHJcbiAqICAtIGVkZ2UtbGVmdCAvIGVkZ2UtcmlnaHQgIOS+p+agj+WFs+mXreaXtueahOi0tOi+ueiHquWKqOaYvumakFxyXG4gKiAgLSByaWJib24gICAgIOW3puS+p+Wbvuagh+WMulxyXG4gKiAgLSBzdGF0dXMgICAgIOeKtuaAgeagj1xyXG4gKiAgLSBoZWFkZXIgICAgIOagh+etvumhteWPs+S4iuinkuaTjeS9nOWbvuagh+WMulxyXG4gKlxyXG4gKiDmi5bliqjlhaXlj6PmmK/pnaLmnb/pobbpg6jmlbTmnaEgMTJweO+8iC5iemhtLWdyaXDvvInvvJrmi5bliqjml7bpgJDljLrpq5jkuq7vvIzmnb7miYvlsLHmkKzlrrbvvJtcclxuICog5pCs5a625Y+q56e75Yqo5ZCM5LiA5LiqIERPTSDoioLngrnvvIzkuI3ph43lu7rlhoXlrrnjgIJcclxuICovXHJcbmltcG9ydCB0eXBlIHsgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcclxuaW1wb3J0IHsgTm90aWNlLCBQbGF0Zm9ybSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcclxuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4uL21haW4nO1xyXG5pbXBvcnQgdHlwZSB7IENvcHlEYXRhIH0gZnJvbSAnLi4vbWFpbic7XHJcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuLi9yZWdpc3RyeSc7XHJcbmltcG9ydCB0eXBlIHsgUGFuZWwgfSBmcm9tICcuLi9wYW5lbCc7XHJcbmltcG9ydCB7IGJyYW5kSHRtbCwgZW50cnlHbHlwaEh0bWwsIGZvcm1JY29uSHRtbCB9IGZyb20gJy4uL3BhbmVsJztcclxuaW1wb3J0IHsgSG9tZVZpZXcgfSBmcm9tICcuL3ZpZXcnO1xyXG5cclxuLyoqXHJcbiAqIOagh+etvuWktOaLluaLveWuiOWNq++8muaooeWdl+e6p+WPquijheS4gOasoSB3aW5kb3cg5o2V6I6355uR5ZCs77yM5aSa5Lu95Ymv5pys5YWx55So5LiA5aWX77ybXHJcbiAqIOiupCBoZWFkZXIg55SoIFdlYWtNYXDvvIjplK7mmK/moIfnrb7lpLTlhYPntKDvvIzlsZ7kuLvmmK/lr7nlupQgSG9zdE1hbmFnZXLvvInvvIzlia/mnKzplIDmr4HljbPmkZjlvJXnlKjjgIJcclxuICovXHJcbmNvbnN0IHRhYkd1YXJkT3duZXJzID0gbmV3IFdlYWtNYXA8SFRNTEVsZW1lbnQsIEhvc3RNYW5hZ2VyPigpO1xyXG5sZXQgdGFiR3VhcmRJbnN0YWxsZWQgPSBmYWxzZTtcclxuXHJcbmZ1bmN0aW9uIGluc3RhbGxUYWJHdWFyZCgpOiB2b2lkIHtcclxuICBpZiAodGFiR3VhcmRJbnN0YWxsZWQpIHJldHVybjtcclxuICB0YWJHdWFyZEluc3RhbGxlZCA9IHRydWU7XHJcbiAgY29uc3QgaGVhZGVyT2YgPSAodGFyZ2V0OiBFdmVudFRhcmdldCB8IG51bGwpOiBIVE1MRWxlbWVudCB8IG51bGwgPT4ge1xyXG4gICAgY29uc3QgZWwgPSB0YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XHJcbiAgICBpZiAoIWVsIHx8IHR5cGVvZiBlbC5jbG9zZXN0ICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gbnVsbDtcclxuICAgIGNvbnN0IGhlYWRlciA9IGVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtdGFiLWhlYWRlcltkYXRhLWJ6LWhvbWUtdGFiPVwiMVwiXScpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIHJldHVybiBoZWFkZXIgJiYgdGFiR3VhcmRPd25lcnMuaGFzKGhlYWRlcikgPyBoZWFkZXIgOiBudWxsO1xyXG4gIH07XHJcbiAgY29uc3Qgb3duZXJPZiA9IChlbDogSFRNTEVsZW1lbnQpOiBIb3N0TWFuYWdlciB8IHVuZGVmaW5lZCA9PiB0YWJHdWFyZE93bmVycy5nZXQoZWwpO1xyXG4gIGNvbnN0IGlzQ2xvc2VCdXR0b24gPSAodGFyZ2V0OiBFdmVudFRhcmdldCB8IG51bGwpOiBib29sZWFuID0+IHtcclxuICAgIGNvbnN0IGVsID0gdGFyZ2V0IGFzIEVsZW1lbnQgfCBudWxsO1xyXG4gICAgcmV0dXJuICEhZWwgJiYgdHlwZW9mIGVsLmNsb3Nlc3QgPT09ICdmdW5jdGlvbidcclxuICAgICAgJiYgISFlbC5jbG9zZXN0KCcud29ya3NwYWNlLXRhYi1oZWFkZXItaW5uZXItY2xvc2UtYnV0dG9uJyk7XHJcbiAgfTtcclxuICBjb25zdCBwb2ludGVyZG93biA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaGVhZGVyID0gaGVhZGVyT2YoZS50YXJnZXQpO1xyXG4gICAgaWYgKCFoZWFkZXIgfHwgaXNDbG9zZUJ1dHRvbihlLnRhcmdldCkpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gb3duZXJPZihoZWFkZXIpO1xyXG4gICAgaWYgKCFvd25lciB8fCBvd25lci5kaXNwb3NlZCkgcmV0dXJuO1xyXG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgIG93bmVyLmJlZ2luRHJhZyhlLCB0cnVlKTtcclxuICB9O1xyXG4gIGNvbnN0IG1vdXNlZG93biA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB7XHJcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcclxuICAgIGNvbnN0IGhlYWRlciA9IGhlYWRlck9mKGUudGFyZ2V0KTtcclxuICAgIGlmICghaGVhZGVyIHx8IGlzQ2xvc2VCdXR0b24oZS50YXJnZXQpKSByZXR1cm47XHJcbiAgICBjb25zdCBvd25lciA9IG93bmVyT2YoaGVhZGVyKTtcclxuICAgIGlmICghb3duZXIgfHwgb3duZXIuZGlzcG9zZWQpIHJldHVybjtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgfTtcclxuICBjb25zdCBkcmFnc3RhcnQgPSAoZTogRHJhZ0V2ZW50KTogdm9pZCA9PiB7XHJcbiAgICBjb25zdCBoZWFkZXIgPSBoZWFkZXJPZihlLnRhcmdldCk7XHJcbiAgICBpZiAoIWhlYWRlcikgcmV0dXJuO1xyXG4gICAgY29uc3Qgb3duZXIgPSBvd25lck9mKGhlYWRlcik7XHJcbiAgICBpZiAoIW93bmVyIHx8IG93bmVyLmRpc3Bvc2VkKSByZXR1cm47XHJcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gIH07XHJcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgcG9pbnRlcmRvd24sIHRydWUpO1xyXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCBtb3VzZWRvd24sIHRydWUpO1xyXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdkcmFnc3RhcnQnLCBkcmFnc3RhcnQsIHRydWUpO1xyXG59XHJcblxyXG5leHBvcnQgdHlwZSBIb3N0S2luZCA9XHJcbiAgfCAnZmxvYXQnIHwgJ2xlZnQnIHwgJ3JpZ2h0JyB8ICd0YWInXHJcbiAgfCAnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UtbGVmdCcgfCAnZWRnZS1yaWdodCdcclxuICB8ICdyaWJib24nIHwgJ3N0YXR1c2JhcicgfCAnaGVhZGVyJztcclxuXHJcbmV4cG9ydCBjb25zdCBLSU5EX05BTUU6IFJlY29yZDxIb3N0S2luZCwgc3RyaW5nPiA9IHtcclxuICBmbG9hdDogJ+a1rueqlycsXHJcbiAgbGVmdDogJ+W3puagj+mhtScsXHJcbiAgcmlnaHQ6ICflj7PmoI/pobUnLFxyXG4gIHRhYjogJ+agh+etvumhtScsXHJcbiAgYm90dG9tOiAn5bqV5qCPJyxcclxuICBpc2xhbmQ6ICfngbXliqjlspsnLFxyXG4gICdlZGdlLWxlZnQnOiAn5bem6LS06L65JyxcclxuICAnZWRnZS1yaWdodCc6ICflj7PotLTovrknLFxyXG4gIHJpYmJvbjogJ+Wbvuagh+WMuicsXHJcbiAgc3RhdHVzYmFyOiAn54q25oCB5qCPJyxcclxuICBoZWFkZXI6ICfpobXnnInlm77moIcnLFxyXG59O1xyXG5cclxuLyoqIOWkmuS7vea1rueql+WPoOWcqOS4gOi1t+aXtu+8jOacgOi/keeisOi/h+eahOmCo+S7veWcqOacgOS4iumdou+8m+S4iumZkOWOi+WcqOWOn+eUn+W8ueeqlyA1MCDkuYvkuIsgKi9cclxubGV0IGZsb2F0WiA9IDIwO1xyXG5cclxuLyoqIOaXp+eJiCBkYXRhLmpzb24g6YeM55qE5b2i5oCBIGlk77yIZG9jayAvIHN0YXR1c++8ieKGkiDnjrDooYwgaWTvvIzor7vliLDml7bpnZnpu5jov4Hnp7sgKi9cclxuY29uc3QgTEVHQUNZX0tJTkQ6IFJlY29yZDxzdHJpbmcsIEhvc3RLaW5kPiA9IHtcclxuICBkb2NrOiAnYm90dG9tJyxcclxuICBzdGF0dXM6ICdzdGF0dXNiYXInLFxyXG59O1xyXG5cclxuaW50ZXJmYWNlIEhvc3REYXRhIHtcclxuICBraW5kPzogSG9zdEtpbmQ7XHJcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xyXG4gIGZsb2F0U2l6ZT86IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGw7XHJcbiAgLyoqIOaLluWKqOW8leWvvO+8muW3suaIkOWKn+aLlui/h+S4gOasoeWQjuawuOS5heaUtui1t++8iOWtl+auteW+heS4u+S7o+eQhuihpei/myBDb3B5RGF0Ye+8iSAqL1xyXG4gIGdyaXBIaW50RG9uZT86IGJvb2xlYW47XHJcbiAgLyoqIOW8leWvvOacn+WGheW3suaJk+W8gOasoeaVsO+8iOWJjSAzIOasoeW4uOaYviBncmlw77yJICovXHJcbiAgZ3JpcE9wZW5zPzogbnVtYmVyO1xyXG59XHJcblxyXG5pbnRlcmZhY2UgRHJvcFpvbmUge1xyXG4gIGtpbmQ6IEhvc3RLaW5kO1xyXG4gIHJlY3Q/OiBET01SZWN0O1xyXG59XHJcblxyXG5leHBvcnQgY2xhc3MgSG9zdE1hbmFnZXIge1xyXG4gIGtpbmQ6IEhvc3RLaW5kID0gJ2Zsb2F0JztcclxuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xyXG4gIHByaXZhdGUgcGFuZWw6IFBhbmVsO1xyXG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XHJcbiAgcHJpdmF0ZSBmbG9hdFBvczogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBmbG9hdFNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZmxvYXRSZXNpemVPYnNlcnZlcjogUmVzaXplT2JzZXJ2ZXIgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGZsb2F0TGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzaGVsZjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGdob3N0OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJhZzoge1xyXG4gICAgcG9pbnRlcklkOiBudW1iZXI7XHJcbiAgICBzdGFydFg6IG51bWJlcjtcclxuICAgIHN0YXJ0WTogbnVtYmVyO1xyXG4gICAgb3JpZ2luOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH07XHJcbiAgICBzaXplOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH07XHJcbiAgICBtb3ZlZDogYm9vbGVhbjtcclxuICAgIGZyb21GbG9hdDogYm9vbGVhbjtcclxuICAgIGZyb21Db21wYWN0OiBib29sZWFuO1xyXG4gICAgZnJvbVRhYkhlYWRlcjogYm9vbGVhbjtcclxuICAgIHJvb3Q6IEhUTUxFbGVtZW50O1xyXG4gICAgLyoqIOe8qeeVpeW9ouaAgeinpuWPkeeJqeeahOefqeW9ou+8mui9rOa1rueql+WJjeWIpOaWreaYr+WQpuecn+eahOaLluWHuuS6huinpuWPkeeJqSAqL1xyXG4gICAgc291cmNlUmVjdDogRE9NUmVjdCB8IG51bGw7XHJcbiAgfSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDmoIfnrb7lpLQg4oaSIOWug+aJgOWxnueahCBsZWFm77yMd2luZG93IOe6p+aLpuaIquaXtueUqOadpeiupOOAjOi/meWdl+agh+etvuaYr+S4jeaYr+aIkeS7rOiHquW3seeahOOAjSAqL1xyXG4gIHByaXZhdGUgdGFiSGVhZGVyTGVhdmVzID0gbmV3IFdlYWtNYXA8SFRNTEVsZW1lbnQsIFdvcmtzcGFjZUxlYWY+KCk7XHJcbiAgcHJpdmF0ZSB0YWJIZWFkZXJzID0gbmV3IFNldDxIVE1MRWxlbWVudD4oKTtcclxuICAvKiog5qih5Z2X57qn5a6I5Y2r5Zue6LCD6KaB5Yik5pat5Ymv5pys5piv5ZCm5bey6ZSA5q+B77yM5pWF5a+55aSW5Y+v6KeBICovXHJcbiAgZGlzcG9zZWQgPSBmYWxzZTtcclxuICAvKiog5ouW5Yqo55+p5b2i57yT5a2Y77ya6LW35omL6YeP5LiA5qyh77yMcmVzaXplIOWkseaViO+8m21vdmUg5LiN5YaN6YCQ5qyhIGdldEJvdW5kaW5nQ2xpZW50UmVjdCAqL1xyXG4gIHByaXZhdGUgZHJhZ1JlY3RzOiB7XHJcbiAgICB2dzogbnVtYmVyO1xyXG4gICAgdmg6IG51bWJlcjtcclxuICAgIHN0YXR1czogRE9NUmVjdCB8IG51bGw7XHJcbiAgICBsZWZ0OiBET01SZWN0IHwgbnVsbDtcclxuICAgIHJpZ2h0OiBET01SZWN0IHwgbnVsbDtcclxuICAgIGxlZnRQYW5lOiBET01SZWN0IHwgbnVsbDtcclxuICAgIHJpZ2h0UGFuZTogRE9NUmVjdCB8IG51bGw7XHJcbiAgICByaWJib246IERPTVJlY3QgfCBudWxsO1xyXG4gICAgdGFiYmFyOiBET01SZWN0IHwgbnVsbDtcclxuICB9IHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIHBvaW50ZXJtb3ZlIOeUqCByQUYg5ZCI5bm277ya5Y+q5aSE55CG5pyA5ZCO5LiA5bin5Z2Q5qCHICovXHJcbiAgcHJpdmF0ZSBkcmFnUmFmID0gMDtcclxuICBwcml2YXRlIHBlbmRpbmdNb3ZlOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcclxuICAvKiog57yp55Wl5b2i5oCB5ouW5Yiw56m655m95aSE55qE44CM5rWu56qXIMK3IOadvuaJi+OAjeaPkOekuuiDtuWbiiAqL1xyXG4gIHByaXZhdGUgYmxhbmtIaW50RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSB6b25lOiBEcm9wWm9uZSB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJvcFdhc2hFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGRyb3BIaW50RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOa1rueql+aLluWKqOaXtui3n+edgOaMh+mSiOeahOe6uOeJh++8iOWOn+WeiyBkZW1vIOmHjOmCo+W8oCA4NCDlsYLnmoTnurjvvIkgKi9cclxuICBwcml2YXRlIGRyYWdQYXBlcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGRyYWdQYXBlclJlY3Q6IHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcclxuICAvKiog57q454mH5b2T5YmN5a696auYL+Wchuinku+8muWuvemrmOWPquWcqOiQveeCueWIh+aNouaXtuWGme+8jG1vdmUg5bin5Y+q5YqoIHRyYW5zZm9ybSAqL1xyXG4gIHByaXZhdGUgcGFwZXJNZXRyaWNzOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyOyByYWRpdXM6IHN0cmluZyB9IHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOmmluasoeaLluWKqOW8leWvvO+8muaPkOekuuadoSAyIOenkuWQjuaUtui1t+eahOWumuaXtuWZqCAqL1xyXG4gIHByaXZhdGUgZ3JpcEhpbnRUaW1lciA9IDA7XHJcbiAgLyoqIOW8ueWxguemu+WcuuWKqOeUu+WumuaXtuWZqO+8muWFiOWKoCAtLWxlYXZpbmcg5YaN5pGYIERPTSAqL1xyXG4gIHByaXZhdGUgcG9wTGVhdmVUaW1lciA9IDA7XHJcbiAgLyoqIOe8qeeVpeW9ouaAgeeCueWHu+WFvOS9nOaLluWKqO+8muaLluWujOeahCBjbGljayDopoHlkJ7mjonvvIzliKvlj4jlsZXlvIDmta7nqpcgKi9cclxuICBwcml2YXRlIHN1cHByZXNzQ2xpY2tVbnRpbCA9IDA7XHJcbiAgcHJpdmF0ZSBib3R0b21FbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGJvdHRvbUl0ZW1zRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBib3R0b21Ib21lRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBpc2xhbmRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGlzbGFuZFN1YkVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgc3RhdHVzYmFyTGFiZWxFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGVkZ2VFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGVkZ2VDbG9zZVRpbWVyID0gMDtcclxuICBwcml2YXRlIHJpYmJvbkVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgc3RhdHVzYmFyRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBoZWFkZXJWaWV3cyA9IG5ldyBTZXQ8dW5rbm93bj4oKTtcclxuICBwcml2YXRlIGhlYWRlckFjdGlvbnM6IEhUTUxFbGVtZW50W10gPSBbXTtcclxuICBwcml2YXRlIHNhdmVUaW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBlc2NIYW5kbGVyOiAoKGU6IEtleWJvYXJkRXZlbnQpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSByZXNpemVIYW5kbGVyOiAoKCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcclxuICAvKiog57yp55Wl5b2i5oCB77yI5bqV5qCPIC8g5bKbIC8g5Zu+5qCH5Yy6IC8g54q25oCB5qCPIC8g6aG155yJ77yJ54K55byA5pe25oyC5Zyo6Kem5Y+R54mp5peB55qE5a6M5pW06Z2i5p2/ICovXHJcbiAgcHJpdmF0ZSBwb3BFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHBvcEtpbmQ6IEhvc3RLaW5kIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBwb3BPdXRzaWRlOiAoKGU6IFBvaW50ZXJFdmVudCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcclxuICAvKiog5o2i5b2i5oCB57q454mH77ya6L+e54K55Lik5LiL5pe25ZCO5LiA5qyh5L2c5bqf5YmN5LiA5qyhICovXHJcbiAgcHJpdmF0ZSBtb3JwaFRva2VuID0gMDtcclxuICBwcml2YXRlIG1vcnBoRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcblxyXG4gIGNvbnN0cnVjdG9yKHBsdWdpbjogQnpIb21lUGx1Z2luLCBwYW5lbDogUGFuZWwsIGNvcHlJZDogc3RyaW5nKSB7XHJcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcclxuICAgIHRoaXMucGFuZWwgPSBwYW5lbDtcclxuICAgIHRoaXMuY29weUlkID0gY29weUlkO1xyXG4gICAgLy8g5paw5bu65Ymv5pys5pe2IHJlc3RvcmUoKSDov5jmsqHot5HvvIzlhYjmiormjIHkuYXljJbnmoTkvY3nva4v5bC65a+45o6l5L2P77yb5ZCm5YiZIHNob3dGbG9hdCDnmoQgcGVyc2lzdCDkvJrmiorlroPlhpnlm54gbnVsbFxyXG4gICAgY29uc3QgZGF0YSA9IHBsdWdpbi5nZXRDb3B5RGF0YShjb3B5SWQpIGFzIEhvc3REYXRhO1xyXG4gICAgaWYgKHBsdWdpbi5yZXN0b3JlRmxvYXQpIHtcclxuICAgICAgaWYgKGRhdGE/LmZsb2F0ICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LngpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LnkpKSB7XHJcbiAgICAgICAgdGhpcy5mbG9hdFBvcyA9IHsgeDogZGF0YS5mbG9hdC54LCB5OiBkYXRhLmZsb2F0LnkgfTtcclxuICAgICAgfVxyXG4gICAgICBpZiAoZGF0YT8uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcclxuICAgICAgICAmJiBkYXRhLmZsb2F0U2l6ZS53ID49IDMwMCAmJiBkYXRhLmZsb2F0U2l6ZS5oID49IDI2MCkge1xyXG4gICAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcclxuICAgIHRoaXMua2luZCA9IChMRUdBQ1lfS0lORFtyYXddID8/IChyYXcgfHwgJ2Zsb2F0JykpIGFzIEhvc3RLaW5kO1xyXG4gICAgLy8g5bqV5qCP5oyJ5pWw6YeP6ZmN5qGj44CBNzIlIOS4iumZkOmDvei3n+inhuWPo+WuveW6puacieWFs++8m+eql+WPo+WPmOS6huimgemHjeaWsOaOku+8jOaLluWKqOefqeW9oue8k+WtmOS4gOW5tuWkseaViFxyXG4gICAgdGhpcy5yZXNpemVIYW5kbGVyID0gKCkgPT4ge1xyXG4gICAgICB0aGlzLmRyYWdSZWN0cyA9IG51bGw7XHJcbiAgICAgIHRoaXMucmVmcmVzaENocm9tZSgpO1xyXG4gICAgICAvLyDop4blj6Plj5jlsI/vvIjnvKnmlL4gLyDnqpflj6PmlLbnqoTvvInml7bvvIzlvIDnnYDnmoTmta7nqpfopoHot5/nnYDlm57liLDop4blj6PlhoXvvIzlpLTlkowgcmVzaXplIOaKiuaJi+S4jeiDvemjnuWHuuWOu1xyXG4gICAgICBpZiAodGhpcy5raW5kID09PSAnZmxvYXQnKSB7XHJcbiAgICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICAgICAgaWYgKHJvb3QgJiYgdGhpcy5pc1Zpc2libGUoKSkge1xyXG4gICAgICAgICAgdGhpcy5hcHBseUZsb2F0U2l6ZShyb290LCB0aGlzLmRpc3BsYXlGbG9hdFNpemUoKSk7XHJcbiAgICAgICAgICBpZiAodGhpcy5mbG9hdFBvcykgdGhpcy5hcHBseUZsb2F0UG9zKHJvb3QsIHRoaXMuY2xhbXBGbG9hdFBvcyhyb290LCB0aGlzLmZsb2F0UG9zKSk7XHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcbiAgICB9O1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGdldCB2aWV3VHlwZSgpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIHRoaXMucGx1Z2luLnZpZXdUeXBlT2YodGhpcy5jb3B5SWQpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWTquS7vemdouadv+iiq+eisOi/h++8jOWRveS7pOmdouadv+eahCBwbGFjZS9vcGVuIOWwseS9nOeUqOS6juWTquS7vSAqL1xyXG4gIHByaXZhdGUgbWFya0FjdGl2ZSgpOiB2b2lkIHtcclxuICAgIHRoaXMucGx1Z2luLnNldEFjdGl2ZUNvcHkodGhpcy5jb3B5SWQpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByYWlzZUZsb2F0KCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZsb2F0TGF5ZXI/LmlzQ29ubmVjdGVkKSByZXR1cm47XHJcbiAgICBpZiAoZmxvYXRaID49IDQ0KSBmbG9hdFogPSAyMDtcclxuICAgIHRoaXMuZmxvYXRMYXllci5zdHlsZS56SW5kZXggPSBTdHJpbmcoKytmbG9hdFopO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBnZXQgYXBwKCk6IGFueSB7XHJcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4uYXBwO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g55Sf5ZG95ZGo5pyfID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIC8qKiDlkK/liqjmgaLlpI3vvJrlj6rmjILluLjpqbvlvaLmgIHvvIjlupXmoI8gLyDngbXliqjlspsgLyDotLTovrkgLyDlm77moIflhaXlj6PvvInvvIzlhoXlrrnkuI3oh6rliqjmiZPlvIAgKi9cclxuICBhc3luYyByZXN0b3JlKCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3QgZGF0YSA9IHRoaXMucGx1Z2luLmdldENvcHlEYXRhKHRoaXMuY29weUlkKSBhcyBIb3N0RGF0YTtcclxuICAgIGlmICh0aGlzLnBsdWdpbi5yZXN0b3JlRmxvYXQpIHtcclxuICAgICAgaWYgKGRhdGE/LmZsb2F0ICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LngpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LnkpKSB7XHJcbiAgICAgICAgdGhpcy5mbG9hdFBvcyA9IHsgeDogZGF0YS5mbG9hdC54LCB5OiBkYXRhLmZsb2F0LnkgfTtcclxuICAgICAgfVxyXG4gICAgICBpZiAoZGF0YT8uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcclxuICAgICAgICAmJiBkYXRhLmZsb2F0U2l6ZS53ID49IDMwMCAmJiBkYXRhLmZsb2F0U2l6ZS5oID49IDI2MCkge1xyXG4gICAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcclxuICAgIGNvbnN0IGtpbmQgPSAoTEVHQUNZX0tJTkRbcmF3XSA/PyByYXcpIGFzIEhvc3RLaW5kIHwgJyc7XHJcbiAgICBpZiAoIWtpbmQpIHJldHVybjtcclxuICAgIC8vIOahjOmdouWtmOeahCByaWJib24gLyDlupXmoI8gLyDotLTovrnvvIzlnKjnp7vliqjnq6/msqHmnInokL3ohJrngrnvvJvkuIvmrKHmiZPlvIDnm7TmjqXnu5nmta7nqpdcclxuICAgIGlmIChQbGF0Zm9ybS5pc01vYmlsZSAmJiAhWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSB7XHJcbiAgICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHRoaXMua2luZCA9IGtpbmQgYXMgSG9zdEtpbmQ7XHJcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScpIHRoaXMubW91bnRCb3R0b20oKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdpc2xhbmQnKSB0aGlzLm1vdW50SXNsYW5kKCk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JykgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLXJpZ2h0JykgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAncmliYm9uJykgdGhpcy5tb3VudFJpYmJvbkVudHJ5KCk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XHJcbiAgICAvLyDph43lkK/lkI7luLjpqbvop6blj5HniankuZ/ovbvovbvotbfkuIDmrKHvvIjljp/lnovph4znmoQgZG9ja1Jpc2UgLyBpc2xhbmREcm9wIC8gcmFpbEluIC8gc3BvdFB1bHNl77yJXHJcbiAgICBpZiAoIVsnZmxvYXQnLCAnbGVmdCcsICdyaWdodCcsICd0YWInXS5pbmNsdWRlcyhraW5kKSkgdGhpcy5lbnRlcihraW5kIGFzIEhvc3RLaW5kKTtcclxuICB9XHJcblxyXG4gIC8qKiDlkb3ku6TlhaXlj6PvvJrmjInkuIrmrKHlvaLmgIHmiZPlvIDvvJvlt7LmmL7npLrlsLHmlLbotbcgKi9cclxuICBvcGVuKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAocm9vdCAmJiB0aGlzLmlzVmlzaWJsZSgpICYmIHRoaXMub3duZXJPZihyb290KSAhPT0gbnVsbCkge1xyXG4gICAgICB0aGlzLmNsb3NlKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XHJcbiAgICAgIGNhc2UgJ2xlZnQnOlxyXG4gICAgICBjYXNlICdyaWdodCc6XHJcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICBjYXNlICd0YWInOlxyXG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxyXG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcclxuICAgICAgICB0aGlzLm9wZW5FZGdlKCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICBjYXNlICdib3R0b20nOlxyXG4gICAgICBjYXNlICdpc2xhbmQnOlxyXG4gICAgICBjYXNlICdyaWJib24nOlxyXG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxyXG4gICAgICBjYXNlICdoZWFkZXInOlxyXG4gICAgICAgIHRoaXMuc2hvd1BvcCh0aGlzLmtpbmQpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgY2FzZSAnZmxvYXQnOlxyXG4gICAgICBkZWZhdWx0OlxyXG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5YWz6Zet5b2T5YmN5a6/5Li777yI5rWu56qX6ZqQ6JePIC8g5YWz6Zet5oiR5Lus6Ieq5bex55qEIGxlYWYgLyDmlLbotbfnvKnnlaXlvaLmgIHvvIkgKi9cclxuICBjbG9zZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICBjb25zdCBvd25lciA9IHRoaXMub3duZXJPZihyb290KTtcclxuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xyXG4gICAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAob3duZXIgPT09ICdsZWZ0JyB8fCBvd25lciA9PT0gJ3JpZ2h0JyB8fCBvd25lciA9PT0gJ3RhYicpIHtcclxuICAgICAgY29uc3QgbGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XHJcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xyXG4gICAgICBlbHNlIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChvd25lciA9PT0gJ2VkZ2UtbGVmdCcgfHwgb3duZXIgPT09ICdlZGdlLXJpZ2h0Jykge1xyXG4gICAgICB0aGlzLmVkZ2VFbD8uY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XHJcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChvd25lciAmJiAob3duZXIgPT09ICdib3R0b20nIHx8IG93bmVyID09PSAnaXNsYW5kJyB8fCBvd25lciA9PT0gJ3JpYmJvbicgfHwgb3duZXIgPT09ICdzdGF0dXNiYXInIHx8IG93bmVyID09PSAnaGVhZGVyJykpIHtcclxuICAgICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgfVxyXG5cclxuICBpc1Zpc2libGUoKTogYm9vbGVhbiB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmICghcm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiBmYWxzZTtcclxuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIgJiYgcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSB7XHJcbiAgICAgIHJldHVybiB0aGlzLmZsb2F0TGF5ZXIuc3R5bGUuZGlzcGxheSAhPT0gJ25vbmUnO1xyXG4gICAgfVxyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmta7nqpcgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgc2hvd0Zsb2F0KCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcclxuICAgIGNvbnN0IGxheWVyID0gdGhpcy5lbnN1cmVGbG9hdExheWVyKCk7XHJcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcclxuICAgIGlmICghcm9vdC5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1yZXNpemUnKSkge1xyXG4gICAgICBjb25zdCBjb3JuZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XHJcbiAgICAgIGNvcm5lci5jbGFzc05hbWUgPSAnYnotaG9tZS1yZXNpemUnO1xyXG4gICAgICByb290LmFwcGVuZENoaWxkKGNvcm5lcik7XHJcbiAgICB9XHJcbiAgICBsYXllci5zdHlsZS5kaXNwbGF5ID0gJyc7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnKTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1lbWJlZGRlZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnLCAnYnotaG9tZS1ob3N0LS1wb3AnKTtcclxuICAgIC8vIOmmluW8gOS5n+aMieinhuWPo+aUtuaVm++8muWwj+inhuWPo+S4i+agh+mimOOAgeWFs+mXrS/orr7nva7pkq7kuI7lj7PkuIsgcmVzaXplIOaKiuaJi+mDveW/hemhu+eVmeWcqOinhuWPo+WGhVxyXG4gICAgdGhpcy5hcHBseUZsb2F0U2l6ZShyb290LCB0aGlzLmRpc3BsYXlGbG9hdFNpemUoKSk7XHJcbiAgICBpZiAodGhpcy5mbG9hdFBvcykgdGhpcy5hcHBseUZsb2F0UG9zKHJvb3QsIHRoaXMuY2xhbXBGbG9hdFBvcyhyb290LCB0aGlzLmZsb2F0UG9zKSk7XHJcbiAgICBlbHNlIHtcclxuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcclxuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XHJcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XHJcbiAgICB9XHJcbiAgICB0aGlzLnJhaXNlRmxvYXQoKTtcclxuICAgIHRoaXMub2JzZXJ2ZUZsb2F0UmVzaXplKHJvb3QpO1xyXG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCdmbG9hdCcsIEtJTkRfTkFNRS5mbG9hdCk7XHJcbiAgICB0aGlzLmtpbmQgPSAnZmxvYXQnO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xyXG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XHJcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XHJcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xyXG4gICAgdGhpcy5hcm1HcmlwSGludCgpO1xyXG4gICAgdGhpcy5lbnRlcignZmxvYXQnKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGlkZUZsb2F0KCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcikgdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XHJcbiAgICB0aGlzLnJlbW92ZUVzYygpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBlbnN1cmVGbG9hdExheWVyKCk6IEhUTUxFbGVtZW50IHtcclxuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXI/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5mbG9hdExheWVyO1xyXG4gICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGxheWVyLmNsYXNzTmFtZSA9ICdiei1ob21lLWZsb2F0LWxheWVyJztcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xyXG4gICAgdGhpcy5mbG9hdExheWVyID0gbGF5ZXI7XHJcbiAgICByZXR1cm4gbGF5ZXI7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFwcGx5RmxvYXRQb3Mocm9vdDogSFRNTEVsZW1lbnQsIHBvczogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9KTogdm9pZCB7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xyXG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChwb3MueCl9cHhgO1xyXG4gICAgcm9vdC5zdHlsZS50b3AgPSBgJHtNYXRoLnJvdW5kKHBvcy55KX1weGA7XHJcbiAgfVxyXG5cclxuICAvKiog56a75byA5rWu56qX5pe25riF5o6J6K6w5b+G5bC65a+477ya5L6n5qCPIC8g5qCH562+6aG1IC8g6LS06L656YO95pyJ5ZCE6Ieq55qEIDEwMCUg5a695bqm77yM5LiN6IO95bim552AIDg4MCDov5vljrsgKi9cclxuICBwcml2YXRlIGNsZWFyRmxvYXRTaXplKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XHJcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XHJcbiAgICBwYW5lbC5zdHlsZS53aWR0aCA9ICcnO1xyXG4gICAgcGFuZWwuc3R5bGUuaGVpZ2h0ID0gJyc7XHJcbiAgfVxyXG5cclxuICAvKiog5rWu56qX5bC65a+45oyJ6KeG5Y+j5pS25LiA5LiL77ya5qGM6Z2i5a2Y55qE5pivIDg0MMOXNjAw77yI5LiO5Y6f5Z6L5LiA6Ie077yJ77yM5omL5py6IDM5MCDlrr3kuI3og73nhafmkKzvvJtcclxuICAgICAg6aaW5byA6aKE6K6+5Y+W5o+S5Lu2IHNpemVQcmVzZXTvvIg4NDAgLyA3MjAgLyDot5/pmo/kuIrmrKHvvInvvIzlho3nlKjop4blj6PlpLnkvY/jgIIgKi9cclxuICBwcml2YXRlIGRpc3BsYXlGbG9hdFNpemUoKTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHtcclxuICAgIGNvbnN0IHByZXNldCA9IHRoaXMucGx1Z2luLnNpemVQcmVzZXQ7XHJcbiAgICBjb25zdCBiYXNlID0gcHJlc2V0ID09PSAnNzIwJ1xyXG4gICAgICA/ICh0aGlzLmZsb2F0U2l6ZSA/PyB7IHc6IDcyMCwgaDogNTIwIH0pXHJcbiAgICAgIDogKHRoaXMuZmxvYXRTaXplID8/IHsgdzogODQwLCBoOiA2MDAgfSk7XHJcbiAgICAvLyDnlZnlh7rlhbPpl60v6K6+572u6ZKu5LiO5Y+z5LiLIHJlc2l6ZSDmiormiYvnmoTkvZnph4/vvJrlt6blj7PlkIQgMjTvvIzkuIrkuIsgNzJcclxuICAgIGNvbnN0IG1heFcgPSBNYXRoLm1heCgzMDAsIHdpbmRvdy5pbm5lcldpZHRoIC0gNDgpO1xyXG4gICAgY29uc3QgbWF4SCA9IE1hdGgubWF4KDI2MCwgd2luZG93LmlubmVySGVpZ2h0IC0gNzIpO1xyXG4gICAgcmV0dXJuIHsgdzogTWF0aC5taW4oYmFzZS53LCBtYXhXKSwgaDogTWF0aC5taW4oYmFzZS5oLCBtYXhIKSB9O1xyXG4gIH1cclxuXHJcbiAgLyoqIOiusOa1rueql+WwuuWvuO+8mnJlc2l6ZSDmiYvmn4TkvZznlKjlnKggLmJ6aG0tcGFuZWwg5LiK77yM5YaF6IGU5qC35byP5Lmf6JC95a6DICovXHJcbiAgcHJpdmF0ZSBhcHBseUZsb2F0U2l6ZShyb290OiBIVE1MRWxlbWVudCwgc2l6ZTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9KTogdm9pZCB7XHJcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XHJcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XHJcbiAgICBwYW5lbC5zdHlsZS53aWR0aCA9IGAke01hdGgucm91bmQoc2l6ZS53KX1weGA7XHJcbiAgICBwYW5lbC5zdHlsZS5oZWlnaHQgPSBgJHtNYXRoLnJvdW5kKHNpemUuaCl9cHhgO1xyXG4gIH1cclxuXHJcbiAgLyoqIOeUqOaIt+aLluWPs+S4i+inkuaUueWwuuWvuOWQjuiusOS4i+adpe+8m+WPquWcqOa1rueql+aAgeS4lOahjOmdouerr+iusO+8jOW1jOi/m+S+p+agjy/np7vliqjnq6/lhajlsY/nmoTkuI3nrpcgKi9cclxuICBwcml2YXRlIG9ic2VydmVGbG9hdFJlc2l6ZShyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyPy5kaXNjb25uZWN0KCk7XHJcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIgPSBudWxsO1xyXG4gICAgaWYgKHR5cGVvZiBSZXNpemVPYnNlcnZlciA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybjtcclxuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGlmICghcGFuZWwpIHJldHVybjtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XHJcbiAgICAgIGlmICh0aGlzLmtpbmQgIT09ICdmbG9hdCcgfHwgIXJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkgcmV0dXJuO1xyXG4gICAgICBpZiAod2luZG93LmlubmVyV2lkdGggPD0gNzY4KSByZXR1cm47XHJcbiAgICAgIC8vIOeUqCBvZmZzZXRXaWR0aCAvIG9mZnNldEhlaWdodCDluIPlsYDlsLrlr7jvvJrlhaXlnLrliqjnlLvluKYgc2NhbGXvvIxnZXRCb3VuZGluZ0NsaWVudFJlY3Qg5Lya5oqKIDc2MCDph4/miJAgNzQ5XHJcbiAgICAgIGNvbnN0IHcgPSBNYXRoLnJvdW5kKHBhbmVsLm9mZnNldFdpZHRoKTtcclxuICAgICAgY29uc3QgaCA9IE1hdGgucm91bmQocGFuZWwub2Zmc2V0SGVpZ2h0KTtcclxuICAgICAgaWYgKHcgPCAzMDAgfHwgaCA8IDI2MCkgcmV0dXJuO1xyXG4gICAgICBpZiAodGhpcy5mbG9hdFNpemUgJiYgTWF0aC5hYnModGhpcy5mbG9hdFNpemUudyAtIHcpIDwgMSAmJiBNYXRoLmFicyh0aGlzLmZsb2F0U2l6ZS5oIC0gaCkgPCAxKSByZXR1cm47XHJcbiAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3LCBoIH07XHJcbiAgICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIub2JzZXJ2ZShwYW5lbCk7XHJcbiAgfVxyXG5cclxuICAvKiog5oGi5aSN6K6w5b+G5L2N572u5pe25aS55Zue6KeG5Y+j77ya5o2i6L+H5pi+56S65ZmoIC8g5pS56L+H57yp5pS+5ZCO77yM5pen5Z2Q5qCH5Y+v6IO95pW05Z2X6JC95Zyo5bGP5bmV5aSWICovXHJcbiAgcHJpdmF0ZSBjbGFtcEZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XHJcbiAgICBjb25zdCByID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGNvbnN0IHcgPSByLndpZHRoIHx8IDg0MDtcclxuICAgIGNvbnN0IGggPSByLmhlaWdodCB8fCA2MDA7XHJcbiAgICBjb25zdCBtYXhYID0gTWF0aC5tYXgoOCwgd2luZG93LmlubmVyV2lkdGggLSB3IC0gOCk7XHJcbiAgICBjb25zdCBtYXhZID0gTWF0aC5tYXgoOCwgd2luZG93LmlubmVySGVpZ2h0IC0gaCAtIDgpO1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAgeDogTWF0aC5taW4oTWF0aC5tYXgoOCwgcG9zLngpLCBtYXhYKSxcclxuICAgICAgeTogTWF0aC5taW4oTWF0aC5tYXgoOCwgcG9zLnkpLCBtYXhZKSxcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDljp/nlJ/kvqfmoI8gLyDmoIfnrb7pobUgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgYXN5bmMgb3BlblNpZGUoc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0Jyk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgbGV0IGxlYWYgPSBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYodGhpcy52aWV3VHlwZSwgc2lkZSwge1xyXG4gICAgICBhY3RpdmU6IHRydWUsXHJcbiAgICAgIHJldmVhbDogdHJ1ZSxcclxuICAgIH0pO1xyXG4gICAgaWYgKHRoaXMuaXNTdGFsZUxlYWYobGVhZikpIHtcclxuICAgICAgbGVhZi5kZXRhY2goKTtcclxuICAgICAgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZih0aGlzLnZpZXdUeXBlLCBzaWRlLCB7XHJcbiAgICAgICAgYWN0aXZlOiB0cnVlLFxyXG4gICAgICAgIHJldmVhbDogdHJ1ZSxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XHJcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XHJcbiAgICB0aGlzLmtpbmQgPSBzaWRlO1xyXG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICBhc3luYyBvcGVuVGFiKCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICAvLyDlj6rlpI3nlKjkuLvljLrln5/nmoTpppbpobXmoIfnrb7vvJvkvqfmoI/ph4zpgqPku73kuI3nrpfvvIjlkKbliJnjgIzmi5bliLDmoIfnrb7moI/jgI3kvJrmiorpnaLmnb/nlZnlnKjkvqfmoI/vvIlcclxuICAgIGxldCBleGlzdGluZyA9ICh0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKHRoaXMudmlld1R5cGUpIGFzIFdvcmtzcGFjZUxlYWZbXSlcclxuICAgICAgLmZpbmQoKGwpID0+IHRoaXMuc2lkZU9mKGwpID09PSBudWxsKTtcclxuICAgIGlmIChleGlzdGluZyAmJiB0aGlzLmlzU3RhbGVMZWFmKGV4aXN0aW5nKSkge1xyXG4gICAgICBleGlzdGluZy5kZXRhY2goKTtcclxuICAgICAgZXhpc3RpbmcgPSB1bmRlZmluZWQ7XHJcbiAgICB9XHJcbiAgICBjb25zdCBsZWFmOiBXb3Jrc3BhY2VMZWFmID0gZXhpc3RpbmcgPz8gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xyXG4gICAgaWYgKGV4aXN0aW5nKSB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihleGlzdGluZyk7XHJcbiAgICBlbHNlIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogdGhpcy52aWV3VHlwZSwgYWN0aXZlOiB0cnVlIH0pO1xyXG4gICAgYXdhaXQgdGhpcy5lbnN1cmVWaWV3KGxlYWYpO1xyXG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KSB0aGlzLmF0dGFjaFRvVmlldyhsZWFmLnZpZXcpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMobGVhZik7XHJcbiAgICB0aGlzLmtpbmQgPSAndGFiJztcclxuICAgIHRoaXMucGFuZWwuc2V0SG9zdCgndGFiJywgS0lORF9OQU1FLnRhYik7XHJcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIC8qKiDng63ph43ovb3lkI7ml6fmj5Lku7bnlZnkuIvnmoTlkIznsbvlnovop4blm77vvJppbnN0YW5jZW9mIOS4jeiupO+8jOW+l+aNouS4gOS4quecn+ato+WxnuS6juacrOi9ruaPkuS7tueahOinhuWbviAqL1xyXG4gIHByaXZhdGUgaXNTdGFsZUxlYWYobGVhZjogV29ya3NwYWNlTGVhZiB8IG51bGwgfCB1bmRlZmluZWQpOiBib29sZWFuIHtcclxuICAgIGlmICghbGVhZikgcmV0dXJuIGZhbHNlO1xyXG4gICAgY29uc3QgdmlldyA9IGxlYWYudmlldyBhcyB7IGdldFZpZXdUeXBlPzogKCkgPT4gc3RyaW5nIH0gfCBudWxsO1xyXG4gICAgcmV0dXJuIHZpZXc/LmdldFZpZXdUeXBlPy4oKSA9PT0gdGhpcy52aWV3VHlwZSAmJiAhKHZpZXcgaW5zdGFuY2VvZiBIb21lVmlldyk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIGVuc3VyZVZpZXcobGVhZjogV29ya3NwYWNlTGVhZik6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XHJcbiAgICAgIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogdGhpcy52aWV3VHlwZSwgYWN0aXZlOiB0cnVlIH0pO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOinhuWbvuaJk+W8gO+8mumdouadv+agueaQrOi/m+inhuWbvuWuueWZqCAqL1xyXG4gIGF0dGFjaFRvVmlldyh2aWV3OiBIb21lVmlldyk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xyXG4gICAgaWYgKHJvb3QucGFyZW50RWxlbWVudCAhPT0gdmlldy5jb250ZW50RWwpIHZpZXcuY29udGVudEVsLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJyk7XHJcbiAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvcCcpO1xyXG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XHJcbiAgICByb290LnN0eWxlLnRvcCA9ICcnO1xyXG4gICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xyXG4gICAgY29uc3QgbGVhZiA9ICh2aWV3IGFzIHVua25vd24gYXMgeyBsZWFmPzogV29ya3NwYWNlTGVhZiB9KS5sZWFmO1xyXG4gICAgdGhpcy5raW5kID0gbGVhZiA/ICh0aGlzLnNpZGVPZihsZWFmKSA/PyAndGFiJykgOiAndGFiJztcclxuICAgIGNvbnN0IGlzVGFiID0gdGhpcy5raW5kID09PSAndGFiJztcclxuICAgIC8vIOagh+etvumhteS4juS+p+agj+mhteeahOWuueWZqOeVmeeZveS4jeWQjO+8muagh+etvumhteeFp+edgOWOn+WeiyAucGFuZS0tdGFiIOeahCAyNC8zNi8xOCDkuI4gOTYwIOWxheS4rVxyXG4gICAgdmlldy5jb250ZW50RWwuY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS12aWV3LWNvbnRlbnQtLXRhYicsIGlzVGFiKTtcclxuICAgIHZpZXcuY29udGVudEVsLmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtdmlldy1jb250ZW50LS1zaWRlJywgIWlzVGFiKTtcclxuICAgIGlmIChsZWFmKSB0aGlzLmJpbmRUYWJIZWFkZXIobGVhZik7XHJcbiAgICB0aGlzLnBhbmVsLnNldEhvc3QodGhpcy5raW5kLCBLSU5EX05BTUVbdGhpcy5raW5kXSk7XHJcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XHJcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xyXG4gICAgdGhpcy5hcm1HcmlwSGludCgpO1xyXG4gICAgdGhpcy5lbnRlcih0aGlzLmtpbmQpO1xyXG4gICAgaWYgKGxlYWYgJiYgaXNUYWIpIHRoaXMuZ2xvd1RhYkhlYWRlcihsZWFmKTtcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOinhuWbvuWFs+mXre+8iOeUqOaIt+eCuSDDlyAvIOaPkuS7tuWNuOi9ve+8ie+8mumdouadv+agueWFiOWvhOWtmO+8jOS4jemUgOavgSAqL1xyXG4gIGRldGFjaEZyb21WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmIChyb290ICYmIHZpZXcuY29udGVudEVsLmNvbnRhaW5zKHJvb3QpKSB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzaWRlT2YobGVhZjogV29ya3NwYWNlTGVhZik6ICdsZWZ0JyB8ICdyaWdodCcgfCBudWxsIHtcclxuICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IGNvbnRhaW5lckVsPzogSFRNTEVsZW1lbnQgfSkuY29udGFpbmVyRWw7XHJcbiAgICBpZiAoZWw/LmNsb3Nlc3QoJy53b3Jrc3BhY2Utc3BsaXQubW9kLWxlZnQtc3BsaXQnKSkgcmV0dXJuICdsZWZ0JztcclxuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtcmlnaHQtc3BsaXQnKSkgcmV0dXJuICdyaWdodCc7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW6lemDqCBEb2NrID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIG1vdW50Qm90dG9tKCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIGlmICh0aGlzLmJvdHRvbUVsPy5pc0Nvbm5lY3RlZCkge1xyXG4gICAgICB0aGlzLnN5bmNCb3R0b21JdGVtcygpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCBkb2NrID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBkb2NrLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbSc7XHJcbiAgICBjb25zdCBncmlwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XHJcbiAgICBncmlwLnR5cGUgPSAnYnV0dG9uJztcclxuICAgIGdyaXAuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWdyaXAnO1xyXG4gICAgZ3JpcC50aXRsZSA9ICfmi5bliqjmjaLlvaLmgIEnO1xyXG4gICAgZ3JpcC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5ouW5Yqo5o2i5b2i5oCBJyk7XHJcbiAgICBncmlwLmlubmVySFRNTCA9IGZvcm1JY29uSHRtbCgnZ3JpcCcsIDE0KTtcclxuICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGdyaXApO1xyXG4gICAgY29uc3QgaXRlbXMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGl0ZW1zLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtcyc7XHJcbiAgICBjb25zdCBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XHJcbiAgICBkaXYuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWRpdic7XHJcbiAgICBjb25zdCBob21lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XHJcbiAgICBob21lLnR5cGUgPSAnYnV0dG9uJztcclxuICAgIGhvbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWhvbWUgYnotaG9tZS1wb3AtdHJpZ2dlcic7XHJcbiAgICBob21lLnRpdGxlID0gJ+WFpeWPoyc7XHJcbiAgICBob21lLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcclxuICAgIGhvbWUuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1ib3R0b20tYnJhbmRcIj4ke2JyYW5kSHRtbCgxNSl9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1ib3R0b20tdHh0XCI+5YWl5Y+jPC9zcGFuPmBcclxuICAgICAgKyAnPHNwYW4gY2xhc3M9XCJiei1ob21lLXRkb3RzXCI+PGk+PC9pPjxpPjwvaT48aT48L2k+PC9zcGFuPic7XHJcbiAgICBob21lLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XHJcbiAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgdGhpcy50b2dnbGVQb3AoJ2JvdHRvbScpO1xyXG4gICAgfSk7XHJcbiAgICBkb2NrLmFwcGVuZChncmlwLCBpdGVtcywgZGl2LCBob21lKTtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZG9jayk7XHJcbiAgICB0aGlzLmJvdHRvbUVsID0gZG9jaztcclxuICAgIHRoaXMuYm90dG9tSXRlbXNFbCA9IGl0ZW1zO1xyXG4gICAgdGhpcy5ib3R0b21Ib21lRWwgPSBob21lO1xyXG4gICAgdGhpcy5raW5kID0gJ2JvdHRvbSc7XHJcbiAgICB0aGlzLnN5bmNCb3R0b21JdGVtcygpO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICAvKipcclxuICAgKiDlupXmoI/lhaXlj6PlsIHpobbvvJrlj6/op4HlhaXlj6PmnIDlpJogMTIg5Liq77yb4omkNyDnlKggNDBweOOAgTjigJMxMiDnlKggMzRweO+8jFxyXG4gICAqIOepuumXtOS4jeWkn+WGjSAycHgg5LiA5qGj5b6A5LiL6K6p77yM5L2G5LiN5L2O5LqOIDI4cHjvvJvnrKwgMTMg5Liq6LW35YWo6YOo6L+b5pyr5bC+44CM4ouv44CN77yM54K55byA5a6M5pW06Z2i5p2/44CCXHJcbiAgICovXHJcbiAgcHJpdmF0ZSBzeW5jQm90dG9tSXRlbXMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBkb2NrID0gdGhpcy5ib3R0b21FbDtcclxuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5ib3R0b21JdGVtc0VsO1xyXG4gICAgaWYgKCFkb2NrIHx8ICFpdGVtcyB8fCAhZG9jay5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xyXG4gICAgY29uc3QgZW50cmllcyA9IHRoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpO1xyXG4gICAgY29uc3QgY291bnQgPSBlbnRyaWVzLmxlbmd0aDtcclxuICAgIGNvbnN0IGxpbWl0ID0gTWF0aC5taW4oY291bnQsIDEyKTtcclxuICAgIGNvbnN0IG1heFdpZHRoID0gTWF0aC5tYXgoMjQwLCBNYXRoLmZsb29yKHdpbmRvdy5pbm5lcldpZHRoICogMC43MikpO1xyXG4gICAgZG9jay5zdHlsZS5tYXhXaWR0aCA9IGAke21heFdpZHRofXB4YDtcclxuXHJcbiAgICBjb25zdCBncmlwVyA9IDIwO1xyXG4gICAgY29uc3QgaG9tZVcgPSB0aGlzLmJvdHRvbUhvbWVFbD8ub2Zmc2V0V2lkdGggfHwgODI7XHJcbiAgICBjb25zdCBmaXhlZCA9IDE4ICsgNSAqIDMgKyA5ICsgZ3JpcFcgKyBob21lVzsgLy8gcGFkZGluZyArIGRvY2sgZ2FwICsg5YiG6ZqU57q/ICsg5oqK5omLICsg5YWl5Y+jXHJcbiAgICBjb25zdCBmaXRGb3IgPSAoc2l6ZTogbnVtYmVyKTogbnVtYmVyID0+IE1hdGgubWF4KDEsIE1hdGguZmxvb3IoKG1heFdpZHRoIC0gZml4ZWQgKyA0KSAvIChzaXplICsgNCkpKTtcclxuICAgIGxldCBzaXplID0gY291bnQgPD0gNyA/IDQwIDogMzQ7XHJcbiAgICBsZXQgZml0ID0gZml0Rm9yKHNpemUpO1xyXG4gICAgd2hpbGUgKGZpdCA8IGxpbWl0ICYmIHNpemUgPiAyOCkge1xyXG4gICAgICBzaXplIC09IDI7XHJcbiAgICAgIGZpdCA9IGZpdEZvcihzaXplKTtcclxuICAgIH1cclxuICAgIGRvY2suc3R5bGUuc2V0UHJvcGVydHkoJy0tYnotZG9jay1pdGVtJywgYCR7c2l6ZX1weGApO1xyXG5cclxuICAgIGl0ZW1zLmlubmVySFRNTCA9ICcnO1xyXG4gICAgZm9yIChjb25zdCBlIG9mIGVudHJpZXMuc2xpY2UoMCwgbGltaXQpKSB7XHJcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xyXG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xyXG4gICAgICBidG4uY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0nO1xyXG4gICAgICBidG4uZGF0YXNldC50aXAgPSBlLm5hbWU7XHJcbiAgICAgIGJ0bi5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCBlLm5hbWUpO1xyXG4gICAgICBpZiAoZS5jb2xvcikgYnRuLnN0eWxlLmNvbG9yID0gZS5jb2xvcjtcclxuICAgICAgYnRuLmlubmVySFRNTCA9IGVudHJ5R2x5cGhIdG1sKGUsIE1hdGgubWF4KDEyLCBNYXRoLnJvdW5kKHNpemUgKiAwLjUpKSk7XHJcbiAgICAgIHRoaXMubW91bnRMdWNpZGUoYnRuKTtcclxuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XHJcbiAgICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgICAgdGhpcy5ydW5FbnRyeShlKTtcclxuICAgICAgfSk7XHJcbiAgICAgIGl0ZW1zLmFwcGVuZENoaWxkKGJ0bik7XHJcbiAgICB9XHJcbiAgICBpZiAobGltaXQgPCBjb3VudCkge1xyXG4gICAgICBjb25zdCBtb3JlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XHJcbiAgICAgIG1vcmUudHlwZSA9ICdidXR0b24nO1xyXG4gICAgICBtb3JlLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtIGJ6LWhvbWUtYm90dG9tLW1vcmUnO1xyXG4gICAgICBtb3JlLmRhdGFzZXQudGlwID0gYOi/mOaciSAke2NvdW50IC0gbGltaXR9IOS4quWFpeWPoyDCtyDngrnlvIDlrozmlbTpnaLmnb9gO1xyXG4gICAgICBtb3JlLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGDov5jmnIkgJHtjb3VudCAtIGxpbWl0fSDkuKrlhaXlj6NgKTtcclxuICAgICAgbW9yZS50ZXh0Q29udGVudCA9ICfii68nO1xyXG4gICAgICBtb3JlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XHJcbiAgICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XHJcbiAgICAgICAgdGhpcy5zaG93UG9wKCdib3R0b20nKTtcclxuICAgICAgfSk7XHJcbiAgICAgIGl0ZW1zLmFwcGVuZENoaWxkKG1vcmUpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOWFpeWPo+WinuWIoCAvIOaXtumXtOe6v+WPmOWKqOWQju+8jOe8qeeVpeW9ouaAgeS4iueahOiuoeaVsOS4juW6leagj+aOkuW4g+i3n+edgOWIt+aWsCAqL1xyXG4gIHJlZnJlc2hDaHJvbWUoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5raW5kID09PSAnYm90dG9tJykgdGhpcy5zeW5jQm90dG9tSXRlbXMoKTtcclxuICAgIGlmICh0aGlzLmtpbmQgPT09ICdpc2xhbmQnICYmIHRoaXMuaXNsYW5kU3ViRWwpIHtcclxuICAgICAgY29uc3QgaG90ID0gdGhpcy5wbHVnaW4uaG90Q291bnQodGhpcy5jb3B5SWQpO1xyXG4gICAgICB0aGlzLmlzbGFuZFN1YkVsLnRleHRDb250ZW50ID0gaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+j5pyJ5Yqo6Z2ZYCA6ICfku4rlpKnov5jmsqHmnInliqjpnZknO1xyXG4gICAgfVxyXG4gICAgaWYgKHRoaXMua2luZCA9PT0gJ3N0YXR1c2JhcicgJiYgdGhpcy5zdGF0dXNiYXJMYWJlbEVsKSB7XHJcbiAgICAgIHRoaXMuc3RhdHVzYmFyTGFiZWxFbC50ZXh0Q29udGVudCA9IGDlhaXlj6MgJHt0aGlzLnBsdWdpbi5lbnRyaWVzRm9yKHRoaXMuY29weUlkKS5sZW5ndGh9YDtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmhtumDqOeBteWKqOWymyA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBtb3VudElzbGFuZCgpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICBpZiAodGhpcy5pc2xhbmRFbD8uaXNDb25uZWN0ZWQpIHJldHVybjtcclxuICAgIGNvbnN0IGlzbGFuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgaXNsYW5kLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZCBiei1ob21lLXBvcC10cmlnZ2VyJztcclxuICAgIGlzbGFuZC50aXRsZSA9ICflhaXlj6MnO1xyXG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcclxuICAgIGlzbGFuZC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XHJcbiAgICBjb25zdCBkb3RzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgZG90cy5jbGFzc05hbWUgPSAnYnotaG9tZS10ZG90cyBiei1ob21lLWlzbGFuZC1kb3RzJztcclxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSArPSAxKSBkb3RzLmFwcGVuZENoaWxkKGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2knKSk7XHJcbiAgICBjb25zdCB0aW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgdGltZS5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtdGltZSc7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgdGltZS50ZXh0Q29udGVudCA9IGAke1N0cmluZyhub3cuZ2V0SG91cnMoKSkucGFkU3RhcnQoMiwgJzAnKX06JHtTdHJpbmcobm93LmdldE1pbnV0ZXMoKSkucGFkU3RhcnQoMiwgJzAnKX1gO1xyXG4gICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgc3ViLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC1zdWInO1xyXG4gICAgY29uc3QgaG90ID0gdGhpcy5wbHVnaW4uaG90Q291bnQodGhpcy5jb3B5SWQpO1xyXG4gICAgc3ViLnRleHRDb250ZW50ID0gaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+j5pyJ5Yqo6Z2ZYCA6ICfku4rlpKnov5jmsqHmnInliqjpnZknO1xyXG4gICAgaXNsYW5kLmFwcGVuZChkb3RzLCB0aW1lLCBzdWIpO1xyXG4gICAgdGhpcy5pc2xhbmRTdWJFbCA9IHN1YjtcclxuICAgIGlzbGFuZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcclxuICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XHJcbiAgICAgIHRoaXMudG9nZ2xlUG9wKCdpc2xhbmQnKTtcclxuICAgIH0pO1xyXG4gICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoaXNsYW5kKTtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaXNsYW5kKTtcclxuICAgIHRoaXMuaXNsYW5kRWwgPSBpc2xhbmQ7XHJcbiAgICB0aGlzLmtpbmQgPSAnaXNsYW5kJztcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6LS06L656Ieq5Yqo5pi+6ZqQID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIG1vdW50RWRnZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIGlmICh0aGlzLmVkZ2VFbD8uaXNDb25uZWN0ZWQpIHtcclxuICAgICAgaWYgKHRoaXMua2luZCA9PT0gYGVkZ2UtJHtzaWRlfWApIHJldHVybjtcclxuICAgICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2VkZ2UnKTtcclxuICAgIH1cclxuICAgIGNvbnN0IGVkZ2UgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGVkZ2UuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZWRnZSBiei1ob21lLWVkZ2UtLSR7c2lkZX1gO1xyXG4gICAgY29uc3QgcmFpbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcmFpbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXJhaWwnO1xyXG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XHJcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6PvvIjmi5bliqjmjaLlvaLmgIHvvIknKTtcclxuICAgIHJhaWwudGl0bGUgPSAn5YWl5Y+jIMK3IOaLluWKqOaNouW9ouaAgSc7XHJcbiAgICBjb25zdCBkb3RzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgZG90cy5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLWRvdHMnO1xyXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpICs9IDEpIHtcclxuICAgICAgY29uc3QgZG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaScpO1xyXG4gICAgICBkb3RzLmFwcGVuZENoaWxkKGRvdCk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBjYXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBjYXAuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1jYXAnO1xyXG4gICAgY2FwLmlubmVySFRNTCA9IGZvcm1JY29uSHRtbChzaWRlID09PSAnbGVmdCcgPyAnY2hldlJpZ2h0JyA6ICdjaGV2TGVmdCcsIDEwKTtcclxuICAgIHJhaWwuYXBwZW5kKGRvdHMsIGNhcCk7XHJcbiAgICBjb25zdCBwYW5lbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcGFuZWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1wYW5lbCBiemhtLW5vc2Nyb2xsJztcclxuICAgIGVkZ2UuYXBwZW5kKHJhaWwsIHBhbmVsKTtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZWRnZSk7XHJcbiAgICB0aGlzLmVkZ2VFbCA9IGVkZ2U7XHJcblxyXG4gICAgY29uc3Qgb3BlbiA9ICgpOiB2b2lkID0+IHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcclxuICAgICAgaWYgKGVkZ2UuY2xhc3NMaXN0LmNvbnRhaW5zKCdiei1ob21lLWVkZ2UtLW9wZW4nKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgICAgZWRnZS5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHBhbmVsKSB7XHJcbiAgICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcclxuICAgICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XHJcbiAgICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcclxuICAgICAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcclxuICAgICAgICB0aGlzLmluc3RhbGxFc2MoKTtcclxuICAgICAgICB0aGlzLnBhbmVsLnNldEhvc3Qoc2lkZSA9PT0gJ2xlZnQnID8gJ2VkZ2UtbGVmdCcgOiAnZWRnZS1yaWdodCcsIEtJTkRfTkFNRVtzaWRlID09PSAnbGVmdCcgPyAnZWRnZS1sZWZ0JyA6ICdlZGdlLXJpZ2h0J10pO1xyXG4gICAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xyXG4gICAgICB9XHJcbiAgICB9O1xyXG4gICAgY29uc3Qgc2NoZWR1bGVDbG9zZSA9ICgpOiB2b2lkID0+IHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcclxuICAgICAgdGhpcy5lZGdlQ2xvc2VUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IGVkZ2UuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyksIDYyMCk7XHJcbiAgICB9O1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLmhvdmVyRXhwYW5kKSByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBvcGVuKTtcclxuICAgIHJhaWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XHJcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICAvLyDmgqzlgZzlt7Lnu4/lsZXlvIDml7bvvIzov5nkuIDkuIvngrnlh7vkuI3or6Xlj43miYvmlLbotbfvvIjpvKDmoIfnp7vlvIDmiY3mlLbvvIlcclxuICAgICAgb3BlbigpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhyYWlsKTtcclxuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpKTtcclxuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcclxuICAgIGVkZ2UuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VsZWF2ZScsIHNjaGVkdWxlQ2xvc2UpO1xyXG4gICAgdGhpcy5raW5kID0gYGVkZ2UtJHtzaWRlfWA7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgb3BlbkVkZ2UoKTogdm9pZCB7XHJcbiAgICBjb25zdCBlZGdlID0gdGhpcy5lZGdlRWw7XHJcbiAgICBpZiAoIWVkZ2UpIHJldHVybjtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgZWRnZS5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgIGNvbnN0IHBhbmVsID0gZWRnZS5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lZGdlLXBhbmVsJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xyXG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xyXG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xyXG4gICAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcclxuICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcclxuICAgICAgdGhpcy5wYW5lbC5zZXRIb3N0KHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcsIEtJTkRfTkFNRVt0aGlzLmtpbmQgPT09ICdlZGdlLXJpZ2h0JyA/ICdlZGdlLXJpZ2h0JyA6ICdlZGdlLWxlZnQnXSk7XHJcbiAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcclxuICAgIH1cclxuICAgIHRoaXMuaW5zdGFsbEVzYygpO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5Zu+5qCH5YWl5Y+j77yIcmliYm9uIC8g54q25oCB5qCPIC8g5Y+z5LiK6KeS77yJID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIG1vdW50UmliYm9uRW50cnkoKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgaWYgKCF0aGlzLnJpYmJvbkVsKSB7XHJcbiAgICAgIHRoaXMucmliYm9uRWwgPSB0aGlzLnBsdWdpbi5hZGRSaWJib25JY29uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB7XHJcbiAgICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XHJcbiAgICAgICAgdGhpcy50b2dnbGVQb3AoJ3JpYmJvbicpO1xyXG4gICAgICB9KTtcclxuICAgICAgdGhpcy5yaWJib25FbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLXJpYmJvbicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XHJcbiAgICAgIHRoaXMucmliYm9uRWwuaW5uZXJIVE1MID0gYnJhbmRIdG1sKDE3KTtcclxuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcodGhpcy5yaWJib25FbCk7XHJcbiAgICB9XHJcbiAgICB0aGlzLmtpbmQgPSAncmliYm9uJztcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcclxuICAgICAgY29uc3QgZWwgPSB0aGlzLnBsdWdpbi5hZGRTdGF0dXNCYXJJdGVtKCk7XHJcbiAgICAgIGVsLmFkZENsYXNzKCdiei1ob21lLXN0YXR1c2JhcicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XHJcbiAgICAgIGNvbnN0IGljID0gZWwuY3JlYXRlU3Bhbih7IGNsczogJ2J6LWhvbWUtc3RhdHVzYmFyLWljJyB9KTtcclxuICAgICAgaWMuaW5uZXJIVE1MID0gYnJhbmRIdG1sKDEwKTtcclxuICAgICAgY29uc3QgbGFiZWwgPSBlbC5jcmVhdGVTcGFuKHsgdGV4dDogYOWFpeWPoyAke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH1gLCBjbHM6ICdiei1ob21lLXN0YXR1c2Jhci1sYWJlbCcgfSk7XHJcbiAgICAgIHRoaXMuc3RhdHVzYmFyTGFiZWxFbCA9IGxhYmVsO1xyXG4gICAgICBlbC50aXRsZSA9ICflhaXlj6PvvIjmi5bliqjmjaLlvaLmgIHvvIknO1xyXG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcclxuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgICB0aGlzLnRvZ2dsZVBvcCgnc3RhdHVzYmFyJyk7XHJcbiAgICAgIH0pO1xyXG4gICAgICB0aGlzLnN0YXR1c2JhckVsID0gZWw7XHJcbiAgICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGVsKTtcclxuICAgIH1cclxuICAgIHRoaXMua2luZCA9ICdzdGF0dXNiYXInO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICBtb3VudEhlYWRlckVudHJ5KCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIHRoaXMuaW5zdGFsbEhlYWRlckFjdGlvbigpO1xyXG4gICAgdGhpcy5raW5kID0gJ2hlYWRlcic7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlnKjlvZPliY3mv4DmtLvnmoTkuLvljLrln5/op4blm77lj7PkuIrop5LliqDkuIDmnprmk43kvZzlm77moIfvvIjkvqfmoI8gbGVhZiDmsqHmnInlj6/op4HpobXnnInvvIzkuI3og73pgInlroPvvIkgKi9cclxuICBpbnN0YWxsSGVhZGVyQWN0aW9uKCk6IHZvaWQge1xyXG4gICAgY29uc3QgbGVhZiA9IHRoaXMubWFpbkxlYWYoKTtcclxuICAgIGNvbnN0IHZpZXcgPSBsZWFmPy52aWV3IGFzIHVua25vd24gYXMge1xyXG4gICAgICBhZGRBY3Rpb24/OiAoaWNvbjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBjYjogKGU6IE1vdXNlRXZlbnQpID0+IHZvaWQpID0+IEhUTUxFbGVtZW50O1xyXG4gICAgfSB8IG51bGw7XHJcbiAgICBpZiAoIXZpZXc/LmFkZEFjdGlvbiB8fCB0aGlzLmhlYWRlclZpZXdzLmhhcyh2aWV3KSkgcmV0dXJuO1xyXG4gICAgdGhpcy5oZWFkZXJWaWV3cy5hZGQodmlldyk7XHJcbiAgICBjb25zdCBlbCA9IHZpZXcuYWRkQWN0aW9uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB7XHJcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLnRvZ2dsZVBvcCgnaGVhZGVyJyk7XHJcbiAgICB9KTtcclxuICAgIGlmIChlbCkge1xyXG4gICAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhlYWRlci1hY3Rpb24nLCAnYnotaG9tZS1wb3AtdHJpZ2dlcicpO1xyXG4gICAgICBlbC5pbm5lckhUTUwgPSBicmFuZEh0bWwoMTQpO1xyXG4gICAgICAvLyDljp/lnosgLnRhY3QtZW50cnkg5Zyo5pyA5Y+z44CB4oCmIOS5i+WQjlxyXG4gICAgICBpZiAoZWwucGFyZW50RWxlbWVudCkgZWwucGFyZW50RWxlbWVudC5hcHBlbmRDaGlsZChlbCk7XHJcbiAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucy5wdXNoKGVsKTtcclxuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZWwpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOS4u+WMuuWfn+acgOi/keeahCBsZWFm77ybYWN0aXZlTGVhZiDlj6/og73mmK/kvqfmoI/kuabnrb4v5pCc57Si6aG177yM6aG155yJ5Zu+5qCH5Zyo6YKj5YS/55yL5LiN6KeBICovXHJcbiAgcHJpdmF0ZSBtYWluTGVhZigpOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB7XHJcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuYWN0aXZlTGVhZjtcclxuICAgIGlmIChhY3RpdmUgJiYgdGhpcy5zaWRlT2YoYWN0aXZlKSA9PT0gbnVsbCkgcmV0dXJuIGFjdGl2ZTtcclxuICAgIGNvbnN0IHdzID0gdGhpcy5hcHAud29ya3NwYWNlIGFzIHVua25vd24gYXMge1xyXG4gICAgICByb290U3BsaXQ/OiB1bmtub3duO1xyXG4gICAgICBnZXRNb3N0UmVjZW50TGVhZj86IChyb290PzogdW5rbm93bikgPT4gV29ya3NwYWNlTGVhZiB8IG51bGw7XHJcbiAgICB9O1xyXG4gICAgY29uc3QgcmVjZW50ID0gd3MuZ2V0TW9zdFJlY2VudExlYWY/Lih3cy5yb290U3BsaXQpO1xyXG4gICAgaWYgKHJlY2VudCAmJiB0aGlzLnNpZGVPZihyZWNlbnQpID09PSBudWxsKSByZXR1cm4gcmVjZW50O1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpnaLmnb/liqjkvZwgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgLyoqIOeCueWFpeWPo++8muaJp+ihjOWRveS7pCAvIOWbnuiwg++8m+a1rueql+W9ouaAgeS4i+iuqeS9jSAqL1xyXG4gIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xyXG4gICAgaWYgKGVudHJ5LnRhcmdldCkge1xyXG4gICAgICB0aGlzLmRpc21pc3NGb3JOYXZpZ2F0aW9uKCk7XHJcbiAgICAgIHZvaWQgdGhpcy5wbHVnaW4ucnVuRW50cnkoZW50cnksIHRoaXMuY29weUlkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgbGV0IG9rID0gZmFsc2U7XHJcbiAgICB0cnkge1xyXG4gICAgICBpZiAoZW50cnkucnVuKSB7XHJcbiAgICAgICAgdm9pZCBlbnRyeS5ydW4oKTtcclxuICAgICAgICBvayA9IHRydWU7XHJcbiAgICAgIH0gZWxzZSBpZiAoZW50cnkuY29tbWFuZCkge1xyXG4gICAgICAgIG9rID0gdGhpcy5hcHAuY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKGVudHJ5LmNvbW1hbmQpICE9PSBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g5YWl5Y+j5omn6KGM5aSx6LSlJywgZW50cnkuaWQsIGUpO1xyXG4gICAgfVxyXG4gICAgaWYgKCFvaykgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjeaaguaXtuS4jeWPr+eUqGApO1xyXG4gICAgdGhpcy5kaXNtaXNzRm9yTmF2aWdhdGlvbigpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaJk+W8gOWGheWuueWQjuiuqeWHuuS9jee9ru+8mua1rueqly/otLTovrnmlLbotbfvvJvkvqfmoI/pobXjgIHmoIfnrb7pobXnlZnnnYDvvIzlhoXlrrnlnKjmlrDmoIfnrb7ph4zmiZPlvIAgKi9cclxuICBwcml2YXRlIGRpc21pc3NGb3JOYXZpZ2F0aW9uKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xyXG4gICAgaWYgKG93bmVyID09PSAnZmxvYXQnKSB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgZWxzZSBpZiAob3duZXIgPT09ICdib3R0b20nIHx8IG93bmVyID09PSAnaXNsYW5kJyB8fCBvd25lciA9PT0gJ3JpYmJvbicgfHwgb3duZXIgPT09ICdzdGF0dXNiYXInIHx8IG93bmVyID09PSAnaGVhZGVyJykge1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIH1cclxuICAgIGVsc2UgaWYgKG93bmVyID09PSAnZWRnZS1sZWZ0JyB8fCBvd25lciA9PT0gJ2VkZ2UtcmlnaHQnKSB7XHJcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW9ouaAgeWIh+aNoiAvIOa4heeQhiA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICAvKiog5YWz5o6J5omA5pyJ55Sx5pys5o+S5Lu25Yib5bu655qE5Y6f55Sf6aG177yI6L+B56e75Yiw57yp55Wl5b2i5oCB5pe25YWI5pS26LWw77yM6YG/5YWN55WZ5LiL56m65qCH562+77yJICovXHJcbiAgcHJpdmF0ZSBkZXRhY2hBbGxMZWF2ZXMoZXhjZXB0PzogV29ya3NwYWNlTGVhZik6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XHJcbiAgICAgIGlmIChsZWFmID09PSBleGNlcHQpIGNvbnRpbnVlO1xyXG4gICAgICBsZWFmLmRldGFjaCgpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoaWRlUGFuZWwoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgc2hlbGYgPSB0aGlzLmVuc3VyZVNoZWxmKCk7XHJcbiAgICBzaGVsZi5hcHBlbmRDaGlsZChyb290KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5zdXJlU2hlbGYoKTogSFRNTEVsZW1lbnQge1xyXG4gICAgaWYgKHRoaXMuc2hlbGY/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5zaGVsZjtcclxuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBlbC5jbGFzc05hbWUgPSAnYnotaG9tZS1zaGVsZic7XHJcbiAgICBlbC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlbCk7XHJcbiAgICB0aGlzLnNoZWxmID0gZWw7XHJcbiAgICByZXR1cm4gZWw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsZWFyUGVyaXBoZXJhbCguLi5raW5kczogQXJyYXk8J2JvdHRvbScgfCAnaXNsYW5kJyB8ICdlZGdlJyB8ICdyaWJib24nIHwgJ3N0YXR1c2JhcicgfCAnaGVhZGVyJz4pOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3Qga2luZCBvZiBraW5kcykge1xyXG4gICAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgJiYgdGhpcy5ib3R0b21FbCkge1xyXG4gICAgICAgIHRoaXMuYm90dG9tRWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5ib3R0b21FbCA9IG51bGw7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xyXG4gICAgICAgIHRoaXMuaXNsYW5kRWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5pc2xhbmRFbCA9IG51bGw7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XHJcbiAgICAgICAgdGhpcy5lZGdlRWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5lZGdlRWwgPSBudWxsO1xyXG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB7XHJcbiAgICAgICAgdGhpcy5yZW1vdmVSaWJib25BY3Rpb24oKTtcclxuICAgICAgICBpZiAodGhpcy5yaWJib25FbCkge1xyXG4gICAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcclxuICAgICAgICAgIHRoaXMucmliYm9uRWwgPSBudWxsO1xyXG4gICAgICAgIH1cclxuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJyAmJiB0aGlzLnN0YXR1c2JhckVsKSB7XHJcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbC5yZW1vdmUoKTtcclxuICAgICAgICB0aGlzLnN0YXR1c2JhckVsID0gbnVsbDtcclxuICAgICAgICB0aGlzLnN0YXR1c2JhckxhYmVsRWwgPSBudWxsO1xyXG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB7XHJcbiAgICAgICAgZm9yIChjb25zdCBlbCBvZiB0aGlzLmhlYWRlckFjdGlvbnMpIGVsLnJlbW92ZSgpO1xyXG4gICAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucyA9IFtdO1xyXG4gICAgICAgIHRoaXMuaGVhZGVyVmlld3MuY2xlYXIoKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog5Zu+5qCH5Yy65YGc6Z2g5ZCO5oqK6L+Z5p6a6L+Y57uZ5Y6f55Sf5qCP77yI5Y6f5Z6L5pS55YqoIDA177yJ44CCXHJcbiAgICogYWRkUmliYm9uSWNvbiDov5Tlm57nmoTlj6rmmK/lhYPntKDvvIznm7TmjqUgcmVtb3ZlIOWPquaYryBET00g5rKh5LqG77yMYWN0aW9uIOi/mOeVmeWcqCBsZWZ0UmliYm9uLml0ZW1zIOmHjO+8jFxyXG4gICAqIOmHjei9veWQjuS8mumHjeaWsOmVv+WHuuadpe+8m+W/hemhu+iwg+WGhemDqCByZW1vdmVSaWJib25BY3Rpb24ocGx1Z2luSWQ6dGl0bGUpIOaJjeeul+ecn+enu+mZpOOAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgcmVtb3ZlUmliYm9uQWN0aW9uKCk6IHZvaWQge1xyXG4gICAgY29uc3QgbGVmdCA9ICh0aGlzLmFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgIGxlZnRSaWJib24/OiB7IHJlbW92ZVJpYmJvbkFjdGlvbj86IChpZDogc3RyaW5nKSA9PiB2b2lkIH07XHJcbiAgICB9KT8ubGVmdFJpYmJvbjtcclxuICAgIGlmICghbGVmdD8ucmVtb3ZlUmliYm9uQWN0aW9uKSByZXR1cm47XHJcbiAgICB0cnkge1xyXG4gICAgICBsZWZ0LnJlbW92ZVJpYmJvbkFjdGlvbihgJHt0aGlzLnBsdWdpbi5tYW5pZmVzdC5pZH065YWl5Y+jYCk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgLyog5YaF6YOoIEFQSSDlj5jliqjml7bpnZnpu5jvvJroh7PlsJEgRE9NIOW3sue7j+aRmOaOiSAqL1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOmdouadv+agueW9k+WJjeaMguWcqOWTquenjeWuv+S4u+mHjCAqL1xyXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XHJcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1wb3AtbGF5ZXInKSkgcmV0dXJuIHRoaXMucG9wS2luZCA/PyB0aGlzLmtpbmQ7XHJcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm4gJ2Zsb2F0JztcclxuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLWVkZ2UnKSkge1xyXG4gICAgICByZXR1cm4gKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcpIGFzIEhvc3RLaW5kO1xyXG4gICAgfVxyXG4gICAgY29uc3QgbGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XHJcbiAgICBpZiAobGVhZikgcmV0dXJuIHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInO1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhvc3RMZWFmKHJvb3Q6IEhUTUxFbGVtZW50KTogV29ya3NwYWNlTGVhZiB8IG51bGwge1xyXG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XHJcbiAgICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgdW5rbm93biBhcyB7IGNvbnRlbnRFbD86IEhUTUxFbGVtZW50IH07XHJcbiAgICAgIGlmICh2aWV3Py5jb250ZW50RWw/LmNvbnRhaW5zKHJvb3QpKSByZXR1cm4gbGVhZjtcclxuICAgIH1cclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0gRVNDID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIHByaXZhdGUgaW5zdGFsbEVzYygpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcclxuICAgIHRoaXMuZXNjSGFuZGxlciA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB7XHJcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScpIHJldHVybjtcclxuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgICAvLyDmnInmqKHmgIHmoYblvIDnnYDvvIjlronoo4XnqpcgLyDliKvnmoTmj5Lku7bnmoTlvJXlr7znqpfvvInml7bvvIxFc2Mg5b2S5a6D77yM5Yir6aG65bim5oqK6Z2i5p2/5Lmf5YWz5LqGXHJcbiAgICAgIGlmIChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcubW9kYWwtY29udGFpbmVyJykpIHJldHVybjtcclxuICAgICAgLy8g57q45oSf6K6+572u5bGCIC8g5re75Yqg5bGC5byA552A5pe25ZCM55CG77yaRXNjIOWPquWFs+W9k+WJjei/meS4gOWxgu+8jOmdouadv+eVmeWcqOWOn+WcsFxyXG4gICAgICBpZiAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLmJ6aG0tbWRsLWxheWVyJykpIHJldHVybjtcclxuICAgICAgdGhpcy5jbG9zZSgpO1xyXG4gICAgfTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZW1vdmVFc2MoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuZXNjSGFuZGxlciwgdHJ1ZSk7XHJcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5ouW5Yqo77yI5qiq5p2gIOKGkiDokL3ngrkg4oaSIOaQrOWutu+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICAvKipcclxuICAgKiDljp/nlJ/moIfnrb7lpLTkuZ/lvZPmi5bliqjmiYvmn4TvvJrpnaLmnb/lj5jmiJDmoIfnrb7lkI7vvIznlKjmiLfnrKzkuIDlj43lupTmmK/mi5bmoIfnrb7mnKzouqvvvIxcclxuICAgKiDkuI3mmK/mi5bph4zpnaLpgqPmnaEgMTJweCDnu4bmnaDjgIJcclxuICAgKlxyXG4gICAqIOi/memHjOW/hemhu+aKiiBPYnNpZGlhbiDoh6rlt7HnmoTmoIfnrb7mi5bmi73mjKHmjonvvJrmoIfnrb7lpLTmmK8gZHJhZ2dhYmxlIOWFg+e0oO+8jOWOn+eUn1xyXG4gICAqIOaLluaLveS4gOWQr+WKqO+8iGRyYWdzdGFydCDihpIgd29ya3NwYWNlLm9uRHJhZ0xlYWbvvInmtY/op4jlmajlsLHkvJrlj5EgcG9pbnRlcmNhbmNlbO+8jFxyXG4gICAqIOaIkeS7rOeahCBwb2ludGVybW92ZSDpk77mlq3lnKjnrKwgMC41IOexs++8jOiQveeCueWIpOWumuWOi+aguei3keS4jeWIsOKAlOKAlOS6juaYr+aLluWIsOWxj+W5lVxyXG4gICAqIOS4remXtOWPquS8muiiq+WOn+eUn+aLluaIkOS4u+WMuuWfn+agh+etvu+8jOaLluWIsOWKn+iDveWMuuS5n+ayoeWPjeW6lOOAglxyXG4gICAqXHJcbiAgICog5oum5oiq54K55pS+5ZyoIHdpbmRvdyDnmoTmjZXojrfpmLbmrrXvvJrmr5TmoIfnrb7lpLToh6rlt7HnmoQgZHJhZ3N0YXJ0IOebkeWQrOabtOaXqeaJp+ihjO+8jFxyXG4gICAqIOi/mOiDvemhuuaJi+iuqSBtb3VzZWRvd24gLyBwb2ludGVyZG93biDkuI3lho3lvoDkuIvkvKDvvIzljp/nlJ/mi5bmi73ov57otbfmiYvpg73kuI3kvJrmnInjgIJcclxuICAgKi9cclxuICBwcml2YXRlIGJpbmRUYWJIZWFkZXIobGVhZjogV29ya3NwYWNlTGVhZik6IHZvaWQge1xyXG4gICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgdGFiSGVhZGVyRWw/OiBIVE1MRWxlbWVudCB9KS50YWJIZWFkZXJFbDtcclxuICAgIGlmICghZWwpIHJldHVybjtcclxuICAgIHRoaXMudGFiSGVhZGVyTGVhdmVzLnNldChlbCwgbGVhZik7XHJcbiAgICB0aGlzLnRhYkhlYWRlcnMuYWRkKGVsKTtcclxuICAgIHRhYkd1YXJkT3duZXJzLnNldChlbCwgdGhpcyk7XHJcbiAgICBpbnN0YWxsVGFiR3VhcmQoKTtcclxuICAgIGlmIChlbC5kYXRhc2V0LmJ6RHJhZ0JvdW5kID09PSAnMScpIHJldHVybjtcclxuICAgIGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPSAnMSc7XHJcbiAgICBlbC5kYXRhc2V0LmJ6SG9tZVRhYiA9ICcxJztcclxuICAgIGVsLnNldEF0dHJpYnV0ZSgndGl0bGUnLCAn5ouW5Yqo5qCH562+5o2i5b2i5oCBJyk7XHJcbiAgICAvLyDlj4zkv53pmanvvJrmnInkupvniYjmnKzkvJrph43mlrDmiormoIfnrb7lpLTorr7miJDlj6/mi5bvvIznqpflj6PnuqcgZHJhZ3N0YXJ0IOaLpuaIquS7jeWFnOW6lVxyXG4gICAgZWwuc2V0QXR0cmlidXRlKCdkcmFnZ2FibGUnLCAnZmFsc2UnKTtcclxuICB9XHJcblxyXG4gIC8qKiDnvKnnlaXlvaLmgIHvvJrmlbTkuKrlhaXlj6Ppg73og73mi5bvvIzngrnkuIDkuIvku43mmK/ljp/mnaXnmoTlsZXlvIAv5omT5byA6KGM5Li6ICovXHJcbiAgcHJpdmF0ZSBiaW5kQ29tcGFjdERyYWcoZWw6IEhUTUxFbGVtZW50IHwgbnVsbCB8IHVuZGVmaW5lZCk6IHZvaWQge1xyXG4gICAgaWYgKCFlbCB8fCBlbC5kYXRhc2V0LmJ6Q29tcGFjdERyYWcgPT09ICcxJykgcmV0dXJuO1xyXG4gICAgZWwuZGF0YXNldC5iekNvbXBhY3REcmFnID0gJzEnO1xyXG4gICAgZWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcmFnZ2FibGUnKTtcclxuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcclxuICAgICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICAgIHRoaXMuYmVnaW5EcmFnKGUsIGZhbHNlLCB0cnVlKTtcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaLluWujOe8qeeVpeW9ouaAgeWQju+8jOa1j+iniOWZqOi/mOS8muihpeS4gOS4qiBjbGlja++8m+i/meS4queql+WPo+WGheWQnuaOiSAqL1xyXG4gIHByaXZhdGUgY2xpY2tBbGxvd2VkKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIERhdGUubm93KCkgPj0gdGhpcy5zdXBwcmVzc0NsaWNrVW50aWw7XHJcbiAgfVxyXG5cclxuICAvKiog6Z2i5p2/5Zu+5qCH6KGo5LmL5aSW55qE5YWl5Y+j5Zu+5qCH5LuN55SoIE9ic2lkaWFuIOiHquW4pueahCBMdWNpZGUgKi9cclxuICBwcml2YXRlIG1vdW50THVjaWRlKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBub2RlIG9mIEFycmF5LmZyb20oZWwucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWJ6LWx1Y2lkZV0nKSkpIHtcclxuICAgICAgc2V0SWNvbihub2RlLCBub2RlLmRhdGFzZXQuYnpMdWNpZGUgfHwgJ2JveCcpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g57yp55Wl5b2i5oCB77ya6Kem5Y+R54mp5peB5by55Ye65a6M5pW06Z2i5p2/ID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIHByaXZhdGUgaXNQb3BPcGVuKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuICEhdGhpcy5wb3BFbD8uaXNDb25uZWN0ZWQ7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNob3dQb3Aoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJyAmJiAhdGhpcy5ib3R0b21FbD8uaXNDb25uZWN0ZWQpIHRoaXMubW91bnRCb3R0b20oKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdpc2xhbmQnICYmICF0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudElzbGFuZCgpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicgJiYgIXRoaXMucmliYm9uRWw/LmlzQ29ubmVjdGVkKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmICF0aGlzLnN0YXR1c2JhckVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJyAmJiB0aGlzLmhlYWRlckFjdGlvbnMubGVuZ3RoID09PSAwKSB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcclxuXHJcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gYGJ6LWhvbWUtcG9wLWxheWVyIGJ6LWhvbWUtcG9wLWxheWVyLS0ke2tpbmR9IGJ6aG0tbm9zY3JvbGxgO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvcCcpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnLCAnYnotaG9tZS1ob3N0LS1lZGdlJywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xyXG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XHJcbiAgICByb290LnN0eWxlLnRvcCA9ICcnO1xyXG4gICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcclxuICAgIHRoaXMucGFuZWwuc2V0SG9zdChraW5kLCBLSU5EX05BTUVba2luZF0pO1xyXG4gICAgdGhpcy5raW5kID0ga2luZDtcclxuICAgIHRoaXMucG9wRWwgPSBsYXllcjtcclxuICAgIHRoaXMucG9wS2luZCA9IGtpbmQ7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XHJcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XHJcbiAgICB0aGlzLmFybUdyaXBIaW50KCk7XHJcbiAgICB0aGlzLmJpbmRQb3BPdXRzaWRlKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhpZGVQb3AoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5wb3BPdXRzaWRlKSB7XHJcbiAgICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5wb3BPdXRzaWRlLCB0cnVlKTtcclxuICAgICAgdGhpcy5wb3BPdXRzaWRlID0gbnVsbDtcclxuICAgIH1cclxuICAgIC8vIOS4iuS4gOi9ruemu+Wcuui/mOayoei1sOWujO+8muWFiOaKiuaXp+WxguaRmOaOie+8jOmBv+WFjeaui+W9seWPoOWcqOaWsOWxguS4ilxyXG4gICAgaWYgKHRoaXMucG9wTGVhdmVUaW1lcikge1xyXG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMucG9wTGVhdmVUaW1lcik7XHJcbiAgICAgIHRoaXMucG9wTGVhdmVUaW1lciA9IDA7XHJcbiAgICAgIHRoaXMucG9wRWw/LnJlbW92ZSgpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLnBvcEVsO1xyXG4gICAgaWYgKCFsYXllcikgcmV0dXJuO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBjb25zdCBhbmltYXRlID0gISFyb290ICYmIHJvb3QuY2xhc3NMaXN0LmNvbnRhaW5zKCdiei1ob21lLWhvc3QtLXBvcCcpXHJcbiAgICAgICYmIHRoaXMucGx1Z2luLmVmZmVjdGl2ZU1vdGlvbiAhPT0gJ29mZic7XHJcbiAgICB0aGlzLnBvcEVsID0gbnVsbDtcclxuICAgIHRoaXMucG9wS2luZCA9IG51bGw7XHJcbiAgICB0aGlzLnJlbW92ZUVzYygpO1xyXG4gICAgaWYgKCFhbmltYXRlKSB7XHJcbiAgICAgIGxheWVyLnJlbW92ZSgpO1xyXG4gICAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICAvLyDlhYjliqAgLS1sZWF2aW5nIOaSreemu+Wcuua3oeWFpeWPjeWQke+8jOWKqOeUu+e7k+adn+WGjeaRmCBET03jgIHmiorpnaLmnb/mlLblm57lr4TlrZjmir3lsYlcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3AtLWxlYXZpbmcnKTtcclxuICAgIHRoaXMucG9wTGVhdmVUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgdGhpcy5wb3BMZWF2ZVRpbWVyID0gMDtcclxuICAgICAgbGF5ZXIucmVtb3ZlKCk7XHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1wb3AnLCAnYnotaG9tZS1ob3N0LS1wb3AtLWxlYXZpbmcnKTtcclxuICAgICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIH0sIDE2MCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRvZ2dsZVBvcChraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuaXNQb3BPcGVuKCkpIHtcclxuICAgICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHRoaXMuc2hvd1BvcChraW5kKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYmluZFBvcE91dHNpZGUoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5wb3BPdXRzaWRlKSByZXR1cm47XHJcbiAgICB0aGlzLnBvcE91dHNpZGUgPSAoZTogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XHJcbiAgICAgIGlmICghdGhpcy5wb3BFbD8uaXNDb25uZWN0ZWQpIHJldHVybjtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XHJcbiAgICAgIGlmICghdGFyZ2V0KSByZXR1cm47XHJcbiAgICAgIGlmICh0aGlzLnBvcEVsLmNvbnRhaW5zKHRhcmdldCkpIHJldHVybjtcclxuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCcuYnpobS1mbWVudScpKSByZXR1cm47XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnLmJ6LWhvbWUtcG9wLXRyaWdnZXInKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIH07XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHRoaXMucG9wT3V0c2lkZSwgdHJ1ZSk7XHJcbiAgfVxyXG5cclxuICAvKiog55u05o6l5omT5byA77yI5rKh5pyJ5pen6Z2i5p2/5Y+v6YeP77yJ5pe25oyJ6JC954K55pa55ZCR5YWl5Zy677yb5o2i5b2i5oCB6LWw57q454mH77yM5LiN6LWw6L+Z6YeM44CCXHJcbiAgICogIOS4juWOn+Wei+S4gOiHtO+8muW3pi/lj7Mv5qCH562+6aG15Yqo55qE5piv44CM6aG144CN77yM5bqV5qCPL+Wymy/otLTovrkv5LiJ5p6a5bCP5Zu+5qCH5Yqo55qE5piv6Kem5Y+R54mp5pys6Lqr77yMXHJcbiAgICogIOa1rueql+S4juW8ueWxguebtOaOpeWHuueOsO+8iOWOn+Wei+mHjOWug+S7rOeahOWFpeWcuumdoOe6uOeJhyBnaG9zdO+8ieOAgiAqL1xyXG4gIHByaXZhdGUgZW50ZXIoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKHJvb3QpIHtcclxuICAgICAgZm9yIChjb25zdCBjbHMgb2YgQXJyYXkuZnJvbShyb290LmNsYXNzTGlzdCkpIHtcclxuICAgICAgICBpZiAoY2xzLnN0YXJ0c1dpdGgoJ2J6LWhvbWUtaG9zdC0tZW50ZXItJykpIHJvb3QuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICB0aGlzLnNldHRsZU5vdGUoa2luZCk7XHJcbiAgICB0aGlzLnN5bmNTcG90cyhraW5kKTtcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJyB8fCBraW5kID09PSAnaXNsYW5kJyB8fCBraW5kID09PSAnZWRnZS1sZWZ0JyB8fCBraW5kID09PSAnZWRnZS1yaWdodCdcclxuICAgICAgfHwga2luZCA9PT0gJ3JpYmJvbicgfHwga2luZCA9PT0gJ3N0YXR1c2JhcicgfHwga2luZCA9PT0gJ2hlYWRlcicpIHtcclxuICAgICAgdGhpcy5lbnRlclRyaWdnZXIoa2luZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChraW5kID09PSAnZmxvYXQnIHx8ICFyb290KSByZXR1cm47XHJcbiAgICB2b2lkIHJvb3Qub2Zmc2V0V2lkdGg7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoYGJ6LWhvbWUtaG9zdC0tZW50ZXItJHtraW5kfWApO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWwj+Wbvuaghy/nirbmgIHmoI8v6aG155yJ5YWl5Y+j77ya5b2T5YmN5b2i5oCB6YKj5LiA5p6a5bi46am75YCf6Imy5o+P6L6577yI5Y6f5Z6LIC5zcG9077yJICovXHJcbiAgcHJpdmF0ZSBzeW5jU3BvdHMoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIHRoaXMucmliYm9uRWw/LmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtc3BvdCcsIGtpbmQgPT09ICdyaWJib24nKTtcclxuICAgIHRoaXMuc3RhdHVzYmFyRWw/LmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtc3BvdCcsIGtpbmQgPT09ICdzdGF0dXNiYXInKTtcclxuICAgIGNvbnN0IGhlYWQgPSB0aGlzLmhlYWRlckFjdGlvbnNbdGhpcy5oZWFkZXJBY3Rpb25zLmxlbmd0aCAtIDFdO1xyXG4gICAgaGVhZD8uY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS1zcG90Jywga2luZCA9PT0gJ2hlYWRlcicpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWOn+Wei+mHjOato+aWh+S8mui3n+edgOW9ouaAgeWPmOS4gOS4i++8muW3pi/lj7PmoI/pobXmjqggMTJweO+8jOWFtuS9meW9ouaAgei9u+W+ruS4i+ayieS4gOasoSAqL1xyXG4gIHByaXZhdGUgc2V0dGxlTm90ZShraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgaWYgKGtpbmQgPT09ICd0YWInKSByZXR1cm47XHJcbiAgICBjb25zdCBsZWFmID0gdGhpcy5tYWluTGVhZigpO1xyXG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7IGdldFZpZXdUeXBlPzogKCkgPT4gc3RyaW5nOyBjb250ZW50RWw/OiBIVE1MRWxlbWVudCB9IHwgbnVsbDtcclxuICAgIGlmICghdmlldyB8fCB2aWV3LmdldFZpZXdUeXBlPy4oKSAhPT0gJ21hcmtkb3duJyB8fCAhdmlldy5jb250ZW50RWwpIHJldHVybjtcclxuICAgIGNvbnN0IGVsID0gdmlldy5jb250ZW50RWw7XHJcbiAgICBjb25zdCBjbHMgPSBraW5kID09PSAnbGVmdCcgPyAnYnotaG9tZS1ub3RlLXNldHRsZS1yJ1xyXG4gICAgICA6IGtpbmQgPT09ICdyaWdodCcgPyAnYnotaG9tZS1ub3RlLXNldHRsZS1sJ1xyXG4gICAgICAgIDogJ2J6LWhvbWUtbm90ZS1zaW5rJztcclxuICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtbm90ZS1zaW5rJywgJ2J6LWhvbWUtbm90ZS1zZXR0bGUtbCcsICdiei1ob21lLW5vdGUtc2V0dGxlLXInKTtcclxuICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XHJcbiAgICBlbC5jbGFzc0xpc3QuYWRkKGNscyk7XHJcbiAgICBjb25zdCBkb25lID0gKCk6IHZvaWQgPT4geyBlbC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7IH07XHJcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdhbmltYXRpb25lbmQnLCBkb25lLCB7IG9uY2U6IHRydWUgfSk7XHJcbiAgfVxyXG5cclxuICAvKiog6Kem5Y+R54mp6Ieq5bex55qE5YWl5Zy677yaZG9ja1Jpc2UgLyBpc2xhbmREcm9wIC8gcmFpbEluTMK3UiAvIHNwb3RQdWxzZSguNjJzKSAqL1xyXG4gIHByaXZhdGUgZW50ZXJUcmlnZ2VyKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICBsZXQgZWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScpIGVsID0gdGhpcy5ib3R0b21FbDtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdpc2xhbmQnKSBlbCA9IHRoaXMuaXNsYW5kRWw7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JyB8fCBraW5kID09PSAnZWRnZS1yaWdodCcpIHtcclxuICAgICAgZWwgPSB0aGlzLmVkZ2VFbD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iei1ob21lLWVkZ2UtcmFpbCcpID8/IG51bGw7XHJcbiAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSBlbCA9IHRoaXMucmliYm9uRWw7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgZWwgPSB0aGlzLnN0YXR1c2JhckVsO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIGVsID0gdGhpcy5oZWFkZXJBY3Rpb25zW3RoaXMuaGVhZGVyQWN0aW9ucy5sZW5ndGggLSAxXSA/PyBudWxsO1xyXG4gICAgaWYgKCFlbCkgcmV0dXJuO1xyXG4gICAgY29uc3QgY2xzID0gYGJ6LWhvbWUtdHJpZ2dlci1lbnRlci0tJHtraW5kfWA7XHJcbiAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7XHJcbiAgICB2b2lkIGVsLm9mZnNldFdpZHRoO1xyXG4gICAgZWwuY2xhc3NMaXN0LmFkZChjbHMpO1xyXG4gICAgY29uc3QgZG9uZSA9ICgpOiB2b2lkID0+IHsgZWw/LmNsYXNzTGlzdC5yZW1vdmUoY2xzKTsgfTtcclxuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2FuaW1hdGlvbmVuZCcsIGRvbmUsIHsgb25jZTogdHJ1ZSB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDmoIfnrb7pobXov5vlnLrml7bnu5nmoIfnrb7lpLTkuIDpgZPntKvoibLlhoXlj5HlhYnvvIjljp/lnosgdGFiR2xvd++8iSAqL1xyXG4gIHByaXZhdGUgZ2xvd1RhYkhlYWRlcihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogdm9pZCB7XHJcbiAgICAvLyDop4blm74gb25PcGVuIOaXtuagh+etvuWktOWPr+iDvei/mOayoeaNouaIkOacrCBsZWFmIOeahO+8m+etieS4pOW4p+WGjeWPluS4gOasoe+8jOWPluS4jeWIsOWwsSAxMjBtcyDlhZzlupVcclxuICAgIGNvbnN0IHJ1biA9ICgpID0+IHtcclxuICAgICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgdGFiSGVhZGVyRWw/OiBIVE1MRWxlbWVudCB9KS50YWJIZWFkZXJFbDtcclxuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybjtcclxuICAgICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS10YWItZ2xvdycpO1xyXG4gICAgICB2b2lkIGVsLm9mZnNldFdpZHRoO1xyXG4gICAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLXRhYi1nbG93Jyk7XHJcbiAgICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtdGFiLWdsb3cnKSwgNzYwKTtcclxuICAgIH07XHJcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHJ1bikpO1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQocnVuLCAxMjApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBpbnN0YWxsR3JpcChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgaWYgKHJvb3QuZGF0YXNldC5iekNsb3NlQm91bmQgIT09ICcxJykge1xyXG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xyXG4gICAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcclxuICAgICAgICBpZiAoKGUudGFyZ2V0IGFzIEVsZW1lbnQpLmNsb3Nlc3QoJ1tkYXRhLWhvbWUtY2xvc2VdJykpIHRoaXMuY2xvc2UoKTtcclxuICAgICAgfSk7XHJcbiAgICB9XHJcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6UmFpc2VCb3VuZCAhPT0gJzEnKSB7XHJcbiAgICAgIHJvb3QuZGF0YXNldC5ielJhaXNlQm91bmQgPSAnMSc7XHJcbiAgICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoKSA9PiB7XHJcbiAgICAgICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICAgICAgdGhpcy5yYWlzZUZsb2F0KCk7XHJcbiAgICAgIH0sIHRydWUpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgZ3JpcCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWdyaXAnKTtcclxuICAgIGlmICghZ3JpcCB8fCBncmlwLmRhdGFzZXQuYnpCb3VuZCA9PT0gJzEnKSByZXR1cm47XHJcbiAgICBncmlwLmRhdGFzZXQuYnpCb3VuZCA9ICcxJztcclxuICAgIGdyaXAuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4gdGhpcy5iZWdpbkRyYWcoZSkpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLSDpppbmrKHmi5bliqjlvJXlr7wgLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIGdldCBoaW50RGF0YSgpOiBIb3N0RGF0YSB7XHJcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4uZ2V0Q29weURhdGEodGhpcy5jb3B5SWQpIGFzIEhvc3REYXRhO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWJjSAzIOasoeaJk+W8gO+8mmdyaXAg5bi45pi+IDYwJe+8jOS4i+aWuea1ruS4gOadoSAyIOenkuaPkOekuu+8m+aIkOWKn+aLlui/h+S4gOasoeWQjuawuOS5heaUtui1tyAqL1xyXG4gIHByaXZhdGUgYXJtR3JpcEhpbnQoKTogdm9pZCB7XHJcbiAgICBpZiAoUGxhdGZvcm0uaXNNb2JpbGUgfHwgdGhpcy5kaXNwb3NlZCkgcmV0dXJuO1xyXG4gICAgaWYgKHRoaXMuaGludERhdGEuZ3JpcEhpbnREb25lKSByZXR1cm47XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgb3BlbnMgPSAodGhpcy5oaW50RGF0YS5ncmlwT3BlbnMgPz8gMCkgKyAxO1xyXG4gICAgaWYgKG9wZW5zID4gMykgcmV0dXJuO1xyXG4gICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCB7IGdyaXBPcGVuczogb3BlbnMgfSBhcyBQYXJ0aWFsPENvcHlEYXRhPik7XHJcbiAgICB0aGlzLmVuc3VyZUdyaXBUaXAocm9vdCk7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZ3JpcC1oaW50JywgJ2J6LWhvbWUtZ3JpcC1oaW50LXRpcCcpO1xyXG4gICAgaWYgKHRoaXMuZ3JpcEhpbnRUaW1lcikgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmdyaXBIaW50VGltZXIpO1xyXG4gICAgdGhpcy5ncmlwSGludFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmdyaXBIaW50VGltZXIgPSAwO1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZ3JpcC1oaW50LXRpcCcpO1xyXG4gICAgfSwgMjAwMCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVuc3VyZUdyaXBUaXAocm9vdDogSFRNTEVsZW1lbnQpOiBIVE1MRWxlbWVudCB7XHJcbiAgICBsZXQgdGlwID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtZ3JpcC10aXAnKTtcclxuICAgIGlmICghdGlwKSB7XHJcbiAgICAgIHRpcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgICB0aXAuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZ3JpcC10aXAnO1xyXG4gICAgICB0aXAudGV4dENvbnRlbnQgPSAn5ouW5L2P6L+Z6YeM77yM5YGc6Z2g5Yiw5Lu75oSP5L2N572uJztcclxuICAgICAgcm9vdC5hcHBlbmRDaGlsZCh0aXApO1xyXG4gICAgfVxyXG4gICAgcmV0dXJuIHRpcDtcclxuICB9XHJcblxyXG4gIC8qKiDmiJDlip/lgZzpnaDkuIDmrKHlkI7mlLbotbflvJXlr7zvvJvnirbmgIHlhpnov5vlia/mnKzmlbDmja4gKi9cclxuICBwcml2YXRlIG1hcmtHcmlwSGludERvbmUoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5oaW50RGF0YS5ncmlwSGludERvbmUpIHJldHVybjtcclxuICAgIHRoaXMucGx1Z2luLnBhdGNoQ29weSh0aGlzLmNvcHlJZCwgeyBncmlwSGludERvbmU6IHRydWUgfSBhcyBQYXJ0aWFsPENvcHlEYXRhPik7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIHJvb3Q/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZ3JpcC1oaW50JywgJ2J6LWhvbWUtZ3JpcC1oaW50LXRpcCcpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteOAjOWGjeeci+S4gOasoeW8leWvvOOAjeWFpeWPo++8mumHjee9rueKtuaAgeW5tueri+WIu+aKiuaPkOekuuaYvuekuuS4gOasoSAqL1xyXG4gIHJlcGxheUdyaXBIaW50KCk6IHZvaWQge1xyXG4gICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCB7IGdyaXBIaW50RG9uZTogZmFsc2UsIGdyaXBPcGVuczogMCB9IGFzIFBhcnRpYWw8Q29weURhdGE+KTtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKCFyb290IHx8IFBsYXRmb3JtLmlzTW9iaWxlKSByZXR1cm47XHJcbiAgICB0aGlzLmVuc3VyZUdyaXBUaXAocm9vdCk7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZ3JpcC1oaW50JywgJ2J6LWhvbWUtZ3JpcC1oaW50LXRpcCcpO1xyXG4gICAgaWYgKHRoaXMuZ3JpcEhpbnRUaW1lcikgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmdyaXBIaW50VGltZXIpO1xyXG4gICAgdGhpcy5ncmlwSGludFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmdyaXBIaW50VGltZXIgPSAwO1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZ3JpcC1oaW50LXRpcCcpO1xyXG4gICAgfSwgMjAwMCk7XHJcbiAgfVxyXG5cclxuICBiZWdpbkRyYWcoZTogUG9pbnRlckV2ZW50LCBmcm9tVGFiSGVhZGVyID0gZmFsc2UsIGZyb21Db21wYWN0ID0gZmFsc2UpOiB2b2lkIHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgLy8g5qCH562+5aS06L+Y6KaB6LSf6LSj44CM54K55Ye75r+A5rS744CN44CB57yp55Wl5b2i5oCB6L+Y6KaB6LSf6LSj44CM54K55Ye75bGV5byA44CN77yMcG9pbnRlcmRvd24g5LiN6IO95oumXHJcbiAgICBpZiAoIWZyb21UYWJIZWFkZXIgJiYgIWZyb21Db21wYWN0KSB7XHJcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgIH1cclxuICAgIGNvbnN0IGdyaXAgPSBmcm9tVGFiSGVhZGVyIHx8IGZyb21Db21wYWN0XHJcbiAgICAgID8gbnVsbFxyXG4gICAgICA6IChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCcuYnpobS1ncmlwJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgdHJ5IHtcclxuICAgICAgZ3JpcD8uc2V0UG9pbnRlckNhcHR1cmU/LihlLnBvaW50ZXJJZCk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgLyog5ZCI5oiQ5LqL5Lu2L+W3sumHiuaUvueahOaMh+mSiO+8muayoeaciSBjYXB0dXJlIOS5n+iDvemdoCB3aW5kb3cg55uR5ZCs5a6M5oiQ5ouW5YqoICovXHJcbiAgICB9XHJcbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGNvbnN0IHNvdXJjZUVsID0gZnJvbUNvbXBhY3QgPyAoZS5jdXJyZW50VGFyZ2V0IGFzIEhUTUxFbGVtZW50IHwgbnVsbCkgOiBudWxsO1xyXG4gICAgY29uc3Qgc291cmNlUmVjdCA9IHNvdXJjZUVsPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSA/PyBudWxsO1xyXG4gICAgY29uc3QgZnJvbUZsb2F0ID0gIWZyb21Db21wYWN0ICYmICEhcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpO1xyXG4gICAgdGhpcy5kcmFnID0ge1xyXG4gICAgICBwb2ludGVySWQ6IGUucG9pbnRlcklkLFxyXG4gICAgICBzdGFydFg6IGUuY2xpZW50WCxcclxuICAgICAgc3RhcnRZOiBlLmNsaWVudFksXHJcbiAgICAgIG9yaWdpbjogeyB4OiByZWN0LmxlZnQsIHk6IHJlY3QudG9wIH0sXHJcbiAgICAgIHNpemU6IHsgdzogcmVjdC53aWR0aCwgaDogcmVjdC5oZWlnaHQgfSxcclxuICAgICAgbW92ZWQ6IGZhbHNlLFxyXG4gICAgICBmcm9tRmxvYXQsXHJcbiAgICAgIGZyb21Db21wYWN0LFxyXG4gICAgICBmcm9tVGFiSGVhZGVyLFxyXG4gICAgICByb290LFxyXG4gICAgICBzb3VyY2VSZWN0LFxyXG4gICAgfTtcclxuICAgIC8vIOi1t+aJi+a4heepuuS4iuS4gOW4p+e8k+WtmO+8muefqeW9oumHjeaWsOmHj++8jHJBRiDmjILotKbmuIXpm7bvvIznqbrnmb3mj5DnpLrmlLblm55cclxuICAgIHRoaXMuZHJhZ1JlY3RzID0gbnVsbDtcclxuICAgIHRoaXMucGVuZGluZ01vdmUgPSBudWxsO1xyXG4gICAgaWYgKHRoaXMuZHJhZ1JhZikgeyBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLmRyYWdSYWYpOyB0aGlzLmRyYWdSYWYgPSAwOyB9XHJcbiAgICB0aGlzLmNsZWFyQmxhbmtIaW50KCk7XHJcbiAgICBpZiAoZnJvbUZsb2F0KSB7XHJcbiAgICAgIC8vIOWOn+Wei++8mua1rueql+WOn+WcsOa3oeS4i+WOu++8jOS4gOW8oOe6uOeJh+i3n+edgOaMh+mSiO+8m+advuaJi+iQveWcqOWIq+WkhOWwseaYr+aNouS9jee9ru+8jOiQveWcqOiQveeCueWwseWBnOmdoFxyXG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmcnLCAnYnotaG9tZS1ob3N0LS1kcmFnLWdob3N0Jyk7XHJcbiAgICAgIHRoaXMuc2hvd0RyYWdQYXBlcihyZWN0KTtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1kcmFnZ2luZy1vdXQnKTtcclxuICAgIH1cclxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5xdWV1ZU1vdmUoZXYpO1xyXG4gICAgY29uc3QgdXAgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xyXG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcclxuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcclxuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB1cCk7XHJcbiAgICAgIGlmICh0aGlzLmRyYWdSYWYpIHsgY2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5kcmFnUmFmKTsgdGhpcy5kcmFnUmFmID0gMDsgfVxyXG4gICAgICB0aGlzLnBlbmRpbmdNb3ZlID0gbnVsbDtcclxuICAgICAgdm9pZCB0aGlzLm9uRHJhZ0VuZChldik7XHJcbiAgICB9O1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdXApO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB1cCk7XHJcbiAgfVxyXG5cclxuICAvKiogcG9pbnRlcm1vdmUg6auY6aKR5Zue6LCD77ya5Y+q5oyC5pyA5ZCO5LiA5bin5Z2Q5qCH77yMckFGIOmHjOWQiOW5tui3keiQveeCueWIpOWumuS4jue6uOeJh+S9jeenuyAqL1xyXG4gIHByaXZhdGUgcXVldWVNb3ZlKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xyXG4gICAgdGhpcy5wZW5kaW5nTW92ZSA9IHsgeDogZS5jbGllbnRYLCB5OiBlLmNsaWVudFkgfTtcclxuICAgIGlmICh0aGlzLmRyYWdSYWYpIHJldHVybjtcclxuICAgIHRoaXMuZHJhZ1JhZiA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7XHJcbiAgICAgIHRoaXMuZHJhZ1JhZiA9IDA7XHJcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBlbmRpbmdNb3ZlO1xyXG4gICAgICB0aGlzLnBlbmRpbmdNb3ZlID0gbnVsbDtcclxuICAgICAgaWYgKHApIHRoaXMub25EcmFnTW92ZShwLngsIHAueSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgb25EcmFnTW92ZSh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xyXG4gICAgY29uc3Qgc3QgPSB0aGlzLmRyYWc7XHJcbiAgICBpZiAoIXN0KSByZXR1cm47XHJcbiAgICBjb25zdCBkeCA9IHggLSBzdC5zdGFydFg7XHJcbiAgICBjb25zdCBkeSA9IHkgLSBzdC5zdGFydFk7XHJcbiAgICAvLyDop6blj5HpmIjlgLwgOHB477ya5omL5oqW5Yeg5YOP57Sg5LiN6L+b5YWl5ouW5YqoXHJcbiAgICBpZiAoIXN0Lm1vdmVkICYmIE1hdGguaHlwb3QoZHgsIGR5KSA8IDgpIHJldHVybjtcclxuICAgIHN0Lm1vdmVkID0gdHJ1ZTtcclxuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcclxuICAgICAgY29uc3QgcHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XHJcbiAgICAgIGNvbnN0IHB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcclxuICAgICAgY29uc3Qgem9uZU5vdyA9IHRoaXMuaGl0VGVzdCh4LCB5KTtcclxuICAgICAgLy8g5oyH5Yiw5pyJ5b2i54q255qE6JC954K577yM57q454mH5YWI5pu/55uu5qCH5Y2g5L2N77yb5ZCm5YiZ57q454mH5bCx5piv5rWu56qX55qE5paw5L2N572uXHJcbiAgICAgIGlmICh6b25lTm93Py5yZWN0ICYmIHpvbmVOb3cucmVjdC5oZWlnaHQgPj0gMjAwKSB7XHJcbiAgICAgICAgY29uc3QgciA9IHpvbmVOb3cucmVjdDtcclxuICAgICAgICBjb25zdCByYWRpdXMgPSB6b25lTm93LmtpbmQgPT09ICdsZWZ0JyB8fCB6b25lTm93LmtpbmQgPT09ICdyaWdodCcgPyAnMHB4JyA6ICcxOHB4JztcclxuICAgICAgICB0aGlzLnBvc2l0aW9uRHJhZ1BhcGVyKHIubGVmdCwgci50b3AsIHIud2lkdGgsIHIuaGVpZ2h0LCByYWRpdXMpO1xyXG4gICAgICB9IGVsc2Uge1xyXG4gICAgICAgIHRoaXMucG9zaXRpb25EcmFnUGFwZXIocHgsIHB5LCBzdC5zaXplLncsIHN0LnNpemUuaCwgJzE4cHgnKTtcclxuICAgICAgfVxyXG4gICAgfSBlbHNlIHtcclxuICAgICAgdGhpcy5zaG93R2hvc3QoeCwgeSk7XHJcbiAgICAgIC8vIOe8qeeVpeW9ouaAgeaLluWIsOepuueZveWkhO+8muWPquacieecn+ato+aLluWHuuinpuWPkeeJqSAyNHB4IOS7peS4iuaJjeaPkOekuuWPr+i9rOa1rueql1xyXG4gICAgICBpZiAodGhpcy5vdXRzaWRlU291cmNlKHgsIHkpID49IDI0KSB0aGlzLnNob3dCbGFua0hpbnQoeCwgeSk7XHJcbiAgICAgIGVsc2UgdGhpcy5jbGVhckJsYW5rSGludCgpO1xyXG4gICAgfVxyXG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdCh4LCB5KTtcclxuICAgIGlmICh6b25lPy5raW5kICE9PSB0aGlzLnpvbmU/LmtpbmQpIHRoaXMuc2V0Wm9uZSh6b25lLCB4LCB5KTtcclxuICAgIGVsc2UgaWYgKHpvbmUpIHRoaXMucG9zaXRpb25IaW50KHgsIHkpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaMh+mSiOemu+inpuWPkeeJqeefqeW9oueahOi3neemu++8iHB477yJ77yb6YeP5LiN5Yiw55+p5b2i5bCx6YCA5Zue56a76LW35omL54K555qE6Led56a7ICovXHJcbiAgcHJpdmF0ZSBvdXRzaWRlU291cmNlKHg6IG51bWJlciwgeTogbnVtYmVyKTogbnVtYmVyIHtcclxuICAgIGNvbnN0IHN0ID0gdGhpcy5kcmFnO1xyXG4gICAgY29uc3QgciA9IHN0Py5zb3VyY2VSZWN0O1xyXG4gICAgaWYgKCFyKSByZXR1cm4gc3QgPyBNYXRoLmh5cG90KHggLSBzdC5zdGFydFgsIHkgLSBzdC5zdGFydFkpIDogMDtcclxuICAgIGNvbnN0IG94ID0geCA8IHIubGVmdCA/IHIubGVmdCAtIHggOiB4ID4gci5yaWdodCA/IHggLSByLnJpZ2h0IDogMDtcclxuICAgIGNvbnN0IG95ID0geSA8IHIudG9wID8gci50b3AgLSB5IDogeSA+IHIuYm90dG9tID8geSAtIHIuYm90dG9tIDogMDtcclxuICAgIHJldHVybiBNYXRoLmh5cG90KG94LCBveSk7XHJcbiAgfVxyXG5cclxuICAvKiog5rWu56qX5ouW5Yqo5pe255qE57q454mH77ya5ZKM5o2i5b2i5oCB55qE6YKj5byg5ZCM5LiA5aWX55qu77yILmJ6LWhvbWUtbW90aW9uLWdob3N077yJICovXHJcbiAgcHJpdmF0ZSBzaG93RHJhZ1BhcGVyKHJlY3Q6IERPTVJlY3QpOiB2b2lkIHtcclxuICAgIHRoaXMuY2xlYXJEcmFnUGFwZXIoKTtcclxuICAgIGNvbnN0IHBhcGVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBwYXBlci5jbGFzc05hbWUgPSAnYnotaG9tZS1tb3Rpb24tZ2hvc3QnO1xyXG4gICAgcGFwZXIuc3R5bGUubGVmdCA9ICcwcHgnO1xyXG4gICAgcGFwZXIuc3R5bGUudG9wID0gJzBweCc7XHJcbiAgICBwYXBlci5zdHlsZS50cmFuc2Zvcm1PcmlnaW4gPSAndG9wIGxlZnQnO1xyXG4gICAgcGFwZXIuc3R5bGUud2lsbENoYW5nZSA9ICd0cmFuc2Zvcm0nO1xyXG4gICAgcGFwZXIuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1ncmlwXCI+PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1icmFuZFwiPiR7YnJhbmRIdG1sKDE4KX08L3NwYW4+YFxyXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctbGFiZWxcIj4ke3RoaXMuZ2hvc3RMYWJlbCgpfTwvc3Bhbj5gO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChwYXBlcik7XHJcbiAgICB0aGlzLmRyYWdQYXBlciA9IHBhcGVyO1xyXG4gICAgY29uc3QgcGFuZWxFbCA9IHRoaXMucGFuZWwuZ2V0KCk/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xyXG4gICAgY29uc3QgcmFkaXVzID0gcGFuZWxFbCA/IGdldENvbXB1dGVkU3R5bGUocGFuZWxFbCkuYm9yZGVyUmFkaXVzIDogJzE4cHgnO1xyXG4gICAgdGhpcy5wb3NpdGlvbkRyYWdQYXBlcihyZWN0LmxlZnQsIHJlY3QudG9wLCByZWN0LndpZHRoLCByZWN0LmhlaWdodCwgcmFkaXVzKTtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOe6uOeJh+S9jeenu++8muWbuuWumuWcqCAwLDDvvIzlrr3pq5gv5ZyG6KeS5Y+q5Zyo6JC954K55YiH5o2i5pe25YaZ5LiA5qyh77yMbW92ZSDluKflj6rliqggdHJhbnNmb3Jt44CCXHJcbiAgICogdHJhbnNmb3JtLW9yaWdpbiDlm7rlrpogdG9wIGxlZnTvvIx0cmFuc2xhdGUzZCDot5/miYvvvIzkuI3otbAgbGVmdC90b3Ag5biD5bGA5bGe5oCn44CCXHJcbiAgICovXHJcbiAgcHJpdmF0ZSBwb3NpdGlvbkRyYWdQYXBlcih4OiBudW1iZXIsIHk6IG51bWJlciwgdzogbnVtYmVyLCBoOiBudW1iZXIsIHJhZGl1czogc3RyaW5nKTogdm9pZCB7XHJcbiAgICBjb25zdCBwYXBlciA9IHRoaXMuZHJhZ1BhcGVyO1xyXG4gICAgaWYgKCFwYXBlcikgcmV0dXJuO1xyXG4gICAgY29uc3QgbSA9IHRoaXMucGFwZXJNZXRyaWNzO1xyXG4gICAgaWYgKCFtIHx8IE1hdGguYWJzKG0udyAtIHcpID4gMSB8fCBNYXRoLmFicyhtLmggLSBoKSA+IDEgfHwgbS5yYWRpdXMgIT09IHJhZGl1cykge1xyXG4gICAgICBwYXBlci5zdHlsZS53aWR0aCA9IGAke01hdGgucm91bmQodyl9cHhgO1xyXG4gICAgICBwYXBlci5zdHlsZS5oZWlnaHQgPSBgJHtNYXRoLnJvdW5kKGgpfXB4YDtcclxuICAgICAgcGFwZXIuc3R5bGUuYm9yZGVyUmFkaXVzID0gcmFkaXVzO1xyXG4gICAgICB0aGlzLnBhcGVyTWV0cmljcyA9IHsgdywgaCwgcmFkaXVzIH07XHJcbiAgICB9XHJcbiAgICBwYXBlci5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlM2QoJHtNYXRoLnJvdW5kKHgpfXB4LCAke01hdGgucm91bmQoeSl9cHgsIDApYDtcclxuICAgIHRoaXMuZHJhZ1BhcGVyUmVjdCA9IHsgeCwgeSwgdywgaCB9O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjbGVhckRyYWdQYXBlcigpOiB2b2lkIHtcclxuICAgIHRoaXMuZHJhZ1BhcGVyPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuZHJhZ1BhcGVyID0gbnVsbDtcclxuICAgIHRoaXMuZHJhZ1BhcGVyUmVjdCA9IG51bGw7XHJcbiAgICB0aGlzLnBhcGVyTWV0cmljcyA9IG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGZhZGVEcmFnUGFwZXIoKTogdm9pZCB7XHJcbiAgICBjb25zdCBwYXBlciA9IHRoaXMuZHJhZ1BhcGVyO1xyXG4gICAgaWYgKCFwYXBlcikgcmV0dXJuO1xyXG4gICAgdGhpcy5kcmFnUGFwZXIgPSBudWxsO1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLmVmZmVjdGl2ZU1vdGlvbiA9PT0gJ29mZicpIHtcclxuICAgICAgcGFwZXIucmVtb3ZlKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHBhcGVyLnN0eWxlLnRyYW5zaXRpb24gPSAnb3BhY2l0eSB2YXIoLS1iemhtLWR1ci0xLCAxMjBtcykgZWFzZSc7XHJcbiAgICBwYXBlci5zdHlsZS5vcGFjaXR5ID0gJzAnO1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4gcGFwZXIucmVtb3ZlKCksIDMyMCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IHN0ID0gdGhpcy5kcmFnO1xyXG4gICAgdGhpcy5kcmFnID0gbnVsbDtcclxuICAgIGlmICghc3QpIHJldHVybjtcclxuICAgIGNvbnN0IHpvbmUgPSB0aGlzLnpvbmU7XHJcbiAgICBjb25zdCBlbmRYID0gZS5jbGllbnRYO1xyXG4gICAgY29uc3QgZW5kWSA9IGUuY2xpZW50WTtcclxuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xyXG4gICAgdGhpcy5jbGVhckJsYW5rSGludCgpO1xyXG4gICAgdGhpcy5jbGVhclpvbmUoKTtcclxuICAgIHN0LnJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycsICdiei1ob21lLWhvc3QtLWRyYWdnaW5nLW91dCcsICdiei1ob21lLWhvc3QtLWRyYWctZ2hvc3QnKTtcclxuICAgIGlmICghc3QubW92ZWQpIHtcclxuICAgICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xyXG4gICAgICByZXR1cm47IC8vIOWNleWHu+aoquadoOS4jeaQrOWutlxyXG4gICAgfVxyXG4gICAgaWYgKHN0LmZyb21Db21wYWN0KSB0aGlzLnN1cHByZXNzQ2xpY2tVbnRpbCA9IERhdGUubm93KCkgKyAzNTA7XHJcbiAgICBpZiAoc3QuZnJvbUZsb2F0KSB7XHJcbiAgICAgIGNvbnN0IHBhcGVyID0gdGhpcy5kcmFnUGFwZXJSZWN0O1xyXG4gICAgICBpZiAoem9uZSkge1xyXG4gICAgICAgIC8vIOe6uOeJh+W3sue7j+abv+ebruagh+WNoOWlveS9je+8jOebtOaOpemVv+WHuuecn+mdouadv++8jOe6uOeJh+a3oeWHuu+8iOWOn+WeiyBkZW1vIOeahOiQveWcsO+8iVxyXG4gICAgICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQsIHRydWUpO1xyXG4gICAgICAgIHRoaXMubWFya0dyaXBIaW50RG9uZSgpO1xyXG4gICAgICAgIHRoaXMuZmFkZURyYWdQYXBlcigpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICB0aGlzLmNsZWFyRHJhZ1BhcGVyKCk7XHJcbiAgICAgIGlmIChwYXBlcikge1xyXG4gICAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBwYXBlci54KSk7XHJcbiAgICAgICAgY29uc3QgeSA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lckhlaWdodCAtIDYwLCBwYXBlci55KSk7XHJcbiAgICAgICAgdGhpcy5mbG9hdFBvcyA9IHsgeCwgeSB9O1xyXG4gICAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB0aGlzLmZsb2F0UG9zKTtcclxuICAgICAgfVxyXG4gICAgICB0aGlzLnBlcnNpc3QoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKCF6b25lKSB7XHJcbiAgICAgIC8vIOe8qeeVpeW9ouaAge+8muWPquacieecn+ato+aLluWHuuinpuWPkeeJqSAyNHB4IOS7peS4iuOAgeiQveWIsOepuueZveWkhOaJjei9rOa1rueql++8m+WQpuWImeS/neaMgeWOn+W9ouaAgeW5tui9u+aPkOekulxyXG4gICAgICBpZiAodGhpcy5vdXRzaWRlU291cmNlQXQoc3QsIGVuZFgsIGVuZFkpID49IDI0KSB7XHJcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcclxuICAgICAgICB0aGlzLm1hcmtHcmlwSGludERvbmUoKTtcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICBuZXcgTm90aWNlKCflt7Lkv53mjIHljp/lvaLmgIHvvJrmi5bkvY/pnaLmnb/vvIzlgZzliLDlupXmoI/jgIHkvqfmoI/nrYnokL3ngrknKTtcclxuICAgICAgfVxyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBhd2FpdCB0aGlzLm1pZ3JhdGUoem9uZS5raW5kKTtcclxuICAgIHRoaXMubWFya0dyaXBIaW50RG9uZSgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOadvuaJi+eCueemu+inpuWPkeeJqeefqeW9oueahOi3neemu++8iOS4juaLluWKqOS4reWQjOS4gOWPo+W+hO+8iSAqL1xyXG4gIHByaXZhdGUgb3V0c2lkZVNvdXJjZUF0KHN0OiBOb25OdWxsYWJsZTxIb3N0TWFuYWdlclsnZHJhZyddPiwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiBudW1iZXIge1xyXG4gICAgY29uc3QgciA9IHN0LnNvdXJjZVJlY3Q7XHJcbiAgICBpZiAoIXIpIHJldHVybiBNYXRoLmh5cG90KHggLSBzdC5zdGFydFgsIHkgLSBzdC5zdGFydFkpO1xyXG4gICAgY29uc3Qgb3ggPSB4IDwgci5sZWZ0ID8gci5sZWZ0IC0geCA6IHggPiByLnJpZ2h0ID8geCAtIHIucmlnaHQgOiAwO1xyXG4gICAgY29uc3Qgb3kgPSB5IDwgci50b3AgPyByLnRvcCAtIHkgOiB5ID4gci5ib3R0b20gPyB5IC0gci5ib3R0b20gOiAwO1xyXG4gICAgcmV0dXJuIE1hdGguaHlwb3Qob3gsIG95KTtcclxuICB9XHJcblxyXG4gIC8qKiDnqbrnmb3lpITnmoTjgIzmta7nqpcgwrcg5p2+5omL44CN6JC954K56IO25ZuK77ya5Y+q5Zyo57yp55Wl5b2i5oCB5ouW5Ye66Kem5Y+R54mp5ZCO5Ye6546wICovXHJcbiAgcHJpdmF0ZSBzaG93QmxhbmtIaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5ibGFua0hpbnRFbD8uaXNDb25uZWN0ZWQpIHtcclxuICAgICAgdGhpcy5wb3NpdGlvbkhpbnRFbCh0aGlzLmJsYW5rSGludEVsLCB4LCB5KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgaGludC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLWhpbnQgYnotaG9tZS1ibGFuay1oaW50JztcclxuICAgIGhpbnQuYXBwZW5kQ2hpbGQodGhpcy5kcm9wUGlsbCgnZmxvYXQnLCBmYWxzZSwgZmFsc2UpKTtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaGludCk7XHJcbiAgICB0aGlzLmJsYW5rSGludEVsID0gaGludDtcclxuICAgIHRoaXMucG9zaXRpb25IaW50RWwoaGludCwgeCwgeSk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsZWFyQmxhbmtIaW50KCk6IHZvaWQge1xyXG4gICAgdGhpcy5ibGFua0hpbnRFbD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmJsYW5rSGludEVsID0gbnVsbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcG9zaXRpb25IaW50RWwoZWw6IEhUTUxFbGVtZW50LCB4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xyXG4gICAgZWwuc3R5bGUubGVmdCA9IGAke3h9cHhgO1xyXG4gICAgZWwuc3R5bGUudG9wID0gYCR7eSAtIDM0fXB4YDtcclxuICAgIGVsLnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgLTEwMCUpJztcclxuICB9XHJcblxyXG4gIC8qKiDotbfmiYvph4/kuIDmrKHlkITokL3ngrnnn6nlvaLkuI7op4blj6PlsLrlr7jvvJtyZXNpemUg5pe257yT5a2Y5aSx5pWI77yMbW92ZSDluKfkuI3lho3pgJDmrKEgZ2V0Qm91bmRpbmdDbGllbnRSZWN0ICovXHJcbiAgcHJpdmF0ZSBlbnN1cmVEcmFnUmVjdHMoKTogTm9uTnVsbGFibGU8SG9zdE1hbmFnZXJbJ2RyYWdSZWN0cyddPiB7XHJcbiAgICBpZiAodGhpcy5kcmFnUmVjdHMpIHJldHVybiB0aGlzLmRyYWdSZWN0cztcclxuICAgIGNvbnN0IHEgPSAoc2VsOiBzdHJpbmcpOiBIVE1MRWxlbWVudCB8IG51bGwgPT4gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihzZWwpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xyXG4gICAgICBpZiAoIWVsIHx8ICFlbC5pc0Nvbm5lY3RlZCkgcmV0dXJuIG51bGw7XHJcbiAgICAgIGNvbnN0IHIgPSBlbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XHJcbiAgICAgIHJldHVybiByO1xyXG4gICAgfTtcclxuICAgIHRoaXMuZHJhZ1JlY3RzID0ge1xyXG4gICAgICB2dzogd2luZG93LmlubmVyV2lkdGgsXHJcbiAgICAgIHZoOiB3aW5kb3cuaW5uZXJIZWlnaHQsXHJcbiAgICAgIHN0YXR1czogcmVjdE9mKHEoJy5zdGF0dXMtYmFyJykpLFxyXG4gICAgICBsZWZ0OiByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKSxcclxuICAgICAgcmlnaHQ6IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSxcclxuICAgICAgbGVmdFBhbmU6IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0IC53b3Jrc3BhY2UtdGFiLWNvbnRhaW5lcicpKSxcclxuICAgICAgcmlnaHRQYW5lOiByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtcmlnaHQtc3BsaXQgLndvcmtzcGFjZS10YWItY29udGFpbmVyJykpLFxyXG4gICAgICByaWJib246IHJlY3RPZihxKCcud29ya3NwYWNlLXJpYmJvbi5tb2QtbGVmdCcpKSxcclxuICAgICAgdGFiYmFyOiByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpXHJcbiAgICAgICAgPz8gcmVjdE9mKHEoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSksXHJcbiAgICB9O1xyXG4gICAgcmV0dXJuIHRoaXMuZHJhZ1JlY3RzO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMiee8k+WtmOWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXHJcbiAgcHJpdmF0ZSBoaXRUZXN0KHg6IG51bWJlciwgeTogbnVtYmVyKTogRHJvcFpvbmUgfCBudWxsIHtcclxuICAgIGNvbnN0IGMgPSB0aGlzLmVuc3VyZURyYWdSZWN0cygpO1xyXG4gICAgY29uc3Qgd2l0aGluID0gKHI6IERPTVJlY3QgfCBudWxsKTogYm9vbGVhbiA9PiAhIXIgJiYgeCA+PSByLmxlZnQgJiYgeCA8PSByLnJpZ2h0ICYmIHkgPj0gci50b3AgJiYgeSA8PSByLmJvdHRvbTtcclxuXHJcbiAgICBpZiAod2l0aGluKGMuc3RhdHVzKSkgcmV0dXJuIHsga2luZDogJ3N0YXR1c2JhcicsIHJlY3Q6IGMuc3RhdHVzISB9O1xyXG5cclxuICAgIC8vIOeql+WPo+acgOmhtui+uSA9IOeBteWKqOWym++8iOWFiOS6juagh+etvuadoe+8muagh+etvuadoeS5n+i0tOedgOmhtui+ue+8iVxyXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcclxuXHJcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhYy5sZWZ0ICYmIGMubGVmdC53aWR0aCA+IDQwO1xyXG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFjLnJpZ2h0ICYmIGMucmlnaHQud2lkdGggPiA0MDtcclxuXHJcbiAgICAvLyDkvqfmoI/lhbPnnYDml7bvvIznqpflj6PmnIDlt6Yv5pyA5Y+zIDZweCDmmK/lkLjpmYTljLrvvJvlho3lvoDph4zmiY3mmK/lm77moIfljLpcclxuICAgIGlmICh4IDw9IDYgJiYgIWxlZnRPcGVuKSByZXR1cm4geyBraW5kOiAnZWRnZS1sZWZ0JyB9O1xyXG4gICAgaWYgKHggPj0gYy52dyAtIDYgJiYgIXJpZ2h0T3BlbikgcmV0dXJuIHsga2luZDogJ2VkZ2UtcmlnaHQnIH07XHJcblxyXG4gICAgaWYgKHdpdGhpbihjLnJpYmJvbikgJiYgYy5yaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IGMucmliYm9uISB9O1xyXG5cclxuICAgIC8vIOiQveeCueWvuem9kOS+p+agj+WPr+aUvumdouadv+eahOmCo+Wdl++8iOagh+etvuadoeS7peS4i+OAgeeKtuaAgeagj+S7peS4iu+8ie+8jOWSjOWOn+WeiyBkeiDnmoQgMzYuOCAvIDI2Ljgg5ZCM5Y+j5b6EXHJcbiAgICBpZiAod2l0aGluKGMubGVmdFBhbmUpICYmIGxlZnRPcGVuKSByZXR1cm4geyBraW5kOiAnbGVmdCcsIHJlY3Q6IGMubGVmdFBhbmUhIH07XHJcbiAgICBpZiAod2l0aGluKGMucmlnaHRQYW5lKSAmJiByaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdyaWdodCcsIHJlY3Q6IGMucmlnaHRQYW5lISB9O1xyXG5cclxuICAgIGlmICh3aXRoaW4oYy50YWJiYXIpKSB7XHJcbiAgICAgIC8vIOagh+etvuadoeWPs+err+mCo+S4gOautSA9IOWPs+S4iuinkuWbvuagh+WMuu+8m+WFtuS9mSA9IOagh+etvumhtVxyXG4gICAgICBpZiAoYy50YWJiYXIgJiYgeCA+PSBjLnRhYmJhci5yaWdodCAtIDE0MCkgcmV0dXJuIHsga2luZDogJ2hlYWRlcicsIHJlY3Q6IGMudGFiYmFyIH07XHJcbiAgICAgIHJldHVybiB7IGtpbmQ6ICd0YWInLCByZWN0OiBjLnRhYmJhciA/PyB1bmRlZmluZWQgfTtcclxuICAgIH1cclxuXHJcbiAgICBpZiAoeSA+PSBjLnZoIC0gNzIpIHJldHVybiB7IGtpbmQ6ICdib3R0b20nIH07XHJcblxyXG4gICAgcmV0dXJuIHsga2luZDogJ2Zsb2F0JyB9O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzZXRab25lKHpvbmU6IERyb3Bab25lIHwgbnVsbCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIHRoaXMuY2xlYXJab25lKCk7XHJcbiAgICAvLyDmjIfpkojkuI3lnKjku7vkvZXokL3ngrnml7YgaGl0VGVzdCDnu5kgZmxvYXTvvJrpgqPmmK/jgIzkuI3liqjjgI3vvIzkuI3mmK/kuIDnp43okL3ngrlcclxuICAgIHRoaXMuem9uZSA9IHpvbmUgJiYgem9uZS5raW5kICE9PSAnZmxvYXQnID8gem9uZSA6IG51bGw7XHJcbiAgICBpZiAoIXRoaXMuem9uZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5jbGVhckJsYW5rSGludCgpO1xyXG4gICAgem9uZSA9IHRoaXMuem9uZTtcclxuICAgIC8vIOaVtOeql+WOi+S4gOWxgua3oeWiqO+8jOiQveeCueaJjeWDj+S7juW3peS9nOWMuumHjOa1ruWHuuadpe+8iOWOn+WeiyAuZGwtd2FzaO+8iVxyXG4gICAgY29uc3Qgd2FzaCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgd2FzaC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLXdhc2gnO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZCh3YXNoKTtcclxuICAgIHRoaXMuZHJvcFdhc2hFbCA9IHdhc2g7XHJcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gd2FzaC5jbGFzc0xpc3QuYWRkKCdvbicpKTtcclxuICAgIGlmICh6b25lLnJlY3QpIHtcclxuICAgICAgY29uc3QgciA9IHpvbmUucmVjdDtcclxuICAgICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC16b25lJztcclxuICAgICAgbGF5ZXIuc3R5bGUubGVmdCA9IGAke3IubGVmdH1weGA7XHJcbiAgICAgIGxheWVyLnN0eWxlLnRvcCA9IGAke3IudG9wfXB4YDtcclxuICAgICAgbGF5ZXIuc3R5bGUud2lkdGggPSBgJHtyLndpZHRofXB4YDtcclxuICAgICAgbGF5ZXIuc3R5bGUuaGVpZ2h0ID0gYCR7ci5oZWlnaHR9cHhgO1xyXG4gICAgICAvLyDkvqfmoI/okL3ngrnotLTnnYDnqpflj6PovrnvvIzmlrnop5LvvJvlhbbkvZnokL3ngrnot5/pnaLmnb/lnIbop5JcclxuICAgICAgaWYgKHpvbmUua2luZCA9PT0gJ2xlZnQnIHx8IHpvbmUua2luZCA9PT0gJ3JpZ2h0JykgbGF5ZXIuc3R5bGUuYm9yZGVyUmFkaXVzID0gJzAnO1xyXG4gICAgICBjb25zdCBmaWxsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICAgIGZpbGwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1maWxsJztcclxuICAgICAgY29uc3Qgc3ZnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKCdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZycsICdzdmcnKTtcclxuICAgICAgc3ZnLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnYnotaG9tZS1kcm9wLXN2ZycpO1xyXG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCd2aWV3Qm94JywgYDAgMCAke01hdGgubWF4KDIsIE1hdGgucm91bmQoci53aWR0aCkpfSAke01hdGgubWF4KDIsIE1hdGgucm91bmQoci5oZWlnaHQpKX1gKTtcclxuICAgICAgc3ZnLnNldEF0dHJpYnV0ZSgncHJlc2VydmVBc3BlY3RSYXRpbycsICdub25lJyk7XHJcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTtcclxuICAgICAgY29uc3QgcGF0aCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUygnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnLCAncGF0aCcpO1xyXG4gICAgICBwYXRoLnNldEF0dHJpYnV0ZSgnZCcsIGBNMSAxIEgke01hdGgubWF4KDIsIE1hdGgucm91bmQoci53aWR0aCkgLSAxKX0gViR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLmhlaWdodCkgLSAxKX0gSDEgWmApO1xyXG4gICAgICBzdmcuYXBwZW5kQ2hpbGQocGF0aCk7XHJcbiAgICAgIGxheWVyLmFwcGVuZChmaWxsLCBzdmcpO1xyXG4gICAgICAvLyDpq5jmoI/kvY3vvIjkvqfmoI/vvInmiorog7blm4rmlL7lnKjmraPkuK3vvJvmoIfnrb7mnaHov5nnsbvoloTmnaHkuI3loZ7vvIzog7blm4rot5/nnYDmjIfpkojotbBcclxuICAgICAgY29uc3QgbmFycm93ID0gci53aWR0aCA8IDEyMCB8fCByLmhlaWdodCA8IDY0O1xyXG4gICAgICBpZiAoci5oZWlnaHQgPj0gMjAwKSBsYXllci5hcHBlbmRDaGlsZCh0aGlzLmRyb3BQaWxsKHpvbmUua2luZCwgdHJ1ZSwgbmFycm93KSk7XHJcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xyXG4gICAgICB0aGlzLmRyb3BFbCA9IGxheWVyO1xyXG4gICAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gbGF5ZXIuY2xhc3NMaXN0LmFkZCgnb24nKSk7XHJcbiAgICB9XHJcbiAgICBpZiAoIXpvbmUucmVjdCB8fCB6b25lLnJlY3QuaGVpZ2h0IDwgMjAwKSB7XHJcbiAgICAgIGNvbnN0IGhpbnQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgICAgaGludC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLWhpbnQnO1xyXG4gICAgICBjb25zdCBuYXJyb3cgPSAhIXpvbmUucmVjdCAmJiAoem9uZS5yZWN0LndpZHRoIDwgMTIwIHx8IHpvbmUucmVjdC5oZWlnaHQgPCA2NCk7XHJcbiAgICAgIGhpbnQuYXBwZW5kQ2hpbGQodGhpcy5kcm9wUGlsbCh6b25lLmtpbmQsIGZhbHNlLCBuYXJyb3cpKTtcclxuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcclxuICAgICAgdGhpcy5kcm9wSGludEVsID0gaGludDtcclxuICAgICAgdGhpcy5wb3NpdGlvbkhpbnQoeCwgeSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGRyb3BQaWxsKGtpbmQ6IEhvc3RLaW5kLCBjZW50ZXJlZDogYm9vbGVhbiwgZG90ID0gZmFsc2UpOiBIVE1MRWxlbWVudCB7XHJcbiAgICBjb25zdCBwaWxsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBwaWxsLmNsYXNzTmFtZSA9IGBiei1ob21lLWRyb3AtcGlsbCR7Y2VudGVyZWQgPyAnIGJ6LWhvbWUtZHJvcC1waWxsLS1jZW50ZXInIDogJyd9JHtkb3QgPyAnIGJ6LWhvbWUtZHJvcC1waWxsLS1kb3QnIDogJyd9YDtcclxuICAgIGNvbnN0IGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1pYyc7XHJcbiAgICBpYy5pbm5lckhUTUwgPSBmb3JtSWNvbkh0bWwoa2luZCwgZG90ID8gMTUgOiAxNCk7XHJcbiAgICBwaWxsLmFwcGVuZENoaWxkKGljKTtcclxuICAgIGlmIChkb3QpIHJldHVybiBwaWxsO1xyXG4gICAgY29uc3QgdHh0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgdHh0LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtdHh0JztcclxuICAgIGNvbnN0IG5hbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBuYW1lLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtbmFtZSc7XHJcbiAgICBuYW1lLnRleHRDb250ZW50ID0gS0lORF9OQU1FW2tpbmRdO1xyXG4gICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgc3ViLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3Atc3ViJztcclxuICAgIHN1Yi50ZXh0Q29udGVudCA9ICfmnb7miYvlgZzpnaAnO1xyXG4gICAgdHh0LmFwcGVuZChuYW1lLCBzdWIpO1xyXG4gICAgcGlsbC5hcHBlbmRDaGlsZCh0eHQpO1xyXG4gICAgcmV0dXJuIHBpbGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHBvc2l0aW9uSGludCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xyXG4gICAgY29uc3QgaGludCA9IHRoaXMuZHJvcEhpbnRFbDtcclxuICAgIGlmICghaGludCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgem9uZSA9IHRoaXMuem9uZTtcclxuICAgIGlmICghem9uZSkgcmV0dXJuO1xyXG4gICAgaWYgKHpvbmUua2luZCA9PT0gJ2JvdHRvbScpIHtcclxuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XHJcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7d2luZG93LmlubmVySGVpZ2h0IC0gMTE2fXB4YDtcclxuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC01MCUsIC0xMDAlKSc7XHJcbiAgICB9IGVsc2UgaWYgKHpvbmUua2luZCA9PT0gJ2lzbGFuZCcpIHtcclxuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XHJcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gJzE2cHgnO1xyXG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgMCknO1xyXG4gICAgfSBlbHNlIGlmICh6b25lLmtpbmQgPT09ICdlZGdlLWxlZnQnKSB7XHJcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9ICcxOHB4JztcclxuICAgICAgaGludC5zdHlsZS50b3AgPSAnNTAlJztcclxuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKDAsIC01MCUpJztcclxuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnZWRnZS1yaWdodCcpIHtcclxuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gYCR7d2luZG93LmlubmVyV2lkdGggLSAxOH1weGA7XHJcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gJzUwJSc7XHJcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtMTAwJSwgLTUwJSknO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gYCR7eH1weGA7XHJcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7eSAtIDM0fXB4YDtcclxuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC01MCUsIC0xMDAlKSc7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsZWFyWm9uZSgpOiB2b2lkIHtcclxuICAgIHRoaXMuem9uZSA9IG51bGw7XHJcbiAgICB0aGlzLmRyb3BFbD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmRyb3BFbCA9IG51bGw7XHJcbiAgICB0aGlzLmRyb3BXYXNoRWw/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5kcm9wV2FzaEVsID0gbnVsbDtcclxuICAgIHRoaXMuZHJvcEhpbnRFbD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmRyb3BIaW50RWwgPSBudWxsO1xyXG4gICAgZm9yIChjb25zdCBlbCBvZiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcuYnotaG9tZS1kcm9wLXRhcmdldCcpKSB7XHJcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qKiDmi5bliqjnurjniYcvZ2hvc3Qg5LiK55qE5paH5qGI77ya55So5b2T5YmN5Ymv5pys5ZCN77yM57y655yB5Zue6YCA44CM6Z2i5p2/IMK3IOaLluWIsOiQveeCueWBnOmdoOOAjSAqL1xyXG4gIHByaXZhdGUgZ2hvc3RMYWJlbCgpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcclxuICAgIHJldHVybiBuYW1lICYmIG5hbWUudHJpbSgpICYmIG5hbWUgIT09ICfkuLvpnaLmnb8nID8gbmFtZSA6ICfpnaLmnb8nO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzaG93R2hvc3QoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5naG9zdCkge1xyXG4gICAgICBjb25zdCBnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICAgIGcuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdCc7XHJcbiAgICAgIGNvbnN0IGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LWljJztcclxuICAgICAgc2V0SWNvbihpYywgJ2xheW91dC1ncmlkJyk7XHJcbiAgICAgIGNvbnN0IHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICAgIHQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC10aXRsZSc7XHJcbiAgICAgIHQudGV4dENvbnRlbnQgPSB0aGlzLmdob3N0TGFiZWwoKTtcclxuICAgICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC1zdWInO1xyXG4gICAgICBzdWIudGV4dENvbnRlbnQgPSAn5ouW5Yiw6JC954K55YGc6Z2gJztcclxuICAgICAgZy5hcHBlbmQoaWMsIHQsIHN1Yik7XHJcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZyk7XHJcbiAgICAgIHRoaXMuZ2hvc3QgPSBnO1xyXG4gICAgfVxyXG4gICAgdGhpcy5naG9zdC5zdHlsZS5sZWZ0ID0gYCR7eCArIDE0fXB4YDtcclxuICAgIHRoaXMuZ2hvc3Quc3R5bGUudG9wID0gYCR7eSArIDE0fXB4YDtcclxuICAgIHRoaXMuZ2hvc3Quc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xlYXJHaG9zdCgpOiB2b2lkIHtcclxuICAgIHRoaXMuZ2hvc3Q/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5naG9zdCA9IG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDov4Hnp7sgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgLyoqIOWPs+agj+S4i+aLiSAvIOWPs+mUruiPnOWNleeUqO+8muWFrOW8gOeahOW9ouaAgei/geenu+WFpeWPoyAqL1xyXG4gIHBsYWNlKGtpbmQ6IEhvc3RLaW5kKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICAvLyDnp7vliqjnq6/msqHmnIkgcmliYm9uL+eKtuaAgeagj+etieWOn+eUn+Wuv+S4u++8jOWRveS7pOihjOWIh+i/h+WOu+S8muWDj+mdouadv+a2iOWkse+8m+iQveWIsOa1rueql1xyXG4gICAgaWYgKFBsYXRmb3JtLmlzTW9iaWxlICYmICFbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10uaW5jbHVkZXMoa2luZCkpIGtpbmQgPSAnZmxvYXQnO1xyXG4gICAgcmV0dXJuIHRoaXMubWlncmF0ZShraW5kKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgbWlncmF0ZShraW5kOiBIb3N0S2luZCwgZnJvbURyb3AgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgLy8g5Y6f5Z6LIHNldEZvcm0g5a+55ZCM5LiA5b2i5oCB55u05o6l6L+U5Zue77ya5LiN6YeN5bu644CB5LiN6YeN5pKt5YWl5Zy6XHJcbiAgICBpZiAoa2luZCA9PT0gdGhpcy5raW5kICYmIHRoaXMuaXNWaXNpYmxlKCkpIHJldHVybjtcclxuICAgIC8vIOe8qeeVpeW9ouaAge+8iOi0tOi+uS/lupXmoI8v5bKb77yJ5rKh5pyJ5Y+v6KeB6Z2i5p2/77yMcm9vdCDlj6/og73ov5jkuI3lrZjlnKjvvJvlhYjpgKDlh7rmnaXlho3mkKxcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICBjb25zdCBvd25lciA9IHRoaXMub3duZXJPZihyb290KTtcclxuICAgIGNvbnN0IG9sZFBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGNvbnN0IG9sZFJlY3QgPSBvd25lciAmJiBvbGRQYW5lbCA/IG9sZFBhbmVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpIDogbnVsbDtcclxuICAgIGNvbnN0IG9sZFJhZGl1cyA9IG9sZFBhbmVsID8gZ2V0Q29tcHV0ZWRTdHlsZShvbGRQYW5lbCkuYm9yZGVyUmFkaXVzIDogJzE4cHgnO1xyXG4gICAgY29uc3Qgb2xkTGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XHJcbiAgICBzd2l0Y2ggKGtpbmQpIHtcclxuICAgICAgY2FzZSAnbGVmdCc6XHJcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcclxuICAgICAgICBhd2FpdCB0aGlzLm9wZW5TaWRlKGtpbmQpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICd0YWInOlxyXG4gICAgICAgIGF3YWl0IHRoaXMub3BlblRhYigpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdib3R0b20nOlxyXG4gICAgICAgIHRoaXMubW91bnRCb3R0b20oKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAnaXNsYW5kJzpcclxuICAgICAgICB0aGlzLm1vdW50SXNsYW5kKCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XHJcbiAgICAgICAgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAnZWRnZS1yaWdodCc6XHJcbiAgICAgICAgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ3JpYmJvbic6XHJcbiAgICAgICAgdGhpcy5tb3VudFJpYmJvbkVudHJ5KCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ3N0YXR1c2Jhcic6XHJcbiAgICAgICAgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ2hlYWRlcic6XHJcbiAgICAgICAgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGRlZmF1bHQ6XHJcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcclxuICAgIH1cclxuICAgIC8vIOe8qeeVpeW9ouaAgeeahOWFpeWcuuWKqOWcqOinpuWPkeeJqeacrOi6q++8iGRvY2tSaXNlIC8gaXNsYW5kRHJvcCAvIHJhaWxJbiAvIHNwb3RQdWxzZe+8ie+8jFxyXG4gICAgLy8g6Z2i5p2/5LiO5by55bGC6Ieq5bex5LiN5YGa5L2N56e74oCU4oCU5LiO5Y6f5Z6L5LiA6Ie044CCXHJcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgfHwga2luZCA9PT0gJ2lzbGFuZCcgfHwga2luZCA9PT0gJ2VkZ2UtbGVmdCcgfHwga2luZCA9PT0gJ2VkZ2UtcmlnaHQnXHJcbiAgICAgIHx8IGtpbmQgPT09ICdyaWJib24nIHx8IGtpbmQgPT09ICdzdGF0dXNiYXInIHx8IGtpbmQgPT09ICdoZWFkZXInKSB7XHJcbiAgICAgIHRoaXMuZW50ZXIoa2luZCk7XHJcbiAgICB9XHJcbiAgICAvLyDlhoXlrrnlt7Lnu4/mjILliLDmlrDlrr/kuLvlkI7lho3lhbPml6fnmoTljp/nlJ/pobXvvJpvbkNsb3NlIOmHjCBjb250YWlucyhyb290KSDkuLrlgYfvvIxcclxuICAgIC8vIOS4jeS8muaKiuWImuaQrOi1sOeahOmdouadv+WPiOaUtuWbnuWvhOWtmOaKveWxieOAglxyXG4gICAgY29uc3Qgbm93TGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XHJcbiAgICBpZiAob2xkTGVhZiAmJiBvbGRMZWFmICE9PSBub3dMZWFmKSBvbGRMZWFmLmRldGFjaCgpO1xyXG4gICAgY29uc3QgbmV3UGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xyXG4gICAgaWYgKCFmcm9tRHJvcCAmJiBvbGRSZWN0ICYmIG9sZFJlY3Qud2lkdGggPiAwICYmIG5ld1BhbmVsKSB0aGlzLnBsYXlNb3JwaChvbGRSZWN0LCBvbGRSYWRpdXMsIG5ld1BhbmVsLCBraW5kKTtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOaNouW9ouaAgeWKqOaViO+8mue6uOeJhyArIOW+ruenu+WFpeWcuiA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBwcml2YXRlIHBsYXlNb3JwaChmcm9tOiBET01SZWN0LCByYWRpdXM6IHN0cmluZywgcGFuZWw6IEhUTUxFbGVtZW50LCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgY29uc3QgdG9rZW4gPSArK3RoaXMubW9ycGhUb2tlbjtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgLy8g55u05o6l5omT5byA5pe25oyC5LiK55qE5YWl5Zy65Yqo55S75q+UIC0tcmV2ZWFsIOabtOWFt+S9k++8jOWFiOaRmOaOie+8jOWQpuWImeW+ruenu+S4jeS8muaSreaUvlxyXG4gICAgaWYgKHJvb3QpIHtcclxuICAgICAgZm9yIChjb25zdCBjbHMgb2YgQXJyYXkuZnJvbShyb290LmNsYXNzTGlzdCkpIHtcclxuICAgICAgICBpZiAoY2xzLnN0YXJ0c1dpdGgoJ2J6LWhvbWUtaG9zdC0tZW50ZXItJykpIHJvb3QuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICBwYW5lbC5jbGFzc0xpc3QuYWRkKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XHJcbiAgICAvLyDlh4/lsJHliqjmlYjvvJrkuI3nurjniYfjgIHkuI3kvY3np7vvvIznm7TmjqXkuq7lh7rnm67moIfpnaLmnb9cclxuICAgIGlmICh0aGlzLnBsdWdpbi5lZmZlY3RpdmVNb3Rpb24gPT09ICdvZmYnKSB7XHJcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcclxuICAgICAgdGhpcy5yZXZlYWxQYW5lbChwYW5lbCwga2luZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IHRvID0gcGFuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICBpZiAodG8ud2lkdGggPCAyIHx8IHRvLmhlaWdodCA8IDIpIHtcclxuICAgICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0td2FpdGluZycpO1xyXG4gICAgICB0aGlzLnJldmVhbFBhbmVsKHBhbmVsLCBraW5kKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5tb3JwaEVsPy5yZW1vdmUoKTtcclxuICAgIGNvbnN0IGdob3N0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBnaG9zdC5jbGFzc05hbWUgPSAnYnotaG9tZS1tb3Rpb24tZ2hvc3QnO1xyXG4gICAgLy8g57q454mH5Zu65a6aIDAsMO+8jOWuvemrmOWPliBmcm9tIOWwuuWvuO+8m+WPquWKqOeUuyB0cmFuc2Zvcm06IHRyYW5zbGF0ZSArIHNjYWxl77yMb3JpZ2luIOW3puS4ilxyXG4gICAgZ2hvc3Quc3R5bGUubGVmdCA9ICcwcHgnO1xyXG4gICAgZ2hvc3Quc3R5bGUudG9wID0gJzBweCc7XHJcbiAgICBnaG9zdC5zdHlsZS53aWR0aCA9IGAke01hdGgucm91bmQoZnJvbS53aWR0aCl9cHhgO1xyXG4gICAgZ2hvc3Quc3R5bGUuaGVpZ2h0ID0gYCR7TWF0aC5yb3VuZChmcm9tLmhlaWdodCl9cHhgO1xyXG4gICAgZ2hvc3Quc3R5bGUudHJhbnNmb3JtT3JpZ2luID0gJ3RvcCBsZWZ0JztcclxuICAgIGdob3N0LnN0eWxlLmJvcmRlclJhZGl1cyA9IHJhZGl1cztcclxuICAgIGdob3N0LmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctZ3JpcFwiPjwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctYnJhbmRcIj4ke2JyYW5kSHRtbCgxOCl9PC9zcGFuPmBcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWxhYmVsXCI+JHt0aGlzLmdob3N0TGFiZWwoKX08L3NwYW4+YDtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZ2hvc3QpO1xyXG4gICAgdGhpcy5tb3JwaEVsID0gZ2hvc3Q7XHJcblxyXG4gICAgY29uc3QgdG9SYWRpdXMgPSBnZXRDb21wdXRlZFN0eWxlKHBhbmVsKS5ib3JkZXJSYWRpdXM7XHJcbiAgICBjb25zdCBzeCA9IGZyb20ud2lkdGggPiAwID8gdG8ud2lkdGggLyBmcm9tLndpZHRoIDogMTtcclxuICAgIGNvbnN0IHN5ID0gZnJvbS5oZWlnaHQgPiAwID8gdG8uaGVpZ2h0IC8gZnJvbS5oZWlnaHQgOiAxO1xyXG4gICAgLy8g5ZyG6KeS5LiN6L+bIHRyYW5zZm9ybS/luIPlsYDliqjnlLvvvJrkuqTnurjniYfoh6rouqvnmoTlnIbop5Lov4fmuKHvvIzkuI7nurjniYfliqjnlLvlubbooYxcclxuICAgIGdob3N0LnN0eWxlLnRyYW5zaXRpb24gPSAnYm9yZGVyLXJhZGl1cyB2YXIoLS1iemhtLWR1ci0zLCAzMjBtcykgdmFyKC0tYnpobS1lYXNlLW91dCwgY3ViaWMtYmV6aWVyKC4yMiwuOCwuMjQsMSkpJztcclxuICAgIGdob3N0LnN0eWxlLmJvcmRlclJhZGl1cyA9IHRvUmFkaXVzO1xyXG4gICAgZ2hvc3Quc3R5bGUud2lsbENoYW5nZSA9ICd0cmFuc2Zvcm0nO1xyXG4gICAgY29uc3QgZHVyYXRpb24gPSB0aGlzLnBsdWdpbi5lZmZlY3RpdmVNb3Rpb24gPT09ICdsaXRlJyA/IDIwMCA6IDMyMDtcclxuICAgIGNvbnN0IGEgPSBnaG9zdC5hbmltYXRlKFtcclxuICAgICAgeyB0cmFuc2Zvcm06IGB0cmFuc2xhdGUoJHtmcm9tLmxlZnR9cHgsICR7ZnJvbS50b3B9cHgpIHNjYWxlKDEsIDEpYCB9LFxyXG4gICAgICB7IHRyYW5zZm9ybTogYHRyYW5zbGF0ZSgke3RvLmxlZnR9cHgsICR7dG8udG9wfXB4KSBzY2FsZSgke3N4fSwgJHtzeX0pYCB9LFxyXG4gICAgXSwgeyBkdXJhdGlvbiwgZWFzaW5nOiAnY3ViaWMtYmV6aWVyKC4yMiwuOCwuMjQsMSknLCBmaWxsOiAnZm9yd2FyZHMnIH0pO1xyXG4gICAgbGV0IGxhbmRlZCA9IGZhbHNlO1xyXG4gICAgY29uc3QgbGFuZCA9ICgpOiB2b2lkID0+IHtcclxuICAgICAgaWYgKGxhbmRlZCB8fCB0b2tlbiAhPT0gdGhpcy5tb3JwaFRva2VuKSByZXR1cm47XHJcbiAgICAgIGxhbmRlZCA9IHRydWU7XHJcbiAgICAgIGdob3N0LnN0eWxlLndpbGxDaGFuZ2UgPSAnJztcclxuICAgICAgZ2hvc3QucmVtb3ZlKCk7XHJcbiAgICAgIGlmICh0aGlzLm1vcnBoRWwgPT09IGdob3N0KSB0aGlzLm1vcnBoRWwgPSBudWxsO1xyXG4gICAgICBwYW5lbC5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XHJcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xyXG4gICAgfTtcclxuICAgIGEub25maW5pc2ggPSBsYW5kO1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQobGFuZCwgZHVyYXRpb24gKyAzODApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZXZlYWxQYW5lbChwYW5lbDogSFRNTEVsZW1lbnQsIGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICBwYW5lbC5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XHJcbiAgICAvLyDlh4/lsJHliqjmlYjvvJrlj6rkuq7lh7rmnaXvvIzkuI3lgZrmlrnlkJHlvq7np7tcclxuICAgIGlmICh0aGlzLnBsdWdpbi5lZmZlY3RpdmVNb3Rpb24gPT09ICdvZmYnKSByZXR1cm47XHJcbiAgICBjb25zdCBkaXI6IFJlY29yZDxzdHJpbmcsIFtudW1iZXIsIG51bWJlcl0+ID0ge1xyXG4gICAgICBsZWZ0OiBbLTYsIDBdLCByaWdodDogWzYsIDBdLCB0YWI6IFswLCA4XSwgYm90dG9tOiBbMCwgOF0sIGlzbGFuZDogWzAsIC04XSxcclxuICAgICAgJ2VkZ2UtbGVmdCc6IFstNiwgMF0sICdlZGdlLXJpZ2h0JzogWzYsIDBdLCByaWJib246IFstNiwgMF0sIHN0YXR1c2JhcjogWzAsIDhdLCBoZWFkZXI6IFswLCAtOF0sIGZsb2F0OiBbMCwgOF0sXHJcbiAgICB9O1xyXG4gICAgY29uc3QgZCA9IGRpcltraW5kXSB8fCBbMCwgOF07XHJcbiAgICBwYW5lbC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1yeCcsIGAke2RbMF19cHhgKTtcclxuICAgIHBhbmVsLnN0eWxlLnNldFByb3BlcnR5KCctLXJ5JywgYCR7ZFsxXX1weGApO1xyXG4gICAgcGFuZWwuY2xhc3NMaXN0LmFkZCgnYnpobS1wYW5lbC0tcmV2ZWFsJyk7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXJldmVhbCcpO1xyXG4gICAgICBwYW5lbC5zdHlsZS5yZW1vdmVQcm9wZXJ0eSgnLS1yeCcpO1xyXG4gICAgICBwYW5lbC5zdHlsZS5yZW1vdmVQcm9wZXJ0eSgnLS1yeScpO1xyXG4gICAgfSwgMzQwKTtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOaMgeS5heWMliA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBwcml2YXRlIHBlcnNpc3QoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xyXG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcclxuICAgICAgY29uc3QgZGF0YTogSG9zdERhdGEgPSB7IGtpbmQ6IHRoaXMua2luZCwgZmxvYXQ6IHRoaXMuZmxvYXRQb3MsIGZsb2F0U2l6ZTogdGhpcy5mbG9hdFNpemUgfTtcclxuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCBkYXRhKTtcclxuICAgIH0sIDI1MCk7XHJcbiAgfVxyXG5cclxuICAvKiog5YiHIHRhYiDml7bmiorjgIzlj7PkuIrop5Llm77moIfjgI3ooaXliLDmlrDnmoTmv4DmtLvop4blm74gKi9cclxuICBvbkFjdGl2ZUxlYWZDaGFuZ2UoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5raW5kID09PSAnaGVhZGVyJykgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5Yig6Zmk5pW05Lu95Ymv5pys77ya5YWI5YWz5o6J5a6D6Ieq5bex55qE5Y6f55Sf6aG177yM5YaN5pGY5a6/5Li7ICovXHJcbiAgZGVzdHJveSgpOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKHRoaXMudmlld1R5cGUpIGFzIFdvcmtzcGFjZUxlYWZbXSkge1xyXG4gICAgICBsZWFmLmRldGFjaCgpO1xyXG4gICAgfVxyXG4gICAgdGhpcy5kaXNwb3NlKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5o+S5Lu25Y246L2977ya5pGY5o6J5omA5pyJ6Ieq57uY5a6/5Li7ICovXHJcbiAgZGlzcG9zZSgpOiB2b2lkIHtcclxuICAgIHRoaXMuZGlzcG9zZWQgPSB0cnVlO1xyXG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB7XHJcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xyXG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XHJcbiAgICB9XHJcbiAgICBpZiAodGhpcy5ncmlwSGludFRpbWVyKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZ3JpcEhpbnRUaW1lcik7XHJcbiAgICBpZiAodGhpcy5wb3BMZWF2ZVRpbWVyKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMucG9wTGVhdmVUaW1lcik7XHJcbiAgICBpZiAodGhpcy5kcmFnUmFmKSBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLmRyYWdSYWYpO1xyXG4gICAgdGhpcy5yZW1vdmVFc2MoKTtcclxuICAgIGlmICh0aGlzLnJlc2l6ZUhhbmRsZXIpIHtcclxuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XHJcbiAgICAgIHRoaXMucmVzaXplSGFuZGxlciA9IG51bGw7XHJcbiAgICB9XHJcbiAgICBmb3IgKGNvbnN0IGVsIG9mIHRoaXMudGFiSGVhZGVycykgdGFiR3VhcmRPd25lcnMuZGVsZXRlKGVsKTtcclxuICAgIHRoaXMudGFiSGVhZGVycy5jbGVhcigpO1xyXG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyPy5kaXNjb25uZWN0KCk7XHJcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIgPSBudWxsO1xyXG4gICAgdGhpcy5tb3JwaFRva2VuICs9IDE7XHJcbiAgICB0aGlzLm1vcnBoRWw/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5tb3JwaEVsID0gbnVsbDtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgdGhpcy5jbGVhckdob3N0KCk7XHJcbiAgICB0aGlzLmNsZWFyRHJhZ1BhcGVyKCk7XHJcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5mbG9hdExheWVyPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuZmxvYXRMYXllciA9IG51bGw7XHJcbiAgICB0aGlzLnNoZWxmPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuc2hlbGYgPSBudWxsO1xyXG4gICAgdGhpcy5wYW5lbC5kZXN0cm95KCk7XHJcbiAgfVxyXG59XHJcbiIsICIvKipcbiAqIOmmlumhteeahOWOn+eUn+inhuWbvu+8iOS+p+agj+mhtSAvIOagh+etvumhteWuv+S4u+eahOi9veS9k++8ieOAglxuICog6KeG5Zu+5pys6Lqr5LiN5riy5p+T5YaF5a6577ya5YaF5a655qC577yILmJ6LWhvbWUtaG9zdO+8ieeUseWuv+S4u+euoeeQhuWZqOaQrOi/m+adpe+8jOinhuWbvuWPquaPkOS+m+WuueWZqOOAglxuICpcbiAqIOavj+S4qumdouadv+WJr+acrOS4gOS4queLrOeri+eahCB2aWV3IHR5cGXvvIzov5nmoLflpJrku73pnaLmnb/lj6/ku6XlkIzml7blgZzlnKjkvqfmoI8v5qCH562+6aG16YeM77yMXG4gKiBkZXRhY2gg5pe25Lmf5Y+q5Yqo6Ieq5bex6YKj5LiA5Lu944CCXG4gKi9cbmltcG9ydCB7IEl0ZW1WaWV3LCBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBIb3N0TWFuYWdlciB9IGZyb20gJy4vaG9zdCc7XG5cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfUFJFRklYID0gJ2J6LWhvbWUtdmlldyc7XG4vKiog5Li75Ymv5pys5rK/55So5penIHZpZXcgdHlwZe+8jOWNh+e6p+WQjuS+p+agj+mHjOWOn+acieeahOWFpeWPo+mhteS4jeS8muWPmOaIkOepuuinhuWbviAqL1xuZXhwb3J0IGNvbnN0IEhPTUVfVklFV19UWVBFID0gSE9NRV9WSUVXX1BSRUZJWDtcblxuZXhwb3J0IGZ1bmN0aW9uIGhvbWVWaWV3VHlwZShjb3B5SWQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBjb3B5SWQgPT09ICdtYWluJyA/IEhPTUVfVklFV19UWVBFIDogYCR7SE9NRV9WSUVXX1BSRUZJWH0tJHtjb3B5SWR9YDtcbn1cblxuZXhwb3J0IGNsYXNzIEhvbWVWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIG1hbmFnZXI6IEhvc3RNYW5hZ2VyO1xuICBwcml2YXRlIHZpZXdUeXBlOiBzdHJpbmc7XG4gIHByaXZhdGUgdGl0bGVPZjogKCkgPT4gc3RyaW5nO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIG1hbmFnZXI6IEhvc3RNYW5hZ2VyLCB2aWV3VHlwZTogc3RyaW5nLCB0aXRsZU9mOiAoKSA9PiBzdHJpbmcpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgICB0aGlzLm1hbmFnZXIgPSBtYW5hZ2VyO1xuICAgIHRoaXMudmlld1R5cGUgPSB2aWV3VHlwZTtcbiAgICB0aGlzLnRpdGxlT2YgPSB0aXRsZU9mO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy52aWV3VHlwZTtcbiAgfVxuXG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMudGl0bGVPZigpO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnbGF5b3V0LWdyaWQnO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLXZpZXctY29udGVudCcpO1xuICAgIC8vIE9ic2lkaWFuIOWPque7meWGhee9ruinhuWbvuaMgiBkYXRhLXR5cGXvvJvoh6rlt7HooaXkuIrvvIzmoLflvI/kuI7lpJbpg6johJrmnKzmiY3orqTlvpflh7rov5nmmK/pppbpobVcbiAgICB0aGlzLmNvbnRlbnRFbC5jbG9zZXN0KCcud29ya3NwYWNlLWxlYWYtY29udGVudCcpPy5zZXRBdHRyaWJ1dGUoJ2RhdGEtdHlwZScsIHRoaXMudmlld1R5cGUpO1xuICAgIHRoaXMubWFuYWdlci5hdHRhY2hUb1ZpZXcodGhpcyk7XG4gIH1cblxuICBhc3luYyBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMubWFuYWdlci5kZXRhY2hGcm9tVmlldyh0aGlzKTtcbiAgfVxufVxuIiwgIi8qKlxyXG4gKiDnurjmhJ/lvLnlsYLvvJrmt7vliqDlhaXlj6MgLyDorr7nva7jgIJcclxuICpcclxuICog5LiN57un5om/IE9ic2lkaWFuIOWOn+eUnyBNb2RhbCDnmoTlpJblo7PvvJrlsYLmjILlnKggYm9kee+8jOagt+W8j+WFqOmDqOi1sCBiemhtLW1kbC0q77yMXHJcbiAqIOi/meagt+i+ueahhuOAgemYtOW9seOAgemXtOi3neaJjeiDveWSjCBkZXNpZ24vZm9ybXMtcHJvdG90eXBlLmh0bWwg5a+56b2Q44CCXHJcbiAqL1xyXG5pbXBvcnQgeyBBcHAsIE5vdGljZSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcclxuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XHJcbmltcG9ydCB7IGVudHJ5R2x5cGhIdG1sLCBpY29uSHRtbCB9IGZyb20gJy4vcGFuZWwnO1xyXG5pbXBvcnQgeyBDb25maXJtTW9kYWwgfSBmcm9tICcuL2NvbmZpcm0tbW9kYWwnO1xyXG5pbXBvcnQgdHlwZSB7IEVudHJ5VGFyZ2V0S2luZCB9IGZyb20gJy4vcmVnaXN0cnknO1xyXG5pbXBvcnQge1xyXG4gIFRBUkdFVF9DT0xPUixcclxuICBUQVJHRVRfSUNPTixcclxuICBkZXNjRnJvbUxpbmssXHJcbiAgZW50cnlTdWJUZXh0LFxyXG4gIGlzU2FmZUV4dGVybmFsVXJsLFxyXG4gIG5hbWVGcm9tTGluayxcclxuICBuYW1lRnJvbVBhdGgsXHJcbiAgdGFyZ2V0T2YsXHJcbn0gZnJvbSAnLi90YXJnZXRzJztcclxuaW1wb3J0IHR5cGUgeyBJbmRleEVudHJ5LCBJbmRleEtpbmQgfSBmcm9tICcuL3ZhdWx0LWluZGV4JztcclxuaW1wb3J0IHsgZGVib3VuY2UgfSBmcm9tICcuL3ZhdWx0LWluZGV4JztcclxuXHJcbmludGVyZmFjZSBBZGRDYW5kaWRhdGUge1xyXG4gIGtleTogc3RyaW5nO1xyXG4gIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgY29sb3I6IHN0cmluZztcclxuICBpY29uOiBzdHJpbmc7XHJcbiAgLyoqIOesrOS6jOihjO+8mui3r+W+hCAvIOmTvuaOpSAqL1xyXG4gIHNvdXJjZVRleHQ6IHN0cmluZztcclxuICB0YWc6IHN0cmluZztcclxuICBkZXNjPzogc3RyaW5nO1xyXG4gIHBhdGg/OiBzdHJpbmc7XHJcbiAgdXJsPzogc3RyaW5nO1xyXG59XHJcblxyXG5pbnRlcmZhY2UgQWRkR3JvdXAge1xyXG4gIGlkOiBzdHJpbmc7XHJcbiAgbjogc3RyaW5nO1xyXG4gIGl0ZW1zOiBBZGRDYW5kaWRhdGVbXTtcclxufVxyXG5cclxuLyoqIOe7k+aenOWIhue7hOmhuuW6j++8mueslOiusCDihpIg5Zu+54mHIOKGkiDop4bpopEg4oaSIOmfs+mikSDihpIgUERGIOKGkiDohJrmnKwg4oaSIOWFtuS7luaWh+S7tiAqL1xyXG5jb25zdCBHUk9VUF9PUkRFUjogQXJyYXk8eyBpbmRleDogSW5kZXhLaW5kOyBraW5kOiBFbnRyeVRhcmdldEtpbmQ7IG46IHN0cmluZzsgdGFnOiBzdHJpbmcgfT4gPSBbXHJcbiAgeyBpbmRleDogJ25vdGUnLCBraW5kOiAnbm90ZScsIG46ICfnrJTorrAnLCB0YWc6ICdNYXJrZG93bicgfSxcclxuICB7IGluZGV4OiAnaW1hZ2UnLCBraW5kOiAnaW1hZ2UnLCBuOiAn5Zu+54mHJywgdGFnOiAn5Zu+54mHJyB9LFxyXG4gIHsgaW5kZXg6ICd2aWRlbycsIGtpbmQ6ICd2aWRlbycsIG46ICfop4bpopEnLCB0YWc6ICfop4bpopEnIH0sXHJcbiAgeyBpbmRleDogJ2F1ZGlvJywga2luZDogJ2F1ZGlvJywgbjogJ+mfs+mikScsIHRhZzogJ+mfs+mikScgfSxcclxuICB7IGluZGV4OiAncGRmJywga2luZDogJ2ZpbGUnLCBuOiAnUERGJywgdGFnOiAnUERGJyB9LFxyXG4gIHsgaW5kZXg6ICdzY3JpcHQnLCBraW5kOiAnc2NyaXB0JywgbjogJ+iEmuacrCcsIHRhZzogJ+iEmuacrCcgfSxcclxuICB7IGluZGV4OiAnZmlsZScsIGtpbmQ6ICdmaWxlJywgbjogJ+aWh+S7ticsIHRhZzogJ+aWh+S7ticgfSxcclxuXTtcclxuXHJcbmNvbnN0IFNQTElUX0tFWSA9ICdiei1ob21lLXBhbmVsLXNwbGl0JztcclxuXHJcbmZ1bmN0aW9uIGVzY2FwZUh0bWwoczogdW5rbm93bik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIFN0cmluZyhzID8/ICcnKVxyXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcclxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcclxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7JylcclxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcclxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xyXG59XHJcblxyXG5mdW5jdGlvbiBzd2F0Y2goY29sb3I6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlSHRtbChjb2xvcil9O2JhY2tncm91bmQ6Y29sb3ItbWl4KGluIHNyZ2IsICR7ZXNjYXBlSHRtbChjb2xvcil9IDEyJSwgdHJhbnNwYXJlbnQpXCJgO1xyXG59XHJcblxyXG4vKipcclxuICog5Y+q6LSf6LSj57q45oSf5bGC5pys6Lqr77yb5LiA5Liq6Z2i5p2/5Ymv5pys5LiA5Liq5a6e5L6L44CCXHJcbiAqIGFkZC9zZXR0aW5ncyDlhbHnlKjlkIzkuIDkuKogbGF5ZXLvvIzmnaXlm57liIfmjaLml7bkv53nlZnjgIzov5Tlm57kuIrkuIDlsYLjgI3jgIJcclxuICovXHJcbmV4cG9ydCBjbGFzcyBQYXBlck92ZXJsYXkge1xyXG4gIHByaXZhdGUgYXBwOiBBcHA7XHJcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcclxuICBwcml2YXRlIGNvcHlJZDogc3RyaW5nO1xyXG4gIHByaXZhdGUgbGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBtb2RlOiAnYWRkJyB8ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHJldHVyblRvOiAnYWRkJyB8ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGFkZFF1ZXJ5ID0gJyc7XHJcbiAgcHJpdmF0ZSBzZXRUYWIgPSAnZ2VuZXJhbCc7XHJcbiAgcHJpdmF0ZSBzZXR0aW5nc1Njcm9sbCA9IDA7XHJcbiAgcHJpdmF0ZSBhZGRSZXN1bHRzU2Nyb2xsID0gMDtcclxuICAvKiog57uT5p6c5YiG5om55riy5p+T77ya6aaW5bGPIDIwIOadoe+8jOa7muWIsOW6lei/veWKoCAyMCDmnaEgKi9cclxuICBwcml2YXRlIGFkZFJlbmRlcmVkID0gMjA7XHJcbiAgcHJpdmF0ZSBhZGRDdXN0b206IEFkZENhbmRpZGF0ZSB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgYWRkR3JvdXBzOiBBZGRHcm91cFtdID0gW107XHJcbiAgcHJpdmF0ZSBhZGRUcnVuY2F0ZWQgPSBmYWxzZTtcclxuICBwcml2YXRlIHNlYXJjaERlYm91bmNlZCA9IGRlYm91bmNlKCgpID0+IHtcclxuICAgIGlmICh0aGlzLm1vZGUgIT09ICdhZGQnIHx8ICF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICB0aGlzLnJlZnJlc2hBZGRSZXN1bHRzKCk7XHJcbiAgfSwgMTQwKTtcclxuICBwcml2YXRlIG9uTGF5ZXJDbGljayA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUNsaWNrKGUpO1xyXG4gIHByaXZhdGUgb25MYXllcklucHV0ID0gKGU6IEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUlucHV0KGUpO1xyXG4gIHByaXZhdGUgb25MYXllckNoYW5nZSA9IChlOiBFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVDaGFuZ2UoZSk7XHJcbiAgcHJpdmF0ZSBvbkxheWVyU2Nyb2xsID0gKGU6IEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZVNjcm9sbChlKTtcclxuICBwcml2YXRlIG9uTGF5ZXJLZXkgPSAoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVLZXkoZSk7XHJcbiAgcHJpdmF0ZSBvbkxheWVyUG9pbnRlckRvd24gPSAoZTogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB0aGlzLnN0YXJ0RW50cnlEcmFnKGUpO1xyXG4gIHByaXZhdGUgb25EcmFnTW92ZSA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMubW92ZUVudHJ5RHJhZyhlKTtcclxuICBwcml2YXRlIG9uRHJhZ1VwID0gKCk6IHZvaWQgPT4gdGhpcy5lbmRFbnRyeURyYWcoKTtcclxuICBwcml2YXRlIGRyYWdFbnRyeTogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGRyYWdMaXN0OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgbGFzdEFkZGVkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcclxuICAvKiog5omT5byA5by55bGC5YmN55qE6Kem5Y+R5YWD57Sg77ya5YWz6Zet5ZCO5oqK54Sm54K56L+Y5Zue6Z2i5p2/77yM5LiN6K6p54Sm54K56JC95Zyo6IOM5pmvIE9ic2lkaWFuICovXHJcbiAgcHJpdmF0ZSB0cmlnZ2VyRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcblxyXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwbHVnaW46IEJ6SG9tZVBsdWdpbiwgY29weUlkOiBzdHJpbmcpIHtcclxuICAgIHRoaXMuYXBwID0gYXBwO1xyXG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XHJcbiAgICB0aGlzLmNvcHlJZCA9IGNvcHlJZDtcclxuICB9XHJcblxyXG4gIG9wZW5BZGQoYmFjazogJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsLCBvcHRzOiB7IHF1aWV0PzogYm9vbGVhbiB9ID0ge30pOiB2b2lkIHtcclxuICAgIHRoaXMucmV0dXJuVG8gPSBiYWNrO1xyXG4gICAgdGhpcy5tb2RlID0gJ2FkZCc7XHJcbiAgICB0aGlzLmFkZFF1ZXJ5ID0gJyc7XHJcbiAgICB0aGlzLmFkZFJlbmRlcmVkID0gMjA7XHJcbiAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xyXG4gICAgdGhpcy5tb3VudCh0aGlzLmFkZEhUTUwoKSwgb3B0cyk7XHJcbiAgICB0aGlzLmZvY3VzQWRkU2VhcmNoKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5paH5Lu26I+c5Y2VIC8g5b2T5YmN56yU6K6w77ya55u05o6l5bim552A6Lev5b6E5omT5byA77yM6JC95Zyo6Lev5b6E5Yy56YWN6YKj5LiA6KGMICovXHJcbiAgb3BlbkFkZEZvclBhdGgocGF0aDogc3RyaW5nLCBiYWNrOiAnc2V0dGluZ3MnIHwgbnVsbCA9IG51bGwsIG9wdHM6IHsgcXVpZXQ/OiBib29sZWFuIH0gPSB7fSk6IHZvaWQge1xyXG4gICAgdGhpcy5yZXR1cm5UbyA9IGJhY2s7XHJcbiAgICB0aGlzLm1vZGUgPSAnYWRkJztcclxuICAgIHRoaXMuYWRkUXVlcnkgPSBwYXRoO1xyXG4gICAgdGhpcy5hZGRSZW5kZXJlZCA9IDIwO1xyXG4gICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gMDtcclxuICAgIHRoaXMubW91bnQodGhpcy5hZGRIVE1MKCksIG9wdHMpO1xyXG4gICAgdGhpcy5mb2N1c0FkZFNlYXJjaCgpO1xyXG4gIH1cclxuXHJcbiAgb3BlblNldHRpbmdzKHRhYiA9ICdnZW5lcmFsJywgYmFjazogJ2FkZCcgfCBudWxsID0gbnVsbCwgb3B0czogeyBxdWlldD86IGJvb2xlYW4gfSA9IHt9KTogdm9pZCB7XHJcbiAgICB0aGlzLnJldHVyblRvID0gYmFjaztcclxuICAgIHRoaXMubW9kZSA9ICdzZXR0aW5ncyc7XHJcbiAgICB0aGlzLnNldFRhYiA9IHRhYjtcclxuICAgIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSAwO1xyXG4gICAgdGhpcy5tb3VudCh0aGlzLnNldHRpbmdzSFRNTCgpLCBvcHRzKTtcclxuICB9XHJcblxyXG4gIC8qKiDpnaLmnb/plIDmr4EgLyDmj5Lku7bljbjovb3vvJrlj6rmlLblsYLvvIzkuI3lho3mjInjgIzov5Tlm57kuIrkuIDlsYLjgI3ot7Plm57ljrsgKi9cclxuICBkaXNwb3NlKCk6IHZvaWQge1xyXG4gICAgdGhpcy5yZXR1cm5UbyA9IG51bGw7XHJcbiAgICB0aGlzLnRyaWdnZXJFbCA9IG51bGw7XHJcbiAgICB0aGlzLmRlc3Ryb3lMYXllcigpO1xyXG4gIH1cclxuXHJcbiAgY2xvc2UoKTogdm9pZCB7XHJcbiAgICBjb25zdCBiYWNrID0gdGhpcy5yZXR1cm5UbztcclxuICAgIHRoaXMuZGVzdHJveUxheWVyKCk7XHJcbiAgICB0aGlzLnJlc3RvcmVUcmlnZ2VyRm9jdXMoKTtcclxuICAgIC8vIGFkZCDihpQgc2V0dGluZ3Mg5p2l5Zue5bGe5LqO5pW056qX5o2i77ya5aSN55So5bGC5aSW5aOz77yM6Lez6L+H5YWl5Zy65Yqo55S7XHJcbiAgICBpZiAoYmFjayA9PT0gJ3NldHRpbmdzJykgdGhpcy5vcGVuU2V0dGluZ3MoJ2dlbmVyYWwnLCBudWxsLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gICAgZWxzZSBpZiAoYmFjayA9PT0gJ2FkZCcpIHRoaXMub3BlbkFkZChudWxsLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlsYIgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIG1vdW50KGh0bWw6IHN0cmluZywgb3B0czogeyBxdWlldD86IGJvb2xlYW4gfSA9IHt9KTogdm9pZCB7XHJcbiAgICBjb25zdCBtb2RlID0gdGhpcy5tb2RlO1xyXG4gICAgdGhpcy5kZXN0cm95TGF5ZXIoKTtcclxuICAgIHRoaXMubW9kZSA9IG1vZGU7XHJcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6aG0tbWRsLWxheWVyJztcclxuICAgIGlmIChvcHRzLnF1aWV0KSBsYXllci5jbGFzc0xpc3QuYWRkKCdiemhtLWlzLXF1aWV0Jyk7XHJcbiAgICBsYXllci5zZXRBdHRyaWJ1dGUoJ2RhdGEtYnpobS1tZGwnLCB0aGlzLm1vZGUgfHwgJycpO1xyXG4gICAgbGF5ZXIuaW5uZXJIVE1MID0gaHRtbDtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xyXG4gICAgdGhpcy5sYXllciA9IGxheWVyO1xyXG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLm9uTGF5ZXJDbGljayk7XHJcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIHRoaXMub25MYXllcklucHV0KTtcclxuICAgIGxheWVyLmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIHRoaXMub25MYXllckNoYW5nZSk7XHJcbiAgICAvLyBzY3JvbGwg5LqL5Lu25LiN5YaS5rOh77ya54i25bGC55So5o2V6I636Zi25q615o6l5pS25Lit5q615a655Zmo55qE5rua5YqoXHJcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCB0aGlzLm9uTGF5ZXJTY3JvbGwsIHRydWUpO1xyXG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLm9uTGF5ZXJQb2ludGVyRG93bik7XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkxheWVyS2V5LCB0cnVlKTtcclxuICAgIHRoaXMuaHlkcmF0ZUljb25zKGxheWVyKTtcclxuICAgIHRoaXMuY2FwdHVyZVRyaWdnZXIoKTtcclxuICAgIHRoaXMuZm9jdXNPbk9wZW4oKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZGVzdHJveUxheWVyKCk6IHZvaWQge1xyXG4gICAgdGhpcy5jYW5jZWxFbnRyeURyYWcoKTtcclxuICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgdGhpcy5sYXllci5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25MYXllckNsaWNrKTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcignaW5wdXQnLCB0aGlzLm9uTGF5ZXJJbnB1dCk7XHJcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIHRoaXMub25MYXllckNoYW5nZSk7XHJcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMub25MYXllclNjcm9sbCwgdHJ1ZSk7XHJcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5vbkxheWVyUG9pbnRlckRvd24pO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMub25MYXllcktleSwgdHJ1ZSk7XHJcbiAgICB0aGlzLmxheWVyLnJlbW92ZSgpO1xyXG4gICAgdGhpcy5sYXllciA9IG51bGw7XHJcbiAgICB0aGlzLm1vZGUgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoeWRyYXRlSWNvbnMocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3Qgc2xvdCBvZiBBcnJheS5mcm9tKHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWJ6LWx1Y2lkZV0nKSkpIHtcclxuICAgICAgc2V0SWNvbihzbG90LCBzbG90LmRhdGFzZXQuYnpMdWNpZGUgfHwgJ2JveCcpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBmb2N1c0FkZFNlYXJjaCgpOiB2b2lkIHtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignW2RhdGEtYWRkLXNlYXJjaF0nKT8uZm9jdXMoKTtcclxuICAgIH0sIDApO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDnhKbngrnvvJrpmbfpmLEgLyDov5jljp8gLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHN0YXRpYyBGT0NVU0FCTEUgPSAnYnV0dG9uOm5vdChbZGlzYWJsZWRdKSwgaW5wdXQ6bm90KFtkaXNhYmxlZF0pOm5vdChbdHlwZT1cImhpZGRlblwiXSksIHNlbGVjdCwgdGV4dGFyZWEsIFtocmVmXSwgW3RhYmluZGV4XTpub3QoW3RhYmluZGV4PVwiLTFcIl0pJztcclxuXHJcbiAgcHJpdmF0ZSBmb2N1c2FibGVJbkxheWVyKCk6IEhUTUxFbGVtZW50W10ge1xyXG4gICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm4gW107XHJcbiAgICByZXR1cm4gQXJyYXkuZnJvbSh0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFBhcGVyT3ZlcmxheS5GT0NVU0FCTEUpKVxyXG4gICAgICAuZmlsdGVyKChlbCkgPT4gZWwgPT09IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgfHwgZWwub2Zmc2V0UGFyZW50ICE9PSBudWxsKTtcclxuICB9XHJcblxyXG4gIC8qKiDorrDlvZXmiZPlvIDlvLnlsYLml7bnmoTnhKbngrnlhYPntKDvvIzlhbPpl63lkI7ov5jlm57ljrvvvJvmi7/kuI3liLDlsLHlm57pnaLmnb/moLkgKi9cclxuICBwcml2YXRlIGNhcHR1cmVUcmlnZ2VyKCk6IHZvaWQge1xyXG4gICAgY29uc3QgYWN0aXZlID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudCBhcyBIVE1MRWxlbWVudCB8IG51bGw7XHJcbiAgICB0aGlzLnRyaWdnZXJFbCA9IGFjdGl2ZSAmJiBhY3RpdmUgIT09IGRvY3VtZW50LmJvZHkgJiYgdHlwZW9mIGFjdGl2ZS5mb2N1cyA9PT0gJ2Z1bmN0aW9uJyA/IGFjdGl2ZSA6IG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJlc3RvcmVUcmlnZ2VyRm9jdXMoKTogdm9pZCB7XHJcbiAgICBjb25zdCB0cmlnZ2VyID0gdGhpcy50cmlnZ2VyRWw7XHJcbiAgICB0aGlzLnRyaWdnZXJFbCA9IG51bGw7XHJcbiAgICBpZiAodHJpZ2dlciAmJiB0cmlnZ2VyLmlzQ29ubmVjdGVkKSB7XHJcbiAgICAgIHRyaWdnZXIuZm9jdXMoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGx1Z2luLmNvcGllcy5nZXQodGhpcy5jb3B5SWQpPy5wYW5lbC5nZXQoKTtcclxuICAgIGNvbnN0IGJ0biA9IHJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXR0aW5ncy1vcGVuXSwgW2RhdGEtYWRkXScpO1xyXG4gICAgKGJ0biA/PyByb290KT8uZm9jdXM/LigpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOmmlueEpu+8mua3u+WKoOiQveaQnOe0ouahhu+8m+iuvue9ruiQveesrOS4gOS4quWvvOiIquagh+etvu+8jOmBv+WFjeebtOaOpeWBnOWcqOWktOihjOWFs+mXremSruS4iiAqL1xyXG4gIHByaXZhdGUgZm9jdXNPbk9wZW4oKTogdm9pZCB7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgICBpZiAodGhpcy5tb2RlID09PSAnYWRkJykge1xyXG4gICAgICAgIHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignW2RhdGEtYWRkLXNlYXJjaF0nKT8uZm9jdXMoKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgY29uc3QgZmlyc3QgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtdGFiXScpID8/IHRoaXMuZm9jdXNhYmxlSW5MYXllcigpWzBdO1xyXG4gICAgICBmaXJzdD8uZm9jdXMoKTtcclxuICAgIH0sIDApO1xyXG4gIH1cclxuXHJcbiAgLyoqIOmHjee7mOWJjeiusOS4i+W9k+WJjeaOp+S7tiBrZXnvvIzph43nu5jlkI7mjIkga2V5IOaKiueEpueCuei/mOWIsOWQjOS4gOS4quaOp+S7tiAqL1xyXG4gIHByaXZhdGUgY2FwdHVyZUZvY3VzS2V5KCk6IHN0cmluZyB8IG51bGwge1xyXG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIGlmICghZWwgfHwgIXRoaXMubGF5ZXI/LmNvbnRhaW5zKGVsKSkgcmV0dXJuIG51bGw7XHJcbiAgICBjb25zdCB0b2dnbGUgPSBlbC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXRvZ2dsZV0nKTtcclxuICAgIGlmICh0b2dnbGU/LmRhdGFzZXQuc2V0VG9nZ2xlKSByZXR1cm4gYHQ6JHt0b2dnbGUuZGF0YXNldC5zZXRUb2dnbGV9YDtcclxuICAgIGNvbnN0IHNlZyA9IGVsLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtc2VnXScpO1xyXG4gICAgaWYgKHNlZz8uZGF0YXNldC5zZXRTZWcpIHJldHVybiBgczoke3NlZy5kYXRhc2V0LnNldFNlZ306JHtzZWcuZGF0YXNldC52YWx1ZSB8fCAnJ31gO1xyXG4gICAgY29uc3QgdGFiID0gZWwuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC10YWJdJyk7XHJcbiAgICBpZiAodGFiPy5kYXRhc2V0LnNldFRhYikgcmV0dXJuIGB0YWI6JHt0YWIuZGF0YXNldC5zZXRUYWJ9YDtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZXN0b3JlRm9jdXMoa2V5OiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XHJcbiAgICBpZiAoIWtleSB8fCAhdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgY29uc3Qgc2VwID0ga2V5LmluZGV4T2YoJzonKTtcclxuICAgIGNvbnN0IGtpbmQgPSBrZXkuc2xpY2UoMCwgc2VwKTtcclxuICAgIGNvbnN0IHJlc3QgPSBrZXkuc2xpY2Uoc2VwICsgMSk7XHJcbiAgICBsZXQgZWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgICBpZiAoa2luZCA9PT0gJ3QnKSB7XHJcbiAgICAgIGVsID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yKGBbZGF0YS1zZXQtdG9nZ2xlPVwiJHt0aGlzLmNzc0VzY2FwZShyZXN0KX1cIl1gKTtcclxuICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3MnKSB7XHJcbiAgICAgIGNvbnN0IGNpID0gcmVzdC5pbmRleE9mKCc6Jyk7XHJcbiAgICAgIGNvbnN0IGsgPSByZXN0LnNsaWNlKDAsIGNpKTtcclxuICAgICAgY29uc3QgdiA9IHJlc3Quc2xpY2UoY2kgKyAxKTtcclxuICAgICAgZWwgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3IoYFtkYXRhLXNldC1zZWc9XCIke3RoaXMuY3NzRXNjYXBlKGspfVwiXVtkYXRhLXZhbHVlPVwiJHt0aGlzLmNzc0VzY2FwZSh2KX1cIl1gKTtcclxuICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3RhYicpIHtcclxuICAgICAgZWwgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3IoYFtkYXRhLXNldC10YWI9XCIke3RoaXMuY3NzRXNjYXBlKHJlc3QpfVwiXWApO1xyXG4gICAgfVxyXG4gICAgZWw/LmZvY3VzKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNzc0VzY2FwZShzOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIHR5cGVvZiBDU1MgIT09ICd1bmRlZmluZWQnICYmIENTUy5lc2NhcGUgPyBDU1MuZXNjYXBlKHMpIDogcy5yZXBsYWNlKC9cIi9nLCAnXFxcXFwiJyk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFpeWPo+aOkuW6jyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIC8qKiDmjInkvY/orr7nva7pobXlhaXlj6PooYznmoTmipPmiYvmi5bliqjvvJrlj6rmlLkgRE9NIOmhuuW6j++8jOadvuaJi+aJjeiQveebmO+8jOWIl+ihqOS4jemHjeeUu+OAgea7muWKqOS9jee9ruS4jeWKqCAqL1xyXG4gIHByaXZhdGUgc3RhcnRFbnRyeURyYWcoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XHJcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcclxuICAgIGNvbnN0IGdyaXAgPSAoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnLmJ6aG0tc2V0LWdyaXAnKTtcclxuICAgIGlmICghZ3JpcCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgcm93ID0gZ3JpcC5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tc2V0LWVudHJ5Jyk7XHJcbiAgICBjb25zdCBsaXN0ID0gcm93Py5wYXJlbnRFbGVtZW50O1xyXG4gICAgaWYgKCFyb3cgfHwgIWxpc3QpIHJldHVybjtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIHRoaXMuY2FuY2VsRW50cnlEcmFnKCk7XHJcbiAgICB0aGlzLmRyYWdFbnRyeSA9IHJvdztcclxuICAgIHRoaXMuZHJhZ0xpc3QgPSBsaXN0O1xyXG4gICAgcm93LmNsYXNzTGlzdC5hZGQoJ2J6aG0tc2V0LWVudHJ5LS1kcmFnJyk7XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25EcmFnTW92ZSk7XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uRHJhZ1VwKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB0aGlzLm9uRHJhZ1VwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgbW92ZUVudHJ5RHJhZyhlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvdyA9IHRoaXMuZHJhZ0VudHJ5O1xyXG4gICAgY29uc3QgbGlzdCA9IHRoaXMuZHJhZ0xpc3Q7XHJcbiAgICBpZiAoIXJvdyB8fCAhbGlzdCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaGl0ID0gZG9jdW1lbnQuZWxlbWVudEZyb21Qb2ludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XHJcbiAgICBjb25zdCBvdmVyID0gaGl0Py5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tc2V0LWVudHJ5JykgPz8gbnVsbDtcclxuICAgIGlmIChvdmVyICYmIG92ZXIgIT09IHJvdyAmJiBvdmVyLnBhcmVudEVsZW1lbnQgPT09IGxpc3QpIHtcclxuICAgICAgY29uc3QgcmVjdCA9IG92ZXIuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICAgIGxpc3QuaW5zZXJ0QmVmb3JlKHJvdywgZS5jbGllbnRZIDwgcmVjdC50b3AgKyByZWN0LmhlaWdodCAvIDIgPyBvdmVyIDogb3Zlci5uZXh0U2libGluZyk7XHJcbiAgICB9XHJcbiAgICAvLyDmi5bliLDliJfooajkuIrkuIvovrnnvJjml7boh6rlt7Hmu5rvvIzplb/liJfooajkuI3nlKjlhYjmnb7miYvlho3mu5pcclxuICAgIGNvbnN0IGJveCA9IGxpc3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICBpZiAoZS5jbGllbnRZIDwgYm94LnRvcCArIDI4KSBsaXN0LnNjcm9sbFRvcCAtPSAxMjtcclxuICAgIGVsc2UgaWYgKGUuY2xpZW50WSA+IGJveC5ib3R0b20gLSAyOCkgbGlzdC5zY3JvbGxUb3AgKz0gMTI7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVuZEVudHJ5RHJhZygpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvdyA9IHRoaXMuZHJhZ0VudHJ5O1xyXG4gICAgY29uc3QgbGlzdCA9IHRoaXMuZHJhZ0xpc3Q7XHJcbiAgICBpZiAocm93ICYmIGxpc3QpIHtcclxuICAgICAgY29uc3QgaWRzID0gQXJyYXkuZnJvbShsaXN0LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtZW50cnknKSlcclxuICAgICAgICAubWFwKChlbCkgPT4gZWwuZGF0YXNldC5lbnRyeUlkIHx8ICcnKVxyXG4gICAgICAgIC5maWx0ZXIoQm9vbGVhbik7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldEVudHJ5T3JkZXIoaWRzKTtcclxuICAgIH1cclxuICAgIHRoaXMuY2FuY2VsRW50cnlEcmFnKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNhbmNlbEVudHJ5RHJhZygpOiB2b2lkIHtcclxuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vbkRyYWdNb3ZlKTtcclxuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25EcmFnVXApO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25EcmFnVXApO1xyXG4gICAgdGhpcy5kcmFnRW50cnk/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tc2V0LWVudHJ5LS1kcmFnJyk7XHJcbiAgICB0aGlzLmRyYWdFbnRyeSA9IG51bGw7XHJcbiAgICB0aGlzLmRyYWdMaXN0ID0gbnVsbDtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5re75YqgIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBhZGRIVE1MKCk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1jYXJkIGJ6aG0tbWRsLWNhcmQtLWFkZFwiIHJvbGU9XCJkaWFsb2dcIiBhcmlhLW1vZGFsPVwidHJ1ZVwiIGFyaWEtbGFiZWw9XCLmt7vliqBcIj5cclxuICAgICAgJHt0aGlzLm1vZGFsSGVhZCgn5re75YqgJyl9XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1zaGVsbFwiPlxyXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwiYnpobS1hZGQtcGFuZVwiPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLXNlYXJjaFwiPiR7aWNvbkh0bWwoJ3NlYXJjaCcsIDE0KX08aW5wdXQgZGF0YS1hZGQtc2VhcmNoIHR5cGU9XCJzZWFyY2hcIiB2YWx1ZT1cIiR7ZXNjYXBlSHRtbCh0aGlzLmFkZFF1ZXJ5KX1cIiBwbGFjZWhvbGRlcj1cIuaQnOe0oueslOiusOOAgeaWh+S7tuOAgeinhumikeOAgeWbvueJh+OAgVBERuOAgeiEmuacrO+8jOaIlueymOi0tCBvYnNpZGlhbjovLyDpk77mjqUgLyDlupPlhoXot6/lvoTigKZcIiBhcmlhLWxhYmVsPVwi5pCc57Si5oiW57KY6LS06ZO+5o6l44CB6Lev5b6EXCIgYXV0b2ZvY3VzPjwvZGl2PlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXJlc3VsdHMgYnpobS1ub3Njcm9sbFwiIGRhdGEtYWRkLXJlc3VsdHM+JHt0aGlzLmFkZFJlc3VsdHNIVE1MKCl9PC9kaXY+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtYWRkZWRcIj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWFkZGVkLWhlYWRcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+5bey5re75YqgPC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1hZGQtY250XCI+PHNwYW4gZGF0YS1hZGRlZC1jb3VudD4ke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH08L3NwYW4+IOS4qjwvc3Bhbj5cclxuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLWxpbmtcIiBkYXRhLW9wZW4tc2V0dGluZ3M9XCJlbnRyaWVzXCI+566h55CGPC9idXR0b24+PC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1jaGlwcyBiemhtLW5vc2Nyb2xsXCI+JHt0aGlzLmFkZENoaXBzSFRNTCgpfTwvZGl2PlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPC9zZWN0aW9uPlxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWZvb3RcIj48c3BhbiBjbGFzcz1cImJ6aG0tYWRkLXNhZmVcIj7ku4XlupPlhoUgLmpz77yM6L+Q6KGM5YmN56Gu6K6kIMK3IOmTvuaOpemZkCBodHRwKHMpL29ic2lkaWFuPC9zcGFuPlxyXG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tcHJpbWFyeVwiIGRhdGEtbWRsLWNsb3NlPuWujOaIkDwvYnV0dG9uPjwvZGl2PlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkQ2hpcHNIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCk7XHJcbiAgICByZXR1cm4gZW50cmllcy5tYXAoKGUpID0+IHtcclxuICAgICAgY29uc3QgY29sb3IgPSBlLmNvbG9yIHx8ICcjNkU1NkNGJztcclxuICAgICAgcmV0dXJuIGA8c3BhbiBjbGFzcz1cImJ6aG0tYWRkLWNoaXBcIj48aSBzdHlsZT1cImJhY2tncm91bmQ6JHtlc2NhcGVIdG1sKGNvbG9yKX1cIj48L2k+JHtlc2NhcGVIdG1sKGUubmFtZSl9PC9zcGFuPmA7XHJcbiAgICB9KS5qb2luKCcnKTtcclxuICB9XHJcblxyXG4gIC8qKiDorqHnrpflvZPliY3mn6Xor6LnmoTlgJnpgInvvJrpk77mjqXooYznva7pobbvvIzlhbbkvZnmjInnsbvlnovliIbnu4TvvJvnu5PmnpzkuIrpmZAgNTDvvIzotoXpmZDmoIforrDmiKrmlq0gKi9cclxuICBwcml2YXRlIGNvbXB1dGVBZGRSZXN1bHRzKCk6IHZvaWQge1xyXG4gICAgY29uc3QgcSA9IHRoaXMuYWRkUXVlcnkudHJpbSgpO1xyXG4gICAgdGhpcy5hZGRDdXN0b20gPSB0aGlzLmxpbmtDYW5kaWRhdGUocSk7XHJcbiAgICBjb25zdCBncm91cHM6IEFkZEdyb3VwW10gPSBHUk9VUF9PUkRFUi5tYXAoKGcpID0+ICh7IGlkOiBnLmluZGV4LCBuOiBnLm4sIGl0ZW1zOiBbXSB9KSk7XHJcbiAgICBjb25zdCBieUlkID0gbmV3IE1hcChncm91cHMubWFwKChnKSA9PiBbZy5pZCwgZ10pKTtcclxuICAgIGNvbnN0IHB1c2ggPSAoZW50cnk6IEluZGV4RW50cnkpOiB2b2lkID0+IHtcclxuICAgICAgY29uc3QgbWV0YSA9IEdST1VQX09SREVSLmZpbmQoKGcpID0+IGcuaW5kZXggPT09IGVudHJ5LmtpbmQpIHx8IEdST1VQX09SREVSW0dST1VQX09SREVSLmxlbmd0aCAtIDFdO1xyXG4gICAgICBjb25zdCBjYW5kID0gdGhpcy5jYW5kaWRhdGVGcm9tSW5kZXgoZW50cnksIG1ldGEpO1xyXG4gICAgICBpZiAodGhpcy5hbHJlYWR5QWRkZWQoY2FuZCkpIHJldHVybjtcclxuICAgICAgYnlJZC5nZXQobWV0YS5pbmRleCk/Lml0ZW1zLnB1c2goY2FuZCk7XHJcbiAgICB9O1xyXG5cclxuICAgIGlmIChxKSB7XHJcbiAgICAgIGNvbnN0IGhpdHMgPSB0aGlzLnBsdWdpbi52YXVsdEluZGV4LnNlYXJjaChxLCA1MCk7XHJcbiAgICAgIHRoaXMuYWRkVHJ1bmNhdGVkID0gaGl0cy5sZW5ndGggPj0gNTA7XHJcbiAgICAgIGZvciAoY29uc3QgaCBvZiBoaXRzKSBwdXNoKGguZW50cnkpO1xyXG4gICAgICAvLyDnm7TmjqXnu5nlh7rnmoTlupPlhoXot6/lvoTvvJrlrZDkuLLmiZPliIbmsqHlkb3kuK3kuZ/mlL7ov5vmnaVcclxuICAgICAgY29uc3QgZGlyZWN0ID0gdGhpcy5wbHVnaW4udmF1bHRJbmRleC5ieVBhdGgocSk7XHJcbiAgICAgIGlmIChkaXJlY3QgJiYgIWhpdHMuc29tZSgoaCkgPT4gaC5lbnRyeS5wYXRoID09PSBkaXJlY3QucGF0aCkpIHB1c2goZGlyZWN0KTtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIHRoaXMuYWRkVHJ1bmNhdGVkID0gZmFsc2U7XHJcbiAgICAgIGNvbnN0IHJlY2VudCA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcclxuICAgICAgICAuc29ydCgoYSwgYikgPT4gKGIuc3RhdD8ubXRpbWUgfHwgMCkgLSAoYS5zdGF0Py5tdGltZSB8fCAwKSlcclxuICAgICAgICAuc2xpY2UoMCwgMjApO1xyXG4gICAgICBmb3IgKGNvbnN0IGYgb2YgcmVjZW50KSB7XHJcbiAgICAgICAgY29uc3QgZW50cnkgPSB0aGlzLnBsdWdpbi52YXVsdEluZGV4LmJ5UGF0aChmLnBhdGgpO1xyXG4gICAgICAgIGlmIChlbnRyeSkgcHVzaChlbnRyeSk7XHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIHRoaXMuYWRkR3JvdXBzID0gZ3JvdXBzLmZpbHRlcigoZykgPT4gZy5pdGVtcy5sZW5ndGggPiAwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2FuZGlkYXRlRnJvbUluZGV4KFxyXG4gICAgZW50cnk6IEluZGV4RW50cnksXHJcbiAgICBtZXRhOiB7IGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDsgdGFnOiBzdHJpbmcgfSxcclxuICApOiBBZGRDYW5kaWRhdGUge1xyXG4gICAgY29uc3QgZXB1YiA9IGVudHJ5LmV4dCA9PT0gJ2VwdWInO1xyXG4gICAgY29uc3Qga2luZDogRW50cnlUYXJnZXRLaW5kID0gZXB1YiA/ICdmaWxlJyA6IG1ldGEua2luZDtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGtleTogYGZpbGU6JHtlbnRyeS5wYXRofWAsXHJcbiAgICAgIGtpbmQsXHJcbiAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aChlbnRyeS5uYW1lKSxcclxuICAgICAgY29sb3I6IGVwdWIgPyAnIzJGOUU1RicgOiAoVEFSR0VUX0NPTE9SW2tpbmRdIHx8ICcjNkU1NkNGJyksXHJcbiAgICAgIGljb246IGVwdWIgPyAnYm9vaycgOiAoVEFSR0VUX0lDT05ba2luZF0gfHwgJ2JveCcpLFxyXG4gICAgICBzb3VyY2VUZXh0OiBlbnRyeS5wYXRoLFxyXG4gICAgICB0YWc6IGVwdWIgPyAnRVBVQicgOiBtZXRhLnRhZyxcclxuICAgICAgZGVzYzogZW50cnkucGF0aCxcclxuICAgICAgcGF0aDogZW50cnkucGF0aCxcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFkZFJlc3VsdHNIVE1MKCk6IHN0cmluZyB7XHJcbiAgICB0aGlzLmNvbXB1dGVBZGRSZXN1bHRzKCk7XHJcbiAgICBjb25zdCBwYXJ0czogc3RyaW5nW10gPSBbXTtcclxuICAgIGlmICh0aGlzLmFkZEN1c3RvbSkge1xyXG4gICAgICBwYXJ0cy5wdXNoKGA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtcXVlcnlcIj4ke3RoaXMuYWRkUm93SFRNTCh0aGlzLmFkZEN1c3RvbSwgdHJ1ZSl9PC9kaXY+YCk7XHJcbiAgICB9XHJcbiAgICBsZXQgYnVkZ2V0ID0gdGhpcy5hZGRSZW5kZXJlZDtcclxuICAgIGZvciAoY29uc3QgZyBvZiB0aGlzLmFkZEdyb3Vwcykge1xyXG4gICAgICBpZiAoYnVkZ2V0IDw9IDApIGJyZWFrO1xyXG4gICAgICBjb25zdCBzbGljZSA9IGcuaXRlbXMuc2xpY2UoMCwgYnVkZ2V0KTtcclxuICAgICAgYnVkZ2V0IC09IHNsaWNlLmxlbmd0aDtcclxuICAgICAgaWYgKCFzbGljZS5sZW5ndGgpIGNvbnRpbnVlO1xyXG4gICAgICBwYXJ0cy5wdXNoKHRoaXMuYWRkR3JvdXBIVE1MKGcsIHNsaWNlLCBnLml0ZW1zLmxlbmd0aCkpO1xyXG4gICAgfVxyXG4gICAgaWYgKHRoaXMuYWRkVHJ1bmNhdGVkKSBwYXJ0cy5wdXNoKCc8ZGl2IGNsYXNzPVwiYnpobS1hZGQtdHJ1bmNhdGVkXCI+57un57ut6L6T5YWl57yp5bCP6IyD5Zu0PC9kaXY+Jyk7XHJcbiAgICBpZiAoIXBhcnRzLmxlbmd0aCkgcGFydHMucHVzaCgnPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWVtcHR5XCI+5rKh5pyJ5om+5YiwPC9kaXY+Jyk7XHJcbiAgICByZXR1cm4gcGFydHMuam9pbignJyk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFkZEdyb3VwSFRNTChnOiBBZGRHcm91cCwgaXRlbXM6IEFkZENhbmRpZGF0ZVtdLCB0b3RhbDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWdyb3VwXCIgZGF0YS1hZGQtZ3JvdXA9XCIke2cuaWR9XCI+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1ncm91cC1oZWFkXCI+PHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPiR7ZXNjYXBlSHRtbChnLm4pfTwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6aG0tYWRkLW1ldGFcIj4ke3RvdGFsfTwvc3Bhbj48L2Rpdj5cclxuICAgICAgJHtpdGVtcy5tYXAoKGMpID0+IHRoaXMuYWRkUm93SFRNTChjLCBmYWxzZSkpLmpvaW4oJycpfVxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkUm93SFRNTChjOiBBZGRDYW5kaWRhdGUsIGN1c3RvbTogYm9vbGVhbik6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1yb3cke2N1c3RvbSA/ICcgYnpobS1hZGQtcm93LS1xdWVyeScgOiAnJ31cIiBkYXRhLWFkZC1rZXk9XCIke2VzY2FwZUh0bWwoYy5rZXkpfVwiJHtjdXN0b20gPyAnIGRhdGEtYWRkLWN1c3RvbScgOiAnJ30gZGF0YS1raW5kPVwiJHtjLmtpbmR9XCI+XHJcbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1hZGQtaWNcIiAke3N3YXRjaChjLmNvbG9yKX0+JHtpY29uSHRtbChjLmljb24sIDE2KX08L3NwYW4+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1tYWluXCI+PGRpdiBjbGFzcz1cImJ6aG0tYWRkLW5hbWVcIj48Yj4ke2VzY2FwZUh0bWwoYy5uYW1lKX08L2I+PHNwYW4gY2xhc3M9XCJiemhtLWFkZC10YWdcIiBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlSHRtbChjLmNvbG9yKX07YmFja2dyb3VuZDpjb2xvci1taXgoaW4gc3JnYiwgJHtlc2NhcGVIdG1sKGMuY29sb3IpfSA5JSwgdHJhbnNwYXJlbnQpXCI+JHtlc2NhcGVIdG1sKGMudGFnKX08L3NwYW4+PC9kaXY+XHJcbiAgICAgICAgPHNwYW4+JHtlc2NhcGVIdG1sKGMuc291cmNlVGV4dCl9PC9zcGFuPjwvZGl2PlxyXG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tYWRkLWJ0blwiIGRhdGEtYWRkLWFjdGlvbj4ke2ljb25IdG1sKCdwbHVzJywgMTIpfTxzcGFuPua3u+WKoDwvc3Bhbj48L2J1dHRvbj5cclxuICAgIDwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFscmVhZHlBZGRlZChjOiBBZGRDYW5kaWRhdGUpOiBib29sZWFuIHtcclxuICAgIGNvbnN0IGVudHJpZXMgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcclxuICAgIGlmIChjLnBhdGgpIHJldHVybiBlbnRyaWVzLnNvbWUoKGUpID0+IHRhcmdldE9mKGUpPy5wYXRoID09PSBjLnBhdGgpO1xyXG4gICAgaWYgKGMudXJsKSByZXR1cm4gZW50cmllcy5zb21lKChlKSA9PiB0YXJnZXRPZihlKT8udXJsID09PSBjLnVybCk7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICAvKiog57KY6LS055qE6ZO+5o6l77yaaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRv77ybb2JzaWRpYW46Ly8g5omn6KGM5pe26LWw5Y6f55Sf5Y2P6K6uICovXHJcbiAgcHJpdmF0ZSBsaW5rQ2FuZGlkYXRlKHZhbHVlOiBzdHJpbmcpOiBBZGRDYW5kaWRhdGUgfCBudWxsIHtcclxuICAgIGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XHJcbiAgICBpZiAoIXYpIHJldHVybiBudWxsO1xyXG4gICAgaWYgKCEvXihodHRwcz98b2JzaWRpYW58bWFpbHRvKTovaS50ZXN0KHYpKSByZXR1cm4gbnVsbDtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGtleTogJ2N1c3RvbScsXHJcbiAgICAgIGtpbmQ6ICdsaW5rJyxcclxuICAgICAgbmFtZTogbmFtZUZyb21MaW5rKHYpIHx8ICfpk77mjqUnLFxyXG4gICAgICBjb2xvcjogVEFSR0VUX0NPTE9SLmxpbmssXHJcbiAgICAgIGljb246IFRBUkdFVF9JQ09OLmxpbmssXHJcbiAgICAgIHNvdXJjZVRleHQ6IGRlc2NGcm9tTGluayh2KSxcclxuICAgICAgdGFnOiAn6ZO+5o6lJyxcclxuICAgICAgZGVzYzogZGVzY0Zyb21MaW5rKHYpLFxyXG4gICAgICB1cmw6IHYsXHJcbiAgICB9O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBmbGF0Q2FuZGlkYXRlcygpOiBBZGRDYW5kaWRhdGVbXSB7XHJcbiAgICByZXR1cm4gdGhpcy5hZGRHcm91cHMuZmxhdE1hcCgoZykgPT4gZy5pdGVtcyk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFkZENhbmRpZGF0ZShjOiBBZGRDYW5kaWRhdGUsIHJvdzogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGxldCBvayA9IGZhbHNlO1xyXG4gICAgaWYgKGMua2luZCA9PT0gJ2xpbmsnICYmIGMudXJsKSB7XHJcbiAgICAgIGlmICghaXNTYWZlRXh0ZXJuYWxVcmwoYy51cmwpKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZSgn6ZO+5o6l5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oeyBuYW1lOiBjLm5hbWUsIGtpbmQ6ICdsaW5rJywgdXJsOiBjLnVybCwgaWNvbjogYy5pY29uLCBjb2xvcjogYy5jb2xvciwgZGVzYzogYy5kZXNjIH0pO1xyXG4gICAgfSBlbHNlIGlmIChjLnBhdGgpIHtcclxuICAgICAgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcclxuICAgICAgICBuYW1lOiBjLm5hbWUsXHJcbiAgICAgICAga2luZDogYy5raW5kLFxyXG4gICAgICAgIHBhdGg6IGMucGF0aCxcclxuICAgICAgICBpY29uOiBjLmljb24sXHJcbiAgICAgICAgY29sb3I6IGMuY29sb3IsXHJcbiAgICAgICAgZGVzYzogYy5kZXNjLFxyXG4gICAgICB9KTtcclxuICAgIH1cclxuICAgIGlmICghb2spIHJldHVybjtcclxuICAgIHRoaXMubGFzdEFkZGVkID0gYy5rZXk7XHJcbiAgICByb3cuY2xhc3NMaXN0LmFkZCgnYnpobS1pcy1hZGRlZCcpO1xyXG4gICAgdGhpcy5wbHVnaW4ucmVuZGVyQWxsKCk7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIGlmICh0aGlzLm1vZGUgIT09ICdhZGQnIHx8ICF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICAgIHRoaXMucmVmcmVzaEFkZFJlc3VsdHMoKTtcclxuICAgIH0sIDE4MCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJlZnJlc2hBZGRSZXN1bHRzKCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICBjb25zdCBib3ggPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1hZGQtcmVzdWx0cycpO1xyXG4gICAgaWYgKGJveCkge1xyXG4gICAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSBib3guc2Nyb2xsVG9wO1xyXG4gICAgICBib3guaW5uZXJIVE1MID0gdGhpcy5hZGRSZXN1bHRzSFRNTCgpO1xyXG4gICAgICB0aGlzLmh5ZHJhdGVJY29ucyhib3gpO1xyXG4gICAgICBib3guc2Nyb2xsVG9wID0gdGhpcy5hZGRSZXN1bHRzU2Nyb2xsO1xyXG4gICAgfVxyXG4gICAgY29uc3QgY291bnQgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1hZGRlZC1jb3VudF0nKTtcclxuICAgIGlmIChjb3VudCkgY291bnQudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RoKTtcclxuICAgIGNvbnN0IGNoaXBzID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tYWRkLWNoaXBzJyk7XHJcbiAgICBpZiAoY2hpcHMpIGNoaXBzLmlubmVySFRNTCA9IHRoaXMuYWRkQ2hpcHNIVE1MKCk7XHJcbiAgfVxyXG5cclxuICAvKiog57uT5p6c5rua5Yiw5bqV77ya6L+Y5pyJ5pyq5riy5p+T55qE5bCx6L+95Yqg5LiA5om577yM5L+d55WZ5b2T5YmN5rua5Yqo5L2N572uICovXHJcbiAgcHJpdmF0ZSBoYW5kbGVTY3JvbGwoZTogRXZlbnQpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJveCA9IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0Py4oJ1tkYXRhLWFkZC1yZXN1bHRzXScpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIGlmICghYm94IHx8ICF0aGlzLmxheWVyPy5jb250YWlucyhib3gpKSByZXR1cm47XHJcbiAgICBjb25zdCB0b3RhbCA9IHRoaXMuYWRkR3JvdXBzLnJlZHVjZSgobiwgZykgPT4gbiArIGcuaXRlbXMubGVuZ3RoLCAwKSArICh0aGlzLmFkZEN1c3RvbSA/IDEgOiAwKTtcclxuICAgIGlmICh0aGlzLmFkZFJlbmRlcmVkID49IHRvdGFsKSByZXR1cm47XHJcbiAgICBpZiAoYm94LnNjcm9sbFRvcCArIGJveC5jbGllbnRIZWlnaHQgPj0gYm94LnNjcm9sbEhlaWdodCAtIDI0KSB7XHJcbiAgICAgIHRoaXMuYWRkUmVuZGVyZWQgKz0gMjA7XHJcbiAgICAgIGNvbnN0IHRvcCA9IGJveC5zY3JvbGxUb3A7XHJcbiAgICAgIGJveC5pbm5lckhUTUwgPSB0aGlzLmFkZFJlc3VsdHNIVE1MKCk7XHJcbiAgICAgIHRoaXMuaHlkcmF0ZUljb25zKGJveCk7XHJcbiAgICAgIGJveC5zY3JvbGxUb3AgPSB0b3A7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOiuvue9riAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgc2V0dGluZ3NIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCB0YWJzID0gW1xyXG4gICAgICB7IGlkOiAnZ2VuZXJhbCcsIG46ICfluLjop4QnLCBpOiAnZmxvYXQnIH0sXHJcbiAgICAgIHsgaWQ6ICdlbnRyaWVzJywgbjogJ+WFpeWPoycsIGk6ICdncmlwJywgYzogU3RyaW5nKHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aCkgfSxcclxuICAgICAgeyBpZDogJ3RpbWVsaW5lJywgbjogJ+aXtumXtOe6vycsIGk6ICdncmFwaCcsIGM6ICdMMicgfSxcclxuICAgIF07XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1jYXJkIGJ6aG0tbWRsLWNhcmQtLXNldFwiIHJvbGU9XCJkaWFsb2dcIiBhcmlhLW1vZGFsPVwidHJ1ZVwiIGFyaWEtbGFiZWw9XCLorr7nva5cIj5cclxuICAgICAgJHt0aGlzLm1vZGFsSGVhZCgn6K6+572uJyl9XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1zaGVsbFwiPlxyXG4gICAgICAgIDxuYXYgY2xhc3M9XCJiemhtLXNldC1uYXZcIiBhcmlhLWxhYmVsPVwi6K6+572u5YiG57uEXCI+XHJcbiAgICAgICAgICAke3RhYnMubWFwKCh0KSA9PiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLXNldC10YWIke3RoaXMuc2V0VGFiID09PSB0LmlkID8gJyBiemhtLWlzLW9uJyA6ICcnfVwiIGRhdGEtc2V0LXRhYj1cIiR7dC5pZH1cIj4ke2ljb25IdG1sKHQuaSwgMTQpfTxzcGFuPiR7dC5ufTwvc3Bhbj4ke3QuYyA/IGA8c3BhbiBjbGFzcz1cImJ6aG0tc2V0LWNvdW50XCI+JHt0LmN9PC9zcGFuPmAgOiAnJ308L2J1dHRvbj5gKS5qb2luKCcnKX1cclxuICAgICAgICA8L25hdj5cclxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcGFuZSBiemhtLW5vc2Nyb2xsXCI+JHt0aGlzLnNldHRpbmdzUGFuZUhUTUwoKX08L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC1mb290XCI+XHJcbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG4gYnpobS1tZGwtYnRuLS1wcmltYXJ5XCIgZGF0YS1tZGwtY2xvc2U+5a6M5oiQPC9idXR0b24+PC9kaXY+XHJcbiAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzZXR0aW5nc1BhbmVIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBpZiAodGhpcy5zZXRUYWIgPT09ICdlbnRyaWVzJykgcmV0dXJuIHRoaXMuZW50cmllc1BhbmVIVE1MKCk7XHJcbiAgICBpZiAodGhpcy5zZXRUYWIgPT09ICd0aW1lbGluZScpIHJldHVybiB0aGlzLnRpbWVsaW5lUGFuZUhUTUwoKTtcclxuICAgIHJldHVybiB0aGlzLmdlbmVyYWxQYW5lSFRNTCgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBnZW5lcmFsUGFuZUhUTUwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IHBjdCA9IHRoaXMuY3VycmVudFNwbGl0UGN0KCk7XHJcbiAgICBjb25zdCBmb3JtID0gdGhpcy5wbHVnaW4uZGVmYXVsdEZvcm07XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5bi46KeEPC9oND48L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1PuaJk+W8gOaXtjwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+m7mOiupOW9ouaAgScsIHVuZGVmaW5lZCwgdGhpcy5zZWdtZW50SFRNTCgnZm9ybScsIFtcclxuICAgICAgICAgIHsgdjogJ2Zsb2F0JywgbjogJ+a1rueqlycgfSxcclxuICAgICAgICAgIHsgdjogJ2JvdHRvbScsIG46ICflupXmoI8nIH0sXHJcbiAgICAgICAgICB7IHY6ICdsYXN0JywgbjogJ+S4iuasoScgfSxcclxuICAgICAgICBdLCBmb3JtLCAn6buY6K6k5b2i5oCBJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfnvKnnlaXlvaLmgIEnLCB1bmRlZmluZWQsIHRoaXMuc3dpdGNoSFRNTCgnaG92ZXItZXhwYW5kJywgdGhpcy5wbHVnaW4uaG92ZXJFeHBhbmQsICfnvKnnlaXlvaLmgIEnKSl9XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+aBouWkjeS4iuasoeS9jee9ricsIHVuZGVmaW5lZCwgdGhpcy5zd2l0Y2hIVE1MKCdyZXN0b3JlLWZsb2F0JywgdGhpcy5wbHVnaW4ucmVzdG9yZUZsb2F0LCAn5oGi5aSN5LiK5qyh5L2N572uJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmi5bliqjlvJXlr7wnLCB1bmRlZmluZWQsXHJcbiAgICAgICAgICAnPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1saW5rXCIgZGF0YS1yZXBsYXktaGludD7lho3nnIvkuIDmrKE8L2J1dHRvbj4nKX1cclxuICAgICAgPC9kaXY+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7lpJbop4I8L2g1PlxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfliqjmlYgnLCB1bmRlZmluZWQsIHRoaXMuc2VnbWVudEhUTUwoJ21vdGlvbicsIFtcclxuICAgICAgICAgIHsgdjogJ2Z1bGwnLCBuOiAn5a6M5pW0JyB9LFxyXG4gICAgICAgICAgeyB2OiAnbGl0ZScsIG46ICfovbsnIH0sXHJcbiAgICAgICAgICB7IHY6ICdvZmYnLCBuOiAn5YWzJyB9LFxyXG4gICAgICAgIF0sIHRoaXMucGx1Z2luLm1vdGlvblByZWYsICfliqjmlYjmoaPkvY0nKSl9XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+iIkumAguWvhuW6picsIHVuZGVmaW5lZCwgdGhpcy5zd2l0Y2hIVE1MKCdkZW5zaXR5JywgdGhpcy5wbHVnaW4uZGVuc2l0eSA9PT0gJ2NvbWZvcnQnLCAn6IiS6YCC5a+G5bqmJykpfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1Pua1rueqlzwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+m7mOiupOWwuuWvuCcsIHVuZGVmaW5lZCwgdGhpcy5zZWdtZW50SFRNTCgnc2l6ZScsIFtcclxuICAgICAgICAgIHsgdjogJzg0MCcsIG46ICc4NDAgw5cgNjAwJyB9LFxyXG4gICAgICAgICAgeyB2OiAnNzIwJywgbjogJzcyMCDDlyA1MjAnIH0sXHJcbiAgICAgICAgICB7IHY6ICdsYXN0JywgbjogJ+i3n+maj+S4iuasoScgfSxcclxuICAgICAgICBdLCB0aGlzLnBsdWdpbi5zaXplUHJlc2V0LCAn6buY6K6k5bC65a+46aKE6K6+JykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkuKTmoI/mr5TkvosnLCBg5YWl5Y+jICR7cGN0fSUgwrcg5pe26Ze057q/ICR7MTAwIC0gcGN0fSVgLCBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1saW5rXCIgZGF0YS1zcGxpdC1yZXNldD7lpI3kvY0gNDYlPC9idXR0b24+YCl9XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZ3JvdXBcIj48aDU+6ISa5pysPC9oNT5cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5omn6KGM6ISa5pys5YmN56Gu6K6kJywgdW5kZWZpbmVkLCB0aGlzLnN3aXRjaEhUTUwoJ3NjcmlwdC1jb25maXJtJywgdGhpcy5wbHVnaW4uZ2V0RGF0YSgpLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZSwgJ+aJp+ihjOiEmuacrOWJjeehruiupCcpKX1cclxuICAgICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW50cmllc1BhbmVIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcclxuICAgIGNvbnN0IHJvd3MgPSBhbGwubWFwKChlKSA9PiB7XHJcbiAgICAgIGNvbnN0IGhpZGRlbiA9IHRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKTtcclxuICAgICAgY29uc3Qgc3ViID0gZW50cnlTdWJUZXh0KGUpO1xyXG4gICAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1lbnRyeVwiIGRhdGEtZW50cnktaWQ9XCIke2VzY2FwZUh0bWwoZS5pZCl9XCI+XHJcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXNldC1ncmlwXCIgdGl0bGU9XCLmi5bliqjmjpLluo9cIj4ke2ljb25IdG1sKCdncmlwJywgMTIpfTwvc3Bhbj5cclxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tc2V0LWljXCIgc3R5bGU9XCJjb2xvcjoke2VzY2FwZUh0bWwoZS5jb2xvciB8fCAnIzZFNTZDRicpfTtiYWNrZ3JvdW5kOmNvbG9yLW1peChpbiBzcmdiLCAke2VzY2FwZUh0bWwoZS5jb2xvciB8fCAnIzZFNTZDRicpfSAxMSUsIHRyYW5zcGFyZW50KVwiPiR7ZW50cnlHbHlwaEh0bWwoZSwgMTMpfTwvc3Bhbj5cclxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtbWFpblwiPjxiPiR7ZXNjYXBlSHRtbChlLm5hbWUpfTwvYj48c3Bhbj4ke2VzY2FwZUh0bWwoc3ViKX08L3NwYW4+PC9kaXY+XHJcbiAgICAgICAgJHt0aGlzLnN3aXRjaEhUTUwoYGVudHJ5OiR7ZS5pZH1gLCAhaGlkZGVuLCBg5pi+56S65YWl5Y+jICR7ZS5uYW1lfWApfVxyXG4gICAgICA8L2Rpdj5gO1xyXG4gICAgfSkuam9pbignJyk7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5YWl5Y+jPC9oND48L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWVudHJpZXMgYnpobS1ub3Njcm9sbFwiPiR7cm93cyB8fCAnPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+6L+Y5rKh5pyJ5YWl5Y+jPC9wPid9PC9kaXY+XHJcbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1zZXQtYWRkYnRuXCIgZGF0YS1hZGQtb3Blbj4ke2ljb25IdG1sKCdwbHVzJywgMTMpfea3u+WKoOWFpeWPozwvYnV0dG9uPmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRpbWVsaW5lUGFuZUhUTUwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGRheXMgPSB0aGlzLnBsdWdpbi50aW1lbGluZURheXM7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5pe26Ze057q/PC9oND48L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1PuiusOW9lTwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+iusOW9leaIkeeahOaTjeS9nCcsICfor7vkuabjgIHlpI3kuaDjgIHorrDotKbov5nkupvliqjkvZzkvJrlh7rnjrDlnKjku4rlpKnnmoTml7bpl7Tnur8nLCB0aGlzLnN3aXRjaEhUTUwoJ3JlY29yZC10aW1lbGluZScsIHRoaXMucGx1Z2luLnJlY29yZFRpbWVsaW5lLCAn6K6w5b2V5oiR55qE5pON5L2cJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkv53nlZnojIPlm7QnLCAn6LaF6L+H6L+Z5Liq5pe26Ze055qE6K6w5b2V6Ieq5Yqo5pS26LW3JywgdGhpcy5zZWdtZW50SFRNTCgnZGF5cycsIFtcclxuICAgICAgICAgIHsgdjogJzcnLCBuOiAnNyDlpKknIH0sXHJcbiAgICAgICAgICB7IHY6ICczMCcsIG46ICczMCDlpKknIH0sXHJcbiAgICAgICAgICB7IHY6ICc5MCcsIG46ICc5MCDlpKknIH0sXHJcbiAgICAgICAgXSwgU3RyaW5nKGRheXMpLCAn5L+d55WZ6IyD5Zu0JykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmlbDmja7mupAnLCAn5pys5py66KGM5Li65rWBIMK3IHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb24nLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC1waWxsXCI+5Y+q6K+7PC9zcGFuPicpfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+5LyY5YWI6K+7IGJ6IOeahOWwj+apmOihjOS4uua1ge+8iHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb27vvInvvIznvLrlpLHmiJbmjZ/lnY/ml7blm57pgIDmnKzmnLrjgIzmiZPlvIDorrDlvZXjgI3vvJvkuI3mipPmraPmlofjgIHkuI3mipPljaHniYflhoXlrrnvvIzkuZ/kuI3ooaXlgYfmlbDmja7jgII8L3A+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1hY3Rpb25zXCI+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG5cIiBkYXRhLXRpbWVsaW5lLWV4cG9ydD4ke2ljb25IdG1sKCdkb3dubG9hZCcsIDEyKX3lr7zlh7ogSlNPTjwvYnV0dG9uPlxyXG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tZGFuZ2VyXCIgZGF0YS10aW1lbGluZS1jbGVhcj4ke2ljb25IdG1sKCd0cmFzaCcsIDEyKX3muIXnqbrorrDlvZU8L2J1dHRvbj48L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBtb2RhbEhlYWQodGl0bGU6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1oZWFkXCI+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC10aXRsZVwiPjxoMz4ke2VzY2FwZUh0bWwodGl0bGUpfTwvaDM+XHJcbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC14XCIgZGF0YS1tZGwtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiPiR7aWNvbkh0bWwoJ3gnLCAxNil9PC9idXR0b24+PC9kaXY+XHJcbiAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzZXRSb3dIVE1MKHRpdGxlOiBzdHJpbmcsIHN1Yjogc3RyaW5nIHwgdW5kZWZpbmVkLCBjb250cm9sOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgY29uc3Qgc3ViSFRNTCA9IHN1YiA/IGA8c3Bhbj4ke2VzY2FwZUh0bWwoc3ViKX08L3NwYW4+YCA6ICcnO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcm93XCI+PGRpdiBjbGFzcz1cImJ6aG0tc2V0LWxcIj48Yj4ke2VzY2FwZUh0bWwodGl0bGUpfTwvYj4ke3N1YkhUTUx9PC9kaXY+JHtjb250cm9sfTwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNlZ21lbnRIVE1MKFxyXG4gICAga2V5OiBzdHJpbmcsXHJcbiAgICBvcHRpb25zOiBBcnJheTx7IHY6IHN0cmluZzsgbjogc3RyaW5nIH0+LFxyXG4gICAgdmFsdWU6IHN0cmluZyxcclxuICAgIGxhYmVsPzogc3RyaW5nLFxyXG4gICk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1zZWdcIiByb2xlPVwiZ3JvdXBcIiR7bGFiZWwgPyBgIGFyaWEtbGFiZWw9XCIke2VzY2FwZUh0bWwobGFiZWwpfVwiYCA6ICcnfT4ke29wdGlvbnMubWFwKChvKSA9PiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgZGF0YS1zZXQtc2VnPVwiJHtlc2NhcGVIdG1sKGtleSl9XCIgZGF0YS12YWx1ZT1cIiR7ZXNjYXBlSHRtbChvLnYpfVwiIGFyaWEtcHJlc3NlZD1cIiR7by52ID09PSB2YWx1ZSA/ICd0cnVlJyA6ICdmYWxzZSd9XCIke28udiA9PT0gdmFsdWUgPyAnIGNsYXNzPVwiYnpobS1pcy1vblwiJyA6ICcnfT4ke2VzY2FwZUh0bWwoby5uKX08L2J1dHRvbj5gKS5qb2luKCcnKX08L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzd2l0Y2hIVE1MKGtleTogc3RyaW5nLCBvbjogYm9vbGVhbiwgbGFiZWw/OiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGA8bGFiZWwgY2xhc3M9XCJiemhtLXNldC1zd2l0Y2hcIj48aW5wdXQgdHlwZT1cImNoZWNrYm94XCIgZGF0YS1zZXQtdG9nZ2xlPVwiJHtlc2NhcGVIdG1sKGtleSl9XCIke2xhYmVsID8gYCBhcmlhLWxhYmVsPVwiJHtlc2NhcGVIdG1sKGxhYmVsKX1cImAgOiAnJ30ke29uID8gJyBjaGVja2VkJyA6ICcnfT48aT48L2k+PC9sYWJlbD5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjdXJyZW50U3BsaXRQY3QoKTogbnVtYmVyIHtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHJhdyA9IHBhcnNlRmxvYXQobG9jYWxTdG9yYWdlLmdldEl0ZW0oU1BMSVRfS0VZKSB8fCAnJyk7XHJcbiAgICAgIGlmIChyYXcgPj0gMC4yICYmIHJhdyA8PSAwLjgpIHJldHVybiBNYXRoLnJvdW5kKHJhdyAqIDEwMCk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgLyog5Y+W5LiN5Yiw5bCx5oyJ6buY6K6kICovXHJcbiAgICB9XHJcbiAgICByZXR1cm4gNDY7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGV4cG9ydFRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgY29uc3QgaXRlbXMgPSB0aGlzLnBsdWdpbi50aW1lbGluZVJlY29yZHMoKTtcclxuICAgIGNvbnN0IGFjdGlvbnMgPSBpdGVtcy5tYXAoKGl0KSA9PiAoe1xyXG4gICAgICBuYW1lOiBpdC5uYW1lLFxyXG4gICAgICB0aXRsZTogaXQudGl0bGUsXHJcbiAgICAgIHN1YjogaXQuc3ViLFxyXG4gICAgICBhdDogaXQuYXQgfHwgMCxcclxuICAgICAgdGltZTogaXQuYXQgPyBuZXcgRGF0ZShpdC5hdCkudG9JU09TdHJpbmcoKSA6IGAke2l0LmRheSB8fCAnJ30gJHtpdC50aW1lfWAudHJpbSgpLFxyXG4gICAgfSkpO1xyXG4gICAgY29uc3QgcGF5bG9hZCA9IHtcclxuICAgICAgYXBwOiAnYnogaG9tZScsXHJcbiAgICAgIHZlcnNpb246IHRoaXMucGx1Z2luLm1hbmlmZXN0LnZlcnNpb24sXHJcbiAgICAgIGV4cG9ydGVkQXQ6IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKSxcclxuICAgICAgcmFuZ2VEYXlzOiB0aGlzLnBsdWdpbi50aW1lbGluZURheXMsXHJcbiAgICAgIGFjdGlvbnMsXHJcbiAgICB9O1xyXG4gICAgY29uc3QgYmxvYiA9IG5ldyBCbG9iKFtKU09OLnN0cmluZ2lmeShwYXlsb2FkLCBudWxsLCAyKV0sIHsgdHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nIH0pO1xyXG4gICAgY29uc3QgdXJsID0gVVJMLmNyZWF0ZU9iamVjdFVSTChibG9iKTtcclxuICAgIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XHJcbiAgICBhLmhyZWYgPSB1cmw7XHJcbiAgICBhLmRvd25sb2FkID0gYGJ6LWhvbWUtdGltZWxpbmUtJHtuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApfS5qc29uYDtcclxuICAgIGEuY2xpY2soKTtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IFVSTC5yZXZva2VPYmplY3RVUkwodXJsKSwgMTUwMCk7XHJcbiAgICBuZXcgTm90aWNlKGDlt7Llr7zlh7ogJHthY3Rpb25zLmxlbmd0aH0g5p2h5pe26Ze057q/6K6w5b2VYCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNvbmZpcm1DbGVhclRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xyXG4gICAgICB0aXRsZTogJ+a4heepuuaXtumXtOe6vycsXHJcbiAgICAgIGJvZHk6ICfkvJrmuIXmjonmnKzmnLrmiZPlvIDorrDlvZXvvIzlubbmiormraTliLvkuYvliY3nmoQgYnog6KGM5Li65rWB5LuO5pys6Z2i5p2/6ZqQ6JeP77yb5YWl5Y+j44CB6KGM5Li65rWB5Y6f5paH5Lu26YO95LiN5Y+X5b2x5ZON44CCJyxcclxuICAgICAgY3RhOiAn5riF56m66K6w5b2VJyxcclxuICAgICAgZGFuZ2VyOiB0cnVlLFxyXG4gICAgICBvbkNvbmZpcm06ICgpID0+IHtcclxuICAgICAgICB0aGlzLnBsdWdpbi5jbGVhclRpbWVsaW5lKCk7XHJcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgICAgfSxcclxuICAgIH0pLm9wZW4oKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5LqL5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVDbGljayhlOiBNb3VzZUV2ZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtbWRsLWNsb3NlXScpKSB7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgdGFiID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtdGFiXScpO1xyXG4gICAgaWYgKHRhYikge1xyXG4gICAgICB0aGlzLnNldFRhYiA9IHRhYi5kYXRhc2V0LnNldFRhYiB8fCAnZ2VuZXJhbCc7XHJcbiAgICAgIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSAwO1xyXG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzKCk7XHJcbiAgICAgIHRhYi5mb2N1cygpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCBhZGQgPSB0YXJnZXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWFkZC1hY3Rpb25dJyk7XHJcbiAgICBpZiAoYWRkKSB7XHJcbiAgICAgIGNvbnN0IHJvdyA9IGFkZC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtleV0nKTtcclxuICAgICAgY29uc3Qga2V5ID0gcm93Py5kYXRhc2V0LmFkZEtleSB8fCAnJztcclxuICAgICAgY29uc3QgY2FuZGlkYXRlID0ga2V5ID09PSAnY3VzdG9tJ1xyXG4gICAgICAgID8gdGhpcy5hZGRDdXN0b21cclxuICAgICAgICA6IHRoaXMuZmxhdENhbmRpZGF0ZXMoKS5maW5kKChjKSA9PiBjLmtleSA9PT0ga2V5KTtcclxuICAgICAgaWYgKHJvdyAmJiBjYW5kaWRhdGUpIHRoaXMuYWRkQ2FuZGlkYXRlKGNhbmRpZGF0ZSwgcm93KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgbWFuYWdlID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1vcGVuLXNldHRpbmdzXScpO1xyXG4gICAgaWYgKG1hbmFnZSkge1xyXG4gICAgICB0aGlzLm9wZW5TZXR0aW5ncyhtYW5hZ2UuZGF0YXNldC5vcGVuU2V0dGluZ3MgfHwgJ2VudHJpZXMnLCAnYWRkJywgeyBxdWlldDogdHJ1ZSB9KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1hZGQtb3Blbl0nKSkge1xyXG4gICAgICB0aGlzLm9wZW5BZGQoJ3NldHRpbmdzJywgeyBxdWlldDogdHJ1ZSB9KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1yZXBsYXktaGludF0nKSkge1xyXG4gICAgICB0aGlzLnJlcGxheUdyaXBIaW50KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtc3BsaXQtcmVzZXRdJykpIHtcclxuICAgICAgdGhpcy5wbHVnaW4ucmVzZXRTcGxpdCh0aGlzLmNvcHlJZCk7XHJcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtdGltZWxpbmUtZXhwb3J0XScpKSB7XHJcbiAgICAgIHRoaXMuZXhwb3J0VGltZWxpbmUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS10aW1lbGluZS1jbGVhcl0nKSkge1xyXG4gICAgICB0aGlzLmNvbmZpcm1DbGVhclRpbWVsaW5lKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IHNlZyA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXNlZ10nKTtcclxuICAgIGlmIChzZWcpIHtcclxuICAgICAgY29uc3Qga2V5ID0gc2VnLmRhdGFzZXQuc2V0U2VnIHx8ICcnO1xyXG4gICAgICBjb25zdCB2YWx1ZSA9IHNlZy5kYXRhc2V0LnZhbHVlIHx8ICcnO1xyXG4gICAgICBpZiAoa2V5ID09PSAnZm9ybScgJiYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJyB8fCB2YWx1ZSA9PT0gJ2xhc3QnKSkge1xyXG4gICAgICAgIHRoaXMucGx1Z2luLnNldERlZmF1bHRGb3JtKHZhbHVlKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ2RheXMnICYmICh2YWx1ZSA9PT0gJzcnIHx8IHZhbHVlID09PSAnMzAnIHx8IHZhbHVlID09PSAnOTAnKSkge1xyXG4gICAgICAgIHRoaXMucGx1Z2luLnNldFRpbWVsaW5lRGF5cyhOdW1iZXIodmFsdWUpIGFzIDcgfCAzMCB8IDkwKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ21vdGlvbicgJiYgKHZhbHVlID09PSAnZnVsbCcgfHwgdmFsdWUgPT09ICdsaXRlJyB8fCB2YWx1ZSA9PT0gJ29mZicpKSB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uc2V0TW90aW9uKHZhbHVlKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ3NpemUnICYmICh2YWx1ZSA9PT0gJzg0MCcgfHwgdmFsdWUgPT09ICc3MjAnIHx8IHZhbHVlID09PSAnbGFzdCcpKSB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uc2V0U2l6ZVByZXNldCh2YWx1ZSk7XHJcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOWGjeeci+S4gOasoeaLluWKqOW8leWvvO+8muWuv+S4u+S+p+aPkOS+myByZXBsYXlHcmlwSGludCgp77yb5ou/5LiN5Yiw5pe255WZ5Lqk5o6l77yM5LiN6Zi75aGe6K6+572u5bGCICovXHJcbiAgcHJpdmF0ZSByZXBsYXlHcmlwSGludCgpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5wbHVnaW4uY29waWVzLmdldCh0aGlzLmNvcHlJZCk7XHJcbiAgICBjb25zdCBob3N0ID0gcnQ/Lmhvc3QgYXMgdW5rbm93biBhcyB7IHJlcGxheUdyaXBIaW50PzogKCkgPT4gdm9pZCB9IHwgdW5kZWZpbmVkO1xyXG4gICAgaWYgKHR5cGVvZiBob3N0Py5yZXBsYXlHcmlwSGludCA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICBob3N0LnJlcGxheUdyaXBIaW50KCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBuZXcgTm90aWNlKCfmi5bliqjlvJXlr7zlvoXlrr/kuLvkvqfmjqXlhaUgcmVwbGF5R3JpcEhpbnQoKScpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVJbnB1dChlOiBFdmVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xyXG4gICAgaWYgKCFpbnB1dC5tYXRjaGVzKCdbZGF0YS1hZGQtc2VhcmNoXScpKSByZXR1cm47XHJcbiAgICB0aGlzLmFkZFF1ZXJ5ID0gaW5wdXQudmFsdWU7XHJcbiAgICB0aGlzLmFkZFJlbmRlcmVkID0gMjA7XHJcbiAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xyXG4gICAgdGhpcy5zZWFyY2hEZWJvdW5jZWQoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlQ2hhbmdlKGU6IEV2ZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XHJcbiAgICBjb25zdCBrZXkgPSBpbnB1dC5kYXRhc2V0LnNldFRvZ2dsZTtcclxuICAgIGlmICgha2V5KSByZXR1cm47XHJcbiAgICBpZiAoa2V5ID09PSAnc2NyaXB0LWNvbmZpcm0nKSB7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldENvbmZpcm1TY3JpcHRzKGlucHV0LmNoZWNrZWQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAoa2V5ID09PSAnaG92ZXItZXhwYW5kJykge1xyXG4gICAgICB0aGlzLnBsdWdpbi5zZXRIb3ZlckV4cGFuZChpbnB1dC5jaGVja2VkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtleSA9PT0gJ3Jlc3RvcmUtZmxvYXQnKSB7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlc3RvcmVGbG9hdChpbnB1dC5jaGVja2VkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtleSA9PT0gJ3JlY29yZC10aW1lbGluZScpIHtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0UmVjb3JkVGltZWxpbmUoaW5wdXQuY2hlY2tlZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChrZXkgPT09ICdkZW5zaXR5Jykge1xyXG4gICAgICB0aGlzLnBsdWdpbi5zZXREZW5zaXR5KGlucHV0LmNoZWNrZWQgPyAnY29tZm9ydCcgOiAnbm9ybWFsJyk7XHJcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChrZXkuc3RhcnRzV2l0aCgnZW50cnk6JykpIHtcclxuICAgICAgY29uc3QgaWQgPSBrZXkuc2xpY2UoJ2VudHJ5OicubGVuZ3RoKTtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0Q29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBpZCwgIWlucHV0LmNoZWNrZWQpO1xyXG4gICAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcclxuICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgaWYgKGUua2V5ID09PSAnRXNjYXBlJykge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGUua2V5ICE9PSAnVGFiJykgcmV0dXJuO1xyXG4gICAgLy8g54Sm54K56Zm36Zix77yaVGFiIC8gU2hpZnQrVGFiIOWcqCBsYXllciDlhoXlvqrnjq/vvIzkuI3okL3liLDog4zmma8gT2JzaWRpYW5cclxuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5mb2N1c2FibGVJbkxheWVyKCk7XHJcbiAgICBpZiAoIWl0ZW1zLmxlbmd0aCkge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGFjdGl2ZSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgY29uc3QgaW5zaWRlID0gISFhY3RpdmUgJiYgdGhpcy5sYXllci5jb250YWlucyhhY3RpdmUpO1xyXG4gICAgY29uc3QgZmlyc3QgPSBpdGVtc1swXTtcclxuICAgIGNvbnN0IGxhc3QgPSBpdGVtc1tpdGVtcy5sZW5ndGggLSAxXTtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGNvbnN0IGlkeCA9IGFjdGl2ZSA/IGl0ZW1zLmluZGV4T2YoYWN0aXZlKSA6IC0xO1xyXG4gICAgaWYgKGUuc2hpZnRLZXkpIHtcclxuICAgICAgaWYgKCFpbnNpZGUgfHwgaWR4IDw9IDApIGxhc3QuZm9jdXMoKTtcclxuICAgICAgZWxzZSBpdGVtc1tpZHggLSAxXS5mb2N1cygpO1xyXG4gICAgfSBlbHNlIGlmICghaW5zaWRlIHx8IGlkeCA9PT0gaXRlbXMubGVuZ3RoIC0gMSkge1xyXG4gICAgICBmaXJzdC5mb2N1cygpO1xyXG4gICAgfSBlbHNlIGlmIChpZHggPCAwKSB7XHJcbiAgICAgIGZpcnN0LmZvY3VzKCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBpdGVtc1tpZHggKyAxXS5mb2N1cygpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog6K6+572u5bGC5Y6f5Zyw5pu05paw77ya5aSN55SoIGxheWVyIOS4jumBrue9qe+8jOWPquabv+aNoiBgLmJ6aG0tc2V0LXBhbmVgIOeahCBpbm5lckhUTUzvvIxcclxuICAgKiDkuI3mlbTnqpfph43mjILvvIjkuI3ph43mkq3lhaXlnLrjgIHkuI3nvKnmlL7vvInvvJvkv53nlZnmu5rliqjkvY3nva7vvIzph43nu5jlkI7mjIkga2V5IOaBouWkjeeEpueCueOAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgcmVuZGVyU2V0dGluZ3MocHJlc2VydmVTY3JvbGwgPSBmYWxzZSk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmxheWVyIHx8IHRoaXMubW9kZSAhPT0gJ3NldHRpbmdzJykgcmV0dXJuO1xyXG4gICAgY29uc3QgcGFuZSA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XHJcbiAgICBpZiAoIXBhbmUpIHtcclxuICAgICAgLy8g5YWc5bqV77yacGFuZSDkuKLlpLHmiY3mlbTnqpfmjaLvvIzlubbot7Pov4flhaXlnLpcclxuICAgICAgdGhpcy5tb3VudCh0aGlzLnNldHRpbmdzSFRNTCgpLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCB0b3AgPSBwcmVzZXJ2ZVNjcm9sbCA/IHBhbmUuc2Nyb2xsVG9wIDogMDtcclxuICAgIGNvbnN0IGZvY3VzS2V5ID0gdGhpcy5jYXB0dXJlRm9jdXNLZXkoKTtcclxuICAgIHBhbmUuaW5uZXJIVE1MID0gdGhpcy5zZXR0aW5nc1BhbmVIVE1MKCk7XHJcbiAgICB0aGlzLnN5bmNTZXRUYWJzKCk7XHJcbiAgICB0aGlzLmh5ZHJhdGVJY29ucyhwYW5lKTtcclxuICAgIHBhbmUuc2Nyb2xsVG9wID0gdG9wO1xyXG4gICAgdGhpcy5zZXR0aW5nc1Njcm9sbCA9IHRvcDtcclxuICAgIHRoaXMucmVzdG9yZUZvY3VzKGZvY3VzS2V5KTtcclxuICB9XHJcblxyXG4gIC8qKiDljp/lnLDmm7TmlrDlkI7lkIzmraXlt6bkvqflr7zoiKrnmoTpgInkuK3mgIHvvIjlr7zoiKrmjInpkq7mnKzouqvkuI3ph43nu5jvvIkgKi9cclxuICBwcml2YXRlIHN5bmNTZXRUYWJzKCk6IHZvaWQge1xyXG4gICAgdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC10YWJdJykuZm9yRWFjaCgoYnRuKSA9PiB7XHJcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLWlzLW9uJywgYnRuLmRhdGFzZXQuc2V0VGFiID09PSB0aGlzLnNldFRhYik7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDnu5npnaLmnb8v6K6+572u6aG15aSN55So77ya5oqK6K6+572u5bGC5rua5Yqo5L2N572u55WZ5L2PICovXHJcbiAgcHJpdmF0ZSBjYXB0dXJlU2V0dGluZ3NTY3JvbGwoKTogdm9pZCB7XHJcbiAgICBjb25zdCBwYW5lID0gdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XHJcbiAgICBpZiAocGFuZSkgdGhpcy5zZXR0aW5nc1Njcm9sbCA9IHBhbmUuc2Nyb2xsVG9wO1xyXG4gIH1cclxufVxyXG4iLCAiLyoqXG4gKiDpgJrnlKjnoa7orqTnqpfvvJrmiafooYzlupPlhoXohJrmnKzliY3nmoTmnIDlkI7kuIDpgZPpl7jjgIJcbiAqL1xuaW1wb3J0IHsgQXBwLCBNb2RhbCB9IGZyb20gJ29ic2lkaWFuJztcblxuZXhwb3J0IGludGVyZmFjZSBDb25maXJtT3B0aW9ucyB7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgY3RhPzogc3RyaW5nO1xuICBjYW5jZWw/OiBzdHJpbmc7XG4gIGRhbmdlcj86IGJvb2xlYW47XG4gIG9uQ29uZmlybTogKCkgPT4gdm9pZDtcbiAgb25DYW5jZWw/OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgQ29uZmlybU1vZGFsIGV4dGVuZHMgTW9kYWwge1xuICBwcml2YXRlIG9wdHM6IENvbmZpcm1PcHRpb25zO1xuICBwcml2YXRlIHNldHRsZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb3B0czogQ29uZmlybU9wdGlvbnMpIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMub3B0cyA9IG9wdHM7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwsIHRpdGxlRWwgfSA9IHRoaXM7XG4gICAgLyog57q45oSf5by55bGC5pivIGZpeGVkIHotaW5kZXggOTk577yb56Gu6K6k56qX5b+F6aG75YaN6auY5LiA5qGj77yM5ZCm5YiZ5Lya6KKr6K6+572u5Y2h5a6M5pW055uW5L2PICovXG4gICAgdGhpcy5jb250YWluZXJFbC5hZGRDbGFzcygnYnotaG9tZS1jb25maXJtLWNvbnRhaW5lcicpO1xuICAgIHRoaXMubW9kYWxFbC5hZGRDbGFzcygnYnotaG9tZS1jb25maXJtLW1vZGFsJyk7XG4gICAgdGl0bGVFbC5zZXRUZXh0KHRoaXMub3B0cy50aXRsZSk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0nKTtcbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6IHRoaXMub3B0cy5ib2R5IH0pO1xuXG4gICAgY29uc3QgYmFyID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtY29uZmlybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBiYXIuY3JlYXRlRWwoJ2J1dHRvbicsIHsgdGV4dDogdGhpcy5vcHRzLmNhbmNlbCB8fCAn5Y+W5raIJyB9KTtcbiAgICBjYW5jZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldHRsZWQgPSB0cnVlO1xuICAgICAgdGhpcy5vcHRzLm9uQ2FuY2VsPy4oKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9KTtcbiAgICBjb25zdCBvayA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywge1xuICAgICAgdGV4dDogdGhpcy5vcHRzLmN0YSB8fCAn56Gu5a6aJyxcbiAgICAgIGNsczogdGhpcy5vcHRzLmRhbmdlciA/ICdtb2Qtd2FybmluZycgOiAnbW9kLWN0YScsXG4gICAgfSk7XG4gICAgb2suYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldHRsZWQgPSB0cnVlO1xuICAgICAgdGhpcy5vcHRzLm9uQ29uZmlybSgpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIGlmICghdGhpcy5zZXR0bGVkKSB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDlhoXlrrnlhaXlj6PnmoTnsbvlnovlpJbop4LvvJrmlofku7blkI7nvIAg4oaSIOexu+WeiyAvIOWbvuaghyAvIOminOiJsiAvIOihjOWwvueBsOWtl+OAglxuICog6L+Z6YeM5Y+q5YGa57qv5Ye95pWw77yM5LiN56KwIE9ic2lkaWFuIEFQSe+8jOaWueS+v+mdouadv+WSjOiuvue9rumhteWFseeUqOOAglxuICovXG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5LCBFbnRyeVRhcmdldCwgRW50cnlUYXJnZXRLaW5kIH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5cbmV4cG9ydCBjb25zdCBUQVJHRVRfTEFCRUw6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICflkb3ku6QnLFxuICBub3RlOiAn56yU6K6wJyxcbiAgZmlsZTogJ+aWh+S7ticsXG4gIGltYWdlOiAn5Zu+54mHJyxcbiAgdmlkZW86ICfop4bpopEnLFxuICBhdWRpbzogJ+mfs+mikScsXG4gIGxpbms6ICfpk77mjqUnLFxuICBzY3JpcHQ6ICfohJrmnKwnLFxufTtcblxuLyoqIOWbvuagh+WQjeimgeWcqCBwYW5lbC50cyDnmoQgMjDDlzIwIOWbvuagh+ihqOmHjOWtmOWcqO+8jOWQpuWImea3u+WKoOe7k+aenOS8mua4suafk+aIkOepuueZveaWueWdlyAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9JQ09OOiBSZWNvcmQ8RW50cnlUYXJnZXRLaW5kLCBzdHJpbmc+ID0ge1xuICBjb21tYW5kOiAndGVybWluYWwnLFxuICBub3RlOiAnZmlsZS10ZXh0JyxcbiAgZmlsZTogJ2ZpbGUnLFxuICBpbWFnZTogJ2ltYWdlJyxcbiAgdmlkZW86ICdmaWxtJyxcbiAgYXVkaW86ICdtdXNpYycsXG4gIGxpbms6ICdsaW5rJyxcbiAgc2NyaXB0OiAnc3F1YXJlLXRlcm1pbmFsJyxcbn07XG5cbi8qKiDkuI4gYnog6aaW6aG15Z+f6Imy5ZCM5LiA5aWX5piO5bqm77yM5YaF5a6557G75Z6L55So5L2O6aWx5ZKM55qE5Yy65YiG6ImyICovXG5leHBvcnQgY29uc3QgVEFSR0VUX0NPTE9SOiBSZWNvcmQ8RW50cnlUYXJnZXRLaW5kLCBzdHJpbmc+ID0ge1xuICBjb21tYW5kOiAnIzdjNmVlNicsXG4gIG5vdGU6ICcjYzA4YTNlJyxcbiAgZmlsZTogJyM4YThmOTknLFxuICBpbWFnZTogJyMyZjllNWYnLFxuICB2aWRlbzogJyNjMjU1NTUnLFxuICBhdWRpbzogJyMzZDdiZDYnLFxuICBsaW5rOiAnIzNkN2JkNicsXG4gIHNjcmlwdDogJyNhMzNkMmEnLFxufTtcblxuY29uc3QgSU1BR0VfRVhUID0gbmV3IFNldChbJ3BuZycsICdqcGcnLCAnanBlZycsICdnaWYnLCAnd2VicCcsICdhdmlmJywgJ2JtcCcsICdzdmcnXSk7XG5jb25zdCBWSURFT19FWFQgPSBuZXcgU2V0KFsnbXA0JywgJ3dlYm0nLCAnbW92JywgJ21rdicsICdhdmknLCAnbTR2J10pO1xuY29uc3QgQVVESU9fRVhUID0gbmV3IFNldChbJ21wMycsICd3YXYnLCAnbTRhJywgJ2ZsYWMnLCAnb2dnJywgJ2FhYyddKTtcbmNvbnN0IFNDUklQVF9FWFQgPSBuZXcgU2V0KFsnanMnXSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBleHRPZihwYXRoOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBiYXNlID0gcGF0aC5zcGxpdCgnLycpLnBvcCgpIHx8ICcnO1xuICBjb25zdCBkb3QgPSBiYXNlLmxhc3RJbmRleE9mKCcuJyk7XG4gIHJldHVybiBkb3QgPj0gMCA/IGJhc2Uuc2xpY2UoZG90ICsgMSkudG9Mb3dlckNhc2UoKSA6ICcnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaW5mZXJUYXJnZXRLaW5kKHBhdGg6IHN0cmluZyk6IEVudHJ5VGFyZ2V0S2luZCB7XG4gIGNvbnN0IGV4dCA9IGV4dE9mKHBhdGgpO1xuICBpZiAoZXh0ID09PSAnbWQnIHx8IGV4dCA9PT0gJ21hcmtkb3duJykgcmV0dXJuICdub3RlJztcbiAgaWYgKElNQUdFX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdpbWFnZSc7XG4gIGlmIChWSURFT19FWFQuaGFzKGV4dCkpIHJldHVybiAndmlkZW8nO1xuICBpZiAoQVVESU9fRVhULmhhcyhleHQpKSByZXR1cm4gJ2F1ZGlvJztcbiAgaWYgKFNDUklQVF9FWFQuaGFzKGV4dCkpIHJldHVybiAnc2NyaXB0JztcbiAgcmV0dXJuICdmaWxlJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRhcmdldE9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IEVudHJ5VGFyZ2V0IHwgbnVsbCB7XG4gIGlmIChlbnRyeS50YXJnZXQpIHJldHVybiBlbnRyeS50YXJnZXQ7XG4gIGlmIChlbnRyeS5jb21tYW5kKSByZXR1cm4geyBraW5kOiAnY29tbWFuZCcsIGNvbW1hbmQ6IGVudHJ5LmNvbW1hbmQgfTtcbiAgcmV0dXJuIG51bGw7XG59XG5cbi8qKiDooYzlsL7ngbDlrZfvvJrlhoXlrrnlhaXlj6PmoIfnsbvlnovvvJvlkb3ku6TlhaXlj6PkuI3moIfvvIjlkb3ku6TlkI3lt7Lnu4/or7TmmI7nlKjpgJTvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBiYWRnZU9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gIGNvbnN0IHRhcmdldCA9IGVudHJ5LnRhcmdldDtcbiAgaWYgKCF0YXJnZXQpIHJldHVybiAnJztcbiAgcmV0dXJuIFRBUkdFVF9MQUJFTFt0YXJnZXQua2luZF07XG59XG5cbi8qKiDlhaXlj6Ppu5jorqTlm77moIfvvJvnlKjmiLfmsqHmjIflrprml7bmjInnm67moIfnsbvlnovnu5kgKi9cbmV4cG9ydCBmdW5jdGlvbiBpY29uT2ZUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgaWYgKGVudHJ5Lmljb24gJiYgZW50cnkuaWNvbiAhPT0gJ2JveCcpIHJldHVybiBlbnRyeS5pY29uO1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIHJldHVybiB0YXJnZXQgPyBUQVJHRVRfSUNPTlt0YXJnZXQua2luZF0gOiAnYm94Jztcbn1cblxuLyoqIOWFpeWPo+m7mOiupOminOiJsu+8m+eUqOaIt+ayoeaMh+WumuaXtuaMieebruagh+exu+Wei+e7mSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbG9yT2ZUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHwgdW5kZWZpbmVkIHtcbiAgaWYgKGVudHJ5LmNvbG9yKSByZXR1cm4gZW50cnkuY29sb3I7XG4gIGNvbnN0IHRhcmdldCA9IGVudHJ5LnRhcmdldDtcbiAgcmV0dXJuIHRhcmdldCA/IFRBUkdFVF9DT0xPUlt0YXJnZXQua2luZF0gOiB1bmRlZmluZWQ7XG59XG5cbi8qKiDku47kuIDmnaHlupPlhoXot6/lvoTnlJ/miJDlhaXlj6Ppu5jorqTlkI3vvJrljrvmianlsZXlkI3vvIzlj5bmlofku7blkI0gKi9cbmV4cG9ydCBmdW5jdGlvbiBuYW1lRnJvbVBhdGgocGF0aDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgYmFzZSA9IHBhdGguc3BsaXQoJy8nKS5wb3AoKSB8fCBwYXRoO1xuICBjb25zdCBkb3QgPSBiYXNlLmxhc3RJbmRleE9mKCcuJyk7XG4gIHJldHVybiBkb3QgPiAwID8gYmFzZS5zbGljZSgwLCBkb3QpIDogYmFzZTtcbn1cblxuLyoqIOWklumDqOmTvuaOpeWPquaUvuihjCBodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG/vvIzpgb/lhY3mioogZmlsZTovLyDkuYvnsbvloZ7ov5vpnaLmnb8gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1NhZmVFeHRlcm5hbFVybCh1cmw6IHN0cmluZyk6IGJvb2xlYW4ge1xuICByZXR1cm4gL14oaHR0cHM/OnxvYnNpZGlhbjp8bWFpbHRvOikvaS50ZXN0KHVybC50cmltKCkpO1xufVxuXG4vKiog5paH5pys5pys6Lqr5piv5LiN5piv5LiA5p2hIFVSTO+8iOaXp+aVsOaNrumHjOiHquWKqOWGmei/m+WOu+eahOWJr+agh+mimO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzVXJsVGV4dCh2YWx1ZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIHJldHVybiAvXihodHRwcz86fG9ic2lkaWFuOnxtYWlsdG86KS9pLnRlc3QoKHZhbHVlIHx8ICcnKS50cmltKCkpO1xufVxuXG4vKiogb2JzaWRpYW46Ly8g55qEIGFjdGlvbiDnu5nkuK3mlofnn63lkI3vvJtvcGVuIC8gbmV3IC8gc2VhcmNoIOS4juWOn+eUn+WNj+iuruS4gOiHtCAqL1xuY29uc3QgTElOS19BQ1RJT05fTkFNRVM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIG9wZW46ICfmiZPlvIDnrJTorrAnLFxuICBuZXc6ICfmlrDlu7rnrJTorrAnLFxuICBzZWFyY2g6ICfmkJzntKLnrJTorrAnLFxuICAnYWR2YW5jZWQtdXJpJzogJ+WRveS7pCcsXG4gICdhZHYtdXJpJzogJ+WRveS7pCcsXG59O1xuXG5leHBvcnQgaW50ZXJmYWNlIExpbmtJbmZvIHtcbiAgc2NoZW1lOiBzdHJpbmc7XG4gIC8qKiBvYnNpZGlhbjovLyDnmoQgYWN0aW9u77yM5oiW572R6aG15Z+f5ZCNICovXG4gIGFjdGlvbjogc3RyaW5nO1xuICB2YXVsdDogc3RyaW5nO1xuICAvKiogZmlsZSDlj4LmlbDvvIhVUkxTZWFyY2hQYXJhbXMg5bey6Kej56CB77yM5Y+v6IO95piv5bqT5YaF55uu5b2V6Lev5b6E77yJICovXG4gIGZpbGU6IHN0cmluZztcbn1cblxuLyoqIOaKiumTvuaOpeaLhuaIkOWPr+ivu+S/oeaBr++8m+S4jeiupOivhueahOWNj+iurui/lOWbniBudWxsICovXG5leHBvcnQgZnVuY3Rpb24gbGlua0luZm9PZih1cmw6IHN0cmluZyk6IExpbmtJbmZvIHwgbnVsbCB7XG4gIGNvbnN0IHJhdyA9ICh1cmwgfHwgJycpLnRyaW0oKTtcbiAgY29uc3Qgc2VwID0gcmF3LmluZGV4T2YoJzonKTtcbiAgaWYgKHNlcCA8PSAwKSByZXR1cm4gbnVsbDtcbiAgY29uc3Qgc2NoZW1lID0gcmF3LnNsaWNlKDAsIHNlcCkudG9Mb3dlckNhc2UoKTtcbiAgaWYgKCEvXihodHRwcz98b2JzaWRpYW58bWFpbHRvKSQvLnRlc3Qoc2NoZW1lKSkgcmV0dXJuIG51bGw7XG4gIGlmIChzY2hlbWUgPT09ICdtYWlsdG8nKSByZXR1cm4geyBzY2hlbWUsIGFjdGlvbjogcmF3LnNsaWNlKHNlcCArIDEpLCB2YXVsdDogJycsIGZpbGU6ICcnIH07XG4gIHRyeSB7XG4gICAgY29uc3QgdSA9IG5ldyBVUkwocmF3KTtcbiAgICByZXR1cm4ge1xuICAgICAgc2NoZW1lLFxuICAgICAgYWN0aW9uOiB1Lmhvc3RuYW1lIHx8ICcnLFxuICAgICAgdmF1bHQ6IHUuc2VhcmNoUGFyYW1zLmdldCgndmF1bHQnKSB8fCAnJyxcbiAgICAgIGZpbGU6IHUuc2VhcmNoUGFyYW1zLmdldCgnZmlsZScpIHx8ICcnLFxuICAgIH07XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiB7IHNjaGVtZSwgYWN0aW9uOiAnJywgdmF1bHQ6ICcnLCBmaWxlOiAnJyB9O1xuICB9XG59XG5cbi8qKiDpk77mjqXlhaXlj6Ppu5jorqTlkI3vvJpvYnNpZGlhbjovLyDkvJjlhYggZmlsZSDnmoTmlofku7blkI3vvJvlhbbkvZnmjInliqjkvZwgLyDln5/lkI3nu5nnn63lkI0gKi9cbmV4cG9ydCBmdW5jdGlvbiBuYW1lRnJvbUxpbmsodXJsOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBpbmZvID0gbGlua0luZm9PZih1cmwpO1xuICBpZiAoIWluZm8pIHJldHVybiAnJztcbiAgaWYgKGluZm8uc2NoZW1lID09PSAnb2JzaWRpYW4nKSB7XG4gICAgaWYgKGluZm8uZmlsZSkge1xuICAgICAgY29uc3QgYmFzZSA9IGluZm8uZmlsZS5zcGxpdCgnLycpLmZpbHRlcihCb29sZWFuKS5wb3AoKSB8fCBpbmZvLmZpbGU7XG4gICAgICByZXR1cm4gbmFtZUZyb21QYXRoKGJhc2UpLnRyaW0oKSB8fCAn5omT5byA56yU6K6wJztcbiAgICB9XG4gICAgcmV0dXJuIExJTktfQUNUSU9OX05BTUVTW2luZm8uYWN0aW9uLnRvTG93ZXJDYXNlKCldIHx8ICdPYnNpZGlhbiDpk77mjqUnO1xuICB9XG4gIGlmIChpbmZvLnNjaGVtZSA9PT0gJ21haWx0bycpIHJldHVybiAn6YKu5Lu26ZO+5o6lJztcbiAgY29uc3QgaG9zdCA9IGluZm8uYWN0aW9uLnJlcGxhY2UoL153d3dcXC4vaSwgJycpO1xuICByZXR1cm4gaG9zdCB8fCAn572R6aG16ZO+5o6lJztcbn1cblxuLyoqIOmTvuaOpeWFpeWPo+WJr+agh+mimO+8muS4gOWPpeivneivtOaYjuWug+aMh+WQkeWTqu+8jOS4jeWGjeaKiuaVtOadoSBVUkwg5aGe6L+b5YiX6KGoICovXG5leHBvcnQgZnVuY3Rpb24gZGVzY0Zyb21MaW5rKHVybDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgaW5mbyA9IGxpbmtJbmZvT2YodXJsKTtcbiAgaWYgKCFpbmZvKSByZXR1cm4gdXJsO1xuICBpZiAoaW5mby5zY2hlbWUgPT09ICdvYnNpZGlhbicpIHtcbiAgICBpZiAoaW5mby5maWxlKSByZXR1cm4gYOW6k+WGheeslOiusCDCtyAke2luZm8uZmlsZX1gO1xuICAgIGlmIChpbmZvLnZhdWx0KSByZXR1cm4gYE9ic2lkaWFuIMK3ICR7aW5mby52YXVsdH1gO1xuICAgIHJldHVybiBMSU5LX0FDVElPTl9OQU1FU1tpbmZvLmFjdGlvbi50b0xvd2VyQ2FzZSgpXSB8fCAnT2JzaWRpYW4g6ZO+5o6lJztcbiAgfVxuICBpZiAoaW5mby5zY2hlbWUgPT09ICdtYWlsdG8nKSByZXR1cm4gJ+mCruS7tumTvuaOpSc7XG4gIGNvbnN0IGhvc3QgPSBpbmZvLmFjdGlvbi5yZXBsYWNlKC9ed3d3XFwuL2ksICcnKTtcbiAgcmV0dXJuIGhvc3QgPyBg572R6aG1IMK3ICR7aG9zdH1gIDogJ+e9kemhtemTvuaOpSc7XG59XG5cbi8qKiDlhaXlj6PliJfooajlia/moIfpopjvvJrnlKjmiLflhpnnmoTor7TmmI7kvJjlhYjvvJvoh6rliqjnlJ/miJDnmoTmlbTmnaEgVVJMIOaNouaIkOWPr+ivu+aPj+i/sCAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVudHJ5U3ViVGV4dChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBjb25zdCB0YXJnZXQgPSB0YXJnZXRPZihlbnRyeSk7XG4gIGNvbnN0IGRlc2MgPSAoZW50cnkuZGVzYyB8fCAnJykudHJpbSgpO1xuICBpZiAoZGVzYyAmJiAhaXNVcmxUZXh0KGRlc2MpKSByZXR1cm4gZGVzYztcbiAgaWYgKHRhcmdldD8ua2luZCA9PT0gJ2xpbmsnICYmIHRhcmdldC51cmwpIHJldHVybiBkZXNjRnJvbUxpbmsodGFyZ2V0LnVybCk7XG4gIGlmICh0YXJnZXQ/LnBhdGgpIHJldHVybiB0YXJnZXQucGF0aDtcbiAgaWYgKHRhcmdldD8uY29tbWFuZCkgcmV0dXJuIHRhcmdldC5jb21tYW5kO1xuICByZXR1cm4gZW50cnkuaWQ7XG59XG5cbi8qKiDml6fmlbDmja7ov4Hnp7vvvJpuYW1lIOaYr+S4jeaYr+aXp+eJiOaLvyBob3N0IC8gYWN0aW9uIOW9k+WQjeWtl+eVmeS4i+eahOacuuWZqOWQjSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzTWFjaGluZUxpbmtOYW1lKG5hbWU6IHN0cmluZywgdXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgY29uc3QgdHJpbW1lZCA9IChuYW1lIHx8ICcnKS50cmltKCk7XG4gIGlmICghdHJpbW1lZCkgcmV0dXJuIHRydWU7XG4gIGlmICh0cmltbWVkID09PSAodXJsIHx8ICcnKS50cmltKCkpIHJldHVybiB0cnVlO1xuICBjb25zdCBpbmZvID0gbGlua0luZm9PZih1cmwpO1xuICBpZiAoIWluZm8pIHJldHVybiBmYWxzZTtcbiAgcmV0dXJuIHRyaW1tZWQudG9Mb3dlckNhc2UoKSA9PT0gaW5mby5hY3Rpb24udG9Mb3dlckNhc2UoKTtcbn1cbiIsICIvKipcclxuICog5bqT5YaF57Si5byV77ya5LiA5qyh5omr5o+P77yM5LmL5ZCO5Y+q5p+l5YaF5a2Y44CCXHJcbiAqXHJcbiAqIOWlkee6pu+8iDIwMjYtMTItMDcg5Ya757uT77yM55WM6Z2i5L6n5Y+q5oyJ6L+Z5Liq562+5ZCN6LCD55So77yJ77yaXHJcbiAqICAgY29uc3QgaWR4ID0gbmV3IFZhdWx0SW5kZXgoYXBwKTtcclxuICogICBpZHguYnVpbGQoKSAgICAgICAgLy8g6aaW5qyh5omr5o+P77yb5bey5pyJ57Si5byV5LiU5pyq572u6ISP5pe2IE8oMSkg6L+U5Zue5p2h55uu5pWwXHJcbiAqICAgaWR4LmludmFsaWRhdGUoKSAgIC8vIOW6k+WPmOabtOaXtue9ruiEj++8jOS4i+asoSBidWlsZC9zZWFyY2gg6YeN5bu6XHJcbiAqICAgaWR4LnNlYXJjaChxLCA1MCkgIC8vIOi/lOWbnuaMieWIhuaVsOmZjeW6j+eahOWRveS4re+8jOacgOWkmiBsaW1pdCDmnaFcclxuICogICBpZHguYnlQYXRoKHApIC8gaWR4LmJ5TmFtZShuKVxyXG4gKlxyXG4gKiDorr7orqHnuqbmnZ/vvJpcclxuICogLSDmnoTpgKDlhaXlj4Llj6ropoHmsYLmnIDlsI/nu5PmnoTljJbmjqXlj6MgZ2V0RmlsZXMoKe+8jOS4jeebtOaOpeS+nei1liBPYnNpZGlhbiBBcHAg6L+Q6KGM5pe277ybXHJcbiAqICAgT2JzaWRpYW4gQXBwIOe7k+aehOS4iua7oei2s++8iGFwcC52YXVsdC5nZXRGaWxlcygp77yJ77yM5Y+v55u05o6l5Lyg5YWl6ICM5LiN5oql6ZSZ44CCXHJcbiAqIC0g5q+P56+H5Y+q5a2Y5LiA5qyhIHsgcGF0aCwgbmFtZSwgZGlyLCBleHQsIGtpbmQsIG10aW1lIH3vvIzkuI3lgZogcGVyLWtleXN0cm9rZSDnmoTlupPorr/pl67jgIJcclxuICogLSBzZWFyY2gg5Y+q6K+75YaF5a2Y5pWw57uE77yM5pegIERPTeOAgeaXoOagvOW8j+WMluOAglxyXG4gKiAtIOinhumikS/pn7PpopEv5Zu+54mH5oyJ5omp5bGV5ZCN5Yik5a6a77yM5LiN6aKd5aSW5omr55uY44CCXHJcbiAqL1xyXG5cclxuZXhwb3J0IHR5cGUgSW5kZXhLaW5kID0gJ25vdGUnIHwgJ2ltYWdlJyB8ICd2aWRlbycgfCAnYXVkaW8nIHwgJ3BkZicgfCAnc2NyaXB0JyB8ICdmaWxlJztcclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgSW5kZXhFbnRyeSB7XHJcbiAgcGF0aDogc3RyaW5nO1xyXG4gIG5hbWU6IHN0cmluZztcclxuICBkaXI6IHN0cmluZztcclxuICBleHQ6IHN0cmluZztcclxuICBraW5kOiBJbmRleEtpbmQ7XHJcbiAgbXRpbWU6IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IGludGVyZmFjZSBTZWFyY2hIaXQge1xyXG4gIGVudHJ5OiBJbmRleEVudHJ5O1xyXG4gIHNjb3JlOiBudW1iZXI7XHJcbn1cclxuXHJcbi8qKiDmnIDlsI/mlofku7bnu5PmnoTvvJrkuI4gT2JzaWRpYW4gVEZpbGUg57uT5p6E5YW85a6577yMc3RhdCDlj6/nvLrnnIHjgIIgKi9cclxuZXhwb3J0IGludGVyZmFjZSBJbmRleEZpbGVTdGF0IHtcclxuICBtdGltZT86IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IGludGVyZmFjZSBJbmRleEZpbGUge1xyXG4gIHBhdGg6IHN0cmluZztcclxuICBzdGF0PzogSW5kZXhGaWxlU3RhdDtcclxufVxyXG5cclxuLyoqIOacgOWwj+aVsOaNrua6kO+8muWPqumcgOimgeiDveWIl+WHuuaWh+S7tuOAgiAqL1xyXG5leHBvcnQgaW50ZXJmYWNlIEluZGV4U291cmNlIHtcclxuICBnZXRGaWxlcygpOiBJbmRleEZpbGVbXTtcclxufVxyXG5cclxuLyoqXHJcbiAqIOaehOmAoOWFpeWPgu+8mk9ic2lkaWFuIEFwcO+8iOWPliBhcHAudmF1bHQuZ2V0RmlsZXMoKe+8ieaIluebtOaOpeWunueOsCBnZXRGaWxlcygpIOeahOWvueixoeOAglxyXG4gKiDnsbvlnovkuLrnu5PmnoTljJbmjqXlj6PvvIzkuI0gaW1wb3J0IG9ic2lkaWFuIOi/kOihjOaXtuexu+Wei+OAglxyXG4gKi9cclxuZXhwb3J0IHR5cGUgSW5kZXhIb3N0ID0geyB2YXVsdDogSW5kZXhTb3VyY2UgfSB8IEluZGV4U291cmNlO1xyXG5cclxuY29uc3QgS0lORF9CWV9FWFQ6IFJlY29yZDxzdHJpbmcsIEluZGV4S2luZD4gPSB7XHJcbiAgbWQ6ICdub3RlJywgbWFya2Rvd246ICdub3RlJywgY2FudmFzOiAnbm90ZScsXHJcbiAgcG5nOiAnaW1hZ2UnLCBqcGc6ICdpbWFnZScsIGpwZWc6ICdpbWFnZScsIGdpZjogJ2ltYWdlJywgd2VicDogJ2ltYWdlJywgc3ZnOiAnaW1hZ2UnLCBibXA6ICdpbWFnZScsIGF2aWY6ICdpbWFnZScsXHJcbiAgbXA0OiAndmlkZW8nLCBtb3Y6ICd2aWRlbycsIG1rdjogJ3ZpZGVvJywgd2VibTogJ3ZpZGVvJywgYXZpOiAndmlkZW8nLCBtNHY6ICd2aWRlbycsIGZsdjogJ3ZpZGVvJywgd212OiAndmlkZW8nLFxyXG4gIG1wMzogJ2F1ZGlvJywgd2F2OiAnYXVkaW8nLCBtNGE6ICdhdWRpbycsIGZsYWM6ICdhdWRpbycsIG9nZzogJ2F1ZGlvJywgYWFjOiAnYXVkaW8nLFxyXG4gIHBkZjogJ3BkZicsXHJcbiAganM6ICdzY3JpcHQnLFxyXG59O1xyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIGtpbmRPZkV4dChleHQ6IHN0cmluZyk6IEluZGV4S2luZCB7XHJcbiAgcmV0dXJuIEtJTkRfQllfRVhUW2V4dC50b0xvd2VyQ2FzZSgpXSB8fCAnZmlsZSc7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHNwbGl0UGF0aChwYXRoOiBzdHJpbmcpOiB7IGRpcjogc3RyaW5nOyBuYW1lOiBzdHJpbmc7IGV4dDogc3RyaW5nOyBiYXNlOiBzdHJpbmcgfSB7XHJcbiAgY29uc3Qgc2xhc2ggPSBwYXRoLmxhc3RJbmRleE9mKCcvJyk7XHJcbiAgY29uc3QgZGlyID0gc2xhc2ggPj0gMCA/IHBhdGguc2xpY2UoMCwgc2xhc2gpIDogJyc7XHJcbiAgY29uc3QgbmFtZSA9IHNsYXNoID49IDAgPyBwYXRoLnNsaWNlKHNsYXNoICsgMSkgOiBwYXRoO1xyXG4gIGNvbnN0IGRvdCA9IG5hbWUubGFzdEluZGV4T2YoJy4nKTtcclxuICBjb25zdCBleHQgPSBkb3QgPiAwID8gbmFtZS5zbGljZShkb3QgKyAxKS50b0xvd2VyQ2FzZSgpIDogJyc7XHJcbiAgY29uc3QgYmFzZSA9IGRvdCA+IDAgPyBuYW1lLnNsaWNlKDAsIGRvdCkgOiBuYW1lO1xyXG4gIHJldHVybiB7IGRpciwgbmFtZSwgZXh0LCBiYXNlIH07XHJcbn1cclxuXHJcbmludGVyZmFjZSBJbnRlcm5hbEhpdCB7XHJcbiAgZW50cnk6IEluZGV4RW50cnk7XHJcbiAgc2NvcmU6IG51bWJlcjtcclxuICB0aWVyOiBudW1iZXI7XHJcbiAgbmFtZUxlbjogbnVtYmVyO1xyXG4gIGRlcHRoOiBudW1iZXI7XHJcbiAgcGF0aExlbjogbnVtYmVyO1xyXG59XHJcblxyXG5leHBvcnQgY2xhc3MgVmF1bHRJbmRleCB7XHJcbiAgcHJpdmF0ZSBzb3VyY2U6IEluZGV4U291cmNlO1xyXG4gIHByaXZhdGUgZW50cmllczogSW5kZXhFbnRyeVtdID0gW107XHJcbiAgcHJpdmF0ZSBuYW1lTG93ZXI6IHN0cmluZ1tdID0gW107XHJcbiAgcHJpdmF0ZSBwYXRoTG93ZXI6IHN0cmluZ1tdID0gW107XHJcbiAgcHJpdmF0ZSBwYXRoRGVwdGg6IG51bWJlcltdID0gW107XHJcbiAgcHJpdmF0ZSBieVBhdGhNYXAgPSBuZXcgTWFwPHN0cmluZywgSW5kZXhFbnRyeT4oKTtcclxuICBwcml2YXRlIGJ5TmFtZU1hcCA9IG5ldyBNYXA8c3RyaW5nLCBJbmRleEVudHJ5PigpO1xyXG4gIHByaXZhdGUgYnlCYXNlTmFtZU1hcCA9IG5ldyBNYXA8c3RyaW5nLCBJbmRleEVudHJ5PigpO1xyXG4gIHByaXZhdGUgYnVpbHQgPSBmYWxzZTtcclxuICBwcml2YXRlIGRpcnR5ID0gZmFsc2U7XHJcblxyXG4gIGNvbnN0cnVjdG9yKGhvc3Q6IEluZGV4SG9zdCkge1xyXG4gICAgdGhpcy5zb3VyY2UgPSAndmF1bHQnIGluIGhvc3QgPyBob3N0LnZhdWx0IDogaG9zdDtcclxuICB9XHJcblxyXG4gIGdldCBzaXplKCk6IG51bWJlciB7XHJcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzLmxlbmd0aDtcclxuICB9XHJcblxyXG4gIGdldCBpc0J1aWx0KCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuYnVpbHQ7XHJcbiAgfVxyXG5cclxuICAvKipcclxuICAgKiDmiavmj4/lu7rntKLlvJXjgILlt7LmnoTlu7rkuJTmnKrnva7ohI/ml7bnm7TmjqXov5Tlm57mnaHnm67mlbDvvIhPKDEp77yJ77ybXHJcbiAgICogZm9yY2UgPSB0cnVlIOW8uuWItumHjeW7uuOAglxyXG4gICAqL1xyXG4gIGJ1aWxkKGZvcmNlID0gZmFsc2UpOiBudW1iZXIge1xyXG4gICAgaWYgKHRoaXMuYnVpbHQgJiYgIWZvcmNlICYmICF0aGlzLmRpcnR5KSByZXR1cm4gdGhpcy5lbnRyaWVzLmxlbmd0aDtcclxuXHJcbiAgICBjb25zdCBmaWxlcyA9IHRoaXMuc291cmNlLmdldEZpbGVzKCk7XHJcbiAgICBjb25zdCBjb3VudCA9IGZpbGVzLmxlbmd0aDtcclxuICAgIGNvbnN0IGVudHJpZXM6IEluZGV4RW50cnlbXSA9IG5ldyBBcnJheShjb3VudCk7XHJcbiAgICBjb25zdCBuYW1lTG93ZXIgPSBuZXcgQXJyYXk8c3RyaW5nPihjb3VudCk7XHJcbiAgICBjb25zdCBwYXRoTG93ZXIgPSBuZXcgQXJyYXk8c3RyaW5nPihjb3VudCk7XHJcbiAgICBjb25zdCBwYXRoRGVwdGggPSBuZXcgQXJyYXk8bnVtYmVyPihjb3VudCk7XHJcbiAgICBjb25zdCBieVBhdGhNYXAgPSBuZXcgTWFwPHN0cmluZywgSW5kZXhFbnRyeT4oKTtcclxuICAgIGNvbnN0IGJ5TmFtZU1hcCA9IG5ldyBNYXA8c3RyaW5nLCBJbmRleEVudHJ5PigpO1xyXG4gICAgY29uc3QgYnlCYXNlTmFtZU1hcCA9IG5ldyBNYXA8c3RyaW5nLCBJbmRleEVudHJ5PigpO1xyXG5cclxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xyXG4gICAgICBjb25zdCBmID0gZmlsZXNbaV07XHJcbiAgICAgIGNvbnN0IHsgZGlyLCBuYW1lLCBleHQsIGJhc2UgfSA9IHNwbGl0UGF0aChmLnBhdGgpO1xyXG4gICAgICBjb25zdCBlbnRyeTogSW5kZXhFbnRyeSA9IHtcclxuICAgICAgICBwYXRoOiBmLnBhdGgsXHJcbiAgICAgICAgbmFtZSxcclxuICAgICAgICBkaXIsXHJcbiAgICAgICAgZXh0LFxyXG4gICAgICAgIGtpbmQ6IGtpbmRPZkV4dChleHQpLFxyXG4gICAgICAgIG10aW1lOiBmLnN0YXQ/Lm10aW1lIHx8IDAsXHJcbiAgICAgIH07XHJcbiAgICAgIGVudHJpZXNbaV0gPSBlbnRyeTtcclxuICAgICAgbmFtZUxvd2VyW2ldID0gbmFtZS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgICBwYXRoTG93ZXJbaV0gPSBmLnBhdGgudG9Mb3dlckNhc2UoKTtcclxuICAgICAgcGF0aERlcHRoW2ldID0gZGlyID09PSAnJyA/IDAgOiBkaXIuc3BsaXQoJy8nKS5sZW5ndGg7XHJcbiAgICAgIGJ5UGF0aE1hcC5zZXQoZW50cnkucGF0aCwgZW50cnkpO1xyXG4gICAgICBjb25zdCBuYW1lS2V5ID0gbmFtZUxvd2VyW2ldO1xyXG4gICAgICBpZiAoIWJ5TmFtZU1hcC5oYXMobmFtZUtleSkpIGJ5TmFtZU1hcC5zZXQobmFtZUtleSwgZW50cnkpO1xyXG4gICAgICBjb25zdCBiYXNlS2V5ID0gYmFzZS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgICBpZiAoIWJ5QmFzZU5hbWVNYXAuaGFzKGJhc2VLZXkpKSBieUJhc2VOYW1lTWFwLnNldChiYXNlS2V5LCBlbnRyeSk7XHJcbiAgICB9XHJcblxyXG4gICAgdGhpcy5lbnRyaWVzID0gZW50cmllcztcclxuICAgIHRoaXMubmFtZUxvd2VyID0gbmFtZUxvd2VyO1xyXG4gICAgdGhpcy5wYXRoTG93ZXIgPSBwYXRoTG93ZXI7XHJcbiAgICB0aGlzLnBhdGhEZXB0aCA9IHBhdGhEZXB0aDtcclxuICAgIHRoaXMuYnlQYXRoTWFwID0gYnlQYXRoTWFwO1xyXG4gICAgdGhpcy5ieU5hbWVNYXAgPSBieU5hbWVNYXA7XHJcbiAgICB0aGlzLmJ5QmFzZU5hbWVNYXAgPSBieUJhc2VOYW1lTWFwO1xyXG4gICAgdGhpcy5idWlsdCA9IHRydWU7XHJcbiAgICB0aGlzLmRpcnR5ID0gZmFsc2U7XHJcbiAgICByZXR1cm4gY291bnQ7XHJcbiAgfVxyXG5cclxuICAvKiog5bqT5Y+R55SfIGNyZWF0ZS9kZWxldGUvcmVuYW1lIOWQjue9ruiEj++8m+S4i+asoSBidWlsZC9zZWFyY2gg6Ieq5Yqo6YeN5bu644CCICovXHJcbiAgaW52YWxpZGF0ZSgpOiB2b2lkIHtcclxuICAgIHRoaXMuZGlydHkgPSB0cnVlO1xyXG4gICAgdGhpcy5idWlsdCA9IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgYnlQYXRoKHBhdGg6IHN0cmluZyk6IEluZGV4RW50cnkgfCBudWxsIHtcclxuICAgIHRoaXMuYnVpbGQoKTtcclxuICAgIHJldHVybiB0aGlzLmJ5UGF0aE1hcC5nZXQocGF0aCkgfHwgbnVsbDtcclxuICB9XHJcblxyXG4gIGJ5TmFtZShuYW1lOiBzdHJpbmcpOiBJbmRleEVudHJ5IHwgbnVsbCB7XHJcbiAgICB0aGlzLmJ1aWxkKCk7XHJcbiAgICBjb25zdCBxID0gbmFtZS50cmltKCkudG9Mb3dlckNhc2UoKTtcclxuICAgIGlmICghcSkgcmV0dXJuIG51bGw7XHJcbiAgICAvLyDlhYjmjInlrozmlbTmlofku7blkI3vvIjlkKvmianlsZXlkI3vvInvvIzlho3mjInljrvmjonmianlsZXlkI3nmoTln7rnoYDlkI3orqTjgIJcclxuICAgIHJldHVybiB0aGlzLmJ5TmFtZU1hcC5nZXQocSkgfHwgdGhpcy5ieUJhc2VOYW1lTWFwLmdldChxKSB8fCBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog5YaF5a2Y5pCc57Si44CC56m65p+l6K+i6L+U5Zue56m65pWw57uE77yI55WM6Z2i6Ieq6KGM5Yaz5a6a56m65oCB5paH5qGI77yJ44CCXHJcbiAgICog5LyY5YWI57qn77ya5ZCN56ew5YmN57yAID4g5ZCN56ew5YyF5ZCrID4g6Lev5b6E5YyF5ZCr77yb5ZCM5qGj5YaF55+t5ZCN5LyY5YWI77yMXHJcbiAgICog5ZCM5ZCN5aSa5paH5Lu25oyJ6Lev5b6E5bGC57qn5rWF5rex77yI5bGC57qn5bCR5Zyo5YmN77yJ44CB6Lev5b6E6ZW/55+t5o6S5bqP44CCXHJcbiAgICovXHJcbiAgc2VhcmNoKHF1ZXJ5OiBzdHJpbmcsIGxpbWl0ID0gNTApOiBTZWFyY2hIaXRbXSB7XHJcbiAgICB0aGlzLmJ1aWxkKCk7XHJcbiAgICBjb25zdCBxID0gcXVlcnkudHJpbSgpLnRvTG93ZXJDYXNlKCk7XHJcbiAgICBpZiAoIXEpIHJldHVybiBbXTtcclxuXHJcbiAgICBjb25zdCBuID0gdGhpcy5lbnRyaWVzLmxlbmd0aDtcclxuICAgIGNvbnN0IGhpdHM6IEludGVybmFsSGl0W10gPSBbXTtcclxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XHJcbiAgICAgIGNvbnN0IG5sID0gdGhpcy5uYW1lTG93ZXJbaV07XHJcbiAgICAgIGxldCB0aWVyID0gMDtcclxuICAgICAgY29uc3QgYXROYW1lID0gbmwuaW5kZXhPZihxKTtcclxuICAgICAgaWYgKGF0TmFtZSA9PT0gMCkgdGllciA9IDM7XHJcbiAgICAgIGVsc2UgaWYgKGF0TmFtZSA+IDApIHRpZXIgPSAyO1xyXG4gICAgICBlbHNlIGlmICh0aGlzLnBhdGhMb3dlcltpXS5pbmRleE9mKHEpID49IDApIHRpZXIgPSAxO1xyXG4gICAgICBpZiAodGllciA9PT0gMCkgY29udGludWU7XHJcblxyXG4gICAgICBjb25zdCBlID0gdGhpcy5lbnRyaWVzW2ldO1xyXG4gICAgICBoaXRzLnB1c2goe1xyXG4gICAgICAgIGVudHJ5OiBlLFxyXG4gICAgICAgIHNjb3JlOiB0aWVyICogMTAwLFxyXG4gICAgICAgIHRpZXIsXHJcbiAgICAgICAgbmFtZUxlbjogZS5uYW1lLmxlbmd0aCxcclxuICAgICAgICBkZXB0aDogdGhpcy5wYXRoRGVwdGhbaV0sXHJcbiAgICAgICAgcGF0aExlbjogZS5wYXRoLmxlbmd0aCxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcblxyXG4gICAgaGl0cy5zb3J0KChhLCBiKSA9PlxyXG4gICAgICBiLnRpZXIgLSBhLnRpZXIgfHxcclxuICAgICAgYS5uYW1lTGVuIC0gYi5uYW1lTGVuIHx8XHJcbiAgICAgIGEuZGVwdGggLSBiLmRlcHRoIHx8XHJcbiAgICAgIGEucGF0aExlbiAtIGIucGF0aExlbiB8fFxyXG4gICAgICBhLmVudHJ5LnBhdGgubG9jYWxlQ29tcGFyZShiLmVudHJ5LnBhdGgpLFxyXG4gICAgKTtcclxuXHJcbiAgICBjb25zdCBsaW0gPSBsaW1pdCA+IDAgPyBsaW1pdCA6IGhpdHMubGVuZ3RoO1xyXG4gICAgcmV0dXJuIGhpdHMuc2xpY2UoMCwgbGltKS5tYXAoaCA9PiAoeyBlbnRyeTogaC5lbnRyeSwgc2NvcmU6IGguc2NvcmUgfSkpO1xyXG4gIH1cclxufVxyXG5cclxuLyoqIOmAmueUqOmYsuaKlu+8m+WumuaXtuWZqOi1sOWFqOWxgCBzZXRUaW1lb3V077yM5LiN57uR5q27IHdpbmRvd+OAgiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gZGVib3VuY2U8VCBleHRlbmRzICguLi5hcmdzOiBuZXZlcltdKSA9PiB2b2lkPihmbjogVCwgbXM6IG51bWJlcik6IFQgJiB7IGNhbmNlbCgpOiB2b2lkIH0ge1xyXG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4gfCB1bmRlZmluZWQ7XHJcbiAgY29uc3QgY2xlYXIgPSAoKSA9PiB7XHJcbiAgICBpZiAodGltZXIgIT09IHVuZGVmaW5lZCkge1xyXG4gICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xyXG4gICAgICB0aW1lciA9IHVuZGVmaW5lZDtcclxuICAgIH1cclxuICB9O1xyXG4gIGNvbnN0IHdyYXBwZWQgPSAoKC4uLmFyZ3M6IG5ldmVyW10pID0+IHtcclxuICAgIGNsZWFyKCk7XHJcbiAgICB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aW1lciA9IHVuZGVmaW5lZDtcclxuICAgICAgZm4oLi4uYXJncyk7XHJcbiAgICB9LCBtcyk7XHJcbiAgfSkgYXMgVCAmIHsgY2FuY2VsKCk6IHZvaWQgfTtcclxuICB3cmFwcGVkLmNhbmNlbCA9IGNsZWFyO1xyXG4gIHJldHVybiB3cmFwcGVkO1xyXG59XHJcbiIsICIvKipcbiAqIGJ6IOmmlumhteaXtumXtOe6v+eahOaVsOaNrua6kO+8muWPquivu+Wwj+apmOihjOS4uua1gSBgc21hcnRjYXQtYmVoYXZpb3IuanNvbmDvvIhBRFItMDEzMiDlpZHnuqbvvInjgIJcbiAqXG4gKiDkuLrku4DkuYjkuI3lgZrmiJAgYnotaG9tZSDoh6rlt7HorrDvvJrlhaXlj6PlsYLlj6rnn6XpgZPjgIzmiZPlvIDkuoblk6rkuKrlhaXlj6PjgI3vvIzkuI3nn6XpgZPor7vkuoblh6DpobXjgIFcbiAqIOi/h+S6huWHoOW8oOWNoe+8m+i/meS6m+WKqOS9nOWPquaciSBieiDlkITln5/oh6rlt7Hnn6XpgZPjgILooYzkuLrmtYHmmK8gYnog5bey57uP6JC955uY55qE546w5oiQ5aWR57qm77yMXG4gKiDov5nph4zlj6ror7vjgIHkuI3lhpnvvIznvLrlpLHmiJbmjZ/lnY/lsLHlm57pgIDliLDmnKzmnLogTDEg55qE44CM5omT5byA6K6w5b2V44CN77yM5LiN54yc44CB5LiN6KGl5YGH5pWw5o2u44CCXG4gKlxuICog5paH5Lu25Zyo54K555uu5b2VIC8g5o+S5Lu255uu5b2V6YeM77yMdmF1bHQg57Si5byV55yL5LiN6KeB77yM5b+F6aG76LWwIGFkYXB0ZXIg55u06K+744CCXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBQYW5lbFRpbWVsaW5lSXRlbSB9IGZyb20gJy4vcGFuZWwnO1xuXG5pbnRlcmZhY2UgQmVoYXZpb3JJdGVtIHtcbiAgc291cmNlOiBzdHJpbmc7XG4gIHR5cGU6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICByYXRpbmc6IG51bWJlciB8IG51bGw7XG4gIHRzOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEb21haW5NZXRhIHtcbiAgbmFtZTogc3RyaW5nO1xuICBjb2xvcjogc3RyaW5nO1xuICAvKiog5pe26Ze057q/5LiA6KGM5LiL5pa555qE5Ymv6aKY77yb6KGM5Li65rWB5rKh5pyJ5Y+v6Z2g57uG6IqC77yM55WZ56m65bCx5LiN55S76L+Z5LiA6KGMICovXG4gIHN1Yjogc3RyaW5nO1xufVxuXG5jb25zdCBET01BSU5TOiBSZWNvcmQ8c3RyaW5nLCBEb21haW5NZXRhPiA9IHtcbiAgY2luZW1hOiB7IG5hbWU6ICflvbHpmaInLCBjb2xvcjogJyNlNjk1MWQnLCBzdWI6ICcnIH0sXG4gIGNsaXBwaW5nOiB7IG5hbWU6ICfliarol4/mnKwnLCBjb2xvcjogJyMyZjllNWYnLCBzdWI6ICcnIH0sXG4gIG1lbW86IHsgbmFtZTogJ+Wkh+W/mOW9lScsIGNvbG9yOiAnI2U4NTkwYycsIHN1YjogJycgfSxcbiAga25vd2xlZGdlOiB7IG5hbWU6ICfnn6Xor4bnm5InLCBjb2xvcjogJyNjMjU1OWQnLCBzdWI6ICcnIH0sXG4gIGZhdm9yaXRlczogeyBuYW1lOiAn5pS26JeP5pysJywgY29sb3I6ICcjZjBiNDI5Jywgc3ViOiAnJyB9LFxuICByZXZpZXc6IHsgbmFtZTogJ+WkjeS5oCcsIGNvbG9yOiAnIzZFNTZDRicsIHN1YjogJycgfSxcbiAgZGlhcnk6IHsgbmFtZTogJ+aXpeiusOacrCcsIGNvbG9yOiAnI2U2NzM0MScsIHN1YjogJycgfSxcbiAgcG9tb2Rvcm86IHsgbmFtZTogJ+eVquiMhOmSnycsIGNvbG9yOiAnI2U1NTM0YicsIHN1YjogJycgfSxcbiAgYmVsb25naW5nczogeyBuYW1lOiAn5b2S54mp5pysJywgY29sb3I6ICcjNDVhMzVjJywgc3ViOiAnJyB9LFxuICBib29rc2hlbGY6IHsgbmFtZTogJ+S5puW6kycsIGNvbG9yOiAnIzNkN2JkNicsIHN1YjogJycgfSxcbn07XG5cbi8qKiDooYzkuLrmtYEgc291cmNlIOKGkiDpppbpobXln58gaWTvvIjkuI4gYnogYGhvbWUvYmVoYXZpb3ItdGltZWxpbmUudHNgIOeahCBTT1VSQ0VfRE9NQUlOIOWQjOihqO+8iSAqL1xuY29uc3QgU09VUkNFX0RPTUFJTjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgbW92aWU6ICdjaW5lbWEnLFxuICBuZXdzOiAnY2xpcHBpbmcnLFxuICBtZW1vOiAnbWVtbycsXG4gIGtub3dsZWRnZTogJ2tub3dsZWRnZScsXG4gIGxpdGVyYXR1cmU6ICdrbm93bGVkZ2UnLFxuICAnYmlsaS1kb3dubG9hZGVyJzogJ2tub3dsZWRnZScsXG4gIGZhdm9yaXRlczogJ2Zhdm9yaXRlcycsXG4gIHJldmlldzogJ3JldmlldycsXG4gIGRpYXJ5OiAnZGlhcnknLFxuICBwb21vZG9ybzogJ3BvbW9kb3JvJyxcbiAgYmVsb25naW5nczogJ2JlbG9uZ2luZ3MnLFxuICBsaWJyYXJ5OiAnYm9va3NoZWxmJyxcbn07XG5cbmNvbnN0IHBhZDIgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xuXG5mdW5jdGlvbiBkYXlLZXkodHM6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0cyk7XG4gIHJldHVybiBgJHtkLmdldEZ1bGxZZWFyKCl9LSR7cGFkMihkLmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKGQuZ2V0RGF0ZSgpKX1gO1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemVJdGVtKHJhdzogdW5rbm93bik6IEJlaGF2aW9ySXRlbSB8IG51bGwge1xuICBpZiAoIXJhdyB8fCB0eXBlb2YgcmF3ICE9PSAnb2JqZWN0JykgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGl0ID0gcmF3IGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBjb25zdCBzb3VyY2UgPSB0eXBlb2YgaXQuc291cmNlID09PSAnc3RyaW5nJyA/IGl0LnNvdXJjZSA6ICcnO1xuICBjb25zdCB0eXBlID0gdHlwZW9mIGl0LnR5cGUgPT09ICdzdHJpbmcnID8gaXQudHlwZSA6ICcnO1xuICBpZiAoIXNvdXJjZSB8fCAhdHlwZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRzID0gRGF0ZS5wYXJzZShTdHJpbmcoaXQudGltZXN0YW1wID8/ICcnKSk7XG4gIGlmICghTnVtYmVyLmlzRmluaXRlKHRzKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IG1ldGEgPSAoaXQubWV0YWRhdGEgPz8ge30pIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBsZXQgbmFtZSA9IHR5cGVvZiBtZXRhLm5hbWUgPT09ICdzdHJpbmcnID8gbWV0YS5uYW1lLnRyaW0oKSA6ICcnO1xuICBpZiAoIW5hbWUpIHtcbiAgICBjb25zdCBkZXNjID0gU3RyaW5nKGl0LmRlc2NyaXB0aW9uID8/ICcnKTtcbiAgICBuYW1lID0gZGVzYy5yZXBsYWNlKC9eW2Etei1dKzpbYS16LV0rXFxzKi9pLCAnJykudHJpbSgpO1xuICB9XG4gIGNvbnN0IHJhdGluZyA9IHR5cGVvZiBtZXRhLnJhdGluZyA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKG1ldGEucmF0aW5nKSA/IG1ldGEucmF0aW5nIDogbnVsbDtcbiAgcmV0dXJuIHsgc291cmNlLCB0eXBlLCBuYW1lLCByYXRpbmcsIHRzIH07XG59XG5cbmNvbnN0IHdyYXAgPSAobmFtZTogc3RyaW5nLCBvcGVuOiBzdHJpbmcsIGNsb3NlOiBzdHJpbmcpOiBzdHJpbmcgPT4gKG5hbWUgPyBgJHtvcGVufSR7bmFtZX0ke2Nsb3NlfWAgOiAnJyk7XG5cbi8qKiDooYzkuLrmnaHnm64g4oaSIOS4gOadoeaXtumXtOe6v+aWh+ahiO+8m+WZquWjsOWKqOS9nOi/lOWbniBudWxs77yI5LiOIGJ6IOeahOaYoOWwhOihqOmAkOadoeWvuem9kO+8iSAqL1xuZnVuY3Rpb24gbWFwRXZlbnQoaXRlbTogQmVoYXZpb3JJdGVtKTogeyB0ZXh0OiBzdHJpbmcgfSB8IG51bGwge1xuICBjb25zdCBrZXkgPSBgJHtpdGVtLnNvdXJjZX06JHtpdGVtLnR5cGV9YDtcbiAgLy8g5aSN5Lmg5ZCv5Yqo5p2h55uu5rKh5pyJ5ZCN5a2X77yIY292ZXJhZ2Utc291cmNlIOWPquWPkSB7cmV2aWV3LCBzdGFydGVkfe+8iVxuICBpZiAoa2V5ID09PSAncmV2aWV3OnN0YXJ0ZWQnKSByZXR1cm4geyB0ZXh0OiAn5byA5aeL5aSN5LmgJyB9O1xuICBjb25zdCBuYW1lID0gaXRlbS5uYW1lLnRyaW0oKTtcbiAgaWYgKCFuYW1lKSByZXR1cm4gbnVsbDtcbiAgc3dpdGNoIChrZXkpIHtcbiAgICBjYXNlICdtb3ZpZTp3YW50JzogcmV0dXJuIHsgdGV4dDogYCR7d3JhcChuYW1lLCAn44CKJywgJ+OAiycpfeWKoOWFpeeJh+WNlWAgfTtcbiAgICBjYXNlICdtb3ZpZTp3YXRjaGluZyc6IHJldHVybiB7IHRleHQ6IGDlvIDlp4vnnIske3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX1gIH07XG4gICAgY2FzZSAnbW92aWU6d2F0Y2hlZCc6IHJldHVybiB7IHRleHQ6IGDmoIforrAke3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX3lt7LnnItgIH07XG4gICAgY2FzZSAnbW92aWU6cmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg6K+E5Lu3JHt3cmFwKG5hbWUsICfjgIonLCAn44CLJyl9JHtpdGVtLnJhdGluZyAhPT0gbnVsbCA/IGAg4piFJHtpdGVtLnJhdGluZ31gIDogJyd9YCB9O1xuICAgIGNhc2UgJ25ld3M6c2F2ZWQnOiByZXR1cm4geyB0ZXh0OiBg5pS26JeP5paH56ugJHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ25ld3M6c2tpcHBlZCc6IHJldHVybiB7IHRleHQ6IGDlt7Lot7Pov4cke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnbWVtbzphZGRlZCc6IHJldHVybiB7IHRleHQ6IGDmlrDlop7lpIflv5jlvZXjgI4ke25hbWV944CPYCB9O1xuICAgIGNhc2UgJ21lbW86Y29tcGxldGVkJzogcmV0dXJuIHsgdGV4dDogYOWujOaIkOOAjiR7bmFtZX3jgI9gIH07XG4gICAgY2FzZSAna25vd2xlZGdlOnRlcm0tZ2VuZXJhdGVkJzpcbiAgICBjYXNlICdsaXRlcmF0dXJlOnRlcm0tZ2VuZXJhdGVkJzogcmV0dXJuIHsgdGV4dDogYOeUn+aIkOacr+ivrSR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdrbm93bGVkZ2U6cGFzc2FnZS1nZW5lcmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg5pW055CG5q616JC9JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTppbWFnZS1nZW5lcmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg6K+75Zu+JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTpjb252ZXJ0ZWQnOlxuICAgIGNhc2UgJ2xpdGVyYXR1cmU6Y29udmVydGVkJzogcmV0dXJuIHsgdGV4dDogYOi9rOWMliR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdmYXZvcml0ZXM6YWRkZWQnOiByZXR1cm4geyB0ZXh0OiBg5pS26JeP56uZ54K5JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2JpbGktZG93bmxvYWRlcjphZGRlZCc6IHJldHVybiB7IHRleHQ6IGDmt7vliqDkuIvovb0ke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnYmlsaS1kb3dubG9hZGVyOmNvbnZlcnRlZCc6IHJldHVybiB7IHRleHQ6IGDkuIvovb3lrozmiJAke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplRGlyKHZhbHVlOiB1bmtub3duKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyh2YWx1ZSB8fCAnJylcbiAgICAudHJpbSgpXG4gICAgLnJlcGxhY2UoL1xcXFwvZywgJy8nKVxuICAgIC5yZXBsYWNlKC9cXC8rJC8sICcnKVxuICAgIC5yZXBsYWNlKC9cXC5qc29uJC9pLCAnJylcbiAgICAucmVwbGFjZSgvXFwvW14vXStcXC5qc29uJC9pLCAnJyk7XG59XG5cbi8qKiDlgJnpgInot6/lvoTvvJpieiDorr7nva7ph4znmoQgc3RvcmFnZVBhdGgg5LyY5YWI77yM5YW25qyh5o+S5Lu255uu5b2VIC8g6ICBIENPTkZJRy9TVE9SQUdFICovXG5leHBvcnQgZnVuY3Rpb24gYmVoYXZpb3JDYW5kaWRhdGVzKGFwcDogQXBwKTogc3RyaW5nW10ge1xuICBjb25zdCBhbnlBcHAgPSBhcHAgYXMgYW55O1xuICBjb25zdCBjb25maWcgPSBTdHJpbmcoYW55QXBwLnZhdWx0Py5jb25maWdEaXIgfHwgJy5vYnNpZGlhbicpO1xuICBjb25zdCBieiA9IGFueUFwcC5wbHVnaW5zPy5wbHVnaW5zPy5bJ2J6J107XG4gIGNvbnN0IG1hbmlmZXN0ID0gYW55QXBwLnBsdWdpbnM/Lm1hbmlmZXN0cz8uWydieiddO1xuICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XG4gIGNvbnN0IHB1c2ggPSAoZGlyOiBzdHJpbmcpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkID0gbm9ybWFsaXplRGlyKGRpcik7XG4gICAgaWYgKGQpIG91dC5wdXNoKGAke2R9L3NtYXJ0Y2F0LWJlaGF2aW9yLmpzb25gKTtcbiAgfTtcblxuICBpZiAoYno/LnNldHRpbmdzPy5zdG9yYWdlUGF0aCkgcHVzaChTdHJpbmcoYnouc2V0dGluZ3Muc3RvcmFnZVBhdGgpKTtcbiAgY29uc3QgcmVsID0gU3RyaW5nKGJ6Py5tYW5pZmVzdD8uZGlyIHx8IG1hbmlmZXN0Py5kaXIgfHwgJycpLnJlcGxhY2UoL15cXC8rfFxcLyskL2csICcnKTtcbiAgY29uc3QgcGx1Z2luRGlyID0gcmVsID8gYCR7Y29uZmlnfS9wbHVnaW5zLyR7cmVsfWAgOiBgJHtjb25maWd9L3BsdWdpbnMvYnpgO1xuICBwdXNoKGAke3BsdWdpbkRpcn0vc3RvcmFnZWApO1xuICBwdXNoKGAke3BsdWdpbkRpcn0vQ09ORklHL1NUT1JBR0VgKTtcbiAgcHVzaCgnQ09ORklHL1NUT1JBR0UnKTtcbiAgcmV0dXJuIFsuLi5uZXcgU2V0KG91dCldO1xufVxuXG4vKiog6K+76KGM5Li65rWB5bm25oyJ5pys5Zyw5pel5YiG5qG277yM6L+U5Zue5LuO5paw5Yiw5pen55qE5pe26Ze057q/5p2h55uu77yI5pyA5aSaIGxpbWl0IOadoe+8iSAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRCZWhhdmlvclRpbWVsaW5lKFxuICBhcHA6IEFwcCxcbiAgZGF5czogbnVtYmVyLFxuICBsaW1pdCA9IDE4LFxuICBhZnRlciA9IDAsXG4pOiBQcm9taXNlPFBhbmVsVGltZWxpbmVJdGVtW10+IHtcbiAgY29uc3QgYW55QXBwID0gYXBwIGFzIGFueTtcbiAgY29uc3QgYWRhcHRlciA9IGFueUFwcC52YXVsdD8uYWRhcHRlcjtcbiAgaWYgKCFhZGFwdGVyPy5yZWFkKSByZXR1cm4gW107XG4gIGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBmb3IgKGNvbnN0IHBhdGggb2YgYmVoYXZpb3JDYW5kaWRhdGVzKGFwcCkpIHtcbiAgICB0cnkge1xuICAgICAgaWYgKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKHBhdGgpKSB7XG4gICAgICAgIHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChwYXRoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDnm67lvZXkuI3lrZjlnKggLyDmsqHmnYPpmZDvvJror5XkuIvkuIDkuKrlgJnpgIkgKi9cbiAgICB9XG4gIH1cbiAgaWYgKCFyYXcpIHJldHVybiBbXTtcbiAgbGV0IGl0ZW1zOiB1bmtub3duO1xuICB0cnkge1xuICAgIGl0ZW1zID0gKEpTT04ucGFyc2UocmF3KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik/Lml0ZW1zO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gW107XG4gIH1cbiAgaWYgKCFBcnJheS5pc0FycmF5KGl0ZW1zKSkgcmV0dXJuIFtdO1xuICBjb25zdCBjdXRvZmYgPSBEYXRlLm5vdygpIC0gTWF0aC5tYXgoMSwgZGF5cykgKiA4NjQwMDAwMDtcbiAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xuICBjb25zdCB0b2RheVN0YXJ0ID0gbmV3IERhdGUodG9kYXkuZ2V0RnVsbFllYXIoKSwgdG9kYXkuZ2V0TW9udGgoKSwgdG9kYXkuZ2V0RGF0ZSgpKS5nZXRUaW1lKCk7XG5cbiAgY29uc3QgY29sbGVjdGVkOiBBcnJheTx7IHRzOiBudW1iZXI7IGl0ZW06IFBhbmVsVGltZWxpbmVJdGVtIH0+ID0gW107XG4gIGZvciAoY29uc3QgcmF3SXRlbSBvZiBpdGVtcykge1xuICAgIGNvbnN0IGl0ZW0gPSBub3JtYWxpemVJdGVtKHJhd0l0ZW0pO1xuICAgIGlmICghaXRlbSB8fCBpdGVtLnRzIDwgY3V0b2ZmIHx8IGl0ZW0udHMgPD0gYWZ0ZXIpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGV2ID0gbWFwRXZlbnQoaXRlbSk7XG4gICAgaWYgKCFldikgY29udGludWU7XG4gICAgY29uc3QgZG9tYWluSWQgPSBTT1VSQ0VfRE9NQUlOW2l0ZW0uc291cmNlXSB8fCBpdGVtLnNvdXJjZTtcbiAgICBjb25zdCBtZXRhID0gRE9NQUlOU1tkb21haW5JZF0gfHwgeyBuYW1lOiBkb21haW5JZCwgY29sb3I6ICcjOGE4Zjk5Jywgc3ViOiAnJyB9O1xuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShpdGVtLnRzKTtcbiAgICBjb2xsZWN0ZWQucHVzaCh7XG4gICAgICB0czogaXRlbS50cyxcbiAgICAgIGl0ZW06IHtcbiAgICAgICAgZGF5OiBkYXlLZXkoaXRlbS50cykgPT09IGRheUtleSh0b2RheVN0YXJ0KVxuICAgICAgICAgID8gJ+S7iuWkqSdcbiAgICAgICAgICA6IChpdGVtLnRzID49IHRvZGF5U3RhcnQgLSA4NjQwMDAwMCAmJiBpdGVtLnRzIDwgdG9kYXlTdGFydCA/ICfmmKjlpKknIDogYCR7ZC5nZXRNb250aCgpICsgMX3mnIgke2QuZ2V0RGF0ZSgpfeaXpWApLFxuICAgICAgICB0aW1lOiBgJHtwYWQyKGQuZ2V0SG91cnMoKSl9OiR7cGFkMihkLmdldE1pbnV0ZXMoKSl9YCxcbiAgICAgICAgbmFtZTogbWV0YS5uYW1lLFxuICAgICAgICB0aXRsZTogZXYudGV4dCxcbiAgICAgICAgc3ViOiBtZXRhLnN1YixcbiAgICAgICAgY29sb3I6IG1ldGEuY29sb3IsXG4gICAgICAgIGF0OiBpdGVtLnRzLFxuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuICAvLyDooYzkuLrmtYHmjInml7bpl7TljYfluo/okL3nm5jvvJvml7bpl7Tnur/ku47mlrDliLDml6dcbiAgcmV0dXJuIGNvbGxlY3RlZFxuICAgIC5zb3J0KChhLCBiKSA9PiBiLnRzIC0gYS50cylcbiAgICAuc2xpY2UoMCwgbGltaXQpXG4gICAgLm1hcCgoeCkgPT4geC5pdGVtKTtcbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo++8muS4ieS4quW3suS4iuaetueahOmFjeWll+aPkuS7tu+8iGJ6IHJlYWRlciAvIGJ6IHJldmlldyAvIGJ6IGJpbGzvvInjgIJcbiAqXG4gKiBIb21lIOS4jea4suafk+Wug+S7rOeahOS7u+S9leWGheWuue+8jOWPquWBmuS4pOS7tuS6i++8mlxuICogIDEuIOivu+acrOacuueKtuaAge+8iOijheayoeijheOAgeWQr+eUqOayoeWQr+eUqO+8ieKGkiDlhaXlj6PooYznmoTngbDljJbkuI7ooYzlsL7ngbDlrZfvvJtcbiAqICAyLiDmsqHoo4Xml7bkuIDplK7oo4Ug4oCU4oCUIOS4jiBieiDlvJXlr7zpobXlkIzkuIDmnaHpk77ot6/vvJpHaXRIdWIg5Li76YCa6YGT77yI5YWNIHRhZyDliKvlkI3vvIlcbiAqICAgICDihpIg56CB5LqR5aSH55So77yM5YaZIG1haW4uanMgLyBzdHlsZXMuY3NzIC8gbWFuaWZlc3QuanNvbu+8jOacgOWQjui9r+WKoOi9veWQr+eUqOOAglxuICpcbiAqIOWuieijhemTvui3r+S7jiBieiDnmoQgY29yZS9yZWFkZXItaW5zdGFsbCDnsr7nroDogIzmnaXvvIzlj6rkv53nlZkgSG9tZSDnlKjlvpfliLDnmoTpgqPpg6jliIbjgIJcbiAqIOS4ieS4quaPkuS7tueahOW3ruW8guWFqOWcqCBDT01QQU5JT05TIOeahOS4ieihjOaVsOaNrumHjO+8jOWKoOesrOWbm+S4quaPkuS7tuWPquWKoOS4gOihjOOAglxuICovXG5pbXBvcnQgeyByZXF1ZXN0VXJsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDmj5Lku7bmj4/ov7AgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25TcGVjIHtcbiAgLyoqIE9ic2lkaWFuIOaPkuS7tiBpZO+8iD0g56S+5Yy655uu5b2V6ZSuID0g5YW2IG1hbmlmZXN0Lmlk77yJICovXG4gIGlkOiBzdHJpbmc7XG4gIC8qKiDlsZXnpLrlkI3vvIjlronoo4Xnqpflia/popjnlKjvvIkgKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiog6aaW6aG15YWl5Y+j5ZCNICovXG4gIGVudHJ5TmFtZTogc3RyaW5nO1xuICAvKiog5YWl5Y+j5Ymv6aKY77yI5bey5a6J6KOF5pe26KGM5bC+55qE54Gw5a2X77yJICovXG4gIGRlc2M6IHN0cmluZztcbiAgLyoqIGx1Y2lkZSDlm77moIflkI0gKi9cbiAgaWNvbjogc3RyaW5nO1xuICAvKiog5a+55pa55o+S5Lu255qE5Li76Z2i5p2/5ZG95LukICovXG4gIGNvbW1hbmQ6IHN0cmluZztcbiAgLyoqIOa6kOeggeS7k+W6k++8iOS4jiBieiDnmoQgUkVQT19TTFVHIOS4jeaYr+WQjOS4gOS4qu+8iSAqL1xuICByZXBvU2x1Zzogc3RyaW5nO1xuICAvKiog56CB5LqR6ZWc5YOP77yI5aSH55So6YCa6YGT77yJICovXG4gIGdpdGVlU2x1Zzogc3RyaW5nO1xufVxuXG4vKiog6aG65bqP5pyJ5ZCr5LmJ77yacmVhZGVyIOKGkiByZXZpZXcg5pyJ55yf5a6e5L6d6LWW77yI5aSN5Lmg55qE5Y2h5p2l6Ieq6ZiF6K+755qE5YiS57q/77yJ77yMYmlsbCDni6znq4vmjpLmnIDlkI4gKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05TOiByZWFkb25seSBDb21wYW5pb25TcGVjW10gPSBbXG4gIHtcbiAgICBpZDogJ2J6LXJlYWRlcicsXG4gICAgbmFtZTogJ2J6IHJlYWRlcicsXG4gICAgZW50cnlOYW1lOiAn6K+75LmmJyxcbiAgICBkZXNjOiAnRVBVQiAvIFBERiDCtyDliJLnur8gwrcg5ZCs5LmmJyxcbiAgICBpY29uOiAnYm9vay1vcGVuLXRleHQnLFxuICAgIGNvbW1hbmQ6ICdiei1yZWFkZXI6b3BlbicsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1yZWFkZXInLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotcmVhZGVyJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYnotcmV2aWV3JyxcbiAgICBuYW1lOiAnYnogcmV2aWV3JyxcbiAgICBlbnRyeU5hbWU6ICflpI3kuaAnLFxuICAgIGRlc2M6ICfliLDmnJ/ljaHniYfpmJ/liJcnLFxuICAgIGljb246ICdyZXBlYXQtMicsXG4gICAgY29tbWFuZDogJ2J6LXJldmlldzpyZXZpZXctb3BlbicsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1yZXZpZXcnLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotcmV2aWV3JyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYnotYmlsbCcsXG4gICAgbmFtZTogJ2J6IGJpbGwnLFxuICAgIGVudHJ5TmFtZTogJ+iusOi0puacrCcsXG4gICAgZGVzYzogJ+aUtuaUryDCtyDliIbnsbsgwrcg5YiG5p6QJyxcbiAgICBpY29uOiAnd2FsbGV0JyxcbiAgICBjb21tYW5kOiAnYnotYmlsbDpvcGVuLWhvbWUnLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotYmlsbCcsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1iaWxsJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25PZihpZDogc3RyaW5nKTogQ29tcGFuaW9uU3BlYyB8IG51bGwge1xuICByZXR1cm4gQ09NUEFOSU9OUy5maW5kKChzcGVjKSA9PiBzcGVjLmlkID09PSBpZCkgPz8gbnVsbDtcbn1cblxuLyoqIOS4ieS4quWGhee9ruWFpeWPo+eahOWbvuagh+iJsu+8iOS4jiBieiDpppbpobUgRE9NQUlOX0RPVCDlkIzlgLzvvIkgKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05fQ09MT1I6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gICdiei1yZWFkZXInOiAnIzhhNmEzYScsXG4gICdiei1yZXZpZXcnOiAnIzdjNWNkNicsXG4gICdiei1iaWxsJzogJyM1ZjdmNTcnLFxufTtcblxuLyogPT09PT09PT09PT09PT09PT09PT0g5bCP5bel5YW3ID09PT09PT09PT09PT09PT09PT09ICovXG5cbmZ1bmN0aW9uIHdpdGhUaW1lb3V0PFQ+KHA6IFByb21pc2U8VD4sIG1zOiBudW1iZXIsIGxhYmVsOiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4gcmVqZWN0KG5ldyBFcnJvcihg6K+35rGC6LaF5pe277yIJHtsYWJlbH3vvIwke21zfW1z77yJYCkpLCBtcyk7XG4gICAgcC50aGVuKFxuICAgICAgKHYpID0+IHsgY2xlYXJUaW1lb3V0KHRpbWVyKTsgcmVzb2x2ZSh2KTsgfSxcbiAgICAgIChlKSA9PiB7IGNsZWFyVGltZW91dCh0aW1lcik7IHJlamVjdChlKTsgfSxcbiAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplVmVyc2lvbih2ZXJzaW9uOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHZlcnNpb24gfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9eW3ZWXS8sICcnKTtcbn1cblxuZnVuY3Rpb24gY29tcGFyZVZlcnNpb25zKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgY29uc3QgcGEgPSBub3JtYWxpemVWZXJzaW9uKGEpLnNwbGl0KCcuJyk7XG4gIGNvbnN0IHBiID0gbm9ybWFsaXplVmVyc2lvbihiKS5zcGxpdCgnLicpO1xuICBjb25zdCBuID0gTWF0aC5tYXgocGEubGVuZ3RoLCBwYi5sZW5ndGgpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgIGNvbnN0IHggPSBwYXJzZUludChwYVtpXSB8fCAnMCcsIDEwKSB8fCAwO1xuICAgIGNvbnN0IHkgPSBwYXJzZUludChwYltpXSB8fCAnMCcsIDEwKSB8fCAwO1xuICAgIGlmICh4ICE9PSB5KSByZXR1cm4geCA+IHkgPyAxIDogLTE7XG4gIH1cbiAgcmV0dXJuIDA7XG59XG5cbmZ1bmN0aW9uIG1lc3NhZ2VPZihlOiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgbSA9IGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlIHx8ICcnKTtcbiAgcmV0dXJuIG0ubGVuZ3RoID4gMTYwID8gYCR7bS5zbGljZSgwLCAxNjApfeKApmAgOiBtO1xufVxuXG5mdW5jdGlvbiB0cmltU2xhc2hlcyhwOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHAgfHwgJycpLnJlcGxhY2UoL15bXFxcXC9dK3xbXFxcXC9dKyQvZywgJycpO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSBhcHAg5b2i54q2ID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBBZGFwdGVyTGlrZSB7XG4gIHJlYWQ/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZz47XG4gIHdyaXRlPzogKHA6IHN0cmluZywgZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBta2Rpcj86IChwOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHJlbmFtZT86IChhOiBzdHJpbmcsIGI6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgcmVtb3ZlPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgZXhpc3RzPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTxib29sZWFuPjtcbn1cblxuaW50ZXJmYWNlIE1hbmlmZXN0UmVjb3JkIHtcbiAgZGlyPzogc3RyaW5nO1xuICB2ZXJzaW9uPzogc3RyaW5nO1xufVxuXG5pbnRlcmZhY2UgUGx1Z2luc0xpa2Uge1xuICBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCBNYW5pZmVzdFJlY29yZD47XG4gIGVuYWJsZWRQbHVnaW5zPzogU2V0PHN0cmluZz4gfCBzdHJpbmdbXTtcbiAgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBsb2FkTWFuaWZlc3RzPzogKCkgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gIGVuYWJsZVBsdWdpbkFuZFNhdmU/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgZW5hYmxlUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHNhdmVDb25maWc/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbn1cblxuZnVuY3Rpb24gYWRhcHRlck9mKGFwcDogdW5rbm93bik6IEFkYXB0ZXJMaWtlIHwgbnVsbCB7XG4gIHJldHVybiAoYXBwIGFzIHsgdmF1bHQ/OiB7IGFkYXB0ZXI/OiBBZGFwdGVyTGlrZSB9IH0pPy52YXVsdD8uYWRhcHRlciA/PyBudWxsO1xufVxuXG5mdW5jdGlvbiBwbHVnaW5zT2YoYXBwOiB1bmtub3duKTogUGx1Z2luc0xpa2UgfCBudWxsIHtcbiAgcmV0dXJuIChhcHAgYXMgeyBwbHVnaW5zPzogUGx1Z2luc0xpa2UgfSk/LnBsdWdpbnMgPz8gbnVsbDtcbn1cblxuZnVuY3Rpb24gY29uZmlnRGlyT2YoYXBwOiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgcmF3ID0gU3RyaW5nKChhcHAgYXMgeyB2YXVsdD86IHsgY29uZmlnRGlyPzogc3RyaW5nIH0gfSk/LnZhdWx0Py5jb25maWdEaXIgfHwgJy5vYnNpZGlhbicpO1xuICByZXR1cm4gdHJpbVNsYXNoZXMocmF3KSB8fCAnLm9ic2lkaWFuJztcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g54q25oCB6K+75Y+WID09PT09PT09PT09PT09PT09PT09ICovXG5cbi8qKiB2YXVsdCDph4zkuIDkuKrphY3lpZfmj5Lku7bnmoTokL3kvY3nirbmgIEgKi9cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uU3RhdGUge1xuICBpZDogc3RyaW5nO1xuICAvKiogdmF1bHQg55u45a+55o+S5Lu255uu5b2V77yIT2JzaWRpYW4g6K6w5b2V55qE55yf5a6e55uu5b2V5LyY5YWI77yJICovXG4gIGRpcjogc3RyaW5nO1xuICBpbnN0YWxsZWQ6IGJvb2xlYW47XG4gIC8qKiDno4Hnm5jkuIrnmoTniYjmnKzvvIjor7vkuI3liLAgPSDnqbrkuLLvvIkgKi9cbiAgdmVyc2lvbjogc3RyaW5nO1xuICBlbmFibGVkOiBib29sZWFuO1xuICAvKiog55uu5b2V5Zyo44CB5L2GIG1hbmlmZXN0Lmpzb24g6K+75LiN5Ye6L+S4jeaYr+i/meS4quaPkuS7tu+8iOWNiuijheaIluWdj+S6hu+8jOW7uuiurumHjeijhe+8iSAqL1xuICBicm9rZW46IGJvb2xlYW47XG59XG5cbi8qKiDmj5Lku7bnmoTnm67lvZXvvIh2YXVsdCDnm7jlr7nvvInvvJpPYnNpZGlhbiDmuIXljZXorrDlvZXnmoTot6/lvoTkvJjlhYjvvIzlhbbmrKHmoIflh4bkvY3nva4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwbHVnaW5EaXJPZihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBjb25zdCBmcm9tTWFuaWZlc3RzID0gdHJpbVNsYXNoZXMoU3RyaW5nKHBsdWdpbnNPZihhcHApPy5tYW5pZmVzdHM/LltzcGVjLmlkXT8uZGlyIHx8ICcnKSk7XG4gIGlmIChmcm9tTWFuaWZlc3RzKSByZXR1cm4gZnJvbU1hbmlmZXN0cztcbiAgcmV0dXJuIGAke2NvbmZpZ0Rpck9mKGFwcCl9L3BsdWdpbnMvJHtzcGVjLmlkfWA7XG59XG5cbi8qKiBPYnNpZGlhbiDmmK/lkKblkK/nlKjkuobov5nkuKrmj5Lku7bvvIjlhoXpg6ggQVBJ77yb5ou/5LiN5Yiw5oyJ44CM5rKh5ZCv55So44CN566X77yJICovXG5mdW5jdGlvbiBpc1BsdWdpbkVuYWJsZWQoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogYm9vbGVhbiB7XG4gIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXBwKTtcbiAgaWYgKCFwbHVnaW5zKSByZXR1cm4gZmFsc2U7XG4gIGNvbnN0IGVuYWJsZWQgPSBwbHVnaW5zLmVuYWJsZWRQbHVnaW5zO1xuICBpZiAoZW5hYmxlZCAmJiB0eXBlb2YgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmhhcyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgIHJldHVybiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuaGFzKHNwZWMuaWQpO1xuICB9XG4gIGlmIChBcnJheS5pc0FycmF5KGVuYWJsZWQpKSByZXR1cm4gZW5hYmxlZC5pbmNsdWRlcyhzcGVjLmlkKTtcbiAgcmV0dXJuICEhcGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF07XG59XG5cbi8qKlxuICog6K+75pys5py654q25oCB77yI5Y+q6K+756OB55uYICsg5YaF5a2Y5riF5Y2V77yM5LiN6IGU572R77yJ44CCXG4gKiDno4Hnm5jmmK/llK/kuIDnnJ/lgLzvvJrlhoXlrZjmuIXljZXlj6/og73nlZnnnYDjgIznm67lvZXlt7LooqvliKDmjonjgI3nmoTml6forrDlvZXjgIJcbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRDb21wYW5pb25TdGF0ZShhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblN0YXRlPiB7XG4gIGNvbnN0IHJlY29yZCA9IHBsdWdpbnNPZihhcHApPy5tYW5pZmVzdHM/LltzcGVjLmlkXTtcbiAgY29uc3QgZGlyID0gcGx1Z2luRGlyT2YoYXBwLCBzcGVjKTtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuXG4gIGxldCBpbnN0YWxsZWQgPSAhIXJlY29yZDtcbiAgbGV0IHZlcnNpb24gPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhyZWNvcmQ/LnZlcnNpb24gfHwgJycpKTtcbiAgbGV0IGZpbGVPayA9IGZhbHNlO1xuXG4gIGlmIChhZGFwdGVyPy5yZWFkKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChgJHtkaXJ9L21hbmlmZXN0Lmpzb25gKTtcbiAgICAgIGNvbnN0IGpzb24gPSBKU09OLnBhcnNlKHJhdykgYXMgeyBpZD86IHN0cmluZzsgdmVyc2lvbj86IHN0cmluZyB9O1xuICAgICAgaWYgKGpzb24gJiYganNvbi5pZCA9PT0gc3BlYy5pZCkge1xuICAgICAgICBmaWxlT2sgPSB0cnVlO1xuICAgICAgICBpbnN0YWxsZWQgPSB0cnVlO1xuICAgICAgICBjb25zdCB2ID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcoanNvbi52ZXJzaW9uIHx8ICcnKSk7XG4gICAgICAgIGlmICh2KSB2ZXJzaW9uID0gdjtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOacquWuieijhSAvIOaWh+S7tuWdj+S6hu+8mueUsSBicm9rZW4g5Yik5o2u5YWcICovXG4gICAgfVxuICB9XG5cbiAgLy8gbnVsbCA9IOayoeafpeaIkO+8iGFkYXB0ZXIg5pyq5bCx57uqIC8g5oqb6ZSZ77yJ77ya5LiN5ou/5a6D6KaG55uW5YaF5a2Y5riF5Y2V55qE5Yik5patXG4gIGxldCBkaXJFeGlzdHM6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcbiAgaWYgKCFmaWxlT2sgJiYgYWRhcHRlcj8uZXhpc3RzKSB7XG4gICAgdHJ5IHtcbiAgICAgIGRpckV4aXN0cyA9IGF3YWl0IGFkYXB0ZXIuZXhpc3RzKGRpcik7XG4gICAgfSBjYXRjaCB7XG4gICAgICBkaXJFeGlzdHMgPSBudWxsO1xuICAgIH1cbiAgfVxuICBpZiAoZGlyRXhpc3RzICE9PSBudWxsKSBpbnN0YWxsZWQgPSBmaWxlT2sgfHwgZGlyRXhpc3RzO1xuXG4gIHJldHVybiB7XG4gICAgaWQ6IHNwZWMuaWQsXG4gICAgZGlyLFxuICAgIGluc3RhbGxlZCxcbiAgICB2ZXJzaW9uLFxuICAgIGVuYWJsZWQ6IGlzUGx1Z2luRW5hYmxlZChhcHAsIHNwZWMpLFxuICAgIGJyb2tlbjogIWZpbGVPayAmJiBpbnN0YWxsZWQgJiYgIXJlY29yZCxcbiAgfTtcbn1cblxuLyoqIOijheWlveS4lOWPr+eUqO+8iOacquijhSAvIOWNiuijhemDveS4jeeul++8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZTogQ29tcGFuaW9uU3RhdGUpOiBib29sZWFuIHtcbiAgcmV0dXJuIHN0YXRlLmluc3RhbGxlZCAmJiAhc3RhdGUuYnJva2VuO1xufVxuXG4vKiog5YWl5Y+j6KGM5bC+55qE54Gw5a2X77yI5pyq6KOF5pe25o+Q56S65a6J6KOF77yb5bey6KOF5pyq5ZCv55So5pe25o+Q56S65ZCv55So77yJICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uQmFkZ2Uoc3RhdGU6IENvbXBhbmlvblN0YXRlIHwgbnVsbCB8IHVuZGVmaW5lZCwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIGlmICghc3RhdGUpIHJldHVybiBzcGVjLmRlc2M7XG4gIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkgcmV0dXJuICfmnKrlronoo4Ugwrcg54K55Ye75a6J6KOFJztcbiAgaWYgKCFzdGF0ZS5lbmFibGVkKSByZXR1cm4gJ+W3suWuieijhSDCtyDngrnlh7vlkK/nlKgnO1xuICByZXR1cm4gc3BlYy5kZXNjO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDmnIDmlrDniYjvvIhHaXRIdWIg5Li7IOKGkiDnoIHkupHlpIfvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIENvbXBhbmlvblJlbGVhc2Uge1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIG1hbmlmZXN0VGV4dDogc3RyaW5nO1xuICB0YWc6IHN0cmluZztcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmNvbnN0IE1BTklGRVNUX1RJTUVPVVRfTVMgPSA4MDAwO1xuY29uc3QgTUFJTl9USU1FT1VUX01TID0gNjAwMDA7XG5jb25zdCBTVFlMRVNfVElNRU9VVF9NUyA9IDMwMDAwO1xuXG5hc3luYyBmdW5jdGlvbiBmZXRjaFRleHQodXJsOiBzdHJpbmcsIHRpbWVvdXRNczogbnVtYmVyLCBsYWJlbDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3Qgd29yayA9IHJlcXVlc3RVcmwoeyB1cmwsIG1ldGhvZDogJ0dFVCcsIHRocm93OiBmYWxzZSB9KS50aGVuKChyKSA9PiB7XG4gICAgY29uc3Qgc3RhdHVzID0gTnVtYmVyKChyIGFzIHsgc3RhdHVzPzogbnVtYmVyIH0pPy5zdGF0dXMpIHx8IDA7XG4gICAgaWYgKHN0YXR1cyA8IDIwMCB8fCBzdGF0dXMgPj0gMzAwKSB0aHJvdyBuZXcgRXJyb3IoYEhUVFAgJHtzdGF0dXN9YCk7XG4gICAgcmV0dXJuIFN0cmluZygociBhcyB7IHRleHQ/OiBzdHJpbmcgfSk/LnRleHQgfHwgJycpO1xuICB9KTtcbiAgcmV0dXJuIHdpdGhUaW1lb3V0KHdvcmssIHRpbWVvdXRNcywgbGFiZWwpO1xufVxuXG5mdW5jdGlvbiBwYXJzZU1hbmlmZXN0KHRleHQ6IHN0cmluZywgY2hhbm5lbDogc3RyaW5nLCBzcGVjOiBDb21wYW5pb25TcGVjKTogeyB2ZXJzaW9uOiBzdHJpbmcgfSB7XG4gIGxldCBqc29uOiB1bmtub3duO1xuICB0cnkge1xuICAgIGpzb24gPSBKU09OLnBhcnNlKHRleHQpO1xuICB9IGNhdGNoIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g6L+U5Zue55qE5LiN5pivIG1hbmlmZXN0Lmpzb27vvIjlj6/og73ooqvku6PnkIbmiJbplZzlg4/mlLnlhpnvvIlgKTtcbiAgfVxuICBjb25zdCBvYmogPSBqc29uIGFzIHsgaWQ/OiBzdHJpbmc7IHZlcnNpb24/OiBzdHJpbmcgfTtcbiAgaWYgKCFvYmogfHwgb2JqLmlkICE9PSBzcGVjLmlkKSB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g55qE5riF5Y2VIGlkIOS4jeaYryAke3NwZWMuaWR9YCk7XG4gIGNvbnN0IHZlcnNpb24gPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhvYmoudmVyc2lvbiB8fCAnJykpO1xuICBpZiAoIXZlcnNpb24pIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDnmoTmuIXljZXmsqHmnInniYjmnKzlj7dgKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiB9O1xufVxuXG5mdW5jdGlvbiBnaXRodWJMYXRlc3RPZihzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGh1Yi5jb20vJHtzcGVjLnJlcG9TbHVnfS9yZWxlYXNlcy9sYXRlc3QvZG93bmxvYWRgO1xufVxuXG5mdW5jdGlvbiBnaXRlZUJhc2VPZihzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGVlLmNvbS8ke3NwZWMuZ2l0ZWVTbHVnfWA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0RnJvbUdpdGh1YihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoYCR7Z2l0aHViTGF0ZXN0T2Yoc3BlYyl9L21hbmlmZXN0Lmpzb25gLCBNQU5JRkVTVF9USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IOacgOaWsOeJiOa4heWNlWApO1xuICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ0dpdEh1YicsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZzogdmVyc2lvbiwgdmlhOiAnZ2l0aHViJyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdEZyb21HaXRlZShzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIGxldCB0YWcgPSAnJztcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgICBgaHR0cHM6Ly9naXRlZS5jb20vYXBpL3Y1L3JlcG9zLyR7c3BlYy5naXRlZVNsdWd9L3JlbGVhc2VzL2xhdGVzdGAsXG4gICAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgICAgYCR7c3BlYy5uYW1lfSDmnIDmlrDniYjvvIjnoIHkupEgQVBJ77yJYCxcbiAgICApO1xuICAgIHRhZyA9IFN0cmluZygoSlNPTi5wYXJzZShyYXcpIGFzIHsgdGFnX25hbWU/OiBzdHJpbmcgfSk/LnRhZ19uYW1lIHx8ICcnKTtcbiAgfSBjYXRjaCB7XG4gICAgLyogQVBJIOmZkOa1gSAvIOWksei0pe+8muS4i+mdoueUqCByYXcgbWFzdGVyIOWFnOW6lSAqL1xuICB9XG4gIGlmICh0YWcpIHtcbiAgICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgICAgYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3JlbGVhc2VzL2Rvd25sb2FkLyR7ZW5jb2RlVVJJQ29tcG9uZW50KHRhZyl9L21hbmlmZXN0Lmpzb25gLFxuICAgICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICAgIGAke3NwZWMubmFtZX0g5riF5Y2V77yI56CB5LqRIFJlbGVhc2XvvIlgLFxuICAgICk7XG4gICAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICfnoIHkupEnLCBzcGVjKTtcbiAgICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZywgdmlhOiAnZ2l0ZWUnIH07XG4gIH1cbiAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChcbiAgICBgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmF3L21hc3Rlci9tYW5pZmVzdC5qc29uYCxcbiAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgIGAke3NwZWMubmFtZX0g5riF5Y2V77yI56CB5LqRIHJhd++8iWAsXG4gICk7XG4gIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAn56CB5LqRIHJhdycsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZzogdmVyc2lvbiwgdmlhOiAnZ2l0ZWUnIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0KHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gYXdhaXQgZmV0Y2hMYXRlc3RGcm9tR2l0aHViKHNwZWMpO1xuICB9IGNhdGNoIChnaEVycikge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgZmV0Y2hMYXRlc3RGcm9tR2l0ZWUoc3BlYyk7XG4gICAgfSBjYXRjaCAoZ2VFcnIpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihg5Lik5p2h6YCa6YGT6YO95ou/5LiN5Yiw5pyA5paw54mI77yaR2l0SHViICR7bWVzc2FnZU9mKGdoRXJyKX3vvJvnoIHkupEgJHttZXNzYWdlT2YoZ2VFcnIpfWApO1xuICAgIH1cbiAgfVxufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDkuIvovb0gLyDlhpnnm5ggLyDlkK/nlKggPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIENvbXBhbmlvbkFzc2V0cyB7XG4gIG1haW5Kczogc3RyaW5nO1xuICBzdHlsZXM6IHN0cmluZztcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoQXNzZXRzRnJvbShiYXNlOiBzdHJpbmcsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHsgbWFpbkpzOiBzdHJpbmc7IHN0eWxlczogc3RyaW5nIH0+IHtcbiAgY29uc3QgbWFpbkpzID0gYXdhaXQgZmV0Y2hUZXh0KGAke2Jhc2V9L21haW4uanNgLCBNQUlOX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0gbWFpbi5qc2ApO1xuICBjb25zdCBzdHlsZXMgPSBhd2FpdCBmZXRjaFRleHQoYCR7YmFzZX0vc3R5bGVzLmNzc2AsIFNUWUxFU19USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IHN0eWxlcy5jc3NgKTtcbiAgcmV0dXJuIHsgbWFpbkpzLCBzdHlsZXMgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZG93bmxvYWRBc3NldHMoc3BlYzogQ29tcGFuaW9uU3BlYywgdGFnOiBzdHJpbmcpOiBQcm9taXNlPENvbXBhbmlvbkFzc2V0cz4ge1xuICB0cnkge1xuICAgIGNvbnN0IGEgPSBhd2FpdCBmZXRjaEFzc2V0c0Zyb20oZ2l0aHViTGF0ZXN0T2Yoc3BlYyksIHNwZWMpO1xuICAgIHJldHVybiB7IC4uLmEsIHZpYTogJ2dpdGh1YicgfTtcbiAgfSBjYXRjaCAoZ2hFcnIpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgYSA9IGF3YWl0IGZldGNoQXNzZXRzRnJvbShgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmVsZWFzZXMvZG93bmxvYWQvJHtlbmNvZGVVUklDb21wb25lbnQodGFnKX1gLCBzcGVjKTtcbiAgICAgIHJldHVybiB7IC4uLmEsIHZpYTogJ2dpdGVlJyB9O1xuICAgIH0gY2F0Y2ggKGdlRXJyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYOS4pOS7tuWll+S4i+i9veWksei0pe+8mkdpdEh1YiAke21lc3NhZ2VPZihnaEVycil977yb56CB5LqRICR7bWVzc2FnZU9mKGdlRXJyKX1gKTtcbiAgICB9XG4gIH1cbn1cblxuZnVuY3Rpb24gYXNzZXJ0QXNzZXQobmFtZTogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG1pbkJ5dGVzOiBudW1iZXIpOiB2b2lkIHtcbiAgaWYgKCF0ZXh0IHx8IHRleHQubGVuZ3RoIDwgbWluQnl0ZXMpIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSDlhoXlrrnkuI3lrozmlbTvvIgke3RleHQubGVuZ3RofSDlrZfoioLvvIlgKTtcbiAgY29uc3QgaGVhZCA9IHRleHQuc2xpY2UoMCwgMjAwKS50b0xvd2VyQ2FzZSgpO1xuICBpZiAoaGVhZC5pbmNsdWRlcygnPCFkb2N0eXBlIGh0bWwnKSB8fCBoZWFkLmluY2x1ZGVzKCc8aHRtbCcpKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKGAke25hbWV9IOaLv+WIsOeahOaYr+e9kemhteiAjOS4jeaYr+aWh+S7tu+8iOmAmumBk+iiq+WKq+aMgeaIlumVnOWDj+mFjemUme+8iWApO1xuICB9XG59XG5cbi8qKiDpgJDnuqcgbWtkaXLvvIhPYnNpZGlhbiDnmoQgYWRhcHRlci5ta2RpciDkuI3kv53or4HpgJLlvZLlu7rniLbnuqfvvIkgKi9cbmFzeW5jIGZ1bmN0aW9uIGVuc3VyZURpcihhcHA6IHVua25vd24sIGRpcjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcbiAgaWYgKCFhZGFwdGVyPy5ta2RpcikgcmV0dXJuO1xuICBsZXQgY3VyID0gJyc7XG4gIGZvciAoY29uc3QgcGFydCBvZiBkaXIuc3BsaXQoJy8nKS5maWx0ZXIoQm9vbGVhbikpIHtcbiAgICBjdXIgPSBjdXIgPyBgJHtjdXJ9LyR7cGFydH1gIDogcGFydDtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgYWRhcHRlci5ta2RpcihjdXIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5bey5a2Y5ZyoICovXG4gICAgfVxuICB9XG59XG5cbi8qKiDlhYjokL0gLmJ6LXRtcCDlho0gcmVuYW1lIOimhueblu+8m3JlbmFtZSDlpLHotKXpgIDlm57nm7TlhpkgKi9cbmFzeW5jIGZ1bmN0aW9uIHdyaXRlVmF1bHRUZXh0KGFwcDogdW5rbm93biwgcGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuICBpZiAoIWFkYXB0ZXI/LndyaXRlKSB0aHJvdyBuZXcgRXJyb3IoJ+W9k+WJjeeOr+Wig+aXoOazleWGmeWFpeaPkuS7tuaWh+S7tu+8iOmcgOimgeWcqOahjOmdouerr+aTjeS9nO+8iScpO1xuICBjb25zdCB0bXAgPSBgJHtwYXRofS5iei10bXBgO1xuICBhd2FpdCBhZGFwdGVyLndyaXRlKHRtcCwgdGV4dCk7XG4gIGlmIChhZGFwdGVyLnJlbmFtZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBhZGFwdGVyLnJlbmFtZSh0bXAsIHBhdGgpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog6YCA5Zue55u05YaZICovXG4gICAgfVxuICB9XG4gIGF3YWl0IGFkYXB0ZXIud3JpdGUocGF0aCwgdGV4dCk7XG4gIHRyeSB7XG4gICAgYXdhaXQgYWRhcHRlci5yZW1vdmU/Lih0bXApO1xuICB9IGNhdGNoIHtcbiAgICAvKiDluYLnrYkgKi9cbiAgfVxufVxuXG4vKiog6L2v5Yqg6L2977ya6aaW5qyh5a6J6KOF5pe25YaF5a2Y5riF5Y2V6L+Y5rKh6L+Z5Liq55uu5b2V77yM5YWI5Yi35paw5YaN5ZCv55SoICovXG5hc3luYyBmdW5jdGlvbiBlbmFibGVQbHVnaW4oYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXBwKTtcbiAgaWYgKCFwbHVnaW5zKSByZXR1cm4gZmFsc2U7XG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkgcmV0dXJuIHRydWU7XG4gIC8vIOW3suWQr+eUqOS9huWunuS+i+ayoeWKoOi9ve+8iOmFjee9ruWGmeedgOW8gOOAgeWunumZheayoeWKoOi9ve+8ie+8muWFiOWFs+aOieWGjeW8gO+8jGVuYWJsZVBsdWdpbkFuZFNhdmUg5omN5Lya55yf5q2jIGxvYWRcbiAgaWYgKGlzUGx1Z2luRW5hYmxlZChhcHAsIHNwZWMpKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRpc2FibGUgPSAocGx1Z2lucyBhcyB7IGRpc2FibGVQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9KS5kaXNhYmxlUGx1Z2luO1xuICAgICAgaWYgKHR5cGVvZiBkaXNhYmxlID09PSAnZnVuY3Rpb24nKSBhd2FpdCBkaXNhYmxlLmNhbGwocGx1Z2lucywgc3BlYy5pZCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOmHjei9veWJjeWFs+mXreWksei0pe+8iOe7p+e7reWwneivleWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGlmICh0eXBlb2YgcGx1Z2lucy5sb2FkTWFuaWZlc3RzID09PSAnZnVuY3Rpb24nKSBhd2FpdCBwbHVnaW5zLmxvYWRNYW5pZmVzdHMoKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDmuIXljZXliLfmlrDlpLHotKXvvIjnu6fnu63lsJ3or5XlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICB0cnkge1xuICAgIGlmICh0eXBlb2YgcGx1Z2lucy5lbmFibGVQbHVnaW5BbmRTYXZlID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBhd2FpdCBwbHVnaW5zLmVuYWJsZVBsdWdpbkFuZFNhdmUoc3BlYy5pZCk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgcGx1Z2lucy5lbmFibGVQbHVnaW4gPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGF3YWl0IHBsdWdpbnMuZW5hYmxlUGx1Z2luKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g6Ieq5Yqo5ZCv55So5aSx6LSl77yI5bey6KOF5aW977yM6ZyA5omL5Yqo5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgLy8g5YaF6YOoIEFQSSDnmoQgZW5hYmxlIOWPquaUueS6huW8gOWFs+OAgeayoeecn+ato+WKoOi9veeahOaDheWGte+8iOecn+acuuWunua1i++8ie+8muihpeS4gOasoSBsb2FkUGx1Z2luXG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkge1xuICAgIGF3YWl0IG1hcmtFbmFibGVkKHBsdWdpbnMsIHNwZWMpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIHRyeSB7XG4gICAgY29uc3QgbG9hZCA9IChwbHVnaW5zIGFzIHsgbG9hZFBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0pLmxvYWRQbHVnaW47XG4gICAgaWYgKHR5cGVvZiBsb2FkID09PSAnZnVuY3Rpb24nKSBhd2FpdCBsb2FkLmNhbGwocGx1Z2lucywgc3BlYy5pZCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5Yqg6L295aSx6LSl77yI5bey6KOF5aW977yM6ZyA5omL5Yqo5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSB7XG4gICAgYXdhaXQgbWFya0VuYWJsZWQocGx1Z2lucywgc3BlYyk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKiog5oqK5o+S5Lu2IGlkIOihpeWbnuWQr+eUqOmbhuWQiOW5tuiQveebmO+8iGxvYWRQbHVnaW4g5Y+q5Yqg6L295a6e5L6L44CB5LiN5LiA5a6a5YaZ5byA5YWz77yJICovXG5hc3luYyBmdW5jdGlvbiBtYXJrRW5hYmxlZChwbHVnaW5zOiBQbHVnaW5zTGlrZSwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBlbmFibGVkID0gcGx1Z2lucy5lbmFibGVkUGx1Z2lucztcbiAgdHJ5IHtcbiAgICBpZiAoZW5hYmxlZCAmJiB0eXBlb2YgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmFkZCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmFkZChzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfSBlbHNlIGlmIChBcnJheS5pc0FycmF5KGVuYWJsZWQpICYmICFlbmFibGVkLmluY2x1ZGVzKHNwZWMuaWQpKSB7XG4gICAgICBlbmFibGVkLnB1c2goc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDlkK/nlKjnirbmgIHlhpnlhaXlpLHotKU6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxufVxuXG4vKiog5Y+q5YGa5ZCv55So77yI5LiN6YeN5LiL5LiJ5Lu25aWX77yJ77ya5bey6KOF5L2G56aB55So552A55qE5YWl5Y+j54K55Ye75pe26LWw6L+Z5p2hICovXG5leHBvcnQgZnVuY3Rpb24gZW5hYmxlQ29tcGFuaW9uKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICByZXR1cm4gZW5hYmxlUGx1Z2luKGFwcCwgc3BlYyk7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOWuieijhSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvbkluc3RhbGxSZXN1bHQge1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIGRpcjogc3RyaW5nO1xuICBlbmFibGVkOiBib29sZWFuO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25JbnN0YWxsSG9va3Mge1xuICBvblN0YWdlPzogKHRleHQ6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuY29uc3QgaW5zdGFsbEluRmxpZ2h0ID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBpbnN0YWxsQ29tcGFuaW9uKFxuICBhcHA6IHVua25vd24sXG4gIHNwZWM6IENvbXBhbmlvblNwZWMsXG4gIGhvb2tzOiBDb21wYW5pb25JbnN0YWxsSG9va3MgPSB7fSxcbik6IFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4ge1xuICBjb25zdCBydW5uaW5nID0gaW5zdGFsbEluRmxpZ2h0LmdldChzcGVjLmlkKTtcbiAgaWYgKHJ1bm5pbmcpIHJldHVybiBydW5uaW5nO1xuICBjb25zdCBydW4gPSBpbnN0YWxsT25lKGFwcCwgc3BlYywgaG9va3MpLmZpbmFsbHkoKCkgPT4ge1xuICAgIGlmIChpbnN0YWxsSW5GbGlnaHQuZ2V0KHNwZWMuaWQpID09PSBydW4pIGluc3RhbGxJbkZsaWdodC5kZWxldGUoc3BlYy5pZCk7XG4gIH0pO1xuICBpbnN0YWxsSW5GbGlnaHQuc2V0KHNwZWMuaWQsIHJ1bik7XG4gIHJldHVybiBydW47XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGluc3RhbGxPbmUoXG4gIGFwcDogdW5rbm93bixcbiAgc3BlYzogQ29tcGFuaW9uU3BlYyxcbiAgaG9va3M6IENvbXBhbmlvbkluc3RhbGxIb29rcyxcbik6IFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4ge1xuICBjb25zdCBzdGFnZSA9ICh0ZXh0OiBzdHJpbmcpOiB2b2lkID0+IGhvb2tzLm9uU3RhZ2U/Lih0ZXh0KTtcblxuICBzdGFnZSgn6I635Y+W5pyA5paw54mI4oCmJyk7XG4gIGNvbnN0IHJlbGVhc2UgPSBhd2FpdCBmZXRjaExhdGVzdChzcGVjKTtcblxuICBzdGFnZShg5LiL6L29ICR7cmVsZWFzZS52ZXJzaW9ufeKApmApO1xuICBjb25zdCBhc3NldHMgPSBhd2FpdCBkb3dubG9hZEFzc2V0cyhzcGVjLCByZWxlYXNlLnRhZyk7XG4gIGFzc2VydEFzc2V0KCdtYWluLmpzJywgYXNzZXRzLm1haW5KcywgMTAwMCk7XG4gIGFzc2VydEFzc2V0KCdzdHlsZXMuY3NzJywgYXNzZXRzLnN0eWxlcywgMSk7XG5cbiAgc3RhZ2UoJ+WGmeWFpeaPkuS7tuebruW9leKApicpO1xuICBjb25zdCBkaXIgPSBwbHVnaW5EaXJPZihhcHAsIHNwZWMpO1xuICBhd2FpdCBlbnN1cmVEaXIoYXBwLCBkaXIpO1xuICAvLyBtYW5pZmVzdCDmnIDlkI7lhpnvvJrkuK3pgJTlpLHotKXml7YgT2JzaWRpYW4g5LuN5oyJ5pen54mI5Yqg6L2977yM5LiN5Lya55WZ5LiL44CM5aOw56ew6KOF5aW95Y205omT5LiN5byA44CN55qE5Z2P5p2h55uuXG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9tYWluLmpzYCwgYXNzZXRzLm1haW5Kcyk7XG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9zdHlsZXMuY3NzYCwgYXNzZXRzLnN0eWxlcyk7XG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9tYW5pZmVzdC5qc29uYCwgcmVsZWFzZS5tYW5pZmVzdFRleHQpO1xuXG4gIHN0YWdlKCfmoLjlr7nlronoo4Xnu5PmnpzigKYnKTtcbiAgY29uc3QgY2hlY2sgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUoYXBwLCBzcGVjKTtcbiAgaWYgKCFjaGVjay5pbnN0YWxsZWQgfHwgY29tcGFyZVZlcnNpb25zKGNoZWNrLnZlcnNpb24sIHJlbGVhc2UudmVyc2lvbikgIT09IDApIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICBg5a6J6KOF5ZCO54mI5pys5a+55LiN5LiK77yI56OB55uYICR7Y2hlY2sudmVyc2lvbiB8fCAn6K+75LiN5YiwJ33vvIzmnJ/mnJsgJHtyZWxlYXNlLnZlcnNpb25977yJ77yb5Y+v6YeN6K+V5LiA5qyhYCxcbiAgICApO1xuICB9XG5cbiAgc3RhZ2UoJ+WQr+eUqOaPkuS7tuKApicpO1xuICBjb25zdCBlbmFibGVkID0gYXdhaXQgZW5hYmxlUGx1Z2luKGFwcCwgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb246IHJlbGVhc2UudmVyc2lvbiwgZGlyLCBlbmFibGVkLCB2aWE6IGFzc2V0cy52aWEgfTtcbn1cblxuLyoqIOaJk+W8gOS7k+W6k+mhte+8iOWuieijheeql+eahCBHaXRIdWIg5oyJ6ZKu77yJICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uUmVwb1VybChzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGh1Yi5jb20vJHtzcGVjLnJlcG9TbHVnfWA7XG59XG4iLCAiLyoqXG4gKiDlhoXnva7lhaXlj6PmnKrlronoo4Xml7bnmoTor7TmmI4gLyDlronoo4XlsI/nqpfjgIJcbiAqXG4gKiDkuqTkupLkuI4gYnog6aaW6aG144CM6K6w6LSm5pysIC8g5aSN5Lmg44CN6YKj5p2h5aSW6YOo5YWl5Y+j5LiA6Ie077yaXG4gKiDor7TmmI7lroPmmK/ku4DkuYgg4oaSIOeCueOAjOWuieijheW5tuaJk+W8gOOAjeKGkiDotbAgY29tcGFuaW9ucy50cyDnmoTlronoo4Xpk77ot6/vvIhHaXRIdWIg5Li7IOKGkiDnoIHkupHlpIfvvIlcbiAqIOKGkiDoo4Xlpb3oh6rliqjlkK/nlKgg4oaSIOWFs+eqlyDihpIg6K6p5L2N5bm25omT5byA5a6D44CCXG4gKi9cbmltcG9ydCB7IE1vZGFsLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQge1xuICBDT01QQU5JT05fQ09MT1IsXG4gIGNvbXBhbmlvblJlcG9VcmwsXG4gIGluc3RhbGxDb21wYW5pb24sXG4gIHR5cGUgQ29tcGFuaW9uU3BlYyxcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcblxuZXhwb3J0IGludGVyZmFjZSBJbnN0YWxsTW9kYWxPcHRpb25zIHtcbiAgYXBwOiBBcHA7XG4gIHNwZWM6IENvbXBhbmlvblNwZWM7XG4gIC8qKiDljYroo4XvvIjnm67lvZXlnKjjgIFtYW5pZmVzdCDor7vkuI3lh7rvvInvvJrmjInpkq7mlLnjgIzph43mlrDlronoo4XjgI0gKi9cbiAgYnJva2VuPzogYm9vbGVhbjtcbiAgLyoqIOijheWlveW5tuWQr+eUqOWQjuiwg+eUqO+8muiwg+eUqOaWuei0n+i0o+iuqeS9je+8iOaUtui1t+mmlumhte+8ieW5tuaJk+W8gOWvueaWuSAqL1xuICBvbkluc3RhbGxlZDogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBjbGFzcyBDb21wYW5pb25JbnN0YWxsTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgc3BlYzogQ29tcGFuaW9uU3BlYztcbiAgcHJpdmF0ZSBicm9rZW46IGJvb2xlYW47XG4gIHByaXZhdGUgb25JbnN0YWxsZWQ6ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xuICBwcml2YXRlIGJ1c3kgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzdGFnZUVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaW5zdGFsbEJ0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGxhdGVyQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwb0J0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKG9wdHM6IEluc3RhbGxNb2RhbE9wdGlvbnMpIHtcbiAgICBzdXBlcihvcHRzLmFwcCk7XG4gICAgdGhpcy5zcGVjID0gb3B0cy5zcGVjO1xuICAgIHRoaXMuYnJva2VuID0gISFvcHRzLmJyb2tlbjtcbiAgICB0aGlzLm9uSW5zdGFsbGVkID0gb3B0cy5vbkluc3RhbGxlZDtcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCwgbW9kYWxFbCwgdGl0bGVFbCB9ID0gdGhpcztcbiAgICBtb2RhbEVsLmFkZENsYXNzKCdiei1ob21lLWluc3RhbGwtbW9kYWwnKTtcbiAgICAvLyDmoIfpopjlj6rnlZnlnKjlhoXlrrnljLrnmoQgaGVybyDph4zvvIjkuI4gYnog6aaW6aG155qE5a6J6KOF5bCP56qX5ZCM54mI5byP77yJ77yM5Y6f55Sf5qCH6aKY5qCP5LiN6YeN5aSN5pi+56S6XG4gICAgdGl0bGVFbD8uYWRkQ2xhc3MoJ2J6LWhvbWUtbW9kYWwtdGl0bGUtaGlkZGVuJyk7XG4gICAgY29udGVudEVsLmVtcHR5KCk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWV4dCcpO1xuICAgIGNvbnRlbnRFbC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1oeC1hY2NlbnQtYmFzZScsIENPTVBBTklPTl9DT0xPUlt0aGlzLnNwZWMuaWRdIHx8ICcjNWY3ZjU3Jyk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOWktOmDqO+8muWbvuaghyArIOWQjeWtlyAtLS0tLS0tLS0tICovXG4gICAgY29uc3QgaGVybyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoJ2J6LWhvbWUtZXh0LWhlcm8nKTtcbiAgICBjb25zdCBpY29uQm94ID0gaGVyby5jcmVhdGVTcGFuKCdiei1ob21lLWV4dC1pYycpO1xuICAgIHNldEljb24oaWNvbkJveCwgdGhpcy5zcGVjLmljb24pO1xuICAgIGNvbnN0IG1ldGEgPSBoZXJvLmNyZWF0ZURpdignYnotaG9tZS1leHQtbWV0YScpO1xuICAgIG1ldGEuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1leHQtdGl0bGUnLCB0ZXh0OiB0aGlzLnNwZWMuZW50cnlOYW1lIH0pO1xuICAgIG1ldGEuY3JlYXRlRGl2KHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LXN1YicsXG4gICAgICB0ZXh0OiBgJHt0aGlzLnNwZWMubmFtZX0gwrcg54us56uL5o+S5Lu2JHt0aGlzLmJyb2tlbiA/ICcgwrcg5a6J6KOF5LiN5a6M5pW077yM6YeN6KOF5LiA5LiLJyA6ICcnfWAsXG4gICAgfSk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOaPj+i/sOS4juivtOaYjiAtLS0tLS0tLS0tICovXG4gICAgY29udGVudEVsLmNyZWF0ZUVsKCdwJywgeyBjbHM6ICdiei1ob21lLWV4dC1kZXNjJywgdGV4dDogY29tcGFuaW9uRGVzYyh0aGlzLnNwZWMpIH0pO1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LW5vdGUnLFxuICAgICAgdGV4dDogJ+W3suWcqCBPYnNpZGlhbiDnpL7ljLrmj5Lku7bluILlnLrkuIrmnrbjgILkuI3nlKjot7Plh7rljrvmib7vvJrngrnkuIvpnaLnmoTmjInpkq7lsLHkvJroo4Xlpb3jgIHoh6rliqjlkK/nlKjlubbmiZPlvIDjgIInLFxuICAgIH0pO1xuXG4gICAgLyogLS0tLS0tLS0tLSDpmLbmrrXmj5DnpLrvvIjlronoo4Xml7bmiY3lh7rnjrDvvIkgLS0tLS0tLS0tLSAqL1xuICAgIHRoaXMuc3RhZ2VFbCA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoJ2J6LWhvbWUtZXh0LXN0YWdlJyk7XG4gICAgdGhpcy5zdGFnZUVsLmhpZGRlbiA9IHRydWU7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOWKqOS9nCAtLS0tLS0tLS0tICovXG4gICAgY29uc3QgYWN0aW9ucyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoJ2J6LWhvbWUtZXh0LWFjdGlvbnMnKTtcbiAgICB0aGlzLnJlcG9CdG4gPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IGNsczogJ2J6LWhvbWUtZXh0LXJlcG8nLCB0ZXh0OiAnR2l0SHViJyB9KTtcbiAgICB0aGlzLnJlcG9CdG4udHlwZSA9ICdidXR0b24nO1xuICAgIGFjdGlvbnMuY3JlYXRlU3Bhbih7IGNsczogJ2J6LWhvbWUtZXh0LXNwYWNlcicgfSk7XG4gICAgdGhpcy5sYXRlckJ0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgY2xzOiAnYnotaG9tZS1leHQtbGF0ZXInLCB0ZXh0OiAn56iN5ZCOJyB9KTtcbiAgICB0aGlzLmxhdGVyQnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICB0aGlzLmluc3RhbGxCdG4gPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1pbnN0YWxsJyxcbiAgICAgIHRleHQ6IHRoaXMuYnJva2VuID8gJ+mHjeaWsOWuieijheW5tuaJk+W8gCcgOiAn5a6J6KOF5bm25omT5byAJyxcbiAgICB9KTtcbiAgICB0aGlzLmluc3RhbGxCdG4udHlwZSA9ICdidXR0b24nO1xuXG4gICAgdGhpcy5pbnN0YWxsQnRuLm9uY2xpY2sgPSAoKSA9PiB2b2lkIHRoaXMuZG9JbnN0YWxsKCk7XG4gICAgdGhpcy5sYXRlckJ0bi5vbmNsaWNrID0gKCkgPT4gdGhpcy5jbG9zZSgpO1xuICAgIHRoaXMucmVwb0J0bi5vbmNsaWNrID0gKCkgPT4gd2luZG93Lm9wZW4oY29tcGFuaW9uUmVwb1VybCh0aGlzLnNwZWMpLCAnX2JsYW5rJyk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gIH1cblxuICBwcml2YXRlIHNldFN0YWdlKHRleHQ6IHN0cmluZywgdG9uZTogJ2luZm8nIHwgJ3dhcm4nIHwgJ2JhZCcgPSAnaW5mbycpOiB2b2lkIHtcbiAgICB0aGlzLnN0YWdlRWwuaGlkZGVuID0gZmFsc2U7XG4gICAgdGhpcy5zdGFnZUVsLnNldFRleHQodGV4dCk7XG4gICAgdGhpcy5zdGFnZUVsLnRvZ2dsZUNsYXNzKCdpcy13YXJuJywgdG9uZSA9PT0gJ3dhcm4nKTtcbiAgICB0aGlzLnN0YWdlRWwudG9nZ2xlQ2xhc3MoJ2lzLWJhZCcsIHRvbmUgPT09ICdiYWQnKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZG9JbnN0YWxsKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmJ1c3kpIHJldHVybjtcbiAgICB0aGlzLmJ1c3kgPSB0cnVlO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5sYXRlckJ0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5yZXBvQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn5a6J6KOF5Lit4oCmJyk7XG4gICAgdGhpcy5zZXRTdGFnZSgn6I635Y+W5pyA5paw54mI4oCmJyk7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IGluc3RhbGxDb21wYW5pb24odGhpcy5hcHAsIHRoaXMuc3BlYywge1xuICAgICAgICBvblN0YWdlOiAodGV4dCkgPT4gdGhpcy5zZXRTdGFnZSh0ZXh0KSxcbiAgICAgIH0pO1xuICAgICAgaWYgKCFyZXN1bHQuZW5hYmxlZCkge1xuICAgICAgICAvLyDkuInku7blpZflt7LokL3nm5jvvIzlj6rmmK/msqHog73oh6rliqjlkK/nlKjvvJror7TmuIXljrvlk6rlvIDvvIzliKvmiorjgIzoo4Xlpb3kuobjgI3or7TmiJDjgIzoo4XlpLHotKXjgI1cbiAgICAgICAgdGhpcy5zZXRTdGFnZShg5bey6KOF5aW9ICR7cmVzdWx0LnZlcnNpb25977yM5L2G5rKh6IO96Ieq5Yqo5ZCv55So77ya5Yiw44CM6K6+572uIOKGkiDnrKzkuInmlrnmj5Lku7bjgI3ph4zlkK/nlKhgLCAnd2FybicpO1xuICAgICAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn5a6M5oiQJyk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgICB0aGlzLmluc3RhbGxCdG4ub25jbGljayA9ICgpID0+IHRoaXMuY2xvc2UoKTtcbiAgICAgICAgdGhpcy5sYXRlckJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgICB0aGlzLmJ1c3kgPSBmYWxzZTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdGhpcy5zZXRTdGFnZSgn5bey6KOF5aW977yM5q2j5Zyo5omT5byA4oCmJyk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICBhd2FpdCB0aGlzLm9uSW5zdGFsbGVkKCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc3QgbWVzc2FnZSA9IFN0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSk7XG4gICAgICB0aGlzLnNldFN0YWdlKGDlronoo4XlpLHotKXvvJoke21lc3NhZ2V9YCwgJ2JhZCcpO1xuICAgICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+mHjeivlScpO1xuICAgICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICB0aGlzLnJlcG9CdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMuYnVzeSA9IGZhbHNlO1xuICAgIH1cbiAgfVxufVxuXG4vKiBHaXRIdWIgQWJvdXQg55qE5Lit5paH5Y6f5paH77yI5LiOIGJ6IOmmlumhteWFpeWPo+WQjOa6kO+8jDIwMjYtMTItMDEg5a+56L+H77yJICovXG5mdW5jdGlvbiBjb21wYW5pb25EZXNjKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBzd2l0Y2ggKHNwZWMuaWQpIHtcbiAgICBjYXNlICdiei1yZWFkZXInOlxuICAgICAgcmV0dXJuICfmioogT2JzaWRpYW4g5Y+Y5oiQ5LiA5Liq6IO96K+75Lmm55qE5Zyw5pa544CC5qGM6Z2i56uvICsg56e75Yqo56uv44CB5aSa5qC85byP77yI5YyF5ousIFBERu+8jOa8q+eUu++8ie+8jCdcbiAgICAgICAgKyAn5aSa6K+t6KiA44CBQUkg6ZSa5a6a6L+96ZeuIC8g5YWo5Lmm6Zeu562UIC8g6K+t5LmJ5pCc57SiIC8g55+l6K+G5bqT44CB56a757q/5ZCs5Lmm44CB5Y+M6ZO+77yM57uf6K6h77yM5pWw5o2u5YWo6YOo5pys5Zyw44CCJztcbiAgICBjYXNlICdiei1yZXZpZXcnOlxuICAgICAgcmV0dXJuICdieiByZXZpZXcg5oqK5Yi25Y2h44CB5pW05Y2h5Lqk57uZIEFJ77yM6K6p5L2g5LiT5rOo6ZiF6K+75LiO5aSN5Lmg44CCJ1xuICAgICAgICArICflhoXnva4gRlNSUyDpl7TpmpTph43lpI3nrpfms5XvvIzkvp3mja7orrDlv4bnqLPlrprmgKfliqjmgIHmjpLmnJ/vvIzlubbmjInkvaDnmoTlpI3kuaDorrDlvZXoh6rpgILlupTmi5/lkIjlj4LmlbDjgIInXG4gICAgICAgICsgJ+eUqOabtOWwkeeahOWkjeS5oOasoeaVsO+8jOiusOW+l+abtOeJouOAgic7XG4gICAgY2FzZSAnYnotYmlsbCc6XG4gICAgICByZXR1cm4gJ0FJIOiusOi0puacrO+8jOabtOW/q+OAgeabtOWHhu+8jOabtOaHguS9oOOAguiupOWVhuaIt+OAgeagh+azqOWIhuatp+OAgee7meW7uuiuruOAgeaIquWbvumAn+iusO+8jCdcbiAgICAgICAgKyAn5pS25pSv44CB5YiG57G744CB6K6i6ZiF5LiO5byC5bi45YWo5o6M5o+h44CCJztcbiAgICBkZWZhdWx0OlxuICAgICAgcmV0dXJuIHNwZWMuZGVzYztcbiAgfVxufVxuIiwgIi8qKlxuICog5re75Yqg5YWl5Y+j77ya56yU6K6wIC8g5paH5Lu2IC8g5Zu+54mHIC8g6KeG6aKRIC8g6Z+z6aKRIC8g6ZO+5o6lIC8g6ISa5pysIC8g5ZG95Luk44CCXG4gKiDmlofku7bku47lupPlhoXpgInvvIzpk77mjqXlj6rmlLblronlhajljY/orq7vvIzohJrmnKzlj6rmlLYgLmpz44CCXG4gKi9cbmltcG9ydCB7XG4gIEFwcCxcbiAgRnV6enlTdWdnZXN0TW9kYWwsXG4gIE1vZGFsLFxuICBTZXR0aW5nLFxuICBURmlsZSxcbiAgdHlwZSBUZXh0Q29tcG9uZW50LFxufSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB0eXBlIHsgRW50cnlUYXJnZXRLaW5kIH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQge1xuICBUQVJHRVRfTEFCRUwsXG4gIGluZmVyVGFyZ2V0S2luZCxcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXG4gIG5hbWVGcm9tUGF0aCxcbn0gZnJvbSAnLi90YXJnZXRzJztcblxuY29uc3QgRklMRV9LSU5EUzogRW50cnlUYXJnZXRLaW5kW10gPSBbJ25vdGUnLCAnZmlsZScsICdpbWFnZScsICd2aWRlbycsICdhdWRpbycsICdzY3JpcHQnXTtcblxuZXhwb3J0IGNsYXNzIEZpbGVTdWdnZXN0TW9kYWwgZXh0ZW5kcyBGdXp6eVN1Z2dlc3RNb2RhbDxURmlsZT4ge1xuICBwcml2YXRlIG9uQ2hvb3NlOiAoZmlsZTogVEZpbGUpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIG9uQ2hvb3NlOiAoZmlsZTogVEZpbGUpID0+IHZvaWQpIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMub25DaG9vc2UgPSBvbkNob29zZTtcbiAgICB0aGlzLnNldFBsYWNlaG9sZGVyKCfpgInkuIDkuKrlupPlhoXmlofku7bigKYnKTtcbiAgfVxuXG4gIGdldEl0ZW1zKCk6IFRGaWxlW10ge1xuICAgIHJldHVybiB0aGlzLmFwcC52YXVsdC5nZXRGaWxlcygpXG4gICAgICAuc2xpY2UoKVxuICAgICAgLnNvcnQoKGEsIGIpID0+IGEucGF0aC5sb2NhbGVDb21wYXJlKGIucGF0aCwgJ3poLUhhbnMtQ04nKSk7XG4gIH1cblxuICBnZXRJdGVtVGV4dChmaWxlOiBURmlsZSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGZpbGUucGF0aDtcbiAgfVxuXG4gIG9uQ2hvb3NlSXRlbShmaWxlOiBURmlsZSk6IHZvaWQge1xuICAgIHRoaXMub25DaG9vc2UoZmlsZSk7XG4gIH1cbn1cblxuZXhwb3J0IGludGVyZmFjZSBBZGRFbnRyeVByZXNldCB7XG4gIG5hbWU/OiBzdHJpbmc7XG4gIHBhdGg/OiBzdHJpbmc7XG4gIHVybD86IHN0cmluZztcbiAga2luZD86IEVudHJ5VGFyZ2V0S2luZDtcbn1cblxuZXhwb3J0IGNsYXNzIEFkZEVudHJ5TW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgcHJlc2V0OiBBZGRFbnRyeVByZXNldDtcbiAgcHJpdmF0ZSBraW5kOiBFbnRyeVRhcmdldEtpbmQ7XG4gIHByaXZhdGUgcGF0aFZhbHVlID0gJyc7XG4gIHByaXZhdGUgdXJsVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSBuYW1lVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSBpY29uVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSBkZXNjVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSBsYXN0S2luZDogRW50cnlUYXJnZXRLaW5kO1xuXG4gIHByaXZhdGUgdGFyZ2V0U2V0dGluZyE6IFNldHRpbmc7XG4gIHByaXZhdGUgdGFyZ2V0SW5wdXQhOiBUZXh0Q29tcG9uZW50O1xuICBwcml2YXRlIGJyb3dzZUJ1dHRvbjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY3JpcHRIaW50OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwbHVnaW46IEJ6SG9tZVBsdWdpbiwgcHJlc2V0OiBBZGRFbnRyeVByZXNldCA9IHt9LCBvbkFkZGVkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5wcmVzZXQgPSBwcmVzZXQ7XG4gICAgdGhpcy5vbkFkZGVkID0gb25BZGRlZDtcbiAgICB0aGlzLnBhdGhWYWx1ZSA9IHByZXNldC5wYXRoIHx8ICcnO1xuICAgIHRoaXMudXJsVmFsdWUgPSBwcmVzZXQudXJsIHx8ICcnO1xuICAgIHRoaXMubmFtZVZhbHVlID0gcHJlc2V0Lm5hbWUgfHwgJyc7XG4gICAgdGhpcy5raW5kID0gcHJlc2V0LmtpbmQgfHwgKHByZXNldC51cmwgPyAnbGluaycgOiAocHJlc2V0LnBhdGggPyBpbmZlclRhcmdldEtpbmQocHJlc2V0LnBhdGgpIDogJ25vdGUnKSk7XG4gICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgfVxuXG4gIHByaXZhdGUgb25BZGRlZD86ICgpID0+IHZvaWQ7XG5cbiAgb25PcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVudEVsIH0gPSB0aGlzO1xuICAgIHRoaXMudGl0bGVFbC5zZXRUZXh0KCfmt7vliqDliLAgYnogaG9tZScpO1xuICAgIGNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS1hZGQtZW50cnknKTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflkI3np7AnKVxuICAgICAgLnNldERlc2MoJ+mdouadv+mHjOaYvuekuueahOWQjeWtlycpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0ZXh0LnNldFBsYWNlaG9sZGVyKCfmr5TlpoLvvJrpobnnm67nrJTorrAnKS5zZXRWYWx1ZSh0aGlzLm5hbWVWYWx1ZSkub25DaGFuZ2UoKHYpID0+IHtcbiAgICAgICAgICB0aGlzLm5hbWVWYWx1ZSA9IHY7XG4gICAgICAgIH0pO1xuICAgICAgICB0ZXh0LmlucHV0RWwuZm9jdXMoKTtcbiAgICAgIH0pO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+exu+WeiycpXG4gICAgICAuc2V0RGVzYygn5paH5Lu257G75YWl5Y+j5Lya5oyJ57G75Z6L57uZ5Zu+5qCH5ZKM6aKc6ImyJylcbiAgICAgIC5hZGREcm9wZG93bigoZGQpID0+IHtcbiAgICAgICAgZm9yIChjb25zdCBraW5kIG9mIFsnbm90ZScsICdmaWxlJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2F1ZGlvJywgJ2xpbmsnLCAnc2NyaXB0JywgJ2NvbW1hbmQnXSBhcyBFbnRyeVRhcmdldEtpbmRbXSkge1xuICAgICAgICAgIGRkLmFkZE9wdGlvbihraW5kLCBUQVJHRVRfTEFCRUxba2luZF0pO1xuICAgICAgICB9XG4gICAgICAgIGRkLnNldFZhbHVlKHRoaXMua2luZCkub25DaGFuZ2UoKHYpID0+IHtcbiAgICAgICAgICAvLyDmjaLnsbvlnovliY3miorlvZPliY3ovpPlhaXlrZjlm57lr7nlupTmp73kvY3vvIzliKvmiorot6/lvoTlhpnov5sgVVJMXG4gICAgICAgICAgaWYgKHRoaXMubGFzdEtpbmQgPT09ICdsaW5rJykgdGhpcy51cmxWYWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKTtcbiAgICAgICAgICBlbHNlIHRoaXMucGF0aFZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpO1xuICAgICAgICAgIHRoaXMua2luZCA9IHYgYXMgRW50cnlUYXJnZXRLaW5kO1xuICAgICAgICAgIHRoaXMubGFzdEtpbmQgPSB0aGlzLmtpbmQ7XG4gICAgICAgICAgdGhpcy5yZWZyZXNoVGFyZ2V0KCk7XG4gICAgICAgIH0pO1xuICAgICAgfSk7XG5cbiAgICB0aGlzLnRhcmdldFNldHRpbmcgPSBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn55uu5qCHJylcbiAgICAgIC5zZXREZXNjKCflupPlhoXmlofku7bot6/lvoQgLyDlpJbpg6jpk77mjqUgLyDlkb3ku6QgaWQnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHtcbiAgICAgICAgdGhpcy50YXJnZXRJbnB1dCA9IHRleHQ7XG4gICAgICAgIHRleHQuc2V0VmFsdWUodGhpcy5jdXJyZW50VGFyZ2V0VmFsdWUoKSkub25DaGFuZ2UoKHYpID0+IHtcbiAgICAgICAgICBpZiAodGhpcy5raW5kID09PSAnbGluaycpIHRoaXMudXJsVmFsdWUgPSB2O1xuICAgICAgICAgIGVsc2UgdGhpcy5wYXRoVmFsdWUgPSB2O1xuICAgICAgICB9KTtcbiAgICAgIH0pXG4gICAgICAuYWRkQnV0dG9uKChidG4pID0+IHtcbiAgICAgICAgdGhpcy5icm93c2VCdXR0b24gPSBidG4uYnV0dG9uRWw7XG4gICAgICAgIGJ0bi5zZXRCdXR0b25UZXh0KCfpgInmi6nmlofku7YnKS5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBuZXcgRmlsZVN1Z2dlc3RNb2RhbCh0aGlzLmFwcCwgKGZpbGUpID0+IHtcbiAgICAgICAgICAgIHRoaXMucGF0aFZhbHVlID0gZmlsZS5wYXRoO1xuICAgICAgICAgICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgICAgICAgICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0VmFsdWUoZmlsZS5wYXRoKTtcbiAgICAgICAgICAgIGlmICghdGhpcy5uYW1lVmFsdWUudHJpbSgpKSB7XG4gICAgICAgICAgICAgIHRoaXMubmFtZVZhbHVlID0gbmFtZUZyb21QYXRoKGZpbGUucGF0aCk7XG4gICAgICAgICAgICAgIGlmICh0aGlzLm5hbWVJbnB1dCkgdGhpcy5uYW1lSW5wdXQudmFsdWUgPSB0aGlzLm5hbWVWYWx1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KS5vcGVuKCk7XG4gICAgICAgIH0pO1xuICAgICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5Zu+5qCHJylcbiAgICAgIC5zZXREZXNjKCdsdWNpZGUg5Zu+5qCH5ZCN77yb55WZ56m65oyJ57G75Z6L6Ieq5YqoJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB0ZXh0LnNldFBsYWNlaG9sZGVyKCdmaWxlLXRleHQnKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICB0aGlzLmljb25WYWx1ZSA9IHYudHJpbSgpO1xuICAgICAgfSkpO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WJr+agh+mimCcpXG4gICAgICAuc2V0RGVzYygn5Y+v6YCJ77yb55WZ56m65pi+56S65paH5Lu26Lev5b6EIC8g6ZO+5o6lJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB0ZXh0LnNldFBsYWNlaG9sZGVyKCfkuIDlj6Xor53or7TmmI4nKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICB0aGlzLmRlc2NWYWx1ZSA9IHYudHJpbSgpO1xuICAgICAgfSkpO1xuXG4gICAgdGhpcy5zY3JpcHRIaW50ID0gY29udGVudEVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1mb3JtLWhpbnQnLFxuICAgICAgdGV4dDogJ+iEmuacrOWFpeWPo+S8muWcqOeCueWHu+aXtuaJp+ihjCAuanMg5paH5Lu277yM6IO96K6/6ZeuIE9ic2lkaWFuIEFQSSDkuI7mnKzmnLrmlofku7bvvJvlj6rmt7vliqDkvaDkv6Hku7vnmoTohJrmnKzjgIInLFxuICAgIH0pO1xuXG4gICAgY29uc3QgYWN0aW9ucyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWZvcm0tYWN0aW9ucycgfSk7XG4gICAgY29uc3QgY2FuY2VsID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5Y+W5raIJyB9KTtcbiAgICBjYW5jZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNsb3NlKCkpO1xuICAgIGNvbnN0IHN1Ym1pdCA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgdGV4dDogJ+a3u+WKoCcsIGNsczogJ21vZC1jdGEnIH0pO1xuICAgIHN1Ym1pdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG9rID0gdGhpcy5wbHVnaW4uYWRkRW50cnlGcm9tRm9ybSh7XG4gICAgICAgIG5hbWU6IHRoaXMubmFtZVZhbHVlLFxuICAgICAgICBraW5kOiB0aGlzLmtpbmQsXG4gICAgICAgIHBhdGg6IHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdW5kZWZpbmVkIDogdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKSxcbiAgICAgICAgdXJsOiB0aGlzLmtpbmQgPT09ICdsaW5rJyA/IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCkgOiB1bmRlZmluZWQsXG4gICAgICAgIGljb246IHRoaXMuaWNvblZhbHVlIHx8IHVuZGVmaW5lZCxcbiAgICAgICAgZGVzYzogdGhpcy5kZXNjVmFsdWUgfHwgdW5kZWZpbmVkLFxuICAgICAgfSk7XG4gICAgICBpZiAob2spIHtcbiAgICAgICAgdGhpcy5vbkFkZGVkPy4oKTtcbiAgICAgICAgdGhpcy5jbG9zZSgpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5uYW1lSW5wdXQgPSBjb250ZW50RWwucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignLmJ6LWhvbWUtYWRkLWVudHJ5IGlucHV0Jyk7XG4gICAgdGhpcy5yZWZyZXNoVGFyZ2V0KCk7XG4gIH1cblxuICBwcml2YXRlIG5hbWVJbnB1dDogSFRNTElucHV0RWxlbWVudCB8IG51bGwgPSBudWxsO1xuXG4gIG9uQ2xvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgY3VycmVudFRhcmdldFZhbHVlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdGhpcy51cmxWYWx1ZSA6IHRoaXMucGF0aFZhbHVlO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoVGFyZ2V0KCk6IHZvaWQge1xuICAgIGNvbnN0IGlzTGluayA9IHRoaXMua2luZCA9PT0gJ2xpbmsnO1xuICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXROYW1lKGlzTGluayA/ICfpk77mjqUnIDogdGhpcy5raW5kID09PSAnY29tbWFuZCcgPyAn5ZG95LukIGlkJyA6ICfmlofku7bot6/lvoQnKTtcbiAgICB0aGlzLnRhcmdldElucHV0LnNldFBsYWNlaG9sZGVyKFxuICAgICAgaXNMaW5rID8gJ2h0dHBzOi8v4oCmJyA6IHRoaXMua2luZCA9PT0gJ2NvbW1hbmQnID8gJ3BsdWdpbi1pZDpjb21tYW5kLWlkJyA6ICfnrJTorrAv6aG555uuL+aWh+S7ti5tZCcsXG4gICAgKTtcbiAgICB0aGlzLnRhcmdldElucHV0LnNldFZhbHVlKHRoaXMuY3VycmVudFRhcmdldFZhbHVlKCkpO1xuICAgIGlmICh0aGlzLmJyb3dzZUJ1dHRvbikge1xuICAgICAgdGhpcy5icm93c2VCdXR0b24uc3R5bGUuZGlzcGxheSA9IEZJTEVfS0lORFMuaW5jbHVkZXModGhpcy5raW5kKSA/ICcnIDogJ25vbmUnO1xuICAgIH1cbiAgICBpZiAodGhpcy5zY3JpcHRIaW50KSB7XG4gICAgICB0aGlzLnNjcmlwdEhpbnQuc3R5bGUuZGlzcGxheSA9IHRoaXMua2luZCA9PT0gJ3NjcmlwdCcgPyAnJyA6ICdub25lJztcbiAgICB9XG4gICAgaWYgKGlzTGluaykge1xuICAgICAgY29uc3QgdmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpO1xuICAgICAgaWYgKHZhbHVlICYmICFpc1NhZmVFeHRlcm5hbFVybCh2YWx1ZSkpIHtcbiAgICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+WPquaUr+aMgSBodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG8nKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflpJbpg6jpk77mjqUnKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMua2luZCA9PT0gJ2NvbW1hbmQnKSB7XG4gICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygnT2JzaWRpYW4g5ZG95LukIGlk77yM5q+U5aaCIHdvcmtzcGFjZTpzcGxpdC1yaWdodCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5bqT5YaF5paH5Lu26Lev5b6E77yb5Lmf5Y+v5Lul54K55Y+z5L6n6YCJ5oupJyk7XG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiDljZXku73pnaLmnb/lia/mnKznmoTlhaXlj6Pli77pgInvvJrpmpDol4/lj6rlvbHlk43lvZPliY3lia/mnKzvvIzliKvnmoTlia/mnKzku43mjInoh6rlt7HnmoTmuIXljZXmmL7npLrjgIJcbiAqL1xuaW1wb3J0IHsgQXBwLCBNb2RhbCwgU2V0dGluZyB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xuaW1wb3J0IHsgVEFSR0VUX0xBQkVMLCBlbnRyeVN1YlRleHQsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcblxuZXhwb3J0IGNsYXNzIENvcHlFbnRyaWVzTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgb25DaGFuZ2VkPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBsaXN0RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb3VudEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlsdGVyID0gJyc7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZywgb25DaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5vbkNoYW5nZWQgPSBvbkNoYW5nZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dChg6YWN572u5YWl5Y+jIMK3ICR7bmFtZX1gKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29weS1lbnRyaWVzJyk7XG5cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICB0ZXh0OiAn5Yu+6YCJ5Zyo6L+Z5Lu96Z2i5p2/6YeM5pi+56S655qE5YWl5Y+j44CC6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvb2xzID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZW50cmllcy10b29scycgfSk7XG4gICAgY29uc3Qgc2VhcmNoID0gdG9vbHMuY3JlYXRlRWwoJ2lucHV0Jywge1xuICAgICAgdHlwZTogJ3NlYXJjaCcsXG4gICAgICBwbGFjZWhvbGRlcjogJ+etm+mAieWFpeWPo+KApicsXG4gICAgICBjbHM6ICdiei1ob21lLWVudHJpZXMtc2VhcmNoJyxcbiAgICB9KTtcbiAgICBzZWFyY2guYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZpbHRlciA9IHNlYXJjaC52YWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGFsbEJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajpgIknIH0pO1xuICAgIGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGx1Z2luLnJlc2V0Q29weUVudHJpZXModGhpcy5jb3B5SWQpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3Qgbm9uZUJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajkuI3pgIknIH0pO1xuICAgIG5vbmVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsKSB0aGlzLnBsdWdpbi5zZXRDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkLCB0cnVlKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuY291bnRFbCA9IHRvb2xzLmNyZWF0ZUVsKCdzcGFuJywgeyBjbHM6ICdiei1ob21lLWVudHJpZXMtY291bnQnIH0pO1xuXG4gICAgdGhpcy5saXN0RWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLWxpc3QnIH0pO1xuICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMub25DaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGlzdCgpOiB2b2lkIHtcbiAgICB0aGlzLmxpc3RFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGNvbnN0IHNob3duID0gYWxsLmZpbHRlcigoZW50cnkpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWx0ZXIpIHJldHVybiB0cnVlO1xuICAgICAgY29uc3QgaGF5ID0gYCR7ZW50cnkubmFtZX0gJHtlbnRyeS5pZH0gJHtlbnRyeS5kZXNjIHx8ICcnfWAudG9Mb3dlckNhc2UoKTtcbiAgICAgIHJldHVybiBoYXkuaW5jbHVkZXModGhpcy5maWx0ZXIpO1xuICAgIH0pO1xuICAgIGNvbnN0IHZpc2libGVDb3VudCA9IGFsbC5maWx0ZXIoKGUpID0+ICF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCkpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50RWwuc2V0VGV4dChg5pi+56S6ICR7dmlzaWJsZUNvdW50fSAvICR7YWxsLmxlbmd0aH1gKTtcblxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICB0aGlzLmxpc3RFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+ayoeacieWMuemFjeeahOWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZm9yIChjb25zdCBlbnRyeSBvZiBzaG93bikgdGhpcy5yZW5kZXJSb3coZW50cnkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3coZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGNvbnN0IGtpbmQgPSB0YXJnZXQgPyBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdIDogJyc7XG4gICAgY29uc3Qgb3duZXIgPSBlbnRyeS5vd25lciA9PT0gJ3VzZXInID8gJ+aJi+WKqCcgOiAnJztcbiAgICBjb25zdCByb3cgPSBuZXcgU2V0dGluZyh0aGlzLmxpc3RFbClcbiAgICAgIC5zZXROYW1lKGVudHJ5Lm5hbWUpXG4gICAgICAuc2V0RGVzYyhba2luZCwgb3duZXIsIGVudHJ5U3ViVGV4dChlbnRyeSldLmZpbHRlcihCb29sZWFuKS5qb2luKCcgwrcgJykpO1xuICAgIHJvdy5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4ge1xuICAgICAgdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkKSlcbiAgICAgICAgLm9uQ2hhbmdlKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsICF2YWx1ZSk7XG4gICAgICAgICAgY29uc3QgY291bnQgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKVxuICAgICAgICAgICAgLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHtjb3VudH0gLyAke3RoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aH1gKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBV0EsSUFBQUEsb0JBQWdEOzs7QUNVekMsSUFBTSxrQkFBMEM7QUFBQSxFQUNyRCxhQUFhO0FBQUEsRUFDYixhQUFhO0FBQUEsRUFDYixXQUFXO0FBQ2I7QUFFTyxJQUFNLGdCQUE0QztBQUFBLEVBQ3ZELGlCQUFpQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDNUQsZ0JBQWdCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUMzRCxrQkFBa0IsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQzVELG9CQUFvQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDL0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUNoRSxvQkFBb0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQy9ELGtCQUFrQixFQUFFLE1BQU0sTUFBTSxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDN0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNqRSxxQkFBcUIsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2hFLHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDakUsdUJBQXVCLEVBQUUsTUFBTSxRQUFRLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNwRSxzQkFBc0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2xFLG1CQUFtQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDL0QsMEJBQTBCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUN0RSxnQkFBZ0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQzVELDBCQUEwQixFQUFFLE1BQU0sTUFBTSxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQ3ZFO0FBTU8sSUFBTSxnQkFBcUMsb0JBQUksSUFBSSxDQUFDLGdCQUFnQixDQUFDO0FBR3JFLElBQU0saUJBQWlCO0FBRXZCLFNBQVMsUUFBUSxJQUFvQztBQUMxRCxTQUFPLGNBQWMsRUFBRTtBQUN6Qjs7O0FDQ0EsU0FBUyxzQkFBc0IsTUFBdUI7QUFDcEQsTUFBSSxFQUFFLFNBQVMsVUFBVSxTQUFTLEtBQUssSUFBSSxLQUFLLFNBQVMsS0FBSyxJQUFJLEdBQUksUUFBTztBQUU3RSxNQUFJLHVGQUF1RixLQUFLLElBQUksRUFBRyxRQUFPO0FBRTlHLE1BQUksa0JBQWtCLEtBQUssSUFBSSxLQUFLLFNBQVMsc0JBQXVCLFFBQU87QUFDM0UsU0FBTztBQUNUO0FBR0EsU0FBUyxZQUFZLE1BQWMsUUFBd0I7QUFDekQsUUFBTSxVQUFVLE9BQU8sUUFBUSx1QkFBdUIsTUFBTTtBQUM1RCxRQUFNLE1BQU0sS0FBSyxRQUFRLElBQUksT0FBTyxRQUFRLE9BQU8sb0JBQW9CLEdBQUcsR0FBRyxFQUFFLEVBQUUsS0FBSztBQUN0RixTQUFPLE9BQU87QUFDaEI7QUFFTyxJQUFNLGdCQUFOLE1BQW9CO0FBQUEsRUFBcEI7QUFDTCxTQUFRLFVBQVUsb0JBQUksSUFBeUI7QUFBQTtBQUFBO0FBQUEsRUFHL0MsU0FBUyxPQUEwQjtBQUNqQyxRQUFJLEVBQUMsK0JBQU8sT0FBTSxDQUFDLE1BQU0sS0FBTTtBQUMvQixTQUFLLFFBQVEsSUFBSSxNQUFNLElBQUk7QUFBQSxNQUN6QixNQUFNO0FBQUEsTUFDTixHQUFHO0FBQUEsTUFDSCxPQUFPLE1BQU0sU0FBUztBQUFBLElBQ3hCLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFQSxXQUFXLElBQWtCO0FBQzNCLFNBQUssUUFBUSxPQUFPLEVBQUU7QUFBQSxFQUN4QjtBQUFBLEVBRUEsa0JBQWtCLE9BQXFCO0FBQ3JDLGVBQVcsQ0FBQyxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsS0FBSyxPQUFPLEdBQUc7QUFDdkMsVUFBSSxFQUFFLFVBQVUsTUFBTyxNQUFLLFFBQVEsT0FBTyxFQUFFO0FBQUEsSUFDL0M7QUFBQSxFQUNGO0FBQUEsRUFFQSxJQUFJLElBQXFCO0FBQ3ZCLFdBQU8sS0FBSyxRQUFRLElBQUksRUFBRTtBQUFBLEVBQzVCO0FBQUE7QUFBQSxFQUdBLE9BQXNCO0FBQ3BCLFVBQU0sTUFBTSxDQUFDLEdBQUcsS0FBSyxRQUFRLE9BQU8sQ0FBQztBQUVyQyxRQUFJLEtBQUssQ0FBQyxHQUFHLE1BQUc7QUF6R3BCO0FBeUd3QixzQkFBRSxVQUFGLFlBQVcsb0JBQW1CLE9BQUUsVUFBRixZQUFXO0FBQUEsS0FBZTtBQUM1RSxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHQSxNQUFxQjtBQUNuQixXQUFPLEtBQUssS0FBSztBQUFBLEVBQ25CO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQVlBLFNBQVMsS0FBYyxTQUF1QztBQTVIaEU7QUE2SEksVUFBTSxJQUFJO0FBSVYsVUFBTSxZQUFXLDRCQUFHLGFBQUgsbUJBQWE7QUFDOUIsVUFBTSxhQUFZLGtDQUFHLFlBQUgsbUJBQVksY0FBWixZQUF5QixDQUFDO0FBQzVDLFVBQU0sWUFBWSxJQUFJLElBQUksT0FBTyxLQUFLLFNBQVMsQ0FBQztBQUNoRCxRQUFJLENBQUMsWUFBWSxPQUFPLGFBQWEsU0FBVSxRQUFPO0FBQ3RELFFBQUksUUFBUTtBQUNaLFFBQUksV0FBVztBQUNmLGVBQVcsQ0FBQyxJQUFJLEdBQUcsS0FBSyxPQUFPLFFBQVEsUUFBUSxHQUFHO0FBQ2hELFVBQUksbUNBQVMsSUFBSSxJQUFLO0FBQ3RCLFVBQUksY0FBYyxJQUFJLEVBQUUsRUFBRztBQUMzQixZQUFNLE1BQU07QUFDWixVQUFJLENBQUMsT0FBTyxPQUFPLElBQUksU0FBUyxTQUFVO0FBQzFDLFlBQU0sTUFBTSxHQUFHLFFBQVEsR0FBRztBQUMxQixVQUFJO0FBQ0osVUFBSTtBQUNKLFVBQUksTUFBTSxHQUFHO0FBQ1gsaUJBQVMsR0FBRyxNQUFNLEdBQUcsR0FBRztBQUN4QixlQUFPLEdBQUcsTUFBTSxNQUFNLENBQUM7QUFBQSxNQUN6QixPQUFPO0FBQ0wsY0FBTSxPQUFPLHFCQUFxQixLQUFLLEVBQUU7QUFDekMsWUFBSSxDQUFDLEtBQU07QUFDWCxpQkFBUyxLQUFLLENBQUM7QUFDZixlQUFPLEtBQUssQ0FBQztBQUFBLE1BQ2Y7QUFDQSxVQUFJLENBQUMsVUFBVSxJQUFJLE1BQU0sRUFBRztBQUM1QixVQUFJLFdBQVcsVUFBVztBQUMxQixVQUFJLFdBQVcsUUFBUSxTQUFTLFlBQWE7QUFDN0MsVUFBSSxDQUFDLHNCQUFzQixJQUFJLEVBQUc7QUFDbEMsVUFBSSxLQUFLLFFBQVEsSUFBSSxFQUFFLEVBQUc7QUFDMUIsWUFBTSxRQUFRLFFBQVEsRUFBRTtBQUN4QixXQUFLLFNBQVM7QUFBQSxRQUNaO0FBQUEsUUFDQSxPQUFNLG9DQUFPLFNBQVAsWUFBZSxZQUFZLElBQUksTUFBTSxNQUFNO0FBQUEsUUFDakQsTUFBTSxJQUFJLFFBQVE7QUFBQSxRQUNsQixPQUFPLCtCQUFPO0FBQUE7QUFBQSxRQUVkLE1BQU07QUFBQSxRQUNOLFNBQVM7QUFBQSxRQUNULE9BQU87QUFBQSxRQUNQLFFBQU8sb0NBQU8sVUFBUCxZQUFnQixpQkFBaUI7QUFBQSxNQUMxQyxDQUFDO0FBQ0Q7QUFBQSxJQUNGO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFDRjtBQVlPLElBQU0sYUFBYTs7O0FDOUsxQixzQkFBa0M7QUFtRWxDLElBQU0sU0FBa0M7QUFBQSxFQUN0QyxDQUFDLFNBQVMsSUFBSTtBQUFBLEVBQ2QsQ0FBQyxRQUFRLEtBQUs7QUFBQSxFQUNkLENBQUMsU0FBUyxLQUFLO0FBQUEsRUFDZixDQUFDLE9BQU8sS0FBSztBQUFBLEVBQ2IsQ0FBQyxVQUFVLElBQUk7QUFBQSxFQUNmLENBQUMsVUFBVSxLQUFLO0FBQUEsRUFDaEIsQ0FBQyxhQUFhLEtBQUs7QUFBQSxFQUNuQixDQUFDLGNBQWMsS0FBSztBQUFBLEVBQ3BCLENBQUMsVUFBVSxLQUFLO0FBQUEsRUFDaEIsQ0FBQyxhQUFhLEtBQUs7QUFBQSxFQUNuQixDQUFDLFVBQVUsTUFBTTtBQUNuQjtBQUdBLElBQU0sZ0JBQWdCLG9CQUFJLElBQUksQ0FBQyxTQUFTLFFBQVEsU0FBUyxLQUFLLENBQUM7QUFDL0QsSUFBTSxjQUFjLE1BQ2xCLHlCQUFTLFdBQVcsT0FBTyxPQUFPLENBQUMsQ0FBQyxJQUFJLE1BQU0sY0FBYyxJQUFJLElBQUksQ0FBQyxJQUFJO0FBSTNFLElBQU0sUUFBZ0M7QUFBQSxFQUNwQyxPQUFPO0FBQUEsRUFDUCxNQUFNO0FBQUEsRUFDTixPQUFPO0FBQUEsRUFDUCxLQUFLO0FBQUEsRUFDTCxRQUFRO0FBQUEsRUFDUixRQUFRO0FBQUEsRUFDUixhQUFhO0FBQUEsRUFDYixjQUFjO0FBQUEsRUFDZCxRQUFRO0FBQUEsRUFDUixXQUFXO0FBQUEsRUFDWCxRQUFRO0FBQUEsRUFDUixNQUFNO0FBQUEsRUFDTixPQUFPO0FBQUEsRUFDUCxRQUFRO0FBQUEsRUFDUixLQUFLO0FBQUEsRUFDTCxNQUFNO0FBQUEsRUFDTixPQUFPO0FBQUEsRUFDUCxNQUFNO0FBQUEsRUFDTixNQUFNO0FBQUEsRUFDTixHQUFHO0FBQUEsRUFDSCxNQUFNO0FBQUEsRUFDTixRQUFRO0FBQUEsRUFDUixNQUFNO0FBQUEsRUFDTixNQUFNO0FBQUEsRUFDTixVQUFVO0FBQUEsRUFDVixXQUFXO0FBQUEsRUFDWCxVQUFVO0FBQUEsRUFDVixPQUFPO0FBQUEsRUFDUCxNQUFNO0FBQUEsRUFDTixhQUFhO0FBQUEsRUFDYixPQUFPO0FBQUEsRUFDUCxtQkFBbUI7QUFBQSxFQUNuQixRQUFRO0FBQUEsRUFDUixPQUFPO0FBQUEsRUFDUCxVQUFVO0FBQUEsRUFDVixNQUFNO0FBQUEsRUFDTixRQUFRO0FBQUEsRUFDUixVQUFVO0FBQUEsRUFDVixNQUFNO0FBQUEsRUFDTixPQUFPO0FBQUEsRUFDUCxRQUFRO0FBQUEsRUFDUixRQUFRO0FBQUEsRUFDUixTQUFTO0FBQUEsRUFDVCxNQUFNO0FBQUEsRUFDTixPQUFPO0FBQUEsRUFDUCxVQUFVO0FBQUEsRUFDVixPQUFPO0FBQUEsRUFDUCxVQUFVO0FBQ1o7QUFHQSxJQUFNLGFBQXFDO0FBQUEsRUFDekMsYUFBYTtBQUFBLEVBQ2IsYUFBYTtBQUFBLEVBQ2IsV0FBVztBQUFBLEVBQ1gsaUJBQWlCO0FBQUEsRUFDakIsZ0JBQWdCO0FBQUEsRUFDaEIscUJBQXFCO0FBQUEsRUFDckIsa0JBQWtCO0FBQ3BCO0FBRUEsSUFBTSxXQUFXLENBQUMsS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUssR0FBRztBQUVuRCxJQUFNLFlBQVk7QUFDbEIsSUFBTSxnQkFBZ0I7QUFFdEIsU0FBUyxlQUF1QjtBQUM5QixNQUFJO0FBQ0YsVUFBTSxNQUFNLFdBQVcsYUFBYSxRQUFRLFNBQVMsS0FBSyxFQUFFO0FBQzVELFFBQUksT0FBTyxPQUFPLE9BQU8sSUFBSyxRQUFPO0FBQUEsRUFDdkMsU0FBUTtBQUFBLEVBRVI7QUFDQSxTQUFPO0FBQ1Q7QUFFQSxJQUFNLE9BQU8sQ0FBQyxNQUFzQixPQUFPLENBQUMsRUFBRSxTQUFTLEdBQUcsR0FBRztBQUU3RCxTQUFTLEtBQUssTUFBYyxPQUFPLElBQVk7QUFDN0MsU0FBTywwQkFBMEIsSUFBSSxhQUFhLElBQUksZ0pBRS9DLE1BQU0sSUFBSSxLQUFLLEVBQUU7QUFDMUI7QUFFQSxTQUFTLE1BQU0sT0FBTyxJQUFZO0FBQ2hDLFNBQU8sb0NBQW9DLElBQUksYUFBYSxJQUFJO0FBS2xFO0FBR08sU0FBUyxTQUFTLE1BQWMsT0FBTyxJQUFZO0FBQ3hELFNBQU8sS0FBSyxNQUFNLElBQUk7QUFDeEI7QUFHTyxTQUFTLFVBQVUsT0FBTyxJQUFZO0FBQzNDLFNBQU8sTUFBTSxJQUFJO0FBQ25CO0FBRU8sU0FBUyxhQUFhLE1BQWMsT0FBTyxJQUFZO0FBQzVELFNBQU8sS0FBSyxNQUFNLElBQUksSUFBSSxPQUFPLFFBQVEsSUFBSTtBQUMvQztBQUVPLFNBQVMsZUFBZSxHQUFnQixPQUFPLElBQVk7QUFDaEUsUUFBTSxPQUFPLFdBQVcsRUFBRSxFQUFFLE1BQU0sRUFBRSxRQUFRLE1BQU0sRUFBRSxJQUFJLElBQUksRUFBRSxPQUFPO0FBQ3JFLE1BQUksS0FBTSxRQUFPLEtBQUssTUFBTSxJQUFJO0FBQ2hDLFNBQU8seUJBQXlCLFdBQVcsRUFBRSxRQUFRLEtBQUssQ0FBQztBQUM3RDtBQUVBLFNBQVMsU0FBUyxJQUFvQjtBQUNwQyxRQUFNLElBQUksSUFBSSxLQUFLLEVBQUU7QUFDckIsU0FBTyxHQUFHLEVBQUUsWUFBWSxDQUFDLElBQUksS0FBSyxFQUFFLFNBQVMsSUFBSSxDQUFDLENBQUMsSUFBSSxLQUFLLEVBQUUsUUFBUSxDQUFDLENBQUM7QUFDMUU7QUFFTyxJQUFNLFFBQU4sTUFBWTtBQUFBLEVBNkJqQixZQUFZLEtBQWU7QUE1QjNCLGdCQUEyQjtBQUUzQixTQUFRLFlBQVk7QUFDcEIsU0FBUSxXQUFXO0FBQ25CLFNBQVEsV0FBVztBQUVuQjtBQUFBLFNBQVEsYUFBYTtBQUVyQjtBQUFBLFNBQVEsV0FBVztBQUVuQjtBQUFBLFNBQVEsUUFBUSxhQUFhO0FBRTdCO0FBQUEsU0FBUSxjQUE2QjtBQUVyQztBQUFBLFNBQVEsYUFBYTtBQUVyQjtBQUFBLFNBQVEsUUFBUTtBQUVoQixTQUFRLFdBQStCO0FBQ3ZDLFNBQVEsa0JBQXNDO0FBQzlDLFNBQVEsYUFBYSxDQUFDLE1BQXdCLEtBQUssZUFBZSxDQUFDO0FBQ25FLFNBQVEsV0FBVyxDQUFDLE1BQTJCLEtBQUssYUFBYSxDQUFDO0FBQ2xFLFNBQVEsY0FBYyxDQUFDLE1BQTBCLEtBQUssZ0JBQWdCLENBQUM7QUFDdkUsU0FBUSxZQUFZLE1BQVksS0FBSyxhQUFhO0FBQ2xELFNBQVEsWUFBZ0M7QUFDeEMsU0FBUSxhQUEyRztBQUNuSCxTQUFRLFdBQVcsTUFBWSxLQUFLLG1CQUFtQjtBQW9wQnZELFNBQVEsdUJBQXVCLE1BQVksS0FBSyxjQUFjO0FBanBCNUQsU0FBSyxNQUFNO0FBQ1gsU0FBSyxXQUFXLElBQUksWUFBWTtBQUFBLEVBQ2xDO0FBQUE7QUFBQSxFQUdBLFNBQXNCO0FBNVB4QjtBQTZQSSxTQUFJLFVBQUssU0FBTCxtQkFBVyxZQUFhLFFBQU8sS0FBSztBQUN4QyxVQUFNLE9BQU8sU0FBUyxjQUFjLEtBQUs7QUFDekMsU0FBSyxZQUFZO0FBQ2pCLFNBQUssWUFBWSxLQUFLLFVBQVU7QUFDaEMsU0FBSyxPQUFPO0FBQ1osU0FBSyxLQUFLLElBQUk7QUFDZCxTQUFLLE9BQU87QUFDWixXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHQSxNQUEwQjtBQUN4QixXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUEsRUFFUSxVQUE4QjtBQTVReEM7QUE2UUksWUFBTyxnQkFBSyxTQUFMLG1CQUFXLGNBQTJCLG1CQUF0QyxZQUF3RDtBQUFBLEVBQ2pFO0FBQUE7QUFBQSxFQUdBLFlBQWtCO0FBQ2hCLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQSxFQUVBLFVBQWdCO0FBclJsQjtBQXNSSSxTQUFLLGNBQWM7QUFDbkIsU0FBSyxhQUFhO0FBQ2xCLFdBQU8sb0JBQW9CLFVBQVUsS0FBSyxRQUFRO0FBQ2xELHFCQUFLLEtBQUksWUFBVDtBQUNBLGVBQUssU0FBTCxtQkFBVztBQUNYLFNBQUssT0FBTztBQUFBLEVBQ2Q7QUFBQSxFQUVBLGFBQWEsT0FBcUI7QUE5UnBDO0FBK1JJLFNBQUssWUFBWTtBQUNqQixTQUFLLFdBQVcsS0FBSyxZQUFZO0FBQ2pDLGVBQUssU0FBTCxtQkFBVyxpQkFBOEIsZUFBZSxRQUFRLENBQUMsT0FBTztBQUN0RSxTQUFHLGNBQWM7QUFBQSxJQUNuQjtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR0EsUUFBUSxNQUFjLE9BQXFCO0FBdlM3QztBQXdTSSxTQUFLLGNBQWM7QUFDbkIsU0FBSyxXQUFXO0FBQ2hCLFNBQUssYUFBYSxLQUFLO0FBQ3ZCLFVBQU0sU0FBUSxVQUFLLFNBQUwsbUJBQVcsY0FBMkI7QUFDcEQsUUFBSSxNQUFPLE9BQU0sWUFBWSxLQUFLLE1BQU0sSUFBSSxJQUFJLE9BQU8sVUFBVSxFQUFFO0FBQ25FLFFBQUksS0FBSyxTQUFVLE1BQUssZ0JBQWdCO0FBQUEsRUFDMUM7QUFBQTtBQUFBLEVBR0EsYUFBbUI7QUFDakIsU0FBSyxRQUFRO0FBQ2IsU0FBSyxXQUFXO0FBQ2hCLFFBQUk7QUFDRixtQkFBYSxRQUFRLFdBQVcsT0FBTyxLQUFLLEtBQUssQ0FBQztBQUFBLElBQ3BELFNBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQUFBLEVBRUEsWUFBWSxNQUFvQjtBQTNUbEM7QUE0VEksU0FBSyxXQUFXO0FBQ2hCLFVBQU0sWUFBVyxVQUFLLGFBQUwsbUJBQWUsY0FBMkI7QUFDM0QsUUFBSSxVQUFVO0FBQ1osZUFBUyxRQUFRO0FBQ2pCLGVBQVMsZ0JBQWdCLElBQUk7QUFBQSxJQUMvQjtBQUFBLEVBQ0Y7QUFBQTtBQUFBO0FBQUEsRUFLQSxTQUFlO0FBQ2IsVUFBTSxPQUFPLEtBQUs7QUFDbEIsUUFBSSxDQUFDLEtBQU07QUFDWCxTQUFLLFFBQVE7QUFDYixTQUFLLGNBQWM7QUFDbkIsU0FBSyxlQUFlO0FBQ3BCLFNBQUssV0FBVztBQUFBLEVBQ2xCO0FBQUE7QUFBQSxFQUdBLGdCQUFzQjtBQUNwQixVQUFNLE9BQU8sS0FBSztBQUNsQixVQUFNLE9BQU8sNkJBQU0sY0FBMkI7QUFDOUMsUUFBSSxDQUFDLFFBQVEsQ0FBQyxLQUFNO0FBRXBCLFVBQU0sYUFBYSxLQUFLO0FBQ3hCLFVBQU0sTUFBTSxLQUFLLElBQUksUUFBUTtBQUM3QixVQUFNLElBQUksS0FBSyxXQUFXLEtBQUssRUFBRSxZQUFZO0FBQzdDLFVBQU0sVUFBVSxJQUFJLElBQUksT0FBTyxDQUFDLE1BQU0sRUFBRSxLQUFLLFlBQVksRUFBRSxTQUFTLENBQUMsQ0FBQyxJQUFJO0FBRTFFLFFBQUksQ0FBQyxRQUFRLFFBQVE7QUFDbkIsV0FBSyxnQkFBZ0I7QUFDckIsV0FBSyxZQUFZLEtBQUssVUFBVTtBQUNoQyxXQUFLLFlBQVk7QUFBQSxJQUNuQixPQUFPO0FBRUwsWUFBTSxXQUFXLG9CQUFJLElBQXlCO0FBQzlDLGlCQUFXLE9BQU8sTUFBTSxLQUFLLEtBQUssUUFBUSxHQUFHO0FBQzNDLGNBQU0sS0FBTSxJQUFvQixRQUFRLFdBQVc7QUFDbkQsWUFBSSxHQUFJLFVBQVMsSUFBSSxJQUFJLEdBQWtCO0FBQUEsTUFDN0M7QUFDQSxZQUFNLE9BQU8sb0JBQUksSUFBWTtBQUM3QixZQUFNLE9BQU8sU0FBUyx1QkFBdUI7QUFDN0MsaUJBQVcsS0FBSyxTQUFTO0FBQ3ZCLFlBQUksTUFBTSxTQUFTLElBQUksRUFBRSxFQUFFO0FBQzNCLFlBQUksSUFBSyxNQUFLLFVBQVUsS0FBSyxDQUFDO0FBQUEsYUFDekI7QUFDSCxnQkFBTSxLQUFLLFNBQVMsQ0FBQztBQUNyQixlQUFLLFVBQVUsS0FBSyxDQUFDO0FBQUEsUUFDdkI7QUFDQSxhQUFLLElBQUksRUFBRSxFQUFFO0FBQ2IsYUFBSyxZQUFZLEdBQUc7QUFBQSxNQUN0QjtBQUNBLGlCQUFXLENBQUMsSUFBSSxHQUFHLEtBQUssU0FBVSxLQUFJLENBQUMsS0FBSyxJQUFJLEVBQUUsRUFBRyxLQUFJLE9BQU87QUFDaEUsV0FBSyxnQkFBZ0IsSUFBSTtBQUN6QixXQUFLLFlBQVk7QUFDakIsaUJBQVcsT0FBTyxNQUFNLEtBQUssS0FBSyxRQUFRLEdBQUc7QUFDM0MsY0FBTSxRQUFRO0FBQ2QsY0FBTSxPQUFPLE1BQU0sY0FBMkIseUJBQXlCO0FBQ3ZFLGNBQU0sUUFBUSxRQUFRLEtBQUssQ0FBQyxNQUFNLEVBQUUsT0FBTyxNQUFNLFFBQVEsT0FBTztBQUNoRSxZQUFJLFNBQVMsS0FBTSw4QkFBUSxNQUFNLEtBQUssUUFBUSxVQUFVLE1BQU0sUUFBUSxLQUFLO0FBQUEsTUFDN0U7QUFBQSxJQUNGO0FBRUEsVUFBTSxNQUFNLEtBQUssY0FBMkIsd0JBQXdCO0FBQ3BFLFFBQUksSUFBSyxLQUFJLGNBQWMsS0FBSyxRQUFRLE1BQU07QUFDOUMsU0FBSyxrQkFBa0IsSUFBSTtBQUFBLEVBQzdCO0FBQUE7QUFBQSxFQUdBLGlCQUF1QjtBQW5ZekI7QUFvWUksVUFBTSxPQUFPLEtBQUs7QUFDbEIsVUFBTSxPQUFPLDZCQUFNLGNBQTJCO0FBQzlDLFFBQUksQ0FBQyxRQUFRLENBQUMsS0FBTTtBQUNwQixVQUFNLE9BQTJCLHNCQUFLLEtBQUksYUFBVCw4Q0FBMEIsc0JBQUssS0FBSSxXQUFULDRDQUF1QixDQUFDLEdBQUcsSUFBSSxDQUFDLE9BQU87QUFBQSxNQUNoRyxNQUFNLEVBQUU7QUFBQSxNQUNSLE1BQU0sRUFBRSxNQUFNO0FBQUEsTUFDZCxPQUFPO0FBQUEsTUFDUCxLQUFLLEVBQUUsTUFBTSxRQUFRO0FBQUEsTUFDckIsT0FBTyxFQUFFLE1BQU07QUFBQSxJQUNqQixFQUFFO0FBQ0YsVUFBTSxRQUFRLEtBQUssY0FDZixJQUFJLE9BQU8sQ0FBQyxPQUFPLEdBQUcsT0FBTyxVQUFhLFNBQVMsR0FBRyxFQUFFLE1BQU0sS0FBSyxXQUFXLElBQzlFO0FBRUosVUFBTSxNQUFNLEtBQUssY0FBMkIsZUFBZTtBQUMzRCxRQUFJLEtBQUs7QUFDUCxVQUFJLEtBQUssYUFBYTtBQUNwQixjQUFNLElBQUksb0JBQUksS0FBSyxHQUFHLEtBQUssV0FBVyxXQUFXO0FBQ2pELFlBQUksY0FBYyxHQUFHLEtBQUssRUFBRSxTQUFTLElBQUksQ0FBQyxDQUFDLElBQUksS0FBSyxFQUFFLFFBQVEsQ0FBQyxDQUFDLE1BQU0sTUFBTSxNQUFNO0FBQUEsTUFDcEYsT0FBTztBQUNMLGNBQU0sYUFBYSxJQUFJLE9BQU8sQ0FBQyxNQUFNLENBQUMsRUFBRSxPQUFPLEVBQUUsUUFBUSxJQUFJLEVBQUU7QUFDL0QsWUFBSSxjQUFjLE1BQU0sVUFBVTtBQUFBLE1BQ3BDO0FBQUEsSUFDRjtBQUNBLFVBQU0sUUFBUSxLQUFLLGNBQTJCLGlCQUFpQjtBQUMvRCxRQUFJLE1BQU8sT0FBTSxnQkFBYyxnQkFBSyxLQUFJLGtCQUFULGdDQUE4QjtBQUU3RCxRQUFJLENBQUMsTUFBTSxRQUFRO0FBQ2pCLFdBQUssZ0JBQWdCO0FBQ3JCLFdBQUssWUFBWSxLQUFLLGNBQ2xCLDZDQUNBO0FBQ0osV0FBSyxZQUFZO0FBQUEsSUFDbkIsT0FBTztBQUNMLFlBQU0sT0FBaUIsQ0FBQztBQUN4QixVQUFJLFVBQVU7QUFDZCxpQkFBVyxNQUFNLE9BQU87QUFDdEIsWUFBSSxHQUFHLE9BQU8sR0FBRyxRQUFRLFNBQVM7QUFDaEMsb0JBQVUsR0FBRztBQUViLGNBQUksR0FBRyxRQUFRLE1BQU07QUFDbkIsa0JBQU0sSUFBSSxNQUFNLE9BQU8sQ0FBQyxNQUFNLEVBQUUsUUFBUSxHQUFHLEdBQUcsRUFBRTtBQUNoRCxpQkFBSyxLQUFLLGtDQUFrQyxXQUFXLEdBQUcsR0FBRyxDQUFDLGtDQUFrQyxDQUFDLGlCQUFpQjtBQUFBLFVBQ3BIO0FBQUEsUUFDRjtBQUNBLGFBQUssS0FBSyxLQUFLLGlCQUFpQixFQUFFLENBQUM7QUFBQSxNQUNyQztBQUNBLFdBQUssZ0JBQWdCO0FBQ3JCLFdBQUssWUFBWSxLQUFLLEtBQUssRUFBRTtBQUM3QixXQUFLLFlBQVksS0FBSztBQUFBLElBQ3hCO0FBQ0EsU0FBSyxrQkFBa0IsS0FBSyxjQUEyQixpQkFBaUIsQ0FBQztBQUFBLEVBQzNFO0FBQUE7QUFBQSxFQUdBLGFBQW1CO0FBM2JyQjtBQTRiSSxVQUFNLE9BQU8sS0FBSztBQUNsQixRQUFJLENBQUMsS0FBTTtBQUNYLFVBQU0sT0FBTSxzQkFBSyxLQUFJLGdCQUFULDRDQUE0QixLQUFLLElBQUksUUFBUSxFQUFFLE9BQU8sQ0FBQyxNQUFHO0FBOWIxRSxVQUFBQyxLQUFBQztBQThiNkUsZUFBQUEsT0FBQUQsTUFBQSxLQUFLLEtBQUksUUFBVCxnQkFBQUMsSUFBQSxLQUFBRCxLQUFlLFFBQU87QUFBQSxLQUFJLEVBQUU7QUFDckcsVUFBTSxRQUFNLGdCQUFLLEtBQUksa0JBQVQsaUNBQStCO0FBQzNDLFVBQU0sUUFBUSxNQUFNLFFBQVEsTUFBTSxJQUFJLE9BQU87QUFFN0MsVUFBTSxXQUFXLEtBQUssY0FBMkIsZUFBZTtBQUNoRSxRQUFJLFNBQVUsVUFBUyxjQUFjLE1BQU0sYUFBYSxNQUFNLElBQUksR0FBRyxHQUFHLGNBQWM7QUFDdEYsU0FBSyxXQUFXLEtBQUssY0FBMkIsaUJBQWlCLEdBQUcsS0FBSztBQUV6RSxVQUFNLFdBQVcsS0FBSyxjQUEyQixnQkFBZ0I7QUFDakUsUUFBSSxTQUFVLFVBQVMsY0FBYyxNQUFNLFNBQVMsTUFBTSxJQUFJLEdBQUcsR0FBRyxTQUFTO0FBQzdFLFNBQUssV0FBVyxLQUFLLGNBQTJCLGVBQWUsR0FBRyxLQUFLO0FBQUEsRUFDekU7QUFBQSxFQUVRLFdBQVcsSUFBd0IsT0FBbUM7QUFDNUUsUUFBSSxDQUFDLEdBQUk7QUFDVCxPQUFHLFlBQVksd0JBQXdCLEtBQUs7QUFBQSxFQUM5QztBQUFBLEVBRVEsaUJBQWlCLElBQStCO0FBQ3RELFVBQU0sUUFBUSxHQUFHLFNBQVM7QUFDMUIsV0FBTyx3Q0FBd0MsV0FBVyxLQUFLLENBQUMsZ0NBQzlCLFdBQVcsR0FBRyxJQUFJLENBQUMsaUlBR00sV0FBVyxHQUFHLElBQUksQ0FBQyxXQUFXLFdBQVcsR0FBRyxLQUFLLENBQUMsWUFDeEcsR0FBRyxNQUFNLDRCQUE0QixXQUFXLEdBQUcsR0FBRyxDQUFDLFdBQVcsTUFDbkU7QUFBQSxFQUNOO0FBQUE7QUFBQSxFQUlRLFNBQVMsR0FBNkI7QUFDNUMsVUFBTSxNQUFNLFNBQVMsY0FBYyxLQUFLO0FBQ3hDLFFBQUksWUFBWTtBQUNoQixRQUFJLE9BQU87QUFDWCxRQUFJLFdBQVc7QUFDZixRQUFJLFFBQVEsVUFBVSxFQUFFO0FBQ3hCLFFBQUksWUFDRjtBQUlGLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxVQUFVLEtBQWtCLEdBQXNCO0FBM2U1RDtBQTRlSSxVQUFNLFFBQU0sZ0JBQUssS0FBSSxRQUFULDRCQUFlLFFBQU87QUFDbEMsVUFBTSxVQUFRLGdCQUFLLEtBQUksVUFBVCw0QkFBaUIsT0FBTTtBQUNyQyxVQUFNLFFBQU8sZ0JBQUssS0FBSSxjQUFULDRCQUFxQjtBQUNsQyxVQUFNLFVBQVMsZ0JBQUssS0FBSSxnQkFBVCw0QkFBdUI7QUFDdEMsVUFBTSxRQUFNLGdCQUFLLEtBQUksUUFBVCw0QkFBZSxRQUFPO0FBQ2xDLFVBQU0sUUFBUSxFQUFFLFNBQVM7QUFFekIsUUFBSSxVQUFVLE9BQU8sa0JBQWtCLEdBQUc7QUFDMUMsUUFBSSxRQUFRLEVBQUUsUUFBUSxFQUFFO0FBRXhCLFVBQU0sTUFBTSxJQUFJLGNBQTJCLFdBQVc7QUFDdEQsK0JBQUssVUFBVSxPQUFPLGdCQUFnQjtBQUV0QyxVQUFNLE1BQU0sSUFBSSxjQUEyQixXQUFXO0FBQ3RELFFBQUksS0FBSztBQUNQLFVBQUksTUFBTSxRQUFRO0FBQ2xCLFVBQUksWUFBWSxLQUFLLFVBQVUsQ0FBQztBQUFBLElBQ2xDO0FBQ0EsY0FBSSxjQUEyQixXQUFXLE1BQTFDLG1CQUE2QyxnQkFBZ0IsRUFBRTtBQUUvRCxVQUFNLE1BQU0sSUFBSSxjQUEyQixXQUFXO0FBQ3RELFFBQUksS0FBSztBQUNQLFVBQUksWUFBWSxjQUNYLFNBQVMsU0FBUyxvQkFBb0IsT0FDdEMsU0FBUyxRQUFRLG1CQUFtQjtBQUN6QyxZQUFNLFlBQVksUUFBUSxnQ0FBZ0MsV0FBVyxLQUFLLENBQUMsWUFBWTtBQUN2RixZQUFNLFVBQVUsU0FBUyw4QkFBOEIsV0FBVyxNQUFNLENBQUMsWUFBWTtBQUNyRixVQUFJLFlBQVksWUFBWTtBQUFBLElBQzlCO0FBQUEsRUFDRjtBQUFBLEVBRVEsVUFBVSxHQUF3QjtBQUN4QyxVQUFNLE9BQU8sV0FBVyxFQUFFLEVBQUUsTUFBTSxFQUFFLFFBQVEsTUFBTSxFQUFFLElBQUksSUFBSSxFQUFFLE9BQU87QUFDckUsUUFBSSxLQUFNLFFBQU8sS0FBSyxNQUFNLEVBQUU7QUFDOUIsV0FBTyxzQkFBc0IsV0FBVyxFQUFFLFFBQVEsS0FBSyxDQUFDO0FBQUEsRUFDMUQ7QUFBQSxFQUVRLFlBQW9CO0FBQzFCLFdBQU87QUFBQSxvQ0FDeUIsTUFBTSxFQUFFLENBQUM7QUFBQTtBQUFBO0FBQUEsRUFHM0M7QUFBQTtBQUFBLEVBSVEsWUFBb0I7QUFDMUIsVUFBTSxNQUFNLEtBQUssTUFBTSxLQUFLLFFBQVEsR0FBRztBQUN2QyxXQUFPO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLGlFQU1zRCxLQUFLLFNBQVMsQ0FBQztBQUFBO0FBQUEsb0NBRTVDLEtBQUssU0FBUyxDQUFDO0FBQUE7QUFBQSxzTEFFbUksS0FBSyxNQUFNLEtBQUssUUFBUSxJQUFJLEtBQUssV0FBVyxVQUFVLEVBQUUsQ0FBQztBQUFBLGtIQUM3SCxLQUFLLFFBQVEsRUFBRSxDQUFDO0FBQUEsMEhBQ1IsS0FBSyxRQUFRLEVBQUUsQ0FBQztBQUFBLGdHQUMxQyxLQUFLLEtBQUssRUFBRSxDQUFDO0FBQUE7QUFBQTtBQUFBLHlEQUdwRCxLQUFLLFFBQVEsS0FBSyxRQUFRLENBQUMsQ0FBQztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSx1SEFNa0MsS0FBSyxVQUFVLEVBQUUsQ0FBQztBQUFBO0FBQUEsb0lBRUwsS0FBSyxRQUFRLEVBQUUsQ0FBQztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxpS0FTYSxHQUFHLHdCQUF3QixHQUFHLFdBQVcsTUFBTSxHQUFHO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxxRUFjOUksV0FBVyxLQUFLLFNBQVMsQ0FBQyxPQUFPLEtBQUssWUFBWSxFQUFFLENBQUM7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBS3hIO0FBQUE7QUFBQSxFQUdRLFdBQW1CO0FBQ3pCLFVBQU0sTUFBTSxvQkFBSSxLQUFLO0FBQ3JCLFVBQU0sTUFBZ0IsQ0FBQztBQUN2QixhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSyxHQUFHO0FBQzdCLFlBQU0sSUFBSSxJQUFJLEtBQUssSUFBSSxZQUFZLEdBQUcsSUFBSSxTQUFTLEdBQUcsSUFBSSxRQUFRLElBQUksQ0FBQztBQUN2RSxZQUFNLEtBQUssVUFBVSxFQUFFLE9BQU8sSUFBSSxLQUFLLENBQUM7QUFDeEMsWUFBTSxNQUFNLEdBQUcsRUFBRSxZQUFZLENBQUMsSUFBSSxLQUFLLEVBQUUsU0FBUyxJQUFJLENBQUMsQ0FBQyxJQUFJLEtBQUssRUFBRSxRQUFRLENBQUMsQ0FBQztBQUM3RSxZQUFNLFFBQVEsTUFBTTtBQUNwQixVQUFJO0FBQUEsUUFDRix1Q0FBdUMsUUFBUSxrQkFBa0IsRUFBRSxlQUNuRCxHQUFHLG1CQUFtQixLQUFLLGlCQUFpQixRQUFRLE9BQU8sSUFBSSxFQUFFLEVBQUUsV0FDeEUsRUFBRSxhQUFhLEtBQUssRUFBRSxRQUFRLENBQUMsQ0FBQztBQUFBLE1BQzdDO0FBQUEsSUFDRjtBQUNBLFdBQU8sSUFBSSxLQUFLLEVBQUU7QUFBQSxFQUNwQjtBQUFBLEVBRVEsV0FBbUI7QUFDekIsVUFBTSxNQUFNLG9CQUFJLEtBQUs7QUFDckIsVUFBTSxLQUFLLFVBQVUsSUFBSSxPQUFPLElBQUksS0FBSyxDQUFDO0FBQzFDLFdBQU8sR0FBRyxJQUFJLFlBQVksQ0FBQyxJQUFJLEtBQUssSUFBSSxTQUFTLElBQUksQ0FBQyxDQUFDLElBQUksS0FBSyxJQUFJLFFBQVEsQ0FBQyxDQUFDLDRCQUMvQyxFQUFFO0FBQUEsRUFDbkM7QUFBQSxFQUVRLEtBQUssTUFBeUI7QUFDcEMsVUFBTSxPQUFPLEtBQUssY0FBMkIsZUFBZTtBQUM1RCxpQ0FBTSxpQkFBaUIsVUFBVSxNQUFNO0FBQ3JDLFVBQUksS0FBSyxlQUFlLEVBQUcsTUFBSyxhQUFhLEtBQUs7QUFDbEQsV0FBSyxrQkFBa0IsSUFBSTtBQUFBLElBQzdCO0FBQ0EsVUFBTSxLQUFLLEtBQUssY0FBMkIsZUFBZTtBQUMxRCxVQUFNLFdBQVcsS0FBSyxjQUEyQixpQkFBaUI7QUFDbEUsNkJBQUksaUJBQWlCLFVBQVUsTUFBTTtBQUNuQyxVQUFJLEdBQUcsZUFBZSxFQUFHLE1BQUssV0FBVyxHQUFHO0FBQUEsSUFDOUM7QUFDQSx5Q0FBVSxpQkFBaUIsVUFBVSxNQUFNLEtBQUssa0JBQWtCLFFBQVE7QUFDMUUsV0FBTyxpQkFBaUIsVUFBVSxLQUFLLFFBQVE7QUFFL0MsVUFBTSxRQUFRLEtBQUssY0FBMkIsZUFBZTtBQUM3RCxtQ0FBTyxpQkFBaUIsZUFBZSxDQUFDLE1BQU0sS0FBSyxXQUFXLENBQUM7QUFDL0QsbUNBQU8saUJBQWlCLFlBQVksTUFBTSxLQUFLLFdBQVc7QUFDMUQsbUNBQU8saUJBQWlCLFdBQVcsQ0FBQyxNQUFNLEtBQUssV0FBVyxDQUFDO0FBQzNELFNBQUssV0FBVztBQUVoQixTQUFLLGlCQUE4QixVQUFVLEVBQUUsUUFBUSxDQUFDLE9BQU87QUFDN0QsU0FBRyxpQkFBaUIsU0FBUyxNQUFNLEtBQUssVUFBVSxFQUFFLENBQUM7QUFBQSxJQUN2RCxDQUFDO0FBRUQsU0FBSyxXQUFXLElBQUk7QUFFcEIsU0FBSyxpQkFBaUIsV0FBVyxDQUFDLE1BQU07QUFDdEMsWUFBTSxNQUFPLEVBQUUsT0FBdUIsUUFBcUIsWUFBWTtBQUN2RSxVQUFJLENBQUMsSUFBSztBQUNWLFVBQUksRUFBRSxRQUFRLFdBQVcsRUFBRSxRQUFRLEtBQUs7QUFDdEMsVUFBRSxlQUFlO0FBQ2pCLFlBQUksTUFBTTtBQUFBLE1BQ1o7QUFBQSxJQUNGLENBQUM7QUFDRCxTQUFLLGlCQUFpQixTQUFTLENBQUMsTUFBTTtBQTdvQjFDO0FBOG9CTSxZQUFNLFNBQVMsRUFBRTtBQUNqQixVQUFJLE9BQU8sUUFBUSxrQkFBa0IsR0FBRztBQUN0Qyx5QkFBSyxLQUFJLGNBQVQ7QUFDQTtBQUFBLE1BQ0Y7QUFDQSxVQUFJLE9BQU8sUUFBUSxtQkFBbUIsR0FBRztBQUN2Qyx5QkFBSyxLQUFJLFVBQVQ7QUFDQTtBQUFBLE1BQ0Y7QUFDQSxVQUFJLE9BQU8sUUFBUSxzQkFBc0IsR0FBRztBQUMxQyxjQUFNLFFBQVEsS0FBSyxRQUFRO0FBQzNCLFlBQUksTUFBTyxrQkFBSyxLQUFJLGFBQVQsNEJBQW9CO0FBQy9CO0FBQUEsTUFDRjtBQUNBLFVBQUksT0FBTyxRQUFRLFlBQVksR0FBRztBQUNoQyxjQUFNLFFBQVEsS0FBSyxRQUFRO0FBQzNCLFlBQUksTUFBTyxrQkFBSyxLQUFJLFFBQVQsNEJBQWU7QUFDMUI7QUFBQSxNQUNGO0FBQ0EsWUFBTSxVQUFVLE9BQU8sUUFBcUIsa0JBQWtCO0FBQzlELFVBQUksU0FBUztBQUNYLGFBQUssZUFBZSxPQUFPO0FBQzNCO0FBQUEsTUFDRjtBQUNBLFlBQU0sTUFBTSxPQUFPLFFBQXFCLGlCQUFpQjtBQUN6RCxVQUFJLENBQUMsSUFBSztBQUNWLFlBQU0sS0FBSyxJQUFJLFFBQVEsV0FBVztBQUNsQyxZQUFNLFFBQVEsS0FBSyxJQUFJLFFBQVEsRUFBRSxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sRUFBRTtBQUN4RCxVQUFJLE1BQU8sTUFBSyxJQUFJLElBQUksS0FBSztBQUFBLElBQy9CLENBQUM7QUFBQSxFQUNIO0FBQUE7QUFBQSxFQUlRLFdBQVcsTUFBeUI7QUFDMUMsVUFBTSxTQUFTLEtBQUssY0FBMkIsc0JBQXNCO0FBQ3JFLFVBQU0sUUFBUSxLQUFLLGNBQWdDLHFCQUFxQjtBQUN4RSxRQUFJLENBQUMsVUFBVSxDQUFDLE1BQU87QUFFdkIsVUFBTSxZQUFZLENBQUMsU0FBd0I7QUFDekMsWUFBTSxTQUFTLENBQUM7QUFDaEIsYUFBTyxVQUFVLE9BQU8sY0FBYyxJQUFJO0FBQzFDLFVBQUksS0FBTSxPQUFNLE1BQU07QUFBQSxJQUN4QjtBQUVBLFdBQU8saUJBQWlCLFNBQVMsTUFBTTtBQUNyQyxVQUFJLE1BQU0sUUFBUTtBQUNoQixrQkFBVSxJQUFJO0FBQUEsTUFDaEIsT0FBTztBQUNMLGFBQUssYUFBYTtBQUNsQixjQUFNLFFBQVE7QUFDZCxrQkFBVSxLQUFLO0FBQ2YsYUFBSyxjQUFjO0FBQUEsTUFDckI7QUFBQSxJQUNGLENBQUM7QUFFRCxVQUFNLGlCQUFpQixTQUFTLE1BQU07QUFDcEMsV0FBSyxhQUFhLE1BQU07QUFDeEIsV0FBSyxjQUFjO0FBQUEsSUFDckIsQ0FBQztBQUVELFVBQU0saUJBQWlCLFdBQVcsQ0FBQyxNQUFNO0FBQ3ZDLFVBQUksRUFBRSxRQUFRLFVBQVU7QUFDdEIsVUFBRSxlQUFlO0FBQ2pCLFVBQUUsZ0JBQWdCO0FBQ2xCLGFBQUssYUFBYTtBQUNsQixjQUFNLFFBQVE7QUFDZCxhQUFLLGNBQWM7QUFDbkIsY0FBTSxLQUFLO0FBQUEsTUFDYjtBQUFBLElBQ0YsQ0FBQztBQUFBLEVBQ0g7QUFBQTtBQUFBLEVBSVEsVUFBVSxJQUF1QjtBQXp0QjNDO0FBMHRCSSxVQUFNLE1BQU0sR0FBRyxRQUFRLE9BQU87QUFDOUIsVUFBTSxXQUFXLFNBQVMsS0FBSyxJQUFJLENBQUM7QUFFcEMsU0FBSyxjQUFjLFFBQVEsV0FBVyxPQUFPLEtBQUssZ0JBQWdCLE1BQU0sT0FBTztBQUMvRSxlQUFLLFNBQUwsbUJBQVcsaUJBQThCLFlBQVksUUFBUSxDQUFDLE1BQU07QUFDbEUsWUFBTSxLQUFLLEtBQUssY0FDWixFQUFFLFFBQVEsUUFBUSxLQUFLLGNBQ3ZCLEVBQUUsUUFBUSxRQUFRO0FBQ3RCLFFBQUUsVUFBVSxPQUFPLGdCQUFnQixFQUFFO0FBQ3JDLFFBQUUsYUFBYSxnQkFBZ0IsT0FBTyxFQUFFLENBQUM7QUFBQSxJQUMzQztBQUNBLFNBQUssZUFBZTtBQUFBLEVBQ3RCO0FBQUE7QUFBQSxFQUlRLGFBQW1CO0FBMXVCN0I7QUEydUJJLFVBQU0sUUFBTyxVQUFLLFNBQUwsbUJBQVcsY0FBMkI7QUFDbkQsVUFBTSxTQUFRLFVBQUssU0FBTCxtQkFBVyxjQUEyQjtBQUNwRCxRQUFJLENBQUMsS0FBTTtBQUNYLFNBQUssTUFBTSxZQUFZLGlCQUFpQixJQUFJLEtBQUssUUFBUSxLQUFLLFFBQVEsQ0FBQyxDQUFDLEdBQUc7QUFDM0UsUUFBSSxPQUFPO0FBQ1QsWUFBTSxNQUFNLEtBQUssTUFBTSxLQUFLLFFBQVEsR0FBRztBQUN2QyxZQUFNLGFBQWEsaUJBQWlCLE9BQU8sR0FBRyxDQUFDO0FBQy9DLFlBQU0sYUFBYSxrQkFBa0IsTUFBTSxHQUFHLFdBQVcsTUFBTSxHQUFHLEdBQUc7QUFBQSxJQUN2RTtBQUFBLEVBQ0Y7QUFBQSxFQUVRLFdBQVcsR0FBdUI7QUF0dkI1QztBQXV2QkksUUFBSSxFQUFFLFdBQVcsRUFBRztBQUNwQixVQUFNLFFBQU8sVUFBSyxTQUFMLG1CQUFXLGNBQTJCO0FBQ25ELFVBQU0sUUFBUSxFQUFFO0FBQ2hCLFFBQUksQ0FBQyxLQUFNO0FBQ1gsTUFBRSxlQUFlO0FBRWpCLFVBQU0sU0FBUyxpQkFBaUIsSUFBSTtBQUNwQyxVQUFNLE9BQU8sV0FBVyxPQUFPLFdBQVcsS0FBSztBQUMvQyxVQUFNLE9BQU8sV0FBVyxPQUFPLFlBQVksS0FBSztBQUNoRCxVQUFNLE9BQU8sS0FBSyxzQkFBc0I7QUFDeEMsVUFBTSxVQUFVLEtBQUssY0FBYyxPQUFPO0FBQzFDLFNBQUssWUFBWTtBQUNqQixTQUFLLGFBQWEsRUFBRSxNQUFNLE1BQU0sU0FBUyxNQUFNLEtBQUssTUFBTSxLQUFLLEdBQUcsR0FBRyxFQUFFLFFBQVE7QUFDL0UsVUFBTSxVQUFVLElBQUksb0JBQW9CO0FBQ3hDLFNBQUssVUFBVSxJQUFJLHdCQUF3QjtBQUMzQyxhQUFTLGlCQUFpQixlQUFlLEtBQUssV0FBVztBQUN6RCxhQUFTLGlCQUFpQixhQUFhLEtBQUssU0FBUztBQUNyRCxhQUFTLGlCQUFpQixpQkFBaUIsS0FBSyxTQUFTO0FBQ3pELFNBQUssZ0JBQWdCLENBQUM7QUFBQSxFQUN4QjtBQUFBLEVBRVEsZ0JBQWdCLEdBQXVCO0FBQzdDLFFBQUksQ0FBQyxLQUFLLFdBQVk7QUFDdEIsU0FBSyxXQUFXLElBQUksRUFBRTtBQUN0QixRQUFJLEtBQUssV0FBVyxJQUFLO0FBQ3pCLFNBQUssV0FBVyxNQUFNLHNCQUFzQixNQUFNLEtBQUssZUFBZSxDQUFDO0FBQUEsRUFDekU7QUFBQSxFQUVRLGlCQUF1QjtBQUM3QixVQUFNLFFBQVEsS0FBSztBQUNuQixRQUFJLENBQUMsTUFBTztBQUNaLFVBQU0sTUFBTTtBQUNaLFVBQU0sT0FBTyxLQUFLO0FBQ2xCLFFBQUksQ0FBQyxRQUFRLE1BQU0sV0FBVyxFQUFHO0FBQ2pDLFVBQU0sSUFBSSxNQUFNLElBQUksTUFBTSxPQUFPLE1BQU07QUFDdkMsVUFBTSxNQUFNLE1BQU0sTUFBTTtBQUN4QixVQUFNLE9BQU8sTUFBTSxVQUFVLE1BQU0sTUFBTSxNQUFNO0FBQy9DLFVBQU0sT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksTUFBTSxTQUFTLEtBQUssSUFBSSxLQUFLLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxLQUFLLEdBQUcsQ0FBQztBQUN6RixTQUFLLFFBQVE7QUFDYixTQUFLLFdBQVc7QUFBQSxFQUNsQjtBQUFBLEVBRVEsZUFBcUI7QUFqeUIvQjtBQWt5QkksVUFBTSxPQUFPLEtBQUs7QUFDbEIsVUFBTSxTQUFRLFVBQUssU0FBTCxtQkFBVyxjQUEyQjtBQUNwRCxTQUFJLFVBQUssZUFBTCxtQkFBaUIsSUFBSyxzQkFBcUIsS0FBSyxXQUFXLEdBQUc7QUFDbEUsU0FBSyxhQUFhO0FBQ2xCLFFBQUksS0FBTSxNQUFLLFVBQVUsT0FBTyx3QkFBd0I7QUFDeEQsbUNBQU8sVUFBVSxPQUFPO0FBQ3hCLFNBQUssWUFBWTtBQUNqQixhQUFTLG9CQUFvQixlQUFlLEtBQUssV0FBVztBQUM1RCxhQUFTLG9CQUFvQixhQUFhLEtBQUssU0FBUztBQUN4RCxhQUFTLG9CQUFvQixpQkFBaUIsS0FBSyxTQUFTO0FBQzVELFFBQUk7QUFDRixtQkFBYSxRQUFRLFdBQVcsT0FBTyxLQUFLLEtBQUssQ0FBQztBQUFBLElBQ3BELFNBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQUFBLEVBRVEsV0FBVyxHQUF3QjtBQUN6QyxRQUFJLEVBQUUsUUFBUSxlQUFlLEVBQUUsUUFBUSxhQUFjO0FBQ3JELE1BQUUsZUFBZTtBQUNqQixNQUFFLGdCQUFnQjtBQUNsQixVQUFNLE9BQU8sRUFBRSxRQUFRLGNBQWMsUUFBUTtBQUM3QyxTQUFLLFFBQVEsS0FBSyxJQUFJLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxRQUFRLElBQUksQ0FBQztBQUMzRCxTQUFLLFdBQVc7QUFDaEIsUUFBSTtBQUNGLG1CQUFhLFFBQVEsV0FBVyxPQUFPLEtBQUssS0FBSyxDQUFDO0FBQUEsSUFDcEQsU0FBUUUsSUFBQTtBQUFBLElBRVI7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUlRLGtCQUFrQkMsT0FBZ0M7QUFDeEQsUUFBSSxDQUFDQSxNQUFNO0FBQ1gsSUFBQUEsTUFBSyxVQUFVLE9BQU8sb0JBQW9CQSxNQUFLLGVBQWVBLE1BQUssZUFBZSxDQUFDO0FBQUEsRUFDckY7QUFBQSxFQUVRLHFCQUEyQjtBQXgwQnJDO0FBeTBCSSxTQUFLLG1CQUFrQixnQkFBSyxTQUFMLG1CQUFXLGNBQTJCLHFCQUF0QyxZQUEwRCxJQUFJO0FBQ3JGLFNBQUssbUJBQWtCLGdCQUFLLFNBQUwsbUJBQVcsY0FBMkIsdUJBQXRDLFlBQTRELElBQUk7QUFBQSxFQUN6RjtBQUFBO0FBQUEsRUFJUSxlQUFlLFNBQTRCO0FBQ2pELFFBQUksS0FBSyxZQUFZLEtBQUssb0JBQW9CLFNBQVM7QUFDckQsV0FBSyxjQUFjO0FBQ25CO0FBQUEsSUFDRjtBQUNBLFNBQUssYUFBYSxPQUFPO0FBQUEsRUFDM0I7QUFBQSxFQUVRLGFBQWEsU0FBNEI7QUFDL0MsU0FBSyxjQUFjO0FBQ25CLFVBQU0sU0FBUyxZQUFZO0FBQzNCLFVBQU0sT0FBTyxTQUFTLGNBQWMsS0FBSztBQUN6QyxTQUFLLFlBQVk7QUFDakIsU0FBSyxLQUFLLGNBQWMsS0FBSyxPQUFPLEVBQUUsU0FBUyxFQUFFLEVBQUUsTUFBTSxHQUFHLENBQUMsQ0FBQztBQUM5RCxTQUFLLGFBQWEsUUFBUSxTQUFTO0FBQ25DLFNBQUssYUFBYSxjQUFjLE1BQU07QUFDdEMsU0FBSyxZQUNILG9HQUMwQyxXQUFXLEtBQUssUUFBUSxDQUFDLEtBQUssV0FBVyxLQUFLLFFBQVEsQ0FBQyxpQ0FDckUsT0FBTyxNQUFNLHFGQUN1QyxLQUFLLEtBQUssRUFBRSxDQUFDLCtEQUUzRixPQUFPLElBQUksQ0FBQyxDQUFDLE1BQU0sS0FBSyxNQUFNO0FBQzlCLFlBQU0sS0FBSyxTQUFTLEtBQUs7QUFDekIsYUFBTyx3Q0FBd0MsS0FBSyxRQUFRLEVBQUUsa0NBQ3ZDLEVBQUUscUJBQXFCLElBQUksK0JBQ2pCLEtBQUssTUFBTSxFQUFFLENBQUMsbUNBQ2YsS0FBSyxtQ0FDTCxLQUFLLFNBQVMsRUFBRSxDQUFDO0FBQUEsSUFDbkQsQ0FBQyxFQUFFLEtBQUssRUFBRSxJQUNSO0FBQ0osYUFBUyxLQUFLLFlBQVksSUFBSTtBQUM5QixTQUFLLFdBQVc7QUFDaEIsU0FBSyxrQkFBa0I7QUFDdkIsWUFBUSxhQUFhLGlCQUFpQixNQUFNO0FBRzVDLGFBQVMsaUJBQWlCLFNBQVMsS0FBSyxVQUFVO0FBQ2xELGFBQVMsaUJBQWlCLFdBQVcsS0FBSyxRQUFRO0FBRWxELFVBQU0sSUFBSSxRQUFRLHNCQUFzQjtBQUN4QyxVQUFNLElBQUksS0FBSztBQUNmLFVBQU0sSUFBSSxLQUFLO0FBQ2YsVUFBTSxLQUFLLFNBQVMsZ0JBQWdCO0FBQ3BDLFVBQU0sS0FBSyxTQUFTLGdCQUFnQjtBQUNwQyxVQUFNLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLEVBQUUsSUFBSSxHQUFHLEtBQUssSUFBSSxFQUFFO0FBQ3ZELFFBQUksTUFBTSxFQUFFLE1BQU0sSUFBSTtBQUN0QixRQUFJLE1BQU0sR0FBSSxPQUFNLEtBQUssSUFBSSxFQUFFLFNBQVMsR0FBRyxLQUFLLElBQUksRUFBRTtBQUN0RCxTQUFLLE1BQU0sT0FBTyxHQUFHLElBQUk7QUFDekIsU0FBSyxNQUFNLE1BQU0sR0FBRyxLQUFLLElBQUksSUFBSSxHQUFHLENBQUM7QUFFckMsVUFBTSxTQUFTLEtBQUssY0FBMkIsY0FBYyxLQUFLLEtBQUssY0FBMkIsV0FBVztBQUM3RyxxQ0FBUTtBQUNSLFdBQU8saUJBQWlCLFVBQVUsS0FBSyxzQkFBc0IsRUFBRSxTQUFTLEtBQUssQ0FBQztBQUM5RSxXQUFPLGlCQUFpQixVQUFVLEtBQUssc0JBQXNCLEVBQUUsU0FBUyxLQUFLLENBQUM7QUFBQSxFQUNoRjtBQUFBLEVBSVEsZ0JBQXNCO0FBQzVCLFFBQUksQ0FBQyxLQUFLLFNBQVU7QUFDcEIsU0FBSyxTQUFTLE9BQU87QUFDckIsU0FBSyxXQUFXO0FBQ2hCLGFBQVMsb0JBQW9CLFNBQVMsS0FBSyxVQUFVO0FBQ3JELGFBQVMsb0JBQW9CLFdBQVcsS0FBSyxRQUFRO0FBQ3JELFdBQU8sb0JBQW9CLFVBQVUsS0FBSyxvQkFBb0I7QUFDOUQsV0FBTyxvQkFBb0IsVUFBVSxLQUFLLG9CQUFvQjtBQUM5RCxRQUFJLEtBQUssaUJBQWlCO0FBQ3hCLFVBQUk7QUFDRixhQUFLLGdCQUFnQixhQUFhLGlCQUFpQixPQUFPO0FBQUEsTUFDNUQsU0FBUTtBQUFBLE1BRVI7QUFDQSxXQUFLLGtCQUFrQjtBQUFBLElBQ3pCO0FBQUEsRUFDRjtBQUFBLEVBRVEsa0JBQXdCO0FBQzlCLFFBQUksQ0FBQyxLQUFLLFNBQVU7QUFDcEIsU0FBSyxTQUFTLGlCQUE4QixrQkFBa0IsRUFBRSxRQUFRLENBQUMsT0FBTztBQUM5RSxZQUFNLEtBQUssR0FBRyxRQUFRLGFBQWEsS0FBSztBQUN4QyxTQUFHLFVBQVUsT0FBTyxNQUFNLEVBQUU7QUFDNUIsU0FBRyxhQUFhLGlCQUFpQixPQUFPLEVBQUUsQ0FBQztBQUFBLElBQzdDLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFUSxlQUFlLEdBQXFCO0FBcjZCOUM7QUFzNkJJLFFBQUksQ0FBQyxLQUFLLFNBQVU7QUFDcEIsVUFBTSxTQUFTLEVBQUU7QUFDakIsVUFBTSxPQUFPLEtBQUs7QUFDbEIsVUFBTSxPQUFPLE9BQU8sUUFBcUIsa0JBQWtCO0FBQzNELFFBQUksTUFBTTtBQUNSLFlBQU0sT0FBTyxLQUFLLFFBQVEsWUFBWTtBQUN0QyxXQUFLLGNBQWM7QUFDbkIsVUFBSSxRQUFRLFNBQVMsS0FBSyxTQUFVLGtCQUFLLEtBQUksVUFBVCw0QkFBaUI7QUFDckQ7QUFBQSxJQUNGO0FBQ0EsUUFBSSxPQUFPLFFBQVEsbUJBQW1CLEdBQUc7QUFDdkMsV0FBSyxjQUFjO0FBQ25CO0FBQUEsSUFDRjtBQUNBLFFBQUksS0FBSyxTQUFTLE1BQU0sS0FBSyxPQUFPLFFBQVEsa0JBQWtCLEVBQUc7QUFDakUsU0FBSyxjQUFjO0FBQUEsRUFDckI7QUFBQSxFQUVRLGFBQWEsR0FBd0I7QUF4N0IvQztBQXk3QkksUUFBSSxDQUFDLEtBQUssU0FBVTtBQUNwQixVQUFNLFFBQVEsTUFBTSxLQUFLLEtBQUssU0FBUyxpQkFBOEIsV0FBVyxDQUFDO0FBQ2pGLFFBQUksQ0FBQyxNQUFNLE9BQVE7QUFDbkIsVUFBTSxTQUFTLFNBQVM7QUFDeEIsVUFBTSxLQUFLLFNBQVMsTUFBTSxRQUFRLE1BQU0sSUFBSTtBQUM1QyxRQUFJLEVBQUUsUUFBUSxVQUFVO0FBQ3RCLFFBQUUsZUFBZTtBQUNqQixRQUFFLGdCQUFnQjtBQUNsQixXQUFLLGNBQWM7QUFDbkI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxFQUFFLFFBQVEsZUFBZSxFQUFFLFFBQVEsV0FBVztBQUNoRCxRQUFFLGVBQWU7QUFDakIsUUFBRSxnQkFBZ0I7QUFDbEIsWUFBTSxPQUFPLEVBQUUsUUFBUSxjQUFjLElBQUk7QUFDekMsWUFBTSxPQUFPLEtBQUssSUFBSyxPQUFPLElBQUksSUFBSSxNQUFNLFNBQVMsS0FBTSxLQUFLLE9BQU8sTUFBTSxVQUFVLE1BQU07QUFDN0Ysa0JBQU0sSUFBSSxNQUFWLG1CQUFhO0FBQUEsSUFDZjtBQUFBLEVBQ0Y7QUFDRjtBQUVBLFNBQVMsV0FBVyxHQUFtQjtBQUNyQyxTQUFPLE9BQU8sQ0FBQyxFQUNaLFFBQVEsTUFBTSxPQUFPLEVBQ3JCLFFBQVEsTUFBTSxNQUFNLEVBQ3BCLFFBQVEsTUFBTSxNQUFNLEVBQ3BCLFFBQVEsTUFBTSxRQUFRLEVBQ3RCLFFBQVEsTUFBTSxPQUFPO0FBQzFCO0FBRUEsU0FBUyxXQUFXLEdBQW1CO0FBQ3JDLFNBQU8sV0FBVyxDQUFDO0FBQ3JCOzs7QUN2OEJBLElBQUFDLG1CQUEwQzs7O0FDWDFDLElBQUFDLG1CQUF3QztBQUdqQyxJQUFNLG1CQUFtQjtBQUV6QixJQUFNLGlCQUFpQjtBQUV2QixTQUFTLGFBQWEsUUFBd0I7QUFDbkQsU0FBTyxXQUFXLFNBQVMsaUJBQWlCLEdBQUcsZ0JBQWdCLElBQUksTUFBTTtBQUMzRTtBQUVPLElBQU0sV0FBTixjQUF1QiwwQkFBUztBQUFBLEVBS3JDLFlBQVksTUFBcUIsU0FBc0IsVUFBa0IsU0FBdUI7QUFDOUYsVUFBTSxJQUFJO0FBQ1YsU0FBSyxVQUFVO0FBQ2YsU0FBSyxXQUFXO0FBQ2hCLFNBQUssVUFBVTtBQUFBLEVBQ2pCO0FBQUEsRUFFQSxjQUFzQjtBQUNwQixXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUEsRUFFQSxpQkFBeUI7QUFDdkIsV0FBTyxLQUFLLFFBQVE7QUFBQSxFQUN0QjtBQUFBLEVBRUEsVUFBa0I7QUFDaEIsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUVBLE1BQU0sU0FBd0I7QUExQ2hDO0FBMkNJLFNBQUssVUFBVSxTQUFTLHNCQUFzQjtBQUU5QyxlQUFLLFVBQVUsUUFBUSx5QkFBeUIsTUFBaEQsbUJBQW1ELGFBQWEsYUFBYSxLQUFLO0FBQ2xGLFNBQUssUUFBUSxhQUFhLElBQUk7QUFBQSxFQUNoQztBQUFBLEVBRUEsTUFBTSxVQUF5QjtBQUM3QixTQUFLLFFBQVEsZUFBZSxJQUFJO0FBQUEsRUFDbEM7QUFDRjs7O0FEdEJBLElBQU0saUJBQWlCLG9CQUFJLFFBQWtDO0FBQzdELElBQUksb0JBQW9CO0FBRXhCLFNBQVMsa0JBQXdCO0FBQy9CLE1BQUksa0JBQW1CO0FBQ3ZCLHNCQUFvQjtBQUNwQixRQUFNLFdBQVcsQ0FBQyxXQUFtRDtBQUNuRSxVQUFNLEtBQUs7QUFDWCxRQUFJLENBQUMsTUFBTSxPQUFPLEdBQUcsWUFBWSxXQUFZLFFBQU87QUFDcEQsVUFBTSxTQUFTLEdBQUcsUUFBUSw2Q0FBNkM7QUFDdkUsV0FBTyxVQUFVLGVBQWUsSUFBSSxNQUFNLElBQUksU0FBUztBQUFBLEVBQ3pEO0FBQ0EsUUFBTSxVQUFVLENBQUMsT0FBNkMsZUFBZSxJQUFJLEVBQUU7QUFDbkYsUUFBTSxnQkFBZ0IsQ0FBQyxXQUF3QztBQUM3RCxVQUFNLEtBQUs7QUFDWCxXQUFPLENBQUMsQ0FBQyxNQUFNLE9BQU8sR0FBRyxZQUFZLGNBQ2hDLENBQUMsQ0FBQyxHQUFHLFFBQVEsMENBQTBDO0FBQUEsRUFDOUQ7QUFDQSxRQUFNLGNBQWMsQ0FBQyxNQUEwQjtBQUM3QyxRQUFJLEVBQUUsV0FBVyxFQUFHO0FBQ3BCLFVBQU0sU0FBUyxTQUFTLEVBQUUsTUFBTTtBQUNoQyxRQUFJLENBQUMsVUFBVSxjQUFjLEVBQUUsTUFBTSxFQUFHO0FBQ3hDLFVBQU0sUUFBUSxRQUFRLE1BQU07QUFDNUIsUUFBSSxDQUFDLFNBQVMsTUFBTSxTQUFVO0FBQzlCLE1BQUUsZ0JBQWdCO0FBQ2xCLFVBQU0sVUFBVSxHQUFHLElBQUk7QUFBQSxFQUN6QjtBQUNBLFFBQU0sWUFBWSxDQUFDLE1BQXdCO0FBQ3pDLFFBQUksRUFBRSxXQUFXLEVBQUc7QUFDcEIsVUFBTSxTQUFTLFNBQVMsRUFBRSxNQUFNO0FBQ2hDLFFBQUksQ0FBQyxVQUFVLGNBQWMsRUFBRSxNQUFNLEVBQUc7QUFDeEMsVUFBTSxRQUFRLFFBQVEsTUFBTTtBQUM1QixRQUFJLENBQUMsU0FBUyxNQUFNLFNBQVU7QUFDOUIsTUFBRSxlQUFlO0FBQ2pCLE1BQUUsZ0JBQWdCO0FBQUEsRUFDcEI7QUFDQSxRQUFNLFlBQVksQ0FBQyxNQUF1QjtBQUN4QyxVQUFNLFNBQVMsU0FBUyxFQUFFLE1BQU07QUFDaEMsUUFBSSxDQUFDLE9BQVE7QUFDYixVQUFNLFFBQVEsUUFBUSxNQUFNO0FBQzVCLFFBQUksQ0FBQyxTQUFTLE1BQU0sU0FBVTtBQUM5QixNQUFFLGVBQWU7QUFDakIsTUFBRSxnQkFBZ0I7QUFBQSxFQUNwQjtBQUNBLFNBQU8saUJBQWlCLGVBQWUsYUFBYSxJQUFJO0FBQ3hELFNBQU8saUJBQWlCLGFBQWEsV0FBVyxJQUFJO0FBQ3BELFNBQU8saUJBQWlCLGFBQWEsV0FBVyxJQUFJO0FBQ3REO0FBT08sSUFBTSxZQUFzQztBQUFBLEVBQ2pELE9BQU87QUFBQSxFQUNQLE1BQU07QUFBQSxFQUNOLE9BQU87QUFBQSxFQUNQLEtBQUs7QUFBQSxFQUNMLFFBQVE7QUFBQSxFQUNSLFFBQVE7QUFBQSxFQUNSLGFBQWE7QUFBQSxFQUNiLGNBQWM7QUFBQSxFQUNkLFFBQVE7QUFBQSxFQUNSLFdBQVc7QUFBQSxFQUNYLFFBQVE7QUFDVjtBQUdBLElBQUksU0FBUztBQUdiLElBQU0sY0FBd0M7QUFBQSxFQUM1QyxNQUFNO0FBQUEsRUFDTixRQUFRO0FBQ1Y7QUFpQk8sSUFBTSxjQUFOLE1BQWtCO0FBQUEsRUFxRnZCLFlBQVksUUFBc0IsT0FBYyxRQUFnQjtBQXBGaEUsZ0JBQWlCO0FBSWpCLFNBQVEsV0FBNEM7QUFDcEQsU0FBUSxZQUE2QztBQUNyRCxTQUFRLHNCQUE2QztBQUNyRCxTQUFRLGFBQWlDO0FBQ3pDLFNBQVEsUUFBNEI7QUFDcEMsU0FBUSxRQUE0QjtBQUNwQyxTQUFRLE9BYUc7QUFFWDtBQUFBLFNBQVEsa0JBQWtCLG9CQUFJLFFBQW9DO0FBQ2xFLFNBQVEsYUFBYSxvQkFBSSxJQUFpQjtBQUUxQztBQUFBLG9CQUFXO0FBRVg7QUFBQSxTQUFRLFlBVUc7QUFFWDtBQUFBLFNBQVEsVUFBVTtBQUNsQixTQUFRLGNBQStDO0FBRXZEO0FBQUEsU0FBUSxjQUFrQztBQUMxQyxTQUFRLE9BQXdCO0FBQ2hDLFNBQVEsU0FBNkI7QUFDckMsU0FBUSxhQUFpQztBQUN6QyxTQUFRLGFBQWlDO0FBRXpDO0FBQUEsU0FBUSxZQUFnQztBQUN4QyxTQUFRLGdCQUF1RTtBQUUvRTtBQUFBLFNBQVEsZUFBZ0U7QUFFeEU7QUFBQSxTQUFRLGdCQUFnQjtBQUV4QjtBQUFBLFNBQVEsZ0JBQWdCO0FBRXhCO0FBQUEsU0FBUSxxQkFBcUI7QUFDN0IsU0FBUSxXQUErQjtBQUN2QyxTQUFRLGdCQUFvQztBQUM1QyxTQUFRLGVBQW1DO0FBQzNDLFNBQVEsV0FBK0I7QUFDdkMsU0FBUSxjQUFrQztBQUMxQyxTQUFRLG1CQUF1QztBQUMvQyxTQUFRLFNBQTZCO0FBQ3JDLFNBQVEsaUJBQWlCO0FBQ3pCLFNBQVEsV0FBK0I7QUFDdkMsU0FBUSxjQUFrQztBQUMxQyxTQUFRLGNBQWMsb0JBQUksSUFBYTtBQUN2QyxTQUFRLGdCQUErQixDQUFDO0FBQ3hDLFNBQVEsWUFBMkI7QUFDbkMsU0FBUSxhQUFrRDtBQUMxRCxTQUFRLGdCQUFxQztBQUU3QztBQUFBLFNBQVEsUUFBNEI7QUFDcEMsU0FBUSxVQUEyQjtBQUNuQyxTQUFRLGFBQWlEO0FBRXpEO0FBQUEsU0FBUSxhQUFhO0FBQ3JCLFNBQVEsVUFBOEI7QUE3TXhDO0FBZ05JLFNBQUssU0FBUztBQUNkLFNBQUssUUFBUTtBQUNiLFNBQUssU0FBUztBQUVkLFVBQU0sT0FBTyxPQUFPLFlBQVksTUFBTTtBQUN0QyxRQUFJLE9BQU8sY0FBYztBQUN2QixXQUFJLDZCQUFNLFVBQVMsT0FBTyxTQUFTLEtBQUssTUFBTSxDQUFDLEtBQUssT0FBTyxTQUFTLEtBQUssTUFBTSxDQUFDLEdBQUc7QUFDakYsYUFBSyxXQUFXLEVBQUUsR0FBRyxLQUFLLE1BQU0sR0FBRyxHQUFHLEtBQUssTUFBTSxFQUFFO0FBQUEsTUFDckQ7QUFDQSxXQUFJLDZCQUFNLGNBQWEsT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLEtBQUssT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLEtBQ3ZGLEtBQUssVUFBVSxLQUFLLE9BQU8sS0FBSyxVQUFVLEtBQUssS0FBSztBQUN2RCxhQUFLLFlBQVksRUFBRSxHQUFHLEtBQUssVUFBVSxHQUFHLEdBQUcsS0FBSyxVQUFVLEVBQUU7QUFBQSxNQUM5RDtBQUFBLElBQ0Y7QUFDQSxVQUFNLE1BQU0sUUFBTyw2QkFBTSxTQUFRLEVBQUU7QUFDbkMsU0FBSyxRQUFRLGlCQUFZLEdBQUcsTUFBZixZQUFxQixPQUFPO0FBRXpDLFNBQUssZ0JBQWdCLE1BQU07QUFDekIsV0FBSyxZQUFZO0FBQ2pCLFdBQUssY0FBYztBQUVuQixVQUFJLEtBQUssU0FBUyxTQUFTO0FBQ3pCLGNBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSTtBQUM1QixZQUFJLFFBQVEsS0FBSyxVQUFVLEdBQUc7QUFDNUIsZUFBSyxlQUFlLE1BQU0sS0FBSyxpQkFBaUIsQ0FBQztBQUNqRCxjQUFJLEtBQUssU0FBVSxNQUFLLGNBQWMsTUFBTSxLQUFLLGNBQWMsTUFBTSxLQUFLLFFBQVEsQ0FBQztBQUFBLFFBQ3JGO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFDQSxXQUFPLGlCQUFpQixVQUFVLEtBQUssYUFBYTtBQUFBLEVBQ3REO0FBQUEsRUFFQSxJQUFZLFdBQW1CO0FBQzdCLFdBQU8sS0FBSyxPQUFPLFdBQVcsS0FBSyxNQUFNO0FBQUEsRUFDM0M7QUFBQTtBQUFBLEVBR1EsYUFBbUI7QUFDekIsU0FBSyxPQUFPLGNBQWMsS0FBSyxNQUFNO0FBQUEsRUFDdkM7QUFBQSxFQUVRLGFBQW1CO0FBelA3QjtBQTBQSSxRQUFJLEdBQUMsVUFBSyxlQUFMLG1CQUFpQixhQUFhO0FBQ25DLFFBQUksVUFBVSxHQUFJLFVBQVM7QUFDM0IsU0FBSyxXQUFXLE1BQU0sU0FBUyxPQUFPLEVBQUUsTUFBTTtBQUFBLEVBQ2hEO0FBQUEsRUFFQSxJQUFZLE1BQVc7QUFDckIsV0FBTyxLQUFLLE9BQU87QUFBQSxFQUNyQjtBQUFBO0FBQUE7QUFBQSxFQUtBLE1BQU0sVUFBeUI7QUF0UWpDO0FBdVFJLFVBQU0sT0FBTyxLQUFLLE9BQU8sWUFBWSxLQUFLLE1BQU07QUFDaEQsUUFBSSxLQUFLLE9BQU8sY0FBYztBQUM1QixXQUFJLDZCQUFNLFVBQVMsT0FBTyxTQUFTLEtBQUssTUFBTSxDQUFDLEtBQUssT0FBTyxTQUFTLEtBQUssTUFBTSxDQUFDLEdBQUc7QUFDakYsYUFBSyxXQUFXLEVBQUUsR0FBRyxLQUFLLE1BQU0sR0FBRyxHQUFHLEtBQUssTUFBTSxFQUFFO0FBQUEsTUFDckQ7QUFDQSxXQUFJLDZCQUFNLGNBQWEsT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLEtBQUssT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLEtBQ3ZGLEtBQUssVUFBVSxLQUFLLE9BQU8sS0FBSyxVQUFVLEtBQUssS0FBSztBQUN2RCxhQUFLLFlBQVksRUFBRSxHQUFHLEtBQUssVUFBVSxHQUFHLEdBQUcsS0FBSyxVQUFVLEVBQUU7QUFBQSxNQUM5RDtBQUFBLElBQ0Y7QUFDQSxVQUFNLE1BQU0sUUFBTyw2QkFBTSxTQUFRLEVBQUU7QUFDbkMsVUFBTSxRQUFRLGlCQUFZLEdBQUcsTUFBZixZQUFvQjtBQUNsQyxRQUFJLENBQUMsS0FBTTtBQUVYLFFBQUksMEJBQVMsWUFBWSxDQUFDLENBQUMsU0FBUyxRQUFRLFNBQVMsS0FBSyxFQUFFLFNBQVMsSUFBSSxHQUFHO0FBQzFFLFdBQUssT0FBTztBQUNaO0FBQUEsSUFDRjtBQUNBLFNBQUssT0FBTztBQUNaLFFBQUksU0FBUyxTQUFVLE1BQUssWUFBWTtBQUFBLGFBQy9CLFNBQVMsU0FBVSxNQUFLLFlBQVk7QUFBQSxhQUNwQyxTQUFTLFlBQWEsTUFBSyxVQUFVLE1BQU07QUFBQSxhQUMzQyxTQUFTLGFBQWMsTUFBSyxVQUFVLE9BQU87QUFBQSxhQUM3QyxTQUFTLFNBQVUsTUFBSyxpQkFBaUI7QUFBQSxhQUN6QyxTQUFTLFlBQWEsTUFBSyxvQkFBb0I7QUFBQSxhQUMvQyxTQUFTLFNBQVUsTUFBSyxpQkFBaUI7QUFFbEQsUUFBSSxDQUFDLENBQUMsU0FBUyxRQUFRLFNBQVMsS0FBSyxFQUFFLFNBQVMsSUFBSSxFQUFHLE1BQUssTUFBTSxJQUFnQjtBQUFBLEVBQ3BGO0FBQUE7QUFBQSxFQUdBLE9BQWE7QUFDWCxVQUFNLE9BQU8sS0FBSyxNQUFNLElBQUk7QUFDNUIsUUFBSSxRQUFRLEtBQUssVUFBVSxLQUFLLEtBQUssUUFBUSxJQUFJLE1BQU0sTUFBTTtBQUMzRCxXQUFLLE1BQU07QUFDWDtBQUFBLElBQ0Y7QUFDQSxZQUFRLEtBQUssTUFBTTtBQUFBLE1BQ2pCLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFDSCxhQUFLLEtBQUssU0FBUyxLQUFLLElBQUk7QUFDNUI7QUFBQSxNQUNGLEtBQUs7QUFDSCxhQUFLLEtBQUssUUFBUTtBQUNsQjtBQUFBLE1BQ0YsS0FBSztBQUFBLE1BQ0wsS0FBSztBQUNILGFBQUssU0FBUztBQUNkO0FBQUEsTUFDRixLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQ0gsYUFBSyxRQUFRLEtBQUssSUFBSTtBQUN0QjtBQUFBLE1BQ0YsS0FBSztBQUFBLE1BQ0w7QUFDRSxhQUFLLFVBQVU7QUFBQSxJQUNuQjtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR0EsUUFBYztBQXRVaEI7QUF1VUksVUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJO0FBQzVCLFFBQUksQ0FBQyxLQUFNO0FBQ1gsVUFBTSxRQUFRLEtBQUssUUFBUSxJQUFJO0FBQy9CLFFBQUksVUFBVSxTQUFTO0FBQ3JCLFdBQUssVUFBVTtBQUNmO0FBQUEsSUFDRjtBQUNBLFFBQUksVUFBVSxVQUFVLFVBQVUsV0FBVyxVQUFVLE9BQU87QUFDNUQsWUFBTSxPQUFPLEtBQUssU0FBUyxJQUFJO0FBQy9CLFVBQUksS0FBTSxNQUFLLE9BQU87QUFBQSxVQUNqQixNQUFLLFVBQVU7QUFDcEI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxVQUFVLGVBQWUsVUFBVSxjQUFjO0FBQ25ELGlCQUFLLFdBQUwsbUJBQWEsVUFBVSxPQUFPO0FBQzlCLFdBQUssVUFBVTtBQUNmO0FBQUEsSUFDRjtBQUNBLFFBQUksVUFBVSxVQUFVLFlBQVksVUFBVSxZQUFZLFVBQVUsWUFBWSxVQUFVLGVBQWUsVUFBVSxXQUFXO0FBQzVILFdBQUssUUFBUTtBQUNiO0FBQUEsSUFDRjtBQUNBLFNBQUssVUFBVTtBQUFBLEVBQ2pCO0FBQUEsRUFFQSxZQUFxQjtBQUNuQixVQUFNLE9BQU8sS0FBSyxNQUFNLElBQUk7QUFDNUIsUUFBSSxFQUFDLDZCQUFNLGFBQWEsUUFBTztBQUMvQixRQUFJLEtBQUssY0FBYyxLQUFLLFFBQVEsc0JBQXNCLEdBQUc7QUFDM0QsYUFBTyxLQUFLLFdBQVcsTUFBTSxZQUFZO0FBQUEsSUFDM0M7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFJQSxZQUFrQjtBQUNoQixTQUFLLFdBQVc7QUFDaEIsU0FBSyxRQUFRO0FBQ2IsU0FBSyxnQkFBZ0IsVUFBVSxVQUFVLFFBQVEsVUFBVSxhQUFhLFFBQVE7QUFDaEYsU0FBSyxnQkFBZ0I7QUFDckIsVUFBTSxPQUFPLEtBQUssTUFBTSxPQUFPO0FBQy9CLFVBQU0sUUFBUSxLQUFLLGlCQUFpQjtBQUNwQyxVQUFNLFlBQVksSUFBSTtBQUN0QixRQUFJLENBQUMsS0FBSyxjQUFjLGlCQUFpQixHQUFHO0FBQzFDLFlBQU0sU0FBUyxTQUFTLGNBQWMsR0FBRztBQUN6QyxhQUFPLFlBQVk7QUFDbkIsV0FBSyxZQUFZLE1BQU07QUFBQSxJQUN6QjtBQUNBLFVBQU0sTUFBTSxVQUFVO0FBQ3RCLFNBQUssVUFBVSxJQUFJLHFCQUFxQjtBQUN4QyxTQUFLLFVBQVUsT0FBTywwQkFBMEIsc0JBQXNCLG1CQUFtQjtBQUV6RixTQUFLLGVBQWUsTUFBTSxLQUFLLGlCQUFpQixDQUFDO0FBQ2pELFFBQUksS0FBSyxTQUFVLE1BQUssY0FBYyxNQUFNLEtBQUssY0FBYyxNQUFNLEtBQUssUUFBUSxDQUFDO0FBQUEsU0FDOUU7QUFDSCxXQUFLLFVBQVUsT0FBTywwQkFBMEI7QUFDaEQsV0FBSyxNQUFNLE9BQU87QUFDbEIsV0FBSyxNQUFNLE1BQU07QUFBQSxJQUNuQjtBQUNBLFNBQUssV0FBVztBQUNoQixTQUFLLG1CQUFtQixJQUFJO0FBQzVCLFNBQUssTUFBTSxRQUFRLFNBQVMsVUFBVSxLQUFLO0FBQzNDLFNBQUssT0FBTztBQUNaLFNBQUssUUFBUTtBQUNiLFNBQUssWUFBWSxJQUFJO0FBQ3JCLFNBQUssV0FBVztBQUNoQixTQUFLLE9BQU8sdUJBQXVCO0FBQ25DLFNBQUssTUFBTSxPQUFPO0FBQ2xCLFNBQUssWUFBWTtBQUNqQixTQUFLLE1BQU0sT0FBTztBQUFBLEVBQ3BCO0FBQUEsRUFFUSxZQUFrQjtBQUN4QixRQUFJLEtBQUssV0FBWSxNQUFLLFdBQVcsTUFBTSxVQUFVO0FBQ3JELFNBQUssVUFBVTtBQUFBLEVBQ2pCO0FBQUEsRUFFUSxtQkFBZ0M7QUFyWjFDO0FBc1pJLFNBQUksVUFBSyxlQUFMLG1CQUFpQixZQUFhLFFBQU8sS0FBSztBQUM5QyxVQUFNLFFBQVEsU0FBUyxjQUFjLEtBQUs7QUFDMUMsVUFBTSxZQUFZO0FBQ2xCLGFBQVMsS0FBSyxZQUFZLEtBQUs7QUFDL0IsU0FBSyxhQUFhO0FBQ2xCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxjQUFjLE1BQW1CLEtBQXFDO0FBQzVFLFNBQUssVUFBVSxJQUFJLDBCQUEwQjtBQUM3QyxTQUFLLE1BQU0sT0FBTyxHQUFHLEtBQUssTUFBTSxJQUFJLENBQUMsQ0FBQztBQUN0QyxTQUFLLE1BQU0sTUFBTSxHQUFHLEtBQUssTUFBTSxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQ3ZDO0FBQUE7QUFBQSxFQUdRLGVBQWUsTUFBeUI7QUFDOUMsVUFBTSxRQUFRLEtBQUssY0FBMkIsYUFBYTtBQUMzRCxRQUFJLENBQUMsTUFBTztBQUNaLFVBQU0sTUFBTSxRQUFRO0FBQ3BCLFVBQU0sTUFBTSxTQUFTO0FBQUEsRUFDdkI7QUFBQTtBQUFBO0FBQUEsRUFJUSxtQkFBNkM7QUE5YXZEO0FBK2FJLFVBQU0sU0FBUyxLQUFLLE9BQU87QUFDM0IsVUFBTSxPQUFPLFdBQVcsU0FDbkIsVUFBSyxjQUFMLFlBQWtCLEVBQUUsR0FBRyxLQUFLLEdBQUcsSUFBSSxLQUNuQyxVQUFLLGNBQUwsWUFBa0IsRUFBRSxHQUFHLEtBQUssR0FBRyxJQUFJO0FBRXhDLFVBQU0sT0FBTyxLQUFLLElBQUksS0FBSyxPQUFPLGFBQWEsRUFBRTtBQUNqRCxVQUFNLE9BQU8sS0FBSyxJQUFJLEtBQUssT0FBTyxjQUFjLEVBQUU7QUFDbEQsV0FBTyxFQUFFLEdBQUcsS0FBSyxJQUFJLEtBQUssR0FBRyxJQUFJLEdBQUcsR0FBRyxLQUFLLElBQUksS0FBSyxHQUFHLElBQUksRUFBRTtBQUFBLEVBQ2hFO0FBQUE7QUFBQSxFQUdRLGVBQWUsTUFBbUIsTUFBc0M7QUFDOUUsVUFBTSxRQUFRLEtBQUssY0FBMkIsYUFBYTtBQUMzRCxRQUFJLENBQUMsTUFBTztBQUNaLFVBQU0sTUFBTSxRQUFRLEdBQUcsS0FBSyxNQUFNLEtBQUssQ0FBQyxDQUFDO0FBQ3pDLFVBQU0sTUFBTSxTQUFTLEdBQUcsS0FBSyxNQUFNLEtBQUssQ0FBQyxDQUFDO0FBQUEsRUFDNUM7QUFBQTtBQUFBLEVBR1EsbUJBQW1CLE1BQXlCO0FBbGN0RDtBQW1jSSxlQUFLLHdCQUFMLG1CQUEwQjtBQUMxQixTQUFLLHNCQUFzQjtBQUMzQixRQUFJLE9BQU8sbUJBQW1CLFlBQWE7QUFDM0MsVUFBTSxRQUFRLEtBQUssY0FBMkIsYUFBYTtBQUMzRCxRQUFJLENBQUMsTUFBTztBQUNaLFNBQUssc0JBQXNCLElBQUksZUFBZSxNQUFNO0FBQ2xELFVBQUksS0FBSyxTQUFTLFdBQVcsQ0FBQyxLQUFLLFFBQVEsc0JBQXNCLEVBQUc7QUFDcEUsVUFBSSxPQUFPLGNBQWMsSUFBSztBQUU5QixZQUFNLElBQUksS0FBSyxNQUFNLE1BQU0sV0FBVztBQUN0QyxZQUFNLElBQUksS0FBSyxNQUFNLE1BQU0sWUFBWTtBQUN2QyxVQUFJLElBQUksT0FBTyxJQUFJLElBQUs7QUFDeEIsVUFBSSxLQUFLLGFBQWEsS0FBSyxJQUFJLEtBQUssVUFBVSxJQUFJLENBQUMsSUFBSSxLQUFLLEtBQUssSUFBSSxLQUFLLFVBQVUsSUFBSSxDQUFDLElBQUksRUFBRztBQUNoRyxXQUFLLFlBQVksRUFBRSxHQUFHLEVBQUU7QUFDeEIsV0FBSyxRQUFRO0FBQUEsSUFDZixDQUFDO0FBQ0QsU0FBSyxvQkFBb0IsUUFBUSxLQUFLO0FBQUEsRUFDeEM7QUFBQTtBQUFBLEVBR1EsY0FBYyxNQUFtQixLQUF5RDtBQUNoRyxVQUFNLElBQUksS0FBSyxzQkFBc0I7QUFDckMsVUFBTSxJQUFJLEVBQUUsU0FBUztBQUNyQixVQUFNLElBQUksRUFBRSxVQUFVO0FBQ3RCLFVBQU0sT0FBTyxLQUFLLElBQUksR0FBRyxPQUFPLGFBQWEsSUFBSSxDQUFDO0FBQ2xELFVBQU0sT0FBTyxLQUFLLElBQUksR0FBRyxPQUFPLGNBQWMsSUFBSSxDQUFDO0FBQ25ELFdBQU87QUFBQSxNQUNMLEdBQUcsS0FBSyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksQ0FBQyxHQUFHLElBQUk7QUFBQSxNQUNwQyxHQUFHLEtBQUssSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLENBQUMsR0FBRyxJQUFJO0FBQUEsSUFDdEM7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUlBLE1BQU0sU0FBUyxNQUF1QztBQUNwRCxTQUFLLFFBQVE7QUFDYixTQUFLLGdCQUFnQixVQUFVLFVBQVUsUUFBUSxVQUFVLGFBQWEsUUFBUTtBQUNoRixTQUFLLGdCQUFnQjtBQUNyQixRQUFJLE9BQU8sTUFBTSxLQUFLLElBQUksVUFBVSxlQUFlLEtBQUssVUFBVSxNQUFNO0FBQUEsTUFDdEUsUUFBUTtBQUFBLE1BQ1IsUUFBUTtBQUFBLElBQ1YsQ0FBQztBQUNELFFBQUksS0FBSyxZQUFZLElBQUksR0FBRztBQUMxQixXQUFLLE9BQU87QUFDWixhQUFPLE1BQU0sS0FBSyxJQUFJLFVBQVUsZUFBZSxLQUFLLFVBQVUsTUFBTTtBQUFBLFFBQ2xFLFFBQVE7QUFBQSxRQUNSLFFBQVE7QUFBQSxNQUNWLENBQUM7QUFBQSxJQUNIO0FBQ0EsVUFBTSxLQUFLLFdBQVcsSUFBSTtBQUMxQixRQUFJLEtBQUssZ0JBQWdCLFNBQVUsTUFBSyxhQUFhLEtBQUssSUFBSTtBQUM5RCxTQUFLLE9BQU87QUFDWixTQUFLLE9BQU8sdUJBQXVCO0FBQ25DLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQSxFQUVBLE1BQU0sVUFBeUI7QUFDN0IsU0FBSyxRQUFRO0FBQ2IsU0FBSyxnQkFBZ0IsVUFBVSxVQUFVLFFBQVEsVUFBVSxhQUFhLFFBQVE7QUFFaEYsUUFBSSxXQUFZLEtBQUssSUFBSSxVQUFVLGdCQUFnQixLQUFLLFFBQVEsRUFDN0QsS0FBSyxDQUFDLE1BQU0sS0FBSyxPQUFPLENBQUMsTUFBTSxJQUFJO0FBQ3RDLFFBQUksWUFBWSxLQUFLLFlBQVksUUFBUSxHQUFHO0FBQzFDLGVBQVMsT0FBTztBQUNoQixpQkFBVztBQUFBLElBQ2I7QUFDQSxVQUFNLE9BQXNCLDhCQUFZLEtBQUssSUFBSSxVQUFVLFFBQVEsS0FBSztBQUN4RSxRQUFJLFNBQVUsTUFBSyxJQUFJLFVBQVUsV0FBVyxRQUFRO0FBQUEsUUFDL0MsT0FBTSxLQUFLLGFBQWEsRUFBRSxNQUFNLEtBQUssVUFBVSxRQUFRLEtBQUssQ0FBQztBQUNsRSxVQUFNLEtBQUssV0FBVyxJQUFJO0FBQzFCLFFBQUksS0FBSyxnQkFBZ0IsU0FBVSxNQUFLLGFBQWEsS0FBSyxJQUFJO0FBQzlELFNBQUssZ0JBQWdCLElBQUk7QUFDekIsU0FBSyxPQUFPO0FBQ1osU0FBSyxNQUFNLFFBQVEsT0FBTyxVQUFVLEdBQUc7QUFDdkMsU0FBSyxPQUFPLHVCQUF1QjtBQUNuQyxTQUFLLFFBQVE7QUFBQSxFQUNmO0FBQUE7QUFBQSxFQUdRLFlBQVksTUFBaUQ7QUFsaEJ2RTtBQW1oQkksUUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixVQUFNLE9BQU8sS0FBSztBQUNsQixhQUFPLGtDQUFNLGdCQUFOLG1DQUEwQixLQUFLLFlBQVksRUFBRSxnQkFBZ0I7QUFBQSxFQUN0RTtBQUFBLEVBRUEsTUFBYyxXQUFXLE1BQW9DO0FBQzNELFFBQUksRUFBRSxLQUFLLGdCQUFnQixXQUFXO0FBQ3BDLFlBQU0sS0FBSyxhQUFhLEVBQUUsTUFBTSxLQUFLLFVBQVUsUUFBUSxLQUFLLENBQUM7QUFBQSxJQUMvRDtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR0EsYUFBYSxNQUFzQjtBQS9oQnJDO0FBZ2lCSSxTQUFLLFdBQVc7QUFDaEIsU0FBSyxRQUFRO0FBQ2IsVUFBTSxPQUFPLEtBQUssTUFBTSxPQUFPO0FBQy9CLFFBQUksS0FBSyxrQkFBa0IsS0FBSyxVQUFXLE1BQUssVUFBVSxZQUFZLElBQUk7QUFDMUUsU0FBSyxVQUFVLElBQUksd0JBQXdCO0FBQzNDLFNBQUssVUFBVSxPQUFPLHVCQUF1Qiw0QkFBNEIsc0JBQXNCLG1CQUFtQjtBQUNsSCxTQUFLLE1BQU0sT0FBTztBQUNsQixTQUFLLE1BQU0sTUFBTTtBQUNqQixTQUFLLGVBQWUsSUFBSTtBQUN4QixTQUFLLFVBQVU7QUFDZixTQUFLLFlBQVksSUFBSTtBQUNyQixVQUFNLE9BQVEsS0FBNkM7QUFDM0QsU0FBSyxPQUFPLFFBQVEsVUFBSyxPQUFPLElBQUksTUFBaEIsWUFBcUIsUUFBUztBQUNsRCxVQUFNLFFBQVEsS0FBSyxTQUFTO0FBRTVCLFNBQUssVUFBVSxVQUFVLE9BQU8sNkJBQTZCLEtBQUs7QUFDbEUsU0FBSyxVQUFVLFVBQVUsT0FBTyw4QkFBOEIsQ0FBQyxLQUFLO0FBQ3BFLFFBQUksS0FBTSxNQUFLLGNBQWMsSUFBSTtBQUNqQyxTQUFLLE1BQU0sUUFBUSxLQUFLLE1BQU0sVUFBVSxLQUFLLElBQUksQ0FBQztBQUNsRCxTQUFLLE9BQU8sdUJBQXVCO0FBQ25DLFNBQUssTUFBTSxPQUFPO0FBQ2xCLFNBQUssWUFBWTtBQUNqQixTQUFLLE1BQU0sS0FBSyxJQUFJO0FBQ3BCLFFBQUksUUFBUSxNQUFPLE1BQUssY0FBYyxJQUFJO0FBQzFDLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQTtBQUFBLEVBR0EsZUFBZSxNQUFzQjtBQUNuQyxVQUFNLE9BQU8sS0FBSyxNQUFNLElBQUk7QUFDNUIsUUFBSSxRQUFRLEtBQUssVUFBVSxTQUFTLElBQUksRUFBRyxNQUFLLFVBQVU7QUFBQSxFQUM1RDtBQUFBLEVBRVEsT0FBTyxNQUE4QztBQUMzRCxVQUFNLEtBQU0sS0FBa0Q7QUFDOUQsUUFBSSx5QkFBSSxRQUFRLG1DQUFvQyxRQUFPO0FBQzNELFFBQUkseUJBQUksUUFBUSxvQ0FBcUMsUUFBTztBQUM1RCxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFJQSxjQUFvQjtBQTFrQnRCO0FBMmtCSSxTQUFLLFdBQVc7QUFDaEIsU0FBSyxnQkFBZ0I7QUFDckIsU0FBSyxnQkFBZ0IsVUFBVSxRQUFRLFVBQVUsYUFBYSxRQUFRO0FBQ3RFLFNBQUssVUFBVTtBQUNmLFNBQUssVUFBVTtBQUNmLFNBQUksVUFBSyxhQUFMLG1CQUFlLGFBQWE7QUFDOUIsV0FBSyxnQkFBZ0I7QUFDckI7QUFBQSxJQUNGO0FBQ0EsVUFBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLFNBQUssWUFBWTtBQUNqQixVQUFNLE9BQU8sU0FBUyxjQUFjLFFBQVE7QUFDNUMsU0FBSyxPQUFPO0FBQ1osU0FBSyxZQUFZO0FBQ2pCLFNBQUssUUFBUTtBQUNiLFNBQUssYUFBYSxjQUFjLE9BQU87QUFDdkMsU0FBSyxZQUFZLGFBQWEsUUFBUSxFQUFFO0FBQ3hDLFNBQUssZ0JBQWdCLElBQUk7QUFDekIsVUFBTSxRQUFRLFNBQVMsY0FBYyxLQUFLO0FBQzFDLFVBQU0sWUFBWTtBQUNsQixVQUFNLE1BQU0sU0FBUyxjQUFjLEdBQUc7QUFDdEMsUUFBSSxZQUFZO0FBQ2hCLFVBQU0sT0FBTyxTQUFTLGNBQWMsUUFBUTtBQUM1QyxTQUFLLE9BQU87QUFDWixTQUFLLFlBQVk7QUFDakIsU0FBSyxRQUFRO0FBQ2IsU0FBSyxhQUFhLGNBQWMsSUFBSTtBQUNwQyxTQUFLLFlBQVksc0NBQXNDLFVBQVUsRUFBRSxDQUFDO0FBRXBFLFNBQUssaUJBQWlCLFNBQVMsQ0FBQyxPQUFPO0FBQ3JDLFNBQUcsZ0JBQWdCO0FBQ25CLFVBQUksQ0FBQyxLQUFLLGFBQWEsRUFBRztBQUMxQixXQUFLLFVBQVUsUUFBUTtBQUFBLElBQ3pCLENBQUM7QUFDRCxTQUFLLE9BQU8sTUFBTSxPQUFPLEtBQUssSUFBSTtBQUNsQyxhQUFTLEtBQUssWUFBWSxJQUFJO0FBQzlCLFNBQUssV0FBVztBQUNoQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGVBQWU7QUFDcEIsU0FBSyxPQUFPO0FBQ1osU0FBSyxnQkFBZ0I7QUFDckIsU0FBSyxRQUFRO0FBQUEsRUFDZjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFNUSxrQkFBd0I7QUEzbkJsQztBQTRuQkksVUFBTSxPQUFPLEtBQUs7QUFDbEIsVUFBTSxRQUFRLEtBQUs7QUFDbkIsUUFBSSxDQUFDLFFBQVEsQ0FBQyxTQUFTLENBQUMsS0FBSyxZQUFhO0FBQzFDLFVBQU0sVUFBVSxLQUFLLE9BQU8sV0FBVyxLQUFLLE1BQU07QUFDbEQsVUFBTSxRQUFRLFFBQVE7QUFDdEIsVUFBTSxRQUFRLEtBQUssSUFBSSxPQUFPLEVBQUU7QUFDaEMsVUFBTSxXQUFXLEtBQUssSUFBSSxLQUFLLEtBQUssTUFBTSxPQUFPLGFBQWEsSUFBSSxDQUFDO0FBQ25FLFNBQUssTUFBTSxXQUFXLEdBQUcsUUFBUTtBQUVqQyxVQUFNLFFBQVE7QUFDZCxVQUFNLFVBQVEsVUFBSyxpQkFBTCxtQkFBbUIsZ0JBQWU7QUFDaEQsVUFBTSxRQUFRLEtBQUssSUFBSSxJQUFJLElBQUksUUFBUTtBQUN2QyxVQUFNLFNBQVMsQ0FBQ0MsVUFBeUIsS0FBSyxJQUFJLEdBQUcsS0FBSyxPQUFPLFdBQVcsUUFBUSxNQUFNQSxRQUFPLEVBQUUsQ0FBQztBQUNwRyxRQUFJLE9BQU8sU0FBUyxJQUFJLEtBQUs7QUFDN0IsUUFBSSxNQUFNLE9BQU8sSUFBSTtBQUNyQixXQUFPLE1BQU0sU0FBUyxPQUFPLElBQUk7QUFDL0IsY0FBUTtBQUNSLFlBQU0sT0FBTyxJQUFJO0FBQUEsSUFDbkI7QUFDQSxTQUFLLE1BQU0sWUFBWSxrQkFBa0IsR0FBRyxJQUFJLElBQUk7QUFFcEQsVUFBTSxZQUFZO0FBQ2xCLGVBQVcsS0FBSyxRQUFRLE1BQU0sR0FBRyxLQUFLLEdBQUc7QUFDdkMsWUFBTSxNQUFNLFNBQVMsY0FBYyxRQUFRO0FBQzNDLFVBQUksT0FBTztBQUNYLFVBQUksWUFBWTtBQUNoQixVQUFJLFFBQVEsTUFBTSxFQUFFO0FBQ3BCLFVBQUksYUFBYSxjQUFjLEVBQUUsSUFBSTtBQUNyQyxVQUFJLEVBQUUsTUFBTyxLQUFJLE1BQU0sUUFBUSxFQUFFO0FBQ2pDLFVBQUksWUFBWSxlQUFlLEdBQUcsS0FBSyxJQUFJLElBQUksS0FBSyxNQUFNLE9BQU8sR0FBRyxDQUFDLENBQUM7QUFDdEUsV0FBSyxZQUFZLEdBQUc7QUFDcEIsVUFBSSxpQkFBaUIsU0FBUyxDQUFDLE9BQU87QUFDcEMsV0FBRyxnQkFBZ0I7QUFDbkIsYUFBSyxTQUFTLENBQUM7QUFBQSxNQUNqQixDQUFDO0FBQ0QsWUFBTSxZQUFZLEdBQUc7QUFBQSxJQUN2QjtBQUNBLFFBQUksUUFBUSxPQUFPO0FBQ2pCLFlBQU0sT0FBTyxTQUFTLGNBQWMsUUFBUTtBQUM1QyxXQUFLLE9BQU87QUFDWixXQUFLLFlBQVk7QUFDakIsV0FBSyxRQUFRLE1BQU0sTUFBTSxRQUFRLEtBQUs7QUFDdEMsV0FBSyxhQUFhLGNBQWMsTUFBTSxRQUFRLEtBQUssTUFBTTtBQUN6RCxXQUFLLGNBQWM7QUFDbkIsV0FBSyxpQkFBaUIsU0FBUyxDQUFDLE9BQU87QUFDckMsV0FBRyxnQkFBZ0I7QUFDbkIsWUFBSSxDQUFDLEtBQUssYUFBYSxFQUFHO0FBQzFCLGFBQUssUUFBUSxRQUFRO0FBQUEsTUFDdkIsQ0FBQztBQUNELFlBQU0sWUFBWSxJQUFJO0FBQUEsSUFDeEI7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdBLGdCQUFzQjtBQUNwQixRQUFJLEtBQUssU0FBUyxTQUFVLE1BQUssZ0JBQWdCO0FBQ2pELFFBQUksS0FBSyxTQUFTLFlBQVksS0FBSyxhQUFhO0FBQzlDLFlBQU0sTUFBTSxLQUFLLE9BQU8sU0FBUyxLQUFLLE1BQU07QUFDNUMsV0FBSyxZQUFZLGNBQWMsTUFBTSxJQUFJLEdBQUcsR0FBRyxZQUFZO0FBQUEsSUFDN0Q7QUFDQSxRQUFJLEtBQUssU0FBUyxlQUFlLEtBQUssa0JBQWtCO0FBQ3RELFdBQUssaUJBQWlCLGNBQWMsTUFBTSxLQUFLLE9BQU8sV0FBVyxLQUFLLE1BQU0sRUFBRSxNQUFNO0FBQUEsSUFDdEY7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUlBLGNBQW9CO0FBL3JCdEI7QUFnc0JJLFNBQUssV0FBVztBQUNoQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGdCQUFnQixVQUFVLFFBQVEsVUFBVSxhQUFhLFFBQVE7QUFDdEUsU0FBSyxVQUFVO0FBQ2YsU0FBSyxVQUFVO0FBQ2YsU0FBSSxVQUFLLGFBQUwsbUJBQWUsWUFBYTtBQUNoQyxVQUFNLFNBQVMsU0FBUyxjQUFjLEtBQUs7QUFDM0MsV0FBTyxZQUFZO0FBQ25CLFdBQU8sUUFBUTtBQUNmLFdBQU8sYUFBYSxRQUFRLFFBQVE7QUFDcEMsV0FBTyxhQUFhLGNBQWMsSUFBSTtBQUN0QyxVQUFNLE9BQU8sU0FBUyxjQUFjLE1BQU07QUFDMUMsU0FBSyxZQUFZO0FBQ2pCLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLLEVBQUcsTUFBSyxZQUFZLFNBQVMsY0FBYyxHQUFHLENBQUM7QUFDM0UsVUFBTSxPQUFPLFNBQVMsY0FBYyxNQUFNO0FBQzFDLFNBQUssWUFBWTtBQUNqQixVQUFNLE1BQU0sb0JBQUksS0FBSztBQUNyQixTQUFLLGNBQWMsR0FBRyxPQUFPLElBQUksU0FBUyxDQUFDLEVBQUUsU0FBUyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE9BQU8sSUFBSSxXQUFXLENBQUMsRUFBRSxTQUFTLEdBQUcsR0FBRyxDQUFDO0FBQzFHLFVBQU0sTUFBTSxTQUFTLGNBQWMsTUFBTTtBQUN6QyxRQUFJLFlBQVk7QUFDaEIsVUFBTSxNQUFNLEtBQUssT0FBTyxTQUFTLEtBQUssTUFBTTtBQUM1QyxRQUFJLGNBQWMsTUFBTSxJQUFJLEdBQUcsR0FBRyxZQUFZO0FBQzlDLFdBQU8sT0FBTyxNQUFNLE1BQU0sR0FBRztBQUM3QixTQUFLLGNBQWM7QUFDbkIsV0FBTyxpQkFBaUIsU0FBUyxNQUFNO0FBQ3JDLFVBQUksQ0FBQyxLQUFLLGFBQWEsRUFBRztBQUMxQixXQUFLLFVBQVUsUUFBUTtBQUFBLElBQ3pCLENBQUM7QUFDRCxTQUFLLGdCQUFnQixNQUFNO0FBQzNCLGFBQVMsS0FBSyxZQUFZLE1BQU07QUFDaEMsU0FBSyxXQUFXO0FBQ2hCLFNBQUssT0FBTztBQUNaLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQTtBQUFBLEVBSUEsVUFBVSxNQUE4QjtBQXJ1QjFDO0FBc3VCSSxTQUFLLFdBQVc7QUFDaEIsU0FBSyxnQkFBZ0I7QUFDckIsU0FBSyxnQkFBZ0IsVUFBVSxVQUFVLFVBQVUsYUFBYSxRQUFRO0FBQ3hFLFNBQUssVUFBVTtBQUNmLFNBQUksVUFBSyxXQUFMLG1CQUFhLGFBQWE7QUFDNUIsVUFBSSxLQUFLLFNBQVMsUUFBUSxJQUFJLEdBQUk7QUFDbEMsV0FBSyxnQkFBZ0IsTUFBTTtBQUFBLElBQzdCO0FBQ0EsVUFBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLFNBQUssWUFBWSw4QkFBOEIsSUFBSTtBQUNuRCxVQUFNLE9BQU8sU0FBUyxjQUFjLEtBQUs7QUFDekMsU0FBSyxZQUFZO0FBQ2pCLFNBQUssYUFBYSxRQUFRLFFBQVE7QUFDbEMsU0FBSyxhQUFhLGNBQWMsV0FBVztBQUMzQyxTQUFLLFFBQVE7QUFDYixVQUFNLE9BQU8sU0FBUyxjQUFjLE1BQU07QUFDMUMsU0FBSyxZQUFZO0FBQ2pCLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLLEdBQUc7QUFDN0IsWUFBTSxNQUFNLFNBQVMsY0FBYyxHQUFHO0FBQ3RDLFdBQUssWUFBWSxHQUFHO0FBQUEsSUFDdEI7QUFDQSxVQUFNLE1BQU0sU0FBUyxjQUFjLE1BQU07QUFDekMsUUFBSSxZQUFZO0FBQ2hCLFFBQUksWUFBWSxhQUFhLFNBQVMsU0FBUyxjQUFjLFlBQVksRUFBRTtBQUMzRSxTQUFLLE9BQU8sTUFBTSxHQUFHO0FBQ3JCLFVBQU0sUUFBUSxTQUFTLGNBQWMsS0FBSztBQUMxQyxVQUFNLFlBQVk7QUFDbEIsU0FBSyxPQUFPLE1BQU0sS0FBSztBQUN2QixhQUFTLEtBQUssWUFBWSxJQUFJO0FBQzlCLFNBQUssU0FBUztBQUVkLFVBQU0sT0FBTyxNQUFZO0FBQ3ZCLGFBQU8sYUFBYSxLQUFLLGNBQWM7QUFDdkMsVUFBSSxLQUFLLFVBQVUsU0FBUyxvQkFBb0IsRUFBRztBQUNuRCxXQUFLLFFBQVE7QUFDYixXQUFLLFVBQVUsSUFBSSxvQkFBb0I7QUFDdkMsWUFBTSxPQUFPLEtBQUssTUFBTSxPQUFPO0FBQy9CLFVBQUksS0FBSyxrQkFBa0IsT0FBTztBQUNoQyxhQUFLLFVBQVUsSUFBSSxvQkFBb0I7QUFDdkMsYUFBSyxVQUFVLE9BQU8sdUJBQXVCLDRCQUE0QixtQkFBbUI7QUFDNUYsYUFBSyxNQUFNLE9BQU87QUFDbEIsYUFBSyxNQUFNLE1BQU07QUFDakIsYUFBSyxlQUFlLElBQUk7QUFDeEIsY0FBTSxZQUFZLElBQUk7QUFDdEIsYUFBSyxVQUFVO0FBQ2YsYUFBSyxZQUFZLElBQUk7QUFDckIsYUFBSyxXQUFXO0FBQ2hCLGFBQUssTUFBTSxRQUFRLFNBQVMsU0FBUyxjQUFjLGNBQWMsVUFBVSxTQUFTLFNBQVMsY0FBYyxZQUFZLENBQUM7QUFDeEgsYUFBSyxPQUFPLHVCQUF1QjtBQUNuQyxhQUFLLE1BQU0sT0FBTztBQUFBLE1BQ3BCO0FBQUEsSUFDRjtBQUNBLFVBQU0sZ0JBQWdCLE1BQVk7QUFDaEMsYUFBTyxhQUFhLEtBQUssY0FBYztBQUN2QyxXQUFLLGlCQUFpQixPQUFPLFdBQVcsTUFBTSxLQUFLLFVBQVUsT0FBTyxvQkFBb0IsR0FBRyxHQUFHO0FBQUEsSUFDaEc7QUFDQSxRQUFJLEtBQUssT0FBTyxZQUFhLE1BQUssaUJBQWlCLGNBQWMsSUFBSTtBQUNyRSxTQUFLLGlCQUFpQixTQUFTLE1BQU07QUFDbkMsVUFBSSxDQUFDLEtBQUssYUFBYSxFQUFHO0FBRTFCLFdBQUs7QUFBQSxJQUNQLENBQUM7QUFDRCxTQUFLLGdCQUFnQixJQUFJO0FBQ3pCLFVBQU0saUJBQWlCLGNBQWMsTUFBTSxPQUFPLGFBQWEsS0FBSyxjQUFjLENBQUM7QUFDbkYsVUFBTSxpQkFBaUIsY0FBYyxhQUFhO0FBQ2xELFNBQUssaUJBQWlCLGNBQWMsYUFBYTtBQUNqRCxTQUFLLE9BQU8sUUFBUSxJQUFJO0FBQ3hCLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQSxFQUVRLFdBQWlCO0FBQ3ZCLFVBQU0sT0FBTyxLQUFLO0FBQ2xCLFFBQUksQ0FBQyxLQUFNO0FBQ1gsU0FBSyxRQUFRO0FBQ2IsU0FBSyxVQUFVLElBQUksb0JBQW9CO0FBQ3ZDLFVBQU0sUUFBUSxLQUFLLGNBQWMscUJBQXFCO0FBQ3RELFFBQUksQ0FBQyxNQUFPO0FBQ1osVUFBTSxPQUFPLEtBQUssTUFBTSxPQUFPO0FBQy9CLFFBQUksS0FBSyxrQkFBa0IsT0FBTztBQUNoQyxXQUFLLFVBQVUsSUFBSSxvQkFBb0I7QUFDdkMsV0FBSyxVQUFVLE9BQU8sdUJBQXVCLDRCQUE0QixtQkFBbUI7QUFDNUYsV0FBSyxNQUFNLE9BQU87QUFDbEIsV0FBSyxNQUFNLE1BQU07QUFDakIsV0FBSyxlQUFlLElBQUk7QUFDeEIsWUFBTSxZQUFZLElBQUk7QUFDdEIsV0FBSyxZQUFZLElBQUk7QUFDckIsV0FBSyxNQUFNLFFBQVEsS0FBSyxTQUFTLGVBQWUsZUFBZSxhQUFhLFVBQVUsS0FBSyxTQUFTLGVBQWUsZUFBZSxXQUFXLENBQUM7QUFDOUksV0FBSyxPQUFPLHVCQUF1QjtBQUNuQyxXQUFLLE1BQU0sT0FBTztBQUFBLElBQ3BCO0FBQ0EsU0FBSyxXQUFXO0FBQUEsRUFDbEI7QUFBQTtBQUFBLEVBSUEsbUJBQXlCO0FBQ3ZCLFNBQUssV0FBVztBQUNoQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGdCQUFnQixVQUFVLFVBQVUsUUFBUSxhQUFhLFFBQVE7QUFDdEUsU0FBSyxVQUFVO0FBQ2YsU0FBSyxVQUFVO0FBQ2YsUUFBSSxDQUFDLEtBQUssVUFBVTtBQUNsQixXQUFLLFdBQVcsS0FBSyxPQUFPLGNBQWMsZUFBZSxNQUFNLE1BQU07QUFDbkUsWUFBSSxDQUFDLEtBQUssYUFBYSxFQUFHO0FBQzFCLGFBQUssVUFBVSxRQUFRO0FBQUEsTUFDekIsQ0FBQztBQUNELFdBQUssU0FBUyxVQUFVLElBQUksa0JBQWtCLHFCQUFxQjtBQUNuRSxXQUFLLFNBQVMsWUFBWSxVQUFVLEVBQUU7QUFDdEMsV0FBSyxnQkFBZ0IsS0FBSyxRQUFRO0FBQUEsSUFDcEM7QUFDQSxTQUFLLE9BQU87QUFDWixTQUFLLFFBQVE7QUFBQSxFQUNmO0FBQUEsRUFFQSxzQkFBNEI7QUFDMUIsU0FBSyxXQUFXO0FBQ2hCLFNBQUssZ0JBQWdCO0FBQ3JCLFNBQUssZ0JBQWdCLFVBQVUsVUFBVSxRQUFRLFVBQVUsUUFBUTtBQUNuRSxTQUFLLFVBQVU7QUFDZixTQUFLLFVBQVU7QUFDZixRQUFJLENBQUMsS0FBSyxhQUFhO0FBQ3JCLFlBQU0sS0FBSyxLQUFLLE9BQU8saUJBQWlCO0FBQ3hDLFNBQUcsU0FBUyxxQkFBcUIscUJBQXFCO0FBQ3RELFlBQU0sS0FBSyxHQUFHLFdBQVcsRUFBRSxLQUFLLHVCQUF1QixDQUFDO0FBQ3hELFNBQUcsWUFBWSxVQUFVLEVBQUU7QUFDM0IsWUFBTSxRQUFRLEdBQUcsV0FBVyxFQUFFLE1BQU0sTUFBTSxLQUFLLE9BQU8sV0FBVyxLQUFLLE1BQU0sRUFBRSxNQUFNLElBQUksS0FBSywwQkFBMEIsQ0FBQztBQUN4SCxXQUFLLG1CQUFtQjtBQUN4QixTQUFHLFFBQVE7QUFDWCxTQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDakMsWUFBSSxDQUFDLEtBQUssYUFBYSxFQUFHO0FBQzFCLGFBQUssVUFBVSxXQUFXO0FBQUEsTUFDNUIsQ0FBQztBQUNELFdBQUssY0FBYztBQUNuQixXQUFLLGdCQUFnQixFQUFFO0FBQUEsSUFDekI7QUFDQSxTQUFLLE9BQU87QUFDWixTQUFLLFFBQVE7QUFBQSxFQUNmO0FBQUEsRUFFQSxtQkFBeUI7QUFDdkIsU0FBSyxXQUFXO0FBQ2hCLFNBQUssZ0JBQWdCO0FBQ3JCLFNBQUssZ0JBQWdCLFVBQVUsVUFBVSxRQUFRLFVBQVUsV0FBVztBQUN0RSxTQUFLLFVBQVU7QUFDZixTQUFLLFVBQVU7QUFDZixTQUFLLG9CQUFvQjtBQUN6QixTQUFLLE9BQU87QUFDWixTQUFLLFFBQVE7QUFBQSxFQUNmO0FBQUE7QUFBQSxFQUdBLHNCQUE0QjtBQUMxQixVQUFNLE9BQU8sS0FBSyxTQUFTO0FBQzNCLFVBQU0sT0FBTyw2QkFBTTtBQUduQixRQUFJLEVBQUMsNkJBQU0sY0FBYSxLQUFLLFlBQVksSUFBSSxJQUFJLEVBQUc7QUFDcEQsU0FBSyxZQUFZLElBQUksSUFBSTtBQUN6QixVQUFNLEtBQUssS0FBSyxVQUFVLGVBQWUsTUFBTSxNQUFNO0FBQ25ELFVBQUksQ0FBQyxLQUFLLGFBQWEsRUFBRztBQUMxQixXQUFLLFVBQVUsUUFBUTtBQUFBLElBQ3pCLENBQUM7QUFDRCxRQUFJLElBQUk7QUFDTixTQUFHLFVBQVUsSUFBSSx5QkFBeUIscUJBQXFCO0FBQy9ELFNBQUcsWUFBWSxVQUFVLEVBQUU7QUFFM0IsVUFBSSxHQUFHLGNBQWUsSUFBRyxjQUFjLFlBQVksRUFBRTtBQUNyRCxXQUFLLGNBQWMsS0FBSyxFQUFFO0FBQzFCLFdBQUssZ0JBQWdCLEVBQUU7QUFBQSxJQUN6QjtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR1EsV0FBaUM7QUFuNUIzQztBQW81QkksVUFBTSxTQUFTLEtBQUssSUFBSSxVQUFVO0FBQ2xDLFFBQUksVUFBVSxLQUFLLE9BQU8sTUFBTSxNQUFNLEtBQU0sUUFBTztBQUNuRCxVQUFNLEtBQUssS0FBSyxJQUFJO0FBSXBCLFVBQU0sVUFBUyxRQUFHLHNCQUFILDRCQUF1QixHQUFHO0FBQ3pDLFFBQUksVUFBVSxLQUFLLE9BQU8sTUFBTSxNQUFNLEtBQU0sUUFBTztBQUNuRCxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUE7QUFBQSxFQUtBLFNBQVMsT0FBMEI7QUFDakMsUUFBSSxNQUFNLFFBQVE7QUFDaEIsV0FBSyxxQkFBcUI7QUFDMUIsV0FBSyxLQUFLLE9BQU8sU0FBUyxPQUFPLEtBQUssTUFBTTtBQUM1QztBQUFBLElBQ0Y7QUFDQSxRQUFJLEtBQUs7QUFDVCxRQUFJO0FBQ0YsVUFBSSxNQUFNLEtBQUs7QUFDYixhQUFLLE1BQU0sSUFBSTtBQUNmLGFBQUs7QUFBQSxNQUNQLFdBQVcsTUFBTSxTQUFTO0FBQ3hCLGFBQUssS0FBSyxJQUFJLFNBQVMsbUJBQW1CLE1BQU0sT0FBTyxNQUFNO0FBQUEsTUFDL0Q7QUFBQSxJQUNGLFNBQVMsR0FBRztBQUNWLGNBQVEsTUFBTSxvQkFBb0IsTUFBTSxJQUFJLENBQUM7QUFBQSxJQUMvQztBQUNBLFFBQUksQ0FBQyxHQUFJLEtBQUksd0JBQU8sSUFBSSxNQUFNLElBQUksUUFBUTtBQUMxQyxTQUFLLHFCQUFxQjtBQUFBLEVBQzVCO0FBQUE7QUFBQSxFQUdRLHVCQUE2QjtBQXg3QnZDO0FBeTdCSSxVQUFNLE9BQU8sS0FBSyxNQUFNLElBQUk7QUFDNUIsUUFBSSxDQUFDLEtBQU07QUFDWCxVQUFNLFFBQVEsS0FBSyxRQUFRLElBQUk7QUFDL0IsUUFBSSxVQUFVLFFBQVMsTUFBSyxVQUFVO0FBQUEsYUFDN0IsVUFBVSxZQUFZLFVBQVUsWUFBWSxVQUFVLFlBQVksVUFBVSxlQUFlLFVBQVUsVUFBVTtBQUN0SCxXQUFLLFFBQVE7QUFBQSxJQUNmLFdBQ1MsVUFBVSxlQUFlLFVBQVUsY0FBYztBQUN4RCxpQkFBSyxXQUFMLG1CQUFhLFVBQVUsT0FBTztBQUFBLElBQ2hDO0FBQUEsRUFDRjtBQUFBO0FBQUE7QUFBQSxFQUtRLGdCQUFnQixRQUE4QjtBQUNwRCxlQUFXLFFBQVEsS0FBSyxJQUFJLFVBQVUsZ0JBQWdCLEtBQUssUUFBUSxHQUFzQjtBQUN2RixVQUFJLFNBQVMsT0FBUTtBQUNyQixXQUFLLE9BQU87QUFBQSxJQUNkO0FBQUEsRUFDRjtBQUFBLEVBRVEsWUFBa0I7QUFDeEIsVUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJO0FBQzVCLFFBQUksQ0FBQyxLQUFNO0FBQ1gsVUFBTSxRQUFRLEtBQUssWUFBWTtBQUMvQixVQUFNLFlBQVksSUFBSTtBQUFBLEVBQ3hCO0FBQUEsRUFFUSxjQUEyQjtBQXQ5QnJDO0FBdTlCSSxTQUFJLFVBQUssVUFBTCxtQkFBWSxZQUFhLFFBQU8sS0FBSztBQUN6QyxVQUFNLEtBQUssU0FBUyxjQUFjLEtBQUs7QUFDdkMsT0FBRyxZQUFZO0FBQ2YsT0FBRyxNQUFNLFVBQVU7QUFDbkIsYUFBUyxLQUFLLFlBQVksRUFBRTtBQUM1QixTQUFLLFFBQVE7QUFDYixXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRVEsbUJBQW1CLE9BQXNGO0FBQy9HLGVBQVcsUUFBUSxPQUFPO0FBQ3hCLFVBQUksU0FBUyxZQUFZLEtBQUssVUFBVTtBQUN0QyxhQUFLLFNBQVMsT0FBTztBQUNyQixhQUFLLFdBQVc7QUFBQSxNQUNsQixXQUFXLFNBQVMsWUFBWSxLQUFLLFVBQVU7QUFDN0MsYUFBSyxTQUFTLE9BQU87QUFDckIsYUFBSyxXQUFXO0FBQUEsTUFDbEIsV0FBVyxTQUFTLFVBQVUsS0FBSyxRQUFRO0FBQ3pDLGFBQUssT0FBTyxPQUFPO0FBQ25CLGFBQUssU0FBUztBQUFBLE1BQ2hCLFdBQVcsU0FBUyxVQUFVO0FBQzVCLGFBQUssbUJBQW1CO0FBQ3hCLFlBQUksS0FBSyxVQUFVO0FBQ2pCLGVBQUssU0FBUyxPQUFPO0FBQ3JCLGVBQUssV0FBVztBQUFBLFFBQ2xCO0FBQUEsTUFDRixXQUFXLFNBQVMsZUFBZSxLQUFLLGFBQWE7QUFDbkQsYUFBSyxZQUFZLE9BQU87QUFDeEIsYUFBSyxjQUFjO0FBQ25CLGFBQUssbUJBQW1CO0FBQUEsTUFDMUIsV0FBVyxTQUFTLFVBQVU7QUFDNUIsbUJBQVcsTUFBTSxLQUFLLGNBQWUsSUFBRyxPQUFPO0FBQy9DLGFBQUssZ0JBQWdCLENBQUM7QUFDdEIsYUFBSyxZQUFZLE1BQU07QUFBQSxNQUN6QjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBT1EscUJBQTJCO0FBbGdDckM7QUFtZ0NJLFVBQU0sUUFBUSxVQUFLLElBQUksY0FBVCxtQkFFVjtBQUNKLFFBQUksRUFBQyw2QkFBTSxvQkFBb0I7QUFDL0IsUUFBSTtBQUNGLFdBQUssbUJBQW1CLEdBQUcsS0FBSyxPQUFPLFNBQVMsRUFBRSxLQUFLO0FBQUEsSUFDekQsU0FBUTtBQUFBLElBRVI7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdRLFFBQVEsTUFBb0M7QUEvZ0N0RDtBQWdoQ0ksUUFBSSxLQUFLLFFBQVEsb0JBQW9CLEVBQUcsU0FBTyxVQUFLLFlBQUwsWUFBZ0IsS0FBSztBQUNwRSxRQUFJLEtBQUssUUFBUSxzQkFBc0IsRUFBRyxRQUFPO0FBQ2pELFFBQUksS0FBSyxRQUFRLGVBQWUsR0FBRztBQUNqQyxhQUFRLEtBQUssU0FBUyxlQUFlLGVBQWU7QUFBQSxJQUN0RDtBQUNBLFVBQU0sT0FBTyxLQUFLLFNBQVMsSUFBSTtBQUMvQixRQUFJLEtBQU0sU0FBTyxVQUFLLE9BQU8sSUFBSSxNQUFoQixZQUFxQjtBQUN0QyxXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRVEsU0FBUyxNQUF5QztBQTFoQzVEO0FBMmhDSSxlQUFXLFFBQVEsS0FBSyxJQUFJLFVBQVUsZ0JBQWdCLEtBQUssUUFBUSxHQUFzQjtBQUN2RixZQUFNLE9BQU8sS0FBSztBQUNsQixXQUFJLGtDQUFNLGNBQU4sbUJBQWlCLFNBQVMsTUFBTyxRQUFPO0FBQUEsSUFDOUM7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFJUSxhQUFtQjtBQUN6QixRQUFJLEtBQUssV0FBWTtBQUNyQixTQUFLLGFBQWEsQ0FBQyxNQUEyQjtBQUM1QyxVQUFJLEVBQUUsUUFBUSxTQUFVO0FBQ3hCLFlBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSTtBQUM1QixVQUFJLENBQUMsS0FBTTtBQUVYLFVBQUksU0FBUyxjQUFjLGtCQUFrQixFQUFHO0FBRWhELFVBQUksU0FBUyxjQUFjLGlCQUFpQixFQUFHO0FBQy9DLFdBQUssTUFBTTtBQUFBLElBQ2I7QUFDQSxhQUFTLGlCQUFpQixXQUFXLEtBQUssWUFBWSxJQUFJO0FBQUEsRUFDNUQ7QUFBQSxFQUVRLFlBQWtCO0FBQ3hCLFFBQUksQ0FBQyxLQUFLLFdBQVk7QUFDdEIsYUFBUyxvQkFBb0IsV0FBVyxLQUFLLFlBQVksSUFBSTtBQUM3RCxTQUFLLGFBQWE7QUFBQSxFQUNwQjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFnQlEsY0FBYyxNQUEyQjtBQUMvQyxVQUFNLEtBQU0sS0FBa0Q7QUFDOUQsUUFBSSxDQUFDLEdBQUk7QUFDVCxTQUFLLGdCQUFnQixJQUFJLElBQUksSUFBSTtBQUNqQyxTQUFLLFdBQVcsSUFBSSxFQUFFO0FBQ3RCLG1CQUFlLElBQUksSUFBSSxJQUFJO0FBQzNCLG9CQUFnQjtBQUNoQixRQUFJLEdBQUcsUUFBUSxnQkFBZ0IsSUFBSztBQUNwQyxPQUFHLFFBQVEsY0FBYztBQUN6QixPQUFHLFFBQVEsWUFBWTtBQUN2QixPQUFHLGFBQWEsU0FBUyxTQUFTO0FBRWxDLE9BQUcsYUFBYSxhQUFhLE9BQU87QUFBQSxFQUN0QztBQUFBO0FBQUEsRUFHUSxnQkFBZ0IsSUFBMEM7QUFDaEUsUUFBSSxDQUFDLE1BQU0sR0FBRyxRQUFRLGtCQUFrQixJQUFLO0FBQzdDLE9BQUcsUUFBUSxnQkFBZ0I7QUFDM0IsT0FBRyxVQUFVLElBQUksbUJBQW1CO0FBQ3BDLE9BQUcsaUJBQWlCLGVBQWUsQ0FBQyxNQUFNO0FBQ3hDLFVBQUksRUFBRSxXQUFXLEVBQUc7QUFDcEIsV0FBSyxVQUFVLEdBQUcsT0FBTyxJQUFJO0FBQUEsSUFDL0IsQ0FBQztBQUFBLEVBQ0g7QUFBQTtBQUFBLEVBR1EsZUFBd0I7QUFDOUIsV0FBTyxLQUFLLElBQUksS0FBSyxLQUFLO0FBQUEsRUFDNUI7QUFBQTtBQUFBLEVBR1EsWUFBWSxJQUF1QjtBQUN6QyxlQUFXLFFBQVEsTUFBTSxLQUFLLEdBQUcsaUJBQThCLGtCQUFrQixDQUFDLEdBQUc7QUFDbkYsb0NBQVEsTUFBTSxLQUFLLFFBQVEsWUFBWSxLQUFLO0FBQUEsSUFDOUM7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUlRLFlBQXFCO0FBL21DL0I7QUFnbkNJLFdBQU8sQ0FBQyxHQUFDLFVBQUssVUFBTCxtQkFBWTtBQUFBLEVBQ3ZCO0FBQUEsRUFFUSxRQUFRLE1BQXNCO0FBbm5DeEM7QUFvbkNJLFNBQUssV0FBVztBQUNoQixTQUFLLFFBQVE7QUFDYixTQUFLLFVBQVU7QUFDZixTQUFLLGdCQUFnQjtBQUNyQixRQUFJLFNBQVMsWUFBWSxHQUFDLFVBQUssYUFBTCxtQkFBZSxhQUFhLE1BQUssWUFBWTtBQUFBLGFBQzlELFNBQVMsWUFBWSxHQUFDLFVBQUssYUFBTCxtQkFBZSxhQUFhLE1BQUssWUFBWTtBQUFBLGFBQ25FLFNBQVMsWUFBWSxHQUFDLFVBQUssYUFBTCxtQkFBZSxhQUFhLE1BQUssaUJBQWlCO0FBQUEsYUFDeEUsU0FBUyxlQUFlLEdBQUMsVUFBSyxnQkFBTCxtQkFBa0IsYUFBYSxNQUFLLG9CQUFvQjtBQUFBLGFBQ2pGLFNBQVMsWUFBWSxLQUFLLGNBQWMsV0FBVyxFQUFHLE1BQUssaUJBQWlCO0FBRXJGLFVBQU0sUUFBUSxTQUFTLGNBQWMsS0FBSztBQUMxQyxVQUFNLFlBQVksd0NBQXdDLElBQUk7QUFDOUQsVUFBTSxPQUFPLEtBQUssTUFBTSxPQUFPO0FBQy9CLFVBQU0sWUFBWSxJQUFJO0FBQ3RCLGFBQVMsS0FBSyxZQUFZLEtBQUs7QUFDL0IsU0FBSyxVQUFVLElBQUksbUJBQW1CO0FBQ3RDLFNBQUssVUFBVSxPQUFPLHVCQUF1QiwwQkFBMEIsc0JBQXNCLDBCQUEwQjtBQUN2SCxTQUFLLE1BQU0sT0FBTztBQUNsQixTQUFLLE1BQU0sTUFBTTtBQUNqQixTQUFLLGVBQWUsSUFBSTtBQUN4QixTQUFLLE1BQU0sUUFBUSxNQUFNLFVBQVUsSUFBSSxDQUFDO0FBQ3hDLFNBQUssT0FBTztBQUNaLFNBQUssUUFBUTtBQUNiLFNBQUssVUFBVTtBQUNmLFNBQUssUUFBUTtBQUNiLFNBQUssWUFBWSxJQUFJO0FBQ3JCLFNBQUssV0FBVztBQUNoQixTQUFLLE9BQU8sdUJBQXVCO0FBQ25DLFNBQUssTUFBTSxPQUFPO0FBQ2xCLFNBQUssWUFBWTtBQUNqQixTQUFLLGVBQWU7QUFBQSxFQUN0QjtBQUFBLEVBRVEsVUFBZ0I7QUFycEMxQjtBQXNwQ0ksUUFBSSxLQUFLLFlBQVk7QUFDbkIsZUFBUyxvQkFBb0IsZUFBZSxLQUFLLFlBQVksSUFBSTtBQUNqRSxXQUFLLGFBQWE7QUFBQSxJQUNwQjtBQUVBLFFBQUksS0FBSyxlQUFlO0FBQ3RCLGFBQU8sYUFBYSxLQUFLLGFBQWE7QUFDdEMsV0FBSyxnQkFBZ0I7QUFDckIsaUJBQUssVUFBTCxtQkFBWTtBQUFBLElBQ2Q7QUFDQSxVQUFNLFFBQVEsS0FBSztBQUNuQixRQUFJLENBQUMsTUFBTztBQUNaLFVBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSTtBQUM1QixVQUFNLFVBQVUsQ0FBQyxDQUFDLFFBQVEsS0FBSyxVQUFVLFNBQVMsbUJBQW1CLEtBQ2hFLEtBQUssT0FBTyxvQkFBb0I7QUFDckMsU0FBSyxRQUFRO0FBQ2IsU0FBSyxVQUFVO0FBQ2YsU0FBSyxVQUFVO0FBQ2YsUUFBSSxDQUFDLFNBQVM7QUFDWixZQUFNLE9BQU87QUFDYixXQUFLLFVBQVU7QUFDZjtBQUFBLElBQ0Y7QUFFQSxTQUFLLFVBQVUsSUFBSSw0QkFBNEI7QUFDL0MsU0FBSyxnQkFBZ0IsT0FBTyxXQUFXLE1BQU07QUFDM0MsV0FBSyxnQkFBZ0I7QUFDckIsWUFBTSxPQUFPO0FBQ2IsV0FBSyxVQUFVLE9BQU8scUJBQXFCLDRCQUE0QjtBQUN2RSxXQUFLLFVBQVU7QUFBQSxJQUNqQixHQUFHLEdBQUc7QUFBQSxFQUNSO0FBQUEsRUFFUSxVQUFVLE1BQXNCO0FBQ3RDLFFBQUksS0FBSyxVQUFVLEdBQUc7QUFDcEIsV0FBSyxRQUFRO0FBQ2I7QUFBQSxJQUNGO0FBQ0EsU0FBSyxRQUFRLElBQUk7QUFBQSxFQUNuQjtBQUFBLEVBRVEsaUJBQXVCO0FBQzdCLFFBQUksS0FBSyxXQUFZO0FBQ3JCLFNBQUssYUFBYSxDQUFDLE1BQTBCO0FBanNDakQ7QUFrc0NNLFVBQUksR0FBQyxVQUFLLFVBQUwsbUJBQVksYUFBYTtBQUM5QixZQUFNLFNBQVMsRUFBRTtBQUNqQixVQUFJLENBQUMsT0FBUTtBQUNiLFVBQUksS0FBSyxNQUFNLFNBQVMsTUFBTSxFQUFHO0FBQ2pDLFVBQUksT0FBTyxRQUFRLGFBQWEsRUFBRztBQUNuQyxVQUFJLE9BQU8sUUFBUSxzQkFBc0IsRUFBRztBQUM1QyxXQUFLLFFBQVE7QUFBQSxJQUNmO0FBQ0EsYUFBUyxpQkFBaUIsZUFBZSxLQUFLLFlBQVksSUFBSTtBQUFBLEVBQ2hFO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFLUSxNQUFNLE1BQXNCO0FBQ2xDLFVBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSTtBQUM1QixRQUFJLE1BQU07QUFDUixpQkFBVyxPQUFPLE1BQU0sS0FBSyxLQUFLLFNBQVMsR0FBRztBQUM1QyxZQUFJLElBQUksV0FBVyxzQkFBc0IsRUFBRyxNQUFLLFVBQVUsT0FBTyxHQUFHO0FBQUEsTUFDdkU7QUFBQSxJQUNGO0FBQ0EsU0FBSyxXQUFXLElBQUk7QUFDcEIsU0FBSyxVQUFVLElBQUk7QUFDbkIsUUFBSSxTQUFTLFlBQVksU0FBUyxZQUFZLFNBQVMsZUFBZSxTQUFTLGdCQUMxRSxTQUFTLFlBQVksU0FBUyxlQUFlLFNBQVMsVUFBVTtBQUNuRSxXQUFLLGFBQWEsSUFBSTtBQUN0QjtBQUFBLElBQ0Y7QUFDQSxRQUFJLFNBQVMsV0FBVyxDQUFDLEtBQU07QUFDL0IsU0FBSyxLQUFLO0FBQ1YsU0FBSyxVQUFVLElBQUksdUJBQXVCLElBQUksRUFBRTtBQUFBLEVBQ2xEO0FBQUE7QUFBQSxFQUdRLFVBQVUsTUFBc0I7QUFwdUMxQztBQXF1Q0ksZUFBSyxhQUFMLG1CQUFlLFVBQVUsT0FBTyxnQkFBZ0IsU0FBUztBQUN6RCxlQUFLLGdCQUFMLG1CQUFrQixVQUFVLE9BQU8sZ0JBQWdCLFNBQVM7QUFDNUQsVUFBTSxPQUFPLEtBQUssY0FBYyxLQUFLLGNBQWMsU0FBUyxDQUFDO0FBQzdELGlDQUFNLFVBQVUsT0FBTyxnQkFBZ0IsU0FBUztBQUFBLEVBQ2xEO0FBQUE7QUFBQSxFQUdRLFdBQVcsTUFBc0I7QUE1dUMzQztBQTZ1Q0ksUUFBSSxTQUFTLE1BQU87QUFDcEIsVUFBTSxPQUFPLEtBQUssU0FBUztBQUMzQixVQUFNLE9BQU8sNkJBQU07QUFDbkIsUUFBSSxDQUFDLFVBQVEsVUFBSyxnQkFBTCxtQ0FBeUIsY0FBYyxDQUFDLEtBQUssVUFBVztBQUNyRSxVQUFNLEtBQUssS0FBSztBQUNoQixVQUFNLE1BQU0sU0FBUyxTQUFTLDBCQUMxQixTQUFTLFVBQVUsMEJBQ2pCO0FBQ04sT0FBRyxVQUFVLE9BQU8scUJBQXFCLHlCQUF5Qix1QkFBdUI7QUFDekYsU0FBSyxHQUFHO0FBQ1IsT0FBRyxVQUFVLElBQUksR0FBRztBQUNwQixVQUFNLE9BQU8sTUFBWTtBQUFFLFNBQUcsVUFBVSxPQUFPLEdBQUc7QUFBQSxJQUFHO0FBQ3JELE9BQUcsaUJBQWlCLGdCQUFnQixNQUFNLEVBQUUsTUFBTSxLQUFLLENBQUM7QUFBQSxFQUMxRDtBQUFBO0FBQUEsRUFHUSxhQUFhLE1BQXNCO0FBN3ZDN0M7QUE4dkNJLFFBQUksS0FBeUI7QUFDN0IsUUFBSSxTQUFTLFNBQVUsTUFBSyxLQUFLO0FBQUEsYUFDeEIsU0FBUyxTQUFVLE1BQUssS0FBSztBQUFBLGFBQzdCLFNBQVMsZUFBZSxTQUFTLGNBQWM7QUFDdEQsWUFBSyxnQkFBSyxXQUFMLG1CQUFhLGNBQTJCLDBCQUF4QyxZQUFpRTtBQUFBLElBQ3hFLFdBQVcsU0FBUyxTQUFVLE1BQUssS0FBSztBQUFBLGFBQy9CLFNBQVMsWUFBYSxNQUFLLEtBQUs7QUFBQSxhQUNoQyxTQUFTLFNBQVUsT0FBSyxVQUFLLGNBQWMsS0FBSyxjQUFjLFNBQVMsQ0FBQyxNQUFoRCxZQUFxRDtBQUN0RixRQUFJLENBQUMsR0FBSTtBQUNULFVBQU0sTUFBTSwwQkFBMEIsSUFBSTtBQUMxQyxPQUFHLFVBQVUsT0FBTyxHQUFHO0FBQ3ZCLFNBQUssR0FBRztBQUNSLE9BQUcsVUFBVSxJQUFJLEdBQUc7QUFDcEIsVUFBTSxPQUFPLE1BQVk7QUFBRSwrQkFBSSxVQUFVLE9BQU87QUFBQSxJQUFNO0FBQ3RELE9BQUcsaUJBQWlCLGdCQUFnQixNQUFNLEVBQUUsTUFBTSxLQUFLLENBQUM7QUFBQSxFQUMxRDtBQUFBO0FBQUEsRUFHUSxjQUFjLE1BQTJCO0FBRS9DLFVBQU0sTUFBTSxNQUFNO0FBQ2hCLFlBQU0sS0FBTSxLQUFrRDtBQUM5RCxVQUFJLENBQUMsTUFBTSxDQUFDLEdBQUcsWUFBYTtBQUM1QixTQUFHLFVBQVUsT0FBTyxrQkFBa0I7QUFDdEMsV0FBSyxHQUFHO0FBQ1IsU0FBRyxVQUFVLElBQUksa0JBQWtCO0FBQ25DLGFBQU8sV0FBVyxNQUFNLEdBQUcsVUFBVSxPQUFPLGtCQUFrQixHQUFHLEdBQUc7QUFBQSxJQUN0RTtBQUNBLDBCQUFzQixNQUFNLHNCQUFzQixHQUFHLENBQUM7QUFDdEQsV0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQzVCO0FBQUEsRUFFUSxZQUFZLE1BQXlCO0FBQzNDLFFBQUksS0FBSyxRQUFRLGlCQUFpQixLQUFLO0FBQ3JDLFdBQUssUUFBUSxlQUFlO0FBQzVCLFdBQUssaUJBQWlCLFNBQVMsQ0FBQyxNQUFNO0FBQ3BDLFlBQUssRUFBRSxPQUFtQixRQUFRLG1CQUFtQixFQUFHLE1BQUssTUFBTTtBQUFBLE1BQ3JFLENBQUM7QUFBQSxJQUNIO0FBQ0EsUUFBSSxLQUFLLFFBQVEsaUJBQWlCLEtBQUs7QUFDckMsV0FBSyxRQUFRLGVBQWU7QUFDNUIsV0FBSyxpQkFBaUIsZUFBZSxNQUFNO0FBQ3pDLGFBQUssV0FBVztBQUNoQixhQUFLLFdBQVc7QUFBQSxNQUNsQixHQUFHLElBQUk7QUFBQSxJQUNUO0FBQ0EsVUFBTSxPQUFPLEtBQUssY0FBMkIsWUFBWTtBQUN6RCxRQUFJLENBQUMsUUFBUSxLQUFLLFFBQVEsWUFBWSxJQUFLO0FBQzNDLFNBQUssUUFBUSxVQUFVO0FBQ3ZCLFNBQUssaUJBQWlCLGVBQWUsQ0FBQyxNQUFNLEtBQUssVUFBVSxDQUFDLENBQUM7QUFBQSxFQUMvRDtBQUFBO0FBQUEsRUFJQSxJQUFZLFdBQXFCO0FBQy9CLFdBQU8sS0FBSyxPQUFPLFlBQVksS0FBSyxNQUFNO0FBQUEsRUFDNUM7QUFBQTtBQUFBLEVBR1EsY0FBb0I7QUF6ekM5QjtBQTB6Q0ksUUFBSSwwQkFBUyxZQUFZLEtBQUssU0FBVTtBQUN4QyxRQUFJLEtBQUssU0FBUyxhQUFjO0FBQ2hDLFVBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSTtBQUM1QixRQUFJLENBQUMsS0FBTTtBQUNYLFVBQU0sVUFBUyxVQUFLLFNBQVMsY0FBZCxZQUEyQixLQUFLO0FBQy9DLFFBQUksUUFBUSxFQUFHO0FBQ2YsU0FBSyxPQUFPLFVBQVUsS0FBSyxRQUFRLEVBQUUsV0FBVyxNQUFNLENBQXNCO0FBQzVFLFNBQUssY0FBYyxJQUFJO0FBQ3ZCLFNBQUssVUFBVSxJQUFJLHFCQUFxQix1QkFBdUI7QUFDL0QsUUFBSSxLQUFLLGNBQWUsUUFBTyxhQUFhLEtBQUssYUFBYTtBQUM5RCxTQUFLLGdCQUFnQixPQUFPLFdBQVcsTUFBTTtBQUMzQyxXQUFLLGdCQUFnQjtBQUNyQixXQUFLLFVBQVUsT0FBTyx1QkFBdUI7QUFBQSxJQUMvQyxHQUFHLEdBQUk7QUFBQSxFQUNUO0FBQUEsRUFFUSxjQUFjLE1BQWdDO0FBQ3BELFFBQUksTUFBTSxLQUFLLGNBQTJCLG1CQUFtQjtBQUM3RCxRQUFJLENBQUMsS0FBSztBQUNSLFlBQU0sU0FBUyxjQUFjLEtBQUs7QUFDbEMsVUFBSSxZQUFZO0FBQ2hCLFVBQUksY0FBYztBQUNsQixXQUFLLFlBQVksR0FBRztBQUFBLElBQ3RCO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFBQTtBQUFBLEVBR1EsbUJBQXlCO0FBQy9CLFFBQUksS0FBSyxTQUFTLGFBQWM7QUFDaEMsU0FBSyxPQUFPLFVBQVUsS0FBSyxRQUFRLEVBQUUsY0FBYyxLQUFLLENBQXNCO0FBQzlFLFVBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSTtBQUM1QixpQ0FBTSxVQUFVLE9BQU8scUJBQXFCO0FBQUEsRUFDOUM7QUFBQTtBQUFBLEVBR0EsaUJBQXVCO0FBQ3JCLFNBQUssT0FBTyxVQUFVLEtBQUssUUFBUSxFQUFFLGNBQWMsT0FBTyxXQUFXLEVBQUUsQ0FBc0I7QUFDN0YsVUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJO0FBQzVCLFFBQUksQ0FBQyxRQUFRLDBCQUFTLFNBQVU7QUFDaEMsU0FBSyxjQUFjLElBQUk7QUFDdkIsU0FBSyxVQUFVLElBQUkscUJBQXFCLHVCQUF1QjtBQUMvRCxRQUFJLEtBQUssY0FBZSxRQUFPLGFBQWEsS0FBSyxhQUFhO0FBQzlELFNBQUssZ0JBQWdCLE9BQU8sV0FBVyxNQUFNO0FBQzNDLFdBQUssZ0JBQWdCO0FBQ3JCLFdBQUssVUFBVSxPQUFPLHVCQUF1QjtBQUFBLElBQy9DLEdBQUcsR0FBSTtBQUFBLEVBQ1Q7QUFBQSxFQUVBLFVBQVUsR0FBaUIsZ0JBQWdCLE9BQU8sY0FBYyxPQUFhO0FBMzJDL0U7QUE0MkNJLFFBQUksRUFBRSxXQUFXLEVBQUc7QUFDcEIsVUFBTSxPQUFPLEtBQUssTUFBTSxPQUFPO0FBQy9CLFFBQUksQ0FBQyxLQUFNO0FBQ1gsU0FBSyxXQUFXO0FBRWhCLFFBQUksQ0FBQyxpQkFBaUIsQ0FBQyxhQUFhO0FBQ2xDLFFBQUUsZUFBZTtBQUNqQixRQUFFLGdCQUFnQjtBQUFBLElBQ3BCO0FBQ0EsVUFBTSxPQUFPLGlCQUFpQixjQUMxQixPQUNDLEVBQUUsT0FBbUIsUUFBUSxZQUFZO0FBQzlDLFFBQUk7QUFDRix5Q0FBTSxzQkFBTiw4QkFBMEIsRUFBRTtBQUFBLElBQzlCLFNBQVFDLElBQUE7QUFBQSxJQUVSO0FBQ0EsVUFBTSxPQUFPLEtBQUssc0JBQXNCO0FBQ3hDLFVBQU0sV0FBVyxjQUFlLEVBQUUsZ0JBQXVDO0FBQ3pFLFVBQU0sY0FBYSwwQ0FBVSw0QkFBVixZQUFxQztBQUN4RCxVQUFNLFlBQVksQ0FBQyxlQUFlLENBQUMsQ0FBQyxLQUFLLFFBQVEsc0JBQXNCO0FBQ3ZFLFNBQUssT0FBTztBQUFBLE1BQ1YsV0FBVyxFQUFFO0FBQUEsTUFDYixRQUFRLEVBQUU7QUFBQSxNQUNWLFFBQVEsRUFBRTtBQUFBLE1BQ1YsUUFBUSxFQUFFLEdBQUcsS0FBSyxNQUFNLEdBQUcsS0FBSyxJQUFJO0FBQUEsTUFDcEMsTUFBTSxFQUFFLEdBQUcsS0FBSyxPQUFPLEdBQUcsS0FBSyxPQUFPO0FBQUEsTUFDdEMsT0FBTztBQUFBLE1BQ1A7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsSUFDRjtBQUVBLFNBQUssWUFBWTtBQUNqQixTQUFLLGNBQWM7QUFDbkIsUUFBSSxLQUFLLFNBQVM7QUFBRSwyQkFBcUIsS0FBSyxPQUFPO0FBQUcsV0FBSyxVQUFVO0FBQUEsSUFBRztBQUMxRSxTQUFLLGVBQWU7QUFDcEIsUUFBSSxXQUFXO0FBRWIsV0FBSyxVQUFVLElBQUksMEJBQTBCLDBCQUEwQjtBQUN2RSxXQUFLLGNBQWMsSUFBSTtBQUFBLElBQ3pCLE9BQU87QUFDTCxXQUFLLFVBQVUsSUFBSSw0QkFBNEI7QUFBQSxJQUNqRDtBQUNBLFVBQU0sT0FBTyxDQUFDLE9BQTJCLEtBQUssVUFBVSxFQUFFO0FBQzFELFVBQU0sS0FBSyxDQUFDLE9BQTJCO0FBQ3JDLGFBQU8sb0JBQW9CLGVBQWUsSUFBSTtBQUM5QyxhQUFPLG9CQUFvQixhQUFhLEVBQUU7QUFDMUMsYUFBTyxvQkFBb0IsaUJBQWlCLEVBQUU7QUFDOUMsVUFBSSxLQUFLLFNBQVM7QUFBRSw2QkFBcUIsS0FBSyxPQUFPO0FBQUcsYUFBSyxVQUFVO0FBQUEsTUFBRztBQUMxRSxXQUFLLGNBQWM7QUFDbkIsV0FBSyxLQUFLLFVBQVUsRUFBRTtBQUFBLElBQ3hCO0FBQ0EsV0FBTyxpQkFBaUIsZUFBZSxJQUFJO0FBQzNDLFdBQU8saUJBQWlCLGFBQWEsRUFBRTtBQUN2QyxXQUFPLGlCQUFpQixpQkFBaUIsRUFBRTtBQUFBLEVBQzdDO0FBQUE7QUFBQSxFQUdRLFVBQVUsR0FBdUI7QUFDdkMsU0FBSyxjQUFjLEVBQUUsR0FBRyxFQUFFLFNBQVMsR0FBRyxFQUFFLFFBQVE7QUFDaEQsUUFBSSxLQUFLLFFBQVM7QUFDbEIsU0FBSyxVQUFVLHNCQUFzQixNQUFNO0FBQ3pDLFdBQUssVUFBVTtBQUNmLFlBQU0sSUFBSSxLQUFLO0FBQ2YsV0FBSyxjQUFjO0FBQ25CLFVBQUksRUFBRyxNQUFLLFdBQVcsRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUFBLElBQ2pDLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFUSxXQUFXLEdBQVcsR0FBaUI7QUFwN0NqRDtBQXE3Q0ksVUFBTSxLQUFLLEtBQUs7QUFDaEIsUUFBSSxDQUFDLEdBQUk7QUFDVCxVQUFNLEtBQUssSUFBSSxHQUFHO0FBQ2xCLFVBQU0sS0FBSyxJQUFJLEdBQUc7QUFFbEIsUUFBSSxDQUFDLEdBQUcsU0FBUyxLQUFLLE1BQU0sSUFBSSxFQUFFLElBQUksRUFBRztBQUN6QyxPQUFHLFFBQVE7QUFDWCxRQUFJLEdBQUcsV0FBVztBQUNoQixZQUFNLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLE9BQU8sYUFBYSxJQUFJLEdBQUcsT0FBTyxJQUFJLEVBQUUsQ0FBQztBQUN6RSxZQUFNLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLE9BQU8sY0FBYyxJQUFJLEdBQUcsT0FBTyxJQUFJLEVBQUUsQ0FBQztBQUMxRSxZQUFNLFVBQVUsS0FBSyxRQUFRLEdBQUcsQ0FBQztBQUVqQyxXQUFJLG1DQUFTLFNBQVEsUUFBUSxLQUFLLFVBQVUsS0FBSztBQUMvQyxjQUFNLElBQUksUUFBUTtBQUNsQixjQUFNLFNBQVMsUUFBUSxTQUFTLFVBQVUsUUFBUSxTQUFTLFVBQVUsUUFBUTtBQUM3RSxhQUFLLGtCQUFrQixFQUFFLE1BQU0sRUFBRSxLQUFLLEVBQUUsT0FBTyxFQUFFLFFBQVEsTUFBTTtBQUFBLE1BQ2pFLE9BQU87QUFDTCxhQUFLLGtCQUFrQixJQUFJLElBQUksR0FBRyxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsTUFBTTtBQUFBLE1BQzdEO0FBQUEsSUFDRixPQUFPO0FBQ0wsV0FBSyxVQUFVLEdBQUcsQ0FBQztBQUVuQixVQUFJLEtBQUssY0FBYyxHQUFHLENBQUMsS0FBSyxHQUFJLE1BQUssY0FBYyxHQUFHLENBQUM7QUFBQSxVQUN0RCxNQUFLLGVBQWU7QUFBQSxJQUMzQjtBQUNBLFVBQU0sT0FBTyxLQUFLLFFBQVEsR0FBRyxDQUFDO0FBQzlCLFNBQUksNkJBQU0sWUFBUyxVQUFLLFNBQUwsbUJBQVcsTUFBTSxNQUFLLFFBQVEsTUFBTSxHQUFHLENBQUM7QUFBQSxhQUNsRCxLQUFNLE1BQUssYUFBYSxHQUFHLENBQUM7QUFBQSxFQUN2QztBQUFBO0FBQUEsRUFHUSxjQUFjLEdBQVcsR0FBbUI7QUFDbEQsVUFBTSxLQUFLLEtBQUs7QUFDaEIsVUFBTSxJQUFJLHlCQUFJO0FBQ2QsUUFBSSxDQUFDLEVBQUcsUUFBTyxLQUFLLEtBQUssTUFBTSxJQUFJLEdBQUcsUUFBUSxJQUFJLEdBQUcsTUFBTSxJQUFJO0FBQy9ELFVBQU0sS0FBSyxJQUFJLEVBQUUsT0FBTyxFQUFFLE9BQU8sSUFBSSxJQUFJLEVBQUUsUUFBUSxJQUFJLEVBQUUsUUFBUTtBQUNqRSxVQUFNLEtBQUssSUFBSSxFQUFFLE1BQU0sRUFBRSxNQUFNLElBQUksSUFBSSxFQUFFLFNBQVMsSUFBSSxFQUFFLFNBQVM7QUFDakUsV0FBTyxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQUEsRUFDMUI7QUFBQTtBQUFBLEVBR1EsY0FBYyxNQUFxQjtBQTk5QzdDO0FBKzlDSSxTQUFLLGVBQWU7QUFDcEIsVUFBTSxRQUFRLFNBQVMsY0FBYyxLQUFLO0FBQzFDLFVBQU0sWUFBWTtBQUNsQixVQUFNLE1BQU0sT0FBTztBQUNuQixVQUFNLE1BQU0sTUFBTTtBQUNsQixVQUFNLE1BQU0sa0JBQWtCO0FBQzlCLFVBQU0sTUFBTSxhQUFhO0FBQ3pCLFVBQU0sWUFBWSx1RUFBdUUsVUFBVSxFQUFFLENBQUMseUNBQ2hFLEtBQUssV0FBVyxDQUFDO0FBQ3ZELGFBQVMsS0FBSyxZQUFZLEtBQUs7QUFDL0IsU0FBSyxZQUFZO0FBQ2pCLFVBQU0sV0FBVSxVQUFLLE1BQU0sSUFBSSxNQUFmLG1CQUFrQixjQUEyQjtBQUM3RCxVQUFNLFNBQVMsVUFBVSxpQkFBaUIsT0FBTyxFQUFFLGVBQWU7QUFDbEUsU0FBSyxrQkFBa0IsS0FBSyxNQUFNLEtBQUssS0FBSyxLQUFLLE9BQU8sS0FBSyxRQUFRLE1BQU07QUFBQSxFQUM3RTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFNUSxrQkFBa0IsR0FBVyxHQUFXLEdBQVcsR0FBVyxRQUFzQjtBQUMxRixVQUFNLFFBQVEsS0FBSztBQUNuQixRQUFJLENBQUMsTUFBTztBQUNaLFVBQU0sSUFBSSxLQUFLO0FBQ2YsUUFBSSxDQUFDLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxDQUFDLElBQUksS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSSxLQUFLLEVBQUUsV0FBVyxRQUFRO0FBQy9FLFlBQU0sTUFBTSxRQUFRLEdBQUcsS0FBSyxNQUFNLENBQUMsQ0FBQztBQUNwQyxZQUFNLE1BQU0sU0FBUyxHQUFHLEtBQUssTUFBTSxDQUFDLENBQUM7QUFDckMsWUFBTSxNQUFNLGVBQWU7QUFDM0IsV0FBSyxlQUFlLEVBQUUsR0FBRyxHQUFHLE9BQU87QUFBQSxJQUNyQztBQUNBLFVBQU0sTUFBTSxZQUFZLGVBQWUsS0FBSyxNQUFNLENBQUMsQ0FBQyxPQUFPLEtBQUssTUFBTSxDQUFDLENBQUM7QUFDeEUsU0FBSyxnQkFBZ0IsRUFBRSxHQUFHLEdBQUcsR0FBRyxFQUFFO0FBQUEsRUFDcEM7QUFBQSxFQUVRLGlCQUF1QjtBQWpnRGpDO0FBa2dESSxlQUFLLGNBQUwsbUJBQWdCO0FBQ2hCLFNBQUssWUFBWTtBQUNqQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGVBQWU7QUFBQSxFQUN0QjtBQUFBLEVBRVEsZ0JBQXNCO0FBQzVCLFVBQU0sUUFBUSxLQUFLO0FBQ25CLFFBQUksQ0FBQyxNQUFPO0FBQ1osU0FBSyxZQUFZO0FBQ2pCLFFBQUksS0FBSyxPQUFPLG9CQUFvQixPQUFPO0FBQ3pDLFlBQU0sT0FBTztBQUNiO0FBQUEsSUFDRjtBQUNBLFVBQU0sTUFBTSxhQUFhO0FBQ3pCLFVBQU0sTUFBTSxVQUFVO0FBQ3RCLFdBQU8sV0FBVyxNQUFNLE1BQU0sT0FBTyxHQUFHLEdBQUc7QUFBQSxFQUM3QztBQUFBLEVBRUEsTUFBYyxVQUFVLEdBQWdDO0FBQ3RELFVBQU0sS0FBSyxLQUFLO0FBQ2hCLFNBQUssT0FBTztBQUNaLFFBQUksQ0FBQyxHQUFJO0FBQ1QsVUFBTSxPQUFPLEtBQUs7QUFDbEIsVUFBTSxPQUFPLEVBQUU7QUFDZixVQUFNLE9BQU8sRUFBRTtBQUNmLFNBQUssV0FBVztBQUNoQixTQUFLLGVBQWU7QUFDcEIsU0FBSyxVQUFVO0FBQ2YsT0FBRyxLQUFLLFVBQVUsT0FBTywwQkFBMEIsOEJBQThCLDBCQUEwQjtBQUMzRyxRQUFJLENBQUMsR0FBRyxPQUFPO0FBQ2IsV0FBSyxlQUFlO0FBQ3BCO0FBQUEsSUFDRjtBQUNBLFFBQUksR0FBRyxZQUFhLE1BQUsscUJBQXFCLEtBQUssSUFBSSxJQUFJO0FBQzNELFFBQUksR0FBRyxXQUFXO0FBQ2hCLFlBQU0sUUFBUSxLQUFLO0FBQ25CLFVBQUksTUFBTTtBQUVSLGNBQU0sS0FBSyxRQUFRLEtBQUssTUFBTSxJQUFJO0FBQ2xDLGFBQUssaUJBQWlCO0FBQ3RCLGFBQUssY0FBYztBQUNuQjtBQUFBLE1BQ0Y7QUFDQSxXQUFLLGVBQWU7QUFDcEIsVUFBSSxPQUFPO0FBQ1QsY0FBTSxJQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxPQUFPLGFBQWEsSUFBSSxNQUFNLENBQUMsQ0FBQztBQUMvRCxjQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLE9BQU8sY0FBYyxJQUFJLE1BQU0sQ0FBQyxDQUFDO0FBQ2hFLGFBQUssV0FBVyxFQUFFLEdBQUcsRUFBRTtBQUN2QixhQUFLLGNBQWMsR0FBRyxNQUFNLEtBQUssUUFBUTtBQUFBLE1BQzNDO0FBQ0EsV0FBSyxRQUFRO0FBQ2I7QUFBQSxJQUNGO0FBQ0EsUUFBSSxDQUFDLE1BQU07QUFFVCxVQUFJLEtBQUssZ0JBQWdCLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSTtBQUM5QyxhQUFLLFVBQVU7QUFDZixhQUFLLGlCQUFpQjtBQUFBLE1BQ3hCLE9BQU87QUFDTCxZQUFJLHdCQUFPLHdCQUF3QjtBQUFBLE1BQ3JDO0FBQ0E7QUFBQSxJQUNGO0FBQ0EsVUFBTSxLQUFLLFFBQVEsS0FBSyxJQUFJO0FBQzVCLFNBQUssaUJBQWlCO0FBQUEsRUFDeEI7QUFBQTtBQUFBLEVBR1EsZ0JBQWdCLElBQXNDLEdBQVcsR0FBbUI7QUFDMUYsVUFBTSxJQUFJLEdBQUc7QUFDYixRQUFJLENBQUMsRUFBRyxRQUFPLEtBQUssTUFBTSxJQUFJLEdBQUcsUUFBUSxJQUFJLEdBQUcsTUFBTTtBQUN0RCxVQUFNLEtBQUssSUFBSSxFQUFFLE9BQU8sRUFBRSxPQUFPLElBQUksSUFBSSxFQUFFLFFBQVEsSUFBSSxFQUFFLFFBQVE7QUFDakUsVUFBTSxLQUFLLElBQUksRUFBRSxNQUFNLEVBQUUsTUFBTSxJQUFJLElBQUksRUFBRSxTQUFTLElBQUksRUFBRSxTQUFTO0FBQ2pFLFdBQU8sS0FBSyxNQUFNLElBQUksRUFBRTtBQUFBLEVBQzFCO0FBQUE7QUFBQSxFQUdRLGNBQWMsR0FBVyxHQUFpQjtBQWhsRHBEO0FBaWxESSxTQUFJLFVBQUssZ0JBQUwsbUJBQWtCLGFBQWE7QUFDakMsV0FBSyxlQUFlLEtBQUssYUFBYSxHQUFHLENBQUM7QUFDMUM7QUFBQSxJQUNGO0FBQ0EsVUFBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLFNBQUssWUFBWTtBQUNqQixTQUFLLFlBQVksS0FBSyxTQUFTLFNBQVMsT0FBTyxLQUFLLENBQUM7QUFDckQsYUFBUyxLQUFLLFlBQVksSUFBSTtBQUM5QixTQUFLLGNBQWM7QUFDbkIsU0FBSyxlQUFlLE1BQU0sR0FBRyxDQUFDO0FBQUEsRUFDaEM7QUFBQSxFQUVRLGlCQUF1QjtBQTdsRGpDO0FBOGxESSxlQUFLLGdCQUFMLG1CQUFrQjtBQUNsQixTQUFLLGNBQWM7QUFBQSxFQUNyQjtBQUFBLEVBRVEsZUFBZSxJQUFpQixHQUFXLEdBQWlCO0FBQ2xFLE9BQUcsTUFBTSxPQUFPLEdBQUcsQ0FBQztBQUNwQixPQUFHLE1BQU0sTUFBTSxHQUFHLElBQUksRUFBRTtBQUN4QixPQUFHLE1BQU0sWUFBWTtBQUFBLEVBQ3ZCO0FBQUE7QUFBQSxFQUdRLGtCQUF5RDtBQXptRG5FO0FBMG1ESSxRQUFJLEtBQUssVUFBVyxRQUFPLEtBQUs7QUFDaEMsVUFBTSxJQUFJLENBQUMsUUFBb0MsU0FBUyxjQUFjLEdBQUc7QUFDekUsVUFBTSxTQUFTLENBQUMsT0FBMkM7QUFDekQsVUFBSSxDQUFDLE1BQU0sQ0FBQyxHQUFHLFlBQWEsUUFBTztBQUNuQyxZQUFNLElBQUksR0FBRyxzQkFBc0I7QUFDbkMsVUFBSSxFQUFFLFFBQVEsS0FBSyxFQUFFLFNBQVMsRUFBRyxRQUFPO0FBQ3hDLGFBQU87QUFBQSxJQUNUO0FBQ0EsU0FBSyxZQUFZO0FBQUEsTUFDZixJQUFJLE9BQU87QUFBQSxNQUNYLElBQUksT0FBTztBQUFBLE1BQ1gsUUFBUSxPQUFPLEVBQUUsYUFBYSxDQUFDO0FBQUEsTUFDL0IsTUFBTSxPQUFPLEVBQUUsaUNBQWlDLENBQUM7QUFBQSxNQUNqRCxPQUFPLE9BQU8sRUFBRSxrQ0FBa0MsQ0FBQztBQUFBLE1BQ25ELFVBQVUsT0FBTyxFQUFFLDBEQUEwRCxDQUFDO0FBQUEsTUFDOUUsV0FBVyxPQUFPLEVBQUUsMkRBQTJELENBQUM7QUFBQSxNQUNoRixRQUFRLE9BQU8sRUFBRSw0QkFBNEIsQ0FBQztBQUFBLE1BQzlDLFNBQVEsWUFBTyxFQUFFLDJEQUEyRCxDQUFDLE1BQXJFLFlBQ0gsT0FBTyxFQUFFLGlDQUFpQyxDQUFDO0FBQUEsSUFDbEQ7QUFDQSxXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUE7QUFBQSxFQUdRLFFBQVEsR0FBVyxHQUE0QjtBQWxvRHpEO0FBbW9ESSxVQUFNLElBQUksS0FBSyxnQkFBZ0I7QUFDL0IsVUFBTSxTQUFTLENBQUMsTUFBK0IsQ0FBQyxDQUFDLEtBQUssS0FBSyxFQUFFLFFBQVEsS0FBSyxFQUFFLFNBQVMsS0FBSyxFQUFFLE9BQU8sS0FBSyxFQUFFO0FBRTFHLFFBQUksT0FBTyxFQUFFLE1BQU0sRUFBRyxRQUFPLEVBQUUsTUFBTSxhQUFhLE1BQU0sRUFBRSxPQUFRO0FBR2xFLFFBQUksS0FBSyxFQUFHLFFBQU8sRUFBRSxNQUFNLFNBQVM7QUFFcEMsVUFBTSxXQUFXLENBQUMsQ0FBQyxFQUFFLFFBQVEsRUFBRSxLQUFLLFFBQVE7QUFDNUMsVUFBTSxZQUFZLENBQUMsQ0FBQyxFQUFFLFNBQVMsRUFBRSxNQUFNLFFBQVE7QUFHL0MsUUFBSSxLQUFLLEtBQUssQ0FBQyxTQUFVLFFBQU8sRUFBRSxNQUFNLFlBQVk7QUFDcEQsUUFBSSxLQUFLLEVBQUUsS0FBSyxLQUFLLENBQUMsVUFBVyxRQUFPLEVBQUUsTUFBTSxhQUFhO0FBRTdELFFBQUksT0FBTyxFQUFFLE1BQU0sS0FBSyxFQUFFLE9BQVEsUUFBUSxFQUFHLFFBQU8sRUFBRSxNQUFNLFVBQVUsTUFBTSxFQUFFLE9BQVE7QUFHdEYsUUFBSSxPQUFPLEVBQUUsUUFBUSxLQUFLLFNBQVUsUUFBTyxFQUFFLE1BQU0sUUFBUSxNQUFNLEVBQUUsU0FBVTtBQUM3RSxRQUFJLE9BQU8sRUFBRSxTQUFTLEtBQUssVUFBVyxRQUFPLEVBQUUsTUFBTSxTQUFTLE1BQU0sRUFBRSxVQUFXO0FBRWpGLFFBQUksT0FBTyxFQUFFLE1BQU0sR0FBRztBQUVwQixVQUFJLEVBQUUsVUFBVSxLQUFLLEVBQUUsT0FBTyxRQUFRLElBQUssUUFBTyxFQUFFLE1BQU0sVUFBVSxNQUFNLEVBQUUsT0FBTztBQUNuRixhQUFPLEVBQUUsTUFBTSxPQUFPLE9BQU0sT0FBRSxXQUFGLFlBQVksT0FBVTtBQUFBLElBQ3BEO0FBRUEsUUFBSSxLQUFLLEVBQUUsS0FBSyxHQUFJLFFBQU8sRUFBRSxNQUFNLFNBQVM7QUFFNUMsV0FBTyxFQUFFLE1BQU0sUUFBUTtBQUFBLEVBQ3pCO0FBQUEsRUFFUSxRQUFRLE1BQXVCLEdBQVcsR0FBaUI7QUFDakUsU0FBSyxVQUFVO0FBRWYsU0FBSyxPQUFPLFFBQVEsS0FBSyxTQUFTLFVBQVUsT0FBTztBQUNuRCxRQUFJLENBQUMsS0FBSyxLQUFNO0FBQ2hCLFNBQUssZUFBZTtBQUNwQixXQUFPLEtBQUs7QUFFWixVQUFNLE9BQU8sU0FBUyxjQUFjLEtBQUs7QUFDekMsU0FBSyxZQUFZO0FBQ2pCLGFBQVMsS0FBSyxZQUFZLElBQUk7QUFDOUIsU0FBSyxhQUFhO0FBQ2xCLDBCQUFzQixNQUFNLEtBQUssVUFBVSxJQUFJLElBQUksQ0FBQztBQUNwRCxRQUFJLEtBQUssTUFBTTtBQUNiLFlBQU0sSUFBSSxLQUFLO0FBQ2YsWUFBTSxRQUFRLFNBQVMsY0FBYyxLQUFLO0FBQzFDLFlBQU0sWUFBWTtBQUNsQixZQUFNLE1BQU0sT0FBTyxHQUFHLEVBQUUsSUFBSTtBQUM1QixZQUFNLE1BQU0sTUFBTSxHQUFHLEVBQUUsR0FBRztBQUMxQixZQUFNLE1BQU0sUUFBUSxHQUFHLEVBQUUsS0FBSztBQUM5QixZQUFNLE1BQU0sU0FBUyxHQUFHLEVBQUUsTUFBTTtBQUVoQyxVQUFJLEtBQUssU0FBUyxVQUFVLEtBQUssU0FBUyxRQUFTLE9BQU0sTUFBTSxlQUFlO0FBQzlFLFlBQU0sT0FBTyxTQUFTLGNBQWMsS0FBSztBQUN6QyxXQUFLLFlBQVk7QUFDakIsWUFBTSxNQUFNLFNBQVMsZ0JBQWdCLDhCQUE4QixLQUFLO0FBQ3hFLFVBQUksYUFBYSxTQUFTLGtCQUFrQjtBQUM1QyxVQUFJLGFBQWEsV0FBVyxPQUFPLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxFQUFFLEtBQUssQ0FBQyxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLEVBQUUsTUFBTSxDQUFDLENBQUMsRUFBRTtBQUMxRyxVQUFJLGFBQWEsdUJBQXVCLE1BQU07QUFDOUMsVUFBSSxhQUFhLGVBQWUsTUFBTTtBQUN0QyxZQUFNLE9BQU8sU0FBUyxnQkFBZ0IsOEJBQThCLE1BQU07QUFDMUUsV0FBSyxhQUFhLEtBQUssU0FBUyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sRUFBRSxLQUFLLElBQUksQ0FBQyxDQUFDLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLEVBQUUsTUFBTSxJQUFJLENBQUMsQ0FBQyxPQUFPO0FBQ3JILFVBQUksWUFBWSxJQUFJO0FBQ3BCLFlBQU0sT0FBTyxNQUFNLEdBQUc7QUFFdEIsWUFBTSxTQUFTLEVBQUUsUUFBUSxPQUFPLEVBQUUsU0FBUztBQUMzQyxVQUFJLEVBQUUsVUFBVSxJQUFLLE9BQU0sWUFBWSxLQUFLLFNBQVMsS0FBSyxNQUFNLE1BQU0sTUFBTSxDQUFDO0FBQzdFLGVBQVMsS0FBSyxZQUFZLEtBQUs7QUFDL0IsV0FBSyxTQUFTO0FBQ2QsNEJBQXNCLE1BQU0sTUFBTSxVQUFVLElBQUksSUFBSSxDQUFDO0FBQUEsSUFDdkQ7QUFDQSxRQUFJLENBQUMsS0FBSyxRQUFRLEtBQUssS0FBSyxTQUFTLEtBQUs7QUFDeEMsWUFBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLFdBQUssWUFBWTtBQUNqQixZQUFNLFNBQVMsQ0FBQyxDQUFDLEtBQUssU0FBUyxLQUFLLEtBQUssUUFBUSxPQUFPLEtBQUssS0FBSyxTQUFTO0FBQzNFLFdBQUssWUFBWSxLQUFLLFNBQVMsS0FBSyxNQUFNLE9BQU8sTUFBTSxDQUFDO0FBQ3hELGVBQVMsS0FBSyxZQUFZLElBQUk7QUFDOUIsV0FBSyxhQUFhO0FBQ2xCLFdBQUssYUFBYSxHQUFHLENBQUM7QUFBQSxJQUN4QjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLFNBQVMsTUFBZ0IsVUFBbUIsTUFBTSxPQUFvQjtBQUM1RSxVQUFNLE9BQU8sU0FBUyxjQUFjLEtBQUs7QUFDekMsU0FBSyxZQUFZLG9CQUFvQixXQUFXLCtCQUErQixFQUFFLEdBQUcsTUFBTSw0QkFBNEIsRUFBRTtBQUN4SCxVQUFNLEtBQUssU0FBUyxjQUFjLE1BQU07QUFDeEMsT0FBRyxZQUFZO0FBQ2YsT0FBRyxZQUFZLGFBQWEsTUFBTSxNQUFNLEtBQUssRUFBRTtBQUMvQyxTQUFLLFlBQVksRUFBRTtBQUNuQixRQUFJLElBQUssUUFBTztBQUNoQixVQUFNLE1BQU0sU0FBUyxjQUFjLE1BQU07QUFDekMsUUFBSSxZQUFZO0FBQ2hCLFVBQU0sT0FBTyxTQUFTLGNBQWMsTUFBTTtBQUMxQyxTQUFLLFlBQVk7QUFDakIsU0FBSyxjQUFjLFVBQVUsSUFBSTtBQUNqQyxVQUFNLE1BQU0sU0FBUyxjQUFjLE1BQU07QUFDekMsUUFBSSxZQUFZO0FBQ2hCLFFBQUksY0FBYztBQUNsQixRQUFJLE9BQU8sTUFBTSxHQUFHO0FBQ3BCLFNBQUssWUFBWSxHQUFHO0FBQ3BCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxhQUFhLEdBQVcsR0FBaUI7QUFDL0MsVUFBTSxPQUFPLEtBQUs7QUFDbEIsUUFBSSxDQUFDLEtBQU07QUFDWCxVQUFNLE9BQU8sS0FBSztBQUNsQixRQUFJLENBQUMsS0FBTTtBQUNYLFFBQUksS0FBSyxTQUFTLFVBQVU7QUFDMUIsV0FBSyxNQUFNLE9BQU87QUFDbEIsV0FBSyxNQUFNLE1BQU0sR0FBRyxPQUFPLGNBQWMsR0FBRztBQUM1QyxXQUFLLE1BQU0sWUFBWTtBQUFBLElBQ3pCLFdBQVcsS0FBSyxTQUFTLFVBQVU7QUFDakMsV0FBSyxNQUFNLE9BQU87QUFDbEIsV0FBSyxNQUFNLE1BQU07QUFDakIsV0FBSyxNQUFNLFlBQVk7QUFBQSxJQUN6QixXQUFXLEtBQUssU0FBUyxhQUFhO0FBQ3BDLFdBQUssTUFBTSxPQUFPO0FBQ2xCLFdBQUssTUFBTSxNQUFNO0FBQ2pCLFdBQUssTUFBTSxZQUFZO0FBQUEsSUFDekIsV0FBVyxLQUFLLFNBQVMsY0FBYztBQUNyQyxXQUFLLE1BQU0sT0FBTyxHQUFHLE9BQU8sYUFBYSxFQUFFO0FBQzNDLFdBQUssTUFBTSxNQUFNO0FBQ2pCLFdBQUssTUFBTSxZQUFZO0FBQUEsSUFDekIsT0FBTztBQUNMLFdBQUssTUFBTSxPQUFPLEdBQUcsQ0FBQztBQUN0QixXQUFLLE1BQU0sTUFBTSxHQUFHLElBQUksRUFBRTtBQUMxQixXQUFLLE1BQU0sWUFBWTtBQUFBLElBQ3pCO0FBQUEsRUFDRjtBQUFBLEVBRVEsWUFBa0I7QUF4d0Q1QjtBQXl3REksU0FBSyxPQUFPO0FBQ1osZUFBSyxXQUFMLG1CQUFhO0FBQ2IsU0FBSyxTQUFTO0FBQ2QsZUFBSyxlQUFMLG1CQUFpQjtBQUNqQixTQUFLLGFBQWE7QUFDbEIsZUFBSyxlQUFMLG1CQUFpQjtBQUNqQixTQUFLLGFBQWE7QUFDbEIsZUFBVyxNQUFNLFNBQVMsaUJBQWlCLHNCQUFzQixHQUFHO0FBQ2xFLFNBQUcsVUFBVSxPQUFPLHFCQUFxQjtBQUFBLElBQzNDO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHUSxhQUFxQjtBQUMzQixVQUFNLE9BQU8sS0FBSyxPQUFPLFNBQVMsS0FBSyxNQUFNO0FBQzdDLFdBQU8sUUFBUSxLQUFLLEtBQUssS0FBSyxTQUFTLFFBQVEsT0FBTztBQUFBLEVBQ3hEO0FBQUEsRUFFUSxVQUFVLEdBQVcsR0FBaUI7QUFDNUMsUUFBSSxDQUFDLEtBQUssT0FBTztBQUNmLFlBQU0sSUFBSSxTQUFTLGNBQWMsS0FBSztBQUN0QyxRQUFFLFlBQVk7QUFDZCxZQUFNLEtBQUssU0FBUyxjQUFjLE1BQU07QUFDeEMsU0FBRyxZQUFZO0FBQ2Ysb0NBQVEsSUFBSSxhQUFhO0FBQ3pCLFlBQU0sSUFBSSxTQUFTLGNBQWMsTUFBTTtBQUN2QyxRQUFFLFlBQVk7QUFDZCxRQUFFLGNBQWMsS0FBSyxXQUFXO0FBQ2hDLFlBQU0sTUFBTSxTQUFTLGNBQWMsTUFBTTtBQUN6QyxVQUFJLFlBQVk7QUFDaEIsVUFBSSxjQUFjO0FBQ2xCLFFBQUUsT0FBTyxJQUFJLEdBQUcsR0FBRztBQUNuQixlQUFTLEtBQUssWUFBWSxDQUFDO0FBQzNCLFdBQUssUUFBUTtBQUFBLElBQ2Y7QUFDQSxTQUFLLE1BQU0sTUFBTSxPQUFPLEdBQUcsSUFBSSxFQUFFO0FBQ2pDLFNBQUssTUFBTSxNQUFNLE1BQU0sR0FBRyxJQUFJLEVBQUU7QUFDaEMsU0FBSyxNQUFNLE1BQU0sVUFBVTtBQUFBLEVBQzdCO0FBQUEsRUFFUSxhQUFtQjtBQWp6RDdCO0FBa3pESSxlQUFLLFVBQUwsbUJBQVk7QUFDWixTQUFLLFFBQVE7QUFBQSxFQUNmO0FBQUE7QUFBQTtBQUFBLEVBS0EsTUFBTSxNQUErQjtBQUVuQyxRQUFJLDBCQUFTLFlBQVksQ0FBQyxDQUFDLFNBQVMsUUFBUSxTQUFTLEtBQUssRUFBRSxTQUFTLElBQUksRUFBRyxRQUFPO0FBQ25GLFdBQU8sS0FBSyxRQUFRLElBQUk7QUFBQSxFQUMxQjtBQUFBLEVBRUEsTUFBYyxRQUFRLE1BQWdCLFdBQVcsT0FBc0I7QUFFckUsUUFBSSxTQUFTLEtBQUssUUFBUSxLQUFLLFVBQVUsRUFBRztBQUU1QyxVQUFNLE9BQU8sS0FBSyxNQUFNLE9BQU87QUFDL0IsUUFBSSxDQUFDLEtBQU07QUFDWCxVQUFNLFFBQVEsS0FBSyxRQUFRLElBQUk7QUFDL0IsVUFBTSxXQUFXLEtBQUssY0FBMkIsYUFBYTtBQUM5RCxVQUFNLFVBQVUsU0FBUyxXQUFXLFNBQVMsc0JBQXNCLElBQUk7QUFDdkUsVUFBTSxZQUFZLFdBQVcsaUJBQWlCLFFBQVEsRUFBRSxlQUFlO0FBQ3ZFLFVBQU0sVUFBVSxLQUFLLFNBQVMsSUFBSTtBQUNsQyxZQUFRLE1BQU07QUFBQSxNQUNaLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFDSCxjQUFNLEtBQUssU0FBUyxJQUFJO0FBQ3hCO0FBQUEsTUFDRixLQUFLO0FBQ0gsY0FBTSxLQUFLLFFBQVE7QUFDbkI7QUFBQSxNQUNGLEtBQUs7QUFDSCxhQUFLLFlBQVk7QUFDakI7QUFBQSxNQUNGLEtBQUs7QUFDSCxhQUFLLFlBQVk7QUFDakI7QUFBQSxNQUNGLEtBQUs7QUFDSCxhQUFLLFVBQVUsTUFBTTtBQUNyQjtBQUFBLE1BQ0YsS0FBSztBQUNILGFBQUssVUFBVSxPQUFPO0FBQ3RCO0FBQUEsTUFDRixLQUFLO0FBQ0gsYUFBSyxpQkFBaUI7QUFDdEI7QUFBQSxNQUNGLEtBQUs7QUFDSCxhQUFLLG9CQUFvQjtBQUN6QjtBQUFBLE1BQ0YsS0FBSztBQUNILGFBQUssaUJBQWlCO0FBQ3RCO0FBQUEsTUFDRjtBQUNFLGFBQUssVUFBVTtBQUFBLElBQ25CO0FBR0EsUUFBSSxTQUFTLFlBQVksU0FBUyxZQUFZLFNBQVMsZUFBZSxTQUFTLGdCQUMxRSxTQUFTLFlBQVksU0FBUyxlQUFlLFNBQVMsVUFBVTtBQUNuRSxXQUFLLE1BQU0sSUFBSTtBQUFBLElBQ2pCO0FBR0EsVUFBTSxVQUFVLEtBQUssU0FBUyxJQUFJO0FBQ2xDLFFBQUksV0FBVyxZQUFZLFFBQVMsU0FBUSxPQUFPO0FBQ25ELFVBQU0sV0FBVyxLQUFLLGNBQTJCLGFBQWE7QUFDOUQsUUFBSSxDQUFDLFlBQVksV0FBVyxRQUFRLFFBQVEsS0FBSyxTQUFVLE1BQUssVUFBVSxTQUFTLFdBQVcsVUFBVSxJQUFJO0FBQUEsRUFDOUc7QUFBQTtBQUFBLEVBSVEsVUFBVSxNQUFlLFFBQWdCLE9BQW9CLE1BQXNCO0FBMTNEN0Y7QUEyM0RJLFVBQU0sUUFBUSxFQUFFLEtBQUs7QUFDckIsVUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJO0FBRTVCLFFBQUksTUFBTTtBQUNSLGlCQUFXLE9BQU8sTUFBTSxLQUFLLEtBQUssU0FBUyxHQUFHO0FBQzVDLFlBQUksSUFBSSxXQUFXLHNCQUFzQixFQUFHLE1BQUssVUFBVSxPQUFPLEdBQUc7QUFBQSxNQUN2RTtBQUFBLElBQ0Y7QUFDQSxVQUFNLFVBQVUsSUFBSSxxQkFBcUI7QUFFekMsUUFBSSxLQUFLLE9BQU8sb0JBQW9CLE9BQU87QUFDekMsWUFBTSxVQUFVLE9BQU8scUJBQXFCO0FBQzVDLFdBQUssWUFBWSxPQUFPLElBQUk7QUFDNUI7QUFBQSxJQUNGO0FBQ0EsVUFBTSxLQUFLLE1BQU0sc0JBQXNCO0FBQ3ZDLFFBQUksR0FBRyxRQUFRLEtBQUssR0FBRyxTQUFTLEdBQUc7QUFDakMsWUFBTSxVQUFVLE9BQU8scUJBQXFCO0FBQzVDLFdBQUssWUFBWSxPQUFPLElBQUk7QUFDNUI7QUFBQSxJQUNGO0FBQ0EsZUFBSyxZQUFMLG1CQUFjO0FBQ2QsVUFBTSxRQUFRLFNBQVMsY0FBYyxLQUFLO0FBQzFDLFVBQU0sWUFBWTtBQUVsQixVQUFNLE1BQU0sT0FBTztBQUNuQixVQUFNLE1BQU0sTUFBTTtBQUNsQixVQUFNLE1BQU0sUUFBUSxHQUFHLEtBQUssTUFBTSxLQUFLLEtBQUssQ0FBQztBQUM3QyxVQUFNLE1BQU0sU0FBUyxHQUFHLEtBQUssTUFBTSxLQUFLLE1BQU0sQ0FBQztBQUMvQyxVQUFNLE1BQU0sa0JBQWtCO0FBQzlCLFVBQU0sTUFBTSxlQUFlO0FBQzNCLFVBQU0sWUFBWSx1RUFBdUUsVUFBVSxFQUFFLENBQUMseUNBQ2hFLEtBQUssV0FBVyxDQUFDO0FBQ3ZELGFBQVMsS0FBSyxZQUFZLEtBQUs7QUFDL0IsU0FBSyxVQUFVO0FBRWYsVUFBTSxXQUFXLGlCQUFpQixLQUFLLEVBQUU7QUFDekMsVUFBTSxLQUFLLEtBQUssUUFBUSxJQUFJLEdBQUcsUUFBUSxLQUFLLFFBQVE7QUFDcEQsVUFBTSxLQUFLLEtBQUssU0FBUyxJQUFJLEdBQUcsU0FBUyxLQUFLLFNBQVM7QUFFdkQsVUFBTSxNQUFNLGFBQWE7QUFDekIsVUFBTSxNQUFNLGVBQWU7QUFDM0IsVUFBTSxNQUFNLGFBQWE7QUFDekIsVUFBTSxXQUFXLEtBQUssT0FBTyxvQkFBb0IsU0FBUyxNQUFNO0FBQ2hFLFVBQU0sSUFBSSxNQUFNLFFBQVE7QUFBQSxNQUN0QixFQUFFLFdBQVcsYUFBYSxLQUFLLElBQUksT0FBTyxLQUFLLEdBQUcsa0JBQWtCO0FBQUEsTUFDcEUsRUFBRSxXQUFXLGFBQWEsR0FBRyxJQUFJLE9BQU8sR0FBRyxHQUFHLGFBQWEsRUFBRSxLQUFLLEVBQUUsSUFBSTtBQUFBLElBQzFFLEdBQUcsRUFBRSxVQUFVLFFBQVEsOEJBQThCLE1BQU0sV0FBVyxDQUFDO0FBQ3ZFLFFBQUksU0FBUztBQUNiLFVBQU0sT0FBTyxNQUFZO0FBQ3ZCLFVBQUksVUFBVSxVQUFVLEtBQUssV0FBWTtBQUN6QyxlQUFTO0FBQ1QsWUFBTSxNQUFNLGFBQWE7QUFDekIsWUFBTSxPQUFPO0FBQ2IsVUFBSSxLQUFLLFlBQVksTUFBTyxNQUFLLFVBQVU7QUFDM0MsWUFBTSxVQUFVLE9BQU8scUJBQXFCO0FBQzVDLFdBQUssWUFBWSxPQUFPLElBQUk7QUFBQSxJQUM5QjtBQUNBLE1BQUUsV0FBVztBQUNiLFdBQU8sV0FBVyxNQUFNLFdBQVcsR0FBRztBQUFBLEVBQ3hDO0FBQUEsRUFFUSxZQUFZLE9BQW9CLE1BQXNCO0FBQzVELFVBQU0sVUFBVSxPQUFPLHFCQUFxQjtBQUU1QyxRQUFJLEtBQUssT0FBTyxvQkFBb0IsTUFBTztBQUMzQyxVQUFNLE1BQXdDO0FBQUEsTUFDNUMsTUFBTSxDQUFDLElBQUksQ0FBQztBQUFBLE1BQUcsT0FBTyxDQUFDLEdBQUcsQ0FBQztBQUFBLE1BQUcsS0FBSyxDQUFDLEdBQUcsQ0FBQztBQUFBLE1BQUcsUUFBUSxDQUFDLEdBQUcsQ0FBQztBQUFBLE1BQUcsUUFBUSxDQUFDLEdBQUcsRUFBRTtBQUFBLE1BQ3pFLGFBQWEsQ0FBQyxJQUFJLENBQUM7QUFBQSxNQUFHLGNBQWMsQ0FBQyxHQUFHLENBQUM7QUFBQSxNQUFHLFFBQVEsQ0FBQyxJQUFJLENBQUM7QUFBQSxNQUFHLFdBQVcsQ0FBQyxHQUFHLENBQUM7QUFBQSxNQUFHLFFBQVEsQ0FBQyxHQUFHLEVBQUU7QUFBQSxNQUFHLE9BQU8sQ0FBQyxHQUFHLENBQUM7QUFBQSxJQUMvRztBQUNBLFVBQU0sSUFBSSxJQUFJLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQztBQUM1QixVQUFNLE1BQU0sWUFBWSxRQUFRLEdBQUcsRUFBRSxDQUFDLENBQUMsSUFBSTtBQUMzQyxVQUFNLE1BQU0sWUFBWSxRQUFRLEdBQUcsRUFBRSxDQUFDLENBQUMsSUFBSTtBQUMzQyxVQUFNLFVBQVUsSUFBSSxvQkFBb0I7QUFDeEMsV0FBTyxXQUFXLE1BQU07QUFDdEIsWUFBTSxVQUFVLE9BQU8sb0JBQW9CO0FBQzNDLFlBQU0sTUFBTSxlQUFlLE1BQU07QUFDakMsWUFBTSxNQUFNLGVBQWUsTUFBTTtBQUFBLElBQ25DLEdBQUcsR0FBRztBQUFBLEVBQ1I7QUFBQTtBQUFBLEVBSVEsVUFBZ0I7QUFDdEIsUUFBSSxLQUFLLGNBQWMsS0FBTSxRQUFPLGFBQWEsS0FBSyxTQUFTO0FBQy9ELFNBQUssWUFBWSxPQUFPLFdBQVcsTUFBTTtBQUN2QyxXQUFLLFlBQVk7QUFDakIsWUFBTSxPQUFpQixFQUFFLE1BQU0sS0FBSyxNQUFNLE9BQU8sS0FBSyxVQUFVLFdBQVcsS0FBSyxVQUFVO0FBQzFGLFdBQUssT0FBTyxVQUFVLEtBQUssUUFBUSxJQUFJO0FBQUEsSUFDekMsR0FBRyxHQUFHO0FBQUEsRUFDUjtBQUFBO0FBQUEsRUFHQSxxQkFBMkI7QUFDekIsUUFBSSxLQUFLLFNBQVMsU0FBVSxNQUFLLG9CQUFvQjtBQUFBLEVBQ3ZEO0FBQUE7QUFBQSxFQUdBLFVBQWdCO0FBQ2QsZUFBVyxRQUFRLEtBQUssSUFBSSxVQUFVLGdCQUFnQixLQUFLLFFBQVEsR0FBc0I7QUFDdkYsV0FBSyxPQUFPO0FBQUEsSUFDZDtBQUNBLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQTtBQUFBLEVBR0EsVUFBZ0I7QUFyK0RsQjtBQXMrREksU0FBSyxXQUFXO0FBQ2hCLFFBQUksS0FBSyxjQUFjLE1BQU07QUFDM0IsYUFBTyxhQUFhLEtBQUssU0FBUztBQUNsQyxXQUFLLFlBQVk7QUFBQSxJQUNuQjtBQUNBLFFBQUksS0FBSyxjQUFlLFFBQU8sYUFBYSxLQUFLLGFBQWE7QUFDOUQsUUFBSSxLQUFLLGNBQWUsUUFBTyxhQUFhLEtBQUssYUFBYTtBQUM5RCxRQUFJLEtBQUssUUFBUyxzQkFBcUIsS0FBSyxPQUFPO0FBQ25ELFNBQUssVUFBVTtBQUNmLFFBQUksS0FBSyxlQUFlO0FBQ3RCLGFBQU8sb0JBQW9CLFVBQVUsS0FBSyxhQUFhO0FBQ3ZELFdBQUssZ0JBQWdCO0FBQUEsSUFDdkI7QUFDQSxlQUFXLE1BQU0sS0FBSyxXQUFZLGdCQUFlLE9BQU8sRUFBRTtBQUMxRCxTQUFLLFdBQVcsTUFBTTtBQUN0QixlQUFLLHdCQUFMLG1CQUEwQjtBQUMxQixTQUFLLHNCQUFzQjtBQUMzQixTQUFLLGNBQWM7QUFDbkIsZUFBSyxZQUFMLG1CQUFjO0FBQ2QsU0FBSyxVQUFVO0FBQ2YsU0FBSyxRQUFRO0FBQ2IsU0FBSyxXQUFXO0FBQ2hCLFNBQUssZUFBZTtBQUNwQixTQUFLLFVBQVU7QUFDZixTQUFLLGdCQUFnQixVQUFVLFVBQVUsUUFBUSxVQUFVLGFBQWEsUUFBUTtBQUNoRixlQUFLLGVBQUwsbUJBQWlCO0FBQ2pCLFNBQUssYUFBYTtBQUNsQixlQUFLLFVBQUwsbUJBQVk7QUFDWixTQUFLLFFBQVE7QUFDYixTQUFLLE1BQU0sUUFBUTtBQUFBLEVBQ3JCO0FBQ0Y7OztBRS8vREEsSUFBQUMsbUJBQXFDOzs7QUNIckMsSUFBQUMsbUJBQTJCO0FBWXBCLElBQU0sZUFBTixjQUEyQix1QkFBTTtBQUFBLEVBSXRDLFlBQVksS0FBVSxNQUFzQjtBQUMxQyxVQUFNLEdBQUc7QUFIWCxTQUFRLFVBQVU7QUFJaEIsU0FBSyxPQUFPO0FBQUEsRUFDZDtBQUFBLEVBRUEsU0FBZTtBQUNiLFVBQU0sRUFBRSxXQUFXLFFBQVEsSUFBSTtBQUUvQixTQUFLLFlBQVksU0FBUywyQkFBMkI7QUFDckQsU0FBSyxRQUFRLFNBQVMsdUJBQXVCO0FBQzdDLFlBQVEsUUFBUSxLQUFLLEtBQUssS0FBSztBQUMvQixjQUFVLFNBQVMsaUJBQWlCO0FBQ3BDLGNBQVUsU0FBUyxLQUFLLEVBQUUsTUFBTSxLQUFLLEtBQUssS0FBSyxDQUFDO0FBRWhELFVBQU0sTUFBTSxVQUFVLFVBQVUsRUFBRSxLQUFLLDBCQUEwQixDQUFDO0FBQ2xFLFVBQU0sU0FBUyxJQUFJLFNBQVMsVUFBVSxFQUFFLE1BQU0sS0FBSyxLQUFLLFVBQVUsS0FBSyxDQUFDO0FBQ3hFLFdBQU8saUJBQWlCLFNBQVMsTUFBTTtBQW5DM0M7QUFvQ00sV0FBSyxVQUFVO0FBQ2YsdUJBQUssTUFBSyxhQUFWO0FBQ0EsV0FBSyxNQUFNO0FBQUEsSUFDYixDQUFDO0FBQ0QsVUFBTSxLQUFLLElBQUksU0FBUyxVQUFVO0FBQUEsTUFDaEMsTUFBTSxLQUFLLEtBQUssT0FBTztBQUFBLE1BQ3ZCLEtBQUssS0FBSyxLQUFLLFNBQVMsZ0JBQWdCO0FBQUEsSUFDMUMsQ0FBQztBQUNELE9BQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUNqQyxXQUFLLFVBQVU7QUFDZixXQUFLLEtBQUssVUFBVTtBQUNwQixXQUFLLE1BQU07QUFBQSxJQUNiLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFQSxVQUFnQjtBQW5EbEI7QUFvREksU0FBSyxVQUFVLE1BQU07QUFDckIsUUFBSSxDQUFDLEtBQUssUUFBUyxrQkFBSyxNQUFLLGFBQVY7QUFBQSxFQUNyQjtBQUNGOzs7QUNqRE8sSUFBTSxlQUFnRDtBQUFBLEVBQzNELFNBQVM7QUFBQSxFQUNULE1BQU07QUFBQSxFQUNOLE1BQU07QUFBQSxFQUNOLE9BQU87QUFBQSxFQUNQLE9BQU87QUFBQSxFQUNQLE9BQU87QUFBQSxFQUNQLE1BQU07QUFBQSxFQUNOLFFBQVE7QUFDVjtBQUdPLElBQU0sY0FBK0M7QUFBQSxFQUMxRCxTQUFTO0FBQUEsRUFDVCxNQUFNO0FBQUEsRUFDTixNQUFNO0FBQUEsRUFDTixPQUFPO0FBQUEsRUFDUCxPQUFPO0FBQUEsRUFDUCxPQUFPO0FBQUEsRUFDUCxNQUFNO0FBQUEsRUFDTixRQUFRO0FBQ1Y7QUFHTyxJQUFNLGVBQWdEO0FBQUEsRUFDM0QsU0FBUztBQUFBLEVBQ1QsTUFBTTtBQUFBLEVBQ04sTUFBTTtBQUFBLEVBQ04sT0FBTztBQUFBLEVBQ1AsT0FBTztBQUFBLEVBQ1AsT0FBTztBQUFBLEVBQ1AsTUFBTTtBQUFBLEVBQ04sUUFBUTtBQUNWO0FBdUJPLFNBQVMsU0FBUyxPQUF3QztBQUMvRCxNQUFJLE1BQU0sT0FBUSxRQUFPLE1BQU07QUFDL0IsTUFBSSxNQUFNLFFBQVMsUUFBTyxFQUFFLE1BQU0sV0FBVyxTQUFTLE1BQU0sUUFBUTtBQUNwRSxTQUFPO0FBQ1Q7QUFHTyxTQUFTLGNBQWMsT0FBNEI7QUFDeEQsUUFBTSxTQUFTLE1BQU07QUFDckIsTUFBSSxDQUFDLE9BQVEsUUFBTztBQUNwQixTQUFPLGFBQWEsT0FBTyxJQUFJO0FBQ2pDO0FBaUJPLFNBQVMsYUFBYSxNQUFzQjtBQUNqRCxRQUFNLE9BQU8sS0FBSyxNQUFNLEdBQUcsRUFBRSxJQUFJLEtBQUs7QUFDdEMsUUFBTSxNQUFNLEtBQUssWUFBWSxHQUFHO0FBQ2hDLFNBQU8sTUFBTSxJQUFJLEtBQUssTUFBTSxHQUFHLEdBQUcsSUFBSTtBQUN4QztBQUdPLFNBQVMsa0JBQWtCLEtBQXNCO0FBQ3RELFNBQU8sZ0NBQWdDLEtBQUssSUFBSSxLQUFLLENBQUM7QUFDeEQ7QUFHTyxTQUFTLFVBQVUsT0FBd0I7QUFDaEQsU0FBTyxnQ0FBZ0MsTUFBTSxTQUFTLElBQUksS0FBSyxDQUFDO0FBQ2xFO0FBR0EsSUFBTSxvQkFBNEM7QUFBQSxFQUNoRCxNQUFNO0FBQUEsRUFDTixLQUFLO0FBQUEsRUFDTCxRQUFRO0FBQUEsRUFDUixnQkFBZ0I7QUFBQSxFQUNoQixXQUFXO0FBQ2I7QUFZTyxTQUFTLFdBQVcsS0FBOEI7QUFDdkQsUUFBTSxPQUFPLE9BQU8sSUFBSSxLQUFLO0FBQzdCLFFBQU0sTUFBTSxJQUFJLFFBQVEsR0FBRztBQUMzQixNQUFJLE9BQU8sRUFBRyxRQUFPO0FBQ3JCLFFBQU0sU0FBUyxJQUFJLE1BQU0sR0FBRyxHQUFHLEVBQUUsWUFBWTtBQUM3QyxNQUFJLENBQUMsNkJBQTZCLEtBQUssTUFBTSxFQUFHLFFBQU87QUFDdkQsTUFBSSxXQUFXLFNBQVUsUUFBTyxFQUFFLFFBQVEsUUFBUSxJQUFJLE1BQU0sTUFBTSxDQUFDLEdBQUcsT0FBTyxJQUFJLE1BQU0sR0FBRztBQUMxRixNQUFJO0FBQ0YsVUFBTSxJQUFJLElBQUksSUFBSSxHQUFHO0FBQ3JCLFdBQU87QUFBQSxNQUNMO0FBQUEsTUFDQSxRQUFRLEVBQUUsWUFBWTtBQUFBLE1BQ3RCLE9BQU8sRUFBRSxhQUFhLElBQUksT0FBTyxLQUFLO0FBQUEsTUFDdEMsTUFBTSxFQUFFLGFBQWEsSUFBSSxNQUFNLEtBQUs7QUFBQSxJQUN0QztBQUFBLEVBQ0YsU0FBUTtBQUNOLFdBQU8sRUFBRSxRQUFRLFFBQVEsSUFBSSxPQUFPLElBQUksTUFBTSxHQUFHO0FBQUEsRUFDbkQ7QUFDRjtBQUdPLFNBQVMsYUFBYSxLQUFxQjtBQUNoRCxRQUFNLE9BQU8sV0FBVyxHQUFHO0FBQzNCLE1BQUksQ0FBQyxLQUFNLFFBQU87QUFDbEIsTUFBSSxLQUFLLFdBQVcsWUFBWTtBQUM5QixRQUFJLEtBQUssTUFBTTtBQUNiLFlBQU0sT0FBTyxLQUFLLEtBQUssTUFBTSxHQUFHLEVBQUUsT0FBTyxPQUFPLEVBQUUsSUFBSSxLQUFLLEtBQUs7QUFDaEUsYUFBTyxhQUFhLElBQUksRUFBRSxLQUFLLEtBQUs7QUFBQSxJQUN0QztBQUNBLFdBQU8sa0JBQWtCLEtBQUssT0FBTyxZQUFZLENBQUMsS0FBSztBQUFBLEVBQ3pEO0FBQ0EsTUFBSSxLQUFLLFdBQVcsU0FBVSxRQUFPO0FBQ3JDLFFBQU0sT0FBTyxLQUFLLE9BQU8sUUFBUSxXQUFXLEVBQUU7QUFDOUMsU0FBTyxRQUFRO0FBQ2pCO0FBR08sU0FBUyxhQUFhLEtBQXFCO0FBQ2hELFFBQU0sT0FBTyxXQUFXLEdBQUc7QUFDM0IsTUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixNQUFJLEtBQUssV0FBVyxZQUFZO0FBQzlCLFFBQUksS0FBSyxLQUFNLFFBQU8sVUFBVSxLQUFLLElBQUk7QUFDekMsUUFBSSxLQUFLLE1BQU8sUUFBTyxjQUFjLEtBQUssS0FBSztBQUMvQyxXQUFPLGtCQUFrQixLQUFLLE9BQU8sWUFBWSxDQUFDLEtBQUs7QUFBQSxFQUN6RDtBQUNBLE1BQUksS0FBSyxXQUFXLFNBQVUsUUFBTztBQUNyQyxRQUFNLE9BQU8sS0FBSyxPQUFPLFFBQVEsV0FBVyxFQUFFO0FBQzlDLFNBQU8sT0FBTyxRQUFRLElBQUksS0FBSztBQUNqQztBQUdPLFNBQVMsYUFBYSxPQUE0QjtBQUN2RCxRQUFNLFNBQVMsU0FBUyxLQUFLO0FBQzdCLFFBQU0sUUFBUSxNQUFNLFFBQVEsSUFBSSxLQUFLO0FBQ3JDLE1BQUksUUFBUSxDQUFDLFVBQVUsSUFBSSxFQUFHLFFBQU87QUFDckMsT0FBSSxpQ0FBUSxVQUFTLFVBQVUsT0FBTyxJQUFLLFFBQU8sYUFBYSxPQUFPLEdBQUc7QUFDekUsTUFBSSxpQ0FBUSxLQUFNLFFBQU8sT0FBTztBQUNoQyxNQUFJLGlDQUFRLFFBQVMsUUFBTyxPQUFPO0FBQ25DLFNBQU8sTUFBTTtBQUNmO0FBR08sU0FBUyxrQkFBa0IsTUFBYyxLQUFzQjtBQUNwRSxRQUFNLFdBQVcsUUFBUSxJQUFJLEtBQUs7QUFDbEMsTUFBSSxDQUFDLFFBQVMsUUFBTztBQUNyQixNQUFJLGFBQWEsT0FBTyxJQUFJLEtBQUssRUFBRyxRQUFPO0FBQzNDLFFBQU0sT0FBTyxXQUFXLEdBQUc7QUFDM0IsTUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixTQUFPLFFBQVEsWUFBWSxNQUFNLEtBQUssT0FBTyxZQUFZO0FBQzNEOzs7QUMzSUEsSUFBTSxjQUF5QztBQUFBLEVBQzdDLElBQUk7QUFBQSxFQUFRLFVBQVU7QUFBQSxFQUFRLFFBQVE7QUFBQSxFQUN0QyxLQUFLO0FBQUEsRUFBUyxLQUFLO0FBQUEsRUFBUyxNQUFNO0FBQUEsRUFBUyxLQUFLO0FBQUEsRUFBUyxNQUFNO0FBQUEsRUFBUyxLQUFLO0FBQUEsRUFBUyxLQUFLO0FBQUEsRUFBUyxNQUFNO0FBQUEsRUFDMUcsS0FBSztBQUFBLEVBQVMsS0FBSztBQUFBLEVBQVMsS0FBSztBQUFBLEVBQVMsTUFBTTtBQUFBLEVBQVMsS0FBSztBQUFBLEVBQVMsS0FBSztBQUFBLEVBQVMsS0FBSztBQUFBLEVBQVMsS0FBSztBQUFBLEVBQ3hHLEtBQUs7QUFBQSxFQUFTLEtBQUs7QUFBQSxFQUFTLEtBQUs7QUFBQSxFQUFTLE1BQU07QUFBQSxFQUFTLEtBQUs7QUFBQSxFQUFTLEtBQUs7QUFBQSxFQUM1RSxLQUFLO0FBQUEsRUFDTCxJQUFJO0FBQ047QUFFTyxTQUFTLFVBQVUsS0FBd0I7QUFDaEQsU0FBTyxZQUFZLElBQUksWUFBWSxDQUFDLEtBQUs7QUFDM0M7QUFFQSxTQUFTLFVBQVUsTUFBd0U7QUFDekYsUUFBTSxRQUFRLEtBQUssWUFBWSxHQUFHO0FBQ2xDLFFBQU0sTUFBTSxTQUFTLElBQUksS0FBSyxNQUFNLEdBQUcsS0FBSyxJQUFJO0FBQ2hELFFBQU0sT0FBTyxTQUFTLElBQUksS0FBSyxNQUFNLFFBQVEsQ0FBQyxJQUFJO0FBQ2xELFFBQU0sTUFBTSxLQUFLLFlBQVksR0FBRztBQUNoQyxRQUFNLE1BQU0sTUFBTSxJQUFJLEtBQUssTUFBTSxNQUFNLENBQUMsRUFBRSxZQUFZLElBQUk7QUFDMUQsUUFBTSxPQUFPLE1BQU0sSUFBSSxLQUFLLE1BQU0sR0FBRyxHQUFHLElBQUk7QUFDNUMsU0FBTyxFQUFFLEtBQUssTUFBTSxLQUFLLEtBQUs7QUFDaEM7QUFXTyxJQUFNLGFBQU4sTUFBaUI7QUFBQSxFQVl0QixZQUFZLE1BQWlCO0FBVjdCLFNBQVEsVUFBd0IsQ0FBQztBQUNqQyxTQUFRLFlBQXNCLENBQUM7QUFDL0IsU0FBUSxZQUFzQixDQUFDO0FBQy9CLFNBQVEsWUFBc0IsQ0FBQztBQUMvQixTQUFRLFlBQVksb0JBQUksSUFBd0I7QUFDaEQsU0FBUSxZQUFZLG9CQUFJLElBQXdCO0FBQ2hELFNBQVEsZ0JBQWdCLG9CQUFJLElBQXdCO0FBQ3BELFNBQVEsUUFBUTtBQUNoQixTQUFRLFFBQVE7QUFHZCxTQUFLLFNBQVMsV0FBVyxPQUFPLEtBQUssUUFBUTtBQUFBLEVBQy9DO0FBQUEsRUFFQSxJQUFJLE9BQWU7QUFDakIsV0FBTyxLQUFLLFFBQVE7QUFBQSxFQUN0QjtBQUFBLEVBRUEsSUFBSSxVQUFtQjtBQUNyQixXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQU1BLE1BQU0sUUFBUSxPQUFlO0FBbkgvQjtBQW9ISSxRQUFJLEtBQUssU0FBUyxDQUFDLFNBQVMsQ0FBQyxLQUFLLE1BQU8sUUFBTyxLQUFLLFFBQVE7QUFFN0QsVUFBTSxRQUFRLEtBQUssT0FBTyxTQUFTO0FBQ25DLFVBQU0sUUFBUSxNQUFNO0FBQ3BCLFVBQU0sVUFBd0IsSUFBSSxNQUFNLEtBQUs7QUFDN0MsVUFBTSxZQUFZLElBQUksTUFBYyxLQUFLO0FBQ3pDLFVBQU0sWUFBWSxJQUFJLE1BQWMsS0FBSztBQUN6QyxVQUFNLFlBQVksSUFBSSxNQUFjLEtBQUs7QUFDekMsVUFBTSxZQUFZLG9CQUFJLElBQXdCO0FBQzlDLFVBQU0sWUFBWSxvQkFBSSxJQUF3QjtBQUM5QyxVQUFNLGdCQUFnQixvQkFBSSxJQUF3QjtBQUVsRCxhQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixZQUFNLElBQUksTUFBTSxDQUFDO0FBQ2pCLFlBQU0sRUFBRSxLQUFLLE1BQU0sS0FBSyxLQUFLLElBQUksVUFBVSxFQUFFLElBQUk7QUFDakQsWUFBTSxRQUFvQjtBQUFBLFFBQ3hCLE1BQU0sRUFBRTtBQUFBLFFBQ1I7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0EsTUFBTSxVQUFVLEdBQUc7QUFBQSxRQUNuQixTQUFPLE9BQUUsU0FBRixtQkFBUSxVQUFTO0FBQUEsTUFDMUI7QUFDQSxjQUFRLENBQUMsSUFBSTtBQUNiLGdCQUFVLENBQUMsSUFBSSxLQUFLLFlBQVk7QUFDaEMsZ0JBQVUsQ0FBQyxJQUFJLEVBQUUsS0FBSyxZQUFZO0FBQ2xDLGdCQUFVLENBQUMsSUFBSSxRQUFRLEtBQUssSUFBSSxJQUFJLE1BQU0sR0FBRyxFQUFFO0FBQy9DLGdCQUFVLElBQUksTUFBTSxNQUFNLEtBQUs7QUFDL0IsWUFBTSxVQUFVLFVBQVUsQ0FBQztBQUMzQixVQUFJLENBQUMsVUFBVSxJQUFJLE9BQU8sRUFBRyxXQUFVLElBQUksU0FBUyxLQUFLO0FBQ3pELFlBQU0sVUFBVSxLQUFLLFlBQVk7QUFDakMsVUFBSSxDQUFDLGNBQWMsSUFBSSxPQUFPLEVBQUcsZUFBYyxJQUFJLFNBQVMsS0FBSztBQUFBLElBQ25FO0FBRUEsU0FBSyxVQUFVO0FBQ2YsU0FBSyxZQUFZO0FBQ2pCLFNBQUssWUFBWTtBQUNqQixTQUFLLFlBQVk7QUFDakIsU0FBSyxZQUFZO0FBQ2pCLFNBQUssWUFBWTtBQUNqQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLFFBQVE7QUFDYixTQUFLLFFBQVE7QUFDYixXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHQSxhQUFtQjtBQUNqQixTQUFLLFFBQVE7QUFDYixTQUFLLFFBQVE7QUFBQSxFQUNmO0FBQUEsRUFFQSxPQUFPLE1BQWlDO0FBQ3RDLFNBQUssTUFBTTtBQUNYLFdBQU8sS0FBSyxVQUFVLElBQUksSUFBSSxLQUFLO0FBQUEsRUFDckM7QUFBQSxFQUVBLE9BQU8sTUFBaUM7QUFDdEMsU0FBSyxNQUFNO0FBQ1gsVUFBTSxJQUFJLEtBQUssS0FBSyxFQUFFLFlBQVk7QUFDbEMsUUFBSSxDQUFDLEVBQUcsUUFBTztBQUVmLFdBQU8sS0FBSyxVQUFVLElBQUksQ0FBQyxLQUFLLEtBQUssY0FBYyxJQUFJLENBQUMsS0FBSztBQUFBLEVBQy9EO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBT0EsT0FBTyxPQUFlLFFBQVEsSUFBaUI7QUFDN0MsU0FBSyxNQUFNO0FBQ1gsVUFBTSxJQUFJLE1BQU0sS0FBSyxFQUFFLFlBQVk7QUFDbkMsUUFBSSxDQUFDLEVBQUcsUUFBTyxDQUFDO0FBRWhCLFVBQU0sSUFBSSxLQUFLLFFBQVE7QUFDdkIsVUFBTSxPQUFzQixDQUFDO0FBQzdCLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLFlBQU0sS0FBSyxLQUFLLFVBQVUsQ0FBQztBQUMzQixVQUFJLE9BQU87QUFDWCxZQUFNLFNBQVMsR0FBRyxRQUFRLENBQUM7QUFDM0IsVUFBSSxXQUFXLEVBQUcsUUFBTztBQUFBLGVBQ2hCLFNBQVMsRUFBRyxRQUFPO0FBQUEsZUFDbkIsS0FBSyxVQUFVLENBQUMsRUFBRSxRQUFRLENBQUMsS0FBSyxFQUFHLFFBQU87QUFDbkQsVUFBSSxTQUFTLEVBQUc7QUFFaEIsWUFBTSxJQUFJLEtBQUssUUFBUSxDQUFDO0FBQ3hCLFdBQUssS0FBSztBQUFBLFFBQ1IsT0FBTztBQUFBLFFBQ1AsT0FBTyxPQUFPO0FBQUEsUUFDZDtBQUFBLFFBQ0EsU0FBUyxFQUFFLEtBQUs7QUFBQSxRQUNoQixPQUFPLEtBQUssVUFBVSxDQUFDO0FBQUEsUUFDdkIsU0FBUyxFQUFFLEtBQUs7QUFBQSxNQUNsQixDQUFDO0FBQUEsSUFDSDtBQUVBLFNBQUs7QUFBQSxNQUFLLENBQUMsR0FBRyxNQUNaLEVBQUUsT0FBTyxFQUFFLFFBQ1gsRUFBRSxVQUFVLEVBQUUsV0FDZCxFQUFFLFFBQVEsRUFBRSxTQUNaLEVBQUUsVUFBVSxFQUFFLFdBQ2QsRUFBRSxNQUFNLEtBQUssY0FBYyxFQUFFLE1BQU0sSUFBSTtBQUFBLElBQ3pDO0FBRUEsVUFBTSxNQUFNLFFBQVEsSUFBSSxRQUFRLEtBQUs7QUFDckMsV0FBTyxLQUFLLE1BQU0sR0FBRyxHQUFHLEVBQUUsSUFBSSxRQUFNLEVBQUUsT0FBTyxFQUFFLE9BQU8sT0FBTyxFQUFFLE1BQU0sRUFBRTtBQUFBLEVBQ3pFO0FBQ0Y7QUFHTyxTQUFTLFNBQStDLElBQU8sSUFBb0M7QUFDeEcsTUFBSTtBQUNKLFFBQU0sUUFBUSxNQUFNO0FBQ2xCLFFBQUksVUFBVSxRQUFXO0FBQ3ZCLG1CQUFhLEtBQUs7QUFDbEIsY0FBUTtBQUFBLElBQ1Y7QUFBQSxFQUNGO0FBQ0EsUUFBTSxVQUFXLElBQUksU0FBa0I7QUFDckMsVUFBTTtBQUNOLFlBQVEsV0FBVyxNQUFNO0FBQ3ZCLGNBQVE7QUFDUixTQUFHLEdBQUcsSUFBSTtBQUFBLElBQ1osR0FBRyxFQUFFO0FBQUEsRUFDUDtBQUNBLFVBQVEsU0FBUztBQUNqQixTQUFPO0FBQ1Q7OztBSHZNQSxJQUFNLGNBQTBGO0FBQUEsRUFDOUYsRUFBRSxPQUFPLFFBQVEsTUFBTSxRQUFRLEdBQUcsTUFBTSxLQUFLLFdBQVc7QUFBQSxFQUN4RCxFQUFFLE9BQU8sU0FBUyxNQUFNLFNBQVMsR0FBRyxNQUFNLEtBQUssS0FBSztBQUFBLEVBQ3BELEVBQUUsT0FBTyxTQUFTLE1BQU0sU0FBUyxHQUFHLE1BQU0sS0FBSyxLQUFLO0FBQUEsRUFDcEQsRUFBRSxPQUFPLFNBQVMsTUFBTSxTQUFTLEdBQUcsTUFBTSxLQUFLLEtBQUs7QUFBQSxFQUNwRCxFQUFFLE9BQU8sT0FBTyxNQUFNLFFBQVEsR0FBRyxPQUFPLEtBQUssTUFBTTtBQUFBLEVBQ25ELEVBQUUsT0FBTyxVQUFVLE1BQU0sVUFBVSxHQUFHLE1BQU0sS0FBSyxLQUFLO0FBQUEsRUFDdEQsRUFBRSxPQUFPLFFBQVEsTUFBTSxRQUFRLEdBQUcsTUFBTSxLQUFLLEtBQUs7QUFDcEQ7QUFFQSxJQUFNQyxhQUFZO0FBRWxCLFNBQVNDLFlBQVcsR0FBb0I7QUFDdEMsU0FBTyxPQUFPLGdCQUFLLEVBQUUsRUFDbEIsUUFBUSxNQUFNLE9BQU8sRUFDckIsUUFBUSxNQUFNLE1BQU0sRUFDcEIsUUFBUSxNQUFNLE1BQU0sRUFDcEIsUUFBUSxNQUFNLFFBQVEsRUFDdEIsUUFBUSxNQUFNLE9BQU87QUFDMUI7QUFFQSxTQUFTLE9BQU8sT0FBdUI7QUFDckMsU0FBTyxnQkFBZ0JBLFlBQVcsS0FBSyxDQUFDLGtDQUFrQ0EsWUFBVyxLQUFLLENBQUM7QUFDN0Y7QUFNTyxJQUFNLGdCQUFOLE1BQU0sY0FBYTtBQUFBLEVBa0N4QixZQUFZLEtBQVUsUUFBc0IsUUFBZ0I7QUE5QjVELFNBQVEsUUFBNEI7QUFDcEMsU0FBUSxPQUFrQztBQUMxQyxTQUFRLFdBQXNDO0FBQzlDLFNBQVEsV0FBVztBQUNuQixTQUFRLFNBQVM7QUFDakIsU0FBUSxpQkFBaUI7QUFDekIsU0FBUSxtQkFBbUI7QUFFM0I7QUFBQSxTQUFRLGNBQWM7QUFDdEIsU0FBUSxZQUFpQztBQUN6QyxTQUFRLFlBQXdCLENBQUM7QUFDakMsU0FBUSxlQUFlO0FBQ3ZCLFNBQVEsa0JBQWtCLFNBQVMsTUFBTTtBQUN2QyxVQUFJLEtBQUssU0FBUyxTQUFTLENBQUMsS0FBSyxNQUFPO0FBQ3hDLFdBQUssa0JBQWtCO0FBQUEsSUFDekIsR0FBRyxHQUFHO0FBQ04sU0FBUSxlQUFlLENBQUMsTUFBd0IsS0FBSyxZQUFZLENBQUM7QUFDbEUsU0FBUSxlQUFlLENBQUMsTUFBbUIsS0FBSyxZQUFZLENBQUM7QUFDN0QsU0FBUSxnQkFBZ0IsQ0FBQyxNQUFtQixLQUFLLGFBQWEsQ0FBQztBQUMvRCxTQUFRLGdCQUFnQixDQUFDLE1BQW1CLEtBQUssYUFBYSxDQUFDO0FBQy9ELFNBQVEsYUFBYSxDQUFDLE1BQTJCLEtBQUssVUFBVSxDQUFDO0FBQ2pFLFNBQVEscUJBQXFCLENBQUMsTUFBMEIsS0FBSyxlQUFlLENBQUM7QUFDN0UsU0FBUSxhQUFhLENBQUMsTUFBMEIsS0FBSyxjQUFjLENBQUM7QUFDcEUsU0FBUSxXQUFXLE1BQVksS0FBSyxhQUFhO0FBQ2pELFNBQVEsWUFBZ0M7QUFDeEMsU0FBUSxXQUErQjtBQUN2QyxTQUFRLFlBQTJCO0FBRW5DO0FBQUEsU0FBUSxZQUFnQztBQUd0QyxTQUFLLE1BQU07QUFDWCxTQUFLLFNBQVM7QUFDZCxTQUFLLFNBQVM7QUFBQSxFQUNoQjtBQUFBLEVBRUEsUUFBUSxPQUEwQixNQUFNLE9BQTRCLENBQUMsR0FBUztBQUM1RSxTQUFLLFdBQVc7QUFDaEIsU0FBSyxPQUFPO0FBQ1osU0FBSyxXQUFXO0FBQ2hCLFNBQUssY0FBYztBQUNuQixTQUFLLG1CQUFtQjtBQUN4QixTQUFLLE1BQU0sS0FBSyxRQUFRLEdBQUcsSUFBSTtBQUMvQixTQUFLLGVBQWU7QUFBQSxFQUN0QjtBQUFBO0FBQUEsRUFHQSxlQUFlLE1BQWMsT0FBMEIsTUFBTSxPQUE0QixDQUFDLEdBQVM7QUFDakcsU0FBSyxXQUFXO0FBQ2hCLFNBQUssT0FBTztBQUNaLFNBQUssV0FBVztBQUNoQixTQUFLLGNBQWM7QUFDbkIsU0FBSyxtQkFBbUI7QUFDeEIsU0FBSyxNQUFNLEtBQUssUUFBUSxHQUFHLElBQUk7QUFDL0IsU0FBSyxlQUFlO0FBQUEsRUFDdEI7QUFBQSxFQUVBLGFBQWEsTUFBTSxXQUFXLE9BQXFCLE1BQU0sT0FBNEIsQ0FBQyxHQUFTO0FBQzdGLFNBQUssV0FBVztBQUNoQixTQUFLLE9BQU87QUFDWixTQUFLLFNBQVM7QUFDZCxTQUFLLGlCQUFpQjtBQUN0QixTQUFLLE1BQU0sS0FBSyxhQUFhLEdBQUcsSUFBSTtBQUFBLEVBQ3RDO0FBQUE7QUFBQSxFQUdBLFVBQWdCO0FBQ2QsU0FBSyxXQUFXO0FBQ2hCLFNBQUssWUFBWTtBQUNqQixTQUFLLGFBQWE7QUFBQSxFQUNwQjtBQUFBLEVBRUEsUUFBYztBQUNaLFVBQU0sT0FBTyxLQUFLO0FBQ2xCLFNBQUssYUFBYTtBQUNsQixTQUFLLG9CQUFvQjtBQUV6QixRQUFJLFNBQVMsV0FBWSxNQUFLLGFBQWEsV0FBVyxNQUFNLEVBQUUsT0FBTyxLQUFLLENBQUM7QUFBQSxhQUNsRSxTQUFTLE1BQU8sTUFBSyxRQUFRLE1BQU0sRUFBRSxPQUFPLEtBQUssQ0FBQztBQUFBLEVBQzdEO0FBQUE7QUFBQSxFQUlRLE1BQU0sTUFBYyxPQUE0QixDQUFDLEdBQVM7QUFDaEUsVUFBTSxPQUFPLEtBQUs7QUFDbEIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssT0FBTztBQUNaLFVBQU0sUUFBUSxTQUFTLGNBQWMsS0FBSztBQUMxQyxVQUFNLFlBQVk7QUFDbEIsUUFBSSxLQUFLLE1BQU8sT0FBTSxVQUFVLElBQUksZUFBZTtBQUNuRCxVQUFNLGFBQWEsaUJBQWlCLEtBQUssUUFBUSxFQUFFO0FBQ25ELFVBQU0sWUFBWTtBQUNsQixhQUFTLEtBQUssWUFBWSxLQUFLO0FBQy9CLFNBQUssUUFBUTtBQUNiLFVBQU0saUJBQWlCLFNBQVMsS0FBSyxZQUFZO0FBQ2pELFVBQU0saUJBQWlCLFNBQVMsS0FBSyxZQUFZO0FBQ2pELFVBQU0saUJBQWlCLFVBQVUsS0FBSyxhQUFhO0FBRW5ELFVBQU0saUJBQWlCLFVBQVUsS0FBSyxlQUFlLElBQUk7QUFDekQsVUFBTSxpQkFBaUIsZUFBZSxLQUFLLGtCQUFrQjtBQUM3RCxhQUFTLGlCQUFpQixXQUFXLEtBQUssWUFBWSxJQUFJO0FBQzFELFNBQUssYUFBYSxLQUFLO0FBQ3ZCLFNBQUssZUFBZTtBQUNwQixTQUFLLFlBQVk7QUFBQSxFQUNuQjtBQUFBLEVBRVEsZUFBcUI7QUFDM0IsU0FBSyxnQkFBZ0I7QUFDckIsUUFBSSxDQUFDLEtBQUssTUFBTztBQUNqQixTQUFLLE1BQU0sb0JBQW9CLFNBQVMsS0FBSyxZQUFZO0FBQ3pELFNBQUssTUFBTSxvQkFBb0IsU0FBUyxLQUFLLFlBQVk7QUFDekQsU0FBSyxNQUFNLG9CQUFvQixVQUFVLEtBQUssYUFBYTtBQUMzRCxTQUFLLE1BQU0sb0JBQW9CLFVBQVUsS0FBSyxlQUFlLElBQUk7QUFDakUsU0FBSyxNQUFNLG9CQUFvQixlQUFlLEtBQUssa0JBQWtCO0FBQ3JFLGFBQVMsb0JBQW9CLFdBQVcsS0FBSyxZQUFZLElBQUk7QUFDN0QsU0FBSyxNQUFNLE9BQU87QUFDbEIsU0FBSyxRQUFRO0FBQ2IsU0FBSyxPQUFPO0FBQUEsRUFDZDtBQUFBLEVBRVEsYUFBYSxNQUF5QjtBQUM1QyxlQUFXLFFBQVEsTUFBTSxLQUFLLEtBQUssaUJBQThCLGtCQUFrQixDQUFDLEdBQUc7QUFDckYsb0NBQVEsTUFBTSxLQUFLLFFBQVEsWUFBWSxLQUFLO0FBQUEsSUFDOUM7QUFBQSxFQUNGO0FBQUEsRUFFUSxpQkFBdUI7QUFDN0IsV0FBTyxXQUFXLE1BQU07QUE3TTVCO0FBOE1NLHVCQUFLLFVBQUwsbUJBQVksY0FBZ0MseUJBQTVDLG1CQUFrRTtBQUFBLElBQ3BFLEdBQUcsQ0FBQztBQUFBLEVBQ047QUFBQSxFQU1RLG1CQUFrQztBQUN4QyxRQUFJLENBQUMsS0FBSyxNQUFPLFFBQU8sQ0FBQztBQUN6QixXQUFPLE1BQU0sS0FBSyxLQUFLLE1BQU0saUJBQThCLGNBQWEsU0FBUyxDQUFDLEVBQy9FLE9BQU8sQ0FBQyxPQUFPLE9BQU8sU0FBUyxpQkFBaUIsR0FBRyxpQkFBaUIsSUFBSTtBQUFBLEVBQzdFO0FBQUE7QUFBQSxFQUdRLGlCQUF1QjtBQUM3QixVQUFNLFNBQVMsU0FBUztBQUN4QixTQUFLLFlBQVksVUFBVSxXQUFXLFNBQVMsUUFBUSxPQUFPLE9BQU8sVUFBVSxhQUFhLFNBQVM7QUFBQSxFQUN2RztBQUFBLEVBRVEsc0JBQTRCO0FBbE90QztBQW1PSSxVQUFNLFVBQVUsS0FBSztBQUNyQixTQUFLLFlBQVk7QUFDakIsUUFBSSxXQUFXLFFBQVEsYUFBYTtBQUNsQyxjQUFRLE1BQU07QUFDZDtBQUFBLElBQ0Y7QUFDQSxVQUFNLFFBQU8sVUFBSyxPQUFPLE9BQU8sSUFBSSxLQUFLLE1BQU0sTUFBbEMsbUJBQXFDLE1BQU07QUFDeEQsVUFBTSxNQUFNLDZCQUFNLGNBQTJCO0FBQzdDLEtBQUMsK0JBQU8sU0FBUCxtQkFBYyxVQUFkO0FBQUEsRUFDSDtBQUFBO0FBQUEsRUFHUSxjQUFvQjtBQUMxQixXQUFPLFdBQVcsTUFBTTtBQWhQNUI7QUFpUE0sVUFBSSxDQUFDLEtBQUssTUFBTztBQUNqQixVQUFJLEtBQUssU0FBUyxPQUFPO0FBQ3ZCLG1CQUFLLE1BQU0sY0FBZ0MsbUJBQW1CLE1BQTlELG1CQUFpRTtBQUNqRTtBQUFBLE1BQ0Y7QUFDQSxZQUFNLFNBQVEsVUFBSyxNQUFNLGNBQTJCLGdCQUFnQixNQUF0RCxZQUEyRCxLQUFLLGlCQUFpQixFQUFFLENBQUM7QUFDbEcscUNBQU87QUFBQSxJQUNULEdBQUcsQ0FBQztBQUFBLEVBQ047QUFBQTtBQUFBLEVBR1Esa0JBQWlDO0FBNVAzQztBQTZQSSxVQUFNLEtBQUssU0FBUztBQUNwQixRQUFJLENBQUMsTUFBTSxHQUFDLFVBQUssVUFBTCxtQkFBWSxTQUFTLEtBQUssUUFBTztBQUM3QyxVQUFNLFNBQVMsR0FBRyxRQUFxQixtQkFBbUI7QUFDMUQsUUFBSSxpQ0FBUSxRQUFRLFVBQVcsUUFBTyxLQUFLLE9BQU8sUUFBUSxTQUFTO0FBQ25FLFVBQU0sTUFBTSxHQUFHLFFBQXFCLGdCQUFnQjtBQUNwRCxRQUFJLDJCQUFLLFFBQVEsT0FBUSxRQUFPLEtBQUssSUFBSSxRQUFRLE1BQU0sSUFBSSxJQUFJLFFBQVEsU0FBUyxFQUFFO0FBQ2xGLFVBQU0sTUFBTSxHQUFHLFFBQXFCLGdCQUFnQjtBQUNwRCxRQUFJLDJCQUFLLFFBQVEsT0FBUSxRQUFPLE9BQU8sSUFBSSxRQUFRLE1BQU07QUFDekQsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUVRLGFBQWEsS0FBMEI7QUFDN0MsUUFBSSxDQUFDLE9BQU8sQ0FBQyxLQUFLLE1BQU87QUFDekIsVUFBTSxNQUFNLElBQUksUUFBUSxHQUFHO0FBQzNCLFVBQU0sT0FBTyxJQUFJLE1BQU0sR0FBRyxHQUFHO0FBQzdCLFVBQU0sT0FBTyxJQUFJLE1BQU0sTUFBTSxDQUFDO0FBQzlCLFFBQUksS0FBeUI7QUFDN0IsUUFBSSxTQUFTLEtBQUs7QUFDaEIsV0FBSyxLQUFLLE1BQU0sY0FBYyxxQkFBcUIsS0FBSyxVQUFVLElBQUksQ0FBQyxJQUFJO0FBQUEsSUFDN0UsV0FBVyxTQUFTLEtBQUs7QUFDdkIsWUFBTSxLQUFLLEtBQUssUUFBUSxHQUFHO0FBQzNCLFlBQU0sSUFBSSxLQUFLLE1BQU0sR0FBRyxFQUFFO0FBQzFCLFlBQU0sSUFBSSxLQUFLLE1BQU0sS0FBSyxDQUFDO0FBQzNCLFdBQUssS0FBSyxNQUFNLGNBQWMsa0JBQWtCLEtBQUssVUFBVSxDQUFDLENBQUMsa0JBQWtCLEtBQUssVUFBVSxDQUFDLENBQUMsSUFBSTtBQUFBLElBQzFHLFdBQVcsU0FBUyxPQUFPO0FBQ3pCLFdBQUssS0FBSyxNQUFNLGNBQWMsa0JBQWtCLEtBQUssVUFBVSxJQUFJLENBQUMsSUFBSTtBQUFBLElBQzFFO0FBQ0EsNkJBQUk7QUFBQSxFQUNOO0FBQUEsRUFFUSxVQUFVLEdBQW1CO0FBQ25DLFdBQU8sT0FBTyxRQUFRLGVBQWUsSUFBSSxTQUFTLElBQUksT0FBTyxDQUFDLElBQUksRUFBRSxRQUFRLE1BQU0sS0FBSztBQUFBLEVBQ3pGO0FBQUE7QUFBQTtBQUFBLEVBS1EsZUFBZSxHQUF1QjtBQUM1QyxRQUFJLEVBQUUsV0FBVyxFQUFHO0FBQ3BCLFVBQU0sT0FBUSxFQUFFLE9BQW1CLFFBQVEsZ0JBQWdCO0FBQzNELFFBQUksQ0FBQyxLQUFNO0FBQ1gsVUFBTSxNQUFNLEtBQUssUUFBcUIsaUJBQWlCO0FBQ3ZELFVBQU0sT0FBTywyQkFBSztBQUNsQixRQUFJLENBQUMsT0FBTyxDQUFDLEtBQU07QUFDbkIsTUFBRSxlQUFlO0FBQ2pCLFNBQUssZ0JBQWdCO0FBQ3JCLFNBQUssWUFBWTtBQUNqQixTQUFLLFdBQVc7QUFDaEIsUUFBSSxVQUFVLElBQUksc0JBQXNCO0FBQ3hDLGFBQVMsaUJBQWlCLGVBQWUsS0FBSyxVQUFVO0FBQ3hELGFBQVMsaUJBQWlCLGFBQWEsS0FBSyxRQUFRO0FBQ3BELGFBQVMsaUJBQWlCLGlCQUFpQixLQUFLLFFBQVE7QUFBQSxFQUMxRDtBQUFBLEVBRVEsY0FBYyxHQUF1QjtBQW5UL0M7QUFvVEksVUFBTSxNQUFNLEtBQUs7QUFDakIsVUFBTSxPQUFPLEtBQUs7QUFDbEIsUUFBSSxDQUFDLE9BQU8sQ0FBQyxLQUFNO0FBQ25CLFVBQU0sTUFBTSxTQUFTLGlCQUFpQixFQUFFLFNBQVMsRUFBRSxPQUFPO0FBQzFELFVBQU0sUUFBTyxnQ0FBSyxRQUFxQix1QkFBMUIsWUFBZ0Q7QUFDN0QsUUFBSSxRQUFRLFNBQVMsT0FBTyxLQUFLLGtCQUFrQixNQUFNO0FBQ3ZELFlBQU0sT0FBTyxLQUFLLHNCQUFzQjtBQUN4QyxXQUFLLGFBQWEsS0FBSyxFQUFFLFVBQVUsS0FBSyxNQUFNLEtBQUssU0FBUyxJQUFJLE9BQU8sS0FBSyxXQUFXO0FBQUEsSUFDekY7QUFFQSxVQUFNLE1BQU0sS0FBSyxzQkFBc0I7QUFDdkMsUUFBSSxFQUFFLFVBQVUsSUFBSSxNQUFNLEdBQUksTUFBSyxhQUFhO0FBQUEsYUFDdkMsRUFBRSxVQUFVLElBQUksU0FBUyxHQUFJLE1BQUssYUFBYTtBQUFBLEVBQzFEO0FBQUEsRUFFUSxlQUFxQjtBQUMzQixVQUFNLE1BQU0sS0FBSztBQUNqQixVQUFNLE9BQU8sS0FBSztBQUNsQixRQUFJLE9BQU8sTUFBTTtBQUNmLFlBQU0sTUFBTSxNQUFNLEtBQUssS0FBSyxpQkFBOEIsaUJBQWlCLENBQUMsRUFDekUsSUFBSSxDQUFDLE9BQU8sR0FBRyxRQUFRLFdBQVcsRUFBRSxFQUNwQyxPQUFPLE9BQU87QUFDakIsV0FBSyxPQUFPLGNBQWMsR0FBRztBQUFBLElBQy9CO0FBQ0EsU0FBSyxnQkFBZ0I7QUFBQSxFQUN2QjtBQUFBLEVBRVEsa0JBQXdCO0FBL1VsQztBQWdWSSxhQUFTLG9CQUFvQixlQUFlLEtBQUssVUFBVTtBQUMzRCxhQUFTLG9CQUFvQixhQUFhLEtBQUssUUFBUTtBQUN2RCxhQUFTLG9CQUFvQixpQkFBaUIsS0FBSyxRQUFRO0FBQzNELGVBQUssY0FBTCxtQkFBZ0IsVUFBVSxPQUFPO0FBQ2pDLFNBQUssWUFBWTtBQUNqQixTQUFLLFdBQVc7QUFBQSxFQUNsQjtBQUFBO0FBQUEsRUFJUSxVQUFrQjtBQUN4QixXQUFPO0FBQUEsUUFDSCxLQUFLLFVBQVUsSUFBSSxDQUFDO0FBQUE7QUFBQTtBQUFBLHlDQUdhLFNBQVMsVUFBVSxFQUFFLENBQUMsK0NBQStDQSxZQUFXLEtBQUssUUFBUSxDQUFDO0FBQUEseUVBQzlELEtBQUssZUFBZSxDQUFDO0FBQUE7QUFBQSxrSUFFb0MsS0FBSyxPQUFPLFdBQVcsS0FBSyxNQUFNLEVBQUUsTUFBTTtBQUFBO0FBQUEsd0RBRXBILEtBQUssYUFBYSxDQUFDO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFPekU7QUFBQSxFQUVRLGVBQXVCO0FBQzdCLFVBQU0sVUFBVSxLQUFLLE9BQU8sV0FBVyxLQUFLLE1BQU07QUFDbEQsV0FBTyxRQUFRLElBQUksQ0FBQyxNQUFNO0FBQ3hCLFlBQU0sUUFBUSxFQUFFLFNBQVM7QUFDekIsYUFBTyxvREFBb0RBLFlBQVcsS0FBSyxDQUFDLFNBQVNBLFlBQVcsRUFBRSxJQUFJLENBQUM7QUFBQSxJQUN6RyxDQUFDLEVBQUUsS0FBSyxFQUFFO0FBQUEsRUFDWjtBQUFBO0FBQUEsRUFHUSxvQkFBMEI7QUFDaEMsVUFBTSxJQUFJLEtBQUssU0FBUyxLQUFLO0FBQzdCLFNBQUssWUFBWSxLQUFLLGNBQWMsQ0FBQztBQUNyQyxVQUFNLFNBQXFCLFlBQVksSUFBSSxDQUFDLE9BQU8sRUFBRSxJQUFJLEVBQUUsT0FBTyxHQUFHLEVBQUUsR0FBRyxPQUFPLENBQUMsRUFBRSxFQUFFO0FBQ3RGLFVBQU0sT0FBTyxJQUFJLElBQUksT0FBTyxJQUFJLENBQUMsTUFBTSxDQUFDLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQztBQUNqRCxVQUFNLE9BQU8sQ0FBQyxVQUE0QjtBQTNYOUM7QUE0WE0sWUFBTSxPQUFPLFlBQVksS0FBSyxDQUFDLE1BQU0sRUFBRSxVQUFVLE1BQU0sSUFBSSxLQUFLLFlBQVksWUFBWSxTQUFTLENBQUM7QUFDbEcsWUFBTSxPQUFPLEtBQUssbUJBQW1CLE9BQU8sSUFBSTtBQUNoRCxVQUFJLEtBQUssYUFBYSxJQUFJLEVBQUc7QUFDN0IsaUJBQUssSUFBSSxLQUFLLEtBQUssTUFBbkIsbUJBQXNCLE1BQU0sS0FBSztBQUFBLElBQ25DO0FBRUEsUUFBSSxHQUFHO0FBQ0wsWUFBTSxPQUFPLEtBQUssT0FBTyxXQUFXLE9BQU8sR0FBRyxFQUFFO0FBQ2hELFdBQUssZUFBZSxLQUFLLFVBQVU7QUFDbkMsaUJBQVcsS0FBSyxLQUFNLE1BQUssRUFBRSxLQUFLO0FBRWxDLFlBQU0sU0FBUyxLQUFLLE9BQU8sV0FBVyxPQUFPLENBQUM7QUFDOUMsVUFBSSxVQUFVLENBQUMsS0FBSyxLQUFLLENBQUMsTUFBTSxFQUFFLE1BQU0sU0FBUyxPQUFPLElBQUksRUFBRyxNQUFLLE1BQU07QUFBQSxJQUM1RSxPQUFPO0FBQ0wsV0FBSyxlQUFlO0FBQ3BCLFlBQU0sU0FBUyxLQUFLLElBQUksTUFBTSxTQUFTLEVBQ3BDLEtBQUssQ0FBQyxHQUFHLE1BQUc7QUE1WXJCO0FBNFl5Qix5QkFBRSxTQUFGLG1CQUFRLFVBQVMsUUFBTSxPQUFFLFNBQUYsbUJBQVEsVUFBUztBQUFBLE9BQUUsRUFDMUQsTUFBTSxHQUFHLEVBQUU7QUFDZCxpQkFBVyxLQUFLLFFBQVE7QUFDdEIsY0FBTSxRQUFRLEtBQUssT0FBTyxXQUFXLE9BQU8sRUFBRSxJQUFJO0FBQ2xELFlBQUksTUFBTyxNQUFLLEtBQUs7QUFBQSxNQUN2QjtBQUFBLElBQ0Y7QUFDQSxTQUFLLFlBQVksT0FBTyxPQUFPLENBQUMsTUFBTSxFQUFFLE1BQU0sU0FBUyxDQUFDO0FBQUEsRUFDMUQ7QUFBQSxFQUVRLG1CQUNOLE9BQ0EsTUFDYztBQUNkLFVBQU0sT0FBTyxNQUFNLFFBQVE7QUFDM0IsVUFBTSxPQUF3QixPQUFPLFNBQVMsS0FBSztBQUNuRCxXQUFPO0FBQUEsTUFDTCxLQUFLLFFBQVEsTUFBTSxJQUFJO0FBQUEsTUFDdkI7QUFBQSxNQUNBLE1BQU0sYUFBYSxNQUFNLElBQUk7QUFBQSxNQUM3QixPQUFPLE9BQU8sWUFBYSxhQUFhLElBQUksS0FBSztBQUFBLE1BQ2pELE1BQU0sT0FBTyxTQUFVLFlBQVksSUFBSSxLQUFLO0FBQUEsTUFDNUMsWUFBWSxNQUFNO0FBQUEsTUFDbEIsS0FBSyxPQUFPLFNBQVMsS0FBSztBQUFBLE1BQzFCLE1BQU0sTUFBTTtBQUFBLE1BQ1osTUFBTSxNQUFNO0FBQUEsSUFDZDtBQUFBLEVBQ0Y7QUFBQSxFQUVRLGlCQUF5QjtBQUMvQixTQUFLLGtCQUFrQjtBQUN2QixVQUFNLFFBQWtCLENBQUM7QUFDekIsUUFBSSxLQUFLLFdBQVc7QUFDbEIsWUFBTSxLQUFLLCtCQUErQixLQUFLLFdBQVcsS0FBSyxXQUFXLElBQUksQ0FBQyxRQUFRO0FBQUEsSUFDekY7QUFDQSxRQUFJLFNBQVMsS0FBSztBQUNsQixlQUFXLEtBQUssS0FBSyxXQUFXO0FBQzlCLFVBQUksVUFBVSxFQUFHO0FBQ2pCLFlBQU0sUUFBUSxFQUFFLE1BQU0sTUFBTSxHQUFHLE1BQU07QUFDckMsZ0JBQVUsTUFBTTtBQUNoQixVQUFJLENBQUMsTUFBTSxPQUFRO0FBQ25CLFlBQU0sS0FBSyxLQUFLLGFBQWEsR0FBRyxPQUFPLEVBQUUsTUFBTSxNQUFNLENBQUM7QUFBQSxJQUN4RDtBQUNBLFFBQUksS0FBSyxhQUFjLE9BQU0sS0FBSyxnREFBZ0Q7QUFDbEYsUUFBSSxDQUFDLE1BQU0sT0FBUSxPQUFNLEtBQUssd0NBQXdDO0FBQ3RFLFdBQU8sTUFBTSxLQUFLLEVBQUU7QUFBQSxFQUN0QjtBQUFBLEVBRVEsYUFBYSxHQUFhLE9BQXVCLE9BQXVCO0FBQzlFLFdBQU8sK0NBQStDLEVBQUUsRUFBRTtBQUFBLGdFQUNFQSxZQUFXLEVBQUUsQ0FBQyxDQUFDLHNDQUFzQyxLQUFLO0FBQUEsUUFDbEgsTUFBTSxJQUFJLENBQUMsTUFBTSxLQUFLLFdBQVcsR0FBRyxLQUFLLENBQUMsRUFBRSxLQUFLLEVBQUUsQ0FBQztBQUFBO0FBQUEsRUFFMUQ7QUFBQSxFQUVRLFdBQVcsR0FBaUIsUUFBeUI7QUFDM0QsV0FBTywyQkFBMkIsU0FBUyx5QkFBeUIsRUFBRSxtQkFBbUJBLFlBQVcsRUFBRSxHQUFHLENBQUMsSUFBSSxTQUFTLHFCQUFxQixFQUFFLGVBQWUsRUFBRSxJQUFJO0FBQUEsa0NBQ3JJLE9BQU8sRUFBRSxLQUFLLENBQUMsSUFBSSxTQUFTLEVBQUUsTUFBTSxFQUFFLENBQUM7QUFBQSxpRUFDUkEsWUFBVyxFQUFFLElBQUksQ0FBQywrQ0FBK0NBLFlBQVcsRUFBRSxLQUFLLENBQUMsa0NBQWtDQSxZQUFXLEVBQUUsS0FBSyxDQUFDLHNCQUFzQkEsWUFBVyxFQUFFLEdBQUcsQ0FBQztBQUFBLGdCQUNqT0EsWUFBVyxFQUFFLFVBQVUsQ0FBQztBQUFBLG1FQUMyQixTQUFTLFFBQVEsRUFBRSxDQUFDO0FBQUE7QUFBQSxFQUVyRjtBQUFBLEVBRVEsYUFBYSxHQUEwQjtBQUM3QyxVQUFNLFVBQVUsS0FBSyxPQUFPLFNBQVMsSUFBSTtBQUN6QyxRQUFJLEVBQUUsS0FBTSxRQUFPLFFBQVEsS0FBSyxDQUFDLE1BQUc7QUE5Y3hDO0FBOGMyQyw2QkFBUyxDQUFDLE1BQVYsbUJBQWEsVUFBUyxFQUFFO0FBQUEsS0FBSTtBQUNuRSxRQUFJLEVBQUUsSUFBSyxRQUFPLFFBQVEsS0FBSyxDQUFDLE1BQUc7QUEvY3ZDO0FBK2MwQyw2QkFBUyxDQUFDLE1BQVYsbUJBQWEsU0FBUSxFQUFFO0FBQUEsS0FBRztBQUNoRSxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHUSxjQUFjLE9BQW9DO0FBQ3hELFVBQU0sSUFBSSxNQUFNLEtBQUs7QUFDckIsUUFBSSxDQUFDLEVBQUcsUUFBTztBQUNmLFFBQUksQ0FBQyw4QkFBOEIsS0FBSyxDQUFDLEVBQUcsUUFBTztBQUNuRCxXQUFPO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxNQUFNO0FBQUEsTUFDTixNQUFNLGFBQWEsQ0FBQyxLQUFLO0FBQUEsTUFDekIsT0FBTyxhQUFhO0FBQUEsTUFDcEIsTUFBTSxZQUFZO0FBQUEsTUFDbEIsWUFBWSxhQUFhLENBQUM7QUFBQSxNQUMxQixLQUFLO0FBQUEsTUFDTCxNQUFNLGFBQWEsQ0FBQztBQUFBLE1BQ3BCLEtBQUs7QUFBQSxJQUNQO0FBQUEsRUFDRjtBQUFBLEVBRVEsaUJBQWlDO0FBQ3ZDLFdBQU8sS0FBSyxVQUFVLFFBQVEsQ0FBQyxNQUFNLEVBQUUsS0FBSztBQUFBLEVBQzlDO0FBQUEsRUFFUSxhQUFhLEdBQWlCLEtBQXdCO0FBQzVELFFBQUksS0FBSztBQUNULFFBQUksRUFBRSxTQUFTLFVBQVUsRUFBRSxLQUFLO0FBQzlCLFVBQUksQ0FBQyxrQkFBa0IsRUFBRSxHQUFHLEdBQUc7QUFDN0IsWUFBSSx3QkFBTyxtQ0FBbUM7QUFDOUM7QUFBQSxNQUNGO0FBQ0EsV0FBSyxLQUFLLE9BQU8saUJBQWlCLEVBQUUsTUFBTSxFQUFFLE1BQU0sTUFBTSxRQUFRLEtBQUssRUFBRSxLQUFLLE1BQU0sRUFBRSxNQUFNLE9BQU8sRUFBRSxPQUFPLE1BQU0sRUFBRSxLQUFLLENBQUM7QUFBQSxJQUMxSCxXQUFXLEVBQUUsTUFBTTtBQUNqQixXQUFLLEtBQUssT0FBTyxpQkFBaUI7QUFBQSxRQUNoQyxNQUFNLEVBQUU7QUFBQSxRQUNSLE1BQU0sRUFBRTtBQUFBLFFBQ1IsTUFBTSxFQUFFO0FBQUEsUUFDUixNQUFNLEVBQUU7QUFBQSxRQUNSLE9BQU8sRUFBRTtBQUFBLFFBQ1QsTUFBTSxFQUFFO0FBQUEsTUFDVixDQUFDO0FBQUEsSUFDSDtBQUNBLFFBQUksQ0FBQyxHQUFJO0FBQ1QsU0FBSyxZQUFZLEVBQUU7QUFDbkIsUUFBSSxVQUFVLElBQUksZUFBZTtBQUNqQyxTQUFLLE9BQU8sVUFBVTtBQUN0QixXQUFPLFdBQVcsTUFBTTtBQUN0QixVQUFJLEtBQUssU0FBUyxTQUFTLENBQUMsS0FBSyxNQUFPO0FBQ3hDLFdBQUssa0JBQWtCO0FBQUEsSUFDekIsR0FBRyxHQUFHO0FBQUEsRUFDUjtBQUFBLEVBRVEsb0JBQTBCO0FBQ2hDLFFBQUksQ0FBQyxLQUFLLE1BQU87QUFDakIsVUFBTSxNQUFNLEtBQUssTUFBTSxjQUEyQixtQkFBbUI7QUFDckUsUUFBSSxLQUFLO0FBQ1AsV0FBSyxtQkFBbUIsSUFBSTtBQUM1QixVQUFJLFlBQVksS0FBSyxlQUFlO0FBQ3BDLFdBQUssYUFBYSxHQUFHO0FBQ3JCLFVBQUksWUFBWSxLQUFLO0FBQUEsSUFDdkI7QUFDQSxVQUFNLFFBQVEsS0FBSyxNQUFNLGNBQTJCLG9CQUFvQjtBQUN4RSxRQUFJLE1BQU8sT0FBTSxjQUFjLE9BQU8sS0FBSyxPQUFPLFdBQVcsS0FBSyxNQUFNLEVBQUUsTUFBTTtBQUNoRixVQUFNLFFBQVEsS0FBSyxNQUFNLGNBQTJCLGlCQUFpQjtBQUNyRSxRQUFJLE1BQU8sT0FBTSxZQUFZLEtBQUssYUFBYTtBQUFBLEVBQ2pEO0FBQUE7QUFBQSxFQUdRLGFBQWEsR0FBZ0I7QUFyaEJ2QztBQXNoQkksVUFBTSxPQUFPLGFBQUUsV0FBRixtQkFBaUMsWUFBakMsNEJBQTJDO0FBQ3hELFFBQUksQ0FBQyxPQUFPLEdBQUMsVUFBSyxVQUFMLG1CQUFZLFNBQVMsTUFBTTtBQUN4QyxVQUFNLFFBQVEsS0FBSyxVQUFVLE9BQU8sQ0FBQyxHQUFHLE1BQU0sSUFBSSxFQUFFLE1BQU0sUUFBUSxDQUFDLEtBQUssS0FBSyxZQUFZLElBQUk7QUFDN0YsUUFBSSxLQUFLLGVBQWUsTUFBTztBQUMvQixRQUFJLElBQUksWUFBWSxJQUFJLGdCQUFnQixJQUFJLGVBQWUsSUFBSTtBQUM3RCxXQUFLLGVBQWU7QUFDcEIsWUFBTSxNQUFNLElBQUk7QUFDaEIsVUFBSSxZQUFZLEtBQUssZUFBZTtBQUNwQyxXQUFLLGFBQWEsR0FBRztBQUNyQixVQUFJLFlBQVk7QUFBQSxJQUNsQjtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBSVEsZUFBdUI7QUFDN0IsVUFBTSxPQUFPO0FBQUEsTUFDWCxFQUFFLElBQUksV0FBVyxHQUFHLE1BQU0sR0FBRyxRQUFRO0FBQUEsTUFDckMsRUFBRSxJQUFJLFdBQVcsR0FBRyxNQUFNLEdBQUcsUUFBUSxHQUFHLE9BQU8sS0FBSyxPQUFPLFNBQVMsSUFBSSxFQUFFLE1BQU0sRUFBRTtBQUFBLE1BQ2xGLEVBQUUsSUFBSSxZQUFZLEdBQUcsT0FBTyxHQUFHLFNBQVMsR0FBRyxLQUFLO0FBQUEsSUFDbEQ7QUFDQSxXQUFPO0FBQUEsUUFDSCxLQUFLLFVBQVUsSUFBSSxDQUFDO0FBQUE7QUFBQTtBQUFBLFlBR2hCLEtBQUssSUFBSSxDQUFDLE1BQU0sNENBQTRDLEtBQUssV0FBVyxFQUFFLEtBQUssZ0JBQWdCLEVBQUUsbUJBQW1CLEVBQUUsRUFBRSxLQUFLLFNBQVMsRUFBRSxHQUFHLEVBQUUsQ0FBQyxTQUFTLEVBQUUsQ0FBQyxVQUFVLEVBQUUsSUFBSSxnQ0FBZ0MsRUFBRSxDQUFDLFlBQVksRUFBRSxXQUFXLEVBQUUsS0FBSyxFQUFFLENBQUM7QUFBQTtBQUFBLG1EQUU3TSxLQUFLLGlCQUFpQixDQUFDO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQUt4RTtBQUFBLEVBRVEsbUJBQTJCO0FBQ2pDLFFBQUksS0FBSyxXQUFXLFVBQVcsUUFBTyxLQUFLLGdCQUFnQjtBQUMzRCxRQUFJLEtBQUssV0FBVyxXQUFZLFFBQU8sS0FBSyxpQkFBaUI7QUFDN0QsV0FBTyxLQUFLLGdCQUFnQjtBQUFBLEVBQzlCO0FBQUEsRUFFUSxrQkFBMEI7QUFDaEMsVUFBTSxNQUFNLEtBQUssZ0JBQWdCO0FBQ2pDLFVBQU0sT0FBTyxLQUFLLE9BQU87QUFDekIsV0FBTztBQUFBO0FBQUEsVUFFRCxLQUFLLFdBQVcsUUFBUSxRQUFXLEtBQUssWUFBWSxRQUFRO0FBQUEsTUFDNUQsRUFBRSxHQUFHLFNBQVMsR0FBRyxLQUFLO0FBQUEsTUFDdEIsRUFBRSxHQUFHLFVBQVUsR0FBRyxLQUFLO0FBQUEsTUFDdkIsRUFBRSxHQUFHLFFBQVEsR0FBRyxLQUFLO0FBQUEsSUFDdkIsR0FBRyxNQUFNLE1BQU0sQ0FBQyxDQUFDO0FBQUEsVUFDZixLQUFLLFdBQVcsUUFBUSxRQUFXLEtBQUssV0FBVyxnQkFBZ0IsS0FBSyxPQUFPLGFBQWEsTUFBTSxDQUFDLENBQUM7QUFBQSxVQUNwRyxLQUFLLFdBQVcsVUFBVSxRQUFXLEtBQUssV0FBVyxpQkFBaUIsS0FBSyxPQUFPLGNBQWMsUUFBUSxDQUFDLENBQUM7QUFBQSxVQUMxRyxLQUFLO0FBQUEsTUFBVztBQUFBLE1BQVE7QUFBQSxNQUN4QjtBQUFBLElBQTRFLENBQUM7QUFBQTtBQUFBO0FBQUEsVUFHN0UsS0FBSyxXQUFXLE1BQU0sUUFBVyxLQUFLLFlBQVksVUFBVTtBQUFBLE1BQzVELEVBQUUsR0FBRyxRQUFRLEdBQUcsS0FBSztBQUFBLE1BQ3JCLEVBQUUsR0FBRyxRQUFRLEdBQUcsSUFBSTtBQUFBLE1BQ3BCLEVBQUUsR0FBRyxPQUFPLEdBQUcsSUFBSTtBQUFBLElBQ3JCLEdBQUcsS0FBSyxPQUFPLFlBQVksTUFBTSxDQUFDLENBQUM7QUFBQSxVQUNqQyxLQUFLLFdBQVcsUUFBUSxRQUFXLEtBQUssV0FBVyxXQUFXLEtBQUssT0FBTyxZQUFZLFdBQVcsTUFBTSxDQUFDLENBQUM7QUFBQTtBQUFBO0FBQUEsVUFHekcsS0FBSyxXQUFXLFFBQVEsUUFBVyxLQUFLLFlBQVksUUFBUTtBQUFBLE1BQzVELEVBQUUsR0FBRyxPQUFPLEdBQUcsWUFBWTtBQUFBLE1BQzNCLEVBQUUsR0FBRyxPQUFPLEdBQUcsWUFBWTtBQUFBLE1BQzNCLEVBQUUsR0FBRyxRQUFRLEdBQUcsT0FBTztBQUFBLElBQ3pCLEdBQUcsS0FBSyxPQUFPLFlBQVksUUFBUSxDQUFDLENBQUM7QUFBQSxVQUNuQyxLQUFLLFdBQVcsUUFBUSxNQUFNLEdBQUcsV0FBVyxNQUFNLEdBQUcsS0FBSyw4RUFBOEUsQ0FBQztBQUFBO0FBQUE7QUFBQSxVQUd6SSxLQUFLLFdBQVcsV0FBVyxRQUFXLEtBQUssV0FBVyxrQkFBa0IsS0FBSyxPQUFPLFFBQVEsRUFBRSxtQkFBbUIsT0FBTyxTQUFTLENBQUMsQ0FBQztBQUFBO0FBQUEsRUFFM0k7QUFBQSxFQUVRLGtCQUEwQjtBQUNoQyxVQUFNLE1BQU0sS0FBSyxPQUFPLFNBQVMsSUFBSTtBQUNyQyxVQUFNLE9BQU8sSUFBSSxJQUFJLENBQUMsTUFBTTtBQUMxQixZQUFNLFNBQVMsS0FBSyxPQUFPLGtCQUFrQixLQUFLLFFBQVEsRUFBRSxFQUFFO0FBQzlELFlBQU0sTUFBTSxhQUFhLENBQUM7QUFDMUIsYUFBTyw4Q0FBOENBLFlBQVcsRUFBRSxFQUFFLENBQUM7QUFBQSxtREFDeEIsU0FBUyxRQUFRLEVBQUUsQ0FBQztBQUFBLGlEQUN0QkEsWUFBVyxFQUFFLFNBQVMsU0FBUyxDQUFDLGtDQUFrQ0EsWUFBVyxFQUFFLFNBQVMsU0FBUyxDQUFDLHVCQUF1QixlQUFlLEdBQUcsRUFBRSxDQUFDO0FBQUEsd0NBQ3ZKQSxZQUFXLEVBQUUsSUFBSSxDQUFDLGFBQWFBLFlBQVcsR0FBRyxDQUFDO0FBQUEsVUFDNUUsS0FBSyxXQUFXLFNBQVMsRUFBRSxFQUFFLElBQUksQ0FBQyxRQUFRLFFBQVEsRUFBRSxJQUFJLEVBQUUsQ0FBQztBQUFBO0FBQUEsSUFFakUsQ0FBQyxFQUFFLEtBQUssRUFBRTtBQUNWLFdBQU87QUFBQSxvREFDeUMsUUFBUSxvQ0FBb0M7QUFBQSxvRUFDNUIsU0FBUyxRQUFRLEVBQUUsQ0FBQztBQUFBLEVBQ3RGO0FBQUEsRUFFUSxtQkFBMkI7QUFDakMsVUFBTSxPQUFPLEtBQUssT0FBTztBQUN6QixXQUFPO0FBQUE7QUFBQSxVQUVELEtBQUssV0FBVyxVQUFVLDBCQUEwQixLQUFLLFdBQVcsbUJBQW1CLEtBQUssT0FBTyxnQkFBZ0IsUUFBUSxDQUFDLENBQUM7QUFBQSxVQUM3SCxLQUFLLFdBQVcsUUFBUSxpQkFBaUIsS0FBSyxZQUFZLFFBQVE7QUFBQSxNQUNsRSxFQUFFLEdBQUcsS0FBSyxHQUFHLE1BQU07QUFBQSxNQUNuQixFQUFFLEdBQUcsTUFBTSxHQUFHLE9BQU87QUFBQSxNQUNyQixFQUFFLEdBQUcsTUFBTSxHQUFHLE9BQU87QUFBQSxJQUN2QixHQUFHLE9BQU8sSUFBSSxHQUFHLE1BQU0sQ0FBQyxDQUFDO0FBQUEsVUFDdkIsS0FBSyxXQUFXLE9BQU8sa0NBQWtDLHVDQUF1QyxDQUFDO0FBQUE7QUFBQTtBQUFBLHNHQUdMLFNBQVMsWUFBWSxFQUFFLENBQUM7QUFBQSw4RkFDaEMsU0FBUyxTQUFTLEVBQUUsQ0FBQztBQUFBLEVBQ2pIO0FBQUEsRUFFUSxVQUFVLE9BQXVCO0FBQ3ZDLFdBQU87QUFBQSx3Q0FDNkJBLFlBQVcsS0FBSyxDQUFDO0FBQUEsa0ZBQ3lCLFNBQVMsS0FBSyxFQUFFLENBQUM7QUFBQTtBQUFBLEVBRWpHO0FBQUEsRUFFUSxXQUFXLE9BQWUsS0FBeUIsU0FBeUI7QUFDbEYsVUFBTSxVQUFVLE1BQU0sU0FBU0EsWUFBVyxHQUFHLENBQUMsWUFBWTtBQUMxRCxXQUFPLHdEQUF3REEsWUFBVyxLQUFLLENBQUMsT0FBTyxPQUFPLFNBQVMsT0FBTztBQUFBLEVBQ2hIO0FBQUEsRUFFUSxZQUNOLEtBQ0EsU0FDQSxPQUNBLE9BQ1E7QUFDUixXQUFPLHlDQUF5QyxRQUFRLGdCQUFnQkEsWUFBVyxLQUFLLENBQUMsTUFBTSxFQUFFLElBQUksUUFBUSxJQUFJLENBQUMsTUFBTSx1Q0FBdUNBLFlBQVcsR0FBRyxDQUFDLGlCQUFpQkEsWUFBVyxFQUFFLENBQUMsQ0FBQyxtQkFBbUIsRUFBRSxNQUFNLFFBQVEsU0FBUyxPQUFPLElBQUksRUFBRSxNQUFNLFFBQVEsd0JBQXdCLEVBQUUsSUFBSUEsWUFBVyxFQUFFLENBQUMsQ0FBQyxXQUFXLEVBQUUsS0FBSyxFQUFFLENBQUM7QUFBQSxFQUN6VjtBQUFBLEVBRVEsV0FBVyxLQUFhLElBQWEsT0FBd0I7QUFDbkUsV0FBTywwRUFBMEVBLFlBQVcsR0FBRyxDQUFDLElBQUksUUFBUSxnQkFBZ0JBLFlBQVcsS0FBSyxDQUFDLE1BQU0sRUFBRSxHQUFHLEtBQUssYUFBYSxFQUFFO0FBQUEsRUFDOUs7QUFBQSxFQUVRLGtCQUEwQjtBQUNoQyxRQUFJO0FBQ0YsWUFBTSxNQUFNLFdBQVcsYUFBYSxRQUFRRCxVQUFTLEtBQUssRUFBRTtBQUM1RCxVQUFJLE9BQU8sT0FBTyxPQUFPLElBQUssUUFBTyxLQUFLLE1BQU0sTUFBTSxHQUFHO0FBQUEsSUFDM0QsU0FBUTtBQUFBLElBRVI7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRVEsaUJBQXVCO0FBQzdCLFVBQU0sUUFBUSxLQUFLLE9BQU8sZ0JBQWdCO0FBQzFDLFVBQU0sVUFBVSxNQUFNLElBQUksQ0FBQyxRQUFRO0FBQUEsTUFDakMsTUFBTSxHQUFHO0FBQUEsTUFDVCxPQUFPLEdBQUc7QUFBQSxNQUNWLEtBQUssR0FBRztBQUFBLE1BQ1IsSUFBSSxHQUFHLE1BQU07QUFBQSxNQUNiLE1BQU0sR0FBRyxLQUFLLElBQUksS0FBSyxHQUFHLEVBQUUsRUFBRSxZQUFZLElBQUksR0FBRyxHQUFHLE9BQU8sRUFBRSxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBQSxJQUNsRixFQUFFO0FBQ0YsVUFBTSxVQUFVO0FBQUEsTUFDZCxLQUFLO0FBQUEsTUFDTCxTQUFTLEtBQUssT0FBTyxTQUFTO0FBQUEsTUFDOUIsYUFBWSxvQkFBSSxLQUFLLEdBQUUsWUFBWTtBQUFBLE1BQ25DLFdBQVcsS0FBSyxPQUFPO0FBQUEsTUFDdkI7QUFBQSxJQUNGO0FBQ0EsVUFBTSxPQUFPLElBQUksS0FBSyxDQUFDLEtBQUssVUFBVSxTQUFTLE1BQU0sQ0FBQyxDQUFDLEdBQUcsRUFBRSxNQUFNLG1CQUFtQixDQUFDO0FBQ3RGLFVBQU0sTUFBTSxJQUFJLGdCQUFnQixJQUFJO0FBQ3BDLFVBQU0sSUFBSSxTQUFTLGNBQWMsR0FBRztBQUNwQyxNQUFFLE9BQU87QUFDVCxNQUFFLFdBQVcscUJBQW9CLG9CQUFJLEtBQUssR0FBRSxZQUFZLEVBQUUsTUFBTSxHQUFHLEVBQUUsQ0FBQztBQUN0RSxNQUFFLE1BQU07QUFDUixXQUFPLFdBQVcsTUFBTSxJQUFJLGdCQUFnQixHQUFHLEdBQUcsSUFBSTtBQUN0RCxRQUFJLHdCQUFPLE9BQU8sUUFBUSxNQUFNLFNBQVM7QUFBQSxFQUMzQztBQUFBLEVBRVEsdUJBQTZCO0FBQ25DLFFBQUksYUFBYSxLQUFLLEtBQUs7QUFBQSxNQUN6QixPQUFPO0FBQUEsTUFDUCxNQUFNO0FBQUEsTUFDTixLQUFLO0FBQUEsTUFDTCxRQUFRO0FBQUEsTUFDUixXQUFXLE1BQU07QUFDZixhQUFLLE9BQU8sY0FBYztBQUMxQixhQUFLLGVBQWUsSUFBSTtBQUFBLE1BQzFCO0FBQUEsSUFDRixDQUFDLEVBQUUsS0FBSztBQUFBLEVBQ1Y7QUFBQTtBQUFBLEVBSVEsWUFBWSxHQUFxQjtBQUN2QyxVQUFNLFNBQVMsRUFBRTtBQUNqQixRQUFJLE9BQU8sUUFBUSxrQkFBa0IsR0FBRztBQUN0QyxXQUFLLE1BQU07QUFDWDtBQUFBLElBQ0Y7QUFDQSxVQUFNLE1BQU0sT0FBTyxRQUFxQixnQkFBZ0I7QUFDeEQsUUFBSSxLQUFLO0FBQ1AsV0FBSyxTQUFTLElBQUksUUFBUSxVQUFVO0FBQ3BDLFdBQUssaUJBQWlCO0FBQ3RCLFdBQUssZUFBZTtBQUNwQixVQUFJLE1BQU07QUFDVjtBQUFBLElBQ0Y7QUFDQSxVQUFNLE1BQU0sT0FBTyxRQUFxQixtQkFBbUI7QUFDM0QsUUFBSSxLQUFLO0FBQ1AsWUFBTSxNQUFNLElBQUksUUFBcUIsZ0JBQWdCO0FBQ3JELFlBQU0sT0FBTSwyQkFBSyxRQUFRLFdBQVU7QUFDbkMsWUFBTSxZQUFZLFFBQVEsV0FDdEIsS0FBSyxZQUNMLEtBQUssZUFBZSxFQUFFLEtBQUssQ0FBQyxNQUFNLEVBQUUsUUFBUSxHQUFHO0FBQ25ELFVBQUksT0FBTyxVQUFXLE1BQUssYUFBYSxXQUFXLEdBQUc7QUFDdEQ7QUFBQSxJQUNGO0FBQ0EsVUFBTSxTQUFTLE9BQU8sUUFBcUIsc0JBQXNCO0FBQ2pFLFFBQUksUUFBUTtBQUNWLFdBQUssYUFBYSxPQUFPLFFBQVEsZ0JBQWdCLFdBQVcsT0FBTyxFQUFFLE9BQU8sS0FBSyxDQUFDO0FBQ2xGO0FBQUEsSUFDRjtBQUNBLFFBQUksT0FBTyxRQUFRLGlCQUFpQixHQUFHO0FBQ3JDLFdBQUssUUFBUSxZQUFZLEVBQUUsT0FBTyxLQUFLLENBQUM7QUFDeEM7QUFBQSxJQUNGO0FBQ0EsUUFBSSxPQUFPLFFBQVEsb0JBQW9CLEdBQUc7QUFDeEMsV0FBSyxlQUFlO0FBQ3BCO0FBQUEsSUFDRjtBQUNBLFFBQUksT0FBTyxRQUFRLG9CQUFvQixHQUFHO0FBQ3hDLFdBQUssT0FBTyxXQUFXLEtBQUssTUFBTTtBQUNsQyxXQUFLLGVBQWUsSUFBSTtBQUN4QjtBQUFBLElBQ0Y7QUFDQSxRQUFJLE9BQU8sUUFBUSx3QkFBd0IsR0FBRztBQUM1QyxXQUFLLGVBQWU7QUFDcEI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxPQUFPLFFBQVEsdUJBQXVCLEdBQUc7QUFDM0MsV0FBSyxxQkFBcUI7QUFDMUI7QUFBQSxJQUNGO0FBQ0EsVUFBTSxNQUFNLE9BQU8sUUFBcUIsZ0JBQWdCO0FBQ3hELFFBQUksS0FBSztBQUNQLFlBQU0sTUFBTSxJQUFJLFFBQVEsVUFBVTtBQUNsQyxZQUFNLFFBQVEsSUFBSSxRQUFRLFNBQVM7QUFDbkMsVUFBSSxRQUFRLFdBQVcsVUFBVSxXQUFXLFVBQVUsWUFBWSxVQUFVLFNBQVM7QUFDbkYsYUFBSyxPQUFPLGVBQWUsS0FBSztBQUNoQyxhQUFLLGVBQWUsSUFBSTtBQUFBLE1BQzFCLFdBQVcsUUFBUSxXQUFXLFVBQVUsT0FBTyxVQUFVLFFBQVEsVUFBVSxPQUFPO0FBQ2hGLGFBQUssT0FBTyxnQkFBZ0IsT0FBTyxLQUFLLENBQWdCO0FBQ3hELGFBQUssZUFBZSxJQUFJO0FBQUEsTUFDMUIsV0FBVyxRQUFRLGFBQWEsVUFBVSxVQUFVLFVBQVUsVUFBVSxVQUFVLFFBQVE7QUFDeEYsYUFBSyxPQUFPLFVBQVUsS0FBSztBQUMzQixhQUFLLGVBQWUsSUFBSTtBQUFBLE1BQzFCLFdBQVcsUUFBUSxXQUFXLFVBQVUsU0FBUyxVQUFVLFNBQVMsVUFBVSxTQUFTO0FBQ3JGLGFBQUssT0FBTyxjQUFjLEtBQUs7QUFDL0IsYUFBSyxlQUFlLElBQUk7QUFBQSxNQUMxQjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdRLGlCQUF1QjtBQUM3QixVQUFNLEtBQUssS0FBSyxPQUFPLE9BQU8sSUFBSSxLQUFLLE1BQU07QUFDN0MsVUFBTSxPQUFPLHlCQUFJO0FBQ2pCLFFBQUksUUFBTyw2QkFBTSxvQkFBbUIsWUFBWTtBQUM5QyxXQUFLLGVBQWU7QUFBQSxJQUN0QixPQUFPO0FBQ0wsVUFBSSx3QkFBTyw2QkFBNkI7QUFBQSxJQUMxQztBQUFBLEVBQ0Y7QUFBQSxFQUVRLFlBQVksR0FBZ0I7QUFDbEMsVUFBTSxRQUFRLEVBQUU7QUFDaEIsUUFBSSxDQUFDLE1BQU0sUUFBUSxtQkFBbUIsRUFBRztBQUN6QyxTQUFLLFdBQVcsTUFBTTtBQUN0QixTQUFLLGNBQWM7QUFDbkIsU0FBSyxtQkFBbUI7QUFDeEIsU0FBSyxnQkFBZ0I7QUFBQSxFQUN2QjtBQUFBLEVBRVEsYUFBYSxHQUFnQjtBQUNuQyxVQUFNLFFBQVEsRUFBRTtBQUNoQixVQUFNLE1BQU0sTUFBTSxRQUFRO0FBQzFCLFFBQUksQ0FBQyxJQUFLO0FBQ1YsUUFBSSxRQUFRLGtCQUFrQjtBQUM1QixXQUFLLE9BQU8sa0JBQWtCLE1BQU0sT0FBTztBQUMzQztBQUFBLElBQ0Y7QUFDQSxRQUFJLFFBQVEsZ0JBQWdCO0FBQzFCLFdBQUssT0FBTyxlQUFlLE1BQU0sT0FBTztBQUN4QztBQUFBLElBQ0Y7QUFDQSxRQUFJLFFBQVEsaUJBQWlCO0FBQzNCLFdBQUssT0FBTyxnQkFBZ0IsTUFBTSxPQUFPO0FBQ3pDO0FBQUEsSUFDRjtBQUNBLFFBQUksUUFBUSxtQkFBbUI7QUFDN0IsV0FBSyxPQUFPLGtCQUFrQixNQUFNLE9BQU87QUFDM0M7QUFBQSxJQUNGO0FBQ0EsUUFBSSxRQUFRLFdBQVc7QUFDckIsV0FBSyxPQUFPLFdBQVcsTUFBTSxVQUFVLFlBQVksUUFBUTtBQUMzRCxXQUFLLGVBQWUsSUFBSTtBQUN4QjtBQUFBLElBQ0Y7QUFDQSxRQUFJLElBQUksV0FBVyxRQUFRLEdBQUc7QUFDNUIsWUFBTSxLQUFLLElBQUksTUFBTSxTQUFTLE1BQU07QUFDcEMsV0FBSyxPQUFPLG1CQUFtQixLQUFLLFFBQVEsSUFBSSxDQUFDLE1BQU0sT0FBTztBQUM5RCxXQUFLLE9BQU8sVUFBVTtBQUN0QixXQUFLLGVBQWUsSUFBSTtBQUFBLElBQzFCO0FBQUEsRUFDRjtBQUFBLEVBRVEsVUFBVSxHQUF3QjtBQUN4QyxRQUFJLENBQUMsS0FBSyxNQUFPO0FBQ2pCLFFBQUksRUFBRSxRQUFRLFVBQVU7QUFDdEIsUUFBRSxlQUFlO0FBQ2pCLFFBQUUsZ0JBQWdCO0FBQ2xCLFdBQUssTUFBTTtBQUNYO0FBQUEsSUFDRjtBQUNBLFFBQUksRUFBRSxRQUFRLE1BQU87QUFFckIsVUFBTSxRQUFRLEtBQUssaUJBQWlCO0FBQ3BDLFFBQUksQ0FBQyxNQUFNLFFBQVE7QUFDakIsUUFBRSxlQUFlO0FBQ2pCO0FBQUEsSUFDRjtBQUNBLFVBQU0sU0FBUyxTQUFTO0FBQ3hCLFVBQU0sU0FBUyxDQUFDLENBQUMsVUFBVSxLQUFLLE1BQU0sU0FBUyxNQUFNO0FBQ3JELFVBQU0sUUFBUSxNQUFNLENBQUM7QUFDckIsVUFBTSxPQUFPLE1BQU0sTUFBTSxTQUFTLENBQUM7QUFDbkMsTUFBRSxlQUFlO0FBQ2pCLFVBQU0sTUFBTSxTQUFTLE1BQU0sUUFBUSxNQUFNLElBQUk7QUFDN0MsUUFBSSxFQUFFLFVBQVU7QUFDZCxVQUFJLENBQUMsVUFBVSxPQUFPLEVBQUcsTUFBSyxNQUFNO0FBQUEsVUFDL0IsT0FBTSxNQUFNLENBQUMsRUFBRSxNQUFNO0FBQUEsSUFDNUIsV0FBVyxDQUFDLFVBQVUsUUFBUSxNQUFNLFNBQVMsR0FBRztBQUM5QyxZQUFNLE1BQU07QUFBQSxJQUNkLFdBQVcsTUFBTSxHQUFHO0FBQ2xCLFlBQU0sTUFBTTtBQUFBLElBQ2QsT0FBTztBQUNMLFlBQU0sTUFBTSxDQUFDLEVBQUUsTUFBTTtBQUFBLElBQ3ZCO0FBQUEsRUFDRjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFNUSxlQUFlLGlCQUFpQixPQUFhO0FBQ25ELFFBQUksQ0FBQyxLQUFLLFNBQVMsS0FBSyxTQUFTLFdBQVk7QUFDN0MsVUFBTSxPQUFPLEtBQUssTUFBTSxjQUEyQixnQkFBZ0I7QUFDbkUsUUFBSSxDQUFDLE1BQU07QUFFVCxXQUFLLE1BQU0sS0FBSyxhQUFhLEdBQUcsRUFBRSxPQUFPLEtBQUssQ0FBQztBQUMvQztBQUFBLElBQ0Y7QUFDQSxVQUFNLE1BQU0saUJBQWlCLEtBQUssWUFBWTtBQUM5QyxVQUFNLFdBQVcsS0FBSyxnQkFBZ0I7QUFDdEMsU0FBSyxZQUFZLEtBQUssaUJBQWlCO0FBQ3ZDLFNBQUssWUFBWTtBQUNqQixTQUFLLGFBQWEsSUFBSTtBQUN0QixTQUFLLFlBQVk7QUFDakIsU0FBSyxpQkFBaUI7QUFDdEIsU0FBSyxhQUFhLFFBQVE7QUFBQSxFQUM1QjtBQUFBO0FBQUEsRUFHUSxjQUFvQjtBQW40QjlCO0FBbzRCSSxlQUFLLFVBQUwsbUJBQVksaUJBQThCLGtCQUFrQixRQUFRLENBQUMsUUFBUTtBQUMzRSxVQUFJLFVBQVUsT0FBTyxjQUFjLElBQUksUUFBUSxXQUFXLEtBQUssTUFBTTtBQUFBLElBQ3ZFO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHUSx3QkFBOEI7QUExNEJ4QztBQTI0QkksVUFBTSxRQUFPLFVBQUssVUFBTCxtQkFBWSxjQUEyQjtBQUNwRCxRQUFJLEtBQU0sTUFBSyxpQkFBaUIsS0FBSztBQUFBLEVBQ3ZDO0FBQ0Y7QUFBQTtBQXAwQmEsY0EwSUksWUFBWTtBQTFJdEIsSUFBTSxlQUFOOzs7QUkvQ1AsSUFBTSxVQUFzQztBQUFBLEVBQzFDLFFBQVEsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ2hELFVBQVUsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ25ELE1BQU0sRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQy9DLFdBQVcsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ3BELFdBQVcsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ3BELFFBQVEsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ2hELE9BQU8sRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ2hELFVBQVUsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ25ELFlBQVksRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLEtBQUssR0FBRztBQUFBLEVBQ3JELFdBQVcsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLEtBQUssR0FBRztBQUNyRDtBQUdBLElBQU0sZ0JBQXdDO0FBQUEsRUFDNUMsT0FBTztBQUFBLEVBQ1AsTUFBTTtBQUFBLEVBQ04sTUFBTTtBQUFBLEVBQ04sV0FBVztBQUFBLEVBQ1gsWUFBWTtBQUFBLEVBQ1osbUJBQW1CO0FBQUEsRUFDbkIsV0FBVztBQUFBLEVBQ1gsUUFBUTtBQUFBLEVBQ1IsT0FBTztBQUFBLEVBQ1AsVUFBVTtBQUFBLEVBQ1YsWUFBWTtBQUFBLEVBQ1osU0FBUztBQUNYO0FBRUEsSUFBTUUsUUFBTyxDQUFDLE1BQXNCLE9BQU8sQ0FBQyxFQUFFLFNBQVMsR0FBRyxHQUFHO0FBRTdELFNBQVMsT0FBTyxJQUFvQjtBQUNsQyxRQUFNLElBQUksSUFBSSxLQUFLLEVBQUU7QUFDckIsU0FBTyxHQUFHLEVBQUUsWUFBWSxDQUFDLElBQUlBLE1BQUssRUFBRSxTQUFTLElBQUksQ0FBQyxDQUFDLElBQUlBLE1BQUssRUFBRSxRQUFRLENBQUMsQ0FBQztBQUMxRTtBQUVBLFNBQVMsY0FBYyxLQUFtQztBQS9EMUQ7QUFnRUUsTUFBSSxDQUFDLE9BQU8sT0FBTyxRQUFRLFNBQVUsUUFBTztBQUM1QyxRQUFNLEtBQUs7QUFDWCxRQUFNLFNBQVMsT0FBTyxHQUFHLFdBQVcsV0FBVyxHQUFHLFNBQVM7QUFDM0QsUUFBTSxPQUFPLE9BQU8sR0FBRyxTQUFTLFdBQVcsR0FBRyxPQUFPO0FBQ3JELE1BQUksQ0FBQyxVQUFVLENBQUMsS0FBTSxRQUFPO0FBQzdCLFFBQU0sS0FBSyxLQUFLLE1BQU0sUUFBTyxRQUFHLGNBQUgsWUFBZ0IsRUFBRSxDQUFDO0FBQ2hELE1BQUksQ0FBQyxPQUFPLFNBQVMsRUFBRSxFQUFHLFFBQU87QUFDakMsUUFBTSxRQUFRLFFBQUcsYUFBSCxZQUFlLENBQUM7QUFDOUIsTUFBSSxPQUFPLE9BQU8sS0FBSyxTQUFTLFdBQVcsS0FBSyxLQUFLLEtBQUssSUFBSTtBQUM5RCxNQUFJLENBQUMsTUFBTTtBQUNULFVBQU0sT0FBTyxRQUFPLFFBQUcsZ0JBQUgsWUFBa0IsRUFBRTtBQUN4QyxXQUFPLEtBQUssUUFBUSx3QkFBd0IsRUFBRSxFQUFFLEtBQUs7QUFBQSxFQUN2RDtBQUNBLFFBQU0sU0FBUyxPQUFPLEtBQUssV0FBVyxZQUFZLE9BQU8sU0FBUyxLQUFLLE1BQU0sSUFBSSxLQUFLLFNBQVM7QUFDL0YsU0FBTyxFQUFFLFFBQVEsTUFBTSxNQUFNLFFBQVEsR0FBRztBQUMxQztBQUVBLElBQU0sT0FBTyxDQUFDLE1BQWMsTUFBYyxVQUEyQixPQUFPLEdBQUcsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLLEtBQUs7QUFHdkcsU0FBUyxTQUFTLE1BQTZDO0FBQzdELFFBQU0sTUFBTSxHQUFHLEtBQUssTUFBTSxJQUFJLEtBQUssSUFBSTtBQUV2QyxNQUFJLFFBQVEsaUJBQWtCLFFBQU8sRUFBRSxNQUFNLE9BQU87QUFDcEQsUUFBTSxPQUFPLEtBQUssS0FBSyxLQUFLO0FBQzVCLE1BQUksQ0FBQyxLQUFNLFFBQU87QUFDbEIsVUFBUSxLQUFLO0FBQUEsSUFDWCxLQUFLO0FBQWMsYUFBTyxFQUFFLE1BQU0sR0FBRyxLQUFLLE1BQU0sS0FBSyxHQUFHLENBQUMsT0FBTztBQUFBLElBQ2hFLEtBQUs7QUFBa0IsYUFBTyxFQUFFLE1BQU0sTUFBTSxLQUFLLE1BQU0sS0FBSyxHQUFHLENBQUMsR0FBRztBQUFBLElBQ25FLEtBQUs7QUFBaUIsYUFBTyxFQUFFLE1BQU0sS0FBSyxLQUFLLE1BQU0sS0FBSyxHQUFHLENBQUMsS0FBSztBQUFBLElBQ25FLEtBQUs7QUFBZSxhQUFPLEVBQUUsTUFBTSxLQUFLLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHLEtBQUssV0FBVyxPQUFPLEtBQUssS0FBSyxNQUFNLEtBQUssRUFBRSxHQUFHO0FBQUEsSUFDaEgsS0FBSztBQUFjLGFBQU8sRUFBRSxNQUFNLE9BQU8sS0FBSyxNQUFNLEtBQUssR0FBRyxDQUFDLEdBQUc7QUFBQSxJQUNoRSxLQUFLO0FBQWdCLGFBQU8sRUFBRSxNQUFNLE1BQU0sS0FBSyxNQUFNLEtBQUssR0FBRyxDQUFDLEdBQUc7QUFBQSxJQUNqRSxLQUFLO0FBQWMsYUFBTyxFQUFFLE1BQU0sU0FBUyxJQUFJLElBQUk7QUFBQSxJQUNuRCxLQUFLO0FBQWtCLGFBQU8sRUFBRSxNQUFNLE1BQU0sSUFBSSxJQUFJO0FBQUEsSUFDcEQsS0FBSztBQUFBLElBQ0wsS0FBSztBQUE2QixhQUFPLEVBQUUsTUFBTSxPQUFPLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDL0UsS0FBSztBQUErQixhQUFPLEVBQUUsTUFBTSxPQUFPLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDakYsS0FBSztBQUE2QixhQUFPLEVBQUUsTUFBTSxLQUFLLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDN0UsS0FBSztBQUFBLElBQ0wsS0FBSztBQUF3QixhQUFPLEVBQUUsTUFBTSxLQUFLLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDeEUsS0FBSztBQUFtQixhQUFPLEVBQUUsTUFBTSxPQUFPLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDckUsS0FBSztBQUF5QixhQUFPLEVBQUUsTUFBTSxPQUFPLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDM0UsS0FBSztBQUE2QixhQUFPLEVBQUUsTUFBTSxPQUFPLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQyxHQUFHO0FBQUEsSUFDL0U7QUFBUyxhQUFPO0FBQUEsRUFDbEI7QUFDRjtBQUVBLFNBQVMsYUFBYSxPQUF3QjtBQUM1QyxTQUFPLE9BQU8sU0FBUyxFQUFFLEVBQ3RCLEtBQUssRUFDTCxRQUFRLE9BQU8sR0FBRyxFQUNsQixRQUFRLFFBQVEsRUFBRSxFQUNsQixRQUFRLFlBQVksRUFBRSxFQUN0QixRQUFRLG1CQUFtQixFQUFFO0FBQ2xDO0FBR08sU0FBUyxtQkFBbUIsS0FBb0I7QUExSHZEO0FBMkhFLFFBQU0sU0FBUztBQUNmLFFBQU0sU0FBUyxTQUFPLFlBQU8sVUFBUCxtQkFBYyxjQUFhLFdBQVc7QUFDNUQsUUFBTSxNQUFLLGtCQUFPLFlBQVAsbUJBQWdCLFlBQWhCLG1CQUEwQjtBQUNyQyxRQUFNLFlBQVcsa0JBQU8sWUFBUCxtQkFBZ0IsY0FBaEIsbUJBQTRCO0FBQzdDLFFBQU0sTUFBZ0IsQ0FBQztBQUN2QixRQUFNLE9BQU8sQ0FBQyxRQUFzQjtBQUNsQyxVQUFNLElBQUksYUFBYSxHQUFHO0FBQzFCLFFBQUksRUFBRyxLQUFJLEtBQUssR0FBRyxDQUFDLHlCQUF5QjtBQUFBLEVBQy9DO0FBRUEsT0FBSSw4QkFBSSxhQUFKLG1CQUFjLFlBQWEsTUFBSyxPQUFPLEdBQUcsU0FBUyxXQUFXLENBQUM7QUFDbkUsUUFBTSxNQUFNLFNBQU8sOEJBQUksYUFBSixtQkFBYyxTQUFPLHFDQUFVLFFBQU8sRUFBRSxFQUFFLFFBQVEsY0FBYyxFQUFFO0FBQ3JGLFFBQU0sWUFBWSxNQUFNLEdBQUcsTUFBTSxZQUFZLEdBQUcsS0FBSyxHQUFHLE1BQU07QUFDOUQsT0FBSyxHQUFHLFNBQVMsVUFBVTtBQUMzQixPQUFLLEdBQUcsU0FBUyxpQkFBaUI7QUFDbEMsT0FBSyxnQkFBZ0I7QUFDckIsU0FBTyxDQUFDLEdBQUcsSUFBSSxJQUFJLEdBQUcsQ0FBQztBQUN6QjtBQUdBLGVBQXNCLHFCQUNwQixLQUNBLE1BQ0EsUUFBUSxJQUNSLFFBQVEsR0FDc0I7QUFwSmhDO0FBcUpFLFFBQU0sU0FBUztBQUNmLFFBQU0sV0FBVSxZQUFPLFVBQVAsbUJBQWM7QUFDOUIsTUFBSSxFQUFDLG1DQUFTLE1BQU0sUUFBTyxDQUFDO0FBQzVCLE1BQUksTUFBcUI7QUFDekIsYUFBVyxRQUFRLG1CQUFtQixHQUFHLEdBQUc7QUFDMUMsUUFBSTtBQUNGLFVBQUksTUFBTSxRQUFRLE9BQU8sSUFBSSxHQUFHO0FBQzlCLGNBQU0sTUFBTSxRQUFRLEtBQUssSUFBSTtBQUM3QjtBQUFBLE1BQ0Y7QUFBQSxJQUNGLFNBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQUNBLE1BQUksQ0FBQyxJQUFLLFFBQU8sQ0FBQztBQUNsQixNQUFJO0FBQ0osTUFBSTtBQUNGLGFBQVMsVUFBSyxNQUFNLEdBQUcsTUFBZCxtQkFBNkM7QUFBQSxFQUN4RCxTQUFRO0FBQ04sV0FBTyxDQUFDO0FBQUEsRUFDVjtBQUNBLE1BQUksQ0FBQyxNQUFNLFFBQVEsS0FBSyxFQUFHLFFBQU8sQ0FBQztBQUNuQyxRQUFNLFNBQVMsS0FBSyxJQUFJLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxJQUFJO0FBQ2hELFFBQU0sUUFBUSxvQkFBSSxLQUFLO0FBQ3ZCLFFBQU0sYUFBYSxJQUFJLEtBQUssTUFBTSxZQUFZLEdBQUcsTUFBTSxTQUFTLEdBQUcsTUFBTSxRQUFRLENBQUMsRUFBRSxRQUFRO0FBRTVGLFFBQU0sWUFBNEQsQ0FBQztBQUNuRSxhQUFXLFdBQVcsT0FBTztBQUMzQixVQUFNLE9BQU8sY0FBYyxPQUFPO0FBQ2xDLFFBQUksQ0FBQyxRQUFRLEtBQUssS0FBSyxVQUFVLEtBQUssTUFBTSxNQUFPO0FBQ25ELFVBQU0sS0FBSyxTQUFTLElBQUk7QUFDeEIsUUFBSSxDQUFDLEdBQUk7QUFDVCxVQUFNLFdBQVcsY0FBYyxLQUFLLE1BQU0sS0FBSyxLQUFLO0FBQ3BELFVBQU0sT0FBTyxRQUFRLFFBQVEsS0FBSyxFQUFFLE1BQU0sVUFBVSxPQUFPLFdBQVcsS0FBSyxHQUFHO0FBQzlFLFVBQU0sSUFBSSxJQUFJLEtBQUssS0FBSyxFQUFFO0FBQzFCLGNBQVUsS0FBSztBQUFBLE1BQ2IsSUFBSSxLQUFLO0FBQUEsTUFDVCxNQUFNO0FBQUEsUUFDSixLQUFLLE9BQU8sS0FBSyxFQUFFLE1BQU0sT0FBTyxVQUFVLElBQ3RDLE9BQ0MsS0FBSyxNQUFNLGFBQWEsU0FBWSxLQUFLLEtBQUssYUFBYSxPQUFPLEdBQUcsRUFBRSxTQUFTLElBQUksQ0FBQyxJQUFJLEVBQUUsUUFBUSxDQUFDO0FBQUEsUUFDekcsTUFBTSxHQUFHQSxNQUFLLEVBQUUsU0FBUyxDQUFDLENBQUMsSUFBSUEsTUFBSyxFQUFFLFdBQVcsQ0FBQyxDQUFDO0FBQUEsUUFDbkQsTUFBTSxLQUFLO0FBQUEsUUFDWCxPQUFPLEdBQUc7QUFBQSxRQUNWLEtBQUssS0FBSztBQUFBLFFBQ1YsT0FBTyxLQUFLO0FBQUEsUUFDWixJQUFJLEtBQUs7QUFBQSxNQUNYO0FBQUEsSUFDRixDQUFDO0FBQUEsRUFDSDtBQUVBLFNBQU8sVUFDSixLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLEVBQUUsRUFDMUIsTUFBTSxHQUFHLEtBQUssRUFDZCxJQUFJLENBQUMsTUFBTSxFQUFFLElBQUk7QUFDdEI7OztBQ2pNQSxJQUFBQyxtQkFBMkI7QUF3QnBCLElBQU0sYUFBdUM7QUFBQSxFQUNsRDtBQUFBLElBQ0UsSUFBSTtBQUFBLElBQ0osTUFBTTtBQUFBLElBQ04sV0FBVztBQUFBLElBQ1gsTUFBTTtBQUFBLElBQ04sTUFBTTtBQUFBLElBQ04sU0FBUztBQUFBLElBQ1QsVUFBVTtBQUFBLElBQ1YsV0FBVztBQUFBLEVBQ2I7QUFBQSxFQUNBO0FBQUEsSUFDRSxJQUFJO0FBQUEsSUFDSixNQUFNO0FBQUEsSUFDTixXQUFXO0FBQUEsSUFDWCxNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixTQUFTO0FBQUEsSUFDVCxVQUFVO0FBQUEsSUFDVixXQUFXO0FBQUEsRUFDYjtBQUFBLEVBQ0E7QUFBQSxJQUNFLElBQUk7QUFBQSxJQUNKLE1BQU07QUFBQSxJQUNOLFdBQVc7QUFBQSxJQUNYLE1BQU07QUFBQSxJQUNOLE1BQU07QUFBQSxJQUNOLFNBQVM7QUFBQSxJQUNULFVBQVU7QUFBQSxJQUNWLFdBQVc7QUFBQSxFQUNiO0FBQ0Y7QUFFTyxTQUFTLFlBQVksSUFBa0M7QUFwRTlEO0FBcUVFLFVBQU8sZ0JBQVcsS0FBSyxDQUFDLFNBQVMsS0FBSyxPQUFPLEVBQUUsTUFBeEMsWUFBNkM7QUFDdEQ7QUFHTyxJQUFNLGtCQUEwQztBQUFBLEVBQ3JELGFBQWE7QUFBQSxFQUNiLGFBQWE7QUFBQSxFQUNiLFdBQVc7QUFDYjtBQUlBLFNBQVMsWUFBZSxHQUFlLElBQVksT0FBMkI7QUFDNUUsU0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBTSxRQUFRLFdBQVcsTUFBTSxPQUFPLElBQUksTUFBTSxRQUFRLEtBQUssSUFBSSxFQUFFLEtBQUssQ0FBQyxHQUFHLEVBQUU7QUFDOUUsTUFBRTtBQUFBLE1BQ0EsQ0FBQyxNQUFNO0FBQUUscUJBQWEsS0FBSztBQUFHLGdCQUFRLENBQUM7QUFBQSxNQUFHO0FBQUEsTUFDMUMsQ0FBQyxNQUFNO0FBQUUscUJBQWEsS0FBSztBQUFHLGVBQU8sQ0FBQztBQUFBLE1BQUc7QUFBQSxJQUMzQztBQUFBLEVBQ0YsQ0FBQztBQUNIO0FBRUEsU0FBUyxpQkFBaUIsU0FBeUI7QUFDakQsU0FBTyxPQUFPLFdBQVcsRUFBRSxFQUFFLEtBQUssRUFBRSxRQUFRLFNBQVMsRUFBRTtBQUN6RDtBQUVBLFNBQVMsZ0JBQWdCLEdBQVcsR0FBbUI7QUFDckQsUUFBTSxLQUFLLGlCQUFpQixDQUFDLEVBQUUsTUFBTSxHQUFHO0FBQ3hDLFFBQU0sS0FBSyxpQkFBaUIsQ0FBQyxFQUFFLE1BQU0sR0FBRztBQUN4QyxRQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsUUFBUSxHQUFHLE1BQU07QUFDdkMsV0FBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFDMUIsVUFBTSxJQUFJLFNBQVMsR0FBRyxDQUFDLEtBQUssS0FBSyxFQUFFLEtBQUs7QUFDeEMsVUFBTSxJQUFJLFNBQVMsR0FBRyxDQUFDLEtBQUssS0FBSyxFQUFFLEtBQUs7QUFDeEMsUUFBSSxNQUFNLEVBQUcsUUFBTyxJQUFJLElBQUksSUFBSTtBQUFBLEVBQ2xDO0FBQ0EsU0FBTztBQUNUO0FBRUEsU0FBUyxVQUFVLEdBQW9CO0FBQ3JDLFFBQU0sSUFBSSxhQUFhLFFBQVEsRUFBRSxVQUFVLE9BQU8sS0FBSyxFQUFFO0FBQ3pELFNBQU8sRUFBRSxTQUFTLE1BQU0sR0FBRyxFQUFFLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTTtBQUNsRDtBQUVBLFNBQVMsWUFBWSxHQUFtQjtBQUN0QyxTQUFPLE9BQU8sS0FBSyxFQUFFLEVBQUUsUUFBUSxvQkFBb0IsRUFBRTtBQUN2RDtBQTRCQSxTQUFTLFVBQVUsS0FBa0M7QUE5SXJEO0FBK0lFLFVBQVEsc0NBQStDLFVBQS9DLG1CQUFzRCxZQUF0RCxZQUFpRTtBQUMzRTtBQUVBLFNBQVMsVUFBVSxLQUFrQztBQWxKckQ7QUFtSkUsVUFBUSxnQ0FBbUMsWUFBbkMsWUFBOEM7QUFDeEQ7QUFFQSxTQUFTLFlBQVksS0FBc0I7QUF0SjNDO0FBdUpFLFFBQU0sTUFBTSxTQUFRLGdDQUE0QyxVQUE1QyxtQkFBbUQsY0FBYSxXQUFXO0FBQy9GLFNBQU8sWUFBWSxHQUFHLEtBQUs7QUFDN0I7QUFrQk8sU0FBUyxZQUFZLEtBQWMsTUFBNkI7QUEzS3ZFO0FBNEtFLFFBQU0sZ0JBQWdCLFlBQVksU0FBTywyQkFBVSxHQUFHLE1BQWIsbUJBQWdCLGNBQWhCLG1CQUE0QixLQUFLLFFBQWpDLG1CQUFzQyxRQUFPLEVBQUUsQ0FBQztBQUN6RixNQUFJLGNBQWUsUUFBTztBQUMxQixTQUFPLEdBQUcsWUFBWSxHQUFHLENBQUMsWUFBWSxLQUFLLEVBQUU7QUFDL0M7QUFHQSxTQUFTLGdCQUFnQixLQUFjLE1BQThCO0FBbExyRTtBQW1MRSxRQUFNLFVBQVUsVUFBVSxHQUFHO0FBQzdCLE1BQUksQ0FBQyxRQUFTLFFBQU87QUFDckIsUUFBTSxVQUFVLFFBQVE7QUFDeEIsTUFBSSxXQUFXLE9BQVEsUUFBd0IsUUFBUSxZQUFZO0FBQ2pFLFdBQVEsUUFBd0IsSUFBSSxLQUFLLEVBQUU7QUFBQSxFQUM3QztBQUNBLE1BQUksTUFBTSxRQUFRLE9BQU8sRUFBRyxRQUFPLFFBQVEsU0FBUyxLQUFLLEVBQUU7QUFDM0QsU0FBTyxDQUFDLEdBQUMsYUFBUSxZQUFSLG1CQUFrQixLQUFLO0FBQ2xDO0FBTUEsZUFBc0IsbUJBQW1CLEtBQWMsTUFBOEM7QUFqTXJHO0FBa01FLFFBQU0sVUFBUyxxQkFBVSxHQUFHLE1BQWIsbUJBQWdCLGNBQWhCLG1CQUE0QixLQUFLO0FBQ2hELFFBQU0sTUFBTSxZQUFZLEtBQUssSUFBSTtBQUNqQyxRQUFNLFVBQVUsVUFBVSxHQUFHO0FBRTdCLE1BQUksWUFBWSxDQUFDLENBQUM7QUFDbEIsTUFBSSxVQUFVLGlCQUFpQixRQUFPLGlDQUFRLFlBQVcsRUFBRSxDQUFDO0FBQzVELE1BQUksU0FBUztBQUViLE1BQUksbUNBQVMsTUFBTTtBQUNqQixRQUFJO0FBQ0YsWUFBTSxNQUFNLE1BQU0sUUFBUSxLQUFLLEdBQUcsR0FBRyxnQkFBZ0I7QUFDckQsWUFBTSxPQUFPLEtBQUssTUFBTSxHQUFHO0FBQzNCLFVBQUksUUFBUSxLQUFLLE9BQU8sS0FBSyxJQUFJO0FBQy9CLGlCQUFTO0FBQ1Qsb0JBQVk7QUFDWixjQUFNLElBQUksaUJBQWlCLE9BQU8sS0FBSyxXQUFXLEVBQUUsQ0FBQztBQUNyRCxZQUFJLEVBQUcsV0FBVTtBQUFBLE1BQ25CO0FBQUEsSUFDRixTQUFRO0FBQUEsSUFFUjtBQUFBLEVBQ0Y7QUFHQSxNQUFJLFlBQTRCO0FBQ2hDLE1BQUksQ0FBQyxXQUFVLG1DQUFTLFNBQVE7QUFDOUIsUUFBSTtBQUNGLGtCQUFZLE1BQU0sUUFBUSxPQUFPLEdBQUc7QUFBQSxJQUN0QyxTQUFRO0FBQ04sa0JBQVk7QUFBQSxJQUNkO0FBQUEsRUFDRjtBQUNBLE1BQUksY0FBYyxLQUFNLGFBQVksVUFBVTtBQUU5QyxTQUFPO0FBQUEsSUFDTCxJQUFJLEtBQUs7QUFBQSxJQUNUO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBLFNBQVMsZ0JBQWdCLEtBQUssSUFBSTtBQUFBLElBQ2xDLFFBQVEsQ0FBQyxVQUFVLGFBQWEsQ0FBQztBQUFBLEVBQ25DO0FBQ0Y7QUFHTyxTQUFTLG1CQUFtQixPQUFnQztBQUNqRSxTQUFPLE1BQU0sYUFBYSxDQUFDLE1BQU07QUFDbkM7QUFtQkEsSUFBTSxzQkFBc0I7QUFDNUIsSUFBTSxrQkFBa0I7QUFDeEIsSUFBTSxvQkFBb0I7QUFFMUIsZUFBZSxVQUFVLEtBQWEsV0FBbUIsT0FBZ0M7QUFDdkYsUUFBTSxXQUFPLDZCQUFXLEVBQUUsS0FBSyxRQUFRLE9BQU8sT0FBTyxNQUFNLENBQUMsRUFBRSxLQUFLLENBQUMsTUFBTTtBQUN4RSxVQUFNLFNBQVMsT0FBUSx1QkFBMkIsTUFBTSxLQUFLO0FBQzdELFFBQUksU0FBUyxPQUFPLFVBQVUsSUFBSyxPQUFNLElBQUksTUFBTSxRQUFRLE1BQU0sRUFBRTtBQUNuRSxXQUFPLFFBQVEsdUJBQXlCLFNBQVEsRUFBRTtBQUFBLEVBQ3BELENBQUM7QUFDRCxTQUFPLFlBQVksTUFBTSxXQUFXLEtBQUs7QUFDM0M7QUFFQSxTQUFTLGNBQWMsTUFBYyxTQUFpQixNQUEwQztBQUM5RixNQUFJO0FBQ0osTUFBSTtBQUNGLFdBQU8sS0FBSyxNQUFNLElBQUk7QUFBQSxFQUN4QixTQUFRO0FBQ04sVUFBTSxJQUFJLE1BQU0sR0FBRyxPQUFPLGtDQUFrQztBQUFBLEVBQzlEO0FBQ0EsUUFBTSxNQUFNO0FBQ1osTUFBSSxDQUFDLE9BQU8sSUFBSSxPQUFPLEtBQUssR0FBSSxPQUFNLElBQUksTUFBTSxHQUFHLE9BQU8sY0FBYyxLQUFLLEVBQUUsRUFBRTtBQUNqRixRQUFNLFVBQVUsaUJBQWlCLE9BQU8sSUFBSSxXQUFXLEVBQUUsQ0FBQztBQUMxRCxNQUFJLENBQUMsUUFBUyxPQUFNLElBQUksTUFBTSxHQUFHLE9BQU8sV0FBVztBQUNuRCxTQUFPLEVBQUUsUUFBUTtBQUNuQjtBQUVBLFNBQVMsZUFBZSxNQUE2QjtBQUNuRCxTQUFPLHNCQUFzQixLQUFLLFFBQVE7QUFDNUM7QUFFQSxTQUFTLFlBQVksTUFBNkI7QUFDaEQsU0FBTyxxQkFBcUIsS0FBSyxTQUFTO0FBQzVDO0FBRUEsZUFBZSxzQkFBc0IsTUFBZ0Q7QUFDbkYsUUFBTSxPQUFPLE1BQU0sVUFBVSxHQUFHLGVBQWUsSUFBSSxDQUFDLGtCQUFrQixxQkFBcUIsR0FBRyxLQUFLLElBQUksUUFBUTtBQUMvRyxRQUFNLEVBQUUsUUFBUSxJQUFJLGNBQWMsTUFBTSxVQUFVLElBQUk7QUFDdEQsU0FBTyxFQUFFLFNBQVMsY0FBYyxNQUFNLEtBQUssU0FBUyxLQUFLLFNBQVM7QUFDcEU7QUFFQSxlQUFlLHFCQUFxQixNQUFnRDtBQTdTcEY7QUE4U0UsTUFBSSxNQUFNO0FBQ1YsTUFBSTtBQUNGLFVBQU0sTUFBTSxNQUFNO0FBQUEsTUFDaEIsa0NBQWtDLEtBQUssU0FBUztBQUFBLE1BQ2hEO0FBQUEsTUFDQSxHQUFHLEtBQUssSUFBSTtBQUFBLElBQ2Q7QUFDQSxVQUFNLFNBQVEsVUFBSyxNQUFNLEdBQUcsTUFBZCxtQkFBMkMsYUFBWSxFQUFFO0FBQUEsRUFDekUsU0FBUTtBQUFBLEVBRVI7QUFDQSxNQUFJLEtBQUs7QUFDUCxVQUFNQyxRQUFPLE1BQU07QUFBQSxNQUNqQixHQUFHLFlBQVksSUFBSSxDQUFDLHNCQUFzQixtQkFBbUIsR0FBRyxDQUFDO0FBQUEsTUFDakU7QUFBQSxNQUNBLEdBQUcsS0FBSyxJQUFJO0FBQUEsSUFDZDtBQUNBLFVBQU0sRUFBRSxTQUFBQyxTQUFRLElBQUksY0FBY0QsT0FBTSxNQUFNLElBQUk7QUFDbEQsV0FBTyxFQUFFLFNBQUFDLFVBQVMsY0FBY0QsT0FBTSxLQUFLLEtBQUssUUFBUTtBQUFBLEVBQzFEO0FBQ0EsUUFBTSxPQUFPLE1BQU07QUFBQSxJQUNqQixHQUFHLFlBQVksSUFBSSxDQUFDO0FBQUEsSUFDcEI7QUFBQSxJQUNBLEdBQUcsS0FBSyxJQUFJO0FBQUEsRUFDZDtBQUNBLFFBQU0sRUFBRSxRQUFRLElBQUksY0FBYyxNQUFNLFVBQVUsSUFBSTtBQUN0RCxTQUFPLEVBQUUsU0FBUyxjQUFjLE1BQU0sS0FBSyxTQUFTLEtBQUssUUFBUTtBQUNuRTtBQUVBLGVBQWUsWUFBWSxNQUFnRDtBQUN6RSxNQUFJO0FBQ0YsV0FBTyxNQUFNLHNCQUFzQixJQUFJO0FBQUEsRUFDekMsU0FBUyxPQUFPO0FBQ2QsUUFBSTtBQUNGLGFBQU8sTUFBTSxxQkFBcUIsSUFBSTtBQUFBLElBQ3hDLFNBQVMsT0FBTztBQUNkLFlBQU0sSUFBSSxNQUFNLHNCQUFzQixVQUFVLEtBQUssQ0FBQyxPQUFPLFVBQVUsS0FBSyxDQUFDLEVBQUU7QUFBQSxJQUNqRjtBQUFBLEVBQ0Y7QUFDRjtBQVVBLGVBQWUsZ0JBQWdCLE1BQWMsTUFBa0U7QUFDN0csUUFBTSxTQUFTLE1BQU0sVUFBVSxHQUFHLElBQUksWUFBWSxpQkFBaUIsR0FBRyxLQUFLLElBQUksVUFBVTtBQUN6RixRQUFNLFNBQVMsTUFBTSxVQUFVLEdBQUcsSUFBSSxlQUFlLG1CQUFtQixHQUFHLEtBQUssSUFBSSxhQUFhO0FBQ2pHLFNBQU8sRUFBRSxRQUFRLE9BQU87QUFDMUI7QUFFQSxlQUFlLGVBQWUsTUFBcUIsS0FBdUM7QUFDeEYsTUFBSTtBQUNGLFVBQU0sSUFBSSxNQUFNLGdCQUFnQixlQUFlLElBQUksR0FBRyxJQUFJO0FBQzFELFdBQU8sRUFBRSxHQUFHLEdBQUcsS0FBSyxTQUFTO0FBQUEsRUFDL0IsU0FBUyxPQUFPO0FBQ2QsUUFBSTtBQUNGLFlBQU0sSUFBSSxNQUFNLGdCQUFnQixHQUFHLFlBQVksSUFBSSxDQUFDLHNCQUFzQixtQkFBbUIsR0FBRyxDQUFDLElBQUksSUFBSTtBQUN6RyxhQUFPLEVBQUUsR0FBRyxHQUFHLEtBQUssUUFBUTtBQUFBLElBQzlCLFNBQVMsT0FBTztBQUNkLFlBQU0sSUFBSSxNQUFNLGtCQUFrQixVQUFVLEtBQUssQ0FBQyxPQUFPLFVBQVUsS0FBSyxDQUFDLEVBQUU7QUFBQSxJQUM3RTtBQUFBLEVBQ0Y7QUFDRjtBQUVBLFNBQVMsWUFBWSxNQUFjLE1BQWMsVUFBd0I7QUFDdkUsTUFBSSxDQUFDLFFBQVEsS0FBSyxTQUFTLFNBQVUsT0FBTSxJQUFJLE1BQU0sR0FBRyxJQUFJLFVBQVUsS0FBSyxNQUFNLE1BQU07QUFDdkYsUUFBTSxPQUFPLEtBQUssTUFBTSxHQUFHLEdBQUcsRUFBRSxZQUFZO0FBQzVDLE1BQUksS0FBSyxTQUFTLGdCQUFnQixLQUFLLEtBQUssU0FBUyxPQUFPLEdBQUc7QUFDN0QsVUFBTSxJQUFJLE1BQU0sR0FBRyxJQUFJLDBCQUEwQjtBQUFBLEVBQ25EO0FBQ0Y7QUFHQSxlQUFlLFVBQVUsS0FBYyxLQUE0QjtBQUNqRSxRQUFNLFVBQVUsVUFBVSxHQUFHO0FBQzdCLE1BQUksRUFBQyxtQ0FBUyxPQUFPO0FBQ3JCLE1BQUksTUFBTTtBQUNWLGFBQVcsUUFBUSxJQUFJLE1BQU0sR0FBRyxFQUFFLE9BQU8sT0FBTyxHQUFHO0FBQ2pELFVBQU0sTUFBTSxHQUFHLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFDL0IsUUFBSTtBQUNGLFlBQU0sUUFBUSxNQUFNLEdBQUc7QUFBQSxJQUN6QixTQUFRO0FBQUEsSUFFUjtBQUFBLEVBQ0Y7QUFDRjtBQUdBLGVBQWUsZUFBZSxLQUFjLE1BQWMsTUFBNkI7QUEzWXZGO0FBNFlFLFFBQU0sVUFBVSxVQUFVLEdBQUc7QUFDN0IsTUFBSSxFQUFDLG1DQUFTLE9BQU8sT0FBTSxJQUFJLE1BQU0sd0JBQXdCO0FBQzdELFFBQU0sTUFBTSxHQUFHLElBQUk7QUFDbkIsUUFBTSxRQUFRLE1BQU0sS0FBSyxJQUFJO0FBQzdCLE1BQUksUUFBUSxRQUFRO0FBQ2xCLFFBQUk7QUFDRixZQUFNLFFBQVEsT0FBTyxLQUFLLElBQUk7QUFDOUI7QUFBQSxJQUNGLFNBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQUNBLFFBQU0sUUFBUSxNQUFNLE1BQU0sSUFBSTtBQUM5QixNQUFJO0FBQ0YsWUFBTSxhQUFRLFdBQVIsaUNBQWlCO0FBQUEsRUFDekIsU0FBUTtBQUFBLEVBRVI7QUFDRjtBQUdBLGVBQWUsYUFBYSxLQUFjLE1BQXVDO0FBamFqRjtBQWthRSxRQUFNLFVBQVUsVUFBVSxHQUFHO0FBQzdCLE1BQUksQ0FBQyxRQUFTLFFBQU87QUFDckIsT0FBSSxhQUFRLFlBQVIsbUJBQWtCLEtBQUssSUFBSyxRQUFPO0FBRXZDLE1BQUksZ0JBQWdCLEtBQUssSUFBSSxHQUFHO0FBQzlCLFFBQUk7QUFDRixZQUFNLFVBQVcsUUFBOEQ7QUFDL0UsVUFBSSxPQUFPLFlBQVksV0FBWSxPQUFNLFFBQVEsS0FBSyxTQUFTLEtBQUssRUFBRTtBQUFBLElBQ3hFLFNBQVMsR0FBRztBQUNWLGNBQVEsS0FBSyxhQUFhLEtBQUssSUFBSSxxQkFBcUIsVUFBVSxDQUFDLENBQUM7QUFBQSxJQUN0RTtBQUFBLEVBQ0Y7QUFDQSxNQUFJO0FBQ0YsUUFBSSxPQUFPLFFBQVEsa0JBQWtCLFdBQVksT0FBTSxRQUFRLGNBQWM7QUFBQSxFQUMvRSxTQUFTLEdBQUc7QUFDVixZQUFRLEtBQUssYUFBYSxLQUFLLElBQUksb0JBQW9CLFVBQVUsQ0FBQyxDQUFDO0FBQUEsRUFDckU7QUFDQSxNQUFJO0FBQ0YsUUFBSSxPQUFPLFFBQVEsd0JBQXdCLFlBQVk7QUFDckQsWUFBTSxRQUFRLG9CQUFvQixLQUFLLEVBQUU7QUFBQSxJQUMzQyxXQUFXLE9BQU8sUUFBUSxpQkFBaUIsWUFBWTtBQUNyRCxZQUFNLFFBQVEsYUFBYSxLQUFLLEVBQUU7QUFDbEMsY0FBTSxhQUFRLGVBQVI7QUFBQSxJQUNSO0FBQUEsRUFDRixTQUFTLEdBQUc7QUFDVixZQUFRLEtBQUssYUFBYSxLQUFLLElBQUksdUJBQXVCLFVBQVUsQ0FBQyxDQUFDO0FBQUEsRUFDeEU7QUFFQSxPQUFJLGFBQVEsWUFBUixtQkFBa0IsS0FBSyxLQUFLO0FBQzlCLFVBQU0sWUFBWSxTQUFTLElBQUk7QUFDL0IsV0FBTztBQUFBLEVBQ1Q7QUFDQSxNQUFJO0FBQ0YsVUFBTSxPQUFRLFFBQTJEO0FBQ3pFLFFBQUksT0FBTyxTQUFTLFdBQVksT0FBTSxLQUFLLEtBQUssU0FBUyxLQUFLLEVBQUU7QUFBQSxFQUNsRSxTQUFTLEdBQUc7QUFDVixZQUFRLEtBQUssYUFBYSxLQUFLLElBQUkscUJBQXFCLFVBQVUsQ0FBQyxDQUFDO0FBQUEsRUFDdEU7QUFDQSxPQUFJLGFBQVEsWUFBUixtQkFBa0IsS0FBSyxLQUFLO0FBQzlCLFVBQU0sWUFBWSxTQUFTLElBQUk7QUFDL0IsV0FBTztBQUFBLEVBQ1Q7QUFDQSxTQUFPO0FBQ1Q7QUFHQSxlQUFlLFlBQVksU0FBc0IsTUFBb0M7QUFoZHJGO0FBaWRFLFFBQU0sVUFBVSxRQUFRO0FBQ3hCLE1BQUk7QUFDRixRQUFJLFdBQVcsT0FBUSxRQUF3QixRQUFRLFlBQVk7QUFDakUsTUFBQyxRQUF3QixJQUFJLEtBQUssRUFBRTtBQUNwQyxjQUFNLGFBQVEsZUFBUjtBQUFBLElBQ1IsV0FBVyxNQUFNLFFBQVEsT0FBTyxLQUFLLENBQUMsUUFBUSxTQUFTLEtBQUssRUFBRSxHQUFHO0FBQy9ELGNBQVEsS0FBSyxLQUFLLEVBQUU7QUFDcEIsY0FBTSxhQUFRLGVBQVI7QUFBQSxJQUNSO0FBQUEsRUFDRixTQUFTLEdBQUc7QUFDVixZQUFRLEtBQUssYUFBYSxLQUFLLElBQUksY0FBYyxVQUFVLENBQUMsQ0FBQztBQUFBLEVBQy9EO0FBQ0Y7QUFHTyxTQUFTLGdCQUFnQixLQUFjLE1BQXVDO0FBQ25GLFNBQU8sYUFBYSxLQUFLLElBQUk7QUFDL0I7QUFlQSxJQUFNLGtCQUFrQixvQkFBSSxJQUE2QztBQUVsRSxTQUFTLGlCQUNkLEtBQ0EsTUFDQSxRQUErQixDQUFDLEdBQ0M7QUFDakMsUUFBTSxVQUFVLGdCQUFnQixJQUFJLEtBQUssRUFBRTtBQUMzQyxNQUFJLFFBQVMsUUFBTztBQUNwQixRQUFNLE1BQU0sV0FBVyxLQUFLLE1BQU0sS0FBSyxFQUFFLFFBQVEsTUFBTTtBQUNyRCxRQUFJLGdCQUFnQixJQUFJLEtBQUssRUFBRSxNQUFNLElBQUssaUJBQWdCLE9BQU8sS0FBSyxFQUFFO0FBQUEsRUFDMUUsQ0FBQztBQUNELGtCQUFnQixJQUFJLEtBQUssSUFBSSxHQUFHO0FBQ2hDLFNBQU87QUFDVDtBQUVBLGVBQWUsV0FDYixLQUNBLE1BQ0EsT0FDaUM7QUFDakMsUUFBTSxRQUFRLENBQUMsU0FBb0I7QUF0Z0JyQztBQXNnQndDLHVCQUFNLFlBQU4sK0JBQWdCO0FBQUE7QUFFdEQsUUFBTSxRQUFRO0FBQ2QsUUFBTSxVQUFVLE1BQU0sWUFBWSxJQUFJO0FBRXRDLFFBQU0sTUFBTSxRQUFRLE9BQU8sR0FBRztBQUM5QixRQUFNLFNBQVMsTUFBTSxlQUFlLE1BQU0sUUFBUSxHQUFHO0FBQ3JELGNBQVksV0FBVyxPQUFPLFFBQVEsR0FBSTtBQUMxQyxjQUFZLGNBQWMsT0FBTyxRQUFRLENBQUM7QUFFMUMsUUFBTSxTQUFTO0FBQ2YsUUFBTSxNQUFNLFlBQVksS0FBSyxJQUFJO0FBQ2pDLFFBQU0sVUFBVSxLQUFLLEdBQUc7QUFFeEIsUUFBTSxlQUFlLEtBQUssR0FBRyxHQUFHLFlBQVksT0FBTyxNQUFNO0FBQ3pELFFBQU0sZUFBZSxLQUFLLEdBQUcsR0FBRyxlQUFlLE9BQU8sTUFBTTtBQUM1RCxRQUFNLGVBQWUsS0FBSyxHQUFHLEdBQUcsa0JBQWtCLFFBQVEsWUFBWTtBQUV0RSxRQUFNLFNBQVM7QUFDZixRQUFNLFFBQVEsTUFBTSxtQkFBbUIsS0FBSyxJQUFJO0FBQ2hELE1BQUksQ0FBQyxNQUFNLGFBQWEsZ0JBQWdCLE1BQU0sU0FBUyxRQUFRLE9BQU8sTUFBTSxHQUFHO0FBQzdFLFVBQU0sSUFBSTtBQUFBLE1BQ1IsZUFBZSxNQUFNLFdBQVcsS0FBSyxPQUFPLFFBQVEsT0FBTztBQUFBLElBQzdEO0FBQUEsRUFDRjtBQUVBLFFBQU0sT0FBTztBQUNiLFFBQU0sVUFBVSxNQUFNLGFBQWEsS0FBSyxJQUFJO0FBQzVDLFNBQU8sRUFBRSxTQUFTLFFBQVEsU0FBUyxLQUFLLFNBQVMsS0FBSyxPQUFPLElBQUk7QUFDbkU7QUFHTyxTQUFTLGlCQUFpQixNQUE2QjtBQUM1RCxTQUFPLHNCQUFzQixLQUFLLFFBQVE7QUFDNUM7OztBQ2ppQkEsSUFBQUUsbUJBQStCO0FBa0J4QixJQUFNLHdCQUFOLGNBQW9DLHVCQUFNO0FBQUEsRUFVL0MsWUFBWSxNQUEyQjtBQUNyQyxVQUFNLEtBQUssR0FBRztBQVBoQixTQUFRLE9BQU87QUFRYixTQUFLLE9BQU8sS0FBSztBQUNqQixTQUFLLFNBQVMsQ0FBQyxDQUFDLEtBQUs7QUFDckIsU0FBSyxjQUFjLEtBQUs7QUFBQSxFQUMxQjtBQUFBLEVBRUEsU0FBZTtBQUNiLFVBQU0sRUFBRSxXQUFXLFNBQVMsUUFBUSxJQUFJO0FBQ3hDLFlBQVEsU0FBUyx1QkFBdUI7QUFFeEMsdUNBQVMsU0FBUztBQUNsQixjQUFVLE1BQU07QUFDaEIsY0FBVSxTQUFTLGFBQWE7QUFDaEMsY0FBVSxNQUFNLFlBQVksb0JBQW9CLGdCQUFnQixLQUFLLEtBQUssRUFBRSxLQUFLLFNBQVM7QUFHMUYsVUFBTSxPQUFPLFVBQVUsVUFBVSxrQkFBa0I7QUFDbkQsVUFBTSxVQUFVLEtBQUssV0FBVyxnQkFBZ0I7QUFDaEQsa0NBQVEsU0FBUyxLQUFLLEtBQUssSUFBSTtBQUMvQixVQUFNLE9BQU8sS0FBSyxVQUFVLGtCQUFrQjtBQUM5QyxTQUFLLFVBQVUsRUFBRSxLQUFLLHFCQUFxQixNQUFNLEtBQUssS0FBSyxVQUFVLENBQUM7QUFDdEUsU0FBSyxVQUFVO0FBQUEsTUFDYixLQUFLO0FBQUEsTUFDTCxNQUFNLEdBQUcsS0FBSyxLQUFLLElBQUksVUFBVSxLQUFLLFNBQVMsa0JBQWtCLEVBQUU7QUFBQSxJQUNyRSxDQUFDO0FBR0QsY0FBVSxTQUFTLEtBQUssRUFBRSxLQUFLLG9CQUFvQixNQUFNLGNBQWMsS0FBSyxJQUFJLEVBQUUsQ0FBQztBQUNuRixjQUFVLFNBQVMsS0FBSztBQUFBLE1BQ3RCLEtBQUs7QUFBQSxNQUNMLE1BQU07QUFBQSxJQUNSLENBQUM7QUFHRCxTQUFLLFVBQVUsVUFBVSxVQUFVLG1CQUFtQjtBQUN0RCxTQUFLLFFBQVEsU0FBUztBQUd0QixVQUFNLFVBQVUsVUFBVSxVQUFVLHFCQUFxQjtBQUN6RCxTQUFLLFVBQVUsUUFBUSxTQUFTLFVBQVUsRUFBRSxLQUFLLG9CQUFvQixNQUFNLFNBQVMsQ0FBQztBQUNyRixTQUFLLFFBQVEsT0FBTztBQUNwQixZQUFRLFdBQVcsRUFBRSxLQUFLLHFCQUFxQixDQUFDO0FBQ2hELFNBQUssV0FBVyxRQUFRLFNBQVMsVUFBVSxFQUFFLEtBQUsscUJBQXFCLE1BQU0sS0FBSyxDQUFDO0FBQ25GLFNBQUssU0FBUyxPQUFPO0FBQ3JCLFNBQUssYUFBYSxRQUFRLFNBQVMsVUFBVTtBQUFBLE1BQzNDLEtBQUs7QUFBQSxNQUNMLE1BQU0sS0FBSyxTQUFTLFlBQVk7QUFBQSxJQUNsQyxDQUFDO0FBQ0QsU0FBSyxXQUFXLE9BQU87QUFFdkIsU0FBSyxXQUFXLFVBQVUsTUFBTSxLQUFLLEtBQUssVUFBVTtBQUNwRCxTQUFLLFNBQVMsVUFBVSxNQUFNLEtBQUssTUFBTTtBQUN6QyxTQUFLLFFBQVEsVUFBVSxNQUFNLE9BQU8sS0FBSyxpQkFBaUIsS0FBSyxJQUFJLEdBQUcsUUFBUTtBQUFBLEVBQ2hGO0FBQUEsRUFFQSxVQUFnQjtBQUNkLFNBQUssVUFBVSxNQUFNO0FBQUEsRUFDdkI7QUFBQSxFQUVRLFNBQVMsTUFBYyxPQUFnQyxRQUFjO0FBQzNFLFNBQUssUUFBUSxTQUFTO0FBQ3RCLFNBQUssUUFBUSxRQUFRLElBQUk7QUFDekIsU0FBSyxRQUFRLFlBQVksV0FBVyxTQUFTLE1BQU07QUFDbkQsU0FBSyxRQUFRLFlBQVksVUFBVSxTQUFTLEtBQUs7QUFBQSxFQUNuRDtBQUFBLEVBRUEsTUFBYyxZQUEyQjtBQUN2QyxRQUFJLEtBQUssS0FBTTtBQUNmLFNBQUssT0FBTztBQUNaLFNBQUssV0FBVyxXQUFXO0FBQzNCLFNBQUssU0FBUyxXQUFXO0FBQ3pCLFNBQUssUUFBUSxXQUFXO0FBQ3hCLFNBQUssV0FBVyxRQUFRLE1BQU07QUFDOUIsU0FBSyxTQUFTLFFBQVE7QUFDdEIsUUFBSTtBQUNGLFlBQU0sU0FBUyxNQUFNLGlCQUFpQixLQUFLLEtBQUssS0FBSyxNQUFNO0FBQUEsUUFDekQsU0FBUyxDQUFDLFNBQVMsS0FBSyxTQUFTLElBQUk7QUFBQSxNQUN2QyxDQUFDO0FBQ0QsVUFBSSxDQUFDLE9BQU8sU0FBUztBQUVuQixhQUFLLFNBQVMsT0FBTyxPQUFPLE9BQU8sNkJBQTZCLE1BQU07QUFDdEUsYUFBSyxXQUFXLFFBQVEsSUFBSTtBQUM1QixhQUFLLFdBQVcsV0FBVztBQUMzQixhQUFLLFdBQVcsVUFBVSxNQUFNLEtBQUssTUFBTTtBQUMzQyxhQUFLLFNBQVMsV0FBVztBQUN6QixhQUFLLE9BQU87QUFDWjtBQUFBLE1BQ0Y7QUFDQSxXQUFLLFNBQVMsV0FBVztBQUN6QixXQUFLLE1BQU07QUFDWCxZQUFNLEtBQUssWUFBWTtBQUFBLElBQ3pCLFNBQVMsR0FBRztBQUNWLFlBQU0sVUFBVSxRQUFRLHVCQUFhLFlBQVcsQ0FBQztBQUNqRCxXQUFLLFNBQVMsUUFBUSxPQUFPLElBQUksS0FBSztBQUN0QyxXQUFLLFdBQVcsUUFBUSxJQUFJO0FBQzVCLFdBQUssV0FBVyxXQUFXO0FBQzNCLFdBQUssU0FBUyxXQUFXO0FBQ3pCLFdBQUssUUFBUSxXQUFXO0FBQ3hCLFdBQUssT0FBTztBQUFBLElBQ2Q7QUFBQSxFQUNGO0FBQ0Y7QUFHQSxTQUFTLGNBQWMsTUFBNkI7QUFDbEQsVUFBUSxLQUFLLElBQUk7QUFBQSxJQUNmLEtBQUs7QUFDSCxhQUFPO0FBQUEsSUFFVCxLQUFLO0FBQ0gsYUFBTztBQUFBLElBR1QsS0FBSztBQUNILGFBQU87QUFBQSxJQUVUO0FBQ0UsYUFBTyxLQUFLO0FBQUEsRUFDaEI7QUFDRjs7O0FDdkpBLElBQUFDLG1CQU9PO0FBWUEsSUFBTSxtQkFBTixjQUErQixtQ0FBeUI7QUFBQSxFQUc3RCxZQUFZLEtBQVUsVUFBaUM7QUFDckQsVUFBTSxHQUFHO0FBQ1QsU0FBSyxXQUFXO0FBQ2hCLFNBQUssZUFBZSxVQUFVO0FBQUEsRUFDaEM7QUFBQSxFQUVBLFdBQW9CO0FBQ2xCLFdBQU8sS0FBSyxJQUFJLE1BQU0sU0FBUyxFQUM1QixNQUFNLEVBQ04sS0FBSyxDQUFDLEdBQUcsTUFBTSxFQUFFLEtBQUssY0FBYyxFQUFFLE1BQU0sWUFBWSxDQUFDO0FBQUEsRUFDOUQ7QUFBQSxFQUVBLFlBQVksTUFBcUI7QUFDL0IsV0FBTyxLQUFLO0FBQUEsRUFDZDtBQUFBLEVBRUEsYUFBYSxNQUFtQjtBQUM5QixTQUFLLFNBQVMsSUFBSTtBQUFBLEVBQ3BCO0FBQ0Y7OztBQzFDQSxJQUFBQyxtQkFBb0M7QUFLN0IsSUFBTSxtQkFBTixjQUErQix1QkFBTTtBQUFBLEVBUTFDLFlBQVksS0FBVSxRQUFzQixRQUFnQixXQUF3QjtBQUNsRixVQUFNLEdBQUc7QUFIWCxTQUFRLFNBQVM7QUFJZixTQUFLLFNBQVM7QUFDZCxTQUFLLFNBQVM7QUFDZCxTQUFLLFlBQVk7QUFBQSxFQUNuQjtBQUFBLEVBRUEsU0FBZTtBQUNiLFVBQU0sRUFBRSxVQUFVLElBQUk7QUFDdEIsVUFBTSxPQUFPLEtBQUssT0FBTyxTQUFTLEtBQUssTUFBTTtBQUM3QyxTQUFLLFFBQVEsUUFBUSxVQUFVLElBQUksRUFBRTtBQUNyQyxjQUFVLFNBQVMsc0JBQXNCO0FBRXpDLGNBQVUsU0FBUyxLQUFLO0FBQUEsTUFDdEIsTUFBTTtBQUFBLE1BQ04sS0FBSztBQUFBLElBQ1AsQ0FBQztBQUVELFVBQU0sUUFBUSxVQUFVLFVBQVUsRUFBRSxLQUFLLHdCQUF3QixDQUFDO0FBQ2xFLFVBQU0sU0FBUyxNQUFNLFNBQVMsU0FBUztBQUFBLE1BQ3JDLE1BQU07QUFBQSxNQUNOLGFBQWE7QUFBQSxNQUNiLEtBQUs7QUFBQSxJQUNQLENBQUM7QUFDRCxXQUFPLGlCQUFpQixTQUFTLE1BQU07QUFDckMsV0FBSyxTQUFTLE9BQU8sTUFBTSxLQUFLLEVBQUUsWUFBWTtBQUM5QyxXQUFLLFdBQVc7QUFBQSxJQUNsQixDQUFDO0FBQ0QsVUFBTSxTQUFTLE1BQU0sU0FBUyxVQUFVLEVBQUUsTUFBTSxLQUFLLENBQUM7QUFDdEQsV0FBTyxpQkFBaUIsU0FBUyxNQUFNO0FBQ3JDLFdBQUssT0FBTyxpQkFBaUIsS0FBSyxNQUFNO0FBQ3hDLFdBQUssV0FBVztBQUFBLElBQ2xCLENBQUM7QUFDRCxVQUFNLFVBQVUsTUFBTSxTQUFTLFVBQVUsRUFBRSxNQUFNLE1BQU0sQ0FBQztBQUN4RCxZQUFRLGlCQUFpQixTQUFTLE1BQU07QUFDdEMsWUFBTSxNQUFNLEtBQUssT0FBTyxTQUFTLElBQUk7QUFDckMsaUJBQVcsU0FBUyxJQUFLLE1BQUssT0FBTyxtQkFBbUIsS0FBSyxRQUFRLE1BQU0sSUFBSSxJQUFJO0FBQ25GLFdBQUssV0FBVztBQUFBLElBQ2xCLENBQUM7QUFDRCxTQUFLLFVBQVUsTUFBTSxTQUFTLFFBQVEsRUFBRSxLQUFLLHdCQUF3QixDQUFDO0FBRXRFLFNBQUssU0FBUyxVQUFVLFVBQVUsRUFBRSxLQUFLLHVCQUF1QixDQUFDO0FBQ2pFLFNBQUssV0FBVztBQUFBLEVBQ2xCO0FBQUEsRUFFQSxVQUFnQjtBQTdEbEI7QUE4REksU0FBSyxVQUFVLE1BQU07QUFDckIsZUFBSyxjQUFMO0FBQUEsRUFDRjtBQUFBLEVBRVEsYUFBbUI7QUFDekIsU0FBSyxPQUFPLE1BQU07QUFDbEIsVUFBTSxNQUFNLEtBQUssT0FBTyxTQUFTLElBQUk7QUFDckMsVUFBTSxRQUFRLElBQUksT0FBTyxDQUFDLFVBQVU7QUFDbEMsVUFBSSxDQUFDLEtBQUssT0FBUSxRQUFPO0FBQ3pCLFlBQU0sTUFBTSxHQUFHLE1BQU0sSUFBSSxJQUFJLE1BQU0sRUFBRSxJQUFJLE1BQU0sUUFBUSxFQUFFLEdBQUcsWUFBWTtBQUN4RSxhQUFPLElBQUksU0FBUyxLQUFLLE1BQU07QUFBQSxJQUNqQyxDQUFDO0FBQ0QsVUFBTSxlQUFlLElBQUksT0FBTyxDQUFDLE1BQU0sQ0FBQyxLQUFLLE9BQU8sa0JBQWtCLEtBQUssUUFBUSxFQUFFLEVBQUUsQ0FBQyxFQUFFO0FBQzFGLFNBQUssUUFBUSxRQUFRLE1BQU0sWUFBWSxNQUFNLElBQUksTUFBTSxFQUFFO0FBRXpELFFBQUksQ0FBQyxNQUFNLFFBQVE7QUFDakIsV0FBSyxPQUFPLFNBQVMsS0FBSyxFQUFFLE1BQU0sWUFBWSxLQUFLLG9CQUFvQixDQUFDO0FBQ3hFO0FBQUEsSUFDRjtBQUNBLGVBQVcsU0FBUyxNQUFPLE1BQUssVUFBVSxLQUFLO0FBQUEsRUFDakQ7QUFBQSxFQUVRLFVBQVUsT0FBMEI7QUFDMUMsVUFBTSxTQUFTLFNBQVMsS0FBSztBQUM3QixVQUFNLE9BQU8sU0FBUyxhQUFhLE9BQU8sSUFBSSxJQUFJO0FBQ2xELFVBQU0sUUFBUSxNQUFNLFVBQVUsU0FBUyxPQUFPO0FBQzlDLFVBQU0sTUFBTSxJQUFJLHlCQUFRLEtBQUssTUFBTSxFQUNoQyxRQUFRLE1BQU0sSUFBSSxFQUNsQixRQUFRLENBQUMsTUFBTSxPQUFPLGFBQWEsS0FBSyxDQUFDLEVBQUUsT0FBTyxPQUFPLEVBQUUsS0FBSyxLQUFLLENBQUM7QUFDekUsUUFBSSxVQUFVLENBQUMsV0FBVztBQUN4QixhQUNHLFNBQVMsQ0FBQyxLQUFLLE9BQU8sa0JBQWtCLEtBQUssUUFBUSxNQUFNLEVBQUUsQ0FBQyxFQUM5RCxTQUFTLENBQUMsVUFBVTtBQUNuQixhQUFLLE9BQU8sbUJBQW1CLEtBQUssUUFBUSxNQUFNLElBQUksQ0FBQyxLQUFLO0FBQzVELGNBQU0sUUFBUSxLQUFLLE9BQU8sU0FBUyxJQUFJLEVBQ3BDLE9BQU8sQ0FBQyxNQUFNLENBQUMsS0FBSyxPQUFPLGtCQUFrQixLQUFLLFFBQVEsRUFBRSxFQUFFLENBQUMsRUFBRTtBQUNwRSxhQUFLLFFBQVEsUUFBUSxNQUFNLEtBQUssTUFBTSxLQUFLLE9BQU8sU0FBUyxJQUFJLEVBQUUsTUFBTSxFQUFFO0FBQUEsTUFDM0UsQ0FBQztBQUFBLElBQ0wsQ0FBQztBQUFBLEVBQ0g7QUFDRjs7O0FkaUJBLElBQU0sa0JBQWtCO0FBRXhCLElBQU0sZUFBZTtBQUVyQixJQUFNLG9CQUFvQixvQkFBSSxJQUFJLENBQUMsUUFBUSxRQUFRLFFBQVEsT0FBTyxLQUFLLENBQUM7QUFleEUsSUFBcUIsZUFBckIsY0FBMEMseUJBQU87QUFBQSxFQUFqRDtBQUFBO0FBQ0Usb0JBQVcsSUFBSSxjQUFjO0FBQzdCLGtCQUFTLG9CQUFJLElBQXlCO0FBQ3RDLG9CQUFXO0FBQ1gsU0FBUSxPQUFtQixDQUFDO0FBQzVCLFNBQVEsa0JBQWtCLG9CQUFJLElBQTRCO0FBQzFELFNBQVEscUJBQXFCO0FBQzdCLFNBQVEsWUFBMkI7QUFDbkMsU0FBUSxrQkFBa0I7QUFFMUI7QUFBQSxTQUFRLG1CQUF3QyxDQUFDO0FBQ2pELFNBQVEsa0JBQWtCO0FBQzFCLFNBQVEsaUJBQWlCO0FBQ3pCLFNBQVEsdUJBQXNDO0FBRTlDO0FBQUEsU0FBUSxnQkFBZ0I7QUFDeEIsU0FBUSxjQUFxQztBQUk3QyxTQUFRLGlCQUFpQixNQUFZLEtBQUssZUFBZTtBQUFBO0FBQUEsRUFFekQsTUFBTSxTQUF3QjtBQWhLaEM7QUFpS0ksU0FBSyxPQUFPLEtBQUs7QUFBQSxPQUNiLFdBQU0sS0FBSyxTQUFTLEVBQUUsTUFBTSxNQUFNLElBQUksTUFBdEMsWUFBa0UsQ0FBQztBQUFBLElBQ3ZFO0FBQ0EsU0FBSyxlQUFlO0FBRXBCLFFBQUksT0FBTyxXQUFXLGVBQWUsT0FBTyxPQUFPLGVBQWUsWUFBWTtBQUM1RSxXQUFLLGNBQWMsT0FBTyxXQUFXLGtDQUFrQztBQUN2RSxXQUFLLFlBQVksaUJBQWlCLFVBQVUsS0FBSyxjQUFjO0FBQUEsSUFDakU7QUFJQSxTQUFLLGNBQWM7QUFFbkIsU0FBSyxtQkFBbUI7QUFDeEIsU0FBSyxTQUFTLFNBQVMsS0FBSyxLQUFLLElBQUksSUFBSSxXQUFXLElBQUksQ0FBQyxTQUFTLEtBQUssT0FBTyxDQUFDLENBQUM7QUFDaEYsU0FBSyxrQkFBa0I7QUFFdkIsU0FBSyxhQUFhLElBQUksV0FBVyxLQUFLLEdBQUc7QUFFekMsU0FBSyxjQUFjLEtBQUssSUFBSSxNQUFNLEdBQUcsVUFBVSxNQUFNLEtBQUssV0FBVyxXQUFXLENBQUMsQ0FBQztBQUNsRixTQUFLLGNBQWMsS0FBSyxJQUFJLE1BQU0sR0FBRyxVQUFVLE1BQU0sS0FBSyxXQUFXLFdBQVcsQ0FBQyxDQUFDO0FBQ2xGLFNBQUssY0FBYyxLQUFLLElBQUksTUFBTSxHQUFHLFVBQVUsTUFBTSxLQUFLLFdBQVcsV0FBVyxDQUFDLENBQUM7QUFFbEYsZUFBVyxRQUFRLEtBQUssS0FBSyxVQUFVLENBQUMsRUFBRyxNQUFLLGNBQWMsSUFBSTtBQUNsRSxTQUFLLFdBQVcsS0FBSyxLQUFLLFVBQVUsS0FBSyxPQUFPLElBQUksS0FBSyxLQUFLLE1BQU0sSUFDaEUsS0FBSyxLQUFLLFNBQ1QsS0FBSyxPQUFPLEtBQUssRUFBRSxLQUFLLEVBQUUsU0FBUztBQUd4QyxTQUFLLElBQUksVUFBVSxjQUFjLE1BQU07QUFDckMsV0FBSyxTQUFTLFNBQVMsS0FBSyxLQUFLLElBQUksSUFBSSxXQUFXLElBQUksQ0FBQyxTQUFTLEtBQUssT0FBTyxDQUFDLENBQUM7QUFDaEYsV0FBSyxVQUFVO0FBQ2YsV0FBSyxLQUFLLGdCQUFnQixJQUFJO0FBQUEsSUFDaEMsQ0FBQztBQUVELFNBQUssaUJBQWlCO0FBQ3RCLFNBQUssY0FBYyxLQUFLLElBQUksVUFBVSxHQUFHLHNCQUFzQixNQUFNO0FBQ25FLGlCQUFXLE1BQU0sS0FBSyxPQUFPLE9BQU8sRUFBRyxJQUFHLEtBQUssbUJBQW1CO0FBQUEsSUFDcEUsQ0FBQyxDQUFDO0FBQ0YsU0FBSyxjQUFjLEtBQUssSUFBSSxVQUFVLEdBQUcsYUFBYSxDQUFDLE1BQU0sU0FBUztBQUNwRSxVQUFJLEVBQUUsZ0JBQWdCLHlCQUFRO0FBQzlCLFdBQUssUUFBUSxDQUFDLFNBQVMsS0FDcEIsU0FBUyxhQUFhLEVBQ3RCLFFBQVEsYUFBYSxFQUNyQixRQUFRLE1BQUc7QUE5TXBCLFlBQUFDO0FBOE11QixnQkFBQUEsTUFBQSxLQUFLLGNBQWMsTUFBbkIsZ0JBQUFBLElBQXNCLE1BQU0sZUFBZSxLQUFLO0FBQUEsT0FBSyxDQUFDO0FBQUEsSUFDekUsQ0FBQyxDQUFDO0FBRUYsU0FBSyxjQUFjO0FBRW5CLGVBQVcsTUFBTSxLQUFLLE9BQU8sT0FBTyxFQUFHLE9BQU0sR0FBRyxLQUFLLFFBQVE7QUFDN0QsU0FBSyxLQUFLLGtCQUFrQjtBQUFBLEVBQzlCO0FBQUE7QUFBQSxFQUdRLGdCQUFzQjtBQUM1QixVQUFNLE9BQU87QUFBQSxNQUNYO0FBQUEsTUFBd0I7QUFBQSxNQUFzQjtBQUFBLE1BQW1CO0FBQUEsTUFDakU7QUFBQSxNQUFpQjtBQUFBLE1BQXNCO0FBQUEsTUFBbUI7QUFBQSxNQUMxRDtBQUFBLE1BQXNCO0FBQUEsTUFBc0I7QUFBQSxNQUFzQjtBQUFBLE1BQ2xFO0FBQUEsSUFDRjtBQUNBLGVBQVcsT0FBTyxLQUFNLFVBQVMsaUJBQWlCLEdBQUcsRUFBRSxRQUFRLENBQUMsT0FBTyxHQUFHLE9BQU8sQ0FBQztBQUNsRixVQUFNLFVBQVU7QUFBQSxNQUFDO0FBQUEsTUFBZ0I7QUFBQSxNQUFvQjtBQUFBLE1BQ25EO0FBQUEsTUFBOEI7QUFBQSxNQUE0QjtBQUFBLE1BQzFEO0FBQUEsTUFBaUM7QUFBQSxNQUNqQztBQUFBLE1BQW9DO0FBQUEsTUFDcEM7QUFBQSxNQUFpQztBQUFBLE1BQ2pDO0FBQUEsSUFBK0I7QUFDakMsZUFBVyxPQUFPLFFBQVMsVUFBUyxpQkFBaUIsSUFBSSxHQUFHLEVBQUUsRUFBRSxRQUFRLENBQUMsT0FBTyxHQUFHLFVBQVUsT0FBTyxHQUFHLENBQUM7QUFDeEcsYUFBUyxpQkFBaUIsb0RBQW9ELEVBQUUsUUFBUSxDQUFDLE9BQU8sR0FBRyxnQkFBZ0IsV0FBVyxDQUFDO0FBQUEsRUFDakk7QUFBQSxFQUVBLFdBQWlCO0FBQ2YsUUFBSSxLQUFLLGFBQWE7QUFDcEIsV0FBSyxZQUFZLG9CQUFvQixVQUFVLEtBQUssY0FBYztBQUNsRSxXQUFLLGNBQWM7QUFBQSxJQUNyQjtBQUNBLFFBQUssT0FBOEMsVUFBVSxHQUFHO0FBQzlELGFBQVEsT0FBOEMsVUFBVTtBQUFBLElBQ2xFO0FBQ0EsZUFBVyxNQUFNLEtBQUssT0FBTyxPQUFPLEVBQUcsSUFBRyxLQUFLLFFBQVE7QUFDdkQsU0FBSyxVQUFVO0FBQUEsRUFDakI7QUFBQTtBQUFBLEVBSUEsV0FBVyxRQUF3QjtBQUNqQyxXQUFPLGFBQWEsTUFBTTtBQUFBLEVBQzVCO0FBQUEsRUFFQSxZQUFZLFFBQTBCO0FBNVB4QztBQTZQSSxZQUFPLHNCQUFLLE9BQU8sSUFBSSxNQUFNLE1BQXRCLG1CQUF5QixTQUF6QixhQUNELEtBQUssS0FBSyxVQUFVLENBQUMsR0FBRyxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sTUFBTSxNQURsRCxZQUVGLEVBQUUsSUFBSSxRQUFRLE1BQU0sTUFBTTtBQUFBLEVBQ2pDO0FBQUEsRUFFQSxTQUFTLFFBQXdCO0FBQy9CLFdBQU8sS0FBSyxZQUFZLE1BQU0sRUFBRTtBQUFBLEVBQ2xDO0FBQUEsRUFFQSxnQkFBb0M7QUFDbEMsVUFBTSxLQUFLLEtBQUssT0FBTyxJQUFJLEtBQUssUUFBUTtBQUN4QyxRQUFJLEdBQUksUUFBTztBQUNmLFVBQU0sUUFBUSxLQUFLLE9BQU8sT0FBTyxFQUFFLEtBQUs7QUFDeEMsV0FBTyxNQUFNLE9BQU8sT0FBTyxNQUFNO0FBQUEsRUFDbkM7QUFBQSxFQUVBLGNBQWMsUUFBc0I7QUFDbEMsUUFBSSxDQUFDLEtBQUssT0FBTyxJQUFJLE1BQU0sS0FBSyxLQUFLLGFBQWEsT0FBUTtBQUMxRCxTQUFLLFdBQVc7QUFDaEIsU0FBSyxLQUFLLFNBQVM7QUFDbkIsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsV0FBVyxRQUErQjtBQUN4QyxVQUFNLFNBQVMsSUFBSSxJQUFJLEtBQUssWUFBWSxNQUFNLEVBQUUsVUFBVSxDQUFDLENBQUM7QUFDNUQsVUFBTSxPQUFPLEtBQUssU0FBUyxLQUFLLEVBQUUsT0FBTyxDQUFDLE1BQU0sQ0FBQyxPQUFPLElBQUksRUFBRSxFQUFFLENBQUM7QUFDakUsVUFBTSxRQUFRLEtBQUssS0FBSyxjQUFjLENBQUM7QUFDdkMsUUFBSSxDQUFDLE1BQU0sT0FBUSxRQUFPO0FBQzFCLFVBQU0sT0FBTyxJQUFJLElBQUksTUFBTSxJQUFJLENBQUMsSUFBSSxNQUFNLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQztBQUVsRCxXQUFPLEtBQUssS0FBSyxDQUFDLEdBQUcsTUFBRztBQTVSNUI7QUE0UmdDLHlCQUFLLElBQUksRUFBRSxFQUFFLE1BQWIsWUFBa0IsT0FBTyxzQkFDaEQsVUFBSyxJQUFJLEVBQUUsRUFBRSxNQUFiLFlBQWtCLE9BQU87QUFBQSxLQUFpQjtBQUFBLEVBQ2pEO0FBQUE7QUFBQSxFQUdBLGNBQWMsS0FBcUI7QUFDakMsVUFBTSxPQUFPLENBQUMsR0FBRyxJQUFJLElBQUksSUFBSSxPQUFPLENBQUMsT0FBTyxPQUFPLE9BQU8sWUFBWSxFQUFFLENBQUMsQ0FBQztBQUMxRSxVQUFNLE9BQU8sS0FBSyxLQUFLLGNBQWMsQ0FBQztBQUN0QyxRQUFJLEtBQUssV0FBVyxLQUFLLFVBQVUsS0FBSyxNQUFNLENBQUMsSUFBSSxNQUFNLE9BQU8sS0FBSyxDQUFDLENBQUMsRUFBRztBQUMxRSxTQUFLLEtBQUssYUFBYTtBQUN2QixTQUFLLGVBQWU7QUFDcEIsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQSxFQUVBLFVBQVUsUUFBZ0IsT0FBZ0M7QUFDeEQsVUFBTSxLQUFLLEtBQUssT0FBTyxJQUFJLE1BQU07QUFDakMsUUFBSSxDQUFDLEdBQUk7QUFDVCxXQUFPLE9BQU8sR0FBRyxNQUFNLEtBQUs7QUFDNUIsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsVUFBVSxRQUFnQixNQUFzQjtBQWxUbEQ7QUFtVEksV0FBSyxVQUFLLE9BQU8sSUFBSSxNQUFNLE1BQXRCLG1CQUF5QixLQUFLLE1BQU07QUFBQSxFQUMzQztBQUFBLEVBRUEsbUJBQW1CLFFBQWdCLFNBQWlCLFFBQXVCO0FBQ3pFLFVBQU0sS0FBSyxLQUFLLE9BQU8sSUFBSSxNQUFNO0FBQ2pDLFFBQUksQ0FBQyxHQUFJO0FBQ1QsVUFBTSxNQUFNLElBQUksSUFBSSxHQUFHLEtBQUssVUFBVSxDQUFDLENBQUM7QUFDeEMsUUFBSSxPQUFRLEtBQUksSUFBSSxPQUFPO0FBQUEsUUFDdEIsS0FBSSxPQUFPLE9BQU87QUFDdkIsT0FBRyxLQUFLLFNBQVMsQ0FBQyxHQUFHLEdBQUc7QUFDeEIsU0FBSyxlQUFlO0FBQ3BCLFNBQUssYUFBYTtBQUFBLEVBQ3BCO0FBQUEsRUFFQSxrQkFBa0IsUUFBZ0IsU0FBMEI7QUFDMUQsWUFBUSxLQUFLLFlBQVksTUFBTSxFQUFFLFVBQVUsQ0FBQyxHQUFHLFNBQVMsT0FBTztBQUFBLEVBQ2pFO0FBQUEsRUFFQSxpQkFBaUIsUUFBc0I7QUFDckMsVUFBTSxLQUFLLEtBQUssT0FBTyxJQUFJLE1BQU07QUFDakMsUUFBSSxDQUFDLEdBQUk7QUFDVCxPQUFHLEtBQUssU0FBUyxDQUFDO0FBQ2xCLFNBQUssZUFBZTtBQUNwQixTQUFLLGFBQWE7QUFBQSxFQUNwQjtBQUFBLEVBRUEsWUFBWSxRQUFnQixNQUFvQjtBQUM5QyxVQUFNLEtBQUssS0FBSyxPQUFPLElBQUksTUFBTTtBQUNqQyxVQUFNLE9BQU8sS0FBSyxLQUFLO0FBQ3ZCLFFBQUksQ0FBQyxNQUFNLENBQUMsS0FBTTtBQUNsQixPQUFHLEtBQUssT0FBTztBQUNmLE9BQUcsTUFBTSxZQUFZLElBQUk7QUFDekIsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsY0FBYyxVQUFzQztBQXZWdEQ7QUF3VkksVUFBTSxNQUFNLEtBQUssT0FBTyxJQUFJLFFBQVE7QUFDcEMsUUFBSSxDQUFDLElBQUssUUFBTztBQUNqQixVQUFNLEtBQUssS0FBSyxVQUFVO0FBQzFCLFFBQUksUUFBeUM7QUFDN0MsUUFBSSxJQUFJLEtBQUssTUFBTyxTQUFRLEVBQUUsR0FBRyxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksR0FBRyxJQUFJLEtBQUssTUFBTSxJQUFJLEdBQUc7QUFBQSxhQUN4RSxJQUFJLEtBQUssU0FBUyxTQUFTO0FBRWxDLFlBQU0sUUFBTyxTQUFJLE1BQU0sSUFBSSxNQUFkLG1CQUFpQjtBQUM5QixVQUFJLEtBQU0sU0FBUSxFQUFFLEdBQUcsS0FBSyxJQUFJLElBQUksR0FBRyxLQUFLLElBQUksR0FBRztBQUFBLElBQ3JEO0FBRUEsVUFBTSxPQUFPLElBQUksS0FBSyxLQUFLLFFBQVEsbUJBQW1CLEVBQUUsS0FBSyxJQUFJLEtBQUs7QUFDdEUsVUFBTSxPQUFpQjtBQUFBLE1BQ3JCO0FBQUEsTUFDQSxNQUFNLEtBQUssV0FBVyxHQUFHLElBQUksS0FBSztBQUFBLE1BQ2xDLE1BQU07QUFBQSxNQUNOO0FBQUEsTUFDQSxXQUFXLElBQUksS0FBSyxZQUFZLEVBQUUsR0FBRyxJQUFJLEtBQUssVUFBVSxJQUFJO0FBQUEsTUFDNUQsUUFBUSxDQUFDLEdBQUksSUFBSSxLQUFLLFVBQVUsQ0FBQyxDQUFFO0FBQUEsSUFDckM7QUFDQSxVQUFNLEtBQUssS0FBSyx5QkFBeUIsSUFBSTtBQUM3QyxTQUFLLFdBQVc7QUFDaEIsU0FBSyxhQUFhO0FBQ2xCLE9BQUcsS0FBSyxVQUFVO0FBQ2xCLFFBQUkseUJBQU8sUUFBUSxLQUFLLElBQUksR0FBRztBQUMvQixXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHQSxhQUEwQjtBQUN4QixVQUFNLE9BQWlCO0FBQUEsTUFDckIsSUFBSSxLQUFLLFVBQVU7QUFBQSxNQUNuQixNQUFNLEtBQUssV0FBVyxJQUFJO0FBQUEsTUFDMUIsTUFBTTtBQUFBLE1BQ04sT0FBTztBQUFBLE1BQ1AsV0FBVztBQUFBLE1BQ1gsUUFBUSxDQUFDO0FBQUEsSUFDWDtBQUNBLFVBQU0sS0FBSyxLQUFLLHlCQUF5QixJQUFJO0FBQzdDLFNBQUssV0FBVyxLQUFLO0FBQ3JCLFNBQUssYUFBYTtBQUNsQixPQUFHLEtBQUssVUFBVTtBQUNsQixXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHUSx5QkFBeUIsTUFBNkI7QUFDNUQsU0FBSyxLQUFLLFNBQVMsQ0FBQyxHQUFJLEtBQUssS0FBSyxVQUFVLENBQUMsR0FBSSxJQUFJO0FBQ3JELFdBQU8sS0FBSyxjQUFjLElBQUk7QUFBQSxFQUNoQztBQUFBLEVBRUEsV0FBVyxRQUF5QjtBQUNsQyxRQUFJLEtBQUssT0FBTyxRQUFRLEdBQUc7QUFDekIsVUFBSSx5QkFBTyxrQkFBa0I7QUFDN0IsYUFBTztBQUFBLElBQ1Q7QUFDQSxVQUFNLEtBQUssS0FBSyxPQUFPLElBQUksTUFBTTtBQUNqQyxRQUFJLENBQUMsR0FBSSxRQUFPO0FBQ2hCLE9BQUcsS0FBSyxRQUFRO0FBQ2hCLFNBQUssT0FBTyxPQUFPLE1BQU07QUFDekIsU0FBSyxLQUFLLFVBQVUsS0FBSyxLQUFLLFVBQVUsQ0FBQyxHQUFHLE9BQU8sQ0FBQyxNQUFNLEVBQUUsT0FBTyxNQUFNO0FBQ3pFLFFBQUksS0FBSyxhQUFhLE9BQVEsTUFBSyxXQUFXLEtBQUssT0FBTyxLQUFLLEVBQUUsS0FBSyxFQUFFLFNBQVM7QUFDakYsU0FBSyxhQUFhO0FBQ2xCLFFBQUkseUJBQU8sT0FBTyxHQUFHLEtBQUssSUFBSSxHQUFHO0FBQ2pDLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxZQUFvQjtBQUMxQixRQUFJLEtBQUssUUFBUSxLQUFLLElBQUksRUFBRSxTQUFTLEVBQUUsQ0FBQztBQUN4QyxRQUFJLElBQUk7QUFDUixXQUFPLEtBQUssT0FBTyxJQUFJLEVBQUUsRUFBRyxNQUFLLFFBQVEsS0FBSyxJQUFJLEVBQUUsU0FBUyxFQUFFLENBQUMsSUFBSSxHQUFHO0FBQ3ZFLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxXQUFXLE1BQXNCO0FBQ3ZDLFVBQU0sUUFBUSxJQUFJLElBQUksQ0FBQyxHQUFHLEtBQUssT0FBTyxPQUFPLENBQUMsRUFBRSxJQUFJLENBQUMsTUFBTSxFQUFFLEtBQUssSUFBSSxDQUFDO0FBQ3ZFLFFBQUksQ0FBQyxNQUFNLElBQUksSUFBSSxFQUFHLFFBQU87QUFDN0IsUUFBSSxJQUFJO0FBQ1IsV0FBTyxNQUFNLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQyxFQUFFLEVBQUcsTUFBSztBQUN2QyxXQUFPLEdBQUcsSUFBSSxJQUFJLENBQUM7QUFBQSxFQUNyQjtBQUFBLEVBRVEsY0FBYyxNQUE2QjtBQUNqRCxVQUFNLFFBQVEsSUFBSSxhQUFhLEtBQUssS0FBSyxNQUFNLEtBQUssRUFBRTtBQUN0RCxVQUFNLFFBQVEsSUFBSSxNQUFNO0FBQUEsTUFDdEIsU0FBUyxNQUFNLEtBQUssV0FBVyxLQUFLLEVBQUU7QUFBQSxNQUN0QyxLQUFLLENBQUMsVUFBVSxLQUFLLFNBQVMsT0FBTyxLQUFLLEVBQUU7QUFBQSxNQUM1QyxPQUFPLENBQUMsVUFBVSxLQUFLLFFBQVEsS0FBSztBQUFBLE1BQ3BDLEtBQUssQ0FBQyxVQUFVLEtBQUssTUFBTSxLQUFLO0FBQUEsTUFDaEMsV0FBVyxDQUFDLFVBQVUsS0FBSyxVQUFVLEtBQUs7QUFBQSxNQUMxQyxhQUFhLENBQUMsVUFBVSxLQUFLLFlBQVksS0FBSztBQUFBLE1BQzlDLEtBQUssQ0FBQyxVQUFVLEtBQUssTUFBTSxLQUFLO0FBQUEsTUFDaEMsV0FBVyxNQUFNLEtBQUssY0FBYyxLQUFLLEVBQUU7QUFBQSxNQUMzQyxPQUFPLE1BQUc7QUFyYmhCO0FBcWJtQiwwQkFBSyxPQUFPLElBQUksS0FBSyxFQUFFLE1BQXZCLG1CQUEwQixLQUFLO0FBQUE7QUFBQSxNQUM1QyxLQUFLLE1BQU0sTUFBTSxRQUFRO0FBQUEsTUFDekIsVUFBVSxNQUFNLE1BQU0sYUFBYSxTQUFTO0FBQUEsTUFDNUMsUUFBUSxNQUFNLEtBQUssVUFBVSxLQUFLLEVBQUU7QUFBQSxNQUNwQyxVQUFVLE1BQU0sS0FBSyxZQUFZLEtBQUssRUFBRTtBQUFBLE1BQ3hDLGVBQWUsTUFBTyxLQUFLLGtCQUFrQixLQUFLLGlCQUFpQixTQUFTLGFBQWE7QUFBQSxNQUN6RixhQUFhLE1BQU0sS0FBSyxTQUFTLEtBQUssRUFBRTtBQUFBLE1BQ3hDLGVBQWUsTUFBTSxLQUFLO0FBQUEsTUFDMUIsU0FBUyxNQUFNLE1BQU0sUUFBUTtBQUFBLE1BQzdCLE9BQU8sQ0FBQyxTQUFTLEtBQUssU0FBUyxJQUFJO0FBQUEsTUFDbkMsVUFBVSxLQUFLO0FBQUEsTUFDZixPQUFPLENBQUMsU0FBUyxLQUFLLFVBQVUsS0FBSyxJQUFJLElBQWdCO0FBQUEsSUFDM0QsQ0FBQztBQUNELFVBQU0sT0FBTyxJQUFJLFlBQVksTUFBTSxPQUFPLEtBQUssRUFBRTtBQUNqRCxVQUFNLEtBQWtCLEVBQUUsTUFBTSxNQUFNLE9BQU8sTUFBTSxNQUFNO0FBQ3pELFNBQUssT0FBTyxJQUFJLEtBQUssSUFBSSxFQUFFO0FBQzNCLFNBQUs7QUFBQSxNQUNILEtBQUssV0FBVyxLQUFLLEVBQUU7QUFBQSxNQUN2QixDQUFDLFNBQVMsSUFBSSxTQUFTLE1BQU0sTUFBTSxLQUFLLFdBQVcsS0FBSyxFQUFFLEdBQUcsTUFBTSxLQUFLLFNBQVMsS0FBSyxFQUFFLENBQUM7QUFBQSxJQUMzRjtBQUNBLFdBQU87QUFBQSxFQUNUO0FBQUE7QUFBQSxFQUdBLFlBQWtCO0FBQ2hCLGVBQVcsTUFBTSxLQUFLLE9BQU8sT0FBTyxHQUFHO0FBQ3JDLFVBQUksQ0FBQyxHQUFHLEtBQUssVUFBVSxHQUFHO0FBQ3hCLFdBQUcsTUFBTSxVQUFVO0FBQ25CO0FBQUEsTUFDRjtBQUNBLFNBQUcsTUFBTSxPQUFPO0FBQ2hCLFNBQUcsS0FBSyxjQUFjO0FBQUEsSUFDeEI7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdRLGlCQUF1QjtBQUM3QixlQUFXLE1BQU0sS0FBSyxPQUFPLE9BQU8sR0FBRztBQUNyQyxVQUFJLENBQUMsR0FBRyxLQUFLLFVBQVUsR0FBRztBQUFFLFdBQUcsTUFBTSxVQUFVO0FBQUc7QUFBQSxNQUFVO0FBQzVELFNBQUcsTUFBTSxjQUFjO0FBQUEsSUFDekI7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdRLGtCQUF3QjtBQUM5QixlQUFXLE1BQU0sS0FBSyxPQUFPLE9BQU8sR0FBRztBQUNyQyxVQUFJLENBQUMsR0FBRyxLQUFLLFVBQVUsR0FBRztBQUFFLFdBQUcsTUFBTSxVQUFVO0FBQUc7QUFBQSxNQUFVO0FBQzVELFNBQUcsTUFBTSxlQUFlO0FBQUEsSUFDMUI7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdRLGNBQW9CO0FBQzFCLGVBQVcsTUFBTSxLQUFLLE9BQU8sT0FBTyxHQUFHO0FBQ3JDLFVBQUksQ0FBQyxHQUFHLEtBQUssVUFBVSxHQUFHO0FBQUUsV0FBRyxNQUFNLFVBQVU7QUFBRztBQUFBLE1BQVU7QUFDNUQsU0FBRyxNQUFNLFdBQVc7QUFBQSxJQUN0QjtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBSUEsTUFBTSxTQUFTLE9BQW9CLFFBQStCO0FBQ2hFLFNBQUssY0FBYyxNQUFNO0FBQ3pCLFNBQUssV0FBVyxNQUFNLEVBQUU7QUFDeEIsU0FBSyxnQkFBZ0I7QUFDckIsU0FBSyxZQUFZO0FBQ2pCLFFBQUksTUFBTSxLQUFLO0FBQ2IsWUFBTSxNQUFNLElBQUk7QUFDaEI7QUFBQSxJQUNGO0FBQ0EsVUFBTSxTQUFTLFNBQVMsS0FBSztBQUM3QixRQUFJLENBQUMsUUFBUTtBQUNYLFVBQUkseUJBQU8sSUFBSSxNQUFNLElBQUksV0FBVztBQUNwQztBQUFBLElBQ0Y7QUFDQSxRQUFJLE9BQU8sU0FBUyxXQUFXO0FBQzdCLFVBQUksQ0FBQyxPQUFPLFNBQVM7QUFDbkIsWUFBSSx5QkFBTyxJQUFJLE1BQU0sSUFBSSxPQUFPO0FBQ2hDO0FBQUEsTUFDRjtBQUNBLFVBQUk7QUFDRixjQUFNLFdBQVksS0FBSyxJQUVwQjtBQUNILGlCQUFTLG1CQUFtQixPQUFPLE9BQU87QUFBQSxNQUM1QyxTQUFTLEdBQUc7QUFDVixZQUFJLHlCQUFPLE1BQU0sTUFBTSxJQUFJLE9BQU8sUUFBUSx1QkFBYSxZQUFXLENBQUMsQ0FBQyxFQUFFO0FBQUEsTUFDeEU7QUFDQTtBQUFBLElBQ0Y7QUFDQSxRQUFJLE9BQU8sU0FBUyxRQUFRO0FBQzFCLFlBQU0sS0FBSyxhQUFhLE9BQU8sT0FBTyxFQUFFO0FBQ3hDO0FBQUEsSUFDRjtBQUNBLFFBQUksT0FBTyxTQUFTLFVBQVU7QUFDNUIsWUFBTSxLQUFLLFVBQVUsT0FBTyxNQUFNO0FBQ2xDO0FBQUEsSUFDRjtBQUNBLFVBQU0sS0FBSyxnQkFBZ0IsT0FBTyxNQUFNO0FBQUEsRUFDMUM7QUFBQSxFQUVBLE1BQWMsZ0JBQWdCLE9BQW9CLFFBQW9DO0FBQ3BGLFVBQU0sT0FBTyxPQUFPLFFBQVE7QUFDNUIsVUFBTSxPQUFPLEtBQUssSUFBSSxNQUFNLHNCQUFzQixJQUFJO0FBQ3RELFFBQUksRUFBRSxnQkFBZ0IsMEJBQVE7QUFDNUIsVUFBSSx5QkFBTyxTQUFTLFFBQVEsT0FBTyxFQUFFO0FBQ3JDO0FBQUEsSUFDRjtBQUNBLFFBQUksa0JBQWtCLElBQUksS0FBSyxVQUFVLFlBQVksQ0FBQyxHQUFHO0FBQ3ZELFlBQU0sU0FBUyxNQUFNLEtBQUssbUJBQW1CLElBQUk7QUFDakQsVUFBSSxXQUFXLFNBQVU7QUFDekIsVUFBSSxXQUFXLGFBQWE7QUFDMUIsWUFBSSx5QkFBTyxNQUFNLEtBQUssSUFBSSxvQkFBb0I7QUFDOUM7QUFBQSxNQUNGO0FBQ0EsVUFBSSxXQUFXLGVBQWU7QUFDNUIsWUFBSSx5QkFBTyxrQkFBa0IsS0FBSyxJQUFJLG9CQUFvQjtBQUMxRDtBQUFBLE1BQ0Y7QUFFQSxVQUFJLHlCQUFPLGdCQUFnQixLQUFLLElBQUksd0JBQXdCO0FBQzVEO0FBQUEsSUFDRjtBQUVBLFFBQUksT0FBTyxTQUFTLFNBQVM7QUFDM0IsWUFBTSxLQUFLLHNCQUFzQixJQUFJO0FBQ3JDO0FBQUEsSUFDRjtBQUNBLFFBQUk7QUFDRixZQUFNLE9BQU8sS0FBSyxJQUFJLFVBQVUsUUFBUSxLQUFLO0FBQzdDLFlBQU0sS0FBSyxTQUFTLElBQUk7QUFBQSxJQUMxQixTQUFTLEdBQUc7QUFDVixZQUFNLFdBQVksS0FBSyxJQUVwQjtBQUNILFVBQUksT0FBTyxhQUFhLFlBQVk7QUFDbEMsWUFBSTtBQUNGLGdCQUFNLFNBQVMsS0FBSyxLQUFLLEtBQUssSUFBSTtBQUNsQztBQUFBLFFBQ0YsU0FBUUMsSUFBQTtBQUFBLFFBRVI7QUFBQSxNQUNGO0FBQ0EsVUFBSSx5QkFBTyxNQUFNLE1BQU0sSUFBSSxPQUFPLFFBQVEsdUJBQWEsWUFBVyxDQUFDLENBQUMsRUFBRTtBQUFBLElBQ3hFO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHQSxNQUFjLHNCQUFzQixNQUE0QjtBQXprQmxFO0FBMGtCSSxVQUFNLFdBQVksS0FBSyxJQUVwQjtBQUNILFFBQUksT0FBTyxhQUFhLFlBQVk7QUFDbEMsVUFBSTtBQUNGLGNBQU0sU0FBUyxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUk7QUFDdkM7QUFBQSxNQUNGLFNBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUNBLFVBQU0sTUFBTyxPQUE0RDtBQUN6RSxVQUFNLFFBQVEsMkJBQU07QUFDcEIsU0FBSSxvQ0FBTyxVQUFQLG1CQUFjLFVBQVU7QUFDMUIsVUFBSTtBQUNGLGNBQU0sVUFBVSxLQUFLLElBQUksTUFBTTtBQUMvQixjQUFNLE9BQU8sUUFBUSxjQUFjLFFBQVEsWUFBWSxLQUFLLElBQUksSUFBSSxLQUFLO0FBQ3pFLGNBQU0sTUFBTSxNQUFNLE1BQU0sTUFBTSxTQUFTLElBQUk7QUFDM0MsWUFBSSxDQUFDLElBQUs7QUFBQSxNQUNaLFNBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUNBLFFBQUkseUJBQU8sTUFBTSxLQUFLLElBQUksaUJBQWlCO0FBQUEsRUFDN0M7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBTUEsTUFBYyxtQkFDWixNQUM0RDtBQTFtQmhFO0FBMm1CSSxVQUFNLFdBQVcsVUFBSyxJQUVuQixZQUZjLG1CQUVMO0FBQ1osVUFBTSxTQUFTLG1DQUFVO0FBQ3pCLFFBQUksQ0FBQyxPQUFRLFFBQU87QUFDcEIsUUFBSTtBQUNGLFVBQUksUUFBTyxrQkFBTyxTQUFQLG1CQUFhLFdBQWIsNEJBQXNCO0FBQ2pDLFVBQUksQ0FBQyxRQUFRLE9BQU8sT0FBTyxvQkFBb0IsWUFBWTtBQUN6RCxjQUFNLE9BQU8sZ0JBQWdCLENBQUMsSUFBSSxDQUFDO0FBQ25DLGdCQUFPLGtCQUFPLFNBQVAsbUJBQWEsV0FBYiw0QkFBc0I7QUFBQSxNQUMvQjtBQUNBLFVBQUksQ0FBQyxRQUFRLE9BQU8sT0FBTyxhQUFhLFdBQVksUUFBTztBQUMzRCxZQUFNLE9BQU8sU0FBUyxJQUFJO0FBQzFCLGFBQU87QUFBQSxJQUNULFNBQVMsR0FBRztBQUNWLGNBQVEsS0FBSyw2QkFBNkIsTUFBTSxDQUFDO0FBQ2pELGFBQU87QUFBQSxJQUNUO0FBQUEsRUFDRjtBQUFBLEVBRUEsTUFBYyxhQUFhLEtBQTRCO0FBL25CekQ7QUFnb0JJLFVBQU0sTUFBTSxJQUFJLEtBQUs7QUFDckIsUUFBSSxDQUFDLGtCQUFrQixHQUFHLEdBQUc7QUFDM0IsVUFBSSx5QkFBTyxvQ0FBb0M7QUFDL0M7QUFBQSxJQUNGO0FBQ0EsVUFBTSxNQUFPLE9BQTREO0FBQ3pFLFFBQUk7QUFDRixZQUFNLFdBQVcsMkJBQU07QUFDdkIsV0FBSSwwQ0FBVSxVQUFWLG1CQUFpQixjQUFjO0FBQ2pDLGNBQU0sU0FBUyxNQUFNLGFBQWEsR0FBRztBQUNyQztBQUFBLE1BQ0Y7QUFBQSxJQUNGLFNBQVE7QUFBQSxJQUVSO0FBQ0EsV0FBTyxLQUFLLEtBQUssUUFBUTtBQUFBLEVBQzNCO0FBQUEsRUFFQSxNQUFjLFVBQVUsT0FBb0IsUUFBb0M7QUFDOUUsVUFBTSxPQUFPLE9BQU8sUUFBUTtBQUM1QixRQUFJLENBQUMsS0FBSyxZQUFZLEVBQUUsU0FBUyxLQUFLLEdBQUc7QUFDdkMsVUFBSSx5QkFBTyxnQkFBZ0I7QUFDM0I7QUFBQSxJQUNGO0FBQ0EsVUFBTSxPQUFPLEtBQUssSUFBSSxNQUFNLHNCQUFzQixJQUFJO0FBQ3RELFFBQUksRUFBRSxnQkFBZ0IsMEJBQVE7QUFDNUIsVUFBSSx5QkFBTyxTQUFTLElBQUksRUFBRTtBQUMxQjtBQUFBLElBQ0Y7QUFDQSxRQUFJLEtBQUssS0FBSyxtQkFBbUIsU0FBUyxDQUFDLEtBQUssaUJBQWlCO0FBQy9ELFlBQU0sS0FBSyxNQUFNLEtBQUssY0FBYyxNQUFNLE1BQU0sSUFBSTtBQUNwRCxVQUFJLENBQUMsR0FBSTtBQUFBLElBQ1g7QUFDQSxVQUFNLE1BQU8sT0FBNEQ7QUFDekUsUUFBSSxPQUFPLFFBQVEsWUFBWTtBQUM3QixVQUFJLHlCQUFPLG9CQUFvQjtBQUMvQjtBQUFBLElBQ0Y7QUFDQSxRQUFJO0FBQ0YsWUFBTSxTQUFTLE1BQU0sS0FBSyxJQUFJLE1BQU0sS0FBSyxJQUFJO0FBQzdDLFlBQU0sU0FBUyxJQUFJO0FBQUEsUUFDakI7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQTtBQUFBLEVBQXlDLE1BQU07QUFBQTtBQUFBLE1BQ2pEO0FBQ0EsWUFBTSxPQUFPLEtBQUssTUFBTSxLQUFLLEtBQUssT0FBTyxHQUFHO0FBQzVDLFVBQUkseUJBQU8sU0FBUyxNQUFNLElBQUksRUFBRTtBQUFBLElBQ2xDLFNBQVMsR0FBRztBQUNWLGNBQVEsTUFBTSxvQkFBb0IsQ0FBQztBQUNuQyxVQUFJLHlCQUFPLFVBQVUsUUFBUSx1QkFBYSxZQUFXLENBQUMsQ0FBQyxFQUFFO0FBQUEsSUFDM0Q7QUFBQSxFQUNGO0FBQUEsRUFFUSxjQUFjLE1BQWMsTUFBZ0M7QUFDbEUsV0FBTyxJQUFJLFFBQVEsQ0FBQyxZQUFZO0FBQzlCLFVBQUksVUFBVTtBQUNkLFlBQU0sU0FBUyxDQUFDLE9BQWdCO0FBQzlCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YsZ0JBQVEsRUFBRTtBQUFBLE1BQ1o7QUFDQSxVQUFJLGFBQWEsS0FBSyxLQUFLO0FBQUEsUUFDekIsT0FBTztBQUFBLFFBQ1AsTUFBTSxJQUFJLElBQUksUUFBUSxJQUFJO0FBQUEsUUFFMUIsS0FBSztBQUFBLFFBQ0wsV0FBVyxNQUFNLE9BQU8sSUFBSTtBQUFBLFFBQzVCLFVBQVUsTUFBTSxPQUFPLEtBQUs7QUFBQSxNQUM5QixDQUFDLEVBQUUsS0FBSztBQUFBLElBQ1YsQ0FBQztBQUFBLEVBQ0g7QUFBQTtBQUFBLEVBSUEsaUJBQWlCLE1BUUw7QUFDVixVQUFNLE9BQU8sS0FBSyxLQUFLLEtBQUs7QUFDNUIsUUFBSSxDQUFDLE1BQU07QUFDVCxVQUFJLHlCQUFPLFNBQVM7QUFDcEIsYUFBTztBQUFBLElBQ1Q7QUFDQSxRQUFJO0FBQ0osUUFBSSxLQUFLLFNBQVMsV0FBVztBQUMzQixZQUFNLFdBQVcsS0FBSyxRQUFRLElBQUksS0FBSztBQUN2QyxVQUFJLENBQUMsU0FBUztBQUNaLFlBQUkseUJBQU8sYUFBYTtBQUN4QixlQUFPO0FBQUEsTUFDVDtBQUNBLGVBQVMsRUFBRSxNQUFNLFdBQVcsUUFBUTtBQUFBLElBQ3RDLFdBQVcsS0FBSyxTQUFTLFFBQVE7QUFDL0IsWUFBTSxPQUFPLEtBQUssT0FBTyxJQUFJLEtBQUs7QUFDbEMsVUFBSSxDQUFDLGtCQUFrQixHQUFHLEdBQUc7QUFDM0IsWUFBSSx5QkFBTyxtQ0FBbUM7QUFDOUMsZUFBTztBQUFBLE1BQ1Q7QUFDQSxlQUFTLEVBQUUsTUFBTSxRQUFRLElBQUk7QUFBQSxJQUMvQixPQUFPO0FBQ0wsWUFBTSxRQUFRLEtBQUssUUFBUSxJQUFJLEtBQUs7QUFDcEMsVUFBSSxDQUFDLE1BQU07QUFDVCxZQUFJLHlCQUFPLFVBQVU7QUFDckIsZUFBTztBQUFBLE1BQ1Q7QUFDQSxVQUFJLEtBQUssU0FBUyxZQUFZLENBQUMsS0FBSyxZQUFZLEVBQUUsU0FBUyxLQUFLLEdBQUc7QUFDakUsWUFBSSx5QkFBTyxnQkFBZ0I7QUFDM0IsZUFBTztBQUFBLE1BQ1Q7QUFDQSxlQUFTLEVBQUUsTUFBTSxLQUFLLE1BQU0sS0FBSztBQUFBLElBQ25DO0FBQ0EsVUFBTSxTQUFzQjtBQUFBLE1BQzFCLElBQUksUUFBUSxLQUFLLElBQUksRUFBRSxTQUFTLEVBQUUsQ0FBQyxJQUFJLEtBQUssT0FBTyxFQUFFLFNBQVMsRUFBRSxFQUFFLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFBQSxNQUM3RTtBQUFBLE1BQ0EsTUFBTSxLQUFLLFFBQVEsWUFBWSxLQUFLLElBQUk7QUFBQSxNQUN4QyxPQUFPLEtBQUssU0FBUyxhQUFhLEtBQUssSUFBSTtBQUFBLE1BQzNDLE1BQU0sS0FBSyxTQUFTLE9BQU8sU0FBUyxTQUFTLGFBQWEsT0FBTyxPQUFPLEVBQUUsSUFBSSxPQUFPLFNBQVM7QUFBQSxNQUM5RjtBQUFBLElBQ0Y7QUFDQSxTQUFLLEtBQUssU0FBUyxDQUFDLEdBQUksS0FBSyxLQUFLLFVBQVUsQ0FBQyxHQUFJLE1BQU07QUFDdkQsU0FBSyxvQkFBb0IsUUFBUyxLQUFLLEtBQUssT0FBTyxTQUFTLENBQUU7QUFDOUQsU0FBSyxhQUFhO0FBQ2xCLFNBQUssZUFBZTtBQUNwQixRQUFJLHlCQUFPLFNBQVMsSUFBSSxHQUFHO0FBQzNCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFQSxrQkFBa0IsU0FBdUI7QUFDdkMsU0FBSyxLQUFLLFVBQVUsS0FBSyxLQUFLLFVBQVUsQ0FBQyxHQUFHLE9BQU8sQ0FBQyxNQUFNLEVBQUUsT0FBTyxPQUFPO0FBQzFFLFNBQUssU0FBUyxXQUFXLE9BQU87QUFDaEMsZUFBVyxNQUFNLEtBQUssT0FBTyxPQUFPLEdBQUc7QUFDckMsV0FBSyxHQUFHLEtBQUssVUFBVSxDQUFDLEdBQUcsU0FBUyxPQUFPLEdBQUc7QUFDNUMsV0FBRyxLQUFLLFVBQVUsR0FBRyxLQUFLLFVBQVUsQ0FBQyxHQUFHLE9BQU8sQ0FBQyxPQUFPLE9BQU8sT0FBTztBQUFBLE1BQ3ZFO0FBQUEsSUFDRjtBQUNBLFNBQUssYUFBYTtBQUNsQixTQUFLLGVBQWU7QUFBQSxFQUN0QjtBQUFBLEVBRUEsY0FBYyxTQUEwQjtBQUN0QyxZQUFRLEtBQUssS0FBSyxVQUFVLENBQUMsR0FBRyxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sT0FBTztBQUFBLEVBQzlEO0FBQUEsRUFFQSxtQkFBa0M7QUFDaEMsV0FBTyxDQUFDLEdBQUksS0FBSyxLQUFLLFVBQVUsQ0FBQyxDQUFFO0FBQUEsRUFDckM7QUFBQSxFQUVRLG9CQUEwQjtBQXh4QnBDO0FBeXhCSSxRQUFJLFdBQVc7QUFDZixlQUFXLFNBQVMsS0FBSyxLQUFLLFVBQVUsQ0FBQyxHQUFHO0FBRzFDLFlBQU0sU0FBTyxXQUFNLFdBQU4sbUJBQWMsU0FBUTtBQUNuQyxZQUNFLFdBQU0sV0FBTixtQkFBYyxVQUFTLFVBQ3BCLFdBQVcsS0FBSyxJQUFJLE1BQ25CLENBQUMsTUFBTSxTQUFTLE1BQU0sTUFBTSxZQUFZLE1BQU0sYUFBYSxLQUFLLFlBQVksSUFDaEY7QUFDQSxjQUFNLFFBQVE7QUFDZCxZQUFJLENBQUMsTUFBTSxRQUFRLE1BQU0sU0FBUyxZQUFZLEtBQU0sT0FBTSxPQUFPO0FBQ2pFLG1CQUFXO0FBQUEsTUFDYjtBQUdBLFlBQUksV0FBTSxXQUFOLG1CQUFjLFVBQVMsVUFBVSxNQUFNLE9BQU8sS0FBSztBQUNyRCxjQUFNLE1BQU0sTUFBTSxPQUFPO0FBQ3pCLFlBQUksa0JBQWtCLE1BQU0sTUFBTSxHQUFHLEdBQUc7QUFDdEMsZ0JBQU0sV0FBVyxhQUFhLEdBQUc7QUFDakMsY0FBSSxZQUFZLGFBQWEsTUFBTSxNQUFNO0FBQ3ZDLGtCQUFNLE9BQU87QUFDYix1QkFBVztBQUFBLFVBQ2I7QUFBQSxRQUNGO0FBQ0EsWUFBSSxDQUFDLE1BQU0sUUFBUSxVQUFVLE1BQU0sSUFBSSxHQUFHO0FBQ3hDLGdCQUFNLFdBQVcsYUFBYSxHQUFHO0FBQ2pDLGNBQUksWUFBWSxhQUFhLE1BQU0sTUFBTTtBQUN2QyxrQkFBTSxPQUFPO0FBQ2IsdUJBQVc7QUFBQSxVQUNiO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQ0EsUUFBSSxLQUFLLDBCQUEwQixFQUFHLFlBQVc7QUFDakQsS0FBQyxLQUFLLEtBQUssVUFBVSxDQUFDLEdBQUcsUUFBUSxDQUFDLE9BQU8sVUFBVSxLQUFLLG9CQUFvQixPQUFPLEtBQUssQ0FBQztBQUN6RixRQUFJLFNBQVUsTUFBSyxhQUFhO0FBQUEsRUFDbEM7QUFBQTtBQUFBLEVBR1EsNEJBQXFDO0FBajBCL0M7QUFrMEJJLFVBQU0sT0FBTyxvQkFBSSxJQUEyRDtBQUM1RSxVQUFNLE9BQXNCLENBQUM7QUFDN0IsZUFBVyxTQUFTLEtBQUssS0FBSyxVQUFVLENBQUMsR0FBRztBQUMxQyxZQUFNLFFBQU0sV0FBTSxXQUFOLG1CQUFjLFVBQVMsVUFBVSxNQUFNLE9BQU8sT0FBTyxJQUFJLEtBQUssSUFBSTtBQUM5RSxVQUFJLENBQUMsS0FBSztBQUNSLGFBQUssS0FBSyxLQUFLO0FBQ2Y7QUFBQSxNQUNGO0FBQ0EsWUFBTSxNQUFNLEtBQUssYUFBYSxHQUFHO0FBQ2pDLFlBQU0sUUFBUSxLQUFLLElBQUksR0FBRztBQUMxQixVQUFJLENBQUMsT0FBTztBQUNWLGFBQUssSUFBSSxLQUFLLEVBQUUsTUFBTSxPQUFPLFNBQVMsQ0FBQyxFQUFFLENBQUM7QUFDMUMsYUFBSyxLQUFLLEtBQUs7QUFDZjtBQUFBLE1BQ0Y7QUFDQSxXQUFLLGVBQWUsTUFBTSxNQUFNLE9BQU8sR0FBRztBQUMxQyxZQUFNLFFBQVEsS0FBSyxLQUFLO0FBQUEsSUFDMUI7QUFFQSxVQUFNLFNBQVMsQ0FBQyxHQUFHLEtBQUssT0FBTyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0sRUFBRSxRQUFRLFNBQVMsQ0FBQztBQUNwRSxRQUFJLENBQUMsT0FBTyxPQUFRLFFBQU87QUFFM0IsU0FBSyxLQUFLLFNBQVM7QUFDbkIsVUFBTSxVQUFVLG9CQUFJLElBQVk7QUFDaEMsZUFBVyxLQUFLLE9BQVEsWUFBVyxLQUFLLEVBQUUsUUFBUyxTQUFRLElBQUksRUFBRSxFQUFFO0FBRW5FLGVBQVcsUUFBUSxLQUFLLEtBQUssVUFBVSxDQUFDLEdBQUc7QUFDekMsWUFBTSxTQUFTLElBQUksSUFBSSxLQUFLLFVBQVUsQ0FBQyxDQUFDO0FBQ3hDLGlCQUFXLEtBQUssUUFBUTtBQUN0QixjQUFNLE1BQU0sQ0FBQyxFQUFFLEtBQUssSUFBSSxHQUFHLEVBQUUsUUFBUSxJQUFJLENBQUMsTUFBTSxFQUFFLEVBQUUsQ0FBQztBQUNyRCxjQUFNLGFBQWEsSUFBSSxLQUFLLENBQUMsT0FBTyxDQUFDLE9BQU8sSUFBSSxFQUFFLENBQUM7QUFDbkQsWUFBSSxRQUFRLENBQUMsT0FBTyxPQUFPLE9BQU8sRUFBRSxDQUFDO0FBRXJDLFlBQUksQ0FBQyxXQUFZLFFBQU8sSUFBSSxFQUFFLEtBQUssRUFBRTtBQUFBLE1BQ3ZDO0FBQ0EsV0FBSyxTQUFTLENBQUMsR0FBRyxNQUFNO0FBQUEsSUFDMUI7QUFFQSxTQUFJLFVBQUssS0FBSyxlQUFWLG1CQUFzQixRQUFRO0FBQ2hDLFdBQUssS0FBSyxhQUFhLEtBQUssS0FBSyxXQUFXLE9BQU8sQ0FBQyxPQUFPLENBQUMsUUFBUSxJQUFJLEVBQUUsQ0FBQztBQUFBLElBQzdFO0FBRUEsU0FBSSxVQUFLLEtBQUssV0FBVixtQkFBa0IsUUFBUTtBQUM1QixZQUFNLFNBQVMsb0JBQUksSUFBb0I7QUFDdkMsaUJBQVcsS0FBSyxRQUFRO0FBQ3RCLG1CQUFXLEtBQUssRUFBRSxTQUFTO0FBQ3pCLGdCQUFNLE1BQU0sS0FBSyxLQUFLLE9BQU8sS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLEVBQUUsRUFBRTtBQUN0RCxjQUFJLElBQUssUUFBTyxJQUFJLEVBQUUsS0FBSyxJQUFJLEtBQUssSUFBSSxPQUFPLElBQUksRUFBRSxLQUFLLEVBQUUsS0FBSyxHQUFHLElBQUksRUFBRSxDQUFDO0FBQUEsUUFDN0U7QUFBQSxNQUNGO0FBQ0EsV0FBSyxLQUFLLFNBQVMsS0FBSyxLQUFLLE9BQU8sT0FBTyxDQUFDLE1BQU0sQ0FBQyxRQUFRLElBQUksRUFBRSxFQUFFLENBQUM7QUFDcEUsaUJBQVcsQ0FBQyxJQUFJLEVBQUUsS0FBSyxRQUFRO0FBQzdCLGNBQU0sV0FBVyxLQUFLLEtBQUssT0FBTyxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sRUFBRTtBQUN6RCxZQUFJLFNBQVUsVUFBUyxLQUFLLEtBQUssSUFBSSxTQUFTLElBQUksRUFBRTtBQUFBLFlBQy9DLE1BQUssS0FBSyxPQUFPLEtBQUssRUFBRSxJQUFJLEdBQUcsQ0FBQztBQUFBLE1BQ3ZDO0FBQ0EsV0FBSyxLQUFLLFNBQVMsS0FBSyxLQUFLLE9BQU8sS0FBSyxDQUFDLEdBQUcsTUFBTSxFQUFFLEtBQUssRUFBRSxFQUFFLEVBQUUsTUFBTSxHQUFHLEVBQUU7QUFBQSxJQUM3RTtBQUNBLFdBQU87QUFBQSxFQUNUO0FBQUE7QUFBQSxFQUdRLGFBQWEsS0FBcUI7QUFDeEMsVUFBTSxPQUFPLFdBQVcsR0FBRztBQUMzQixTQUFJLDZCQUFNLFlBQVcsWUFBWTtBQUMvQixhQUFPLGNBQWMsS0FBSyxPQUFPLFlBQVksQ0FBQyxVQUFVLEtBQUssS0FBSyxTQUFTLEtBQUssSUFBSTtBQUFBLElBQ3RGO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFBQTtBQUFBLEVBR1EsZUFBZSxNQUFtQixNQUFtQixLQUFtQjtBQUM5RSxVQUFNLGNBQWMsYUFBYSxHQUFHO0FBQ3BDLFVBQU0sY0FBYyxhQUFhLEdBQUc7QUFDcEMsVUFBTSxZQUFZLEtBQUssUUFBUSxJQUFJLEtBQUs7QUFDeEMsVUFBTSxZQUFZLEtBQUssUUFBUSxJQUFJLEtBQUs7QUFDeEMsUUFBSSxZQUFZLGFBQWEsZ0JBQWdCLENBQUMsWUFBWSxhQUFhLGNBQWM7QUFDbkYsV0FBSyxPQUFPLEtBQUs7QUFBQSxJQUNuQjtBQUNBLFVBQU0sWUFBWSxLQUFLLFFBQVEsSUFBSSxLQUFLO0FBQ3hDLFVBQU0sWUFBWSxLQUFLLFFBQVEsSUFBSSxLQUFLO0FBQ3hDLFFBQ0UsWUFDRyxhQUFhLGdCQUNaLENBQUMsWUFBWSxhQUFhLGVBQWUsVUFBVSxRQUFRLElBQy9EO0FBQ0EsV0FBSyxPQUFPLEtBQUs7QUFBQSxJQUNuQjtBQUNBLFFBQUksQ0FBQyxLQUFLLFFBQVEsS0FBSyxLQUFNLE1BQUssT0FBTyxLQUFLO0FBQzlDLFFBQUksQ0FBQyxLQUFLLFNBQVMsS0FBSyxNQUFPLE1BQUssUUFBUSxLQUFLO0FBQUEsRUFDbkQ7QUFBQSxFQUVRLG9CQUFvQixPQUFvQixPQUFxQjtBQUNuRSxTQUFLLFNBQVMsU0FBUztBQUFBLE1BQ3JCLElBQUksTUFBTTtBQUFBLE1BQ1YsTUFBTSxNQUFNO0FBQUEsTUFDWixNQUFNLE1BQU0sUUFBUSxZQUFZLE1BQU0sT0FBTyxJQUFJO0FBQUEsTUFDakQsT0FBTyxNQUFNLFNBQVMsYUFBYSxNQUFNLE9BQU8sSUFBSTtBQUFBLE1BQ3BELE1BQU0sTUFBTTtBQUFBLE1BQ1osUUFBUSxNQUFNO0FBQUEsTUFDZCxPQUFPO0FBQUEsTUFDUCxPQUFPLGVBQWU7QUFBQSxJQUN4QixDQUFDO0FBQUEsRUFDSDtBQUFBO0FBQUEsRUFHQSxpQkFBaUIsVUFBNkI7QUFDNUMsUUFBSSxpQkFBaUIsS0FBSyxLQUFLLENBQUMsU0FBUztBQTc2QjdDO0FBODZCTSxpQkFBSyxjQUFjLE1BQW5CLG1CQUFzQixNQUFNLGVBQWUsS0FBSztBQUFBLElBQ2xELENBQUMsRUFBRSxLQUFLO0FBQUEsRUFDVjtBQUFBLEVBRUEsZ0JBQWdCLFFBQXNCO0FBQ3BDLFFBQUksQ0FBQyxLQUFLLE9BQU8sSUFBSSxNQUFNLEVBQUc7QUFDOUIsUUFBSSxpQkFBaUIsS0FBSyxLQUFLLE1BQU0sTUFBTSxFQUFFLEtBQUs7QUFBQSxFQUNwRDtBQUFBO0FBQUE7QUFBQSxFQUtRLHFCQUEyQjtBQUNqQyxlQUFXLFFBQVEsQ0FBQyxTQUFTO0FBMzdCakM7QUE0N0JNLFdBQUssU0FBUyxTQUFTO0FBQUEsUUFDckIsSUFBSSxLQUFLO0FBQUEsUUFDVCxNQUFNLEtBQUs7QUFBQSxRQUNYLE1BQU0sS0FBSztBQUFBLFFBQ1gsT0FBTyxnQkFBZ0IsS0FBSyxFQUFFO0FBQUEsUUFDOUIsTUFBTSxLQUFLO0FBQUEsUUFDWCxPQUFPO0FBQUEsUUFDUCxRQUFPLHFCQUFnQixLQUFLLEVBQUUsTUFBdkIsWUFBNEI7QUFBQSxRQUNuQyxLQUFLLE1BQU0sS0FBSyxLQUFLLGNBQWMsSUFBSTtBQUFBLE1BQ3pDLENBQUM7QUFBQSxJQUNILENBQUM7QUFBQSxFQUNIO0FBQUE7QUFBQSxFQUdRLFFBQVEsT0FBNEI7QUFDMUMsVUFBTSxPQUFPLFlBQVksTUFBTSxFQUFFO0FBQ2pDLFFBQUksTUFBTTtBQUNSLFlBQU0sUUFBUSxLQUFLLGdCQUFnQixJQUFJLE1BQU0sRUFBRTtBQUMvQyxVQUFJLENBQUMsTUFBTyxRQUFPLEtBQUs7QUFDeEIsVUFBSSxDQUFDLG1CQUFtQixLQUFLLEVBQUcsUUFBTztBQUN2QyxVQUFJLENBQUMsTUFBTSxRQUFTLFFBQU87QUFDM0IsYUFBTyxLQUFLO0FBQUEsSUFDZDtBQUNBLFVBQU0sUUFBUSxNQUFNLFFBQVEsSUFBSSxLQUFLO0FBQ3JDLFFBQUksS0FBTSxRQUFPO0FBQ2pCLFdBQU8sY0FBYyxLQUFLO0FBQUEsRUFDNUI7QUFBQTtBQUFBLEVBR1EsVUFBVSxPQUErQjtBQUMvQyxRQUFJLENBQUMsWUFBWSxNQUFNLEVBQUUsRUFBRyxRQUFPO0FBQ25DLFVBQU0sUUFBUSxLQUFLLGdCQUFnQixJQUFJLE1BQU0sRUFBRTtBQUMvQyxRQUFJLENBQUMsTUFBTyxRQUFPO0FBQ25CLFFBQUksQ0FBQyxtQkFBbUIsS0FBSyxFQUFHLFFBQU87QUFDdkMsUUFBSSxDQUFDLE1BQU0sUUFBUyxRQUFPO0FBQzNCLFdBQU87QUFBQSxFQUNUO0FBQUE7QUFBQSxFQUdRLFlBQVksT0FBd0M7QUFDMUQsVUFBTSxPQUFPLEtBQUssVUFBVSxLQUFLO0FBQ2pDLFFBQUksU0FBUyxPQUFRLFFBQU87QUFDNUIsUUFBSSxTQUFTLE1BQU8sUUFBTztBQUMzQixXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHUSxNQUFNLE9BQTZCO0FBQ3pDLFFBQUksQ0FBQyxZQUFZLE1BQU0sRUFBRSxFQUFHLFFBQU87QUFDbkMsVUFBTSxRQUFRLEtBQUssZ0JBQWdCLElBQUksTUFBTSxFQUFFO0FBQy9DLFdBQU8sQ0FBQyxDQUFDLFNBQVMsQ0FBQyxtQkFBbUIsS0FBSztBQUFBLEVBQzdDO0FBQUE7QUFBQSxFQUdRLE1BQU0sT0FBNkI7QUFDekMsUUFBSSxNQUFNLE9BQU8sZ0JBQWlCLFFBQU87QUFDekMsUUFBSSxNQUFNLE9BQU8sZUFBZSxNQUFNLE9BQU8sWUFBYSxRQUFPLENBQUMsS0FBSyxNQUFNLEtBQUs7QUFDbEYsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUVRLFdBQVcsSUFBa0I7QUFDbkMsUUFBSSxDQUFDLEtBQUssZUFBZ0I7QUFDMUIsVUFBTSxRQUFRLEtBQUssS0FBSyxVQUFVLENBQUMsR0FBRyxPQUFPLENBQUMsTUFBTSxFQUFFLE9BQU8sRUFBRTtBQUMvRCxTQUFLLFFBQVEsRUFBRSxJQUFJLElBQUksS0FBSyxJQUFJLEVBQUUsQ0FBQztBQUNuQyxTQUFLLEtBQUssU0FBUyxLQUFLLE1BQU0sR0FBRyxFQUFFO0FBQ25DLFNBQUssYUFBYTtBQUVsQixRQUFJLEtBQUsscUJBQXNCLFFBQU8sYUFBYSxLQUFLLG9CQUFvQjtBQUM1RSxTQUFLLHVCQUF1QixPQUFPLFdBQVcsTUFBTTtBQUNsRCxXQUFLLHVCQUF1QjtBQUM1QixXQUFLLEtBQUssZ0JBQWdCLElBQUk7QUFBQSxJQUNoQyxHQUFHLElBQUk7QUFBQSxFQUNUO0FBQUE7QUFBQSxFQUdRLFVBQVUsUUFBK0I7QUFDL0MsVUFBTSxVQUFVLElBQUksSUFBSSxLQUFLLFdBQVcsTUFBTSxFQUFFLElBQUksQ0FBQyxNQUFNLENBQUMsRUFBRSxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQ3JFLFVBQU0sTUFBcUIsQ0FBQztBQUM1QixlQUFXLEtBQUssQ0FBQyxHQUFJLEtBQUssS0FBSyxVQUFVLENBQUMsQ0FBRSxFQUFFLEtBQUssQ0FBQyxHQUFHLE1BQU0sRUFBRSxLQUFLLEVBQUUsRUFBRSxHQUFHO0FBQ3pFLFlBQU0sUUFBUSxRQUFRLElBQUksRUFBRSxFQUFFO0FBQzlCLFVBQUksQ0FBQyxNQUFPO0FBQ1osVUFBSSxLQUFLLEVBQUUsT0FBTyxNQUFNLEtBQUssYUFBYSxFQUFFLEVBQUUsRUFBRSxDQUFDO0FBQ2pELFVBQUksSUFBSSxVQUFVLEVBQUc7QUFBQSxJQUN2QjtBQUNBLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxhQUFhLElBQW9CO0FBQ3ZDLFVBQU0sTUFBTSxLQUFLLElBQUk7QUFDckIsVUFBTSxNQUFNLEtBQUssTUFBTSxLQUFLLElBQUksR0FBRyxNQUFNLEVBQUUsSUFBSSxHQUFLO0FBQ3BELFFBQUksTUFBTSxFQUFHLFFBQU87QUFDcEIsUUFBSSxNQUFNLEdBQUksUUFBTyxHQUFHLEdBQUc7QUFDM0IsVUFBTSxRQUFRLG9CQUFJLEtBQUs7QUFDdkIsVUFBTSxhQUFhLElBQUksS0FBSyxNQUFNLFlBQVksR0FBRyxNQUFNLFNBQVMsR0FBRyxNQUFNLFFBQVEsQ0FBQyxFQUFFLFFBQVE7QUFDNUYsUUFBSSxNQUFNLFdBQVksUUFBTyxHQUFHLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxNQUFNLEVBQUUsQ0FBQyxDQUFDO0FBQ2pFLFFBQUksTUFBTSxhQUFhLE1BQVUsUUFBTztBQUN4QyxVQUFNLE9BQU8sS0FBSyxPQUFPLGFBQWEsTUFBTSxLQUFRO0FBQ3BELFFBQUksT0FBTyxFQUFHLFFBQU8sSUFBSSxVQUFVLElBQUksS0FBSyxFQUFFLEVBQUUsT0FBTyxDQUFDLENBQUM7QUFDekQsUUFBSSxPQUFPLEdBQUksUUFBTztBQUN0QixXQUFPLEdBQUcsS0FBSyxNQUFNLE9BQU8sQ0FBQyxDQUFDO0FBQUEsRUFDaEM7QUFBQTtBQUFBLEVBR1EsWUFBWSxRQUFxQztBQUN2RCxRQUFJLENBQUMsS0FBSyxlQUFnQixRQUFPLENBQUM7QUFDbEMsUUFBSSxLQUFLLGlCQUFpQixPQUFRLFFBQU8sS0FBSztBQUM5QyxVQUFNLFVBQVUsSUFBSSxJQUFJLEtBQUssV0FBVyxNQUFNLEVBQUUsSUFBSSxDQUFDLE1BQU0sQ0FBQyxFQUFFLElBQUksQ0FBQyxDQUFDLENBQUM7QUFDckUsVUFBTSxTQUFTLEtBQUssSUFBSSxJQUFJLEtBQUssZUFBZTtBQUNoRCxVQUFNLE1BQTJCLENBQUM7QUFDbEMsZUFBVyxLQUFLLENBQUMsR0FBSSxLQUFLLEtBQUssVUFBVSxDQUFDLENBQUUsRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLEVBQUUsR0FBRztBQUN6RSxVQUFJLEVBQUUsS0FBSyxPQUFRO0FBQ25CLFlBQU0sUUFBUSxRQUFRLElBQUksRUFBRSxFQUFFO0FBQzlCLFVBQUksQ0FBQyxNQUFPO0FBQ1osWUFBTSxTQUFTLFNBQVMsS0FBSztBQUM3QixZQUFNLFFBQU8saUNBQVEsVUFBUyxjQUFhLGlDQUFRLFVBQVMsV0FBVyxPQUFPO0FBQzlFLFVBQUksS0FBSztBQUFBLFFBQ1AsS0FBSyxLQUFLLFlBQVksRUFBRSxFQUFFO0FBQUEsUUFDMUIsTUFBTSxLQUFLLGFBQWEsRUFBRSxFQUFFO0FBQUEsUUFDNUIsTUFBTSxNQUFNO0FBQUEsUUFDWixPQUFPO0FBQUEsUUFDUCxLQUFLLGNBQWMsS0FBSyxLQUFLLE1BQU0sUUFBUTtBQUFBLFFBQzNDLE9BQU8sTUFBTSxVQUFVLFNBQVMsYUFBYSxPQUFPLElBQUksSUFBSTtBQUFBLFFBQzVELElBQUksRUFBRTtBQUFBLE1BQ1IsQ0FBQztBQUNELFVBQUksSUFBSSxVQUFVLEdBQUk7QUFBQSxJQUN4QjtBQUNBLFdBQU87QUFBQSxFQUNUO0FBQUE7QUFBQSxFQUdBLGtCQUF1QztBQUNyQyxXQUFPLEtBQUssWUFBWSxLQUFLLFFBQVE7QUFBQSxFQUN2QztBQUFBLEVBRVEsYUFBYSxJQUFvQjtBQUN2QyxVQUFNLElBQUksSUFBSSxLQUFLLEVBQUU7QUFDckIsVUFBTSxNQUFNLG9CQUFJLEtBQUs7QUFDckIsVUFBTSxRQUFRLElBQUksS0FBSyxJQUFJLFlBQVksR0FBRyxJQUFJLFNBQVMsR0FBRyxJQUFJLFFBQVEsQ0FBQyxFQUFFLFFBQVE7QUFDakYsUUFBSSxNQUFNLE1BQU8sUUFBTyxHQUFHLE9BQU8sRUFBRSxTQUFTLENBQUMsRUFBRSxTQUFTLEdBQUcsR0FBRyxDQUFDLElBQUksT0FBTyxFQUFFLFdBQVcsQ0FBQyxFQUFFLFNBQVMsR0FBRyxHQUFHLENBQUM7QUFDM0csUUFBSSxNQUFNLFFBQVEsTUFBVSxRQUFPO0FBQ25DLFdBQU8sR0FBRyxFQUFFLFNBQVMsSUFBSSxDQUFDLElBQUksRUFBRSxRQUFRLENBQUM7QUFBQSxFQUMzQztBQUFBLEVBRVEsWUFBWSxJQUFvQjtBQUN0QyxVQUFNLElBQUksSUFBSSxLQUFLLEVBQUU7QUFDckIsVUFBTSxNQUFNLG9CQUFJLEtBQUs7QUFDckIsVUFBTSxRQUFRLElBQUksS0FBSyxJQUFJLFlBQVksR0FBRyxJQUFJLFNBQVMsR0FBRyxJQUFJLFFBQVEsQ0FBQyxFQUFFLFFBQVE7QUFDakYsUUFBSSxNQUFNLE1BQU8sUUFBTztBQUN4QixRQUFJLE1BQU0sUUFBUSxNQUFVLFFBQU87QUFDbkMsV0FBTyxHQUFHLEVBQUUsU0FBUyxJQUFJLENBQUMsSUFBSSxFQUFFLFFBQVEsQ0FBQztBQUFBLEVBQzNDO0FBQUE7QUFBQSxFQUdBLE1BQU0sZ0JBQWdCLFFBQVEsT0FBc0I7QUFDbEQsUUFBSSxLQUFLLGdCQUFpQjtBQUMxQixRQUFJLENBQUMsU0FBUyxLQUFLLElBQUksSUFBSSxLQUFLLGlCQUFpQixJQUFNO0FBQ3ZELFNBQUssa0JBQWtCO0FBQ3ZCLFNBQUssaUJBQWlCLEtBQUssSUFBSTtBQUMvQixRQUFJO0FBQ0YsWUFBTSxPQUFPLE1BQU0scUJBQXFCLEtBQUssS0FBSyxLQUFLLGNBQWMsSUFBSSxLQUFLLEtBQUsscUJBQXFCLENBQUM7QUFDekcsWUFBTSxNQUFNLENBQUMsU0FBc0MsS0FBSyxJQUFJLENBQUMsTUFBTSxHQUFHLEVBQUUsSUFBSSxJQUFJLEVBQUUsSUFBSSxJQUFJLEVBQUUsS0FBSyxFQUFFLEVBQUUsS0FBSyxJQUFJO0FBQzlHLFlBQU0sVUFBVSxJQUFJLElBQUksTUFBTSxJQUFJLEtBQUssZ0JBQWdCO0FBQ3ZELFdBQUssbUJBQW1CO0FBQ3hCLFlBQU0sV0FBVyxLQUFLO0FBQ3RCLFdBQUssZ0JBQWdCO0FBQ3JCLFVBQUksU0FBUztBQUNYLGFBQUssZ0JBQWdCO0FBQ3JCLGFBQUssWUFBWTtBQUFBLE1BQ25CLFdBQVcsVUFBVTtBQUNuQixhQUFLLFlBQVk7QUFBQSxNQUNuQjtBQUFBLElBQ0YsU0FBUTtBQUVOLFdBQUssZ0JBQWdCO0FBQ3JCLFdBQUssWUFBWTtBQUFBLElBQ25CLFVBQUU7QUFDQSxXQUFLLGtCQUFrQjtBQUFBLElBQ3pCO0FBQUEsRUFDRjtBQUFBLEVBRUEsV0FBVyxRQUFzQjtBQWhuQ25DO0FBaW5DSSxlQUFLLE9BQU8sSUFBSSxNQUFNLE1BQXRCLG1CQUF5QixNQUFNO0FBQUEsRUFDakM7QUFBQTtBQUFBLEVBR0EsU0FBUyxRQUF5QjtBQUNoQyxRQUFJLENBQUMsS0FBSyxlQUFnQixRQUFPO0FBQ2pDLFFBQUksS0FBSyxpQkFBaUIsUUFBUTtBQUNoQyxhQUFPLElBQUksSUFBSSxLQUFLLGlCQUFpQixPQUFPLENBQUMsTUFBTSxFQUFFLFFBQVEsSUFBSSxFQUFFLElBQUksQ0FBQyxNQUFNLEVBQUUsSUFBSSxDQUFDLEVBQUU7QUFBQSxJQUN6RjtBQUNBLFdBQU8sS0FBSyxXQUFXLFVBQVUsS0FBSyxRQUFRLEVBQUUsT0FBTyxDQUFDLE1BQU0sS0FBSyxNQUFNLENBQUMsQ0FBQyxFQUFFO0FBQUEsRUFDL0U7QUFBQSxFQUVRLFNBQVMsTUFBdUI7QUE3bkMxQztBQThuQ0ksUUFBSSxTQUFTLFlBQVk7QUFDdkIsaUJBQUssY0FBYyxNQUFuQixtQkFBc0IsTUFBTSxhQUFhO0FBQ3pDO0FBQUEsSUFDRjtBQUNBLFFBQUksU0FBUyxVQUFVO0FBQ3JCLFlBQU0sS0FBSyxLQUFLLFlBQVksb0JBQW9CO0FBQ2hELFVBQUksQ0FBQyxHQUFJLEtBQUkseUJBQU8sVUFBVTtBQUM5QjtBQUFBLElBQ0Y7QUFDQSxTQUFLLEtBQUssZ0JBQWdCO0FBQUEsRUFDNUI7QUFBQSxFQUVRLFlBQVksSUFBcUI7QUExb0MzQztBQTJvQ0ksUUFBSTtBQUNGLFlBQU0sV0FBWSxLQUFLLElBRXBCO0FBQ0gsZUFBTywwQ0FBVSx1QkFBVixrQ0FBK0IsU0FBUTtBQUFBLElBQ2hELFNBQVE7QUFDTixhQUFPO0FBQUEsSUFDVDtBQUFBLEVBQ0Y7QUFBQSxFQUVBLE1BQWMsa0JBQWlDO0FBcnBDakQ7QUFzcENJLFVBQU0sV0FBUyxnQkFBSyxJQUFJLFVBQVUsY0FBYyxNQUFqQyxtQkFBb0MsV0FBcEMsbUJBQTRDLFNBQVE7QUFDbkUsVUFBTSxPQUFPLFNBQVMsR0FBRyxNQUFNLFNBQVM7QUFDeEMsUUFBSSxPQUFPLEdBQUcsSUFBSTtBQUNsQixRQUFJLElBQUk7QUFDUixXQUFPLEtBQUssSUFBSSxNQUFNLHNCQUFzQixJQUFJLEVBQUcsUUFBTyxHQUFHLElBQUksSUFBSSxFQUFFLENBQUM7QUFDeEUsUUFBSTtBQUNGLFlBQU0sT0FBTyxNQUFNLEtBQUssSUFBSSxNQUFNLE9BQU8sTUFBTSxFQUFFO0FBQ2pELFlBQU0sS0FBSyxJQUFJLFVBQVUsUUFBUSxLQUFLLEVBQUUsU0FBUyxJQUFJO0FBQUEsSUFDdkQsU0FBUyxHQUFHO0FBQ1YsVUFBSSx5QkFBTyxVQUFVLFFBQVEsdUJBQWEsWUFBVyxDQUFDLENBQUMsRUFBRTtBQUFBLElBQzNEO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHQSxNQUFjLG9CQUFtQztBQUMvQyxVQUFNLFFBQVEsSUFBSSxXQUFXLElBQUksT0FBTyxTQUFTO0FBQy9DLFVBQUk7QUFDRixhQUFLLGdCQUFnQixJQUFJLEtBQUssSUFBSSxNQUFNLG1CQUFtQixLQUFLLEtBQUssSUFBSSxDQUFDO0FBQUEsTUFDNUUsU0FBUTtBQUFBLE1BRVI7QUFBQSxJQUNGLENBQUMsQ0FBQztBQUNGLFNBQUssZUFBZTtBQUNwQixTQUFLLFlBQVk7QUFBQSxFQUNuQjtBQUFBO0FBQUEsRUFHQSx5QkFBK0I7QUFDN0IsVUFBTSxNQUFNLEtBQUssSUFBSTtBQUNyQixRQUFJLE1BQU0sS0FBSyxxQkFBcUIsSUFBTTtBQUMxQyxTQUFLLHFCQUFxQjtBQUUxQixVQUFNLFFBQVEsS0FBSyxTQUFTLFNBQVMsS0FBSyxLQUFLLElBQUksSUFBSSxXQUFXLElBQUksQ0FBQyxTQUFTLEtBQUssT0FBTyxDQUFDLENBQUM7QUFDOUYsUUFBSSxRQUFRLEVBQUcsTUFBSyxlQUFlO0FBQ25DLFNBQUssS0FBSyxrQkFBa0I7QUFBQSxFQUM5QjtBQUFBO0FBQUEsRUFHQSxNQUFjLGNBQWMsTUFBb0M7QUE1ckNsRTtBQTZyQ0ksUUFBSTtBQUNKLFFBQUk7QUFDRixjQUFRLE1BQU0sbUJBQW1CLEtBQUssS0FBSyxJQUFJO0FBQy9DLFdBQUssZ0JBQWdCLElBQUksS0FBSyxJQUFJLEtBQUs7QUFBQSxJQUN6QyxTQUFRO0FBQ04sY0FBUSxFQUFFLElBQUksS0FBSyxJQUFJLEtBQUssSUFBSSxXQUFXLE9BQU8sU0FBUyxJQUFJLFNBQVMsT0FBTyxRQUFRLE1BQU07QUFBQSxJQUMvRjtBQUNBLFFBQUksQ0FBQyxtQkFBbUIsS0FBSyxHQUFHO0FBQzlCLFdBQUssY0FBYztBQUNuQixVQUFJLHNCQUFzQjtBQUFBLFFBQ3hCLEtBQUssS0FBSztBQUFBLFFBQ1Y7QUFBQSxRQUNBLFFBQVEsTUFBTTtBQUFBLFFBQ2QsYUFBYSxNQUFNLEtBQUssZ0JBQWdCLElBQUk7QUFBQSxNQUM5QyxDQUFDLEVBQUUsS0FBSztBQUNSO0FBQUEsSUFDRjtBQUVBLFVBQU0sU0FBUyxDQUFDLEdBQUUsZ0JBQUssSUFDcEIsWUFEZSxtQkFDTixZQURNLG1CQUNJLEtBQUs7QUFDM0IsUUFBSSxDQUFDLE1BQU0sV0FBVyxDQUFDLFFBQVE7QUFDN0IsWUFBTSxLQUFLLE1BQU0sZ0JBQWdCLEtBQUssS0FBSyxJQUFJO0FBQy9DLFVBQUksQ0FBQyxJQUFJO0FBQ1AsWUFBSSx5QkFBTyxHQUFHLEtBQUssSUFBSSwrQkFBK0I7QUFDdEQ7QUFBQSxNQUNGO0FBQ0EsV0FBSyxLQUFLLGtCQUFrQjtBQUFBLElBQzlCO0FBQ0EsVUFBTSxLQUFLLGdCQUFnQixJQUFJO0FBQUEsRUFDakM7QUFBQTtBQUFBLEVBR0EsTUFBYyxnQkFBZ0IsTUFBb0M7QUFDaEUsU0FBSyxjQUFjO0FBQ25CLFVBQU0sUUFBUSxNQUFNLGVBQWUsS0FBSyxLQUFLLEtBQUssU0FBUyxlQUFlO0FBQzFFLFFBQUksQ0FBQyxPQUFPO0FBQ1YsVUFBSSx5QkFBTyxHQUFHLEtBQUssSUFBSSxtQ0FBbUM7QUFDMUQ7QUFBQSxJQUNGO0FBQ0EsUUFBSTtBQUNGLFlBQU0sV0FBWSxLQUFLLElBQWlGO0FBQ3hHLGVBQVMsbUJBQW1CLEtBQUssT0FBTztBQUFBLElBQzFDLFNBQVMsR0FBRztBQUNWLFVBQUkseUJBQU8sTUFBTSxLQUFLLElBQUksT0FBTyxRQUFRLHVCQUFhLFlBQVcsQ0FBQyxDQUFDLEVBQUU7QUFBQSxJQUN2RTtBQUFBLEVBQ0Y7QUFBQSxFQUVRLGdCQUFzQjtBQTV1Q2hDO0FBNnVDSSxlQUFLLGNBQWMsTUFBbkIsbUJBQXNCLEtBQUs7QUFBQSxFQUM3QjtBQUFBO0FBQUEsRUFJUSxtQkFBeUI7QUFDL0IsVUFBTSxhQUFhLE1BQUc7QUFudkMxQjtBQW12QzZCLHdCQUFLLGNBQWMsTUFBbkIsbUJBQXNCO0FBQUE7QUFDL0MsU0FBSyxXQUFXLEVBQUUsSUFBSSxRQUFRLE1BQU0sVUFBVSxVQUFVLE1BQUc7QUFwdkMvRDtBQW92Q2tFLDhCQUFXLE1BQVgsbUJBQWM7QUFBQSxNQUFPLENBQUM7QUFDcEYsU0FBSyxXQUFXLEVBQUUsSUFBSSxlQUFlLE1BQU0sU0FBUyxVQUFVLE1BQUc7QUFydkNyRTtBQXF2Q3dFLG9CQUFLLGdCQUFXLE1BQVgsbUJBQWMsTUFBTTtBQUFBLE1BQVMsQ0FBQztBQUN2RyxTQUFLLFdBQVcsRUFBRSxJQUFJLGNBQWMsTUFBTSxVQUFVLFVBQVUsTUFBRztBQXR2Q3JFO0FBc3ZDd0Usb0JBQUssZ0JBQVcsTUFBWCxtQkFBYyxNQUFNO0FBQUEsTUFBUSxDQUFDO0FBQ3RHLFNBQUssV0FBVyxFQUFFLElBQUksZUFBZSxNQUFNLFVBQVUsVUFBVSxNQUFHO0FBdnZDdEU7QUF1dkN5RSxvQkFBSyxnQkFBVyxNQUFYLG1CQUFjLE1BQU07QUFBQSxNQUFTLENBQUM7QUFDeEcsU0FBSyxXQUFXLEVBQUUsSUFBSSxhQUFhLE1BQU0sVUFBVSxVQUFVLE1BQUc7QUF4dkNwRTtBQXd2Q3VFLG9CQUFLLGdCQUFXLE1BQVgsbUJBQWMsTUFBTTtBQUFBLE1BQU8sQ0FBQztBQUNwRyxTQUFLLFdBQVcsRUFBRSxJQUFJLGdCQUFnQixNQUFNLFNBQVMsVUFBVSxNQUFHO0FBenZDdEU7QUF5dkN5RSxvQkFBSyxnQkFBVyxNQUFYLG1CQUFjLE1BQU07QUFBQSxNQUFVLENBQUM7QUFDekcsU0FBSyxXQUFXLEVBQUUsSUFBSSxnQkFBZ0IsTUFBTSxVQUFVLFVBQVUsTUFBRztBQTF2Q3ZFO0FBMHZDMEUsb0JBQUssZ0JBQVcsTUFBWCxtQkFBYyxNQUFNO0FBQUEsTUFBVSxDQUFDO0FBQzFHLFNBQUssV0FBVyxFQUFFLElBQUksbUJBQW1CLE1BQU0sVUFBVSxVQUFVLE1BQUc7QUEzdkMxRTtBQTJ2QzZFLG9CQUFLLGdCQUFXLE1BQVgsbUJBQWMsTUFBTTtBQUFBLE1BQWEsQ0FBQztBQUNoSCxTQUFLLFdBQVcsRUFBRSxJQUFJLG9CQUFvQixNQUFNLFVBQVUsVUFBVSxNQUFHO0FBNXZDM0U7QUE0dkM4RSxvQkFBSyxnQkFBVyxNQUFYLG1CQUFjLE1BQU07QUFBQSxNQUFjLENBQUM7QUFDbEgsU0FBSyxXQUFXLEVBQUUsSUFBSSxnQkFBZ0IsTUFBTSxVQUFVLFVBQVUsTUFBRztBQTd2Q3ZFO0FBNnZDMEUsb0JBQUssZ0JBQVcsTUFBWCxtQkFBYyxNQUFNO0FBQUEsTUFBVSxDQUFDO0FBQzFHLFNBQUssV0FBVyxFQUFFLElBQUksbUJBQW1CLE1BQU0sVUFBVSxVQUFVLE1BQUc7QUE5dkMxRTtBQTh2QzZFLG9CQUFLLGdCQUFXLE1BQVgsbUJBQWMsTUFBTTtBQUFBLE1BQWEsQ0FBQztBQUNoSCxTQUFLLFdBQVcsRUFBRSxJQUFJLGdCQUFnQixNQUFNLFdBQVcsVUFBVSxNQUFHO0FBL3ZDeEU7QUErdkMyRSxvQkFBSyxnQkFBVyxNQUFYLG1CQUFjLE1BQU07QUFBQSxNQUFVLENBQUM7QUFDM0csU0FBSyxXQUFXO0FBQUEsTUFDZCxJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixVQUFVLE1BQU0sS0FBSyxjQUFjLEtBQUssUUFBUTtBQUFBLElBQ2xELENBQUM7QUFDRCxTQUFLLFdBQVc7QUFBQSxNQUNkLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLFVBQVUsTUFBTTtBQUNkLGNBQU0sS0FBSyxLQUFLLFdBQVc7QUFDM0IsWUFBSSx5QkFBTyxPQUFPLEdBQUcsS0FBSyxJQUFJLEdBQUc7QUFBQSxNQUNuQztBQUFBLElBQ0YsQ0FBQztBQUNELFNBQUssV0FBVztBQUFBLE1BQ2QsSUFBSTtBQUFBLE1BQ0osTUFBTTtBQUFBLE1BQ04sVUFBVSxNQUFNO0FBaHhDdEI7QUFpeENRLGNBQU0sTUFBTSxDQUFDLEdBQUcsS0FBSyxPQUFPLEtBQUssQ0FBQztBQUNsQyxZQUFJLENBQUMsSUFBSSxPQUFRO0FBQ2pCLGNBQU0sSUFBSSxJQUFJLFFBQVEsS0FBSyxRQUFRO0FBQ25DLGNBQU0sT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLE1BQU07QUFDckMsYUFBSyxjQUFjLElBQUk7QUFDdkIsbUJBQUssT0FBTyxJQUFJLElBQUksTUFBcEIsbUJBQXVCLEtBQUs7QUFDNUIsWUFBSSx5QkFBTyxRQUFRLEtBQUssU0FBUyxJQUFJLENBQUMsRUFBRTtBQUFBLE1BQzFDO0FBQUEsSUFDRixDQUFDO0FBQ0QsU0FBSyxXQUFXO0FBQUEsTUFDZCxJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixVQUFVLE1BQUc7QUE3eENuQjtBQTZ4Q3NCLDBCQUFLLGNBQWMsTUFBbkIsbUJBQXNCLE1BQU07QUFBQTtBQUFBLElBQzlDLENBQUM7QUFDRCxTQUFLLFdBQVc7QUFBQSxNQUNkLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLFVBQVUsTUFBTSxLQUFLLGlCQUFpQjtBQUFBLElBQ3hDLENBQUM7QUFDRCxTQUFLLFdBQVc7QUFBQSxNQUNkLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLFVBQVUsTUFBTTtBQXZ5Q3RCO0FBd3lDUSxjQUFNLE9BQU8sS0FBSyxJQUFJLFVBQVUsY0FBYztBQUM5QyxZQUFJLEVBQUUsZ0JBQWdCLDBCQUFRO0FBQzVCLGNBQUkseUJBQU8sU0FBUztBQUNwQjtBQUFBLFFBQ0Y7QUFDQSxtQkFBSyxjQUFjLE1BQW5CLG1CQUFzQixNQUFNLGVBQWUsS0FBSztBQUFBLE1BQ2xEO0FBQUEsSUFDRixDQUFDO0FBQ0QsU0FBSyxXQUFXO0FBQUEsTUFDZCxJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixVQUFVLE1BQU07QUFDZCxjQUFNLElBQUksS0FBSyxTQUFTLFNBQVMsS0FBSyxLQUFLLElBQUksSUFBSSxXQUFXLElBQUksQ0FBQyxTQUFTLEtBQUssT0FBTyxDQUFDLENBQUM7QUFDMUYsYUFBSyxLQUFLLGtCQUFrQjtBQUM1QixhQUFLLGVBQWU7QUFDcEIsWUFBSSx5QkFBTyxJQUFJLElBQUksTUFBTSxDQUFDLFNBQVMsU0FBUztBQUFBLE1BQzlDO0FBQUEsSUFDRixDQUFDO0FBQUEsRUFDSDtBQUFBO0FBQUEsRUFJQSxVQUFzQjtBQUNwQixXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUE7QUFBQSxFQUdBLElBQUksY0FBMkM7QUFDN0MsVUFBTSxRQUFRLEtBQUssS0FBSztBQUN4QixXQUFPLFVBQVUsV0FBVyxVQUFVLFlBQVksVUFBVSxTQUFTLFFBQVE7QUFBQSxFQUMvRTtBQUFBLEVBRUEsZUFBZSxPQUEwQztBQUN2RCxTQUFLLEtBQUssY0FBYztBQUN4QixTQUFLLGFBQWE7QUFDbEIsUUFBSSxVQUFVLFdBQVcsVUFBVSxTQUFVLE1BQUssVUFBVSxLQUFLLFVBQVUsS0FBSztBQUFBLEVBQ2xGO0FBQUE7QUFBQSxFQUdBLElBQUksY0FBdUI7QUFDekIsV0FBTyxLQUFLLEtBQUssZ0JBQWdCO0FBQUEsRUFDbkM7QUFBQSxFQUVBLGVBQWUsT0FBc0I7QUFDbkMsU0FBSyxLQUFLLGNBQWM7QUFDeEIsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsSUFBSSxlQUF3QjtBQUMxQixXQUFPLEtBQUssS0FBSyxpQkFBaUI7QUFBQSxFQUNwQztBQUFBLEVBRUEsZ0JBQWdCLE9BQXNCO0FBQ3BDLFNBQUssS0FBSyxlQUFlO0FBQ3pCLFNBQUssYUFBYTtBQUFBLEVBQ3BCO0FBQUE7QUFBQTtBQUFBLEVBS0EsSUFBSSxhQUFzQztBQUN4QyxVQUFNLFFBQVEsS0FBSyxLQUFLO0FBQ3hCLFdBQU8sVUFBVSxVQUFVLFVBQVUsUUFBUSxRQUFRO0FBQUEsRUFDdkQ7QUFBQSxFQUVBLFVBQVUsT0FBc0M7QUFDOUMsU0FBSyxLQUFLLFNBQVM7QUFDbkIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssZUFBZTtBQUFBLEVBQ3RCO0FBQUE7QUFBQSxFQUdBLElBQUksa0JBQTJDO0FBajNDakQ7QUFrM0NJLFFBQUksS0FBSyxlQUFlLE1BQU8sUUFBTztBQUN0QyxRQUFJLE9BQU8sV0FBVyxpQkFBZSxZQUFPLGVBQVAsZ0NBQW9CLG9DQUFvQyxTQUFTLFFBQU87QUFDN0csV0FBTyxLQUFLO0FBQUEsRUFDZDtBQUFBO0FBQUEsRUFHQSxJQUFJLFVBQWdDO0FBQ2xDLFdBQU8sS0FBSyxLQUFLLFlBQVksWUFBWSxZQUFZO0FBQUEsRUFDdkQ7QUFBQSxFQUVBLFdBQVcsT0FBbUM7QUFDNUMsU0FBSyxLQUFLLFVBQVU7QUFDcEIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssZUFBZTtBQUFBLEVBQ3RCO0FBQUE7QUFBQSxFQUdBLElBQUksYUFBcUM7QUFDdkMsVUFBTSxRQUFRLEtBQUssS0FBSztBQUN4QixXQUFPLFVBQVUsU0FBUyxVQUFVLFNBQVMsUUFBUTtBQUFBLEVBQ3ZEO0FBQUEsRUFFQSxjQUFjLE9BQXFDO0FBQ2pELFNBQUssS0FBSyxhQUFhO0FBQ3ZCLFNBQUssYUFBYTtBQUFBLEVBQ3BCO0FBQUE7QUFBQSxFQUdRLGlCQUF1QjtBQUM3QixRQUFJLE9BQU8sYUFBYSxlQUFlLENBQUMsU0FBUyxLQUFNO0FBQ3ZELFVBQU0sT0FBTyxTQUFTO0FBQ3RCLFNBQUssUUFBUSxhQUFhLEtBQUs7QUFDL0IsU0FBSyxRQUFRLGNBQWMsS0FBSztBQUNoQyxTQUFLLFFBQVEsZUFBZSwyQkFBUyxRQUFRLFFBQVEsMkJBQVMsVUFBVSxRQUFRO0FBQUEsRUFDbEY7QUFBQTtBQUFBLEVBR0EsSUFBSSxpQkFBMEI7QUFDNUIsV0FBTyxLQUFLLEtBQUssbUJBQW1CO0FBQUEsRUFDdEM7QUFBQSxFQUVBLGtCQUFrQixPQUFzQjtBQUN0QyxTQUFLLEtBQUssaUJBQWlCO0FBQzNCLFNBQUssYUFBYTtBQUNsQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLFlBQVk7QUFDakIsUUFBSSxNQUFPLE1BQUssS0FBSyxnQkFBZ0IsSUFBSTtBQUFBLEVBQzNDO0FBQUE7QUFBQSxFQUdBLElBQUksZUFBNEI7QUFDOUIsVUFBTSxRQUFRLEtBQUssS0FBSztBQUN4QixXQUFPLFVBQVUsS0FBSyxVQUFVLEtBQUssUUFBUTtBQUFBLEVBQy9DO0FBQUEsRUFFQSxnQkFBZ0IsT0FBMEI7QUFDeEMsU0FBSyxLQUFLLGVBQWU7QUFDekIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssS0FBSyxnQkFBZ0IsSUFBSTtBQUFBLEVBQ2hDO0FBQUEsRUFFQSxnQkFBc0I7QUFDcEIsU0FBSyxLQUFLLFNBQVMsQ0FBQztBQUVwQixTQUFLLEtBQUssb0JBQW9CLEtBQUssSUFBSTtBQUN2QyxTQUFLLG1CQUFtQixDQUFDO0FBQ3pCLFNBQUssYUFBYTtBQUNsQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLFlBQVk7QUFDakIsU0FBSyxLQUFLLGdCQUFnQixJQUFJO0FBQUEsRUFDaEM7QUFBQTtBQUFBLEVBR0Esa0JBQWtCLE9BQXNCO0FBQ3RDLFNBQUssS0FBSyxpQkFBaUI7QUFDM0IsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQSxFQUVRLGNBQWMsS0FBNkI7QUFDakQsVUFBTSxPQUFvQixPQUFPLE9BQU8sUUFBUSxXQUFZLE1BQU0sQ0FBQztBQUNuRSxVQUFNLFNBQXFCLENBQUM7QUFDNUIsUUFBSSxNQUFNLFFBQVEsS0FBSyxNQUFNLEdBQUc7QUFDOUIsaUJBQVcsUUFBUSxLQUFLLFFBQVE7QUFDOUIsWUFBSSxDQUFDLFFBQVEsT0FBTyxLQUFLLE9BQU8sWUFBWSxDQUFDLEtBQUssR0FBSTtBQUN0RCxlQUFPLEtBQUs7QUFBQSxVQUNWLElBQUksS0FBSztBQUFBLFVBQ1QsTUFBTSxPQUFPLEtBQUssUUFBUSxJQUFJO0FBQUEsVUFDOUIsTUFBTSxPQUFPLEtBQUssU0FBUyxXQUFXLEtBQUssT0FBTztBQUFBLFVBQ2xELE9BQU8sS0FBSyxTQUFTLE9BQU8sU0FBUyxLQUFLLE1BQU0sQ0FBQyxLQUFLLE9BQU8sU0FBUyxLQUFLLE1BQU0sQ0FBQyxJQUM5RSxFQUFFLEdBQUcsS0FBSyxNQUFNLEdBQUcsR0FBRyxLQUFLLE1BQU0sRUFBRSxJQUNuQztBQUFBLFVBQ0osV0FBVyxLQUFLLGFBQWEsT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLEtBQUssT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLElBQzlGLEVBQUUsR0FBRyxLQUFLLFVBQVUsR0FBRyxHQUFHLEtBQUssVUFBVSxFQUFFLElBQzNDO0FBQUEsVUFDSixRQUFRLE1BQU0sUUFBUSxLQUFLLE1BQU0sSUFBSSxLQUFLLE9BQU8sSUFBSSxNQUFNLElBQUksQ0FBQztBQUFBLFVBQ2hFLGNBQWMsS0FBSyxpQkFBaUI7QUFBQSxVQUNwQyxXQUFXLE9BQU8sU0FBUyxLQUFLLFNBQVMsSUFBSSxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sS0FBSyxTQUFtQixDQUFDLElBQUk7QUFBQSxRQUNuRyxDQUFDO0FBQUEsTUFDSDtBQUFBLElBQ0Y7QUFDQSxRQUFJLENBQUMsT0FBTyxRQUFRO0FBQ2xCLGFBQU8sS0FBSztBQUFBLFFBQ1YsSUFBSTtBQUFBLFFBQ0osTUFBTTtBQUFBLFFBQ04sTUFBTSxPQUFPLEtBQUssU0FBUyxXQUFXLEtBQUssT0FBTztBQUFBLFFBQ2xELE9BQU8sS0FBSyxTQUFTLE9BQU8sU0FBUyxLQUFLLE1BQU0sQ0FBQyxLQUFLLE9BQU8sU0FBUyxLQUFLLE1BQU0sQ0FBQyxJQUM5RSxFQUFFLEdBQUcsS0FBSyxNQUFNLEdBQUcsR0FBRyxLQUFLLE1BQU0sRUFBRSxJQUNuQztBQUFBLFFBQ0osV0FBVyxLQUFLLGFBQWEsT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLEtBQUssT0FBTyxTQUFTLEtBQUssVUFBVSxDQUFDLElBQzlGLEVBQUUsR0FBRyxLQUFLLFVBQVUsR0FBRyxHQUFHLEtBQUssVUFBVSxFQUFFLElBQzNDO0FBQUEsUUFDSixRQUFRLE1BQU0sUUFBUSxLQUFLLE1BQU0sSUFBSSxLQUFLLE9BQU8sSUFBSSxNQUFNLElBQUksQ0FBQztBQUFBLE1BQ2xFLENBQUM7QUFBQSxJQUNIO0FBQ0EsU0FBSyxTQUFTO0FBQ2QsU0FBSyxTQUFTLE1BQU0sUUFBUSxLQUFLLE1BQU0sSUFBSSxLQUFLLE9BQU8sT0FBTyxDQUFDLE1BQU0sS0FBSyxFQUFFLE1BQU0sRUFBRSxRQUFRLEVBQUUsTUFBTSxJQUFJLENBQUM7QUFDekcsU0FBSyxTQUFTLE1BQU0sUUFBUSxLQUFLLE1BQU0sSUFDbkMsS0FBSyxPQUNKLE9BQU8sQ0FBQyxNQUFNLEtBQUssT0FBTyxFQUFFLE9BQU8sWUFBWSxPQUFPLFNBQVMsRUFBRSxFQUFFLENBQUMsRUFDcEUsTUFBTSxHQUFHLEVBQUUsRUFDWCxJQUFJLENBQUMsT0FBTyxFQUFFLElBQUksRUFBRSxJQUFJLElBQUksRUFBRSxHQUFHLEVBQUUsSUFDcEMsQ0FBQztBQUNMLFNBQUssaUJBQWlCLEtBQUssbUJBQW1CO0FBQzlDLFNBQUssY0FBYyxLQUFLLGdCQUFnQixXQUFXLEtBQUssZ0JBQWdCLFlBQVksS0FBSyxnQkFBZ0IsU0FDckcsS0FBSyxjQUNMO0FBQ0osU0FBSyxjQUFjLEtBQUssZ0JBQWdCO0FBQ3hDLFNBQUssZUFBZSxLQUFLLGlCQUFpQjtBQUMxQyxTQUFLLGlCQUFpQixLQUFLLG1CQUFtQjtBQUM5QyxTQUFLLGVBQWUsS0FBSyxpQkFBaUIsS0FBSyxLQUFLLGlCQUFpQixLQUFLLEtBQUssZUFBZTtBQUM5RixTQUFLLGFBQWEsTUFBTSxRQUFRLEtBQUssVUFBVSxJQUMzQyxDQUFDLEdBQUcsSUFBSSxJQUFJLEtBQUssV0FBVyxPQUFPLENBQUMsT0FBTyxPQUFPLE9BQU8sWUFBWSxFQUFFLENBQUMsQ0FBQyxJQUN6RSxDQUFDO0FBQ0wsU0FBSyxvQkFBb0IsT0FBTyxLQUFLLHNCQUFzQixZQUFZLE9BQU8sU0FBUyxLQUFLLGlCQUFpQixJQUN6RyxLQUFLLG9CQUNMO0FBQ0osU0FBSyxTQUFTLEtBQUssV0FBVyxVQUFVLEtBQUssV0FBVyxRQUFRLEtBQUssU0FBUztBQUM5RSxTQUFLLFVBQVUsS0FBSyxZQUFZLFlBQVksWUFBWTtBQUN4RCxTQUFLLGFBQWEsS0FBSyxlQUFlLFNBQVMsS0FBSyxlQUFlLFNBQVMsS0FBSyxhQUFhO0FBQzlGLFNBQUssU0FBUyxPQUFPLEtBQUssV0FBVyxZQUFZLE9BQU8sS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLEtBQUssTUFBTSxJQUNwRixLQUFLLFNBQ0wsT0FBTyxDQUFDLEVBQUU7QUFDZCxXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRVEsZUFBcUI7QUFDM0IsUUFBSSxLQUFLLGNBQWMsS0FBTSxRQUFPLGFBQWEsS0FBSyxTQUFTO0FBQy9ELFNBQUssWUFBWSxPQUFPLFdBQVcsTUFBTTtBQUN2QyxXQUFLLFlBQVk7QUFDakIsV0FBSyxVQUFVO0FBQUEsSUFDakIsR0FBRyxHQUFHO0FBQUEsRUFDUjtBQUFBLEVBRVEsWUFBa0I7QUFDeEIsUUFBSSxLQUFLLGNBQWMsTUFBTTtBQUMzQixhQUFPLGFBQWEsS0FBSyxTQUFTO0FBQ2xDLFdBQUssWUFBWTtBQUFBLElBQ25CO0FBQ0EsUUFBSSxLQUFLLE9BQU8sTUFBTTtBQUNwQixXQUFLLEtBQUssU0FBUyxDQUFDLEdBQUcsS0FBSyxPQUFPLE9BQU8sQ0FBQyxFQUFFLElBQUksQ0FBQyxPQUFPLEdBQUcsSUFBSTtBQUNoRSxXQUFLLEtBQUssU0FBUyxLQUFLO0FBQUEsSUFDMUI7QUFDQSxXQUFPLEtBQUssS0FBSztBQUNqQixXQUFPLEtBQUssS0FBSztBQUNqQixXQUFPLEtBQUssS0FBSztBQUNqQixXQUFPLEtBQUssS0FBSztBQUNqQixTQUFLLEtBQUssU0FBUyxLQUFLLElBQUksRUFBRSxNQUFNLENBQUMsTUFBTSxRQUFRLE1BQU0sb0JBQW9CLENBQUMsQ0FBQztBQUFBLEVBQ2pGO0FBQUE7QUFBQSxFQUlRLGdCQUFzQjtBQUM1QixVQUFNLFNBQXVCO0FBQUEsTUFDM0IsU0FBUztBQUFBLE1BQ1QsVUFBVSxDQUFDLFVBQXVCO0FBQ2hDLGFBQUssU0FBUyxTQUFTLEtBQUs7QUFDNUIsYUFBSyxlQUFlO0FBQUEsTUFDdEI7QUFBQSxNQUNBLFlBQVksQ0FBQyxPQUFlO0FBQzFCLGFBQUssU0FBUyxXQUFXLEVBQUU7QUFDM0IsYUFBSyxlQUFlO0FBQUEsTUFDdEI7QUFBQSxNQUNBLGlCQUFpQixDQUFDLFVBQWtCO0FBQ2xDLGFBQUssU0FBUyxrQkFBa0IsS0FBSztBQUNyQyxhQUFLLGVBQWU7QUFBQSxNQUN0QjtBQUFBLE1BQ0EsTUFBTSxNQUFNLEtBQUssU0FBUyxLQUFLO0FBQUEsTUFDL0IsTUFBTSxNQUFHO0FBN2lEZjtBQTZpRGtCLDBCQUFLLGNBQWMsTUFBbkIsbUJBQXNCLEtBQUs7QUFBQTtBQUFBLElBQ3pDO0FBQ0EsSUFBQyxPQUE4QyxVQUFVLElBQUk7QUFBQSxFQUMvRDtBQUNGO0FBU0EsU0FBUyxhQUFhLEtBQWMsSUFBcUI7QUExakR6RDtBQTJqREUsUUFBTSxZQUFZLGdDQUFxQyxhQUFyQyxtQkFBK0M7QUFDakUsU0FBTyxDQUFDLENBQUMsWUFBWSxPQUFPLFVBQVUsZUFBZSxLQUFLLFVBQVUsRUFBRTtBQUN4RTtBQUVBLFNBQVMsTUFBTSxJQUEyQjtBQUN4QyxTQUFPLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLEVBQUUsQ0FBQztBQUN6RDtBQUVBLGVBQWUsZUFBZSxLQUFjLElBQVksV0FBcUM7QUFDM0YsUUFBTSxXQUFXLEtBQUssSUFBSSxJQUFJO0FBQzlCLEtBQUc7QUFDRCxRQUFJLGFBQWEsS0FBSyxFQUFFLEVBQUcsUUFBTztBQUNsQyxVQUFNLE1BQU0sR0FBRztBQUFBLEVBQ2pCLFNBQVMsS0FBSyxJQUFJLElBQUk7QUFDdEIsU0FBTyxhQUFhLEtBQUssRUFBRTtBQUM3QjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgIl9hIiwgIl9iIiwgImUiLCAid3JhcCIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgInNpemUiLCAiZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgIlNQTElUX0tFWSIsICJlc2NhcGVIdG1sIiwgInBhZDIiLCAiaW1wb3J0X29ic2lkaWFuIiwgInRleHQiLCAidmVyc2lvbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJfYSIsICJlIl0KfQo=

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
    var _a, _b, _c;
    this.copyName = name;
    const chip = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-chip");
    if (chip) {
      chip.title = name;
      (_b = chip.querySelector(".bzhm-chip-n")) == null ? void 0 : _b.replaceChildren(name);
    }
    const menuCopy = (_c = this.formMenu) == null ? void 0 : _c.querySelector(".bzhm-fmenu-copy");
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
    const accent = this.api.copyAccent || "var(--accent)";
    return `
      <div class="bzhm-panel">
        <div class="bzhm-grip" role="button" aria-label="拖动切换停靠形态" title="拖动：浮窗 / 左栏页 / 右栏页 / 标签页 / 底栏 / 灵动岛">
          <span class="bzhm-grip-bar"></span>
        </div>
        <div class="bzhm-head">
          <div class="bzhm-week" role="group" aria-label="近七天">${this.weekHtml()}</div>
          <span class="bzhm-head-div"></span>
          <span class="bzhm-date">${this.dateText()}</span>
          <span class="bzhm-chip" title="${escapeHtml(this.copyName)}">
            <i class="bzhm-chip-dot" style="--c:${escapeAttr(accent)}"></i>
            <span class="bzhm-chip-n">${escapeHtml(this.copyName)}</span>
          </span>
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
              <button type="button" class="bzhm-icb bzhm-icb-sm" data-search-toggle aria-label="过滤入口" title="过滤入口">${icon("search", 13)}</button>
              <input type="text" class="bzhm-search" data-search-input placeholder="过滤入口" aria-label="按名称过滤入口" hidden>
              <button type="button" class="bzhm-icb bzhm-icb-sm" data-add aria-haspopup="dialog" aria-label="添加入口" title="添加入口">${icon("plus", 13)}</button>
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
    const scheme = v.split(":")[0].toLowerCase();
    let host = "";
    let fileParam = "";
    try {
      const u = new URL(v);
      host = u.hostname;
      fileParam = u.searchParams.get("file") || "";
    } catch (e) {
    }
    return {
      key: "custom",
      kind: "link",
      name: this.linkDisplayName(scheme, host, fileParam),
      color: TARGET_COLOR.link,
      icon: TARGET_ICON.link,
      sourceText: v,
      tag: "链接",
      desc: v,
      url: v
    };
  }
  /**
   * 链接展示名：优先 file 参数的文件名（解码、去扩展名）；
   * 其次按 action 给中文短名；兜底 Obsidian 链接 / 邮件链接 / 新链接。
   */
  linkDisplayName(scheme, action, fileParam) {
    if (fileParam) {
      let base = fileParam.split("/").pop() || fileParam;
      try {
        base = decodeURIComponent(base);
      } catch (e) {
      }
      const dot = base.lastIndexOf(".");
      if (dot > 0) base = base.slice(0, dot);
      if (base.trim()) return base.trim();
    }
    const ACTION_NAMES = {
      open: "打开",
      new: "新建",
      search: "搜索",
      "advanced-uri": "命令",
      "adv-uri": "命令"
    };
    if (ACTION_NAMES[action]) return ACTION_NAMES[action];
    if (scheme === "mailto") return "邮件链接";
    if (scheme === "obsidian") return "Obsidian 链接";
    return action || "新链接";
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
      var _a, _b;
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const sub = e.desc || ((_a = targetOf(e)) == null ? void 0 : _a.path) || ((_b = targetOf(e)) == null ? void 0 : _b.command) || e.id;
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
  /** 副本身份色点：按副本 id 哈希取调色板，顺序变化也不掉回同一色 */
  copyAccent(copyId) {
    const palette = ["#6E56CF", "#2F9E5F", "#E6951D", "#3D7BD6", "#C2559D", "#E67341"];
    let h = 0;
    for (const ch of copyId) h = h * 31 + ch.charCodeAt(0) >>> 0;
    return palette[h % palette.length];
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
      copyAccent: this.copyAccent(copy.id),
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
      desc: form.desc || (target.kind === "link" ? target.url : target.path) || "",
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvbWFpbi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9rbm93bi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9yZWdpc3RyeS50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9wYW5lbC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9ob3N0L2hvc3QudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvaG9zdC92aWV3LnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL3BhcGVyLW92ZXJsYXlzLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvbmZpcm0tbW9kYWwudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvdGFyZ2V0cy50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy92YXVsdC1pbmRleC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9iZWhhdmlvci50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9jb21wYW5pb25zLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2luc3RhbGwtbW9kYWwudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvcHktZW50cmllcy1tb2RhbC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXHJcbiAqIGJ6IGhvbWUg4oCUIOmAmueUqOWFpeWPoyArIOWPr+WBnOmdoOWkluWjs+OAglxyXG4gKlxyXG4gKiDmnKzouqvkuI3muLLmn5Pku7vkvZXln5/nmoTlhoXlrrnvvJrlhaXlj6PmnaXoh6rjgIzlhoXnva7nmoTkuInkuKrphY3lpZfmj5Lku7bjgI0rXHJcbiAqIOOAjOiHquWKqOWPkeeOsOWFtuS7luaPkuS7tueahCAqLW9wZW4g5ZG95Luk44CNK+OAjOaJi+WKqOa3u+WKoOeahOeslOiusC/mlofku7Yv6ZO+5o6lL+iEmuacrOOAjStcclxuICog44CM5YW25LuW5o+S5Lu26YCa6L+HIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIg5Li75Yqo5rOo5YaM44CN44CCXHJcbiAqXHJcbiAqIOavj+S4quOAjOWJr+acrOOAjeaYr+S4gOWll+eLrOeri+eahCBQYW5lbCArIEhvc3RNYW5hZ2VyICsgdmlldyB0eXBl77yaXHJcbiAqIOWkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym+KApuKApu+8jFxyXG4gKiDmr4/ku73lia/mnKzlkIToh6rpmpDol4/kuI3lkIznmoTlhaXlj6PjgIJcclxuICovXHJcbmltcG9ydCB7IE5vdGljZSwgUGxhdGZvcm0sIFBsdWdpbiwgVEZpbGUgfSBmcm9tICdvYnNpZGlhbic7XHJcbmltcG9ydCB7XHJcbiAgQlJJREdFX0tFWSxcclxuICBFbnRyeVJlZ2lzdHJ5LFxyXG4gIHR5cGUgQnpIb21lQnJpZGdlLFxyXG4gIHR5cGUgQnpIb21lRW50cnksXHJcbiAgdHlwZSBFbnRyeVRhcmdldCxcclxuICB0eXBlIEVudHJ5VGFyZ2V0S2luZCxcclxufSBmcm9tICcuL3JlZ2lzdHJ5JztcclxuaW1wb3J0IHsgUGFuZWwsIHR5cGUgQmFkZ2VLaW5kLCB0eXBlIFBhbmVsUmVjZW50LCB0eXBlIFBhbmVsVGltZWxpbmVJdGVtLCB0eXBlIFF1aWNrS2luZCB9IGZyb20gJy4vcGFuZWwnO1xyXG5pbXBvcnQgeyBIb3N0TWFuYWdlciwgdHlwZSBIb3N0S2luZCB9IGZyb20gJy4vaG9zdC9ob3N0JztcclxuaW1wb3J0IHsgSG9tZVZpZXcsIGhvbWVWaWV3VHlwZSB9IGZyb20gJy4vaG9zdC92aWV3JztcclxuaW1wb3J0IHsgUGFwZXJPdmVybGF5IH0gZnJvbSAnLi9wYXBlci1vdmVybGF5cyc7XHJcbmltcG9ydCB7IHJlYWRCZWhhdmlvclRpbWVsaW5lIH0gZnJvbSAnLi9iZWhhdmlvcic7XHJcbmltcG9ydCB7XHJcbiAgQ09NUEFOSU9OUyxcclxuICBDT01QQU5JT05fQ09MT1IsXHJcbiAgY29tcGFuaW9uT2YsXHJcbiAgZW5hYmxlQ29tcGFuaW9uLFxyXG4gIGlzQ29tcGFuaW9uSGVhbHRoeSxcclxuICByZWFkQ29tcGFuaW9uU3RhdGUsXHJcbiAgdHlwZSBDb21wYW5pb25TdGF0ZSxcclxuICB0eXBlIENvbXBhbmlvblNwZWMsXHJcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcclxuaW1wb3J0IHsgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIH0gZnJvbSAnLi9pbnN0YWxsLW1vZGFsJztcclxuaW1wb3J0IHsgQ09NUEFOSU9OX09SREVSIH0gZnJvbSAnLi9rbm93bic7XHJcbmltcG9ydCB7XHJcbiAgVEFSR0VUX0NPTE9SLFxyXG4gIFRBUkdFVF9JQ09OLFxyXG4gIGJhZGdlT2ZUYXJnZXQsXHJcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXHJcbiAgdGFyZ2V0T2YsXHJcbn0gZnJvbSAnLi90YXJnZXRzJztcclxuaW1wb3J0IHsgVmF1bHRJbmRleCB9IGZyb20gJy4vdmF1bHQtaW5kZXgnO1xyXG5pbXBvcnQgeyBGaWxlU3VnZ2VzdE1vZGFsIH0gZnJvbSAnLi9hZGQtZW50cnktbW9kYWwnO1xyXG5pbXBvcnQgeyBDb25maXJtTW9kYWwgfSBmcm9tICcuL2NvbmZpcm0tbW9kYWwnO1xyXG5pbXBvcnQgeyBDb3B5RW50cmllc01vZGFsIH0gZnJvbSAnLi9jb3B5LWVudHJpZXMtbW9kYWwnO1xyXG5cclxuZXhwb3J0IGludGVyZmFjZSBDb3B5RGF0YSB7XHJcbiAgaWQ6IHN0cmluZztcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAga2luZD86IHN0cmluZztcclxuICBmbG9hdD86IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGw7XHJcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcclxuICAvKiog6L+Z5Lu95Ymv5pys5LiN5pi+56S655qE5YWl5Y+jIGlkICovXHJcbiAgaGlkZGVuPzogc3RyaW5nW107XHJcbiAgLyoqIOmmluasoeaLluWKqOW8leWvvO+8muW3sue7j+WBnOmdoOi/h++8iOawuOS5heaUtui1t+aPkOekuu+8iSAqL1xyXG4gIGdyaXBIaW50RG9uZT86IGJvb2xlYW47XHJcbiAgLyoqIOmmluasoeaLluWKqOW8leWvvO+8muaJk+W8gOi/h+WHoOasoe+8iOWJjSAzIOasoeW4uOaYviBncmlw77yJICovXHJcbiAgZ3JpcE9wZW5zPzogbnVtYmVyO1xyXG59XHJcblxyXG5leHBvcnQgaW50ZXJmYWNlIFN0b3JlZEVudHJ5IHtcclxuICBpZDogc3RyaW5nO1xyXG4gIG5hbWU6IHN0cmluZztcclxuICBpY29uPzogc3RyaW5nO1xyXG4gIGNvbG9yPzogc3RyaW5nO1xyXG4gIGRlc2M/OiBzdHJpbmc7XHJcbiAgdGFyZ2V0OiBFbnRyeVRhcmdldDtcclxufVxyXG5cclxuZXhwb3J0IGludGVyZmFjZSBQbHVnaW5EYXRhIHtcclxuICBjb3BpZXM/OiBDb3B5RGF0YVtdO1xyXG4gIGFjdGl2ZT86IHN0cmluZztcclxuICBjdXN0b20/OiBTdG9yZWRFbnRyeVtdO1xyXG4gIGNvbmZpcm1TY3JpcHRzPzogYm9vbGVhbjtcclxuICAvKiog6buY6K6k5b2i5oCB77ya5rWu56qXIC8g5bqV5qCPIC8g5LiK5qyh77yb5Y+q5b2x5ZON5LmL5ZCO5omT5byA55qE6Z2i5p2/ICovXHJcbiAgZGVmYXVsdEZvcm0/OiAnZmxvYXQnIHwgJ2JvdHRvbScgfCAnbGFzdCc7XHJcbiAgLyoqIOe8qeeVpeW9ouaAgeaYr+WQpuaCrOWBnOefreaaguWxleW8gCAqL1xyXG4gIGhvdmVyRXhwYW5kPzogYm9vbGVhbjtcclxuICAvKiog6YeN5ZCv5ZCO5piv5ZCm5Zue5Yiw5LiK5qyh55qE6JC954K55LiO5bC65a+4ICovXHJcbiAgcmVzdG9yZUZsb2F0PzogYm9vbGVhbjtcclxuICAvKiog5piv5ZCm6K6w5b2VIEwyIOWKqOS9nOWIsOaXtumXtOe6vyAqL1xyXG4gIHJlY29yZFRpbWVsaW5lPzogYm9vbGVhbjtcclxuICAvKiog5pe26Ze057q/5L+d55WZ6IyD5Zu077yI5aSp77yJICovXHJcbiAgdGltZWxpbmVEYXlzPzogNyB8IDMwIHwgOTA7XHJcbiAgLyoqIOacgOi/keaJk+W8gOi/h+eahOWFpeWPo++8mui3qOWJr+acrOOAgeaMieaXtumXtOWAkuW6j++8jOacgOWkmueVmSAxNiDmnaEgKi9cclxuICByZWNlbnQ/OiBBcnJheTx7IGlkOiBzdHJpbmc7IGF0OiBudW1iZXIgfT47XHJcbiAgLyoqIOeUqOaIt+WcqOiuvue9rumhteaLlui/h+S5i+WQjueahOWFqOWxgOmdouadv+WFpeWPo+mhuuW6j++8iGlkIOWIl+ihqO+8m+acquWIl+WIsOeahOaMieWOnyBvcmRlciDmjpLlnKjlkI7pnaLvvIkgKi9cclxuICBlbnRyeU9yZGVyPzogc3RyaW5nW107XHJcbiAgLyoqIOWKqOaViOaho+S9je+8muWujOaVtCAvIOi9uyAvIOWFs++8m+WPpuWPl+ezu+e7n+OAjOWHj+WwkeWKqOaViOOAjeW9seWTjSAqL1xyXG4gIG1vdGlvbj86ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnO1xyXG4gIC8qKiDpppbmrKHmiZPlvIDmta7nqpfnmoTlsLrlr7jpooTorr4gKi9cclxuICBzaXplUHJlc2V0PzogJzg0MCcgfCAnNzIwJyB8ICdsYXN0JztcclxuICAvKiog6L6F5Yqp5a2X5Y+35a+G5bqm77ya5qCH5YeGIC8g6IiS6YCCICovXHJcbiAgZGVuc2l0eT86ICdub3JtYWwnIHwgJ2NvbWZvcnQnO1xyXG4gIC8qKiDnlKjmiLfngrnjgIzmuIXnqbrorrDlvZXjgI3nmoTml7bpl7TvvJrml6nkuo7lroPnmoTooYzkuLrmtYHkuI3lho3mmL7npLrvvIzkuYvlkI7nmoTmlrDliqjkvZznhafluLjlh7rnjrAgKi9cclxuICBiZWhhdmlvckNsZWFyZWRBdD86IG51bWJlcjtcclxuICAvKiog5pen54mI5Y2V6Z2i5p2/5a2X5q6177yM5LuF55So5LqO6L+B56e7ICovXHJcbiAga2luZD86IHN0cmluZztcclxuICBmbG9hdD86IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGw7XHJcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcclxuICBoaWRkZW4/OiBzdHJpbmdbXTtcclxufVxyXG5cclxuZXhwb3J0IGludGVyZmFjZSBDb3B5UnVudGltZSB7XHJcbiAgZGF0YTogQ29weURhdGE7XHJcbiAgcGFuZWw6IFBhbmVsO1xyXG4gIGhvc3Q6IEhvc3RNYW5hZ2VyO1xyXG4gIHBhcGVyOiBQYXBlck92ZXJsYXk7XHJcbn1cclxuXHJcbi8qKiDlhoXnva7mj5Lku7blhaXlj6PnrYnnmoTlkb3ku6Tms6jlhozkuIrpmZDvvJrliJrlkK/nlKjml7YgY29tbWFuZHMg6KGo6KaB562JIG9ubG9hZCDot5HlrowgKi9cclxuY29uc3QgQ09NTUFORF9XQUlUX01TID0gMTIwMDA7XHJcbi8qKiDmiYvliqjlhaXlj6PmjpLlnKjlhoXnva7ln5/kuYvlkI7jgIHoh6rliqjlj5HnjrDlkb3ku6TkuYvliY0gKi9cclxuY29uc3QgQ1VTVE9NX09SREVSID0gNDAwO1xyXG4vKiog6L+Z5Lqb5Lmm5paH5Lu25LiN6LWwIE9ic2lkaWFuIOeahOm7mOiupOaJk+W8gOaWueW8j++8jOS6pOe7mSBieiBSZWFkZXIgKi9cclxuY29uc3QgUkVBREVSX0VYVEVOU0lPTlMgPSBuZXcgU2V0KFsnZXB1YicsICdtb2JpJywgJ2F6dzMnLCAnZmIyJywgJ2NieiddKTtcclxuXHJcbi8qKlxyXG4gKiBieiBSZWFkZXIg5Zyo6L+Q6KGM5pyf5oyC5Ye65p2l55qE5pyA5bCP5o6l5Y+j44CCXHJcbiAqXHJcbiAqIGByZWFkZXJBcGlgIOWPquaJv+ivuuWkjeS5oOebuOWFs+iDveWKm++8jOayoeacieW8gOS5pu+8m+i/memHjOeUqOaPkuS7tuWunuS+i+S4iueahFxyXG4gKiBgcmVwby5ieVBhdGhgIOS4jiBwdWJsaWMg55qEIGBvcGVuQm9va2DjgIJgYWRkUGF0aHNUb1NoZWxmYCDmmK/lhoXpg6jmlrnms5XvvIxcclxuICog5LuF55So5LqO5oqK5Yia5ouW6L+b5bqT44CB6L+Y5rKh6L+b5Lmm5p6255qE5paw5Lmm55m76K6w5LiA5qyh77yM5ou/5LiN5Yiw5bCx5oyJ5pyq5pS25b2V5aSE55CG44CCXHJcbiAqL1xyXG5pbnRlcmZhY2UgQnpSZWFkZXJQbHVnaW5MaWtlIHtcclxuICByZXBvPzogeyBieVBhdGg/OiAocGF0aDogc3RyaW5nKSA9PiB1bmtub3duIH07XHJcbiAgb3BlbkJvb2s/OiAoYm9vazogdW5rbm93bikgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XHJcbiAgYWRkUGF0aHNUb1NoZWxmPzogKHBhdGhzOiBzdHJpbmdbXSkgPT4gUHJvbWlzZTx2b2lkPjtcclxufVxyXG5cclxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQnpIb21lUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcclxuICByZWdpc3RyeSA9IG5ldyBFbnRyeVJlZ2lzdHJ5KCk7XHJcbiAgY29waWVzID0gbmV3IE1hcDxzdHJpbmcsIENvcHlSdW50aW1lPigpO1xyXG4gIGFjdGl2ZUlkID0gJ21haW4nO1xyXG4gIHByaXZhdGUgZGF0YTogUGx1Z2luRGF0YSA9IHt9O1xyXG4gIHByaXZhdGUgY29tcGFuaW9uU3RhdGVzID0gbmV3IE1hcDxzdHJpbmcsIENvbXBhbmlvblN0YXRlPigpO1xyXG4gIHByaXZhdGUgY29tcGFuaW9uUmVmcmVzaEF0ID0gMDtcclxuICBwcml2YXRlIHNhdmVUaW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzY3JpcHRDb25maXJtZWQgPSBmYWxzZTtcclxuICAvKiogYnog6KGM5Li65rWB5pig5bCE5Ye655qE5pe26Ze057q/77yb5Li656m65pe25Zue6YCA5pys5py65omT5byA6K6w5b2VICovXHJcbiAgcHJpdmF0ZSBiZWhhdmlvclRpbWVsaW5lOiBQYW5lbFRpbWVsaW5lSXRlbVtdID0gW107XHJcbiAgcHJpdmF0ZSBiZWhhdmlvclJlYWRpbmcgPSBmYWxzZTtcclxuICBwcml2YXRlIGJlaGF2aW9yUmVhZEF0ID0gMDtcclxuICBwcml2YXRlIGJlaGF2aW9yUmVmcmVzaFRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcclxuICAvKiog6KGM5Li65rWB6K+75Y+W5aSx6LSl77ya6Z2i5p2/IGxpdmUgZG90IOiQveeQpeePgO+8jOS4jea4heaOieW3suaciSBMMSDorrDlvZUgKi9cclxuICBwcml2YXRlIGJlaGF2aW9yRXJyb3IgPSBmYWxzZTtcclxuICBwcml2YXRlIG1vdGlvblF1ZXJ5OiBNZWRpYVF1ZXJ5TGlzdCB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDlupPlhoXmlofku7bntKLlvJXvvJrpppbmrKHmiZPlvIDmt7vliqDpobXml7bmnoTlu7rvvIzlupPlj5jmm7TlkI7nva7ohI/ph43lu7ogKi9cclxuICB2YXVsdEluZGV4OiBWYXVsdEluZGV4O1xyXG5cclxuICBwcml2YXRlIG9uTW90aW9uQ2hhbmdlID0gKCk6IHZvaWQgPT4gdGhpcy5hcHBseUJvZHlBdHRycygpO1xyXG5cclxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmRhdGEgPSB0aGlzLm5vcm1hbGl6ZURhdGEoXHJcbiAgICAgICgoYXdhaXQgdGhpcy5sb2FkRGF0YSgpLmNhdGNoKCgpID0+IG51bGwpKSBhcyBQbHVnaW5EYXRhIHwgbnVsbCkgPz8ge30sXHJcbiAgICApO1xyXG4gICAgdGhpcy5hcHBseUJvZHlBdHRycygpO1xyXG4gICAgLy8g57O757uf44CM5YeP5bCR5Yqo5pWI44CN5byA5YWz5Y+Y5YyW5pe25Yi35pawIGJvZHkg5qGj5L2N77yIZWZmZWN0aXZlTW90aW9uIOS8muaMiSByZWR1Y2Ug6JC95YiwIG9mZu+8iVxyXG4gICAgaWYgKHR5cGVvZiB3aW5kb3cgIT09ICd1bmRlZmluZWQnICYmIHR5cGVvZiB3aW5kb3cubWF0Y2hNZWRpYSA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICB0aGlzLm1vdGlvblF1ZXJ5ID0gd2luZG93Lm1hdGNoTWVkaWEoJyhwcmVmZXJzLXJlZHVjZWQtbW90aW9uOiByZWR1Y2UpJyk7XHJcbiAgICAgIHRoaXMubW90aW9uUXVlcnkuYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbk1vdGlvbkNoYW5nZSk7XHJcbiAgICB9XHJcblxyXG4gICAgLy8g5LiK5LiA5qyh5ZCv55SoL+eDremHjei9veWPr+iDveeVmeS4i+ayoeaUtuWbnueahOa1ruWxgu+8iOaPkuS7tuiiq+emgeeUqOaXtuinhuWbvui/mOWcqOOAgWRpc3Bvc2Ug5rKh6L2u5Yiw77yJ77yaXHJcbiAgICAvLyDlhYjmioroh6rlt7HlrrbnmoTmrovnlZkgRE9NIOaUtuW5suWHgO+8jOWQpuWImeS8muWHuueOsOS4pOS7vemdouadv+WPoOWcqOS4gOi1t1xyXG4gICAgdGhpcy5zY3J1YlN0YWxlRG9tKCk7XHJcblxyXG4gICAgdGhpcy5yZWdpc3RlckNvbXBhbmlvbnMoKTtcclxuICAgIHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcclxuICAgIHRoaXMubG9hZEN1c3RvbUVudHJpZXMoKTtcclxuXHJcbiAgICB0aGlzLnZhdWx0SW5kZXggPSBuZXcgVmF1bHRJbmRleCh0aGlzLmFwcCk7XHJcbiAgICAvLyDlupPlhoXlop4gLyDliKAgLyDmlLnlkI3lkI7nva7ohI/vvJrkuIvmrKHmkJzntKLmiJblj5bot6/lvoTml7bph43lu7rvvIzkuI3lnKjkuovku7bph4zlkIzmraXmiavnm5hcclxuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC52YXVsdC5vbignY3JlYXRlJywgKCkgPT4gdGhpcy52YXVsdEluZGV4LmludmFsaWRhdGUoKSkpO1xyXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdkZWxldGUnLCAoKSA9PiB0aGlzLnZhdWx0SW5kZXguaW52YWxpZGF0ZSgpKSk7XHJcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ3JlbmFtZScsICgpID0+IHRoaXMudmF1bHRJbmRleC5pbnZhbGlkYXRlKCkpKTtcclxuXHJcbiAgICBmb3IgKGNvbnN0IGNvcHkgb2YgdGhpcy5kYXRhLmNvcGllcyB8fCBbXSkgdGhpcy5jcmVhdGVSdW50aW1lKGNvcHkpO1xyXG4gICAgdGhpcy5hY3RpdmVJZCA9IHRoaXMuZGF0YS5hY3RpdmUgJiYgdGhpcy5jb3BpZXMuaGFzKHRoaXMuZGF0YS5hY3RpdmUpXHJcbiAgICAgID8gdGhpcy5kYXRhLmFjdGl2ZVxyXG4gICAgICA6ICh0aGlzLmNvcGllcy5rZXlzKCkubmV4dCgpLnZhbHVlIHx8ICdtYWluJyk7XHJcblxyXG4gICAgLy8g5biD5bGA5bCx57uq5ZCO5YaN5omr5LiA5qyh77ya5Yir55qE5o+S5Lu25Y+v6IO95q+U5pys5o+S5Lu25pmaIG9ubG9hZO+8jOmCo+aXtuWRveS7pOihqOi/mOayoemTuua7oVxyXG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4ge1xyXG4gICAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XHJcbiAgICAgIHRoaXMucmVuZGVyQWxsKCk7XHJcbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQmVoYXZpb3IodHJ1ZSk7XHJcbiAgICB9KTtcclxuXHJcbiAgICB0aGlzLnJlZ2lzdGVyQ29tbWFuZHMoKTtcclxuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2FjdGl2ZS1sZWFmLWNoYW5nZScsICgpID0+IHtcclxuICAgICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgcnQuaG9zdC5vbkFjdGl2ZUxlYWZDaGFuZ2UoKTtcclxuICAgIH0pKTtcclxuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2ZpbGUtbWVudScsIChtZW51LCBmaWxlKSA9PiB7XHJcbiAgICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHJldHVybjtcclxuICAgICAgbWVudS5hZGRJdGVtKChpdGVtKSA9PiBpdGVtXHJcbiAgICAgICAgLnNldFRpdGxlKCfmt7vliqDliLAgYnogaG9tZScpXHJcbiAgICAgICAgLnNldEljb24oJ2xheW91dC1ncmlkJylcclxuICAgICAgICAub25DbGljaygoKSA9PiB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlbkFkZEZvclBhdGgoZmlsZS5wYXRoKSkpO1xyXG4gICAgfSkpO1xyXG5cclxuICAgIHRoaXMuaW5zdGFsbEJyaWRnZSgpO1xyXG5cclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIGF3YWl0IHJ0Lmhvc3QucmVzdG9yZSgpO1xyXG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5riF5o6J5LiK5LiA6L2u5o+S5Lu25a6e5L6L55WZ5ZyoIERPTSDph4znmoTlpJblo7PvvIjmta7lsYLjgIHnvKnnlaXop6blj5HnianjgIHokL3ngrnlsYLjgIHkuLTml7bnsbvvvIkgKi9cclxuICBwcml2YXRlIHNjcnViU3RhbGVEb20oKTogdm9pZCB7XHJcbiAgICBjb25zdCBqdW5rID0gW1xyXG4gICAgICAnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInLCAnLmJ6LWhvbWUtcG9wLWxheWVyJywgJy5iei1ob21lLWJvdHRvbScsICcuYnotaG9tZS1pc2xhbmQnLFxyXG4gICAgICAnLmJ6LWhvbWUtZWRnZScsICcuYnotaG9tZS1zdGF0dXNiYXInLCAnLmJ6LWhvbWUtcmliYm9uJywgJy5iei1ob21lLWhlYWRlci1hY3Rpb24nLFxyXG4gICAgICAnLmJ6LWhvbWUtZHJvcC16b25lJywgJy5iei1ob21lLWRyb3AtaGludCcsICcuYnotaG9tZS1kcm9wLXdhc2gnLCAnLmJ6LWhvbWUtbW90aW9uLWdob3N0JyxcclxuICAgICAgJy5iei1ob21lLWhvc3QnLFxyXG4gICAgXTtcclxuICAgIGZvciAoY29uc3Qgc2VsIG9mIGp1bmspIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoc2VsKS5mb3JFYWNoKChlbCkgPT4gZWwucmVtb3ZlKCkpO1xyXG4gICAgY29uc3QgY2xhc3NlcyA9IFsnYnotaG9tZS1zcG90JywgJ2J6LWhvbWUtdGFiLWdsb3cnLCAnYnotaG9tZS12aWV3LWNvbnRlbnQtLXRhYicsXHJcbiAgICAgICdiei1ob21lLXZpZXctY29udGVudC0tc2lkZScsICdiei1ob21lLWhvc3QtLWRyYWctZ2hvc3QnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycsXHJcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLWJvdHRvbScsICdiei1ob21lLXRyaWdnZXItZW50ZXItLWlzbGFuZCcsXHJcbiAgICAgICdiei1ob21lLXRyaWdnZXItZW50ZXItLWVkZ2UtbGVmdCcsICdiei1ob21lLXRyaWdnZXItZW50ZXItLWVkZ2UtcmlnaHQnLFxyXG4gICAgICAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1yaWJib24nLCAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1zdGF0dXNiYXInLFxyXG4gICAgICAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1oZWFkZXInXTtcclxuICAgIGZvciAoY29uc3QgY2xzIG9mIGNsYXNzZXMpIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoYC4ke2Nsc31gKS5mb3JFYWNoKChlbCkgPT4gZWwuY2xhc3NMaXN0LnJlbW92ZShjbHMpKTtcclxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy53b3Jrc3BhY2UtbGVhZi1jb250ZW50W2RhdGEtdHlwZV49XCJiei1ob21lLXZpZXdcIl0nKS5mb3JFYWNoKChlbCkgPT4gZWwucmVtb3ZlQXR0cmlidXRlKCdkYXRhLXR5cGUnKSk7XHJcbiAgfVxyXG5cclxuICBvbnVubG9hZCgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLm1vdGlvblF1ZXJ5KSB7XHJcbiAgICAgIHRoaXMubW90aW9uUXVlcnkucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbk1vdGlvbkNoYW5nZSk7XHJcbiAgICAgIHRoaXMubW90aW9uUXVlcnkgPSBudWxsO1xyXG4gICAgfVxyXG4gICAgaWYgKCh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV0pIHtcclxuICAgICAgZGVsZXRlICh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV07XHJcbiAgICB9XHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5ob3N0LmRpc3Bvc2UoKTtcclxuICAgIHRoaXMuZmx1c2hEYXRhKCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWJr+acrCAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHZpZXdUeXBlT2YoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGhvbWVWaWV3VHlwZShjb3B5SWQpO1xyXG4gIH1cclxuXHJcbiAgZ2V0Q29weURhdGEoY29weUlkOiBzdHJpbmcpOiBDb3B5RGF0YSB7XHJcbiAgICByZXR1cm4gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk/LmRhdGFcclxuICAgICAgPz8gKHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pLmZpbmQoKGMpID0+IGMuaWQgPT09IGNvcHlJZClcclxuICAgICAgPz8geyBpZDogY29weUlkLCBuYW1lOiAn5Li76Z2i5p2/JyB9O1xyXG4gIH1cclxuXHJcbiAgY29weU5hbWUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIHRoaXMuZ2V0Q29weURhdGEoY29weUlkKS5uYW1lO1xyXG4gIH1cclxuXHJcbiAgYWN0aXZlUnVudGltZSgpOiBDb3B5UnVudGltZSB8IG51bGwge1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQodGhpcy5hY3RpdmVJZCk7XHJcbiAgICBpZiAocnQpIHJldHVybiBydDtcclxuICAgIGNvbnN0IGZpcnN0ID0gdGhpcy5jb3BpZXMudmFsdWVzKCkubmV4dCgpO1xyXG4gICAgcmV0dXJuIGZpcnN0LmRvbmUgPyBudWxsIDogZmlyc3QudmFsdWU7XHJcbiAgfVxyXG5cclxuICBzZXRBY3RpdmVDb3B5KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuY29waWVzLmhhcyhjb3B5SWQpIHx8IHRoaXMuYWN0aXZlSWQgPT09IGNvcHlJZCkgcmV0dXJuO1xyXG4gICAgdGhpcy5hY3RpdmVJZCA9IGNvcHlJZDtcclxuICAgIHRoaXMuZGF0YS5hY3RpdmUgPSBjb3B5SWQ7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi/meS7veWJr+acrOWunumZheaYvuekuueahOWFpeWPo++8muWFqOWxgOazqOWGjOihqOWHj+WOu+acrOWJr+acrOmakOiXj+eahCBpZCAqL1xyXG4gIGVudHJpZXNGb3IoY29weUlkOiBzdHJpbmcpOiBCekhvbWVFbnRyeVtdIHtcclxuICAgIGNvbnN0IGhpZGRlbiA9IG5ldyBTZXQodGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLmhpZGRlbiB8fCBbXSk7XHJcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5yZWdpc3RyeS5saXN0KCkuZmlsdGVyKChlKSA9PiAhaGlkZGVuLmhhcyhlLmlkKSk7XHJcbiAgICBjb25zdCBvcmRlciA9IHRoaXMuZGF0YS5lbnRyeU9yZGVyIHx8IFtdO1xyXG4gICAgaWYgKCFvcmRlci5sZW5ndGgpIHJldHVybiBsaXN0O1xyXG4gICAgY29uc3QgcmFuayA9IG5ldyBNYXAob3JkZXIubWFwKChpZCwgaSkgPT4gW2lkLCBpXSkpO1xyXG4gICAgLy8g56iz5a6a5o6S5bqP77ya55So5oi35o6S6L+H55qE5oyJ55So5oi36aG65bqP77yM5rKh5o6S6L+H55qE5L+d5oyB5Y6fIG9yZGVy77yI5paw6KOF55qE5YWl5Y+j6JC95Zyo5pyr5bC+77yJXHJcbiAgICByZXR1cm4gbGlzdC5zb3J0KChhLCBiKSA9PiAocmFuay5nZXQoYS5pZCkgPz8gTnVtYmVyLk1BWF9TQUZFX0lOVEVHRVIpXHJcbiAgICAgIC0gKHJhbmsuZ2V0KGIuaWQpID8/IE51bWJlci5NQVhfU0FGRV9JTlRFR0VSKSk7XHJcbiAgfVxyXG5cclxuICAvKiog6K6+572u6aG144CM5YWl5Y+j44CN5ouW5Yqo5o6S5bqP5ZCO5YaZ5Zue77yb5YWo5bGA55Sf5pWI77yM5omA5pyJ5Ymv5pys55qE5YWl5Y+j5YiX5ZCM5q2l6YeN55S7ICovXHJcbiAgc2V0RW50cnlPcmRlcihpZHM6IHN0cmluZ1tdKTogdm9pZCB7XHJcbiAgICBjb25zdCBuZXh0ID0gWy4uLm5ldyBTZXQoaWRzLmZpbHRlcigoaWQpID0+IHR5cGVvZiBpZCA9PT0gJ3N0cmluZycgJiYgaWQpKV07XHJcbiAgICBjb25zdCBwcmV2ID0gdGhpcy5kYXRhLmVudHJ5T3JkZXIgfHwgW107XHJcbiAgICBpZiAobmV4dC5sZW5ndGggPT09IHByZXYubGVuZ3RoICYmIG5leHQuZXZlcnkoKGlkLCBpKSA9PiBpZCA9PT0gcHJldltpXSkpIHJldHVybjtcclxuICAgIHRoaXMuZGF0YS5lbnRyeU9yZGVyID0gbmV4dDtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICBwYXRjaENvcHkoY29weUlkOiBzdHJpbmcsIHBhdGNoOiBQYXJ0aWFsPENvcHlEYXRhPik6IHZvaWQge1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcclxuICAgIGlmICghcnQpIHJldHVybjtcclxuICAgIE9iamVjdC5hc3NpZ24ocnQuZGF0YSwgcGF0Y2gpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlj7PmoI/lvaLmgIHkuIvmi4nvvJrnm7TmjqXov4Hnp7vliLDnm67moIflvaLmgIEgKi9cclxuICBwbGFjZUNvcHkoY29weUlkOiBzdHJpbmcsIGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICB2b2lkIHRoaXMuY29waWVzLmdldChjb3B5SWQpPy5ob3N0LnBsYWNlKGtpbmQpO1xyXG4gIH1cclxuXHJcbiAgc2V0Q29weUVudHJ5SGlkZGVuKGNvcHlJZDogc3RyaW5nLCBlbnRyeUlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcclxuICAgIGlmICghcnQpIHJldHVybjtcclxuICAgIGNvbnN0IHNldCA9IG5ldyBTZXQocnQuZGF0YS5oaWRkZW4gfHwgW10pO1xyXG4gICAgaWYgKGhpZGRlbikgc2V0LmFkZChlbnRyeUlkKTtcclxuICAgIGVsc2Ugc2V0LmRlbGV0ZShlbnRyeUlkKTtcclxuICAgIHJ0LmRhdGEuaGlkZGVuID0gWy4uLnNldF07XHJcbiAgICB0aGlzLnJlZnJlc2hFbnRyaWVzKCk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgaXNDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuICh0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkuaGlkZGVuIHx8IFtdKS5pbmNsdWRlcyhlbnRyeUlkKTtcclxuICB9XHJcblxyXG4gIHJlc2V0Q29weUVudHJpZXMoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XHJcbiAgICBpZiAoIXJ0KSByZXR1cm47XHJcbiAgICBydC5kYXRhLmhpZGRlbiA9IFtdO1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIHNldENvcHlOYW1lKGNvcHlJZDogc3RyaW5nLCBuYW1lOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XHJcbiAgICBjb25zdCBuZXh0ID0gbmFtZS50cmltKCk7XHJcbiAgICBpZiAoIXJ0IHx8ICFuZXh0KSByZXR1cm47XHJcbiAgICBydC5kYXRhLm5hbWUgPSBuZXh0O1xyXG4gICAgcnQucGFuZWwuc2V0Q29weU5hbWUobmV4dCk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWkjeWItuS4gOS7ve+8muWFpeWPo+aYvumakOi3n+edgOa6kOWJr+acrO+8jOiQveWcqOa1rueql++8jOS9jee9rumUmeW8gOS4gOeCuSAqL1xyXG4gIGR1cGxpY2F0ZUNvcHkoc291cmNlSWQ6IHN0cmluZyk6IENvcHlSdW50aW1lIHwgbnVsbCB7XHJcbiAgICBjb25zdCBzcmMgPSB0aGlzLmNvcGllcy5nZXQoc291cmNlSWQpO1xyXG4gICAgaWYgKCFzcmMpIHJldHVybiBudWxsO1xyXG4gICAgY29uc3QgaWQgPSB0aGlzLm5ld0NvcHlJZCgpO1xyXG4gICAgbGV0IGZsb2F0OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcclxuICAgIGlmIChzcmMuZGF0YS5mbG9hdCkgZmxvYXQgPSB7IHg6IHNyYy5kYXRhLmZsb2F0LnggKyAyOCwgeTogc3JjLmRhdGEuZmxvYXQueSArIDI4IH07XHJcbiAgICBlbHNlIGlmIChzcmMuZGF0YS5raW5kID09PSAnZmxvYXQnKSB7XHJcbiAgICAgIC8vIOa6kOWJr+acrOS7juayoeaLlui/h++8muaMieWug+W9k+WJjeWxheS4reeahOWunumZheS9jee9rumUmeW8gO+8jOWIq+iuqeS4pOS7veWujOWFqOWPoOS9j1xyXG4gICAgICBjb25zdCByZWN0ID0gc3JjLnBhbmVsLmdldCgpPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgICAgaWYgKHJlY3QpIGZsb2F0ID0geyB4OiByZWN0LnggKyAyOCwgeTogcmVjdC55ICsgMjggfTtcclxuICAgIH1cclxuICAgIC8vIOOAjOS4u+mdouadvyDlia/mnKwg5Ymv5pys44CN6L+Z56eN5Y+g6K+N5rKh5pyJ5L+h5oGv6YeP77ya5Y675o6J5bC+6YOo5Ymv5pys5qCH6K6w77yM55So57yW5Y+36YCS5aKeXHJcbiAgICBjb25zdCBiYXNlID0gc3JjLmRhdGEubmFtZS5yZXBsYWNlKC9cXHMq5Ymv5pysKFxccytcXGQrKT8kLywgJycpIHx8IHNyYy5kYXRhLm5hbWU7XHJcbiAgICBjb25zdCBjb3B5OiBDb3B5RGF0YSA9IHtcclxuICAgICAgaWQsXHJcbiAgICAgIG5hbWU6IHRoaXMudW5pcXVlTmFtZShgJHtiYXNlfSDlia/mnKxgKSxcclxuICAgICAga2luZDogJ2Zsb2F0JyxcclxuICAgICAgZmxvYXQsXHJcbiAgICAgIGZsb2F0U2l6ZTogc3JjLmRhdGEuZmxvYXRTaXplID8geyAuLi5zcmMuZGF0YS5mbG9hdFNpemUgfSA6IG51bGwsXHJcbiAgICAgIGhpZGRlbjogWy4uLihzcmMuZGF0YS5oaWRkZW4gfHwgW10pXSxcclxuICAgIH07XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHkpO1xyXG4gICAgdGhpcy5hY3RpdmVJZCA9IGlkO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHJ0Lmhvc3Quc2hvd0Zsb2F0KCk7XHJcbiAgICBuZXcgTm90aWNlKGDlt7LlpI3liLbkuLrjgIwke2NvcHkubmFtZX3jgI1gKTtcclxuICAgIHJldHVybiBydDtcclxuICB9XHJcblxyXG4gIC8qKiDmlrDlu7rkuIDku73nqbrlia/mnKzvvJrpu5jorqTmmL7npLrlhajpg6jlhaXlj6MgKi9cclxuICBjcmVhdGVDb3B5KCk6IENvcHlSdW50aW1lIHtcclxuICAgIGNvbnN0IGNvcHk6IENvcHlEYXRhID0ge1xyXG4gICAgICBpZDogdGhpcy5uZXdDb3B5SWQoKSxcclxuICAgICAgbmFtZTogdGhpcy51bmlxdWVOYW1lKCfpnaLmnb8nKSxcclxuICAgICAga2luZDogJ2Zsb2F0JyxcclxuICAgICAgZmxvYXQ6IG51bGwsXHJcbiAgICAgIGZsb2F0U2l6ZTogbnVsbCxcclxuICAgICAgaGlkZGVuOiBbXSxcclxuICAgIH07XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHkpO1xyXG4gICAgdGhpcy5hY3RpdmVJZCA9IGNvcHkuaWQ7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgcnQuaG9zdC5zaG93RmxvYXQoKTtcclxuICAgIHJldHVybiBydDtcclxuICB9XHJcblxyXG4gIC8qKiDlhYjokL3ov5sgZGF0YS5jb3BpZXPvvIzlho3lu7ogcnVudGltZe+8mkhvc3RNYW5hZ2VyIOaehOmAoOaXtuimgeS7juaVsOaNrumHjOaOpeS9j+S9jee9ruWSjOWwuuWvuCAqL1xyXG4gIHByaXZhdGUgY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHk6IENvcHlEYXRhKTogQ29weVJ1bnRpbWUge1xyXG4gICAgdGhpcy5kYXRhLmNvcGllcyA9IFsuLi4odGhpcy5kYXRhLmNvcGllcyB8fCBbXSksIGNvcHldO1xyXG4gICAgcmV0dXJuIHRoaXMuY3JlYXRlUnVudGltZShjb3B5KTtcclxuICB9XHJcblxyXG4gIGRlbGV0ZUNvcHkoY29weUlkOiBzdHJpbmcpOiBib29sZWFuIHtcclxuICAgIGlmICh0aGlzLmNvcGllcy5zaXplIDw9IDEpIHtcclxuICAgICAgbmV3IE5vdGljZSgn6Iez5bCR55WZ5LiA5Liq6Z2i5p2/77yM5LiN6IO95Yig6Zmk5pyA5ZCO5LiA5LiqJyk7XHJcbiAgICAgIHJldHVybiBmYWxzZTtcclxuICAgIH1cclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XHJcbiAgICBpZiAoIXJ0KSByZXR1cm4gZmFsc2U7XHJcbiAgICBydC5ob3N0LmRlc3Ryb3koKTtcclxuICAgIHRoaXMuY29waWVzLmRlbGV0ZShjb3B5SWQpO1xyXG4gICAgdGhpcy5kYXRhLmNvcGllcyA9ICh0aGlzLmRhdGEuY29waWVzIHx8IFtdKS5maWx0ZXIoKGMpID0+IGMuaWQgIT09IGNvcHlJZCk7XHJcbiAgICBpZiAodGhpcy5hY3RpdmVJZCA9PT0gY29weUlkKSB0aGlzLmFjdGl2ZUlkID0gdGhpcy5jb3BpZXMua2V5cygpLm5leHQoKS52YWx1ZSB8fCAnbWFpbic7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgbmV3IE5vdGljZShg5bey5Yig6Zmk44CMJHtydC5kYXRhLm5hbWV944CNYCk7XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgbmV3Q29weUlkKCk6IHN0cmluZyB7XHJcbiAgICBsZXQgaWQgPSBgY29weS0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfWA7XHJcbiAgICBsZXQgbiA9IDI7XHJcbiAgICB3aGlsZSAodGhpcy5jb3BpZXMuaGFzKGlkKSkgaWQgPSBgY29weS0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfS0ke24rK31gO1xyXG4gICAgcmV0dXJuIGlkO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB1bmlxdWVOYW1lKGJhc2U6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBuYW1lcyA9IG5ldyBTZXQoWy4uLnRoaXMuY29waWVzLnZhbHVlcygpXS5tYXAoKHIpID0+IHIuZGF0YS5uYW1lKSk7XHJcbiAgICBpZiAoIW5hbWVzLmhhcyhiYXNlKSkgcmV0dXJuIGJhc2U7XHJcbiAgICBsZXQgbiA9IDI7XHJcbiAgICB3aGlsZSAobmFtZXMuaGFzKGAke2Jhc2V9ICR7bn1gKSkgbiArPSAxO1xyXG4gICAgcmV0dXJuIGAke2Jhc2V9ICR7bn1gO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWJr+acrOi6q+S7veiJsueCue+8muaMieWJr+acrCBpZCDlk4jluIzlj5bosIPoibLmnb/vvIzpobrluo/lj5jljJbkuZ/kuI3mjonlm57lkIzkuIDoibIgKi9cclxuICBwcml2YXRlIGNvcHlBY2NlbnQoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgcGFsZXR0ZSA9IFsnIzZFNTZDRicsICcjMkY5RTVGJywgJyNFNjk1MUQnLCAnIzNEN0JENicsICcjQzI1NTlEJywgJyNFNjczNDEnXTtcclxuICAgIGxldCBoID0gMDtcclxuICAgIGZvciAoY29uc3QgY2ggb2YgY29weUlkKSBoID0gKGggKiAzMSArIGNoLmNoYXJDb2RlQXQoMCkpID4+PiAwO1xyXG4gICAgcmV0dXJuIHBhbGV0dGVbaCAlIHBhbGV0dGUubGVuZ3RoXTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY3JlYXRlUnVudGltZShjb3B5OiBDb3B5RGF0YSk6IENvcHlSdW50aW1lIHtcclxuICAgIGNvbnN0IHBhcGVyID0gbmV3IFBhcGVyT3ZlcmxheSh0aGlzLmFwcCwgdGhpcywgY29weS5pZCk7XHJcbiAgICBjb25zdCBwYW5lbCA9IG5ldyBQYW5lbCh7XHJcbiAgICAgIGVudHJpZXM6ICgpID0+IHRoaXMuZW50cmllc0Zvcihjb3B5LmlkKSxcclxuICAgICAgcnVuOiAoZW50cnkpID0+IHRoaXMucnVuRW50cnkoZW50cnksIGNvcHkuaWQpLFxyXG4gICAgICBiYWRnZTogKGVudHJ5KSA9PiB0aGlzLmJhZGdlT2YoZW50cnkpLFxyXG4gICAgICBkaW06IChlbnRyeSkgPT4gdGhpcy5pc0RpbShlbnRyeSksXHJcbiAgICAgIGJhZGdlS2luZDogKGVudHJ5KSA9PiB0aGlzLmJhZGdlS2luZChlbnRyeSksXHJcbiAgICAgIGJhZGdlQWN0aW9uOiAoZW50cnkpID0+IHRoaXMuYmFkZ2VBY3Rpb24oZW50cnkpLFxyXG4gICAgICBob3Q6IChlbnRyeSkgPT4gdGhpcy5ob3RPZihlbnRyeSksXHJcbiAgICAgIGR1cGxpY2F0ZTogKCkgPT4gdGhpcy5kdXBsaWNhdGVDb3B5KGNvcHkuaWQpLFxyXG4gICAgICBjbG9zZTogKCkgPT4gdGhpcy5jb3BpZXMuZ2V0KGNvcHkuaWQpPy5ob3N0LmNsb3NlKCksXHJcbiAgICAgIGFkZDogKCkgPT4gcGFwZXIub3BlbkFkZCgpLFxyXG4gICAgICBzZXR0aW5nczogKCkgPT4gcGFwZXIub3BlblNldHRpbmdzKCdnZW5lcmFsJyksXHJcbiAgICAgIHJlY2VudDogKCkgPT4gdGhpcy5yZWNlbnRGb3IoY29weS5pZCksXHJcbiAgICAgIHRpbWVsaW5lOiAoKSA9PiB0aGlzLnRpbWVsaW5lRm9yKGNvcHkuaWQpLFxyXG4gICAgICB0aW1lbGluZUxldmVsOiAoKSA9PiAodGhpcy5yZWNvcmRUaW1lbGluZSAmJiB0aGlzLmJlaGF2aW9yVGltZWxpbmUubGVuZ3RoID8gJ0wyIMK3IOWKqOS9nOe6pycgOiAnTDEgwrcg5omT5byA6K6w5b2VJyksXHJcbiAgICAgIHRpbWVsaW5lSG90OiAoKSA9PiB0aGlzLmhvdENvdW50KGNvcHkuaWQpLFxyXG4gICAgICB0aW1lbGluZUVycm9yOiAoKSA9PiB0aGlzLmJlaGF2aW9yRXJyb3IsXHJcbiAgICAgIGRlc3Ryb3k6ICgpID0+IHBhcGVyLmRpc3Bvc2UoKSxcclxuICAgICAgcXVpY2s6IChraW5kKSA9PiB0aGlzLnJ1blF1aWNrKGtpbmQpLFxyXG4gICAgICBjb3B5TmFtZTogY29weS5uYW1lLFxyXG4gICAgICBjb3B5QWNjZW50OiB0aGlzLmNvcHlBY2NlbnQoY29weS5pZCksXHJcbiAgICAgIHBsYWNlOiAoa2luZCkgPT4gdGhpcy5wbGFjZUNvcHkoY29weS5pZCwga2luZCBhcyBIb3N0S2luZCksXHJcbiAgICB9KTtcclxuICAgIGNvbnN0IGhvc3QgPSBuZXcgSG9zdE1hbmFnZXIodGhpcywgcGFuZWwsIGNvcHkuaWQpO1xyXG4gICAgY29uc3QgcnQ6IENvcHlSdW50aW1lID0geyBkYXRhOiBjb3B5LCBwYW5lbCwgaG9zdCwgcGFwZXIgfTtcclxuICAgIHRoaXMuY29waWVzLnNldChjb3B5LmlkLCBydCk7XHJcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhcclxuICAgICAgdGhpcy52aWV3VHlwZU9mKGNvcHkuaWQpLFxyXG4gICAgICAobGVhZikgPT4gbmV3IEhvbWVWaWV3KGxlYWYsIGhvc3QsIHRoaXMudmlld1R5cGVPZihjb3B5LmlkKSwgKCkgPT4gdGhpcy5jb3B5TmFtZShjb3B5LmlkKSksXHJcbiAgICApO1xyXG4gICAgcmV0dXJuIHJ0O1xyXG4gIH1cclxuXHJcbiAgLyoqIOaVtOS7vemHjeeUu++8muS4jeWPr+ingeWJr+acrOWPquagh+iEj++8jOS4i+asoSBzaG93IOaXtueUseWuv+S4u+a1geeoi+WGjeeUu++8m+S4jeWBmuWFqOmHjyBpbm5lckhUTUwg6YeN5bu6ICovXHJcbiAgcmVuZGVyQWxsKCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xyXG4gICAgICBpZiAoIXJ0Lmhvc3QuaXNWaXNpYmxlKCkpIHtcclxuICAgICAgICBydC5wYW5lbC5tYXJrRGlydHkoKTtcclxuICAgICAgICBjb250aW51ZTtcclxuICAgICAgfVxyXG4gICAgICBydC5wYW5lbC5yZW5kZXIoKTtcclxuICAgICAgcnQuaG9zdC5yZWZyZXNoQ2hyb21lKCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5Y+q5Yi35paw5Y+v6KeB5Ymv5pys55qE5YWl5Y+j5YiX77yI5rOo5YaM6KGoIC8g5pi+6ZqQIC8g6aG65bqPIC8g5b6956ug54q25oCB5Y+Y5YyW77yJICovXHJcbiAgcHJpdmF0ZSByZWZyZXNoRW50cmllcygpOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcclxuICAgICAgaWYgKCFydC5ob3N0LmlzVmlzaWJsZSgpKSB7IHJ0LnBhbmVsLm1hcmtEaXJ0eSgpOyBjb250aW51ZTsgfVxyXG4gICAgICBydC5wYW5lbC5yZW5kZXJFbnRyaWVzKCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5Y+q5Yi35paw5Y+v6KeB5Ymv5pys55qE5pe26Ze057q/77yI6KGM5Li65rWBIC8g5omT5byA6K6w5b2VIC8g5ZGo5Y6G562b6YCJ5Y+Y5YyW77yJICovXHJcbiAgcHJpdmF0ZSByZWZyZXNoVGltZWxpbmUoKTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSB7XHJcbiAgICAgIGlmICghcnQuaG9zdC5pc1Zpc2libGUoKSkgeyBydC5wYW5lbC5tYXJrRGlydHkoKTsgY29udGludWU7IH1cclxuICAgICAgcnQucGFuZWwucmVuZGVyVGltZWxpbmUoKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qKiDlj6rliLfmlrDlj6/op4Hlia/mnKznmoQgbWV0YSDooYzkuI4gbGl2ZSBkb3TvvIjliqjpnZnorqHmlbAgLyDor7vlj5bnirbmgIHlj5jljJbvvIkgKi9cclxuICBwcml2YXRlIHJlZnJlc2hNZXRhKCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xyXG4gICAgICBpZiAoIXJ0Lmhvc3QuaXNWaXNpYmxlKCkpIHsgcnQucGFuZWwubWFya0RpcnR5KCk7IGNvbnRpbnVlOyB9XHJcbiAgICAgIHJ0LnBhbmVsLnJlbmRlck1ldGEoKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5omn6KGMIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgYXN5bmMgcnVuRW50cnkoZW50cnk6IEJ6SG9tZUVudHJ5LCBjb3B5SWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgdGhpcy5zZXRBY3RpdmVDb3B5KGNvcHlJZCk7XHJcbiAgICB0aGlzLnB1c2hSZWNlbnQoZW50cnkuaWQpO1xyXG4gICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIGlmIChlbnRyeS5ydW4pIHtcclxuICAgICAgYXdhaXQgZW50cnkucnVuKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IHRhcmdldCA9IHRhcmdldE9mKGVudHJ5KTtcclxuICAgIGlmICghdGFyZ2V0KSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3msqHmnInphY3nva7miafooYznm67moIdgKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnY29tbWFuZCcpIHtcclxuICAgICAgaWYgKCF0YXJnZXQuY29tbWFuZCkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3nvLrlsJHlkb3ku6RgKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgdHJ5IHtcclxuICAgICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcclxuICAgICAgICAgIGNvbW1hbmRzOiB7IGV4ZWN1dGVDb21tYW5kQnlJZDogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfTtcclxuICAgICAgICB9KS5jb21tYW5kcztcclxuICAgICAgICBjb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQodGFyZ2V0LmNvbW1hbmQpO1xyXG4gICAgICB9IGNhdGNoIChlKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZShg5omn6KGM44CMJHtlbnRyeS5uYW1lfeOAjeWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcclxuICAgICAgfVxyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdsaW5rJykge1xyXG4gICAgICBhd2FpdCB0aGlzLm9wZW5FeHRlcm5hbCh0YXJnZXQudXJsIHx8ICcnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnc2NyaXB0Jykge1xyXG4gICAgICBhd2FpdCB0aGlzLnJ1blNjcmlwdChlbnRyeSwgdGFyZ2V0KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgYXdhaXQgdGhpcy5vcGVuVmF1bHRUYXJnZXQoZW50cnksIHRhcmdldCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIG9wZW5WYXVsdFRhcmdldChlbnRyeTogQnpIb21lRW50cnksIHRhcmdldDogRW50cnlUYXJnZXQpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IHBhdGggPSB0YXJnZXQucGF0aCB8fCAnJztcclxuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XHJcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoYOaJvuS4jeWIsOaWh+S7tu+8miR7cGF0aCB8fCAn77yI56m66Lev5b6E77yJJ31gKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKFJFQURFUl9FWFRFTlNJT05TLmhhcyhmaWxlLmV4dGVuc2lvbi50b0xvd2VyQ2FzZSgpKSkge1xyXG4gICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCB0aGlzLm9wZW5Cb29rV2l0aFJlYWRlcihwYXRoKTtcclxuICAgICAgaWYgKHJlc3VsdCA9PT0gJ29wZW5lZCcpIHJldHVybjtcclxuICAgICAgaWYgKHJlc3VsdCA9PT0gJ25vLXJlYWRlcicpIHtcclxuICAgICAgICBuZXcgTm90aWNlKGDmiZPlvIDjgIwke2ZpbGUubmFtZX3jgI3pnIDopoHlronoo4XlubblkK/nlKggYnogUmVhZGVyYCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGlmIChyZXN1bHQgPT09ICdub3QtaW5kZXhlZCcpIHtcclxuICAgICAgICBuZXcgTm90aWNlKGBieiBSZWFkZXIg6L+Y5rKh5pS25b2V44CMJHtmaWxlLm5hbWV944CN77yM6K+35YWI5ZyoIFJlYWRlciDkuabmnrbkuK3lr7zlhaVgKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgLyog5Lmm57G75paH5Lu25Y+q5Lqk57uZIFJlYWRlcu+8muWksei0peaXtuS4jeWGjeiuqSBPYnNpZGlhbiDljrvlvIDkuozov5vliLbvvIzpgb/lhY3miZPlvIDkuIDloIbkubHnoIEgKi9cclxuICAgICAgbmV3IE5vdGljZShgYnogUmVhZGVyIOaJk+W8gOOAjCR7ZmlsZS5uYW1lfeOAjeWksei0pe+8jOivt+WIsCBSZWFkZXIg6YeM6YeN6K+V5oiW5qOA5p+l5paH5Lu2YCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIC8vIOinhumikeS4jei/myBPYnNpZGlhbiDmoIfnrb7pobXvvJrkuqTns7vnu5/pu5jorqTmkq3mlL7lmajvvIzlpLHotKXlho3lm57pgIAgRWxlY3Ryb24gc2hlbGxcclxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ3ZpZGVvJykge1xyXG4gICAgICBhd2FpdCB0aGlzLm9wZW5XaXRoRGVmYXVsdFBsYXllcihmaWxlKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3QgbGVhZiA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcclxuICAgICAgYXdhaXQgbGVhZi5vcGVuRmlsZShmaWxlKTtcclxuICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgY29uc3QgZmFsbGJhY2sgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgICAgb3BlbldpdGhEZWZhdWx0QXBwPzogKHBhdGg6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XHJcbiAgICAgIH0pLm9wZW5XaXRoRGVmYXVsdEFwcDtcclxuICAgICAgaWYgKHR5cGVvZiBmYWxsYmFjayA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICAgIHRyeSB7XHJcbiAgICAgICAgICBhd2FpdCBmYWxsYmFjay5jYWxsKHRoaXMuYXBwLCBwYXRoKTtcclxuICAgICAgICAgIHJldHVybjtcclxuICAgICAgICB9IGNhdGNoIHtcclxuICAgICAgICAgIC8qIOiQveWIsOS4i+mdoue7n+S4gOaPkOekuiAqL1xyXG4gICAgICAgIH1cclxuICAgICAgfVxyXG4gICAgICBuZXcgTm90aWNlKGDmiZPlvIDjgIwke2VudHJ5Lm5hbWV944CN5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOinhumikei1sOezu+e7n+m7mOiupOaSreaUvuWZqO+8muWFiCBPYnNpZGlhbiDnmoQgb3BlbldpdGhEZWZhdWx0QXBw77yM5aSx6LSl5Zue6YCAIEVsZWN0cm9uIHNoZWxsLm9wZW5QYXRoICovXHJcbiAgcHJpdmF0ZSBhc3luYyBvcGVuV2l0aERlZmF1bHRQbGF5ZXIoZmlsZTogVEZpbGUpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IGZhbGxiYWNrID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xyXG4gICAgICBvcGVuV2l0aERlZmF1bHRBcHA/OiAocGF0aDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcclxuICAgIH0pLm9wZW5XaXRoRGVmYXVsdEFwcDtcclxuICAgIGlmICh0eXBlb2YgZmFsbGJhY2sgPT09ICdmdW5jdGlvbicpIHtcclxuICAgICAgdHJ5IHtcclxuICAgICAgICBhd2FpdCBmYWxsYmFjay5jYWxsKHRoaXMuYXBwLCBmaWxlLnBhdGgpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfSBjYXRjaCB7XHJcbiAgICAgICAgLyog6JC95Yiw5LiL6Z2iIHNoZWxsIOWbnumAgCAqL1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICBjb25zdCByZXEgPSAod2luZG93IGFzIHVua25vd24gYXMgeyByZXF1aXJlPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSkucmVxdWlyZTtcclxuICAgIGNvbnN0IHNoZWxsID0gcmVxPy4oJ2VsZWN0cm9uJykgYXMgeyBzaGVsbD86IHsgb3BlblBhdGg/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZz4gfSB9IHwgdW5kZWZpbmVkO1xyXG4gICAgaWYgKHNoZWxsPy5zaGVsbD8ub3BlblBhdGgpIHtcclxuICAgICAgdHJ5IHtcclxuICAgICAgICBjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHsgZ2V0RnVsbFBhdGg/OiAocDogc3RyaW5nKSA9PiBzdHJpbmcgfTtcclxuICAgICAgICBjb25zdCBmdWxsID0gYWRhcHRlci5nZXRGdWxsUGF0aCA/IGFkYXB0ZXIuZ2V0RnVsbFBhdGgoZmlsZS5wYXRoKSA6IGZpbGUucGF0aDtcclxuICAgICAgICBjb25zdCBlcnIgPSBhd2FpdCBzaGVsbC5zaGVsbC5vcGVuUGF0aChmdWxsKTtcclxuICAgICAgICBpZiAoIWVycikgcmV0dXJuO1xyXG4gICAgICB9IGNhdGNoIHtcclxuICAgICAgICAvKiDokL3liLDnu5/kuIDmj5DnpLogKi9cclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgbmV3IE5vdGljZShg5omT5byA44CMJHtmaWxlLm5hbWV944CN5aSx6LSl77ya5pyq5om+5Yiw5Y+v55So55qE6buY6K6k5pKt5pS+5ZmoYCk7XHJcbiAgfVxyXG5cclxuICAvKipcclxuICAgKiDmiorkuabkuqTnu5kgYnogUmVhZGVy77ya5YWI5p+l5Lmm5p6277yM5p+l5LiN5Yiw5bCx55m76K6w5LiA5qyh5YaN5p+l44CCXHJcbiAgICog6L+U5Zue5YW35L2T5Y6f5Zug77yM6K6p6LCD55So5pa55Yaz5a6a5piv5o+Q56S65a6J6KOF44CB5o+Q56S65a+85YWl77yM6L+Y5piv6LWw5pmu6YCa5omT5byA44CCXHJcbiAgICovXHJcbiAgcHJpdmF0ZSBhc3luYyBvcGVuQm9va1dpdGhSZWFkZXIoXHJcbiAgICBwYXRoOiBzdHJpbmcsXHJcbiAgKTogUHJvbWlzZTwnb3BlbmVkJyB8ICduby1yZWFkZXInIHwgJ25vdC1pbmRleGVkJyB8ICdmYWlsZWQnPiB7XHJcbiAgICBjb25zdCBwbHVnaW5zID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xyXG4gICAgICBwbHVnaW5zPzogeyBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgQnpSZWFkZXJQbHVnaW5MaWtlIHwgdW5kZWZpbmVkPiB9O1xyXG4gICAgfSkucGx1Z2lucz8ucGx1Z2lucztcclxuICAgIGNvbnN0IHJlYWRlciA9IHBsdWdpbnM/LlsnYnotcmVhZGVyJ107XHJcbiAgICBpZiAoIXJlYWRlcikgcmV0dXJuICduby1yZWFkZXInO1xyXG4gICAgdHJ5IHtcclxuICAgICAgbGV0IGJvb2sgPSByZWFkZXIucmVwbz8uYnlQYXRoPy4ocGF0aCk7XHJcbiAgICAgIGlmICghYm9vayAmJiB0eXBlb2YgcmVhZGVyLmFkZFBhdGhzVG9TaGVsZiA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICAgIGF3YWl0IHJlYWRlci5hZGRQYXRoc1RvU2hlbGYoW3BhdGhdKTtcclxuICAgICAgICBib29rID0gcmVhZGVyLnJlcG8/LmJ5UGF0aD8uKHBhdGgpO1xyXG4gICAgICB9XHJcbiAgICAgIGlmICghYm9vayB8fCB0eXBlb2YgcmVhZGVyLm9wZW5Cb29rICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gJ25vdC1pbmRleGVkJztcclxuICAgICAgYXdhaXQgcmVhZGVyLm9wZW5Cb29rKGJvb2spO1xyXG4gICAgICByZXR1cm4gJ29wZW5lZCc7XHJcbiAgICB9IGNhdGNoIChlKSB7XHJcbiAgICAgIGNvbnNvbGUud2FybignW2J6LWhvbWVdIGJ6IFJlYWRlciDmiZPlvIDlpLHotKXvvJonLCBwYXRoLCBlKTtcclxuICAgICAgcmV0dXJuICdmYWlsZWQnO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhc3luYyBvcGVuRXh0ZXJuYWwocmF3OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IHVybCA9IHJhdy50cmltKCk7XHJcbiAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKHVybCkpIHtcclxuICAgICAgbmV3IE5vdGljZSgn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0byDpk77mjqUnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgcmVxID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgcmVxdWlyZT86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0pLnJlcXVpcmU7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBlbGVjdHJvbiA9IHJlcT8uKCdlbGVjdHJvbicpIGFzIHsgc2hlbGw/OiB7IG9wZW5FeHRlcm5hbD86ICh1OiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSB9IHwgdW5kZWZpbmVkO1xyXG4gICAgICBpZiAoZWxlY3Ryb24/LnNoZWxsPy5vcGVuRXh0ZXJuYWwpIHtcclxuICAgICAgICBhd2FpdCBlbGVjdHJvbi5zaGVsbC5vcGVuRXh0ZXJuYWwodXJsKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDmoYzpnaLnq6/mi7/kuI3liLAgZWxlY3Ryb24g5bCx6YCA5ZueIHdpbmRvdy5vcGVuICovXHJcbiAgICB9XHJcbiAgICB3aW5kb3cub3Blbih1cmwsICdfYmxhbmsnKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgcnVuU2NyaXB0KGVudHJ5OiBCekhvbWVFbnRyeSwgdGFyZ2V0OiBFbnRyeVRhcmdldCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3QgcGF0aCA9IHRhcmdldC5wYXRoIHx8ICcnO1xyXG4gICAgaWYgKCFwYXRoLnRvTG93ZXJDYXNlKCkuZW5kc1dpdGgoJy5qcycpKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoJ+iEmuacrOWFpeWPo+WPquaJp+ihjCAuanMg5paH5Lu2Jyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XHJcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoYOaJvuS4jeWIsOiEmuacrO+8miR7cGF0aH1gKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRoaXMuZGF0YS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2UgJiYgIXRoaXMuc2NyaXB0Q29uZmlybWVkKSB7XHJcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgdGhpcy5jb25maXJtU2NyaXB0KGVudHJ5Lm5hbWUsIHBhdGgpO1xyXG4gICAgICBpZiAoIW9rKSByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCByZXEgPSAod2luZG93IGFzIHVua25vd24gYXMgeyByZXF1aXJlPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSkucmVxdWlyZTtcclxuICAgIGlmICh0eXBlb2YgcmVxICE9PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoJ+W9k+WJjeeOr+Wig+S4jeaUr+aMgeaJp+ihjOiEmuacrO+8iOmcgOimgeahjOmdouerr++8iScpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBzb3VyY2UgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5yZWFkKGZpbGUpO1xyXG4gICAgICBjb25zdCBydW5uZXIgPSBuZXcgRnVuY3Rpb24oXHJcbiAgICAgICAgJ2FwcCcsXHJcbiAgICAgICAgJ2VudHJ5JyxcclxuICAgICAgICAncmVxdWlyZScsXHJcbiAgICAgICAgYFwidXNlIHN0cmljdFwiO1xcbnJldHVybiAoYXN5bmMgKCkgPT4ge1xcbiR7c291cmNlfVxcbn0pKCk7YCxcclxuICAgICAgKTtcclxuICAgICAgYXdhaXQgcnVubmVyLmNhbGwodGhpcywgdGhpcy5hcHAsIGVudHJ5LCByZXEpO1xyXG4gICAgICBuZXcgTm90aWNlKGDohJrmnKzlt7LmiafooYzvvJoke2VudHJ5Lm5hbWV9YCk7XHJcbiAgICB9IGNhdGNoIChlKSB7XHJcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDohJrmnKzmiafooYzlpLHotKUnLCBlKTtcclxuICAgICAgbmV3IE5vdGljZShg6ISa5pys5omn6KGM5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjb25maXJtU2NyaXB0KG5hbWU6IHN0cmluZywgcGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XHJcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcclxuICAgICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcclxuICAgICAgY29uc3QgZmluaXNoID0gKG9rOiBib29sZWFuKSA9PiB7XHJcbiAgICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcclxuICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcclxuICAgICAgICByZXNvbHZlKG9rKTtcclxuICAgICAgfTtcclxuICAgICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xyXG4gICAgICAgIHRpdGxlOiAn5omn6KGM5bqT5YaF6ISa5pysJyxcclxuICAgICAgICBib2R5OiBg44CMJHtuYW1lfeOAjeS8muaJp+ihjCAke3BhdGh9IOmHjOeahCBKYXZhU2NyaXB044CC6ISa5pys6IO96K+75YaZ5pys5py65paH5Lu244CB6LCD55SoIE9ic2lkaWFuIEFQSe+8jGBcclxuICAgICAgICAgICsgJ+WPqui/kOihjOS9oOS/oeS7u+eahOiEmuacrOOAgicsXHJcbiAgICAgICAgY3RhOiAn5omn6KGMJyxcclxuICAgICAgICBvbkNvbmZpcm06ICgpID0+IGZpbmlzaCh0cnVlKSxcclxuICAgICAgICBvbkNhbmNlbDogKCkgPT4gZmluaXNoKGZhbHNlKSxcclxuICAgICAgfSkub3BlbigpO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOaJi+WKqOWGheWuueWFpeWPoyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIGFkZEVudHJ5RnJvbUZvcm0oZm9ybToge1xyXG4gICAgbmFtZTogc3RyaW5nO1xyXG4gICAga2luZDogRW50cnlUYXJnZXRLaW5kO1xyXG4gICAgcGF0aD86IHN0cmluZztcclxuICAgIHVybD86IHN0cmluZztcclxuICAgIGljb24/OiBzdHJpbmc7XHJcbiAgICBjb2xvcj86IHN0cmluZztcclxuICAgIGRlc2M/OiBzdHJpbmc7XHJcbiAgfSk6IGJvb2xlYW4ge1xyXG4gICAgY29uc3QgbmFtZSA9IGZvcm0ubmFtZS50cmltKCk7XHJcbiAgICBpZiAoIW5hbWUpIHtcclxuICAgICAgbmV3IE5vdGljZSgn57uZ5YWl5Y+j6LW35Liq5ZCN5a2XJyk7XHJcbiAgICAgIHJldHVybiBmYWxzZTtcclxuICAgIH1cclxuICAgIGxldCB0YXJnZXQ6IEVudHJ5VGFyZ2V0O1xyXG4gICAgaWYgKGZvcm0ua2luZCA9PT0gJ2NvbW1hbmQnKSB7XHJcbiAgICAgIGNvbnN0IGNvbW1hbmQgPSAoZm9ybS5wYXRoIHx8ICcnKS50cmltKCk7XHJcbiAgICAgIGlmICghY29tbWFuZCkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoJ+WRveS7pOWFpeWPo+mcgOimgeWRveS7pCBpZCcpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6ICdjb21tYW5kJywgY29tbWFuZCB9O1xyXG4gICAgfSBlbHNlIGlmIChmb3JtLmtpbmQgPT09ICdsaW5rJykge1xyXG4gICAgICBjb25zdCB1cmwgPSAoZm9ybS51cmwgfHwgJycpLnRyaW0oKTtcclxuICAgICAgaWYgKCFpc1NhZmVFeHRlcm5hbFVybCh1cmwpKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZSgn6ZO+5o6l5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6ICdsaW5rJywgdXJsIH07XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBjb25zdCBwYXRoID0gKGZvcm0ucGF0aCB8fCAnJykudHJpbSgpO1xyXG4gICAgICBpZiAoIXBhdGgpIHtcclxuICAgICAgICBuZXcgTm90aWNlKCflhYjpgInkuIDkuKrlupPlhoXmlofku7YnKTtcclxuICAgICAgICByZXR1cm4gZmFsc2U7XHJcbiAgICAgIH1cclxuICAgICAgaWYgKGZvcm0ua2luZCA9PT0gJ3NjcmlwdCcgJiYgIXBhdGgudG9Mb3dlckNhc2UoKS5lbmRzV2l0aCgnLmpzJykpIHtcclxuICAgICAgICBuZXcgTm90aWNlKCfohJrmnKzlhaXlj6Plj6rmjqXlj5cgLmpzIOaWh+S7ticpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6IGZvcm0ua2luZCwgcGF0aCB9O1xyXG4gICAgfVxyXG4gICAgY29uc3Qgc3RvcmVkOiBTdG9yZWRFbnRyeSA9IHtcclxuICAgICAgaWQ6IGB1c2VyLSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9LSR7TWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMiwgNil9YCxcclxuICAgICAgbmFtZSxcclxuICAgICAgaWNvbjogZm9ybS5pY29uIHx8IFRBUkdFVF9JQ09OW2Zvcm0ua2luZF0sXHJcbiAgICAgIGNvbG9yOiBmb3JtLmNvbG9yIHx8IFRBUkdFVF9DT0xPUltmb3JtLmtpbmRdLFxyXG4gICAgICBkZXNjOiBmb3JtLmRlc2MgfHwgKHRhcmdldC5raW5kID09PSAnbGluaycgPyB0YXJnZXQudXJsIDogdGFyZ2V0LnBhdGgpIHx8ICcnLFxyXG4gICAgICB0YXJnZXQsXHJcbiAgICB9O1xyXG4gICAgdGhpcy5kYXRhLmN1c3RvbSA9IFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSksIHN0b3JlZF07XHJcbiAgICB0aGlzLnJlZ2lzdGVyU3RvcmVkRW50cnkoc3RvcmVkLCAodGhpcy5kYXRhLmN1c3RvbS5sZW5ndGggLSAxKSk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgbmV3IE5vdGljZShg5bey5re75Yqg5YWl5Y+j44CMJHtuYW1lfeOAjWApO1xyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICByZW1vdmVDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIHRoaXMuZGF0YS5jdXN0b20gPSAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuZmlsdGVyKChlKSA9PiBlLmlkICE9PSBlbnRyeUlkKTtcclxuICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlcihlbnRyeUlkKTtcclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcclxuICAgICAgaWYgKChydC5kYXRhLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCkpIHtcclxuICAgICAgICBydC5kYXRhLmhpZGRlbiA9IChydC5kYXRhLmhpZGRlbiB8fCBbXSkuZmlsdGVyKChpZCkgPT4gaWQgIT09IGVudHJ5SWQpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gIH1cclxuXHJcbiAgaXNDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiBib29sZWFuIHtcclxuICAgIHJldHVybiAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuc29tZSgoZSkgPT4gZS5pZCA9PT0gZW50cnlJZCk7XHJcbiAgfVxyXG5cclxuICBnZXRDdXN0b21FbnRyaWVzKCk6IFN0b3JlZEVudHJ5W10ge1xyXG4gICAgcmV0dXJuIFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSldO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBsb2FkQ3VzdG9tRW50cmllcygpOiB2b2lkIHtcclxuICAgIGxldCBtaWdyYXRlZCA9IGZhbHNlO1xyXG4gICAgKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLmZvckVhY2goKGVudHJ5LCBpbmRleCkgPT4ge1xyXG4gICAgICAvKiDml6nmnJ/mt7vliqDlsYLov5jkuI3nn6XpgZMgRVBVQiDor6XnlKjnu7/kuablm77moIfvvJrlt7Lnu4/okL3nm5jnmoTlhaXlj6PlnKjliqDovb3ml7booaXkuIDmrKHvvIxcclxuICAgICAgICAg55So5oi35LiN55So5Yig5o6J6YeN5Yqg44CC5Y+q5pS544CM6L+Y5piv5paH5Lu26buY6K6k6ImyL+m7mOiupOWbvuagh+OAjeeahOiusOW9le+8jOS4jeimhuebluiHquWumuS5ieOAgiAqL1xyXG4gICAgICBjb25zdCBwYXRoID0gZW50cnkudGFyZ2V0Py5wYXRoIHx8ICcnO1xyXG4gICAgICBpZiAoXHJcbiAgICAgICAgZW50cnkudGFyZ2V0Py5raW5kID09PSAnZmlsZSdcclxuICAgICAgICAmJiAvXFwuZXB1YiQvaS50ZXN0KHBhdGgpXHJcbiAgICAgICAgJiYgKCFlbnRyeS5jb2xvciB8fCBlbnRyeS5jb2xvci50b0xvd2VyQ2FzZSgpID09PSBUQVJHRVRfQ09MT1IuZmlsZS50b0xvd2VyQ2FzZSgpKVxyXG4gICAgICApIHtcclxuICAgICAgICBlbnRyeS5jb2xvciA9ICcjMkY5RTVGJztcclxuICAgICAgICBpZiAoIWVudHJ5Lmljb24gfHwgZW50cnkuaWNvbiA9PT0gVEFSR0VUX0lDT04uZmlsZSkgZW50cnkuaWNvbiA9ICdib29rJztcclxuICAgICAgICBtaWdyYXRlZCA9IHRydWU7XHJcbiAgICAgIH1cclxuICAgICAgdGhpcy5yZWdpc3RlclN0b3JlZEVudHJ5KGVudHJ5LCBpbmRleCk7XHJcbiAgICB9KTtcclxuICAgIGlmIChtaWdyYXRlZCkgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVnaXN0ZXJTdG9yZWRFbnRyeShlbnRyeTogU3RvcmVkRW50cnksIGluZGV4OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xyXG4gICAgICBpZDogZW50cnkuaWQsXHJcbiAgICAgIG5hbWU6IGVudHJ5Lm5hbWUsXHJcbiAgICAgIGljb246IGVudHJ5Lmljb24gfHwgVEFSR0VUX0lDT05bZW50cnkudGFyZ2V0LmtpbmRdLFxyXG4gICAgICBjb2xvcjogZW50cnkuY29sb3IgfHwgVEFSR0VUX0NPTE9SW2VudHJ5LnRhcmdldC5raW5kXSxcclxuICAgICAgZGVzYzogZW50cnkuZGVzYyxcclxuICAgICAgdGFyZ2V0OiBlbnRyeS50YXJnZXQsXHJcbiAgICAgIG93bmVyOiAndXNlcicsXHJcbiAgICAgIG9yZGVyOiBDVVNUT01fT1JERVIgKyBpbmRleCxcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteOAjOa3u+WKoOWFpeWPo+OAje+8muWFiOmAieaWh+S7tu+8jOWGjeiQvei/m+e6uOaEn+a3u+WKoOWxgiAqL1xyXG4gIHBpY2tGaWxlRm9yRW50cnkoX29uQWRkZWQ/OiAoKSA9PiB2b2lkKTogdm9pZCB7XHJcbiAgICBuZXcgRmlsZVN1Z2dlc3RNb2RhbCh0aGlzLmFwcCwgKGZpbGUpID0+IHtcclxuICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XHJcbiAgICB9KS5vcGVuKCk7XHJcbiAgfVxyXG5cclxuICBvcGVuQ29weUVudHJpZXMoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5jb3BpZXMuaGFzKGNvcHlJZCkpIHJldHVybjtcclxuICAgIG5ldyBDb3B5RW50cmllc01vZGFsKHRoaXMuYXBwLCB0aGlzLCBjb3B5SWQpLm9wZW4oKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgLyoqIOS4ieadoeWGhee9ruWFpeWPo++8muWQjeWtlyAvIOWbvuaghyAvIOWRveS7pOWbuuWumu+8jOeKtuaAgeW8guatpeihpeS4iu+8iOWFiOa4suafk++8jOivu+WujOWGjeeBsO+8iSAqL1xyXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21wYW5pb25zKCk6IHZvaWQge1xyXG4gICAgQ09NUEFOSU9OUy5mb3JFYWNoKChzcGVjKSA9PiB7XHJcbiAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xyXG4gICAgICAgIGlkOiBzcGVjLmlkLFxyXG4gICAgICAgIG5hbWU6IHNwZWMuZW50cnlOYW1lLFxyXG4gICAgICAgIGljb246IHNwZWMuaWNvbixcclxuICAgICAgICBjb2xvcjogQ09NUEFOSU9OX0NPTE9SW3NwZWMuaWRdLFxyXG4gICAgICAgIGRlc2M6IHNwZWMuZGVzYyxcclxuICAgICAgICBvd25lcjogJ2NvbXBhbmlvbicsXHJcbiAgICAgICAgb3JkZXI6IENPTVBBTklPTl9PUkRFUltzcGVjLmlkXSA/PyA5MDAsXHJcbiAgICAgICAgcnVuOiAoKSA9PiB2b2lkIHRoaXMub3BlbkNvbXBhbmlvbihzcGVjKSxcclxuICAgICAgfSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDooYzlsL7ngbDlrZfvvJrlhoXnva7mj5Lku7bnnIvlronoo4XnirbmgIHvvJvlhoXlrrnlhaXlj6PkvJjlhYjnlKjoh6rlrprkuYnor7TmmI7vvIzmsqHlhpnmiY3moIfnsbvlnosgKi9cclxuICBwcml2YXRlIGJhZGdlT2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcclxuICAgIGNvbnN0IHNwZWMgPSBjb21wYW5pb25PZihlbnRyeS5pZCk7XHJcbiAgICBpZiAoc3BlYykge1xyXG4gICAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCk7XHJcbiAgICAgIGlmICghc3RhdGUpIHJldHVybiBzcGVjLmRlc2M7XHJcbiAgICAgIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkgcmV0dXJuICfmnKrlronoo4UnO1xyXG4gICAgICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAn5bey5YGc55SoJztcclxuICAgICAgcmV0dXJuIHNwZWMuZGVzYztcclxuICAgIH1cclxuICAgIGNvbnN0IGRlc2MgPSAoZW50cnkuZGVzYyB8fCAnJykudHJpbSgpO1xyXG4gICAgaWYgKGRlc2MpIHJldHVybiBkZXNjO1xyXG4gICAgcmV0dXJuIGJhZGdlT2ZUYXJnZXQoZW50cnkpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOW+veeroOeKtuaAgeiJsu+8muacquWuieijheeQpeePgCAvIOW3suWBnOeUqOeBsO+8m+WFtuS9meWGheWuueWFpeWPo+S4jeedgOiJsiAqL1xyXG4gIHByaXZhdGUgYmFkZ2VLaW5kKGVudHJ5OiBCekhvbWVFbnRyeSk6IEJhZGdlS2luZCB7XHJcbiAgICBpZiAoIWNvbXBhbmlvbk9mKGVudHJ5LmlkKSkgcmV0dXJuIHVuZGVmaW5lZDtcclxuICAgIGNvbnN0IHN0YXRlID0gdGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKTtcclxuICAgIGlmICghc3RhdGUpIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHJldHVybiAnd2Fybic7XHJcbiAgICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAnb2ZmJztcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICAvKiogaG92ZXIg6KGM5pe25b6956ug5o2i5oiQ55qE5LiL5LiA5q2l5paH5qGIICovXHJcbiAgcHJpdmF0ZSBiYWRnZUFjdGlvbihlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xyXG4gICAgY29uc3Qga2luZCA9IHRoaXMuYmFkZ2VLaW5kKGVudHJ5KTtcclxuICAgIGlmIChraW5kID09PSAnd2FybicpIHJldHVybiAn54K55Ye75a6J6KOFIOKGkic7XHJcbiAgICBpZiAoa2luZCA9PT0gJ29mZicpIHJldHVybiAn54K55Ye75ZCv55SoIOKGkic7XHJcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWPquacieOAjOayoeijheWlveOAjeaJjeeBsO+8iOijheS6huS9huemgeeUqOedgOS4jeeBsO+8jOS4jiBieiDpppbpobXlkIzliKTmja7vvIkgKi9cclxuICBwcml2YXRlIGlzRGltKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKCFjb21wYW5pb25PZihlbnRyeS5pZCkpIHJldHVybiBmYWxzZTtcclxuICAgIGNvbnN0IHN0YXRlID0gdGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKTtcclxuICAgIHJldHVybiAhIXN0YXRlICYmICFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOW9qeeCueWPo+W+hO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aJjeiQveiJsu+8iOivu+S5pi/lpI3kuaDmnInlj6/nu6fnu63nmoTlhoXlrrnvvIzml6XorrDmnKzlsLHmmK/ku4rlpKnvvIkgKi9cclxuICBwcml2YXRlIGhvdE9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotZGlhcnktb3BlbicpIHJldHVybiB0cnVlO1xyXG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotcmVhZGVyJyB8fCBlbnRyeS5pZCA9PT0gJ2J6LXJldmlldycpIHJldHVybiAhdGhpcy5pc0RpbShlbnRyeSk7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHB1c2hSZWNlbnQoaWQ6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLnJlY29yZFRpbWVsaW5lKSByZXR1cm47XHJcbiAgICBjb25zdCBsaXN0ID0gKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pLmZpbHRlcigocikgPT4gci5pZCAhPT0gaWQpO1xyXG4gICAgbGlzdC51bnNoaWZ0KHsgaWQsIGF0OiBEYXRlLm5vdygpIH0pO1xyXG4gICAgdGhpcy5kYXRhLnJlY2VudCA9IGxpc3Quc2xpY2UoMCwgMTYpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIC8vIGJ6IOWfn+WKqOS9nOiQveihjOS4uua1geacieW7tui/n++8muaJk+W8gOWFpeWPo+WQjuetieS4gOaLjeWGjeivu++8jOivu+WIsOWwseaNouaIkOWKqOS9nOe6p1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JSZWZyZXNoVGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5iZWhhdmlvclJlZnJlc2hUaW1lcik7XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gbnVsbDtcclxuICAgICAgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICAgIH0sIDE1MDApO1xyXG4gIH1cclxuXHJcbiAgLyoqIOOAjOacgOi/keOAje+8muaMiei/meS7veWJr+acrOWPr+ingeeahOWFpeWPo+i/h+a7pO+8jOacgOWkmiA0IOadoSAqL1xyXG4gIHByaXZhdGUgcmVjZW50Rm9yKGNvcHlJZDogc3RyaW5nKTogUGFuZWxSZWNlbnRbXSB7XHJcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xyXG4gICAgY29uc3Qgb3V0OiBQYW5lbFJlY2VudFtdID0gW107XHJcbiAgICBmb3IgKGNvbnN0IHIgb2YgWy4uLih0aGlzLmRhdGEucmVjZW50IHx8IFtdKV0uc29ydCgoYSwgYikgPT4gYi5hdCAtIGEuYXQpKSB7XHJcbiAgICAgIGNvbnN0IGVudHJ5ID0gdmlzaWJsZS5nZXQoci5pZCk7XHJcbiAgICAgIGlmICghZW50cnkpIGNvbnRpbnVlO1xyXG4gICAgICBvdXQucHVzaCh7IGVudHJ5LCB0aW1lOiB0aGlzLnJlbGF0aXZlVGltZShyLmF0KSB9KTtcclxuICAgICAgaWYgKG91dC5sZW5ndGggPj0gNCkgYnJlYWs7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gb3V0O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZWxhdGl2ZVRpbWUoYXQ6IG51bWJlcik6IHN0cmluZyB7XHJcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xyXG4gICAgY29uc3QgbWluID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCBub3cgLSBhdCkgLyA2MDAwMCk7XHJcbiAgICBpZiAobWluIDwgMSkgcmV0dXJuICfliJrliJonO1xyXG4gICAgaWYgKG1pbiA8IDYwKSByZXR1cm4gYCR7bWlufSDliIbpkp/liY1gO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3Qgc3RhcnRUb2RheSA9IG5ldyBEYXRlKHRvZGF5LmdldEZ1bGxZZWFyKCksIHRvZGF5LmdldE1vbnRoKCksIHRvZGF5LmdldERhdGUoKSkuZ2V0VGltZSgpO1xyXG4gICAgaWYgKGF0ID49IHN0YXJ0VG9kYXkpIHJldHVybiBgJHtNYXRoLm1heCgxLCBNYXRoLmZsb29yKG1pbiAvIDYwKSl9IOWwj+aXtuWJjWA7XHJcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSAtIDg2NDAwMDAwKSByZXR1cm4gJ+aYqOWkqSc7XHJcbiAgICBjb25zdCBkYXlzID0gTWF0aC5mbG9vcigoc3RhcnRUb2RheSAtIGF0KSAvIDg2NDAwMDAwKTtcclxuICAgIGlmIChkYXlzIDwgNykgcmV0dXJuIGDlkagkeyfml6XkuIDkuozkuInlm5vkupTlha0nW25ldyBEYXRlKGF0KS5nZXREYXkoKV19YDtcclxuICAgIGlmIChkYXlzIDwgMTQpIHJldHVybiAn5LiK5ZGoJztcclxuICAgIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyA3KX0g5ZGo5YmNYDtcclxuICB9XHJcblxyXG4gIC8qKiDml7bpl7Tnur/vvJrkvJjlhYggYnog6KGM5Li65rWB55qE5Yqo5L2c57qn6K6w5b2V77yITDLvvInvvIzmsqHmnInlsLHlm57pgIDmnKzmnLrmiZPlvIDorrDlvZXvvIhMMe+8ie+8jOato+aWh+S4jeaQrCAqL1xyXG4gIHByaXZhdGUgdGltZWxpbmVGb3IoY29weUlkOiBzdHJpbmcpOiBQYW5lbFRpbWVsaW5lSXRlbVtdIHtcclxuICAgIGlmICghdGhpcy5yZWNvcmRUaW1lbGluZSkgcmV0dXJuIFtdO1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JUaW1lbGluZS5sZW5ndGgpIHJldHVybiB0aGlzLmJlaGF2aW9yVGltZWxpbmU7XHJcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xyXG4gICAgY29uc3QgY3V0b2ZmID0gRGF0ZS5ub3coKSAtIHRoaXMudGltZWxpbmVEYXlzICogODY0MDAwMDA7XHJcbiAgICBjb25zdCBvdXQ6IFBhbmVsVGltZWxpbmVJdGVtW10gPSBbXTtcclxuICAgIGZvciAoY29uc3QgciBvZiBbLi4uKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pXS5zb3J0KChhLCBiKSA9PiBiLmF0IC0gYS5hdCkpIHtcclxuICAgICAgaWYgKHIuYXQgPCBjdXRvZmYpIGNvbnRpbnVlO1xyXG4gICAgICBjb25zdCBlbnRyeSA9IHZpc2libGUuZ2V0KHIuaWQpO1xyXG4gICAgICBpZiAoIWVudHJ5KSBjb250aW51ZTtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xyXG4gICAgICBjb25zdCB2ZXJiID0gdGFyZ2V0Py5raW5kID09PSAnY29tbWFuZCcgfHwgdGFyZ2V0Py5raW5kID09PSAnc2NyaXB0JyA/ICfov5DooYwnIDogJ+aJk+W8gCc7XHJcbiAgICAgIG91dC5wdXNoKHtcclxuICAgICAgICBkYXk6IHRoaXMudGltZWxpbmVEYXkoci5hdCksXHJcbiAgICAgICAgdGltZTogdGhpcy50aW1lbGluZVRpbWUoci5hdCksXHJcbiAgICAgICAgbmFtZTogZW50cnkubmFtZSxcclxuICAgICAgICB0aXRsZTogdmVyYixcclxuICAgICAgICBzdWI6IGJhZGdlT2ZUYXJnZXQoZW50cnkpIHx8IGVudHJ5LmRlc2MgfHwgJ+WFpeWPoycsXHJcbiAgICAgICAgY29sb3I6IGVudHJ5LmNvbG9yIHx8ICh0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkKSxcclxuICAgICAgICBhdDogci5hdCxcclxuICAgICAgfSk7XHJcbiAgICAgIGlmIChvdXQubGVuZ3RoID49IDE4KSBicmVhaztcclxuICAgIH1cclxuICAgIHJldHVybiBvdXQ7XHJcbiAgfVxyXG5cclxuICAvKiog6K6+572u6aG15a+85Ye655So77ya5b2T5YmN5a6e6ZmF5pi+56S655qE5pe26Ze057q/77yI5pyJ6KGM5Li65rWB5bCx5pivIEwy77yJICovXHJcbiAgdGltZWxpbmVSZWNvcmRzKCk6IFBhbmVsVGltZWxpbmVJdGVtW10ge1xyXG4gICAgcmV0dXJuIHRoaXMudGltZWxpbmVGb3IodGhpcy5hY3RpdmVJZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRpbWVsaW5lVGltZShhdDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShhdCk7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcclxuICAgIGlmIChhdCA+PSB0b2RheSkgcmV0dXJuIGAke1N0cmluZyhkLmdldEhvdXJzKCkpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKGQuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XHJcbiAgICBpZiAoYXQgPj0gdG9kYXkgLSA4NjQwMDAwMCkgcmV0dXJuICfmmKjlpKknO1xyXG4gICAgcmV0dXJuIGAke2QuZ2V0TW9udGgoKSArIDF95pyIJHtkLmdldERhdGUoKX3ml6VgO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB0aW1lbGluZURheShhdDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShhdCk7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcclxuICAgIGlmIChhdCA+PSB0b2RheSkgcmV0dXJuICfku4rlpKknO1xyXG4gICAgaWYgKGF0ID49IHRvZGF5IC0gODY0MDAwMDApIHJldHVybiAn5pio5aSpJztcclxuICAgIHJldHVybiBgJHtkLmdldE1vbnRoKCkgKyAxfeaciCR7ZC5nZXREYXRlKCl95pelYDtcclxuICB9XHJcblxyXG4gIC8qKiDlj6ror7sgYnog55qE5bCP5qmY6KGM5Li65rWB77yIQ09ORklHL1NUT1JBR0Uvc21hcnRjYXQtYmVoYXZpb3IuanNvbu+8ie+8m+WPmOS6huaJjemHjeeUu+mdouadvyAqL1xyXG4gIGFzeW5jIHJlZnJlc2hCZWhhdmlvcihmb3JjZSA9IGZhbHNlKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBpZiAodGhpcy5iZWhhdmlvclJlYWRpbmcpIHJldHVybjtcclxuICAgIGlmICghZm9yY2UgJiYgRGF0ZS5ub3coKSAtIHRoaXMuYmVoYXZpb3JSZWFkQXQgPCA0MDAwKSByZXR1cm47XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVhZGluZyA9IHRydWU7XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVhZEF0ID0gRGF0ZS5ub3coKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IG5leHQgPSBhd2FpdCByZWFkQmVoYXZpb3JUaW1lbGluZSh0aGlzLmFwcCwgdGhpcy50aW1lbGluZURheXMsIDE4LCB0aGlzLmRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgfHwgMCk7XHJcbiAgICAgIGNvbnN0IHNpZyA9IChsaXN0OiBQYW5lbFRpbWVsaW5lSXRlbVtdKTogc3RyaW5nID0+IGxpc3QubWFwKCh4KSA9PiBgJHt4LnRpbWV9fCR7eC5uYW1lfXwke3gudGl0bGV9YCkuam9pbignXFxuJyk7XHJcbiAgICAgIGNvbnN0IGNoYW5nZWQgPSBzaWcobmV4dCkgIT09IHNpZyh0aGlzLmJlaGF2aW9yVGltZWxpbmUpO1xyXG4gICAgICB0aGlzLmJlaGF2aW9yVGltZWxpbmUgPSBuZXh0O1xyXG4gICAgICBjb25zdCBoYWRFcnJvciA9IHRoaXMuYmVoYXZpb3JFcnJvcjtcclxuICAgICAgdGhpcy5iZWhhdmlvckVycm9yID0gZmFsc2U7XHJcbiAgICAgIGlmIChjaGFuZ2VkKSB7XHJcbiAgICAgICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgICAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICAgIH0gZWxzZSBpZiAoaGFkRXJyb3IpIHtcclxuICAgICAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDooYzkuLrmtYHnvLrlpLEv5o2f5Z2P77ya5L+d55WZ5b2T5YmNIEwx77yMbGl2ZSBkb3Qg6JC955Cl54+A77yM5LiN5omT5omw55So5oi3ICovXHJcbiAgICAgIHRoaXMuYmVoYXZpb3JFcnJvciA9IHRydWU7XHJcbiAgICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIH0gZmluYWxseSB7XHJcbiAgICAgIHRoaXMuYmVoYXZpb3JSZWFkaW5nID0gZmFsc2U7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICByZXNldFNwbGl0KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICB0aGlzLmNvcGllcy5nZXQoY29weUlkKT8ucGFuZWwucmVzZXRTcGxpdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOeBteWKqOWym+etiee8qeeVpeWuv+S4u+eUqO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aVsCAqL1xyXG4gIGhvdENvdW50KGNvcHlJZD86IHN0cmluZyk6IG51bWJlciB7XHJcbiAgICBpZiAoIXRoaXMucmVjb3JkVGltZWxpbmUpIHJldHVybiAwO1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JUaW1lbGluZS5sZW5ndGgpIHtcclxuICAgICAgcmV0dXJuIG5ldyBTZXQodGhpcy5iZWhhdmlvclRpbWVsaW5lLmZpbHRlcigoeCkgPT4geC5kYXkgPT09ICfku4rlpKknKS5tYXAoKHgpID0+IHgubmFtZSkpLnNpemU7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzRm9yKGNvcHlJZCB8fCB0aGlzLmFjdGl2ZUlkKS5maWx0ZXIoKGUpID0+IHRoaXMuaG90T2YoZSkpLmxlbmd0aDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcnVuUXVpY2soa2luZDogUXVpY2tLaW5kKTogdm9pZCB7XHJcbiAgICBpZiAoa2luZCA9PT0gJ3NldHRpbmdzJykge1xyXG4gICAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlblNldHRpbmdzKCdnZW5lcmFsJyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChraW5kID09PSAnc2VhcmNoJykge1xyXG4gICAgICBjb25zdCBvayA9IHRoaXMuZXhlY0NvbW1hbmQoJ2dsb2JhbC1zZWFyY2g6b3BlbicpO1xyXG4gICAgICBpZiAoIW9rKSBuZXcgTm90aWNlKCflhajlsYDmkJzntKLmsqHmnInlkK/nlKgnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdm9pZCB0aGlzLmNyZWF0ZVF1aWNrTm90ZSgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBleGVjQ29tbWFuZChpZDogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcclxuICAgICAgICBjb21tYW5kcz86IHsgZXhlY3V0ZUNvbW1hbmRCeUlkPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfTtcclxuICAgICAgfSkuY29tbWFuZHM7XHJcbiAgICAgIHJldHVybiBjb21tYW5kcz8uZXhlY3V0ZUNvbW1hbmRCeUlkPy4oaWQpICE9PSBmYWxzZTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICByZXR1cm4gZmFsc2U7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIGNyZWF0ZVF1aWNrTm90ZSgpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IGZvbGRlciA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk/LnBhcmVudD8ucGF0aCB8fCAnJztcclxuICAgIGNvbnN0IGJhc2UgPSBmb2xkZXIgPyBgJHtmb2xkZXJ9L+acquWRveWQjWAgOiAn5pyq5ZG95ZCNJztcclxuICAgIGxldCBwYXRoID0gYCR7YmFzZX0ubWRgO1xyXG4gICAgbGV0IG4gPSAxO1xyXG4gICAgd2hpbGUgKHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKSkgcGF0aCA9IGAke2Jhc2V9ICR7KytufS5tZGA7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBmaWxlID0gYXdhaXQgdGhpcy5hcHAudmF1bHQuY3JlYXRlKHBhdGgsICcnKTtcclxuICAgICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpLm9wZW5GaWxlKGZpbGUpO1xyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBuZXcgTm90aWNlKGDmlrDlu7rnrJTorrDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6K+75LiJ5Liq5o+S5Lu255qE5pys5py654q25oCB77yI6K+755uY5aSx6LSl5L+d5oyB546w54q277yM54K55YWl5Y+j5pe25LyaIGZyZXNoIOmHjeafpe+8iSAqL1xyXG4gIHByaXZhdGUgYXN5bmMgcmVmcmVzaENvbXBhbmlvbnMoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBhd2FpdCBQcm9taXNlLmFsbChDT01QQU5JT05TLm1hcChhc3luYyAoc3BlYykgPT4ge1xyXG4gICAgICB0cnkge1xyXG4gICAgICAgIHRoaXMuY29tcGFuaW9uU3RhdGVzLnNldChzcGVjLmlkLCBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpKTtcclxuICAgICAgfSBjYXRjaCB7XHJcbiAgICAgICAgLyog5Y2V5Liq5aSx6LSl5LiN6L+e57Sv5Y+m5aSW5Lik5LiqICovXHJcbiAgICAgIH1cclxuICAgIH0pKTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICB9XHJcblxyXG4gIC8qKiDpnaLmnb/mr4/mrKHmmL7npLrml7booaXkuIDmrKHnirbmgIHvvIjlronoo4UgLyDlkK/nlKjlkI7kuI3lv4Xph43lvIDmj5Lku7bvvInvvJs0IOenkuWGheS4jemHjeWkjeivu+ebmCAqL1xyXG4gIHJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xyXG4gICAgaWYgKG5vdyAtIHRoaXMuY29tcGFuaW9uUmVmcmVzaEF0IDwgNDAwMCkgcmV0dXJuO1xyXG4gICAgdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPSBub3c7XHJcbiAgICAvLyDpobrluKbooaXmiavlhaXlj6PvvJrnlKjmiLflj6/og73lnKjpnaLmnb/lhbPnnYDnmoTml7blgJnlkK/nlKjkuobliKvnmoTmj5Lku7ZcclxuICAgIGNvbnN0IGFkZGVkID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgaWYgKGFkZGVkID4gMCkgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XHJcbiAgfVxyXG5cclxuICAvKiog54K55YaF572u5YWl5Y+j77ya5rKh6KOFIOKGkiDlronoo4XnqpfvvJvoo4XkuobmsqHlkK/nlKgg4oaSIOWFiOWQr+eUqO+8m+WGjeaJp+ihjOWvueaWueWRveS7pCAqL1xyXG4gIHByaXZhdGUgYXN5bmMgb3BlbkNvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBsZXQgc3RhdGU6IENvbXBhbmlvblN0YXRlO1xyXG4gICAgdHJ5IHtcclxuICAgICAgc3RhdGUgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpO1xyXG4gICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgc3RhdGUpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIHN0YXRlID0geyBpZDogc3BlYy5pZCwgZGlyOiAnJywgaW5zdGFsbGVkOiBmYWxzZSwgdmVyc2lvbjogJycsIGVuYWJsZWQ6IGZhbHNlLCBicm9rZW46IGZhbHNlIH07XHJcbiAgICB9XHJcbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHtcclxuICAgICAgdGhpcy5oaWRlRm9yTGF1bmNoKCk7XHJcbiAgICAgIG5ldyBDb21wYW5pb25JbnN0YWxsTW9kYWwoe1xyXG4gICAgICAgIGFwcDogdGhpcy5hcHAsXHJcbiAgICAgICAgc3BlYyxcclxuICAgICAgICBicm9rZW46IHN0YXRlLmJyb2tlbixcclxuICAgICAgICBvbkluc3RhbGxlZDogKCkgPT4gdGhpcy5sYXVuY2hDb21wYW5pb24oc3BlYyksXHJcbiAgICAgIH0pLm9wZW4oKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgLy8g44CM5byA5YWz5YaZ552A5byA44CB5a6e5L6L5YW25a6e5rKh5Yqg6L2944CN5Lmf6KaB6LWw5LiA6YGN5ZCv55So77yI55yf5py65a6e5rWL5Lya56Kw5Yiw77yJXHJcbiAgICBjb25zdCBsb2FkZWQgPSAhISh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0gfSlcclxuICAgICAgLnBsdWdpbnM/LnBsdWdpbnM/LltzcGVjLmlkXTtcclxuICAgIGlmICghc3RhdGUuZW5hYmxlZCB8fCAhbG9hZGVkKSB7XHJcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgZW5hYmxlQ29tcGFuaW9uKHRoaXMuYXBwLCBzcGVjKTtcclxuICAgICAgaWYgKCFvaykge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYCR7c3BlYy5uYW1lfSDlt7Llronoo4XvvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGApO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuqeS9jSDihpIg562J5a+55pa55ZG95Luk5rOo5YaMIOKGkiDmiafooYwgKi9cclxuICBwcml2YXRlIGFzeW5jIGxhdW5jaENvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcclxuICAgIGNvbnN0IHJlYWR5ID0gYXdhaXQgd2FpdEZvckNvbW1hbmQodGhpcy5hcHAsIHNwZWMuY29tbWFuZCwgQ09NTUFORF9XQUlUX01TKTtcclxuICAgIGlmICghcmVhZHkpIHtcclxuICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWwsee7qu+8jOS9huS4u+mdouadv+ayoeiDveiHquWKqOaJk+W8gO+8muS7juWug+iHquW3seeahOS+p+i+ueagj+Wbvuagh+aIluWRveS7pOmdouadv+i/m+WFpWApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9IH0pLmNvbW1hbmRzO1xyXG4gICAgICBjb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoc3BlYy5jb21tYW5kKTtcclxuICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgbmV3IE5vdGljZShg5omT5byAICR7c3BlYy5uYW1lfSDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhpZGVGb3JMYXVuY2goKTogdm9pZCB7XHJcbiAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5jbG9zZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6QgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHJlZ2lzdGVyQ29tbWFuZHMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBhY3RpdmVIb3N0ID0gKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Q7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAn5omT5byA5YWl5Y+j6Z2i5p2/JywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ub3BlbigpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1mbG9hdCcsIG5hbWU6ICflgZzpnaDvvJrmta7nqpcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdmbG9hdCcpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3puagj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2xlZnQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgncmlnaHQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtdGFiJywgbmFtZTogJ+WBnOmdoO+8muagh+etvumhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3RhYicpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1ib3R0b20nLCBuYW1lOiAn5YGc6Z2g77ya5bqV5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnYm90dG9tJykgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWlzbGFuZCcsIG5hbWU6ICflgZzpnaDvvJrngbXliqjlspsnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdpc2xhbmQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtZWRnZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3pui0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtbGVmdCcpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+i0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtcmlnaHQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmliYm9uJywgbmFtZTogJ+WBnOmdoO+8muWbvuagh+WMuicsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3JpYmJvbicpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1zdGF0dXNiYXInLCBuYW1lOiAn5YGc6Z2g77ya54q25oCB5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnc3RhdHVzYmFyJykgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWhlYWRlcicsIG5hbWU6ICflgZzpnaDvvJrpobXnnInlm77moIcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdoZWFkZXInKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnZHVwbGljYXRlLWNvcHknLFxyXG4gICAgICBuYW1lOiAn5aSN5Yi25b2T5YmN6Z2i5p2/JyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weSh0aGlzLmFjdGl2ZUlkKSxcclxuICAgIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHtcclxuICAgICAgaWQ6ICduZXctY29weScsXHJcbiAgICAgIG5hbWU6ICfmlrDlu7rnqbrnmb3pnaLmnb8nLFxyXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xyXG4gICAgICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVDb3B5KCk7XHJcbiAgICAgICAgbmV3IE5vdGljZShg5bey5paw5bu644CMJHtydC5kYXRhLm5hbWV944CNYCk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnbmV4dC1jb3B5JyxcclxuICAgICAgbmFtZTogJ+WIh+aNouS4i+S4gOS4qumdouadvycsXHJcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XHJcbiAgICAgICAgY29uc3QgaWRzID0gWy4uLnRoaXMuY29waWVzLmtleXMoKV07XHJcbiAgICAgICAgaWYgKCFpZHMubGVuZ3RoKSByZXR1cm47XHJcbiAgICAgICAgY29uc3QgaSA9IGlkcy5pbmRleE9mKHRoaXMuYWN0aXZlSWQpO1xyXG4gICAgICAgIGNvbnN0IG5leHQgPSBpZHNbKGkgKyAxKSAlIGlkcy5sZW5ndGhdO1xyXG4gICAgICAgIHRoaXMuc2V0QWN0aXZlQ29weShuZXh0KTtcclxuICAgICAgICB0aGlzLmNvcGllcy5nZXQobmV4dCk/Lmhvc3Qub3BlbigpO1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYOW9k+WJjemdouadv++8miR7dGhpcy5jb3B5TmFtZShuZXh0KX1gKTtcclxuICAgICAgfSxcclxuICAgIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHtcclxuICAgICAgaWQ6ICdhZGQtZW50cnknLFxyXG4gICAgICBuYW1lOiAn5re75Yqg5YaF5a655YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuQWRkKCksXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnYWRkLWZpbGUtZW50cnknLFxyXG4gICAgICBuYW1lOiAn5re75Yqg5paH5Lu25Li65YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMucGlja0ZpbGVGb3JFbnRyeSgpLFxyXG4gICAgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xyXG4gICAgICBpZDogJ2FkZC1jdXJyZW50LW5vdGUnLFxyXG4gICAgICBuYW1lOiAn5oqK5b2T5YmN56yU6K6w5re75Yqg5Li65YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcclxuICAgICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKTtcclxuICAgICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XHJcbiAgICAgICAgICBuZXcgTm90aWNlKCflhYjmiZPlvIDkuIDnr4fnrJTorrAnKTtcclxuICAgICAgICAgIHJldHVybjtcclxuICAgICAgICB9XHJcbiAgICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAncmVzY2FuLWVudHJpZXMnLFxyXG4gICAgICBuYW1lOiAn6YeN5paw5omr5o+P5YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcclxuICAgICAgICBjb25zdCBuID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5pWw5o2uIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgZ2V0RGF0YSgpOiBQbHVnaW5EYXRhIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGE7XHJcbiAgfVxyXG5cclxuICAvKiog6buY6K6k5b2i5oCB77ya5Y+q5Yaz5a6a44CM5LiL5qyh5omT5byA44CN6JC95Zyo5ZOq77yM5YiH6L+H5Y675ZCO5LuN5Y+v55So6aG26YOo5qiq5p2g5pS5ICovXHJcbiAgZ2V0IGRlZmF1bHRGb3JtKCk6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0JyB7XHJcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZGF0YS5kZWZhdWx0Rm9ybTtcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gJ2Zsb2F0JyB8fCB2YWx1ZSA9PT0gJ2JvdHRvbScgfHwgdmFsdWUgPT09ICdsYXN0JyA/IHZhbHVlIDogJ2xhc3QnO1xyXG4gIH1cclxuXHJcbiAgc2V0RGVmYXVsdEZvcm0odmFsdWU6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0Jyk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLmRlZmF1bHRGb3JtID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgaWYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJykgdGhpcy5wbGFjZUNvcHkodGhpcy5hY3RpdmVJZCwgdmFsdWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOe8qeeVpeW9ouaAge+8mui0tOi+ueadoeaYr+WQpuaCrOWBnOWxleW8gO+8m+WFs+aOieWQjuWPquiDveeCueW8gCAqL1xyXG4gIGdldCBob3ZlckV4cGFuZCgpOiBib29sZWFuIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGEuaG92ZXJFeHBhbmQgIT09IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgc2V0SG92ZXJFeHBhbmQodmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcclxuICAgIHRoaXMuZGF0YS5ob3ZlckV4cGFuZCA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDph43lkK/lkI7mmK/lkKbmgaLlpI3mta7nqpfokL3ngrnkuI7lsLrlr7ggKi9cclxuICBnZXQgcmVzdG9yZUZsb2F0KCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuZGF0YS5yZXN0b3JlRmxvYXQgIT09IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgc2V0UmVzdG9yZUZsb2F0KHZhbHVlOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEucmVzdG9yZUZsb2F0ID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmmL7npLrmoaPkvY3vvJrliqjmlYggLyDlr4bluqYgLyDpppbmrKHlsLrlr7ggLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICAvKiog5Yqo5pWI5qGj5L2N77yI55So5oi35Zyo6K6+572u6YeM6YCJ55qE5Y6f5aeL5YC877yJICovXHJcbiAgZ2V0IG1vdGlvblByZWYoKTogJ2Z1bGwnIHwgJ2xpdGUnIHwgJ29mZicge1xyXG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEubW90aW9uO1xyXG4gICAgcmV0dXJuIHZhbHVlID09PSAnbGl0ZScgfHwgdmFsdWUgPT09ICdvZmYnID8gdmFsdWUgOiAnZnVsbCc7XHJcbiAgfVxyXG5cclxuICBzZXRNb3Rpb24odmFsdWU6ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEubW90aW9uID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5hcHBseUJvZHlBdHRycygpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWunumZheeUn+aViOeahOaho+S9je+8muezu+e7n+OAjOWHj+WwkeWKqOaViOOAjeaXtuaMiSBvZmYg6LWw77yMSlMg5LiOIENTUyDpg73or7vov5nkuKrlgLwgKi9cclxuICBnZXQgZWZmZWN0aXZlTW90aW9uKCk6ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnIHtcclxuICAgIGlmICh0aGlzLm1vdGlvblByZWYgPT09ICdvZmYnKSByZXR1cm4gJ29mZic7XHJcbiAgICBpZiAodHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiYgd2luZG93Lm1hdGNoTWVkaWE/LignKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKS5tYXRjaGVzKSByZXR1cm4gJ29mZic7XHJcbiAgICByZXR1cm4gdGhpcy5tb3Rpb25QcmVmO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi+heWKqeWtl+WPt+WvhuW6piAqL1xyXG4gIGdldCBkZW5zaXR5KCk6ICdub3JtYWwnIHwgJ2NvbWZvcnQnIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGEuZGVuc2l0eSA9PT0gJ2NvbWZvcnQnID8gJ2NvbWZvcnQnIDogJ25vcm1hbCc7XHJcbiAgfVxyXG5cclxuICBzZXREZW5zaXR5KHZhbHVlOiAnbm9ybWFsJyB8ICdjb21mb3J0Jyk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLmRlbnNpdHkgPSB2YWx1ZTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgICB0aGlzLmFwcGx5Qm9keUF0dHJzKCk7XHJcbiAgfVxyXG5cclxuICAvKiog6aaW5qyh5omT5byA5rWu56qX55So55qE5bC65a+46aKE6K6+77ybJ2xhc3QnIOihqOekuuayv+eUqOS4iuasoeWwuuWvuCAqL1xyXG4gIGdldCBzaXplUHJlc2V0KCk6ICc4NDAnIHwgJzcyMCcgfCAnbGFzdCcge1xyXG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEuc2l6ZVByZXNldDtcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gJzcyMCcgfHwgdmFsdWUgPT09ICdsYXN0JyA/IHZhbHVlIDogJzg0MCc7XHJcbiAgfVxyXG5cclxuICBzZXRTaXplUHJlc2V0KHZhbHVlOiAnODQwJyB8ICc3MjAnIHwgJ2xhc3QnKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuc2l6ZVByZXNldCA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDmiormoaPkvY3lhpnliLAgYm9kee+8jENTUyDkuI7lkITlrr/kuLvnu5/kuIDmjInlsZ7mgKflj5bvvIzkuI3lho3lkIToh6ror7vorr7nva4gKi9cclxuICBwcml2YXRlIGFwcGx5Qm9keUF0dHJzKCk6IHZvaWQge1xyXG4gICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcgfHwgIWRvY3VtZW50LmJvZHkpIHJldHVybjtcclxuICAgIGNvbnN0IGJvZHkgPSBkb2N1bWVudC5ib2R5O1xyXG4gICAgYm9keS5kYXRhc2V0LmJ6aG1Nb3Rpb24gPSB0aGlzLmVmZmVjdGl2ZU1vdGlvbjtcclxuICAgIGJvZHkuZGF0YXNldC5iemhtRGVuc2l0eSA9IHRoaXMuZGVuc2l0eTtcclxuICAgIGJvZHkuZGF0YXNldC5iemhtUGxhdGZvcm0gPSBQbGF0Zm9ybS5pc1dpbiA/ICd3aW4nIDogUGxhdGZvcm0uaXNNYWNPUyA/ICdtYWMnIDogJ290aGVyJztcclxuICB9XHJcblxyXG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c77yb5YWz5o6J5ZCO5pe26Ze057q/5LiN5YaN5aKe6ZW/77yM5pen6K6w5b2V5L+d55WZICovXHJcbiAgZ2V0IHJlY29yZFRpbWVsaW5lKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuZGF0YS5yZWNvcmRUaW1lbGluZSAhPT0gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBzZXRSZWNvcmRUaW1lbGluZSh2YWx1ZTogYm9vbGVhbik6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnJlY29yZFRpbWVsaW5lID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIGlmICh2YWx1ZSkgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICB9XHJcblxyXG4gIC8qKiDml7bpl7Tnur/kv53nlZnojIPlm7TvvIjlpKnvvIkgKi9cclxuICBnZXQgdGltZWxpbmVEYXlzKCk6IDcgfCAzMCB8IDkwIHtcclxuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5kYXRhLnRpbWVsaW5lRGF5cztcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gNyB8fCB2YWx1ZSA9PT0gOTAgPyB2YWx1ZSA6IDMwO1xyXG4gIH1cclxuXHJcbiAgc2V0VGltZWxpbmVEYXlzKHZhbHVlOiA3IHwgMzAgfCA5MCk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnRpbWVsaW5lRGF5cyA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHZvaWQgdGhpcy5yZWZyZXNoQmVoYXZpb3IodHJ1ZSk7XHJcbiAgfVxyXG5cclxuICBjbGVhclRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnJlY2VudCA9IFtdO1xyXG4gICAgLy8g6KGM5Li65rWB5pivIGJ6IOeahOaVsOaNru+8jOS4jeWIoO+8m+WPquaKiuOAjOatpOWIu+S5i+WJjeOAjeeahOS7juacrOmdouadv+makOiXj++8jOS5i+WQjuaWsOWKqOS9nOeFp+W4uOWHuueOsFxyXG4gICAgdGhpcy5kYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gRGF0ZS5ub3coKTtcclxuICAgIHRoaXMuYmVoYXZpb3JUaW1lbGluZSA9IFtdO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHRoaXMucmVmcmVzaFRpbWVsaW5lKCk7XHJcbiAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICB2b2lkIHRoaXMucmVmcmVzaEJlaGF2aW9yKHRydWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteW8gOWFs++8muaJp+ihjOiEmuacrOWJjeimgeS4jeimgeehruiupCAqL1xyXG4gIHNldENvbmZpcm1TY3JpcHRzKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuY29uZmlybVNjcmlwdHMgPSB2YWx1ZTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIG5vcm1hbGl6ZURhdGEocmF3OiBQbHVnaW5EYXRhKTogUGx1Z2luRGF0YSB7XHJcbiAgICBjb25zdCBkYXRhOiBQbHVnaW5EYXRhID0gKHJhdyAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JykgPyByYXcgOiB7fTtcclxuICAgIGNvbnN0IGNvcGllczogQ29weURhdGFbXSA9IFtdO1xyXG4gICAgaWYgKEFycmF5LmlzQXJyYXkoZGF0YS5jb3BpZXMpKSB7XHJcbiAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBkYXRhLmNvcGllcykge1xyXG4gICAgICAgIGlmICghaXRlbSB8fCB0eXBlb2YgaXRlbS5pZCAhPT0gJ3N0cmluZycgfHwgIWl0ZW0uaWQpIGNvbnRpbnVlO1xyXG4gICAgICAgIGNvcGllcy5wdXNoKHtcclxuICAgICAgICAgIGlkOiBpdGVtLmlkLFxyXG4gICAgICAgICAgbmFtZTogU3RyaW5nKGl0ZW0ubmFtZSB8fCAn6Z2i5p2/JyksXHJcbiAgICAgICAgICBraW5kOiB0eXBlb2YgaXRlbS5raW5kID09PSAnc3RyaW5nJyA/IGl0ZW0ua2luZCA6ICdmbG9hdCcsXHJcbiAgICAgICAgICBmbG9hdDogaXRlbS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC55KVxyXG4gICAgICAgICAgICA/IHsgeDogaXRlbS5mbG9hdC54LCB5OiBpdGVtLmZsb2F0LnkgfVxyXG4gICAgICAgICAgICA6IG51bGwsXHJcbiAgICAgICAgICBmbG9hdFNpemU6IGl0ZW0uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdFNpemUuaClcclxuICAgICAgICAgICAgPyB7IHc6IGl0ZW0uZmxvYXRTaXplLncsIGg6IGl0ZW0uZmxvYXRTaXplLmggfVxyXG4gICAgICAgICAgICA6IG51bGwsXHJcbiAgICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoaXRlbS5oaWRkZW4pID8gaXRlbS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcclxuICAgICAgICAgIGdyaXBIaW50RG9uZTogaXRlbS5ncmlwSGludERvbmUgPT09IHRydWUsXHJcbiAgICAgICAgICBncmlwT3BlbnM6IE51bWJlci5pc0Zpbml0ZShpdGVtLmdyaXBPcGVucykgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKGl0ZW0uZ3JpcE9wZW5zIGFzIG51bWJlcikpIDogMCxcclxuICAgICAgICB9KTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgaWYgKCFjb3BpZXMubGVuZ3RoKSB7XHJcbiAgICAgIGNvcGllcy5wdXNoKHtcclxuICAgICAgICBpZDogJ21haW4nLFxyXG4gICAgICAgIG5hbWU6ICfkuLvpnaLmnb8nLFxyXG4gICAgICAgIGtpbmQ6IHR5cGVvZiBkYXRhLmtpbmQgPT09ICdzdHJpbmcnID8gZGF0YS5raW5kIDogJ2Zsb2F0JyxcclxuICAgICAgICBmbG9hdDogZGF0YS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KVxyXG4gICAgICAgICAgPyB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH1cclxuICAgICAgICAgIDogbnVsbCxcclxuICAgICAgICBmbG9hdFNpemU6IGRhdGEuZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcclxuICAgICAgICAgID8geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH1cclxuICAgICAgICAgIDogbnVsbCxcclxuICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoZGF0YS5oaWRkZW4pID8gZGF0YS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcbiAgICBkYXRhLmNvcGllcyA9IGNvcGllcztcclxuICAgIGRhdGEuY3VzdG9tID0gQXJyYXkuaXNBcnJheShkYXRhLmN1c3RvbSkgPyBkYXRhLmN1c3RvbS5maWx0ZXIoKGUpID0+IGUgJiYgZS5pZCAmJiBlLm5hbWUgJiYgZS50YXJnZXQpIDogW107XHJcbiAgICBkYXRhLnJlY2VudCA9IEFycmF5LmlzQXJyYXkoZGF0YS5yZWNlbnQpXHJcbiAgICAgID8gZGF0YS5yZWNlbnRcclxuICAgICAgICAuZmlsdGVyKChyKSA9PiByICYmIHR5cGVvZiByLmlkID09PSAnc3RyaW5nJyAmJiBOdW1iZXIuaXNGaW5pdGUoci5hdCkpXHJcbiAgICAgICAgLnNsaWNlKDAsIDE2KVxyXG4gICAgICAgIC5tYXAoKHIpID0+ICh7IGlkOiByLmlkLCBhdDogci5hdCB9KSlcclxuICAgICAgOiBbXTtcclxuICAgIGRhdGEuY29uZmlybVNjcmlwdHMgPSBkYXRhLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZTtcclxuICAgIGRhdGEuZGVmYXVsdEZvcm0gPSBkYXRhLmRlZmF1bHRGb3JtID09PSAnZmxvYXQnIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdib3R0b20nIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdsYXN0J1xyXG4gICAgICA/IGRhdGEuZGVmYXVsdEZvcm1cclxuICAgICAgOiAnbGFzdCc7XHJcbiAgICBkYXRhLmhvdmVyRXhwYW5kID0gZGF0YS5ob3ZlckV4cGFuZCAhPT0gZmFsc2U7XHJcbiAgICBkYXRhLnJlc3RvcmVGbG9hdCA9IGRhdGEucmVzdG9yZUZsb2F0ICE9PSBmYWxzZTtcclxuICAgIGRhdGEucmVjb3JkVGltZWxpbmUgPSBkYXRhLnJlY29yZFRpbWVsaW5lICE9PSBmYWxzZTtcclxuICAgIGRhdGEudGltZWxpbmVEYXlzID0gZGF0YS50aW1lbGluZURheXMgPT09IDcgfHwgZGF0YS50aW1lbGluZURheXMgPT09IDkwID8gZGF0YS50aW1lbGluZURheXMgOiAzMDtcclxuICAgIGRhdGEuZW50cnlPcmRlciA9IEFycmF5LmlzQXJyYXkoZGF0YS5lbnRyeU9yZGVyKVxyXG4gICAgICA/IFsuLi5uZXcgU2V0KGRhdGEuZW50cnlPcmRlci5maWx0ZXIoKGlkKSA9PiB0eXBlb2YgaWQgPT09ICdzdHJpbmcnICYmIGlkKSldXHJcbiAgICAgIDogW107XHJcbiAgICBkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gdHlwZW9mIGRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0KVxyXG4gICAgICA/IGRhdGEuYmVoYXZpb3JDbGVhcmVkQXRcclxuICAgICAgOiAwO1xyXG4gICAgZGF0YS5tb3Rpb24gPSBkYXRhLm1vdGlvbiA9PT0gJ2xpdGUnIHx8IGRhdGEubW90aW9uID09PSAnb2ZmJyA/IGRhdGEubW90aW9uIDogJ2Z1bGwnO1xyXG4gICAgZGF0YS5kZW5zaXR5ID0gZGF0YS5kZW5zaXR5ID09PSAnY29tZm9ydCcgPyAnY29tZm9ydCcgOiAnbm9ybWFsJztcclxuICAgIGRhdGEuc2l6ZVByZXNldCA9IGRhdGEuc2l6ZVByZXNldCA9PT0gJzcyMCcgfHwgZGF0YS5zaXplUHJlc2V0ID09PSAnbGFzdCcgPyBkYXRhLnNpemVQcmVzZXQgOiAnODQwJztcclxuICAgIGRhdGEuYWN0aXZlID0gdHlwZW9mIGRhdGEuYWN0aXZlID09PSAnc3RyaW5nJyAmJiBjb3BpZXMuc29tZSgoYykgPT4gYy5pZCA9PT0gZGF0YS5hY3RpdmUpXHJcbiAgICAgID8gZGF0YS5hY3RpdmVcclxuICAgICAgOiBjb3BpZXNbMF0uaWQ7XHJcbiAgICByZXR1cm4gZGF0YTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2NoZWR1bGVTYXZlKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcclxuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XHJcbiAgICAgIHRoaXMuZmx1c2hEYXRhKCk7XHJcbiAgICB9LCAyMDApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBmbHVzaERhdGEoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XHJcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcclxuICAgIH1cclxuICAgIGlmICh0aGlzLmNvcGllcy5zaXplKSB7XHJcbiAgICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocnQpID0+IHJ0LmRhdGEpO1xyXG4gICAgICB0aGlzLmRhdGEuYWN0aXZlID0gdGhpcy5hY3RpdmVJZDtcclxuICAgIH1cclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEua2luZDtcclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEuZmxvYXQ7XHJcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0U2l6ZTtcclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEuaGlkZGVuO1xyXG4gICAgdm9pZCB0aGlzLnNhdmVEYXRhKHRoaXMuZGF0YSkuY2F0Y2goKGUpID0+IGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDkv53lrZjmlbDmja7lpLHotKUnLCBlKSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFqOWxgOahpSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgaW5zdGFsbEJyaWRnZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJyaWRnZTogQnpIb21lQnJpZGdlID0ge1xyXG4gICAgICB2ZXJzaW9uOiAxLFxyXG4gICAgICByZWdpc3RlcjogKGVudHJ5OiBCekhvbWVFbnRyeSkgPT4ge1xyXG4gICAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoZW50cnkpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgdW5yZWdpc3RlcjogKGlkOiBzdHJpbmcpID0+IHtcclxuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoaWQpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgdW5yZWdpc3Rlck93bmVyOiAob3duZXI6IHN0cmluZykgPT4ge1xyXG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlckJ5T3duZXIob3duZXIpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgbGlzdDogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXHJcbiAgICAgIG9wZW46ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5ob3N0Lm9wZW4oKSxcclxuICAgIH07XHJcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xyXG4gIH1cclxufVxyXG5cclxuLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6TnrYnlvoUgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuaW50ZXJmYWNlIENvbW1hbmRzTGlrZSB7XHJcbiAgY29tbWFuZHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcclxuICBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bjtcclxufVxyXG5cclxuZnVuY3Rpb24gY29tbWFuZFJlYWR5KGFwcDogdW5rbm93biwgaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gIGNvbnN0IGNvbW1hbmRzID0gKGFwcCBhcyB7IGNvbW1hbmRzPzogQ29tbWFuZHNMaWtlIH0pPy5jb21tYW5kcz8uY29tbWFuZHM7XHJcbiAgcmV0dXJuICEhY29tbWFuZHMgJiYgT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eS5jYWxsKGNvbW1hbmRzLCBpZCk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHNsZWVwKG1zOiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcclxuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgbXMpKTtcclxufVxyXG5cclxuYXN5bmMgZnVuY3Rpb24gd2FpdEZvckNvbW1hbmQoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xyXG4gIGNvbnN0IGRlYWRsaW5lID0gRGF0ZS5ub3coKSArIHRpbWVvdXRNcztcclxuICBkbyB7XHJcbiAgICBpZiAoY29tbWFuZFJlYWR5KGFwcCwgaWQpKSByZXR1cm4gdHJ1ZTtcclxuICAgIGF3YWl0IHNsZWVwKDIwMCk7XHJcbiAgfSB3aGlsZSAoRGF0ZS5ub3coKSA8IGRlYWRsaW5lKTtcclxuICByZXR1cm4gY29tbWFuZFJlYWR5KGFwcCwgaWQpO1xyXG59XHJcbiIsICIvKipcbiAqIGJ6IOWGheWuuemmlumhteeahOOAjOWfn+WkluinguihqOOAje+8muWRveS7pCBpZCDihpIg5ZCN5a2XIC8g5ZOB54mM6ImyIC8g5o6S5L2N44CCXG4gKlxuICog6L+Z5pivKirlj6ror7vnmoTop4bop4nlr7npvZDooagqKu+8jOS4jeaYr+S4muWKoeaVsOaNru+8mlxuICog6YCa55So5YWl5Y+j5pys6Lqr5LiN5om/6L295Lu75L2V5Z+f55qE55+l6K+G77yM5L2G5pei54S26KaB5rGC44CM5rWu56qX5ZKMIGJ6IOmmlumhtemVv+W+l+S4gOagt+OAje+8jFxuICog5Z+f5ZCN44CB5Z+f6Imy44CB6KGM5bqP5bCx5b+F6aG75LiOIGJ6IOmmlumhte+8iHNyYy9ob21lL3NoYXJlZC50cyDnmoQgRE9NQUlOUyAvIERPTUFJTl9ET1TvvInlkIzmupDvvIxcbiAqIOWQpuWImeWQjOS4gOS7veeJiOW8j+S4i+S8muaYr+S4gOeJh+m7keWbvuagh+OAgeaLvOmfs+W6j+OAgeWSjOW4puaPkuS7tuWJjee8gOeahOihjOWQjeOAglxuICpcbiAqIOihqOWklueahOWRveS7pOeFp+aUtu+8jOiQveWcqOacq+WwvuOAgeeUqOS4reaAp+iJsuKAlOKAlGJ6IOS7peWQjuWKoOWfn+S4jemcgOimgeaUuei/memHjOS5n+S4jeS8mua8j+WFpeWPo+OAglxuICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgS25vd25FbnRyeSB7XG4gIC8qKiDmmL7npLrlkI3vvIhieiDpppbpobXlj6PlvoTvvJrljrvmjonlkb3ku6TlkI3ph4znmoTjgIxieiDCtyDjgI3liY3nvIDkuI7jgIzorqHliJIv6Z2i5p2/44CN6L+Z57G75ZCO57yA77yJICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIOWTgeeJjOiJsu+8iGJ6IOmmlumhtSBET01BSU5fRE9UIOWQjOWAvO+8iSAqL1xuICBjb2xvcjogc3RyaW5nO1xuICAvKiog5o6S5L2N77yIYnog6aaW6aG1IERPTUFJTlMg5pWw57uE6aG65bqPIMOXMTDvvIkgKi9cbiAgb3JkZXI6IG51bWJlcjtcbn1cblxuLyoqIOWGhee9ruS4ieS4qumFjeWll+aPkuS7tueahCBpZCDihpIg5o6S5L2N77yI5LiOIGJ6IOmmlumhteaKiuivu+S5pi/lpI3kuaAv6K6w6LSm5pys5aS55Zyo5Z+f5Lit6Ze055qE5L2N572u5LiA6Ie077yJICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OX09SREVSOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge1xuICAnYnotcmVhZGVyJzogNDAsXG4gICdiei1yZXZpZXcnOiA1MCxcbiAgJ2J6LWJpbGwnOiA4MCxcbn07XG5cbmV4cG9ydCBjb25zdCBLTk9XTl9FTlRSSUVTOiBSZWNvcmQ8c3RyaW5nLCBLbm93bkVudHJ5PiA9IHtcbiAgJ2J6LWRpYXJ5LW9wZW4nOiB7IG5hbWU6ICfml6XorrDmnKwnLCBjb2xvcjogJyNlNjczNDEnLCBvcmRlcjogMTAgfSxcbiAgJ2J6LW1lbW8tb3Blbic6IHsgbmFtZTogJ+Wkh+W/mOW9lScsIGNvbG9yOiAnI2U4NTkwYycsIG9yZGVyOiAyMCB9LFxuICAnYnotY2luZW1hLW9wZW4nOiB7IG5hbWU6ICflvbHpmaInLCBjb2xvcjogJyNlNjk1MWQnLCBvcmRlcjogMzAgfSxcbiAgJ2J6LXBvbW9kb3JvLW9wZW4nOiB7IG5hbWU6ICfnlarojITpkp8nLCBjb2xvcjogJyNlNTUzNGInLCBvcmRlcjogNjAgfSxcbiAgJ2J6LWZhdm9yaXRlcy1vcGVuJzogeyBuYW1lOiAn5pS26JeP5pysJywgY29sb3I6ICcjZjBiNDI5Jywgb3JkZXI6IDcwIH0sXG4gICdiei1jbGlwYm9vay1vcGVuJzogeyBuYW1lOiAn5Ymq6JeP5pysJywgY29sb3I6ICcjMmY5ZTVmJywgb3JkZXI6IDkwIH0sXG4gICdiei1wZW9wbGUtb3Blbic6IHsgbmFtZTogJ+iEuOiwsScsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxMDAgfSxcbiAgJ2J6LWtub3dsZWRnZS1vcGVuJzogeyBuYW1lOiAn55+l6K+G55uSJywgY29sb3I6ICcjYzI1NTlkJywgb3JkZXI6IDExMCB9LFxuICAnYnotYm9va3NoZWxmLW9wZW4nOiB7IG5hbWU6ICfkuablupMnLCBjb2xvcjogJyMzZDdiZDYnLCBvcmRlcjogMTIwIH0sXG4gICdiei1nYW1lc2hlbGYtb3Blbic6IHsgbmFtZTogJ+a4uOaIj+W6kycsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxMzAgfSxcbiAgJ2J6LXNlY29uZGJyYWluLW9wZW4nOiB7IG5hbWU6ICfnrKzkuozlpKfohJEnLCBjb2xvcjogJyNhMzNkMmEnLCBvcmRlcjogMTQwIH0sXG4gICdiei1iZWxvbmdpbmdzLW9wZW4nOiB7IG5hbWU6ICflvZLnianmnKwnLCBjb2xvcjogJyM0NWEzNWMnLCBvcmRlcjogMTUwIH0sXG4gICdiei1lbmNyeXB0LW9wZW4nOiB7IG5hbWU6ICfkv53pmanlupMnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTYwIH0sXG4gICdiei1wYXNzd29yZC12YXVsdC1vcGVuJzogeyBuYW1lOiAn5a+G56CB5pysJywgY29sb3I6ICcjYzlhMjI3Jywgb3JkZXI6IDE3MCB9LFxuICAnYnotZG9jay1vcGVuJzogeyBuYW1lOiAn5bel5YW35Z2eJywgY29sb3I6ICcjNWM3YzlhJywgb3JkZXI6IDE4MCB9LFxuICAnYnotc2V0dGluZ3MtcGFuZWwtb3Blbic6IHsgbmFtZTogJ+iuvue9ricsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxOTAgfSxcbn07XG5cbi8qKlxuICog5LiO5YaF572u5YWl5Y+j5ZCM5LmJ55qEIGJ6IOWRveS7pO+8muaUtuS6huS8muWHuueOsOS4pOihjOWQjOWQjeWFpeWPo++8iOWGhee9rueahOOAjOWkjeS5oOOAjeS4juWklumDqOeahFxuICog44CM5aSN5Lmg6K6h5YiS44CN5piv5ZCM5LiA5Lu25LqL77yJ77yM5pWF5Zyo5Y+R546w6Zi25q616Lez6L+H44CCXG4gKi9cbmV4cG9ydCBjb25zdCBTS0lQX0NPTU1BTkRTOiBSZWFkb25seVNldDxzdHJpbmc+ID0gbmV3IFNldChbJ2J6LXJldmlldy1vcGVuJ10pO1xuXG4vKiog6KGo5aSW5ZG95Luk55qE6JC95L2N77ya6YO95o6S5Zyo5YaF572u5LiO5bey55+l5Z+f5LmL5ZCO77yM5b285q2k5L+d5oyB5ZG95Luk6KGo6aG65bqPICovXG5leHBvcnQgY29uc3QgRkFMTEJBQ0tfT1JERVIgPSA5MDA7XG5cbmV4cG9ydCBmdW5jdGlvbiBrbm93bk9mKGlkOiBzdHJpbmcpOiBLbm93bkVudHJ5IHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIEtOT1dOX0VOVFJJRVNbaWRdO1xufVxuIiwgIi8qKlxuICog5YWl5Y+j5rOo5YaM6KGo77yaSG9tZSDkuI3lhoXnva7ku7vkvZXln5/vvIzlj6rmlLbjgIzliKvkurrnu5nnmoTlhaXlj6PjgI3jgIJcbiAqXG4gKiDkuKTkuKrmnaXmupDvvJpcbiAqICAxLiDoh6rliqjlj5HnjrDigJTigJTlkK/liqjml7bmiavkuIDpgY0gT2JzaWRpYW4g5ZG95Luk6KGo77yM5oqK5ZCE5o+S5Lu25rOo5YaM55qEIGAqLW9wZW5gIOexu+WRveS7pFxuICogICAgIO+8iGJ6IOeahOWfn+WFpeWPo+WwseaYr+i/meagt+adpeeahO+8jGBiei1kaWFyeS1vcGVuYCDov5nnp43miYHlubPlhpnms5XkuZ/orqTvvInmlLbmiJDlhaXlj6PvvJtcbiAqICAyLiDkuLvliqjms6jlhozigJTigJTlhbbku5bmj5Lku7bpgJrov4flhajlsYDmoaUgYHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKWAg5oqK6Ieq5bex55qE5YWl5Y+jXG4gKiAgICAg77yI5Zu+5qCHIC8g5ZCN56ewIC8g5ZG95Luk5oiW5Zue6LCD77yJ5Lqk57uZIEhvbWXjgIJcbiAqXG4gKiDms6jlhozooajlj6rnrqHjgIzmlLbjgI3vvIzkuI3norAgRE9N77yb6K6w5LiN5L2P44CM55So5oi36ZqQ6JeP5LqG5ZOq5Lqb44CN55Sx5o+S5Lu25pWw5o2u5bGC6LSf6LSj44CCXG4gKi9cblxuaW1wb3J0IHsgRkFMTEJBQ0tfT1JERVIsIFNLSVBfQ09NTUFORFMsIGtub3duT2YgfSBmcm9tICcuL2tub3duJztcblxuZXhwb3J0IHR5cGUgRW50cnlUYXJnZXRLaW5kID1cbiAgfCAnY29tbWFuZCdcbiAgfCAnbm90ZSdcbiAgfCAnZmlsZSdcbiAgfCAnaW1hZ2UnXG4gIHwgJ3ZpZGVvJ1xuICB8ICdhdWRpbydcbiAgfCAnbGluaydcbiAgfCAnc2NyaXB0JztcblxuLyoqIOeCueWHu+WFpeWPo+WQjuWOu+WTqu+8muWRveS7pOOAgeW6k+WGheaWh+S7tuOAgeWklumTvuaIluS4gOauteiEmuacrCAqL1xuZXhwb3J0IGludGVyZmFjZSBFbnRyeVRhcmdldCB7XG4gIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgLyoqIGNvbW1hbmQg55SoICovXG4gIGNvbW1hbmQ/OiBzdHJpbmc7XG4gIC8qKiDlupPlhoXmlofku7bvvIhub3RlL2ZpbGUvaW1hZ2UvdmlkZW8vYXVkaW8vc2NyaXB077yJ55So77yM6Lev5b6E55u45a+55bqT5qC5ICovXG4gIHBhdGg/OiBzdHJpbmc7XG4gIC8qKiBsaW5rIOeUqCAqL1xuICB1cmw/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lRW50cnkge1xuICAvKiog5ZSv5LiAIGlk77yI6Ieq5Yqo5Y+R546w55So5ZG95LukIGlk77yb5aSW6YOo5rOo5YaM55So5a+55pa557uZ55qEIGlk77yJICovXG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIGx1Y2lkZSDlm77moIflkI3vvJvnvLrnnIEgYm94ICovXG4gIGljb24/OiBzdHJpbmc7XG4gIC8qKiDlm77moIfpopzoibLvvIhieiDpppbpobXmjInln5/oibLnnYDoibLvvJvnvLrnnIHntKvvvIkgKi9cbiAgY29sb3I/OiBzdHJpbmc7XG4gIC8qKiDlia/moIfpopjvvJrkuIDlj6Xor53or7Tov5nkuKrlhaXlj6PmmK/lubLlmJvnmoQgKi9cbiAgZGVzYz86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWRveS7pCBpZO+8iOS4jiBydW4g5LqM6YCJ5LiA77yb6YO95pyJ5pe25LyY5YWIIHJ1bu+8iSAqL1xuICBjb21tYW5kPzogc3RyaW5nO1xuICAvKiog54K55Ye75omn6KGM55qE5Zue6LCD77yI5ZCM6L+b56iL5o+S5Lu25Y+v55u05o6l57uZ5Ye95pWw77yJICovXG4gIHJ1bj86ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xuICAvKiog5YaF5a655YWl5Y+j77ya5ZG95LukIC8g56yU6K6wIC8g5paH5Lu2IC8g6ZO+5o6lIC8g6ISa5pys77yI5pyJIHRhcmdldCDml7bkvJjlhYjkuo4gY29tbWFuZO+8iSAqL1xuICB0YXJnZXQ/OiBFbnRyeVRhcmdldDtcbiAgLyoqIOadpea6kOagh+etvu+8mmJ6IC8g5o+S5Lu2IGlkIC8g5omL5YqoICovXG4gIG93bmVyPzogc3RyaW5nO1xuICAvKiog5o6S5bqP5p2D6YeN77yI5bCP55qE5Zyo5YmN77yb57y655yB5oyJ5ZCN56ew77yJICovXG4gIG9yZGVyPzogbnVtYmVyO1xufVxuXG4vKiog6Ieq5Yqo5Y+R546w5pe255qE5ZG95Luk5Yik5a6a77ya5o+S5Lu25rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk5LiN5pS277yJICovXG5mdW5jdGlvbiBsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGlmICghKGJhcmUgPT09ICdvcGVuJyB8fCAvLW9wZW4kLy50ZXN0KGJhcmUpIHx8IC9eb3Blbi0vLnRlc3QoYmFyZSkpKSByZXR1cm4gZmFsc2U7XG4gIC8vIOaKpeWRiiAvIOWIhuaekCAvIOe7n+iuoSAvIOe7g+S5oCDov5nnsbvmmK/mn5DkuKrln5/nmoTlrZDlhaXlj6PvvIzkuI3mmK/pppbpobXkuIrnmoTkuIDooYxcbiAgaWYgKC8oXnwtKShxdWl6fHJlcG9ydHxhbmFseXNpc3xzdGF0c3xjaGVja3VwfGd1aWRlfGNoYW5nZWxvZ3xoZWxwfHNhbmRib3h8YW5vdGhlcikoLXwkKS9pLnRlc3QoYmFyZSkpIHJldHVybiBmYWxzZTtcbiAgLy8g6K6+572u6Z2i5p2/5pivIGJ6IOmmlumhteeahOS4gOihjO+8jOWFtuS9meOAjOiuvue9ruOAjeexu+WRveS7pOS7jeaYr+WtkOWFpeWPo1xuICBpZiAoL3NldHRpbmdzfHNldHVwL2kudGVzdChiYXJlKSAmJiBiYXJlICE9PSAnc2V0dGluZ3MtcGFuZWwtb3BlbicpIHJldHVybiBmYWxzZTtcbiAgcmV0dXJuIHRydWU7XG59XG5cbi8qKiDliaXmjonlkb3ku6TlkI3ph4znmoTmj5Lku7bliY3nvIDvvJpgYnogwrcg5pel6K6w5pysYCDihpIgYOaXpeiusOacrGDvvIxgRm9vOiDmiZPlvIDigKZgIOKGkiBg5omT5byA4oCmYCAqL1xuZnVuY3Rpb24gc3RyaXBQcmVmaXgobmFtZTogc3RyaW5nLCBwcmVmaXg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGVzY2FwZWQgPSBwcmVmaXgucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcbiAgY29uc3Qgb3V0ID0gbmFtZS5yZXBsYWNlKG5ldyBSZWdFeHAoYF5cXFxccyoke2VzY2FwZWR9XFxcXHMqW8K3Ou+8mlxcXFwtXVxcXFxzKmAsICdpJyksICcnKS50cmltKCk7XG4gIHJldHVybiBvdXQgfHwgbmFtZTtcbn1cblxuZXhwb3J0IGNsYXNzIEVudHJ5UmVnaXN0cnkge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgQnpIb21lRW50cnk+KCk7XG5cbiAgLyoqIOS4u+WKqOazqOWGjO+8iOmHjeWkjSBpZCDopobnm5bvvJtvd25lciDlj6/nlKjkuo7liIbnu4Qv5riF55CG77yJICovXG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmICghZW50cnk/LmlkIHx8ICFlbnRyeS5uYW1lKSByZXR1cm47XG4gICAgdGhpcy5lbnRyaWVzLnNldChlbnRyeS5pZCwge1xuICAgICAgaWNvbjogJ2JveCcsXG4gICAgICAuLi5lbnRyeSxcbiAgICAgIG93bmVyOiBlbnRyeS5vd25lciB8fCAnZXh0ZXJuYWwnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gIH1cblxuICB1bnJlZ2lzdGVyQnlPd25lcihvd25lcjogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBbaWQsIGVdIG9mIFsuLi50aGlzLmVudHJpZXNdKSB7XG4gICAgICBpZiAoZS5vd25lciA9PT0gb3duZXIpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgIH1cbiAgfVxuXG4gIGhhcyhpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5oYXMoaWQpO1xuICB9XG5cbiAgLyoqIOWFqOmDqOWFpeWPo++8iOaMiSBvcmRlciDmjpLvvJvlkIwgb3JkZXIg5L+d5oyB5rOo5YaM6aG65bqP77yM5LiN5YaN5oyJ5ZCN5a2X6YeN5o6S77yJICovXG4gIGxpc3QoKTogQnpIb21lRW50cnlbXSB7XG4gICAgY29uc3QgYWxsID0gWy4uLnRoaXMuZW50cmllcy52YWx1ZXMoKV07XG4gICAgLy8gQXJyYXkucHJvdG90eXBlLnNvcnQg5piv56iz5a6a5o6S5bqP77yab3JkZXIg55u45ZCM5Y2z5L+d5oyBIE1hcCDnmoTmj5LlhaXluo/vvIg9IGJ6IOWRveS7pOihqOeahOazqOWGjOW6j++8iVxuICAgIGFsbC5zb3J0KChhLCBiKSA9PiAoYS5vcmRlciA/PyBGQUxMQkFDS19PUkRFUikgLSAoYi5vcmRlciA/PyBGQUxMQkFDS19PUkRFUikpO1xuICAgIHJldHVybiBhbGw7XG4gIH1cblxuICAvKiog5LiOIGxpc3Qg5ZCM5LmJ77yM6K6+572uL+euoeeQhueVjOmdoueUqCAqL1xuICBhbGwoKTogQnpIb21lRW50cnlbXSB7XG4gICAgcmV0dXJuIHRoaXMubGlzdCgpO1xuICB9XG5cbiAgLyoqXG4gICAqIOS7jiBPYnNpZGlhbiDlkb3ku6Tooajoh6rliqjmlLblhaXlj6PjgIJcbiAgICog5Y+q5pS244CM5bey6KOF5o+S5Lu244CN5rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk55qE5YmN57yA5LiN5Zyo5o+S5Lu25riF5Y2V6YeM77yM5aSp54S25o6S6Zmk77yJ77yMXG4gICAqIOW3suazqOWGjOeahOWQjCBpZCDkuI3opobnm5bvvIjlpJbpg6jms6jlhozkvJjlhYjvvInvvJtgZXhjbHVkZWAg6YeM55qE5ZG95Luk77yI5YaF572u6YWN5aWX5o+S5Lu277yJ5LiN6YeN5aSN5pS244CCXG4gICAqXG4gICAqIOWRveS7pCBpZCDmnInkuKTnp43lhpnms5XvvIzpg73opoHorqTvvJpcbiAgICogICAtIGDmj5Lku7ZpZDrlkb3ku6RpZGDvvIhPYnNpZGlhbiDmoIflh4bvvInvvJtcbiAgICogICAtIGDmj5Lku7ZpZC3lkb3ku6RpZGDvvIhieiDns7vnmoTmiYHlubPlhpnms5XvvIzlpoIgYGJ6LWRpYXJ5LW9wZW5g77yJ44CCXG4gICAqIOaJgeW5s+WGmeazleayoeacieWGkuWPt++8jOS9huesrOS4gOauteS7jeaYr+aPkuS7tiBpZO+8jOaVheaMieesrOS4gOauteWOu+aPkuS7tua4heWNlemHjOaguOOAglxuICAgKi9cbiAgZGlzY292ZXIoYXBwOiB1bmtub3duLCBleGNsdWRlPzogUmVhZG9ubHlTZXQ8c3RyaW5nPik6IG51bWJlciB7XG4gICAgY29uc3QgYSA9IGFwcCBhcyB7XG4gICAgICBjb21tYW5kcz86IHsgY29tbWFuZHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9O1xuICAgICAgcGx1Z2lucz86IHsgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICB9O1xuICAgIGNvbnN0IGNvbW1hbmRzID0gYT8uY29tbWFuZHM/LmNvbW1hbmRzO1xuICAgIGNvbnN0IG1hbmlmZXN0cyA9IGE/LnBsdWdpbnM/Lm1hbmlmZXN0cyA/PyB7fTtcbiAgICBjb25zdCBwbHVnaW5JZHMgPSBuZXcgU2V0KE9iamVjdC5rZXlzKG1hbmlmZXN0cykpO1xuICAgIGlmICghY29tbWFuZHMgfHwgdHlwZW9mIGNvbW1hbmRzICE9PSAnb2JqZWN0JykgcmV0dXJuIDA7XG4gICAgbGV0IGFkZGVkID0gMDtcbiAgICBsZXQgZmFsbGJhY2sgPSAwO1xuICAgIGZvciAoY29uc3QgW2lkLCByYXddIG9mIE9iamVjdC5lbnRyaWVzKGNvbW1hbmRzKSkge1xuICAgICAgaWYgKGV4Y2x1ZGU/LmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKFNLSVBfQ09NTUFORFMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBjbWQgPSByYXcgYXMgeyBuYW1lPzogc3RyaW5nOyBpY29uPzogc3RyaW5nIH0gfCBudWxsO1xuICAgICAgaWYgKCFjbWQgfHwgdHlwZW9mIGNtZC5uYW1lICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgICBjb25zdCBzZXAgPSBpZC5pbmRleE9mKCc6Jyk7XG4gICAgICBsZXQgcHJlZml4OiBzdHJpbmc7XG4gICAgICBsZXQgYmFyZTogc3RyaW5nO1xuICAgICAgaWYgKHNlcCA+IDApIHtcbiAgICAgICAgcHJlZml4ID0gaWQuc2xpY2UoMCwgc2VwKTtcbiAgICAgICAgYmFyZSA9IGlkLnNsaWNlKHNlcCArIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZmxhdCA9IC9eKFthLXowLTldKyktKC4rKSQvLmV4ZWMoaWQpO1xuICAgICAgICBpZiAoIWZsYXQpIGNvbnRpbnVlO1xuICAgICAgICBwcmVmaXggPSBmbGF0WzFdO1xuICAgICAgICBiYXJlID0gZmxhdFsyXTtcbiAgICAgIH1cbiAgICAgIGlmICghcGx1Z2luSWRzLmhhcyhwcmVmaXgpKSBjb250aW51ZTtcbiAgICAgIGlmIChwcmVmaXggPT09ICdiei1ob21lJykgY29udGludWU7IC8vIOS4jeaUtuiHquW3sVxuICAgICAgaWYgKHByZWZpeCA9PT0gJ2J6JyAmJiBiYXJlID09PSAnaG9tZS1vcGVuJykgY29udGludWU7IC8vIGJ6IOeahOWGheWuuemmlumhteS4jiBIb21lIOWQjOS5ie+8jOWIq+aUtuaIkOWFpeWPo1xuICAgICAgaWYgKCFsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZSkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHRoaXMuZW50cmllcy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGtub3duID0ga25vd25PZihpZCk7XG4gICAgICB0aGlzLnJlZ2lzdGVyKHtcbiAgICAgICAgaWQsXG4gICAgICAgIG5hbWU6IGtub3duPy5uYW1lID8/IHN0cmlwUHJlZml4KGNtZC5uYW1lLCBwcmVmaXgpLFxuICAgICAgICBpY29uOiBjbWQuaWNvbiB8fCAnYm94JyxcbiAgICAgICAgY29sb3I6IGtub3duPy5jb2xvcixcbiAgICAgICAgLy8g6KGo5aSW5YWl5Y+j5rKh5pyJ5Y+v5L+h55qE5Ymv6aKY77yI5ZG95Luk5ZCN5bey57uP6K+05LqG5piv5bmy5LuA5LmI55qE77yJ77yM55WZ56m65q+U44CM5p2l6IeqIGJ644CN5bmy5YeAXG4gICAgICAgIGRlc2M6ICcnLFxuICAgICAgICBjb21tYW5kOiBpZCxcbiAgICAgICAgb3duZXI6IHByZWZpeCxcbiAgICAgICAgb3JkZXI6IGtub3duPy5vcmRlciA/PyBGQUxMQkFDS19PUkRFUiArIGZhbGxiYWNrKyssXG4gICAgICB9KTtcbiAgICAgIGFkZGVkKys7XG4gICAgfVxuICAgIHJldHVybiBhZGRlZDtcbiAgfVxufVxuXG4vKiog5YWo5bGA5qGl77ya5YW25LuW5o+S5Lu25ZyoIG9ubG9hZCDph4zmi7/liLAgSG9tZSDmj5Lku7blrp7kvovlkI7nlKggKi9cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lQnJpZGdlIHtcbiAgdmVyc2lvbjogMTtcbiAgcmVnaXN0ZXIoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZDtcbiAgdW5yZWdpc3Rlck93bmVyKG93bmVyOiBzdHJpbmcpOiB2b2lkO1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W107XG4gIG9wZW4oKTogdm9pZDtcbn1cblxuZXhwb3J0IGNvbnN0IEJSSURHRV9LRVkgPSAnYnpIb21lJztcbiIsICIvKipcclxuICog5YWl5Y+j6Z2i5p2/77yaSG9tZSDllK/kuIDnmoTlhoXlrrnlvaLmgIHigJTigJTkuIDlvKDjgIzlhaXlj6PmuIXljZXjgI3jgIJcclxuICpcclxuICog54mI5byPIDE6MSDlr7npvZAgZGVzaWduL2Zvcm1zLXByb3RvdHlwZS5odG1s77yaXHJcbiAqICAg5aS06KGM77ya6L+RIDcg5aSp5ZGo5Y6GICsg5pel5pyfICsg5Ymv5pysIGNoaXAgKyDlpI3liLYv5YWz6ZetXHJcbiAqICAg5Lik5qCP77ya5YWl5Y+j77yI5ZCr5LuK5aSp5Yqo6Z2Z77yJLyBMMiDliqjkvZzml7bpl7Tnur8gKyDmqKrmnaDmj5DnpLogKyDlvaLmgIHkuIvmi4lcclxuICogICDlrrnlmajmn6Xor6LvvJriiaQ1NTkg5Y2V5YiX77yI5pS25o6J5Y+z5qCP77yM5bqV6YOo5Ye65b2i5oCB6IO25ZuK77yJXHJcbiAqXHJcbiAqIOexu+WQjee7n+S4gCBiemhtLSDliY3nvIDvvJpieiDpppbpobXkuZ/nlKggLmJ6LWhvbWUtKiDkuIDlpZfvvIzkuKTkuKrmj5Lku7blkIzml7blkK/nlKjml7blkIzlkI3kvJrkupLnm7hcclxuICog6KaG55uW77yM5pWF6L+Z6YeM5Yi75oSP5LiN5aSN55So5a6D55qE57G75ZCN44CCXHJcbiAqL1xyXG5pbXBvcnQgeyBQbGF0Zm9ybSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcclxuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xyXG5cclxuZXhwb3J0IGludGVyZmFjZSBQYW5lbFJlY2VudCB7XHJcbiAgZW50cnk6IEJ6SG9tZUVudHJ5O1xyXG4gIHRpbWU6IHN0cmluZztcclxufVxyXG5cclxuLyoqIOaXtumXtOe6v+S4gOadoe+8muWFpeWPo+WQjSArIOWKqOS9nCArIOaXtumXtO+8m+WPquiusOWKqOS9nO+8jOS4jeaQrOato+aWhyAqL1xyXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsVGltZWxpbmVJdGVtIHtcclxuICAvKiog5LuK5aSpIC8g5pio5aSpIC8gOOaciDEy5pel77yb55So5LqO5YiG57uE5bCP5qCH6aKYICovXHJcbiAgZGF5Pzogc3RyaW5nO1xyXG4gIHRpbWU6IHN0cmluZztcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgdGl0bGU6IHN0cmluZztcclxuICBzdWI6IHN0cmluZztcclxuICBjb2xvcj86IHN0cmluZztcclxuICAvKiog5Y6f5aeL5pe26Ze05oiz77yI5a+85Ye655So77yb5ZGo5Y6G562b6YCJ5oyJ5a6D55qE5pys5Zyw5pelIGtleSDliIbnu4TvvIkgKi9cclxuICBhdD86IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IHR5cGUgUXVpY2tLaW5kID0gJ25ldycgfCAnc2VhcmNoJyB8ICdzZXR0aW5ncyc7XHJcblxyXG4vKiog6KGM5bC+5b6956ug55qE54q25oCB6Imy77yad2FybiA9IOacquWuieijhe+8iOeQpeePgO+8ie+8jG9mZiA9IOW3suWBnOeUqO+8iOeBsO+8iSAqL1xyXG5leHBvcnQgdHlwZSBCYWRnZUtpbmQgPSAnd2FybicgfCAnb2ZmJyB8IHVuZGVmaW5lZDtcclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxBcGkge1xyXG4gIGVudHJpZXMoKTogQnpIb21lRW50cnlbXTtcclxuICBydW4oZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcclxuICAvKiog6KGM5bC+54Gw5a2X77ya5aSW6YOo5o+S5Lu255qE5a6J6KOF54q25oCB5LyY5YWI5LqO5Ymv6aKYICovXHJcbiAgYmFkZ2U/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZztcclxuICAvKiog6K+l6KGM5piv5ZCm54Gw5YyW77yI5aSW6YOo5o+S5Lu25rKh6KOF5aW977yJICovXHJcbiAgZGltPyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xyXG4gIC8qKiDlvr3nq6DnirbmgIHoibLvvJrmnKrlronoo4UgLyDlt7LlgZznlKggKi9cclxuICBiYWRnZUtpbmQ/KGVudHJ5OiBCekhvbWVFbnRyeSk6IEJhZGdlS2luZDtcclxuICAvKiogaG92ZXIg6KGM5pe25b6956ug5o2i5oiQ55qE5LiL5LiA5q2l5paH5qGIICovXHJcbiAgYmFkZ2VBY3Rpb24/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB8IHVuZGVmaW5lZDtcclxuICAvKiog5LuK5aSp5pyJ5Yqo6Z2Z77ya5b2p54K56JC96Imy44CB6K6h5YWl44CMTiDkuKrlhaXlj6Pku4rlpKnmnInliqjpnZnjgI0gKi9cclxuICBob3Q/KGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW47XHJcbiAgLyoqIOWktOmDqOWkjeWItumSru+8muWkjeWItuW9k+WJjemdouadv+WJr+acrCAqL1xyXG4gIGR1cGxpY2F0ZT8oKTogdm9pZDtcclxuICAvKiog5aS06YOo5YWz6Zet6ZKuICovXHJcbiAgY2xvc2U/KCk6IHZvaWQ7XHJcbiAgLyoqIOWFpeWPo+WIl+agh+mimOWPs+S+p+eahOWKoOWPtyAqL1xyXG4gIGFkZD8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xyXG4gIC8qKiDlj7PkuIrop5Lpvb/ova7vvJrnurjmhJ/orr7nva7lsYIgKi9cclxuICBzZXR0aW5ncz8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xyXG4gIC8qKiDmnIDov5HmiZPlvIDov4fnmoTlhaXlj6PvvIjmnIDlpJogNCDmnaHvvJvml7bpl7Tnur/nvLrmlbDmja7ml7blm57pgIDnlKjvvIkgKi9cclxuICByZWNlbnQ/KCk6IFBhbmVsUmVjZW50W107XHJcbiAgLyoqIOaXtumXtOe6v++8iEwyIOWKqOS9nOe6p++8ie+8m+ayoeacieaVsOaNruaXtuaYvuekuuepuuaAgSAqL1xyXG4gIHRpbWVsaW5lPygpOiBQYW5lbFRpbWVsaW5lSXRlbVtdO1xyXG4gIC8qKiDml7bpl7Tnur/ohJrms6jnmoTmlbDmja7nuqfliKvvvJrmnInooYzkuLrmtYHlhpkgTDLvvIzlj6rmnInmnKzmnLrmiZPlvIDorrDlvZXlhpkgTDEgKi9cclxuICB0aW1lbGluZUxldmVsPygpOiBzdHJpbmc7XHJcbiAgLyoqIOaXtumXtOe6v+OAjE4g5Liq5YWl5Y+j5pyJ5Yqo6Z2Z44CN77ya5pyJ6KGM5Li65rWB5pe25oyJ6KGM5Li65rWB6YeM55qE5Z+f566XICovXHJcbiAgdGltZWxpbmVIb3Q/KCk6IG51bWJlcjtcclxuICAvKiog6KGM5Li65rWB6K+75Y+W5aSx6LSl77yabGl2ZSBkb3Qg6JC955Cl54+AICovXHJcbiAgdGltZWxpbmVFcnJvcj8oKTogYm9vbGVhbjtcclxuICAvKiog6Z2i5p2/6ZSA5q+B5YmN77yM5a6/5Li755So5p2l5pS25o6J5oyC5Zyo5aSW6Z2i55qE57q45oSf5bGCICovXHJcbiAgZGVzdHJveT8oKTogdm9pZDtcclxuICAvKiog5Y+z5qCP5b+r5o235pON5L2cICovXHJcbiAgcXVpY2s/KGtpbmQ6IFF1aWNrS2luZCk6IHZvaWQ7XHJcbiAgLyoqIOWJr+acrOWQje+8iOWktOihjCBjaGlwIOS4juW9ouaAgeiPnOWNleWktOmDqOWxleekuu+8iSAqL1xyXG4gIGNvcHlOYW1lPzogc3RyaW5nO1xyXG4gIC8qKiDlia/mnKzouqvku73oibLngrnvvIjlpI3liLbml7bmjInluo/lj7fliIbphY3vvIkgKi9cclxuICBjb3B5QWNjZW50Pzogc3RyaW5nO1xyXG4gIC8qKiDlvaLmgIHkuIvmi4nvvJrnm7TmjqXliIfliLDlj6bkuIDnp43lrr/kuLsgKi9cclxuICBwbGFjZT8oa2luZDogc3RyaW5nKTogdm9pZDtcclxufVxyXG5cclxuY29uc3QgU0hBUEVTOiBBcnJheTxbc3RyaW5nLCBzdHJpbmddPiA9IFtcclxuICBbJ2Zsb2F0JywgJ+a1rueqlyddLFxyXG4gIFsnbGVmdCcsICflt6bmoI/pobUnXSxcclxuICBbJ3JpZ2h0JywgJ+WPs+agj+mhtSddLFxyXG4gIFsndGFiJywgJ+agh+etvumhtSddLFxyXG4gIFsnYm90dG9tJywgJ+W6leagjyddLFxyXG4gIFsnaXNsYW5kJywgJ+eBteWKqOWymyddLFxyXG4gIFsnZWRnZS1sZWZ0JywgJ+W3pui0tOi+uSddLFxyXG4gIFsnZWRnZS1yaWdodCcsICflj7PotLTovrknXSxcclxuICBbJ3JpYmJvbicsICflm77moIfljLonXSxcclxuICBbJ3N0YXR1c2JhcicsICfnirbmgIHmoI8nXSxcclxuICBbJ2hlYWRlcicsICfpobXnnInlm77moIcnXSxcclxuXTtcclxuXHJcbi8qKiDnp7vliqjnq6/nirbmgIHmoI8gLyByaWJib24gLyDpobXnnIkgLyDlupXmoI/ov5nkupvljp/nlJ/lrr/kuLvkuI3kuIDlrprlrZjlnKjvvIzliKvmiornlKjmiLfpgIHov5vnnIvkuI3op4HnmoTlvaLmgIEgKi9cclxuY29uc3QgTU9CSUxFX1NIQVBFUyA9IG5ldyBTZXQoWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddKTtcclxuY29uc3Qgc2hhcGVzRm9yVWkgPSAoKTogQXJyYXk8W3N0cmluZywgc3RyaW5nXT4gPT4gKFxyXG4gIFBsYXRmb3JtLmlzTW9iaWxlID8gU0hBUEVTLmZpbHRlcigoW2tpbmRdKSA9PiBNT0JJTEVfU0hBUEVTLmhhcyhraW5kKSkgOiBTSEFQRVNcclxuKTtcclxuXHJcbi8qKiDkuI4gZm9ybXMtcHJvdG90eXBlIOWQjOS4gOWllyAyMMOXMjAg57q/5oCn5Zu+5qCH77yI5YaF6IGU77yM6YG/5YWNIEx1Y2lkZSDlnIbop5Iv5q+U5L6L5LiN5ZCM77yJICovXHJcbmNvbnN0IElDT05TOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gIGZsb2F0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHJlY3QgeD1cIjYuMlwiIHk9XCI3LjRcIiB3aWR0aD1cIjcuNlwiIGhlaWdodD1cIjQuOFwiIHJ4PVwiMVwiLz4nLFxyXG4gIGxlZnQ6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTggNC41djExXCIvPicsXHJcbiAgcmlnaHQ6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTEyIDQuNXYxMVwiLz4nLFxyXG4gIHRhYjogJzxyZWN0IHg9XCIzXCIgeT1cIjUuMlwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMC40XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMyA4LjZoMTRcIi8+PHBhdGggZD1cIk02LjIgOC42VjUuMlwiLz4nLFxyXG4gIGJvdHRvbTogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMyAxMi42aDE0XCIvPicsXHJcbiAgaXNsYW5kOiAnPHJlY3QgeD1cIjQuMlwiIHk9XCIzLjZcIiB3aWR0aD1cIjExLjZcIiBoZWlnaHQ9XCI0LjZcIiByeD1cIjIuM1wiLz4nLFxyXG4gICdlZGdlLWxlZnQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk01LjYgOHY0XCIvPicsXHJcbiAgJ2VkZ2UtcmlnaHQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk0xNC40IDh2NFwiLz4nLFxyXG4gIHJpYmJvbjogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxjaXJjbGUgY3g9XCI2LjZcIiBjeT1cIjguNlwiIHI9XCIuODVcIi8+PGNpcmNsZSBjeD1cIjYuNlwiIGN5PVwiMTEuNFwiIHI9XCIuODVcIi8+JyxcclxuICBzdGF0dXNiYXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuOGgxNFwiLz48cGF0aCBkPVwiTTEyLjQgMTUuMWgyLjZcIi8+JyxcclxuICBoZWFkZXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgOC4yaDE0XCIvPjxjaXJjbGUgY3g9XCIxNC42XCIgY3k9XCI2LjNcIiByPVwiLjhcIi8+JyxcclxuICBib29rOiAnPHBhdGggZD1cIk01LjIgMy40aDkuMWExIDEgMCAwIDEgMSAxdjExLjJhMSAxIDAgMCAxLTEgMUg1LjJhMSAxIDAgMCAxLTEtMVY0LjRhMSAxIDAgMCAxIDEtMVpcIi8+PHBhdGggZD1cIk04LjEgMy40djEzLjJcIi8+JyxcclxuICBjYXJkczogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNS42XCIgd2lkdGg9XCIxMS4yXCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNNi4yIDMuNmg5LjVhMSAxIDAgMCAxIDEgMXY5LjVcIi8+PHBhdGggZD1cIk02LjQgOS4yaDVcIi8+JyxcclxuICB3YWxsZXQ6ICc8cGF0aCBkPVwiTTMuNiA2LjRhMiAyIDAgMCAxIDItMmg4LjdhMSAxIDAgMCAxIDEgMXYxLjJcIi8+PHJlY3QgeD1cIjMuNlwiIHk9XCI2LjRcIiB3aWR0aD1cIjEyLjhcIiBoZWlnaHQ9XCI5LjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0xMi42IDExLjNoMy44XCIvPicsXHJcbiAgcGVuOiAnPHBhdGggZD1cIk0xMi45IDMuN2wzLjQgMy40TDcuMiAxNi4ybC00IC45LjktNFpcIi8+JyxcclxuICBtZW1vOiAnPHJlY3QgeD1cIjRcIiB5PVwiMy42XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03LjIgNy40aDUuNk03LjIgMTAuNGg0LjJcIi8+JyxcclxuICBzaGVsZjogJzxwYXRoIGQ9XCJNNCAzLjh2MTIuNE04LjYgMy44djEyLjRNMTMuMiAzLjh2MTIuNFwiLz48cGF0aCBkPVwiTTMgMTYuNmgxNFwiLz4nLFxyXG4gIGZpbG06ICc8cmVjdCB4PVwiMy40XCIgeT1cIjQuNlwiIHdpZHRoPVwiMTMuMlwiIGhlaWdodD1cIjEwLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03IDQuNnYxMC44TTEzIDQuNnYxMC44TTMuNCAxMGgxMy4yXCIvPicsXHJcbiAgY29weTogJzxyZWN0IHg9XCI3XCIgeT1cIjdcIiB3aWR0aD1cIjlcIiBoZWlnaHQ9XCI5XCIgcng9XCIxLjZcIi8+PHBhdGggZD1cIk0xMyA3VjUuNkExLjYgMS42IDAgMCAwIDExLjQgNEg1LjZBMS42IDEuNiAwIDAgMCA0IDUuNnY1LjhBMS42IDEuNiAwIDAgMCA1LjYgMTNIN1wiLz4nLFxyXG4gIHg6ICc8cGF0aCBkPVwiTTUgNWwxMCAxME0xNSA1TDUgMTVcIi8+JyxcclxuICBwbHVzOiAnPHBhdGggZD1cIk0xMCA0LjV2MTFNNC41IDEwaDExXCIvPicsXHJcbiAgc2VhcmNoOiAnPGNpcmNsZSBjeD1cIjlcIiBjeT1cIjlcIiByPVwiNVwiLz48cGF0aCBkPVwiTTEyLjggMTIuOGwzLjYgMy42XCIvPicsXHJcbiAgbW9yZTogJzxjaXJjbGUgY3g9XCI1XCIgY3k9XCIxMFwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTVcIiBjeT1cIjEwXCIgcj1cIjFcIi8+JyxcclxuICBncmlwOiAnPGNpcmNsZSBjeD1cIjdcIiBjeT1cIjZcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjZcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiN1wiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjEwXCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjdcIiBjeT1cIjE0XCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjEzXCIgY3k9XCIxNFwiIHI9XCIxXCIvPicsXHJcbiAgY2hldkxlZnQ6ICc8cGF0aCBkPVwiTTEyIDVsLTUgNSA1IDVcIi8+JyxcclxuICBjaGV2UmlnaHQ6ICc8cGF0aCBkPVwiTTggNWw1IDUtNSA1XCIvPicsXHJcbiAgY2hldkRvd246ICc8cGF0aCBkPVwiTTYgOGw0IDQgNC00XCIvPicsXHJcbiAgY2hlY2s6ICc8cGF0aCBkPVwiTTQuMiAxMC40bDMuNiAzLjYgOC04LjRcIi8+JyxcclxuICBmaWxlOiAnPHBhdGggZD1cIk01LjIgMy40aDUuOWwzLjkgMy45djkuNGExIDEgMCAwIDEtMSAxSDUuMmExIDEgMCAwIDEtMS0xVjQuNGExIDEgMCAwIDEgMS0xWlwiLz48cGF0aCBkPVwiTTExIDMuNHY0aDRcIi8+JyxcclxuICBmb2xkZXI6ICc8cGF0aCBkPVwiTTMuNSA2LjRhMiAyIDAgMCAxIDItMmgyLjlsMS41IDJoNC42YTIgMiAwIDAgMSAyIDJ2NS44YTIgMiAwIDAgMS0yIDJINS41YTIgMiAwIDAgMS0yLTJaXCIvPicsXHJcbiAgZ3JhcGg6ICc8Y2lyY2xlIGN4PVwiNlwiIGN5PVwiMTMuMlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwLjVcIiBjeT1cIjYuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1XCIgY3k9XCIxMlwiIHI9XCIxLjVcIi8+PHBhdGggZD1cIk03LjIgMTEuOWwyLjItMy43TTExLjkgNy41bDIuMiAzLjFcIi8+JyxcclxuICBzZXR0aW5nczogJzxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMi41XCIvPjxwYXRoIGQ9XCJNMTAgMy4ydjEuNU0xMCAxNS4zdjEuNU0xNi44IDEwaC0xLjVNNC43IDEwSDMuMk0xNC44IDUuMmwtMSAxTTYuMiAxMy44bC0xIDFNMTQuOCAxNC44bC0xLTFNNi4yIDYuMmwtMS0xXCIvPicsXHJcbiAgZ2VhcjogJzxwYXRoIGQ9XCJNOC4zIDMuNmgzLjRsLjQgMS42IDEuNC44IDEuNi0uNSAxLjcgMi45LTEuMiAxLjJ2MS42bDEuMiAxLjItMS43IDIuOS0xLjYtLjUtMS40LjgtLjQgMS42SDguM2wtLjQtMS42LTEuNC0uOC0xLjYuNS0xLjctMi45IDEuMi0xLjJ2LTEuNkwzLjIgOC40bDEuNy0yLjkgMS42LjUgMS40LS44WlwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjIuMlwiLz4nLFxyXG4gIGxheW91dDogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNOCA0LjV2MTFcIi8+JyxcclxuICBjYWxlbmRhcjogJzxyZWN0IHg9XCIzLjVcIiB5PVwiNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMlwiLz48cGF0aCBkPVwiTTMuNSA4LjRoMTNNNyAzLjV2M00xMyAzLjV2M1wiLz4nLFxyXG4gIHRvZG86ICc8cmVjdCB4PVwiNFwiIHk9XCI0XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyXCIgcng9XCIzXCIvPjxwYXRoIGQ9XCJNNy4yIDEwLjJsMiAyIDMuOC00XCIvPicsXHJcbiAgY2xvY2s6ICc8Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjZcIi8+PHBhdGggZD1cIk0xMCA2LjRWMTBsMi41IDEuNVwiLz4nLFxyXG4gIHJlcGVhdDogJzxwYXRoIGQ9XCJNNSA3LjZBNSA1IDAgMCAxIDE1IDlNMTUgMTIuNEE1IDUgMCAwIDEgNSAxMVwiLz48cGF0aCBkPVwiTTUgNC42djNoM00xNSAxNS40di0zaC0zXCIvPicsXHJcbiAgcGx1Z2luOiAnPHBhdGggZD1cIk03LjcgMy42YTIuMSAyLjEgMCAwIDEgNC4yIDB2MWgyLjJhMS4zIDEuMyAwIDAgMSAxLjMgMS4zdjIuMWgxYTIuMSAyLjEgMCAwIDEgMCA0LjJoLTF2Mi4xYTEuMyAxLjMgMCAwIDEtMS4zIDEuM2gtMi4ydi0xYTIuMSAyLjEgMCAwIDAtNC4yIDB2MUg1LjVhMS4zIDEuMyAwIDAgMS0xLjMtMS4zdi0yLjFoMWEyLjEgMi4xIDAgMCAwIDAtNC4yaC0xVjUuOWExLjMgMS4zIDAgMCAxIDEuMy0xLjNoMi4yWlwiLz4nLFxyXG4gIGNvbW1hbmQ6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNNi44IDhsMi4yIDIuMi0yLjIgMi4yTTEwLjYgMTIuNGgyLjhcIi8+JyxcclxuICBsaW5rOiAnPHBhdGggZD1cIk04LjIgMTEuOGwzLjYtMy42XCIvPjxwYXRoIGQ9XCJNNy4zIDYuMmwxLjQtMS40YTMuMiAzLjIgMCAwIDEgNC41IDQuNWwtMS40IDEuNFwiLz48cGF0aCBkPVwiTTEyLjcgMTMuOGwtMS40IDEuNGEzLjIgMy4yIDAgMCAxLTQuNS00LjVsMS40LTEuNFwiLz4nLFxyXG4gIGltYWdlOiAnPHJlY3QgeD1cIjMuNVwiIHk9XCI0LjVcIiB3aWR0aD1cIjEzXCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PGNpcmNsZSBjeD1cIjcuM1wiIGN5PVwiOC4xXCIgcj1cIjEuMVwiLz48cGF0aCBkPVwiTTQuNiAxMy42bDMuNC0zLjQgMi4zIDIuMyAxLjYtMS42IDMuNSAzLjVcIi8+JyxcclxuICB0ZXJtaW5hbDogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNC41XCIgd2lkdGg9XCIxMy42XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0zLjIgNy44aDEzLjZcIi8+PHBhdGggZD1cIk02LjMgMTAuNGwxLjkgMS43LTEuOSAxLjdNMTAuMyAxMy44aDNcIi8+JyxcclxuICB0cmFzaDogJzxwYXRoIGQ9XCJNNC41IDZoMTFNOCA2VjQuNWg0VjZNNiA2bC43IDkuNGExLjUgMS41IDAgMCAwIDEuNSAxLjRoMy42YTEuNSAxLjUgMCAwIDAgMS41LTEuNEwxNCA2XCIvPjxwYXRoIGQ9XCJNOC41IDl2NU0xMS41IDl2NVwiLz4nLFxyXG4gIGRvd25sb2FkOiAnPHBhdGggZD1cIk0xMCA0djhNNi41IDkuNUwxMCAxM2wzLjUtMy41XCIvPjxwYXRoIGQ9XCJNNC41IDE1LjVoMTFcIi8+JyxcclxufTtcclxuXHJcbi8qKiDlhoXnva4gLyDlt7Lnn6Xln5/lnKjljp/lnovph4znmoTlm77moIflj6PlkLvvvIjlhbbkvZnlhaXlj6Pku43lsIrph43mj5Lku7bnu5nnmoQgTHVjaWRlIOWbvuagh++8iSAqL1xyXG5jb25zdCBFTlRSWV9JQ09OOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gICdiei1yZWFkZXInOiAnYm9vaycsXHJcbiAgJ2J6LXJldmlldyc6ICdjYXJkcycsXHJcbiAgJ2J6LWJpbGwnOiAnd2FsbGV0JyxcclxuICAnYnotZGlhcnktb3Blbic6ICdwZW4nLFxyXG4gICdiei1tZW1vLW9wZW4nOiAnbWVtbycsXHJcbiAgJ2J6LWJvb2tzaGVsZi1vcGVuJzogJ3NoZWxmJyxcclxuICAnYnotY2luZW1hLW9wZW4nOiAnZmlsbScsXHJcbn07XHJcblxyXG5jb25zdCBXRUVLREFZUyA9IFsn5LiAJywgJ+S6jCcsICfkuIknLCAn5ZubJywgJ+S6lCcsICflha0nLCAn5pelJ107XHJcblxyXG5jb25zdCBTUExJVF9LRVkgPSAnYnotaG9tZS1wYW5lbC1zcGxpdCc7XHJcbmNvbnN0IERFRkFVTFRfU1BMSVQgPSAwLjQ2O1xyXG5cclxuZnVuY3Rpb24gaW5pdGlhbFNwbGl0KCk6IG51bWJlciB7XHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHJhdyA9IHBhcnNlRmxvYXQobG9jYWxTdG9yYWdlLmdldEl0ZW0oU1BMSVRfS0VZKSB8fCAnJyk7XHJcbiAgICBpZiAocmF3ID49IDAuMiAmJiByYXcgPD0gMC44KSByZXR1cm4gcmF3O1xyXG4gIH0gY2F0Y2gge1xyXG4gICAgLyog6ZqQ56eB5qih5byPIC8g5rKZ566x6YeMIGxvY2FsU3RvcmFnZSDkuI3lj6/nlKjlsLHnlKjpu5jorqTlgLwgKi9cclxuICB9XHJcbiAgcmV0dXJuIERFRkFVTFRfU1BMSVQ7XHJcbn1cclxuXHJcbmNvbnN0IHBhZDIgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xyXG5cclxuZnVuY3Rpb24gaWNvbihuYW1lOiBzdHJpbmcsIHNpemUgPSAxNik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGA8c3ZnIGNsYXNzPVwiaWNcIiB3aWR0aD1cIiR7c2l6ZX1cIiBoZWlnaHQ9XCIke3NpemV9XCIgdmlld0JveD1cIjAgMCAyMCAyMFwiIGZpbGw9XCJub25lXCJgXHJcbiAgICArIGAgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMS41XCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiIHN0cm9rZS1saW5lam9pbj1cInJvdW5kXCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+YFxyXG4gICAgKyBgJHtJQ09OU1tuYW1lXSB8fCAnJ308L3N2Zz5gO1xyXG59XHJcblxyXG5mdW5jdGlvbiBicmFuZChzaXplID0gMTYpOiBzdHJpbmcge1xyXG4gIHJldHVybiBgPHN2ZyBjbGFzcz1cImljIGJyYW5kbWFya1wiIHdpZHRoPVwiJHtzaXplfVwiIGhlaWdodD1cIiR7c2l6ZX1cIiB2aWV3Qm94PVwiMCAwIDIwIDIwXCIgZmlsbD1cImN1cnJlbnRDb2xvclwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPmBcclxuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwXCIgY3k9XCI0LjZcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxNS40XCIgY3k9XCI0LjZcIiByPVwiMS41XCIvPidcclxuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTUuNFwiIGN5PVwiMTBcIiByPVwiMS41XCIvPidcclxuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjE1LjRcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTUuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1LjRcIiBjeT1cIjE1LjRcIiByPVwiMS41XCIvPidcclxuICAgICsgJzwvc3ZnPic7XHJcbn1cclxuXHJcbi8qKiDnurjmhJ/lvLnlsYLlpI3nlKjpnaLmnb/nmoTlkIzkuIDlpZcgMjDDlzIwIOWbvuaghyAqL1xyXG5leHBvcnQgZnVuY3Rpb24gaWNvbkh0bWwobmFtZTogc3RyaW5nLCBzaXplID0gMTYpOiBzdHJpbmcge1xyXG4gIHJldHVybiBpY29uKG5hbWUsIHNpemUpO1xyXG59XHJcblxyXG4vKiDlrr/kuLvvvIjlupXmoI8gLyDlspsgLyDotLTovrkgLyDokL3ngrnmj5DnpLogLyDnurjniYfvvInkuZ/nlKjlkIzkuIDlpZflm77lvaLvvIzpgb/lhY0gTHVjaWRlIOS4jumdouadv+mHjOS4pOWJr+iEuCAqL1xyXG5leHBvcnQgZnVuY3Rpb24gYnJhbmRIdG1sKHNpemUgPSAxNik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGJyYW5kKHNpemUpO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gZm9ybUljb25IdG1sKGtpbmQ6IHN0cmluZywgc2l6ZSA9IDEyKTogc3RyaW5nIHtcclxuICByZXR1cm4gaWNvbihJQ09OU1traW5kXSA/IGtpbmQgOiAnZ3JpcCcsIHNpemUpO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gZW50cnlHbHlwaEh0bWwoZTogQnpIb21lRW50cnksIHNpemUgPSAxNyk6IHN0cmluZyB7XHJcbiAgY29uc3QgbmFtZSA9IEVOVFJZX0lDT05bZS5pZF0gfHwgKGUuaWNvbiAmJiBJQ09OU1tlLmljb25dID8gZS5pY29uIDogJycpO1xyXG4gIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCBzaXplKTtcclxuICByZXR1cm4gYDxzcGFuIGRhdGEtYnotbHVjaWRlPVwiJHtlc2NhcGVBdHRyKGUuaWNvbiB8fCAnYm94Jyl9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPmA7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGRheUtleU9mKHRzOiBudW1iZXIpOiBzdHJpbmcge1xyXG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0cyk7XHJcbiAgcmV0dXJuIGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIoZC5nZXREYXRlKCkpfWA7XHJcbn1cclxuXHJcbmV4cG9ydCBjbGFzcyBQYW5lbCB7XHJcbiAgcm9vdDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGFwaTogUGFuZWxBcGk7XHJcbiAgcHJpdmF0ZSBob3N0TGFiZWwgPSAn5rWu56qXJztcclxuICBwcml2YXRlIGhvc3RLaW5kID0gJ2Zsb2F0JztcclxuICBwcml2YXRlIGNvcHlOYW1lID0gJ+mdouadvyc7XHJcbiAgLyoqIOWFpeWPo+WIl+ihqOeahOa7muWKqOS9jee9ru+8muW9ouaAgeWIh+aNouWPquaQrCBET03vvIzkuI3or6Xlm57liLDpobbpg6ggKi9cclxuICBwcml2YXRlIGxpc3RTY3JvbGwgPSAwO1xyXG4gIC8qKiDml7bpl7Tnur/mu5rliqjkvY3nva7vvIzlkIznkIYgKi9cclxuICBwcml2YXRlIHRsU2Nyb2xsID0gMDtcclxuICAvKiog5Lik5qCP5q+U5L6L77yaMC4y4oCTMC4477yM6buY6K6kIDQ2JSAqL1xyXG4gIHByaXZhdGUgc3BsaXQgPSBpbml0aWFsU3BsaXQoKTtcclxuICAvKiog5ZGo5Y6G6YCJ5Lit55qE5pel5pyfIGtlee+8iFlZWVktTU0tRETvvInvvJtudWxsID0g5LuK5aSp77yI5LiN6L+H5ruk77yJICovXHJcbiAgcHJpdmF0ZSBzZWxlY3RlZERheTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOWFpeWPo+WIl+acrOWcsOi/h+a7pOivjSAqL1xyXG4gIHByaXZhdGUgZW50cnlRdWVyeSA9ICcnO1xyXG4gIC8qKiDkuI3lj6/op4HmnJ/pl7TooqvmoIfohI/vvJrkuIvmrKHmmL7npLrml7bmlbTku73ph43nlLsgKi9cclxuICBwcml2YXRlIGRpcnR5ID0gZmFsc2U7XHJcblxyXG4gIHByaXZhdGUgZm9ybU1lbnU6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBmb3JtTWVudVRyaWdnZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBvbkRvY0NsaWNrID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlRG9jQ2xpY2soZSk7XHJcbiAgcHJpdmF0ZSBvbkRvY0tleSA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZURvY0tleShlKTtcclxuICBwcml2YXRlIG9uU3BsaXRNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5xdWV1ZVNwbGl0RnJhbWUoZSk7XHJcbiAgcHJpdmF0ZSBvblNwbGl0VXAgPSAoKTogdm9pZCA9PiB0aGlzLmVuZFNwbGl0RHJhZygpO1xyXG4gIHByaXZhdGUgc3BsaXRCb2R5OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgc3BsaXRDYWNoZTogeyBwYWRMOiBudW1iZXI7IHBhZFI6IG51bWJlcjsgY29udGVudDogbnVtYmVyOyBsZWZ0OiBudW1iZXI7IHJhZjogbnVtYmVyOyB4OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgb25SZXNpemUgPSAoKTogdm9pZCA9PiB0aGlzLnJlZnJlc2hTY3JvbGxIaW50cygpO1xyXG5cclxuICBjb25zdHJ1Y3RvcihhcGk6IFBhbmVsQXBpKSB7XHJcbiAgICB0aGlzLmFwaSA9IGFwaTtcclxuICAgIHRoaXMuY29weU5hbWUgPSBhcGkuY29weU5hbWUgfHwgJ+mdouadvyc7XHJcbiAgfVxyXG5cclxuICAvKiog5bu65qC577yI5bmC562J77yJ77yb6L+U5Zue5YaF5a655qC5ICovXHJcbiAgZW5zdXJlKCk6IEhUTUxFbGVtZW50IHtcclxuICAgIGlmICh0aGlzLnJvb3Q/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5yb290O1xyXG4gICAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcm9vdC5jbGFzc05hbWUgPSAnYnotaG9tZS1ob3N0JztcclxuICAgIHJvb3QuaW5uZXJIVE1MID0gdGhpcy5mcmFtZUh0bWwoKTtcclxuICAgIHRoaXMucm9vdCA9IHJvb3Q7XHJcbiAgICB0aGlzLmJpbmQocm9vdCk7XHJcbiAgICB0aGlzLnJlbmRlcigpO1xyXG4gICAgcmV0dXJuIHJvb3Q7XHJcbiAgfVxyXG5cclxuICAvKiog5bey5bu65aW955qE5qC577yI5Y+v6IO95LiN5ZyoIERPTSDph4zvvIkgKi9cclxuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcclxuICAgIHJldHVybiB0aGlzLnJvb3Q7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHBhbmVsRWwoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcclxuICAgIHJldHVybiB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpID8/IG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiog5LiN5Y+v6KeB5Ymv5pys5Y+q5qCH6ISP77yac2hvdyDmtYHnqIvph4zlrr/kuLvkvJrlho3osIPkuIDmrKEgcmVuZGVyKCkgKi9cclxuICBtYXJrRGlydHkoKTogdm9pZCB7XHJcbiAgICB0aGlzLmRpcnR5ID0gdHJ1ZTtcclxuICB9XHJcblxyXG4gIGRlc3Ryb3koKTogdm9pZCB7XHJcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgIHRoaXMuZW5kU3BsaXREcmFnKCk7XHJcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5vblJlc2l6ZSk7XHJcbiAgICB0aGlzLmFwaS5kZXN0cm95Py4oKTtcclxuICAgIHRoaXMucm9vdD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLnJvb3QgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgc2V0SG9zdExhYmVsKGxhYmVsOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIHRoaXMuaG9zdExhYmVsID0gbGFiZWw7XHJcbiAgICB0aGlzLmhvc3RLaW5kID0gdGhpcy5ob3N0S2luZCB8fCAnZmxvYXQnO1xyXG4gICAgdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0tZm5hbWUnKS5mb3JFYWNoKChlbCkgPT4ge1xyXG4gICAgICBlbC50ZXh0Q29udGVudCA9IGxhYmVsO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiog5b2T5YmN5b2i5oCB77ya5ZCM5q2l5b2i5oCB6IO25ZuK44CB5LiL5ouJ5b2T5YmN6aG544CB5aS06YOo5b2i5oCB5Zu+5qCHICovXHJcbiAgc2V0SG9zdChraW5kOiBzdHJpbmcsIGxhYmVsOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgdGhpcy5ob3N0S2luZCA9IGtpbmQ7XHJcbiAgICB0aGlzLnNldEhvc3RMYWJlbChsYWJlbCk7XHJcbiAgICBjb25zdCBnbHlwaCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLWZvcm0tZ2x5cGhdJyk7XHJcbiAgICBpZiAoZ2x5cGgpIGdseXBoLmlubmVySFRNTCA9IGljb24oSUNPTlNba2luZF0gPyBraW5kIDogJ2xheW91dCcsIDE0KTtcclxuICAgIGlmICh0aGlzLmZvcm1NZW51KSB0aGlzLnN5bmNNZW51Q3VycmVudCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumHjOOAjOWkjeS9jSA0NiXjgI3nlKggKi9cclxuICByZXNldFNwbGl0KCk6IHZvaWQge1xyXG4gICAgdGhpcy5zcGxpdCA9IERFRkFVTFRfU1BMSVQ7XHJcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cclxuICAgIH1cclxuICB9XHJcblxyXG4gIHNldENvcHlOYW1lKG5hbWU6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgdGhpcy5jb3B5TmFtZSA9IG5hbWU7XHJcbiAgICBjb25zdCBjaGlwID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tY2hpcCcpO1xyXG4gICAgaWYgKGNoaXApIHtcclxuICAgICAgY2hpcC50aXRsZSA9IG5hbWU7XHJcbiAgICAgIGNoaXAucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWNoaXAtbicpPy5yZXBsYWNlQ2hpbGRyZW4obmFtZSk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBtZW51Q29weSA9IHRoaXMuZm9ybU1lbnU/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1mbWVudS1jb3B5Jyk7XHJcbiAgICBpZiAobWVudUNvcHkpIHtcclxuICAgICAgbWVudUNvcHkudGl0bGUgPSBuYW1lO1xyXG4gICAgICBtZW51Q29weS5yZXBsYWNlQ2hpbGRyZW4obmFtZSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWIhuWdl+mHjea4suafkyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIC8qKiDmlbTku73ph43nlLvvvJrlhaXlj6MgKyDml7bpl7Tnur8gKyBtZXRh44CC5a6/5Li7IHNob3cg5rWB56iL6LCD55SoICovXHJcbiAgcmVuZGVyKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgdGhpcy5kaXJ0eSA9IGZhbHNlO1xyXG4gICAgdGhpcy5yZW5kZXJFbnRyaWVzKCk7XHJcbiAgICB0aGlzLnJlbmRlclRpbWVsaW5lKCk7XHJcbiAgICB0aGlzLnJlbmRlck1ldGEoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlj6rph43nlLvlhaXlj6PliJfvvIjms6jlhozooaggLyDmmL7pmpAgLyDpobrluo8gLyDlvr3nq6DnirbmgIHlj5jljJbvvIkgKi9cclxuICByZW5kZXJFbnRyaWVzKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcclxuICAgIGNvbnN0IGxpc3QgPSByb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW50cmllcycpO1xyXG4gICAgaWYgKCFyb290IHx8ICFsaXN0KSByZXR1cm47XHJcbiAgICAvLyDku6XlvZPliY3lj6/op4bmu5rliqjkvY3nva7kuLrlh4bvvJrmu5rliqjkuovku7blj6/og73ov5jmsqHlm57lhpkgbGlzdFNjcm9sbO+8jOS4jeiDveaLvyAwIOWOu+mhtuaOieeUqOaIt+S9jee9rlxyXG4gICAgY29uc3QgcHJldlNjcm9sbCA9IGxpc3Quc2Nyb2xsVG9wO1xyXG4gICAgY29uc3QgYWxsID0gdGhpcy5hcGkuZW50cmllcygpO1xyXG4gICAgY29uc3QgcSA9IHRoaXMuZW50cnlRdWVyeS50cmltKCkudG9Mb3dlckNhc2UoKTtcclxuICAgIGNvbnN0IHZpc2libGUgPSBxID8gYWxsLmZpbHRlcigoZSkgPT4gZS5uYW1lLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkpIDogYWxsO1xyXG5cclxuICAgIGlmICghdmlzaWJsZS5sZW5ndGgpIHtcclxuICAgICAgbGlzdC5yZXBsYWNlQ2hpbGRyZW4oKTtcclxuICAgICAgbGlzdC5pbm5lckhUTUwgPSB0aGlzLmVtcHR5SHRtbCgpO1xyXG4gICAgICBsaXN0LnNjcm9sbFRvcCA9IDA7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICAvLyDmjIkgaWQga2V5ZWQgZGlmZu+8muW3suacieeahOihjOWOn+WcsOabtOaWsO+8jOe8uueahOihpe+8jOWkmuS9meeahOWIoO+8jOS4jeWGjeaVtOautSBpbm5lckhUTUxcclxuICAgICAgY29uc3QgZXhpc3RpbmcgPSBuZXcgTWFwPHN0cmluZywgSFRNTEVsZW1lbnQ+KCk7XHJcbiAgICAgIGZvciAoY29uc3Qgcm93IG9mIEFycmF5LmZyb20obGlzdC5jaGlsZHJlbikpIHtcclxuICAgICAgICBjb25zdCBpZCA9IChyb3cgYXMgSFRNTEVsZW1lbnQpLmRhdGFzZXQuZW50cnlJZCB8fCAnJztcclxuICAgICAgICBpZiAoaWQpIGV4aXN0aW5nLnNldChpZCwgcm93IGFzIEhUTUxFbGVtZW50KTtcclxuICAgICAgfVxyXG4gICAgICBjb25zdCB1c2VkID0gbmV3IFNldDxzdHJpbmc+KCk7XHJcbiAgICAgIGNvbnN0IGZyYWcgPSBkb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XHJcbiAgICAgIGZvciAoY29uc3QgZSBvZiB2aXNpYmxlKSB7XHJcbiAgICAgICAgbGV0IHJvdyA9IGV4aXN0aW5nLmdldChlLmlkKTtcclxuICAgICAgICBpZiAocm93KSB0aGlzLnVwZGF0ZVJvdyhyb3csIGUpO1xyXG4gICAgICAgIGVsc2Uge1xyXG4gICAgICAgICAgcm93ID0gdGhpcy5idWlsZFJvdyhlKTtcclxuICAgICAgICAgIHRoaXMudXBkYXRlUm93KHJvdywgZSk7XHJcbiAgICAgICAgfVxyXG4gICAgICAgIHVzZWQuYWRkKGUuaWQpO1xyXG4gICAgICAgIGZyYWcuYXBwZW5kQ2hpbGQocm93KTtcclxuICAgICAgfVxyXG4gICAgICBmb3IgKGNvbnN0IFtpZCwgcm93XSBvZiBleGlzdGluZykgaWYgKCF1c2VkLmhhcyhpZCkpIHJvdy5yZW1vdmUoKTtcclxuICAgICAgbGlzdC5yZXBsYWNlQ2hpbGRyZW4oZnJhZyk7XHJcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gcHJldlNjcm9sbDtcclxuICAgICAgZm9yIChjb25zdCByb3cgb2YgQXJyYXkuZnJvbShsaXN0LmNoaWxkcmVuKSkge1xyXG4gICAgICAgIGNvbnN0IHJvd0VsID0gcm93IGFzIEhUTUxFbGVtZW50O1xyXG4gICAgICAgIGNvbnN0IHNsb3QgPSByb3dFbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZWljIFtkYXRhLWx1Y2lkZV0nKTtcclxuICAgICAgICBjb25zdCBlbnRyeSA9IHZpc2libGUuZmluZCgoeCkgPT4geC5pZCA9PT0gcm93RWwuZGF0YXNldC5lbnRyeUlkKTtcclxuICAgICAgICBpZiAoZW50cnkgJiYgc2xvdCkgc2V0SWNvbihzbG90LCBzbG90LmRhdGFzZXQubHVjaWRlIHx8IGVudHJ5Lmljb24gfHwgJ2JveCcpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3QgY250ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtY291bnQ9XCJlbnRyaWVzXCJdJyk7XHJcbiAgICBpZiAoY250KSBjbnQudGV4dENvbnRlbnQgPSBwYWQyKHZpc2libGUubGVuZ3RoKTtcclxuICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQobGlzdCk7XHJcbiAgfVxyXG5cclxuICAvKiog5Y+q6YeN55S75pe26Ze057q/77yI6KGM5Li65rWBIC8g5omT5byA6K6w5b2VIC8g5ZGo5Y6G562b6YCJ5Y+Y5YyW77yJICovXHJcbiAgcmVuZGVyVGltZWxpbmUoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5yb290O1xyXG4gICAgY29uc3QgbGlzdCA9IHJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1saXN0Jyk7XHJcbiAgICBpZiAoIXJvb3QgfHwgIWxpc3QpIHJldHVybjtcclxuICAgIGNvbnN0IHJhdzogUGFuZWxUaW1lbGluZUl0ZW1bXSA9IHRoaXMuYXBpLnRpbWVsaW5lPy4oKSA/PyAodGhpcy5hcGkucmVjZW50Py4oKSA/PyBbXSkubWFwKChyKSA9PiAoe1xyXG4gICAgICB0aW1lOiByLnRpbWUsXHJcbiAgICAgIG5hbWU6IHIuZW50cnkubmFtZSxcclxuICAgICAgdGl0bGU6ICfmiZPlvIAnLFxyXG4gICAgICBzdWI6IHIuZW50cnkuZGVzYyB8fCAn5pyA6L+R5Yqo5L2cJyxcclxuICAgICAgY29sb3I6IHIuZW50cnkuY29sb3IsXHJcbiAgICB9KSk7XHJcbiAgICBjb25zdCBpdGVtcyA9IHRoaXMuc2VsZWN0ZWREYXlcclxuICAgICAgPyByYXcuZmlsdGVyKChpdCkgPT4gaXQuYXQgIT09IHVuZGVmaW5lZCAmJiBkYXlLZXlPZihpdC5hdCkgPT09IHRoaXMuc2VsZWN0ZWREYXkpXHJcbiAgICAgIDogcmF3O1xyXG5cclxuICAgIGNvbnN0IGNudCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWNudF0nKTtcclxuICAgIGlmIChjbnQpIHtcclxuICAgICAgaWYgKHRoaXMuc2VsZWN0ZWREYXkpIHtcclxuICAgICAgICBjb25zdCBkID0gbmV3IERhdGUoYCR7dGhpcy5zZWxlY3RlZERheX1UMDA6MDA6MDBgKTtcclxuICAgICAgICBjbnQudGV4dENvbnRlbnQgPSBgJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS4ke3BhZDIoZC5nZXREYXRlKCkpfSDCtyAke2l0ZW1zLmxlbmd0aH0g5Lu2YDtcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICBjb25zdCB0b2RheUNvdW50ID0gcmF3LmZpbHRlcigoeCkgPT4gIXguZGF5IHx8IHguZGF5ID09PSAn5LuK5aSpJykubGVuZ3RoO1xyXG4gICAgICAgIGNudC50ZXh0Q29udGVudCA9IGDku4rlpKkgJHt0b2RheUNvdW50fSDku7ZgO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICBjb25zdCBsZXZlbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWxldmVsXScpO1xyXG4gICAgaWYgKGxldmVsKSBsZXZlbC50ZXh0Q29udGVudCA9IHRoaXMuYXBpLnRpbWVsaW5lTGV2ZWw/LigpIHx8ICdMMSDCtyDmiZPlvIDorrDlvZUnO1xyXG5cclxuICAgIGlmICghaXRlbXMubGVuZ3RoKSB7XHJcbiAgICAgIGxpc3QucmVwbGFjZUNoaWxkcmVuKCk7XHJcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gdGhpcy5zZWxlY3RlZERheVxyXG4gICAgICAgID8gJzxkaXYgY2xhc3M9XCJiemhtLXRsLWVtcHR5XCI+6L+Z5LiA5aSp5rKh5pyJ6K6w5b2VPC9kaXY+J1xyXG4gICAgICAgIDogJzxkaXYgY2xhc3M9XCJiemhtLXRsLWVtcHR5XCI+6L+Y5rKh5pyJ5Yqo5L2cPC9kaXY+JztcclxuICAgICAgbGlzdC5zY3JvbGxUb3AgPSAwO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgY29uc3QgaHRtbDogc3RyaW5nW10gPSBbXTtcclxuICAgICAgbGV0IGxhc3REYXkgPSAnJztcclxuICAgICAgZm9yIChjb25zdCBpdCBvZiBpdGVtcykge1xyXG4gICAgICAgIGlmIChpdC5kYXkgJiYgaXQuZGF5ICE9PSBsYXN0RGF5KSB7XHJcbiAgICAgICAgICBsYXN0RGF5ID0gaXQuZGF5O1xyXG4gICAgICAgICAgLyog6aG26YOo5bey57uP5YaZ5LqG44CM5LuK5aSpIE4g5Lu244CN77yM5LuK5aSp5LiN5YaN6YeN5aSN5pel5aS077yb5Y+q5pyJ5pio5aSp5Y+K5pu05pep5omN5omT5YiG6ZqUICovXHJcbiAgICAgICAgICBpZiAoaXQuZGF5ICE9PSAn5LuK5aSpJykge1xyXG4gICAgICAgICAgICBjb25zdCBuID0gaXRlbXMuZmlsdGVyKCh4KSA9PiB4LmRheSA9PT0gaXQuZGF5KS5sZW5ndGg7XHJcbiAgICAgICAgICAgIGh0bWwucHVzaChgPGRpdiBjbGFzcz1cImJ6aG0tdGwtZGF5XCI+PHNwYW4+JHtlc2NhcGVIdG1sKGl0LmRheSl9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1tb25vXCI+JHtufSDku7Y8L3NwYW4+PC9kaXY+YCk7XHJcbiAgICAgICAgICB9XHJcbiAgICAgICAgfVxyXG4gICAgICAgIGh0bWwucHVzaCh0aGlzLnRpbWVsaW5lSXRlbUh0bWwoaXQpKTtcclxuICAgICAgfVxyXG4gICAgICBsaXN0LnJlcGxhY2VDaGlsZHJlbigpO1xyXG4gICAgICBsaXN0LmlubmVySFRNTCA9IGh0bWwuam9pbignJyk7XHJcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gdGhpcy50bFNjcm9sbDtcclxuICAgIH1cclxuICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQocm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tdGwtc2Nyb2xsJykpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWPqumHjeeUuyBtZXRhIOihjOS4juS4pOWkhCBsaXZlIGRvdO+8iOWKqOmdmeiuoeaVsCAvIOivu+WPlueKtuaAgeWPmOWMlu+8iSAqL1xyXG4gIHJlbmRlck1ldGEoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5yb290O1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICBjb25zdCBob3QgPSB0aGlzLmFwaS50aW1lbGluZUhvdD8uKCkgPz8gdGhpcy5hcGkuZW50cmllcygpLmZpbHRlcigoZSkgPT4gdGhpcy5hcGkuaG90Py4oZSkgPT09IHRydWUpLmxlbmd0aDtcclxuICAgIGNvbnN0IGVyciA9IHRoaXMuYXBpLnRpbWVsaW5lRXJyb3I/LigpID09PSB0cnVlO1xyXG4gICAgY29uc3Qgc3RhdGUgPSBlcnIgPyAnZXJyJyA6IGhvdCA+IDAgPyAnb24nIDogJ29mZic7XHJcblxyXG4gICAgY29uc3QgbWV0YVRleHQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1tZXRhLXRdJyk7XHJcbiAgICBpZiAobWV0YVRleHQpIG1ldGFUZXh0LnRleHRDb250ZW50ID0gZXJyID8gJ+WKqOS9nOiusOW9leivu+WPluWksei0pScgOiBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6Pku4rlpKnmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XHJcbiAgICB0aGlzLnNldExpdmVEb3Qocm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtbWV0YS1kb3RdJyksIHN0YXRlKTtcclxuXHJcbiAgICBjb25zdCBsaXZlVGV4dCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWxpdmVdJyk7XHJcbiAgICBpZiAobGl2ZVRleHQpIGxpdmVUZXh0LnRleHRDb250ZW50ID0gZXJyID8gJ+ivu+WPluWksei0pScgOiBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6NgIDogJ+ayoeacieWKqOmdmSc7XHJcbiAgICB0aGlzLnNldExpdmVEb3Qocm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtdGwtZG90XScpLCBzdGF0ZSk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNldExpdmVEb3QoZWw6IEhUTUxFbGVtZW50IHwgbnVsbCwgc3RhdGU6ICdvbicgfCAnb2ZmJyB8ICdlcnInKTogdm9pZCB7XHJcbiAgICBpZiAoIWVsKSByZXR1cm47XHJcbiAgICBlbC5jbGFzc05hbWUgPSBgYnpobS1saXZlIGJ6aG0tbGl2ZS0tJHtzdGF0ZX1gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB0aW1lbGluZUl0ZW1IdG1sKGl0OiBQYW5lbFRpbWVsaW5lSXRlbSk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBjb2xvciA9IGl0LmNvbG9yIHx8ICd2YXIoLS1hY2NlbnQpJztcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtaXRlbVwiIHN0eWxlPVwiLS1jOiR7ZXNjYXBlQXR0cihjb2xvcil9XCI+YFxyXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tdGwtdGltZVwiPiR7ZXNjYXBlSHRtbChpdC50aW1lKX08L3NwYW4+YFxyXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6aG0tdGwtbm9kZVwiPjxpPjwvaT48L3NwYW4+J1xyXG4gICAgICArICc8ZGl2IGNsYXNzPVwiYnpobS10bC1tYWluXCI+J1xyXG4gICAgICArIGA8ZGl2IGNsYXNzPVwiYnpobS10bC10aXRsZVwiPjxzcGFuIGNsYXNzPVwiYnpobS10bC1lblwiPiR7ZXNjYXBlSHRtbChpdC5uYW1lKX08L3NwYW4+ICR7ZXNjYXBlSHRtbChpdC50aXRsZSl9PC9kaXY+YFxyXG4gICAgICArIChpdC5zdWIgPyBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtc3ViXCI+JHtlc2NhcGVIdG1sKGl0LnN1Yil9PC9kaXY+YCA6ICcnKVxyXG4gICAgICArICc8L2Rpdj48L2Rpdj4nO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhaXlj6PooYwgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIGJ1aWxkUm93KGU6IEJ6SG9tZUVudHJ5KTogSFRNTEVsZW1lbnQge1xyXG4gICAgY29uc3Qgcm93ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICByb3cuY2xhc3NOYW1lID0gJ2J6aG0tZXJvdyc7XHJcbiAgICByb3cucm9sZSA9ICdidXR0b24nO1xyXG4gICAgcm93LnRhYkluZGV4ID0gMDtcclxuICAgIHJvdy5kYXRhc2V0LmVudHJ5SWQgPSBlLmlkO1xyXG4gICAgcm93LmlubmVySFRNTCA9XHJcbiAgICAgICc8c3BhbiBjbGFzcz1cImJ6aG0tZG90XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPidcclxuICAgICAgKyAnPHNwYW4gY2xhc3M9XCJiemhtLWVpY1wiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj4nXHJcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnpobS1lbm1cIj48L3NwYW4+J1xyXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6aG0tZWN0XCI+PC9zcGFuPic7XHJcbiAgICByZXR1cm4gcm93O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB1cGRhdGVSb3cocm93OiBIVE1MRWxlbWVudCwgZTogQnpIb21lRW50cnkpOiB2b2lkIHtcclxuICAgIGNvbnN0IGRpbSA9IHRoaXMuYXBpLmRpbT8uKGUpID09PSB0cnVlO1xyXG4gICAgY29uc3QgYmFkZ2UgPSB0aGlzLmFwaS5iYWRnZT8uKGUpIHx8ICcnO1xyXG4gICAgY29uc3Qga2luZCA9IHRoaXMuYXBpLmJhZGdlS2luZD8uKGUpO1xyXG4gICAgY29uc3QgYWN0aW9uID0gdGhpcy5hcGkuYmFkZ2VBY3Rpb24/LihlKTtcclxuICAgIGNvbnN0IGhvdCA9IHRoaXMuYXBpLmhvdD8uKGUpID09PSB0cnVlO1xyXG4gICAgY29uc3QgY29sb3IgPSBlLmNvbG9yIHx8ICd2YXIoLS1hY2NlbnQpJztcclxuXHJcbiAgICByb3cuY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS1lcm93LS1kaW0nLCBkaW0pO1xyXG4gICAgcm93LnRpdGxlID0gZS5kZXNjIHx8IGUubmFtZTtcclxuXHJcbiAgICBjb25zdCBkb3QgPSByb3cucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWRvdCcpO1xyXG4gICAgZG90Py5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLWRvdC0tb24nLCBob3QpO1xyXG5cclxuICAgIGNvbnN0IGVpYyA9IHJvdy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZWljJyk7XHJcbiAgICBpZiAoZWljKSB7XHJcbiAgICAgIGVpYy5zdHlsZS5jb2xvciA9IGNvbG9yO1xyXG4gICAgICBlaWMuaW5uZXJIVE1MID0gdGhpcy5lbnRyeUljb24oZSk7XHJcbiAgICB9XHJcbiAgICByb3cucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVubScpPy5yZXBsYWNlQ2hpbGRyZW4oZS5uYW1lKTtcclxuXHJcbiAgICBjb25zdCBlY3QgPSByb3cucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVjdCcpO1xyXG4gICAgaWYgKGVjdCkge1xyXG4gICAgICBlY3QuY2xhc3NOYW1lID0gJ2J6aG0tZWN0J1xyXG4gICAgICAgICsgKGtpbmQgPT09ICd3YXJuJyA/ICcgYnpobS1lY3QtLXdhcm4nIDogJycpXHJcbiAgICAgICAgKyAoa2luZCA9PT0gJ29mZicgPyAnIGJ6aG0tZWN0LS1vZmYnIDogJycpO1xyXG4gICAgICBjb25zdCBiYWRnZUh0bWwgPSBiYWRnZSA/IGA8c3BhbiBjbGFzcz1cImJ6aG0tZWN0LWJhZGdlXCI+JHtlc2NhcGVIdG1sKGJhZGdlKX08L3NwYW4+YCA6ICcnO1xyXG4gICAgICBjb25zdCBhY3RIdG1sID0gYWN0aW9uID8gYDxzcGFuIGNsYXNzPVwiYnpobS1lY3QtYWN0XCI+JHtlc2NhcGVIdG1sKGFjdGlvbil9PC9zcGFuPmAgOiAnJztcclxuICAgICAgZWN0LmlubmVySFRNTCA9IGJhZGdlSHRtbCArIGFjdEh0bWw7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVudHJ5SWNvbihlOiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBuYW1lID0gRU5UUllfSUNPTltlLmlkXSB8fCAoZS5pY29uICYmIElDT05TW2UuaWNvbl0gPyBlLmljb24gOiAnJyk7XHJcbiAgICBpZiAobmFtZSkgcmV0dXJuIGljb24obmFtZSwgMTcpO1xyXG4gICAgcmV0dXJuIGA8c3BhbiBkYXRhLWx1Y2lkZT1cIiR7ZXNjYXBlQXR0cihlLmljb24gfHwgJ2JveCcpfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBlbXB0eUh0bWwoKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tZW1wdHlcIj5cclxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LWljXCI+JHticmFuZCgyMCl9PC9zcGFuPlxyXG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktdFwiPui/mOayoeacieWFpeWPozwvc3Bhbj5cclxuICAgIDwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOmqqOaetuS4juS6i+S7tue7keWumiAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgZnJhbWVIdG1sKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBwY3QgPSBNYXRoLnJvdW5kKHRoaXMuc3BsaXQgKiAxMDApO1xyXG4gICAgY29uc3QgYWNjZW50ID0gdGhpcy5hcGkuY29weUFjY2VudCB8fCAndmFyKC0tYWNjZW50KSc7XHJcbiAgICByZXR1cm4gYFxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wYW5lbFwiPlxyXG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWdyaXBcIiByb2xlPVwiYnV0dG9uXCIgYXJpYS1sYWJlbD1cIuaLluWKqOWIh+aNouWBnOmdoOW9ouaAgVwiIHRpdGxlPVwi5ouW5Yqo77ya5rWu56qXIC8g5bem5qCP6aG1IC8g5Y+z5qCP6aG1IC8g5qCH562+6aG1IC8g5bqV5qCPIC8g54G15Yqo5bKbXCI+XHJcbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZ3JpcC1iYXJcIj48L3NwYW4+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0taGVhZFwiPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0td2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLov5HkuIPlpKlcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cclxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1oZWFkLWRpdlwiPjwvc3Bhbj5cclxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1kYXRlXCI+JHt0aGlzLmRhdGVUZXh0KCl9PC9zcGFuPlxyXG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWNoaXBcIiB0aXRsZT1cIiR7ZXNjYXBlSHRtbCh0aGlzLmNvcHlOYW1lKX1cIj5cclxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiemhtLWNoaXAtZG90XCIgc3R5bGU9XCItLWM6JHtlc2NhcGVBdHRyKGFjY2VudCl9XCI+PC9pPlxyXG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tY2hpcC1uXCI+JHtlc2NhcGVIdG1sKHRoaXMuY29weU5hbWUpfTwvc3Bhbj5cclxuICAgICAgICAgIDwvc3Bhbj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWhlYWQtYWN0c1wiPlxyXG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLS1mb3JtXCIgZGF0YS1mb3JtLW1lbnUgYXJpYS1oYXNwb3B1cD1cImxpc3Rib3hcIiBhcmlhLWV4cGFuZGVkPVwiZmFsc2VcIiBhcmlhLWxhYmVsPVwi5YiH5o2i5b2i5oCBXCIgdGl0bGU9XCLliIfmjaLlvaLmgIFcIj48c3BhbiBkYXRhLWZvcm0tZ2x5cGg+JHtpY29uKElDT05TW3RoaXMuaG9zdEtpbmRdID8gdGhpcy5ob3N0S2luZCA6ICdsYXlvdXQnLCAxNCl9PC9zcGFuPjwvYnV0dG9uPlxyXG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLS1jb3B5XCIgZGF0YS1ob21lLWNvcHkgYXJpYS1sYWJlbD1cIuWkjeWItumdouadv1wiIHRpdGxlPVwi5aSN5Yi26Z2i5p2/XCI+JHtpY29uKCdjb3B5JywgMTQpfTwvYnV0dG9uPlxyXG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiXCIgZGF0YS1zZXR0aW5ncy1vcGVuIGFyaWEtaGFzcG9wdXA9XCJkaWFsb2dcIiBhcmlhLWxhYmVsPVwi6K6+572uXCIgdGl0bGU9XCLorr7nva5cIj4ke2ljb24oJ2dlYXInLCAxNCl9PC9idXR0b24+XHJcbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2JcIiBkYXRhLWhvbWUtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiIHRpdGxlPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTQpfTwvYnV0dG9uPlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcC1ib2R5XCIgc3R5bGU9XCItLWJ6aG0tcC1sZWZ0OiR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JVwiPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZW50cmllcy1jb2wgYnpobS1wLWVudHJpZXNcIj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tY29sLWhlYWRcIj5cclxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+5YWl5Y+jPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1jbnRcIiBkYXRhLWNvdW50PVwiZW50cmllc1wiPjAwPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2IgYnpobS1pY2Itc21cIiBkYXRhLXNlYXJjaC10b2dnbGUgYXJpYS1sYWJlbD1cIui/h+a7pOWFpeWPo1wiIHRpdGxlPVwi6L+H5ruk5YWl5Y+jXCI+JHtpY29uKCdzZWFyY2gnLCAxMyl9PC9idXR0b24+XHJcbiAgICAgICAgICAgICAgPGlucHV0IHR5cGU9XCJ0ZXh0XCIgY2xhc3M9XCJiemhtLXNlYXJjaFwiIGRhdGEtc2VhcmNoLWlucHV0IHBsYWNlaG9sZGVyPVwi6L+H5ruk5YWl5Y+jXCIgYXJpYS1sYWJlbD1cIuaMieWQjeensOi/h+a7pOWFpeWPo1wiIGhpZGRlbj5cclxuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLXNtXCIgZGF0YS1hZGQgYXJpYS1oYXNwb3B1cD1cImRpYWxvZ1wiIGFyaWEtbGFiZWw9XCLmt7vliqDlhaXlj6NcIiB0aXRsZT1cIua3u+WKoOWFpeWPo1wiPiR7aWNvbigncGx1cycsIDEzKX08L2J1dHRvbj5cclxuICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWVudHJpZXMgYnpobS1ub3Njcm9sbFwiIGFyaWEtbGFiZWw9XCLlhaXlj6NcIj48L2Rpdj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWV0YVwiPlxyXG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1saXZlIGJ6aG0tbGl2ZS0tb2ZmXCIgZGF0YS1tZXRhLWRvdCBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+XHJcbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLW1ldGEtdFwiIGRhdGEtbWV0YS10PuS7iuWkqei/mOayoeacieWKqOmdmTwvc3Bhbj5cclxuICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXAtc3BsaXRcIiByb2xlPVwic2VwYXJhdG9yXCIgYXJpYS1vcmllbnRhdGlvbj1cInZlcnRpY2FsXCIgYXJpYS1sYWJlbD1cIuWIhumFjeWFpeWPo+S4juaXtumXtOe6v+eahOWuveW6plwiIGFyaWEtdmFsdWVtaW49XCIyMFwiIGFyaWEtdmFsdWVtYXg9XCI4MFwiIGFyaWEtdmFsdWVub3c9XCIke3BjdH1cIiBhcmlhLXZhbHVldGV4dD1cIuWFpeWPoyAke3BjdH0lIMK3IOaXtumXtOe6vyAkezEwMCAtIHBjdH0lXCIgdGFiaW5kZXg9XCIwXCIgdGl0bGU9XCLmi5bliqjliIbphY3kuKTmoI/lrr3luqYgwrcg5Y+M5Ye75aSN5L2NXCI+PGk+PC9pPjwvZGl2PlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcC10bFwiPlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS10bC1jYXJkXCI+XHJcbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtaGVhZFwiPlxyXG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuaXtumXtOe6vzwvc3Bhbj5cclxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS10bC1jbnRcIiBkYXRhLXRsLWNudD7ku4rlpKkgMCDku7Y8L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tdGwtbGl2ZVwiPjxzcGFuIGNsYXNzPVwiYnpobS1saXZlIGJ6aG0tbGl2ZS0tb2ZmXCIgZGF0YS10bC1kb3QgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPjxzcGFuIGRhdGEtdGwtbGl2ZT7msqHmnInliqjpnZk8L3NwYW4+PC9zcGFuPlxyXG4gICAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRsLXNjcm9sbCBiemhtLW5vc2Nyb2xsXCI+PGRpdiBjbGFzcz1cImJ6aG0tdGwtbGlzdFwiPjwvZGl2PjwvZGl2PlxyXG4gICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW5hcnJvd1wiPlxyXG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW56LXNlbFwiIGRhdGEtZm9ybS1tZW51IGFyaWEtaGFzcG9wdXA9XCJsaXN0Ym94XCIgYXJpYS1leHBhbmRlZD1cImZhbHNlXCIgdGl0bGU9XCLliIfmjaLlvaLmgIFcIj5cclxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuW9oiDmgIE8L3NwYW4+PGIgY2xhc3M9XCJiemhtLWZuYW1lXCI+JHtlc2NhcGVIdG1sKHRoaXMuaG9zdExhYmVsKX08L2I+JHtpY29uKCdjaGV2RG93bicsIDExKX1cclxuICAgICAgICAgIDwvYnV0dG9uPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbnotaGludFwiPuaLluS9j+mhtumDqOaoquadoO+8jOWPr+WBnOmdoOWIsOS7u+aEj+iQveeCuTwvZGl2PlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi/kSA3IOWkqeWAkuaOku+8muS7iuWkqeWcqOacgOW3pu+8jOW+gOWPs+i2iuaXqe+8iGJ6IOmmlumhteWQjOasvu+8m+S7iuWkqeeUqOWiqOWdl+agh+iusO+8iSAqL1xyXG4gIHByaXZhdGUgd2Vla0h0bWwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XHJcbiAgICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDc7IGkgKz0gMSkge1xyXG4gICAgICBjb25zdCBkID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gaSk7XHJcbiAgICAgIGNvbnN0IHdkID0gV0VFS0RBWVNbKGQuZ2V0RGF5KCkgKyA2KSAlIDddO1xyXG4gICAgICBjb25zdCBrZXkgPSBgJHtkLmdldEZ1bGxZZWFyKCl9LSR7cGFkMihkLmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKGQuZ2V0RGF0ZSgpKX1gO1xyXG4gICAgICBjb25zdCB0b2RheSA9IGkgPT09IDA7XHJcbiAgICAgIG91dC5wdXNoKFxyXG4gICAgICAgIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0td2ske3RvZGF5ID8gJyBiemhtLXdrLS1zZWwnIDogJyd9XCJgXHJcbiAgICAgICAgKyBgIGRhdGEtZGF5PVwiJHtrZXl9XCIgYXJpYS1wcmVzc2VkPVwiJHt0b2RheX1cIiBhcmlhLWxhYmVsPVwiJHt0b2RheSA/ICfku4rlpKknIDogYOWRqCR7d2R9YH1cIj5gXHJcbiAgICAgICAgKyBgPHNwYW4+JHt3ZH08L3NwYW4+PGI+JHtwYWQyKGQuZ2V0RGF0ZSgpKX08L2I+PC9idXR0b24+YCxcclxuICAgICAgKTtcclxuICAgIH1cclxuICAgIHJldHVybiBvdXQuam9pbignJyk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGRhdGVUZXh0KCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3Qgd2QgPSBXRUVLREFZU1sobm93LmdldERheSgpICsgNikgJSA3XTtcclxuICAgIHJldHVybiBgJHtub3cuZ2V0RnVsbFllYXIoKX0uJHtwYWQyKG5vdy5nZXRNb250aCgpICsgMSl9LiR7cGFkMihub3cuZ2V0RGF0ZSgpKX0gYFxyXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZGltXCI+5ZGoJHt3ZH08L3NwYW4+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYmluZChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKTtcclxuICAgIGxpc3Q/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHtcclxuICAgICAgaWYgKGxpc3QuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy5saXN0U2Nyb2xsID0gbGlzdC5zY3JvbGxUb3A7XHJcbiAgICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQobGlzdCk7XHJcbiAgICB9KTtcclxuICAgIGNvbnN0IHRsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tdGwtbGlzdCcpO1xyXG4gICAgY29uc3QgdGxTY3JvbGwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1zY3JvbGwnKTtcclxuICAgIHRsPy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7XHJcbiAgICAgIGlmICh0bC5jbGllbnRIZWlnaHQgPiAwKSB0aGlzLnRsU2Nyb2xsID0gdGwuc2Nyb2xsVG9wO1xyXG4gICAgfSk7XHJcbiAgICB0bFNjcm9sbD8uYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4gdGhpcy5yZWZyZXNoU2Nyb2xsSGludCh0bFNjcm9sbCkpO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMub25SZXNpemUpO1xyXG5cclxuICAgIGNvbnN0IHNwbGl0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xyXG4gICAgc3BsaXQ/LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuc3RhcnRTcGxpdChlKSk7XHJcbiAgICBzcGxpdD8uYWRkRXZlbnRMaXN0ZW5lcignZGJsY2xpY2snLCAoKSA9PiB0aGlzLnJlc2V0U3BsaXQoKSk7XHJcbiAgICBzcGxpdD8uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB0aGlzLm9uU3BsaXRLZXkoZSkpO1xyXG4gICAgdGhpcy5hcHBseVNwbGl0KCk7XHJcblxyXG4gICAgcm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0td2snKS5mb3JFYWNoKChlbCkgPT4ge1xyXG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2VsZWN0RGF5KGVsKSk7XHJcbiAgICB9KTtcclxuXHJcbiAgICB0aGlzLmJpbmRTZWFyY2gocm9vdCk7XHJcblxyXG4gICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcclxuICAgICAgY29uc3Qgcm93ID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tZXJvdycpO1xyXG4gICAgICBpZiAoIXJvdykgcmV0dXJuO1xyXG4gICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykge1xyXG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgICAgICByb3cuY2xpY2soKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcbiAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jb3B5XScpKSB7XHJcbiAgICAgICAgdGhpcy5hcGkuZHVwbGljYXRlPy4oKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1ob21lLWNsb3NlXScpKSB7XHJcbiAgICAgICAgdGhpcy5hcGkuY2xvc2U/LigpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLXNldHRpbmdzLW9wZW5dJykpIHtcclxuICAgICAgICBjb25zdCBwYW5lbCA9IHRoaXMucGFuZWxFbCgpO1xyXG4gICAgICAgIGlmIChwYW5lbCkgdGhpcy5hcGkuc2V0dGluZ3M/LihwYW5lbCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtYWRkXScpKSB7XHJcbiAgICAgICAgY29uc3QgcGFuZWwgPSB0aGlzLnBhbmVsRWwoKTtcclxuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLmFkZD8uKHBhbmVsKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgY29uc3QgdHJpZ2dlciA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1tZW51XScpO1xyXG4gICAgICBpZiAodHJpZ2dlcikge1xyXG4gICAgICAgIHRoaXMudG9nZ2xlRm9ybU1lbnUodHJpZ2dlcik7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGNvbnN0IHJvdyA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtZW50cnktaWRdJyk7XHJcbiAgICAgIGlmICghcm93KSByZXR1cm47XHJcbiAgICAgIGNvbnN0IGlkID0gcm93LmRhdGFzZXQuZW50cnlJZCB8fCAnJztcclxuICAgICAgY29uc3QgZW50cnkgPSB0aGlzLmFwaS5lbnRyaWVzKCkuZmluZCgoeCkgPT4geC5pZCA9PT0gaWQpO1xyXG4gICAgICBpZiAoZW50cnkpIHRoaXMuYXBpLnJ1bihlbnRyeSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5pys5Zyw6L+H5rukIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBiaW5kU2VhcmNoKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCB0b2dnbGUgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZWFyY2gtdG9nZ2xlXScpO1xyXG4gICAgY29uc3QgaW5wdXQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJ1tkYXRhLXNlYXJjaC1pbnB1dF0nKTtcclxuICAgIGlmICghdG9nZ2xlIHx8ICFpbnB1dCkgcmV0dXJuO1xyXG5cclxuICAgIGNvbnN0IHNob3dJbnB1dCA9IChzaG93OiBib29sZWFuKTogdm9pZCA9PiB7XHJcbiAgICAgIGlucHV0LmhpZGRlbiA9ICFzaG93O1xyXG4gICAgICB0b2dnbGUuY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS1pcy1vbicsIHNob3cpO1xyXG4gICAgICBpZiAoc2hvdykgaW5wdXQuZm9jdXMoKTtcclxuICAgIH07XHJcblxyXG4gICAgdG9nZ2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xyXG4gICAgICBpZiAoaW5wdXQuaGlkZGVuKSB7XHJcbiAgICAgICAgc2hvd0lucHV0KHRydWUpO1xyXG4gICAgICB9IGVsc2Uge1xyXG4gICAgICAgIHRoaXMuZW50cnlRdWVyeSA9ICcnO1xyXG4gICAgICAgIGlucHV0LnZhbHVlID0gJyc7XHJcbiAgICAgICAgc2hvd0lucHV0KGZhbHNlKTtcclxuICAgICAgICB0aGlzLnJlbmRlckVudHJpZXMoKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcblxyXG4gICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XHJcbiAgICAgIHRoaXMuZW50cnlRdWVyeSA9IGlucHV0LnZhbHVlO1xyXG4gICAgICB0aGlzLnJlbmRlckVudHJpZXMoKTtcclxuICAgIH0pO1xyXG4gICAgLy8g5Y+q5Zyo6L6T5YWl5qGG5YaF5aSE55CG5oyJ6ZSu77yM5LiN5oqiIE9ic2lkaWFuIOWFqOWxgOW/q+aNt+mUrlxyXG4gICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XHJcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcclxuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgICB0aGlzLmVudHJ5UXVlcnkgPSAnJztcclxuICAgICAgICBpbnB1dC52YWx1ZSA9ICcnO1xyXG4gICAgICAgIHRoaXMucmVuZGVyRW50cmllcygpO1xyXG4gICAgICAgIGlucHV0LmJsdXIoKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWRqOWOhuetm+mAiSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgc2VsZWN0RGF5KGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgY29uc3Qga2V5ID0gZWwuZGF0YXNldC5kYXkgfHwgJyc7XHJcbiAgICBjb25zdCB0b2RheUtleSA9IGRheUtleU9mKERhdGUubm93KCkpO1xyXG4gICAgLy8g54K55LuK5aSpID0g5aSN5L2N5Yiw5LiN6L+H5ruk77yb54K56Z2e5LuK5aSp5YaN5YiHL+WPlua2iOmAieS4rVxyXG4gICAgdGhpcy5zZWxlY3RlZERheSA9IGtleSA9PT0gdG9kYXlLZXkgPyBudWxsIDogdGhpcy5zZWxlY3RlZERheSA9PT0ga2V5ID8gbnVsbCA6IGtleTtcclxuICAgIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXdrJykuZm9yRWFjaCgoeCkgPT4ge1xyXG4gICAgICBjb25zdCBvbiA9IHRoaXMuc2VsZWN0ZWREYXlcclxuICAgICAgICA/IHguZGF0YXNldC5kYXkgPT09IHRoaXMuc2VsZWN0ZWREYXlcclxuICAgICAgICA6IHguZGF0YXNldC5kYXkgPT09IHRvZGF5S2V5O1xyXG4gICAgICB4LmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0td2stLXNlbCcsIG9uKTtcclxuICAgICAgeC5zZXRBdHRyaWJ1dGUoJ2FyaWEtcHJlc3NlZCcsIFN0cmluZyhvbikpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLnJlbmRlclRpbWVsaW5lKCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWIhuWJsue6vyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgYXBwbHlTcGxpdCgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wLWJvZHknKTtcclxuICAgIGNvbnN0IHNwbGl0ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xyXG4gICAgaWYgKCFib2R5KSByZXR1cm47XHJcbiAgICBib2R5LnN0eWxlLnNldFByb3BlcnR5KCctLWJ6aG0tcC1sZWZ0JywgYCR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JWApO1xyXG4gICAgaWYgKHNwbGl0KSB7XHJcbiAgICAgIGNvbnN0IHBjdCA9IE1hdGgucm91bmQodGhpcy5zcGxpdCAqIDEwMCk7XHJcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZW5vdycsIFN0cmluZyhwY3QpKTtcclxuICAgICAgc3BsaXQuc2V0QXR0cmlidXRlKCdhcmlhLXZhbHVldGV4dCcsIGDlhaXlj6MgJHtwY3R9JSDCtyDml7bpl7Tnur8gJHsxMDAgLSBwY3R9JWApO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzdGFydFNwbGl0KGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xyXG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICBjb25zdCBib2R5ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1ib2R5Jyk7XHJcbiAgICBjb25zdCBzcGxpdCA9IGUuY3VycmVudFRhcmdldCBhcyBIVE1MRWxlbWVudDtcclxuICAgIGlmICghYm9keSkgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgLy8g5ouW5Yqo5byA5aeL57yT5a2Y5biD5bGA5YC877yabW92ZSDluKfph4zlj6rnrpfmr5TkvovvvIzkuI3lho3or7sgY29tcHV0ZWQgc3R5bGUgLyBjbGllbnRXaWR0aFxyXG4gICAgY29uc3Qgc3R5bGVzID0gZ2V0Q29tcHV0ZWRTdHlsZShib2R5KTtcclxuICAgIGNvbnN0IHBhZEwgPSBwYXJzZUZsb2F0KHN0eWxlcy5wYWRkaW5nTGVmdCkgfHwgMDtcclxuICAgIGNvbnN0IHBhZFIgPSBwYXJzZUZsb2F0KHN0eWxlcy5wYWRkaW5nUmlnaHQpIHx8IDA7XHJcbiAgICBjb25zdCByZWN0ID0gYm9keS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGNvbnN0IGNvbnRlbnQgPSBib2R5LmNsaWVudFdpZHRoIC0gcGFkTCAtIHBhZFI7XHJcbiAgICB0aGlzLnNwbGl0Qm9keSA9IGJvZHk7XHJcbiAgICB0aGlzLnNwbGl0Q2FjaGUgPSB7IHBhZEwsIHBhZFIsIGNvbnRlbnQsIGxlZnQ6IHJlY3QubGVmdCwgcmFmOiAwLCB4OiBlLmNsaWVudFggfTtcclxuICAgIHNwbGl0LmNsYXNzTGlzdC5hZGQoJ2J6aG0tcC1zcGxpdC0tZHJhZycpO1xyXG4gICAgYm9keS5jbGFzc0xpc3QuYWRkKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25TcGxpdE1vdmUpO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdGhpcy5vblNwbGl0VXApO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25TcGxpdFVwKTtcclxuICAgIHRoaXMucXVldWVTcGxpdEZyYW1lKGUpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBxdWV1ZVNwbGl0RnJhbWUoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuc3BsaXRDYWNoZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5zcGxpdENhY2hlLnggPSBlLmNsaWVudFg7XHJcbiAgICBpZiAodGhpcy5zcGxpdENhY2hlLnJhZikgcmV0dXJuO1xyXG4gICAgdGhpcy5zcGxpdENhY2hlLnJhZiA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB0aGlzLmFwcGx5U3BsaXREcmFnKCkpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhcHBseVNwbGl0RHJhZygpOiB2b2lkIHtcclxuICAgIGNvbnN0IGNhY2hlID0gdGhpcy5zcGxpdENhY2hlO1xyXG4gICAgaWYgKCFjYWNoZSkgcmV0dXJuO1xyXG4gICAgY2FjaGUucmFmID0gMDtcclxuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcclxuICAgIGlmICghYm9keSB8fCBjYWNoZS5jb250ZW50IDw9IDApIHJldHVybjtcclxuICAgIGNvbnN0IHggPSBjYWNoZS54IC0gY2FjaGUubGVmdCAtIGNhY2hlLnBhZEw7XHJcbiAgICBjb25zdCBtaW4gPSAyMDAgLyBjYWNoZS5jb250ZW50O1xyXG4gICAgY29uc3QgbWF4ID0gKGNhY2hlLmNvbnRlbnQgLSAyNDAgLSAxNCkgLyBjYWNoZS5jb250ZW50O1xyXG4gICAgY29uc3QgbmV4dCA9IE1hdGgubWluKE1hdGgubWF4KHggLyBjYWNoZS5jb250ZW50LCBNYXRoLm1heChtaW4sIDAuMikpLCBNYXRoLm1pbihtYXgsIDAuOCkpO1xyXG4gICAgdGhpcy5zcGxpdCA9IG5leHQ7XHJcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5kU3BsaXREcmFnKCk6IHZvaWQge1xyXG4gICAgY29uc3QgYm9keSA9IHRoaXMuc3BsaXRCb2R5O1xyXG4gICAgY29uc3Qgc3BsaXQgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wLXNwbGl0Jyk7XHJcbiAgICBpZiAodGhpcy5zcGxpdENhY2hlPy5yYWYpIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMuc3BsaXRDYWNoZS5yYWYpO1xyXG4gICAgdGhpcy5zcGxpdENhY2hlID0gbnVsbDtcclxuICAgIGlmIChib2R5KSBib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcC1ib2R5LS1zcGxpdHRpbmcnKTtcclxuICAgIHNwbGl0Py5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXAtc3BsaXQtLWRyYWcnKTtcclxuICAgIHRoaXMuc3BsaXRCb2R5ID0gbnVsbDtcclxuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vblNwbGl0TW92ZSk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uU3BsaXRVcCk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vblNwbGl0VXApO1xyXG4gICAgdHJ5IHtcclxuICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oU1BMSVRfS0VZLCBTdHJpbmcodGhpcy5zcGxpdCkpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIC8qIOS4jeaMgeS5heS5n+S4jeW9seWTjeW9k+WJjeS8muivnSAqL1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBvblNwbGl0S2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmIChlLmtleSAhPT0gJ0Fycm93TGVmdCcgJiYgZS5rZXkgIT09ICdBcnJvd1JpZ2h0JykgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93TGVmdCcgPyAtMC4wMiA6IDAuMDI7XHJcbiAgICB0aGlzLnNwbGl0ID0gTWF0aC5taW4oMC44LCBNYXRoLm1heCgwLjIsIHRoaXMuc3BsaXQgKyBzdGVwKSk7XHJcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5rua5Yqo5pqX56S6IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSByZWZyZXNoU2Nyb2xsSGludCh3cmFwOiBIVE1MRWxlbWVudCB8IG51bGwpOiB2b2lkIHtcclxuICAgIGlmICghd3JhcCkgcmV0dXJuO1xyXG4gICAgd3JhcC5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLXNjcm9sbC1tb3JlJywgd3JhcC5zY3JvbGxIZWlnaHQgPiB3cmFwLmNsaWVudEhlaWdodCArIDIpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZWZyZXNoU2Nyb2xsSGludHMoKTogdm9pZCB7XHJcbiAgICB0aGlzLnJlZnJlc2hTY3JvbGxIaW50KHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKSA/PyBudWxsKTtcclxuICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQodGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tdGwtc2Nyb2xsJykgPz8gbnVsbCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOW9ouaAgeiPnOWNlSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgdG9nZ2xlRm9ybU1lbnUodHJpZ2dlcjogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmZvcm1NZW51ICYmIHRoaXMuZm9ybU1lbnVUcmlnZ2VyID09PSB0cmlnZ2VyKSB7XHJcbiAgICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0aGlzLm9wZW5Gb3JtTWVudSh0cmlnZ2VyKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgb3BlbkZvcm1NZW51KHRyaWdnZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgIGNvbnN0IHNoYXBlcyA9IHNoYXBlc0ZvclVpKCk7XHJcbiAgICBjb25zdCBtZW51ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBtZW51LmNsYXNzTmFtZSA9ICdiemhtLWZtZW51JztcclxuICAgIG1lbnUuaWQgPSBgYnpobS1mbWVudS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDcpfWA7XHJcbiAgICBtZW51LnNldEF0dHJpYnV0ZSgncm9sZScsICdsaXN0Ym94Jyk7XHJcbiAgICBtZW51LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICfliIfmjaLlvaLmgIEnKTtcclxuICAgIG1lbnUuaW5uZXJIVE1MID1cclxuICAgICAgJzxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWhcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+5YiH5o2i5b2i5oCBPC9zcGFuPidcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWZtZW51LWNvcHlcIiB0aXRsZT1cIiR7ZXNjYXBlSHRtbCh0aGlzLmNvcHlOYW1lKX1cIj4ke2VzY2FwZUh0bWwodGhpcy5jb3B5TmFtZSl9PC9zcGFuPmBcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWNudFwiPiR7c2hhcGVzLmxlbmd0aH08L3NwYW4+YFxyXG4gICAgICArIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tZm1lbnUteFwiIGRhdGEtbWVudS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTIpfTwvYnV0dG9uPjwvZGl2PmBcclxuICAgICAgKyAnPGRpdiBjbGFzcz1cImJ6aG0tZm1lbnUtbGlzdCBiemhtLW5vc2Nyb2xsXCI+J1xyXG4gICAgICArIHNoYXBlcy5tYXAoKFtraW5kLCBsYWJlbF0pID0+IHtcclxuICAgICAgICBjb25zdCBvbiA9IGtpbmQgPT09IHRoaXMuaG9zdEtpbmQ7XHJcbiAgICAgICAgcmV0dXJuIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tZm1pJHtvbiA/ICcgb24nIDogJyd9XCIgcm9sZT1cIm9wdGlvblwiYFxyXG4gICAgICAgICAgKyBgIGFyaWEtc2VsZWN0ZWQ9XCIke29ufVwiIGRhdGEtbWVudS1mb3JtPVwiJHtraW5kfVwiPmBcclxuICAgICAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnpobS1mbWktaWNcIj4ke2ljb24oa2luZCwgMTQpfTwvc3Bhbj5gXHJcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLW5cIj4ke2xhYmVsfTwvc3Bhbj5gXHJcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWNcIj4ke2ljb24oJ2NoZWNrJywgMTIpfTwvc3Bhbj48L2J1dHRvbj5gO1xyXG4gICAgICB9KS5qb2luKCcnKVxyXG4gICAgICArICc8L2Rpdj4nO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChtZW51KTtcclxuICAgIHRoaXMuZm9ybU1lbnUgPSBtZW51O1xyXG4gICAgdGhpcy5mb3JtTWVudVRyaWdnZXIgPSB0cmlnZ2VyO1xyXG4gICAgdHJpZ2dlci5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xyXG5cclxuICAgIC8vIOiPnOWNleS4jeW8gOWwseS4jeaMgiBkb2N1bWVudCDnm5HlkKzvvJrpgb/lhY3lpJrlia/mnKzml7bkuIDku73ngrnlh7vot5EgTiDlpZfoj5zljZXliKTmlq1cclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcy5vbkRvY0NsaWNrKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uRG9jS2V5KTtcclxuXHJcbiAgICBjb25zdCByID0gdHJpZ2dlci5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGNvbnN0IHcgPSBtZW51Lm9mZnNldFdpZHRoO1xyXG4gICAgY29uc3QgaCA9IG1lbnUub2Zmc2V0SGVpZ2h0O1xyXG4gICAgY29uc3QgdncgPSBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xpZW50V2lkdGg7XHJcbiAgICBjb25zdCB2aCA9IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGllbnRIZWlnaHQ7XHJcbiAgICBjb25zdCBsZWZ0ID0gTWF0aC5taW4oTWF0aC5tYXgoMTAsIHIubGVmdCksIHZ3IC0gdyAtIDEwKTtcclxuICAgIGxldCB0b3AgPSByLnRvcCAtIGggLSA4O1xyXG4gICAgaWYgKHRvcCA8IDEwKSB0b3AgPSBNYXRoLm1pbihyLmJvdHRvbSArIDgsIHZoIC0gaCAtIDEwKTtcclxuICAgIG1lbnUuc3R5bGUubGVmdCA9IGAke2xlZnR9cHhgO1xyXG4gICAgbWVudS5zdHlsZS50b3AgPSBgJHtNYXRoLm1heCgxMCwgdG9wKX1weGA7XHJcblxyXG4gICAgY29uc3QgY3VyQnRuID0gbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pLm9uJykgfHwgbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJyk7XHJcbiAgICBjdXJCdG4/LmZvY3VzKCk7XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlciwgeyBwYXNzaXZlOiB0cnVlIH0pO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIsIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xvc2VGb3JtTWVudUhhbmRsZXIgPSAoKTogdm9pZCA9PiB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuXHJcbiAgcHJpdmF0ZSBjbG9zZUZvcm1NZW51KCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XHJcbiAgICB0aGlzLmZvcm1NZW51LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5mb3JtTWVudSA9IG51bGw7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25Eb2NDbGljayk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkRvY0tleSk7XHJcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlcik7XHJcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlcik7XHJcbiAgICBpZiAodGhpcy5mb3JtTWVudVRyaWdnZXIpIHtcclxuICAgICAgdHJ5IHtcclxuICAgICAgICB0aGlzLmZvcm1NZW51VHJpZ2dlci5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAnZmFsc2UnKTtcclxuICAgICAgfSBjYXRjaCB7XHJcbiAgICAgICAgLyog6Kem5Y+R5Zmo5bey6ZqP6Z2i5p2/6ZSA5q+BICovXHJcbiAgICAgIH1cclxuICAgICAgdGhpcy5mb3JtTWVudVRyaWdnZXIgPSBudWxsO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzeW5jTWVudUN1cnJlbnQoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZm9ybU1lbnUpIHJldHVybjtcclxuICAgIHRoaXMuZm9ybU1lbnUucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLW1lbnUtZm9ybV0nKS5mb3JFYWNoKChlbCkgPT4ge1xyXG4gICAgICBjb25zdCBvbiA9IGVsLmRhdGFzZXQubWVudUZvcm0gPT09IHRoaXMuaG9zdEtpbmQ7XHJcbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ29uJywgb24pO1xyXG4gICAgICBlbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtc2VsZWN0ZWQnLCBTdHJpbmcob24pKTtcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVEb2NDbGljayhlOiBNb3VzZUV2ZW50KTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZm9ybU1lbnUpIHJldHVybjtcclxuICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xyXG4gICAgY29uc3QgbWVudSA9IHRoaXMuZm9ybU1lbnU7XHJcbiAgICBjb25zdCBpdGVtID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1tZW51LWZvcm1dJyk7XHJcbiAgICBpZiAoaXRlbSkge1xyXG4gICAgICBjb25zdCBraW5kID0gaXRlbS5kYXRhc2V0Lm1lbnVGb3JtIHx8ICcnO1xyXG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgICAgaWYgKGtpbmQgJiYga2luZCAhPT0gdGhpcy5ob3N0S2luZCkgdGhpcy5hcGkucGxhY2U/LihraW5kKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1tZW51LWNsb3NlXScpKSB7XHJcbiAgICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAobWVudS5jb250YWlucyh0YXJnZXQpIHx8IHRhcmdldC5jbG9zZXN0KCdbZGF0YS1mb3JtLW1lbnVdJykpIHJldHVybjtcclxuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVEb2NLZXkoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XHJcbiAgICBjb25zdCBpdGVtcyA9IEFycmF5LmZyb20odGhpcy5mb3JtTWVudS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJykpO1xyXG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHJldHVybjtcclxuICAgIGNvbnN0IGFjdGl2ZSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgY29uc3QgYXQgPSBhY3RpdmUgPyBpdGVtcy5pbmRleE9mKGFjdGl2ZSkgOiAtMTtcclxuICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcclxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGUua2V5ID09PSAnQXJyb3dEb3duJyB8fCBlLmtleSA9PT0gJ0Fycm93VXAnKSB7XHJcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgY29uc3Qgc3RlcCA9IGUua2V5ID09PSAnQXJyb3dEb3duJyA/IDEgOiAtMTtcclxuICAgICAgY29uc3QgbmV4dCA9IGF0IDwgMCA/IChzdGVwID4gMCA/IDAgOiBpdGVtcy5sZW5ndGggLSAxKSA6IChhdCArIHN0ZXAgKyBpdGVtcy5sZW5ndGgpICUgaXRlbXMubGVuZ3RoO1xyXG4gICAgICBpdGVtc1tuZXh0XT8uZm9jdXMoKTtcclxuICAgIH1cclxuICB9XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGVzY2FwZUh0bWwoczogc3RyaW5nKTogc3RyaW5nIHtcclxuICByZXR1cm4gU3RyaW5nKHMpXHJcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxyXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxyXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxyXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxyXG4gICAgLnJlcGxhY2UoLycvZywgJyYjMzk7Jyk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGVzY2FwZUF0dHIoczogc3RyaW5nKTogc3RyaW5nIHtcclxuICByZXR1cm4gZXNjYXBlSHRtbChzKTtcclxufVxyXG4iLCAiLyoqXHJcbiAqIOWuv+S4u+euoeeQhuWZqO+8muaKiuWQjOS4gOS7veWFpeWPo+mdouadv++8iC5iei1ob21lLWhvc3TvvInlgZzpnaDliLAgT2JzaWRpYW4g5ZCE5aSE44CCXHJcbiAqXHJcbiAqIOW9ouaAge+8mlxyXG4gKiAgLSBmbG9hdCAgICAgIOiHqueUsea1rueql++8iOWPr+aLluWKqOOAgeWPr+e8qeaUvuOAgeS9jee9ruiusOW/hu+8iVxyXG4gKiAgLSBsZWZ0L3JpZ2h0IOWOn+eUn+S+p+i+ueagj+mhte+8iEl0ZW1WaWV3IGxlYWbvvIzlj6/ooqvljp/nlJ/mi5blh7rmnaXvvIlcclxuICogIC0gdGFiICAgICAgICDljp/nlJ/moIfnrb7pobXvvIhJdGVtVmlldyBsZWFm77yJXHJcbiAqICAtIGRvY2sgICAgICAg5bqV6YOo5bel5YW35p2h77yIbWFjT1MgRG9jayDlvI/vvIlcclxuICogIC0gaXNsYW5kICAgICDpobbpg6jngbXliqjlsptcclxuICogIC0gZWRnZS1sZWZ0IC8gZWRnZS1yaWdodCAg5L6n5qCP5YWz6Zet5pe255qE6LS06L656Ieq5Yqo5pi+6ZqQXHJcbiAqICAtIHJpYmJvbiAgICAg5bem5L6n5Zu+5qCH5Yy6XHJcbiAqICAtIHN0YXR1cyAgICAg54q25oCB5qCPXHJcbiAqICAtIGhlYWRlciAgICAg5qCH562+6aG15Y+z5LiK6KeS5pON5L2c5Zu+5qCH5Yy6XHJcbiAqXHJcbiAqIOaLluWKqOWFpeWPo+aYr+mdouadv+mhtumDqOaVtOadoSAxMnB477yILmJ6aG0tZ3JpcO+8ie+8muaLluWKqOaXtumAkOWMuumrmOS6ru+8jOadvuaJi+WwseaQrOWutu+8m1xyXG4gKiDmkKzlrrblj6rnp7vliqjlkIzkuIDkuKogRE9NIOiKgueCue+8jOS4jemHjeW7uuWGheWuueOAglxyXG4gKi9cclxuaW1wb3J0IHR5cGUgeyBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xyXG5pbXBvcnQgeyBOb3RpY2UsIFBsYXRmb3JtLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xyXG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi4vbWFpbic7XHJcbmltcG9ydCB0eXBlIHsgQ29weURhdGEgfSBmcm9tICcuLi9tYWluJztcclxuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4uL3JlZ2lzdHJ5JztcclxuaW1wb3J0IHR5cGUgeyBQYW5lbCB9IGZyb20gJy4uL3BhbmVsJztcclxuaW1wb3J0IHsgYnJhbmRIdG1sLCBlbnRyeUdseXBoSHRtbCwgZm9ybUljb25IdG1sIH0gZnJvbSAnLi4vcGFuZWwnO1xyXG5pbXBvcnQgeyBIb21lVmlldyB9IGZyb20gJy4vdmlldyc7XHJcblxyXG4vKipcclxuICog5qCH562+5aS05ouW5ou95a6I5Y2r77ya5qih5Z2X57qn5Y+q6KOF5LiA5qyhIHdpbmRvdyDmjZXojrfnm5HlkKzvvIzlpJrku73lia/mnKzlhbHnlKjkuIDlpZfvvJtcclxuICog6K6kIGhlYWRlciDnlKggV2Vha01hcO+8iOmUruaYr+agh+etvuWktOWFg+e0oO+8jOWxnuS4u+aYr+WvueW6lCBIb3N0TWFuYWdlcu+8ie+8jOWJr+acrOmUgOavgeWNs+aRmOW8leeUqOOAglxyXG4gKi9cclxuY29uc3QgdGFiR3VhcmRPd25lcnMgPSBuZXcgV2Vha01hcDxIVE1MRWxlbWVudCwgSG9zdE1hbmFnZXI+KCk7XHJcbmxldCB0YWJHdWFyZEluc3RhbGxlZCA9IGZhbHNlO1xyXG5cclxuZnVuY3Rpb24gaW5zdGFsbFRhYkd1YXJkKCk6IHZvaWQge1xyXG4gIGlmICh0YWJHdWFyZEluc3RhbGxlZCkgcmV0dXJuO1xyXG4gIHRhYkd1YXJkSW5zdGFsbGVkID0gdHJ1ZTtcclxuICBjb25zdCBoZWFkZXJPZiA9ICh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiB7XHJcbiAgICBjb25zdCBlbCA9IHRhcmdldCBhcyBFbGVtZW50IHwgbnVsbDtcclxuICAgIGlmICghZWwgfHwgdHlwZW9mIGVsLmNsb3Nlc3QgIT09ICdmdW5jdGlvbicpIHJldHVybiBudWxsO1xyXG4gICAgY29uc3QgaGVhZGVyID0gZWwuY2xvc2VzdCgnLndvcmtzcGFjZS10YWItaGVhZGVyW2RhdGEtYnotaG9tZS10YWI9XCIxXCJdJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgcmV0dXJuIGhlYWRlciAmJiB0YWJHdWFyZE93bmVycy5oYXMoaGVhZGVyKSA/IGhlYWRlciA6IG51bGw7XHJcbiAgfTtcclxuICBjb25zdCBvd25lck9mID0gKGVsOiBIVE1MRWxlbWVudCk6IEhvc3RNYW5hZ2VyIHwgdW5kZWZpbmVkID0+IHRhYkd1YXJkT3duZXJzLmdldChlbCk7XHJcbiAgY29uc3QgaXNDbG9zZUJ1dHRvbiA9ICh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IGJvb2xlYW4gPT4ge1xyXG4gICAgY29uc3QgZWwgPSB0YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XHJcbiAgICByZXR1cm4gISFlbCAmJiB0eXBlb2YgZWwuY2xvc2VzdCA9PT0gJ2Z1bmN0aW9uJ1xyXG4gICAgICAmJiAhIWVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1pbm5lci1jbG9zZS1idXR0b24nKTtcclxuICB9O1xyXG4gIGNvbnN0IHBvaW50ZXJkb3duID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xyXG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICBjb25zdCBoZWFkZXIgPSBoZWFkZXJPZihlLnRhcmdldCk7XHJcbiAgICBpZiAoIWhlYWRlciB8fCBpc0Nsb3NlQnV0dG9uKGUudGFyZ2V0KSkgcmV0dXJuO1xyXG4gICAgY29uc3Qgb3duZXIgPSBvd25lck9mKGhlYWRlcik7XHJcbiAgICBpZiAoIW93bmVyIHx8IG93bmVyLmRpc3Bvc2VkKSByZXR1cm47XHJcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gICAgb3duZXIuYmVnaW5EcmFnKGUsIHRydWUpO1xyXG4gIH07XHJcbiAgY29uc3QgbW91c2Vkb3duID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaGVhZGVyID0gaGVhZGVyT2YoZS50YXJnZXQpO1xyXG4gICAgaWYgKCFoZWFkZXIgfHwgaXNDbG9zZUJ1dHRvbihlLnRhcmdldCkpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gb3duZXJPZihoZWFkZXIpO1xyXG4gICAgaWYgKCFvd25lciB8fCBvd25lci5kaXNwb3NlZCkgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICB9O1xyXG4gIGNvbnN0IGRyYWdzdGFydCA9IChlOiBEcmFnRXZlbnQpOiB2b2lkID0+IHtcclxuICAgIGNvbnN0IGhlYWRlciA9IGhlYWRlck9mKGUudGFyZ2V0KTtcclxuICAgIGlmICghaGVhZGVyKSByZXR1cm47XHJcbiAgICBjb25zdCBvd25lciA9IG93bmVyT2YoaGVhZGVyKTtcclxuICAgIGlmICghb3duZXIgfHwgb3duZXIuZGlzcG9zZWQpIHJldHVybjtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgfTtcclxuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBwb2ludGVyZG93biwgdHJ1ZSk7XHJcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG1vdXNlZG93biwgdHJ1ZSk7XHJcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2RyYWdzdGFydCcsIGRyYWdzdGFydCwgdHJ1ZSk7XHJcbn1cclxuXHJcbmV4cG9ydCB0eXBlIEhvc3RLaW5kID1cclxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcclxuICB8ICdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZS1sZWZ0JyB8ICdlZGdlLXJpZ2h0J1xyXG4gIHwgJ3JpYmJvbicgfCAnc3RhdHVzYmFyJyB8ICdoZWFkZXInO1xyXG5cclxuZXhwb3J0IGNvbnN0IEtJTkRfTkFNRTogUmVjb3JkPEhvc3RLaW5kLCBzdHJpbmc+ID0ge1xyXG4gIGZsb2F0OiAn5rWu56qXJyxcclxuICBsZWZ0OiAn5bem5qCP6aG1JyxcclxuICByaWdodDogJ+WPs+agj+mhtScsXHJcbiAgdGFiOiAn5qCH562+6aG1JyxcclxuICBib3R0b206ICflupXmoI8nLFxyXG4gIGlzbGFuZDogJ+eBteWKqOWymycsXHJcbiAgJ2VkZ2UtbGVmdCc6ICflt6botLTovrknLFxyXG4gICdlZGdlLXJpZ2h0JzogJ+WPs+i0tOi+uScsXHJcbiAgcmliYm9uOiAn5Zu+5qCH5Yy6JyxcclxuICBzdGF0dXNiYXI6ICfnirbmgIHmoI8nLFxyXG4gIGhlYWRlcjogJ+mhteecieWbvuaghycsXHJcbn07XHJcblxyXG4vKiog5aSa5Lu95rWu56qX5Y+g5Zyo5LiA6LW35pe277yM5pyA6L+R56Kw6L+H55qE6YKj5Lu95Zyo5pyA5LiK6Z2i77yb5LiK6ZmQ5Y6L5Zyo5Y6f55Sf5by556qXIDUwIOS5i+S4iyAqL1xyXG5sZXQgZmxvYXRaID0gMjA7XHJcblxyXG4vKiog5pen54mIIGRhdGEuanNvbiDph4znmoTlvaLmgIEgaWTvvIhkb2NrIC8gc3RhdHVz77yJ4oaSIOeOsOihjCBpZO+8jOivu+WIsOaXtumdmem7mOi/geenuyAqL1xyXG5jb25zdCBMRUdBQ1lfS0lORDogUmVjb3JkPHN0cmluZywgSG9zdEtpbmQ+ID0ge1xyXG4gIGRvY2s6ICdib3R0b20nLFxyXG4gIHN0YXR1czogJ3N0YXR1c2JhcicsXHJcbn07XHJcblxyXG5pbnRlcmZhY2UgSG9zdERhdGEge1xyXG4gIGtpbmQ/OiBIb3N0S2luZDtcclxuICBmbG9hdD86IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGw7XHJcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcclxuICAvKiog5ouW5Yqo5byV5a+877ya5bey5oiQ5Yqf5ouW6L+H5LiA5qyh5ZCO5rC45LmF5pS26LW377yI5a2X5q615b6F5Li75Luj55CG6KGl6L+bIENvcHlEYXRh77yJICovXHJcbiAgZ3JpcEhpbnREb25lPzogYm9vbGVhbjtcclxuICAvKiog5byV5a+85pyf5YaF5bey5omT5byA5qyh5pWw77yI5YmNIDMg5qyh5bi45pi+IGdyaXDvvIkgKi9cclxuICBncmlwT3BlbnM/OiBudW1iZXI7XHJcbn1cclxuXHJcbmludGVyZmFjZSBEcm9wWm9uZSB7XHJcbiAga2luZDogSG9zdEtpbmQ7XHJcbiAgcmVjdD86IERPTVJlY3Q7XHJcbn1cclxuXHJcbmV4cG9ydCBjbGFzcyBIb3N0TWFuYWdlciB7XHJcbiAga2luZDogSG9zdEtpbmQgPSAnZmxvYXQnO1xyXG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XHJcbiAgcHJpdmF0ZSBwYW5lbDogUGFuZWw7XHJcbiAgcHJpdmF0ZSBjb3B5SWQ6IHN0cmluZztcclxuICBwcml2YXRlIGZsb2F0UG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGZsb2F0U2l6ZTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBmbG9hdFJlc2l6ZU9ic2VydmVyOiBSZXNpemVPYnNlcnZlciB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZmxvYXRMYXllcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHNoZWxmOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZ2hvc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBkcmFnOiB7XHJcbiAgICBwb2ludGVySWQ6IG51bWJlcjtcclxuICAgIHN0YXJ0WDogbnVtYmVyO1xyXG4gICAgc3RhcnRZOiBudW1iZXI7XHJcbiAgICBvcmlnaW46IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfTtcclxuICAgIHNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfTtcclxuICAgIG1vdmVkOiBib29sZWFuO1xyXG4gICAgZnJvbUZsb2F0OiBib29sZWFuO1xyXG4gICAgZnJvbUNvbXBhY3Q6IGJvb2xlYW47XHJcbiAgICBmcm9tVGFiSGVhZGVyOiBib29sZWFuO1xyXG4gICAgcm9vdDogSFRNTEVsZW1lbnQ7XHJcbiAgICAvKiog57yp55Wl5b2i5oCB6Kem5Y+R54mp55qE55+p5b2i77ya6L2s5rWu56qX5YmN5Yik5pat5piv5ZCm55yf55qE5ouW5Ye65LqG6Kem5Y+R54mpICovXHJcbiAgICBzb3VyY2VSZWN0OiBET01SZWN0IHwgbnVsbDtcclxuICB9IHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOagh+etvuWktCDihpIg5a6D5omA5bGe55qEIGxlYWbvvIx3aW5kb3cg57qn5oum5oiq5pe255So5p2l6K6k44CM6L+Z5Z2X5qCH562+5piv5LiN5piv5oiR5Lus6Ieq5bex55qE44CNICovXHJcbiAgcHJpdmF0ZSB0YWJIZWFkZXJMZWF2ZXMgPSBuZXcgV2Vha01hcDxIVE1MRWxlbWVudCwgV29ya3NwYWNlTGVhZj4oKTtcclxuICBwcml2YXRlIHRhYkhlYWRlcnMgPSBuZXcgU2V0PEhUTUxFbGVtZW50PigpO1xyXG4gIC8qKiDmqKHlnZfnuqflrojljavlm57osIPopoHliKTmlq3lia/mnKzmmK/lkKblt7LplIDmr4HvvIzmlYXlr7nlpJblj6/op4EgKi9cclxuICBkaXNwb3NlZCA9IGZhbHNlO1xyXG4gIC8qKiDmi5bliqjnn6nlvaLnvJPlrZjvvJrotbfmiYvph4/kuIDmrKHvvIxyZXNpemUg5aSx5pWI77ybbW92ZSDkuI3lho3pgJDmrKEgZ2V0Qm91bmRpbmdDbGllbnRSZWN0ICovXHJcbiAgcHJpdmF0ZSBkcmFnUmVjdHM6IHtcclxuICAgIHZ3OiBudW1iZXI7XHJcbiAgICB2aDogbnVtYmVyO1xyXG4gICAgc3RhdHVzOiBET01SZWN0IHwgbnVsbDtcclxuICAgIGxlZnQ6IERPTVJlY3QgfCBudWxsO1xyXG4gICAgcmlnaHQ6IERPTVJlY3QgfCBudWxsO1xyXG4gICAgbGVmdFBhbmU6IERPTVJlY3QgfCBudWxsO1xyXG4gICAgcmlnaHRQYW5lOiBET01SZWN0IHwgbnVsbDtcclxuICAgIHJpYmJvbjogRE9NUmVjdCB8IG51bGw7XHJcbiAgICB0YWJiYXI6IERPTVJlY3QgfCBudWxsO1xyXG4gIH0gfCBudWxsID0gbnVsbDtcclxuICAvKiogcG9pbnRlcm1vdmUg55SoIHJBRiDlkIjlubbvvJrlj6rlpITnkIbmnIDlkI7kuIDluKflnZDmoIcgKi9cclxuICBwcml2YXRlIGRyYWdSYWYgPSAwO1xyXG4gIHByaXZhdGUgcGVuZGluZ01vdmU6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDnvKnnlaXlvaLmgIHmi5bliLDnqbrnmb3lpITnmoTjgIzmta7nqpcgwrcg5p2+5omL44CN5o+Q56S66IO25ZuKICovXHJcbiAgcHJpdmF0ZSBibGFua0hpbnRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBkcm9wRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBkcm9wV2FzaEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJvcEhpbnRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICAvKiog5rWu56qX5ouW5Yqo5pe26Lef552A5oyH6ZKI55qE57q454mH77yI5Y6f5Z6LIGRlbW8g6YeM6YKj5bygIDg0IOWxgueahOe6uO+8iSAqL1xyXG4gIHByaXZhdGUgZHJhZ1BhcGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJhZ1BhcGVyUmVjdDogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDnurjniYflvZPliY3lrr3pq5gv5ZyG6KeS77ya5a696auY5Y+q5Zyo6JC954K55YiH5o2i5pe25YaZ77yMbW92ZSDluKflj6rliqggdHJhbnNmb3JtICovXHJcbiAgcHJpdmF0ZSBwYXBlck1ldHJpY3M6IHsgdzogbnVtYmVyOyBoOiBudW1iZXI7IHJhZGl1czogc3RyaW5nIH0gfCBudWxsID0gbnVsbDtcclxuICAvKiog6aaW5qyh5ouW5Yqo5byV5a+877ya5o+Q56S65p2hIDIg56eS5ZCO5pS26LW355qE5a6a5pe25ZmoICovXHJcbiAgcHJpdmF0ZSBncmlwSGludFRpbWVyID0gMDtcclxuICAvKiog5by55bGC56a75Zy65Yqo55S75a6a5pe25Zmo77ya5YWI5YqgIC0tbGVhdmluZyDlho3mkZggRE9NICovXHJcbiAgcHJpdmF0ZSBwb3BMZWF2ZVRpbWVyID0gMDtcclxuICAvKiog57yp55Wl5b2i5oCB54K55Ye75YW85L2c5ouW5Yqo77ya5ouW5a6M55qEIGNsaWNrIOimgeWQnuaOie+8jOWIq+WPiOWxleW8gOa1rueqlyAqL1xyXG4gIHByaXZhdGUgc3VwcHJlc3NDbGlja1VudGlsID0gMDtcclxuICBwcml2YXRlIGJvdHRvbUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgYm90dG9tSXRlbXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGJvdHRvbUhvbWVFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGlzbGFuZEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgaXNsYW5kU3ViRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzdGF0dXNiYXJMYWJlbEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZWRnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZWRnZUNsb3NlVGltZXIgPSAwO1xyXG4gIHByaXZhdGUgcmliYm9uRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzdGF0dXNiYXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGhlYWRlclZpZXdzID0gbmV3IFNldDx1bmtub3duPigpO1xyXG4gIHByaXZhdGUgaGVhZGVyQWN0aW9uczogSFRNTEVsZW1lbnRbXSA9IFtdO1xyXG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGVzY0hhbmRsZXI6ICgoZTogS2V5Ym9hcmRFdmVudCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHJlc2l6ZUhhbmRsZXI6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDnvKnnlaXlvaLmgIHvvIjlupXmoI8gLyDlspsgLyDlm77moIfljLogLyDnirbmgIHmoI8gLyDpobXnnInvvInngrnlvIDml7bmjILlnKjop6blj5Hnianml4HnmoTlrozmlbTpnaLmnb8gKi9cclxuICBwcml2YXRlIHBvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgcG9wS2luZDogSG9zdEtpbmQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHBvcE91dHNpZGU6ICgoZTogUG9pbnRlckV2ZW50KSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDmjaLlvaLmgIHnurjniYfvvJrov57ngrnkuKTkuIvml7blkI7kuIDmrKHkvZzlup/liY3kuIDmrKEgKi9cclxuICBwcml2YXRlIG1vcnBoVG9rZW4gPSAwO1xyXG4gIHByaXZhdGUgbW9ycGhFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuXHJcbiAgY29uc3RydWN0b3IocGx1Z2luOiBCekhvbWVQbHVnaW4sIHBhbmVsOiBQYW5lbCwgY29weUlkOiBzdHJpbmcpIHtcclxuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xyXG4gICAgdGhpcy5wYW5lbCA9IHBhbmVsO1xyXG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XHJcbiAgICAvLyDmlrDlu7rlia/mnKzml7YgcmVzdG9yZSgpIOi/mOayoei3ke+8jOWFiOaKiuaMgeS5heWMlueahOS9jee9ri/lsLrlr7jmjqXkvY/vvJvlkKbliJkgc2hvd0Zsb2F0IOeahCBwZXJzaXN0IOS8muaKiuWug+WGmeWbniBudWxsXHJcbiAgICBjb25zdCBkYXRhID0gcGx1Z2luLmdldENvcHlEYXRhKGNvcHlJZCkgYXMgSG9zdERhdGE7XHJcbiAgICBpZiAocGx1Z2luLnJlc3RvcmVGbG9hdCkge1xyXG4gICAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcclxuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xyXG4gICAgICB9XHJcbiAgICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxyXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XHJcbiAgICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHc6IGRhdGEuZmxvYXRTaXplLncsIGg6IGRhdGEuZmxvYXRTaXplLmggfTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgY29uc3QgcmF3ID0gU3RyaW5nKGRhdGE/LmtpbmQgfHwgJycpO1xyXG4gICAgdGhpcy5raW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gKHJhdyB8fCAnZmxvYXQnKSkgYXMgSG9zdEtpbmQ7XHJcbiAgICAvLyDlupXmoI/mjInmlbDph4/pmY3moaPjgIE3MiUg5LiK6ZmQ6YO96Lef6KeG5Y+j5a695bqm5pyJ5YWz77yb56qX5Y+j5Y+Y5LqG6KaB6YeN5paw5o6S77yM5ouW5Yqo55+p5b2i57yT5a2Y5LiA5bm25aSx5pWIXHJcbiAgICB0aGlzLnJlc2l6ZUhhbmRsZXIgPSAoKSA9PiB7XHJcbiAgICAgIHRoaXMuZHJhZ1JlY3RzID0gbnVsbDtcclxuICAgICAgdGhpcy5yZWZyZXNoQ2hyb21lKCk7XHJcbiAgICAgIC8vIOinhuWPo+WPmOWwj++8iOe8qeaUviAvIOeql+WPo+aUtueqhO+8ieaXtu+8jOW8gOedgOeahOa1rueql+imgei3n+edgOWbnuWIsOinhuWPo+WGhe+8jOWktOWSjCByZXNpemUg5oqK5omL5LiN6IO96aOe5Ye65Y67XHJcbiAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdmbG9hdCcpIHtcclxuICAgICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgICAgICBpZiAocm9vdCAmJiB0aGlzLmlzVmlzaWJsZSgpKSB7XHJcbiAgICAgICAgICB0aGlzLmFwcGx5RmxvYXRTaXplKHJvb3QsIHRoaXMuZGlzcGxheUZsb2F0U2l6ZSgpKTtcclxuICAgICAgICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5jbGFtcEZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpKTtcclxuICAgICAgICB9XHJcbiAgICAgIH1cclxuICAgIH07XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZ2V0IHZpZXdUeXBlKCk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4udmlld1R5cGVPZih0aGlzLmNvcHlJZCk7XHJcbiAgfVxyXG5cclxuICAvKiog5ZOq5Lu96Z2i5p2/6KKr56Kw6L+H77yM5ZG95Luk6Z2i5p2/55qEIHBsYWNlL29wZW4g5bCx5L2c55So5LqO5ZOq5Lu9ICovXHJcbiAgcHJpdmF0ZSBtYXJrQWN0aXZlKCk6IHZvaWQge1xyXG4gICAgdGhpcy5wbHVnaW4uc2V0QWN0aXZlQ29weSh0aGlzLmNvcHlJZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJhaXNlRmxvYXQoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybjtcclxuICAgIGlmIChmbG9hdFogPj0gNDQpIGZsb2F0WiA9IDIwO1xyXG4gICAgdGhpcy5mbG9hdExheWVyLnN0eWxlLnpJbmRleCA9IFN0cmluZygrK2Zsb2F0Wik7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGdldCBhcHAoKTogYW55IHtcclxuICAgIHJldHVybiB0aGlzLnBsdWdpbi5hcHA7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDnlJ/lkb3lkajmnJ8gPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgLyoqIOWQr+WKqOaBouWkje+8muWPquaMguW4uOmpu+W9ouaAge+8iOW6leagjyAvIOeBteWKqOWymyAvIOi0tOi+uSAvIOWbvuagh+WFpeWPo++8ie+8jOWGheWuueS4jeiHquWKqOaJk+W8gCAqL1xyXG4gIGFzeW5jIHJlc3RvcmUoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBjb25zdCBkYXRhID0gdGhpcy5wbHVnaW4uZ2V0Q29weURhdGEodGhpcy5jb3B5SWQpIGFzIEhvc3REYXRhO1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLnJlc3RvcmVGbG9hdCkge1xyXG4gICAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcclxuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xyXG4gICAgICB9XHJcbiAgICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxyXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XHJcbiAgICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHc6IGRhdGEuZmxvYXRTaXplLncsIGg6IGRhdGEuZmxvYXRTaXplLmggfTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgY29uc3QgcmF3ID0gU3RyaW5nKGRhdGE/LmtpbmQgfHwgJycpO1xyXG4gICAgY29uc3Qga2luZCA9IChMRUdBQ1lfS0lORFtyYXddID8/IHJhdykgYXMgSG9zdEtpbmQgfCAnJztcclxuICAgIGlmICgha2luZCkgcmV0dXJuO1xyXG4gICAgLy8g5qGM6Z2i5a2Y55qEIHJpYmJvbiAvIOW6leagjyAvIOi0tOi+ue+8jOWcqOenu+WKqOerr+ayoeacieiQveiEmueCue+8m+S4i+asoeaJk+W8gOebtOaOpee7mea1rueql1xyXG4gICAgaWYgKFBsYXRmb3JtLmlzTW9iaWxlICYmICFbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10uaW5jbHVkZXMoa2luZCkpIHtcclxuICAgICAgdGhpcy5raW5kID0gJ2Zsb2F0JztcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5raW5kID0ga2luZCBhcyBIb3N0S2luZDtcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJykgdGhpcy5tb3VudEJvdHRvbSgpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIHRoaXMubW91bnRJc2xhbmQoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnKSB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UtcmlnaHQnKSB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInKSB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcclxuICAgIC8vIOmHjeWQr+WQjuW4uOmpu+inpuWPkeeJqeS5n+i9u+i9u+i1t+S4gOasoe+8iOWOn+Wei+mHjOeahCBkb2NrUmlzZSAvIGlzbGFuZERyb3AgLyByYWlsSW4gLyBzcG90UHVsc2XvvIlcclxuICAgIGlmICghWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSB0aGlzLmVudGVyKGtpbmQgYXMgSG9zdEtpbmQpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xyXG4gIG9wZW4oKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgc3dpdGNoICh0aGlzLmtpbmQpIHtcclxuICAgICAgY2FzZSAnbGVmdCc6XHJcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcclxuICAgICAgICB2b2lkIHRoaXMub3BlblNpZGUodGhpcy5raW5kKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIGNhc2UgJ3RhYic6XHJcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5UYWIoKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XHJcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxyXG4gICAgICAgIHRoaXMub3BlbkVkZ2UoKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIGNhc2UgJ2JvdHRvbSc6XHJcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XHJcbiAgICAgIGNhc2UgJ3JpYmJvbic6XHJcbiAgICAgIGNhc2UgJ3N0YXR1c2Jhcic6XHJcbiAgICAgIGNhc2UgJ2hlYWRlcic6XHJcbiAgICAgICAgdGhpcy5zaG93UG9wKHRoaXMua2luZCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICBjYXNlICdmbG9hdCc6XHJcbiAgICAgIGRlZmF1bHQ6XHJcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qKiDlhbPpl63lvZPliY3lrr/kuLvvvIjmta7nqpfpmpDol48gLyDlhbPpl63miJHku6zoh6rlt7HnmoQgbGVhZiAvIOaUtui1t+e8qeeVpeW9ouaAge+8iSAqL1xyXG4gIGNsb3NlKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xyXG4gICAgaWYgKG93bmVyID09PSAnZmxvYXQnKSB7XHJcbiAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChvd25lciA9PT0gJ2xlZnQnIHx8IG93bmVyID09PSAncmlnaHQnIHx8IG93bmVyID09PSAndGFiJykge1xyXG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcclxuICAgICAgaWYgKGxlYWYpIGxlYWYuZGV0YWNoKCk7XHJcbiAgICAgIGVsc2UgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKG93bmVyID09PSAnZWRnZS1sZWZ0JyB8fCBvd25lciA9PT0gJ2VkZ2UtcmlnaHQnKSB7XHJcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKG93bmVyICYmIChvd25lciA9PT0gJ2JvdHRvbScgfHwgb3duZXIgPT09ICdpc2xhbmQnIHx8IG93bmVyID09PSAncmliYm9uJyB8fCBvd25lciA9PT0gJ3N0YXR1c2JhcicgfHwgb3duZXIgPT09ICdoZWFkZXInKSkge1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICB9XHJcblxyXG4gIGlzVmlzaWJsZSgpOiBib29sZWFuIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xyXG4gICAgaWYgKHRoaXMuZmxvYXRMYXllciAmJiByb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHtcclxuICAgICAgcmV0dXJuIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ICE9PSAnbm9uZSc7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOa1rueqlyA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBzaG93RmxvYXQoKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xyXG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLmVuc3VyZUZsb2F0TGF5ZXIoKTtcclxuICAgIGxheWVyLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgaWYgKCFyb290LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLXJlc2l6ZScpKSB7XHJcbiAgICAgIGNvbnN0IGNvcm5lciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2knKTtcclxuICAgICAgY29ybmVyLmNsYXNzTmFtZSA9ICdiei1ob21lLXJlc2l6ZSc7XHJcbiAgICAgIHJvb3QuYXBwZW5kQ2hpbGQoY29ybmVyKTtcclxuICAgIH1cclxuICAgIGxheWVyLnN0eWxlLmRpc3BsYXkgPSAnJztcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1mbG9hdCcpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvcCcpO1xyXG4gICAgLy8g6aaW5byA5Lmf5oyJ6KeG5Y+j5pS25pWb77ya5bCP6KeG5Y+j5LiL5qCH6aKY44CB5YWz6ZetL+iuvue9rumSruS4juWPs+S4iyByZXNpemUg5oqK5omL6YO95b+F6aG755WZ5Zyo6KeG5Y+j5YaFXHJcbiAgICB0aGlzLmFwcGx5RmxvYXRTaXplKHJvb3QsIHRoaXMuZGlzcGxheUZsb2F0U2l6ZSgpKTtcclxuICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5jbGFtcEZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpKTtcclxuICAgIGVsc2Uge1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xyXG4gICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcclxuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcclxuICAgIH1cclxuICAgIHRoaXMucmFpc2VGbG9hdCgpO1xyXG4gICAgdGhpcy5vYnNlcnZlRmxvYXRSZXNpemUocm9vdCk7XHJcbiAgICB0aGlzLnBhbmVsLnNldEhvc3QoJ2Zsb2F0JywgS0lORF9OQU1FLmZsb2F0KTtcclxuICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XHJcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XHJcbiAgICB0aGlzLmFybUdyaXBIaW50KCk7XHJcbiAgICB0aGlzLmVudGVyKCdmbG9hdCcpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoaWRlRmxvYXQoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5mbG9hdExheWVyKSB0aGlzLmZsb2F0TGF5ZXIuc3R5bGUuZGlzcGxheSA9ICdub25lJztcclxuICAgIHRoaXMucmVtb3ZlRXNjKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVuc3VyZUZsb2F0TGF5ZXIoKTogSFRNTEVsZW1lbnQge1xyXG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLmZsb2F0TGF5ZXI7XHJcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZmxvYXQtbGF5ZXInO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XHJcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBsYXllcjtcclxuICAgIHJldHVybiBsYXllcjtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXBwbHlGbG9hdFBvcyhyb290OiBIVE1MRWxlbWVudCwgcG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0pOiB2b2lkIHtcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XHJcbiAgICByb290LnN0eWxlLmxlZnQgPSBgJHtNYXRoLnJvdW5kKHBvcy54KX1weGA7XHJcbiAgICByb290LnN0eWxlLnRvcCA9IGAke01hdGgucm91bmQocG9zLnkpfXB4YDtcclxuICB9XHJcblxyXG4gIC8qKiDnprvlvIDmta7nqpfml7bmuIXmjonorrDlv4blsLrlr7jvvJrkvqfmoI8gLyDmoIfnrb7pobUgLyDotLTovrnpg73mnInlkIToh6rnmoQgMTAwJSDlrr3luqbvvIzkuI3og73luKbnnYAgODgwIOi/m+WOuyAqL1xyXG4gIHByaXZhdGUgY2xlYXJGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGlmICghcGFuZWwpIHJldHVybjtcclxuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gJyc7XHJcbiAgICBwYW5lbC5zdHlsZS5oZWlnaHQgPSAnJztcclxuICB9XHJcblxyXG4gIC8qKiDmta7nqpflsLrlr7jmjInop4blj6PmlLbkuIDkuIvvvJrmoYzpnaLlrZjnmoTmmK8gODQww5c2MDDvvIjkuI7ljp/lnovkuIDoh7TvvInvvIzmiYvmnLogMzkwIOWuveS4jeiDveeFp+aQrO+8m1xyXG4gICAgICDpppblvIDpooTorr7lj5bmj5Lku7Ygc2l6ZVByZXNldO+8iDg0MCAvIDcyMCAvIOi3n+maj+S4iuasoe+8ie+8jOWGjeeUqOinhuWPo+WkueS9j+OAgiAqL1xyXG4gIHByaXZhdGUgZGlzcGxheUZsb2F0U2l6ZSgpOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0ge1xyXG4gICAgY29uc3QgcHJlc2V0ID0gdGhpcy5wbHVnaW4uc2l6ZVByZXNldDtcclxuICAgIGNvbnN0IGJhc2UgPSBwcmVzZXQgPT09ICc3MjAnXHJcbiAgICAgID8gKHRoaXMuZmxvYXRTaXplID8/IHsgdzogNzIwLCBoOiA1MjAgfSlcclxuICAgICAgOiAodGhpcy5mbG9hdFNpemUgPz8geyB3OiA4NDAsIGg6IDYwMCB9KTtcclxuICAgIC8vIOeVmeWHuuWFs+mXrS/orr7nva7pkq7kuI7lj7PkuIsgcmVzaXplIOaKiuaJi+eahOS9memHj++8muW3puWPs+WQhCAyNO+8jOS4iuS4iyA3MlxyXG4gICAgY29uc3QgbWF4VyA9IE1hdGgubWF4KDMwMCwgd2luZG93LmlubmVyV2lkdGggLSA0OCk7XHJcbiAgICBjb25zdCBtYXhIID0gTWF0aC5tYXgoMjYwLCB3aW5kb3cuaW5uZXJIZWlnaHQgLSA3Mik7XHJcbiAgICByZXR1cm4geyB3OiBNYXRoLm1pbihiYXNlLncsIG1heFcpLCBoOiBNYXRoLm1pbihiYXNlLmgsIG1heEgpIH07XHJcbiAgfVxyXG5cclxuICAvKiog6K6w5rWu56qX5bC65a+477yacmVzaXplIOaJi+afhOS9nOeUqOWcqCAuYnpobS1wYW5lbCDkuIrvvIzlhoXogZTmoLflvI/kuZ/okL3lroMgKi9cclxuICBwcml2YXRlIGFwcGx5RmxvYXRTaXplKHJvb3Q6IEhUTUxFbGVtZW50LCBzaXplOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0pOiB2b2lkIHtcclxuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGlmICghcGFuZWwpIHJldHVybjtcclxuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZChzaXplLncpfXB4YDtcclxuICAgIHBhbmVsLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoc2l6ZS5oKX1weGA7XHJcbiAgfVxyXG5cclxuICAvKiog55So5oi35ouW5Y+z5LiL6KeS5pS55bC65a+45ZCO6K6w5LiL5p2l77yb5Y+q5Zyo5rWu56qX5oCB5LiU5qGM6Z2i56uv6K6w77yM5bWM6L+b5L6n5qCPL+enu+WKqOerr+WFqOWxj+eahOS4jeeulyAqL1xyXG4gIHByaXZhdGUgb2JzZXJ2ZUZsb2F0UmVzaXplKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XHJcbiAgICBpZiAodHlwZW9mIFJlc2l6ZU9ic2VydmVyID09PSAndW5kZWZpbmVkJykgcmV0dXJuO1xyXG4gICAgY29uc3QgcGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xyXG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xyXG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyID0gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHtcclxuICAgICAgaWYgKHRoaXMua2luZCAhPT0gJ2Zsb2F0JyB8fCAhcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm47XHJcbiAgICAgIGlmICh3aW5kb3cuaW5uZXJXaWR0aCA8PSA3NjgpIHJldHVybjtcclxuICAgICAgLy8g55SoIG9mZnNldFdpZHRoIC8gb2Zmc2V0SGVpZ2h0IOW4g+WxgOWwuuWvuO+8muWFpeWcuuWKqOeUu+W4piBzY2FsZe+8jGdldEJvdW5kaW5nQ2xpZW50UmVjdCDkvJrmioogNzYwIOmHj+aIkCA3NDlcclxuICAgICAgY29uc3QgdyA9IE1hdGgucm91bmQocGFuZWwub2Zmc2V0V2lkdGgpO1xyXG4gICAgICBjb25zdCBoID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRIZWlnaHQpO1xyXG4gICAgICBpZiAodyA8IDMwMCB8fCBoIDwgMjYwKSByZXR1cm47XHJcbiAgICAgIGlmICh0aGlzLmZsb2F0U2l6ZSAmJiBNYXRoLmFicyh0aGlzLmZsb2F0U2l6ZS53IC0gdykgPCAxICYmIE1hdGguYWJzKHRoaXMuZmxvYXRTaXplLmggLSBoKSA8IDEpIHJldHVybjtcclxuICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHcsIGggfTtcclxuICAgICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgICB9KTtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlci5vYnNlcnZlKHBhbmVsKTtcclxuICB9XHJcblxyXG4gIC8qKiDmgaLlpI3orrDlv4bkvY3nva7ml7blpLnlm57op4blj6PvvJrmjaLov4fmmL7npLrlmaggLyDmlLnov4fnvKnmlL7lkI7vvIzml6flnZDmoIflj6/og73mlbTlnZfokL3lnKjlsY/luZXlpJYgKi9cclxuICBwcml2YXRlIGNsYW1wRmxvYXRQb3Mocm9vdDogSFRNTEVsZW1lbnQsIHBvczogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9KTogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHtcclxuICAgIGNvbnN0IHIgPSByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG4gICAgY29uc3QgdyA9IHIud2lkdGggfHwgODQwO1xyXG4gICAgY29uc3QgaCA9IHIuaGVpZ2h0IHx8IDYwMDtcclxuICAgIGNvbnN0IG1heFggPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJXaWR0aCAtIHcgLSA4KTtcclxuICAgIGNvbnN0IG1heFkgPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJIZWlnaHQgLSBoIC0gOCk7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICB4OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueCksIG1heFgpLFxyXG4gICAgICB5OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueSksIG1heFkpLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWOn+eUn+S+p+agjyAvIOagh+etvumhtSA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBhc3luYyBvcGVuU2lkZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICBsZXQgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZih0aGlzLnZpZXdUeXBlLCBzaWRlLCB7XHJcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcclxuICAgICAgcmV2ZWFsOiB0cnVlLFxyXG4gICAgfSk7XHJcbiAgICBpZiAodGhpcy5pc1N0YWxlTGVhZihsZWFmKSkge1xyXG4gICAgICBsZWFmLmRldGFjaCgpO1xyXG4gICAgICBsZWFmID0gYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmVuc3VyZVNpZGVMZWFmKHRoaXMudmlld1R5cGUsIHNpZGUsIHtcclxuICAgICAgICBhY3RpdmU6IHRydWUsXHJcbiAgICAgICAgcmV2ZWFsOiB0cnVlLFxyXG4gICAgICB9KTtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcclxuICAgIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykgdGhpcy5hdHRhY2hUb1ZpZXcobGVhZi52aWV3KTtcclxuICAgIHRoaXMua2luZCA9IHNpZGU7XHJcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIGFzeW5jIG9wZW5UYWIoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIC8vIOWPquWkjeeUqOS4u+WMuuWfn+eahOmmlumhteagh+etvu+8m+S+p+agj+mHjOmCo+S7veS4jeeul++8iOWQpuWImeOAjOaLluWIsOagh+etvuagj+OAjeS8muaKiumdouadv+eVmeWcqOS+p+agj++8iVxyXG4gICAgbGV0IGV4aXN0aW5nID0gKHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKVxyXG4gICAgICAuZmluZCgobCkgPT4gdGhpcy5zaWRlT2YobCkgPT09IG51bGwpO1xyXG4gICAgaWYgKGV4aXN0aW5nICYmIHRoaXMuaXNTdGFsZUxlYWYoZXhpc3RpbmcpKSB7XHJcbiAgICAgIGV4aXN0aW5nLmRldGFjaCgpO1xyXG4gICAgICBleGlzdGluZyA9IHVuZGVmaW5lZDtcclxuICAgIH1cclxuICAgIGNvbnN0IGxlYWY6IFdvcmtzcGFjZUxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XHJcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcclxuICAgIGVsc2UgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiB0aGlzLnZpZXdUeXBlLCBhY3RpdmU6IHRydWUgfSk7XHJcbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XHJcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcyhsZWFmKTtcclxuICAgIHRoaXMua2luZCA9ICd0YWInO1xyXG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCd0YWInLCBLSU5EX05BTUUudGFiKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOeDremHjei9veWQjuaXp+aPkuS7tueVmeS4i+eahOWQjOexu+Wei+inhuWbvu+8mmluc3RhbmNlb2Yg5LiN6K6k77yM5b6X5o2i5LiA5Liq55yf5q2j5bGe5LqO5pys6L2u5o+S5Lu255qE6KeG5Zu+ICovXHJcbiAgcHJpdmF0ZSBpc1N0YWxlTGVhZihsZWFmOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB8IHVuZGVmaW5lZCk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKCFsZWFmKSByZXR1cm4gZmFsc2U7XHJcbiAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHsgZ2V0Vmlld1R5cGU/OiAoKSA9PiBzdHJpbmcgfSB8IG51bGw7XHJcbiAgICByZXR1cm4gdmlldz8uZ2V0Vmlld1R5cGU/LigpID09PSB0aGlzLnZpZXdUeXBlICYmICEodmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBpZiAoIShsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykpIHtcclxuICAgICAgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiB0aGlzLnZpZXdUeXBlLCBhY3RpdmU6IHRydWUgfSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6KeG5Zu+5omT5byA77ya6Z2i5p2/5qC55pCs6L+b6KeG5Zu+5a655ZmoICovXHJcbiAgYXR0YWNoVG9WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSB2aWV3LmNvbnRlbnRFbCkgdmlldy5jb250ZW50RWwuYXBwZW5kQ2hpbGQocm9vdCk7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnKTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1lZGdlJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcclxuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XHJcbiAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XHJcbiAgICBjb25zdCBsZWFmID0gKHZpZXcgYXMgdW5rbm93biBhcyB7IGxlYWY/OiBXb3Jrc3BhY2VMZWFmIH0pLmxlYWY7XHJcbiAgICB0aGlzLmtpbmQgPSBsZWFmID8gKHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInKSA6ICd0YWInO1xyXG4gICAgY29uc3QgaXNUYWIgPSB0aGlzLmtpbmQgPT09ICd0YWInO1xyXG4gICAgLy8g5qCH562+6aG15LiO5L6n5qCP6aG155qE5a655Zmo55WZ55m95LiN5ZCM77ya5qCH562+6aG154Wn552A5Y6f5Z6LIC5wYW5lLS10YWIg55qEIDI0LzM2LzE4IOS4jiA5NjAg5bGF5LitXHJcbiAgICB2aWV3LmNvbnRlbnRFbC5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXZpZXctY29udGVudC0tdGFiJywgaXNUYWIpO1xyXG4gICAgdmlldy5jb250ZW50RWwuY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS12aWV3LWNvbnRlbnQtLXNpZGUnLCAhaXNUYWIpO1xyXG4gICAgaWYgKGxlYWYpIHRoaXMuYmluZFRhYkhlYWRlcihsZWFmKTtcclxuICAgIHRoaXMucGFuZWwuc2V0SG9zdCh0aGlzLmtpbmQsIEtJTkRfTkFNRVt0aGlzLmtpbmRdKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XHJcbiAgICB0aGlzLmFybUdyaXBIaW50KCk7XHJcbiAgICB0aGlzLmVudGVyKHRoaXMua2luZCk7XHJcbiAgICBpZiAobGVhZiAmJiBpc1RhYikgdGhpcy5nbG93VGFiSGVhZGVyKGxlYWYpO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICAvKiog6KeG5Zu+5YWz6Zet77yI55So5oi354K5IMOXIC8g5o+S5Lu25Y246L2977yJ77ya6Z2i5p2/5qC55YWI5a+E5a2Y77yM5LiN6ZSA5q+BICovXHJcbiAgZGV0YWNoRnJvbVZpZXcodmlldzogSG9tZVZpZXcpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKHJvb3QgJiYgdmlldy5jb250ZW50RWwuY29udGFpbnMocm9vdCkpIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNpZGVPZihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogJ2xlZnQnIHwgJ3JpZ2h0JyB8IG51bGwge1xyXG4gICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgY29udGFpbmVyRWw/OiBIVE1MRWxlbWVudCB9KS5jb250YWluZXJFbDtcclxuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKSByZXR1cm4gJ2xlZnQnO1xyXG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSByZXR1cm4gJ3JpZ2h0JztcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5bqV6YOoIERvY2sgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgbW91bnRCb3R0b20oKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgaWYgKHRoaXMuYm90dG9tRWw/LmlzQ29ubmVjdGVkKSB7XHJcbiAgICAgIHRoaXMuc3luY0JvdHRvbUl0ZW1zKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGRvY2sgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcclxuICAgIGNvbnN0IGdyaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcclxuICAgIGdyaXAudHlwZSA9ICdidXR0b24nO1xyXG4gICAgZ3JpcC5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20tZ3JpcCc7XHJcbiAgICBncmlwLnRpdGxlID0gJ+aLluWKqOaNouW9ouaAgSc7XHJcbiAgICBncmlwLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICfmi5bliqjmjaLlvaLmgIEnKTtcclxuICAgIGdyaXAuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKCdncmlwJywgMTQpO1xyXG4gICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZ3JpcCk7XHJcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgaXRlbXMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW1zJztcclxuICAgIGNvbnN0IGRpdiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2knKTtcclxuICAgIGRpdi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20tZGl2JztcclxuICAgIGNvbnN0IGhvbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcclxuICAgIGhvbWUudHlwZSA9ICdidXR0b24nO1xyXG4gICAgaG9tZS5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taG9tZSBiei1ob21lLXBvcC10cmlnZ2VyJztcclxuICAgIGhvbWUudGl0bGUgPSAn5YWl5Y+jJztcclxuICAgIGhvbWUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xyXG4gICAgaG9tZS5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJiei1ob21lLWJvdHRvbS1icmFuZFwiPiR7YnJhbmRIdG1sKDE1KX08L3NwYW4+PHNwYW4gY2xhc3M9XCJiei1ob21lLWJvdHRvbS10eHRcIj7lhaXlj6M8L3NwYW4+YFxyXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6LWhvbWUtdGRvdHNcIj48aT48L2k+PGk+PC9pPjxpPjwvaT48L3NwYW4+JztcclxuICAgIGhvbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcclxuICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLnRvZ2dsZVBvcCgnYm90dG9tJyk7XHJcbiAgICB9KTtcclxuICAgIGRvY2suYXBwZW5kKGdyaXAsIGl0ZW1zLCBkaXYsIGhvbWUpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChkb2NrKTtcclxuICAgIHRoaXMuYm90dG9tRWwgPSBkb2NrO1xyXG4gICAgdGhpcy5ib3R0b21JdGVtc0VsID0gaXRlbXM7XHJcbiAgICB0aGlzLmJvdHRvbUhvbWVFbCA9IGhvbWU7XHJcbiAgICB0aGlzLmtpbmQgPSAnYm90dG9tJztcclxuICAgIHRoaXMuc3luY0JvdHRvbUl0ZW1zKCk7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOW6leagj+WFpeWPo+Wwgemhtu+8muWPr+ingeWFpeWPo+acgOWkmiAxMiDkuKrvvJviiaQ3IOeUqCA0MHB444CBOOKAkzEyIOeUqCAzNHB477yMXHJcbiAgICog56m66Ze05LiN5aSf5YaNIDJweCDkuIDmoaPlvoDkuIvorqnvvIzkvYbkuI3kvY7kuo4gMjhweO+8m+esrCAxMyDkuKrotbflhajpg6jov5vmnKvlsL7jgIzii6/jgI3vvIzngrnlvIDlrozmlbTpnaLmnb/jgIJcclxuICAgKi9cclxuICBwcml2YXRlIHN5bmNCb3R0b21JdGVtcygpOiB2b2lkIHtcclxuICAgIGNvbnN0IGRvY2sgPSB0aGlzLmJvdHRvbUVsO1xyXG4gICAgY29uc3QgaXRlbXMgPSB0aGlzLmJvdHRvbUl0ZW1zRWw7XHJcbiAgICBpZiAoIWRvY2sgfHwgIWl0ZW1zIHx8ICFkb2NrLmlzQ29ubmVjdGVkKSByZXR1cm47XHJcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCk7XHJcbiAgICBjb25zdCBjb3VudCA9IGVudHJpZXMubGVuZ3RoO1xyXG4gICAgY29uc3QgbGltaXQgPSBNYXRoLm1pbihjb3VudCwgMTIpO1xyXG4gICAgY29uc3QgbWF4V2lkdGggPSBNYXRoLm1heCgyNDAsIE1hdGguZmxvb3Iod2luZG93LmlubmVyV2lkdGggKiAwLjcyKSk7XHJcbiAgICBkb2NrLnN0eWxlLm1heFdpZHRoID0gYCR7bWF4V2lkdGh9cHhgO1xyXG5cclxuICAgIGNvbnN0IGdyaXBXID0gMjA7XHJcbiAgICBjb25zdCBob21lVyA9IHRoaXMuYm90dG9tSG9tZUVsPy5vZmZzZXRXaWR0aCB8fCA4MjtcclxuICAgIGNvbnN0IGZpeGVkID0gMTggKyA1ICogMyArIDkgKyBncmlwVyArIGhvbWVXOyAvLyBwYWRkaW5nICsgZG9jayBnYXAgKyDliIbpmpTnur8gKyDmiormiYsgKyDlhaXlj6NcclxuICAgIGNvbnN0IGZpdEZvciA9IChzaXplOiBudW1iZXIpOiBudW1iZXIgPT4gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcigobWF4V2lkdGggLSBmaXhlZCArIDQpIC8gKHNpemUgKyA0KSkpO1xyXG4gICAgbGV0IHNpemUgPSBjb3VudCA8PSA3ID8gNDAgOiAzNDtcclxuICAgIGxldCBmaXQgPSBmaXRGb3Ioc2l6ZSk7XHJcbiAgICB3aGlsZSAoZml0IDwgbGltaXQgJiYgc2l6ZSA+IDI4KSB7XHJcbiAgICAgIHNpemUgLT0gMjtcclxuICAgICAgZml0ID0gZml0Rm9yKHNpemUpO1xyXG4gICAgfVxyXG4gICAgZG9jay5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1iei1kb2NrLWl0ZW0nLCBgJHtzaXplfXB4YCk7XHJcblxyXG4gICAgaXRlbXMuaW5uZXJIVE1MID0gJyc7XHJcbiAgICBmb3IgKGNvbnN0IGUgb2YgZW50cmllcy5zbGljZSgwLCBsaW1pdCkpIHtcclxuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XHJcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XHJcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSc7XHJcbiAgICAgIGJ0bi5kYXRhc2V0LnRpcCA9IGUubmFtZTtcclxuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGUubmFtZSk7XHJcbiAgICAgIGlmIChlLmNvbG9yKSBidG4uc3R5bGUuY29sb3IgPSBlLmNvbG9yO1xyXG4gICAgICBidG4uaW5uZXJIVE1MID0gZW50cnlHbHlwaEh0bWwoZSwgTWF0aC5tYXgoMTIsIE1hdGgucm91bmQoc2l6ZSAqIDAuNSkpKTtcclxuICAgICAgdGhpcy5tb3VudEx1Y2lkZShidG4pO1xyXG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcclxuICAgICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgICB0aGlzLnJ1bkVudHJ5KGUpO1xyXG4gICAgICB9KTtcclxuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQoYnRuKTtcclxuICAgIH1cclxuICAgIGlmIChsaW1pdCA8IGNvdW50KSB7XHJcbiAgICAgIGNvbnN0IG1vcmUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcclxuICAgICAgbW9yZS50eXBlID0gJ2J1dHRvbic7XHJcbiAgICAgIG1vcmUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0gYnotaG9tZS1ib3R0b20tbW9yZSc7XHJcbiAgICAgIG1vcmUuZGF0YXNldC50aXAgPSBg6L+Y5pyJICR7Y291bnQgLSBsaW1pdH0g5Liq5YWl5Y+jIMK3IOeCueW8gOWujOaVtOmdouadv2A7XHJcbiAgICAgIG1vcmUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYOi/mOaciSAke2NvdW50IC0gbGltaXR9IOS4quWFpeWPo2ApO1xyXG4gICAgICBtb3JlLnRleHRDb250ZW50ID0gJ+KLryc7XHJcbiAgICAgIG1vcmUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcclxuICAgICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgICB0aGlzLnNob3dQb3AoJ2JvdHRvbScpO1xyXG4gICAgICB9KTtcclxuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQobW9yZSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5YWl5Y+j5aKe5YigIC8g5pe26Ze057q/5Y+Y5Yqo5ZCO77yM57yp55Wl5b2i5oCB5LiK55qE6K6h5pWw5LiO5bqV5qCP5o6S5biD6Lef552A5Yi35pawICovXHJcbiAgcmVmcmVzaENocm9tZSgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmtpbmQgPT09ICdib3R0b20nKSB0aGlzLnN5bmNCb3R0b21JdGVtcygpO1xyXG4gICAgaWYgKHRoaXMua2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRTdWJFbCkge1xyXG4gICAgICBjb25zdCBob3QgPSB0aGlzLnBsdWdpbi5ob3RDb3VudCh0aGlzLmNvcHlJZCk7XHJcbiAgICAgIHRoaXMuaXNsYW5kU3ViRWwudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6PmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XHJcbiAgICB9XHJcbiAgICBpZiAodGhpcy5raW5kID09PSAnc3RhdHVzYmFyJyAmJiB0aGlzLnN0YXR1c2JhckxhYmVsRWwpIHtcclxuICAgICAgdGhpcy5zdGF0dXNiYXJMYWJlbEVsLnRleHRDb250ZW50ID0gYOWFpeWPoyAke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH1gO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6aG26YOo54G15Yqo5bKbID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIGlmICh0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaXNsYW5kID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBpc2xhbmQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kIGJ6LWhvbWUtcG9wLXRyaWdnZXInO1xyXG4gICAgaXNsYW5kLnRpdGxlID0gJ+WFpeWPoyc7XHJcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2J1dHRvbicpO1xyXG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcclxuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBkb3RzLmNsYXNzTmFtZSA9ICdiei1ob21lLXRkb3RzIGJ6LWhvbWUtaXNsYW5kLWRvdHMnO1xyXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpICs9IDEpIGRvdHMuYXBwZW5kQ2hpbGQoZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaScpKTtcclxuICAgIGNvbnN0IHRpbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICB0aW1lLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC10aW1lJztcclxuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XHJcbiAgICB0aW1lLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG5vdy5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhub3cuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XHJcbiAgICBjb25zdCBzdWIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLXN1Yic7XHJcbiAgICBjb25zdCBob3QgPSB0aGlzLnBsdWdpbi5ob3RDb3VudCh0aGlzLmNvcHlJZCk7XHJcbiAgICBzdWIudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6PmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XHJcbiAgICBpc2xhbmQuYXBwZW5kKGRvdHMsIHRpbWUsIHN1Yik7XHJcbiAgICB0aGlzLmlzbGFuZFN1YkVsID0gc3ViO1xyXG4gICAgaXNsYW5kLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xyXG4gICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgdGhpcy50b2dnbGVQb3AoJ2lzbGFuZCcpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhpc2xhbmQpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChpc2xhbmQpO1xyXG4gICAgdGhpcy5pc2xhbmRFbCA9IGlzbGFuZDtcclxuICAgIHRoaXMua2luZCA9ICdpc2xhbmQnO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDotLTovrnoh6rliqjmmL7pmpAgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgbW91bnRFZGdlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgaWYgKHRoaXMuZWRnZUVsPy5pc0Nvbm5lY3RlZCkge1xyXG4gICAgICBpZiAodGhpcy5raW5kID09PSBgZWRnZS0ke3NpZGV9YCkgcmV0dXJuO1xyXG4gICAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZWRnZScpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgZWRnZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgZWRnZS5jbGFzc05hbWUgPSBgYnotaG9tZS1lZGdlIGJ6LWhvbWUtZWRnZS0tJHtzaWRlfWA7XHJcbiAgICBjb25zdCByYWlsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICByYWlsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcmFpbCc7XHJcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcclxuICAgIHJhaWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPo++8iOaLluWKqOaNouW9ouaAge+8iScpO1xyXG4gICAgcmFpbC50aXRsZSA9ICflhaXlj6Mgwrcg5ouW5Yqo5o2i5b2i5oCBJztcclxuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBkb3RzLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtZG90cyc7XHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkgKz0gMSkge1xyXG4gICAgICBjb25zdCBkb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XHJcbiAgICAgIGRvdHMuYXBwZW5kQ2hpbGQoZG90KTtcclxuICAgIH1cclxuICAgIGNvbnN0IGNhcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgIGNhcC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLWNhcCc7XHJcbiAgICBjYXAuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKHNpZGUgPT09ICdsZWZ0JyA/ICdjaGV2UmlnaHQnIDogJ2NoZXZMZWZ0JywgMTApO1xyXG4gICAgcmFpbC5hcHBlbmQoZG90cywgY2FwKTtcclxuICAgIGNvbnN0IHBhbmVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBwYW5lbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXBhbmVsIGJ6aG0tbm9zY3JvbGwnO1xyXG4gICAgZWRnZS5hcHBlbmQocmFpbCwgcGFuZWwpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlZGdlKTtcclxuICAgIHRoaXMuZWRnZUVsID0gZWRnZTtcclxuXHJcbiAgICBjb25zdCBvcGVuID0gKCk6IHZvaWQgPT4ge1xyXG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xyXG4gICAgICBpZiAoZWRnZS5jbGFzc0xpc3QuY29udGFpbnMoJ2J6LWhvbWUtZWRnZS0tb3BlbicpKSByZXR1cm47XHJcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xyXG4gICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcclxuICAgICAgaWYgKHJvb3QucGFyZW50RWxlbWVudCAhPT0gcGFuZWwpIHtcclxuICAgICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xyXG4gICAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1wb3AnKTtcclxuICAgICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcclxuICAgICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xyXG4gICAgICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XHJcbiAgICAgICAgcGFuZWwuYXBwZW5kQ2hpbGQocm9vdCk7XHJcbiAgICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgICAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xyXG4gICAgICAgIHRoaXMuaW5zdGFsbEVzYygpO1xyXG4gICAgICAgIHRoaXMucGFuZWwuc2V0SG9zdChzaWRlID09PSAnbGVmdCcgPyAnZWRnZS1sZWZ0JyA6ICdlZGdlLXJpZ2h0JywgS0lORF9OQU1FW3NpZGUgPT09ICdsZWZ0JyA/ICdlZGdlLWxlZnQnIDogJ2VkZ2UtcmlnaHQnXSk7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xyXG4gICAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XHJcbiAgICAgIH1cclxuICAgIH07XHJcbiAgICBjb25zdCBzY2hlZHVsZUNsb3NlID0gKCk6IHZvaWQgPT4ge1xyXG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xyXG4gICAgICB0aGlzLmVkZ2VDbG9zZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4gZWRnZS5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKSwgNjIwKTtcclxuICAgIH07XHJcbiAgICBpZiAodGhpcy5wbHVnaW4uaG92ZXJFeHBhbmQpIHJhaWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VlbnRlcicsIG9wZW4pO1xyXG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcclxuICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XHJcbiAgICAgIC8vIOaCrOWBnOW3sue7j+WxleW8gOaXtu+8jOi/meS4gOS4i+eCueWHu+S4jeivpeWPjeaJi+aUtui1t++8iOm8oOagh+enu+W8gOaJjeaUtu+8iVxyXG4gICAgICBvcGVuKCk7XHJcbiAgICB9KTtcclxuICAgIHRoaXMuYmluZENvbXBhY3REcmFnKHJhaWwpO1xyXG4gICAgcGFuZWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VlbnRlcicsICgpID0+IHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5lZGdlQ2xvc2VUaW1lcikpO1xyXG4gICAgcGFuZWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VsZWF2ZScsIHNjaGVkdWxlQ2xvc2UpO1xyXG4gICAgZWRnZS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XHJcbiAgICB0aGlzLmtpbmQgPSBgZWRnZS0ke3NpZGV9YDtcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBvcGVuRWRnZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGVkZ2UgPSB0aGlzLmVkZ2VFbDtcclxuICAgIGlmICghZWRnZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xyXG4gICAgY29uc3QgcGFuZWwgPSBlZGdlLnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVkZ2UtcGFuZWwnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XHJcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcclxuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHBhbmVsKSB7XHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1lZGdlJyk7XHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1wb3AnKTtcclxuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XHJcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XHJcbiAgICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XHJcbiAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xyXG4gICAgICB0aGlzLnBhbmVsLnNldEhvc3QodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0JywgS0lORF9OQU1FW3RoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCddKTtcclxuICAgICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xyXG4gICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xyXG4gICAgfVxyXG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlm77moIflhaXlj6PvvIhyaWJib24gLyDnirbmgIHmoI8gLyDlj7PkuIrop5LvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgbW91bnRSaWJib25FbnRyeSgpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICBpZiAoIXRoaXMucmliYm9uRWwpIHtcclxuICAgICAgdGhpcy5yaWJib25FbCA9IHRoaXMucGx1Z2luLmFkZFJpYmJvbkljb24oJ2xheW91dC1ncmlkJywgJ+WFpeWPoycsICgpID0+IHtcclxuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgICB0aGlzLnRvZ2dsZVBvcCgncmliYm9uJyk7XHJcbiAgICAgIH0pO1xyXG4gICAgICB0aGlzLnJpYmJvbkVsLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtcmliYm9uJywgJ2J6LWhvbWUtcG9wLXRyaWdnZXInKTtcclxuICAgICAgdGhpcy5yaWJib25FbC5pbm5lckhUTUwgPSBicmFuZEh0bWwoMTcpO1xyXG4gICAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyh0aGlzLnJpYmJvbkVsKTtcclxuICAgIH1cclxuICAgIHRoaXMua2luZCA9ICdyaWJib24nO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICBtb3VudFN0YXR1c2JhckVudHJ5KCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIGlmICghdGhpcy5zdGF0dXNiYXJFbCkge1xyXG4gICAgICBjb25zdCBlbCA9IHRoaXMucGx1Z2luLmFkZFN0YXR1c0Jhckl0ZW0oKTtcclxuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzYmFyJywgJ2J6LWhvbWUtcG9wLXRyaWdnZXInKTtcclxuICAgICAgY29uc3QgaWMgPSBlbC5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1zdGF0dXNiYXItaWMnIH0pO1xyXG4gICAgICBpYy5pbm5lckhUTUwgPSBicmFuZEh0bWwoMTApO1xyXG4gICAgICBjb25zdCBsYWJlbCA9IGVsLmNyZWF0ZVNwYW4oeyB0ZXh0OiBg5YWl5Y+jICR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofWAsIGNsczogJ2J6LWhvbWUtc3RhdHVzYmFyLWxhYmVsJyB9KTtcclxuICAgICAgdGhpcy5zdGF0dXNiYXJMYWJlbEVsID0gbGFiZWw7XHJcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPo++8iOaLluWKqOaNouW9ouaAge+8iSc7XHJcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xyXG4gICAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICAgIHRoaXMudG9nZ2xlUG9wKCdzdGF0dXNiYXInKTtcclxuICAgICAgfSk7XHJcbiAgICAgIHRoaXMuc3RhdHVzYmFyRWwgPSBlbDtcclxuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZWwpO1xyXG4gICAgfVxyXG4gICAgdGhpcy5raW5kID0gJ3N0YXR1c2Jhcic7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIG1vdW50SGVhZGVyRW50cnkoKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInKTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XHJcbiAgICB0aGlzLmtpbmQgPSAnaGVhZGVyJztcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWcqOW9k+WJjea/gOa0u+eahOS4u+WMuuWfn+inhuWbvuWPs+S4iuinkuWKoOS4gOaemuaTjeS9nOWbvuagh++8iOS+p+agjyBsZWFmIOayoeacieWPr+ingemhteecie+8jOS4jeiDvemAieWug++8iSAqL1xyXG4gIGluc3RhbGxIZWFkZXJBY3Rpb24oKTogdm9pZCB7XHJcbiAgICBjb25zdCBsZWFmID0gdGhpcy5tYWluTGVhZigpO1xyXG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgIGFkZEFjdGlvbj86IChpY29uOiBzdHJpbmcsIHRpdGxlOiBzdHJpbmcsIGNiOiAoZTogTW91c2VFdmVudCkgPT4gdm9pZCkgPT4gSFRNTEVsZW1lbnQ7XHJcbiAgICB9IHwgbnVsbDtcclxuICAgIGlmICghdmlldz8uYWRkQWN0aW9uIHx8IHRoaXMuaGVhZGVyVmlld3MuaGFzKHZpZXcpKSByZXR1cm47XHJcbiAgICB0aGlzLmhlYWRlclZpZXdzLmFkZCh2aWV3KTtcclxuICAgIGNvbnN0IGVsID0gdmlldy5hZGRBY3Rpb24oJ2xheW91dC1ncmlkJywgJ+WFpeWPoycsICgpID0+IHtcclxuICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XHJcbiAgICAgIHRoaXMudG9nZ2xlUG9wKCdoZWFkZXInKTtcclxuICAgIH0pO1xyXG4gICAgaWYgKGVsKSB7XHJcbiAgICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaGVhZGVyLWFjdGlvbicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XHJcbiAgICAgIGVsLmlubmVySFRNTCA9IGJyYW5kSHRtbCgxNCk7XHJcbiAgICAgIC8vIOWOn+WeiyAudGFjdC1lbnRyeSDlnKjmnIDlj7PjgIHigKYg5LmL5ZCOXHJcbiAgICAgIGlmIChlbC5wYXJlbnRFbGVtZW50KSBlbC5wYXJlbnRFbGVtZW50LmFwcGVuZENoaWxkKGVsKTtcclxuICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zLnB1c2goZWwpO1xyXG4gICAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhlbCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5Li75Yy65Z+f5pyA6L+R55qEIGxlYWbvvJthY3RpdmVMZWFmIOWPr+iDveaYr+S+p+agj+S5puetvi/mkJzntKLpobXvvIzpobXnnInlm77moIflnKjpgqPlhL/nnIvkuI3op4EgKi9cclxuICBwcml2YXRlIG1haW5MZWFmKCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcclxuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMuYXBwLndvcmtzcGFjZS5hY3RpdmVMZWFmO1xyXG4gICAgaWYgKGFjdGl2ZSAmJiB0aGlzLnNpZGVPZihhY3RpdmUpID09PSBudWxsKSByZXR1cm4gYWN0aXZlO1xyXG4gICAgY29uc3Qgd3MgPSB0aGlzLmFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgIHJvb3RTcGxpdD86IHVua25vd247XHJcbiAgICAgIGdldE1vc3RSZWNlbnRMZWFmPzogKHJvb3Q/OiB1bmtub3duKSA9PiBXb3Jrc3BhY2VMZWFmIHwgbnVsbDtcclxuICAgIH07XHJcbiAgICBjb25zdCByZWNlbnQgPSB3cy5nZXRNb3N0UmVjZW50TGVhZj8uKHdzLnJvb3RTcGxpdCk7XHJcbiAgICBpZiAocmVjZW50ICYmIHRoaXMuc2lkZU9mKHJlY2VudCkgPT09IG51bGwpIHJldHVybiByZWNlbnQ7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmdouadv+WKqOS9nCA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICAvKiog54K55YWl5Y+j77ya5omn6KGM5ZG95LukIC8g5Zue6LCD77yb5rWu56qX5b2i5oCB5LiL6K6p5L2NICovXHJcbiAgcnVuRW50cnkoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XHJcbiAgICBpZiAoZW50cnkudGFyZ2V0KSB7XHJcbiAgICAgIHRoaXMuZGlzbWlzc0Zvck5hdmlnYXRpb24oKTtcclxuICAgICAgdm9pZCB0aGlzLnBsdWdpbi5ydW5FbnRyeShlbnRyeSwgdGhpcy5jb3B5SWQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBsZXQgb2sgPSBmYWxzZTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGlmIChlbnRyeS5ydW4pIHtcclxuICAgICAgICB2b2lkIGVudHJ5LnJ1bigpO1xyXG4gICAgICAgIG9rID0gdHJ1ZTtcclxuICAgICAgfSBlbHNlIGlmIChlbnRyeS5jb21tYW5kKSB7XHJcbiAgICAgICAgb2sgPSB0aGlzLmFwcC5jb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoZW50cnkuY29tbWFuZCkgIT09IGZhbHNlO1xyXG4gICAgICB9XHJcbiAgICB9IGNhdGNoIChlKSB7XHJcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDlhaXlj6PmiafooYzlpLHotKUnLCBlbnRyeS5pZCwgZSk7XHJcbiAgICB9XHJcbiAgICBpZiAoIW9rKSBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN5pqC5pe25LiN5Y+v55SoYCk7XHJcbiAgICB0aGlzLmRpc21pc3NGb3JOYXZpZ2F0aW9uKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5omT5byA5YaF5a655ZCO6K6p5Ye65L2N572u77ya5rWu56qXL+i0tOi+ueaUtui1t++8m+S+p+agj+mhteOAgeagh+etvumhteeVmeedgO+8jOWGheWuueWcqOaWsOagh+etvumHjOaJk+W8gCAqL1xyXG4gIHByaXZhdGUgZGlzbWlzc0Zvck5hdmlnYXRpb24oKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgb3duZXIgPSB0aGlzLm93bmVyT2Yocm9vdCk7XHJcbiAgICBpZiAob3duZXIgPT09ICdmbG9hdCcpIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICBlbHNlIGlmIChvd25lciA9PT0gJ2JvdHRvbScgfHwgb3duZXIgPT09ICdpc2xhbmQnIHx8IG93bmVyID09PSAncmliYm9uJyB8fCBvd25lciA9PT0gJ3N0YXR1c2JhcicgfHwgb3duZXIgPT09ICdoZWFkZXInKSB7XHJcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgfVxyXG4gICAgZWxzZSBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcclxuICAgICAgdGhpcy5lZGdlRWw/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5b2i5oCB5YiH5o2iIC8g5riF55CGID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIC8qKiDlhbPmjonmiYDmnInnlLHmnKzmj5Lku7bliJvlu7rnmoTljp/nlJ/pobXvvIjov4Hnp7vliLDnvKnnlaXlvaLmgIHml7blhYjmlLbotbDvvIzpgb/lhY3nlZnkuIvnqbrmoIfnrb7vvIkgKi9cclxuICBwcml2YXRlIGRldGFjaEFsbExlYXZlcyhleGNlcHQ/OiBXb3Jrc3BhY2VMZWFmKTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcclxuICAgICAgaWYgKGxlYWYgPT09IGV4Y2VwdCkgY29udGludWU7XHJcbiAgICAgIGxlYWYuZGV0YWNoKCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhpZGVQYW5lbCgpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICBjb25zdCBzaGVsZiA9IHRoaXMuZW5zdXJlU2hlbGYoKTtcclxuICAgIHNoZWxmLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBlbnN1cmVTaGVsZigpOiBIVE1MRWxlbWVudCB7XHJcbiAgICBpZiAodGhpcy5zaGVsZj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnNoZWxmO1xyXG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGVsLmNsYXNzTmFtZSA9ICdiei1ob21lLXNoZWxmJztcclxuICAgIGVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcclxuICAgIHRoaXMuc2hlbGYgPSBlbDtcclxuICAgIHJldHVybiBlbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xlYXJQZXJpcGhlcmFsKC4uLmtpbmRzOiBBcnJheTwnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UnIHwgJ3JpYmJvbicgfCAnc3RhdHVzYmFyJyB8ICdoZWFkZXInPik6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBraW5kIG9mIGtpbmRzKSB7XHJcbiAgICAgIGlmIChraW5kID09PSAnYm90dG9tJyAmJiB0aGlzLmJvdHRvbUVsKSB7XHJcbiAgICAgICAgdGhpcy5ib3R0b21FbC5yZW1vdmUoKTtcclxuICAgICAgICB0aGlzLmJvdHRvbUVsID0gbnVsbDtcclxuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJyAmJiB0aGlzLmlzbGFuZEVsKSB7XHJcbiAgICAgICAgdGhpcy5pc2xhbmRFbC5yZW1vdmUoKTtcclxuICAgICAgICB0aGlzLmlzbGFuZEVsID0gbnVsbDtcclxuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnZWRnZScgJiYgdGhpcy5lZGdlRWwpIHtcclxuICAgICAgICB0aGlzLmVkZ2VFbC5yZW1vdmUoKTtcclxuICAgICAgICB0aGlzLmVkZ2VFbCA9IG51bGw7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicpIHtcclxuICAgICAgICB0aGlzLnJlbW92ZVJpYmJvbkFjdGlvbigpO1xyXG4gICAgICAgIGlmICh0aGlzLnJpYmJvbkVsKSB7XHJcbiAgICAgICAgICB0aGlzLnJpYmJvbkVsLnJlbW92ZSgpO1xyXG4gICAgICAgICAgdGhpcy5yaWJib25FbCA9IG51bGw7XHJcbiAgICAgICAgfVxyXG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmIHRoaXMuc3RhdHVzYmFyRWwpIHtcclxuICAgICAgICB0aGlzLnN0YXR1c2JhckVsLnJlbW92ZSgpO1xyXG4gICAgICAgIHRoaXMuc3RhdHVzYmFyRWwgPSBudWxsO1xyXG4gICAgICAgIHRoaXMuc3RhdHVzYmFyTGFiZWxFbCA9IG51bGw7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIHtcclxuICAgICAgICBmb3IgKGNvbnN0IGVsIG9mIHRoaXMuaGVhZGVyQWN0aW9ucykgZWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zID0gW107XHJcbiAgICAgICAgdGhpcy5oZWFkZXJWaWV3cy5jbGVhcigpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKipcclxuICAgKiDlm77moIfljLrlgZzpnaDlkI7miorov5nmnprov5jnu5nljp/nlJ/moI/vvIjljp/lnovmlLnliqggMDXvvInjgIJcclxuICAgKiBhZGRSaWJib25JY29uIOi/lOWbnueahOWPquaYr+WFg+e0oO+8jOebtOaOpSByZW1vdmUg5Y+q5pivIERPTSDmsqHkuobvvIxhY3Rpb24g6L+Y55WZ5ZyoIGxlZnRSaWJib24uaXRlbXMg6YeM77yMXHJcbiAgICog6YeN6L295ZCO5Lya6YeN5paw6ZW/5Ye65p2l77yb5b+F6aG76LCD5YaF6YOoIHJlbW92ZVJpYmJvbkFjdGlvbihwbHVnaW5JZDp0aXRsZSkg5omN566X55yf56e76Zmk44CCXHJcbiAgICovXHJcbiAgcHJpdmF0ZSByZW1vdmVSaWJib25BY3Rpb24oKTogdm9pZCB7XHJcbiAgICBjb25zdCBsZWZ0ID0gKHRoaXMuYXBwLndvcmtzcGFjZSBhcyB1bmtub3duIGFzIHtcclxuICAgICAgbGVmdFJpYmJvbj86IHsgcmVtb3ZlUmliYm9uQWN0aW9uPzogKGlkOiBzdHJpbmcpID0+IHZvaWQgfTtcclxuICAgIH0pPy5sZWZ0UmliYm9uO1xyXG4gICAgaWYgKCFsZWZ0Py5yZW1vdmVSaWJib25BY3Rpb24pIHJldHVybjtcclxuICAgIHRyeSB7XHJcbiAgICAgIGxlZnQucmVtb3ZlUmliYm9uQWN0aW9uKGAke3RoaXMucGx1Z2luLm1hbmlmZXN0LmlkfTrlhaXlj6NgKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDlhoXpg6ggQVBJIOWPmOWKqOaXtumdmem7mO+8muiHs+WwkSBET00g5bey57uP5pGY5o6JICovXHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6Z2i5p2/5qC55b2T5YmN5oyC5Zyo5ZOq56eN5a6/5Li76YeMICovXHJcbiAgcHJpdmF0ZSBvd25lck9mKHJvb3Q6IEhUTUxFbGVtZW50KTogSG9zdEtpbmQgfCBudWxsIHtcclxuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLXBvcC1sYXllcicpKSByZXR1cm4gdGhpcy5wb3BLaW5kID8/IHRoaXMua2luZDtcclxuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHJldHVybiAnZmxvYXQnO1xyXG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZWRnZScpKSB7XHJcbiAgICAgIHJldHVybiAodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0JykgYXMgSG9zdEtpbmQ7XHJcbiAgICB9XHJcbiAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcclxuICAgIGlmIChsZWFmKSByZXR1cm4gdGhpcy5zaWRlT2YobGVhZikgPz8gJ3RhYic7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaG9zdExlYWYocm9vdDogSFRNTEVsZW1lbnQpOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB7XHJcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcclxuICAgICAgY29uc3QgdmlldyA9IGxlYWYudmlldyBhcyB1bmtub3duIGFzIHsgY29udGVudEVsPzogSFRNTEVsZW1lbnQgfTtcclxuICAgICAgaWYgKHZpZXc/LmNvbnRlbnRFbD8uY29udGFpbnMocm9vdCkpIHJldHVybiBsZWFmO1xyXG4gICAgfVxyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSBFU0MgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgcHJpdmF0ZSBpbnN0YWxsRXNjKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xyXG4gICAgdGhpcy5lc2NIYW5kbGVyID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHtcclxuICAgICAgaWYgKGUua2V5ICE9PSAnRXNjYXBlJykgcmV0dXJuO1xyXG4gICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICAgIC8vIOacieaooeaAgeahhuW8gOedgO+8iOWuieijheeqlyAvIOWIq+eahOaPkuS7tueahOW8leWvvOeql++8ieaXtu+8jEVzYyDlvZLlroPvvIzliKvpobrluKbmiorpnaLmnb/kuZ/lhbPkuoZcclxuICAgICAgaWYgKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5tb2RhbC1jb250YWluZXInKSkgcmV0dXJuO1xyXG4gICAgICAvLyDnurjmhJ/orr7nva7lsYIgLyDmt7vliqDlsYLlvIDnnYDml7blkIznkIbvvJpFc2Mg5Y+q5YWz5b2T5YmN6L+Z5LiA5bGC77yM6Z2i5p2/55WZ5Zyo5Y6f5ZywXHJcbiAgICAgIGlmIChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuYnpobS1tZGwtbGF5ZXInKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLmNsb3NlKCk7XHJcbiAgICB9O1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuZXNjSGFuZGxlciwgdHJ1ZSk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJlbW92ZUVzYygpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5lc2NIYW5kbGVyKSByZXR1cm47XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5lc2NIYW5kbGVyLCB0cnVlKTtcclxuICAgIHRoaXMuZXNjSGFuZGxlciA9IG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmi5bliqjvvIjmqKrmnaAg4oaSIOiQveeCuSDihpIg5pCs5a6277yJID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIC8qKlxyXG4gICAqIOWOn+eUn+agh+etvuWktOS5n+W9k+aLluWKqOaJi+afhO+8mumdouadv+WPmOaIkOagh+etvuWQju+8jOeUqOaIt+esrOS4gOWPjeW6lOaYr+aLluagh+etvuacrOi6q++8jFxyXG4gICAqIOS4jeaYr+aLlumHjOmdoumCo+adoSAxMnB4IOe7huadoOOAglxyXG4gICAqXHJcbiAgICog6L+Z6YeM5b+F6aG75oqKIE9ic2lkaWFuIOiHquW3seeahOagh+etvuaLluaLveaMoeaOie+8muagh+etvuWktOaYryBkcmFnZ2FibGUg5YWD57Sg77yM5Y6f55SfXHJcbiAgICog5ouW5ou95LiA5ZCv5Yqo77yIZHJhZ3N0YXJ0IOKGkiB3b3Jrc3BhY2Uub25EcmFnTGVhZu+8iea1j+iniOWZqOWwseS8muWPkSBwb2ludGVyY2FuY2Vs77yMXHJcbiAgICog5oiR5Lus55qEIHBvaW50ZXJtb3ZlIOmTvuaWreWcqOesrCAwLjUg57Gz77yM6JC954K55Yik5a6a5Y6L5qC56LeR5LiN5Yiw4oCU4oCU5LqO5piv5ouW5Yiw5bGP5bmVXHJcbiAgICog5Lit6Ze05Y+q5Lya6KKr5Y6f55Sf5ouW5oiQ5Li75Yy65Z+f5qCH562+77yM5ouW5Yiw5Yqf6IO95Yy65Lmf5rKh5Y+N5bqU44CCXHJcbiAgICpcclxuICAgKiDmi6bmiKrngrnmlL7lnKggd2luZG93IOeahOaNleiOt+mYtuaute+8muavlOagh+etvuWktOiHquW3seeahCBkcmFnc3RhcnQg55uR5ZCs5pu05pep5omn6KGM77yMXHJcbiAgICog6L+Y6IO96aG65omL6K6pIG1vdXNlZG93biAvIHBvaW50ZXJkb3duIOS4jeWGjeW+gOS4i+S8oO+8jOWOn+eUn+aLluaLvei/nui1t+aJi+mDveS4jeS8muacieOAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgYmluZFRhYkhlYWRlcihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogdm9pZCB7XHJcbiAgICBjb25zdCBlbCA9IChsZWFmIGFzIHVua25vd24gYXMgeyB0YWJIZWFkZXJFbD86IEhUTUxFbGVtZW50IH0pLnRhYkhlYWRlckVsO1xyXG4gICAgaWYgKCFlbCkgcmV0dXJuO1xyXG4gICAgdGhpcy50YWJIZWFkZXJMZWF2ZXMuc2V0KGVsLCBsZWFmKTtcclxuICAgIHRoaXMudGFiSGVhZGVycy5hZGQoZWwpO1xyXG4gICAgdGFiR3VhcmRPd25lcnMuc2V0KGVsLCB0aGlzKTtcclxuICAgIGluc3RhbGxUYWJHdWFyZCgpO1xyXG4gICAgaWYgKGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPT09ICcxJykgcmV0dXJuO1xyXG4gICAgZWwuZGF0YXNldC5iekRyYWdCb3VuZCA9ICcxJztcclxuICAgIGVsLmRhdGFzZXQuYnpIb21lVGFiID0gJzEnO1xyXG4gICAgZWwuc2V0QXR0cmlidXRlKCd0aXRsZScsICfmi5bliqjmoIfnrb7mjaLlvaLmgIEnKTtcclxuICAgIC8vIOWPjOS/nemZqe+8muacieS6m+eJiOacrOS8mumHjeaWsOaKiuagh+etvuWktOiuvuaIkOWPr+aLlu+8jOeql+WPo+e6pyBkcmFnc3RhcnQg5oum5oiq5LuN5YWc5bqVXHJcbiAgICBlbC5zZXRBdHRyaWJ1dGUoJ2RyYWdnYWJsZScsICdmYWxzZScpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOe8qeeVpeW9ouaAge+8muaVtOS4quWFpeWPo+mDveiDveaLlu+8jOeCueS4gOS4i+S7jeaYr+WOn+adpeeahOWxleW8gC/miZPlvIDooYzkuLogKi9cclxuICBwcml2YXRlIGJpbmRDb21wYWN0RHJhZyhlbDogSFRNTEVsZW1lbnQgfCBudWxsIHwgdW5kZWZpbmVkKTogdm9pZCB7XHJcbiAgICBpZiAoIWVsIHx8IGVsLmRhdGFzZXQuYnpDb21wYWN0RHJhZyA9PT0gJzEnKSByZXR1cm47XHJcbiAgICBlbC5kYXRhc2V0LmJ6Q29tcGFjdERyYWcgPSAnMSc7XHJcbiAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWRyYWdnYWJsZScpO1xyXG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xyXG4gICAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcclxuICAgICAgdGhpcy5iZWdpbkRyYWcoZSwgZmFsc2UsIHRydWUpO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiog5ouW5a6M57yp55Wl5b2i5oCB5ZCO77yM5rWP6KeI5Zmo6L+Y5Lya6KGl5LiA5LiqIGNsaWNr77yb6L+Z5Liq56qX5Y+j5YaF5ZCe5o6JICovXHJcbiAgcHJpdmF0ZSBjbGlja0FsbG93ZWQoKTogYm9vbGVhbiB7XHJcbiAgICByZXR1cm4gRGF0ZS5ub3coKSA+PSB0aGlzLnN1cHByZXNzQ2xpY2tVbnRpbDtcclxuICB9XHJcblxyXG4gIC8qKiDpnaLmnb/lm77moIfooajkuYvlpJbnmoTlhaXlj6Plm77moIfku43nlKggT2JzaWRpYW4g6Ieq5bim55qEIEx1Y2lkZSAqL1xyXG4gIHByaXZhdGUgbW91bnRMdWNpZGUoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IG5vZGUgb2YgQXJyYXkuZnJvbShlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYnotbHVjaWRlXScpKSkge1xyXG4gICAgICBzZXRJY29uKG5vZGUsIG5vZGUuZGF0YXNldC5iekx1Y2lkZSB8fCAnYm94Jyk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDnvKnnlaXlvaLmgIHvvJrop6blj5Hnianml4HlvLnlh7rlrozmlbTpnaLmnb8gPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgcHJpdmF0ZSBpc1BvcE9wZW4oKTogYm9vbGVhbiB7XHJcbiAgICByZXR1cm4gISF0aGlzLnBvcEVsPy5pc0Nvbm5lY3RlZDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2hvd1BvcChraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nICYmICF0aGlzLmJvdHRvbUVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudEJvdHRvbSgpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgIXRoaXMuaXNsYW5kRWw/LmlzQ29ubmVjdGVkKSB0aGlzLm1vdW50SXNsYW5kKCk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAncmliYm9uJyAmJiAhdGhpcy5yaWJib25FbD8uaXNDb25uZWN0ZWQpIHRoaXMubW91bnRSaWJib25FbnRyeSgpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3N0YXR1c2JhcicgJiYgIXRoaXMuc3RhdHVzYmFyRWw/LmlzQ29ubmVjdGVkKSB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInICYmIHRoaXMuaGVhZGVyQWN0aW9ucy5sZW5ndGggPT09IDApIHRoaXMubW91bnRIZWFkZXJFbnRyeSgpO1xyXG5cclxuICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBsYXllci5jbGFzc05hbWUgPSBgYnotaG9tZS1wb3AtbGF5ZXIgYnotaG9tZS1wb3AtbGF5ZXItLSR7a2luZH0gYnpobS1ub3Njcm9sbGA7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcclxuICAgIGxheWVyLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1lbWJlZGRlZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XHJcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcclxuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XHJcbiAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KGtpbmQsIEtJTkRfTkFNRVtraW5kXSk7XHJcbiAgICB0aGlzLmtpbmQgPSBraW5kO1xyXG4gICAgdGhpcy5wb3BFbCA9IGxheWVyO1xyXG4gICAgdGhpcy5wb3BLaW5kID0ga2luZDtcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcclxuICAgIHRoaXMuaW5zdGFsbEVzYygpO1xyXG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xyXG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcclxuICAgIHRoaXMuYXJtR3JpcEhpbnQoKTtcclxuICAgIHRoaXMuYmluZFBvcE91dHNpZGUoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGlkZVBvcCgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLnBvcE91dHNpZGUpIHtcclxuICAgICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLnBvcE91dHNpZGUsIHRydWUpO1xyXG4gICAgICB0aGlzLnBvcE91dHNpZGUgPSBudWxsO1xyXG4gICAgfVxyXG4gICAgLy8g5LiK5LiA6L2u56a75Zy66L+Y5rKh6LWw5a6M77ya5YWI5oqK5pen5bGC5pGY5o6J77yM6YG/5YWN5q6L5b2x5Y+g5Zyo5paw5bGC5LiKXHJcbiAgICBpZiAodGhpcy5wb3BMZWF2ZVRpbWVyKSB7XHJcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5wb3BMZWF2ZVRpbWVyKTtcclxuICAgICAgdGhpcy5wb3BMZWF2ZVRpbWVyID0gMDtcclxuICAgICAgdGhpcy5wb3BFbD8ucmVtb3ZlKCk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBsYXllciA9IHRoaXMucG9wRWw7XHJcbiAgICBpZiAoIWxheWVyKSByZXR1cm47XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGNvbnN0IGFuaW1hdGUgPSAhIXJvb3QgJiYgcm9vdC5jbGFzc0xpc3QuY29udGFpbnMoJ2J6LWhvbWUtaG9zdC0tcG9wJylcclxuICAgICAgJiYgdGhpcy5wbHVnaW4uZWZmZWN0aXZlTW90aW9uICE9PSAnb2ZmJztcclxuICAgIHRoaXMucG9wRWwgPSBudWxsO1xyXG4gICAgdGhpcy5wb3BLaW5kID0gbnVsbDtcclxuICAgIHRoaXMucmVtb3ZlRXNjKCk7XHJcbiAgICBpZiAoIWFuaW1hdGUpIHtcclxuICAgICAgbGF5ZXIucmVtb3ZlKCk7XHJcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIC8vIOWFiOWKoCAtLWxlYXZpbmcg5pKt56a75Zy65reh5YWl5Y+N5ZCR77yM5Yqo55S757uT5p2f5YaN5pGYIERPTeOAgeaKiumdouadv+aUtuWbnuWvhOWtmOaKveWxiVxyXG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvcC0tbGVhdmluZycpO1xyXG4gICAgdGhpcy5wb3BMZWF2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLnBvcExlYXZlVGltZXIgPSAwO1xyXG4gICAgICBsYXllci5yZW1vdmUoKTtcclxuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLXBvcCcsICdiei1ob21lLWhvc3QtLXBvcC0tbGVhdmluZycpO1xyXG4gICAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgfSwgMTYwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgdG9nZ2xlUG9wKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5pc1BvcE9wZW4oKSkge1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5zaG93UG9wKGtpbmQpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBiaW5kUG9wT3V0c2lkZSgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLnBvcE91dHNpZGUpIHJldHVybjtcclxuICAgIHRoaXMucG9wT3V0c2lkZSA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHtcclxuICAgICAgaWYgKCF0aGlzLnBvcEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xyXG4gICAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBFbGVtZW50IHwgbnVsbDtcclxuICAgICAgaWYgKCF0YXJnZXQpIHJldHVybjtcclxuICAgICAgaWYgKHRoaXMucG9wRWwuY29udGFpbnModGFyZ2V0KSkgcmV0dXJuO1xyXG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJy5iemhtLWZtZW51JykpIHJldHVybjtcclxuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCcuYnotaG9tZS1wb3AtdHJpZ2dlcicpKSByZXR1cm47XHJcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgfTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5wb3BPdXRzaWRlLCB0cnVlKTtcclxuICB9XHJcblxyXG4gIC8qKiDnm7TmjqXmiZPlvIDvvIjmsqHmnInml6fpnaLmnb/lj6/ph4/vvInml7bmjInokL3ngrnmlrnlkJHlhaXlnLrvvJvmjaLlvaLmgIHotbDnurjniYfvvIzkuI3otbDov5nph4zjgIJcclxuICAgKiAg5LiO5Y6f5Z6L5LiA6Ie077ya5bemL+WPsy/moIfnrb7pobXliqjnmoTmmK/jgIzpobXjgI3vvIzlupXmoI8v5bKbL+i0tOi+uS/kuInmnprlsI/lm77moIfliqjnmoTmmK/op6blj5HnianmnKzouqvvvIxcclxuICAgKiAg5rWu56qX5LiO5by55bGC55u05o6l5Ye6546w77yI5Y6f5Z6L6YeM5a6D5Lus55qE5YWl5Zy66Z2g57q454mHIGdob3N077yJ44CCICovXHJcbiAgcHJpdmF0ZSBlbnRlcihraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAocm9vdCkge1xyXG4gICAgICBmb3IgKGNvbnN0IGNscyBvZiBBcnJheS5mcm9tKHJvb3QuY2xhc3NMaXN0KSkge1xyXG4gICAgICAgIGlmIChjbHMuc3RhcnRzV2l0aCgnYnotaG9tZS1ob3N0LS1lbnRlci0nKSkgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7XHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIHRoaXMuc2V0dGxlTm90ZShraW5kKTtcclxuICAgIHRoaXMuc3luY1Nwb3RzKGtpbmQpO1xyXG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nIHx8IGtpbmQgPT09ICdpc2xhbmQnIHx8IGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0J1xyXG4gICAgICB8fCBraW5kID09PSAncmliYm9uJyB8fCBraW5kID09PSAnc3RhdHVzYmFyJyB8fCBraW5kID09PSAnaGVhZGVyJykge1xyXG4gICAgICB0aGlzLmVudGVyVHJpZ2dlcihraW5kKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtpbmQgPT09ICdmbG9hdCcgfHwgIXJvb3QpIHJldHVybjtcclxuICAgIHZvaWQgcm9vdC5vZmZzZXRXaWR0aDtcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZChgYnotaG9tZS1ob3N0LS1lbnRlci0ke2tpbmR9YCk7XHJcbiAgfVxyXG5cclxuICAvKiog5bCP5Zu+5qCHL+eKtuaAgeagjy/pobXnnInlhaXlj6PvvJrlvZPliY3lvaLmgIHpgqPkuIDmnprluLjpqbvlgJ/oibLmj4/ovrnvvIjljp/lnosgLnNwb3TvvIkgKi9cclxuICBwcml2YXRlIHN5bmNTcG90cyhraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgdGhpcy5yaWJib25FbD8uY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS1zcG90Jywga2luZCA9PT0gJ3JpYmJvbicpO1xyXG4gICAgdGhpcy5zdGF0dXNiYXJFbD8uY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS1zcG90Jywga2luZCA9PT0gJ3N0YXR1c2JhcicpO1xyXG4gICAgY29uc3QgaGVhZCA9IHRoaXMuaGVhZGVyQWN0aW9uc1t0aGlzLmhlYWRlckFjdGlvbnMubGVuZ3RoIC0gMV07XHJcbiAgICBoZWFkPy5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXNwb3QnLCBraW5kID09PSAnaGVhZGVyJyk7XHJcbiAgfVxyXG5cclxuICAvKiog5Y6f5Z6L6YeM5q2j5paH5Lya6Lef552A5b2i5oCB5Y+Y5LiA5LiL77ya5bemL+WPs+agj+mhteaOqCAxMnB477yM5YW25L2Z5b2i5oCB6L275b6u5LiL5rKJ5LiA5qyhICovXHJcbiAgcHJpdmF0ZSBzZXR0bGVOb3RlKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICBpZiAoa2luZCA9PT0gJ3RhYicpIHJldHVybjtcclxuICAgIGNvbnN0IGxlYWYgPSB0aGlzLm1haW5MZWFmKCk7XHJcbiAgICBjb25zdCB2aWV3ID0gbGVhZj8udmlldyBhcyB1bmtub3duIGFzIHsgZ2V0Vmlld1R5cGU/OiAoKSA9PiBzdHJpbmc7IGNvbnRlbnRFbD86IEhUTUxFbGVtZW50IH0gfCBudWxsO1xyXG4gICAgaWYgKCF2aWV3IHx8IHZpZXcuZ2V0Vmlld1R5cGU/LigpICE9PSAnbWFya2Rvd24nIHx8ICF2aWV3LmNvbnRlbnRFbCkgcmV0dXJuO1xyXG4gICAgY29uc3QgZWwgPSB2aWV3LmNvbnRlbnRFbDtcclxuICAgIGNvbnN0IGNscyA9IGtpbmQgPT09ICdsZWZ0JyA/ICdiei1ob21lLW5vdGUtc2V0dGxlLXInXHJcbiAgICAgIDoga2luZCA9PT0gJ3JpZ2h0JyA/ICdiei1ob21lLW5vdGUtc2V0dGxlLWwnXHJcbiAgICAgICAgOiAnYnotaG9tZS1ub3RlLXNpbmsnO1xyXG4gICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ub3RlLXNpbmsnLCAnYnotaG9tZS1ub3RlLXNldHRsZS1sJywgJ2J6LWhvbWUtbm90ZS1zZXR0bGUtcicpO1xyXG4gICAgdm9pZCBlbC5vZmZzZXRXaWR0aDtcclxuICAgIGVsLmNsYXNzTGlzdC5hZGQoY2xzKTtcclxuICAgIGNvbnN0IGRvbmUgPSAoKTogdm9pZCA9PiB7IGVsLmNsYXNzTGlzdC5yZW1vdmUoY2xzKTsgfTtcclxuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2FuaW1hdGlvbmVuZCcsIGRvbmUsIHsgb25jZTogdHJ1ZSB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDop6blj5Hnianoh6rlt7HnmoTlhaXlnLrvvJpkb2NrUmlzZSAvIGlzbGFuZERyb3AgLyByYWlsSW5MwrdSIC8gc3BvdFB1bHNlKC42MnMpICovXHJcbiAgcHJpdmF0ZSBlbnRlclRyaWdnZXIoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIGxldCBlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJykgZWwgPSB0aGlzLmJvdHRvbUVsO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIGVsID0gdGhpcy5pc2xhbmRFbDtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0Jykge1xyXG4gICAgICBlbCA9IHRoaXMuZWRnZUVsPy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtZWRnZS1yYWlsJykgPz8gbnVsbDtcclxuICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicpIGVsID0gdGhpcy5yaWJib25FbDtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInKSBlbCA9IHRoaXMuc3RhdHVzYmFyRWw7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykgZWwgPSB0aGlzLmhlYWRlckFjdGlvbnNbdGhpcy5oZWFkZXJBY3Rpb25zLmxlbmd0aCAtIDFdID8/IG51bGw7XHJcbiAgICBpZiAoIWVsKSByZXR1cm47XHJcbiAgICBjb25zdCBjbHMgPSBgYnotaG9tZS10cmlnZ2VyLWVudGVyLS0ke2tpbmR9YDtcclxuICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoY2xzKTtcclxuICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XHJcbiAgICBlbC5jbGFzc0xpc3QuYWRkKGNscyk7XHJcbiAgICBjb25zdCBkb25lID0gKCk6IHZvaWQgPT4geyBlbD8uY2xhc3NMaXN0LnJlbW92ZShjbHMpOyB9O1xyXG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignYW5pbWF0aW9uZW5kJywgZG9uZSwgeyBvbmNlOiB0cnVlIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOagh+etvumhtei/m+WcuuaXtue7meagh+etvuWktOS4gOmBk+e0q+iJsuWGheWPkeWFie+8iOWOn+WeiyB0YWJHbG9377yJICovXHJcbiAgcHJpdmF0ZSBnbG93VGFiSGVhZGVyKGxlYWY6IFdvcmtzcGFjZUxlYWYpOiB2b2lkIHtcclxuICAgIC8vIOinhuWbviBvbk9wZW4g5pe25qCH562+5aS05Y+v6IO96L+Y5rKh5o2i5oiQ5pysIGxlYWYg55qE77yb562J5Lik5bin5YaN5Y+W5LiA5qyh77yM5Y+W5LiN5Yiw5bCxIDEyMG1zIOWFnOW6lVxyXG4gICAgY29uc3QgcnVuID0gKCkgPT4ge1xyXG4gICAgICBjb25zdCBlbCA9IChsZWFmIGFzIHVua25vd24gYXMgeyB0YWJIZWFkZXJFbD86IEhUTUxFbGVtZW50IH0pLnRhYkhlYWRlckVsO1xyXG4gICAgICBpZiAoIWVsIHx8ICFlbC5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xyXG4gICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLXRhYi1nbG93Jyk7XHJcbiAgICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XHJcbiAgICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtdGFiLWdsb3cnKTtcclxuICAgICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4gZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS10YWItZ2xvdycpLCA3NjApO1xyXG4gICAgfTtcclxuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiByZXF1ZXN0QW5pbWF0aW9uRnJhbWUocnVuKSk7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dChydW4sIDEyMCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGluc3RhbGxHcmlwKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XHJcbiAgICAgIHJvb3QuZGF0YXNldC5iekNsb3NlQm91bmQgPSAnMSc7XHJcbiAgICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xyXG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xyXG4gICAgICB9KTtcclxuICAgIH1cclxuICAgIGlmIChyb290LmRhdGFzZXQuYnpSYWlzZUJvdW5kICE9PSAnMScpIHtcclxuICAgICAgcm9vdC5kYXRhc2V0LmJ6UmFpc2VCb3VuZCA9ICcxJztcclxuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsICgpID0+IHtcclxuICAgICAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgICAgICB0aGlzLnJhaXNlRmxvYXQoKTtcclxuICAgICAgfSwgdHJ1ZSk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBncmlwID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZ3JpcCcpO1xyXG4gICAgaWYgKCFncmlwIHx8IGdyaXAuZGF0YXNldC5iekJvdW5kID09PSAnMScpIHJldHVybjtcclxuICAgIGdyaXAuZGF0YXNldC5iekJvdW5kID0gJzEnO1xyXG4gICAgZ3JpcC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB0aGlzLmJlZ2luRHJhZyhlKSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tIOmmluasoeaLluWKqOW8leWvvCAtLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgZ2V0IGhpbnREYXRhKCk6IEhvc3REYXRhIHtcclxuICAgIHJldHVybiB0aGlzLnBsdWdpbi5nZXRDb3B5RGF0YSh0aGlzLmNvcHlJZCkgYXMgSG9zdERhdGE7XHJcbiAgfVxyXG5cclxuICAvKiog5YmNIDMg5qyh5omT5byA77yaZ3JpcCDluLjmmL4gNjAl77yM5LiL5pa55rWu5LiA5p2hIDIg56eS5o+Q56S677yb5oiQ5Yqf5ouW6L+H5LiA5qyh5ZCO5rC45LmF5pS26LW3ICovXHJcbiAgcHJpdmF0ZSBhcm1HcmlwSGludCgpOiB2b2lkIHtcclxuICAgIGlmIChQbGF0Zm9ybS5pc01vYmlsZSB8fCB0aGlzLmRpc3Bvc2VkKSByZXR1cm47XHJcbiAgICBpZiAodGhpcy5oaW50RGF0YS5ncmlwSGludERvbmUpIHJldHVybjtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICBjb25zdCBvcGVucyA9ICh0aGlzLmhpbnREYXRhLmdyaXBPcGVucyA/PyAwKSArIDE7XHJcbiAgICBpZiAob3BlbnMgPiAzKSByZXR1cm47XHJcbiAgICB0aGlzLnBsdWdpbi5wYXRjaENvcHkodGhpcy5jb3B5SWQsIHsgZ3JpcE9wZW5zOiBvcGVucyB9IGFzIFBhcnRpYWw8Q29weURhdGE+KTtcclxuICAgIHRoaXMuZW5zdXJlR3JpcFRpcChyb290KTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ncmlwLWhpbnQnLCAnYnotaG9tZS1ncmlwLWhpbnQtdGlwJyk7XHJcbiAgICBpZiAodGhpcy5ncmlwSGludFRpbWVyKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZ3JpcEhpbnRUaW1lcik7XHJcbiAgICB0aGlzLmdyaXBIaW50VGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIHRoaXMuZ3JpcEhpbnRUaW1lciA9IDA7XHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ncmlwLWhpbnQtdGlwJyk7XHJcbiAgICB9LCAyMDAwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5zdXJlR3JpcFRpcChyb290OiBIVE1MRWxlbWVudCk6IEhUTUxFbGVtZW50IHtcclxuICAgIGxldCB0aXAgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1ncmlwLXRpcCcpO1xyXG4gICAgaWYgKCF0aXApIHtcclxuICAgICAgdGlwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICAgIHRpcC5jbGFzc05hbWUgPSAnYnotaG9tZS1ncmlwLXRpcCc7XHJcbiAgICAgIHRpcC50ZXh0Q29udGVudCA9ICfmi5bkvY/ov5nph4zvvIzlgZzpnaDliLDku7vmhI/kvY3nva4nO1xyXG4gICAgICByb290LmFwcGVuZENoaWxkKHRpcCk7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdGlwO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaIkOWKn+WBnOmdoOS4gOasoeWQjuaUtui1t+W8leWvvO+8m+eKtuaAgeWGmei/m+WJr+acrOaVsOaNriAqL1xyXG4gIHByaXZhdGUgbWFya0dyaXBIaW50RG9uZSgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmhpbnREYXRhLmdyaXBIaW50RG9uZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCB7IGdyaXBIaW50RG9uZTogdHJ1ZSB9IGFzIFBhcnRpYWw8Q29weURhdGE+KTtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgcm9vdD8uY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ncmlwLWhpbnQnLCAnYnotaG9tZS1ncmlwLWhpbnQtdGlwJyk7XHJcbiAgfVxyXG5cclxuICAvKiog6K6+572u6aG144CM5YaN55yL5LiA5qyh5byV5a+844CN5YWl5Y+j77ya6YeN572u54q25oCB5bm256uL5Yi75oqK5o+Q56S65pi+56S65LiA5qyhICovXHJcbiAgcmVwbGF5R3JpcEhpbnQoKTogdm9pZCB7XHJcbiAgICB0aGlzLnBsdWdpbi5wYXRjaENvcHkodGhpcy5jb3B5SWQsIHsgZ3JpcEhpbnREb25lOiBmYWxzZSwgZ3JpcE9wZW5zOiAwIH0gYXMgUGFydGlhbDxDb3B5RGF0YT4pO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAoIXJvb3QgfHwgUGxhdGZvcm0uaXNNb2JpbGUpIHJldHVybjtcclxuICAgIHRoaXMuZW5zdXJlR3JpcFRpcChyb290KTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ncmlwLWhpbnQnLCAnYnotaG9tZS1ncmlwLWhpbnQtdGlwJyk7XHJcbiAgICBpZiAodGhpcy5ncmlwSGludFRpbWVyKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZ3JpcEhpbnRUaW1lcik7XHJcbiAgICB0aGlzLmdyaXBIaW50VGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIHRoaXMuZ3JpcEhpbnRUaW1lciA9IDA7XHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ncmlwLWhpbnQtdGlwJyk7XHJcbiAgICB9LCAyMDAwKTtcclxuICB9XHJcblxyXG4gIGJlZ2luRHJhZyhlOiBQb2ludGVyRXZlbnQsIGZyb21UYWJIZWFkZXIgPSBmYWxzZSwgZnJvbUNvbXBhY3QgPSBmYWxzZSk6IHZvaWQge1xyXG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICAvLyDmoIfnrb7lpLTov5jopoHotJ/otKPjgIzngrnlh7vmv4DmtLvjgI3jgIHnvKnnlaXlvaLmgIHov5jopoHotJ/otKPjgIzngrnlh7vlsZXlvIDjgI3vvIxwb2ludGVyZG93biDkuI3og73mi6ZcclxuICAgIGlmICghZnJvbVRhYkhlYWRlciAmJiAhZnJvbUNvbXBhY3QpIHtcclxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgZ3JpcCA9IGZyb21UYWJIZWFkZXIgfHwgZnJvbUNvbXBhY3RcclxuICAgICAgPyBudWxsXHJcbiAgICAgIDogKGUudGFyZ2V0IGFzIEVsZW1lbnQpLmNsb3Nlc3QoJy5iemhtLWdyaXAnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XHJcbiAgICB0cnkge1xyXG4gICAgICBncmlwPy5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDlkIjmiJDkuovku7Yv5bey6YeK5pS+55qE5oyH6ZKI77ya5rKh5pyJIGNhcHR1cmUg5Lmf6IO96Z2gIHdpbmRvdyDnm5HlkKzlrozmiJDmi5bliqggKi9cclxuICAgIH1cclxuICAgIGNvbnN0IHJlY3QgPSByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG4gICAgY29uc3Qgc291cmNlRWwgPSBmcm9tQ29tcGFjdCA/IChlLmN1cnJlbnRUYXJnZXQgYXMgSFRNTEVsZW1lbnQgfCBudWxsKSA6IG51bGw7XHJcbiAgICBjb25zdCBzb3VyY2VSZWN0ID0gc291cmNlRWw/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpID8/IG51bGw7XHJcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhZnJvbUNvbXBhY3QgJiYgISFyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJyk7XHJcbiAgICB0aGlzLmRyYWcgPSB7XHJcbiAgICAgIHBvaW50ZXJJZDogZS5wb2ludGVySWQsXHJcbiAgICAgIHN0YXJ0WDogZS5jbGllbnRYLFxyXG4gICAgICBzdGFydFk6IGUuY2xpZW50WSxcclxuICAgICAgb3JpZ2luOiB7IHg6IHJlY3QubGVmdCwgeTogcmVjdC50b3AgfSxcclxuICAgICAgc2l6ZTogeyB3OiByZWN0LndpZHRoLCBoOiByZWN0LmhlaWdodCB9LFxyXG4gICAgICBtb3ZlZDogZmFsc2UsXHJcbiAgICAgIGZyb21GbG9hdCxcclxuICAgICAgZnJvbUNvbXBhY3QsXHJcbiAgICAgIGZyb21UYWJIZWFkZXIsXHJcbiAgICAgIHJvb3QsXHJcbiAgICAgIHNvdXJjZVJlY3QsXHJcbiAgICB9O1xyXG4gICAgLy8g6LW35omL5riF56m65LiK5LiA5bin57yT5a2Y77ya55+p5b2i6YeN5paw6YeP77yMckFGIOaMgui0pua4hembtu+8jOepuueZveaPkOekuuaUtuWbnlxyXG4gICAgdGhpcy5kcmFnUmVjdHMgPSBudWxsO1xyXG4gICAgdGhpcy5wZW5kaW5nTW92ZSA9IG51bGw7XHJcbiAgICBpZiAodGhpcy5kcmFnUmFmKSB7IGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMuZHJhZ1JhZik7IHRoaXMuZHJhZ1JhZiA9IDA7IH1cclxuICAgIHRoaXMuY2xlYXJCbGFua0hpbnQoKTtcclxuICAgIGlmIChmcm9tRmxvYXQpIHtcclxuICAgICAgLy8g5Y6f5Z6L77ya5rWu56qX5Y6f5Zyw5reh5LiL5Y6777yM5LiA5byg57q454mH6Lef552A5oyH6ZKI77yb5p2+5omL6JC95Zyo5Yir5aSE5bCx5piv5o2i5L2N572u77yM6JC95Zyo6JC954K55bCx5YGc6Z2gXHJcbiAgICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycsICdiei1ob21lLWhvc3QtLWRyYWctZ2hvc3QnKTtcclxuICAgICAgdGhpcy5zaG93RHJhZ1BhcGVyKHJlY3QpO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nLW91dCcpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgbW92ZSA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB0aGlzLnF1ZXVlTW92ZShldik7XHJcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XHJcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIG1vdmUpO1xyXG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdXApO1xyXG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcclxuICAgICAgaWYgKHRoaXMuZHJhZ1JhZikgeyBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLmRyYWdSYWYpOyB0aGlzLmRyYWdSYWYgPSAwOyB9XHJcbiAgICAgIHRoaXMucGVuZGluZ01vdmUgPSBudWxsO1xyXG4gICAgICB2b2lkIHRoaXMub25EcmFnRW5kKGV2KTtcclxuICAgIH07XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcclxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcclxuICB9XHJcblxyXG4gIC8qKiBwb2ludGVybW92ZSDpq5jpopHlm57osIPvvJrlj6rmjILmnIDlkI7kuIDluKflnZDmoIfvvIxyQUYg6YeM5ZCI5bm26LeR6JC954K55Yik5a6a5LiO57q454mH5L2N56e7ICovXHJcbiAgcHJpdmF0ZSBxdWV1ZU1vdmUoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XHJcbiAgICB0aGlzLnBlbmRpbmdNb3ZlID0geyB4OiBlLmNsaWVudFgsIHk6IGUuY2xpZW50WSB9O1xyXG4gICAgaWYgKHRoaXMuZHJhZ1JhZikgcmV0dXJuO1xyXG4gICAgdGhpcy5kcmFnUmFmID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHtcclxuICAgICAgdGhpcy5kcmFnUmFmID0gMDtcclxuICAgICAgY29uc3QgcCA9IHRoaXMucGVuZGluZ01vdmU7XHJcbiAgICAgIHRoaXMucGVuZGluZ01vdmUgPSBudWxsO1xyXG4gICAgICBpZiAocCkgdGhpcy5vbkRyYWdNb3ZlKHAueCwgcC55KTtcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBvbkRyYWdNb3ZlKHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XHJcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcclxuICAgIGlmICghc3QpIHJldHVybjtcclxuICAgIGNvbnN0IGR4ID0geCAtIHN0LnN0YXJ0WDtcclxuICAgIGNvbnN0IGR5ID0geSAtIHN0LnN0YXJ0WTtcclxuICAgIC8vIOinpuWPkemYiOWAvCA4cHjvvJrmiYvmipblh6Dlg4/ntKDkuI3ov5vlhaXmi5bliqhcclxuICAgIGlmICghc3QubW92ZWQgJiYgTWF0aC5oeXBvdChkeCwgZHkpIDwgOCkgcmV0dXJuO1xyXG4gICAgc3QubW92ZWQgPSB0cnVlO1xyXG4gICAgaWYgKHN0LmZyb21GbG9hdCkge1xyXG4gICAgICBjb25zdCBweCA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lcldpZHRoIC0gODAsIHN0Lm9yaWdpbi54ICsgZHgpKTtcclxuICAgICAgY29uc3QgcHkgPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJIZWlnaHQgLSA2MCwgc3Qub3JpZ2luLnkgKyBkeSkpO1xyXG4gICAgICBjb25zdCB6b25lTm93ID0gdGhpcy5oaXRUZXN0KHgsIHkpO1xyXG4gICAgICAvLyDmjIfliLDmnInlvaLnirbnmoTokL3ngrnvvIznurjniYflhYjmm7/nm67moIfljaDkvY3vvJvlkKbliJnnurjniYflsLHmmK/mta7nqpfnmoTmlrDkvY3nva5cclxuICAgICAgaWYgKHpvbmVOb3c/LnJlY3QgJiYgem9uZU5vdy5yZWN0LmhlaWdodCA+PSAyMDApIHtcclxuICAgICAgICBjb25zdCByID0gem9uZU5vdy5yZWN0O1xyXG4gICAgICAgIGNvbnN0IHJhZGl1cyA9IHpvbmVOb3cua2luZCA9PT0gJ2xlZnQnIHx8IHpvbmVOb3cua2luZCA9PT0gJ3JpZ2h0JyA/ICcwcHgnIDogJzE4cHgnO1xyXG4gICAgICAgIHRoaXMucG9zaXRpb25EcmFnUGFwZXIoci5sZWZ0LCByLnRvcCwgci53aWR0aCwgci5oZWlnaHQsIHJhZGl1cyk7XHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgdGhpcy5wb3NpdGlvbkRyYWdQYXBlcihweCwgcHksIHN0LnNpemUudywgc3Quc2l6ZS5oLCAnMThweCcpO1xyXG4gICAgICB9XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICB0aGlzLnNob3dHaG9zdCh4LCB5KTtcclxuICAgICAgLy8g57yp55Wl5b2i5oCB5ouW5Yiw56m655m95aSE77ya5Y+q5pyJ55yf5q2j5ouW5Ye66Kem5Y+R54mpIDI0cHgg5Lul5LiK5omN5o+Q56S65Y+v6L2s5rWu56qXXHJcbiAgICAgIGlmICh0aGlzLm91dHNpZGVTb3VyY2UoeCwgeSkgPj0gMjQpIHRoaXMuc2hvd0JsYW5rSGludCh4LCB5KTtcclxuICAgICAgZWxzZSB0aGlzLmNsZWFyQmxhbmtIaW50KCk7XHJcbiAgICB9XHJcbiAgICBjb25zdCB6b25lID0gdGhpcy5oaXRUZXN0KHgsIHkpO1xyXG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIHgsIHkpO1xyXG4gICAgZWxzZSBpZiAoem9uZSkgdGhpcy5wb3NpdGlvbkhpbnQoeCwgeSk7XHJcbiAgfVxyXG5cclxuICAvKiog5oyH6ZKI56a76Kem5Y+R54mp55+p5b2i55qE6Led56a777yIcHjvvInvvJvph4/kuI3liLDnn6nlvaLlsLHpgIDlm57nprvotbfmiYvngrnnmoTot53nprsgKi9cclxuICBwcml2YXRlIG91dHNpZGVTb3VyY2UoeDogbnVtYmVyLCB5OiBudW1iZXIpOiBudW1iZXIge1xyXG4gICAgY29uc3Qgc3QgPSB0aGlzLmRyYWc7XHJcbiAgICBjb25zdCByID0gc3Q/LnNvdXJjZVJlY3Q7XHJcbiAgICBpZiAoIXIpIHJldHVybiBzdCA/IE1hdGguaHlwb3QoeCAtIHN0LnN0YXJ0WCwgeSAtIHN0LnN0YXJ0WSkgOiAwO1xyXG4gICAgY29uc3Qgb3ggPSB4IDwgci5sZWZ0ID8gci5sZWZ0IC0geCA6IHggPiByLnJpZ2h0ID8geCAtIHIucmlnaHQgOiAwO1xyXG4gICAgY29uc3Qgb3kgPSB5IDwgci50b3AgPyByLnRvcCAtIHkgOiB5ID4gci5ib3R0b20gPyB5IC0gci5ib3R0b20gOiAwO1xyXG4gICAgcmV0dXJuIE1hdGguaHlwb3Qob3gsIG95KTtcclxuICB9XHJcblxyXG4gIC8qKiDmta7nqpfmi5bliqjml7bnmoTnurjniYfvvJrlkozmjaLlvaLmgIHnmoTpgqPlvKDlkIzkuIDlpZfnmq7vvIguYnotaG9tZS1tb3Rpb24tZ2hvc3TvvIkgKi9cclxuICBwcml2YXRlIHNob3dEcmFnUGFwZXIocmVjdDogRE9NUmVjdCk6IHZvaWQge1xyXG4gICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xyXG4gICAgY29uc3QgcGFwZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIHBhcGVyLmNsYXNzTmFtZSA9ICdiei1ob21lLW1vdGlvbi1naG9zdCc7XHJcbiAgICBwYXBlci5zdHlsZS5sZWZ0ID0gJzBweCc7XHJcbiAgICBwYXBlci5zdHlsZS50b3AgPSAnMHB4JztcclxuICAgIHBhcGVyLnN0eWxlLnRyYW5zZm9ybU9yaWdpbiA9ICd0b3AgbGVmdCc7XHJcbiAgICBwYXBlci5zdHlsZS53aWxsQ2hhbmdlID0gJ3RyYW5zZm9ybSc7XHJcbiAgICBwYXBlci5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWdyaXBcIj48L3NwYW4+PHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWJyYW5kXCI+JHticmFuZEh0bWwoMTgpfTwvc3Bhbj5gXHJcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1sYWJlbFwiPiR7dGhpcy5naG9zdExhYmVsKCl9PC9zcGFuPmA7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKHBhcGVyKTtcclxuICAgIHRoaXMuZHJhZ1BhcGVyID0gcGFwZXI7XHJcbiAgICBjb25zdCBwYW5lbEVsID0gdGhpcy5wYW5lbC5nZXQoKT8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XHJcbiAgICBjb25zdCByYWRpdXMgPSBwYW5lbEVsID8gZ2V0Q29tcHV0ZWRTdHlsZShwYW5lbEVsKS5ib3JkZXJSYWRpdXMgOiAnMThweCc7XHJcbiAgICB0aGlzLnBvc2l0aW9uRHJhZ1BhcGVyKHJlY3QubGVmdCwgcmVjdC50b3AsIHJlY3Qud2lkdGgsIHJlY3QuaGVpZ2h0LCByYWRpdXMpO1xyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog57q454mH5L2N56e777ya5Zu65a6a5ZyoIDAsMO+8jOWuvemrmC/lnIbop5Llj6rlnKjokL3ngrnliIfmjaLml7blhpnkuIDmrKHvvIxtb3ZlIOW4p+WPquWKqCB0cmFuc2Zvcm3jgIJcclxuICAgKiB0cmFuc2Zvcm0tb3JpZ2luIOWbuuWumiB0b3AgbGVmdO+8jHRyYW5zbGF0ZTNkIOi3n+aJi++8jOS4jei1sCBsZWZ0L3RvcCDluIPlsYDlsZ7mgKfjgIJcclxuICAgKi9cclxuICBwcml2YXRlIHBvc2l0aW9uRHJhZ1BhcGVyKHg6IG51bWJlciwgeTogbnVtYmVyLCB3OiBudW1iZXIsIGg6IG51bWJlciwgcmFkaXVzOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGNvbnN0IHBhcGVyID0gdGhpcy5kcmFnUGFwZXI7XHJcbiAgICBpZiAoIXBhcGVyKSByZXR1cm47XHJcbiAgICBjb25zdCBtID0gdGhpcy5wYXBlck1ldHJpY3M7XHJcbiAgICBpZiAoIW0gfHwgTWF0aC5hYnMobS53IC0gdykgPiAxIHx8IE1hdGguYWJzKG0uaCAtIGgpID4gMSB8fCBtLnJhZGl1cyAhPT0gcmFkaXVzKSB7XHJcbiAgICAgIHBhcGVyLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZCh3KX1weGA7XHJcbiAgICAgIHBhcGVyLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoaCl9cHhgO1xyXG4gICAgICBwYXBlci5zdHlsZS5ib3JkZXJSYWRpdXMgPSByYWRpdXM7XHJcbiAgICAgIHRoaXMucGFwZXJNZXRyaWNzID0geyB3LCBoLCByYWRpdXMgfTtcclxuICAgIH1cclxuICAgIHBhcGVyLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUzZCgke01hdGgucm91bmQoeCl9cHgsICR7TWF0aC5yb3VuZCh5KX1weCwgMClgO1xyXG4gICAgdGhpcy5kcmFnUGFwZXJSZWN0ID0geyB4LCB5LCB3LCBoIH07XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsZWFyRHJhZ1BhcGVyKCk6IHZvaWQge1xyXG4gICAgdGhpcy5kcmFnUGFwZXI/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5kcmFnUGFwZXIgPSBudWxsO1xyXG4gICAgdGhpcy5kcmFnUGFwZXJSZWN0ID0gbnVsbDtcclxuICAgIHRoaXMucGFwZXJNZXRyaWNzID0gbnVsbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZmFkZURyYWdQYXBlcigpOiB2b2lkIHtcclxuICAgIGNvbnN0IHBhcGVyID0gdGhpcy5kcmFnUGFwZXI7XHJcbiAgICBpZiAoIXBhcGVyKSByZXR1cm47XHJcbiAgICB0aGlzLmRyYWdQYXBlciA9IG51bGw7XHJcbiAgICBpZiAodGhpcy5wbHVnaW4uZWZmZWN0aXZlTW90aW9uID09PSAnb2ZmJykge1xyXG4gICAgICBwYXBlci5yZW1vdmUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgcGFwZXIuc3R5bGUudHJhbnNpdGlvbiA9ICdvcGFjaXR5IHZhcigtLWJ6aG0tZHVyLTEsIDEyMG1zKSBlYXNlJztcclxuICAgIHBhcGVyLnN0eWxlLm9wYWNpdHkgPSAnMCc7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBwYXBlci5yZW1vdmUoKSwgMzIwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgb25EcmFnRW5kKGU6IFBvaW50ZXJFdmVudCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3Qgc3QgPSB0aGlzLmRyYWc7XHJcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xyXG4gICAgaWYgKCFzdCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgem9uZSA9IHRoaXMuem9uZTtcclxuICAgIGNvbnN0IGVuZFggPSBlLmNsaWVudFg7XHJcbiAgICBjb25zdCBlbmRZID0gZS5jbGllbnRZO1xyXG4gICAgdGhpcy5jbGVhckdob3N0KCk7XHJcbiAgICB0aGlzLmNsZWFyQmxhbmtIaW50KCk7XHJcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xyXG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0JywgJ2J6LWhvbWUtaG9zdC0tZHJhZy1naG9zdCcpO1xyXG4gICAgaWYgKCFzdC5tb3ZlZCkge1xyXG4gICAgICB0aGlzLmNsZWFyRHJhZ1BhcGVyKCk7XHJcbiAgICAgIHJldHVybjsgLy8g5Y2V5Ye75qiq5p2g5LiN5pCs5a62XHJcbiAgICB9XHJcbiAgICBpZiAoc3QuZnJvbUNvbXBhY3QpIHRoaXMuc3VwcHJlc3NDbGlja1VudGlsID0gRGF0ZS5ub3coKSArIDM1MDtcclxuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcclxuICAgICAgY29uc3QgcGFwZXIgPSB0aGlzLmRyYWdQYXBlclJlY3Q7XHJcbiAgICAgIGlmICh6b25lKSB7XHJcbiAgICAgICAgLy8g57q454mH5bey57uP5pu/55uu5qCH5Y2g5aW95L2N77yM55u05o6l6ZW/5Ye655yf6Z2i5p2/77yM57q454mH5reh5Ye677yI5Y6f5Z6LIGRlbW8g55qE6JC95Zyw77yJXHJcbiAgICAgICAgYXdhaXQgdGhpcy5taWdyYXRlKHpvbmUua2luZCwgdHJ1ZSk7XHJcbiAgICAgICAgdGhpcy5tYXJrR3JpcEhpbnREb25lKCk7XHJcbiAgICAgICAgdGhpcy5mYWRlRHJhZ1BhcGVyKCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIHRoaXMuY2xlYXJEcmFnUGFwZXIoKTtcclxuICAgICAgaWYgKHBhcGVyKSB7XHJcbiAgICAgICAgY29uc3QgeCA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lcldpZHRoIC0gODAsIHBhcGVyLngpKTtcclxuICAgICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHBhcGVyLnkpKTtcclxuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4LCB5IH07XHJcbiAgICAgICAgdGhpcy5hcHBseUZsb2F0UG9zKHN0LnJvb3QsIHRoaXMuZmxvYXRQb3MpO1xyXG4gICAgICB9XHJcbiAgICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAoIXpvbmUpIHtcclxuICAgICAgLy8g57yp55Wl5b2i5oCB77ya5Y+q5pyJ55yf5q2j5ouW5Ye66Kem5Y+R54mpIDI0cHgg5Lul5LiK44CB6JC95Yiw56m655m95aSE5omN6L2s5rWu56qX77yb5ZCm5YiZ5L+d5oyB5Y6f5b2i5oCB5bm26L275o+Q56S6XHJcbiAgICAgIGlmICh0aGlzLm91dHNpZGVTb3VyY2VBdChzdCwgZW5kWCwgZW5kWSkgPj0gMjQpIHtcclxuICAgICAgICB0aGlzLnNob3dGbG9hdCgpO1xyXG4gICAgICAgIHRoaXMubWFya0dyaXBIaW50RG9uZSgpO1xyXG4gICAgICB9IGVsc2Uge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoJ+W3suS/neaMgeWOn+W9ouaAge+8muaLluS9j+mdouadv++8jOWBnOWIsOW6leagj+OAgeS+p+agj+etieiQveeCuScpO1xyXG4gICAgICB9XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xyXG4gICAgdGhpcy5tYXJrR3JpcEhpbnREb25lKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5p2+5omL54K556a76Kem5Y+R54mp55+p5b2i55qE6Led56a777yI5LiO5ouW5Yqo5Lit5ZCM5LiA5Y+j5b6E77yJICovXHJcbiAgcHJpdmF0ZSBvdXRzaWRlU291cmNlQXQoc3Q6IE5vbk51bGxhYmxlPEhvc3RNYW5hZ2VyWydkcmFnJ10+LCB4OiBudW1iZXIsIHk6IG51bWJlcik6IG51bWJlciB7XHJcbiAgICBjb25zdCByID0gc3Quc291cmNlUmVjdDtcclxuICAgIGlmICghcikgcmV0dXJuIE1hdGguaHlwb3QoeCAtIHN0LnN0YXJ0WCwgeSAtIHN0LnN0YXJ0WSk7XHJcbiAgICBjb25zdCBveCA9IHggPCByLmxlZnQgPyByLmxlZnQgLSB4IDogeCA+IHIucmlnaHQgPyB4IC0gci5yaWdodCA6IDA7XHJcbiAgICBjb25zdCBveSA9IHkgPCByLnRvcCA/IHIudG9wIC0geSA6IHkgPiByLmJvdHRvbSA/IHkgLSByLmJvdHRvbSA6IDA7XHJcbiAgICByZXR1cm4gTWF0aC5oeXBvdChveCwgb3kpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOepuueZveWkhOeahOOAjOa1rueqlyDCtyDmnb7miYvjgI3okL3ngrnog7blm4rvvJrlj6rlnKjnvKnnlaXlvaLmgIHmi5blh7rop6blj5HnianlkI7lh7rnjrAgKi9cclxuICBwcml2YXRlIHNob3dCbGFua0hpbnQoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmJsYW5rSGludEVsPy5pc0Nvbm5lY3RlZCkge1xyXG4gICAgICB0aGlzLnBvc2l0aW9uSGludEVsKHRoaXMuYmxhbmtIaW50RWwsIHgsIHkpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBoaW50LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtaGludCBiei1ob21lLWJsYW5rLWhpbnQnO1xyXG4gICAgaGludC5hcHBlbmRDaGlsZCh0aGlzLmRyb3BQaWxsKCdmbG9hdCcsIGZhbHNlLCBmYWxzZSkpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcclxuICAgIHRoaXMuYmxhbmtIaW50RWwgPSBoaW50O1xyXG4gICAgdGhpcy5wb3NpdGlvbkhpbnRFbChoaW50LCB4LCB5KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xlYXJCbGFua0hpbnQoKTogdm9pZCB7XHJcbiAgICB0aGlzLmJsYW5rSGludEVsPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuYmxhbmtIaW50RWwgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBwb3NpdGlvbkhpbnRFbChlbDogSFRNTEVsZW1lbnQsIHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XHJcbiAgICBlbC5zdHlsZS5sZWZ0ID0gYCR7eH1weGA7XHJcbiAgICBlbC5zdHlsZS50b3AgPSBgJHt5IC0gMzR9cHhgO1xyXG4gICAgZWwuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAtMTAwJSknO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi1t+aJi+mHj+S4gOasoeWQhOiQveeCueefqeW9ouS4juinhuWPo+WwuuWvuO+8m3Jlc2l6ZSDml7bnvJPlrZjlpLHmlYjvvIxtb3ZlIOW4p+S4jeWGjemAkOasoSBnZXRCb3VuZGluZ0NsaWVudFJlY3QgKi9cclxuICBwcml2YXRlIGVuc3VyZURyYWdSZWN0cygpOiBOb25OdWxsYWJsZTxIb3N0TWFuYWdlclsnZHJhZ1JlY3RzJ10+IHtcclxuICAgIGlmICh0aGlzLmRyYWdSZWN0cykgcmV0dXJuIHRoaXMuZHJhZ1JlY3RzO1xyXG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgY29uc3QgcmVjdE9mID0gKGVsOiBIVE1MRWxlbWVudCB8IG51bGwpOiBET01SZWN0IHwgbnVsbCA9PiB7XHJcbiAgICAgIGlmICghZWwgfHwgIWVsLmlzQ29ubmVjdGVkKSByZXR1cm4gbnVsbDtcclxuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG4gICAgICBpZiAoci53aWR0aCA8IDIgfHwgci5oZWlnaHQgPCAyKSByZXR1cm4gbnVsbDtcclxuICAgICAgcmV0dXJuIHI7XHJcbiAgICB9O1xyXG4gICAgdGhpcy5kcmFnUmVjdHMgPSB7XHJcbiAgICAgIHZ3OiB3aW5kb3cuaW5uZXJXaWR0aCxcclxuICAgICAgdmg6IHdpbmRvdy5pbm5lckhlaWdodCxcclxuICAgICAgc3RhdHVzOiByZWN0T2YocSgnLnN0YXR1cy1iYXInKSksXHJcbiAgICAgIGxlZnQ6IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0JykpLFxyXG4gICAgICByaWdodDogcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJpZ2h0LXNwbGl0JykpLFxyXG4gICAgICBsZWZ0UGFuZTogcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLWxlZnQtc3BsaXQgLndvcmtzcGFjZS10YWItY29udGFpbmVyJykpLFxyXG4gICAgICByaWdodFBhbmU6IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCAud29ya3NwYWNlLXRhYi1jb250YWluZXInKSksXHJcbiAgICAgIHJpYmJvbjogcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpLFxyXG4gICAgICB0YWJiYXI6IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcclxuICAgICAgICA/PyByZWN0T2YocSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpKSxcclxuICAgIH07XHJcbiAgICByZXR1cm4gdGhpcy5kcmFnUmVjdHM7XHJcbiAgfVxyXG5cclxuICAvKiog5ouW5Yqo6JC954K55Yik5a6a77yI5oyJ57yT5a2Y5Y+v6KeB5Yy65Z+f77yM5LiN6Z2gIGVsZW1lbnRGcm9tUG9pbnTvvJrmta7nqpfoh6rouqvkvJrmjKHkvY/mjIfpkojvvIkgKi9cclxuICBwcml2YXRlIGhpdFRlc3QoeDogbnVtYmVyLCB5OiBudW1iZXIpOiBEcm9wWm9uZSB8IG51bGwge1xyXG4gICAgY29uc3QgYyA9IHRoaXMuZW5zdXJlRHJhZ1JlY3RzKCk7XHJcbiAgICBjb25zdCB3aXRoaW4gPSAocjogRE9NUmVjdCB8IG51bGwpOiBib29sZWFuID0+ICEhciAmJiB4ID49IHIubGVmdCAmJiB4IDw9IHIucmlnaHQgJiYgeSA+PSByLnRvcCAmJiB5IDw9IHIuYm90dG9tO1xyXG5cclxuICAgIGlmICh3aXRoaW4oYy5zdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzYmFyJywgcmVjdDogYy5zdGF0dXMhIH07XHJcblxyXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXHJcbiAgICBpZiAoeSA8PSA0KSByZXR1cm4geyBraW5kOiAnaXNsYW5kJyB9O1xyXG5cclxuICAgIGNvbnN0IGxlZnRPcGVuID0gISFjLmxlZnQgJiYgYy5sZWZ0LndpZHRoID4gNDA7XHJcbiAgICBjb25zdCByaWdodE9wZW4gPSAhIWMucmlnaHQgJiYgYy5yaWdodC53aWR0aCA+IDQwO1xyXG5cclxuICAgIC8vIOS+p+agj+WFs+edgOaXtu+8jOeql+WPo+acgOW3pi/mnIDlj7MgNnB4IOaYr+WQuOmZhOWMuu+8m+WGjeW+gOmHjOaJjeaYr+Wbvuagh+WMulxyXG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XHJcbiAgICBpZiAoeCA+PSBjLnZ3IC0gNiAmJiAhcmlnaHRPcGVuKSByZXR1cm4geyBraW5kOiAnZWRnZS1yaWdodCcgfTtcclxuXHJcbiAgICBpZiAod2l0aGluKGMucmliYm9uKSAmJiBjLnJpYmJvbiEud2lkdGggPiA4KSByZXR1cm4geyBraW5kOiAncmliYm9uJywgcmVjdDogYy5yaWJib24hIH07XHJcblxyXG4gICAgLy8g6JC954K55a+56b2Q5L6n5qCP5Y+v5pS+6Z2i5p2/55qE6YKj5Z2X77yI5qCH562+5p2h5Lul5LiL44CB54q25oCB5qCP5Lul5LiK77yJ77yM5ZKM5Y6f5Z6LIGR6IOeahCAzNi44IC8gMjYuOCDlkIzlj6PlvoRcclxuICAgIGlmICh3aXRoaW4oYy5sZWZ0UGFuZSkgJiYgbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdsZWZ0JywgcmVjdDogYy5sZWZ0UGFuZSEgfTtcclxuICAgIGlmICh3aXRoaW4oYy5yaWdodFBhbmUpICYmIHJpZ2h0T3BlbikgcmV0dXJuIHsga2luZDogJ3JpZ2h0JywgcmVjdDogYy5yaWdodFBhbmUhIH07XHJcblxyXG4gICAgaWYgKHdpdGhpbihjLnRhYmJhcikpIHtcclxuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XHJcbiAgICAgIGlmIChjLnRhYmJhciAmJiB4ID49IGMudGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogYy50YWJiYXIgfTtcclxuICAgICAgcmV0dXJuIHsga2luZDogJ3RhYicsIHJlY3Q6IGMudGFiYmFyID8/IHVuZGVmaW5lZCB9O1xyXG4gICAgfVxyXG5cclxuICAgIGlmICh5ID49IGMudmggLSA3MikgcmV0dXJuIHsga2luZDogJ2JvdHRvbScgfTtcclxuXHJcbiAgICByZXR1cm4geyBraW5kOiAnZmxvYXQnIH07XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNldFpvbmUoem9uZTogRHJvcFpvbmUgfCBudWxsLCB4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xyXG4gICAgdGhpcy5jbGVhclpvbmUoKTtcclxuICAgIC8vIOaMh+mSiOS4jeWcqOS7u+S9leiQveeCueaXtiBoaXRUZXN0IOe7mSBmbG9hdO+8mumCo+aYr+OAjOS4jeWKqOOAje+8jOS4jeaYr+S4gOenjeiQveeCuVxyXG4gICAgdGhpcy56b25lID0gem9uZSAmJiB6b25lLmtpbmQgIT09ICdmbG9hdCcgPyB6b25lIDogbnVsbDtcclxuICAgIGlmICghdGhpcy56b25lKSByZXR1cm47XHJcbiAgICB0aGlzLmNsZWFyQmxhbmtIaW50KCk7XHJcbiAgICB6b25lID0gdGhpcy56b25lO1xyXG4gICAgLy8g5pW056qX5Y6L5LiA5bGC5reh5aKo77yM6JC954K55omN5YOP5LuO5bel5L2c5Yy66YeM5rWu5Ye65p2l77yI5Y6f5Z6LIC5kbC13YXNo77yJXHJcbiAgICBjb25zdCB3YXNoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICB3YXNoLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3Atd2FzaCc7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKHdhc2gpO1xyXG4gICAgdGhpcy5kcm9wV2FzaEVsID0gd2FzaDtcclxuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB3YXNoLmNsYXNzTGlzdC5hZGQoJ29uJykpO1xyXG4gICAgaWYgKHpvbmUucmVjdCkge1xyXG4gICAgICBjb25zdCByID0gem9uZS5yZWN0O1xyXG4gICAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgICBsYXllci5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLXpvbmUnO1xyXG4gICAgICBsYXllci5zdHlsZS5sZWZ0ID0gYCR7ci5sZWZ0fXB4YDtcclxuICAgICAgbGF5ZXIuc3R5bGUudG9wID0gYCR7ci50b3B9cHhgO1xyXG4gICAgICBsYXllci5zdHlsZS53aWR0aCA9IGAke3Iud2lkdGh9cHhgO1xyXG4gICAgICBsYXllci5zdHlsZS5oZWlnaHQgPSBgJHtyLmhlaWdodH1weGA7XHJcbiAgICAgIC8vIOS+p+agj+iQveeCuei0tOedgOeql+WPo+i+ue+8jOaWueinku+8m+WFtuS9meiQveeCuei3n+mdouadv+WchuinklxyXG4gICAgICBpZiAoem9uZS5raW5kID09PSAnbGVmdCcgfHwgem9uZS5raW5kID09PSAncmlnaHQnKSBsYXllci5zdHlsZS5ib3JkZXJSYWRpdXMgPSAnMCc7XHJcbiAgICAgIGNvbnN0IGZpbGwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgICAgZmlsbC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLWZpbGwnO1xyXG4gICAgICBjb25zdCBzdmcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJywgJ3N2ZycpO1xyXG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCdjbGFzcycsICdiei1ob21lLWRyb3Atc3ZnJyk7XHJcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ3ZpZXdCb3gnLCBgMCAwICR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLndpZHRoKSl9ICR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLmhlaWdodCkpfWApO1xyXG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCdwcmVzZXJ2ZUFzcGVjdFJhdGlvJywgJ25vbmUnKTtcclxuICAgICAgc3ZnLnNldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nLCAndHJ1ZScpO1xyXG4gICAgICBjb25zdCBwYXRoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKCdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZycsICdwYXRoJyk7XHJcbiAgICAgIHBhdGguc2V0QXR0cmlidXRlKCdkJywgYE0xIDEgSCR7TWF0aC5tYXgoMiwgTWF0aC5yb3VuZChyLndpZHRoKSAtIDEpfSBWJHtNYXRoLm1heCgyLCBNYXRoLnJvdW5kKHIuaGVpZ2h0KSAtIDEpfSBIMSBaYCk7XHJcbiAgICAgIHN2Zy5hcHBlbmRDaGlsZChwYXRoKTtcclxuICAgICAgbGF5ZXIuYXBwZW5kKGZpbGwsIHN2Zyk7XHJcbiAgICAgIC8vIOmrmOagj+S9je+8iOS+p+agj++8ieaKiuiDtuWbiuaUvuWcqOato+S4re+8m+agh+etvuadoei/meexu+iWhOadoeS4jeWhnu+8jOiDtuWbiui3n+edgOaMh+mSiOi1sFxyXG4gICAgICBjb25zdCBuYXJyb3cgPSByLndpZHRoIDwgMTIwIHx8IHIuaGVpZ2h0IDwgNjQ7XHJcbiAgICAgIGlmIChyLmhlaWdodCA+PSAyMDApIGxheWVyLmFwcGVuZENoaWxkKHRoaXMuZHJvcFBpbGwoem9uZS5raW5kLCB0cnVlLCBuYXJyb3cpKTtcclxuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XHJcbiAgICAgIHRoaXMuZHJvcEVsID0gbGF5ZXI7XHJcbiAgICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiBsYXllci5jbGFzc0xpc3QuYWRkKCdvbicpKTtcclxuICAgIH1cclxuICAgIGlmICghem9uZS5yZWN0IHx8IHpvbmUucmVjdC5oZWlnaHQgPCAyMDApIHtcclxuICAgICAgY29uc3QgaGludCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgICBoaW50LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtaGludCc7XHJcbiAgICAgIGNvbnN0IG5hcnJvdyA9ICEhem9uZS5yZWN0ICYmICh6b25lLnJlY3Qud2lkdGggPCAxMjAgfHwgem9uZS5yZWN0LmhlaWdodCA8IDY0KTtcclxuICAgICAgaGludC5hcHBlbmRDaGlsZCh0aGlzLmRyb3BQaWxsKHpvbmUua2luZCwgZmFsc2UsIG5hcnJvdykpO1xyXG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGhpbnQpO1xyXG4gICAgICB0aGlzLmRyb3BIaW50RWwgPSBoaW50O1xyXG4gICAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgZHJvcFBpbGwoa2luZDogSG9zdEtpbmQsIGNlbnRlcmVkOiBib29sZWFuLCBkb3QgPSBmYWxzZSk6IEhUTUxFbGVtZW50IHtcclxuICAgIGNvbnN0IHBpbGwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIHBpbGwuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZHJvcC1waWxsJHtjZW50ZXJlZCA/ICcgYnotaG9tZS1kcm9wLXBpbGwtLWNlbnRlcicgOiAnJ30ke2RvdCA/ICcgYnotaG9tZS1kcm9wLXBpbGwtLWRvdCcgOiAnJ31gO1xyXG4gICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLWljJztcclxuICAgIGljLmlubmVySFRNTCA9IGZvcm1JY29uSHRtbChraW5kLCBkb3QgPyAxNSA6IDE0KTtcclxuICAgIHBpbGwuYXBwZW5kQ2hpbGQoaWMpO1xyXG4gICAgaWYgKGRvdCkgcmV0dXJuIHBpbGw7XHJcbiAgICBjb25zdCB0eHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICB0eHQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC10eHQnO1xyXG4gICAgY29uc3QgbmFtZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgIG5hbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1uYW1lJztcclxuICAgIG5hbWUudGV4dENvbnRlbnQgPSBLSU5EX05BTUVba2luZF07XHJcbiAgICBjb25zdCBzdWIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1zdWInO1xyXG4gICAgc3ViLnRleHRDb250ZW50ID0gJ+advuaJi+WBnOmdoCc7XHJcbiAgICB0eHQuYXBwZW5kKG5hbWUsIHN1Yik7XHJcbiAgICBwaWxsLmFwcGVuZENoaWxkKHR4dCk7XHJcbiAgICByZXR1cm4gcGlsbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcG9zaXRpb25IaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XHJcbiAgICBjb25zdCBoaW50ID0gdGhpcy5kcm9wSGludEVsO1xyXG4gICAgaWYgKCFoaW50KSByZXR1cm47XHJcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xyXG4gICAgaWYgKCF6b25lKSByZXR1cm47XHJcbiAgICBpZiAoem9uZS5raW5kID09PSAnYm90dG9tJykge1xyXG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcclxuICAgICAgaGludC5zdHlsZS50b3AgPSBgJHt3aW5kb3cuaW5uZXJIZWlnaHQgLSAxMTZ9cHhgO1xyXG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgLTEwMCUpJztcclxuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnaXNsYW5kJykge1xyXG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcclxuICAgICAgaGludC5zdHlsZS50b3AgPSAnMTZweCc7XHJcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAwKSc7XHJcbiAgICB9IGVsc2UgaWYgKHpvbmUua2luZCA9PT0gJ2VkZ2UtbGVmdCcpIHtcclxuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzE4cHgnO1xyXG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICc1MCUnO1xyXG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoMCwgLTUwJSknO1xyXG4gICAgfSBlbHNlIGlmICh6b25lLmtpbmQgPT09ICdlZGdlLXJpZ2h0Jykge1xyXG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt3aW5kb3cuaW5uZXJXaWR0aCAtIDE4fXB4YDtcclxuICAgICAgaGludC5zdHlsZS50b3AgPSAnNTAlJztcclxuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC0xMDAlLCAtNTAlKSc7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt4fXB4YDtcclxuICAgICAgaGludC5zdHlsZS50b3AgPSBgJHt5IC0gMzR9cHhgO1xyXG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTUwJSwgLTEwMCUpJztcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xlYXJab25lKCk6IHZvaWQge1xyXG4gICAgdGhpcy56b25lID0gbnVsbDtcclxuICAgIHRoaXMuZHJvcEVsPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuZHJvcEVsID0gbnVsbDtcclxuICAgIHRoaXMuZHJvcFdhc2hFbD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmRyb3BXYXNoRWwgPSBudWxsO1xyXG4gICAgdGhpcy5kcm9wSGludEVsPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuZHJvcEhpbnRFbCA9IG51bGw7XHJcbiAgICBmb3IgKGNvbnN0IGVsIG9mIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5iei1ob21lLWRyb3AtdGFyZ2V0JykpIHtcclxuICAgICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1kcm9wLXRhcmdldCcpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOaLluWKqOe6uOeJhy9naG9zdCDkuIrnmoTmlofmoYjvvJrnlKjlvZPliY3lia/mnKzlkI3vvIznvLrnnIHlm57pgIDjgIzpnaLmnb8gwrcg5ouW5Yiw6JC954K55YGc6Z2g44CNICovXHJcbiAgcHJpdmF0ZSBnaG9zdExhYmVsKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBuYW1lID0gdGhpcy5wbHVnaW4uY29weU5hbWUodGhpcy5jb3B5SWQpO1xyXG4gICAgcmV0dXJuIG5hbWUgJiYgbmFtZS50cmltKCkgJiYgbmFtZSAhPT0gJ+S4u+mdouadvycgPyBuYW1lIDogJ+mdouadvyc7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNob3dHaG9zdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmdob3N0KSB7XHJcbiAgICAgIGNvbnN0IGcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgICAgZy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0JztcclxuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICAgIGljLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QtaWMnO1xyXG4gICAgICBzZXRJY29uKGljLCAnbGF5b3V0LWdyaWQnKTtcclxuICAgICAgY29uc3QgdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgICAgdC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LXRpdGxlJztcclxuICAgICAgdC50ZXh0Q29udGVudCA9IHRoaXMuZ2hvc3RMYWJlbCgpO1xyXG4gICAgICBjb25zdCBzdWIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICAgIHN1Yi5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LXN1Yic7XHJcbiAgICAgIHN1Yi50ZXh0Q29udGVudCA9ICfmi5bliLDokL3ngrnlgZzpnaAnO1xyXG4gICAgICBnLmFwcGVuZChpYywgdCwgc3ViKTtcclxuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChnKTtcclxuICAgICAgdGhpcy5naG9zdCA9IGc7XHJcbiAgICB9XHJcbiAgICB0aGlzLmdob3N0LnN0eWxlLmxlZnQgPSBgJHt4ICsgMTR9cHhgO1xyXG4gICAgdGhpcy5naG9zdC5zdHlsZS50b3AgPSBgJHt5ICsgMTR9cHhgO1xyXG4gICAgdGhpcy5naG9zdC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjbGVhckdob3N0KCk6IHZvaWQge1xyXG4gICAgdGhpcy5naG9zdD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmdob3N0ID0gbnVsbDtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi/geenuyA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICAvKiog5Y+z5qCP5LiL5ouJIC8g5Y+z6ZSu6I+c5Y2V55So77ya5YWs5byA55qE5b2i5oCB6L+B56e75YWl5Y+jICovXHJcbiAgcGxhY2Uoa2luZDogSG9zdEtpbmQpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIC8vIOenu+WKqOerr+ayoeaciSByaWJib24v54q25oCB5qCP562J5Y6f55Sf5a6/5Li777yM5ZG95Luk6KGM5YiH6L+H5Y675Lya5YOP6Z2i5p2/5raI5aSx77yb6JC95Yiw5rWu56qXXHJcbiAgICBpZiAoUGxhdGZvcm0uaXNNb2JpbGUgJiYgIVsnZmxvYXQnLCAnbGVmdCcsICdyaWdodCcsICd0YWInXS5pbmNsdWRlcyhraW5kKSkga2luZCA9ICdmbG9hdCc7XHJcbiAgICByZXR1cm4gdGhpcy5taWdyYXRlKGtpbmQpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhc3luYyBtaWdyYXRlKGtpbmQ6IEhvc3RLaW5kLCBmcm9tRHJvcCA9IGZhbHNlKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICAvLyDljp/lnosgc2V0Rm9ybSDlr7nlkIzkuIDlvaLmgIHnm7TmjqXov5Tlm57vvJrkuI3ph43lu7rjgIHkuI3ph43mkq3lhaXlnLpcclxuICAgIGlmIChraW5kID09PSB0aGlzLmtpbmQgJiYgdGhpcy5pc1Zpc2libGUoKSkgcmV0dXJuO1xyXG4gICAgLy8g57yp55Wl5b2i5oCB77yI6LS06L65L+W6leagjy/lspvvvInmsqHmnInlj6/op4HpnaLmnb/vvIxyb290IOWPr+iDvei/mOS4jeWtmOWcqO+8m+WFiOmAoOWHuuadpeWGjeaQrFxyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xyXG4gICAgY29uc3Qgb2xkUGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xyXG4gICAgY29uc3Qgb2xkUmVjdCA9IG93bmVyICYmIG9sZFBhbmVsID8gb2xkUGFuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkgOiBudWxsO1xyXG4gICAgY29uc3Qgb2xkUmFkaXVzID0gb2xkUGFuZWwgPyBnZXRDb21wdXRlZFN0eWxlKG9sZFBhbmVsKS5ib3JkZXJSYWRpdXMgOiAnMThweCc7XHJcbiAgICBjb25zdCBvbGRMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcclxuICAgIHN3aXRjaCAoa2luZCkge1xyXG4gICAgICBjYXNlICdsZWZ0JzpcclxuICAgICAgY2FzZSAncmlnaHQnOlxyXG4gICAgICAgIGF3YWl0IHRoaXMub3BlblNpZGUoa2luZCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ3RhYic6XHJcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuVGFiKCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ2JvdHRvbSc6XHJcbiAgICAgICAgdGhpcy5tb3VudEJvdHRvbSgpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdpc2xhbmQnOlxyXG4gICAgICAgIHRoaXMubW91bnRJc2xhbmQoKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAnZWRnZS1sZWZ0JzpcclxuICAgICAgICB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcclxuICAgICAgICB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAncmliYm9uJzpcclxuICAgICAgICB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAnc3RhdHVzYmFyJzpcclxuICAgICAgICB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAnaGVhZGVyJzpcclxuICAgICAgICB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgZGVmYXVsdDpcclxuICAgICAgICB0aGlzLnNob3dGbG9hdCgpO1xyXG4gICAgfVxyXG4gICAgLy8g57yp55Wl5b2i5oCB55qE5YWl5Zy65Yqo5Zyo6Kem5Y+R54mp5pys6Lqr77yIZG9ja1Jpc2UgLyBpc2xhbmREcm9wIC8gcmFpbEluIC8gc3BvdFB1bHNl77yJ77yMXHJcbiAgICAvLyDpnaLmnb/kuI7lvLnlsYLoh6rlt7HkuI3lgZrkvY3np7vigJTigJTkuI7ljp/lnovkuIDoh7TjgIJcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJyB8fCBraW5kID09PSAnaXNsYW5kJyB8fCBraW5kID09PSAnZWRnZS1sZWZ0JyB8fCBraW5kID09PSAnZWRnZS1yaWdodCdcclxuICAgICAgfHwga2luZCA9PT0gJ3JpYmJvbicgfHwga2luZCA9PT0gJ3N0YXR1c2JhcicgfHwga2luZCA9PT0gJ2hlYWRlcicpIHtcclxuICAgICAgdGhpcy5lbnRlcihraW5kKTtcclxuICAgIH1cclxuICAgIC8vIOWGheWuueW3sue7j+aMguWIsOaWsOWuv+S4u+WQjuWGjeWFs+aXp+eahOWOn+eUn+mhte+8mm9uQ2xvc2Ug6YeMIGNvbnRhaW5zKHJvb3QpIOS4uuWBh++8jFxyXG4gICAgLy8g5LiN5Lya5oqK5Yia5pCs6LWw55qE6Z2i5p2/5Y+I5pS25Zue5a+E5a2Y5oq95bGJ44CCXHJcbiAgICBjb25zdCBub3dMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcclxuICAgIGlmIChvbGRMZWFmICYmIG9sZExlYWYgIT09IG5vd0xlYWYpIG9sZExlYWYuZGV0YWNoKCk7XHJcbiAgICBjb25zdCBuZXdQYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XHJcbiAgICBpZiAoIWZyb21Ecm9wICYmIG9sZFJlY3QgJiYgb2xkUmVjdC53aWR0aCA+IDAgJiYgbmV3UGFuZWwpIHRoaXMucGxheU1vcnBoKG9sZFJlY3QsIG9sZFJhZGl1cywgbmV3UGFuZWwsIGtpbmQpO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5o2i5b2i5oCB5Yqo5pWI77ya57q454mHICsg5b6u56e75YWl5Zy6ID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIHByaXZhdGUgcGxheU1vcnBoKGZyb206IERPTVJlY3QsIHJhZGl1czogc3RyaW5nLCBwYW5lbDogSFRNTEVsZW1lbnQsIGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICBjb25zdCB0b2tlbiA9ICsrdGhpcy5tb3JwaFRva2VuO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICAvLyDnm7TmjqXmiZPlvIDml7bmjILkuIrnmoTlhaXlnLrliqjnlLvmr5QgLS1yZXZlYWwg5pu05YW35L2T77yM5YWI5pGY5o6J77yM5ZCm5YiZ5b6u56e75LiN5Lya5pKt5pS+XHJcbiAgICBpZiAocm9vdCkge1xyXG4gICAgICBmb3IgKGNvbnN0IGNscyBvZiBBcnJheS5mcm9tKHJvb3QuY2xhc3NMaXN0KSkge1xyXG4gICAgICAgIGlmIChjbHMuc3RhcnRzV2l0aCgnYnotaG9tZS1ob3N0LS1lbnRlci0nKSkgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKGNscyk7XHJcbiAgICAgIH1cclxuICAgIH1cclxuICAgIHBhbmVsLmNsYXNzTGlzdC5hZGQoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcclxuICAgIC8vIOWHj+WwkeWKqOaViO+8muS4jee6uOeJh+OAgeS4jeS9jeenu++8jOebtOaOpeS6ruWHuuebruagh+mdouadv1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLmVmZmVjdGl2ZU1vdGlvbiA9PT0gJ29mZicpIHtcclxuICAgICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0td2FpdGluZycpO1xyXG4gICAgICB0aGlzLnJldmVhbFBhbmVsKHBhbmVsLCBraW5kKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgdG8gPSBwYW5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGlmICh0by53aWR0aCA8IDIgfHwgdG8uaGVpZ2h0IDwgMikge1xyXG4gICAgICBwYW5lbC5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XHJcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0aGlzLm1vcnBoRWw/LnJlbW92ZSgpO1xyXG4gICAgY29uc3QgZ2hvc3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGdob3N0LmNsYXNzTmFtZSA9ICdiei1ob21lLW1vdGlvbi1naG9zdCc7XHJcbiAgICAvLyDnurjniYflm7rlrpogMCww77yM5a696auY5Y+WIGZyb20g5bC65a+477yb5Y+q5Yqo55S7IHRyYW5zZm9ybTogdHJhbnNsYXRlICsgc2NhbGXvvIxvcmlnaW4g5bem5LiKXHJcbiAgICBnaG9zdC5zdHlsZS5sZWZ0ID0gJzBweCc7XHJcbiAgICBnaG9zdC5zdHlsZS50b3AgPSAnMHB4JztcclxuICAgIGdob3N0LnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZChmcm9tLndpZHRoKX1weGA7XHJcbiAgICBnaG9zdC5zdHlsZS5oZWlnaHQgPSBgJHtNYXRoLnJvdW5kKGZyb20uaGVpZ2h0KX1weGA7XHJcbiAgICBnaG9zdC5zdHlsZS50cmFuc2Zvcm1PcmlnaW4gPSAndG9wIGxlZnQnO1xyXG4gICAgZ2hvc3Quc3R5bGUuYm9yZGVyUmFkaXVzID0gcmFkaXVzO1xyXG4gICAgZ2hvc3QuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1ncmlwXCI+PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1icmFuZFwiPiR7YnJhbmRIdG1sKDE4KX08L3NwYW4+YFxyXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctbGFiZWxcIj4ke3RoaXMuZ2hvc3RMYWJlbCgpfTwvc3Bhbj5gO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChnaG9zdCk7XHJcbiAgICB0aGlzLm1vcnBoRWwgPSBnaG9zdDtcclxuXHJcbiAgICBjb25zdCB0b1JhZGl1cyA9IGdldENvbXB1dGVkU3R5bGUocGFuZWwpLmJvcmRlclJhZGl1cztcclxuICAgIGNvbnN0IHN4ID0gZnJvbS53aWR0aCA+IDAgPyB0by53aWR0aCAvIGZyb20ud2lkdGggOiAxO1xyXG4gICAgY29uc3Qgc3kgPSBmcm9tLmhlaWdodCA+IDAgPyB0by5oZWlnaHQgLyBmcm9tLmhlaWdodCA6IDE7XHJcbiAgICAvLyDlnIbop5LkuI3ov5sgdHJhbnNmb3JtL+W4g+WxgOWKqOeUu++8muS6pOe6uOeJh+iHqui6q+eahOWchuinkui/h+a4oe+8jOS4jue6uOeJh+WKqOeUu+W5tuihjFxyXG4gICAgZ2hvc3Quc3R5bGUudHJhbnNpdGlvbiA9ICdib3JkZXItcmFkaXVzIHZhcigtLWJ6aG0tZHVyLTMsIDMyMG1zKSB2YXIoLS1iemhtLWVhc2Utb3V0LCBjdWJpYy1iZXppZXIoLjIyLC44LC4yNCwxKSknO1xyXG4gICAgZ2hvc3Quc3R5bGUuYm9yZGVyUmFkaXVzID0gdG9SYWRpdXM7XHJcbiAgICBnaG9zdC5zdHlsZS53aWxsQ2hhbmdlID0gJ3RyYW5zZm9ybSc7XHJcbiAgICBjb25zdCBkdXJhdGlvbiA9IHRoaXMucGx1Z2luLmVmZmVjdGl2ZU1vdGlvbiA9PT0gJ2xpdGUnID8gMjAwIDogMzIwO1xyXG4gICAgY29uc3QgYSA9IGdob3N0LmFuaW1hdGUoW1xyXG4gICAgICB7IHRyYW5zZm9ybTogYHRyYW5zbGF0ZSgke2Zyb20ubGVmdH1weCwgJHtmcm9tLnRvcH1weCkgc2NhbGUoMSwgMSlgIH0sXHJcbiAgICAgIHsgdHJhbnNmb3JtOiBgdHJhbnNsYXRlKCR7dG8ubGVmdH1weCwgJHt0by50b3B9cHgpIHNjYWxlKCR7c3h9LCAke3N5fSlgIH0sXHJcbiAgICBdLCB7IGR1cmF0aW9uLCBlYXNpbmc6ICdjdWJpYy1iZXppZXIoLjIyLC44LC4yNCwxKScsIGZpbGw6ICdmb3J3YXJkcycgfSk7XHJcbiAgICBsZXQgbGFuZGVkID0gZmFsc2U7XHJcbiAgICBjb25zdCBsYW5kID0gKCk6IHZvaWQgPT4ge1xyXG4gICAgICBpZiAobGFuZGVkIHx8IHRva2VuICE9PSB0aGlzLm1vcnBoVG9rZW4pIHJldHVybjtcclxuICAgICAgbGFuZGVkID0gdHJ1ZTtcclxuICAgICAgZ2hvc3Quc3R5bGUud2lsbENoYW5nZSA9ICcnO1xyXG4gICAgICBnaG9zdC5yZW1vdmUoKTtcclxuICAgICAgaWYgKHRoaXMubW9ycGhFbCA9PT0gZ2hvc3QpIHRoaXMubW9ycGhFbCA9IG51bGw7XHJcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcclxuICAgICAgdGhpcy5yZXZlYWxQYW5lbChwYW5lbCwga2luZCk7XHJcbiAgICB9O1xyXG4gICAgYS5vbmZpbmlzaCA9IGxhbmQ7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dChsYW5kLCBkdXJhdGlvbiArIDM4MCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJldmVhbFBhbmVsKHBhbmVsOiBIVE1MRWxlbWVudCwga2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcclxuICAgIC8vIOWHj+WwkeWKqOaViO+8muWPquS6ruWHuuadpe+8jOS4jeWBmuaWueWQkeW+ruenu1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLmVmZmVjdGl2ZU1vdGlvbiA9PT0gJ29mZicpIHJldHVybjtcclxuICAgIGNvbnN0IGRpcjogUmVjb3JkPHN0cmluZywgW251bWJlciwgbnVtYmVyXT4gPSB7XHJcbiAgICAgIGxlZnQ6IFstNiwgMF0sIHJpZ2h0OiBbNiwgMF0sIHRhYjogWzAsIDhdLCBib3R0b206IFswLCA4XSwgaXNsYW5kOiBbMCwgLThdLFxyXG4gICAgICAnZWRnZS1sZWZ0JzogWy02LCAwXSwgJ2VkZ2UtcmlnaHQnOiBbNiwgMF0sIHJpYmJvbjogWy02LCAwXSwgc3RhdHVzYmFyOiBbMCwgOF0sIGhlYWRlcjogWzAsIC04XSwgZmxvYXQ6IFswLCA4XSxcclxuICAgIH07XHJcbiAgICBjb25zdCBkID0gZGlyW2tpbmRdIHx8IFswLCA4XTtcclxuICAgIHBhbmVsLnN0eWxlLnNldFByb3BlcnR5KCctLXJ4JywgYCR7ZFswXX1weGApO1xyXG4gICAgcGFuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0tcnknLCBgJHtkWzFdfXB4YCk7XHJcbiAgICBwYW5lbC5jbGFzc0xpc3QuYWRkKCdiemhtLXBhbmVsLS1yZXZlYWwnKTtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0tcmV2ZWFsJyk7XHJcbiAgICAgIHBhbmVsLnN0eWxlLnJlbW92ZVByb3BlcnR5KCctLXJ4Jyk7XHJcbiAgICAgIHBhbmVsLnN0eWxlLnJlbW92ZVByb3BlcnR5KCctLXJ5Jyk7XHJcbiAgICB9LCAzNDApO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIHByaXZhdGUgcGVyc2lzdCgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XHJcbiAgICB0aGlzLnNhdmVUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xyXG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcywgZmxvYXRTaXplOiB0aGlzLmZsb2F0U2l6ZSB9O1xyXG4gICAgICB0aGlzLnBsdWdpbi5wYXRjaENvcHkodGhpcy5jb3B5SWQsIGRhdGEpO1xyXG4gICAgfSwgMjUwKTtcclxuICB9XHJcblxyXG4gIC8qKiDliIcgdGFiIOaXtuaKiuOAjOWPs+S4iuinkuWbvuagh+OAjeihpeWIsOaWsOeahOa/gOa0u+inhuWbviAqL1xyXG4gIG9uQWN0aXZlTGVhZkNoYW5nZSgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmtpbmQgPT09ICdoZWFkZXInKSB0aGlzLmluc3RhbGxIZWFkZXJBY3Rpb24oKTtcclxuICB9XHJcblxyXG4gIC8qKiDliKDpmaTmlbTku73lia/mnKzvvJrlhYjlhbPmjonlroPoh6rlt7HnmoTljp/nlJ/pobXvvIzlho3mkZjlrr/kuLsgKi9cclxuICBkZXN0cm95KCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XHJcbiAgICAgIGxlYWYuZGV0YWNoKCk7XHJcbiAgICB9XHJcbiAgICB0aGlzLmRpc3Bvc2UoKTtcclxuICB9XHJcblxyXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cclxuICBkaXNwb3NlKCk6IHZvaWQge1xyXG4gICAgdGhpcy5kaXNwb3NlZCA9IHRydWU7XHJcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XHJcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcclxuICAgIH1cclxuICAgIGlmICh0aGlzLmdyaXBIaW50VGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5ncmlwSGludFRpbWVyKTtcclxuICAgIGlmICh0aGlzLnBvcExlYXZlVGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5wb3BMZWF2ZVRpbWVyKTtcclxuICAgIGlmICh0aGlzLmRyYWdSYWYpIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMuZHJhZ1JhZik7XHJcbiAgICB0aGlzLnJlbW92ZUVzYygpO1xyXG4gICAgaWYgKHRoaXMucmVzaXplSGFuZGxlcikge1xyXG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcclxuICAgICAgdGhpcy5yZXNpemVIYW5kbGVyID0gbnVsbDtcclxuICAgIH1cclxuICAgIGZvciAoY29uc3QgZWwgb2YgdGhpcy50YWJIZWFkZXJzKSB0YWJHdWFyZE93bmVycy5kZWxldGUoZWwpO1xyXG4gICAgdGhpcy50YWJIZWFkZXJzLmNsZWFyKCk7XHJcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XHJcbiAgICB0aGlzLm1vcnBoVG9rZW4gKz0gMTtcclxuICAgIHRoaXMubW9ycGhFbD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLm1vcnBoRWwgPSBudWxsO1xyXG4gICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICB0aGlzLmNsZWFyR2hvc3QoKTtcclxuICAgIHRoaXMuY2xlYXJEcmFnUGFwZXIoKTtcclxuICAgIHRoaXMuY2xlYXJab25lKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmZsb2F0TGF5ZXI/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5mbG9hdExheWVyID0gbnVsbDtcclxuICAgIHRoaXMuc2hlbGY/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5zaGVsZiA9IG51bGw7XHJcbiAgICB0aGlzLnBhbmVsLmRlc3Ryb3koKTtcclxuICB9XHJcbn1cclxuIiwgIi8qKlxuICog6aaW6aG155qE5Y6f55Sf6KeG5Zu+77yI5L6n5qCP6aG1IC8g5qCH562+6aG15a6/5Li755qE6L295L2T77yJ44CCXG4gKiDop4blm77mnKzouqvkuI3muLLmn5PlhoXlrrnvvJrlhoXlrrnmoLnvvIguYnotaG9tZS1ob3N077yJ55Sx5a6/5Li7566h55CG5Zmo5pCs6L+b5p2l77yM6KeG5Zu+5Y+q5o+Q5L6b5a655Zmo44CCXG4gKlxuICog5q+P5Liq6Z2i5p2/5Ymv5pys5LiA5Liq54us56uL55qEIHZpZXcgdHlwZe+8jOi/meagt+WkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOS+p+agjy/moIfnrb7pobXph4zvvIxcbiAqIGRldGFjaCDml7bkuZ/lj6rliqjoh6rlt7HpgqPkuIDku73jgIJcbiAqL1xuaW1wb3J0IHsgSXRlbVZpZXcsIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEhvc3RNYW5hZ2VyIH0gZnJvbSAnLi9ob3N0JztcblxuZXhwb3J0IGNvbnN0IEhPTUVfVklFV19QUkVGSVggPSAnYnotaG9tZS12aWV3Jztcbi8qKiDkuLvlia/mnKzmsr/nlKjml6cgdmlldyB0eXBl77yM5Y2H57qn5ZCO5L6n5qCP6YeM5Y6f5pyJ55qE5YWl5Y+j6aG15LiN5Lya5Y+Y5oiQ56m66KeG5Zu+ICovXG5leHBvcnQgY29uc3QgSE9NRV9WSUVXX1RZUEUgPSBIT01FX1ZJRVdfUFJFRklYO1xuXG5leHBvcnQgZnVuY3Rpb24gaG9tZVZpZXdUeXBlKGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGNvcHlJZCA9PT0gJ21haW4nID8gSE9NRV9WSUVXX1RZUEUgOiBgJHtIT01FX1ZJRVdfUFJFRklYfS0ke2NvcHlJZH1gO1xufVxuXG5leHBvcnQgY2xhc3MgSG9tZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgbWFuYWdlcjogSG9zdE1hbmFnZXI7XG4gIHByaXZhdGUgdmlld1R5cGU6IHN0cmluZztcbiAgcHJpdmF0ZSB0aXRsZU9mOiAoKSA9PiBzdHJpbmc7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgbWFuYWdlcjogSG9zdE1hbmFnZXIsIHZpZXdUeXBlOiBzdHJpbmcsIHRpdGxlT2Y6ICgpID0+IHN0cmluZykge1xuICAgIHN1cGVyKGxlYWYpO1xuICAgIHRoaXMubWFuYWdlciA9IG1hbmFnZXI7XG4gICAgdGhpcy52aWV3VHlwZSA9IHZpZXdUeXBlO1xuICAgIHRoaXMudGl0bGVPZiA9IHRpdGxlT2Y7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnZpZXdUeXBlO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy50aXRsZU9mKCk7XG4gIH1cblxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdsYXlvdXQtZ3JpZCc7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtdmlldy1jb250ZW50Jyk7XG4gICAgLy8gT2JzaWRpYW4g5Y+q57uZ5YaF572u6KeG5Zu+5oyCIGRhdGEtdHlwZe+8m+iHquW3seihpeS4iu+8jOagt+W8j+S4juWklumDqOiEmuacrOaJjeiupOW+l+WHuui/meaYr+mmlumhtVxuICAgIHRoaXMuY29udGVudEVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtbGVhZi1jb250ZW50Jyk/LnNldEF0dHJpYnV0ZSgnZGF0YS10eXBlJywgdGhpcy52aWV3VHlwZSk7XG4gICAgdGhpcy5tYW5hZ2VyLmF0dGFjaFRvVmlldyh0aGlzKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5tYW5hZ2VyLmRldGFjaEZyb21WaWV3KHRoaXMpO1xuICB9XG59XG4iLCAiLyoqXHJcbiAqIOe6uOaEn+W8ueWxgu+8mua3u+WKoOWFpeWPoyAvIOiuvue9ruOAglxyXG4gKlxyXG4gKiDkuI3nu6fmib8gT2JzaWRpYW4g5Y6f55SfIE1vZGFsIOeahOWkluWjs++8muWxguaMguWcqCBib2R577yM5qC35byP5YWo6YOo6LWwIGJ6aG0tbWRsLSrvvIxcclxuICog6L+Z5qC36L655qGG44CB6Zi05b2x44CB6Ze06Led5omN6IO95ZKMIGRlc2lnbi9mb3Jtcy1wcm90b3R5cGUuaHRtbCDlr7npvZDjgIJcclxuICovXHJcbmltcG9ydCB7IEFwcCwgTm90aWNlLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xyXG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi9tYWluJztcclxuaW1wb3J0IHsgZW50cnlHbHlwaEh0bWwsIGljb25IdG1sIH0gZnJvbSAnLi9wYW5lbCc7XHJcbmltcG9ydCB7IENvbmZpcm1Nb2RhbCB9IGZyb20gJy4vY29uZmlybS1tb2RhbCc7XHJcbmltcG9ydCB0eXBlIHsgRW50cnlUYXJnZXRLaW5kIH0gZnJvbSAnLi9yZWdpc3RyeSc7XHJcbmltcG9ydCB7XHJcbiAgVEFSR0VUX0NPTE9SLFxyXG4gIFRBUkdFVF9JQ09OLFxyXG4gIGlzU2FmZUV4dGVybmFsVXJsLFxyXG4gIG5hbWVGcm9tUGF0aCxcclxuICB0YXJnZXRPZixcclxufSBmcm9tICcuL3RhcmdldHMnO1xyXG5pbXBvcnQgdHlwZSB7IEluZGV4RW50cnksIEluZGV4S2luZCB9IGZyb20gJy4vdmF1bHQtaW5kZXgnO1xyXG5pbXBvcnQgeyBkZWJvdW5jZSB9IGZyb20gJy4vdmF1bHQtaW5kZXgnO1xyXG5cclxuaW50ZXJmYWNlIEFkZENhbmRpZGF0ZSB7XHJcbiAga2V5OiBzdHJpbmc7XHJcbiAga2luZDogRW50cnlUYXJnZXRLaW5kO1xyXG4gIG5hbWU6IHN0cmluZztcclxuICBjb2xvcjogc3RyaW5nO1xyXG4gIGljb246IHN0cmluZztcclxuICAvKiog56ys5LqM6KGM77ya6Lev5b6EIC8g6ZO+5o6lICovXHJcbiAgc291cmNlVGV4dDogc3RyaW5nO1xyXG4gIHRhZzogc3RyaW5nO1xyXG4gIGRlc2M/OiBzdHJpbmc7XHJcbiAgcGF0aD86IHN0cmluZztcclxuICB1cmw/OiBzdHJpbmc7XHJcbn1cclxuXHJcbmludGVyZmFjZSBBZGRHcm91cCB7XHJcbiAgaWQ6IHN0cmluZztcclxuICBuOiBzdHJpbmc7XHJcbiAgaXRlbXM6IEFkZENhbmRpZGF0ZVtdO1xyXG59XHJcblxyXG4vKiog57uT5p6c5YiG57uE6aG65bqP77ya56yU6K6wIOKGkiDlm77niYcg4oaSIOinhumikSDihpIg6Z+z6aKRIOKGkiBQREYg4oaSIOiEmuacrCDihpIg5YW25LuW5paH5Lu2ICovXHJcbmNvbnN0IEdST1VQX09SREVSOiBBcnJheTx7IGluZGV4OiBJbmRleEtpbmQ7IGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDsgbjogc3RyaW5nOyB0YWc6IHN0cmluZyB9PiA9IFtcclxuICB7IGluZGV4OiAnbm90ZScsIGtpbmQ6ICdub3RlJywgbjogJ+eslOiusCcsIHRhZzogJ01hcmtkb3duJyB9LFxyXG4gIHsgaW5kZXg6ICdpbWFnZScsIGtpbmQ6ICdpbWFnZScsIG46ICflm77niYcnLCB0YWc6ICflm77niYcnIH0sXHJcbiAgeyBpbmRleDogJ3ZpZGVvJywga2luZDogJ3ZpZGVvJywgbjogJ+inhumikScsIHRhZzogJ+inhumikScgfSxcclxuICB7IGluZGV4OiAnYXVkaW8nLCBraW5kOiAnYXVkaW8nLCBuOiAn6Z+z6aKRJywgdGFnOiAn6Z+z6aKRJyB9LFxyXG4gIHsgaW5kZXg6ICdwZGYnLCBraW5kOiAnZmlsZScsIG46ICdQREYnLCB0YWc6ICdQREYnIH0sXHJcbiAgeyBpbmRleDogJ3NjcmlwdCcsIGtpbmQ6ICdzY3JpcHQnLCBuOiAn6ISa5pysJywgdGFnOiAn6ISa5pysJyB9LFxyXG4gIHsgaW5kZXg6ICdmaWxlJywga2luZDogJ2ZpbGUnLCBuOiAn5paH5Lu2JywgdGFnOiAn5paH5Lu2JyB9LFxyXG5dO1xyXG5cclxuY29uc3QgU1BMSVRfS0VZID0gJ2J6LWhvbWUtcGFuZWwtc3BsaXQnO1xyXG5cclxuZnVuY3Rpb24gZXNjYXBlSHRtbChzOiB1bmtub3duKTogc3RyaW5nIHtcclxuICByZXR1cm4gU3RyaW5nKHMgPz8gJycpXHJcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxyXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxyXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxyXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxyXG4gICAgLnJlcGxhY2UoLycvZywgJyYjMzk7Jyk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHN3YXRjaChjb2xvcjogc3RyaW5nKTogc3RyaW5nIHtcclxuICByZXR1cm4gYHN0eWxlPVwiY29sb3I6JHtlc2NhcGVIdG1sKGNvbG9yKX07YmFja2dyb3VuZDpjb2xvci1taXgoaW4gc3JnYiwgJHtlc2NhcGVIdG1sKGNvbG9yKX0gMTIlLCB0cmFuc3BhcmVudClcImA7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiDlj6rotJ/otKPnurjmhJ/lsYLmnKzouqvvvJvkuIDkuKrpnaLmnb/lia/mnKzkuIDkuKrlrp7kvovjgIJcclxuICogYWRkL3NldHRpbmdzIOWFseeUqOWQjOS4gOS4qiBsYXllcu+8jOadpeWbnuWIh+aNouaXtuS/neeVmeOAjOi/lOWbnuS4iuS4gOWxguOAjeOAglxyXG4gKi9cclxuZXhwb3J0IGNsYXNzIFBhcGVyT3ZlcmxheSB7XHJcbiAgcHJpdmF0ZSBhcHA6IEFwcDtcclxuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xyXG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XHJcbiAgcHJpdmF0ZSBsYXllcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIG1vZGU6ICdhZGQnIHwgJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgcmV0dXJuVG86ICdhZGQnIHwgJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgYWRkUXVlcnkgPSAnJztcclxuICBwcml2YXRlIHNldFRhYiA9ICdnZW5lcmFsJztcclxuICBwcml2YXRlIHNldHRpbmdzU2Nyb2xsID0gMDtcclxuICBwcml2YXRlIGFkZFJlc3VsdHNTY3JvbGwgPSAwO1xyXG4gIC8qKiDnu5PmnpzliIbmibnmuLLmn5PvvJrpppblsY8gMjAg5p2h77yM5rua5Yiw5bqV6L+95YqgIDIwIOadoSAqL1xyXG4gIHByaXZhdGUgYWRkUmVuZGVyZWQgPSAyMDtcclxuICBwcml2YXRlIGFkZEN1c3RvbTogQWRkQ2FuZGlkYXRlIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBhZGRHcm91cHM6IEFkZEdyb3VwW10gPSBbXTtcclxuICBwcml2YXRlIGFkZFRydW5jYXRlZCA9IGZhbHNlO1xyXG4gIHByaXZhdGUgc2VhcmNoRGVib3VuY2VkID0gZGVib3VuY2UoKCkgPT4ge1xyXG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ2FkZCcgfHwgIXRoaXMubGF5ZXIpIHJldHVybjtcclxuICAgIHRoaXMucmVmcmVzaEFkZFJlc3VsdHMoKTtcclxuICB9LCAxNDApO1xyXG4gIHByaXZhdGUgb25MYXllckNsaWNrID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlQ2xpY2soZSk7XHJcbiAgcHJpdmF0ZSBvbkxheWVySW5wdXQgPSAoZTogRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlSW5wdXQoZSk7XHJcbiAgcHJpdmF0ZSBvbkxheWVyQ2hhbmdlID0gKGU6IEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUNoYW5nZShlKTtcclxuICBwcml2YXRlIG9uTGF5ZXJTY3JvbGwgPSAoZTogRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlU2Nyb2xsKGUpO1xyXG4gIHByaXZhdGUgb25MYXllcktleSA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUtleShlKTtcclxuICBwcml2YXRlIG9uTGF5ZXJQb2ludGVyRG93biA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMuc3RhcnRFbnRyeURyYWcoZSk7XHJcbiAgcHJpdmF0ZSBvbkRyYWdNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5tb3ZlRW50cnlEcmFnKGUpO1xyXG4gIHByaXZhdGUgb25EcmFnVXAgPSAoKTogdm9pZCA9PiB0aGlzLmVuZEVudHJ5RHJhZygpO1xyXG4gIHByaXZhdGUgZHJhZ0VudHJ5OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJhZ0xpc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBsYXN0QWRkZWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDmiZPlvIDlvLnlsYLliY3nmoTop6blj5HlhYPntKDvvJrlhbPpl63lkI7miornhKbngrnov5jlm57pnaLmnb/vvIzkuI3orqnnhKbngrnokL3lnKjog4zmma8gT2JzaWRpYW4gKi9cclxuICBwcml2YXRlIHRyaWdnZXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuXHJcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZykge1xyXG4gICAgdGhpcy5hcHAgPSBhcHA7XHJcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcclxuICAgIHRoaXMuY29weUlkID0gY29weUlkO1xyXG4gIH1cclxuXHJcbiAgb3BlbkFkZChiYWNrOiAnc2V0dGluZ3MnIHwgbnVsbCA9IG51bGwsIG9wdHM6IHsgcXVpZXQ/OiBib29sZWFuIH0gPSB7fSk6IHZvaWQge1xyXG4gICAgdGhpcy5yZXR1cm5UbyA9IGJhY2s7XHJcbiAgICB0aGlzLm1vZGUgPSAnYWRkJztcclxuICAgIHRoaXMuYWRkUXVlcnkgPSAnJztcclxuICAgIHRoaXMuYWRkUmVuZGVyZWQgPSAyMDtcclxuICAgIHRoaXMuYWRkUmVzdWx0c1Njcm9sbCA9IDA7XHJcbiAgICB0aGlzLm1vdW50KHRoaXMuYWRkSFRNTCgpLCBvcHRzKTtcclxuICAgIHRoaXMuZm9jdXNBZGRTZWFyY2goKTtcclxuICB9XHJcblxyXG4gIC8qKiDmlofku7boj5zljZUgLyDlvZPliY3nrJTorrDvvJrnm7TmjqXluKbnnYDot6/lvoTmiZPlvIDvvIzokL3lnKjot6/lvoTljLnphY3pgqPkuIDooYwgKi9cclxuICBvcGVuQWRkRm9yUGF0aChwYXRoOiBzdHJpbmcsIGJhY2s6ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbCwgb3B0czogeyBxdWlldD86IGJvb2xlYW4gfSA9IHt9KTogdm9pZCB7XHJcbiAgICB0aGlzLnJldHVyblRvID0gYmFjaztcclxuICAgIHRoaXMubW9kZSA9ICdhZGQnO1xyXG4gICAgdGhpcy5hZGRRdWVyeSA9IHBhdGg7XHJcbiAgICB0aGlzLmFkZFJlbmRlcmVkID0gMjA7XHJcbiAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xyXG4gICAgdGhpcy5tb3VudCh0aGlzLmFkZEhUTUwoKSwgb3B0cyk7XHJcbiAgICB0aGlzLmZvY3VzQWRkU2VhcmNoKCk7XHJcbiAgfVxyXG5cclxuICBvcGVuU2V0dGluZ3ModGFiID0gJ2dlbmVyYWwnLCBiYWNrOiAnYWRkJyB8IG51bGwgPSBudWxsLCBvcHRzOiB7IHF1aWV0PzogYm9vbGVhbiB9ID0ge30pOiB2b2lkIHtcclxuICAgIHRoaXMucmV0dXJuVG8gPSBiYWNrO1xyXG4gICAgdGhpcy5tb2RlID0gJ3NldHRpbmdzJztcclxuICAgIHRoaXMuc2V0VGFiID0gdGFiO1xyXG4gICAgdGhpcy5zZXR0aW5nc1Njcm9sbCA9IDA7XHJcbiAgICB0aGlzLm1vdW50KHRoaXMuc2V0dGluZ3NIVE1MKCksIG9wdHMpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOmdouadv+mUgOavgSAvIOaPkuS7tuWNuOi9ve+8muWPquaUtuWxgu+8jOS4jeWGjeaMieOAjOi/lOWbnuS4iuS4gOWxguOAjei3s+WbnuWOuyAqL1xyXG4gIGRpc3Bvc2UoKTogdm9pZCB7XHJcbiAgICB0aGlzLnJldHVyblRvID0gbnVsbDtcclxuICAgIHRoaXMudHJpZ2dlckVsID0gbnVsbDtcclxuICAgIHRoaXMuZGVzdHJveUxheWVyKCk7XHJcbiAgfVxyXG5cclxuICBjbG9zZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJhY2sgPSB0aGlzLnJldHVyblRvO1xyXG4gICAgdGhpcy5kZXN0cm95TGF5ZXIoKTtcclxuICAgIHRoaXMucmVzdG9yZVRyaWdnZXJGb2N1cygpO1xyXG4gICAgLy8gYWRkIOKGlCBzZXR0aW5ncyDmnaXlm57lsZ7kuo7mlbTnqpfmjaLvvJrlpI3nlKjlsYLlpJblo7PvvIzot7Pov4flhaXlnLrliqjnlLtcclxuICAgIGlmIChiYWNrID09PSAnc2V0dGluZ3MnKSB0aGlzLm9wZW5TZXR0aW5ncygnZ2VuZXJhbCcsIG51bGwsIHsgcXVpZXQ6IHRydWUgfSk7XHJcbiAgICBlbHNlIGlmIChiYWNrID09PSAnYWRkJykgdGhpcy5vcGVuQWRkKG51bGwsIHsgcXVpZXQ6IHRydWUgfSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWxgiAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgbW91bnQoaHRtbDogc3RyaW5nLCBvcHRzOiB7IHF1aWV0PzogYm9vbGVhbiB9ID0ge30pOiB2b2lkIHtcclxuICAgIGNvbnN0IG1vZGUgPSB0aGlzLm1vZGU7XHJcbiAgICB0aGlzLmRlc3Ryb3lMYXllcigpO1xyXG4gICAgdGhpcy5tb2RlID0gbW9kZTtcclxuICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBsYXllci5jbGFzc05hbWUgPSAnYnpobS1tZGwtbGF5ZXInO1xyXG4gICAgaWYgKG9wdHMucXVpZXQpIGxheWVyLmNsYXNzTGlzdC5hZGQoJ2J6aG0taXMtcXVpZXQnKTtcclxuICAgIGxheWVyLnNldEF0dHJpYnV0ZSgnZGF0YS1iemhtLW1kbCcsIHRoaXMubW9kZSB8fCAnJyk7XHJcbiAgICBsYXllci5pbm5lckhUTUwgPSBodG1sO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XHJcbiAgICB0aGlzLmxheWVyID0gbGF5ZXI7XHJcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25MYXllckNsaWNrKTtcclxuICAgIGxheWVyLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgdGhpcy5vbkxheWVySW5wdXQpO1xyXG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbkxheWVyQ2hhbmdlKTtcclxuICAgIC8vIHNjcm9sbCDkuovku7bkuI3lhpLms6HvvJrniLblsYLnlKjmjZXojrfpmLbmrrXmjqXmlLbkuK3mrrXlrrnlmajnmoTmu5rliqhcclxuICAgIGxheWVyLmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMub25MYXllclNjcm9sbCwgdHJ1ZSk7XHJcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHRoaXMub25MYXllclBvaW50ZXJEb3duKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uTGF5ZXJLZXksIHRydWUpO1xyXG4gICAgdGhpcy5oeWRyYXRlSWNvbnMobGF5ZXIpO1xyXG4gICAgdGhpcy5jYXB0dXJlVHJpZ2dlcigpO1xyXG4gICAgdGhpcy5mb2N1c09uT3BlbigpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBkZXN0cm95TGF5ZXIoKTogdm9pZCB7XHJcbiAgICB0aGlzLmNhbmNlbEVudHJ5RHJhZygpO1xyXG4gICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcy5vbkxheWVyQ2xpY2spO1xyXG4gICAgdGhpcy5sYXllci5yZW1vdmVFdmVudExpc3RlbmVyKCdpbnB1dCcsIHRoaXMub25MYXllcklucHV0KTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbkxheWVyQ2hhbmdlKTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5vbkxheWVyU2Nyb2xsLCB0cnVlKTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLm9uTGF5ZXJQb2ludGVyRG93bik7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkxheWVyS2V5LCB0cnVlKTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmxheWVyID0gbnVsbDtcclxuICAgIHRoaXMubW9kZSA9IG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGh5ZHJhdGVJY29ucyhyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBzbG90IG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYnotbHVjaWRlXScpKSkge1xyXG4gICAgICBzZXRJY29uKHNsb3QsIHNsb3QuZGF0YXNldC5iekx1Y2lkZSB8fCAnYm94Jyk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGZvY3VzQWRkU2VhcmNoKCk6IHZvaWQge1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmxheWVyPy5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCdbZGF0YS1hZGQtc2VhcmNoXScpPy5mb2N1cygpO1xyXG4gICAgfSwgMCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOeEpueCue+8mumZt+mYsSAvIOi/mOWOnyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgc3RhdGljIEZPQ1VTQUJMRSA9ICdidXR0b246bm90KFtkaXNhYmxlZF0pLCBpbnB1dDpub3QoW2Rpc2FibGVkXSk6bm90KFt0eXBlPVwiaGlkZGVuXCJdKSwgc2VsZWN0LCB0ZXh0YXJlYSwgW2hyZWZdLCBbdGFiaW5kZXhdOm5vdChbdGFiaW5kZXg9XCItMVwiXSknO1xyXG5cclxuICBwcml2YXRlIGZvY3VzYWJsZUluTGF5ZXIoKTogSFRNTEVsZW1lbnRbXSB7XHJcbiAgICBpZiAoIXRoaXMubGF5ZXIpIHJldHVybiBbXTtcclxuICAgIHJldHVybiBBcnJheS5mcm9tKHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oUGFwZXJPdmVybGF5LkZPQ1VTQUJMRSkpXHJcbiAgICAgIC5maWx0ZXIoKGVsKSA9PiBlbCA9PT0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudCB8fCBlbC5vZmZzZXRQYXJlbnQgIT09IG51bGwpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiusOW9leaJk+W8gOW8ueWxguaXtueahOeEpueCueWFg+e0oO+8jOWFs+mXreWQjui/mOWbnuWOu++8m+aLv+S4jeWIsOWwseWbnumdouadv+aguSAqL1xyXG4gIHByaXZhdGUgY2FwdHVyZVRyaWdnZXIoKTogdm9pZCB7XHJcbiAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIHRoaXMudHJpZ2dlckVsID0gYWN0aXZlICYmIGFjdGl2ZSAhPT0gZG9jdW1lbnQuYm9keSAmJiB0eXBlb2YgYWN0aXZlLmZvY3VzID09PSAnZnVuY3Rpb24nID8gYWN0aXZlIDogbnVsbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVzdG9yZVRyaWdnZXJGb2N1cygpOiB2b2lkIHtcclxuICAgIGNvbnN0IHRyaWdnZXIgPSB0aGlzLnRyaWdnZXJFbDtcclxuICAgIHRoaXMudHJpZ2dlckVsID0gbnVsbDtcclxuICAgIGlmICh0cmlnZ2VyICYmIHRyaWdnZXIuaXNDb25uZWN0ZWQpIHtcclxuICAgICAgdHJpZ2dlci5mb2N1cygpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wbHVnaW4uY29waWVzLmdldCh0aGlzLmNvcHlJZCk/LnBhbmVsLmdldCgpO1xyXG4gICAgY29uc3QgYnRuID0gcm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldHRpbmdzLW9wZW5dLCBbZGF0YS1hZGRdJyk7XHJcbiAgICAoYnRuID8/IHJvb3QpPy5mb2N1cz8uKCk7XHJcbiAgfVxyXG5cclxuICAvKiog6aaW54Sm77ya5re75Yqg6JC95pCc57Si5qGG77yb6K6+572u6JC956ys5LiA5Liq5a+86Iiq5qCH562+77yM6YG/5YWN55u05o6l5YGc5Zyo5aS06KGM5YWz6Zet6ZKu5LiKICovXHJcbiAgcHJpdmF0ZSBmb2N1c09uT3BlbigpOiB2b2lkIHtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdhZGQnKSB7XHJcbiAgICAgICAgdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCdbZGF0YS1hZGQtc2VhcmNoXScpPy5mb2N1cygpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBjb25zdCBmaXJzdCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC10YWJdJykgPz8gdGhpcy5mb2N1c2FibGVJbkxheWVyKClbMF07XHJcbiAgICAgIGZpcnN0Py5mb2N1cygpO1xyXG4gICAgfSwgMCk7XHJcbiAgfVxyXG5cclxuICAvKiog6YeN57uY5YmN6K6w5LiL5b2T5YmN5o6n5Lu2IGtlee+8jOmHjee7mOWQjuaMiSBrZXkg5oqK54Sm54K56L+Y5Yiw5ZCM5LiA5Liq5o6n5Lu2ICovXHJcbiAgcHJpdmF0ZSBjYXB0dXJlRm9jdXNLZXkoKTogc3RyaW5nIHwgbnVsbCB7XHJcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgaWYgKCFlbCB8fCAhdGhpcy5sYXllcj8uY29udGFpbnMoZWwpKSByZXR1cm4gbnVsbDtcclxuICAgIGNvbnN0IHRvZ2dsZSA9IGVsLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtdG9nZ2xlXScpO1xyXG4gICAgaWYgKHRvZ2dsZT8uZGF0YXNldC5zZXRUb2dnbGUpIHJldHVybiBgdDoke3RvZ2dsZS5kYXRhc2V0LnNldFRvZ2dsZX1gO1xyXG4gICAgY29uc3Qgc2VnID0gZWwuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC1zZWddJyk7XHJcbiAgICBpZiAoc2VnPy5kYXRhc2V0LnNldFNlZykgcmV0dXJuIGBzOiR7c2VnLmRhdGFzZXQuc2V0U2VnfToke3NlZy5kYXRhc2V0LnZhbHVlIHx8ICcnfWA7XHJcbiAgICBjb25zdCB0YWIgPSBlbC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXRhYl0nKTtcclxuICAgIGlmICh0YWI/LmRhdGFzZXQuc2V0VGFiKSByZXR1cm4gYHRhYjoke3RhYi5kYXRhc2V0LnNldFRhYn1gO1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJlc3RvcmVGb2N1cyhrZXk6IHN0cmluZyB8IG51bGwpOiB2b2lkIHtcclxuICAgIGlmICgha2V5IHx8ICF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICBjb25zdCBzZXAgPSBrZXkuaW5kZXhPZignOicpO1xyXG4gICAgY29uc3Qga2luZCA9IGtleS5zbGljZSgwLCBzZXApO1xyXG4gICAgY29uc3QgcmVzdCA9IGtleS5zbGljZShzZXAgKyAxKTtcclxuICAgIGxldCBlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICAgIGlmIChraW5kID09PSAndCcpIHtcclxuICAgICAgZWwgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3IoYFtkYXRhLXNldC10b2dnbGU9XCIke3RoaXMuY3NzRXNjYXBlKHJlc3QpfVwiXWApO1xyXG4gICAgfSBlbHNlIGlmIChraW5kID09PSAncycpIHtcclxuICAgICAgY29uc3QgY2kgPSByZXN0LmluZGV4T2YoJzonKTtcclxuICAgICAgY29uc3QgayA9IHJlc3Quc2xpY2UoMCwgY2kpO1xyXG4gICAgICBjb25zdCB2ID0gcmVzdC5zbGljZShjaSArIDEpO1xyXG4gICAgICBlbCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcihgW2RhdGEtc2V0LXNlZz1cIiR7dGhpcy5jc3NFc2NhcGUoayl9XCJdW2RhdGEtdmFsdWU9XCIke3RoaXMuY3NzRXNjYXBlKHYpfVwiXWApO1xyXG4gICAgfSBlbHNlIGlmIChraW5kID09PSAndGFiJykge1xyXG4gICAgICBlbCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcihgW2RhdGEtc2V0LXRhYj1cIiR7dGhpcy5jc3NFc2NhcGUocmVzdCl9XCJdYCk7XHJcbiAgICB9XHJcbiAgICBlbD8uZm9jdXMoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY3NzRXNjYXBlKHM6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gdHlwZW9mIENTUyAhPT0gJ3VuZGVmaW5lZCcgJiYgQ1NTLmVzY2FwZSA/IENTUy5lc2NhcGUocykgOiBzLnJlcGxhY2UoL1wiL2csICdcXFxcXCInKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5o6S5bqPIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgLyoqIOaMieS9j+iuvue9rumhteWFpeWPo+ihjOeahOaKk+aJi+aLluWKqO+8muWPquaUuSBET00g6aG65bqP77yM5p2+5omL5omN6JC955uY77yM5YiX6KGo5LiN6YeN55S744CB5rua5Yqo5L2N572u5LiN5YqoICovXHJcbiAgcHJpdmF0ZSBzdGFydEVudHJ5RHJhZyhlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3QgZ3JpcCA9IChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCcuYnpobS1zZXQtZ3JpcCcpO1xyXG4gICAgaWYgKCFncmlwKSByZXR1cm47XHJcbiAgICBjb25zdCByb3cgPSBncmlwLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtZW50cnknKTtcclxuICAgIGNvbnN0IGxpc3QgPSByb3c/LnBhcmVudEVsZW1lbnQ7XHJcbiAgICBpZiAoIXJvdyB8fCAhbGlzdCkgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgdGhpcy5jYW5jZWxFbnRyeURyYWcoKTtcclxuICAgIHRoaXMuZHJhZ0VudHJ5ID0gcm93O1xyXG4gICAgdGhpcy5kcmFnTGlzdCA9IGxpc3Q7XHJcbiAgICByb3cuY2xhc3NMaXN0LmFkZCgnYnpobS1zZXQtZW50cnktLWRyYWcnKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vbkRyYWdNb3ZlKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25EcmFnVXApO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25EcmFnVXApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBtb3ZlRW50cnlEcmFnKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm93ID0gdGhpcy5kcmFnRW50cnk7XHJcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5kcmFnTGlzdDtcclxuICAgIGlmICghcm93IHx8ICFsaXN0KSByZXR1cm47XHJcbiAgICBjb25zdCBoaXQgPSBkb2N1bWVudC5lbGVtZW50RnJvbVBvaW50KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcclxuICAgIGNvbnN0IG92ZXIgPSBoaXQ/LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtZW50cnknKSA/PyBudWxsO1xyXG4gICAgaWYgKG92ZXIgJiYgb3ZlciAhPT0gcm93ICYmIG92ZXIucGFyZW50RWxlbWVudCA9PT0gbGlzdCkge1xyXG4gICAgICBjb25zdCByZWN0ID0gb3Zlci5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgICAgbGlzdC5pbnNlcnRCZWZvcmUocm93LCBlLmNsaWVudFkgPCByZWN0LnRvcCArIHJlY3QuaGVpZ2h0IC8gMiA/IG92ZXIgOiBvdmVyLm5leHRTaWJsaW5nKTtcclxuICAgIH1cclxuICAgIC8vIOaLluWIsOWIl+ihqOS4iuS4i+i+uee8mOaXtuiHquW3sea7mu+8jOmVv+WIl+ihqOS4jeeUqOWFiOadvuaJi+WGjea7mlxyXG4gICAgY29uc3QgYm94ID0gbGlzdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGlmIChlLmNsaWVudFkgPCBib3gudG9wICsgMjgpIGxpc3Quc2Nyb2xsVG9wIC09IDEyO1xyXG4gICAgZWxzZSBpZiAoZS5jbGllbnRZID4gYm94LmJvdHRvbSAtIDI4KSBsaXN0LnNjcm9sbFRvcCArPSAxMjtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5kRW50cnlEcmFnKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm93ID0gdGhpcy5kcmFnRW50cnk7XHJcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5kcmFnTGlzdDtcclxuICAgIGlmIChyb3cgJiYgbGlzdCkge1xyXG4gICAgICBjb25zdCBpZHMgPSBBcnJheS5mcm9tKGxpc3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1lbnRyeScpKVxyXG4gICAgICAgIC5tYXAoKGVsKSA9PiBlbC5kYXRhc2V0LmVudHJ5SWQgfHwgJycpXHJcbiAgICAgICAgLmZpbHRlcihCb29sZWFuKTtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0RW50cnlPcmRlcihpZHMpO1xyXG4gICAgfVxyXG4gICAgdGhpcy5jYW5jZWxFbnRyeURyYWcoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2FuY2VsRW50cnlEcmFnKCk6IHZvaWQge1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uRHJhZ01vdmUpO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdGhpcy5vbkRyYWdVcCk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vbkRyYWdVcCk7XHJcbiAgICB0aGlzLmRyYWdFbnRyeT8uY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1zZXQtZW50cnktLWRyYWcnKTtcclxuICAgIHRoaXMuZHJhZ0VudHJ5ID0gbnVsbDtcclxuICAgIHRoaXMuZHJhZ0xpc3QgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmt7vliqAgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIGFkZEhUTUwoKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWNhcmQgYnpobS1tZGwtY2FyZC0tYWRkXCIgcm9sZT1cImRpYWxvZ1wiIGFyaWEtbW9kYWw9XCJ0cnVlXCIgYXJpYS1sYWJlbD1cIua3u+WKoFwiPlxyXG4gICAgICAke3RoaXMubW9kYWxIZWFkKCfmt7vliqAnKX1cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXNoZWxsXCI+XHJcbiAgICAgICAgPHNlY3Rpb24gY2xhc3M9XCJiemhtLWFkZC1wYW5lXCI+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtc2VhcmNoXCI+JHtpY29uSHRtbCgnc2VhcmNoJywgMTQpfTxpbnB1dCBkYXRhLWFkZC1zZWFyY2ggdHlwZT1cInNlYXJjaFwiIHZhbHVlPVwiJHtlc2NhcGVIdG1sKHRoaXMuYWRkUXVlcnkpfVwiIHBsYWNlaG9sZGVyPVwi5pCc57Si56yU6K6w44CB5paH5Lu244CB6KeG6aKR44CB5Zu+54mH44CBUERG44CB6ISa5pys77yM5oiW57KY6LS0IG9ic2lkaWFuOi8vIOmTvuaOpSAvIOW6k+WGhei3r+W+hOKAplwiIGFyaWEtbGFiZWw9XCLmkJzntKLmiJbnspjotLTpk77mjqXjgIHot6/lvoRcIiBhdXRvZm9jdXM+PC9kaXY+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtcmVzdWx0cyBiemhtLW5vc2Nyb2xsXCIgZGF0YS1hZGQtcmVzdWx0cz4ke3RoaXMuYWRkUmVzdWx0c0hUTUwoKX08L2Rpdj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1hZGRlZFwiPlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtYWRkZWQtaGVhZFwiPjxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7lt7Lmt7vliqA8L3NwYW4+PHNwYW4gY2xhc3M9XCJiemhtLWFkZC1jbnRcIj48c3BhbiBkYXRhLWFkZGVkLWNvdW50PiR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofTwvc3Bhbj4g5LiqPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtb3Blbi1zZXR0aW5ncz1cImVudHJpZXNcIj7nrqHnkIY8L2J1dHRvbj48L2Rpdj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWNoaXBzIGJ6aG0tbm9zY3JvbGxcIj4ke3RoaXMuYWRkQ2hpcHNIVE1MKCl9PC9kaXY+XHJcbiAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8L3NlY3Rpb24+XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtZm9vdFwiPjxzcGFuIGNsYXNzPVwiYnpobS1hZGQtc2FmZVwiPuS7heW6k+WGhSAuanPvvIzov5DooYzliY3noa7orqQgwrcg6ZO+5o6l6ZmQIGh0dHAocykvb2JzaWRpYW48L3NwYW4+XHJcbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG4gYnpobS1tZGwtYnRuLS1wcmltYXJ5XCIgZGF0YS1tZGwtY2xvc2U+5a6M5oiQPC9idXR0b24+PC9kaXY+XHJcbiAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhZGRDaGlwc0hUTUwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGVudHJpZXMgPSB0aGlzLnBsdWdpbi5lbnRyaWVzRm9yKHRoaXMuY29weUlkKTtcclxuICAgIHJldHVybiBlbnRyaWVzLm1hcCgoZSkgPT4ge1xyXG4gICAgICBjb25zdCBjb2xvciA9IGUuY29sb3IgfHwgJyM2RTU2Q0YnO1xyXG4gICAgICByZXR1cm4gYDxzcGFuIGNsYXNzPVwiYnpobS1hZGQtY2hpcFwiPjxpIHN0eWxlPVwiYmFja2dyb3VuZDoke2VzY2FwZUh0bWwoY29sb3IpfVwiPjwvaT4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+YDtcclxuICAgIH0pLmpvaW4oJycpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuoeeul+W9k+WJjeafpeivoueahOWAmemAie+8mumTvuaOpeihjOe9rumhtu+8jOWFtuS9meaMieexu+Wei+WIhue7hO+8m+e7k+aenOS4iumZkCA1MO+8jOi2hemZkOagh+iusOaIquaWrSAqL1xyXG4gIHByaXZhdGUgY29tcHV0ZUFkZFJlc3VsdHMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBxID0gdGhpcy5hZGRRdWVyeS50cmltKCk7XHJcbiAgICB0aGlzLmFkZEN1c3RvbSA9IHRoaXMubGlua0NhbmRpZGF0ZShxKTtcclxuICAgIGNvbnN0IGdyb3VwczogQWRkR3JvdXBbXSA9IEdST1VQX09SREVSLm1hcCgoZykgPT4gKHsgaWQ6IGcuaW5kZXgsIG46IGcubiwgaXRlbXM6IFtdIH0pKTtcclxuICAgIGNvbnN0IGJ5SWQgPSBuZXcgTWFwKGdyb3Vwcy5tYXAoKGcpID0+IFtnLmlkLCBnXSkpO1xyXG4gICAgY29uc3QgcHVzaCA9IChlbnRyeTogSW5kZXhFbnRyeSk6IHZvaWQgPT4ge1xyXG4gICAgICBjb25zdCBtZXRhID0gR1JPVVBfT1JERVIuZmluZCgoZykgPT4gZy5pbmRleCA9PT0gZW50cnkua2luZCkgfHwgR1JPVVBfT1JERVJbR1JPVVBfT1JERVIubGVuZ3RoIC0gMV07XHJcbiAgICAgIGNvbnN0IGNhbmQgPSB0aGlzLmNhbmRpZGF0ZUZyb21JbmRleChlbnRyeSwgbWV0YSk7XHJcbiAgICAgIGlmICh0aGlzLmFscmVhZHlBZGRlZChjYW5kKSkgcmV0dXJuO1xyXG4gICAgICBieUlkLmdldChtZXRhLmluZGV4KT8uaXRlbXMucHVzaChjYW5kKTtcclxuICAgIH07XHJcblxyXG4gICAgaWYgKHEpIHtcclxuICAgICAgY29uc3QgaGl0cyA9IHRoaXMucGx1Z2luLnZhdWx0SW5kZXguc2VhcmNoKHEsIDUwKTtcclxuICAgICAgdGhpcy5hZGRUcnVuY2F0ZWQgPSBoaXRzLmxlbmd0aCA+PSA1MDtcclxuICAgICAgZm9yIChjb25zdCBoIG9mIGhpdHMpIHB1c2goaC5lbnRyeSk7XHJcbiAgICAgIC8vIOebtOaOpee7meWHuueahOW6k+WGhei3r+W+hO+8muWtkOS4suaJk+WIhuayoeWRveS4reS5n+aUvui/m+adpVxyXG4gICAgICBjb25zdCBkaXJlY3QgPSB0aGlzLnBsdWdpbi52YXVsdEluZGV4LmJ5UGF0aChxKTtcclxuICAgICAgaWYgKGRpcmVjdCAmJiAhaGl0cy5zb21lKChoKSA9PiBoLmVudHJ5LnBhdGggPT09IGRpcmVjdC5wYXRoKSkgcHVzaChkaXJlY3QpO1xyXG4gICAgfSBlbHNlIHtcclxuICAgICAgdGhpcy5hZGRUcnVuY2F0ZWQgPSBmYWxzZTtcclxuICAgICAgY29uc3QgcmVjZW50ID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZXMoKVxyXG4gICAgICAgIC5zb3J0KChhLCBiKSA9PiAoYi5zdGF0Py5tdGltZSB8fCAwKSAtIChhLnN0YXQ/Lm10aW1lIHx8IDApKVxyXG4gICAgICAgIC5zbGljZSgwLCAyMCk7XHJcbiAgICAgIGZvciAoY29uc3QgZiBvZiByZWNlbnQpIHtcclxuICAgICAgICBjb25zdCBlbnRyeSA9IHRoaXMucGx1Z2luLnZhdWx0SW5kZXguYnlQYXRoKGYucGF0aCk7XHJcbiAgICAgICAgaWYgKGVudHJ5KSBwdXNoKGVudHJ5KTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgdGhpcy5hZGRHcm91cHMgPSBncm91cHMuZmlsdGVyKChnKSA9PiBnLml0ZW1zLmxlbmd0aCA+IDApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjYW5kaWRhdGVGcm9tSW5kZXgoXHJcbiAgICBlbnRyeTogSW5kZXhFbnRyeSxcclxuICAgIG1ldGE6IHsga2luZDogRW50cnlUYXJnZXRLaW5kOyB0YWc6IHN0cmluZyB9LFxyXG4gICk6IEFkZENhbmRpZGF0ZSB7XHJcbiAgICBjb25zdCBlcHViID0gZW50cnkuZXh0ID09PSAnZXB1Yic7XHJcbiAgICBjb25zdCBraW5kOiBFbnRyeVRhcmdldEtpbmQgPSBlcHViID8gJ2ZpbGUnIDogbWV0YS5raW5kO1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAga2V5OiBgZmlsZToke2VudHJ5LnBhdGh9YCxcclxuICAgICAga2luZCxcclxuICAgICAgbmFtZTogbmFtZUZyb21QYXRoKGVudHJ5Lm5hbWUpLFxyXG4gICAgICBjb2xvcjogZXB1YiA/ICcjMkY5RTVGJyA6IChUQVJHRVRfQ09MT1Jba2luZF0gfHwgJyM2RTU2Q0YnKSxcclxuICAgICAgaWNvbjogZXB1YiA/ICdib29rJyA6IChUQVJHRVRfSUNPTltraW5kXSB8fCAnYm94JyksXHJcbiAgICAgIHNvdXJjZVRleHQ6IGVudHJ5LnBhdGgsXHJcbiAgICAgIHRhZzogZXB1YiA/ICdFUFVCJyA6IG1ldGEudGFnLFxyXG4gICAgICBkZXNjOiBlbnRyeS5wYXRoLFxyXG4gICAgICBwYXRoOiBlbnRyeS5wYXRoLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkUmVzdWx0c0hUTUwoKTogc3RyaW5nIHtcclxuICAgIHRoaXMuY29tcHV0ZUFkZFJlc3VsdHMoKTtcclxuICAgIGNvbnN0IHBhcnRzOiBzdHJpbmdbXSA9IFtdO1xyXG4gICAgaWYgKHRoaXMuYWRkQ3VzdG9tKSB7XHJcbiAgICAgIHBhcnRzLnB1c2goYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1xdWVyeVwiPiR7dGhpcy5hZGRSb3dIVE1MKHRoaXMuYWRkQ3VzdG9tLCB0cnVlKX08L2Rpdj5gKTtcclxuICAgIH1cclxuICAgIGxldCBidWRnZXQgPSB0aGlzLmFkZFJlbmRlcmVkO1xyXG4gICAgZm9yIChjb25zdCBnIG9mIHRoaXMuYWRkR3JvdXBzKSB7XHJcbiAgICAgIGlmIChidWRnZXQgPD0gMCkgYnJlYWs7XHJcbiAgICAgIGNvbnN0IHNsaWNlID0gZy5pdGVtcy5zbGljZSgwLCBidWRnZXQpO1xyXG4gICAgICBidWRnZXQgLT0gc2xpY2UubGVuZ3RoO1xyXG4gICAgICBpZiAoIXNsaWNlLmxlbmd0aCkgY29udGludWU7XHJcbiAgICAgIHBhcnRzLnB1c2godGhpcy5hZGRHcm91cEhUTUwoZywgc2xpY2UsIGcuaXRlbXMubGVuZ3RoKSk7XHJcbiAgICB9XHJcbiAgICBpZiAodGhpcy5hZGRUcnVuY2F0ZWQpIHBhcnRzLnB1c2goJzxkaXYgY2xhc3M9XCJiemhtLWFkZC10cnVuY2F0ZWRcIj7nu6fnu63ovpPlhaXnvKnlsI/ojIPlm7Q8L2Rpdj4nKTtcclxuICAgIGlmICghcGFydHMubGVuZ3RoKSBwYXJ0cy5wdXNoKCc8ZGl2IGNsYXNzPVwiYnpobS1hZGQtZW1wdHlcIj7msqHmnInmib7liLA8L2Rpdj4nKTtcclxuICAgIHJldHVybiBwYXJ0cy5qb2luKCcnKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkR3JvdXBIVE1MKGc6IEFkZEdyb3VwLCBpdGVtczogQWRkQ2FuZGlkYXRlW10sIHRvdGFsOiBudW1iZXIpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtZ3JvdXBcIiBkYXRhLWFkZC1ncm91cD1cIiR7Zy5pZH1cIj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWdyb3VwLWhlYWRcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+JHtlc2NhcGVIdG1sKGcubil9PC9zcGFuPjxzcGFuIGNsYXNzPVwiYnpobS1hZGQtbWV0YVwiPiR7dG90YWx9PC9zcGFuPjwvZGl2PlxyXG4gICAgICAke2l0ZW1zLm1hcCgoYykgPT4gdGhpcy5hZGRSb3dIVE1MKGMsIGZhbHNlKSkuam9pbignJyl9XHJcbiAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhZGRSb3dIVE1MKGM6IEFkZENhbmRpZGF0ZSwgY3VzdG9tOiBib29sZWFuKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXJvdyR7Y3VzdG9tID8gJyBiemhtLWFkZC1yb3ctLXF1ZXJ5JyA6ICcnfVwiIGRhdGEtYWRkLWtleT1cIiR7ZXNjYXBlSHRtbChjLmtleSl9XCIke2N1c3RvbSA/ICcgZGF0YS1hZGQtY3VzdG9tJyA6ICcnfSBkYXRhLWtpbmQ9XCIke2Mua2luZH1cIj5cclxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWFkZC1pY1wiICR7c3dhdGNoKGMuY29sb3IpfT4ke2ljb25IdG1sKGMuaWNvbiwgMTYpfTwvc3Bhbj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLW1haW5cIj48ZGl2IGNsYXNzPVwiYnpobS1hZGQtbmFtZVwiPjxiPiR7ZXNjYXBlSHRtbChjLm5hbWUpfTwvYj48c3BhbiBjbGFzcz1cImJ6aG0tYWRkLXRhZ1wiIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVIdG1sKGMuY29sb3IpfTtiYWNrZ3JvdW5kOmNvbG9yLW1peChpbiBzcmdiLCAke2VzY2FwZUh0bWwoYy5jb2xvcil9IDklLCB0cmFuc3BhcmVudClcIj4ke2VzY2FwZUh0bWwoYy50YWcpfTwvc3Bhbj48L2Rpdj5cclxuICAgICAgICA8c3Bhbj4ke2VzY2FwZUh0bWwoYy5zb3VyY2VUZXh0KX08L3NwYW4+PC9kaXY+XHJcbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1hZGQtYnRuXCIgZGF0YS1hZGQtYWN0aW9uPiR7aWNvbkh0bWwoJ3BsdXMnLCAxMil9PHNwYW4+5re75YqgPC9zcGFuPjwvYnV0dG9uPlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWxyZWFkeUFkZGVkKGM6IEFkZENhbmRpZGF0ZSk6IGJvb2xlYW4ge1xyXG4gICAgY29uc3QgZW50cmllcyA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xyXG4gICAgaWYgKGMucGF0aCkgcmV0dXJuIGVudHJpZXMuc29tZSgoZSkgPT4gdGFyZ2V0T2YoZSk/LnBhdGggPT09IGMucGF0aCk7XHJcbiAgICBpZiAoYy51cmwpIHJldHVybiBlbnRyaWVzLnNvbWUoKGUpID0+IHRhcmdldE9mKGUpPy51cmwgPT09IGMudXJsKTtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIC8qKiDnspjotLTnmoTpk77mjqXvvJpodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG/vvJtvYnNpZGlhbjovLyDmiafooYzml7botbDljp/nlJ/ljY/orq4gKi9cclxuICBwcml2YXRlIGxpbmtDYW5kaWRhdGUodmFsdWU6IHN0cmluZyk6IEFkZENhbmRpZGF0ZSB8IG51bGwge1xyXG4gICAgY29uc3QgdiA9IHZhbHVlLnRyaW0oKTtcclxuICAgIGlmICghdikgcmV0dXJuIG51bGw7XHJcbiAgICBpZiAoIS9eKGh0dHBzP3xvYnNpZGlhbnxtYWlsdG8pOi9pLnRlc3QodikpIHJldHVybiBudWxsO1xyXG4gICAgY29uc3Qgc2NoZW1lID0gdi5zcGxpdCgnOicpWzBdLnRvTG93ZXJDYXNlKCk7XHJcbiAgICBsZXQgaG9zdCA9ICcnO1xyXG4gICAgbGV0IGZpbGVQYXJhbSA9ICcnO1xyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3QgdSA9IG5ldyBVUkwodik7XHJcbiAgICAgIGhvc3QgPSB1Lmhvc3RuYW1lO1xyXG4gICAgICBmaWxlUGFyYW0gPSB1LnNlYXJjaFBhcmFtcy5nZXQoJ2ZpbGUnKSB8fCAnJztcclxuICAgIH0gY2F0Y2ggeyAvKiBtYWlsdG8gLyDpnZ7moIflh4bpk77mjqUgKi8gfVxyXG4gICAgcmV0dXJuIHtcclxuICAgICAga2V5OiAnY3VzdG9tJyxcclxuICAgICAga2luZDogJ2xpbmsnLFxyXG4gICAgICBuYW1lOiB0aGlzLmxpbmtEaXNwbGF5TmFtZShzY2hlbWUsIGhvc3QsIGZpbGVQYXJhbSksXHJcbiAgICAgIGNvbG9yOiBUQVJHRVRfQ09MT1IubGluayxcclxuICAgICAgaWNvbjogVEFSR0VUX0lDT04ubGluayxcclxuICAgICAgc291cmNlVGV4dDogdixcclxuICAgICAgdGFnOiAn6ZO+5o6lJyxcclxuICAgICAgZGVzYzogdixcclxuICAgICAgdXJsOiB2LFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOmTvuaOpeWxleekuuWQje+8muS8mOWFiCBmaWxlIOWPguaVsOeahOaWh+S7tuWQje+8iOino+eggeOAgeWOu+aJqeWxleWQje+8ie+8m1xyXG4gICAqIOWFtuasoeaMiSBhY3Rpb24g57uZ5Lit5paH55+t5ZCN77yb5YWc5bqVIE9ic2lkaWFuIOmTvuaOpSAvIOmCruS7tumTvuaOpSAvIOaWsOmTvuaOpeOAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgbGlua0Rpc3BsYXlOYW1lKHNjaGVtZTogc3RyaW5nLCBhY3Rpb246IHN0cmluZywgZmlsZVBhcmFtOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgaWYgKGZpbGVQYXJhbSkge1xyXG4gICAgICBsZXQgYmFzZSA9IGZpbGVQYXJhbS5zcGxpdCgnLycpLnBvcCgpIHx8IGZpbGVQYXJhbTtcclxuICAgICAgdHJ5IHsgYmFzZSA9IGRlY29kZVVSSUNvbXBvbmVudChiYXNlKTsgfSBjYXRjaCB7IC8qIOS/neeVmeWOn+WAvCAqLyB9XHJcbiAgICAgIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcclxuICAgICAgaWYgKGRvdCA+IDApIGJhc2UgPSBiYXNlLnNsaWNlKDAsIGRvdCk7XHJcbiAgICAgIGlmIChiYXNlLnRyaW0oKSkgcmV0dXJuIGJhc2UudHJpbSgpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgQUNUSU9OX05BTUVTOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gICAgICBvcGVuOiAn5omT5byAJyxcclxuICAgICAgbmV3OiAn5paw5bu6JyxcclxuICAgICAgc2VhcmNoOiAn5pCc57SiJyxcclxuICAgICAgJ2FkdmFuY2VkLXVyaSc6ICflkb3ku6QnLFxyXG4gICAgICAnYWR2LXVyaSc6ICflkb3ku6QnLFxyXG4gICAgfTtcclxuICAgIGlmIChBQ1RJT05fTkFNRVNbYWN0aW9uXSkgcmV0dXJuIEFDVElPTl9OQU1FU1thY3Rpb25dO1xyXG4gICAgaWYgKHNjaGVtZSA9PT0gJ21haWx0bycpIHJldHVybiAn6YKu5Lu26ZO+5o6lJztcclxuICAgIGlmIChzY2hlbWUgPT09ICdvYnNpZGlhbicpIHJldHVybiAnT2JzaWRpYW4g6ZO+5o6lJztcclxuICAgIHJldHVybiBhY3Rpb24gfHwgJ+aWsOmTvuaOpSc7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGZsYXRDYW5kaWRhdGVzKCk6IEFkZENhbmRpZGF0ZVtdIHtcclxuICAgIHJldHVybiB0aGlzLmFkZEdyb3Vwcy5mbGF0TWFwKChnKSA9PiBnLml0ZW1zKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkQ2FuZGlkYXRlKGM6IEFkZENhbmRpZGF0ZSwgcm93OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgbGV0IG9rID0gZmFsc2U7XHJcbiAgICBpZiAoYy5raW5kID09PSAnbGluaycgJiYgYy51cmwpIHtcclxuICAgICAgaWYgKCFpc1NhZmVFeHRlcm5hbFVybChjLnVybCkpIHtcclxuICAgICAgICBuZXcgTm90aWNlKCfpk77mjqXlj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIG9rID0gdGhpcy5wbHVnaW4uYWRkRW50cnlGcm9tRm9ybSh7IG5hbWU6IGMubmFtZSwga2luZDogJ2xpbmsnLCB1cmw6IGMudXJsLCBpY29uOiBjLmljb24sIGNvbG9yOiBjLmNvbG9yLCBkZXNjOiBjLmRlc2MgfSk7XHJcbiAgICB9IGVsc2UgaWYgKGMucGF0aCkge1xyXG4gICAgICBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oe1xyXG4gICAgICAgIG5hbWU6IGMubmFtZSxcclxuICAgICAgICBraW5kOiBjLmtpbmQsXHJcbiAgICAgICAgcGF0aDogYy5wYXRoLFxyXG4gICAgICAgIGljb246IGMuaWNvbixcclxuICAgICAgICBjb2xvcjogYy5jb2xvcixcclxuICAgICAgICBkZXNjOiBjLmRlc2MsXHJcbiAgICAgIH0pO1xyXG4gICAgfVxyXG4gICAgaWYgKCFvaykgcmV0dXJuO1xyXG4gICAgdGhpcy5sYXN0QWRkZWQgPSBjLmtleTtcclxuICAgIHJvdy5jbGFzc0xpc3QuYWRkKCdiemhtLWlzLWFkZGVkJyk7XHJcbiAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgaWYgKHRoaXMubW9kZSAhPT0gJ2FkZCcgfHwgIXRoaXMubGF5ZXIpIHJldHVybjtcclxuICAgICAgdGhpcy5yZWZyZXNoQWRkUmVzdWx0cygpO1xyXG4gICAgfSwgMTgwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVmcmVzaEFkZFJlc3VsdHMoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMubGF5ZXIpIHJldHVybjtcclxuICAgIGNvbnN0IGJveCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWFkZC1yZXN1bHRzJyk7XHJcbiAgICBpZiAoYm94KSB7XHJcbiAgICAgIHRoaXMuYWRkUmVzdWx0c1Njcm9sbCA9IGJveC5zY3JvbGxUb3A7XHJcbiAgICAgIGJveC5pbm5lckhUTUwgPSB0aGlzLmFkZFJlc3VsdHNIVE1MKCk7XHJcbiAgICAgIGJveC5zY3JvbGxUb3AgPSB0aGlzLmFkZFJlc3VsdHNTY3JvbGw7XHJcbiAgICB9XHJcbiAgICBjb25zdCBjb3VudCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLWFkZGVkLWNvdW50XScpO1xyXG4gICAgaWYgKGNvdW50KSBjb3VudC50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnBsdWdpbi5lbnRyaWVzRm9yKHRoaXMuY29weUlkKS5sZW5ndGgpO1xyXG4gICAgY29uc3QgY2hpcHMgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1hZGQtY2hpcHMnKTtcclxuICAgIGlmIChjaGlwcykgY2hpcHMuaW5uZXJIVE1MID0gdGhpcy5hZGRDaGlwc0hUTUwoKTtcclxuICB9XHJcblxyXG4gIC8qKiDnu5Pmnpzmu5rliLDlupXvvJrov5jmnInmnKrmuLLmn5PnmoTlsLHov73liqDkuIDmibnvvIzkv53nlZnlvZPliY3mu5rliqjkvY3nva4gKi9cclxuICBwcml2YXRlIGhhbmRsZVNjcm9sbChlOiBFdmVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgYm94ID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50IHwgbnVsbCk/LmNsb3Nlc3Q/LignW2RhdGEtYWRkLXJlc3VsdHNdJyk7XHJcbiAgICBpZiAoIWJveCB8fCAhdGhpcy5sYXllcj8uY29udGFpbnMoYm94KSkgcmV0dXJuO1xyXG4gICAgY29uc3QgdG90YWwgPSB0aGlzLmFkZEdyb3Vwcy5yZWR1Y2UoKG4sIGcpID0+IG4gKyBnLml0ZW1zLmxlbmd0aCwgMCkgKyAodGhpcy5hZGRDdXN0b20gPyAxIDogMCk7XHJcbiAgICBpZiAodGhpcy5hZGRSZW5kZXJlZCA+PSB0b3RhbCkgcmV0dXJuO1xyXG4gICAgaWYgKGJveC5zY3JvbGxUb3AgKyBib3guY2xpZW50SGVpZ2h0ID49IGJveC5zY3JvbGxIZWlnaHQgLSAyNCkge1xyXG4gICAgICB0aGlzLmFkZFJlbmRlcmVkICs9IDIwO1xyXG4gICAgICBjb25zdCB0b3AgPSBib3guc2Nyb2xsVG9wO1xyXG4gICAgICBib3guaW5uZXJIVE1MID0gdGhpcy5hZGRSZXN1bHRzSFRNTCgpO1xyXG4gICAgICBib3guc2Nyb2xsVG9wID0gdG9wO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDorr7nva4gLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHNldHRpbmdzSFRNTCgpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgdGFicyA9IFtcclxuICAgICAgeyBpZDogJ2dlbmVyYWwnLCBuOiAn5bi46KeEJywgaTogJ2Zsb2F0JyB9LFxyXG4gICAgICB7IGlkOiAnZW50cmllcycsIG46ICflhaXlj6MnLCBpOiAnZ3JpcCcsIGM6IFN0cmluZyh0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKS5sZW5ndGgpIH0sXHJcbiAgICAgIHsgaWQ6ICd0aW1lbGluZScsIG46ICfml7bpl7Tnur8nLCBpOiAnZ3JhcGgnLCBjOiAnTDInIH0sXHJcbiAgICBdO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtY2FyZCBiemhtLW1kbC1jYXJkLS1zZXRcIiByb2xlPVwiZGlhbG9nXCIgYXJpYS1tb2RhbD1cInRydWVcIiBhcmlhLWxhYmVsPVwi6K6+572uXCI+XHJcbiAgICAgICR7dGhpcy5tb2RhbEhlYWQoJ+iuvue9ricpfVxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtc2hlbGxcIj5cclxuICAgICAgICA8bmF2IGNsYXNzPVwiYnpobS1zZXQtbmF2XCIgYXJpYS1sYWJlbD1cIuiuvue9ruWIhue7hFwiPlxyXG4gICAgICAgICAgJHt0YWJzLm1hcCgodCkgPT4gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1zZXQtdGFiJHt0aGlzLnNldFRhYiA9PT0gdC5pZCA/ICcgYnpobS1pcy1vbicgOiAnJ31cIiBkYXRhLXNldC10YWI9XCIke3QuaWR9XCI+JHtpY29uSHRtbCh0LmksIDE0KX08c3Bhbj4ke3Qubn08L3NwYW4+JHt0LmMgPyBgPHNwYW4gY2xhc3M9XCJiemhtLXNldC1jb3VudFwiPiR7dC5jfTwvc3Bhbj5gIDogJyd9PC9idXR0b24+YCkuam9pbignJyl9XHJcbiAgICAgICAgPC9uYXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmUgYnpobS1ub3Njcm9sbFwiPiR7dGhpcy5zZXR0aW5nc1BhbmVIVE1MKCl9PC9kaXY+XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtZm9vdFwiPlxyXG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tcHJpbWFyeVwiIGRhdGEtbWRsLWNsb3NlPuWujOaIkDwvYnV0dG9uPjwvZGl2PlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2V0dGluZ3NQYW5lSFRNTCgpOiBzdHJpbmcge1xyXG4gICAgaWYgKHRoaXMuc2V0VGFiID09PSAnZW50cmllcycpIHJldHVybiB0aGlzLmVudHJpZXNQYW5lSFRNTCgpO1xyXG4gICAgaWYgKHRoaXMuc2V0VGFiID09PSAndGltZWxpbmUnKSByZXR1cm4gdGhpcy50aW1lbGluZVBhbmVIVE1MKCk7XHJcbiAgICByZXR1cm4gdGhpcy5nZW5lcmFsUGFuZUhUTUwoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZ2VuZXJhbFBhbmVIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBwY3QgPSB0aGlzLmN1cnJlbnRTcGxpdFBjdCgpO1xyXG4gICAgY29uc3QgZm9ybSA9IHRoaXMucGx1Z2luLmRlZmF1bHRGb3JtO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcGFuZS1oZWFkXCI+PGg0PuW4uOinhDwvaDQ+PC9kaXY+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7miZPlvIDml7Y8L2g1PlxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfpu5jorqTlvaLmgIEnLCB1bmRlZmluZWQsIHRoaXMuc2VnbWVudEhUTUwoJ2Zvcm0nLCBbXHJcbiAgICAgICAgICB7IHY6ICdmbG9hdCcsIG46ICfmta7nqpcnIH0sXHJcbiAgICAgICAgICB7IHY6ICdib3R0b20nLCBuOiAn5bqV5qCPJyB9LFxyXG4gICAgICAgICAgeyB2OiAnbGFzdCcsIG46ICfkuIrmrKEnIH0sXHJcbiAgICAgICAgXSwgZm9ybSwgJ+m7mOiupOW9ouaAgScpKX1cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn57yp55Wl5b2i5oCBJywgdW5kZWZpbmVkLCB0aGlzLnN3aXRjaEhUTUwoJ2hvdmVyLWV4cGFuZCcsIHRoaXMucGx1Z2luLmhvdmVyRXhwYW5kLCAn57yp55Wl5b2i5oCBJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmgaLlpI3kuIrmrKHkvY3nva4nLCB1bmRlZmluZWQsIHRoaXMuc3dpdGNoSFRNTCgncmVzdG9yZS1mbG9hdCcsIHRoaXMucGx1Z2luLnJlc3RvcmVGbG9hdCwgJ+aBouWkjeS4iuasoeS9jee9ricpKX1cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5ouW5Yqo5byV5a+8JywgdW5kZWZpbmVkLFxyXG4gICAgICAgICAgJzxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtcmVwbGF5LWhpbnQ+5YaN55yL5LiA5qyhPC9idXR0b24+Jyl9XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZ3JvdXBcIj48aDU+5aSW6KeCPC9oNT5cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5Yqo5pWIJywgdW5kZWZpbmVkLCB0aGlzLnNlZ21lbnRIVE1MKCdtb3Rpb24nLCBbXHJcbiAgICAgICAgICB7IHY6ICdmdWxsJywgbjogJ+WujOaVtCcgfSxcclxuICAgICAgICAgIHsgdjogJ2xpdGUnLCBuOiAn6L27JyB9LFxyXG4gICAgICAgICAgeyB2OiAnb2ZmJywgbjogJ+WFsycgfSxcclxuICAgICAgICBdLCB0aGlzLnBsdWdpbi5tb3Rpb25QcmVmLCAn5Yqo5pWI5qGj5L2NJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfoiJLpgILlr4bluqYnLCB1bmRlZmluZWQsIHRoaXMuc3dpdGNoSFRNTCgnZGVuc2l0eScsIHRoaXMucGx1Z2luLmRlbnNpdHkgPT09ICdjb21mb3J0JywgJ+iIkumAguWvhuW6picpKX1cclxuICAgICAgPC9kaXY+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1ncm91cFwiPjxoNT7mta7nqpc8L2g1PlxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfpu5jorqTlsLrlr7gnLCB1bmRlZmluZWQsIHRoaXMuc2VnbWVudEhUTUwoJ3NpemUnLCBbXHJcbiAgICAgICAgICB7IHY6ICc4NDAnLCBuOiAnODQwIMOXIDYwMCcgfSxcclxuICAgICAgICAgIHsgdjogJzcyMCcsIG46ICc3MjAgw5cgNTIwJyB9LFxyXG4gICAgICAgICAgeyB2OiAnbGFzdCcsIG46ICfot5/pmo/kuIrmrKEnIH0sXHJcbiAgICAgICAgXSwgdGhpcy5wbHVnaW4uc2l6ZVByZXNldCwgJ+m7mOiupOWwuuWvuOmihOiuvicpKX1cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5Lik5qCP5q+U5L6LJywgYOWFpeWPoyAke3BjdH0lIMK3IOaXtumXtOe6vyAkezEwMCAtIHBjdH0lYCwgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtc3BsaXQtcmVzZXQ+5aSN5L2NIDQ2JTwvYnV0dG9uPmApfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1PuiEmuacrDwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+aJp+ihjOiEmuacrOWJjeehruiupCcsIHVuZGVmaW5lZCwgdGhpcy5zd2l0Y2hIVE1MKCdzY3JpcHQtY29uZmlybScsIHRoaXMucGx1Z2luLmdldERhdGEoKS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2UsICfmiafooYzohJrmnKzliY3noa7orqQnKSl9XHJcbiAgICAgIDwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVudHJpZXNQYW5lSFRNTCgpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgYWxsID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XHJcbiAgICBjb25zdCByb3dzID0gYWxsLm1hcCgoZSkgPT4ge1xyXG4gICAgICBjb25zdCBoaWRkZW4gPSB0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCk7XHJcbiAgICAgIGNvbnN0IHN1YiA9IGUuZGVzYyB8fCB0YXJnZXRPZihlKT8ucGF0aCB8fCB0YXJnZXRPZihlKT8uY29tbWFuZCB8fCBlLmlkO1xyXG4gICAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1lbnRyeVwiIGRhdGEtZW50cnktaWQ9XCIke2VzY2FwZUh0bWwoZS5pZCl9XCI+XHJcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXNldC1ncmlwXCIgdGl0bGU9XCLmi5bliqjmjpLluo9cIj4ke2ljb25IdG1sKCdncmlwJywgMTIpfTwvc3Bhbj5cclxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tc2V0LWljXCIgc3R5bGU9XCJjb2xvcjoke2VzY2FwZUh0bWwoZS5jb2xvciB8fCAnIzZFNTZDRicpfTtiYWNrZ3JvdW5kOmNvbG9yLW1peChpbiBzcmdiLCAke2VzY2FwZUh0bWwoZS5jb2xvciB8fCAnIzZFNTZDRicpfSAxMSUsIHRyYW5zcGFyZW50KVwiPiR7ZW50cnlHbHlwaEh0bWwoZSwgMTMpfTwvc3Bhbj5cclxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtbWFpblwiPjxiPiR7ZXNjYXBlSHRtbChlLm5hbWUpfTwvYj48c3Bhbj4ke2VzY2FwZUh0bWwoc3ViKX08L3NwYW4+PC9kaXY+XHJcbiAgICAgICAgJHt0aGlzLnN3aXRjaEhUTUwoYGVudHJ5OiR7ZS5pZH1gLCAhaGlkZGVuLCBg5pi+56S65YWl5Y+jICR7ZS5uYW1lfWApfVxyXG4gICAgICA8L2Rpdj5gO1xyXG4gICAgfSkuam9pbignJyk7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5YWl5Y+jPC9oND48L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWVudHJpZXMgYnpobS1ub3Njcm9sbFwiPiR7cm93cyB8fCAnPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+6L+Y5rKh5pyJ5YWl5Y+jPC9wPid9PC9kaXY+XHJcbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1zZXQtYWRkYnRuXCIgZGF0YS1hZGQtb3Blbj4ke2ljb25IdG1sKCdwbHVzJywgMTMpfea3u+WKoOWFpeWPozwvYnV0dG9uPmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRpbWVsaW5lUGFuZUhUTUwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGRheXMgPSB0aGlzLnBsdWdpbi50aW1lbGluZURheXM7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1wYW5lLWhlYWRcIj48aDQ+5pe26Ze057q/PC9oND48L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1PuiusOW9lTwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+iusOW9leaIkeeahOaTjeS9nCcsICfor7vkuabjgIHlpI3kuaDjgIHorrDotKbov5nkupvliqjkvZzkvJrlh7rnjrDlnKjku4rlpKnnmoTml7bpl7Tnur8nLCB0aGlzLnN3aXRjaEhUTUwoJ3JlY29yZC10aW1lbGluZScsIHRoaXMucGx1Z2luLnJlY29yZFRpbWVsaW5lLCAn6K6w5b2V5oiR55qE5pON5L2cJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkv53nlZnojIPlm7QnLCAn6LaF6L+H6L+Z5Liq5pe26Ze055qE6K6w5b2V6Ieq5Yqo5pS26LW3JywgdGhpcy5zZWdtZW50SFRNTCgnZGF5cycsIFtcclxuICAgICAgICAgIHsgdjogJzcnLCBuOiAnNyDlpKknIH0sXHJcbiAgICAgICAgICB7IHY6ICczMCcsIG46ICczMCDlpKknIH0sXHJcbiAgICAgICAgICB7IHY6ICc5MCcsIG46ICc5MCDlpKknIH0sXHJcbiAgICAgICAgXSwgU3RyaW5nKGRheXMpLCAn5L+d55WZ6IyD5Zu0JykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmlbDmja7mupAnLCAn5pys5py66KGM5Li65rWBIMK3IHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb24nLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC1waWxsXCI+5Y+q6K+7PC9zcGFuPicpfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+5LyY5YWI6K+7IGJ6IOeahOWwj+apmOihjOS4uua1ge+8iHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb27vvInvvIznvLrlpLHmiJbmjZ/lnY/ml7blm57pgIDmnKzmnLrjgIzmiZPlvIDorrDlvZXjgI3vvJvkuI3mipPmraPmlofjgIHkuI3mipPljaHniYflhoXlrrnvvIzkuZ/kuI3ooaXlgYfmlbDmja7jgII8L3A+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1hY3Rpb25zXCI+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG5cIiBkYXRhLXRpbWVsaW5lLWV4cG9ydD4ke2ljb25IdG1sKCdkb3dubG9hZCcsIDEyKX3lr7zlh7ogSlNPTjwvYnV0dG9uPlxyXG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tZGFuZ2VyXCIgZGF0YS10aW1lbGluZS1jbGVhcj4ke2ljb25IdG1sKCd0cmFzaCcsIDEyKX3muIXnqbrorrDlvZU8L2J1dHRvbj48L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBtb2RhbEhlYWQodGl0bGU6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLW1kbC1oZWFkXCI+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC10aXRsZVwiPjxoMz4ke2VzY2FwZUh0bWwodGl0bGUpfTwvaDM+XHJcbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC14XCIgZGF0YS1tZGwtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiPiR7aWNvbkh0bWwoJ3gnLCAxNil9PC9idXR0b24+PC9kaXY+XHJcbiAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzZXRSb3dIVE1MKHRpdGxlOiBzdHJpbmcsIHN1Yjogc3RyaW5nIHwgdW5kZWZpbmVkLCBjb250cm9sOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgY29uc3Qgc3ViSFRNTCA9IHN1YiA/IGA8c3Bhbj4ke2VzY2FwZUh0bWwoc3ViKX08L3NwYW4+YCA6ICcnO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcm93XCI+PGRpdiBjbGFzcz1cImJ6aG0tc2V0LWxcIj48Yj4ke2VzY2FwZUh0bWwodGl0bGUpfTwvYj4ke3N1YkhUTUx9PC9kaXY+JHtjb250cm9sfTwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNlZ21lbnRIVE1MKFxyXG4gICAga2V5OiBzdHJpbmcsXHJcbiAgICBvcHRpb25zOiBBcnJheTx7IHY6IHN0cmluZzsgbjogc3RyaW5nIH0+LFxyXG4gICAgdmFsdWU6IHN0cmluZyxcclxuICAgIGxhYmVsPzogc3RyaW5nLFxyXG4gICk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXNldC1zZWdcIiByb2xlPVwiZ3JvdXBcIiR7bGFiZWwgPyBgIGFyaWEtbGFiZWw9XCIke2VzY2FwZUh0bWwobGFiZWwpfVwiYCA6ICcnfT4ke29wdGlvbnMubWFwKChvKSA9PiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgZGF0YS1zZXQtc2VnPVwiJHtlc2NhcGVIdG1sKGtleSl9XCIgZGF0YS12YWx1ZT1cIiR7ZXNjYXBlSHRtbChvLnYpfVwiIGFyaWEtcHJlc3NlZD1cIiR7by52ID09PSB2YWx1ZSA/ICd0cnVlJyA6ICdmYWxzZSd9XCIke28udiA9PT0gdmFsdWUgPyAnIGNsYXNzPVwiYnpobS1pcy1vblwiJyA6ICcnfT4ke2VzY2FwZUh0bWwoby5uKX08L2J1dHRvbj5gKS5qb2luKCcnKX08L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzd2l0Y2hIVE1MKGtleTogc3RyaW5nLCBvbjogYm9vbGVhbiwgbGFiZWw/OiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGA8bGFiZWwgY2xhc3M9XCJiemhtLXNldC1zd2l0Y2hcIj48aW5wdXQgdHlwZT1cImNoZWNrYm94XCIgZGF0YS1zZXQtdG9nZ2xlPVwiJHtlc2NhcGVIdG1sKGtleSl9XCIke2xhYmVsID8gYCBhcmlhLWxhYmVsPVwiJHtlc2NhcGVIdG1sKGxhYmVsKX1cImAgOiAnJ30ke29uID8gJyBjaGVja2VkJyA6ICcnfT48aT48L2k+PC9sYWJlbD5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjdXJyZW50U3BsaXRQY3QoKTogbnVtYmVyIHtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHJhdyA9IHBhcnNlRmxvYXQobG9jYWxTdG9yYWdlLmdldEl0ZW0oU1BMSVRfS0VZKSB8fCAnJyk7XHJcbiAgICAgIGlmIChyYXcgPj0gMC4yICYmIHJhdyA8PSAwLjgpIHJldHVybiBNYXRoLnJvdW5kKHJhdyAqIDEwMCk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgLyog5Y+W5LiN5Yiw5bCx5oyJ6buY6K6kICovXHJcbiAgICB9XHJcbiAgICByZXR1cm4gNDY7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGV4cG9ydFRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgY29uc3QgaXRlbXMgPSB0aGlzLnBsdWdpbi50aW1lbGluZVJlY29yZHMoKTtcclxuICAgIGNvbnN0IGFjdGlvbnMgPSBpdGVtcy5tYXAoKGl0KSA9PiAoe1xyXG4gICAgICBuYW1lOiBpdC5uYW1lLFxyXG4gICAgICB0aXRsZTogaXQudGl0bGUsXHJcbiAgICAgIHN1YjogaXQuc3ViLFxyXG4gICAgICBhdDogaXQuYXQgfHwgMCxcclxuICAgICAgdGltZTogaXQuYXQgPyBuZXcgRGF0ZShpdC5hdCkudG9JU09TdHJpbmcoKSA6IGAke2l0LmRheSB8fCAnJ30gJHtpdC50aW1lfWAudHJpbSgpLFxyXG4gICAgfSkpO1xyXG4gICAgY29uc3QgcGF5bG9hZCA9IHtcclxuICAgICAgYXBwOiAnYnogaG9tZScsXHJcbiAgICAgIHZlcnNpb246IHRoaXMucGx1Z2luLm1hbmlmZXN0LnZlcnNpb24sXHJcbiAgICAgIGV4cG9ydGVkQXQ6IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKSxcclxuICAgICAgcmFuZ2VEYXlzOiB0aGlzLnBsdWdpbi50aW1lbGluZURheXMsXHJcbiAgICAgIGFjdGlvbnMsXHJcbiAgICB9O1xyXG4gICAgY29uc3QgYmxvYiA9IG5ldyBCbG9iKFtKU09OLnN0cmluZ2lmeShwYXlsb2FkLCBudWxsLCAyKV0sIHsgdHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nIH0pO1xyXG4gICAgY29uc3QgdXJsID0gVVJMLmNyZWF0ZU9iamVjdFVSTChibG9iKTtcclxuICAgIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XHJcbiAgICBhLmhyZWYgPSB1cmw7XHJcbiAgICBhLmRvd25sb2FkID0gYGJ6LWhvbWUtdGltZWxpbmUtJHtuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApfS5qc29uYDtcclxuICAgIGEuY2xpY2soKTtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IFVSTC5yZXZva2VPYmplY3RVUkwodXJsKSwgMTUwMCk7XHJcbiAgICBuZXcgTm90aWNlKGDlt7Llr7zlh7ogJHthY3Rpb25zLmxlbmd0aH0g5p2h5pe26Ze057q/6K6w5b2VYCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNvbmZpcm1DbGVhclRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xyXG4gICAgICB0aXRsZTogJ+a4heepuuaXtumXtOe6vycsXHJcbiAgICAgIGJvZHk6ICfkvJrmuIXmjonmnKzmnLrmiZPlvIDorrDlvZXvvIzlubbmiormraTliLvkuYvliY3nmoQgYnog6KGM5Li65rWB5LuO5pys6Z2i5p2/6ZqQ6JeP77yb5YWl5Y+j44CB6KGM5Li65rWB5Y6f5paH5Lu26YO95LiN5Y+X5b2x5ZON44CCJyxcclxuICAgICAgY3RhOiAn5riF56m66K6w5b2VJyxcclxuICAgICAgZGFuZ2VyOiB0cnVlLFxyXG4gICAgICBvbkNvbmZpcm06ICgpID0+IHtcclxuICAgICAgICB0aGlzLnBsdWdpbi5jbGVhclRpbWVsaW5lKCk7XHJcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgICAgfSxcclxuICAgIH0pLm9wZW4oKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5LqL5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVDbGljayhlOiBNb3VzZUV2ZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtbWRsLWNsb3NlXScpKSB7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgdGFiID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtdGFiXScpO1xyXG4gICAgaWYgKHRhYikge1xyXG4gICAgICB0aGlzLnNldFRhYiA9IHRhYi5kYXRhc2V0LnNldFRhYiB8fCAnZ2VuZXJhbCc7XHJcbiAgICAgIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSAwO1xyXG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzKCk7XHJcbiAgICAgIHRhYi5mb2N1cygpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCBhZGQgPSB0YXJnZXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWFkZC1hY3Rpb25dJyk7XHJcbiAgICBpZiAoYWRkKSB7XHJcbiAgICAgIGNvbnN0IHJvdyA9IGFkZC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtleV0nKTtcclxuICAgICAgY29uc3Qga2V5ID0gcm93Py5kYXRhc2V0LmFkZEtleSB8fCAnJztcclxuICAgICAgY29uc3QgY2FuZGlkYXRlID0ga2V5ID09PSAnY3VzdG9tJ1xyXG4gICAgICAgID8gdGhpcy5hZGRDdXN0b21cclxuICAgICAgICA6IHRoaXMuZmxhdENhbmRpZGF0ZXMoKS5maW5kKChjKSA9PiBjLmtleSA9PT0ga2V5KTtcclxuICAgICAgaWYgKHJvdyAmJiBjYW5kaWRhdGUpIHRoaXMuYWRkQ2FuZGlkYXRlKGNhbmRpZGF0ZSwgcm93KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgbWFuYWdlID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1vcGVuLXNldHRpbmdzXScpO1xyXG4gICAgaWYgKG1hbmFnZSkge1xyXG4gICAgICB0aGlzLm9wZW5TZXR0aW5ncyhtYW5hZ2UuZGF0YXNldC5vcGVuU2V0dGluZ3MgfHwgJ2VudHJpZXMnLCAnYWRkJywgeyBxdWlldDogdHJ1ZSB9KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1hZGQtb3Blbl0nKSkge1xyXG4gICAgICB0aGlzLm9wZW5BZGQoJ3NldHRpbmdzJywgeyBxdWlldDogdHJ1ZSB9KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1yZXBsYXktaGludF0nKSkge1xyXG4gICAgICB0aGlzLnJlcGxheUdyaXBIaW50KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtc3BsaXQtcmVzZXRdJykpIHtcclxuICAgICAgdGhpcy5wbHVnaW4ucmVzZXRTcGxpdCh0aGlzLmNvcHlJZCk7XHJcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtdGltZWxpbmUtZXhwb3J0XScpKSB7XHJcbiAgICAgIHRoaXMuZXhwb3J0VGltZWxpbmUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS10aW1lbGluZS1jbGVhcl0nKSkge1xyXG4gICAgICB0aGlzLmNvbmZpcm1DbGVhclRpbWVsaW5lKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IHNlZyA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXNlZ10nKTtcclxuICAgIGlmIChzZWcpIHtcclxuICAgICAgY29uc3Qga2V5ID0gc2VnLmRhdGFzZXQuc2V0U2VnIHx8ICcnO1xyXG4gICAgICBjb25zdCB2YWx1ZSA9IHNlZy5kYXRhc2V0LnZhbHVlIHx8ICcnO1xyXG4gICAgICBpZiAoa2V5ID09PSAnZm9ybScgJiYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJyB8fCB2YWx1ZSA9PT0gJ2xhc3QnKSkge1xyXG4gICAgICAgIHRoaXMucGx1Z2luLnNldERlZmF1bHRGb3JtKHZhbHVlKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ2RheXMnICYmICh2YWx1ZSA9PT0gJzcnIHx8IHZhbHVlID09PSAnMzAnIHx8IHZhbHVlID09PSAnOTAnKSkge1xyXG4gICAgICAgIHRoaXMucGx1Z2luLnNldFRpbWVsaW5lRGF5cyhOdW1iZXIodmFsdWUpIGFzIDcgfCAzMCB8IDkwKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ21vdGlvbicgJiYgKHZhbHVlID09PSAnZnVsbCcgfHwgdmFsdWUgPT09ICdsaXRlJyB8fCB2YWx1ZSA9PT0gJ29mZicpKSB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uc2V0TW90aW9uKHZhbHVlKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ3NpemUnICYmICh2YWx1ZSA9PT0gJzg0MCcgfHwgdmFsdWUgPT09ICc3MjAnIHx8IHZhbHVlID09PSAnbGFzdCcpKSB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uc2V0U2l6ZVByZXNldCh2YWx1ZSk7XHJcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOWGjeeci+S4gOasoeaLluWKqOW8leWvvO+8muWuv+S4u+S+p+aPkOS+myByZXBsYXlHcmlwSGludCgp77yb5ou/5LiN5Yiw5pe255WZ5Lqk5o6l77yM5LiN6Zi75aGe6K6+572u5bGCICovXHJcbiAgcHJpdmF0ZSByZXBsYXlHcmlwSGludCgpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5wbHVnaW4uY29waWVzLmdldCh0aGlzLmNvcHlJZCk7XHJcbiAgICBjb25zdCBob3N0ID0gcnQ/Lmhvc3QgYXMgdW5rbm93biBhcyB7IHJlcGxheUdyaXBIaW50PzogKCkgPT4gdm9pZCB9IHwgdW5kZWZpbmVkO1xyXG4gICAgaWYgKHR5cGVvZiBob3N0Py5yZXBsYXlHcmlwSGludCA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICBob3N0LnJlcGxheUdyaXBIaW50KCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBuZXcgTm90aWNlKCfmi5bliqjlvJXlr7zlvoXlrr/kuLvkvqfmjqXlhaUgcmVwbGF5R3JpcEhpbnQoKScpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVJbnB1dChlOiBFdmVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgaW5wdXQgPSBlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50O1xyXG4gICAgaWYgKCFpbnB1dC5tYXRjaGVzKCdbZGF0YS1hZGQtc2VhcmNoXScpKSByZXR1cm47XHJcbiAgICB0aGlzLmFkZFF1ZXJ5ID0gaW5wdXQudmFsdWU7XHJcbiAgICB0aGlzLmFkZFJlbmRlcmVkID0gMjA7XHJcbiAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xyXG4gICAgdGhpcy5zZWFyY2hEZWJvdW5jZWQoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlQ2hhbmdlKGU6IEV2ZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XHJcbiAgICBjb25zdCBrZXkgPSBpbnB1dC5kYXRhc2V0LnNldFRvZ2dsZTtcclxuICAgIGlmICgha2V5KSByZXR1cm47XHJcbiAgICBpZiAoa2V5ID09PSAnc2NyaXB0LWNvbmZpcm0nKSB7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldENvbmZpcm1TY3JpcHRzKGlucHV0LmNoZWNrZWQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAoa2V5ID09PSAnaG92ZXItZXhwYW5kJykge1xyXG4gICAgICB0aGlzLnBsdWdpbi5zZXRIb3ZlckV4cGFuZChpbnB1dC5jaGVja2VkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtleSA9PT0gJ3Jlc3RvcmUtZmxvYXQnKSB7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlc3RvcmVGbG9hdChpbnB1dC5jaGVja2VkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtleSA9PT0gJ3JlY29yZC10aW1lbGluZScpIHtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0UmVjb3JkVGltZWxpbmUoaW5wdXQuY2hlY2tlZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChrZXkgPT09ICdkZW5zaXR5Jykge1xyXG4gICAgICB0aGlzLnBsdWdpbi5zZXREZW5zaXR5KGlucHV0LmNoZWNrZWQgPyAnY29tZm9ydCcgOiAnbm9ybWFsJyk7XHJcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChrZXkuc3RhcnRzV2l0aCgnZW50cnk6JykpIHtcclxuICAgICAgY29uc3QgaWQgPSBrZXkuc2xpY2UoJ2VudHJ5OicubGVuZ3RoKTtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0Q29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBpZCwgIWlucHV0LmNoZWNrZWQpO1xyXG4gICAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcclxuICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgaWYgKGUua2V5ID09PSAnRXNjYXBlJykge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGUua2V5ICE9PSAnVGFiJykgcmV0dXJuO1xyXG4gICAgLy8g54Sm54K56Zm36Zix77yaVGFiIC8gU2hpZnQrVGFiIOWcqCBsYXllciDlhoXlvqrnjq/vvIzkuI3okL3liLDog4zmma8gT2JzaWRpYW5cclxuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5mb2N1c2FibGVJbkxheWVyKCk7XHJcbiAgICBpZiAoIWl0ZW1zLmxlbmd0aCkge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGFjdGl2ZSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgY29uc3QgaW5zaWRlID0gISFhY3RpdmUgJiYgdGhpcy5sYXllci5jb250YWlucyhhY3RpdmUpO1xyXG4gICAgY29uc3QgZmlyc3QgPSBpdGVtc1swXTtcclxuICAgIGNvbnN0IGxhc3QgPSBpdGVtc1tpdGVtcy5sZW5ndGggLSAxXTtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGNvbnN0IGlkeCA9IGFjdGl2ZSA/IGl0ZW1zLmluZGV4T2YoYWN0aXZlKSA6IC0xO1xyXG4gICAgaWYgKGUuc2hpZnRLZXkpIHtcclxuICAgICAgaWYgKCFpbnNpZGUgfHwgaWR4IDw9IDApIGxhc3QuZm9jdXMoKTtcclxuICAgICAgZWxzZSBpdGVtc1tpZHggLSAxXS5mb2N1cygpO1xyXG4gICAgfSBlbHNlIGlmICghaW5zaWRlIHx8IGlkeCA9PT0gaXRlbXMubGVuZ3RoIC0gMSkge1xyXG4gICAgICBmaXJzdC5mb2N1cygpO1xyXG4gICAgfSBlbHNlIGlmIChpZHggPCAwKSB7XHJcbiAgICAgIGZpcnN0LmZvY3VzKCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBpdGVtc1tpZHggKyAxXS5mb2N1cygpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog6K6+572u5bGC5Y6f5Zyw5pu05paw77ya5aSN55SoIGxheWVyIOS4jumBrue9qe+8jOWPquabv+aNoiBgLmJ6aG0tc2V0LXBhbmVgIOeahCBpbm5lckhUTUzvvIxcclxuICAgKiDkuI3mlbTnqpfph43mjILvvIjkuI3ph43mkq3lhaXlnLrjgIHkuI3nvKnmlL7vvInvvJvkv53nlZnmu5rliqjkvY3nva7vvIzph43nu5jlkI7mjIkga2V5IOaBouWkjeeEpueCueOAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgcmVuZGVyU2V0dGluZ3MocHJlc2VydmVTY3JvbGwgPSBmYWxzZSk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmxheWVyIHx8IHRoaXMubW9kZSAhPT0gJ3NldHRpbmdzJykgcmV0dXJuO1xyXG4gICAgY29uc3QgcGFuZSA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XHJcbiAgICBpZiAoIXBhbmUpIHtcclxuICAgICAgLy8g5YWc5bqV77yacGFuZSDkuKLlpLHmiY3mlbTnqpfmjaLvvIzlubbot7Pov4flhaXlnLpcclxuICAgICAgdGhpcy5tb3VudCh0aGlzLnNldHRpbmdzSFRNTCgpLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCB0b3AgPSBwcmVzZXJ2ZVNjcm9sbCA/IHBhbmUuc2Nyb2xsVG9wIDogMDtcclxuICAgIGNvbnN0IGZvY3VzS2V5ID0gdGhpcy5jYXB0dXJlRm9jdXNLZXkoKTtcclxuICAgIHBhbmUuaW5uZXJIVE1MID0gdGhpcy5zZXR0aW5nc1BhbmVIVE1MKCk7XHJcbiAgICB0aGlzLnN5bmNTZXRUYWJzKCk7XHJcbiAgICB0aGlzLmh5ZHJhdGVJY29ucyhwYW5lKTtcclxuICAgIHBhbmUuc2Nyb2xsVG9wID0gdG9wO1xyXG4gICAgdGhpcy5zZXR0aW5nc1Njcm9sbCA9IHRvcDtcclxuICAgIHRoaXMucmVzdG9yZUZvY3VzKGZvY3VzS2V5KTtcclxuICB9XHJcblxyXG4gIC8qKiDljp/lnLDmm7TmlrDlkI7lkIzmraXlt6bkvqflr7zoiKrnmoTpgInkuK3mgIHvvIjlr7zoiKrmjInpkq7mnKzouqvkuI3ph43nu5jvvIkgKi9cclxuICBwcml2YXRlIHN5bmNTZXRUYWJzKCk6IHZvaWQge1xyXG4gICAgdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC10YWJdJykuZm9yRWFjaCgoYnRuKSA9PiB7XHJcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLWlzLW9uJywgYnRuLmRhdGFzZXQuc2V0VGFiID09PSB0aGlzLnNldFRhYik7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDnu5npnaLmnb8v6K6+572u6aG15aSN55So77ya5oqK6K6+572u5bGC5rua5Yqo5L2N572u55WZ5L2PICovXHJcbiAgcHJpdmF0ZSBjYXB0dXJlU2V0dGluZ3NTY3JvbGwoKTogdm9pZCB7XHJcbiAgICBjb25zdCBwYW5lID0gdGhpcy5sYXllcj8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1wYW5lJyk7XHJcbiAgICBpZiAocGFuZSkgdGhpcy5zZXR0aW5nc1Njcm9sbCA9IHBhbmUuc2Nyb2xsVG9wO1xyXG4gIH1cclxufVxyXG4iLCAiLyoqXG4gKiDpgJrnlKjnoa7orqTnqpfvvJrmiafooYzlupPlhoXohJrmnKzliY3nmoTmnIDlkI7kuIDpgZPpl7jjgIJcbiAqL1xuaW1wb3J0IHsgQXBwLCBNb2RhbCB9IGZyb20gJ29ic2lkaWFuJztcblxuZXhwb3J0IGludGVyZmFjZSBDb25maXJtT3B0aW9ucyB7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgY3RhPzogc3RyaW5nO1xuICBjYW5jZWw/OiBzdHJpbmc7XG4gIGRhbmdlcj86IGJvb2xlYW47XG4gIG9uQ29uZmlybTogKCkgPT4gdm9pZDtcbiAgb25DYW5jZWw/OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgQ29uZmlybU1vZGFsIGV4dGVuZHMgTW9kYWwge1xuICBwcml2YXRlIG9wdHM6IENvbmZpcm1PcHRpb25zO1xuICBwcml2YXRlIHNldHRsZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb3B0czogQ29uZmlybU9wdGlvbnMpIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMub3B0cyA9IG9wdHM7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwsIHRpdGxlRWwgfSA9IHRoaXM7XG4gICAgLyog57q45oSf5by55bGC5pivIGZpeGVkIHotaW5kZXggOTk577yb56Gu6K6k56qX5b+F6aG75YaN6auY5LiA5qGj77yM5ZCm5YiZ5Lya6KKr6K6+572u5Y2h5a6M5pW055uW5L2PICovXG4gICAgdGhpcy5jb250YWluZXJFbC5hZGRDbGFzcygnYnotaG9tZS1jb25maXJtLWNvbnRhaW5lcicpO1xuICAgIHRoaXMubW9kYWxFbC5hZGRDbGFzcygnYnotaG9tZS1jb25maXJtLW1vZGFsJyk7XG4gICAgdGl0bGVFbC5zZXRUZXh0KHRoaXMub3B0cy50aXRsZSk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0nKTtcbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6IHRoaXMub3B0cy5ib2R5IH0pO1xuXG4gICAgY29uc3QgYmFyID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtY29uZmlybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBiYXIuY3JlYXRlRWwoJ2J1dHRvbicsIHsgdGV4dDogdGhpcy5vcHRzLmNhbmNlbCB8fCAn5Y+W5raIJyB9KTtcbiAgICBjYW5jZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldHRsZWQgPSB0cnVlO1xuICAgICAgdGhpcy5vcHRzLm9uQ2FuY2VsPy4oKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9KTtcbiAgICBjb25zdCBvayA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywge1xuICAgICAgdGV4dDogdGhpcy5vcHRzLmN0YSB8fCAn56Gu5a6aJyxcbiAgICAgIGNsczogdGhpcy5vcHRzLmRhbmdlciA/ICdtb2Qtd2FybmluZycgOiAnbW9kLWN0YScsXG4gICAgfSk7XG4gICAgb2suYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldHRsZWQgPSB0cnVlO1xuICAgICAgdGhpcy5vcHRzLm9uQ29uZmlybSgpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIGlmICghdGhpcy5zZXR0bGVkKSB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDlhoXlrrnlhaXlj6PnmoTnsbvlnovlpJbop4LvvJrmlofku7blkI7nvIAg4oaSIOexu+WeiyAvIOWbvuaghyAvIOminOiJsiAvIOihjOWwvueBsOWtl+OAglxuICog6L+Z6YeM5Y+q5YGa57qv5Ye95pWw77yM5LiN56KwIE9ic2lkaWFuIEFQSe+8jOaWueS+v+mdouadv+WSjOiuvue9rumhteWFseeUqOOAglxuICovXG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5LCBFbnRyeVRhcmdldCwgRW50cnlUYXJnZXRLaW5kIH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5cbmV4cG9ydCBjb25zdCBUQVJHRVRfTEFCRUw6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICflkb3ku6QnLFxuICBub3RlOiAn56yU6K6wJyxcbiAgZmlsZTogJ+aWh+S7ticsXG4gIGltYWdlOiAn5Zu+54mHJyxcbiAgdmlkZW86ICfop4bpopEnLFxuICBhdWRpbzogJ+mfs+mikScsXG4gIGxpbms6ICfpk77mjqUnLFxuICBzY3JpcHQ6ICfohJrmnKwnLFxufTtcblxuLyoqIGx1Y2lkZSDlm77moIfvvJtPYnNpZGlhbiDlhoXnva7lm77moIfpm4bph4zpg73mib7lvpfliLAgKi9cbmV4cG9ydCBjb25zdCBUQVJHRVRfSUNPTjogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJ3Rlcm1pbmFsJyxcbiAgbm90ZTogJ2ZpbGUtdGV4dCcsXG4gIGZpbGU6ICdmaWxlJyxcbiAgaW1hZ2U6ICdpbWFnZScsXG4gIHZpZGVvOiAndmlkZW8nLFxuICBhdWRpbzogJ211c2ljJyxcbiAgbGluazogJ2xpbmsnLFxuICBzY3JpcHQ6ICdzcXVhcmUtdGVybWluYWwnLFxufTtcblxuLyoqIOS4jiBieiDpppbpobXln5/oibLlkIzkuIDlpZfmmI7luqbvvIzlhoXlrrnnsbvlnovnlKjkvY7ppbHlkoznmoTljLrliIboibIgKi9cbmV4cG9ydCBjb25zdCBUQVJHRVRfQ09MT1I6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICcjN2M2ZWU2JyxcbiAgbm90ZTogJyNjMDhhM2UnLFxuICBmaWxlOiAnIzhhOGY5OScsXG4gIGltYWdlOiAnIzJmOWU1ZicsXG4gIHZpZGVvOiAnI2MyNTU1NScsXG4gIGF1ZGlvOiAnIzNkN2JkNicsXG4gIGxpbms6ICcjM2Q3YmQ2JyxcbiAgc2NyaXB0OiAnI2EzM2QyYScsXG59O1xuXG5jb25zdCBJTUFHRV9FWFQgPSBuZXcgU2V0KFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICd3ZWJwJywgJ2F2aWYnLCAnYm1wJywgJ3N2ZyddKTtcbmNvbnN0IFZJREVPX0VYVCA9IG5ldyBTZXQoWydtcDQnLCAnd2VibScsICdtb3YnLCAnbWt2JywgJ2F2aScsICdtNHYnXSk7XG5jb25zdCBBVURJT19FWFQgPSBuZXcgU2V0KFsnbXAzJywgJ3dhdicsICdtNGEnLCAnZmxhYycsICdvZ2cnLCAnYWFjJ10pO1xuY29uc3QgU0NSSVBUX0VYVCA9IG5ldyBTZXQoWydqcyddKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGV4dE9mKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJhc2UgPSBwYXRoLnNwbGl0KCcvJykucG9wKCkgfHwgJyc7XG4gIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcbiAgcmV0dXJuIGRvdCA+PSAwID8gYmFzZS5zbGljZShkb3QgKyAxKS50b0xvd2VyQ2FzZSgpIDogJyc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpbmZlclRhcmdldEtpbmQocGF0aDogc3RyaW5nKTogRW50cnlUYXJnZXRLaW5kIHtcbiAgY29uc3QgZXh0ID0gZXh0T2YocGF0aCk7XG4gIGlmIChleHQgPT09ICdtZCcgfHwgZXh0ID09PSAnbWFya2Rvd24nKSByZXR1cm4gJ25vdGUnO1xuICBpZiAoSU1BR0VfRVhULmhhcyhleHQpKSByZXR1cm4gJ2ltYWdlJztcbiAgaWYgKFZJREVPX0VYVC5oYXMoZXh0KSkgcmV0dXJuICd2aWRlbyc7XG4gIGlmIChBVURJT19FWFQuaGFzKGV4dCkpIHJldHVybiAnYXVkaW8nO1xuICBpZiAoU0NSSVBUX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdzY3JpcHQnO1xuICByZXR1cm4gJ2ZpbGUnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdGFyZ2V0T2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogRW50cnlUYXJnZXQgfCBudWxsIHtcbiAgaWYgKGVudHJ5LnRhcmdldCkgcmV0dXJuIGVudHJ5LnRhcmdldDtcbiAgaWYgKGVudHJ5LmNvbW1hbmQpIHJldHVybiB7IGtpbmQ6ICdjb21tYW5kJywgY29tbWFuZDogZW50cnkuY29tbWFuZCB9O1xuICByZXR1cm4gbnVsbDtcbn1cblxuLyoqIOihjOWwvueBsOWtl++8muWGheWuueWFpeWPo+agh+exu+Wei++8m+WRveS7pOWFpeWPo+S4jeagh++8iOWRveS7pOWQjeW3sue7j+ivtOaYjueUqOmAlO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJhZGdlT2ZUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICBpZiAoIXRhcmdldCkgcmV0dXJuICcnO1xuICByZXR1cm4gVEFSR0VUX0xBQkVMW3RhcmdldC5raW5kXTtcbn1cblxuLyoqIOWFpeWPo+m7mOiupOWbvuagh++8m+eUqOaIt+ayoeaMh+WumuaXtuaMieebruagh+exu+Wei+e7mSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGljb25PZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBpZiAoZW50cnkuaWNvbiAmJiBlbnRyeS5pY29uICE9PSAnYm94JykgcmV0dXJuIGVudHJ5Lmljb247XG4gIGNvbnN0IHRhcmdldCA9IGVudHJ5LnRhcmdldDtcbiAgcmV0dXJuIHRhcmdldCA/IFRBUkdFVF9JQ09OW3RhcmdldC5raW5kXSA6ICdib3gnO1xufVxuXG4vKiog5YWl5Y+j6buY6K6k6aKc6Imy77yb55So5oi35rKh5oyH5a6a5pe25oyJ55uu5qCH57G75Z6L57uZICovXG5leHBvcnQgZnVuY3Rpb24gY29sb3JPZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICBpZiAoZW50cnkuY29sb3IpIHJldHVybiBlbnRyeS5jb2xvcjtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICByZXR1cm4gdGFyZ2V0ID8gVEFSR0VUX0NPTE9SW3RhcmdldC5raW5kXSA6IHVuZGVmaW5lZDtcbn1cblxuLyoqIOS7juS4gOadoeW6k+WGhei3r+W+hOeUn+aIkOWFpeWPo+m7mOiupOWQje+8muWOu+aJqeWxleWQje+8jOWPluaWh+S7tuWQjSAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5hbWVGcm9tUGF0aChwYXRoOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBiYXNlID0gcGF0aC5zcGxpdCgnLycpLnBvcCgpIHx8IHBhdGg7XG4gIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcbiAgcmV0dXJuIGRvdCA+IDAgPyBiYXNlLnNsaWNlKDAsIGRvdCkgOiBiYXNlO1xufVxuXG4vKiog5aSW6YOo6ZO+5o6l5Y+q5pS+6KGMIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0b++8jOmBv+WFjeaKiiBmaWxlOi8vIOS5i+exu+Whnui/m+mdouadvyAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2FmZUV4dGVybmFsVXJsKHVybDogc3RyaW5nKTogYm9vbGVhbiB7XG4gIHJldHVybiAvXihodHRwcz86fG9ic2lkaWFuOnxtYWlsdG86KS9pLnRlc3QodXJsLnRyaW0oKSk7XG59XG4iLCAiLyoqXHJcbiAqIOW6k+WGhee0ouW8le+8muS4gOasoeaJq+aPj++8jOS5i+WQjuWPquafpeWGheWtmOOAglxyXG4gKlxyXG4gKiDlpZHnuqbvvIgyMDI2LTEyLTA3IOWGu+e7k++8jOeVjOmdouS+p+WPquaMiei/meS4quetvuWQjeiwg+eUqO+8ie+8mlxyXG4gKiAgIGNvbnN0IGlkeCA9IG5ldyBWYXVsdEluZGV4KGFwcCk7XHJcbiAqICAgaWR4LmJ1aWxkKCkgICAgICAgIC8vIOmmluasoeaJq+aPj++8m+W3suaciee0ouW8leS4lOacque9ruiEj+aXtiBPKDEpIOi/lOWbnuadoeebruaVsFxyXG4gKiAgIGlkeC5pbnZhbGlkYXRlKCkgICAvLyDlupPlj5jmm7Tml7bnva7ohI/vvIzkuIvmrKEgYnVpbGQvc2VhcmNoIOmHjeW7ulxyXG4gKiAgIGlkeC5zZWFyY2gocSwgNTApICAvLyDov5Tlm57mjInliIbmlbDpmY3luo/nmoTlkb3kuK3vvIzmnIDlpJogbGltaXQg5p2hXHJcbiAqICAgaWR4LmJ5UGF0aChwKSAvIGlkeC5ieU5hbWUobilcclxuICpcclxuICog6K6+6K6h57qm5p2f77yaXHJcbiAqIC0g5p6E6YCg5YWl5Y+C5Y+q6KaB5rGC5pyA5bCP57uT5p6E5YyW5o6l5Y+jIGdldEZpbGVzKCnvvIzkuI3nm7TmjqXkvp3otZYgT2JzaWRpYW4gQXBwIOi/kOihjOaXtu+8m1xyXG4gKiAgIE9ic2lkaWFuIEFwcCDnu5PmnoTkuIrmu6HotrPvvIhhcHAudmF1bHQuZ2V0RmlsZXMoKe+8ie+8jOWPr+ebtOaOpeS8oOWFpeiAjOS4jeaKpemUmeOAglxyXG4gKiAtIOavj+evh+WPquWtmOS4gOasoSB7IHBhdGgsIG5hbWUsIGRpciwgZXh0LCBraW5kLCBtdGltZSB977yM5LiN5YGaIHBlci1rZXlzdHJva2Ug55qE5bqT6K6/6Zeu44CCXHJcbiAqIC0gc2VhcmNoIOWPquivu+WGheWtmOaVsOe7hO+8jOaXoCBET03jgIHml6DmoLzlvI/ljJbjgIJcclxuICogLSDop4bpopEv6Z+z6aKRL+WbvueJh+aMieaJqeWxleWQjeWIpOWumu+8jOS4jemineWkluaJq+ebmOOAglxyXG4gKi9cclxuXHJcbmV4cG9ydCB0eXBlIEluZGV4S2luZCA9ICdub3RlJyB8ICdpbWFnZScgfCAndmlkZW8nIHwgJ2F1ZGlvJyB8ICdwZGYnIHwgJ3NjcmlwdCcgfCAnZmlsZSc7XHJcblxyXG5leHBvcnQgaW50ZXJmYWNlIEluZGV4RW50cnkge1xyXG4gIHBhdGg6IHN0cmluZztcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgZGlyOiBzdHJpbmc7XHJcbiAgZXh0OiBzdHJpbmc7XHJcbiAga2luZDogSW5kZXhLaW5kO1xyXG4gIG10aW1lOiBudW1iZXI7XHJcbn1cclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgU2VhcmNoSGl0IHtcclxuICBlbnRyeTogSW5kZXhFbnRyeTtcclxuICBzY29yZTogbnVtYmVyO1xyXG59XHJcblxyXG4vKiog5pyA5bCP5paH5Lu257uT5p6E77ya5LiOIE9ic2lkaWFuIFRGaWxlIOe7k+aehOWFvOWuue+8jHN0YXQg5Y+v57y655yB44CCICovXHJcbmV4cG9ydCBpbnRlcmZhY2UgSW5kZXhGaWxlU3RhdCB7XHJcbiAgbXRpbWU/OiBudW1iZXI7XHJcbn1cclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgSW5kZXhGaWxlIHtcclxuICBwYXRoOiBzdHJpbmc7XHJcbiAgc3RhdD86IEluZGV4RmlsZVN0YXQ7XHJcbn1cclxuXHJcbi8qKiDmnIDlsI/mlbDmja7mupDvvJrlj6rpnIDopoHog73liJflh7rmlofku7bjgIIgKi9cclxuZXhwb3J0IGludGVyZmFjZSBJbmRleFNvdXJjZSB7XHJcbiAgZ2V0RmlsZXMoKTogSW5kZXhGaWxlW107XHJcbn1cclxuXHJcbi8qKlxyXG4gKiDmnoTpgKDlhaXlj4LvvJpPYnNpZGlhbiBBcHDvvIjlj5YgYXBwLnZhdWx0LmdldEZpbGVzKCnvvInmiJbnm7TmjqXlrp7njrAgZ2V0RmlsZXMoKSDnmoTlr7nosaHjgIJcclxuICog57G75Z6L5Li657uT5p6E5YyW5o6l5Y+j77yM5LiNIGltcG9ydCBvYnNpZGlhbiDov5DooYzml7bnsbvlnovjgIJcclxuICovXHJcbmV4cG9ydCB0eXBlIEluZGV4SG9zdCA9IHsgdmF1bHQ6IEluZGV4U291cmNlIH0gfCBJbmRleFNvdXJjZTtcclxuXHJcbmNvbnN0IEtJTkRfQllfRVhUOiBSZWNvcmQ8c3RyaW5nLCBJbmRleEtpbmQ+ID0ge1xyXG4gIG1kOiAnbm90ZScsIG1hcmtkb3duOiAnbm90ZScsIGNhbnZhczogJ25vdGUnLFxyXG4gIHBuZzogJ2ltYWdlJywganBnOiAnaW1hZ2UnLCBqcGVnOiAnaW1hZ2UnLCBnaWY6ICdpbWFnZScsIHdlYnA6ICdpbWFnZScsIHN2ZzogJ2ltYWdlJywgYm1wOiAnaW1hZ2UnLCBhdmlmOiAnaW1hZ2UnLFxyXG4gIG1wNDogJ3ZpZGVvJywgbW92OiAndmlkZW8nLCBta3Y6ICd2aWRlbycsIHdlYm06ICd2aWRlbycsIGF2aTogJ3ZpZGVvJywgbTR2OiAndmlkZW8nLCBmbHY6ICd2aWRlbycsIHdtdjogJ3ZpZGVvJyxcclxuICBtcDM6ICdhdWRpbycsIHdhdjogJ2F1ZGlvJywgbTRhOiAnYXVkaW8nLCBmbGFjOiAnYXVkaW8nLCBvZ2c6ICdhdWRpbycsIGFhYzogJ2F1ZGlvJyxcclxuICBwZGY6ICdwZGYnLFxyXG4gIGpzOiAnc2NyaXB0JyxcclxufTtcclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBraW5kT2ZFeHQoZXh0OiBzdHJpbmcpOiBJbmRleEtpbmQge1xyXG4gIHJldHVybiBLSU5EX0JZX0VYVFtleHQudG9Mb3dlckNhc2UoKV0gfHwgJ2ZpbGUnO1xyXG59XHJcblxyXG5mdW5jdGlvbiBzcGxpdFBhdGgocGF0aDogc3RyaW5nKTogeyBkaXI6IHN0cmluZzsgbmFtZTogc3RyaW5nOyBleHQ6IHN0cmluZzsgYmFzZTogc3RyaW5nIH0ge1xyXG4gIGNvbnN0IHNsYXNoID0gcGF0aC5sYXN0SW5kZXhPZignLycpO1xyXG4gIGNvbnN0IGRpciA9IHNsYXNoID49IDAgPyBwYXRoLnNsaWNlKDAsIHNsYXNoKSA6ICcnO1xyXG4gIGNvbnN0IG5hbWUgPSBzbGFzaCA+PSAwID8gcGF0aC5zbGljZShzbGFzaCArIDEpIDogcGF0aDtcclxuICBjb25zdCBkb3QgPSBuYW1lLmxhc3RJbmRleE9mKCcuJyk7XHJcbiAgY29uc3QgZXh0ID0gZG90ID4gMCA/IG5hbWUuc2xpY2UoZG90ICsgMSkudG9Mb3dlckNhc2UoKSA6ICcnO1xyXG4gIGNvbnN0IGJhc2UgPSBkb3QgPiAwID8gbmFtZS5zbGljZSgwLCBkb3QpIDogbmFtZTtcclxuICByZXR1cm4geyBkaXIsIG5hbWUsIGV4dCwgYmFzZSB9O1xyXG59XHJcblxyXG5pbnRlcmZhY2UgSW50ZXJuYWxIaXQge1xyXG4gIGVudHJ5OiBJbmRleEVudHJ5O1xyXG4gIHNjb3JlOiBudW1iZXI7XHJcbiAgdGllcjogbnVtYmVyO1xyXG4gIG5hbWVMZW46IG51bWJlcjtcclxuICBkZXB0aDogbnVtYmVyO1xyXG4gIHBhdGhMZW46IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IGNsYXNzIFZhdWx0SW5kZXgge1xyXG4gIHByaXZhdGUgc291cmNlOiBJbmRleFNvdXJjZTtcclxuICBwcml2YXRlIGVudHJpZXM6IEluZGV4RW50cnlbXSA9IFtdO1xyXG4gIHByaXZhdGUgbmFtZUxvd2VyOiBzdHJpbmdbXSA9IFtdO1xyXG4gIHByaXZhdGUgcGF0aExvd2VyOiBzdHJpbmdbXSA9IFtdO1xyXG4gIHByaXZhdGUgcGF0aERlcHRoOiBudW1iZXJbXSA9IFtdO1xyXG4gIHByaXZhdGUgYnlQYXRoTWFwID0gbmV3IE1hcDxzdHJpbmcsIEluZGV4RW50cnk+KCk7XHJcbiAgcHJpdmF0ZSBieU5hbWVNYXAgPSBuZXcgTWFwPHN0cmluZywgSW5kZXhFbnRyeT4oKTtcclxuICBwcml2YXRlIGJ5QmFzZU5hbWVNYXAgPSBuZXcgTWFwPHN0cmluZywgSW5kZXhFbnRyeT4oKTtcclxuICBwcml2YXRlIGJ1aWx0ID0gZmFsc2U7XHJcbiAgcHJpdmF0ZSBkaXJ0eSA9IGZhbHNlO1xyXG5cclxuICBjb25zdHJ1Y3Rvcihob3N0OiBJbmRleEhvc3QpIHtcclxuICAgIHRoaXMuc291cmNlID0gJ3ZhdWx0JyBpbiBob3N0ID8gaG9zdC52YXVsdCA6IGhvc3Q7XHJcbiAgfVxyXG5cclxuICBnZXQgc2l6ZSgpOiBudW1iZXIge1xyXG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5sZW5ndGg7XHJcbiAgfVxyXG5cclxuICBnZXQgaXNCdWlsdCgpOiBib29sZWFuIHtcclxuICAgIHJldHVybiB0aGlzLmJ1aWx0O1xyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog5omr5o+P5bu657Si5byV44CC5bey5p6E5bu65LiU5pyq572u6ISP5pe255u05o6l6L+U5Zue5p2h55uu5pWw77yITygxKe+8ie+8m1xyXG4gICAqIGZvcmNlID0gdHJ1ZSDlvLrliLbph43lu7rjgIJcclxuICAgKi9cclxuICBidWlsZChmb3JjZSA9IGZhbHNlKTogbnVtYmVyIHtcclxuICAgIGlmICh0aGlzLmJ1aWx0ICYmICFmb3JjZSAmJiAhdGhpcy5kaXJ0eSkgcmV0dXJuIHRoaXMuZW50cmllcy5sZW5ndGg7XHJcblxyXG4gICAgY29uc3QgZmlsZXMgPSB0aGlzLnNvdXJjZS5nZXRGaWxlcygpO1xyXG4gICAgY29uc3QgY291bnQgPSBmaWxlcy5sZW5ndGg7XHJcbiAgICBjb25zdCBlbnRyaWVzOiBJbmRleEVudHJ5W10gPSBuZXcgQXJyYXkoY291bnQpO1xyXG4gICAgY29uc3QgbmFtZUxvd2VyID0gbmV3IEFycmF5PHN0cmluZz4oY291bnQpO1xyXG4gICAgY29uc3QgcGF0aExvd2VyID0gbmV3IEFycmF5PHN0cmluZz4oY291bnQpO1xyXG4gICAgY29uc3QgcGF0aERlcHRoID0gbmV3IEFycmF5PG51bWJlcj4oY291bnQpO1xyXG4gICAgY29uc3QgYnlQYXRoTWFwID0gbmV3IE1hcDxzdHJpbmcsIEluZGV4RW50cnk+KCk7XHJcbiAgICBjb25zdCBieU5hbWVNYXAgPSBuZXcgTWFwPHN0cmluZywgSW5kZXhFbnRyeT4oKTtcclxuICAgIGNvbnN0IGJ5QmFzZU5hbWVNYXAgPSBuZXcgTWFwPHN0cmluZywgSW5kZXhFbnRyeT4oKTtcclxuXHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcclxuICAgICAgY29uc3QgZiA9IGZpbGVzW2ldO1xyXG4gICAgICBjb25zdCB7IGRpciwgbmFtZSwgZXh0LCBiYXNlIH0gPSBzcGxpdFBhdGgoZi5wYXRoKTtcclxuICAgICAgY29uc3QgZW50cnk6IEluZGV4RW50cnkgPSB7XHJcbiAgICAgICAgcGF0aDogZi5wYXRoLFxyXG4gICAgICAgIG5hbWUsXHJcbiAgICAgICAgZGlyLFxyXG4gICAgICAgIGV4dCxcclxuICAgICAgICBraW5kOiBraW5kT2ZFeHQoZXh0KSxcclxuICAgICAgICBtdGltZTogZi5zdGF0Py5tdGltZSB8fCAwLFxyXG4gICAgICB9O1xyXG4gICAgICBlbnRyaWVzW2ldID0gZW50cnk7XHJcbiAgICAgIG5hbWVMb3dlcltpXSA9IG5hbWUudG9Mb3dlckNhc2UoKTtcclxuICAgICAgcGF0aExvd2VyW2ldID0gZi5wYXRoLnRvTG93ZXJDYXNlKCk7XHJcbiAgICAgIHBhdGhEZXB0aFtpXSA9IGRpciA9PT0gJycgPyAwIDogZGlyLnNwbGl0KCcvJykubGVuZ3RoO1xyXG4gICAgICBieVBhdGhNYXAuc2V0KGVudHJ5LnBhdGgsIGVudHJ5KTtcclxuICAgICAgY29uc3QgbmFtZUtleSA9IG5hbWVMb3dlcltpXTtcclxuICAgICAgaWYgKCFieU5hbWVNYXAuaGFzKG5hbWVLZXkpKSBieU5hbWVNYXAuc2V0KG5hbWVLZXksIGVudHJ5KTtcclxuICAgICAgY29uc3QgYmFzZUtleSA9IGJhc2UudG9Mb3dlckNhc2UoKTtcclxuICAgICAgaWYgKCFieUJhc2VOYW1lTWFwLmhhcyhiYXNlS2V5KSkgYnlCYXNlTmFtZU1hcC5zZXQoYmFzZUtleSwgZW50cnkpO1xyXG4gICAgfVxyXG5cclxuICAgIHRoaXMuZW50cmllcyA9IGVudHJpZXM7XHJcbiAgICB0aGlzLm5hbWVMb3dlciA9IG5hbWVMb3dlcjtcclxuICAgIHRoaXMucGF0aExvd2VyID0gcGF0aExvd2VyO1xyXG4gICAgdGhpcy5wYXRoRGVwdGggPSBwYXRoRGVwdGg7XHJcbiAgICB0aGlzLmJ5UGF0aE1hcCA9IGJ5UGF0aE1hcDtcclxuICAgIHRoaXMuYnlOYW1lTWFwID0gYnlOYW1lTWFwO1xyXG4gICAgdGhpcy5ieUJhc2VOYW1lTWFwID0gYnlCYXNlTmFtZU1hcDtcclxuICAgIHRoaXMuYnVpbHQgPSB0cnVlO1xyXG4gICAgdGhpcy5kaXJ0eSA9IGZhbHNlO1xyXG4gICAgcmV0dXJuIGNvdW50O1xyXG4gIH1cclxuXHJcbiAgLyoqIOW6k+WPkeeUnyBjcmVhdGUvZGVsZXRlL3JlbmFtZSDlkI7nva7ohI/vvJvkuIvmrKEgYnVpbGQvc2VhcmNoIOiHquWKqOmHjeW7uuOAgiAqL1xyXG4gIGludmFsaWRhdGUoKTogdm9pZCB7XHJcbiAgICB0aGlzLmRpcnR5ID0gdHJ1ZTtcclxuICAgIHRoaXMuYnVpbHQgPSBmYWxzZTtcclxuICB9XHJcblxyXG4gIGJ5UGF0aChwYXRoOiBzdHJpbmcpOiBJbmRleEVudHJ5IHwgbnVsbCB7XHJcbiAgICB0aGlzLmJ1aWxkKCk7XHJcbiAgICByZXR1cm4gdGhpcy5ieVBhdGhNYXAuZ2V0KHBhdGgpIHx8IG51bGw7XHJcbiAgfVxyXG5cclxuICBieU5hbWUobmFtZTogc3RyaW5nKTogSW5kZXhFbnRyeSB8IG51bGwge1xyXG4gICAgdGhpcy5idWlsZCgpO1xyXG4gICAgY29uc3QgcSA9IG5hbWUudHJpbSgpLnRvTG93ZXJDYXNlKCk7XHJcbiAgICBpZiAoIXEpIHJldHVybiBudWxsO1xyXG4gICAgLy8g5YWI5oyJ5a6M5pW05paH5Lu25ZCN77yI5ZCr5omp5bGV5ZCN77yJ77yM5YaN5oyJ5Y675o6J5omp5bGV5ZCN55qE5Z+656GA5ZCN6K6k44CCXHJcbiAgICByZXR1cm4gdGhpcy5ieU5hbWVNYXAuZ2V0KHEpIHx8IHRoaXMuYnlCYXNlTmFtZU1hcC5nZXQocSkgfHwgbnVsbDtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOWGheWtmOaQnOe0ouOAguepuuafpeivoui/lOWbnuepuuaVsOe7hO+8iOeVjOmdouiHquihjOWGs+WumuepuuaAgeaWh+ahiO+8ieOAglxyXG4gICAqIOS8mOWFiOe6p++8muWQjeensOWJjee8gCA+IOWQjeensOWMheWQqyA+IOi3r+W+hOWMheWQq++8m+WQjOaho+WGheefreWQjeS8mOWFiO+8jFxyXG4gICAqIOWQjOWQjeWkmuaWh+S7tuaMiei3r+W+hOWxgue6p+a1hea3se+8iOWxgue6p+WwkeWcqOWJje+8ieOAgei3r+W+hOmVv+efreaOkuW6j+OAglxyXG4gICAqL1xyXG4gIHNlYXJjaChxdWVyeTogc3RyaW5nLCBsaW1pdCA9IDUwKTogU2VhcmNoSGl0W10ge1xyXG4gICAgdGhpcy5idWlsZCgpO1xyXG4gICAgY29uc3QgcSA9IHF1ZXJ5LnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgaWYgKCFxKSByZXR1cm4gW107XHJcblxyXG4gICAgY29uc3QgbiA9IHRoaXMuZW50cmllcy5sZW5ndGg7XHJcbiAgICBjb25zdCBoaXRzOiBJbnRlcm5hbEhpdFtdID0gW107XHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xyXG4gICAgICBjb25zdCBubCA9IHRoaXMubmFtZUxvd2VyW2ldO1xyXG4gICAgICBsZXQgdGllciA9IDA7XHJcbiAgICAgIGNvbnN0IGF0TmFtZSA9IG5sLmluZGV4T2YocSk7XHJcbiAgICAgIGlmIChhdE5hbWUgPT09IDApIHRpZXIgPSAzO1xyXG4gICAgICBlbHNlIGlmIChhdE5hbWUgPiAwKSB0aWVyID0gMjtcclxuICAgICAgZWxzZSBpZiAodGhpcy5wYXRoTG93ZXJbaV0uaW5kZXhPZihxKSA+PSAwKSB0aWVyID0gMTtcclxuICAgICAgaWYgKHRpZXIgPT09IDApIGNvbnRpbnVlO1xyXG5cclxuICAgICAgY29uc3QgZSA9IHRoaXMuZW50cmllc1tpXTtcclxuICAgICAgaGl0cy5wdXNoKHtcclxuICAgICAgICBlbnRyeTogZSxcclxuICAgICAgICBzY29yZTogdGllciAqIDEwMCxcclxuICAgICAgICB0aWVyLFxyXG4gICAgICAgIG5hbWVMZW46IGUubmFtZS5sZW5ndGgsXHJcbiAgICAgICAgZGVwdGg6IHRoaXMucGF0aERlcHRoW2ldLFxyXG4gICAgICAgIHBhdGhMZW46IGUucGF0aC5sZW5ndGgsXHJcbiAgICAgIH0pO1xyXG4gICAgfVxyXG5cclxuICAgIGhpdHMuc29ydCgoYSwgYikgPT5cclxuICAgICAgYi50aWVyIC0gYS50aWVyIHx8XHJcbiAgICAgIGEubmFtZUxlbiAtIGIubmFtZUxlbiB8fFxyXG4gICAgICBhLmRlcHRoIC0gYi5kZXB0aCB8fFxyXG4gICAgICBhLnBhdGhMZW4gLSBiLnBhdGhMZW4gfHxcclxuICAgICAgYS5lbnRyeS5wYXRoLmxvY2FsZUNvbXBhcmUoYi5lbnRyeS5wYXRoKSxcclxuICAgICk7XHJcblxyXG4gICAgY29uc3QgbGltID0gbGltaXQgPiAwID8gbGltaXQgOiBoaXRzLmxlbmd0aDtcclxuICAgIHJldHVybiBoaXRzLnNsaWNlKDAsIGxpbSkubWFwKGggPT4gKHsgZW50cnk6IGguZW50cnksIHNjb3JlOiBoLnNjb3JlIH0pKTtcclxuICB9XHJcbn1cclxuXHJcbi8qKiDpgJrnlKjpmLLmipbvvJvlrprml7blmajotbDlhajlsYAgc2V0VGltZW91dO+8jOS4jee7keatuyB3aW5kb3fjgIIgKi9cclxuZXhwb3J0IGZ1bmN0aW9uIGRlYm91bmNlPFQgZXh0ZW5kcyAoLi4uYXJnczogbmV2ZXJbXSkgPT4gdm9pZD4oZm46IFQsIG1zOiBudW1iZXIpOiBUICYgeyBjYW5jZWwoKTogdm9pZCB9IHtcclxuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgdW5kZWZpbmVkO1xyXG4gIGNvbnN0IGNsZWFyID0gKCkgPT4ge1xyXG4gICAgaWYgKHRpbWVyICE9PSB1bmRlZmluZWQpIHtcclxuICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcclxuICAgICAgdGltZXIgPSB1bmRlZmluZWQ7XHJcbiAgICB9XHJcbiAgfTtcclxuICBjb25zdCB3cmFwcGVkID0gKCguLi5hcmdzOiBuZXZlcltdKSA9PiB7XHJcbiAgICBjbGVhcigpO1xyXG4gICAgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgdGltZXIgPSB1bmRlZmluZWQ7XHJcbiAgICAgIGZuKC4uLmFyZ3MpO1xyXG4gICAgfSwgbXMpO1xyXG4gIH0pIGFzIFQgJiB7IGNhbmNlbCgpOiB2b2lkIH07XHJcbiAgd3JhcHBlZC5jYW5jZWwgPSBjbGVhcjtcclxuICByZXR1cm4gd3JhcHBlZDtcclxufVxyXG4iLCAiLyoqXG4gKiBieiDpppbpobXml7bpl7Tnur/nmoTmlbDmja7mupDvvJrlj6ror7vlsI/mqZjooYzkuLrmtYEgYHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb25g77yIQURSLTAxMzIg5aWR57qm77yJ44CCXG4gKlxuICog5Li65LuA5LmI5LiN5YGa5oiQIGJ6LWhvbWUg6Ieq5bex6K6w77ya5YWl5Y+j5bGC5Y+q55+l6YGT44CM5omT5byA5LqG5ZOq5Liq5YWl5Y+j44CN77yM5LiN55+l6YGT6K+75LqG5Yeg6aG144CBXG4gKiDov4fkuoblh6DlvKDljaHvvJvov5nkupvliqjkvZzlj6rmnIkgYnog5ZCE5Z+f6Ieq5bex55+l6YGT44CC6KGM5Li65rWB5pivIGJ6IOW3sue7j+iQveebmOeahOeOsOaIkOWlkee6pu+8jFxuICog6L+Z6YeM5Y+q6K+744CB5LiN5YaZ77yM57y65aSx5oiW5o2f5Z2P5bCx5Zue6YCA5Yiw5pys5py6IEwxIOeahOOAjOaJk+W8gOiusOW9leOAje+8jOS4jeeMnOOAgeS4jeihpeWBh+aVsOaNruOAglxuICpcbiAqIOaWh+S7tuWcqOeCueebruW9lSAvIOaPkuS7tuebruW9lemHjO+8jHZhdWx0IOe0ouW8leeci+S4jeinge+8jOW/hemhu+i1sCBhZGFwdGVyIOebtOivu+OAglxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgUGFuZWxUaW1lbGluZUl0ZW0gfSBmcm9tICcuL3BhbmVsJztcblxuaW50ZXJmYWNlIEJlaGF2aW9ySXRlbSB7XG4gIHNvdXJjZTogc3RyaW5nO1xuICB0eXBlOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgcmF0aW5nOiBudW1iZXIgfCBudWxsO1xuICB0czogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgRG9tYWluTWV0YSB7XG4gIG5hbWU6IHN0cmluZztcbiAgY29sb3I6IHN0cmluZztcbiAgLyoqIOaXtumXtOe6v+S4gOihjOS4i+aWueeahOWJr+mimO+8m+ihjOS4uua1geayoeacieWPr+mdoOe7huiKgu+8jOeVmeepuuWwseS4jeeUu+i/meS4gOihjCAqL1xuICBzdWI6IHN0cmluZztcbn1cblxuY29uc3QgRE9NQUlOUzogUmVjb3JkPHN0cmluZywgRG9tYWluTWV0YT4gPSB7XG4gIGNpbmVtYTogeyBuYW1lOiAn5b2x6ZmiJywgY29sb3I6ICcjZTY5NTFkJywgc3ViOiAnJyB9LFxuICBjbGlwcGluZzogeyBuYW1lOiAn5Ymq6JeP5pysJywgY29sb3I6ICcjMmY5ZTVmJywgc3ViOiAnJyB9LFxuICBtZW1vOiB7IG5hbWU6ICflpIflv5jlvZUnLCBjb2xvcjogJyNlODU5MGMnLCBzdWI6ICcnIH0sXG4gIGtub3dsZWRnZTogeyBuYW1lOiAn55+l6K+G55uSJywgY29sb3I6ICcjYzI1NTlkJywgc3ViOiAnJyB9LFxuICBmYXZvcml0ZXM6IHsgbmFtZTogJ+aUtuiXj+acrCcsIGNvbG9yOiAnI2YwYjQyOScsIHN1YjogJycgfSxcbiAgcmV2aWV3OiB7IG5hbWU6ICflpI3kuaAnLCBjb2xvcjogJyM2RTU2Q0YnLCBzdWI6ICcnIH0sXG4gIGRpYXJ5OiB7IG5hbWU6ICfml6XorrDmnKwnLCBjb2xvcjogJyNlNjczNDEnLCBzdWI6ICcnIH0sXG4gIHBvbW9kb3JvOiB7IG5hbWU6ICfnlarojITpkp8nLCBjb2xvcjogJyNlNTUzNGInLCBzdWI6ICcnIH0sXG4gIGJlbG9uZ2luZ3M6IHsgbmFtZTogJ+W9kueJqeacrCcsIGNvbG9yOiAnIzQ1YTM1YycsIHN1YjogJycgfSxcbiAgYm9va3NoZWxmOiB7IG5hbWU6ICfkuablupMnLCBjb2xvcjogJyMzZDdiZDYnLCBzdWI6ICcnIH0sXG59O1xuXG4vKiog6KGM5Li65rWBIHNvdXJjZSDihpIg6aaW6aG15Z+fIGlk77yI5LiOIGJ6IGBob21lL2JlaGF2aW9yLXRpbWVsaW5lLnRzYCDnmoQgU09VUkNFX0RPTUFJTiDlkIzooajvvIkgKi9cbmNvbnN0IFNPVVJDRV9ET01BSU46IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIG1vdmllOiAnY2luZW1hJyxcbiAgbmV3czogJ2NsaXBwaW5nJyxcbiAgbWVtbzogJ21lbW8nLFxuICBrbm93bGVkZ2U6ICdrbm93bGVkZ2UnLFxuICBsaXRlcmF0dXJlOiAna25vd2xlZGdlJyxcbiAgJ2JpbGktZG93bmxvYWRlcic6ICdrbm93bGVkZ2UnLFxuICBmYXZvcml0ZXM6ICdmYXZvcml0ZXMnLFxuICByZXZpZXc6ICdyZXZpZXcnLFxuICBkaWFyeTogJ2RpYXJ5JyxcbiAgcG9tb2Rvcm86ICdwb21vZG9ybycsXG4gIGJlbG9uZ2luZ3M6ICdiZWxvbmdpbmdzJyxcbiAgbGlicmFyeTogJ2Jvb2tzaGVsZicsXG59O1xuXG5jb25zdCBwYWQyID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcblxuZnVuY3Rpb24gZGF5S2V5KHRzOiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCBkID0gbmV3IERhdGUodHMpO1xuICByZXR1cm4gYCR7ZC5nZXRGdWxsWWVhcigpfS0ke3BhZDIoZC5nZXRNb250aCgpICsgMSl9LSR7cGFkMihkLmdldERhdGUoKSl9YDtcbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplSXRlbShyYXc6IHVua25vd24pOiBCZWhhdmlvckl0ZW0gfCBudWxsIHtcbiAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ29iamVjdCcpIHJldHVybiBudWxsO1xuICBjb25zdCBpdCA9IHJhdyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgY29uc3Qgc291cmNlID0gdHlwZW9mIGl0LnNvdXJjZSA9PT0gJ3N0cmluZycgPyBpdC5zb3VyY2UgOiAnJztcbiAgY29uc3QgdHlwZSA9IHR5cGVvZiBpdC50eXBlID09PSAnc3RyaW5nJyA/IGl0LnR5cGUgOiAnJztcbiAgaWYgKCFzb3VyY2UgfHwgIXR5cGUpIHJldHVybiBudWxsO1xuICBjb25zdCB0cyA9IERhdGUucGFyc2UoU3RyaW5nKGl0LnRpbWVzdGFtcCA/PyAnJykpO1xuICBpZiAoIU51bWJlci5pc0Zpbml0ZSh0cykpIHJldHVybiBudWxsO1xuICBjb25zdCBtZXRhID0gKGl0Lm1ldGFkYXRhID8/IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgbGV0IG5hbWUgPSB0eXBlb2YgbWV0YS5uYW1lID09PSAnc3RyaW5nJyA/IG1ldGEubmFtZS50cmltKCkgOiAnJztcbiAgaWYgKCFuYW1lKSB7XG4gICAgY29uc3QgZGVzYyA9IFN0cmluZyhpdC5kZXNjcmlwdGlvbiA/PyAnJyk7XG4gICAgbmFtZSA9IGRlc2MucmVwbGFjZSgvXlthLXotXSs6W2Etei1dK1xccyovaSwgJycpLnRyaW0oKTtcbiAgfVxuICBjb25zdCByYXRpbmcgPSB0eXBlb2YgbWV0YS5yYXRpbmcgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShtZXRhLnJhdGluZykgPyBtZXRhLnJhdGluZyA6IG51bGw7XG4gIHJldHVybiB7IHNvdXJjZSwgdHlwZSwgbmFtZSwgcmF0aW5nLCB0cyB9O1xufVxuXG5jb25zdCB3cmFwID0gKG5hbWU6IHN0cmluZywgb3Blbjogc3RyaW5nLCBjbG9zZTogc3RyaW5nKTogc3RyaW5nID0+IChuYW1lID8gYCR7b3Blbn0ke25hbWV9JHtjbG9zZX1gIDogJycpO1xuXG4vKiog6KGM5Li65p2h55uuIOKGkiDkuIDmnaHml7bpl7Tnur/mlofmoYjvvJvlmarlo7DliqjkvZzov5Tlm54gbnVsbO+8iOS4jiBieiDnmoTmmKDlsITooajpgJDmnaHlr7npvZDvvIkgKi9cbmZ1bmN0aW9uIG1hcEV2ZW50KGl0ZW06IEJlaGF2aW9ySXRlbSk6IHsgdGV4dDogc3RyaW5nIH0gfCBudWxsIHtcbiAgY29uc3Qga2V5ID0gYCR7aXRlbS5zb3VyY2V9OiR7aXRlbS50eXBlfWA7XG4gIC8vIOWkjeS5oOWQr+WKqOadoeebruayoeacieWQjeWtl++8iGNvdmVyYWdlLXNvdXJjZSDlj6rlj5Ege3Jldmlldywgc3RhcnRlZH3vvIlcbiAgaWYgKGtleSA9PT0gJ3JldmlldzpzdGFydGVkJykgcmV0dXJuIHsgdGV4dDogJ+W8gOWni+WkjeS5oCcgfTtcbiAgY29uc3QgbmFtZSA9IGl0ZW0ubmFtZS50cmltKCk7XG4gIGlmICghbmFtZSkgcmV0dXJuIG51bGw7XG4gIHN3aXRjaCAoa2V5KSB7XG4gICAgY2FzZSAnbW92aWU6d2FudCc6IHJldHVybiB7IHRleHQ6IGAke3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX3liqDlhaXniYfljZVgIH07XG4gICAgY2FzZSAnbW92aWU6d2F0Y2hpbmcnOiByZXR1cm4geyB0ZXh0OiBg5byA5aeL55yLJHt3cmFwKG5hbWUsICfjgIonLCAn44CLJyl9YCB9O1xuICAgIGNhc2UgJ21vdmllOndhdGNoZWQnOiByZXR1cm4geyB0ZXh0OiBg5qCH6K6wJHt3cmFwKG5hbWUsICfjgIonLCAn44CLJyl95bey55yLYCB9O1xuICAgIGNhc2UgJ21vdmllOnJhdGVkJzogcmV0dXJuIHsgdGV4dDogYOivhOS7tyR7d3JhcChuYW1lLCAn44CKJywgJ+OAiycpfSR7aXRlbS5yYXRpbmcgIT09IG51bGwgPyBgIOKYhSR7aXRlbS5yYXRpbmd9YCA6ICcnfWAgfTtcbiAgICBjYXNlICduZXdzOnNhdmVkJzogcmV0dXJuIHsgdGV4dDogYOaUtuiXj+aWh+eroCR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICduZXdzOnNraXBwZWQnOiByZXR1cm4geyB0ZXh0OiBg5bey6Lez6L+HJHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ21lbW86YWRkZWQnOiByZXR1cm4geyB0ZXh0OiBg5paw5aKe5aSH5b+Y5b2V44COJHtuYW1lfeOAj2AgfTtcbiAgICBjYXNlICdtZW1vOmNvbXBsZXRlZCc6IHJldHVybiB7IHRleHQ6IGDlrozmiJDjgI4ke25hbWV944CPYCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTp0ZXJtLWdlbmVyYXRlZCc6XG4gICAgY2FzZSAnbGl0ZXJhdHVyZTp0ZXJtLWdlbmVyYXRlZCc6IHJldHVybiB7IHRleHQ6IGDnlJ/miJDmnK/or60ke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAna25vd2xlZGdlOnBhc3NhZ2UtZ2VuZXJhdGVkJzogcmV0dXJuIHsgdGV4dDogYOaVtOeQhuauteiQvSR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdrbm93bGVkZ2U6aW1hZ2UtZ2VuZXJhdGVkJzogcmV0dXJuIHsgdGV4dDogYOivu+WbviR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdrbm93bGVkZ2U6Y29udmVydGVkJzpcbiAgICBjYXNlICdsaXRlcmF0dXJlOmNvbnZlcnRlZCc6IHJldHVybiB7IHRleHQ6IGDovazljJYke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnZmF2b3JpdGVzOmFkZGVkJzogcmV0dXJuIHsgdGV4dDogYOaUtuiXj+ermeeCuSR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdiaWxpLWRvd25sb2FkZXI6YWRkZWQnOiByZXR1cm4geyB0ZXh0OiBg5re75Yqg5LiL6L29JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2JpbGktZG93bmxvYWRlcjpjb252ZXJ0ZWQnOiByZXR1cm4geyB0ZXh0OiBg5LiL6L295a6M5oiQJHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGRlZmF1bHQ6IHJldHVybiBudWxsO1xuICB9XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZURpcih2YWx1ZTogdW5rbm93bik6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcodmFsdWUgfHwgJycpXG4gICAgLnRyaW0oKVxuICAgIC5yZXBsYWNlKC9cXFxcL2csICcvJylcbiAgICAucmVwbGFjZSgvXFwvKyQvLCAnJylcbiAgICAucmVwbGFjZSgvXFwuanNvbiQvaSwgJycpXG4gICAgLnJlcGxhY2UoL1xcL1teL10rXFwuanNvbiQvaSwgJycpO1xufVxuXG4vKiog5YCZ6YCJ6Lev5b6E77yaYnog6K6+572u6YeM55qEIHN0b3JhZ2VQYXRoIOS8mOWFiO+8jOWFtuasoeaPkuS7tuebruW9lSAvIOiAgSBDT05GSUcvU1RPUkFHRSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJlaGF2aW9yQ2FuZGlkYXRlcyhhcHA6IEFwcCk6IHN0cmluZ1tdIHtcbiAgY29uc3QgYW55QXBwID0gYXBwIGFzIGFueTtcbiAgY29uc3QgY29uZmlnID0gU3RyaW5nKGFueUFwcC52YXVsdD8uY29uZmlnRGlyIHx8ICcub2JzaWRpYW4nKTtcbiAgY29uc3QgYnogPSBhbnlBcHAucGx1Z2lucz8ucGx1Z2lucz8uWydieiddO1xuICBjb25zdCBtYW5pZmVzdCA9IGFueUFwcC5wbHVnaW5zPy5tYW5pZmVzdHM/LlsnYnonXTtcbiAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICBjb25zdCBwdXNoID0gKGRpcjogc3RyaW5nKTogdm9pZCA9PiB7XG4gICAgY29uc3QgZCA9IG5vcm1hbGl6ZURpcihkaXIpO1xuICAgIGlmIChkKSBvdXQucHVzaChgJHtkfS9zbWFydGNhdC1iZWhhdmlvci5qc29uYCk7XG4gIH07XG5cbiAgaWYgKGJ6Py5zZXR0aW5ncz8uc3RvcmFnZVBhdGgpIHB1c2goU3RyaW5nKGJ6LnNldHRpbmdzLnN0b3JhZ2VQYXRoKSk7XG4gIGNvbnN0IHJlbCA9IFN0cmluZyhiej8ubWFuaWZlc3Q/LmRpciB8fCBtYW5pZmVzdD8uZGlyIHx8ICcnKS5yZXBsYWNlKC9eXFwvK3xcXC8rJC9nLCAnJyk7XG4gIGNvbnN0IHBsdWdpbkRpciA9IHJlbCA/IGAke2NvbmZpZ30vcGx1Z2lucy8ke3JlbH1gIDogYCR7Y29uZmlnfS9wbHVnaW5zL2J6YDtcbiAgcHVzaChgJHtwbHVnaW5EaXJ9L3N0b3JhZ2VgKTtcbiAgcHVzaChgJHtwbHVnaW5EaXJ9L0NPTkZJRy9TVE9SQUdFYCk7XG4gIHB1c2goJ0NPTkZJRy9TVE9SQUdFJyk7XG4gIHJldHVybiBbLi4ubmV3IFNldChvdXQpXTtcbn1cblxuLyoqIOivu+ihjOS4uua1geW5tuaMieacrOWcsOaXpeWIhuahtu+8jOi/lOWbnuS7juaWsOWIsOaXp+eahOaXtumXtOe6v+adoeebru+8iOacgOWkmiBsaW1pdCDmnaHvvIkgKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkQmVoYXZpb3JUaW1lbGluZShcbiAgYXBwOiBBcHAsXG4gIGRheXM6IG51bWJlcixcbiAgbGltaXQgPSAxOCxcbiAgYWZ0ZXIgPSAwLFxuKTogUHJvbWlzZTxQYW5lbFRpbWVsaW5lSXRlbVtdPiB7XG4gIGNvbnN0IGFueUFwcCA9IGFwcCBhcyBhbnk7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhbnlBcHAudmF1bHQ/LmFkYXB0ZXI7XG4gIGlmICghYWRhcHRlcj8ucmVhZCkgcmV0dXJuIFtdO1xuICBsZXQgcmF3OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgZm9yIChjb25zdCBwYXRoIG9mIGJlaGF2aW9yQ2FuZGlkYXRlcyhhcHApKSB7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChhd2FpdCBhZGFwdGVyLmV4aXN0cyhwYXRoKSkge1xuICAgICAgICByYXcgPSBhd2FpdCBhZGFwdGVyLnJlYWQocGF0aCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLyog55uu5b2V5LiN5a2Y5ZyoIC8g5rKh5p2D6ZmQ77ya6K+V5LiL5LiA5Liq5YCZ6YCJICovXG4gICAgfVxuICB9XG4gIGlmICghcmF3KSByZXR1cm4gW107XG4gIGxldCBpdGVtczogdW5rbm93bjtcbiAgdHJ5IHtcbiAgICBpdGVtcyA9IChKU09OLnBhcnNlKHJhdykgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pPy5pdGVtcztcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIFtdO1xuICB9XG4gIGlmICghQXJyYXkuaXNBcnJheShpdGVtcykpIHJldHVybiBbXTtcbiAgY29uc3QgY3V0b2ZmID0gRGF0ZS5ub3coKSAtIE1hdGgubWF4KDEsIGRheXMpICogODY0MDAwMDA7XG4gIGNvbnN0IHRvZGF5ID0gbmV3IERhdGUoKTtcbiAgY29uc3QgdG9kYXlTdGFydCA9IG5ldyBEYXRlKHRvZGF5LmdldEZ1bGxZZWFyKCksIHRvZGF5LmdldE1vbnRoKCksIHRvZGF5LmdldERhdGUoKSkuZ2V0VGltZSgpO1xuXG4gIGNvbnN0IGNvbGxlY3RlZDogQXJyYXk8eyB0czogbnVtYmVyOyBpdGVtOiBQYW5lbFRpbWVsaW5lSXRlbSB9PiA9IFtdO1xuICBmb3IgKGNvbnN0IHJhd0l0ZW0gb2YgaXRlbXMpIHtcbiAgICBjb25zdCBpdGVtID0gbm9ybWFsaXplSXRlbShyYXdJdGVtKTtcbiAgICBpZiAoIWl0ZW0gfHwgaXRlbS50cyA8IGN1dG9mZiB8fCBpdGVtLnRzIDw9IGFmdGVyKSBjb250aW51ZTtcbiAgICBjb25zdCBldiA9IG1hcEV2ZW50KGl0ZW0pO1xuICAgIGlmICghZXYpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGRvbWFpbklkID0gU09VUkNFX0RPTUFJTltpdGVtLnNvdXJjZV0gfHwgaXRlbS5zb3VyY2U7XG4gICAgY29uc3QgbWV0YSA9IERPTUFJTlNbZG9tYWluSWRdIHx8IHsgbmFtZTogZG9tYWluSWQsIGNvbG9yOiAnIzhhOGY5OScsIHN1YjogJycgfTtcbiAgICBjb25zdCBkID0gbmV3IERhdGUoaXRlbS50cyk7XG4gICAgY29sbGVjdGVkLnB1c2goe1xuICAgICAgdHM6IGl0ZW0udHMsXG4gICAgICBpdGVtOiB7XG4gICAgICAgIGRheTogZGF5S2V5KGl0ZW0udHMpID09PSBkYXlLZXkodG9kYXlTdGFydClcbiAgICAgICAgICA/ICfku4rlpKknXG4gICAgICAgICAgOiAoaXRlbS50cyA+PSB0b2RheVN0YXJ0IC0gODY0MDAwMDAgJiYgaXRlbS50cyA8IHRvZGF5U3RhcnQgPyAn5pio5aSpJyA6IGAke2QuZ2V0TW9udGgoKSArIDF95pyIJHtkLmdldERhdGUoKX3ml6VgKSxcbiAgICAgICAgdGltZTogYCR7cGFkMihkLmdldEhvdXJzKCkpfToke3BhZDIoZC5nZXRNaW51dGVzKCkpfWAsXG4gICAgICAgIG5hbWU6IG1ldGEubmFtZSxcbiAgICAgICAgdGl0bGU6IGV2LnRleHQsXG4gICAgICAgIHN1YjogbWV0YS5zdWIsXG4gICAgICAgIGNvbG9yOiBtZXRhLmNvbG9yLFxuICAgICAgICBhdDogaXRlbS50cyxcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cbiAgLy8g6KGM5Li65rWB5oyJ5pe26Ze05Y2H5bqP6JC955uY77yb5pe26Ze057q/5LuO5paw5Yiw5penXG4gIHJldHVybiBjb2xsZWN0ZWRcbiAgICAuc29ydCgoYSwgYikgPT4gYi50cyAtIGEudHMpXG4gICAgLnNsaWNlKDAsIGxpbWl0KVxuICAgIC5tYXAoKHgpID0+IHguaXRlbSk7XG59XG4iLCAiLyoqXG4gKiDlhoXnva7lhaXlj6PvvJrkuInkuKrlt7LkuIrmnrbnmoTphY3lpZfmj5Lku7bvvIhieiByZWFkZXIgLyBieiByZXZpZXcgLyBieiBiaWxs77yJ44CCXG4gKlxuICogSG9tZSDkuI3muLLmn5PlroPku6znmoTku7vkvZXlhoXlrrnvvIzlj6rlgZrkuKTku7bkuovvvJpcbiAqICAxLiDor7vmnKzmnLrnirbmgIHvvIjoo4XmsqHoo4XjgIHlkK/nlKjmsqHlkK/nlKjvvInihpIg5YWl5Y+j6KGM55qE54Gw5YyW5LiO6KGM5bC+54Gw5a2X77ybXG4gKiAgMi4g5rKh6KOF5pe25LiA6ZSu6KOFIOKAlOKAlCDkuI4gYnog5byV5a+86aG15ZCM5LiA5p2h6ZO+6Lev77yaR2l0SHViIOS4u+mAmumBk++8iOWFjSB0YWcg5Yir5ZCN77yJXG4gKiAgICAg4oaSIOeggeS6keWkh+eUqO+8jOWGmSBtYWluLmpzIC8gc3R5bGVzLmNzcyAvIG1hbmlmZXN0Lmpzb27vvIzmnIDlkI7ova/liqDovb3lkK/nlKjjgIJcbiAqXG4gKiDlronoo4Xpk77ot6/ku44gYnog55qEIGNvcmUvcmVhZGVyLWluc3RhbGwg57K+566A6ICM5p2l77yM5Y+q5L+d55WZIEhvbWUg55So5b6X5Yiw55qE6YKj6YOo5YiG44CCXG4gKiDkuInkuKrmj5Lku7bnmoTlt67lvILlhajlnKggQ09NUEFOSU9OUyDnmoTkuInooYzmlbDmja7ph4zvvIzliqDnrKzlm5vkuKrmj5Lku7blj6rliqDkuIDooYzjgIJcbiAqL1xuaW1wb3J0IHsgcmVxdWVzdFVybCB9IGZyb20gJ29ic2lkaWFuJztcblxuLyogPT09PT09PT09PT09PT09PT09PT0g5o+S5Lu25o+P6L+wID09PT09PT09PT09PT09PT09PT09ICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uU3BlYyB7XG4gIC8qKiBPYnNpZGlhbiDmj5Lku7YgaWTvvIg9IOekvuWMuuebruW9lemUriA9IOWFtiBtYW5pZmVzdC5pZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICAvKiog5bGV56S65ZCN77yI5a6J6KOF56qX5Ymv6aKY55So77yJICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIOmmlumhteWFpeWPo+WQjSAqL1xuICBlbnRyeU5hbWU6IHN0cmluZztcbiAgLyoqIOWFpeWPo+WJr+mimO+8iOW3suWuieijheaXtuihjOWwvueahOeBsOWtl++8iSAqL1xuICBkZXNjOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCNICovXG4gIGljb246IHN0cmluZztcbiAgLyoqIOWvueaWueaPkuS7tueahOS4u+mdouadv+WRveS7pCAqL1xuICBjb21tYW5kOiBzdHJpbmc7XG4gIC8qKiDmupDnoIHku5PlupPvvIjkuI4gYnog55qEIFJFUE9fU0xVRyDkuI3mmK/lkIzkuIDkuKrvvIkgKi9cbiAgcmVwb1NsdWc6IHN0cmluZztcbiAgLyoqIOeggeS6kemVnOWDj++8iOWkh+eUqOmAmumBk++8iSAqL1xuICBnaXRlZVNsdWc6IHN0cmluZztcbn1cblxuLyoqIOmhuuW6j+acieWQq+S5ie+8mnJlYWRlciDihpIgcmV2aWV3IOacieecn+WunuS+nei1lu+8iOWkjeS5oOeahOWNoeadpeiHqumYheivu+eahOWIkue6v++8ie+8jGJpbGwg54us56uL5o6S5pyA5ZCOICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OUzogcmVhZG9ubHkgQ29tcGFuaW9uU3BlY1tdID0gW1xuICB7XG4gICAgaWQ6ICdiei1yZWFkZXInLFxuICAgIG5hbWU6ICdieiByZWFkZXInLFxuICAgIGVudHJ5TmFtZTogJ+ivu+S5picsXG4gICAgZGVzYzogJ0VQVUIgLyBQREYgwrcg5YiS57q/IMK3IOWQrOS5picsXG4gICAgaWNvbjogJ2Jvb2stb3Blbi10ZXh0JyxcbiAgICBjb21tYW5kOiAnYnotcmVhZGVyOm9wZW4nLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotcmVhZGVyJyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LXJlYWRlcicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2J6LXJldmlldycsXG4gICAgbmFtZTogJ2J6IHJldmlldycsXG4gICAgZW50cnlOYW1lOiAn5aSN5LmgJyxcbiAgICBkZXNjOiAn5Yiw5pyf5Y2h54mH6Zif5YiXJyxcbiAgICBpY29uOiAncmVwZWF0LTInLFxuICAgIGNvbW1hbmQ6ICdiei1yZXZpZXc6cmV2aWV3LW9wZW4nLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotcmV2aWV3JyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LXJldmlldycsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2J6LWJpbGwnLFxuICAgIG5hbWU6ICdieiBiaWxsJyxcbiAgICBlbnRyeU5hbWU6ICforrDotKbmnKwnLFxuICAgIGRlc2M6ICfmlLbmlK8gwrcg5YiG57G7IMK3IOWIhuaekCcsXG4gICAgaWNvbjogJ3dhbGxldCcsXG4gICAgY29tbWFuZDogJ2J6LWJpbGw6b3Blbi1ob21lJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LWJpbGwnLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotYmlsbCcsXG4gIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uT2YoaWQ6IHN0cmluZyk6IENvbXBhbmlvblNwZWMgfCBudWxsIHtcbiAgcmV0dXJuIENPTVBBTklPTlMuZmluZCgoc3BlYykgPT4gc3BlYy5pZCA9PT0gaWQpID8/IG51bGw7XG59XG5cbi8qKiDkuInkuKrlhoXnva7lhaXlj6PnmoTlm77moIfoibLvvIjkuI4gYnog6aaW6aG1IERPTUFJTl9ET1Qg5ZCM5YC877yJICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OX0NPTE9SOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAnYnotcmVhZGVyJzogJyM4YTZhM2EnLFxuICAnYnotcmV2aWV3JzogJyM3YzVjZDYnLFxuICAnYnotYmlsbCc6ICcjNWY3ZjU3Jyxcbn07XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOWwj+W3peWFtyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5mdW5jdGlvbiB3aXRoVGltZW91dDxUPihwOiBQcm9taXNlPFQ+LCBtczogbnVtYmVyLCBsYWJlbDogc3RyaW5nKTogUHJvbWlzZTxUPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHJlamVjdChuZXcgRXJyb3IoYOivt+axgui2heaXtu+8iCR7bGFiZWx977yMJHttc31tc++8iWApKSwgbXMpO1xuICAgIHAudGhlbihcbiAgICAgICh2KSA9PiB7IGNsZWFyVGltZW91dCh0aW1lcik7IHJlc29sdmUodik7IH0sXG4gICAgICAoZSkgPT4geyBjbGVhclRpbWVvdXQodGltZXIpOyByZWplY3QoZSk7IH0sXG4gICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZVZlcnNpb24odmVyc2lvbjogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyh2ZXJzaW9uIHx8ICcnKS50cmltKCkucmVwbGFjZSgvXlt2Vl0vLCAnJyk7XG59XG5cbmZ1bmN0aW9uIGNvbXBhcmVWZXJzaW9ucyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gIGNvbnN0IHBhID0gbm9ybWFsaXplVmVyc2lvbihhKS5zcGxpdCgnLicpO1xuICBjb25zdCBwYiA9IG5vcm1hbGl6ZVZlcnNpb24oYikuc3BsaXQoJy4nKTtcbiAgY29uc3QgbiA9IE1hdGgubWF4KHBhLmxlbmd0aCwgcGIubGVuZ3RoKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHtcbiAgICBjb25zdCB4ID0gcGFyc2VJbnQocGFbaV0gfHwgJzAnLCAxMCkgfHwgMDtcbiAgICBjb25zdCB5ID0gcGFyc2VJbnQocGJbaV0gfHwgJzAnLCAxMCkgfHwgMDtcbiAgICBpZiAoeCAhPT0geSkgcmV0dXJuIHggPiB5ID8gMSA6IC0xO1xuICB9XG4gIHJldHVybiAwO1xufVxuXG5mdW5jdGlvbiBtZXNzYWdlT2YoZTogdW5rbm93bik6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSB8fCAnJyk7XG4gIHJldHVybiBtLmxlbmd0aCA+IDE2MCA/IGAke20uc2xpY2UoMCwgMTYwKX3igKZgIDogbTtcbn1cblxuZnVuY3Rpb24gdHJpbVNsYXNoZXMocDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyhwIHx8ICcnKS5yZXBsYWNlKC9eW1xcXFwvXSt8W1xcXFwvXSskL2csICcnKTtcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0gYXBwIOW9oueKtiA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQWRhcHRlckxpa2Uge1xuICByZWFkPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTxzdHJpbmc+O1xuICB3cml0ZT86IChwOiBzdHJpbmcsIGQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgbWtkaXI/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICByZW5hbWU/OiAoYTogc3RyaW5nLCBiOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHJlbW92ZT86IChwOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIGV4aXN0cz86IChwOiBzdHJpbmcpID0+IFByb21pc2U8Ym9vbGVhbj47XG59XG5cbmludGVyZmFjZSBNYW5pZmVzdFJlY29yZCB7XG4gIGRpcj86IHN0cmluZztcbiAgdmVyc2lvbj86IHN0cmluZztcbn1cblxuaW50ZXJmYWNlIFBsdWdpbnNMaWtlIHtcbiAgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgTWFuaWZlc3RSZWNvcmQ+O1xuICBlbmFibGVkUGx1Z2lucz86IFNldDxzdHJpbmc+IHwgc3RyaW5nW107XG4gIHBsdWdpbnM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgbG9hZE1hbmlmZXN0cz86ICgpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xuICBlbmFibGVQbHVnaW5BbmRTYXZlPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIGVuYWJsZVBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBzYXZlQ29uZmlnPzogKCkgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGFkYXB0ZXJPZihhcHA6IHVua25vd24pOiBBZGFwdGVyTGlrZSB8IG51bGwge1xuICByZXR1cm4gKGFwcCBhcyB7IHZhdWx0PzogeyBhZGFwdGVyPzogQWRhcHRlckxpa2UgfSB9KT8udmF1bHQ/LmFkYXB0ZXIgPz8gbnVsbDtcbn1cblxuZnVuY3Rpb24gcGx1Z2luc09mKGFwcDogdW5rbm93bik6IFBsdWdpbnNMaWtlIHwgbnVsbCB7XG4gIHJldHVybiAoYXBwIGFzIHsgcGx1Z2lucz86IFBsdWdpbnNMaWtlIH0pPy5wbHVnaW5zID8/IG51bGw7XG59XG5cbmZ1bmN0aW9uIGNvbmZpZ0Rpck9mKGFwcDogdW5rbm93bik6IHN0cmluZyB7XG4gIGNvbnN0IHJhdyA9IFN0cmluZygoYXBwIGFzIHsgdmF1bHQ/OiB7IGNvbmZpZ0Rpcj86IHN0cmluZyB9IH0pPy52YXVsdD8uY29uZmlnRGlyIHx8ICcub2JzaWRpYW4nKTtcbiAgcmV0dXJuIHRyaW1TbGFzaGVzKHJhdykgfHwgJy5vYnNpZGlhbic7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOeKtuaAgeivu+WPliA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4vKiogdmF1bHQg6YeM5LiA5Liq6YWN5aWX5o+S5Lu255qE6JC95L2N54q25oCBICovXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvblN0YXRlIHtcbiAgaWQ6IHN0cmluZztcbiAgLyoqIHZhdWx0IOebuOWvueaPkuS7tuebruW9le+8iE9ic2lkaWFuIOiusOW9leeahOecn+WunuebruW9leS8mOWFiO+8iSAqL1xuICBkaXI6IHN0cmluZztcbiAgaW5zdGFsbGVkOiBib29sZWFuO1xuICAvKiog56OB55uY5LiK55qE54mI5pys77yI6K+75LiN5YiwID0g56m65Liy77yJICovXG4gIHZlcnNpb246IHN0cmluZztcbiAgZW5hYmxlZDogYm9vbGVhbjtcbiAgLyoqIOebruW9leWcqOOAgeS9hiBtYW5pZmVzdC5qc29uIOivu+S4jeWHui/kuI3mmK/ov5nkuKrmj5Lku7bvvIjljYroo4XmiJblnY/kuobvvIzlu7rorq7ph43oo4XvvIkgKi9cbiAgYnJva2VuOiBib29sZWFuO1xufVxuXG4vKiog5o+S5Lu255qE55uu5b2V77yIdmF1bHQg55u45a+577yJ77yaT2JzaWRpYW4g5riF5Y2V6K6w5b2V55qE6Lev5b6E5LyY5YWI77yM5YW25qyh5qCH5YeG5L2N572uICovXG5leHBvcnQgZnVuY3Rpb24gcGx1Z2luRGlyT2YoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgY29uc3QgZnJvbU1hbmlmZXN0cyA9IHRyaW1TbGFzaGVzKFN0cmluZyhwbHVnaW5zT2YoYXBwKT8ubWFuaWZlc3RzPy5bc3BlYy5pZF0/LmRpciB8fCAnJykpO1xuICBpZiAoZnJvbU1hbmlmZXN0cykgcmV0dXJuIGZyb21NYW5pZmVzdHM7XG4gIHJldHVybiBgJHtjb25maWdEaXJPZihhcHApfS9wbHVnaW5zLyR7c3BlYy5pZH1gO1xufVxuXG4vKiogT2JzaWRpYW4g5piv5ZCm5ZCv55So5LqG6L+Z5Liq5o+S5Lu277yI5YaF6YOoIEFQSe+8m+aLv+S4jeWIsOaMieOAjOayoeWQr+eUqOOAjeeul++8iSAqL1xuZnVuY3Rpb24gaXNQbHVnaW5FbmFibGVkKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IGJvb2xlYW4ge1xuICBjb25zdCBwbHVnaW5zID0gcGx1Z2luc09mKGFwcCk7XG4gIGlmICghcGx1Z2lucykgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBlbmFibGVkID0gcGx1Z2lucy5lbmFibGVkUGx1Z2lucztcbiAgaWYgKGVuYWJsZWQgJiYgdHlwZW9mIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5oYXMgPT09ICdmdW5jdGlvbicpIHtcbiAgICByZXR1cm4gKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmhhcyhzcGVjLmlkKTtcbiAgfVxuICBpZiAoQXJyYXkuaXNBcnJheShlbmFibGVkKSkgcmV0dXJuIGVuYWJsZWQuaW5jbHVkZXMoc3BlYy5pZCk7XG4gIHJldHVybiAhIXBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdO1xufVxuXG4vKipcbiAqIOivu+acrOacuueKtuaAge+8iOWPquivu+ejgeebmCArIOWGheWtmOa4heWNle+8jOS4jeiBlOe9ke+8ieOAglxuICog56OB55uY5piv5ZSv5LiA55yf5YC877ya5YaF5a2Y5riF5Y2V5Y+v6IO955WZ552A44CM55uu5b2V5bey6KKr5Yig5o6J44CN55qE5pen6K6w5b2V44CCXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkQ29tcGFuaW9uU3RhdGUoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25TdGF0ZT4ge1xuICBjb25zdCByZWNvcmQgPSBwbHVnaW5zT2YoYXBwKT8ubWFuaWZlc3RzPy5bc3BlYy5pZF07XG4gIGNvbnN0IGRpciA9IHBsdWdpbkRpck9mKGFwcCwgc3BlYyk7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcblxuICBsZXQgaW5zdGFsbGVkID0gISFyZWNvcmQ7XG4gIGxldCB2ZXJzaW9uID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcocmVjb3JkPy52ZXJzaW9uIHx8ICcnKSk7XG4gIGxldCBmaWxlT2sgPSBmYWxzZTtcblxuICBpZiAoYWRhcHRlcj8ucmVhZCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByYXcgPSBhd2FpdCBhZGFwdGVyLnJlYWQoYCR7ZGlyfS9tYW5pZmVzdC5qc29uYCk7XG4gICAgICBjb25zdCBqc29uID0gSlNPTi5wYXJzZShyYXcpIGFzIHsgaWQ/OiBzdHJpbmc7IHZlcnNpb24/OiBzdHJpbmcgfTtcbiAgICAgIGlmIChqc29uICYmIGpzb24uaWQgPT09IHNwZWMuaWQpIHtcbiAgICAgICAgZmlsZU9rID0gdHJ1ZTtcbiAgICAgICAgaW5zdGFsbGVkID0gdHJ1ZTtcbiAgICAgICAgY29uc3QgdiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKGpzb24udmVyc2lvbiB8fCAnJykpO1xuICAgICAgICBpZiAodikgdmVyc2lvbiA9IHY7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDmnKrlronoo4UgLyDmlofku7blnY/kuobvvJrnlLEgYnJva2VuIOWIpOaNruWFnCAqL1xuICAgIH1cbiAgfVxuXG4gIC8vIG51bGwgPSDmsqHmn6XmiJDvvIhhZGFwdGVyIOacquWwsee7qiAvIOaKm+mUme+8ie+8muS4jeaLv+Wug+imhuebluWGheWtmOa4heWNleeahOWIpOaWrVxuICBsZXQgZGlyRXhpc3RzOiBib29sZWFuIHwgbnVsbCA9IG51bGw7XG4gIGlmICghZmlsZU9rICYmIGFkYXB0ZXI/LmV4aXN0cykge1xuICAgIHRyeSB7XG4gICAgICBkaXJFeGlzdHMgPSBhd2FpdCBhZGFwdGVyLmV4aXN0cyhkaXIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgZGlyRXhpc3RzID0gbnVsbDtcbiAgICB9XG4gIH1cbiAgaWYgKGRpckV4aXN0cyAhPT0gbnVsbCkgaW5zdGFsbGVkID0gZmlsZU9rIHx8IGRpckV4aXN0cztcblxuICByZXR1cm4ge1xuICAgIGlkOiBzcGVjLmlkLFxuICAgIGRpcixcbiAgICBpbnN0YWxsZWQsXG4gICAgdmVyc2lvbixcbiAgICBlbmFibGVkOiBpc1BsdWdpbkVuYWJsZWQoYXBwLCBzcGVjKSxcbiAgICBicm9rZW46ICFmaWxlT2sgJiYgaW5zdGFsbGVkICYmICFyZWNvcmQsXG4gIH07XG59XG5cbi8qKiDoo4Xlpb3kuJTlj6/nlKjvvIjmnKroo4UgLyDljYroo4Xpg73kuI3nrpfvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGU6IENvbXBhbmlvblN0YXRlKTogYm9vbGVhbiB7XG4gIHJldHVybiBzdGF0ZS5pbnN0YWxsZWQgJiYgIXN0YXRlLmJyb2tlbjtcbn1cblxuLyoqIOWFpeWPo+ihjOWwvueahOeBsOWtl++8iOacquijheaXtuaPkOekuuWuieijhe+8m+W3suijheacquWQr+eUqOaXtuaPkOekuuWQr+eUqO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvbkJhZGdlKHN0YXRlOiBDb21wYW5pb25TdGF0ZSB8IG51bGwgfCB1bmRlZmluZWQsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBpZiAoIXN0YXRlKSByZXR1cm4gc3BlYy5kZXNjO1xuICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHJldHVybiAn5pyq5a6J6KOFIMK3IOeCueWHu+WuieijhSc7XG4gIGlmICghc3RhdGUuZW5hYmxlZCkgcmV0dXJuICflt7Llronoo4Ugwrcg54K55Ye75ZCv55SoJztcbiAgcmV0dXJuIHNwZWMuZGVzYztcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5pyA5paw54mI77yIR2l0SHViIOS4uyDihpIg56CB5LqR5aSH77yJID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBDb21wYW5pb25SZWxlYXNlIHtcbiAgdmVyc2lvbjogc3RyaW5nO1xuICBtYW5pZmVzdFRleHQ6IHN0cmluZztcbiAgdGFnOiBzdHJpbmc7XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5jb25zdCBNQU5JRkVTVF9USU1FT1VUX01TID0gODAwMDtcbmNvbnN0IE1BSU5fVElNRU9VVF9NUyA9IDYwMDAwO1xuY29uc3QgU1RZTEVTX1RJTUVPVVRfTVMgPSAzMDAwMDtcblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hUZXh0KHVybDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlciwgbGFiZWw6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IHdvcmsgPSByZXF1ZXN0VXJsKHsgdXJsLCBtZXRob2Q6ICdHRVQnLCB0aHJvdzogZmFsc2UgfSkudGhlbigocikgPT4ge1xuICAgIGNvbnN0IHN0YXR1cyA9IE51bWJlcigociBhcyB7IHN0YXR1cz86IG51bWJlciB9KT8uc3RhdHVzKSB8fCAwO1xuICAgIGlmIChzdGF0dXMgPCAyMDAgfHwgc3RhdHVzID49IDMwMCkgdGhyb3cgbmV3IEVycm9yKGBIVFRQICR7c3RhdHVzfWApO1xuICAgIHJldHVybiBTdHJpbmcoKHIgYXMgeyB0ZXh0Pzogc3RyaW5nIH0pPy50ZXh0IHx8ICcnKTtcbiAgfSk7XG4gIHJldHVybiB3aXRoVGltZW91dCh3b3JrLCB0aW1lb3V0TXMsIGxhYmVsKTtcbn1cblxuZnVuY3Rpb24gcGFyc2VNYW5pZmVzdCh0ZXh0OiBzdHJpbmcsIGNoYW5uZWw6IHN0cmluZywgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHsgdmVyc2lvbjogc3RyaW5nIH0ge1xuICBsZXQganNvbjogdW5rbm93bjtcbiAgdHJ5IHtcbiAgICBqc29uID0gSlNPTi5wYXJzZSh0ZXh0KTtcbiAgfSBjYXRjaCB7XG4gICAgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOi/lOWbnueahOS4jeaYryBtYW5pZmVzdC5qc29u77yI5Y+v6IO96KKr5Luj55CG5oiW6ZWc5YOP5pS55YaZ77yJYCk7XG4gIH1cbiAgY29uc3Qgb2JqID0ganNvbiBhcyB7IGlkPzogc3RyaW5nOyB2ZXJzaW9uPzogc3RyaW5nIH07XG4gIGlmICghb2JqIHx8IG9iai5pZCAhPT0gc3BlYy5pZCkgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOeahOa4heWNlSBpZCDkuI3mmK8gJHtzcGVjLmlkfWApO1xuICBjb25zdCB2ZXJzaW9uID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcob2JqLnZlcnNpb24gfHwgJycpKTtcbiAgaWYgKCF2ZXJzaW9uKSB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g55qE5riF5Y2V5rKh5pyJ54mI5pys5Y+3YCk7XG4gIHJldHVybiB7IHZlcnNpb24gfTtcbn1cblxuZnVuY3Rpb24gZ2l0aHViTGF0ZXN0T2Yoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRodWIuY29tLyR7c3BlYy5yZXBvU2x1Z30vcmVsZWFzZXMvbGF0ZXN0L2Rvd25sb2FkYDtcbn1cblxuZnVuY3Rpb24gZ2l0ZWVCYXNlT2Yoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRlZS5jb20vJHtzcGVjLmdpdGVlU2x1Z31gO1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdEZyb21HaXRodWIoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KGAke2dpdGh1YkxhdGVzdE9mKHNwZWMpfS9tYW5pZmVzdC5qc29uYCwgTUFOSUZFU1RfVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSDmnIDmlrDniYjmuIXljZVgKTtcbiAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICdHaXRIdWInLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWc6IHZlcnNpb24sIHZpYTogJ2dpdGh1YicgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3RGcm9tR2l0ZWUoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICBsZXQgdGFnID0gJyc7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgICAgYGh0dHBzOi8vZ2l0ZWUuY29tL2FwaS92NS9yZXBvcy8ke3NwZWMuZ2l0ZWVTbHVnfS9yZWxlYXNlcy9sYXRlc3RgLFxuICAgICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICAgIGAke3NwZWMubmFtZX0g5pyA5paw54mI77yI56CB5LqRIEFQSe+8iWAsXG4gICAgKTtcbiAgICB0YWcgPSBTdHJpbmcoKEpTT04ucGFyc2UocmF3KSBhcyB7IHRhZ19uYW1lPzogc3RyaW5nIH0pPy50YWdfbmFtZSB8fCAnJyk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIEFQSSDpmZDmtYEgLyDlpLHotKXvvJrkuIvpnaLnlKggcmF3IG1hc3RlciDlhZzlupUgKi9cbiAgfVxuICBpZiAodGFnKSB7XG4gICAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChcbiAgICAgIGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yZWxlYXNlcy9kb3dubG9hZC8ke2VuY29kZVVSSUNvbXBvbmVudCh0YWcpfS9tYW5pZmVzdC5qc29uYCxcbiAgICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgICBgJHtzcGVjLm5hbWV9IOa4heWNle+8iOeggeS6kSBSZWxlYXNl77yJYCxcbiAgICApO1xuICAgIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAn56CB5LqRJywgc3BlYyk7XG4gICAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWcsIHZpYTogJ2dpdGVlJyB9O1xuICB9XG4gIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3Jhdy9tYXN0ZXIvbWFuaWZlc3QuanNvbmAsXG4gICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICBgJHtzcGVjLm5hbWV9IOa4heWNle+8iOeggeS6kSByYXfvvIlgLFxuICApO1xuICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ+eggeS6kSByYXcnLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWc6IHZlcnNpb24sIHZpYTogJ2dpdGVlJyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdChzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIGF3YWl0IGZldGNoTGF0ZXN0RnJvbUdpdGh1YihzcGVjKTtcbiAgfSBjYXRjaCAoZ2hFcnIpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGZldGNoTGF0ZXN0RnJvbUdpdGVlKHNwZWMpO1xuICAgIH0gY2F0Y2ggKGdlRXJyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYOS4pOadoemAmumBk+mDveaLv+S4jeWIsOacgOaWsOeJiO+8mkdpdEh1YiAke21lc3NhZ2VPZihnaEVycil977yb56CB5LqRICR7bWVzc2FnZU9mKGdlRXJyKX1gKTtcbiAgICB9XG4gIH1cbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5LiL6L29IC8g5YaZ55uYIC8g5ZCv55SoID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBDb21wYW5pb25Bc3NldHMge1xuICBtYWluSnM6IHN0cmluZztcbiAgc3R5bGVzOiBzdHJpbmc7XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaEFzc2V0c0Zyb20oYmFzZTogc3RyaW5nLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx7IG1haW5Kczogc3RyaW5nOyBzdHlsZXM6IHN0cmluZyB9PiB7XG4gIGNvbnN0IG1haW5KcyA9IGF3YWl0IGZldGNoVGV4dChgJHtiYXNlfS9tYWluLmpzYCwgTUFJTl9USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IG1haW4uanNgKTtcbiAgY29uc3Qgc3R5bGVzID0gYXdhaXQgZmV0Y2hUZXh0KGAke2Jhc2V9L3N0eWxlcy5jc3NgLCBTVFlMRVNfVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSBzdHlsZXMuY3NzYCk7XG4gIHJldHVybiB7IG1haW5Kcywgc3R5bGVzIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGRvd25sb2FkQXNzZXRzKHNwZWM6IENvbXBhbmlvblNwZWMsIHRhZzogc3RyaW5nKTogUHJvbWlzZTxDb21wYW5pb25Bc3NldHM+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBhID0gYXdhaXQgZmV0Y2hBc3NldHNGcm9tKGdpdGh1YkxhdGVzdE9mKHNwZWMpLCBzcGVjKTtcbiAgICByZXR1cm4geyAuLi5hLCB2aWE6ICdnaXRodWInIH07XG4gIH0gY2F0Y2ggKGdoRXJyKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGEgPSBhd2FpdCBmZXRjaEFzc2V0c0Zyb20oYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3JlbGVhc2VzL2Rvd25sb2FkLyR7ZW5jb2RlVVJJQ29tcG9uZW50KHRhZyl9YCwgc3BlYyk7XG4gICAgICByZXR1cm4geyAuLi5hLCB2aWE6ICdnaXRlZScgfTtcbiAgICB9IGNhdGNoIChnZUVycikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGDkuKTku7blpZfkuIvovb3lpLHotKXvvJpHaXRIdWIgJHttZXNzYWdlT2YoZ2hFcnIpfe+8m+eggeS6kSAke21lc3NhZ2VPZihnZUVycil9YCk7XG4gICAgfVxuICB9XG59XG5cbmZ1bmN0aW9uIGFzc2VydEFzc2V0KG5hbWU6IHN0cmluZywgdGV4dDogc3RyaW5nLCBtaW5CeXRlczogbnVtYmVyKTogdm9pZCB7XG4gIGlmICghdGV4dCB8fCB0ZXh0Lmxlbmd0aCA8IG1pbkJ5dGVzKSB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0g5YaF5a655LiN5a6M5pW077yIJHt0ZXh0Lmxlbmd0aH0g5a2X6IqC77yJYCk7XG4gIGNvbnN0IGhlYWQgPSB0ZXh0LnNsaWNlKDAsIDIwMCkudG9Mb3dlckNhc2UoKTtcbiAgaWYgKGhlYWQuaW5jbHVkZXMoJzwhZG9jdHlwZSBodG1sJykgfHwgaGVhZC5pbmNsdWRlcygnPGh0bWwnKSkge1xuICAgIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSDmi7/liLDnmoTmmK/nvZHpobXogIzkuI3mmK/mlofku7bvvIjpgJrpgZPooqvliqvmjIHmiJbplZzlg4/phY3plJnvvIlgKTtcbiAgfVxufVxuXG4vKiog6YCQ57qnIG1rZGly77yIT2JzaWRpYW4g55qEIGFkYXB0ZXIubWtkaXIg5LiN5L+d6K+B6YCS5b2S5bu654i257qn77yJICovXG5hc3luYyBmdW5jdGlvbiBlbnN1cmVEaXIoYXBwOiB1bmtub3duLCBkaXI6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG4gIGlmICghYWRhcHRlcj8ubWtkaXIpIHJldHVybjtcbiAgbGV0IGN1ciA9ICcnO1xuICBmb3IgKGNvbnN0IHBhcnQgb2YgZGlyLnNwbGl0KCcvJykuZmlsdGVyKEJvb2xlYW4pKSB7XG4gICAgY3VyID0gY3VyID8gYCR7Y3VyfS8ke3BhcnR9YCA6IHBhcnQ7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGFkYXB0ZXIubWtkaXIoY3VyKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOW3suWtmOWcqCAqL1xuICAgIH1cbiAgfVxufVxuXG4vKiog5YWI6JC9IC5iei10bXAg5YaNIHJlbmFtZSDopobnm5bvvJtyZW5hbWUg5aSx6LSl6YCA5Zue55u05YaZICovXG5hc3luYyBmdW5jdGlvbiB3cml0ZVZhdWx0VGV4dChhcHA6IHVua25vd24sIHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcbiAgaWYgKCFhZGFwdGVyPy53cml0ZSkgdGhyb3cgbmV3IEVycm9yKCflvZPliY3njq/looPml6Dms5XlhpnlhaXmj5Lku7bmlofku7bvvIjpnIDopoHlnKjmoYzpnaLnq6/mk43kvZzvvIknKTtcbiAgY29uc3QgdG1wID0gYCR7cGF0aH0uYnotdG1wYDtcbiAgYXdhaXQgYWRhcHRlci53cml0ZSh0bXAsIHRleHQpO1xuICBpZiAoYWRhcHRlci5yZW5hbWUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgYWRhcHRlci5yZW5hbWUodG1wLCBwYXRoKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOmAgOWbnuebtOWGmSAqL1xuICAgIH1cbiAgfVxuICBhd2FpdCBhZGFwdGVyLndyaXRlKHBhdGgsIHRleHQpO1xuICB0cnkge1xuICAgIGF3YWl0IGFkYXB0ZXIucmVtb3ZlPy4odG1wKTtcbiAgfSBjYXRjaCB7XG4gICAgLyog5bmC562JICovXG4gIH1cbn1cblxuLyoqIOi9r+WKoOi9ve+8mummluasoeWuieijheaXtuWGheWtmOa4heWNlei/mOayoei/meS4quebruW9le+8jOWFiOWIt+aWsOWGjeWQr+eUqCAqL1xuYXN5bmMgZnVuY3Rpb24gZW5hYmxlUGx1Z2luKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBwbHVnaW5zID0gcGx1Z2luc09mKGFwcCk7XG4gIGlmICghcGx1Z2lucykgcmV0dXJuIGZhbHNlO1xuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHJldHVybiB0cnVlO1xuICAvLyDlt7LlkK/nlKjkvYblrp7kvovmsqHliqDovb3vvIjphY3nva7lhpnnnYDlvIDjgIHlrp7pmYXmsqHliqDovb3vvInvvJrlhYjlhbPmjonlho3lvIDvvIxlbmFibGVQbHVnaW5BbmRTYXZlIOaJjeS8muecn+atoyBsb2FkXG4gIGlmIChpc1BsdWdpbkVuYWJsZWQoYXBwLCBzcGVjKSkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkaXNhYmxlID0gKHBsdWdpbnMgYXMgeyBkaXNhYmxlUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSkuZGlzYWJsZVBsdWdpbjtcbiAgICAgIGlmICh0eXBlb2YgZGlzYWJsZSA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgZGlzYWJsZS5jYWxsKHBsdWdpbnMsIHNwZWMuaWQpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDph43ovb3liY3lhbPpl63lpLHotKXvvIjnu6fnu63lsJ3or5XlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHBsdWdpbnMubG9hZE1hbmlmZXN0cyA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgcGx1Z2lucy5sb2FkTWFuaWZlc3RzKCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5riF5Y2V5Yi35paw5aSx6LSl77yI57un57ut5bCd6K+V5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHBsdWdpbnMuZW5hYmxlUGx1Z2luQW5kU2F2ZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgYXdhaXQgcGx1Z2lucy5lbmFibGVQbHVnaW5BbmRTYXZlKHNwZWMuaWQpO1xuICAgIH0gZWxzZSBpZiAodHlwZW9mIHBsdWdpbnMuZW5hYmxlUGx1Z2luID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBhd2FpdCBwbHVnaW5zLmVuYWJsZVBsdWdpbihzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOiHquWKqOWQr+eUqOWksei0pe+8iOW3suijheWlve+8jOmcgOaJi+WKqOWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIC8vIOWGhemDqCBBUEkg55qEIGVuYWJsZSDlj6rmlLnkuoblvIDlhbPjgIHmsqHnnJ/mraPliqDovb3nmoTmg4XlhrXvvIjnnJ/mnLrlrp7mtYvvvInvvJrooaXkuIDmrKEgbG9hZFBsdWdpblxuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHtcbiAgICBhd2FpdCBtYXJrRW5hYmxlZChwbHVnaW5zLCBzcGVjKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuICB0cnkge1xuICAgIGNvbnN0IGxvYWQgPSAocGx1Z2lucyBhcyB7IGxvYWRQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9KS5sb2FkUGx1Z2luO1xuICAgIGlmICh0eXBlb2YgbG9hZCA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgbG9hZC5jYWxsKHBsdWdpbnMsIHNwZWMuaWQpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOWKoOi9veWksei0pe+8iOW3suijheWlve+8jOmcgOaJi+WKqOWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkge1xuICAgIGF3YWl0IG1hcmtFbmFibGVkKHBsdWdpbnMsIHNwZWMpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIHJldHVybiBmYWxzZTtcbn1cblxuLyoqIOaKiuaPkuS7tiBpZCDooaXlm57lkK/nlKjpm4blkIjlubbokL3nm5jvvIhsb2FkUGx1Z2luIOWPquWKoOi9veWunuS+i+OAgeS4jeS4gOWumuWGmeW8gOWFs++8iSAqL1xuYXN5bmMgZnVuY3Rpb24gbWFya0VuYWJsZWQocGx1Z2luczogUGx1Z2luc0xpa2UsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgZW5hYmxlZCA9IHBsdWdpbnMuZW5hYmxlZFBsdWdpbnM7XG4gIHRyeSB7XG4gICAgaWYgKGVuYWJsZWQgJiYgdHlwZW9mIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5hZGQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5hZGQoc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH0gZWxzZSBpZiAoQXJyYXkuaXNBcnJheShlbmFibGVkKSAmJiAhZW5hYmxlZC5pbmNsdWRlcyhzcGVjLmlkKSkge1xuICAgICAgZW5hYmxlZC5wdXNoKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5ZCv55So54q25oCB5YaZ5YWl5aSx6LSlOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbn1cblxuLyoqIOWPquWBmuWQr+eUqO+8iOS4jemHjeS4i+S4ieS7tuWll++8ie+8muW3suijheS9huemgeeUqOedgOeahOWFpeWPo+eCueWHu+aXtui1sOi/meadoSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVuYWJsZUNvbXBhbmlvbihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgcmV0dXJuIGVuYWJsZVBsdWdpbihhcHAsIHNwZWMpO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDlronoo4UgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25JbnN0YWxsUmVzdWx0IHtcbiAgdmVyc2lvbjogc3RyaW5nO1xuICBkaXI6IHN0cmluZztcbiAgZW5hYmxlZDogYm9vbGVhbjtcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uSW5zdGFsbEhvb2tzIHtcbiAgb25TdGFnZT86ICh0ZXh0OiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmNvbnN0IGluc3RhbGxJbkZsaWdodCA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+PigpO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5zdGFsbENvbXBhbmlvbihcbiAgYXBwOiB1bmtub3duLFxuICBzcGVjOiBDb21wYW5pb25TcGVjLFxuICBob29rczogQ29tcGFuaW9uSW5zdGFsbEhvb2tzID0ge30sXG4pOiBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+IHtcbiAgY29uc3QgcnVubmluZyA9IGluc3RhbGxJbkZsaWdodC5nZXQoc3BlYy5pZCk7XG4gIGlmIChydW5uaW5nKSByZXR1cm4gcnVubmluZztcbiAgY29uc3QgcnVuID0gaW5zdGFsbE9uZShhcHAsIHNwZWMsIGhvb2tzKS5maW5hbGx5KCgpID0+IHtcbiAgICBpZiAoaW5zdGFsbEluRmxpZ2h0LmdldChzcGVjLmlkKSA9PT0gcnVuKSBpbnN0YWxsSW5GbGlnaHQuZGVsZXRlKHNwZWMuaWQpO1xuICB9KTtcbiAgaW5zdGFsbEluRmxpZ2h0LnNldChzcGVjLmlkLCBydW4pO1xuICByZXR1cm4gcnVuO1xufVxuXG5hc3luYyBmdW5jdGlvbiBpbnN0YWxsT25lKFxuICBhcHA6IHVua25vd24sXG4gIHNwZWM6IENvbXBhbmlvblNwZWMsXG4gIGhvb2tzOiBDb21wYW5pb25JbnN0YWxsSG9va3MsXG4pOiBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+IHtcbiAgY29uc3Qgc3RhZ2UgPSAodGV4dDogc3RyaW5nKTogdm9pZCA9PiBob29rcy5vblN0YWdlPy4odGV4dCk7XG5cbiAgc3RhZ2UoJ+iOt+WPluacgOaWsOeJiOKApicpO1xuICBjb25zdCByZWxlYXNlID0gYXdhaXQgZmV0Y2hMYXRlc3Qoc3BlYyk7XG5cbiAgc3RhZ2UoYOS4i+i9vSAke3JlbGVhc2UudmVyc2lvbn3igKZgKTtcbiAgY29uc3QgYXNzZXRzID0gYXdhaXQgZG93bmxvYWRBc3NldHMoc3BlYywgcmVsZWFzZS50YWcpO1xuICBhc3NlcnRBc3NldCgnbWFpbi5qcycsIGFzc2V0cy5tYWluSnMsIDEwMDApO1xuICBhc3NlcnRBc3NldCgnc3R5bGVzLmNzcycsIGFzc2V0cy5zdHlsZXMsIDEpO1xuXG4gIHN0YWdlKCflhpnlhaXmj5Lku7bnm67lvZXigKYnKTtcbiAgY29uc3QgZGlyID0gcGx1Z2luRGlyT2YoYXBwLCBzcGVjKTtcbiAgYXdhaXQgZW5zdXJlRGlyKGFwcCwgZGlyKTtcbiAgLy8gbWFuaWZlc3Qg5pyA5ZCO5YaZ77ya5Lit6YCU5aSx6LSl5pe2IE9ic2lkaWFuIOS7jeaMieaXp+eJiOWKoOi9ve+8jOS4jeS8mueVmeS4i+OAjOWjsOensOijheWlveWNtOaJk+S4jeW8gOOAjeeahOWdj+adoeebrlxuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vbWFpbi5qc2AsIGFzc2V0cy5tYWluSnMpO1xuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vc3R5bGVzLmNzc2AsIGFzc2V0cy5zdHlsZXMpO1xuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vbWFuaWZlc3QuanNvbmAsIHJlbGVhc2UubWFuaWZlc3RUZXh0KTtcblxuICBzdGFnZSgn5qC45a+55a6J6KOF57uT5p6c4oCmJyk7XG4gIGNvbnN0IGNoZWNrID0gYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKGFwcCwgc3BlYyk7XG4gIGlmICghY2hlY2suaW5zdGFsbGVkIHx8IGNvbXBhcmVWZXJzaW9ucyhjaGVjay52ZXJzaW9uLCByZWxlYXNlLnZlcnNpb24pICE9PSAwKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgYOWuieijheWQjueJiOacrOWvueS4jeS4iu+8iOejgeebmCAke2NoZWNrLnZlcnNpb24gfHwgJ+ivu+S4jeWIsCd977yM5pyf5pybICR7cmVsZWFzZS52ZXJzaW9ufe+8ie+8m+WPr+mHjeivleS4gOasoWAsXG4gICAgKTtcbiAgfVxuXG4gIHN0YWdlKCflkK/nlKjmj5Lku7bigKYnKTtcbiAgY29uc3QgZW5hYmxlZCA9IGF3YWl0IGVuYWJsZVBsdWdpbihhcHAsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uOiByZWxlYXNlLnZlcnNpb24sIGRpciwgZW5hYmxlZCwgdmlhOiBhc3NldHMudmlhIH07XG59XG5cbi8qKiDmiZPlvIDku5PlupPpobXvvIjlronoo4XnqpfnmoQgR2l0SHViIOaMiemSru+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvblJlcG9Vcmwoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRodWIuY29tLyR7c3BlYy5yZXBvU2x1Z31gO1xufVxuIiwgIi8qKlxuICog5YaF572u5YWl5Y+j5pyq5a6J6KOF5pe255qE6K+05piOIC8g5a6J6KOF5bCP56qX44CCXG4gKlxuICog5Lqk5LqS5LiOIGJ6IOmmlumhteOAjOiusOi0puacrCAvIOWkjeS5oOOAjemCo+adoeWklumDqOWFpeWPo+S4gOiHtO+8mlxuICog6K+05piO5a6D5piv5LuA5LmIIOKGkiDngrnjgIzlronoo4XlubbmiZPlvIDjgI3ihpIg6LWwIGNvbXBhbmlvbnMudHMg55qE5a6J6KOF6ZO+6Lev77yIR2l0SHViIOS4uyDihpIg56CB5LqR5aSH77yJXG4gKiDihpIg6KOF5aW96Ieq5Yqo5ZCv55SoIOKGkiDlhbPnqpcg4oaSIOiuqeS9jeW5tuaJk+W8gOWug+OAglxuICovXG5pbXBvcnQgeyBNb2RhbCwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25SZXBvVXJsLFxuICBpbnN0YWxsQ29tcGFuaW9uLFxuICB0eXBlIENvbXBhbmlvblNwZWMsXG59IGZyb20gJy4vY29tcGFuaW9ucyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSW5zdGFsbE1vZGFsT3B0aW9ucyB7XG4gIGFwcDogQXBwO1xuICBzcGVjOiBDb21wYW5pb25TcGVjO1xuICAvKiog5Y2K6KOF77yI55uu5b2V5Zyo44CBbWFuaWZlc3Qg6K+75LiN5Ye677yJ77ya5oyJ6ZKu5pS544CM6YeN5paw5a6J6KOF44CNICovXG4gIGJyb2tlbj86IGJvb2xlYW47XG4gIC8qKiDoo4Xlpb3lubblkK/nlKjlkI7osIPnlKjvvJrosIPnlKjmlrnotJ/otKPorqnkvY3vvIjmlLbotbfpppbpobXvvInlubbmiZPlvIDlr7nmlrkgKi9cbiAgb25JbnN0YWxsZWQ6ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIGV4dGVuZHMgTW9kYWwge1xuICBwcml2YXRlIHNwZWM6IENvbXBhbmlvblNwZWM7XG4gIHByaXZhdGUgYnJva2VuOiBib29sZWFuO1xuICBwcml2YXRlIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgcHJpdmF0ZSBidXN5ID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhZ2VFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGluc3RhbGxCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBsYXRlckJ0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlcG9CdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcihvcHRzOiBJbnN0YWxsTW9kYWxPcHRpb25zKSB7XG4gICAgc3VwZXIob3B0cy5hcHApO1xuICAgIHRoaXMuc3BlYyA9IG9wdHMuc3BlYztcbiAgICB0aGlzLmJyb2tlbiA9ICEhb3B0cy5icm9rZW47XG4gICAgdGhpcy5vbkluc3RhbGxlZCA9IG9wdHMub25JbnN0YWxsZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwsIG1vZGFsRWwsIHRpdGxlRWwgfSA9IHRoaXM7XG4gICAgbW9kYWxFbC5hZGRDbGFzcygnYnotaG9tZS1pbnN0YWxsLW1vZGFsJyk7XG4gICAgLy8g5qCH6aKY5Y+q55WZ5Zyo5YaF5a655Yy655qEIGhlcm8g6YeM77yI5LiOIGJ6IOmmlumhteeahOWuieijheWwj+eql+WQjOeJiOW8j++8ie+8jOWOn+eUn+agh+mimOagj+S4jemHjeWkjeaYvuekulxuICAgIHRpdGxlRWw/LmFkZENsYXNzKCdiei1ob21lLW1vZGFsLXRpdGxlLWhpZGRlbicpO1xuICAgIGNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIGNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS1leHQnKTtcbiAgICBjb250ZW50RWwuc3R5bGUuc2V0UHJvcGVydHkoJy0taHgtYWNjZW50LWJhc2UnLCBDT01QQU5JT05fQ09MT1JbdGhpcy5zcGVjLmlkXSB8fCAnIzVmN2Y1NycpO1xuXG4gICAgLyogLS0tLS0tLS0tLSDlpLTpg6jvvJrlm77moIcgKyDlkI3lrZcgLS0tLS0tLS0tLSAqL1xuICAgIGNvbnN0IGhlcm8gPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1oZXJvJyk7XG4gICAgY29uc3QgaWNvbkJveCA9IGhlcm8uY3JlYXRlU3BhbignYnotaG9tZS1leHQtaWMnKTtcbiAgICBzZXRJY29uKGljb25Cb3gsIHRoaXMuc3BlYy5pY29uKTtcbiAgICBjb25zdCBtZXRhID0gaGVyby5jcmVhdGVEaXYoJ2J6LWhvbWUtZXh0LW1ldGEnKTtcbiAgICBtZXRhLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZXh0LXRpdGxlJywgdGV4dDogdGhpcy5zcGVjLmVudHJ5TmFtZSB9KTtcbiAgICBtZXRhLmNyZWF0ZURpdih7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1zdWInLFxuICAgICAgdGV4dDogYCR7dGhpcy5zcGVjLm5hbWV9IMK3IOeLrOeri+aPkuS7tiR7dGhpcy5icm9rZW4gPyAnIMK3IOWuieijheS4jeWujOaVtO+8jOmHjeijheS4gOS4iycgOiAnJ31gLFxuICAgIH0pO1xuXG4gICAgLyogLS0tLS0tLS0tLSDmj4/ov7DkuI7or7TmmI4gLS0tLS0tLS0tLSAqL1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgY2xzOiAnYnotaG9tZS1leHQtZGVzYycsIHRleHQ6IGNvbXBhbmlvbkRlc2ModGhpcy5zcGVjKSB9KTtcbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1ub3RlJyxcbiAgICAgIHRleHQ6ICflt7LlnKggT2JzaWRpYW4g56S+5Yy65o+S5Lu25biC5Zy65LiK5p6244CC5LiN55So6Lez5Ye65Y675om+77ya54K55LiL6Z2i55qE5oyJ6ZKu5bCx5Lya6KOF5aW944CB6Ieq5Yqo5ZCv55So5bm25omT5byA44CCJyxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g6Zi25q615o+Q56S677yI5a6J6KOF5pe25omN5Ye6546w77yJIC0tLS0tLS0tLS0gKi9cbiAgICB0aGlzLnN0YWdlRWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1zdGFnZScpO1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSB0cnVlO1xuXG4gICAgLyogLS0tLS0tLS0tLSDliqjkvZwgLS0tLS0tLS0tLSAqL1xuICAgIGNvbnN0IGFjdGlvbnMgPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1hY3Rpb25zJyk7XG4gICAgdGhpcy5yZXBvQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1yZXBvJywgdGV4dDogJ0dpdEh1YicgfSk7XG4gICAgdGhpcy5yZXBvQnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICBhY3Rpb25zLmNyZWF0ZVNwYW4oeyBjbHM6ICdiei1ob21lLWV4dC1zcGFjZXInIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4gPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IGNsczogJ2J6LWhvbWUtZXh0LWxhdGVyJywgdGV4dDogJ+eojeWQjicgfSk7XG4gICAgdGhpcy5sYXRlckJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgdGhpcy5pbnN0YWxsQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtaW5zdGFsbCcsXG4gICAgICB0ZXh0OiB0aGlzLmJyb2tlbiA/ICfph43mlrDlronoo4XlubbmiZPlvIAnIDogJ+WuieijheW5tuaJk+W8gCcsXG4gICAgfSk7XG4gICAgdGhpcy5pbnN0YWxsQnRuLnR5cGUgPSAnYnV0dG9uJztcblxuICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdm9pZCB0aGlzLmRvSW5zdGFsbCgpO1xuICAgIHRoaXMubGF0ZXJCdG4ub25jbGljayA9ICgpID0+IHRoaXMuY2xvc2UoKTtcbiAgICB0aGlzLnJlcG9CdG4ub25jbGljayA9ICgpID0+IHdpbmRvdy5vcGVuKGNvbXBhbmlvblJlcG9VcmwodGhpcy5zcGVjKSwgJ19ibGFuaycpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRTdGFnZSh0ZXh0OiBzdHJpbmcsIHRvbmU6ICdpbmZvJyB8ICd3YXJuJyB8ICdiYWQnID0gJ2luZm8nKTogdm9pZCB7XG4gICAgdGhpcy5zdGFnZUVsLmhpZGRlbiA9IGZhbHNlO1xuICAgIHRoaXMuc3RhZ2VFbC5zZXRUZXh0KHRleHQpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtd2FybicsIHRvbmUgPT09ICd3YXJuJyk7XG4gICAgdGhpcy5zdGFnZUVsLnRvZ2dsZUNsYXNzKCdpcy1iYWQnLCB0b25lID09PSAnYmFkJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRvSW5zdGFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5idXN5KSByZXR1cm47XG4gICAgdGhpcy5idXN5ID0gdHJ1ZTtcbiAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+WuieijheS4reKApicpO1xuICAgIHRoaXMuc2V0U3RhZ2UoJ+iOt+WPluacgOaWsOeJiOKApicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCBpbnN0YWxsQ29tcGFuaW9uKHRoaXMuYXBwLCB0aGlzLnNwZWMsIHtcbiAgICAgICAgb25TdGFnZTogKHRleHQpID0+IHRoaXMuc2V0U3RhZ2UodGV4dCksXG4gICAgICB9KTtcbiAgICAgIGlmICghcmVzdWx0LmVuYWJsZWQpIHtcbiAgICAgICAgLy8g5LiJ5Lu25aWX5bey6JC955uY77yM5Y+q5piv5rKh6IO96Ieq5Yqo5ZCv55So77ya6K+05riF5Y675ZOq5byA77yM5Yir5oqK44CM6KOF5aW95LqG44CN6K+05oiQ44CM6KOF5aSx6LSl44CNXG4gICAgICAgIHRoaXMuc2V0U3RhZ2UoYOW3suijheWlvSAke3Jlc3VsdC52ZXJzaW9ufe+8jOS9huayoeiDveiHquWKqOWQr+eUqO+8muWIsOOAjOiuvue9riDihpIg56ys5LiJ5pa55o+S5Lu244CN6YeM5ZCv55SoYCwgJ3dhcm4nKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+WujOaIkCcpO1xuICAgICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHRoaXMuc2V0U3RhZ2UoJ+W3suijheWlve+8jOato+WcqOaJk+W8gOKApicpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgICAgYXdhaXQgdGhpcy5vbkluc3RhbGxlZCgpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnN0IG1lc3NhZ2UgPSBTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpO1xuICAgICAgdGhpcy5zZXRTdGFnZShg5a6J6KOF5aSx6LSl77yaJHttZXNzYWdlfWAsICdiYWQnKTtcbiAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCfph43or5UnKTtcbiAgICAgIHRoaXMuaW5zdGFsbEJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5sYXRlckJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5yZXBvQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICB0aGlzLmJ1c3kgPSBmYWxzZTtcbiAgICB9XG4gIH1cbn1cblxuLyogR2l0SHViIEFib3V0IOeahOS4reaWh+WOn+aWh++8iOS4jiBieiDpppbpobXlhaXlj6PlkIzmupDvvIwyMDI2LTEyLTAxIOWvuei/h++8iSAqL1xuZnVuY3Rpb24gY29tcGFuaW9uRGVzYyhzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgc3dpdGNoIChzcGVjLmlkKSB7XG4gICAgY2FzZSAnYnotcmVhZGVyJzpcbiAgICAgIHJldHVybiAn5oqKIE9ic2lkaWFuIOWPmOaIkOS4gOS4quiDveivu+S5pueahOWcsOaWueOAguahjOmdouerryArIOenu+WKqOerr+OAgeWkmuagvOW8j++8iOWMheaLrCBQREbvvIzmvKvnlLvvvInvvIwnXG4gICAgICAgICsgJ+WkmuivreiogOOAgUFJIOmUmuWumui/vemXriAvIOWFqOS5pumXruetlCAvIOivreS5ieaQnOe0oiAvIOefpeivhuW6k+OAgeemu+e6v+WQrOS5puOAgeWPjOmTvu+8jOe7n+iuoe+8jOaVsOaNruWFqOmDqOacrOWcsOOAgic7XG4gICAgY2FzZSAnYnotcmV2aWV3JzpcbiAgICAgIHJldHVybiAnYnogcmV2aWV3IOaKiuWItuWNoeOAgeaVtOWNoeS6pOe7mSBBSe+8jOiuqeS9oOS4k+azqOmYheivu+S4juWkjeS5oOOAgidcbiAgICAgICAgKyAn5YaF572uIEZTUlMg6Ze06ZqU6YeN5aSN566X5rOV77yM5L6d5o2u6K6w5b+G56iz5a6a5oCn5Yqo5oCB5o6S5pyf77yM5bm25oyJ5L2g55qE5aSN5Lmg6K6w5b2V6Ieq6YCC5bqU5ouf5ZCI5Y+C5pWw44CCJ1xuICAgICAgICArICfnlKjmm7TlsJHnmoTlpI3kuaDmrKHmlbDvvIzorrDlvpfmm7TniaLjgIInO1xuICAgIGNhc2UgJ2J6LWJpbGwnOlxuICAgICAgcmV0dXJuICdBSSDorrDotKbmnKzvvIzmm7Tlv6vjgIHmm7Tlh4bvvIzmm7Tmh4LkvaDjgILorqTllYbmiLfjgIHmoIfms6jliIbmrafjgIHnu5nlu7rorq7jgIHmiKrlm77pgJ/orrDvvIwnXG4gICAgICAgICsgJ+aUtuaUr+OAgeWIhuexu+OAgeiuoumYheS4juW8guW4uOWFqOaOjOaPoeOAgic7XG4gICAgZGVmYXVsdDpcbiAgICAgIHJldHVybiBzcGVjLmRlc2M7XG4gIH1cbn1cbiIsICIvKipcbiAqIOa3u+WKoOWFpeWPo++8mueslOiusCAvIOaWh+S7tiAvIOWbvueJhyAvIOinhumikSAvIOmfs+mikSAvIOmTvuaOpSAvIOiEmuacrCAvIOWRveS7pOOAglxuICog5paH5Lu25LuO5bqT5YaF6YCJ77yM6ZO+5o6l5Y+q5pS25a6J5YWo5Y2P6K6u77yM6ISa5pys5Y+q5pS2IC5qc+OAglxuICovXG5pbXBvcnQge1xuICBBcHAsXG4gIEZ1enp5U3VnZ2VzdE1vZGFsLFxuICBNb2RhbCxcbiAgU2V0dGluZyxcbiAgVEZpbGUsXG4gIHR5cGUgVGV4dENvbXBvbmVudCxcbn0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEVudHJ5VGFyZ2V0S2luZCB9IGZyb20gJy4vcmVnaXN0cnknO1xuaW1wb3J0IHtcbiAgVEFSR0VUX0xBQkVMLFxuICBpbmZlclRhcmdldEtpbmQsXG4gIGlzU2FmZUV4dGVybmFsVXJsLFxuICBuYW1lRnJvbVBhdGgsXG59IGZyb20gJy4vdGFyZ2V0cyc7XG5cbmNvbnN0IEZJTEVfS0lORFM6IEVudHJ5VGFyZ2V0S2luZFtdID0gWydub3RlJywgJ2ZpbGUnLCAnaW1hZ2UnLCAndmlkZW8nLCAnYXVkaW8nLCAnc2NyaXB0J107XG5cbmV4cG9ydCBjbGFzcyBGaWxlU3VnZ2VzdE1vZGFsIGV4dGVuZHMgRnV6enlTdWdnZXN0TW9kYWw8VEZpbGU+IHtcbiAgcHJpdmF0ZSBvbkNob29zZTogKGZpbGU6IFRGaWxlKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBvbkNob29zZTogKGZpbGU6IFRGaWxlKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLm9uQ2hvb3NlID0gb25DaG9vc2U7XG4gICAgdGhpcy5zZXRQbGFjZWhvbGRlcign6YCJ5LiA5Liq5bqT5YaF5paH5Lu24oCmJyk7XG4gIH1cblxuICBnZXRJdGVtcygpOiBURmlsZVtdIHtcbiAgICByZXR1cm4gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZXMoKVxuICAgICAgLnNsaWNlKClcbiAgICAgIC5zb3J0KChhLCBiKSA9PiBhLnBhdGgubG9jYWxlQ29tcGFyZShiLnBhdGgsICd6aC1IYW5zLUNOJykpO1xuICB9XG5cbiAgZ2V0SXRlbVRleHQoZmlsZTogVEZpbGUpOiBzdHJpbmcge1xuICAgIHJldHVybiBmaWxlLnBhdGg7XG4gIH1cblxuICBvbkNob29zZUl0ZW0oZmlsZTogVEZpbGUpOiB2b2lkIHtcbiAgICB0aGlzLm9uQ2hvb3NlKGZpbGUpO1xuICB9XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQWRkRW50cnlQcmVzZXQge1xuICBuYW1lPzogc3RyaW5nO1xuICBwYXRoPzogc3RyaW5nO1xuICB1cmw/OiBzdHJpbmc7XG4gIGtpbmQ/OiBFbnRyeVRhcmdldEtpbmQ7XG59XG5cbmV4cG9ydCBjbGFzcyBBZGRFbnRyeU1vZGFsIGV4dGVuZHMgTW9kYWwge1xuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xuICBwcml2YXRlIHByZXNldDogQWRkRW50cnlQcmVzZXQ7XG4gIHByaXZhdGUga2luZDogRW50cnlUYXJnZXRLaW5kO1xuICBwcml2YXRlIHBhdGhWYWx1ZSA9ICcnO1xuICBwcml2YXRlIHVybFZhbHVlID0gJyc7XG4gIHByaXZhdGUgbmFtZVZhbHVlID0gJyc7XG4gIHByaXZhdGUgaWNvblZhbHVlID0gJyc7XG4gIHByaXZhdGUgZGVzY1ZhbHVlID0gJyc7XG4gIHByaXZhdGUgbGFzdEtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcblxuICBwcml2YXRlIHRhcmdldFNldHRpbmchOiBTZXR0aW5nO1xuICBwcml2YXRlIHRhcmdldElucHV0ITogVGV4dENvbXBvbmVudDtcbiAgcHJpdmF0ZSBicm93c2VCdXR0b246IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2NyaXB0SGludDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcGx1Z2luOiBCekhvbWVQbHVnaW4sIHByZXNldDogQWRkRW50cnlQcmVzZXQgPSB7fSwgb25BZGRlZD86ICgpID0+IHZvaWQpIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIHRoaXMucHJlc2V0ID0gcHJlc2V0O1xuICAgIHRoaXMub25BZGRlZCA9IG9uQWRkZWQ7XG4gICAgdGhpcy5wYXRoVmFsdWUgPSBwcmVzZXQucGF0aCB8fCAnJztcbiAgICB0aGlzLnVybFZhbHVlID0gcHJlc2V0LnVybCB8fCAnJztcbiAgICB0aGlzLm5hbWVWYWx1ZSA9IHByZXNldC5uYW1lIHx8ICcnO1xuICAgIHRoaXMua2luZCA9IHByZXNldC5raW5kIHx8IChwcmVzZXQudXJsID8gJ2xpbmsnIDogKHByZXNldC5wYXRoID8gaW5mZXJUYXJnZXRLaW5kKHByZXNldC5wYXRoKSA6ICdub3RlJykpO1xuICAgIHRoaXMubGFzdEtpbmQgPSB0aGlzLmtpbmQ7XG4gIH1cblxuICBwcml2YXRlIG9uQWRkZWQ/OiAoKSA9PiB2b2lkO1xuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCB9ID0gdGhpcztcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dCgn5re75Yqg5YiwIGJ6IGhvbWUnKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtYWRkLWVudHJ5Jyk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5ZCN56ewJylcbiAgICAgIC5zZXREZXNjKCfpnaLmnb/ph4zmmL7npLrnmoTlkI3lrZcnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHtcbiAgICAgICAgdGV4dC5zZXRQbGFjZWhvbGRlcign5q+U5aaC77ya6aG555uu56yU6K6wJykuc2V0VmFsdWUodGhpcy5uYW1lVmFsdWUpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgICAgdGhpcy5uYW1lVmFsdWUgPSB2O1xuICAgICAgICB9KTtcbiAgICAgICAgdGV4dC5pbnB1dEVsLmZvY3VzKCk7XG4gICAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCfnsbvlnosnKVxuICAgICAgLnNldERlc2MoJ+aWh+S7tuexu+WFpeWPo+S8muaMieexu+Wei+e7meWbvuagh+WSjOminOiJsicpXG4gICAgICAuYWRkRHJvcGRvd24oKGRkKSA9PiB7XG4gICAgICAgIGZvciAoY29uc3Qga2luZCBvZiBbJ25vdGUnLCAnZmlsZScsICdpbWFnZScsICd2aWRlbycsICdhdWRpbycsICdsaW5rJywgJ3NjcmlwdCcsICdjb21tYW5kJ10gYXMgRW50cnlUYXJnZXRLaW5kW10pIHtcbiAgICAgICAgICBkZC5hZGRPcHRpb24oa2luZCwgVEFSR0VUX0xBQkVMW2tpbmRdKTtcbiAgICAgICAgfVxuICAgICAgICBkZC5zZXRWYWx1ZSh0aGlzLmtpbmQpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgICAgLy8g5o2i57G75Z6L5YmN5oqK5b2T5YmN6L6T5YWl5a2Y5Zue5a+55bqU5qe95L2N77yM5Yir5oqK6Lev5b6E5YaZ6L+bIFVSTFxuICAgICAgICAgIGlmICh0aGlzLmxhc3RLaW5kID09PSAnbGluaycpIHRoaXMudXJsVmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCk7XG4gICAgICAgICAgZWxzZSB0aGlzLnBhdGhWYWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKTtcbiAgICAgICAgICB0aGlzLmtpbmQgPSB2IGFzIEVudHJ5VGFyZ2V0S2luZDtcbiAgICAgICAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICAgICAgICAgIHRoaXMucmVmcmVzaFRhcmdldCgpO1xuICAgICAgICB9KTtcbiAgICAgIH0pO1xuXG4gICAgdGhpcy50YXJnZXRTZXR0aW5nID0gbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+ebruaghycpXG4gICAgICAuc2V0RGVzYygn5bqT5YaF5paH5Lu26Lev5b6EIC8g5aSW6YOo6ZO+5o6lIC8g5ZG95LukIGlkJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG4gICAgICAgIHRoaXMudGFyZ2V0SW5wdXQgPSB0ZXh0O1xuICAgICAgICB0ZXh0LnNldFZhbHVlKHRoaXMuY3VycmVudFRhcmdldFZhbHVlKCkpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgICAgaWYgKHRoaXMua2luZCA9PT0gJ2xpbmsnKSB0aGlzLnVybFZhbHVlID0gdjtcbiAgICAgICAgICBlbHNlIHRoaXMucGF0aFZhbHVlID0gdjtcbiAgICAgICAgfSk7XG4gICAgICB9KVxuICAgICAgLmFkZEJ1dHRvbigoYnRuKSA9PiB7XG4gICAgICAgIHRoaXMuYnJvd3NlQnV0dG9uID0gYnRuLmJ1dHRvbkVsO1xuICAgICAgICBidG4uc2V0QnV0dG9uVGV4dCgn6YCJ5oup5paH5Lu2Jykub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgbmV3IEZpbGVTdWdnZXN0TW9kYWwodGhpcy5hcHAsIChmaWxlKSA9PiB7XG4gICAgICAgICAgICB0aGlzLnBhdGhWYWx1ZSA9IGZpbGUucGF0aDtcbiAgICAgICAgICAgIHRoaXMubGFzdEtpbmQgPSB0aGlzLmtpbmQ7XG4gICAgICAgICAgICB0aGlzLnRhcmdldElucHV0LnNldFZhbHVlKGZpbGUucGF0aCk7XG4gICAgICAgICAgICBpZiAoIXRoaXMubmFtZVZhbHVlLnRyaW0oKSkge1xuICAgICAgICAgICAgICB0aGlzLm5hbWVWYWx1ZSA9IG5hbWVGcm9tUGF0aChmaWxlLnBhdGgpO1xuICAgICAgICAgICAgICBpZiAodGhpcy5uYW1lSW5wdXQpIHRoaXMubmFtZUlucHV0LnZhbHVlID0gdGhpcy5uYW1lVmFsdWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSkub3BlbigpO1xuICAgICAgICB9KTtcbiAgICAgIH0pO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WbvuaghycpXG4gICAgICAuc2V0RGVzYygnbHVjaWRlIOWbvuagh+WQje+8m+eVmeepuuaMieexu+Wei+iHquWKqCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4gdGV4dC5zZXRQbGFjZWhvbGRlcignZmlsZS10ZXh0Jykub25DaGFuZ2UoKHYpID0+IHtcbiAgICAgICAgdGhpcy5pY29uVmFsdWUgPSB2LnRyaW0oKTtcbiAgICAgIH0pKTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflia/moIfpopgnKVxuICAgICAgLnNldERlc2MoJ+WPr+mAie+8m+eVmeepuuaYvuekuuaWh+S7tui3r+W+hCAvIOmTvuaOpScpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4gdGV4dC5zZXRQbGFjZWhvbGRlcign5LiA5Y+l6K+d6K+05piOJykub25DaGFuZ2UoKHYpID0+IHtcbiAgICAgICAgdGhpcy5kZXNjVmFsdWUgPSB2LnRyaW0oKTtcbiAgICAgIH0pKTtcblxuICAgIHRoaXMuc2NyaXB0SGludCA9IGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICAgIHRleHQ6ICfohJrmnKzlhaXlj6PkvJrlnKjngrnlh7vml7bmiafooYwgLmpzIOaWh+S7tu+8jOiDveiuv+mXriBPYnNpZGlhbiBBUEkg5LiO5pys5py65paH5Lu277yb5Y+q5re75Yqg5L2g5L+h5Lu755qE6ISa5pys44CCJyxcbiAgICB9KTtcblxuICAgIGNvbnN0IGFjdGlvbnMgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1mb3JtLWFjdGlvbnMnIH0pO1xuICAgIGNvbnN0IGNhbmNlbCA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgdGV4dDogJ+WPlua2iCcgfSk7XG4gICAgY2FuY2VsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jbG9zZSgpKTtcbiAgICBjb25zdCBzdWJtaXQgPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICfmt7vliqAnLCBjbHM6ICdtb2QtY3RhJyB9KTtcbiAgICBzdWJtaXQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oe1xuICAgICAgICBuYW1lOiB0aGlzLm5hbWVWYWx1ZSxcbiAgICAgICAga2luZDogdGhpcy5raW5kLFxuICAgICAgICBwYXRoOiB0aGlzLmtpbmQgPT09ICdsaW5rJyA/IHVuZGVmaW5lZCA6IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCksXG4gICAgICAgIHVybDogdGhpcy5raW5kID09PSAnbGluaycgPyB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpIDogdW5kZWZpbmVkLFxuICAgICAgICBpY29uOiB0aGlzLmljb25WYWx1ZSB8fCB1bmRlZmluZWQsXG4gICAgICAgIGRlc2M6IHRoaXMuZGVzY1ZhbHVlIHx8IHVuZGVmaW5lZCxcbiAgICAgIH0pO1xuICAgICAgaWYgKG9rKSB7XG4gICAgICAgIHRoaXMub25BZGRlZD8uKCk7XG4gICAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMubmFtZUlucHV0ID0gY29udGVudEVsLnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJy5iei1ob21lLWFkZC1lbnRyeSBpbnB1dCcpO1xuICAgIHRoaXMucmVmcmVzaFRhcmdldCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBuYW1lSW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gIH1cblxuICBwcml2YXRlIGN1cnJlbnRUYXJnZXRWYWx1ZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmtpbmQgPT09ICdsaW5rJyA/IHRoaXMudXJsVmFsdWUgOiB0aGlzLnBhdGhWYWx1ZTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmcmVzaFRhcmdldCgpOiB2b2lkIHtcbiAgICBjb25zdCBpc0xpbmsgPSB0aGlzLmtpbmQgPT09ICdsaW5rJztcbiAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0TmFtZShpc0xpbmsgPyAn6ZO+5o6lJyA6IHRoaXMua2luZCA9PT0gJ2NvbW1hbmQnID8gJ+WRveS7pCBpZCcgOiAn5paH5Lu26Lev5b6EJyk7XG4gICAgdGhpcy50YXJnZXRJbnB1dC5zZXRQbGFjZWhvbGRlcihcbiAgICAgIGlzTGluayA/ICdodHRwczovL+KApicgOiB0aGlzLmtpbmQgPT09ICdjb21tYW5kJyA/ICdwbHVnaW4taWQ6Y29tbWFuZC1pZCcgOiAn56yU6K6wL+mhueebri/mlofku7YubWQnLFxuICAgICk7XG4gICAgdGhpcy50YXJnZXRJbnB1dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnRUYXJnZXRWYWx1ZSgpKTtcbiAgICBpZiAodGhpcy5icm93c2VCdXR0b24pIHtcbiAgICAgIHRoaXMuYnJvd3NlQnV0dG9uLnN0eWxlLmRpc3BsYXkgPSBGSUxFX0tJTkRTLmluY2x1ZGVzKHRoaXMua2luZCkgPyAnJyA6ICdub25lJztcbiAgICB9XG4gICAgaWYgKHRoaXMuc2NyaXB0SGludCkge1xuICAgICAgdGhpcy5zY3JpcHRIaW50LnN0eWxlLmRpc3BsYXkgPSB0aGlzLmtpbmQgPT09ICdzY3JpcHQnID8gJycgOiAnbm9uZSc7XG4gICAgfVxuICAgIGlmIChpc0xpbmspIHtcbiAgICAgIGNvbnN0IHZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKTtcbiAgICAgIGlmICh2YWx1ZSAmJiAhaXNTYWZlRXh0ZXJuYWxVcmwodmFsdWUpKSB7XG4gICAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5aSW6YOo6ZO+5o6lJyk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLmtpbmQgPT09ICdjb21tYW5kJykge1xuICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ09ic2lkaWFuIOWRveS7pCBpZO+8jOavlOWmgiB3b3Jrc3BhY2U6c3BsaXQtcmlnaHQnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+W6k+WGheaWh+S7tui3r+W+hO+8m+S5n+WPr+S7peeCueWPs+S+p+mAieaLqScpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8qKlxuICog5Y2V5Lu96Z2i5p2/5Ymv5pys55qE5YWl5Y+j5Yu+6YCJ77ya6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5Yir55qE5Ymv5pys5LuN5oyJ6Ieq5bex55qE5riF5Y2V5pi+56S644CCXG4gKi9cbmltcG9ydCB7IEFwcCwgTW9kYWwsIFNldHRpbmcgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7IFRBUkdFVF9MQUJFTCwgdGFyZ2V0T2YgfSBmcm9tICcuL3RhcmdldHMnO1xuXG5leHBvcnQgY2xhc3MgQ29weUVudHJpZXNNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBjb3B5SWQ6IHN0cmluZztcbiAgcHJpdmF0ZSBvbkNoYW5nZWQ/OiAoKSA9PiB2b2lkO1xuICBwcml2YXRlIGxpc3RFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNvdW50RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmaWx0ZXIgPSAnJztcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcGx1Z2luOiBCekhvbWVQbHVnaW4sIGNvcHlJZDogc3RyaW5nLCBvbkNoYW5nZWQ/OiAoKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLmNvcHlJZCA9IGNvcHlJZDtcbiAgICB0aGlzLm9uQ2hhbmdlZCA9IG9uQ2hhbmdlZDtcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCB9ID0gdGhpcztcbiAgICBjb25zdCBuYW1lID0gdGhpcy5wbHVnaW4uY29weU5hbWUodGhpcy5jb3B5SWQpO1xuICAgIHRoaXMudGl0bGVFbC5zZXRUZXh0KGDphY3nva7lhaXlj6MgwrcgJHtuYW1lfWApO1xuICAgIGNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS1jb3B5LWVudHJpZXMnKTtcblxuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHtcbiAgICAgIHRleHQ6ICfli77pgInlnKjov5nku73pnaLmnb/ph4zmmL7npLrnmoTlhaXlj6PjgILpmpDol4/lj6rlvbHlk43lvZPliY3lia/mnKzvvIzlhbbku5blia/mnKzkuI3lj5flvbHlk43jgIInLFxuICAgICAgY2xzOiAnYnotaG9tZS1mb3JtLWhpbnQnLFxuICAgIH0pO1xuXG4gICAgY29uc3QgdG9vbHMgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLXRvb2xzJyB9KTtcbiAgICBjb25zdCBzZWFyY2ggPSB0b29scy5jcmVhdGVFbCgnaW5wdXQnLCB7XG4gICAgICB0eXBlOiAnc2VhcmNoJyxcbiAgICAgIHBsYWNlaG9sZGVyOiAn562b6YCJ5YWl5Y+j4oCmJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZW50cmllcy1zZWFyY2gnLFxuICAgIH0pO1xuICAgIHNlYXJjaC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIHRoaXMuZmlsdGVyID0gc2VhcmNoLnZhbHVlLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3QgYWxsQnRuID0gdG9vbHMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgdGV4dDogJ+WFqOmAiScgfSk7XG4gICAgYWxsQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5wbHVnaW4ucmVzZXRDb3B5RW50cmllcyh0aGlzLmNvcHlJZCk7XG4gICAgICB0aGlzLnJlbmRlckxpc3QoKTtcbiAgICB9KTtcbiAgICBjb25zdCBub25lQnRuID0gdG9vbHMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgdGV4dDogJ+WFqOS4jemAiScgfSk7XG4gICAgbm9uZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgICAgZm9yIChjb25zdCBlbnRyeSBvZiBhbGwpIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsIHRydWUpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgdGhpcy5jb3VudEVsID0gdG9vbHMuY3JlYXRlRWwoJ3NwYW4nLCB7IGNsczogJ2J6LWhvbWUtZW50cmllcy1jb3VudCcgfSk7XG5cbiAgICB0aGlzLmxpc3RFbCA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWVudHJpZXMtbGlzdCcgfSk7XG4gICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgdGhpcy5vbkNoYW5nZWQ/LigpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJMaXN0KCk6IHZvaWQge1xuICAgIHRoaXMubGlzdEVsLmVtcHR5KCk7XG4gICAgY29uc3QgYWxsID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XG4gICAgY29uc3Qgc2hvd24gPSBhbGwuZmlsdGVyKChlbnRyeSkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmZpbHRlcikgcmV0dXJuIHRydWU7XG4gICAgICBjb25zdCBoYXkgPSBgJHtlbnRyeS5uYW1lfSAke2VudHJ5LmlkfSAke2VudHJ5LmRlc2MgfHwgJyd9YC50b0xvd2VyQ2FzZSgpO1xuICAgICAgcmV0dXJuIGhheS5pbmNsdWRlcyh0aGlzLmZpbHRlcik7XG4gICAgfSk7XG4gICAgY29uc3QgdmlzaWJsZUNvdW50ID0gYWxsLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHt2aXNpYmxlQ291bnR9IC8gJHthbGwubGVuZ3RofWApO1xuXG4gICAgaWYgKCFzaG93bi5sZW5ndGgpIHtcbiAgICAgIHRoaXMubGlzdEVsLmNyZWF0ZUVsKCdwJywgeyB0ZXh0OiAn5rKh5pyJ5Yy56YWN55qE5YWl5Y+j44CCJywgY2xzOiAnYnotaG9tZS1mb3JtLWhpbnQnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IGVudHJ5IG9mIHNob3duKSB0aGlzLnJlbmRlclJvdyhlbnRyeSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclJvdyhlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkIHtcbiAgICBjb25zdCB0YXJnZXQgPSB0YXJnZXRPZihlbnRyeSk7XG4gICAgY29uc3Qga2luZCA9IHRhcmdldCA/IFRBUkdFVF9MQUJFTFt0YXJnZXQua2luZF0gOiAnJztcbiAgICBjb25zdCBwYXJ0cyA9IFt0YXJnZXQ/LnBhdGgsIHRhcmdldD8udXJsLCBlbnRyeS5kZXNjXS5maWx0ZXIoQm9vbGVhbikgYXMgc3RyaW5nW107XG4gICAgY29uc3Qgcm93ID0gbmV3IFNldHRpbmcodGhpcy5saXN0RWwpXG4gICAgICAuc2V0TmFtZShlbnRyeS5uYW1lKVxuICAgICAgLnNldERlc2MoW2tpbmQsIGVudHJ5Lm93bmVyIHx8ICcnLCBwYXJ0c1swXSB8fCAnJ10uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyDCtyAnKSk7XG4gICAgcm93LmFkZFRvZ2dsZSgodG9nZ2xlKSA9PiB7XG4gICAgICB0b2dnbGVcbiAgICAgICAgLnNldFZhbHVlKCF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQpKVxuICAgICAgICAub25DaGFuZ2UoKHZhbHVlKSA9PiB7XG4gICAgICAgICAgdGhpcy5wbHVnaW4uc2V0Q29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlbnRyeS5pZCwgIXZhbHVlKTtcbiAgICAgICAgICBjb25zdCBjb3VudCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpXG4gICAgICAgICAgICAuZmlsdGVyKChlKSA9PiAhdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGUuaWQpKS5sZW5ndGg7XG4gICAgICAgICAgdGhpcy5jb3VudEVsLnNldFRleHQoYOaYvuekuiAke2NvdW50fSAvICR7dGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCkubGVuZ3RofWApO1xuICAgICAgICB9KTtcbiAgICB9KTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFXQSxJQUFBQSxvQkFBZ0Q7OztBQ1V6QyxJQUFNLGtCQUEwQztBQUFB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Q0Y7QUFTQSxTQUFTLGFBQWEsS0FBYyxJQUFxQjtBQTU4Q3pEO0FBNjhDRSxRQUFNLFlBQVksZ0NBQXFDLGFBQXJDLG1CQUErQztBQUNqRSxTQUFPLENBQUMsQ0FBQyxZQUFZLE9BQU8sVUFBVSxlQUFlLEtBQUssVUFBVSxFQUFFO0FBQ3hFO0FBRUEsU0FBUyxNQUFNLElBQTJCO0FBQ3hDLFNBQU8sSUFBSSxRQUFRLENBQUMsWUFBWSxXQUFXLFNBQVMsRUFBRSxDQUFDO0FBQ3pEO0FBRUEsZUFBZSxlQUFlLEtBQWMsSUFBWSxXQUFxQztBQUMzRixRQUFNLFdBQVcsS0FBSyxJQUFJLElBQUk7QUFDOUIsS0FBRztBQUNELFFBQUksYUFBYSxLQUFLLEVBQUUsRUFBRyxRQUFPO0FBQ2xDLFVBQU0sTUFBTSxHQUFHO0FBQUEsRUFDakIsU0FBUyxLQUFLLElBQUksSUFBSTtBQUN0QixTQUFPLGFBQWEsS0FBSyxFQUFFO0FBQzdCOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiX2EiLCAiX2IiLCAiZSIsICJ3cmFwIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAic2l6ZSIsICJlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiU1BMSVRfS0VZIiwgImVzY2FwZUh0bWwiLCAicGFkMiIsICJpbXBvcnRfb2JzaWRpYW4iLCAidGV4dCIsICJ2ZXJzaW9uIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgIl9hIiwgImUiXQp9Cg==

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
      list.innerHTML = this.selectedDay ? '<div class="bzhm-tl-empty">这一天没有记录<br><span>切换到今天，看看最近的动作</span></div>' : '<div class="bzhm-tl-empty">还没有动作<br><span>打开左边任意入口，动作会出现在这里</span></div>';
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
      <span class="bzhm-empty-d">在设置里添加入口，或安装 bz 后自动接入。</span>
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
            <div class="bzhm-entries" aria-label="入口"></div>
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
    menu.innerHTML = `<div class="bzhm-fmenu-h"><span class="bzhm-lbl">切换形态</span><span class="bzhm-fmenu-copy" title="${escapeHtml(this.copyName)}">${escapeHtml(this.copyName)}</span><span class="bzhm-cnt">${shapes.length}</span><button type="button" class="bzhm-fmenu-x" data-menu-close aria-label="关闭">${icon("x", 12)}</button></div><div class="bzhm-fmenu-list">` + shapes.map(([kind, label]) => {
      const on = kind === this.hostKind;
      return `<button type="button" class="bzhm-fmi${on ? " on" : ""}" role="option" aria-selected="${on}" data-menu-form="${kind}"><span class="bzhm-fmi-ic">${icon(kind, 14)}</span><span class="bzhm-fmi-n">${label}</span><span class="bzhm-fmi-c">${icon("check", 12)}</span></button>`;
    }).join("") + `</div><div class="bzhm-fmenu-f">${icon("grip", 10)}<span>拖住顶部横杠，也能直接停靠</span></div>`;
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
var _PaperOverlay = class _PaperOverlay {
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
    /** 打开弹层前的触发元素：关闭后把焦点还回面板，不让焦点落在背景 Obsidian */
    this.triggerEl = null;
    this.app = app;
    this.plugin = plugin;
    this.copyId = copyId;
  }
  openAdd(back = null, opts = {}) {
    this.returnTo = back;
    this.mode = "add";
    this.addKind = "all";
    this.addQuery = "";
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }
  /** 文件菜单 / 当前笔记：直接带着路径打开，落在「自定义」那一行 */
  openAddForPath(path, back = null, opts = {}) {
    this.returnTo = back;
    this.mode = "add";
    this.addKind = "all";
    this.addQuery = path;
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
    ], form, "默认形态"))}
        ${this.setRowHTML("缩略形态", "悬停短暂展开，移开自动收起", this.switchHTML("hover-expand", this.plugin.hoverExpand, "缩略形态"))}
        ${this.setRowHTML("恢复上次位置", "重启后回到上次的落点与尺寸", this.switchHTML("restore-float", this.plugin.restoreFloat, "恢复上次位置"))}
        ${this.setRowHTML(
      "拖动引导",
      "首次打开时提示拖住顶部横杠停靠到任意位置；可以随时再看一次",
      '<button type="button" class="bzhm-mdl-link" data-replay-hint>再看一次</button>'
    )}
      </div>
      <div class="bzhm-set-group"><h5>外观</h5>
        ${this.setRowHTML("动效", "完整 / 轻 / 关；系统开启「减少动效」时按关处理", this.segmentHTML("motion", [
      { v: "full", n: "完整" },
      { v: "lite", n: "轻" },
      { v: "off", n: "关" }
    ], this.plugin.motionPref, "动效档位"))}
        ${this.setRowHTML("舒适密度", "辅助文字放大一档、行距略松；浅色 / 深色都即时生效", this.switchHTML("density", this.plugin.density === "comfort", "舒适密度"))}
      </div>
      <div class="bzhm-set-group"><h5>浮窗</h5>
        ${this.setRowHTML("默认尺寸", "预设只影响下次首开；当前尺寸拖动浮窗右下角即可改", this.segmentHTML("size", [
      { v: "840", n: "840 × 600" },
      { v: "720", n: "720 × 520" },
      { v: "last", n: "跟随上次" }
    ], this.plugin.sizePreset, "默认尺寸预设"))}
        ${this.setRowHTML("两栏比例", `入口 ${pct}% · 时间线 ${100 - pct}%`, `<button type="button" class="bzhm-mdl-link" data-split-reset>复位 46%</button>`)}
      </div>
      <div class="bzhm-set-group"><h5>脚本</h5>
        ${this.setRowHTML("执行脚本前确认", "关掉后，点击脚本入口会直接执行，不再弹确认窗。只建议在自己完全信任的库里关。", this.switchHTML("script-confirm", this.plugin.getData().confirmScripts !== false, "执行脚本前确认"))}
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
        ${this.switchHTML(`entry:${e.id}`, !hidden, `显示入口 ${e.name}`)}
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
      tab.focus();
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
      new import_obsidian6.Notice("拖动引导待宿主侧接入 replayGripHint()");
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
  renderAdd() {
    if (!this.layer || this.mode !== "add") return;
    this.mount(this.addHTML(), { quiet: true });
    this.focusAddSearch();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvbWFpbi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9rbm93bi50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9yZWdpc3RyeS50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9wYW5lbC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy9ob3N0L2hvc3QudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvaG9zdC92aWV3LnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL3BhcGVyLW92ZXJsYXlzLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvbXBhbmlvbnMudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvY29uZmlybS1tb2RhbC50cyIsICIuLi8uLi8uLi8uLi8uLi9PYnNpZGlhbi9iei1ob21lL3NyYy90YXJnZXRzLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2JlaGF2aW9yLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2luc3RhbGwtbW9kYWwudHMiLCAiLi4vLi4vLi4vLi4vLi4vT2JzaWRpYW4vYnotaG9tZS9zcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgIi4uLy4uLy4uLy4uLy4uL09ic2lkaWFuL2J6LWhvbWUvc3JjL2NvcHktZW50cmllcy1tb2RhbC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXHJcbiAqIGJ6IGhvbWUg4oCUIOmAmueUqOWFpeWPoyArIOWPr+WBnOmdoOWkluWjs+OAglxyXG4gKlxyXG4gKiDmnKzouqvkuI3muLLmn5Pku7vkvZXln5/nmoTlhoXlrrnvvJrlhaXlj6PmnaXoh6rjgIzlhoXnva7nmoTkuInkuKrphY3lpZfmj5Lku7bjgI0rXHJcbiAqIOOAjOiHquWKqOWPkeeOsOWFtuS7luaPkuS7tueahCAqLW9wZW4g5ZG95Luk44CNK+OAjOaJi+WKqOa3u+WKoOeahOeslOiusC/mlofku7Yv6ZO+5o6lL+iEmuacrOOAjStcclxuICog44CM5YW25LuW5o+S5Lu26YCa6L+HIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIg5Li75Yqo5rOo5YaM44CN44CCXHJcbiAqXHJcbiAqIOavj+S4quOAjOWJr+acrOOAjeaYr+S4gOWll+eLrOeri+eahCBQYW5lbCArIEhvc3RNYW5hZ2VyICsgdmlldyB0eXBl77yaXHJcbiAqIOWkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym+KApuKApu+8jFxyXG4gKiDmr4/ku73lia/mnKzlkIToh6rpmpDol4/kuI3lkIznmoTlhaXlj6PjgIJcclxuICovXHJcbmltcG9ydCB7IE5vdGljZSwgUGxhdGZvcm0sIFBsdWdpbiwgVEZpbGUgfSBmcm9tICdvYnNpZGlhbic7XHJcbmltcG9ydCB7XHJcbiAgQlJJREdFX0tFWSxcclxuICBFbnRyeVJlZ2lzdHJ5LFxyXG4gIHR5cGUgQnpIb21lQnJpZGdlLFxyXG4gIHR5cGUgQnpIb21lRW50cnksXHJcbiAgdHlwZSBFbnRyeVRhcmdldCxcclxuICB0eXBlIEVudHJ5VGFyZ2V0S2luZCxcclxufSBmcm9tICcuL3JlZ2lzdHJ5JztcclxuaW1wb3J0IHsgUGFuZWwsIHR5cGUgQmFkZ2VLaW5kLCB0eXBlIFBhbmVsUmVjZW50LCB0eXBlIFBhbmVsVGltZWxpbmVJdGVtLCB0eXBlIFF1aWNrS2luZCB9IGZyb20gJy4vcGFuZWwnO1xyXG5pbXBvcnQgeyBIb3N0TWFuYWdlciwgdHlwZSBIb3N0S2luZCB9IGZyb20gJy4vaG9zdC9ob3N0JztcclxuaW1wb3J0IHsgSG9tZVZpZXcsIGhvbWVWaWV3VHlwZSB9IGZyb20gJy4vaG9zdC92aWV3JztcclxuaW1wb3J0IHsgUGFwZXJPdmVybGF5IH0gZnJvbSAnLi9wYXBlci1vdmVybGF5cyc7XHJcbmltcG9ydCB7IHJlYWRCZWhhdmlvclRpbWVsaW5lIH0gZnJvbSAnLi9iZWhhdmlvcic7XHJcbmltcG9ydCB7XHJcbiAgQ09NUEFOSU9OUyxcclxuICBDT01QQU5JT05fQ09MT1IsXHJcbiAgY29tcGFuaW9uT2YsXHJcbiAgZW5hYmxlQ29tcGFuaW9uLFxyXG4gIGlzQ29tcGFuaW9uSGVhbHRoeSxcclxuICByZWFkQ29tcGFuaW9uU3RhdGUsXHJcbiAgdHlwZSBDb21wYW5pb25TdGF0ZSxcclxuICB0eXBlIENvbXBhbmlvblNwZWMsXHJcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcclxuaW1wb3J0IHsgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIH0gZnJvbSAnLi9pbnN0YWxsLW1vZGFsJztcclxuaW1wb3J0IHsgQ09NUEFOSU9OX09SREVSIH0gZnJvbSAnLi9rbm93bic7XHJcbmltcG9ydCB7XHJcbiAgVEFSR0VUX0NPTE9SLFxyXG4gIFRBUkdFVF9JQ09OLFxyXG4gIGJhZGdlT2ZUYXJnZXQsXHJcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXHJcbiAgdGFyZ2V0T2YsXHJcbn0gZnJvbSAnLi90YXJnZXRzJztcclxuaW1wb3J0IHsgRmlsZVN1Z2dlc3RNb2RhbCB9IGZyb20gJy4vYWRkLWVudHJ5LW1vZGFsJztcclxuaW1wb3J0IHsgQ29uZmlybU1vZGFsIH0gZnJvbSAnLi9jb25maXJtLW1vZGFsJztcclxuaW1wb3J0IHsgQ29weUVudHJpZXNNb2RhbCB9IGZyb20gJy4vY29weS1lbnRyaWVzLW1vZGFsJztcclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgQ29weURhdGEge1xyXG4gIGlkOiBzdHJpbmc7XHJcbiAgbmFtZTogc3RyaW5nO1xyXG4gIGtpbmQ/OiBzdHJpbmc7XHJcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xyXG4gIGZsb2F0U2l6ZT86IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGw7XHJcbiAgLyoqIOi/meS7veWJr+acrOS4jeaYvuekuueahOWFpeWPoyBpZCAqL1xyXG4gIGhpZGRlbj86IHN0cmluZ1tdO1xyXG4gIC8qKiDpppbmrKHmi5bliqjlvJXlr7zvvJrlt7Lnu4/lgZzpnaDov4fvvIjmsLjkuYXmlLbotbfmj5DnpLrvvIkgKi9cclxuICBncmlwSGludERvbmU/OiBib29sZWFuO1xyXG4gIC8qKiDpppbmrKHmi5bliqjlvJXlr7zvvJrmiZPlvIDov4flh6DmrKHvvIjliY0gMyDmrKHluLjmmL4gZ3JpcO+8iSAqL1xyXG4gIGdyaXBPcGVucz86IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IGludGVyZmFjZSBTdG9yZWRFbnRyeSB7XHJcbiAgaWQ6IHN0cmluZztcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgaWNvbj86IHN0cmluZztcclxuICBjb2xvcj86IHN0cmluZztcclxuICBkZXNjPzogc3RyaW5nO1xyXG4gIHRhcmdldDogRW50cnlUYXJnZXQ7XHJcbn1cclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgUGx1Z2luRGF0YSB7XHJcbiAgY29waWVzPzogQ29weURhdGFbXTtcclxuICBhY3RpdmU/OiBzdHJpbmc7XHJcbiAgY3VzdG9tPzogU3RvcmVkRW50cnlbXTtcclxuICBjb25maXJtU2NyaXB0cz86IGJvb2xlYW47XHJcbiAgLyoqIOm7mOiupOW9ouaAge+8mua1rueqlyAvIOW6leagjyAvIOS4iuasoe+8m+WPquW9seWTjeS5i+WQjuaJk+W8gOeahOmdouadvyAqL1xyXG4gIGRlZmF1bHRGb3JtPzogJ2Zsb2F0JyB8ICdib3R0b20nIHwgJ2xhc3QnO1xyXG4gIC8qKiDnvKnnlaXlvaLmgIHmmK/lkKbmgqzlgZznn63mmoLlsZXlvIAgKi9cclxuICBob3ZlckV4cGFuZD86IGJvb2xlYW47XHJcbiAgLyoqIOmHjeWQr+WQjuaYr+WQpuWbnuWIsOS4iuasoeeahOiQveeCueS4juWwuuWvuCAqL1xyXG4gIHJlc3RvcmVGbG9hdD86IGJvb2xlYW47XHJcbiAgLyoqIOaYr+WQpuiusOW9lSBMMiDliqjkvZzliLDml7bpl7Tnur8gKi9cclxuICByZWNvcmRUaW1lbGluZT86IGJvb2xlYW47XHJcbiAgLyoqIOaXtumXtOe6v+S/neeVmeiMg+WbtO+8iOWkqe+8iSAqL1xyXG4gIHRpbWVsaW5lRGF5cz86IDcgfCAzMCB8IDkwO1xyXG4gIC8qKiDmnIDov5HmiZPlvIDov4fnmoTlhaXlj6PvvJrot6jlia/mnKzjgIHmjInml7bpl7TlgJLluo/vvIzmnIDlpJrnlZkgMTYg5p2hICovXHJcbiAgcmVjZW50PzogQXJyYXk8eyBpZDogc3RyaW5nOyBhdDogbnVtYmVyIH0+O1xyXG4gIC8qKiDnlKjmiLflnKjorr7nva7pobXmi5bov4fkuYvlkI7nmoTlhajlsYDpnaLmnb/lhaXlj6Ppobrluo/vvIhpZCDliJfooajvvJvmnKrliJfliLDnmoTmjInljp8gb3JkZXIg5o6S5Zyo5ZCO6Z2i77yJICovXHJcbiAgZW50cnlPcmRlcj86IHN0cmluZ1tdO1xyXG4gIC8qKiDliqjmlYjmoaPkvY3vvJrlrozmlbQgLyDovbsgLyDlhbPvvJvlj6blj5fns7vnu5/jgIzlh4/lsJHliqjmlYjjgI3lvbHlk40gKi9cclxuICBtb3Rpb24/OiAnZnVsbCcgfCAnbGl0ZScgfCAnb2ZmJztcclxuICAvKiog6aaW5qyh5omT5byA5rWu56qX55qE5bC65a+46aKE6K6+ICovXHJcbiAgc2l6ZVByZXNldD86ICc4NDAnIHwgJzcyMCcgfCAnbGFzdCc7XHJcbiAgLyoqIOi+heWKqeWtl+WPt+WvhuW6pu+8muagh+WHhiAvIOiIkumAgiAqL1xyXG4gIGRlbnNpdHk/OiAnbm9ybWFsJyB8ICdjb21mb3J0JztcclxuICAvKiog55So5oi354K544CM5riF56m66K6w5b2V44CN55qE5pe26Ze077ya5pep5LqO5a6D55qE6KGM5Li65rWB5LiN5YaN5pi+56S677yM5LmL5ZCO55qE5paw5Yqo5L2c54Wn5bi45Ye6546wICovXHJcbiAgYmVoYXZpb3JDbGVhcmVkQXQ/OiBudW1iZXI7XHJcbiAgLyoqIOaXp+eJiOWNlemdouadv+Wtl+aute+8jOS7heeUqOS6jui/geenuyAqL1xyXG4gIGtpbmQ/OiBzdHJpbmc7XHJcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xyXG4gIGZsb2F0U2l6ZT86IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGw7XHJcbiAgaGlkZGVuPzogc3RyaW5nW107XHJcbn1cclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgQ29weVJ1bnRpbWUge1xyXG4gIGRhdGE6IENvcHlEYXRhO1xyXG4gIHBhbmVsOiBQYW5lbDtcclxuICBob3N0OiBIb3N0TWFuYWdlcjtcclxuICBwYXBlcjogUGFwZXJPdmVybGF5O1xyXG59XHJcblxyXG4vKiog5YaF572u5o+S5Lu25YWl5Y+j562J55qE5ZG95Luk5rOo5YaM5LiK6ZmQ77ya5Yia5ZCv55So5pe2IGNvbW1hbmRzIOihqOimgeetiSBvbmxvYWQg6LeR5a6MICovXHJcbmNvbnN0IENPTU1BTkRfV0FJVF9NUyA9IDEyMDAwO1xyXG4vKiog5omL5Yqo5YWl5Y+j5o6S5Zyo5YaF572u5Z+f5LmL5ZCO44CB6Ieq5Yqo5Y+R546w5ZG95Luk5LmL5YmNICovXHJcbmNvbnN0IENVU1RPTV9PUkRFUiA9IDQwMDtcclxuLyoqIOi/meS6m+S5puaWh+S7tuS4jei1sCBPYnNpZGlhbiDnmoTpu5jorqTmiZPlvIDmlrnlvI/vvIzkuqTnu5kgYnogUmVhZGVyICovXHJcbmNvbnN0IFJFQURFUl9FWFRFTlNJT05TID0gbmV3IFNldChbJ2VwdWInLCAnbW9iaScsICdhenczJywgJ2ZiMicsICdjYnonXSk7XHJcblxyXG4vKipcclxuICogYnogUmVhZGVyIOWcqOi/kOihjOacn+aMguWHuuadpeeahOacgOWwj+aOpeWPo+OAglxyXG4gKlxyXG4gKiBgcmVhZGVyQXBpYCDlj6rmib/or7rlpI3kuaDnm7jlhbPog73lipvvvIzmsqHmnInlvIDkuabvvJvov5nph4znlKjmj5Lku7blrp7kvovkuIrnmoRcclxuICogYHJlcG8uYnlQYXRoYCDkuI4gcHVibGljIOeahCBgb3BlbkJvb2tg44CCYGFkZFBhdGhzVG9TaGVsZmAg5piv5YaF6YOo5pa55rOV77yMXHJcbiAqIOS7heeUqOS6juaKiuWImuaLlui/m+W6k+OAgei/mOayoei/m+S5puaetueahOaWsOS5pueZu+iusOS4gOasoe+8jOaLv+S4jeWIsOWwseaMieacquaUtuW9leWkhOeQhuOAglxyXG4gKi9cclxuaW50ZXJmYWNlIEJ6UmVhZGVyUGx1Z2luTGlrZSB7XHJcbiAgcmVwbz86IHsgYnlQYXRoPzogKHBhdGg6IHN0cmluZykgPT4gdW5rbm93biB9O1xyXG4gIG9wZW5Cb29rPzogKGJvb2s6IHVua25vd24pID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xyXG4gIGFkZFBhdGhzVG9TaGVsZj86IChwYXRoczogc3RyaW5nW10pID0+IFByb21pc2U8dm9pZD47XHJcbn1cclxuXHJcbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEJ6SG9tZVBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XHJcbiAgcmVnaXN0cnkgPSBuZXcgRW50cnlSZWdpc3RyeSgpO1xyXG4gIGNvcGllcyA9IG5ldyBNYXA8c3RyaW5nLCBDb3B5UnVudGltZT4oKTtcclxuICBhY3RpdmVJZCA9ICdtYWluJztcclxuICBwcml2YXRlIGRhdGE6IFBsdWdpbkRhdGEgPSB7fTtcclxuICBwcml2YXRlIGNvbXBhbmlvblN0YXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBDb21wYW5pb25TdGF0ZT4oKTtcclxuICBwcml2YXRlIGNvbXBhbmlvblJlZnJlc2hBdCA9IDA7XHJcbiAgcHJpdmF0ZSBzYXZlVGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgc2NyaXB0Q29uZmlybWVkID0gZmFsc2U7XHJcbiAgLyoqIGJ6IOihjOS4uua1geaYoOWwhOWHuueahOaXtumXtOe6v++8m+S4uuepuuaXtuWbnumAgOacrOacuuaJk+W8gOiusOW9lSAqL1xyXG4gIHByaXZhdGUgYmVoYXZpb3JUaW1lbGluZTogUGFuZWxUaW1lbGluZUl0ZW1bXSA9IFtdO1xyXG4gIHByaXZhdGUgYmVoYXZpb3JSZWFkaW5nID0gZmFsc2U7XHJcbiAgcHJpdmF0ZSBiZWhhdmlvclJlYWRBdCA9IDA7XHJcbiAgcHJpdmF0ZSBiZWhhdmlvclJlZnJlc2hUaW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOihjOS4uua1geivu+WPluWksei0pe+8mumdouadvyBsaXZlIGRvdCDokL3nkKXnj4DvvIzkuI3muIXmjonlt7LmnIkgTDEg6K6w5b2VICovXHJcbiAgcHJpdmF0ZSBiZWhhdmlvckVycm9yID0gZmFsc2U7XHJcbiAgcHJpdmF0ZSBtb3Rpb25RdWVyeTogTWVkaWFRdWVyeUxpc3QgfCBudWxsID0gbnVsbDtcclxuXHJcbiAgcHJpdmF0ZSBvbk1vdGlvbkNoYW5nZSA9ICgpOiB2b2lkID0+IHRoaXMuYXBwbHlCb2R5QXR0cnMoKTtcclxuXHJcbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgdGhpcy5kYXRhID0gdGhpcy5ub3JtYWxpemVEYXRhKFxyXG4gICAgICAoKGF3YWl0IHRoaXMubG9hZERhdGEoKS5jYXRjaCgoKSA9PiBudWxsKSkgYXMgUGx1Z2luRGF0YSB8IG51bGwpID8/IHt9LFxyXG4gICAgKTtcclxuICAgIHRoaXMuYXBwbHlCb2R5QXR0cnMoKTtcclxuICAgIC8vIOezu+e7n+OAjOWHj+WwkeWKqOaViOOAjeW8gOWFs+WPmOWMluaXtuWIt+aWsCBib2R5IOaho+S9je+8iGVmZmVjdGl2ZU1vdGlvbiDkvJrmjIkgcmVkdWNlIOiQveWIsCBvZmbvvIlcclxuICAgIGlmICh0eXBlb2Ygd2luZG93ICE9PSAndW5kZWZpbmVkJyAmJiB0eXBlb2Ygd2luZG93Lm1hdGNoTWVkaWEgPT09ICdmdW5jdGlvbicpIHtcclxuICAgICAgdGhpcy5tb3Rpb25RdWVyeSA9IHdpbmRvdy5tYXRjaE1lZGlhKCcocHJlZmVycy1yZWR1Y2VkLW1vdGlvbjogcmVkdWNlKScpO1xyXG4gICAgICB0aGlzLm1vdGlvblF1ZXJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIHRoaXMub25Nb3Rpb25DaGFuZ2UpO1xyXG4gICAgfVxyXG5cclxuICAgIC8vIOS4iuS4gOasoeWQr+eUqC/ng63ph43ovb3lj6/og73nlZnkuIvmsqHmlLblm57nmoTmta7lsYLvvIjmj5Lku7booqvnpoHnlKjml7bop4blm77ov5jlnKjjgIFkaXNwb3NlIOayoei9ruWIsO+8ie+8mlxyXG4gICAgLy8g5YWI5oqK6Ieq5bex5a6255qE5q6L55WZIERPTSDmlLblubLlh4DvvIzlkKbliJnkvJrlh7rnjrDkuKTku73pnaLmnb/lj6DlnKjkuIDotbdcclxuICAgIHRoaXMuc2NydWJTdGFsZURvbSgpO1xyXG5cclxuICAgIHRoaXMucmVnaXN0ZXJDb21wYW5pb25zKCk7XHJcbiAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XHJcbiAgICB0aGlzLmxvYWRDdXN0b21FbnRyaWVzKCk7XHJcblxyXG4gICAgZm9yIChjb25zdCBjb3B5IG9mIHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pIHRoaXMuY3JlYXRlUnVudGltZShjb3B5KTtcclxuICAgIHRoaXMuYWN0aXZlSWQgPSB0aGlzLmRhdGEuYWN0aXZlICYmIHRoaXMuY29waWVzLmhhcyh0aGlzLmRhdGEuYWN0aXZlKVxyXG4gICAgICA/IHRoaXMuZGF0YS5hY3RpdmVcclxuICAgICAgOiAodGhpcy5jb3BpZXMua2V5cygpLm5leHQoKS52YWx1ZSB8fCAnbWFpbicpO1xyXG5cclxuICAgIC8vIOW4g+WxgOWwsee7quWQjuWGjeaJq+S4gOasoe+8muWIq+eahOaPkuS7tuWPr+iDveavlOacrOaPkuS7tuaZmiBvbmxvYWTvvIzpgqPml7blkb3ku6Tooajov5jmsqHpk7rmu6FcclxuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHtcclxuICAgICAgdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgICB0aGlzLnJlbmRlckFsbCgpO1xyXG4gICAgICB2b2lkIHRoaXMucmVmcmVzaEJlaGF2aW9yKHRydWUpO1xyXG4gICAgfSk7XHJcblxyXG4gICAgdGhpcy5yZWdpc3RlckNvbW1hbmRzKCk7XHJcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAoKSA9PiB7XHJcbiAgICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHJ0Lmhvc3Qub25BY3RpdmVMZWFmQ2hhbmdlKCk7XHJcbiAgICB9KSk7XHJcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdmaWxlLW1lbnUnLCAobWVudSwgZmlsZSkgPT4ge1xyXG4gICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSByZXR1cm47XHJcbiAgICAgIG1lbnUuYWRkSXRlbSgoaXRlbSkgPT4gaXRlbVxyXG4gICAgICAgIC5zZXRUaXRsZSgn5re75Yqg5YiwIGJ6IGhvbWUnKVxyXG4gICAgICAgIC5zZXRJY29uKCdsYXlvdXQtZ3JpZCcpXHJcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCkpKTtcclxuICAgIH0pKTtcclxuXHJcbiAgICB0aGlzLmluc3RhbGxCcmlkZ2UoKTtcclxuXHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBhd2FpdCBydC5ob3N0LnJlc3RvcmUoKTtcclxuICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOa4heaOieS4iuS4gOi9ruaPkuS7tuWunuS+i+eVmeWcqCBET00g6YeM55qE5aSW5aOz77yI5rWu5bGC44CB57yp55Wl6Kem5Y+R54mp44CB6JC954K55bGC44CB5Li05pe257G777yJICovXHJcbiAgcHJpdmF0ZSBzY3J1YlN0YWxlRG9tKCk6IHZvaWQge1xyXG4gICAgY29uc3QganVuayA9IFtcclxuICAgICAgJy5iei1ob21lLWZsb2F0LWxheWVyJywgJy5iei1ob21lLXBvcC1sYXllcicsICcuYnotaG9tZS1ib3R0b20nLCAnLmJ6LWhvbWUtaXNsYW5kJyxcclxuICAgICAgJy5iei1ob21lLWVkZ2UnLCAnLmJ6LWhvbWUtc3RhdHVzYmFyJywgJy5iei1ob21lLXJpYmJvbicsICcuYnotaG9tZS1oZWFkZXItYWN0aW9uJyxcclxuICAgICAgJy5iei1ob21lLWRyb3Atem9uZScsICcuYnotaG9tZS1kcm9wLWhpbnQnLCAnLmJ6LWhvbWUtZHJvcC13YXNoJywgJy5iei1ob21lLW1vdGlvbi1naG9zdCcsXHJcbiAgICAgICcuYnotaG9tZS1ob3N0JyxcclxuICAgIF07XHJcbiAgICBmb3IgKGNvbnN0IHNlbCBvZiBqdW5rKSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKHNlbCkuZm9yRWFjaCgoZWwpID0+IGVsLnJlbW92ZSgpKTtcclxuICAgIGNvbnN0IGNsYXNzZXMgPSBbJ2J6LWhvbWUtc3BvdCcsICdiei1ob21lLXRhYi1nbG93JywgJ2J6LWhvbWUtdmlldy1jb250ZW50LS10YWInLFxyXG4gICAgICAnYnotaG9tZS12aWV3LWNvbnRlbnQtLXNpZGUnLCAnYnotaG9tZS1ob3N0LS1kcmFnLWdob3N0JywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmcnLFxyXG4gICAgICAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1ib3R0b20nLCAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1pc2xhbmQnLFxyXG4gICAgICAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1lZGdlLWxlZnQnLCAnYnotaG9tZS10cmlnZ2VyLWVudGVyLS1lZGdlLXJpZ2h0JyxcclxuICAgICAgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tcmliYm9uJywgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0tc3RhdHVzYmFyJyxcclxuICAgICAgJ2J6LWhvbWUtdHJpZ2dlci1lbnRlci0taGVhZGVyJ107XHJcbiAgICBmb3IgKGNvbnN0IGNscyBvZiBjbGFzc2VzKSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKGAuJHtjbHN9YCkuZm9yRWFjaCgoZWwpID0+IGVsLmNsYXNzTGlzdC5yZW1vdmUoY2xzKSk7XHJcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcud29ya3NwYWNlLWxlYWYtY29udGVudFtkYXRhLXR5cGVePVwiYnotaG9tZS12aWV3XCJdJykuZm9yRWFjaCgoZWwpID0+IGVsLnJlbW92ZUF0dHJpYnV0ZSgnZGF0YS10eXBlJykpO1xyXG4gIH1cclxuXHJcbiAgb251bmxvYWQoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5tb3Rpb25RdWVyeSkge1xyXG4gICAgICB0aGlzLm1vdGlvblF1ZXJ5LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIHRoaXMub25Nb3Rpb25DaGFuZ2UpO1xyXG4gICAgICB0aGlzLm1vdGlvblF1ZXJ5ID0gbnVsbDtcclxuICAgIH1cclxuICAgIGlmICgod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldKSB7XHJcbiAgICAgIGRlbGV0ZSAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldO1xyXG4gICAgfVxyXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgcnQuaG9zdC5kaXNwb3NlKCk7XHJcbiAgICB0aGlzLmZsdXNoRGF0YSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlia/mnKwgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICB2aWV3VHlwZU9mKGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBob21lVmlld1R5cGUoY29weUlkKTtcclxuICB9XHJcblxyXG4gIGdldENvcHlEYXRhKGNvcHlJZDogc3RyaW5nKTogQ29weURhdGEge1xyXG4gICAgcmV0dXJuIHRoaXMuY29waWVzLmdldChjb3B5SWQpPy5kYXRhXHJcbiAgICAgID8/ICh0aGlzLmRhdGEuY29waWVzIHx8IFtdKS5maW5kKChjKSA9PiBjLmlkID09PSBjb3B5SWQpXHJcbiAgICAgID8/IHsgaWQ6IGNvcHlJZCwgbmFtZTogJ+S4u+mdouadvycgfTtcclxuICB9XHJcblxyXG4gIGNvcHlOYW1lKGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIHJldHVybiB0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkubmFtZTtcclxuICB9XHJcblxyXG4gIGFjdGl2ZVJ1bnRpbWUoKTogQ29weVJ1bnRpbWUgfCBudWxsIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KHRoaXMuYWN0aXZlSWQpO1xyXG4gICAgaWYgKHJ0KSByZXR1cm4gcnQ7XHJcbiAgICBjb25zdCBmaXJzdCA9IHRoaXMuY29waWVzLnZhbHVlcygpLm5leHQoKTtcclxuICAgIHJldHVybiBmaXJzdC5kb25lID8gbnVsbCA6IGZpcnN0LnZhbHVlO1xyXG4gIH1cclxuXHJcbiAgc2V0QWN0aXZlQ29weShjb3B5SWQ6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmNvcGllcy5oYXMoY29weUlkKSB8fCB0aGlzLmFjdGl2ZUlkID09PSBjb3B5SWQpIHJldHVybjtcclxuICAgIHRoaXMuYWN0aXZlSWQgPSBjb3B5SWQ7XHJcbiAgICB0aGlzLmRhdGEuYWN0aXZlID0gY29weUlkO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDov5nku73lia/mnKzlrp7pmYXmmL7npLrnmoTlhaXlj6PvvJrlhajlsYDms6jlhozooajlh4/ljrvmnKzlia/mnKzpmpDol4/nmoQgaWQgKi9cclxuICBlbnRyaWVzRm9yKGNvcHlJZDogc3RyaW5nKTogQnpIb21lRW50cnlbXSB7XHJcbiAgICBjb25zdCBoaWRkZW4gPSBuZXcgU2V0KHRoaXMuZ2V0Q29weURhdGEoY29weUlkKS5oaWRkZW4gfHwgW10pO1xyXG4gICAgY29uc3QgbGlzdCA9IHRoaXMucmVnaXN0cnkubGlzdCgpLmZpbHRlcigoZSkgPT4gIWhpZGRlbi5oYXMoZS5pZCkpO1xyXG4gICAgY29uc3Qgb3JkZXIgPSB0aGlzLmRhdGEuZW50cnlPcmRlciB8fCBbXTtcclxuICAgIGlmICghb3JkZXIubGVuZ3RoKSByZXR1cm4gbGlzdDtcclxuICAgIGNvbnN0IHJhbmsgPSBuZXcgTWFwKG9yZGVyLm1hcCgoaWQsIGkpID0+IFtpZCwgaV0pKTtcclxuICAgIC8vIOeos+WumuaOkuW6j++8mueUqOaIt+aOkui/h+eahOaMieeUqOaIt+mhuuW6j++8jOayoeaOkui/h+eahOS/neaMgeWOnyBvcmRlcu+8iOaWsOijheeahOWFpeWPo+iQveWcqOacq+Wwvu+8iVxyXG4gICAgcmV0dXJuIGxpc3Quc29ydCgoYSwgYikgPT4gKHJhbmsuZ2V0KGEuaWQpID8/IE51bWJlci5NQVhfU0FGRV9JTlRFR0VSKVxyXG4gICAgICAtIChyYW5rLmdldChiLmlkKSA/PyBOdW1iZXIuTUFYX1NBRkVfSU5URUdFUikpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteOAjOWFpeWPo+OAjeaLluWKqOaOkuW6j+WQjuWGmeWbnu+8m+WFqOWxgOeUn+aViO+8jOaJgOacieWJr+acrOeahOWFpeWPo+WIl+WQjOatpemHjeeUuyAqL1xyXG4gIHNldEVudHJ5T3JkZXIoaWRzOiBzdHJpbmdbXSk6IHZvaWQge1xyXG4gICAgY29uc3QgbmV4dCA9IFsuLi5uZXcgU2V0KGlkcy5maWx0ZXIoKGlkKSA9PiB0eXBlb2YgaWQgPT09ICdzdHJpbmcnICYmIGlkKSldO1xyXG4gICAgY29uc3QgcHJldiA9IHRoaXMuZGF0YS5lbnRyeU9yZGVyIHx8IFtdO1xyXG4gICAgaWYgKG5leHQubGVuZ3RoID09PSBwcmV2Lmxlbmd0aCAmJiBuZXh0LmV2ZXJ5KChpZCwgaSkgPT4gaWQgPT09IHByZXZbaV0pKSByZXR1cm47XHJcbiAgICB0aGlzLmRhdGEuZW50cnlPcmRlciA9IG5leHQ7XHJcbiAgICB0aGlzLnJlZnJlc2hFbnRyaWVzKCk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgcGF0Y2hDb3B5KGNvcHlJZDogc3RyaW5nLCBwYXRjaDogUGFydGlhbDxDb3B5RGF0YT4pOiB2b2lkIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XHJcbiAgICBpZiAoIXJ0KSByZXR1cm47XHJcbiAgICBPYmplY3QuYXNzaWduKHJ0LmRhdGEsIHBhdGNoKTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICAvKiog5Y+z5qCP5b2i5oCB5LiL5ouJ77ya55u05o6l6L+B56e75Yiw55uu5qCH5b2i5oCBICovXHJcbiAgcGxhY2VDb3B5KGNvcHlJZDogc3RyaW5nLCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgdm9pZCB0aGlzLmNvcGllcy5nZXQoY29weUlkKT8uaG9zdC5wbGFjZShraW5kKTtcclxuICB9XHJcblxyXG4gIHNldENvcHlFbnRyeUhpZGRlbihjb3B5SWQ6IHN0cmluZywgZW50cnlJZDogc3RyaW5nLCBoaWRkZW46IGJvb2xlYW4pOiB2b2lkIHtcclxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XHJcbiAgICBpZiAoIXJ0KSByZXR1cm47XHJcbiAgICBjb25zdCBzZXQgPSBuZXcgU2V0KHJ0LmRhdGEuaGlkZGVuIHx8IFtdKTtcclxuICAgIGlmIChoaWRkZW4pIHNldC5hZGQoZW50cnlJZCk7XHJcbiAgICBlbHNlIHNldC5kZWxldGUoZW50cnlJZCk7XHJcbiAgICBydC5kYXRhLmhpZGRlbiA9IFsuLi5zZXRdO1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIGlzQ29weUVudHJ5SGlkZGVuKGNvcHlJZDogc3RyaW5nLCBlbnRyeUlkOiBzdHJpbmcpOiBib29sZWFuIHtcclxuICAgIHJldHVybiAodGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCk7XHJcbiAgfVxyXG5cclxuICByZXNldENvcHlFbnRyaWVzKGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xyXG4gICAgaWYgKCFydCkgcmV0dXJuO1xyXG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbXTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICBzZXRDb3B5TmFtZShjb3B5SWQ6IHN0cmluZywgbmFtZTogc3RyaW5nKTogdm9pZCB7XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xyXG4gICAgY29uc3QgbmV4dCA9IG5hbWUudHJpbSgpO1xyXG4gICAgaWYgKCFydCB8fCAhbmV4dCkgcmV0dXJuO1xyXG4gICAgcnQuZGF0YS5uYW1lID0gbmV4dDtcclxuICAgIHJ0LnBhbmVsLnNldENvcHlOYW1lKG5leHQpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlpI3liLbkuIDku73vvJrlhaXlj6PmmL7pmpDot5/nnYDmupDlia/mnKzvvIzokL3lnKjmta7nqpfvvIzkvY3nva7plJnlvIDkuIDngrkgKi9cclxuICBkdXBsaWNhdGVDb3B5KHNvdXJjZUlkOiBzdHJpbmcpOiBDb3B5UnVudGltZSB8IG51bGwge1xyXG4gICAgY29uc3Qgc3JjID0gdGhpcy5jb3BpZXMuZ2V0KHNvdXJjZUlkKTtcclxuICAgIGlmICghc3JjKSByZXR1cm4gbnVsbDtcclxuICAgIGNvbnN0IGlkID0gdGhpcy5uZXdDb3B5SWQoKTtcclxuICAgIGxldCBmbG9hdDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XHJcbiAgICBpZiAoc3JjLmRhdGEuZmxvYXQpIGZsb2F0ID0geyB4OiBzcmMuZGF0YS5mbG9hdC54ICsgMjgsIHk6IHNyYy5kYXRhLmZsb2F0LnkgKyAyOCB9O1xyXG4gICAgZWxzZSBpZiAoc3JjLmRhdGEua2luZCA9PT0gJ2Zsb2F0Jykge1xyXG4gICAgICAvLyDmupDlia/mnKzku47msqHmi5bov4fvvJrmjInlroPlvZPliY3lsYXkuK3nmoTlrp7pmYXkvY3nva7plJnlvIDvvIzliKvorqnkuKTku73lrozlhajlj6DkvY9cclxuICAgICAgY29uc3QgcmVjdCA9IHNyYy5wYW5lbC5nZXQoKT8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICAgIGlmIChyZWN0KSBmbG9hdCA9IHsgeDogcmVjdC54ICsgMjgsIHk6IHJlY3QueSArIDI4IH07XHJcbiAgICB9XHJcbiAgICAvLyDjgIzkuLvpnaLmnb8g5Ymv5pysIOWJr+acrOOAjei/meenjeWPoOivjeayoeacieS/oeaBr+mHj++8muWOu+aOieWwvumDqOWJr+acrOagh+iusO+8jOeUqOe8luWPt+mAkuWinlxyXG4gICAgY29uc3QgYmFzZSA9IHNyYy5kYXRhLm5hbWUucmVwbGFjZSgvXFxzKuWJr+acrChcXHMrXFxkKyk/JC8sICcnKSB8fCBzcmMuZGF0YS5uYW1lO1xyXG4gICAgY29uc3QgY29weTogQ29weURhdGEgPSB7XHJcbiAgICAgIGlkLFxyXG4gICAgICBuYW1lOiB0aGlzLnVuaXF1ZU5hbWUoYCR7YmFzZX0g5Ymv5pysYCksXHJcbiAgICAgIGtpbmQ6ICdmbG9hdCcsXHJcbiAgICAgIGZsb2F0LFxyXG4gICAgICBmbG9hdFNpemU6IHNyYy5kYXRhLmZsb2F0U2l6ZSA/IHsgLi4uc3JjLmRhdGEuZmxvYXRTaXplIH0gOiBudWxsLFxyXG4gICAgICBoaWRkZW46IFsuLi4oc3JjLmRhdGEuaGlkZGVuIHx8IFtdKV0sXHJcbiAgICB9O1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNyZWF0ZVJ1bnRpbWVBZnRlckluc2VydChjb3B5KTtcclxuICAgIHRoaXMuYWN0aXZlSWQgPSBpZDtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgICBydC5ob3N0LnNob3dGbG9hdCgpO1xyXG4gICAgbmV3IE5vdGljZShg5bey5aSN5Yi25Li644CMJHtjb3B5Lm5hbWV944CNYCk7XHJcbiAgICByZXR1cm4gcnQ7XHJcbiAgfVxyXG5cclxuICAvKiog5paw5bu65LiA5Lu956m65Ymv5pys77ya6buY6K6k5pi+56S65YWo6YOo5YWl5Y+jICovXHJcbiAgY3JlYXRlQ29weSgpOiBDb3B5UnVudGltZSB7XHJcbiAgICBjb25zdCBjb3B5OiBDb3B5RGF0YSA9IHtcclxuICAgICAgaWQ6IHRoaXMubmV3Q29weUlkKCksXHJcbiAgICAgIG5hbWU6IHRoaXMudW5pcXVlTmFtZSgn6Z2i5p2/JyksXHJcbiAgICAgIGtpbmQ6ICdmbG9hdCcsXHJcbiAgICAgIGZsb2F0OiBudWxsLFxyXG4gICAgICBmbG9hdFNpemU6IG51bGwsXHJcbiAgICAgIGhpZGRlbjogW10sXHJcbiAgICB9O1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLmNyZWF0ZVJ1bnRpbWVBZnRlckluc2VydChjb3B5KTtcclxuICAgIHRoaXMuYWN0aXZlSWQgPSBjb3B5LmlkO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHJ0Lmhvc3Quc2hvd0Zsb2F0KCk7XHJcbiAgICByZXR1cm4gcnQ7XHJcbiAgfVxyXG5cclxuICAvKiog5YWI6JC96L+bIGRhdGEuY29waWVz77yM5YaN5bu6IHJ1bnRpbWXvvJpIb3N0TWFuYWdlciDmnoTpgKDml7bopoHku47mlbDmja7ph4zmjqXkvY/kvY3nva7lkozlsLrlr7ggKi9cclxuICBwcml2YXRlIGNyZWF0ZVJ1bnRpbWVBZnRlckluc2VydChjb3B5OiBDb3B5RGF0YSk6IENvcHlSdW50aW1lIHtcclxuICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4uKHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pLCBjb3B5XTtcclxuICAgIHJldHVybiB0aGlzLmNyZWF0ZVJ1bnRpbWUoY29weSk7XHJcbiAgfVxyXG5cclxuICBkZWxldGVDb3B5KGNvcHlJZDogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgICBpZiAodGhpcy5jb3BpZXMuc2l6ZSA8PSAxKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoJ+iHs+WwkeeVmeS4gOS4qumdouadv++8jOS4jeiDveWIoOmZpOacgOWQjuS4gOS4qicpO1xyXG4gICAgICByZXR1cm4gZmFsc2U7XHJcbiAgICB9XHJcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xyXG4gICAgaWYgKCFydCkgcmV0dXJuIGZhbHNlO1xyXG4gICAgcnQuaG9zdC5kZXN0cm95KCk7XHJcbiAgICB0aGlzLmNvcGllcy5kZWxldGUoY29weUlkKTtcclxuICAgIHRoaXMuZGF0YS5jb3BpZXMgPSAodGhpcy5kYXRhLmNvcGllcyB8fCBbXSkuZmlsdGVyKChjKSA9PiBjLmlkICE9PSBjb3B5SWQpO1xyXG4gICAgaWYgKHRoaXMuYWN0aXZlSWQgPT09IGNvcHlJZCkgdGhpcy5hY3RpdmVJZCA9IHRoaXMuY29waWVzLmtleXMoKS5uZXh0KCkudmFsdWUgfHwgJ21haW4nO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIG5ldyBOb3RpY2UoYOW3suWIoOmZpOOAjCR7cnQuZGF0YS5uYW1lfeOAjWApO1xyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIG5ld0NvcHlJZCgpOiBzdHJpbmcge1xyXG4gICAgbGV0IGlkID0gYGNvcHktJHtEYXRlLm5vdygpLnRvU3RyaW5nKDM2KX1gO1xyXG4gICAgbGV0IG4gPSAyO1xyXG4gICAgd2hpbGUgKHRoaXMuY29waWVzLmhhcyhpZCkpIGlkID0gYGNvcHktJHtEYXRlLm5vdygpLnRvU3RyaW5nKDM2KX0tJHtuKyt9YDtcclxuICAgIHJldHVybiBpZDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgdW5pcXVlTmFtZShiYXNlOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgbmFtZXMgPSBuZXcgU2V0KFsuLi50aGlzLmNvcGllcy52YWx1ZXMoKV0ubWFwKChyKSA9PiByLmRhdGEubmFtZSkpO1xyXG4gICAgaWYgKCFuYW1lcy5oYXMoYmFzZSkpIHJldHVybiBiYXNlO1xyXG4gICAgbGV0IG4gPSAyO1xyXG4gICAgd2hpbGUgKG5hbWVzLmhhcyhgJHtiYXNlfSAke259YCkpIG4gKz0gMTtcclxuICAgIHJldHVybiBgJHtiYXNlfSAke259YDtcclxuICB9XHJcblxyXG4gIC8qKiDlia/mnKzouqvku73oibLngrnvvJrmjInlia/mnKwgaWQg5ZOI5biM5Y+W6LCD6Imy5p2/77yM6aG65bqP5Y+Y5YyW5Lmf5LiN5o6J5Zue5ZCM5LiA6ImyICovXHJcbiAgcHJpdmF0ZSBjb3B5QWNjZW50KGNvcHlJZDogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IHBhbGV0dGUgPSBbJyM2RTU2Q0YnLCAnIzJGOUU1RicsICcjRTY5NTFEJywgJyMzRDdCRDYnLCAnI0MyNTU5RCcsICcjRTY3MzQxJ107XHJcbiAgICBsZXQgaCA9IDA7XHJcbiAgICBmb3IgKGNvbnN0IGNoIG9mIGNvcHlJZCkgaCA9IChoICogMzEgKyBjaC5jaGFyQ29kZUF0KDApKSA+Pj4gMDtcclxuICAgIHJldHVybiBwYWxldHRlW2ggJSBwYWxldHRlLmxlbmd0aF07XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNyZWF0ZVJ1bnRpbWUoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XHJcbiAgICBjb25zdCBwYXBlciA9IG5ldyBQYXBlck92ZXJsYXkodGhpcy5hcHAsIHRoaXMsIGNvcHkuaWQpO1xyXG4gICAgY29uc3QgcGFuZWwgPSBuZXcgUGFuZWwoe1xyXG4gICAgICBlbnRyaWVzOiAoKSA9PiB0aGlzLmVudHJpZXNGb3IoY29weS5pZCksXHJcbiAgICAgIHJ1bjogKGVudHJ5KSA9PiB0aGlzLnJ1bkVudHJ5KGVudHJ5LCBjb3B5LmlkKSxcclxuICAgICAgYmFkZ2U6IChlbnRyeSkgPT4gdGhpcy5iYWRnZU9mKGVudHJ5KSxcclxuICAgICAgZGltOiAoZW50cnkpID0+IHRoaXMuaXNEaW0oZW50cnkpLFxyXG4gICAgICBiYWRnZUtpbmQ6IChlbnRyeSkgPT4gdGhpcy5iYWRnZUtpbmQoZW50cnkpLFxyXG4gICAgICBiYWRnZUFjdGlvbjogKGVudHJ5KSA9PiB0aGlzLmJhZGdlQWN0aW9uKGVudHJ5KSxcclxuICAgICAgaG90OiAoZW50cnkpID0+IHRoaXMuaG90T2YoZW50cnkpLFxyXG4gICAgICBkdXBsaWNhdGU6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weShjb3B5LmlkKSxcclxuICAgICAgY2xvc2U6ICgpID0+IHRoaXMuY29waWVzLmdldChjb3B5LmlkKT8uaG9zdC5jbG9zZSgpLFxyXG4gICAgICBhZGQ6ICgpID0+IHBhcGVyLm9wZW5BZGQoKSxcclxuICAgICAgc2V0dGluZ3M6ICgpID0+IHBhcGVyLm9wZW5TZXR0aW5ncygnZ2VuZXJhbCcpLFxyXG4gICAgICByZWNlbnQ6ICgpID0+IHRoaXMucmVjZW50Rm9yKGNvcHkuaWQpLFxyXG4gICAgICB0aW1lbGluZTogKCkgPT4gdGhpcy50aW1lbGluZUZvcihjb3B5LmlkKSxcclxuICAgICAgdGltZWxpbmVMZXZlbDogKCkgPT4gKHRoaXMucmVjb3JkVGltZWxpbmUgJiYgdGhpcy5iZWhhdmlvclRpbWVsaW5lLmxlbmd0aCA/ICdMMiDCtyDliqjkvZznuqcnIDogJ0wxIMK3IOaJk+W8gOiusOW9lScpLFxyXG4gICAgICB0aW1lbGluZUhvdDogKCkgPT4gdGhpcy5ob3RDb3VudChjb3B5LmlkKSxcclxuICAgICAgdGltZWxpbmVFcnJvcjogKCkgPT4gdGhpcy5iZWhhdmlvckVycm9yLFxyXG4gICAgICBkZXN0cm95OiAoKSA9PiBwYXBlci5kaXNwb3NlKCksXHJcbiAgICAgIHF1aWNrOiAoa2luZCkgPT4gdGhpcy5ydW5RdWljayhraW5kKSxcclxuICAgICAgY29weU5hbWU6IGNvcHkubmFtZSxcclxuICAgICAgY29weUFjY2VudDogdGhpcy5jb3B5QWNjZW50KGNvcHkuaWQpLFxyXG4gICAgICBwbGFjZTogKGtpbmQpID0+IHRoaXMucGxhY2VDb3B5KGNvcHkuaWQsIGtpbmQgYXMgSG9zdEtpbmQpLFxyXG4gICAgfSk7XHJcbiAgICBjb25zdCBob3N0ID0gbmV3IEhvc3RNYW5hZ2VyKHRoaXMsIHBhbmVsLCBjb3B5LmlkKTtcclxuICAgIGNvbnN0IHJ0OiBDb3B5UnVudGltZSA9IHsgZGF0YTogY29weSwgcGFuZWwsIGhvc3QsIHBhcGVyIH07XHJcbiAgICB0aGlzLmNvcGllcy5zZXQoY29weS5pZCwgcnQpO1xyXG4gICAgdGhpcy5yZWdpc3RlclZpZXcoXHJcbiAgICAgIHRoaXMudmlld1R5cGVPZihjb3B5LmlkKSxcclxuICAgICAgKGxlYWYpID0+IG5ldyBIb21lVmlldyhsZWFmLCBob3N0LCB0aGlzLnZpZXdUeXBlT2YoY29weS5pZCksICgpID0+IHRoaXMuY29weU5hbWUoY29weS5pZCkpLFxyXG4gICAgKTtcclxuICAgIHJldHVybiBydDtcclxuICB9XHJcblxyXG4gIC8qKiDmlbTku73ph43nlLvvvJrkuI3lj6/op4Hlia/mnKzlj6rmoIfohI/vvIzkuIvmrKEgc2hvdyDml7bnlLHlrr/kuLvmtYHnqIvlho3nlLvvvJvkuI3lgZrlhajph48gaW5uZXJIVE1MIOmHjeW7uiAqL1xyXG4gIHJlbmRlckFsbCgpOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcclxuICAgICAgaWYgKCFydC5ob3N0LmlzVmlzaWJsZSgpKSB7XHJcbiAgICAgICAgcnQucGFuZWwubWFya0RpcnR5KCk7XHJcbiAgICAgICAgY29udGludWU7XHJcbiAgICAgIH1cclxuICAgICAgcnQucGFuZWwucmVuZGVyKCk7XHJcbiAgICAgIHJ0Lmhvc3QucmVmcmVzaENocm9tZSgpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOWPquWIt+aWsOWPr+ingeWJr+acrOeahOWFpeWPo+WIl++8iOazqOWGjOihqCAvIOaYvumakCAvIOmhuuW6jyAvIOW+veeroOeKtuaAgeWPmOWMlu+8iSAqL1xyXG4gIHByaXZhdGUgcmVmcmVzaEVudHJpZXMoKTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSB7XHJcbiAgICAgIGlmICghcnQuaG9zdC5pc1Zpc2libGUoKSkgeyBydC5wYW5lbC5tYXJrRGlydHkoKTsgY29udGludWU7IH1cclxuICAgICAgcnQucGFuZWwucmVuZGVyRW50cmllcygpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOWPquWIt+aWsOWPr+ingeWJr+acrOeahOaXtumXtOe6v++8iOihjOS4uua1gSAvIOaJk+W8gOiusOW9lSAvIOWRqOWOhuetm+mAieWPmOWMlu+8iSAqL1xyXG4gIHByaXZhdGUgcmVmcmVzaFRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xyXG4gICAgICBpZiAoIXJ0Lmhvc3QuaXNWaXNpYmxlKCkpIHsgcnQucGFuZWwubWFya0RpcnR5KCk7IGNvbnRpbnVlOyB9XHJcbiAgICAgIHJ0LnBhbmVsLnJlbmRlclRpbWVsaW5lKCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5Y+q5Yi35paw5Y+v6KeB5Ymv5pys55qEIG1ldGEg6KGM5LiOIGxpdmUgZG9077yI5Yqo6Z2Z6K6h5pWwIC8g6K+75Y+W54q25oCB5Y+Y5YyW77yJICovXHJcbiAgcHJpdmF0ZSByZWZyZXNoTWV0YSgpOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcclxuICAgICAgaWYgKCFydC5ob3N0LmlzVmlzaWJsZSgpKSB7IHJ0LnBhbmVsLm1hcmtEaXJ0eSgpOyBjb250aW51ZTsgfVxyXG4gICAgICBydC5wYW5lbC5yZW5kZXJNZXRhKCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFpeWPo+aJp+ihjCAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIGFzeW5jIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSwgY29weUlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIHRoaXMuc2V0QWN0aXZlQ29weShjb3B5SWQpO1xyXG4gICAgdGhpcy5wdXNoUmVjZW50KGVudHJ5LmlkKTtcclxuICAgIHRoaXMucmVmcmVzaFRpbWVsaW5lKCk7XHJcbiAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICBpZiAoZW50cnkucnVuKSB7XHJcbiAgICAgIGF3YWl0IGVudHJ5LnJ1bigpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCB0YXJnZXQgPSB0YXJnZXRPZihlbnRyeSk7XHJcbiAgICBpZiAoIXRhcmdldCkge1xyXG4gICAgICBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN5rKh5pyJ6YWN572u5omn6KGM55uu5qCHYCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ2NvbW1hbmQnKSB7XHJcbiAgICAgIGlmICghdGFyZ2V0LmNvbW1hbmQpIHtcclxuICAgICAgICBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN57y65bCR5ZG95LukYCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIHRyeSB7XHJcbiAgICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgICAgICBjb21tYW5kczogeyBleGVjdXRlQ29tbWFuZEJ5SWQ6IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH07XHJcbiAgICAgICAgfSkuY29tbWFuZHM7XHJcbiAgICAgICAgY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKHRhcmdldC5jb21tYW5kKTtcclxuICAgICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYOaJp+ihjOOAjCR7ZW50cnkubmFtZX3jgI3lpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICAgIH1cclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnbGluaycpIHtcclxuICAgICAgYXdhaXQgdGhpcy5vcGVuRXh0ZXJuYWwodGFyZ2V0LnVybCB8fCAnJyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ3NjcmlwdCcpIHtcclxuICAgICAgYXdhaXQgdGhpcy5ydW5TY3JpcHQoZW50cnksIHRhcmdldCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMub3BlblZhdWx0VGFyZ2V0KGVudHJ5LCB0YXJnZXQpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhc3luYyBvcGVuVmF1bHRUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5LCB0YXJnZXQ6IEVudHJ5VGFyZ2V0KTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBjb25zdCBwYXRoID0gdGFyZ2V0LnBhdGggfHwgJyc7XHJcbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xyXG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkge1xyXG4gICAgICBuZXcgTm90aWNlKGDmib7kuI3liLDmlofku7bvvJoke3BhdGggfHwgJ++8iOepuui3r+W+hO+8iSd9YCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChSRUFERVJfRVhURU5TSU9OUy5oYXMoZmlsZS5leHRlbnNpb24udG9Mb3dlckNhc2UoKSkpIHtcclxuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5vcGVuQm9va1dpdGhSZWFkZXIocGF0aCk7XHJcbiAgICAgIGlmIChyZXN1bHQgPT09ICdvcGVuZWQnKSByZXR1cm47XHJcbiAgICAgIGlmIChyZXN1bHQgPT09ICduby1yZWFkZXInKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZShg5omT5byA44CMJHtmaWxlLm5hbWV944CN6ZyA6KaB5a6J6KOF5bm25ZCv55SoIGJ6IFJlYWRlcmApO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBpZiAocmVzdWx0ID09PSAnbm90LWluZGV4ZWQnKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZShgYnogUmVhZGVyIOi/mOayoeaUtuW9leOAjCR7ZmlsZS5uYW1lfeOAje+8jOivt+WFiOWcqCBSZWFkZXIg5Lmm5p625Lit5a+85YWlYCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIC8qIOS5puexu+aWh+S7tuWPquS6pOe7mSBSZWFkZXLvvJrlpLHotKXml7bkuI3lho3orqkgT2JzaWRpYW4g5Y675byA5LqM6L+b5Yi277yM6YG/5YWN5omT5byA5LiA5aCG5Lmx56CBICovXHJcbiAgICAgIG5ldyBOb3RpY2UoYGJ6IFJlYWRlciDmiZPlvIDjgIwke2ZpbGUubmFtZX3jgI3lpLHotKXvvIzor7fliLAgUmVhZGVyIOmHjOmHjeivleaIluajgOafpeaWh+S7tmApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xyXG4gICAgICBhd2FpdCBsZWFmLm9wZW5GaWxlKGZpbGUpO1xyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBjb25zdCBmYWxsYmFjayA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcclxuICAgICAgICBvcGVuV2l0aERlZmF1bHRBcHA/OiAocGF0aDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcclxuICAgICAgfSkub3BlbldpdGhEZWZhdWx0QXBwO1xyXG4gICAgICBpZiAodHlwZW9mIGZhbGxiYWNrID09PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgICAgdHJ5IHtcclxuICAgICAgICAgIGF3YWl0IGZhbGxiYWNrLmNhbGwodGhpcy5hcHAsIHBhdGgpO1xyXG4gICAgICAgICAgcmV0dXJuO1xyXG4gICAgICAgIH0gY2F0Y2gge1xyXG4gICAgICAgICAgLyog6JC95Yiw5LiL6Z2i57uf5LiA5o+Q56S6ICovXHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gOOAjCR7ZW50cnkubmFtZX3jgI3lpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKipcclxuICAgKiDmiorkuabkuqTnu5kgYnogUmVhZGVy77ya5YWI5p+l5Lmm5p6277yM5p+l5LiN5Yiw5bCx55m76K6w5LiA5qyh5YaN5p+l44CCXHJcbiAgICog6L+U5Zue5YW35L2T5Y6f5Zug77yM6K6p6LCD55So5pa55Yaz5a6a5piv5o+Q56S65a6J6KOF44CB5o+Q56S65a+85YWl77yM6L+Y5piv6LWw5pmu6YCa5omT5byA44CCXHJcbiAgICovXHJcbiAgcHJpdmF0ZSBhc3luYyBvcGVuQm9va1dpdGhSZWFkZXIoXHJcbiAgICBwYXRoOiBzdHJpbmcsXHJcbiAgKTogUHJvbWlzZTwnb3BlbmVkJyB8ICduby1yZWFkZXInIHwgJ25vdC1pbmRleGVkJyB8ICdmYWlsZWQnPiB7XHJcbiAgICBjb25zdCBwbHVnaW5zID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xyXG4gICAgICBwbHVnaW5zPzogeyBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgQnpSZWFkZXJQbHVnaW5MaWtlIHwgdW5kZWZpbmVkPiB9O1xyXG4gICAgfSkucGx1Z2lucz8ucGx1Z2lucztcclxuICAgIGNvbnN0IHJlYWRlciA9IHBsdWdpbnM/LlsnYnotcmVhZGVyJ107XHJcbiAgICBpZiAoIXJlYWRlcikgcmV0dXJuICduby1yZWFkZXInO1xyXG4gICAgdHJ5IHtcclxuICAgICAgbGV0IGJvb2sgPSByZWFkZXIucmVwbz8uYnlQYXRoPy4ocGF0aCk7XHJcbiAgICAgIGlmICghYm9vayAmJiB0eXBlb2YgcmVhZGVyLmFkZFBhdGhzVG9TaGVsZiA9PT0gJ2Z1bmN0aW9uJykge1xyXG4gICAgICAgIGF3YWl0IHJlYWRlci5hZGRQYXRoc1RvU2hlbGYoW3BhdGhdKTtcclxuICAgICAgICBib29rID0gcmVhZGVyLnJlcG8/LmJ5UGF0aD8uKHBhdGgpO1xyXG4gICAgICB9XHJcbiAgICAgIGlmICghYm9vayB8fCB0eXBlb2YgcmVhZGVyLm9wZW5Cb29rICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gJ25vdC1pbmRleGVkJztcclxuICAgICAgYXdhaXQgcmVhZGVyLm9wZW5Cb29rKGJvb2spO1xyXG4gICAgICByZXR1cm4gJ29wZW5lZCc7XHJcbiAgICB9IGNhdGNoIChlKSB7XHJcbiAgICAgIGNvbnNvbGUud2FybignW2J6LWhvbWVdIGJ6IFJlYWRlciDmiZPlvIDlpLHotKXvvJonLCBwYXRoLCBlKTtcclxuICAgICAgcmV0dXJuICdmYWlsZWQnO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhc3luYyBvcGVuRXh0ZXJuYWwocmF3OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IHVybCA9IHJhdy50cmltKCk7XHJcbiAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKHVybCkpIHtcclxuICAgICAgbmV3IE5vdGljZSgn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0byDpk77mjqUnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgcmVxID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgcmVxdWlyZT86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0pLnJlcXVpcmU7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBlbGVjdHJvbiA9IHJlcT8uKCdlbGVjdHJvbicpIGFzIHsgc2hlbGw/OiB7IG9wZW5FeHRlcm5hbD86ICh1OiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSB9IHwgdW5kZWZpbmVkO1xyXG4gICAgICBpZiAoZWxlY3Ryb24/LnNoZWxsPy5vcGVuRXh0ZXJuYWwpIHtcclxuICAgICAgICBhd2FpdCBlbGVjdHJvbi5zaGVsbC5vcGVuRXh0ZXJuYWwodXJsKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDmoYzpnaLnq6/mi7/kuI3liLAgZWxlY3Ryb24g5bCx6YCA5ZueIHdpbmRvdy5vcGVuICovXHJcbiAgICB9XHJcbiAgICB3aW5kb3cub3Blbih1cmwsICdfYmxhbmsnKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgcnVuU2NyaXB0KGVudHJ5OiBCekhvbWVFbnRyeSwgdGFyZ2V0OiBFbnRyeVRhcmdldCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgY29uc3QgcGF0aCA9IHRhcmdldC5wYXRoIHx8ICcnO1xyXG4gICAgaWYgKCFwYXRoLnRvTG93ZXJDYXNlKCkuZW5kc1dpdGgoJy5qcycpKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoJ+iEmuacrOWFpeWPo+WPquaJp+ihjCAuanMg5paH5Lu2Jyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XHJcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoYOaJvuS4jeWIsOiEmuacrO+8miR7cGF0aH1gKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRoaXMuZGF0YS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2UgJiYgIXRoaXMuc2NyaXB0Q29uZmlybWVkKSB7XHJcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgdGhpcy5jb25maXJtU2NyaXB0KGVudHJ5Lm5hbWUsIHBhdGgpO1xyXG4gICAgICBpZiAoIW9rKSByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCByZXEgPSAod2luZG93IGFzIHVua25vd24gYXMgeyByZXF1aXJlPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSkucmVxdWlyZTtcclxuICAgIGlmICh0eXBlb2YgcmVxICE9PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoJ+W9k+WJjeeOr+Wig+S4jeaUr+aMgeaJp+ihjOiEmuacrO+8iOmcgOimgeahjOmdouerr++8iScpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBzb3VyY2UgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5yZWFkKGZpbGUpO1xyXG4gICAgICBjb25zdCBydW5uZXIgPSBuZXcgRnVuY3Rpb24oXHJcbiAgICAgICAgJ2FwcCcsXHJcbiAgICAgICAgJ2VudHJ5JyxcclxuICAgICAgICAncmVxdWlyZScsXHJcbiAgICAgICAgYFwidXNlIHN0cmljdFwiO1xcbnJldHVybiAoYXN5bmMgKCkgPT4ge1xcbiR7c291cmNlfVxcbn0pKCk7YCxcclxuICAgICAgKTtcclxuICAgICAgYXdhaXQgcnVubmVyLmNhbGwodGhpcywgdGhpcy5hcHAsIGVudHJ5LCByZXEpO1xyXG4gICAgICBuZXcgTm90aWNlKGDohJrmnKzlt7LmiafooYzvvJoke2VudHJ5Lm5hbWV9YCk7XHJcbiAgICB9IGNhdGNoIChlKSB7XHJcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDohJrmnKzmiafooYzlpLHotKUnLCBlKTtcclxuICAgICAgbmV3IE5vdGljZShg6ISa5pys5omn6KGM5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjb25maXJtU2NyaXB0KG5hbWU6IHN0cmluZywgcGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XHJcbiAgICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcclxuICAgICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcclxuICAgICAgY29uc3QgZmluaXNoID0gKG9rOiBib29sZWFuKSA9PiB7XHJcbiAgICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcclxuICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcclxuICAgICAgICByZXNvbHZlKG9rKTtcclxuICAgICAgfTtcclxuICAgICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xyXG4gICAgICAgIHRpdGxlOiAn5omn6KGM5bqT5YaF6ISa5pysJyxcclxuICAgICAgICBib2R5OiBg44CMJHtuYW1lfeOAjeS8muaJp+ihjCAke3BhdGh9IOmHjOeahCBKYXZhU2NyaXB044CC6ISa5pys6IO96K+75YaZ5pys5py65paH5Lu244CB6LCD55SoIE9ic2lkaWFuIEFQSe+8jGBcclxuICAgICAgICAgICsgJ+WPqui/kOihjOS9oOS/oeS7u+eahOiEmuacrOOAgicsXHJcbiAgICAgICAgY3RhOiAn5omn6KGMJyxcclxuICAgICAgICBvbkNvbmZpcm06ICgpID0+IGZpbmlzaCh0cnVlKSxcclxuICAgICAgICBvbkNhbmNlbDogKCkgPT4gZmluaXNoKGZhbHNlKSxcclxuICAgICAgfSkub3BlbigpO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOaJi+WKqOWGheWuueWFpeWPoyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIGFkZEVudHJ5RnJvbUZvcm0oZm9ybToge1xyXG4gICAgbmFtZTogc3RyaW5nO1xyXG4gICAga2luZDogRW50cnlUYXJnZXRLaW5kO1xyXG4gICAgcGF0aD86IHN0cmluZztcclxuICAgIHVybD86IHN0cmluZztcclxuICAgIGljb24/OiBzdHJpbmc7XHJcbiAgICBjb2xvcj86IHN0cmluZztcclxuICAgIGRlc2M/OiBzdHJpbmc7XHJcbiAgfSk6IGJvb2xlYW4ge1xyXG4gICAgY29uc3QgbmFtZSA9IGZvcm0ubmFtZS50cmltKCk7XHJcbiAgICBpZiAoIW5hbWUpIHtcclxuICAgICAgbmV3IE5vdGljZSgn57uZ5YWl5Y+j6LW35Liq5ZCN5a2XJyk7XHJcbiAgICAgIHJldHVybiBmYWxzZTtcclxuICAgIH1cclxuICAgIGxldCB0YXJnZXQ6IEVudHJ5VGFyZ2V0O1xyXG4gICAgaWYgKGZvcm0ua2luZCA9PT0gJ2NvbW1hbmQnKSB7XHJcbiAgICAgIGNvbnN0IGNvbW1hbmQgPSAoZm9ybS5wYXRoIHx8ICcnKS50cmltKCk7XHJcbiAgICAgIGlmICghY29tbWFuZCkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoJ+WRveS7pOWFpeWPo+mcgOimgeWRveS7pCBpZCcpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6ICdjb21tYW5kJywgY29tbWFuZCB9O1xyXG4gICAgfSBlbHNlIGlmIChmb3JtLmtpbmQgPT09ICdsaW5rJykge1xyXG4gICAgICBjb25zdCB1cmwgPSAoZm9ybS51cmwgfHwgJycpLnRyaW0oKTtcclxuICAgICAgaWYgKCFpc1NhZmVFeHRlcm5hbFVybCh1cmwpKSB7XHJcbiAgICAgICAgbmV3IE5vdGljZSgn6ZO+5o6l5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6ICdsaW5rJywgdXJsIH07XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBjb25zdCBwYXRoID0gKGZvcm0ucGF0aCB8fCAnJykudHJpbSgpO1xyXG4gICAgICBpZiAoIXBhdGgpIHtcclxuICAgICAgICBuZXcgTm90aWNlKCflhYjpgInkuIDkuKrlupPlhoXmlofku7YnKTtcclxuICAgICAgICByZXR1cm4gZmFsc2U7XHJcbiAgICAgIH1cclxuICAgICAgaWYgKGZvcm0ua2luZCA9PT0gJ3NjcmlwdCcgJiYgIXBhdGgudG9Mb3dlckNhc2UoKS5lbmRzV2l0aCgnLmpzJykpIHtcclxuICAgICAgICBuZXcgTm90aWNlKCfohJrmnKzlhaXlj6Plj6rmjqXlj5cgLmpzIOaWh+S7ticpO1xyXG4gICAgICAgIHJldHVybiBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6IGZvcm0ua2luZCwgcGF0aCB9O1xyXG4gICAgfVxyXG4gICAgY29uc3Qgc3RvcmVkOiBTdG9yZWRFbnRyeSA9IHtcclxuICAgICAgaWQ6IGB1c2VyLSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9LSR7TWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMiwgNil9YCxcclxuICAgICAgbmFtZSxcclxuICAgICAgaWNvbjogZm9ybS5pY29uIHx8IFRBUkdFVF9JQ09OW2Zvcm0ua2luZF0sXHJcbiAgICAgIGNvbG9yOiBmb3JtLmNvbG9yIHx8IFRBUkdFVF9DT0xPUltmb3JtLmtpbmRdLFxyXG4gICAgICBkZXNjOiBmb3JtLmRlc2MgfHwgKHRhcmdldC5raW5kID09PSAnbGluaycgPyB0YXJnZXQudXJsIDogdGFyZ2V0LnBhdGgpIHx8ICcnLFxyXG4gICAgICB0YXJnZXQsXHJcbiAgICB9O1xyXG4gICAgdGhpcy5kYXRhLmN1c3RvbSA9IFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSksIHN0b3JlZF07XHJcbiAgICB0aGlzLnJlZ2lzdGVyU3RvcmVkRW50cnkoc3RvcmVkLCAodGhpcy5kYXRhLmN1c3RvbS5sZW5ndGggLSAxKSk7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgbmV3IE5vdGljZShg5bey5re75Yqg5YWl5Y+j44CMJHtuYW1lfeOAjWApO1xyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICByZW1vdmVDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIHRoaXMuZGF0YS5jdXN0b20gPSAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuZmlsdGVyKChlKSA9PiBlLmlkICE9PSBlbnRyeUlkKTtcclxuICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlcihlbnRyeUlkKTtcclxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcclxuICAgICAgaWYgKChydC5kYXRhLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCkpIHtcclxuICAgICAgICBydC5kYXRhLmhpZGRlbiA9IChydC5kYXRhLmhpZGRlbiB8fCBbXSkuZmlsdGVyKChpZCkgPT4gaWQgIT09IGVudHJ5SWQpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gIH1cclxuXHJcbiAgaXNDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiBib29sZWFuIHtcclxuICAgIHJldHVybiAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuc29tZSgoZSkgPT4gZS5pZCA9PT0gZW50cnlJZCk7XHJcbiAgfVxyXG5cclxuICBnZXRDdXN0b21FbnRyaWVzKCk6IFN0b3JlZEVudHJ5W10ge1xyXG4gICAgcmV0dXJuIFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSldO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBsb2FkQ3VzdG9tRW50cmllcygpOiB2b2lkIHtcclxuICAgIGxldCBtaWdyYXRlZCA9IGZhbHNlO1xyXG4gICAgKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLmZvckVhY2goKGVudHJ5LCBpbmRleCkgPT4ge1xyXG4gICAgICAvKiDml6nmnJ/mt7vliqDlsYLov5jkuI3nn6XpgZMgRVBVQiDor6XnlKjnu7/kuablm77moIfvvJrlt7Lnu4/okL3nm5jnmoTlhaXlj6PlnKjliqDovb3ml7booaXkuIDmrKHvvIxcclxuICAgICAgICAg55So5oi35LiN55So5Yig5o6J6YeN5Yqg44CC5Y+q5pS544CM6L+Y5piv5paH5Lu26buY6K6k6ImyL+m7mOiupOWbvuagh+OAjeeahOiusOW9le+8jOS4jeimhuebluiHquWumuS5ieOAgiAqL1xyXG4gICAgICBjb25zdCBwYXRoID0gZW50cnkudGFyZ2V0Py5wYXRoIHx8ICcnO1xyXG4gICAgICBpZiAoXHJcbiAgICAgICAgZW50cnkudGFyZ2V0Py5raW5kID09PSAnZmlsZSdcclxuICAgICAgICAmJiAvXFwuZXB1YiQvaS50ZXN0KHBhdGgpXHJcbiAgICAgICAgJiYgKCFlbnRyeS5jb2xvciB8fCBlbnRyeS5jb2xvci50b0xvd2VyQ2FzZSgpID09PSBUQVJHRVRfQ09MT1IuZmlsZS50b0xvd2VyQ2FzZSgpKVxyXG4gICAgICApIHtcclxuICAgICAgICBlbnRyeS5jb2xvciA9ICcjMkY5RTVGJztcclxuICAgICAgICBpZiAoIWVudHJ5Lmljb24gfHwgZW50cnkuaWNvbiA9PT0gVEFSR0VUX0lDT04uZmlsZSkgZW50cnkuaWNvbiA9ICdib29rJztcclxuICAgICAgICBtaWdyYXRlZCA9IHRydWU7XHJcbiAgICAgIH1cclxuICAgICAgdGhpcy5yZWdpc3RlclN0b3JlZEVudHJ5KGVudHJ5LCBpbmRleCk7XHJcbiAgICB9KTtcclxuICAgIGlmIChtaWdyYXRlZCkgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVnaXN0ZXJTdG9yZWRFbnRyeShlbnRyeTogU3RvcmVkRW50cnksIGluZGV4OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xyXG4gICAgICBpZDogZW50cnkuaWQsXHJcbiAgICAgIG5hbWU6IGVudHJ5Lm5hbWUsXHJcbiAgICAgIGljb246IGVudHJ5Lmljb24gfHwgVEFSR0VUX0lDT05bZW50cnkudGFyZ2V0LmtpbmRdLFxyXG4gICAgICBjb2xvcjogZW50cnkuY29sb3IgfHwgVEFSR0VUX0NPTE9SW2VudHJ5LnRhcmdldC5raW5kXSxcclxuICAgICAgZGVzYzogZW50cnkuZGVzYyxcclxuICAgICAgdGFyZ2V0OiBlbnRyeS50YXJnZXQsXHJcbiAgICAgIG93bmVyOiAndXNlcicsXHJcbiAgICAgIG9yZGVyOiBDVVNUT01fT1JERVIgKyBpbmRleCxcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteOAjOa3u+WKoOWFpeWPo+OAje+8muWFiOmAieaWh+S7tu+8jOWGjeiQvei/m+e6uOaEn+a3u+WKoOWxgiAqL1xyXG4gIHBpY2tGaWxlRm9yRW50cnkoX29uQWRkZWQ/OiAoKSA9PiB2b2lkKTogdm9pZCB7XHJcbiAgICBuZXcgRmlsZVN1Z2dlc3RNb2RhbCh0aGlzLmFwcCwgKGZpbGUpID0+IHtcclxuICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XHJcbiAgICB9KS5vcGVuKCk7XHJcbiAgfVxyXG5cclxuICBvcGVuQ29weUVudHJpZXMoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5jb3BpZXMuaGFzKGNvcHlJZCkpIHJldHVybjtcclxuICAgIG5ldyBDb3B5RW50cmllc01vZGFsKHRoaXMuYXBwLCB0aGlzLCBjb3B5SWQpLm9wZW4oKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgLyoqIOS4ieadoeWGhee9ruWFpeWPo++8muWQjeWtlyAvIOWbvuaghyAvIOWRveS7pOWbuuWumu+8jOeKtuaAgeW8guatpeihpeS4iu+8iOWFiOa4suafk++8jOivu+WujOWGjeeBsO+8iSAqL1xyXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21wYW5pb25zKCk6IHZvaWQge1xyXG4gICAgQ09NUEFOSU9OUy5mb3JFYWNoKChzcGVjKSA9PiB7XHJcbiAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xyXG4gICAgICAgIGlkOiBzcGVjLmlkLFxyXG4gICAgICAgIG5hbWU6IHNwZWMuZW50cnlOYW1lLFxyXG4gICAgICAgIGljb246IHNwZWMuaWNvbixcclxuICAgICAgICBjb2xvcjogQ09NUEFOSU9OX0NPTE9SW3NwZWMuaWRdLFxyXG4gICAgICAgIGRlc2M6IHNwZWMuZGVzYyxcclxuICAgICAgICBvd25lcjogJ2NvbXBhbmlvbicsXHJcbiAgICAgICAgb3JkZXI6IENPTVBBTklPTl9PUkRFUltzcGVjLmlkXSA/PyA5MDAsXHJcbiAgICAgICAgcnVuOiAoKSA9PiB2b2lkIHRoaXMub3BlbkNvbXBhbmlvbihzcGVjKSxcclxuICAgICAgfSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qKiDooYzlsL7ngbDlrZfvvJrlhoXnva7mj5Lku7bnnIvlronoo4XnirbmgIHvvJvlhoXlrrnlhaXlj6PkvJjlhYjnlKjoh6rlrprkuYnor7TmmI7vvIzmsqHlhpnmiY3moIfnsbvlnosgKi9cclxuICBwcml2YXRlIGJhZGdlT2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcclxuICAgIGNvbnN0IHNwZWMgPSBjb21wYW5pb25PZihlbnRyeS5pZCk7XHJcbiAgICBpZiAoc3BlYykge1xyXG4gICAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCk7XHJcbiAgICAgIGlmICghc3RhdGUpIHJldHVybiBzcGVjLmRlc2M7XHJcbiAgICAgIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkgcmV0dXJuICfmnKrlronoo4UnO1xyXG4gICAgICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAn5bey5YGc55SoJztcclxuICAgICAgcmV0dXJuIHNwZWMuZGVzYztcclxuICAgIH1cclxuICAgIGNvbnN0IGRlc2MgPSAoZW50cnkuZGVzYyB8fCAnJykudHJpbSgpO1xyXG4gICAgaWYgKGRlc2MpIHJldHVybiBkZXNjO1xyXG4gICAgcmV0dXJuIGJhZGdlT2ZUYXJnZXQoZW50cnkpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOW+veeroOeKtuaAgeiJsu+8muacquWuieijheeQpeePgCAvIOW3suWBnOeUqOeBsO+8m+WFtuS9meWGheWuueWFpeWPo+S4jeedgOiJsiAqL1xyXG4gIHByaXZhdGUgYmFkZ2VLaW5kKGVudHJ5OiBCekhvbWVFbnRyeSk6IEJhZGdlS2luZCB7XHJcbiAgICBpZiAoIWNvbXBhbmlvbk9mKGVudHJ5LmlkKSkgcmV0dXJuIHVuZGVmaW5lZDtcclxuICAgIGNvbnN0IHN0YXRlID0gdGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKTtcclxuICAgIGlmICghc3RhdGUpIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHJldHVybiAnd2Fybic7XHJcbiAgICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAnb2ZmJztcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICAvKiogaG92ZXIg6KGM5pe25b6956ug5o2i5oiQ55qE5LiL5LiA5q2l5paH5qGIICovXHJcbiAgcHJpdmF0ZSBiYWRnZUFjdGlvbihlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xyXG4gICAgY29uc3Qga2luZCA9IHRoaXMuYmFkZ2VLaW5kKGVudHJ5KTtcclxuICAgIGlmIChraW5kID09PSAnd2FybicpIHJldHVybiAn54K55Ye75a6J6KOFIOKGkic7XHJcbiAgICBpZiAoa2luZCA9PT0gJ29mZicpIHJldHVybiAn54K55Ye75ZCv55SoIOKGkic7XHJcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWPquacieOAjOayoeijheWlveOAjeaJjeeBsO+8iOijheS6huS9huemgeeUqOedgOS4jeeBsO+8jOS4jiBieiDpppbpobXlkIzliKTmja7vvIkgKi9cclxuICBwcml2YXRlIGlzRGltKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKCFjb21wYW5pb25PZihlbnRyeS5pZCkpIHJldHVybiBmYWxzZTtcclxuICAgIGNvbnN0IHN0YXRlID0gdGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKTtcclxuICAgIHJldHVybiAhIXN0YXRlICYmICFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOW9qeeCueWPo+W+hO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aJjeiQveiJsu+8iOivu+S5pi/lpI3kuaDmnInlj6/nu6fnu63nmoTlhoXlrrnvvIzml6XorrDmnKzlsLHmmK/ku4rlpKnvvIkgKi9cclxuICBwcml2YXRlIGhvdE9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotZGlhcnktb3BlbicpIHJldHVybiB0cnVlO1xyXG4gICAgaWYgKGVudHJ5LmlkID09PSAnYnotcmVhZGVyJyB8fCBlbnRyeS5pZCA9PT0gJ2J6LXJldmlldycpIHJldHVybiAhdGhpcy5pc0RpbShlbnRyeSk7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHB1c2hSZWNlbnQoaWQ6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLnJlY29yZFRpbWVsaW5lKSByZXR1cm47XHJcbiAgICBjb25zdCBsaXN0ID0gKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pLmZpbHRlcigocikgPT4gci5pZCAhPT0gaWQpO1xyXG4gICAgbGlzdC51bnNoaWZ0KHsgaWQsIGF0OiBEYXRlLm5vdygpIH0pO1xyXG4gICAgdGhpcy5kYXRhLnJlY2VudCA9IGxpc3Quc2xpY2UoMCwgMTYpO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIC8vIGJ6IOWfn+WKqOS9nOiQveihjOS4uua1geacieW7tui/n++8muaJk+W8gOWFpeWPo+WQjuetieS4gOaLjeWGjeivu++8jOivu+WIsOWwseaNouaIkOWKqOS9nOe6p1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JSZWZyZXNoVGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5iZWhhdmlvclJlZnJlc2hUaW1lcik7XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmJlaGF2aW9yUmVmcmVzaFRpbWVyID0gbnVsbDtcclxuICAgICAgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICAgIH0sIDE1MDApO1xyXG4gIH1cclxuXHJcbiAgLyoqIOOAjOacgOi/keOAje+8muaMiei/meS7veWJr+acrOWPr+ingeeahOWFpeWPo+i/h+a7pO+8jOacgOWkmiA0IOadoSAqL1xyXG4gIHByaXZhdGUgcmVjZW50Rm9yKGNvcHlJZDogc3RyaW5nKTogUGFuZWxSZWNlbnRbXSB7XHJcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xyXG4gICAgY29uc3Qgb3V0OiBQYW5lbFJlY2VudFtdID0gW107XHJcbiAgICBmb3IgKGNvbnN0IHIgb2YgWy4uLih0aGlzLmRhdGEucmVjZW50IHx8IFtdKV0uc29ydCgoYSwgYikgPT4gYi5hdCAtIGEuYXQpKSB7XHJcbiAgICAgIGNvbnN0IGVudHJ5ID0gdmlzaWJsZS5nZXQoci5pZCk7XHJcbiAgICAgIGlmICghZW50cnkpIGNvbnRpbnVlO1xyXG4gICAgICBvdXQucHVzaCh7IGVudHJ5LCB0aW1lOiB0aGlzLnJlbGF0aXZlVGltZShyLmF0KSB9KTtcclxuICAgICAgaWYgKG91dC5sZW5ndGggPj0gNCkgYnJlYWs7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gb3V0O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZWxhdGl2ZVRpbWUoYXQ6IG51bWJlcik6IHN0cmluZyB7XHJcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xyXG4gICAgY29uc3QgbWluID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCBub3cgLSBhdCkgLyA2MDAwMCk7XHJcbiAgICBpZiAobWluIDwgMSkgcmV0dXJuICfliJrliJonO1xyXG4gICAgaWYgKG1pbiA8IDYwKSByZXR1cm4gYCR7bWlufSDliIbpkp/liY1gO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3Qgc3RhcnRUb2RheSA9IG5ldyBEYXRlKHRvZGF5LmdldEZ1bGxZZWFyKCksIHRvZGF5LmdldE1vbnRoKCksIHRvZGF5LmdldERhdGUoKSkuZ2V0VGltZSgpO1xyXG4gICAgaWYgKGF0ID49IHN0YXJ0VG9kYXkpIHJldHVybiBgJHtNYXRoLm1heCgxLCBNYXRoLmZsb29yKG1pbiAvIDYwKSl9IOWwj+aXtuWJjWA7XHJcbiAgICBpZiAoYXQgPj0gc3RhcnRUb2RheSAtIDg2NDAwMDAwKSByZXR1cm4gJ+aYqOWkqSc7XHJcbiAgICBjb25zdCBkYXlzID0gTWF0aC5mbG9vcigoc3RhcnRUb2RheSAtIGF0KSAvIDg2NDAwMDAwKTtcclxuICAgIGlmIChkYXlzIDwgNykgcmV0dXJuIGDlkagkeyfml6XkuIDkuozkuInlm5vkupTlha0nW25ldyBEYXRlKGF0KS5nZXREYXkoKV19YDtcclxuICAgIGlmIChkYXlzIDwgMTQpIHJldHVybiAn5LiK5ZGoJztcclxuICAgIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyA3KX0g5ZGo5YmNYDtcclxuICB9XHJcblxyXG4gIC8qKiDml7bpl7Tnur/vvJrkvJjlhYggYnog6KGM5Li65rWB55qE5Yqo5L2c57qn6K6w5b2V77yITDLvvInvvIzmsqHmnInlsLHlm57pgIDmnKzmnLrmiZPlvIDorrDlvZXvvIhMMe+8ie+8jOato+aWh+S4jeaQrCAqL1xyXG4gIHByaXZhdGUgdGltZWxpbmVGb3IoY29weUlkOiBzdHJpbmcpOiBQYW5lbFRpbWVsaW5lSXRlbVtdIHtcclxuICAgIGlmICghdGhpcy5yZWNvcmRUaW1lbGluZSkgcmV0dXJuIFtdO1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JUaW1lbGluZS5sZW5ndGgpIHJldHVybiB0aGlzLmJlaGF2aW9yVGltZWxpbmU7XHJcbiAgICBjb25zdCB2aXNpYmxlID0gbmV3IE1hcCh0aGlzLmVudHJpZXNGb3IoY29weUlkKS5tYXAoKGUpID0+IFtlLmlkLCBlXSkpO1xyXG4gICAgY29uc3QgY3V0b2ZmID0gRGF0ZS5ub3coKSAtIHRoaXMudGltZWxpbmVEYXlzICogODY0MDAwMDA7XHJcbiAgICBjb25zdCBvdXQ6IFBhbmVsVGltZWxpbmVJdGVtW10gPSBbXTtcclxuICAgIGZvciAoY29uc3QgciBvZiBbLi4uKHRoaXMuZGF0YS5yZWNlbnQgfHwgW10pXS5zb3J0KChhLCBiKSA9PiBiLmF0IC0gYS5hdCkpIHtcclxuICAgICAgaWYgKHIuYXQgPCBjdXRvZmYpIGNvbnRpbnVlO1xyXG4gICAgICBjb25zdCBlbnRyeSA9IHZpc2libGUuZ2V0KHIuaWQpO1xyXG4gICAgICBpZiAoIWVudHJ5KSBjb250aW51ZTtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xyXG4gICAgICBjb25zdCB2ZXJiID0gdGFyZ2V0Py5raW5kID09PSAnY29tbWFuZCcgfHwgdGFyZ2V0Py5raW5kID09PSAnc2NyaXB0JyA/ICfov5DooYwnIDogJ+aJk+W8gCc7XHJcbiAgICAgIG91dC5wdXNoKHtcclxuICAgICAgICBkYXk6IHRoaXMudGltZWxpbmVEYXkoci5hdCksXHJcbiAgICAgICAgdGltZTogdGhpcy50aW1lbGluZVRpbWUoci5hdCksXHJcbiAgICAgICAgbmFtZTogZW50cnkubmFtZSxcclxuICAgICAgICB0aXRsZTogdmVyYixcclxuICAgICAgICBzdWI6IGJhZGdlT2ZUYXJnZXQoZW50cnkpIHx8IGVudHJ5LmRlc2MgfHwgJ+WFpeWPoycsXHJcbiAgICAgICAgY29sb3I6IGVudHJ5LmNvbG9yIHx8ICh0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkKSxcclxuICAgICAgICBhdDogci5hdCxcclxuICAgICAgfSk7XHJcbiAgICAgIGlmIChvdXQubGVuZ3RoID49IDE4KSBicmVhaztcclxuICAgIH1cclxuICAgIHJldHVybiBvdXQ7XHJcbiAgfVxyXG5cclxuICAvKiog6K6+572u6aG15a+85Ye655So77ya5b2T5YmN5a6e6ZmF5pi+56S655qE5pe26Ze057q/77yI5pyJ6KGM5Li65rWB5bCx5pivIEwy77yJICovXHJcbiAgdGltZWxpbmVSZWNvcmRzKCk6IFBhbmVsVGltZWxpbmVJdGVtW10ge1xyXG4gICAgcmV0dXJuIHRoaXMudGltZWxpbmVGb3IodGhpcy5hY3RpdmVJZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHRpbWVsaW5lVGltZShhdDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShhdCk7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcclxuICAgIGlmIChhdCA+PSB0b2RheSkgcmV0dXJuIGAke1N0cmluZyhkLmdldEhvdXJzKCkpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKGQuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XHJcbiAgICBpZiAoYXQgPj0gdG9kYXkgLSA4NjQwMDAwMCkgcmV0dXJuICfmmKjlpKknO1xyXG4gICAgcmV0dXJuIGAke2QuZ2V0TW9udGgoKSArIDF95pyIJHtkLmdldERhdGUoKX3ml6VgO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB0aW1lbGluZURheShhdDogbnVtYmVyKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShhdCk7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkpLmdldFRpbWUoKTtcclxuICAgIGlmIChhdCA+PSB0b2RheSkgcmV0dXJuICfku4rlpKknO1xyXG4gICAgaWYgKGF0ID49IHRvZGF5IC0gODY0MDAwMDApIHJldHVybiAn5pio5aSpJztcclxuICAgIHJldHVybiBgJHtkLmdldE1vbnRoKCkgKyAxfeaciCR7ZC5nZXREYXRlKCl95pelYDtcclxuICB9XHJcblxyXG4gIC8qKiDlj6ror7sgYnog55qE5bCP5qmY6KGM5Li65rWB77yIQ09ORklHL1NUT1JBR0Uvc21hcnRjYXQtYmVoYXZpb3IuanNvbu+8ie+8m+WPmOS6huaJjemHjeeUu+mdouadvyAqL1xyXG4gIGFzeW5jIHJlZnJlc2hCZWhhdmlvcihmb3JjZSA9IGZhbHNlKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBpZiAodGhpcy5iZWhhdmlvclJlYWRpbmcpIHJldHVybjtcclxuICAgIGlmICghZm9yY2UgJiYgRGF0ZS5ub3coKSAtIHRoaXMuYmVoYXZpb3JSZWFkQXQgPCA0MDAwKSByZXR1cm47XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVhZGluZyA9IHRydWU7XHJcbiAgICB0aGlzLmJlaGF2aW9yUmVhZEF0ID0gRGF0ZS5ub3coKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IG5leHQgPSBhd2FpdCByZWFkQmVoYXZpb3JUaW1lbGluZSh0aGlzLmFwcCwgdGhpcy50aW1lbGluZURheXMsIDE4LCB0aGlzLmRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgfHwgMCk7XHJcbiAgICAgIGNvbnN0IHNpZyA9IChsaXN0OiBQYW5lbFRpbWVsaW5lSXRlbVtdKTogc3RyaW5nID0+IGxpc3QubWFwKCh4KSA9PiBgJHt4LnRpbWV9fCR7eC5uYW1lfXwke3gudGl0bGV9YCkuam9pbignXFxuJyk7XHJcbiAgICAgIGNvbnN0IGNoYW5nZWQgPSBzaWcobmV4dCkgIT09IHNpZyh0aGlzLmJlaGF2aW9yVGltZWxpbmUpO1xyXG4gICAgICB0aGlzLmJlaGF2aW9yVGltZWxpbmUgPSBuZXh0O1xyXG4gICAgICBjb25zdCBoYWRFcnJvciA9IHRoaXMuYmVoYXZpb3JFcnJvcjtcclxuICAgICAgdGhpcy5iZWhhdmlvckVycm9yID0gZmFsc2U7XHJcbiAgICAgIGlmIChjaGFuZ2VkKSB7XHJcbiAgICAgICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgICAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICAgIH0gZWxzZSBpZiAoaGFkRXJyb3IpIHtcclxuICAgICAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDooYzkuLrmtYHnvLrlpLEv5o2f5Z2P77ya5L+d55WZ5b2T5YmNIEwx77yMbGl2ZSBkb3Qg6JC955Cl54+A77yM5LiN5omT5omw55So5oi3ICovXHJcbiAgICAgIHRoaXMuYmVoYXZpb3JFcnJvciA9IHRydWU7XHJcbiAgICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIH0gZmluYWxseSB7XHJcbiAgICAgIHRoaXMuYmVoYXZpb3JSZWFkaW5nID0gZmFsc2U7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICByZXNldFNwbGl0KGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XHJcbiAgICB0aGlzLmNvcGllcy5nZXQoY29weUlkKT8ucGFuZWwucmVzZXRTcGxpdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOeBteWKqOWym+etiee8qeeVpeWuv+S4u+eUqO+8muS7iuWkqeacieWKqOmdmeeahOWFpeWPo+aVsCAqL1xyXG4gIGhvdENvdW50KGNvcHlJZD86IHN0cmluZyk6IG51bWJlciB7XHJcbiAgICBpZiAoIXRoaXMucmVjb3JkVGltZWxpbmUpIHJldHVybiAwO1xyXG4gICAgaWYgKHRoaXMuYmVoYXZpb3JUaW1lbGluZS5sZW5ndGgpIHtcclxuICAgICAgcmV0dXJuIG5ldyBTZXQodGhpcy5iZWhhdmlvclRpbWVsaW5lLmZpbHRlcigoeCkgPT4geC5kYXkgPT09ICfku4rlpKknKS5tYXAoKHgpID0+IHgubmFtZSkpLnNpemU7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzRm9yKGNvcHlJZCB8fCB0aGlzLmFjdGl2ZUlkKS5maWx0ZXIoKGUpID0+IHRoaXMuaG90T2YoZSkpLmxlbmd0aDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcnVuUXVpY2soa2luZDogUXVpY2tLaW5kKTogdm9pZCB7XHJcbiAgICBpZiAoa2luZCA9PT0gJ3NldHRpbmdzJykge1xyXG4gICAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8ucGFwZXIub3BlblNldHRpbmdzKCdnZW5lcmFsJyk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChraW5kID09PSAnc2VhcmNoJykge1xyXG4gICAgICBjb25zdCBvayA9IHRoaXMuZXhlY0NvbW1hbmQoJ2dsb2JhbC1zZWFyY2g6b3BlbicpO1xyXG4gICAgICBpZiAoIW9rKSBuZXcgTm90aWNlKCflhajlsYDmkJzntKLmsqHmnInlkK/nlKgnKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdm9pZCB0aGlzLmNyZWF0ZVF1aWNrTm90ZSgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBleGVjQ29tbWFuZChpZDogc3RyaW5nKTogYm9vbGVhbiB7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcclxuICAgICAgICBjb21tYW5kcz86IHsgZXhlY3V0ZUNvbW1hbmRCeUlkPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfTtcclxuICAgICAgfSkuY29tbWFuZHM7XHJcbiAgICAgIHJldHVybiBjb21tYW5kcz8uZXhlY3V0ZUNvbW1hbmRCeUlkPy4oaWQpICE9PSBmYWxzZTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICByZXR1cm4gZmFsc2U7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIGNyZWF0ZVF1aWNrTm90ZSgpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIGNvbnN0IGZvbGRlciA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk/LnBhcmVudD8ucGF0aCB8fCAnJztcclxuICAgIGNvbnN0IGJhc2UgPSBmb2xkZXIgPyBgJHtmb2xkZXJ9L+acquWRveWQjWAgOiAn5pyq5ZG95ZCNJztcclxuICAgIGxldCBwYXRoID0gYCR7YmFzZX0ubWRgO1xyXG4gICAgbGV0IG4gPSAxO1xyXG4gICAgd2hpbGUgKHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKSkgcGF0aCA9IGAke2Jhc2V9ICR7KytufS5tZGA7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBmaWxlID0gYXdhaXQgdGhpcy5hcHAudmF1bHQuY3JlYXRlKHBhdGgsICcnKTtcclxuICAgICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpLm9wZW5GaWxlKGZpbGUpO1xyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBuZXcgTm90aWNlKGDmlrDlu7rnrJTorrDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6K+75LiJ5Liq5o+S5Lu255qE5pys5py654q25oCB77yI6K+755uY5aSx6LSl5L+d5oyB546w54q277yM54K55YWl5Y+j5pe25LyaIGZyZXNoIOmHjeafpe+8iSAqL1xyXG4gIHByaXZhdGUgYXN5bmMgcmVmcmVzaENvbXBhbmlvbnMoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBhd2FpdCBQcm9taXNlLmFsbChDT01QQU5JT05TLm1hcChhc3luYyAoc3BlYykgPT4ge1xyXG4gICAgICB0cnkge1xyXG4gICAgICAgIHRoaXMuY29tcGFuaW9uU3RhdGVzLnNldChzcGVjLmlkLCBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpKTtcclxuICAgICAgfSBjYXRjaCB7XHJcbiAgICAgICAgLyog5Y2V5Liq5aSx6LSl5LiN6L+e57Sv5Y+m5aSW5Lik5LiqICovXHJcbiAgICAgIH1cclxuICAgIH0pKTtcclxuICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICB9XHJcblxyXG4gIC8qKiDpnaLmnb/mr4/mrKHmmL7npLrml7booaXkuIDmrKHnirbmgIHvvIjlronoo4UgLyDlkK/nlKjlkI7kuI3lv4Xph43lvIDmj5Lku7bvvInvvJs0IOenkuWGheS4jemHjeWkjeivu+ebmCAqL1xyXG4gIHJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xyXG4gICAgaWYgKG5vdyAtIHRoaXMuY29tcGFuaW9uUmVmcmVzaEF0IDwgNDAwMCkgcmV0dXJuO1xyXG4gICAgdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPSBub3c7XHJcbiAgICAvLyDpobrluKbooaXmiavlhaXlj6PvvJrnlKjmiLflj6/og73lnKjpnaLmnb/lhbPnnYDnmoTml7blgJnlkK/nlKjkuobliKvnmoTmj5Lku7ZcclxuICAgIGNvbnN0IGFkZGVkID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgaWYgKGFkZGVkID4gMCkgdGhpcy5yZWZyZXNoRW50cmllcygpO1xyXG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XHJcbiAgfVxyXG5cclxuICAvKiog54K55YaF572u5YWl5Y+j77ya5rKh6KOFIOKGkiDlronoo4XnqpfvvJvoo4XkuobmsqHlkK/nlKgg4oaSIOWFiOWQr+eUqO+8m+WGjeaJp+ihjOWvueaWueWRveS7pCAqL1xyXG4gIHByaXZhdGUgYXN5bmMgb3BlbkNvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBsZXQgc3RhdGU6IENvbXBhbmlvblN0YXRlO1xyXG4gICAgdHJ5IHtcclxuICAgICAgc3RhdGUgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpO1xyXG4gICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgc3RhdGUpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIHN0YXRlID0geyBpZDogc3BlYy5pZCwgZGlyOiAnJywgaW5zdGFsbGVkOiBmYWxzZSwgdmVyc2lvbjogJycsIGVuYWJsZWQ6IGZhbHNlLCBicm9rZW46IGZhbHNlIH07XHJcbiAgICB9XHJcbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHtcclxuICAgICAgdGhpcy5oaWRlRm9yTGF1bmNoKCk7XHJcbiAgICAgIG5ldyBDb21wYW5pb25JbnN0YWxsTW9kYWwoe1xyXG4gICAgICAgIGFwcDogdGhpcy5hcHAsXHJcbiAgICAgICAgc3BlYyxcclxuICAgICAgICBicm9rZW46IHN0YXRlLmJyb2tlbixcclxuICAgICAgICBvbkluc3RhbGxlZDogKCkgPT4gdGhpcy5sYXVuY2hDb21wYW5pb24oc3BlYyksXHJcbiAgICAgIH0pLm9wZW4oKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgLy8g44CM5byA5YWz5YaZ552A5byA44CB5a6e5L6L5YW25a6e5rKh5Yqg6L2944CN5Lmf6KaB6LWw5LiA6YGN5ZCv55So77yI55yf5py65a6e5rWL5Lya56Kw5Yiw77yJXHJcbiAgICBjb25zdCBsb2FkZWQgPSAhISh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0gfSlcclxuICAgICAgLnBsdWdpbnM/LnBsdWdpbnM/LltzcGVjLmlkXTtcclxuICAgIGlmICghc3RhdGUuZW5hYmxlZCB8fCAhbG9hZGVkKSB7XHJcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgZW5hYmxlQ29tcGFuaW9uKHRoaXMuYXBwLCBzcGVjKTtcclxuICAgICAgaWYgKCFvaykge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYCR7c3BlYy5uYW1lfSDlt7Llronoo4XvvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGApO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuqeS9jSDihpIg562J5a+55pa55ZG95Luk5rOo5YaMIOKGkiDmiafooYwgKi9cclxuICBwcml2YXRlIGFzeW5jIGxhdW5jaENvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcclxuICAgIGNvbnN0IHJlYWR5ID0gYXdhaXQgd2FpdEZvckNvbW1hbmQodGhpcy5hcHAsIHNwZWMuY29tbWFuZCwgQ09NTUFORF9XQUlUX01TKTtcclxuICAgIGlmICghcmVhZHkpIHtcclxuICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWwsee7qu+8jOS9huS4u+mdouadv+ayoeiDveiHquWKqOaJk+W8gO+8muS7juWug+iHquW3seeahOS+p+i+ueagj+Wbvuagh+aIluWRveS7pOmdouadv+i/m+WFpWApO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9IH0pLmNvbW1hbmRzO1xyXG4gICAgICBjb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoc3BlYy5jb21tYW5kKTtcclxuICAgIH0gY2F0Y2ggKGUpIHtcclxuICAgICAgbmV3IE5vdGljZShg5omT5byAICR7c3BlYy5uYW1lfSDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhpZGVGb3JMYXVuY2goKTogdm9pZCB7XHJcbiAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5jbG9zZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6QgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHJlZ2lzdGVyQ29tbWFuZHMoKTogdm9pZCB7XHJcbiAgICBjb25zdCBhY3RpdmVIb3N0ID0gKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Q7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAn5omT5byA5YWl5Y+j6Z2i5p2/JywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ub3BlbigpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1mbG9hdCcsIG5hbWU6ICflgZzpnaDvvJrmta7nqpcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdmbG9hdCcpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3puagj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2xlZnQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgncmlnaHQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtdGFiJywgbmFtZTogJ+WBnOmdoO+8muagh+etvumhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3RhYicpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1ib3R0b20nLCBuYW1lOiAn5YGc6Z2g77ya5bqV5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnYm90dG9tJykgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWlzbGFuZCcsIG5hbWU6ICflgZzpnaDvvJrngbXliqjlspsnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdpc2xhbmQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtZWRnZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3pui0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtbGVmdCcpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+i0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ2VkZ2UtcmlnaHQnKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmliYm9uJywgbmFtZTogJ+WBnOmdoO+8muWbvuagh+WMuicsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ucGxhY2UoJ3JpYmJvbicpIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1zdGF0dXNiYXInLCBuYW1lOiAn5YGc6Z2g77ya54q25oCB5qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5wbGFjZSgnc3RhdHVzYmFyJykgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWhlYWRlcicsIG5hbWU6ICflgZzpnaDvvJrpobXnnInlm77moIcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/LnBsYWNlKCdoZWFkZXInKSB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnZHVwbGljYXRlLWNvcHknLFxyXG4gICAgICBuYW1lOiAn5aSN5Yi25b2T5YmN6Z2i5p2/JyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weSh0aGlzLmFjdGl2ZUlkKSxcclxuICAgIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHtcclxuICAgICAgaWQ6ICduZXctY29weScsXHJcbiAgICAgIG5hbWU6ICfmlrDlu7rnqbrnmb3pnaLmnb8nLFxyXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xyXG4gICAgICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVDb3B5KCk7XHJcbiAgICAgICAgbmV3IE5vdGljZShg5bey5paw5bu644CMJHtydC5kYXRhLm5hbWV944CNYCk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnbmV4dC1jb3B5JyxcclxuICAgICAgbmFtZTogJ+WIh+aNouS4i+S4gOS4qumdouadvycsXHJcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XHJcbiAgICAgICAgY29uc3QgaWRzID0gWy4uLnRoaXMuY29waWVzLmtleXMoKV07XHJcbiAgICAgICAgaWYgKCFpZHMubGVuZ3RoKSByZXR1cm47XHJcbiAgICAgICAgY29uc3QgaSA9IGlkcy5pbmRleE9mKHRoaXMuYWN0aXZlSWQpO1xyXG4gICAgICAgIGNvbnN0IG5leHQgPSBpZHNbKGkgKyAxKSAlIGlkcy5sZW5ndGhdO1xyXG4gICAgICAgIHRoaXMuc2V0QWN0aXZlQ29weShuZXh0KTtcclxuICAgICAgICB0aGlzLmNvcGllcy5nZXQobmV4dCk/Lmhvc3Qub3BlbigpO1xyXG4gICAgICAgIG5ldyBOb3RpY2UoYOW9k+WJjemdouadv++8miR7dGhpcy5jb3B5TmFtZShuZXh0KX1gKTtcclxuICAgICAgfSxcclxuICAgIH0pO1xyXG4gICAgdGhpcy5hZGRDb21tYW5kKHtcclxuICAgICAgaWQ6ICdhZGQtZW50cnknLFxyXG4gICAgICBuYW1lOiAn5re75Yqg5YaF5a655YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5wYXBlci5vcGVuQWRkKCksXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAnYWRkLWZpbGUtZW50cnknLFxyXG4gICAgICBuYW1lOiAn5re75Yqg5paH5Lu25Li65YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMucGlja0ZpbGVGb3JFbnRyeSgpLFxyXG4gICAgfSk7XHJcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xyXG4gICAgICBpZDogJ2FkZC1jdXJyZW50LW5vdGUnLFxyXG4gICAgICBuYW1lOiAn5oqK5b2T5YmN56yU6K6w5re75Yqg5Li65YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcclxuICAgICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKTtcclxuICAgICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XHJcbiAgICAgICAgICBuZXcgTm90aWNlKCflhYjmiZPlvIDkuIDnr4fnrJTorrAnKTtcclxuICAgICAgICAgIHJldHVybjtcclxuICAgICAgICB9XHJcbiAgICAgICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/LnBhcGVyLm9wZW5BZGRGb3JQYXRoKGZpbGUucGF0aCk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICAgIHRoaXMuYWRkQ29tbWFuZCh7XHJcbiAgICAgIGlkOiAncmVzY2FuLWVudHJpZXMnLFxyXG4gICAgICBuYW1lOiAn6YeN5paw5omr5o+P5YWl5Y+jJyxcclxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcclxuICAgICAgICBjb25zdCBuID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xyXG4gICAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5pWw5o2uIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgZ2V0RGF0YSgpOiBQbHVnaW5EYXRhIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGE7XHJcbiAgfVxyXG5cclxuICAvKiog6buY6K6k5b2i5oCB77ya5Y+q5Yaz5a6a44CM5LiL5qyh5omT5byA44CN6JC95Zyo5ZOq77yM5YiH6L+H5Y675ZCO5LuN5Y+v55So6aG26YOo5qiq5p2g5pS5ICovXHJcbiAgZ2V0IGRlZmF1bHRGb3JtKCk6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0JyB7XHJcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZGF0YS5kZWZhdWx0Rm9ybTtcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gJ2Zsb2F0JyB8fCB2YWx1ZSA9PT0gJ2JvdHRvbScgfHwgdmFsdWUgPT09ICdsYXN0JyA/IHZhbHVlIDogJ2xhc3QnO1xyXG4gIH1cclxuXHJcbiAgc2V0RGVmYXVsdEZvcm0odmFsdWU6ICdmbG9hdCcgfCAnYm90dG9tJyB8ICdsYXN0Jyk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLmRlZmF1bHRGb3JtID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgaWYgKHZhbHVlID09PSAnZmxvYXQnIHx8IHZhbHVlID09PSAnYm90dG9tJykgdGhpcy5wbGFjZUNvcHkodGhpcy5hY3RpdmVJZCwgdmFsdWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOe8qeeVpeW9ouaAge+8mui0tOi+ueadoeaYr+WQpuaCrOWBnOWxleW8gO+8m+WFs+aOieWQjuWPquiDveeCueW8gCAqL1xyXG4gIGdldCBob3ZlckV4cGFuZCgpOiBib29sZWFuIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGEuaG92ZXJFeHBhbmQgIT09IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgc2V0SG92ZXJFeHBhbmQodmFsdWU6IGJvb2xlYW4pOiB2b2lkIHtcclxuICAgIHRoaXMuZGF0YS5ob3ZlckV4cGFuZCA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDph43lkK/lkI7mmK/lkKbmgaLlpI3mta7nqpfokL3ngrnkuI7lsLrlr7ggKi9cclxuICBnZXQgcmVzdG9yZUZsb2F0KCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuZGF0YS5yZXN0b3JlRmxvYXQgIT09IGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgc2V0UmVzdG9yZUZsb2F0KHZhbHVlOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEucmVzdG9yZUZsb2F0ID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmmL7npLrmoaPkvY3vvJrliqjmlYggLyDlr4bluqYgLyDpppbmrKHlsLrlr7ggLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICAvKiog5Yqo5pWI5qGj5L2N77yI55So5oi35Zyo6K6+572u6YeM6YCJ55qE5Y6f5aeL5YC877yJICovXHJcbiAgZ2V0IG1vdGlvblByZWYoKTogJ2Z1bGwnIHwgJ2xpdGUnIHwgJ29mZicge1xyXG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEubW90aW9uO1xyXG4gICAgcmV0dXJuIHZhbHVlID09PSAnbGl0ZScgfHwgdmFsdWUgPT09ICdvZmYnID8gdmFsdWUgOiAnZnVsbCc7XHJcbiAgfVxyXG5cclxuICBzZXRNb3Rpb24odmFsdWU6ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEubW90aW9uID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5hcHBseUJvZHlBdHRycygpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWunumZheeUn+aViOeahOaho+S9je+8muezu+e7n+OAjOWHj+WwkeWKqOaViOOAjeaXtuaMiSBvZmYg6LWw77yMSlMg5LiOIENTUyDpg73or7vov5nkuKrlgLwgKi9cclxuICBnZXQgZWZmZWN0aXZlTW90aW9uKCk6ICdmdWxsJyB8ICdsaXRlJyB8ICdvZmYnIHtcclxuICAgIGlmICh0aGlzLm1vdGlvblByZWYgPT09ICdvZmYnKSByZXR1cm4gJ29mZic7XHJcbiAgICBpZiAodHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiYgd2luZG93Lm1hdGNoTWVkaWE/LignKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKS5tYXRjaGVzKSByZXR1cm4gJ29mZic7XHJcbiAgICByZXR1cm4gdGhpcy5tb3Rpb25QcmVmO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi+heWKqeWtl+WPt+WvhuW6piAqL1xyXG4gIGdldCBkZW5zaXR5KCk6ICdub3JtYWwnIHwgJ2NvbWZvcnQnIHtcclxuICAgIHJldHVybiB0aGlzLmRhdGEuZGVuc2l0eSA9PT0gJ2NvbWZvcnQnID8gJ2NvbWZvcnQnIDogJ25vcm1hbCc7XHJcbiAgfVxyXG5cclxuICBzZXREZW5zaXR5KHZhbHVlOiAnbm9ybWFsJyB8ICdjb21mb3J0Jyk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLmRlbnNpdHkgPSB2YWx1ZTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgICB0aGlzLmFwcGx5Qm9keUF0dHJzKCk7XHJcbiAgfVxyXG5cclxuICAvKiog6aaW5qyh5omT5byA5rWu56qX55So55qE5bC65a+46aKE6K6+77ybJ2xhc3QnIOihqOekuuayv+eUqOS4iuasoeWwuuWvuCAqL1xyXG4gIGdldCBzaXplUHJlc2V0KCk6ICc4NDAnIHwgJzcyMCcgfCAnbGFzdCcge1xyXG4gICAgY29uc3QgdmFsdWUgPSB0aGlzLmRhdGEuc2l6ZVByZXNldDtcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gJzcyMCcgfHwgdmFsdWUgPT09ICdsYXN0JyA/IHZhbHVlIDogJzg0MCc7XHJcbiAgfVxyXG5cclxuICBzZXRTaXplUHJlc2V0KHZhbHVlOiAnODQwJyB8ICc3MjAnIHwgJ2xhc3QnKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuc2l6ZVByZXNldCA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDmiormoaPkvY3lhpnliLAgYm9kee+8jENTUyDkuI7lkITlrr/kuLvnu5/kuIDmjInlsZ7mgKflj5bvvIzkuI3lho3lkIToh6ror7vorr7nva4gKi9cclxuICBwcml2YXRlIGFwcGx5Qm9keUF0dHJzKCk6IHZvaWQge1xyXG4gICAgaWYgKHR5cGVvZiBkb2N1bWVudCA9PT0gJ3VuZGVmaW5lZCcgfHwgIWRvY3VtZW50LmJvZHkpIHJldHVybjtcclxuICAgIGNvbnN0IGJvZHkgPSBkb2N1bWVudC5ib2R5O1xyXG4gICAgYm9keS5kYXRhc2V0LmJ6aG1Nb3Rpb24gPSB0aGlzLmVmZmVjdGl2ZU1vdGlvbjtcclxuICAgIGJvZHkuZGF0YXNldC5iemhtRGVuc2l0eSA9IHRoaXMuZGVuc2l0eTtcclxuICAgIGJvZHkuZGF0YXNldC5iemhtUGxhdGZvcm0gPSBQbGF0Zm9ybS5pc1dpbiA/ICd3aW4nIDogUGxhdGZvcm0uaXNNYWNPUyA/ICdtYWMnIDogJ290aGVyJztcclxuICB9XHJcblxyXG4gIC8qKiDmmK/lkKborrDlvZUgTDIg5Yqo5L2c77yb5YWz5o6J5ZCO5pe26Ze057q/5LiN5YaN5aKe6ZW/77yM5pen6K6w5b2V5L+d55WZICovXHJcbiAgZ2V0IHJlY29yZFRpbWVsaW5lKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIHRoaXMuZGF0YS5yZWNvcmRUaW1lbGluZSAhPT0gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBzZXRSZWNvcmRUaW1lbGluZSh2YWx1ZTogYm9vbGVhbik6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnJlY29yZFRpbWVsaW5lID0gdmFsdWU7XHJcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xyXG4gICAgdGhpcy5yZWZyZXNoVGltZWxpbmUoKTtcclxuICAgIHRoaXMucmVmcmVzaE1ldGEoKTtcclxuICAgIGlmICh2YWx1ZSkgdm9pZCB0aGlzLnJlZnJlc2hCZWhhdmlvcih0cnVlKTtcclxuICB9XHJcblxyXG4gIC8qKiDml7bpl7Tnur/kv53nlZnojIPlm7TvvIjlpKnvvIkgKi9cclxuICBnZXQgdGltZWxpbmVEYXlzKCk6IDcgfCAzMCB8IDkwIHtcclxuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5kYXRhLnRpbWVsaW5lRGF5cztcclxuICAgIHJldHVybiB2YWx1ZSA9PT0gNyB8fCB2YWx1ZSA9PT0gOTAgPyB2YWx1ZSA6IDMwO1xyXG4gIH1cclxuXHJcbiAgc2V0VGltZWxpbmVEYXlzKHZhbHVlOiA3IHwgMzAgfCA5MCk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnRpbWVsaW5lRGF5cyA9IHZhbHVlO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHZvaWQgdGhpcy5yZWZyZXNoQmVoYXZpb3IodHJ1ZSk7XHJcbiAgfVxyXG5cclxuICBjbGVhclRpbWVsaW5lKCk6IHZvaWQge1xyXG4gICAgdGhpcy5kYXRhLnJlY2VudCA9IFtdO1xyXG4gICAgLy8g6KGM5Li65rWB5pivIGJ6IOeahOaVsOaNru+8jOS4jeWIoO+8m+WPquaKiuOAjOatpOWIu+S5i+WJjeOAjeeahOS7juacrOmdouadv+makOiXj++8jOS5i+WQjuaWsOWKqOS9nOeFp+W4uOWHuueOsFxyXG4gICAgdGhpcy5kYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gRGF0ZS5ub3coKTtcclxuICAgIHRoaXMuYmVoYXZpb3JUaW1lbGluZSA9IFtdO1xyXG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcclxuICAgIHRoaXMucmVmcmVzaFRpbWVsaW5lKCk7XHJcbiAgICB0aGlzLnJlZnJlc2hNZXRhKCk7XHJcbiAgICB2b2lkIHRoaXMucmVmcmVzaEJlaGF2aW9yKHRydWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumhteW8gOWFs++8muaJp+ihjOiEmuacrOWJjeimgeS4jeimgeehruiupCAqL1xyXG4gIHNldENvbmZpcm1TY3JpcHRzKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XHJcbiAgICB0aGlzLmRhdGEuY29uZmlybVNjcmlwdHMgPSB2YWx1ZTtcclxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIG5vcm1hbGl6ZURhdGEocmF3OiBQbHVnaW5EYXRhKTogUGx1Z2luRGF0YSB7XHJcbiAgICBjb25zdCBkYXRhOiBQbHVnaW5EYXRhID0gKHJhdyAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JykgPyByYXcgOiB7fTtcclxuICAgIGNvbnN0IGNvcGllczogQ29weURhdGFbXSA9IFtdO1xyXG4gICAgaWYgKEFycmF5LmlzQXJyYXkoZGF0YS5jb3BpZXMpKSB7XHJcbiAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBkYXRhLmNvcGllcykge1xyXG4gICAgICAgIGlmICghaXRlbSB8fCB0eXBlb2YgaXRlbS5pZCAhPT0gJ3N0cmluZycgfHwgIWl0ZW0uaWQpIGNvbnRpbnVlO1xyXG4gICAgICAgIGNvcGllcy5wdXNoKHtcclxuICAgICAgICAgIGlkOiBpdGVtLmlkLFxyXG4gICAgICAgICAgbmFtZTogU3RyaW5nKGl0ZW0ubmFtZSB8fCAn6Z2i5p2/JyksXHJcbiAgICAgICAgICBraW5kOiB0eXBlb2YgaXRlbS5raW5kID09PSAnc3RyaW5nJyA/IGl0ZW0ua2luZCA6ICdmbG9hdCcsXHJcbiAgICAgICAgICBmbG9hdDogaXRlbS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC55KVxyXG4gICAgICAgICAgICA/IHsgeDogaXRlbS5mbG9hdC54LCB5OiBpdGVtLmZsb2F0LnkgfVxyXG4gICAgICAgICAgICA6IG51bGwsXHJcbiAgICAgICAgICBmbG9hdFNpemU6IGl0ZW0uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdFNpemUuaClcclxuICAgICAgICAgICAgPyB7IHc6IGl0ZW0uZmxvYXRTaXplLncsIGg6IGl0ZW0uZmxvYXRTaXplLmggfVxyXG4gICAgICAgICAgICA6IG51bGwsXHJcbiAgICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoaXRlbS5oaWRkZW4pID8gaXRlbS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcclxuICAgICAgICAgIGdyaXBIaW50RG9uZTogaXRlbS5ncmlwSGludERvbmUgPT09IHRydWUsXHJcbiAgICAgICAgICBncmlwT3BlbnM6IE51bWJlci5pc0Zpbml0ZShpdGVtLmdyaXBPcGVucykgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKGl0ZW0uZ3JpcE9wZW5zIGFzIG51bWJlcikpIDogMCxcclxuICAgICAgICB9KTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgaWYgKCFjb3BpZXMubGVuZ3RoKSB7XHJcbiAgICAgIGNvcGllcy5wdXNoKHtcclxuICAgICAgICBpZDogJ21haW4nLFxyXG4gICAgICAgIG5hbWU6ICfkuLvpnaLmnb8nLFxyXG4gICAgICAgIGtpbmQ6IHR5cGVvZiBkYXRhLmtpbmQgPT09ICdzdHJpbmcnID8gZGF0YS5raW5kIDogJ2Zsb2F0JyxcclxuICAgICAgICBmbG9hdDogZGF0YS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KVxyXG4gICAgICAgICAgPyB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH1cclxuICAgICAgICAgIDogbnVsbCxcclxuICAgICAgICBmbG9hdFNpemU6IGRhdGEuZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcclxuICAgICAgICAgID8geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH1cclxuICAgICAgICAgIDogbnVsbCxcclxuICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoZGF0YS5oaWRkZW4pID8gZGF0YS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcbiAgICBkYXRhLmNvcGllcyA9IGNvcGllcztcclxuICAgIGRhdGEuY3VzdG9tID0gQXJyYXkuaXNBcnJheShkYXRhLmN1c3RvbSkgPyBkYXRhLmN1c3RvbS5maWx0ZXIoKGUpID0+IGUgJiYgZS5pZCAmJiBlLm5hbWUgJiYgZS50YXJnZXQpIDogW107XHJcbiAgICBkYXRhLnJlY2VudCA9IEFycmF5LmlzQXJyYXkoZGF0YS5yZWNlbnQpXHJcbiAgICAgID8gZGF0YS5yZWNlbnRcclxuICAgICAgICAuZmlsdGVyKChyKSA9PiByICYmIHR5cGVvZiByLmlkID09PSAnc3RyaW5nJyAmJiBOdW1iZXIuaXNGaW5pdGUoci5hdCkpXHJcbiAgICAgICAgLnNsaWNlKDAsIDE2KVxyXG4gICAgICAgIC5tYXAoKHIpID0+ICh7IGlkOiByLmlkLCBhdDogci5hdCB9KSlcclxuICAgICAgOiBbXTtcclxuICAgIGRhdGEuY29uZmlybVNjcmlwdHMgPSBkYXRhLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZTtcclxuICAgIGRhdGEuZGVmYXVsdEZvcm0gPSBkYXRhLmRlZmF1bHRGb3JtID09PSAnZmxvYXQnIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdib3R0b20nIHx8IGRhdGEuZGVmYXVsdEZvcm0gPT09ICdsYXN0J1xyXG4gICAgICA/IGRhdGEuZGVmYXVsdEZvcm1cclxuICAgICAgOiAnbGFzdCc7XHJcbiAgICBkYXRhLmhvdmVyRXhwYW5kID0gZGF0YS5ob3ZlckV4cGFuZCAhPT0gZmFsc2U7XHJcbiAgICBkYXRhLnJlc3RvcmVGbG9hdCA9IGRhdGEucmVzdG9yZUZsb2F0ICE9PSBmYWxzZTtcclxuICAgIGRhdGEucmVjb3JkVGltZWxpbmUgPSBkYXRhLnJlY29yZFRpbWVsaW5lICE9PSBmYWxzZTtcclxuICAgIGRhdGEudGltZWxpbmVEYXlzID0gZGF0YS50aW1lbGluZURheXMgPT09IDcgfHwgZGF0YS50aW1lbGluZURheXMgPT09IDkwID8gZGF0YS50aW1lbGluZURheXMgOiAzMDtcclxuICAgIGRhdGEuZW50cnlPcmRlciA9IEFycmF5LmlzQXJyYXkoZGF0YS5lbnRyeU9yZGVyKVxyXG4gICAgICA/IFsuLi5uZXcgU2V0KGRhdGEuZW50cnlPcmRlci5maWx0ZXIoKGlkKSA9PiB0eXBlb2YgaWQgPT09ICdzdHJpbmcnICYmIGlkKSldXHJcbiAgICAgIDogW107XHJcbiAgICBkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0ID0gdHlwZW9mIGRhdGEuYmVoYXZpb3JDbGVhcmVkQXQgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmJlaGF2aW9yQ2xlYXJlZEF0KVxyXG4gICAgICA/IGRhdGEuYmVoYXZpb3JDbGVhcmVkQXRcclxuICAgICAgOiAwO1xyXG4gICAgZGF0YS5tb3Rpb24gPSBkYXRhLm1vdGlvbiA9PT0gJ2xpdGUnIHx8IGRhdGEubW90aW9uID09PSAnb2ZmJyA/IGRhdGEubW90aW9uIDogJ2Z1bGwnO1xyXG4gICAgZGF0YS5kZW5zaXR5ID0gZGF0YS5kZW5zaXR5ID09PSAnY29tZm9ydCcgPyAnY29tZm9ydCcgOiAnbm9ybWFsJztcclxuICAgIGRhdGEuc2l6ZVByZXNldCA9IGRhdGEuc2l6ZVByZXNldCA9PT0gJzcyMCcgfHwgZGF0YS5zaXplUHJlc2V0ID09PSAnbGFzdCcgPyBkYXRhLnNpemVQcmVzZXQgOiAnODQwJztcclxuICAgIGRhdGEuYWN0aXZlID0gdHlwZW9mIGRhdGEuYWN0aXZlID09PSAnc3RyaW5nJyAmJiBjb3BpZXMuc29tZSgoYykgPT4gYy5pZCA9PT0gZGF0YS5hY3RpdmUpXHJcbiAgICAgID8gZGF0YS5hY3RpdmVcclxuICAgICAgOiBjb3BpZXNbMF0uaWQ7XHJcbiAgICByZXR1cm4gZGF0YTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2NoZWR1bGVTYXZlKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcclxuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XHJcbiAgICAgIHRoaXMuZmx1c2hEYXRhKCk7XHJcbiAgICB9LCAyMDApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBmbHVzaERhdGEoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XHJcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcclxuICAgIH1cclxuICAgIGlmICh0aGlzLmNvcGllcy5zaXplKSB7XHJcbiAgICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocnQpID0+IHJ0LmRhdGEpO1xyXG4gICAgICB0aGlzLmRhdGEuYWN0aXZlID0gdGhpcy5hY3RpdmVJZDtcclxuICAgIH1cclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEua2luZDtcclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEuZmxvYXQ7XHJcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0U2l6ZTtcclxuICAgIGRlbGV0ZSB0aGlzLmRhdGEuaGlkZGVuO1xyXG4gICAgdm9pZCB0aGlzLnNhdmVEYXRhKHRoaXMuZGF0YSkuY2F0Y2goKGUpID0+IGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDkv53lrZjmlbDmja7lpLHotKUnLCBlKSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFqOWxgOahpSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgaW5zdGFsbEJyaWRnZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJyaWRnZTogQnpIb21lQnJpZGdlID0ge1xyXG4gICAgICB2ZXJzaW9uOiAxLFxyXG4gICAgICByZWdpc3RlcjogKGVudHJ5OiBCekhvbWVFbnRyeSkgPT4ge1xyXG4gICAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoZW50cnkpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgdW5yZWdpc3RlcjogKGlkOiBzdHJpbmcpID0+IHtcclxuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoaWQpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgdW5yZWdpc3Rlck93bmVyOiAob3duZXI6IHN0cmluZykgPT4ge1xyXG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlckJ5T3duZXIob3duZXIpO1xyXG4gICAgICAgIHRoaXMucmVmcmVzaEVudHJpZXMoKTtcclxuICAgICAgfSxcclxuICAgICAgbGlzdDogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXHJcbiAgICAgIG9wZW46ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5ob3N0Lm9wZW4oKSxcclxuICAgIH07XHJcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xyXG4gIH1cclxufVxyXG5cclxuLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6TnrYnlvoUgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuaW50ZXJmYWNlIENvbW1hbmRzTGlrZSB7XHJcbiAgY29tbWFuZHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcclxuICBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bjtcclxufVxyXG5cclxuZnVuY3Rpb24gY29tbWFuZFJlYWR5KGFwcDogdW5rbm93biwgaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gIGNvbnN0IGNvbW1hbmRzID0gKGFwcCBhcyB7IGNvbW1hbmRzPzogQ29tbWFuZHNMaWtlIH0pPy5jb21tYW5kcz8uY29tbWFuZHM7XHJcbiAgcmV0dXJuICEhY29tbWFuZHMgJiYgT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eS5jYWxsKGNvbW1hbmRzLCBpZCk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHNsZWVwKG1zOiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcclxuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgbXMpKTtcclxufVxyXG5cclxuYXN5bmMgZnVuY3Rpb24gd2FpdEZvckNvbW1hbmQoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xyXG4gIGNvbnN0IGRlYWRsaW5lID0gRGF0ZS5ub3coKSArIHRpbWVvdXRNcztcclxuICBkbyB7XHJcbiAgICBpZiAoY29tbWFuZFJlYWR5KGFwcCwgaWQpKSByZXR1cm4gdHJ1ZTtcclxuICAgIGF3YWl0IHNsZWVwKDIwMCk7XHJcbiAgfSB3aGlsZSAoRGF0ZS5ub3coKSA8IGRlYWRsaW5lKTtcclxuICByZXR1cm4gY29tbWFuZFJlYWR5KGFwcCwgaWQpO1xyXG59XHJcbiIsICIvKipcbiAqIGJ6IOWGheWuuemmlumhteeahOOAjOWfn+WkluinguihqOOAje+8muWRveS7pCBpZCDihpIg5ZCN5a2XIC8g5ZOB54mM6ImyIC8g5o6S5L2N44CCXG4gKlxuICog6L+Z5pivKirlj6ror7vnmoTop4bop4nlr7npvZDooagqKu+8jOS4jeaYr+S4muWKoeaVsOaNru+8mlxuICog6YCa55So5YWl5Y+j5pys6Lqr5LiN5om/6L295Lu75L2V5Z+f55qE55+l6K+G77yM5L2G5pei54S26KaB5rGC44CM5rWu56qX5ZKMIGJ6IOmmlumhtemVv+W+l+S4gOagt+OAje+8jFxuICog5Z+f5ZCN44CB5Z+f6Imy44CB6KGM5bqP5bCx5b+F6aG75LiOIGJ6IOmmlumhte+8iHNyYy9ob21lL3NoYXJlZC50cyDnmoQgRE9NQUlOUyAvIERPTUFJTl9ET1TvvInlkIzmupDvvIxcbiAqIOWQpuWImeWQjOS4gOS7veeJiOW8j+S4i+S8muaYr+S4gOeJh+m7keWbvuagh+OAgeaLvOmfs+W6j+OAgeWSjOW4puaPkuS7tuWJjee8gOeahOihjOWQjeOAglxuICpcbiAqIOihqOWklueahOWRveS7pOeFp+aUtu+8jOiQveWcqOacq+WwvuOAgeeUqOS4reaAp+iJsuKAlOKAlGJ6IOS7peWQjuWKoOWfn+S4jemcgOimgeaUuei/memHjOS5n+S4jeS8mua8j+WFpeWPo+OAglxuICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgS25vd25FbnRyeSB7XG4gIC8qKiDmmL7npLrlkI3vvIhieiDpppbpobXlj6PlvoTvvJrljrvmjonlkb3ku6TlkI3ph4znmoTjgIxieiDCtyDjgI3liY3nvIDkuI7jgIzorqHliJIv6Z2i5p2/44CN6L+Z57G75ZCO57yA77yJICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIOWTgeeJjOiJsu+8iGJ6IOmmlumhtSBET01BSU5fRE9UIOWQjOWAvO+8iSAqL1xuICBjb2xvcjogc3RyaW5nO1xuICAvKiog5o6S5L2N77yIYnog6aaW6aG1IERPTUFJTlMg5pWw57uE6aG65bqPIMOXMTDvvIkgKi9cbiAgb3JkZXI6IG51bWJlcjtcbn1cblxuLyoqIOWGhee9ruS4ieS4qumFjeWll+aPkuS7tueahCBpZCDihpIg5o6S5L2N77yI5LiOIGJ6IOmmlumhteaKiuivu+S5pi/lpI3kuaAv6K6w6LSm5pys5aS55Zyo5Z+f5Lit6Ze055qE5L2N572u5LiA6Ie077yJICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OX09SREVSOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge1xuICAnYnotcmVhZGVyJzogNDAsXG4gICdiei1yZXZpZXcnOiA1MCxcbiAgJ2J6LWJpbGwnOiA4MCxcbn07XG5cbmV4cG9ydCBjb25zdCBLTk9XTl9FTlRSSUVTOiBSZWNvcmQ8c3RyaW5nLCBLbm93bkVudHJ5PiA9IHtcbiAgJ2J6LWRpYXJ5LW9wZW4nOiB7IG5hbWU6ICfml6XorrDmnKwnLCBjb2xvcjogJyNlNjczNDEnLCBvcmRlcjogMTAgfSxcbiAgJ2J6LW1lbW8tb3Blbic6IHsgbmFtZTogJ+Wkh+W/mOW9lScsIGNvbG9yOiAnI2U4NTkwYycsIG9yZGVyOiAyMCB9LFxuICAnYnotY2luZW1hLW9wZW4nOiB7IG5hbWU6ICflvbHpmaInLCBjb2xvcjogJyNlNjk1MWQnLCBvcmRlcjogMzAgfSxcbiAgJ2J6LXBvbW9kb3JvLW9wZW4nOiB7IG5hbWU6ICfnlarojITpkp8nLCBjb2xvcjogJyNlNTUzNGInLCBvcmRlcjogNjAgfSxcbiAgJ2J6LWZhdm9yaXRlcy1vcGVuJzogeyBuYW1lOiAn5pS26JeP5pysJywgY29sb3I6ICcjZjBiNDI5Jywgb3JkZXI6IDcwIH0sXG4gICdiei1jbGlwYm9vay1vcGVuJzogeyBuYW1lOiAn5Ymq6JeP5pysJywgY29sb3I6ICcjMmY5ZTVmJywgb3JkZXI6IDkwIH0sXG4gICdiei1wZW9wbGUtb3Blbic6IHsgbmFtZTogJ+iEuOiwsScsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxMDAgfSxcbiAgJ2J6LWtub3dsZWRnZS1vcGVuJzogeyBuYW1lOiAn55+l6K+G55uSJywgY29sb3I6ICcjYzI1NTlkJywgb3JkZXI6IDExMCB9LFxuICAnYnotYm9va3NoZWxmLW9wZW4nOiB7IG5hbWU6ICfkuablupMnLCBjb2xvcjogJyMzZDdiZDYnLCBvcmRlcjogMTIwIH0sXG4gICdiei1nYW1lc2hlbGYtb3Blbic6IHsgbmFtZTogJ+a4uOaIj+W6kycsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxMzAgfSxcbiAgJ2J6LXNlY29uZGJyYWluLW9wZW4nOiB7IG5hbWU6ICfnrKzkuozlpKfohJEnLCBjb2xvcjogJyNhMzNkMmEnLCBvcmRlcjogMTQwIH0sXG4gICdiei1iZWxvbmdpbmdzLW9wZW4nOiB7IG5hbWU6ICflvZLnianmnKwnLCBjb2xvcjogJyM0NWEzNWMnLCBvcmRlcjogMTUwIH0sXG4gICdiei1lbmNyeXB0LW9wZW4nOiB7IG5hbWU6ICfkv53pmanlupMnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTYwIH0sXG4gICdiei1wYXNzd29yZC12YXVsdC1vcGVuJzogeyBuYW1lOiAn5a+G56CB5pysJywgY29sb3I6ICcjYzlhMjI3Jywgb3JkZXI6IDE3MCB9LFxuICAnYnotZG9jay1vcGVuJzogeyBuYW1lOiAn5bel5YW35Z2eJywgY29sb3I6ICcjNWM3YzlhJywgb3JkZXI6IDE4MCB9LFxuICAnYnotc2V0dGluZ3MtcGFuZWwtb3Blbic6IHsgbmFtZTogJ+iuvue9ricsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxOTAgfSxcbn07XG5cbi8qKlxuICog5LiO5YaF572u5YWl5Y+j5ZCM5LmJ55qEIGJ6IOWRveS7pO+8muaUtuS6huS8muWHuueOsOS4pOihjOWQjOWQjeWFpeWPo++8iOWGhee9rueahOOAjOWkjeS5oOOAjeS4juWklumDqOeahFxuICog44CM5aSN5Lmg6K6h5YiS44CN5piv5ZCM5LiA5Lu25LqL77yJ77yM5pWF5Zyo5Y+R546w6Zi25q616Lez6L+H44CCXG4gKi9cbmV4cG9ydCBjb25zdCBTS0lQX0NPTU1BTkRTOiBSZWFkb25seVNldDxzdHJpbmc+ID0gbmV3IFNldChbJ2J6LXJldmlldy1vcGVuJ10pO1xuXG4vKiog6KGo5aSW5ZG95Luk55qE6JC95L2N77ya6YO95o6S5Zyo5YaF572u5LiO5bey55+l5Z+f5LmL5ZCO77yM5b285q2k5L+d5oyB5ZG95Luk6KGo6aG65bqPICovXG5leHBvcnQgY29uc3QgRkFMTEJBQ0tfT1JERVIgPSA5MDA7XG5cbmV4cG9ydCBmdW5jdGlvbiBrbm93bk9mKGlkOiBzdHJpbmcpOiBLbm93bkVudHJ5IHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIEtOT1dOX0VOVFJJRVNbaWRdO1xufVxuIiwgIi8qKlxuICog5YWl5Y+j5rOo5YaM6KGo77yaSG9tZSDkuI3lhoXnva7ku7vkvZXln5/vvIzlj6rmlLbjgIzliKvkurrnu5nnmoTlhaXlj6PjgI3jgIJcbiAqXG4gKiDkuKTkuKrmnaXmupDvvJpcbiAqICAxLiDoh6rliqjlj5HnjrDigJTigJTlkK/liqjml7bmiavkuIDpgY0gT2JzaWRpYW4g5ZG95Luk6KGo77yM5oqK5ZCE5o+S5Lu25rOo5YaM55qEIGAqLW9wZW5gIOexu+WRveS7pFxuICogICAgIO+8iGJ6IOeahOWfn+WFpeWPo+WwseaYr+i/meagt+adpeeahO+8jGBiei1kaWFyeS1vcGVuYCDov5nnp43miYHlubPlhpnms5XkuZ/orqTvvInmlLbmiJDlhaXlj6PvvJtcbiAqICAyLiDkuLvliqjms6jlhozigJTigJTlhbbku5bmj5Lku7bpgJrov4flhajlsYDmoaUgYHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKWAg5oqK6Ieq5bex55qE5YWl5Y+jXG4gKiAgICAg77yI5Zu+5qCHIC8g5ZCN56ewIC8g5ZG95Luk5oiW5Zue6LCD77yJ5Lqk57uZIEhvbWXjgIJcbiAqXG4gKiDms6jlhozooajlj6rnrqHjgIzmlLbjgI3vvIzkuI3norAgRE9N77yb6K6w5LiN5L2P44CM55So5oi36ZqQ6JeP5LqG5ZOq5Lqb44CN55Sx5o+S5Lu25pWw5o2u5bGC6LSf6LSj44CCXG4gKi9cblxuaW1wb3J0IHsgRkFMTEJBQ0tfT1JERVIsIFNLSVBfQ09NTUFORFMsIGtub3duT2YgfSBmcm9tICcuL2tub3duJztcblxuZXhwb3J0IHR5cGUgRW50cnlUYXJnZXRLaW5kID1cbiAgfCAnY29tbWFuZCdcbiAgfCAnbm90ZSdcbiAgfCAnZmlsZSdcbiAgfCAnaW1hZ2UnXG4gIHwgJ3ZpZGVvJ1xuICB8ICdhdWRpbydcbiAgfCAnbGluaydcbiAgfCAnc2NyaXB0JztcblxuLyoqIOeCueWHu+WFpeWPo+WQjuWOu+WTqu+8muWRveS7pOOAgeW6k+WGheaWh+S7tuOAgeWklumTvuaIluS4gOauteiEmuacrCAqL1xuZXhwb3J0IGludGVyZmFjZSBFbnRyeVRhcmdldCB7XG4gIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgLyoqIGNvbW1hbmQg55SoICovXG4gIGNvbW1hbmQ/OiBzdHJpbmc7XG4gIC8qKiDlupPlhoXmlofku7bvvIhub3RlL2ZpbGUvaW1hZ2UvdmlkZW8vYXVkaW8vc2NyaXB077yJ55So77yM6Lev5b6E55u45a+55bqT5qC5ICovXG4gIHBhdGg/OiBzdHJpbmc7XG4gIC8qKiBsaW5rIOeUqCAqL1xuICB1cmw/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lRW50cnkge1xuICAvKiog5ZSv5LiAIGlk77yI6Ieq5Yqo5Y+R546w55So5ZG95LukIGlk77yb5aSW6YOo5rOo5YaM55So5a+55pa557uZ55qEIGlk77yJICovXG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIGx1Y2lkZSDlm77moIflkI3vvJvnvLrnnIEgYm94ICovXG4gIGljb24/OiBzdHJpbmc7XG4gIC8qKiDlm77moIfpopzoibLvvIhieiDpppbpobXmjInln5/oibLnnYDoibLvvJvnvLrnnIHntKvvvIkgKi9cbiAgY29sb3I/OiBzdHJpbmc7XG4gIC8qKiDlia/moIfpopjvvJrkuIDlj6Xor53or7Tov5nkuKrlhaXlj6PmmK/lubLlmJvnmoQgKi9cbiAgZGVzYz86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWRveS7pCBpZO+8iOS4jiBydW4g5LqM6YCJ5LiA77yb6YO95pyJ5pe25LyY5YWIIHJ1bu+8iSAqL1xuICBjb21tYW5kPzogc3RyaW5nO1xuICAvKiog54K55Ye75omn6KGM55qE5Zue6LCD77yI5ZCM6L+b56iL5o+S5Lu25Y+v55u05o6l57uZ5Ye95pWw77yJICovXG4gIHJ1bj86ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xuICAvKiog5YaF5a655YWl5Y+j77ya5ZG95LukIC8g56yU6K6wIC8g5paH5Lu2IC8g6ZO+5o6lIC8g6ISa5pys77yI5pyJIHRhcmdldCDml7bkvJjlhYjkuo4gY29tbWFuZO+8iSAqL1xuICB0YXJnZXQ/OiBFbnRyeVRhcmdldDtcbiAgLyoqIOadpea6kOagh+etvu+8mmJ6IC8g5o+S5Lu2IGlkIC8g5omL5YqoICovXG4gIG93bmVyPzogc3RyaW5nO1xuICAvKiog5o6S5bqP5p2D6YeN77yI5bCP55qE5Zyo5YmN77yb57y655yB5oyJ5ZCN56ew77yJICovXG4gIG9yZGVyPzogbnVtYmVyO1xufVxuXG4vKiog6Ieq5Yqo5Y+R546w5pe255qE5ZG95Luk5Yik5a6a77ya5o+S5Lu25rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk5LiN5pS277yJICovXG5mdW5jdGlvbiBsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGlmICghKGJhcmUgPT09ICdvcGVuJyB8fCAvLW9wZW4kLy50ZXN0KGJhcmUpIHx8IC9eb3Blbi0vLnRlc3QoYmFyZSkpKSByZXR1cm4gZmFsc2U7XG4gIC8vIOaKpeWRiiAvIOWIhuaekCAvIOe7n+iuoSAvIOe7g+S5oCDov5nnsbvmmK/mn5DkuKrln5/nmoTlrZDlhaXlj6PvvIzkuI3mmK/pppbpobXkuIrnmoTkuIDooYxcbiAgaWYgKC8oXnwtKShxdWl6fHJlcG9ydHxhbmFseXNpc3xzdGF0c3xjaGVja3VwfGd1aWRlfGNoYW5nZWxvZ3xoZWxwfHNhbmRib3h8YW5vdGhlcikoLXwkKS9pLnRlc3QoYmFyZSkpIHJldHVybiBmYWxzZTtcbiAgLy8g6K6+572u6Z2i5p2/5pivIGJ6IOmmlumhteeahOS4gOihjO+8jOWFtuS9meOAjOiuvue9ruOAjeexu+WRveS7pOS7jeaYr+WtkOWFpeWPo1xuICBpZiAoL3NldHRpbmdzfHNldHVwL2kudGVzdChiYXJlKSAmJiBiYXJlICE9PSAnc2V0dGluZ3MtcGFuZWwtb3BlbicpIHJldHVybiBmYWxzZTtcbiAgcmV0dXJuIHRydWU7XG59XG5cbi8qKiDliaXmjonlkb3ku6TlkI3ph4znmoTmj5Lku7bliY3nvIDvvJpgYnogwrcg5pel6K6w5pysYCDihpIgYOaXpeiusOacrGDvvIxgRm9vOiDmiZPlvIDigKZgIOKGkiBg5omT5byA4oCmYCAqL1xuZnVuY3Rpb24gc3RyaXBQcmVmaXgobmFtZTogc3RyaW5nLCBwcmVmaXg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGVzY2FwZWQgPSBwcmVmaXgucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcbiAgY29uc3Qgb3V0ID0gbmFtZS5yZXBsYWNlKG5ldyBSZWdFeHAoYF5cXFxccyoke2VzY2FwZWR9XFxcXHMqW8K3Ou+8mlxcXFwtXVxcXFxzKmAsICdpJyksICcnKS50cmltKCk7XG4gIHJldHVybiBvdXQgfHwgbmFtZTtcbn1cblxuZXhwb3J0IGNsYXNzIEVudHJ5UmVnaXN0cnkge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgQnpIb21lRW50cnk+KCk7XG5cbiAgLyoqIOS4u+WKqOazqOWGjO+8iOmHjeWkjSBpZCDopobnm5bvvJtvd25lciDlj6/nlKjkuo7liIbnu4Qv5riF55CG77yJICovXG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmICghZW50cnk/LmlkIHx8ICFlbnRyeS5uYW1lKSByZXR1cm47XG4gICAgdGhpcy5lbnRyaWVzLnNldChlbnRyeS5pZCwge1xuICAgICAgaWNvbjogJ2JveCcsXG4gICAgICAuLi5lbnRyeSxcbiAgICAgIG93bmVyOiBlbnRyeS5vd25lciB8fCAnZXh0ZXJuYWwnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gIH1cblxuICB1bnJlZ2lzdGVyQnlPd25lcihvd25lcjogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBbaWQsIGVdIG9mIFsuLi50aGlzLmVudHJpZXNdKSB7XG4gICAgICBpZiAoZS5vd25lciA9PT0gb3duZXIpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgIH1cbiAgfVxuXG4gIGhhcyhpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5oYXMoaWQpO1xuICB9XG5cbiAgLyoqIOWFqOmDqOWFpeWPo++8iOaMiSBvcmRlciDmjpLvvJvlkIwgb3JkZXIg5L+d5oyB5rOo5YaM6aG65bqP77yM5LiN5YaN5oyJ5ZCN5a2X6YeN5o6S77yJICovXG4gIGxpc3QoKTogQnpIb21lRW50cnlbXSB7XG4gICAgY29uc3QgYWxsID0gWy4uLnRoaXMuZW50cmllcy52YWx1ZXMoKV07XG4gICAgLy8gQXJyYXkucHJvdG90eXBlLnNvcnQg5piv56iz5a6a5o6S5bqP77yab3JkZXIg55u45ZCM5Y2z5L+d5oyBIE1hcCDnmoTmj5LlhaXluo/vvIg9IGJ6IOWRveS7pOihqOeahOazqOWGjOW6j++8iVxuICAgIGFsbC5zb3J0KChhLCBiKSA9PiAoYS5vcmRlciA/PyBGQUxMQkFDS19PUkRFUikgLSAoYi5vcmRlciA/PyBGQUxMQkFDS19PUkRFUikpO1xuICAgIHJldHVybiBhbGw7XG4gIH1cblxuICAvKiog5LiOIGxpc3Qg5ZCM5LmJ77yM6K6+572uL+euoeeQhueVjOmdoueUqCAqL1xuICBhbGwoKTogQnpIb21lRW50cnlbXSB7XG4gICAgcmV0dXJuIHRoaXMubGlzdCgpO1xuICB9XG5cbiAgLyoqXG4gICAqIOS7jiBPYnNpZGlhbiDlkb3ku6Tooajoh6rliqjmlLblhaXlj6PjgIJcbiAgICog5Y+q5pS244CM5bey6KOF5o+S5Lu244CN5rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk55qE5YmN57yA5LiN5Zyo5o+S5Lu25riF5Y2V6YeM77yM5aSp54S25o6S6Zmk77yJ77yMXG4gICAqIOW3suazqOWGjOeahOWQjCBpZCDkuI3opobnm5bvvIjlpJbpg6jms6jlhozkvJjlhYjvvInvvJtgZXhjbHVkZWAg6YeM55qE5ZG95Luk77yI5YaF572u6YWN5aWX5o+S5Lu277yJ5LiN6YeN5aSN5pS244CCXG4gICAqXG4gICAqIOWRveS7pCBpZCDmnInkuKTnp43lhpnms5XvvIzpg73opoHorqTvvJpcbiAgICogICAtIGDmj5Lku7ZpZDrlkb3ku6RpZGDvvIhPYnNpZGlhbiDmoIflh4bvvInvvJtcbiAgICogICAtIGDmj5Lku7ZpZC3lkb3ku6RpZGDvvIhieiDns7vnmoTmiYHlubPlhpnms5XvvIzlpoIgYGJ6LWRpYXJ5LW9wZW5g77yJ44CCXG4gICAqIOaJgeW5s+WGmeazleayoeacieWGkuWPt++8jOS9huesrOS4gOauteS7jeaYr+aPkuS7tiBpZO+8jOaVheaMieesrOS4gOauteWOu+aPkuS7tua4heWNlemHjOaguOOAglxuICAgKi9cbiAgZGlzY292ZXIoYXBwOiB1bmtub3duLCBleGNsdWRlPzogUmVhZG9ubHlTZXQ8c3RyaW5nPik6IG51bWJlciB7XG4gICAgY29uc3QgYSA9IGFwcCBhcyB7XG4gICAgICBjb21tYW5kcz86IHsgY29tbWFuZHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9O1xuICAgICAgcGx1Z2lucz86IHsgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICB9O1xuICAgIGNvbnN0IGNvbW1hbmRzID0gYT8uY29tbWFuZHM/LmNvbW1hbmRzO1xuICAgIGNvbnN0IG1hbmlmZXN0cyA9IGE/LnBsdWdpbnM/Lm1hbmlmZXN0cyA/PyB7fTtcbiAgICBjb25zdCBwbHVnaW5JZHMgPSBuZXcgU2V0KE9iamVjdC5rZXlzKG1hbmlmZXN0cykpO1xuICAgIGlmICghY29tbWFuZHMgfHwgdHlwZW9mIGNvbW1hbmRzICE9PSAnb2JqZWN0JykgcmV0dXJuIDA7XG4gICAgbGV0IGFkZGVkID0gMDtcbiAgICBsZXQgZmFsbGJhY2sgPSAwO1xuICAgIGZvciAoY29uc3QgW2lkLCByYXddIG9mIE9iamVjdC5lbnRyaWVzKGNvbW1hbmRzKSkge1xuICAgICAgaWYgKGV4Y2x1ZGU/LmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKFNLSVBfQ09NTUFORFMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBjbWQgPSByYXcgYXMgeyBuYW1lPzogc3RyaW5nOyBpY29uPzogc3RyaW5nIH0gfCBudWxsO1xuICAgICAgaWYgKCFjbWQgfHwgdHlwZW9mIGNtZC5uYW1lICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgICBjb25zdCBzZXAgPSBpZC5pbmRleE9mKCc6Jyk7XG4gICAgICBsZXQgcHJlZml4OiBzdHJpbmc7XG4gICAgICBsZXQgYmFyZTogc3RyaW5nO1xuICAgICAgaWYgKHNlcCA+IDApIHtcbiAgICAgICAgcHJlZml4ID0gaWQuc2xpY2UoMCwgc2VwKTtcbiAgICAgICAgYmFyZSA9IGlkLnNsaWNlKHNlcCArIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZmxhdCA9IC9eKFthLXowLTldKyktKC4rKSQvLmV4ZWMoaWQpO1xuICAgICAgICBpZiAoIWZsYXQpIGNvbnRpbnVlO1xuICAgICAgICBwcmVmaXggPSBmbGF0WzFdO1xuICAgICAgICBiYXJlID0gZmxhdFsyXTtcbiAgICAgIH1cbiAgICAgIGlmICghcGx1Z2luSWRzLmhhcyhwcmVmaXgpKSBjb250aW51ZTtcbiAgICAgIGlmIChwcmVmaXggPT09ICdiei1ob21lJykgY29udGludWU7IC8vIOS4jeaUtuiHquW3sVxuICAgICAgaWYgKHByZWZpeCA9PT0gJ2J6JyAmJiBiYXJlID09PSAnaG9tZS1vcGVuJykgY29udGludWU7IC8vIGJ6IOeahOWGheWuuemmlumhteS4jiBIb21lIOWQjOS5ie+8jOWIq+aUtuaIkOWFpeWPo1xuICAgICAgaWYgKCFsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZSkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHRoaXMuZW50cmllcy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGtub3duID0ga25vd25PZihpZCk7XG4gICAgICB0aGlzLnJlZ2lzdGVyKHtcbiAgICAgICAgaWQsXG4gICAgICAgIG5hbWU6IGtub3duPy5uYW1lID8/IHN0cmlwUHJlZml4KGNtZC5uYW1lLCBwcmVmaXgpLFxuICAgICAgICBpY29uOiBjbWQuaWNvbiB8fCAnYm94JyxcbiAgICAgICAgY29sb3I6IGtub3duPy5jb2xvcixcbiAgICAgICAgLy8g6KGo5aSW5YWl5Y+j5rKh5pyJ5Y+v5L+h55qE5Ymv6aKY77yI5ZG95Luk5ZCN5bey57uP6K+05LqG5piv5bmy5LuA5LmI55qE77yJ77yM55WZ56m65q+U44CM5p2l6IeqIGJ644CN5bmy5YeAXG4gICAgICAgIGRlc2M6ICcnLFxuICAgICAgICBjb21tYW5kOiBpZCxcbiAgICAgICAgb3duZXI6IHByZWZpeCxcbiAgICAgICAgb3JkZXI6IGtub3duPy5vcmRlciA/PyBGQUxMQkFDS19PUkRFUiArIGZhbGxiYWNrKyssXG4gICAgICB9KTtcbiAgICAgIGFkZGVkKys7XG4gICAgfVxuICAgIHJldHVybiBhZGRlZDtcbiAgfVxufVxuXG4vKiog5YWo5bGA5qGl77ya5YW25LuW5o+S5Lu25ZyoIG9ubG9hZCDph4zmi7/liLAgSG9tZSDmj5Lku7blrp7kvovlkI7nlKggKi9cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lQnJpZGdlIHtcbiAgdmVyc2lvbjogMTtcbiAgcmVnaXN0ZXIoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZDtcbiAgdW5yZWdpc3Rlck93bmVyKG93bmVyOiBzdHJpbmcpOiB2b2lkO1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W107XG4gIG9wZW4oKTogdm9pZDtcbn1cblxuZXhwb3J0IGNvbnN0IEJSSURHRV9LRVkgPSAnYnpIb21lJztcbiIsICIvKipcclxuICog5YWl5Y+j6Z2i5p2/77yaSG9tZSDllK/kuIDnmoTlhoXlrrnlvaLmgIHigJTigJTkuIDlvKDjgIzlhaXlj6PmuIXljZXjgI3jgIJcclxuICpcclxuICog54mI5byPIDE6MSDlr7npvZAgZGVzaWduL2Zvcm1zLXByb3RvdHlwZS5odG1s77yaXHJcbiAqICAg5aS06KGM77ya6L+RIDcg5aSp5ZGo5Y6GICsg5pel5pyfICsg5Ymv5pysIGNoaXAgKyDlpI3liLYv5YWz6ZetXHJcbiAqICAg5Lik5qCP77ya5YWl5Y+j77yI5ZCr5LuK5aSp5Yqo6Z2Z77yJLyBMMiDliqjkvZzml7bpl7Tnur8gKyDmqKrmnaDmj5DnpLogKyDlvaLmgIHkuIvmi4lcclxuICogICDlrrnlmajmn6Xor6LvvJriiaQ1NTkg5Y2V5YiX77yI5pS25o6J5Y+z5qCP77yM5bqV6YOo5Ye65b2i5oCB6IO25ZuK77yJXHJcbiAqXHJcbiAqIOexu+WQjee7n+S4gCBiemhtLSDliY3nvIDvvJpieiDpppbpobXkuZ/nlKggLmJ6LWhvbWUtKiDkuIDlpZfvvIzkuKTkuKrmj5Lku7blkIzml7blkK/nlKjml7blkIzlkI3kvJrkupLnm7hcclxuICog6KaG55uW77yM5pWF6L+Z6YeM5Yi75oSP5LiN5aSN55So5a6D55qE57G75ZCN44CCXHJcbiAqL1xyXG5pbXBvcnQgeyBQbGF0Zm9ybSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcclxuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xyXG5cclxuZXhwb3J0IGludGVyZmFjZSBQYW5lbFJlY2VudCB7XHJcbiAgZW50cnk6IEJ6SG9tZUVudHJ5O1xyXG4gIHRpbWU6IHN0cmluZztcclxufVxyXG5cclxuLyoqIOaXtumXtOe6v+S4gOadoe+8muWFpeWPo+WQjSArIOWKqOS9nCArIOaXtumXtO+8m+WPquiusOWKqOS9nO+8jOS4jeaQrOato+aWhyAqL1xyXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsVGltZWxpbmVJdGVtIHtcclxuICAvKiog5LuK5aSpIC8g5pio5aSpIC8gOOaciDEy5pel77yb55So5LqO5YiG57uE5bCP5qCH6aKYICovXHJcbiAgZGF5Pzogc3RyaW5nO1xyXG4gIHRpbWU6IHN0cmluZztcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgdGl0bGU6IHN0cmluZztcclxuICBzdWI6IHN0cmluZztcclxuICBjb2xvcj86IHN0cmluZztcclxuICAvKiog5Y6f5aeL5pe26Ze05oiz77yI5a+85Ye655So77yb5ZGo5Y6G562b6YCJ5oyJ5a6D55qE5pys5Zyw5pelIGtleSDliIbnu4TvvIkgKi9cclxuICBhdD86IG51bWJlcjtcclxufVxyXG5cclxuZXhwb3J0IHR5cGUgUXVpY2tLaW5kID0gJ25ldycgfCAnc2VhcmNoJyB8ICdzZXR0aW5ncyc7XHJcblxyXG4vKiog6KGM5bC+5b6956ug55qE54q25oCB6Imy77yad2FybiA9IOacquWuieijhe+8iOeQpeePgO+8ie+8jG9mZiA9IOW3suWBnOeUqO+8iOeBsO+8iSAqL1xyXG5leHBvcnQgdHlwZSBCYWRnZUtpbmQgPSAnd2FybicgfCAnb2ZmJyB8IHVuZGVmaW5lZDtcclxuXHJcbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxBcGkge1xyXG4gIGVudHJpZXMoKTogQnpIb21lRW50cnlbXTtcclxuICBydW4oZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcclxuICAvKiog6KGM5bC+54Gw5a2X77ya5aSW6YOo5o+S5Lu255qE5a6J6KOF54q25oCB5LyY5YWI5LqO5Ymv6aKYICovXHJcbiAgYmFkZ2U/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZztcclxuICAvKiog6K+l6KGM5piv5ZCm54Gw5YyW77yI5aSW6YOo5o+S5Lu25rKh6KOF5aW977yJICovXHJcbiAgZGltPyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xyXG4gIC8qKiDlvr3nq6DnirbmgIHoibLvvJrmnKrlronoo4UgLyDlt7LlgZznlKggKi9cclxuICBiYWRnZUtpbmQ/KGVudHJ5OiBCekhvbWVFbnRyeSk6IEJhZGdlS2luZDtcclxuICAvKiogaG92ZXIg6KGM5pe25b6956ug5o2i5oiQ55qE5LiL5LiA5q2l5paH5qGIICovXHJcbiAgYmFkZ2VBY3Rpb24/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB8IHVuZGVmaW5lZDtcclxuICAvKiog5LuK5aSp5pyJ5Yqo6Z2Z77ya5b2p54K56JC96Imy44CB6K6h5YWl44CMTiDkuKrlhaXlj6Pku4rlpKnmnInliqjpnZnjgI0gKi9cclxuICBob3Q/KGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW47XHJcbiAgLyoqIOWktOmDqOWkjeWItumSru+8muWkjeWItuW9k+WJjemdouadv+WJr+acrCAqL1xyXG4gIGR1cGxpY2F0ZT8oKTogdm9pZDtcclxuICAvKiog5aS06YOo5YWz6Zet6ZKuICovXHJcbiAgY2xvc2U/KCk6IHZvaWQ7XHJcbiAgLyoqIOWFpeWPo+WIl+agh+mimOWPs+S+p+eahOWKoOWPtyAqL1xyXG4gIGFkZD8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xyXG4gIC8qKiDlj7PkuIrop5Lpvb/ova7vvJrnurjmhJ/orr7nva7lsYIgKi9cclxuICBzZXR0aW5ncz8ocGFuZWxFbDogSFRNTEVsZW1lbnQpOiB2b2lkO1xyXG4gIC8qKiDmnIDov5HmiZPlvIDov4fnmoTlhaXlj6PvvIjmnIDlpJogNCDmnaHvvJvml7bpl7Tnur/nvLrmlbDmja7ml7blm57pgIDnlKjvvIkgKi9cclxuICByZWNlbnQ/KCk6IFBhbmVsUmVjZW50W107XHJcbiAgLyoqIOaXtumXtOe6v++8iEwyIOWKqOS9nOe6p++8ie+8m+ayoeacieaVsOaNruaXtuaYvuekuuepuuaAgSAqL1xyXG4gIHRpbWVsaW5lPygpOiBQYW5lbFRpbWVsaW5lSXRlbVtdO1xyXG4gIC8qKiDml7bpl7Tnur/ohJrms6jnmoTmlbDmja7nuqfliKvvvJrmnInooYzkuLrmtYHlhpkgTDLvvIzlj6rmnInmnKzmnLrmiZPlvIDorrDlvZXlhpkgTDEgKi9cclxuICB0aW1lbGluZUxldmVsPygpOiBzdHJpbmc7XHJcbiAgLyoqIOaXtumXtOe6v+OAjE4g5Liq5YWl5Y+j5pyJ5Yqo6Z2Z44CN77ya5pyJ6KGM5Li65rWB5pe25oyJ6KGM5Li65rWB6YeM55qE5Z+f566XICovXHJcbiAgdGltZWxpbmVIb3Q/KCk6IG51bWJlcjtcclxuICAvKiog6KGM5Li65rWB6K+75Y+W5aSx6LSl77yabGl2ZSBkb3Qg6JC955Cl54+AICovXHJcbiAgdGltZWxpbmVFcnJvcj8oKTogYm9vbGVhbjtcclxuICAvKiog6Z2i5p2/6ZSA5q+B5YmN77yM5a6/5Li755So5p2l5pS25o6J5oyC5Zyo5aSW6Z2i55qE57q45oSf5bGCICovXHJcbiAgZGVzdHJveT8oKTogdm9pZDtcclxuICAvKiog5Y+z5qCP5b+r5o235pON5L2cICovXHJcbiAgcXVpY2s/KGtpbmQ6IFF1aWNrS2luZCk6IHZvaWQ7XHJcbiAgLyoqIOWJr+acrOWQje+8iOWktOihjCBjaGlwIOS4juW9ouaAgeiPnOWNleWktOmDqOWxleekuu+8iSAqL1xyXG4gIGNvcHlOYW1lPzogc3RyaW5nO1xyXG4gIC8qKiDlia/mnKzouqvku73oibLngrnvvIjlpI3liLbml7bmjInluo/lj7fliIbphY3vvIkgKi9cclxuICBjb3B5QWNjZW50Pzogc3RyaW5nO1xyXG4gIC8qKiDlvaLmgIHkuIvmi4nvvJrnm7TmjqXliIfliLDlj6bkuIDnp43lrr/kuLsgKi9cclxuICBwbGFjZT8oa2luZDogc3RyaW5nKTogdm9pZDtcclxufVxyXG5cclxuY29uc3QgU0hBUEVTOiBBcnJheTxbc3RyaW5nLCBzdHJpbmddPiA9IFtcclxuICBbJ2Zsb2F0JywgJ+a1rueqlyddLFxyXG4gIFsnbGVmdCcsICflt6bmoI/pobUnXSxcclxuICBbJ3JpZ2h0JywgJ+WPs+agj+mhtSddLFxyXG4gIFsndGFiJywgJ+agh+etvumhtSddLFxyXG4gIFsnYm90dG9tJywgJ+W6leagjyddLFxyXG4gIFsnaXNsYW5kJywgJ+eBteWKqOWymyddLFxyXG4gIFsnZWRnZS1sZWZ0JywgJ+W3pui0tOi+uSddLFxyXG4gIFsnZWRnZS1yaWdodCcsICflj7PotLTovrknXSxcclxuICBbJ3JpYmJvbicsICflm77moIfljLonXSxcclxuICBbJ3N0YXR1c2JhcicsICfnirbmgIHmoI8nXSxcclxuICBbJ2hlYWRlcicsICfpobXnnInlm77moIcnXSxcclxuXTtcclxuXHJcbi8qKiDnp7vliqjnq6/nirbmgIHmoI8gLyByaWJib24gLyDpobXnnIkgLyDlupXmoI/ov5nkupvljp/nlJ/lrr/kuLvkuI3kuIDlrprlrZjlnKjvvIzliKvmiornlKjmiLfpgIHov5vnnIvkuI3op4HnmoTlvaLmgIEgKi9cclxuY29uc3QgTU9CSUxFX1NIQVBFUyA9IG5ldyBTZXQoWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddKTtcclxuY29uc3Qgc2hhcGVzRm9yVWkgPSAoKTogQXJyYXk8W3N0cmluZywgc3RyaW5nXT4gPT4gKFxyXG4gIFBsYXRmb3JtLmlzTW9iaWxlID8gU0hBUEVTLmZpbHRlcigoW2tpbmRdKSA9PiBNT0JJTEVfU0hBUEVTLmhhcyhraW5kKSkgOiBTSEFQRVNcclxuKTtcclxuXHJcbi8qKiDkuI4gZm9ybXMtcHJvdG90eXBlIOWQjOS4gOWllyAyMMOXMjAg57q/5oCn5Zu+5qCH77yI5YaF6IGU77yM6YG/5YWNIEx1Y2lkZSDlnIbop5Iv5q+U5L6L5LiN5ZCM77yJICovXHJcbmNvbnN0IElDT05TOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gIGZsb2F0OiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHJlY3QgeD1cIjYuMlwiIHk9XCI3LjRcIiB3aWR0aD1cIjcuNlwiIGhlaWdodD1cIjQuOFwiIHJ4PVwiMVwiLz4nLFxyXG4gIGxlZnQ6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTggNC41djExXCIvPicsXHJcbiAgcmlnaHQ6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTEyIDQuNXYxMVwiLz4nLFxyXG4gIHRhYjogJzxyZWN0IHg9XCIzXCIgeT1cIjUuMlwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMC40XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNMyA4LjZoMTRcIi8+PHBhdGggZD1cIk02LjIgOC42VjUuMlwiLz4nLFxyXG4gIGJvdHRvbTogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNMyAxMi42aDE0XCIvPicsXHJcbiAgaXNsYW5kOiAnPHJlY3QgeD1cIjQuMlwiIHk9XCIzLjZcIiB3aWR0aD1cIjExLjZcIiBoZWlnaHQ9XCI0LjZcIiByeD1cIjIuM1wiLz4nLFxyXG4gICdlZGdlLWxlZnQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk01LjYgOHY0XCIvPicsXHJcbiAgJ2VkZ2UtcmlnaHQnOiAnPHJlY3QgeD1cIjNcIiB5PVwiNC41XCIgd2lkdGg9XCIxNFwiIGhlaWdodD1cIjExXCIgcng9XCIyLjJcIi8+PHBhdGggZD1cIk0xNC40IDh2NFwiLz4nLFxyXG4gIHJpYmJvbjogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxjaXJjbGUgY3g9XCI2LjZcIiBjeT1cIjguNlwiIHI9XCIuODVcIi8+PGNpcmNsZSBjeD1cIjYuNlwiIGN5PVwiMTEuNFwiIHI9XCIuODVcIi8+JyxcclxuICBzdGF0dXNiYXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgMTIuOGgxNFwiLz48cGF0aCBkPVwiTTEyLjQgMTUuMWgyLjZcIi8+JyxcclxuICBoZWFkZXI6ICc8cmVjdCB4PVwiM1wiIHk9XCI0LjVcIiB3aWR0aD1cIjE0XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjIuMlwiLz48cGF0aCBkPVwiTTMgOC4yaDE0XCIvPjxjaXJjbGUgY3g9XCIxNC42XCIgY3k9XCI2LjNcIiByPVwiLjhcIi8+JyxcclxuICBib29rOiAnPHBhdGggZD1cIk01LjIgMy40aDkuMWExIDEgMCAwIDEgMSAxdjExLjJhMSAxIDAgMCAxLTEgMUg1LjJhMSAxIDAgMCAxLTEtMVY0LjRhMSAxIDAgMCAxIDEtMVpcIi8+PHBhdGggZD1cIk04LjEgMy40djEzLjJcIi8+JyxcclxuICBjYXJkczogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNS42XCIgd2lkdGg9XCIxMS4yXCIgaGVpZ2h0PVwiOS44XCIgcng9XCIyXCIvPjxwYXRoIGQ9XCJNNi4yIDMuNmg5LjVhMSAxIDAgMCAxIDEgMXY5LjVcIi8+PHBhdGggZD1cIk02LjQgOS4yaDVcIi8+JyxcclxuICB3YWxsZXQ6ICc8cGF0aCBkPVwiTTMuNiA2LjRhMiAyIDAgMCAxIDItMmg4LjdhMSAxIDAgMCAxIDEgMXYxLjJcIi8+PHJlY3QgeD1cIjMuNlwiIHk9XCI2LjRcIiB3aWR0aD1cIjEyLjhcIiBoZWlnaHQ9XCI5LjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0xMi42IDExLjNoMy44XCIvPicsXHJcbiAgcGVuOiAnPHBhdGggZD1cIk0xMi45IDMuN2wzLjQgMy40TDcuMiAxNi4ybC00IC45LjktNFpcIi8+JyxcclxuICBtZW1vOiAnPHJlY3QgeD1cIjRcIiB5PVwiMy42XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03LjIgNy40aDUuNk03LjIgMTAuNGg0LjJcIi8+JyxcclxuICBzaGVsZjogJzxwYXRoIGQ9XCJNNCAzLjh2MTIuNE04LjYgMy44djEyLjRNMTMuMiAzLjh2MTIuNFwiLz48cGF0aCBkPVwiTTMgMTYuNmgxNFwiLz4nLFxyXG4gIGZpbG06ICc8cmVjdCB4PVwiMy40XCIgeT1cIjQuNlwiIHdpZHRoPVwiMTMuMlwiIGhlaWdodD1cIjEwLjhcIiByeD1cIjJcIi8+PHBhdGggZD1cIk03IDQuNnYxMC44TTEzIDQuNnYxMC44TTMuNCAxMGgxMy4yXCIvPicsXHJcbiAgY29weTogJzxyZWN0IHg9XCI3XCIgeT1cIjdcIiB3aWR0aD1cIjlcIiBoZWlnaHQ9XCI5XCIgcng9XCIxLjZcIi8+PHBhdGggZD1cIk0xMyA3VjUuNkExLjYgMS42IDAgMCAwIDExLjQgNEg1LjZBMS42IDEuNiAwIDAgMCA0IDUuNnY1LjhBMS42IDEuNiAwIDAgMCA1LjYgMTNIN1wiLz4nLFxyXG4gIHg6ICc8cGF0aCBkPVwiTTUgNWwxMCAxME0xNSA1TDUgMTVcIi8+JyxcclxuICBwbHVzOiAnPHBhdGggZD1cIk0xMCA0LjV2MTFNNC41IDEwaDExXCIvPicsXHJcbiAgc2VhcmNoOiAnPGNpcmNsZSBjeD1cIjlcIiBjeT1cIjlcIiByPVwiNVwiLz48cGF0aCBkPVwiTTEyLjggMTIuOGwzLjYgMy42XCIvPicsXHJcbiAgbW9yZTogJzxjaXJjbGUgY3g9XCI1XCIgY3k9XCIxMFwiIHI9XCIxXCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTVcIiBjeT1cIjEwXCIgcj1cIjFcIi8+JyxcclxuICBncmlwOiAnPGNpcmNsZSBjeD1cIjdcIiBjeT1cIjZcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjZcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiN1wiIGN5PVwiMTBcIiByPVwiMVwiLz48Y2lyY2xlIGN4PVwiMTNcIiBjeT1cIjEwXCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjdcIiBjeT1cIjE0XCIgcj1cIjFcIi8+PGNpcmNsZSBjeD1cIjEzXCIgY3k9XCIxNFwiIHI9XCIxXCIvPicsXHJcbiAgY2hldkxlZnQ6ICc8cGF0aCBkPVwiTTEyIDVsLTUgNSA1IDVcIi8+JyxcclxuICBjaGV2UmlnaHQ6ICc8cGF0aCBkPVwiTTggNWw1IDUtNSA1XCIvPicsXHJcbiAgY2hldkRvd246ICc8cGF0aCBkPVwiTTYgOGw0IDQgNC00XCIvPicsXHJcbiAgY2hlY2s6ICc8cGF0aCBkPVwiTTQuMiAxMC40bDMuNiAzLjYgOC04LjRcIi8+JyxcclxuICBmaWxlOiAnPHBhdGggZD1cIk01LjIgMy40aDUuOWwzLjkgMy45djkuNGExIDEgMCAwIDEtMSAxSDUuMmExIDEgMCAwIDEtMS0xVjQuNGExIDEgMCAwIDEgMS0xWlwiLz48cGF0aCBkPVwiTTExIDMuNHY0aDRcIi8+JyxcclxuICBmb2xkZXI6ICc8cGF0aCBkPVwiTTMuNSA2LjRhMiAyIDAgMCAxIDItMmgyLjlsMS41IDJoNC42YTIgMiAwIDAgMSAyIDJ2NS44YTIgMiAwIDAgMS0yIDJINS41YTIgMiAwIDAgMS0yLTJaXCIvPicsXHJcbiAgZ3JhcGg6ICc8Y2lyY2xlIGN4PVwiNlwiIGN5PVwiMTMuMlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwLjVcIiBjeT1cIjYuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1XCIgY3k9XCIxMlwiIHI9XCIxLjVcIi8+PHBhdGggZD1cIk03LjIgMTEuOWwyLjItMy43TTExLjkgNy41bDIuMiAzLjFcIi8+JyxcclxuICBzZXR0aW5nczogJzxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTBcIiByPVwiMi41XCIvPjxwYXRoIGQ9XCJNMTAgMy4ydjEuNU0xMCAxNS4zdjEuNU0xNi44IDEwaC0xLjVNNC43IDEwSDMuMk0xNC44IDUuMmwtMSAxTTYuMiAxMy44bC0xIDFNMTQuOCAxNC44bC0xLTFNNi4yIDYuMmwtMS0xXCIvPicsXHJcbiAgZ2VhcjogJzxwYXRoIGQ9XCJNOC4zIDMuNmgzLjRsLjQgMS42IDEuNC44IDEuNi0uNSAxLjcgMi45LTEuMiAxLjJ2MS42bDEuMiAxLjItMS43IDIuOS0xLjYtLjUtMS40LjgtLjQgMS42SDguM2wtLjQtMS42LTEuNC0uOC0xLjYuNS0xLjctMi45IDEuMi0xLjJ2LTEuNkwzLjIgOC40bDEuNy0yLjkgMS42LjUgMS40LS44WlwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjIuMlwiLz4nLFxyXG4gIGxheW91dDogJzxyZWN0IHg9XCIzXCIgeT1cIjQuNVwiIHdpZHRoPVwiMTRcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNOCA0LjV2MTFcIi8+JyxcclxuICBjYWxlbmRhcjogJzxyZWN0IHg9XCIzLjVcIiB5PVwiNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMlwiLz48cGF0aCBkPVwiTTMuNSA4LjRoMTNNNyAzLjV2M00xMyAzLjV2M1wiLz4nLFxyXG4gIHRvZG86ICc8cmVjdCB4PVwiNFwiIHk9XCI0XCIgd2lkdGg9XCIxMlwiIGhlaWdodD1cIjEyXCIgcng9XCIzXCIvPjxwYXRoIGQ9XCJNNy4yIDEwLjJsMiAyIDMuOC00XCIvPicsXHJcbiAgY2xvY2s6ICc8Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjZcIi8+PHBhdGggZD1cIk0xMCA2LjRWMTBsMi41IDEuNVwiLz4nLFxyXG4gIHJlcGVhdDogJzxwYXRoIGQ9XCJNNSA3LjZBNSA1IDAgMCAxIDE1IDlNMTUgMTIuNEE1IDUgMCAwIDEgNSAxMVwiLz48cGF0aCBkPVwiTTUgNC42djNoM00xNSAxNS40di0zaC0zXCIvPicsXHJcbiAgcGx1Z2luOiAnPHBhdGggZD1cIk03LjcgMy42YTIuMSAyLjEgMCAwIDEgNC4yIDB2MWgyLjJhMS4zIDEuMyAwIDAgMSAxLjMgMS4zdjIuMWgxYTIuMSAyLjEgMCAwIDEgMCA0LjJoLTF2Mi4xYTEuMyAxLjMgMCAwIDEtMS4zIDEuM2gtMi4ydi0xYTIuMSAyLjEgMCAwIDAtNC4yIDB2MUg1LjVhMS4zIDEuMyAwIDAgMS0xLjMtMS4zdi0yLjFoMWEyLjEgMi4xIDAgMCAwIDAtNC4yaC0xVjUuOWExLjMgMS4zIDAgMCAxIDEuMy0xLjNoMi4yWlwiLz4nLFxyXG4gIGNvbW1hbmQ6ICc8cmVjdCB4PVwiMy41XCIgeT1cIjQuNVwiIHdpZHRoPVwiMTNcIiBoZWlnaHQ9XCIxMVwiIHJ4PVwiMi4yXCIvPjxwYXRoIGQ9XCJNNi44IDhsMi4yIDIuMi0yLjIgMi4yTTEwLjYgMTIuNGgyLjhcIi8+JyxcclxuICBsaW5rOiAnPHBhdGggZD1cIk04LjIgMTEuOGwzLjYtMy42XCIvPjxwYXRoIGQ9XCJNNy4zIDYuMmwxLjQtMS40YTMuMiAzLjIgMCAwIDEgNC41IDQuNWwtMS40IDEuNFwiLz48cGF0aCBkPVwiTTEyLjcgMTMuOGwtMS40IDEuNGEzLjIgMy4yIDAgMCAxLTQuNS00LjVsMS40LTEuNFwiLz4nLFxyXG4gIGltYWdlOiAnPHJlY3QgeD1cIjMuNVwiIHk9XCI0LjVcIiB3aWR0aD1cIjEzXCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PGNpcmNsZSBjeD1cIjcuM1wiIGN5PVwiOC4xXCIgcj1cIjEuMVwiLz48cGF0aCBkPVwiTTQuNiAxMy42bDMuNC0zLjQgMi4zIDIuMyAxLjYtMS42IDMuNSAzLjVcIi8+JyxcclxuICB0ZXJtaW5hbDogJzxyZWN0IHg9XCIzLjJcIiB5PVwiNC41XCIgd2lkdGg9XCIxMy42XCIgaGVpZ2h0PVwiMTFcIiByeD1cIjJcIi8+PHBhdGggZD1cIk0zLjIgNy44aDEzLjZcIi8+PHBhdGggZD1cIk02LjMgMTAuNGwxLjkgMS43LTEuOSAxLjdNMTAuMyAxMy44aDNcIi8+JyxcclxuICB0cmFzaDogJzxwYXRoIGQ9XCJNNC41IDZoMTFNOCA2VjQuNWg0VjZNNiA2bC43IDkuNGExLjUgMS41IDAgMCAwIDEuNSAxLjRoMy42YTEuNSAxLjUgMCAwIDAgMS41LTEuNEwxNCA2XCIvPjxwYXRoIGQ9XCJNOC41IDl2NU0xMS41IDl2NVwiLz4nLFxyXG4gIGRvd25sb2FkOiAnPHBhdGggZD1cIk0xMCA0djhNNi41IDkuNUwxMCAxM2wzLjUtMy41XCIvPjxwYXRoIGQ9XCJNNC41IDE1LjVoMTFcIi8+JyxcclxufTtcclxuXHJcbi8qKiDlhoXnva4gLyDlt7Lnn6Xln5/lnKjljp/lnovph4znmoTlm77moIflj6PlkLvvvIjlhbbkvZnlhaXlj6Pku43lsIrph43mj5Lku7bnu5nnmoQgTHVjaWRlIOWbvuagh++8iSAqL1xyXG5jb25zdCBFTlRSWV9JQ09OOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gICdiei1yZWFkZXInOiAnYm9vaycsXHJcbiAgJ2J6LXJldmlldyc6ICdjYXJkcycsXHJcbiAgJ2J6LWJpbGwnOiAnd2FsbGV0JyxcclxuICAnYnotZGlhcnktb3Blbic6ICdwZW4nLFxyXG4gICdiei1tZW1vLW9wZW4nOiAnbWVtbycsXHJcbiAgJ2J6LWJvb2tzaGVsZi1vcGVuJzogJ3NoZWxmJyxcclxuICAnYnotY2luZW1hLW9wZW4nOiAnZmlsbScsXHJcbn07XHJcblxyXG5jb25zdCBXRUVLREFZUyA9IFsn5LiAJywgJ+S6jCcsICfkuIknLCAn5ZubJywgJ+S6lCcsICflha0nLCAn5pelJ107XHJcblxyXG5jb25zdCBTUExJVF9LRVkgPSAnYnotaG9tZS1wYW5lbC1zcGxpdCc7XHJcbmNvbnN0IERFRkFVTFRfU1BMSVQgPSAwLjQ2O1xyXG5cclxuZnVuY3Rpb24gaW5pdGlhbFNwbGl0KCk6IG51bWJlciB7XHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHJhdyA9IHBhcnNlRmxvYXQobG9jYWxTdG9yYWdlLmdldEl0ZW0oU1BMSVRfS0VZKSB8fCAnJyk7XHJcbiAgICBpZiAocmF3ID49IDAuMiAmJiByYXcgPD0gMC44KSByZXR1cm4gcmF3O1xyXG4gIH0gY2F0Y2gge1xyXG4gICAgLyog6ZqQ56eB5qih5byPIC8g5rKZ566x6YeMIGxvY2FsU3RvcmFnZSDkuI3lj6/nlKjlsLHnlKjpu5jorqTlgLwgKi9cclxuICB9XHJcbiAgcmV0dXJuIERFRkFVTFRfU1BMSVQ7XHJcbn1cclxuXHJcbmNvbnN0IHBhZDIgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xyXG5cclxuZnVuY3Rpb24gaWNvbihuYW1lOiBzdHJpbmcsIHNpemUgPSAxNik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGA8c3ZnIGNsYXNzPVwiaWNcIiB3aWR0aD1cIiR7c2l6ZX1cIiBoZWlnaHQ9XCIke3NpemV9XCIgdmlld0JveD1cIjAgMCAyMCAyMFwiIGZpbGw9XCJub25lXCJgXHJcbiAgICArIGAgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMS41XCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiIHN0cm9rZS1saW5lam9pbj1cInJvdW5kXCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+YFxyXG4gICAgKyBgJHtJQ09OU1tuYW1lXSB8fCAnJ308L3N2Zz5gO1xyXG59XHJcblxyXG5mdW5jdGlvbiBicmFuZChzaXplID0gMTYpOiBzdHJpbmcge1xyXG4gIHJldHVybiBgPHN2ZyBjbGFzcz1cImljIGJyYW5kbWFya1wiIHdpZHRoPVwiJHtzaXplfVwiIGhlaWdodD1cIiR7c2l6ZX1cIiB2aWV3Qm94PVwiMCAwIDIwIDIwXCIgZmlsbD1cImN1cnJlbnRDb2xvclwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPmBcclxuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjQuNlwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjEwXCIgY3k9XCI0LjZcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxNS40XCIgY3k9XCI0LjZcIiByPVwiMS41XCIvPidcclxuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTBcIiBjeT1cIjEwXCIgcj1cIjEuNVwiLz48Y2lyY2xlIGN4PVwiMTUuNFwiIGN5PVwiMTBcIiByPVwiMS41XCIvPidcclxuICAgICsgJzxjaXJjbGUgY3g9XCI0LjZcIiBjeT1cIjE1LjRcIiByPVwiMS41XCIvPjxjaXJjbGUgY3g9XCIxMFwiIGN5PVwiMTUuNFwiIHI9XCIxLjVcIi8+PGNpcmNsZSBjeD1cIjE1LjRcIiBjeT1cIjE1LjRcIiByPVwiMS41XCIvPidcclxuICAgICsgJzwvc3ZnPic7XHJcbn1cclxuXHJcbi8qKiDnurjmhJ/lvLnlsYLlpI3nlKjpnaLmnb/nmoTlkIzkuIDlpZcgMjDDlzIwIOWbvuaghyAqL1xyXG5leHBvcnQgZnVuY3Rpb24gaWNvbkh0bWwobmFtZTogc3RyaW5nLCBzaXplID0gMTYpOiBzdHJpbmcge1xyXG4gIHJldHVybiBpY29uKG5hbWUsIHNpemUpO1xyXG59XHJcblxyXG4vKiDlrr/kuLvvvIjlupXmoI8gLyDlspsgLyDotLTovrkgLyDokL3ngrnmj5DnpLogLyDnurjniYfvvInkuZ/nlKjlkIzkuIDlpZflm77lvaLvvIzpgb/lhY0gTHVjaWRlIOS4jumdouadv+mHjOS4pOWJr+iEuCAqL1xyXG5leHBvcnQgZnVuY3Rpb24gYnJhbmRIdG1sKHNpemUgPSAxNik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGJyYW5kKHNpemUpO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gZm9ybUljb25IdG1sKGtpbmQ6IHN0cmluZywgc2l6ZSA9IDEyKTogc3RyaW5nIHtcclxuICByZXR1cm4gaWNvbihJQ09OU1traW5kXSA/IGtpbmQgOiAnZ3JpcCcsIHNpemUpO1xyXG59XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gZW50cnlHbHlwaEh0bWwoZTogQnpIb21lRW50cnksIHNpemUgPSAxNyk6IHN0cmluZyB7XHJcbiAgY29uc3QgbmFtZSA9IEVOVFJZX0lDT05bZS5pZF0gfHwgKGUuaWNvbiAmJiBJQ09OU1tlLmljb25dID8gZS5pY29uIDogJycpO1xyXG4gIGlmIChuYW1lKSByZXR1cm4gaWNvbihuYW1lLCBzaXplKTtcclxuICByZXR1cm4gYDxzcGFuIGRhdGEtYnotbHVjaWRlPVwiJHtlc2NhcGVBdHRyKGUuaWNvbiB8fCAnYm94Jyl9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPmA7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGRheUtleU9mKHRzOiBudW1iZXIpOiBzdHJpbmcge1xyXG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0cyk7XHJcbiAgcmV0dXJuIGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIoZC5nZXREYXRlKCkpfWA7XHJcbn1cclxuXHJcbmV4cG9ydCBjbGFzcyBQYW5lbCB7XHJcbiAgcm9vdDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGFwaTogUGFuZWxBcGk7XHJcbiAgcHJpdmF0ZSBob3N0TGFiZWwgPSAn5rWu56qXJztcclxuICBwcml2YXRlIGhvc3RLaW5kID0gJ2Zsb2F0JztcclxuICBwcml2YXRlIGNvcHlOYW1lID0gJ+mdouadvyc7XHJcbiAgLyoqIOWFpeWPo+WIl+ihqOeahOa7muWKqOS9jee9ru+8muW9ouaAgeWIh+aNouWPquaQrCBET03vvIzkuI3or6Xlm57liLDpobbpg6ggKi9cclxuICBwcml2YXRlIGxpc3RTY3JvbGwgPSAwO1xyXG4gIC8qKiDml7bpl7Tnur/mu5rliqjkvY3nva7vvIzlkIznkIYgKi9cclxuICBwcml2YXRlIHRsU2Nyb2xsID0gMDtcclxuICAvKiog5Lik5qCP5q+U5L6L77yaMC4y4oCTMC4477yM6buY6K6kIDQ2JSAqL1xyXG4gIHByaXZhdGUgc3BsaXQgPSBpbml0aWFsU3BsaXQoKTtcclxuICAvKiog5ZGo5Y6G6YCJ5Lit55qE5pel5pyfIGtlee+8iFlZWVktTU0tRETvvInvvJtudWxsID0g5LuK5aSp77yI5LiN6L+H5ruk77yJICovXHJcbiAgcHJpdmF0ZSBzZWxlY3RlZERheTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOWFpeWPo+WIl+acrOWcsOi/h+a7pOivjSAqL1xyXG4gIHByaXZhdGUgZW50cnlRdWVyeSA9ICcnO1xyXG4gIC8qKiDkuI3lj6/op4HmnJ/pl7TooqvmoIfohI/vvJrkuIvmrKHmmL7npLrml7bmlbTku73ph43nlLsgKi9cclxuICBwcml2YXRlIGRpcnR5ID0gZmFsc2U7XHJcblxyXG4gIHByaXZhdGUgZm9ybU1lbnU6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBmb3JtTWVudVRyaWdnZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBvbkRvY0NsaWNrID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlRG9jQ2xpY2soZSk7XHJcbiAgcHJpdmF0ZSBvbkRvY0tleSA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZURvY0tleShlKTtcclxuICBwcml2YXRlIG9uU3BsaXRNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5xdWV1ZVNwbGl0RnJhbWUoZSk7XHJcbiAgcHJpdmF0ZSBvblNwbGl0VXAgPSAoKTogdm9pZCA9PiB0aGlzLmVuZFNwbGl0RHJhZygpO1xyXG4gIHByaXZhdGUgc3BsaXRCb2R5OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgc3BsaXRDYWNoZTogeyBwYWRMOiBudW1iZXI7IHBhZFI6IG51bWJlcjsgY29udGVudDogbnVtYmVyOyBsZWZ0OiBudW1iZXI7IHJhZjogbnVtYmVyOyB4OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgb25SZXNpemUgPSAoKTogdm9pZCA9PiB0aGlzLnJlZnJlc2hTY3JvbGxIaW50cygpO1xyXG5cclxuICBjb25zdHJ1Y3RvcihhcGk6IFBhbmVsQXBpKSB7XHJcbiAgICB0aGlzLmFwaSA9IGFwaTtcclxuICAgIHRoaXMuY29weU5hbWUgPSBhcGkuY29weU5hbWUgfHwgJ+mdouadvyc7XHJcbiAgfVxyXG5cclxuICAvKiog5bu65qC577yI5bmC562J77yJ77yb6L+U5Zue5YaF5a655qC5ICovXHJcbiAgZW5zdXJlKCk6IEhUTUxFbGVtZW50IHtcclxuICAgIGlmICh0aGlzLnJvb3Q/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5yb290O1xyXG4gICAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcm9vdC5jbGFzc05hbWUgPSAnYnotaG9tZS1ob3N0JztcclxuICAgIHJvb3QuaW5uZXJIVE1MID0gdGhpcy5mcmFtZUh0bWwoKTtcclxuICAgIHRoaXMucm9vdCA9IHJvb3Q7XHJcbiAgICB0aGlzLmJpbmQocm9vdCk7XHJcbiAgICB0aGlzLnJlbmRlcigpO1xyXG4gICAgcmV0dXJuIHJvb3Q7XHJcbiAgfVxyXG5cclxuICAvKiog5bey5bu65aW955qE5qC577yI5Y+v6IO95LiN5ZyoIERPTSDph4zvvIkgKi9cclxuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcclxuICAgIHJldHVybiB0aGlzLnJvb3Q7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHBhbmVsRWwoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcclxuICAgIHJldHVybiB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpID8/IG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiog5LiN5Y+v6KeB5Ymv5pys5Y+q5qCH6ISP77yac2hvdyDmtYHnqIvph4zlrr/kuLvkvJrlho3osIPkuIDmrKEgcmVuZGVyKCkgKi9cclxuICBtYXJrRGlydHkoKTogdm9pZCB7XHJcbiAgICB0aGlzLmRpcnR5ID0gdHJ1ZTtcclxuICB9XHJcblxyXG4gIGRlc3Ryb3koKTogdm9pZCB7XHJcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgIHRoaXMuZW5kU3BsaXREcmFnKCk7XHJcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5vblJlc2l6ZSk7XHJcbiAgICB0aGlzLmFwaS5kZXN0cm95Py4oKTtcclxuICAgIHRoaXMucm9vdD8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLnJvb3QgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgc2V0SG9zdExhYmVsKGxhYmVsOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIHRoaXMuaG9zdExhYmVsID0gbGFiZWw7XHJcbiAgICB0aGlzLmhvc3RLaW5kID0gdGhpcy5ob3N0S2luZCB8fCAnZmxvYXQnO1xyXG4gICAgdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0tZm5hbWUnKS5mb3JFYWNoKChlbCkgPT4ge1xyXG4gICAgICBlbC50ZXh0Q29udGVudCA9IGxhYmVsO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiog5b2T5YmN5b2i5oCB77ya5ZCM5q2l5b2i5oCB6IO25ZuK44CB5LiL5ouJ5b2T5YmN6aG544CB5aS06YOo5b2i5oCB5Zu+5qCHICovXHJcbiAgc2V0SG9zdChraW5kOiBzdHJpbmcsIGxhYmVsOiBzdHJpbmcpOiB2b2lkIHtcclxuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgdGhpcy5ob3N0S2luZCA9IGtpbmQ7XHJcbiAgICB0aGlzLnNldEhvc3RMYWJlbChsYWJlbCk7XHJcbiAgICBjb25zdCBnbHlwaCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLWZvcm0tZ2x5cGhdJyk7XHJcbiAgICBpZiAoZ2x5cGgpIGdseXBoLmlubmVySFRNTCA9IGljb24oSUNPTlNba2luZF0gPyBraW5kIDogJ2xheW91dCcsIDE0KTtcclxuICAgIGlmICh0aGlzLmZvcm1NZW51KSB0aGlzLnN5bmNNZW51Q3VycmVudCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiuvue9rumHjOOAjOWkjeS9jSA0NiXjgI3nlKggKi9cclxuICByZXNldFNwbGl0KCk6IHZvaWQge1xyXG4gICAgdGhpcy5zcGxpdCA9IERFRkFVTFRfU1BMSVQ7XHJcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cclxuICAgIH1cclxuICB9XHJcblxyXG4gIHNldENvcHlOYW1lKG5hbWU6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgdGhpcy5jb3B5TmFtZSA9IG5hbWU7XHJcbiAgICBjb25zdCBjaGlwID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tY2hpcCcpO1xyXG4gICAgaWYgKGNoaXApIHtcclxuICAgICAgY2hpcC50aXRsZSA9IG5hbWU7XHJcbiAgICAgIGNoaXAucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWNoaXAtbicpPy5yZXBsYWNlQ2hpbGRyZW4obmFtZSk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBtZW51Q29weSA9IHRoaXMuZm9ybU1lbnU/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1mbWVudS1jb3B5Jyk7XHJcbiAgICBpZiAobWVudUNvcHkpIHtcclxuICAgICAgbWVudUNvcHkudGl0bGUgPSBuYW1lO1xyXG4gICAgICBtZW51Q29weS5yZXBsYWNlQ2hpbGRyZW4obmFtZSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWIhuWdl+mHjea4suafkyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIC8qKiDmlbTku73ph43nlLvvvJrlhaXlj6MgKyDml7bpl7Tnur8gKyBtZXRh44CC5a6/5Li7IHNob3cg5rWB56iL6LCD55SoICovXHJcbiAgcmVuZGVyKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgdGhpcy5kaXJ0eSA9IGZhbHNlO1xyXG4gICAgdGhpcy5yZW5kZXJFbnRyaWVzKCk7XHJcbiAgICB0aGlzLnJlbmRlclRpbWVsaW5lKCk7XHJcbiAgICB0aGlzLnJlbmRlck1ldGEoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlj6rph43nlLvlhaXlj6PliJfvvIjms6jlhozooaggLyDmmL7pmpAgLyDpobrluo8gLyDlvr3nq6DnirbmgIHlj5jljJbvvIkgKi9cclxuICByZW5kZXJFbnRyaWVzKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcclxuICAgIGNvbnN0IGxpc3QgPSByb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW50cmllcycpO1xyXG4gICAgaWYgKCFyb290IHx8ICFsaXN0KSByZXR1cm47XHJcbiAgICAvLyDku6XlvZPliY3lj6/op4bmu5rliqjkvY3nva7kuLrlh4bvvJrmu5rliqjkuovku7blj6/og73ov5jmsqHlm57lhpkgbGlzdFNjcm9sbO+8jOS4jeiDveaLvyAwIOWOu+mhtuaOieeUqOaIt+S9jee9rlxyXG4gICAgY29uc3QgcHJldlNjcm9sbCA9IGxpc3Quc2Nyb2xsVG9wO1xyXG4gICAgY29uc3QgYWxsID0gdGhpcy5hcGkuZW50cmllcygpO1xyXG4gICAgY29uc3QgcSA9IHRoaXMuZW50cnlRdWVyeS50cmltKCkudG9Mb3dlckNhc2UoKTtcclxuICAgIGNvbnN0IHZpc2libGUgPSBxID8gYWxsLmZpbHRlcigoZSkgPT4gZS5uYW1lLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkpIDogYWxsO1xyXG5cclxuICAgIGlmICghdmlzaWJsZS5sZW5ndGgpIHtcclxuICAgICAgbGlzdC5yZXBsYWNlQ2hpbGRyZW4oKTtcclxuICAgICAgbGlzdC5pbm5lckhUTUwgPSB0aGlzLmVtcHR5SHRtbCgpO1xyXG4gICAgICBsaXN0LnNjcm9sbFRvcCA9IDA7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICAvLyDmjIkgaWQga2V5ZWQgZGlmZu+8muW3suacieeahOihjOWOn+WcsOabtOaWsO+8jOe8uueahOihpe+8jOWkmuS9meeahOWIoO+8jOS4jeWGjeaVtOautSBpbm5lckhUTUxcclxuICAgICAgY29uc3QgZXhpc3RpbmcgPSBuZXcgTWFwPHN0cmluZywgSFRNTEVsZW1lbnQ+KCk7XHJcbiAgICAgIGZvciAoY29uc3Qgcm93IG9mIEFycmF5LmZyb20obGlzdC5jaGlsZHJlbikpIHtcclxuICAgICAgICBjb25zdCBpZCA9IChyb3cgYXMgSFRNTEVsZW1lbnQpLmRhdGFzZXQuZW50cnlJZCB8fCAnJztcclxuICAgICAgICBpZiAoaWQpIGV4aXN0aW5nLnNldChpZCwgcm93IGFzIEhUTUxFbGVtZW50KTtcclxuICAgICAgfVxyXG4gICAgICBjb25zdCB1c2VkID0gbmV3IFNldDxzdHJpbmc+KCk7XHJcbiAgICAgIGNvbnN0IGZyYWcgPSBkb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XHJcbiAgICAgIGZvciAoY29uc3QgZSBvZiB2aXNpYmxlKSB7XHJcbiAgICAgICAgbGV0IHJvdyA9IGV4aXN0aW5nLmdldChlLmlkKTtcclxuICAgICAgICBpZiAocm93KSB0aGlzLnVwZGF0ZVJvdyhyb3csIGUpO1xyXG4gICAgICAgIGVsc2Uge1xyXG4gICAgICAgICAgcm93ID0gdGhpcy5idWlsZFJvdyhlKTtcclxuICAgICAgICAgIHRoaXMudXBkYXRlUm93KHJvdywgZSk7XHJcbiAgICAgICAgfVxyXG4gICAgICAgIHVzZWQuYWRkKGUuaWQpO1xyXG4gICAgICAgIGZyYWcuYXBwZW5kQ2hpbGQocm93KTtcclxuICAgICAgfVxyXG4gICAgICBmb3IgKGNvbnN0IFtpZCwgcm93XSBvZiBleGlzdGluZykgaWYgKCF1c2VkLmhhcyhpZCkpIHJvdy5yZW1vdmUoKTtcclxuICAgICAgbGlzdC5yZXBsYWNlQ2hpbGRyZW4oZnJhZyk7XHJcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gcHJldlNjcm9sbDtcclxuICAgICAgZm9yIChjb25zdCByb3cgb2YgQXJyYXkuZnJvbShsaXN0LmNoaWxkcmVuKSkge1xyXG4gICAgICAgIGNvbnN0IHJvd0VsID0gcm93IGFzIEhUTUxFbGVtZW50O1xyXG4gICAgICAgIGNvbnN0IHNsb3QgPSByb3dFbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZWljIFtkYXRhLWx1Y2lkZV0nKTtcclxuICAgICAgICBjb25zdCBlbnRyeSA9IHZpc2libGUuZmluZCgoeCkgPT4geC5pZCA9PT0gcm93RWwuZGF0YXNldC5lbnRyeUlkKTtcclxuICAgICAgICBpZiAoZW50cnkgJiYgc2xvdCkgc2V0SWNvbihzbG90LCBzbG90LmRhdGFzZXQubHVjaWRlIHx8IGVudHJ5Lmljb24gfHwgJ2JveCcpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3QgY250ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtY291bnQ9XCJlbnRyaWVzXCJdJyk7XHJcbiAgICBpZiAoY250KSBjbnQudGV4dENvbnRlbnQgPSBwYWQyKHZpc2libGUubGVuZ3RoKTtcclxuICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQobGlzdCk7XHJcbiAgfVxyXG5cclxuICAvKiog5Y+q6YeN55S75pe26Ze057q/77yI6KGM5Li65rWBIC8g5omT5byA6K6w5b2VIC8g5ZGo5Y6G562b6YCJ5Y+Y5YyW77yJICovXHJcbiAgcmVuZGVyVGltZWxpbmUoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5yb290O1xyXG4gICAgY29uc3QgbGlzdCA9IHJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1saXN0Jyk7XHJcbiAgICBpZiAoIXJvb3QgfHwgIWxpc3QpIHJldHVybjtcclxuICAgIGNvbnN0IHJhdzogUGFuZWxUaW1lbGluZUl0ZW1bXSA9IHRoaXMuYXBpLnRpbWVsaW5lPy4oKSA/PyAodGhpcy5hcGkucmVjZW50Py4oKSA/PyBbXSkubWFwKChyKSA9PiAoe1xyXG4gICAgICB0aW1lOiByLnRpbWUsXHJcbiAgICAgIG5hbWU6IHIuZW50cnkubmFtZSxcclxuICAgICAgdGl0bGU6ICfmiZPlvIAnLFxyXG4gICAgICBzdWI6IHIuZW50cnkuZGVzYyB8fCAn5pyA6L+R5Yqo5L2cJyxcclxuICAgICAgY29sb3I6IHIuZW50cnkuY29sb3IsXHJcbiAgICB9KSk7XHJcbiAgICBjb25zdCBpdGVtcyA9IHRoaXMuc2VsZWN0ZWREYXlcclxuICAgICAgPyByYXcuZmlsdGVyKChpdCkgPT4gaXQuYXQgIT09IHVuZGVmaW5lZCAmJiBkYXlLZXlPZihpdC5hdCkgPT09IHRoaXMuc2VsZWN0ZWREYXkpXHJcbiAgICAgIDogcmF3O1xyXG5cclxuICAgIGNvbnN0IGNudCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWNudF0nKTtcclxuICAgIGlmIChjbnQpIHtcclxuICAgICAgaWYgKHRoaXMuc2VsZWN0ZWREYXkpIHtcclxuICAgICAgICBjb25zdCBkID0gbmV3IERhdGUoYCR7dGhpcy5zZWxlY3RlZERheX1UMDA6MDA6MDBgKTtcclxuICAgICAgICBjbnQudGV4dENvbnRlbnQgPSBgJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS4ke3BhZDIoZC5nZXREYXRlKCkpfSDCtyAke2l0ZW1zLmxlbmd0aH0g5Lu2YDtcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICBjb25zdCB0b2RheUNvdW50ID0gcmF3LmZpbHRlcigoeCkgPT4gIXguZGF5IHx8IHguZGF5ID09PSAn5LuK5aSpJykubGVuZ3RoO1xyXG4gICAgICAgIGNudC50ZXh0Q29udGVudCA9IGDku4rlpKkgJHt0b2RheUNvdW50fSDku7ZgO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgICBjb25zdCBsZXZlbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWxldmVsXScpO1xyXG4gICAgaWYgKGxldmVsKSBsZXZlbC50ZXh0Q29udGVudCA9IHRoaXMuYXBpLnRpbWVsaW5lTGV2ZWw/LigpIHx8ICdMMSDCtyDmiZPlvIDorrDlvZUnO1xyXG5cclxuICAgIGlmICghaXRlbXMubGVuZ3RoKSB7XHJcbiAgICAgIGxpc3QucmVwbGFjZUNoaWxkcmVuKCk7XHJcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gdGhpcy5zZWxlY3RlZERheVxyXG4gICAgICAgID8gJzxkaXYgY2xhc3M9XCJiemhtLXRsLWVtcHR5XCI+6L+Z5LiA5aSp5rKh5pyJ6K6w5b2VPGJyPjxzcGFuPuWIh+aNouWIsOS7iuWkqe+8jOeci+eci+acgOi/keeahOWKqOS9nDwvc3Bhbj48L2Rpdj4nXHJcbiAgICAgICAgOiAnPGRpdiBjbGFzcz1cImJ6aG0tdGwtZW1wdHlcIj7ov5jmsqHmnInliqjkvZw8YnI+PHNwYW4+5omT5byA5bem6L655Lu75oSP5YWl5Y+j77yM5Yqo5L2c5Lya5Ye6546w5Zyo6L+Z6YeMPC9zcGFuPjwvZGl2Pic7XHJcbiAgICAgIGxpc3Quc2Nyb2xsVG9wID0gMDtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIGNvbnN0IGh0bWw6IHN0cmluZ1tdID0gW107XHJcbiAgICAgIGxldCBsYXN0RGF5ID0gJyc7XHJcbiAgICAgIGZvciAoY29uc3QgaXQgb2YgaXRlbXMpIHtcclxuICAgICAgICBpZiAoaXQuZGF5ICYmIGl0LmRheSAhPT0gbGFzdERheSkge1xyXG4gICAgICAgICAgbGFzdERheSA9IGl0LmRheTtcclxuICAgICAgICAgIC8qIOmhtumDqOW3sue7j+WGmeS6huOAjOS7iuWkqSBOIOS7tuOAje+8jOS7iuWkqeS4jeWGjemHjeWkjeaXpeWktO+8m+WPquacieaYqOWkqeWPiuabtOaXqeaJjeaJk+WIhumalCAqL1xyXG4gICAgICAgICAgaWYgKGl0LmRheSAhPT0gJ+S7iuWkqScpIHtcclxuICAgICAgICAgICAgY29uc3QgbiA9IGl0ZW1zLmZpbHRlcigoeCkgPT4geC5kYXkgPT09IGl0LmRheSkubGVuZ3RoO1xyXG4gICAgICAgICAgICBodG1sLnB1c2goYDxkaXYgY2xhc3M9XCJiemhtLXRsLWRheVwiPjxzcGFuPiR7ZXNjYXBlSHRtbChpdC5kYXkpfTwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6aG0tbW9ub1wiPiR7bn0g5Lu2PC9zcGFuPjwvZGl2PmApO1xyXG4gICAgICAgICAgfVxyXG4gICAgICAgIH1cclxuICAgICAgICBodG1sLnB1c2godGhpcy50aW1lbGluZUl0ZW1IdG1sKGl0KSk7XHJcbiAgICAgIH1cclxuICAgICAgbGlzdC5yZXBsYWNlQ2hpbGRyZW4oKTtcclxuICAgICAgbGlzdC5pbm5lckhUTUwgPSBodG1sLmpvaW4oJycpO1xyXG4gICAgICBsaXN0LnNjcm9sbFRvcCA9IHRoaXMudGxTY3JvbGw7XHJcbiAgICB9XHJcbiAgICB0aGlzLnJlZnJlc2hTY3JvbGxIaW50KHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRsLXNjcm9sbCcpKTtcclxuICB9XHJcblxyXG4gIC8qKiDlj6rph43nlLsgbWV0YSDooYzkuI7kuKTlpIQgbGl2ZSBkb3TvvIjliqjpnZnorqHmlbAgLyDor7vlj5bnirbmgIHlj5jljJbvvIkgKi9cclxuICByZW5kZXJNZXRhKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaG90ID0gdGhpcy5hcGkudGltZWxpbmVIb3Q/LigpID8/IHRoaXMuYXBpLmVudHJpZXMoKS5maWx0ZXIoKGUpID0+IHRoaXMuYXBpLmhvdD8uKGUpID09PSB0cnVlKS5sZW5ndGg7XHJcbiAgICBjb25zdCBlcnIgPSB0aGlzLmFwaS50aW1lbGluZUVycm9yPy4oKSA9PT0gdHJ1ZTtcclxuICAgIGNvbnN0IHN0YXRlID0gZXJyID8gJ2VycicgOiBob3QgPiAwID8gJ29uJyA6ICdvZmYnO1xyXG5cclxuICAgIGNvbnN0IG1ldGFUZXh0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtbWV0YS10XScpO1xyXG4gICAgaWYgKG1ldGFUZXh0KSBtZXRhVGV4dC50ZXh0Q29udGVudCA9IGVyciA/ICfliqjkvZzorrDlvZXor7vlj5blpLHotKUnIDogaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+j5LuK5aSp5pyJ5Yqo6Z2ZYCA6ICfku4rlpKnov5jmsqHmnInliqjpnZknO1xyXG4gICAgdGhpcy5zZXRMaXZlRG90KHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLW1ldGEtZG90XScpLCBzdGF0ZSk7XHJcblxyXG4gICAgY29uc3QgbGl2ZVRleHQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS10bC1saXZlXScpO1xyXG4gICAgaWYgKGxpdmVUZXh0KSBsaXZlVGV4dC50ZXh0Q29udGVudCA9IGVyciA/ICfor7vlj5blpLHotKUnIDogaG90ID4gMCA/IGAke2hvdH0g5Liq5YWl5Y+jYCA6ICfmsqHmnInliqjpnZknO1xyXG4gICAgdGhpcy5zZXRMaXZlRG90KHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXRsLWRvdF0nKSwgc3RhdGUpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzZXRMaXZlRG90KGVsOiBIVE1MRWxlbWVudCB8IG51bGwsIHN0YXRlOiAnb24nIHwgJ29mZicgfCAnZXJyJyk6IHZvaWQge1xyXG4gICAgaWYgKCFlbCkgcmV0dXJuO1xyXG4gICAgZWwuY2xhc3NOYW1lID0gYGJ6aG0tbGl2ZSBiemhtLWxpdmUtLSR7c3RhdGV9YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgdGltZWxpbmVJdGVtSHRtbChpdDogUGFuZWxUaW1lbGluZUl0ZW0pOiBzdHJpbmcge1xyXG4gICAgY29uc3QgY29sb3IgPSBpdC5jb2xvciB8fCAndmFyKC0tYWNjZW50KSc7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLXRsLWl0ZW1cIiBzdHlsZT1cIi0tYzoke2VzY2FwZUF0dHIoY29sb3IpfVwiPmBcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLXRsLXRpbWVcIj4ke2VzY2FwZUh0bWwoaXQudGltZSl9PC9zcGFuPmBcclxuICAgICAgKyAnPHNwYW4gY2xhc3M9XCJiemhtLXRsLW5vZGVcIj48aT48L2k+PC9zcGFuPidcclxuICAgICAgKyAnPGRpdiBjbGFzcz1cImJ6aG0tdGwtbWFpblwiPidcclxuICAgICAgKyBgPGRpdiBjbGFzcz1cImJ6aG0tdGwtdGl0bGVcIj48c3BhbiBjbGFzcz1cImJ6aG0tdGwtZW5cIj4ke2VzY2FwZUh0bWwoaXQubmFtZSl9PC9zcGFuPiAke2VzY2FwZUh0bWwoaXQudGl0bGUpfTwvZGl2PmBcclxuICAgICAgKyAoaXQuc3ViID8gYDxkaXYgY2xhc3M9XCJiemhtLXRsLXN1YlwiPiR7ZXNjYXBlSHRtbChpdC5zdWIpfTwvZGl2PmAgOiAnJylcclxuICAgICAgKyAnPC9kaXY+PC9kaXY+JztcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j6KGMIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBidWlsZFJvdyhlOiBCekhvbWVFbnRyeSk6IEhUTUxFbGVtZW50IHtcclxuICAgIGNvbnN0IHJvdyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcm93LmNsYXNzTmFtZSA9ICdiemhtLWVyb3cnO1xyXG4gICAgcm93LnJvbGUgPSAnYnV0dG9uJztcclxuICAgIHJvdy50YWJJbmRleCA9IDA7XHJcbiAgICByb3cuZGF0YXNldC5lbnRyeUlkID0gZS5pZDtcclxuICAgIHJvdy5pbm5lckhUTUwgPVxyXG4gICAgICAnPHNwYW4gY2xhc3M9XCJiemhtLWRvdFwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj4nXHJcbiAgICAgICsgJzxzcGFuIGNsYXNzPVwiYnpobS1laWNcIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+J1xyXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6aG0tZW5tXCI+PC9zcGFuPidcclxuICAgICAgKyAnPHNwYW4gY2xhc3M9XCJiemhtLWVjdFwiPjwvc3Bhbj4nO1xyXG4gICAgcmV0dXJuIHJvdztcclxuICB9XHJcblxyXG4gIHByaXZhdGUgdXBkYXRlUm93KHJvdzogSFRNTEVsZW1lbnQsIGU6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XHJcbiAgICBjb25zdCBkaW0gPSB0aGlzLmFwaS5kaW0/LihlKSA9PT0gdHJ1ZTtcclxuICAgIGNvbnN0IGJhZGdlID0gdGhpcy5hcGkuYmFkZ2U/LihlKSB8fCAnJztcclxuICAgIGNvbnN0IGtpbmQgPSB0aGlzLmFwaS5iYWRnZUtpbmQ/LihlKTtcclxuICAgIGNvbnN0IGFjdGlvbiA9IHRoaXMuYXBpLmJhZGdlQWN0aW9uPy4oZSk7XHJcbiAgICBjb25zdCBob3QgPSB0aGlzLmFwaS5ob3Q/LihlKSA9PT0gdHJ1ZTtcclxuICAgIGNvbnN0IGNvbG9yID0gZS5jb2xvciB8fCAndmFyKC0tYWNjZW50KSc7XHJcblxyXG4gICAgcm93LmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0tZXJvdy0tZGltJywgZGltKTtcclxuICAgIHJvdy50aXRsZSA9IGUuZGVzYyB8fCBlLm5hbWU7XHJcblxyXG4gICAgY29uc3QgZG90ID0gcm93LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1kb3QnKTtcclxuICAgIGRvdD8uY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS1kb3QtLW9uJywgaG90KTtcclxuXHJcbiAgICBjb25zdCBlaWMgPSByb3cucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVpYycpO1xyXG4gICAgaWYgKGVpYykge1xyXG4gICAgICBlaWMuc3R5bGUuY29sb3IgPSBjb2xvcjtcclxuICAgICAgZWljLmlubmVySFRNTCA9IHRoaXMuZW50cnlJY29uKGUpO1xyXG4gICAgfVxyXG4gICAgcm93LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbm0nKT8ucmVwbGFjZUNoaWxkcmVuKGUubmFtZSk7XHJcblxyXG4gICAgY29uc3QgZWN0ID0gcm93LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lY3QnKTtcclxuICAgIGlmIChlY3QpIHtcclxuICAgICAgZWN0LmNsYXNzTmFtZSA9ICdiemhtLWVjdCdcclxuICAgICAgICArIChraW5kID09PSAnd2FybicgPyAnIGJ6aG0tZWN0LS13YXJuJyA6ICcnKVxyXG4gICAgICAgICsgKGtpbmQgPT09ICdvZmYnID8gJyBiemhtLWVjdC0tb2ZmJyA6ICcnKTtcclxuICAgICAgY29uc3QgYmFkZ2VIdG1sID0gYmFkZ2UgPyBgPHNwYW4gY2xhc3M9XCJiemhtLWVjdC1iYWRnZVwiPiR7ZXNjYXBlSHRtbChiYWRnZSl9PC9zcGFuPmAgOiAnJztcclxuICAgICAgY29uc3QgYWN0SHRtbCA9IGFjdGlvbiA/IGA8c3BhbiBjbGFzcz1cImJ6aG0tZWN0LWFjdFwiPiR7ZXNjYXBlSHRtbChhY3Rpb24pfTwvc3Bhbj5gIDogJyc7XHJcbiAgICAgIGVjdC5pbm5lckhUTUwgPSBiYWRnZUh0bWwgKyBhY3RIdG1sO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBlbnRyeUljb24oZTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgbmFtZSA9IEVOVFJZX0lDT05bZS5pZF0gfHwgKGUuaWNvbiAmJiBJQ09OU1tlLmljb25dID8gZS5pY29uIDogJycpO1xyXG4gICAgaWYgKG5hbWUpIHJldHVybiBpY29uKG5hbWUsIDE3KTtcclxuICAgIHJldHVybiBgPHNwYW4gZGF0YS1sdWNpZGU9XCIke2VzY2FwZUF0dHIoZS5pY29uIHx8ICdib3gnKX1cIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW1wdHlIdG1sKCk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWVtcHR5XCI+XHJcbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS1pY1wiPiR7YnJhbmQoMjApfTwvc3Bhbj5cclxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LXRcIj7ov5jmsqHmnInlhaXlj6M8L3NwYW4+XHJcbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS1kXCI+5Zyo6K6+572u6YeM5re75Yqg5YWl5Y+j77yM5oiW5a6J6KOFIGJ6IOWQjuiHquWKqOaOpeWFpeOAgjwvc3Bhbj5cclxuICAgIDwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOmqqOaetuS4juS6i+S7tue7keWumiAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgZnJhbWVIdG1sKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBwY3QgPSBNYXRoLnJvdW5kKHRoaXMuc3BsaXQgKiAxMDApO1xyXG4gICAgY29uc3QgYWNjZW50ID0gdGhpcy5hcGkuY29weUFjY2VudCB8fCAndmFyKC0tYWNjZW50KSc7XHJcbiAgICByZXR1cm4gYFxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wYW5lbFwiPlxyXG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWdyaXBcIiByb2xlPVwiYnV0dG9uXCIgYXJpYS1sYWJlbD1cIuaLluWKqOWIh+aNouWBnOmdoOW9ouaAgVwiIHRpdGxlPVwi5ouW5Yqo77ya5rWu56qXIC8g5bem5qCP6aG1IC8g5Y+z5qCP6aG1IC8g5qCH562+6aG1IC8g5bqV5qCPIC8g54G15Yqo5bKbXCI+XHJcbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZ3JpcC1iYXJcIj48L3NwYW4+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0taGVhZFwiPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0td2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLov5HkuIPlpKlcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cclxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1oZWFkLWRpdlwiPjwvc3Bhbj5cclxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1kYXRlXCI+JHt0aGlzLmRhdGVUZXh0KCl9PC9zcGFuPlxyXG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWNoaXBcIiB0aXRsZT1cIiR7ZXNjYXBlSHRtbCh0aGlzLmNvcHlOYW1lKX1cIj5cclxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiemhtLWNoaXAtZG90XCIgc3R5bGU9XCItLWM6JHtlc2NhcGVBdHRyKGFjY2VudCl9XCI+PC9pPlxyXG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tY2hpcC1uXCI+JHtlc2NhcGVIdG1sKHRoaXMuY29weU5hbWUpfTwvc3Bhbj5cclxuICAgICAgICAgIDwvc3Bhbj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWhlYWQtYWN0c1wiPlxyXG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLS1mb3JtXCIgZGF0YS1mb3JtLW1lbnUgYXJpYS1oYXNwb3B1cD1cImxpc3Rib3hcIiBhcmlhLWV4cGFuZGVkPVwiZmFsc2VcIiBhcmlhLWxhYmVsPVwi5YiH5o2i5b2i5oCBXCIgdGl0bGU9XCLliIfmjaLlvaLmgIFcIj48c3BhbiBkYXRhLWZvcm0tZ2x5cGg+JHtpY29uKElDT05TW3RoaXMuaG9zdEtpbmRdID8gdGhpcy5ob3N0S2luZCA6ICdsYXlvdXQnLCAxNCl9PC9zcGFuPjwvYnV0dG9uPlxyXG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLS1jb3B5XCIgZGF0YS1ob21lLWNvcHkgYXJpYS1sYWJlbD1cIuWkjeWItumdouadv1wiIHRpdGxlPVwi5aSN5Yi26Z2i5p2/XCI+JHtpY29uKCdjb3B5JywgMTQpfTwvYnV0dG9uPlxyXG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiXCIgZGF0YS1zZXR0aW5ncy1vcGVuIGFyaWEtaGFzcG9wdXA9XCJkaWFsb2dcIiBhcmlhLWxhYmVsPVwi6K6+572uXCIgdGl0bGU9XCLorr7nva5cIj4ke2ljb24oJ2dlYXInLCAxNCl9PC9idXR0b24+XHJcbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2JcIiBkYXRhLWhvbWUtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiIHRpdGxlPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTQpfTwvYnV0dG9uPlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcC1ib2R5XCIgc3R5bGU9XCItLWJ6aG0tcC1sZWZ0OiR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JVwiPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZW50cmllcy1jb2wgYnpobS1wLWVudHJpZXNcIj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tY29sLWhlYWRcIj5cclxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+5YWl5Y+jPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1jbnRcIiBkYXRhLWNvdW50PVwiZW50cmllc1wiPjAwPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1pY2IgYnpobS1pY2Itc21cIiBkYXRhLXNlYXJjaC10b2dnbGUgYXJpYS1sYWJlbD1cIui/h+a7pOWFpeWPo1wiIHRpdGxlPVwi6L+H5ruk5YWl5Y+jXCI+JHtpY29uKCdzZWFyY2gnLCAxMyl9PC9idXR0b24+XHJcbiAgICAgICAgICAgICAgPGlucHV0IHR5cGU9XCJ0ZXh0XCIgY2xhc3M9XCJiemhtLXNlYXJjaFwiIGRhdGEtc2VhcmNoLWlucHV0IHBsYWNlaG9sZGVyPVwi6L+H5ruk5YWl5Y+jXCIgYXJpYS1sYWJlbD1cIuaMieWQjeensOi/h+a7pOWFpeWPo1wiIGhpZGRlbj5cclxuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0taWNiIGJ6aG0taWNiLXNtXCIgZGF0YS1hZGQgYXJpYS1oYXNwb3B1cD1cImRpYWxvZ1wiIGFyaWEtbGFiZWw9XCLmt7vliqDlhaXlj6NcIiB0aXRsZT1cIua3u+WKoOWFpeWPo1wiPiR7aWNvbigncGx1cycsIDEzKX08L2J1dHRvbj5cclxuICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWVudHJpZXNcIiBhcmlhLWxhYmVsPVwi5YWl5Y+jXCI+PC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1ldGFcIj5cclxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tbGl2ZSBiemhtLWxpdmUtLW9mZlwiIGRhdGEtbWV0YS1kb3QgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1tZXRhLXRcIiBkYXRhLW1ldGEtdD7ku4rlpKnov5jmsqHmnInliqjpnZk8L3NwYW4+XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wLXNwbGl0XCIgcm9sZT1cInNlcGFyYXRvclwiIGFyaWEtb3JpZW50YXRpb249XCJ2ZXJ0aWNhbFwiIGFyaWEtbGFiZWw9XCLliIbphY3lhaXlj6PkuI7ml7bpl7Tnur/nmoTlrr3luqZcIiBhcmlhLXZhbHVlbWluPVwiMjBcIiBhcmlhLXZhbHVlbWF4PVwiODBcIiBhcmlhLXZhbHVlbm93PVwiJHtwY3R9XCIgYXJpYS12YWx1ZXRleHQ9XCLlhaXlj6MgJHtwY3R9JSDCtyDml7bpl7Tnur8gJHsxMDAgLSBwY3R9JVwiIHRhYmluZGV4PVwiMFwiIHRpdGxlPVwi5ouW5Yqo5YiG6YWN5Lik5qCP5a695bqmIMK3IOWPjOWHu+WkjeS9jVwiPjxpPjwvaT48L2Rpdj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXAtdGxcIj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtY2FyZFwiPlxyXG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRsLWhlYWRcIj5cclxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7ml7bpl7Tnur88L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tdGwtY250XCIgZGF0YS10bC1jbnQ+5LuK5aSpIDAg5Lu2PC9zcGFuPlxyXG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXRsLWxpdmVcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGl2ZSBiemhtLWxpdmUtLW9mZlwiIGRhdGEtdGwtZG90IGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj48c3BhbiBkYXRhLXRsLWxpdmU+5rKh5pyJ5Yqo6Z2ZPC9zcGFuPjwvc3Bhbj5cclxuICAgICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS10bC1zY3JvbGxcIj48ZGl2IGNsYXNzPVwiYnpobS10bC1saXN0XCI+PC9kaXY+PC9kaXY+XHJcbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGwtZm9vdFwiPjxzcGFuPuWPquiusOWKqOS9nO+8jOS4jeaQrOWGheWuuTwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6aG0tbW9ub1wiIGRhdGEtdGwtbGV2ZWw+TDEgwrcg5omT5byA6K6w5b2VPC9zcGFuPjwvZGl2PlxyXG4gICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW5hcnJvd1wiPlxyXG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW56LXNlbFwiIGRhdGEtZm9ybS1tZW51IGFyaWEtaGFzcG9wdXA9XCJsaXN0Ym94XCIgYXJpYS1leHBhbmRlZD1cImZhbHNlXCIgdGl0bGU9XCLliIfmjaLlvaLmgIFcIj5cclxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWxibFwiPuW9oiDmgIE8L3NwYW4+PGIgY2xhc3M9XCJiemhtLWZuYW1lXCI+JHtlc2NhcGVIdG1sKHRoaXMuaG9zdExhYmVsKX08L2I+JHtpY29uKCdjaGV2RG93bicsIDExKX1cclxuICAgICAgICAgIDwvYnV0dG9uPlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbnotaGludFwiPuaLluS9j+mhtumDqOaoquadoO+8jOWPr+WBnOmdoOWIsOS7u+aEj+iQveeCuTwvZGl2PlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgLyoqIOi/kSA3IOWkqeWAkuaOku+8muS7iuWkqeWcqOacgOW3pu+8jOW+gOWPs+i2iuaXqe+8iGJ6IOmmlumhteWQjOasvu+8m+S7iuWkqeeUqOWiqOWdl+agh+iusO+8iSAqL1xyXG4gIHByaXZhdGUgd2Vla0h0bWwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XHJcbiAgICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDc7IGkgKz0gMSkge1xyXG4gICAgICBjb25zdCBkID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gaSk7XHJcbiAgICAgIGNvbnN0IHdkID0gV0VFS0RBWVNbKGQuZ2V0RGF5KCkgKyA2KSAlIDddO1xyXG4gICAgICBjb25zdCBrZXkgPSBgJHtkLmdldEZ1bGxZZWFyKCl9LSR7cGFkMihkLmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKGQuZ2V0RGF0ZSgpKX1gO1xyXG4gICAgICBjb25zdCB0b2RheSA9IGkgPT09IDA7XHJcbiAgICAgIG91dC5wdXNoKFxyXG4gICAgICAgIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0td2ske3RvZGF5ID8gJyBiemhtLXdrLS1zZWwnIDogJyd9XCJgXHJcbiAgICAgICAgKyBgIGRhdGEtZGF5PVwiJHtrZXl9XCIgYXJpYS1wcmVzc2VkPVwiJHt0b2RheX1cIiBhcmlhLWxhYmVsPVwiJHt0b2RheSA/ICfku4rlpKknIDogYOWRqCR7d2R9YH1cIj5gXHJcbiAgICAgICAgKyBgPHNwYW4+JHt3ZH08L3NwYW4+PGI+JHtwYWQyKGQuZ2V0RGF0ZSgpKX08L2I+PC9idXR0b24+YCxcclxuICAgICAgKTtcclxuICAgIH1cclxuICAgIHJldHVybiBvdXQuam9pbignJyk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGRhdGVUZXh0KCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xyXG4gICAgY29uc3Qgd2QgPSBXRUVLREFZU1sobm93LmdldERheSgpICsgNikgJSA3XTtcclxuICAgIHJldHVybiBgJHtub3cuZ2V0RnVsbFllYXIoKX0uJHtwYWQyKG5vdy5nZXRNb250aCgpICsgMSl9LiR7cGFkMihub3cuZ2V0RGF0ZSgpKX0gYFxyXG4gICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZGltXCI+5ZGoJHt3ZH08L3NwYW4+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYmluZChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKTtcclxuICAgIGxpc3Q/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHtcclxuICAgICAgaWYgKGxpc3QuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy5saXN0U2Nyb2xsID0gbGlzdC5zY3JvbGxUb3A7XHJcbiAgICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQobGlzdCk7XHJcbiAgICB9KTtcclxuICAgIGNvbnN0IHRsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tdGwtbGlzdCcpO1xyXG4gICAgY29uc3QgdGxTY3JvbGwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10bC1zY3JvbGwnKTtcclxuICAgIHRsPy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7XHJcbiAgICAgIGlmICh0bC5jbGllbnRIZWlnaHQgPiAwKSB0aGlzLnRsU2Nyb2xsID0gdGwuc2Nyb2xsVG9wO1xyXG4gICAgfSk7XHJcbiAgICB0bFNjcm9sbD8uYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4gdGhpcy5yZWZyZXNoU2Nyb2xsSGludCh0bFNjcm9sbCkpO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMub25SZXNpemUpO1xyXG5cclxuICAgIGNvbnN0IHNwbGl0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xyXG4gICAgc3BsaXQ/LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuc3RhcnRTcGxpdChlKSk7XHJcbiAgICBzcGxpdD8uYWRkRXZlbnRMaXN0ZW5lcignZGJsY2xpY2snLCAoKSA9PiB0aGlzLnJlc2V0U3BsaXQoKSk7XHJcbiAgICBzcGxpdD8uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB0aGlzLm9uU3BsaXRLZXkoZSkpO1xyXG4gICAgdGhpcy5hcHBseVNwbGl0KCk7XHJcblxyXG4gICAgcm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0td2snKS5mb3JFYWNoKChlbCkgPT4ge1xyXG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2VsZWN0RGF5KGVsKSk7XHJcbiAgICB9KTtcclxuXHJcbiAgICB0aGlzLmJpbmRTZWFyY2gocm9vdCk7XHJcblxyXG4gICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcclxuICAgICAgY29uc3Qgcm93ID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0PEhUTUxFbGVtZW50PignLmJ6aG0tZXJvdycpO1xyXG4gICAgICBpZiAoIXJvdykgcmV0dXJuO1xyXG4gICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykge1xyXG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgICAgICByb3cuY2xpY2soKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcbiAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jb3B5XScpKSB7XHJcbiAgICAgICAgdGhpcy5hcGkuZHVwbGljYXRlPy4oKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1ob21lLWNsb3NlXScpKSB7XHJcbiAgICAgICAgdGhpcy5hcGkuY2xvc2U/LigpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLXNldHRpbmdzLW9wZW5dJykpIHtcclxuICAgICAgICBjb25zdCBwYW5lbCA9IHRoaXMucGFuZWxFbCgpO1xyXG4gICAgICAgIGlmIChwYW5lbCkgdGhpcy5hcGkuc2V0dGluZ3M/LihwYW5lbCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtYWRkXScpKSB7XHJcbiAgICAgICAgY29uc3QgcGFuZWwgPSB0aGlzLnBhbmVsRWwoKTtcclxuICAgICAgICBpZiAocGFuZWwpIHRoaXMuYXBpLmFkZD8uKHBhbmVsKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgY29uc3QgdHJpZ2dlciA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtZm9ybS1tZW51XScpO1xyXG4gICAgICBpZiAodHJpZ2dlcikge1xyXG4gICAgICAgIHRoaXMudG9nZ2xlRm9ybU1lbnUodHJpZ2dlcik7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcbiAgICAgIGNvbnN0IHJvdyA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtZW50cnktaWRdJyk7XHJcbiAgICAgIGlmICghcm93KSByZXR1cm47XHJcbiAgICAgIGNvbnN0IGlkID0gcm93LmRhdGFzZXQuZW50cnlJZCB8fCAnJztcclxuICAgICAgY29uc3QgZW50cnkgPSB0aGlzLmFwaS5lbnRyaWVzKCkuZmluZCgoeCkgPT4geC5pZCA9PT0gaWQpO1xyXG4gICAgICBpZiAoZW50cnkpIHRoaXMuYXBpLnJ1bihlbnRyeSk7XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5pys5Zyw6L+H5rukIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBiaW5kU2VhcmNoKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCB0b2dnbGUgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZWFyY2gtdG9nZ2xlXScpO1xyXG4gICAgY29uc3QgaW5wdXQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJ1tkYXRhLXNlYXJjaC1pbnB1dF0nKTtcclxuICAgIGlmICghdG9nZ2xlIHx8ICFpbnB1dCkgcmV0dXJuO1xyXG5cclxuICAgIGNvbnN0IHNob3dJbnB1dCA9IChzaG93OiBib29sZWFuKTogdm9pZCA9PiB7XHJcbiAgICAgIGlucHV0LmhpZGRlbiA9ICFzaG93O1xyXG4gICAgICB0b2dnbGUuY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS1pcy1vbicsIHNob3cpO1xyXG4gICAgICBpZiAoc2hvdykgaW5wdXQuZm9jdXMoKTtcclxuICAgIH07XHJcblxyXG4gICAgdG9nZ2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xyXG4gICAgICBpZiAoaW5wdXQuaGlkZGVuKSB7XHJcbiAgICAgICAgc2hvd0lucHV0KHRydWUpO1xyXG4gICAgICB9IGVsc2Uge1xyXG4gICAgICAgIHRoaXMuZW50cnlRdWVyeSA9ICcnO1xyXG4gICAgICAgIGlucHV0LnZhbHVlID0gJyc7XHJcbiAgICAgICAgc2hvd0lucHV0KGZhbHNlKTtcclxuICAgICAgICB0aGlzLnJlbmRlckVudHJpZXMoKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcblxyXG4gICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XHJcbiAgICAgIHRoaXMuZW50cnlRdWVyeSA9IGlucHV0LnZhbHVlO1xyXG4gICAgICB0aGlzLnJlbmRlckVudHJpZXMoKTtcclxuICAgIH0pO1xyXG4gICAgLy8g5Y+q5Zyo6L6T5YWl5qGG5YaF5aSE55CG5oyJ6ZSu77yM5LiN5oqiIE9ic2lkaWFuIOWFqOWxgOW/q+aNt+mUrlxyXG4gICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XHJcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcclxuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgICB0aGlzLmVudHJ5UXVlcnkgPSAnJztcclxuICAgICAgICBpbnB1dC52YWx1ZSA9ICcnO1xyXG4gICAgICAgIHRoaXMucmVuZGVyRW50cmllcygpO1xyXG4gICAgICAgIGlucHV0LmJsdXIoKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWRqOWOhuetm+mAiSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgc2VsZWN0RGF5KGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgY29uc3Qga2V5ID0gZWwuZGF0YXNldC5kYXkgfHwgJyc7XHJcbiAgICBjb25zdCB0b2RheUtleSA9IGRheUtleU9mKERhdGUubm93KCkpO1xyXG4gICAgLy8g54K55LuK5aSpID0g5aSN5L2N5Yiw5LiN6L+H5ruk77yb54K56Z2e5LuK5aSp5YaN5YiHL+WPlua2iOmAieS4rVxyXG4gICAgdGhpcy5zZWxlY3RlZERheSA9IGtleSA9PT0gdG9kYXlLZXkgPyBudWxsIDogdGhpcy5zZWxlY3RlZERheSA9PT0ga2V5ID8gbnVsbCA6IGtleTtcclxuICAgIHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXdrJykuZm9yRWFjaCgoeCkgPT4ge1xyXG4gICAgICBjb25zdCBvbiA9IHRoaXMuc2VsZWN0ZWREYXlcclxuICAgICAgICA/IHguZGF0YXNldC5kYXkgPT09IHRoaXMuc2VsZWN0ZWREYXlcclxuICAgICAgICA6IHguZGF0YXNldC5kYXkgPT09IHRvZGF5S2V5O1xyXG4gICAgICB4LmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0td2stLXNlbCcsIG9uKTtcclxuICAgICAgeC5zZXRBdHRyaWJ1dGUoJ2FyaWEtcHJlc3NlZCcsIFN0cmluZyhvbikpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLnJlbmRlclRpbWVsaW5lKCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWIhuWJsue6vyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgYXBwbHlTcGxpdCgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wLWJvZHknKTtcclxuICAgIGNvbnN0IHNwbGl0ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1zcGxpdCcpO1xyXG4gICAgaWYgKCFib2R5KSByZXR1cm47XHJcbiAgICBib2R5LnN0eWxlLnNldFByb3BlcnR5KCctLWJ6aG0tcC1sZWZ0JywgYCR7KHRoaXMuc3BsaXQgKiAxMDApLnRvRml4ZWQoMil9JWApO1xyXG4gICAgaWYgKHNwbGl0KSB7XHJcbiAgICAgIGNvbnN0IHBjdCA9IE1hdGgucm91bmQodGhpcy5zcGxpdCAqIDEwMCk7XHJcbiAgICAgIHNwbGl0LnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZW5vdycsIFN0cmluZyhwY3QpKTtcclxuICAgICAgc3BsaXQuc2V0QXR0cmlidXRlKCdhcmlhLXZhbHVldGV4dCcsIGDlhaXlj6MgJHtwY3R9JSDCtyDml7bpl7Tnur8gJHsxMDAgLSBwY3R9JWApO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzdGFydFNwbGl0KGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xyXG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICBjb25zdCBib2R5ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcC1ib2R5Jyk7XHJcbiAgICBjb25zdCBzcGxpdCA9IGUuY3VycmVudFRhcmdldCBhcyBIVE1MRWxlbWVudDtcclxuICAgIGlmICghYm9keSkgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgLy8g5ouW5Yqo5byA5aeL57yT5a2Y5biD5bGA5YC877yabW92ZSDluKfph4zlj6rnrpfmr5TkvovvvIzkuI3lho3or7sgY29tcHV0ZWQgc3R5bGUgLyBjbGllbnRXaWR0aFxyXG4gICAgY29uc3Qgc3R5bGVzID0gZ2V0Q29tcHV0ZWRTdHlsZShib2R5KTtcclxuICAgIGNvbnN0IHBhZEwgPSBwYXJzZUZsb2F0KHN0eWxlcy5wYWRkaW5nTGVmdCkgfHwgMDtcclxuICAgIGNvbnN0IHBhZFIgPSBwYXJzZUZsb2F0KHN0eWxlcy5wYWRkaW5nUmlnaHQpIHx8IDA7XHJcbiAgICBjb25zdCByZWN0ID0gYm9keS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGNvbnN0IGNvbnRlbnQgPSBib2R5LmNsaWVudFdpZHRoIC0gcGFkTCAtIHBhZFI7XHJcbiAgICB0aGlzLnNwbGl0Qm9keSA9IGJvZHk7XHJcbiAgICB0aGlzLnNwbGl0Q2FjaGUgPSB7IHBhZEwsIHBhZFIsIGNvbnRlbnQsIGxlZnQ6IHJlY3QubGVmdCwgcmFmOiAwLCB4OiBlLmNsaWVudFggfTtcclxuICAgIHNwbGl0LmNsYXNzTGlzdC5hZGQoJ2J6aG0tcC1zcGxpdC0tZHJhZycpO1xyXG4gICAgYm9keS5jbGFzc0xpc3QuYWRkKCdiemhtLXAtYm9keS0tc3BsaXR0aW5nJyk7XHJcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25TcGxpdE1vdmUpO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdGhpcy5vblNwbGl0VXApO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25TcGxpdFVwKTtcclxuICAgIHRoaXMucXVldWVTcGxpdEZyYW1lKGUpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBxdWV1ZVNwbGl0RnJhbWUoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuc3BsaXRDYWNoZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5zcGxpdENhY2hlLnggPSBlLmNsaWVudFg7XHJcbiAgICBpZiAodGhpcy5zcGxpdENhY2hlLnJhZikgcmV0dXJuO1xyXG4gICAgdGhpcy5zcGxpdENhY2hlLnJhZiA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB0aGlzLmFwcGx5U3BsaXREcmFnKCkpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhcHBseVNwbGl0RHJhZygpOiB2b2lkIHtcclxuICAgIGNvbnN0IGNhY2hlID0gdGhpcy5zcGxpdENhY2hlO1xyXG4gICAgaWYgKCFjYWNoZSkgcmV0dXJuO1xyXG4gICAgY2FjaGUucmFmID0gMDtcclxuICAgIGNvbnN0IGJvZHkgPSB0aGlzLnNwbGl0Qm9keTtcclxuICAgIGlmICghYm9keSB8fCBjYWNoZS5jb250ZW50IDw9IDApIHJldHVybjtcclxuICAgIGNvbnN0IHggPSBjYWNoZS54IC0gY2FjaGUubGVmdCAtIGNhY2hlLnBhZEw7XHJcbiAgICBjb25zdCBtaW4gPSAyMDAgLyBjYWNoZS5jb250ZW50O1xyXG4gICAgY29uc3QgbWF4ID0gKGNhY2hlLmNvbnRlbnQgLSAyNDAgLSAxNCkgLyBjYWNoZS5jb250ZW50O1xyXG4gICAgY29uc3QgbmV4dCA9IE1hdGgubWluKE1hdGgubWF4KHggLyBjYWNoZS5jb250ZW50LCBNYXRoLm1heChtaW4sIDAuMikpLCBNYXRoLm1pbihtYXgsIDAuOCkpO1xyXG4gICAgdGhpcy5zcGxpdCA9IG5leHQ7XHJcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5kU3BsaXREcmFnKCk6IHZvaWQge1xyXG4gICAgY29uc3QgYm9keSA9IHRoaXMuc3BsaXRCb2R5O1xyXG4gICAgY29uc3Qgc3BsaXQgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wLXNwbGl0Jyk7XHJcbiAgICBpZiAodGhpcy5zcGxpdENhY2hlPy5yYWYpIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMuc3BsaXRDYWNoZS5yYWYpO1xyXG4gICAgdGhpcy5zcGxpdENhY2hlID0gbnVsbDtcclxuICAgIGlmIChib2R5KSBib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcC1ib2R5LS1zcGxpdHRpbmcnKTtcclxuICAgIHNwbGl0Py5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXAtc3BsaXQtLWRyYWcnKTtcclxuICAgIHRoaXMuc3BsaXRCb2R5ID0gbnVsbDtcclxuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vblNwbGl0TW92ZSk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uU3BsaXRVcCk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vblNwbGl0VXApO1xyXG4gICAgdHJ5IHtcclxuICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oU1BMSVRfS0VZLCBTdHJpbmcodGhpcy5zcGxpdCkpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIC8qIOS4jeaMgeS5heS5n+S4jeW9seWTjeW9k+WJjeS8muivnSAqL1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBvblNwbGl0S2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmIChlLmtleSAhPT0gJ0Fycm93TGVmdCcgJiYgZS5rZXkgIT09ICdBcnJvd1JpZ2h0JykgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgIGNvbnN0IHN0ZXAgPSBlLmtleSA9PT0gJ0Fycm93TGVmdCcgPyAtMC4wMiA6IDAuMDI7XHJcbiAgICB0aGlzLnNwbGl0ID0gTWF0aC5taW4oMC44LCBNYXRoLm1heCgwLjIsIHRoaXMuc3BsaXQgKyBzdGVwKSk7XHJcbiAgICB0aGlzLmFwcGx5U3BsaXQoKTtcclxuICAgIHRyeSB7XHJcbiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKFNQTElUX0tFWSwgU3RyaW5nKHRoaXMuc3BsaXQpKTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICAvKiDkuI3mjIHkuYXkuZ/kuI3lvbHlk43lvZPliY3kvJror50gKi9cclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5rua5Yqo5pqX56S6IC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSByZWZyZXNoU2Nyb2xsSGludCh3cmFwOiBIVE1MRWxlbWVudCB8IG51bGwpOiB2b2lkIHtcclxuICAgIGlmICghd3JhcCkgcmV0dXJuO1xyXG4gICAgd3JhcC5jbGFzc0xpc3QudG9nZ2xlKCdiemhtLXNjcm9sbC1tb3JlJywgd3JhcC5zY3JvbGxIZWlnaHQgPiB3cmFwLmNsaWVudEhlaWdodCArIDIpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZWZyZXNoU2Nyb2xsSGludHMoKTogdm9pZCB7XHJcbiAgICB0aGlzLnJlZnJlc2hTY3JvbGxIaW50KHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKSA/PyBudWxsKTtcclxuICAgIHRoaXMucmVmcmVzaFNjcm9sbEhpbnQodGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tdGwtc2Nyb2xsJykgPz8gbnVsbCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOW9ouaAgeiPnOWNlSAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgdG9nZ2xlRm9ybU1lbnUodHJpZ2dlcjogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmZvcm1NZW51ICYmIHRoaXMuZm9ybU1lbnVUcmlnZ2VyID09PSB0cmlnZ2VyKSB7XHJcbiAgICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0aGlzLm9wZW5Gb3JtTWVudSh0cmlnZ2VyKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgb3BlbkZvcm1NZW51KHRyaWdnZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgIGNvbnN0IHNoYXBlcyA9IHNoYXBlc0ZvclVpKCk7XHJcbiAgICBjb25zdCBtZW51ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBtZW51LmNsYXNzTmFtZSA9ICdiemhtLWZtZW51JztcclxuICAgIG1lbnUuaWQgPSBgYnpobS1mbWVudS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDcpfWA7XHJcbiAgICBtZW51LnNldEF0dHJpYnV0ZSgncm9sZScsICdsaXN0Ym94Jyk7XHJcbiAgICBtZW51LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICfliIfmjaLlvaLmgIEnKTtcclxuICAgIG1lbnUuaW5uZXJIVE1MID1cclxuICAgICAgJzxkaXYgY2xhc3M9XCJiemhtLWZtZW51LWhcIj48c3BhbiBjbGFzcz1cImJ6aG0tbGJsXCI+5YiH5o2i5b2i5oCBPC9zcGFuPidcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWZtZW51LWNvcHlcIiB0aXRsZT1cIiR7ZXNjYXBlSHRtbCh0aGlzLmNvcHlOYW1lKX1cIj4ke2VzY2FwZUh0bWwodGhpcy5jb3B5TmFtZSl9PC9zcGFuPmBcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWNudFwiPiR7c2hhcGVzLmxlbmd0aH08L3NwYW4+YFxyXG4gICAgICArIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tZm1lbnUteFwiIGRhdGEtbWVudS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCI+JHtpY29uKCd4JywgMTIpfTwvYnV0dG9uPjwvZGl2PmBcclxuICAgICAgKyAnPGRpdiBjbGFzcz1cImJ6aG0tZm1lbnUtbGlzdFwiPidcclxuICAgICAgKyBzaGFwZXMubWFwKChba2luZCwgbGFiZWxdKSA9PiB7XHJcbiAgICAgICAgY29uc3Qgb24gPSBraW5kID09PSB0aGlzLmhvc3RLaW5kO1xyXG4gICAgICAgIHJldHVybiBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWZtaSR7b24gPyAnIG9uJyA6ICcnfVwiIHJvbGU9XCJvcHRpb25cImBcclxuICAgICAgICAgICsgYCBhcmlhLXNlbGVjdGVkPVwiJHtvbn1cIiBkYXRhLW1lbnUtZm9ybT1cIiR7a2luZH1cIj5gXHJcbiAgICAgICAgICArIGA8c3BhbiBjbGFzcz1cImJ6aG0tZm1pLWljXCI+JHtpY29uKGtpbmQsIDE0KX08L3NwYW4+YFxyXG4gICAgICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWZtaS1uXCI+JHtsYWJlbH08L3NwYW4+YFxyXG4gICAgICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiemhtLWZtaS1jXCI+JHtpY29uKCdjaGVjaycsIDEyKX08L3NwYW4+PC9idXR0b24+YDtcclxuICAgICAgfSkuam9pbignJylcclxuICAgICAgKyAnPC9kaXY+J1xyXG4gICAgICArIGA8ZGl2IGNsYXNzPVwiYnpobS1mbWVudS1mXCI+JHtpY29uKCdncmlwJywgMTApfTxzcGFuPuaLluS9j+mhtumDqOaoquadoO+8jOS5n+iDveebtOaOpeWBnOmdoDwvc3Bhbj48L2Rpdj5gO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChtZW51KTtcclxuICAgIHRoaXMuZm9ybU1lbnUgPSBtZW51O1xyXG4gICAgdGhpcy5mb3JtTWVudVRyaWdnZXIgPSB0cmlnZ2VyO1xyXG4gICAgdHJpZ2dlci5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xyXG5cclxuICAgIC8vIOiPnOWNleS4jeW8gOWwseS4jeaMgiBkb2N1bWVudCDnm5HlkKzvvJrpgb/lhY3lpJrlia/mnKzml7bkuIDku73ngrnlh7vot5EgTiDlpZfoj5zljZXliKTmlq1cclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcy5vbkRvY0NsaWNrKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uRG9jS2V5KTtcclxuXHJcbiAgICBjb25zdCByID0gdHJpZ2dlci5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGNvbnN0IHcgPSBtZW51Lm9mZnNldFdpZHRoO1xyXG4gICAgY29uc3QgaCA9IG1lbnUub2Zmc2V0SGVpZ2h0O1xyXG4gICAgY29uc3QgdncgPSBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xpZW50V2lkdGg7XHJcbiAgICBjb25zdCB2aCA9IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGllbnRIZWlnaHQ7XHJcbiAgICBjb25zdCBsZWZ0ID0gTWF0aC5taW4oTWF0aC5tYXgoMTAsIHIubGVmdCksIHZ3IC0gdyAtIDEwKTtcclxuICAgIGxldCB0b3AgPSByLnRvcCAtIGggLSA4O1xyXG4gICAgaWYgKHRvcCA8IDEwKSB0b3AgPSBNYXRoLm1pbihyLmJvdHRvbSArIDgsIHZoIC0gaCAtIDEwKTtcclxuICAgIG1lbnUuc3R5bGUubGVmdCA9IGAke2xlZnR9cHhgO1xyXG4gICAgbWVudS5zdHlsZS50b3AgPSBgJHtNYXRoLm1heCgxMCwgdG9wKX1weGA7XHJcblxyXG4gICAgY29uc3QgY3VyQnRuID0gbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pLm9uJykgfHwgbWVudS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJyk7XHJcbiAgICBjdXJCdG4/LmZvY3VzKCk7XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlciwgeyBwYXNzaXZlOiB0cnVlIH0pO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuY2xvc2VGb3JtTWVudUhhbmRsZXIsIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xvc2VGb3JtTWVudUhhbmRsZXIgPSAoKTogdm9pZCA9PiB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuXHJcbiAgcHJpdmF0ZSBjbG9zZUZvcm1NZW51KCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XHJcbiAgICB0aGlzLmZvcm1NZW51LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5mb3JtTWVudSA9IG51bGw7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMub25Eb2NDbGljayk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkRvY0tleSk7XHJcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlcik7XHJcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5jbG9zZUZvcm1NZW51SGFuZGxlcik7XHJcbiAgICBpZiAodGhpcy5mb3JtTWVudVRyaWdnZXIpIHtcclxuICAgICAgdHJ5IHtcclxuICAgICAgICB0aGlzLmZvcm1NZW51VHJpZ2dlci5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAnZmFsc2UnKTtcclxuICAgICAgfSBjYXRjaCB7XHJcbiAgICAgICAgLyog6Kem5Y+R5Zmo5bey6ZqP6Z2i5p2/6ZSA5q+BICovXHJcbiAgICAgIH1cclxuICAgICAgdGhpcy5mb3JtTWVudVRyaWdnZXIgPSBudWxsO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzeW5jTWVudUN1cnJlbnQoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZm9ybU1lbnUpIHJldHVybjtcclxuICAgIHRoaXMuZm9ybU1lbnUucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLW1lbnUtZm9ybV0nKS5mb3JFYWNoKChlbCkgPT4ge1xyXG4gICAgICBjb25zdCBvbiA9IGVsLmRhdGFzZXQubWVudUZvcm0gPT09IHRoaXMuaG9zdEtpbmQ7XHJcbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ29uJywgb24pO1xyXG4gICAgICBlbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtc2VsZWN0ZWQnLCBTdHJpbmcob24pKTtcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVEb2NDbGljayhlOiBNb3VzZUV2ZW50KTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZm9ybU1lbnUpIHJldHVybjtcclxuICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xyXG4gICAgY29uc3QgbWVudSA9IHRoaXMuZm9ybU1lbnU7XHJcbiAgICBjb25zdCBpdGVtID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1tZW51LWZvcm1dJyk7XHJcbiAgICBpZiAoaXRlbSkge1xyXG4gICAgICBjb25zdCBraW5kID0gaXRlbS5kYXRhc2V0Lm1lbnVGb3JtIHx8ICcnO1xyXG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgICAgaWYgKGtpbmQgJiYga2luZCAhPT0gdGhpcy5ob3N0S2luZCkgdGhpcy5hcGkucGxhY2U/LihraW5kKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1tZW51LWNsb3NlXScpKSB7XHJcbiAgICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAobWVudS5jb250YWlucyh0YXJnZXQpIHx8IHRhcmdldC5jbG9zZXN0KCdbZGF0YS1mb3JtLW1lbnVdJykpIHJldHVybjtcclxuICAgIHRoaXMuY2xvc2VGb3JtTWVudSgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoYW5kbGVEb2NLZXkoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQge1xyXG4gICAgaWYgKCF0aGlzLmZvcm1NZW51KSByZXR1cm47XHJcbiAgICBjb25zdCBpdGVtcyA9IEFycmF5LmZyb20odGhpcy5mb3JtTWVudS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0tZm1pJykpO1xyXG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHJldHVybjtcclxuICAgIGNvbnN0IGFjdGl2ZSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgY29uc3QgYXQgPSBhY3RpdmUgPyBpdGVtcy5pbmRleE9mKGFjdGl2ZSkgOiAtMTtcclxuICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcclxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gICAgICB0aGlzLmNsb3NlRm9ybU1lbnUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGUua2V5ID09PSAnQXJyb3dEb3duJyB8fCBlLmtleSA9PT0gJ0Fycm93VXAnKSB7XHJcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgY29uc3Qgc3RlcCA9IGUua2V5ID09PSAnQXJyb3dEb3duJyA/IDEgOiAtMTtcclxuICAgICAgY29uc3QgbmV4dCA9IGF0IDwgMCA/IChzdGVwID4gMCA/IDAgOiBpdGVtcy5sZW5ndGggLSAxKSA6IChhdCArIHN0ZXAgKyBpdGVtcy5sZW5ndGgpICUgaXRlbXMubGVuZ3RoO1xyXG4gICAgICBpdGVtc1tuZXh0XT8uZm9jdXMoKTtcclxuICAgIH1cclxuICB9XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGVzY2FwZUh0bWwoczogc3RyaW5nKTogc3RyaW5nIHtcclxuICByZXR1cm4gU3RyaW5nKHMpXHJcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxyXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxyXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxyXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxyXG4gICAgLnJlcGxhY2UoLycvZywgJyYjMzk7Jyk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGVzY2FwZUF0dHIoczogc3RyaW5nKTogc3RyaW5nIHtcclxuICByZXR1cm4gZXNjYXBlSHRtbChzKTtcclxufVxyXG4iLCAiLyoqXHJcbiAqIOWuv+S4u+euoeeQhuWZqO+8muaKiuWQjOS4gOS7veWFpeWPo+mdouadv++8iC5iei1ob21lLWhvc3TvvInlgZzpnaDliLAgT2JzaWRpYW4g5ZCE5aSE44CCXHJcbiAqXHJcbiAqIOW9ouaAge+8mlxyXG4gKiAgLSBmbG9hdCAgICAgIOiHqueUsea1rueql++8iOWPr+aLluWKqOOAgeWPr+e8qeaUvuOAgeS9jee9ruiusOW/hu+8iVxyXG4gKiAgLSBsZWZ0L3JpZ2h0IOWOn+eUn+S+p+i+ueagj+mhte+8iEl0ZW1WaWV3IGxlYWbvvIzlj6/ooqvljp/nlJ/mi5blh7rmnaXvvIlcclxuICogIC0gdGFiICAgICAgICDljp/nlJ/moIfnrb7pobXvvIhJdGVtVmlldyBsZWFm77yJXHJcbiAqICAtIGRvY2sgICAgICAg5bqV6YOo5bel5YW35p2h77yIbWFjT1MgRG9jayDlvI/vvIlcclxuICogIC0gaXNsYW5kICAgICDpobbpg6jngbXliqjlsptcclxuICogIC0gZWRnZS1sZWZ0IC8gZWRnZS1yaWdodCAg5L6n5qCP5YWz6Zet5pe255qE6LS06L656Ieq5Yqo5pi+6ZqQXHJcbiAqICAtIHJpYmJvbiAgICAg5bem5L6n5Zu+5qCH5Yy6XHJcbiAqICAtIHN0YXR1cyAgICAg54q25oCB5qCPXHJcbiAqICAtIGhlYWRlciAgICAg5qCH562+6aG15Y+z5LiK6KeS5pON5L2c5Zu+5qCH5Yy6XHJcbiAqXHJcbiAqIOaLluWKqOWFpeWPo+aYr+mdouadv+mhtumDqOaVtOadoSAxMnB477yILmJ6aG0tZ3JpcO+8ie+8muaLluWKqOaXtumAkOWMuumrmOS6ru+8jOadvuaJi+WwseaQrOWutu+8m1xyXG4gKiDmkKzlrrblj6rnp7vliqjlkIzkuIDkuKogRE9NIOiKgueCue+8jOS4jemHjeW7uuWGheWuueOAglxyXG4gKi9cclxuaW1wb3J0IHR5cGUgeyBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xyXG5pbXBvcnQgeyBOb3RpY2UsIFBsYXRmb3JtLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xyXG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi4vbWFpbic7XHJcbmltcG9ydCB0eXBlIHsgQ29weURhdGEgfSBmcm9tICcuLi9tYWluJztcclxuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4uL3JlZ2lzdHJ5JztcclxuaW1wb3J0IHR5cGUgeyBQYW5lbCB9IGZyb20gJy4uL3BhbmVsJztcclxuaW1wb3J0IHsgYnJhbmRIdG1sLCBlbnRyeUdseXBoSHRtbCwgZm9ybUljb25IdG1sIH0gZnJvbSAnLi4vcGFuZWwnO1xyXG5pbXBvcnQgeyBIb21lVmlldyB9IGZyb20gJy4vdmlldyc7XHJcblxyXG4vKipcclxuICog5qCH562+5aS05ouW5ou95a6I5Y2r77ya5qih5Z2X57qn5Y+q6KOF5LiA5qyhIHdpbmRvdyDmjZXojrfnm5HlkKzvvIzlpJrku73lia/mnKzlhbHnlKjkuIDlpZfvvJtcclxuICog6K6kIGhlYWRlciDnlKggV2Vha01hcO+8iOmUruaYr+agh+etvuWktOWFg+e0oO+8jOWxnuS4u+aYr+WvueW6lCBIb3N0TWFuYWdlcu+8ie+8jOWJr+acrOmUgOavgeWNs+aRmOW8leeUqOOAglxyXG4gKi9cclxuY29uc3QgdGFiR3VhcmRPd25lcnMgPSBuZXcgV2Vha01hcDxIVE1MRWxlbWVudCwgSG9zdE1hbmFnZXI+KCk7XHJcbmxldCB0YWJHdWFyZEluc3RhbGxlZCA9IGZhbHNlO1xyXG5cclxuZnVuY3Rpb24gaW5zdGFsbFRhYkd1YXJkKCk6IHZvaWQge1xyXG4gIGlmICh0YWJHdWFyZEluc3RhbGxlZCkgcmV0dXJuO1xyXG4gIHRhYkd1YXJkSW5zdGFsbGVkID0gdHJ1ZTtcclxuICBjb25zdCBoZWFkZXJPZiA9ICh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiB7XHJcbiAgICBjb25zdCBlbCA9IHRhcmdldCBhcyBFbGVtZW50IHwgbnVsbDtcclxuICAgIGlmICghZWwgfHwgdHlwZW9mIGVsLmNsb3Nlc3QgIT09ICdmdW5jdGlvbicpIHJldHVybiBudWxsO1xyXG4gICAgY29uc3QgaGVhZGVyID0gZWwuY2xvc2VzdCgnLndvcmtzcGFjZS10YWItaGVhZGVyW2RhdGEtYnotaG9tZS10YWI9XCIxXCJdJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgcmV0dXJuIGhlYWRlciAmJiB0YWJHdWFyZE93bmVycy5oYXMoaGVhZGVyKSA/IGhlYWRlciA6IG51bGw7XHJcbiAgfTtcclxuICBjb25zdCBvd25lck9mID0gKGVsOiBIVE1MRWxlbWVudCk6IEhvc3RNYW5hZ2VyIHwgdW5kZWZpbmVkID0+IHRhYkd1YXJkT3duZXJzLmdldChlbCk7XHJcbiAgY29uc3QgaXNDbG9zZUJ1dHRvbiA9ICh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IGJvb2xlYW4gPT4ge1xyXG4gICAgY29uc3QgZWwgPSB0YXJnZXQgYXMgRWxlbWVudCB8IG51bGw7XHJcbiAgICByZXR1cm4gISFlbCAmJiB0eXBlb2YgZWwuY2xvc2VzdCA9PT0gJ2Z1bmN0aW9uJ1xyXG4gICAgICAmJiAhIWVsLmNsb3Nlc3QoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1pbm5lci1jbG9zZS1idXR0b24nKTtcclxuICB9O1xyXG4gIGNvbnN0IHBvaW50ZXJkb3duID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xyXG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICBjb25zdCBoZWFkZXIgPSBoZWFkZXJPZihlLnRhcmdldCk7XHJcbiAgICBpZiAoIWhlYWRlciB8fCBpc0Nsb3NlQnV0dG9uKGUudGFyZ2V0KSkgcmV0dXJuO1xyXG4gICAgY29uc3Qgb3duZXIgPSBvd25lck9mKGhlYWRlcik7XHJcbiAgICBpZiAoIW93bmVyIHx8IG93bmVyLmRpc3Bvc2VkKSByZXR1cm47XHJcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xyXG4gICAgb3duZXIuYmVnaW5EcmFnKGUsIHRydWUpO1xyXG4gIH07XHJcbiAgY29uc3QgbW91c2Vkb3duID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaGVhZGVyID0gaGVhZGVyT2YoZS50YXJnZXQpO1xyXG4gICAgaWYgKCFoZWFkZXIgfHwgaXNDbG9zZUJ1dHRvbihlLnRhcmdldCkpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gb3duZXJPZihoZWFkZXIpO1xyXG4gICAgaWYgKCFvd25lciB8fCBvd25lci5kaXNwb3NlZCkgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcclxuICB9O1xyXG4gIGNvbnN0IGRyYWdzdGFydCA9IChlOiBEcmFnRXZlbnQpOiB2b2lkID0+IHtcclxuICAgIGNvbnN0IGhlYWRlciA9IGhlYWRlck9mKGUudGFyZ2V0KTtcclxuICAgIGlmICghaGVhZGVyKSByZXR1cm47XHJcbiAgICBjb25zdCBvd25lciA9IG93bmVyT2YoaGVhZGVyKTtcclxuICAgIGlmICghb3duZXIgfHwgb3duZXIuZGlzcG9zZWQpIHJldHVybjtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgfTtcclxuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBwb2ludGVyZG93biwgdHJ1ZSk7XHJcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIG1vdXNlZG93biwgdHJ1ZSk7XHJcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2RyYWdzdGFydCcsIGRyYWdzdGFydCwgdHJ1ZSk7XHJcbn1cclxuXHJcbmV4cG9ydCB0eXBlIEhvc3RLaW5kID1cclxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcclxuICB8ICdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZS1sZWZ0JyB8ICdlZGdlLXJpZ2h0J1xyXG4gIHwgJ3JpYmJvbicgfCAnc3RhdHVzYmFyJyB8ICdoZWFkZXInO1xyXG5cclxuZXhwb3J0IGNvbnN0IEtJTkRfTkFNRTogUmVjb3JkPEhvc3RLaW5kLCBzdHJpbmc+ID0ge1xyXG4gIGZsb2F0OiAn5rWu56qXJyxcclxuICBsZWZ0OiAn5bem5qCP6aG1JyxcclxuICByaWdodDogJ+WPs+agj+mhtScsXHJcbiAgdGFiOiAn5qCH562+6aG1JyxcclxuICBib3R0b206ICflupXmoI8nLFxyXG4gIGlzbGFuZDogJ+eBteWKqOWymycsXHJcbiAgJ2VkZ2UtbGVmdCc6ICflt6botLTovrknLFxyXG4gICdlZGdlLXJpZ2h0JzogJ+WPs+i0tOi+uScsXHJcbiAgcmliYm9uOiAn5Zu+5qCH5Yy6JyxcclxuICBzdGF0dXNiYXI6ICfnirbmgIHmoI8nLFxyXG4gIGhlYWRlcjogJ+mhteecieWbvuaghycsXHJcbn07XHJcblxyXG4vKiog5aSa5Lu95rWu56qX5Y+g5Zyo5LiA6LW35pe277yM5pyA6L+R56Kw6L+H55qE6YKj5Lu95Zyo5pyA5LiK6Z2i77yb5LiK6ZmQ5Y6L5Zyo5Y6f55Sf5by556qXIDUwIOS5i+S4iyAqL1xyXG5sZXQgZmxvYXRaID0gMjA7XHJcblxyXG4vKiog5pen54mIIGRhdGEuanNvbiDph4znmoTlvaLmgIEgaWTvvIhkb2NrIC8gc3RhdHVz77yJ4oaSIOeOsOihjCBpZO+8jOivu+WIsOaXtumdmem7mOi/geenuyAqL1xyXG5jb25zdCBMRUdBQ1lfS0lORDogUmVjb3JkPHN0cmluZywgSG9zdEtpbmQ+ID0ge1xyXG4gIGRvY2s6ICdib3R0b20nLFxyXG4gIHN0YXR1czogJ3N0YXR1c2JhcicsXHJcbn07XHJcblxyXG5pbnRlcmZhY2UgSG9zdERhdGEge1xyXG4gIGtpbmQ/OiBIb3N0S2luZDtcclxuICBmbG9hdD86IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGw7XHJcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcclxuICAvKiog5ouW5Yqo5byV5a+877ya5bey5oiQ5Yqf5ouW6L+H5LiA5qyh5ZCO5rC45LmF5pS26LW377yI5a2X5q615b6F5Li75Luj55CG6KGl6L+bIENvcHlEYXRh77yJICovXHJcbiAgZ3JpcEhpbnREb25lPzogYm9vbGVhbjtcclxuICAvKiog5byV5a+85pyf5YaF5bey5omT5byA5qyh5pWw77yI5YmNIDMg5qyh5bi45pi+IGdyaXDvvIkgKi9cclxuICBncmlwT3BlbnM/OiBudW1iZXI7XHJcbn1cclxuXHJcbmludGVyZmFjZSBEcm9wWm9uZSB7XHJcbiAga2luZDogSG9zdEtpbmQ7XHJcbiAgcmVjdD86IERPTVJlY3Q7XHJcbn1cclxuXHJcbmV4cG9ydCBjbGFzcyBIb3N0TWFuYWdlciB7XHJcbiAga2luZDogSG9zdEtpbmQgPSAnZmxvYXQnO1xyXG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XHJcbiAgcHJpdmF0ZSBwYW5lbDogUGFuZWw7XHJcbiAgcHJpdmF0ZSBjb3B5SWQ6IHN0cmluZztcclxuICBwcml2YXRlIGZsb2F0UG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGZsb2F0U2l6ZTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBmbG9hdFJlc2l6ZU9ic2VydmVyOiBSZXNpemVPYnNlcnZlciB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZmxvYXRMYXllcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHNoZWxmOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZ2hvc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBkcmFnOiB7XHJcbiAgICBwb2ludGVySWQ6IG51bWJlcjtcclxuICAgIHN0YXJ0WDogbnVtYmVyO1xyXG4gICAgc3RhcnRZOiBudW1iZXI7XHJcbiAgICBvcmlnaW46IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfTtcclxuICAgIHNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfTtcclxuICAgIG1vdmVkOiBib29sZWFuO1xyXG4gICAgZnJvbUZsb2F0OiBib29sZWFuO1xyXG4gICAgZnJvbUNvbXBhY3Q6IGJvb2xlYW47XHJcbiAgICBmcm9tVGFiSGVhZGVyOiBib29sZWFuO1xyXG4gICAgcm9vdDogSFRNTEVsZW1lbnQ7XHJcbiAgICAvKiog57yp55Wl5b2i5oCB6Kem5Y+R54mp55qE55+p5b2i77ya6L2s5rWu56qX5YmN5Yik5pat5piv5ZCm55yf55qE5ouW5Ye65LqG6Kem5Y+R54mpICovXHJcbiAgICBzb3VyY2VSZWN0OiBET01SZWN0IHwgbnVsbDtcclxuICB9IHwgbnVsbCA9IG51bGw7XHJcbiAgLyoqIOagh+etvuWktCDihpIg5a6D5omA5bGe55qEIGxlYWbvvIx3aW5kb3cg57qn5oum5oiq5pe255So5p2l6K6k44CM6L+Z5Z2X5qCH562+5piv5LiN5piv5oiR5Lus6Ieq5bex55qE44CNICovXHJcbiAgcHJpdmF0ZSB0YWJIZWFkZXJMZWF2ZXMgPSBuZXcgV2Vha01hcDxIVE1MRWxlbWVudCwgV29ya3NwYWNlTGVhZj4oKTtcclxuICBwcml2YXRlIHRhYkhlYWRlcnMgPSBuZXcgU2V0PEhUTUxFbGVtZW50PigpO1xyXG4gIC8qKiDmqKHlnZfnuqflrojljavlm57osIPopoHliKTmlq3lia/mnKzmmK/lkKblt7LplIDmr4HvvIzmlYXlr7nlpJblj6/op4EgKi9cclxuICBkaXNwb3NlZCA9IGZhbHNlO1xyXG4gIC8qKiDmi5bliqjnn6nlvaLnvJPlrZjvvJrotbfmiYvph4/kuIDmrKHvvIxyZXNpemUg5aSx5pWI77ybbW92ZSDkuI3lho3pgJDmrKEgZ2V0Qm91bmRpbmdDbGllbnRSZWN0ICovXHJcbiAgcHJpdmF0ZSBkcmFnUmVjdHM6IHtcclxuICAgIHZ3OiBudW1iZXI7XHJcbiAgICB2aDogbnVtYmVyO1xyXG4gICAgc3RhdHVzOiBET01SZWN0IHwgbnVsbDtcclxuICAgIGxlZnQ6IERPTVJlY3QgfCBudWxsO1xyXG4gICAgcmlnaHQ6IERPTVJlY3QgfCBudWxsO1xyXG4gICAgbGVmdFBhbmU6IERPTVJlY3QgfCBudWxsO1xyXG4gICAgcmlnaHRQYW5lOiBET01SZWN0IHwgbnVsbDtcclxuICAgIHJpYmJvbjogRE9NUmVjdCB8IG51bGw7XHJcbiAgICB0YWJiYXI6IERPTVJlY3QgfCBudWxsO1xyXG4gIH0gfCBudWxsID0gbnVsbDtcclxuICAvKiogcG9pbnRlcm1vdmUg55SoIHJBRiDlkIjlubbvvJrlj6rlpITnkIbmnIDlkI7kuIDluKflnZDmoIcgKi9cclxuICBwcml2YXRlIGRyYWdSYWYgPSAwO1xyXG4gIHByaXZhdGUgcGVuZGluZ01vdmU6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDnvKnnlaXlvaLmgIHmi5bliLDnqbrnmb3lpITnmoTjgIzmta7nqpcgwrcg5p2+5omL44CN5o+Q56S66IO25ZuKICovXHJcbiAgcHJpdmF0ZSBibGFua0hpbnRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBkcm9wRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBkcm9wV2FzaEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJvcEhpbnRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICAvKiog5rWu56qX5ouW5Yqo5pe26Lef552A5oyH6ZKI55qE57q454mH77yI5Y6f5Z6LIGRlbW8g6YeM6YKj5bygIDg0IOWxgueahOe6uO+8iSAqL1xyXG4gIHByaXZhdGUgZHJhZ1BhcGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJhZ1BhcGVyUmVjdDogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDnurjniYflvZPliY3lrr3pq5gv5ZyG6KeS77ya5a696auY5Y+q5Zyo6JC954K55YiH5o2i5pe25YaZ77yMbW92ZSDluKflj6rliqggdHJhbnNmb3JtICovXHJcbiAgcHJpdmF0ZSBwYXBlck1ldHJpY3M6IHsgdzogbnVtYmVyOyBoOiBudW1iZXI7IHJhZGl1czogc3RyaW5nIH0gfCBudWxsID0gbnVsbDtcclxuICAvKiog6aaW5qyh5ouW5Yqo5byV5a+877ya5o+Q56S65p2hIDIg56eS5ZCO5pS26LW355qE5a6a5pe25ZmoICovXHJcbiAgcHJpdmF0ZSBncmlwSGludFRpbWVyID0gMDtcclxuICAvKiog5by55bGC56a75Zy65Yqo55S75a6a5pe25Zmo77ya5YWI5YqgIC0tbGVhdmluZyDlho3mkZggRE9NICovXHJcbiAgcHJpdmF0ZSBwb3BMZWF2ZVRpbWVyID0gMDtcclxuICAvKiog57yp55Wl5b2i5oCB54K55Ye75YW85L2c5ouW5Yqo77ya5ouW5a6M55qEIGNsaWNrIOimgeWQnuaOie+8jOWIq+WPiOWxleW8gOa1rueqlyAqL1xyXG4gIHByaXZhdGUgc3VwcHJlc3NDbGlja1VudGlsID0gMDtcclxuICBwcml2YXRlIGJvdHRvbUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgYm90dG9tSXRlbXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGJvdHRvbUhvbWVFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGlzbGFuZEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgaXNsYW5kU3ViRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzdGF0dXNiYXJMYWJlbEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZWRnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZWRnZUNsb3NlVGltZXIgPSAwO1xyXG4gIHByaXZhdGUgcmliYm9uRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBzdGF0dXNiYXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGhlYWRlclZpZXdzID0gbmV3IFNldDx1bmtub3duPigpO1xyXG4gIHByaXZhdGUgaGVhZGVyQWN0aW9uczogSFRNTEVsZW1lbnRbXSA9IFtdO1xyXG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGVzY0hhbmRsZXI6ICgoZTogS2V5Ym9hcmRFdmVudCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHJlc2l6ZUhhbmRsZXI6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDnvKnnlaXlvaLmgIHvvIjlupXmoI8gLyDlspsgLyDlm77moIfljLogLyDnirbmgIHmoI8gLyDpobXnnInvvInngrnlvIDml7bmjILlnKjop6blj5Hnianml4HnmoTlrozmlbTpnaLmnb8gKi9cclxuICBwcml2YXRlIHBvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgcG9wS2luZDogSG9zdEtpbmQgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHBvcE91dHNpZGU6ICgoZTogUG9pbnRlckV2ZW50KSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDmjaLlvaLmgIHnurjniYfvvJrov57ngrnkuKTkuIvml7blkI7kuIDmrKHkvZzlup/liY3kuIDmrKEgKi9cclxuICBwcml2YXRlIG1vcnBoVG9rZW4gPSAwO1xyXG4gIHByaXZhdGUgbW9ycGhFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuXHJcbiAgY29uc3RydWN0b3IocGx1Z2luOiBCekhvbWVQbHVnaW4sIHBhbmVsOiBQYW5lbCwgY29weUlkOiBzdHJpbmcpIHtcclxuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xyXG4gICAgdGhpcy5wYW5lbCA9IHBhbmVsO1xyXG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XHJcbiAgICAvLyDmlrDlu7rlia/mnKzml7YgcmVzdG9yZSgpIOi/mOayoei3ke+8jOWFiOaKiuaMgeS5heWMlueahOS9jee9ri/lsLrlr7jmjqXkvY/vvJvlkKbliJkgc2hvd0Zsb2F0IOeahCBwZXJzaXN0IOS8muaKiuWug+WGmeWbniBudWxsXHJcbiAgICBjb25zdCBkYXRhID0gcGx1Z2luLmdldENvcHlEYXRhKGNvcHlJZCkgYXMgSG9zdERhdGE7XHJcbiAgICBpZiAocGx1Z2luLnJlc3RvcmVGbG9hdCkge1xyXG4gICAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcclxuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xyXG4gICAgICB9XHJcbiAgICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxyXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XHJcbiAgICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHc6IGRhdGEuZmxvYXRTaXplLncsIGg6IGRhdGEuZmxvYXRTaXplLmggfTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgY29uc3QgcmF3ID0gU3RyaW5nKGRhdGE/LmtpbmQgfHwgJycpO1xyXG4gICAgdGhpcy5raW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gKHJhdyB8fCAnZmxvYXQnKSkgYXMgSG9zdEtpbmQ7XHJcbiAgICAvLyDlupXmoI/mjInmlbDph4/pmY3moaPjgIE3MiUg5LiK6ZmQ6YO96Lef6KeG5Y+j5a695bqm5pyJ5YWz77yb56qX5Y+j5Y+Y5LqG6KaB6YeN5paw5o6S77yM5ouW5Yqo55+p5b2i57yT5a2Y5LiA5bm25aSx5pWIXHJcbiAgICB0aGlzLnJlc2l6ZUhhbmRsZXIgPSAoKSA9PiB7XHJcbiAgICAgIHRoaXMuZHJhZ1JlY3RzID0gbnVsbDtcclxuICAgICAgdGhpcy5yZWZyZXNoQ2hyb21lKCk7XHJcbiAgICAgIC8vIOinhuWPo+WPmOWwj++8iOe8qeaUviAvIOeql+WPo+aUtueqhO+8ieaXtu+8jOW8gOedgOeahOa1rueql+imgei3n+edgOWbnuWIsOinhuWPo+WGhe+8jOWktOWSjCByZXNpemUg5oqK5omL5LiN6IO96aOe5Ye65Y67XHJcbiAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdmbG9hdCcpIHtcclxuICAgICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgICAgICBpZiAocm9vdCAmJiB0aGlzLmlzVmlzaWJsZSgpKSB7XHJcbiAgICAgICAgICB0aGlzLmFwcGx5RmxvYXRTaXplKHJvb3QsIHRoaXMuZGlzcGxheUZsb2F0U2l6ZSgpKTtcclxuICAgICAgICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5jbGFtcEZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpKTtcclxuICAgICAgICB9XHJcbiAgICAgIH1cclxuICAgIH07XHJcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZ2V0IHZpZXdUeXBlKCk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4udmlld1R5cGVPZih0aGlzLmNvcHlJZCk7XHJcbiAgfVxyXG5cclxuICAvKiog5ZOq5Lu96Z2i5p2/6KKr56Kw6L+H77yM5ZG95Luk6Z2i5p2/55qEIHBsYWNlL29wZW4g5bCx5L2c55So5LqO5ZOq5Lu9ICovXHJcbiAgcHJpdmF0ZSBtYXJrQWN0aXZlKCk6IHZvaWQge1xyXG4gICAgdGhpcy5wbHVnaW4uc2V0QWN0aXZlQ29weSh0aGlzLmNvcHlJZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJhaXNlRmxvYXQoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybjtcclxuICAgIGlmIChmbG9hdFogPj0gNDQpIGZsb2F0WiA9IDIwO1xyXG4gICAgdGhpcy5mbG9hdExheWVyLnN0eWxlLnpJbmRleCA9IFN0cmluZygrK2Zsb2F0Wik7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGdldCBhcHAoKTogYW55IHtcclxuICAgIHJldHVybiB0aGlzLnBsdWdpbi5hcHA7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDnlJ/lkb3lkajmnJ8gPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgLyoqIOWQr+WKqOaBouWkje+8muWPquaMguW4uOmpu+W9ouaAge+8iOW6leagjyAvIOeBteWKqOWymyAvIOi0tOi+uSAvIOWbvuagh+WFpeWPo++8ie+8jOWGheWuueS4jeiHquWKqOaJk+W8gCAqL1xyXG4gIGFzeW5jIHJlc3RvcmUoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBjb25zdCBkYXRhID0gdGhpcy5wbHVnaW4uZ2V0Q29weURhdGEodGhpcy5jb3B5SWQpIGFzIEhvc3REYXRhO1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLnJlc3RvcmVGbG9hdCkge1xyXG4gICAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcclxuICAgICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xyXG4gICAgICB9XHJcbiAgICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxyXG4gICAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XHJcbiAgICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHc6IGRhdGEuZmxvYXRTaXplLncsIGg6IGRhdGEuZmxvYXRTaXplLmggfTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgY29uc3QgcmF3ID0gU3RyaW5nKGRhdGE/LmtpbmQgfHwgJycpO1xyXG4gICAgY29uc3Qga2luZCA9IChMRUdBQ1lfS0lORFtyYXddID8/IHJhdykgYXMgSG9zdEtpbmQgfCAnJztcclxuICAgIGlmICgha2luZCkgcmV0dXJuO1xyXG4gICAgLy8g5qGM6Z2i5a2Y55qEIHJpYmJvbiAvIOW6leagjyAvIOi0tOi+ue+8jOWcqOenu+WKqOerr+ayoeacieiQveiEmueCue+8m+S4i+asoeaJk+W8gOebtOaOpee7mea1rueql1xyXG4gICAgaWYgKFBsYXRmb3JtLmlzTW9iaWxlICYmICFbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10uaW5jbHVkZXMoa2luZCkpIHtcclxuICAgICAgdGhpcy5raW5kID0gJ2Zsb2F0JztcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5raW5kID0ga2luZCBhcyBIb3N0S2luZDtcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJykgdGhpcy5tb3VudEJvdHRvbSgpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIHRoaXMubW91bnRJc2xhbmQoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnKSB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UtcmlnaHQnKSB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInKSB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcclxuICAgIC8vIOmHjeWQr+WQjuW4uOmpu+inpuWPkeeJqeS5n+i9u+i9u+i1t+S4gOasoe+8iOWOn+Wei+mHjOeahCBkb2NrUmlzZSAvIGlzbGFuZERyb3AgLyByYWlsSW4gLyBzcG90UHVsc2XvvIlcclxuICAgIGlmICghWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSB0aGlzLmVudGVyKGtpbmQgYXMgSG9zdEtpbmQpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xyXG4gIG9wZW4oKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgc3dpdGNoICh0aGlzLmtpbmQpIHtcclxuICAgICAgY2FzZSAnbGVmdCc6XHJcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcclxuICAgICAgICB2b2lkIHRoaXMub3BlblNpZGUodGhpcy5raW5kKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIGNhc2UgJ3RhYic6XHJcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5UYWIoKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XHJcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxyXG4gICAgICAgIHRoaXMub3BlbkVkZ2UoKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIGNhc2UgJ2JvdHRvbSc6XHJcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XHJcbiAgICAgIGNhc2UgJ3JpYmJvbic6XHJcbiAgICAgIGNhc2UgJ3N0YXR1c2Jhcic6XHJcbiAgICAgIGNhc2UgJ2hlYWRlcic6XHJcbiAgICAgICAgdGhpcy5zaG93UG9wKHRoaXMua2luZCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICBjYXNlICdmbG9hdCc6XHJcbiAgICAgIGRlZmF1bHQ6XHJcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qKiDlhbPpl63lvZPliY3lrr/kuLvvvIjmta7nqpfpmpDol48gLyDlhbPpl63miJHku6zoh6rlt7HnmoQgbGVhZiAvIOaUtui1t+e8qeeVpeW9ouaAge+8iSAqL1xyXG4gIGNsb3NlKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xyXG4gICAgaWYgKG93bmVyID09PSAnZmxvYXQnKSB7XHJcbiAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChvd25lciA9PT0gJ2xlZnQnIHx8IG93bmVyID09PSAncmlnaHQnIHx8IG93bmVyID09PSAndGFiJykge1xyXG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcclxuICAgICAgaWYgKGxlYWYpIGxlYWYuZGV0YWNoKCk7XHJcbiAgICAgIGVsc2UgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKG93bmVyID09PSAnZWRnZS1sZWZ0JyB8fCBvd25lciA9PT0gJ2VkZ2UtcmlnaHQnKSB7XHJcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKG93bmVyICYmIChvd25lciA9PT0gJ2JvdHRvbScgfHwgb3duZXIgPT09ICdpc2xhbmQnIHx8IG93bmVyID09PSAncmliYm9uJyB8fCBvd25lciA9PT0gJ3N0YXR1c2JhcicgfHwgb3duZXIgPT09ICdoZWFkZXInKSkge1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICB9XHJcblxyXG4gIGlzVmlzaWJsZSgpOiBib29sZWFuIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xyXG4gICAgaWYgKHRoaXMuZmxvYXRMYXllciAmJiByb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHtcclxuICAgICAgcmV0dXJuIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ICE9PSAnbm9uZSc7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOa1rueqlyA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBzaG93RmxvYXQoKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xyXG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLmVuc3VyZUZsb2F0TGF5ZXIoKTtcclxuICAgIGxheWVyLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgaWYgKCFyb290LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLXJlc2l6ZScpKSB7XHJcbiAgICAgIGNvbnN0IGNvcm5lciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2knKTtcclxuICAgICAgY29ybmVyLmNsYXNzTmFtZSA9ICdiei1ob21lLXJlc2l6ZSc7XHJcbiAgICAgIHJvb3QuYXBwZW5kQ2hpbGQoY29ybmVyKTtcclxuICAgIH1cclxuICAgIGxheWVyLnN0eWxlLmRpc3BsYXkgPSAnJztcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1mbG9hdCcpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvcCcpO1xyXG4gICAgLy8g6aaW5byA5Lmf5oyJ6KeG5Y+j5pS25pWb77ya5bCP6KeG5Y+j5LiL5qCH6aKY44CB5YWz6ZetL+iuvue9rumSruS4juWPs+S4iyByZXNpemUg5oqK5omL6YO95b+F6aG755WZ5Zyo6KeG5Y+j5YaFXHJcbiAgICB0aGlzLmFwcGx5RmxvYXRTaXplKHJvb3QsIHRoaXMuZGlzcGxheUZsb2F0U2l6ZSgpKTtcclxuICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5jbGFtcEZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpKTtcclxuICAgIGVsc2Uge1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xyXG4gICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcclxuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcclxuICAgIH1cclxuICAgIHRoaXMucmFpc2VGbG9hdCgpO1xyXG4gICAgdGhpcy5vYnNlcnZlRmxvYXRSZXNpemUocm9vdCk7XHJcbiAgICB0aGlzLnBhbmVsLnNldEhvc3QoJ2Zsb2F0JywgS0lORF9OQU1FLmZsb2F0KTtcclxuICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XHJcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XHJcbiAgICB0aGlzLmFybUdyaXBIaW50KCk7XHJcbiAgICB0aGlzLmVudGVyKCdmbG9hdCcpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoaWRlRmxvYXQoKTogdm9pZCB7XHJcbiAgICBpZiAodGhpcy5mbG9hdExheWVyKSB0aGlzLmZsb2F0TGF5ZXIuc3R5bGUuZGlzcGxheSA9ICdub25lJztcclxuICAgIHRoaXMucmVtb3ZlRXNjKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGVuc3VyZUZsb2F0TGF5ZXIoKTogSFRNTEVsZW1lbnQge1xyXG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLmZsb2F0TGF5ZXI7XHJcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZmxvYXQtbGF5ZXInO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XHJcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBsYXllcjtcclxuICAgIHJldHVybiBsYXllcjtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXBwbHlGbG9hdFBvcyhyb290OiBIVE1MRWxlbWVudCwgcG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0pOiB2b2lkIHtcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XHJcbiAgICByb290LnN0eWxlLmxlZnQgPSBgJHtNYXRoLnJvdW5kKHBvcy54KX1weGA7XHJcbiAgICByb290LnN0eWxlLnRvcCA9IGAke01hdGgucm91bmQocG9zLnkpfXB4YDtcclxuICB9XHJcblxyXG4gIC8qKiDnprvlvIDmta7nqpfml7bmuIXmjonorrDlv4blsLrlr7jvvJrkvqfmoI8gLyDmoIfnrb7pobUgLyDotLTovrnpg73mnInlkIToh6rnmoQgMTAwJSDlrr3luqbvvIzkuI3og73luKbnnYAgODgwIOi/m+WOuyAqL1xyXG4gIHByaXZhdGUgY2xlYXJGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGlmICghcGFuZWwpIHJldHVybjtcclxuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gJyc7XHJcbiAgICBwYW5lbC5zdHlsZS5oZWlnaHQgPSAnJztcclxuICB9XHJcblxyXG4gIC8qKiDmta7nqpflsLrlr7jmjInop4blj6PmlLbkuIDkuIvvvJrmoYzpnaLlrZjnmoTmmK8gODQww5c2MDDvvIjkuI7ljp/lnovkuIDoh7TvvInvvIzmiYvmnLogMzkwIOWuveS4jeiDveeFp+aQrO+8m1xyXG4gICAgICDpppblvIDpooTorr7lj5bmj5Lku7Ygc2l6ZVByZXNldO+8iDg0MCAvIDcyMCAvIOi3n+maj+S4iuasoe+8ie+8jOWGjeeUqOinhuWPo+WkueS9j+OAgiAqL1xyXG4gIHByaXZhdGUgZGlzcGxheUZsb2F0U2l6ZSgpOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0ge1xyXG4gICAgY29uc3QgcHJlc2V0ID0gdGhpcy5wbHVnaW4uc2l6ZVByZXNldDtcclxuICAgIGNvbnN0IGJhc2UgPSBwcmVzZXQgPT09ICc3MjAnXHJcbiAgICAgID8gKHRoaXMuZmxvYXRTaXplID8/IHsgdzogNzIwLCBoOiA1MjAgfSlcclxuICAgICAgOiAodGhpcy5mbG9hdFNpemUgPz8geyB3OiA4NDAsIGg6IDYwMCB9KTtcclxuICAgIC8vIOeVmeWHuuWFs+mXrS/orr7nva7pkq7kuI7lj7PkuIsgcmVzaXplIOaKiuaJi+eahOS9memHj++8muW3puWPs+WQhCAyNO+8jOS4iuS4iyA3MlxyXG4gICAgY29uc3QgbWF4VyA9IE1hdGgubWF4KDMwMCwgd2luZG93LmlubmVyV2lkdGggLSA0OCk7XHJcbiAgICBjb25zdCBtYXhIID0gTWF0aC5tYXgoMjYwLCB3aW5kb3cuaW5uZXJIZWlnaHQgLSA3Mik7XHJcbiAgICByZXR1cm4geyB3OiBNYXRoLm1pbihiYXNlLncsIG1heFcpLCBoOiBNYXRoLm1pbihiYXNlLmgsIG1heEgpIH07XHJcbiAgfVxyXG5cclxuICAvKiog6K6w5rWu56qX5bC65a+477yacmVzaXplIOaJi+afhOS9nOeUqOWcqCAuYnpobS1wYW5lbCDkuIrvvIzlhoXogZTmoLflvI/kuZ/okL3lroMgKi9cclxuICBwcml2YXRlIGFwcGx5RmxvYXRTaXplKHJvb3Q6IEhUTUxFbGVtZW50LCBzaXplOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0pOiB2b2lkIHtcclxuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGlmICghcGFuZWwpIHJldHVybjtcclxuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZChzaXplLncpfXB4YDtcclxuICAgIHBhbmVsLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoc2l6ZS5oKX1weGA7XHJcbiAgfVxyXG5cclxuICAvKiog55So5oi35ouW5Y+z5LiL6KeS5pS55bC65a+45ZCO6K6w5LiL5p2l77yb5Y+q5Zyo5rWu56qX5oCB5LiU5qGM6Z2i56uv6K6w77yM5bWM6L+b5L6n5qCPL+enu+WKqOerr+WFqOWxj+eahOS4jeeulyAqL1xyXG4gIHByaXZhdGUgb2JzZXJ2ZUZsb2F0UmVzaXplKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XHJcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XHJcbiAgICBpZiAodHlwZW9mIFJlc2l6ZU9ic2VydmVyID09PSAndW5kZWZpbmVkJykgcmV0dXJuO1xyXG4gICAgY29uc3QgcGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xyXG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xyXG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyID0gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHtcclxuICAgICAgaWYgKHRoaXMua2luZCAhPT0gJ2Zsb2F0JyB8fCAhcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm47XHJcbiAgICAgIGlmICh3aW5kb3cuaW5uZXJXaWR0aCA8PSA3NjgpIHJldHVybjtcclxuICAgICAgLy8g55SoIG9mZnNldFdpZHRoIC8gb2Zmc2V0SGVpZ2h0IOW4g+WxgOWwuuWvuO+8muWFpeWcuuWKqOeUu+W4piBzY2FsZe+8jGdldEJvdW5kaW5nQ2xpZW50UmVjdCDkvJrmioogNzYwIOmHj+aIkCA3NDlcclxuICAgICAgY29uc3QgdyA9IE1hdGgucm91bmQocGFuZWwub2Zmc2V0V2lkdGgpO1xyXG4gICAgICBjb25zdCBoID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRIZWlnaHQpO1xyXG4gICAgICBpZiAodyA8IDMwMCB8fCBoIDwgMjYwKSByZXR1cm47XHJcbiAgICAgIGlmICh0aGlzLmZsb2F0U2l6ZSAmJiBNYXRoLmFicyh0aGlzLmZsb2F0U2l6ZS53IC0gdykgPCAxICYmIE1hdGguYWJzKHRoaXMuZmxvYXRTaXplLmggLSBoKSA8IDEpIHJldHVybjtcclxuICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHcsIGggfTtcclxuICAgICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgICB9KTtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlci5vYnNlcnZlKHBhbmVsKTtcclxuICB9XHJcblxyXG4gIC8qKiDmgaLlpI3orrDlv4bkvY3nva7ml7blpLnlm57op4blj6PvvJrmjaLov4fmmL7npLrlmaggLyDmlLnov4fnvKnmlL7lkI7vvIzml6flnZDmoIflj6/og73mlbTlnZfokL3lnKjlsY/luZXlpJYgKi9cclxuICBwcml2YXRlIGNsYW1wRmxvYXRQb3Mocm9vdDogSFRNTEVsZW1lbnQsIHBvczogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9KTogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHtcclxuICAgIGNvbnN0IHIgPSByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG4gICAgY29uc3QgdyA9IHIud2lkdGggfHwgODQwO1xyXG4gICAgY29uc3QgaCA9IHIuaGVpZ2h0IHx8IDYwMDtcclxuICAgIGNvbnN0IG1heFggPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJXaWR0aCAtIHcgLSA4KTtcclxuICAgIGNvbnN0IG1heFkgPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJIZWlnaHQgLSBoIC0gOCk7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICB4OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueCksIG1heFgpLFxyXG4gICAgICB5OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueSksIG1heFkpLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWOn+eUn+S+p+agjyAvIOagh+etvumhtSA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICBhc3luYyBvcGVuU2lkZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICBsZXQgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZih0aGlzLnZpZXdUeXBlLCBzaWRlLCB7XHJcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcclxuICAgICAgcmV2ZWFsOiB0cnVlLFxyXG4gICAgfSk7XHJcbiAgICBpZiAodGhpcy5pc1N0YWxlTGVhZihsZWFmKSkge1xyXG4gICAgICBsZWFmLmRldGFjaCgpO1xyXG4gICAgICBsZWFmID0gYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmVuc3VyZVNpZGVMZWFmKHRoaXMudmlld1R5cGUsIHNpZGUsIHtcclxuICAgICAgICBhY3RpdmU6IHRydWUsXHJcbiAgICAgICAgcmV2ZWFsOiB0cnVlLFxyXG4gICAgICB9KTtcclxuICAgIH1cclxuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcclxuICAgIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykgdGhpcy5hdHRhY2hUb1ZpZXcobGVhZi52aWV3KTtcclxuICAgIHRoaXMua2luZCA9IHNpZGU7XHJcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIGFzeW5jIG9wZW5UYWIoKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIC8vIOWPquWkjeeUqOS4u+WMuuWfn+eahOmmlumhteagh+etvu+8m+S+p+agj+mHjOmCo+S7veS4jeeul++8iOWQpuWImeOAjOaLluWIsOagh+etvuagj+OAjeS8muaKiumdouadv+eVmeWcqOS+p+agj++8iVxyXG4gICAgbGV0IGV4aXN0aW5nID0gKHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKVxyXG4gICAgICAuZmluZCgobCkgPT4gdGhpcy5zaWRlT2YobCkgPT09IG51bGwpO1xyXG4gICAgaWYgKGV4aXN0aW5nICYmIHRoaXMuaXNTdGFsZUxlYWYoZXhpc3RpbmcpKSB7XHJcbiAgICAgIGV4aXN0aW5nLmRldGFjaCgpO1xyXG4gICAgICBleGlzdGluZyA9IHVuZGVmaW5lZDtcclxuICAgIH1cclxuICAgIGNvbnN0IGxlYWY6IFdvcmtzcGFjZUxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XHJcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcclxuICAgIGVsc2UgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiB0aGlzLnZpZXdUeXBlLCBhY3RpdmU6IHRydWUgfSk7XHJcbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XHJcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcyhsZWFmKTtcclxuICAgIHRoaXMua2luZCA9ICd0YWInO1xyXG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCd0YWInLCBLSU5EX05BTUUudGFiKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOeDremHjei9veWQjuaXp+aPkuS7tueVmeS4i+eahOWQjOexu+Wei+inhuWbvu+8mmluc3RhbmNlb2Yg5LiN6K6k77yM5b6X5o2i5LiA5Liq55yf5q2j5bGe5LqO5pys6L2u5o+S5Lu255qE6KeG5Zu+ICovXHJcbiAgcHJpdmF0ZSBpc1N0YWxlTGVhZihsZWFmOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB8IHVuZGVmaW5lZCk6IGJvb2xlYW4ge1xyXG4gICAgaWYgKCFsZWFmKSByZXR1cm4gZmFsc2U7XHJcbiAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHsgZ2V0Vmlld1R5cGU/OiAoKSA9PiBzdHJpbmcgfSB8IG51bGw7XHJcbiAgICByZXR1cm4gdmlldz8uZ2V0Vmlld1R5cGU/LigpID09PSB0aGlzLnZpZXdUeXBlICYmICEodmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBpZiAoIShsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykpIHtcclxuICAgICAgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiB0aGlzLnZpZXdUeXBlLCBhY3RpdmU6IHRydWUgfSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog6KeG5Zu+5omT5byA77ya6Z2i5p2/5qC55pCs6L+b6KeG5Zu+5a655ZmoICovXHJcbiAgYXR0YWNoVG9WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSB2aWV3LmNvbnRlbnRFbCkgdmlldy5jb250ZW50RWwuYXBwZW5kQ2hpbGQocm9vdCk7XHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnKTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1lZGdlJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcclxuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XHJcbiAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XHJcbiAgICBjb25zdCBsZWFmID0gKHZpZXcgYXMgdW5rbm93biBhcyB7IGxlYWY/OiBXb3Jrc3BhY2VMZWFmIH0pLmxlYWY7XHJcbiAgICB0aGlzLmtpbmQgPSBsZWFmID8gKHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInKSA6ICd0YWInO1xyXG4gICAgY29uc3QgaXNUYWIgPSB0aGlzLmtpbmQgPT09ICd0YWInO1xyXG4gICAgLy8g5qCH562+6aG15LiO5L6n5qCP6aG155qE5a655Zmo55WZ55m95LiN5ZCM77ya5qCH562+6aG154Wn552A5Y6f5Z6LIC5wYW5lLS10YWIg55qEIDI0LzM2LzE4IOS4jiA5NjAg5bGF5LitXHJcbiAgICB2aWV3LmNvbnRlbnRFbC5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXZpZXctY29udGVudC0tdGFiJywgaXNUYWIpO1xyXG4gICAgdmlldy5jb250ZW50RWwuY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS12aWV3LWNvbnRlbnQtLXNpZGUnLCAhaXNUYWIpO1xyXG4gICAgaWYgKGxlYWYpIHRoaXMuYmluZFRhYkhlYWRlcihsZWFmKTtcclxuICAgIHRoaXMucGFuZWwuc2V0SG9zdCh0aGlzLmtpbmQsIEtJTkRfTkFNRVt0aGlzLmtpbmRdKTtcclxuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XHJcbiAgICB0aGlzLmFybUdyaXBIaW50KCk7XHJcbiAgICB0aGlzLmVudGVyKHRoaXMua2luZCk7XHJcbiAgICBpZiAobGVhZiAmJiBpc1RhYikgdGhpcy5nbG93VGFiSGVhZGVyKGxlYWYpO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICAvKiog6KeG5Zu+5YWz6Zet77yI55So5oi354K5IMOXIC8g5o+S5Lu25Y246L2977yJ77ya6Z2i5p2/5qC55YWI5a+E5a2Y77yM5LiN6ZSA5q+BICovXHJcbiAgZGV0YWNoRnJvbVZpZXcodmlldzogSG9tZVZpZXcpOiB2b2lkIHtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgaWYgKHJvb3QgJiYgdmlldy5jb250ZW50RWwuY29udGFpbnMocm9vdCkpIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNpZGVPZihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogJ2xlZnQnIHwgJ3JpZ2h0JyB8IG51bGwge1xyXG4gICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgY29udGFpbmVyRWw/OiBIVE1MRWxlbWVudCB9KS5jb250YWluZXJFbDtcclxuICAgIGlmIChlbD8uY2xvc2VzdCgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKSByZXR1cm4gJ2xlZnQnO1xyXG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSByZXR1cm4gJ3JpZ2h0JztcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5bqV6YOoIERvY2sgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgbW91bnRCb3R0b20oKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgaWYgKHRoaXMuYm90dG9tRWw/LmlzQ29ubmVjdGVkKSB7XHJcbiAgICAgIHRoaXMuc3luY0JvdHRvbUl0ZW1zKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGRvY2sgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcclxuICAgIGNvbnN0IGdyaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcclxuICAgIGdyaXAudHlwZSA9ICdidXR0b24nO1xyXG4gICAgZ3JpcC5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20tZ3JpcCc7XHJcbiAgICBncmlwLnRpdGxlID0gJ+aLluWKqOaNouW9ouaAgSc7XHJcbiAgICBncmlwLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICfmi5bliqjmjaLlvaLmgIEnKTtcclxuICAgIGdyaXAuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKCdncmlwJywgMTQpO1xyXG4gICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZ3JpcCk7XHJcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgaXRlbXMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW1zJztcclxuICAgIGNvbnN0IGRpdiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2knKTtcclxuICAgIGRpdi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20tZGl2JztcclxuICAgIGNvbnN0IGhvbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcclxuICAgIGhvbWUudHlwZSA9ICdidXR0b24nO1xyXG4gICAgaG9tZS5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taG9tZSBiei1ob21lLXBvcC10cmlnZ2VyJztcclxuICAgIGhvbWUudGl0bGUgPSAn5YWl5Y+jJztcclxuICAgIGhvbWUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xyXG4gICAgaG9tZS5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJiei1ob21lLWJvdHRvbS1icmFuZFwiPiR7YnJhbmRIdG1sKDE1KX08L3NwYW4+PHNwYW4gY2xhc3M9XCJiei1ob21lLWJvdHRvbS10eHRcIj7lhaXlj6M8L3NwYW4+YFxyXG4gICAgICArICc8c3BhbiBjbGFzcz1cImJ6LWhvbWUtdGRvdHNcIj48aT48L2k+PGk+PC9pPjxpPjwvaT48L3NwYW4+JztcclxuICAgIGhvbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcclxuICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLnRvZ2dsZVBvcCgnYm90dG9tJyk7XHJcbiAgICB9KTtcclxuICAgIGRvY2suYXBwZW5kKGdyaXAsIGl0ZW1zLCBkaXYsIGhvbWUpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChkb2NrKTtcclxuICAgIHRoaXMuYm90dG9tRWwgPSBkb2NrO1xyXG4gICAgdGhpcy5ib3R0b21JdGVtc0VsID0gaXRlbXM7XHJcbiAgICB0aGlzLmJvdHRvbUhvbWVFbCA9IGhvbWU7XHJcbiAgICB0aGlzLmtpbmQgPSAnYm90dG9tJztcclxuICAgIHRoaXMuc3luY0JvdHRvbUl0ZW1zKCk7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOW6leagj+WFpeWPo+Wwgemhtu+8muWPr+ingeWFpeWPo+acgOWkmiAxMiDkuKrvvJviiaQ3IOeUqCA0MHB444CBOOKAkzEyIOeUqCAzNHB477yMXHJcbiAgICog56m66Ze05LiN5aSf5YaNIDJweCDkuIDmoaPlvoDkuIvorqnvvIzkvYbkuI3kvY7kuo4gMjhweO+8m+esrCAxMyDkuKrotbflhajpg6jov5vmnKvlsL7jgIzii6/jgI3vvIzngrnlvIDlrozmlbTpnaLmnb/jgIJcclxuICAgKi9cclxuICBwcml2YXRlIHN5bmNCb3R0b21JdGVtcygpOiB2b2lkIHtcclxuICAgIGNvbnN0IGRvY2sgPSB0aGlzLmJvdHRvbUVsO1xyXG4gICAgY29uc3QgaXRlbXMgPSB0aGlzLmJvdHRvbUl0ZW1zRWw7XHJcbiAgICBpZiAoIWRvY2sgfHwgIWl0ZW1zIHx8ICFkb2NrLmlzQ29ubmVjdGVkKSByZXR1cm47XHJcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCk7XHJcbiAgICBjb25zdCBjb3VudCA9IGVudHJpZXMubGVuZ3RoO1xyXG4gICAgY29uc3QgbGltaXQgPSBNYXRoLm1pbihjb3VudCwgMTIpO1xyXG4gICAgY29uc3QgbWF4V2lkdGggPSBNYXRoLm1heCgyNDAsIE1hdGguZmxvb3Iod2luZG93LmlubmVyV2lkdGggKiAwLjcyKSk7XHJcbiAgICBkb2NrLnN0eWxlLm1heFdpZHRoID0gYCR7bWF4V2lkdGh9cHhgO1xyXG5cclxuICAgIGNvbnN0IGdyaXBXID0gMjA7XHJcbiAgICBjb25zdCBob21lVyA9IHRoaXMuYm90dG9tSG9tZUVsPy5vZmZzZXRXaWR0aCB8fCA4MjtcclxuICAgIGNvbnN0IGZpeGVkID0gMTggKyA1ICogMyArIDkgKyBncmlwVyArIGhvbWVXOyAvLyBwYWRkaW5nICsgZG9jayBnYXAgKyDliIbpmpTnur8gKyDmiormiYsgKyDlhaXlj6NcclxuICAgIGNvbnN0IGZpdEZvciA9IChzaXplOiBudW1iZXIpOiBudW1iZXIgPT4gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcigobWF4V2lkdGggLSBmaXhlZCArIDQpIC8gKHNpemUgKyA0KSkpO1xyXG4gICAgbGV0IHNpemUgPSBjb3VudCA8PSA3ID8gNDAgOiAzNDtcclxuICAgIGxldCBmaXQgPSBmaXRGb3Ioc2l6ZSk7XHJcbiAgICB3aGlsZSAoZml0IDwgbGltaXQgJiYgc2l6ZSA+IDI4KSB7XHJcbiAgICAgIHNpemUgLT0gMjtcclxuICAgICAgZml0ID0gZml0Rm9yKHNpemUpO1xyXG4gICAgfVxyXG4gICAgZG9jay5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1iei1kb2NrLWl0ZW0nLCBgJHtzaXplfXB4YCk7XHJcblxyXG4gICAgaXRlbXMuaW5uZXJIVE1MID0gJyc7XHJcbiAgICBmb3IgKGNvbnN0IGUgb2YgZW50cmllcy5zbGljZSgwLCBsaW1pdCkpIHtcclxuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XHJcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XHJcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSc7XHJcbiAgICAgIGJ0bi5kYXRhc2V0LnRpcCA9IGUubmFtZTtcclxuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGUubmFtZSk7XHJcbiAgICAgIGlmIChlLmNvbG9yKSBidG4uc3R5bGUuY29sb3IgPSBlLmNvbG9yO1xyXG4gICAgICBidG4uaW5uZXJIVE1MID0gZW50cnlHbHlwaEh0bWwoZSwgTWF0aC5tYXgoMTIsIE1hdGgucm91bmQoc2l6ZSAqIDAuNSkpKTtcclxuICAgICAgdGhpcy5tb3VudEx1Y2lkZShidG4pO1xyXG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcclxuICAgICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgICB0aGlzLnJ1bkVudHJ5KGUpO1xyXG4gICAgICB9KTtcclxuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQoYnRuKTtcclxuICAgIH1cclxuICAgIGlmIChsaW1pdCA8IGNvdW50KSB7XHJcbiAgICAgIGNvbnN0IG1vcmUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcclxuICAgICAgbW9yZS50eXBlID0gJ2J1dHRvbic7XHJcbiAgICAgIG1vcmUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0gYnotaG9tZS1ib3R0b20tbW9yZSc7XHJcbiAgICAgIG1vcmUuZGF0YXNldC50aXAgPSBg6L+Y5pyJICR7Y291bnQgLSBsaW1pdH0g5Liq5YWl5Y+jIMK3IOeCueW8gOWujOaVtOmdouadv2A7XHJcbiAgICAgIG1vcmUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYOi/mOaciSAke2NvdW50IC0gbGltaXR9IOS4quWFpeWPo2ApO1xyXG4gICAgICBtb3JlLnRleHRDb250ZW50ID0gJ+KLryc7XHJcbiAgICAgIG1vcmUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcclxuICAgICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcclxuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgICB0aGlzLnNob3dQb3AoJ2JvdHRvbScpO1xyXG4gICAgICB9KTtcclxuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQobW9yZSk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5YWl5Y+j5aKe5YigIC8g5pe26Ze057q/5Y+Y5Yqo5ZCO77yM57yp55Wl5b2i5oCB5LiK55qE6K6h5pWw5LiO5bqV5qCP5o6S5biD6Lef552A5Yi35pawICovXHJcbiAgcmVmcmVzaENocm9tZSgpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmtpbmQgPT09ICdib3R0b20nKSB0aGlzLnN5bmNCb3R0b21JdGVtcygpO1xyXG4gICAgaWYgKHRoaXMua2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRTdWJFbCkge1xyXG4gICAgICBjb25zdCBob3QgPSB0aGlzLnBsdWdpbi5ob3RDb3VudCh0aGlzLmNvcHlJZCk7XHJcbiAgICAgIHRoaXMuaXNsYW5kU3ViRWwudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6PmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XHJcbiAgICB9XHJcbiAgICBpZiAodGhpcy5raW5kID09PSAnc3RhdHVzYmFyJyAmJiB0aGlzLnN0YXR1c2JhckxhYmVsRWwpIHtcclxuICAgICAgdGhpcy5zdGF0dXNiYXJMYWJlbEVsLnRleHRDb250ZW50ID0gYOWFpeWPoyAke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH1gO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6aG26YOo54G15Yqo5bKbID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIGlmICh0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xyXG4gICAgY29uc3QgaXNsYW5kID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBpc2xhbmQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kIGJ6LWhvbWUtcG9wLXRyaWdnZXInO1xyXG4gICAgaXNsYW5kLnRpdGxlID0gJ+WFpeWPoyc7XHJcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2J1dHRvbicpO1xyXG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcclxuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBkb3RzLmNsYXNzTmFtZSA9ICdiei1ob21lLXRkb3RzIGJ6LWhvbWUtaXNsYW5kLWRvdHMnO1xyXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpICs9IDEpIGRvdHMuYXBwZW5kQ2hpbGQoZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaScpKTtcclxuICAgIGNvbnN0IHRpbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICB0aW1lLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC10aW1lJztcclxuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XHJcbiAgICB0aW1lLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG5vdy5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhub3cuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XHJcbiAgICBjb25zdCBzdWIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLXN1Yic7XHJcbiAgICBjb25zdCBob3QgPSB0aGlzLnBsdWdpbi5ob3RDb3VudCh0aGlzLmNvcHlJZCk7XHJcbiAgICBzdWIudGV4dENvbnRlbnQgPSBob3QgPiAwID8gYCR7aG90fSDkuKrlhaXlj6PmnInliqjpnZlgIDogJ+S7iuWkqei/mOayoeacieWKqOmdmSc7XHJcbiAgICBpc2xhbmQuYXBwZW5kKGRvdHMsIHRpbWUsIHN1Yik7XHJcbiAgICB0aGlzLmlzbGFuZFN1YkVsID0gc3ViO1xyXG4gICAgaXNsYW5kLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xyXG4gICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgdGhpcy50b2dnbGVQb3AoJ2lzbGFuZCcpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhpc2xhbmQpO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChpc2xhbmQpO1xyXG4gICAgdGhpcy5pc2xhbmRFbCA9IGlzbGFuZDtcclxuICAgIHRoaXMua2luZCA9ICdpc2xhbmQnO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDotLTovrnoh6rliqjmmL7pmpAgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgbW91bnRFZGdlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgaWYgKHRoaXMuZWRnZUVsPy5pc0Nvbm5lY3RlZCkge1xyXG4gICAgICBpZiAodGhpcy5raW5kID09PSBgZWRnZS0ke3NpZGV9YCkgcmV0dXJuO1xyXG4gICAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZWRnZScpO1xyXG4gICAgfVxyXG4gICAgY29uc3QgZWRnZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgZWRnZS5jbGFzc05hbWUgPSBgYnotaG9tZS1lZGdlIGJ6LWhvbWUtZWRnZS0tJHtzaWRlfWA7XHJcbiAgICBjb25zdCByYWlsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICByYWlsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcmFpbCc7XHJcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcclxuICAgIHJhaWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPo++8iOaLluWKqOaNouW9ouaAge+8iScpO1xyXG4gICAgcmFpbC50aXRsZSA9ICflhaXlj6Mgwrcg5ouW5Yqo5o2i5b2i5oCBJztcclxuICAgIGNvbnN0IGRvdHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XHJcbiAgICBkb3RzLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtZG90cyc7XHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkgKz0gMSkge1xyXG4gICAgICBjb25zdCBkb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdpJyk7XHJcbiAgICAgIGRvdHMuYXBwZW5kQ2hpbGQoZG90KTtcclxuICAgIH1cclxuICAgIGNvbnN0IGNhcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgIGNhcC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLWNhcCc7XHJcbiAgICBjYXAuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKHNpZGUgPT09ICdsZWZ0JyA/ICdjaGV2UmlnaHQnIDogJ2NoZXZMZWZ0JywgMTApO1xyXG4gICAgcmFpbC5hcHBlbmQoZG90cywgY2FwKTtcclxuICAgIGNvbnN0IHBhbmVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBwYW5lbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXBhbmVsJztcclxuICAgIGVkZ2UuYXBwZW5kKHJhaWwsIHBhbmVsKTtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZWRnZSk7XHJcbiAgICB0aGlzLmVkZ2VFbCA9IGVkZ2U7XHJcblxyXG4gICAgY29uc3Qgb3BlbiA9ICgpOiB2b2lkID0+IHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcclxuICAgICAgaWYgKGVkZ2UuY2xhc3NMaXN0LmNvbnRhaW5zKCdiei1ob21lLWVkZ2UtLW9wZW4nKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgICAgZWRnZS5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHBhbmVsKSB7XHJcbiAgICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcclxuICAgICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XHJcbiAgICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcclxuICAgICAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xyXG4gICAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcclxuICAgICAgICB0aGlzLmluc3RhbGxFc2MoKTtcclxuICAgICAgICB0aGlzLnBhbmVsLnNldEhvc3Qoc2lkZSA9PT0gJ2xlZnQnID8gJ2VkZ2UtbGVmdCcgOiAnZWRnZS1yaWdodCcsIEtJTkRfTkFNRVtzaWRlID09PSAnbGVmdCcgPyAnZWRnZS1sZWZ0JyA6ICdlZGdlLXJpZ2h0J10pO1xyXG4gICAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xyXG4gICAgICB9XHJcbiAgICB9O1xyXG4gICAgY29uc3Qgc2NoZWR1bGVDbG9zZSA9ICgpOiB2b2lkID0+IHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcclxuICAgICAgdGhpcy5lZGdlQ2xvc2VUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IGVkZ2UuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyksIDYyMCk7XHJcbiAgICB9O1xyXG4gICAgaWYgKHRoaXMucGx1Z2luLmhvdmVyRXhwYW5kKSByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBvcGVuKTtcclxuICAgIHJhaWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XHJcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICAvLyDmgqzlgZzlt7Lnu4/lsZXlvIDml7bvvIzov5nkuIDkuIvngrnlh7vkuI3or6Xlj43miYvmlLbotbfvvIjpvKDmoIfnp7vlvIDmiY3mlLbvvIlcclxuICAgICAgb3BlbigpO1xyXG4gICAgfSk7XHJcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhyYWlsKTtcclxuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpKTtcclxuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcclxuICAgIGVkZ2UuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VsZWF2ZScsIHNjaGVkdWxlQ2xvc2UpO1xyXG4gICAgdGhpcy5raW5kID0gYGVkZ2UtJHtzaWRlfWA7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgb3BlbkVkZ2UoKTogdm9pZCB7XHJcbiAgICBjb25zdCBlZGdlID0gdGhpcy5lZGdlRWw7XHJcbiAgICBpZiAoIWVkZ2UpIHJldHVybjtcclxuICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgZWRnZS5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgIGNvbnN0IHBhbmVsID0gZWRnZS5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lZGdlLXBhbmVsJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XHJcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xyXG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tcG9wJyk7XHJcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xyXG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xyXG4gICAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xyXG4gICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcclxuICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcclxuICAgICAgdGhpcy5wYW5lbC5zZXRIb3N0KHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcsIEtJTkRfTkFNRVt0aGlzLmtpbmQgPT09ICdlZGdlLXJpZ2h0JyA/ICdlZGdlLXJpZ2h0JyA6ICdlZGdlLWxlZnQnXSk7XHJcbiAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcclxuICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcclxuICAgIH1cclxuICAgIHRoaXMuaW5zdGFsbEVzYygpO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5Zu+5qCH5YWl5Y+j77yIcmliYm9uIC8g54q25oCB5qCPIC8g5Y+z5LiK6KeS77yJID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIG1vdW50UmliYm9uRW50cnkoKTogdm9pZCB7XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XHJcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuaGlkZUZsb2F0KCk7XHJcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xyXG4gICAgaWYgKCF0aGlzLnJpYmJvbkVsKSB7XHJcbiAgICAgIHRoaXMucmliYm9uRWwgPSB0aGlzLnBsdWdpbi5hZGRSaWJib25JY29uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB7XHJcbiAgICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XHJcbiAgICAgICAgdGhpcy50b2dnbGVQb3AoJ3JpYmJvbicpO1xyXG4gICAgICB9KTtcclxuICAgICAgdGhpcy5yaWJib25FbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLXJpYmJvbicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XHJcbiAgICAgIHRoaXMucmliYm9uRWwuaW5uZXJIVE1MID0gYnJhbmRIdG1sKDE3KTtcclxuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcodGhpcy5yaWJib25FbCk7XHJcbiAgICB9XHJcbiAgICB0aGlzLmtpbmQgPSAncmliYm9uJztcclxuICAgIHRoaXMucGVyc2lzdCgpO1xyXG4gIH1cclxuXHJcbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xyXG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcclxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcclxuICAgICAgY29uc3QgZWwgPSB0aGlzLnBsdWdpbi5hZGRTdGF0dXNCYXJJdGVtKCk7XHJcbiAgICAgIGVsLmFkZENsYXNzKCdiei1ob21lLXN0YXR1c2JhcicsICdiei1ob21lLXBvcC10cmlnZ2VyJyk7XHJcbiAgICAgIGNvbnN0IGljID0gZWwuY3JlYXRlU3Bhbih7IGNsczogJ2J6LWhvbWUtc3RhdHVzYmFyLWljJyB9KTtcclxuICAgICAgaWMuaW5uZXJIVE1MID0gYnJhbmRIdG1sKDEwKTtcclxuICAgICAgY29uc3QgbGFiZWwgPSBlbC5jcmVhdGVTcGFuKHsgdGV4dDogYOWFpeWPoyAke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH1gLCBjbHM6ICdiei1ob21lLXN0YXR1c2Jhci1sYWJlbCcgfSk7XHJcbiAgICAgIHRoaXMuc3RhdHVzYmFyTGFiZWxFbCA9IGxhYmVsO1xyXG4gICAgICBlbC50aXRsZSA9ICflhaXlj6PvvIjmi5bliqjmjaLlvaLmgIHvvIknO1xyXG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcclxuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcclxuICAgICAgICB0aGlzLnRvZ2dsZVBvcCgnc3RhdHVzYmFyJyk7XHJcbiAgICAgIH0pO1xyXG4gICAgICB0aGlzLnN0YXR1c2JhckVsID0gZWw7XHJcbiAgICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGVsKTtcclxuICAgIH1cclxuICAgIHRoaXMua2luZCA9ICdzdGF0dXNiYXInO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgfVxyXG5cclxuICBtb3VudEhlYWRlckVudHJ5KCk6IHZvaWQge1xyXG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XHJcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xyXG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJyk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgIHRoaXMuaW5zdGFsbEhlYWRlckFjdGlvbigpO1xyXG4gICAgdGhpcy5raW5kID0gJ2hlYWRlcic7XHJcbiAgICB0aGlzLnBlcnNpc3QoKTtcclxuICB9XHJcblxyXG4gIC8qKiDlnKjlvZPliY3mv4DmtLvnmoTkuLvljLrln5/op4blm77lj7PkuIrop5LliqDkuIDmnprmk43kvZzlm77moIfvvIjkvqfmoI8gbGVhZiDmsqHmnInlj6/op4HpobXnnInvvIzkuI3og73pgInlroPvvIkgKi9cclxuICBpbnN0YWxsSGVhZGVyQWN0aW9uKCk6IHZvaWQge1xyXG4gICAgY29uc3QgbGVhZiA9IHRoaXMubWFpbkxlYWYoKTtcclxuICAgIGNvbnN0IHZpZXcgPSBsZWFmPy52aWV3IGFzIHVua25vd24gYXMge1xyXG4gICAgICBhZGRBY3Rpb24/OiAoaWNvbjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBjYjogKGU6IE1vdXNlRXZlbnQpID0+IHZvaWQpID0+IEhUTUxFbGVtZW50O1xyXG4gICAgfSB8IG51bGw7XHJcbiAgICBpZiAoIXZpZXc/LmFkZEFjdGlvbiB8fCB0aGlzLmhlYWRlclZpZXdzLmhhcyh2aWV3KSkgcmV0dXJuO1xyXG4gICAgdGhpcy5oZWFkZXJWaWV3cy5hZGQodmlldyk7XHJcbiAgICBjb25zdCBlbCA9IHZpZXcuYWRkQWN0aW9uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB7XHJcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xyXG4gICAgICB0aGlzLnRvZ2dsZVBvcCgnaGVhZGVyJyk7XHJcbiAgICB9KTtcclxuICAgIGlmIChlbCkge1xyXG4gICAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhlYWRlci1hY3Rpb24nLCAnYnotaG9tZS1wb3AtdHJpZ2dlcicpO1xyXG4gICAgICBlbC5pbm5lckhUTUwgPSBicmFuZEh0bWwoMTQpO1xyXG4gICAgICAvLyDljp/lnosgLnRhY3QtZW50cnkg5Zyo5pyA5Y+z44CB4oCmIOS5i+WQjlxyXG4gICAgICBpZiAoZWwucGFyZW50RWxlbWVudCkgZWwucGFyZW50RWxlbWVudC5hcHBlbmRDaGlsZChlbCk7XHJcbiAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucy5wdXNoKGVsKTtcclxuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZWwpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOS4u+WMuuWfn+acgOi/keeahCBsZWFm77ybYWN0aXZlTGVhZiDlj6/og73mmK/kvqfmoI/kuabnrb4v5pCc57Si6aG177yM6aG155yJ5Zu+5qCH5Zyo6YKj5YS/55yL5LiN6KeBICovXHJcbiAgcHJpdmF0ZSBtYWluTGVhZigpOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB7XHJcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuYWN0aXZlTGVhZjtcclxuICAgIGlmIChhY3RpdmUgJiYgdGhpcy5zaWRlT2YoYWN0aXZlKSA9PT0gbnVsbCkgcmV0dXJuIGFjdGl2ZTtcclxuICAgIGNvbnN0IHdzID0gdGhpcy5hcHAud29ya3NwYWNlIGFzIHVua25vd24gYXMge1xyXG4gICAgICByb290U3BsaXQ/OiB1bmtub3duO1xyXG4gICAgICBnZXRNb3N0UmVjZW50TGVhZj86IChyb290PzogdW5rbm93bikgPT4gV29ya3NwYWNlTGVhZiB8IG51bGw7XHJcbiAgICB9O1xyXG4gICAgY29uc3QgcmVjZW50ID0gd3MuZ2V0TW9zdFJlY2VudExlYWY/Lih3cy5yb290U3BsaXQpO1xyXG4gICAgaWYgKHJlY2VudCAmJiB0aGlzLnNpZGVPZihyZWNlbnQpID09PSBudWxsKSByZXR1cm4gcmVjZW50O1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpnaLmnb/liqjkvZwgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgLyoqIOeCueWFpeWPo++8muaJp+ihjOWRveS7pCAvIOWbnuiwg++8m+a1rueql+W9ouaAgeS4i+iuqeS9jSAqL1xyXG4gIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xyXG4gICAgaWYgKGVudHJ5LnRhcmdldCkge1xyXG4gICAgICB0aGlzLmRpc21pc3NGb3JOYXZpZ2F0aW9uKCk7XHJcbiAgICAgIHZvaWQgdGhpcy5wbHVnaW4ucnVuRW50cnkoZW50cnksIHRoaXMuY29weUlkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgbGV0IG9rID0gZmFsc2U7XHJcbiAgICB0cnkge1xyXG4gICAgICBpZiAoZW50cnkucnVuKSB7XHJcbiAgICAgICAgdm9pZCBlbnRyeS5ydW4oKTtcclxuICAgICAgICBvayA9IHRydWU7XHJcbiAgICAgIH0gZWxzZSBpZiAoZW50cnkuY29tbWFuZCkge1xyXG4gICAgICAgIG9rID0gdGhpcy5hcHAuY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKGVudHJ5LmNvbW1hbmQpICE9PSBmYWxzZTtcclxuICAgICAgfVxyXG4gICAgfSBjYXRjaCAoZSkge1xyXG4gICAgICBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g5YWl5Y+j5omn6KGM5aSx6LSlJywgZW50cnkuaWQsIGUpO1xyXG4gICAgfVxyXG4gICAgaWYgKCFvaykgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjeaaguaXtuS4jeWPr+eUqGApO1xyXG4gICAgdGhpcy5kaXNtaXNzRm9yTmF2aWdhdGlvbigpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaJk+W8gOWGheWuueWQjuiuqeWHuuS9jee9ru+8mua1rueqly/otLTovrnmlLbotbfvvJvkvqfmoI/pobXjgIHmoIfnrb7pobXnlZnnnYDvvIzlhoXlrrnlnKjmlrDmoIfnrb7ph4zmiZPlvIAgKi9cclxuICBwcml2YXRlIGRpc21pc3NGb3JOYXZpZ2F0aW9uKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xyXG4gICAgaWYgKG93bmVyID09PSAnZmxvYXQnKSB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgZWxzZSBpZiAob3duZXIgPT09ICdib3R0b20nIHx8IG93bmVyID09PSAnaXNsYW5kJyB8fCBvd25lciA9PT0gJ3JpYmJvbicgfHwgb3duZXIgPT09ICdzdGF0dXNiYXInIHx8IG93bmVyID09PSAnaGVhZGVyJykge1xyXG4gICAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIH1cclxuICAgIGVsc2UgaWYgKG93bmVyID09PSAnZWRnZS1sZWZ0JyB8fCBvd25lciA9PT0gJ2VkZ2UtcmlnaHQnKSB7XHJcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW9ouaAgeWIh+aNoiAvIOa4heeQhiA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICAvKiog5YWz5o6J5omA5pyJ55Sx5pys5o+S5Lu25Yib5bu655qE5Y6f55Sf6aG177yI6L+B56e75Yiw57yp55Wl5b2i5oCB5pe25YWI5pS26LWw77yM6YG/5YWN55WZ5LiL56m65qCH562+77yJICovXHJcbiAgcHJpdmF0ZSBkZXRhY2hBbGxMZWF2ZXMoZXhjZXB0PzogV29ya3NwYWNlTGVhZik6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XHJcbiAgICAgIGlmIChsZWFmID09PSBleGNlcHQpIGNvbnRpbnVlO1xyXG4gICAgICBsZWFmLmRldGFjaCgpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoaWRlUGFuZWwoKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgc2hlbGYgPSB0aGlzLmVuc3VyZVNoZWxmKCk7XHJcbiAgICBzaGVsZi5hcHBlbmRDaGlsZChyb290KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5zdXJlU2hlbGYoKTogSFRNTEVsZW1lbnQge1xyXG4gICAgaWYgKHRoaXMuc2hlbGY/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5zaGVsZjtcclxuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICBlbC5jbGFzc05hbWUgPSAnYnotaG9tZS1zaGVsZic7XHJcbiAgICBlbC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlbCk7XHJcbiAgICB0aGlzLnNoZWxmID0gZWw7XHJcbiAgICByZXR1cm4gZWw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsZWFyUGVyaXBoZXJhbCguLi5raW5kczogQXJyYXk8J2JvdHRvbScgfCAnaXNsYW5kJyB8ICdlZGdlJyB8ICdyaWJib24nIHwgJ3N0YXR1c2JhcicgfCAnaGVhZGVyJz4pOiB2b2lkIHtcclxuICAgIGZvciAoY29uc3Qga2luZCBvZiBraW5kcykge1xyXG4gICAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgJiYgdGhpcy5ib3R0b21FbCkge1xyXG4gICAgICAgIHRoaXMuYm90dG9tRWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5ib3R0b21FbCA9IG51bGw7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xyXG4gICAgICAgIHRoaXMuaXNsYW5kRWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5pc2xhbmRFbCA9IG51bGw7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XHJcbiAgICAgICAgdGhpcy5lZGdlRWwucmVtb3ZlKCk7XHJcbiAgICAgICAgdGhpcy5lZGdlRWwgPSBudWxsO1xyXG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB7XHJcbiAgICAgICAgdGhpcy5yZW1vdmVSaWJib25BY3Rpb24oKTtcclxuICAgICAgICBpZiAodGhpcy5yaWJib25FbCkge1xyXG4gICAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcclxuICAgICAgICAgIHRoaXMucmliYm9uRWwgPSBudWxsO1xyXG4gICAgICAgIH1cclxuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJyAmJiB0aGlzLnN0YXR1c2JhckVsKSB7XHJcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbC5yZW1vdmUoKTtcclxuICAgICAgICB0aGlzLnN0YXR1c2JhckVsID0gbnVsbDtcclxuICAgICAgICB0aGlzLnN0YXR1c2JhckxhYmVsRWwgPSBudWxsO1xyXG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB7XHJcbiAgICAgICAgZm9yIChjb25zdCBlbCBvZiB0aGlzLmhlYWRlckFjdGlvbnMpIGVsLnJlbW92ZSgpO1xyXG4gICAgICAgIHRoaXMuaGVhZGVyQWN0aW9ucyA9IFtdO1xyXG4gICAgICAgIHRoaXMuaGVhZGVyVmlld3MuY2xlYXIoKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqXHJcbiAgICog5Zu+5qCH5Yy65YGc6Z2g5ZCO5oqK6L+Z5p6a6L+Y57uZ5Y6f55Sf5qCP77yI5Y6f5Z6L5pS55YqoIDA177yJ44CCXHJcbiAgICogYWRkUmliYm9uSWNvbiDov5Tlm57nmoTlj6rmmK/lhYPntKDvvIznm7TmjqUgcmVtb3ZlIOWPquaYryBET00g5rKh5LqG77yMYWN0aW9uIOi/mOeVmeWcqCBsZWZ0UmliYm9uLml0ZW1zIOmHjO+8jFxyXG4gICAqIOmHjei9veWQjuS8mumHjeaWsOmVv+WHuuadpe+8m+W/hemhu+iwg+WGhemDqCByZW1vdmVSaWJib25BY3Rpb24ocGx1Z2luSWQ6dGl0bGUpIOaJjeeul+ecn+enu+mZpOOAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgcmVtb3ZlUmliYm9uQWN0aW9uKCk6IHZvaWQge1xyXG4gICAgY29uc3QgbGVmdCA9ICh0aGlzLmFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyB7XHJcbiAgICAgIGxlZnRSaWJib24/OiB7IHJlbW92ZVJpYmJvbkFjdGlvbj86IChpZDogc3RyaW5nKSA9PiB2b2lkIH07XHJcbiAgICB9KT8ubGVmdFJpYmJvbjtcclxuICAgIGlmICghbGVmdD8ucmVtb3ZlUmliYm9uQWN0aW9uKSByZXR1cm47XHJcbiAgICB0cnkge1xyXG4gICAgICBsZWZ0LnJlbW92ZVJpYmJvbkFjdGlvbihgJHt0aGlzLnBsdWdpbi5tYW5pZmVzdC5pZH065YWl5Y+jYCk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgLyog5YaF6YOoIEFQSSDlj5jliqjml7bpnZnpu5jvvJroh7PlsJEgRE9NIOW3sue7j+aRmOaOiSAqL1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyoqIOmdouadv+agueW9k+WJjeaMguWcqOWTquenjeWuv+S4u+mHjCAqL1xyXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XHJcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1wb3AtbGF5ZXInKSkgcmV0dXJuIHRoaXMucG9wS2luZCA/PyB0aGlzLmtpbmQ7XHJcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm4gJ2Zsb2F0JztcclxuICAgIGlmIChyb290LmNsb3Nlc3QoJy5iei1ob21lLWVkZ2UnKSkge1xyXG4gICAgICByZXR1cm4gKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcpIGFzIEhvc3RLaW5kO1xyXG4gICAgfVxyXG4gICAgY29uc3QgbGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XHJcbiAgICBpZiAobGVhZikgcmV0dXJuIHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInO1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhvc3RMZWFmKHJvb3Q6IEhUTUxFbGVtZW50KTogV29ya3NwYWNlTGVhZiB8IG51bGwge1xyXG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XHJcbiAgICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgdW5rbm93biBhcyB7IGNvbnRlbnRFbD86IEhUTUxFbGVtZW50IH07XHJcbiAgICAgIGlmICh2aWV3Py5jb250ZW50RWw/LmNvbnRhaW5zKHJvb3QpKSByZXR1cm4gbGVhZjtcclxuICAgIH1cclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0gRVNDID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIHByaXZhdGUgaW5zdGFsbEVzYygpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcclxuICAgIHRoaXMuZXNjSGFuZGxlciA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB7XHJcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScpIHJldHVybjtcclxuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgICAvLyDmnInmqKHmgIHmoYblvIDnnYDvvIjlronoo4XnqpcgLyDliKvnmoTmj5Lku7bnmoTlvJXlr7znqpfvvInml7bvvIxFc2Mg5b2S5a6D77yM5Yir6aG65bim5oqK6Z2i5p2/5Lmf5YWz5LqGXHJcbiAgICAgIGlmIChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcubW9kYWwtY29udGFpbmVyJykpIHJldHVybjtcclxuICAgICAgLy8g57q45oSf6K6+572u5bGCIC8g5re75Yqg5bGC5byA552A5pe25ZCM55CG77yaRXNjIOWPquWFs+W9k+WJjei/meS4gOWxgu+8jOmdouadv+eVmeWcqOWOn+WcsFxyXG4gICAgICBpZiAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLmJ6aG0tbWRsLWxheWVyJykpIHJldHVybjtcclxuICAgICAgdGhpcy5jbG9zZSgpO1xyXG4gICAgfTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZW1vdmVFc2MoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuZXNjSGFuZGxlciwgdHJ1ZSk7XHJcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5ouW5Yqo77yI5qiq5p2gIOKGkiDokL3ngrkg4oaSIOaQrOWutu+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xyXG5cclxuICAvKipcclxuICAgKiDljp/nlJ/moIfnrb7lpLTkuZ/lvZPmi5bliqjmiYvmn4TvvJrpnaLmnb/lj5jmiJDmoIfnrb7lkI7vvIznlKjmiLfnrKzkuIDlj43lupTmmK/mi5bmoIfnrb7mnKzouqvvvIxcclxuICAgKiDkuI3mmK/mi5bph4zpnaLpgqPmnaEgMTJweCDnu4bmnaDjgIJcclxuICAgKlxyXG4gICAqIOi/memHjOW/hemhu+aKiiBPYnNpZGlhbiDoh6rlt7HnmoTmoIfnrb7mi5bmi73mjKHmjonvvJrmoIfnrb7lpLTmmK8gZHJhZ2dhYmxlIOWFg+e0oO+8jOWOn+eUn1xyXG4gICAqIOaLluaLveS4gOWQr+WKqO+8iGRyYWdzdGFydCDihpIgd29ya3NwYWNlLm9uRHJhZ0xlYWbvvInmtY/op4jlmajlsLHkvJrlj5EgcG9pbnRlcmNhbmNlbO+8jFxyXG4gICAqIOaIkeS7rOeahCBwb2ludGVybW92ZSDpk77mlq3lnKjnrKwgMC41IOexs++8jOiQveeCueWIpOWumuWOi+aguei3keS4jeWIsOKAlOKAlOS6juaYr+aLluWIsOWxj+W5lVxyXG4gICAqIOS4remXtOWPquS8muiiq+WOn+eUn+aLluaIkOS4u+WMuuWfn+agh+etvu+8jOaLluWIsOWKn+iDveWMuuS5n+ayoeWPjeW6lOOAglxyXG4gICAqXHJcbiAgICog5oum5oiq54K55pS+5ZyoIHdpbmRvdyDnmoTmjZXojrfpmLbmrrXvvJrmr5TmoIfnrb7lpLToh6rlt7HnmoQgZHJhZ3N0YXJ0IOebkeWQrOabtOaXqeaJp+ihjO+8jFxyXG4gICAqIOi/mOiDvemhuuaJi+iuqSBtb3VzZWRvd24gLyBwb2ludGVyZG93biDkuI3lho3lvoDkuIvkvKDvvIzljp/nlJ/mi5bmi73ov57otbfmiYvpg73kuI3kvJrmnInjgIJcclxuICAgKi9cclxuICBwcml2YXRlIGJpbmRUYWJIZWFkZXIobGVhZjogV29ya3NwYWNlTGVhZik6IHZvaWQge1xyXG4gICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgdGFiSGVhZGVyRWw/OiBIVE1MRWxlbWVudCB9KS50YWJIZWFkZXJFbDtcclxuICAgIGlmICghZWwpIHJldHVybjtcclxuICAgIHRoaXMudGFiSGVhZGVyTGVhdmVzLnNldChlbCwgbGVhZik7XHJcbiAgICB0aGlzLnRhYkhlYWRlcnMuYWRkKGVsKTtcclxuICAgIHRhYkd1YXJkT3duZXJzLnNldChlbCwgdGhpcyk7XHJcbiAgICBpbnN0YWxsVGFiR3VhcmQoKTtcclxuICAgIGlmIChlbC5kYXRhc2V0LmJ6RHJhZ0JvdW5kID09PSAnMScpIHJldHVybjtcclxuICAgIGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPSAnMSc7XHJcbiAgICBlbC5kYXRhc2V0LmJ6SG9tZVRhYiA9ICcxJztcclxuICAgIGVsLnNldEF0dHJpYnV0ZSgndGl0bGUnLCAn5ouW5Yqo5qCH562+5o2i5b2i5oCBJyk7XHJcbiAgICAvLyDlj4zkv53pmanvvJrmnInkupvniYjmnKzkvJrph43mlrDmiormoIfnrb7lpLTorr7miJDlj6/mi5bvvIznqpflj6PnuqcgZHJhZ3N0YXJ0IOaLpuaIquS7jeWFnOW6lVxyXG4gICAgZWwuc2V0QXR0cmlidXRlKCdkcmFnZ2FibGUnLCAnZmFsc2UnKTtcclxuICB9XHJcblxyXG4gIC8qKiDnvKnnlaXlvaLmgIHvvJrmlbTkuKrlhaXlj6Ppg73og73mi5bvvIzngrnkuIDkuIvku43mmK/ljp/mnaXnmoTlsZXlvIAv5omT5byA6KGM5Li6ICovXHJcbiAgcHJpdmF0ZSBiaW5kQ29tcGFjdERyYWcoZWw6IEhUTUxFbGVtZW50IHwgbnVsbCB8IHVuZGVmaW5lZCk6IHZvaWQge1xyXG4gICAgaWYgKCFlbCB8fCBlbC5kYXRhc2V0LmJ6Q29tcGFjdERyYWcgPT09ICcxJykgcmV0dXJuO1xyXG4gICAgZWwuZGF0YXNldC5iekNvbXBhY3REcmFnID0gJzEnO1xyXG4gICAgZWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcmFnZ2FibGUnKTtcclxuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcclxuICAgICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XHJcbiAgICAgIHRoaXMuYmVnaW5EcmFnKGUsIGZhbHNlLCB0cnVlKTtcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaLluWujOe8qeeVpeW9ouaAgeWQju+8jOa1j+iniOWZqOi/mOS8muihpeS4gOS4qiBjbGlja++8m+i/meS4queql+WPo+WGheWQnuaOiSAqL1xyXG4gIHByaXZhdGUgY2xpY2tBbGxvd2VkKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIERhdGUubm93KCkgPj0gdGhpcy5zdXBwcmVzc0NsaWNrVW50aWw7XHJcbiAgfVxyXG5cclxuICAvKiog6Z2i5p2/5Zu+5qCH6KGo5LmL5aSW55qE5YWl5Y+j5Zu+5qCH5LuN55SoIE9ic2lkaWFuIOiHquW4pueahCBMdWNpZGUgKi9cclxuICBwcml2YXRlIG1vdW50THVjaWRlKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBub2RlIG9mIEFycmF5LmZyb20oZWwucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWJ6LWx1Y2lkZV0nKSkpIHtcclxuICAgICAgc2V0SWNvbihub2RlLCBub2RlLmRhdGFzZXQuYnpMdWNpZGUgfHwgJ2JveCcpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g57yp55Wl5b2i5oCB77ya6Kem5Y+R54mp5peB5by55Ye65a6M5pW06Z2i5p2/ID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIHByaXZhdGUgaXNQb3BPcGVuKCk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuICEhdGhpcy5wb3BFbD8uaXNDb25uZWN0ZWQ7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHNob3dQb3Aoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xyXG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcclxuICAgIGlmIChraW5kID09PSAnYm90dG9tJyAmJiAhdGhpcy5ib3R0b21FbD8uaXNDb25uZWN0ZWQpIHRoaXMubW91bnRCb3R0b20oKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdpc2xhbmQnICYmICF0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudElzbGFuZCgpO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicgJiYgIXRoaXMucmliYm9uRWw/LmlzQ29ubmVjdGVkKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmICF0aGlzLnN0YXR1c2JhckVsPy5pc0Nvbm5lY3RlZCkgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJyAmJiB0aGlzLmhlYWRlckFjdGlvbnMubGVuZ3RoID09PSAwKSB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcclxuXHJcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gYGJ6LWhvbWUtcG9wLWxheWVyIGJ6LWhvbWUtcG9wLWxheWVyLS0ke2tpbmR9YDtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xyXG4gICAgbGF5ZXIuYXBwZW5kQ2hpbGQocm9vdCk7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGxheWVyKTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3AnKTtcclxuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcclxuICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xyXG4gICAgcm9vdC5zdHlsZS50b3AgPSAnJztcclxuICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XHJcbiAgICB0aGlzLnBhbmVsLnNldEhvc3Qoa2luZCwgS0lORF9OQU1FW2tpbmRdKTtcclxuICAgIHRoaXMua2luZCA9IGtpbmQ7XHJcbiAgICB0aGlzLnBvcEVsID0gbGF5ZXI7XHJcbiAgICB0aGlzLnBvcEtpbmQgPSBraW5kO1xyXG4gICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xyXG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XHJcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XHJcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xyXG4gICAgdGhpcy5hcm1HcmlwSGludCgpO1xyXG4gICAgdGhpcy5iaW5kUG9wT3V0c2lkZSgpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBoaWRlUG9wKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMucG9wT3V0c2lkZSkge1xyXG4gICAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHRoaXMucG9wT3V0c2lkZSwgdHJ1ZSk7XHJcbiAgICAgIHRoaXMucG9wT3V0c2lkZSA9IG51bGw7XHJcbiAgICB9XHJcbiAgICAvLyDkuIrkuIDova7nprvlnLrov5jmsqHotbDlrozvvJrlhYjmiorml6flsYLmkZjmjonvvIzpgb/lhY3mrovlvbHlj6DlnKjmlrDlsYLkuIpcclxuICAgIGlmICh0aGlzLnBvcExlYXZlVGltZXIpIHtcclxuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnBvcExlYXZlVGltZXIpO1xyXG4gICAgICB0aGlzLnBvcExlYXZlVGltZXIgPSAwO1xyXG4gICAgICB0aGlzLnBvcEVsPy5yZW1vdmUoKTtcclxuICAgIH1cclxuICAgIGNvbnN0IGxheWVyID0gdGhpcy5wb3BFbDtcclxuICAgIGlmICghbGF5ZXIpIHJldHVybjtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xyXG4gICAgY29uc3QgYW5pbWF0ZSA9ICEhcm9vdCAmJiByb290LmNsYXNzTGlzdC5jb250YWlucygnYnotaG9tZS1ob3N0LS1wb3AnKVxyXG4gICAgICAmJiB0aGlzLnBsdWdpbi5lZmZlY3RpdmVNb3Rpb24gIT09ICdvZmYnO1xyXG4gICAgdGhpcy5wb3BFbCA9IG51bGw7XHJcbiAgICB0aGlzLnBvcEtpbmQgPSBudWxsO1xyXG4gICAgdGhpcy5yZW1vdmVFc2MoKTtcclxuICAgIGlmICghYW5pbWF0ZSkge1xyXG4gICAgICBsYXllci5yZW1vdmUoKTtcclxuICAgICAgdGhpcy5oaWRlUGFuZWwoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgLy8g5YWI5YqgIC0tbGVhdmluZyDmkq3nprvlnLrmt6HlhaXlj43lkJHvvIzliqjnlLvnu5PmnZ/lho3mkZggRE9N44CB5oqK6Z2i5p2/5pS25Zue5a+E5a2Y5oq95bGJXHJcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9wLS1sZWF2aW5nJyk7XHJcbiAgICB0aGlzLnBvcExlYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XHJcbiAgICAgIHRoaXMucG9wTGVhdmVUaW1lciA9IDA7XHJcbiAgICAgIGxheWVyLnJlbW92ZSgpO1xyXG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tcG9wJywgJ2J6LWhvbWUtaG9zdC0tcG9wLS1sZWF2aW5nJyk7XHJcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XHJcbiAgICB9LCAxNjApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSB0b2dnbGVQb3Aoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIGlmICh0aGlzLmlzUG9wT3BlbigpKSB7XHJcbiAgICAgIHRoaXMuaGlkZVBvcCgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICB0aGlzLnNob3dQb3Aoa2luZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGJpbmRQb3BPdXRzaWRlKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMucG9wT3V0c2lkZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5wb3BPdXRzaWRlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xyXG4gICAgICBpZiAoIXRoaXMucG9wRWw/LmlzQ29ubmVjdGVkKSByZXR1cm47XHJcbiAgICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEVsZW1lbnQgfCBudWxsO1xyXG4gICAgICBpZiAoIXRhcmdldCkgcmV0dXJuO1xyXG4gICAgICBpZiAodGhpcy5wb3BFbC5jb250YWlucyh0YXJnZXQpKSByZXR1cm47XHJcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnLmJ6aG0tZm1lbnUnKSkgcmV0dXJuO1xyXG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJy5iei1ob21lLXBvcC10cmlnZ2VyJykpIHJldHVybjtcclxuICAgICAgdGhpcy5oaWRlUG9wKCk7XHJcbiAgICB9O1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLnBvcE91dHNpZGUsIHRydWUpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOebtOaOpeaJk+W8gO+8iOayoeacieaXp+mdouadv+WPr+mHj++8ieaXtuaMieiQveeCueaWueWQkeWFpeWcuu+8m+aNouW9ouaAgei1sOe6uOeJh++8jOS4jei1sOi/memHjOOAglxyXG4gICAqICDkuI7ljp/lnovkuIDoh7TvvJrlt6Yv5Y+zL+agh+etvumhteWKqOeahOaYr+OAjOmhteOAje+8jOW6leagjy/lspsv6LS06L65L+S4ieaemuWwj+Wbvuagh+WKqOeahOaYr+inpuWPkeeJqeacrOi6q++8jFxyXG4gICAqICDmta7nqpfkuI7lvLnlsYLnm7TmjqXlh7rnjrDvvIjljp/lnovph4zlroPku6znmoTlhaXlnLrpnaDnurjniYcgZ2hvc3TvvInjgIIgKi9cclxuICBwcml2YXRlIGVudGVyKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmIChyb290KSB7XHJcbiAgICAgIGZvciAoY29uc3QgY2xzIG9mIEFycmF5LmZyb20ocm9vdC5jbGFzc0xpc3QpKSB7XHJcbiAgICAgICAgaWYgKGNscy5zdGFydHNXaXRoKCdiei1ob21lLWhvc3QtLWVudGVyLScpKSByb290LmNsYXNzTGlzdC5yZW1vdmUoY2xzKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgdGhpcy5zZXR0bGVOb3RlKGtpbmQpO1xyXG4gICAgdGhpcy5zeW5jU3BvdHMoa2luZCk7XHJcbiAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgfHwga2luZCA9PT0gJ2lzbGFuZCcgfHwga2luZCA9PT0gJ2VkZ2UtbGVmdCcgfHwga2luZCA9PT0gJ2VkZ2UtcmlnaHQnXHJcbiAgICAgIHx8IGtpbmQgPT09ICdyaWJib24nIHx8IGtpbmQgPT09ICdzdGF0dXNiYXInIHx8IGtpbmQgPT09ICdoZWFkZXInKSB7XHJcbiAgICAgIHRoaXMuZW50ZXJUcmlnZ2VyKGtpbmQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAoa2luZCA9PT0gJ2Zsb2F0JyB8fCAhcm9vdCkgcmV0dXJuO1xyXG4gICAgdm9pZCByb290Lm9mZnNldFdpZHRoO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKGBiei1ob21lLWhvc3QtLWVudGVyLSR7a2luZH1gKTtcclxuICB9XHJcblxyXG4gIC8qKiDlsI/lm77moIcv54q25oCB5qCPL+mhteecieWFpeWPo++8muW9k+WJjeW9ouaAgemCo+S4gOaemuW4uOmpu+WAn+iJsuaPj+i+ue+8iOWOn+WeiyAuc3BvdO+8iSAqL1xyXG4gIHByaXZhdGUgc3luY1Nwb3RzKGtpbmQ6IEhvc3RLaW5kKTogdm9pZCB7XHJcbiAgICB0aGlzLnJpYmJvbkVsPy5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXNwb3QnLCBraW5kID09PSAncmliYm9uJyk7XHJcbiAgICB0aGlzLnN0YXR1c2JhckVsPy5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXNwb3QnLCBraW5kID09PSAnc3RhdHVzYmFyJyk7XHJcbiAgICBjb25zdCBoZWFkID0gdGhpcy5oZWFkZXJBY3Rpb25zW3RoaXMuaGVhZGVyQWN0aW9ucy5sZW5ndGggLSAxXTtcclxuICAgIGhlYWQ/LmNsYXNzTGlzdC50b2dnbGUoJ2J6LWhvbWUtc3BvdCcsIGtpbmQgPT09ICdoZWFkZXInKTtcclxuICB9XHJcblxyXG4gIC8qKiDljp/lnovph4zmraPmlofkvJrot5/nnYDlvaLmgIHlj5jkuIDkuIvvvJrlt6Yv5Y+z5qCP6aG15o6oIDEycHjvvIzlhbbkvZnlvaLmgIHovbvlvq7kuIvmsonkuIDmrKEgKi9cclxuICBwcml2YXRlIHNldHRsZU5vdGUoa2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIGlmIChraW5kID09PSAndGFiJykgcmV0dXJuO1xyXG4gICAgY29uc3QgbGVhZiA9IHRoaXMubWFpbkxlYWYoKTtcclxuICAgIGNvbnN0IHZpZXcgPSBsZWFmPy52aWV3IGFzIHVua25vd24gYXMgeyBnZXRWaWV3VHlwZT86ICgpID0+IHN0cmluZzsgY29udGVudEVsPzogSFRNTEVsZW1lbnQgfSB8IG51bGw7XHJcbiAgICBpZiAoIXZpZXcgfHwgdmlldy5nZXRWaWV3VHlwZT8uKCkgIT09ICdtYXJrZG93bicgfHwgIXZpZXcuY29udGVudEVsKSByZXR1cm47XHJcbiAgICBjb25zdCBlbCA9IHZpZXcuY29udGVudEVsO1xyXG4gICAgY29uc3QgY2xzID0ga2luZCA9PT0gJ2xlZnQnID8gJ2J6LWhvbWUtbm90ZS1zZXR0bGUtcidcclxuICAgICAgOiBraW5kID09PSAncmlnaHQnID8gJ2J6LWhvbWUtbm90ZS1zZXR0bGUtbCdcclxuICAgICAgICA6ICdiei1ob21lLW5vdGUtc2luayc7XHJcbiAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLW5vdGUtc2luaycsICdiei1ob21lLW5vdGUtc2V0dGxlLWwnLCAnYnotaG9tZS1ub3RlLXNldHRsZS1yJyk7XHJcbiAgICB2b2lkIGVsLm9mZnNldFdpZHRoO1xyXG4gICAgZWwuY2xhc3NMaXN0LmFkZChjbHMpO1xyXG4gICAgY29uc3QgZG9uZSA9ICgpOiB2b2lkID0+IHsgZWwuY2xhc3NMaXN0LnJlbW92ZShjbHMpOyB9O1xyXG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignYW5pbWF0aW9uZW5kJywgZG9uZSwgeyBvbmNlOiB0cnVlIH0pO1xyXG4gIH1cclxuXHJcbiAgLyoqIOinpuWPkeeJqeiHquW3seeahOWFpeWcuu+8mmRvY2tSaXNlIC8gaXNsYW5kRHJvcCAvIHJhaWxJbkzCt1IgLyBzcG90UHVsc2UoLjYycykgKi9cclxuICBwcml2YXRlIGVudGVyVHJpZ2dlcihraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgbGV0IGVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nKSBlbCA9IHRoaXMuYm90dG9tRWw7XHJcbiAgICBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJykgZWwgPSB0aGlzLmlzbGFuZEVsO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UtbGVmdCcgfHwga2luZCA9PT0gJ2VkZ2UtcmlnaHQnKSB7XHJcbiAgICAgIGVsID0gdGhpcy5lZGdlRWw/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1lZGdlLXJhaWwnKSA/PyBudWxsO1xyXG4gICAgfSBlbHNlIGlmIChraW5kID09PSAncmliYm9uJykgZWwgPSB0aGlzLnJpYmJvbkVsO1xyXG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3N0YXR1c2JhcicpIGVsID0gdGhpcy5zdGF0dXNiYXJFbDtcclxuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSBlbCA9IHRoaXMuaGVhZGVyQWN0aW9uc1t0aGlzLmhlYWRlckFjdGlvbnMubGVuZ3RoIC0gMV0gPz8gbnVsbDtcclxuICAgIGlmICghZWwpIHJldHVybjtcclxuICAgIGNvbnN0IGNscyA9IGBiei1ob21lLXRyaWdnZXItZW50ZXItLSR7a2luZH1gO1xyXG4gICAgZWwuY2xhc3NMaXN0LnJlbW92ZShjbHMpO1xyXG4gICAgdm9pZCBlbC5vZmZzZXRXaWR0aDtcclxuICAgIGVsLmNsYXNzTGlzdC5hZGQoY2xzKTtcclxuICAgIGNvbnN0IGRvbmUgPSAoKTogdm9pZCA9PiB7IGVsPy5jbGFzc0xpc3QucmVtb3ZlKGNscyk7IH07XHJcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdhbmltYXRpb25lbmQnLCBkb25lLCB7IG9uY2U6IHRydWUgfSk7XHJcbiAgfVxyXG5cclxuICAvKiog5qCH562+6aG16L+b5Zy65pe257uZ5qCH562+5aS05LiA6YGT57Sr6Imy5YaF5Y+R5YWJ77yI5Y6f5Z6LIHRhYkdsb3fvvIkgKi9cclxuICBwcml2YXRlIGdsb3dUYWJIZWFkZXIobGVhZjogV29ya3NwYWNlTGVhZik6IHZvaWQge1xyXG4gICAgLy8g6KeG5Zu+IG9uT3BlbiDml7bmoIfnrb7lpLTlj6/og73ov5jmsqHmjaLmiJDmnKwgbGVhZiDnmoTvvJvnrYnkuKTluKflho3lj5bkuIDmrKHvvIzlj5bkuI3liLDlsLEgMTIwbXMg5YWc5bqVXHJcbiAgICBjb25zdCBydW4gPSAoKSA9PiB7XHJcbiAgICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IHRhYkhlYWRlckVsPzogSFRNTEVsZW1lbnQgfSkudGFiSGVhZGVyRWw7XHJcbiAgICAgIGlmICghZWwgfHwgIWVsLmlzQ29ubmVjdGVkKSByZXR1cm47XHJcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtdGFiLWdsb3cnKTtcclxuICAgICAgdm9pZCBlbC5vZmZzZXRXaWR0aDtcclxuICAgICAgZWwuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS10YWItZ2xvdycpO1xyXG4gICAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLXRhYi1nbG93JyksIDc2MCk7XHJcbiAgICB9O1xyXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZShydW4pKTtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KHJ1biwgMTIwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGlmIChyb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kICE9PSAnMScpIHtcclxuICAgICAgcm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCA9ICcxJztcclxuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XHJcbiAgICAgICAgaWYgKChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCdbZGF0YS1ob21lLWNsb3NlXScpKSB0aGlzLmNsb3NlKCk7XHJcbiAgICAgIH0pO1xyXG4gICAgfVxyXG4gICAgaWYgKHJvb3QuZGF0YXNldC5ielJhaXNlQm91bmQgIT09ICcxJykge1xyXG4gICAgICByb290LmRhdGFzZXQuYnpSYWlzZUJvdW5kID0gJzEnO1xyXG4gICAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xyXG4gICAgICAgIHRoaXMubWFya0FjdGl2ZSgpO1xyXG4gICAgICAgIHRoaXMucmFpc2VGbG9hdCgpO1xyXG4gICAgICB9LCB0cnVlKTtcclxuICAgIH1cclxuICAgIGNvbnN0IGdyaXAgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1ncmlwJyk7XHJcbiAgICBpZiAoIWdyaXAgfHwgZ3JpcC5kYXRhc2V0LmJ6Qm91bmQgPT09ICcxJykgcmV0dXJuO1xyXG4gICAgZ3JpcC5kYXRhc2V0LmJ6Qm91bmQgPSAnMSc7XHJcbiAgICBncmlwLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuYmVnaW5EcmFnKGUpKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0g6aaW5qyh5ouW5Yqo5byV5a+8IC0tLS0tLS0tLS0gKi9cclxuXHJcbiAgcHJpdmF0ZSBnZXQgaGludERhdGEoKTogSG9zdERhdGEge1xyXG4gICAgcmV0dXJuIHRoaXMucGx1Z2luLmdldENvcHlEYXRhKHRoaXMuY29weUlkKSBhcyBIb3N0RGF0YTtcclxuICB9XHJcblxyXG4gIC8qKiDliY0gMyDmrKHmiZPlvIDvvJpncmlwIOW4uOaYviA2MCXvvIzkuIvmlrnmta7kuIDmnaEgMiDnp5Lmj5DnpLrvvJvmiJDlip/mi5bov4fkuIDmrKHlkI7msLjkuYXmlLbotbcgKi9cclxuICBwcml2YXRlIGFybUdyaXBIaW50KCk6IHZvaWQge1xyXG4gICAgaWYgKFBsYXRmb3JtLmlzTW9iaWxlIHx8IHRoaXMuZGlzcG9zZWQpIHJldHVybjtcclxuICAgIGlmICh0aGlzLmhpbnREYXRhLmdyaXBIaW50RG9uZSkgcmV0dXJuO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcclxuICAgIGNvbnN0IG9wZW5zID0gKHRoaXMuaGludERhdGEuZ3JpcE9wZW5zID8/IDApICsgMTtcclxuICAgIGlmIChvcGVucyA+IDMpIHJldHVybjtcclxuICAgIHRoaXMucGx1Z2luLnBhdGNoQ29weSh0aGlzLmNvcHlJZCwgeyBncmlwT3BlbnM6IG9wZW5zIH0gYXMgUGFydGlhbDxDb3B5RGF0YT4pO1xyXG4gICAgdGhpcy5lbnN1cmVHcmlwVGlwKHJvb3QpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWdyaXAtaGludCcsICdiei1ob21lLWdyaXAtaGludC10aXAnKTtcclxuICAgIGlmICh0aGlzLmdyaXBIaW50VGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5ncmlwSGludFRpbWVyKTtcclxuICAgIHRoaXMuZ3JpcEhpbnRUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgdGhpcy5ncmlwSGludFRpbWVyID0gMDtcclxuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWdyaXAtaGludC10aXAnKTtcclxuICAgIH0sIDIwMDApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBlbnN1cmVHcmlwVGlwKHJvb3Q6IEhUTUxFbGVtZW50KTogSFRNTEVsZW1lbnQge1xyXG4gICAgbGV0IHRpcCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iei1ob21lLWdyaXAtdGlwJyk7XHJcbiAgICBpZiAoIXRpcCkge1xyXG4gICAgICB0aXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgICAgdGlwLmNsYXNzTmFtZSA9ICdiei1ob21lLWdyaXAtdGlwJztcclxuICAgICAgdGlwLnRleHRDb250ZW50ID0gJ+aLluS9j+i/memHjO+8jOWBnOmdoOWIsOS7u+aEj+S9jee9ric7XHJcbiAgICAgIHJvb3QuYXBwZW5kQ2hpbGQodGlwKTtcclxuICAgIH1cclxuICAgIHJldHVybiB0aXA7XHJcbiAgfVxyXG5cclxuICAvKiog5oiQ5Yqf5YGc6Z2g5LiA5qyh5ZCO5pS26LW35byV5a+877yb54q25oCB5YaZ6L+b5Ymv5pys5pWw5o2uICovXHJcbiAgcHJpdmF0ZSBtYXJrR3JpcEhpbnREb25lKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuaGludERhdGEuZ3JpcEhpbnREb25lKSByZXR1cm47XHJcbiAgICB0aGlzLnBsdWdpbi5wYXRjaENvcHkodGhpcy5jb3B5SWQsIHsgZ3JpcEhpbnREb25lOiB0cnVlIH0gYXMgUGFydGlhbDxDb3B5RGF0YT4pO1xyXG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XHJcbiAgICByb290Py5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWdyaXAtaGludCcsICdiei1ob21lLWdyaXAtaGludC10aXAnKTtcclxuICB9XHJcblxyXG4gIC8qKiDorr7nva7pobXjgIzlho3nnIvkuIDmrKHlvJXlr7zjgI3lhaXlj6PvvJrph43nva7nirbmgIHlubbnq4vliLvmiormj5DnpLrmmL7npLrkuIDmrKEgKi9cclxuICByZXBsYXlHcmlwSGludCgpOiB2b2lkIHtcclxuICAgIHRoaXMucGx1Z2luLnBhdGNoQ29weSh0aGlzLmNvcHlJZCwgeyBncmlwSGludERvbmU6IGZhbHNlLCBncmlwT3BlbnM6IDAgfSBhcyBQYXJ0aWFsPENvcHlEYXRhPik7XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIGlmICghcm9vdCB8fCBQbGF0Zm9ybS5pc01vYmlsZSkgcmV0dXJuO1xyXG4gICAgdGhpcy5lbnN1cmVHcmlwVGlwKHJvb3QpO1xyXG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWdyaXAtaGludCcsICdiei1ob21lLWdyaXAtaGludC10aXAnKTtcclxuICAgIGlmICh0aGlzLmdyaXBIaW50VGltZXIpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5ncmlwSGludFRpbWVyKTtcclxuICAgIHRoaXMuZ3JpcEhpbnRUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgdGhpcy5ncmlwSGludFRpbWVyID0gMDtcclxuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWdyaXAtaGludC10aXAnKTtcclxuICAgIH0sIDIwMDApO1xyXG4gIH1cclxuXHJcbiAgYmVnaW5EcmFnKGU6IFBvaW50ZXJFdmVudCwgZnJvbVRhYkhlYWRlciA9IGZhbHNlLCBmcm9tQ29tcGFjdCA9IGZhbHNlKTogdm9pZCB7XHJcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcclxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xyXG4gICAgaWYgKCFyb290KSByZXR1cm47XHJcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcclxuICAgIC8vIOagh+etvuWktOi/mOimgei0n+i0o+OAjOeCueWHu+a/gOa0u+OAjeOAgee8qeeVpeW9ouaAgei/mOimgei0n+i0o+OAjOeCueWHu+WxleW8gOOAje+8jHBvaW50ZXJkb3duIOS4jeiDveaLplxyXG4gICAgaWYgKCFmcm9tVGFiSGVhZGVyICYmICFmcm9tQ29tcGFjdCkge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBncmlwID0gZnJvbVRhYkhlYWRlciB8fCBmcm9tQ29tcGFjdFxyXG4gICAgICA/IG51bGxcclxuICAgICAgOiAoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnLmJ6aG0tZ3JpcCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIHRyeSB7XHJcbiAgICAgIGdyaXA/LnNldFBvaW50ZXJDYXB0dXJlPy4oZS5wb2ludGVySWQpO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xyXG4gICAgfVxyXG4gICAgY29uc3QgcmVjdCA9IHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICBjb25zdCBzb3VyY2VFbCA9IGZyb21Db21wYWN0ID8gKGUuY3VycmVudFRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGwpIDogbnVsbDtcclxuICAgIGNvbnN0IHNvdXJjZVJlY3QgPSBzb3VyY2VFbD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkgPz8gbnVsbDtcclxuICAgIGNvbnN0IGZyb21GbG9hdCA9ICFmcm9tQ29tcGFjdCAmJiAhIXJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKTtcclxuICAgIHRoaXMuZHJhZyA9IHtcclxuICAgICAgcG9pbnRlcklkOiBlLnBvaW50ZXJJZCxcclxuICAgICAgc3RhcnRYOiBlLmNsaWVudFgsXHJcbiAgICAgIHN0YXJ0WTogZS5jbGllbnRZLFxyXG4gICAgICBvcmlnaW46IHsgeDogcmVjdC5sZWZ0LCB5OiByZWN0LnRvcCB9LFxyXG4gICAgICBzaXplOiB7IHc6IHJlY3Qud2lkdGgsIGg6IHJlY3QuaGVpZ2h0IH0sXHJcbiAgICAgIG1vdmVkOiBmYWxzZSxcclxuICAgICAgZnJvbUZsb2F0LFxyXG4gICAgICBmcm9tQ29tcGFjdCxcclxuICAgICAgZnJvbVRhYkhlYWRlcixcclxuICAgICAgcm9vdCxcclxuICAgICAgc291cmNlUmVjdCxcclxuICAgIH07XHJcbiAgICAvLyDotbfmiYvmuIXnqbrkuIrkuIDluKfnvJPlrZjvvJrnn6nlvaLph43mlrDph4/vvIxyQUYg5oyC6LSm5riF6Zu277yM56m655m95o+Q56S65pS25ZueXHJcbiAgICB0aGlzLmRyYWdSZWN0cyA9IG51bGw7XHJcbiAgICB0aGlzLnBlbmRpbmdNb3ZlID0gbnVsbDtcclxuICAgIGlmICh0aGlzLmRyYWdSYWYpIHsgY2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5kcmFnUmFmKTsgdGhpcy5kcmFnUmFmID0gMDsgfVxyXG4gICAgdGhpcy5jbGVhckJsYW5rSGludCgpO1xyXG4gICAgaWYgKGZyb21GbG9hdCkge1xyXG4gICAgICAvLyDljp/lnovvvJrmta7nqpfljp/lnLDmt6HkuIvljrvvvIzkuIDlvKDnurjniYfot5/nnYDmjIfpkojvvJvmnb7miYvokL3lnKjliKvlpITlsLHmmK/mjaLkvY3nva7vvIzokL3lnKjokL3ngrnlsLHlgZzpnaBcclxuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZy1naG9zdCcpO1xyXG4gICAgICB0aGlzLnNob3dEcmFnUGFwZXIocmVjdCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBtb3ZlID0gKGV2OiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMucXVldWVNb3ZlKGV2KTtcclxuICAgIGNvbnN0IHVwID0gKGV2OiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHtcclxuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XHJcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XHJcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdXApO1xyXG4gICAgICBpZiAodGhpcy5kcmFnUmFmKSB7IGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMuZHJhZ1JhZik7IHRoaXMuZHJhZ1JhZiA9IDA7IH1cclxuICAgICAgdGhpcy5wZW5kaW5nTW92ZSA9IG51bGw7XHJcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xyXG4gICAgfTtcclxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIG1vdmUpO1xyXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcclxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdXApO1xyXG4gIH1cclxuXHJcbiAgLyoqIHBvaW50ZXJtb3ZlIOmrmOmikeWbnuiwg++8muWPquaMguacgOWQjuS4gOW4p+WdkOagh++8jHJBRiDph4zlkIjlubbot5HokL3ngrnliKTlrprkuI7nurjniYfkvY3np7sgKi9cclxuICBwcml2YXRlIHF1ZXVlTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcclxuICAgIHRoaXMucGVuZGluZ01vdmUgPSB7IHg6IGUuY2xpZW50WCwgeTogZS5jbGllbnRZIH07XHJcbiAgICBpZiAodGhpcy5kcmFnUmFmKSByZXR1cm47XHJcbiAgICB0aGlzLmRyYWdSYWYgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4ge1xyXG4gICAgICB0aGlzLmRyYWdSYWYgPSAwO1xyXG4gICAgICBjb25zdCBwID0gdGhpcy5wZW5kaW5nTW92ZTtcclxuICAgICAgdGhpcy5wZW5kaW5nTW92ZSA9IG51bGw7XHJcbiAgICAgIGlmIChwKSB0aGlzLm9uRHJhZ01vdmUocC54LCBwLnkpO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIG9uRHJhZ01vdmUoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIGNvbnN0IHN0ID0gdGhpcy5kcmFnO1xyXG4gICAgaWYgKCFzdCkgcmV0dXJuO1xyXG4gICAgY29uc3QgZHggPSB4IC0gc3Quc3RhcnRYO1xyXG4gICAgY29uc3QgZHkgPSB5IC0gc3Quc3RhcnRZO1xyXG4gICAgLy8g6Kem5Y+R6ZiI5YC8IDhweO+8muaJi+aKluWHoOWDj+e0oOS4jei/m+WFpeaLluWKqFxyXG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmh5cG90KGR4LCBkeSkgPCA4KSByZXR1cm47XHJcbiAgICBzdC5tb3ZlZCA9IHRydWU7XHJcbiAgICBpZiAoc3QuZnJvbUZsb2F0KSB7XHJcbiAgICAgIGNvbnN0IHB4ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVyV2lkdGggLSA4MCwgc3Qub3JpZ2luLnggKyBkeCkpO1xyXG4gICAgICBjb25zdCBweSA9IE1hdGgubWF4KDgsIE1hdGgubWluKHdpbmRvdy5pbm5lckhlaWdodCAtIDYwLCBzdC5vcmlnaW4ueSArIGR5KSk7XHJcbiAgICAgIGNvbnN0IHpvbmVOb3cgPSB0aGlzLmhpdFRlc3QoeCwgeSk7XHJcbiAgICAgIC8vIOaMh+WIsOacieW9oueKtueahOiQveeCue+8jOe6uOeJh+WFiOabv+ebruagh+WNoOS9je+8m+WQpuWImee6uOeJh+WwseaYr+a1rueql+eahOaWsOS9jee9rlxyXG4gICAgICBpZiAoem9uZU5vdz8ucmVjdCAmJiB6b25lTm93LnJlY3QuaGVpZ2h0ID49IDIwMCkge1xyXG4gICAgICAgIGNvbnN0IHIgPSB6b25lTm93LnJlY3Q7XHJcbiAgICAgICAgY29uc3QgcmFkaXVzID0gem9uZU5vdy5raW5kID09PSAnbGVmdCcgfHwgem9uZU5vdy5raW5kID09PSAncmlnaHQnID8gJzBweCcgOiAnMThweCc7XHJcbiAgICAgICAgdGhpcy5wb3NpdGlvbkRyYWdQYXBlcihyLmxlZnQsIHIudG9wLCByLndpZHRoLCByLmhlaWdodCwgcmFkaXVzKTtcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICB0aGlzLnBvc2l0aW9uRHJhZ1BhcGVyKHB4LCBweSwgc3Quc2l6ZS53LCBzdC5zaXplLmgsICcxOHB4Jyk7XHJcbiAgICAgIH1cclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIHRoaXMuc2hvd0dob3N0KHgsIHkpO1xyXG4gICAgICAvLyDnvKnnlaXlvaLmgIHmi5bliLDnqbrnmb3lpITvvJrlj6rmnInnnJ/mraPmi5blh7rop6blj5HniakgMjRweCDku6XkuIrmiY3mj5DnpLrlj6/ovazmta7nqpdcclxuICAgICAgaWYgKHRoaXMub3V0c2lkZVNvdXJjZSh4LCB5KSA+PSAyNCkgdGhpcy5zaG93QmxhbmtIaW50KHgsIHkpO1xyXG4gICAgICBlbHNlIHRoaXMuY2xlYXJCbGFua0hpbnQoKTtcclxuICAgIH1cclxuICAgIGNvbnN0IHpvbmUgPSB0aGlzLmhpdFRlc3QoeCwgeSk7XHJcbiAgICBpZiAoem9uZT8ua2luZCAhPT0gdGhpcy56b25lPy5raW5kKSB0aGlzLnNldFpvbmUoem9uZSwgeCwgeSk7XHJcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcclxuICB9XHJcblxyXG4gIC8qKiDmjIfpkojnprvop6blj5Hniannn6nlvaLnmoTot53nprvvvIhweO+8ie+8m+mHj+S4jeWIsOefqeW9ouWwsemAgOWbnuemu+i1t+aJi+eCueeahOi3neemuyAqL1xyXG4gIHByaXZhdGUgb3V0c2lkZVNvdXJjZSh4OiBudW1iZXIsIHk6IG51bWJlcik6IG51bWJlciB7XHJcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcclxuICAgIGNvbnN0IHIgPSBzdD8uc291cmNlUmVjdDtcclxuICAgIGlmICghcikgcmV0dXJuIHN0ID8gTWF0aC5oeXBvdCh4IC0gc3Quc3RhcnRYLCB5IC0gc3Quc3RhcnRZKSA6IDA7XHJcbiAgICBjb25zdCBveCA9IHggPCByLmxlZnQgPyByLmxlZnQgLSB4IDogeCA+IHIucmlnaHQgPyB4IC0gci5yaWdodCA6IDA7XHJcbiAgICBjb25zdCBveSA9IHkgPCByLnRvcCA/IHIudG9wIC0geSA6IHkgPiByLmJvdHRvbSA/IHkgLSByLmJvdHRvbSA6IDA7XHJcbiAgICByZXR1cm4gTWF0aC5oeXBvdChveCwgb3kpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOa1rueql+aLluWKqOaXtueahOe6uOeJh++8muWSjOaNouW9ouaAgeeahOmCo+W8oOWQjOS4gOWll+earu+8iC5iei1ob21lLW1vdGlvbi1naG9zdO+8iSAqL1xyXG4gIHByaXZhdGUgc2hvd0RyYWdQYXBlcihyZWN0OiBET01SZWN0KTogdm9pZCB7XHJcbiAgICB0aGlzLmNsZWFyRHJhZ1BhcGVyKCk7XHJcbiAgICBjb25zdCBwYXBlciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcGFwZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtbW90aW9uLWdob3N0JztcclxuICAgIHBhcGVyLnN0eWxlLmxlZnQgPSAnMHB4JztcclxuICAgIHBhcGVyLnN0eWxlLnRvcCA9ICcwcHgnO1xyXG4gICAgcGFwZXIuc3R5bGUudHJhbnNmb3JtT3JpZ2luID0gJ3RvcCBsZWZ0JztcclxuICAgIHBhcGVyLnN0eWxlLndpbGxDaGFuZ2UgPSAndHJhbnNmb3JtJztcclxuICAgIHBhcGVyLmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctZ3JpcFwiPjwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtbWctYnJhbmRcIj4ke2JyYW5kSHRtbCgxOCl9PC9zcGFuPmBcclxuICAgICAgKyBgPHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWxhYmVsXCI+JHt0aGlzLmdob3N0TGFiZWwoKX08L3NwYW4+YDtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQocGFwZXIpO1xyXG4gICAgdGhpcy5kcmFnUGFwZXIgPSBwYXBlcjtcclxuICAgIGNvbnN0IHBhbmVsRWwgPSB0aGlzLnBhbmVsLmdldCgpPy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGNvbnN0IHJhZGl1cyA9IHBhbmVsRWwgPyBnZXRDb21wdXRlZFN0eWxlKHBhbmVsRWwpLmJvcmRlclJhZGl1cyA6ICcxOHB4JztcclxuICAgIHRoaXMucG9zaXRpb25EcmFnUGFwZXIocmVjdC5sZWZ0LCByZWN0LnRvcCwgcmVjdC53aWR0aCwgcmVjdC5oZWlnaHQsIHJhZGl1cyk7XHJcbiAgfVxyXG5cclxuICAvKipcclxuICAgKiDnurjniYfkvY3np7vvvJrlm7rlrprlnKggMCww77yM5a696auYL+WchuinkuWPquWcqOiQveeCueWIh+aNouaXtuWGmeS4gOasoe+8jG1vdmUg5bin5Y+q5YqoIHRyYW5zZm9ybeOAglxyXG4gICAqIHRyYW5zZm9ybS1vcmlnaW4g5Zu65a6aIHRvcCBsZWZ077yMdHJhbnNsYXRlM2Qg6Lef5omL77yM5LiN6LWwIGxlZnQvdG9wIOW4g+WxgOWxnuaAp+OAglxyXG4gICAqL1xyXG4gIHByaXZhdGUgcG9zaXRpb25EcmFnUGFwZXIoeDogbnVtYmVyLCB5OiBudW1iZXIsIHc6IG51bWJlciwgaDogbnVtYmVyLCByYWRpdXM6IHN0cmluZyk6IHZvaWQge1xyXG4gICAgY29uc3QgcGFwZXIgPSB0aGlzLmRyYWdQYXBlcjtcclxuICAgIGlmICghcGFwZXIpIHJldHVybjtcclxuICAgIGNvbnN0IG0gPSB0aGlzLnBhcGVyTWV0cmljcztcclxuICAgIGlmICghbSB8fCBNYXRoLmFicyhtLncgLSB3KSA+IDEgfHwgTWF0aC5hYnMobS5oIC0gaCkgPiAxIHx8IG0ucmFkaXVzICE9PSByYWRpdXMpIHtcclxuICAgICAgcGFwZXIuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHcpfXB4YDtcclxuICAgICAgcGFwZXIuc3R5bGUuaGVpZ2h0ID0gYCR7TWF0aC5yb3VuZChoKX1weGA7XHJcbiAgICAgIHBhcGVyLnN0eWxlLmJvcmRlclJhZGl1cyA9IHJhZGl1cztcclxuICAgICAgdGhpcy5wYXBlck1ldHJpY3MgPSB7IHcsIGgsIHJhZGl1cyB9O1xyXG4gICAgfVxyXG4gICAgcGFwZXIuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZTNkKCR7TWF0aC5yb3VuZCh4KX1weCwgJHtNYXRoLnJvdW5kKHkpfXB4LCAwKWA7XHJcbiAgICB0aGlzLmRyYWdQYXBlclJlY3QgPSB7IHgsIHksIHcsIGggfTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2xlYXJEcmFnUGFwZXIoKTogdm9pZCB7XHJcbiAgICB0aGlzLmRyYWdQYXBlcj8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmRyYWdQYXBlciA9IG51bGw7XHJcbiAgICB0aGlzLmRyYWdQYXBlclJlY3QgPSBudWxsO1xyXG4gICAgdGhpcy5wYXBlck1ldHJpY3MgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBmYWRlRHJhZ1BhcGVyKCk6IHZvaWQge1xyXG4gICAgY29uc3QgcGFwZXIgPSB0aGlzLmRyYWdQYXBlcjtcclxuICAgIGlmICghcGFwZXIpIHJldHVybjtcclxuICAgIHRoaXMuZHJhZ1BhcGVyID0gbnVsbDtcclxuICAgIGlmICh0aGlzLnBsdWdpbi5lZmZlY3RpdmVNb3Rpb24gPT09ICdvZmYnKSB7XHJcbiAgICAgIHBhcGVyLnJlbW92ZSgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBwYXBlci5zdHlsZS50cmFuc2l0aW9uID0gJ29wYWNpdHkgdmFyKC0tYnpobS1kdXItMSwgMTIwbXMpIGVhc2UnO1xyXG4gICAgcGFwZXIuc3R5bGUub3BhY2l0eSA9ICcwJztcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHBhcGVyLnJlbW92ZSgpLCAzMjApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhc3luYyBvbkRyYWdFbmQoZTogUG9pbnRlckV2ZW50KTogUHJvbWlzZTx2b2lkPiB7XHJcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcclxuICAgIHRoaXMuZHJhZyA9IG51bGw7XHJcbiAgICBpZiAoIXN0KSByZXR1cm47XHJcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xyXG4gICAgY29uc3QgZW5kWCA9IGUuY2xpZW50WDtcclxuICAgIGNvbnN0IGVuZFkgPSBlLmNsaWVudFk7XHJcbiAgICB0aGlzLmNsZWFyR2hvc3QoKTtcclxuICAgIHRoaXMuY2xlYXJCbGFua0hpbnQoKTtcclxuICAgIHRoaXMuY2xlYXJab25lKCk7XHJcbiAgICBzdC5yb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmcnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZy1vdXQnLCAnYnotaG9tZS1ob3N0LS1kcmFnLWdob3N0Jyk7XHJcbiAgICBpZiAoIXN0Lm1vdmVkKSB7XHJcbiAgICAgIHRoaXMuY2xlYXJEcmFnUGFwZXIoKTtcclxuICAgICAgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcclxuICAgIH1cclxuICAgIGlmIChzdC5mcm9tQ29tcGFjdCkgdGhpcy5zdXBwcmVzc0NsaWNrVW50aWwgPSBEYXRlLm5vdygpICsgMzUwO1xyXG4gICAgaWYgKHN0LmZyb21GbG9hdCkge1xyXG4gICAgICBjb25zdCBwYXBlciA9IHRoaXMuZHJhZ1BhcGVyUmVjdDtcclxuICAgICAgaWYgKHpvbmUpIHtcclxuICAgICAgICAvLyDnurjniYflt7Lnu4/mm7/nm67moIfljaDlpb3kvY3vvIznm7TmjqXplb/lh7rnnJ/pnaLmnb/vvIznurjniYfmt6Hlh7rvvIjljp/lnosgZGVtbyDnmoTokL3lnLDvvIlcclxuICAgICAgICBhd2FpdCB0aGlzLm1pZ3JhdGUoem9uZS5raW5kLCB0cnVlKTtcclxuICAgICAgICB0aGlzLm1hcmtHcmlwSGludERvbmUoKTtcclxuICAgICAgICB0aGlzLmZhZGVEcmFnUGFwZXIoKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xyXG4gICAgICBpZiAocGFwZXIpIHtcclxuICAgICAgICBjb25zdCB4ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVyV2lkdGggLSA4MCwgcGFwZXIueCkpO1xyXG4gICAgICAgIGNvbnN0IHkgPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJIZWlnaHQgLSA2MCwgcGFwZXIueSkpO1xyXG4gICAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcclxuICAgICAgICB0aGlzLmFwcGx5RmxvYXRQb3Moc3Qucm9vdCwgdGhpcy5mbG9hdFBvcyk7XHJcbiAgICAgIH1cclxuICAgICAgdGhpcy5wZXJzaXN0KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmICghem9uZSkge1xyXG4gICAgICAvLyDnvKnnlaXlvaLmgIHvvJrlj6rmnInnnJ/mraPmi5blh7rop6blj5HniakgMjRweCDku6XkuIrjgIHokL3liLDnqbrnmb3lpITmiY3ovazmta7nqpfvvJvlkKbliJnkv53mjIHljp/lvaLmgIHlubbovbvmj5DnpLpcclxuICAgICAgaWYgKHRoaXMub3V0c2lkZVNvdXJjZUF0KHN0LCBlbmRYLCBlbmRZKSA+PSAyNCkge1xyXG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XHJcbiAgICAgICAgdGhpcy5tYXJrR3JpcEhpbnREb25lKCk7XHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgbmV3IE5vdGljZSgn5bey5L+d5oyB5Y6f5b2i5oCB77ya5ouW5L2P6Z2i5p2/77yM5YGc5Yiw5bqV5qCP44CB5L6n5qCP562J6JC954K5Jyk7XHJcbiAgICAgIH1cclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgYXdhaXQgdGhpcy5taWdyYXRlKHpvbmUua2luZCk7XHJcbiAgICB0aGlzLm1hcmtHcmlwSGludERvbmUoKTtcclxuICB9XHJcblxyXG4gIC8qKiDmnb7miYvngrnnprvop6blj5Hniannn6nlvaLnmoTot53nprvvvIjkuI7mi5bliqjkuK3lkIzkuIDlj6PlvoTvvIkgKi9cclxuICBwcml2YXRlIG91dHNpZGVTb3VyY2VBdChzdDogTm9uTnVsbGFibGU8SG9zdE1hbmFnZXJbJ2RyYWcnXT4sIHg6IG51bWJlciwgeTogbnVtYmVyKTogbnVtYmVyIHtcclxuICAgIGNvbnN0IHIgPSBzdC5zb3VyY2VSZWN0O1xyXG4gICAgaWYgKCFyKSByZXR1cm4gTWF0aC5oeXBvdCh4IC0gc3Quc3RhcnRYLCB5IC0gc3Quc3RhcnRZKTtcclxuICAgIGNvbnN0IG94ID0geCA8IHIubGVmdCA/IHIubGVmdCAtIHggOiB4ID4gci5yaWdodCA/IHggLSByLnJpZ2h0IDogMDtcclxuICAgIGNvbnN0IG95ID0geSA8IHIudG9wID8gci50b3AgLSB5IDogeSA+IHIuYm90dG9tID8geSAtIHIuYm90dG9tIDogMDtcclxuICAgIHJldHVybiBNYXRoLmh5cG90KG94LCBveSk7XHJcbiAgfVxyXG5cclxuICAvKiog56m655m95aSE55qE44CM5rWu56qXIMK3IOadvuaJi+OAjeiQveeCueiDtuWbiu+8muWPquWcqOe8qeeVpeW9ouaAgeaLluWHuuinpuWPkeeJqeWQjuWHuueOsCAqL1xyXG4gIHByaXZhdGUgc2hvd0JsYW5rSGludCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuYmxhbmtIaW50RWw/LmlzQ29ubmVjdGVkKSB7XHJcbiAgICAgIHRoaXMucG9zaXRpb25IaW50RWwodGhpcy5ibGFua0hpbnRFbCwgeCwgeSk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGhpbnQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIGhpbnQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1oaW50IGJ6LWhvbWUtYmxhbmstaGludCc7XHJcbiAgICBoaW50LmFwcGVuZENoaWxkKHRoaXMuZHJvcFBpbGwoJ2Zsb2F0JywgZmFsc2UsIGZhbHNlKSk7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGhpbnQpO1xyXG4gICAgdGhpcy5ibGFua0hpbnRFbCA9IGhpbnQ7XHJcbiAgICB0aGlzLnBvc2l0aW9uSGludEVsKGhpbnQsIHgsIHkpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjbGVhckJsYW5rSGludCgpOiB2b2lkIHtcclxuICAgIHRoaXMuYmxhbmtIaW50RWw/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5ibGFua0hpbnRFbCA9IG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHBvc2l0aW9uSGludEVsKGVsOiBIVE1MRWxlbWVudCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIGVsLnN0eWxlLmxlZnQgPSBgJHt4fXB4YDtcclxuICAgIGVsLnN0eWxlLnRvcCA9IGAke3kgLSAzNH1weGA7XHJcbiAgICBlbC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC01MCUsIC0xMDAlKSc7XHJcbiAgfVxyXG5cclxuICAvKiog6LW35omL6YeP5LiA5qyh5ZCE6JC954K555+p5b2i5LiO6KeG5Y+j5bC65a+477ybcmVzaXplIOaXtue8k+WtmOWkseaViO+8jG1vdmUg5bin5LiN5YaN6YCQ5qyhIGdldEJvdW5kaW5nQ2xpZW50UmVjdCAqL1xyXG4gIHByaXZhdGUgZW5zdXJlRHJhZ1JlY3RzKCk6IE5vbk51bGxhYmxlPEhvc3RNYW5hZ2VyWydkcmFnUmVjdHMnXT4ge1xyXG4gICAgaWYgKHRoaXMuZHJhZ1JlY3RzKSByZXR1cm4gdGhpcy5kcmFnUmVjdHM7XHJcbiAgICBjb25zdCBxID0gKHNlbDogc3RyaW5nKTogSFRNTEVsZW1lbnQgfCBudWxsID0+IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3Ioc2VsKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XHJcbiAgICBjb25zdCByZWN0T2YgPSAoZWw6IEhUTUxFbGVtZW50IHwgbnVsbCk6IERPTVJlY3QgfCBudWxsID0+IHtcclxuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xyXG4gICAgICBjb25zdCByID0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcbiAgICAgIGlmIChyLndpZHRoIDwgMiB8fCByLmhlaWdodCA8IDIpIHJldHVybiBudWxsO1xyXG4gICAgICByZXR1cm4gcjtcclxuICAgIH07XHJcbiAgICB0aGlzLmRyYWdSZWN0cyA9IHtcclxuICAgICAgdnc6IHdpbmRvdy5pbm5lcldpZHRoLFxyXG4gICAgICB2aDogd2luZG93LmlubmVySGVpZ2h0LFxyXG4gICAgICBzdGF0dXM6IHJlY3RPZihxKCcuc3RhdHVzLWJhcicpKSxcclxuICAgICAgbGVmdDogcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLWxlZnQtc3BsaXQnKSksXHJcbiAgICAgIHJpZ2h0OiByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtcmlnaHQtc3BsaXQnKSksXHJcbiAgICAgIGxlZnRQYW5lOiByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCAud29ya3NwYWNlLXRhYi1jb250YWluZXInKSksXHJcbiAgICAgIHJpZ2h0UGFuZTogcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJpZ2h0LXNwbGl0IC53b3Jrc3BhY2UtdGFiLWNvbnRhaW5lcicpKSxcclxuICAgICAgcmliYm9uOiByZWN0T2YocSgnLndvcmtzcGFjZS1yaWJib24ubW9kLWxlZnQnKSksXHJcbiAgICAgIHRhYmJhcjogcmVjdE9mKHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJvb3QgLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpKVxyXG4gICAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpLFxyXG4gICAgfTtcclxuICAgIHJldHVybiB0aGlzLmRyYWdSZWN0cztcclxuICB9XHJcblxyXG4gIC8qKiDmi5bliqjokL3ngrnliKTlrprvvIjmjInnvJPlrZjlj6/op4HljLrln5/vvIzkuI3pnaAgZWxlbWVudEZyb21Qb2ludO+8mua1rueql+iHqui6q+S8muaMoeS9j+aMh+mSiO+8iSAqL1xyXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XHJcbiAgICBjb25zdCBjID0gdGhpcy5lbnN1cmVEcmFnUmVjdHMoKTtcclxuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XHJcblxyXG4gICAgaWYgKHdpdGhpbihjLnN0YXR1cykpIHJldHVybiB7IGtpbmQ6ICdzdGF0dXNiYXInLCByZWN0OiBjLnN0YXR1cyEgfTtcclxuXHJcbiAgICAvLyDnqpflj6PmnIDpobbovrkgPSDngbXliqjlspvvvIjlhYjkuo7moIfnrb7mnaHvvJrmoIfnrb7mnaHkuZ/otLTnnYDpobbovrnvvIlcclxuICAgIGlmICh5IDw9IDQpIHJldHVybiB7IGtpbmQ6ICdpc2xhbmQnIH07XHJcblxyXG4gICAgY29uc3QgbGVmdE9wZW4gPSAhIWMubGVmdCAmJiBjLmxlZnQud2lkdGggPiA0MDtcclxuICAgIGNvbnN0IHJpZ2h0T3BlbiA9ICEhYy5yaWdodCAmJiBjLnJpZ2h0LndpZHRoID4gNDA7XHJcblxyXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XHJcbiAgICBpZiAoeCA8PSA2ICYmICFsZWZ0T3BlbikgcmV0dXJuIHsga2luZDogJ2VkZ2UtbGVmdCcgfTtcclxuICAgIGlmICh4ID49IGMudncgLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xyXG5cclxuICAgIGlmICh3aXRoaW4oYy5yaWJib24pICYmIGMucmliYm9uIS53aWR0aCA+IDgpIHJldHVybiB7IGtpbmQ6ICdyaWJib24nLCByZWN0OiBjLnJpYmJvbiEgfTtcclxuXHJcbiAgICAvLyDokL3ngrnlr7npvZDkvqfmoI/lj6/mlL7pnaLmnb/nmoTpgqPlnZfvvIjmoIfnrb7mnaHku6XkuIvjgIHnirbmgIHmoI/ku6XkuIrvvInvvIzlkozljp/lnosgZHog55qEIDM2LjggLyAyNi44IOWQjOWPo+W+hFxyXG4gICAgaWYgKHdpdGhpbihjLmxlZnRQYW5lKSAmJiBsZWZ0T3BlbikgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBjLmxlZnRQYW5lISB9O1xyXG4gICAgaWYgKHdpdGhpbihjLnJpZ2h0UGFuZSkgJiYgcmlnaHRPcGVuKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiBjLnJpZ2h0UGFuZSEgfTtcclxuXHJcbiAgICBpZiAod2l0aGluKGMudGFiYmFyKSkge1xyXG4gICAgICAvLyDmoIfnrb7mnaHlj7Pnq6/pgqPkuIDmrrUgPSDlj7PkuIrop5Llm77moIfljLrvvJvlhbbkvZkgPSDmoIfnrb7pobVcclxuICAgICAgaWYgKGMudGFiYmFyICYmIHggPj0gYy50YWJiYXIucmlnaHQgLSAxNDApIHJldHVybiB7IGtpbmQ6ICdoZWFkZXInLCByZWN0OiBjLnRhYmJhciB9O1xyXG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogYy50YWJiYXIgPz8gdW5kZWZpbmVkIH07XHJcbiAgICB9XHJcblxyXG4gICAgaWYgKHkgPj0gYy52aCAtIDcyKSByZXR1cm4geyBraW5kOiAnYm90dG9tJyB9O1xyXG5cclxuICAgIHJldHVybiB7IGtpbmQ6ICdmbG9hdCcgfTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2V0Wm9uZSh6b25lOiBEcm9wWm9uZSB8IG51bGwsIHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XHJcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xyXG4gICAgLy8g5oyH6ZKI5LiN5Zyo5Lu75L2V6JC954K55pe2IGhpdFRlc3Qg57uZIGZsb2F077ya6YKj5piv44CM5LiN5Yqo44CN77yM5LiN5piv5LiA56eN6JC954K5XHJcbiAgICB0aGlzLnpvbmUgPSB6b25lICYmIHpvbmUua2luZCAhPT0gJ2Zsb2F0JyA/IHpvbmUgOiBudWxsO1xyXG4gICAgaWYgKCF0aGlzLnpvbmUpIHJldHVybjtcclxuICAgIHRoaXMuY2xlYXJCbGFua0hpbnQoKTtcclxuICAgIHpvbmUgPSB0aGlzLnpvbmU7XHJcbiAgICAvLyDmlbTnqpfljovkuIDlsYLmt6HloqjvvIzokL3ngrnmiY3lg4/ku47lt6XkvZzljLrph4zmta7lh7rmnaXvvIjljp/lnosgLmRsLXdhc2jvvIlcclxuICAgIGNvbnN0IHdhc2ggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcclxuICAgIHdhc2guY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC13YXNoJztcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQod2FzaCk7XHJcbiAgICB0aGlzLmRyb3BXYXNoRWwgPSB3YXNoO1xyXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHdhc2guY2xhc3NMaXN0LmFkZCgnb24nKSk7XHJcbiAgICBpZiAoem9uZS5yZWN0KSB7XHJcbiAgICAgIGNvbnN0IHIgPSB6b25lLnJlY3Q7XHJcbiAgICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICAgIGxheWVyLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3Atem9uZSc7XHJcbiAgICAgIGxheWVyLnN0eWxlLmxlZnQgPSBgJHtyLmxlZnR9cHhgO1xyXG4gICAgICBsYXllci5zdHlsZS50b3AgPSBgJHtyLnRvcH1weGA7XHJcbiAgICAgIGxheWVyLnN0eWxlLndpZHRoID0gYCR7ci53aWR0aH1weGA7XHJcbiAgICAgIGxheWVyLnN0eWxlLmhlaWdodCA9IGAke3IuaGVpZ2h0fXB4YDtcclxuICAgICAgLy8g5L6n5qCP6JC954K56LS0552A56qX5Y+j6L6577yM5pa56KeS77yb5YW25L2Z6JC954K56Lef6Z2i5p2/5ZyG6KeSXHJcbiAgICAgIGlmICh6b25lLmtpbmQgPT09ICdsZWZ0JyB8fCB6b25lLmtpbmQgPT09ICdyaWdodCcpIGxheWVyLnN0eWxlLmJvcmRlclJhZGl1cyA9ICcwJztcclxuICAgICAgY29uc3QgZmlsbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgICBmaWxsLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtZmlsbCc7XHJcbiAgICAgIGNvbnN0IHN2ZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUygnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnLCAnc3ZnJyk7XHJcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgJ2J6LWhvbWUtZHJvcC1zdmcnKTtcclxuICAgICAgc3ZnLnNldEF0dHJpYnV0ZSgndmlld0JveCcsIGAwIDAgJHtNYXRoLm1heCgyLCBNYXRoLnJvdW5kKHIud2lkdGgpKX0gJHtNYXRoLm1heCgyLCBNYXRoLnJvdW5kKHIuaGVpZ2h0KSl9YCk7XHJcbiAgICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ3ByZXNlcnZlQXNwZWN0UmF0aW8nLCAnbm9uZScpO1xyXG4gICAgICBzdmcuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XHJcbiAgICAgIGNvbnN0IHBhdGggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJywgJ3BhdGgnKTtcclxuICAgICAgcGF0aC5zZXRBdHRyaWJ1dGUoJ2QnLCBgTTEgMSBIJHtNYXRoLm1heCgyLCBNYXRoLnJvdW5kKHIud2lkdGgpIC0gMSl9IFYke01hdGgubWF4KDIsIE1hdGgucm91bmQoci5oZWlnaHQpIC0gMSl9IEgxIFpgKTtcclxuICAgICAgc3ZnLmFwcGVuZENoaWxkKHBhdGgpO1xyXG4gICAgICBsYXllci5hcHBlbmQoZmlsbCwgc3ZnKTtcclxuICAgICAgLy8g6auY5qCP5L2N77yI5L6n5qCP77yJ5oqK6IO25ZuK5pS+5Zyo5q2j5Lit77yb5qCH562+5p2h6L+Z57G76JaE5p2h5LiN5aGe77yM6IO25ZuK6Lef552A5oyH6ZKI6LWwXHJcbiAgICAgIGNvbnN0IG5hcnJvdyA9IHIud2lkdGggPCAxMjAgfHwgci5oZWlnaHQgPCA2NDtcclxuICAgICAgaWYgKHIuaGVpZ2h0ID49IDIwMCkgbGF5ZXIuYXBwZW5kQ2hpbGQodGhpcy5kcm9wUGlsbCh6b25lLmtpbmQsIHRydWUsIG5hcnJvdykpO1xyXG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGxheWVyKTtcclxuICAgICAgdGhpcy5kcm9wRWwgPSBsYXllcjtcclxuICAgICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IGxheWVyLmNsYXNzTGlzdC5hZGQoJ29uJykpO1xyXG4gICAgfVxyXG4gICAgaWYgKCF6b25lLnJlY3QgfHwgem9uZS5yZWN0LmhlaWdodCA8IDIwMCkge1xyXG4gICAgICBjb25zdCBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XHJcbiAgICAgIGhpbnQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1oaW50JztcclxuICAgICAgY29uc3QgbmFycm93ID0gISF6b25lLnJlY3QgJiYgKHpvbmUucmVjdC53aWR0aCA8IDEyMCB8fCB6b25lLnJlY3QuaGVpZ2h0IDwgNjQpO1xyXG4gICAgICBoaW50LmFwcGVuZENoaWxkKHRoaXMuZHJvcFBpbGwoem9uZS5raW5kLCBmYWxzZSwgbmFycm93KSk7XHJcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaGludCk7XHJcbiAgICAgIHRoaXMuZHJvcEhpbnRFbCA9IGhpbnQ7XHJcbiAgICAgIHRoaXMucG9zaXRpb25IaW50KHgsIHkpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBkcm9wUGlsbChraW5kOiBIb3N0S2luZCwgY2VudGVyZWQ6IGJvb2xlYW4sIGRvdCA9IGZhbHNlKTogSFRNTEVsZW1lbnQge1xyXG4gICAgY29uc3QgcGlsbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgcGlsbC5jbGFzc05hbWUgPSBgYnotaG9tZS1kcm9wLXBpbGwke2NlbnRlcmVkID8gJyBiei1ob21lLWRyb3AtcGlsbC0tY2VudGVyJyA6ICcnfSR7ZG90ID8gJyBiei1ob21lLWRyb3AtcGlsbC0tZG90JyA6ICcnfWA7XHJcbiAgICBjb25zdCBpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgIGljLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtaWMnO1xyXG4gICAgaWMuaW5uZXJIVE1MID0gZm9ybUljb25IdG1sKGtpbmQsIGRvdCA/IDE1IDogMTQpO1xyXG4gICAgcGlsbC5hcHBlbmRDaGlsZChpYyk7XHJcbiAgICBpZiAoZG90KSByZXR1cm4gcGlsbDtcclxuICAgIGNvbnN0IHR4dCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgIHR4dC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLXR4dCc7XHJcbiAgICBjb25zdCBuYW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgbmFtZS5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLW5hbWUnO1xyXG4gICAgbmFtZS50ZXh0Q29udGVudCA9IEtJTkRfTkFNRVtraW5kXTtcclxuICAgIGNvbnN0IHN1YiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgIHN1Yi5jbGFzc05hbWUgPSAnYnotaG9tZS1kcm9wLXN1Yic7XHJcbiAgICBzdWIudGV4dENvbnRlbnQgPSAn5p2+5omL5YGc6Z2gJztcclxuICAgIHR4dC5hcHBlbmQobmFtZSwgc3ViKTtcclxuICAgIHBpbGwuYXBwZW5kQ2hpbGQodHh0KTtcclxuICAgIHJldHVybiBwaWxsO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBwb3NpdGlvbkhpbnQoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcclxuICAgIGNvbnN0IGhpbnQgPSB0aGlzLmRyb3BIaW50RWw7XHJcbiAgICBpZiAoIWhpbnQpIHJldHVybjtcclxuICAgIGNvbnN0IHpvbmUgPSB0aGlzLnpvbmU7XHJcbiAgICBpZiAoIXpvbmUpIHJldHVybjtcclxuICAgIGlmICh6b25lLmtpbmQgPT09ICdib3R0b20nKSB7XHJcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9ICc1MCUnO1xyXG4gICAgICBoaW50LnN0eWxlLnRvcCA9IGAke3dpbmRvdy5pbm5lckhlaWdodCAtIDExNn1weGA7XHJcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAtMTAwJSknO1xyXG4gICAgfSBlbHNlIGlmICh6b25lLmtpbmQgPT09ICdpc2xhbmQnKSB7XHJcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9ICc1MCUnO1xyXG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICcxNnB4JztcclxuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC01MCUsIDApJztcclxuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnZWRnZS1sZWZ0Jykge1xyXG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnMThweCc7XHJcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gJzUwJSc7XHJcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwLCAtNTAlKSc7XHJcbiAgICB9IGVsc2UgaWYgKHpvbmUua2luZCA9PT0gJ2VkZ2UtcmlnaHQnKSB7XHJcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9IGAke3dpbmRvdy5pbm5lcldpZHRoIC0gMTh9cHhgO1xyXG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICc1MCUnO1xyXG4gICAgICBoaW50LnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUoLTEwMCUsIC01MCUpJztcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9IGAke3h9cHhgO1xyXG4gICAgICBoaW50LnN0eWxlLnRvcCA9IGAke3kgLSAzNH1weGA7XHJcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAtMTAwJSknO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjbGVhclpvbmUoKTogdm9pZCB7XHJcbiAgICB0aGlzLnpvbmUgPSBudWxsO1xyXG4gICAgdGhpcy5kcm9wRWw/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5kcm9wRWwgPSBudWxsO1xyXG4gICAgdGhpcy5kcm9wV2FzaEVsPy5yZW1vdmUoKTtcclxuICAgIHRoaXMuZHJvcFdhc2hFbCA9IG51bGw7XHJcbiAgICB0aGlzLmRyb3BIaW50RWw/LnJlbW92ZSgpO1xyXG4gICAgdGhpcy5kcm9wSGludEVsID0gbnVsbDtcclxuICAgIGZvciAoY29uc3QgZWwgb2YgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLmJ6LWhvbWUtZHJvcC10YXJnZXQnKSkge1xyXG4gICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWRyb3AtdGFyZ2V0Jyk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5ouW5Yqo57q454mHL2dob3N0IOS4iueahOaWh+ahiO+8mueUqOW9k+WJjeWJr+acrOWQje+8jOe8uuecgeWbnumAgOOAjOmdouadvyDCtyDmi5bliLDokL3ngrnlgZzpnaDjgI0gKi9cclxuICBwcml2YXRlIGdob3N0TGFiZWwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IG5hbWUgPSB0aGlzLnBsdWdpbi5jb3B5TmFtZSh0aGlzLmNvcHlJZCk7XHJcbiAgICByZXR1cm4gbmFtZSAmJiBuYW1lLnRyaW0oKSAmJiBuYW1lICE9PSAn5Li76Z2i5p2/JyA/IG5hbWUgOiAn6Z2i5p2/JztcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2hvd0dob3N0KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMuZ2hvc3QpIHtcclxuICAgICAgY29uc3QgZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgICBnLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QnO1xyXG4gICAgICBjb25zdCBpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgICAgaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC1pYyc7XHJcbiAgICAgIHNldEljb24oaWMsICdsYXlvdXQtZ3JpZCcpO1xyXG4gICAgICBjb25zdCB0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xyXG4gICAgICB0LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QtdGl0bGUnO1xyXG4gICAgICB0LnRleHRDb250ZW50ID0gdGhpcy5naG9zdExhYmVsKCk7XHJcbiAgICAgIGNvbnN0IHN1YiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcclxuICAgICAgc3ViLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3Qtc3ViJztcclxuICAgICAgc3ViLnRleHRDb250ZW50ID0gJ+aLluWIsOiQveeCueWBnOmdoCc7XHJcbiAgICAgIGcuYXBwZW5kKGljLCB0LCBzdWIpO1xyXG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGcpO1xyXG4gICAgICB0aGlzLmdob3N0ID0gZztcclxuICAgIH1cclxuICAgIHRoaXMuZ2hvc3Quc3R5bGUubGVmdCA9IGAke3ggKyAxNH1weGA7XHJcbiAgICB0aGlzLmdob3N0LnN0eWxlLnRvcCA9IGAke3kgKyAxNH1weGA7XHJcbiAgICB0aGlzLmdob3N0LnN0eWxlLmRpc3BsYXkgPSAnZmxleCc7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGNsZWFyR2hvc3QoKTogdm9pZCB7XHJcbiAgICB0aGlzLmdob3N0Py5yZW1vdmUoKTtcclxuICAgIHRoaXMuZ2hvc3QgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6L+B56e7ID09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG4gIC8qKiDlj7PmoI/kuIvmi4kgLyDlj7PplK7oj5zljZXnlKjvvJrlhazlvIDnmoTlvaLmgIHov4Hnp7vlhaXlj6MgKi9cclxuICBwbGFjZShraW5kOiBIb3N0S2luZCk6IFByb21pc2U8dm9pZD4ge1xyXG4gICAgLy8g56e75Yqo56uv5rKh5pyJIHJpYmJvbi/nirbmgIHmoI/nrYnljp/nlJ/lrr/kuLvvvIzlkb3ku6TooYzliIfov4fljrvkvJrlg4/pnaLmnb/mtojlpLHvvJvokL3liLDmta7nqpdcclxuICAgIGlmIChQbGF0Zm9ybS5pc01vYmlsZSAmJiAhWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSBraW5kID0gJ2Zsb2F0JztcclxuICAgIHJldHVybiB0aGlzLm1pZ3JhdGUoa2luZCk7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFzeW5jIG1pZ3JhdGUoa2luZDogSG9zdEtpbmQsIGZyb21Ecm9wID0gZmFsc2UpOiBQcm9taXNlPHZvaWQ+IHtcclxuICAgIC8vIOWOn+WeiyBzZXRGb3JtIOWvueWQjOS4gOW9ouaAgeebtOaOpei/lOWbnu+8muS4jemHjeW7uuOAgeS4jemHjeaSreWFpeWculxyXG4gICAgaWYgKGtpbmQgPT09IHRoaXMua2luZCAmJiB0aGlzLmlzVmlzaWJsZSgpKSByZXR1cm47XHJcbiAgICAvLyDnvKnnlaXlvaLmgIHvvIjotLTovrkv5bqV5qCPL+Wym++8ieayoeacieWPr+ingemdouadv++8jHJvb3Qg5Y+v6IO96L+Y5LiN5a2Y5Zyo77yb5YWI6YCg5Ye65p2l5YaN5pCsXHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcclxuICAgIGlmICghcm9vdCkgcmV0dXJuO1xyXG4gICAgY29uc3Qgb3duZXIgPSB0aGlzLm93bmVyT2Yocm9vdCk7XHJcbiAgICBjb25zdCBvbGRQYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XHJcbiAgICBjb25zdCBvbGRSZWN0ID0gb3duZXIgJiYgb2xkUGFuZWwgPyBvbGRQYW5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSA6IG51bGw7XHJcbiAgICBjb25zdCBvbGRSYWRpdXMgPSBvbGRQYW5lbCA/IGdldENvbXB1dGVkU3R5bGUob2xkUGFuZWwpLmJvcmRlclJhZGl1cyA6ICcxOHB4JztcclxuICAgIGNvbnN0IG9sZExlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xyXG4gICAgc3dpdGNoIChraW5kKSB7XHJcbiAgICAgIGNhc2UgJ2xlZnQnOlxyXG4gICAgICBjYXNlICdyaWdodCc6XHJcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuU2lkZShraW5kKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAndGFiJzpcclxuICAgICAgICBhd2FpdCB0aGlzLm9wZW5UYWIoKTtcclxuICAgICAgICBicmVhaztcclxuICAgICAgY2FzZSAnYm90dG9tJzpcclxuICAgICAgICB0aGlzLm1vdW50Qm90dG9tKCk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XHJcbiAgICAgICAgdGhpcy5tb3VudElzbGFuZCgpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxyXG4gICAgICAgIHRoaXMubW91bnRFZGdlKCdsZWZ0Jyk7XHJcbiAgICAgICAgYnJlYWs7XHJcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxyXG4gICAgICAgIHRoaXMubW91bnRFZGdlKCdyaWdodCcpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdyaWJib24nOlxyXG4gICAgICAgIHRoaXMubW91bnRSaWJib25FbnRyeSgpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxyXG4gICAgICAgIHRoaXMubW91bnRTdGF0dXNiYXJFbnRyeSgpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBjYXNlICdoZWFkZXInOlxyXG4gICAgICAgIHRoaXMubW91bnRIZWFkZXJFbnRyeSgpO1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICBkZWZhdWx0OlxyXG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XHJcbiAgICB9XHJcbiAgICAvLyDnvKnnlaXlvaLmgIHnmoTlhaXlnLrliqjlnKjop6blj5HnianmnKzouqvvvIhkb2NrUmlzZSAvIGlzbGFuZERyb3AgLyByYWlsSW4gLyBzcG90UHVsc2XvvInvvIxcclxuICAgIC8vIOmdouadv+S4juW8ueWxguiHquW3seS4jeWBmuS9jeenu+KAlOKAlOS4juWOn+Wei+S4gOiHtOOAglxyXG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nIHx8IGtpbmQgPT09ICdpc2xhbmQnIHx8IGtpbmQgPT09ICdlZGdlLWxlZnQnIHx8IGtpbmQgPT09ICdlZGdlLXJpZ2h0J1xyXG4gICAgICB8fCBraW5kID09PSAncmliYm9uJyB8fCBraW5kID09PSAnc3RhdHVzYmFyJyB8fCBraW5kID09PSAnaGVhZGVyJykge1xyXG4gICAgICB0aGlzLmVudGVyKGtpbmQpO1xyXG4gICAgfVxyXG4gICAgLy8g5YaF5a655bey57uP5oyC5Yiw5paw5a6/5Li75ZCO5YaN5YWz5pen55qE5Y6f55Sf6aG177yab25DbG9zZSDph4wgY29udGFpbnMocm9vdCkg5Li65YGH77yMXHJcbiAgICAvLyDkuI3kvJrmiorliJrmkKzotbDnmoTpnaLmnb/lj4jmlLblm57lr4TlrZjmir3lsYnjgIJcclxuICAgIGNvbnN0IG5vd0xlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xyXG4gICAgaWYgKG9sZExlYWYgJiYgb2xkTGVhZiAhPT0gbm93TGVhZikgb2xkTGVhZi5kZXRhY2goKTtcclxuICAgIGNvbnN0IG5ld1BhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcclxuICAgIGlmICghZnJvbURyb3AgJiYgb2xkUmVjdCAmJiBvbGRSZWN0LndpZHRoID4gMCAmJiBuZXdQYW5lbCkgdGhpcy5wbGF5TW9ycGgob2xkUmVjdCwgb2xkUmFkaXVzLCBuZXdQYW5lbCwga2luZCk7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmjaLlvaLmgIHliqjmlYjvvJrnurjniYcgKyDlvq7np7vlhaXlnLogPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgcHJpdmF0ZSBwbGF5TW9ycGgoZnJvbTogRE9NUmVjdCwgcmFkaXVzOiBzdHJpbmcsIHBhbmVsOiBIVE1MRWxlbWVudCwga2luZDogSG9zdEtpbmQpOiB2b2lkIHtcclxuICAgIGNvbnN0IHRva2VuID0gKyt0aGlzLm1vcnBoVG9rZW47XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcclxuICAgIC8vIOebtOaOpeaJk+W8gOaXtuaMguS4iueahOWFpeWcuuWKqOeUu+avlCAtLXJldmVhbCDmm7TlhbfkvZPvvIzlhYjmkZjmjonvvIzlkKbliJnlvq7np7vkuI3kvJrmkq3mlL5cclxuICAgIGlmIChyb290KSB7XHJcbiAgICAgIGZvciAoY29uc3QgY2xzIG9mIEFycmF5LmZyb20ocm9vdC5jbGFzc0xpc3QpKSB7XHJcbiAgICAgICAgaWYgKGNscy5zdGFydHNXaXRoKCdiei1ob21lLWhvc3QtLWVudGVyLScpKSByb290LmNsYXNzTGlzdC5yZW1vdmUoY2xzKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG4gICAgcGFuZWwuY2xhc3NMaXN0LmFkZCgnYnpobS1wYW5lbC0td2FpdGluZycpO1xyXG4gICAgLy8g5YeP5bCR5Yqo5pWI77ya5LiN57q454mH44CB5LiN5L2N56e777yM55u05o6l5Lqu5Ye655uu5qCH6Z2i5p2/XHJcbiAgICBpZiAodGhpcy5wbHVnaW4uZWZmZWN0aXZlTW90aW9uID09PSAnb2ZmJykge1xyXG4gICAgICBwYW5lbC5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXBhbmVsLS13YWl0aW5nJyk7XHJcbiAgICAgIHRoaXMucmV2ZWFsUGFuZWwocGFuZWwsIGtpbmQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCB0byA9IHBhbmVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG4gICAgaWYgKHRvLndpZHRoIDwgMiB8fCB0by5oZWlnaHQgPCAyKSB7XHJcbiAgICAgIHBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6aG0tcGFuZWwtLXdhaXRpbmcnKTtcclxuICAgICAgdGhpcy5yZXZlYWxQYW5lbChwYW5lbCwga2luZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIHRoaXMubW9ycGhFbD8ucmVtb3ZlKCk7XHJcbiAgICBjb25zdCBnaG9zdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgZ2hvc3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtbW90aW9uLWdob3N0JztcclxuICAgIC8vIOe6uOeJh+WbuuWumiAwLDDvvIzlrr3pq5jlj5YgZnJvbSDlsLrlr7jvvJvlj6rliqjnlLsgdHJhbnNmb3JtOiB0cmFuc2xhdGUgKyBzY2FsZe+8jG9yaWdpbiDlt6bkuIpcclxuICAgIGdob3N0LnN0eWxlLmxlZnQgPSAnMHB4JztcclxuICAgIGdob3N0LnN0eWxlLnRvcCA9ICcwcHgnO1xyXG4gICAgZ2hvc3Quc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKGZyb20ud2lkdGgpfXB4YDtcclxuICAgIGdob3N0LnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoZnJvbS5oZWlnaHQpfXB4YDtcclxuICAgIGdob3N0LnN0eWxlLnRyYW5zZm9ybU9yaWdpbiA9ICd0b3AgbGVmdCc7XHJcbiAgICBnaG9zdC5zdHlsZS5ib3JkZXJSYWRpdXMgPSByYWRpdXM7XHJcbiAgICBnaG9zdC5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWdyaXBcIj48L3NwYW4+PHNwYW4gY2xhc3M9XCJiei1ob21lLW1nLWJyYW5kXCI+JHticmFuZEh0bWwoMTgpfTwvc3Bhbj5gXHJcbiAgICAgICsgYDxzcGFuIGNsYXNzPVwiYnotaG9tZS1tZy1sYWJlbFwiPiR7dGhpcy5naG9zdExhYmVsKCl9PC9zcGFuPmA7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGdob3N0KTtcclxuICAgIHRoaXMubW9ycGhFbCA9IGdob3N0O1xyXG5cclxuICAgIGNvbnN0IHRvUmFkaXVzID0gZ2V0Q29tcHV0ZWRTdHlsZShwYW5lbCkuYm9yZGVyUmFkaXVzO1xyXG4gICAgY29uc3Qgc3ggPSBmcm9tLndpZHRoID4gMCA/IHRvLndpZHRoIC8gZnJvbS53aWR0aCA6IDE7XHJcbiAgICBjb25zdCBzeSA9IGZyb20uaGVpZ2h0ID4gMCA/IHRvLmhlaWdodCAvIGZyb20uaGVpZ2h0IDogMTtcclxuICAgIC8vIOWchuinkuS4jei/myB0cmFuc2Zvcm0v5biD5bGA5Yqo55S777ya5Lqk57q454mH6Ieq6Lqr55qE5ZyG6KeS6L+H5rih77yM5LiO57q454mH5Yqo55S75bm26KGMXHJcbiAgICBnaG9zdC5zdHlsZS50cmFuc2l0aW9uID0gJ2JvcmRlci1yYWRpdXMgdmFyKC0tYnpobS1kdXItMywgMzIwbXMpIHZhcigtLWJ6aG0tZWFzZS1vdXQsIGN1YmljLWJlemllciguMjIsLjgsLjI0LDEpKSc7XHJcbiAgICBnaG9zdC5zdHlsZS5ib3JkZXJSYWRpdXMgPSB0b1JhZGl1cztcclxuICAgIGdob3N0LnN0eWxlLndpbGxDaGFuZ2UgPSAndHJhbnNmb3JtJztcclxuICAgIGNvbnN0IGR1cmF0aW9uID0gdGhpcy5wbHVnaW4uZWZmZWN0aXZlTW90aW9uID09PSAnbGl0ZScgPyAyMDAgOiAzMjA7XHJcbiAgICBjb25zdCBhID0gZ2hvc3QuYW5pbWF0ZShbXHJcbiAgICAgIHsgdHJhbnNmb3JtOiBgdHJhbnNsYXRlKCR7ZnJvbS5sZWZ0fXB4LCAke2Zyb20udG9wfXB4KSBzY2FsZSgxLCAxKWAgfSxcclxuICAgICAgeyB0cmFuc2Zvcm06IGB0cmFuc2xhdGUoJHt0by5sZWZ0fXB4LCAke3RvLnRvcH1weCkgc2NhbGUoJHtzeH0sICR7c3l9KWAgfSxcclxuICAgIF0sIHsgZHVyYXRpb24sIGVhc2luZzogJ2N1YmljLWJlemllciguMjIsLjgsLjI0LDEpJywgZmlsbDogJ2ZvcndhcmRzJyB9KTtcclxuICAgIGxldCBsYW5kZWQgPSBmYWxzZTtcclxuICAgIGNvbnN0IGxhbmQgPSAoKTogdm9pZCA9PiB7XHJcbiAgICAgIGlmIChsYW5kZWQgfHwgdG9rZW4gIT09IHRoaXMubW9ycGhUb2tlbikgcmV0dXJuO1xyXG4gICAgICBsYW5kZWQgPSB0cnVlO1xyXG4gICAgICBnaG9zdC5zdHlsZS53aWxsQ2hhbmdlID0gJyc7XHJcbiAgICAgIGdob3N0LnJlbW92ZSgpO1xyXG4gICAgICBpZiAodGhpcy5tb3JwaEVsID09PSBnaG9zdCkgdGhpcy5tb3JwaEVsID0gbnVsbDtcclxuICAgICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0td2FpdGluZycpO1xyXG4gICAgICB0aGlzLnJldmVhbFBhbmVsKHBhbmVsLCBraW5kKTtcclxuICAgIH07XHJcbiAgICBhLm9uZmluaXNoID0gbGFuZDtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KGxhbmQsIGR1cmF0aW9uICsgMzgwKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmV2ZWFsUGFuZWwocGFuZWw6IEhUTUxFbGVtZW50LCBraW5kOiBIb3N0S2luZCk6IHZvaWQge1xyXG4gICAgcGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1wYW5lbC0td2FpdGluZycpO1xyXG4gICAgLy8g5YeP5bCR5Yqo5pWI77ya5Y+q5Lqu5Ye65p2l77yM5LiN5YGa5pa55ZCR5b6u56e7XHJcbiAgICBpZiAodGhpcy5wbHVnaW4uZWZmZWN0aXZlTW90aW9uID09PSAnb2ZmJykgcmV0dXJuO1xyXG4gICAgY29uc3QgZGlyOiBSZWNvcmQ8c3RyaW5nLCBbbnVtYmVyLCBudW1iZXJdPiA9IHtcclxuICAgICAgbGVmdDogWy02LCAwXSwgcmlnaHQ6IFs2LCAwXSwgdGFiOiBbMCwgOF0sIGJvdHRvbTogWzAsIDhdLCBpc2xhbmQ6IFswLCAtOF0sXHJcbiAgICAgICdlZGdlLWxlZnQnOiBbLTYsIDBdLCAnZWRnZS1yaWdodCc6IFs2LCAwXSwgcmliYm9uOiBbLTYsIDBdLCBzdGF0dXNiYXI6IFswLCA4XSwgaGVhZGVyOiBbMCwgLThdLCBmbG9hdDogWzAsIDhdLFxyXG4gICAgfTtcclxuICAgIGNvbnN0IGQgPSBkaXJba2luZF0gfHwgWzAsIDhdO1xyXG4gICAgcGFuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0tcngnLCBgJHtkWzBdfXB4YCk7XHJcbiAgICBwYW5lbC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1yeScsIGAke2RbMV19cHhgKTtcclxuICAgIHBhbmVsLmNsYXNzTGlzdC5hZGQoJ2J6aG0tcGFuZWwtLXJldmVhbCcpO1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICBwYW5lbC5jbGFzc0xpc3QucmVtb3ZlKCdiemhtLXBhbmVsLS1yZXZlYWwnKTtcclxuICAgICAgcGFuZWwuc3R5bGUucmVtb3ZlUHJvcGVydHkoJy0tcngnKTtcclxuICAgICAgcGFuZWwuc3R5bGUucmVtb3ZlUHJvcGVydHkoJy0tcnknKTtcclxuICAgIH0sIDM0MCk7XHJcbiAgfVxyXG5cclxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmjIHkuYXljJYgPT09PT09PT09PT09PT09PT09PT0gKi9cclxuXHJcbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcclxuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XHJcbiAgICAgIGNvbnN0IGRhdGE6IEhvc3REYXRhID0geyBraW5kOiB0aGlzLmtpbmQsIGZsb2F0OiB0aGlzLmZsb2F0UG9zLCBmbG9hdFNpemU6IHRoaXMuZmxvYXRTaXplIH07XHJcbiAgICAgIHRoaXMucGx1Z2luLnBhdGNoQ29weSh0aGlzLmNvcHlJZCwgZGF0YSk7XHJcbiAgICB9LCAyNTApO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWIhyB0YWIg5pe25oqK44CM5Y+z5LiK6KeS5Zu+5qCH44CN6KGl5Yiw5paw55qE5r+A5rS76KeG5Zu+ICovXHJcbiAgb25BY3RpdmVMZWFmQ2hhbmdlKCk6IHZvaWQge1xyXG4gICAgaWYgKHRoaXMua2luZCA9PT0gJ2hlYWRlcicpIHRoaXMuaW5zdGFsbEhlYWRlckFjdGlvbigpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOWIoOmZpOaVtOS7veWJr+acrO+8muWFiOWFs+aOieWug+iHquW3seeahOWOn+eUn+mhte+8jOWGjeaRmOWuv+S4uyAqL1xyXG4gIGRlc3Ryb3koKTogdm9pZCB7XHJcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcclxuICAgICAgbGVhZi5kZXRhY2goKTtcclxuICAgIH1cclxuICAgIHRoaXMuZGlzcG9zZSgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaPkuS7tuWNuOi9ve+8muaRmOaOieaJgOacieiHque7mOWuv+S4uyAqL1xyXG4gIGRpc3Bvc2UoKTogdm9pZCB7XHJcbiAgICB0aGlzLmRpc3Bvc2VkID0gdHJ1ZTtcclxuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkge1xyXG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcclxuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xyXG4gICAgfVxyXG4gICAgaWYgKHRoaXMuZ3JpcEhpbnRUaW1lcikgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmdyaXBIaW50VGltZXIpO1xyXG4gICAgaWYgKHRoaXMucG9wTGVhdmVUaW1lcikgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnBvcExlYXZlVGltZXIpO1xyXG4gICAgaWYgKHRoaXMuZHJhZ1JhZikgY2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5kcmFnUmFmKTtcclxuICAgIHRoaXMucmVtb3ZlRXNjKCk7XHJcbiAgICBpZiAodGhpcy5yZXNpemVIYW5kbGVyKSB7XHJcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xyXG4gICAgICB0aGlzLnJlc2l6ZUhhbmRsZXIgPSBudWxsO1xyXG4gICAgfVxyXG4gICAgZm9yIChjb25zdCBlbCBvZiB0aGlzLnRhYkhlYWRlcnMpIHRhYkd1YXJkT3duZXJzLmRlbGV0ZShlbCk7XHJcbiAgICB0aGlzLnRhYkhlYWRlcnMuY2xlYXIoKTtcclxuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlcj8uZGlzY29ubmVjdCgpO1xyXG4gICAgdGhpcy5mbG9hdFJlc2l6ZU9ic2VydmVyID0gbnVsbDtcclxuICAgIHRoaXMubW9ycGhUb2tlbiArPSAxO1xyXG4gICAgdGhpcy5tb3JwaEVsPy5yZW1vdmUoKTtcclxuICAgIHRoaXMubW9ycGhFbCA9IG51bGw7XHJcbiAgICB0aGlzLmhpZGVQb3AoKTtcclxuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xyXG4gICAgdGhpcy5jbGVhckRyYWdQYXBlcigpO1xyXG4gICAgdGhpcy5jbGVhclpvbmUoKTtcclxuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcclxuICAgIHRoaXMuZmxvYXRMYXllcj8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBudWxsO1xyXG4gICAgdGhpcy5zaGVsZj8ucmVtb3ZlKCk7XHJcbiAgICB0aGlzLnNoZWxmID0gbnVsbDtcclxuICAgIHRoaXMucGFuZWwuZGVzdHJveSgpO1xyXG4gIH1cclxufVxyXG4iLCAiLyoqXG4gKiDpppbpobXnmoTljp/nlJ/op4blm77vvIjkvqfmoI/pobUgLyDmoIfnrb7pobXlrr/kuLvnmoTovb3kvZPvvInjgIJcbiAqIOinhuWbvuacrOi6q+S4jea4suafk+WGheWuue+8muWGheWuueague+8iC5iei1ob21lLWhvc3TvvInnlLHlrr/kuLvnrqHnkIblmajmkKzov5vmnaXvvIzop4blm77lj6rmj5DkvpvlrrnlmajjgIJcbiAqXG4gKiDmr4/kuKrpnaLmnb/lia/mnKzkuIDkuKrni6znq4vnmoQgdmlldyB0eXBl77yM6L+Z5qC35aSa5Lu96Z2i5p2/5Y+v5Lul5ZCM5pe25YGc5Zyo5L6n5qCPL+agh+etvumhtemHjO+8jFxuICogZGV0YWNoIOaXtuS5n+WPquWKqOiHquW3semCo+S4gOS7veOAglxuICovXG5pbXBvcnQgeyBJdGVtVmlldywgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgSG9zdE1hbmFnZXIgfSBmcm9tICcuL2hvc3QnO1xuXG5leHBvcnQgY29uc3QgSE9NRV9WSUVXX1BSRUZJWCA9ICdiei1ob21lLXZpZXcnO1xuLyoqIOS4u+WJr+acrOayv+eUqOaXpyB2aWV3IHR5cGXvvIzljYfnuqflkI7kvqfmoI/ph4zljp/mnInnmoTlhaXlj6PpobXkuI3kvJrlj5jmiJDnqbrop4blm74gKi9cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfVFlQRSA9IEhPTUVfVklFV19QUkVGSVg7XG5cbmV4cG9ydCBmdW5jdGlvbiBob21lVmlld1R5cGUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gY29weUlkID09PSAnbWFpbicgPyBIT01FX1ZJRVdfVFlQRSA6IGAke0hPTUVfVklFV19QUkVGSVh9LSR7Y29weUlkfWA7XG59XG5cbmV4cG9ydCBjbGFzcyBIb21lVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBIb3N0TWFuYWdlcjtcbiAgcHJpdmF0ZSB2aWV3VHlwZTogc3RyaW5nO1xuICBwcml2YXRlIHRpdGxlT2Y6ICgpID0+IHN0cmluZztcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBtYW5hZ2VyOiBIb3N0TWFuYWdlciwgdmlld1R5cGU6IHN0cmluZywgdGl0bGVPZjogKCkgPT4gc3RyaW5nKSB7XG4gICAgc3VwZXIobGVhZik7XG4gICAgdGhpcy5tYW5hZ2VyID0gbWFuYWdlcjtcbiAgICB0aGlzLnZpZXdUeXBlID0gdmlld1R5cGU7XG4gICAgdGhpcy50aXRsZU9mID0gdGl0bGVPZjtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMudmlld1R5cGU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnRpdGxlT2YoKTtcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xheW91dC1ncmlkJztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS12aWV3LWNvbnRlbnQnKTtcbiAgICAvLyBPYnNpZGlhbiDlj6rnu5nlhoXnva7op4blm77mjIIgZGF0YS10eXBl77yb6Ieq5bex6KGl5LiK77yM5qC35byP5LiO5aSW6YOo6ISa5pys5omN6K6k5b6X5Ye66L+Z5piv6aaW6aG1XG4gICAgdGhpcy5jb250ZW50RWwuY2xvc2VzdCgnLndvcmtzcGFjZS1sZWFmLWNvbnRlbnQnKT8uc2V0QXR0cmlidXRlKCdkYXRhLXR5cGUnLCB0aGlzLnZpZXdUeXBlKTtcbiAgICB0aGlzLm1hbmFnZXIuYXR0YWNoVG9WaWV3KHRoaXMpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1hbmFnZXIuZGV0YWNoRnJvbVZpZXcodGhpcyk7XG4gIH1cbn1cbiIsICIvKipcclxuICog57q45oSf5by55bGC77ya5re75Yqg5YWl5Y+jIC8g6K6+572u44CCXHJcbiAqXHJcbiAqIOS4jee7p+aJvyBPYnNpZGlhbiDljp/nlJ8gTW9kYWwg55qE5aSW5aOz77ya5bGC5oyC5ZyoIGJvZHnvvIzmoLflvI/lhajpg6jotbAgYnpobS1tZGwtKu+8jFxyXG4gKiDov5nmoLfovrnmoYbjgIHpmLTlvbHjgIHpl7Tot53miY3og73lkowgZGVzaWduL2Zvcm1zLXByb3RvdHlwZS5odG1sIOWvuem9kOOAglxyXG4gKi9cclxuaW1wb3J0IHsgQXBwLCBOb3RpY2UsIFRGaWxlLCBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xyXG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi9tYWluJztcclxuaW1wb3J0IHsgYnJhbmRIdG1sLCBlbnRyeUdseXBoSHRtbCwgaWNvbkh0bWwgfSBmcm9tICcuL3BhbmVsJztcclxuaW1wb3J0IHsgQ09NUEFOSU9OUywgQ09NUEFOSU9OX0NPTE9SIH0gZnJvbSAnLi9jb21wYW5pb25zJztcclxuaW1wb3J0IHsgQ29uZmlybU1vZGFsIH0gZnJvbSAnLi9jb25maXJtLW1vZGFsJztcclxuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcclxuaW1wb3J0IHtcclxuICBpbmZlclRhcmdldEtpbmQsXHJcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXHJcbiAgbmFtZUZyb21QYXRoLFxyXG4gIHRhcmdldE9mLFxyXG59IGZyb20gJy4vdGFyZ2V0cyc7XHJcblxyXG50eXBlIFNvdXJjZUlkID0gJ2FsbCcgfCAnYnonIHwgJ3BsdWdpbicgfCAnY29tbWFuZCcgfCAnbm90ZScgfCAnZmlsZScgfCAnbGluaycgfCAnc2NyaXB0JztcclxudHlwZSBBZGRLaW5kID0gRXhjbHVkZTxTb3VyY2VJZCwgJ2FsbCc+O1xyXG5cclxuaW50ZXJmYWNlIEFkZENhbmRpZGF0ZSB7XHJcbiAga2V5OiBzdHJpbmc7XHJcbiAgc291cmNlOiBBZGRLaW5kO1xyXG4gIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcclxuICBuYW1lOiBzdHJpbmc7XHJcbiAgY29sb3I6IHN0cmluZztcclxuICBpY29uOiBzdHJpbmc7XHJcbiAgLyoqIOesrOS6jOihjO+8muadpea6kCAvIOi3r+W+hCAvIOWRveS7pCBpZCAqL1xyXG4gIHNvdXJjZVRleHQ6IHN0cmluZztcclxuICAvKiog6KGM5bC+6KGM5Li66K+05piOICovXHJcbiAgbWV0YTogc3RyaW5nO1xyXG4gIHRhZzogc3RyaW5nO1xyXG4gIGRlc2M/OiBzdHJpbmc7XHJcbiAgY29tbWFuZD86IHN0cmluZztcclxuICBwYXRoPzogc3RyaW5nO1xyXG4gIHVybD86IHN0cmluZztcclxufVxyXG5cclxuaW50ZXJmYWNlIEFkZEdyb3VwIHtcclxuICBpZDogQWRkS2luZDtcclxuICBuOiBzdHJpbmc7XHJcbiAgc3ViOiBzdHJpbmc7XHJcbn1cclxuXHJcbmNvbnN0IEtJTkRfVUk6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHsgaWNvbjogc3RyaW5nOyBjb2xvcjogc3RyaW5nOyB0YWc6IHN0cmluZzsgbWV0YTogc3RyaW5nIH0+ID0ge1xyXG4gIGNvbW1hbmQ6IHsgaWNvbjogJ2NvbW1hbmQnLCBjb2xvcjogJyM2RTU2Q0YnLCB0YWc6ICflkb3ku6QnLCBtZXRhOiAn5omn6KGM5ZG95LukJyB9LFxyXG4gIG5vdGU6IHsgaWNvbjogJ2ZpbGUnLCBjb2xvcjogJyNCMDdBNEEnLCB0YWc6ICdNYXJrZG93bicsIG1ldGE6ICfmiZPlvIDnrJTorrAnIH0sXHJcbiAgZmlsZTogeyBpY29uOiAnZmlsZScsIGNvbG9yOiAnIzZCN0E4RicsIHRhZzogJ+aWh+S7ticsIG1ldGE6ICfpu5jorqTmiZPlvIAnIH0sXHJcbiAgaW1hZ2U6IHsgaWNvbjogJ2ltYWdlJywgY29sb3I6ICcjM0Q3QkQ2JywgdGFnOiAn5Zu+54mHJywgbWV0YTogJ+mihOiniCcgfSxcclxuICB2aWRlbzogeyBpY29uOiAnZmlsbScsIGNvbG9yOiAnI0Q5OEExRicsIHRhZzogJ+inhumikScsIG1ldGE6ICflhoXltYzmkq3mlL4nIH0sXHJcbiAgYXVkaW86IHsgaWNvbjogJ2ZpbG0nLCBjb2xvcjogJyMzRDdCRDYnLCB0YWc6ICfpn7PpopEnLCBtZXRhOiAn5pKt5pS+JyB9LFxyXG4gIGxpbms6IHsgaWNvbjogJ2xpbmsnLCBjb2xvcjogJyMyRjlFNUYnLCB0YWc6ICfpk77mjqUnLCBtZXRhOiAn5rWP6KeI5Zmo5omT5byAJyB9LFxyXG4gIHNjcmlwdDogeyBpY29uOiAndGVybWluYWwnLCBjb2xvcjogJyNDMjQxMEMnLCB0YWc6ICfohJrmnKwnLCBtZXRhOiAn6L+Q6KGM5YmN56Gu6K6kJyB9LFxyXG59O1xyXG5cclxuY29uc3QgS0lORFM6IEFycmF5PHsgaWQ6IFNvdXJjZUlkOyBuOiBzdHJpbmc7IGk6IHN0cmluZyB9PiA9IFtcclxuICB7IGlkOiAnYWxsJywgbjogJ+WFqOmDqCcsIGk6ICdsYXlvdXQnIH0sXHJcbiAgeyBpZDogJ2J6JywgbjogJ0JaIOezu+WIlycsIGk6ICdib29rJyB9LFxyXG4gIHsgaWQ6ICdwbHVnaW4nLCBuOiAn5o+S5Lu2JywgaTogJ3BsdWdpbicgfSxcclxuICB7IGlkOiAnY29tbWFuZCcsIG46ICflkb3ku6QnLCBpOiAnY29tbWFuZCcgfSxcclxuICB7IGlkOiAnbm90ZScsIG46ICfnrJTorrAnLCBpOiAnZmlsZScgfSxcclxuICB7IGlkOiAnZmlsZScsIG46ICfmlofku7YnLCBpOiAnZmlsZScgfSxcclxuICB7IGlkOiAnbGluaycsIG46ICfpk77mjqUnLCBpOiAnbGluaycgfSxcclxuICB7IGlkOiAnc2NyaXB0JywgbjogJ+iEmuacrCcsIGk6ICd0ZXJtaW5hbCcgfSxcclxuXTtcclxuXHJcbi8qKiDkuI7ljp/lnovjgIzlhajpg6jjgI3pppblsY/pobrluo/kuIDoh7TvvJrlkb3ku6Qg4oaSIOeslOiusCDihpIg5paH5Lu2IOKGkiDpk77mjqUg4oaSIOiEmuacrCDihpIgQlog4oaSIOaPkuS7tiAqL1xyXG5jb25zdCBHUk9VUFM6IEFkZEdyb3VwW10gPSBbXHJcbiAgeyBpZDogJ2NvbW1hbmQnLCBuOiAn5ZG95LukJywgc3ViOiAn5qC45b+DIC8g5o+S5Lu2JyB9LFxyXG4gIHsgaWQ6ICdub3RlJywgbjogJ+eslOiusCcsIHN1YjogJ01hcmtkb3duJyB9LFxyXG4gIHsgaWQ6ICdmaWxlJywgbjogJ+aWh+S7ticsIHN1YjogJ+S7u+aEj+agvOW8jycgfSxcclxuICB7IGlkOiAnbGluaycsIG46ICfpk77mjqUnLCBzdWI6ICdodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG8nIH0sXHJcbiAgeyBpZDogJ3NjcmlwdCcsIG46ICfohJrmnKwnLCBzdWI6ICfov5DooYzliY3noa7orqQnIH0sXHJcbiAgeyBpZDogJ2J6JywgbjogJ0JaIOezu+WIlycsIHN1YjogJ+WGhee9ricgfSxcclxuICB7IGlkOiAncGx1Z2luJywgbjogJ+aPkuS7ticsIHN1YjogJ+W3suazqOWGjOWRveS7pCcgfSxcclxuXTtcclxuXHJcbmNvbnN0IEJaX0lDT046IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgJ2J6LXJlYWRlcic6ICdib29rJyxcclxuICAnYnotcmV2aWV3JzogJ3JlcGVhdCcsXHJcbiAgJ2J6LWJpbGwnOiAnd2FsbGV0JyxcclxufTtcclxuXHJcbmNvbnN0IEJaX0NPTE9SOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gICdiei1yZWFkZXInOiAnIzhBNkEzQScsXHJcbiAgJ2J6LXJldmlldyc6ICcjNkU1NkNGJyxcclxuICAnYnotYmlsbCc6ICcjMkY5RTVGJyxcclxufTtcclxuXHJcbmNvbnN0IFNQTElUX0tFWSA9ICdiei1ob21lLXBhbmVsLXNwbGl0JztcclxuXHJcbmZ1bmN0aW9uIGVzY2FwZUh0bWwoczogdW5rbm93bik6IHN0cmluZyB7XHJcbiAgcmV0dXJuIFN0cmluZyhzID8/ICcnKVxyXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcclxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcclxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7JylcclxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcclxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xyXG59XHJcblxyXG5mdW5jdGlvbiBzd2F0Y2goY29sb3I6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgcmV0dXJuIGBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlSHRtbChjb2xvcil9O2JhY2tncm91bmQ6Y29sb3ItbWl4KGluIHNyZ2IsICR7ZXNjYXBlSHRtbChjb2xvcil9IDEyJSwgdHJhbnNwYXJlbnQpXCJgO1xyXG59XHJcblxyXG4vKipcclxuICog5Y+q6LSf6LSj57q45oSf5bGC5pys6Lqr77yb5LiA5Liq6Z2i5p2/5Ymv5pys5LiA5Liq5a6e5L6L44CCXHJcbiAqIGFkZC9zZXR0aW5ncyDlhbHnlKjlkIzkuIDkuKogbGF5ZXLvvIzmnaXlm57liIfmjaLml7bkv53nlZnjgIzov5Tlm57kuIrkuIDlsYLjgI3jgIJcclxuICovXHJcbmV4cG9ydCBjbGFzcyBQYXBlck92ZXJsYXkge1xyXG4gIHByaXZhdGUgYXBwOiBBcHA7XHJcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcclxuICBwcml2YXRlIGNvcHlJZDogc3RyaW5nO1xyXG4gIHByaXZhdGUgbGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBtb2RlOiAnYWRkJyB8ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIHJldHVyblRvOiAnYWRkJyB8ICdzZXR0aW5ncycgfCBudWxsID0gbnVsbDtcclxuICBwcml2YXRlIGFkZEtpbmQ6IFNvdXJjZUlkID0gJ2FsbCc7XHJcbiAgcHJpdmF0ZSBhZGRRdWVyeSA9ICcnO1xyXG4gIHByaXZhdGUgc2V0VGFiID0gJ2dlbmVyYWwnO1xyXG4gIHByaXZhdGUgc2V0dGluZ3NTY3JvbGwgPSAwO1xyXG4gIHByaXZhdGUgYWRkUmVzdWx0c1Njcm9sbCA9IDA7XHJcbiAgcHJpdmF0ZSBvbkxheWVyQ2xpY2sgPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVDbGljayhlKTtcclxuICBwcml2YXRlIG9uTGF5ZXJJbnB1dCA9IChlOiBFdmVudCk6IHZvaWQgPT4gdGhpcy5oYW5kbGVJbnB1dChlKTtcclxuICBwcml2YXRlIG9uTGF5ZXJDaGFuZ2UgPSAoZTogRXZlbnQpOiB2b2lkID0+IHRoaXMuaGFuZGxlQ2hhbmdlKGUpO1xyXG4gIHByaXZhdGUgb25MYXllcktleSA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB0aGlzLmhhbmRsZUtleShlKTtcclxuICBwcml2YXRlIG9uTGF5ZXJQb2ludGVyRG93biA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHRoaXMuc3RhcnRFbnRyeURyYWcoZSk7XHJcbiAgcHJpdmF0ZSBvbkRyYWdNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5tb3ZlRW50cnlEcmFnKGUpO1xyXG4gIHByaXZhdGUgb25EcmFnVXAgPSAoKTogdm9pZCA9PiB0aGlzLmVuZEVudHJ5RHJhZygpO1xyXG4gIHByaXZhdGUgZHJhZ0VudHJ5OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xyXG4gIHByaXZhdGUgZHJhZ0xpc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XHJcbiAgcHJpdmF0ZSBsYXN0QWRkZWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xyXG4gIC8qKiDmiZPlvIDlvLnlsYLliY3nmoTop6blj5HlhYPntKDvvJrlhbPpl63lkI7miornhKbngrnov5jlm57pnaLmnb/vvIzkuI3orqnnhKbngrnokL3lnKjog4zmma8gT2JzaWRpYW4gKi9cclxuICBwcml2YXRlIHRyaWdnZXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuXHJcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZykge1xyXG4gICAgdGhpcy5hcHAgPSBhcHA7XHJcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcclxuICAgIHRoaXMuY29weUlkID0gY29weUlkO1xyXG4gIH1cclxuXHJcbiAgb3BlbkFkZChiYWNrOiAnc2V0dGluZ3MnIHwgbnVsbCA9IG51bGwsIG9wdHM6IHsgcXVpZXQ/OiBib29sZWFuIH0gPSB7fSk6IHZvaWQge1xyXG4gICAgdGhpcy5yZXR1cm5UbyA9IGJhY2s7XHJcbiAgICB0aGlzLm1vZGUgPSAnYWRkJztcclxuICAgIHRoaXMuYWRkS2luZCA9ICdhbGwnO1xyXG4gICAgdGhpcy5hZGRRdWVyeSA9ICcnO1xyXG4gICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gMDtcclxuICAgIHRoaXMubW91bnQodGhpcy5hZGRIVE1MKCksIG9wdHMpO1xyXG4gICAgdGhpcy5mb2N1c0FkZFNlYXJjaCgpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOaWh+S7tuiPnOWNlSAvIOW9k+WJjeeslOiusO+8muebtOaOpeW4puedgOi3r+W+hOaJk+W8gO+8jOiQveWcqOOAjOiHquWumuS5ieOAjemCo+S4gOihjCAqL1xyXG4gIG9wZW5BZGRGb3JQYXRoKHBhdGg6IHN0cmluZywgYmFjazogJ3NldHRpbmdzJyB8IG51bGwgPSBudWxsLCBvcHRzOiB7IHF1aWV0PzogYm9vbGVhbiB9ID0ge30pOiB2b2lkIHtcclxuICAgIHRoaXMucmV0dXJuVG8gPSBiYWNrO1xyXG4gICAgdGhpcy5tb2RlID0gJ2FkZCc7XHJcbiAgICB0aGlzLmFkZEtpbmQgPSAnYWxsJztcclxuICAgIHRoaXMuYWRkUXVlcnkgPSBwYXRoO1xyXG4gICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gMDtcclxuICAgIHRoaXMubW91bnQodGhpcy5hZGRIVE1MKCksIG9wdHMpO1xyXG4gICAgdGhpcy5mb2N1c0FkZFNlYXJjaCgpO1xyXG4gIH1cclxuXHJcbiAgb3BlblNldHRpbmdzKHRhYiA9ICdnZW5lcmFsJywgYmFjazogJ2FkZCcgfCBudWxsID0gbnVsbCwgb3B0czogeyBxdWlldD86IGJvb2xlYW4gfSA9IHt9KTogdm9pZCB7XHJcbiAgICB0aGlzLnJldHVyblRvID0gYmFjaztcclxuICAgIHRoaXMubW9kZSA9ICdzZXR0aW5ncyc7XHJcbiAgICB0aGlzLnNldFRhYiA9IHRhYjtcclxuICAgIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSAwO1xyXG4gICAgdGhpcy5tb3VudCh0aGlzLnNldHRpbmdzSFRNTCgpLCBvcHRzKTtcclxuICB9XHJcblxyXG4gIC8qKiDpnaLmnb/plIDmr4EgLyDmj5Lku7bljbjovb3vvJrlj6rmlLblsYLvvIzkuI3lho3mjInjgIzov5Tlm57kuIrkuIDlsYLjgI3ot7Plm57ljrsgKi9cclxuICBkaXNwb3NlKCk6IHZvaWQge1xyXG4gICAgdGhpcy5yZXR1cm5UbyA9IG51bGw7XHJcbiAgICB0aGlzLnRyaWdnZXJFbCA9IG51bGw7XHJcbiAgICB0aGlzLmRlc3Ryb3lMYXllcigpO1xyXG4gIH1cclxuXHJcbiAgY2xvc2UoKTogdm9pZCB7XHJcbiAgICBjb25zdCBiYWNrID0gdGhpcy5yZXR1cm5UbztcclxuICAgIHRoaXMuZGVzdHJveUxheWVyKCk7XHJcbiAgICB0aGlzLnJlc3RvcmVUcmlnZ2VyRm9jdXMoKTtcclxuICAgIC8vIGFkZCDihpQgc2V0dGluZ3Mg5p2l5Zue5bGe5LqO5pW056qX5o2i77ya5aSN55So5bGC5aSW5aOz77yM6Lez6L+H5YWl5Zy65Yqo55S7XHJcbiAgICBpZiAoYmFjayA9PT0gJ3NldHRpbmdzJykgdGhpcy5vcGVuU2V0dGluZ3MoJ2dlbmVyYWwnLCBudWxsLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gICAgZWxzZSBpZiAoYmFjayA9PT0gJ2FkZCcpIHRoaXMub3BlbkFkZChudWxsLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlsYIgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIG1vdW50KGh0bWw6IHN0cmluZywgb3B0czogeyBxdWlldD86IGJvb2xlYW4gfSA9IHt9KTogdm9pZCB7XHJcbiAgICBjb25zdCBtb2RlID0gdGhpcy5tb2RlO1xyXG4gICAgdGhpcy5kZXN0cm95TGF5ZXIoKTtcclxuICAgIHRoaXMubW9kZSA9IG1vZGU7XHJcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xyXG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6aG0tbWRsLWxheWVyJztcclxuICAgIGlmIChvcHRzLnF1aWV0KSBsYXllci5jbGFzc0xpc3QuYWRkKCdiemhtLWlzLXF1aWV0Jyk7XHJcbiAgICBsYXllci5zZXRBdHRyaWJ1dGUoJ2RhdGEtYnpobS1tZGwnLCB0aGlzLm1vZGUgfHwgJycpO1xyXG4gICAgbGF5ZXIuaW5uZXJIVE1MID0gaHRtbDtcclxuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xyXG4gICAgdGhpcy5sYXllciA9IGxheWVyO1xyXG4gICAgbGF5ZXIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLm9uTGF5ZXJDbGljayk7XHJcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIHRoaXMub25MYXllcklucHV0KTtcclxuICAgIGxheWVyLmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsIHRoaXMub25MYXllckNoYW5nZSk7XHJcbiAgICBsYXllci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHRoaXMub25MYXllclBvaW50ZXJEb3duKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uTGF5ZXJLZXksIHRydWUpO1xyXG4gICAgdGhpcy5oeWRyYXRlSWNvbnMobGF5ZXIpO1xyXG4gICAgdGhpcy5jYXB0dXJlVHJpZ2dlcigpO1xyXG4gICAgdGhpcy5mb2N1c09uT3BlbigpO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBkZXN0cm95TGF5ZXIoKTogdm9pZCB7XHJcbiAgICB0aGlzLmNhbmNlbEVudHJ5RHJhZygpO1xyXG4gICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICB0aGlzLmxheWVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcy5vbkxheWVyQ2xpY2spO1xyXG4gICAgdGhpcy5sYXllci5yZW1vdmVFdmVudExpc3RlbmVyKCdpbnB1dCcsIHRoaXMub25MYXllcklucHV0KTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgdGhpcy5vbkxheWVyQ2hhbmdlKTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLm9uTGF5ZXJQb2ludGVyRG93bik7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbkxheWVyS2V5LCB0cnVlKTtcclxuICAgIHRoaXMubGF5ZXIucmVtb3ZlKCk7XHJcbiAgICB0aGlzLmxheWVyID0gbnVsbDtcclxuICAgIHRoaXMubW9kZSA9IG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGh5ZHJhdGVJY29ucyhyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xyXG4gICAgZm9yIChjb25zdCBzbG90IG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYnotbHVjaWRlXScpKSkge1xyXG4gICAgICBzZXRJY29uKHNsb3QsIHNsb3QuZGF0YXNldC5iekx1Y2lkZSB8fCAnYm94Jyk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGZvY3VzQWRkU2VhcmNoKCk6IHZvaWQge1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICB0aGlzLmxheWVyPy5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCdbZGF0YS1hZGQtc2VhcmNoXScpPy5mb2N1cygpO1xyXG4gICAgfSwgMCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOeEpueCue+8mumZt+mYsSAvIOi/mOWOnyAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgc3RhdGljIEZPQ1VTQUJMRSA9ICdidXR0b246bm90KFtkaXNhYmxlZF0pLCBpbnB1dDpub3QoW2Rpc2FibGVkXSk6bm90KFt0eXBlPVwiaGlkZGVuXCJdKSwgc2VsZWN0LCB0ZXh0YXJlYSwgW2hyZWZdLCBbdGFiaW5kZXhdOm5vdChbdGFiaW5kZXg9XCItMVwiXSknO1xyXG5cclxuICBwcml2YXRlIGZvY3VzYWJsZUluTGF5ZXIoKTogSFRNTEVsZW1lbnRbXSB7XHJcbiAgICBpZiAoIXRoaXMubGF5ZXIpIHJldHVybiBbXTtcclxuICAgIHJldHVybiBBcnJheS5mcm9tKHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oUGFwZXJPdmVybGF5LkZPQ1VTQUJMRSkpXHJcbiAgICAgIC5maWx0ZXIoKGVsKSA9PiBlbCA9PT0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudCB8fCBlbC5vZmZzZXRQYXJlbnQgIT09IG51bGwpO1xyXG4gIH1cclxuXHJcbiAgLyoqIOiusOW9leaJk+W8gOW8ueWxguaXtueahOeEpueCueWFg+e0oO+8jOWFs+mXreWQjui/mOWbnuWOu++8m+aLv+S4jeWIsOWwseWbnumdouadv+aguSAqL1xyXG4gIHByaXZhdGUgY2FwdHVyZVRyaWdnZXIoKTogdm9pZCB7XHJcbiAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcclxuICAgIHRoaXMudHJpZ2dlckVsID0gYWN0aXZlICYmIGFjdGl2ZSAhPT0gZG9jdW1lbnQuYm9keSAmJiB0eXBlb2YgYWN0aXZlLmZvY3VzID09PSAnZnVuY3Rpb24nID8gYWN0aXZlIDogbnVsbDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgcmVzdG9yZVRyaWdnZXJGb2N1cygpOiB2b2lkIHtcclxuICAgIGNvbnN0IHRyaWdnZXIgPSB0aGlzLnRyaWdnZXJFbDtcclxuICAgIHRoaXMudHJpZ2dlckVsID0gbnVsbDtcclxuICAgIGlmICh0cmlnZ2VyICYmIHRyaWdnZXIuaXNDb25uZWN0ZWQpIHtcclxuICAgICAgdHJpZ2dlci5mb2N1cygpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCByb290ID0gdGhpcy5wbHVnaW4uY29waWVzLmdldCh0aGlzLmNvcHlJZCk/LnBhbmVsLmdldCgpO1xyXG4gICAgY29uc3QgYnRuID0gcm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldHRpbmdzLW9wZW5dLCBbZGF0YS1hZGRdJyk7XHJcbiAgICAoYnRuID8/IHJvb3QpPy5mb2N1cz8uKCk7XHJcbiAgfVxyXG5cclxuICAvKiog6aaW54Sm77ya5re75Yqg6JC95pCc57Si5qGG77yb6K6+572u6JC956ys5LiA5Liq5a+86Iiq5qCH562+77yM6YG/5YWN55u05o6l5YGc5Zyo5aS06KGM5YWz6Zet6ZKu5LiKICovXHJcbiAgcHJpdmF0ZSBmb2N1c09uT3BlbigpOiB2b2lkIHtcclxuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcclxuICAgICAgaWYgKCF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdhZGQnKSB7XHJcbiAgICAgICAgdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCdbZGF0YS1hZGQtc2VhcmNoXScpPy5mb2N1cygpO1xyXG4gICAgICAgIHJldHVybjtcclxuICAgICAgfVxyXG4gICAgICBjb25zdCBmaXJzdCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC10YWJdJykgPz8gdGhpcy5mb2N1c2FibGVJbkxheWVyKClbMF07XHJcbiAgICAgIGZpcnN0Py5mb2N1cygpO1xyXG4gICAgfSwgMCk7XHJcbiAgfVxyXG5cclxuICAvKiog6YeN57uY5YmN6K6w5LiL5b2T5YmN5o6n5Lu2IGtlee+8jOmHjee7mOWQjuaMiSBrZXkg5oqK54Sm54K56L+Y5Yiw5ZCM5LiA5Liq5o6n5Lu2ICovXHJcbiAgcHJpdmF0ZSBjYXB0dXJlRm9jdXNLZXkoKTogc3RyaW5nIHwgbnVsbCB7XHJcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgaWYgKCFlbCB8fCAhdGhpcy5sYXllcj8uY29udGFpbnMoZWwpKSByZXR1cm4gbnVsbDtcclxuICAgIGNvbnN0IHRvZ2dsZSA9IGVsLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtdG9nZ2xlXScpO1xyXG4gICAgaWYgKHRvZ2dsZT8uZGF0YXNldC5zZXRUb2dnbGUpIHJldHVybiBgdDoke3RvZ2dsZS5kYXRhc2V0LnNldFRvZ2dsZX1gO1xyXG4gICAgY29uc3Qgc2VnID0gZWwuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLXNldC1zZWddJyk7XHJcbiAgICBpZiAoc2VnPy5kYXRhc2V0LnNldFNlZykgcmV0dXJuIGBzOiR7c2VnLmRhdGFzZXQuc2V0U2VnfToke3NlZy5kYXRhc2V0LnZhbHVlIHx8ICcnfWA7XHJcbiAgICBjb25zdCB0YWIgPSBlbC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXRhYl0nKTtcclxuICAgIGlmICh0YWI/LmRhdGFzZXQuc2V0VGFiKSByZXR1cm4gYHRhYjoke3RhYi5kYXRhc2V0LnNldFRhYn1gO1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIHJlc3RvcmVGb2N1cyhrZXk6IHN0cmluZyB8IG51bGwpOiB2b2lkIHtcclxuICAgIGlmICgha2V5IHx8ICF0aGlzLmxheWVyKSByZXR1cm47XHJcbiAgICBjb25zdCBzZXAgPSBrZXkuaW5kZXhPZignOicpO1xyXG4gICAgY29uc3Qga2luZCA9IGtleS5zbGljZSgwLCBzZXApO1xyXG4gICAgY29uc3QgcmVzdCA9IGtleS5zbGljZShzZXAgKyAxKTtcclxuICAgIGxldCBlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcclxuICAgIGlmIChraW5kID09PSAndCcpIHtcclxuICAgICAgZWwgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3IoYFtkYXRhLXNldC10b2dnbGU9XCIke3RoaXMuY3NzRXNjYXBlKHJlc3QpfVwiXWApO1xyXG4gICAgfSBlbHNlIGlmIChraW5kID09PSAncycpIHtcclxuICAgICAgY29uc3QgY2kgPSByZXN0LmluZGV4T2YoJzonKTtcclxuICAgICAgY29uc3QgayA9IHJlc3Quc2xpY2UoMCwgY2kpO1xyXG4gICAgICBjb25zdCB2ID0gcmVzdC5zbGljZShjaSArIDEpO1xyXG4gICAgICBlbCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcihgW2RhdGEtc2V0LXNlZz1cIiR7dGhpcy5jc3NFc2NhcGUoayl9XCJdW2RhdGEtdmFsdWU9XCIke3RoaXMuY3NzRXNjYXBlKHYpfVwiXWApO1xyXG4gICAgfSBlbHNlIGlmIChraW5kID09PSAndGFiJykge1xyXG4gICAgICBlbCA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcihgW2RhdGEtc2V0LXRhYj1cIiR7dGhpcy5jc3NFc2NhcGUocmVzdCl9XCJdYCk7XHJcbiAgICB9XHJcbiAgICBlbD8uZm9jdXMoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY3NzRXNjYXBlKHM6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gdHlwZW9mIENTUyAhPT0gJ3VuZGVmaW5lZCcgJiYgQ1NTLmVzY2FwZSA/IENTUy5lc2NhcGUocykgOiBzLnJlcGxhY2UoL1wiL2csICdcXFxcXCInKTtcclxuICB9XHJcblxyXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5o6S5bqPIC0tLS0tLS0tLS0tLS0tLS0gKi9cclxuXHJcbiAgLyoqIOaMieS9j+iuvue9rumhteWFpeWPo+ihjOeahOaKk+aJi+aLluWKqO+8muWPquaUuSBET00g6aG65bqP77yM5p2+5omL5omN6JC955uY77yM5YiX6KGo5LiN6YeN55S744CB5rua5Yqo5L2N572u5LiN5YqoICovXHJcbiAgcHJpdmF0ZSBzdGFydEVudHJ5RHJhZyhlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xyXG4gICAgY29uc3QgZ3JpcCA9IChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCcuYnpobS1zZXQtZ3JpcCcpO1xyXG4gICAgaWYgKCFncmlwKSByZXR1cm47XHJcbiAgICBjb25zdCByb3cgPSBncmlwLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtZW50cnknKTtcclxuICAgIGNvbnN0IGxpc3QgPSByb3c/LnBhcmVudEVsZW1lbnQ7XHJcbiAgICBpZiAoIXJvdyB8fCAhbGlzdCkgcmV0dXJuO1xyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG4gICAgdGhpcy5jYW5jZWxFbnRyeURyYWcoKTtcclxuICAgIHRoaXMuZHJhZ0VudHJ5ID0gcm93O1xyXG4gICAgdGhpcy5kcmFnTGlzdCA9IGxpc3Q7XHJcbiAgICByb3cuY2xhc3NMaXN0LmFkZCgnYnpobS1zZXQtZW50cnktLWRyYWcnKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vbkRyYWdNb3ZlKTtcclxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25EcmFnVXApO1xyXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25EcmFnVXApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBtb3ZlRW50cnlEcmFnKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm93ID0gdGhpcy5kcmFnRW50cnk7XHJcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5kcmFnTGlzdDtcclxuICAgIGlmICghcm93IHx8ICFsaXN0KSByZXR1cm47XHJcbiAgICBjb25zdCBoaXQgPSBkb2N1bWVudC5lbGVtZW50RnJvbVBvaW50KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcclxuICAgIGNvbnN0IG92ZXIgPSBoaXQ/LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtZW50cnknKSA/PyBudWxsO1xyXG4gICAgaWYgKG92ZXIgJiYgb3ZlciAhPT0gcm93ICYmIG92ZXIucGFyZW50RWxlbWVudCA9PT0gbGlzdCkge1xyXG4gICAgICBjb25zdCByZWN0ID0gb3Zlci5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgICAgbGlzdC5pbnNlcnRCZWZvcmUocm93LCBlLmNsaWVudFkgPCByZWN0LnRvcCArIHJlY3QuaGVpZ2h0IC8gMiA/IG92ZXIgOiBvdmVyLm5leHRTaWJsaW5nKTtcclxuICAgIH1cclxuICAgIC8vIOaLluWIsOWIl+ihqOS4iuS4i+i+uee8mOaXtuiHquW3sea7mu+8jOmVv+WIl+ihqOS4jeeUqOWFiOadvuaJi+WGjea7mlxyXG4gICAgY29uc3QgYm94ID0gbGlzdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuICAgIGlmIChlLmNsaWVudFkgPCBib3gudG9wICsgMjgpIGxpc3Quc2Nyb2xsVG9wIC09IDEyO1xyXG4gICAgZWxzZSBpZiAoZS5jbGllbnRZID4gYm94LmJvdHRvbSAtIDI4KSBsaXN0LnNjcm9sbFRvcCArPSAxMjtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZW5kRW50cnlEcmFnKCk6IHZvaWQge1xyXG4gICAgY29uc3Qgcm93ID0gdGhpcy5kcmFnRW50cnk7XHJcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5kcmFnTGlzdDtcclxuICAgIGlmIChyb3cgJiYgbGlzdCkge1xyXG4gICAgICBjb25zdCBpZHMgPSBBcnJheS5mcm9tKGxpc3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXNldC1lbnRyeScpKVxyXG4gICAgICAgIC5tYXAoKGVsKSA9PiBlbC5kYXRhc2V0LmVudHJ5SWQgfHwgJycpXHJcbiAgICAgICAgLmZpbHRlcihCb29sZWFuKTtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0RW50cnlPcmRlcihpZHMpO1xyXG4gICAgfVxyXG4gICAgdGhpcy5jYW5jZWxFbnRyeURyYWcoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2FuY2VsRW50cnlEcmFnKCk6IHZvaWQge1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uRHJhZ01vdmUpO1xyXG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgdGhpcy5vbkRyYWdVcCk7XHJcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgdGhpcy5vbkRyYWdVcCk7XHJcbiAgICB0aGlzLmRyYWdFbnRyeT8uY2xhc3NMaXN0LnJlbW92ZSgnYnpobS1zZXQtZW50cnktLWRyYWcnKTtcclxuICAgIHRoaXMuZHJhZ0VudHJ5ID0gbnVsbDtcclxuICAgIHRoaXMuZHJhZ0xpc3QgPSBudWxsO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmt7vliqAgLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIGFkZEhUTUwoKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWNhcmQgYnpobS1tZGwtY2FyZC0tYWRkXCIgcm9sZT1cImRpYWxvZ1wiIGFyaWEtbW9kYWw9XCJ0cnVlXCIgYXJpYS1sYWJlbD1cIua3u+WKoOS7u+S9leS4nOilv1wiPlxyXG4gICAgICAke3RoaXMubW9kYWxIZWFkKCflhaXlj6MgwrcgQU5ZVEhJTkcnLCAn5re75Yqg5Lu75L2V5Lic6KW/JywgJ+aPkuS7tuOAgeWRveS7pOOAgeeslOiusOOAgeaWh+S7tuOAgemTvuaOpeOAgeiEmuacrO+8jOmDveiDveWPmOaIkOS4gOmhteWFpeWPo+OAgua1t+e6s+eZvuW3ne+8jOacieWuueS5g+Wkp+OAgicpfVxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtc2hlbGxcIj5cclxuICAgICAgICA8YXNpZGUgY2xhc3M9XCJiemhtLWFkZC1zaWRlXCI+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtc2lkZS1oZWFkXCI+5p2l5rqQPC9kaXY+XHJcbiAgICAgICAgICAke0tJTkRTLm1hcCgoaykgPT4gdGhpcy5hZGRLaW5kSFRNTChrKSkuam9pbignJyl9XHJcbiAgICAgICAgPC9hc2lkZT5cclxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cImJ6aG0tYWRkLXBhbmVcIj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC1zZWFyY2hcIj4ke2ljb25IdG1sKCdzZWFyY2gnLCAxNCl9PGlucHV0IGRhdGEtYWRkLXNlYXJjaCB0eXBlPVwic2VhcmNoXCIgdmFsdWU9XCIke2VzY2FwZUh0bWwodGhpcy5hZGRRdWVyeSl9XCIgcGxhY2Vob2xkZXI9XCLmkJzlkb3ku6TjgIHnrJTorrDjgIHmlofku7bvvIzmiJbnspjotLTpk77mjqUgLyDot6/lvoTigKZcIiBhcmlhLWxhYmVsPVwi5pCc57Si5oiW57KY6LS06ZO+5o6l44CB6Lev5b6EXCIgYXV0b2ZvY3VzPjwvZGl2PlxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLXJlc3VsdHNcIj4ke3RoaXMuYWRkUmVzdWx0c0hUTUwoKX08L2Rpdj5cclxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWFkZC1hZGRlZFwiPlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtYWRkZWQtaGVhZFwiPjxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj7lt7Lmt7vliqA8L3NwYW4+PHNwYW4gY2xhc3M9XCJiemhtLWFkZC1jbnRcIj48c3BhbiBkYXRhLWFkZGVkLWNvdW50PiR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofTwvc3Bhbj4g5LiqPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtb3Blbi1zZXR0aW5ncz1cImVudHJpZXNcIj7nrqHnkIY8L2J1dHRvbj48L2Rpdj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tYWRkLWNoaXBzXCI+JHt0aGlzLmFkZENoaXBzSFRNTCgpfTwvZGl2PlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPC9zZWN0aW9uPlxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWZvb3RcIj48c3Bhbj7mi5blhaXmlofku7bkuZ/lj6/ku6Ugwrcg5Y+q5a2Y5oyH6ZKI77yM5LiN5pCs5YaF5a65IMK3IOiEmuacrOi/kOihjOWJjeehruiupDwvc3Bhbj5cclxuICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tbWRsLWJ0biBiemhtLW1kbC1idG4tLXByaW1hcnlcIiBkYXRhLW1kbC1jbG9zZT7lrozmiJA8L2J1dHRvbj48L2Rpdj5cclxuICAgIDwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFkZEtpbmRIVE1MKGs6IHsgaWQ6IFNvdXJjZUlkOyBuOiBzdHJpbmc7IGk6IHN0cmluZyB9KTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGljID0gay5pZCA9PT0gJ2FsbCcgPyBicmFuZEh0bWwoMTIpIDogaWNvbkh0bWwoay5pLCAxMyk7XHJcbiAgICByZXR1cm4gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1hZGQta2luZCR7dGhpcy5hZGRLaW5kID09PSBrLmlkID8gJyBiemhtLWlzLW9uJyA6ICcnfVwiIGRhdGEtYWRkLWtpbmQ9XCIke2suaWR9XCI+JHtpY308c3Bhbj4ke2VzY2FwZUh0bWwoay5uKX08L3NwYW4+PC9idXR0b24+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkQ2hpcHNIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCk7XHJcbiAgICByZXR1cm4gZW50cmllcy5tYXAoKGUpID0+IHtcclxuICAgICAgY29uc3QgY29sb3IgPSBlLmNvbG9yIHx8ICcjNkU1NkNGJztcclxuICAgICAgcmV0dXJuIGA8c3BhbiBjbGFzcz1cImJ6aG0tYWRkLWNoaXBcIj48aSBzdHlsZT1cImJhY2tncm91bmQ6JHtlc2NhcGVIdG1sKGNvbG9yKX1cIj48L2k+JHtlc2NhcGVIdG1sKGUubmFtZSl9PC9zcGFuPmA7XHJcbiAgICB9KS5qb2luKCcnKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWRkUmVzdWx0c0hUTUwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGNhbmRpZGF0ZXMgPSB0aGlzLmNhbmRpZGF0ZXMoKTtcclxuICAgIGNvbnN0IHEgPSB0aGlzLmFkZFF1ZXJ5LnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgY29uc3QgZ3JvdXBzID0gR1JPVVBTXHJcbiAgICAgIC5maWx0ZXIoKGcpID0+IHRoaXMuYWRkS2luZCA9PT0gJ2FsbCcgfHwgZy5pZCA9PT0gdGhpcy5hZGRLaW5kKVxyXG4gICAgICAubWFwKChnKSA9PiB7XHJcbiAgICAgICAgY29uc3QgaXRlbXMgPSBjYW5kaWRhdGVzLmZpbHRlcigoYykgPT4gYy5zb3VyY2UgPT09IGcuaWRcclxuICAgICAgICAgICYmICF0aGlzLmFscmVhZHlBZGRlZChjKVxyXG4gICAgICAgICAgJiYgKCFxIHx8IGAke2MubmFtZX0gJHtjLnNvdXJjZVRleHR9ICR7Yy50YWd9ICR7Yy5tZXRhfWAudG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhxKSkpO1xyXG4gICAgICAgIHJldHVybiBpdGVtcy5sZW5ndGggPyB0aGlzLmFkZEdyb3VwSFRNTChnLCBpdGVtcykgOiAnJztcclxuICAgICAgfSkuam9pbignJyk7XHJcbiAgICBjb25zdCBjdXN0b21SYXcgPSB0aGlzLmN1c3RvbUZyb21RdWVyeSh0aGlzLmFkZFF1ZXJ5KTtcclxuICAgIGNvbnN0IGN1c3RvbSA9IGN1c3RvbVJhdyAmJiAhdGhpcy5hbHJlYWR5QWRkZWQoY3VzdG9tUmF3KSA/IGN1c3RvbVJhdyA6IG51bGw7XHJcbiAgICBjb25zdCBjdXN0b21IVE1MID0gY3VzdG9tID8gYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1xdWVyeVwiPiR7dGhpcy5hZGRSb3dIVE1MKGN1c3RvbSwgdHJ1ZSl9PC9kaXY+YCA6ICcnO1xyXG4gICAgY29uc3QgZW1wdHkgPSAhZ3JvdXBzICYmICFjdXN0b207XHJcbiAgICByZXR1cm4gYCR7Y3VzdG9tSFRNTH0ke2dyb3Vwc30ke2VtcHR5ID8gJzxkaXYgY2xhc3M9XCJiemhtLWFkZC1lbXB0eVwiPuayoeacieaJvuWIsOOAguWPr+S7peebtOaOpeeymOi0tOmTvuaOpe+8jOaIluaLluWFpeS4gOS4quaWh+S7tuOAgjwvZGl2PicgOiAnJ31gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBhZGRHcm91cEhUTUwoZzogQWRkR3JvdXAsIGl0ZW1zOiBBZGRDYW5kaWRhdGVbXSk6IHN0cmluZyB7XHJcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWFkZC1ncm91cFwiIGRhdGEtYWRkLWdyb3VwPVwiJHtnLmlkfVwiPlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtZ3JvdXAtaGVhZFwiPjxzcGFuIGNsYXNzPVwiYnpobS1sYmxcIj4ke2VzY2FwZUh0bWwoZy5uKX08L3NwYW4+PHNwYW4gY2xhc3M9XCJiemhtLWFkZC1tZXRhXCI+JHtlc2NhcGVIdG1sKGcuc3ViKX08L3NwYW4+PC9kaXY+XHJcbiAgICAgICR7aXRlbXMubWFwKChjKSA9PiB0aGlzLmFkZFJvd0hUTUwoYywgZmFsc2UpKS5qb2luKCcnKX1cclxuICAgIDwvZGl2PmA7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFkZFJvd0hUTUwoYzogQWRkQ2FuZGlkYXRlLCBjdXN0b206IGJvb2xlYW4pOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtcm93JHtjdXN0b20gPyAnIGJ6aG0tYWRkLXJvdy0tcXVlcnknIDogJyd9XCIgZGF0YS1hZGQta2V5PVwiJHtlc2NhcGVIdG1sKGMua2V5KX1cIiR7Y3VzdG9tID8gJyBkYXRhLWFkZC1jdXN0b20nIDogJyd9IGRhdGEta2luZD1cIiR7Yy5raW5kfVwiPlxyXG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tYWRkLWljXCIgJHtzd2F0Y2goYy5jb2xvcil9PiR7aWNvbkh0bWwoYy5pY29uLCAxNil9PC9zcGFuPlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1hZGQtbWFpblwiPjxkaXYgY2xhc3M9XCJiemhtLWFkZC1uYW1lXCI+PGI+JHtlc2NhcGVIdG1sKGMubmFtZSl9PC9iPjxzcGFuIGNsYXNzPVwiYnpobS1hZGQtdGFnXCIgc3R5bGU9XCJjb2xvcjoke2VzY2FwZUh0bWwoYy5jb2xvcil9O2JhY2tncm91bmQ6Y29sb3ItbWl4KGluIHNyZ2IsICR7ZXNjYXBlSHRtbChjLmNvbG9yKX0gOSUsIHRyYW5zcGFyZW50KVwiPiR7ZXNjYXBlSHRtbChjLnRhZyl9PC9zcGFuPjwvZGl2PlxyXG4gICAgICAgIDxzcGFuPiR7ZXNjYXBlSHRtbChjLnNvdXJjZVRleHQpfSDCtyAke2VzY2FwZUh0bWwoYy5tZXRhKX08L3NwYW4+PC9kaXY+XHJcbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1hZGQtYnRuXCIgZGF0YS1hZGQtYWN0aW9uPiR7aWNvbkh0bWwoJ3BsdXMnLCAxMil9PHNwYW4+5re75YqgPC9zcGFuPjwvYnV0dG9uPlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY2FuZGlkYXRlcygpOiBBZGRDYW5kaWRhdGVbXSB7XHJcbiAgICBjb25zdCBvdXQ6IEFkZENhbmRpZGF0ZVtdID0gW107XHJcbiAgICBjb25zdCBlbnRyaWVzID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XHJcbiAgICBjb25zdCB1c2VkUGF0aHMgPSBuZXcgU2V0KGVudHJpZXMubWFwKChlKSA9PiB0YXJnZXRPZihlKT8ucGF0aCkuZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdKTtcclxuICAgIGNvbnN0IHVzZWRDb21tYW5kcyA9IG5ldyBTZXQoZW50cmllcy5tYXAoKGUpID0+IHRhcmdldE9mKGUpPy5jb21tYW5kIHx8IGUuY29tbWFuZCkuZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdKTtcclxuICAgIGNvbnN0IGNvbW1hbmRzID0gdGhpcy5saXN0Q29tbWFuZHMoKTtcclxuICAgIGNvbnN0IGNvbW1hbmRJZHMgPSBuZXcgU2V0KGNvbW1hbmRzLm1hcCgoYykgPT4gYy5pZCkpO1xyXG5cclxuICAgIC8vIOaguOW/g+WRveS7pCAvIOaPkuS7tuWRveS7pFxyXG4gICAgY29uc3QgY29yZTogQWRkQ2FuZGlkYXRlW10gPSBbXTtcclxuICAgIGNvbnN0IHBsdWdpbkNtZHM6IEFkZENhbmRpZGF0ZVtdID0gW107XHJcbiAgICBmb3IgKGNvbnN0IGNtZCBvZiBjb21tYW5kcykge1xyXG4gICAgICBpZiAoIWNtZC5pZCB8fCAhY21kLm5hbWUpIGNvbnRpbnVlO1xyXG4gICAgICBpZiAoY21kLmlkLnN0YXJ0c1dpdGgoJ2J6LWhvbWU6JykpIGNvbnRpbnVlO1xyXG4gICAgICBpZiAodXNlZENvbW1hbmRzLmhhcyhjbWQuaWQpKSBjb250aW51ZTtcclxuICAgICAgY29uc3QgcHJlZml4ID0gdGhpcy5wbHVnaW5QcmVmaXgoY21kLmlkKTtcclxuICAgICAgY29uc3QgaXNQbHVnaW4gPSB0aGlzLmlzUGx1Z2luQ29tbWFuZChjbWQuaWQpO1xyXG4gICAgICBpZiAoaXNQbHVnaW4gJiYgdGhpcy5pc0J6Q29tbWFuZChjbWQuaWQpKSBjb250aW51ZTtcclxuICAgICAgY29uc3QgdWkgPSBLSU5EX1VJLmNvbW1hbmQ7XHJcbiAgICAgIGNvbnN0IGl0ZW06IEFkZENhbmRpZGF0ZSA9IHtcclxuICAgICAgICBrZXk6IGBjb21tYW5kOiR7Y21kLmlkfWAsXHJcbiAgICAgICAgc291cmNlOiBpc1BsdWdpbiA/ICdwbHVnaW4nIDogJ2NvbW1hbmQnLFxyXG4gICAgICAgIGtpbmQ6ICdjb21tYW5kJyxcclxuICAgICAgICBuYW1lOiBjbWQubmFtZSxcclxuICAgICAgICBjb2xvcjogaXNQbHVnaW4gPyAnIzNEN0JENicgOiB1aS5jb2xvcixcclxuICAgICAgICBpY29uOiBpc1BsdWdpbiA/ICdwbHVnaW4nIDogJ2NvbW1hbmQnLFxyXG4gICAgICAgIHNvdXJjZVRleHQ6IGNtZC5pZCxcclxuICAgICAgICBtZXRhOiAn5omn6KGM5ZG95LukJyxcclxuICAgICAgICB0YWc6IGlzUGx1Z2luID8gJ+aPkuS7tuWRveS7pCcgOiAn5qC45b+D5ZG95LukJyxcclxuICAgICAgICBkZXNjOiBjbWQuaWQsXHJcbiAgICAgICAgY29tbWFuZDogY21kLmlkLFxyXG4gICAgICB9O1xyXG4gICAgICAoaXNQbHVnaW4gPyBwbHVnaW5DbWRzIDogY29yZSkucHVzaChpdGVtKTtcclxuICAgIH1cclxuICAgIG91dC5wdXNoKC4uLmNvcmUuc2xpY2UoMCwgMTIpLCAuLi5wbHVnaW5DbWRzLnNsaWNlKDAsIDEyKSk7XHJcblxyXG4gICAgLy8gQlog57O75YiX77ya5Y+q5YiX5pys5py65bey5rOo5YaM55qE5ZG95Luk77yM6YG/5YWN5oqK44CM54K55LqG5rKh5Y+N5bqU44CN55qE5YWl5Y+j5pS+6L+b5p2lXHJcbiAgICBmb3IgKGNvbnN0IHNwZWMgb2YgQ09NUEFOSU9OUykge1xyXG4gICAgICBpZiAoIWNvbW1hbmRJZHMuaGFzKHNwZWMuY29tbWFuZCkpIGNvbnRpbnVlO1xyXG4gICAgICBpZiAodXNlZENvbW1hbmRzLmhhcyhzcGVjLmNvbW1hbmQpKSBjb250aW51ZTtcclxuICAgICAgb3V0LnB1c2goe1xyXG4gICAgICAgIGtleTogYGJ6OiR7c3BlYy5pZH1gLFxyXG4gICAgICAgIHNvdXJjZTogJ2J6JyxcclxuICAgICAgICBraW5kOiAnY29tbWFuZCcsXHJcbiAgICAgICAgbmFtZTogc3BlYy5lbnRyeU5hbWUsXHJcbiAgICAgICAgY29sb3I6IEJaX0NPTE9SW3NwZWMuaWRdIHx8IENPTVBBTklPTl9DT0xPUltzcGVjLmlkXSB8fCAnIzZFNTZDRicsXHJcbiAgICAgICAgaWNvbjogQlpfSUNPTltzcGVjLmlkXSB8fCAnYm9vaycsXHJcbiAgICAgICAgc291cmNlVGV4dDogYCR7c3BlYy5uYW1lfSDCtyAke3NwZWMuY29tbWFuZH1gLFxyXG4gICAgICAgIG1ldGE6IHNwZWMuZGVzYyxcclxuICAgICAgICB0YWc6ICdCWicsXHJcbiAgICAgICAgZGVzYzogc3BlYy5kZXNjLFxyXG4gICAgICAgIGNvbW1hbmQ6IHNwZWMuY29tbWFuZCxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcblxyXG4gICAgLy8g56yU6K6wIC8g5paH5Lu2XHJcbiAgICBjb25zdCBmaWxlcyA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcclxuICAgICAgLmZpbHRlcigoZikgPT4gIXVzZWRQYXRocy5oYXMoZi5wYXRoKSlcclxuICAgICAgLnNvcnQoKGEsIGIpID0+IChiLnN0YXQ/Lm10aW1lIHx8IDApIC0gKGEuc3RhdD8ubXRpbWUgfHwgMCkpO1xyXG4gICAgY29uc3Qgbm90ZXMgPSBmaWxlcy5maWx0ZXIoKGYpID0+IGYuZXh0ZW5zaW9uID09PSAnbWQnKS5zbGljZSgwLCA4KTtcclxuICAgIGNvbnN0IG90aGVycyA9IGZpbGVzLmZpbHRlcigoZikgPT4gZi5leHRlbnNpb24gIT09ICdtZCcpLnNsaWNlKDAsIDgpO1xyXG4gICAgZm9yIChjb25zdCBmIG9mIG5vdGVzKSBvdXQucHVzaCh0aGlzLmZpbGVDYW5kaWRhdGUoZiwgJ25vdGUnKSk7XHJcbiAgICBmb3IgKGNvbnN0IGYgb2Ygb3RoZXJzKSBvdXQucHVzaCh0aGlzLmZpbGVDYW5kaWRhdGUoZiwgaW5mZXJUYXJnZXRLaW5kKGYucGF0aCkpKTtcclxuICAgIHJldHVybiBvdXQ7XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGZpbGVDYW5kaWRhdGUoZmlsZTogVEZpbGUsIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZCk6IEFkZENhbmRpZGF0ZSB7XHJcbiAgICBjb25zdCB1aSA9IEtJTkRfVUlba2luZF07XHJcbiAgICBjb25zdCBlcHViID0gZmlsZS5leHRlbnNpb24udG9Mb3dlckNhc2UoKSA9PT0gJ2VwdWInO1xyXG4gICAgY29uc3QgY29sb3IgPSBlcHViID8gJyMyRjlFNUYnIDogdWkuY29sb3I7XHJcbiAgICBjb25zdCBpY29uID0gZXB1YiA/ICdib29rJyA6IHVpLmljb247XHJcbiAgICBjb25zdCB0YWcgPSBlcHViID8gJ0VQVUInIDogdWkudGFnO1xyXG4gICAgY29uc3QgbWV0YSA9IGVwdWIgPyAn55SoIGJ6IFJlYWRlciDmiZPlvIAnIDogdWkubWV0YTtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGtleTogYGZpbGU6JHtmaWxlLnBhdGh9YCxcclxuICAgICAgc291cmNlOiBraW5kID09PSAnbm90ZScgPyAnbm90ZScgOiAnZmlsZScsXHJcbiAgICAgIGtpbmQsXHJcbiAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aChmaWxlLnBhdGgpLFxyXG4gICAgICBjb2xvcixcclxuICAgICAgaWNvbixcclxuICAgICAgc291cmNlVGV4dDogZmlsZS5wYXRoLFxyXG4gICAgICBtZXRhLFxyXG4gICAgICB0YWcsXHJcbiAgICAgIGRlc2M6IGZpbGUucGF0aCxcclxuICAgICAgcGF0aDogZmlsZS5wYXRoLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgbGlzdENvbW1hbmRzKCk6IEFycmF5PHsgaWQ6IHN0cmluZzsgbmFtZTogc3RyaW5nOyBpY29uPzogc3RyaW5nIH0+IHtcclxuICAgIGNvbnN0IGNvbW1hbmRzID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xyXG4gICAgICBjb21tYW5kcz86IHsgbGlzdENvbW1hbmRzPzogKCkgPT4gQXJyYXk8eyBpZDogc3RyaW5nOyBuYW1lOiBzdHJpbmc7IGljb24/OiBzdHJpbmcgfT4gfTtcclxuICAgIH0pLmNvbW1hbmRzO1xyXG4gICAgaWYgKCFjb21tYW5kcz8ubGlzdENvbW1hbmRzKSByZXR1cm4gW107XHJcbiAgICB0cnkge1xyXG4gICAgICByZXR1cm4gY29tbWFuZHMubGlzdENvbW1hbmRzKCk7XHJcbiAgICB9IGNhdGNoIHtcclxuICAgICAgcmV0dXJuIFtdO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBwbHVnaW5QcmVmaXgoaWQ6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBzZXAgPSBpZC5pbmRleE9mKCc6Jyk7XHJcbiAgICBpZiAoc2VwID4gMCkgcmV0dXJuIGlkLnNsaWNlKDAsIHNlcCk7XHJcbiAgICBjb25zdCBmbGF0ID0gL14oW2EtejAtOV0rKS0vaS5leGVjKGlkKTtcclxuICAgIHJldHVybiBmbGF0ID8gZmxhdFsxXSA6ICcnO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBpc1BsdWdpbkNvbW1hbmQoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gICAgY29uc3QgcHJlZml4ID0gdGhpcy5wbHVnaW5QcmVmaXgoaWQpO1xyXG4gICAgaWYgKCFwcmVmaXgpIHJldHVybiBmYWxzZTtcclxuICAgIGNvbnN0IG1hbmlmZXN0cyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfSB9KS5wbHVnaW5zPy5tYW5pZmVzdHM7XHJcbiAgICByZXR1cm4gISFtYW5pZmVzdHMgJiYgT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eS5jYWxsKG1hbmlmZXN0cywgcHJlZml4KTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaXNCekNvbW1hbmQoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xyXG4gICAgcmV0dXJuIGlkLnN0YXJ0c1dpdGgoJ2J6OicpIHx8IGlkLnN0YXJ0c1dpdGgoJ2J6LScpIHx8IENPTVBBTklPTlMuc29tZSgocykgPT4gaWQuc3RhcnRzV2l0aChgJHtzLmlkfTpgKSB8fCBpZC5zdGFydHNXaXRoKGAke3MuaWR9LWApKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgYWxyZWFkeUFkZGVkKGM6IEFkZENhbmRpZGF0ZSk6IGJvb2xlYW4ge1xyXG4gICAgY29uc3QgZW50cmllcyA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xyXG4gICAgaWYgKGMuY29tbWFuZCkgcmV0dXJuIGVudHJpZXMuc29tZSgoZSkgPT4gKHRhcmdldE9mKGUpPy5jb21tYW5kIHx8IGUuY29tbWFuZCkgPT09IGMuY29tbWFuZCk7XHJcbiAgICBpZiAoYy5wYXRoKSByZXR1cm4gZW50cmllcy5zb21lKChlKSA9PiB0YXJnZXRPZihlKT8ucGF0aCA9PT0gYy5wYXRoKTtcclxuICAgIGlmIChjLnVybCkgcmV0dXJuIGVudHJpZXMuc29tZSgoZSkgPT4gdGFyZ2V0T2YoZSk/LnVybCA9PT0gYy51cmwpO1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjdXN0b21Gcm9tUXVlcnkodmFsdWU6IHN0cmluZyk6IEFkZENhbmRpZGF0ZSB8IG51bGwge1xyXG4gICAgY29uc3QgdiA9IHZhbHVlLnRyaW0oKTtcclxuICAgIGlmICghdikgcmV0dXJuIG51bGw7XHJcbiAgICBpZiAoL14oaHR0cHM/fG9ic2lkaWFufG1haWx0byk6L2kudGVzdCh2KSkge1xyXG4gICAgICBjb25zdCBzY2hlbWUgPSB2LnNwbGl0KCc6JylbMF0udG9Mb3dlckNhc2UoKTtcclxuICAgICAgbGV0IGhvc3QgPSAnJztcclxuICAgICAgdHJ5IHsgaG9zdCA9IG5ldyBVUkwodikuaG9zdG5hbWU7IH0gY2F0Y2ggeyAvKiBtYWlsdG8gLyDpnZ7moIflh4bpk77mjqUgKi8gfVxyXG4gICAgICBjb25zdCBtYWlsID0gc2NoZW1lID09PSAnbWFpbHRvJztcclxuICAgICAgcmV0dXJuIHtcclxuICAgICAgICBrZXk6ICdjdXN0b20nLFxyXG4gICAgICAgIHNvdXJjZTogJ2xpbmsnLFxyXG4gICAgICAgIGtpbmQ6ICdsaW5rJyxcclxuICAgICAgICBuYW1lOiBob3N0IHx8IChtYWlsID8gJ+mCruS7tumTvuaOpScgOiBzY2hlbWUgPT09ICdvYnNpZGlhbicgPyAnT2JzaWRpYW4g6ZO+5o6lJyA6ICfmlrDpk77mjqUnKSxcclxuICAgICAgICBjb2xvcjogJyMyRjlFNUYnLFxyXG4gICAgICAgIGljb246ICdsaW5rJyxcclxuICAgICAgICBzb3VyY2VUZXh0OiB2LFxyXG4gICAgICAgIG1ldGE6IG1haWwgPyAn6YKu5Lu2JyA6ICfmtY/op4jlmajmiZPlvIAnLFxyXG4gICAgICAgIHRhZzogJ+mTvuaOpScsXHJcbiAgICAgICAgZGVzYzogdixcclxuICAgICAgICB1cmw6IHYsXHJcbiAgICAgIH07XHJcbiAgICB9XHJcbiAgICBjb25zdCBpc1BhdGggPSAvXltBLVphLXpdOltcXFxcL10vLnRlc3QodikgfHwgL15cXC57MCwyfVtcXFxcL10vLnRlc3Qodik7XHJcbiAgICBjb25zdCBiYXNlID0gdi5zcGxpdCgvW1xcXFwvXS8pLnBvcCgpIHx8IHY7XHJcbiAgICBjb25zdCBleHQgPSAoYmFzZS5zcGxpdCgnLicpLnBvcCgpIHx8ICcnKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgY29uc3Qga25vd24gPSBbJ2VwdWInLCAncGRmJywgJ3BuZycsICdqcGcnLCAnanBlZycsICdnaWYnLCAnd2VicCcsICdtcDQnLCAnbW92JywgJ3dlYm0nLCAnbXAzJywgJ3dhdicsICdtNGEnLCAnbWQnLCAnanMnLCAnanNvbicsICdjc3MnLCAnemlwJ107XHJcbiAgICBpZiAoIWlzUGF0aCAmJiAha25vd24uaW5jbHVkZXMoZXh0KSkgcmV0dXJuIG51bGw7XHJcbiAgICBjb25zdCBraW5kID0gZXh0ID09PSAnZXB1YicgPyAnZmlsZScgOiBpbmZlclRhcmdldEtpbmQodik7XHJcbiAgICBjb25zdCB1aSA9IEtJTkRfVUlba2luZF07XHJcbiAgICBjb25zdCBlcHViID0gZXh0ID09PSAnZXB1Yic7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICBrZXk6ICdjdXN0b20nLFxyXG4gICAgICBzb3VyY2U6IGVwdWIgPyAnZmlsZScgOiBraW5kID09PSAnc2NyaXB0JyA/ICdzY3JpcHQnIDoga2luZCA9PT0gJ2xpbmsnID8gJ2xpbmsnIDoga2luZCA9PT0gJ25vdGUnID8gJ25vdGUnIDogJ2ZpbGUnLFxyXG4gICAgICBraW5kLFxyXG4gICAgICBuYW1lOiBuYW1lRnJvbVBhdGgodiksXHJcbiAgICAgIGNvbG9yOiBlcHViID8gJyMyRjlFNUYnIDogdWkuY29sb3IsXHJcbiAgICAgIGljb246IGVwdWIgPyAnYm9vaycgOiB1aS5pY29uLFxyXG4gICAgICBzb3VyY2VUZXh0OiB2LFxyXG4gICAgICBtZXRhOiBlcHViID8gJ+eUqCBieiBSZWFkZXIg5omT5byAJyA6IHVpLm1ldGEsXHJcbiAgICAgIHRhZzogZXB1YiA/ICdFUFVCJyA6IHVpLnRhZyxcclxuICAgICAgZGVzYzogdixcclxuICAgICAgcGF0aDogdixcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGFkZENhbmRpZGF0ZShjOiBBZGRDYW5kaWRhdGUsIHJvdzogSFRNTEVsZW1lbnQpOiB2b2lkIHtcclxuICAgIGxldCBvayA9IGZhbHNlO1xyXG4gICAgaWYgKGMua2luZCA9PT0gJ2NvbW1hbmQnICYmIGMuY29tbWFuZCkge1xyXG4gICAgICBvayA9IHRoaXMucGx1Z2luLmFkZEVudHJ5RnJvbUZvcm0oe1xyXG4gICAgICAgIG5hbWU6IGMubmFtZSxcclxuICAgICAgICBraW5kOiAnY29tbWFuZCcsXHJcbiAgICAgICAgcGF0aDogYy5jb21tYW5kLFxyXG4gICAgICAgIGljb246IGMuaWNvbixcclxuICAgICAgICBjb2xvcjogYy5jb2xvcixcclxuICAgICAgICBkZXNjOiBjLmRlc2MsXHJcbiAgICAgIH0pO1xyXG4gICAgfSBlbHNlIGlmIChjLmtpbmQgPT09ICdsaW5rJyAmJiBjLnVybCkge1xyXG4gICAgICBpZiAoIWlzU2FmZUV4dGVybmFsVXJsKGMudXJsKSkge1xyXG4gICAgICAgIG5ldyBOb3RpY2UoJ+mTvuaOpeWPquaUr+aMgSBodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG8nKTtcclxuICAgICAgICByZXR1cm47XHJcbiAgICAgIH1cclxuICAgICAgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHsgbmFtZTogYy5uYW1lLCBraW5kOiAnbGluaycsIHVybDogYy51cmwsIGljb246IGMuaWNvbiwgY29sb3I6IGMuY29sb3IsIGRlc2M6IGMuZGVzYyB9KTtcclxuICAgIH0gZWxzZSBpZiAoYy5wYXRoKSB7XHJcbiAgICAgIG9rID0gdGhpcy5wbHVnaW4uYWRkRW50cnlGcm9tRm9ybSh7XHJcbiAgICAgICAgbmFtZTogYy5uYW1lLFxyXG4gICAgICAgIGtpbmQ6IGMua2luZCxcclxuICAgICAgICBwYXRoOiBjLnBhdGgsXHJcbiAgICAgICAgaWNvbjogYy5pY29uLFxyXG4gICAgICAgIGNvbG9yOiBjLmNvbG9yLFxyXG4gICAgICAgIGRlc2M6IGMuZGVzYyxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcbiAgICBpZiAoIW9rKSByZXR1cm47XHJcbiAgICB0aGlzLmxhc3RBZGRlZCA9IGMua2V5O1xyXG4gICAgcm93LmNsYXNzTGlzdC5hZGQoJ2J6aG0taXMtYWRkZWQnKTtcclxuICAgIHRoaXMucGx1Z2luLnJlbmRlckFsbCgpO1xyXG4gICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xyXG4gICAgICBpZiAodGhpcy5tb2RlICE9PSAnYWRkJyB8fCAhdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgICB0aGlzLnJlZnJlc2hBZGRSZXN1bHRzKCk7XHJcbiAgICB9LCAxODApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZWZyZXNoQWRkUmVzdWx0cygpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgY29uc3QgYm94ID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tYWRkLXJlc3VsdHMnKTtcclxuICAgIGlmIChib3gpIHtcclxuICAgICAgdGhpcy5hZGRSZXN1bHRzU2Nyb2xsID0gYm94LnNjcm9sbFRvcDtcclxuICAgICAgYm94LmlubmVySFRNTCA9IHRoaXMuYWRkUmVzdWx0c0hUTUwoKTtcclxuICAgICAgYm94LnNjcm9sbFRvcCA9IHRoaXMuYWRkUmVzdWx0c1Njcm9sbDtcclxuICAgIH1cclxuICAgIGNvbnN0IGNvdW50ID0gdGhpcy5sYXllci5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignW2RhdGEtYWRkZWQtY291bnRdJyk7XHJcbiAgICBpZiAoY291bnQpIGNvdW50LnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aCk7XHJcbiAgICBjb25zdCBjaGlwcyA9IHRoaXMubGF5ZXIucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWFkZC1jaGlwcycpO1xyXG4gICAgaWYgKGNoaXBzKSBjaGlwcy5pbm5lckhUTUwgPSB0aGlzLmFkZENoaXBzSFRNTCgpO1xyXG4gIH1cclxuXHJcbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDorr7nva4gLS0tLS0tLS0tLS0tLS0tLSAqL1xyXG5cclxuICBwcml2YXRlIHNldHRpbmdzSFRNTCgpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgdGFicyA9IFtcclxuICAgICAgeyBpZDogJ2dlbmVyYWwnLCBuOiAn5bi46KeEJywgaTogJ2Zsb2F0JyB9LFxyXG4gICAgICB7IGlkOiAnZW50cmllcycsIG46ICflhaXlj6MnLCBpOiAnZ3JpcCcsIGM6IFN0cmluZyh0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKS5sZW5ndGgpIH0sXHJcbiAgICAgIHsgaWQ6ICd0aW1lbGluZScsIG46ICfml7bpl7Tnur8nLCBpOiAnZ3JhcGgnLCBjOiAnTDInIH0sXHJcbiAgICBdO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1tZGwtY2FyZCBiemhtLW1kbC1jYXJkLS1zZXRcIiByb2xlPVwiZGlhbG9nXCIgYXJpYS1tb2RhbD1cInRydWVcIiBhcmlhLWxhYmVsPVwi6K6+572uXCI+XHJcbiAgICAgICR7dGhpcy5tb2RhbEhlYWQoJ2J6IGhvbWUgwrcgU0VUVElOR1MnLCAn6K6+572uJywgJ+mdouadv+aAjuS5iOWHuueOsOOAgeWFpeWPo+aAjuS5iOaOkuOAgeaXtumXtOe6v+iusOWkmuS5heOAguaJgOacieW8gOWFs+mDveWcqOi/memHjO+8jOS4jei3syBPYnNpZGlhbiDljp/nlJ/orr7nva7jgIInKX1cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXNoZWxsXCI+XHJcbiAgICAgICAgPG5hdiBjbGFzcz1cImJ6aG0tc2V0LW5hdlwiIGFyaWEtbGFiZWw9XCLorr7nva7liIbnu4RcIj5cclxuICAgICAgICAgICR7dGFicy5tYXAoKHQpID0+IGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tc2V0LXRhYiR7dGhpcy5zZXRUYWIgPT09IHQuaWQgPyAnIGJ6aG0taXMtb24nIDogJyd9XCIgZGF0YS1zZXQtdGFiPVwiJHt0LmlkfVwiPiR7aWNvbkh0bWwodC5pLCAxNCl9PHNwYW4+JHt0Lm59PC9zcGFuPiR7dC5jID8gYDxzcGFuIGNsYXNzPVwiYnpobS1zZXQtY291bnRcIj4ke3QuY308L3NwYW4+YCA6ICcnfTwvYnV0dG9uPmApLmpvaW4oJycpfVxyXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LW5hdi1mb290XCI+YnogaG9tZSDCtyAke2VzY2FwZUh0bWwodGhpcy5wbHVnaW4ubWFuaWZlc3QudmVyc2lvbil9PC9kaXY+XHJcbiAgICAgICAgPC9uYXY+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmVcIj4ke3RoaXMuc2V0dGluZ3NQYW5lSFRNTCgpfTwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWZvb3RcIj48c3Bhbj7orr7nva7lj6rkv53lrZjlnKjmnKzmnLogwrcg5LiN5YaZ5bqTPC9zcGFuPlxyXG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tcHJpbWFyeVwiIGRhdGEtbWRsLWNsb3NlPuWujOaIkDwvYnV0dG9uPjwvZGl2PlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2V0dGluZ3NQYW5lSFRNTCgpOiBzdHJpbmcge1xyXG4gICAgaWYgKHRoaXMuc2V0VGFiID09PSAnZW50cmllcycpIHJldHVybiB0aGlzLmVudHJpZXNQYW5lSFRNTCgpO1xyXG4gICAgaWYgKHRoaXMuc2V0VGFiID09PSAndGltZWxpbmUnKSByZXR1cm4gdGhpcy50aW1lbGluZVBhbmVIVE1MKCk7XHJcbiAgICByZXR1cm4gdGhpcy5nZW5lcmFsUGFuZUhUTUwoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgZ2VuZXJhbFBhbmVIVE1MKCk6IHN0cmluZyB7XHJcbiAgICBjb25zdCBwY3QgPSB0aGlzLmN1cnJlbnRTcGxpdFBjdCgpO1xyXG4gICAgY29uc3QgZm9ybSA9IHRoaXMucGx1Z2luLmRlZmF1bHRGb3JtO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcGFuZS1oZWFkXCI+PGg0PuW4uOinhDwvaDQ+PHA+6Z2i5p2/5oCO5LmI5Ye6546w44CB6buY6K6k5YGc5Zyo5ZOq5YS/44CCPC9wPjwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZ3JvdXBcIj48aDU+5omT5byA5pe2PC9oNT5cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6buY6K6k5b2i5oCBJywgJ+aJk+W8gOaXtuWFiOWBnOWcqOmAieS4reeahOW9ouaAge+8m+WFtuS9meW9ouaAgeWcqOWPs+S4iuinkuWIh+aNoicsIHRoaXMuc2VnbWVudEhUTUwoJ2Zvcm0nLCBbXHJcbiAgICAgICAgICB7IHY6ICdmbG9hdCcsIG46ICfmta7nqpcnIH0sXHJcbiAgICAgICAgICB7IHY6ICdib3R0b20nLCBuOiAn5bqV5qCPJyB9LFxyXG4gICAgICAgICAgeyB2OiAnbGFzdCcsIG46ICfkuIrmrKEnIH0sXHJcbiAgICAgICAgXSwgZm9ybSwgJ+m7mOiupOW9ouaAgScpKX1cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn57yp55Wl5b2i5oCBJywgJ+aCrOWBnOefreaaguWxleW8gO+8jOenu+W8gOiHquWKqOaUtui1tycsIHRoaXMuc3dpdGNoSFRNTCgnaG92ZXItZXhwYW5kJywgdGhpcy5wbHVnaW4uaG92ZXJFeHBhbmQsICfnvKnnlaXlvaLmgIEnKSl9XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+aBouWkjeS4iuasoeS9jee9ricsICfph43lkK/lkI7lm57liLDkuIrmrKHnmoTokL3ngrnkuI7lsLrlr7gnLCB0aGlzLnN3aXRjaEhUTUwoJ3Jlc3RvcmUtZmxvYXQnLCB0aGlzLnBsdWdpbi5yZXN0b3JlRmxvYXQsICfmgaLlpI3kuIrmrKHkvY3nva4nKSl9XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+aLluWKqOW8leWvvCcsICfpppbmrKHmiZPlvIDml7bmj5DnpLrmi5bkvY/pobbpg6jmqKrmnaDlgZzpnaDliLDku7vmhI/kvY3nva7vvJvlj6/ku6Xpmo/ml7blho3nnIvkuIDmrKEnLFxyXG4gICAgICAgICAgJzxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtcmVwbGF5LWhpbnQ+5YaN55yL5LiA5qyhPC9idXR0b24+Jyl9XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZ3JvdXBcIj48aDU+5aSW6KeCPC9oNT5cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5Yqo5pWIJywgJ+WujOaVtCAvIOi9uyAvIOWFs++8m+ezu+e7n+W8gOWQr+OAjOWHj+WwkeWKqOaViOOAjeaXtuaMieWFs+WkhOeQhicsIHRoaXMuc2VnbWVudEhUTUwoJ21vdGlvbicsIFtcclxuICAgICAgICAgIHsgdjogJ2Z1bGwnLCBuOiAn5a6M5pW0JyB9LFxyXG4gICAgICAgICAgeyB2OiAnbGl0ZScsIG46ICfovbsnIH0sXHJcbiAgICAgICAgICB7IHY6ICdvZmYnLCBuOiAn5YWzJyB9LFxyXG4gICAgICAgIF0sIHRoaXMucGx1Z2luLm1vdGlvblByZWYsICfliqjmlYjmoaPkvY0nKSl9XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+iIkumAguWvhuW6picsICfovoXliqnmloflrZfmlL7lpKfkuIDmoaPjgIHooYzot53nlaXmnb7vvJvmtYXoibIgLyDmt7HoibLpg73ljbPml7bnlJ/mlYgnLCB0aGlzLnN3aXRjaEhUTUwoJ2RlbnNpdHknLCB0aGlzLnBsdWdpbi5kZW5zaXR5ID09PSAnY29tZm9ydCcsICfoiJLpgILlr4bluqYnKSl9XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZ3JvdXBcIj48aDU+5rWu56qXPC9oNT5cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn6buY6K6k5bC65a+4JywgJ+mihOiuvuWPquW9seWTjeS4i+asoemmluW8gO+8m+W9k+WJjeWwuuWvuOaLluWKqOa1rueql+WPs+S4i+inkuWNs+WPr+aUuScsIHRoaXMuc2VnbWVudEhUTUwoJ3NpemUnLCBbXHJcbiAgICAgICAgICB7IHY6ICc4NDAnLCBuOiAnODQwIMOXIDYwMCcgfSxcclxuICAgICAgICAgIHsgdjogJzcyMCcsIG46ICc3MjAgw5cgNTIwJyB9LFxyXG4gICAgICAgICAgeyB2OiAnbGFzdCcsIG46ICfot5/pmo/kuIrmrKEnIH0sXHJcbiAgICAgICAgXSwgdGhpcy5wbHVnaW4uc2l6ZVByZXNldCwgJ+m7mOiupOWwuuWvuOmihOiuvicpKX1cclxuICAgICAgICAke3RoaXMuc2V0Um93SFRNTCgn5Lik5qCP5q+U5L6LJywgYOWFpeWPoyAke3BjdH0lIMK3IOaXtumXtOe6vyAkezEwMCAtIHBjdH0lYCwgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtbGlua1wiIGRhdGEtc3BsaXQtcmVzZXQ+5aSN5L2NIDQ2JTwvYnV0dG9uPmApfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1PuiEmuacrDwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+aJp+ihjOiEmuacrOWJjeehruiupCcsICflhbPmjonlkI7vvIzngrnlh7vohJrmnKzlhaXlj6PkvJrnm7TmjqXmiafooYzvvIzkuI3lho3lvLnnoa7orqTnqpfjgILlj6rlu7rorq7lnKjoh6rlt7Hlrozlhajkv6Hku7vnmoTlupPph4zlhbPjgIInLCB0aGlzLnN3aXRjaEhUTUwoJ3NjcmlwdC1jb25maXJtJywgdGhpcy5wbHVnaW4uZ2V0RGF0YSgpLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZSwgJ+aJp+ihjOiEmuacrOWJjeehruiupCcpKX1cclxuICAgICAgPC9kaXY+XHJcbiAgICAgIDxwIGNsYXNzPVwiYnpobS1zZXQtbm90ZVwiPuaLluWKqOa1rueql+S4remXtOeahOWIhuWJsue6v+S5n+iDveaUueavlOS+i++8m+WPjOWHu+WkjeS9jeOAguiuvue9ruWPquS/neWtmOWcqOacrOacuuOAgjwvcD5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBlbnRyaWVzUGFuZUhUTUwoKTogc3RyaW5nIHtcclxuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xyXG4gICAgY29uc3Qgcm93cyA9IGFsbC5tYXAoKGUpID0+IHtcclxuICAgICAgY29uc3QgaGlkZGVuID0gdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGUuaWQpO1xyXG4gICAgICBjb25zdCBzdWIgPSBlLmRlc2MgfHwgdGFyZ2V0T2YoZSk/LnBhdGggfHwgdGFyZ2V0T2YoZSk/LmNvbW1hbmQgfHwgZS5pZDtcclxuICAgICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZW50cnlcIiBkYXRhLWVudHJ5LWlkPVwiJHtlc2NhcGVIdG1sKGUuaWQpfVwiPlxyXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1zZXQtZ3JpcFwiIHRpdGxlPVwi5ouW5Yqo5o6S5bqPXCI+JHtpY29uSHRtbCgnZ3JpcCcsIDEyKX08L3NwYW4+XHJcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXNldC1pY1wiIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVIdG1sKGUuY29sb3IgfHwgJyM2RTU2Q0YnKX07YmFja2dyb3VuZDpjb2xvci1taXgoaW4gc3JnYiwgJHtlc2NhcGVIdG1sKGUuY29sb3IgfHwgJyM2RTU2Q0YnKX0gMTElLCB0cmFuc3BhcmVudClcIj4ke2VudHJ5R2x5cGhIdG1sKGUsIDEzKX08L3NwYW4+XHJcbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LW1haW5cIj48Yj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L2I+PHNwYW4+JHtlc2NhcGVIdG1sKHN1Yil9PC9zcGFuPjwvZGl2PlxyXG4gICAgICAgICR7dGhpcy5zd2l0Y2hIVE1MKGBlbnRyeToke2UuaWR9YCwgIWhpZGRlbiwgYOaYvuekuuWFpeWPoyAke2UubmFtZX1gKX1cclxuICAgICAgPC9kaXY+YDtcclxuICAgIH0pLmpvaW4oJycpO1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtcGFuZS1oZWFkXCI+PGg0PuWFpeWPozwvaDQ+PHA+5ouW5Yqo5o6S5bqP77yb5YWz5o6J55qE5YWl5Y+j5LiN5Yig5pWw5o2u44CCPC9wPjwvZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtZW50cmllc1wiPiR7cm93cyB8fCAnPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+6L+Y5rKh5pyJ5YWl5Y+j44CCPC9wPid9PC9kaXY+XHJcbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1zZXQtYWRkYnRuXCIgZGF0YS1hZGQtb3Blbj4ke2ljb25IdG1sKCdwbHVzJywgMTMpfea3u+WKoOWFpeWPozwvYnV0dG9uPlxyXG4gICAgICA8cCBjbGFzcz1cImJ6aG0tc2V0LW5vdGVcIj7lhaXlj6Plj6rlrZjmjIfpkojvvIzkuI3mkKzlhoXlrrnvvJvlhbPmjonlkI7mlbDmja7ku43lnKjljp/lpITjgII8L3A+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgdGltZWxpbmVQYW5lSFRNTCgpOiBzdHJpbmcge1xyXG4gICAgY29uc3QgZGF5cyA9IHRoaXMucGx1Z2luLnRpbWVsaW5lRGF5cztcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXBhbmUtaGVhZFwiPjxoND7ml7bpl7Tnur88L2g0PjxwPuWPquiusOWKqOS9nO+8jOS4jeaQrOato+aWh+OAgjwvcD48L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LWdyb3VwXCI+PGg1PuiusOW9lTwvaDU+XHJcbiAgICAgICAgJHt0aGlzLnNldFJvd0hUTUwoJ+iusOW9leaIkeeahOaTjeS9nCcsICfor7vkuabjgIHlpI3kuaDjgIHorrDotKbov5nkupvliqjkvZzkvJrlh7rnjrDlnKjku4rlpKnnmoTml7bpl7Tnur8nLCB0aGlzLnN3aXRjaEhUTUwoJ3JlY29yZC10aW1lbGluZScsIHRoaXMucGx1Z2luLnJlY29yZFRpbWVsaW5lLCAn6K6w5b2V5oiR55qE5pON5L2cJykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfkv53nlZnojIPlm7QnLCAn6LaF6L+H6L+Z5Liq5pe26Ze055qE6K6w5b2V6Ieq5Yqo5pS26LW3JywgdGhpcy5zZWdtZW50SFRNTCgnZGF5cycsIFtcclxuICAgICAgICAgIHsgdjogJzcnLCBuOiAnNyDlpKknIH0sXHJcbiAgICAgICAgICB7IHY6ICczMCcsIG46ICczMCDlpKknIH0sXHJcbiAgICAgICAgICB7IHY6ICc5MCcsIG46ICc5MCDlpKknIH0sXHJcbiAgICAgICAgXSwgU3RyaW5nKGRheXMpLCAn5L+d55WZ6IyD5Zu0JykpfVxyXG4gICAgICAgICR7dGhpcy5zZXRSb3dIVE1MKCfmlbDmja7mupAnLCAn5pys5py66KGM5Li65rWBIMK3IHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb24nLCAnPHNwYW4gY2xhc3M9XCJiemhtLXNldC1waWxsXCI+5Y+q6K+7PC9zcGFuPicpfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPHAgY2xhc3M9XCJiemhtLXNldC1ub3RlXCI+5LyY5YWI6K+7IGJ6IOeahOWwj+apmOihjOS4uua1ge+8iHNtYXJ0Y2F0LWJlaGF2aW9yLmpzb27vvInvvIznvLrlpLHmiJbmjZ/lnY/ml7blm57pgIDmnKzmnLrjgIzmiZPlvIDorrDlvZXjgI3vvJvkuI3mipPmraPmlofjgIHkuI3mipPljaHniYflhoXlrrnvvIzkuZ/kuI3ooaXlgYfmlbDmja7jgII8L3A+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXNldC1hY3Rpb25zXCI+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC1idG5cIiBkYXRhLXRpbWVsaW5lLWV4cG9ydD4ke2ljb25IdG1sKCdkb3dubG9hZCcsIDEyKX3lr7zlh7ogSlNPTjwvYnV0dG9uPlxyXG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1tZGwtYnRuIGJ6aG0tbWRsLWJ0bi0tZGFuZ2VyXCIgZGF0YS10aW1lbGluZS1jbGVhcj4ke2ljb25IdG1sKCd0cmFzaCcsIDEyKX3muIXnqbrorrDlvZU8L2J1dHRvbj48L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBtb2RhbEhlYWQoa2lja2VyOiBzdHJpbmcsIHRpdGxlOiBzdHJpbmcsIHN1Yjogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWhlYWRcIj5cclxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbWRsLWtpY2tlclwiPiR7YnJhbmRIdG1sKDEyKX08c3Bhbj4ke2VzY2FwZUh0bWwoa2lja2VyKX08L3NwYW4+PC9kaXY+XHJcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW1kbC10aXRsZVwiPjxoMz4ke2VzY2FwZUh0bWwodGl0bGUpfTwvaDM+XHJcbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLW1kbC14XCIgZGF0YS1tZGwtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiPiR7aWNvbkh0bWwoJ3gnLCAxNil9PC9idXR0b24+PC9kaXY+XHJcbiAgICAgIDxwIGNsYXNzPVwiYnpobS1tZGwtc3ViXCI+JHtlc2NhcGVIdG1sKHN1Yil9PC9wPlxyXG4gICAgPC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc2V0Um93SFRNTCh0aXRsZTogc3RyaW5nLCBzdWI6IHN0cmluZywgY29udHJvbDogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tc2V0LXJvd1wiPjxkaXYgY2xhc3M9XCJiemhtLXNldC1sXCI+PGI+JHtlc2NhcGVIdG1sKHRpdGxlKX08L2I+PHNwYW4+JHtlc2NhcGVIdG1sKHN1Yil9PC9zcGFuPjwvZGl2PiR7Y29udHJvbH08L2Rpdj5gO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBzZWdtZW50SFRNTChcclxuICAgIGtleTogc3RyaW5nLFxyXG4gICAgb3B0aW9uczogQXJyYXk8eyB2OiBzdHJpbmc7IG46IHN0cmluZyB9PixcclxuICAgIHZhbHVlOiBzdHJpbmcsXHJcbiAgICBsYWJlbD86IHN0cmluZyxcclxuICApOiBzdHJpbmcge1xyXG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnpobS1zZXQtc2VnXCIgcm9sZT1cImdyb3VwXCIke2xhYmVsID8gYCBhcmlhLWxhYmVsPVwiJHtlc2NhcGVIdG1sKGxhYmVsKX1cImAgOiAnJ30+JHtvcHRpb25zLm1hcCgobykgPT4gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGRhdGEtc2V0LXNlZz1cIiR7ZXNjYXBlSHRtbChrZXkpfVwiIGRhdGEtdmFsdWU9XCIke2VzY2FwZUh0bWwoby52KX1cIiBhcmlhLXByZXNzZWQ9XCIke28udiA9PT0gdmFsdWUgPyAndHJ1ZScgOiAnZmFsc2UnfVwiJHtvLnYgPT09IHZhbHVlID8gJyBjbGFzcz1cImJ6aG0taXMtb25cIicgOiAnJ30+JHtlc2NhcGVIdG1sKG8ubil9PC9idXR0b24+YCkuam9pbignJyl9PC9kaXY+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgc3dpdGNoSFRNTChrZXk6IHN0cmluZywgb246IGJvb2xlYW4sIGxhYmVsPzogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIHJldHVybiBgPGxhYmVsIGNsYXNzPVwiYnpobS1zZXQtc3dpdGNoXCI+PGlucHV0IHR5cGU9XCJjaGVja2JveFwiIGRhdGEtc2V0LXRvZ2dsZT1cIiR7ZXNjYXBlSHRtbChrZXkpfVwiJHtsYWJlbCA/IGAgYXJpYS1sYWJlbD1cIiR7ZXNjYXBlSHRtbChsYWJlbCl9XCJgIDogJyd9JHtvbiA/ICcgY2hlY2tlZCcgOiAnJ30+PGk+PC9pPjwvbGFiZWw+YDtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgY3VycmVudFNwbGl0UGN0KCk6IG51bWJlciB7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCByYXcgPSBwYXJzZUZsb2F0KGxvY2FsU3RvcmFnZS5nZXRJdGVtKFNQTElUX0tFWSkgfHwgJycpO1xyXG4gICAgICBpZiAocmF3ID49IDAuMiAmJiByYXcgPD0gMC44KSByZXR1cm4gTWF0aC5yb3VuZChyYXcgKiAxMDApO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIC8qIOWPluS4jeWIsOWwseaMiem7mOiupCAqL1xyXG4gICAgfVxyXG4gICAgcmV0dXJuIDQ2O1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBleHBvcnRUaW1lbGluZSgpOiB2b2lkIHtcclxuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5wbHVnaW4udGltZWxpbmVSZWNvcmRzKCk7XHJcbiAgICBjb25zdCBhY3Rpb25zID0gaXRlbXMubWFwKChpdCkgPT4gKHtcclxuICAgICAgbmFtZTogaXQubmFtZSxcclxuICAgICAgdGl0bGU6IGl0LnRpdGxlLFxyXG4gICAgICBzdWI6IGl0LnN1YixcclxuICAgICAgYXQ6IGl0LmF0IHx8IDAsXHJcbiAgICAgIHRpbWU6IGl0LmF0ID8gbmV3IERhdGUoaXQuYXQpLnRvSVNPU3RyaW5nKCkgOiBgJHtpdC5kYXkgfHwgJyd9ICR7aXQudGltZX1gLnRyaW0oKSxcclxuICAgIH0pKTtcclxuICAgIGNvbnN0IHBheWxvYWQgPSB7XHJcbiAgICAgIGFwcDogJ2J6IGhvbWUnLFxyXG4gICAgICB2ZXJzaW9uOiB0aGlzLnBsdWdpbi5tYW5pZmVzdC52ZXJzaW9uLFxyXG4gICAgICBleHBvcnRlZEF0OiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCksXHJcbiAgICAgIHJhbmdlRGF5czogdGhpcy5wbHVnaW4udGltZWxpbmVEYXlzLFxyXG4gICAgICBhY3Rpb25zLFxyXG4gICAgfTtcclxuICAgIGNvbnN0IGJsb2IgPSBuZXcgQmxvYihbSlNPTi5zdHJpbmdpZnkocGF5bG9hZCwgbnVsbCwgMildLCB7IHR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJyB9KTtcclxuICAgIGNvbnN0IHVybCA9IFVSTC5jcmVhdGVPYmplY3RVUkwoYmxvYik7XHJcbiAgICBjb25zdCBhID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYScpO1xyXG4gICAgYS5ocmVmID0gdXJsO1xyXG4gICAgYS5kb3dubG9hZCA9IGBiei1ob21lLXRpbWVsaW5lLSR7bmV3IERhdGUoKS50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKX0uanNvbmA7XHJcbiAgICBhLmNsaWNrKCk7XHJcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBVUkwucmV2b2tlT2JqZWN0VVJMKHVybCksIDE1MDApO1xyXG4gICAgbmV3IE5vdGljZShg5bey5a+85Ye6ICR7YWN0aW9ucy5sZW5ndGh9IOadoeaXtumXtOe6v+iusOW9lWApO1xyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSBjb25maXJtQ2xlYXJUaW1lbGluZSgpOiB2b2lkIHtcclxuICAgIG5ldyBDb25maXJtTW9kYWwodGhpcy5hcHAsIHtcclxuICAgICAgdGl0bGU6ICfmuIXnqbrml7bpl7Tnur8nLFxyXG4gICAgICBib2R5OiAn5Lya5riF5o6J5pys5py65omT5byA6K6w5b2V77yM5bm25oqK5q2k5Yi75LmL5YmN55qEIGJ6IOihjOS4uua1geS7juacrOmdouadv+makOiXj++8m+WFpeWPo+OAgeihjOS4uua1geWOn+aWh+S7tumDveS4jeWPl+W9seWTjeOAgicsXHJcbiAgICAgIGN0YTogJ+a4heepuuiusOW9lScsXHJcbiAgICAgIGRhbmdlcjogdHJ1ZSxcclxuICAgICAgb25Db25maXJtOiAoKSA9PiB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uY2xlYXJUaW1lbGluZSgpO1xyXG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIH0sXHJcbiAgICB9KS5vcGVuKCk7XHJcbiAgfVxyXG5cclxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOS6i+S7tiAtLS0tLS0tLS0tLS0tLS0tICovXHJcblxyXG4gIHByaXZhdGUgaGFuZGxlQ2xpY2soZTogTW91c2VFdmVudCk6IHZvaWQge1xyXG4gICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XHJcbiAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLW1kbC1jbG9zZV0nKSkge1xyXG4gICAgICB0aGlzLmNsb3NlKCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IHRhYiA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtc2V0LXRhYl0nKTtcclxuICAgIGlmICh0YWIpIHtcclxuICAgICAgdGhpcy5zZXRUYWIgPSB0YWIuZGF0YXNldC5zZXRUYWIgfHwgJ2dlbmVyYWwnO1xyXG4gICAgICB0aGlzLnNldHRpbmdzU2Nyb2xsID0gMDtcclxuICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncygpO1xyXG4gICAgICB0YWIuZm9jdXMoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3Qga2luZCA9IHRhcmdldC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtpbmRdJyk7XHJcbiAgICBpZiAoa2luZCkge1xyXG4gICAgICB0aGlzLmFkZEtpbmQgPSAoa2luZC5kYXRhc2V0LmFkZEtpbmQgfHwgJ2FsbCcpIGFzIFNvdXJjZUlkO1xyXG4gICAgICB0aGlzLmFkZFJlc3VsdHNTY3JvbGwgPSAwO1xyXG4gICAgICB0aGlzLnJlbmRlckFkZCgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCBhZGQgPSB0YXJnZXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWFkZC1hY3Rpb25dJyk7XHJcbiAgICBpZiAoYWRkKSB7XHJcbiAgICAgIGNvbnN0IHJvdyA9IGFkZC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtYWRkLWtleV0nKTtcclxuICAgICAgY29uc3Qga2V5ID0gcm93Py5kYXRhc2V0LmFkZEtleSB8fCAnJztcclxuICAgICAgY29uc3QgY2FuZGlkYXRlID0ga2V5ID09PSAnY3VzdG9tJ1xyXG4gICAgICAgID8gdGhpcy5jdXN0b21Gcm9tUXVlcnkodGhpcy5hZGRRdWVyeSlcclxuICAgICAgICA6IHRoaXMuY2FuZGlkYXRlcygpLmZpbmQoKGMpID0+IGMua2V5ID09PSBrZXkpO1xyXG4gICAgICBpZiAocm93ICYmIGNhbmRpZGF0ZSkgdGhpcy5hZGRDYW5kaWRhdGUoY2FuZGlkYXRlLCByb3cpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBjb25zdCBtYW5hZ2UgPSB0YXJnZXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLW9wZW4tc2V0dGluZ3NdJyk7XHJcbiAgICBpZiAobWFuYWdlKSB7XHJcbiAgICAgIHRoaXMub3BlblNldHRpbmdzKG1hbmFnZS5kYXRhc2V0Lm9wZW5TZXR0aW5ncyB8fCAnZW50cmllcycsICdhZGQnLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLWFkZC1vcGVuXScpKSB7XHJcbiAgICAgIHRoaXMub3BlbkFkZCgnc2V0dGluZ3MnLCB7IHF1aWV0OiB0cnVlIH0pO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLXJlcGxheS1oaW50XScpKSB7XHJcbiAgICAgIHRoaXMucmVwbGF5R3JpcEhpbnQoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS1zcGxpdC1yZXNldF0nKSkge1xyXG4gICAgICB0aGlzLnBsdWdpbi5yZXNldFNwbGl0KHRoaXMuY29weUlkKTtcclxuICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKHRhcmdldC5jbG9zZXN0KCdbZGF0YS10aW1lbGluZS1leHBvcnRdJykpIHtcclxuICAgICAgdGhpcy5leHBvcnRUaW1lbGluZSgpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLXRpbWVsaW5lLWNsZWFyXScpKSB7XHJcbiAgICAgIHRoaXMuY29uZmlybUNsZWFyVGltZWxpbmUoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3Qgc2VnID0gdGFyZ2V0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtc2VnXScpO1xyXG4gICAgaWYgKHNlZykge1xyXG4gICAgICBjb25zdCBrZXkgPSBzZWcuZGF0YXNldC5zZXRTZWcgfHwgJyc7XHJcbiAgICAgIGNvbnN0IHZhbHVlID0gc2VnLmRhdGFzZXQudmFsdWUgfHwgJyc7XHJcbiAgICAgIGlmIChrZXkgPT09ICdmb3JtJyAmJiAodmFsdWUgPT09ICdmbG9hdCcgfHwgdmFsdWUgPT09ICdib3R0b20nIHx8IHZhbHVlID09PSAnbGFzdCcpKSB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uc2V0RGVmYXVsdEZvcm0odmFsdWUpO1xyXG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2V5ID09PSAnZGF5cycgJiYgKHZhbHVlID09PSAnNycgfHwgdmFsdWUgPT09ICczMCcgfHwgdmFsdWUgPT09ICc5MCcpKSB7XHJcbiAgICAgICAgdGhpcy5wbHVnaW4uc2V0VGltZWxpbmVEYXlzKE51bWJlcih2YWx1ZSkgYXMgNyB8IDMwIHwgOTApO1xyXG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2V5ID09PSAnbW90aW9uJyAmJiAodmFsdWUgPT09ICdmdWxsJyB8fCB2YWx1ZSA9PT0gJ2xpdGUnIHx8IHZhbHVlID09PSAnb2ZmJykpIHtcclxuICAgICAgICB0aGlzLnBsdWdpbi5zZXRNb3Rpb24odmFsdWUpO1xyXG4gICAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIH0gZWxzZSBpZiAoa2V5ID09PSAnc2l6ZScgJiYgKHZhbHVlID09PSAnODQwJyB8fCB2YWx1ZSA9PT0gJzcyMCcgfHwgdmFsdWUgPT09ICdsYXN0JykpIHtcclxuICAgICAgICB0aGlzLnBsdWdpbi5zZXRTaXplUHJlc2V0KHZhbHVlKTtcclxuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzKHRydWUpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICAvKiog5YaN55yL5LiA5qyh5ouW5Yqo5byV5a+877ya5a6/5Li75L6n5o+Q5L6bIHJlcGxheUdyaXBIaW50KCnvvJvmi7/kuI3liLDml7bnlZnkuqTmjqXvvIzkuI3pmLvloZ7orr7nva7lsYIgKi9cclxuICBwcml2YXRlIHJlcGxheUdyaXBIaW50KCk6IHZvaWQge1xyXG4gICAgY29uc3QgcnQgPSB0aGlzLnBsdWdpbi5jb3BpZXMuZ2V0KHRoaXMuY29weUlkKTtcclxuICAgIGNvbnN0IGhvc3QgPSBydD8uaG9zdCBhcyB1bmtub3duIGFzIHsgcmVwbGF5R3JpcEhpbnQ/OiAoKSA9PiB2b2lkIH0gfCB1bmRlZmluZWQ7XHJcbiAgICBpZiAodHlwZW9mIGhvc3Q/LnJlcGxheUdyaXBIaW50ID09PSAnZnVuY3Rpb24nKSB7XHJcbiAgICAgIGhvc3QucmVwbGF5R3JpcEhpbnQoKTtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIG5ldyBOb3RpY2UoJ+aLluWKqOW8leWvvOW+heWuv+S4u+S+p+aOpeWFpSByZXBsYXlHcmlwSGludCgpJyk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBwcml2YXRlIGhhbmRsZUlucHV0KGU6IEV2ZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XHJcbiAgICBpZiAoIWlucHV0Lm1hdGNoZXMoJ1tkYXRhLWFkZC1zZWFyY2hdJykpIHJldHVybjtcclxuICAgIHRoaXMuYWRkUXVlcnkgPSBpbnB1dC52YWx1ZTtcclxuICAgIHRoaXMucmVmcmVzaEFkZFJlc3VsdHMoKTtcclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlQ2hhbmdlKGU6IEV2ZW50KTogdm9pZCB7XHJcbiAgICBjb25zdCBpbnB1dCA9IGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQ7XHJcbiAgICBjb25zdCBrZXkgPSBpbnB1dC5kYXRhc2V0LnNldFRvZ2dsZTtcclxuICAgIGlmICgha2V5KSByZXR1cm47XHJcbiAgICBpZiAoa2V5ID09PSAnc2NyaXB0LWNvbmZpcm0nKSB7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldENvbmZpcm1TY3JpcHRzKGlucHV0LmNoZWNrZWQpO1xyXG4gICAgICByZXR1cm47XHJcbiAgICB9XHJcbiAgICBpZiAoa2V5ID09PSAnaG92ZXItZXhwYW5kJykge1xyXG4gICAgICB0aGlzLnBsdWdpbi5zZXRIb3ZlckV4cGFuZChpbnB1dC5jaGVja2VkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtleSA9PT0gJ3Jlc3RvcmUtZmxvYXQnKSB7XHJcbiAgICAgIHRoaXMucGx1Z2luLnNldFJlc3RvcmVGbG9hdChpbnB1dC5jaGVja2VkKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGtleSA9PT0gJ3JlY29yZC10aW1lbGluZScpIHtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0UmVjb3JkVGltZWxpbmUoaW5wdXQuY2hlY2tlZCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChrZXkgPT09ICdkZW5zaXR5Jykge1xyXG4gICAgICB0aGlzLnBsdWdpbi5zZXREZW5zaXR5KGlucHV0LmNoZWNrZWQgPyAnY29tZm9ydCcgOiAnbm9ybWFsJyk7XHJcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3ModHJ1ZSk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGlmIChrZXkuc3RhcnRzV2l0aCgnZW50cnk6JykpIHtcclxuICAgICAgY29uc3QgaWQgPSBrZXkuc2xpY2UoJ2VudHJ5OicubGVuZ3RoKTtcclxuICAgICAgdGhpcy5wbHVnaW4uc2V0Q29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBpZCwgIWlucHV0LmNoZWNrZWQpO1xyXG4gICAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcclxuICAgICAgdGhpcy5yZW5kZXJTZXR0aW5ncyh0cnVlKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHByaXZhdGUgaGFuZGxlS2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5sYXllcikgcmV0dXJuO1xyXG4gICAgaWYgKGUua2V5ID09PSAnRXNjYXBlJykge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XHJcbiAgICAgIHRoaXMuY2xvc2UoKTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgaWYgKGUua2V5ICE9PSAnVGFiJykgcmV0dXJuO1xyXG4gICAgLy8g54Sm54K56Zm36Zix77yaVGFiIC8gU2hpZnQrVGFiIOWcqCBsYXllciDlhoXlvqrnjq/vvIzkuI3okL3liLDog4zmma8gT2JzaWRpYW5cclxuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5mb2N1c2FibGVJbkxheWVyKCk7XHJcbiAgICBpZiAoIWl0ZW1zLmxlbmd0aCkge1xyXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XHJcbiAgICAgIHJldHVybjtcclxuICAgIH1cclxuICAgIGNvbnN0IGFjdGl2ZSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xyXG4gICAgY29uc3QgaW5zaWRlID0gISFhY3RpdmUgJiYgdGhpcy5sYXllci5jb250YWlucyhhY3RpdmUpO1xyXG4gICAgY29uc3QgZmlyc3QgPSBpdGVtc1swXTtcclxuICAgIGNvbnN0IGxhc3QgPSBpdGVtc1tpdGVtcy5sZW5ndGggLSAxXTtcclxuICAgIGUucHJldmVudERlZmF1bHQoKTtcclxuICAgIGNvbnN0IGlkeCA9IGFjdGl2ZSA/IGl0ZW1zLmluZGV4T2YoYWN0aXZlKSA6IC0xO1xyXG4gICAgaWYgKGUuc2hpZnRLZXkpIHtcclxuICAgICAgaWYgKCFpbnNpZGUgfHwgaWR4IDw9IDApIGxhc3QuZm9jdXMoKTtcclxuICAgICAgZWxzZSBpdGVtc1tpZHggLSAxXS5mb2N1cygpO1xyXG4gICAgfSBlbHNlIGlmICghaW5zaWRlIHx8IGlkeCA9PT0gaXRlbXMubGVuZ3RoIC0gMSkge1xyXG4gICAgICBmaXJzdC5mb2N1cygpO1xyXG4gICAgfSBlbHNlIGlmIChpZHggPCAwKSB7XHJcbiAgICAgIGZpcnN0LmZvY3VzKCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBpdGVtc1tpZHggKyAxXS5mb2N1cygpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcHJpdmF0ZSByZW5kZXJBZGQoKTogdm9pZCB7XHJcbiAgICBpZiAoIXRoaXMubGF5ZXIgfHwgdGhpcy5tb2RlICE9PSAnYWRkJykgcmV0dXJuO1xyXG4gICAgdGhpcy5tb3VudCh0aGlzLmFkZEhUTUwoKSwgeyBxdWlldDogdHJ1ZSB9KTtcclxuICAgIHRoaXMuZm9jdXNBZGRTZWFyY2goKTtcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIOiuvue9ruWxguWOn+WcsOabtOaWsO+8muWkjeeUqCBsYXllciDkuI7pga7nvanvvIzlj6rmm7/mjaIgYC5iemhtLXNldC1wYW5lYCDnmoQgaW5uZXJIVE1M77yMXHJcbiAgICog5LiN5pW056qX6YeN5oyC77yI5LiN6YeN5pKt5YWl5Zy644CB5LiN57yp5pS+77yJ77yb5L+d55WZ5rua5Yqo5L2N572u77yM6YeN57uY5ZCO5oyJIGtleSDmgaLlpI3nhKbngrnjgIJcclxuICAgKi9cclxuICBwcml2YXRlIHJlbmRlclNldHRpbmdzKHByZXNlcnZlU2Nyb2xsID0gZmFsc2UpOiB2b2lkIHtcclxuICAgIGlmICghdGhpcy5sYXllciB8fCB0aGlzLm1vZGUgIT09ICdzZXR0aW5ncycpIHJldHVybjtcclxuICAgIGNvbnN0IHBhbmUgPSB0aGlzLmxheWVyLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtcGFuZScpO1xyXG4gICAgaWYgKCFwYW5lKSB7XHJcbiAgICAgIC8vIOWFnOW6le+8mnBhbmUg5Lii5aSx5omN5pW056qX5o2i77yM5bm26Lez6L+H5YWl5Zy6XHJcbiAgICAgIHRoaXMubW91bnQodGhpcy5zZXR0aW5nc0hUTUwoKSwgeyBxdWlldDogdHJ1ZSB9KTtcclxuICAgICAgcmV0dXJuO1xyXG4gICAgfVxyXG4gICAgY29uc3QgdG9wID0gcHJlc2VydmVTY3JvbGwgPyBwYW5lLnNjcm9sbFRvcCA6IDA7XHJcbiAgICBjb25zdCBmb2N1c0tleSA9IHRoaXMuY2FwdHVyZUZvY3VzS2V5KCk7XHJcbiAgICBwYW5lLmlubmVySFRNTCA9IHRoaXMuc2V0dGluZ3NQYW5lSFRNTCgpO1xyXG4gICAgdGhpcy5zeW5jU2V0VGFicygpO1xyXG4gICAgdGhpcy5oeWRyYXRlSWNvbnMocGFuZSk7XHJcbiAgICBwYW5lLnNjcm9sbFRvcCA9IHRvcDtcclxuICAgIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSB0b3A7XHJcbiAgICB0aGlzLnJlc3RvcmVGb2N1cyhmb2N1c0tleSk7XHJcbiAgfVxyXG5cclxuICAvKiog5Y6f5Zyw5pu05paw5ZCO5ZCM5q2l5bem5L6n5a+86Iiq55qE6YCJ5Lit5oCB77yI5a+86Iiq5oyJ6ZKu5pys6Lqr5LiN6YeN57uY77yJICovXHJcbiAgcHJpdmF0ZSBzeW5jU2V0VGFicygpOiB2b2lkIHtcclxuICAgIHRoaXMubGF5ZXI/LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1zZXQtdGFiXScpLmZvckVhY2goKGJ0bikgPT4ge1xyXG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS1pcy1vbicsIGJ0bi5kYXRhc2V0LnNldFRhYiA9PT0gdGhpcy5zZXRUYWIpO1xyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICAvKiog57uZ6Z2i5p2/L+iuvue9rumhteWkjeeUqO+8muaKiuiuvue9ruWxgua7muWKqOS9jee9rueVmeS9jyAqL1xyXG4gIHByaXZhdGUgY2FwdHVyZVNldHRpbmdzU2Nyb2xsKCk6IHZvaWQge1xyXG4gICAgY29uc3QgcGFuZSA9IHRoaXMubGF5ZXI/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1zZXQtcGFuZScpO1xyXG4gICAgaWYgKHBhbmUpIHRoaXMuc2V0dGluZ3NTY3JvbGwgPSBwYW5lLnNjcm9sbFRvcDtcclxuICB9XHJcbn1cclxuIiwgIi8qKlxuICog5YaF572u5YWl5Y+j77ya5LiJ5Liq5bey5LiK5p6255qE6YWN5aWX5o+S5Lu277yIYnogcmVhZGVyIC8gYnogcmV2aWV3IC8gYnogYmlsbO+8ieOAglxuICpcbiAqIEhvbWUg5LiN5riy5p+T5a6D5Lus55qE5Lu75L2V5YaF5a6577yM5Y+q5YGa5Lik5Lu25LqL77yaXG4gKiAgMS4g6K+75pys5py654q25oCB77yI6KOF5rKh6KOF44CB5ZCv55So5rKh5ZCv55So77yJ4oaSIOWFpeWPo+ihjOeahOeBsOWMluS4juihjOWwvueBsOWtl++8m1xuICogIDIuIOayoeijheaXtuS4gOmUruijhSDigJTigJQg5LiOIGJ6IOW8leWvvOmhteWQjOS4gOadoemTvui3r++8mkdpdEh1YiDkuLvpgJrpgZPvvIjlhY0gdGFnIOWIq+WQje+8iVxuICogICAgIOKGkiDnoIHkupHlpIfnlKjvvIzlhpkgbWFpbi5qcyAvIHN0eWxlcy5jc3MgLyBtYW5pZmVzdC5qc29u77yM5pyA5ZCO6L2v5Yqg6L295ZCv55So44CCXG4gKlxuICog5a6J6KOF6ZO+6Lev5LuOIGJ6IOeahCBjb3JlL3JlYWRlci1pbnN0YWxsIOeyvueugOiAjOadpe+8jOWPquS/neeVmSBIb21lIOeUqOW+l+WIsOeahOmCo+mDqOWIhuOAglxuICog5LiJ5Liq5o+S5Lu255qE5beu5byC5YWo5ZyoIENPTVBBTklPTlMg55qE5LiJ6KGM5pWw5o2u6YeM77yM5Yqg56ys5Zub5Liq5o+S5Lu25Y+q5Yqg5LiA6KGM44CCXG4gKi9cbmltcG9ydCB7IHJlcXVlc3RVcmwgfSBmcm9tICdvYnNpZGlhbic7XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOaPkuS7tuaPj+i/sCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvblNwZWMge1xuICAvKiogT2JzaWRpYW4g5o+S5Lu2IGlk77yIPSDnpL7ljLrnm67lvZXplK4gPSDlhbYgbWFuaWZlc3QuaWTvvIkgKi9cbiAgaWQ6IHN0cmluZztcbiAgLyoqIOWxleekuuWQje+8iOWuieijheeql+WJr+mimOeUqO+8iSAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiDpppbpobXlhaXlj6PlkI0gKi9cbiAgZW50cnlOYW1lOiBzdHJpbmc7XG4gIC8qKiDlhaXlj6Plia/popjvvIjlt7Llronoo4Xml7booYzlsL7nmoTngbDlrZfvvIkgKi9cbiAgZGVzYzogc3RyaW5nO1xuICAvKiogbHVjaWRlIOWbvuagh+WQjSAqL1xuICBpY29uOiBzdHJpbmc7XG4gIC8qKiDlr7nmlrnmj5Lku7bnmoTkuLvpnaLmnb/lkb3ku6QgKi9cbiAgY29tbWFuZDogc3RyaW5nO1xuICAvKiog5rqQ56CB5LuT5bqT77yI5LiOIGJ6IOeahCBSRVBPX1NMVUcg5LiN5piv5ZCM5LiA5Liq77yJICovXG4gIHJlcG9TbHVnOiBzdHJpbmc7XG4gIC8qKiDnoIHkupHplZzlg4/vvIjlpIfnlKjpgJrpgZPvvIkgKi9cbiAgZ2l0ZWVTbHVnOiBzdHJpbmc7XG59XG5cbi8qKiDpobrluo/mnInlkKvkuYnvvJpyZWFkZXIg4oaSIHJldmlldyDmnInnnJ/lrp7kvp3otZbvvIjlpI3kuaDnmoTljaHmnaXoh6rpmIXor7vnmoTliJLnur/vvInvvIxiaWxsIOeLrOeri+aOkuacgOWQjiAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTlM6IHJlYWRvbmx5IENvbXBhbmlvblNwZWNbXSA9IFtcbiAge1xuICAgIGlkOiAnYnotcmVhZGVyJyxcbiAgICBuYW1lOiAnYnogcmVhZGVyJyxcbiAgICBlbnRyeU5hbWU6ICfor7vkuaYnLFxuICAgIGRlc2M6ICdFUFVCIC8gUERGIMK3IOWIkue6vyDCtyDlkKzkuaYnLFxuICAgIGljb246ICdib29rLW9wZW4tdGV4dCcsXG4gICAgY29tbWFuZDogJ2J6LXJlYWRlcjpvcGVuJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LXJlYWRlcicsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1yZWFkZXInLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiei1yZXZpZXcnLFxuICAgIG5hbWU6ICdieiByZXZpZXcnLFxuICAgIGVudHJ5TmFtZTogJ+WkjeS5oCcsXG4gICAgZGVzYzogJ+WIsOacn+WNoeeJh+mYn+WIlycsXG4gICAgaWNvbjogJ3JlcGVhdC0yJyxcbiAgICBjb21tYW5kOiAnYnotcmV2aWV3OnJldmlldy1vcGVuJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LXJldmlldycsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1yZXZpZXcnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiei1iaWxsJyxcbiAgICBuYW1lOiAnYnogYmlsbCcsXG4gICAgZW50cnlOYW1lOiAn6K6w6LSm5pysJyxcbiAgICBkZXNjOiAn5pS25pSvIMK3IOWIhuexuyDCtyDliIbmnpAnLFxuICAgIGljb246ICd3YWxsZXQnLFxuICAgIGNvbW1hbmQ6ICdiei1iaWxsOm9wZW4taG9tZScsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1iaWxsJyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LWJpbGwnLFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvbk9mKGlkOiBzdHJpbmcpOiBDb21wYW5pb25TcGVjIHwgbnVsbCB7XG4gIHJldHVybiBDT01QQU5JT05TLmZpbmQoKHNwZWMpID0+IHNwZWMuaWQgPT09IGlkKSA/PyBudWxsO1xufVxuXG4vKiog5LiJ5Liq5YaF572u5YWl5Y+j55qE5Zu+5qCH6Imy77yI5LiOIGJ6IOmmlumhtSBET01BSU5fRE9UIOWQjOWAvO+8iSAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTl9DT0xPUjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2J6LXJlYWRlcic6ICcjOGE2YTNhJyxcbiAgJ2J6LXJldmlldyc6ICcjN2M1Y2Q2JyxcbiAgJ2J6LWJpbGwnOiAnIzVmN2Y1NycsXG59O1xuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDlsI/lt6XlhbcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZnVuY3Rpb24gd2l0aFRpbWVvdXQ8VD4ocDogUHJvbWlzZTxUPiwgbXM6IG51bWJlciwgbGFiZWw6IHN0cmluZyk6IFByb21pc2U8VD4ge1xuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiByZWplY3QobmV3IEVycm9yKGDor7fmsYLotoXml7bvvIgke2xhYmVsfe+8jCR7bXN9bXPvvIlgKSksIG1zKTtcbiAgICBwLnRoZW4oXG4gICAgICAodikgPT4geyBjbGVhclRpbWVvdXQodGltZXIpOyByZXNvbHZlKHYpOyB9LFxuICAgICAgKGUpID0+IHsgY2xlYXJUaW1lb3V0KHRpbWVyKTsgcmVqZWN0KGUpOyB9LFxuICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemVWZXJzaW9uKHZlcnNpb246IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcodmVyc2lvbiB8fCAnJykudHJpbSgpLnJlcGxhY2UoL15bdlZdLywgJycpO1xufVxuXG5mdW5jdGlvbiBjb21wYXJlVmVyc2lvbnMoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuICBjb25zdCBwYSA9IG5vcm1hbGl6ZVZlcnNpb24oYSkuc3BsaXQoJy4nKTtcbiAgY29uc3QgcGIgPSBub3JtYWxpemVWZXJzaW9uKGIpLnNwbGl0KCcuJyk7XG4gIGNvbnN0IG4gPSBNYXRoLm1heChwYS5sZW5ndGgsIHBiLmxlbmd0aCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgY29uc3QgeCA9IHBhcnNlSW50KHBhW2ldIHx8ICcwJywgMTApIHx8IDA7XG4gICAgY29uc3QgeSA9IHBhcnNlSW50KHBiW2ldIHx8ICcwJywgMTApIHx8IDA7XG4gICAgaWYgKHggIT09IHkpIHJldHVybiB4ID4geSA/IDEgOiAtMTtcbiAgfVxuICByZXR1cm4gMDtcbn1cblxuZnVuY3Rpb24gbWVzc2FnZU9mKGU6IHVua25vd24pOiBzdHJpbmcge1xuICBjb25zdCBtID0gZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUgfHwgJycpO1xuICByZXR1cm4gbS5sZW5ndGggPiAxNjAgPyBgJHttLnNsaWNlKDAsIDE2MCl94oCmYCA6IG07XG59XG5cbmZ1bmN0aW9uIHRyaW1TbGFzaGVzKHA6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocCB8fCAnJykucmVwbGFjZSgvXltcXFxcL10rfFtcXFxcL10rJC9nLCAnJyk7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IGFwcCDlvaLnirYgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIEFkYXB0ZXJMaWtlIHtcbiAgcmVhZD86IChwOiBzdHJpbmcpID0+IFByb21pc2U8c3RyaW5nPjtcbiAgd3JpdGU/OiAocDogc3RyaW5nLCBkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIG1rZGlyPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgcmVuYW1lPzogKGE6IHN0cmluZywgYjogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICByZW1vdmU/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBleGlzdHM/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPGJvb2xlYW4+O1xufVxuXG5pbnRlcmZhY2UgTWFuaWZlc3RSZWNvcmQge1xuICBkaXI/OiBzdHJpbmc7XG4gIHZlcnNpb24/OiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBQbHVnaW5zTGlrZSB7XG4gIG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIE1hbmlmZXN0UmVjb3JkPjtcbiAgZW5hYmxlZFBsdWdpbnM/OiBTZXQ8c3RyaW5nPiB8IHN0cmluZ1tdO1xuICBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGxvYWRNYW5pZmVzdHM/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbiAgZW5hYmxlUGx1Z2luQW5kU2F2ZT86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBlbmFibGVQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgc2F2ZUNvbmZpZz86ICgpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xufVxuXG5mdW5jdGlvbiBhZGFwdGVyT2YoYXBwOiB1bmtub3duKTogQWRhcHRlckxpa2UgfCBudWxsIHtcbiAgcmV0dXJuIChhcHAgYXMgeyB2YXVsdD86IHsgYWRhcHRlcj86IEFkYXB0ZXJMaWtlIH0gfSk/LnZhdWx0Py5hZGFwdGVyID8/IG51bGw7XG59XG5cbmZ1bmN0aW9uIHBsdWdpbnNPZihhcHA6IHVua25vd24pOiBQbHVnaW5zTGlrZSB8IG51bGwge1xuICByZXR1cm4gKGFwcCBhcyB7IHBsdWdpbnM/OiBQbHVnaW5zTGlrZSB9KT8ucGx1Z2lucyA/PyBudWxsO1xufVxuXG5mdW5jdGlvbiBjb25maWdEaXJPZihhcHA6IHVua25vd24pOiBzdHJpbmcge1xuICBjb25zdCByYXcgPSBTdHJpbmcoKGFwcCBhcyB7IHZhdWx0PzogeyBjb25maWdEaXI/OiBzdHJpbmcgfSB9KT8udmF1bHQ/LmNvbmZpZ0RpciB8fCAnLm9ic2lkaWFuJyk7XG4gIHJldHVybiB0cmltU2xhc2hlcyhyYXcpIHx8ICcub2JzaWRpYW4nO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDnirbmgIHor7vlj5YgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuLyoqIHZhdWx0IOmHjOS4gOS4qumFjeWll+aPkuS7tueahOiQveS9jeeKtuaAgSAqL1xuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25TdGF0ZSB7XG4gIGlkOiBzdHJpbmc7XG4gIC8qKiB2YXVsdCDnm7jlr7nmj5Lku7bnm67lvZXvvIhPYnNpZGlhbiDorrDlvZXnmoTnnJ/lrp7nm67lvZXkvJjlhYjvvIkgKi9cbiAgZGlyOiBzdHJpbmc7XG4gIGluc3RhbGxlZDogYm9vbGVhbjtcbiAgLyoqIOejgeebmOS4iueahOeJiOacrO+8iOivu+S4jeWIsCA9IOepuuS4su+8iSAqL1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIC8qKiDnm67lvZXlnKjjgIHkvYYgbWFuaWZlc3QuanNvbiDor7vkuI3lh7ov5LiN5piv6L+Z5Liq5o+S5Lu277yI5Y2K6KOF5oiW5Z2P5LqG77yM5bu66K6u6YeN6KOF77yJICovXG4gIGJyb2tlbjogYm9vbGVhbjtcbn1cblxuLyoqIOaPkuS7tueahOebruW9le+8iHZhdWx0IOebuOWvue+8ie+8mk9ic2lkaWFuIOa4heWNleiusOW9leeahOi3r+W+hOS8mOWFiO+8jOWFtuasoeagh+WHhuS9jee9riAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBsdWdpbkRpck9mKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIGNvbnN0IGZyb21NYW5pZmVzdHMgPSB0cmltU2xhc2hlcyhTdHJpbmcocGx1Z2luc09mKGFwcCk/Lm1hbmlmZXN0cz8uW3NwZWMuaWRdPy5kaXIgfHwgJycpKTtcbiAgaWYgKGZyb21NYW5pZmVzdHMpIHJldHVybiBmcm9tTWFuaWZlc3RzO1xuICByZXR1cm4gYCR7Y29uZmlnRGlyT2YoYXBwKX0vcGx1Z2lucy8ke3NwZWMuaWR9YDtcbn1cblxuLyoqIE9ic2lkaWFuIOaYr+WQpuWQr+eUqOS6hui/meS4quaPkuS7tu+8iOWGhemDqCBBUEnvvJvmi7/kuI3liLDmjInjgIzmsqHlkK/nlKjjgI3nrpfvvIkgKi9cbmZ1bmN0aW9uIGlzUGx1Z2luRW5hYmxlZChhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBib29sZWFuIHtcbiAgY29uc3QgcGx1Z2lucyA9IHBsdWdpbnNPZihhcHApO1xuICBpZiAoIXBsdWdpbnMpIHJldHVybiBmYWxzZTtcbiAgY29uc3QgZW5hYmxlZCA9IHBsdWdpbnMuZW5hYmxlZFBsdWdpbnM7XG4gIGlmIChlbmFibGVkICYmIHR5cGVvZiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuaGFzID09PSAnZnVuY3Rpb24nKSB7XG4gICAgcmV0dXJuIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5oYXMoc3BlYy5pZCk7XG4gIH1cbiAgaWYgKEFycmF5LmlzQXJyYXkoZW5hYmxlZCkpIHJldHVybiBlbmFibGVkLmluY2x1ZGVzKHNwZWMuaWQpO1xuICByZXR1cm4gISFwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXTtcbn1cblxuLyoqXG4gKiDor7vmnKzmnLrnirbmgIHvvIjlj6ror7vno4Hnm5ggKyDlhoXlrZjmuIXljZXvvIzkuI3ogZTnvZHvvInjgIJcbiAqIOejgeebmOaYr+WUr+S4gOecn+WAvO+8muWGheWtmOa4heWNleWPr+iDveeVmeedgOOAjOebruW9leW3suiiq+WIoOaOieOAjeeahOaXp+iusOW9leOAglxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZENvbXBhbmlvblN0YXRlKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uU3RhdGU+IHtcbiAgY29uc3QgcmVjb3JkID0gcGx1Z2luc09mKGFwcCk/Lm1hbmlmZXN0cz8uW3NwZWMuaWRdO1xuICBjb25zdCBkaXIgPSBwbHVnaW5EaXJPZihhcHAsIHNwZWMpO1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG5cbiAgbGV0IGluc3RhbGxlZCA9ICEhcmVjb3JkO1xuICBsZXQgdmVyc2lvbiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKHJlY29yZD8udmVyc2lvbiB8fCAnJykpO1xuICBsZXQgZmlsZU9rID0gZmFsc2U7XG5cbiAgaWYgKGFkYXB0ZXI/LnJlYWQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmF3ID0gYXdhaXQgYWRhcHRlci5yZWFkKGAke2Rpcn0vbWFuaWZlc3QuanNvbmApO1xuICAgICAgY29uc3QganNvbiA9IEpTT04ucGFyc2UocmF3KSBhcyB7IGlkPzogc3RyaW5nOyB2ZXJzaW9uPzogc3RyaW5nIH07XG4gICAgICBpZiAoanNvbiAmJiBqc29uLmlkID09PSBzcGVjLmlkKSB7XG4gICAgICAgIGZpbGVPayA9IHRydWU7XG4gICAgICAgIGluc3RhbGxlZCA9IHRydWU7XG4gICAgICAgIGNvbnN0IHYgPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhqc29uLnZlcnNpb24gfHwgJycpKTtcbiAgICAgICAgaWYgKHYpIHZlcnNpb24gPSB2O1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5pyq5a6J6KOFIC8g5paH5Lu25Z2P5LqG77ya55SxIGJyb2tlbiDliKTmja7lhZwgKi9cbiAgICB9XG4gIH1cblxuICAvLyBudWxsID0g5rKh5p+l5oiQ77yIYWRhcHRlciDmnKrlsLHnu6ogLyDmipvplJnvvInvvJrkuI3mi7/lroPopobnm5blhoXlrZjmuIXljZXnmoTliKTmlq1cbiAgbGV0IGRpckV4aXN0czogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuICBpZiAoIWZpbGVPayAmJiBhZGFwdGVyPy5leGlzdHMpIHtcbiAgICB0cnkge1xuICAgICAgZGlyRXhpc3RzID0gYXdhaXQgYWRhcHRlci5leGlzdHMoZGlyKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGRpckV4aXN0cyA9IG51bGw7XG4gICAgfVxuICB9XG4gIGlmIChkaXJFeGlzdHMgIT09IG51bGwpIGluc3RhbGxlZCA9IGZpbGVPayB8fCBkaXJFeGlzdHM7XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogc3BlYy5pZCxcbiAgICBkaXIsXG4gICAgaW5zdGFsbGVkLFxuICAgIHZlcnNpb24sXG4gICAgZW5hYmxlZDogaXNQbHVnaW5FbmFibGVkKGFwcCwgc3BlYyksXG4gICAgYnJva2VuOiAhZmlsZU9rICYmIGluc3RhbGxlZCAmJiAhcmVjb3JkLFxuICB9O1xufVxuXG4vKiog6KOF5aW95LiU5Y+v55So77yI5pyq6KOFIC8g5Y2K6KOF6YO95LiN566X77yJICovXG5leHBvcnQgZnVuY3Rpb24gaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlOiBDb21wYW5pb25TdGF0ZSk6IGJvb2xlYW4ge1xuICByZXR1cm4gc3RhdGUuaW5zdGFsbGVkICYmICFzdGF0ZS5icm9rZW47XG59XG5cbi8qKiDlhaXlj6PooYzlsL7nmoTngbDlrZfvvIjmnKroo4Xml7bmj5DnpLrlronoo4XvvJvlt7Loo4XmnKrlkK/nlKjml7bmj5DnpLrlkK/nlKjvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25CYWRnZShzdGF0ZTogQ29tcGFuaW9uU3RhdGUgfCBudWxsIHwgdW5kZWZpbmVkLCBzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgaWYgKCFzdGF0ZSkgcmV0dXJuIHNwZWMuZGVzYztcbiAgaWYgKCFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpKSByZXR1cm4gJ+acquWuieijhSDCtyDngrnlh7vlronoo4UnO1xuICBpZiAoIXN0YXRlLmVuYWJsZWQpIHJldHVybiAn5bey5a6J6KOFIMK3IOeCueWHu+WQr+eUqCc7XG4gIHJldHVybiBzcGVjLmRlc2M7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOacgOaWsOeJiO+8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQ29tcGFuaW9uUmVsZWFzZSB7XG4gIHZlcnNpb246IHN0cmluZztcbiAgbWFuaWZlc3RUZXh0OiBzdHJpbmc7XG4gIHRhZzogc3RyaW5nO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuY29uc3QgTUFOSUZFU1RfVElNRU9VVF9NUyA9IDgwMDA7XG5jb25zdCBNQUlOX1RJTUVPVVRfTVMgPSA2MDAwMDtcbmNvbnN0IFNUWUxFU19USU1FT1VUX01TID0gMzAwMDA7XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoVGV4dCh1cmw6IHN0cmluZywgdGltZW91dE1zOiBudW1iZXIsIGxhYmVsOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICBjb25zdCB3b3JrID0gcmVxdWVzdFVybCh7IHVybCwgbWV0aG9kOiAnR0VUJywgdGhyb3c6IGZhbHNlIH0pLnRoZW4oKHIpID0+IHtcbiAgICBjb25zdCBzdGF0dXMgPSBOdW1iZXIoKHIgYXMgeyBzdGF0dXM/OiBudW1iZXIgfSk/LnN0YXR1cykgfHwgMDtcbiAgICBpZiAoc3RhdHVzIDwgMjAwIHx8IHN0YXR1cyA+PSAzMDApIHRocm93IG5ldyBFcnJvcihgSFRUUCAke3N0YXR1c31gKTtcbiAgICByZXR1cm4gU3RyaW5nKChyIGFzIHsgdGV4dD86IHN0cmluZyB9KT8udGV4dCB8fCAnJyk7XG4gIH0pO1xuICByZXR1cm4gd2l0aFRpbWVvdXQod29yaywgdGltZW91dE1zLCBsYWJlbCk7XG59XG5cbmZ1bmN0aW9uIHBhcnNlTWFuaWZlc3QodGV4dDogc3RyaW5nLCBjaGFubmVsOiBzdHJpbmcsIHNwZWM6IENvbXBhbmlvblNwZWMpOiB7IHZlcnNpb246IHN0cmluZyB9IHtcbiAgbGV0IGpzb246IHVua25vd247XG4gIHRyeSB7XG4gICAganNvbiA9IEpTT04ucGFyc2UodGV4dCk7XG4gIH0gY2F0Y2gge1xuICAgIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDov5Tlm57nmoTkuI3mmK8gbWFuaWZlc3QuanNvbu+8iOWPr+iDveiiq+S7o+eQhuaIlumVnOWDj+aUueWGme+8iWApO1xuICB9XG4gIGNvbnN0IG9iaiA9IGpzb24gYXMgeyBpZD86IHN0cmluZzsgdmVyc2lvbj86IHN0cmluZyB9O1xuICBpZiAoIW9iaiB8fCBvYmouaWQgIT09IHNwZWMuaWQpIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDnmoTmuIXljZUgaWQg5LiN5pivICR7c3BlYy5pZH1gKTtcbiAgY29uc3QgdmVyc2lvbiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKG9iai52ZXJzaW9uIHx8ICcnKSk7XG4gIGlmICghdmVyc2lvbikgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOeahOa4heWNleayoeacieeJiOacrOWPt2ApO1xuICByZXR1cm4geyB2ZXJzaW9uIH07XG59XG5cbmZ1bmN0aW9uIGdpdGh1YkxhdGVzdE9mKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0aHViLmNvbS8ke3NwZWMucmVwb1NsdWd9L3JlbGVhc2VzL2xhdGVzdC9kb3dubG9hZGA7XG59XG5cbmZ1bmN0aW9uIGdpdGVlQmFzZU9mKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0ZWUuY29tLyR7c3BlYy5naXRlZVNsdWd9YDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3RGcm9tR2l0aHViKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChgJHtnaXRodWJMYXRlc3RPZihzcGVjKX0vbWFuaWZlc3QuanNvbmAsIE1BTklGRVNUX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0g5pyA5paw54mI5riF5Y2VYCk7XG4gIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAnR2l0SHViJywgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnOiB2ZXJzaW9uLCB2aWE6ICdnaXRodWInIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0RnJvbUdpdGVlKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgbGV0IHRhZyA9ICcnO1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IGZldGNoVGV4dChcbiAgICAgIGBodHRwczovL2dpdGVlLmNvbS9hcGkvdjUvcmVwb3MvJHtzcGVjLmdpdGVlU2x1Z30vcmVsZWFzZXMvbGF0ZXN0YCxcbiAgICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgICBgJHtzcGVjLm5hbWV9IOacgOaWsOeJiO+8iOeggeS6kSBBUEnvvIlgLFxuICAgICk7XG4gICAgdGFnID0gU3RyaW5nKChKU09OLnBhcnNlKHJhdykgYXMgeyB0YWdfbmFtZT86IHN0cmluZyB9KT8udGFnX25hbWUgfHwgJycpO1xuICB9IGNhdGNoIHtcbiAgICAvKiBBUEkg6ZmQ5rWBIC8g5aSx6LSl77ya5LiL6Z2i55SoIHJhdyBtYXN0ZXIg5YWc5bqVICovXG4gIH1cbiAgaWYgKHRhZykge1xuICAgIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgICBgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmVsZWFzZXMvZG93bmxvYWQvJHtlbmNvZGVVUklDb21wb25lbnQodGFnKX0vbWFuaWZlc3QuanNvbmAsXG4gICAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgICAgYCR7c3BlYy5uYW1lfSDmuIXljZXvvIjnoIHkupEgUmVsZWFzZe+8iWAsXG4gICAgKTtcbiAgICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ+eggeS6kScsIHNwZWMpO1xuICAgIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnLCB2aWE6ICdnaXRlZScgfTtcbiAgfVxuICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgIGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yYXcvbWFzdGVyL21hbmlmZXN0Lmpzb25gLFxuICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgYCR7c3BlYy5uYW1lfSDmuIXljZXvvIjnoIHkupEgcmF377yJYCxcbiAgKTtcbiAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICfnoIHkupEgcmF3Jywgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb24sIG1hbmlmZXN0VGV4dDogdGV4dCwgdGFnOiB2ZXJzaW9uLCB2aWE6ICdnaXRlZScgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3Qoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICB0cnkge1xuICAgIHJldHVybiBhd2FpdCBmZXRjaExhdGVzdEZyb21HaXRodWIoc3BlYyk7XG4gIH0gY2F0Y2ggKGdoRXJyKSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBmZXRjaExhdGVzdEZyb21HaXRlZShzcGVjKTtcbiAgICB9IGNhdGNoIChnZUVycikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGDkuKTmnaHpgJrpgZPpg73mi7/kuI3liLDmnIDmlrDniYjvvJpHaXRIdWIgJHttZXNzYWdlT2YoZ2hFcnIpfe+8m+eggeS6kSAke21lc3NhZ2VPZihnZUVycil9YCk7XG4gICAgfVxuICB9XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOS4i+i9vSAvIOWGmeebmCAvIOWQr+eUqCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQ29tcGFuaW9uQXNzZXRzIHtcbiAgbWFpbkpzOiBzdHJpbmc7XG4gIHN0eWxlczogc3RyaW5nO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hBc3NldHNGcm9tKGJhc2U6IHN0cmluZywgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8eyBtYWluSnM6IHN0cmluZzsgc3R5bGVzOiBzdHJpbmcgfT4ge1xuICBjb25zdCBtYWluSnMgPSBhd2FpdCBmZXRjaFRleHQoYCR7YmFzZX0vbWFpbi5qc2AsIE1BSU5fVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSBtYWluLmpzYCk7XG4gIGNvbnN0IHN0eWxlcyA9IGF3YWl0IGZldGNoVGV4dChgJHtiYXNlfS9zdHlsZXMuY3NzYCwgU1RZTEVTX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0gc3R5bGVzLmNzc2ApO1xuICByZXR1cm4geyBtYWluSnMsIHN0eWxlcyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBkb3dubG9hZEFzc2V0cyhzcGVjOiBDb21wYW5pb25TcGVjLCB0YWc6IHN0cmluZyk6IFByb21pc2U8Q29tcGFuaW9uQXNzZXRzPiB7XG4gIHRyeSB7XG4gICAgY29uc3QgYSA9IGF3YWl0IGZldGNoQXNzZXRzRnJvbShnaXRodWJMYXRlc3RPZihzcGVjKSwgc3BlYyk7XG4gICAgcmV0dXJuIHsgLi4uYSwgdmlhOiAnZ2l0aHViJyB9O1xuICB9IGNhdGNoIChnaEVycikge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBhID0gYXdhaXQgZmV0Y2hBc3NldHNGcm9tKGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yZWxlYXNlcy9kb3dubG9hZC8ke2VuY29kZVVSSUNvbXBvbmVudCh0YWcpfWAsIHNwZWMpO1xuICAgICAgcmV0dXJuIHsgLi4uYSwgdmlhOiAnZ2l0ZWUnIH07XG4gICAgfSBjYXRjaCAoZ2VFcnIpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihg5Lik5Lu25aWX5LiL6L295aSx6LSl77yaR2l0SHViICR7bWVzc2FnZU9mKGdoRXJyKX3vvJvnoIHkupEgJHttZXNzYWdlT2YoZ2VFcnIpfWApO1xuICAgIH1cbiAgfVxufVxuXG5mdW5jdGlvbiBhc3NlcnRBc3NldChuYW1lOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgbWluQnl0ZXM6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIXRleHQgfHwgdGV4dC5sZW5ndGggPCBtaW5CeXRlcykgdGhyb3cgbmV3IEVycm9yKGAke25hbWV9IOWGheWuueS4jeWujOaVtO+8iCR7dGV4dC5sZW5ndGh9IOWtl+iKgu+8iWApO1xuICBjb25zdCBoZWFkID0gdGV4dC5zbGljZSgwLCAyMDApLnRvTG93ZXJDYXNlKCk7XG4gIGlmIChoZWFkLmluY2x1ZGVzKCc8IWRvY3R5cGUgaHRtbCcpIHx8IGhlYWQuaW5jbHVkZXMoJzxodG1sJykpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0g5ou/5Yiw55qE5piv572R6aG16ICM5LiN5piv5paH5Lu277yI6YCa6YGT6KKr5Yqr5oyB5oiW6ZWc5YOP6YWN6ZSZ77yJYCk7XG4gIH1cbn1cblxuLyoqIOmAkOe6pyBta2Rpcu+8iE9ic2lkaWFuIOeahCBhZGFwdGVyLm1rZGlyIOS4jeS/neivgemAkuW9kuW7uueItue6p++8iSAqL1xuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRGlyKGFwcDogdW5rbm93biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuICBpZiAoIWFkYXB0ZXI/Lm1rZGlyKSByZXR1cm47XG4gIGxldCBjdXIgPSAnJztcbiAgZm9yIChjb25zdCBwYXJ0IG9mIGRpci5zcGxpdCgnLycpLmZpbHRlcihCb29sZWFuKSkge1xuICAgIGN1ciA9IGN1ciA/IGAke2N1cn0vJHtwYXJ0fWAgOiBwYXJ0O1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBhZGFwdGVyLm1rZGlyKGN1cik7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDlt7LlrZjlnKggKi9cbiAgICB9XG4gIH1cbn1cblxuLyoqIOWFiOiQvSAuYnotdG1wIOWGjSByZW5hbWUg6KaG55uW77ybcmVuYW1lIOWksei0pemAgOWbnuebtOWGmSAqL1xuYXN5bmMgZnVuY3Rpb24gd3JpdGVWYXVsdFRleHQoYXBwOiB1bmtub3duLCBwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG4gIGlmICghYWRhcHRlcj8ud3JpdGUpIHRocm93IG5ldyBFcnJvcign5b2T5YmN546v5aKD5peg5rOV5YaZ5YWl5o+S5Lu25paH5Lu277yI6ZyA6KaB5Zyo5qGM6Z2i56uv5pON5L2c77yJJyk7XG4gIGNvbnN0IHRtcCA9IGAke3BhdGh9LmJ6LXRtcGA7XG4gIGF3YWl0IGFkYXB0ZXIud3JpdGUodG1wLCB0ZXh0KTtcbiAgaWYgKGFkYXB0ZXIucmVuYW1lKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGFkYXB0ZXIucmVuYW1lKHRtcCwgcGF0aCk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDpgIDlm57nm7TlhpkgKi9cbiAgICB9XG4gIH1cbiAgYXdhaXQgYWRhcHRlci53cml0ZShwYXRoLCB0ZXh0KTtcbiAgdHJ5IHtcbiAgICBhd2FpdCBhZGFwdGVyLnJlbW92ZT8uKHRtcCk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIOW5guetiSAqL1xuICB9XG59XG5cbi8qKiDova/liqDovb3vvJrpppbmrKHlronoo4Xml7blhoXlrZjmuIXljZXov5jmsqHov5nkuKrnm67lvZXvvIzlhYjliLfmlrDlho3lkK/nlKggKi9cbmFzeW5jIGZ1bmN0aW9uIGVuYWJsZVBsdWdpbihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgcGx1Z2lucyA9IHBsdWdpbnNPZihhcHApO1xuICBpZiAoIXBsdWdpbnMpIHJldHVybiBmYWxzZTtcbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSByZXR1cm4gdHJ1ZTtcbiAgLy8g5bey5ZCv55So5L2G5a6e5L6L5rKh5Yqg6L2977yI6YWN572u5YaZ552A5byA44CB5a6e6ZmF5rKh5Yqg6L2977yJ77ya5YWI5YWz5o6J5YaN5byA77yMZW5hYmxlUGx1Z2luQW5kU2F2ZSDmiY3kvJrnnJ/mraMgbG9hZFxuICBpZiAoaXNQbHVnaW5FbmFibGVkKGFwcCwgc3BlYykpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGlzYWJsZSA9IChwbHVnaW5zIGFzIHsgZGlzYWJsZVBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0pLmRpc2FibGVQbHVnaW47XG4gICAgICBpZiAodHlwZW9mIGRpc2FibGUgPT09ICdmdW5jdGlvbicpIGF3YWl0IGRpc2FibGUuY2FsbChwbHVnaW5zLCBzcGVjLmlkKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g6YeN6L295YmN5YWz6Zet5aSx6LSl77yI57un57ut5bCd6K+V5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiBwbHVnaW5zLmxvYWRNYW5pZmVzdHMgPT09ICdmdW5jdGlvbicpIGF3YWl0IHBsdWdpbnMubG9hZE1hbmlmZXN0cygpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOa4heWNleWIt+aWsOWksei0pe+8iOe7p+e7reWwneivleWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiBwbHVnaW5zLmVuYWJsZVBsdWdpbkFuZFNhdmUgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGF3YWl0IHBsdWdpbnMuZW5hYmxlUGx1Z2luQW5kU2F2ZShzcGVjLmlkKTtcbiAgICB9IGVsc2UgaWYgKHR5cGVvZiBwbHVnaW5zLmVuYWJsZVBsdWdpbiA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgYXdhaXQgcGx1Z2lucy5lbmFibGVQbHVnaW4oc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDoh6rliqjlkK/nlKjlpLHotKXvvIjlt7Loo4Xlpb3vvIzpnIDmiYvliqjlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICAvLyDlhoXpg6ggQVBJIOeahCBlbmFibGUg5Y+q5pS55LqG5byA5YWz44CB5rKh55yf5q2j5Yqg6L2955qE5oOF5Ya177yI55yf5py65a6e5rWL77yJ77ya6KGl5LiA5qyhIGxvYWRQbHVnaW5cbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSB7XG4gICAgYXdhaXQgbWFya0VuYWJsZWQocGx1Z2lucywgc3BlYyk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBsb2FkID0gKHBsdWdpbnMgYXMgeyBsb2FkUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSkubG9hZFBsdWdpbjtcbiAgICBpZiAodHlwZW9mIGxvYWQgPT09ICdmdW5jdGlvbicpIGF3YWl0IGxvYWQuY2FsbChwbHVnaW5zLCBzcGVjLmlkKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDliqDovb3lpLHotKXvvIjlt7Loo4Xlpb3vvIzpnIDmiYvliqjlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHtcbiAgICBhd2FpdCBtYXJrRW5hYmxlZChwbHVnaW5zLCBzcGVjKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuICByZXR1cm4gZmFsc2U7XG59XG5cbi8qKiDmiormj5Lku7YgaWQg6KGl5Zue5ZCv55So6ZuG5ZCI5bm26JC955uY77yIbG9hZFBsdWdpbiDlj6rliqDovb3lrp7kvovjgIHkuI3kuIDlrprlhpnlvIDlhbPvvIkgKi9cbmFzeW5jIGZ1bmN0aW9uIG1hcmtFbmFibGVkKHBsdWdpbnM6IFBsdWdpbnNMaWtlLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGVuYWJsZWQgPSBwbHVnaW5zLmVuYWJsZWRQbHVnaW5zO1xuICB0cnkge1xuICAgIGlmIChlbmFibGVkICYmIHR5cGVvZiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuYWRkID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuYWRkKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoZW5hYmxlZCkgJiYgIWVuYWJsZWQuaW5jbHVkZXMoc3BlYy5pZCkpIHtcbiAgICAgIGVuYWJsZWQucHVzaChzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOWQr+eUqOeKtuaAgeWGmeWFpeWksei0pTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG59XG5cbi8qKiDlj6rlgZrlkK/nlKjvvIjkuI3ph43kuIvkuInku7blpZfvvInvvJrlt7Loo4XkvYbnpoHnlKjnnYDnmoTlhaXlj6Pngrnlh7vml7botbDov5nmnaEgKi9cbmV4cG9ydCBmdW5jdGlvbiBlbmFibGVDb21wYW5pb24oYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHJldHVybiBlbmFibGVQbHVnaW4oYXBwLCBzcGVjKTtcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5a6J6KOFID09PT09PT09PT09PT09PT09PT09ICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uSW5zdGFsbFJlc3VsdCB7XG4gIHZlcnNpb246IHN0cmluZztcbiAgZGlyOiBzdHJpbmc7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvbkluc3RhbGxIb29rcyB7XG4gIG9uU3RhZ2U/OiAodGV4dDogc3RyaW5nKSA9PiB2b2lkO1xufVxuXG5jb25zdCBpbnN0YWxsSW5GbGlnaHQgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0Pj4oKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb21wYW5pb24oXG4gIGFwcDogdW5rbm93bixcbiAgc3BlYzogQ29tcGFuaW9uU3BlYyxcbiAgaG9va3M6IENvbXBhbmlvbkluc3RhbGxIb29rcyA9IHt9LFxuKTogUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0PiB7XG4gIGNvbnN0IHJ1bm5pbmcgPSBpbnN0YWxsSW5GbGlnaHQuZ2V0KHNwZWMuaWQpO1xuICBpZiAocnVubmluZykgcmV0dXJuIHJ1bm5pbmc7XG4gIGNvbnN0IHJ1biA9IGluc3RhbGxPbmUoYXBwLCBzcGVjLCBob29rcykuZmluYWxseSgoKSA9PiB7XG4gICAgaWYgKGluc3RhbGxJbkZsaWdodC5nZXQoc3BlYy5pZCkgPT09IHJ1bikgaW5zdGFsbEluRmxpZ2h0LmRlbGV0ZShzcGVjLmlkKTtcbiAgfSk7XG4gIGluc3RhbGxJbkZsaWdodC5zZXQoc3BlYy5pZCwgcnVuKTtcbiAgcmV0dXJuIHJ1bjtcbn1cblxuYXN5bmMgZnVuY3Rpb24gaW5zdGFsbE9uZShcbiAgYXBwOiB1bmtub3duLFxuICBzcGVjOiBDb21wYW5pb25TcGVjLFxuICBob29rczogQ29tcGFuaW9uSW5zdGFsbEhvb2tzLFxuKTogUHJvbWlzZTxDb21wYW5pb25JbnN0YWxsUmVzdWx0PiB7XG4gIGNvbnN0IHN0YWdlID0gKHRleHQ6IHN0cmluZyk6IHZvaWQgPT4gaG9va3Mub25TdGFnZT8uKHRleHQpO1xuXG4gIHN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgY29uc3QgcmVsZWFzZSA9IGF3YWl0IGZldGNoTGF0ZXN0KHNwZWMpO1xuXG4gIHN0YWdlKGDkuIvovb0gJHtyZWxlYXNlLnZlcnNpb2594oCmYCk7XG4gIGNvbnN0IGFzc2V0cyA9IGF3YWl0IGRvd25sb2FkQXNzZXRzKHNwZWMsIHJlbGVhc2UudGFnKTtcbiAgYXNzZXJ0QXNzZXQoJ21haW4uanMnLCBhc3NldHMubWFpbkpzLCAxMDAwKTtcbiAgYXNzZXJ0QXNzZXQoJ3N0eWxlcy5jc3MnLCBhc3NldHMuc3R5bGVzLCAxKTtcblxuICBzdGFnZSgn5YaZ5YWl5o+S5Lu255uu5b2V4oCmJyk7XG4gIGNvbnN0IGRpciA9IHBsdWdpbkRpck9mKGFwcCwgc3BlYyk7XG4gIGF3YWl0IGVuc3VyZURpcihhcHAsIGRpcik7XG4gIC8vIG1hbmlmZXN0IOacgOWQjuWGme+8muS4remAlOWksei0peaXtiBPYnNpZGlhbiDku43mjInml6fniYjliqDovb3vvIzkuI3kvJrnlZnkuIvjgIzlo7Dnp7Doo4Xlpb3ljbTmiZPkuI3lvIDjgI3nmoTlnY/mnaHnm65cbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L21haW4uanNgLCBhc3NldHMubWFpbkpzKTtcbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L3N0eWxlcy5jc3NgLCBhc3NldHMuc3R5bGVzKTtcbiAgYXdhaXQgd3JpdGVWYXVsdFRleHQoYXBwLCBgJHtkaXJ9L21hbmlmZXN0Lmpzb25gLCByZWxlYXNlLm1hbmlmZXN0VGV4dCk7XG5cbiAgc3RhZ2UoJ+aguOWvueWuieijhee7k+aenOKApicpO1xuICBjb25zdCBjaGVjayA9IGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZShhcHAsIHNwZWMpO1xuICBpZiAoIWNoZWNrLmluc3RhbGxlZCB8fCBjb21wYXJlVmVyc2lvbnMoY2hlY2sudmVyc2lvbiwgcmVsZWFzZS52ZXJzaW9uKSAhPT0gMCkge1xuICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgIGDlronoo4XlkI7niYjmnKzlr7nkuI3kuIrvvIjno4Hnm5ggJHtjaGVjay52ZXJzaW9uIHx8ICfor7vkuI3liLAnfe+8jOacn+acmyAke3JlbGVhc2UudmVyc2lvbn3vvInvvJvlj6/ph43or5XkuIDmrKFgLFxuICAgICk7XG4gIH1cblxuICBzdGFnZSgn5ZCv55So5o+S5Lu24oCmJyk7XG4gIGNvbnN0IGVuYWJsZWQgPSBhd2FpdCBlbmFibGVQbHVnaW4oYXBwLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbjogcmVsZWFzZS52ZXJzaW9uLCBkaXIsIGVuYWJsZWQsIHZpYTogYXNzZXRzLnZpYSB9O1xufVxuXG4vKiog5omT5byA5LuT5bqT6aG177yI5a6J6KOF56qX55qEIEdpdEh1YiDmjInpkq7vvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25SZXBvVXJsKHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICByZXR1cm4gYGh0dHBzOi8vZ2l0aHViLmNvbS8ke3NwZWMucmVwb1NsdWd9YDtcbn1cbiIsICIvKipcbiAqIOmAmueUqOehruiupOeql++8muaJp+ihjOW6k+WGheiEmuacrOWJjeeahOacgOWQjuS4gOmBk+mXuOOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbmZpcm1PcHRpb25zIHtcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keTogc3RyaW5nO1xuICBjdGE/OiBzdHJpbmc7XG4gIGNhbmNlbD86IHN0cmluZztcbiAgZGFuZ2VyPzogYm9vbGVhbjtcbiAgb25Db25maXJtOiAoKSA9PiB2b2lkO1xuICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBDb25maXJtTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgb3B0czogQ29uZmlybU9wdGlvbnM7XG4gIHByaXZhdGUgc2V0dGxlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBvcHRzOiBDb25maXJtT3B0aW9ucykge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vcHRzID0gb3B0cztcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCwgdGl0bGVFbCB9ID0gdGhpcztcbiAgICAvKiDnurjmhJ/lvLnlsYLmmK8gZml4ZWQgei1pbmRleCA5OTnvvJvnoa7orqTnqpflv4Xpobvlho3pq5jkuIDmoaPvvIzlkKbliJnkvJrooqvorr7nva7ljaHlrozmlbTnm5bkvY8gKi9cbiAgICB0aGlzLmNvbnRhaW5lckVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0tY29udGFpbmVyJyk7XG4gICAgdGhpcy5tb2RhbEVsLmFkZENsYXNzKCdiei1ob21lLWNvbmZpcm0tbW9kYWwnKTtcbiAgICB0aXRsZUVsLnNldFRleHQodGhpcy5vcHRzLnRpdGxlKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29uZmlybScpO1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGhpcy5vcHRzLmJvZHkgfSk7XG5cbiAgICBjb25zdCBiYXIgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1jb25maXJtLWFjdGlvbnMnIH0pO1xuICAgIGNvbnN0IGNhbmNlbCA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiB0aGlzLm9wdHMuY2FuY2VsIHx8ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICAgIGNvbnN0IG9rID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7XG4gICAgICB0ZXh0OiB0aGlzLm9wdHMuY3RhIHx8ICfnoa7lrponLFxuICAgICAgY2xzOiB0aGlzLm9wdHMuZGFuZ2VyID8gJ21vZC13YXJuaW5nJyA6ICdtb2QtY3RhJyxcbiAgICB9KTtcbiAgICBvay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25Db25maXJtKCk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgaWYgKCF0aGlzLnNldHRsZWQpIHRoaXMub3B0cy5vbkNhbmNlbD8uKCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGheWuueWFpeWPo+eahOexu+Wei+Wkluingu+8muaWh+S7tuWQjue8gCDihpIg57G75Z6LIC8g5Zu+5qCHIC8g6aKc6ImyIC8g6KGM5bC+54Gw5a2X44CCXG4gKiDov5nph4zlj6rlgZrnuq/lh73mlbDvvIzkuI3norAgT2JzaWRpYW4gQVBJ77yM5pa55L6/6Z2i5p2/5ZKM6K6+572u6aG15YWx55So44CCXG4gKi9cbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnksIEVudHJ5VGFyZ2V0LCBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcblxuZXhwb3J0IGNvbnN0IFRBUkdFVF9MQUJFTDogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJ+WRveS7pCcsXG4gIG5vdGU6ICfnrJTorrAnLFxuICBmaWxlOiAn5paH5Lu2JyxcbiAgaW1hZ2U6ICflm77niYcnLFxuICB2aWRlbzogJ+inhumikScsXG4gIGF1ZGlvOiAn6Z+z6aKRJyxcbiAgbGluazogJ+mTvuaOpScsXG4gIHNjcmlwdDogJ+iEmuacrCcsXG59O1xuXG4vKiogbHVjaWRlIOWbvuagh++8m09ic2lkaWFuIOWGhee9ruWbvuagh+mbhumHjOmDveaJvuW+l+WIsCAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9JQ09OOiBSZWNvcmQ8RW50cnlUYXJnZXRLaW5kLCBzdHJpbmc+ID0ge1xuICBjb21tYW5kOiAndGVybWluYWwnLFxuICBub3RlOiAnZmlsZS10ZXh0JyxcbiAgZmlsZTogJ2ZpbGUnLFxuICBpbWFnZTogJ2ltYWdlJyxcbiAgdmlkZW86ICd2aWRlbycsXG4gIGF1ZGlvOiAnbXVzaWMnLFxuICBsaW5rOiAnbGluaycsXG4gIHNjcmlwdDogJ3NxdWFyZS10ZXJtaW5hbCcsXG59O1xuXG4vKiog5LiOIGJ6IOmmlumhteWfn+iJsuWQjOS4gOWll+aYjuW6pu+8jOWGheWuueexu+Wei+eUqOS9jumlseWSjOeahOWMuuWIhuiJsiAqL1xuZXhwb3J0IGNvbnN0IFRBUkdFVF9DT0xPUjogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJyM3YzZlZTYnLFxuICBub3RlOiAnI2MwOGEzZScsXG4gIGZpbGU6ICcjOGE4Zjk5JyxcbiAgaW1hZ2U6ICcjMmY5ZTVmJyxcbiAgdmlkZW86ICcjYzI1NTU1JyxcbiAgYXVkaW86ICcjM2Q3YmQ2JyxcbiAgbGluazogJyMzZDdiZDYnLFxuICBzY3JpcHQ6ICcjYTMzZDJhJyxcbn07XG5cbmNvbnN0IElNQUdFX0VYVCA9IG5ldyBTZXQoWydwbmcnLCAnanBnJywgJ2pwZWcnLCAnZ2lmJywgJ3dlYnAnLCAnYXZpZicsICdibXAnLCAnc3ZnJ10pO1xuY29uc3QgVklERU9fRVhUID0gbmV3IFNldChbJ21wNCcsICd3ZWJtJywgJ21vdicsICdta3YnLCAnYXZpJywgJ200diddKTtcbmNvbnN0IEFVRElPX0VYVCA9IG5ldyBTZXQoWydtcDMnLCAnd2F2JywgJ200YScsICdmbGFjJywgJ29nZycsICdhYWMnXSk7XG5jb25zdCBTQ1JJUFRfRVhUID0gbmV3IFNldChbJ2pzJ10pO1xuXG5leHBvcnQgZnVuY3Rpb24gZXh0T2YocGF0aDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgYmFzZSA9IHBhdGguc3BsaXQoJy8nKS5wb3AoKSB8fCAnJztcbiAgY29uc3QgZG90ID0gYmFzZS5sYXN0SW5kZXhPZignLicpO1xuICByZXR1cm4gZG90ID49IDAgPyBiYXNlLnNsaWNlKGRvdCArIDEpLnRvTG93ZXJDYXNlKCkgOiAnJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGluZmVyVGFyZ2V0S2luZChwYXRoOiBzdHJpbmcpOiBFbnRyeVRhcmdldEtpbmQge1xuICBjb25zdCBleHQgPSBleHRPZihwYXRoKTtcbiAgaWYgKGV4dCA9PT0gJ21kJyB8fCBleHQgPT09ICdtYXJrZG93bicpIHJldHVybiAnbm90ZSc7XG4gIGlmIChJTUFHRV9FWFQuaGFzKGV4dCkpIHJldHVybiAnaW1hZ2UnO1xuICBpZiAoVklERU9fRVhULmhhcyhleHQpKSByZXR1cm4gJ3ZpZGVvJztcbiAgaWYgKEFVRElPX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdhdWRpbyc7XG4gIGlmIChTQ1JJUFRfRVhULmhhcyhleHQpKSByZXR1cm4gJ3NjcmlwdCc7XG4gIHJldHVybiAnZmlsZSc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB0YXJnZXRPZihlbnRyeTogQnpIb21lRW50cnkpOiBFbnRyeVRhcmdldCB8IG51bGwge1xuICBpZiAoZW50cnkudGFyZ2V0KSByZXR1cm4gZW50cnkudGFyZ2V0O1xuICBpZiAoZW50cnkuY29tbWFuZCkgcmV0dXJuIHsga2luZDogJ2NvbW1hbmQnLCBjb21tYW5kOiBlbnRyeS5jb21tYW5kIH07XG4gIHJldHVybiBudWxsO1xufVxuXG4vKiog6KGM5bC+54Gw5a2X77ya5YaF5a655YWl5Y+j5qCH57G75Z6L77yb5ZG95Luk5YWl5Y+j5LiN5qCH77yI5ZG95Luk5ZCN5bey57uP6K+05piO55So6YCU77yJICovXG5leHBvcnQgZnVuY3Rpb24gYmFkZ2VPZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIGlmICghdGFyZ2V0KSByZXR1cm4gJyc7XG4gIHJldHVybiBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdO1xufVxuXG4vKiog5YWl5Y+j6buY6K6k5Zu+5qCH77yb55So5oi35rKh5oyH5a6a5pe25oyJ55uu5qCH57G75Z6L57uZICovXG5leHBvcnQgZnVuY3Rpb24gaWNvbk9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gIGlmIChlbnRyeS5pY29uICYmIGVudHJ5Lmljb24gIT09ICdib3gnKSByZXR1cm4gZW50cnkuaWNvbjtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICByZXR1cm4gdGFyZ2V0ID8gVEFSR0VUX0lDT05bdGFyZ2V0LmtpbmRdIDogJ2JveCc7XG59XG5cbi8qKiDlhaXlj6Ppu5jorqTpopzoibLvvJvnlKjmiLfmsqHmjIflrprml7bmjInnm67moIfnsbvlnovnu5kgKi9cbmV4cG9ydCBmdW5jdGlvbiBjb2xvck9mVGFyZ2V0KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGlmIChlbnRyeS5jb2xvcikgcmV0dXJuIGVudHJ5LmNvbG9yO1xuICBjb25zdCB0YXJnZXQgPSBlbnRyeS50YXJnZXQ7XG4gIHJldHVybiB0YXJnZXQgPyBUQVJHRVRfQ09MT1JbdGFyZ2V0LmtpbmRdIDogdW5kZWZpbmVkO1xufVxuXG4vKiog5LuO5LiA5p2h5bqT5YaF6Lev5b6E55Sf5oiQ5YWl5Y+j6buY6K6k5ZCN77ya5Y675omp5bGV5ZCN77yM5Y+W5paH5Lu25ZCNICovXG5leHBvcnQgZnVuY3Rpb24gbmFtZUZyb21QYXRoKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJhc2UgPSBwYXRoLnNwbGl0KCcvJykucG9wKCkgfHwgcGF0aDtcbiAgY29uc3QgZG90ID0gYmFzZS5sYXN0SW5kZXhPZignLicpO1xuICByZXR1cm4gZG90ID4gMCA/IGJhc2Uuc2xpY2UoMCwgZG90KSA6IGJhc2U7XG59XG5cbi8qKiDlpJbpg6jpk77mjqXlj6rmlL7ooYwgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRv77yM6YG/5YWN5oqKIGZpbGU6Ly8g5LmL57G75aGe6L+b6Z2i5p2/ICovXG5leHBvcnQgZnVuY3Rpb24gaXNTYWZlRXh0ZXJuYWxVcmwodXJsOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgcmV0dXJuIC9eKGh0dHBzPzp8b2JzaWRpYW46fG1haWx0bzopL2kudGVzdCh1cmwudHJpbSgpKTtcbn1cbiIsICIvKipcbiAqIGJ6IOmmlumhteaXtumXtOe6v+eahOaVsOaNrua6kO+8muWPquivu+Wwj+apmOihjOS4uua1gSBgc21hcnRjYXQtYmVoYXZpb3IuanNvbmDvvIhBRFItMDEzMiDlpZHnuqbvvInjgIJcbiAqXG4gKiDkuLrku4DkuYjkuI3lgZrmiJAgYnotaG9tZSDoh6rlt7HorrDvvJrlhaXlj6PlsYLlj6rnn6XpgZPjgIzmiZPlvIDkuoblk6rkuKrlhaXlj6PjgI3vvIzkuI3nn6XpgZPor7vkuoblh6DpobXjgIFcbiAqIOi/h+S6huWHoOW8oOWNoe+8m+i/meS6m+WKqOS9nOWPquaciSBieiDlkITln5/oh6rlt7Hnn6XpgZPjgILooYzkuLrmtYHmmK8gYnog5bey57uP6JC955uY55qE546w5oiQ5aWR57qm77yMXG4gKiDov5nph4zlj6ror7vjgIHkuI3lhpnvvIznvLrlpLHmiJbmjZ/lnY/lsLHlm57pgIDliLDmnKzmnLogTDEg55qE44CM5omT5byA6K6w5b2V44CN77yM5LiN54yc44CB5LiN6KGl5YGH5pWw5o2u44CCXG4gKlxuICog5paH5Lu25Zyo54K555uu5b2VIC8g5o+S5Lu255uu5b2V6YeM77yMdmF1bHQg57Si5byV55yL5LiN6KeB77yM5b+F6aG76LWwIGFkYXB0ZXIg55u06K+744CCXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBQYW5lbFRpbWVsaW5lSXRlbSB9IGZyb20gJy4vcGFuZWwnO1xuXG5pbnRlcmZhY2UgQmVoYXZpb3JJdGVtIHtcbiAgc291cmNlOiBzdHJpbmc7XG4gIHR5cGU6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICByYXRpbmc6IG51bWJlciB8IG51bGw7XG4gIHRzOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEb21haW5NZXRhIHtcbiAgbmFtZTogc3RyaW5nO1xuICBjb2xvcjogc3RyaW5nO1xuICAvKiog5pe26Ze057q/5LiA6KGM5LiL5pa555qE5Ymv6aKY77yb6KGM5Li65rWB5rKh5pyJ5Y+v6Z2g57uG6IqC77yM55WZ56m65bCx5LiN55S76L+Z5LiA6KGMICovXG4gIHN1Yjogc3RyaW5nO1xufVxuXG5jb25zdCBET01BSU5TOiBSZWNvcmQ8c3RyaW5nLCBEb21haW5NZXRhPiA9IHtcbiAgY2luZW1hOiB7IG5hbWU6ICflvbHpmaInLCBjb2xvcjogJyNlNjk1MWQnLCBzdWI6ICcnIH0sXG4gIGNsaXBwaW5nOiB7IG5hbWU6ICfliarol4/mnKwnLCBjb2xvcjogJyMyZjllNWYnLCBzdWI6ICcnIH0sXG4gIG1lbW86IHsgbmFtZTogJ+Wkh+W/mOW9lScsIGNvbG9yOiAnI2U4NTkwYycsIHN1YjogJycgfSxcbiAga25vd2xlZGdlOiB7IG5hbWU6ICfnn6Xor4bnm5InLCBjb2xvcjogJyNjMjU1OWQnLCBzdWI6ICcnIH0sXG4gIGZhdm9yaXRlczogeyBuYW1lOiAn5pS26JeP5pysJywgY29sb3I6ICcjZjBiNDI5Jywgc3ViOiAnJyB9LFxuICByZXZpZXc6IHsgbmFtZTogJ+WkjeS5oCcsIGNvbG9yOiAnIzZFNTZDRicsIHN1YjogJycgfSxcbiAgZGlhcnk6IHsgbmFtZTogJ+aXpeiusOacrCcsIGNvbG9yOiAnI2U2NzM0MScsIHN1YjogJycgfSxcbiAgcG9tb2Rvcm86IHsgbmFtZTogJ+eVquiMhOmSnycsIGNvbG9yOiAnI2U1NTM0YicsIHN1YjogJycgfSxcbiAgYmVsb25naW5nczogeyBuYW1lOiAn5b2S54mp5pysJywgY29sb3I6ICcjNDVhMzVjJywgc3ViOiAnJyB9LFxuICBib29rc2hlbGY6IHsgbmFtZTogJ+S5puW6kycsIGNvbG9yOiAnIzNkN2JkNicsIHN1YjogJycgfSxcbn07XG5cbi8qKiDooYzkuLrmtYEgc291cmNlIOKGkiDpppbpobXln58gaWTvvIjkuI4gYnogYGhvbWUvYmVoYXZpb3ItdGltZWxpbmUudHNgIOeahCBTT1VSQ0VfRE9NQUlOIOWQjOihqO+8iSAqL1xuY29uc3QgU09VUkNFX0RPTUFJTjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgbW92aWU6ICdjaW5lbWEnLFxuICBuZXdzOiAnY2xpcHBpbmcnLFxuICBtZW1vOiAnbWVtbycsXG4gIGtub3dsZWRnZTogJ2tub3dsZWRnZScsXG4gIGxpdGVyYXR1cmU6ICdrbm93bGVkZ2UnLFxuICAnYmlsaS1kb3dubG9hZGVyJzogJ2tub3dsZWRnZScsXG4gIGZhdm9yaXRlczogJ2Zhdm9yaXRlcycsXG4gIHJldmlldzogJ3JldmlldycsXG4gIGRpYXJ5OiAnZGlhcnknLFxuICBwb21vZG9ybzogJ3BvbW9kb3JvJyxcbiAgYmVsb25naW5nczogJ2JlbG9uZ2luZ3MnLFxuICBsaWJyYXJ5OiAnYm9va3NoZWxmJyxcbn07XG5cbmNvbnN0IHBhZDIgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xuXG5mdW5jdGlvbiBkYXlLZXkodHM6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0cyk7XG4gIHJldHVybiBgJHtkLmdldEZ1bGxZZWFyKCl9LSR7cGFkMihkLmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKGQuZ2V0RGF0ZSgpKX1gO1xufVxuXG5mdW5jdGlvbiBub3JtYWxpemVJdGVtKHJhdzogdW5rbm93bik6IEJlaGF2aW9ySXRlbSB8IG51bGwge1xuICBpZiAoIXJhdyB8fCB0eXBlb2YgcmF3ICE9PSAnb2JqZWN0JykgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGl0ID0gcmF3IGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBjb25zdCBzb3VyY2UgPSB0eXBlb2YgaXQuc291cmNlID09PSAnc3RyaW5nJyA/IGl0LnNvdXJjZSA6ICcnO1xuICBjb25zdCB0eXBlID0gdHlwZW9mIGl0LnR5cGUgPT09ICdzdHJpbmcnID8gaXQudHlwZSA6ICcnO1xuICBpZiAoIXNvdXJjZSB8fCAhdHlwZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRzID0gRGF0ZS5wYXJzZShTdHJpbmcoaXQudGltZXN0YW1wID8/ICcnKSk7XG4gIGlmICghTnVtYmVyLmlzRmluaXRlKHRzKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IG1ldGEgPSAoaXQubWV0YWRhdGEgPz8ge30pIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBsZXQgbmFtZSA9IHR5cGVvZiBtZXRhLm5hbWUgPT09ICdzdHJpbmcnID8gbWV0YS5uYW1lLnRyaW0oKSA6ICcnO1xuICBpZiAoIW5hbWUpIHtcbiAgICBjb25zdCBkZXNjID0gU3RyaW5nKGl0LmRlc2NyaXB0aW9uID8/ICcnKTtcbiAgICBuYW1lID0gZGVzYy5yZXBsYWNlKC9eW2Etei1dKzpbYS16LV0rXFxzKi9pLCAnJykudHJpbSgpO1xuICB9XG4gIGNvbnN0IHJhdGluZyA9IHR5cGVvZiBtZXRhLnJhdGluZyA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKG1ldGEucmF0aW5nKSA/IG1ldGEucmF0aW5nIDogbnVsbDtcbiAgcmV0dXJuIHsgc291cmNlLCB0eXBlLCBuYW1lLCByYXRpbmcsIHRzIH07XG59XG5cbmNvbnN0IHdyYXAgPSAobmFtZTogc3RyaW5nLCBvcGVuOiBzdHJpbmcsIGNsb3NlOiBzdHJpbmcpOiBzdHJpbmcgPT4gKG5hbWUgPyBgJHtvcGVufSR7bmFtZX0ke2Nsb3NlfWAgOiAnJyk7XG5cbi8qKiDooYzkuLrmnaHnm64g4oaSIOS4gOadoeaXtumXtOe6v+aWh+ahiO+8m+WZquWjsOWKqOS9nOi/lOWbniBudWxs77yI5LiOIGJ6IOeahOaYoOWwhOihqOmAkOadoeWvuem9kO+8iSAqL1xuZnVuY3Rpb24gbWFwRXZlbnQoaXRlbTogQmVoYXZpb3JJdGVtKTogeyB0ZXh0OiBzdHJpbmcgfSB8IG51bGwge1xuICBjb25zdCBrZXkgPSBgJHtpdGVtLnNvdXJjZX06JHtpdGVtLnR5cGV9YDtcbiAgLy8g5aSN5Lmg5ZCv5Yqo5p2h55uu5rKh5pyJ5ZCN5a2X77yIY292ZXJhZ2Utc291cmNlIOWPquWPkSB7cmV2aWV3LCBzdGFydGVkfe+8iVxuICBpZiAoa2V5ID09PSAncmV2aWV3OnN0YXJ0ZWQnKSByZXR1cm4geyB0ZXh0OiAn5byA5aeL5aSN5LmgJyB9O1xuICBjb25zdCBuYW1lID0gaXRlbS5uYW1lLnRyaW0oKTtcbiAgaWYgKCFuYW1lKSByZXR1cm4gbnVsbDtcbiAgc3dpdGNoIChrZXkpIHtcbiAgICBjYXNlICdtb3ZpZTp3YW50JzogcmV0dXJuIHsgdGV4dDogYCR7d3JhcChuYW1lLCAn44CKJywgJ+OAiycpfeWKoOWFpeeJh+WNlWAgfTtcbiAgICBjYXNlICdtb3ZpZTp3YXRjaGluZyc6IHJldHVybiB7IHRleHQ6IGDlvIDlp4vnnIske3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX1gIH07XG4gICAgY2FzZSAnbW92aWU6d2F0Y2hlZCc6IHJldHVybiB7IHRleHQ6IGDmoIforrAke3dyYXAobmFtZSwgJ+OAiicsICfjgIsnKX3lt7LnnItgIH07XG4gICAgY2FzZSAnbW92aWU6cmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg6K+E5Lu3JHt3cmFwKG5hbWUsICfjgIonLCAn44CLJyl9JHtpdGVtLnJhdGluZyAhPT0gbnVsbCA/IGAg4piFJHtpdGVtLnJhdGluZ31gIDogJyd9YCB9O1xuICAgIGNhc2UgJ25ld3M6c2F2ZWQnOiByZXR1cm4geyB0ZXh0OiBg5pS26JeP5paH56ugJHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ25ld3M6c2tpcHBlZCc6IHJldHVybiB7IHRleHQ6IGDlt7Lot7Pov4cke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnbWVtbzphZGRlZCc6IHJldHVybiB7IHRleHQ6IGDmlrDlop7lpIflv5jlvZXjgI4ke25hbWV944CPYCB9O1xuICAgIGNhc2UgJ21lbW86Y29tcGxldGVkJzogcmV0dXJuIHsgdGV4dDogYOWujOaIkOOAjiR7bmFtZX3jgI9gIH07XG4gICAgY2FzZSAna25vd2xlZGdlOnRlcm0tZ2VuZXJhdGVkJzpcbiAgICBjYXNlICdsaXRlcmF0dXJlOnRlcm0tZ2VuZXJhdGVkJzogcmV0dXJuIHsgdGV4dDogYOeUn+aIkOacr+ivrSR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdrbm93bGVkZ2U6cGFzc2FnZS1nZW5lcmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg5pW055CG5q616JC9JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTppbWFnZS1nZW5lcmF0ZWQnOiByZXR1cm4geyB0ZXh0OiBg6K+75Zu+JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2tub3dsZWRnZTpjb252ZXJ0ZWQnOlxuICAgIGNhc2UgJ2xpdGVyYXR1cmU6Y29udmVydGVkJzogcmV0dXJuIHsgdGV4dDogYOi9rOWMliR7d3JhcChuYW1lLCAn44COJywgJ+OAjycpfWAgfTtcbiAgICBjYXNlICdmYXZvcml0ZXM6YWRkZWQnOiByZXR1cm4geyB0ZXh0OiBg5pS26JeP56uZ54K5JHt3cmFwKG5hbWUsICfjgI4nLCAn44CPJyl9YCB9O1xuICAgIGNhc2UgJ2JpbGktZG93bmxvYWRlcjphZGRlZCc6IHJldHVybiB7IHRleHQ6IGDmt7vliqDkuIvovb0ke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgY2FzZSAnYmlsaS1kb3dubG9hZGVyOmNvbnZlcnRlZCc6IHJldHVybiB7IHRleHQ6IGDkuIvovb3lrozmiJAke3dyYXAobmFtZSwgJ+OAjicsICfjgI8nKX1gIH07XG4gICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplRGlyKHZhbHVlOiB1bmtub3duKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyh2YWx1ZSB8fCAnJylcbiAgICAudHJpbSgpXG4gICAgLnJlcGxhY2UoL1xcXFwvZywgJy8nKVxuICAgIC5yZXBsYWNlKC9cXC8rJC8sICcnKVxuICAgIC5yZXBsYWNlKC9cXC5qc29uJC9pLCAnJylcbiAgICAucmVwbGFjZSgvXFwvW14vXStcXC5qc29uJC9pLCAnJyk7XG59XG5cbi8qKiDlgJnpgInot6/lvoTvvJpieiDorr7nva7ph4znmoQgc3RvcmFnZVBhdGgg5LyY5YWI77yM5YW25qyh5o+S5Lu255uu5b2VIC8g6ICBIENPTkZJRy9TVE9SQUdFICovXG5leHBvcnQgZnVuY3Rpb24gYmVoYXZpb3JDYW5kaWRhdGVzKGFwcDogQXBwKTogc3RyaW5nW10ge1xuICBjb25zdCBhbnlBcHAgPSBhcHAgYXMgYW55O1xuICBjb25zdCBjb25maWcgPSBTdHJpbmcoYW55QXBwLnZhdWx0Py5jb25maWdEaXIgfHwgJy5vYnNpZGlhbicpO1xuICBjb25zdCBieiA9IGFueUFwcC5wbHVnaW5zPy5wbHVnaW5zPy5bJ2J6J107XG4gIGNvbnN0IG1hbmlmZXN0ID0gYW55QXBwLnBsdWdpbnM/Lm1hbmlmZXN0cz8uWydieiddO1xuICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XG4gIGNvbnN0IHB1c2ggPSAoZGlyOiBzdHJpbmcpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkID0gbm9ybWFsaXplRGlyKGRpcik7XG4gICAgaWYgKGQpIG91dC5wdXNoKGAke2R9L3NtYXJ0Y2F0LWJlaGF2aW9yLmpzb25gKTtcbiAgfTtcblxuICBpZiAoYno/LnNldHRpbmdzPy5zdG9yYWdlUGF0aCkgcHVzaChTdHJpbmcoYnouc2V0dGluZ3Muc3RvcmFnZVBhdGgpKTtcbiAgY29uc3QgcmVsID0gU3RyaW5nKGJ6Py5tYW5pZmVzdD8uZGlyIHx8IG1hbmlmZXN0Py5kaXIgfHwgJycpLnJlcGxhY2UoL15cXC8rfFxcLyskL2csICcnKTtcbiAgY29uc3QgcGx1Z2luRGlyID0gcmVsID8gYCR7Y29uZmlnfS9wbHVnaW5zLyR7cmVsfWAgOiBgJHtjb25maWd9L3BsdWdpbnMvYnpgO1xuICBwdXNoKGAke3BsdWdpbkRpcn0vc3RvcmFnZWApO1xuICBwdXNoKGAke3BsdWdpbkRpcn0vQ09ORklHL1NUT1JBR0VgKTtcbiAgcHVzaCgnQ09ORklHL1NUT1JBR0UnKTtcbiAgcmV0dXJuIFsuLi5uZXcgU2V0KG91dCldO1xufVxuXG4vKiog6K+76KGM5Li65rWB5bm25oyJ5pys5Zyw5pel5YiG5qG277yM6L+U5Zue5LuO5paw5Yiw5pen55qE5pe26Ze057q/5p2h55uu77yI5pyA5aSaIGxpbWl0IOadoe+8iSAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRCZWhhdmlvclRpbWVsaW5lKFxuICBhcHA6IEFwcCxcbiAgZGF5czogbnVtYmVyLFxuICBsaW1pdCA9IDE4LFxuICBhZnRlciA9IDAsXG4pOiBQcm9taXNlPFBhbmVsVGltZWxpbmVJdGVtW10+IHtcbiAgY29uc3QgYW55QXBwID0gYXBwIGFzIGFueTtcbiAgY29uc3QgYWRhcHRlciA9IGFueUFwcC52YXVsdD8uYWRhcHRlcjtcbiAgaWYgKCFhZGFwdGVyPy5yZWFkKSByZXR1cm4gW107XG4gIGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBmb3IgKGNvbnN0IHBhdGggb2YgYmVoYXZpb3JDYW5kaWRhdGVzKGFwcCkpIHtcbiAgICB0cnkge1xuICAgICAgaWYgKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKHBhdGgpKSB7XG4gICAgICAgIHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChwYXRoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDnm67lvZXkuI3lrZjlnKggLyDmsqHmnYPpmZDvvJror5XkuIvkuIDkuKrlgJnpgIkgKi9cbiAgICB9XG4gIH1cbiAgaWYgKCFyYXcpIHJldHVybiBbXTtcbiAgbGV0IGl0ZW1zOiB1bmtub3duO1xuICB0cnkge1xuICAgIGl0ZW1zID0gKEpTT04ucGFyc2UocmF3KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik/Lml0ZW1zO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gW107XG4gIH1cbiAgaWYgKCFBcnJheS5pc0FycmF5KGl0ZW1zKSkgcmV0dXJuIFtdO1xuICBjb25zdCBjdXRvZmYgPSBEYXRlLm5vdygpIC0gTWF0aC5tYXgoMSwgZGF5cykgKiA4NjQwMDAwMDtcbiAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpO1xuICBjb25zdCB0b2RheVN0YXJ0ID0gbmV3IERhdGUodG9kYXkuZ2V0RnVsbFllYXIoKSwgdG9kYXkuZ2V0TW9udGgoKSwgdG9kYXkuZ2V0RGF0ZSgpKS5nZXRUaW1lKCk7XG5cbiAgY29uc3QgY29sbGVjdGVkOiBBcnJheTx7IHRzOiBudW1iZXI7IGl0ZW06IFBhbmVsVGltZWxpbmVJdGVtIH0+ID0gW107XG4gIGZvciAoY29uc3QgcmF3SXRlbSBvZiBpdGVtcykge1xuICAgIGNvbnN0IGl0ZW0gPSBub3JtYWxpemVJdGVtKHJhd0l0ZW0pO1xuICAgIGlmICghaXRlbSB8fCBpdGVtLnRzIDwgY3V0b2ZmIHx8IGl0ZW0udHMgPD0gYWZ0ZXIpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGV2ID0gbWFwRXZlbnQoaXRlbSk7XG4gICAgaWYgKCFldikgY29udGludWU7XG4gICAgY29uc3QgZG9tYWluSWQgPSBTT1VSQ0VfRE9NQUlOW2l0ZW0uc291cmNlXSB8fCBpdGVtLnNvdXJjZTtcbiAgICBjb25zdCBtZXRhID0gRE9NQUlOU1tkb21haW5JZF0gfHwgeyBuYW1lOiBkb21haW5JZCwgY29sb3I6ICcjOGE4Zjk5Jywgc3ViOiAnJyB9O1xuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShpdGVtLnRzKTtcbiAgICBjb2xsZWN0ZWQucHVzaCh7XG4gICAgICB0czogaXRlbS50cyxcbiAgICAgIGl0ZW06IHtcbiAgICAgICAgZGF5OiBkYXlLZXkoaXRlbS50cykgPT09IGRheUtleSh0b2RheVN0YXJ0KVxuICAgICAgICAgID8gJ+S7iuWkqSdcbiAgICAgICAgICA6IChpdGVtLnRzID49IHRvZGF5U3RhcnQgLSA4NjQwMDAwMCAmJiBpdGVtLnRzIDwgdG9kYXlTdGFydCA/ICfmmKjlpKknIDogYCR7ZC5nZXRNb250aCgpICsgMX3mnIgke2QuZ2V0RGF0ZSgpfeaXpWApLFxuICAgICAgICB0aW1lOiBgJHtwYWQyKGQuZ2V0SG91cnMoKSl9OiR7cGFkMihkLmdldE1pbnV0ZXMoKSl9YCxcbiAgICAgICAgbmFtZTogbWV0YS5uYW1lLFxuICAgICAgICB0aXRsZTogZXYudGV4dCxcbiAgICAgICAgc3ViOiBtZXRhLnN1YixcbiAgICAgICAgY29sb3I6IG1ldGEuY29sb3IsXG4gICAgICAgIGF0OiBpdGVtLnRzLFxuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuICAvLyDooYzkuLrmtYHmjInml7bpl7TljYfluo/okL3nm5jvvJvml7bpl7Tnur/ku47mlrDliLDml6dcbiAgcmV0dXJuIGNvbGxlY3RlZFxuICAgIC5zb3J0KChhLCBiKSA9PiBiLnRzIC0gYS50cylcbiAgICAuc2xpY2UoMCwgbGltaXQpXG4gICAgLm1hcCgoeCkgPT4geC5pdGVtKTtcbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo+acquWuieijheaXtueahOivtOaYjiAvIOWuieijheWwj+eql+OAglxuICpcbiAqIOS6pOS6kuS4jiBieiDpppbpobXjgIzorrDotKbmnKwgLyDlpI3kuaDjgI3pgqPmnaHlpJbpg6jlhaXlj6PkuIDoh7TvvJpcbiAqIOivtOaYjuWug+aYr+S7gOS5iCDihpIg54K544CM5a6J6KOF5bm25omT5byA44CN4oaSIOi1sCBjb21wYW5pb25zLnRzIOeahOWuieijhemTvui3r++8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iVxuICog4oaSIOijheWlveiHquWKqOWQr+eUqCDihpIg5YWz56qXIOKGkiDorqnkvY3lubbmiZPlvIDlroPjgIJcbiAqL1xuaW1wb3J0IHsgTW9kYWwsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIENPTVBBTklPTl9DT0xPUixcbiAgY29tcGFuaW9uUmVwb1VybCxcbiAgaW5zdGFsbENvbXBhbmlvbixcbiAgdHlwZSBDb21wYW5pb25TcGVjLFxufSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEluc3RhbGxNb2RhbE9wdGlvbnMge1xuICBhcHA6IEFwcDtcbiAgc3BlYzogQ29tcGFuaW9uU3BlYztcbiAgLyoqIOWNiuijhe+8iOebruW9leWcqOOAgW1hbmlmZXN0IOivu+S4jeWHuu+8ie+8muaMiemSruaUueOAjOmHjeaWsOWuieijheOAjSAqL1xuICBicm9rZW4/OiBib29sZWFuO1xuICAvKiog6KOF5aW95bm25ZCv55So5ZCO6LCD55So77ya6LCD55So5pa56LSf6LSj6K6p5L2N77yI5pS26LW36aaW6aG177yJ5bm25omT5byA5a+55pa5ICovXG4gIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIENvbXBhbmlvbkluc3RhbGxNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBzcGVjOiBDb21wYW5pb25TcGVjO1xuICBwcml2YXRlIGJyb2tlbjogYm9vbGVhbjtcbiAgcHJpdmF0ZSBvbkluc3RhbGxlZDogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIHByaXZhdGUgYnVzeSA9IGZhbHNlO1xuICBwcml2YXRlIHN0YWdlRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpbnN0YWxsQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGF0ZXJCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3Iob3B0czogSW5zdGFsbE1vZGFsT3B0aW9ucykge1xuICAgIHN1cGVyKG9wdHMuYXBwKTtcbiAgICB0aGlzLnNwZWMgPSBvcHRzLnNwZWM7XG4gICAgdGhpcy5icm9rZW4gPSAhIW9wdHMuYnJva2VuO1xuICAgIHRoaXMub25JbnN0YWxsZWQgPSBvcHRzLm9uSW5zdGFsbGVkO1xuICB9XG5cbiAgb25PcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVudEVsLCBtb2RhbEVsLCB0aXRsZUVsIH0gPSB0aGlzO1xuICAgIG1vZGFsRWwuYWRkQ2xhc3MoJ2J6LWhvbWUtaW5zdGFsbC1tb2RhbCcpO1xuICAgIC8vIOagh+mimOWPqueVmeWcqOWGheWuueWMuueahCBoZXJvIOmHjO+8iOS4jiBieiDpppbpobXnmoTlronoo4XlsI/nqpflkIzniYjlvI/vvInvvIzljp/nlJ/moIfpopjmoI/kuI3ph43lpI3mmL7npLpcbiAgICB0aXRsZUVsPy5hZGRDbGFzcygnYnotaG9tZS1tb2RhbC10aXRsZS1oaWRkZW4nKTtcbiAgICBjb250ZW50RWwuZW1wdHkoKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtZXh0Jyk7XG4gICAgY29udGVudEVsLnN0eWxlLnNldFByb3BlcnR5KCctLWh4LWFjY2VudC1iYXNlJywgQ09NUEFOSU9OX0NPTE9SW3RoaXMuc3BlYy5pZF0gfHwgJyM1ZjdmNTcnKTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5aS06YOo77ya5Zu+5qCHICsg5ZCN5a2XIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBoZXJvID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtaGVybycpO1xuICAgIGNvbnN0IGljb25Cb3ggPSBoZXJvLmNyZWF0ZVNwYW4oJ2J6LWhvbWUtZXh0LWljJyk7XG4gICAgc2V0SWNvbihpY29uQm94LCB0aGlzLnNwZWMuaWNvbik7XG4gICAgY29uc3QgbWV0YSA9IGhlcm8uY3JlYXRlRGl2KCdiei1ob21lLWV4dC1tZXRhJyk7XG4gICAgbWV0YS5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWV4dC10aXRsZScsIHRleHQ6IHRoaXMuc3BlYy5lbnRyeU5hbWUgfSk7XG4gICAgbWV0YS5jcmVhdGVEaXYoe1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtc3ViJyxcbiAgICAgIHRleHQ6IGAke3RoaXMuc3BlYy5uYW1lfSDCtyDni6znq4vmj5Lku7Yke3RoaXMuYnJva2VuID8gJyDCtyDlronoo4XkuI3lrozmlbTvvIzph43oo4XkuIDkuIsnIDogJyd9YCxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5o+P6L+w5LiO6K+05piOIC0tLS0tLS0tLS0gKi9cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IGNsczogJ2J6LWhvbWUtZXh0LWRlc2MnLCB0ZXh0OiBjb21wYW5pb25EZXNjKHRoaXMuc3BlYykgfSk7XG4gICAgY29udGVudEVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtbm90ZScsXG4gICAgICB0ZXh0OiAn5bey5ZyoIE9ic2lkaWFuIOekvuWMuuaPkuS7tuW4guWcuuS4iuaetuOAguS4jeeUqOi3s+WHuuWOu+aJvu+8mueCueS4i+mdoueahOaMiemSruWwseS8muijheWlveOAgeiHquWKqOWQr+eUqOW5tuaJk+W8gOOAgicsXG4gICAgfSk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOmYtuauteaPkOekuu+8iOWuieijheaXtuaJjeWHuueOsO+8iSAtLS0tLS0tLS0tICovXG4gICAgdGhpcy5zdGFnZUVsID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtc3RhZ2UnKTtcbiAgICB0aGlzLnN0YWdlRWwuaGlkZGVuID0gdHJ1ZTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5Yqo5L2cIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtYWN0aW9ucycpO1xuICAgIHRoaXMucmVwb0J0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgY2xzOiAnYnotaG9tZS1leHQtcmVwbycsIHRleHQ6ICdHaXRIdWInIH0pO1xuICAgIHRoaXMucmVwb0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgYWN0aW9ucy5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1leHQtc3BhY2VyJyB9KTtcbiAgICB0aGlzLmxhdGVyQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1sYXRlcicsIHRleHQ6ICfnqI3lkI4nIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4udHlwZSA9ICdidXR0b24nO1xuICAgIHRoaXMuaW5zdGFsbEJ0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LWluc3RhbGwnLFxuICAgICAgdGV4dDogdGhpcy5icm9rZW4gPyAn6YeN5paw5a6J6KOF5bm25omT5byAJyA6ICflronoo4XlubbmiZPlvIAnLFxuICAgIH0pO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi50eXBlID0gJ2J1dHRvbic7XG5cbiAgICB0aGlzLmluc3RhbGxCdG4ub25jbGljayA9ICgpID0+IHZvaWQgdGhpcy5kb0luc3RhbGwoKTtcbiAgICB0aGlzLmxhdGVyQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5yZXBvQnRuLm9uY2xpY2sgPSAoKSA9PiB3aW5kb3cub3Blbihjb21wYW5pb25SZXBvVXJsKHRoaXMuc3BlYyksICdfYmxhbmsnKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U3RhZ2UodGV4dDogc3RyaW5nLCB0b25lOiAnaW5mbycgfCAnd2FybicgfCAnYmFkJyA9ICdpbmZvJyk6IHZvaWQge1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLnN0YWdlRWwuc2V0VGV4dCh0ZXh0KTtcbiAgICB0aGlzLnN0YWdlRWwudG9nZ2xlQ2xhc3MoJ2lzLXdhcm4nLCB0b25lID09PSAnd2FybicpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtYmFkJywgdG9uZSA9PT0gJ2JhZCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0luc3RhbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMuYnVzeSkgcmV0dXJuO1xuICAgIHRoaXMuYnVzeSA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlcG9CdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflronoo4XkuK3igKYnKTtcbiAgICB0aGlzLnNldFN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgaW5zdGFsbENvbXBhbmlvbih0aGlzLmFwcCwgdGhpcy5zcGVjLCB7XG4gICAgICAgIG9uU3RhZ2U6ICh0ZXh0KSA9PiB0aGlzLnNldFN0YWdlKHRleHQpLFxuICAgICAgfSk7XG4gICAgICBpZiAoIXJlc3VsdC5lbmFibGVkKSB7XG4gICAgICAgIC8vIOS4ieS7tuWll+W3suiQveebmO+8jOWPquaYr+ayoeiDveiHquWKqOWQr+eUqO+8muivtOa4heWOu+WTquW8gO+8jOWIq+aKiuOAjOijheWlveS6huOAjeivtOaIkOOAjOijheWksei0peOAjVxuICAgICAgICB0aGlzLnNldFN0YWdlKGDlt7Loo4Xlpb0gJHtyZXN1bHQudmVyc2lvbn3vvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGAsICd3YXJuJyk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflrozmiJAnKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdGhpcy5jbG9zZSgpO1xuICAgICAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuYnVzeSA9IGZhbHNlO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNldFN0YWdlKCflt7Loo4Xlpb3vvIzmraPlnKjmiZPlvIDigKYnKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIGF3YWl0IHRoaXMub25JbnN0YWxsZWQoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gU3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKTtcbiAgICAgIHRoaXMuc2V0U3RhZ2UoYOWuieijheWksei0pe+8miR7bWVzc2FnZX1gLCAnYmFkJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn6YeN6K+VJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgfVxuICB9XG59XG5cbi8qIEdpdEh1YiBBYm91dCDnmoTkuK3mlofljp/mlofvvIjkuI4gYnog6aaW6aG15YWl5Y+j5ZCM5rqQ77yMMjAyNi0xMi0wMSDlr7nov4fvvIkgKi9cbmZ1bmN0aW9uIGNvbXBhbmlvbkRlc2Moc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHN3aXRjaCAoc3BlYy5pZCkge1xuICAgIGNhc2UgJ2J6LXJlYWRlcic6XG4gICAgICByZXR1cm4gJ+aKiiBPYnNpZGlhbiDlj5jmiJDkuIDkuKrog73or7vkuabnmoTlnLDmlrnjgILmoYzpnaLnq68gKyDnp7vliqjnq6/jgIHlpJrmoLzlvI/vvIjljIXmi6wgUERG77yM5ryr55S777yJ77yMJ1xuICAgICAgICArICflpJror63oqIDjgIFBSSDplJrlrprov73pl64gLyDlhajkuabpl67nrZQgLyDor63kuYnmkJzntKIgLyDnn6Xor4blupPjgIHnprvnur/lkKzkuabjgIHlj4zpk77vvIznu5/orqHvvIzmlbDmja7lhajpg6jmnKzlnLDjgIInO1xuICAgIGNhc2UgJ2J6LXJldmlldyc6XG4gICAgICByZXR1cm4gJ2J6IHJldmlldyDmiorliLbljaHjgIHmlbTljaHkuqTnu5kgQUnvvIzorqnkvaDkuJPms6jpmIXor7vkuI7lpI3kuaDjgIInXG4gICAgICAgICsgJ+WGhee9riBGU1JTIOmXtOmalOmHjeWkjeeul+azle+8jOS+neaNruiusOW/hueos+WumuaAp+WKqOaAgeaOkuacn++8jOW5tuaMieS9oOeahOWkjeS5oOiusOW9leiHqumAguW6lOaLn+WQiOWPguaVsOOAgidcbiAgICAgICAgKyAn55So5pu05bCR55qE5aSN5Lmg5qyh5pWw77yM6K6w5b6X5pu054mi44CCJztcbiAgICBjYXNlICdiei1iaWxsJzpcbiAgICAgIHJldHVybiAnQUkg6K6w6LSm5pys77yM5pu05b+r44CB5pu05YeG77yM5pu05oeC5L2g44CC6K6k5ZWG5oi344CB5qCH5rOo5YiG5q2n44CB57uZ5bu66K6u44CB5oiq5Zu+6YCf6K6w77yMJ1xuICAgICAgICArICfmlLbmlK/jgIHliIbnsbvjgIHorqLpmIXkuI7lvILluLjlhajmjozmj6HjgIInO1xuICAgIGRlZmF1bHQ6XG4gICAgICByZXR1cm4gc3BlYy5kZXNjO1xuICB9XG59XG4iLCAiLyoqXG4gKiDmt7vliqDlhaXlj6PvvJrnrJTorrAgLyDmlofku7YgLyDlm77niYcgLyDop4bpopEgLyDpn7PpopEgLyDpk77mjqUgLyDohJrmnKwgLyDlkb3ku6TjgIJcbiAqIOaWh+S7tuS7juW6k+WGhemAie+8jOmTvuaOpeWPquaUtuWuieWFqOWNj+iuru+8jOiEmuacrOWPquaUtiAuanPjgIJcbiAqL1xuaW1wb3J0IHtcbiAgQXBwLFxuICBGdXp6eVN1Z2dlc3RNb2RhbCxcbiAgTW9kYWwsXG4gIFNldHRpbmcsXG4gIFRGaWxlLFxuICB0eXBlIFRleHRDb21wb25lbnQsXG59IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7XG4gIFRBUkdFVF9MQUJFTCxcbiAgaW5mZXJUYXJnZXRLaW5kLFxuICBpc1NhZmVFeHRlcm5hbFVybCxcbiAgbmFtZUZyb21QYXRoLFxufSBmcm9tICcuL3RhcmdldHMnO1xuXG5jb25zdCBGSUxFX0tJTkRTOiBFbnRyeVRhcmdldEtpbmRbXSA9IFsnbm90ZScsICdmaWxlJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2F1ZGlvJywgJ3NjcmlwdCddO1xuXG5leHBvcnQgY2xhc3MgRmlsZVN1Z2dlc3RNb2RhbCBleHRlbmRzIEZ1enp5U3VnZ2VzdE1vZGFsPFRGaWxlPiB7XG4gIHByaXZhdGUgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vbkNob29zZSA9IG9uQ2hvb3NlO1xuICAgIHRoaXMuc2V0UGxhY2Vob2xkZXIoJ+mAieS4gOS4quW6k+WGheaWh+S7tuKApicpO1xuICB9XG5cbiAgZ2V0SXRlbXMoKTogVEZpbGVbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcbiAgICAgIC5zbGljZSgpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYS5wYXRoLmxvY2FsZUNvbXBhcmUoYi5wYXRoLCAnemgtSGFucy1DTicpKTtcbiAgfVxuXG4gIGdldEl0ZW1UZXh0KGZpbGU6IFRGaWxlKTogc3RyaW5nIHtcbiAgICByZXR1cm4gZmlsZS5wYXRoO1xuICB9XG5cbiAgb25DaG9vc2VJdGVtKGZpbGU6IFRGaWxlKTogdm9pZCB7XG4gICAgdGhpcy5vbkNob29zZShmaWxlKTtcbiAgfVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFkZEVudHJ5UHJlc2V0IHtcbiAgbmFtZT86IHN0cmluZztcbiAgcGF0aD86IHN0cmluZztcbiAgdXJsPzogc3RyaW5nO1xuICBraW5kPzogRW50cnlUYXJnZXRLaW5kO1xufVxuXG5leHBvcnQgY2xhc3MgQWRkRW50cnlNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0O1xuICBwcml2YXRlIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgcHJpdmF0ZSBwYXRoVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSB1cmxWYWx1ZSA9ICcnO1xuICBwcml2YXRlIG5hbWVWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGljb25WYWx1ZSA9ICcnO1xuICBwcml2YXRlIGRlc2NWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGxhc3RLaW5kOiBFbnRyeVRhcmdldEtpbmQ7XG5cbiAgcHJpdmF0ZSB0YXJnZXRTZXR0aW5nITogU2V0dGluZztcbiAgcHJpdmF0ZSB0YXJnZXRJbnB1dCE6IFRleHRDb21wb25lbnQ7XG4gIHByaXZhdGUgYnJvd3NlQnV0dG9uOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcmlwdEhpbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0ID0ge30sIG9uQWRkZWQ/OiAoKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnByZXNldCA9IHByZXNldDtcbiAgICB0aGlzLm9uQWRkZWQgPSBvbkFkZGVkO1xuICAgIHRoaXMucGF0aFZhbHVlID0gcHJlc2V0LnBhdGggfHwgJyc7XG4gICAgdGhpcy51cmxWYWx1ZSA9IHByZXNldC51cmwgfHwgJyc7XG4gICAgdGhpcy5uYW1lVmFsdWUgPSBwcmVzZXQubmFtZSB8fCAnJztcbiAgICB0aGlzLmtpbmQgPSBwcmVzZXQua2luZCB8fCAocHJlc2V0LnVybCA/ICdsaW5rJyA6IChwcmVzZXQucGF0aCA/IGluZmVyVGFyZ2V0S2luZChwcmVzZXQucGF0aCkgOiAnbm90ZScpKTtcbiAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkFkZGVkPzogKCkgPT4gdm9pZDtcblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgdGhpcy50aXRsZUVsLnNldFRleHQoJ+a3u+WKoOWIsCBieiBob21lJyk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWFkZC1lbnRyeScpO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuc2V0RGVzYygn6Z2i5p2/6YeM5pi+56S655qE5ZCN5a2XJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG4gICAgICAgIHRleHQuc2V0UGxhY2Vob2xkZXIoJ+avlOWmgu+8mumhueebrueslOiusCcpLnNldFZhbHVlKHRoaXMubmFtZVZhbHVlKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIHRoaXMubmFtZVZhbHVlID0gdjtcbiAgICAgICAgfSk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn57G75Z6LJylcbiAgICAgIC5zZXREZXNjKCfmlofku7bnsbvlhaXlj6PkvJrmjInnsbvlnovnu5nlm77moIflkozpopzoibInKVxuICAgICAgLmFkZERyb3Bkb3duKChkZCkgPT4ge1xuICAgICAgICBmb3IgKGNvbnN0IGtpbmQgb2YgWydub3RlJywgJ2ZpbGUnLCAnaW1hZ2UnLCAndmlkZW8nLCAnYXVkaW8nLCAnbGluaycsICdzY3JpcHQnLCAnY29tbWFuZCddIGFzIEVudHJ5VGFyZ2V0S2luZFtdKSB7XG4gICAgICAgICAgZGQuYWRkT3B0aW9uKGtpbmQsIFRBUkdFVF9MQUJFTFtraW5kXSk7XG4gICAgICAgIH1cbiAgICAgICAgZGQuc2V0VmFsdWUodGhpcy5raW5kKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIC8vIOaNouexu+Wei+WJjeaKiuW9k+WJjei+k+WFpeWtmOWbnuWvueW6lOanveS9je+8jOWIq+aKiui3r+W+hOWGmei/myBVUkxcbiAgICAgICAgICBpZiAodGhpcy5sYXN0S2luZCA9PT0gJ2xpbmsnKSB0aGlzLnVybFZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpO1xuICAgICAgICAgIGVsc2UgdGhpcy5wYXRoVmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCk7XG4gICAgICAgICAgdGhpcy5raW5kID0gdiBhcyBFbnRyeVRhcmdldEtpbmQ7XG4gICAgICAgICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgICAgICAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIHRoaXMudGFyZ2V0U2V0dGluZyA9IG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCfnm67moIcnKVxuICAgICAgLnNldERlc2MoJ+W6k+WGheaWh+S7tui3r+W+hCAvIOWklumDqOmTvuaOpSAvIOWRveS7pCBpZCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLnRhcmdldElucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnRUYXJnZXRWYWx1ZSgpKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdsaW5rJykgdGhpcy51cmxWYWx1ZSA9IHY7XG4gICAgICAgICAgZWxzZSB0aGlzLnBhdGhWYWx1ZSA9IHY7XG4gICAgICAgIH0pO1xuICAgICAgfSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4ge1xuICAgICAgICB0aGlzLmJyb3dzZUJ1dHRvbiA9IGJ0bi5idXR0b25FbDtcbiAgICAgICAgYnRuLnNldEJ1dHRvblRleHQoJ+mAieaLqeaWh+S7ticpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgICAgICAgdGhpcy5wYXRoVmFsdWUgPSBmaWxlLnBhdGg7XG4gICAgICAgICAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICAgICAgICAgICAgdGhpcy50YXJnZXRJbnB1dC5zZXRWYWx1ZShmaWxlLnBhdGgpO1xuICAgICAgICAgICAgaWYgKCF0aGlzLm5hbWVWYWx1ZS50cmltKCkpIHtcbiAgICAgICAgICAgICAgdGhpcy5uYW1lVmFsdWUgPSBuYW1lRnJvbVBhdGgoZmlsZS5wYXRoKTtcbiAgICAgICAgICAgICAgaWYgKHRoaXMubmFtZUlucHV0KSB0aGlzLm5hbWVJbnB1dC52YWx1ZSA9IHRoaXMubmFtZVZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflm77moIcnKVxuICAgICAgLnNldERlc2MoJ2x1Y2lkZSDlm77moIflkI3vvJvnlZnnqbrmjInnsbvlnovoh6rliqgnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ2ZpbGUtdGV4dCcpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuaWNvblZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5Ymv5qCH6aKYJylcbiAgICAgIC5zZXREZXNjKCflj6/pgInvvJvnlZnnqbrmmL7npLrmlofku7bot6/lvoQgLyDpk77mjqUnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ+S4gOWPpeivneivtOaYjicpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuZGVzY1ZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICB0aGlzLnNjcmlwdEhpbnQgPSBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWZvcm0taGludCcsXG4gICAgICB0ZXh0OiAn6ISa5pys5YWl5Y+j5Lya5Zyo54K55Ye75pe25omn6KGMIC5qcyDmlofku7bvvIzog73orr/pl64gT2JzaWRpYW4gQVBJIOS4juacrOacuuaWh+S7tu+8m+WPqua3u+WKoOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgfSk7XG5cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZm9ybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc3VibWl0ID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5re75YqgJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc3VibWl0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3Qgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcbiAgICAgICAgbmFtZTogdGhpcy5uYW1lVmFsdWUsXG4gICAgICAgIGtpbmQ6IHRoaXMua2luZCxcbiAgICAgICAgcGF0aDogdGhpcy5raW5kID09PSAnbGluaycgPyB1bmRlZmluZWQgOiB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpLFxuICAgICAgICB1cmw6IHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKSA6IHVuZGVmaW5lZCxcbiAgICAgICAgaWNvbjogdGhpcy5pY29uVmFsdWUgfHwgdW5kZWZpbmVkLFxuICAgICAgICBkZXNjOiB0aGlzLmRlc2NWYWx1ZSB8fCB1bmRlZmluZWQsXG4gICAgICB9KTtcbiAgICAgIGlmIChvaykge1xuICAgICAgICB0aGlzLm9uQWRkZWQ/LigpO1xuICAgICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm5hbWVJbnB1dCA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCcuYnotaG9tZS1hZGQtZW50cnkgaW5wdXQnKTtcbiAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgbmFtZUlucHV0OiBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50VGFyZ2V0VmFsdWUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5raW5kID09PSAnbGluaycgPyB0aGlzLnVybFZhbHVlIDogdGhpcy5wYXRoVmFsdWU7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUYXJnZXQoKTogdm9pZCB7XG4gICAgY29uc3QgaXNMaW5rID0gdGhpcy5raW5kID09PSAnbGluayc7XG4gICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldE5hbWUoaXNMaW5rID8gJ+mTvuaOpScgOiB0aGlzLmtpbmQgPT09ICdjb21tYW5kJyA/ICflkb3ku6QgaWQnIDogJ+aWh+S7tui3r+W+hCcpO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0UGxhY2Vob2xkZXIoXG4gICAgICBpc0xpbmsgPyAnaHR0cHM6Ly/igKYnIDogdGhpcy5raW5kID09PSAnY29tbWFuZCcgPyAncGx1Z2luLWlkOmNvbW1hbmQtaWQnIDogJ+eslOiusC/pobnnm64v5paH5Lu2Lm1kJyxcbiAgICApO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0VmFsdWUodGhpcy5jdXJyZW50VGFyZ2V0VmFsdWUoKSk7XG4gICAgaWYgKHRoaXMuYnJvd3NlQnV0dG9uKSB7XG4gICAgICB0aGlzLmJyb3dzZUJ1dHRvbi5zdHlsZS5kaXNwbGF5ID0gRklMRV9LSU5EUy5pbmNsdWRlcyh0aGlzLmtpbmQpID8gJycgOiAnbm9uZSc7XG4gICAgfVxuICAgIGlmICh0aGlzLnNjcmlwdEhpbnQpIHtcbiAgICAgIHRoaXMuc2NyaXB0SGludC5zdHlsZS5kaXNwbGF5ID0gdGhpcy5raW5kID09PSAnc2NyaXB0JyA/ICcnIDogJ25vbmUnO1xuICAgIH1cbiAgICBpZiAoaXNMaW5rKSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCk7XG4gICAgICBpZiAodmFsdWUgJiYgIWlzU2FmZUV4dGVybmFsVXJsKHZhbHVlKSkge1xuICAgICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+WklumDqOmTvuaOpScpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCdPYnNpZGlhbiDlkb3ku6QgaWTvvIzmr5TlpoIgd29ya3NwYWNlOnNwbGl0LXJpZ2h0Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflupPlhoXmlofku7bot6/lvoTvvJvkuZ/lj6/ku6Xngrnlj7PkvqfpgInmi6knKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvKipcbiAqIOWNleS7vemdouadv+WJr+acrOeahOWFpeWPo+WLvumAie+8mumakOiXj+WPquW9seWTjeW9k+WJjeWJr+acrO+8jOWIq+eahOWJr+acrOS7jeaMieiHquW3seeahOa4heWNleaYvuekuuOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsLCBTZXR0aW5nIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcblxuZXhwb3J0IGNsYXNzIENvcHlFbnRyaWVzTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgb25DaGFuZ2VkPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBsaXN0RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb3VudEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlsdGVyID0gJyc7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZywgb25DaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5vbkNoYW5nZWQgPSBvbkNoYW5nZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dChg6YWN572u5YWl5Y+jIMK3ICR7bmFtZX1gKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29weS1lbnRyaWVzJyk7XG5cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICB0ZXh0OiAn5Yu+6YCJ5Zyo6L+Z5Lu96Z2i5p2/6YeM5pi+56S655qE5YWl5Y+j44CC6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvb2xzID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZW50cmllcy10b29scycgfSk7XG4gICAgY29uc3Qgc2VhcmNoID0gdG9vbHMuY3JlYXRlRWwoJ2lucHV0Jywge1xuICAgICAgdHlwZTogJ3NlYXJjaCcsXG4gICAgICBwbGFjZWhvbGRlcjogJ+etm+mAieWFpeWPo+KApicsXG4gICAgICBjbHM6ICdiei1ob21lLWVudHJpZXMtc2VhcmNoJyxcbiAgICB9KTtcbiAgICBzZWFyY2guYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZpbHRlciA9IHNlYXJjaC52YWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGFsbEJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajpgIknIH0pO1xuICAgIGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGx1Z2luLnJlc2V0Q29weUVudHJpZXModGhpcy5jb3B5SWQpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3Qgbm9uZUJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajkuI3pgIknIH0pO1xuICAgIG5vbmVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsKSB0aGlzLnBsdWdpbi5zZXRDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkLCB0cnVlKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuY291bnRFbCA9IHRvb2xzLmNyZWF0ZUVsKCdzcGFuJywgeyBjbHM6ICdiei1ob21lLWVudHJpZXMtY291bnQnIH0pO1xuXG4gICAgdGhpcy5saXN0RWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLWxpc3QnIH0pO1xuICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMub25DaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGlzdCgpOiB2b2lkIHtcbiAgICB0aGlzLmxpc3RFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGNvbnN0IHNob3duID0gYWxsLmZpbHRlcigoZW50cnkpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWx0ZXIpIHJldHVybiB0cnVlO1xuICAgICAgY29uc3QgaGF5ID0gYCR7ZW50cnkubmFtZX0gJHtlbnRyeS5pZH0gJHtlbnRyeS5kZXNjIHx8ICcnfWAudG9Mb3dlckNhc2UoKTtcbiAgICAgIHJldHVybiBoYXkuaW5jbHVkZXModGhpcy5maWx0ZXIpO1xuICAgIH0pO1xuICAgIGNvbnN0IHZpc2libGVDb3VudCA9IGFsbC5maWx0ZXIoKGUpID0+ICF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCkpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50RWwuc2V0VGV4dChg5pi+56S6ICR7dmlzaWJsZUNvdW50fSAvICR7YWxsLmxlbmd0aH1gKTtcblxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICB0aGlzLmxpc3RFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+ayoeacieWMuemFjeeahOWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZm9yIChjb25zdCBlbnRyeSBvZiBzaG93bikgdGhpcy5yZW5kZXJSb3coZW50cnkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3coZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGNvbnN0IGtpbmQgPSB0YXJnZXQgPyBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdIDogJyc7XG4gICAgY29uc3QgcGFydHMgPSBbdGFyZ2V0Py5wYXRoLCB0YXJnZXQ/LnVybCwgZW50cnkuZGVzY10uZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdO1xuICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKHRoaXMubGlzdEVsKVxuICAgICAgLnNldE5hbWUoZW50cnkubmFtZSlcbiAgICAgIC5zZXREZXNjKFtraW5kLCBlbnRyeS5vd25lciB8fCAnJywgcGFydHNbMF0gfHwgJyddLmZpbHRlcihCb29sZWFuKS5qb2luKCcgwrcgJykpO1xuICAgIHJvdy5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4ge1xuICAgICAgdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkKSlcbiAgICAgICAgLm9uQ2hhbmdlKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsICF2YWx1ZSk7XG4gICAgICAgICAgY29uc3QgY291bnQgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKVxuICAgICAgICAgICAgLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHtjb3VudH0gLyAke3RoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aH1gKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBV0EsSUFBQUEsb0JBQWdEOzs7QUNVekMsSUFBTSxrQkFBMEM7QUFBQSxFQUNyRCxhQUFhO0FBQUEsRUFDYixhQUFhO0FBQUEsRUFDYixXQUFXO0FBQ2I7QUFFTyxJQUFNLGdCQUE0QztBQUFBLEVBQ3ZELGlCQUFpQixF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QixNQUFNLE1BQUc7QUFyNUNmO0FBcTVDa0IsMEJBQUssY0FBYyxNQUFuQixtQkFBc0IsS0FBSztBQUFBO0FBQUEsSUFDekM7QUFDQSxJQUFDLE9BQThDLFVBQVUsSUFBSTtBQUFBLEVBQy9EO0FBQ0Y7QUFTQSxTQUFTLGFBQWEsS0FBYyxJQUFxQjtBQWw2Q3pEO0FBbTZDRSxRQUFNLFlBQVksZ0NBQXFDLGFBQXJDLG1CQUErQztBQUNqRSxTQUFPLENBQUMsQ0FBQyxZQUFZLE9BQU8sVUFBVSxlQUFlLEtBQUssVUFBVSxFQUFFO0FBQ3hFO0FBRUEsU0FBUyxNQUFNLElBQTJCO0FBQ3hDLFNBQU8sSUFBSSxRQUFRLENBQUMsWUFBWSxXQUFXLFNBQVMsRUFBRSxDQUFDO0FBQ3pEO0FBRUEsZUFBZSxlQUFlLEtBQWMsSUFBWSxXQUFxQztBQUMzRixRQUFNLFdBQVcsS0FBSyxJQUFJLElBQUk7QUFDOUIsS0FBRztBQUNELFFBQUksYUFBYSxLQUFLLEVBQUUsRUFBRyxRQUFPO0FBQ2xDLFVBQU0sTUFBTSxHQUFHO0FBQUEsRUFDakIsU0FBUyxLQUFLLElBQUksSUFBSTtBQUN0QixTQUFPLGFBQWEsS0FBSyxFQUFFO0FBQzdCOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiX2EiLCAiX2IiLCAiZSIsICJ3cmFwIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAic2l6ZSIsICJlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAidGV4dCIsICJ2ZXJzaW9uIiwgImltcG9ydF9vYnNpZGlhbiIsICJTUExJVF9LRVkiLCAiZXNjYXBlSHRtbCIsICJpY29uIiwgInBhZDIiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiX2EiLCAiZSJdCn0K

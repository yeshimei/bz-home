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
var WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
var pad2 = (n) => String(n).padStart(2, "0");
var Panel = class {
  constructor(api) {
    this.root = null;
    this.hostLabel = "浮窗";
    this.hostKind = "float";
    this.copyName = "面板";
    /** 两份列表各自记住滚动位置：形态切换只搬 DOM，窄容器会临时把列表 display:none，DOM 里的 scrollTop 会被清零 */
    this.listScroll = 0;
    this.tilesScroll = 0;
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
    this.installTilt(root);
    this.render();
    return root;
  }
  /** 已建好的根（可能不在 DOM 里） */
  get() {
    return this.root;
  }
  destroy() {
    var _a;
    (_a = this.root) == null ? void 0 : _a.remove();
    this.root = null;
  }
  setHostLabel(label) {
    var _a;
    this.hostLabel = label;
    const el = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-now");
    if (el) el.textContent = `当前：${this.copyName} · ${label}`;
  }
  /** 当前形态：同步右栏下拉与「当前：…」 */
  setHost(kind, label) {
    var _a;
    this.hostKind = kind;
    this.setHostLabel(label);
    const select = (_a = this.root) == null ? void 0 : _a.querySelector(".bzhm-shape");
    if (select && select.value !== kind) select.value = kind;
  }
  setCopyName(name) {
    this.copyName = name;
    this.setHostLabel(this.hostLabel);
  }
  /** 重新渲染（注册表变化 / 显示时）。重画前记住滚动位置：形态切换只搬 DOM，不该回到顶部 */
  render() {
    const root = this.root;
    if (!root) return;
    const list = root.querySelector(".bzhm-entries");
    const tiles = root.querySelector(".bzhm-tiles");
    if (!list) return;
    const all = this.api.entries();
    if (!all.length) {
      list.innerHTML = this.emptyHtml();
      if (tiles) tiles.innerHTML = "";
      const ic = list.querySelector(".bzhm-empty-ic");
      if (ic) (0, import_obsidian.setIcon)(ic, "inbox");
      return;
    }
    list.innerHTML = all.map((e) => this.entryHtml(e, false)).join("");
    if (tiles) {
      tiles.innerHTML = all.map((e) => this.entryHtml(e, true)).join("");
      if (tiles.clientHeight > 0) tiles.scrollTop = this.tilesScroll;
    }
    if (list.clientHeight > 0) list.scrollTop = this.listScroll;
    for (const row of Array.from(root.querySelectorAll("[data-entry-id]"))) {
      const id = row.dataset.entryId || "";
      const entry = all.find((e) => e.id === id);
      const slot = row.querySelector(".bzhm-eic");
      if (entry && slot) (0, import_obsidian.setIcon)(slot, entry.icon || "box");
    }
  }
  /* ---------------- 内部 ---------------- */
  frameHtml() {
    return `
      <div class="bzhm-panel">
        <div class="bzhm-grip" role="button" aria-label="拖动切换停靠形态" title="拖动：浮窗 / 左栏页 / 右栏页 / 标签页 / 底栏 / 灵动岛">
          <span class="bzhm-grip-bar"></span>
        </div>
        <div class="bzhm-head">
          <div class="bzhm-week" role="group" aria-label="近七天">${this.weekHtml()}</div>
          <span class="bzhm-date">${this.dateText()}</span>
          <button type="button" class="bzhm-copy" data-home-copy aria-label="复制面板" title="复制面板"></button>
          <button type="button" class="bzhm-close" data-home-close aria-label="关闭" title="关闭"></button>
        </div>
        <div class="bzhm-body">
          <div class="bzhm-grid">
            <div class="bzhm-entries" aria-label="入口"></div>
            <div class="bzhm-tiles"></div>
            <div class="bzhm-flow">
              <div class="bzhm-timeline">
                <div class="bzhm-flow-empty">
                  这里只放入口，不放内容。<br />
                  点左边任意一行——<b>读书</b>、复习、记账本，<br />
                  都在各自的窗里打开。
                </div>
              </div>
            </div>
            <div class="bzhm-next">
              <div class="bzhm-sec-t bzhm-sec-t--ai">换 个 形 态</div>
              <span class="bzhm-shape-wrap">
                <select class="bzhm-shape" aria-label="切换面板形态">
                  ${shapesForUi().map(([kind, label]) => `<option value="${kind}"${kind === this.hostKind ? " selected" : ""}>${label}</option>`).join("")}
                </select>
              </span>
              <div class="bzhm-pr" role="button" tabindex="0" title="拖动顶部横杠换形态">
                <div class="bzhm-pr-h">拖住顶部横杠</div>
                <div>松手落在侧栏、标签页、底栏或者灵动岛。</div>
                <span class="bzhm-pr-go bzhm-now">当前：${escapeHtml(this.copyName)} · ${escapeHtml(this.hostLabel)}</span>
              </div>
            </div>
          </div>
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
        `<div role="button" tabindex="0" class="bzhm-wk${today ? " bzhm-wk--sel" : ""}" data-day="${key}" aria-pressed="${today}" aria-label="${today ? "今天" : `周${wd}`}"><i></i><span class="bzhm-wk-n">${wd}</span></div>`
      );
    }
    return out.join("");
  }
  dateText() {
    const now = /* @__PURE__ */ new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} 周${WEEKDAYS[(now.getDay() + 6) % 7]} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }
  /** 右栏提示卡：3D 倾斜 + 跟手光斑（bz 首页预告卡同款动效） */
  installTilt(root) {
    var _a, _b;
    const card = root.querySelector(".bzhm-pr");
    if (!card) return;
    card.classList.add("bzhm-tilt");
    const glare = document.createElement("div");
    glare.className = "bzhm-glare";
    card.appendChild(glare);
    if (!((_b = (_a = window.matchMedia) == null ? void 0 : _a.call(window, "(hover: hover)").matches) != null ? _b : false)) return;
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / Math.max(1, r.width);
      const py = (e.clientY - r.top) / Math.max(1, r.height);
      card.style.setProperty("--gx", `${Math.round(px * 100)}%`);
      card.style.setProperty("--gy", `${Math.round(py * 100)}%`);
      card.style.transform = `perspective(700px) rotateX(${((0.5 - py) * 6).toFixed(2)}deg) rotateY(${((px - 0.5) * 6).toFixed(2)}deg)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  }
  entryHtml(e, tile) {
    var _a, _b, _c, _d;
    const dim = ((_b = (_a = this.api).dim) == null ? void 0 : _b.call(_a, e)) === true;
    const badge = ((_d = (_c = this.api).badge) == null ? void 0 : _d.call(_c, e)) || "";
    const cls = tile ? "bzhm-m-tile" : "bzhm-erow";
    return `
      <div role="button" tabindex="0" class="${cls}${dim ? ` ${cls}--dim` : ""}" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bzhm-dot bzhm-dot--off" aria-hidden="true"></span>
        <span class="bzhm-eic"${e.color ? ` style="color:${escapeAttr(e.color)}"` : ""} aria-hidden="true"></span>
        <span class="bzhm-enm">${escapeHtml(e.name)}</span>
        ${badge ? `<span class="bzhm-ect">${escapeHtml(badge)}</span>` : ""}
      </div>`;
  }
  emptyHtml() {
    return `<div class="bzhm-empty">
      <span class="bzhm-empty-ic"></span>
      <span class="bzhm-empty-t">还没有入口</span>
      <span class="bzhm-empty-d">其他插件可用 <code>window.bzHome.register({ id, name, icon, command })</code> 注册；装了 bz 会自动收它的域入口。</span>
    </div>`;
  }
  bind(root) {
    var _a;
    const closeBtn = root.querySelector(".bzhm-close");
    if (closeBtn) (0, import_obsidian.setIcon)(closeBtn, "x");
    const copyBtn = root.querySelector(".bzhm-copy");
    if (copyBtn) (0, import_obsidian.setIcon)(copyBtn, "copy");
    const list = root.querySelector(".bzhm-entries");
    const tiles = root.querySelector(".bzhm-tiles");
    list == null ? void 0 : list.addEventListener("scroll", () => {
      if (list.clientHeight > 0) this.listScroll = list.scrollTop;
    });
    tiles == null ? void 0 : tiles.addEventListener("scroll", () => {
      if (tiles.clientHeight > 0) this.tilesScroll = tiles.scrollTop;
    });
    root.querySelectorAll(".bzhm-wk").forEach((el) => {
      el.addEventListener("click", () => {
        root.querySelectorAll(".bzhm-wk").forEach((x) => {
          const on = x === el;
          x.classList.toggle("bzhm-wk--sel", on);
          x.setAttribute("aria-pressed", String(on));
        });
      });
    });
    (_a = root.querySelector(".bzhm-shape")) == null ? void 0 : _a.addEventListener("change", (e) => {
      var _a2, _b;
      const select = e.target;
      (_b = (_a2 = this.api).place) == null ? void 0 : _b.call(_a2, select.value);
    });
    root.addEventListener("click", (e) => {
      var _a2, _b;
      const target = e.target;
      if (target.closest("[data-home-copy]")) {
        (_b = (_a2 = this.api).duplicate) == null ? void 0 : _b.call(_a2);
        return;
      }
      const row = target.closest(".bzhm-erow, .bzhm-m-tile");
      if (!row) return;
      const id = row.dataset.entryId || "";
      const entry = this.api.entries().find((x) => x.id === id);
      if (entry) this.api.run(entry);
    });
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
    this.contentEl.addClass("bz-home-view-content");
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
    this.zone = null;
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
    var _a;
    this.plugin = plugin;
    this.panel = panel;
    this.copyId = copyId;
    const data = plugin.getCopyData(copyId);
    if ((data == null ? void 0 : data.float) && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
      this.floatPos = { x: data.float.x, y: data.float.y };
    }
    if ((data == null ? void 0 : data.floatSize) && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h) && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
      this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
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
    if ((data == null ? void 0 : data.float) && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
      this.floatPos = { x: data.float.x, y: data.float.y };
    }
    if ((data == null ? void 0 : data.floatSize) && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h) && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
      this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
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
    this.clearPeripheral("bottom", "island", "edge");
    this.detachAllLeaves();
    const root = this.panel.ensure();
    const layer = this.ensureFloatLayer();
    layer.appendChild(root);
    layer.style.display = "";
    root.classList.add("bz-home-host--float");
    root.classList.remove("bz-home-host--embedded", "bz-home-host--edge");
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
  /** 浮窗尺寸按视口收一下：桌面存的是 880×680，手机 390 宽不能照搬 */
  displayFloatSize() {
    var _a;
    const saved = (_a = this.floatSize) != null ? _a : { w: 880, h: 680 };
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
    const w = r.width || 880;
    const h = r.height || 680;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return {
      x: Math.min(Math.max(8, pos.x), maxX),
      y: Math.min(Math.max(8, pos.y), maxY)
    };
  }
  /* ==================== 原生侧栏 / 标签页 ==================== */
  async openSide(side) {
    this.clearPeripheral("bottom", "island", "edge");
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
    this.clearPeripheral("bottom", "island", "edge");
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
    const root = this.panel.ensure();
    if (root.parentElement !== view.contentEl) view.contentEl.appendChild(root);
    root.classList.add("bz-home-host--embedded");
    root.classList.remove("bz-home-host--float", "bz-home-host--positioned", "bz-home-host--edge");
    root.style.left = "";
    root.style.top = "";
    this.clearFloatSize(root);
    this.hideFloat();
    this.installGrip(root);
    const leaf = view.leaf;
    this.kind = leaf ? (_a = this.sideOf(leaf)) != null ? _a : "tab" : "tab";
    if (leaf) this.bindTabHeader(leaf);
    this.panel.setHost(this.kind, KIND_NAME[this.kind]);
    this.plugin.refreshCompanionStates();
    this.panel.render();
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
    const items = document.createElement("div");
    items.className = "bz-home-bottom-items";
    for (const e of this.plugin.entriesFor(this.copyId).slice(0, 12)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bz-home-bottom-item";
      btn.title = e.name;
      btn.setAttribute("aria-label", e.name);
      const ic = document.createElement("span");
      ic.className = "bz-home-bottom-ic";
      if (e.color) ic.style.color = e.color;
      (0, import_obsidian3.setIcon)(ic, e.icon || "box");
      btn.appendChild(ic);
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.runEntry(e);
      });
      items.appendChild(btn);
    }
    const home = document.createElement("button");
    home.type = "button";
    home.className = "bz-home-bottom-item bz-home-bottom-item--home";
    home.title = "入口";
    home.setAttribute("aria-label", "入口");
    const hic = document.createElement("span");
    hic.className = "bz-home-bottom-ic";
    (0, import_obsidian3.setIcon)(hic, "layout-grid");
    home.appendChild(hic);
    home.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.showFloat();
    });
    const grip = document.createElement("button");
    grip.type = "button";
    grip.className = "bz-home-bottom-grip";
    grip.title = "拖动换形态";
    grip.setAttribute("aria-label", "拖动换形态");
    (0, import_obsidian3.setIcon)(grip, "grip-horizontal");
    this.bindCompactDrag(grip);
    dock.append(grip, items, home);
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
    island.className = "bz-home-island";
    island.title = "入口";
    island.setAttribute("role", "button");
    island.setAttribute("aria-label", "入口");
    const dot = document.createElement("span");
    dot.className = "bz-home-island-dot";
    const time = document.createElement("span");
    time.className = "bz-home-island-time";
    const now = /* @__PURE__ */ new Date();
    time.textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const sub = document.createElement("span");
    sub.className = "bz-home-island-sub";
    sub.textContent = `${this.plugin.entriesFor(this.copyId).length} 个入口`;
    island.append(dot, time, sub);
    island.addEventListener("click", () => {
      if (!this.clickAllowed()) return;
      this.showFloat();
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
    const cap = document.createElement("span");
    cap.className = "bz-home-edge-cap";
    (0, import_obsidian3.setIcon)(cap, "grip-vertical");
    rail.appendChild(cap);
    const panel = document.createElement("div");
    panel.className = "bz-home-edge-panel";
    edge.append(rail, panel);
    document.body.appendChild(edge);
    this.edgeEl = edge;
    const open = () => {
      window.clearTimeout(this.edgeCloseTimer);
      if (edge.classList.contains("bz-home-edge--open")) return;
      edge.classList.add("bz-home-edge--open");
      const root = this.panel.ensure();
      root.classList.add("bz-home-host--edge");
      root.classList.remove("bz-home-host--float", "bz-home-host--positioned");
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
    };
    const scheduleClose = () => {
      window.clearTimeout(this.edgeCloseTimer);
      this.edgeCloseTimer = window.setTimeout(() => edge.classList.remove("bz-home-edge--open"), 620);
    };
    rail.addEventListener("mouseenter", open);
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
    edge.classList.add("bz-home-edge--open");
    const panel = edge.querySelector(".bz-home-edge-panel");
    if (!panel) return;
    const root = this.panel.ensure();
    if (root.parentElement !== panel) {
      root.classList.add("bz-home-host--edge");
      root.classList.remove("bz-home-host--float", "bz-home-host--positioned");
      root.style.left = "";
      root.style.top = "";
      this.clearFloatSize(root);
      panel.appendChild(root);
    }
    this.installGrip(root);
    this.panel.setHost(this.kind === "edge-right" ? "edge-right" : "edge-left", KIND_NAME[this.kind === "edge-right" ? "edge-right" : "edge-left"]);
    this.plugin.refreshCompanionStates();
    this.panel.render();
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
        this.showFloat();
      });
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
      el.addClass("bz-home-statusbar");
      el.setText("入口");
      el.title = "入口（拖动换形态）";
      el.addEventListener("click", () => {
        if (!this.clickAllowed()) return;
        this.showFloat();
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
      this.showFloat();
    });
    if (el) {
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
    else if (owner === "edge-left" || owner === "edge-right") {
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
    var _a;
    if (root.closest(".bz-home-float-layer")) return "float";
    if (root.closest(".bz-home-edge")) {
      return this.kind === "edge-right" ? "edge-right" : "edge-left";
    }
    const leaf = this.hostLeaf(root);
    if (leaf) return (_a = this.sideOf(leaf)) != null ? _a : "tab";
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
   * 不是拖里面那条 12px 细杠。拖标签头时接管成形态迁移，并挡掉原生标签拖拽。
   */
  bindTabHeader(leaf) {
    const el = leaf.tabHeaderEl;
    if (!el || el.dataset.bzDragBound === "1") return;
    el.dataset.bzDragBound = "1";
    el.setAttribute("title", "拖动标签换形态");
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const target = e.target;
      if (target.closest(".workspace-tab-header-inner-close-button")) return;
      this.beginDrag(e, true);
    }, true);
    el.addEventListener("dragstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
    }, true);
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
      moved: false,
      fromFloat,
      fromCompact,
      root
    };
    if (fromFloat) {
      root.classList.add("bz-home-host--positioned", "bz-home-host--dragging");
      root.style.left = `${Math.round(rect.left)}px`;
      root.style.top = `${Math.round(rect.top)}px`;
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
      this.floatPos = { x, y };
      this.applyFloatPos(st.root, { x, y });
    } else {
      this.showGhost(e.clientX, e.clientY);
    }
    const zone = this.hitTest(e.clientX, e.clientY);
    if ((zone == null ? void 0 : zone.kind) !== ((_a = this.zone) == null ? void 0 : _a.kind)) this.setZone(zone, e.clientX, e.clientY);
    else if (zone) this.positionHint(e.clientX, e.clientY);
  }
  async onDragEnd(e) {
    const st = this.drag;
    this.drag = null;
    if (!st) return;
    const zone = this.zone;
    this.clearGhost();
    this.clearZone();
    st.root.classList.remove("bz-home-host--dragging", "bz-home-host--dragging-out");
    if (!st.moved) return;
    if (st.fromCompact) this.suppressClickUntil = Date.now() + 350;
    if (!zone || zone.kind === "float") {
      if (!st.fromFloat) this.showFloat();
      else this.persist();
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
    if (within(left) && left.width > 40) return { kind: "left", rect: left };
    if (within(right) && right.width > 40) return { kind: "right", rect: right };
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
    this.zone = zone;
    if (!zone) return;
    if (zone.rect) {
      const el = this.zoneElement(zone.kind);
      el == null ? void 0 : el.classList.add("bz-home-drop-target");
    } else {
      let hint = document.querySelector(".bz-home-drop-hint");
      if (!hint) {
        hint = document.createElement("div");
        hint.className = "bz-home-drop-hint";
        document.body.appendChild(hint);
      }
      hint.textContent = KIND_NAME[zone.kind];
      hint.dataset.edge = zone.kind;
      hint.style.opacity = "1";
      hint.style.display = "flex";
    }
    this.positionHint(x, y);
  }
  positionHint(x, y) {
    const hint = document.querySelector(".bz-home-drop-hint");
    if (!hint || hint.style.display === "none") return;
    const zone = this.zone;
    if (!zone) return;
    if (zone.kind === "bottom") {
      hint.style.left = "50%";
      hint.style.top = `${window.innerHeight - 120}px`;
      hint.style.transform = "translateX(-50%)";
    } else if (zone.kind === "island") {
      hint.style.left = "50%";
      hint.style.top = "18px";
      hint.style.transform = "translateX(-50%)";
    } else {
      hint.style.left = `${x}px`;
      hint.style.top = `${y - 36}px`;
      hint.style.transform = "translate(-50%, 0)";
    }
  }
  zoneElement(kind) {
    var _a, _b;
    const q = (sel) => document.querySelector(sel);
    switch (kind) {
      case "left":
        return q(".workspace-split.mod-left-split");
      case "right":
        return q(".workspace-split.mod-right-split");
      case "tab":
        return (_a = q(".workspace-split.mod-root .workspace-tab-header-container")) != null ? _a : q(".workspace-tab-header-container");
      case "ribbon":
        return q(".workspace-ribbon.mod-left");
      case "statusbar":
        return q(".status-bar");
      case "header":
        return (_b = q(".workspace-split.mod-root .workspace-tab-header-container")) != null ? _b : q(".workspace-tab-header-container");
      default:
        return null;
    }
  }
  clearZone() {
    this.zone = null;
    for (const el of document.querySelectorAll(".bz-home-drop-target")) {
      el.classList.remove("bz-home-drop-target");
    }
    const hint = document.querySelector(".bz-home-drop-hint");
    if (hint) {
      hint.style.display = "none";
      hint.style.opacity = "0";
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
  async migrate(kind) {
    const root = this.panel.ensure();
    if (!root) return;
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
    const nowLeaf = this.hostLeaf(root);
    if (oldLeaf && oldLeaf !== nowLeaf) oldLeaf.detach();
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
    var _a, _b, _c;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.removeEsc();
    (_a = this.floatResizeObserver) == null ? void 0 : _a.disconnect();
    this.floatResizeObserver = null;
    this.clearGhost();
    this.clearZone();
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar", "header");
    (_b = this.floatLayer) == null ? void 0 : _b.remove();
    this.floatLayer = null;
    (_c = this.shelf) == null ? void 0 : _c.remove();
    this.shelf = null;
    this.panel.destroy();
  }
};

// src/settings.ts
var import_obsidian8 = require("obsidian");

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

// src/add-entry-modal.ts
var import_obsidian5 = require("obsidian");
var FILE_KINDS = ["note", "file", "image", "video", "audio", "script"];
var FileSuggestModal = class extends import_obsidian5.FuzzySuggestModal {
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
var AddEntryModal = class extends import_obsidian5.Modal {
  constructor(app, plugin, preset = {}, onAdded) {
    super(app);
    this.pathValue = "";
    this.urlValue = "";
    this.nameValue = "";
    this.iconValue = "";
    this.descValue = "";
    this.browseButton = null;
    this.scriptHint = null;
    this.nameInput = null;
    this.plugin = plugin;
    this.preset = preset;
    this.onAdded = onAdded;
    this.pathValue = preset.path || "";
    this.urlValue = preset.url || "";
    this.nameValue = preset.name || "";
    this.kind = preset.kind || (preset.url ? "link" : preset.path ? inferTargetKind(preset.path) : "note");
    this.lastKind = this.kind;
  }
  onOpen() {
    const { contentEl } = this;
    this.titleEl.setText("添加到 bz home");
    contentEl.addClass("bz-home-add-entry");
    new import_obsidian5.Setting(contentEl).setName("名称").setDesc("面板里显示的名字").addText((text) => {
      text.setPlaceholder("比如：项目笔记").setValue(this.nameValue).onChange((v) => {
        this.nameValue = v;
      });
      text.inputEl.focus();
    });
    new import_obsidian5.Setting(contentEl).setName("类型").setDesc("文件类入口会按类型给图标和颜色").addDropdown((dd) => {
      for (const kind of ["note", "file", "image", "video", "audio", "link", "script", "command"]) {
        dd.addOption(kind, TARGET_LABEL[kind]);
      }
      dd.setValue(this.kind).onChange((v) => {
        if (this.lastKind === "link") this.urlValue = this.targetInput.getValue();
        else this.pathValue = this.targetInput.getValue();
        this.kind = v;
        this.lastKind = this.kind;
        this.refreshTarget();
      });
    });
    this.targetSetting = new import_obsidian5.Setting(contentEl).setName("目标").setDesc("库内文件路径 / 外部链接 / 命令 id").addText((text) => {
      this.targetInput = text;
      text.setValue(this.currentTargetValue()).onChange((v) => {
        if (this.kind === "link") this.urlValue = v;
        else this.pathValue = v;
      });
    }).addButton((btn) => {
      this.browseButton = btn.buttonEl;
      btn.setButtonText("选择文件").onClick(() => {
        new FileSuggestModal(this.app, (file) => {
          this.pathValue = file.path;
          this.lastKind = this.kind;
          this.targetInput.setValue(file.path);
          if (!this.nameValue.trim()) {
            this.nameValue = nameFromPath(file.path);
            if (this.nameInput) this.nameInput.value = this.nameValue;
          }
        }).open();
      });
    });
    new import_obsidian5.Setting(contentEl).setName("图标").setDesc("lucide 图标名；留空按类型自动").addText((text) => text.setPlaceholder("file-text").onChange((v) => {
      this.iconValue = v.trim();
    }));
    new import_obsidian5.Setting(contentEl).setName("副标题").setDesc("可选；留空显示文件路径 / 链接").addText((text) => text.setPlaceholder("一句话说明").onChange((v) => {
      this.descValue = v.trim();
    }));
    this.scriptHint = contentEl.createEl("p", {
      cls: "bz-home-form-hint",
      text: "脚本入口会在点击时执行 .js 文件，能访问 Obsidian API 与本机文件；只添加你信任的脚本。"
    });
    const actions = contentEl.createDiv({ cls: "bz-home-form-actions" });
    const cancel = actions.createEl("button", { text: "取消" });
    cancel.addEventListener("click", () => this.close());
    const submit = actions.createEl("button", { text: "添加", cls: "mod-cta" });
    submit.addEventListener("click", () => {
      var _a;
      const ok = this.plugin.addEntryFromForm({
        name: this.nameValue,
        kind: this.kind,
        path: this.kind === "link" ? void 0 : this.targetInput.getValue().trim(),
        url: this.kind === "link" ? this.targetInput.getValue().trim() : void 0,
        icon: this.iconValue || void 0,
        desc: this.descValue || void 0
      });
      if (ok) {
        (_a = this.onAdded) == null ? void 0 : _a.call(this);
        this.close();
      }
    });
    this.nameInput = contentEl.querySelector(".bz-home-add-entry input");
    this.refreshTarget();
  }
  onClose() {
    this.contentEl.empty();
  }
  currentTargetValue() {
    return this.kind === "link" ? this.urlValue : this.pathValue;
  }
  refreshTarget() {
    const isLink = this.kind === "link";
    this.targetSetting.setName(isLink ? "链接" : this.kind === "command" ? "命令 id" : "文件路径");
    this.targetInput.setPlaceholder(
      isLink ? "https://…" : this.kind === "command" ? "plugin-id:command-id" : "笔记/项目/文件.md"
    );
    this.targetInput.setValue(this.currentTargetValue());
    if (this.browseButton) {
      this.browseButton.style.display = FILE_KINDS.includes(this.kind) ? "" : "none";
    }
    if (this.scriptHint) {
      this.scriptHint.style.display = this.kind === "script" ? "" : "none";
    }
    if (isLink) {
      const value = this.targetInput.getValue().trim();
      if (value && !isSafeExternalUrl(value)) {
        this.targetSetting.setDesc("只支持 http(s) / obsidian / mailto");
      } else {
        this.targetSetting.setDesc("外部链接");
      }
    } else if (this.kind === "command") {
      this.targetSetting.setDesc("Obsidian 命令 id，比如 workspace:split-right");
    } else {
      this.targetSetting.setDesc("库内文件路径；也可以点右侧选择");
    }
  }
};

// src/copy-entries-modal.ts
var import_obsidian6 = require("obsidian");
var CopyEntriesModal = class extends import_obsidian6.Modal {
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
    const row = new import_obsidian6.Setting(this.listEl).setName(entry.name).setDesc([kind, entry.owner || "", parts[0] || ""].filter(Boolean).join(" · "));
    row.addToggle((toggle) => {
      toggle.setValue(!this.plugin.isCopyEntryHidden(this.copyId, entry.id)).onChange((value) => {
        this.plugin.setCopyEntryHidden(this.copyId, entry.id, !value);
        const count = this.plugin.registry.all().filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
        this.countEl.setText(`显示 ${count} / ${this.plugin.registry.all().length}`);
      });
    });
  }
};

// src/confirm-modal.ts
var import_obsidian7 = require("obsidian");
var ConfirmModal = class extends import_obsidian7.Modal {
  constructor(app, opts) {
    super(app);
    this.settled = false;
    this.opts = opts;
  }
  onOpen() {
    const { contentEl, titleEl } = this;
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

// src/settings.ts
var BzHomeSettingTab = class extends import_obsidian8.PluginSettingTab {
  constructor(plugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("bz-home-settings");
    this.renderCopies(containerEl);
    this.renderEntries(containerEl);
    this.renderMisc(containerEl);
  }
  /* ---------------- 面板副本 ---------------- */
  renderCopies(containerEl) {
    containerEl.createEl("h2", { text: "面板副本" });
    containerEl.createEl("p", {
      text: "每个副本是一份独立面板：可以同时停在浮窗 / 侧栏 / 标签页 / 底栏 / 灵动岛，各自显示不同的入口。面板标题栏的复制钮也能直接复制当前副本。",
      cls: "bz-home-settings-desc"
    });
    const list = containerEl.createDiv({ cls: "bz-home-settings-list" });
    for (const rt of this.plugin.copies.values()) {
      const copy = rt.data;
      const all = this.plugin.registry.all();
      const visible = all.filter((e) => !this.plugin.isCopyEntryHidden(copy.id, e.id)).length;
      const kind = copy.kind === "dock" ? "bottom" : copy.kind === "status" ? "statusbar" : copy.kind;
      const formName = KIND_NAME[kind] || "浮窗";
      const row = new import_obsidian8.Setting(list).setName(copy.name + (copy.id === this.plugin.activeId ? "（当前）" : "")).setDesc(`当前形态：${formName} · 显示 ${visible} / ${all.length} 个入口`);
      row.addButton((btn) => btn.setButtonText("打开").onClick(() => rt.host.open()));
      row.addButton((btn) => btn.setButtonText("入口").setTooltip("勾选这份副本显示哪些入口").onClick(() => new CopyEntriesModal(this.app, this.plugin, copy.id, () => this.display()).open()));
      row.addButton((btn) => btn.setButtonText("重命名").onClick(() => new RenameCopyModal(this.app, copy.name, (name) => {
        this.plugin.setCopyName(copy.id, name);
        this.display();
      }).open()));
      row.addButton((btn) => btn.setButtonText("删除").setWarning().onClick(() => {
        new ConfirmModal(this.app, {
          title: "删除面板副本",
          body: `「${copy.name}」的停靠形态和入口选择会一起删除；手动添加的入口仍在，其他副本不受影响。`,
          cta: "删除",
          danger: true,
          onConfirm: () => {
            this.plugin.deleteCopy(copy.id);
            this.display();
          }
        }).open();
      }));
    }
    new import_obsidian8.Setting(containerEl).setName("新建空白面板").setDesc("默认显示全部入口，打开为浮窗；之后可以单独勾选它自己的入口。").addButton((btn) => btn.setButtonText("新建").setCta().onClick(() => {
      this.plugin.createCopy();
      this.display();
    }));
  }
  /* ---------------- 入口清单 ---------------- */
  renderEntries(containerEl) {
    containerEl.createEl("h2", { text: "入口" });
    containerEl.createEl("p", {
      text: "内置「读书 / 复习 / 记账本」三个配套插件入口；其余来自已装插件的「打开」类命令、手动添加的笔记 / 文件 / 链接 / 脚本，以及别的插件用 window.bzHome.register(...) 注册的项。",
      cls: "bz-home-settings-desc"
    });
    new import_obsidian8.Setting(containerEl).setName("扫描与添加").setDesc("启用新插件后补扫；文件也可以从文件列表右键「添加到 bz home」。").addButton((btn) => btn.setButtonText("重新扫描").onClick(() => {
      const n = this.plugin.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
      this.plugin.renderAll();
      this.display();
      btn.setButtonText(n > 0 ? `新增 ${n} 个` : "没有新增");
    })).addButton((btn) => btn.setButtonText("添加内容入口").setCta().onClick(() => new AddEntryModal(this.app, this.plugin, {}, () => this.display()).open())).addButton((btn) => btn.setButtonText("选择文件").onClick(() => this.plugin.pickFileForEntry(() => this.display())));
    const all = this.plugin.registry.all();
    if (!all.length) {
      containerEl.createEl("p", { text: "还没有发现任何入口。", cls: "bz-home-settings-desc" });
      return;
    }
    const list = containerEl.createDiv({ cls: "bz-home-settings-list" });
    for (const entry of all.sort((a, b) => {
      var _a, _b;
      return ((_a = a.order) != null ? _a : 900) - ((_b = b.order) != null ? _b : 900);
    })) {
      const builtin = COMPANIONS.some((spec) => spec.id === entry.id);
      const target = targetOf(entry);
      const kind = target ? TARGET_LABEL[target.kind] : "";
      const source = builtin ? "内置配套插件" : entry.owner === "user" ? "手动添加" : entry.owner === "external" ? "外部注册" : entry.owner ? `插件 ${entry.owner}` : "自动发现";
      const detail = (target == null ? void 0 : target.path) || (target == null ? void 0 : target.url) || entry.desc || entry.id;
      const row = new import_obsidian8.Setting(list).setName(entry.name).setDesc([source, kind, detail].filter(Boolean).join(" · "));
      if (entry.owner === "user") {
        row.addButton((btn) => btn.setButtonText("删除").setWarning().onClick(() => {
          this.plugin.removeCustomEntry(entry.id);
          this.display();
        }));
      }
    }
  }
  /* ---------------- 其他 ---------------- */
  renderMisc(containerEl) {
    containerEl.createEl("h2", { text: "脚本" });
    new import_obsidian8.Setting(containerEl).setName("执行脚本前确认").setDesc("关掉后，点击脚本入口会直接执行，不再弹确认窗。只建议在自己完全信任的库里关。").addToggle((toggle) => toggle.setValue(this.plugin.getData().confirmScripts !== false).onChange((value) => this.plugin.setConfirmScripts(value)));
  }
};
var RenameCopyModal = class extends import_obsidian8.Modal {
  constructor(app, current, onSave) {
    super(app);
    this.input = null;
    this.current = current;
    this.onSave = onSave;
  }
  onOpen() {
    this.titleEl.setText("重命名面板");
    const { contentEl } = this;
    new import_obsidian8.Setting(contentEl).setName("名称").addText((text) => {
      this.input = text;
      text.setValue(this.current).onChange(() => void 0);
      text.inputEl.focus();
      text.inputEl.select();
    });
    const bar = contentEl.createDiv({ cls: "bz-home-form-actions" });
    const cancel = bar.createEl("button", { text: "取消" });
    cancel.addEventListener("click", () => this.close());
    const save = bar.createEl("button", { text: "保存", cls: "mod-cta" });
    save.addEventListener("click", () => {
      var _a;
      const name = ((_a = this.input) == null ? void 0 : _a.getValue().trim()) || "";
      if (!name) return;
      this.onSave(name);
      this.close();
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/install-modal.ts
var import_obsidian9 = require("obsidian");
var CompanionInstallModal = class extends import_obsidian9.Modal {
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
    (0, import_obsidian9.setIcon)(iconBox, this.spec.icon);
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

// src/main.ts
var COMMAND_WAIT_MS = 12e3;
var CUSTOM_ORDER = 400;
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
      const kind = inferTargetKind(file.path);
      menu.addItem((item) => item.setTitle("添加到 bz home").setIcon("layout-grid").onClick(() => new AddEntryModal(this.app, this, {
        name: nameFromPath(file.path),
        path: file.path,
        kind
      }).open()));
    }));
    this.installBridge();
    this.addSettingTab(new BzHomeSettingTab(this));
    for (const rt of this.copies.values()) await rt.host.restore();
    void this.refreshCompanions();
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
    const panel = new Panel({
      entries: () => this.entriesFor(copy.id),
      run: (entry) => this.runEntry(entry, copy.id),
      badge: (entry) => this.badgeOf(entry),
      dim: (entry) => this.isDim(entry),
      duplicate: () => this.duplicateCopy(copy.id),
      copyName: copy.name,
      place: (kind) => this.placeCopy(copy.id, kind)
    });
    const host = new HostManager(this, panel, copy.id);
    const rt = { data: copy, panel, host };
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
      color: TARGET_COLOR[form.kind],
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
    (this.data.custom || []).forEach((entry, index) => this.registerStoredEntry(entry, index));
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
  /** 设置页「添加入口」：先选文件再开表单 */
  pickFileForEntry(onAdded) {
    new FileSuggestModal(this.app, (file) => {
      new AddEntryModal(this.app, this, {
        name: nameFromPath(file.path),
        path: file.path,
        kind: inferTargetKind(file.path)
      }, onAdded).open();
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
  /** 行尾灰字：内置插件看安装状态；内容入口标类型 */
  badgeOf(entry) {
    const spec = companionOf(entry.id);
    if (spec) return companionBadge(this.companionStates.get(entry.id), spec);
    return badgeOfTarget(entry);
  }
  /** 只有「没装好」才灰（装了但禁用着不灰，与 bz 首页同判据） */
  isDim(entry) {
    if (!companionOf(entry.id)) return false;
    const state = this.companionStates.get(entry.id);
    return !!state && !isCompanionHealthy(state);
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
      return (_a = activeHost()) == null ? void 0 : _a.showFloat();
    } });
    this.addCommand({ id: "place-left", name: "停靠：左栏页", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.openSide("left"));
    } });
    this.addCommand({ id: "place-right", name: "停靠：右栏页", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.openSide("right"));
    } });
    this.addCommand({ id: "place-tab", name: "停靠：标签页", callback: () => {
      var _a;
      return void ((_a = activeHost()) == null ? void 0 : _a.openTab());
    } });
    this.addCommand({ id: "place-bottom", name: "停靠：底栏", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountBottom();
    } });
    this.addCommand({ id: "place-island", name: "停靠：灵动岛", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountIsland();
    } });
    this.addCommand({ id: "place-edge-left", name: "停靠：左贴边", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountEdge("left");
    } });
    this.addCommand({ id: "place-edge-right", name: "停靠：右贴边", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountEdge("right");
    } });
    this.addCommand({ id: "place-ribbon", name: "停靠：图标区", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountRibbonEntry();
    } });
    this.addCommand({ id: "place-statusbar", name: "停靠：状态栏", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountStatusbarEntry();
    } });
    this.addCommand({ id: "place-header", name: "停靠：页眉图标", callback: () => {
      var _a;
      return (_a = activeHost()) == null ? void 0 : _a.mountHeaderEntry();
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
      callback: () => new AddEntryModal(this.app, this).open()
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
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof import_obsidian10.TFile)) {
          new import_obsidian10.Notice("先打开一篇笔记");
          return;
        }
        new AddEntryModal(this.app, this, {
          name: nameFromPath(file.path),
          path: file.path,
          kind: inferTargetKind(file.path)
        }).open();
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
    data.confirmScripts = data.confirmScripts !== false;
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2tub3duLnRzIiwgInNyYy9yZWdpc3RyeS50cyIsICJzcmMvcGFuZWwudHMiLCAic3JjL2hvc3QvaG9zdC50cyIsICJzcmMvaG9zdC92aWV3LnRzIiwgInNyYy9zZXR0aW5ncy50cyIsICJzcmMvY29tcGFuaW9ucy50cyIsICJzcmMvdGFyZ2V0cy50cyIsICJzcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgInNyYy9jb3B5LWVudHJpZXMtbW9kYWwudHMiLCAic3JjL2NvbmZpcm0tbW9kYWwudHMiLCAic3JjL2luc3RhbGwtbW9kYWwudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogYnogaG9tZSDigJQg6YCa55So5YWl5Y+jICsg5Y+v5YGc6Z2g5aSW5aOz44CCXG4gKlxuICog5pys6Lqr5LiN5riy5p+T5Lu75L2V5Z+f55qE5YaF5a6577ya5YWl5Y+j5p2l6Ieq44CM5YaF572u55qE5LiJ5Liq6YWN5aWX5o+S5Lu244CNK1xuICog44CM6Ieq5Yqo5Y+R546w5YW25LuW5o+S5Lu255qEICotb3BlbiDlkb3ku6TjgI0r44CM5omL5Yqo5re75Yqg55qE56yU6K6wL+aWh+S7ti/pk77mjqUv6ISa5pys44CNK1xuICog44CM5YW25LuW5o+S5Lu26YCa6L+HIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIg5Li75Yqo5rOo5YaM44CN44CCXG4gKlxuICog5q+P5Liq44CM5Ymv5pys44CN5piv5LiA5aWX54us56uL55qEIFBhbmVsICsgSG9zdE1hbmFnZXIgKyB2aWV3IHR5cGXvvJpcbiAqIOWkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym+KApuKApu+8jFxuICog5q+P5Lu95Ymv5pys5ZCE6Ieq6ZqQ6JeP5LiN5ZCM55qE5YWl5Y+j44CCXG4gKi9cbmltcG9ydCB7IE5vdGljZSwgUGx1Z2luLCBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIEJSSURHRV9LRVksXG4gIEVudHJ5UmVnaXN0cnksXG4gIHR5cGUgQnpIb21lQnJpZGdlLFxuICB0eXBlIEJ6SG9tZUVudHJ5LFxuICB0eXBlIEVudHJ5VGFyZ2V0LFxuICB0eXBlIEVudHJ5VGFyZ2V0S2luZCxcbn0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBQYW5lbCB9IGZyb20gJy4vcGFuZWwnO1xuaW1wb3J0IHsgSG9zdE1hbmFnZXIsIHR5cGUgSG9zdEtpbmQgfSBmcm9tICcuL2hvc3QvaG9zdCc7XG5pbXBvcnQgeyBIb21lVmlldywgaG9tZVZpZXdUeXBlIH0gZnJvbSAnLi9ob3N0L3ZpZXcnO1xuaW1wb3J0IHsgQnpIb21lU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OUyxcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25CYWRnZSxcbiAgY29tcGFuaW9uT2YsXG4gIGVuYWJsZUNvbXBhbmlvbixcbiAgaXNDb21wYW5pb25IZWFsdGh5LFxuICByZWFkQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3BlYyxcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcbmltcG9ydCB7IENvbXBhbmlvbkluc3RhbGxNb2RhbCB9IGZyb20gJy4vaW5zdGFsbC1tb2RhbCc7XG5pbXBvcnQgeyBDT01QQU5JT05fT1JERVIgfSBmcm9tICcuL2tub3duJztcbmltcG9ydCB7XG4gIFRBUkdFVF9DT0xPUixcbiAgVEFSR0VUX0lDT04sXG4gIGJhZGdlT2ZUYXJnZXQsXG4gIGluZmVyVGFyZ2V0S2luZCxcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXG4gIG5hbWVGcm9tUGF0aCxcbiAgdGFyZ2V0T2YsXG59IGZyb20gJy4vdGFyZ2V0cyc7XG5pbXBvcnQgeyBBZGRFbnRyeU1vZGFsLCBGaWxlU3VnZ2VzdE1vZGFsIH0gZnJvbSAnLi9hZGQtZW50cnktbW9kYWwnO1xuaW1wb3J0IHsgQ29uZmlybU1vZGFsIH0gZnJvbSAnLi9jb25maXJtLW1vZGFsJztcbmltcG9ydCB7IENvcHlFbnRyaWVzTW9kYWwgfSBmcm9tICcuL2NvcHktZW50cmllcy1tb2RhbCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29weURhdGEge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ/OiBzdHJpbmc7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbiAgLyoqIOi/meS7veWJr+acrOS4jeaYvuekuueahOWFpeWPoyBpZCAqL1xuICBoaWRkZW4/OiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTdG9yZWRFbnRyeSB7XG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgaWNvbj86IHN0cmluZztcbiAgY29sb3I/OiBzdHJpbmc7XG4gIGRlc2M/OiBzdHJpbmc7XG4gIHRhcmdldDogRW50cnlUYXJnZXQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGx1Z2luRGF0YSB7XG4gIGNvcGllcz86IENvcHlEYXRhW107XG4gIGFjdGl2ZT86IHN0cmluZztcbiAgY3VzdG9tPzogU3RvcmVkRW50cnlbXTtcbiAgY29uZmlybVNjcmlwdHM/OiBib29sZWFuO1xuICAvKiog5pen54mI5Y2V6Z2i5p2/5a2X5q6177yM5LuF55So5LqO6L+B56e7ICovXG4gIGtpbmQ/OiBzdHJpbmc7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbiAgaGlkZGVuPzogc3RyaW5nW107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29weVJ1bnRpbWUge1xuICBkYXRhOiBDb3B5RGF0YTtcbiAgcGFuZWw6IFBhbmVsO1xuICBob3N0OiBIb3N0TWFuYWdlcjtcbn1cblxuLyoqIOWGhee9ruaPkuS7tuWFpeWPo+etieeahOWRveS7pOazqOWGjOS4iumZkO+8muWImuWQr+eUqOaXtiBjb21tYW5kcyDooajopoHnrYkgb25sb2FkIOi3keWujCAqL1xuY29uc3QgQ09NTUFORF9XQUlUX01TID0gMTIwMDA7XG4vKiog5omL5Yqo5YWl5Y+j5o6S5Zyo5YaF572u5Z+f5LmL5ZCO44CB6Ieq5Yqo5Y+R546w5ZG95Luk5LmL5YmNICovXG5jb25zdCBDVVNUT01fT1JERVIgPSA0MDA7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEJ6SG9tZVBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIHJlZ2lzdHJ5ID0gbmV3IEVudHJ5UmVnaXN0cnkoKTtcbiAgY29waWVzID0gbmV3IE1hcDxzdHJpbmcsIENvcHlSdW50aW1lPigpO1xuICBhY3RpdmVJZCA9ICdtYWluJztcbiAgcHJpdmF0ZSBkYXRhOiBQbHVnaW5EYXRhID0ge307XG4gIHByaXZhdGUgY29tcGFuaW9uU3RhdGVzID0gbmV3IE1hcDxzdHJpbmcsIENvbXBhbmlvblN0YXRlPigpO1xuICBwcml2YXRlIGNvbXBhbmlvblJlZnJlc2hBdCA9IDA7XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY3JpcHRDb25maXJtZWQgPSBmYWxzZTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5kYXRhID0gdGhpcy5ub3JtYWxpemVEYXRhKFxuICAgICAgKChhd2FpdCB0aGlzLmxvYWREYXRhKCkuY2F0Y2goKCkgPT4gbnVsbCkpIGFzIFBsdWdpbkRhdGEgfCBudWxsKSA/PyB7fSxcbiAgICApO1xuXG4gICAgdGhpcy5yZWdpc3RlckNvbXBhbmlvbnMoKTtcbiAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgdGhpcy5sb2FkQ3VzdG9tRW50cmllcygpO1xuXG4gICAgZm9yIChjb25zdCBjb3B5IG9mIHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pIHRoaXMuY3JlYXRlUnVudGltZShjb3B5KTtcbiAgICB0aGlzLmFjdGl2ZUlkID0gdGhpcy5kYXRhLmFjdGl2ZSAmJiB0aGlzLmNvcGllcy5oYXModGhpcy5kYXRhLmFjdGl2ZSlcbiAgICAgID8gdGhpcy5kYXRhLmFjdGl2ZVxuICAgICAgOiAodGhpcy5jb3BpZXMua2V5cygpLm5leHQoKS52YWx1ZSB8fCAnbWFpbicpO1xuXG4gICAgLy8g5biD5bGA5bCx57uq5ZCO5YaN5omr5LiA5qyh77ya5Yir55qE5o+S5Lu25Y+v6IO95q+U5pys5o+S5Lu25pmaIG9ubG9hZO+8jOmCo+aXtuWRveS7pOihqOi/mOayoemTuua7oVxuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHtcbiAgICAgIHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyQ29tbWFuZHMoKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAoKSA9PiB7XG4gICAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpO1xuICAgIH0pKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdmaWxlLW1lbnUnLCAobWVudSwgZmlsZSkgPT4ge1xuICAgICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xuICAgICAgY29uc3Qga2luZCA9IGluZmVyVGFyZ2V0S2luZChmaWxlLnBhdGgpO1xuICAgICAgbWVudS5hZGRJdGVtKChpdGVtKSA9PiBpdGVtXG4gICAgICAgIC5zZXRUaXRsZSgn5re75Yqg5YiwIGJ6IGhvbWUnKVxuICAgICAgICAuc2V0SWNvbignbGF5b3V0LWdyaWQnKVxuICAgICAgICAub25DbGljaygoKSA9PiBuZXcgQWRkRW50cnlNb2RhbCh0aGlzLmFwcCwgdGhpcywge1xuICAgICAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aChmaWxlLnBhdGgpLFxuICAgICAgICAgIHBhdGg6IGZpbGUucGF0aCxcbiAgICAgICAgICBraW5kLFxuICAgICAgICB9KS5vcGVuKCkpKTtcbiAgICB9KSk7XG5cbiAgICB0aGlzLmluc3RhbGxCcmlkZ2UoKTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IEJ6SG9tZVNldHRpbmdUYWIodGhpcykpO1xuXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgYXdhaXQgcnQuaG9zdC5yZXN0b3JlKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICBvbnVubG9hZCgpOiB2b2lkIHtcbiAgICBpZiAoKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSkge1xuICAgICAgZGVsZXRlICh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV07XG4gICAgfVxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHJ0Lmhvc3QuZGlzcG9zZSgpO1xuICAgIHRoaXMuZmx1c2hEYXRhKCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWJr+acrCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgdmlld1R5cGVPZihjb3B5SWQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGhvbWVWaWV3VHlwZShjb3B5SWQpO1xuICB9XG5cbiAgZ2V0Q29weURhdGEoY29weUlkOiBzdHJpbmcpOiBDb3B5RGF0YSB7XG4gICAgcmV0dXJuIHRoaXMuY29waWVzLmdldChjb3B5SWQpPy5kYXRhXG4gICAgICA/PyAodGhpcy5kYXRhLmNvcGllcyB8fCBbXSkuZmluZCgoYykgPT4gYy5pZCA9PT0gY29weUlkKVxuICAgICAgPz8geyBpZDogY29weUlkLCBuYW1lOiAn5Li76Z2i5p2/JyB9O1xuICB9XG5cbiAgY29weU5hbWUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkubmFtZTtcbiAgfVxuXG4gIGFjdGl2ZVJ1bnRpbWUoKTogQ29weVJ1bnRpbWUgfCBudWxsIHtcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldCh0aGlzLmFjdGl2ZUlkKTtcbiAgICBpZiAocnQpIHJldHVybiBydDtcbiAgICBjb25zdCBmaXJzdCA9IHRoaXMuY29waWVzLnZhbHVlcygpLm5leHQoKTtcbiAgICByZXR1cm4gZmlyc3QuZG9uZSA/IG51bGwgOiBmaXJzdC52YWx1ZTtcbiAgfVxuXG4gIHNldEFjdGl2ZUNvcHkoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuY29waWVzLmhhcyhjb3B5SWQpIHx8IHRoaXMuYWN0aXZlSWQgPT09IGNvcHlJZCkgcmV0dXJuO1xuICAgIHRoaXMuYWN0aXZlSWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5kYXRhLmFjdGl2ZSA9IGNvcHlJZDtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOi/meS7veWJr+acrOWunumZheaYvuekuueahOWFpeWPo++8muWFqOWxgOazqOWGjOihqOWHj+WOu+acrOWJr+acrOmakOiXj+eahCBpZCAqL1xuICBlbnRyaWVzRm9yKGNvcHlJZDogc3RyaW5nKTogQnpIb21lRW50cnlbXSB7XG4gICAgY29uc3QgaGlkZGVuID0gbmV3IFNldCh0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkuaGlkZGVuIHx8IFtdKTtcbiAgICByZXR1cm4gdGhpcy5yZWdpc3RyeS5saXN0KCkuZmlsdGVyKChlKSA9PiAhaGlkZGVuLmhhcyhlLmlkKSk7XG4gIH1cblxuICBwYXRjaENvcHkoY29weUlkOiBzdHJpbmcsIHBhdGNoOiBQYXJ0aWFsPENvcHlEYXRhPik6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuO1xuICAgIE9iamVjdC5hc3NpZ24ocnQuZGF0YSwgcGF0Y2gpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICAvKiog5Y+z5qCP5b2i5oCB5LiL5ouJ77ya55u05o6l6L+B56e75Yiw55uu5qCH5b2i5oCBICovXG4gIHBsYWNlQ29weShjb3B5SWQ6IHN0cmluZywga2luZDogSG9zdEtpbmQpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMuY29waWVzLmdldChjb3B5SWQpPy5ob3N0LnBsYWNlKGtpbmQpO1xuICB9XG5cbiAgc2V0Q29weUVudHJ5SGlkZGVuKGNvcHlJZDogc3RyaW5nLCBlbnRyeUlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuO1xuICAgIGNvbnN0IHNldCA9IG5ldyBTZXQocnQuZGF0YS5oaWRkZW4gfHwgW10pO1xuICAgIGlmIChoaWRkZW4pIHNldC5hZGQoZW50cnlJZCk7XG4gICAgZWxzZSBzZXQuZGVsZXRlKGVudHJ5SWQpO1xuICAgIHJ0LmRhdGEuaGlkZGVuID0gWy4uLnNldF07XG4gICAgcnQucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIGlzQ29weUVudHJ5SGlkZGVuKGNvcHlJZDogc3RyaW5nLCBlbnRyeUlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gKHRoaXMuZ2V0Q29weURhdGEoY29weUlkKS5oaWRkZW4gfHwgW10pLmluY2x1ZGVzKGVudHJ5SWQpO1xuICB9XG5cbiAgcmVzZXRDb3B5RW50cmllcyhjb3B5SWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuO1xuICAgIHJ0LmRhdGEuaGlkZGVuID0gW107XG4gICAgcnQucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIHNldENvcHlOYW1lKGNvcHlJZDogc3RyaW5nLCBuYW1lOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xuICAgIGNvbnN0IG5leHQgPSBuYW1lLnRyaW0oKTtcbiAgICBpZiAoIXJ0IHx8ICFuZXh0KSByZXR1cm47XG4gICAgcnQuZGF0YS5uYW1lID0gbmV4dDtcbiAgICBydC5wYW5lbC5zZXRDb3B5TmFtZShuZXh0KTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOWkjeWItuS4gOS7ve+8muWFpeWPo+aYvumakOi3n+edgOa6kOWJr+acrO+8jOiQveWcqOa1rueql++8jOS9jee9rumUmeW8gOS4gOeCuSAqL1xuICBkdXBsaWNhdGVDb3B5KHNvdXJjZUlkOiBzdHJpbmcpOiBDb3B5UnVudGltZSB8IG51bGwge1xuICAgIGNvbnN0IHNyYyA9IHRoaXMuY29waWVzLmdldChzb3VyY2VJZCk7XG4gICAgaWYgKCFzcmMpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGlkID0gdGhpcy5uZXdDb3B5SWQoKTtcbiAgICBsZXQgZmxvYXQ6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICAgIGlmIChzcmMuZGF0YS5mbG9hdCkgZmxvYXQgPSB7IHg6IHNyYy5kYXRhLmZsb2F0LnggKyAyOCwgeTogc3JjLmRhdGEuZmxvYXQueSArIDI4IH07XG4gICAgZWxzZSBpZiAoc3JjLmRhdGEua2luZCA9PT0gJ2Zsb2F0Jykge1xuICAgICAgLy8g5rqQ5Ymv5pys5LuO5rKh5ouW6L+H77ya5oyJ5a6D5b2T5YmN5bGF5Lit55qE5a6e6ZmF5L2N572u6ZSZ5byA77yM5Yir6K6p5Lik5Lu95a6M5YWo5Y+g5L2PXG4gICAgICBjb25zdCByZWN0ID0gc3JjLnBhbmVsLmdldCgpPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGlmIChyZWN0KSBmbG9hdCA9IHsgeDogcmVjdC54ICsgMjgsIHk6IHJlY3QueSArIDI4IH07XG4gICAgfVxuICAgIC8vIOOAjOS4u+mdouadvyDlia/mnKwg5Ymv5pys44CN6L+Z56eN5Y+g6K+N5rKh5pyJ5L+h5oGv6YeP77ya5Y675o6J5bC+6YOo5Ymv5pys5qCH6K6w77yM55So57yW5Y+36YCS5aKeXG4gICAgY29uc3QgYmFzZSA9IHNyYy5kYXRhLm5hbWUucmVwbGFjZSgvXFxzKuWJr+acrChcXHMrXFxkKyk/JC8sICcnKSB8fCBzcmMuZGF0YS5uYW1lO1xuICAgIGNvbnN0IGNvcHk6IENvcHlEYXRhID0ge1xuICAgICAgaWQsXG4gICAgICBuYW1lOiB0aGlzLnVuaXF1ZU5hbWUoYCR7YmFzZX0g5Ymv5pysYCksXG4gICAgICBraW5kOiAnZmxvYXQnLFxuICAgICAgZmxvYXQsXG4gICAgICBmbG9hdFNpemU6IHNyYy5kYXRhLmZsb2F0U2l6ZSA/IHsgLi4uc3JjLmRhdGEuZmxvYXRTaXplIH0gOiBudWxsLFxuICAgICAgaGlkZGVuOiBbLi4uKHNyYy5kYXRhLmhpZGRlbiB8fCBbXSldLFxuICAgIH07XG4gICAgY29uc3QgcnQgPSB0aGlzLmNyZWF0ZVJ1bnRpbWVBZnRlckluc2VydChjb3B5KTtcbiAgICB0aGlzLmFjdGl2ZUlkID0gaWQ7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICBydC5ob3N0LnNob3dGbG9hdCgpO1xuICAgIG5ldyBOb3RpY2UoYOW3suWkjeWItuS4uuOAjCR7Y29weS5uYW1lfeOAjWApO1xuICAgIHJldHVybiBydDtcbiAgfVxuXG4gIC8qKiDmlrDlu7rkuIDku73nqbrlia/mnKzvvJrpu5jorqTmmL7npLrlhajpg6jlhaXlj6MgKi9cbiAgY3JlYXRlQ29weSgpOiBDb3B5UnVudGltZSB7XG4gICAgY29uc3QgY29weTogQ29weURhdGEgPSB7XG4gICAgICBpZDogdGhpcy5uZXdDb3B5SWQoKSxcbiAgICAgIG5hbWU6IHRoaXMudW5pcXVlTmFtZSgn6Z2i5p2/JyksXG4gICAgICBraW5kOiAnZmxvYXQnLFxuICAgICAgZmxvYXQ6IG51bGwsXG4gICAgICBmbG9hdFNpemU6IG51bGwsXG4gICAgICBoaWRkZW46IFtdLFxuICAgIH07XG4gICAgY29uc3QgcnQgPSB0aGlzLmNyZWF0ZVJ1bnRpbWVBZnRlckluc2VydChjb3B5KTtcbiAgICB0aGlzLmFjdGl2ZUlkID0gY29weS5pZDtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIHJ0Lmhvc3Quc2hvd0Zsb2F0KCk7XG4gICAgcmV0dXJuIHJ0O1xuICB9XG5cbiAgLyoqIOWFiOiQvei/myBkYXRhLmNvcGllc++8jOWGjeW7uiBydW50aW1l77yaSG9zdE1hbmFnZXIg5p6E6YCg5pe26KaB5LuO5pWw5o2u6YeM5o6l5L2P5L2N572u5ZKM5bC65a+4ICovXG4gIHByaXZhdGUgY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHk6IENvcHlEYXRhKTogQ29weVJ1bnRpbWUge1xuICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4uKHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pLCBjb3B5XTtcbiAgICByZXR1cm4gdGhpcy5jcmVhdGVSdW50aW1lKGNvcHkpO1xuICB9XG5cbiAgZGVsZXRlQ29weShjb3B5SWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIGlmICh0aGlzLmNvcGllcy5zaXplIDw9IDEpIHtcbiAgICAgIG5ldyBOb3RpY2UoJ+iHs+WwkeeVmeS4gOS4qumdouadv++8jOS4jeiDveWIoOmZpOacgOWQjuS4gOS4qicpO1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldChjb3B5SWQpO1xuICAgIGlmICghcnQpIHJldHVybiBmYWxzZTtcbiAgICBydC5ob3N0LmRlc3Ryb3koKTtcbiAgICB0aGlzLmNvcGllcy5kZWxldGUoY29weUlkKTtcbiAgICB0aGlzLmRhdGEuY29waWVzID0gKHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pLmZpbHRlcigoYykgPT4gYy5pZCAhPT0gY29weUlkKTtcbiAgICBpZiAodGhpcy5hY3RpdmVJZCA9PT0gY29weUlkKSB0aGlzLmFjdGl2ZUlkID0gdGhpcy5jb3BpZXMua2V5cygpLm5leHQoKS52YWx1ZSB8fCAnbWFpbic7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICBuZXcgTm90aWNlKGDlt7LliKDpmaTjgIwke3J0LmRhdGEubmFtZX3jgI1gKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgbmV3Q29weUlkKCk6IHN0cmluZyB7XG4gICAgbGV0IGlkID0gYGNvcHktJHtEYXRlLm5vdygpLnRvU3RyaW5nKDM2KX1gO1xuICAgIGxldCBuID0gMjtcbiAgICB3aGlsZSAodGhpcy5jb3BpZXMuaGFzKGlkKSkgaWQgPSBgY29weS0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfS0ke24rK31gO1xuICAgIHJldHVybiBpZDtcbiAgfVxuXG4gIHByaXZhdGUgdW5pcXVlTmFtZShiYXNlOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5hbWVzID0gbmV3IFNldChbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocikgPT4gci5kYXRhLm5hbWUpKTtcbiAgICBpZiAoIW5hbWVzLmhhcyhiYXNlKSkgcmV0dXJuIGJhc2U7XG4gICAgbGV0IG4gPSAyO1xuICAgIHdoaWxlIChuYW1lcy5oYXMoYCR7YmFzZX0gJHtufWApKSBuICs9IDE7XG4gICAgcmV0dXJuIGAke2Jhc2V9ICR7bn1gO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVSdW50aW1lKGNvcHk6IENvcHlEYXRhKTogQ29weVJ1bnRpbWUge1xuICAgIGNvbnN0IHBhbmVsID0gbmV3IFBhbmVsKHtcbiAgICAgIGVudHJpZXM6ICgpID0+IHRoaXMuZW50cmllc0Zvcihjb3B5LmlkKSxcbiAgICAgIHJ1bjogKGVudHJ5KSA9PiB0aGlzLnJ1bkVudHJ5KGVudHJ5LCBjb3B5LmlkKSxcbiAgICAgIGJhZGdlOiAoZW50cnkpID0+IHRoaXMuYmFkZ2VPZihlbnRyeSksXG4gICAgICBkaW06IChlbnRyeSkgPT4gdGhpcy5pc0RpbShlbnRyeSksXG4gICAgICBkdXBsaWNhdGU6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weShjb3B5LmlkKSxcbiAgICAgIGNvcHlOYW1lOiBjb3B5Lm5hbWUsXG4gICAgICBwbGFjZTogKGtpbmQpID0+IHRoaXMucGxhY2VDb3B5KGNvcHkuaWQsIGtpbmQgYXMgSG9zdEtpbmQpLFxuICAgIH0pO1xuICAgIGNvbnN0IGhvc3QgPSBuZXcgSG9zdE1hbmFnZXIodGhpcywgcGFuZWwsIGNvcHkuaWQpO1xuICAgIGNvbnN0IHJ0OiBDb3B5UnVudGltZSA9IHsgZGF0YTogY29weSwgcGFuZWwsIGhvc3QgfTtcbiAgICB0aGlzLmNvcGllcy5zZXQoY29weS5pZCwgcnQpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFxuICAgICAgdGhpcy52aWV3VHlwZU9mKGNvcHkuaWQpLFxuICAgICAgKGxlYWYpID0+IG5ldyBIb21lVmlldyhsZWFmLCBob3N0LCB0aGlzLnZpZXdUeXBlT2YoY29weS5pZCksICgpID0+IHRoaXMuY29weU5hbWUoY29weS5pZCkpLFxuICAgICk7XG4gICAgcmV0dXJuIHJ0O1xuICB9XG5cbiAgcmVuZGVyQWxsKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHJ0LnBhbmVsLnJlbmRlcigpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhaXlj6PmiafooYwgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIGFzeW5jIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSwgY29weUlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldEFjdGl2ZUNvcHkoY29weUlkKTtcbiAgICBpZiAoZW50cnkucnVuKSB7XG4gICAgICBhd2FpdCBlbnRyeS5ydW4oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGlmICghdGFyZ2V0KSB7XG4gICAgICBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN5rKh5pyJ6YWN572u5omn6KGM55uu5qCHYCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ2NvbW1hbmQnKSB7XG4gICAgICBpZiAoIXRhcmdldC5jb21tYW5kKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3nvLrlsJHlkb3ku6RgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICAgICAgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9O1xuICAgICAgICB9KS5jb21tYW5kcztcbiAgICAgICAgY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKHRhcmdldC5jb21tYW5kKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgbmV3IE5vdGljZShg5omn6KGM44CMJHtlbnRyeS5uYW1lfeOAjeWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnbGluaycpIHtcbiAgICAgIGF3YWl0IHRoaXMub3BlbkV4dGVybmFsKHRhcmdldC51cmwgfHwgJycpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdzY3JpcHQnKSB7XG4gICAgICBhd2FpdCB0aGlzLnJ1blNjcmlwdChlbnRyeSwgdGFyZ2V0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5vcGVuVmF1bHRUYXJnZXQoZW50cnksIHRhcmdldCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9wZW5WYXVsdFRhcmdldChlbnRyeTogQnpIb21lRW50cnksIHRhcmdldDogRW50cnlUYXJnZXQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBwYXRoID0gdGFyZ2V0LnBhdGggfHwgJyc7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XG4gICAgICBuZXcgTm90aWNlKGDmib7kuI3liLDmlofku7bvvJoke3BhdGggfHwgJ++8iOepuui3r+W+hO+8iSd9YCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xuICAgICAgYXdhaXQgbGVhZi5vcGVuRmlsZShmaWxlKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBmYWxsYmFjayA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHtcbiAgICAgICAgb3BlbldpdGhEZWZhdWx0QXBwPzogKHBhdGg6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gICAgICB9KS5vcGVuV2l0aERlZmF1bHRBcHA7XG4gICAgICBpZiAodHlwZW9mIGZhbGxiYWNrID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgYXdhaXQgZmFsbGJhY2suY2FsbCh0aGlzLmFwcCwgcGF0aCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAvKiDokL3liLDkuIvpnaLnu5/kuIDmj5DnpLogKi9cbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgbmV3IE5vdGljZShg5omT5byA44CMJHtlbnRyeS5uYW1lfeOAjeWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9wZW5FeHRlcm5hbChyYXc6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHVybCA9IHJhdy50cmltKCk7XG4gICAgaWYgKCFpc1NhZmVFeHRlcm5hbFVybCh1cmwpKSB7XG4gICAgICBuZXcgTm90aWNlKCflj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvIOmTvuaOpScpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCByZXEgPSAod2luZG93IGFzIHVua25vd24gYXMgeyByZXF1aXJlPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSkucmVxdWlyZTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZWxlY3Ryb24gPSByZXE/LignZWxlY3Ryb24nKSBhcyB7IHNoZWxsPzogeyBvcGVuRXh0ZXJuYWw/OiAodTogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0gfSB8IHVuZGVmaW5lZDtcbiAgICAgIGlmIChlbGVjdHJvbj8uc2hlbGw/Lm9wZW5FeHRlcm5hbCkge1xuICAgICAgICBhd2FpdCBlbGVjdHJvbi5zaGVsbC5vcGVuRXh0ZXJuYWwodXJsKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5qGM6Z2i56uv5ou/5LiN5YiwIGVsZWN0cm9uIOWwsemAgOWbniB3aW5kb3cub3BlbiAqL1xuICAgIH1cbiAgICB3aW5kb3cub3Blbih1cmwsICdfYmxhbmsnKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgcnVuU2NyaXB0KGVudHJ5OiBCekhvbWVFbnRyeSwgdGFyZ2V0OiBFbnRyeVRhcmdldCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHBhdGggPSB0YXJnZXQucGF0aCB8fCAnJztcbiAgICBpZiAoIXBhdGgudG9Mb3dlckNhc2UoKS5lbmRzV2l0aCgnLmpzJykpIHtcbiAgICAgIG5ldyBOb3RpY2UoJ+iEmuacrOWFpeWPo+WPquaJp+ihjCAuanMg5paH5Lu2Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkge1xuICAgICAgbmV3IE5vdGljZShg5om+5LiN5Yiw6ISa5pys77yaJHtwYXRofWApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGhpcy5kYXRhLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZSAmJiAhdGhpcy5zY3JpcHRDb25maXJtZWQpIHtcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgdGhpcy5jb25maXJtU2NyaXB0KGVudHJ5Lm5hbWUsIHBhdGgpO1xuICAgICAgaWYgKCFvaykgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCByZXEgPSAod2luZG93IGFzIHVua25vd24gYXMgeyByZXF1aXJlPzogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSkucmVxdWlyZTtcbiAgICBpZiAodHlwZW9mIHJlcSAhPT0gJ2Z1bmN0aW9uJykge1xuICAgICAgbmV3IE5vdGljZSgn5b2T5YmN546v5aKD5LiN5pSv5oyB5omn6KGM6ISa5pys77yI6ZyA6KaB5qGM6Z2i56uv77yJJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBjb25zdCBzb3VyY2UgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5yZWFkKGZpbGUpO1xuICAgICAgY29uc3QgcnVubmVyID0gbmV3IEZ1bmN0aW9uKFxuICAgICAgICAnYXBwJyxcbiAgICAgICAgJ2VudHJ5JyxcbiAgICAgICAgJ3JlcXVpcmUnLFxuICAgICAgICBgXCJ1c2Ugc3RyaWN0XCI7XFxucmV0dXJuIChhc3luYyAoKSA9PiB7XFxuJHtzb3VyY2V9XFxufSkoKTtgLFxuICAgICAgKTtcbiAgICAgIGF3YWl0IHJ1bm5lci5jYWxsKHRoaXMsIHRoaXMuYXBwLCBlbnRyeSwgcmVxKTtcbiAgICAgIG5ldyBOb3RpY2UoYOiEmuacrOW3suaJp+ihjO+8miR7ZW50cnkubmFtZX1gKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g6ISa5pys5omn6KGM5aSx6LSlJywgZSk7XG4gICAgICBuZXcgTm90aWNlKGDohJrmnKzmiafooYzlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjb25maXJtU2NyaXB0KG5hbWU6IHN0cmluZywgcGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiB7XG4gICAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgICAgY29uc3QgZmluaXNoID0gKG9rOiBib29sZWFuKSA9PiB7XG4gICAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICByZXNvbHZlKG9rKTtcbiAgICAgIH07XG4gICAgICBuZXcgQ29uZmlybU1vZGFsKHRoaXMuYXBwLCB7XG4gICAgICAgIHRpdGxlOiAn5omn6KGM5bqT5YaF6ISa5pysJyxcbiAgICAgICAgYm9keTogYOOAjCR7bmFtZX3jgI3kvJrmiafooYwgJHtwYXRofSDph4znmoQgSmF2YVNjcmlwdOOAguiEmuacrOiDveivu+WGmeacrOacuuaWh+S7tuOAgeiwg+eUqCBPYnNpZGlhbiBBUEnvvIxgXG4gICAgICAgICAgKyAn5Y+q6L+Q6KGM5L2g5L+h5Lu755qE6ISa5pys44CCJyxcbiAgICAgICAgY3RhOiAn5omn6KGMJyxcbiAgICAgICAgb25Db25maXJtOiAoKSA9PiBmaW5pc2godHJ1ZSksXG4gICAgICAgIG9uQ2FuY2VsOiAoKSA9PiBmaW5pc2goZmFsc2UpLFxuICAgICAgfSkub3BlbigpO1xuICAgIH0pO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmiYvliqjlhoXlrrnlhaXlj6MgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIGFkZEVudHJ5RnJvbUZvcm0oZm9ybToge1xuICAgIG5hbWU6IHN0cmluZztcbiAgICBraW5kOiBFbnRyeVRhcmdldEtpbmQ7XG4gICAgcGF0aD86IHN0cmluZztcbiAgICB1cmw/OiBzdHJpbmc7XG4gICAgaWNvbj86IHN0cmluZztcbiAgICBkZXNjPzogc3RyaW5nO1xuICB9KTogYm9vbGVhbiB7XG4gICAgY29uc3QgbmFtZSA9IGZvcm0ubmFtZS50cmltKCk7XG4gICAgaWYgKCFuYW1lKSB7XG4gICAgICBuZXcgTm90aWNlKCfnu5nlhaXlj6PotbfkuKrlkI3lrZcnKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgbGV0IHRhcmdldDogRW50cnlUYXJnZXQ7XG4gICAgaWYgKGZvcm0ua2luZCA9PT0gJ2NvbW1hbmQnKSB7XG4gICAgICBjb25zdCBjb21tYW5kID0gKGZvcm0ucGF0aCB8fCAnJykudHJpbSgpO1xuICAgICAgaWYgKCFjb21tYW5kKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoJ+WRveS7pOWFpeWPo+mcgOimgeWRveS7pCBpZCcpO1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6ICdjb21tYW5kJywgY29tbWFuZCB9O1xuICAgIH0gZWxzZSBpZiAoZm9ybS5raW5kID09PSAnbGluaycpIHtcbiAgICAgIGNvbnN0IHVybCA9IChmb3JtLnVybCB8fCAnJykudHJpbSgpO1xuICAgICAgaWYgKCFpc1NhZmVFeHRlcm5hbFVybCh1cmwpKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoJ+mTvuaOpeWPquaUr+aMgSBodHRwKHMpIC8gb2JzaWRpYW4gLyBtYWlsdG8nKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgdGFyZ2V0ID0geyBraW5kOiAnbGluaycsIHVybCB9O1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBwYXRoID0gKGZvcm0ucGF0aCB8fCAnJykudHJpbSgpO1xuICAgICAgaWYgKCFwYXRoKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoJ+WFiOmAieS4gOS4quW6k+WGheaWh+S7ticpO1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICBpZiAoZm9ybS5raW5kID09PSAnc2NyaXB0JyAmJiAhcGF0aC50b0xvd2VyQ2FzZSgpLmVuZHNXaXRoKCcuanMnKSkge1xuICAgICAgICBuZXcgTm90aWNlKCfohJrmnKzlhaXlj6Plj6rmjqXlj5cgLmpzIOaWh+S7ticpO1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICB0YXJnZXQgPSB7IGtpbmQ6IGZvcm0ua2luZCwgcGF0aCB9O1xuICAgIH1cbiAgICBjb25zdCBzdG9yZWQ6IFN0b3JlZEVudHJ5ID0ge1xuICAgICAgaWQ6IGB1c2VyLSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9LSR7TWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMiwgNil9YCxcbiAgICAgIG5hbWUsXG4gICAgICBpY29uOiBmb3JtLmljb24gfHwgVEFSR0VUX0lDT05bZm9ybS5raW5kXSxcbiAgICAgIGNvbG9yOiBUQVJHRVRfQ09MT1JbZm9ybS5raW5kXSxcbiAgICAgIGRlc2M6IGZvcm0uZGVzYyB8fCAodGFyZ2V0LmtpbmQgPT09ICdsaW5rJyA/IHRhcmdldC51cmwgOiB0YXJnZXQucGF0aCkgfHwgJycsXG4gICAgICB0YXJnZXQsXG4gICAgfTtcbiAgICB0aGlzLmRhdGEuY3VzdG9tID0gWy4uLih0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKSwgc3RvcmVkXTtcbiAgICB0aGlzLnJlZ2lzdGVyU3RvcmVkRW50cnkoc3RvcmVkLCAodGhpcy5kYXRhLmN1c3RvbS5sZW5ndGggLSAxKSk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIG5ldyBOb3RpY2UoYOW3sua3u+WKoOWFpeWPo+OAjCR7bmFtZX3jgI1gKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHJlbW92ZUN1c3RvbUVudHJ5KGVudHJ5SWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZGF0YS5jdXN0b20gPSAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuZmlsdGVyKChlKSA9PiBlLmlkICE9PSBlbnRyeUlkKTtcbiAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoZW50cnlJZCk7XG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkge1xuICAgICAgaWYgKChydC5kYXRhLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCkpIHtcbiAgICAgICAgcnQuZGF0YS5oaWRkZW4gPSAocnQuZGF0YS5oaWRkZW4gfHwgW10pLmZpbHRlcigoaWQpID0+IGlkICE9PSBlbnRyeUlkKTtcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICB9XG5cbiAgaXNDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLnNvbWUoKGUpID0+IGUuaWQgPT09IGVudHJ5SWQpO1xuICB9XG5cbiAgZ2V0Q3VzdG9tRW50cmllcygpOiBTdG9yZWRFbnRyeVtdIHtcbiAgICByZXR1cm4gWy4uLih0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKV07XG4gIH1cblxuICBwcml2YXRlIGxvYWRDdXN0b21FbnRyaWVzKCk6IHZvaWQge1xuICAgICh0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKS5mb3JFYWNoKChlbnRyeSwgaW5kZXgpID0+IHRoaXMucmVnaXN0ZXJTdG9yZWRFbnRyeShlbnRyeSwgaW5kZXgpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJTdG9yZWRFbnRyeShlbnRyeTogU3RvcmVkRW50cnksIGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdHJ5LnJlZ2lzdGVyKHtcbiAgICAgIGlkOiBlbnRyeS5pZCxcbiAgICAgIG5hbWU6IGVudHJ5Lm5hbWUsXG4gICAgICBpY29uOiBlbnRyeS5pY29uIHx8IFRBUkdFVF9JQ09OW2VudHJ5LnRhcmdldC5raW5kXSxcbiAgICAgIGNvbG9yOiBlbnRyeS5jb2xvciB8fCBUQVJHRVRfQ09MT1JbZW50cnkudGFyZ2V0LmtpbmRdLFxuICAgICAgZGVzYzogZW50cnkuZGVzYyxcbiAgICAgIHRhcmdldDogZW50cnkudGFyZ2V0LFxuICAgICAgb3duZXI6ICd1c2VyJyxcbiAgICAgIG9yZGVyOiBDVVNUT01fT1JERVIgKyBpbmRleCxcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiDorr7nva7pobXjgIzmt7vliqDlhaXlj6PjgI3vvJrlhYjpgInmlofku7blho3lvIDooajljZUgKi9cbiAgcGlja0ZpbGVGb3JFbnRyeShvbkFkZGVkPzogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgbmV3IEFkZEVudHJ5TW9kYWwodGhpcy5hcHAsIHRoaXMsIHtcbiAgICAgICAgbmFtZTogbmFtZUZyb21QYXRoKGZpbGUucGF0aCksXG4gICAgICAgIHBhdGg6IGZpbGUucGF0aCxcbiAgICAgICAga2luZDogaW5mZXJUYXJnZXRLaW5kKGZpbGUucGF0aCksXG4gICAgICB9LCBvbkFkZGVkKS5vcGVuKCk7XG4gICAgfSkub3BlbigpO1xuICB9XG5cbiAgb3BlbkNvcHlFbnRyaWVzKGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmNvcGllcy5oYXMoY29weUlkKSkgcmV0dXJuO1xuICAgIG5ldyBDb3B5RW50cmllc01vZGFsKHRoaXMuYXBwLCB0aGlzLCBjb3B5SWQpLm9wZW4oKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu2IC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICAvKiog5LiJ5p2h5YaF572u5YWl5Y+j77ya5ZCN5a2XIC8g5Zu+5qCHIC8g5ZG95Luk5Zu65a6a77yM54q25oCB5byC5q2l6KGl5LiK77yI5YWI5riy5p+T77yM6K+75a6M5YaN54Gw77yJICovXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21wYW5pb25zKCk6IHZvaWQge1xuICAgIENPTVBBTklPTlMuZm9yRWFjaCgoc3BlYykgPT4ge1xuICAgICAgdGhpcy5yZWdpc3RyeS5yZWdpc3Rlcih7XG4gICAgICAgIGlkOiBzcGVjLmlkLFxuICAgICAgICBuYW1lOiBzcGVjLmVudHJ5TmFtZSxcbiAgICAgICAgaWNvbjogc3BlYy5pY29uLFxuICAgICAgICBjb2xvcjogQ09NUEFOSU9OX0NPTE9SW3NwZWMuaWRdLFxuICAgICAgICBkZXNjOiBzcGVjLmRlc2MsXG4gICAgICAgIG93bmVyOiAnY29tcGFuaW9uJyxcbiAgICAgICAgb3JkZXI6IENPTVBBTklPTl9PUkRFUltzcGVjLmlkXSA/PyA5MDAsXG4gICAgICAgIHJ1bjogKCkgPT4gdm9pZCB0aGlzLm9wZW5Db21wYW5pb24oc3BlYyksXG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiDooYzlsL7ngbDlrZfvvJrlhoXnva7mj5Lku7bnnIvlronoo4XnirbmgIHvvJvlhoXlrrnlhaXlj6PmoIfnsbvlnosgKi9cbiAgcHJpdmF0ZSBiYWRnZU9mKGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZyB7XG4gICAgY29uc3Qgc3BlYyA9IGNvbXBhbmlvbk9mKGVudHJ5LmlkKTtcbiAgICBpZiAoc3BlYykgcmV0dXJuIGNvbXBhbmlvbkJhZGdlKHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCksIHNwZWMpO1xuICAgIHJldHVybiBiYWRnZU9mVGFyZ2V0KGVudHJ5KTtcbiAgfVxuXG4gIC8qKiDlj6rmnInjgIzmsqHoo4Xlpb3jgI3miY3ngbDvvIjoo4XkuobkvYbnpoHnlKjnnYDkuI3ngbDvvIzkuI4gYnog6aaW6aG15ZCM5Yik5o2u77yJICovXG4gIHByaXZhdGUgaXNEaW0oZW50cnk6IEJ6SG9tZUVudHJ5KTogYm9vbGVhbiB7XG4gICAgaWYgKCFjb21wYW5pb25PZihlbnRyeS5pZCkpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCk7XG4gICAgcmV0dXJuICEhc3RhdGUgJiYgIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSk7XG4gIH1cblxuICAvKiog6K+75LiJ5Liq5o+S5Lu255qE5pys5py654q25oCB77yI6K+755uY5aSx6LSl5L+d5oyB546w54q277yM54K55YWl5Y+j5pe25LyaIGZyZXNoIOmHjeafpe+8iSAqL1xuICBwcml2YXRlIGFzeW5jIHJlZnJlc2hDb21wYW5pb25zKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKENPTVBBTklPTlMubWFwKGFzeW5jIChzcGVjKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKHRoaXMuYXBwLCBzcGVjKSk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLyog5Y2V5Liq5aSx6LSl5LiN6L+e57Sv5Y+m5aSW5Lik5LiqICovXG4gICAgICB9XG4gICAgfSkpO1xuICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gIH1cblxuICAvKiog6Z2i5p2/5q+P5qyh5pi+56S65pe26KGl5LiA5qyh54q25oCB77yI5a6J6KOFIC8g5ZCv55So5ZCO5LiN5b+F6YeN5byA5o+S5Lu277yJ77ybNCDnp5LlhoXkuI3ph43lpI3or7vnm5ggKi9cbiAgcmVmcmVzaENvbXBhbmlvblN0YXRlcygpOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xuICAgIGlmIChub3cgLSB0aGlzLmNvbXBhbmlvblJlZnJlc2hBdCA8IDQwMDApIHJldHVybjtcbiAgICB0aGlzLmNvbXBhbmlvblJlZnJlc2hBdCA9IG5vdztcbiAgICAvLyDpobrluKbooaXmiavlhaXlj6PvvJrnlKjmiLflj6/og73lnKjpnaLmnb/lhbPnnYDnmoTml7blgJnlkK/nlKjkuobliKvnmoTmj5Lku7ZcbiAgICBjb25zdCBhZGRlZCA9IHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICBpZiAoYWRkZWQgPiAwKSB0aGlzLnJlbmRlckFsbCgpO1xuICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICB9XG5cbiAgLyoqIOeCueWGhee9ruWFpeWPo++8muayoeijhSDihpIg5a6J6KOF56qX77yb6KOF5LqG5rKh5ZCv55SoIOKGkiDlhYjlkK/nlKjvvJvlho3miafooYzlr7nmlrnlkb3ku6QgKi9cbiAgcHJpdmF0ZSBhc3luYyBvcGVuQ29tcGFuaW9uKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBsZXQgc3RhdGU6IENvbXBhbmlvblN0YXRlO1xuICAgIHRyeSB7XG4gICAgICBzdGF0ZSA9IGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZSh0aGlzLmFwcCwgc3BlYyk7XG4gICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgc3RhdGUpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgc3RhdGUgPSB7IGlkOiBzcGVjLmlkLCBkaXI6ICcnLCBpbnN0YWxsZWQ6IGZhbHNlLCB2ZXJzaW9uOiAnJywgZW5hYmxlZDogZmFsc2UsIGJyb2tlbjogZmFsc2UgfTtcbiAgICB9XG4gICAgaWYgKCFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpKSB7XG4gICAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcbiAgICAgIG5ldyBDb21wYW5pb25JbnN0YWxsTW9kYWwoe1xuICAgICAgICBhcHA6IHRoaXMuYXBwLFxuICAgICAgICBzcGVjLFxuICAgICAgICBicm9rZW46IHN0YXRlLmJyb2tlbixcbiAgICAgICAgb25JbnN0YWxsZWQ6ICgpID0+IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpLFxuICAgICAgfSkub3BlbigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyDjgIzlvIDlhbPlhpnnnYDlvIDjgIHlrp7kvovlhbblrp7msqHliqDovb3jgI3kuZ/opoHotbDkuIDpgY3lkK/nlKjvvIjnnJ/mnLrlrp7mtYvkvJrnorDliLDvvIlcbiAgICBjb25zdCBsb2FkZWQgPSAhISh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0gfSlcbiAgICAgIC5wbHVnaW5zPy5wbHVnaW5zPy5bc3BlYy5pZF07XG4gICAgaWYgKCFzdGF0ZS5lbmFibGVkIHx8ICFsb2FkZWQpIHtcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgZW5hYmxlQ29tcGFuaW9uKHRoaXMuYXBwLCBzcGVjKTtcbiAgICAgIGlmICghb2spIHtcbiAgICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWuieijhe+8jOS9huayoeiDveiHquWKqOWQr+eUqO+8muWIsOOAjOiuvue9riDihpIg56ys5LiJ5pa55o+S5Lu244CN6YeM5ZCv55SoYCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLmxhdW5jaENvbXBhbmlvbihzcGVjKTtcbiAgfVxuXG4gIC8qKiDorqnkvY0g4oaSIOetieWvueaWueWRveS7pOazqOWGjCDihpIg5omn6KGMICovXG4gIHByaXZhdGUgYXN5bmMgbGF1bmNoQ29tcGFuaW9uKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcbiAgICBjb25zdCByZWFkeSA9IGF3YWl0IHdhaXRGb3JDb21tYW5kKHRoaXMuYXBwLCBzcGVjLmNvbW1hbmQsIENPTU1BTkRfV0FJVF9NUyk7XG4gICAgaWYgKCFyZWFkeSkge1xuICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWwsee7qu+8jOS9huS4u+mdouadv+ayoeiDveiHquWKqOaJk+W8gO+8muS7juWug+iHquW3seeahOS+p+i+ueagj+Wbvuagh+aIluWRveS7pOmdouadv+i/m+WFpWApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7IGNvbW1hbmRzOiB7IGV4ZWN1dGVDb21tYW5kQnlJZDogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSB9KS5jb21tYW5kcztcbiAgICAgIGNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZChzcGVjLmNvbW1hbmQpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gCAke3NwZWMubmFtZX0g5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGlkZUZvckxhdW5jaCgpOiB2b2lkIHtcbiAgICB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5jbG9zZSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlkb3ku6QgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgcmVnaXN0ZXJDb21tYW5kcygpOiB2b2lkIHtcbiAgICBjb25zdCBhY3RpdmVIb3N0ID0gKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Q7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ+aJk+W8gOWFpeWPo+mdouadvycsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm9wZW4oKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWZsb2F0JywgbmFtZTogJ+WBnOmdoO+8mua1rueqlycsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/LnNob3dGbG9hdCgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6bmoI/pobUnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/Lm9wZW5TaWRlKCdsZWZ0JykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1yaWdodCcsIG5hbWU6ICflgZzpnaDvvJrlj7PmoI/pobUnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/Lm9wZW5TaWRlKCdyaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtdGFiJywgbmFtZTogJ+WBnOmdoO+8muagh+etvumhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIGFjdGl2ZUhvc3QoKT8ub3BlblRhYigpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtYm90dG9tJywgbmFtZTogJ+WBnOmdoO+8muW6leagjycsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm1vdW50Qm90dG9tKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1pc2xhbmQnLCBuYW1lOiAn5YGc6Z2g77ya54G15Yqo5bKbJywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ubW91bnRJc2xhbmQoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWVkZ2UtbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6botLTovrknLCBjYWxsYmFjazogKCkgPT4gYWN0aXZlSG9zdCgpPy5tb3VudEVkZ2UoJ2xlZnQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWVkZ2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z6LS06L65JywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ubW91bnRFZGdlKCdyaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmliYm9uJywgbmFtZTogJ+WBnOmdoO+8muWbvuagh+WMuicsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm1vdW50UmliYm9uRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXN0YXR1c2JhcicsIG5hbWU6ICflgZzpnaDvvJrnirbmgIHmoI8nLCBjYWxsYmFjazogKCkgPT4gYWN0aXZlSG9zdCgpPy5tb3VudFN0YXR1c2JhckVudHJ5KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1oZWFkZXInLCBuYW1lOiAn5YGc6Z2g77ya6aG155yJ5Zu+5qCHJywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ubW91bnRIZWFkZXJFbnRyeSgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ2R1cGxpY2F0ZS1jb3B5JyxcbiAgICAgIG5hbWU6ICflpI3liLblvZPliY3pnaLmnb8nLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHRoaXMuZHVwbGljYXRlQ29weSh0aGlzLmFjdGl2ZUlkKSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICduZXctY29weScsXG4gICAgICBuYW1lOiAn5paw5bu656m655m96Z2i5p2/JyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHJ0ID0gdGhpcy5jcmVhdGVDb3B5KCk7XG4gICAgICAgIG5ldyBOb3RpY2UoYOW3suaWsOW7uuOAjCR7cnQuZGF0YS5uYW1lfeOAjWApO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICduZXh0LWNvcHknLFxuICAgICAgbmFtZTogJ+WIh+aNouS4i+S4gOS4qumdouadvycsXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xuICAgICAgICBjb25zdCBpZHMgPSBbLi4udGhpcy5jb3BpZXMua2V5cygpXTtcbiAgICAgICAgaWYgKCFpZHMubGVuZ3RoKSByZXR1cm47XG4gICAgICAgIGNvbnN0IGkgPSBpZHMuaW5kZXhPZih0aGlzLmFjdGl2ZUlkKTtcbiAgICAgICAgY29uc3QgbmV4dCA9IGlkc1soaSArIDEpICUgaWRzLmxlbmd0aF07XG4gICAgICAgIHRoaXMuc2V0QWN0aXZlQ29weShuZXh0KTtcbiAgICAgICAgdGhpcy5jb3BpZXMuZ2V0KG5leHQpPy5ob3N0Lm9wZW4oKTtcbiAgICAgICAgbmV3IE5vdGljZShg5b2T5YmN6Z2i5p2/77yaJHt0aGlzLmNvcHlOYW1lKG5leHQpfWApO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdhZGQtZW50cnknLFxuICAgICAgbmFtZTogJ+a3u+WKoOWGheWuueWFpeWPoycsXG4gICAgICBjYWxsYmFjazogKCkgPT4gbmV3IEFkZEVudHJ5TW9kYWwodGhpcy5hcHAsIHRoaXMpLm9wZW4oKSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdhZGQtZmlsZS1lbnRyeScsXG4gICAgICBuYW1lOiAn5re75Yqg5paH5Lu25Li65YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB0aGlzLnBpY2tGaWxlRm9yRW50cnkoKSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdhZGQtY3VycmVudC1ub3RlJyxcbiAgICAgIG5hbWU6ICfmiorlvZPliY3nrJTorrDmt7vliqDkuLrlhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk7XG4gICAgICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcbiAgICAgICAgICBuZXcgTm90aWNlKCflhYjmiZPlvIDkuIDnr4fnrJTorrAnKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgbmV3IEFkZEVudHJ5TW9kYWwodGhpcy5hcHAsIHRoaXMsIHtcbiAgICAgICAgICBuYW1lOiBuYW1lRnJvbVBhdGgoZmlsZS5wYXRoKSxcbiAgICAgICAgICBwYXRoOiBmaWxlLnBhdGgsXG4gICAgICAgICAga2luZDogaW5mZXJUYXJnZXRLaW5kKGZpbGUucGF0aCksXG4gICAgICAgIH0pLm9wZW4oKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAncmVzY2FuLWVudHJpZXMnLFxuICAgICAgbmFtZTogJ+mHjeaWsOaJq+aPj+WFpeWPoycsXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xuICAgICAgICBjb25zdCBuID0gdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xuICAgICAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgICAgbmV3IE5vdGljZShuID4gMCA/IGDmlrDlop4gJHtufSDkuKrlhaXlj6NgIDogJ+ayoeacieWPkeeOsOaWsOWFpeWPoycpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5pWw5o2uIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBnZXREYXRhKCk6IFBsdWdpbkRhdGEge1xuICAgIHJldHVybiB0aGlzLmRhdGE7XG4gIH1cblxuICAvKiog6K6+572u6aG15byA5YWz77ya5omn6KGM6ISa5pys5YmN6KaB5LiN6KaB56Gu6K6kICovXG4gIHNldENvbmZpcm1TY3JpcHRzKHZhbHVlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhLmNvbmZpcm1TY3JpcHRzID0gdmFsdWU7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbm9ybWFsaXplRGF0YShyYXc6IFBsdWdpbkRhdGEpOiBQbHVnaW5EYXRhIHtcbiAgICBjb25zdCBkYXRhOiBQbHVnaW5EYXRhID0gKHJhdyAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JykgPyByYXcgOiB7fTtcbiAgICBjb25zdCBjb3BpZXM6IENvcHlEYXRhW10gPSBbXTtcbiAgICBpZiAoQXJyYXkuaXNBcnJheShkYXRhLmNvcGllcykpIHtcbiAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBkYXRhLmNvcGllcykge1xuICAgICAgICBpZiAoIWl0ZW0gfHwgdHlwZW9mIGl0ZW0uaWQgIT09ICdzdHJpbmcnIHx8ICFpdGVtLmlkKSBjb250aW51ZTtcbiAgICAgICAgY29waWVzLnB1c2goe1xuICAgICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICAgIG5hbWU6IFN0cmluZyhpdGVtLm5hbWUgfHwgJ+mdouadvycpLFxuICAgICAgICAgIGtpbmQ6IHR5cGVvZiBpdGVtLmtpbmQgPT09ICdzdHJpbmcnID8gaXRlbS5raW5kIDogJ2Zsb2F0JyxcbiAgICAgICAgICBmbG9hdDogaXRlbS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdC55KVxuICAgICAgICAgICAgPyB7IHg6IGl0ZW0uZmxvYXQueCwgeTogaXRlbS5mbG9hdC55IH1cbiAgICAgICAgICAgIDogbnVsbCxcbiAgICAgICAgICBmbG9hdFNpemU6IGl0ZW0uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShpdGVtLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdFNpemUuaClcbiAgICAgICAgICAgID8geyB3OiBpdGVtLmZsb2F0U2l6ZS53LCBoOiBpdGVtLmZsb2F0U2l6ZS5oIH1cbiAgICAgICAgICAgIDogbnVsbCxcbiAgICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoaXRlbS5oaWRkZW4pID8gaXRlbS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfVxuICAgIGlmICghY29waWVzLmxlbmd0aCkge1xuICAgICAgY29waWVzLnB1c2goe1xuICAgICAgICBpZDogJ21haW4nLFxuICAgICAgICBuYW1lOiAn5Li76Z2i5p2/JyxcbiAgICAgICAga2luZDogdHlwZW9mIGRhdGEua2luZCA9PT0gJ3N0cmluZycgPyBkYXRhLmtpbmQgOiAnZmxvYXQnLFxuICAgICAgICBmbG9hdDogZGF0YS5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KVxuICAgICAgICAgID8geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9XG4gICAgICAgICAgOiBudWxsLFxuICAgICAgICBmbG9hdFNpemU6IGRhdGEuZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcbiAgICAgICAgICA/IHsgdzogZGF0YS5mbG9hdFNpemUudywgaDogZGF0YS5mbG9hdFNpemUuaCB9XG4gICAgICAgICAgOiBudWxsLFxuICAgICAgICBoaWRkZW46IEFycmF5LmlzQXJyYXkoZGF0YS5oaWRkZW4pID8gZGF0YS5oaWRkZW4ubWFwKFN0cmluZykgOiBbXSxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBkYXRhLmNvcGllcyA9IGNvcGllcztcbiAgICBkYXRhLmN1c3RvbSA9IEFycmF5LmlzQXJyYXkoZGF0YS5jdXN0b20pID8gZGF0YS5jdXN0b20uZmlsdGVyKChlKSA9PiBlICYmIGUuaWQgJiYgZS5uYW1lICYmIGUudGFyZ2V0KSA6IFtdO1xuICAgIGRhdGEuY29uZmlybVNjcmlwdHMgPSBkYXRhLmNvbmZpcm1TY3JpcHRzICE9PSBmYWxzZTtcbiAgICBkYXRhLmFjdGl2ZSA9IHR5cGVvZiBkYXRhLmFjdGl2ZSA9PT0gJ3N0cmluZycgJiYgY29waWVzLnNvbWUoKGMpID0+IGMuaWQgPT09IGRhdGEuYWN0aXZlKVxuICAgICAgPyBkYXRhLmFjdGl2ZVxuICAgICAgOiBjb3BpZXNbMF0uaWQ7XG4gICAgcmV0dXJuIGRhdGE7XG4gIH1cblxuICBwcml2YXRlIHNjaGVkdWxlU2F2ZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgICAgdGhpcy5mbHVzaERhdGEoKTtcbiAgICB9LCAyMDApO1xuICB9XG5cbiAgcHJpdmF0ZSBmbHVzaERhdGEoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcbiAgICB9XG4gICAgaWYgKHRoaXMuY29waWVzLnNpemUpIHtcbiAgICAgIHRoaXMuZGF0YS5jb3BpZXMgPSBbLi4udGhpcy5jb3BpZXMudmFsdWVzKCldLm1hcCgocnQpID0+IHJ0LmRhdGEpO1xuICAgICAgdGhpcy5kYXRhLmFjdGl2ZSA9IHRoaXMuYWN0aXZlSWQ7XG4gICAgfVxuICAgIGRlbGV0ZSB0aGlzLmRhdGEua2luZDtcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0O1xuICAgIGRlbGV0ZSB0aGlzLmRhdGEuZmxvYXRTaXplO1xuICAgIGRlbGV0ZSB0aGlzLmRhdGEuaGlkZGVuO1xuICAgIHZvaWQgdGhpcy5zYXZlRGF0YSh0aGlzLmRhdGEpLmNhdGNoKChlKSA9PiBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g5L+d5a2Y5pWw5o2u5aSx6LSlJywgZSkpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhajlsYDmoaUgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEJyaWRnZSgpOiB2b2lkIHtcbiAgICBjb25zdCBicmlkZ2U6IEJ6SG9tZUJyaWRnZSA9IHtcbiAgICAgIHZlcnNpb246IDEsXG4gICAgICByZWdpc3RlcjogKGVudHJ5OiBCekhvbWVFbnRyeSkgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnJlZ2lzdGVyKGVudHJ5KTtcbiAgICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgIH0sXG4gICAgICB1bnJlZ2lzdGVyOiAoaWQ6IHN0cmluZykgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoaWQpO1xuICAgICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgICAgfSxcbiAgICAgIHVucmVnaXN0ZXJPd25lcjogKG93bmVyOiBzdHJpbmcpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyQnlPd25lcihvd25lcik7XG4gICAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgICB9LFxuICAgICAgbGlzdDogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXG4gICAgICBvcGVuOiAoKSA9PiB0aGlzLmFjdGl2ZVJ1bnRpbWUoKT8uaG9zdC5vcGVuKCksXG4gICAgfTtcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xuICB9XG59XG5cbi8qIC0tLS0tLS0tLS0tLS0tLS0g5ZG95Luk562J5b6FIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuaW50ZXJmYWNlIENvbW1hbmRzTGlrZSB7XG4gIGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGV4ZWN1dGVDb21tYW5kQnlJZD86IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xufVxuXG5mdW5jdGlvbiBjb21tYW5kUmVhZHkoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGNvbnN0IGNvbW1hbmRzID0gKGFwcCBhcyB7IGNvbW1hbmRzPzogQ29tbWFuZHNMaWtlIH0pPy5jb21tYW5kcz8uY29tbWFuZHM7XG4gIHJldHVybiAhIWNvbW1hbmRzICYmIE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChjb21tYW5kcywgaWQpO1xufVxuXG5mdW5jdGlvbiBzbGVlcChtczogbnVtYmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4gc2V0VGltZW91dChyZXNvbHZlLCBtcykpO1xufVxuXG5hc3luYyBmdW5jdGlvbiB3YWl0Rm9yQ29tbWFuZChhcHA6IHVua25vd24sIGlkOiBzdHJpbmcsIHRpbWVvdXRNczogbnVtYmVyKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIGNvbnN0IGRlYWRsaW5lID0gRGF0ZS5ub3coKSArIHRpbWVvdXRNcztcbiAgZG8ge1xuICAgIGlmIChjb21tYW5kUmVhZHkoYXBwLCBpZCkpIHJldHVybiB0cnVlO1xuICAgIGF3YWl0IHNsZWVwKDIwMCk7XG4gIH0gd2hpbGUgKERhdGUubm93KCkgPCBkZWFkbGluZSk7XG4gIHJldHVybiBjb21tYW5kUmVhZHkoYXBwLCBpZCk7XG59XG4iLCAiLyoqXG4gKiBieiDlhoXlrrnpppbpobXnmoTjgIzln5/lpJbop4LooajjgI3vvJrlkb3ku6QgaWQg4oaSIOWQjeWtlyAvIOWTgeeJjOiJsiAvIOaOkuS9jeOAglxuICpcbiAqIOi/meaYryoq5Y+q6K+755qE6KeG6KeJ5a+56b2Q6KGoKirvvIzkuI3mmK/kuJrliqHmlbDmja7vvJpcbiAqIOmAmueUqOWFpeWPo+acrOi6q+S4jeaJv+i9veS7u+S9leWfn+eahOefpeivhu+8jOS9huaXoueEtuimgeaxguOAjOa1rueql+WSjCBieiDpppbpobXplb/lvpfkuIDmoLfjgI3vvIxcbiAqIOWfn+WQjeOAgeWfn+iJsuOAgeihjOW6j+WwseW/hemhu+S4jiBieiDpppbpobXvvIhzcmMvaG9tZS9zaGFyZWQudHMg55qEIERPTUFJTlMgLyBET01BSU5fRE9U77yJ5ZCM5rqQ77yMXG4gKiDlkKbliJnlkIzkuIDku73niYjlvI/kuIvkvJrmmK/kuIDniYfpu5Hlm77moIfjgIHmi7zpn7Pluo/jgIHlkozluKbmj5Lku7bliY3nvIDnmoTooYzlkI3jgIJcbiAqXG4gKiDooajlpJbnmoTlkb3ku6TnhafmlLbvvIzokL3lnKjmnKvlsL7jgIHnlKjkuK3mgKfoibLigJTigJRieiDku6XlkI7liqDln5/kuI3pnIDopoHmlLnov5nph4zkuZ/kuI3kvJrmvI/lhaXlj6PjgIJcbiAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIEtub3duRW50cnkge1xuICAvKiog5pi+56S65ZCN77yIYnog6aaW6aG15Y+j5b6E77ya5Y675o6J5ZG95Luk5ZCN6YeM55qE44CMYnogwrcg44CN5YmN57yA5LiO44CM6K6h5YiSL+mdouadv+OAjei/meexu+WQjue8gO+8iSAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiDlk4HniYzoibLvvIhieiDpppbpobUgRE9NQUlOX0RPVCDlkIzlgLzvvIkgKi9cbiAgY29sb3I6IHN0cmluZztcbiAgLyoqIOaOkuS9je+8iGJ6IOmmlumhtSBET01BSU5TIOaVsOe7hOmhuuW6jyDDlzEw77yJICovXG4gIG9yZGVyOiBudW1iZXI7XG59XG5cbi8qKiDlhoXnva7kuInkuKrphY3lpZfmj5Lku7bnmoQgaWQg4oaSIOaOkuS9je+8iOS4jiBieiDpppbpobXmioror7vkuaYv5aSN5LmgL+iusOi0puacrOWkueWcqOWfn+S4remXtOeahOS9jee9ruS4gOiHtO+8iSAqL1xuZXhwb3J0IGNvbnN0IENPTVBBTklPTl9PUkRFUjogUmVjb3JkPHN0cmluZywgbnVtYmVyPiA9IHtcbiAgJ2J6LXJlYWRlcic6IDQwLFxuICAnYnotcmV2aWV3JzogNTAsXG4gICdiei1iaWxsJzogODAsXG59O1xuXG5leHBvcnQgY29uc3QgS05PV05fRU5UUklFUzogUmVjb3JkPHN0cmluZywgS25vd25FbnRyeT4gPSB7XG4gICdiei1kaWFyeS1vcGVuJzogeyBuYW1lOiAn5pel6K6w5pysJywgY29sb3I6ICcjZTY3MzQxJywgb3JkZXI6IDEwIH0sXG4gICdiei1tZW1vLW9wZW4nOiB7IG5hbWU6ICflpIflv5jlvZUnLCBjb2xvcjogJyNlODU5MGMnLCBvcmRlcjogMjAgfSxcbiAgJ2J6LWNpbmVtYS1vcGVuJzogeyBuYW1lOiAn5b2x6ZmiJywgY29sb3I6ICcjZTY5NTFkJywgb3JkZXI6IDMwIH0sXG4gICdiei1wb21vZG9yby1vcGVuJzogeyBuYW1lOiAn55Wq6IyE6ZKfJywgY29sb3I6ICcjZTU1MzRiJywgb3JkZXI6IDYwIH0sXG4gICdiei1mYXZvcml0ZXMtb3Blbic6IHsgbmFtZTogJ+aUtuiXj+acrCcsIGNvbG9yOiAnI2YwYjQyOScsIG9yZGVyOiA3MCB9LFxuICAnYnotY2xpcGJvb2stb3Blbic6IHsgbmFtZTogJ+WJquiXj+acrCcsIGNvbG9yOiAnIzJmOWU1ZicsIG9yZGVyOiA5MCB9LFxuICAnYnotcGVvcGxlLW9wZW4nOiB7IG5hbWU6ICfohLjosLEnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTAwIH0sXG4gICdiei1rbm93bGVkZ2Utb3Blbic6IHsgbmFtZTogJ+efpeivhuebkicsIGNvbG9yOiAnI2MyNTU5ZCcsIG9yZGVyOiAxMTAgfSxcbiAgJ2J6LWJvb2tzaGVsZi1vcGVuJzogeyBuYW1lOiAn5Lmm5bqTJywgY29sb3I6ICcjM2Q3YmQ2Jywgb3JkZXI6IDEyMCB9LFxuICAnYnotZ2FtZXNoZWxmLW9wZW4nOiB7IG5hbWU6ICfmuLjmiI/lupMnLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTMwIH0sXG4gICdiei1zZWNvbmRicmFpbi1vcGVuJzogeyBuYW1lOiAn56ys5LqM5aSn6ISRJywgY29sb3I6ICcjYTMzZDJhJywgb3JkZXI6IDE0MCB9LFxuICAnYnotYmVsb25naW5ncy1vcGVuJzogeyBuYW1lOiAn5b2S54mp5pysJywgY29sb3I6ICcjNDVhMzVjJywgb3JkZXI6IDE1MCB9LFxuICAnYnotZW5jcnlwdC1vcGVuJzogeyBuYW1lOiAn5L+d6Zmp5bqTJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDE2MCB9LFxuICAnYnotcGFzc3dvcmQtdmF1bHQtb3Blbic6IHsgbmFtZTogJ+WvhueggeacrCcsIGNvbG9yOiAnI2M5YTIyNycsIG9yZGVyOiAxNzAgfSxcbiAgJ2J6LWRvY2stb3Blbic6IHsgbmFtZTogJ+W3peWFt+WdnicsIGNvbG9yOiAnIzVjN2M5YScsIG9yZGVyOiAxODAgfSxcbiAgJ2J6LXNldHRpbmdzLXBhbmVsLW9wZW4nOiB7IG5hbWU6ICforr7nva4nLCBjb2xvcjogJyM4YThmOTknLCBvcmRlcjogMTkwIH0sXG59O1xuXG4vKipcbiAqIOS4juWGhee9ruWFpeWPo+WQjOS5ieeahCBieiDlkb3ku6TvvJrmlLbkuobkvJrlh7rnjrDkuKTooYzlkIzlkI3lhaXlj6PvvIjlhoXnva7nmoTjgIzlpI3kuaDjgI3kuI7lpJbpg6jnmoRcbiAqIOOAjOWkjeS5oOiuoeWIkuOAjeaYr+WQjOS4gOS7tuS6i++8ie+8jOaVheWcqOWPkeeOsOmYtuautei3s+i/h+OAglxuICovXG5leHBvcnQgY29uc3QgU0tJUF9DT01NQU5EUzogUmVhZG9ubHlTZXQ8c3RyaW5nPiA9IG5ldyBTZXQoWydiei1yZXZpZXctb3BlbiddKTtcblxuLyoqIOihqOWkluWRveS7pOeahOiQveS9je+8mumDveaOkuWcqOWGhee9ruS4juW3suefpeWfn+S5i+WQju+8jOW9vOatpOS/neaMgeWRveS7pOihqOmhuuW6jyAqL1xuZXhwb3J0IGNvbnN0IEZBTExCQUNLX09SREVSID0gOTAwO1xuXG5leHBvcnQgZnVuY3Rpb24ga25vd25PZihpZDogc3RyaW5nKTogS25vd25FbnRyeSB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiBLTk9XTl9FTlRSSUVTW2lkXTtcbn1cbiIsICIvKipcbiAqIOWFpeWPo+azqOWGjOihqO+8mkhvbWUg5LiN5YaF572u5Lu75L2V5Z+f77yM5Y+q5pS244CM5Yir5Lq657uZ55qE5YWl5Y+j44CN44CCXG4gKlxuICog5Lik5Liq5p2l5rqQ77yaXG4gKiAgMS4g6Ieq5Yqo5Y+R546w4oCU4oCU5ZCv5Yqo5pe25omr5LiA6YGNIE9ic2lkaWFuIOWRveS7pOihqO+8jOaKiuWQhOaPkuS7tuazqOWGjOeahCBgKi1vcGVuYCDnsbvlkb3ku6RcbiAqICAgICDvvIhieiDnmoTln5/lhaXlj6PlsLHmmK/ov5nmoLfmnaXnmoTvvIxgYnotZGlhcnktb3BlbmAg6L+Z56eN5omB5bmz5YaZ5rOV5Lmf6K6k77yJ5pS25oiQ5YWl5Y+j77ybXG4gKiAgMi4g5Li75Yqo5rOo5YaM4oCU4oCU5YW25LuW5o+S5Lu26YCa6L+H5YWo5bGA5qGlIGB3aW5kb3cuYnpIb21lLnJlZ2lzdGVyKC4uLilgIOaKiuiHquW3seeahOWFpeWPo1xuICogICAgIO+8iOWbvuaghyAvIOWQjeensCAvIOWRveS7pOaIluWbnuiwg++8ieS6pOe7mSBIb21l44CCXG4gKlxuICog5rOo5YaM6KGo5Y+q566h44CM5pS244CN77yM5LiN56KwIERPTe+8m+iusOS4jeS9j+OAjOeUqOaIt+makOiXj+S6huWTquS6m+OAjeeUseaPkuS7tuaVsOaNruWxgui0n+i0o+OAglxuICovXG5cbmltcG9ydCB7IEZBTExCQUNLX09SREVSLCBTS0lQX0NPTU1BTkRTLCBrbm93bk9mIH0gZnJvbSAnLi9rbm93bic7XG5cbmV4cG9ydCB0eXBlIEVudHJ5VGFyZ2V0S2luZCA9XG4gIHwgJ2NvbW1hbmQnXG4gIHwgJ25vdGUnXG4gIHwgJ2ZpbGUnXG4gIHwgJ2ltYWdlJ1xuICB8ICd2aWRlbydcbiAgfCAnYXVkaW8nXG4gIHwgJ2xpbmsnXG4gIHwgJ3NjcmlwdCc7XG5cbi8qKiDngrnlh7vlhaXlj6PlkI7ljrvlk6rvvJrlkb3ku6TjgIHlupPlhoXmlofku7bjgIHlpJbpk77miJbkuIDmrrXohJrmnKwgKi9cbmV4cG9ydCBpbnRlcmZhY2UgRW50cnlUYXJnZXQge1xuICBraW5kOiBFbnRyeVRhcmdldEtpbmQ7XG4gIC8qKiBjb21tYW5kIOeUqCAqL1xuICBjb21tYW5kPzogc3RyaW5nO1xuICAvKiog5bqT5YaF5paH5Lu277yIbm90ZS9maWxlL2ltYWdlL3ZpZGVvL2F1ZGlvL3NjcmlwdO+8ieeUqO+8jOi3r+W+hOebuOWvueW6k+aguSAqL1xuICBwYXRoPzogc3RyaW5nO1xuICAvKiogbGluayDnlKggKi9cbiAgdXJsPzogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUVudHJ5IHtcbiAgLyoqIOWUr+S4gCBpZO+8iOiHquWKqOWPkeeOsOeUqOWRveS7pCBpZO+8m+WklumDqOazqOWGjOeUqOWvueaWuee7meeahCBpZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCN77yb57y655yBIGJveCAqL1xuICBpY29uPzogc3RyaW5nO1xuICAvKiog5Zu+5qCH6aKc6Imy77yIYnog6aaW6aG15oyJ5Z+f6Imy552A6Imy77yb57y655yB57Sr77yJICovXG4gIGNvbG9yPzogc3RyaW5nO1xuICAvKiog5Ymv5qCH6aKY77ya5LiA5Y+l6K+d6K+06L+Z5Liq5YWl5Y+j5piv5bmy5Zib55qEICovXG4gIGRlc2M/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlkb3ku6QgaWTvvIjkuI4gcnVuIOS6jOmAieS4gO+8m+mDveacieaXtuS8mOWFiCBydW7vvIkgKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWbnuiwg++8iOWQjOi/m+eoi+aPkuS7tuWPr+ebtOaOpee7meWHveaVsO+8iSAqL1xuICBydW4/OiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgLyoqIOWGheWuueWFpeWPo++8muWRveS7pCAvIOeslOiusCAvIOaWh+S7tiAvIOmTvuaOpSAvIOiEmuacrO+8iOaciSB0YXJnZXQg5pe25LyY5YWI5LqOIGNvbW1hbmTvvIkgKi9cbiAgdGFyZ2V0PzogRW50cnlUYXJnZXQ7XG4gIC8qKiDmnaXmupDmoIfnrb7vvJpieiAvIOaPkuS7tiBpZCAvIOaJi+WKqCAqL1xuICBvd25lcj86IHN0cmluZztcbiAgLyoqIOaOkuW6j+adg+mHje+8iOWwj+eahOWcqOWJje+8m+e8uuecgeaMieWQjeensO+8iSAqL1xuICBvcmRlcj86IG51bWJlcjtcbn1cblxuLyoqIOiHquWKqOWPkeeOsOaXtueahOWRveS7pOWIpOWumu+8muaPkuS7tuazqOWGjOeahOOAjOaJk+W8gOOAjeexu+WRveS7pO+8iOaguOW/g+WRveS7pOS4jeaUtu+8iSAqL1xuZnVuY3Rpb24gbG9va3NMaWtlRW50cnlDb21tYW5kKGJhcmU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBpZiAoIShiYXJlID09PSAnb3BlbicgfHwgLy1vcGVuJC8udGVzdChiYXJlKSB8fCAvXm9wZW4tLy50ZXN0KGJhcmUpKSkgcmV0dXJuIGZhbHNlO1xuICAvLyDmiqXlkYogLyDliIbmnpAgLyDnu5/orqEgLyDnu4PkuaAg6L+Z57G75piv5p+Q5Liq5Z+f55qE5a2Q5YWl5Y+j77yM5LiN5piv6aaW6aG15LiK55qE5LiA6KGMXG4gIGlmICgvKF58LSkocXVpenxyZXBvcnR8YW5hbHlzaXN8c3RhdHN8Y2hlY2t1cHxndWlkZXxjaGFuZ2Vsb2d8aGVscHxzYW5kYm94fGFub3RoZXIpKC18JCkvaS50ZXN0KGJhcmUpKSByZXR1cm4gZmFsc2U7XG4gIC8vIOiuvue9rumdouadv+aYryBieiDpppbpobXnmoTkuIDooYzvvIzlhbbkvZnjgIzorr7nva7jgI3nsbvlkb3ku6Tku43mmK/lrZDlhaXlj6NcbiAgaWYgKC9zZXR0aW5nc3xzZXR1cC9pLnRlc3QoYmFyZSkgJiYgYmFyZSAhPT0gJ3NldHRpbmdzLXBhbmVsLW9wZW4nKSByZXR1cm4gZmFsc2U7XG4gIHJldHVybiB0cnVlO1xufVxuXG4vKiog5Yml5o6J5ZG95Luk5ZCN6YeM55qE5o+S5Lu25YmN57yA77yaYGJ6IMK3IOaXpeiusOacrGAg4oaSIGDml6XorrDmnKxg77yMYEZvbzog5omT5byA4oCmYCDihpIgYOaJk+W8gOKApmAgKi9cbmZ1bmN0aW9uIHN0cmlwUHJlZml4KG5hbWU6IHN0cmluZywgcHJlZml4OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBlc2NhcGVkID0gcHJlZml4LnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXS9nLCAnXFxcXCQmJyk7XG4gIGNvbnN0IG91dCA9IG5hbWUucmVwbGFjZShuZXcgUmVnRXhwKGBeXFxcXHMqJHtlc2NhcGVkfVxcXFxzKlvCtzrvvJpcXFxcLV1cXFxccypgLCAnaScpLCAnJykudHJpbSgpO1xuICByZXR1cm4gb3V0IHx8IG5hbWU7XG59XG5cbmV4cG9ydCBjbGFzcyBFbnRyeVJlZ2lzdHJ5IHtcbiAgcHJpdmF0ZSBlbnRyaWVzID0gbmV3IE1hcDxzdHJpbmcsIEJ6SG9tZUVudHJ5PigpO1xuXG4gIC8qKiDkuLvliqjms6jlhozvvIjph43lpI0gaWQg6KaG55uW77ybb3duZXIg5Y+v55So5LqO5YiG57uEL+a4heeQhu+8iSAqL1xuICByZWdpc3RlcihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkIHtcbiAgICBpZiAoIWVudHJ5Py5pZCB8fCAhZW50cnkubmFtZSkgcmV0dXJuO1xuICAgIHRoaXMuZW50cmllcy5zZXQoZW50cnkuaWQsIHtcbiAgICAgIGljb246ICdib3gnLFxuICAgICAgLi4uZW50cnksXG4gICAgICBvd25lcjogZW50cnkub3duZXIgfHwgJ2V4dGVybmFsJyxcbiAgICB9KTtcbiAgfVxuXG4gIHVucmVnaXN0ZXIoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICB9XG5cbiAgdW5yZWdpc3RlckJ5T3duZXIob3duZXI6IHN0cmluZyk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgW2lkLCBlXSBvZiBbLi4udGhpcy5lbnRyaWVzXSkge1xuICAgICAgaWYgKGUub3duZXIgPT09IG93bmVyKSB0aGlzLmVudHJpZXMuZGVsZXRlKGlkKTtcbiAgICB9XG4gIH1cblxuICBoYXMoaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmVudHJpZXMuaGFzKGlkKTtcbiAgfVxuXG4gIC8qKiDlhajpg6jlhaXlj6PvvIjmjIkgb3JkZXIg5o6S77yb5ZCMIG9yZGVyIOS/neaMgeazqOWGjOmhuuW6j++8jOS4jeWGjeaMieWQjeWtl+mHjeaOku+8iSAqL1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIGNvbnN0IGFsbCA9IFsuLi50aGlzLmVudHJpZXMudmFsdWVzKCldO1xuICAgIC8vIEFycmF5LnByb3RvdHlwZS5zb3J0IOaYr+eos+WumuaOkuW6j++8mm9yZGVyIOebuOWQjOWNs+S/neaMgSBNYXAg55qE5o+S5YWl5bqP77yIPSBieiDlkb3ku6TooajnmoTms6jlhozluo/vvIlcbiAgICBhbGwuc29ydCgoYSwgYikgPT4gKGEub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIpIC0gKGIub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIpKTtcbiAgICByZXR1cm4gYWxsO1xuICB9XG5cbiAgLyoqIOS4jiBsaXN0IOWQjOS5ie+8jOiuvue9ri/nrqHnkIbnlYzpnaLnlKggKi9cbiAgYWxsKCk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIHJldHVybiB0aGlzLmxpc3QoKTtcbiAgfVxuXG4gIC8qKlxuICAgKiDku44gT2JzaWRpYW4g5ZG95Luk6KGo6Ieq5Yqo5pS25YWl5Y+j44CCXG4gICAqIOWPquaUtuOAjOW3suijheaPkuS7tuOAjeazqOWGjOeahOOAjOaJk+W8gOOAjeexu+WRveS7pO+8iOaguOW/g+WRveS7pOeahOWJjee8gOS4jeWcqOaPkuS7tua4heWNlemHjO+8jOWkqeeEtuaOkumZpO+8ie+8jFxuICAgKiDlt7Lms6jlhoznmoTlkIwgaWQg5LiN6KaG55uW77yI5aSW6YOo5rOo5YaM5LyY5YWI77yJ77ybYGV4Y2x1ZGVgIOmHjOeahOWRveS7pO+8iOWGhee9rumFjeWll+aPkuS7tu+8ieS4jemHjeWkjeaUtuOAglxuICAgKlxuICAgKiDlkb3ku6QgaWQg5pyJ5Lik56eN5YaZ5rOV77yM6YO96KaB6K6k77yaXG4gICAqICAgLSBg5o+S5Lu2aWQ65ZG95LukaWRg77yIT2JzaWRpYW4g5qCH5YeG77yJ77ybXG4gICAqICAgLSBg5o+S5Lu2aWQt5ZG95LukaWRg77yIYnog57O755qE5omB5bmz5YaZ5rOV77yM5aaCIGBiei1kaWFyeS1vcGVuYO+8ieOAglxuICAgKiDmiYHlubPlhpnms5XmsqHmnInlhpLlj7fvvIzkvYbnrKzkuIDmrrXku43mmK/mj5Lku7YgaWTvvIzmlYXmjInnrKzkuIDmrrXljrvmj5Lku7bmuIXljZXph4zmoLjjgIJcbiAgICovXG4gIGRpc2NvdmVyKGFwcDogdW5rbm93biwgZXhjbHVkZT86IFJlYWRvbmx5U2V0PHN0cmluZz4pOiBudW1iZXIge1xuICAgIGNvbnN0IGEgPSBhcHAgYXMge1xuICAgICAgY29tbWFuZHM/OiB7IGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICAgIHBsdWdpbnM/OiB7IG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgfTtcbiAgICBjb25zdCBjb21tYW5kcyA9IGE/LmNvbW1hbmRzPy5jb21tYW5kcztcbiAgICBjb25zdCBtYW5pZmVzdHMgPSBhPy5wbHVnaW5zPy5tYW5pZmVzdHMgPz8ge307XG4gICAgY29uc3QgcGx1Z2luSWRzID0gbmV3IFNldChPYmplY3Qua2V5cyhtYW5pZmVzdHMpKTtcbiAgICBpZiAoIWNvbW1hbmRzIHx8IHR5cGVvZiBjb21tYW5kcyAhPT0gJ29iamVjdCcpIHJldHVybiAwO1xuICAgIGxldCBhZGRlZCA9IDA7XG4gICAgbGV0IGZhbGxiYWNrID0gMDtcbiAgICBmb3IgKGNvbnN0IFtpZCwgcmF3XSBvZiBPYmplY3QuZW50cmllcyhjb21tYW5kcykpIHtcbiAgICAgIGlmIChleGNsdWRlPy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGlmIChTS0lQX0NPTU1BTkRTLmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgY21kID0gcmF3IGFzIHsgbmFtZT86IHN0cmluZzsgaWNvbj86IHN0cmluZyB9IHwgbnVsbDtcbiAgICAgIGlmICghY21kIHx8IHR5cGVvZiBjbWQubmFtZSAhPT0gJ3N0cmluZycpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2VwID0gaWQuaW5kZXhPZignOicpO1xuICAgICAgbGV0IHByZWZpeDogc3RyaW5nO1xuICAgICAgbGV0IGJhcmU6IHN0cmluZztcbiAgICAgIGlmIChzZXAgPiAwKSB7XG4gICAgICAgIHByZWZpeCA9IGlkLnNsaWNlKDAsIHNlcCk7XG4gICAgICAgIGJhcmUgPSBpZC5zbGljZShzZXAgKyAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGZsYXQgPSAvXihbYS16MC05XSspLSguKykkLy5leGVjKGlkKTtcbiAgICAgICAgaWYgKCFmbGF0KSBjb250aW51ZTtcbiAgICAgICAgcHJlZml4ID0gZmxhdFsxXTtcbiAgICAgICAgYmFyZSA9IGZsYXRbMl07XG4gICAgICB9XG4gICAgICBpZiAoIXBsdWdpbklkcy5oYXMocHJlZml4KSkgY29udGludWU7XG4gICAgICBpZiAocHJlZml4ID09PSAnYnotaG9tZScpIGNvbnRpbnVlOyAvLyDkuI3mlLboh6rlt7FcbiAgICAgIGlmIChwcmVmaXggPT09ICdieicgJiYgYmFyZSA9PT0gJ2hvbWUtb3BlbicpIGNvbnRpbnVlOyAvLyBieiDnmoTlhoXlrrnpppbpobXkuI4gSG9tZSDlkIzkuYnvvIzliKvmlLbmiJDlhaXlj6NcbiAgICAgIGlmICghbG9va3NMaWtlRW50cnlDb21tYW5kKGJhcmUpKSBjb250aW51ZTtcbiAgICAgIGlmICh0aGlzLmVudHJpZXMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBrbm93biA9IGtub3duT2YoaWQpO1xuICAgICAgdGhpcy5yZWdpc3Rlcih7XG4gICAgICAgIGlkLFxuICAgICAgICBuYW1lOiBrbm93bj8ubmFtZSA/PyBzdHJpcFByZWZpeChjbWQubmFtZSwgcHJlZml4KSxcbiAgICAgICAgaWNvbjogY21kLmljb24gfHwgJ2JveCcsXG4gICAgICAgIGNvbG9yOiBrbm93bj8uY29sb3IsXG4gICAgICAgIC8vIOihqOWkluWFpeWPo+ayoeacieWPr+S/oeeahOWJr+mimO+8iOWRveS7pOWQjeW3sue7j+ivtOS6huaYr+W5suS7gOS5iOeahO+8ie+8jOeVmeepuuavlOOAjOadpeiHqiBieuOAjeW5suWHgFxuICAgICAgICBkZXNjOiAnJyxcbiAgICAgICAgY29tbWFuZDogaWQsXG4gICAgICAgIG93bmVyOiBwcmVmaXgsXG4gICAgICAgIG9yZGVyOiBrbm93bj8ub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIgKyBmYWxsYmFjaysrLFxuICAgICAgfSk7XG4gICAgICBhZGRlZCsrO1xuICAgIH1cbiAgICByZXR1cm4gYWRkZWQ7XG4gIH1cbn1cblxuLyoqIOWFqOWxgOahpe+8muWFtuS7luaPkuS7tuWcqCBvbmxvYWQg6YeM5ou/5YiwIEhvbWUg5o+S5Lu25a6e5L6L5ZCO55SoICovXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUJyaWRnZSB7XG4gIHZlcnNpb246IDE7XG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQ7XG4gIHVucmVnaXN0ZXIoaWQ6IHN0cmluZyk6IHZvaWQ7XG4gIHVucmVnaXN0ZXJPd25lcihvd25lcjogc3RyaW5nKTogdm9pZDtcbiAgbGlzdCgpOiBCekhvbWVFbnRyeVtdO1xuICBvcGVuKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBjb25zdCBCUklER0VfS0VZID0gJ2J6SG9tZSc7XG4iLCAiLyoqXG4gKiDlhaXlj6PpnaLmnb/vvJpIb21lIOWUr+S4gOeahOWGheWuueW9ouaAgeKAlOKAlOS4gOW8oOOAjOWFpeWPo+a4heWNleOAjeOAglxuICpcbiAqIOeJiOW8j+mAkOmhueWvuem9kCBieiDlhoXlrrnpppbpobXvvIg4ODDDlzY4MCDnurjpnaLmnb8gLyDlkajljoblpLTooYwgLyAyMzItMWZyLTIyNCDkuInmoI8gL1xuICog5YWl5Y+j6KGMIDEyLjVweCArIDExcHgg54Gw5a2XIC8g55m95Y2h56m65oCBIC8g57Sr5Y2h5o+Q56S677yJ44CCXG4gKiDlt67liKvlj6rlnKjlhoXlrrnvvJrlhaXlj6PmnaXoh6ogRW50cnlSZWdpc3Ryee+8jOS4reWPs+S4pOagj+S4jeaJv+i9veS7u+S9leWfn+eahOaVsOaNruOAglxuICpcbiAqIOexu+WQjee7n+S4gOeUqCBiemhtLSDliY3nvIDvvJpieiDpppbpobXkuZ/nlKggLmJ6LWhvbWUtKiDkuIDlpZfvvIzkuKTkuKrmj5Lku7blkIzml7blkK/nlKjml7blkIzlkI3kvJrkupLnm7hcbiAqIOimhueblu+8iOWunua1i+WktOihjCBwYWRkaW5n44CB5YWz6Zet6ZKu44CB5ZGo5Y6G6YO96KKr5a+55pa555qE5qC35byP6KGo5oqi6LWw77yJ77yM5pWF6L+Z6YeM5Yi75oSP5LiN5aSN55So5a6D55qE57G75ZCN44CCXG4gKlxuICog57uT5p6E77yaXG4gKiAgIOaLluWKqOaoquadoO+8iGhvdmVyIOaJjeeOsO+8jOS4jeWNoOW4g+WxgO+8iVxuICogICDlpLTooYzvvJrov5EgNyDlpKnlkajljobvvIjku4rlpKnlnKjmnIDlt6bvvIkrIOaXpeacn1xuICogICDkuInmoI/vvJrlt6YgPSDlhaXlj6PooYzvvJvkuK0gPSDnmb3ljaHnqbrmgIHvvJvlj7MgPSDntKvljaHvvIjlvZPliY3lvaLmgIEgLyDmjaLlvaLmgIHvvIlcbiAqL1xuaW1wb3J0IHsgUGxhdGZvcm0sIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxBcGkge1xuICBlbnRyaWVzKCk6IEJ6SG9tZUVudHJ5W107XG4gIHJ1bihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkO1xuICAvKiog6KGM5bC+54Gw5a2X77ya5aSW6YOo5o+S5Lu255qE5a6J6KOF54q25oCB5LyY5YWI5LqO5Ymv6aKYICovXG4gIGJhZGdlPyhlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmc7XG4gIC8qKiDor6XooYzmmK/lkKbngbDljJbvvIjlpJbpg6jmj5Lku7bmsqHoo4Xlpb3vvIkgKi9cbiAgZGltPyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xuICAvKiog5aS06YOo5aSN5Yi26ZKu77ya5aSN5Yi25b2T5YmN6Z2i5p2/5Ymv5pysICovXG4gIGR1cGxpY2F0ZT8oKTogdm9pZDtcbiAgLyoqIOWJr+acrOWQje+8jOWPs+agj+aYvuekuuOAjOW9k+WJje+8muWJr+acrOWQjSDCtyDlvaLmgIHjgI0gKi9cbiAgY29weU5hbWU/OiBzdHJpbmc7XG4gIC8qKiDlj7PmoI/lvaLmgIHkuIvmi4nvvJrnm7TmjqXliIfliLDlj6bkuIDnp43lrr/kuLsgKi9cbiAgcGxhY2U/KGtpbmQ6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmNvbnN0IFNIQVBFUzogQXJyYXk8W3N0cmluZywgc3RyaW5nXT4gPSBbXG4gIFsnZmxvYXQnLCAn5rWu56qXJ10sXG4gIFsnbGVmdCcsICflt6bmoI/pobUnXSxcbiAgWydyaWdodCcsICflj7PmoI/pobUnXSxcbiAgWyd0YWInLCAn5qCH562+6aG1J10sXG4gIFsnYm90dG9tJywgJ+W6leagjyddLFxuICBbJ2lzbGFuZCcsICfngbXliqjlspsnXSxcbiAgWydlZGdlLWxlZnQnLCAn5bem6LS06L65J10sXG4gIFsnZWRnZS1yaWdodCcsICflj7PotLTovrknXSxcbiAgWydyaWJib24nLCAn5Zu+5qCH5Yy6J10sXG4gIFsnc3RhdHVzYmFyJywgJ+eKtuaAgeagjyddLFxuICBbJ2hlYWRlcicsICfpobXnnInlm77moIcnXSxcbl07XG5cbi8qKiDnp7vliqjnq6/nirbmgIHmoI8gLyByaWJib24gLyDpobXnnIkgLyDlupXmoI/ov5nkupvljp/nlJ/lrr/kuLvkuI3kuIDlrprlrZjlnKjvvIzliKvmiornlKjmiLfpgIHov5vnnIvkuI3op4HnmoTlvaLmgIEgKi9cbmNvbnN0IE1PQklMRV9TSEFQRVMgPSBuZXcgU2V0KFsnZmxvYXQnLCAnbGVmdCcsICdyaWdodCcsICd0YWInXSk7XG5jb25zdCBzaGFwZXNGb3JVaSA9ICgpOiBBcnJheTxbc3RyaW5nLCBzdHJpbmddPiA9PiAoXG4gIFBsYXRmb3JtLmlzTW9iaWxlID8gU0hBUEVTLmZpbHRlcigoW2tpbmRdKSA9PiBNT0JJTEVfU0hBUEVTLmhhcyhraW5kKSkgOiBTSEFQRVNcbik7XG5cbmNvbnN0IFdFRUtEQVlTID0gWyfkuIAnLCAn5LqMJywgJ+S4iScsICflm5snLCAn5LqUJywgJ+WFrScsICfml6UnXTtcblxuY29uc3QgcGFkMiA9IChuOiBudW1iZXIpOiBzdHJpbmcgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XG5cbmV4cG9ydCBjbGFzcyBQYW5lbCB7XG4gIHJvb3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYXBpOiBQYW5lbEFwaTtcbiAgcHJpdmF0ZSBob3N0TGFiZWwgPSAn5rWu56qXJztcbiAgcHJpdmF0ZSBob3N0S2luZCA9ICdmbG9hdCc7XG4gIHByaXZhdGUgY29weU5hbWUgPSAn6Z2i5p2/JztcbiAgLyoqIOS4pOS7veWIl+ihqOWQhOiHquiusOS9j+a7muWKqOS9jee9ru+8muW9ouaAgeWIh+aNouWPquaQrCBET03vvIznqoTlrrnlmajkvJrkuLTml7bmiorliJfooaggZGlzcGxheTpub25l77yMRE9NIOmHjOeahCBzY3JvbGxUb3Ag5Lya6KKr5riF6Zu2ICovXG4gIHByaXZhdGUgbGlzdFNjcm9sbCA9IDA7XG4gIHByaXZhdGUgdGlsZXNTY3JvbGwgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKGFwaTogUGFuZWxBcGkpIHtcbiAgICB0aGlzLmFwaSA9IGFwaTtcbiAgICB0aGlzLmNvcHlOYW1lID0gYXBpLmNvcHlOYW1lIHx8ICfpnaLmnb8nO1xuICB9XG5cbiAgLyoqIOW7uuague+8iOW5guetie+8ie+8m+i/lOWbnuWGheWuueaguSAqL1xuICBlbnN1cmUoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnJvb3Q/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5yb290O1xuICAgIGNvbnN0IHJvb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByb290LmNsYXNzTmFtZSA9ICdiei1ob21lLWhvc3QnO1xuICAgIHJvb3QuaW5uZXJIVE1MID0gdGhpcy5mcmFtZUh0bWwoKTtcbiAgICB0aGlzLnJvb3QgPSByb290O1xuICAgIHRoaXMuYmluZChyb290KTtcbiAgICB0aGlzLmluc3RhbGxUaWx0KHJvb3QpO1xuICAgIHRoaXMucmVuZGVyKCk7XG4gICAgcmV0dXJuIHJvb3Q7XG4gIH1cblxuICAvKiog5bey5bu65aW955qE5qC577yI5Y+v6IO95LiN5ZyoIERPTSDph4zvvIkgKi9cbiAgZ2V0KCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMucm9vdDtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5yb290Py5yZW1vdmUoKTtcbiAgICB0aGlzLnJvb3QgPSBudWxsO1xuICB9XG5cbiAgc2V0SG9zdExhYmVsKGxhYmVsOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmhvc3RMYWJlbCA9IGxhYmVsO1xuICAgIGNvbnN0IGVsID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tbm93Jyk7XG4gICAgaWYgKGVsKSBlbC50ZXh0Q29udGVudCA9IGDlvZPliY3vvJoke3RoaXMuY29weU5hbWV9IMK3ICR7bGFiZWx9YDtcbiAgfVxuXG4gIC8qKiDlvZPliY3lvaLmgIHvvJrlkIzmraXlj7PmoI/kuIvmi4nkuI7jgIzlvZPliY3vvJrigKbjgI0gKi9cbiAgc2V0SG9zdChraW5kOiBzdHJpbmcsIGxhYmVsOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmhvc3RLaW5kID0ga2luZDtcbiAgICB0aGlzLnNldEhvc3RMYWJlbChsYWJlbCk7XG4gICAgY29uc3Qgc2VsZWN0ID0gdGhpcy5yb290Py5xdWVyeVNlbGVjdG9yPEhUTUxTZWxlY3RFbGVtZW50PignLmJ6aG0tc2hhcGUnKTtcbiAgICBpZiAoc2VsZWN0ICYmIHNlbGVjdC52YWx1ZSAhPT0ga2luZCkgc2VsZWN0LnZhbHVlID0ga2luZDtcbiAgfVxuXG4gIHNldENvcHlOYW1lKG5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuY29weU5hbWUgPSBuYW1lO1xuICAgIHRoaXMuc2V0SG9zdExhYmVsKHRoaXMuaG9zdExhYmVsKTtcbiAgfVxuXG4gIC8qKiDph43mlrDmuLLmn5PvvIjms6jlhozooajlj5jljJYgLyDmmL7npLrml7bvvInjgILph43nlLvliY3orrDkvY/mu5rliqjkvY3nva7vvJrlvaLmgIHliIfmjaLlj6rmkKwgRE9N77yM5LiN6K+l5Zue5Yiw6aG26YOoICovXG4gIHJlbmRlcigpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5yb290O1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IGxpc3QgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1lbnRyaWVzJyk7XG4gICAgY29uc3QgdGlsZXMgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS10aWxlcycpO1xuICAgIGlmICghbGlzdCkgcmV0dXJuO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMuYXBpLmVudHJpZXMoKTtcbiAgICBpZiAoIWFsbC5sZW5ndGgpIHtcbiAgICAgIGxpc3QuaW5uZXJIVE1MID0gdGhpcy5lbXB0eUh0bWwoKTtcbiAgICAgIGlmICh0aWxlcykgdGlsZXMuaW5uZXJIVE1MID0gJyc7XG4gICAgICBjb25zdCBpYyA9IGxpc3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVtcHR5LWljJyk7XG4gICAgICBpZiAoaWMpIHNldEljb24oaWMsICdpbmJveCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsaXN0LmlubmVySFRNTCA9IGFsbC5tYXAoKGUpID0+IHRoaXMuZW50cnlIdG1sKGUsIGZhbHNlKSkuam9pbignJyk7XG4gICAgaWYgKHRpbGVzKSB7XG4gICAgICB0aWxlcy5pbm5lckhUTUwgPSBhbGwubWFwKChlKSA9PiB0aGlzLmVudHJ5SHRtbChlLCB0cnVlKSkuam9pbignJyk7XG4gICAgICBpZiAodGlsZXMuY2xpZW50SGVpZ2h0ID4gMCkgdGlsZXMuc2Nyb2xsVG9wID0gdGhpcy50aWxlc1Njcm9sbDtcbiAgICB9XG4gICAgaWYgKGxpc3QuY2xpZW50SGVpZ2h0ID4gMCkgbGlzdC5zY3JvbGxUb3AgPSB0aGlzLmxpc3RTY3JvbGw7XG4gICAgZm9yIChjb25zdCByb3cgb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1lbnRyeS1pZF0nKSkpIHtcbiAgICAgIGNvbnN0IGlkID0gcm93LmRhdGFzZXQuZW50cnlJZCB8fCAnJztcbiAgICAgIGNvbnN0IGVudHJ5ID0gYWxsLmZpbmQoKGUpID0+IGUuaWQgPT09IGlkKTtcbiAgICAgIGNvbnN0IHNsb3QgPSByb3cucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVpYycpO1xuICAgICAgaWYgKGVudHJ5ICYmIHNsb3QpIHNldEljb24oc2xvdCwgZW50cnkuaWNvbiB8fCAnYm94Jyk7XG4gICAgfVxuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhoXpg6ggLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgZnJhbWVIdG1sKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXBhbmVsXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWdyaXBcIiByb2xlPVwiYnV0dG9uXCIgYXJpYS1sYWJlbD1cIuaLluWKqOWIh+aNouWBnOmdoOW9ouaAgVwiIHRpdGxlPVwi5ouW5Yqo77ya5rWu56qXIC8g5bem5qCP6aG1IC8g5Y+z5qCP6aG1IC8g5qCH562+6aG1IC8g5bqV5qCPIC8g54G15Yqo5bKbXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWdyaXAtYmFyXCI+PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0taGVhZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXdlZWtcIiByb2xlPVwiZ3JvdXBcIiBhcmlhLWxhYmVsPVwi6L+R5LiD5aSpXCI+JHt0aGlzLndlZWtIdG1sKCl9PC9kaXY+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWRhdGVcIj4ke3RoaXMuZGF0ZVRleHQoKX08L3NwYW4+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiemhtLWNvcHlcIiBkYXRhLWhvbWUtY29weSBhcmlhLWxhYmVsPVwi5aSN5Yi26Z2i5p2/XCIgdGl0bGU9XCLlpI3liLbpnaLmnb9cIj48L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tY2xvc2VcIiBkYXRhLWhvbWUtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiIHRpdGxlPVwi5YWz6ZetXCI+PC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1ib2R5XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZ3JpZFwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZW50cmllc1wiIGFyaWEtbGFiZWw9XCLlhaXlj6NcIj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRpbGVzXCI+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1mbG93XCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRpbWVsaW5lXCI+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZmxvdy1lbXB0eVwiPlxuICAgICAgICAgICAgICAgICAg6L+Z6YeM5Y+q5pS+5YWl5Y+j77yM5LiN5pS+5YaF5a6544CCPGJyIC8+XG4gICAgICAgICAgICAgICAgICDngrnlt6bovrnku7vmhI/kuIDooYzigJTigJQ8Yj7or7vkuaY8L2I+44CB5aSN5Lmg44CB6K6w6LSm5pys77yMPGJyIC8+XG4gICAgICAgICAgICAgICAgICDpg73lnKjlkIToh6rnmoTnqpfph4zmiZPlvIDjgIJcbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW5leHRcIj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2VjLXQgYnpobS1zZWMtdC0tYWlcIj7mjaIg5LiqIOW9oiDmgIE8L2Rpdj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLXNoYXBlLXdyYXBcIj5cbiAgICAgICAgICAgICAgICA8c2VsZWN0IGNsYXNzPVwiYnpobS1zaGFwZVwiIGFyaWEtbGFiZWw9XCLliIfmjaLpnaLmnb/lvaLmgIFcIj5cbiAgICAgICAgICAgICAgICAgICR7c2hhcGVzRm9yVWkoKS5tYXAoKFtraW5kLCBsYWJlbF0pID0+IGA8b3B0aW9uIHZhbHVlPVwiJHtraW5kfVwiJHtraW5kID09PSB0aGlzLmhvc3RLaW5kID8gJyBzZWxlY3RlZCcgOiAnJ30+JHtsYWJlbH08L29wdGlvbj5gKS5qb2luKCcnKX1cbiAgICAgICAgICAgICAgICA8L3NlbGVjdD5cbiAgICAgICAgICAgICAgPC9zcGFuPlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wclwiIHJvbGU9XCJidXR0b25cIiB0YWJpbmRleD1cIjBcIiB0aXRsZT1cIuaLluWKqOmhtumDqOaoquadoOaNouW9ouaAgVwiPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXByLWhcIj7mi5bkvY/pobbpg6jmqKrmnaA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8ZGl2PuadvuaJi+iQveWcqOS+p+agj+OAgeagh+etvumhteOAgeW6leagj+aIluiAheeBteWKqOWym+OAgjwvZGl2PlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1wci1nbyBiemhtLW5vd1wiPuW9k+WJje+8miR7ZXNjYXBlSHRtbCh0aGlzLmNvcHlOYW1lKX0gwrcgJHtlc2NhcGVIdG1sKHRoaXMuaG9zdExhYmVsKX08L3NwYW4+XG4gICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+YDtcbiAgfVxuXG4gIC8qKiDov5EgNyDlpKnlgJLmjpLvvJrku4rlpKnlnKjmnIDlt6bvvIzlvoDlj7Potorml6nvvIhieiDpppbpobXlkIzmrL7vvJvku4rlpKnnlKjloqjlnZfmoIforrDvvIkgKi9cbiAgcHJpdmF0ZSB3ZWVrSHRtbCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSArPSAxKSB7XG4gICAgICBjb25zdCBkID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gaSk7XG4gICAgICBjb25zdCB3ZCA9IFdFRUtEQVlTWyhkLmdldERheSgpICsgNikgJSA3XTtcbiAgICAgIGNvbnN0IGtleSA9IGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIoZC5nZXREYXRlKCkpfWA7XG4gICAgICBjb25zdCB0b2RheSA9IGkgPT09IDA7XG4gICAgICBvdXQucHVzaChcbiAgICAgICAgYDxkaXYgcm9sZT1cImJ1dHRvblwiIHRhYmluZGV4PVwiMFwiIGNsYXNzPVwiYnpobS13ayR7dG9kYXkgPyAnIGJ6aG0td2stLXNlbCcgOiAnJ31cImBcbiAgICAgICAgKyBgIGRhdGEtZGF5PVwiJHtrZXl9XCIgYXJpYS1wcmVzc2VkPVwiJHt0b2RheX1cIiBhcmlhLWxhYmVsPVwiJHt0b2RheSA/ICfku4rlpKknIDogYOWRqCR7d2R9YH1cIj5gXG4gICAgICAgICsgYDxpPjwvaT48c3BhbiBjbGFzcz1cImJ6aG0td2stblwiPiR7d2R9PC9zcGFuPjwvZGl2PmAsXG4gICAgICApO1xuICAgIH1cbiAgICByZXR1cm4gb3V0LmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBkYXRlVGV4dCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgcmV0dXJuIGAke25vdy5nZXRGdWxsWWVhcigpfS0ke3BhZDIobm93LmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKG5vdy5nZXREYXRlKCkpfSBgXG4gICAgICArIGDlkagke1dFRUtEQVlTWyhub3cuZ2V0RGF5KCkgKyA2KSAlIDddfSDCtyAke3BhZDIobm93LmdldEhvdXJzKCkpfToke3BhZDIobm93LmdldE1pbnV0ZXMoKSl9YDtcbiAgfVxuXG4gIC8qKiDlj7PmoI/mj5DnpLrljaHvvJozRCDlgL7mlpwgKyDot5/miYvlhYnmlpHvvIhieiDpppbpobXpooTlkYrljaHlkIzmrL7liqjmlYjvvIkgKi9cbiAgcHJpdmF0ZSBpbnN0YWxsVGlsdChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGNhcmQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wcicpO1xuICAgIGlmICghY2FyZCkgcmV0dXJuO1xuICAgIGNhcmQuY2xhc3NMaXN0LmFkZCgnYnpobS10aWx0Jyk7XG4gICAgY29uc3QgZ2xhcmUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBnbGFyZS5jbGFzc05hbWUgPSAnYnpobS1nbGFyZSc7XG4gICAgY2FyZC5hcHBlbmRDaGlsZChnbGFyZSk7XG4gICAgaWYgKCEod2luZG93Lm1hdGNoTWVkaWE/LignKGhvdmVyOiBob3ZlciknKS5tYXRjaGVzID8/IGZhbHNlKSkgcmV0dXJuO1xuICAgIGNhcmQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4ge1xuICAgICAgY29uc3QgciA9IGNhcmQuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBweCA9IChlLmNsaWVudFggLSByLmxlZnQpIC8gTWF0aC5tYXgoMSwgci53aWR0aCk7XG4gICAgICBjb25zdCBweSA9IChlLmNsaWVudFkgLSByLnRvcCkgLyBNYXRoLm1heCgxLCByLmhlaWdodCk7XG4gICAgICBjYXJkLnN0eWxlLnNldFByb3BlcnR5KCctLWd4JywgYCR7TWF0aC5yb3VuZChweCAqIDEwMCl9JWApO1xuICAgICAgY2FyZC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1neScsIGAke01hdGgucm91bmQocHkgKiAxMDApfSVgKTtcbiAgICAgIGNhcmQuc3R5bGUudHJhbnNmb3JtID0gYHBlcnNwZWN0aXZlKDcwMHB4KSByb3RhdGVYKCR7KCgwLjUgLSBweSkgKiA2KS50b0ZpeGVkKDIpfWRlZykgcm90YXRlWSgkeygocHggLSAwLjUpICogNikudG9GaXhlZCgyKX1kZWcpYDtcbiAgICB9KTtcbiAgICBjYXJkLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHtcbiAgICAgIGNhcmQuc3R5bGUudHJhbnNmb3JtID0gJyc7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGVudHJ5SHRtbChlOiBCekhvbWVFbnRyeSwgdGlsZTogYm9vbGVhbik6IHN0cmluZyB7XG4gICAgY29uc3QgZGltID0gdGhpcy5hcGkuZGltPy4oZSkgPT09IHRydWU7XG4gICAgY29uc3QgYmFkZ2UgPSB0aGlzLmFwaS5iYWRnZT8uKGUpIHx8ICcnO1xuICAgIGNvbnN0IGNscyA9IHRpbGUgPyAnYnpobS1tLXRpbGUnIDogJ2J6aG0tZXJvdyc7XG4gICAgLy8g5b2p54K55Y+q5Zyo44CM5LuK5aSp5pyJ5Yqo6Z2Z44CN5pe26JC96Imy77yb6YCa55So5YWl5Y+j5ou/5LiN5Yiw6L+Z5Liq5Y+j5b6E77yM57uf5LiA57uZ5pyq552A6Imy55qE56m65ZyIXG4gICAgLy8g77yIYnog6aaW6aG15pWw5o2u5Yiw5L2N5L2G5b2T5aSp5rKh5Yqo6Z2Z5pe25bCx5piv6L+Z5Liq6KeC5oSf77yJXG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgcm9sZT1cImJ1dHRvblwiIHRhYmluZGV4PVwiMFwiIGNsYXNzPVwiJHtjbHN9JHtkaW0gPyBgICR7Y2xzfS0tZGltYCA6ICcnfVwiIGRhdGEtZW50cnktaWQ9XCIke2VzY2FwZUF0dHIoZS5pZCl9XCIgdGl0bGU9XCIke2VzY2FwZUF0dHIoZS5kZXNjIHx8IGUubmFtZSl9XCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1kb3QgYnpobS1kb3QtLW9mZlwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVpY1wiJHtlLmNvbG9yID8gYCBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlQXR0cihlLmNvbG9yKX1cImAgOiAnJ30gYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW5tXCI+JHtlc2NhcGVIdG1sKGUubmFtZSl9PC9zcGFuPlxuICAgICAgICAke2JhZGdlID8gYDxzcGFuIGNsYXNzPVwiYnpobS1lY3RcIj4ke2VzY2FwZUh0bWwoYmFkZ2UpfTwvc3Bhbj5gIDogJyd9XG4gICAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbXB0eUh0bWwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWVtcHR5XCI+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktaWNcIj48L3NwYW4+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktdFwiPui/mOayoeacieWFpeWPozwvc3Bhbj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS1kXCI+5YW25LuW5o+S5Lu25Y+v55SoIDxjb2RlPndpbmRvdy5iekhvbWUucmVnaXN0ZXIoeyBpZCwgbmFtZSwgaWNvbiwgY29tbWFuZCB9KTwvY29kZT4g5rOo5YaM77yb6KOF5LqGIGJ6IOS8muiHquWKqOaUtuWug+eahOWfn+WFpeWPo+OAgjwvc3Bhbj5cbiAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgY2xvc2VCdG4gPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1jbG9zZScpO1xuICAgIGlmIChjbG9zZUJ0bikgc2V0SWNvbihjbG9zZUJ0biwgJ3gnKTtcbiAgICBjb25zdCBjb3B5QnRuID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tY29weScpO1xuICAgIGlmIChjb3B5QnRuKSBzZXRJY29uKGNvcHlCdG4sICdjb3B5Jyk7XG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKTtcbiAgICBjb25zdCB0aWxlcyA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRpbGVzJyk7XG4gICAgLy8g6ZqQ6JeP5pe277yI56qE5a655Zmo55So55Om54mH77yJc2Nyb2xsVG9wIOS8muiiq+a1j+iniOWZqOa4hembtu+8jOi/meaXtuS4jeiDveaKiuiusOW/huWAvOimhuebluaOiVxuICAgIGxpc3Q/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHtcbiAgICAgIGlmIChsaXN0LmNsaWVudEhlaWdodCA+IDApIHRoaXMubGlzdFNjcm9sbCA9IGxpc3Quc2Nyb2xsVG9wO1xuICAgIH0pO1xuICAgIHRpbGVzPy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7XG4gICAgICBpZiAodGlsZXMuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy50aWxlc1Njcm9sbCA9IHRpbGVzLnNjcm9sbFRvcDtcbiAgICB9KTtcbiAgICByb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS13aycpLmZvckVhY2goKGVsKSA9PiB7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgcm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0td2snKS5mb3JFYWNoKCh4KSA9PiB7XG4gICAgICAgICAgY29uc3Qgb24gPSB4ID09PSBlbDtcbiAgICAgICAgICB4LmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0td2stLXNlbCcsIG9uKTtcbiAgICAgICAgICB4LnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJywgU3RyaW5nKG9uKSk7XG4gICAgICAgIH0pO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxTZWxlY3RFbGVtZW50PignLmJ6aG0tc2hhcGUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgKGUpID0+IHtcbiAgICAgIGNvbnN0IHNlbGVjdCA9IGUudGFyZ2V0IGFzIEhUTUxTZWxlY3RFbGVtZW50O1xuICAgICAgdGhpcy5hcGkucGxhY2U/LihzZWxlY3QudmFsdWUpO1xuICAgIH0pO1xuICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJ1tkYXRhLWhvbWUtY29weV0nKSkge1xuICAgICAgICB0aGlzLmFwaS5kdXBsaWNhdGU/LigpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCByb3cgPSB0YXJnZXQuY2xvc2VzdCgnLmJ6aG0tZXJvdywgLmJ6aG0tbS10aWxlJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgICAgaWYgKCFyb3cpIHJldHVybjtcbiAgICAgIGNvbnN0IGlkID0gcm93LmRhdGFzZXQuZW50cnlJZCB8fCAnJztcbiAgICAgIGNvbnN0IGVudHJ5ID0gdGhpcy5hcGkuZW50cmllcygpLmZpbmQoKHgpID0+IHguaWQgPT09IGlkKTtcbiAgICAgIGlmIChlbnRyeSkgdGhpcy5hcGkucnVuKGVudHJ5KTtcbiAgICB9KTtcbiAgfVxufVxuXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocylcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcbiAgICAucmVwbGFjZSgvPi9nLCAnJmd0OycpXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xufVxuXG5mdW5jdGlvbiBlc2NhcGVBdHRyKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBlc2NhcGVIdG1sKHMpO1xufVxuIiwgIi8qKlxuICog5a6/5Li7566h55CG5Zmo77ya5oqK5ZCM5LiA5Lu95YWl5Y+j6Z2i5p2/77yILmJ6LWhvbWUtaG9zdO+8ieWBnOmdoOWIsCBPYnNpZGlhbiDlkITlpITjgIJcbiAqXG4gKiDlvaLmgIHvvJpcbiAqICAtIGZsb2F0ICAgICAg6Ieq55Sx5rWu56qX77yI5Y+v5ouW5Yqo44CB5Y+v57yp5pS+44CB5L2N572u6K6w5b+G77yJXG4gKiAgLSBsZWZ0L3JpZ2h0IOWOn+eUn+S+p+i+ueagj+mhte+8iEl0ZW1WaWV3IGxlYWbvvIzlj6/ooqvljp/nlJ/mi5blh7rmnaXvvIlcbiAqICAtIHRhYiAgICAgICAg5Y6f55Sf5qCH562+6aG177yISXRlbVZpZXcgbGVhZu+8iVxuICogIC0gZG9jayAgICAgICDlupXpg6jlt6XlhbfmnaHvvIhtYWNPUyBEb2NrIOW8j++8iVxuICogIC0gaXNsYW5kICAgICDpobbpg6jngbXliqjlsptcbiAqICAtIGVkZ2UtbGVmdCAvIGVkZ2UtcmlnaHQgIOS+p+agj+WFs+mXreaXtueahOi0tOi+ueiHquWKqOaYvumakFxuICogIC0gcmliYm9uICAgICDlt6bkvqflm77moIfljLpcbiAqICAtIHN0YXR1cyAgICAg54q25oCB5qCPXG4gKiAgLSBoZWFkZXIgICAgIOagh+etvumhteWPs+S4iuinkuaTjeS9nOWbvuagh+WMulxuICpcbiAqIOaLluWKqOWFpeWPo+aYr+mdouadv+mhtumDqOaVtOadoSAxMnB477yILmJ6aG0tZ3JpcO+8ie+8muaLluWKqOaXtumAkOWMuumrmOS6ru+8jOadvuaJi+WwseaQrOWutu+8m1xuICog5pCs5a625Y+q56e75Yqo5ZCM5LiA5LiqIERPTSDoioLngrnvvIzkuI3ph43lu7rlhoXlrrnjgIJcbiAqL1xuaW1wb3J0IHR5cGUgeyBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgTm90aWNlLCBQbGF0Zm9ybSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuLi9yZWdpc3RyeSc7XG5pbXBvcnQgdHlwZSB7IFBhbmVsIH0gZnJvbSAnLi4vcGFuZWwnO1xuaW1wb3J0IHsgSG9tZVZpZXcgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgdHlwZSBIb3N0S2luZCA9XG4gIHwgJ2Zsb2F0JyB8ICdsZWZ0JyB8ICdyaWdodCcgfCAndGFiJ1xuICB8ICdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZS1sZWZ0JyB8ICdlZGdlLXJpZ2h0J1xuICB8ICdyaWJib24nIHwgJ3N0YXR1c2JhcicgfCAnaGVhZGVyJztcblxuZXhwb3J0IGNvbnN0IEtJTkRfTkFNRTogUmVjb3JkPEhvc3RLaW5kLCBzdHJpbmc+ID0ge1xuICBmbG9hdDogJ+a1rueqlycsXG4gIGxlZnQ6ICflt6bmoI/pobUnLFxuICByaWdodDogJ+WPs+agj+mhtScsXG4gIHRhYjogJ+agh+etvumhtScsXG4gIGJvdHRvbTogJ+W6leagjycsXG4gIGlzbGFuZDogJ+eBteWKqOWymycsXG4gICdlZGdlLWxlZnQnOiAn5bem6LS06L65JyxcbiAgJ2VkZ2UtcmlnaHQnOiAn5Y+z6LS06L65JyxcbiAgcmliYm9uOiAn5Zu+5qCH5Yy6JyxcbiAgc3RhdHVzYmFyOiAn54q25oCB5qCPJyxcbiAgaGVhZGVyOiAn6aG155yJ5Zu+5qCHJyxcbn07XG5cbi8qKiDlpJrku73mta7nqpflj6DlnKjkuIDotbfml7bvvIzmnIDov5HnorDov4fnmoTpgqPku73lnKjmnIDkuIrpnaLvvJvkuIrpmZDljovlnKjljp/nlJ/lvLnnqpcgNTAg5LmL5LiLICovXG5sZXQgZmxvYXRaID0gMjA7XG5cbi8qKiDml6fniYggZGF0YS5qc29uIOmHjOeahOW9ouaAgSBpZO+8iGRvY2sgLyBzdGF0dXPvvInihpIg546w6KGMIGlk77yM6K+75Yiw5pe26Z2Z6buY6L+B56e7ICovXG5jb25zdCBMRUdBQ1lfS0lORDogUmVjb3JkPHN0cmluZywgSG9zdEtpbmQ+ID0ge1xuICBkb2NrOiAnYm90dG9tJyxcbiAgc3RhdHVzOiAnc3RhdHVzYmFyJyxcbn07XG5cbmludGVyZmFjZSBIb3N0RGF0YSB7XG4gIGtpbmQ/OiBIb3N0S2luZDtcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xuICBmbG9hdFNpemU/OiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0gfCBudWxsO1xufVxuXG5pbnRlcmZhY2UgRHJvcFpvbmUge1xuICBraW5kOiBIb3N0S2luZDtcbiAgcmVjdD86IERPTVJlY3Q7XG59XG5cbmV4cG9ydCBjbGFzcyBIb3N0TWFuYWdlciB7XG4gIGtpbmQ6IEhvc3RLaW5kID0gJ2Zsb2F0JztcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwYW5lbDogUGFuZWw7XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgZmxvYXRQb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0U2l6ZTogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZmxvYXRSZXNpemVPYnNlcnZlcjogUmVzaXplT2JzZXJ2ZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmbG9hdExheWVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNoZWxmOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGdob3N0OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWc6IHtcbiAgICBwb2ludGVySWQ6IG51bWJlcjtcbiAgICBzdGFydFg6IG51bWJlcjtcbiAgICBzdGFydFk6IG51bWJlcjtcbiAgICBvcmlnaW46IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfTtcbiAgICBtb3ZlZDogYm9vbGVhbjtcbiAgICBmcm9tRmxvYXQ6IGJvb2xlYW47XG4gICAgZnJvbUNvbXBhY3Q6IGJvb2xlYW47XG4gICAgcm9vdDogSFRNTEVsZW1lbnQ7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB6b25lOiBEcm9wWm9uZSB8IG51bGwgPSBudWxsO1xuICAvKiog57yp55Wl5b2i5oCB54K55Ye75YW85L2c5ouW5Yqo77ya5ouW5a6M55qEIGNsaWNrIOimgeWQnuaOie+8jOWIq+WPiOWxleW8gOa1rueqlyAqL1xuICBwcml2YXRlIHN1cHByZXNzQ2xpY2tVbnRpbCA9IDA7XG4gIHByaXZhdGUgYm90dG9tRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNsYW5kRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZWRnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVkZ2VDbG9zZVRpbWVyID0gMDtcbiAgcHJpdmF0ZSByaWJib25FbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGF0dXNiYXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBoZWFkZXJWaWV3cyA9IG5ldyBTZXQ8dW5rbm93bj4oKTtcbiAgcHJpdmF0ZSBoZWFkZXJBY3Rpb25zOiBIVE1MRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlc2NIYW5kbGVyOiAoKGU6IEtleWJvYXJkRXZlbnQpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IocGx1Z2luOiBCekhvbWVQbHVnaW4sIHBhbmVsOiBQYW5lbCwgY29weUlkOiBzdHJpbmcpIHtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnBhbmVsID0gcGFuZWw7XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgLy8g5paw5bu65Ymv5pys5pe2IHJlc3RvcmUoKSDov5jmsqHot5HvvIzlhYjmiormjIHkuYXljJbnmoTkvY3nva4v5bC65a+45o6l5L2P77yb5ZCm5YiZIHNob3dGbG9hdCDnmoQgcGVyc2lzdCDkvJrmiorlroPlhpnlm54gbnVsbFxuICAgIGNvbnN0IGRhdGEgPSBwbHVnaW4uZ2V0Q29weURhdGEoY29weUlkKSBhcyBIb3N0RGF0YTtcbiAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH07XG4gICAgfVxuICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxuICAgICAgJiYgZGF0YS5mbG9hdFNpemUudyA+PSAzMDAgJiYgZGF0YS5mbG9hdFNpemUuaCA+PSAyNjApIHtcbiAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICB0aGlzLmtpbmQgPSAoTEVHQUNZX0tJTkRbcmF3XSA/PyAocmF3IHx8ICdmbG9hdCcpKSBhcyBIb3N0S2luZDtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0IHZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMucGx1Z2luLnZpZXdUeXBlT2YodGhpcy5jb3B5SWQpO1xuICB9XG5cbiAgLyoqIOWTquS7vemdouadv+iiq+eisOi/h++8jOWRveS7pOmdouadv+eahCBwbGFjZS9vcGVuIOWwseS9nOeUqOS6juWTquS7vSAqL1xuICBwcml2YXRlIG1hcmtBY3RpdmUoKTogdm9pZCB7XG4gICAgdGhpcy5wbHVnaW4uc2V0QWN0aXZlQ29weSh0aGlzLmNvcHlJZCk7XG4gIH1cblxuICBwcml2YXRlIHJhaXNlRmxvYXQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmZsb2F0TGF5ZXI/LmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgaWYgKGZsb2F0WiA+PSA0NCkgZmxvYXRaID0gMjA7XG4gICAgdGhpcy5mbG9hdExheWVyLnN0eWxlLnpJbmRleCA9IFN0cmluZygrK2Zsb2F0Wik7XG4gIH1cblxuICBwcml2YXRlIGdldCBhcHAoKTogYW55IHtcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4uYXBwO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g55Sf5ZG95ZGo5pyfID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqIOWQr+WKqOaBouWkje+8muWPquaMguW4uOmpu+W9ouaAge+8iOW6leagjyAvIOeBteWKqOWymyAvIOi0tOi+uSAvIOWbvuagh+WFpeWPo++8ie+8jOWGheWuueS4jeiHquWKqOaJk+W8gCAqL1xuICBhc3luYyByZXN0b3JlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGRhdGEgPSB0aGlzLnBsdWdpbi5nZXRDb3B5RGF0YSh0aGlzLmNvcHlJZCkgYXMgSG9zdERhdGE7XG4gICAgaWYgKGRhdGE/LmZsb2F0ICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LngpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0LnkpKSB7XG4gICAgICB0aGlzLmZsb2F0UG9zID0geyB4OiBkYXRhLmZsb2F0LngsIHk6IGRhdGEuZmxvYXQueSB9O1xuICAgIH1cbiAgICBpZiAoZGF0YT8uZmxvYXRTaXplICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS53KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUuaClcbiAgICAgICYmIGRhdGEuZmxvYXRTaXplLncgPj0gMzAwICYmIGRhdGEuZmxvYXRTaXplLmggPj0gMjYwKSB7XG4gICAgICB0aGlzLmZsb2F0U2l6ZSA9IHsgdzogZGF0YS5mbG9hdFNpemUudywgaDogZGF0YS5mbG9hdFNpemUuaCB9O1xuICAgIH1cbiAgICBjb25zdCByYXcgPSBTdHJpbmcoZGF0YT8ua2luZCB8fCAnJyk7XG4gICAgY29uc3Qga2luZCA9IChMRUdBQ1lfS0lORFtyYXddID8/IHJhdykgYXMgSG9zdEtpbmQgfCAnJztcbiAgICBpZiAoIWtpbmQpIHJldHVybjtcbiAgICAvLyDmoYzpnaLlrZjnmoQgcmliYm9uIC8g5bqV5qCPIC8g6LS06L6577yM5Zyo56e75Yqo56uv5rKh5pyJ6JC96ISa54K577yb5LiL5qyh5omT5byA55u05o6l57uZ5rWu56qXXG4gICAgaWYgKFBsYXRmb3JtLmlzTW9iaWxlICYmICFbJ2Zsb2F0JywgJ2xlZnQnLCAncmlnaHQnLCAndGFiJ10uaW5jbHVkZXMoa2luZCkpIHtcbiAgICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMua2luZCA9IGtpbmQgYXMgSG9zdEtpbmQ7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nKSB0aGlzLm1vdW50Qm90dG9tKCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JykgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1yaWdodCcpIHRoaXMubW91bnRFZGdlKCdyaWdodCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIHRoaXMubW91bnRIZWFkZXJFbnRyeSgpO1xuICB9XG5cbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xuICBvcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5vcGVuRWRnZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICBjYXNlICdib3R0b20nOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBpc1Zpc2libGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIgJiYgcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSB7XG4gICAgICByZXR1cm4gdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgIT09ICdub25lJztcbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmta7nqpcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBzaG93RmxvYXQoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLmVuc3VyZUZsb2F0TGF5ZXIoKTtcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcbiAgICBsYXllci5zdHlsZS5kaXNwbGF5ID0gJyc7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWZsb2F0Jyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgIGlmICh0aGlzLmZsb2F0U2l6ZSkgdGhpcy5hcHBseUZsb2F0U2l6ZShyb290LCB0aGlzLmRpc3BsYXlGbG9hdFNpemUoKSk7XG4gICAgaWYgKHRoaXMuZmxvYXRQb3MpIHRoaXMuYXBwbHlGbG9hdFBvcyhyb290LCB0aGlzLmNsYW1wRmxvYXRQb3Mocm9vdCwgdGhpcy5mbG9hdFBvcykpO1xuICAgIGVsc2Uge1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICB9XG4gICAgdGhpcy5yYWlzZUZsb2F0KCk7XG4gICAgdGhpcy5vYnNlcnZlRmxvYXRSZXNpemUocm9vdCk7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCdmbG9hdCcsIEtJTkRfTkFNRS5mbG9hdCk7XG4gICAgdGhpcy5raW5kID0gJ2Zsb2F0JztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlRmxvYXQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcikgdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgdGhpcy5yZW1vdmVFc2MoKTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlRmxvYXRMYXllcigpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLmZsb2F0TGF5ZXI7XG4gICAgY29uc3QgbGF5ZXIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBsYXllci5jbGFzc05hbWUgPSAnYnotaG9tZS1mbG9hdC1sYXllcic7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChsYXllcik7XG4gICAgdGhpcy5mbG9hdExheWVyID0gbGF5ZXI7XG4gICAgcmV0dXJuIGxheWVyO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseUZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHZvaWQge1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChwb3MueCl9cHhgO1xuICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChwb3MueSl9cHhgO1xuICB9XG5cbiAgLyoqIOemu+W8gOa1rueql+aXtua4heaOieiusOW/huWwuuWvuO+8muS+p+agjyAvIOagh+etvumhtSAvIOi0tOi+uemDveacieWQhOiHqueahCAxMDAlIOWuveW6pu+8jOS4jeiDveW4puedgCA4ODAg6L+b5Y67ICovXG4gIHByaXZhdGUgY2xlYXJGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gJyc7XG4gICAgcGFuZWwuc3R5bGUuaGVpZ2h0ID0gJyc7XG4gIH1cblxuICAvKiog5rWu56qX5bC65a+45oyJ6KeG5Y+j5pS25LiA5LiL77ya5qGM6Z2i5a2Y55qE5pivIDg4MMOXNjgw77yM5omL5py6IDM5MCDlrr3kuI3og73nhafmkKwgKi9cbiAgcHJpdmF0ZSBkaXNwbGF5RmxvYXRTaXplKCk6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB7XG4gICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmZsb2F0U2l6ZSA/PyB7IHc6IDg4MCwgaDogNjgwIH07XG4gICAgY29uc3QgbWF4VyA9IE1hdGgubWF4KDMwMCwgd2luZG93LmlubmVyV2lkdGggLSAxNik7XG4gICAgY29uc3QgbWF4SCA9IE1hdGgubWF4KDI2MCwgd2luZG93LmlubmVySGVpZ2h0IC0gMTYpO1xuICAgIHJldHVybiB7IHc6IE1hdGgubWluKHNhdmVkLncsIG1heFcpLCBoOiBNYXRoLm1pbihzYXZlZC5oLCBtYXhIKSB9O1xuICB9XG5cbiAgLyoqIOiusOa1rueql+WwuuWvuO+8mnJlc2l6ZSDmiYvmn4TkvZznlKjlnKggLmJ6aG0tcGFuZWwg5LiK77yM5YaF6IGU5qC35byP5Lmf6JC95a6DICovXG4gIHByaXZhdGUgYXBwbHlGbG9hdFNpemUocm9vdDogSFRNTEVsZW1lbnQsIHNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSk6IHZvaWQge1xuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XG4gICAgcGFuZWwuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNpemUudyl9cHhgO1xuICAgIHBhbmVsLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoc2l6ZS5oKX1weGA7XG4gIH1cblxuICAvKiog55So5oi35ouW5Y+z5LiL6KeS5pS55bC65a+45ZCO6K6w5LiL5p2l77yb5Y+q5Zyo5rWu56qX5oCB5LiU5qGM6Z2i56uv6K6w77yM5bWM6L+b5L6n5qCPL+enu+WKqOerr+WFqOWxj+eahOS4jeeulyAqL1xuICBwcml2YXRlIG9ic2VydmVGbG9hdFJlc2l6ZShyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlcj8uZGlzY29ubmVjdCgpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XG4gICAgaWYgKHR5cGVvZiBSZXNpemVPYnNlcnZlciA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybjtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICBpZiAodGhpcy5raW5kICE9PSAnZmxvYXQnIHx8ICFyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJykpIHJldHVybjtcbiAgICAgIGlmICh3aW5kb3cuaW5uZXJXaWR0aCA8PSA3NjgpIHJldHVybjtcbiAgICAgIC8vIOeUqCBvZmZzZXRXaWR0aCAvIG9mZnNldEhlaWdodCDluIPlsYDlsLrlr7jvvJrlhaXlnLrliqjnlLvluKYgc2NhbGXvvIxnZXRCb3VuZGluZ0NsaWVudFJlY3Qg5Lya5oqKIDc2MCDph4/miJAgNzQ5XG4gICAgICBjb25zdCB3ID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRXaWR0aCk7XG4gICAgICBjb25zdCBoID0gTWF0aC5yb3VuZChwYW5lbC5vZmZzZXRIZWlnaHQpO1xuICAgICAgaWYgKHcgPCAzMDAgfHwgaCA8IDI2MCkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuZmxvYXRTaXplICYmIE1hdGguYWJzKHRoaXMuZmxvYXRTaXplLncgLSB3KSA8IDEgJiYgTWF0aC5hYnModGhpcy5mbG9hdFNpemUuaCAtIGgpIDwgMSkgcmV0dXJuO1xuICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHcsIGggfTtcbiAgICAgIHRoaXMucGVyc2lzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlci5vYnNlcnZlKHBhbmVsKTtcbiAgfVxuXG4gIC8qKiDmgaLlpI3orrDlv4bkvY3nva7ml7blpLnlm57op4blj6PvvJrmjaLov4fmmL7npLrlmaggLyDmlLnov4fnvKnmlL7lkI7vvIzml6flnZDmoIflj6/og73mlbTlnZfokL3lnKjlsY/luZXlpJYgKi9cbiAgcHJpdmF0ZSBjbGFtcEZsb2F0UG9zKHJvb3Q6IEhUTUxFbGVtZW50LCBwb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gICAgY29uc3QgciA9IHJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IHIud2lkdGggfHwgODgwO1xuICAgIGNvbnN0IGggPSByLmhlaWdodCB8fCA2ODA7XG4gICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KDgsIHdpbmRvdy5pbm5lcldpZHRoIC0gdyAtIDgpO1xuICAgIGNvbnN0IG1heFkgPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJIZWlnaHQgLSBoIC0gOCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IE1hdGgubWluKE1hdGgubWF4KDgsIHBvcy54KSwgbWF4WCksXG4gICAgICB5OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueSksIG1heFkpLFxuICAgIH07XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDljp/nlJ/kvqfmoI8gLyDmoIfnrb7pobUgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBhc3luYyBvcGVuU2lkZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgbGV0IGxlYWYgPSBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYodGhpcy52aWV3VHlwZSwgc2lkZSwge1xuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgIH0pO1xuICAgIGlmICh0aGlzLmlzU3RhbGVMZWFmKGxlYWYpKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgICAgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZih0aGlzLnZpZXdUeXBlLCBzaWRlLCB7XG4gICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5raW5kID0gc2lkZTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBhc3luYyBvcGVuVGFiKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnKTtcbiAgICAvLyDlj6rlpI3nlKjkuLvljLrln5/nmoTpppbpobXmoIfnrb7vvJvkvqfmoI/ph4zpgqPku73kuI3nrpfvvIjlkKbliJnjgIzmi5bliLDmoIfnrb7moI/jgI3kvJrmiorpnaLmnb/nlZnlnKjkvqfmoI/vvIlcbiAgICBsZXQgZXhpc3RpbmcgPSAodGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pXG4gICAgICAuZmluZCgobCkgPT4gdGhpcy5zaWRlT2YobCkgPT09IG51bGwpO1xuICAgIGlmIChleGlzdGluZyAmJiB0aGlzLmlzU3RhbGVMZWFmKGV4aXN0aW5nKSkge1xuICAgICAgZXhpc3RpbmcuZGV0YWNoKCk7XG4gICAgICBleGlzdGluZyA9IHVuZGVmaW5lZDtcbiAgICB9XG4gICAgY29uc3QgbGVhZjogV29ya3NwYWNlTGVhZiA9IGV4aXN0aW5nID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcbiAgICBlbHNlIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogdGhpcy52aWV3VHlwZSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMobGVhZik7XG4gICAgdGhpcy5raW5kID0gJ3RhYic7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0KCd0YWInLCBLSU5EX05BTUUudGFiKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog54Ot6YeN6L295ZCO5pen5o+S5Lu255WZ5LiL55qE5ZCM57G75Z6L6KeG5Zu+77yaaW5zdGFuY2VvZiDkuI3orqTvvIzlvpfmjaLkuIDkuKrnnJ/mraPlsZ7kuo7mnKzova7mj5Lku7bnmoTop4blm74gKi9cbiAgcHJpdmF0ZSBpc1N0YWxlTGVhZihsZWFmOiBXb3Jrc3BhY2VMZWFmIHwgbnVsbCB8IHVuZGVmaW5lZCk6IGJvb2xlYW4ge1xuICAgIGlmICghbGVhZikgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgeyBnZXRWaWV3VHlwZT86ICgpID0+IHN0cmluZyB9IHwgbnVsbDtcbiAgICByZXR1cm4gdmlldz8uZ2V0Vmlld1R5cGU/LigpID09PSB0aGlzLnZpZXdUeXBlICYmICEodmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IHRoaXMudmlld1R5cGUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB9XG4gIH1cblxuICAvKiog6KeG5Zu+5omT5byA77ya6Z2i5p2/5qC55pCs6L+b6KeG5Zu+5a655ZmoICovXG4gIGF0dGFjaFRvVmlldyh2aWV3OiBIb21lVmlldyk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHZpZXcuY29udGVudEVsKSB2aWV3LmNvbnRlbnRFbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZW1iZWRkZWQnKTtcbiAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgY29uc3QgbGVhZiA9ICh2aWV3IGFzIHVua25vd24gYXMgeyBsZWFmPzogV29ya3NwYWNlTGVhZiB9KS5sZWFmO1xuICAgIHRoaXMua2luZCA9IGxlYWYgPyAodGhpcy5zaWRlT2YobGVhZikgPz8gJ3RhYicpIDogJ3RhYic7XG4gICAgaWYgKGxlYWYpIHRoaXMuYmluZFRhYkhlYWRlcihsZWFmKTtcbiAgICB0aGlzLnBhbmVsLnNldEhvc3QodGhpcy5raW5kLCBLSU5EX05BTUVbdGhpcy5raW5kXSk7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog6KeG5Zu+5YWz6Zet77yI55So5oi354K5IMOXIC8g5o+S5Lu25Y246L2977yJ77ya6Z2i5p2/5qC55YWI5a+E5a2Y77yM5LiN6ZSA5q+BICovXG4gIGRldGFjaEZyb21WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKHJvb3QgJiYgdmlldy5jb250ZW50RWwuY29udGFpbnMocm9vdCkpIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBwcml2YXRlIHNpZGVPZihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogJ2xlZnQnIHwgJ3JpZ2h0JyB8IG51bGwge1xuICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IGNvbnRhaW5lckVsPzogSFRNTEVsZW1lbnQgfSkuY29udGFpbmVyRWw7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0JykpIHJldHVybiAnbGVmdCc7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSByZXR1cm4gJ3JpZ2h0JztcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW6lemDqCBEb2NrID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRCb3R0b20oKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKHRoaXMuYm90dG9tRWw/LmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgY29uc3QgZG9jayA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGl0ZW1zLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtcyc7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLnNsaWNlKDAsIDEyKSkge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtJztcbiAgICAgIGJ0bi50aXRsZSA9IGUubmFtZTtcbiAgICAgIGJ0bi5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCBlLm5hbWUpO1xuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taWMnO1xuICAgICAgaWYgKGUuY29sb3IpIGljLnN0eWxlLmNvbG9yID0gZS5jb2xvcjtcbiAgICAgIHNldEljb24oaWMsIGUuaWNvbiB8fCAnYm94Jyk7XG4gICAgICBidG4uYXBwZW5kQ2hpbGQoaWMpO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XG4gICAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICB0aGlzLnJ1bkVudHJ5KGUpO1xuICAgICAgfSk7XG4gICAgICBpdGVtcy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgICBjb25zdCBob21lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgaG9tZS50eXBlID0gJ2J1dHRvbic7XG4gICAgaG9tZS5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSBiei1ob21lLWJvdHRvbS1pdGVtLS1ob21lJztcbiAgICBob21lLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgaG9tZS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XG4gICAgY29uc3QgaGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGhpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taWMnO1xuICAgIHNldEljb24oaGljLCAnbGF5b3V0LWdyaWQnKTtcbiAgICBob21lLmFwcGVuZENoaWxkKGhpYyk7XG4gICAgaG9tZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChldikgPT4ge1xuICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGdyaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBncmlwLnR5cGUgPSAnYnV0dG9uJztcbiAgICBncmlwLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1ncmlwJztcbiAgICBncmlwLnRpdGxlID0gJ+aLluWKqOaNouW9ouaAgSc7XG4gICAgZ3JpcC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5ouW5Yqo5o2i5b2i5oCBJyk7XG4gICAgc2V0SWNvbihncmlwLCAnZ3JpcC1ob3Jpem9udGFsJyk7XG4gICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZ3JpcCk7XG4gICAgZG9jay5hcHBlbmQoZ3JpcCwgaXRlbXMsIGhvbWUpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZG9jayk7XG4gICAgdGhpcy5ib3R0b21FbCA9IGRvY2s7XG4gICAgdGhpcy5raW5kID0gJ2JvdHRvbSc7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpobbpg6jngbXliqjlspsgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBtb3VudElzbGFuZCgpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAodGhpcy5pc2xhbmRFbD8uaXNDb25uZWN0ZWQpIHJldHVybjtcbiAgICBjb25zdCBpc2xhbmQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBpc2xhbmQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kJztcbiAgICBpc2xhbmQudGl0bGUgPSAn5YWl5Y+jJztcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2J1dHRvbicpO1xuICAgIGlzbGFuZC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XG4gICAgY29uc3QgZG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGRvdC5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtZG90JztcbiAgICBjb25zdCB0aW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHRpbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLXRpbWUnO1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgdGltZS50ZXh0Q29udGVudCA9IGAke1N0cmluZyhub3cuZ2V0SG91cnMoKSkucGFkU3RhcnQoMiwgJzAnKX06JHtTdHJpbmcobm93LmdldE1pbnV0ZXMoKSkucGFkU3RhcnQoMiwgJzAnKX1gO1xuICAgIGNvbnN0IHN1YiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLXN1Yic7XG4gICAgc3ViLnRleHRDb250ZW50ID0gYCR7dGhpcy5wbHVnaW4uZW50cmllc0Zvcih0aGlzLmNvcHlJZCkubGVuZ3RofSDkuKrlhaXlj6NgO1xuICAgIGlzbGFuZC5hcHBlbmQoZG90LCB0aW1lLCBzdWIpO1xuICAgIGlzbGFuZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xuICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICB9KTtcbiAgICB0aGlzLmJpbmRDb21wYWN0RHJhZyhpc2xhbmQpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaXNsYW5kKTtcbiAgICB0aGlzLmlzbGFuZEVsID0gaXNsYW5kO1xuICAgIHRoaXMua2luZCA9ICdpc2xhbmQnO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6LS06L656Ieq5Yqo5pi+6ZqQID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRFZGdlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICBpZiAodGhpcy5lZGdlRWw/LmlzQ29ubmVjdGVkKSB7XG4gICAgICBpZiAodGhpcy5raW5kID09PSBgZWRnZS0ke3NpZGV9YCkgcmV0dXJuO1xuICAgICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2VkZ2UnKTtcbiAgICB9XG4gICAgY29uc3QgZWRnZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGVkZ2UuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZWRnZSBiei1ob21lLWVkZ2UtLSR7c2lkZX1gO1xuICAgIGNvbnN0IHJhaWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByYWlsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcmFpbCc7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+j77yI5ouW5Yqo5o2i5b2i5oCB77yJJyk7XG4gICAgcmFpbC50aXRsZSA9ICflhaXlj6Mgwrcg5ouW5Yqo5o2i5b2i5oCBJztcbiAgICBjb25zdCBjYXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgY2FwLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtY2FwJztcbiAgICBzZXRJY29uKGNhcCwgJ2dyaXAtdmVydGljYWwnKTtcbiAgICByYWlsLmFwcGVuZENoaWxkKGNhcCk7XG4gICAgY29uc3QgcGFuZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBwYW5lbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXBhbmVsJztcbiAgICBlZGdlLmFwcGVuZChyYWlsLCBwYW5lbCk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlZGdlKTtcbiAgICB0aGlzLmVkZ2VFbCA9IGVkZ2U7XG5cbiAgICBjb25zdCBvcGVuID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIGlmIChlZGdlLmNsYXNzTGlzdC5jb250YWlucygnYnotaG9tZS1lZGdlLS1vcGVuJykpIHJldHVybjtcbiAgICAgIGVkZ2UuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XG4gICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1lZGdlJyk7XG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xuICAgICAgcGFuZWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICAgICAgdGhpcy5wYW5lbC5zZXRIb3N0KHNpZGUgPT09ICdsZWZ0JyA/ICdlZGdlLWxlZnQnIDogJ2VkZ2UtcmlnaHQnLCBLSU5EX05BTUVbc2lkZSA9PT0gJ2xlZnQnID8gJ2VkZ2UtbGVmdCcgOiAnZWRnZS1yaWdodCddKTtcbiAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgfTtcbiAgICBjb25zdCBzY2hlZHVsZUNsb3NlID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIHRoaXMuZWRnZUNsb3NlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBlZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZWRnZS0tb3BlbicpLCA2MjApO1xuICAgIH07XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWVudGVyJywgb3Blbik7XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5jbGlja0FsbG93ZWQoKSkgcmV0dXJuO1xuICAgICAgb3BlbigpO1xuICAgIH0pO1xuICAgIHRoaXMuYmluZENvbXBhY3REcmFnKHJhaWwpO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpKTtcbiAgICBwYW5lbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgZWRnZS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgdGhpcy5raW5kID0gYGVkZ2UtJHtzaWRlfWA7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5FZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IGVkZ2UgPSB0aGlzLmVkZ2VFbDtcbiAgICBpZiAoIWVkZ2UpIHJldHVybjtcbiAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgIGNvbnN0IHBhbmVsID0gZWRnZS5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lZGdlLXBhbmVsJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGlmICghcGFuZWwpIHJldHVybjtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XG4gICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICB9XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICB0aGlzLnBhbmVsLnNldEhvc3QodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0JywgS0lORF9OQU1FW3RoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCddKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWbvuagh+WFpeWPo++8iHJpYmJvbiAvIOeKtuaAgeagjyAvIOWPs+S4iuinku+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50UmliYm9uRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKCF0aGlzLnJpYmJvbkVsKSB7XG4gICAgICB0aGlzLnJpYmJvbkVsID0gdGhpcy5wbHVnaW4uYWRkUmliYm9uSWNvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4ge1xuICAgICAgICBpZiAoIXRoaXMuY2xpY2tBbGxvd2VkKCkpIHJldHVybjtcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcodGhpcy5yaWJib25FbCk7XG4gICAgfVxuICAgIHRoaXMua2luZCA9ICdyaWJib24nO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5wbHVnaW4uYWRkU3RhdHVzQmFySXRlbSgpO1xuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzYmFyJyk7XG4gICAgICBlbC5zZXRUZXh0KCflhaXlj6MnKTtcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPo++8iOaLluWKqOaNouW9ouaAge+8iSc7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuc3RhdHVzYmFyRWwgPSBlbDtcbiAgICAgIHRoaXMuYmluZENvbXBhY3REcmFnKGVsKTtcbiAgICB9XG4gICAgdGhpcy5raW5kID0gJ3N0YXR1c2Jhcic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBtb3VudEhlYWRlckVudHJ5KCk6IHZvaWQge1xuICAgIHRoaXMubWFya0FjdGl2ZSgpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIHRoaXMuaW5zdGFsbEhlYWRlckFjdGlvbigpO1xuICAgIHRoaXMua2luZCA9ICdoZWFkZXInO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyoqIOWcqOW9k+WJjea/gOa0u+eahOS4u+WMuuWfn+inhuWbvuWPs+S4iuinkuWKoOS4gOaemuaTjeS9nOWbvuagh++8iOS+p+agjyBsZWFmIOayoeacieWPr+ingemhteecie+8jOS4jeiDvemAieWug++8iSAqL1xuICBpbnN0YWxsSGVhZGVyQWN0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGxlYWYgPSB0aGlzLm1haW5MZWFmKCk7XG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7XG4gICAgICBhZGRBY3Rpb24/OiAoaWNvbjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBjYjogKGU6IE1vdXNlRXZlbnQpID0+IHZvaWQpID0+IEhUTUxFbGVtZW50O1xuICAgIH0gfCBudWxsO1xuICAgIGlmICghdmlldz8uYWRkQWN0aW9uIHx8IHRoaXMuaGVhZGVyVmlld3MuaGFzKHZpZXcpKSByZXR1cm47XG4gICAgdGhpcy5oZWFkZXJWaWV3cy5hZGQodmlldyk7XG4gICAgY29uc3QgZWwgPSB2aWV3LmFkZEFjdGlvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmNsaWNrQWxsb3dlZCgpKSByZXR1cm47XG4gICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH0pO1xuICAgIGlmIChlbCkge1xuICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zLnB1c2goZWwpO1xuICAgICAgdGhpcy5iaW5kQ29tcGFjdERyYWcoZWwpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiDkuLvljLrln5/mnIDov5HnmoQgbGVhZu+8m2FjdGl2ZUxlYWYg5Y+v6IO95piv5L6n5qCP5Lmm562+L+aQnOe0oumhte+8jOmhteecieWbvuagh+WcqOmCo+WEv+eci+S4jeingSAqL1xuICBwcml2YXRlIG1haW5MZWFmKCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuYWN0aXZlTGVhZjtcbiAgICBpZiAoYWN0aXZlICYmIHRoaXMuc2lkZU9mKGFjdGl2ZSkgPT09IG51bGwpIHJldHVybiBhY3RpdmU7XG4gICAgY29uc3Qgd3MgPSB0aGlzLmFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyB7XG4gICAgICByb290U3BsaXQ/OiB1bmtub3duO1xuICAgICAgZ2V0TW9zdFJlY2VudExlYWY/OiAocm9vdD86IHVua25vd24pID0+IFdvcmtzcGFjZUxlYWYgfCBudWxsO1xuICAgIH07XG4gICAgY29uc3QgcmVjZW50ID0gd3MuZ2V0TW9zdFJlY2VudExlYWY/Lih3cy5yb290U3BsaXQpO1xuICAgIGlmIChyZWNlbnQgJiYgdGhpcy5zaWRlT2YocmVjZW50KSA9PT0gbnVsbCkgcmV0dXJuIHJlY2VudDtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmdouadv+WKqOS9nCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDngrnlhaXlj6PvvJrmiafooYzlkb3ku6QgLyDlm57osIPvvJvmta7nqpflvaLmgIHkuIvorqnkvY0gKi9cbiAgcnVuRW50cnkoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgaWYgKGVudHJ5LnRhcmdldCkge1xuICAgICAgdGhpcy5kaXNtaXNzRm9yTmF2aWdhdGlvbigpO1xuICAgICAgdm9pZCB0aGlzLnBsdWdpbi5ydW5FbnRyeShlbnRyeSwgdGhpcy5jb3B5SWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsZXQgb2sgPSBmYWxzZTtcbiAgICB0cnkge1xuICAgICAgaWYgKGVudHJ5LnJ1bikge1xuICAgICAgICB2b2lkIGVudHJ5LnJ1bigpO1xuICAgICAgICBvayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKGVudHJ5LmNvbW1hbmQpIHtcbiAgICAgICAgb2sgPSB0aGlzLmFwcC5jb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoZW50cnkuY29tbWFuZCkgIT09IGZhbHNlO1xuICAgICAgfVxuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDlhaXlj6PmiafooYzlpLHotKUnLCBlbnRyeS5pZCwgZSk7XG4gICAgfVxuICAgIGlmICghb2spIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3mmoLml7bkuI3lj6/nlKhgKTtcbiAgICB0aGlzLmRpc21pc3NGb3JOYXZpZ2F0aW9uKCk7XG4gIH1cblxuICAvKiog5omT5byA5YaF5a655ZCO6K6p5Ye65L2N572u77ya5rWu56qXL+i0tOi+ueaUtui1t++8m+S+p+agj+mhteOAgeagh+etvumhteeVmeedgO+8jOWGheWuueWcqOaWsOagh+etvumHjOaJk+W8gCAqL1xuICBwcml2YXRlIGRpc21pc3NGb3JOYXZpZ2F0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0JykgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICBlbHNlIGlmIChvd25lciA9PT0gJ2VkZ2UtbGVmdCcgfHwgb3duZXIgPT09ICdlZGdlLXJpZ2h0Jykge1xuICAgICAgdGhpcy5lZGdlRWw/LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgIH1cbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW9ouaAgeWIh+aNoiAvIOa4heeQhiA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDlhbPmjonmiYDmnInnlLHmnKzmj5Lku7bliJvlu7rnmoTljp/nlJ/pobXvvIjov4Hnp7vliLDnvKnnlaXlvaLmgIHml7blhYjmlLbotbDvvIzpgb/lhY3nlZnkuIvnqbrmoIfnrb7vvIkgKi9cbiAgcHJpdmF0ZSBkZXRhY2hBbGxMZWF2ZXMoZXhjZXB0PzogV29ya3NwYWNlTGVhZik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKHRoaXMudmlld1R5cGUpIGFzIFdvcmtzcGFjZUxlYWZbXSkge1xuICAgICAgaWYgKGxlYWYgPT09IGV4Y2VwdCkgY29udGludWU7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGlkZVBhbmVsKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IHNoZWxmID0gdGhpcy5lbnN1cmVTaGVsZigpO1xuICAgIHNoZWxmLmFwcGVuZENoaWxkKHJvb3QpO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnN1cmVTaGVsZigpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMuc2hlbGY/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5zaGVsZjtcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGVsLmNsYXNzTmFtZSA9ICdiei1ob21lLXNoZWxmJztcbiAgICBlbC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZWwpO1xuICAgIHRoaXMuc2hlbGYgPSBlbDtcbiAgICByZXR1cm4gZWw7XG4gIH1cblxuICBwcml2YXRlIGNsZWFyUGVyaXBoZXJhbCguLi5raW5kczogQXJyYXk8J2JvdHRvbScgfCAnaXNsYW5kJyB8ICdlZGdlJyB8ICdyaWJib24nIHwgJ3N0YXR1c2JhcicgfCAnaGVhZGVyJz4pOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGtpbmQgb2Yga2luZHMpIHtcbiAgICAgIGlmIChraW5kID09PSAnYm90dG9tJyAmJiB0aGlzLmJvdHRvbUVsKSB7XG4gICAgICAgIHRoaXMuYm90dG9tRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuYm90dG9tRWwgPSBudWxsO1xuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJyAmJiB0aGlzLmlzbGFuZEVsKSB7XG4gICAgICAgIHRoaXMuaXNsYW5kRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuaXNsYW5kRWwgPSBudWxsO1xuICAgICAgfSBlbHNlIGlmIChraW5kID09PSAnZWRnZScgJiYgdGhpcy5lZGdlRWwpIHtcbiAgICAgICAgdGhpcy5lZGdlRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuZWRnZUVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicgJiYgdGhpcy5yaWJib25FbCkge1xuICAgICAgICB0aGlzLnJpYmJvbkVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLnJpYmJvbkVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3N0YXR1c2JhcicgJiYgdGhpcy5zdGF0dXNiYXJFbCkge1xuICAgICAgICB0aGlzLnN0YXR1c2JhckVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLnN0YXR1c2JhckVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIHtcbiAgICAgICAgZm9yIChjb25zdCBlbCBvZiB0aGlzLmhlYWRlckFjdGlvbnMpIGVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmhlYWRlckFjdGlvbnMgPSBbXTtcbiAgICAgICAgdGhpcy5oZWFkZXJWaWV3cy5jbGVhcigpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8qKiDpnaLmnb/moLnlvZPliY3mjILlnKjlk6rnp43lrr/kuLvph4wgKi9cbiAgcHJpdmF0ZSBvd25lck9mKHJvb3Q6IEhUTUxFbGVtZW50KTogSG9zdEtpbmQgfCBudWxsIHtcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm4gJ2Zsb2F0JztcbiAgICBpZiAocm9vdC5jbG9zZXN0KCcuYnotaG9tZS1lZGdlJykpIHtcbiAgICAgIHJldHVybiAodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyAnZWRnZS1yaWdodCcgOiAnZWRnZS1sZWZ0JykgYXMgSG9zdEtpbmQ7XG4gICAgfVxuICAgIGNvbnN0IGxlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIGlmIChsZWFmKSByZXR1cm4gdGhpcy5zaWRlT2YobGVhZikgPz8gJ3RhYic7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICBwcml2YXRlIGhvc3RMZWFmKHJvb3Q6IEhUTUxFbGVtZW50KTogV29ya3NwYWNlTGVhZiB8IG51bGwge1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKHRoaXMudmlld1R5cGUpIGFzIFdvcmtzcGFjZUxlYWZbXSkge1xuICAgICAgY29uc3QgdmlldyA9IGxlYWYudmlldyBhcyB1bmtub3duIGFzIHsgY29udGVudEVsPzogSFRNTEVsZW1lbnQgfTtcbiAgICAgIGlmICh2aWV3Py5jb250ZW50RWw/LmNvbnRhaW5zKHJvb3QpKSByZXR1cm4gbGVhZjtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSBFU0MgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBwcml2YXRlIGluc3RhbGxFc2MoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xuICAgIHRoaXMuZXNjSGFuZGxlciA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB7XG4gICAgICBpZiAoZS5rZXkgIT09ICdFc2NhcGUnKSByZXR1cm47XG4gICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgICAgLy8g5pyJ5qih5oCB5qGG5byA552A77yI5a6J6KOF56qXIC8g5Yir55qE5o+S5Lu255qE5byV5a+856qX77yJ5pe277yMRXNjIOW9kuWug++8jOWIq+mhuuW4puaKiumdouadv+S5n+WFs+S6hlxuICAgICAgaWYgKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5tb2RhbC1jb250YWluZXInKSkgcmV0dXJuO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH07XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuZXNjSGFuZGxlciwgdHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIHJlbW92ZUVzYygpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZXNjSGFuZGxlcikgcmV0dXJuO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xuICAgIHRoaXMuZXNjSGFuZGxlciA9IG51bGw7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmi5bliqjvvIjmqKrmnaAg4oaSIOiQveeCuSDihpIg5pCs5a6277yJID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqXG4gICAqIOWOn+eUn+agh+etvuWktOS5n+W9k+aLluWKqOaJi+afhO+8mumdouadv+WPmOaIkOagh+etvuWQju+8jOeUqOaIt+esrOS4gOWPjeW6lOaYr+aLluagh+etvuacrOi6q++8jFxuICAgKiDkuI3mmK/mi5bph4zpnaLpgqPmnaEgMTJweCDnu4bmnaDjgILmi5bmoIfnrb7lpLTml7bmjqXnrqHmiJDlvaLmgIHov4Hnp7vvvIzlubbmjKHmjonljp/nlJ/moIfnrb7mi5bmi73jgIJcbiAgICovXG4gIHByaXZhdGUgYmluZFRhYkhlYWRlcihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgdGFiSGVhZGVyRWw/OiBIVE1MRWxlbWVudCB9KS50YWJIZWFkZXJFbDtcbiAgICBpZiAoIWVsIHx8IGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPT09ICcxJykgcmV0dXJuO1xuICAgIGVsLmRhdGFzZXQuYnpEcmFnQm91bmQgPSAnMSc7XG4gICAgZWwuc2V0QXR0cmlidXRlKCd0aXRsZScsICfmi5bliqjmoIfnrb7mjaLlvaLmgIEnKTtcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICAgIGNvbnN0IHRhcmdldCA9IGUudGFyZ2V0IGFzIEVsZW1lbnQ7XG4gICAgICBpZiAodGFyZ2V0LmNsb3Nlc3QoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1pbm5lci1jbG9zZS1idXR0b24nKSkgcmV0dXJuO1xuICAgICAgdGhpcy5iZWdpbkRyYWcoZSwgdHJ1ZSk7XG4gICAgfSwgdHJ1ZSk7XG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignZHJhZ3N0YXJ0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgfSwgdHJ1ZSk7XG4gIH1cblxuICAvKiog57yp55Wl5b2i5oCB77ya5pW05Liq5YWl5Y+j6YO96IO95ouW77yM54K55LiA5LiL5LuN5piv5Y6f5p2l55qE5bGV5byAL+aJk+W8gOihjOS4uiAqL1xuICBwcml2YXRlIGJpbmRDb21wYWN0RHJhZyhlbDogSFRNTEVsZW1lbnQgfCBudWxsIHwgdW5kZWZpbmVkKTogdm9pZCB7XG4gICAgaWYgKCFlbCB8fCBlbC5kYXRhc2V0LmJ6Q29tcGFjdERyYWcgPT09ICcxJykgcmV0dXJuO1xuICAgIGVsLmRhdGFzZXQuYnpDb21wYWN0RHJhZyA9ICcxJztcbiAgICBlbC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWRyYWdnYWJsZScpO1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xuICAgICAgdGhpcy5iZWdpbkRyYWcoZSwgZmFsc2UsIHRydWUpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIOaLluWujOe8qeeVpeW9ouaAgeWQju+8jOa1j+iniOWZqOi/mOS8muihpeS4gOS4qiBjbGlja++8m+i/meS4queql+WPo+WGheWQnuaOiSAqL1xuICBwcml2YXRlIGNsaWNrQWxsb3dlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gRGF0ZS5ub3coKSA+PSB0aGlzLnN1cHByZXNzQ2xpY2tVbnRpbDtcbiAgfVxuXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIGlmIChyb290LmRhdGFzZXQuYnpSYWlzZUJvdW5kICE9PSAnMScpIHtcbiAgICAgIHJvb3QuZGF0YXNldC5ielJhaXNlQm91bmQgPSAnMSc7XG4gICAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICAgICAgdGhpcy5yYWlzZUZsb2F0KCk7XG4gICAgICB9LCB0cnVlKTtcbiAgICB9XG4gICAgY29uc3QgZ3JpcCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWdyaXAnKTtcbiAgICBpZiAoIWdyaXAgfHwgZ3JpcC5kYXRhc2V0LmJ6Qm91bmQgPT09ICcxJykgcmV0dXJuO1xuICAgIGdyaXAuZGF0YXNldC5iekJvdW5kID0gJzEnO1xuICAgIGdyaXAuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4gdGhpcy5iZWdpbkRyYWcoZSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBiZWdpbkRyYWcoZTogUG9pbnRlckV2ZW50LCBmcm9tVGFiSGVhZGVyID0gZmFsc2UsIGZyb21Db21wYWN0ID0gZmFsc2UpOiB2b2lkIHtcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICAvLyDmoIfnrb7lpLTov5jopoHotJ/otKPjgIzngrnlh7vmv4DmtLvjgI3jgIHnvKnnlaXlvaLmgIHov5jopoHotJ/otKPjgIzngrnlh7vlsZXlvIDjgI3vvIxwb2ludGVyZG93biDkuI3og73mi6ZcbiAgICBpZiAoIWZyb21UYWJIZWFkZXIgJiYgIWZyb21Db21wYWN0KSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIH1cbiAgICBjb25zdCBncmlwID0gZnJvbVRhYkhlYWRlciB8fCBmcm9tQ29tcGFjdFxuICAgICAgPyBudWxsXG4gICAgICA6IChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCcuYnpobS1ncmlwJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHRyeSB7XG4gICAgICBncmlwPy5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xuICAgIH1cbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhZnJvbUNvbXBhY3QgJiYgISFyb290LmNsb3Nlc3QoJy5iei1ob21lLWZsb2F0LWxheWVyJyk7XG4gICAgdGhpcy5kcmFnID0ge1xuICAgICAgcG9pbnRlcklkOiBlLnBvaW50ZXJJZCxcbiAgICAgIHN0YXJ0WDogZS5jbGllbnRYLFxuICAgICAgc3RhcnRZOiBlLmNsaWVudFksXG4gICAgICBvcmlnaW46IHsgeDogcmVjdC5sZWZ0LCB5OiByZWN0LnRvcCB9LFxuICAgICAgbW92ZWQ6IGZhbHNlLFxuICAgICAgZnJvbUZsb2F0LFxuICAgICAgZnJvbUNvbXBhY3QsXG4gICAgICByb290LFxuICAgIH07XG4gICAgaWYgKGZyb21GbG9hdCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChyZWN0LmxlZnQpfXB4YDtcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChyZWN0LnRvcCl9cHhgO1xuICAgIH0gZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgfVxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5vbkRyYWdNb3ZlKGV2KTtcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EcmFnTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICBpZiAoIXN0KSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBzdC5zdGFydFg7XG4gICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSBzdC5zdGFydFk7XG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmFicyhkeCkgKyBNYXRoLmFicyhkeSkgPCA0KSByZXR1cm47XG4gICAgc3QubW92ZWQgPSB0cnVlO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XG4gICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcbiAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB7IHgsIHkgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hvd0dob3N0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xuICAgIGlmICghc3QpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgaWYgKCFzdC5tb3ZlZCkgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcbiAgICBpZiAoc3QuZnJvbUNvbXBhY3QpIHRoaXMuc3VwcHJlc3NDbGlja1VudGlsID0gRGF0ZS5ub3coKSArIDM1MDtcbiAgICBpZiAoIXpvbmUgfHwgem9uZS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICBpZiAoIXN0LmZyb21GbG9hdCkgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIGVsc2UgdGhpcy5wZXJzaXN0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xuICB9XG5cbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMieWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gcjtcbiAgICB9O1xuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XG5cbiAgICBjb25zdCBzdGF0dXMgPSByZWN0T2YocSgnLnN0YXR1cy1iYXInKSk7XG4gICAgaWYgKHdpdGhpbihzdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzYmFyJywgcmVjdDogc3RhdHVzISB9O1xuXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcblxuICAgIGNvbnN0IGxlZnQgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKTtcbiAgICBjb25zdCByaWdodCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKTtcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhbGVmdCAmJiBsZWZ0LndpZHRoID4gNDA7XG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFyaWdodCAmJiByaWdodC53aWR0aCA+IDQwO1xuXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XG4gICAgaWYgKHggPj0gd2luZG93LmlubmVyV2lkdGggLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xuXG4gICAgY29uc3QgcmliYm9uID0gcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpO1xuICAgIGlmICh3aXRoaW4ocmliYm9uKSAmJiByaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IHJpYmJvbiEgfTtcblxuICAgIGlmICh3aXRoaW4obGVmdCkgJiYgbGVmdCEud2lkdGggPiA0MCkgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBsZWZ0ISB9O1xuICAgIGlmICh3aXRoaW4ocmlnaHQpICYmIHJpZ2h0IS53aWR0aCA+IDQwKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiByaWdodCEgfTtcblxuICAgIGNvbnN0IHRhYmJhciA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcbiAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4odGFiYmFyKSkge1xuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XG4gICAgICBpZiAodGFiYmFyICYmIHggPj0gdGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogdGFiYmFyIH07XG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogdGFiYmFyID8/IHVuZGVmaW5lZCB9O1xuICAgIH1cblxuICAgIGlmICh5ID49IHdpbmRvdy5pbm5lckhlaWdodCAtIDcyKSByZXR1cm4geyBraW5kOiAnYm90dG9tJyB9O1xuXG4gICAgcmV0dXJuIHsga2luZDogJ2Zsb2F0JyB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRab25lKHpvbmU6IERyb3Bab25lIHwgbnVsbCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xuICAgIHRoaXMuem9uZSA9IHpvbmU7XG4gICAgaWYgKCF6b25lKSByZXR1cm47XG4gICAgaWYgKHpvbmUucmVjdCkge1xuICAgICAgY29uc3QgZWwgPSB0aGlzLnpvbmVFbGVtZW50KHpvbmUua2luZCk7XG4gICAgICBlbD8uY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcm9wLXRhcmdldCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICBsZXQgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmICghaGludCkge1xuICAgICAgICBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGhpbnQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1oaW50JztcbiAgICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcbiAgICAgIH1cbiAgICAgIGhpbnQudGV4dENvbnRlbnQgPSBLSU5EX05BTUVbem9uZS5raW5kXTtcbiAgICAgIGhpbnQuZGF0YXNldC5lZGdlID0gem9uZS5raW5kO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICAgIH1cbiAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcbiAgfVxuXG4gIHByaXZhdGUgcG9zaXRpb25IaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoIWhpbnQgfHwgaGludC5zdHlsZS5kaXNwbGF5ID09PSAnbm9uZScpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIGlmICghem9uZSkgcmV0dXJuO1xuICAgIGlmICh6b25lLmtpbmQgPT09ICdib3R0b20nKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7d2luZG93LmlubmVySGVpZ2h0IC0gMTIwfXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnaXNsYW5kJykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICcxOHB4JztcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt4fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7eSAtIDM2fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAwKSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB6b25lRWxlbWVudChraW5kOiBIb3N0S2luZCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0Jyk7XG4gICAgICBjYXNlICdyaWdodCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpO1xuICAgICAgY2FzZSAndGFiJzogcmV0dXJuIHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJvb3QgLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpID8/IHEoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKTtcbiAgICAgIGNhc2UgJ3JpYmJvbic6IHJldHVybiBxKCcud29ya3NwYWNlLXJpYmJvbi5tb2QtbGVmdCcpO1xuICAgICAgY2FzZSAnc3RhdHVzYmFyJzogcmV0dXJuIHEoJy5zdGF0dXMtYmFyJyk7XG4gICAgICBjYXNlICdoZWFkZXInOiByZXR1cm4gcSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykgPz8gcSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpO1xuICAgICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclpvbmUoKTogdm9pZCB7XG4gICAgdGhpcy56b25lID0gbnVsbDtcbiAgICBmb3IgKGNvbnN0IGVsIG9mIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5iei1ob21lLWRyb3AtdGFyZ2V0JykpIHtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcbiAgICB9XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoaGludCkge1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzAnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2hvd0dob3N0KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmdob3N0KSB7XG4gICAgICBjb25zdCBnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBnLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QnO1xuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LWljJztcbiAgICAgIHNldEljb24oaWMsICdsYXlvdXQtZ3JpZCcpO1xuICAgICAgY29uc3QgdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC10aXRsZSc7XG4gICAgICB0LnRleHRDb250ZW50ID0gJ+WFpeWPoyc7XG4gICAgICBnLmFwcGVuZChpYywgdCk7XG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGcpO1xuICAgICAgdGhpcy5naG9zdCA9IGc7XG4gICAgfVxuICAgIHRoaXMuZ2hvc3Quc3R5bGUubGVmdCA9IGAke3ggKyAxNH1weGA7XG4gICAgdGhpcy5naG9zdC5zdHlsZS50b3AgPSBgJHt5ICsgMTR9cHhgO1xuICAgIHRoaXMuZ2hvc3Quc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJHaG9zdCgpOiB2b2lkIHtcbiAgICB0aGlzLmdob3N0Py5yZW1vdmUoKTtcbiAgICB0aGlzLmdob3N0ID0gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi/geenuyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDlj7PmoI/kuIvmi4kgLyDlj7PplK7oj5zljZXnlKjvvJrlhazlvIDnmoTlvaLmgIHov4Hnp7vlhaXlj6MgKi9cbiAgcGxhY2Uoa2luZDogSG9zdEtpbmQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAvLyDnp7vliqjnq6/msqHmnIkgcmliYm9uL+eKtuaAgeagj+etieWOn+eUn+Wuv+S4u++8jOWRveS7pOihjOWIh+i/h+WOu+S8muWDj+mdouadv+a2iOWkse+8m+iQveWIsOa1rueql1xuICAgIGlmIChQbGF0Zm9ybS5pc01vYmlsZSAmJiAhWydmbG9hdCcsICdsZWZ0JywgJ3JpZ2h0JywgJ3RhYiddLmluY2x1ZGVzKGtpbmQpKSBraW5kID0gJ2Zsb2F0JztcbiAgICByZXR1cm4gdGhpcy5taWdyYXRlKGtpbmQpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBtaWdyYXRlKGtpbmQ6IEhvc3RLaW5kKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgLy8g57yp55Wl5b2i5oCB77yI6LS06L65L+W6leagjy/lspvvvInmsqHmnInlj6/op4HpnaLmnb/vvIxyb290IOWPr+iDvei/mOS4jeWtmOWcqO+8m+WFiOmAoOWHuuadpeWGjeaQrFxuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG9sZExlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6XG4gICAgICBjYXNlICdyaWdodCc6XG4gICAgICAgIGF3YWl0IHRoaXMub3BlblNpZGUoa2luZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAndGFiJzpcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnYm90dG9tJzpcbiAgICAgICAgdGhpcy5tb3VudEJvdHRvbSgpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XG4gICAgICAgIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdyaWJib24nOlxuICAgICAgICB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgICB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdoZWFkZXInOlxuICAgICAgICB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH1cbiAgICAvLyDlhoXlrrnlt7Lnu4/mjILliLDmlrDlrr/kuLvlkI7lho3lhbPml6fnmoTljp/nlJ/pobXvvJpvbkNsb3NlIOmHjCBjb250YWlucyhyb290KSDkuLrlgYfvvIxcbiAgICAvLyDkuI3kvJrmiorliJrmkKzotbDnmoTpnaLmnb/lj4jmlLblm57lr4TlrZjmir3lsYnjgIJcbiAgICBjb25zdCBub3dMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAob2xkTGVhZiAmJiBvbGRMZWFmICE9PSBub3dMZWFmKSBvbGRMZWFmLmRldGFjaCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcywgZmxvYXRTaXplOiB0aGlzLmZsb2F0U2l6ZSB9O1xuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCBkYXRhKTtcbiAgICB9LCAyNTApO1xuICB9XG5cbiAgLyoqIOWIhyB0YWIg5pe25oqK44CM5Y+z5LiK6KeS5Zu+5qCH44CN6KGl5Yiw5paw55qE5r+A5rS76KeG5Zu+ICovXG4gIG9uQWN0aXZlTGVhZkNoYW5nZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5raW5kID09PSAnaGVhZGVyJykgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gIH1cblxuICAvKiog5Yig6Zmk5pW05Lu95Ymv5pys77ya5YWI5YWz5o6J5a6D6Ieq5bex55qE5Y6f55Sf6aG177yM5YaN5pGY5a6/5Li7ICovXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgIH1cbiAgICB0aGlzLmRpc3Bvc2UoKTtcbiAgfVxuXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlcj8uZGlzY29ubmVjdCgpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XG4gICAgdGhpcy5jbGVhckdob3N0KCk7XG4gICAgdGhpcy5jbGVhclpvbmUoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5mbG9hdExheWVyPy5yZW1vdmUoKTtcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBudWxsO1xuICAgIHRoaXMuc2hlbGY/LnJlbW92ZSgpO1xuICAgIHRoaXMuc2hlbGYgPSBudWxsO1xuICAgIHRoaXMucGFuZWwuZGVzdHJveSgpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDpppbpobXnmoTljp/nlJ/op4blm77vvIjkvqfmoI/pobUgLyDmoIfnrb7pobXlrr/kuLvnmoTovb3kvZPvvInjgIJcbiAqIOinhuWbvuacrOi6q+S4jea4suafk+WGheWuue+8muWGheWuueague+8iC5iei1ob21lLWhvc3TvvInnlLHlrr/kuLvnrqHnkIblmajmkKzov5vmnaXvvIzop4blm77lj6rmj5DkvpvlrrnlmajjgIJcbiAqXG4gKiDmr4/kuKrpnaLmnb/lia/mnKzkuIDkuKrni6znq4vnmoQgdmlldyB0eXBl77yM6L+Z5qC35aSa5Lu96Z2i5p2/5Y+v5Lul5ZCM5pe25YGc5Zyo5L6n5qCPL+agh+etvumhtemHjO+8jFxuICogZGV0YWNoIOaXtuS5n+WPquWKqOiHquW3semCo+S4gOS7veOAglxuICovXG5pbXBvcnQgeyBJdGVtVmlldywgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgSG9zdE1hbmFnZXIgfSBmcm9tICcuL2hvc3QnO1xuXG5leHBvcnQgY29uc3QgSE9NRV9WSUVXX1BSRUZJWCA9ICdiei1ob21lLXZpZXcnO1xuLyoqIOS4u+WJr+acrOayv+eUqOaXpyB2aWV3IHR5cGXvvIzljYfnuqflkI7kvqfmoI/ph4zljp/mnInnmoTlhaXlj6PpobXkuI3kvJrlj5jmiJDnqbrop4blm74gKi9cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfVFlQRSA9IEhPTUVfVklFV19QUkVGSVg7XG5cbmV4cG9ydCBmdW5jdGlvbiBob21lVmlld1R5cGUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gY29weUlkID09PSAnbWFpbicgPyBIT01FX1ZJRVdfVFlQRSA6IGAke0hPTUVfVklFV19QUkVGSVh9LSR7Y29weUlkfWA7XG59XG5cbmV4cG9ydCBjbGFzcyBIb21lVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBIb3N0TWFuYWdlcjtcbiAgcHJpdmF0ZSB2aWV3VHlwZTogc3RyaW5nO1xuICBwcml2YXRlIHRpdGxlT2Y6ICgpID0+IHN0cmluZztcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBtYW5hZ2VyOiBIb3N0TWFuYWdlciwgdmlld1R5cGU6IHN0cmluZywgdGl0bGVPZjogKCkgPT4gc3RyaW5nKSB7XG4gICAgc3VwZXIobGVhZik7XG4gICAgdGhpcy5tYW5hZ2VyID0gbWFuYWdlcjtcbiAgICB0aGlzLnZpZXdUeXBlID0gdmlld1R5cGU7XG4gICAgdGhpcy50aXRsZU9mID0gdGl0bGVPZjtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMudmlld1R5cGU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnRpdGxlT2YoKTtcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xheW91dC1ncmlkJztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS12aWV3LWNvbnRlbnQnKTtcbiAgICB0aGlzLm1hbmFnZXIuYXR0YWNoVG9WaWV3KHRoaXMpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1hbmFnZXIuZGV0YWNoRnJvbVZpZXcodGhpcyk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOiuvue9rumhte+8mumdouadv+WJr+acrOOAgeWFpeWPo+a4heWNleOAgeaJi+WKqOWGheWuueWFpeWPo+S4juiEmuacrOW8gOWFs+OAglxuICpcbiAqIOW9ouaAgeWIh+aNouS4jeeUqOiuvue9rumhteKAlOKAlOaLluWKqOaoquadoOWwseaYr+S4u+i3r+W+hO+8jOWRveS7pOmdouadv+WPpuacieebtOi+vumhueOAglxuICog5q+P5Lu95Ymv5pys5pyJ6Ieq5bex55qE5YWl5Y+j5pi+6ZqQ77yb6K6+572u6aG15Y+q566h44CM5ZOq5Lu95Ymv5pys5pi+56S65ZOq5Lqb5YWl5Y+j44CN5ZKM44CM5Yig6Zmk5omL5Yqo5YWl5Y+j44CN44CCXG4gKi9cbmltcG9ydCB7IEFwcCwgTW9kYWwsIFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcsIHR5cGUgVGV4dENvbXBvbmVudCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgQ09NUEFOSU9OUyB9IGZyb20gJy4vY29tcGFuaW9ucyc7XG5pbXBvcnQgeyBLSU5EX05BTUUsIHR5cGUgSG9zdEtpbmQgfSBmcm9tICcuL2hvc3QvaG9zdCc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcbmltcG9ydCB7IEFkZEVudHJ5TW9kYWwgfSBmcm9tICcuL2FkZC1lbnRyeS1tb2RhbCc7XG5pbXBvcnQgeyBDb3B5RW50cmllc01vZGFsIH0gZnJvbSAnLi9jb3B5LWVudHJpZXMtbW9kYWwnO1xuaW1wb3J0IHsgQ29uZmlybU1vZGFsIH0gZnJvbSAnLi9jb25maXJtLW1vZGFsJztcblxuZXhwb3J0IGNsYXNzIEJ6SG9tZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcblxuICBjb25zdHJ1Y3RvcihwbHVnaW46IEJ6SG9tZVBsdWdpbikge1xuICAgIHN1cGVyKHBsdWdpbi5hcHAsIHBsdWdpbik7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGFpbmVyRWwgfSA9IHRoaXM7XG4gICAgY29udGFpbmVyRWwuZW1wdHkoKTtcbiAgICBjb250YWluZXJFbC5hZGRDbGFzcygnYnotaG9tZS1zZXR0aW5ncycpO1xuXG4gICAgdGhpcy5yZW5kZXJDb3BpZXMoY29udGFpbmVyRWwpO1xuICAgIHRoaXMucmVuZGVyRW50cmllcyhjb250YWluZXJFbCk7XG4gICAgdGhpcy5yZW5kZXJNaXNjKGNvbnRhaW5lckVsKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g6Z2i5p2/5Ymv5pysIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIHJlbmRlckNvcGllcyhjb250YWluZXJFbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICfpnaLmnb/lia/mnKwnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+avj+S4quWJr+acrOaYr+S4gOS7veeLrOeri+mdouadv++8muWPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym++8jCdcbiAgICAgICAgKyAn5ZCE6Ieq5pi+56S65LiN5ZCM55qE5YWl5Y+j44CC6Z2i5p2/5qCH6aKY5qCP55qE5aSN5Yi26ZKu5Lmf6IO955u05o6l5aSN5Yi25b2T5YmN5Ymv5pys44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtZGVzYycsXG4gICAgfSk7XG5cbiAgICBjb25zdCBsaXN0ID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1zZXR0aW5ncy1saXN0JyB9KTtcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMucGx1Z2luLmNvcGllcy52YWx1ZXMoKSkge1xuICAgICAgY29uc3QgY29weSA9IHJ0LmRhdGE7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGNvbnN0IHZpc2libGUgPSBhbGwuZmlsdGVyKChlKSA9PiAhdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4oY29weS5pZCwgZS5pZCkpLmxlbmd0aDtcbiAgICAgIGNvbnN0IGtpbmQgPSAoY29weS5raW5kID09PSAnZG9jaycgPyAnYm90dG9tJyA6IGNvcHkua2luZCA9PT0gJ3N0YXR1cycgPyAnc3RhdHVzYmFyJyA6IGNvcHkua2luZCkgYXMgSG9zdEtpbmQ7XG4gICAgICBjb25zdCBmb3JtTmFtZSA9IEtJTkRfTkFNRVtraW5kXSB8fCAn5rWu56qXJztcbiAgICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKGxpc3QpXG4gICAgICAgIC5zZXROYW1lKGNvcHkubmFtZSArIChjb3B5LmlkID09PSB0aGlzLnBsdWdpbi5hY3RpdmVJZCA/ICfvvIjlvZPliY3vvIknIDogJycpKVxuICAgICAgICAuc2V0RGVzYyhg5b2T5YmN5b2i5oCB77yaJHtmb3JtTmFtZX0gwrcg5pi+56S6ICR7dmlzaWJsZX0gLyAke2FsbC5sZW5ndGh9IOS4quWFpeWPo2ApO1xuXG4gICAgICByb3cuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAuc2V0QnV0dG9uVGV4dCgn5omT5byAJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gcnQuaG9zdC5vcGVuKCkpKTtcbiAgICAgIHJvdy5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCflhaXlj6MnKVxuICAgICAgICAuc2V0VG9vbHRpcCgn5Yu+6YCJ6L+Z5Lu95Ymv5pys5pi+56S65ZOq5Lqb5YWl5Y+jJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gbmV3IENvcHlFbnRyaWVzTW9kYWwodGhpcy5hcHAsIHRoaXMucGx1Z2luLCBjb3B5LmlkLCAoKSA9PiB0aGlzLmRpc3BsYXkoKSkub3BlbigpKSk7XG4gICAgICByb3cuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAuc2V0QnV0dG9uVGV4dCgn6YeN5ZG95ZCNJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gbmV3IFJlbmFtZUNvcHlNb2RhbCh0aGlzLmFwcCwgY29weS5uYW1lLCAobmFtZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlOYW1lKGNvcHkuaWQsIG5hbWUpO1xuICAgICAgICAgIHRoaXMuZGlzcGxheSgpO1xuICAgICAgICB9KS5vcGVuKCkpKTtcbiAgICAgIHJvdy5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCfliKDpmaQnKVxuICAgICAgICAuc2V0V2FybmluZygpXG4gICAgICAgIC5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBuZXcgQ29uZmlybU1vZGFsKHRoaXMuYXBwLCB7XG4gICAgICAgICAgICB0aXRsZTogJ+WIoOmZpOmdouadv+WJr+acrCcsXG4gICAgICAgICAgICBib2R5OiBg44CMJHtjb3B5Lm5hbWV944CN55qE5YGc6Z2g5b2i5oCB5ZKM5YWl5Y+j6YCJ5oup5Lya5LiA6LW35Yig6Zmk77yb5omL5Yqo5re75Yqg55qE5YWl5Y+j5LuN5Zyo77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCYCxcbiAgICAgICAgICAgIGN0YTogJ+WIoOmZpCcsXG4gICAgICAgICAgICBkYW5nZXI6IHRydWUsXG4gICAgICAgICAgICBvbkNvbmZpcm06ICgpID0+IHtcbiAgICAgICAgICAgICAgdGhpcy5wbHVnaW4uZGVsZXRlQ29weShjb3B5LmlkKTtcbiAgICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSkpO1xuICAgIH1cblxuICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgLnNldE5hbWUoJ+aWsOW7uuepuueZvemdouadvycpXG4gICAgICAuc2V0RGVzYygn6buY6K6k5pi+56S65YWo6YOo5YWl5Y+j77yM5omT5byA5Li65rWu56qX77yb5LmL5ZCO5Y+v5Lul5Y2V54us5Yu+6YCJ5a6D6Ieq5bex55qE5YWl5Y+j44CCJylcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCfmlrDlu7onKVxuICAgICAgICAuc2V0Q3RhKClcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLmNyZWF0ZUNvcHkoKTtcbiAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgfSkpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhaXlj6PmuIXljZUgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgcmVuZGVyRW50cmllcyhjb250YWluZXJFbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICflhaXlj6MnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+WGhee9ruOAjOivu+S5piAvIOWkjeS5oCAvIOiusOi0puacrOOAjeS4ieS4qumFjeWll+aPkuS7tuWFpeWPo++8m+WFtuS9meadpeiHquW3suijheaPkuS7tueahOOAjOaJk+W8gOOAjeexu+WRveS7pOOAgSdcbiAgICAgICAgKyAn5omL5Yqo5re75Yqg55qE56yU6K6wIC8g5paH5Lu2IC8g6ZO+5o6lIC8g6ISa5pys77yM5Lul5Y+K5Yir55qE5o+S5Lu255SoIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKSDms6jlhoznmoTpobnjgIInLFxuICAgICAgY2xzOiAnYnotaG9tZS1zZXR0aW5ncy1kZXNjJyxcbiAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgLnNldE5hbWUoJ+aJq+aPj+S4jua3u+WKoCcpXG4gICAgICAuc2V0RGVzYygn5ZCv55So5paw5o+S5Lu25ZCO6KGl5omr77yb5paH5Lu25Lmf5Y+v5Lul5LuO5paH5Lu25YiX6KGo5Y+z6ZSu44CM5re75Yqg5YiwIGJ6IGhvbWXjgI3jgIInKVxuICAgICAgLmFkZEJ1dHRvbigoYnRuKSA9PiBidG5cbiAgICAgICAgLnNldEJ1dHRvblRleHQoJ+mHjeaWsOaJq+aPjycpXG4gICAgICAgIC5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBjb25zdCBuID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICAgICAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcbiAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICBidG4uc2V0QnV0dG9uVGV4dChuID4gMCA/IGDmlrDlop4gJHtufSDkuKpgIDogJ+ayoeacieaWsOWinicpO1xuICAgICAgICB9KSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCfmt7vliqDlhoXlrrnlhaXlj6MnKVxuICAgICAgICAuc2V0Q3RhKClcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gbmV3IEFkZEVudHJ5TW9kYWwodGhpcy5hcHAsIHRoaXMucGx1Z2luLCB7fSwgKCkgPT4gdGhpcy5kaXNwbGF5KCkpLm9wZW4oKSkpXG4gICAgICAuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAuc2V0QnV0dG9uVGV4dCgn6YCJ5oup5paH5Lu2JylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gdGhpcy5wbHVnaW4ucGlja0ZpbGVGb3JFbnRyeSgoKSA9PiB0aGlzLmRpc3BsYXkoKSkpKTtcblxuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGlmICghYWxsLmxlbmd0aCkge1xuICAgICAgY29udGFpbmVyRWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6ICfov5jmsqHmnInlj5HnjrDku7vkvZXlhaXlj6PjgIInLCBjbHM6ICdiei1ob21lLXNldHRpbmdzLWRlc2MnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGxpc3QgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLXNldHRpbmdzLWxpc3QnIH0pO1xuICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsLnNvcnQoKGEsIGIpID0+IChhLm9yZGVyID8/IDkwMCkgLSAoYi5vcmRlciA/PyA5MDApKSkge1xuICAgICAgY29uc3QgYnVpbHRpbiA9IENPTVBBTklPTlMuc29tZSgoc3BlYykgPT4gc3BlYy5pZCA9PT0gZW50cnkuaWQpO1xuICAgICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgICAgY29uc3Qga2luZCA9IHRhcmdldCA/IFRBUkdFVF9MQUJFTFt0YXJnZXQua2luZF0gOiAnJztcbiAgICAgIGNvbnN0IHNvdXJjZSA9IGJ1aWx0aW5cbiAgICAgICAgPyAn5YaF572u6YWN5aWX5o+S5Lu2J1xuICAgICAgICA6IGVudHJ5Lm93bmVyID09PSAndXNlcidcbiAgICAgICAgICA/ICfmiYvliqjmt7vliqAnXG4gICAgICAgICAgOiBlbnRyeS5vd25lciA9PT0gJ2V4dGVybmFsJ1xuICAgICAgICAgICAgPyAn5aSW6YOo5rOo5YaMJ1xuICAgICAgICAgICAgOiBlbnRyeS5vd25lclxuICAgICAgICAgICAgICA/IGDmj5Lku7YgJHtlbnRyeS5vd25lcn1gXG4gICAgICAgICAgICAgIDogJ+iHquWKqOWPkeeOsCc7XG4gICAgICBjb25zdCBkZXRhaWwgPSB0YXJnZXQ/LnBhdGggfHwgdGFyZ2V0Py51cmwgfHwgZW50cnkuZGVzYyB8fCBlbnRyeS5pZDtcbiAgICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKGxpc3QpXG4gICAgICAgIC5zZXROYW1lKGVudHJ5Lm5hbWUpXG4gICAgICAgIC5zZXREZXNjKFtzb3VyY2UsIGtpbmQsIGRldGFpbF0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyDCtyAnKSk7XG4gICAgICBpZiAoZW50cnkub3duZXIgPT09ICd1c2VyJykge1xuICAgICAgICByb3cuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAgIC5zZXRCdXR0b25UZXh0KCfliKDpmaQnKVxuICAgICAgICAgIC5zZXRXYXJuaW5nKClcbiAgICAgICAgICAub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgICB0aGlzLnBsdWdpbi5yZW1vdmVDdXN0b21FbnRyeShlbnRyeS5pZCk7XG4gICAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICB9KSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhbbku5YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgcmVuZGVyTWlzYyhjb250YWluZXJFbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICfohJrmnKwnIH0pO1xuICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgLnNldE5hbWUoJ+aJp+ihjOiEmuacrOWJjeehruiupCcpXG4gICAgICAuc2V0RGVzYygn5YWz5o6J5ZCO77yM54K55Ye76ISa5pys5YWl5Y+j5Lya55u05o6l5omn6KGM77yM5LiN5YaN5by556Gu6K6k56qX44CC5Y+q5bu66K6u5Zyo6Ieq5bex5a6M5YWo5L+h5Lu755qE5bqT6YeM5YWz44CCJylcbiAgICAgIC5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4gdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5nZXREYXRhKCkuY29uZmlybVNjcmlwdHMgIT09IGZhbHNlKVxuICAgICAgICAub25DaGFuZ2UoKHZhbHVlKSA9PiB0aGlzLnBsdWdpbi5zZXRDb25maXJtU2NyaXB0cyh2YWx1ZSkpKTtcbiAgfVxufVxuXG4vKiog6YeN5ZG95ZCN5Ymv5pys77ya6L276YeP5paH5pys56qX77yM5LiN5Y2V54us5byA5paH5Lu2ICovXG5jbGFzcyBSZW5hbWVDb3B5TW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgY3VycmVudDogc3RyaW5nO1xuICBwcml2YXRlIG9uU2F2ZTogKG5hbWU6IHN0cmluZykgPT4gdm9pZDtcbiAgcHJpdmF0ZSBpbnB1dDogVGV4dENvbXBvbmVudCB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBjdXJyZW50OiBzdHJpbmcsIG9uU2F2ZTogKG5hbWU6IHN0cmluZykgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5jdXJyZW50ID0gY3VycmVudDtcbiAgICB0aGlzLm9uU2F2ZSA9IG9uU2F2ZTtcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dCgn6YeN5ZG95ZCN6Z2i5p2/Jyk7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLmlucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnQpLm9uQ2hhbmdlKCgpID0+IHVuZGVmaW5lZCk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgICB0ZXh0LmlucHV0RWwuc2VsZWN0KCk7XG4gICAgICB9KTtcblxuICAgIGNvbnN0IGJhciA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWZvcm0tYWN0aW9ucycgfSk7XG4gICAgY29uc3QgY2FuY2VsID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc2F2ZSA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5L+d5a2YJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc2F2ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG5hbWUgPSB0aGlzLmlucHV0Py5nZXRWYWx1ZSgpLnRyaW0oKSB8fCAnJztcbiAgICAgIGlmICghbmFtZSkgcmV0dXJuO1xuICAgICAgdGhpcy5vblNhdmUobmFtZSk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo++8muS4ieS4quW3suS4iuaetueahOmFjeWll+aPkuS7tu+8iGJ6IHJlYWRlciAvIGJ6IHJldmlldyAvIGJ6IGJpbGzvvInjgIJcbiAqXG4gKiBIb21lIOS4jea4suafk+Wug+S7rOeahOS7u+S9leWGheWuue+8jOWPquWBmuS4pOS7tuS6i++8mlxuICogIDEuIOivu+acrOacuueKtuaAge+8iOijheayoeijheOAgeWQr+eUqOayoeWQr+eUqO+8ieKGkiDlhaXlj6PooYznmoTngbDljJbkuI7ooYzlsL7ngbDlrZfvvJtcbiAqICAyLiDmsqHoo4Xml7bkuIDplK7oo4Ug4oCU4oCUIOS4jiBieiDlvJXlr7zpobXlkIzkuIDmnaHpk77ot6/vvJpHaXRIdWIg5Li76YCa6YGT77yI5YWNIHRhZyDliKvlkI3vvIlcbiAqICAgICDihpIg56CB5LqR5aSH55So77yM5YaZIG1haW4uanMgLyBzdHlsZXMuY3NzIC8gbWFuaWZlc3QuanNvbu+8jOacgOWQjui9r+WKoOi9veWQr+eUqOOAglxuICpcbiAqIOWuieijhemTvui3r+S7jiBieiDnmoQgY29yZS9yZWFkZXItaW5zdGFsbCDnsr7nroDogIzmnaXvvIzlj6rkv53nlZkgSG9tZSDnlKjlvpfliLDnmoTpgqPpg6jliIbjgIJcbiAqIOS4ieS4quaPkuS7tueahOW3ruW8guWFqOWcqCBDT01QQU5JT05TIOeahOS4ieihjOaVsOaNrumHjO+8jOWKoOesrOWbm+S4quaPkuS7tuWPquWKoOS4gOihjOOAglxuICovXG5pbXBvcnQgeyByZXF1ZXN0VXJsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDmj5Lku7bmj4/ov7AgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25TcGVjIHtcbiAgLyoqIE9ic2lkaWFuIOaPkuS7tiBpZO+8iD0g56S+5Yy655uu5b2V6ZSuID0g5YW2IG1hbmlmZXN0Lmlk77yJICovXG4gIGlkOiBzdHJpbmc7XG4gIC8qKiDlsZXnpLrlkI3vvIjlronoo4Xnqpflia/popjnlKjvvIkgKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiog6aaW6aG15YWl5Y+j5ZCNICovXG4gIGVudHJ5TmFtZTogc3RyaW5nO1xuICAvKiog5YWl5Y+j5Ymv6aKY77yI5bey5a6J6KOF5pe26KGM5bC+55qE54Gw5a2X77yJICovXG4gIGRlc2M6IHN0cmluZztcbiAgLyoqIGx1Y2lkZSDlm77moIflkI0gKi9cbiAgaWNvbjogc3RyaW5nO1xuICAvKiog5a+55pa55o+S5Lu255qE5Li76Z2i5p2/5ZG95LukICovXG4gIGNvbW1hbmQ6IHN0cmluZztcbiAgLyoqIOa6kOeggeS7k+W6k++8iOS4jiBieiDnmoQgUkVQT19TTFVHIOS4jeaYr+WQjOS4gOS4qu+8iSAqL1xuICByZXBvU2x1Zzogc3RyaW5nO1xuICAvKiog56CB5LqR6ZWc5YOP77yI5aSH55So6YCa6YGT77yJICovXG4gIGdpdGVlU2x1Zzogc3RyaW5nO1xufVxuXG4vKiog6aG65bqP5pyJ5ZCr5LmJ77yacmVhZGVyIOKGkiByZXZpZXcg5pyJ55yf5a6e5L6d6LWW77yI5aSN5Lmg55qE5Y2h5p2l6Ieq6ZiF6K+755qE5YiS57q/77yJ77yMYmlsbCDni6znq4vmjpLmnIDlkI4gKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05TOiByZWFkb25seSBDb21wYW5pb25TcGVjW10gPSBbXG4gIHtcbiAgICBpZDogJ2J6LXJlYWRlcicsXG4gICAgbmFtZTogJ2J6IHJlYWRlcicsXG4gICAgZW50cnlOYW1lOiAn6K+75LmmJyxcbiAgICBkZXNjOiAnRVBVQiAvIFBERiDCtyDliJLnur8gwrcg5ZCs5LmmJyxcbiAgICBpY29uOiAnYm9vay1vcGVuLXRleHQnLFxuICAgIGNvbW1hbmQ6ICdiei1yZWFkZXI6b3BlbicsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1yZWFkZXInLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotcmVhZGVyJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYnotcmV2aWV3JyxcbiAgICBuYW1lOiAnYnogcmV2aWV3JyxcbiAgICBlbnRyeU5hbWU6ICflpI3kuaAnLFxuICAgIGRlc2M6ICfliLDmnJ/ljaHniYfpmJ/liJcnLFxuICAgIGljb246ICdyZXBlYXQtMicsXG4gICAgY29tbWFuZDogJ2J6LXJldmlldzpyZXZpZXctb3BlbicsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1yZXZpZXcnLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotcmV2aWV3JyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYnotYmlsbCcsXG4gICAgbmFtZTogJ2J6IGJpbGwnLFxuICAgIGVudHJ5TmFtZTogJ+iusOi0puacrCcsXG4gICAgZGVzYzogJ+aUtuaUryDCtyDliIbnsbsgwrcg5YiG5p6QJyxcbiAgICBpY29uOiAnd2FsbGV0JyxcbiAgICBjb21tYW5kOiAnYnotYmlsbDpvcGVuLWhvbWUnLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotYmlsbCcsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1iaWxsJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25PZihpZDogc3RyaW5nKTogQ29tcGFuaW9uU3BlYyB8IG51bGwge1xuICByZXR1cm4gQ09NUEFOSU9OUy5maW5kKChzcGVjKSA9PiBzcGVjLmlkID09PSBpZCkgPz8gbnVsbDtcbn1cblxuLyoqIOS4ieS4quWGhee9ruWFpeWPo+eahOWbvuagh+iJsu+8iOS4jiBieiDpppbpobUgRE9NQUlOX0RPVCDlkIzlgLzvvIkgKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05fQ09MT1I6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gICdiei1yZWFkZXInOiAnIzhhNmEzYScsXG4gICdiei1yZXZpZXcnOiAnIzdjNWNkNicsXG4gICdiei1iaWxsJzogJyM1ZjdmNTcnLFxufTtcblxuLyogPT09PT09PT09PT09PT09PT09PT0g5bCP5bel5YW3ID09PT09PT09PT09PT09PT09PT09ICovXG5cbmZ1bmN0aW9uIHdpdGhUaW1lb3V0PFQ+KHA6IFByb21pc2U8VD4sIG1zOiBudW1iZXIsIGxhYmVsOiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4gcmVqZWN0KG5ldyBFcnJvcihg6K+35rGC6LaF5pe277yIJHtsYWJlbH3vvIwke21zfW1z77yJYCkpLCBtcyk7XG4gICAgcC50aGVuKFxuICAgICAgKHYpID0+IHsgY2xlYXJUaW1lb3V0KHRpbWVyKTsgcmVzb2x2ZSh2KTsgfSxcbiAgICAgIChlKSA9PiB7IGNsZWFyVGltZW91dCh0aW1lcik7IHJlamVjdChlKTsgfSxcbiAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplVmVyc2lvbih2ZXJzaW9uOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHZlcnNpb24gfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9eW3ZWXS8sICcnKTtcbn1cblxuZnVuY3Rpb24gY29tcGFyZVZlcnNpb25zKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgY29uc3QgcGEgPSBub3JtYWxpemVWZXJzaW9uKGEpLnNwbGl0KCcuJyk7XG4gIGNvbnN0IHBiID0gbm9ybWFsaXplVmVyc2lvbihiKS5zcGxpdCgnLicpO1xuICBjb25zdCBuID0gTWF0aC5tYXgocGEubGVuZ3RoLCBwYi5sZW5ndGgpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgIGNvbnN0IHggPSBwYXJzZUludChwYVtpXSB8fCAnMCcsIDEwKSB8fCAwO1xuICAgIGNvbnN0IHkgPSBwYXJzZUludChwYltpXSB8fCAnMCcsIDEwKSB8fCAwO1xuICAgIGlmICh4ICE9PSB5KSByZXR1cm4geCA+IHkgPyAxIDogLTE7XG4gIH1cbiAgcmV0dXJuIDA7XG59XG5cbmZ1bmN0aW9uIG1lc3NhZ2VPZihlOiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgbSA9IGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlIHx8ICcnKTtcbiAgcmV0dXJuIG0ubGVuZ3RoID4gMTYwID8gYCR7bS5zbGljZSgwLCAxNjApfeKApmAgOiBtO1xufVxuXG5mdW5jdGlvbiB0cmltU2xhc2hlcyhwOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHAgfHwgJycpLnJlcGxhY2UoL15bXFxcXC9dK3xbXFxcXC9dKyQvZywgJycpO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSBhcHAg5b2i54q2ID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBBZGFwdGVyTGlrZSB7XG4gIHJlYWQ/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZz47XG4gIHdyaXRlPzogKHA6IHN0cmluZywgZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBta2Rpcj86IChwOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHJlbmFtZT86IChhOiBzdHJpbmcsIGI6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgcmVtb3ZlPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgZXhpc3RzPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTxib29sZWFuPjtcbn1cblxuaW50ZXJmYWNlIE1hbmlmZXN0UmVjb3JkIHtcbiAgZGlyPzogc3RyaW5nO1xuICB2ZXJzaW9uPzogc3RyaW5nO1xufVxuXG5pbnRlcmZhY2UgUGx1Z2luc0xpa2Uge1xuICBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCBNYW5pZmVzdFJlY29yZD47XG4gIGVuYWJsZWRQbHVnaW5zPzogU2V0PHN0cmluZz4gfCBzdHJpbmdbXTtcbiAgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBsb2FkTWFuaWZlc3RzPzogKCkgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gIGVuYWJsZVBsdWdpbkFuZFNhdmU/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgZW5hYmxlUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHNhdmVDb25maWc/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbn1cblxuZnVuY3Rpb24gYWRhcHRlck9mKGFwcDogdW5rbm93bik6IEFkYXB0ZXJMaWtlIHwgbnVsbCB7XG4gIHJldHVybiAoYXBwIGFzIHsgdmF1bHQ/OiB7IGFkYXB0ZXI/OiBBZGFwdGVyTGlrZSB9IH0pPy52YXVsdD8uYWRhcHRlciA/PyBudWxsO1xufVxuXG5mdW5jdGlvbiBwbHVnaW5zT2YoYXBwOiB1bmtub3duKTogUGx1Z2luc0xpa2UgfCBudWxsIHtcbiAgcmV0dXJuIChhcHAgYXMgeyBwbHVnaW5zPzogUGx1Z2luc0xpa2UgfSk/LnBsdWdpbnMgPz8gbnVsbDtcbn1cblxuZnVuY3Rpb24gY29uZmlnRGlyT2YoYXBwOiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgcmF3ID0gU3RyaW5nKChhcHAgYXMgeyB2YXVsdD86IHsgY29uZmlnRGlyPzogc3RyaW5nIH0gfSk/LnZhdWx0Py5jb25maWdEaXIgfHwgJy5vYnNpZGlhbicpO1xuICByZXR1cm4gdHJpbVNsYXNoZXMocmF3KSB8fCAnLm9ic2lkaWFuJztcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g54q25oCB6K+75Y+WID09PT09PT09PT09PT09PT09PT09ICovXG5cbi8qKiB2YXVsdCDph4zkuIDkuKrphY3lpZfmj5Lku7bnmoTokL3kvY3nirbmgIEgKi9cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uU3RhdGUge1xuICBpZDogc3RyaW5nO1xuICAvKiogdmF1bHQg55u45a+55o+S5Lu255uu5b2V77yIT2JzaWRpYW4g6K6w5b2V55qE55yf5a6e55uu5b2V5LyY5YWI77yJICovXG4gIGRpcjogc3RyaW5nO1xuICBpbnN0YWxsZWQ6IGJvb2xlYW47XG4gIC8qKiDno4Hnm5jkuIrnmoTniYjmnKzvvIjor7vkuI3liLAgPSDnqbrkuLLvvIkgKi9cbiAgdmVyc2lvbjogc3RyaW5nO1xuICBlbmFibGVkOiBib29sZWFuO1xuICAvKiog55uu5b2V5Zyo44CB5L2GIG1hbmlmZXN0Lmpzb24g6K+75LiN5Ye6L+S4jeaYr+i/meS4quaPkuS7tu+8iOWNiuijheaIluWdj+S6hu+8jOW7uuiurumHjeijhe+8iSAqL1xuICBicm9rZW46IGJvb2xlYW47XG59XG5cbi8qKiDmj5Lku7bnmoTnm67lvZXvvIh2YXVsdCDnm7jlr7nvvInvvJpPYnNpZGlhbiDmuIXljZXorrDlvZXnmoTot6/lvoTkvJjlhYjvvIzlhbbmrKHmoIflh4bkvY3nva4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwbHVnaW5EaXJPZihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBjb25zdCBmcm9tTWFuaWZlc3RzID0gdHJpbVNsYXNoZXMoU3RyaW5nKHBsdWdpbnNPZihhcHApPy5tYW5pZmVzdHM/LltzcGVjLmlkXT8uZGlyIHx8ICcnKSk7XG4gIGlmIChmcm9tTWFuaWZlc3RzKSByZXR1cm4gZnJvbU1hbmlmZXN0cztcbiAgcmV0dXJuIGAke2NvbmZpZ0Rpck9mKGFwcCl9L3BsdWdpbnMvJHtzcGVjLmlkfWA7XG59XG5cbi8qKiBPYnNpZGlhbiDmmK/lkKblkK/nlKjkuobov5nkuKrmj5Lku7bvvIjlhoXpg6ggQVBJ77yb5ou/5LiN5Yiw5oyJ44CM5rKh5ZCv55So44CN566X77yJICovXG5mdW5jdGlvbiBpc1BsdWdpbkVuYWJsZWQoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogYm9vbGVhbiB7XG4gIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXBwKTtcbiAgaWYgKCFwbHVnaW5zKSByZXR1cm4gZmFsc2U7XG4gIGNvbnN0IGVuYWJsZWQgPSBwbHVnaW5zLmVuYWJsZWRQbHVnaW5zO1xuICBpZiAoZW5hYmxlZCAmJiB0eXBlb2YgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmhhcyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgIHJldHVybiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuaGFzKHNwZWMuaWQpO1xuICB9XG4gIGlmIChBcnJheS5pc0FycmF5KGVuYWJsZWQpKSByZXR1cm4gZW5hYmxlZC5pbmNsdWRlcyhzcGVjLmlkKTtcbiAgcmV0dXJuICEhcGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF07XG59XG5cbi8qKlxuICog6K+75pys5py654q25oCB77yI5Y+q6K+756OB55uYICsg5YaF5a2Y5riF5Y2V77yM5LiN6IGU572R77yJ44CCXG4gKiDno4Hnm5jmmK/llK/kuIDnnJ/lgLzvvJrlhoXlrZjmuIXljZXlj6/og73nlZnnnYDjgIznm67lvZXlt7LooqvliKDmjonjgI3nmoTml6forrDlvZXjgIJcbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRDb21wYW5pb25TdGF0ZShhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblN0YXRlPiB7XG4gIGNvbnN0IHJlY29yZCA9IHBsdWdpbnNPZihhcHApPy5tYW5pZmVzdHM/LltzcGVjLmlkXTtcbiAgY29uc3QgZGlyID0gcGx1Z2luRGlyT2YoYXBwLCBzcGVjKTtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuXG4gIGxldCBpbnN0YWxsZWQgPSAhIXJlY29yZDtcbiAgbGV0IHZlcnNpb24gPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhyZWNvcmQ/LnZlcnNpb24gfHwgJycpKTtcbiAgbGV0IGZpbGVPayA9IGZhbHNlO1xuXG4gIGlmIChhZGFwdGVyPy5yZWFkKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChgJHtkaXJ9L21hbmlmZXN0Lmpzb25gKTtcbiAgICAgIGNvbnN0IGpzb24gPSBKU09OLnBhcnNlKHJhdykgYXMgeyBpZD86IHN0cmluZzsgdmVyc2lvbj86IHN0cmluZyB9O1xuICAgICAgaWYgKGpzb24gJiYganNvbi5pZCA9PT0gc3BlYy5pZCkge1xuICAgICAgICBmaWxlT2sgPSB0cnVlO1xuICAgICAgICBpbnN0YWxsZWQgPSB0cnVlO1xuICAgICAgICBjb25zdCB2ID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcoanNvbi52ZXJzaW9uIHx8ICcnKSk7XG4gICAgICAgIGlmICh2KSB2ZXJzaW9uID0gdjtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOacquWuieijhSAvIOaWh+S7tuWdj+S6hu+8mueUsSBicm9rZW4g5Yik5o2u5YWcICovXG4gICAgfVxuICB9XG5cbiAgLy8gbnVsbCA9IOayoeafpeaIkO+8iGFkYXB0ZXIg5pyq5bCx57uqIC8g5oqb6ZSZ77yJ77ya5LiN5ou/5a6D6KaG55uW5YaF5a2Y5riF5Y2V55qE5Yik5patXG4gIGxldCBkaXJFeGlzdHM6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcbiAgaWYgKCFmaWxlT2sgJiYgYWRhcHRlcj8uZXhpc3RzKSB7XG4gICAgdHJ5IHtcbiAgICAgIGRpckV4aXN0cyA9IGF3YWl0IGFkYXB0ZXIuZXhpc3RzKGRpcik7XG4gICAgfSBjYXRjaCB7XG4gICAgICBkaXJFeGlzdHMgPSBudWxsO1xuICAgIH1cbiAgfVxuICBpZiAoZGlyRXhpc3RzICE9PSBudWxsKSBpbnN0YWxsZWQgPSBmaWxlT2sgfHwgZGlyRXhpc3RzO1xuXG4gIHJldHVybiB7XG4gICAgaWQ6IHNwZWMuaWQsXG4gICAgZGlyLFxuICAgIGluc3RhbGxlZCxcbiAgICB2ZXJzaW9uLFxuICAgIGVuYWJsZWQ6IGlzUGx1Z2luRW5hYmxlZChhcHAsIHNwZWMpLFxuICAgIGJyb2tlbjogIWZpbGVPayAmJiBpbnN0YWxsZWQgJiYgIXJlY29yZCxcbiAgfTtcbn1cblxuLyoqIOijheWlveS4lOWPr+eUqO+8iOacquijhSAvIOWNiuijhemDveS4jeeul++8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZTogQ29tcGFuaW9uU3RhdGUpOiBib29sZWFuIHtcbiAgcmV0dXJuIHN0YXRlLmluc3RhbGxlZCAmJiAhc3RhdGUuYnJva2VuO1xufVxuXG4vKiog5YWl5Y+j6KGM5bC+55qE54Gw5a2X77yI5pyq6KOF5pe25o+Q56S65a6J6KOF77yb5bey6KOF5pyq5ZCv55So5pe25o+Q56S65ZCv55So77yJICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uQmFkZ2Uoc3RhdGU6IENvbXBhbmlvblN0YXRlIHwgbnVsbCB8IHVuZGVmaW5lZCwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIGlmICghc3RhdGUpIHJldHVybiBzcGVjLmRlc2M7XG4gIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkgcmV0dXJuICfmnKrlronoo4Ugwrcg54K55Ye75a6J6KOFJztcbiAgaWYgKCFzdGF0ZS5lbmFibGVkKSByZXR1cm4gJ+W3suWuieijhSDCtyDngrnlh7vlkK/nlKgnO1xuICByZXR1cm4gc3BlYy5kZXNjO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDmnIDmlrDniYjvvIhHaXRIdWIg5Li7IOKGkiDnoIHkupHlpIfvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIENvbXBhbmlvblJlbGVhc2Uge1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIG1hbmlmZXN0VGV4dDogc3RyaW5nO1xuICB0YWc6IHN0cmluZztcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmNvbnN0IE1BTklGRVNUX1RJTUVPVVRfTVMgPSA4MDAwO1xuY29uc3QgTUFJTl9USU1FT1VUX01TID0gNjAwMDA7XG5jb25zdCBTVFlMRVNfVElNRU9VVF9NUyA9IDMwMDAwO1xuXG5hc3luYyBmdW5jdGlvbiBmZXRjaFRleHQodXJsOiBzdHJpbmcsIHRpbWVvdXRNczogbnVtYmVyLCBsYWJlbDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3Qgd29yayA9IHJlcXVlc3RVcmwoeyB1cmwsIG1ldGhvZDogJ0dFVCcsIHRocm93OiBmYWxzZSB9KS50aGVuKChyKSA9PiB7XG4gICAgY29uc3Qgc3RhdHVzID0gTnVtYmVyKChyIGFzIHsgc3RhdHVzPzogbnVtYmVyIH0pPy5zdGF0dXMpIHx8IDA7XG4gICAgaWYgKHN0YXR1cyA8IDIwMCB8fCBzdGF0dXMgPj0gMzAwKSB0aHJvdyBuZXcgRXJyb3IoYEhUVFAgJHtzdGF0dXN9YCk7XG4gICAgcmV0dXJuIFN0cmluZygociBhcyB7IHRleHQ/OiBzdHJpbmcgfSk/LnRleHQgfHwgJycpO1xuICB9KTtcbiAgcmV0dXJuIHdpdGhUaW1lb3V0KHdvcmssIHRpbWVvdXRNcywgbGFiZWwpO1xufVxuXG5mdW5jdGlvbiBwYXJzZU1hbmlmZXN0KHRleHQ6IHN0cmluZywgY2hhbm5lbDogc3RyaW5nLCBzcGVjOiBDb21wYW5pb25TcGVjKTogeyB2ZXJzaW9uOiBzdHJpbmcgfSB7XG4gIGxldCBqc29uOiB1bmtub3duO1xuICB0cnkge1xuICAgIGpzb24gPSBKU09OLnBhcnNlKHRleHQpO1xuICB9IGNhdGNoIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g6L+U5Zue55qE5LiN5pivIG1hbmlmZXN0Lmpzb27vvIjlj6/og73ooqvku6PnkIbmiJbplZzlg4/mlLnlhpnvvIlgKTtcbiAgfVxuICBjb25zdCBvYmogPSBqc29uIGFzIHsgaWQ/OiBzdHJpbmc7IHZlcnNpb24/OiBzdHJpbmcgfTtcbiAgaWYgKCFvYmogfHwgb2JqLmlkICE9PSBzcGVjLmlkKSB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g55qE5riF5Y2VIGlkIOS4jeaYryAke3NwZWMuaWR9YCk7XG4gIGNvbnN0IHZlcnNpb24gPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhvYmoudmVyc2lvbiB8fCAnJykpO1xuICBpZiAoIXZlcnNpb24pIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDnmoTmuIXljZXmsqHmnInniYjmnKzlj7dgKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiB9O1xufVxuXG5mdW5jdGlvbiBnaXRodWJMYXRlc3RPZihzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGh1Yi5jb20vJHtzcGVjLnJlcG9TbHVnfS9yZWxlYXNlcy9sYXRlc3QvZG93bmxvYWRgO1xufVxuXG5mdW5jdGlvbiBnaXRlZUJhc2VPZihzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGVlLmNvbS8ke3NwZWMuZ2l0ZWVTbHVnfWA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0RnJvbUdpdGh1YihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoYCR7Z2l0aHViTGF0ZXN0T2Yoc3BlYyl9L21hbmlmZXN0Lmpzb25gLCBNQU5JRkVTVF9USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IOacgOaWsOeJiOa4heWNlWApO1xuICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ0dpdEh1YicsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZzogdmVyc2lvbiwgdmlhOiAnZ2l0aHViJyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdEZyb21HaXRlZShzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIGxldCB0YWcgPSAnJztcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgICBgaHR0cHM6Ly9naXRlZS5jb20vYXBpL3Y1L3JlcG9zLyR7c3BlYy5naXRlZVNsdWd9L3JlbGVhc2VzL2xhdGVzdGAsXG4gICAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgICAgYCR7c3BlYy5uYW1lfSDmnIDmlrDniYjvvIjnoIHkupEgQVBJ77yJYCxcbiAgICApO1xuICAgIHRhZyA9IFN0cmluZygoSlNPTi5wYXJzZShyYXcpIGFzIHsgdGFnX25hbWU/OiBzdHJpbmcgfSk/LnRhZ19uYW1lIHx8ICcnKTtcbiAgfSBjYXRjaCB7XG4gICAgLyogQVBJIOmZkOa1gSAvIOWksei0pe+8muS4i+mdoueUqCByYXcgbWFzdGVyIOWFnOW6lSAqL1xuICB9XG4gIGlmICh0YWcpIHtcbiAgICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgICAgYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3JlbGVhc2VzL2Rvd25sb2FkLyR7ZW5jb2RlVVJJQ29tcG9uZW50KHRhZyl9L21hbmlmZXN0Lmpzb25gLFxuICAgICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICAgIGAke3NwZWMubmFtZX0g5riF5Y2V77yI56CB5LqRIFJlbGVhc2XvvIlgLFxuICAgICk7XG4gICAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICfnoIHkupEnLCBzcGVjKTtcbiAgICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZywgdmlhOiAnZ2l0ZWUnIH07XG4gIH1cbiAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChcbiAgICBgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmF3L21hc3Rlci9tYW5pZmVzdC5qc29uYCxcbiAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgIGAke3NwZWMubmFtZX0g5riF5Y2V77yI56CB5LqRIHJhd++8iWAsXG4gICk7XG4gIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAn56CB5LqRIHJhdycsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZzogdmVyc2lvbiwgdmlhOiAnZ2l0ZWUnIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0KHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gYXdhaXQgZmV0Y2hMYXRlc3RGcm9tR2l0aHViKHNwZWMpO1xuICB9IGNhdGNoIChnaEVycikge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgZmV0Y2hMYXRlc3RGcm9tR2l0ZWUoc3BlYyk7XG4gICAgfSBjYXRjaCAoZ2VFcnIpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihg5Lik5p2h6YCa6YGT6YO95ou/5LiN5Yiw5pyA5paw54mI77yaR2l0SHViICR7bWVzc2FnZU9mKGdoRXJyKX3vvJvnoIHkupEgJHttZXNzYWdlT2YoZ2VFcnIpfWApO1xuICAgIH1cbiAgfVxufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDkuIvovb0gLyDlhpnnm5ggLyDlkK/nlKggPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIENvbXBhbmlvbkFzc2V0cyB7XG4gIG1haW5Kczogc3RyaW5nO1xuICBzdHlsZXM6IHN0cmluZztcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoQXNzZXRzRnJvbShiYXNlOiBzdHJpbmcsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHsgbWFpbkpzOiBzdHJpbmc7IHN0eWxlczogc3RyaW5nIH0+IHtcbiAgY29uc3QgbWFpbkpzID0gYXdhaXQgZmV0Y2hUZXh0KGAke2Jhc2V9L21haW4uanNgLCBNQUlOX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0gbWFpbi5qc2ApO1xuICBjb25zdCBzdHlsZXMgPSBhd2FpdCBmZXRjaFRleHQoYCR7YmFzZX0vc3R5bGVzLmNzc2AsIFNUWUxFU19USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IHN0eWxlcy5jc3NgKTtcbiAgcmV0dXJuIHsgbWFpbkpzLCBzdHlsZXMgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZG93bmxvYWRBc3NldHMoc3BlYzogQ29tcGFuaW9uU3BlYywgdGFnOiBzdHJpbmcpOiBQcm9taXNlPENvbXBhbmlvbkFzc2V0cz4ge1xuICB0cnkge1xuICAgIGNvbnN0IGEgPSBhd2FpdCBmZXRjaEFzc2V0c0Zyb20oZ2l0aHViTGF0ZXN0T2Yoc3BlYyksIHNwZWMpO1xuICAgIHJldHVybiB7IC4uLmEsIHZpYTogJ2dpdGh1YicgfTtcbiAgfSBjYXRjaCAoZ2hFcnIpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgYSA9IGF3YWl0IGZldGNoQXNzZXRzRnJvbShgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmVsZWFzZXMvZG93bmxvYWQvJHtlbmNvZGVVUklDb21wb25lbnQodGFnKX1gLCBzcGVjKTtcbiAgICAgIHJldHVybiB7IC4uLmEsIHZpYTogJ2dpdGVlJyB9O1xuICAgIH0gY2F0Y2ggKGdlRXJyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYOS4pOS7tuWll+S4i+i9veWksei0pe+8mkdpdEh1YiAke21lc3NhZ2VPZihnaEVycil977yb56CB5LqRICR7bWVzc2FnZU9mKGdlRXJyKX1gKTtcbiAgICB9XG4gIH1cbn1cblxuZnVuY3Rpb24gYXNzZXJ0QXNzZXQobmFtZTogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG1pbkJ5dGVzOiBudW1iZXIpOiB2b2lkIHtcbiAgaWYgKCF0ZXh0IHx8IHRleHQubGVuZ3RoIDwgbWluQnl0ZXMpIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSDlhoXlrrnkuI3lrozmlbTvvIgke3RleHQubGVuZ3RofSDlrZfoioLvvIlgKTtcbiAgY29uc3QgaGVhZCA9IHRleHQuc2xpY2UoMCwgMjAwKS50b0xvd2VyQ2FzZSgpO1xuICBpZiAoaGVhZC5pbmNsdWRlcygnPCFkb2N0eXBlIGh0bWwnKSB8fCBoZWFkLmluY2x1ZGVzKCc8aHRtbCcpKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKGAke25hbWV9IOaLv+WIsOeahOaYr+e9kemhteiAjOS4jeaYr+aWh+S7tu+8iOmAmumBk+iiq+WKq+aMgeaIlumVnOWDj+mFjemUme+8iWApO1xuICB9XG59XG5cbi8qKiDpgJDnuqcgbWtkaXLvvIhPYnNpZGlhbiDnmoQgYWRhcHRlci5ta2RpciDkuI3kv53or4HpgJLlvZLlu7rniLbnuqfvvIkgKi9cbmFzeW5jIGZ1bmN0aW9uIGVuc3VyZURpcihhcHA6IHVua25vd24sIGRpcjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcbiAgaWYgKCFhZGFwdGVyPy5ta2RpcikgcmV0dXJuO1xuICBsZXQgY3VyID0gJyc7XG4gIGZvciAoY29uc3QgcGFydCBvZiBkaXIuc3BsaXQoJy8nKS5maWx0ZXIoQm9vbGVhbikpIHtcbiAgICBjdXIgPSBjdXIgPyBgJHtjdXJ9LyR7cGFydH1gIDogcGFydDtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgYWRhcHRlci5ta2RpcihjdXIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5bey5a2Y5ZyoICovXG4gICAgfVxuICB9XG59XG5cbi8qKiDlhYjokL0gLmJ6LXRtcCDlho0gcmVuYW1lIOimhueblu+8m3JlbmFtZSDlpLHotKXpgIDlm57nm7TlhpkgKi9cbmFzeW5jIGZ1bmN0aW9uIHdyaXRlVmF1bHRUZXh0KGFwcDogdW5rbm93biwgcGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuICBpZiAoIWFkYXB0ZXI/LndyaXRlKSB0aHJvdyBuZXcgRXJyb3IoJ+W9k+WJjeeOr+Wig+aXoOazleWGmeWFpeaPkuS7tuaWh+S7tu+8iOmcgOimgeWcqOahjOmdouerr+aTjeS9nO+8iScpO1xuICBjb25zdCB0bXAgPSBgJHtwYXRofS5iei10bXBgO1xuICBhd2FpdCBhZGFwdGVyLndyaXRlKHRtcCwgdGV4dCk7XG4gIGlmIChhZGFwdGVyLnJlbmFtZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBhZGFwdGVyLnJlbmFtZSh0bXAsIHBhdGgpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog6YCA5Zue55u05YaZICovXG4gICAgfVxuICB9XG4gIGF3YWl0IGFkYXB0ZXIud3JpdGUocGF0aCwgdGV4dCk7XG4gIHRyeSB7XG4gICAgYXdhaXQgYWRhcHRlci5yZW1vdmU/Lih0bXApO1xuICB9IGNhdGNoIHtcbiAgICAvKiDluYLnrYkgKi9cbiAgfVxufVxuXG4vKiog6L2v5Yqg6L2977ya6aaW5qyh5a6J6KOF5pe25YaF5a2Y5riF5Y2V6L+Y5rKh6L+Z5Liq55uu5b2V77yM5YWI5Yi35paw5YaN5ZCv55SoICovXG5hc3luYyBmdW5jdGlvbiBlbmFibGVQbHVnaW4oYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXBwKTtcbiAgaWYgKCFwbHVnaW5zKSByZXR1cm4gZmFsc2U7XG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkgcmV0dXJuIHRydWU7XG4gIC8vIOW3suWQr+eUqOS9huWunuS+i+ayoeWKoOi9ve+8iOmFjee9ruWGmeedgOW8gOOAgeWunumZheayoeWKoOi9ve+8ie+8muWFiOWFs+aOieWGjeW8gO+8jGVuYWJsZVBsdWdpbkFuZFNhdmUg5omN5Lya55yf5q2jIGxvYWRcbiAgaWYgKGlzUGx1Z2luRW5hYmxlZChhcHAsIHNwZWMpKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRpc2FibGUgPSAocGx1Z2lucyBhcyB7IGRpc2FibGVQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9KS5kaXNhYmxlUGx1Z2luO1xuICAgICAgaWYgKHR5cGVvZiBkaXNhYmxlID09PSAnZnVuY3Rpb24nKSBhd2FpdCBkaXNhYmxlLmNhbGwocGx1Z2lucywgc3BlYy5pZCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOmHjei9veWJjeWFs+mXreWksei0pe+8iOe7p+e7reWwneivleWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGlmICh0eXBlb2YgcGx1Z2lucy5sb2FkTWFuaWZlc3RzID09PSAnZnVuY3Rpb24nKSBhd2FpdCBwbHVnaW5zLmxvYWRNYW5pZmVzdHMoKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDmuIXljZXliLfmlrDlpLHotKXvvIjnu6fnu63lsJ3or5XlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICB0cnkge1xuICAgIGlmICh0eXBlb2YgcGx1Z2lucy5lbmFibGVQbHVnaW5BbmRTYXZlID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBhd2FpdCBwbHVnaW5zLmVuYWJsZVBsdWdpbkFuZFNhdmUoc3BlYy5pZCk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgcGx1Z2lucy5lbmFibGVQbHVnaW4gPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGF3YWl0IHBsdWdpbnMuZW5hYmxlUGx1Z2luKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g6Ieq5Yqo5ZCv55So5aSx6LSl77yI5bey6KOF5aW977yM6ZyA5omL5Yqo5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgLy8g5YaF6YOoIEFQSSDnmoQgZW5hYmxlIOWPquaUueS6huW8gOWFs+OAgeayoeecn+ato+WKoOi9veeahOaDheWGte+8iOecn+acuuWunua1i++8ie+8muihpeS4gOasoSBsb2FkUGx1Z2luXG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkge1xuICAgIGF3YWl0IG1hcmtFbmFibGVkKHBsdWdpbnMsIHNwZWMpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIHRyeSB7XG4gICAgY29uc3QgbG9hZCA9IChwbHVnaW5zIGFzIHsgbG9hZFBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0pLmxvYWRQbHVnaW47XG4gICAgaWYgKHR5cGVvZiBsb2FkID09PSAnZnVuY3Rpb24nKSBhd2FpdCBsb2FkLmNhbGwocGx1Z2lucywgc3BlYy5pZCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5Yqg6L295aSx6LSl77yI5bey6KOF5aW977yM6ZyA5omL5Yqo5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSB7XG4gICAgYXdhaXQgbWFya0VuYWJsZWQocGx1Z2lucywgc3BlYyk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKiog5oqK5o+S5Lu2IGlkIOihpeWbnuWQr+eUqOmbhuWQiOW5tuiQveebmO+8iGxvYWRQbHVnaW4g5Y+q5Yqg6L295a6e5L6L44CB5LiN5LiA5a6a5YaZ5byA5YWz77yJICovXG5hc3luYyBmdW5jdGlvbiBtYXJrRW5hYmxlZChwbHVnaW5zOiBQbHVnaW5zTGlrZSwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBlbmFibGVkID0gcGx1Z2lucy5lbmFibGVkUGx1Z2lucztcbiAgdHJ5IHtcbiAgICBpZiAoZW5hYmxlZCAmJiB0eXBlb2YgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmFkZCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmFkZChzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfSBlbHNlIGlmIChBcnJheS5pc0FycmF5KGVuYWJsZWQpICYmICFlbmFibGVkLmluY2x1ZGVzKHNwZWMuaWQpKSB7XG4gICAgICBlbmFibGVkLnB1c2goc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDlkK/nlKjnirbmgIHlhpnlhaXlpLHotKU6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxufVxuXG4vKiog5Y+q5YGa5ZCv55So77yI5LiN6YeN5LiL5LiJ5Lu25aWX77yJ77ya5bey6KOF5L2G56aB55So552A55qE5YWl5Y+j54K55Ye75pe26LWw6L+Z5p2hICovXG5leHBvcnQgZnVuY3Rpb24gZW5hYmxlQ29tcGFuaW9uKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICByZXR1cm4gZW5hYmxlUGx1Z2luKGFwcCwgc3BlYyk7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOWuieijhSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvbkluc3RhbGxSZXN1bHQge1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIGRpcjogc3RyaW5nO1xuICBlbmFibGVkOiBib29sZWFuO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25JbnN0YWxsSG9va3Mge1xuICBvblN0YWdlPzogKHRleHQ6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuY29uc3QgaW5zdGFsbEluRmxpZ2h0ID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBpbnN0YWxsQ29tcGFuaW9uKFxuICBhcHA6IHVua25vd24sXG4gIHNwZWM6IENvbXBhbmlvblNwZWMsXG4gIGhvb2tzOiBDb21wYW5pb25JbnN0YWxsSG9va3MgPSB7fSxcbik6IFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4ge1xuICBjb25zdCBydW5uaW5nID0gaW5zdGFsbEluRmxpZ2h0LmdldChzcGVjLmlkKTtcbiAgaWYgKHJ1bm5pbmcpIHJldHVybiBydW5uaW5nO1xuICBjb25zdCBydW4gPSBpbnN0YWxsT25lKGFwcCwgc3BlYywgaG9va3MpLmZpbmFsbHkoKCkgPT4ge1xuICAgIGlmIChpbnN0YWxsSW5GbGlnaHQuZ2V0KHNwZWMuaWQpID09PSBydW4pIGluc3RhbGxJbkZsaWdodC5kZWxldGUoc3BlYy5pZCk7XG4gIH0pO1xuICBpbnN0YWxsSW5GbGlnaHQuc2V0KHNwZWMuaWQsIHJ1bik7XG4gIHJldHVybiBydW47XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGluc3RhbGxPbmUoXG4gIGFwcDogdW5rbm93bixcbiAgc3BlYzogQ29tcGFuaW9uU3BlYyxcbiAgaG9va3M6IENvbXBhbmlvbkluc3RhbGxIb29rcyxcbik6IFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4ge1xuICBjb25zdCBzdGFnZSA9ICh0ZXh0OiBzdHJpbmcpOiB2b2lkID0+IGhvb2tzLm9uU3RhZ2U/Lih0ZXh0KTtcblxuICBzdGFnZSgn6I635Y+W5pyA5paw54mI4oCmJyk7XG4gIGNvbnN0IHJlbGVhc2UgPSBhd2FpdCBmZXRjaExhdGVzdChzcGVjKTtcblxuICBzdGFnZShg5LiL6L29ICR7cmVsZWFzZS52ZXJzaW9ufeKApmApO1xuICBjb25zdCBhc3NldHMgPSBhd2FpdCBkb3dubG9hZEFzc2V0cyhzcGVjLCByZWxlYXNlLnRhZyk7XG4gIGFzc2VydEFzc2V0KCdtYWluLmpzJywgYXNzZXRzLm1haW5KcywgMTAwMCk7XG4gIGFzc2VydEFzc2V0KCdzdHlsZXMuY3NzJywgYXNzZXRzLnN0eWxlcywgMSk7XG5cbiAgc3RhZ2UoJ+WGmeWFpeaPkuS7tuebruW9leKApicpO1xuICBjb25zdCBkaXIgPSBwbHVnaW5EaXJPZihhcHAsIHNwZWMpO1xuICBhd2FpdCBlbnN1cmVEaXIoYXBwLCBkaXIpO1xuICAvLyBtYW5pZmVzdCDmnIDlkI7lhpnvvJrkuK3pgJTlpLHotKXml7YgT2JzaWRpYW4g5LuN5oyJ5pen54mI5Yqg6L2977yM5LiN5Lya55WZ5LiL44CM5aOw56ew6KOF5aW95Y205omT5LiN5byA44CN55qE5Z2P5p2h55uuXG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9tYWluLmpzYCwgYXNzZXRzLm1haW5Kcyk7XG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9zdHlsZXMuY3NzYCwgYXNzZXRzLnN0eWxlcyk7XG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9tYW5pZmVzdC5qc29uYCwgcmVsZWFzZS5tYW5pZmVzdFRleHQpO1xuXG4gIHN0YWdlKCfmoLjlr7nlronoo4Xnu5PmnpzigKYnKTtcbiAgY29uc3QgY2hlY2sgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUoYXBwLCBzcGVjKTtcbiAgaWYgKCFjaGVjay5pbnN0YWxsZWQgfHwgY29tcGFyZVZlcnNpb25zKGNoZWNrLnZlcnNpb24sIHJlbGVhc2UudmVyc2lvbikgIT09IDApIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICBg5a6J6KOF5ZCO54mI5pys5a+55LiN5LiK77yI56OB55uYICR7Y2hlY2sudmVyc2lvbiB8fCAn6K+75LiN5YiwJ33vvIzmnJ/mnJsgJHtyZWxlYXNlLnZlcnNpb25977yJ77yb5Y+v6YeN6K+V5LiA5qyhYCxcbiAgICApO1xuICB9XG5cbiAgc3RhZ2UoJ+WQr+eUqOaPkuS7tuKApicpO1xuICBjb25zdCBlbmFibGVkID0gYXdhaXQgZW5hYmxlUGx1Z2luKGFwcCwgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb246IHJlbGVhc2UudmVyc2lvbiwgZGlyLCBlbmFibGVkLCB2aWE6IGFzc2V0cy52aWEgfTtcbn1cblxuLyoqIOaJk+W8gOS7k+W6k+mhte+8iOWuieijheeql+eahCBHaXRIdWIg5oyJ6ZKu77yJICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uUmVwb1VybChzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGh1Yi5jb20vJHtzcGVjLnJlcG9TbHVnfWA7XG59XG4iLCAiLyoqXG4gKiDlhoXlrrnlhaXlj6PnmoTnsbvlnovlpJbop4LvvJrmlofku7blkI7nvIAg4oaSIOexu+WeiyAvIOWbvuaghyAvIOminOiJsiAvIOihjOWwvueBsOWtl+OAglxuICog6L+Z6YeM5Y+q5YGa57qv5Ye95pWw77yM5LiN56KwIE9ic2lkaWFuIEFQSe+8jOaWueS+v+mdouadv+WSjOiuvue9rumhteWFseeUqOOAglxuICovXG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5LCBFbnRyeVRhcmdldCwgRW50cnlUYXJnZXRLaW5kIH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5cbmV4cG9ydCBjb25zdCBUQVJHRVRfTEFCRUw6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICflkb3ku6QnLFxuICBub3RlOiAn56yU6K6wJyxcbiAgZmlsZTogJ+aWh+S7ticsXG4gIGltYWdlOiAn5Zu+54mHJyxcbiAgdmlkZW86ICfop4bpopEnLFxuICBhdWRpbzogJ+mfs+mikScsXG4gIGxpbms6ICfpk77mjqUnLFxuICBzY3JpcHQ6ICfohJrmnKwnLFxufTtcblxuLyoqIGx1Y2lkZSDlm77moIfvvJtPYnNpZGlhbiDlhoXnva7lm77moIfpm4bph4zpg73mib7lvpfliLAgKi9cbmV4cG9ydCBjb25zdCBUQVJHRVRfSUNPTjogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJ3Rlcm1pbmFsJyxcbiAgbm90ZTogJ2ZpbGUtdGV4dCcsXG4gIGZpbGU6ICdmaWxlJyxcbiAgaW1hZ2U6ICdpbWFnZScsXG4gIHZpZGVvOiAndmlkZW8nLFxuICBhdWRpbzogJ211c2ljJyxcbiAgbGluazogJ2xpbmsnLFxuICBzY3JpcHQ6ICdzcXVhcmUtdGVybWluYWwnLFxufTtcblxuLyoqIOS4jiBieiDpppbpobXln5/oibLlkIzkuIDlpZfmmI7luqbvvIzlhoXlrrnnsbvlnovnlKjkvY7ppbHlkoznmoTljLrliIboibIgKi9cbmV4cG9ydCBjb25zdCBUQVJHRVRfQ09MT1I6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICcjN2M2ZWU2JyxcbiAgbm90ZTogJyNjMDhhM2UnLFxuICBmaWxlOiAnIzhhOGY5OScsXG4gIGltYWdlOiAnIzJmOWU1ZicsXG4gIHZpZGVvOiAnI2MyNTU1NScsXG4gIGF1ZGlvOiAnIzNkN2JkNicsXG4gIGxpbms6ICcjM2Q3YmQ2JyxcbiAgc2NyaXB0OiAnI2EzM2QyYScsXG59O1xuXG5jb25zdCBJTUFHRV9FWFQgPSBuZXcgU2V0KFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICd3ZWJwJywgJ2F2aWYnLCAnYm1wJywgJ3N2ZyddKTtcbmNvbnN0IFZJREVPX0VYVCA9IG5ldyBTZXQoWydtcDQnLCAnd2VibScsICdtb3YnLCAnbWt2JywgJ2F2aScsICdtNHYnXSk7XG5jb25zdCBBVURJT19FWFQgPSBuZXcgU2V0KFsnbXAzJywgJ3dhdicsICdtNGEnLCAnZmxhYycsICdvZ2cnLCAnYWFjJ10pO1xuY29uc3QgU0NSSVBUX0VYVCA9IG5ldyBTZXQoWydqcyddKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGV4dE9mKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJhc2UgPSBwYXRoLnNwbGl0KCcvJykucG9wKCkgfHwgJyc7XG4gIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcbiAgcmV0dXJuIGRvdCA+PSAwID8gYmFzZS5zbGljZShkb3QgKyAxKS50b0xvd2VyQ2FzZSgpIDogJyc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpbmZlclRhcmdldEtpbmQocGF0aDogc3RyaW5nKTogRW50cnlUYXJnZXRLaW5kIHtcbiAgY29uc3QgZXh0ID0gZXh0T2YocGF0aCk7XG4gIGlmIChleHQgPT09ICdtZCcgfHwgZXh0ID09PSAnbWFya2Rvd24nKSByZXR1cm4gJ25vdGUnO1xuICBpZiAoSU1BR0VfRVhULmhhcyhleHQpKSByZXR1cm4gJ2ltYWdlJztcbiAgaWYgKFZJREVPX0VYVC5oYXMoZXh0KSkgcmV0dXJuICd2aWRlbyc7XG4gIGlmIChBVURJT19FWFQuaGFzKGV4dCkpIHJldHVybiAnYXVkaW8nO1xuICBpZiAoU0NSSVBUX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdzY3JpcHQnO1xuICByZXR1cm4gJ2ZpbGUnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdGFyZ2V0T2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogRW50cnlUYXJnZXQgfCBudWxsIHtcbiAgaWYgKGVudHJ5LnRhcmdldCkgcmV0dXJuIGVudHJ5LnRhcmdldDtcbiAgaWYgKGVudHJ5LmNvbW1hbmQpIHJldHVybiB7IGtpbmQ6ICdjb21tYW5kJywgY29tbWFuZDogZW50cnkuY29tbWFuZCB9O1xuICByZXR1cm4gbnVsbDtcbn1cblxuLyoqIOihjOWwvueBsOWtl++8muWGheWuueWFpeWPo+agh+exu+Wei++8m+WRveS7pOWFpeWPo+S4jeagh++8iOWRveS7pOWQjeW3sue7j+ivtOaYjueUqOmAlO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJhZGdlT2ZUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICBpZiAoIXRhcmdldCkgcmV0dXJuICcnO1xuICByZXR1cm4gVEFSR0VUX0xBQkVMW3RhcmdldC5raW5kXTtcbn1cblxuLyoqIOWFpeWPo+m7mOiupOWbvuagh++8m+eUqOaIt+ayoeaMh+WumuaXtuaMieebruagh+exu+Wei+e7mSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGljb25PZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBpZiAoZW50cnkuaWNvbiAmJiBlbnRyeS5pY29uICE9PSAnYm94JykgcmV0dXJuIGVudHJ5Lmljb247XG4gIGNvbnN0IHRhcmdldCA9IGVudHJ5LnRhcmdldDtcbiAgcmV0dXJuIHRhcmdldCA/IFRBUkdFVF9JQ09OW3RhcmdldC5raW5kXSA6ICdib3gnO1xufVxuXG4vKiog5YWl5Y+j6buY6K6k6aKc6Imy77yb55So5oi35rKh5oyH5a6a5pe25oyJ55uu5qCH57G75Z6L57uZICovXG5leHBvcnQgZnVuY3Rpb24gY29sb3JPZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICBpZiAoZW50cnkuY29sb3IpIHJldHVybiBlbnRyeS5jb2xvcjtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICByZXR1cm4gdGFyZ2V0ID8gVEFSR0VUX0NPTE9SW3RhcmdldC5raW5kXSA6IHVuZGVmaW5lZDtcbn1cblxuLyoqIOS7juS4gOadoeW6k+WGhei3r+W+hOeUn+aIkOWFpeWPo+m7mOiupOWQje+8muWOu+aJqeWxleWQje+8jOWPluaWh+S7tuWQjSAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5hbWVGcm9tUGF0aChwYXRoOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBiYXNlID0gcGF0aC5zcGxpdCgnLycpLnBvcCgpIHx8IHBhdGg7XG4gIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcbiAgcmV0dXJuIGRvdCA+IDAgPyBiYXNlLnNsaWNlKDAsIGRvdCkgOiBiYXNlO1xufVxuXG4vKiog5aSW6YOo6ZO+5o6l5Y+q5pS+6KGMIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0b++8jOmBv+WFjeaKiiBmaWxlOi8vIOS5i+exu+Whnui/m+mdouadvyAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2FmZUV4dGVybmFsVXJsKHVybDogc3RyaW5nKTogYm9vbGVhbiB7XG4gIHJldHVybiAvXihodHRwcz86fG9ic2lkaWFuOnxtYWlsdG86KS9pLnRlc3QodXJsLnRyaW0oKSk7XG59XG4iLCAiLyoqXG4gKiDmt7vliqDlhaXlj6PvvJrnrJTorrAgLyDmlofku7YgLyDlm77niYcgLyDop4bpopEgLyDpn7PpopEgLyDpk77mjqUgLyDohJrmnKwgLyDlkb3ku6TjgIJcbiAqIOaWh+S7tuS7juW6k+WGhemAie+8jOmTvuaOpeWPquaUtuWuieWFqOWNj+iuru+8jOiEmuacrOWPquaUtiAuanPjgIJcbiAqL1xuaW1wb3J0IHtcbiAgQXBwLFxuICBGdXp6eVN1Z2dlc3RNb2RhbCxcbiAgTW9kYWwsXG4gIFNldHRpbmcsXG4gIFRGaWxlLFxuICB0eXBlIFRleHRDb21wb25lbnQsXG59IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7XG4gIFRBUkdFVF9MQUJFTCxcbiAgaW5mZXJUYXJnZXRLaW5kLFxuICBpc1NhZmVFeHRlcm5hbFVybCxcbiAgbmFtZUZyb21QYXRoLFxufSBmcm9tICcuL3RhcmdldHMnO1xuXG5jb25zdCBGSUxFX0tJTkRTOiBFbnRyeVRhcmdldEtpbmRbXSA9IFsnbm90ZScsICdmaWxlJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2F1ZGlvJywgJ3NjcmlwdCddO1xuXG5leHBvcnQgY2xhc3MgRmlsZVN1Z2dlc3RNb2RhbCBleHRlbmRzIEZ1enp5U3VnZ2VzdE1vZGFsPFRGaWxlPiB7XG4gIHByaXZhdGUgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vbkNob29zZSA9IG9uQ2hvb3NlO1xuICAgIHRoaXMuc2V0UGxhY2Vob2xkZXIoJ+mAieS4gOS4quW6k+WGheaWh+S7tuKApicpO1xuICB9XG5cbiAgZ2V0SXRlbXMoKTogVEZpbGVbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcbiAgICAgIC5zbGljZSgpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYS5wYXRoLmxvY2FsZUNvbXBhcmUoYi5wYXRoLCAnemgtSGFucy1DTicpKTtcbiAgfVxuXG4gIGdldEl0ZW1UZXh0KGZpbGU6IFRGaWxlKTogc3RyaW5nIHtcbiAgICByZXR1cm4gZmlsZS5wYXRoO1xuICB9XG5cbiAgb25DaG9vc2VJdGVtKGZpbGU6IFRGaWxlKTogdm9pZCB7XG4gICAgdGhpcy5vbkNob29zZShmaWxlKTtcbiAgfVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFkZEVudHJ5UHJlc2V0IHtcbiAgbmFtZT86IHN0cmluZztcbiAgcGF0aD86IHN0cmluZztcbiAgdXJsPzogc3RyaW5nO1xuICBraW5kPzogRW50cnlUYXJnZXRLaW5kO1xufVxuXG5leHBvcnQgY2xhc3MgQWRkRW50cnlNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0O1xuICBwcml2YXRlIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgcHJpdmF0ZSBwYXRoVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSB1cmxWYWx1ZSA9ICcnO1xuICBwcml2YXRlIG5hbWVWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGljb25WYWx1ZSA9ICcnO1xuICBwcml2YXRlIGRlc2NWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGxhc3RLaW5kOiBFbnRyeVRhcmdldEtpbmQ7XG5cbiAgcHJpdmF0ZSB0YXJnZXRTZXR0aW5nITogU2V0dGluZztcbiAgcHJpdmF0ZSB0YXJnZXRJbnB1dCE6IFRleHRDb21wb25lbnQ7XG4gIHByaXZhdGUgYnJvd3NlQnV0dG9uOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcmlwdEhpbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0ID0ge30sIG9uQWRkZWQ/OiAoKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnByZXNldCA9IHByZXNldDtcbiAgICB0aGlzLm9uQWRkZWQgPSBvbkFkZGVkO1xuICAgIHRoaXMucGF0aFZhbHVlID0gcHJlc2V0LnBhdGggfHwgJyc7XG4gICAgdGhpcy51cmxWYWx1ZSA9IHByZXNldC51cmwgfHwgJyc7XG4gICAgdGhpcy5uYW1lVmFsdWUgPSBwcmVzZXQubmFtZSB8fCAnJztcbiAgICB0aGlzLmtpbmQgPSBwcmVzZXQua2luZCB8fCAocHJlc2V0LnVybCA/ICdsaW5rJyA6IChwcmVzZXQucGF0aCA/IGluZmVyVGFyZ2V0S2luZChwcmVzZXQucGF0aCkgOiAnbm90ZScpKTtcbiAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkFkZGVkPzogKCkgPT4gdm9pZDtcblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgdGhpcy50aXRsZUVsLnNldFRleHQoJ+a3u+WKoOWIsCBieiBob21lJyk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWFkZC1lbnRyeScpO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuc2V0RGVzYygn6Z2i5p2/6YeM5pi+56S655qE5ZCN5a2XJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG4gICAgICAgIHRleHQuc2V0UGxhY2Vob2xkZXIoJ+avlOWmgu+8mumhueebrueslOiusCcpLnNldFZhbHVlKHRoaXMubmFtZVZhbHVlKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIHRoaXMubmFtZVZhbHVlID0gdjtcbiAgICAgICAgfSk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn57G75Z6LJylcbiAgICAgIC5zZXREZXNjKCfmlofku7bnsbvlhaXlj6PkvJrmjInnsbvlnovnu5nlm77moIflkozpopzoibInKVxuICAgICAgLmFkZERyb3Bkb3duKChkZCkgPT4ge1xuICAgICAgICBmb3IgKGNvbnN0IGtpbmQgb2YgWydub3RlJywgJ2ZpbGUnLCAnaW1hZ2UnLCAndmlkZW8nLCAnYXVkaW8nLCAnbGluaycsICdzY3JpcHQnLCAnY29tbWFuZCddIGFzIEVudHJ5VGFyZ2V0S2luZFtdKSB7XG4gICAgICAgICAgZGQuYWRkT3B0aW9uKGtpbmQsIFRBUkdFVF9MQUJFTFtraW5kXSk7XG4gICAgICAgIH1cbiAgICAgICAgZGQuc2V0VmFsdWUodGhpcy5raW5kKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIC8vIOaNouexu+Wei+WJjeaKiuW9k+WJjei+k+WFpeWtmOWbnuWvueW6lOanveS9je+8jOWIq+aKiui3r+W+hOWGmei/myBVUkxcbiAgICAgICAgICBpZiAodGhpcy5sYXN0S2luZCA9PT0gJ2xpbmsnKSB0aGlzLnVybFZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpO1xuICAgICAgICAgIGVsc2UgdGhpcy5wYXRoVmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCk7XG4gICAgICAgICAgdGhpcy5raW5kID0gdiBhcyBFbnRyeVRhcmdldEtpbmQ7XG4gICAgICAgICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgICAgICAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIHRoaXMudGFyZ2V0U2V0dGluZyA9IG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCfnm67moIcnKVxuICAgICAgLnNldERlc2MoJ+W6k+WGheaWh+S7tui3r+W+hCAvIOWklumDqOmTvuaOpSAvIOWRveS7pCBpZCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLnRhcmdldElucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnRUYXJnZXRWYWx1ZSgpKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdsaW5rJykgdGhpcy51cmxWYWx1ZSA9IHY7XG4gICAgICAgICAgZWxzZSB0aGlzLnBhdGhWYWx1ZSA9IHY7XG4gICAgICAgIH0pO1xuICAgICAgfSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4ge1xuICAgICAgICB0aGlzLmJyb3dzZUJ1dHRvbiA9IGJ0bi5idXR0b25FbDtcbiAgICAgICAgYnRuLnNldEJ1dHRvblRleHQoJ+mAieaLqeaWh+S7ticpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgICAgICAgdGhpcy5wYXRoVmFsdWUgPSBmaWxlLnBhdGg7XG4gICAgICAgICAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICAgICAgICAgICAgdGhpcy50YXJnZXRJbnB1dC5zZXRWYWx1ZShmaWxlLnBhdGgpO1xuICAgICAgICAgICAgaWYgKCF0aGlzLm5hbWVWYWx1ZS50cmltKCkpIHtcbiAgICAgICAgICAgICAgdGhpcy5uYW1lVmFsdWUgPSBuYW1lRnJvbVBhdGgoZmlsZS5wYXRoKTtcbiAgICAgICAgICAgICAgaWYgKHRoaXMubmFtZUlucHV0KSB0aGlzLm5hbWVJbnB1dC52YWx1ZSA9IHRoaXMubmFtZVZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflm77moIcnKVxuICAgICAgLnNldERlc2MoJ2x1Y2lkZSDlm77moIflkI3vvJvnlZnnqbrmjInnsbvlnovoh6rliqgnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ2ZpbGUtdGV4dCcpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuaWNvblZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5Ymv5qCH6aKYJylcbiAgICAgIC5zZXREZXNjKCflj6/pgInvvJvnlZnnqbrmmL7npLrmlofku7bot6/lvoQgLyDpk77mjqUnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ+S4gOWPpeivneivtOaYjicpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuZGVzY1ZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICB0aGlzLnNjcmlwdEhpbnQgPSBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWZvcm0taGludCcsXG4gICAgICB0ZXh0OiAn6ISa5pys5YWl5Y+j5Lya5Zyo54K55Ye75pe25omn6KGMIC5qcyDmlofku7bvvIzog73orr/pl64gT2JzaWRpYW4gQVBJIOS4juacrOacuuaWh+S7tu+8m+WPqua3u+WKoOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgfSk7XG5cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZm9ybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc3VibWl0ID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5re75YqgJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc3VibWl0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3Qgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcbiAgICAgICAgbmFtZTogdGhpcy5uYW1lVmFsdWUsXG4gICAgICAgIGtpbmQ6IHRoaXMua2luZCxcbiAgICAgICAgcGF0aDogdGhpcy5raW5kID09PSAnbGluaycgPyB1bmRlZmluZWQgOiB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpLFxuICAgICAgICB1cmw6IHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKSA6IHVuZGVmaW5lZCxcbiAgICAgICAgaWNvbjogdGhpcy5pY29uVmFsdWUgfHwgdW5kZWZpbmVkLFxuICAgICAgICBkZXNjOiB0aGlzLmRlc2NWYWx1ZSB8fCB1bmRlZmluZWQsXG4gICAgICB9KTtcbiAgICAgIGlmIChvaykge1xuICAgICAgICB0aGlzLm9uQWRkZWQ/LigpO1xuICAgICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm5hbWVJbnB1dCA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCcuYnotaG9tZS1hZGQtZW50cnkgaW5wdXQnKTtcbiAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgbmFtZUlucHV0OiBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50VGFyZ2V0VmFsdWUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5raW5kID09PSAnbGluaycgPyB0aGlzLnVybFZhbHVlIDogdGhpcy5wYXRoVmFsdWU7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUYXJnZXQoKTogdm9pZCB7XG4gICAgY29uc3QgaXNMaW5rID0gdGhpcy5raW5kID09PSAnbGluayc7XG4gICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldE5hbWUoaXNMaW5rID8gJ+mTvuaOpScgOiB0aGlzLmtpbmQgPT09ICdjb21tYW5kJyA/ICflkb3ku6QgaWQnIDogJ+aWh+S7tui3r+W+hCcpO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0UGxhY2Vob2xkZXIoXG4gICAgICBpc0xpbmsgPyAnaHR0cHM6Ly/igKYnIDogdGhpcy5raW5kID09PSAnY29tbWFuZCcgPyAncGx1Z2luLWlkOmNvbW1hbmQtaWQnIDogJ+eslOiusC/pobnnm64v5paH5Lu2Lm1kJyxcbiAgICApO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0VmFsdWUodGhpcy5jdXJyZW50VGFyZ2V0VmFsdWUoKSk7XG4gICAgaWYgKHRoaXMuYnJvd3NlQnV0dG9uKSB7XG4gICAgICB0aGlzLmJyb3dzZUJ1dHRvbi5zdHlsZS5kaXNwbGF5ID0gRklMRV9LSU5EUy5pbmNsdWRlcyh0aGlzLmtpbmQpID8gJycgOiAnbm9uZSc7XG4gICAgfVxuICAgIGlmICh0aGlzLnNjcmlwdEhpbnQpIHtcbiAgICAgIHRoaXMuc2NyaXB0SGludC5zdHlsZS5kaXNwbGF5ID0gdGhpcy5raW5kID09PSAnc2NyaXB0JyA/ICcnIDogJ25vbmUnO1xuICAgIH1cbiAgICBpZiAoaXNMaW5rKSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCk7XG4gICAgICBpZiAodmFsdWUgJiYgIWlzU2FmZUV4dGVybmFsVXJsKHZhbHVlKSkge1xuICAgICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+WklumDqOmTvuaOpScpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCdPYnNpZGlhbiDlkb3ku6QgaWTvvIzmr5TlpoIgd29ya3NwYWNlOnNwbGl0LXJpZ2h0Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflupPlhoXmlofku7bot6/lvoTvvJvkuZ/lj6/ku6Xngrnlj7PkvqfpgInmi6knKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvKipcbiAqIOWNleS7vemdouadv+WJr+acrOeahOWFpeWPo+WLvumAie+8mumakOiXj+WPquW9seWTjeW9k+WJjeWJr+acrO+8jOWIq+eahOWJr+acrOS7jeaMieiHquW3seeahOa4heWNleaYvuekuuOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsLCBTZXR0aW5nIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcblxuZXhwb3J0IGNsYXNzIENvcHlFbnRyaWVzTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgb25DaGFuZ2VkPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBsaXN0RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb3VudEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlsdGVyID0gJyc7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZywgb25DaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5vbkNoYW5nZWQgPSBvbkNoYW5nZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dChg6YWN572u5YWl5Y+jIMK3ICR7bmFtZX1gKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29weS1lbnRyaWVzJyk7XG5cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICB0ZXh0OiAn5Yu+6YCJ5Zyo6L+Z5Lu96Z2i5p2/6YeM5pi+56S655qE5YWl5Y+j44CC6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvb2xzID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZW50cmllcy10b29scycgfSk7XG4gICAgY29uc3Qgc2VhcmNoID0gdG9vbHMuY3JlYXRlRWwoJ2lucHV0Jywge1xuICAgICAgdHlwZTogJ3NlYXJjaCcsXG4gICAgICBwbGFjZWhvbGRlcjogJ+etm+mAieWFpeWPo+KApicsXG4gICAgICBjbHM6ICdiei1ob21lLWVudHJpZXMtc2VhcmNoJyxcbiAgICB9KTtcbiAgICBzZWFyY2guYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZpbHRlciA9IHNlYXJjaC52YWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGFsbEJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajpgIknIH0pO1xuICAgIGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGx1Z2luLnJlc2V0Q29weUVudHJpZXModGhpcy5jb3B5SWQpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3Qgbm9uZUJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajkuI3pgIknIH0pO1xuICAgIG5vbmVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsKSB0aGlzLnBsdWdpbi5zZXRDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkLCB0cnVlKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuY291bnRFbCA9IHRvb2xzLmNyZWF0ZUVsKCdzcGFuJywgeyBjbHM6ICdiei1ob21lLWVudHJpZXMtY291bnQnIH0pO1xuXG4gICAgdGhpcy5saXN0RWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLWxpc3QnIH0pO1xuICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMub25DaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGlzdCgpOiB2b2lkIHtcbiAgICB0aGlzLmxpc3RFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGNvbnN0IHNob3duID0gYWxsLmZpbHRlcigoZW50cnkpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWx0ZXIpIHJldHVybiB0cnVlO1xuICAgICAgY29uc3QgaGF5ID0gYCR7ZW50cnkubmFtZX0gJHtlbnRyeS5pZH0gJHtlbnRyeS5kZXNjIHx8ICcnfWAudG9Mb3dlckNhc2UoKTtcbiAgICAgIHJldHVybiBoYXkuaW5jbHVkZXModGhpcy5maWx0ZXIpO1xuICAgIH0pO1xuICAgIGNvbnN0IHZpc2libGVDb3VudCA9IGFsbC5maWx0ZXIoKGUpID0+ICF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCkpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50RWwuc2V0VGV4dChg5pi+56S6ICR7dmlzaWJsZUNvdW50fSAvICR7YWxsLmxlbmd0aH1gKTtcblxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICB0aGlzLmxpc3RFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+ayoeacieWMuemFjeeahOWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZm9yIChjb25zdCBlbnRyeSBvZiBzaG93bikgdGhpcy5yZW5kZXJSb3coZW50cnkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3coZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGNvbnN0IGtpbmQgPSB0YXJnZXQgPyBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdIDogJyc7XG4gICAgY29uc3QgcGFydHMgPSBbdGFyZ2V0Py5wYXRoLCB0YXJnZXQ/LnVybCwgZW50cnkuZGVzY10uZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdO1xuICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKHRoaXMubGlzdEVsKVxuICAgICAgLnNldE5hbWUoZW50cnkubmFtZSlcbiAgICAgIC5zZXREZXNjKFtraW5kLCBlbnRyeS5vd25lciB8fCAnJywgcGFydHNbMF0gfHwgJyddLmZpbHRlcihCb29sZWFuKS5qb2luKCcgwrcgJykpO1xuICAgIHJvdy5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4ge1xuICAgICAgdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkKSlcbiAgICAgICAgLm9uQ2hhbmdlKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsICF2YWx1ZSk7XG4gICAgICAgICAgY29uc3QgY291bnQgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKVxuICAgICAgICAgICAgLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHtjb3VudH0gLyAke3RoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aH1gKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOmAmueUqOehruiupOeql++8muaJp+ihjOW6k+WGheiEmuacrOWJjeeahOacgOWQjuS4gOmBk+mXuOOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbmZpcm1PcHRpb25zIHtcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keTogc3RyaW5nO1xuICBjdGE/OiBzdHJpbmc7XG4gIGNhbmNlbD86IHN0cmluZztcbiAgZGFuZ2VyPzogYm9vbGVhbjtcbiAgb25Db25maXJtOiAoKSA9PiB2b2lkO1xuICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBDb25maXJtTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgb3B0czogQ29uZmlybU9wdGlvbnM7XG4gIHByaXZhdGUgc2V0dGxlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBvcHRzOiBDb25maXJtT3B0aW9ucykge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vcHRzID0gb3B0cztcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCwgdGl0bGVFbCB9ID0gdGhpcztcbiAgICB0aXRsZUVsLnNldFRleHQodGhpcy5vcHRzLnRpdGxlKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29uZmlybScpO1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGhpcy5vcHRzLmJvZHkgfSk7XG5cbiAgICBjb25zdCBiYXIgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1jb25maXJtLWFjdGlvbnMnIH0pO1xuICAgIGNvbnN0IGNhbmNlbCA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiB0aGlzLm9wdHMuY2FuY2VsIHx8ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICAgIGNvbnN0IG9rID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7XG4gICAgICB0ZXh0OiB0aGlzLm9wdHMuY3RhIHx8ICfnoa7lrponLFxuICAgICAgY2xzOiB0aGlzLm9wdHMuZGFuZ2VyID8gJ21vZC13YXJuaW5nJyA6ICdtb2QtY3RhJyxcbiAgICB9KTtcbiAgICBvay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25Db25maXJtKCk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgaWYgKCF0aGlzLnNldHRsZWQpIHRoaXMub3B0cy5vbkNhbmNlbD8uKCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo+acquWuieijheaXtueahOivtOaYjiAvIOWuieijheWwj+eql+OAglxuICpcbiAqIOS6pOS6kuS4jiBieiDpppbpobXjgIzorrDotKbmnKwgLyDlpI3kuaDjgI3pgqPmnaHlpJbpg6jlhaXlj6PkuIDoh7TvvJpcbiAqIOivtOaYjuWug+aYr+S7gOS5iCDihpIg54K544CM5a6J6KOF5bm25omT5byA44CN4oaSIOi1sCBjb21wYW5pb25zLnRzIOeahOWuieijhemTvui3r++8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iVxuICog4oaSIOijheWlveiHquWKqOWQr+eUqCDihpIg5YWz56qXIOKGkiDorqnkvY3lubbmiZPlvIDlroPjgIJcbiAqL1xuaW1wb3J0IHsgTW9kYWwsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIENPTVBBTklPTl9DT0xPUixcbiAgY29tcGFuaW9uUmVwb1VybCxcbiAgaW5zdGFsbENvbXBhbmlvbixcbiAgdHlwZSBDb21wYW5pb25TcGVjLFxufSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEluc3RhbGxNb2RhbE9wdGlvbnMge1xuICBhcHA6IEFwcDtcbiAgc3BlYzogQ29tcGFuaW9uU3BlYztcbiAgLyoqIOWNiuijhe+8iOebruW9leWcqOOAgW1hbmlmZXN0IOivu+S4jeWHuu+8ie+8muaMiemSruaUueOAjOmHjeaWsOWuieijheOAjSAqL1xuICBicm9rZW4/OiBib29sZWFuO1xuICAvKiog6KOF5aW95bm25ZCv55So5ZCO6LCD55So77ya6LCD55So5pa56LSf6LSj6K6p5L2N77yI5pS26LW36aaW6aG177yJ5bm25omT5byA5a+55pa5ICovXG4gIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIENvbXBhbmlvbkluc3RhbGxNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBzcGVjOiBDb21wYW5pb25TcGVjO1xuICBwcml2YXRlIGJyb2tlbjogYm9vbGVhbjtcbiAgcHJpdmF0ZSBvbkluc3RhbGxlZDogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIHByaXZhdGUgYnVzeSA9IGZhbHNlO1xuICBwcml2YXRlIHN0YWdlRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpbnN0YWxsQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGF0ZXJCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3Iob3B0czogSW5zdGFsbE1vZGFsT3B0aW9ucykge1xuICAgIHN1cGVyKG9wdHMuYXBwKTtcbiAgICB0aGlzLnNwZWMgPSBvcHRzLnNwZWM7XG4gICAgdGhpcy5icm9rZW4gPSAhIW9wdHMuYnJva2VuO1xuICAgIHRoaXMub25JbnN0YWxsZWQgPSBvcHRzLm9uSW5zdGFsbGVkO1xuICB9XG5cbiAgb25PcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVudEVsLCBtb2RhbEVsLCB0aXRsZUVsIH0gPSB0aGlzO1xuICAgIG1vZGFsRWwuYWRkQ2xhc3MoJ2J6LWhvbWUtaW5zdGFsbC1tb2RhbCcpO1xuICAgIC8vIOagh+mimOWPqueVmeWcqOWGheWuueWMuueahCBoZXJvIOmHjO+8iOS4jiBieiDpppbpobXnmoTlronoo4XlsI/nqpflkIzniYjlvI/vvInvvIzljp/nlJ/moIfpopjmoI/kuI3ph43lpI3mmL7npLpcbiAgICB0aXRsZUVsPy5hZGRDbGFzcygnYnotaG9tZS1tb2RhbC10aXRsZS1oaWRkZW4nKTtcbiAgICBjb250ZW50RWwuZW1wdHkoKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtZXh0Jyk7XG4gICAgY29udGVudEVsLnN0eWxlLnNldFByb3BlcnR5KCctLWh4LWFjY2VudC1iYXNlJywgQ09NUEFOSU9OX0NPTE9SW3RoaXMuc3BlYy5pZF0gfHwgJyM1ZjdmNTcnKTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5aS06YOo77ya5Zu+5qCHICsg5ZCN5a2XIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBoZXJvID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtaGVybycpO1xuICAgIGNvbnN0IGljb25Cb3ggPSBoZXJvLmNyZWF0ZVNwYW4oJ2J6LWhvbWUtZXh0LWljJyk7XG4gICAgc2V0SWNvbihpY29uQm94LCB0aGlzLnNwZWMuaWNvbik7XG4gICAgY29uc3QgbWV0YSA9IGhlcm8uY3JlYXRlRGl2KCdiei1ob21lLWV4dC1tZXRhJyk7XG4gICAgbWV0YS5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWV4dC10aXRsZScsIHRleHQ6IHRoaXMuc3BlYy5lbnRyeU5hbWUgfSk7XG4gICAgbWV0YS5jcmVhdGVEaXYoe1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtc3ViJyxcbiAgICAgIHRleHQ6IGAke3RoaXMuc3BlYy5uYW1lfSDCtyDni6znq4vmj5Lku7Yke3RoaXMuYnJva2VuID8gJyDCtyDlronoo4XkuI3lrozmlbTvvIzph43oo4XkuIDkuIsnIDogJyd9YCxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5o+P6L+w5LiO6K+05piOIC0tLS0tLS0tLS0gKi9cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IGNsczogJ2J6LWhvbWUtZXh0LWRlc2MnLCB0ZXh0OiBjb21wYW5pb25EZXNjKHRoaXMuc3BlYykgfSk7XG4gICAgY29udGVudEVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtbm90ZScsXG4gICAgICB0ZXh0OiAn5bey5ZyoIE9ic2lkaWFuIOekvuWMuuaPkuS7tuW4guWcuuS4iuaetuOAguS4jeeUqOi3s+WHuuWOu+aJvu+8mueCueS4i+mdoueahOaMiemSruWwseS8muijheWlveOAgeiHquWKqOWQr+eUqOW5tuaJk+W8gOOAgicsXG4gICAgfSk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOmYtuauteaPkOekuu+8iOWuieijheaXtuaJjeWHuueOsO+8iSAtLS0tLS0tLS0tICovXG4gICAgdGhpcy5zdGFnZUVsID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtc3RhZ2UnKTtcbiAgICB0aGlzLnN0YWdlRWwuaGlkZGVuID0gdHJ1ZTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5Yqo5L2cIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtYWN0aW9ucycpO1xuICAgIHRoaXMucmVwb0J0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgY2xzOiAnYnotaG9tZS1leHQtcmVwbycsIHRleHQ6ICdHaXRIdWInIH0pO1xuICAgIHRoaXMucmVwb0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgYWN0aW9ucy5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1leHQtc3BhY2VyJyB9KTtcbiAgICB0aGlzLmxhdGVyQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1sYXRlcicsIHRleHQ6ICfnqI3lkI4nIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4udHlwZSA9ICdidXR0b24nO1xuICAgIHRoaXMuaW5zdGFsbEJ0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LWluc3RhbGwnLFxuICAgICAgdGV4dDogdGhpcy5icm9rZW4gPyAn6YeN5paw5a6J6KOF5bm25omT5byAJyA6ICflronoo4XlubbmiZPlvIAnLFxuICAgIH0pO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi50eXBlID0gJ2J1dHRvbic7XG5cbiAgICB0aGlzLmluc3RhbGxCdG4ub25jbGljayA9ICgpID0+IHZvaWQgdGhpcy5kb0luc3RhbGwoKTtcbiAgICB0aGlzLmxhdGVyQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5yZXBvQnRuLm9uY2xpY2sgPSAoKSA9PiB3aW5kb3cub3Blbihjb21wYW5pb25SZXBvVXJsKHRoaXMuc3BlYyksICdfYmxhbmsnKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U3RhZ2UodGV4dDogc3RyaW5nLCB0b25lOiAnaW5mbycgfCAnd2FybicgfCAnYmFkJyA9ICdpbmZvJyk6IHZvaWQge1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLnN0YWdlRWwuc2V0VGV4dCh0ZXh0KTtcbiAgICB0aGlzLnN0YWdlRWwudG9nZ2xlQ2xhc3MoJ2lzLXdhcm4nLCB0b25lID09PSAnd2FybicpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtYmFkJywgdG9uZSA9PT0gJ2JhZCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0luc3RhbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMuYnVzeSkgcmV0dXJuO1xuICAgIHRoaXMuYnVzeSA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlcG9CdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflronoo4XkuK3igKYnKTtcbiAgICB0aGlzLnNldFN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgaW5zdGFsbENvbXBhbmlvbih0aGlzLmFwcCwgdGhpcy5zcGVjLCB7XG4gICAgICAgIG9uU3RhZ2U6ICh0ZXh0KSA9PiB0aGlzLnNldFN0YWdlKHRleHQpLFxuICAgICAgfSk7XG4gICAgICBpZiAoIXJlc3VsdC5lbmFibGVkKSB7XG4gICAgICAgIC8vIOS4ieS7tuWll+W3suiQveebmO+8jOWPquaYr+ayoeiDveiHquWKqOWQr+eUqO+8muivtOa4heWOu+WTquW8gO+8jOWIq+aKiuOAjOijheWlveS6huOAjeivtOaIkOOAjOijheWksei0peOAjVxuICAgICAgICB0aGlzLnNldFN0YWdlKGDlt7Loo4Xlpb0gJHtyZXN1bHQudmVyc2lvbn3vvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGAsICd3YXJuJyk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflrozmiJAnKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdGhpcy5jbG9zZSgpO1xuICAgICAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuYnVzeSA9IGZhbHNlO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNldFN0YWdlKCflt7Loo4Xlpb3vvIzmraPlnKjmiZPlvIDigKYnKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIGF3YWl0IHRoaXMub25JbnN0YWxsZWQoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gU3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKTtcbiAgICAgIHRoaXMuc2V0U3RhZ2UoYOWuieijheWksei0pe+8miR7bWVzc2FnZX1gLCAnYmFkJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn6YeN6K+VJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgfVxuICB9XG59XG5cbi8qIEdpdEh1YiBBYm91dCDnmoTkuK3mlofljp/mlofvvIjkuI4gYnog6aaW6aG15YWl5Y+j5ZCM5rqQ77yMMjAyNi0xMi0wMSDlr7nov4fvvIkgKi9cbmZ1bmN0aW9uIGNvbXBhbmlvbkRlc2Moc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHN3aXRjaCAoc3BlYy5pZCkge1xuICAgIGNhc2UgJ2J6LXJlYWRlcic6XG4gICAgICByZXR1cm4gJ+aKiiBPYnNpZGlhbiDlj5jmiJDkuIDkuKrog73or7vkuabnmoTlnLDmlrnjgILmoYzpnaLnq68gKyDnp7vliqjnq6/jgIHlpJrmoLzlvI/vvIjljIXmi6wgUERG77yM5ryr55S777yJ77yMJ1xuICAgICAgICArICflpJror63oqIDjgIFBSSDplJrlrprov73pl64gLyDlhajkuabpl67nrZQgLyDor63kuYnmkJzntKIgLyDnn6Xor4blupPjgIHnprvnur/lkKzkuabjgIHlj4zpk77vvIznu5/orqHvvIzmlbDmja7lhajpg6jmnKzlnLDjgIInO1xuICAgIGNhc2UgJ2J6LXJldmlldyc6XG4gICAgICByZXR1cm4gJ2J6IHJldmlldyDmiorliLbljaHjgIHmlbTljaHkuqTnu5kgQUnvvIzorqnkvaDkuJPms6jpmIXor7vkuI7lpI3kuaDjgIInXG4gICAgICAgICsgJ+WGhee9riBGU1JTIOmXtOmalOmHjeWkjeeul+azle+8jOS+neaNruiusOW/hueos+WumuaAp+WKqOaAgeaOkuacn++8jOW5tuaMieS9oOeahOWkjeS5oOiusOW9leiHqumAguW6lOaLn+WQiOWPguaVsOOAgidcbiAgICAgICAgKyAn55So5pu05bCR55qE5aSN5Lmg5qyh5pWw77yM6K6w5b6X5pu054mi44CCJztcbiAgICBjYXNlICdiei1iaWxsJzpcbiAgICAgIHJldHVybiAnQUkg6K6w6LSm5pys77yM5pu05b+r44CB5pu05YeG77yM5pu05oeC5L2g44CC6K6k5ZWG5oi344CB5qCH5rOo5YiG5q2n44CB57uZ5bu66K6u44CB5oiq5Zu+6YCf6K6w77yMJ1xuICAgICAgICArICfmlLbmlK/jgIHliIbnsbvjgIHorqLpmIXkuI7lvILluLjlhajmjozmj6HjgIInO1xuICAgIGRlZmF1bHQ6XG4gICAgICByZXR1cm4gc3BlYy5kZXNjO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQVdBLElBQUFBLG9CQUFzQzs7O0FDVS9CLElBQU0sa0JBQTBDO0FBQUEsRUFDckQsYUFBYTtBQUFBLEVBQ2IsYUFBYTtBQUFBLEVBQ2IsV0FBVztBQUNiO0FBRU8sSUFBTSxnQkFBNEM7QUFBQSxFQUN2RCxpQkFBaUIsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQzVELGdCQUFnQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDM0Qsa0JBQWtCLEVBQUUsTUFBTSxNQUFNLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUM1RCxvQkFBb0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQy9ELHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDaEUsb0JBQW9CLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUMvRCxrQkFBa0IsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQzdELHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDakUscUJBQXFCLEVBQUUsTUFBTSxNQUFNLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNoRSxxQkFBcUIsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2pFLHVCQUF1QixFQUFFLE1BQU0sUUFBUSxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDcEUsc0JBQXNCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNsRSxtQkFBbUIsRUFBRSxNQUFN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QUFBLElBQzFCO0FBQ0EsV0FBTyxLQUFLLEtBQUs7QUFDakIsV0FBTyxLQUFLLEtBQUs7QUFDakIsV0FBTyxLQUFLLEtBQUs7QUFDakIsV0FBTyxLQUFLLEtBQUs7QUFDakIsU0FBSyxLQUFLLFNBQVMsS0FBSyxJQUFJLEVBQUUsTUFBTSxDQUFDLE1BQU0sUUFBUSxNQUFNLG9CQUFvQixDQUFDLENBQUM7QUFBQSxFQUNqRjtBQUFBO0FBQUEsRUFJUSxnQkFBc0I7QUFDNUIsVUFBTSxTQUF1QjtBQUFBLE1BQzNCLFNBQVM7QUFBQSxNQUNULFVBQVUsQ0FBQyxVQUF1QjtBQUNoQyxhQUFLLFNBQVMsU0FBUyxLQUFLO0FBQzVCLGFBQUssVUFBVTtBQUFBLE1BQ2pCO0FBQUEsTUFDQSxZQUFZLENBQUMsT0FBZTtBQUMxQixhQUFLLFNBQVMsV0FBVyxFQUFFO0FBQzNCLGFBQUssVUFBVTtBQUFBLE1BQ2pCO0FBQUEsTUFDQSxpQkFBaUIsQ0FBQyxVQUFrQjtBQUNsQyxhQUFLLFNBQVMsa0JBQWtCLEtBQUs7QUFDckMsYUFBSyxVQUFVO0FBQUEsTUFDakI7QUFBQSxNQUNBLE1BQU0sTUFBTSxLQUFLLFNBQVMsS0FBSztBQUFBLE1BQy9CLE1BQU0sTUFBRztBQTcyQmY7QUE2MkJrQiwwQkFBSyxjQUFjLE1BQW5CLG1CQUFzQixLQUFLO0FBQUE7QUFBQSxJQUN6QztBQUNBLElBQUMsT0FBOEMsVUFBVSxJQUFJO0FBQUEsRUFDL0Q7QUFDRjtBQVNBLFNBQVMsYUFBYSxLQUFjLElBQXFCO0FBMTNCekQ7QUEyM0JFLFFBQU0sWUFBWSxnQ0FBcUMsYUFBckMsbUJBQStDO0FBQ2pFLFNBQU8sQ0FBQyxDQUFDLFlBQVksT0FBTyxVQUFVLGVBQWUsS0FBSyxVQUFVLEVBQUU7QUFDeEU7QUFFQSxTQUFTLE1BQU0sSUFBMkI7QUFDeEMsU0FBTyxJQUFJLFFBQVEsQ0FBQyxZQUFZLFdBQVcsU0FBUyxFQUFFLENBQUM7QUFDekQ7QUFFQSxlQUFlLGVBQWUsS0FBYyxJQUFZLFdBQXFDO0FBQzNGLFFBQU0sV0FBVyxLQUFLLElBQUksSUFBSTtBQUM5QixLQUFHO0FBQ0QsUUFBSSxhQUFhLEtBQUssRUFBRSxFQUFHLFFBQU87QUFDbEMsVUFBTSxNQUFNLEdBQUc7QUFBQSxFQUNqQixTQUFTLEtBQUssSUFBSSxJQUFJO0FBQ3RCLFNBQU8sYUFBYSxLQUFLLEVBQUU7QUFDN0I7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJfYSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJ0ZXh0IiwgInZlcnNpb24iLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImUiXQp9Cg==

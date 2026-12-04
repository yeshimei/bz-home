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
var WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
var pad2 = (n) => String(n).padStart(2, "0");
var Panel = class {
  constructor(api) {
    this.root = null;
    this.hostLabel = "浮窗";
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
    root.addEventListener("click", (e) => {
      var _a, _b;
      const target = e.target;
      if (target.closest("[data-home-copy]")) {
        (_b = (_a = this.api).duplicate) == null ? void 0 : _b.call(_a);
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
    if (this.floatSize) this.applyFloatSize(root, this.floatSize);
    if (this.floatPos) this.applyFloatPos(root, this.clampFloatPos(root, this.floatPos));
    else {
      root.classList.remove("bz-home-host--positioned");
      root.style.left = "";
      root.style.top = "";
    }
    this.raiseFloat();
    this.observeFloatResize(root);
    this.panel.setHostLabel(KIND_NAME.float);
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
    this.panel.setHostLabel(KIND_NAME.tab);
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
    this.panel.setHostLabel(KIND_NAME[this.kind]);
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
    dock.append(items, home);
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
    island.addEventListener("click", () => this.showFloat());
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
    rail.setAttribute("aria-label", "入口");
    rail.title = "入口";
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
      this.panel.setHostLabel(side === "left" ? KIND_NAME["edge-left"] : KIND_NAME["edge-right"]);
      this.plugin.refreshCompanionStates();
      this.panel.render();
    };
    const scheduleClose = () => {
      window.clearTimeout(this.edgeCloseTimer);
      this.edgeCloseTimer = window.setTimeout(() => edge.classList.remove("bz-home-edge--open"), 620);
    };
    rail.addEventListener("mouseenter", open);
    rail.addEventListener("click", open);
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
    this.panel.setHostLabel(this.kind === "edge-right" ? KIND_NAME["edge-right"] : KIND_NAME["edge-left"]);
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
      this.ribbonEl = this.plugin.addRibbonIcon("layout-grid", "入口", () => this.showFloat());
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
      el.title = "入口";
      el.addEventListener("click", () => this.showFloat());
      this.statusbarEl = el;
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
  /** 在当前激活视图的右上角加一枚操作图标（切 tab 时补挂新视图） */
  installHeaderAction() {
    const leaf = this.app.workspace.activeLeaf;
    const view = leaf == null ? void 0 : leaf.view;
    if (!(view == null ? void 0 : view.addAction) || this.headerViews.has(view)) return;
    this.headerViews.add(view);
    const el = view.addAction("layout-grid", "入口", () => this.showFloat());
    if (el) this.headerActions.push(el);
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
  beginDrag(e) {
    var _a;
    if (e.button !== 0) return;
    const root = this.panel.get();
    if (!root) return;
    e.preventDefault();
    e.stopPropagation();
    const grip = e.target.closest(".bzhm-grip");
    try {
      (_a = grip == null ? void 0 : grip.setPointerCapture) == null ? void 0 : _a.call(grip, e.pointerId);
    } catch (e2) {
    }
    const rect = root.getBoundingClientRect();
    const fromFloat = !!root.closest(".bz-home-float-layer");
    this.drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origin: { x: rect.left, y: rect.top },
      moved: false,
      fromFloat,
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
  async migrate(kind) {
    const root = this.panel.get();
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
      copyName: copy.name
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2tub3duLnRzIiwgInNyYy9yZWdpc3RyeS50cyIsICJzcmMvcGFuZWwudHMiLCAic3JjL2hvc3QvaG9zdC50cyIsICJzcmMvaG9zdC92aWV3LnRzIiwgInNyYy9zZXR0aW5ncy50cyIsICJzcmMvY29tcGFuaW9ucy50cyIsICJzcmMvdGFyZ2V0cy50cyIsICJzcmMvYWRkLWVudHJ5LW1vZGFsLnRzIiwgInNyYy9jb3B5LWVudHJpZXMtbW9kYWwudHMiLCAic3JjL2NvbmZpcm0tbW9kYWwudHMiLCAic3JjL2luc3RhbGwtbW9kYWwudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogYnogaG9tZSDigJQg6YCa55So5YWl5Y+jICsg5Y+v5YGc6Z2g5aSW5aOz44CCXG4gKlxuICog5pys6Lqr5LiN5riy5p+T5Lu75L2V5Z+f55qE5YaF5a6577ya5YWl5Y+j5p2l6Ieq44CM5YaF572u55qE5LiJ5Liq6YWN5aWX5o+S5Lu244CNK1xuICog44CM6Ieq5Yqo5Y+R546w5YW25LuW5o+S5Lu255qEICotb3BlbiDlkb3ku6TjgI0r44CM5omL5Yqo5re75Yqg55qE56yU6K6wL+aWh+S7ti/pk77mjqUv6ISa5pys44CNK1xuICog44CM5YW25LuW5o+S5Lu26YCa6L+HIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIg5Li75Yqo5rOo5YaM44CN44CCXG4gKlxuICog5q+P5Liq44CM5Ymv5pys44CN5piv5LiA5aWX54us56uL55qEIFBhbmVsICsgSG9zdE1hbmFnZXIgKyB2aWV3IHR5cGXvvJpcbiAqIOWkmuS7vemdouadv+WPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym+KApuKApu+8jFxuICog5q+P5Lu95Ymv5pys5ZCE6Ieq6ZqQ6JeP5LiN5ZCM55qE5YWl5Y+j44CCXG4gKi9cbmltcG9ydCB7IE5vdGljZSwgUGx1Z2luLCBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIEJSSURHRV9LRVksXG4gIEVudHJ5UmVnaXN0cnksXG4gIHR5cGUgQnpIb21lQnJpZGdlLFxuICB0eXBlIEJ6SG9tZUVudHJ5LFxuICB0eXBlIEVudHJ5VGFyZ2V0LFxuICB0eXBlIEVudHJ5VGFyZ2V0S2luZCxcbn0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBQYW5lbCB9IGZyb20gJy4vcGFuZWwnO1xuaW1wb3J0IHsgSG9zdE1hbmFnZXIgfSBmcm9tICcuL2hvc3QvaG9zdCc7XG5pbXBvcnQgeyBIb21lVmlldywgaG9tZVZpZXdUeXBlIH0gZnJvbSAnLi9ob3N0L3ZpZXcnO1xuaW1wb3J0IHsgQnpIb21lU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OUyxcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25CYWRnZSxcbiAgY29tcGFuaW9uT2YsXG4gIGVuYWJsZUNvbXBhbmlvbixcbiAgaXNDb21wYW5pb25IZWFsdGh5LFxuICByZWFkQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3BlYyxcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcbmltcG9ydCB7IENvbXBhbmlvbkluc3RhbGxNb2RhbCB9IGZyb20gJy4vaW5zdGFsbC1tb2RhbCc7XG5pbXBvcnQgeyBDT01QQU5JT05fT1JERVIgfSBmcm9tICcuL2tub3duJztcbmltcG9ydCB7XG4gIFRBUkdFVF9DT0xPUixcbiAgVEFSR0VUX0lDT04sXG4gIGJhZGdlT2ZUYXJnZXQsXG4gIGluZmVyVGFyZ2V0S2luZCxcbiAgaXNTYWZlRXh0ZXJuYWxVcmwsXG4gIG5hbWVGcm9tUGF0aCxcbiAgdGFyZ2V0T2YsXG59IGZyb20gJy4vdGFyZ2V0cyc7XG5pbXBvcnQgeyBBZGRFbnRyeU1vZGFsLCBGaWxlU3VnZ2VzdE1vZGFsIH0gZnJvbSAnLi9hZGQtZW50cnktbW9kYWwnO1xuaW1wb3J0IHsgQ29uZmlybU1vZGFsIH0gZnJvbSAnLi9jb25maXJtLW1vZGFsJztcbmltcG9ydCB7IENvcHlFbnRyaWVzTW9kYWwgfSBmcm9tICcuL2NvcHktZW50cmllcy1tb2RhbCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29weURhdGEge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ/OiBzdHJpbmc7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbiAgLyoqIOi/meS7veWJr+acrOS4jeaYvuekuueahOWFpeWPoyBpZCAqL1xuICBoaWRkZW4/OiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTdG9yZWRFbnRyeSB7XG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgaWNvbj86IHN0cmluZztcbiAgY29sb3I/OiBzdHJpbmc7XG4gIGRlc2M/OiBzdHJpbmc7XG4gIHRhcmdldDogRW50cnlUYXJnZXQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGx1Z2luRGF0YSB7XG4gIGNvcGllcz86IENvcHlEYXRhW107XG4gIGFjdGl2ZT86IHN0cmluZztcbiAgY3VzdG9tPzogU3RvcmVkRW50cnlbXTtcbiAgY29uZmlybVNjcmlwdHM/OiBib29sZWFuO1xuICAvKiog5pen54mI5Y2V6Z2i5p2/5a2X5q6177yM5LuF55So5LqO6L+B56e7ICovXG4gIGtpbmQ/OiBzdHJpbmc7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbiAgaGlkZGVuPzogc3RyaW5nW107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29weVJ1bnRpbWUge1xuICBkYXRhOiBDb3B5RGF0YTtcbiAgcGFuZWw6IFBhbmVsO1xuICBob3N0OiBIb3N0TWFuYWdlcjtcbn1cblxuLyoqIOWGhee9ruaPkuS7tuWFpeWPo+etieeahOWRveS7pOazqOWGjOS4iumZkO+8muWImuWQr+eUqOaXtiBjb21tYW5kcyDooajopoHnrYkgb25sb2FkIOi3keWujCAqL1xuY29uc3QgQ09NTUFORF9XQUlUX01TID0gMTIwMDA7XG4vKiog5omL5Yqo5YWl5Y+j5o6S5Zyo5YaF572u5Z+f5LmL5ZCO44CB6Ieq5Yqo5Y+R546w5ZG95Luk5LmL5YmNICovXG5jb25zdCBDVVNUT01fT1JERVIgPSA0MDA7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEJ6SG9tZVBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIHJlZ2lzdHJ5ID0gbmV3IEVudHJ5UmVnaXN0cnkoKTtcbiAgY29waWVzID0gbmV3IE1hcDxzdHJpbmcsIENvcHlSdW50aW1lPigpO1xuICBhY3RpdmVJZCA9ICdtYWluJztcbiAgcHJpdmF0ZSBkYXRhOiBQbHVnaW5EYXRhID0ge307XG4gIHByaXZhdGUgY29tcGFuaW9uU3RhdGVzID0gbmV3IE1hcDxzdHJpbmcsIENvbXBhbmlvblN0YXRlPigpO1xuICBwcml2YXRlIGNvbXBhbmlvblJlZnJlc2hBdCA9IDA7XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY3JpcHRDb25maXJtZWQgPSBmYWxzZTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5kYXRhID0gdGhpcy5ub3JtYWxpemVEYXRhKFxuICAgICAgKChhd2FpdCB0aGlzLmxvYWREYXRhKCkuY2F0Y2goKCkgPT4gbnVsbCkpIGFzIFBsdWdpbkRhdGEgfCBudWxsKSA/PyB7fSxcbiAgICApO1xuXG4gICAgdGhpcy5yZWdpc3RlckNvbXBhbmlvbnMoKTtcbiAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgdGhpcy5sb2FkQ3VzdG9tRW50cmllcygpO1xuXG4gICAgZm9yIChjb25zdCBjb3B5IG9mIHRoaXMuZGF0YS5jb3BpZXMgfHwgW10pIHRoaXMuY3JlYXRlUnVudGltZShjb3B5KTtcbiAgICB0aGlzLmFjdGl2ZUlkID0gdGhpcy5kYXRhLmFjdGl2ZSAmJiB0aGlzLmNvcGllcy5oYXModGhpcy5kYXRhLmFjdGl2ZSlcbiAgICAgID8gdGhpcy5kYXRhLmFjdGl2ZVxuICAgICAgOiAodGhpcy5jb3BpZXMua2V5cygpLm5leHQoKS52YWx1ZSB8fCAnbWFpbicpO1xuXG4gICAgLy8g5biD5bGA5bCx57uq5ZCO5YaN5omr5LiA5qyh77ya5Yir55qE5o+S5Lu25Y+v6IO95q+U5pys5o+S5Lu25pmaIG9ubG9hZO+8jOmCo+aXtuWRveS7pOihqOi/mOayoemTuua7oVxuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHtcbiAgICAgIHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyQ29tbWFuZHMoKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAoKSA9PiB7XG4gICAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpO1xuICAgIH0pKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdmaWxlLW1lbnUnLCAobWVudSwgZmlsZSkgPT4ge1xuICAgICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xuICAgICAgY29uc3Qga2luZCA9IGluZmVyVGFyZ2V0S2luZChmaWxlLnBhdGgpO1xuICAgICAgbWVudS5hZGRJdGVtKChpdGVtKSA9PiBpdGVtXG4gICAgICAgIC5zZXRUaXRsZSgn5re75Yqg5YiwIGJ6IGhvbWUnKVxuICAgICAgICAuc2V0SWNvbignbGF5b3V0LWdyaWQnKVxuICAgICAgICAub25DbGljaygoKSA9PiBuZXcgQWRkRW50cnlNb2RhbCh0aGlzLmFwcCwgdGhpcywge1xuICAgICAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aChmaWxlLnBhdGgpLFxuICAgICAgICAgIHBhdGg6IGZpbGUucGF0aCxcbiAgICAgICAgICBraW5kLFxuICAgICAgICB9KS5vcGVuKCkpKTtcbiAgICB9KSk7XG5cbiAgICB0aGlzLmluc3RhbGxCcmlkZ2UoKTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IEJ6SG9tZVNldHRpbmdUYWIodGhpcykpO1xuXG4gICAgZm9yIChjb25zdCBydCBvZiB0aGlzLmNvcGllcy52YWx1ZXMoKSkgYXdhaXQgcnQuaG9zdC5yZXN0b3JlKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICBvbnVubG9hZCgpOiB2b2lkIHtcbiAgICBpZiAoKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSkge1xuICAgICAgZGVsZXRlICh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV07XG4gICAgfVxuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHJ0Lmhvc3QuZGlzcG9zZSgpO1xuICAgIHRoaXMuZmx1c2hEYXRhKCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWJr+acrCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgdmlld1R5cGVPZihjb3B5SWQ6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGhvbWVWaWV3VHlwZShjb3B5SWQpO1xuICB9XG5cbiAgZ2V0Q29weURhdGEoY29weUlkOiBzdHJpbmcpOiBDb3B5RGF0YSB7XG4gICAgcmV0dXJuIHRoaXMuY29waWVzLmdldChjb3B5SWQpPy5kYXRhXG4gICAgICA/PyAodGhpcy5kYXRhLmNvcGllcyB8fCBbXSkuZmluZCgoYykgPT4gYy5pZCA9PT0gY29weUlkKVxuICAgICAgPz8geyBpZDogY29weUlkLCBuYW1lOiAn5Li76Z2i5p2/JyB9O1xuICB9XG5cbiAgY29weU5hbWUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkubmFtZTtcbiAgfVxuXG4gIGFjdGl2ZVJ1bnRpbWUoKTogQ29weVJ1bnRpbWUgfCBudWxsIHtcbiAgICBjb25zdCBydCA9IHRoaXMuY29waWVzLmdldCh0aGlzLmFjdGl2ZUlkKTtcbiAgICBpZiAocnQpIHJldHVybiBydDtcbiAgICBjb25zdCBmaXJzdCA9IHRoaXMuY29waWVzLnZhbHVlcygpLm5leHQoKTtcbiAgICByZXR1cm4gZmlyc3QuZG9uZSA/IG51bGwgOiBmaXJzdC52YWx1ZTtcbiAgfVxuXG4gIHNldEFjdGl2ZUNvcHkoY29weUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuY29waWVzLmhhcyhjb3B5SWQpIHx8IHRoaXMuYWN0aXZlSWQgPT09IGNvcHlJZCkgcmV0dXJuO1xuICAgIHRoaXMuYWN0aXZlSWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5kYXRhLmFjdGl2ZSA9IGNvcHlJZDtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgLyoqIOi/meS7veWJr+acrOWunumZheaYvuekuueahOWFpeWPo++8muWFqOWxgOazqOWGjOihqOWHj+WOu+acrOWJr+acrOmakOiXj+eahCBpZCAqL1xuICBlbnRyaWVzRm9yKGNvcHlJZDogc3RyaW5nKTogQnpIb21lRW50cnlbXSB7XG4gICAgY29uc3QgaGlkZGVuID0gbmV3IFNldCh0aGlzLmdldENvcHlEYXRhKGNvcHlJZCkuaGlkZGVuIHx8IFtdKTtcbiAgICByZXR1cm4gdGhpcy5yZWdpc3RyeS5saXN0KCkuZmlsdGVyKChlKSA9PiAhaGlkZGVuLmhhcyhlLmlkKSk7XG4gIH1cblxuICBwYXRjaENvcHkoY29weUlkOiBzdHJpbmcsIHBhdGNoOiBQYXJ0aWFsPENvcHlEYXRhPik6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuO1xuICAgIE9iamVjdC5hc3NpZ24ocnQuZGF0YSwgcGF0Y2gpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICBzZXRDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZywgaGlkZGVuOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm47XG4gICAgY29uc3Qgc2V0ID0gbmV3IFNldChydC5kYXRhLmhpZGRlbiB8fCBbXSk7XG4gICAgaWYgKGhpZGRlbikgc2V0LmFkZChlbnRyeUlkKTtcbiAgICBlbHNlIHNldC5kZWxldGUoZW50cnlJZCk7XG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbLi4uc2V0XTtcbiAgICBydC5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgaXNDb3B5RW50cnlIaWRkZW4oY29weUlkOiBzdHJpbmcsIGVudHJ5SWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAodGhpcy5nZXRDb3B5RGF0YShjb3B5SWQpLmhpZGRlbiB8fCBbXSkuaW5jbHVkZXMoZW50cnlJZCk7XG4gIH1cblxuICByZXNldENvcHlFbnRyaWVzKGNvcHlJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgcnQgPSB0aGlzLmNvcGllcy5nZXQoY29weUlkKTtcbiAgICBpZiAoIXJ0KSByZXR1cm47XG4gICAgcnQuZGF0YS5oaWRkZW4gPSBbXTtcbiAgICBydC5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgc2V0Q29weU5hbWUoY29weUlkOiBzdHJpbmcsIG5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgY29uc3QgbmV4dCA9IG5hbWUudHJpbSgpO1xuICAgIGlmICghcnQgfHwgIW5leHQpIHJldHVybjtcbiAgICBydC5kYXRhLm5hbWUgPSBuZXh0O1xuICAgIHJ0LnBhbmVsLnNldENvcHlOYW1lKG5leHQpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICAvKiog5aSN5Yi25LiA5Lu977ya5YWl5Y+j5pi+6ZqQ6Lef552A5rqQ5Ymv5pys77yM6JC95Zyo5rWu56qX77yM5L2N572u6ZSZ5byA5LiA54K5ICovXG4gIGR1cGxpY2F0ZUNvcHkoc291cmNlSWQ6IHN0cmluZyk6IENvcHlSdW50aW1lIHwgbnVsbCB7XG4gICAgY29uc3Qgc3JjID0gdGhpcy5jb3BpZXMuZ2V0KHNvdXJjZUlkKTtcbiAgICBpZiAoIXNyYykgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgaWQgPSB0aGlzLm5ld0NvcHlJZCgpO1xuICAgIGxldCBmbG9hdDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XG4gICAgaWYgKHNyYy5kYXRhLmZsb2F0KSBmbG9hdCA9IHsgeDogc3JjLmRhdGEuZmxvYXQueCArIDI4LCB5OiBzcmMuZGF0YS5mbG9hdC55ICsgMjggfTtcbiAgICBlbHNlIGlmIChzcmMuZGF0YS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICAvLyDmupDlia/mnKzku47msqHmi5bov4fvvJrmjInlroPlvZPliY3lsYXkuK3nmoTlrp7pmYXkvY3nva7plJnlvIDvvIzliKvorqnkuKTku73lrozlhajlj6DkvY9cbiAgICAgIGNvbnN0IHJlY3QgPSBzcmMucGFuZWwuZ2V0KCk/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHJlY3QpIGZsb2F0ID0geyB4OiByZWN0LnggKyAyOCwgeTogcmVjdC55ICsgMjggfTtcbiAgICB9XG4gICAgLy8g44CM5Li76Z2i5p2/IOWJr+acrCDlia/mnKzjgI3ov5nnp43lj6Dor43msqHmnInkv6Hmga/ph4/vvJrljrvmjonlsL7pg6jlia/mnKzmoIforrDvvIznlKjnvJblj7fpgJLlop5cbiAgICBjb25zdCBiYXNlID0gc3JjLmRhdGEubmFtZS5yZXBsYWNlKC9cXHMq5Ymv5pysKFxccytcXGQrKT8kLywgJycpIHx8IHNyYy5kYXRhLm5hbWU7XG4gICAgY29uc3QgY29weTogQ29weURhdGEgPSB7XG4gICAgICBpZCxcbiAgICAgIG5hbWU6IHRoaXMudW5pcXVlTmFtZShgJHtiYXNlfSDlia/mnKxgKSxcbiAgICAgIGtpbmQ6ICdmbG9hdCcsXG4gICAgICBmbG9hdCxcbiAgICAgIGZsb2F0U2l6ZTogc3JjLmRhdGEuZmxvYXRTaXplID8geyAuLi5zcmMuZGF0YS5mbG9hdFNpemUgfSA6IG51bGwsXG4gICAgICBoaWRkZW46IFsuLi4oc3JjLmRhdGEuaGlkZGVuIHx8IFtdKV0sXG4gICAgfTtcbiAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHkpO1xuICAgIHRoaXMuYWN0aXZlSWQgPSBpZDtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIHJ0Lmhvc3Quc2hvd0Zsb2F0KCk7XG4gICAgbmV3IE5vdGljZShg5bey5aSN5Yi25Li644CMJHtjb3B5Lm5hbWV944CNYCk7XG4gICAgcmV0dXJuIHJ0O1xuICB9XG5cbiAgLyoqIOaWsOW7uuS4gOS7veepuuWJr+acrO+8mum7mOiupOaYvuekuuWFqOmDqOWFpeWPoyAqL1xuICBjcmVhdGVDb3B5KCk6IENvcHlSdW50aW1lIHtcbiAgICBjb25zdCBjb3B5OiBDb3B5RGF0YSA9IHtcbiAgICAgIGlkOiB0aGlzLm5ld0NvcHlJZCgpLFxuICAgICAgbmFtZTogdGhpcy51bmlxdWVOYW1lKCfpnaLmnb8nKSxcbiAgICAgIGtpbmQ6ICdmbG9hdCcsXG4gICAgICBmbG9hdDogbnVsbCxcbiAgICAgIGZsb2F0U2l6ZTogbnVsbCxcbiAgICAgIGhpZGRlbjogW10sXG4gICAgfTtcbiAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlUnVudGltZUFmdGVySW5zZXJ0KGNvcHkpO1xuICAgIHRoaXMuYWN0aXZlSWQgPSBjb3B5LmlkO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgcnQuaG9zdC5zaG93RmxvYXQoKTtcbiAgICByZXR1cm4gcnQ7XG4gIH1cblxuICAvKiog5YWI6JC96L+bIGRhdGEuY29waWVz77yM5YaN5bu6IHJ1bnRpbWXvvJpIb3N0TWFuYWdlciDmnoTpgKDml7bopoHku47mlbDmja7ph4zmjqXkvY/kvY3nva7lkozlsLrlr7ggKi9cbiAgcHJpdmF0ZSBjcmVhdGVSdW50aW1lQWZ0ZXJJbnNlcnQoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XG4gICAgdGhpcy5kYXRhLmNvcGllcyA9IFsuLi4odGhpcy5kYXRhLmNvcGllcyB8fCBbXSksIGNvcHldO1xuICAgIHJldHVybiB0aGlzLmNyZWF0ZVJ1bnRpbWUoY29weSk7XG4gIH1cblxuICBkZWxldGVDb3B5KGNvcHlJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMuY29waWVzLnNpemUgPD0gMSkge1xuICAgICAgbmV3IE5vdGljZSgn6Iez5bCR55WZ5LiA5Liq6Z2i5p2/77yM5LiN6IO95Yig6Zmk5pyA5ZCO5LiA5LiqJyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IHJ0ID0gdGhpcy5jb3BpZXMuZ2V0KGNvcHlJZCk7XG4gICAgaWYgKCFydCkgcmV0dXJuIGZhbHNlO1xuICAgIHJ0Lmhvc3QuZGVzdHJveSgpO1xuICAgIHRoaXMuY29waWVzLmRlbGV0ZShjb3B5SWQpO1xuICAgIHRoaXMuZGF0YS5jb3BpZXMgPSAodGhpcy5kYXRhLmNvcGllcyB8fCBbXSkuZmlsdGVyKChjKSA9PiBjLmlkICE9PSBjb3B5SWQpO1xuICAgIGlmICh0aGlzLmFjdGl2ZUlkID09PSBjb3B5SWQpIHRoaXMuYWN0aXZlSWQgPSB0aGlzLmNvcGllcy5rZXlzKCkubmV4dCgpLnZhbHVlIHx8ICdtYWluJztcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIG5ldyBOb3RpY2UoYOW3suWIoOmZpOOAjCR7cnQuZGF0YS5uYW1lfeOAjWApO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBuZXdDb3B5SWQoKTogc3RyaW5nIHtcbiAgICBsZXQgaWQgPSBgY29weS0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfWA7XG4gICAgbGV0IG4gPSAyO1xuICAgIHdoaWxlICh0aGlzLmNvcGllcy5oYXMoaWQpKSBpZCA9IGBjb3B5LSR7RGF0ZS5ub3coKS50b1N0cmluZygzNil9LSR7bisrfWA7XG4gICAgcmV0dXJuIGlkO1xuICB9XG5cbiAgcHJpdmF0ZSB1bmlxdWVOYW1lKGJhc2U6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgY29uc3QgbmFtZXMgPSBuZXcgU2V0KFsuLi50aGlzLmNvcGllcy52YWx1ZXMoKV0ubWFwKChyKSA9PiByLmRhdGEubmFtZSkpO1xuICAgIGlmICghbmFtZXMuaGFzKGJhc2UpKSByZXR1cm4gYmFzZTtcbiAgICBsZXQgbiA9IDI7XG4gICAgd2hpbGUgKG5hbWVzLmhhcyhgJHtiYXNlfSAke259YCkpIG4gKz0gMTtcbiAgICByZXR1cm4gYCR7YmFzZX0gJHtufWA7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZVJ1bnRpbWUoY29weTogQ29weURhdGEpOiBDb3B5UnVudGltZSB7XG4gICAgY29uc3QgcGFuZWwgPSBuZXcgUGFuZWwoe1xuICAgICAgZW50cmllczogKCkgPT4gdGhpcy5lbnRyaWVzRm9yKGNvcHkuaWQpLFxuICAgICAgcnVuOiAoZW50cnkpID0+IHRoaXMucnVuRW50cnkoZW50cnksIGNvcHkuaWQpLFxuICAgICAgYmFkZ2U6IChlbnRyeSkgPT4gdGhpcy5iYWRnZU9mKGVudHJ5KSxcbiAgICAgIGRpbTogKGVudHJ5KSA9PiB0aGlzLmlzRGltKGVudHJ5KSxcbiAgICAgIGR1cGxpY2F0ZTogKCkgPT4gdGhpcy5kdXBsaWNhdGVDb3B5KGNvcHkuaWQpLFxuICAgICAgY29weU5hbWU6IGNvcHkubmFtZSxcbiAgICB9KTtcbiAgICBjb25zdCBob3N0ID0gbmV3IEhvc3RNYW5hZ2VyKHRoaXMsIHBhbmVsLCBjb3B5LmlkKTtcbiAgICBjb25zdCBydDogQ29weVJ1bnRpbWUgPSB7IGRhdGE6IGNvcHksIHBhbmVsLCBob3N0IH07XG4gICAgdGhpcy5jb3BpZXMuc2V0KGNvcHkuaWQsIHJ0KTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhcbiAgICAgIHRoaXMudmlld1R5cGVPZihjb3B5LmlkKSxcbiAgICAgIChsZWFmKSA9PiBuZXcgSG9tZVZpZXcobGVhZiwgaG9zdCwgdGhpcy52aWV3VHlwZU9mKGNvcHkuaWQpLCAoKSA9PiB0aGlzLmNvcHlOYW1lKGNvcHkuaWQpKSxcbiAgICApO1xuICAgIHJldHVybiBydDtcbiAgfVxuXG4gIHJlbmRlckFsbCgpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMuY29waWVzLnZhbHVlcygpKSBydC5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWl5Y+j5omn6KGMIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBhc3luYyBydW5FbnRyeShlbnRyeTogQnpIb21lRW50cnksIGNvcHlJZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zZXRBY3RpdmVDb3B5KGNvcHlJZCk7XG4gICAgaWYgKGVudHJ5LnJ1bikge1xuICAgICAgYXdhaXQgZW50cnkucnVuKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHRhcmdldCA9IHRhcmdldE9mKGVudHJ5KTtcbiAgICBpZiAoIXRhcmdldCkge1xuICAgICAgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjeayoeaciemFjee9ruaJp+ihjOebruagh2ApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGFyZ2V0LmtpbmQgPT09ICdjb21tYW5kJykge1xuICAgICAgaWYgKCF0YXJnZXQuY29tbWFuZCkge1xuICAgICAgICBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN57y65bCR5ZG95LukYCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGNvbW1hbmRzID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMge1xuICAgICAgICAgIGNvbW1hbmRzOiB7IGV4ZWN1dGVDb21tYW5kQnlJZDogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfTtcbiAgICAgICAgfSkuY29tbWFuZHM7XG4gICAgICAgIGNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZCh0YXJnZXQuY29tbWFuZCk7XG4gICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoYOaJp+ihjOOAjCR7ZW50cnkubmFtZX3jgI3lpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ2xpbmsnKSB7XG4gICAgICBhd2FpdCB0aGlzLm9wZW5FeHRlcm5hbCh0YXJnZXQudXJsIHx8ICcnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRhcmdldC5raW5kID09PSAnc2NyaXB0Jykge1xuICAgICAgYXdhaXQgdGhpcy5ydW5TY3JpcHQoZW50cnksIHRhcmdldCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMub3BlblZhdWx0VGFyZ2V0KGVudHJ5LCB0YXJnZXQpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuVmF1bHRUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5LCB0YXJnZXQ6IEVudHJ5VGFyZ2V0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgcGF0aCA9IHRhcmdldC5wYXRoIHx8ICcnO1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkge1xuICAgICAgbmV3IE5vdGljZShg5om+5LiN5Yiw5paH5Lu277yaJHtwYXRoIHx8ICfvvIjnqbrot6/lvoTvvIknfWApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgbGVhZiA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICAgIGF3YWl0IGxlYWYub3BlbkZpbGUoZmlsZSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc3QgZmFsbGJhY2sgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7XG4gICAgICAgIG9wZW5XaXRoRGVmYXVsdEFwcD86IChwYXRoOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xuICAgICAgfSkub3BlbldpdGhEZWZhdWx0QXBwO1xuICAgICAgaWYgKHR5cGVvZiBmYWxsYmFjayA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICB0cnkge1xuICAgICAgICAgIGF3YWl0IGZhbGxiYWNrLmNhbGwodGhpcy5hcHAsIHBhdGgpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgLyog6JC95Yiw5LiL6Z2i57uf5LiA5o+Q56S6ICovXG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gOOAjCR7ZW50cnkubmFtZX3jgI3lpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuRXh0ZXJuYWwocmF3OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB1cmwgPSByYXcudHJpbSgpO1xuICAgIGlmICghaXNTYWZlRXh0ZXJuYWxVcmwodXJsKSkge1xuICAgICAgbmV3IE5vdGljZSgn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0byDpk77mjqUnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgcmVxID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgcmVxdWlyZT86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0pLnJlcXVpcmU7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGVsZWN0cm9uID0gcmVxPy4oJ2VsZWN0cm9uJykgYXMgeyBzaGVsbD86IHsgb3BlbkV4dGVybmFsPzogKHU6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9IH0gfCB1bmRlZmluZWQ7XG4gICAgICBpZiAoZWxlY3Ryb24/LnNoZWxsPy5vcGVuRXh0ZXJuYWwpIHtcbiAgICAgICAgYXdhaXQgZWxlY3Ryb24uc2hlbGwub3BlbkV4dGVybmFsKHVybCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOahjOmdouerr+aLv+S4jeWIsCBlbGVjdHJvbiDlsLHpgIDlm54gd2luZG93Lm9wZW4gKi9cbiAgICB9XG4gICAgd2luZG93Lm9wZW4odXJsLCAnX2JsYW5rJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJ1blNjcmlwdChlbnRyeTogQnpIb21lRW50cnksIHRhcmdldDogRW50cnlUYXJnZXQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBwYXRoID0gdGFyZ2V0LnBhdGggfHwgJyc7XG4gICAgaWYgKCFwYXRoLnRvTG93ZXJDYXNlKCkuZW5kc1dpdGgoJy5qcycpKSB7XG4gICAgICBuZXcgTm90aWNlKCfohJrmnKzlhaXlj6Plj6rmiafooYwgLmpzIOaWh+S7ticpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaJvuS4jeWIsOiEmuacrO+8miR7cGF0aH1gKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMuZGF0YS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2UgJiYgIXRoaXMuc2NyaXB0Q29uZmlybWVkKSB7XG4gICAgICBjb25zdCBvayA9IGF3YWl0IHRoaXMuY29uZmlybVNjcmlwdChlbnRyeS5uYW1lLCBwYXRoKTtcbiAgICAgIGlmICghb2spIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgcmVxID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgcmVxdWlyZT86IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0pLnJlcXVpcmU7XG4gICAgaWYgKHR5cGVvZiByZXEgIT09ICdmdW5jdGlvbicpIHtcbiAgICAgIG5ldyBOb3RpY2UoJ+W9k+WJjeeOr+Wig+S4jeaUr+aMgeaJp+ihjOiEmuacrO+8iOmcgOimgeahjOmdouerr++8iScpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3Qgc291cmNlID0gYXdhaXQgdGhpcy5hcHAudmF1bHQucmVhZChmaWxlKTtcbiAgICAgIGNvbnN0IHJ1bm5lciA9IG5ldyBGdW5jdGlvbihcbiAgICAgICAgJ2FwcCcsXG4gICAgICAgICdlbnRyeScsXG4gICAgICAgICdyZXF1aXJlJyxcbiAgICAgICAgYFwidXNlIHN0cmljdFwiO1xcbnJldHVybiAoYXN5bmMgKCkgPT4ge1xcbiR7c291cmNlfVxcbn0pKCk7YCxcbiAgICAgICk7XG4gICAgICBhd2FpdCBydW5uZXIuY2FsbCh0aGlzLCB0aGlzLmFwcCwgZW50cnksIHJlcSk7XG4gICAgICBuZXcgTm90aWNlKGDohJrmnKzlt7LmiafooYzvvJoke2VudHJ5Lm5hbWV9YCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOiEmuacrOaJp+ihjOWksei0pScsIGUpO1xuICAgICAgbmV3IE5vdGljZShg6ISa5pys5omn6KGM5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY29uZmlybVNjcmlwdChuYW1lOiBzdHJpbmcsIHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICAgIGNvbnN0IGZpbmlzaCA9IChvazogYm9vbGVhbikgPT4ge1xuICAgICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgcmVzb2x2ZShvayk7XG4gICAgICB9O1xuICAgICAgbmV3IENvbmZpcm1Nb2RhbCh0aGlzLmFwcCwge1xuICAgICAgICB0aXRsZTogJ+aJp+ihjOW6k+WGheiEmuacrCcsXG4gICAgICAgIGJvZHk6IGDjgIwke25hbWV944CN5Lya5omn6KGMICR7cGF0aH0g6YeM55qEIEphdmFTY3JpcHTjgILohJrmnKzog73or7vlhpnmnKzmnLrmlofku7bjgIHosIPnlKggT2JzaWRpYW4gQVBJ77yMYFxuICAgICAgICAgICsgJ+WPqui/kOihjOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgICAgIGN0YTogJ+aJp+ihjCcsXG4gICAgICAgIG9uQ29uZmlybTogKCkgPT4gZmluaXNoKHRydWUpLFxuICAgICAgICBvbkNhbmNlbDogKCkgPT4gZmluaXNoKGZhbHNlKSxcbiAgICAgIH0pLm9wZW4oKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5omL5Yqo5YaF5a655YWl5Y+jIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBhZGRFbnRyeUZyb21Gb3JtKGZvcm06IHtcbiAgICBuYW1lOiBzdHJpbmc7XG4gICAga2luZDogRW50cnlUYXJnZXRLaW5kO1xuICAgIHBhdGg/OiBzdHJpbmc7XG4gICAgdXJsPzogc3RyaW5nO1xuICAgIGljb24/OiBzdHJpbmc7XG4gICAgZGVzYz86IHN0cmluZztcbiAgfSk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IG5hbWUgPSBmb3JtLm5hbWUudHJpbSgpO1xuICAgIGlmICghbmFtZSkge1xuICAgICAgbmV3IE5vdGljZSgn57uZ5YWl5Y+j6LW35Liq5ZCN5a2XJyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGxldCB0YXJnZXQ6IEVudHJ5VGFyZ2V0O1xuICAgIGlmIChmb3JtLmtpbmQgPT09ICdjb21tYW5kJykge1xuICAgICAgY29uc3QgY29tbWFuZCA9IChmb3JtLnBhdGggfHwgJycpLnRyaW0oKTtcbiAgICAgIGlmICghY29tbWFuZCkge1xuICAgICAgICBuZXcgTm90aWNlKCflkb3ku6TlhaXlj6PpnIDopoHlkb3ku6QgaWQnKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgdGFyZ2V0ID0geyBraW5kOiAnY29tbWFuZCcsIGNvbW1hbmQgfTtcbiAgICB9IGVsc2UgaWYgKGZvcm0ua2luZCA9PT0gJ2xpbmsnKSB7XG4gICAgICBjb25zdCB1cmwgPSAoZm9ybS51cmwgfHwgJycpLnRyaW0oKTtcbiAgICAgIGlmICghaXNTYWZlRXh0ZXJuYWxVcmwodXJsKSkge1xuICAgICAgICBuZXcgTm90aWNlKCfpk77mjqXlj6rmlK/mjIEgaHR0cChzKSAvIG9ic2lkaWFuIC8gbWFpbHRvJyk7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIHRhcmdldCA9IHsga2luZDogJ2xpbmsnLCB1cmwgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgcGF0aCA9IChmb3JtLnBhdGggfHwgJycpLnRyaW0oKTtcbiAgICAgIGlmICghcGF0aCkge1xuICAgICAgICBuZXcgTm90aWNlKCflhYjpgInkuIDkuKrlupPlhoXmlofku7YnKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgaWYgKGZvcm0ua2luZCA9PT0gJ3NjcmlwdCcgJiYgIXBhdGgudG9Mb3dlckNhc2UoKS5lbmRzV2l0aCgnLmpzJykpIHtcbiAgICAgICAgbmV3IE5vdGljZSgn6ISa5pys5YWl5Y+j5Y+q5o6l5Y+XIC5qcyDmlofku7YnKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgdGFyZ2V0ID0geyBraW5kOiBmb3JtLmtpbmQsIHBhdGggfTtcbiAgICB9XG4gICAgY29uc3Qgc3RvcmVkOiBTdG9yZWRFbnRyeSA9IHtcbiAgICAgIGlkOiBgdXNlci0ke0RhdGUubm93KCkudG9TdHJpbmcoMzYpfS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDYpfWAsXG4gICAgICBuYW1lLFxuICAgICAgaWNvbjogZm9ybS5pY29uIHx8IFRBUkdFVF9JQ09OW2Zvcm0ua2luZF0sXG4gICAgICBjb2xvcjogVEFSR0VUX0NPTE9SW2Zvcm0ua2luZF0sXG4gICAgICBkZXNjOiBmb3JtLmRlc2MgfHwgKHRhcmdldC5raW5kID09PSAnbGluaycgPyB0YXJnZXQudXJsIDogdGFyZ2V0LnBhdGgpIHx8ICcnLFxuICAgICAgdGFyZ2V0LFxuICAgIH07XG4gICAgdGhpcy5kYXRhLmN1c3RvbSA9IFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSksIHN0b3JlZF07XG4gICAgdGhpcy5yZWdpc3RlclN0b3JlZEVudHJ5KHN0b3JlZCwgKHRoaXMuZGF0YS5jdXN0b20ubGVuZ3RoIC0gMSkpO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICBuZXcgTm90aWNlKGDlt7Lmt7vliqDlhaXlj6PjgIwke25hbWV944CNYCk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICByZW1vdmVDdXN0b21FbnRyeShlbnRyeUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEuY3VzdG9tID0gKHRoaXMuZGF0YS5jdXN0b20gfHwgW10pLmZpbHRlcigoZSkgPT4gZS5pZCAhPT0gZW50cnlJZCk7XG4gICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyKGVudHJ5SWQpO1xuICAgIGZvciAoY29uc3QgcnQgb2YgdGhpcy5jb3BpZXMudmFsdWVzKCkpIHtcbiAgICAgIGlmICgocnQuZGF0YS5oaWRkZW4gfHwgW10pLmluY2x1ZGVzKGVudHJ5SWQpKSB7XG4gICAgICAgIHJ0LmRhdGEuaGlkZGVuID0gKHJ0LmRhdGEuaGlkZGVuIHx8IFtdKS5maWx0ZXIoKGlkKSA9PiBpZCAhPT0gZW50cnlJZCk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgfVxuXG4gIGlzQ3VzdG9tRW50cnkoZW50cnlJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuICh0aGlzLmRhdGEuY3VzdG9tIHx8IFtdKS5zb21lKChlKSA9PiBlLmlkID09PSBlbnRyeUlkKTtcbiAgfVxuXG4gIGdldEN1c3RvbUVudHJpZXMoKTogU3RvcmVkRW50cnlbXSB7XG4gICAgcmV0dXJuIFsuLi4odGhpcy5kYXRhLmN1c3RvbSB8fCBbXSldO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkQ3VzdG9tRW50cmllcygpOiB2b2lkIHtcbiAgICAodGhpcy5kYXRhLmN1c3RvbSB8fCBbXSkuZm9yRWFjaCgoZW50cnksIGluZGV4KSA9PiB0aGlzLnJlZ2lzdGVyU3RvcmVkRW50cnkoZW50cnksIGluZGV4KSk7XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyU3RvcmVkRW50cnkoZW50cnk6IFN0b3JlZEVudHJ5LCBpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RyeS5yZWdpc3Rlcih7XG4gICAgICBpZDogZW50cnkuaWQsXG4gICAgICBuYW1lOiBlbnRyeS5uYW1lLFxuICAgICAgaWNvbjogZW50cnkuaWNvbiB8fCBUQVJHRVRfSUNPTltlbnRyeS50YXJnZXQua2luZF0sXG4gICAgICBjb2xvcjogZW50cnkuY29sb3IgfHwgVEFSR0VUX0NPTE9SW2VudHJ5LnRhcmdldC5raW5kXSxcbiAgICAgIGRlc2M6IGVudHJ5LmRlc2MsXG4gICAgICB0YXJnZXQ6IGVudHJ5LnRhcmdldCxcbiAgICAgIG93bmVyOiAndXNlcicsXG4gICAgICBvcmRlcjogQ1VTVE9NX09SREVSICsgaW5kZXgsXG4gICAgfSk7XG4gIH1cblxuICAvKiog6K6+572u6aG144CM5re75Yqg5YWl5Y+j44CN77ya5YWI6YCJ5paH5Lu25YaN5byA6KGo5Y2VICovXG4gIHBpY2tGaWxlRm9yRW50cnkob25BZGRlZD86ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBuZXcgRmlsZVN1Z2dlc3RNb2RhbCh0aGlzLmFwcCwgKGZpbGUpID0+IHtcbiAgICAgIG5ldyBBZGRFbnRyeU1vZGFsKHRoaXMuYXBwLCB0aGlzLCB7XG4gICAgICAgIG5hbWU6IG5hbWVGcm9tUGF0aChmaWxlLnBhdGgpLFxuICAgICAgICBwYXRoOiBmaWxlLnBhdGgsXG4gICAgICAgIGtpbmQ6IGluZmVyVGFyZ2V0S2luZChmaWxlLnBhdGgpLFxuICAgICAgfSwgb25BZGRlZCkub3BlbigpO1xuICAgIH0pLm9wZW4oKTtcbiAgfVxuXG4gIG9wZW5Db3B5RW50cmllcyhjb3B5SWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5jb3BpZXMuaGFzKGNvcHlJZCkpIHJldHVybjtcbiAgICBuZXcgQ29weUVudHJpZXNNb2RhbCh0aGlzLmFwcCwgdGhpcywgY29weUlkKS5vcGVuKCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWGhee9ruS4ieS4qumFjeWll+aPkuS7tiAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgLyoqIOS4ieadoeWGhee9ruWFpeWPo++8muWQjeWtlyAvIOWbvuaghyAvIOWRveS7pOWbuuWumu+8jOeKtuaAgeW8guatpeihpeS4iu+8iOWFiOa4suafk++8jOivu+WujOWGjeeBsO+8iSAqL1xuICBwcml2YXRlIHJlZ2lzdGVyQ29tcGFuaW9ucygpOiB2b2lkIHtcbiAgICBDT01QQU5JT05TLmZvckVhY2goKHNwZWMpID0+IHtcbiAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoe1xuICAgICAgICBpZDogc3BlYy5pZCxcbiAgICAgICAgbmFtZTogc3BlYy5lbnRyeU5hbWUsXG4gICAgICAgIGljb246IHNwZWMuaWNvbixcbiAgICAgICAgY29sb3I6IENPTVBBTklPTl9DT0xPUltzcGVjLmlkXSxcbiAgICAgICAgZGVzYzogc3BlYy5kZXNjLFxuICAgICAgICBvd25lcjogJ2NvbXBhbmlvbicsXG4gICAgICAgIG9yZGVyOiBDT01QQU5JT05fT1JERVJbc3BlYy5pZF0gPz8gOTAwLFxuICAgICAgICBydW46ICgpID0+IHZvaWQgdGhpcy5vcGVuQ29tcGFuaW9uKHNwZWMpLFxuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICAvKiog6KGM5bC+54Gw5a2X77ya5YaF572u5o+S5Lu255yL5a6J6KOF54q25oCB77yb5YaF5a655YWl5Y+j5qCH57G75Z6LICovXG4gIHByaXZhdGUgYmFkZ2VPZihlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICAgIGNvbnN0IHNwZWMgPSBjb21wYW5pb25PZihlbnRyeS5pZCk7XG4gICAgaWYgKHNwZWMpIHJldHVybiBjb21wYW5pb25CYWRnZSh0aGlzLmNvbXBhbmlvblN0YXRlcy5nZXQoZW50cnkuaWQpLCBzcGVjKTtcbiAgICByZXR1cm4gYmFkZ2VPZlRhcmdldChlbnRyeSk7XG4gIH1cblxuICAvKiog5Y+q5pyJ44CM5rKh6KOF5aW944CN5omN54Gw77yI6KOF5LqG5L2G56aB55So552A5LiN54Gw77yM5LiOIGJ6IOmmlumhteWQjOWIpOaNru+8iSAqL1xuICBwcml2YXRlIGlzRGltKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xuICAgIGlmICghY29tcGFuaW9uT2YoZW50cnkuaWQpKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3Qgc3RhdGUgPSB0aGlzLmNvbXBhbmlvblN0YXRlcy5nZXQoZW50cnkuaWQpO1xuICAgIHJldHVybiAhIXN0YXRlICYmICFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpO1xuICB9XG5cbiAgLyoqIOivu+S4ieS4quaPkuS7tueahOacrOacuueKtuaAge+8iOivu+ebmOWksei0peS/neaMgeeOsOeKtu+8jOeCueWFpeWPo+aXtuS8miBmcmVzaCDph43mn6XvvIkgKi9cbiAgcHJpdmF0ZSBhc3luYyByZWZyZXNoQ29tcGFuaW9ucygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChDT01QQU5JT05TLm1hcChhc3luYyAoc3BlYykgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgdGhpcy5jb21wYW5pb25TdGF0ZXMuc2V0KHNwZWMuaWQsIGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZSh0aGlzLmFwcCwgc3BlYykpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8qIOWNleS4quWksei0peS4jei/nue0r+WPpuWkluS4pOS4qiAqL1xuICAgICAgfVxuICAgIH0pKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICB9XG5cbiAgLyoqIOmdouadv+avj+asoeaYvuekuuaXtuihpeS4gOasoeeKtuaAge+8iOWuieijhSAvIOWQr+eUqOWQjuS4jeW/hemHjeW8gOaPkuS7tu+8ie+8mzQg56eS5YaF5LiN6YeN5aSN6K+755uYICovXG4gIHJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gRGF0ZS5ub3coKTtcbiAgICBpZiAobm93IC0gdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPCA0MDAwKSByZXR1cm47XG4gICAgdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPSBub3c7XG4gICAgLy8g6aG65bim6KGl5omr5YWl5Y+j77ya55So5oi35Y+v6IO95Zyo6Z2i5p2/5YWz552A55qE5pe25YCZ5ZCv55So5LqG5Yir55qE5o+S5Lu2XG4gICAgY29uc3QgYWRkZWQgPSB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgaWYgKGFkZGVkID4gMCkgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcbiAgfVxuXG4gIC8qKiDngrnlhoXnva7lhaXlj6PvvJrmsqHoo4Ug4oaSIOWuieijheeql++8m+ijheS6huayoeWQr+eUqCDihpIg5YWI5ZCv55So77yb5YaN5omn6KGM5a+55pa55ZG95LukICovXG4gIHByaXZhdGUgYXN5bmMgb3BlbkNvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgbGV0IHN0YXRlOiBDb21wYW5pb25TdGF0ZTtcbiAgICB0cnkge1xuICAgICAgc3RhdGUgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUodGhpcy5hcHAsIHNwZWMpO1xuICAgICAgdGhpcy5jb21wYW5pb25TdGF0ZXMuc2V0KHNwZWMuaWQsIHN0YXRlKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHN0YXRlID0geyBpZDogc3BlYy5pZCwgZGlyOiAnJywgaW5zdGFsbGVkOiBmYWxzZSwgdmVyc2lvbjogJycsIGVuYWJsZWQ6IGZhbHNlLCBicm9rZW46IGZhbHNlIH07XG4gICAgfVxuICAgIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkge1xuICAgICAgdGhpcy5oaWRlRm9yTGF1bmNoKCk7XG4gICAgICBuZXcgQ29tcGFuaW9uSW5zdGFsbE1vZGFsKHtcbiAgICAgICAgYXBwOiB0aGlzLmFwcCxcbiAgICAgICAgc3BlYyxcbiAgICAgICAgYnJva2VuOiBzdGF0ZS5icm9rZW4sXG4gICAgICAgIG9uSW5zdGFsbGVkOiAoKSA9PiB0aGlzLmxhdW5jaENvbXBhbmlvbihzcGVjKSxcbiAgICAgIH0pLm9wZW4oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgLy8g44CM5byA5YWz5YaZ552A5byA44CB5a6e5L6L5YW25a6e5rKh5Yqg6L2944CN5Lmf6KaB6LWw5LiA6YGN5ZCv55So77yI55yf5py65a6e5rWL5Lya56Kw5Yiw77yJXG4gICAgY29uc3QgbG9hZGVkID0gISEodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7IHBsdWdpbnM/OiB7IHBsdWdpbnM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9IH0pXG4gICAgICAucGx1Z2lucz8ucGx1Z2lucz8uW3NwZWMuaWRdO1xuICAgIGlmICghc3RhdGUuZW5hYmxlZCB8fCAhbG9hZGVkKSB7XG4gICAgICBjb25zdCBvayA9IGF3YWl0IGVuYWJsZUNvbXBhbmlvbih0aGlzLmFwcCwgc3BlYyk7XG4gICAgICBpZiAoIW9rKSB7XG4gICAgICAgIG5ldyBOb3RpY2UoYCR7c3BlYy5uYW1lfSDlt7Llronoo4XvvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGApO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB2b2lkIHRoaXMucmVmcmVzaENvbXBhbmlvbnMoKTtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5sYXVuY2hDb21wYW5pb24oc3BlYyk7XG4gIH1cblxuICAvKiog6K6p5L2NIOKGkiDnrYnlr7nmlrnlkb3ku6Tms6jlhowg4oaSIOaJp+ihjCAqL1xuICBwcml2YXRlIGFzeW5jIGxhdW5jaENvbXBhbmlvbihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5oaWRlRm9yTGF1bmNoKCk7XG4gICAgY29uc3QgcmVhZHkgPSBhd2FpdCB3YWl0Rm9yQ29tbWFuZCh0aGlzLmFwcCwgc3BlYy5jb21tYW5kLCBDT01NQU5EX1dBSVRfTVMpO1xuICAgIGlmICghcmVhZHkpIHtcbiAgICAgIG5ldyBOb3RpY2UoYCR7c3BlYy5uYW1lfSDlt7LlsLHnu6rvvIzkvYbkuLvpnaLmnb/msqHog73oh6rliqjmiZPlvIDvvJrku47lroPoh6rlt7HnmoTkvqfovrnmoI/lm77moIfmiJblkb3ku6TpnaLmnb/ov5vlhaVgKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGNvbW1hbmRzID0gKHRoaXMuYXBwIGFzIHVua25vd24gYXMgeyBjb21tYW5kczogeyBleGVjdXRlQ29tbWFuZEJ5SWQ6IChpZDogc3RyaW5nKSA9PiB1bmtub3duIH0gfSkuY29tbWFuZHM7XG4gICAgICBjb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoc3BlYy5jb21tYW5kKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBuZXcgTm90aWNlKGDmiZPlvIAgJHtzcGVjLm5hbWV9IOWksei0pe+8miR7U3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKX1gKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhpZGVGb3JMYXVuY2goKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3QuY2xvc2UoKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5ZG95LukIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIHJlZ2lzdGVyQ29tbWFuZHMoKTogdm9pZCB7XG4gICAgY29uc3QgYWN0aXZlSG9zdCA9ICgpID0+IHRoaXMuYWN0aXZlUnVudGltZSgpPy5ob3N0O1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICfmiZPlvIDlhaXlj6PpnaLmnb8nLCBjYWxsYmFjazogKCkgPT4gYWN0aXZlSG9zdCgpPy5vcGVuKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1mbG9hdCcsIG5hbWU6ICflgZzpnaDvvJrmta7nqpcnLCBjYWxsYmFjazogKCkgPT4gYWN0aXZlSG9zdCgpPy5zaG93RmxvYXQoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWxlZnQnLCBuYW1lOiAn5YGc6Z2g77ya5bem5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5vcGVuU2lkZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgYWN0aXZlSG9zdCgpPy5vcGVuU2lkZSgncmlnaHQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXRhYicsIG5hbWU6ICflgZzpnaDvvJrmoIfnrb7pobUnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBhY3RpdmVIb3N0KCk/Lm9wZW5UYWIoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWJvdHRvbScsIG5hbWU6ICflgZzpnaDvvJrlupXmoI8nLCBjYWxsYmFjazogKCkgPT4gYWN0aXZlSG9zdCgpPy5tb3VudEJvdHRvbSgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtaXNsYW5kJywgbmFtZTogJ+WBnOmdoO+8mueBteWKqOWymycsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm1vdW50SXNsYW5kKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLWxlZnQnLCBuYW1lOiAn5YGc6Z2g77ya5bem6LS06L65JywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ubW91bnRFZGdlKCdsZWZ0JykgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1lZGdlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+i0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm1vdW50RWRnZSgncmlnaHQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXJpYmJvbicsIG5hbWU6ICflgZzpnaDvvJrlm77moIfljLonLCBjYWxsYmFjazogKCkgPT4gYWN0aXZlSG9zdCgpPy5tb3VudFJpYmJvbkVudHJ5KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1zdGF0dXNiYXInLCBuYW1lOiAn5YGc6Z2g77ya54q25oCB5qCPJywgY2FsbGJhY2s6ICgpID0+IGFjdGl2ZUhvc3QoKT8ubW91bnRTdGF0dXNiYXJFbnRyeSgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtaGVhZGVyJywgbmFtZTogJ+WBnOmdoO+8mumhteecieWbvuaghycsIGNhbGxiYWNrOiAoKSA9PiBhY3RpdmVIb3N0KCk/Lm1vdW50SGVhZGVyRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdkdXBsaWNhdGUtY29weScsXG4gICAgICBuYW1lOiAn5aSN5Yi25b2T5YmN6Z2i5p2/JyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmR1cGxpY2F0ZUNvcHkodGhpcy5hY3RpdmVJZCksXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnbmV3LWNvcHknLFxuICAgICAgbmFtZTogJ+aWsOW7uuepuueZvemdouadvycsXG4gICAgICBjYWxsYmFjazogKCkgPT4ge1xuICAgICAgICBjb25zdCBydCA9IHRoaXMuY3JlYXRlQ29weSgpO1xuICAgICAgICBuZXcgTm90aWNlKGDlt7LmlrDlu7rjgIwke3J0LmRhdGEubmFtZX3jgI1gKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnbmV4dC1jb3B5JyxcbiAgICAgIG5hbWU6ICfliIfmjaLkuIvkuIDkuKrpnaLmnb8nLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgaWRzID0gWy4uLnRoaXMuY29waWVzLmtleXMoKV07XG4gICAgICAgIGlmICghaWRzLmxlbmd0aCkgcmV0dXJuO1xuICAgICAgICBjb25zdCBpID0gaWRzLmluZGV4T2YodGhpcy5hY3RpdmVJZCk7XG4gICAgICAgIGNvbnN0IG5leHQgPSBpZHNbKGkgKyAxKSAlIGlkcy5sZW5ndGhdO1xuICAgICAgICB0aGlzLnNldEFjdGl2ZUNvcHkobmV4dCk7XG4gICAgICAgIHRoaXMuY29waWVzLmdldChuZXh0KT8uaG9zdC5vcGVuKCk7XG4gICAgICAgIG5ldyBOb3RpY2UoYOW9k+WJjemdouadv++8miR7dGhpcy5jb3B5TmFtZShuZXh0KX1gKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnYWRkLWVudHJ5JyxcbiAgICAgIG5hbWU6ICfmt7vliqDlhoXlrrnlhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IG5ldyBBZGRFbnRyeU1vZGFsKHRoaXMuYXBwLCB0aGlzKS5vcGVuKCksXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnYWRkLWZpbGUtZW50cnknLFxuICAgICAgbmFtZTogJ+a3u+WKoOaWh+S7tuS4uuWFpeWPoycsXG4gICAgICBjYWxsYmFjazogKCkgPT4gdGhpcy5waWNrRmlsZUZvckVudHJ5KCksXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnYWRkLWN1cnJlbnQtbm90ZScsXG4gICAgICBuYW1lOiAn5oqK5b2T5YmN56yU6K6w5re75Yqg5Li65YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpO1xuICAgICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSB7XG4gICAgICAgICAgbmV3IE5vdGljZSgn5YWI5omT5byA5LiA56+H56yU6K6wJyk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIG5ldyBBZGRFbnRyeU1vZGFsKHRoaXMuYXBwLCB0aGlzLCB7XG4gICAgICAgICAgbmFtZTogbmFtZUZyb21QYXRoKGZpbGUucGF0aCksXG4gICAgICAgICAgcGF0aDogZmlsZS5wYXRoLFxuICAgICAgICAgIGtpbmQ6IGluZmVyVGFyZ2V0S2luZChmaWxlLnBhdGgpLFxuICAgICAgICB9KS5vcGVuKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ3Jlc2Nhbi1lbnRyaWVzJyxcbiAgICAgIG5hbWU6ICfph43mlrDmiavmj4/lhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgbiA9IHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICAgICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gICAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgICAgIG5ldyBOb3RpY2UobiA+IDAgPyBg5paw5aKeICR7bn0g5Liq5YWl5Y+jYCA6ICfmsqHmnInlj5HnjrDmlrDlhaXlj6MnKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOaVsOaNriAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgZ2V0RGF0YSgpOiBQbHVnaW5EYXRhIHtcbiAgICByZXR1cm4gdGhpcy5kYXRhO1xuICB9XG5cbiAgLyoqIOiuvue9rumhteW8gOWFs++8muaJp+ihjOiEmuacrOWJjeimgeS4jeimgeehruiupCAqL1xuICBzZXRDb25maXJtU2NyaXB0cyh2YWx1ZTogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuZGF0YS5jb25maXJtU2NyaXB0cyA9IHZhbHVlO1xuICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gIH1cblxuICBwcml2YXRlIG5vcm1hbGl6ZURhdGEocmF3OiBQbHVnaW5EYXRhKTogUGx1Z2luRGF0YSB7XG4gICAgY29uc3QgZGF0YTogUGx1Z2luRGF0YSA9IChyYXcgJiYgdHlwZW9mIHJhdyA9PT0gJ29iamVjdCcpID8gcmF3IDoge307XG4gICAgY29uc3QgY29waWVzOiBDb3B5RGF0YVtdID0gW107XG4gICAgaWYgKEFycmF5LmlzQXJyYXkoZGF0YS5jb3BpZXMpKSB7XG4gICAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgZGF0YS5jb3BpZXMpIHtcbiAgICAgICAgaWYgKCFpdGVtIHx8IHR5cGVvZiBpdGVtLmlkICE9PSAnc3RyaW5nJyB8fCAhaXRlbS5pZCkgY29udGludWU7XG4gICAgICAgIGNvcGllcy5wdXNoKHtcbiAgICAgICAgICBpZDogaXRlbS5pZCxcbiAgICAgICAgICBuYW1lOiBTdHJpbmcoaXRlbS5uYW1lIHx8ICfpnaLmnb8nKSxcbiAgICAgICAgICBraW5kOiB0eXBlb2YgaXRlbS5raW5kID09PSAnc3RyaW5nJyA/IGl0ZW0ua2luZCA6ICdmbG9hdCcsXG4gICAgICAgICAgZmxvYXQ6IGl0ZW0uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGl0ZW0uZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGl0ZW0uZmxvYXQueSlcbiAgICAgICAgICAgID8geyB4OiBpdGVtLmZsb2F0LngsIHk6IGl0ZW0uZmxvYXQueSB9XG4gICAgICAgICAgICA6IG51bGwsXG4gICAgICAgICAgZmxvYXRTaXplOiBpdGVtLmZsb2F0U2l6ZSAmJiBOdW1iZXIuaXNGaW5pdGUoaXRlbS5mbG9hdFNpemUudykgJiYgTnVtYmVyLmlzRmluaXRlKGl0ZW0uZmxvYXRTaXplLmgpXG4gICAgICAgICAgICA/IHsgdzogaXRlbS5mbG9hdFNpemUudywgaDogaXRlbS5mbG9hdFNpemUuaCB9XG4gICAgICAgICAgICA6IG51bGwsXG4gICAgICAgICAgaGlkZGVuOiBBcnJheS5pc0FycmF5KGl0ZW0uaGlkZGVuKSA/IGl0ZW0uaGlkZGVuLm1hcChTdHJpbmcpIDogW10sXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoIWNvcGllcy5sZW5ndGgpIHtcbiAgICAgIGNvcGllcy5wdXNoKHtcbiAgICAgICAgaWQ6ICdtYWluJyxcbiAgICAgICAgbmFtZTogJ+S4u+mdouadvycsXG4gICAgICAgIGtpbmQ6IHR5cGVvZiBkYXRhLmtpbmQgPT09ICdzdHJpbmcnID8gZGF0YS5raW5kIDogJ2Zsb2F0JyxcbiAgICAgICAgZmxvYXQ6IGRhdGEuZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSlcbiAgICAgICAgICA/IHsgeDogZGF0YS5mbG9hdC54LCB5OiBkYXRhLmZsb2F0LnkgfVxuICAgICAgICAgIDogbnVsbCxcbiAgICAgICAgZmxvYXRTaXplOiBkYXRhLmZsb2F0U2l6ZSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUudykgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLmgpXG4gICAgICAgICAgPyB7IHc6IGRhdGEuZmxvYXRTaXplLncsIGg6IGRhdGEuZmxvYXRTaXplLmggfVxuICAgICAgICAgIDogbnVsbCxcbiAgICAgICAgaGlkZGVuOiBBcnJheS5pc0FycmF5KGRhdGEuaGlkZGVuKSA/IGRhdGEuaGlkZGVuLm1hcChTdHJpbmcpIDogW10sXG4gICAgICB9KTtcbiAgICB9XG4gICAgZGF0YS5jb3BpZXMgPSBjb3BpZXM7XG4gICAgZGF0YS5jdXN0b20gPSBBcnJheS5pc0FycmF5KGRhdGEuY3VzdG9tKSA/IGRhdGEuY3VzdG9tLmZpbHRlcigoZSkgPT4gZSAmJiBlLmlkICYmIGUubmFtZSAmJiBlLnRhcmdldCkgOiBbXTtcbiAgICBkYXRhLmNvbmZpcm1TY3JpcHRzID0gZGF0YS5jb25maXJtU2NyaXB0cyAhPT0gZmFsc2U7XG4gICAgZGF0YS5hY3RpdmUgPSB0eXBlb2YgZGF0YS5hY3RpdmUgPT09ICdzdHJpbmcnICYmIGNvcGllcy5zb21lKChjKSA9PiBjLmlkID09PSBkYXRhLmFjdGl2ZSlcbiAgICAgID8gZGF0YS5hY3RpdmVcbiAgICAgIDogY29waWVzWzBdLmlkO1xuICAgIHJldHVybiBkYXRhO1xuICB9XG5cbiAgcHJpdmF0ZSBzY2hlZHVsZVNhdmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcbiAgICB0aGlzLnNhdmVUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcbiAgICAgIHRoaXMuZmx1c2hEYXRhKCk7XG4gICAgfSwgMjAwKTtcbiAgfVxuXG4gIHByaXZhdGUgZmx1c2hEYXRhKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgfVxuICAgIGlmICh0aGlzLmNvcGllcy5zaXplKSB7XG4gICAgICB0aGlzLmRhdGEuY29waWVzID0gWy4uLnRoaXMuY29waWVzLnZhbHVlcygpXS5tYXAoKHJ0KSA9PiBydC5kYXRhKTtcbiAgICAgIHRoaXMuZGF0YS5hY3RpdmUgPSB0aGlzLmFjdGl2ZUlkO1xuICAgIH1cbiAgICBkZWxldGUgdGhpcy5kYXRhLmtpbmQ7XG4gICAgZGVsZXRlIHRoaXMuZGF0YS5mbG9hdDtcbiAgICBkZWxldGUgdGhpcy5kYXRhLmZsb2F0U2l6ZTtcbiAgICBkZWxldGUgdGhpcy5kYXRhLmhpZGRlbjtcbiAgICB2b2lkIHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKS5jYXRjaCgoZSkgPT4gY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOS/neWtmOaVsOaNruWksei0pScsIGUpKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5YWo5bGA5qGlIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIGluc3RhbGxCcmlkZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgYnJpZGdlOiBCekhvbWVCcmlkZ2UgPSB7XG4gICAgICB2ZXJzaW9uOiAxLFxuICAgICAgcmVnaXN0ZXI6IChlbnRyeTogQnpIb21lRW50cnkpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS5yZWdpc3RlcihlbnRyeSk7XG4gICAgICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgICB9LFxuICAgICAgdW5yZWdpc3RlcjogKGlkOiBzdHJpbmcpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyKGlkKTtcbiAgICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgIH0sXG4gICAgICB1bnJlZ2lzdGVyT3duZXI6IChvd25lcjogc3RyaW5nKSA9PiB7XG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlckJ5T3duZXIob3duZXIpO1xuICAgICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgICAgfSxcbiAgICAgIGxpc3Q6ICgpID0+IHRoaXMucmVnaXN0cnkubGlzdCgpLFxuICAgICAgb3BlbjogKCkgPT4gdGhpcy5hY3RpdmVSdW50aW1lKCk/Lmhvc3Qub3BlbigpLFxuICAgIH07XG4gICAgKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSA9IGJyaWRnZTtcbiAgfVxufVxuXG4vKiAtLS0tLS0tLS0tLS0tLS0tIOWRveS7pOetieW+hSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbmludGVyZmFjZSBDb21tYW5kc0xpa2Uge1xuICBjb21tYW5kcz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bjtcbn1cblxuZnVuY3Rpb24gY29tbWFuZFJlYWR5KGFwcDogdW5rbm93biwgaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCBjb21tYW5kcyA9IChhcHAgYXMgeyBjb21tYW5kcz86IENvbW1hbmRzTGlrZSB9KT8uY29tbWFuZHM/LmNvbW1hbmRzO1xuICByZXR1cm4gISFjb21tYW5kcyAmJiBPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5LmNhbGwoY29tbWFuZHMsIGlkKTtcbn1cblxuZnVuY3Rpb24gc2xlZXAobXM6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgbXMpKTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gd2FpdEZvckNvbW1hbmQoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBkZWFkbGluZSA9IERhdGUubm93KCkgKyB0aW1lb3V0TXM7XG4gIGRvIHtcbiAgICBpZiAoY29tbWFuZFJlYWR5KGFwcCwgaWQpKSByZXR1cm4gdHJ1ZTtcbiAgICBhd2FpdCBzbGVlcCgyMDApO1xuICB9IHdoaWxlIChEYXRlLm5vdygpIDwgZGVhZGxpbmUpO1xuICByZXR1cm4gY29tbWFuZFJlYWR5KGFwcCwgaWQpO1xufVxuIiwgIi8qKlxuICogYnog5YaF5a656aaW6aG155qE44CM5Z+f5aSW6KeC6KGo44CN77ya5ZG95LukIGlkIOKGkiDlkI3lrZcgLyDlk4HniYzoibIgLyDmjpLkvY3jgIJcbiAqXG4gKiDov5nmmK8qKuWPquivu+eahOinhuinieWvuem9kOihqCoq77yM5LiN5piv5Lia5Yqh5pWw5o2u77yaXG4gKiDpgJrnlKjlhaXlj6PmnKzouqvkuI3mib/ovb3ku7vkvZXln5/nmoTnn6Xor4bvvIzkvYbml6LnhLbopoHmsYLjgIzmta7nqpflkowgYnog6aaW6aG16ZW/5b6X5LiA5qC344CN77yMXG4gKiDln5/lkI3jgIHln5/oibLjgIHooYzluo/lsLHlv4XpobvkuI4gYnog6aaW6aG177yIc3JjL2hvbWUvc2hhcmVkLnRzIOeahCBET01BSU5TIC8gRE9NQUlOX0RPVO+8ieWQjOa6kO+8jFxuICog5ZCm5YiZ5ZCM5LiA5Lu954mI5byP5LiL5Lya5piv5LiA54mH6buR5Zu+5qCH44CB5ou86Z+z5bqP44CB5ZKM5bim5o+S5Lu25YmN57yA55qE6KGM5ZCN44CCXG4gKlxuICog6KGo5aSW55qE5ZG95Luk54Wn5pS277yM6JC95Zyo5pyr5bC+44CB55So5Lit5oCn6Imy4oCU4oCUYnog5Lul5ZCO5Yqg5Z+f5LiN6ZyA6KaB5pS56L+Z6YeM5Lmf5LiN5Lya5ryP5YWl5Y+j44CCXG4gKi9cblxuZXhwb3J0IGludGVyZmFjZSBLbm93bkVudHJ5IHtcbiAgLyoqIOaYvuekuuWQje+8iGJ6IOmmlumhteWPo+W+hO+8muWOu+aOieWRveS7pOWQjemHjOeahOOAjGJ6IMK3IOOAjeWJjee8gOS4juOAjOiuoeWIki/pnaLmnb/jgI3ov5nnsbvlkI7nvIDvvIkgKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiog5ZOB54mM6Imy77yIYnog6aaW6aG1IERPTUFJTl9ET1Qg5ZCM5YC877yJICovXG4gIGNvbG9yOiBzdHJpbmc7XG4gIC8qKiDmjpLkvY3vvIhieiDpppbpobUgRE9NQUlOUyDmlbDnu4Tpobrluo8gw5cxMO+8iSAqL1xuICBvcmRlcjogbnVtYmVyO1xufVxuXG4vKiog5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu255qEIGlkIOKGkiDmjpLkvY3vvIjkuI4gYnog6aaW6aG15oqK6K+75LmmL+WkjeS5oC/orrDotKbmnKzlpLnlnKjln5/kuK3pl7TnmoTkvY3nva7kuIDoh7TvvIkgKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05fT1JERVI6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7XG4gICdiei1yZWFkZXInOiA0MCxcbiAgJ2J6LXJldmlldyc6IDUwLFxuICAnYnotYmlsbCc6IDgwLFxufTtcblxuZXhwb3J0IGNvbnN0IEtOT1dOX0VOVFJJRVM6IFJlY29yZDxzdHJpbmcsIEtub3duRW50cnk+ID0ge1xuICAnYnotZGlhcnktb3Blbic6IHsgbmFtZTogJ+aXpeiusOacrCcsIGNvbG9yOiAnI2U2NzM0MScsIG9yZGVyOiAxMCB9LFxuICAnYnotbWVtby1vcGVuJzogeyBuYW1lOiAn5aSH5b+Y5b2VJywgY29sb3I6ICcjZTg1OTBjJywgb3JkZXI6IDIwIH0sXG4gICdiei1jaW5lbWEtb3Blbic6IHsgbmFtZTogJ+W9semZoicsIGNvbG9yOiAnI2U2OTUxZCcsIG9yZGVyOiAzMCB9LFxuICAnYnotcG9tb2Rvcm8tb3Blbic6IHsgbmFtZTogJ+eVquiMhOmSnycsIGNvbG9yOiAnI2U1NTM0YicsIG9yZGVyOiA2MCB9LFxuICAnYnotZmF2b3JpdGVzLW9wZW4nOiB7IG5hbWU6ICfmlLbol4/mnKwnLCBjb2xvcjogJyNmMGI0MjknLCBvcmRlcjogNzAgfSxcbiAgJ2J6LWNsaXBib29rLW9wZW4nOiB7IG5hbWU6ICfliarol4/mnKwnLCBjb2xvcjogJyMyZjllNWYnLCBvcmRlcjogOTAgfSxcbiAgJ2J6LXBlb3BsZS1vcGVuJzogeyBuYW1lOiAn6IS46LCxJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDEwMCB9LFxuICAnYnota25vd2xlZGdlLW9wZW4nOiB7IG5hbWU6ICfnn6Xor4bnm5InLCBjb2xvcjogJyNjMjU1OWQnLCBvcmRlcjogMTEwIH0sXG4gICdiei1ib29rc2hlbGYtb3Blbic6IHsgbmFtZTogJ+S5puW6kycsIGNvbG9yOiAnIzNkN2JkNicsIG9yZGVyOiAxMjAgfSxcbiAgJ2J6LWdhbWVzaGVsZi1vcGVuJzogeyBuYW1lOiAn5ri45oiP5bqTJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDEzMCB9LFxuICAnYnotc2Vjb25kYnJhaW4tb3Blbic6IHsgbmFtZTogJ+esrOS6jOWkp+iEkScsIGNvbG9yOiAnI2EzM2QyYScsIG9yZGVyOiAxNDAgfSxcbiAgJ2J6LWJlbG9uZ2luZ3Mtb3Blbic6IHsgbmFtZTogJ+W9kueJqeacrCcsIGNvbG9yOiAnIzQ1YTM1YycsIG9yZGVyOiAxNTAgfSxcbiAgJ2J6LWVuY3J5cHQtb3Blbic6IHsgbmFtZTogJ+S/nemZqeW6kycsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxNjAgfSxcbiAgJ2J6LXBhc3N3b3JkLXZhdWx0LW9wZW4nOiB7IG5hbWU6ICflr4bnoIHmnKwnLCBjb2xvcjogJyNjOWEyMjcnLCBvcmRlcjogMTcwIH0sXG4gICdiei1kb2NrLW9wZW4nOiB7IG5hbWU6ICflt6XlhbflnZ4nLCBjb2xvcjogJyM1YzdjOWEnLCBvcmRlcjogMTgwIH0sXG4gICdiei1zZXR0aW5ncy1wYW5lbC1vcGVuJzogeyBuYW1lOiAn6K6+572uJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDE5MCB9LFxufTtcblxuLyoqXG4gKiDkuI7lhoXnva7lhaXlj6PlkIzkuYnnmoQgYnog5ZG95Luk77ya5pS25LqG5Lya5Ye6546w5Lik6KGM5ZCM5ZCN5YWl5Y+j77yI5YaF572u55qE44CM5aSN5Lmg44CN5LiO5aSW6YOo55qEXG4gKiDjgIzlpI3kuaDorqHliJLjgI3mmK/lkIzkuIDku7bkuovvvInvvIzmlYXlnKjlj5HnjrDpmLbmrrXot7Pov4fjgIJcbiAqL1xuZXhwb3J0IGNvbnN0IFNLSVBfQ09NTUFORFM6IFJlYWRvbmx5U2V0PHN0cmluZz4gPSBuZXcgU2V0KFsnYnotcmV2aWV3LW9wZW4nXSk7XG5cbi8qKiDooajlpJblkb3ku6TnmoTokL3kvY3vvJrpg73mjpLlnKjlhoXnva7kuI7lt7Lnn6Xln5/kuYvlkI7vvIzlvbzmraTkv53mjIHlkb3ku6Tooajpobrluo8gKi9cbmV4cG9ydCBjb25zdCBGQUxMQkFDS19PUkRFUiA9IDkwMDtcblxuZXhwb3J0IGZ1bmN0aW9uIGtub3duT2YoaWQ6IHN0cmluZyk6IEtub3duRW50cnkgfCB1bmRlZmluZWQge1xuICByZXR1cm4gS05PV05fRU5UUklFU1tpZF07XG59XG4iLCAiLyoqXG4gKiDlhaXlj6Pms6jlhozooajvvJpIb21lIOS4jeWGhee9ruS7u+S9leWfn++8jOWPquaUtuOAjOWIq+S6uue7meeahOWFpeWPo+OAjeOAglxuICpcbiAqIOS4pOS4quadpea6kO+8mlxuICogIDEuIOiHquWKqOWPkeeOsOKAlOKAlOWQr+WKqOaXtuaJq+S4gOmBjSBPYnNpZGlhbiDlkb3ku6TooajvvIzmiorlkITmj5Lku7bms6jlhoznmoQgYCotb3BlbmAg57G75ZG95LukXG4gKiAgICAg77yIYnog55qE5Z+f5YWl5Y+j5bCx5piv6L+Z5qC35p2l55qE77yMYGJ6LWRpYXJ5LW9wZW5gIOi/meenjeaJgeW5s+WGmeazleS5n+iupO+8ieaUtuaIkOWFpeWPo++8m1xuICogIDIuIOS4u+WKqOazqOWGjOKAlOKAlOWFtuS7luaPkuS7tumAmui/h+WFqOWxgOahpSBgd2luZG93LmJ6SG9tZS5yZWdpc3RlciguLi4pYCDmioroh6rlt7HnmoTlhaXlj6NcbiAqICAgICDvvIjlm77moIcgLyDlkI3np7AgLyDlkb3ku6TmiJblm57osIPvvInkuqTnu5kgSG9tZeOAglxuICpcbiAqIOazqOWGjOihqOWPqueuoeOAjOaUtuOAje+8jOS4jeeisCBET03vvJvorrDkuI3kvY/jgIznlKjmiLfpmpDol4/kuoblk6rkupvjgI3nlLHmj5Lku7bmlbDmja7lsYLotJ/otKPjgIJcbiAqL1xuXG5pbXBvcnQgeyBGQUxMQkFDS19PUkRFUiwgU0tJUF9DT01NQU5EUywga25vd25PZiB9IGZyb20gJy4va25vd24nO1xuXG5leHBvcnQgdHlwZSBFbnRyeVRhcmdldEtpbmQgPVxuICB8ICdjb21tYW5kJ1xuICB8ICdub3RlJ1xuICB8ICdmaWxlJ1xuICB8ICdpbWFnZSdcbiAgfCAndmlkZW8nXG4gIHwgJ2F1ZGlvJ1xuICB8ICdsaW5rJ1xuICB8ICdzY3JpcHQnO1xuXG4vKiog54K55Ye75YWl5Y+j5ZCO5Y675ZOq77ya5ZG95Luk44CB5bqT5YaF5paH5Lu244CB5aSW6ZO+5oiW5LiA5q616ISa5pysICovXG5leHBvcnQgaW50ZXJmYWNlIEVudHJ5VGFyZ2V0IHtcbiAga2luZDogRW50cnlUYXJnZXRLaW5kO1xuICAvKiogY29tbWFuZCDnlKggKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOW6k+WGheaWh+S7tu+8iG5vdGUvZmlsZS9pbWFnZS92aWRlby9hdWRpby9zY3JpcHTvvInnlKjvvIzot6/lvoTnm7jlr7nlupPmoLkgKi9cbiAgcGF0aD86IHN0cmluZztcbiAgLyoqIGxpbmsg55SoICovXG4gIHVybD86IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCekhvbWVFbnRyeSB7XG4gIC8qKiDllK/kuIAgaWTvvIjoh6rliqjlj5HnjrDnlKjlkb3ku6QgaWTvvJvlpJbpg6jms6jlhoznlKjlr7nmlrnnu5nnmoQgaWTvvIkgKi9cbiAgaWQ6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICAvKiogbHVjaWRlIOWbvuagh+WQje+8m+e8uuecgSBib3ggKi9cbiAgaWNvbj86IHN0cmluZztcbiAgLyoqIOWbvuagh+minOiJsu+8iGJ6IOmmlumhteaMieWfn+iJsuedgOiJsu+8m+e8uuecgee0q++8iSAqL1xuICBjb2xvcj86IHN0cmluZztcbiAgLyoqIOWJr+agh+mimO+8muS4gOWPpeivneivtOi/meS4quWFpeWPo+aYr+W5suWYm+eahCAqL1xuICBkZXNjPzogc3RyaW5nO1xuICAvKiog54K55Ye75omn6KGM55qE5ZG95LukIGlk77yI5LiOIHJ1biDkuozpgInkuIDvvJvpg73mnInml7bkvJjlhYggcnVu77yJICovXG4gIGNvbW1hbmQ/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlm57osIPvvIjlkIzov5vnqIvmj5Lku7blj6/nm7TmjqXnu5nlh73mlbDvvIkgKi9cbiAgcnVuPzogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIC8qKiDlhoXlrrnlhaXlj6PvvJrlkb3ku6QgLyDnrJTorrAgLyDmlofku7YgLyDpk77mjqUgLyDohJrmnKzvvIjmnIkgdGFyZ2V0IOaXtuS8mOWFiOS6jiBjb21tYW5k77yJICovXG4gIHRhcmdldD86IEVudHJ5VGFyZ2V0O1xuICAvKiog5p2l5rqQ5qCH562+77yaYnogLyDmj5Lku7YgaWQgLyDmiYvliqggKi9cbiAgb3duZXI/OiBzdHJpbmc7XG4gIC8qKiDmjpLluo/mnYPph43vvIjlsI/nmoTlnKjliY3vvJvnvLrnnIHmjInlkI3np7DvvIkgKi9cbiAgb3JkZXI/OiBudW1iZXI7XG59XG5cbi8qKiDoh6rliqjlj5HnjrDml7bnmoTlkb3ku6TliKTlrprvvJrmj5Lku7bms6jlhoznmoTjgIzmiZPlvIDjgI3nsbvlkb3ku6TvvIjmoLjlv4Plkb3ku6TkuI3mlLbvvIkgKi9cbmZ1bmN0aW9uIGxvb2tzTGlrZUVudHJ5Q29tbWFuZChiYXJlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgaWYgKCEoYmFyZSA9PT0gJ29wZW4nIHx8IC8tb3BlbiQvLnRlc3QoYmFyZSkgfHwgL15vcGVuLS8udGVzdChiYXJlKSkpIHJldHVybiBmYWxzZTtcbiAgLy8g5oql5ZGKIC8g5YiG5p6QIC8g57uf6K6hIC8g57uD5LmgIOi/meexu+aYr+afkOS4quWfn+eahOWtkOWFpeWPo++8jOS4jeaYr+mmlumhteS4iueahOS4gOihjFxuICBpZiAoLyhefC0pKHF1aXp8cmVwb3J0fGFuYWx5c2lzfHN0YXRzfGNoZWNrdXB8Z3VpZGV8Y2hhbmdlbG9nfGhlbHB8c2FuZGJveHxhbm90aGVyKSgtfCQpL2kudGVzdChiYXJlKSkgcmV0dXJuIGZhbHNlO1xuICAvLyDorr7nva7pnaLmnb/mmK8gYnog6aaW6aG155qE5LiA6KGM77yM5YW25L2Z44CM6K6+572u44CN57G75ZG95Luk5LuN5piv5a2Q5YWl5Y+jXG4gIGlmICgvc2V0dGluZ3N8c2V0dXAvaS50ZXN0KGJhcmUpICYmIGJhcmUgIT09ICdzZXR0aW5ncy1wYW5lbC1vcGVuJykgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuLyoqIOWJpeaOieWRveS7pOWQjemHjOeahOaPkuS7tuWJjee8gO+8mmBieiDCtyDml6XorrDmnKxgIOKGkiBg5pel6K6w5pysYO+8jGBGb286IOaJk+W8gOKApmAg4oaSIGDmiZPlvIDigKZgICovXG5mdW5jdGlvbiBzdHJpcFByZWZpeChuYW1lOiBzdHJpbmcsIHByZWZpeDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgZXNjYXBlZCA9IHByZWZpeC5yZXBsYWNlKC9bLiorP14ke30oKXxbXFxdXFxcXF0vZywgJ1xcXFwkJicpO1xuICBjb25zdCBvdXQgPSBuYW1lLnJlcGxhY2UobmV3IFJlZ0V4cChgXlxcXFxzKiR7ZXNjYXBlZH1cXFxccypbwrc677yaXFxcXC1dXFxcXHMqYCwgJ2knKSwgJycpLnRyaW0oKTtcbiAgcmV0dXJuIG91dCB8fCBuYW1lO1xufVxuXG5leHBvcnQgY2xhc3MgRW50cnlSZWdpc3RyeSB7XG4gIHByaXZhdGUgZW50cmllcyA9IG5ldyBNYXA8c3RyaW5nLCBCekhvbWVFbnRyeT4oKTtcblxuICAvKiog5Li75Yqo5rOo5YaM77yI6YeN5aSNIGlkIOimhueblu+8m293bmVyIOWPr+eUqOS6juWIhue7hC/muIXnkIbvvIkgKi9cbiAgcmVnaXN0ZXIoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgaWYgKCFlbnRyeT8uaWQgfHwgIWVudHJ5Lm5hbWUpIHJldHVybjtcbiAgICB0aGlzLmVudHJpZXMuc2V0KGVudHJ5LmlkLCB7XG4gICAgICBpY29uOiAnYm94JyxcbiAgICAgIC4uLmVudHJ5LFxuICAgICAgb3duZXI6IGVudHJ5Lm93bmVyIHx8ICdleHRlcm5hbCcsXG4gICAgfSk7XG4gIH1cblxuICB1bnJlZ2lzdGVyKGlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmVudHJpZXMuZGVsZXRlKGlkKTtcbiAgfVxuXG4gIHVucmVnaXN0ZXJCeU93bmVyKG93bmVyOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IFtpZCwgZV0gb2YgWy4uLnRoaXMuZW50cmllc10pIHtcbiAgICAgIGlmIChlLm93bmVyID09PSBvd25lcikgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gICAgfVxuICB9XG5cbiAgaGFzKGlkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzLmhhcyhpZCk7XG4gIH1cblxuICAvKiog5YWo6YOo5YWl5Y+j77yI5oyJIG9yZGVyIOaOku+8m+WQjCBvcmRlciDkv53mjIHms6jlhozpobrluo/vvIzkuI3lho3mjInlkI3lrZfph43mjpLvvIkgKi9cbiAgbGlzdCgpOiBCekhvbWVFbnRyeVtdIHtcbiAgICBjb25zdCBhbGwgPSBbLi4udGhpcy5lbnRyaWVzLnZhbHVlcygpXTtcbiAgICAvLyBBcnJheS5wcm90b3R5cGUuc29ydCDmmK/nqLPlrprmjpLluo/vvJpvcmRlciDnm7jlkIzljbPkv53mjIEgTWFwIOeahOaPkuWFpeW6j++8iD0gYnog5ZG95Luk6KGo55qE5rOo5YaM5bqP77yJXG4gICAgYWxsLnNvcnQoKGEsIGIpID0+IChhLm9yZGVyID8/IEZBTExCQUNLX09SREVSKSAtIChiLm9yZGVyID8/IEZBTExCQUNLX09SREVSKSk7XG4gICAgcmV0dXJuIGFsbDtcbiAgfVxuXG4gIC8qKiDkuI4gbGlzdCDlkIzkuYnvvIzorr7nva4v566h55CG55WM6Z2i55SoICovXG4gIGFsbCgpOiBCekhvbWVFbnRyeVtdIHtcbiAgICByZXR1cm4gdGhpcy5saXN0KCk7XG4gIH1cblxuICAvKipcbiAgICog5LuOIE9ic2lkaWFuIOWRveS7pOihqOiHquWKqOaUtuWFpeWPo+OAglxuICAgKiDlj6rmlLbjgIzlt7Loo4Xmj5Lku7bjgI3ms6jlhoznmoTjgIzmiZPlvIDjgI3nsbvlkb3ku6TvvIjmoLjlv4Plkb3ku6TnmoTliY3nvIDkuI3lnKjmj5Lku7bmuIXljZXph4zvvIzlpKnnhLbmjpLpmaTvvInvvIxcbiAgICog5bey5rOo5YaM55qE5ZCMIGlkIOS4jeimhueblu+8iOWklumDqOazqOWGjOS8mOWFiO+8ie+8m2BleGNsdWRlYCDph4znmoTlkb3ku6TvvIjlhoXnva7phY3lpZfmj5Lku7bvvInkuI3ph43lpI3mlLbjgIJcbiAgICpcbiAgICog5ZG95LukIGlkIOacieS4pOenjeWGmeazle+8jOmDveimgeiupO+8mlxuICAgKiAgIC0gYOaPkuS7tmlkOuWRveS7pGlkYO+8iE9ic2lkaWFuIOagh+WHhu+8ie+8m1xuICAgKiAgIC0gYOaPkuS7tmlkLeWRveS7pGlkYO+8iGJ6IOezu+eahOaJgeW5s+WGmeazle+8jOWmgiBgYnotZGlhcnktb3BlbmDvvInjgIJcbiAgICog5omB5bmz5YaZ5rOV5rKh5pyJ5YaS5Y+377yM5L2G56ys5LiA5q615LuN5piv5o+S5Lu2IGlk77yM5pWF5oyJ56ys5LiA5q615Y675o+S5Lu25riF5Y2V6YeM5qC444CCXG4gICAqL1xuICBkaXNjb3ZlcihhcHA6IHVua25vd24sIGV4Y2x1ZGU/OiBSZWFkb25seVNldDxzdHJpbmc+KTogbnVtYmVyIHtcbiAgICBjb25zdCBhID0gYXBwIGFzIHtcbiAgICAgIGNvbW1hbmRzPzogeyBjb21tYW5kcz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgICBwbHVnaW5zPzogeyBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9O1xuICAgIH07XG4gICAgY29uc3QgY29tbWFuZHMgPSBhPy5jb21tYW5kcz8uY29tbWFuZHM7XG4gICAgY29uc3QgbWFuaWZlc3RzID0gYT8ucGx1Z2lucz8ubWFuaWZlc3RzID8/IHt9O1xuICAgIGNvbnN0IHBsdWdpbklkcyA9IG5ldyBTZXQoT2JqZWN0LmtleXMobWFuaWZlc3RzKSk7XG4gICAgaWYgKCFjb21tYW5kcyB8fCB0eXBlb2YgY29tbWFuZHMgIT09ICdvYmplY3QnKSByZXR1cm4gMDtcbiAgICBsZXQgYWRkZWQgPSAwO1xuICAgIGxldCBmYWxsYmFjayA9IDA7XG4gICAgZm9yIChjb25zdCBbaWQsIHJhd10gb2YgT2JqZWN0LmVudHJpZXMoY29tbWFuZHMpKSB7XG4gICAgICBpZiAoZXhjbHVkZT8uaGFzKGlkKSkgY29udGludWU7XG4gICAgICBpZiAoU0tJUF9DT01NQU5EUy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGNtZCA9IHJhdyBhcyB7IG5hbWU/OiBzdHJpbmc7IGljb24/OiBzdHJpbmcgfSB8IG51bGw7XG4gICAgICBpZiAoIWNtZCB8fCB0eXBlb2YgY21kLm5hbWUgIT09ICdzdHJpbmcnKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHNlcCA9IGlkLmluZGV4T2YoJzonKTtcbiAgICAgIGxldCBwcmVmaXg6IHN0cmluZztcbiAgICAgIGxldCBiYXJlOiBzdHJpbmc7XG4gICAgICBpZiAoc2VwID4gMCkge1xuICAgICAgICBwcmVmaXggPSBpZC5zbGljZSgwLCBzZXApO1xuICAgICAgICBiYXJlID0gaWQuc2xpY2Uoc2VwICsgMSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBmbGF0ID0gL14oW2EtejAtOV0rKS0oLispJC8uZXhlYyhpZCk7XG4gICAgICAgIGlmICghZmxhdCkgY29udGludWU7XG4gICAgICAgIHByZWZpeCA9IGZsYXRbMV07XG4gICAgICAgIGJhcmUgPSBmbGF0WzJdO1xuICAgICAgfVxuICAgICAgaWYgKCFwbHVnaW5JZHMuaGFzKHByZWZpeCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHByZWZpeCA9PT0gJ2J6LWhvbWUnKSBjb250aW51ZTsgLy8g5LiN5pS26Ieq5bexXG4gICAgICBpZiAocHJlZml4ID09PSAnYnonICYmIGJhcmUgPT09ICdob21lLW9wZW4nKSBjb250aW51ZTsgLy8gYnog55qE5YaF5a656aaW6aG15LiOIEhvbWUg5ZCM5LmJ77yM5Yir5pS25oiQ5YWl5Y+jXG4gICAgICBpZiAoIWxvb2tzTGlrZUVudHJ5Q29tbWFuZChiYXJlKSkgY29udGludWU7XG4gICAgICBpZiAodGhpcy5lbnRyaWVzLmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qga25vd24gPSBrbm93bk9mKGlkKTtcbiAgICAgIHRoaXMucmVnaXN0ZXIoe1xuICAgICAgICBpZCxcbiAgICAgICAgbmFtZToga25vd24/Lm5hbWUgPz8gc3RyaXBQcmVmaXgoY21kLm5hbWUsIHByZWZpeCksXG4gICAgICAgIGljb246IGNtZC5pY29uIHx8ICdib3gnLFxuICAgICAgICBjb2xvcjoga25vd24/LmNvbG9yLFxuICAgICAgICAvLyDooajlpJblhaXlj6PmsqHmnInlj6/kv6HnmoTlia/popjvvIjlkb3ku6TlkI3lt7Lnu4/or7TkuobmmK/lubLku4DkuYjnmoTvvInvvIznlZnnqbrmr5TjgIzmnaXoh6ogYnrjgI3lubLlh4BcbiAgICAgICAgZGVzYzogJycsXG4gICAgICAgIGNvbW1hbmQ6IGlkLFxuICAgICAgICBvd25lcjogcHJlZml4LFxuICAgICAgICBvcmRlcjoga25vd24/Lm9yZGVyID8/IEZBTExCQUNLX09SREVSICsgZmFsbGJhY2srKyxcbiAgICAgIH0pO1xuICAgICAgYWRkZWQrKztcbiAgICB9XG4gICAgcmV0dXJuIGFkZGVkO1xuICB9XG59XG5cbi8qKiDlhajlsYDmoaXvvJrlhbbku5bmj5Lku7blnKggb25sb2FkIOmHjOaLv+WIsCBIb21lIOaPkuS7tuWunuS+i+WQjueUqCAqL1xuZXhwb3J0IGludGVyZmFjZSBCekhvbWVCcmlkZ2Uge1xuICB2ZXJzaW9uOiAxO1xuICByZWdpc3RlcihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkO1xuICB1bnJlZ2lzdGVyKGlkOiBzdHJpbmcpOiB2b2lkO1xuICB1bnJlZ2lzdGVyT3duZXIob3duZXI6IHN0cmluZyk6IHZvaWQ7XG4gIGxpc3QoKTogQnpIb21lRW50cnlbXTtcbiAgb3BlbigpOiB2b2lkO1xufVxuXG5leHBvcnQgY29uc3QgQlJJREdFX0tFWSA9ICdiekhvbWUnO1xuIiwgIi8qKlxuICog5YWl5Y+j6Z2i5p2/77yaSG9tZSDllK/kuIDnmoTlhoXlrrnlvaLmgIHigJTigJTkuIDlvKDjgIzlhaXlj6PmuIXljZXjgI3jgIJcbiAqXG4gKiDniYjlvI/pgJDpobnlr7npvZAgYnog5YaF5a656aaW6aG177yIODgww5c2ODAg57q46Z2i5p2/IC8g5ZGo5Y6G5aS06KGMIC8gMjMyLTFmci0yMjQg5LiJ5qCPIC9cbiAqIOWFpeWPo+ihjCAxMi41cHggKyAxMXB4IOeBsOWtlyAvIOeZveWNoeepuuaAgSAvIOe0q+WNoeaPkOekuu+8ieOAglxuICog5beu5Yir5Y+q5Zyo5YaF5a6577ya5YWl5Y+j5p2l6IeqIEVudHJ5UmVnaXN0cnnvvIzkuK3lj7PkuKTmoI/kuI3mib/ovb3ku7vkvZXln5/nmoTmlbDmja7jgIJcbiAqXG4gKiDnsbvlkI3nu5/kuIDnlKggYnpobS0g5YmN57yA77yaYnog6aaW6aG15Lmf55SoIC5iei1ob21lLSog5LiA5aWX77yM5Lik5Liq5o+S5Lu25ZCM5pe25ZCv55So5pe25ZCM5ZCN5Lya5LqS55u4XG4gKiDopobnm5bvvIjlrp7mtYvlpLTooYwgcGFkZGluZ+OAgeWFs+mXremSruOAgeWRqOWOhumDveiiq+WvueaWueeahOagt+W8j+ihqOaKoui1sO+8ie+8jOaVhei/memHjOWIu+aEj+S4jeWkjeeUqOWug+eahOexu+WQjeOAglxuICpcbiAqIOe7k+aehO+8mlxuICogICDmi5bliqjmqKrmnaDvvIhob3ZlciDmiY3njrDvvIzkuI3ljaDluIPlsYDvvIlcbiAqICAg5aS06KGM77ya6L+RIDcg5aSp5ZGo5Y6G77yI5LuK5aSp5Zyo5pyA5bem77yJKyDml6XmnJ9cbiAqICAg5LiJ5qCP77ya5bemID0g5YWl5Y+j6KGM77yb5LitID0g55m95Y2h56m65oCB77yb5Y+zID0g57Sr5Y2h77yI5b2T5YmN5b2i5oCBIC8g5o2i5b2i5oCB77yJXG4gKi9cbmltcG9ydCB7IHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFuZWxBcGkge1xuICBlbnRyaWVzKCk6IEJ6SG9tZUVudHJ5W107XG4gIHJ1bihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkO1xuICAvKiog6KGM5bC+54Gw5a2X77ya5aSW6YOo5o+S5Lu255qE5a6J6KOF54q25oCB5LyY5YWI5LqO5Ymv6aKYICovXG4gIGJhZGdlPyhlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmc7XG4gIC8qKiDor6XooYzmmK/lkKbngbDljJbvvIjlpJbpg6jmj5Lku7bmsqHoo4Xlpb3vvIkgKi9cbiAgZGltPyhlbnRyeTogQnpIb21lRW50cnkpOiBib29sZWFuO1xuICAvKiog5aS06YOo5aSN5Yi26ZKu77ya5aSN5Yi25b2T5YmN6Z2i5p2/5Ymv5pysICovXG4gIGR1cGxpY2F0ZT8oKTogdm9pZDtcbiAgLyoqIOWJr+acrOWQje+8jOWPs+agj+aYvuekuuOAjOW9k+WJje+8muWJr+acrOWQjSDCtyDlvaLmgIHjgI0gKi9cbiAgY29weU5hbWU/OiBzdHJpbmc7XG59XG5cbmNvbnN0IFdFRUtEQVlTID0gWyfkuIAnLCAn5LqMJywgJ+S4iScsICflm5snLCAn5LqUJywgJ+WFrScsICfml6UnXTtcblxuY29uc3QgcGFkMiA9IChuOiBudW1iZXIpOiBzdHJpbmcgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XG5cbmV4cG9ydCBjbGFzcyBQYW5lbCB7XG4gIHJvb3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYXBpOiBQYW5lbEFwaTtcbiAgcHJpdmF0ZSBob3N0TGFiZWwgPSAn5rWu56qXJztcbiAgcHJpdmF0ZSBjb3B5TmFtZSA9ICfpnaLmnb8nO1xuICAvKiog5Lik5Lu95YiX6KGo5ZCE6Ieq6K6w5L2P5rua5Yqo5L2N572u77ya5b2i5oCB5YiH5o2i5Y+q5pCsIERPTe+8jOeqhOWuueWZqOS8muS4tOaXtuaKiuWIl+ihqCBkaXNwbGF5Om5vbmXvvIxET00g6YeM55qEIHNjcm9sbFRvcCDkvJrooqvmuIXpm7YgKi9cbiAgcHJpdmF0ZSBsaXN0U2Nyb2xsID0gMDtcbiAgcHJpdmF0ZSB0aWxlc1Njcm9sbCA9IDA7XG5cbiAgY29uc3RydWN0b3IoYXBpOiBQYW5lbEFwaSkge1xuICAgIHRoaXMuYXBpID0gYXBpO1xuICAgIHRoaXMuY29weU5hbWUgPSBhcGkuY29weU5hbWUgfHwgJ+mdouadvyc7XG4gIH1cblxuICAvKiog5bu65qC577yI5bmC562J77yJ77yb6L+U5Zue5YaF5a655qC5ICovXG4gIGVuc3VyZSgpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMucm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnJvb3Q7XG4gICAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJvb3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaG9zdCc7XG4gICAgcm9vdC5pbm5lckhUTUwgPSB0aGlzLmZyYW1lSHRtbCgpO1xuICAgIHRoaXMucm9vdCA9IHJvb3Q7XG4gICAgdGhpcy5iaW5kKHJvb3QpO1xuICAgIHRoaXMuaW5zdGFsbFRpbHQocm9vdCk7XG4gICAgdGhpcy5yZW5kZXIoKTtcbiAgICByZXR1cm4gcm9vdDtcbiAgfVxuXG4gIC8qKiDlt7Llu7rlpb3nmoTmoLnvvIjlj6/og73kuI3lnKggRE9NIOmHjO+8iSAqL1xuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5yb290O1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLnJvb3Q/LnJlbW92ZSgpO1xuICAgIHRoaXMucm9vdCA9IG51bGw7XG4gIH1cblxuICBzZXRIb3N0TGFiZWwobGFiZWw6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuaG9zdExhYmVsID0gbGFiZWw7XG4gICAgY29uc3QgZWwgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1ub3cnKTtcbiAgICBpZiAoZWwpIGVsLnRleHRDb250ZW50ID0gYOW9k+WJje+8miR7dGhpcy5jb3B5TmFtZX0gwrcgJHtsYWJlbH1gO1xuICB9XG5cbiAgc2V0Q29weU5hbWUobmFtZTogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5jb3B5TmFtZSA9IG5hbWU7XG4gICAgdGhpcy5zZXRIb3N0TGFiZWwodGhpcy5ob3N0TGFiZWwpO1xuICB9XG5cbiAgLyoqIOmHjeaWsOa4suafk++8iOazqOWGjOihqOWPmOWMliAvIOaYvuekuuaXtu+8ieOAgumHjeeUu+WJjeiusOS9j+a7muWKqOS9jee9ru+8muW9ouaAgeWIh+aNouWPquaQrCBET03vvIzkuI3or6Xlm57liLDpobbpg6ggKi9cbiAgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnJvb3Q7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKTtcbiAgICBjb25zdCB0aWxlcyA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRpbGVzJyk7XG4gICAgaWYgKCFsaXN0KSByZXR1cm47XG4gICAgY29uc3QgYWxsID0gdGhpcy5hcGkuZW50cmllcygpO1xuICAgIGlmICghYWxsLmxlbmd0aCkge1xuICAgICAgbGlzdC5pbm5lckhUTUwgPSB0aGlzLmVtcHR5SHRtbCgpO1xuICAgICAgaWYgKHRpbGVzKSB0aWxlcy5pbm5lckhUTUwgPSAnJztcbiAgICAgIGNvbnN0IGljID0gbGlzdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW1wdHktaWMnKTtcbiAgICAgIGlmIChpYykgc2V0SWNvbihpYywgJ2luYm94Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGxpc3QuaW5uZXJIVE1MID0gYWxsLm1hcCgoZSkgPT4gdGhpcy5lbnRyeUh0bWwoZSwgZmFsc2UpKS5qb2luKCcnKTtcbiAgICBpZiAodGlsZXMpIHtcbiAgICAgIHRpbGVzLmlubmVySFRNTCA9IGFsbC5tYXAoKGUpID0+IHRoaXMuZW50cnlIdG1sKGUsIHRydWUpKS5qb2luKCcnKTtcbiAgICAgIGlmICh0aWxlcy5jbGllbnRIZWlnaHQgPiAwKSB0aWxlcy5zY3JvbGxUb3AgPSB0aGlzLnRpbGVzU2Nyb2xsO1xuICAgIH1cbiAgICBpZiAobGlzdC5jbGllbnRIZWlnaHQgPiAwKSBsaXN0LnNjcm9sbFRvcCA9IHRoaXMubGlzdFNjcm9sbDtcbiAgICBmb3IgKGNvbnN0IHJvdyBvZiBBcnJheS5mcm9tKHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWVudHJ5LWlkXScpKSkge1xuICAgICAgY29uc3QgaWQgPSByb3cuZGF0YXNldC5lbnRyeUlkIHx8ICcnO1xuICAgICAgY29uc3QgZW50cnkgPSBhbGwuZmluZCgoZSkgPT4gZS5pZCA9PT0gaWQpO1xuICAgICAgY29uc3Qgc2xvdCA9IHJvdy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZWljJyk7XG4gICAgICBpZiAoZW50cnkgJiYgc2xvdCkgc2V0SWNvbihzbG90LCBlbnRyeS5pY29uIHx8ICdib3gnKTtcbiAgICB9XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWGhemDqCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBmcmFtZUh0bWwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcGFuZWxcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZ3JpcFwiIHJvbGU9XCJidXR0b25cIiBhcmlhLWxhYmVsPVwi5ouW5Yqo5YiH5o2i5YGc6Z2g5b2i5oCBXCIgdGl0bGU9XCLmi5bliqjvvJrmta7nqpcgLyDlt6bmoI/pobUgLyDlj7PmoI/pobUgLyDmoIfnrb7pobUgLyDlupXmoI8gLyDngbXliqjlsptcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZ3JpcC1iYXJcIj48L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1oZWFkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0td2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLov5HkuIPlpKlcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZGF0ZVwiPiR7dGhpcy5kYXRlVGV4dCgpfTwvc3Bhbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tY29weVwiIGRhdGEtaG9tZS1jb3B5IGFyaWEtbGFiZWw9XCLlpI3liLbpnaLmnb9cIiB0aXRsZT1cIuWkjeWItumdouadv1wiPjwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnpobS1jbG9zZVwiIGRhdGEtaG9tZS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCIgdGl0bGU9XCLlhbPpl61cIj48L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWJvZHlcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1ncmlkXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1lbnRyaWVzXCIgYXJpYS1sYWJlbD1cIuWFpeWPo1wiPjwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGlsZXNcIj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLWZsb3dcIj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tdGltZWxpbmVcIj5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1mbG93LWVtcHR5XCI+XG4gICAgICAgICAgICAgICAgICDov5nph4zlj6rmlL7lhaXlj6PvvIzkuI3mlL7lhoXlrrnjgII8YnIgLz5cbiAgICAgICAgICAgICAgICAgIOeCueW3pui+ueS7u+aEj+S4gOihjOKAlOKAlDxiPuivu+S5pjwvYj7jgIHlpI3kuaDjgIHorrDotKbmnKzvvIw8YnIgLz5cbiAgICAgICAgICAgICAgICAgIOmDveWcqOWQhOiHqueahOeql+mHjOaJk+W8gOOAglxuICAgICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tbmV4dFwiPlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1zZWMtdCBiemhtLXNlYy10LS1haVwiPuaNoiDkuKog5b2iIOaAgTwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wclwiIHJvbGU9XCJidXR0b25cIiB0YWJpbmRleD1cIjBcIiB0aXRsZT1cIuaLluWKqOmhtumDqOaoquadoOaNouW9ouaAgVwiPlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXByLWhcIj7mi5bkvY/pobbpg6jmqKrmnaA8L2Rpdj5cbiAgICAgICAgICAgICAgICA8ZGl2PuadvuaJi+iQveWcqOS+p+agj+OAgeagh+etvumhteOAgeW6leagj+aIluiAheeBteWKqOWym+OAgjwvZGl2PlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1wci1nbyBiemhtLW5vd1wiPuW9k+WJje+8miR7ZXNjYXBlSHRtbCh0aGlzLmNvcHlOYW1lKX0gwrcgJHtlc2NhcGVIdG1sKHRoaXMuaG9zdExhYmVsKX08L3NwYW4+XG4gICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+YDtcbiAgfVxuXG4gIC8qKiDov5EgNyDlpKnlgJLmjpLvvJrku4rlpKnlnKjmnIDlt6bvvIzlvoDlj7Potorml6nvvIhieiDpppbpobXlkIzmrL7vvJvku4rlpKnnlKjloqjlnZfmoIforrDvvIkgKi9cbiAgcHJpdmF0ZSB3ZWVrSHRtbCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSArPSAxKSB7XG4gICAgICBjb25zdCBkID0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gaSk7XG4gICAgICBjb25zdCB3ZCA9IFdFRUtEQVlTWyhkLmdldERheSgpICsgNikgJSA3XTtcbiAgICAgIGNvbnN0IGtleSA9IGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIoZC5nZXREYXRlKCkpfWA7XG4gICAgICBjb25zdCB0b2RheSA9IGkgPT09IDA7XG4gICAgICBvdXQucHVzaChcbiAgICAgICAgYDxkaXYgcm9sZT1cImJ1dHRvblwiIHRhYmluZGV4PVwiMFwiIGNsYXNzPVwiYnpobS13ayR7dG9kYXkgPyAnIGJ6aG0td2stLXNlbCcgOiAnJ31cImBcbiAgICAgICAgKyBgIGRhdGEtZGF5PVwiJHtrZXl9XCIgYXJpYS1wcmVzc2VkPVwiJHt0b2RheX1cIiBhcmlhLWxhYmVsPVwiJHt0b2RheSA/ICfku4rlpKknIDogYOWRqCR7d2R9YH1cIj5gXG4gICAgICAgICsgYDxpPjwvaT48c3BhbiBjbGFzcz1cImJ6aG0td2stblwiPiR7d2R9PC9zcGFuPjwvZGl2PmAsXG4gICAgICApO1xuICAgIH1cbiAgICByZXR1cm4gb3V0LmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBkYXRlVGV4dCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgcmV0dXJuIGAke25vdy5nZXRGdWxsWWVhcigpfS0ke3BhZDIobm93LmdldE1vbnRoKCkgKyAxKX0tJHtwYWQyKG5vdy5nZXREYXRlKCkpfSBgXG4gICAgICArIGDlkagke1dFRUtEQVlTWyhub3cuZ2V0RGF5KCkgKyA2KSAlIDddfSDCtyAke3BhZDIobm93LmdldEhvdXJzKCkpfToke3BhZDIobm93LmdldE1pbnV0ZXMoKSl9YDtcbiAgfVxuXG4gIC8qKiDlj7PmoI/mj5DnpLrljaHvvJozRCDlgL7mlpwgKyDot5/miYvlhYnmlpHvvIhieiDpppbpobXpooTlkYrljaHlkIzmrL7liqjmlYjvvIkgKi9cbiAgcHJpdmF0ZSBpbnN0YWxsVGlsdChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGNhcmQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wcicpO1xuICAgIGlmICghY2FyZCkgcmV0dXJuO1xuICAgIGNhcmQuY2xhc3NMaXN0LmFkZCgnYnpobS10aWx0Jyk7XG4gICAgY29uc3QgZ2xhcmUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBnbGFyZS5jbGFzc05hbWUgPSAnYnpobS1nbGFyZSc7XG4gICAgY2FyZC5hcHBlbmRDaGlsZChnbGFyZSk7XG4gICAgaWYgKCEod2luZG93Lm1hdGNoTWVkaWE/LignKGhvdmVyOiBob3ZlciknKS5tYXRjaGVzID8/IGZhbHNlKSkgcmV0dXJuO1xuICAgIGNhcmQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4ge1xuICAgICAgY29uc3QgciA9IGNhcmQuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBweCA9IChlLmNsaWVudFggLSByLmxlZnQpIC8gTWF0aC5tYXgoMSwgci53aWR0aCk7XG4gICAgICBjb25zdCBweSA9IChlLmNsaWVudFkgLSByLnRvcCkgLyBNYXRoLm1heCgxLCByLmhlaWdodCk7XG4gICAgICBjYXJkLnN0eWxlLnNldFByb3BlcnR5KCctLWd4JywgYCR7TWF0aC5yb3VuZChweCAqIDEwMCl9JWApO1xuICAgICAgY2FyZC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1neScsIGAke01hdGgucm91bmQocHkgKiAxMDApfSVgKTtcbiAgICAgIGNhcmQuc3R5bGUudHJhbnNmb3JtID0gYHBlcnNwZWN0aXZlKDcwMHB4KSByb3RhdGVYKCR7KCgwLjUgLSBweSkgKiA2KS50b0ZpeGVkKDIpfWRlZykgcm90YXRlWSgkeygocHggLSAwLjUpICogNikudG9GaXhlZCgyKX1kZWcpYDtcbiAgICB9KTtcbiAgICBjYXJkLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHtcbiAgICAgIGNhcmQuc3R5bGUudHJhbnNmb3JtID0gJyc7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGVudHJ5SHRtbChlOiBCekhvbWVFbnRyeSwgdGlsZTogYm9vbGVhbik6IHN0cmluZyB7XG4gICAgY29uc3QgZGltID0gdGhpcy5hcGkuZGltPy4oZSkgPT09IHRydWU7XG4gICAgY29uc3QgYmFkZ2UgPSB0aGlzLmFwaS5iYWRnZT8uKGUpIHx8ICcnO1xuICAgIGNvbnN0IGNscyA9IHRpbGUgPyAnYnpobS1tLXRpbGUnIDogJ2J6aG0tZXJvdyc7XG4gICAgLy8g5b2p54K55Y+q5Zyo44CM5LuK5aSp5pyJ5Yqo6Z2Z44CN5pe26JC96Imy77yb6YCa55So5YWl5Y+j5ou/5LiN5Yiw6L+Z5Liq5Y+j5b6E77yM57uf5LiA57uZ5pyq552A6Imy55qE56m65ZyIXG4gICAgLy8g77yIYnog6aaW6aG15pWw5o2u5Yiw5L2N5L2G5b2T5aSp5rKh5Yqo6Z2Z5pe25bCx5piv6L+Z5Liq6KeC5oSf77yJXG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgcm9sZT1cImJ1dHRvblwiIHRhYmluZGV4PVwiMFwiIGNsYXNzPVwiJHtjbHN9JHtkaW0gPyBgICR7Y2xzfS0tZGltYCA6ICcnfVwiIGRhdGEtZW50cnktaWQ9XCIke2VzY2FwZUF0dHIoZS5pZCl9XCIgdGl0bGU9XCIke2VzY2FwZUF0dHIoZS5kZXNjIHx8IGUubmFtZSl9XCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1kb3QgYnpobS1kb3QtLW9mZlwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVpY1wiJHtlLmNvbG9yID8gYCBzdHlsZT1cImNvbG9yOiR7ZXNjYXBlQXR0cihlLmNvbG9yKX1cImAgOiAnJ30gYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW5tXCI+JHtlc2NhcGVIdG1sKGUubmFtZSl9PC9zcGFuPlxuICAgICAgICAke2JhZGdlID8gYDxzcGFuIGNsYXNzPVwiYnpobS1lY3RcIj4ke2VzY2FwZUh0bWwoYmFkZ2UpfTwvc3Bhbj5gIDogJyd9XG4gICAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbXB0eUh0bWwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYDxkaXYgY2xhc3M9XCJiemhtLWVtcHR5XCI+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktaWNcIj48L3NwYW4+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZW1wdHktdFwiPui/mOayoeacieWFpeWPozwvc3Bhbj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS1kXCI+5YW25LuW5o+S5Lu25Y+v55SoIDxjb2RlPndpbmRvdy5iekhvbWUucmVnaXN0ZXIoeyBpZCwgbmFtZSwgaWNvbiwgY29tbWFuZCB9KTwvY29kZT4g5rOo5YaM77yb6KOF5LqGIGJ6IOS8muiHquWKqOaUtuWug+eahOWfn+WFpeWPo+OAgjwvc3Bhbj5cbiAgICA8L2Rpdj5gO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgY2xvc2VCdG4gPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1jbG9zZScpO1xuICAgIGlmIChjbG9zZUJ0bikgc2V0SWNvbihjbG9zZUJ0biwgJ3gnKTtcbiAgICBjb25zdCBjb3B5QnRuID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tY29weScpO1xuICAgIGlmIChjb3B5QnRuKSBzZXRJY29uKGNvcHlCdG4sICdjb3B5Jyk7XG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKTtcbiAgICBjb25zdCB0aWxlcyA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRpbGVzJyk7XG4gICAgLy8g6ZqQ6JeP5pe277yI56qE5a655Zmo55So55Om54mH77yJc2Nyb2xsVG9wIOS8muiiq+a1j+iniOWZqOa4hembtu+8jOi/meaXtuS4jeiDveaKiuiusOW/huWAvOimhuebluaOiVxuICAgIGxpc3Q/LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHtcbiAgICAgIGlmIChsaXN0LmNsaWVudEhlaWdodCA+IDApIHRoaXMubGlzdFNjcm9sbCA9IGxpc3Quc2Nyb2xsVG9wO1xuICAgIH0pO1xuICAgIHRpbGVzPy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7XG4gICAgICBpZiAodGlsZXMuY2xpZW50SGVpZ2h0ID4gMCkgdGhpcy50aWxlc1Njcm9sbCA9IHRpbGVzLnNjcm9sbFRvcDtcbiAgICB9KTtcbiAgICByb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS13aycpLmZvckVhY2goKGVsKSA9PiB7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgcm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6aG0td2snKS5mb3JFYWNoKCh4KSA9PiB7XG4gICAgICAgICAgY29uc3Qgb24gPSB4ID09PSBlbDtcbiAgICAgICAgICB4LmNsYXNzTGlzdC50b2dnbGUoJ2J6aG0td2stLXNlbCcsIG9uKTtcbiAgICAgICAgICB4LnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJywgU3RyaW5nKG9uKSk7XG4gICAgICAgIH0pO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICAgIGlmICh0YXJnZXQuY2xvc2VzdCgnW2RhdGEtaG9tZS1jb3B5XScpKSB7XG4gICAgICAgIHRoaXMuYXBpLmR1cGxpY2F0ZT8uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHJvdyA9IHRhcmdldC5jbG9zZXN0KCcuYnpobS1lcm93LCAuYnpobS1tLXRpbGUnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoIXJvdykgcmV0dXJuO1xuICAgICAgY29uc3QgaWQgPSByb3cuZGF0YXNldC5lbnRyeUlkIHx8ICcnO1xuICAgICAgY29uc3QgZW50cnkgPSB0aGlzLmFwaS5lbnRyaWVzKCkuZmluZCgoeCkgPT4geC5pZCA9PT0gaWQpO1xuICAgICAgaWYgKGVudHJ5KSB0aGlzLmFwaS5ydW4oZW50cnkpO1xuICAgIH0pO1xuICB9XG59XG5cbmZ1bmN0aW9uIGVzY2FwZUh0bWwoczogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyhzKVxuICAgIC5yZXBsYWNlKC8mL2csICcmYW1wOycpXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7JylcbiAgICAucmVwbGFjZSgvXCIvZywgJyZxdW90OycpXG4gICAgLnJlcGxhY2UoLycvZywgJyYjMzk7Jyk7XG59XG5cbmZ1bmN0aW9uIGVzY2FwZUF0dHIoczogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGVzY2FwZUh0bWwocyk7XG59XG4iLCAiLyoqXG4gKiDlrr/kuLvnrqHnkIblmajvvJrmiorlkIzkuIDku73lhaXlj6PpnaLmnb/vvIguYnotaG9tZS1ob3N077yJ5YGc6Z2g5YiwIE9ic2lkaWFuIOWQhOWkhOOAglxuICpcbiAqIOW9ouaAge+8mlxuICogIC0gZmxvYXQgICAgICDoh6rnlLHmta7nqpfvvIjlj6/mi5bliqjjgIHlj6/nvKnmlL7jgIHkvY3nva7orrDlv4bvvIlcbiAqICAtIGxlZnQvcmlnaHQg5Y6f55Sf5L6n6L655qCP6aG177yISXRlbVZpZXcgbGVhZu+8jOWPr+iiq+WOn+eUn+aLluWHuuadpe+8iVxuICogIC0gdGFiICAgICAgICDljp/nlJ/moIfnrb7pobXvvIhJdGVtVmlldyBsZWFm77yJXG4gKiAgLSBkb2NrICAgICAgIOW6lemDqOW3peWFt+adoe+8iG1hY09TIERvY2sg5byP77yJXG4gKiAgLSBpc2xhbmQgICAgIOmhtumDqOeBteWKqOWym1xuICogIC0gZWRnZS1sZWZ0IC8gZWRnZS1yaWdodCAg5L6n5qCP5YWz6Zet5pe255qE6LS06L656Ieq5Yqo5pi+6ZqQXG4gKiAgLSByaWJib24gICAgIOW3puS+p+Wbvuagh+WMulxuICogIC0gc3RhdHVzICAgICDnirbmgIHmoI9cbiAqICAtIGhlYWRlciAgICAg5qCH562+6aG15Y+z5LiK6KeS5pON5L2c5Zu+5qCH5Yy6XG4gKlxuICog5ouW5Yqo5YWl5Y+j5piv6Z2i5p2/6aG26YOo5pW05p2hIDEycHjvvIguYnpobS1ncmlw77yJ77ya5ouW5Yqo5pe26YCQ5Yy66auY5Lqu77yM5p2+5omL5bCx5pCs5a6277ybXG4gKiDmkKzlrrblj6rnp7vliqjlkIzkuIDkuKogRE9NIOiKgueCue+8jOS4jemHjeW7uuWGheWuueOAglxuICovXG5pbXBvcnQgdHlwZSB7IFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBOb3RpY2UsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi4vcmVnaXN0cnknO1xuaW1wb3J0IHR5cGUgeyBQYW5lbCB9IGZyb20gJy4uL3BhbmVsJztcbmltcG9ydCB7IEhvbWVWaWV3IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IHR5cGUgSG9zdEtpbmQgPVxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcbiAgfCAnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UtbGVmdCcgfCAnZWRnZS1yaWdodCdcbiAgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic7XG5cbmV4cG9ydCBjb25zdCBLSU5EX05BTUU6IFJlY29yZDxIb3N0S2luZCwgc3RyaW5nPiA9IHtcbiAgZmxvYXQ6ICfmta7nqpcnLFxuICBsZWZ0OiAn5bem5qCP6aG1JyxcbiAgcmlnaHQ6ICflj7PmoI/pobUnLFxuICB0YWI6ICfmoIfnrb7pobUnLFxuICBib3R0b206ICflupXmoI8nLFxuICBpc2xhbmQ6ICfngbXliqjlspsnLFxuICAnZWRnZS1sZWZ0JzogJ+W3pui0tOi+uScsXG4gICdlZGdlLXJpZ2h0JzogJ+WPs+i0tOi+uScsXG4gIHJpYmJvbjogJ+Wbvuagh+WMuicsXG4gIHN0YXR1c2JhcjogJ+eKtuaAgeagjycsXG4gIGhlYWRlcjogJ+mhteecieWbvuaghycsXG59O1xuXG4vKiog5aSa5Lu95rWu56qX5Y+g5Zyo5LiA6LW35pe277yM5pyA6L+R56Kw6L+H55qE6YKj5Lu95Zyo5pyA5LiK6Z2i77yb5LiK6ZmQ5Y6L5Zyo5Y6f55Sf5by556qXIDUwIOS5i+S4iyAqL1xubGV0IGZsb2F0WiA9IDIwO1xuXG4vKiog5pen54mIIGRhdGEuanNvbiDph4znmoTlvaLmgIEgaWTvvIhkb2NrIC8gc3RhdHVz77yJ4oaSIOeOsOihjCBpZO+8jOivu+WIsOaXtumdmem7mOi/geenuyAqL1xuY29uc3QgTEVHQUNZX0tJTkQ6IFJlY29yZDxzdHJpbmcsIEhvc3RLaW5kPiA9IHtcbiAgZG9jazogJ2JvdHRvbScsXG4gIHN0YXR1czogJ3N0YXR1c2JhcicsXG59O1xuXG5pbnRlcmZhY2UgSG9zdERhdGEge1xuICBraW5kPzogSG9zdEtpbmQ7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgZmxvYXRTaXplPzogeyB3OiBudW1iZXI7IGg6IG51bWJlciB9IHwgbnVsbDtcbn1cblxuaW50ZXJmYWNlIERyb3Bab25lIHtcbiAga2luZDogSG9zdEtpbmQ7XG4gIHJlY3Q/OiBET01SZWN0O1xufVxuXG5leHBvcnQgY2xhc3MgSG9zdE1hbmFnZXIge1xuICBraW5kOiBIb3N0S2luZCA9ICdmbG9hdCc7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgcGFuZWw6IFBhbmVsO1xuICBwcml2YXRlIGNvcHlJZDogc3RyaW5nO1xuICBwcml2YXRlIGZsb2F0UG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmbG9hdFNpemU6IHsgdzogbnVtYmVyOyBoOiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0UmVzaXplT2JzZXJ2ZXI6IFJlc2l6ZU9ic2VydmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZmxvYXRMYXllcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzaGVsZjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBnaG9zdDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkcmFnOiB7XG4gICAgcG9pbnRlcklkOiBudW1iZXI7XG4gICAgc3RhcnRYOiBudW1iZXI7XG4gICAgc3RhcnRZOiBudW1iZXI7XG4gICAgb3JpZ2luOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH07XG4gICAgbW92ZWQ6IGJvb2xlYW47XG4gICAgZnJvbUZsb2F0OiBib29sZWFuO1xuICAgIHJvb3Q6IEhUTUxFbGVtZW50O1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgem9uZTogRHJvcFpvbmUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib3R0b21FbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBpc2xhbmRFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlZGdlRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZWRnZUNsb3NlVGltZXIgPSAwO1xuICBwcml2YXRlIHJpYmJvbkVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHN0YXR1c2JhckVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhlYWRlclZpZXdzID0gbmV3IFNldDx1bmtub3duPigpO1xuICBwcml2YXRlIGhlYWRlckFjdGlvbnM6IEhUTUxFbGVtZW50W10gPSBbXTtcbiAgcHJpdmF0ZSBzYXZlVGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVzY0hhbmRsZXI6ICgoZTogS2V5Ym9hcmRFdmVudCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihwbHVnaW46IEJ6SG9tZVBsdWdpbiwgcGFuZWw6IFBhbmVsLCBjb3B5SWQ6IHN0cmluZykge1xuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIHRoaXMucGFuZWwgPSBwYW5lbDtcbiAgICB0aGlzLmNvcHlJZCA9IGNvcHlJZDtcbiAgICAvLyDmlrDlu7rlia/mnKzml7YgcmVzdG9yZSgpIOi/mOayoei3ke+8jOWFiOaKiuaMgeS5heWMlueahOS9jee9ri/lsLrlr7jmjqXkvY/vvJvlkKbliJkgc2hvd0Zsb2F0IOeahCBwZXJzaXN0IOS8muaKiuWug+WGmeWbniBudWxsXG4gICAgY29uc3QgZGF0YSA9IHBsdWdpbi5nZXRDb3B5RGF0YShjb3B5SWQpIGFzIEhvc3REYXRhO1xuICAgIGlmIChkYXRhPy5mbG9hdCAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC54KSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdC55KSkge1xuICAgICAgdGhpcy5mbG9hdFBvcyA9IHsgeDogZGF0YS5mbG9hdC54LCB5OiBkYXRhLmZsb2F0LnkgfTtcbiAgICB9XG4gICAgaWYgKGRhdGE/LmZsb2F0U2l6ZSAmJiBOdW1iZXIuaXNGaW5pdGUoZGF0YS5mbG9hdFNpemUudykgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLmgpXG4gICAgICAmJiBkYXRhLmZsb2F0U2l6ZS53ID49IDMwMCAmJiBkYXRhLmZsb2F0U2l6ZS5oID49IDI2MCkge1xuICAgICAgdGhpcy5mbG9hdFNpemUgPSB7IHc6IGRhdGEuZmxvYXRTaXplLncsIGg6IGRhdGEuZmxvYXRTaXplLmggfTtcbiAgICB9XG4gICAgY29uc3QgcmF3ID0gU3RyaW5nKGRhdGE/LmtpbmQgfHwgJycpO1xuICAgIHRoaXMua2luZCA9IChMRUdBQ1lfS0lORFtyYXddID8/IChyYXcgfHwgJ2Zsb2F0JykpIGFzIEhvc3RLaW5kO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXQgdmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4udmlld1R5cGVPZih0aGlzLmNvcHlJZCk7XG4gIH1cblxuICAvKiog5ZOq5Lu96Z2i5p2/6KKr56Kw6L+H77yM5ZG95Luk6Z2i5p2/55qEIHBsYWNlL29wZW4g5bCx5L2c55So5LqO5ZOq5Lu9ICovXG4gIHByaXZhdGUgbWFya0FjdGl2ZSgpOiB2b2lkIHtcbiAgICB0aGlzLnBsdWdpbi5zZXRBY3RpdmVDb3B5KHRoaXMuY29weUlkKTtcbiAgfVxuXG4gIHByaXZhdGUgcmFpc2VGbG9hdCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZmxvYXRMYXllcj8uaXNDb25uZWN0ZWQpIHJldHVybjtcbiAgICBpZiAoZmxvYXRaID49IDQ0KSBmbG9hdFogPSAyMDtcbiAgICB0aGlzLmZsb2F0TGF5ZXIuc3R5bGUuekluZGV4ID0gU3RyaW5nKCsrZmxvYXRaKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0IGFwcCgpOiBhbnkge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi5hcHA7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDnlJ/lkb3lkajmnJ8gPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5ZCv5Yqo5oGi5aSN77ya5Y+q5oyC5bi46am75b2i5oCB77yI5bqV5qCPIC8g54G15Yqo5bKbIC8g6LS06L65IC8g5Zu+5qCH5YWl5Y+j77yJ77yM5YaF5a655LiN6Ieq5Yqo5omT5byAICovXG4gIGFzeW5jIHJlc3RvcmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IHRoaXMucGx1Z2luLmdldENvcHlEYXRhKHRoaXMuY29weUlkKSBhcyBIb3N0RGF0YTtcbiAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH07XG4gICAgfVxuICAgIGlmIChkYXRhPy5mbG9hdFNpemUgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXRTaXplLncpICYmIE51bWJlci5pc0Zpbml0ZShkYXRhLmZsb2F0U2l6ZS5oKVxuICAgICAgJiYgZGF0YS5mbG9hdFNpemUudyA+PSAzMDAgJiYgZGF0YS5mbG9hdFNpemUuaCA+PSAyNjApIHtcbiAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3OiBkYXRhLmZsb2F0U2l6ZS53LCBoOiBkYXRhLmZsb2F0U2l6ZS5oIH07XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICBjb25zdCBraW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gcmF3KSBhcyBIb3N0S2luZCB8ICcnO1xuICAgIGlmICgha2luZCkgcmV0dXJuO1xuICAgIHRoaXMua2luZCA9IGtpbmQgYXMgSG9zdEtpbmQ7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nKSB0aGlzLm1vdW50Qm90dG9tKCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JykgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1yaWdodCcpIHRoaXMubW91bnRFZGdlKCdyaWdodCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIHRoaXMubW91bnRIZWFkZXJFbnRyeSgpO1xuICB9XG5cbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xuICBvcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5vcGVuRWRnZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICBjYXNlICdib3R0b20nOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBpc1Zpc2libGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIgJiYgcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSB7XG4gICAgICByZXR1cm4gdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgIT09ICdub25lJztcbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmta7nqpcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBzaG93RmxvYXQoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLmVuc3VyZUZsb2F0TGF5ZXIoKTtcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcbiAgICBsYXllci5zdHlsZS5kaXNwbGF5ID0gJyc7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWZsb2F0Jyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgIGlmICh0aGlzLmZsb2F0U2l6ZSkgdGhpcy5hcHBseUZsb2F0U2l6ZShyb290LCB0aGlzLmZsb2F0U2l6ZSk7XG4gICAgaWYgKHRoaXMuZmxvYXRQb3MpIHRoaXMuYXBwbHlGbG9hdFBvcyhyb290LCB0aGlzLmNsYW1wRmxvYXRQb3Mocm9vdCwgdGhpcy5mbG9hdFBvcykpO1xuICAgIGVsc2Uge1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICB9XG4gICAgdGhpcy5yYWlzZUZsb2F0KCk7XG4gICAgdGhpcy5vYnNlcnZlRmxvYXRSZXNpemUocm9vdCk7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0TGFiZWwoS0lORF9OQU1FLmZsb2F0KTtcbiAgICB0aGlzLmtpbmQgPSAnZmxvYXQnO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gIH1cblxuICBwcml2YXRlIGhpZGVGbG9hdCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5mbG9hdExheWVyKSB0aGlzLmZsb2F0TGF5ZXIuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnN1cmVGbG9hdExheWVyKCk6IEhUTUxFbGVtZW50IHtcbiAgICBpZiAodGhpcy5mbG9hdExheWVyPy5pc0Nvbm5lY3RlZCkgcmV0dXJuIHRoaXMuZmxvYXRMYXllcjtcbiAgICBjb25zdCBsYXllciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGxheWVyLmNsYXNzTmFtZSA9ICdiei1ob21lLWZsb2F0LWxheWVyJztcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGxheWVyKTtcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBsYXllcjtcbiAgICByZXR1cm4gbGF5ZXI7XG4gIH1cblxuICBwcml2YXRlIGFwcGx5RmxvYXRQb3Mocm9vdDogSFRNTEVsZW1lbnQsIHBvczogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9KTogdm9pZCB7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICByb290LnN0eWxlLmxlZnQgPSBgJHtNYXRoLnJvdW5kKHBvcy54KX1weGA7XG4gICAgcm9vdC5zdHlsZS50b3AgPSBgJHtNYXRoLnJvdW5kKHBvcy55KX1weGA7XG4gIH1cblxuICAvKiog56a75byA5rWu56qX5pe25riF5o6J6K6w5b+G5bC65a+477ya5L6n5qCPIC8g5qCH562+6aG1IC8g6LS06L656YO95pyJ5ZCE6Ieq55qEIDEwMCUg5a695bqm77yM5LiN6IO95bim552AIDg4MCDov5vljrsgKi9cbiAgcHJpdmF0ZSBjbGVhckZsb2F0U2l6ZShyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IHBhbmVsID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tcGFuZWwnKTtcbiAgICBpZiAoIXBhbmVsKSByZXR1cm47XG4gICAgcGFuZWwuc3R5bGUud2lkdGggPSAnJztcbiAgICBwYW5lbC5zdHlsZS5oZWlnaHQgPSAnJztcbiAgfVxuXG4gIC8qKiDorrDmta7nqpflsLrlr7jvvJpyZXNpemUg5omL5p+E5L2c55So5ZyoIC5iemhtLXBhbmVsIOS4iu+8jOWGheiBlOagt+W8j+S5n+iQveWugyAqL1xuICBwcml2YXRlIGFwcGx5RmxvYXRTaXplKHJvb3Q6IEhUTUxFbGVtZW50LCBzaXplOiB7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICBjb25zdCBwYW5lbCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXBhbmVsJyk7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIHBhbmVsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZChzaXplLncpfXB4YDtcbiAgICBwYW5lbC5zdHlsZS5oZWlnaHQgPSBgJHtNYXRoLnJvdW5kKHNpemUuaCl9cHhgO1xuICB9XG5cbiAgLyoqIOeUqOaIt+aLluWPs+S4i+inkuaUueWwuuWvuOWQjuiusOS4i+adpe+8m+WPquWcqOa1rueql+aAgeS4lOahjOmdouerr+iusO+8jOW1jOi/m+S+p+agjy/np7vliqjnq6/lhajlsY/nmoTkuI3nrpcgKi9cbiAgcHJpdmF0ZSBvYnNlcnZlRmxvYXRSZXNpemUocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIgPSBudWxsO1xuICAgIGlmICh0eXBlb2YgUmVzaXplT2JzZXJ2ZXIgPT09ICd1bmRlZmluZWQnKSByZXR1cm47XG4gICAgY29uc3QgcGFuZWwgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1wYW5lbCcpO1xuICAgIGlmICghcGFuZWwpIHJldHVybjtcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIgPSBuZXcgUmVzaXplT2JzZXJ2ZXIoKCkgPT4ge1xuICAgICAgaWYgKHRoaXMua2luZCAhPT0gJ2Zsb2F0JyB8fCAhcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSByZXR1cm47XG4gICAgICBpZiAod2luZG93LmlubmVyV2lkdGggPD0gNzY4KSByZXR1cm47XG4gICAgICAvLyDnlKggb2Zmc2V0V2lkdGggLyBvZmZzZXRIZWlnaHQg5biD5bGA5bC65a+477ya5YWl5Zy65Yqo55S75bimIHNjYWxl77yMZ2V0Qm91bmRpbmdDbGllbnRSZWN0IOS8muaKiiA3NjAg6YeP5oiQIDc0OVxuICAgICAgY29uc3QgdyA9IE1hdGgucm91bmQocGFuZWwub2Zmc2V0V2lkdGgpO1xuICAgICAgY29uc3QgaCA9IE1hdGgucm91bmQocGFuZWwub2Zmc2V0SGVpZ2h0KTtcbiAgICAgIGlmICh3IDwgMzAwIHx8IGggPCAyNjApIHJldHVybjtcbiAgICAgIGlmICh0aGlzLmZsb2F0U2l6ZSAmJiBNYXRoLmFicyh0aGlzLmZsb2F0U2l6ZS53IC0gdykgPCAxICYmIE1hdGguYWJzKHRoaXMuZmxvYXRTaXplLmggLSBoKSA8IDEpIHJldHVybjtcbiAgICAgIHRoaXMuZmxvYXRTaXplID0geyB3LCBoIH07XG4gICAgICB0aGlzLnBlcnNpc3QoKTtcbiAgICB9KTtcbiAgICB0aGlzLmZsb2F0UmVzaXplT2JzZXJ2ZXIub2JzZXJ2ZShwYW5lbCk7XG4gIH1cblxuICAvKiog5oGi5aSN6K6w5b+G5L2N572u5pe25aS55Zue6KeG5Y+j77ya5o2i6L+H5pi+56S65ZmoIC8g5pS56L+H57yp5pS+5ZCO77yM5pen5Z2Q5qCH5Y+v6IO95pW05Z2X6JC95Zyo5bGP5bmV5aSWICovXG4gIHByaXZhdGUgY2xhbXBGbG9hdFBvcyhyb290OiBIVE1MRWxlbWVudCwgcG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0pOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IHIgPSByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHcgPSByLndpZHRoIHx8IDg4MDtcbiAgICBjb25zdCBoID0gci5oZWlnaHQgfHwgNjgwO1xuICAgIGNvbnN0IG1heFggPSBNYXRoLm1heCg4LCB3aW5kb3cuaW5uZXJXaWR0aCAtIHcgLSA4KTtcbiAgICBjb25zdCBtYXhZID0gTWF0aC5tYXgoOCwgd2luZG93LmlubmVySGVpZ2h0IC0gaCAtIDgpO1xuICAgIHJldHVybiB7XG4gICAgICB4OiBNYXRoLm1pbihNYXRoLm1heCg4LCBwb3MueCksIG1heFgpLFxuICAgICAgeTogTWF0aC5taW4oTWF0aC5tYXgoOCwgcG9zLnkpLCBtYXhZKSxcbiAgICB9O1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5Y6f55Sf5L6n5qCPIC8g5qCH562+6aG1ID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgYXN5bmMgb3BlblNpZGUoc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0Jyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIGxldCBsZWFmID0gYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmVuc3VyZVNpZGVMZWFmKHRoaXMudmlld1R5cGUsIHNpZGUsIHtcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgIHJldmVhbDogdHJ1ZSxcbiAgICB9KTtcbiAgICBpZiAodGhpcy5pc1N0YWxlTGVhZihsZWFmKSkge1xuICAgICAgbGVhZi5kZXRhY2goKTtcbiAgICAgIGxlYWYgPSBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYodGhpcy52aWV3VHlwZSwgc2lkZSwge1xuICAgICAgICBhY3RpdmU6IHRydWUsXG4gICAgICAgIHJldmVhbDogdHJ1ZSxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KSB0aGlzLmF0dGFjaFRvVmlldyhsZWFmLnZpZXcpO1xuICAgIHRoaXMua2luZCA9IHNpZGU7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgYXN5bmMgb3BlblRhYigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJyk7XG4gICAgLy8g5Y+q5aSN55So5Li75Yy65Z+f55qE6aaW6aG15qCH562+77yb5L6n5qCP6YeM6YKj5Lu95LiN566X77yI5ZCm5YiZ44CM5ouW5Yiw5qCH562+5qCP44CN5Lya5oqK6Z2i5p2/55WZ5Zyo5L6n5qCP77yJXG4gICAgbGV0IGV4aXN0aW5nID0gKHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKVxuICAgICAgLmZpbmQoKGwpID0+IHRoaXMuc2lkZU9mKGwpID09PSBudWxsKTtcbiAgICBpZiAoZXhpc3RpbmcgJiYgdGhpcy5pc1N0YWxlTGVhZihleGlzdGluZykpIHtcbiAgICAgIGV4aXN0aW5nLmRldGFjaCgpO1xuICAgICAgZXhpc3RpbmcgPSB1bmRlZmluZWQ7XG4gICAgfVxuICAgIGNvbnN0IGxlYWY6IFdvcmtzcGFjZUxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKGV4aXN0aW5nKSB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihleGlzdGluZyk7XG4gICAgZWxzZSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IHRoaXMudmlld1R5cGUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KSB0aGlzLmF0dGFjaFRvVmlldyhsZWFmLnZpZXcpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKGxlYWYpO1xuICAgIHRoaXMua2luZCA9ICd0YWInO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdExhYmVsKEtJTkRfTkFNRS50YWIpO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qKiDng63ph43ovb3lkI7ml6fmj5Lku7bnlZnkuIvnmoTlkIznsbvlnovop4blm77vvJppbnN0YW5jZW9mIOS4jeiupO+8jOW+l+aNouS4gOS4quecn+ato+WxnuS6juacrOi9ruaPkuS7tueahOinhuWbviAqL1xuICBwcml2YXRlIGlzU3RhbGVMZWFmKGxlYWY6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHwgdW5kZWZpbmVkKTogYm9vbGVhbiB7XG4gICAgaWYgKCFsZWFmKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgdmlldyA9IGxlYWYudmlldyBhcyB7IGdldFZpZXdUeXBlPzogKCkgPT4gc3RyaW5nIH0gfCBudWxsO1xuICAgIHJldHVybiB2aWV3Py5nZXRWaWV3VHlwZT8uKCkgPT09IHRoaXMudmlld1R5cGUgJiYgISh2aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBlbnN1cmVWaWV3KGxlYWY6IFdvcmtzcGFjZUxlYWYpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIShsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykpIHtcbiAgICAgIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogdGhpcy52aWV3VHlwZSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8qKiDop4blm77miZPlvIDvvJrpnaLmnb/moLnmkKzov5vop4blm77lrrnlmaggKi9cbiAgYXR0YWNoVG9WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgaWYgKHJvb3QucGFyZW50RWxlbWVudCAhPT0gdmlldy5jb250ZW50RWwpIHZpZXcuY29udGVudEVsLmFwcGVuZENoaWxkKHJvb3QpO1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1lbWJlZGRlZCcpO1xuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1lZGdlJyk7XG4gICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICB0aGlzLmNsZWFyRmxvYXRTaXplKHJvb3QpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICBjb25zdCBsZWFmID0gKHZpZXcgYXMgdW5rbm93biBhcyB7IGxlYWY/OiBXb3Jrc3BhY2VMZWFmIH0pLmxlYWY7XG4gICAgdGhpcy5raW5kID0gbGVhZiA/ICh0aGlzLnNpZGVPZihsZWFmKSA/PyAndGFiJykgOiAndGFiJztcbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUVbdGhpcy5raW5kXSk7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog6KeG5Zu+5YWz6Zet77yI55So5oi354K5IMOXIC8g5o+S5Lu25Y246L2977yJ77ya6Z2i5p2/5qC55YWI5a+E5a2Y77yM5LiN6ZSA5q+BICovXG4gIGRldGFjaEZyb21WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKHJvb3QgJiYgdmlldy5jb250ZW50RWwuY29udGFpbnMocm9vdCkpIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBwcml2YXRlIHNpZGVPZihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogJ2xlZnQnIHwgJ3JpZ2h0JyB8IG51bGwge1xuICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IGNvbnRhaW5lckVsPzogSFRNTEVsZW1lbnQgfSkuY29udGFpbmVyRWw7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0JykpIHJldHVybiAnbGVmdCc7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSByZXR1cm4gJ3JpZ2h0JztcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW6lemDqCBEb2NrID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRCb3R0b20oKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKHRoaXMuYm90dG9tRWw/LmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgY29uc3QgZG9jayA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGl0ZW1zLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtcyc7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLnNsaWNlKDAsIDEyKSkge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtJztcbiAgICAgIGJ0bi50aXRsZSA9IGUubmFtZTtcbiAgICAgIGJ0bi5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCBlLm5hbWUpO1xuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taWMnO1xuICAgICAgaWYgKGUuY29sb3IpIGljLnN0eWxlLmNvbG9yID0gZS5jb2xvcjtcbiAgICAgIHNldEljb24oaWMsIGUuaWNvbiB8fCAnYm94Jyk7XG4gICAgICBidG4uYXBwZW5kQ2hpbGQoaWMpO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XG4gICAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICB0aGlzLnJ1bkVudHJ5KGUpO1xuICAgICAgfSk7XG4gICAgICBpdGVtcy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgICBjb25zdCBob21lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgaG9tZS50eXBlID0gJ2J1dHRvbic7XG4gICAgaG9tZS5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSBiei1ob21lLWJvdHRvbS1pdGVtLS1ob21lJztcbiAgICBob21lLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgaG9tZS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XG4gICAgY29uc3QgaGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGhpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taWMnO1xuICAgIHNldEljb24oaGljLCAnbGF5b3V0LWdyaWQnKTtcbiAgICBob21lLmFwcGVuZENoaWxkKGhpYyk7XG4gICAgaG9tZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChldikgPT4ge1xuICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH0pO1xuICAgIGRvY2suYXBwZW5kKGl0ZW1zLCBob21lKTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGRvY2spO1xuICAgIHRoaXMuYm90dG9tRWwgPSBkb2NrO1xuICAgIHRoaXMua2luZCA9ICdib3R0b20nO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6aG26YOo54G15Yqo5bKbID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRJc2xhbmQoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKHRoaXMuaXNsYW5kRWw/LmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgY29uc3QgaXNsYW5kID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgaXNsYW5kLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZCc7XG4gICAgaXNsYW5kLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGNvbnN0IGRvdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBkb3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLWRvdCc7XG4gICAgY29uc3QgdGltZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICB0aW1lLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC10aW1lJztcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIHRpbWUudGV4dENvbnRlbnQgPSBgJHtTdHJpbmcobm93LmdldEhvdXJzKCkpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKG5vdy5nZXRNaW51dGVzKCkpLnBhZFN0YXJ0KDIsICcwJyl9YDtcbiAgICBjb25zdCBzdWIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgc3ViLmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC1zdWInO1xuICAgIHN1Yi50ZXh0Q29udGVudCA9IGAke3RoaXMucGx1Z2luLmVudHJpZXNGb3IodGhpcy5jb3B5SWQpLmxlbmd0aH0g5Liq5YWl5Y+jYDtcbiAgICBpc2xhbmQuYXBwZW5kKGRvdCwgdGltZSwgc3ViKTtcbiAgICBpc2xhbmQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNob3dGbG9hdCgpKTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGlzbGFuZCk7XG4gICAgdGhpcy5pc2xhbmRFbCA9IGlzbGFuZDtcbiAgICB0aGlzLmtpbmQgPSAnaXNsYW5kJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi0tOi+ueiHquWKqOaYvumakCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50RWRnZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgaWYgKHRoaXMuZWRnZUVsPy5pc0Nvbm5lY3RlZCkge1xuICAgICAgaWYgKHRoaXMua2luZCA9PT0gYGVkZ2UtJHtzaWRlfWApIHJldHVybjtcbiAgICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdlZGdlJyk7XG4gICAgfVxuICAgIGNvbnN0IGVkZ2UgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlZGdlLmNsYXNzTmFtZSA9IGBiei1ob21lLWVkZ2UgYnotaG9tZS1lZGdlLS0ke3NpZGV9YDtcbiAgICBjb25zdCByYWlsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcmFpbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXJhaWwnO1xuICAgIHJhaWwuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2J1dHRvbicpO1xuICAgIHJhaWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIHJhaWwudGl0bGUgPSAn5YWl5Y+jJztcbiAgICBjb25zdCBwYW5lbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHBhbmVsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcGFuZWwnO1xuICAgIGVkZ2UuYXBwZW5kKHJhaWwsIHBhbmVsKTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVkZ2UpO1xuICAgIHRoaXMuZWRnZUVsID0gZWRnZTtcblxuICAgIGNvbnN0IG9wZW4gPSAoKTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xuICAgICAgaWYgKGVkZ2UuY2xhc3NMaXN0LmNvbnRhaW5zKCdiei1ob21lLWVkZ2UtLW9wZW4nKSkgcmV0dXJuO1xuICAgICAgZWRnZS5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICAgIHRoaXMuY2xlYXJGbG9hdFNpemUocm9vdCk7XG4gICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gICAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChzaWRlID09PSAnbGVmdCcgPyBLSU5EX05BTUVbJ2VkZ2UtbGVmdCddIDogS0lORF9OQU1FWydlZGdlLXJpZ2h0J10pO1xuICAgICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB9O1xuICAgIGNvbnN0IHNjaGVkdWxlQ2xvc2UgPSAoKTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xuICAgICAgdGhpcy5lZGdlQ2xvc2VUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IGVkZ2UuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyksIDYyMCk7XG4gICAgfTtcbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBvcGVuKTtcbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgb3Blbik7XG4gICAgcGFuZWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VlbnRlcicsICgpID0+IHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5lZGdlQ2xvc2VUaW1lcikpO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcbiAgICBlZGdlLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcbiAgICB0aGlzLmtpbmQgPSBgZWRnZS0ke3NpZGV9YDtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlbkVkZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWRnZSA9IHRoaXMuZWRnZUVsO1xuICAgIGlmICghZWRnZSkgcmV0dXJuO1xuICAgIGVkZ2UuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XG4gICAgY29uc3QgcGFuZWwgPSBlZGdlLnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVkZ2UtcGFuZWwnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHBhbmVsKSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgICAgdGhpcy5jbGVhckZsb2F0U2l6ZShyb290KTtcbiAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xuICAgIH1cbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdExhYmVsKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gS0lORF9OQU1FWydlZGdlLXJpZ2h0J10gOiBLSU5EX05BTUVbJ2VkZ2UtbGVmdCddKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWbvuagh+WFpeWPo++8iHJpYmJvbiAvIOeKtuaAgeagjyAvIOWPs+S4iuinku+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50UmliYm9uRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKCF0aGlzLnJpYmJvbkVsKSB7XG4gICAgICB0aGlzLnJpYmJvbkVsID0gdGhpcy5wbHVnaW4uYWRkUmliYm9uSWNvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4gdGhpcy5zaG93RmxvYXQoKSk7XG4gICAgfVxuICAgIHRoaXMua2luZCA9ICdyaWJib24nO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5wbHVnaW4uYWRkU3RhdHVzQmFySXRlbSgpO1xuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzYmFyJyk7XG4gICAgICBlbC5zZXRUZXh0KCflhaXlj6MnKTtcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IGVsO1xuICAgIH1cbiAgICB0aGlzLmtpbmQgPSAnc3RhdHVzYmFyJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIG1vdW50SGVhZGVyRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrQWN0aXZlKCk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gICAgdGhpcy5raW5kID0gJ2hlYWRlcic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog5Zyo5b2T5YmN5r+A5rS76KeG5Zu+55qE5Y+z5LiK6KeS5Yqg5LiA5p6a5pON5L2c5Zu+5qCH77yI5YiHIHRhYiDml7booaXmjILmlrDop4blm77vvIkgKi9cbiAgaW5zdGFsbEhlYWRlckFjdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmFjdGl2ZUxlYWY7XG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7XG4gICAgICBhZGRBY3Rpb24/OiAoaWNvbjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBjYjogKGU6IE1vdXNlRXZlbnQpID0+IHZvaWQpID0+IEhUTUxFbGVtZW50O1xuICAgIH0gfCBudWxsO1xuICAgIGlmICghdmlldz8uYWRkQWN0aW9uIHx8IHRoaXMuaGVhZGVyVmlld3MuaGFzKHZpZXcpKSByZXR1cm47XG4gICAgdGhpcy5oZWFkZXJWaWV3cy5hZGQodmlldyk7XG4gICAgY29uc3QgZWwgPSB2aWV3LmFkZEFjdGlvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4gdGhpcy5zaG93RmxvYXQoKSk7XG4gICAgaWYgKGVsKSB0aGlzLmhlYWRlckFjdGlvbnMucHVzaChlbCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpnaLmnb/liqjkvZwgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog54K55YWl5Y+j77ya5omn6KGM5ZG95LukIC8g5Zue6LCD77yb5rWu56qX5b2i5oCB5LiL6K6p5L2NICovXG4gIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmIChlbnRyeS50YXJnZXQpIHtcbiAgICAgIHRoaXMuZGlzbWlzc0Zvck5hdmlnYXRpb24oKTtcbiAgICAgIHZvaWQgdGhpcy5wbHVnaW4ucnVuRW50cnkoZW50cnksIHRoaXMuY29weUlkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgbGV0IG9rID0gZmFsc2U7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChlbnRyeS5ydW4pIHtcbiAgICAgICAgdm9pZCBlbnRyeS5ydW4oKTtcbiAgICAgICAgb2sgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChlbnRyeS5jb21tYW5kKSB7XG4gICAgICAgIG9rID0gdGhpcy5hcHAuY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKGVudHJ5LmNvbW1hbmQpICE9PSBmYWxzZTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbYnotaG9tZV0g5YWl5Y+j5omn6KGM5aSx6LSlJywgZW50cnkuaWQsIGUpO1xuICAgIH1cbiAgICBpZiAoIW9rKSBuZXcgTm90aWNlKGDjgIwke2VudHJ5Lm5hbWV944CN5pqC5pe25LiN5Y+v55SoYCk7XG4gICAgdGhpcy5kaXNtaXNzRm9yTmF2aWdhdGlvbigpO1xuICB9XG5cbiAgLyoqIOaJk+W8gOWGheWuueWQjuiuqeWHuuS9jee9ru+8mua1rueqly/otLTovrnmlLbotbfvvJvkvqfmoI/pobXjgIHmoIfnrb7pobXnlZnnnYDvvIzlhoXlrrnlnKjmlrDmoIfnrb7ph4zmiZPlvIAgKi9cbiAgcHJpdmF0ZSBkaXNtaXNzRm9yTmF2aWdhdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBvd25lciA9IHRoaXMub3duZXJPZihyb290KTtcbiAgICBpZiAob3duZXIgPT09ICdmbG9hdCcpIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgZWxzZSBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICB9XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlvaLmgIHliIfmjaIgLyDmuIXnkIYgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5YWz5o6J5omA5pyJ55Sx5pys5o+S5Lu25Yib5bu655qE5Y6f55Sf6aG177yI6L+B56e75Yiw57yp55Wl5b2i5oCB5pe25YWI5pS26LWw77yM6YG/5YWN55WZ5LiL56m65qCH562+77yJICovXG4gIHByaXZhdGUgZGV0YWNoQWxsTGVhdmVzKGV4Y2VwdD86IFdvcmtzcGFjZUxlYWYpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcbiAgICAgIGlmIChsZWFmID09PSBleGNlcHQpIGNvbnRpbnVlO1xuICAgICAgbGVhZi5kZXRhY2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhpZGVQYW5lbCgpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBzaGVsZiA9IHRoaXMuZW5zdXJlU2hlbGYoKTtcbiAgICBzaGVsZi5hcHBlbmRDaGlsZChyb290KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlU2hlbGYoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnNoZWxmPy5pc0Nvbm5lY3RlZCkgcmV0dXJuIHRoaXMuc2hlbGY7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlbC5jbGFzc05hbWUgPSAnYnotaG9tZS1zaGVsZic7XG4gICAgZWwuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcbiAgICB0aGlzLnNoZWxmID0gZWw7XG4gICAgcmV0dXJuIGVsO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclBlcmlwaGVyYWwoLi4ua2luZHM6IEFycmF5PCdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZScgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic+KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBraW5kIG9mIGtpbmRzKSB7XG4gICAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgJiYgdGhpcy5ib3R0b21FbCkge1xuICAgICAgICB0aGlzLmJvdHRvbUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmJvdHRvbUVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xuICAgICAgICB0aGlzLmlzbGFuZEVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmlzbGFuZEVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XG4gICAgICAgIHRoaXMuZWRnZUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmVkZ2VFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nICYmIHRoaXMucmliYm9uRWwpIHtcbiAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5yaWJib25FbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmIHRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB7XG4gICAgICAgIGZvciAoY29uc3QgZWwgb2YgdGhpcy5oZWFkZXJBY3Rpb25zKSBlbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zID0gW107XG4gICAgICAgIHRoaXMuaGVhZGVyVmlld3MuY2xlYXIoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvKiog6Z2i5p2/5qC55b2T5YmN5oyC5Zyo5ZOq56eN5a6/5Li76YeMICovXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkgcmV0dXJuICdmbG9hdCc7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZWRnZScpKSB7XG4gICAgICByZXR1cm4gKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcpIGFzIEhvc3RLaW5kO1xuICAgIH1cbiAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAobGVhZikgcmV0dXJuIHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBob3N0TGVhZihyb290OiBIVE1MRWxlbWVudCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSh0aGlzLnZpZXdUeXBlKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcbiAgICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgdW5rbm93biBhcyB7IGNvbnRlbnRFbD86IEhUTUxFbGVtZW50IH07XG4gICAgICBpZiAodmlldz8uY29udGVudEVsPy5jb250YWlucyhyb290KSkgcmV0dXJuIGxlYWY7XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0gRVNDID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBpbnN0YWxsRXNjKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSAoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKGUua2V5ICE9PSAnRXNjYXBlJykgcmV0dXJuO1xuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICAgIC8vIOacieaooeaAgeahhuW8gOedgO+8iOWuieijheeqlyAvIOWIq+eahOaPkuS7tueahOW8leWvvOeql++8ieaXtu+8jEVzYyDlvZLlroPvvIzliKvpobrluKbmiorpnaLmnb/kuZ/lhbPkuoZcbiAgICAgIGlmIChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcubW9kYWwtY29udGFpbmVyJykpIHJldHVybjtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9O1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW1vdmVFc2MoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5lc2NIYW5kbGVyLCB0cnVlKTtcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5ouW5Yqo77yI5qiq5p2gIOKGkiDokL3ngrkg4oaSIOaQrOWutu+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIGlmIChyb290LmRhdGFzZXQuYnpSYWlzZUJvdW5kICE9PSAnMScpIHtcbiAgICAgIHJvb3QuZGF0YXNldC5ielJhaXNlQm91bmQgPSAnMSc7XG4gICAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgICB0aGlzLm1hcmtBY3RpdmUoKTtcbiAgICAgICAgdGhpcy5yYWlzZUZsb2F0KCk7XG4gICAgICB9LCB0cnVlKTtcbiAgICB9XG4gICAgY29uc3QgZ3JpcCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWdyaXAnKTtcbiAgICBpZiAoIWdyaXAgfHwgZ3JpcC5kYXRhc2V0LmJ6Qm91bmQgPT09ICcxJykgcmV0dXJuO1xuICAgIGdyaXAuZGF0YXNldC5iekJvdW5kID0gJzEnO1xuICAgIGdyaXAuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4gdGhpcy5iZWdpbkRyYWcoZSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBiZWdpbkRyYWcoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgY29uc3QgZ3JpcCA9IChlLnRhcmdldCBhcyBFbGVtZW50KS5jbG9zZXN0KCcuYnpobS1ncmlwJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHRyeSB7XG4gICAgICBncmlwPy5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xuICAgIH1cbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhIXJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKTtcbiAgICB0aGlzLmRyYWcgPSB7XG4gICAgICBwb2ludGVySWQ6IGUucG9pbnRlcklkLFxuICAgICAgc3RhcnRYOiBlLmNsaWVudFgsXG4gICAgICBzdGFydFk6IGUuY2xpZW50WSxcbiAgICAgIG9yaWdpbjogeyB4OiByZWN0LmxlZnQsIHk6IHJlY3QudG9wIH0sXG4gICAgICBtb3ZlZDogZmFsc2UsXG4gICAgICBmcm9tRmxvYXQsXG4gICAgICByb290LFxuICAgIH07XG4gICAgaWYgKGZyb21GbG9hdCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChyZWN0LmxlZnQpfXB4YDtcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChyZWN0LnRvcCl9cHhgO1xuICAgIH0gZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgfVxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5vbkRyYWdNb3ZlKGV2KTtcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EcmFnTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICBpZiAoIXN0KSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBzdC5zdGFydFg7XG4gICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSBzdC5zdGFydFk7XG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmFicyhkeCkgKyBNYXRoLmFicyhkeSkgPCA0KSByZXR1cm47XG4gICAgc3QubW92ZWQgPSB0cnVlO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XG4gICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcbiAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB7IHgsIHkgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hvd0dob3N0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xuICAgIGlmICghc3QpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgaWYgKCFzdC5tb3ZlZCkgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcbiAgICBpZiAoIXpvbmUgfHwgem9uZS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICBpZiAoIXN0LmZyb21GbG9hdCkgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIGVsc2UgdGhpcy5wZXJzaXN0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xuICB9XG5cbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMieWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gcjtcbiAgICB9O1xuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XG5cbiAgICBjb25zdCBzdGF0dXMgPSByZWN0T2YocSgnLnN0YXR1cy1iYXInKSk7XG4gICAgaWYgKHdpdGhpbihzdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzYmFyJywgcmVjdDogc3RhdHVzISB9O1xuXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcblxuICAgIGNvbnN0IGxlZnQgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKTtcbiAgICBjb25zdCByaWdodCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKTtcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhbGVmdCAmJiBsZWZ0LndpZHRoID4gNDA7XG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFyaWdodCAmJiByaWdodC53aWR0aCA+IDQwO1xuXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XG4gICAgaWYgKHggPj0gd2luZG93LmlubmVyV2lkdGggLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xuXG4gICAgY29uc3QgcmliYm9uID0gcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpO1xuICAgIGlmICh3aXRoaW4ocmliYm9uKSAmJiByaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IHJpYmJvbiEgfTtcblxuICAgIGlmICh3aXRoaW4obGVmdCkgJiYgbGVmdCEud2lkdGggPiA0MCkgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBsZWZ0ISB9O1xuICAgIGlmICh3aXRoaW4ocmlnaHQpICYmIHJpZ2h0IS53aWR0aCA+IDQwKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiByaWdodCEgfTtcblxuICAgIGNvbnN0IHRhYmJhciA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcbiAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4odGFiYmFyKSkge1xuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XG4gICAgICBpZiAodGFiYmFyICYmIHggPj0gdGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogdGFiYmFyIH07XG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogdGFiYmFyID8/IHVuZGVmaW5lZCB9O1xuICAgIH1cblxuICAgIGlmICh5ID49IHdpbmRvdy5pbm5lckhlaWdodCAtIDcyKSByZXR1cm4geyBraW5kOiAnYm90dG9tJyB9O1xuXG4gICAgcmV0dXJuIHsga2luZDogJ2Zsb2F0JyB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRab25lKHpvbmU6IERyb3Bab25lIHwgbnVsbCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xuICAgIHRoaXMuem9uZSA9IHpvbmU7XG4gICAgaWYgKCF6b25lKSByZXR1cm47XG4gICAgaWYgKHpvbmUucmVjdCkge1xuICAgICAgY29uc3QgZWwgPSB0aGlzLnpvbmVFbGVtZW50KHpvbmUua2luZCk7XG4gICAgICBlbD8uY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcm9wLXRhcmdldCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICBsZXQgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmICghaGludCkge1xuICAgICAgICBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGhpbnQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1oaW50JztcbiAgICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcbiAgICAgIH1cbiAgICAgIGhpbnQudGV4dENvbnRlbnQgPSBLSU5EX05BTUVbem9uZS5raW5kXTtcbiAgICAgIGhpbnQuZGF0YXNldC5lZGdlID0gem9uZS5raW5kO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICAgIH1cbiAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcbiAgfVxuXG4gIHByaXZhdGUgcG9zaXRpb25IaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoIWhpbnQgfHwgaGludC5zdHlsZS5kaXNwbGF5ID09PSAnbm9uZScpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIGlmICghem9uZSkgcmV0dXJuO1xuICAgIGlmICh6b25lLmtpbmQgPT09ICdib3R0b20nKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7d2luZG93LmlubmVySGVpZ2h0IC0gMTIwfXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnaXNsYW5kJykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICcxOHB4JztcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt4fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7eSAtIDM2fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAwKSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB6b25lRWxlbWVudChraW5kOiBIb3N0S2luZCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0Jyk7XG4gICAgICBjYXNlICdyaWdodCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpO1xuICAgICAgY2FzZSAndGFiJzogcmV0dXJuIHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJvb3QgLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpID8/IHEoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKTtcbiAgICAgIGNhc2UgJ3JpYmJvbic6IHJldHVybiBxKCcud29ya3NwYWNlLXJpYmJvbi5tb2QtbGVmdCcpO1xuICAgICAgY2FzZSAnc3RhdHVzYmFyJzogcmV0dXJuIHEoJy5zdGF0dXMtYmFyJyk7XG4gICAgICBjYXNlICdoZWFkZXInOiByZXR1cm4gcSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykgPz8gcSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpO1xuICAgICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclpvbmUoKTogdm9pZCB7XG4gICAgdGhpcy56b25lID0gbnVsbDtcbiAgICBmb3IgKGNvbnN0IGVsIG9mIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5iei1ob21lLWRyb3AtdGFyZ2V0JykpIHtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcbiAgICB9XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoaGludCkge1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzAnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2hvd0dob3N0KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmdob3N0KSB7XG4gICAgICBjb25zdCBnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBnLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QnO1xuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LWljJztcbiAgICAgIHNldEljb24oaWMsICdsYXlvdXQtZ3JpZCcpO1xuICAgICAgY29uc3QgdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC10aXRsZSc7XG4gICAgICB0LnRleHRDb250ZW50ID0gJ+WFpeWPoyc7XG4gICAgICBnLmFwcGVuZChpYywgdCk7XG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGcpO1xuICAgICAgdGhpcy5naG9zdCA9IGc7XG4gICAgfVxuICAgIHRoaXMuZ2hvc3Quc3R5bGUubGVmdCA9IGAke3ggKyAxNH1weGA7XG4gICAgdGhpcy5naG9zdC5zdHlsZS50b3AgPSBgJHt5ICsgMTR9cHhgO1xuICAgIHRoaXMuZ2hvc3Quc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJHaG9zdCgpOiB2b2lkIHtcbiAgICB0aGlzLmdob3N0Py5yZW1vdmUoKTtcbiAgICB0aGlzLmdob3N0ID0gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi/geenuyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgYXN5bmMgbWlncmF0ZShraW5kOiBIb3N0S2luZCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG9sZExlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6XG4gICAgICBjYXNlICdyaWdodCc6XG4gICAgICAgIGF3YWl0IHRoaXMub3BlblNpZGUoa2luZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAndGFiJzpcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnYm90dG9tJzpcbiAgICAgICAgdGhpcy5tb3VudEJvdHRvbSgpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XG4gICAgICAgIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdyaWJib24nOlxuICAgICAgICB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgICB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdoZWFkZXInOlxuICAgICAgICB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH1cbiAgICAvLyDlhoXlrrnlt7Lnu4/mjILliLDmlrDlrr/kuLvlkI7lho3lhbPml6fnmoTljp/nlJ/pobXvvJpvbkNsb3NlIOmHjCBjb250YWlucyhyb290KSDkuLrlgYfvvIxcbiAgICAvLyDkuI3kvJrmiorliJrmkKzotbDnmoTpnaLmnb/lj4jmlLblm57lr4TlrZjmir3lsYnjgIJcbiAgICBjb25zdCBub3dMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAob2xkTGVhZiAmJiBvbGRMZWFmICE9PSBub3dMZWFmKSBvbGRMZWFmLmRldGFjaCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcywgZmxvYXRTaXplOiB0aGlzLmZsb2F0U2l6ZSB9O1xuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hDb3B5KHRoaXMuY29weUlkLCBkYXRhKTtcbiAgICB9LCAyNTApO1xuICB9XG5cbiAgLyoqIOWIhyB0YWIg5pe25oqK44CM5Y+z5LiK6KeS5Zu+5qCH44CN6KGl5Yiw5paw55qE5r+A5rS76KeG5Zu+ICovXG4gIG9uQWN0aXZlTGVhZkNoYW5nZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5raW5kID09PSAnaGVhZGVyJykgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gIH1cblxuICAvKiog5Yig6Zmk5pW05Lu95Ymv5pys77ya5YWI5YWz5o6J5a6D6Ieq5bex55qE5Y6f55Sf6aG177yM5YaN5pGY5a6/5Li7ICovXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUodGhpcy52aWV3VHlwZSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBsZWFmLmRldGFjaCgpO1xuICAgIH1cbiAgICB0aGlzLmRpc3Bvc2UoKTtcbiAgfVxuXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlcj8uZGlzY29ubmVjdCgpO1xuICAgIHRoaXMuZmxvYXRSZXNpemVPYnNlcnZlciA9IG51bGw7XG4gICAgdGhpcy5jbGVhckdob3N0KCk7XG4gICAgdGhpcy5jbGVhclpvbmUoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5mbG9hdExheWVyPy5yZW1vdmUoKTtcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBudWxsO1xuICAgIHRoaXMuc2hlbGY/LnJlbW92ZSgpO1xuICAgIHRoaXMuc2hlbGYgPSBudWxsO1xuICAgIHRoaXMucGFuZWwuZGVzdHJveSgpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDpppbpobXnmoTljp/nlJ/op4blm77vvIjkvqfmoI/pobUgLyDmoIfnrb7pobXlrr/kuLvnmoTovb3kvZPvvInjgIJcbiAqIOinhuWbvuacrOi6q+S4jea4suafk+WGheWuue+8muWGheWuueague+8iC5iei1ob21lLWhvc3TvvInnlLHlrr/kuLvnrqHnkIblmajmkKzov5vmnaXvvIzop4blm77lj6rmj5DkvpvlrrnlmajjgIJcbiAqXG4gKiDmr4/kuKrpnaLmnb/lia/mnKzkuIDkuKrni6znq4vnmoQgdmlldyB0eXBl77yM6L+Z5qC35aSa5Lu96Z2i5p2/5Y+v5Lul5ZCM5pe25YGc5Zyo5L6n5qCPL+agh+etvumhtemHjO+8jFxuICogZGV0YWNoIOaXtuS5n+WPquWKqOiHquW3semCo+S4gOS7veOAglxuICovXG5pbXBvcnQgeyBJdGVtVmlldywgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgSG9zdE1hbmFnZXIgfSBmcm9tICcuL2hvc3QnO1xuXG5leHBvcnQgY29uc3QgSE9NRV9WSUVXX1BSRUZJWCA9ICdiei1ob21lLXZpZXcnO1xuLyoqIOS4u+WJr+acrOayv+eUqOaXpyB2aWV3IHR5cGXvvIzljYfnuqflkI7kvqfmoI/ph4zljp/mnInnmoTlhaXlj6PpobXkuI3kvJrlj5jmiJDnqbrop4blm74gKi9cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfVFlQRSA9IEhPTUVfVklFV19QUkVGSVg7XG5cbmV4cG9ydCBmdW5jdGlvbiBob21lVmlld1R5cGUoY29weUlkOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gY29weUlkID09PSAnbWFpbicgPyBIT01FX1ZJRVdfVFlQRSA6IGAke0hPTUVfVklFV19QUkVGSVh9LSR7Y29weUlkfWA7XG59XG5cbmV4cG9ydCBjbGFzcyBIb21lVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBIb3N0TWFuYWdlcjtcbiAgcHJpdmF0ZSB2aWV3VHlwZTogc3RyaW5nO1xuICBwcml2YXRlIHRpdGxlT2Y6ICgpID0+IHN0cmluZztcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBtYW5hZ2VyOiBIb3N0TWFuYWdlciwgdmlld1R5cGU6IHN0cmluZywgdGl0bGVPZjogKCkgPT4gc3RyaW5nKSB7XG4gICAgc3VwZXIobGVhZik7XG4gICAgdGhpcy5tYW5hZ2VyID0gbWFuYWdlcjtcbiAgICB0aGlzLnZpZXdUeXBlID0gdmlld1R5cGU7XG4gICAgdGhpcy50aXRsZU9mID0gdGl0bGVPZjtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMudmlld1R5cGU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnRpdGxlT2YoKTtcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xheW91dC1ncmlkJztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS12aWV3LWNvbnRlbnQnKTtcbiAgICB0aGlzLm1hbmFnZXIuYXR0YWNoVG9WaWV3KHRoaXMpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1hbmFnZXIuZGV0YWNoRnJvbVZpZXcodGhpcyk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOiuvue9rumhte+8mumdouadv+WJr+acrOOAgeWFpeWPo+a4heWNleOAgeaJi+WKqOWGheWuueWFpeWPo+S4juiEmuacrOW8gOWFs+OAglxuICpcbiAqIOW9ouaAgeWIh+aNouS4jeeUqOiuvue9rumhteKAlOKAlOaLluWKqOaoquadoOWwseaYr+S4u+i3r+W+hO+8jOWRveS7pOmdouadv+WPpuacieebtOi+vumhueOAglxuICog5q+P5Lu95Ymv5pys5pyJ6Ieq5bex55qE5YWl5Y+j5pi+6ZqQ77yb6K6+572u6aG15Y+q566h44CM5ZOq5Lu95Ymv5pys5pi+56S65ZOq5Lqb5YWl5Y+j44CN5ZKM44CM5Yig6Zmk5omL5Yqo5YWl5Y+j44CN44CCXG4gKi9cbmltcG9ydCB7IEFwcCwgTW9kYWwsIFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcsIHR5cGUgVGV4dENvbXBvbmVudCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgQ09NUEFOSU9OUyB9IGZyb20gJy4vY29tcGFuaW9ucyc7XG5pbXBvcnQgeyBLSU5EX05BTUUsIHR5cGUgSG9zdEtpbmQgfSBmcm9tICcuL2hvc3QvaG9zdCc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcbmltcG9ydCB7IEFkZEVudHJ5TW9kYWwgfSBmcm9tICcuL2FkZC1lbnRyeS1tb2RhbCc7XG5pbXBvcnQgeyBDb3B5RW50cmllc01vZGFsIH0gZnJvbSAnLi9jb3B5LWVudHJpZXMtbW9kYWwnO1xuaW1wb3J0IHsgQ29uZmlybU1vZGFsIH0gZnJvbSAnLi9jb25maXJtLW1vZGFsJztcblxuZXhwb3J0IGNsYXNzIEJ6SG9tZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcblxuICBjb25zdHJ1Y3RvcihwbHVnaW46IEJ6SG9tZVBsdWdpbikge1xuICAgIHN1cGVyKHBsdWdpbi5hcHAsIHBsdWdpbik7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGFpbmVyRWwgfSA9IHRoaXM7XG4gICAgY29udGFpbmVyRWwuZW1wdHkoKTtcbiAgICBjb250YWluZXJFbC5hZGRDbGFzcygnYnotaG9tZS1zZXR0aW5ncycpO1xuXG4gICAgdGhpcy5yZW5kZXJDb3BpZXMoY29udGFpbmVyRWwpO1xuICAgIHRoaXMucmVuZGVyRW50cmllcyhjb250YWluZXJFbCk7XG4gICAgdGhpcy5yZW5kZXJNaXNjKGNvbnRhaW5lckVsKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g6Z2i5p2/5Ymv5pysIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBwcml2YXRlIHJlbmRlckNvcGllcyhjb250YWluZXJFbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICfpnaLmnb/lia/mnKwnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+avj+S4quWJr+acrOaYr+S4gOS7veeLrOeri+mdouadv++8muWPr+S7peWQjOaXtuWBnOWcqOa1rueqlyAvIOS+p+agjyAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWym++8jCdcbiAgICAgICAgKyAn5ZCE6Ieq5pi+56S65LiN5ZCM55qE5YWl5Y+j44CC6Z2i5p2/5qCH6aKY5qCP55qE5aSN5Yi26ZKu5Lmf6IO955u05o6l5aSN5Yi25b2T5YmN5Ymv5pys44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtZGVzYycsXG4gICAgfSk7XG5cbiAgICBjb25zdCBsaXN0ID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1zZXR0aW5ncy1saXN0JyB9KTtcbiAgICBmb3IgKGNvbnN0IHJ0IG9mIHRoaXMucGx1Z2luLmNvcGllcy52YWx1ZXMoKSkge1xuICAgICAgY29uc3QgY29weSA9IHJ0LmRhdGE7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGNvbnN0IHZpc2libGUgPSBhbGwuZmlsdGVyKChlKSA9PiAhdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4oY29weS5pZCwgZS5pZCkpLmxlbmd0aDtcbiAgICAgIGNvbnN0IGtpbmQgPSAoY29weS5raW5kID09PSAnZG9jaycgPyAnYm90dG9tJyA6IGNvcHkua2luZCA9PT0gJ3N0YXR1cycgPyAnc3RhdHVzYmFyJyA6IGNvcHkua2luZCkgYXMgSG9zdEtpbmQ7XG4gICAgICBjb25zdCBmb3JtTmFtZSA9IEtJTkRfTkFNRVtraW5kXSB8fCAn5rWu56qXJztcbiAgICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKGxpc3QpXG4gICAgICAgIC5zZXROYW1lKGNvcHkubmFtZSArIChjb3B5LmlkID09PSB0aGlzLnBsdWdpbi5hY3RpdmVJZCA/ICfvvIjlvZPliY3vvIknIDogJycpKVxuICAgICAgICAuc2V0RGVzYyhg5b2T5YmN5b2i5oCB77yaJHtmb3JtTmFtZX0gwrcg5pi+56S6ICR7dmlzaWJsZX0gLyAke2FsbC5sZW5ndGh9IOS4quWFpeWPo2ApO1xuXG4gICAgICByb3cuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAuc2V0QnV0dG9uVGV4dCgn5omT5byAJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gcnQuaG9zdC5vcGVuKCkpKTtcbiAgICAgIHJvdy5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCflhaXlj6MnKVxuICAgICAgICAuc2V0VG9vbHRpcCgn5Yu+6YCJ6L+Z5Lu95Ymv5pys5pi+56S65ZOq5Lqb5YWl5Y+jJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gbmV3IENvcHlFbnRyaWVzTW9kYWwodGhpcy5hcHAsIHRoaXMucGx1Z2luLCBjb3B5LmlkLCAoKSA9PiB0aGlzLmRpc3BsYXkoKSkub3BlbigpKSk7XG4gICAgICByb3cuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAuc2V0QnV0dG9uVGV4dCgn6YeN5ZG95ZCNJylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gbmV3IFJlbmFtZUNvcHlNb2RhbCh0aGlzLmFwcCwgY29weS5uYW1lLCAobmFtZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlOYW1lKGNvcHkuaWQsIG5hbWUpO1xuICAgICAgICAgIHRoaXMuZGlzcGxheSgpO1xuICAgICAgICB9KS5vcGVuKCkpKTtcbiAgICAgIHJvdy5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCfliKDpmaQnKVxuICAgICAgICAuc2V0V2FybmluZygpXG4gICAgICAgIC5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBuZXcgQ29uZmlybU1vZGFsKHRoaXMuYXBwLCB7XG4gICAgICAgICAgICB0aXRsZTogJ+WIoOmZpOmdouadv+WJr+acrCcsXG4gICAgICAgICAgICBib2R5OiBg44CMJHtjb3B5Lm5hbWV944CN55qE5YGc6Z2g5b2i5oCB5ZKM5YWl5Y+j6YCJ5oup5Lya5LiA6LW35Yig6Zmk77yb5omL5Yqo5re75Yqg55qE5YWl5Y+j5LuN5Zyo77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCYCxcbiAgICAgICAgICAgIGN0YTogJ+WIoOmZpCcsXG4gICAgICAgICAgICBkYW5nZXI6IHRydWUsXG4gICAgICAgICAgICBvbkNvbmZpcm06ICgpID0+IHtcbiAgICAgICAgICAgICAgdGhpcy5wbHVnaW4uZGVsZXRlQ29weShjb3B5LmlkKTtcbiAgICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgICB9LFxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSkpO1xuICAgIH1cblxuICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgLnNldE5hbWUoJ+aWsOW7uuepuueZvemdouadvycpXG4gICAgICAuc2V0RGVzYygn6buY6K6k5pi+56S65YWo6YOo5YWl5Y+j77yM5omT5byA5Li65rWu56qX77yb5LmL5ZCO5Y+v5Lul5Y2V54us5Yu+6YCJ5a6D6Ieq5bex55qE5YWl5Y+j44CCJylcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCfmlrDlu7onKVxuICAgICAgICAuc2V0Q3RhKClcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLmNyZWF0ZUNvcHkoKTtcbiAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgfSkpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhaXlj6PmuIXljZUgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgcmVuZGVyRW50cmllcyhjb250YWluZXJFbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICflhaXlj6MnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+WGhee9ruOAjOivu+S5piAvIOWkjeS5oCAvIOiusOi0puacrOOAjeS4ieS4qumFjeWll+aPkuS7tuWFpeWPo++8m+WFtuS9meadpeiHquW3suijheaPkuS7tueahOOAjOaJk+W8gOOAjeexu+WRveS7pOOAgSdcbiAgICAgICAgKyAn5omL5Yqo5re75Yqg55qE56yU6K6wIC8g5paH5Lu2IC8g6ZO+5o6lIC8g6ISa5pys77yM5Lul5Y+K5Yir55qE5o+S5Lu255SoIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKSDms6jlhoznmoTpobnjgIInLFxuICAgICAgY2xzOiAnYnotaG9tZS1zZXR0aW5ncy1kZXNjJyxcbiAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgLnNldE5hbWUoJ+aJq+aPj+S4jua3u+WKoCcpXG4gICAgICAuc2V0RGVzYygn5ZCv55So5paw5o+S5Lu25ZCO6KGl5omr77yb5paH5Lu25Lmf5Y+v5Lul5LuO5paH5Lu25YiX6KGo5Y+z6ZSu44CM5re75Yqg5YiwIGJ6IGhvbWXjgI3jgIInKVxuICAgICAgLmFkZEJ1dHRvbigoYnRuKSA9PiBidG5cbiAgICAgICAgLnNldEJ1dHRvblRleHQoJ+mHjeaWsOaJq+aPjycpXG4gICAgICAgIC5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBjb25zdCBuID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICAgICAgICB0aGlzLnBsdWdpbi5yZW5kZXJBbGwoKTtcbiAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICBidG4uc2V0QnV0dG9uVGV4dChuID4gMCA/IGDmlrDlop4gJHtufSDkuKpgIDogJ+ayoeacieaWsOWinicpO1xuICAgICAgICB9KSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4gYnRuXG4gICAgICAgIC5zZXRCdXR0b25UZXh0KCfmt7vliqDlhoXlrrnlhaXlj6MnKVxuICAgICAgICAuc2V0Q3RhKClcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gbmV3IEFkZEVudHJ5TW9kYWwodGhpcy5hcHAsIHRoaXMucGx1Z2luLCB7fSwgKCkgPT4gdGhpcy5kaXNwbGF5KCkpLm9wZW4oKSkpXG4gICAgICAuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAuc2V0QnV0dG9uVGV4dCgn6YCJ5oup5paH5Lu2JylcbiAgICAgICAgLm9uQ2xpY2soKCkgPT4gdGhpcy5wbHVnaW4ucGlja0ZpbGVGb3JFbnRyeSgoKSA9PiB0aGlzLmRpc3BsYXkoKSkpKTtcblxuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGlmICghYWxsLmxlbmd0aCkge1xuICAgICAgY29udGFpbmVyRWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6ICfov5jmsqHmnInlj5HnjrDku7vkvZXlhaXlj6PjgIInLCBjbHM6ICdiei1ob21lLXNldHRpbmdzLWRlc2MnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGxpc3QgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLXNldHRpbmdzLWxpc3QnIH0pO1xuICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsLnNvcnQoKGEsIGIpID0+IChhLm9yZGVyID8/IDkwMCkgLSAoYi5vcmRlciA/PyA5MDApKSkge1xuICAgICAgY29uc3QgYnVpbHRpbiA9IENPTVBBTklPTlMuc29tZSgoc3BlYykgPT4gc3BlYy5pZCA9PT0gZW50cnkuaWQpO1xuICAgICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgICAgY29uc3Qga2luZCA9IHRhcmdldCA/IFRBUkdFVF9MQUJFTFt0YXJnZXQua2luZF0gOiAnJztcbiAgICAgIGNvbnN0IHNvdXJjZSA9IGJ1aWx0aW5cbiAgICAgICAgPyAn5YaF572u6YWN5aWX5o+S5Lu2J1xuICAgICAgICA6IGVudHJ5Lm93bmVyID09PSAndXNlcidcbiAgICAgICAgICA/ICfmiYvliqjmt7vliqAnXG4gICAgICAgICAgOiBlbnRyeS5vd25lciA9PT0gJ2V4dGVybmFsJ1xuICAgICAgICAgICAgPyAn5aSW6YOo5rOo5YaMJ1xuICAgICAgICAgICAgOiBlbnRyeS5vd25lclxuICAgICAgICAgICAgICA/IGDmj5Lku7YgJHtlbnRyeS5vd25lcn1gXG4gICAgICAgICAgICAgIDogJ+iHquWKqOWPkeeOsCc7XG4gICAgICBjb25zdCBkZXRhaWwgPSB0YXJnZXQ/LnBhdGggfHwgdGFyZ2V0Py51cmwgfHwgZW50cnkuZGVzYyB8fCBlbnRyeS5pZDtcbiAgICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKGxpc3QpXG4gICAgICAgIC5zZXROYW1lKGVudHJ5Lm5hbWUpXG4gICAgICAgIC5zZXREZXNjKFtzb3VyY2UsIGtpbmQsIGRldGFpbF0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyDCtyAnKSk7XG4gICAgICBpZiAoZW50cnkub3duZXIgPT09ICd1c2VyJykge1xuICAgICAgICByb3cuYWRkQnV0dG9uKChidG4pID0+IGJ0blxuICAgICAgICAgIC5zZXRCdXR0b25UZXh0KCfliKDpmaQnKVxuICAgICAgICAgIC5zZXRXYXJuaW5nKClcbiAgICAgICAgICAub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgICB0aGlzLnBsdWdpbi5yZW1vdmVDdXN0b21FbnRyeShlbnRyeS5pZCk7XG4gICAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICB9KSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhbbku5YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgcmVuZGVyTWlzYyhjb250YWluZXJFbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICfohJrmnKwnIH0pO1xuICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgLnNldE5hbWUoJ+aJp+ihjOiEmuacrOWJjeehruiupCcpXG4gICAgICAuc2V0RGVzYygn5YWz5o6J5ZCO77yM54K55Ye76ISa5pys5YWl5Y+j5Lya55u05o6l5omn6KGM77yM5LiN5YaN5by556Gu6K6k56qX44CC5Y+q5bu66K6u5Zyo6Ieq5bex5a6M5YWo5L+h5Lu755qE5bqT6YeM5YWz44CCJylcbiAgICAgIC5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4gdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5nZXREYXRhKCkuY29uZmlybVNjcmlwdHMgIT09IGZhbHNlKVxuICAgICAgICAub25DaGFuZ2UoKHZhbHVlKSA9PiB0aGlzLnBsdWdpbi5zZXRDb25maXJtU2NyaXB0cyh2YWx1ZSkpKTtcbiAgfVxufVxuXG4vKiog6YeN5ZG95ZCN5Ymv5pys77ya6L276YeP5paH5pys56qX77yM5LiN5Y2V54us5byA5paH5Lu2ICovXG5jbGFzcyBSZW5hbWVDb3B5TW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgY3VycmVudDogc3RyaW5nO1xuICBwcml2YXRlIG9uU2F2ZTogKG5hbWU6IHN0cmluZykgPT4gdm9pZDtcbiAgcHJpdmF0ZSBpbnB1dDogVGV4dENvbXBvbmVudCB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBjdXJyZW50OiBzdHJpbmcsIG9uU2F2ZTogKG5hbWU6IHN0cmluZykgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5jdXJyZW50ID0gY3VycmVudDtcbiAgICB0aGlzLm9uU2F2ZSA9IG9uU2F2ZTtcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dCgn6YeN5ZG95ZCN6Z2i5p2/Jyk7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLmlucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnQpLm9uQ2hhbmdlKCgpID0+IHVuZGVmaW5lZCk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgICB0ZXh0LmlucHV0RWwuc2VsZWN0KCk7XG4gICAgICB9KTtcblxuICAgIGNvbnN0IGJhciA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWZvcm0tYWN0aW9ucycgfSk7XG4gICAgY29uc3QgY2FuY2VsID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc2F2ZSA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5L+d5a2YJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc2F2ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG5hbWUgPSB0aGlzLmlucHV0Py5nZXRWYWx1ZSgpLnRyaW0oKSB8fCAnJztcbiAgICAgIGlmICghbmFtZSkgcmV0dXJuO1xuICAgICAgdGhpcy5vblNhdmUobmFtZSk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo++8muS4ieS4quW3suS4iuaetueahOmFjeWll+aPkuS7tu+8iGJ6IHJlYWRlciAvIGJ6IHJldmlldyAvIGJ6IGJpbGzvvInjgIJcbiAqXG4gKiBIb21lIOS4jea4suafk+Wug+S7rOeahOS7u+S9leWGheWuue+8jOWPquWBmuS4pOS7tuS6i++8mlxuICogIDEuIOivu+acrOacuueKtuaAge+8iOijheayoeijheOAgeWQr+eUqOayoeWQr+eUqO+8ieKGkiDlhaXlj6PooYznmoTngbDljJbkuI7ooYzlsL7ngbDlrZfvvJtcbiAqICAyLiDmsqHoo4Xml7bkuIDplK7oo4Ug4oCU4oCUIOS4jiBieiDlvJXlr7zpobXlkIzkuIDmnaHpk77ot6/vvJpHaXRIdWIg5Li76YCa6YGT77yI5YWNIHRhZyDliKvlkI3vvIlcbiAqICAgICDihpIg56CB5LqR5aSH55So77yM5YaZIG1haW4uanMgLyBzdHlsZXMuY3NzIC8gbWFuaWZlc3QuanNvbu+8jOacgOWQjui9r+WKoOi9veWQr+eUqOOAglxuICpcbiAqIOWuieijhemTvui3r+S7jiBieiDnmoQgY29yZS9yZWFkZXItaW5zdGFsbCDnsr7nroDogIzmnaXvvIzlj6rkv53nlZkgSG9tZSDnlKjlvpfliLDnmoTpgqPpg6jliIbjgIJcbiAqIOS4ieS4quaPkuS7tueahOW3ruW8guWFqOWcqCBDT01QQU5JT05TIOeahOS4ieihjOaVsOaNrumHjO+8jOWKoOesrOWbm+S4quaPkuS7tuWPquWKoOS4gOihjOOAglxuICovXG5pbXBvcnQgeyByZXF1ZXN0VXJsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDmj5Lku7bmj4/ov7AgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25TcGVjIHtcbiAgLyoqIE9ic2lkaWFuIOaPkuS7tiBpZO+8iD0g56S+5Yy655uu5b2V6ZSuID0g5YW2IG1hbmlmZXN0Lmlk77yJICovXG4gIGlkOiBzdHJpbmc7XG4gIC8qKiDlsZXnpLrlkI3vvIjlronoo4Xnqpflia/popjnlKjvvIkgKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiog6aaW6aG15YWl5Y+j5ZCNICovXG4gIGVudHJ5TmFtZTogc3RyaW5nO1xuICAvKiog5YWl5Y+j5Ymv6aKY77yI5bey5a6J6KOF5pe26KGM5bC+55qE54Gw5a2X77yJICovXG4gIGRlc2M6IHN0cmluZztcbiAgLyoqIGx1Y2lkZSDlm77moIflkI0gKi9cbiAgaWNvbjogc3RyaW5nO1xuICAvKiog5a+55pa55o+S5Lu255qE5Li76Z2i5p2/5ZG95LukICovXG4gIGNvbW1hbmQ6IHN0cmluZztcbiAgLyoqIOa6kOeggeS7k+W6k++8iOS4jiBieiDnmoQgUkVQT19TTFVHIOS4jeaYr+WQjOS4gOS4qu+8iSAqL1xuICByZXBvU2x1Zzogc3RyaW5nO1xuICAvKiog56CB5LqR6ZWc5YOP77yI5aSH55So6YCa6YGT77yJICovXG4gIGdpdGVlU2x1Zzogc3RyaW5nO1xufVxuXG4vKiog6aG65bqP5pyJ5ZCr5LmJ77yacmVhZGVyIOKGkiByZXZpZXcg5pyJ55yf5a6e5L6d6LWW77yI5aSN5Lmg55qE5Y2h5p2l6Ieq6ZiF6K+755qE5YiS57q/77yJ77yMYmlsbCDni6znq4vmjpLmnIDlkI4gKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05TOiByZWFkb25seSBDb21wYW5pb25TcGVjW10gPSBbXG4gIHtcbiAgICBpZDogJ2J6LXJlYWRlcicsXG4gICAgbmFtZTogJ2J6IHJlYWRlcicsXG4gICAgZW50cnlOYW1lOiAn6K+75LmmJyxcbiAgICBkZXNjOiAnRVBVQiAvIFBERiDCtyDliJLnur8gwrcg5ZCs5LmmJyxcbiAgICBpY29uOiAnYm9vay1vcGVuLXRleHQnLFxuICAgIGNvbW1hbmQ6ICdiei1yZWFkZXI6b3BlbicsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1yZWFkZXInLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotcmVhZGVyJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYnotcmV2aWV3JyxcbiAgICBuYW1lOiAnYnogcmV2aWV3JyxcbiAgICBlbnRyeU5hbWU6ICflpI3kuaAnLFxuICAgIGRlc2M6ICfliLDmnJ/ljaHniYfpmJ/liJcnLFxuICAgIGljb246ICdyZXBlYXQtMicsXG4gICAgY29tbWFuZDogJ2J6LXJldmlldzpyZXZpZXctb3BlbicsXG4gICAgcmVwb1NsdWc6ICd5ZXNoaW1laS9iei1yZXZpZXcnLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotcmV2aWV3JyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYnotYmlsbCcsXG4gICAgbmFtZTogJ2J6IGJpbGwnLFxuICAgIGVudHJ5TmFtZTogJ+iusOi0puacrCcsXG4gICAgZGVzYzogJ+aUtuaUryDCtyDliIbnsbsgwrcg5YiG5p6QJyxcbiAgICBpY29uOiAnd2FsbGV0JyxcbiAgICBjb21tYW5kOiAnYnotYmlsbDpvcGVuLWhvbWUnLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotYmlsbCcsXG4gICAgZ2l0ZWVTbHVnOiAnbnRibC9iei1iaWxsJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wYW5pb25PZihpZDogc3RyaW5nKTogQ29tcGFuaW9uU3BlYyB8IG51bGwge1xuICByZXR1cm4gQ09NUEFOSU9OUy5maW5kKChzcGVjKSA9PiBzcGVjLmlkID09PSBpZCkgPz8gbnVsbDtcbn1cblxuLyoqIOS4ieS4quWGhee9ruWFpeWPo+eahOWbvuagh+iJsu+8iOS4jiBieiDpppbpobUgRE9NQUlOX0RPVCDlkIzlgLzvvIkgKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05fQ09MT1I6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gICdiei1yZWFkZXInOiAnIzhhNmEzYScsXG4gICdiei1yZXZpZXcnOiAnIzdjNWNkNicsXG4gICdiei1iaWxsJzogJyM1ZjdmNTcnLFxufTtcblxuLyogPT09PT09PT09PT09PT09PT09PT0g5bCP5bel5YW3ID09PT09PT09PT09PT09PT09PT09ICovXG5cbmZ1bmN0aW9uIHdpdGhUaW1lb3V0PFQ+KHA6IFByb21pc2U8VD4sIG1zOiBudW1iZXIsIGxhYmVsOiBzdHJpbmcpOiBQcm9taXNlPFQ+IHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4gcmVqZWN0KG5ldyBFcnJvcihg6K+35rGC6LaF5pe277yIJHtsYWJlbH3vvIwke21zfW1z77yJYCkpLCBtcyk7XG4gICAgcC50aGVuKFxuICAgICAgKHYpID0+IHsgY2xlYXJUaW1lb3V0KHRpbWVyKTsgcmVzb2x2ZSh2KTsgfSxcbiAgICAgIChlKSA9PiB7IGNsZWFyVGltZW91dCh0aW1lcik7IHJlamVjdChlKTsgfSxcbiAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gbm9ybWFsaXplVmVyc2lvbih2ZXJzaW9uOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHZlcnNpb24gfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9eW3ZWXS8sICcnKTtcbn1cblxuZnVuY3Rpb24gY29tcGFyZVZlcnNpb25zKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcbiAgY29uc3QgcGEgPSBub3JtYWxpemVWZXJzaW9uKGEpLnNwbGl0KCcuJyk7XG4gIGNvbnN0IHBiID0gbm9ybWFsaXplVmVyc2lvbihiKS5zcGxpdCgnLicpO1xuICBjb25zdCBuID0gTWF0aC5tYXgocGEubGVuZ3RoLCBwYi5sZW5ndGgpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgIGNvbnN0IHggPSBwYXJzZUludChwYVtpXSB8fCAnMCcsIDEwKSB8fCAwO1xuICAgIGNvbnN0IHkgPSBwYXJzZUludChwYltpXSB8fCAnMCcsIDEwKSB8fCAwO1xuICAgIGlmICh4ICE9PSB5KSByZXR1cm4geCA+IHkgPyAxIDogLTE7XG4gIH1cbiAgcmV0dXJuIDA7XG59XG5cbmZ1bmN0aW9uIG1lc3NhZ2VPZihlOiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgbSA9IGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlIHx8ICcnKTtcbiAgcmV0dXJuIG0ubGVuZ3RoID4gMTYwID8gYCR7bS5zbGljZSgwLCAxNjApfeKApmAgOiBtO1xufVxuXG5mdW5jdGlvbiB0cmltU2xhc2hlcyhwOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHAgfHwgJycpLnJlcGxhY2UoL15bXFxcXC9dK3xbXFxcXC9dKyQvZywgJycpO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSBhcHAg5b2i54q2ID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBBZGFwdGVyTGlrZSB7XG4gIHJlYWQ/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZz47XG4gIHdyaXRlPzogKHA6IHN0cmluZywgZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBta2Rpcj86IChwOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHJlbmFtZT86IChhOiBzdHJpbmcsIGI6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgcmVtb3ZlPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgZXhpc3RzPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTxib29sZWFuPjtcbn1cblxuaW50ZXJmYWNlIE1hbmlmZXN0UmVjb3JkIHtcbiAgZGlyPzogc3RyaW5nO1xuICB2ZXJzaW9uPzogc3RyaW5nO1xufVxuXG5pbnRlcmZhY2UgUGx1Z2luc0xpa2Uge1xuICBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCBNYW5pZmVzdFJlY29yZD47XG4gIGVuYWJsZWRQbHVnaW5zPzogU2V0PHN0cmluZz4gfCBzdHJpbmdbXTtcbiAgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBsb2FkTWFuaWZlc3RzPzogKCkgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG4gIGVuYWJsZVBsdWdpbkFuZFNhdmU/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgZW5hYmxlUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHNhdmVDb25maWc/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IHwgdm9pZDtcbn1cblxuZnVuY3Rpb24gYWRhcHRlck9mKGFwcDogdW5rbm93bik6IEFkYXB0ZXJMaWtlIHwgbnVsbCB7XG4gIHJldHVybiAoYXBwIGFzIHsgdmF1bHQ/OiB7IGFkYXB0ZXI/OiBBZGFwdGVyTGlrZSB9IH0pPy52YXVsdD8uYWRhcHRlciA/PyBudWxsO1xufVxuXG5mdW5jdGlvbiBwbHVnaW5zT2YoYXBwOiB1bmtub3duKTogUGx1Z2luc0xpa2UgfCBudWxsIHtcbiAgcmV0dXJuIChhcHAgYXMgeyBwbHVnaW5zPzogUGx1Z2luc0xpa2UgfSk/LnBsdWdpbnMgPz8gbnVsbDtcbn1cblxuZnVuY3Rpb24gY29uZmlnRGlyT2YoYXBwOiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgcmF3ID0gU3RyaW5nKChhcHAgYXMgeyB2YXVsdD86IHsgY29uZmlnRGlyPzogc3RyaW5nIH0gfSk/LnZhdWx0Py5jb25maWdEaXIgfHwgJy5vYnNpZGlhbicpO1xuICByZXR1cm4gdHJpbVNsYXNoZXMocmF3KSB8fCAnLm9ic2lkaWFuJztcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g54q25oCB6K+75Y+WID09PT09PT09PT09PT09PT09PT09ICovXG5cbi8qKiB2YXVsdCDph4zkuIDkuKrphY3lpZfmj5Lku7bnmoTokL3kvY3nirbmgIEgKi9cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uU3RhdGUge1xuICBpZDogc3RyaW5nO1xuICAvKiogdmF1bHQg55u45a+55o+S5Lu255uu5b2V77yIT2JzaWRpYW4g6K6w5b2V55qE55yf5a6e55uu5b2V5LyY5YWI77yJICovXG4gIGRpcjogc3RyaW5nO1xuICBpbnN0YWxsZWQ6IGJvb2xlYW47XG4gIC8qKiDno4Hnm5jkuIrnmoTniYjmnKzvvIjor7vkuI3liLAgPSDnqbrkuLLvvIkgKi9cbiAgdmVyc2lvbjogc3RyaW5nO1xuICBlbmFibGVkOiBib29sZWFuO1xuICAvKiog55uu5b2V5Zyo44CB5L2GIG1hbmlmZXN0Lmpzb24g6K+75LiN5Ye6L+S4jeaYr+i/meS4quaPkuS7tu+8iOWNiuijheaIluWdj+S6hu+8jOW7uuiurumHjeijhe+8iSAqL1xuICBicm9rZW46IGJvb2xlYW47XG59XG5cbi8qKiDmj5Lku7bnmoTnm67lvZXvvIh2YXVsdCDnm7jlr7nvvInvvJpPYnNpZGlhbiDmuIXljZXorrDlvZXnmoTot6/lvoTkvJjlhYjvvIzlhbbmrKHmoIflh4bkvY3nva4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwbHVnaW5EaXJPZihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBjb25zdCBmcm9tTWFuaWZlc3RzID0gdHJpbVNsYXNoZXMoU3RyaW5nKHBsdWdpbnNPZihhcHApPy5tYW5pZmVzdHM/LltzcGVjLmlkXT8uZGlyIHx8ICcnKSk7XG4gIGlmIChmcm9tTWFuaWZlc3RzKSByZXR1cm4gZnJvbU1hbmlmZXN0cztcbiAgcmV0dXJuIGAke2NvbmZpZ0Rpck9mKGFwcCl9L3BsdWdpbnMvJHtzcGVjLmlkfWA7XG59XG5cbi8qKiBPYnNpZGlhbiDmmK/lkKblkK/nlKjkuobov5nkuKrmj5Lku7bvvIjlhoXpg6ggQVBJ77yb5ou/5LiN5Yiw5oyJ44CM5rKh5ZCv55So44CN566X77yJICovXG5mdW5jdGlvbiBpc1BsdWdpbkVuYWJsZWQoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogYm9vbGVhbiB7XG4gIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXBwKTtcbiAgaWYgKCFwbHVnaW5zKSByZXR1cm4gZmFsc2U7XG4gIGNvbnN0IGVuYWJsZWQgPSBwbHVnaW5zLmVuYWJsZWRQbHVnaW5zO1xuICBpZiAoZW5hYmxlZCAmJiB0eXBlb2YgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmhhcyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgIHJldHVybiAoZW5hYmxlZCBhcyBTZXQ8c3RyaW5nPikuaGFzKHNwZWMuaWQpO1xuICB9XG4gIGlmIChBcnJheS5pc0FycmF5KGVuYWJsZWQpKSByZXR1cm4gZW5hYmxlZC5pbmNsdWRlcyhzcGVjLmlkKTtcbiAgcmV0dXJuICEhcGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF07XG59XG5cbi8qKlxuICog6K+75pys5py654q25oCB77yI5Y+q6K+756OB55uYICsg5YaF5a2Y5riF5Y2V77yM5LiN6IGU572R77yJ44CCXG4gKiDno4Hnm5jmmK/llK/kuIDnnJ/lgLzvvJrlhoXlrZjmuIXljZXlj6/og73nlZnnnYDjgIznm67lvZXlt7LooqvliKDmjonjgI3nmoTml6forrDlvZXjgIJcbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRDb21wYW5pb25TdGF0ZShhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblN0YXRlPiB7XG4gIGNvbnN0IHJlY29yZCA9IHBsdWdpbnNPZihhcHApPy5tYW5pZmVzdHM/LltzcGVjLmlkXTtcbiAgY29uc3QgZGlyID0gcGx1Z2luRGlyT2YoYXBwLCBzcGVjKTtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuXG4gIGxldCBpbnN0YWxsZWQgPSAhIXJlY29yZDtcbiAgbGV0IHZlcnNpb24gPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhyZWNvcmQ/LnZlcnNpb24gfHwgJycpKTtcbiAgbGV0IGZpbGVPayA9IGZhbHNlO1xuXG4gIGlmIChhZGFwdGVyPy5yZWFkKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChgJHtkaXJ9L21hbmlmZXN0Lmpzb25gKTtcbiAgICAgIGNvbnN0IGpzb24gPSBKU09OLnBhcnNlKHJhdykgYXMgeyBpZD86IHN0cmluZzsgdmVyc2lvbj86IHN0cmluZyB9O1xuICAgICAgaWYgKGpzb24gJiYganNvbi5pZCA9PT0gc3BlYy5pZCkge1xuICAgICAgICBmaWxlT2sgPSB0cnVlO1xuICAgICAgICBpbnN0YWxsZWQgPSB0cnVlO1xuICAgICAgICBjb25zdCB2ID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcoanNvbi52ZXJzaW9uIHx8ICcnKSk7XG4gICAgICAgIGlmICh2KSB2ZXJzaW9uID0gdjtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOacquWuieijhSAvIOaWh+S7tuWdj+S6hu+8mueUsSBicm9rZW4g5Yik5o2u5YWcICovXG4gICAgfVxuICB9XG5cbiAgLy8gbnVsbCA9IOayoeafpeaIkO+8iGFkYXB0ZXIg5pyq5bCx57uqIC8g5oqb6ZSZ77yJ77ya5LiN5ou/5a6D6KaG55uW5YaF5a2Y5riF5Y2V55qE5Yik5patXG4gIGxldCBkaXJFeGlzdHM6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcbiAgaWYgKCFmaWxlT2sgJiYgYWRhcHRlcj8uZXhpc3RzKSB7XG4gICAgdHJ5IHtcbiAgICAgIGRpckV4aXN0cyA9IGF3YWl0IGFkYXB0ZXIuZXhpc3RzKGRpcik7XG4gICAgfSBjYXRjaCB7XG4gICAgICBkaXJFeGlzdHMgPSBudWxsO1xuICAgIH1cbiAgfVxuICBpZiAoZGlyRXhpc3RzICE9PSBudWxsKSBpbnN0YWxsZWQgPSBmaWxlT2sgfHwgZGlyRXhpc3RzO1xuXG4gIHJldHVybiB7XG4gICAgaWQ6IHNwZWMuaWQsXG4gICAgZGlyLFxuICAgIGluc3RhbGxlZCxcbiAgICB2ZXJzaW9uLFxuICAgIGVuYWJsZWQ6IGlzUGx1Z2luRW5hYmxlZChhcHAsIHNwZWMpLFxuICAgIGJyb2tlbjogIWZpbGVPayAmJiBpbnN0YWxsZWQgJiYgIXJlY29yZCxcbiAgfTtcbn1cblxuLyoqIOijheWlveS4lOWPr+eUqO+8iOacquijhSAvIOWNiuijhemDveS4jeeul++8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZTogQ29tcGFuaW9uU3RhdGUpOiBib29sZWFuIHtcbiAgcmV0dXJuIHN0YXRlLmluc3RhbGxlZCAmJiAhc3RhdGUuYnJva2VuO1xufVxuXG4vKiog5YWl5Y+j6KGM5bC+55qE54Gw5a2X77yI5pyq6KOF5pe25o+Q56S65a6J6KOF77yb5bey6KOF5pyq5ZCv55So5pe25o+Q56S65ZCv55So77yJICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uQmFkZ2Uoc3RhdGU6IENvbXBhbmlvblN0YXRlIHwgbnVsbCB8IHVuZGVmaW5lZCwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIGlmICghc3RhdGUpIHJldHVybiBzcGVjLmRlc2M7XG4gIGlmICghaXNDb21wYW5pb25IZWFsdGh5KHN0YXRlKSkgcmV0dXJuICfmnKrlronoo4Ugwrcg54K55Ye75a6J6KOFJztcbiAgaWYgKCFzdGF0ZS5lbmFibGVkKSByZXR1cm4gJ+W3suWuieijhSDCtyDngrnlh7vlkK/nlKgnO1xuICByZXR1cm4gc3BlYy5kZXNjO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDmnIDmlrDniYjvvIhHaXRIdWIg5Li7IOKGkiDnoIHkupHlpIfvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIENvbXBhbmlvblJlbGVhc2Uge1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIG1hbmlmZXN0VGV4dDogc3RyaW5nO1xuICB0YWc6IHN0cmluZztcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmNvbnN0IE1BTklGRVNUX1RJTUVPVVRfTVMgPSA4MDAwO1xuY29uc3QgTUFJTl9USU1FT1VUX01TID0gNjAwMDA7XG5jb25zdCBTVFlMRVNfVElNRU9VVF9NUyA9IDMwMDAwO1xuXG5hc3luYyBmdW5jdGlvbiBmZXRjaFRleHQodXJsOiBzdHJpbmcsIHRpbWVvdXRNczogbnVtYmVyLCBsYWJlbDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3Qgd29yayA9IHJlcXVlc3RVcmwoeyB1cmwsIG1ldGhvZDogJ0dFVCcsIHRocm93OiBmYWxzZSB9KS50aGVuKChyKSA9PiB7XG4gICAgY29uc3Qgc3RhdHVzID0gTnVtYmVyKChyIGFzIHsgc3RhdHVzPzogbnVtYmVyIH0pPy5zdGF0dXMpIHx8IDA7XG4gICAgaWYgKHN0YXR1cyA8IDIwMCB8fCBzdGF0dXMgPj0gMzAwKSB0aHJvdyBuZXcgRXJyb3IoYEhUVFAgJHtzdGF0dXN9YCk7XG4gICAgcmV0dXJuIFN0cmluZygociBhcyB7IHRleHQ/OiBzdHJpbmcgfSk/LnRleHQgfHwgJycpO1xuICB9KTtcbiAgcmV0dXJuIHdpdGhUaW1lb3V0KHdvcmssIHRpbWVvdXRNcywgbGFiZWwpO1xufVxuXG5mdW5jdGlvbiBwYXJzZU1hbmlmZXN0KHRleHQ6IHN0cmluZywgY2hhbm5lbDogc3RyaW5nLCBzcGVjOiBDb21wYW5pb25TcGVjKTogeyB2ZXJzaW9uOiBzdHJpbmcgfSB7XG4gIGxldCBqc29uOiB1bmtub3duO1xuICB0cnkge1xuICAgIGpzb24gPSBKU09OLnBhcnNlKHRleHQpO1xuICB9IGNhdGNoIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g6L+U5Zue55qE5LiN5pivIG1hbmlmZXN0Lmpzb27vvIjlj6/og73ooqvku6PnkIbmiJbplZzlg4/mlLnlhpnvvIlgKTtcbiAgfVxuICBjb25zdCBvYmogPSBqc29uIGFzIHsgaWQ/OiBzdHJpbmc7IHZlcnNpb24/OiBzdHJpbmcgfTtcbiAgaWYgKCFvYmogfHwgb2JqLmlkICE9PSBzcGVjLmlkKSB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g55qE5riF5Y2VIGlkIOS4jeaYryAke3NwZWMuaWR9YCk7XG4gIGNvbnN0IHZlcnNpb24gPSBub3JtYWxpemVWZXJzaW9uKFN0cmluZyhvYmoudmVyc2lvbiB8fCAnJykpO1xuICBpZiAoIXZlcnNpb24pIHRocm93IG5ldyBFcnJvcihgJHtjaGFubmVsfSDnmoTmuIXljZXmsqHmnInniYjmnKzlj7dgKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiB9O1xufVxuXG5mdW5jdGlvbiBnaXRodWJMYXRlc3RPZihzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGh1Yi5jb20vJHtzcGVjLnJlcG9TbHVnfS9yZWxlYXNlcy9sYXRlc3QvZG93bmxvYWRgO1xufVxuXG5mdW5jdGlvbiBnaXRlZUJhc2VPZihzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGVlLmNvbS8ke3NwZWMuZ2l0ZWVTbHVnfWA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0RnJvbUdpdGh1YihzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoYCR7Z2l0aHViTGF0ZXN0T2Yoc3BlYyl9L21hbmlmZXN0Lmpzb25gLCBNQU5JRkVTVF9USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IOacgOaWsOeJiOa4heWNlWApO1xuICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ0dpdEh1YicsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZzogdmVyc2lvbiwgdmlhOiAnZ2l0aHViJyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdEZyb21HaXRlZShzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIGxldCB0YWcgPSAnJztcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgICBgaHR0cHM6Ly9naXRlZS5jb20vYXBpL3Y1L3JlcG9zLyR7c3BlYy5naXRlZVNsdWd9L3JlbGVhc2VzL2xhdGVzdGAsXG4gICAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgICAgYCR7c3BlYy5uYW1lfSDmnIDmlrDniYjvvIjnoIHkupEgQVBJ77yJYCxcbiAgICApO1xuICAgIHRhZyA9IFN0cmluZygoSlNPTi5wYXJzZShyYXcpIGFzIHsgdGFnX25hbWU/OiBzdHJpbmcgfSk/LnRhZ19uYW1lIHx8ICcnKTtcbiAgfSBjYXRjaCB7XG4gICAgLyogQVBJIOmZkOa1gSAvIOWksei0pe+8muS4i+mdoueUqCByYXcgbWFzdGVyIOWFnOW6lSAqL1xuICB9XG4gIGlmICh0YWcpIHtcbiAgICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgICAgYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3JlbGVhc2VzL2Rvd25sb2FkLyR7ZW5jb2RlVVJJQ29tcG9uZW50KHRhZyl9L21hbmlmZXN0Lmpzb25gLFxuICAgICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICAgIGAke3NwZWMubmFtZX0g5riF5Y2V77yI56CB5LqRIFJlbGVhc2XvvIlgLFxuICAgICk7XG4gICAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICfnoIHkupEnLCBzcGVjKTtcbiAgICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZywgdmlhOiAnZ2l0ZWUnIH07XG4gIH1cbiAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChcbiAgICBgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmF3L21hc3Rlci9tYW5pZmVzdC5qc29uYCxcbiAgICBNQU5JRkVTVF9USU1FT1VUX01TLFxuICAgIGAke3NwZWMubmFtZX0g5riF5Y2V77yI56CB5LqRIHJhd++8iWAsXG4gICk7XG4gIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAn56CB5LqRIHJhdycsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uLCBtYW5pZmVzdFRleHQ6IHRleHQsIHRhZzogdmVyc2lvbiwgdmlhOiAnZ2l0ZWUnIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoTGF0ZXN0KHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPENvbXBhbmlvblJlbGVhc2U+IHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gYXdhaXQgZmV0Y2hMYXRlc3RGcm9tR2l0aHViKHNwZWMpO1xuICB9IGNhdGNoIChnaEVycikge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgZmV0Y2hMYXRlc3RGcm9tR2l0ZWUoc3BlYyk7XG4gICAgfSBjYXRjaCAoZ2VFcnIpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihg5Lik5p2h6YCa6YGT6YO95ou/5LiN5Yiw5pyA5paw54mI77yaR2l0SHViICR7bWVzc2FnZU9mKGdoRXJyKX3vvJvnoIHkupEgJHttZXNzYWdlT2YoZ2VFcnIpfWApO1xuICAgIH1cbiAgfVxufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDkuIvovb0gLyDlhpnnm5ggLyDlkK/nlKggPT09PT09PT09PT09PT09PT09PT0gKi9cblxuaW50ZXJmYWNlIENvbXBhbmlvbkFzc2V0cyB7XG4gIG1haW5Kczogc3RyaW5nO1xuICBzdHlsZXM6IHN0cmluZztcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGZldGNoQXNzZXRzRnJvbShiYXNlOiBzdHJpbmcsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHsgbWFpbkpzOiBzdHJpbmc7IHN0eWxlczogc3RyaW5nIH0+IHtcbiAgY29uc3QgbWFpbkpzID0gYXdhaXQgZmV0Y2hUZXh0KGAke2Jhc2V9L21haW4uanNgLCBNQUlOX1RJTUVPVVRfTVMsIGAke3NwZWMubmFtZX0gbWFpbi5qc2ApO1xuICBjb25zdCBzdHlsZXMgPSBhd2FpdCBmZXRjaFRleHQoYCR7YmFzZX0vc3R5bGVzLmNzc2AsIFNUWUxFU19USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IHN0eWxlcy5jc3NgKTtcbiAgcmV0dXJuIHsgbWFpbkpzLCBzdHlsZXMgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZG93bmxvYWRBc3NldHMoc3BlYzogQ29tcGFuaW9uU3BlYywgdGFnOiBzdHJpbmcpOiBQcm9taXNlPENvbXBhbmlvbkFzc2V0cz4ge1xuICB0cnkge1xuICAgIGNvbnN0IGEgPSBhd2FpdCBmZXRjaEFzc2V0c0Zyb20oZ2l0aHViTGF0ZXN0T2Yoc3BlYyksIHNwZWMpO1xuICAgIHJldHVybiB7IC4uLmEsIHZpYTogJ2dpdGh1YicgfTtcbiAgfSBjYXRjaCAoZ2hFcnIpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgYSA9IGF3YWl0IGZldGNoQXNzZXRzRnJvbShgJHtnaXRlZUJhc2VPZihzcGVjKX0vcmVsZWFzZXMvZG93bmxvYWQvJHtlbmNvZGVVUklDb21wb25lbnQodGFnKX1gLCBzcGVjKTtcbiAgICAgIHJldHVybiB7IC4uLmEsIHZpYTogJ2dpdGVlJyB9O1xuICAgIH0gY2F0Y2ggKGdlRXJyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYOS4pOS7tuWll+S4i+i9veWksei0pe+8mkdpdEh1YiAke21lc3NhZ2VPZihnaEVycil977yb56CB5LqRICR7bWVzc2FnZU9mKGdlRXJyKX1gKTtcbiAgICB9XG4gIH1cbn1cblxuZnVuY3Rpb24gYXNzZXJ0QXNzZXQobmFtZTogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG1pbkJ5dGVzOiBudW1iZXIpOiB2b2lkIHtcbiAgaWYgKCF0ZXh0IHx8IHRleHQubGVuZ3RoIDwgbWluQnl0ZXMpIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSDlhoXlrrnkuI3lrozmlbTvvIgke3RleHQubGVuZ3RofSDlrZfoioLvvIlgKTtcbiAgY29uc3QgaGVhZCA9IHRleHQuc2xpY2UoMCwgMjAwKS50b0xvd2VyQ2FzZSgpO1xuICBpZiAoaGVhZC5pbmNsdWRlcygnPCFkb2N0eXBlIGh0bWwnKSB8fCBoZWFkLmluY2x1ZGVzKCc8aHRtbCcpKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKGAke25hbWV9IOaLv+WIsOeahOaYr+e9kemhteiAjOS4jeaYr+aWh+S7tu+8iOmAmumBk+iiq+WKq+aMgeaIlumVnOWDj+mFjemUme+8iWApO1xuICB9XG59XG5cbi8qKiDpgJDnuqcgbWtkaXLvvIhPYnNpZGlhbiDnmoQgYWRhcHRlci5ta2RpciDkuI3kv53or4HpgJLlvZLlu7rniLbnuqfvvIkgKi9cbmFzeW5jIGZ1bmN0aW9uIGVuc3VyZURpcihhcHA6IHVua25vd24sIGRpcjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcbiAgaWYgKCFhZGFwdGVyPy5ta2RpcikgcmV0dXJuO1xuICBsZXQgY3VyID0gJyc7XG4gIGZvciAoY29uc3QgcGFydCBvZiBkaXIuc3BsaXQoJy8nKS5maWx0ZXIoQm9vbGVhbikpIHtcbiAgICBjdXIgPSBjdXIgPyBgJHtjdXJ9LyR7cGFydH1gIDogcGFydDtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgYWRhcHRlci5ta2RpcihjdXIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog5bey5a2Y5ZyoICovXG4gICAgfVxuICB9XG59XG5cbi8qKiDlhYjokL0gLmJ6LXRtcCDlho0gcmVuYW1lIOimhueblu+8m3JlbmFtZSDlpLHotKXpgIDlm57nm7TlhpkgKi9cbmFzeW5jIGZ1bmN0aW9uIHdyaXRlVmF1bHRUZXh0KGFwcDogdW5rbm93biwgcGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgYWRhcHRlciA9IGFkYXB0ZXJPZihhcHApO1xuICBpZiAoIWFkYXB0ZXI/LndyaXRlKSB0aHJvdyBuZXcgRXJyb3IoJ+W9k+WJjeeOr+Wig+aXoOazleWGmeWFpeaPkuS7tuaWh+S7tu+8iOmcgOimgeWcqOahjOmdouerr+aTjeS9nO+8iScpO1xuICBjb25zdCB0bXAgPSBgJHtwYXRofS5iei10bXBgO1xuICBhd2FpdCBhZGFwdGVyLndyaXRlKHRtcCwgdGV4dCk7XG4gIGlmIChhZGFwdGVyLnJlbmFtZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBhZGFwdGVyLnJlbmFtZSh0bXAsIHBhdGgpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLyog6YCA5Zue55u05YaZICovXG4gICAgfVxuICB9XG4gIGF3YWl0IGFkYXB0ZXIud3JpdGUocGF0aCwgdGV4dCk7XG4gIHRyeSB7XG4gICAgYXdhaXQgYWRhcHRlci5yZW1vdmU/Lih0bXApO1xuICB9IGNhdGNoIHtcbiAgICAvKiDluYLnrYkgKi9cbiAgfVxufVxuXG4vKiog6L2v5Yqg6L2977ya6aaW5qyh5a6J6KOF5pe25YaF5a2Y5riF5Y2V6L+Y5rKh6L+Z5Liq55uu5b2V77yM5YWI5Yi35paw5YaN5ZCv55SoICovXG5hc3luYyBmdW5jdGlvbiBlbmFibGVQbHVnaW4oYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXBwKTtcbiAgaWYgKCFwbHVnaW5zKSByZXR1cm4gZmFsc2U7XG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkgcmV0dXJuIHRydWU7XG4gIC8vIOW3suWQr+eUqOS9huWunuS+i+ayoeWKoOi9ve+8iOmFjee9ruWGmeedgOW8gOOAgeWunumZheayoeWKoOi9ve+8ie+8muWFiOWFs+aOieWGjeW8gO+8jGVuYWJsZVBsdWdpbkFuZFNhdmUg5omN5Lya55yf5q2jIGxvYWRcbiAgaWYgKGlzUGx1Z2luRW5hYmxlZChhcHAsIHNwZWMpKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRpc2FibGUgPSAocGx1Z2lucyBhcyB7IGRpc2FibGVQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9KS5kaXNhYmxlUGx1Z2luO1xuICAgICAgaWYgKHR5cGVvZiBkaXNhYmxlID09PSAnZnVuY3Rpb24nKSBhd2FpdCBkaXNhYmxlLmNhbGwocGx1Z2lucywgc3BlYy5pZCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOmHjei9veWJjeWFs+mXreWksei0pe+8iOe7p+e7reWwneivleWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGlmICh0eXBlb2YgcGx1Z2lucy5sb2FkTWFuaWZlc3RzID09PSAnZnVuY3Rpb24nKSBhd2FpdCBwbHVnaW5zLmxvYWRNYW5pZmVzdHMoKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDmuIXljZXliLfmlrDlpLHotKXvvIjnu6fnu63lsJ3or5XlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxuICB0cnkge1xuICAgIGlmICh0eXBlb2YgcGx1Z2lucy5lbmFibGVQbHVnaW5BbmRTYXZlID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBhd2FpdCBwbHVnaW5zLmVuYWJsZVBsdWdpbkFuZFNhdmUoc3BlYy5pZCk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgcGx1Z2lucy5lbmFibGVQbHVnaW4gPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGF3YWl0IHBsdWdpbnMuZW5hYmxlUGx1Z2luKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g6Ieq5Yqo5ZCv55So5aSx6LSl77yI5bey6KOF5aW977yM6ZyA5omL5Yqo5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgLy8g5YaF6YOoIEFQSSDnmoQgZW5hYmxlIOWPquaUueS6huW8gOWFs+OAgeayoeecn+ato+WKoOi9veeahOaDheWGte+8iOecn+acuuWunua1i++8ie+8muihpeS4gOasoSBsb2FkUGx1Z2luXG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkge1xuICAgIGF3YWl0IG1hcmtFbmFibGVkKHBsdWdpbnMsIHNwZWMpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIHRyeSB7XG4gICAgY29uc3QgbG9hZCA9IChwbHVnaW5zIGFzIHsgbG9hZFBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+IH0pLmxvYWRQbHVnaW47XG4gICAgaWYgKHR5cGVvZiBsb2FkID09PSAnZnVuY3Rpb24nKSBhd2FpdCBsb2FkLmNhbGwocGx1Z2lucywgc3BlYy5pZCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5Yqg6L295aSx6LSl77yI5bey6KOF5aW977yM6ZyA5omL5Yqo5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgaWYgKHBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdKSB7XG4gICAgYXdhaXQgbWFya0VuYWJsZWQocGx1Z2lucywgc3BlYyk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKiog5oqK5o+S5Lu2IGlkIOihpeWbnuWQr+eUqOmbhuWQiOW5tuiQveebmO+8iGxvYWRQbHVnaW4g5Y+q5Yqg6L295a6e5L6L44CB5LiN5LiA5a6a5YaZ5byA5YWz77yJICovXG5hc3luYyBmdW5jdGlvbiBtYXJrRW5hYmxlZChwbHVnaW5zOiBQbHVnaW5zTGlrZSwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBlbmFibGVkID0gcGx1Z2lucy5lbmFibGVkUGx1Z2lucztcbiAgdHJ5IHtcbiAgICBpZiAoZW5hYmxlZCAmJiB0eXBlb2YgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmFkZCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmFkZChzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfSBlbHNlIGlmIChBcnJheS5pc0FycmF5KGVuYWJsZWQpICYmICFlbmFibGVkLmluY2x1ZGVzKHNwZWMuaWQpKSB7XG4gICAgICBlbmFibGVkLnB1c2goc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge1xuICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDlkK/nlKjnirbmgIHlhpnlhaXlpLHotKU6YCwgbWVzc2FnZU9mKGUpKTtcbiAgfVxufVxuXG4vKiog5Y+q5YGa5ZCv55So77yI5LiN6YeN5LiL5LiJ5Lu25aWX77yJ77ya5bey6KOF5L2G56aB55So552A55qE5YWl5Y+j54K55Ye75pe26LWw6L+Z5p2hICovXG5leHBvcnQgZnVuY3Rpb24gZW5hYmxlQ29tcGFuaW9uKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICByZXR1cm4gZW5hYmxlUGx1Z2luKGFwcCwgc3BlYyk7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOWuieijhSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvbkluc3RhbGxSZXN1bHQge1xuICB2ZXJzaW9uOiBzdHJpbmc7XG4gIGRpcjogc3RyaW5nO1xuICBlbmFibGVkOiBib29sZWFuO1xuICB2aWE6ICdnaXRodWInIHwgJ2dpdGVlJztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25JbnN0YWxsSG9va3Mge1xuICBvblN0YWdlPzogKHRleHQ6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuY29uc3QgaW5zdGFsbEluRmxpZ2h0ID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBpbnN0YWxsQ29tcGFuaW9uKFxuICBhcHA6IHVua25vd24sXG4gIHNwZWM6IENvbXBhbmlvblNwZWMsXG4gIGhvb2tzOiBDb21wYW5pb25JbnN0YWxsSG9va3MgPSB7fSxcbik6IFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4ge1xuICBjb25zdCBydW5uaW5nID0gaW5zdGFsbEluRmxpZ2h0LmdldChzcGVjLmlkKTtcbiAgaWYgKHJ1bm5pbmcpIHJldHVybiBydW5uaW5nO1xuICBjb25zdCBydW4gPSBpbnN0YWxsT25lKGFwcCwgc3BlYywgaG9va3MpLmZpbmFsbHkoKCkgPT4ge1xuICAgIGlmIChpbnN0YWxsSW5GbGlnaHQuZ2V0KHNwZWMuaWQpID09PSBydW4pIGluc3RhbGxJbkZsaWdodC5kZWxldGUoc3BlYy5pZCk7XG4gIH0pO1xuICBpbnN0YWxsSW5GbGlnaHQuc2V0KHNwZWMuaWQsIHJ1bik7XG4gIHJldHVybiBydW47XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGluc3RhbGxPbmUoXG4gIGFwcDogdW5rbm93bixcbiAgc3BlYzogQ29tcGFuaW9uU3BlYyxcbiAgaG9va3M6IENvbXBhbmlvbkluc3RhbGxIb29rcyxcbik6IFByb21pc2U8Q29tcGFuaW9uSW5zdGFsbFJlc3VsdD4ge1xuICBjb25zdCBzdGFnZSA9ICh0ZXh0OiBzdHJpbmcpOiB2b2lkID0+IGhvb2tzLm9uU3RhZ2U/Lih0ZXh0KTtcblxuICBzdGFnZSgn6I635Y+W5pyA5paw54mI4oCmJyk7XG4gIGNvbnN0IHJlbGVhc2UgPSBhd2FpdCBmZXRjaExhdGVzdChzcGVjKTtcblxuICBzdGFnZShg5LiL6L29ICR7cmVsZWFzZS52ZXJzaW9ufeKApmApO1xuICBjb25zdCBhc3NldHMgPSBhd2FpdCBkb3dubG9hZEFzc2V0cyhzcGVjLCByZWxlYXNlLnRhZyk7XG4gIGFzc2VydEFzc2V0KCdtYWluLmpzJywgYXNzZXRzLm1haW5KcywgMTAwMCk7XG4gIGFzc2VydEFzc2V0KCdzdHlsZXMuY3NzJywgYXNzZXRzLnN0eWxlcywgMSk7XG5cbiAgc3RhZ2UoJ+WGmeWFpeaPkuS7tuebruW9leKApicpO1xuICBjb25zdCBkaXIgPSBwbHVnaW5EaXJPZihhcHAsIHNwZWMpO1xuICBhd2FpdCBlbnN1cmVEaXIoYXBwLCBkaXIpO1xuICAvLyBtYW5pZmVzdCDmnIDlkI7lhpnvvJrkuK3pgJTlpLHotKXml7YgT2JzaWRpYW4g5LuN5oyJ5pen54mI5Yqg6L2977yM5LiN5Lya55WZ5LiL44CM5aOw56ew6KOF5aW95Y205omT5LiN5byA44CN55qE5Z2P5p2h55uuXG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9tYWluLmpzYCwgYXNzZXRzLm1haW5Kcyk7XG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9zdHlsZXMuY3NzYCwgYXNzZXRzLnN0eWxlcyk7XG4gIGF3YWl0IHdyaXRlVmF1bHRUZXh0KGFwcCwgYCR7ZGlyfS9tYW5pZmVzdC5qc29uYCwgcmVsZWFzZS5tYW5pZmVzdFRleHQpO1xuXG4gIHN0YWdlKCfmoLjlr7nlronoo4Xnu5PmnpzigKYnKTtcbiAgY29uc3QgY2hlY2sgPSBhd2FpdCByZWFkQ29tcGFuaW9uU3RhdGUoYXBwLCBzcGVjKTtcbiAgaWYgKCFjaGVjay5pbnN0YWxsZWQgfHwgY29tcGFyZVZlcnNpb25zKGNoZWNrLnZlcnNpb24sIHJlbGVhc2UudmVyc2lvbikgIT09IDApIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICBg5a6J6KOF5ZCO54mI5pys5a+55LiN5LiK77yI56OB55uYICR7Y2hlY2sudmVyc2lvbiB8fCAn6K+75LiN5YiwJ33vvIzmnJ/mnJsgJHtyZWxlYXNlLnZlcnNpb25977yJ77yb5Y+v6YeN6K+V5LiA5qyhYCxcbiAgICApO1xuICB9XG5cbiAgc3RhZ2UoJ+WQr+eUqOaPkuS7tuKApicpO1xuICBjb25zdCBlbmFibGVkID0gYXdhaXQgZW5hYmxlUGx1Z2luKGFwcCwgc3BlYyk7XG4gIHJldHVybiB7IHZlcnNpb246IHJlbGVhc2UudmVyc2lvbiwgZGlyLCBlbmFibGVkLCB2aWE6IGFzc2V0cy52aWEgfTtcbn1cblxuLyoqIOaJk+W8gOS7k+W6k+mhte+8iOWuieijheeql+eahCBHaXRIdWIg5oyJ6ZKu77yJICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uUmVwb1VybChzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBodHRwczovL2dpdGh1Yi5jb20vJHtzcGVjLnJlcG9TbHVnfWA7XG59XG4iLCAiLyoqXG4gKiDlhoXlrrnlhaXlj6PnmoTnsbvlnovlpJbop4LvvJrmlofku7blkI7nvIAg4oaSIOexu+WeiyAvIOWbvuaghyAvIOminOiJsiAvIOihjOWwvueBsOWtl+OAglxuICog6L+Z6YeM5Y+q5YGa57qv5Ye95pWw77yM5LiN56KwIE9ic2lkaWFuIEFQSe+8jOaWueS+v+mdouadv+WSjOiuvue9rumhteWFseeUqOOAglxuICovXG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5LCBFbnRyeVRhcmdldCwgRW50cnlUYXJnZXRLaW5kIH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5cbmV4cG9ydCBjb25zdCBUQVJHRVRfTEFCRUw6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICflkb3ku6QnLFxuICBub3RlOiAn56yU6K6wJyxcbiAgZmlsZTogJ+aWh+S7ticsXG4gIGltYWdlOiAn5Zu+54mHJyxcbiAgdmlkZW86ICfop4bpopEnLFxuICBhdWRpbzogJ+mfs+mikScsXG4gIGxpbms6ICfpk77mjqUnLFxuICBzY3JpcHQ6ICfohJrmnKwnLFxufTtcblxuLyoqIGx1Y2lkZSDlm77moIfvvJtPYnNpZGlhbiDlhoXnva7lm77moIfpm4bph4zpg73mib7lvpfliLAgKi9cbmV4cG9ydCBjb25zdCBUQVJHRVRfSUNPTjogUmVjb3JkPEVudHJ5VGFyZ2V0S2luZCwgc3RyaW5nPiA9IHtcbiAgY29tbWFuZDogJ3Rlcm1pbmFsJyxcbiAgbm90ZTogJ2ZpbGUtdGV4dCcsXG4gIGZpbGU6ICdmaWxlJyxcbiAgaW1hZ2U6ICdpbWFnZScsXG4gIHZpZGVvOiAndmlkZW8nLFxuICBhdWRpbzogJ211c2ljJyxcbiAgbGluazogJ2xpbmsnLFxuICBzY3JpcHQ6ICdzcXVhcmUtdGVybWluYWwnLFxufTtcblxuLyoqIOS4jiBieiDpppbpobXln5/oibLlkIzkuIDlpZfmmI7luqbvvIzlhoXlrrnnsbvlnovnlKjkvY7ppbHlkoznmoTljLrliIboibIgKi9cbmV4cG9ydCBjb25zdCBUQVJHRVRfQ09MT1I6IFJlY29yZDxFbnRyeVRhcmdldEtpbmQsIHN0cmluZz4gPSB7XG4gIGNvbW1hbmQ6ICcjN2M2ZWU2JyxcbiAgbm90ZTogJyNjMDhhM2UnLFxuICBmaWxlOiAnIzhhOGY5OScsXG4gIGltYWdlOiAnIzJmOWU1ZicsXG4gIHZpZGVvOiAnI2MyNTU1NScsXG4gIGF1ZGlvOiAnIzNkN2JkNicsXG4gIGxpbms6ICcjM2Q3YmQ2JyxcbiAgc2NyaXB0OiAnI2EzM2QyYScsXG59O1xuXG5jb25zdCBJTUFHRV9FWFQgPSBuZXcgU2V0KFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICd3ZWJwJywgJ2F2aWYnLCAnYm1wJywgJ3N2ZyddKTtcbmNvbnN0IFZJREVPX0VYVCA9IG5ldyBTZXQoWydtcDQnLCAnd2VibScsICdtb3YnLCAnbWt2JywgJ2F2aScsICdtNHYnXSk7XG5jb25zdCBBVURJT19FWFQgPSBuZXcgU2V0KFsnbXAzJywgJ3dhdicsICdtNGEnLCAnZmxhYycsICdvZ2cnLCAnYWFjJ10pO1xuY29uc3QgU0NSSVBUX0VYVCA9IG5ldyBTZXQoWydqcyddKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGV4dE9mKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJhc2UgPSBwYXRoLnNwbGl0KCcvJykucG9wKCkgfHwgJyc7XG4gIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcbiAgcmV0dXJuIGRvdCA+PSAwID8gYmFzZS5zbGljZShkb3QgKyAxKS50b0xvd2VyQ2FzZSgpIDogJyc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpbmZlclRhcmdldEtpbmQocGF0aDogc3RyaW5nKTogRW50cnlUYXJnZXRLaW5kIHtcbiAgY29uc3QgZXh0ID0gZXh0T2YocGF0aCk7XG4gIGlmIChleHQgPT09ICdtZCcgfHwgZXh0ID09PSAnbWFya2Rvd24nKSByZXR1cm4gJ25vdGUnO1xuICBpZiAoSU1BR0VfRVhULmhhcyhleHQpKSByZXR1cm4gJ2ltYWdlJztcbiAgaWYgKFZJREVPX0VYVC5oYXMoZXh0KSkgcmV0dXJuICd2aWRlbyc7XG4gIGlmIChBVURJT19FWFQuaGFzKGV4dCkpIHJldHVybiAnYXVkaW8nO1xuICBpZiAoU0NSSVBUX0VYVC5oYXMoZXh0KSkgcmV0dXJuICdzY3JpcHQnO1xuICByZXR1cm4gJ2ZpbGUnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdGFyZ2V0T2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogRW50cnlUYXJnZXQgfCBudWxsIHtcbiAgaWYgKGVudHJ5LnRhcmdldCkgcmV0dXJuIGVudHJ5LnRhcmdldDtcbiAgaWYgKGVudHJ5LmNvbW1hbmQpIHJldHVybiB7IGtpbmQ6ICdjb21tYW5kJywgY29tbWFuZDogZW50cnkuY29tbWFuZCB9O1xuICByZXR1cm4gbnVsbDtcbn1cblxuLyoqIOihjOWwvueBsOWtl++8muWGheWuueWFpeWPo+agh+exu+Wei++8m+WRveS7pOWFpeWPo+S4jeagh++8iOWRveS7pOWQjeW3sue7j+ivtOaYjueUqOmAlO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJhZGdlT2ZUYXJnZXQoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICBpZiAoIXRhcmdldCkgcmV0dXJuICcnO1xuICByZXR1cm4gVEFSR0VUX0xBQkVMW3RhcmdldC5raW5kXTtcbn1cblxuLyoqIOWFpeWPo+m7mOiupOWbvuagh++8m+eUqOaIt+ayoeaMh+WumuaXtuaMieebruagh+exu+Wei+e7mSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGljb25PZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICBpZiAoZW50cnkuaWNvbiAmJiBlbnRyeS5pY29uICE9PSAnYm94JykgcmV0dXJuIGVudHJ5Lmljb247XG4gIGNvbnN0IHRhcmdldCA9IGVudHJ5LnRhcmdldDtcbiAgcmV0dXJuIHRhcmdldCA/IFRBUkdFVF9JQ09OW3RhcmdldC5raW5kXSA6ICdib3gnO1xufVxuXG4vKiog5YWl5Y+j6buY6K6k6aKc6Imy77yb55So5oi35rKh5oyH5a6a5pe25oyJ55uu5qCH57G75Z6L57uZICovXG5leHBvcnQgZnVuY3Rpb24gY29sb3JPZlRhcmdldChlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICBpZiAoZW50cnkuY29sb3IpIHJldHVybiBlbnRyeS5jb2xvcjtcbiAgY29uc3QgdGFyZ2V0ID0gZW50cnkudGFyZ2V0O1xuICByZXR1cm4gdGFyZ2V0ID8gVEFSR0VUX0NPTE9SW3RhcmdldC5raW5kXSA6IHVuZGVmaW5lZDtcbn1cblxuLyoqIOS7juS4gOadoeW6k+WGhei3r+W+hOeUn+aIkOWFpeWPo+m7mOiupOWQje+8muWOu+aJqeWxleWQje+8jOWPluaWh+S7tuWQjSAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5hbWVGcm9tUGF0aChwYXRoOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBiYXNlID0gcGF0aC5zcGxpdCgnLycpLnBvcCgpIHx8IHBhdGg7XG4gIGNvbnN0IGRvdCA9IGJhc2UubGFzdEluZGV4T2YoJy4nKTtcbiAgcmV0dXJuIGRvdCA+IDAgPyBiYXNlLnNsaWNlKDAsIGRvdCkgOiBiYXNlO1xufVxuXG4vKiog5aSW6YOo6ZO+5o6l5Y+q5pS+6KGMIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0b++8jOmBv+WFjeaKiiBmaWxlOi8vIOS5i+exu+Whnui/m+mdouadvyAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2FmZUV4dGVybmFsVXJsKHVybDogc3RyaW5nKTogYm9vbGVhbiB7XG4gIHJldHVybiAvXihodHRwcz86fG9ic2lkaWFuOnxtYWlsdG86KS9pLnRlc3QodXJsLnRyaW0oKSk7XG59XG4iLCAiLyoqXG4gKiDmt7vliqDlhaXlj6PvvJrnrJTorrAgLyDmlofku7YgLyDlm77niYcgLyDop4bpopEgLyDpn7PpopEgLyDpk77mjqUgLyDohJrmnKwgLyDlkb3ku6TjgIJcbiAqIOaWh+S7tuS7juW6k+WGhemAie+8jOmTvuaOpeWPquaUtuWuieWFqOWNj+iuru+8jOiEmuacrOWPquaUtiAuanPjgIJcbiAqL1xuaW1wb3J0IHtcbiAgQXBwLFxuICBGdXp6eVN1Z2dlc3RNb2RhbCxcbiAgTW9kYWwsXG4gIFNldHRpbmcsXG4gIFRGaWxlLFxuICB0eXBlIFRleHRDb21wb25lbnQsXG59IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBFbnRyeVRhcmdldEtpbmQgfSBmcm9tICcuL3JlZ2lzdHJ5JztcbmltcG9ydCB7XG4gIFRBUkdFVF9MQUJFTCxcbiAgaW5mZXJUYXJnZXRLaW5kLFxuICBpc1NhZmVFeHRlcm5hbFVybCxcbiAgbmFtZUZyb21QYXRoLFxufSBmcm9tICcuL3RhcmdldHMnO1xuXG5jb25zdCBGSUxFX0tJTkRTOiBFbnRyeVRhcmdldEtpbmRbXSA9IFsnbm90ZScsICdmaWxlJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2F1ZGlvJywgJ3NjcmlwdCddO1xuXG5leHBvcnQgY2xhc3MgRmlsZVN1Z2dlc3RNb2RhbCBleHRlbmRzIEZ1enp5U3VnZ2VzdE1vZGFsPFRGaWxlPiB7XG4gIHByaXZhdGUgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgb25DaG9vc2U6IChmaWxlOiBURmlsZSkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vbkNob29zZSA9IG9uQ2hvb3NlO1xuICAgIHRoaXMuc2V0UGxhY2Vob2xkZXIoJ+mAieS4gOS4quW6k+WGheaWh+S7tuKApicpO1xuICB9XG5cbiAgZ2V0SXRlbXMoKTogVEZpbGVbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKClcbiAgICAgIC5zbGljZSgpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYS5wYXRoLmxvY2FsZUNvbXBhcmUoYi5wYXRoLCAnemgtSGFucy1DTicpKTtcbiAgfVxuXG4gIGdldEl0ZW1UZXh0KGZpbGU6IFRGaWxlKTogc3RyaW5nIHtcbiAgICByZXR1cm4gZmlsZS5wYXRoO1xuICB9XG5cbiAgb25DaG9vc2VJdGVtKGZpbGU6IFRGaWxlKTogdm9pZCB7XG4gICAgdGhpcy5vbkNob29zZShmaWxlKTtcbiAgfVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFkZEVudHJ5UHJlc2V0IHtcbiAgbmFtZT86IHN0cmluZztcbiAgcGF0aD86IHN0cmluZztcbiAgdXJsPzogc3RyaW5nO1xuICBraW5kPzogRW50cnlUYXJnZXRLaW5kO1xufVxuXG5leHBvcnQgY2xhc3MgQWRkRW50cnlNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0O1xuICBwcml2YXRlIGtpbmQ6IEVudHJ5VGFyZ2V0S2luZDtcbiAgcHJpdmF0ZSBwYXRoVmFsdWUgPSAnJztcbiAgcHJpdmF0ZSB1cmxWYWx1ZSA9ICcnO1xuICBwcml2YXRlIG5hbWVWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGljb25WYWx1ZSA9ICcnO1xuICBwcml2YXRlIGRlc2NWYWx1ZSA9ICcnO1xuICBwcml2YXRlIGxhc3RLaW5kOiBFbnRyeVRhcmdldEtpbmQ7XG5cbiAgcHJpdmF0ZSB0YXJnZXRTZXR0aW5nITogU2V0dGluZztcbiAgcHJpdmF0ZSB0YXJnZXRJbnB1dCE6IFRleHRDb21wb25lbnQ7XG4gIHByaXZhdGUgYnJvd3NlQnV0dG9uOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcmlwdEhpbnQ6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBwcmVzZXQ6IEFkZEVudHJ5UHJlc2V0ID0ge30sIG9uQWRkZWQ/OiAoKSA9PiB2b2lkKSB7XG4gICAgc3VwZXIoYXBwKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnByZXNldCA9IHByZXNldDtcbiAgICB0aGlzLm9uQWRkZWQgPSBvbkFkZGVkO1xuICAgIHRoaXMucGF0aFZhbHVlID0gcHJlc2V0LnBhdGggfHwgJyc7XG4gICAgdGhpcy51cmxWYWx1ZSA9IHByZXNldC51cmwgfHwgJyc7XG4gICAgdGhpcy5uYW1lVmFsdWUgPSBwcmVzZXQubmFtZSB8fCAnJztcbiAgICB0aGlzLmtpbmQgPSBwcmVzZXQua2luZCB8fCAocHJlc2V0LnVybCA/ICdsaW5rJyA6IChwcmVzZXQucGF0aCA/IGluZmVyVGFyZ2V0S2luZChwcmVzZXQucGF0aCkgOiAnbm90ZScpKTtcbiAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkFkZGVkPzogKCkgPT4gdm9pZDtcblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgdGhpcy50aXRsZUVsLnNldFRleHQoJ+a3u+WKoOWIsCBieiBob21lJyk7XG4gICAgY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLWFkZC1lbnRyeScpO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGVudEVsKVxuICAgICAgLnNldE5hbWUoJ+WQjeensCcpXG4gICAgICAuc2V0RGVzYygn6Z2i5p2/6YeM5pi+56S655qE5ZCN5a2XJylcbiAgICAgIC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG4gICAgICAgIHRleHQuc2V0UGxhY2Vob2xkZXIoJ+avlOWmgu+8mumhueebrueslOiusCcpLnNldFZhbHVlKHRoaXMubmFtZVZhbHVlKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIHRoaXMubmFtZVZhbHVlID0gdjtcbiAgICAgICAgfSk7XG4gICAgICAgIHRleHQuaW5wdXRFbC5mb2N1cygpO1xuICAgICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn57G75Z6LJylcbiAgICAgIC5zZXREZXNjKCfmlofku7bnsbvlhaXlj6PkvJrmjInnsbvlnovnu5nlm77moIflkozpopzoibInKVxuICAgICAgLmFkZERyb3Bkb3duKChkZCkgPT4ge1xuICAgICAgICBmb3IgKGNvbnN0IGtpbmQgb2YgWydub3RlJywgJ2ZpbGUnLCAnaW1hZ2UnLCAndmlkZW8nLCAnYXVkaW8nLCAnbGluaycsICdzY3JpcHQnLCAnY29tbWFuZCddIGFzIEVudHJ5VGFyZ2V0S2luZFtdKSB7XG4gICAgICAgICAgZGQuYWRkT3B0aW9uKGtpbmQsIFRBUkdFVF9MQUJFTFtraW5kXSk7XG4gICAgICAgIH1cbiAgICAgICAgZGQuc2V0VmFsdWUodGhpcy5raW5kKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIC8vIOaNouexu+Wei+WJjeaKiuW9k+WJjei+k+WFpeWtmOWbnuWvueW6lOanveS9je+8jOWIq+aKiui3r+W+hOWGmei/myBVUkxcbiAgICAgICAgICBpZiAodGhpcy5sYXN0S2luZCA9PT0gJ2xpbmsnKSB0aGlzLnVybFZhbHVlID0gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpO1xuICAgICAgICAgIGVsc2UgdGhpcy5wYXRoVmFsdWUgPSB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCk7XG4gICAgICAgICAgdGhpcy5raW5kID0gdiBhcyBFbnRyeVRhcmdldEtpbmQ7XG4gICAgICAgICAgdGhpcy5sYXN0S2luZCA9IHRoaXMua2luZDtcbiAgICAgICAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIHRoaXMudGFyZ2V0U2V0dGluZyA9IG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCfnm67moIcnKVxuICAgICAgLnNldERlc2MoJ+W6k+WGheaWh+S7tui3r+W+hCAvIOWklumDqOmTvuaOpSAvIOWRveS7pCBpZCcpXG4gICAgICAuYWRkVGV4dCgodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLnRhcmdldElucHV0ID0gdGV4dDtcbiAgICAgICAgdGV4dC5zZXRWYWx1ZSh0aGlzLmN1cnJlbnRUYXJnZXRWYWx1ZSgpKS5vbkNoYW5nZSgodikgPT4ge1xuICAgICAgICAgIGlmICh0aGlzLmtpbmQgPT09ICdsaW5rJykgdGhpcy51cmxWYWx1ZSA9IHY7XG4gICAgICAgICAgZWxzZSB0aGlzLnBhdGhWYWx1ZSA9IHY7XG4gICAgICAgIH0pO1xuICAgICAgfSlcbiAgICAgIC5hZGRCdXR0b24oKGJ0bikgPT4ge1xuICAgICAgICB0aGlzLmJyb3dzZUJ1dHRvbiA9IGJ0bi5idXR0b25FbDtcbiAgICAgICAgYnRuLnNldEJ1dHRvblRleHQoJ+mAieaLqeaWh+S7ticpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICAgIG5ldyBGaWxlU3VnZ2VzdE1vZGFsKHRoaXMuYXBwLCAoZmlsZSkgPT4ge1xuICAgICAgICAgICAgdGhpcy5wYXRoVmFsdWUgPSBmaWxlLnBhdGg7XG4gICAgICAgICAgICB0aGlzLmxhc3RLaW5kID0gdGhpcy5raW5kO1xuICAgICAgICAgICAgdGhpcy50YXJnZXRJbnB1dC5zZXRWYWx1ZShmaWxlLnBhdGgpO1xuICAgICAgICAgICAgaWYgKCF0aGlzLm5hbWVWYWx1ZS50cmltKCkpIHtcbiAgICAgICAgICAgICAgdGhpcy5uYW1lVmFsdWUgPSBuYW1lRnJvbVBhdGgoZmlsZS5wYXRoKTtcbiAgICAgICAgICAgICAgaWYgKHRoaXMubmFtZUlucHV0KSB0aGlzLm5hbWVJbnB1dC52YWx1ZSA9IHRoaXMubmFtZVZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pLm9wZW4oKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgIG5ldyBTZXR0aW5nKGNvbnRlbnRFbClcbiAgICAgIC5zZXROYW1lKCflm77moIcnKVxuICAgICAgLnNldERlc2MoJ2x1Y2lkZSDlm77moIflkI3vvJvnlZnnqbrmjInnsbvlnovoh6rliqgnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ2ZpbGUtdGV4dCcpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuaWNvblZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250ZW50RWwpXG4gICAgICAuc2V0TmFtZSgn5Ymv5qCH6aKYJylcbiAgICAgIC5zZXREZXNjKCflj6/pgInvvJvnlZnnqbrmmL7npLrmlofku7bot6/lvoQgLyDpk77mjqUnKVxuICAgICAgLmFkZFRleHQoKHRleHQpID0+IHRleHQuc2V0UGxhY2Vob2xkZXIoJ+S4gOWPpeivneivtOaYjicpLm9uQ2hhbmdlKCh2KSA9PiB7XG4gICAgICAgIHRoaXMuZGVzY1ZhbHVlID0gdi50cmltKCk7XG4gICAgICB9KSk7XG5cbiAgICB0aGlzLnNjcmlwdEhpbnQgPSBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWZvcm0taGludCcsXG4gICAgICB0ZXh0OiAn6ISa5pys5YWl5Y+j5Lya5Zyo54K55Ye75pe25omn6KGMIC5qcyDmlofku7bvvIzog73orr/pl64gT2JzaWRpYW4gQVBJIOS4juacrOacuuaWh+S7tu+8m+WPqua3u+WKoOS9oOS/oeS7u+eahOiEmuacrOOAgicsXG4gICAgfSk7XG5cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZm9ybS1hY3Rpb25zJyB9KTtcbiAgICBjb25zdCBjYW5jZWwgPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2UoKSk7XG4gICAgY29uc3Qgc3VibWl0ID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiAn5re75YqgJywgY2xzOiAnbW9kLWN0YScgfSk7XG4gICAgc3VibWl0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3Qgb2sgPSB0aGlzLnBsdWdpbi5hZGRFbnRyeUZyb21Gb3JtKHtcbiAgICAgICAgbmFtZTogdGhpcy5uYW1lVmFsdWUsXG4gICAgICAgIGtpbmQ6IHRoaXMua2luZCxcbiAgICAgICAgcGF0aDogdGhpcy5raW5kID09PSAnbGluaycgPyB1bmRlZmluZWQgOiB0aGlzLnRhcmdldElucHV0LmdldFZhbHVlKCkudHJpbSgpLFxuICAgICAgICB1cmw6IHRoaXMua2luZCA9PT0gJ2xpbmsnID8gdGhpcy50YXJnZXRJbnB1dC5nZXRWYWx1ZSgpLnRyaW0oKSA6IHVuZGVmaW5lZCxcbiAgICAgICAgaWNvbjogdGhpcy5pY29uVmFsdWUgfHwgdW5kZWZpbmVkLFxuICAgICAgICBkZXNjOiB0aGlzLmRlc2NWYWx1ZSB8fCB1bmRlZmluZWQsXG4gICAgICB9KTtcbiAgICAgIGlmIChvaykge1xuICAgICAgICB0aGlzLm9uQWRkZWQ/LigpO1xuICAgICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm5hbWVJbnB1dCA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCcuYnotaG9tZS1hZGQtZW50cnkgaW5wdXQnKTtcbiAgICB0aGlzLnJlZnJlc2hUYXJnZXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgbmFtZUlucHV0OiBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50VGFyZ2V0VmFsdWUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5raW5kID09PSAnbGluaycgPyB0aGlzLnVybFZhbHVlIDogdGhpcy5wYXRoVmFsdWU7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUYXJnZXQoKTogdm9pZCB7XG4gICAgY29uc3QgaXNMaW5rID0gdGhpcy5raW5kID09PSAnbGluayc7XG4gICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldE5hbWUoaXNMaW5rID8gJ+mTvuaOpScgOiB0aGlzLmtpbmQgPT09ICdjb21tYW5kJyA/ICflkb3ku6QgaWQnIDogJ+aWh+S7tui3r+W+hCcpO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0UGxhY2Vob2xkZXIoXG4gICAgICBpc0xpbmsgPyAnaHR0cHM6Ly/igKYnIDogdGhpcy5raW5kID09PSAnY29tbWFuZCcgPyAncGx1Z2luLWlkOmNvbW1hbmQtaWQnIDogJ+eslOiusC/pobnnm64v5paH5Lu2Lm1kJyxcbiAgICApO1xuICAgIHRoaXMudGFyZ2V0SW5wdXQuc2V0VmFsdWUodGhpcy5jdXJyZW50VGFyZ2V0VmFsdWUoKSk7XG4gICAgaWYgKHRoaXMuYnJvd3NlQnV0dG9uKSB7XG4gICAgICB0aGlzLmJyb3dzZUJ1dHRvbi5zdHlsZS5kaXNwbGF5ID0gRklMRV9LSU5EUy5pbmNsdWRlcyh0aGlzLmtpbmQpID8gJycgOiAnbm9uZSc7XG4gICAgfVxuICAgIGlmICh0aGlzLnNjcmlwdEhpbnQpIHtcbiAgICAgIHRoaXMuc2NyaXB0SGludC5zdHlsZS5kaXNwbGF5ID0gdGhpcy5raW5kID09PSAnc2NyaXB0JyA/ICcnIDogJ25vbmUnO1xuICAgIH1cbiAgICBpZiAoaXNMaW5rKSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IHRoaXMudGFyZ2V0SW5wdXQuZ2V0VmFsdWUoKS50cmltKCk7XG4gICAgICBpZiAodmFsdWUgJiYgIWlzU2FmZUV4dGVybmFsVXJsKHZhbHVlKSkge1xuICAgICAgICB0aGlzLnRhcmdldFNldHRpbmcuc2V0RGVzYygn5Y+q5pSv5oyBIGh0dHAocykgLyBvYnNpZGlhbiAvIG1haWx0bycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50YXJnZXRTZXR0aW5nLnNldERlc2MoJ+WklumDqOmTvuaOpScpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5raW5kID09PSAnY29tbWFuZCcpIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCdPYnNpZGlhbiDlkb3ku6QgaWTvvIzmr5TlpoIgd29ya3NwYWNlOnNwbGl0LXJpZ2h0Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGFyZ2V0U2V0dGluZy5zZXREZXNjKCflupPlhoXmlofku7bot6/lvoTvvJvkuZ/lj6/ku6Xngrnlj7PkvqfpgInmi6knKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvKipcbiAqIOWNleS7vemdouadv+WJr+acrOeahOWFpeWPo+WLvumAie+8mumakOiXj+WPquW9seWTjeW9k+WJjeWJr+acrO+8jOWIq+eahOWJr+acrOS7jeaMieiHquW3seeahOa4heWNleaYvuekuuOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsLCBTZXR0aW5nIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgQnpIb21lUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBUQVJHRVRfTEFCRUwsIHRhcmdldE9mIH0gZnJvbSAnLi90YXJnZXRzJztcblxuZXhwb3J0IGNsYXNzIENvcHlFbnRyaWVzTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgcGx1Z2luOiBCekhvbWVQbHVnaW47XG4gIHByaXZhdGUgY29weUlkOiBzdHJpbmc7XG4gIHByaXZhdGUgb25DaGFuZ2VkPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBsaXN0RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb3VudEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlsdGVyID0gJyc7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogQnpIb21lUGx1Z2luLCBjb3B5SWQ6IHN0cmluZywgb25DaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5wbHVnaW4gPSBwbHVnaW47XG4gICAgdGhpcy5jb3B5SWQgPSBjb3B5SWQ7XG4gICAgdGhpcy5vbkNoYW5nZWQgPSBvbkNoYW5nZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG4gICAgY29uc3QgbmFtZSA9IHRoaXMucGx1Z2luLmNvcHlOYW1lKHRoaXMuY29weUlkKTtcbiAgICB0aGlzLnRpdGxlRWwuc2V0VGV4dChg6YWN572u5YWl5Y+jIMK3ICR7bmFtZX1gKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29weS1lbnRyaWVzJyk7XG5cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICB0ZXh0OiAn5Yu+6YCJ5Zyo6L+Z5Lu96Z2i5p2/6YeM5pi+56S655qE5YWl5Y+j44CC6ZqQ6JeP5Y+q5b2x5ZON5b2T5YmN5Ymv5pys77yM5YW25LuW5Ymv5pys5LiN5Y+X5b2x5ZON44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvb2xzID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZW50cmllcy10b29scycgfSk7XG4gICAgY29uc3Qgc2VhcmNoID0gdG9vbHMuY3JlYXRlRWwoJ2lucHV0Jywge1xuICAgICAgdHlwZTogJ3NlYXJjaCcsXG4gICAgICBwbGFjZWhvbGRlcjogJ+etm+mAieWFpeWPo+KApicsXG4gICAgICBjbHM6ICdiei1ob21lLWVudHJpZXMtc2VhcmNoJyxcbiAgICB9KTtcbiAgICBzZWFyY2guYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZpbHRlciA9IHNlYXJjaC52YWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIGNvbnN0IGFsbEJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajpgIknIH0pO1xuICAgIGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGx1Z2luLnJlc2V0Q29weUVudHJpZXModGhpcy5jb3B5SWQpO1xuICAgICAgdGhpcy5yZW5kZXJMaXN0KCk7XG4gICAgfSk7XG4gICAgY29uc3Qgbm9uZUJ0biA9IHRvb2xzLmNyZWF0ZUVsKCdidXR0b24nLCB7IHRleHQ6ICflhajkuI3pgIknIH0pO1xuICAgIG5vbmVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBhbGwgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKTtcbiAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgYWxsKSB0aGlzLnBsdWdpbi5zZXRDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkLCB0cnVlKTtcbiAgICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuY291bnRFbCA9IHRvb2xzLmNyZWF0ZUVsKCdzcGFuJywgeyBjbHM6ICdiei1ob21lLWVudHJpZXMtY291bnQnIH0pO1xuXG4gICAgdGhpcy5saXN0RWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1lbnRyaWVzLWxpc3QnIH0pO1xuICAgIHRoaXMucmVuZGVyTGlzdCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMub25DaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGlzdCgpOiB2b2lkIHtcbiAgICB0aGlzLmxpc3RFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGNvbnN0IHNob3duID0gYWxsLmZpbHRlcigoZW50cnkpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWx0ZXIpIHJldHVybiB0cnVlO1xuICAgICAgY29uc3QgaGF5ID0gYCR7ZW50cnkubmFtZX0gJHtlbnRyeS5pZH0gJHtlbnRyeS5kZXNjIHx8ICcnfWAudG9Mb3dlckNhc2UoKTtcbiAgICAgIHJldHVybiBoYXkuaW5jbHVkZXModGhpcy5maWx0ZXIpO1xuICAgIH0pO1xuICAgIGNvbnN0IHZpc2libGVDb3VudCA9IGFsbC5maWx0ZXIoKGUpID0+ICF0aGlzLnBsdWdpbi5pc0NvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZS5pZCkpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50RWwuc2V0VGV4dChg5pi+56S6ICR7dmlzaWJsZUNvdW50fSAvICR7YWxsLmxlbmd0aH1gKTtcblxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICB0aGlzLmxpc3RFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+ayoeacieWMuemFjeeahOWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtZm9ybS1oaW50JyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZm9yIChjb25zdCBlbnRyeSBvZiBzaG93bikgdGhpcy5yZW5kZXJSb3coZW50cnkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3coZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGFyZ2V0T2YoZW50cnkpO1xuICAgIGNvbnN0IGtpbmQgPSB0YXJnZXQgPyBUQVJHRVRfTEFCRUxbdGFyZ2V0LmtpbmRdIDogJyc7XG4gICAgY29uc3QgcGFydHMgPSBbdGFyZ2V0Py5wYXRoLCB0YXJnZXQ/LnVybCwgZW50cnkuZGVzY10uZmlsdGVyKEJvb2xlYW4pIGFzIHN0cmluZ1tdO1xuICAgIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKHRoaXMubGlzdEVsKVxuICAgICAgLnNldE5hbWUoZW50cnkubmFtZSlcbiAgICAgIC5zZXREZXNjKFtraW5kLCBlbnRyeS5vd25lciB8fCAnJywgcGFydHNbMF0gfHwgJyddLmZpbHRlcihCb29sZWFuKS5qb2luKCcgwrcgJykpO1xuICAgIHJvdy5hZGRUb2dnbGUoKHRvZ2dsZSkgPT4ge1xuICAgICAgdG9nZ2xlXG4gICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4uaXNDb3B5RW50cnlIaWRkZW4odGhpcy5jb3B5SWQsIGVudHJ5LmlkKSlcbiAgICAgICAgLm9uQ2hhbmdlKCh2YWx1ZSkgPT4ge1xuICAgICAgICAgIHRoaXMucGx1Z2luLnNldENvcHlFbnRyeUhpZGRlbih0aGlzLmNvcHlJZCwgZW50cnkuaWQsICF2YWx1ZSk7XG4gICAgICAgICAgY29uc3QgY291bnQgPSB0aGlzLnBsdWdpbi5yZWdpc3RyeS5hbGwoKVxuICAgICAgICAgICAgLmZpbHRlcigoZSkgPT4gIXRoaXMucGx1Z2luLmlzQ29weUVudHJ5SGlkZGVuKHRoaXMuY29weUlkLCBlLmlkKSkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuY291bnRFbC5zZXRUZXh0KGDmmL7npLogJHtjb3VudH0gLyAke3RoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpLmxlbmd0aH1gKTtcbiAgICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOmAmueUqOehruiupOeql++8muaJp+ihjOW6k+WGheiEmuacrOWJjeeahOacgOWQjuS4gOmBk+mXuOOAglxuICovXG5pbXBvcnQgeyBBcHAsIE1vZGFsIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbmZpcm1PcHRpb25zIHtcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keTogc3RyaW5nO1xuICBjdGE/OiBzdHJpbmc7XG4gIGNhbmNlbD86IHN0cmluZztcbiAgZGFuZ2VyPzogYm9vbGVhbjtcbiAgb25Db25maXJtOiAoKSA9PiB2b2lkO1xuICBvbkNhbmNlbD86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBDb25maXJtTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG4gIHByaXZhdGUgb3B0czogQ29uZmlybU9wdGlvbnM7XG4gIHByaXZhdGUgc2V0dGxlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBvcHRzOiBDb25maXJtT3B0aW9ucykge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5vcHRzID0gb3B0cztcbiAgfVxuXG4gIG9uT3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRlbnRFbCwgdGl0bGVFbCB9ID0gdGhpcztcbiAgICB0aXRsZUVsLnNldFRleHQodGhpcy5vcHRzLnRpdGxlKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtY29uZmlybScpO1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGhpcy5vcHRzLmJvZHkgfSk7XG5cbiAgICBjb25zdCBiYXIgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnYnotaG9tZS1jb25maXJtLWFjdGlvbnMnIH0pO1xuICAgIGNvbnN0IGNhbmNlbCA9IGJhci5jcmVhdGVFbCgnYnV0dG9uJywgeyB0ZXh0OiB0aGlzLm9wdHMuY2FuY2VsIHx8ICflj5bmtognIH0pO1xuICAgIGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25DYW5jZWw/LigpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0pO1xuICAgIGNvbnN0IG9rID0gYmFyLmNyZWF0ZUVsKCdidXR0b24nLCB7XG4gICAgICB0ZXh0OiB0aGlzLm9wdHMuY3RhIHx8ICfnoa7lrponLFxuICAgICAgY2xzOiB0aGlzLm9wdHMuZGFuZ2VyID8gJ21vZC13YXJuaW5nJyA6ICdtb2QtY3RhJyxcbiAgICB9KTtcbiAgICBvay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aGlzLm9wdHMub25Db25maXJtKCk7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfSk7XG4gIH1cblxuICBvbkNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgaWYgKCF0aGlzLnNldHRsZWQpIHRoaXMub3B0cy5vbkNhbmNlbD8uKCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOWGhee9ruWFpeWPo+acquWuieijheaXtueahOivtOaYjiAvIOWuieijheWwj+eql+OAglxuICpcbiAqIOS6pOS6kuS4jiBieiDpppbpobXjgIzorrDotKbmnKwgLyDlpI3kuaDjgI3pgqPmnaHlpJbpg6jlhaXlj6PkuIDoh7TvvJpcbiAqIOivtOaYjuWug+aYr+S7gOS5iCDihpIg54K544CM5a6J6KOF5bm25omT5byA44CN4oaSIOi1sCBjb21wYW5pb25zLnRzIOeahOWuieijhemTvui3r++8iEdpdEh1YiDkuLsg4oaSIOeggeS6keWkh++8iVxuICog4oaSIOijheWlveiHquWKqOWQr+eUqCDihpIg5YWz56qXIOKGkiDorqnkvY3lubbmiZPlvIDlroPjgIJcbiAqL1xuaW1wb3J0IHsgTW9kYWwsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7XG4gIENPTVBBTklPTl9DT0xPUixcbiAgY29tcGFuaW9uUmVwb1VybCxcbiAgaW5zdGFsbENvbXBhbmlvbixcbiAgdHlwZSBDb21wYW5pb25TcGVjLFxufSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEluc3RhbGxNb2RhbE9wdGlvbnMge1xuICBhcHA6IEFwcDtcbiAgc3BlYzogQ29tcGFuaW9uU3BlYztcbiAgLyoqIOWNiuijhe+8iOebruW9leWcqOOAgW1hbmlmZXN0IOivu+S4jeWHuu+8ie+8muaMiemSruaUueOAjOmHjeaWsOWuieijheOAjSAqL1xuICBicm9rZW4/OiBib29sZWFuO1xuICAvKiog6KOF5aW95bm25ZCv55So5ZCO6LCD55So77ya6LCD55So5pa56LSf6LSj6K6p5L2N77yI5pS26LW36aaW6aG177yJ5bm25omT5byA5a+55pa5ICovXG4gIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIENvbXBhbmlvbkluc3RhbGxNb2RhbCBleHRlbmRzIE1vZGFsIHtcbiAgcHJpdmF0ZSBzcGVjOiBDb21wYW5pb25TcGVjO1xuICBwcml2YXRlIGJyb2tlbjogYm9vbGVhbjtcbiAgcHJpdmF0ZSBvbkluc3RhbGxlZDogKCkgPT4gdm9pZCB8IFByb21pc2U8dm9pZD47XG4gIHByaXZhdGUgYnVzeSA9IGZhbHNlO1xuICBwcml2YXRlIHN0YWdlRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpbnN0YWxsQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGF0ZXJCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3Iob3B0czogSW5zdGFsbE1vZGFsT3B0aW9ucykge1xuICAgIHN1cGVyKG9wdHMuYXBwKTtcbiAgICB0aGlzLnNwZWMgPSBvcHRzLnNwZWM7XG4gICAgdGhpcy5icm9rZW4gPSAhIW9wdHMuYnJva2VuO1xuICAgIHRoaXMub25JbnN0YWxsZWQgPSBvcHRzLm9uSW5zdGFsbGVkO1xuICB9XG5cbiAgb25PcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVudEVsLCBtb2RhbEVsLCB0aXRsZUVsIH0gPSB0aGlzO1xuICAgIG1vZGFsRWwuYWRkQ2xhc3MoJ2J6LWhvbWUtaW5zdGFsbC1tb2RhbCcpO1xuICAgIC8vIOagh+mimOWPqueVmeWcqOWGheWuueWMuueahCBoZXJvIOmHjO+8iOS4jiBieiDpppbpobXnmoTlronoo4XlsI/nqpflkIzniYjlvI/vvInvvIzljp/nlJ/moIfpopjmoI/kuI3ph43lpI3mmL7npLpcbiAgICB0aXRsZUVsPy5hZGRDbGFzcygnYnotaG9tZS1tb2RhbC10aXRsZS1oaWRkZW4nKTtcbiAgICBjb250ZW50RWwuZW1wdHkoKTtcbiAgICBjb250ZW50RWwuYWRkQ2xhc3MoJ2J6LWhvbWUtZXh0Jyk7XG4gICAgY29udGVudEVsLnN0eWxlLnNldFByb3BlcnR5KCctLWh4LWFjY2VudC1iYXNlJywgQ09NUEFOSU9OX0NPTE9SW3RoaXMuc3BlYy5pZF0gfHwgJyM1ZjdmNTcnKTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5aS06YOo77ya5Zu+5qCHICsg5ZCN5a2XIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBoZXJvID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtaGVybycpO1xuICAgIGNvbnN0IGljb25Cb3ggPSBoZXJvLmNyZWF0ZVNwYW4oJ2J6LWhvbWUtZXh0LWljJyk7XG4gICAgc2V0SWNvbihpY29uQm94LCB0aGlzLnNwZWMuaWNvbik7XG4gICAgY29uc3QgbWV0YSA9IGhlcm8uY3JlYXRlRGl2KCdiei1ob21lLWV4dC1tZXRhJyk7XG4gICAgbWV0YS5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLWV4dC10aXRsZScsIHRleHQ6IHRoaXMuc3BlYy5lbnRyeU5hbWUgfSk7XG4gICAgbWV0YS5jcmVhdGVEaXYoe1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtc3ViJyxcbiAgICAgIHRleHQ6IGAke3RoaXMuc3BlYy5uYW1lfSDCtyDni6znq4vmj5Lku7Yke3RoaXMuYnJva2VuID8gJyDCtyDlronoo4XkuI3lrozmlbTvvIzph43oo4XkuIDkuIsnIDogJyd9YCxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5o+P6L+w5LiO6K+05piOIC0tLS0tLS0tLS0gKi9cbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IGNsczogJ2J6LWhvbWUtZXh0LWRlc2MnLCB0ZXh0OiBjb21wYW5pb25EZXNjKHRoaXMuc3BlYykgfSk7XG4gICAgY29udGVudEVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtbm90ZScsXG4gICAgICB0ZXh0OiAn5bey5ZyoIE9ic2lkaWFuIOekvuWMuuaPkuS7tuW4guWcuuS4iuaetuOAguS4jeeUqOi3s+WHuuWOu+aJvu+8mueCueS4i+mdoueahOaMiemSruWwseS8muijheWlveOAgeiHquWKqOWQr+eUqOW5tuaJk+W8gOOAgicsXG4gICAgfSk7XG5cbiAgICAvKiAtLS0tLS0tLS0tIOmYtuauteaPkOekuu+8iOWuieijheaXtuaJjeWHuueOsO+8iSAtLS0tLS0tLS0tICovXG4gICAgdGhpcy5zdGFnZUVsID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtc3RhZ2UnKTtcbiAgICB0aGlzLnN0YWdlRWwuaGlkZGVuID0gdHJ1ZTtcblxuICAgIC8qIC0tLS0tLS0tLS0g5Yqo5L2cIC0tLS0tLS0tLS0gKi9cbiAgICBjb25zdCBhY3Rpb25zID0gY29udGVudEVsLmNyZWF0ZURpdignYnotaG9tZS1leHQtYWN0aW9ucycpO1xuICAgIHRoaXMucmVwb0J0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHsgY2xzOiAnYnotaG9tZS1leHQtcmVwbycsIHRleHQ6ICdHaXRIdWInIH0pO1xuICAgIHRoaXMucmVwb0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgYWN0aW9ucy5jcmVhdGVTcGFuKHsgY2xzOiAnYnotaG9tZS1leHQtc3BhY2VyJyB9KTtcbiAgICB0aGlzLmxhdGVyQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1sYXRlcicsIHRleHQ6ICfnqI3lkI4nIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4udHlwZSA9ICdidXR0b24nO1xuICAgIHRoaXMuaW5zdGFsbEJ0biA9IGFjdGlvbnMuY3JlYXRlRWwoJ2J1dHRvbicsIHtcbiAgICAgIGNsczogJ2J6LWhvbWUtZXh0LWluc3RhbGwnLFxuICAgICAgdGV4dDogdGhpcy5icm9rZW4gPyAn6YeN5paw5a6J6KOF5bm25omT5byAJyA6ICflronoo4XlubbmiZPlvIAnLFxuICAgIH0pO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi50eXBlID0gJ2J1dHRvbic7XG5cbiAgICB0aGlzLmluc3RhbGxCdG4ub25jbGljayA9ICgpID0+IHZvaWQgdGhpcy5kb0luc3RhbGwoKTtcbiAgICB0aGlzLmxhdGVyQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5yZXBvQnRuLm9uY2xpY2sgPSAoKSA9PiB3aW5kb3cub3Blbihjb21wYW5pb25SZXBvVXJsKHRoaXMuc3BlYyksICdfYmxhbmsnKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U3RhZ2UodGV4dDogc3RyaW5nLCB0b25lOiAnaW5mbycgfCAnd2FybicgfCAnYmFkJyA9ICdpbmZvJyk6IHZvaWQge1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLnN0YWdlRWwuc2V0VGV4dCh0ZXh0KTtcbiAgICB0aGlzLnN0YWdlRWwudG9nZ2xlQ2xhc3MoJ2lzLXdhcm4nLCB0b25lID09PSAnd2FybicpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtYmFkJywgdG9uZSA9PT0gJ2JhZCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0luc3RhbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMuYnVzeSkgcmV0dXJuO1xuICAgIHRoaXMuYnVzeSA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlcG9CdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflronoo4XkuK3igKYnKTtcbiAgICB0aGlzLnNldFN0YWdlKCfojrflj5bmnIDmlrDniYjigKYnKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgaW5zdGFsbENvbXBhbmlvbih0aGlzLmFwcCwgdGhpcy5zcGVjLCB7XG4gICAgICAgIG9uU3RhZ2U6ICh0ZXh0KSA9PiB0aGlzLnNldFN0YWdlKHRleHQpLFxuICAgICAgfSk7XG4gICAgICBpZiAoIXJlc3VsdC5lbmFibGVkKSB7XG4gICAgICAgIC8vIOS4ieS7tuWll+W3suiQveebmO+8jOWPquaYr+ayoeiDveiHquWKqOWQr+eUqO+8muivtOa4heWOu+WTquW8gO+8jOWIq+aKiuOAjOijheWlveS6huOAjeivtOaIkOOAjOijheWksei0peOAjVxuICAgICAgICB0aGlzLnNldFN0YWdlKGDlt7Loo4Xlpb0gJHtyZXN1bHQudmVyc2lvbn3vvIzkvYbmsqHog73oh6rliqjlkK/nlKjvvJrliLDjgIzorr7nva4g4oaSIOesrOS4ieaWueaPkuS7tuOAjemHjOWQr+eUqGAsICd3YXJuJyk7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCflrozmiJAnKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdGhpcy5jbG9zZSgpO1xuICAgICAgICB0aGlzLmxhdGVyQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuYnVzeSA9IGZhbHNlO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNldFN0YWdlKCflt7Loo4Xlpb3vvIzmraPlnKjmiZPlvIDigKYnKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIGF3YWl0IHRoaXMub25JbnN0YWxsZWQoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gU3RyaW5nKChlIGFzIEVycm9yKT8ubWVzc2FnZSB8fCBlKTtcbiAgICAgIHRoaXMuc2V0U3RhZ2UoYOWuieijheWksei0pe+8miR7bWVzc2FnZX1gLCAnYmFkJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uc2V0VGV4dCgn6YeN6K+VJyk7XG4gICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgfVxuICB9XG59XG5cbi8qIEdpdEh1YiBBYm91dCDnmoTkuK3mlofljp/mlofvvIjkuI4gYnog6aaW6aG15YWl5Y+j5ZCM5rqQ77yMMjAyNi0xMi0wMSDlr7nov4fvvIkgKi9cbmZ1bmN0aW9uIGNvbXBhbmlvbkRlc2Moc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHN3aXRjaCAoc3BlYy5pZCkge1xuICAgIGNhc2UgJ2J6LXJlYWRlcic6XG4gICAgICByZXR1cm4gJ+aKiiBPYnNpZGlhbiDlj5jmiJDkuIDkuKrog73or7vkuabnmoTlnLDmlrnjgILmoYzpnaLnq68gKyDnp7vliqjnq6/jgIHlpJrmoLzlvI/vvIjljIXmi6wgUERG77yM5ryr55S777yJ77yMJ1xuICAgICAgICArICflpJror63oqIDjgIFBSSDplJrlrprov73pl64gLyDlhajkuabpl67nrZQgLyDor63kuYnmkJzntKIgLyDnn6Xor4blupPjgIHnprvnur/lkKzkuabjgIHlj4zpk77vvIznu5/orqHvvIzmlbDmja7lhajpg6jmnKzlnLDjgIInO1xuICAgIGNhc2UgJ2J6LXJldmlldyc6XG4gICAgICByZXR1cm4gJ2J6IHJldmlldyDmiorliLbljaHjgIHmlbTljaHkuqTnu5kgQUnvvIzorqnkvaDkuJPms6jpmIXor7vkuI7lpI3kuaDjgIInXG4gICAgICAgICsgJ+WGhee9riBGU1JTIOmXtOmalOmHjeWkjeeul+azle+8jOS+neaNruiusOW/hueos+WumuaAp+WKqOaAgeaOkuacn++8jOW5tuaMieS9oOeahOWkjeS5oOiusOW9leiHqumAguW6lOaLn+WQiOWPguaVsOOAgidcbiAgICAgICAgKyAn55So5pu05bCR55qE5aSN5Lmg5qyh5pWw77yM6K6w5b6X5pu054mi44CCJztcbiAgICBjYXNlICdiei1iaWxsJzpcbiAgICAgIHJldHVybiAnQUkg6K6w6LSm5pys77yM5pu05b+r44CB5pu05YeG77yM5pu05oeC5L2g44CC6K6k5ZWG5oi344CB5qCH5rOo5YiG5q2n44CB57uZ5bu66K6u44CB5oiq5Zu+6YCf6K6w77yMJ1xuICAgICAgICArICfmlLbmlK/jgIHliIbnsbvjgIHorqLpmIXkuI7lvILluLjlhajmjozmj6HjgIInO1xuICAgIGRlZmF1bHQ6XG4gICAgICByZXR1cm4gc3BlYy5kZXNjO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQVdBLElBQUFBLG9CQUFzQzs7O0FDVS9CLElBQU0sa0JBQTBDO0FBQUEsRUFDckQsYUFBYTtBQUFBLEVBQ2IsYUFBYTtBQUFBLEVBQ2IsV0FBVztBQUNiO0FBRU8sSUFBTSxnQkFBNEM7QUFBQSxFQUN2RCxpQkFBaUIsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQzVELGdCQUFnQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDM0Qsa0JBQWtCLEVBQUUsTUFBTSxNQUFNLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUM1RCxvQkFBb0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQy9ELHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDaEUsb0JBQW9CLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUMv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Q3JDLGFBQUssVUFBVTtBQUFBLE1BQ2pCO0FBQUEsTUFDQSxNQUFNLE1BQU0sS0FBSyxTQUFTLEtBQUs7QUFBQSxNQUMvQixNQUFNLE1BQUc7QUF2MkJmO0FBdTJCa0IsMEJBQUssY0FBYyxNQUFuQixtQkFBc0IsS0FBSztBQUFBO0FBQUEsSUFDekM7QUFDQSxJQUFDLE9BQThDLFVBQVUsSUFBSTtBQUFBLEVBQy9EO0FBQ0Y7QUFTQSxTQUFTLGFBQWEsS0FBYyxJQUFxQjtBQXAzQnpEO0FBcTNCRSxRQUFNLFlBQVksZ0NBQXFDLGFBQXJDLG1CQUErQztBQUNqRSxTQUFPLENBQUMsQ0FBQyxZQUFZLE9BQU8sVUFBVSxlQUFlLEtBQUssVUFBVSxFQUFFO0FBQ3hFO0FBRUEsU0FBUyxNQUFNLElBQTJCO0FBQ3hDLFNBQU8sSUFBSSxRQUFRLENBQUMsWUFBWSxXQUFXLFNBQVMsRUFBRSxDQUFDO0FBQ3pEO0FBRUEsZUFBZSxlQUFlLEtBQWMsSUFBWSxXQUFxQztBQUMzRixRQUFNLFdBQVcsS0FBSyxJQUFJLElBQUk7QUFDOUIsS0FBRztBQUNELFFBQUksYUFBYSxLQUFLLEVBQUUsRUFBRyxRQUFPO0FBQ2xDLFVBQU0sTUFBTSxHQUFHO0FBQUEsRUFDakIsU0FBUyxLQUFLLElBQUksSUFBSTtBQUN0QixTQUFPLGFBQWEsS0FBSyxFQUFFO0FBQzdCOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAidGV4dCIsICJ2ZXJzaW9uIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJlIl0KfQo=

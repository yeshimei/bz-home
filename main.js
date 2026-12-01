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
var import_obsidian5 = require("obsidian");

// src/registry.ts
function looksLikeEntryCommand(bare) {
  if (!(bare === "open" || /-open$/.test(bare) || /^open-/.test(bare))) return false;
  if (/settings|setup|guide|changelog|help|vault|sandbox|another/i.test(bare)) return false;
  return true;
}
var EntryRegistry = class {
  constructor() {
    this.entries = /* @__PURE__ */ new Map();
    this.hidden = /* @__PURE__ */ new Set();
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
  /** 全部入口（按 order / 名称排序，隐藏项不出现） */
  list() {
    const all = [...this.entries.values()].filter((e) => !this.hidden.has(e.id));
    all.sort((a, b) => {
      var _a, _b;
      const oa = (_a = a.order) != null ? _a : 999;
      const ob = (_b = b.order) != null ? _b : 999;
      if (oa !== ob) return oa - ob;
      return a.name.localeCompare(b.name, "zh-Hans-CN");
    });
    return all;
  }
  /** 含隐藏项（设置/管理界面用） */
  all() {
    return [...this.entries.values()];
  }
  isHidden(id) {
    return this.hidden.has(id);
  }
  setHidden(id, hidden) {
    if (hidden) this.hidden.add(id);
    else this.hidden.delete(id);
  }
  hiddenIds() {
    return [...this.hidden];
  }
  restoreHidden(ids) {
    this.hidden = new Set(Array.isArray(ids) ? ids.map(String) : []);
  }
  /**
   * 从 Obsidian 命令表自动收入口。
   * 只收「已装插件」注册的「打开」类命令（核心命令的前缀不在插件清单里，天然排除），
   * 已注册的同 id 不覆盖（外部注册优先）。
   */
  discover(app) {
    var _a, _b, _c;
    const a = app;
    const commands = (_a = a == null ? void 0 : a.commands) == null ? void 0 : _a.commands;
    const manifests = (_c = (_b = a == null ? void 0 : a.plugins) == null ? void 0 : _b.manifests) != null ? _c : {};
    const pluginIds = new Set(Object.keys(manifests));
    if (!commands || typeof commands !== "object") return 0;
    let added = 0;
    for (const [id, raw] of Object.entries(commands)) {
      const cmd = raw;
      if (!cmd || typeof cmd.name !== "string") continue;
      const sep = id.indexOf(":");
      if (sep <= 0) continue;
      const prefix = id.slice(0, sep);
      if (!pluginIds.has(prefix)) continue;
      if (prefix === "bz-home") continue;
      const bare = id.slice(sep + 1);
      if (!looksLikeEntryCommand(bare)) continue;
      if (this.entries.has(id)) continue;
      this.register({
        id,
        name: cmd.name,
        icon: cmd.icon || "box",
        desc: `来自 ${prefix}`,
        command: id,
        owner: prefix,
        order: 100
      });
      added++;
    }
    return added;
  }
};
var BRIDGE_KEY = "bzHome";

// src/panel.ts
var import_obsidian = require("obsidian");
var Panel = class {
  constructor(api) {
    this.root = null;
    this.query = "";
    this.hostLabel = "自由浮窗";
    this.api = api;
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
  destroy() {
    var _a;
    (_a = this.root) == null ? void 0 : _a.remove();
    this.root = null;
  }
  setHostLabel(label) {
    var _a;
    this.hostLabel = label;
    const el = (_a = this.root) == null ? void 0 : _a.querySelector(".bz-home-foot");
    if (el) el.textContent = this.footText();
  }
  /** 重新渲染（注册表变化 / 搜索 / 显示时） */
  render() {
    const root = this.root;
    if (!root) return;
    const grid = root.querySelector(".bz-home-grid");
    const count = root.querySelector(".bz-home-count");
    if (!grid) return;
    const all = this.api.entries();
    const q = this.query.trim().toLowerCase();
    const shown = q ? all.filter((e) => e.name.toLowerCase().includes(q) || (e.desc || "").toLowerCase().includes(q)) : all;
    if (count) {
      count.textContent = q ? `${shown.length}/${all.length}` : String(all.length);
    }
    if (!shown.length) {
      grid.innerHTML = this.emptyHtml(q, all.length);
      const empty = grid.querySelector(".bz-home-empty");
      if (empty) (0, import_obsidian.setIcon)(empty.querySelector(".bz-home-empty-ic"), q ? "search-x" : "inbox");
      return;
    }
    grid.innerHTML = shown.map((e) => this.entryHtml(e)).join("");
    for (const btn of Array.from(grid.querySelectorAll(".bz-home-entry"))) {
      const id = btn.dataset.entryId || "";
      const entry = all.find((e) => e.id === id);
      if (entry) (0, import_obsidian.setIcon)(btn.querySelector(".bz-home-entry-ic"), entry.icon || "box");
    }
  }
  focusSearch() {
    var _a, _b;
    (_b = (_a = this.root) == null ? void 0 : _a.querySelector(".bz-home-search-input")) == null ? void 0 : _b.focus();
  }
  /* ---------------- 内部 ---------------- */
  frameHtml() {
    return `
      <div class="bz-home-panel">
        <div class="bz-home-grip" role="button" aria-label="拖动切换停靠形态" title="拖动：侧栏 / 标签页 / 浮窗 / 底栏 / 灵动岛">
          <span class="bz-home-grip-bar"></span>
        </div>
        <header class="bz-home-head">
          <span class="bz-home-title">入口</span>
          <span class="bz-home-count">0</span>
          <label class="bz-home-search">
            <span class="bz-home-search-ic"></span>
            <input class="bz-home-search-input" type="search" placeholder="搜索入口" aria-label="搜索入口" spellcheck="false" />
          </label>
          <button type="button" class="bz-home-close" data-home-close aria-label="关闭" title="关闭"></button>
        </header>
        <div class="bz-home-body">
          <div class="bz-home-grid" role="list"></div>
        </div>
        <footer class="bz-home-foot">${this.footText()}</footer>
      </div>`;
  }
  footText() {
    var _a;
    const narrow = typeof window !== "undefined" && ((_a = window.matchMedia) == null ? void 0 : _a.call(window, "(max-width: 768px)").matches);
    return narrow ? `当前：${this.hostLabel}` : `当前：${this.hostLabel} · 拖住顶部横杠可换位置`;
  }
  entryHtml(e) {
    return `
      <button type="button" class="bz-home-entry" role="listitem" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bz-home-entry-ic" aria-hidden="true"></span>
        <span class="bz-home-entry-main">
          <span class="bz-home-entry-name">${escapeHtml(e.name)}</span>
          ${e.desc ? `<span class="bz-home-entry-desc">${escapeHtml(e.desc)}</span>` : ""}
        </span>
        <span class="bz-home-entry-go" aria-hidden="true">↗</span>
      </button>`;
  }
  emptyHtml(q, total) {
    if (total > 0 && q) {
      return `<div class="bz-home-empty"><span class="bz-home-empty-ic"></span><span class="bz-home-empty-t">没有匹配「${escapeHtml(q)}」的入口</span></div>`;
    }
    return `<div class="bz-home-empty">
      <span class="bz-home-empty-ic"></span>
      <span class="bz-home-empty-t">还没有入口</span>
      <span class="bz-home-empty-d">其他插件可用 <code>window.bzHome.register({ id, name, icon, command })</code> 注册；装了 bz 会自动收它的域入口。</span>
    </div>`;
  }
  bind(root) {
    const head = root.querySelector(".bz-home-search-ic");
    if (head) (0, import_obsidian.setIcon)(head, "search");
    const closeBtn = root.querySelector(".bz-home-close");
    if (closeBtn) (0, import_obsidian.setIcon)(closeBtn, "x");
    const input = root.querySelector(".bz-home-search-input");
    input == null ? void 0 : input.addEventListener("input", () => {
      this.query = input.value;
      this.render();
    });
    input == null ? void 0 : input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        input.value = "";
        this.query = "";
        this.render();
        e.stopPropagation();
        return;
      }
      if (e.key === "Enter") {
        const first = root.querySelector(".bz-home-entry");
        if (first) first.click();
      }
    });
    root.addEventListener("click", (e) => {
      const btn = e.target.closest(".bz-home-entry");
      if (!btn) return;
      const id = btn.dataset.entryId || "";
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
var HOME_VIEW_TYPE = "bz-home-view";
var HomeView = class extends import_obsidian2.ItemView {
  constructor(leaf, manager) {
    super(leaf);
    this.manager = manager;
  }
  getViewType() {
    return HOME_VIEW_TYPE;
  }
  getDisplayText() {
    return "内容首页";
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
  float: "自由浮窗",
  left: "左侧边栏",
  right: "右侧边栏",
  tab: "标签页",
  dock: "底部工具条",
  island: "顶部灵动岛",
  "edge-left": "左侧贴边",
  "edge-right": "右侧贴边",
  ribbon: "左侧图标区",
  status: "状态栏",
  header: "右上角图标区"
};
var HostManager = class {
  constructor(plugin, panel) {
    this.kind = "float";
    this.floatPos = null;
    this.floatLayer = null;
    this.shelf = null;
    this.ghost = null;
    this.drag = null;
    this.zone = null;
    this.dockEl = null;
    this.islandEl = null;
    this.edgeEl = null;
    this.edgeCloseTimer = 0;
    this.ribbonEl = null;
    this.statusEl = null;
    this.headerViews = /* @__PURE__ */ new Set();
    this.headerActions = [];
    this.saveTimer = null;
    this.escHandler = null;
    this.plugin = plugin;
    this.panel = panel;
  }
  get app() {
    return this.plugin.app;
  }
  /* ==================== 生命周期 ==================== */
  /** 启动恢复：只挂常驻形态（dock / island / edge / 图标入口），内容不自动打开 */
  async restore() {
    const data = this.plugin.getData();
    if ((data == null ? void 0 : data.float) && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
      this.floatPos = { x: data.float.x, y: data.float.y };
    }
    const kind = data == null ? void 0 : data.kind;
    if (!kind) return;
    this.kind = kind;
    if (kind === "dock") this.mountDock();
    else if (kind === "island") this.mountIsland();
    else if (kind === "edge-left") this.mountEdge("left");
    else if (kind === "edge-right") this.mountEdge("right");
    else if (kind === "ribbon") this.mountRibbonEntry();
    else if (kind === "status") this.mountStatusEntry();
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
      case "dock":
      case "island":
      case "ribbon":
      case "status":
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
    this.clearPeripheral("dock", "island", "edge");
    this.detachAllLeaves();
    const root = this.panel.ensure();
    const layer = this.ensureFloatLayer();
    layer.appendChild(root);
    layer.style.display = "";
    root.classList.add("bz-home-host--float");
    root.classList.remove("bz-home-host--embedded", "bz-home-host--edge");
    if (this.floatPos) this.applyFloatPos(root, this.floatPos);
    else {
      root.classList.remove("bz-home-host--positioned");
      root.style.left = "";
      root.style.top = "";
    }
    this.panel.setHostLabel(KIND_NAME.float);
    this.kind = "float";
    this.persist();
    this.installGrip(root);
    this.installEsc();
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
  /* ==================== 原生侧栏 / 标签页 ==================== */
  async openSide(side) {
    this.clearPeripheral("dock", "island", "edge");
    this.detachAllLeaves();
    const leaf = await this.app.workspace.ensureSideLeaf(HOME_VIEW_TYPE, side, {
      active: true,
      reveal: true
    });
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.kind = side;
    this.persist();
  }
  async openTab() {
    this.clearPeripheral("dock", "island", "edge");
    const existing = this.app.workspace.getLeavesOfType(HOME_VIEW_TYPE).find((l) => this.sideOf(l) === null);
    const leaf = existing != null ? existing : this.app.workspace.getLeaf("tab");
    if (existing) this.app.workspace.revealLeaf(existing);
    else await leaf.setViewState({ type: HOME_VIEW_TYPE, active: true });
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.detachAllLeaves(leaf);
    this.kind = "tab";
    this.panel.setHostLabel(KIND_NAME.tab);
    this.persist();
  }
  async ensureView(leaf) {
    if (!(leaf.view instanceof HomeView)) {
      await leaf.setViewState({ type: HOME_VIEW_TYPE, active: true });
    }
  }
  /** 视图打开：面板根搬进视图容器 */
  attachToView(view) {
    var _a;
    const root = this.panel.ensure();
    if (root.parentElement !== view.contentEl) view.contentEl.appendChild(root);
    root.classList.add("bz-home-host--embedded");
    root.classList.remove("bz-home-host--float", "bz-home-host--positioned", "bz-home-host--edge");
    root.style.left = "";
    root.style.top = "";
    this.hideFloat();
    this.installGrip(root);
    const leaf = view.leaf;
    this.kind = leaf ? (_a = this.sideOf(leaf)) != null ? _a : "tab" : "tab";
    this.panel.setHostLabel(KIND_NAME[this.kind]);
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
  mountDock() {
    var _a;
    this.detachAllLeaves();
    this.clearPeripheral("island", "edge", "ribbon", "status", "header");
    this.hideFloat();
    this.hidePanel();
    if ((_a = this.dockEl) == null ? void 0 : _a.isConnected) return;
    const dock = document.createElement("div");
    dock.className = "bz-home-dock";
    const items = document.createElement("div");
    items.className = "bz-home-dock-items";
    for (const e of this.plugin.registry.list().slice(0, 12)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bz-home-dock-item";
      btn.title = e.name;
      btn.setAttribute("aria-label", e.name);
      const ic = document.createElement("span");
      ic.className = "bz-home-dock-ic";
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
    home.className = "bz-home-dock-item bz-home-dock-item--home";
    home.title = "入口";
    home.setAttribute("aria-label", "入口");
    const hic = document.createElement("span");
    hic.className = "bz-home-dock-ic";
    (0, import_obsidian3.setIcon)(hic, "layout-grid");
    home.appendChild(hic);
    home.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.showFloat();
    });
    dock.append(items, home);
    document.body.appendChild(dock);
    this.dockEl = dock;
    this.kind = "dock";
    this.persist();
  }
  /* ==================== 顶部灵动岛 ==================== */
  mountIsland() {
    var _a;
    this.detachAllLeaves();
    this.clearPeripheral("dock", "edge", "ribbon", "status", "header");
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
    sub.textContent = `${this.plugin.registry.list().length} 个入口`;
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
    this.detachAllLeaves();
    this.clearPeripheral("dock", "island", "ribbon", "status", "header");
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
      panel.appendChild(root);
      this.hideFloat();
      this.installGrip(root);
      this.installEsc();
      this.panel.setHostLabel(side === "left" ? KIND_NAME["edge-left"] : KIND_NAME["edge-right"]);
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
      panel.appendChild(root);
    }
    this.installGrip(root);
    this.panel.setHostLabel(this.kind === "edge-right" ? KIND_NAME["edge-right"] : KIND_NAME["edge-left"]);
    this.panel.render();
  }
  /* ==================== 图标入口（ribbon / 状态栏 / 右上角） ==================== */
  mountRibbonEntry() {
    this.detachAllLeaves();
    this.clearPeripheral("dock", "island", "edge", "status", "header");
    this.hideFloat();
    this.hidePanel();
    if (!this.ribbonEl) {
      this.ribbonEl = this.plugin.addRibbonIcon("layout-grid", "入口", () => this.showFloat());
    }
    this.kind = "ribbon";
    this.persist();
  }
  mountStatusEntry() {
    this.detachAllLeaves();
    this.clearPeripheral("dock", "island", "edge", "ribbon", "header");
    this.hideFloat();
    this.hidePanel();
    if (!this.statusEl) {
      const el = this.plugin.addStatusBarItem();
      el.addClass("bz-home-status");
      el.setText("入口");
      el.title = "入口";
      el.addEventListener("click", () => this.showFloat());
      this.statusEl = el;
    }
    this.kind = "status";
    this.persist();
  }
  mountHeaderEntry() {
    this.detachAllLeaves();
    this.clearPeripheral("dock", "island", "edge", "ribbon", "status");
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
    const root = this.panel.get();
    if (root && this.ownerOf(root) === "float") this.hideFloat();
  }
  /* ==================== 形态切换 / 清理 ==================== */
  /** 关掉所有由本插件创建的原生页（迁移到缩略形态时先收走，避免留下空标签） */
  detachAllLeaves(except) {
    for (const leaf of this.app.workspace.getLeavesOfType(HOME_VIEW_TYPE)) {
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
      if (kind === "dock" && this.dockEl) {
        this.dockEl.remove();
        this.dockEl = null;
      } else if (kind === "island" && this.islandEl) {
        this.islandEl.remove();
        this.islandEl = null;
      } else if (kind === "edge" && this.edgeEl) {
        this.edgeEl.remove();
        this.edgeEl = null;
      } else if (kind === "ribbon" && this.ribbonEl) {
        this.ribbonEl.remove();
        this.ribbonEl = null;
      } else if (kind === "status" && this.statusEl) {
        this.statusEl.remove();
        this.statusEl = null;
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
    for (const leaf of this.app.workspace.getLeavesOfType(HOME_VIEW_TYPE)) {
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
      const active = document.activeElement;
      if (active && root.contains(active) && active.closest(".bz-home-search")) return;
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
    const grip = root.querySelector(".bz-home-grip");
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
    const grip = e.target;
    try {
      (_a = grip.setPointerCapture) == null ? void 0 : _a.call(grip, e.pointerId);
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
    if (within(status)) return { kind: "status", rect: status };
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
    if (y >= window.innerHeight - 72) return { kind: "dock" };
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
    if (zone.kind === "dock") {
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
      case "status":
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
      case "dock":
        this.mountDock();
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
      case "status":
        this.mountStatusEntry();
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
      const data = { kind: this.kind, float: this.floatPos };
      this.plugin.patchData(data);
    }, 250);
  }
  /** 切 tab 时把「右上角图标」补到新的激活视图 */
  onActiveLeafChange() {
    if (this.kind === "header") this.installHeaderAction();
  }
  /** 插件卸载：摘掉所有自绘宿主 */
  dispose() {
    var _a, _b;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.removeEsc();
    this.clearGhost();
    this.clearZone();
    this.clearPeripheral("dock", "island", "edge", "ribbon", "status", "header");
    (_a = this.floatLayer) == null ? void 0 : _a.remove();
    this.floatLayer = null;
    (_b = this.shelf) == null ? void 0 : _b.remove();
    this.shelf = null;
    this.panel.destroy();
  }
};

// src/settings.ts
var import_obsidian4 = require("obsidian");
var BzHomeSettingTab = class extends import_obsidian4.PluginSettingTab {
  constructor(plugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("bz-home-settings");
    containerEl.createEl("h2", { text: "入口" });
    containerEl.createEl("p", {
      text: "入口来自已装插件的「打开」类命令，以及别的插件用 window.bzHome.register(...) 主动注册的项。关掉的入口不会出现在面板里。",
      cls: "bz-home-settings-desc"
    });
    new import_obsidian4.Setting(containerEl).setName("重新扫描").setDesc("发现新装的插件后点一下；面板里的入口会同步刷新。").addButton(
      (btn) => btn.setButtonText("扫描").setCta().onClick(() => {
        const n = this.plugin.registry.discover(this.app);
        this.plugin.panel.render();
        this.display();
        btn.setButtonText(n > 0 ? `新增 ${n} 个` : "没有新增");
      })
    );
    const all = this.plugin.registry.all();
    if (!all.length) {
      containerEl.createEl("p", { text: "还没有发现任何入口。", cls: "bz-home-settings-desc" });
      return;
    }
    const list = containerEl.createDiv({ cls: "bz-home-settings-list" });
    for (const e of all.sort((a, b) => a.name.localeCompare(b.name, "zh-Hans-CN"))) {
      const row = new import_obsidian4.Setting(list).setName(e.name).setDesc(e.desc || e.id);
      row.addToggle(
        (t) => t.setValue(!this.plugin.registry.isHidden(e.id)).setTooltip("在入口面板里显示").onChange((v) => this.plugin.setEntryHidden(e.id, !v))
      );
    }
  }
};

// src/main.ts
var BzHomePlugin = class extends import_obsidian5.Plugin {
  constructor() {
    super(...arguments);
    this.registry = new EntryRegistry();
    this.data = {};
  }
  async onload() {
    var _a;
    this.data = (_a = await this.loadData().catch(() => null)) != null ? _a : {};
    this.registry.discover(this.app);
    this.registry.restoreHidden(this.data.hidden);
    this.panel = new Panel({
      entries: () => this.registry.list(),
      run: (entry) => this.host.runEntry(entry)
    });
    this.host = new HostManager(this, this.panel);
    this.registerView(HOME_VIEW_TYPE, (leaf) => new HomeView(leaf, this.host));
    this.addCommand({ id: "open", name: "打开入口面板", callback: () => this.host.open() });
    this.addCommand({ id: "dock-float", name: "停靠：自由浮窗", callback: () => this.host.showFloat() });
    this.addCommand({ id: "dock-left", name: "停靠：左侧边栏", callback: () => void this.host.openSide("left") });
    this.addCommand({ id: "dock-right", name: "停靠：右侧边栏", callback: () => void this.host.openSide("right") });
    this.addCommand({ id: "dock-tab", name: "停靠：新标签页", callback: () => void this.host.openTab() });
    this.addCommand({ id: "dock-bottom", name: "停靠：底部工具条", callback: () => this.host.mountDock() });
    this.addCommand({ id: "dock-island", name: "停靠：顶部灵动岛", callback: () => this.host.mountIsland() });
    this.addCommand({ id: "dock-edge-left", name: "停靠：左侧贴边", callback: () => this.host.mountEdge("left") });
    this.addCommand({ id: "dock-edge-right", name: "停靠：右侧贴边", callback: () => this.host.mountEdge("right") });
    this.addCommand({ id: "dock-ribbon", name: "停靠：左侧图标区", callback: () => this.host.mountRibbonEntry() });
    this.addCommand({ id: "dock-status", name: "停靠：状态栏", callback: () => this.host.mountStatusEntry() });
    this.addCommand({ id: "dock-header", name: "停靠：右上角图标区", callback: () => this.host.mountHeaderEntry() });
    this.addCommand({
      id: "rescan-entries",
      name: "重新扫描入口",
      callback: () => {
        const n = this.registry.discover(this.app);
        this.panel.render();
        new import_obsidian5.Notice(n > 0 ? `新增 ${n} 个入口` : "没有发现新入口");
      }
    });
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.host.onActiveLeafChange()));
    this.installBridge();
    this.addSettingTab(new BzHomeSettingTab(this));
    await this.host.restore();
  }
  onunload() {
    var _a;
    if (window[BRIDGE_KEY]) {
      delete window[BRIDGE_KEY];
    }
    (_a = this.host) == null ? void 0 : _a.dispose();
  }
  /* ---------------- 数据（宿主形态 + 隐藏入口共用一个 data.json） ---------------- */
  getData() {
    return this.data;
  }
  patchData(patch) {
    this.data = { ...this.data, ...patch };
    void this.saveData(this.data).catch((e) => console.error("[bz-home] 保存数据失败", e));
  }
  /** 隐藏/显示一个入口（设置页与后续右键菜单共用） */
  setEntryHidden(id, hidden) {
    this.registry.setHidden(id, hidden);
    this.patchData({ hidden: this.registry.hiddenIds() });
    this.panel.render();
  }
  /* ---------------- 全局桥 ---------------- */
  installBridge() {
    const bridge = {
      version: 1,
      register: (entry) => {
        this.registry.register(entry);
        this.panel.render();
      },
      unregister: (id) => {
        this.registry.unregister(id);
        this.panel.render();
      },
      unregisterOwner: (owner) => {
        this.registry.unregisterByOwner(owner);
        this.panel.render();
      },
      list: () => this.registry.list(),
      open: () => this.host.open()
    };
    window[BRIDGE_KEY] = bridge;
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL3JlZ2lzdHJ5LnRzIiwgInNyYy9wYW5lbC50cyIsICJzcmMvaG9zdC9ob3N0LnRzIiwgInNyYy9ob3N0L3ZpZXcudHMiLCAic3JjL3NldHRpbmdzLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIGJ6IGhvbWUg4oCUIOmAmueUqOWFpeWPoyArIOWPr+WBnOmdoOWkluWjs+OAglxuICpcbiAqIOacrOi6q+S4jeWGhee9ruS7u+S9leWfn++8muWFpeWPo+adpeiHquOAjOiHquWKqOWPkeeOsOWFtuS7luaPkuS7tueahCAqLW9wZW4g5ZG95Luk44CN5LiOXG4gKiDjgIzlhbbku5bmj5Lku7bpgJrov4cgd2luZG93LmJ6SG9tZS5yZWdpc3RlciDkuLvliqjms6jlhozjgI3jgIJcbiAqIOmdouadv+WPquacieS4gOS7ve+8jOWPr+S7peaLluaIkOa1rueqlyAvIOS+p+agj+WOn+eUn+mhtSAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWymyAvIOi0tOi+ueadoSAvXG4gKiDlt6bkvqflm77moIcgLyDnirbmgIHmoI8gLyDlj7PkuIrop5Llm77moIfjgIJcbiAqL1xuaW1wb3J0IHsgTm90aWNlLCBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBCUklER0VfS0VZLCBFbnRyeVJlZ2lzdHJ5LCB0eXBlIEJ6SG9tZUVudHJ5LCB0eXBlIEJ6SG9tZUJyaWRnZSB9IGZyb20gJy4vcmVnaXN0cnknO1xuaW1wb3J0IHsgUGFuZWwgfSBmcm9tICcuL3BhbmVsJztcbmltcG9ydCB7IEhvc3RNYW5hZ2VyIH0gZnJvbSAnLi9ob3N0L2hvc3QnO1xuaW1wb3J0IHsgSE9NRV9WSUVXX1RZUEUsIEhvbWVWaWV3IH0gZnJvbSAnLi9ob3N0L3ZpZXcnO1xuaW1wb3J0IHsgQnpIb21lU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuXG5pbnRlcmZhY2UgUGx1Z2luRGF0YSB7XG4gIGtpbmQ/OiBzdHJpbmc7XG4gIGZsb2F0PzogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbiAgaGlkZGVuPzogc3RyaW5nW107XG59XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEJ6SG9tZVBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIHJlZ2lzdHJ5ID0gbmV3IEVudHJ5UmVnaXN0cnkoKTtcbiAgaG9zdCE6IEhvc3RNYW5hZ2VyO1xuICBwYW5lbCE6IFBhbmVsO1xuICBwcml2YXRlIGRhdGE6IFBsdWdpbkRhdGEgPSB7fTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5kYXRhID0gKChhd2FpdCB0aGlzLmxvYWREYXRhKCkuY2F0Y2goKCkgPT4gbnVsbCkpIGFzIFBsdWdpbkRhdGEgfCBudWxsKSA/PyB7fTtcblxuICAgIHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHApO1xuICAgIHRoaXMucmVnaXN0cnkucmVzdG9yZUhpZGRlbih0aGlzLmRhdGEuaGlkZGVuKTtcblxuICAgIHRoaXMucGFuZWwgPSBuZXcgUGFuZWwoe1xuICAgICAgZW50cmllczogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXG4gICAgICBydW46IChlbnRyeSkgPT4gdGhpcy5ob3N0LnJ1bkVudHJ5KGVudHJ5KSxcbiAgICB9KTtcbiAgICB0aGlzLmhvc3QgPSBuZXcgSG9zdE1hbmFnZXIodGhpcywgdGhpcy5wYW5lbCk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhIT01FX1ZJRVdfVFlQRSwgKGxlYWYpID0+IG5ldyBIb21lVmlldyhsZWFmLCB0aGlzLmhvc3QpKTtcblxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICfmiZPlvIDlhaXlj6PpnaLmnb8nLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm9wZW4oKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2RvY2stZmxvYXQnLCBuYW1lOiAn5YGc6Z2g77ya6Ieq55Sx5rWu56qXJywgY2FsbGJhY2s6ICgpID0+IHRoaXMuaG9zdC5zaG93RmxvYXQoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2RvY2stbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6bkvqfovrnmoI8nLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLmhvc3Qub3BlblNpZGUoJ2xlZnQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2RvY2stcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5L6n6L655qCPJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5ob3N0Lm9wZW5TaWRlKCdyaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnZG9jay10YWInLCBuYW1lOiAn5YGc6Z2g77ya5paw5qCH562+6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5ob3N0Lm9wZW5UYWIoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2RvY2stYm90dG9tJywgbmFtZTogJ+WBnOmdoO+8muW6lemDqOW3peWFt+adoScsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3QubW91bnREb2NrKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdkb2NrLWlzbGFuZCcsIG5hbWU6ICflgZzpnaDvvJrpobbpg6jngbXliqjlspsnLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50SXNsYW5kKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdkb2NrLWVkZ2UtbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6bkvqfotLTovrknLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50RWRnZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnZG9jay1lZGdlLXJpZ2h0JywgbmFtZTogJ+WBnOmdoO+8muWPs+S+p+i0tOi+uScsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3QubW91bnRFZGdlKCdyaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnZG9jay1yaWJib24nLCBuYW1lOiAn5YGc6Z2g77ya5bem5L6n5Zu+5qCH5Yy6JywgY2FsbGJhY2s6ICgpID0+IHRoaXMuaG9zdC5tb3VudFJpYmJvbkVudHJ5KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdkb2NrLXN0YXR1cycsIG5hbWU6ICflgZzpnaDvvJrnirbmgIHmoI8nLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50U3RhdHVzRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2RvY2staGVhZGVyJywgbmFtZTogJ+WBnOmdoO+8muWPs+S4iuinkuWbvuagh+WMuicsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3QubW91bnRIZWFkZXJFbnRyeSgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ3Jlc2Nhbi1lbnRyaWVzJyxcbiAgICAgIG5hbWU6ICfph43mlrDmiavmj4/lhaXlj6MnLFxuICAgICAgY2FsbGJhY2s6ICgpID0+IHtcbiAgICAgICAgY29uc3QgbiA9IHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHApO1xuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XG4gICAgICB9LFxuICAgIH0pO1xuXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKCkgPT4gdGhpcy5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpKSk7XG4gICAgdGhpcy5pbnN0YWxsQnJpZGdlKCk7XG4gICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBCekhvbWVTZXR0aW5nVGFiKHRoaXMpKTtcblxuICAgIGF3YWl0IHRoaXMuaG9zdC5yZXN0b3JlKCk7XG4gIH1cblxuICBvbnVubG9hZCgpOiB2b2lkIHtcbiAgICBpZiAoKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSkge1xuICAgICAgZGVsZXRlICh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV07XG4gICAgfVxuICAgIHRoaXMuaG9zdD8uZGlzcG9zZSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmlbDmja7vvIjlrr/kuLvlvaLmgIEgKyDpmpDol4/lhaXlj6PlhbHnlKjkuIDkuKogZGF0YS5qc29u77yJIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBnZXREYXRhKCk6IFBsdWdpbkRhdGEge1xuICAgIHJldHVybiB0aGlzLmRhdGE7XG4gIH1cblxuICBwYXRjaERhdGEocGF0Y2g6IFBhcnRpYWw8UGx1Z2luRGF0YT4pOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEgPSB7IC4uLnRoaXMuZGF0YSwgLi4ucGF0Y2ggfTtcbiAgICB2b2lkIHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKS5jYXRjaCgoZSkgPT4gY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOS/neWtmOaVsOaNruWksei0pScsIGUpKTtcbiAgfVxuXG4gIC8qKiDpmpDol48v5pi+56S65LiA5Liq5YWl5Y+j77yI6K6+572u6aG15LiO5ZCO57ut5Y+z6ZSu6I+c5Y2V5YWx55So77yJICovXG4gIHNldEVudHJ5SGlkZGVuKGlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0cnkuc2V0SGlkZGVuKGlkLCBoaWRkZW4pO1xuICAgIHRoaXMucGF0Y2hEYXRhKHsgaGlkZGVuOiB0aGlzLnJlZ2lzdHJ5LmhpZGRlbklkcygpIH0pO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFqOWxgOahpSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBpbnN0YWxsQnJpZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IGJyaWRnZTogQnpIb21lQnJpZGdlID0ge1xuICAgICAgdmVyc2lvbjogMSxcbiAgICAgIHJlZ2lzdGVyOiAoZW50cnk6IEJ6SG9tZUVudHJ5KSA9PiB7XG4gICAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoZW50cnkpO1xuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgICAgfSxcbiAgICAgIHVucmVnaXN0ZXI6IChpZDogc3RyaW5nKSA9PiB7XG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlcihpZCk7XG4gICAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgdW5yZWdpc3Rlck93bmVyOiAob3duZXI6IHN0cmluZykgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXJCeU93bmVyKG93bmVyKTtcbiAgICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICAgIH0sXG4gICAgICBsaXN0OiAoKSA9PiB0aGlzLnJlZ2lzdHJ5Lmxpc3QoKSxcbiAgICAgIG9wZW46ICgpID0+IHRoaXMuaG9zdC5vcGVuKCksXG4gICAgfTtcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xuICB9XG59XG4iLCAiLyoqXG4gKiDlhaXlj6Pms6jlhozooajvvJpIb21lIOS4jeWGhee9ruS7u+S9leWfn++8jOWPquaUtuOAjOWIq+S6uue7meeahOWFpeWPo+OAjeOAglxuICpcbiAqIOS4pOS4quadpea6kO+8mlxuICogIDEuIOiHquWKqOWPkeeOsOKAlOKAlOWQr+WKqOaXtuaJq+S4gOmBjSBPYnNpZGlhbiDlkb3ku6TooajvvIzmiorlkITmj5Lku7bms6jlhoznmoQgYCotb3BlbmAg57G75ZG95LukXG4gKiAgICAg77yIYnog55qEIDIxIOS4quWfn+WFpeWPo+WwseaYr+i/meagt+adpeeahO+8ieaUtuaIkOWFpeWPo++8m1xuICogIDIuIOS4u+WKqOazqOWGjOKAlOKAlOWFtuS7luaPkuS7tumAmui/h+WFqOWxgOahpSBgd2luZG93LmJ6SG9tZS5yZWdpc3RlciguLi4pYCDmioroh6rlt7HnmoTlhaXlj6NcbiAqICAgICDvvIjlm77moIcgLyDlkI3np7AgLyDlkb3ku6TmiJblm57osIPvvInkuqTnu5kgSG9tZeOAglxuICpcbiAqIOazqOWGjOihqOWPqueuoeOAjOaUtuOAje+8jOS4jeeisCBET03vvJvorrDkuI3kvY/jgIznlKjmiLfpmpDol4/kuoblk6rkupvjgI3nlLHmj5Lku7bmlbDmja7lsYLotJ/otKPjgIJcbiAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUVudHJ5IHtcbiAgLyoqIOWUr+S4gCBpZO+8iOiHquWKqOWPkeeOsOeUqOWRveS7pCBpZO+8m+WklumDqOazqOWGjOeUqOWvueaWuee7meeahCBpZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCN77yb57y655yBIGJveCAqL1xuICBpY29uPzogc3RyaW5nO1xuICAvKiog5Ymv5qCH6aKY77ya5LiA5Y+l6K+d6K+06L+Z5Liq5YWl5Y+j5piv5bmy5Zib55qEICovXG4gIGRlc2M/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlkb3ku6QgaWTvvIjkuI4gcnVuIOS6jOmAieS4gO+8m+mDveacieaXtuS8mOWFiCBydW7vvIkgKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWbnuiwg++8iOWQjOi/m+eoi+aPkuS7tuWPr+ebtOaOpee7meWHveaVsO+8iSAqL1xuICBydW4/OiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgLyoqIOadpea6kOagh+etvu+8mmJ6IC8g5o+S5Lu2IGlkIC8g5omL5YqoICovXG4gIG93bmVyPzogc3RyaW5nO1xuICAvKiog5o6S5bqP5p2D6YeN77yI5bCP55qE5Zyo5YmN77yb57y655yB5oyJ5ZCN56ew77yJICovXG4gIG9yZGVyPzogbnVtYmVyO1xufVxuXG4vKiog6Ieq5Yqo5Y+R546w5pe255qE5ZG95Luk5Yik5a6a77ya5o+S5Lu25rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk5LiN5pS277yJICovXG5mdW5jdGlvbiBsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGlmICghKGJhcmUgPT09ICdvcGVuJyB8fCAvLW9wZW4kLy50ZXN0KGJhcmUpIHx8IC9eb3Blbi0vLnRlc3QoYmFyZSkpKSByZXR1cm4gZmFsc2U7XG4gIGlmICgvc2V0dGluZ3N8c2V0dXB8Z3VpZGV8Y2hhbmdlbG9nfGhlbHB8dmF1bHR8c2FuZGJveHxhbm90aGVyL2kudGVzdChiYXJlKSkgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuZXhwb3J0IGNsYXNzIEVudHJ5UmVnaXN0cnkge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgQnpIb21lRW50cnk+KCk7XG4gIHByaXZhdGUgaGlkZGVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cbiAgLyoqIOS4u+WKqOazqOWGjO+8iOmHjeWkjSBpZCDopobnm5bvvJtvd25lciDlj6/nlKjkuo7liIbnu4Qv5riF55CG77yJICovXG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmICghZW50cnk/LmlkIHx8ICFlbnRyeS5uYW1lKSByZXR1cm47XG4gICAgdGhpcy5lbnRyaWVzLnNldChlbnRyeS5pZCwge1xuICAgICAgaWNvbjogJ2JveCcsXG4gICAgICAuLi5lbnRyeSxcbiAgICAgIG93bmVyOiBlbnRyeS5vd25lciB8fCAnZXh0ZXJuYWwnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gIH1cblxuICB1bnJlZ2lzdGVyQnlPd25lcihvd25lcjogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBbaWQsIGVdIG9mIFsuLi50aGlzLmVudHJpZXNdKSB7XG4gICAgICBpZiAoZS5vd25lciA9PT0gb3duZXIpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgIH1cbiAgfVxuXG4gIGhhcyhpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5oYXMoaWQpO1xuICB9XG5cbiAgLyoqIOWFqOmDqOWFpeWPo++8iOaMiSBvcmRlciAvIOWQjeensOaOkuW6j++8jOmakOiXj+mhueS4jeWHuueOsO+8iSAqL1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIGNvbnN0IGFsbCA9IFsuLi50aGlzLmVudHJpZXMudmFsdWVzKCldLmZpbHRlcigoZSkgPT4gIXRoaXMuaGlkZGVuLmhhcyhlLmlkKSk7XG4gICAgYWxsLnNvcnQoKGEsIGIpID0+IHtcbiAgICAgIGNvbnN0IG9hID0gYS5vcmRlciA/PyA5OTk7XG4gICAgICBjb25zdCBvYiA9IGIub3JkZXIgPz8gOTk5O1xuICAgICAgaWYgKG9hICE9PSBvYikgcmV0dXJuIG9hIC0gb2I7XG4gICAgICByZXR1cm4gYS5uYW1lLmxvY2FsZUNvbXBhcmUoYi5uYW1lLCAnemgtSGFucy1DTicpO1xuICAgIH0pO1xuICAgIHJldHVybiBhbGw7XG4gIH1cblxuICAvKiog5ZCr6ZqQ6JeP6aG577yI6K6+572uL+euoeeQhueVjOmdoueUqO+8iSAqL1xuICBhbGwoKTogQnpIb21lRW50cnlbXSB7XG4gICAgcmV0dXJuIFsuLi50aGlzLmVudHJpZXMudmFsdWVzKCldO1xuICB9XG5cbiAgaXNIaWRkZW4oaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmhpZGRlbi5oYXMoaWQpO1xuICB9XG5cbiAgc2V0SGlkZGVuKGlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmIChoaWRkZW4pIHRoaXMuaGlkZGVuLmFkZChpZCk7XG4gICAgZWxzZSB0aGlzLmhpZGRlbi5kZWxldGUoaWQpO1xuICB9XG5cbiAgaGlkZGVuSWRzKCk6IHN0cmluZ1tdIHtcbiAgICByZXR1cm4gWy4uLnRoaXMuaGlkZGVuXTtcbiAgfVxuXG4gIHJlc3RvcmVIaWRkZW4oaWRzOiBzdHJpbmdbXSB8IHVuZGVmaW5lZCk6IHZvaWQge1xuICAgIHRoaXMuaGlkZGVuID0gbmV3IFNldChBcnJheS5pc0FycmF5KGlkcykgPyBpZHMubWFwKFN0cmluZykgOiBbXSk7XG4gIH1cblxuICAvKipcbiAgICog5LuOIE9ic2lkaWFuIOWRveS7pOihqOiHquWKqOaUtuWFpeWPo+OAglxuICAgKiDlj6rmlLbjgIzlt7Loo4Xmj5Lku7bjgI3ms6jlhoznmoTjgIzmiZPlvIDjgI3nsbvlkb3ku6TvvIjmoLjlv4Plkb3ku6TnmoTliY3nvIDkuI3lnKjmj5Lku7bmuIXljZXph4zvvIzlpKnnhLbmjpLpmaTvvInvvIxcbiAgICog5bey5rOo5YaM55qE5ZCMIGlkIOS4jeimhueblu+8iOWklumDqOazqOWGjOS8mOWFiO+8ieOAglxuICAgKi9cbiAgZGlzY292ZXIoYXBwOiB1bmtub3duKTogbnVtYmVyIHtcbiAgICBjb25zdCBhID0gYXBwIGFzIHtcbiAgICAgIGNvbW1hbmRzPzogeyBjb21tYW5kcz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgICBwbHVnaW5zPzogeyBtYW5pZmVzdHM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9O1xuICAgIH07XG4gICAgY29uc3QgY29tbWFuZHMgPSBhPy5jb21tYW5kcz8uY29tbWFuZHM7XG4gICAgY29uc3QgbWFuaWZlc3RzID0gYT8ucGx1Z2lucz8ubWFuaWZlc3RzID8/IHt9O1xuICAgIGNvbnN0IHBsdWdpbklkcyA9IG5ldyBTZXQoT2JqZWN0LmtleXMobWFuaWZlc3RzKSk7XG4gICAgaWYgKCFjb21tYW5kcyB8fCB0eXBlb2YgY29tbWFuZHMgIT09ICdvYmplY3QnKSByZXR1cm4gMDtcbiAgICBsZXQgYWRkZWQgPSAwO1xuICAgIGZvciAoY29uc3QgW2lkLCByYXddIG9mIE9iamVjdC5lbnRyaWVzKGNvbW1hbmRzKSkge1xuICAgICAgY29uc3QgY21kID0gcmF3IGFzIHsgbmFtZT86IHN0cmluZzsgaWNvbj86IHN0cmluZyB9IHwgbnVsbDtcbiAgICAgIGlmICghY21kIHx8IHR5cGVvZiBjbWQubmFtZSAhPT0gJ3N0cmluZycpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2VwID0gaWQuaW5kZXhPZignOicpO1xuICAgICAgaWYgKHNlcCA8PSAwKSBjb250aW51ZTsgLy8g5rKh5pyJ5o+S5Lu25YmN57yAID0g5qC45b+D5ZG95LukXG4gICAgICBjb25zdCBwcmVmaXggPSBpZC5zbGljZSgwLCBzZXApO1xuICAgICAgaWYgKCFwbHVnaW5JZHMuaGFzKHByZWZpeCkpIGNvbnRpbnVlO1xuICAgICAgaWYgKHByZWZpeCA9PT0gJ2J6LWhvbWUnKSBjb250aW51ZTsgLy8g5LiN5pS26Ieq5bexXG4gICAgICBjb25zdCBiYXJlID0gaWQuc2xpY2Uoc2VwICsgMSk7XG4gICAgICBpZiAoIWxvb2tzTGlrZUVudHJ5Q29tbWFuZChiYXJlKSkgY29udGludWU7XG4gICAgICBpZiAodGhpcy5lbnRyaWVzLmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgdGhpcy5yZWdpc3Rlcih7XG4gICAgICAgIGlkLFxuICAgICAgICBuYW1lOiBjbWQubmFtZSxcbiAgICAgICAgaWNvbjogY21kLmljb24gfHwgJ2JveCcsXG4gICAgICAgIGRlc2M6IGDmnaXoh6ogJHtwcmVmaXh9YCxcbiAgICAgICAgY29tbWFuZDogaWQsXG4gICAgICAgIG93bmVyOiBwcmVmaXgsXG4gICAgICAgIG9yZGVyOiAxMDAsXG4gICAgICB9KTtcbiAgICAgIGFkZGVkKys7XG4gICAgfVxuICAgIHJldHVybiBhZGRlZDtcbiAgfVxufVxuXG4vKiog5YWo5bGA5qGl77ya5YW25LuW5o+S5Lu25ZyoIG9ubG9hZCDph4zmi7/liLAgSG9tZSDmj5Lku7blrp7kvovlkI7nlKggKi9cbmV4cG9ydCBpbnRlcmZhY2UgQnpIb21lQnJpZGdlIHtcbiAgdmVyc2lvbjogMTtcbiAgcmVnaXN0ZXIoZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZDtcbiAgdW5yZWdpc3Rlck93bmVyKG93bmVyOiBzdHJpbmcpOiB2b2lkO1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W107XG4gIG9wZW4oKTogdm9pZDtcbn1cblxuZXhwb3J0IGNvbnN0IEJSSURHRV9LRVkgPSAnYnpIb21lJztcbiIsICIvKipcbiAqIOWFpeWPo+mdouadv++8mkhvbWUg5ZSv5LiA55qE5YaF5a655b2i5oCB4oCU4oCU5LiA5byg44CM5YWl5Y+j5riF5Y2V44CN44CCXG4gKlxuICog57uT5p6E77yaXG4gKiAgIOaoquadoO+8iOaLluWKqOaNouWBnOmdoOW9ouaAge+8iVxuICogICDlpLTooYzvvJrmoIfpopggKyDlhaXlj6PmlbAgKyDmkJzntKJcbiAqICAg5Li75L2T77ya5YWl5Y+j5Y2h77yI5Zu+5qCHIC8g5ZCN56ewIC8g5Ymv6aKY77yJ77yM56qE5a655Zmo6Ieq5Yqo5Y2V5YiXXG4gKiAgIOiEmuazqO+8mumaj+W9k+WJjeW9ouaAgeaUueaWh+ahiFxuICpcbiAqIOmdouadv+S4jee7keWumuaVsOaNru+8muWFpeWPo+eUsSBFbnRyeVJlZ2lzdHJ5IOS+m+e7me+8jOeCueWHu+WKqOS9nOeUseWuv+S4u+azqOWFpeOAglxuICovXG5pbXBvcnQgeyBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsQXBpIHtcbiAgZW50cmllcygpOiBCekhvbWVFbnRyeVtdO1xuICBydW4oZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbn1cblxuZXhwb3J0IGNsYXNzIFBhbmVsIHtcbiAgcm9vdDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhcGk6IFBhbmVsQXBpO1xuICBwcml2YXRlIHF1ZXJ5ID0gJyc7XG4gIHByaXZhdGUgaG9zdExhYmVsID0gJ+iHqueUsea1rueqlyc7XG5cbiAgY29uc3RydWN0b3IoYXBpOiBQYW5lbEFwaSkge1xuICAgIHRoaXMuYXBpID0gYXBpO1xuICB9XG5cbiAgLyoqIOW7uuague+8iOW5guetie+8ie+8m+i/lOWbnuWGheWuueaguSAqL1xuICBlbnN1cmUoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnJvb3Q/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5yb290O1xuICAgIGNvbnN0IHJvb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByb290LmNsYXNzTmFtZSA9ICdiei1ob21lLWhvc3QnO1xuICAgIHJvb3QuaW5uZXJIVE1MID0gdGhpcy5mcmFtZUh0bWwoKTtcbiAgICB0aGlzLnJvb3QgPSByb290O1xuICAgIHRoaXMuYmluZChyb290KTtcbiAgICB0aGlzLnJlbmRlcigpO1xuICAgIHJldHVybiByb290O1xuICB9XG5cbiAgLyoqIOW3suW7uuWlveeahOague+8iOWPr+iDveS4jeWcqCBET00g6YeM77yJICovXG4gIGdldCgpOiBIVE1MRWxlbWVudCB8IG51bGwge1xuICAgIHJldHVybiB0aGlzLnJvb3Q7XG4gIH1cblxuICBkZXN0cm95KCk6IHZvaWQge1xuICAgIHRoaXMucm9vdD8ucmVtb3ZlKCk7XG4gICAgdGhpcy5yb290ID0gbnVsbDtcbiAgfVxuXG4gIHNldEhvc3RMYWJlbChsYWJlbDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5ob3N0TGFiZWwgPSBsYWJlbDtcbiAgICBjb25zdCBlbCA9IHRoaXMucm9vdD8ucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iei1ob21lLWZvb3QnKTtcbiAgICBpZiAoZWwpIGVsLnRleHRDb250ZW50ID0gdGhpcy5mb290VGV4dCgpO1xuICB9XG5cbiAgLyoqIOmHjeaWsOa4suafk++8iOazqOWGjOihqOWPmOWMliAvIOaQnOe0oiAvIOaYvuekuuaXtu+8iSAqL1xuICByZW5kZXIoKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucm9vdDtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBncmlkID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtZ3JpZCcpO1xuICAgIGNvbnN0IGNvdW50ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtY291bnQnKTtcbiAgICBpZiAoIWdyaWQpIHJldHVybjtcbiAgICBjb25zdCBhbGwgPSB0aGlzLmFwaS5lbnRyaWVzKCk7XG4gICAgY29uc3QgcSA9IHRoaXMucXVlcnkudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3Qgc2hvd24gPSBxXG4gICAgICA/IGFsbC5maWx0ZXIoKGUpID0+IGUubmFtZS50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEpIHx8IChlLmRlc2MgfHwgJycpLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkpXG4gICAgICA6IGFsbDtcbiAgICBpZiAoY291bnQpIHtcbiAgICAgIGNvdW50LnRleHRDb250ZW50ID0gcSA/IGAke3Nob3duLmxlbmd0aH0vJHthbGwubGVuZ3RofWAgOiBTdHJpbmcoYWxsLmxlbmd0aCk7XG4gICAgfVxuICAgIGlmICghc2hvd24ubGVuZ3RoKSB7XG4gICAgICBncmlkLmlubmVySFRNTCA9IHRoaXMuZW1wdHlIdG1sKHEsIGFsbC5sZW5ndGgpO1xuICAgICAgY29uc3QgZW1wdHkgPSBncmlkLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1lbXB0eScpO1xuICAgICAgaWYgKGVtcHR5KSBzZXRJY29uKGVtcHR5LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVtcHR5LWljJykgYXMgSFRNTEVsZW1lbnQsIHEgPyAnc2VhcmNoLXgnIDogJ2luYm94Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGdyaWQuaW5uZXJIVE1MID0gc2hvd24ubWFwKChlKSA9PiB0aGlzLmVudHJ5SHRtbChlKSkuam9pbignJyk7XG4gICAgZm9yIChjb25zdCBidG4gb2YgQXJyYXkuZnJvbShncmlkLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1lbnRyeScpKSkge1xuICAgICAgY29uc3QgaWQgPSBidG4uZGF0YXNldC5lbnRyeUlkIHx8ICcnO1xuICAgICAgY29uc3QgZW50cnkgPSBhbGwuZmluZCgoZSkgPT4gZS5pZCA9PT0gaWQpO1xuICAgICAgaWYgKGVudHJ5KSBzZXRJY29uKGJ0bi5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lbnRyeS1pYycpIGFzIEhUTUxFbGVtZW50LCBlbnRyeS5pY29uIHx8ICdib3gnKTtcbiAgICB9XG4gIH1cblxuICBmb2N1c1NlYXJjaCgpOiB2b2lkIHtcbiAgICB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJy5iei1ob21lLXNlYXJjaC1pbnB1dCcpPy5mb2N1cygpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhoXpg6ggLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgZnJhbWVIdG1sKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLXBhbmVsXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLWdyaXBcIiByb2xlPVwiYnV0dG9uXCIgYXJpYS1sYWJlbD1cIuaLluWKqOWIh+aNouWBnOmdoOW9ouaAgVwiIHRpdGxlPVwi5ouW5Yqo77ya5L6n5qCPIC8g5qCH562+6aG1IC8g5rWu56qXIC8g5bqV5qCPIC8g54G15Yqo5bKbXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiei1ob21lLWdyaXAtYmFyXCI+PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGhlYWRlciBjbGFzcz1cImJ6LWhvbWUtaGVhZFwiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnotaG9tZS10aXRsZVwiPuWFpeWPozwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtY291bnRcIj4wPC9zcGFuPlxuICAgICAgICAgIDxsYWJlbCBjbGFzcz1cImJ6LWhvbWUtc2VhcmNoXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtc2VhcmNoLWljXCI+PC9zcGFuPlxuICAgICAgICAgICAgPGlucHV0IGNsYXNzPVwiYnotaG9tZS1zZWFyY2gtaW5wdXRcIiB0eXBlPVwic2VhcmNoXCIgcGxhY2Vob2xkZXI9XCLmkJzntKLlhaXlj6NcIiBhcmlhLWxhYmVsPVwi5pCc57Si5YWl5Y+jXCIgc3BlbGxjaGVjaz1cImZhbHNlXCIgLz5cbiAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnotaG9tZS1jbG9zZVwiIGRhdGEtaG9tZS1jbG9zZSBhcmlhLWxhYmVsPVwi5YWz6ZetXCIgdGl0bGU9XCLlhbPpl61cIj48L2J1dHRvbj5cbiAgICAgICAgPC9oZWFkZXI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLWJvZHlcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnotaG9tZS1ncmlkXCIgcm9sZT1cImxpc3RcIj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxmb290ZXIgY2xhc3M9XCJiei1ob21lLWZvb3RcIj4ke3RoaXMuZm9vdFRleHQoKX08L2Zvb3Rlcj5cbiAgICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIGZvb3RUZXh0KCk6IHN0cmluZyB7XG4gICAgY29uc3QgbmFycm93ID0gdHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiYgd2luZG93Lm1hdGNoTWVkaWE/LignKG1heC13aWR0aDogNzY4cHgpJykubWF0Y2hlcztcbiAgICByZXR1cm4gbmFycm93ID8gYOW9k+WJje+8miR7dGhpcy5ob3N0TGFiZWx9YCA6IGDlvZPliY3vvJoke3RoaXMuaG9zdExhYmVsfSDCtyDmi5bkvY/pobbpg6jmqKrmnaDlj6/mjaLkvY3nva5gO1xuICB9XG5cbiAgcHJpdmF0ZSBlbnRyeUh0bWwoZTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICAgIHJldHVybiBgXG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6LWhvbWUtZW50cnlcIiByb2xlPVwibGlzdGl0ZW1cIiBkYXRhLWVudHJ5LWlkPVwiJHtlc2NhcGVBdHRyKGUuaWQpfVwiIHRpdGxlPVwiJHtlc2NhcGVBdHRyKGUuZGVzYyB8fCBlLm5hbWUpfVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtZW50cnktaWNcIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnotaG9tZS1lbnRyeS1tYWluXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJiei1ob21lLWVudHJ5LW5hbWVcIj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+XG4gICAgICAgICAgJHtlLmRlc2MgPyBgPHNwYW4gY2xhc3M9XCJiei1ob21lLWVudHJ5LWRlc2NcIj4ke2VzY2FwZUh0bWwoZS5kZXNjKX08L3NwYW4+YCA6ICcnfVxuICAgICAgICA8L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnotaG9tZS1lbnRyeS1nb1wiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPuKGlzwvc3Bhbj5cbiAgICAgIDwvYnV0dG9uPmA7XG4gIH1cblxuICBwcml2YXRlIGVtcHR5SHRtbChxOiBzdHJpbmcsIHRvdGFsOiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGlmICh0b3RhbCA+IDAgJiYgcSkge1xuICAgICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnotaG9tZS1lbXB0eVwiPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1lbXB0eS1pY1wiPjwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtZW1wdHktdFwiPuayoeacieWMuemFjeOAjCR7ZXNjYXBlSHRtbChxKX3jgI3nmoTlhaXlj6M8L3NwYW4+PC9kaXY+YDtcbiAgICB9XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnotaG9tZS1lbXB0eVwiPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiei1ob21lLWVtcHR5LWljXCI+PC9zcGFuPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiei1ob21lLWVtcHR5LXRcIj7ov5jmsqHmnInlhaXlj6M8L3NwYW4+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtZW1wdHktZFwiPuWFtuS7luaPkuS7tuWPr+eUqCA8Y29kZT53aW5kb3cuYnpIb21lLnJlZ2lzdGVyKHsgaWQsIG5hbWUsIGljb24sIGNvbW1hbmQgfSk8L2NvZGU+IOazqOWGjO+8m+ijheS6hiBieiDkvJroh6rliqjmlLblroPnmoTln5/lhaXlj6PjgII8L3NwYW4+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgYmluZChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGhlYWQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1zZWFyY2gtaWMnKTtcbiAgICBpZiAoaGVhZCkgc2V0SWNvbihoZWFkLCAnc2VhcmNoJyk7XG4gICAgY29uc3QgY2xvc2VCdG4gPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1jbG9zZScpO1xuICAgIGlmIChjbG9zZUJ0bikgc2V0SWNvbihjbG9zZUJ0biwgJ3gnKTtcbiAgICBjb25zdCBpbnB1dCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignLmJ6LWhvbWUtc2VhcmNoLWlucHV0Jyk7XG4gICAgaW5wdXQ/LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgdGhpcy5xdWVyeSA9IGlucHV0LnZhbHVlO1xuICAgICAgdGhpcy5yZW5kZXIoKTtcbiAgICB9KTtcbiAgICBpbnB1dD8uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIGlucHV0LnZhbHVlID0gJyc7XG4gICAgICAgIHRoaXMucXVlcnkgPSAnJztcbiAgICAgICAgdGhpcy5yZW5kZXIoKTtcbiAgICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgIGNvbnN0IGZpcnN0ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtZW50cnknKTtcbiAgICAgICAgaWYgKGZpcnN0KSBmaXJzdC5jbGljaygpO1xuICAgICAgfVxuICAgIH0pO1xuICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgY29uc3QgYnRuID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0KCcuYnotaG9tZS1lbnRyeScpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmICghYnRuKSByZXR1cm47XG4gICAgICBjb25zdCBpZCA9IGJ0bi5kYXRhc2V0LmVudHJ5SWQgfHwgJyc7XG4gICAgICBjb25zdCBlbnRyeSA9IHRoaXMuYXBpLmVudHJpZXMoKS5maW5kKCh4KSA9PiB4LmlkID09PSBpZCk7XG4gICAgICBpZiAoZW50cnkpIHRoaXMuYXBpLnJ1bihlbnRyeSk7XG4gICAgfSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gZXNjYXBlSHRtbChzOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gU3RyaW5nKHMpXG4gICAgLnJlcGxhY2UoLyYvZywgJyZhbXA7JylcbiAgICAucmVwbGFjZSgvPC9nLCAnJmx0OycpXG4gICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxuICAgIC5yZXBsYWNlKC9cIi9nLCAnJnF1b3Q7JylcbiAgICAucmVwbGFjZSgvJy9nLCAnJiMzOTsnKTtcbn1cblxuZnVuY3Rpb24gZXNjYXBlQXR0cihzOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gZXNjYXBlSHRtbChzKTtcbn1cbiIsICIvKipcbiAqIOWuv+S4u+euoeeQhuWZqO+8muaKiuWQjOS4gOS7veWFpeWPo+mdouadv++8iC5iei1ob21lLWhvc3TvvInlgZzpnaDliLAgT2JzaWRpYW4g5ZCE5aSE44CCXG4gKlxuICog5b2i5oCB77yaXG4gKiAgLSBmbG9hdCAgICAgIOiHqueUsea1rueql++8iOWPr+aLluWKqOOAgeWPr+e8qeaUvuOAgeS9jee9ruiusOW/hu+8iVxuICogIC0gbGVmdC9yaWdodCDljp/nlJ/kvqfovrnmoI/pobXvvIhJdGVtVmlldyBsZWFm77yM5Y+v6KKr5Y6f55Sf5ouW5Ye65p2l77yJXG4gKiAgLSB0YWIgICAgICAgIOWOn+eUn+agh+etvumhte+8iEl0ZW1WaWV3IGxlYWbvvIlcbiAqICAtIGRvY2sgICAgICAg5bqV6YOo5bel5YW35p2h77yIbWFjT1MgRG9jayDlvI/vvIlcbiAqICAtIGlzbGFuZCAgICAg6aG26YOo54G15Yqo5bKbXG4gKiAgLSBlZGdlLWxlZnQgLyBlZGdlLXJpZ2h0ICDkvqfmoI/lhbPpl63ml7bnmoTotLTovrnoh6rliqjmmL7pmpBcbiAqICAtIHJpYmJvbiAgICAg5bem5L6n5Zu+5qCH5Yy6XG4gKiAgLSBzdGF0dXMgICAgIOeKtuaAgeagj1xuICogIC0gaGVhZGVyICAgICDmoIfnrb7pobXlj7PkuIrop5Lmk43kvZzlm77moIfljLpcbiAqXG4gKiDmi5bliqjlhaXlj6PmmK/pnaLmnb/pobbpg6jnmoTmqKrmnaDvvIguYnotaG9tZS1ncmlw77yJ77ya5ouW5Yqo5pe26YCQ5Yy66auY5Lqu77yM5p2+5omL5bCx5pCs5a6277ybXG4gKiDmkKzlrrblj6rnp7vliqjlkIzkuIDkuKogRE9NIOiKgueCue+8jOS4jemHjeW7uuWGheWuueOAglxuICovXG5pbXBvcnQgdHlwZSB7IFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBOb3RpY2UsIHNldEljb24gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IEJ6SG9tZUVudHJ5IH0gZnJvbSAnLi4vcmVnaXN0cnknO1xuaW1wb3J0IHR5cGUgeyBQYW5lbCB9IGZyb20gJy4uL3BhbmVsJztcbmltcG9ydCB7IEhPTUVfVklFV19UWVBFLCBIb21lVmlldyB9IGZyb20gJy4vdmlldyc7XG5cbmV4cG9ydCB0eXBlIEhvc3RLaW5kID1cbiAgfCAnZmxvYXQnIHwgJ2xlZnQnIHwgJ3JpZ2h0JyB8ICd0YWInXG4gIHwgJ2RvY2snIHwgJ2lzbGFuZCcgfCAnZWRnZS1sZWZ0JyB8ICdlZGdlLXJpZ2h0J1xuICB8ICdyaWJib24nIHwgJ3N0YXR1cycgfCAnaGVhZGVyJztcblxuY29uc3QgS0lORF9OQU1FOiBSZWNvcmQ8SG9zdEtpbmQsIHN0cmluZz4gPSB7XG4gIGZsb2F0OiAn6Ieq55Sx5rWu56qXJyxcbiAgbGVmdDogJ+W3puS+p+i+ueagjycsXG4gIHJpZ2h0OiAn5Y+z5L6n6L655qCPJyxcbiAgdGFiOiAn5qCH562+6aG1JyxcbiAgZG9jazogJ+W6lemDqOW3peWFt+adoScsXG4gIGlzbGFuZDogJ+mhtumDqOeBteWKqOWymycsXG4gICdlZGdlLWxlZnQnOiAn5bem5L6n6LS06L65JyxcbiAgJ2VkZ2UtcmlnaHQnOiAn5Y+z5L6n6LS06L65JyxcbiAgcmliYm9uOiAn5bem5L6n5Zu+5qCH5Yy6JyxcbiAgc3RhdHVzOiAn54q25oCB5qCPJyxcbiAgaGVhZGVyOiAn5Y+z5LiK6KeS5Zu+5qCH5Yy6Jyxcbn07XG5cbmludGVyZmFjZSBIb3N0RGF0YSB7XG4gIGtpbmQ/OiBIb3N0S2luZDtcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xufVxuXG5pbnRlcmZhY2UgRHJvcFpvbmUge1xuICBraW5kOiBIb3N0S2luZDtcbiAgcmVjdD86IERPTVJlY3Q7XG59XG5cbmV4cG9ydCBjbGFzcyBIb3N0TWFuYWdlciB7XG4gIGtpbmQ6IEhvc3RLaW5kID0gJ2Zsb2F0JztcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwYW5lbDogUGFuZWw7XG4gIHByaXZhdGUgZmxvYXRQb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0TGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2hlbGY6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZ2hvc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZzoge1xuICAgIHBvaW50ZXJJZDogbnVtYmVyO1xuICAgIHN0YXJ0WDogbnVtYmVyO1xuICAgIHN0YXJ0WTogbnVtYmVyO1xuICAgIG9yaWdpbjogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9O1xuICAgIG1vdmVkOiBib29sZWFuO1xuICAgIGZyb21GbG9hdDogYm9vbGVhbjtcbiAgICByb290OiBIVE1MRWxlbWVudDtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZG9ja0VsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGlzbGFuZEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVkZ2VFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlZGdlQ2xvc2VUaW1lciA9IDA7XG4gIHByaXZhdGUgcmliYm9uRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGVhZGVyVmlld3MgPSBuZXcgU2V0PHVua25vd24+KCk7XG4gIHByaXZhdGUgaGVhZGVyQWN0aW9uczogSFRNTEVsZW1lbnRbXSA9IFtdO1xuICBwcml2YXRlIHNhdmVUaW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZXNjSGFuZGxlcjogKChlOiBLZXlib2FyZEV2ZW50KSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKHBsdWdpbjogQnpIb21lUGx1Z2luLCBwYW5lbDogUGFuZWwpIHtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgICB0aGlzLnBhbmVsID0gcGFuZWw7XG4gIH1cblxuICBwcml2YXRlIGdldCBhcHAoKTogYW55IHtcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4uYXBwO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g55Sf5ZG95ZGo5pyfID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqIOWQr+WKqOaBouWkje+8muWPquaMguW4uOmpu+W9ouaAge+8iGRvY2sgLyBpc2xhbmQgLyBlZGdlIC8g5Zu+5qCH5YWl5Y+j77yJ77yM5YaF5a655LiN6Ieq5Yqo5omT5byAICovXG4gIGFzeW5jIHJlc3RvcmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IHRoaXMucGx1Z2luLmdldERhdGEoKSBhcyBIb3N0RGF0YTtcbiAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH07XG4gICAgfVxuICAgIGNvbnN0IGtpbmQgPSBkYXRhPy5raW5kIGFzIEhvc3RLaW5kIHwgdW5kZWZpbmVkO1xuICAgIGlmICgha2luZCkgcmV0dXJuO1xuICAgIHRoaXMua2luZCA9IGtpbmQ7XG4gICAgaWYgKGtpbmQgPT09ICdkb2NrJykgdGhpcy5tb3VudERvY2soKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaXNsYW5kJykgdGhpcy5tb3VudElzbGFuZCgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLWxlZnQnKSB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlZGdlLXJpZ2h0JykgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3JpYmJvbicpIHRoaXMubW91bnRSaWJib25FbnRyeSgpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXMnKSB0aGlzLm1vdW50U3RhdHVzRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnaGVhZGVyJykgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG4gIH1cblxuICAvKiog5ZG95Luk5YWl5Y+j77ya5oyJ5LiK5qyh5b2i5oCB5omT5byA77yb5bey5pi+56S65bCx5pS26LW3ICovXG4gIG9wZW4oKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKHJvb3QgJiYgdGhpcy5pc1Zpc2libGUoKSAmJiB0aGlzLm93bmVyT2Yocm9vdCkgIT09IG51bGwpIHtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3dpdGNoICh0aGlzLmtpbmQpIHtcbiAgICAgIGNhc2UgJ2xlZnQnOlxuICAgICAgY2FzZSAncmlnaHQnOlxuICAgICAgICB2b2lkIHRoaXMub3BlblNpZGUodGhpcy5raW5kKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgY2FzZSAndGFiJzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5UYWIoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgY2FzZSAnZWRnZS1sZWZ0JzpcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxuICAgICAgICB0aGlzLm9wZW5FZGdlKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2RvY2snOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXMnOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBpc1Zpc2libGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIgJiYgcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSB7XG4gICAgICByZXR1cm4gdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgIT09ICdub25lJztcbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmta7nqpcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBzaG93RmxvYXQoKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2RvY2snLCAnaXNsYW5kJywgJ2VkZ2UnKTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGNvbnN0IGxheWVyID0gdGhpcy5lbnN1cmVGbG9hdExheWVyKCk7XG4gICAgbGF5ZXIuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgbGF5ZXIuc3R5bGUuZGlzcGxheSA9ICcnO1xuICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1mbG9hdCcpO1xuICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1lbWJlZGRlZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICBpZiAodGhpcy5mbG9hdFBvcykgdGhpcy5hcHBseUZsb2F0UG9zKHJvb3QsIHRoaXMuZmxvYXRQb3MpO1xuICAgIGVsc2Uge1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICB9XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0TGFiZWwoS0lORF9OQU1FLmZsb2F0KTtcbiAgICB0aGlzLmtpbmQgPSAnZmxvYXQnO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGlkZUZsb2F0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIpIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIHRoaXMucmVtb3ZlRXNjKCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZUZsb2F0TGF5ZXIoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXI/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5mbG9hdExheWVyO1xuICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZmxvYXQtbGF5ZXInO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xuICAgIHRoaXMuZmxvYXRMYXllciA9IGxheWVyO1xuICAgIHJldHVybiBsYXllcjtcbiAgfVxuXG4gIHByaXZhdGUgYXBwbHlGbG9hdFBvcyhyb290OiBIVE1MRWxlbWVudCwgcG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9IGAke01hdGgucm91bmQocG9zLngpfXB4YDtcbiAgICByb290LnN0eWxlLnRvcCA9IGAke01hdGgucm91bmQocG9zLnkpfXB4YDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWOn+eUn+S+p+agjyAvIOagh+etvumhtSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIGFzeW5jIG9wZW5TaWRlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZG9jaycsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgY29uc3QgbGVhZiA9IGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZihIT01FX1ZJRVdfVFlQRSwgc2lkZSwge1xuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgcmV2ZWFsOiB0cnVlLFxuICAgIH0pO1xuICAgIGF3YWl0IHRoaXMuZW5zdXJlVmlldyhsZWFmKTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpIHRoaXMuYXR0YWNoVG9WaWV3KGxlYWYudmlldyk7XG4gICAgdGhpcy5raW5kID0gc2lkZTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5UYWIoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2RvY2snLCAnaXNsYW5kJywgJ2VkZ2UnKTtcbiAgICAvLyDlj6rlpI3nlKjkuLvljLrln5/nmoTpppbpobXmoIfnrb7vvJvkvqfmoI/ph4zpgqPku73kuI3nrpfvvIjlkKbliJnjgIzmi5bliLDmoIfnrb7moI/jgI3kvJrmiorpnaLmnb/nlZnlnKjkvqfmoI/vvIlcbiAgICBjb25zdCBleGlzdGluZyA9ICh0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKEhPTUVfVklFV19UWVBFKSBhcyBXb3Jrc3BhY2VMZWFmW10pXG4gICAgICAuZmluZCgobCkgPT4gdGhpcy5zaWRlT2YobCkgPT09IG51bGwpO1xuICAgIGNvbnN0IGxlYWY6IFdvcmtzcGFjZUxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKGV4aXN0aW5nKSB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihleGlzdGluZyk7XG4gICAgZWxzZSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IEhPTUVfVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgdGhpcy5lbnN1cmVWaWV3KGxlYWYpO1xuICAgIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykgdGhpcy5hdHRhY2hUb1ZpZXcobGVhZi52aWV3KTtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcyhsZWFmKTtcbiAgICB0aGlzLmtpbmQgPSAndGFiJztcbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUUudGFiKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IEhPTUVfVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOinhuWbvuaJk+W8gO+8mumdouadv+agueaQrOi/m+inhuWbvuWuueWZqCAqL1xuICBhdHRhY2hUb1ZpZXcodmlldzogSG9tZVZpZXcpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSB2aWV3LmNvbnRlbnRFbCkgdmlldy5jb250ZW50RWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICBjb25zdCBsZWFmID0gKHZpZXcgYXMgdW5rbm93biBhcyB7IGxlYWY/OiBXb3Jrc3BhY2VMZWFmIH0pLmxlYWY7XG4gICAgdGhpcy5raW5kID0gbGVhZiA/ICh0aGlzLnNpZGVPZihsZWFmKSA/PyAndGFiJykgOiAndGFiJztcbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUVbdGhpcy5raW5kXSk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qKiDop4blm77lhbPpl63vvIjnlKjmiLfngrkgw5cgLyDmj5Lku7bljbjovb3vvInvvJrpnaLmnb/moLnlhYjlr4TlrZjvvIzkuI3plIDmr4EgKi9cbiAgZGV0YWNoRnJvbVZpZXcodmlldzogSG9tZVZpZXcpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAocm9vdCAmJiB2aWV3LmNvbnRlbnRFbC5jb250YWlucyhyb290KSkgdGhpcy5oaWRlUGFuZWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2lkZU9mKGxlYWY6IFdvcmtzcGFjZUxlYWYpOiAnbGVmdCcgfCAncmlnaHQnIHwgbnVsbCB7XG4gICAgY29uc3QgZWwgPSAobGVhZiBhcyB1bmtub3duIGFzIHsgY29udGFpbmVyRWw/OiBIVE1MRWxlbWVudCB9KS5jb250YWluZXJFbDtcbiAgICBpZiAoZWw/LmNsb3Nlc3QoJy53b3Jrc3BhY2Utc3BsaXQubW9kLWxlZnQtc3BsaXQnKSkgcmV0dXJuICdsZWZ0JztcbiAgICBpZiAoZWw/LmNsb3Nlc3QoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJpZ2h0LXNwbGl0JykpIHJldHVybiAncmlnaHQnO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5bqV6YOoIERvY2sgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBtb3VudERvY2soKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1cycsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKHRoaXMuZG9ja0VsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGRvY2sgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBkb2NrLmNsYXNzTmFtZSA9ICdiei1ob21lLWRvY2snO1xuICAgIGNvbnN0IGl0ZW1zID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgaXRlbXMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZG9jay1pdGVtcyc7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMucGx1Z2luLnJlZ2lzdHJ5Lmxpc3QoKS5zbGljZSgwLCAxMikpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnYnotaG9tZS1kb2NrLWl0ZW0nO1xuICAgICAgYnRuLnRpdGxlID0gZS5uYW1lO1xuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGUubmFtZSk7XG4gICAgICBjb25zdCBpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIGljLmNsYXNzTmFtZSA9ICdiei1ob21lLWRvY2staWMnO1xuICAgICAgc2V0SWNvbihpYywgZS5pY29uIHx8ICdib3gnKTtcbiAgICAgIGJ0bi5hcHBlbmRDaGlsZChpYyk7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgICAgZXYuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgIHRoaXMucnVuRW50cnkoZSk7XG4gICAgICB9KTtcbiAgICAgIGl0ZW1zLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuICAgIGNvbnN0IGhvbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBob21lLnR5cGUgPSAnYnV0dG9uJztcbiAgICBob21lLmNsYXNzTmFtZSA9ICdiei1ob21lLWRvY2staXRlbSBiei1ob21lLWRvY2staXRlbS0taG9tZSc7XG4gICAgaG9tZS50aXRsZSA9ICflhaXlj6MnO1xuICAgIGhvbWUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGNvbnN0IGhpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBoaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZG9jay1pYyc7XG4gICAgc2V0SWNvbihoaWMsICdsYXlvdXQtZ3JpZCcpO1xuICAgIGhvbWUuYXBwZW5kQ2hpbGQoaGljKTtcbiAgICBob21lLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XG4gICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfSk7XG4gICAgZG9jay5hcHBlbmQoaXRlbXMsIGhvbWUpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZG9jayk7XG4gICAgdGhpcy5kb2NrRWwgPSBkb2NrO1xuICAgIHRoaXMua2luZCA9ICdkb2NrJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmhtumDqOeBteWKqOWymyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2RvY2snLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAodGhpcy5pc2xhbmRFbD8uaXNDb25uZWN0ZWQpIHJldHVybjtcbiAgICBjb25zdCBpc2xhbmQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBpc2xhbmQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kJztcbiAgICBpc2xhbmQudGl0bGUgPSAn5YWl5Y+jJztcbiAgICBpc2xhbmQuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2J1dHRvbicpO1xuICAgIGlzbGFuZC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XG4gICAgY29uc3QgZG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGRvdC5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtZG90JztcbiAgICBjb25zdCB0aW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHRpbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLXRpbWUnO1xuICAgIGNvbnN0IG5vdyA9IG5ldyBEYXRlKCk7XG4gICAgdGltZS50ZXh0Q29udGVudCA9IGAke1N0cmluZyhub3cuZ2V0SG91cnMoKSkucGFkU3RhcnQoMiwgJzAnKX06JHtTdHJpbmcobm93LmdldE1pbnV0ZXMoKSkucGFkU3RhcnQoMiwgJzAnKX1gO1xuICAgIGNvbnN0IHN1YiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBzdWIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaXNsYW5kLXN1Yic7XG4gICAgc3ViLnRleHRDb250ZW50ID0gYCR7dGhpcy5wbHVnaW4ucmVnaXN0cnkubGlzdCgpLmxlbmd0aH0g5Liq5YWl5Y+jYDtcbiAgICBpc2xhbmQuYXBwZW5kKGRvdCwgdGltZSwgc3ViKTtcbiAgICBpc2xhbmQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNob3dGbG9hdCgpKTtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGlzbGFuZCk7XG4gICAgdGhpcy5pc2xhbmRFbCA9IGlzbGFuZDtcbiAgICB0aGlzLmtpbmQgPSAnaXNsYW5kJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi0tOi+ueiHquWKqOaYvumakCA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50RWRnZShzaWRlOiAnbGVmdCcgfCAncmlnaHQnKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZG9jaycsICdpc2xhbmQnLCAncmliYm9uJywgJ3N0YXR1cycsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIGlmICh0aGlzLmVkZ2VFbD8uaXNDb25uZWN0ZWQpIHtcbiAgICAgIGlmICh0aGlzLmtpbmQgPT09IGBlZGdlLSR7c2lkZX1gKSByZXR1cm47XG4gICAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZWRnZScpO1xuICAgIH1cbiAgICBjb25zdCBlZGdlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZWRnZS5jbGFzc05hbWUgPSBgYnotaG9tZS1lZGdlIGJ6LWhvbWUtZWRnZS0tJHtzaWRlfWA7XG4gICAgY29uc3QgcmFpbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJhaWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1yYWlsJztcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgncm9sZScsICdidXR0b24nKTtcbiAgICByYWlsLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcbiAgICByYWlsLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgY29uc3QgcGFuZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBwYW5lbC5jbGFzc05hbWUgPSAnYnotaG9tZS1lZGdlLXBhbmVsJztcbiAgICBlZGdlLmFwcGVuZChyYWlsLCBwYW5lbCk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlZGdlKTtcbiAgICB0aGlzLmVkZ2VFbCA9IGVkZ2U7XG5cbiAgICBjb25zdCBvcGVuID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIGlmIChlZGdlLmNsYXNzTGlzdC5jb250YWlucygnYnotaG9tZS1lZGdlLS1vcGVuJykpIHJldHVybjtcbiAgICAgIGVkZ2UuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XG4gICAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1ob3N0LS1lZGdlJyk7XG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tZmxvYXQnLCAnYnotaG9tZS1ob3N0LS1wb3NpdGlvbmVkJyk7XG4gICAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gJyc7XG4gICAgICBwYW5lbC5hcHBlbmRDaGlsZChyb290KTtcbiAgICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgICAgdGhpcy5pbnN0YWxsRXNjKCk7XG4gICAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChzaWRlID09PSAnbGVmdCcgPyBLSU5EX05BTUVbJ2VkZ2UtbGVmdCddIDogS0lORF9OQU1FWydlZGdlLXJpZ2h0J10pO1xuICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB9O1xuICAgIGNvbnN0IHNjaGVkdWxlQ2xvc2UgPSAoKTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpO1xuICAgICAgdGhpcy5lZGdlQ2xvc2VUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IGVkZ2UuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1lZGdlLS1vcGVuJyksIDYyMCk7XG4gICAgfTtcbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBvcGVuKTtcbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgb3Blbik7XG4gICAgcGFuZWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VlbnRlcicsICgpID0+IHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5lZGdlQ2xvc2VUaW1lcikpO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcbiAgICBlZGdlLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBzY2hlZHVsZUNsb3NlKTtcbiAgICB0aGlzLmtpbmQgPSBgZWRnZS0ke3NpZGV9YDtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlbkVkZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWRnZSA9IHRoaXMuZWRnZUVsO1xuICAgIGlmICghZWRnZSkgcmV0dXJuO1xuICAgIGVkZ2UuY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1lZGdlLS1vcGVuJyk7XG4gICAgY29uc3QgcGFuZWwgPSBlZGdlLnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVkZ2UtcGFuZWwnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKCFwYW5lbCkgcmV0dXJuO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmVuc3VyZSgpO1xuICAgIGlmIChyb290LnBhcmVudEVsZW1lbnQgIT09IHBhbmVsKSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgICAgcGFuZWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgfVxuICAgIHRoaXMuaW5zdGFsbEdyaXAocm9vdCk7XG4gICAgdGhpcy5wYW5lbC5zZXRIb3N0TGFiZWwodGhpcy5raW5kID09PSAnZWRnZS1yaWdodCcgPyBLSU5EX05BTUVbJ2VkZ2UtcmlnaHQnXSA6IEtJTkRfTkFNRVsnZWRnZS1sZWZ0J10pO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlm77moIflhaXlj6PvvIhyaWJib24gLyDnirbmgIHmoI8gLyDlj7PkuIrop5LvvIkgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBtb3VudFJpYmJvbkVudHJ5KCk6IHZvaWQge1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2RvY2snLCAnaXNsYW5kJywgJ2VkZ2UnLCAnc3RhdHVzJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMucmliYm9uRWwpIHtcbiAgICAgIHRoaXMucmliYm9uRWwgPSB0aGlzLnBsdWdpbi5hZGRSaWJib25JY29uKCdsYXlvdXQtZ3JpZCcsICflhaXlj6MnLCAoKSA9PiB0aGlzLnNob3dGbG9hdCgpKTtcbiAgICB9XG4gICAgdGhpcy5raW5kID0gJ3JpYmJvbic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBtb3VudFN0YXR1c0VudHJ5KCk6IHZvaWQge1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2RvY2snLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMuc3RhdHVzRWwpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5wbHVnaW4uYWRkU3RhdHVzQmFySXRlbSgpO1xuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzJyk7XG4gICAgICBlbC5zZXRUZXh0KCflhaXlj6MnKTtcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgICAgdGhpcy5zdGF0dXNFbCA9IGVsO1xuICAgIH1cbiAgICB0aGlzLmtpbmQgPSAnc3RhdHVzJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIG1vdW50SGVhZGVyRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnZG9jaycsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIHRoaXMuaW5zdGFsbEhlYWRlckFjdGlvbigpO1xuICAgIHRoaXMua2luZCA9ICdoZWFkZXInO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyoqIOWcqOW9k+WJjea/gOa0u+inhuWbvueahOWPs+S4iuinkuWKoOS4gOaemuaTjeS9nOWbvuagh++8iOWIhyB0YWIg5pe26KGl5oyC5paw6KeG5Zu+77yJICovXG4gIGluc3RhbGxIZWFkZXJBY3Rpb24oKTogdm9pZCB7XG4gICAgY29uc3QgbGVhZiA9IHRoaXMuYXBwLndvcmtzcGFjZS5hY3RpdmVMZWFmO1xuICAgIGNvbnN0IHZpZXcgPSBsZWFmPy52aWV3IGFzIHVua25vd24gYXMge1xuICAgICAgYWRkQWN0aW9uPzogKGljb246IHN0cmluZywgdGl0bGU6IHN0cmluZywgY2I6IChlOiBNb3VzZUV2ZW50KSA9PiB2b2lkKSA9PiBIVE1MRWxlbWVudDtcbiAgICB9IHwgbnVsbDtcbiAgICBpZiAoIXZpZXc/LmFkZEFjdGlvbiB8fCB0aGlzLmhlYWRlclZpZXdzLmhhcyh2aWV3KSkgcmV0dXJuO1xuICAgIHRoaXMuaGVhZGVyVmlld3MuYWRkKHZpZXcpO1xuICAgIGNvbnN0IGVsID0gdmlldy5hZGRBY3Rpb24oJ2xheW91dC1ncmlkJywgJ+WFpeWPoycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgIGlmIChlbCkgdGhpcy5oZWFkZXJBY3Rpb25zLnB1c2goZWwpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6Z2i5p2/5Yqo5L2cID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgLyoqIOeCueWFpeWPo++8muaJp+ihjOWRveS7pCAvIOWbnuiwg++8m+a1rueql+W9ouaAgeS4i+iuqeS9jSAqL1xuICBydW5FbnRyeShlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkIHtcbiAgICBsZXQgb2sgPSBmYWxzZTtcbiAgICB0cnkge1xuICAgICAgaWYgKGVudHJ5LnJ1bikge1xuICAgICAgICB2b2lkIGVudHJ5LnJ1bigpO1xuICAgICAgICBvayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKGVudHJ5LmNvbW1hbmQpIHtcbiAgICAgICAgb2sgPSB0aGlzLmFwcC5jb21tYW5kcy5leGVjdXRlQ29tbWFuZEJ5SWQoZW50cnkuY29tbWFuZCkgIT09IGZhbHNlO1xuICAgICAgfVxuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDlhaXlj6PmiafooYzlpLHotKUnLCBlbnRyeS5pZCwgZSk7XG4gICAgfVxuICAgIGlmICghb2spIG5ldyBOb3RpY2UoYOOAjCR7ZW50cnkubmFtZX3jgI3mmoLml7bkuI3lj6/nlKhgKTtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAocm9vdCAmJiB0aGlzLm93bmVyT2Yocm9vdCkgPT09ICdmbG9hdCcpIHRoaXMuaGlkZUZsb2F0KCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDlvaLmgIHliIfmjaIgLyDmuIXnkIYgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5YWz5o6J5omA5pyJ55Sx5pys5o+S5Lu25Yib5bu655qE5Y6f55Sf6aG177yI6L+B56e75Yiw57yp55Wl5b2i5oCB5pe25YWI5pS26LWw77yM6YG/5YWN55WZ5LiL56m65qCH562+77yJICovXG4gIHByaXZhdGUgZGV0YWNoQWxsTGVhdmVzKGV4Y2VwdD86IFdvcmtzcGFjZUxlYWYpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShIT01FX1ZJRVdfVFlQRSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBpZiAobGVhZiA9PT0gZXhjZXB0KSBjb250aW51ZTtcbiAgICAgIGxlYWYuZGV0YWNoKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoaWRlUGFuZWwoKTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3Qgc2hlbGYgPSB0aGlzLmVuc3VyZVNoZWxmKCk7XG4gICAgc2hlbGYuYXBwZW5kQ2hpbGQocm9vdCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZVNoZWxmKCk6IEhUTUxFbGVtZW50IHtcbiAgICBpZiAodGhpcy5zaGVsZj8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnNoZWxmO1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtc2hlbGYnO1xuICAgIGVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChlbCk7XG4gICAgdGhpcy5zaGVsZiA9IGVsO1xuICAgIHJldHVybiBlbDtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJQZXJpcGhlcmFsKC4uLmtpbmRzOiBBcnJheTwnZG9jaycgfCAnaXNsYW5kJyB8ICdlZGdlJyB8ICdyaWJib24nIHwgJ3N0YXR1cycgfCAnaGVhZGVyJz4pOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGtpbmQgb2Yga2luZHMpIHtcbiAgICAgIGlmIChraW5kID09PSAnZG9jaycgJiYgdGhpcy5kb2NrRWwpIHtcbiAgICAgICAgdGhpcy5kb2NrRWwucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuZG9ja0VsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xuICAgICAgICB0aGlzLmlzbGFuZEVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmlzbGFuZEVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XG4gICAgICAgIHRoaXMuZWRnZUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmVkZ2VFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nICYmIHRoaXMucmliYm9uRWwpIHtcbiAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5yaWJib25FbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXMnICYmIHRoaXMuc3RhdHVzRWwpIHtcbiAgICAgICAgdGhpcy5zdGF0dXNFbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5zdGF0dXNFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB7XG4gICAgICAgIGZvciAoY29uc3QgZWwgb2YgdGhpcy5oZWFkZXJBY3Rpb25zKSBlbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zID0gW107XG4gICAgICAgIHRoaXMuaGVhZGVyVmlld3MuY2xlYXIoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvKiog6Z2i5p2/5qC55b2T5YmN5oyC5Zyo5ZOq56eN5a6/5Li76YeMICovXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkgcmV0dXJuICdmbG9hdCc7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZWRnZScpKSB7XG4gICAgICByZXR1cm4gKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcpIGFzIEhvc3RLaW5kO1xuICAgIH1cbiAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAobGVhZikgcmV0dXJuIHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBob3N0TGVhZihyb290OiBIVE1MRWxlbWVudCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShIT01FX1ZJRVdfVFlQRSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHVua25vd24gYXMgeyBjb250ZW50RWw/OiBIVE1MRWxlbWVudCB9O1xuICAgICAgaWYgKHZpZXc/LmNvbnRlbnRFbD8uY29udGFpbnMocm9vdCkpIHJldHVybiBsZWFmO1xuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IEVTQyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEVzYygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5lc2NIYW5kbGVyKSByZXR1cm47XG4gICAgdGhpcy5lc2NIYW5kbGVyID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScpIHJldHVybjtcbiAgICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmIChhY3RpdmUgJiYgcm9vdC5jb250YWlucyhhY3RpdmUpICYmIGFjdGl2ZS5jbG9zZXN0KCcuYnotaG9tZS1zZWFyY2gnKSkgcmV0dXJuOyAvLyDmkJzntKLmoYboh6rlt7HlpITnkIZcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9O1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW1vdmVFc2MoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5lc2NIYW5kbGVyLCB0cnVlKTtcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5ouW5Yqo77yI5qiq5p2gIOKGkiDokL3ngrkg4oaSIOaQrOWutu+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIGNvbnN0IGdyaXAgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1ncmlwJyk7XG4gICAgaWYgKCFncmlwIHx8IGdyaXAuZGF0YXNldC5iekJvdW5kID09PSAnMScpIHJldHVybjtcbiAgICBncmlwLmRhdGFzZXQuYnpCb3VuZCA9ICcxJztcbiAgICBncmlwLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuYmVnaW5EcmFnKGUpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmVnaW5EcmFnKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIGNvbnN0IGdyaXAgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICB0cnkge1xuICAgICAgZ3JpcC5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xuICAgIH1cbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhIXJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKTtcbiAgICB0aGlzLmRyYWcgPSB7XG4gICAgICBwb2ludGVySWQ6IGUucG9pbnRlcklkLFxuICAgICAgc3RhcnRYOiBlLmNsaWVudFgsXG4gICAgICBzdGFydFk6IGUuY2xpZW50WSxcbiAgICAgIG9yaWdpbjogeyB4OiByZWN0LmxlZnQsIHk6IHJlY3QudG9wIH0sXG4gICAgICBtb3ZlZDogZmFsc2UsXG4gICAgICBmcm9tRmxvYXQsXG4gICAgICByb290LFxuICAgIH07XG4gICAgaWYgKGZyb21GbG9hdCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChyZWN0LmxlZnQpfXB4YDtcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChyZWN0LnRvcCl9cHhgO1xuICAgIH0gZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgfVxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5vbkRyYWdNb3ZlKGV2KTtcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EcmFnTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICBpZiAoIXN0KSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBzdC5zdGFydFg7XG4gICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSBzdC5zdGFydFk7XG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmFicyhkeCkgKyBNYXRoLmFicyhkeSkgPCA0KSByZXR1cm47XG4gICAgc3QubW92ZWQgPSB0cnVlO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XG4gICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcbiAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB7IHgsIHkgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hvd0dob3N0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xuICAgIGlmICghc3QpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgaWYgKCFzdC5tb3ZlZCkgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcbiAgICBpZiAoIXpvbmUgfHwgem9uZS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICBpZiAoIXN0LmZyb21GbG9hdCkgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIGVsc2UgdGhpcy5wZXJzaXN0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xuICB9XG5cbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMieWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gcjtcbiAgICB9O1xuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XG5cbiAgICBjb25zdCBzdGF0dXMgPSByZWN0T2YocSgnLnN0YXR1cy1iYXInKSk7XG4gICAgaWYgKHdpdGhpbihzdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzJywgcmVjdDogc3RhdHVzISB9O1xuXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcblxuICAgIGNvbnN0IGxlZnQgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKTtcbiAgICBjb25zdCByaWdodCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKTtcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhbGVmdCAmJiBsZWZ0LndpZHRoID4gNDA7XG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFyaWdodCAmJiByaWdodC53aWR0aCA+IDQwO1xuXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XG4gICAgaWYgKHggPj0gd2luZG93LmlubmVyV2lkdGggLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xuXG4gICAgY29uc3QgcmliYm9uID0gcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpO1xuICAgIGlmICh3aXRoaW4ocmliYm9uKSAmJiByaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IHJpYmJvbiEgfTtcblxuICAgIGlmICh3aXRoaW4obGVmdCkgJiYgbGVmdCEud2lkdGggPiA0MCkgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBsZWZ0ISB9O1xuICAgIGlmICh3aXRoaW4ocmlnaHQpICYmIHJpZ2h0IS53aWR0aCA+IDQwKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiByaWdodCEgfTtcblxuICAgIGNvbnN0IHRhYmJhciA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcbiAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4odGFiYmFyKSkge1xuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XG4gICAgICBpZiAodGFiYmFyICYmIHggPj0gdGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogdGFiYmFyIH07XG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogdGFiYmFyID8/IHVuZGVmaW5lZCB9O1xuICAgIH1cblxuICAgIGlmICh5ID49IHdpbmRvdy5pbm5lckhlaWdodCAtIDcyKSByZXR1cm4geyBraW5kOiAnZG9jaycgfTtcblxuICAgIHJldHVybiB7IGtpbmQ6ICdmbG9hdCcgfTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0Wm9uZSh6b25lOiBEcm9wWm9uZSB8IG51bGwsIHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhclpvbmUoKTtcbiAgICB0aGlzLnpvbmUgPSB6b25lO1xuICAgIGlmICghem9uZSkgcmV0dXJuO1xuICAgIGlmICh6b25lLnJlY3QpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy56b25lRWxlbWVudCh6b25lLmtpbmQpO1xuICAgICAgZWw/LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgbGV0IGhpbnQgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1kcm9wLWhpbnQnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoIWhpbnQpIHtcbiAgICAgICAgaGludCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBoaW50LmNsYXNzTmFtZSA9ICdiei1ob21lLWRyb3AtaGludCc7XG4gICAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaGludCk7XG4gICAgICB9XG4gICAgICBoaW50LnRleHRDb250ZW50ID0gS0lORF9OQU1FW3pvbmUua2luZF07XG4gICAgICBoaW50LmRhdGFzZXQuZWRnZSA9IHpvbmUua2luZDtcbiAgICAgIGhpbnQuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgIGhpbnQuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICB9XG4gICAgdGhpcy5wb3NpdGlvbkhpbnQoeCwgeSk7XG4gIH1cblxuICBwcml2YXRlIHBvc2l0aW9uSGludCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGhpbnQgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1kcm9wLWhpbnQnKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKCFoaW50IHx8IGhpbnQuc3R5bGUuZGlzcGxheSA9PT0gJ25vbmUnKSByZXR1cm47XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuem9uZTtcbiAgICBpZiAoIXpvbmUpIHJldHVybjtcbiAgICBpZiAoem9uZS5raW5kID09PSAnZG9jaycpIHtcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9ICc1MCUnO1xuICAgICAgaGludC5zdHlsZS50b3AgPSBgJHt3aW5kb3cuaW5uZXJIZWlnaHQgLSAxMjB9cHhgO1xuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlWCgtNTAlKSc7XG4gICAgfSBlbHNlIGlmICh6b25lLmtpbmQgPT09ICdpc2xhbmQnKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gJzE4cHgnO1xuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlWCgtNTAlKSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIGhpbnQuc3R5bGUubGVmdCA9IGAke3h9cHhgO1xuICAgICAgaGludC5zdHlsZS50b3AgPSBgJHt5IC0gMzZ9cHhgO1xuICAgICAgaGludC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKC01MCUsIDApJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHpvbmVFbGVtZW50KGtpbmQ6IEhvc3RLaW5kKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICBjb25zdCBxID0gKHNlbDogc3RyaW5nKTogSFRNTEVsZW1lbnQgfCBudWxsID0+IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3Ioc2VsKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgc3dpdGNoIChraW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzogcmV0dXJuIHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLWxlZnQtc3BsaXQnKTtcbiAgICAgIGNhc2UgJ3JpZ2h0JzogcmV0dXJuIHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJpZ2h0LXNwbGl0Jyk7XG4gICAgICBjYXNlICd0YWInOiByZXR1cm4gcSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykgPz8gcSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpO1xuICAgICAgY2FzZSAncmliYm9uJzogcmV0dXJuIHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0Jyk7XG4gICAgICBjYXNlICdzdGF0dXMnOiByZXR1cm4gcSgnLnN0YXR1cy1iYXInKTtcbiAgICAgIGNhc2UgJ2hlYWRlcic6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSA/PyBxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJyk7XG4gICAgICBkZWZhdWx0OiByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNsZWFyWm9uZSgpOiB2b2lkIHtcbiAgICB0aGlzLnpvbmUgPSBudWxsO1xuICAgIGZvciAoY29uc3QgZWwgb2YgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLmJ6LWhvbWUtZHJvcC10YXJnZXQnKSkge1xuICAgICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1kcm9wLXRhcmdldCcpO1xuICAgIH1cbiAgICBjb25zdCBoaW50ID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLmJ6LWhvbWUtZHJvcC1oaW50JykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGlmIChoaW50KSB7XG4gICAgICBoaW50LnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICBoaW50LnN0eWxlLm9wYWNpdHkgPSAnMCc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaG93R2hvc3QoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZ2hvc3QpIHtcbiAgICAgIGNvbnN0IGcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGcuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdCc7XG4gICAgICBjb25zdCBpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIGljLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QtaWMnO1xuICAgICAgc2V0SWNvbihpYywgJ2xheW91dC1ncmlkJyk7XG4gICAgICBjb25zdCB0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgdC5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LXRpdGxlJztcbiAgICAgIHQudGV4dENvbnRlbnQgPSAn5YWl5Y+jJztcbiAgICAgIGcuYXBwZW5kKGljLCB0KTtcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZyk7XG4gICAgICB0aGlzLmdob3N0ID0gZztcbiAgICB9XG4gICAgdGhpcy5naG9zdC5zdHlsZS5sZWZ0ID0gYCR7eCArIDE0fXB4YDtcbiAgICB0aGlzLmdob3N0LnN0eWxlLnRvcCA9IGAke3kgKyAxNH1weGA7XG4gICAgdGhpcy5naG9zdC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckdob3N0KCk6IHZvaWQge1xuICAgIHRoaXMuZ2hvc3Q/LnJlbW92ZSgpO1xuICAgIHRoaXMuZ2hvc3QgPSBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6L+B56e7ID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBhc3luYyBtaWdyYXRlKGtpbmQ6IEhvc3RLaW5kKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3Qgb2xkTGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XG4gICAgc3dpdGNoIChraW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuU2lkZShraW5kKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICd0YWInOlxuICAgICAgICBhd2FpdCB0aGlzLm9wZW5UYWIoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdkb2NrJzpcbiAgICAgICAgdGhpcy5tb3VudERvY2soKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdpc2xhbmQnOlxuICAgICAgICB0aGlzLm1vdW50SXNsYW5kKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnZWRnZS1sZWZ0JzpcbiAgICAgICAgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5tb3VudEVkZ2UoJ3JpZ2h0Jyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAncmliYm9uJzpcbiAgICAgICAgdGhpcy5tb3VudFJpYmJvbkVudHJ5KCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnc3RhdHVzJzpcbiAgICAgICAgdGhpcy5tb3VudFN0YXR1c0VudHJ5KCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgICAgdGhpcy5tb3VudEhlYWRlckVudHJ5KCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgZGVmYXVsdDpcbiAgICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICB9XG4gICAgLy8g5YaF5a655bey57uP5oyC5Yiw5paw5a6/5Li75ZCO5YaN5YWz5pen55qE5Y6f55Sf6aG177yab25DbG9zZSDph4wgY29udGFpbnMocm9vdCkg5Li65YGH77yMXG4gICAgLy8g5LiN5Lya5oqK5Yia5pCs6LWw55qE6Z2i5p2/5Y+I5pS25Zue5a+E5a2Y5oq95bGJ44CCXG4gICAgY29uc3Qgbm93TGVhZiA9IHRoaXMuaG9zdExlYWYocm9vdCk7XG4gICAgaWYgKG9sZExlYWYgJiYgb2xkTGVhZiAhPT0gbm93TGVhZikgb2xkTGVhZi5kZXRhY2goKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOaMgeS5heWMliA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgcGVyc2lzdCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgICAgY29uc3QgZGF0YTogSG9zdERhdGEgPSB7IGtpbmQ6IHRoaXMua2luZCwgZmxvYXQ6IHRoaXMuZmxvYXRQb3MgfTtcbiAgICAgIHRoaXMucGx1Z2luLnBhdGNoRGF0YShkYXRhKTtcbiAgICB9LCAyNTApO1xuICB9XG5cbiAgLyoqIOWIhyB0YWIg5pe25oqK44CM5Y+z5LiK6KeS5Zu+5qCH44CN6KGl5Yiw5paw55qE5r+A5rS76KeG5Zu+ICovXG4gIG9uQWN0aXZlTGVhZkNoYW5nZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5raW5kID09PSAnaGVhZGVyJykgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gIH1cblxuICAvKiog5o+S5Lu25Y246L2977ya5pGY5o6J5omA5pyJ6Ieq57uY5a6/5Li7ICovXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2F2ZVRpbWVyICE9PSBudWxsKSB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc2F2ZVRpbWVyKTtcbiAgICAgIHRoaXMuc2F2ZVRpbWVyID0gbnVsbDtcbiAgICB9XG4gICAgdGhpcy5yZW1vdmVFc2MoKTtcbiAgICB0aGlzLmNsZWFyR2hvc3QoKTtcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdkb2NrJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXMnLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5mbG9hdExheWVyPy5yZW1vdmUoKTtcbiAgICB0aGlzLmZsb2F0TGF5ZXIgPSBudWxsO1xuICAgIHRoaXMuc2hlbGY/LnJlbW92ZSgpO1xuICAgIHRoaXMuc2hlbGYgPSBudWxsO1xuICAgIHRoaXMucGFuZWwuZGVzdHJveSgpO1xuICB9XG59XG4iLCAiLyoqXG4gKiDlhoXlrrnpppbpobXnmoTljp/nlJ/op4blm77vvIjkvqfovrnmoI8gLyDmoIfnrb7pobXlrr/kuLvnmoTovb3kvZPvvInjgIJcbiAqIOinhuWbvuacrOi6q+S4jea4suafk+WGheWuue+8muWGheWuueague+8iC5iei1ob21lLWhvc3TvvInnlLHlrr/kuLvnrqHnkIblmajmkKzov5vmnaXvvIzop4blm77lj6rmj5DkvpvlrrnlmajjgIJcbiAqL1xuaW1wb3J0IHsgSXRlbVZpZXcsIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IEhvc3RNYW5hZ2VyIH0gZnJvbSAnLi9ob3N0JztcblxuZXhwb3J0IGNvbnN0IEhPTUVfVklFV19UWVBFID0gJ2J6LWhvbWUtdmlldyc7XG5cbmV4cG9ydCBjbGFzcyBIb21lVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBIb3N0TWFuYWdlcjtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBtYW5hZ2VyOiBIb3N0TWFuYWdlcikge1xuICAgIHN1cGVyKGxlYWYpO1xuICAgIHRoaXMubWFuYWdlciA9IG1hbmFnZXI7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBIT01FX1ZJRVdfVFlQRTtcbiAgfVxuXG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICflhoXlrrnpppbpobUnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnbGF5b3V0LWdyaWQnO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdiei1ob21lLXZpZXctY29udGVudCcpO1xuICAgIHRoaXMubWFuYWdlci5hdHRhY2hUb1ZpZXcodGhpcyk7XG4gIH1cblxuICBhc3luYyBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMubWFuYWdlci5kZXRhY2hGcm9tVmlldyh0aGlzKTtcbiAgfVxufVxuIiwgIi8qKlxuICog6K6+572u6aG177ya566h55CG5YWl5Y+j77yI5pi+6ZqQ77yJ5LiO5omr5o+P44CCXG4gKiDlvaLmgIHliIfmjaLkuI3nlKjorr7nva7pobXigJTigJTmi5bliqjmqKrmnaDlsLHmmK/kuLvot6/lvoTvvIzlkb3ku6TpnaLmnb/lj6bmnInnm7Tovr7pobnjgIJcbiAqL1xuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgU2V0dGluZyB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuL21haW4nO1xuXG5leHBvcnQgY2xhc3MgQnpIb21lU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xuXG4gIGNvbnN0cnVjdG9yKHBsdWdpbjogQnpIb21lUGx1Z2luKSB7XG4gICAgc3VwZXIocGx1Z2luLmFwcCwgcGx1Z2luKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuICAgIGNvbnRhaW5lckVsLmFkZENsYXNzKCdiei1ob21lLXNldHRpbmdzJyk7XG5cbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICflhaXlj6MnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+WFpeWPo+adpeiHquW3suijheaPkuS7tueahOOAjOaJk+W8gOOAjeexu+WRveS7pO+8jOS7peWPiuWIq+eahOaPkuS7tueUqCB3aW5kb3cuYnpIb21lLnJlZ2lzdGVyKC4uLikg5Li75Yqo5rOo5YaM55qE6aG544CC5YWz5o6J55qE5YWl5Y+j5LiN5Lya5Ye6546w5Zyo6Z2i5p2/6YeM44CCJyxcbiAgICAgIGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtZGVzYycsXG4gICAgfSk7XG5cbiAgICBuZXcgU2V0dGluZyhjb250YWluZXJFbClcbiAgICAgIC5zZXROYW1lKCfph43mlrDmiavmj48nKVxuICAgICAgLnNldERlc2MoJ+WPkeeOsOaWsOijheeahOaPkuS7tuWQjueCueS4gOS4i++8m+mdouadv+mHjOeahOWFpeWPo+S8muWQjOatpeWIt+aWsOOAgicpXG4gICAgICAuYWRkQnV0dG9uKChidG4pID0+XG4gICAgICAgIGJ0bi5zZXRCdXR0b25UZXh0KCfmiavmj48nKS5zZXRDdGEoKS5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBjb25zdCBuID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHApO1xuICAgICAgICAgIHRoaXMucGx1Z2luLnBhbmVsLnJlbmRlcigpO1xuICAgICAgICAgIHRoaXMuZGlzcGxheSgpO1xuICAgICAgICAgIGJ0bi5zZXRCdXR0b25UZXh0KG4gPiAwID8gYOaWsOWiniAke259IOS4qmAgOiAn5rKh5pyJ5paw5aKeJyk7XG4gICAgICAgIH0pLFxuICAgICAgKTtcblxuICAgIGNvbnN0IGFsbCA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmFsbCgpO1xuICAgIGlmICghYWxsLmxlbmd0aCkge1xuICAgICAgY29udGFpbmVyRWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6ICfov5jmsqHmnInlj5HnjrDku7vkvZXlhaXlj6PjgIInLCBjbHM6ICdiei1ob21lLXNldHRpbmdzLWRlc2MnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGxpc3QgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoeyBjbHM6ICdiei1ob21lLXNldHRpbmdzLWxpc3QnIH0pO1xuICAgIGZvciAoY29uc3QgZSBvZiBhbGwuc29ydCgoYSwgYikgPT4gYS5uYW1lLmxvY2FsZUNvbXBhcmUoYi5uYW1lLCAnemgtSGFucy1DTicpKSkge1xuICAgICAgY29uc3Qgcm93ID0gbmV3IFNldHRpbmcobGlzdCkuc2V0TmFtZShlLm5hbWUpLnNldERlc2MoZS5kZXNjIHx8IGUuaWQpO1xuICAgICAgcm93LmFkZFRvZ2dsZSgodCkgPT5cbiAgICAgICAgdFxuICAgICAgICAgIC5zZXRWYWx1ZSghdGhpcy5wbHVnaW4ucmVnaXN0cnkuaXNIaWRkZW4oZS5pZCkpXG4gICAgICAgICAgLnNldFRvb2x0aXAoJ+WcqOWFpeWPo+mdouadv+mHjOaYvuekuicpXG4gICAgICAgICAgLm9uQ2hhbmdlKCh2KSA9PiB0aGlzLnBsdWdpbi5zZXRFbnRyeUhpZGRlbihlLmlkLCAhdikpLFxuICAgICAgKTtcbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBUUEsSUFBQUEsbUJBQStCOzs7QUN1Qi9CLFNBQVMsc0JBQXNCLE1BQXVCO0FBQ3BELE1BQUksRUFBRSxTQUFTLFVBQVUsU0FBUyxLQUFLLElBQUksS0FBSyxTQUFTLEtBQUssSUFBSSxHQUFJLFFBQU87QUFDN0UsTUFBSSw2REFBNkQsS0FBSyxJQUFJLEVBQUcsUUFBTztBQUNwRixTQUFPO0FBQ1Q7QUFFTyxJQUFNLGdCQUFOLE1BQW9CO0FBQUEsRUFBcEI7QUFDTCxTQUFRLFVBQVUsb0JBQUksSUFBeUI7QUFDL0MsU0FBUSxTQUFTLG9CQUFJLElBQVk7QUFBQTtBQUFBO0FBQUEsRUFHakMsU0FBUyxPQUEwQjtBQUNqQyxRQUFJLEVBQUMsK0JBQU8sT0FBTSxDQUFDLE1BQU0sS0FBTTtBQUMvQixTQUFLLFFBQVEsSUFBSSxNQUFNLElBQUk7QUFBQSxNQUN6QixNQUFNO0FBQUEsTUFDTixHQUFHO0FBQUEsTUFDSCxPQUFPLE1BQU0sU0FBUztBQUFBLElBQ3hCLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFQSxXQUFXLElBQWtCO0FBQzNCLFNBQUssUUFBUSxPQUFPLEVBQUU7QUFBQSxFQUN4QjtBQUFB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QUFZLFFBQXVCO0FBQ2hELFNBQUssU0FBUyxVQUFVLElBQUksTUFBTTtBQUNsQyxTQUFLLFVBQVUsRUFBRSxRQUFRLEtBQUssU0FBUyxVQUFVLEVBQUUsQ0FBQztBQUNwRCxTQUFLLE1BQU0sT0FBTztBQUFBLEVBQ3BCO0FBQUE7QUFBQSxFQUlRLGdCQUFzQjtBQUM1QixVQUFNLFNBQXVCO0FBQUEsTUFDM0IsU0FBUztBQUFBLE1BQ1QsVUFBVSxDQUFDLFVBQXVCO0FBQ2hDLGFBQUssU0FBUyxTQUFTLEtBQUs7QUFDNUIsYUFBSyxNQUFNLE9BQU87QUFBQSxNQUNwQjtBQUFBLE1BQ0EsWUFBWSxDQUFDLE9BQWU7QUFDMUIsYUFBSyxTQUFTLFdBQVcsRUFBRTtBQUMzQixhQUFLLE1BQU0sT0FBTztBQUFBLE1BQ3BCO0FBQUEsTUFDQSxpQkFBaUIsQ0FBQyxVQUFrQjtBQUNsQyxhQUFLLFNBQVMsa0JBQWtCLEtBQUs7QUFDckMsYUFBSyxNQUFNLE9BQU87QUFBQSxNQUNwQjtBQUFBLE1BQ0EsTUFBTSxNQUFNLEtBQUssU0FBUyxLQUFLO0FBQUEsTUFDL0IsTUFBTSxNQUFNLEtBQUssS0FBSyxLQUFLO0FBQUEsSUFDN0I7QUFDQSxJQUFDLE9BQThDLFVBQVUsSUFBSTtBQUFBLEVBQy9EO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImUiLCAiaW1wb3J0X29ic2lkaWFuIl0KfQo=

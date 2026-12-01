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
var import_obsidian7 = require("obsidian");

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
   * 已注册的同 id 不覆盖（外部注册优先）；`exclude` 里的命令（内置配套插件）不重复收。
   */
  discover(app, exclude) {
    var _a, _b, _c;
    const a = app;
    const commands = (_a = a == null ? void 0 : a.commands) == null ? void 0 : _a.commands;
    const manifests = (_c = (_b = a == null ? void 0 : a.plugins) == null ? void 0 : _b.manifests) != null ? _c : {};
    const pluginIds = new Set(Object.keys(manifests));
    if (!commands || typeof commands !== "object") return 0;
    let added = 0;
    for (const [id, raw] of Object.entries(commands)) {
      if (exclude == null ? void 0 : exclude.has(id)) continue;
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
var WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
var Panel = class {
  constructor(api) {
    this.root = null;
    this.query = "";
    this.hostLabel = "浮窗";
    this.selectedDay = 0;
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
    this.paintWeek();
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
    const el = (_a = this.root) == null ? void 0 : _a.querySelector(".bz-home-now");
    if (el) el.textContent = `当前：${label}`;
  }
  /** 重新渲染（注册表变化 / 搜索 / 显示时） */
  render() {
    const root = this.root;
    if (!root) return;
    const list = root.querySelector(".bz-home-entries");
    if (!list) return;
    const all = this.api.entries();
    const q = this.query.trim().toLowerCase();
    const shown = q ? all.filter((e) => e.name.toLowerCase().includes(q) || (e.desc || "").toLowerCase().includes(q)) : all;
    const count = root.querySelector(".bz-home-n");
    if (count) count.textContent = String(shown.length);
    if (!shown.length) {
      list.innerHTML = this.emptyHtml(q, all.length);
      const empty = list.querySelector(".bz-home-empty");
      if (empty) (0, import_obsidian.setIcon)(empty.querySelector(".bz-home-empty-ic"), q ? "search-x" : "inbox");
      return;
    }
    list.innerHTML = shown.map((e) => this.entryHtml(e)).join("");
    for (const btn of Array.from(list.querySelectorAll(".bz-home-erow"))) {
      const id = btn.dataset.entryId || "";
      const entry = all.find((e) => e.id === id);
      if (entry) (0, import_obsidian.setIcon)(btn.querySelector(".bz-home-eic"), entry.icon || "box");
    }
  }
  /* ---------------- 内部 ---------------- */
  frameHtml() {
    return `
      <div class="bz-home-panel">
        <div class="bz-home-grip" role="button" aria-label="拖动切换停靠形态" title="拖动：浮窗 / 左栏页 / 右栏页 / 标签页 / 底栏 / 灵动岛">
          <span class="bz-home-grip-bar"></span>
        </div>
        <header class="bz-home-head">
          <div class="bz-home-week" role="group" aria-label="本周">${this.weekHtml()}</div>
          <div class="bz-home-date">${this.dateText()}</div>
          <button type="button" class="bz-home-close" data-home-close aria-label="关闭" title="关闭"></button>
        </header>
        <div class="bz-home-body">
          <div class="bz-home-grid">
            <section class="bz-home-entries" role="list" aria-label="入口"></section>
            <section class="bz-home-flow bz-home-main">
              <div class="bz-home-flow-empty">
                <b>入口都在左边。</b><br />
                点一行打开对应功能；没装好的行会灰掉，点一下就能装。
              </div>
            </section>
            <aside class="bz-home-next">
              <div class="bz-home-pr">
                <div class="bz-home-pr-h">换形态</div>
                <div class="bz-home-pr-body">拖住顶部横杠，松手落在侧栏、标签页、底栏或灵动岛。</div>
                <div class="bz-home-pr-go bz-home-now">当前：浮窗</div>
              </div>
            </aside>
          </div>
        </div>
      </div>`;
  }
  weekHtml() {
    return WEEKDAYS.map((name, i) => `
      <button type="button" class="bz-home-wk" data-day="${i}" aria-label="周${name}">
        <span class="bz-home-wk-n">${name}</span><i></i>
      </button>`).join("");
  }
  dateText() {
    const now = /* @__PURE__ */ new Date();
    const label = `周${WEEKDAYS[(now.getDay() + 6) % 7]}`;
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${label} · ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }
  /** 今天高亮（与 bz 首页同一套类名：--hit 有动静 / --sel 选中） */
  paintWeek() {
    var _a;
    const today = ((/* @__PURE__ */ new Date()).getDay() + 6) % 7;
    this.selectedDay = today;
    (_a = this.root) == null ? void 0 : _a.querySelectorAll(".bz-home-wk").forEach((el) => {
      const day = Number(el.dataset.day || 0);
      el.classList.toggle("bz-home-wk--sel", day === today);
    });
  }
  /** 右栏提示卡：3D 倾斜 + 跟手光斑（bz 首页明天预告卡同款动效） */
  installTilt(root) {
    var _a, _b;
    const card = root.querySelector(".bz-home-pr");
    if (!card) return;
    card.classList.add("bz-hm-tilt");
    const glare = document.createElement("div");
    glare.className = "bz-hm-glare";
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
  entryHtml(e) {
    var _a, _b, _c, _d;
    const dim = ((_b = (_a = this.api).dim) == null ? void 0 : _b.call(_a, e)) === true;
    const badge = ((_d = (_c = this.api).badge) == null ? void 0 : _d.call(_c, e)) || e.desc || "";
    return `
      <button type="button" class="bz-home-erow${dim ? " bz-home-erow--dim" : ""}" role="listitem" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bz-home-dot${dim ? " bz-home-dot--off" : ""}" aria-hidden="true"></span>
        <span class="bz-home-eic"${e.color ? ` style="color:${escapeAttr(e.color)}"` : ""} aria-hidden="true"></span>
        <span class="bz-home-enm">${escapeHtml(e.name)}</span>
        <span class="bz-home-ect">${escapeHtml(badge)}</span>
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
    const closeBtn = root.querySelector(".bz-home-close");
    if (closeBtn) (0, import_obsidian.setIcon)(closeBtn, "x");
    root.querySelectorAll(".bz-home-wk").forEach((el) => {
      el.addEventListener("click", () => {
        this.selectedDay = Number(el.dataset.day || 0);
        root.querySelectorAll(".bz-home-wk").forEach((x) => {
          x.classList.toggle("bz-home-wk--sel", x === el);
        });
      });
    });
    root.addEventListener("click", (e) => {
      const btn = e.target.closest(".bz-home-erow");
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
    return "首页";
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
var LEGACY_KIND = {
  dock: "bottom",
  status: "statusbar"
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
    this.plugin = plugin;
    this.panel = panel;
  }
  get app() {
    return this.plugin.app;
  }
  /* ==================== 生命周期 ==================== */
  /** 启动恢复：只挂常驻形态（底栏 / 灵动岛 / 贴边 / 图标入口），内容不自动打开 */
  async restore() {
    var _a;
    const data = this.plugin.getData();
    if ((data == null ? void 0 : data.float) && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
      this.floatPos = { x: data.float.x, y: data.float.y };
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
    this.clearPeripheral("bottom", "island", "edge");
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
  /* ==================== 原生侧栏 / 标签页 ==================== */
  async openSide(side) {
    this.clearPeripheral("bottom", "island", "edge");
    this.detachAllLeaves();
    const leaf = await this.app.workspace.ensureSideLeaf(HOME_VIEW_TYPE, side, {
      active: true,
      reveal: true
    });
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.kind = side;
    this.plugin.refreshCompanionStates();
    this.persist();
  }
  async openTab() {
    this.clearPeripheral("bottom", "island", "edge");
    const existing = this.app.workspace.getLeavesOfType(HOME_VIEW_TYPE).find((l) => this.sideOf(l) === null);
    const leaf = existing != null ? existing : this.app.workspace.getLeaf("tab");
    if (existing) this.app.workspace.revealLeaf(existing);
    else await leaf.setViewState({ type: HOME_VIEW_TYPE, active: true });
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.detachAllLeaves(leaf);
    this.kind = "tab";
    this.panel.setHostLabel(KIND_NAME.tab);
    this.plugin.refreshCompanionStates();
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
    this.detachAllLeaves();
    this.clearPeripheral("island", "edge", "ribbon", "statusbar", "header");
    this.hideFloat();
    this.hidePanel();
    if ((_a = this.bottomEl) == null ? void 0 : _a.isConnected) return;
    const dock = document.createElement("div");
    dock.className = "bz-home-bottom";
    const items = document.createElement("div");
    items.className = "bz-home-bottom-items";
    for (const e of this.plugin.registry.list().slice(0, 12)) {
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
      panel.appendChild(root);
    }
    this.installGrip(root);
    this.panel.setHostLabel(this.kind === "edge-right" ? KIND_NAME["edge-right"] : KIND_NAME["edge-left"]);
    this.plugin.refreshCompanionStates();
    this.panel.render();
  }
  /* ==================== 图标入口（ribbon / 状态栏 / 右上角） ==================== */
  mountRibbonEntry() {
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
    this.clearPeripheral("bottom", "island", "edge", "ribbon", "statusbar", "header");
    (_a = this.floatLayer) == null ? void 0 : _a.remove();
    this.floatLayer = null;
    (_b = this.shelf) == null ? void 0 : _b.remove();
    this.shelf = null;
    this.panel.destroy();
  }
};

// src/settings.ts
var import_obsidian5 = require("obsidian");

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

// src/settings.ts
var BzHomeSettingTab = class extends import_obsidian5.PluginSettingTab {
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
      text: "内置「读书 / 复习 / 记账本」三个配套插件入口（没装时点一下就能装）；其余入口来自已装插件的「打开」类命令，以及别的插件用 window.bzHome.register(...) 主动注册的项。关掉的入口不会出现在面板里。",
      cls: "bz-home-settings-desc"
    });
    new import_obsidian5.Setting(containerEl).setName("重新扫描").setDesc("发现新装的插件后点一下；面板里的入口会同步刷新。").addButton(
      (btn) => btn.setButtonText("扫描").setCta().onClick(() => {
        const n = this.plugin.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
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
      const builtin = COMPANIONS.some((spec) => spec.id === e.id);
      const desc = builtin ? `${e.desc || e.id}（内置配套插件）` : e.desc || e.id;
      const row = new import_obsidian5.Setting(list).setName(e.name).setDesc(desc);
      row.addToggle(
        (t) => t.setValue(!this.plugin.registry.isHidden(e.id)).setTooltip("在入口面板里显示").onChange((v) => this.plugin.setEntryHidden(e.id, !v))
      );
    }
  }
};

// src/install-modal.ts
var import_obsidian6 = require("obsidian");
var CompanionInstallModal = class extends import_obsidian6.Modal {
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
    (0, import_obsidian6.setIcon)(iconBox, this.spec.icon);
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
var BzHomePlugin = class extends import_obsidian7.Plugin {
  constructor() {
    super(...arguments);
    this.registry = new EntryRegistry();
    this.data = {};
    this.companionStates = /* @__PURE__ */ new Map();
    this.companionRefreshAt = 0;
  }
  async onload() {
    var _a;
    this.data = (_a = await this.loadData().catch(() => null)) != null ? _a : {};
    this.registerCompanions();
    this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    this.registry.restoreHidden(this.data.hidden);
    this.panel = new Panel({
      entries: () => this.registry.list(),
      run: (entry) => this.host.runEntry(entry),
      badge: (entry) => this.badgeOf(entry),
      dim: (entry) => this.isDim(entry)
    });
    this.host = new HostManager(this, this.panel);
    this.registerView(HOME_VIEW_TYPE, (leaf) => new HomeView(leaf, this.host));
    this.addCommand({ id: "open", name: "打开入口面板", callback: () => this.host.open() });
    this.addCommand({ id: "place-float", name: "停靠：浮窗", callback: () => this.host.showFloat() });
    this.addCommand({ id: "place-left", name: "停靠：左栏页", callback: () => void this.host.openSide("left") });
    this.addCommand({ id: "place-right", name: "停靠：右栏页", callback: () => void this.host.openSide("right") });
    this.addCommand({ id: "place-tab", name: "停靠：标签页", callback: () => void this.host.openTab() });
    this.addCommand({ id: "place-bottom", name: "停靠：底栏", callback: () => this.host.mountBottom() });
    this.addCommand({ id: "place-island", name: "停靠：灵动岛", callback: () => this.host.mountIsland() });
    this.addCommand({ id: "place-edge-left", name: "停靠：左贴边", callback: () => this.host.mountEdge("left") });
    this.addCommand({ id: "place-edge-right", name: "停靠：右贴边", callback: () => this.host.mountEdge("right") });
    this.addCommand({ id: "place-ribbon", name: "停靠：图标区", callback: () => this.host.mountRibbonEntry() });
    this.addCommand({ id: "place-statusbar", name: "停靠：状态栏", callback: () => this.host.mountStatusbarEntry() });
    this.addCommand({ id: "place-header", name: "停靠：页眉图标", callback: () => this.host.mountHeaderEntry() });
    this.addCommand({
      id: "rescan-entries",
      name: "重新扫描入口",
      callback: () => {
        const n = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
        void this.refreshCompanions();
        this.panel.render();
        new import_obsidian7.Notice(n > 0 ? `新增 ${n} 个入口` : "没有发现新入口");
      }
    });
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.host.onActiveLeafChange()));
    this.installBridge();
    this.addSettingTab(new BzHomeSettingTab(this));
    await this.host.restore();
    void this.refreshCompanions();
  }
  onunload() {
    var _a;
    if (window[BRIDGE_KEY]) {
      delete window[BRIDGE_KEY];
    }
    (_a = this.host) == null ? void 0 : _a.dispose();
  }
  /* ---------------- 内置三个配套插件 ---------------- */
  /** 三条内置入口：名字 / 图标 / 命令固定，状态异步补上（先渲染，读完再灰） */
  registerCompanions() {
    COMPANIONS.forEach((spec, index) => {
      this.registry.register({
        id: spec.id,
        name: spec.entryName,
        icon: spec.icon,
        color: COMPANION_COLOR[spec.id],
        desc: spec.desc,
        owner: "companion",
        order: index,
        run: () => void this.openCompanion(spec)
      });
    });
  }
  /** 行尾灰字：内置插件看安装状态，其余用副题 */
  badgeOf(entry) {
    const spec = companionOf(entry.id);
    if (!spec) return entry.desc || "";
    return companionBadge(this.companionStates.get(entry.id), spec);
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
    this.panel.render();
  }
  /** 面板每次显示时补一次状态（安装 / 启用后不必重开插件）；4 秒内不重复读盘 */
  refreshCompanionStates() {
    const now = Date.now();
    if (now - this.companionRefreshAt < 4e3) return;
    this.companionRefreshAt = now;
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
        new import_obsidian7.Notice(`${spec.name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用`);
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
      new import_obsidian7.Notice(`${spec.name} 已就绪，但主面板没能自动打开：从它自己的侧边栏图标或命令面板进入`);
      return;
    }
    try {
      const commands = this.app.commands;
      commands.executeCommandById(spec.command);
    } catch (e) {
      new import_obsidian7.Notice(`打开 ${spec.name} 失败：${String((e == null ? void 0 : e.message) || e)}`);
    }
  }
  hideForLaunch() {
    this.host.close();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL3JlZ2lzdHJ5LnRzIiwgInNyYy9wYW5lbC50cyIsICJzcmMvaG9zdC9ob3N0LnRzIiwgInNyYy9ob3N0L3ZpZXcudHMiLCAic3JjL3NldHRpbmdzLnRzIiwgInNyYy9jb21wYW5pb25zLnRzIiwgInNyYy9pbnN0YWxsLW1vZGFsLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIGJ6IGhvbWUg4oCUIOmAmueUqOWFpeWPoyArIOWPr+WBnOmdoOWkluWjs+OAglxuICpcbiAqIOacrOi6q+S4jea4suafk+S7u+S9leWfn+eahOWGheWuue+8muWFpeWPo+adpeiHquOAjOWGhee9rueahOS4ieS4qumFjeWll+aPkuS7tuOAjStcbiAqIOOAjOiHquWKqOWPkeeOsOWFtuS7luaPkuS7tueahCAqLW9wZW4g5ZG95Luk44CNK+OAjOWFtuS7luaPkuS7tumAmui/hyB3aW5kb3cuYnpIb21lLnJlZ2lzdGVyIOS4u+WKqOazqOWGjOOAjeOAglxuICog6Z2i5p2/5Y+q5pyJ5LiA5Lu977yM5Y+v5Lul5ouW5oiQ5rWu56qXIC8g5bem5qCP6aG1IC8g5Y+z5qCP6aG1IC8g5qCH562+6aG1IC8g5bqV5qCPIC8g54G15Yqo5bKbIC8g5bem6LS06L65IC9cbiAqIOWPs+i0tOi+uSAvIOWbvuagh+WMuiAvIOeKtuaAgeagjyAvIOmhteecieWbvuagh+OAglxuICovXG5pbXBvcnQgeyBOb3RpY2UsIFBsdWdpbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IEJSSURHRV9LRVksIEVudHJ5UmVnaXN0cnksIHR5cGUgQnpIb21lRW50cnksIHR5cGUgQnpIb21lQnJpZGdlIH0gZnJvbSAnLi9yZWdpc3RyeSc7XG5pbXBvcnQgeyBQYW5lbCB9IGZyb20gJy4vcGFuZWwnO1xuaW1wb3J0IHsgSG9zdE1hbmFnZXIgfSBmcm9tICcuL2hvc3QvaG9zdCc7XG5pbXBvcnQgeyBIT01FX1ZJRVdfVFlQRSwgSG9tZVZpZXcgfSBmcm9tICcuL2hvc3Qvdmlldyc7XG5pbXBvcnQgeyBCekhvbWVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQge1xuICBDT01QQU5JT05TLFxuICBDT01QQU5JT05fQ09MT1IsXG4gIGNvbXBhbmlvbkJhZGdlLFxuICBjb21wYW5pb25PZixcbiAgZW5hYmxlQ29tcGFuaW9uLFxuICBpc0NvbXBhbmlvbkhlYWx0aHksXG4gIHJlYWRDb21wYW5pb25TdGF0ZSxcbiAgdHlwZSBDb21wYW5pb25TdGF0ZSxcbiAgdHlwZSBDb21wYW5pb25TcGVjLFxufSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuaW1wb3J0IHsgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIH0gZnJvbSAnLi9pbnN0YWxsLW1vZGFsJztcblxuaW50ZXJmYWNlIFBsdWdpbkRhdGEge1xuICBraW5kPzogc3RyaW5nO1xuICBmbG9hdD86IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGw7XG4gIGhpZGRlbj86IHN0cmluZ1tdO1xufVxuXG4vKiog5YaF572u5o+S5Lu25YWl5Y+j562J55qE5ZG95Luk5rOo5YaM5LiK6ZmQ77ya5Yia5ZCv55So5pe2IGNvbW1hbmRzIOihqOimgeetiSBvbmxvYWQg6LeR5a6MICovXG5jb25zdCBDT01NQU5EX1dBSVRfTVMgPSAxMjAwMDtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQnpIb21lUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgcmVnaXN0cnkgPSBuZXcgRW50cnlSZWdpc3RyeSgpO1xuICBob3N0ITogSG9zdE1hbmFnZXI7XG4gIHBhbmVsITogUGFuZWw7XG4gIHByaXZhdGUgZGF0YTogUGx1Z2luRGF0YSA9IHt9O1xuICBwcml2YXRlIGNvbXBhbmlvblN0YXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBDb21wYW5pb25TdGF0ZT4oKTtcbiAgcHJpdmF0ZSBjb21wYW5pb25SZWZyZXNoQXQgPSAwO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmRhdGEgPSAoKGF3YWl0IHRoaXMubG9hZERhdGEoKS5jYXRjaCgoKSA9PiBudWxsKSkgYXMgUGx1Z2luRGF0YSB8IG51bGwpID8/IHt9O1xuXG4gICAgdGhpcy5yZWdpc3RlckNvbXBhbmlvbnMoKTtcbiAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgdGhpcy5yZWdpc3RyeS5yZXN0b3JlSGlkZGVuKHRoaXMuZGF0YS5oaWRkZW4pO1xuXG4gICAgdGhpcy5wYW5lbCA9IG5ldyBQYW5lbCh7XG4gICAgICBlbnRyaWVzOiAoKSA9PiB0aGlzLnJlZ2lzdHJ5Lmxpc3QoKSxcbiAgICAgIHJ1bjogKGVudHJ5KSA9PiB0aGlzLmhvc3QucnVuRW50cnkoZW50cnkpLFxuICAgICAgYmFkZ2U6IChlbnRyeSkgPT4gdGhpcy5iYWRnZU9mKGVudHJ5KSxcbiAgICAgIGRpbTogKGVudHJ5KSA9PiB0aGlzLmlzRGltKGVudHJ5KSxcbiAgICB9KTtcbiAgICB0aGlzLmhvc3QgPSBuZXcgSG9zdE1hbmFnZXIodGhpcywgdGhpcy5wYW5lbCk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhIT01FX1ZJRVdfVFlQRSwgKGxlYWYpID0+IG5ldyBIb21lVmlldyhsZWFmLCB0aGlzLmhvc3QpKTtcblxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICfmiZPlvIDlhaXlj6PpnaLmnb8nLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm9wZW4oKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWZsb2F0JywgbmFtZTogJ+WBnOmdoO+8mua1rueqlycsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3Quc2hvd0Zsb2F0KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3puagj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuU2lkZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5ob3N0Lm9wZW5TaWRlKCdyaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtdGFiJywgbmFtZTogJ+WBnOmdoO+8muagh+etvumhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuVGFiKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1ib3R0b20nLCBuYW1lOiAn5YGc6Z2g77ya5bqV5qCPJywgY2FsbGJhY2s6ICgpID0+IHRoaXMuaG9zdC5tb3VudEJvdHRvbSgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtaXNsYW5kJywgbmFtZTogJ+WBnOmdoO+8mueBteWKqOWymycsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3QubW91bnRJc2xhbmQoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWVkZ2UtbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6botLTovrknLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50RWRnZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtZWRnZS1yaWdodCcsIG5hbWU6ICflgZzpnaDvvJrlj7PotLTovrknLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50RWRnZSgncmlnaHQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXJpYmJvbicsIG5hbWU6ICflgZzpnaDvvJrlm77moIfljLonLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50UmliYm9uRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXN0YXR1c2JhcicsIG5hbWU6ICflgZzpnaDvvJrnirbmgIHmoI8nLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50U3RhdHVzYmFyRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWhlYWRlcicsIG5hbWU6ICflgZzpnaDvvJrpobXnnInlm77moIcnLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50SGVhZGVyRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdyZXNjYW4tZW50cmllcycsXG4gICAgICBuYW1lOiAn6YeN5paw5omr5o+P5YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IG4gPSB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XG4gICAgICB9LFxuICAgIH0pO1xuXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKCkgPT4gdGhpcy5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpKSk7XG4gICAgdGhpcy5pbnN0YWxsQnJpZGdlKCk7XG4gICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBCekhvbWVTZXR0aW5nVGFiKHRoaXMpKTtcblxuICAgIGF3YWl0IHRoaXMuaG9zdC5yZXN0b3JlKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICBvbnVubG9hZCgpOiB2b2lkIHtcbiAgICBpZiAoKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSkge1xuICAgICAgZGVsZXRlICh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV07XG4gICAgfVxuICAgIHRoaXMuaG9zdD8uZGlzcG9zZSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhoXnva7kuInkuKrphY3lpZfmj5Lku7YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIC8qKiDkuInmnaHlhoXnva7lhaXlj6PvvJrlkI3lrZcgLyDlm77moIcgLyDlkb3ku6Tlm7rlrprvvIznirbmgIHlvILmraXooaXkuIrvvIjlhYjmuLLmn5PvvIzor7vlrozlho3ngbDvvIkgKi9cbiAgcHJpdmF0ZSByZWdpc3RlckNvbXBhbmlvbnMoKTogdm9pZCB7XG4gICAgQ09NUEFOSU9OUy5mb3JFYWNoKChzcGVjLCBpbmRleCkgPT4ge1xuICAgICAgdGhpcy5yZWdpc3RyeS5yZWdpc3Rlcih7XG4gICAgICAgIGlkOiBzcGVjLmlkLFxuICAgICAgICBuYW1lOiBzcGVjLmVudHJ5TmFtZSxcbiAgICAgICAgaWNvbjogc3BlYy5pY29uLFxuICAgICAgICBjb2xvcjogQ09NUEFOSU9OX0NPTE9SW3NwZWMuaWRdLFxuICAgICAgICBkZXNjOiBzcGVjLmRlc2MsXG4gICAgICAgIG93bmVyOiAnY29tcGFuaW9uJyxcbiAgICAgICAgb3JkZXI6IGluZGV4LFxuICAgICAgICBydW46ICgpID0+IHZvaWQgdGhpcy5vcGVuQ29tcGFuaW9uKHNwZWMpLFxuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICAvKiog6KGM5bC+54Gw5a2X77ya5YaF572u5o+S5Lu255yL5a6J6KOF54q25oCB77yM5YW25L2Z55So5Ymv6aKYICovXG4gIHByaXZhdGUgYmFkZ2VPZihlbnRyeTogQnpIb21lRW50cnkpOiBzdHJpbmcge1xuICAgIGNvbnN0IHNwZWMgPSBjb21wYW5pb25PZihlbnRyeS5pZCk7XG4gICAgaWYgKCFzcGVjKSByZXR1cm4gZW50cnkuZGVzYyB8fCAnJztcbiAgICByZXR1cm4gY29tcGFuaW9uQmFkZ2UodGhpcy5jb21wYW5pb25TdGF0ZXMuZ2V0KGVudHJ5LmlkKSwgc3BlYyk7XG4gIH1cblxuICAvKiog5Y+q5pyJ44CM5rKh6KOF5aW944CN5omN54Gw77yI6KOF5LqG5L2G56aB55So552A5LiN54Gw77yM5LiOIGJ6IOmmlumhteWQjOWIpOaNru+8iSAqL1xuICBwcml2YXRlIGlzRGltKGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW4ge1xuICAgIGlmICghY29tcGFuaW9uT2YoZW50cnkuaWQpKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3Qgc3RhdGUgPSB0aGlzLmNvbXBhbmlvblN0YXRlcy5nZXQoZW50cnkuaWQpO1xuICAgIHJldHVybiAhIXN0YXRlICYmICFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpO1xuICB9XG5cbiAgLyoqIOivu+S4ieS4quaPkuS7tueahOacrOacuueKtuaAge+8iOivu+ebmOWksei0peS/neaMgeeOsOeKtu+8jOeCueWFpeWPo+aXtuS8miBmcmVzaCDph43mn6XvvIkgKi9cbiAgcHJpdmF0ZSBhc3luYyByZWZyZXNoQ29tcGFuaW9ucygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChDT01QQU5JT05TLm1hcChhc3luYyAoc3BlYykgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgdGhpcy5jb21wYW5pb25TdGF0ZXMuc2V0KHNwZWMuaWQsIGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZSh0aGlzLmFwcCwgc3BlYykpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8qIOWNleS4quWksei0peS4jei/nue0r+WPpuWkluS4pOS4qiAqL1xuICAgICAgfVxuICAgIH0pKTtcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICB9XG5cbiAgLyoqIOmdouadv+avj+asoeaYvuekuuaXtuihpeS4gOasoeeKtuaAge+8iOWuieijhSAvIOWQr+eUqOWQjuS4jeW/hemHjeW8gOaPkuS7tu+8ie+8mzQg56eS5YaF5LiN6YeN5aSN6K+755uYICovXG4gIHJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gRGF0ZS5ub3coKTtcbiAgICBpZiAobm93IC0gdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPCA0MDAwKSByZXR1cm47XG4gICAgdGhpcy5jb21wYW5pb25SZWZyZXNoQXQgPSBub3c7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICAvKiog54K55YaF572u5YWl5Y+j77ya5rKh6KOFIOKGkiDlronoo4XnqpfvvJvoo4XkuobmsqHlkK/nlKgg4oaSIOWFiOWQr+eUqO+8m+WGjeaJp+ihjOWvueaWueWRveS7pCAqL1xuICBwcml2YXRlIGFzeW5jIG9wZW5Db21wYW5pb24oc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGxldCBzdGF0ZTogQ29tcGFuaW9uU3RhdGU7XG4gICAgdHJ5IHtcbiAgICAgIHN0YXRlID0gYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKHRoaXMuYXBwLCBzcGVjKTtcbiAgICAgIHRoaXMuY29tcGFuaW9uU3RhdGVzLnNldChzcGVjLmlkLCBzdGF0ZSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICBzdGF0ZSA9IHsgaWQ6IHNwZWMuaWQsIGRpcjogJycsIGluc3RhbGxlZDogZmFsc2UsIHZlcnNpb246ICcnLCBlbmFibGVkOiBmYWxzZSwgYnJva2VuOiBmYWxzZSB9O1xuICAgIH1cbiAgICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHtcbiAgICAgIHRoaXMuaGlkZUZvckxhdW5jaCgpO1xuICAgICAgbmV3IENvbXBhbmlvbkluc3RhbGxNb2RhbCh7XG4gICAgICAgIGFwcDogdGhpcy5hcHAsXG4gICAgICAgIHNwZWMsXG4gICAgICAgIGJyb2tlbjogc3RhdGUuYnJva2VuLFxuICAgICAgICBvbkluc3RhbGxlZDogKCkgPT4gdGhpcy5sYXVuY2hDb21wYW5pb24oc3BlYyksXG4gICAgICB9KS5vcGVuKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIC8vIOOAjOW8gOWFs+WGmeedgOW8gOOAgeWunuS+i+WFtuWunuayoeWKoOi9veOAjeS5n+imgei1sOS4gOmBjeWQr+eUqO+8iOecn+acuuWunua1i+S8mueisOWIsO+8iVxuICAgIGNvbnN0IGxvYWRlZCA9ICEhKHRoaXMuYXBwIGFzIHVua25vd24gYXMgeyBwbHVnaW5zPzogeyBwbHVnaW5zPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfSB9KVxuICAgICAgLnBsdWdpbnM/LnBsdWdpbnM/LltzcGVjLmlkXTtcbiAgICBpZiAoIXN0YXRlLmVuYWJsZWQgfHwgIWxvYWRlZCkge1xuICAgICAgY29uc3Qgb2sgPSBhd2FpdCBlbmFibGVDb21wYW5pb24odGhpcy5hcHAsIHNwZWMpO1xuICAgICAgaWYgKCFvaykge1xuICAgICAgICBuZXcgTm90aWNlKGAke3NwZWMubmFtZX0g5bey5a6J6KOF77yM5L2G5rKh6IO96Ieq5Yqo5ZCv55So77ya5Yiw44CM6K6+572uIOKGkiDnrKzkuInmlrnmj5Lku7bjgI3ph4zlkK/nlKhgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpO1xuICB9XG5cbiAgLyoqIOiuqeS9jSDihpIg562J5a+55pa55ZG95Luk5rOo5YaMIOKGkiDmiafooYwgKi9cbiAgcHJpdmF0ZSBhc3luYyBsYXVuY2hDb21wYW5pb24oc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuaGlkZUZvckxhdW5jaCgpO1xuICAgIGNvbnN0IHJlYWR5ID0gYXdhaXQgd2FpdEZvckNvbW1hbmQodGhpcy5hcHAsIHNwZWMuY29tbWFuZCwgQ09NTUFORF9XQUlUX01TKTtcbiAgICBpZiAoIXJlYWR5KSB7XG4gICAgICBuZXcgTm90aWNlKGAke3NwZWMubmFtZX0g5bey5bCx57uq77yM5L2G5Li76Z2i5p2/5rKh6IO96Ieq5Yqo5omT5byA77ya5LuO5a6D6Ieq5bex55qE5L6n6L655qCP5Zu+5qCH5oiW5ZG95Luk6Z2i5p2/6L+b5YWlYCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBjb25zdCBjb21tYW5kcyA9ICh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgY29tbWFuZHM6IHsgZXhlY3V0ZUNvbW1hbmRCeUlkOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biB9IH0pLmNvbW1hbmRzO1xuICAgICAgY29tbWFuZHMuZXhlY3V0ZUNvbW1hbmRCeUlkKHNwZWMuY29tbWFuZCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgbmV3IE5vdGljZShg5omT5byAICR7c3BlYy5uYW1lfSDlpLHotKXvvJoke1N0cmluZygoZSBhcyBFcnJvcik/Lm1lc3NhZ2UgfHwgZSl9YCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoaWRlRm9yTGF1bmNoKCk6IHZvaWQge1xuICAgIHRoaXMuaG9zdC5jbG9zZSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDmlbDmja7vvIjlrr/kuLvlvaLmgIEgKyDpmpDol4/lhaXlj6PlhbHnlKjkuIDkuKogZGF0YS5qc29u77yJIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuICBnZXREYXRhKCk6IFBsdWdpbkRhdGEge1xuICAgIHJldHVybiB0aGlzLmRhdGE7XG4gIH1cblxuICBwYXRjaERhdGEocGF0Y2g6IFBhcnRpYWw8UGx1Z2luRGF0YT4pOiB2b2lkIHtcbiAgICB0aGlzLmRhdGEgPSB7IC4uLnRoaXMuZGF0YSwgLi4ucGF0Y2ggfTtcbiAgICB2b2lkIHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKS5jYXRjaCgoZSkgPT4gY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOS/neWtmOaVsOaNruWksei0pScsIGUpKTtcbiAgfVxuXG4gIC8qKiDpmpDol48v5pi+56S65LiA5Liq5YWl5Y+j77yI6K6+572u6aG15LiO5ZCO57ut5Y+z6ZSu6I+c5Y2V5YWx55So77yJICovXG4gIHNldEVudHJ5SGlkZGVuKGlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0cnkuc2V0SGlkZGVuKGlkLCBoaWRkZW4pO1xuICAgIHRoaXMucGF0Y2hEYXRhKHsgaGlkZGVuOiB0aGlzLnJlZ2lzdHJ5LmhpZGRlbklkcygpIH0pO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWFqOWxgOahpSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBpbnN0YWxsQnJpZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IGJyaWRnZTogQnpIb21lQnJpZGdlID0ge1xuICAgICAgdmVyc2lvbjogMSxcbiAgICAgIHJlZ2lzdGVyOiAoZW50cnk6IEJ6SG9tZUVudHJ5KSA9PiB7XG4gICAgICAgIHRoaXMucmVnaXN0cnkucmVnaXN0ZXIoZW50cnkpO1xuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgICAgfSxcbiAgICAgIHVucmVnaXN0ZXI6IChpZDogc3RyaW5nKSA9PiB7XG4gICAgICAgIHRoaXMucmVnaXN0cnkudW5yZWdpc3RlcihpZCk7XG4gICAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgdW5yZWdpc3Rlck93bmVyOiAob3duZXI6IHN0cmluZykgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXJCeU93bmVyKG93bmVyKTtcbiAgICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICAgIH0sXG4gICAgICBsaXN0OiAoKSA9PiB0aGlzLnJlZ2lzdHJ5Lmxpc3QoKSxcbiAgICAgIG9wZW46ICgpID0+IHRoaXMuaG9zdC5vcGVuKCksXG4gICAgfTtcbiAgICAod2luZG93IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW0JSSURHRV9LRVldID0gYnJpZGdlO1xuICB9XG59XG5cbi8qIC0tLS0tLS0tLS0tLS0tLS0g5ZG95Luk562J5b6FIC0tLS0tLS0tLS0tLS0tLS0gKi9cblxuaW50ZXJmYWNlIENvbW1hbmRzTGlrZSB7XG4gIGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGV4ZWN1dGVDb21tYW5kQnlJZD86IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xufVxuXG5mdW5jdGlvbiBjb21tYW5kUmVhZHkoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGNvbnN0IGNvbW1hbmRzID0gKGFwcCBhcyB7IGNvbW1hbmRzPzogQ29tbWFuZHNMaWtlIH0pPy5jb21tYW5kcz8uY29tbWFuZHM7XG4gIHJldHVybiAhIWNvbW1hbmRzICYmIE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChjb21tYW5kcywgaWQpO1xufVxuXG5mdW5jdGlvbiBzbGVlcChtczogbnVtYmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4gc2V0VGltZW91dChyZXNvbHZlLCBtcykpO1xufVxuXG5hc3luYyBmdW5jdGlvbiB3YWl0Rm9yQ29tbWFuZChhcHA6IHVua25vd24sIGlkOiBzdHJpbmcsIHRpbWVvdXRNczogbnVtYmVyKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIGNvbnN0IGRlYWRsaW5lID0gRGF0ZS5ub3coKSArIHRpbWVvdXRNcztcbiAgZG8ge1xuICAgIGlmIChjb21tYW5kUmVhZHkoYXBwLCBpZCkpIHJldHVybiB0cnVlO1xuICAgIGF3YWl0IHNsZWVwKDIwMCk7XG4gIH0gd2hpbGUgKERhdGUubm93KCkgPCBkZWFkbGluZSk7XG4gIHJldHVybiBjb21tYW5kUmVhZHkoYXBwLCBpZCk7XG59XG4iLCAiLyoqXG4gKiDlhaXlj6Pms6jlhozooajvvJpIb21lIOS4jeWGhee9ruS7u+S9leWfn++8jOWPquaUtuOAjOWIq+S6uue7meeahOWFpeWPo+OAjeOAglxuICpcbiAqIOS4pOS4quadpea6kO+8mlxuICogIDEuIOiHquWKqOWPkeeOsOKAlOKAlOWQr+WKqOaXtuaJq+S4gOmBjSBPYnNpZGlhbiDlkb3ku6TooajvvIzmiorlkITmj5Lku7bms6jlhoznmoQgYCotb3BlbmAg57G75ZG95LukXG4gKiAgICAg77yIYnog55qEIDIxIOS4quWfn+WFpeWPo+WwseaYr+i/meagt+adpeeahO+8ieaUtuaIkOWFpeWPo++8m1xuICogIDIuIOS4u+WKqOazqOWGjOKAlOKAlOWFtuS7luaPkuS7tumAmui/h+WFqOWxgOahpSBgd2luZG93LmJ6SG9tZS5yZWdpc3RlciguLi4pYCDmioroh6rlt7HnmoTlhaXlj6NcbiAqICAgICDvvIjlm77moIcgLyDlkI3np7AgLyDlkb3ku6TmiJblm57osIPvvInkuqTnu5kgSG9tZeOAglxuICpcbiAqIOazqOWGjOihqOWPqueuoeOAjOaUtuOAje+8jOS4jeeisCBET03vvJvorrDkuI3kvY/jgIznlKjmiLfpmpDol4/kuoblk6rkupvjgI3nlLHmj5Lku7bmlbDmja7lsYLotJ/otKPjgIJcbiAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUVudHJ5IHtcbiAgLyoqIOWUr+S4gCBpZO+8iOiHquWKqOWPkeeOsOeUqOWRveS7pCBpZO+8m+WklumDqOazqOWGjOeUqOWvueaWuee7meeahCBpZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCN77yb57y655yBIGJveCAqL1xuICBpY29uPzogc3RyaW5nO1xuICAvKiog5Zu+5qCH6aKc6Imy77yIYnog6aaW6aG15oyJ5Z+f6Imy552A6Imy77yb57y655yB57Sr77yJICovXG4gIGNvbG9yPzogc3RyaW5nO1xuICAvKiog5Ymv5qCH6aKY77ya5LiA5Y+l6K+d6K+06L+Z5Liq5YWl5Y+j5piv5bmy5Zib55qEICovXG4gIGRlc2M/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlkb3ku6QgaWTvvIjkuI4gcnVuIOS6jOmAieS4gO+8m+mDveacieaXtuS8mOWFiCBydW7vvIkgKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWbnuiwg++8iOWQjOi/m+eoi+aPkuS7tuWPr+ebtOaOpee7meWHveaVsO+8iSAqL1xuICBydW4/OiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgLyoqIOadpea6kOagh+etvu+8mmJ6IC8g5o+S5Lu2IGlkIC8g5omL5YqoICovXG4gIG93bmVyPzogc3RyaW5nO1xuICAvKiog5o6S5bqP5p2D6YeN77yI5bCP55qE5Zyo5YmN77yb57y655yB5oyJ5ZCN56ew77yJICovXG4gIG9yZGVyPzogbnVtYmVyO1xufVxuXG4vKiog6Ieq5Yqo5Y+R546w5pe255qE5ZG95Luk5Yik5a6a77ya5o+S5Lu25rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk5LiN5pS277yJICovXG5mdW5jdGlvbiBsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGlmICghKGJhcmUgPT09ICdvcGVuJyB8fCAvLW9wZW4kLy50ZXN0KGJhcmUpIHx8IC9eb3Blbi0vLnRlc3QoYmFyZSkpKSByZXR1cm4gZmFsc2U7XG4gIGlmICgvc2V0dGluZ3N8c2V0dXB8Z3VpZGV8Y2hhbmdlbG9nfGhlbHB8dmF1bHR8c2FuZGJveHxhbm90aGVyL2kudGVzdChiYXJlKSkgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuZXhwb3J0IGNsYXNzIEVudHJ5UmVnaXN0cnkge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgQnpIb21lRW50cnk+KCk7XG4gIHByaXZhdGUgaGlkZGVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cbiAgLyoqIOS4u+WKqOazqOWGjO+8iOmHjeWkjSBpZCDopobnm5bvvJtvd25lciDlj6/nlKjkuo7liIbnu4Qv5riF55CG77yJICovXG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmICghZW50cnk/LmlkIHx8ICFlbnRyeS5uYW1lKSByZXR1cm47XG4gICAgdGhpcy5lbnRyaWVzLnNldChlbnRyeS5pZCwge1xuICAgICAgaWNvbjogJ2JveCcsXG4gICAgICAuLi5lbnRyeSxcbiAgICAgIG93bmVyOiBlbnRyeS5vd25lciB8fCAnZXh0ZXJuYWwnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gIH1cblxuICB1bnJlZ2lzdGVyQnlPd25lcihvd25lcjogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBbaWQsIGVdIG9mIFsuLi50aGlzLmVudHJpZXNdKSB7XG4gICAgICBpZiAoZS5vd25lciA9PT0gb3duZXIpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgIH1cbiAgfVxuXG4gIGhhcyhpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5oYXMoaWQpO1xuICB9XG5cbiAgLyoqIOWFqOmDqOWFpeWPo++8iOaMiSBvcmRlciAvIOWQjeensOaOkuW6j++8jOmakOiXj+mhueS4jeWHuueOsO+8iSAqL1xuICBsaXN0KCk6IEJ6SG9tZUVudHJ5W10ge1xuICAgIGNvbnN0IGFsbCA9IFsuLi50aGlzLmVudHJpZXMudmFsdWVzKCldLmZpbHRlcigoZSkgPT4gIXRoaXMuaGlkZGVuLmhhcyhlLmlkKSk7XG4gICAgYWxsLnNvcnQoKGEsIGIpID0+IHtcbiAgICAgIGNvbnN0IG9hID0gYS5vcmRlciA/PyA5OTk7XG4gICAgICBjb25zdCBvYiA9IGIub3JkZXIgPz8gOTk5O1xuICAgICAgaWYgKG9hICE9PSBvYikgcmV0dXJuIG9hIC0gb2I7XG4gICAgICByZXR1cm4gYS5uYW1lLmxvY2FsZUNvbXBhcmUoYi5uYW1lLCAnemgtSGFucy1DTicpO1xuICAgIH0pO1xuICAgIHJldHVybiBhbGw7XG4gIH1cblxuICAvKiog5ZCr6ZqQ6JeP6aG577yI6K6+572uL+euoeeQhueVjOmdoueUqO+8iSAqL1xuICBhbGwoKTogQnpIb21lRW50cnlbXSB7XG4gICAgcmV0dXJuIFsuLi50aGlzLmVudHJpZXMudmFsdWVzKCldO1xuICB9XG5cbiAgaXNIaWRkZW4oaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmhpZGRlbi5oYXMoaWQpO1xuICB9XG5cbiAgc2V0SGlkZGVuKGlkOiBzdHJpbmcsIGhpZGRlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmIChoaWRkZW4pIHRoaXMuaGlkZGVuLmFkZChpZCk7XG4gICAgZWxzZSB0aGlzLmhpZGRlbi5kZWxldGUoaWQpO1xuICB9XG5cbiAgaGlkZGVuSWRzKCk6IHN0cmluZ1tdIHtcbiAgICByZXR1cm4gWy4uLnRoaXMuaGlkZGVuXTtcbiAgfVxuXG4gIHJlc3RvcmVIaWRkZW4oaWRzOiBzdHJpbmdbXSB8IHVuZGVmaW5lZCk6IHZvaWQge1xuICAgIHRoaXMuaGlkZGVuID0gbmV3IFNldChBcnJheS5pc0FycmF5KGlkcykgPyBpZHMubWFwKFN0cmluZykgOiBbXSk7XG4gIH1cblxuICAvKipcbiAgICog5LuOIE9ic2lkaWFuIOWRveS7pOihqOiHquWKqOaUtuWFpeWPo+OAglxuICAgKiDlj6rmlLbjgIzlt7Loo4Xmj5Lku7bjgI3ms6jlhoznmoTjgIzmiZPlvIDjgI3nsbvlkb3ku6TvvIjmoLjlv4Plkb3ku6TnmoTliY3nvIDkuI3lnKjmj5Lku7bmuIXljZXph4zvvIzlpKnnhLbmjpLpmaTvvInvvIxcbiAgICog5bey5rOo5YaM55qE5ZCMIGlkIOS4jeimhueblu+8iOWklumDqOazqOWGjOS8mOWFiO+8ie+8m2BleGNsdWRlYCDph4znmoTlkb3ku6TvvIjlhoXnva7phY3lpZfmj5Lku7bvvInkuI3ph43lpI3mlLbjgIJcbiAgICovXG4gIGRpc2NvdmVyKGFwcDogdW5rbm93biwgZXhjbHVkZT86IFJlYWRvbmx5U2V0PHN0cmluZz4pOiBudW1iZXIge1xuICAgIGNvbnN0IGEgPSBhcHAgYXMge1xuICAgICAgY29tbWFuZHM/OiB7IGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICAgIHBsdWdpbnM/OiB7IG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgfTtcbiAgICBjb25zdCBjb21tYW5kcyA9IGE/LmNvbW1hbmRzPy5jb21tYW5kcztcbiAgICBjb25zdCBtYW5pZmVzdHMgPSBhPy5wbHVnaW5zPy5tYW5pZmVzdHMgPz8ge307XG4gICAgY29uc3QgcGx1Z2luSWRzID0gbmV3IFNldChPYmplY3Qua2V5cyhtYW5pZmVzdHMpKTtcbiAgICBpZiAoIWNvbW1hbmRzIHx8IHR5cGVvZiBjb21tYW5kcyAhPT0gJ29iamVjdCcpIHJldHVybiAwO1xuICAgIGxldCBhZGRlZCA9IDA7XG4gICAgZm9yIChjb25zdCBbaWQsIHJhd10gb2YgT2JqZWN0LmVudHJpZXMoY29tbWFuZHMpKSB7XG4gICAgICBpZiAoZXhjbHVkZT8uaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBjbWQgPSByYXcgYXMgeyBuYW1lPzogc3RyaW5nOyBpY29uPzogc3RyaW5nIH0gfCBudWxsO1xuICAgICAgaWYgKCFjbWQgfHwgdHlwZW9mIGNtZC5uYW1lICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgICBjb25zdCBzZXAgPSBpZC5pbmRleE9mKCc6Jyk7XG4gICAgICBpZiAoc2VwIDw9IDApIGNvbnRpbnVlOyAvLyDmsqHmnInmj5Lku7bliY3nvIAgPSDmoLjlv4Plkb3ku6RcbiAgICAgIGNvbnN0IHByZWZpeCA9IGlkLnNsaWNlKDAsIHNlcCk7XG4gICAgICBpZiAoIXBsdWdpbklkcy5oYXMocHJlZml4KSkgY29udGludWU7XG4gICAgICBpZiAocHJlZml4ID09PSAnYnotaG9tZScpIGNvbnRpbnVlOyAvLyDkuI3mlLboh6rlt7FcbiAgICAgIGNvbnN0IGJhcmUgPSBpZC5zbGljZShzZXAgKyAxKTtcbiAgICAgIGlmICghbG9va3NMaWtlRW50cnlDb21tYW5kKGJhcmUpKSBjb250aW51ZTtcbiAgICAgIGlmICh0aGlzLmVudHJpZXMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICB0aGlzLnJlZ2lzdGVyKHtcbiAgICAgICAgaWQsXG4gICAgICAgIG5hbWU6IGNtZC5uYW1lLFxuICAgICAgICBpY29uOiBjbWQuaWNvbiB8fCAnYm94JyxcbiAgICAgICAgZGVzYzogYOadpeiHqiAke3ByZWZpeH1gLFxuICAgICAgICBjb21tYW5kOiBpZCxcbiAgICAgICAgb3duZXI6IHByZWZpeCxcbiAgICAgICAgb3JkZXI6IDEwMCxcbiAgICAgIH0pO1xuICAgICAgYWRkZWQrKztcbiAgICB9XG4gICAgcmV0dXJuIGFkZGVkO1xuICB9XG59XG5cbi8qKiDlhajlsYDmoaXvvJrlhbbku5bmj5Lku7blnKggb25sb2FkIOmHjOaLv+WIsCBIb21lIOaPkuS7tuWunuS+i+WQjueUqCAqL1xuZXhwb3J0IGludGVyZmFjZSBCekhvbWVCcmlkZ2Uge1xuICB2ZXJzaW9uOiAxO1xuICByZWdpc3RlcihlbnRyeTogQnpIb21lRW50cnkpOiB2b2lkO1xuICB1bnJlZ2lzdGVyKGlkOiBzdHJpbmcpOiB2b2lkO1xuICB1bnJlZ2lzdGVyT3duZXIob3duZXI6IHN0cmluZyk6IHZvaWQ7XG4gIGxpc3QoKTogQnpIb21lRW50cnlbXTtcbiAgb3BlbigpOiB2b2lkO1xufVxuXG5leHBvcnQgY29uc3QgQlJJREdFX0tFWSA9ICdiekhvbWUnO1xuIiwgIi8qKlxuICog5YWl5Y+j6Z2i5p2/77yaSG9tZSDllK/kuIDnmoTlhoXlrrnlvaLmgIHigJTigJTkuIDlvKDjgIzlhaXlj6PmuIXljZXjgI3jgIJcbiAqXG4gKiDmta7nqpfmjIkgYnog5YaF5a656aaW6aG155qE54mI5byP5aSN5Yi777ya5ZCM5qC355qEIDg4MMOXNjgwIOmdouadv+OAgeWQjOagt+eahOWRqOWOhuWktOihjOOAgVxuICog5ZCM5qC355qE5LiJ5qCPIGdyaWTvvIjlhaXlj6PliJcgLyDkuLvljLogLyDmj5DnpLrljaHvvInjgIHlkIzmoLfnmoTlhaXlj6PooYzkuI7lrZflj7fjgIJcbiAqIOW3ruWIq+WPquWcqOWGheWuue+8muWFpeWPo+adpeiHqiBFbnRyeVJlZ2lzdHJ577yM5LiN5om/6L295Lu75L2V5Z+f55qE5YaF5a6544CCXG4gKlxuICog57uT5p6E77yaXG4gKiAgIOaoquadoO+8iOaLluWKqOaNouWBnOmdoOW9ouaAge+8iVxuICogICDlpLTooYzvvJrmnKzlkajlkajljoYgKyDml6XmnJ/vvIjkuI4gYnog6aaW6aG15ZCM5qy+77yJXG4gKiAgIOS4ieagj++8muW3piA9IOWFpeWPo+ihjOWIl+ihqO+8m+S4rSA9IOeZveWNoeepuuaAge+8m+WPsyA9IOe0q+WNoe+8iOW9k+WJjeW9ouaAgeS4juaNouW9ouaAgeaPkOekuu+8iVxuICovXG5pbXBvcnQgeyBzZXRJY29uIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBCekhvbWVFbnRyeSB9IGZyb20gJy4vcmVnaXN0cnknO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBhbmVsQXBpIHtcbiAgZW50cmllcygpOiBCekhvbWVFbnRyeVtdO1xuICBydW4oZW50cnk6IEJ6SG9tZUVudHJ5KTogdm9pZDtcbiAgLyoqIOihjOWwvueBsOWtl++8muWklumDqOaPkuS7tueahOWuieijheeKtuaAgeS8mOWFiOS6juWJr+mimCAqL1xuICBiYWRnZT8oZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nO1xuICAvKiog6K+l6KGM5piv5ZCm54Gw5YyW77yI5aSW6YOo5o+S5Lu25rKh6KOF5aW977yJICovXG4gIGRpbT8oZW50cnk6IEJ6SG9tZUVudHJ5KTogYm9vbGVhbjtcbn1cblxuY29uc3QgV0VFS0RBWVMgPSBbJ+S4gCcsICfkuownLCAn5LiJJywgJ+WbmycsICfkupQnLCAn5YWtJywgJ+aXpSddO1xuXG5leHBvcnQgY2xhc3MgUGFuZWwge1xuICByb290OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFwaTogUGFuZWxBcGk7XG4gIHByaXZhdGUgcXVlcnkgPSAnJztcbiAgcHJpdmF0ZSBob3N0TGFiZWwgPSAn5rWu56qXJztcbiAgcHJpdmF0ZSBzZWxlY3RlZERheSA9IDA7XG5cbiAgY29uc3RydWN0b3IoYXBpOiBQYW5lbEFwaSkge1xuICAgIHRoaXMuYXBpID0gYXBpO1xuICB9XG5cbiAgLyoqIOW7uuague+8iOW5guetie+8ie+8m+i/lOWbnuWGheWuueaguSAqL1xuICBlbnN1cmUoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnJvb3Q/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5yb290O1xuICAgIGNvbnN0IHJvb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByb290LmNsYXNzTmFtZSA9ICdiei1ob21lLWhvc3QnO1xuICAgIHJvb3QuaW5uZXJIVE1MID0gdGhpcy5mcmFtZUh0bWwoKTtcbiAgICB0aGlzLnJvb3QgPSByb290O1xuICAgIHRoaXMuYmluZChyb290KTtcbiAgICB0aGlzLnBhaW50V2VlaygpO1xuICAgIHRoaXMuaW5zdGFsbFRpbHQocm9vdCk7XG4gICAgdGhpcy5yZW5kZXIoKTtcbiAgICByZXR1cm4gcm9vdDtcbiAgfVxuXG4gIC8qKiDlt7Llu7rlpb3nmoTmoLnvvIjlj6/og73kuI3lnKggRE9NIOmHjO+8iSAqL1xuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5yb290O1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLnJvb3Q/LnJlbW92ZSgpO1xuICAgIHRoaXMucm9vdCA9IG51bGw7XG4gIH1cblxuICBzZXRIb3N0TGFiZWwobGFiZWw6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuaG9zdExhYmVsID0gbGFiZWw7XG4gICAgY29uc3QgZWwgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1ub3cnKTtcbiAgICBpZiAoZWwpIGVsLnRleHRDb250ZW50ID0gYOW9k+WJje+8miR7bGFiZWx9YDtcbiAgfVxuXG4gIC8qKiDph43mlrDmuLLmn5PvvIjms6jlhozooajlj5jljJYgLyDmkJzntKIgLyDmmL7npLrml7bvvIkgKi9cbiAgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnJvb3Q7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iei1ob21lLWVudHJpZXMnKTtcbiAgICBpZiAoIWxpc3QpIHJldHVybjtcbiAgICBjb25zdCBhbGwgPSB0aGlzLmFwaS5lbnRyaWVzKCk7XG4gICAgY29uc3QgcSA9IHRoaXMucXVlcnkudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3Qgc2hvd24gPSBxXG4gICAgICA/IGFsbC5maWx0ZXIoKGUpID0+IGUubmFtZS50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEpIHx8IChlLmRlc2MgfHwgJycpLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkpXG4gICAgICA6IGFsbDtcbiAgICBjb25zdCBjb3VudCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iei1ob21lLW4nKTtcbiAgICBpZiAoY291bnQpIGNvdW50LnRleHRDb250ZW50ID0gU3RyaW5nKHNob3duLmxlbmd0aCk7XG4gICAgaWYgKCFzaG93bi5sZW5ndGgpIHsgICAgICBsaXN0LmlubmVySFRNTCA9IHRoaXMuZW1wdHlIdG1sKHEsIGFsbC5sZW5ndGgpO1xuICAgICAgY29uc3QgZW1wdHkgPSBsaXN0LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1lbXB0eScpO1xuICAgICAgaWYgKGVtcHR5KSBzZXRJY29uKGVtcHR5LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVtcHR5LWljJykgYXMgSFRNTEVsZW1lbnQsIHEgPyAnc2VhcmNoLXgnIDogJ2luYm94Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGxpc3QuaW5uZXJIVE1MID0gc2hvd24ubWFwKChlKSA9PiB0aGlzLmVudHJ5SHRtbChlKSkuam9pbignJyk7XG4gICAgZm9yIChjb25zdCBidG4gb2YgQXJyYXkuZnJvbShsaXN0LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1lcm93JykpKSB7XG4gICAgICBjb25zdCBpZCA9IGJ0bi5kYXRhc2V0LmVudHJ5SWQgfHwgJyc7XG4gICAgICBjb25zdCBlbnRyeSA9IGFsbC5maW5kKChlKSA9PiBlLmlkID09PSBpZCk7XG4gICAgICBpZiAoZW50cnkpIHNldEljb24oYnRuLnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWVpYycpIGFzIEhUTUxFbGVtZW50LCBlbnRyeS5pY29uIHx8ICdib3gnKTtcbiAgICB9XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWGhemDqCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBmcmFtZUh0bWwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiBjbGFzcz1cImJ6LWhvbWUtcGFuZWxcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6LWhvbWUtZ3JpcFwiIHJvbGU9XCJidXR0b25cIiBhcmlhLWxhYmVsPVwi5ouW5Yqo5YiH5o2i5YGc6Z2g5b2i5oCBXCIgdGl0bGU9XCLmi5bliqjvvJrmta7nqpcgLyDlt6bmoI/pobUgLyDlj7PmoI/pobUgLyDmoIfnrb7pobUgLyDlupXmoI8gLyDngbXliqjlsptcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtZ3JpcC1iYXJcIj48L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8aGVhZGVyIGNsYXNzPVwiYnotaG9tZS1oZWFkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6LWhvbWUtd2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLmnKzlkahcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnotaG9tZS1kYXRlXCI+JHt0aGlzLmRhdGVUZXh0KCl9PC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJiei1ob21lLWNsb3NlXCIgZGF0YS1ob21lLWNsb3NlIGFyaWEtbGFiZWw9XCLlhbPpl61cIiB0aXRsZT1cIuWFs+mXrVwiPjwvYnV0dG9uPlxuICAgICAgICA8L2hlYWRlcj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6LWhvbWUtYm9keVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLWdyaWRcIj5cbiAgICAgICAgICAgIDxzZWN0aW9uIGNsYXNzPVwiYnotaG9tZS1lbnRyaWVzXCIgcm9sZT1cImxpc3RcIiBhcmlhLWxhYmVsPVwi5YWl5Y+jXCI+PC9zZWN0aW9uPlxuICAgICAgICAgICAgPHNlY3Rpb24gY2xhc3M9XCJiei1ob21lLWZsb3cgYnotaG9tZS1tYWluXCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLWZsb3ctZW1wdHlcIj5cbiAgICAgICAgICAgICAgICA8Yj7lhaXlj6Ppg73lnKjlt6bovrnjgII8L2I+PGJyIC8+XG4gICAgICAgICAgICAgICAg54K55LiA6KGM5omT5byA5a+55bqU5Yqf6IO977yb5rKh6KOF5aW955qE6KGM5Lya54Gw5o6J77yM54K55LiA5LiL5bCx6IO96KOF44CCXG4gICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPC9zZWN0aW9uPlxuICAgICAgICAgICAgPGFzaWRlIGNsYXNzPVwiYnotaG9tZS1uZXh0XCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLXByXCI+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6LWhvbWUtcHItaFwiPuaNouW9ouaAgTwvZGl2PlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiei1ob21lLXByLWJvZHlcIj7mi5bkvY/pobbpg6jmqKrmnaDvvIzmnb7miYvokL3lnKjkvqfmoI/jgIHmoIfnrb7pobXjgIHlupXmoI/miJbngbXliqjlspvjgII8L2Rpdj5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnotaG9tZS1wci1nbyBiei1ob21lLW5vd1wiPuW9k+WJje+8mua1rueqlzwvZGl2PlxuICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvYXNpZGU+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgd2Vla0h0bWwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gV0VFS0RBWVMubWFwKChuYW1lLCBpKSA9PiBgXG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6LWhvbWUtd2tcIiBkYXRhLWRheT1cIiR7aX1cIiBhcmlhLWxhYmVsPVwi5ZGoJHtuYW1lfVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtd2stblwiPiR7bmFtZX08L3NwYW4+PGk+PC9pPlxuICAgICAgPC9idXR0b24+YCkuam9pbignJyk7XG4gIH1cblxuICBwcml2YXRlIGRhdGVUZXh0KCk6IHN0cmluZyB7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICBjb25zdCBsYWJlbCA9IGDlkagke1dFRUtEQVlTWyhub3cuZ2V0RGF5KCkgKyA2KSAlIDddfWA7XG4gICAgY29uc3QgcGFkID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcbiAgICByZXR1cm4gYCR7bm93LmdldEZ1bGxZZWFyKCl9LSR7cGFkKG5vdy5nZXRNb250aCgpICsgMSl9LSR7cGFkKG5vdy5nZXREYXRlKCkpfSAke2xhYmVsfSDCtyAke3BhZChub3cuZ2V0SG91cnMoKSl9OiR7cGFkKG5vdy5nZXRNaW51dGVzKCkpfWA7XG4gIH1cblxuICAvKiog5LuK5aSp6auY5Lqu77yI5LiOIGJ6IOmmlumhteWQjOS4gOWll+exu+WQje+8mi0taGl0IOacieWKqOmdmSAvIC0tc2VsIOmAieS4re+8iSAqL1xuICBwcml2YXRlIHBhaW50V2VlaygpOiB2b2lkIHtcbiAgICBjb25zdCB0b2RheSA9IChuZXcgRGF0ZSgpLmdldERheSgpICsgNikgJSA3O1xuICAgIHRoaXMuc2VsZWN0ZWREYXkgPSB0b2RheTtcbiAgICB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS13aycpLmZvckVhY2goKGVsKSA9PiB7XG4gICAgICBjb25zdCBkYXkgPSBOdW1iZXIoZWwuZGF0YXNldC5kYXkgfHwgMCk7XG4gICAgICBlbC5jbGFzc0xpc3QudG9nZ2xlKCdiei1ob21lLXdrLS1zZWwnLCBkYXkgPT09IHRvZGF5KTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiDlj7PmoI/mj5DnpLrljaHvvJozRCDlgL7mlpwgKyDot5/miYvlhYnmlpHvvIhieiDpppbpobXmmI7lpKnpooTlkYrljaHlkIzmrL7liqjmlYjvvIkgKi9cbiAgcHJpdmF0ZSBpbnN0YWxsVGlsdChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGNhcmQgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1wcicpO1xuICAgIGlmICghY2FyZCkgcmV0dXJuO1xuICAgIGNhcmQuY2xhc3NMaXN0LmFkZCgnYnotaG0tdGlsdCcpO1xuICAgIGNvbnN0IGdsYXJlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZ2xhcmUuY2xhc3NOYW1lID0gJ2J6LWhtLWdsYXJlJztcbiAgICBjYXJkLmFwcGVuZENoaWxkKGdsYXJlKTtcbiAgICBpZiAoISh3aW5kb3cubWF0Y2hNZWRpYT8uKCcoaG92ZXI6IGhvdmVyKScpLm1hdGNoZXMgPz8gZmFsc2UpKSByZXR1cm47XG4gICAgY2FyZC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBjb25zdCByID0gY2FyZC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGNvbnN0IHB4ID0gKGUuY2xpZW50WCAtIHIubGVmdCkgLyBNYXRoLm1heCgxLCByLndpZHRoKTtcbiAgICAgIGNvbnN0IHB5ID0gKGUuY2xpZW50WSAtIHIudG9wKSAvIE1hdGgubWF4KDEsIHIuaGVpZ2h0KTtcbiAgICAgIGNhcmQuc3R5bGUuc2V0UHJvcGVydHkoJy0tZ3gnLCBgJHtNYXRoLnJvdW5kKHB4ICogMTAwKX0lYCk7XG4gICAgICBjYXJkLnN0eWxlLnNldFByb3BlcnR5KCctLWd5JywgYCR7TWF0aC5yb3VuZChweSAqIDEwMCl9JWApO1xuICAgICAgY2FyZC5zdHlsZS50cmFuc2Zvcm0gPSBgcGVyc3BlY3RpdmUoNzAwcHgpIHJvdGF0ZVgoJHsoKDAuNSAtIHB5KSAqIDYpLnRvRml4ZWQoMil9ZGVnKSByb3RhdGVZKCR7KChweCAtIDAuNSkgKiA2KS50b0ZpeGVkKDIpfWRlZylgO1xuICAgIH0pO1xuICAgIGNhcmQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4ge1xuICAgICAgY2FyZC5zdHlsZS50cmFuc2Zvcm0gPSAnJztcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZW50cnlIdG1sKGU6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgICBjb25zdCBkaW0gPSB0aGlzLmFwaS5kaW0/LihlKSA9PT0gdHJ1ZTtcbiAgICBjb25zdCBiYWRnZSA9IHRoaXMuYXBpLmJhZGdlPy4oZSkgfHwgZS5kZXNjIHx8ICcnO1xuICAgIHJldHVybiBgXG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6LWhvbWUtZXJvdyR7ZGltID8gJyBiei1ob21lLWVyb3ctLWRpbScgOiAnJ31cIiByb2xlPVwibGlzdGl0ZW1cIiBkYXRhLWVudHJ5LWlkPVwiJHtlc2NhcGVBdHRyKGUuaWQpfVwiIHRpdGxlPVwiJHtlc2NhcGVBdHRyKGUuZGVzYyB8fCBlLm5hbWUpfVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtZG90JHtkaW0gPyAnIGJ6LWhvbWUtZG90LS1vZmYnIDogJyd9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtZWljXCIke2UuY29sb3IgPyBgIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVBdHRyKGUuY29sb3IpfVwiYCA6ICcnfSBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnotaG9tZS1lbm1cIj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnotaG9tZS1lY3RcIj4ke2VzY2FwZUh0bWwoYmFkZ2UpfTwvc3Bhbj5cbiAgICAgIDwvYnV0dG9uPmA7XG4gIH1cblxuICBwcml2YXRlIGVtcHR5SHRtbChxOiBzdHJpbmcsIHRvdGFsOiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGlmICh0b3RhbCA+IDAgJiYgcSkge1xuICAgICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnotaG9tZS1lbXB0eVwiPjxzcGFuIGNsYXNzPVwiYnotaG9tZS1lbXB0eS1pY1wiPjwvc3Bhbj48c3BhbiBjbGFzcz1cImJ6LWhvbWUtZW1wdHktdFwiPuayoeacieWMuemFjeOAjCR7ZXNjYXBlSHRtbChxKX3jgI3nmoTlhaXlj6M8L3NwYW4+PC9kaXY+YDtcbiAgICB9XG4gICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwiYnotaG9tZS1lbXB0eVwiPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiei1ob21lLWVtcHR5LWljXCI+PC9zcGFuPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiei1ob21lLWVtcHR5LXRcIj7ov5jmsqHmnInlhaXlj6M8L3NwYW4+XG4gICAgICA8c3BhbiBjbGFzcz1cImJ6LWhvbWUtZW1wdHktZFwiPuWFtuS7luaPkuS7tuWPr+eUqCA8Y29kZT53aW5kb3cuYnpIb21lLnJlZ2lzdGVyKHsgaWQsIG5hbWUsIGljb24sIGNvbW1hbmQgfSk8L2NvZGU+IOazqOWGjO+8m+ijheS6hiBieiDkvJroh6rliqjmlLblroPnmoTln5/lhaXlj6PjgII8L3NwYW4+XG4gICAgPC9kaXY+YDtcbiAgfVxuXG4gIHByaXZhdGUgYmluZChyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGNsb3NlQnRuID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtY2xvc2UnKTtcbiAgICBpZiAoY2xvc2VCdG4pIHNldEljb24oY2xvc2VCdG4sICd4Jyk7XG4gICAgcm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmJ6LWhvbWUtd2snKS5mb3JFYWNoKChlbCkgPT4ge1xuICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWREYXkgPSBOdW1iZXIoZWwuZGF0YXNldC5kYXkgfHwgMCk7XG4gICAgICAgIHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iei1ob21lLXdrJykuZm9yRWFjaCgoeCkgPT4ge1xuICAgICAgICAgIHguY2xhc3NMaXN0LnRvZ2dsZSgnYnotaG9tZS13ay0tc2VsJywgeCA9PT0gZWwpO1xuICAgICAgICB9KTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgY29uc3QgYnRuID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0KCcuYnotaG9tZS1lcm93JykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgICAgaWYgKCFidG4pIHJldHVybjtcbiAgICAgIGNvbnN0IGlkID0gYnRuLmRhdGFzZXQuZW50cnlJZCB8fCAnJztcbiAgICAgIGNvbnN0IGVudHJ5ID0gdGhpcy5hcGkuZW50cmllcygpLmZpbmQoKHgpID0+IHguaWQgPT09IGlkKTtcbiAgICAgIGlmIChlbnRyeSkgdGhpcy5hcGkucnVuKGVudHJ5KTtcbiAgICB9KTtcbiAgfVxufVxuXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocylcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcbiAgICAucmVwbGFjZSgvPi9nLCAnJmd0OycpXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xufVxuXG5mdW5jdGlvbiBlc2NhcGVBdHRyKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBlc2NhcGVIdG1sKHMpO1xufVxuIiwgIi8qKlxuICog5a6/5Li7566h55CG5Zmo77ya5oqK5ZCM5LiA5Lu95YWl5Y+j6Z2i5p2/77yILmJ6LWhvbWUtaG9zdO+8ieWBnOmdoOWIsCBPYnNpZGlhbiDlkITlpITjgIJcbiAqXG4gKiDlvaLmgIHvvJpcbiAqICAtIGZsb2F0ICAgICAg6Ieq55Sx5rWu56qX77yI5Y+v5ouW5Yqo44CB5Y+v57yp5pS+44CB5L2N572u6K6w5b+G77yJXG4gKiAgLSBsZWZ0L3JpZ2h0IOWOn+eUn+S+p+i+ueagj+mhte+8iEl0ZW1WaWV3IGxlYWbvvIzlj6/ooqvljp/nlJ/mi5blh7rmnaXvvIlcbiAqICAtIHRhYiAgICAgICAg5Y6f55Sf5qCH562+6aG177yISXRlbVZpZXcgbGVhZu+8iVxuICogIC0gZG9jayAgICAgICDlupXpg6jlt6XlhbfmnaHvvIhtYWNPUyBEb2NrIOW8j++8iVxuICogIC0gaXNsYW5kICAgICDpobbpg6jngbXliqjlsptcbiAqICAtIGVkZ2UtbGVmdCAvIGVkZ2UtcmlnaHQgIOS+p+agj+WFs+mXreaXtueahOi0tOi+ueiHquWKqOaYvumakFxuICogIC0gcmliYm9uICAgICDlt6bkvqflm77moIfljLpcbiAqICAtIHN0YXR1cyAgICAg54q25oCB5qCPXG4gKiAgLSBoZWFkZXIgICAgIOagh+etvumhteWPs+S4iuinkuaTjeS9nOWbvuagh+WMulxuICpcbiAqIOaLluWKqOWFpeWPo+aYr+mdouadv+mhtumDqOeahOaoquadoO+8iC5iei1ob21lLWdyaXDvvInvvJrmi5bliqjml7bpgJDljLrpq5jkuq7vvIzmnb7miYvlsLHmkKzlrrbvvJtcbiAqIOaQrOWutuWPquenu+WKqOWQjOS4gOS4qiBET00g6IqC54K577yM5LiN6YeN5bu65YaF5a6544CCXG4gKi9cbmltcG9ydCB0eXBlIHsgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IE5vdGljZSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuLi9yZWdpc3RyeSc7XG5pbXBvcnQgdHlwZSB7IFBhbmVsIH0gZnJvbSAnLi4vcGFuZWwnO1xuaW1wb3J0IHsgSE9NRV9WSUVXX1RZUEUsIEhvbWVWaWV3IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IHR5cGUgSG9zdEtpbmQgPVxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcbiAgfCAnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UtbGVmdCcgfCAnZWRnZS1yaWdodCdcbiAgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic7XG5cbmNvbnN0IEtJTkRfTkFNRTogUmVjb3JkPEhvc3RLaW5kLCBzdHJpbmc+ID0ge1xuICBmbG9hdDogJ+a1rueqlycsXG4gIGxlZnQ6ICflt6bmoI/pobUnLFxuICByaWdodDogJ+WPs+agj+mhtScsXG4gIHRhYjogJ+agh+etvumhtScsXG4gIGJvdHRvbTogJ+W6leagjycsXG4gIGlzbGFuZDogJ+eBteWKqOWymycsXG4gICdlZGdlLWxlZnQnOiAn5bem6LS06L65JyxcbiAgJ2VkZ2UtcmlnaHQnOiAn5Y+z6LS06L65JyxcbiAgcmliYm9uOiAn5Zu+5qCH5Yy6JyxcbiAgc3RhdHVzYmFyOiAn54q25oCB5qCPJyxcbiAgaGVhZGVyOiAn6aG155yJ5Zu+5qCHJyxcbn07XG5cbi8qKiDml6fniYggZGF0YS5qc29uIOmHjOeahOW9ouaAgSBpZO+8iGRvY2sgLyBzdGF0dXPvvInihpIg546w6KGMIGlk77yM6K+75Yiw5pe26Z2Z6buY6L+B56e7ICovXG5jb25zdCBMRUdBQ1lfS0lORDogUmVjb3JkPHN0cmluZywgSG9zdEtpbmQ+ID0ge1xuICBkb2NrOiAnYm90dG9tJyxcbiAgc3RhdHVzOiAnc3RhdHVzYmFyJyxcbn07XG5cbmludGVyZmFjZSBIb3N0RGF0YSB7XG4gIGtpbmQ/OiBIb3N0S2luZDtcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xufVxuXG5pbnRlcmZhY2UgRHJvcFpvbmUge1xuICBraW5kOiBIb3N0S2luZDtcbiAgcmVjdD86IERPTVJlY3Q7XG59XG5cbmV4cG9ydCBjbGFzcyBIb3N0TWFuYWdlciB7XG4gIGtpbmQ6IEhvc3RLaW5kID0gJ2Zsb2F0JztcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwYW5lbDogUGFuZWw7XG4gIHByaXZhdGUgZmxvYXRQb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0TGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2hlbGY6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZ2hvc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZzoge1xuICAgIHBvaW50ZXJJZDogbnVtYmVyO1xuICAgIHN0YXJ0WDogbnVtYmVyO1xuICAgIHN0YXJ0WTogbnVtYmVyO1xuICAgIG9yaWdpbjogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9O1xuICAgIG1vdmVkOiBib29sZWFuO1xuICAgIGZyb21GbG9hdDogYm9vbGVhbjtcbiAgICByb290OiBIVE1MRWxlbWVudDtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90dG9tRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNsYW5kRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZWRnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVkZ2VDbG9zZVRpbWVyID0gMDtcbiAgcHJpdmF0ZSByaWJib25FbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGF0dXNiYXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBoZWFkZXJWaWV3cyA9IG5ldyBTZXQ8dW5rbm93bj4oKTtcbiAgcHJpdmF0ZSBoZWFkZXJBY3Rpb25zOiBIVE1MRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlc2NIYW5kbGVyOiAoKGU6IEtleWJvYXJkRXZlbnQpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IocGx1Z2luOiBCekhvbWVQbHVnaW4sIHBhbmVsOiBQYW5lbCkge1xuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIHRoaXMucGFuZWwgPSBwYW5lbDtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0IGFwcCgpOiBhbnkge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi5hcHA7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDnlJ/lkb3lkajmnJ8gPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5ZCv5Yqo5oGi5aSN77ya5Y+q5oyC5bi46am75b2i5oCB77yI5bqV5qCPIC8g54G15Yqo5bKbIC8g6LS06L65IC8g5Zu+5qCH5YWl5Y+j77yJ77yM5YaF5a655LiN6Ieq5Yqo5omT5byAICovXG4gIGFzeW5jIHJlc3RvcmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IHRoaXMucGx1Z2luLmdldERhdGEoKSBhcyBIb3N0RGF0YTtcbiAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH07XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICBjb25zdCBraW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gcmF3KSBhcyBIb3N0S2luZCB8ICcnO1xuICAgIGlmICgha2luZCkgcmV0dXJuO1xuICAgIHRoaXMua2luZCA9IGtpbmQgYXMgSG9zdEtpbmQ7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nKSB0aGlzLm1vdW50Qm90dG9tKCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JykgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1yaWdodCcpIHRoaXMubW91bnRFZGdlKCdyaWdodCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIHRoaXMubW91bnRIZWFkZXJFbnRyeSgpO1xuICB9XG5cbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xuICBvcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5vcGVuRWRnZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICBjYXNlICdib3R0b20nOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBpc1Zpc2libGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIgJiYgcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSB7XG4gICAgICByZXR1cm4gdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgIT09ICdub25lJztcbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmta7nqpcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBzaG93RmxvYXQoKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLmVuc3VyZUZsb2F0TGF5ZXIoKTtcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcbiAgICBsYXllci5zdHlsZS5kaXNwbGF5ID0gJyc7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWZsb2F0Jyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5mbG9hdFBvcyk7XG4gICAgZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgIH1cbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUUuZmxvYXQpO1xuICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGlkZUZsb2F0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIpIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIHRoaXMucmVtb3ZlRXNjKCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZUZsb2F0TGF5ZXIoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXI/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5mbG9hdExheWVyO1xuICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZmxvYXQtbGF5ZXInO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xuICAgIHRoaXMuZmxvYXRMYXllciA9IGxheWVyO1xuICAgIHJldHVybiBsYXllcjtcbiAgfVxuXG4gIHByaXZhdGUgYXBwbHlGbG9hdFBvcyhyb290OiBIVE1MRWxlbWVudCwgcG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9IGAke01hdGgucm91bmQocG9zLngpfXB4YDtcbiAgICByb290LnN0eWxlLnRvcCA9IGAke01hdGgucm91bmQocG9zLnkpfXB4YDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWOn+eUn+S+p+agjyAvIOagh+etvumhtSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIGFzeW5jIG9wZW5TaWRlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJyk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICBjb25zdCBsZWFmID0gYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmVuc3VyZVNpZGVMZWFmKEhPTUVfVklFV19UWVBFLCBzaWRlLCB7XG4gICAgICBhY3RpdmU6IHRydWUsXG4gICAgICByZXZlYWw6IHRydWUsXG4gICAgfSk7XG4gICAgYXdhaXQgdGhpcy5lbnN1cmVWaWV3KGxlYWYpO1xuICAgIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykgdGhpcy5hdHRhY2hUb1ZpZXcobGVhZi52aWV3KTtcbiAgICB0aGlzLmtpbmQgPSBzaWRlO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5UYWIoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIC8vIOWPquWkjeeUqOS4u+WMuuWfn+eahOmmlumhteagh+etvu+8m+S+p+agj+mHjOmCo+S7veS4jeeul++8iOWQpuWImeOAjOaLluWIsOagh+etvuagj+OAjeS8muaKiumdouadv+eVmeWcqOS+p+agj++8iVxuICAgIGNvbnN0IGV4aXN0aW5nID0gKHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoSE9NRV9WSUVXX1RZUEUpIGFzIFdvcmtzcGFjZUxlYWZbXSlcbiAgICAgIC5maW5kKChsKSA9PiB0aGlzLnNpZGVPZihsKSA9PT0gbnVsbCk7XG4gICAgY29uc3QgbGVhZjogV29ya3NwYWNlTGVhZiA9IGV4aXN0aW5nID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcbiAgICBlbHNlIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogSE9NRV9WSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KSB0aGlzLmF0dGFjaFRvVmlldyhsZWFmLnZpZXcpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKGxlYWYpO1xuICAgIHRoaXMua2luZCA9ICd0YWInO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdExhYmVsKEtJTkRfTkFNRS50YWIpO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IEhPTUVfVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOinhuWbvuaJk+W8gO+8mumdouadv+agueaQrOi/m+inhuWbvuWuueWZqCAqL1xuICBhdHRhY2hUb1ZpZXcodmlldzogSG9tZVZpZXcpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSB2aWV3LmNvbnRlbnRFbCkgdmlldy5jb250ZW50RWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICBjb25zdCBsZWFmID0gKHZpZXcgYXMgdW5rbm93biBhcyB7IGxlYWY/OiBXb3Jrc3BhY2VMZWFmIH0pLmxlYWY7XG4gICAgdGhpcy5raW5kID0gbGVhZiA/ICh0aGlzLnNpZGVPZihsZWFmKSA/PyAndGFiJykgOiAndGFiJztcbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUVbdGhpcy5raW5kXSk7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog6KeG5Zu+5YWz6Zet77yI55So5oi354K5IMOXIC8g5o+S5Lu25Y246L2977yJ77ya6Z2i5p2/5qC55YWI5a+E5a2Y77yM5LiN6ZSA5q+BICovXG4gIGRldGFjaEZyb21WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKHJvb3QgJiYgdmlldy5jb250ZW50RWwuY29udGFpbnMocm9vdCkpIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBwcml2YXRlIHNpZGVPZihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogJ2xlZnQnIHwgJ3JpZ2h0JyB8IG51bGwge1xuICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IGNvbnRhaW5lckVsPzogSFRNTEVsZW1lbnQgfSkuY29udGFpbmVyRWw7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0JykpIHJldHVybiAnbGVmdCc7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSByZXR1cm4gJ3JpZ2h0JztcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW6lemDqCBEb2NrID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRCb3R0b20oKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKHRoaXMuYm90dG9tRWw/LmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgY29uc3QgZG9jayA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGl0ZW1zLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtcyc7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMucGx1Z2luLnJlZ2lzdHJ5Lmxpc3QoKS5zbGljZSgwLCAxMikpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSc7XG4gICAgICBidG4udGl0bGUgPSBlLm5hbWU7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgZS5uYW1lKTtcbiAgICAgIGNvbnN0IGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWljJztcbiAgICAgIGlmIChlLmNvbG9yKSBpYy5zdHlsZS5jb2xvciA9IGUuY29sb3I7XG4gICAgICBzZXRJY29uKGljLCBlLmljb24gfHwgJ2JveCcpO1xuICAgICAgYnRuLmFwcGVuZENoaWxkKGljKTtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChldikgPT4ge1xuICAgICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgdGhpcy5ydW5FbnRyeShlKTtcbiAgICAgIH0pO1xuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG4gICAgY29uc3QgaG9tZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIGhvbWUudHlwZSA9ICdidXR0b24nO1xuICAgIGhvbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0gYnotaG9tZS1ib3R0b20taXRlbS0taG9tZSc7XG4gICAgaG9tZS50aXRsZSA9ICflhaXlj6MnO1xuICAgIGhvbWUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGNvbnN0IGhpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBoaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWljJztcbiAgICBzZXRJY29uKGhpYywgJ2xheW91dC1ncmlkJyk7XG4gICAgaG9tZS5hcHBlbmRDaGlsZChoaWMpO1xuICAgIGhvbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICB9KTtcbiAgICBkb2NrLmFwcGVuZChpdGVtcywgaG9tZSk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChkb2NrKTtcbiAgICB0aGlzLmJvdHRvbUVsID0gZG9jaztcbiAgICB0aGlzLmtpbmQgPSAnYm90dG9tJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmhtumDqOeBteWKqOWymyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICh0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGlzbGFuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGlzbGFuZC5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQnO1xuICAgIGlzbGFuZC50aXRsZSA9ICflhaXlj6MnO1xuICAgIGlzbGFuZC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcbiAgICBjb25zdCBkb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgZG90LmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC1kb3QnO1xuICAgIGNvbnN0IHRpbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgdGltZS5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtdGltZSc7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICB0aW1lLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG5vdy5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhub3cuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHN1Yi5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtc3ViJztcbiAgICBzdWIudGV4dENvbnRlbnQgPSBgJHt0aGlzLnBsdWdpbi5yZWdpc3RyeS5saXN0KCkubGVuZ3RofSDkuKrlhaXlj6NgO1xuICAgIGlzbGFuZC5hcHBlbmQoZG90LCB0aW1lLCBzdWIpO1xuICAgIGlzbGFuZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaXNsYW5kKTtcbiAgICB0aGlzLmlzbGFuZEVsID0gaXNsYW5kO1xuICAgIHRoaXMua2luZCA9ICdpc2xhbmQnO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6LS06L656Ieq5Yqo5pi+6ZqQID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRFZGdlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiB2b2lkIHtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICBpZiAodGhpcy5lZGdlRWw/LmlzQ29ubmVjdGVkKSB7XG4gICAgICBpZiAodGhpcy5raW5kID09PSBgZWRnZS0ke3NpZGV9YCkgcmV0dXJuO1xuICAgICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2VkZ2UnKTtcbiAgICB9XG4gICAgY29uc3QgZWRnZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGVkZ2UuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZWRnZSBiei1ob21lLWVkZ2UtLSR7c2lkZX1gO1xuICAgIGNvbnN0IHJhaWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByYWlsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcmFpbCc7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XG4gICAgcmFpbC50aXRsZSA9ICflhaXlj6MnO1xuICAgIGNvbnN0IHBhbmVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcGFuZWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1wYW5lbCc7XG4gICAgZWRnZS5hcHBlbmQocmFpbCwgcGFuZWwpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZWRnZSk7XG4gICAgdGhpcy5lZGdlRWwgPSBlZGdlO1xuXG4gICAgY29uc3Qgb3BlbiA9ICgpOiB2b2lkID0+IHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5lZGdlQ2xvc2VUaW1lcik7XG4gICAgICBpZiAoZWRnZS5jbGFzc0xpc3QuY29udGFpbnMoJ2J6LWhvbWUtZWRnZS0tb3BlbicpKSByZXR1cm47XG4gICAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgICAgcGFuZWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICAgICAgdGhpcy5wYW5lbC5zZXRIb3N0TGFiZWwoc2lkZSA9PT0gJ2xlZnQnID8gS0lORF9OQU1FWydlZGdlLWxlZnQnXSA6IEtJTkRfTkFNRVsnZWRnZS1yaWdodCddKTtcbiAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgfTtcbiAgICBjb25zdCBzY2hlZHVsZUNsb3NlID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIHRoaXMuZWRnZUNsb3NlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBlZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZWRnZS0tb3BlbicpLCA2MjApO1xuICAgIH07XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWVudGVyJywgb3Blbik7XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9wZW4pO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpKTtcbiAgICBwYW5lbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgZWRnZS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgdGhpcy5raW5kID0gYGVkZ2UtJHtzaWRlfWA7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5FZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IGVkZ2UgPSB0aGlzLmVkZ2VFbDtcbiAgICBpZiAoIWVkZ2UpIHJldHVybjtcbiAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgIGNvbnN0IHBhbmVsID0gZWRnZS5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lZGdlLXBhbmVsJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGlmICghcGFuZWwpIHJldHVybjtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xuICAgIH1cbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdExhYmVsKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gS0lORF9OQU1FWydlZGdlLXJpZ2h0J10gOiBLSU5EX05BTUVbJ2VkZ2UtbGVmdCddKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWbvuagh+WFpeWPo++8iHJpYmJvbiAvIOeKtuaAgeagjyAvIOWPs+S4iuinku+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50UmliYm9uRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKCF0aGlzLnJpYmJvbkVsKSB7XG4gICAgICB0aGlzLnJpYmJvbkVsID0gdGhpcy5wbHVnaW4uYWRkUmliYm9uSWNvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4gdGhpcy5zaG93RmxvYXQoKSk7XG4gICAgfVxuICAgIHRoaXMua2luZCA9ICdyaWJib24nO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5wbHVnaW4uYWRkU3RhdHVzQmFySXRlbSgpO1xuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzYmFyJyk7XG4gICAgICBlbC5zZXRUZXh0KCflhaXlj6MnKTtcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IGVsO1xuICAgIH1cbiAgICB0aGlzLmtpbmQgPSAnc3RhdHVzYmFyJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIG1vdW50SGVhZGVyRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gICAgdGhpcy5raW5kID0gJ2hlYWRlcic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog5Zyo5b2T5YmN5r+A5rS76KeG5Zu+55qE5Y+z5LiK6KeS5Yqg5LiA5p6a5pON5L2c5Zu+5qCH77yI5YiHIHRhYiDml7booaXmjILmlrDop4blm77vvIkgKi9cbiAgaW5zdGFsbEhlYWRlckFjdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmFjdGl2ZUxlYWY7XG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7XG4gICAgICBhZGRBY3Rpb24/OiAoaWNvbjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBjYjogKGU6IE1vdXNlRXZlbnQpID0+IHZvaWQpID0+IEhUTUxFbGVtZW50O1xuICAgIH0gfCBudWxsO1xuICAgIGlmICghdmlldz8uYWRkQWN0aW9uIHx8IHRoaXMuaGVhZGVyVmlld3MuaGFzKHZpZXcpKSByZXR1cm47XG4gICAgdGhpcy5oZWFkZXJWaWV3cy5hZGQodmlldyk7XG4gICAgY29uc3QgZWwgPSB2aWV3LmFkZEFjdGlvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4gdGhpcy5zaG93RmxvYXQoKSk7XG4gICAgaWYgKGVsKSB0aGlzLmhlYWRlckFjdGlvbnMucHVzaChlbCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpnaLmnb/liqjkvZwgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog54K55YWl5Y+j77ya5omn6KGM5ZG95LukIC8g5Zue6LCD77yb5rWu56qX5b2i5oCB5LiL6K6p5L2NICovXG4gIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGxldCBvayA9IGZhbHNlO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZW50cnkucnVuKSB7XG4gICAgICAgIHZvaWQgZW50cnkucnVuKCk7XG4gICAgICAgIG9rID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSBpZiAoZW50cnkuY29tbWFuZCkge1xuICAgICAgICBvayA9IHRoaXMuYXBwLmNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZChlbnRyeS5jb21tYW5kKSAhPT0gZmFsc2U7XG4gICAgICB9XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOWFpeWPo+aJp+ihjOWksei0pScsIGVudHJ5LmlkLCBlKTtcbiAgICB9XG4gICAgaWYgKCFvaykgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjeaaguaXtuS4jeWPr+eUqGApO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMub3duZXJPZihyb290KSA9PT0gJ2Zsb2F0JykgdGhpcy5oaWRlRmxvYXQoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW9ouaAgeWIh+aNoiAvIOa4heeQhiA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDlhbPmjonmiYDmnInnlLHmnKzmj5Lku7bliJvlu7rnmoTljp/nlJ/pobXvvIjov4Hnp7vliLDnvKnnlaXlvaLmgIHml7blhYjmlLbotbDvvIzpgb/lhY3nlZnkuIvnqbrmoIfnrb7vvIkgKi9cbiAgcHJpdmF0ZSBkZXRhY2hBbGxMZWF2ZXMoZXhjZXB0PzogV29ya3NwYWNlTGVhZik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKEhPTUVfVklFV19UWVBFKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcbiAgICAgIGlmIChsZWFmID09PSBleGNlcHQpIGNvbnRpbnVlO1xuICAgICAgbGVhZi5kZXRhY2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhpZGVQYW5lbCgpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBzaGVsZiA9IHRoaXMuZW5zdXJlU2hlbGYoKTtcbiAgICBzaGVsZi5hcHBlbmRDaGlsZChyb290KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlU2hlbGYoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnNoZWxmPy5pc0Nvbm5lY3RlZCkgcmV0dXJuIHRoaXMuc2hlbGY7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlbC5jbGFzc05hbWUgPSAnYnotaG9tZS1zaGVsZic7XG4gICAgZWwuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcbiAgICB0aGlzLnNoZWxmID0gZWw7XG4gICAgcmV0dXJuIGVsO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclBlcmlwaGVyYWwoLi4ua2luZHM6IEFycmF5PCdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZScgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic+KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBraW5kIG9mIGtpbmRzKSB7XG4gICAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgJiYgdGhpcy5ib3R0b21FbCkge1xuICAgICAgICB0aGlzLmJvdHRvbUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmJvdHRvbUVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xuICAgICAgICB0aGlzLmlzbGFuZEVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmlzbGFuZEVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XG4gICAgICAgIHRoaXMuZWRnZUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmVkZ2VFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nICYmIHRoaXMucmliYm9uRWwpIHtcbiAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5yaWJib25FbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmIHRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB7XG4gICAgICAgIGZvciAoY29uc3QgZWwgb2YgdGhpcy5oZWFkZXJBY3Rpb25zKSBlbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zID0gW107XG4gICAgICAgIHRoaXMuaGVhZGVyVmlld3MuY2xlYXIoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvKiog6Z2i5p2/5qC55b2T5YmN5oyC5Zyo5ZOq56eN5a6/5Li76YeMICovXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkgcmV0dXJuICdmbG9hdCc7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZWRnZScpKSB7XG4gICAgICByZXR1cm4gKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcpIGFzIEhvc3RLaW5kO1xuICAgIH1cbiAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAobGVhZikgcmV0dXJuIHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBob3N0TGVhZihyb290OiBIVE1MRWxlbWVudCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShIT01FX1ZJRVdfVFlQRSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHVua25vd24gYXMgeyBjb250ZW50RWw/OiBIVE1MRWxlbWVudCB9O1xuICAgICAgaWYgKHZpZXc/LmNvbnRlbnRFbD8uY29udGFpbnMocm9vdCkpIHJldHVybiBsZWFmO1xuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IEVTQyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEVzYygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5lc2NIYW5kbGVyKSByZXR1cm47XG4gICAgdGhpcy5lc2NIYW5kbGVyID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScpIHJldHVybjtcbiAgICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmIChhY3RpdmUgJiYgcm9vdC5jb250YWlucyhhY3RpdmUpICYmIGFjdGl2ZS5jbG9zZXN0KCcuYnotaG9tZS1zZWFyY2gnKSkgcmV0dXJuOyAvLyDmkJzntKLmoYboh6rlt7HlpITnkIZcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9O1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW1vdmVFc2MoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5lc2NIYW5kbGVyLCB0cnVlKTtcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5ouW5Yqo77yI5qiq5p2gIOKGkiDokL3ngrkg4oaSIOaQrOWutu+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIGNvbnN0IGdyaXAgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1ncmlwJyk7XG4gICAgaWYgKCFncmlwIHx8IGdyaXAuZGF0YXNldC5iekJvdW5kID09PSAnMScpIHJldHVybjtcbiAgICBncmlwLmRhdGFzZXQuYnpCb3VuZCA9ICcxJztcbiAgICBncmlwLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuYmVnaW5EcmFnKGUpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmVnaW5EcmFnKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIGNvbnN0IGdyaXAgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICB0cnkge1xuICAgICAgZ3JpcC5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xuICAgIH1cbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhIXJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKTtcbiAgICB0aGlzLmRyYWcgPSB7XG4gICAgICBwb2ludGVySWQ6IGUucG9pbnRlcklkLFxuICAgICAgc3RhcnRYOiBlLmNsaWVudFgsXG4gICAgICBzdGFydFk6IGUuY2xpZW50WSxcbiAgICAgIG9yaWdpbjogeyB4OiByZWN0LmxlZnQsIHk6IHJlY3QudG9wIH0sXG4gICAgICBtb3ZlZDogZmFsc2UsXG4gICAgICBmcm9tRmxvYXQsXG4gICAgICByb290LFxuICAgIH07XG4gICAgaWYgKGZyb21GbG9hdCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChyZWN0LmxlZnQpfXB4YDtcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChyZWN0LnRvcCl9cHhgO1xuICAgIH0gZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgfVxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5vbkRyYWdNb3ZlKGV2KTtcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EcmFnTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICBpZiAoIXN0KSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBzdC5zdGFydFg7XG4gICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSBzdC5zdGFydFk7XG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmFicyhkeCkgKyBNYXRoLmFicyhkeSkgPCA0KSByZXR1cm47XG4gICAgc3QubW92ZWQgPSB0cnVlO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XG4gICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcbiAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB7IHgsIHkgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hvd0dob3N0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xuICAgIGlmICghc3QpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgaWYgKCFzdC5tb3ZlZCkgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcbiAgICBpZiAoIXpvbmUgfHwgem9uZS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICBpZiAoIXN0LmZyb21GbG9hdCkgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIGVsc2UgdGhpcy5wZXJzaXN0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xuICB9XG5cbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMieWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gcjtcbiAgICB9O1xuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XG5cbiAgICBjb25zdCBzdGF0dXMgPSByZWN0T2YocSgnLnN0YXR1cy1iYXInKSk7XG4gICAgaWYgKHdpdGhpbihzdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzYmFyJywgcmVjdDogc3RhdHVzISB9O1xuXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcblxuICAgIGNvbnN0IGxlZnQgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKTtcbiAgICBjb25zdCByaWdodCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKTtcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhbGVmdCAmJiBsZWZ0LndpZHRoID4gNDA7XG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFyaWdodCAmJiByaWdodC53aWR0aCA+IDQwO1xuXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XG4gICAgaWYgKHggPj0gd2luZG93LmlubmVyV2lkdGggLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xuXG4gICAgY29uc3QgcmliYm9uID0gcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpO1xuICAgIGlmICh3aXRoaW4ocmliYm9uKSAmJiByaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IHJpYmJvbiEgfTtcblxuICAgIGlmICh3aXRoaW4obGVmdCkgJiYgbGVmdCEud2lkdGggPiA0MCkgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBsZWZ0ISB9O1xuICAgIGlmICh3aXRoaW4ocmlnaHQpICYmIHJpZ2h0IS53aWR0aCA+IDQwKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiByaWdodCEgfTtcblxuICAgIGNvbnN0IHRhYmJhciA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcbiAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4odGFiYmFyKSkge1xuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XG4gICAgICBpZiAodGFiYmFyICYmIHggPj0gdGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogdGFiYmFyIH07XG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogdGFiYmFyID8/IHVuZGVmaW5lZCB9O1xuICAgIH1cblxuICAgIGlmICh5ID49IHdpbmRvdy5pbm5lckhlaWdodCAtIDcyKSByZXR1cm4geyBraW5kOiAnYm90dG9tJyB9O1xuXG4gICAgcmV0dXJuIHsga2luZDogJ2Zsb2F0JyB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRab25lKHpvbmU6IERyb3Bab25lIHwgbnVsbCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xuICAgIHRoaXMuem9uZSA9IHpvbmU7XG4gICAgaWYgKCF6b25lKSByZXR1cm47XG4gICAgaWYgKHpvbmUucmVjdCkge1xuICAgICAgY29uc3QgZWwgPSB0aGlzLnpvbmVFbGVtZW50KHpvbmUua2luZCk7XG4gICAgICBlbD8uY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcm9wLXRhcmdldCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICBsZXQgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmICghaGludCkge1xuICAgICAgICBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGhpbnQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1oaW50JztcbiAgICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcbiAgICAgIH1cbiAgICAgIGhpbnQudGV4dENvbnRlbnQgPSBLSU5EX05BTUVbem9uZS5raW5kXTtcbiAgICAgIGhpbnQuZGF0YXNldC5lZGdlID0gem9uZS5raW5kO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICAgIH1cbiAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcbiAgfVxuXG4gIHByaXZhdGUgcG9zaXRpb25IaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoIWhpbnQgfHwgaGludC5zdHlsZS5kaXNwbGF5ID09PSAnbm9uZScpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIGlmICghem9uZSkgcmV0dXJuO1xuICAgIGlmICh6b25lLmtpbmQgPT09ICdib3R0b20nKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7d2luZG93LmlubmVySGVpZ2h0IC0gMTIwfXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnaXNsYW5kJykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICcxOHB4JztcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt4fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7eSAtIDM2fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAwKSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB6b25lRWxlbWVudChraW5kOiBIb3N0S2luZCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0Jyk7XG4gICAgICBjYXNlICdyaWdodCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpO1xuICAgICAgY2FzZSAndGFiJzogcmV0dXJuIHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJvb3QgLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpID8/IHEoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKTtcbiAgICAgIGNhc2UgJ3JpYmJvbic6IHJldHVybiBxKCcud29ya3NwYWNlLXJpYmJvbi5tb2QtbGVmdCcpO1xuICAgICAgY2FzZSAnc3RhdHVzYmFyJzogcmV0dXJuIHEoJy5zdGF0dXMtYmFyJyk7XG4gICAgICBjYXNlICdoZWFkZXInOiByZXR1cm4gcSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykgPz8gcSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpO1xuICAgICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclpvbmUoKTogdm9pZCB7XG4gICAgdGhpcy56b25lID0gbnVsbDtcbiAgICBmb3IgKGNvbnN0IGVsIG9mIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5iei1ob21lLWRyb3AtdGFyZ2V0JykpIHtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcbiAgICB9XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoaGludCkge1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzAnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2hvd0dob3N0KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmdob3N0KSB7XG4gICAgICBjb25zdCBnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBnLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QnO1xuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LWljJztcbiAgICAgIHNldEljb24oaWMsICdsYXlvdXQtZ3JpZCcpO1xuICAgICAgY29uc3QgdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC10aXRsZSc7XG4gICAgICB0LnRleHRDb250ZW50ID0gJ+WFpeWPoyc7XG4gICAgICBnLmFwcGVuZChpYywgdCk7XG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGcpO1xuICAgICAgdGhpcy5naG9zdCA9IGc7XG4gICAgfVxuICAgIHRoaXMuZ2hvc3Quc3R5bGUubGVmdCA9IGAke3ggKyAxNH1weGA7XG4gICAgdGhpcy5naG9zdC5zdHlsZS50b3AgPSBgJHt5ICsgMTR9cHhgO1xuICAgIHRoaXMuZ2hvc3Quc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJHaG9zdCgpOiB2b2lkIHtcbiAgICB0aGlzLmdob3N0Py5yZW1vdmUoKTtcbiAgICB0aGlzLmdob3N0ID0gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi/geenuyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgYXN5bmMgbWlncmF0ZShraW5kOiBIb3N0S2luZCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG9sZExlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6XG4gICAgICBjYXNlICdyaWdodCc6XG4gICAgICAgIGF3YWl0IHRoaXMub3BlblNpZGUoa2luZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAndGFiJzpcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnYm90dG9tJzpcbiAgICAgICAgdGhpcy5tb3VudEJvdHRvbSgpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XG4gICAgICAgIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdyaWJib24nOlxuICAgICAgICB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgICB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdoZWFkZXInOlxuICAgICAgICB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH1cbiAgICAvLyDlhoXlrrnlt7Lnu4/mjILliLDmlrDlrr/kuLvlkI7lho3lhbPml6fnmoTljp/nlJ/pobXvvJpvbkNsb3NlIOmHjCBjb250YWlucyhyb290KSDkuLrlgYfvvIxcbiAgICAvLyDkuI3kvJrmiorliJrmkKzotbDnmoTpnaLmnb/lj4jmlLblm57lr4TlrZjmir3lsYnjgIJcbiAgICBjb25zdCBub3dMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAob2xkTGVhZiAmJiBvbGRMZWFmICE9PSBub3dMZWFmKSBvbGRMZWFmLmRldGFjaCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcyB9O1xuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hEYXRhKGRhdGEpO1xuICAgIH0sIDI1MCk7XG4gIH1cblxuICAvKiog5YiHIHRhYiDml7bmiorjgIzlj7PkuIrop5Llm77moIfjgI3ooaXliLDmlrDnmoTmv4DmtLvop4blm74gKi9cbiAgb25BY3RpdmVMZWFmQ2hhbmdlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmtpbmQgPT09ICdoZWFkZXInKSB0aGlzLmluc3RhbGxIZWFkZXJBY3Rpb24oKTtcbiAgfVxuXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuZmxvYXRMYXllcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5mbG9hdExheWVyID0gbnVsbDtcbiAgICB0aGlzLnNoZWxmPy5yZW1vdmUoKTtcbiAgICB0aGlzLnNoZWxmID0gbnVsbDtcbiAgICB0aGlzLnBhbmVsLmRlc3Ryb3koKTtcbiAgfVxufVxuIiwgIi8qKlxuICog6aaW6aG155qE5Y6f55Sf6KeG5Zu+77yI5L6n5qCP6aG1IC8g5qCH562+6aG15a6/5Li755qE6L295L2T77yJ44CCXG4gKiDop4blm77mnKzouqvkuI3muLLmn5PlhoXlrrnvvJrlhoXlrrnmoLnvvIguYnotaG9tZS1ob3N077yJ55Sx5a6/5Li7566h55CG5Zmo5pCs6L+b5p2l77yM6KeG5Zu+5Y+q5o+Q5L6b5a655Zmo44CCXG4gKi9cbmltcG9ydCB7IEl0ZW1WaWV3LCBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBIb3N0TWFuYWdlciB9IGZyb20gJy4vaG9zdCc7XG5cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfVFlQRSA9ICdiei1ob21lLXZpZXcnO1xuXG5leHBvcnQgY2xhc3MgSG9tZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgbWFuYWdlcjogSG9zdE1hbmFnZXI7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgbWFuYWdlcjogSG9zdE1hbmFnZXIpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgICB0aGlzLm1hbmFnZXIgPSBtYW5hZ2VyO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gSE9NRV9WSUVXX1RZUEU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAn6aaW6aG1JztcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xheW91dC1ncmlkJztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS12aWV3LWNvbnRlbnQnKTtcbiAgICB0aGlzLm1hbmFnZXIuYXR0YWNoVG9WaWV3KHRoaXMpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1hbmFnZXIuZGV0YWNoRnJvbVZpZXcodGhpcyk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOiuvue9rumhte+8mueuoeeQhuWFpeWPo++8iOaYvumakO+8ieS4juaJq+aPj+OAglxuICog5b2i5oCB5YiH5o2i5LiN55So6K6+572u6aG14oCU4oCU5ouW5Yqo5qiq5p2g5bCx5piv5Li76Lev5b6E77yM5ZG95Luk6Z2i5p2/5Y+m5pyJ55u06L6+6aG544CCXG4gKi9cbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB7IENPTVBBTklPTlMgfSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgY2xhc3MgQnpIb21lU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xuXG4gIGNvbnN0cnVjdG9yKHBsdWdpbjogQnpIb21lUGx1Z2luKSB7XG4gICAgc3VwZXIocGx1Z2luLmFwcCwgcGx1Z2luKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuICAgIGNvbnRhaW5lckVsLmFkZENsYXNzKCdiei1ob21lLXNldHRpbmdzJyk7XG5cbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICflhaXlj6MnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+WGhee9ruOAjOivu+S5piAvIOWkjeS5oCAvIOiusOi0puacrOOAjeS4ieS4qumFjeWll+aPkuS7tuWFpeWPo++8iOayoeijheaXtueCueS4gOS4i+WwseiDveijhe+8ie+8mydcbiAgICAgICAgKyAn5YW25L2Z5YWl5Y+j5p2l6Ieq5bey6KOF5o+S5Lu255qE44CM5omT5byA44CN57G75ZG95Luk77yM5Lul5Y+K5Yir55qE5o+S5Lu255SoIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKSDkuLvliqjms6jlhoznmoTpobnjgIInXG4gICAgICAgICsgJ+WFs+aOieeahOWFpeWPo+S4jeS8muWHuueOsOWcqOmdouadv+mHjOOAgicsXG4gICAgICBjbHM6ICdiei1ob21lLXNldHRpbmdzLWRlc2MnLFxuICAgIH0pO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG4gICAgICAuc2V0TmFtZSgn6YeN5paw5omr5o+PJylcbiAgICAgIC5zZXREZXNjKCflj5HnjrDmlrDoo4XnmoTmj5Lku7blkI7ngrnkuIDkuIvvvJvpnaLmnb/ph4znmoTlhaXlj6PkvJrlkIzmraXliLfmlrDjgIInKVxuICAgICAgLmFkZEJ1dHRvbigoYnRuKSA9PlxuICAgICAgICBidG4uc2V0QnV0dG9uVGV4dCgn5omr5o+PJykuc2V0Q3RhKCkub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgY29uc3QgbiA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgICAgICAgdGhpcy5wbHVnaW4ucGFuZWwucmVuZGVyKCk7XG4gICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgYnRuLnNldEJ1dHRvblRleHQobiA+IDAgPyBg5paw5aKeICR7bn0g5LiqYCA6ICfmsqHmnInmlrDlop4nKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuXG4gICAgY29uc3QgYWxsID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XG4gICAgaWYgKCFhbGwubGVuZ3RoKSB7XG4gICAgICBjb250YWluZXJFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+i/mOayoeacieWPkeeOsOS7u+S9leWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtZGVzYycgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgbGlzdCA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtbGlzdCcgfSk7XG4gICAgZm9yIChjb25zdCBlIG9mIGFsbC5zb3J0KChhLCBiKSA9PiBhLm5hbWUubG9jYWxlQ29tcGFyZShiLm5hbWUsICd6aC1IYW5zLUNOJykpKSB7XG4gICAgICBjb25zdCBidWlsdGluID0gQ09NUEFOSU9OUy5zb21lKChzcGVjKSA9PiBzcGVjLmlkID09PSBlLmlkKTtcbiAgICAgIGNvbnN0IGRlc2MgPSBidWlsdGluID8gYCR7ZS5kZXNjIHx8IGUuaWR977yI5YaF572u6YWN5aWX5o+S5Lu277yJYCA6IChlLmRlc2MgfHwgZS5pZCk7XG4gICAgICBjb25zdCByb3cgPSBuZXcgU2V0dGluZyhsaXN0KS5zZXROYW1lKGUubmFtZSkuc2V0RGVzYyhkZXNjKTtcbiAgICAgIHJvdy5hZGRUb2dnbGUoKHQpID0+XG4gICAgICAgIHRcbiAgICAgICAgICAuc2V0VmFsdWUoIXRoaXMucGx1Z2luLnJlZ2lzdHJ5LmlzSGlkZGVuKGUuaWQpKVxuICAgICAgICAgIC5zZXRUb29sdGlwKCflnKjlhaXlj6PpnaLmnb/ph4zmmL7npLonKVxuICAgICAgICAgIC5vbkNoYW5nZSgodikgPT4gdGhpcy5wbHVnaW4uc2V0RW50cnlIaWRkZW4oZS5pZCwgIXYpKSxcbiAgICAgICk7XG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiDlhoXnva7lhaXlj6PvvJrkuInkuKrlt7LkuIrmnrbnmoTphY3lpZfmj5Lku7bvvIhieiByZWFkZXIgLyBieiByZXZpZXcgLyBieiBiaWxs77yJ44CCXG4gKlxuICogSG9tZSDkuI3muLLmn5PlroPku6znmoTku7vkvZXlhoXlrrnvvIzlj6rlgZrkuKTku7bkuovvvJpcbiAqICAxLiDor7vmnKzmnLrnirbmgIHvvIjoo4XmsqHoo4XjgIHlkK/nlKjmsqHlkK/nlKjvvInihpIg5YWl5Y+j6KGM55qE54Gw5YyW5LiO6KGM5bC+54Gw5a2X77ybXG4gKiAgMi4g5rKh6KOF5pe25LiA6ZSu6KOFIOKAlOKAlCDkuI4gYnog5byV5a+86aG15ZCM5LiA5p2h6ZO+6Lev77yaR2l0SHViIOS4u+mAmumBk++8iOWFjSB0YWcg5Yir5ZCN77yJXG4gKiAgICAg4oaSIOeggeS6keWkh+eUqO+8jOWGmSBtYWluLmpzIC8gc3R5bGVzLmNzcyAvIG1hbmlmZXN0Lmpzb27vvIzmnIDlkI7ova/liqDovb3lkK/nlKjjgIJcbiAqXG4gKiDlronoo4Xpk77ot6/ku44gYnog55qEIGNvcmUvcmVhZGVyLWluc3RhbGwg57K+566A6ICM5p2l77yM5Y+q5L+d55WZIEhvbWUg55So5b6X5Yiw55qE6YKj6YOo5YiG44CCXG4gKiDkuInkuKrmj5Lku7bnmoTlt67lvILlhajlnKggQ09NUEFOSU9OUyDnmoTkuInooYzmlbDmja7ph4zvvIzliqDnrKzlm5vkuKrmj5Lku7blj6rliqDkuIDooYzjgIJcbiAqL1xuaW1wb3J0IHsgcmVxdWVzdFVybCB9IGZyb20gJ29ic2lkaWFuJztcblxuLyogPT09PT09PT09PT09PT09PT09PT0g5o+S5Lu25o+P6L+wID09PT09PT09PT09PT09PT09PT09ICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uU3BlYyB7XG4gIC8qKiBPYnNpZGlhbiDmj5Lku7YgaWTvvIg9IOekvuWMuuebruW9lemUriA9IOWFtiBtYW5pZmVzdC5pZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICAvKiog5bGV56S65ZCN77yI5a6J6KOF56qX5Ymv6aKY55So77yJICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIOmmlumhteWFpeWPo+WQjSAqL1xuICBlbnRyeU5hbWU6IHN0cmluZztcbiAgLyoqIOWFpeWPo+WJr+mimO+8iOW3suWuieijheaXtuihjOWwvueahOeBsOWtl++8iSAqL1xuICBkZXNjOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCNICovXG4gIGljb246IHN0cmluZztcbiAgLyoqIOWvueaWueaPkuS7tueahOS4u+mdouadv+WRveS7pCAqL1xuICBjb21tYW5kOiBzdHJpbmc7XG4gIC8qKiDmupDnoIHku5PlupPvvIjkuI4gYnog55qEIFJFUE9fU0xVRyDkuI3mmK/lkIzkuIDkuKrvvIkgKi9cbiAgcmVwb1NsdWc6IHN0cmluZztcbiAgLyoqIOeggeS6kemVnOWDj++8iOWkh+eUqOmAmumBk++8iSAqL1xuICBnaXRlZVNsdWc6IHN0cmluZztcbn1cblxuLyoqIOmhuuW6j+acieWQq+S5ie+8mnJlYWRlciDihpIgcmV2aWV3IOacieecn+WunuS+nei1lu+8iOWkjeS5oOeahOWNoeadpeiHqumYheivu+eahOWIkue6v++8ie+8jGJpbGwg54us56uL5o6S5pyA5ZCOICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OUzogcmVhZG9ubHkgQ29tcGFuaW9uU3BlY1tdID0gW1xuICB7XG4gICAgaWQ6ICdiei1yZWFkZXInLFxuICAgIG5hbWU6ICdieiByZWFkZXInLFxuICAgIGVudHJ5TmFtZTogJ+ivu+S5picsXG4gICAgZGVzYzogJ0VQVUIgLyBQREYgwrcg5YiS57q/IMK3IOWQrOS5picsXG4gICAgaWNvbjogJ2Jvb2stb3Blbi10ZXh0JyxcbiAgICBjb21tYW5kOiAnYnotcmVhZGVyOm9wZW4nLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotcmVhZGVyJyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LXJlYWRlcicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2J6LXJldmlldycsXG4gICAgbmFtZTogJ2J6IHJldmlldycsXG4gICAgZW50cnlOYW1lOiAn5aSN5LmgJyxcbiAgICBkZXNjOiAn5Yiw5pyf5Y2h54mH6Zif5YiXJyxcbiAgICBpY29uOiAncmVwZWF0LTInLFxuICAgIGNvbW1hbmQ6ICdiei1yZXZpZXc6cmV2aWV3LW9wZW4nLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotcmV2aWV3JyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LXJldmlldycsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2J6LWJpbGwnLFxuICAgIG5hbWU6ICdieiBiaWxsJyxcbiAgICBlbnRyeU5hbWU6ICforrDotKbmnKwnLFxuICAgIGRlc2M6ICfmlLbmlK8gwrcg5YiG57G7IMK3IOWIhuaekCcsXG4gICAgaWNvbjogJ3dhbGxldCcsXG4gICAgY29tbWFuZDogJ2J6LWJpbGw6b3Blbi1ob21lJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LWJpbGwnLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotYmlsbCcsXG4gIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uT2YoaWQ6IHN0cmluZyk6IENvbXBhbmlvblNwZWMgfCBudWxsIHtcbiAgcmV0dXJuIENPTVBBTklPTlMuZmluZCgoc3BlYykgPT4gc3BlYy5pZCA9PT0gaWQpID8/IG51bGw7XG59XG5cbi8qKiDkuInkuKrlhoXnva7lhaXlj6PnmoTlm77moIfoibLvvIjkuI4gYnog6aaW6aG1IERPTUFJTl9ET1Qg5ZCM5YC877yJICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OX0NPTE9SOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAnYnotcmVhZGVyJzogJyM4YTZhM2EnLFxuICAnYnotcmV2aWV3JzogJyM3YzVjZDYnLFxuICAnYnotYmlsbCc6ICcjNWY3ZjU3Jyxcbn07XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOWwj+W3peWFtyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5mdW5jdGlvbiB3aXRoVGltZW91dDxUPihwOiBQcm9taXNlPFQ+LCBtczogbnVtYmVyLCBsYWJlbDogc3RyaW5nKTogUHJvbWlzZTxUPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHJlamVjdChuZXcgRXJyb3IoYOivt+axgui2heaXtu+8iCR7bGFiZWx977yMJHttc31tc++8iWApKSwgbXMpO1xuICAgIHAudGhlbihcbiAgICAgICh2KSA9PiB7IGNsZWFyVGltZW91dCh0aW1lcik7IHJlc29sdmUodik7IH0sXG4gICAgICAoZSkgPT4geyBjbGVhclRpbWVvdXQodGltZXIpOyByZWplY3QoZSk7IH0sXG4gICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZVZlcnNpb24odmVyc2lvbjogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyh2ZXJzaW9uIHx8ICcnKS50cmltKCkucmVwbGFjZSgvXlt2Vl0vLCAnJyk7XG59XG5cbmZ1bmN0aW9uIGNvbXBhcmVWZXJzaW9ucyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gIGNvbnN0IHBhID0gbm9ybWFsaXplVmVyc2lvbihhKS5zcGxpdCgnLicpO1xuICBjb25zdCBwYiA9IG5vcm1hbGl6ZVZlcnNpb24oYikuc3BsaXQoJy4nKTtcbiAgY29uc3QgbiA9IE1hdGgubWF4KHBhLmxlbmd0aCwgcGIubGVuZ3RoKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHtcbiAgICBjb25zdCB4ID0gcGFyc2VJbnQocGFbaV0gfHwgJzAnLCAxMCkgfHwgMDtcbiAgICBjb25zdCB5ID0gcGFyc2VJbnQocGJbaV0gfHwgJzAnLCAxMCkgfHwgMDtcbiAgICBpZiAoeCAhPT0geSkgcmV0dXJuIHggPiB5ID8gMSA6IC0xO1xuICB9XG4gIHJldHVybiAwO1xufVxuXG5mdW5jdGlvbiBtZXNzYWdlT2YoZTogdW5rbm93bik6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSB8fCAnJyk7XG4gIHJldHVybiBtLmxlbmd0aCA+IDE2MCA/IGAke20uc2xpY2UoMCwgMTYwKX3igKZgIDogbTtcbn1cblxuZnVuY3Rpb24gdHJpbVNsYXNoZXMocDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyhwIHx8ICcnKS5yZXBsYWNlKC9eW1xcXFwvXSt8W1xcXFwvXSskL2csICcnKTtcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0gYXBwIOW9oueKtiA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQWRhcHRlckxpa2Uge1xuICByZWFkPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTxzdHJpbmc+O1xuICB3cml0ZT86IChwOiBzdHJpbmcsIGQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgbWtkaXI/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICByZW5hbWU/OiAoYTogc3RyaW5nLCBiOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHJlbW92ZT86IChwOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIGV4aXN0cz86IChwOiBzdHJpbmcpID0+IFByb21pc2U8Ym9vbGVhbj47XG59XG5cbmludGVyZmFjZSBNYW5pZmVzdFJlY29yZCB7XG4gIGRpcj86IHN0cmluZztcbiAgdmVyc2lvbj86IHN0cmluZztcbn1cblxuaW50ZXJmYWNlIFBsdWdpbnNMaWtlIHtcbiAgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgTWFuaWZlc3RSZWNvcmQ+O1xuICBlbmFibGVkUGx1Z2lucz86IFNldDxzdHJpbmc+IHwgc3RyaW5nW107XG4gIHBsdWdpbnM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgbG9hZE1hbmlmZXN0cz86ICgpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xuICBlbmFibGVQbHVnaW5BbmRTYXZlPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIGVuYWJsZVBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBzYXZlQ29uZmlnPzogKCkgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGFkYXB0ZXJPZihhcHA6IHVua25vd24pOiBBZGFwdGVyTGlrZSB8IG51bGwge1xuICByZXR1cm4gKGFwcCBhcyB7IHZhdWx0PzogeyBhZGFwdGVyPzogQWRhcHRlckxpa2UgfSB9KT8udmF1bHQ/LmFkYXB0ZXIgPz8gbnVsbDtcbn1cblxuZnVuY3Rpb24gcGx1Z2luc09mKGFwcDogdW5rbm93bik6IFBsdWdpbnNMaWtlIHwgbnVsbCB7XG4gIHJldHVybiAoYXBwIGFzIHsgcGx1Z2lucz86IFBsdWdpbnNMaWtlIH0pPy5wbHVnaW5zID8/IG51bGw7XG59XG5cbmZ1bmN0aW9uIGNvbmZpZ0Rpck9mKGFwcDogdW5rbm93bik6IHN0cmluZyB7XG4gIGNvbnN0IHJhdyA9IFN0cmluZygoYXBwIGFzIHsgdmF1bHQ/OiB7IGNvbmZpZ0Rpcj86IHN0cmluZyB9IH0pPy52YXVsdD8uY29uZmlnRGlyIHx8ICcub2JzaWRpYW4nKTtcbiAgcmV0dXJuIHRyaW1TbGFzaGVzKHJhdykgfHwgJy5vYnNpZGlhbic7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOeKtuaAgeivu+WPliA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4vKiogdmF1bHQg6YeM5LiA5Liq6YWN5aWX5o+S5Lu255qE6JC95L2N54q25oCBICovXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvblN0YXRlIHtcbiAgaWQ6IHN0cmluZztcbiAgLyoqIHZhdWx0IOebuOWvueaPkuS7tuebruW9le+8iE9ic2lkaWFuIOiusOW9leeahOecn+WunuebruW9leS8mOWFiO+8iSAqL1xuICBkaXI6IHN0cmluZztcbiAgaW5zdGFsbGVkOiBib29sZWFuO1xuICAvKiog56OB55uY5LiK55qE54mI5pys77yI6K+75LiN5YiwID0g56m65Liy77yJICovXG4gIHZlcnNpb246IHN0cmluZztcbiAgZW5hYmxlZDogYm9vbGVhbjtcbiAgLyoqIOebruW9leWcqOOAgeS9hiBtYW5pZmVzdC5qc29uIOivu+S4jeWHui/kuI3mmK/ov5nkuKrmj5Lku7bvvIjljYroo4XmiJblnY/kuobvvIzlu7rorq7ph43oo4XvvIkgKi9cbiAgYnJva2VuOiBib29sZWFuO1xufVxuXG4vKiog5o+S5Lu255qE55uu5b2V77yIdmF1bHQg55u45a+577yJ77yaT2JzaWRpYW4g5riF5Y2V6K6w5b2V55qE6Lev5b6E5LyY5YWI77yM5YW25qyh5qCH5YeG5L2N572uICovXG5leHBvcnQgZnVuY3Rpb24gcGx1Z2luRGlyT2YoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgY29uc3QgZnJvbU1hbmlmZXN0cyA9IHRyaW1TbGFzaGVzKFN0cmluZyhwbHVnaW5zT2YoYXBwKT8ubWFuaWZlc3RzPy5bc3BlYy5pZF0/LmRpciB8fCAnJykpO1xuICBpZiAoZnJvbU1hbmlmZXN0cykgcmV0dXJuIGZyb21NYW5pZmVzdHM7XG4gIHJldHVybiBgJHtjb25maWdEaXJPZihhcHApfS9wbHVnaW5zLyR7c3BlYy5pZH1gO1xufVxuXG4vKiogT2JzaWRpYW4g5piv5ZCm5ZCv55So5LqG6L+Z5Liq5o+S5Lu277yI5YaF6YOoIEFQSe+8m+aLv+S4jeWIsOaMieOAjOayoeWQr+eUqOOAjeeul++8iSAqL1xuZnVuY3Rpb24gaXNQbHVnaW5FbmFibGVkKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IGJvb2xlYW4ge1xuICBjb25zdCBwbHVnaW5zID0gcGx1Z2luc09mKGFwcCk7XG4gIGlmICghcGx1Z2lucykgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBlbmFibGVkID0gcGx1Z2lucy5lbmFibGVkUGx1Z2lucztcbiAgaWYgKGVuYWJsZWQgJiYgdHlwZW9mIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5oYXMgPT09ICdmdW5jdGlvbicpIHtcbiAgICByZXR1cm4gKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmhhcyhzcGVjLmlkKTtcbiAgfVxuICBpZiAoQXJyYXkuaXNBcnJheShlbmFibGVkKSkgcmV0dXJuIGVuYWJsZWQuaW5jbHVkZXMoc3BlYy5pZCk7XG4gIHJldHVybiAhIXBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdO1xufVxuXG4vKipcbiAqIOivu+acrOacuueKtuaAge+8iOWPquivu+ejgeebmCArIOWGheWtmOa4heWNle+8jOS4jeiBlOe9ke+8ieOAglxuICog56OB55uY5piv5ZSv5LiA55yf5YC877ya5YaF5a2Y5riF5Y2V5Y+v6IO955WZ552A44CM55uu5b2V5bey6KKr5Yig5o6J44CN55qE5pen6K6w5b2V44CCXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkQ29tcGFuaW9uU3RhdGUoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25TdGF0ZT4ge1xuICBjb25zdCByZWNvcmQgPSBwbHVnaW5zT2YoYXBwKT8ubWFuaWZlc3RzPy5bc3BlYy5pZF07XG4gIGNvbnN0IGRpciA9IHBsdWdpbkRpck9mKGFwcCwgc3BlYyk7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcblxuICBsZXQgaW5zdGFsbGVkID0gISFyZWNvcmQ7XG4gIGxldCB2ZXJzaW9uID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcocmVjb3JkPy52ZXJzaW9uIHx8ICcnKSk7XG4gIGxldCBmaWxlT2sgPSBmYWxzZTtcblxuICBpZiAoYWRhcHRlcj8ucmVhZCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByYXcgPSBhd2FpdCBhZGFwdGVyLnJlYWQoYCR7ZGlyfS9tYW5pZmVzdC5qc29uYCk7XG4gICAgICBjb25zdCBqc29uID0gSlNPTi5wYXJzZShyYXcpIGFzIHsgaWQ/OiBzdHJpbmc7IHZlcnNpb24/OiBzdHJpbmcgfTtcbiAgICAgIGlmIChqc29uICYmIGpzb24uaWQgPT09IHNwZWMuaWQpIHtcbiAgICAgICAgZmlsZU9rID0gdHJ1ZTtcbiAgICAgICAgaW5zdGFsbGVkID0gdHJ1ZTtcbiAgICAgICAgY29uc3QgdiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKGpzb24udmVyc2lvbiB8fCAnJykpO1xuICAgICAgICBpZiAodikgdmVyc2lvbiA9IHY7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDmnKrlronoo4UgLyDmlofku7blnY/kuobvvJrnlLEgYnJva2VuIOWIpOaNruWFnCAqL1xuICAgIH1cbiAgfVxuXG4gIC8vIG51bGwgPSDmsqHmn6XmiJDvvIhhZGFwdGVyIOacquWwsee7qiAvIOaKm+mUme+8ie+8muS4jeaLv+Wug+imhuebluWGheWtmOa4heWNleeahOWIpOaWrVxuICBsZXQgZGlyRXhpc3RzOiBib29sZWFuIHwgbnVsbCA9IG51bGw7XG4gIGlmICghZmlsZU9rICYmIGFkYXB0ZXI/LmV4aXN0cykge1xuICAgIHRyeSB7XG4gICAgICBkaXJFeGlzdHMgPSBhd2FpdCBhZGFwdGVyLmV4aXN0cyhkaXIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgZGlyRXhpc3RzID0gbnVsbDtcbiAgICB9XG4gIH1cbiAgaWYgKGRpckV4aXN0cyAhPT0gbnVsbCkgaW5zdGFsbGVkID0gZmlsZU9rIHx8IGRpckV4aXN0cztcblxuICByZXR1cm4ge1xuICAgIGlkOiBzcGVjLmlkLFxuICAgIGRpcixcbiAgICBpbnN0YWxsZWQsXG4gICAgdmVyc2lvbixcbiAgICBlbmFibGVkOiBpc1BsdWdpbkVuYWJsZWQoYXBwLCBzcGVjKSxcbiAgICBicm9rZW46ICFmaWxlT2sgJiYgaW5zdGFsbGVkICYmICFyZWNvcmQsXG4gIH07XG59XG5cbi8qKiDoo4Xlpb3kuJTlj6/nlKjvvIjmnKroo4UgLyDljYroo4Xpg73kuI3nrpfvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGU6IENvbXBhbmlvblN0YXRlKTogYm9vbGVhbiB7XG4gIHJldHVybiBzdGF0ZS5pbnN0YWxsZWQgJiYgIXN0YXRlLmJyb2tlbjtcbn1cblxuLyoqIOWFpeWPo+ihjOWwvueahOeBsOWtl++8iOacquijheaXtuaPkOekuuWuieijhe+8m+W3suijheacquWQr+eUqOaXtuaPkOekuuWQr+eUqO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvbkJhZGdlKHN0YXRlOiBDb21wYW5pb25TdGF0ZSB8IG51bGwgfCB1bmRlZmluZWQsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBpZiAoIXN0YXRlKSByZXR1cm4gc3BlYy5kZXNjO1xuICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHJldHVybiAn5pyq5a6J6KOFIMK3IOeCueWHu+WuieijhSc7XG4gIGlmICghc3RhdGUuZW5hYmxlZCkgcmV0dXJuICflt7Llronoo4Ugwrcg54K55Ye75ZCv55SoJztcbiAgcmV0dXJuIHNwZWMuZGVzYztcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5pyA5paw54mI77yIR2l0SHViIOS4uyDihpIg56CB5LqR5aSH77yJID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBDb21wYW5pb25SZWxlYXNlIHtcbiAgdmVyc2lvbjogc3RyaW5nO1xuICBtYW5pZmVzdFRleHQ6IHN0cmluZztcbiAgdGFnOiBzdHJpbmc7XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5jb25zdCBNQU5JRkVTVF9USU1FT1VUX01TID0gODAwMDtcbmNvbnN0IE1BSU5fVElNRU9VVF9NUyA9IDYwMDAwO1xuY29uc3QgU1RZTEVTX1RJTUVPVVRfTVMgPSAzMDAwMDtcblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hUZXh0KHVybDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlciwgbGFiZWw6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IHdvcmsgPSByZXF1ZXN0VXJsKHsgdXJsLCBtZXRob2Q6ICdHRVQnLCB0aHJvdzogZmFsc2UgfSkudGhlbigocikgPT4ge1xuICAgIGNvbnN0IHN0YXR1cyA9IE51bWJlcigociBhcyB7IHN0YXR1cz86IG51bWJlciB9KT8uc3RhdHVzKSB8fCAwO1xuICAgIGlmIChzdGF0dXMgPCAyMDAgfHwgc3RhdHVzID49IDMwMCkgdGhyb3cgbmV3IEVycm9yKGBIVFRQICR7c3RhdHVzfWApO1xuICAgIHJldHVybiBTdHJpbmcoKHIgYXMgeyB0ZXh0Pzogc3RyaW5nIH0pPy50ZXh0IHx8ICcnKTtcbiAgfSk7XG4gIHJldHVybiB3aXRoVGltZW91dCh3b3JrLCB0aW1lb3V0TXMsIGxhYmVsKTtcbn1cblxuZnVuY3Rpb24gcGFyc2VNYW5pZmVzdCh0ZXh0OiBzdHJpbmcsIGNoYW5uZWw6IHN0cmluZywgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHsgdmVyc2lvbjogc3RyaW5nIH0ge1xuICBsZXQganNvbjogdW5rbm93bjtcbiAgdHJ5IHtcbiAgICBqc29uID0gSlNPTi5wYXJzZSh0ZXh0KTtcbiAgfSBjYXRjaCB7XG4gICAgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOi/lOWbnueahOS4jeaYryBtYW5pZmVzdC5qc29u77yI5Y+v6IO96KKr5Luj55CG5oiW6ZWc5YOP5pS55YaZ77yJYCk7XG4gIH1cbiAgY29uc3Qgb2JqID0ganNvbiBhcyB7IGlkPzogc3RyaW5nOyB2ZXJzaW9uPzogc3RyaW5nIH07XG4gIGlmICghb2JqIHx8IG9iai5pZCAhPT0gc3BlYy5pZCkgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOeahOa4heWNlSBpZCDkuI3mmK8gJHtzcGVjLmlkfWApO1xuICBjb25zdCB2ZXJzaW9uID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcob2JqLnZlcnNpb24gfHwgJycpKTtcbiAgaWYgKCF2ZXJzaW9uKSB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g55qE5riF5Y2V5rKh5pyJ54mI5pys5Y+3YCk7XG4gIHJldHVybiB7IHZlcnNpb24gfTtcbn1cblxuZnVuY3Rpb24gZ2l0aHViTGF0ZXN0T2Yoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRodWIuY29tLyR7c3BlYy5yZXBvU2x1Z30vcmVsZWFzZXMvbGF0ZXN0L2Rvd25sb2FkYDtcbn1cblxuZnVuY3Rpb24gZ2l0ZWVCYXNlT2Yoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRlZS5jb20vJHtzcGVjLmdpdGVlU2x1Z31gO1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdEZyb21HaXRodWIoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KGAke2dpdGh1YkxhdGVzdE9mKHNwZWMpfS9tYW5pZmVzdC5qc29uYCwgTUFOSUZFU1RfVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSDmnIDmlrDniYjmuIXljZVgKTtcbiAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICdHaXRIdWInLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWc6IHZlcnNpb24sIHZpYTogJ2dpdGh1YicgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3RGcm9tR2l0ZWUoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICBsZXQgdGFnID0gJyc7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgICAgYGh0dHBzOi8vZ2l0ZWUuY29tL2FwaS92NS9yZXBvcy8ke3NwZWMuZ2l0ZWVTbHVnfS9yZWxlYXNlcy9sYXRlc3RgLFxuICAgICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICAgIGAke3NwZWMubmFtZX0g5pyA5paw54mI77yI56CB5LqRIEFQSe+8iWAsXG4gICAgKTtcbiAgICB0YWcgPSBTdHJpbmcoKEpTT04ucGFyc2UocmF3KSBhcyB7IHRhZ19uYW1lPzogc3RyaW5nIH0pPy50YWdfbmFtZSB8fCAnJyk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIEFQSSDpmZDmtYEgLyDlpLHotKXvvJrkuIvpnaLnlKggcmF3IG1hc3RlciDlhZzlupUgKi9cbiAgfVxuICBpZiAodGFnKSB7XG4gICAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChcbiAgICAgIGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yZWxlYXNlcy9kb3dubG9hZC8ke2VuY29kZVVSSUNvbXBvbmVudCh0YWcpfS9tYW5pZmVzdC5qc29uYCxcbiAgICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgICBgJHtzcGVjLm5hbWV9IOa4heWNle+8iOeggeS6kSBSZWxlYXNl77yJYCxcbiAgICApO1xuICAgIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAn56CB5LqRJywgc3BlYyk7XG4gICAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWcsIHZpYTogJ2dpdGVlJyB9O1xuICB9XG4gIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3Jhdy9tYXN0ZXIvbWFuaWZlc3QuanNvbmAsXG4gICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICBgJHtzcGVjLm5hbWV9IOa4heWNle+8iOeggeS6kSByYXfvvIlgLFxuICApO1xuICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ+eggeS6kSByYXcnLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWc6IHZlcnNpb24sIHZpYTogJ2dpdGVlJyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdChzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIGF3YWl0IGZldGNoTGF0ZXN0RnJvbUdpdGh1YihzcGVjKTtcbiAgfSBjYXRjaCAoZ2hFcnIpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGZldGNoTGF0ZXN0RnJvbUdpdGVlKHNwZWMpO1xuICAgIH0gY2F0Y2ggKGdlRXJyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYOS4pOadoemAmumBk+mDveaLv+S4jeWIsOacgOaWsOeJiO+8mkdpdEh1YiAke21lc3NhZ2VPZihnaEVycil977yb56CB5LqRICR7bWVzc2FnZU9mKGdlRXJyKX1gKTtcbiAgICB9XG4gIH1cbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5LiL6L29IC8g5YaZ55uYIC8g5ZCv55SoID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBDb21wYW5pb25Bc3NldHMge1xuICBtYWluSnM6IHN0cmluZztcbiAgc3R5bGVzOiBzdHJpbmc7XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaEFzc2V0c0Zyb20oYmFzZTogc3RyaW5nLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx7IG1haW5Kczogc3RyaW5nOyBzdHlsZXM6IHN0cmluZyB9PiB7XG4gIGNvbnN0IG1haW5KcyA9IGF3YWl0IGZldGNoVGV4dChgJHtiYXNlfS9tYWluLmpzYCwgTUFJTl9USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IG1haW4uanNgKTtcbiAgY29uc3Qgc3R5bGVzID0gYXdhaXQgZmV0Y2hUZXh0KGAke2Jhc2V9L3N0eWxlcy5jc3NgLCBTVFlMRVNfVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSBzdHlsZXMuY3NzYCk7XG4gIHJldHVybiB7IG1haW5Kcywgc3R5bGVzIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGRvd25sb2FkQXNzZXRzKHNwZWM6IENvbXBhbmlvblNwZWMsIHRhZzogc3RyaW5nKTogUHJvbWlzZTxDb21wYW5pb25Bc3NldHM+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBhID0gYXdhaXQgZmV0Y2hBc3NldHNGcm9tKGdpdGh1YkxhdGVzdE9mKHNwZWMpLCBzcGVjKTtcbiAgICByZXR1cm4geyAuLi5hLCB2aWE6ICdnaXRodWInIH07XG4gIH0gY2F0Y2ggKGdoRXJyKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGEgPSBhd2FpdCBmZXRjaEFzc2V0c0Zyb20oYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3JlbGVhc2VzL2Rvd25sb2FkLyR7ZW5jb2RlVVJJQ29tcG9uZW50KHRhZyl9YCwgc3BlYyk7XG4gICAgICByZXR1cm4geyAuLi5hLCB2aWE6ICdnaXRlZScgfTtcbiAgICB9IGNhdGNoIChnZUVycikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGDkuKTku7blpZfkuIvovb3lpLHotKXvvJpHaXRIdWIgJHttZXNzYWdlT2YoZ2hFcnIpfe+8m+eggeS6kSAke21lc3NhZ2VPZihnZUVycil9YCk7XG4gICAgfVxuICB9XG59XG5cbmZ1bmN0aW9uIGFzc2VydEFzc2V0KG5hbWU6IHN0cmluZywgdGV4dDogc3RyaW5nLCBtaW5CeXRlczogbnVtYmVyKTogdm9pZCB7XG4gIGlmICghdGV4dCB8fCB0ZXh0Lmxlbmd0aCA8IG1pbkJ5dGVzKSB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0g5YaF5a655LiN5a6M5pW077yIJHt0ZXh0Lmxlbmd0aH0g5a2X6IqC77yJYCk7XG4gIGNvbnN0IGhlYWQgPSB0ZXh0LnNsaWNlKDAsIDIwMCkudG9Mb3dlckNhc2UoKTtcbiAgaWYgKGhlYWQuaW5jbHVkZXMoJzwhZG9jdHlwZSBodG1sJykgfHwgaGVhZC5pbmNsdWRlcygnPGh0bWwnKSkge1xuICAgIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSDmi7/liLDnmoTmmK/nvZHpobXogIzkuI3mmK/mlofku7bvvIjpgJrpgZPooqvliqvmjIHmiJbplZzlg4/phY3plJnvvIlgKTtcbiAgfVxufVxuXG4vKiog6YCQ57qnIG1rZGly77yIT2JzaWRpYW4g55qEIGFkYXB0ZXIubWtkaXIg5LiN5L+d6K+B6YCS5b2S5bu654i257qn77yJICovXG5hc3luYyBmdW5jdGlvbiBlbnN1cmVEaXIoYXBwOiB1bmtub3duLCBkaXI6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG4gIGlmICghYWRhcHRlcj8ubWtkaXIpIHJldHVybjtcbiAgbGV0IGN1ciA9ICcnO1xuICBmb3IgKGNvbnN0IHBhcnQgb2YgZGlyLnNwbGl0KCcvJykuZmlsdGVyKEJvb2xlYW4pKSB7XG4gICAgY3VyID0gY3VyID8gYCR7Y3VyfS8ke3BhcnR9YCA6IHBhcnQ7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGFkYXB0ZXIubWtkaXIoY3VyKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOW3suWtmOWcqCAqL1xuICAgIH1cbiAgfVxufVxuXG4vKiog5YWI6JC9IC5iei10bXAg5YaNIHJlbmFtZSDopobnm5bvvJtyZW5hbWUg5aSx6LSl6YCA5Zue55u05YaZICovXG5hc3luYyBmdW5jdGlvbiB3cml0ZVZhdWx0VGV4dChhcHA6IHVua25vd24sIHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcbiAgaWYgKCFhZGFwdGVyPy53cml0ZSkgdGhyb3cgbmV3IEVycm9yKCflvZPliY3njq/looPml6Dms5XlhpnlhaXmj5Lku7bmlofku7bvvIjpnIDopoHlnKjmoYzpnaLnq6/mk43kvZzvvIknKTtcbiAgY29uc3QgdG1wID0gYCR7cGF0aH0uYnotdG1wYDtcbiAgYXdhaXQgYWRhcHRlci53cml0ZSh0bXAsIHRleHQpO1xuICBpZiAoYWRhcHRlci5yZW5hbWUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgYWRhcHRlci5yZW5hbWUodG1wLCBwYXRoKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOmAgOWbnuebtOWGmSAqL1xuICAgIH1cbiAgfVxuICBhd2FpdCBhZGFwdGVyLndyaXRlKHBhdGgsIHRleHQpO1xuICB0cnkge1xuICAgIGF3YWl0IGFkYXB0ZXIucmVtb3ZlPy4odG1wKTtcbiAgfSBjYXRjaCB7XG4gICAgLyog5bmC562JICovXG4gIH1cbn1cblxuLyoqIOi9r+WKoOi9ve+8mummluasoeWuieijheaXtuWGheWtmOa4heWNlei/mOayoei/meS4quebruW9le+8jOWFiOWIt+aWsOWGjeWQr+eUqCAqL1xuYXN5bmMgZnVuY3Rpb24gZW5hYmxlUGx1Z2luKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBwbHVnaW5zID0gcGx1Z2luc09mKGFwcCk7XG4gIGlmICghcGx1Z2lucykgcmV0dXJuIGZhbHNlO1xuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHJldHVybiB0cnVlO1xuICAvLyDlt7LlkK/nlKjkvYblrp7kvovmsqHliqDovb3vvIjphY3nva7lhpnnnYDlvIDjgIHlrp7pmYXmsqHliqDovb3vvInvvJrlhYjlhbPmjonlho3lvIDvvIxlbmFibGVQbHVnaW5BbmRTYXZlIOaJjeS8muecn+atoyBsb2FkXG4gIGlmIChpc1BsdWdpbkVuYWJsZWQoYXBwLCBzcGVjKSkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkaXNhYmxlID0gKHBsdWdpbnMgYXMgeyBkaXNhYmxlUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSkuZGlzYWJsZVBsdWdpbjtcbiAgICAgIGlmICh0eXBlb2YgZGlzYWJsZSA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgZGlzYWJsZS5jYWxsKHBsdWdpbnMsIHNwZWMuaWQpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDph43ovb3liY3lhbPpl63lpLHotKXvvIjnu6fnu63lsJ3or5XlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHBsdWdpbnMubG9hZE1hbmlmZXN0cyA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgcGx1Z2lucy5sb2FkTWFuaWZlc3RzKCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5riF5Y2V5Yi35paw5aSx6LSl77yI57un57ut5bCd6K+V5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHBsdWdpbnMuZW5hYmxlUGx1Z2luQW5kU2F2ZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgYXdhaXQgcGx1Z2lucy5lbmFibGVQbHVnaW5BbmRTYXZlKHNwZWMuaWQpO1xuICAgIH0gZWxzZSBpZiAodHlwZW9mIHBsdWdpbnMuZW5hYmxlUGx1Z2luID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBhd2FpdCBwbHVnaW5zLmVuYWJsZVBsdWdpbihzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOiHquWKqOWQr+eUqOWksei0pe+8iOW3suijheWlve+8jOmcgOaJi+WKqOWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIC8vIOWGhemDqCBBUEkg55qEIGVuYWJsZSDlj6rmlLnkuoblvIDlhbPjgIHmsqHnnJ/mraPliqDovb3nmoTmg4XlhrXvvIjnnJ/mnLrlrp7mtYvvvInvvJrooaXkuIDmrKEgbG9hZFBsdWdpblxuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHtcbiAgICBhd2FpdCBtYXJrRW5hYmxlZChwbHVnaW5zLCBzcGVjKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuICB0cnkge1xuICAgIGNvbnN0IGxvYWQgPSAocGx1Z2lucyBhcyB7IGxvYWRQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9KS5sb2FkUGx1Z2luO1xuICAgIGlmICh0eXBlb2YgbG9hZCA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgbG9hZC5jYWxsKHBsdWdpbnMsIHNwZWMuaWQpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOWKoOi9veWksei0pe+8iOW3suijheWlve+8jOmcgOaJi+WKqOWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkge1xuICAgIGF3YWl0IG1hcmtFbmFibGVkKHBsdWdpbnMsIHNwZWMpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIHJldHVybiBmYWxzZTtcbn1cblxuLyoqIOaKiuaPkuS7tiBpZCDooaXlm57lkK/nlKjpm4blkIjlubbokL3nm5jvvIhsb2FkUGx1Z2luIOWPquWKoOi9veWunuS+i+OAgeS4jeS4gOWumuWGmeW8gOWFs++8iSAqL1xuYXN5bmMgZnVuY3Rpb24gbWFya0VuYWJsZWQocGx1Z2luczogUGx1Z2luc0xpa2UsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgZW5hYmxlZCA9IHBsdWdpbnMuZW5hYmxlZFBsdWdpbnM7XG4gIHRyeSB7XG4gICAgaWYgKGVuYWJsZWQgJiYgdHlwZW9mIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5hZGQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5hZGQoc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH0gZWxzZSBpZiAoQXJyYXkuaXNBcnJheShlbmFibGVkKSAmJiAhZW5hYmxlZC5pbmNsdWRlcyhzcGVjLmlkKSkge1xuICAgICAgZW5hYmxlZC5wdXNoKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5ZCv55So54q25oCB5YaZ5YWl5aSx6LSlOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbn1cblxuLyoqIOWPquWBmuWQr+eUqO+8iOS4jemHjeS4i+S4ieS7tuWll++8ie+8muW3suijheS9huemgeeUqOedgOeahOWFpeWPo+eCueWHu+aXtui1sOi/meadoSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVuYWJsZUNvbXBhbmlvbihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgcmV0dXJuIGVuYWJsZVBsdWdpbihhcHAsIHNwZWMpO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDlronoo4UgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25JbnN0YWxsUmVzdWx0IHtcbiAgdmVyc2lvbjogc3RyaW5nO1xuICBkaXI6IHN0cmluZztcbiAgZW5hYmxlZDogYm9vbGVhbjtcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uSW5zdGFsbEhvb2tzIHtcbiAgb25TdGFnZT86ICh0ZXh0OiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmNvbnN0IGluc3RhbGxJbkZsaWdodCA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+PigpO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5zdGFsbENvbXBhbmlvbihcbiAgYXBwOiB1bmtub3duLFxuICBzcGVjOiBDb21wYW5pb25TcGVjLFxuICBob29rczogQ29tcGFuaW9uSW5zdGFsbEhvb2tzID0ge30sXG4pOiBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+IHtcbiAgY29uc3QgcnVubmluZyA9IGluc3RhbGxJbkZsaWdodC5nZXQoc3BlYy5pZCk7XG4gIGlmIChydW5uaW5nKSByZXR1cm4gcnVubmluZztcbiAgY29uc3QgcnVuID0gaW5zdGFsbE9uZShhcHAsIHNwZWMsIGhvb2tzKS5maW5hbGx5KCgpID0+IHtcbiAgICBpZiAoaW5zdGFsbEluRmxpZ2h0LmdldChzcGVjLmlkKSA9PT0gcnVuKSBpbnN0YWxsSW5GbGlnaHQuZGVsZXRlKHNwZWMuaWQpO1xuICB9KTtcbiAgaW5zdGFsbEluRmxpZ2h0LnNldChzcGVjLmlkLCBydW4pO1xuICByZXR1cm4gcnVuO1xufVxuXG5hc3luYyBmdW5jdGlvbiBpbnN0YWxsT25lKFxuICBhcHA6IHVua25vd24sXG4gIHNwZWM6IENvbXBhbmlvblNwZWMsXG4gIGhvb2tzOiBDb21wYW5pb25JbnN0YWxsSG9va3MsXG4pOiBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+IHtcbiAgY29uc3Qgc3RhZ2UgPSAodGV4dDogc3RyaW5nKTogdm9pZCA9PiBob29rcy5vblN0YWdlPy4odGV4dCk7XG5cbiAgc3RhZ2UoJ+iOt+WPluacgOaWsOeJiOKApicpO1xuICBjb25zdCByZWxlYXNlID0gYXdhaXQgZmV0Y2hMYXRlc3Qoc3BlYyk7XG5cbiAgc3RhZ2UoYOS4i+i9vSAke3JlbGVhc2UudmVyc2lvbn3igKZgKTtcbiAgY29uc3QgYXNzZXRzID0gYXdhaXQgZG93bmxvYWRBc3NldHMoc3BlYywgcmVsZWFzZS50YWcpO1xuICBhc3NlcnRBc3NldCgnbWFpbi5qcycsIGFzc2V0cy5tYWluSnMsIDEwMDApO1xuICBhc3NlcnRBc3NldCgnc3R5bGVzLmNzcycsIGFzc2V0cy5zdHlsZXMsIDEpO1xuXG4gIHN0YWdlKCflhpnlhaXmj5Lku7bnm67lvZXigKYnKTtcbiAgY29uc3QgZGlyID0gcGx1Z2luRGlyT2YoYXBwLCBzcGVjKTtcbiAgYXdhaXQgZW5zdXJlRGlyKGFwcCwgZGlyKTtcbiAgLy8gbWFuaWZlc3Qg5pyA5ZCO5YaZ77ya5Lit6YCU5aSx6LSl5pe2IE9ic2lkaWFuIOS7jeaMieaXp+eJiOWKoOi9ve+8jOS4jeS8mueVmeS4i+OAjOWjsOensOijheWlveWNtOaJk+S4jeW8gOOAjeeahOWdj+adoeebrlxuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vbWFpbi5qc2AsIGFzc2V0cy5tYWluSnMpO1xuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vc3R5bGVzLmNzc2AsIGFzc2V0cy5zdHlsZXMpO1xuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vbWFuaWZlc3QuanNvbmAsIHJlbGVhc2UubWFuaWZlc3RUZXh0KTtcblxuICBzdGFnZSgn5qC45a+55a6J6KOF57uT5p6c4oCmJyk7XG4gIGNvbnN0IGNoZWNrID0gYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKGFwcCwgc3BlYyk7XG4gIGlmICghY2hlY2suaW5zdGFsbGVkIHx8IGNvbXBhcmVWZXJzaW9ucyhjaGVjay52ZXJzaW9uLCByZWxlYXNlLnZlcnNpb24pICE9PSAwKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgYOWuieijheWQjueJiOacrOWvueS4jeS4iu+8iOejgeebmCAke2NoZWNrLnZlcnNpb24gfHwgJ+ivu+S4jeWIsCd977yM5pyf5pybICR7cmVsZWFzZS52ZXJzaW9ufe+8ie+8m+WPr+mHjeivleS4gOasoWAsXG4gICAgKTtcbiAgfVxuXG4gIHN0YWdlKCflkK/nlKjmj5Lku7bigKYnKTtcbiAgY29uc3QgZW5hYmxlZCA9IGF3YWl0IGVuYWJsZVBsdWdpbihhcHAsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uOiByZWxlYXNlLnZlcnNpb24sIGRpciwgZW5hYmxlZCwgdmlhOiBhc3NldHMudmlhIH07XG59XG5cbi8qKiDmiZPlvIDku5PlupPpobXvvIjlronoo4XnqpfnmoQgR2l0SHViIOaMiemSru+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvblJlcG9Vcmwoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRodWIuY29tLyR7c3BlYy5yZXBvU2x1Z31gO1xufVxuIiwgIi8qKlxuICog5YaF572u5YWl5Y+j5pyq5a6J6KOF5pe255qE6K+05piOIC8g5a6J6KOF5bCP56qX44CCXG4gKlxuICog5Lqk5LqS5LiOIGJ6IOmmlumhteOAjOiusOi0puacrCAvIOWkjeS5oOOAjemCo+adoeWklumDqOWFpeWPo+S4gOiHtO+8mlxuICog6K+05piO5a6D5piv5LuA5LmIIOKGkiDngrnjgIzlronoo4XlubbmiZPlvIDjgI3ihpIg6LWwIGNvbXBhbmlvbnMudHMg55qE5a6J6KOF6ZO+6Lev77yIR2l0SHViIOS4uyDihpIg56CB5LqR5aSH77yJXG4gKiDihpIg6KOF5aW96Ieq5Yqo5ZCv55SoIOKGkiDlhbPnqpcg4oaSIOiuqeS9jeW5tuaJk+W8gOWug+OAglxuICovXG5pbXBvcnQgeyBNb2RhbCwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25SZXBvVXJsLFxuICBpbnN0YWxsQ29tcGFuaW9uLFxuICB0eXBlIENvbXBhbmlvblNwZWMsXG59IGZyb20gJy4vY29tcGFuaW9ucyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSW5zdGFsbE1vZGFsT3B0aW9ucyB7XG4gIGFwcDogQXBwO1xuICBzcGVjOiBDb21wYW5pb25TcGVjO1xuICAvKiog5Y2K6KOF77yI55uu5b2V5Zyo44CBbWFuaWZlc3Qg6K+75LiN5Ye677yJ77ya5oyJ6ZKu5pS544CM6YeN5paw5a6J6KOF44CNICovXG4gIGJyb2tlbj86IGJvb2xlYW47XG4gIC8qKiDoo4Xlpb3lubblkK/nlKjlkI7osIPnlKjvvJrosIPnlKjmlrnotJ/otKPorqnkvY3vvIjmlLbotbfpppbpobXvvInlubbmiZPlvIDlr7nmlrkgKi9cbiAgb25JbnN0YWxsZWQ6ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIGV4dGVuZHMgTW9kYWwge1xuICBwcml2YXRlIHNwZWM6IENvbXBhbmlvblNwZWM7XG4gIHByaXZhdGUgYnJva2VuOiBib29sZWFuO1xuICBwcml2YXRlIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgcHJpdmF0ZSBidXN5ID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhZ2VFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGluc3RhbGxCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBsYXRlckJ0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlcG9CdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcihvcHRzOiBJbnN0YWxsTW9kYWxPcHRpb25zKSB7XG4gICAgc3VwZXIob3B0cy5hcHApO1xuICAgIHRoaXMuc3BlYyA9IG9wdHMuc3BlYztcbiAgICB0aGlzLmJyb2tlbiA9ICEhb3B0cy5icm9rZW47XG4gICAgdGhpcy5vbkluc3RhbGxlZCA9IG9wdHMub25JbnN0YWxsZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwsIG1vZGFsRWwsIHRpdGxlRWwgfSA9IHRoaXM7XG4gICAgbW9kYWxFbC5hZGRDbGFzcygnYnotaG9tZS1pbnN0YWxsLW1vZGFsJyk7XG4gICAgLy8g5qCH6aKY5Y+q55WZ5Zyo5YaF5a655Yy655qEIGhlcm8g6YeM77yI5LiOIGJ6IOmmlumhteeahOWuieijheWwj+eql+WQjOeJiOW8j++8ie+8jOWOn+eUn+agh+mimOagj+S4jemHjeWkjeaYvuekulxuICAgIHRpdGxlRWw/LmFkZENsYXNzKCdiei1ob21lLW1vZGFsLXRpdGxlLWhpZGRlbicpO1xuICAgIGNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIGNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS1leHQnKTtcbiAgICBjb250ZW50RWwuc3R5bGUuc2V0UHJvcGVydHkoJy0taHgtYWNjZW50LWJhc2UnLCBDT01QQU5JT05fQ09MT1JbdGhpcy5zcGVjLmlkXSB8fCAnIzVmN2Y1NycpO1xuXG4gICAgLyogLS0tLS0tLS0tLSDlpLTpg6jvvJrlm77moIcgKyDlkI3lrZcgLS0tLS0tLS0tLSAqL1xuICAgIGNvbnN0IGhlcm8gPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1oZXJvJyk7XG4gICAgY29uc3QgaWNvbkJveCA9IGhlcm8uY3JlYXRlU3BhbignYnotaG9tZS1leHQtaWMnKTtcbiAgICBzZXRJY29uKGljb25Cb3gsIHRoaXMuc3BlYy5pY29uKTtcbiAgICBjb25zdCBtZXRhID0gaGVyby5jcmVhdGVEaXYoJ2J6LWhvbWUtZXh0LW1ldGEnKTtcbiAgICBtZXRhLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZXh0LXRpdGxlJywgdGV4dDogdGhpcy5zcGVjLmVudHJ5TmFtZSB9KTtcbiAgICBtZXRhLmNyZWF0ZURpdih7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1zdWInLFxuICAgICAgdGV4dDogYCR7dGhpcy5zcGVjLm5hbWV9IMK3IOeLrOeri+aPkuS7tiR7dGhpcy5icm9rZW4gPyAnIMK3IOWuieijheS4jeWujOaVtO+8jOmHjeijheS4gOS4iycgOiAnJ31gLFxuICAgIH0pO1xuXG4gICAgLyogLS0tLS0tLS0tLSDmj4/ov7DkuI7or7TmmI4gLS0tLS0tLS0tLSAqL1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgY2xzOiAnYnotaG9tZS1leHQtZGVzYycsIHRleHQ6IGNvbXBhbmlvbkRlc2ModGhpcy5zcGVjKSB9KTtcbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1ub3RlJyxcbiAgICAgIHRleHQ6ICflt7LlnKggT2JzaWRpYW4g56S+5Yy65o+S5Lu25biC5Zy65LiK5p6244CC5LiN55So6Lez5Ye65Y675om+77ya54K55LiL6Z2i55qE5oyJ6ZKu5bCx5Lya6KOF5aW944CB6Ieq5Yqo5ZCv55So5bm25omT5byA44CCJyxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g6Zi25q615o+Q56S677yI5a6J6KOF5pe25omN5Ye6546w77yJIC0tLS0tLS0tLS0gKi9cbiAgICB0aGlzLnN0YWdlRWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1zdGFnZScpO1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSB0cnVlO1xuXG4gICAgLyogLS0tLS0tLS0tLSDliqjkvZwgLS0tLS0tLS0tLSAqL1xuICAgIGNvbnN0IGFjdGlvbnMgPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1hY3Rpb25zJyk7XG4gICAgdGhpcy5yZXBvQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1yZXBvJywgdGV4dDogJ0dpdEh1YicgfSk7XG4gICAgdGhpcy5yZXBvQnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICBhY3Rpb25zLmNyZWF0ZVNwYW4oeyBjbHM6ICdiei1ob21lLWV4dC1zcGFjZXInIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4gPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IGNsczogJ2J6LWhvbWUtZXh0LWxhdGVyJywgdGV4dDogJ+eojeWQjicgfSk7XG4gICAgdGhpcy5sYXRlckJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgdGhpcy5pbnN0YWxsQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtaW5zdGFsbCcsXG4gICAgICB0ZXh0OiB0aGlzLmJyb2tlbiA/ICfph43mlrDlronoo4XlubbmiZPlvIAnIDogJ+WuieijheW5tuaJk+W8gCcsXG4gICAgfSk7XG4gICAgdGhpcy5pbnN0YWxsQnRuLnR5cGUgPSAnYnV0dG9uJztcblxuICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdm9pZCB0aGlzLmRvSW5zdGFsbCgpO1xuICAgIHRoaXMubGF0ZXJCdG4ub25jbGljayA9ICgpID0+IHRoaXMuY2xvc2UoKTtcbiAgICB0aGlzLnJlcG9CdG4ub25jbGljayA9ICgpID0+IHdpbmRvdy5vcGVuKGNvbXBhbmlvblJlcG9VcmwodGhpcy5zcGVjKSwgJ19ibGFuaycpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRTdGFnZSh0ZXh0OiBzdHJpbmcsIHRvbmU6ICdpbmZvJyB8ICd3YXJuJyB8ICdiYWQnID0gJ2luZm8nKTogdm9pZCB7XG4gICAgdGhpcy5zdGFnZUVsLmhpZGRlbiA9IGZhbHNlO1xuICAgIHRoaXMuc3RhZ2VFbC5zZXRUZXh0KHRleHQpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtd2FybicsIHRvbmUgPT09ICd3YXJuJyk7XG4gICAgdGhpcy5zdGFnZUVsLnRvZ2dsZUNsYXNzKCdpcy1iYWQnLCB0b25lID09PSAnYmFkJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRvSW5zdGFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5idXN5KSByZXR1cm47XG4gICAgdGhpcy5idXN5ID0gdHJ1ZTtcbiAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+WuieijheS4reKApicpO1xuICAgIHRoaXMuc2V0U3RhZ2UoJ+iOt+WPluacgOaWsOeJiOKApicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCBpbnN0YWxsQ29tcGFuaW9uKHRoaXMuYXBwLCB0aGlzLnNwZWMsIHtcbiAgICAgICAgb25TdGFnZTogKHRleHQpID0+IHRoaXMuc2V0U3RhZ2UodGV4dCksXG4gICAgICB9KTtcbiAgICAgIGlmICghcmVzdWx0LmVuYWJsZWQpIHtcbiAgICAgICAgLy8g5LiJ5Lu25aWX5bey6JC955uY77yM5Y+q5piv5rKh6IO96Ieq5Yqo5ZCv55So77ya6K+05riF5Y675ZOq5byA77yM5Yir5oqK44CM6KOF5aW95LqG44CN6K+05oiQ44CM6KOF5aSx6LSl44CNXG4gICAgICAgIHRoaXMuc2V0U3RhZ2UoYOW3suijheWlvSAke3Jlc3VsdC52ZXJzaW9ufe+8jOS9huayoeiDveiHquWKqOWQr+eUqO+8muWIsOOAjOiuvue9riDihpIg56ys5LiJ5pa55o+S5Lu244CN6YeM5ZCv55SoYCwgJ3dhcm4nKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+WujOaIkCcpO1xuICAgICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHRoaXMuc2V0U3RhZ2UoJ+W3suijheWlve+8jOato+WcqOaJk+W8gOKApicpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgICAgYXdhaXQgdGhpcy5vbkluc3RhbGxlZCgpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnN0IG1lc3NhZ2UgPSBTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpO1xuICAgICAgdGhpcy5zZXRTdGFnZShg5a6J6KOF5aSx6LSl77yaJHttZXNzYWdlfWAsICdiYWQnKTtcbiAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCfph43or5UnKTtcbiAgICAgIHRoaXMuaW5zdGFsbEJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5sYXRlckJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5yZXBvQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICB0aGlzLmJ1c3kgPSBmYWxzZTtcbiAgICB9XG4gIH1cbn1cblxuLyogR2l0SHViIEFib3V0IOeahOS4reaWh+WOn+aWh++8iOS4jiBieiDpppbpobXlhaXlj6PlkIzmupDvvIwyMDI2LTEyLTAxIOWvuei/h++8iSAqL1xuZnVuY3Rpb24gY29tcGFuaW9uRGVzYyhzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgc3dpdGNoIChzcGVjLmlkKSB7XG4gICAgY2FzZSAnYnotcmVhZGVyJzpcbiAgICAgIHJldHVybiAn5oqKIE9ic2lkaWFuIOWPmOaIkOS4gOS4quiDveivu+S5pueahOWcsOaWueOAguahjOmdouerryArIOenu+WKqOerr+OAgeWkmuagvOW8j++8iOWMheaLrCBQREbvvIzmvKvnlLvvvInvvIwnXG4gICAgICAgICsgJ+WkmuivreiogOOAgUFJIOmUmuWumui/vemXriAvIOWFqOS5pumXruetlCAvIOivreS5ieaQnOe0oiAvIOefpeivhuW6k+OAgeemu+e6v+WQrOS5puOAgeWPjOmTvu+8jOe7n+iuoe+8jOaVsOaNruWFqOmDqOacrOWcsOOAgic7XG4gICAgY2FzZSAnYnotcmV2aWV3JzpcbiAgICAgIHJldHVybiAnYnogcmV2aWV3IOaKiuWItuWNoeOAgeaVtOWNoeS6pOe7mSBBSe+8jOiuqeS9oOS4k+azqOmYheivu+S4juWkjeS5oOOAgidcbiAgICAgICAgKyAn5YaF572uIEZTUlMg6Ze06ZqU6YeN5aSN566X5rOV77yM5L6d5o2u6K6w5b+G56iz5a6a5oCn5Yqo5oCB5o6S5pyf77yM5bm25oyJ5L2g55qE5aSN5Lmg6K6w5b2V6Ieq6YCC5bqU5ouf5ZCI5Y+C5pWw44CCJ1xuICAgICAgICArICfnlKjmm7TlsJHnmoTlpI3kuaDmrKHmlbDvvIzorrDlvpfmm7TniaLjgIInO1xuICAgIGNhc2UgJ2J6LWJpbGwnOlxuICAgICAgcmV0dXJuICdBSSDorrDotKbmnKzvvIzmm7Tlv6vjgIHmm7Tlh4bvvIzmm7Tmh4LkvaDjgILorqTllYbmiLfjgIHmoIfms6jliIbmrafjgIHnu5nlu7rorq7jgIHmiKrlm77pgJ/orrDvvIwnXG4gICAgICAgICsgJ+aUtuaUr+OAgeWIhuexu+OAgeiuoumYheS4juW8guW4uOWFqOaOjOaPoeOAgic7XG4gICAgZGVmYXVsdDpcbiAgICAgIHJldHVybiBzcGVjLmRlc2M7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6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QixhQUFLLE1BQU0sT0FBTztBQUFBLE1BQ3BCO0FBQUEsTUFDQSxpQkFBaUIsQ0FBQyxVQUFrQjtBQUNsQyxhQUFLLFNBQVMsa0JBQWtCLEtBQUs7QUFDckMsYUFBSyxNQUFNLE9BQU87QUFBQSxNQUNwQjtBQUFBLE1BQ0EsTUFBTSxNQUFNLEtBQUssU0FBUyxLQUFLO0FBQUEsTUFDL0IsTUFBTSxNQUFNLEtBQUssS0FBSyxLQUFLO0FBQUEsSUFDN0I7QUFDQSxJQUFDLE9BQThDLFVBQVUsSUFBSTtBQUFBLEVBQy9EO0FBQ0Y7QUFTQSxTQUFTLGFBQWEsS0FBYyxJQUFxQjtBQTdQekQ7QUE4UEUsUUFBTSxZQUFZLGdDQUFxQyxhQUFyQyxtQkFBK0M7QUFDakUsU0FBTyxDQUFDLENBQUMsWUFBWSxPQUFPLFVBQVUsZUFBZSxLQUFLLFVBQVUsRUFBRTtBQUN4RTtBQUVBLFNBQVMsTUFBTSxJQUEyQjtBQUN4QyxTQUFPLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLEVBQUUsQ0FBQztBQUN6RDtBQUVBLGVBQWUsZUFBZSxLQUFjLElBQVksV0FBcUM7QUFDM0YsUUFBTSxXQUFXLEtBQUssSUFBSSxJQUFJO0FBQzlCLEtBQUc7QUFDRCxRQUFJLGFBQWEsS0FBSyxFQUFFLEVBQUcsUUFBTztBQUNsQyxVQUFNLE1BQU0sR0FBRztBQUFBLEVBQ2pCLFNBQVMsS0FBSyxJQUFJLElBQUk7QUFDdEIsU0FBTyxhQUFhLEtBQUssRUFBRTtBQUM3QjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfb2JzaWRpYW4iLCAiZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgInRleHQiLCAidmVyc2lvbiIsICJpbXBvcnRfb2JzaWRpYW4iXQp9Cg==

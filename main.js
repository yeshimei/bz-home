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
  /** 全部入口（按 order 排；同 order 保持注册顺序，不再按名字重排） */
  list() {
    const all = [...this.entries.values()].filter((e) => !this.hidden.has(e.id));
    all.sort((a, b) => {
      var _a, _b;
      return ((_a = a.order) != null ? _a : FALLBACK_ORDER) - ((_b = b.order) != null ? _b : FALLBACK_ORDER);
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
    if (el) el.textContent = `当前：${label}`;
  }
  /** 重新渲染（注册表变化 / 显示时） */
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
    if (tiles) tiles.innerHTML = all.map((e) => this.entryHtml(e, true)).join("");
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
                <span class="bzhm-pr-go bzhm-now">当前：${this.hostLabel}</span>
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
      const row = e.target.closest(".bzhm-erow, .bzhm-m-tile");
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
    this.app.workspace.onLayoutReady(() => {
      this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
      this.panel.render();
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
  /** 行尾灰字：内置插件看安装状态；其余入口不给灰字（没有可信口径就不编） */
  badgeOf(entry) {
    const spec = companionOf(entry.id);
    if (!spec) return "";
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
    const added = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    if (added > 0) this.panel.render();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2tub3duLnRzIiwgInNyYy9yZWdpc3RyeS50cyIsICJzcmMvcGFuZWwudHMiLCAic3JjL2hvc3QvaG9zdC50cyIsICJzcmMvaG9zdC92aWV3LnRzIiwgInNyYy9zZXR0aW5ncy50cyIsICJzcmMvY29tcGFuaW9ucy50cyIsICJzcmMvaW5zdGFsbC1tb2RhbC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBieiBob21lIOKAlCDpgJrnlKjlhaXlj6MgKyDlj6/lgZzpnaDlpJblo7PjgIJcbiAqXG4gKiDmnKzouqvkuI3muLLmn5Pku7vkvZXln5/nmoTlhoXlrrnvvJrlhaXlj6PmnaXoh6rjgIzlhoXnva7nmoTkuInkuKrphY3lpZfmj5Lku7bjgI0rXG4gKiDjgIzoh6rliqjlj5HnjrDlhbbku5bmj5Lku7bnmoQgKi1vcGVuIOWRveS7pOOAjSvjgIzlhbbku5bmj5Lku7bpgJrov4cgd2luZG93LmJ6SG9tZS5yZWdpc3RlciDkuLvliqjms6jlhozjgI3jgIJcbiAqIOmdouadv+WPquacieS4gOS7ve+8jOWPr+S7peaLluaIkOa1rueqlyAvIOW3puagj+mhtSAvIOWPs+agj+mhtSAvIOagh+etvumhtSAvIOW6leagjyAvIOeBteWKqOWymyAvIOW3pui0tOi+uSAvXG4gKiDlj7PotLTovrkgLyDlm77moIfljLogLyDnirbmgIHmoI8gLyDpobXnnInlm77moIfjgIJcbiAqL1xuaW1wb3J0IHsgTm90aWNlLCBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBCUklER0VfS0VZLCBFbnRyeVJlZ2lzdHJ5LCB0eXBlIEJ6SG9tZUVudHJ5LCB0eXBlIEJ6SG9tZUJyaWRnZSB9IGZyb20gJy4vcmVnaXN0cnknO1xuaW1wb3J0IHsgUGFuZWwgfSBmcm9tICcuL3BhbmVsJztcbmltcG9ydCB7IEhvc3RNYW5hZ2VyIH0gZnJvbSAnLi9ob3N0L2hvc3QnO1xuaW1wb3J0IHsgSE9NRV9WSUVXX1RZUEUsIEhvbWVWaWV3IH0gZnJvbSAnLi9ob3N0L3ZpZXcnO1xuaW1wb3J0IHsgQnpIb21lU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OUyxcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25CYWRnZSxcbiAgY29tcGFuaW9uT2YsXG4gIGVuYWJsZUNvbXBhbmlvbixcbiAgaXNDb21wYW5pb25IZWFsdGh5LFxuICByZWFkQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3RhdGUsXG4gIHR5cGUgQ29tcGFuaW9uU3BlYyxcbn0gZnJvbSAnLi9jb21wYW5pb25zJztcbmltcG9ydCB7IENvbXBhbmlvbkluc3RhbGxNb2RhbCB9IGZyb20gJy4vaW5zdGFsbC1tb2RhbCc7XG5pbXBvcnQgeyBDT01QQU5JT05fT1JERVIgfSBmcm9tICcuL2tub3duJztcblxuaW50ZXJmYWNlIFBsdWdpbkRhdGEge1xuICBraW5kPzogc3RyaW5nO1xuICBmbG9hdD86IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGw7XG4gIGhpZGRlbj86IHN0cmluZ1tdO1xufVxuXG4vKiog5YaF572u5o+S5Lu25YWl5Y+j562J55qE5ZG95Luk5rOo5YaM5LiK6ZmQ77ya5Yia5ZCv55So5pe2IGNvbW1hbmRzIOihqOimgeetiSBvbmxvYWQg6LeR5a6MICovXG5jb25zdCBDT01NQU5EX1dBSVRfTVMgPSAxMjAwMDtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQnpIb21lUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgcmVnaXN0cnkgPSBuZXcgRW50cnlSZWdpc3RyeSgpO1xuICBob3N0ITogSG9zdE1hbmFnZXI7XG4gIHBhbmVsITogUGFuZWw7XG4gIHByaXZhdGUgZGF0YTogUGx1Z2luRGF0YSA9IHt9O1xuICBwcml2YXRlIGNvbXBhbmlvblN0YXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBDb21wYW5pb25TdGF0ZT4oKTtcbiAgcHJpdmF0ZSBjb21wYW5pb25SZWZyZXNoQXQgPSAwO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmRhdGEgPSAoKGF3YWl0IHRoaXMubG9hZERhdGEoKS5jYXRjaCgoKSA9PiBudWxsKSkgYXMgUGx1Z2luRGF0YSB8IG51bGwpID8/IHt9O1xuXG4gICAgdGhpcy5yZWdpc3RlckNvbXBhbmlvbnMoKTtcbiAgICB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgdGhpcy5yZWdpc3RyeS5yZXN0b3JlSGlkZGVuKHRoaXMuZGF0YS5oaWRkZW4pO1xuXG4gICAgdGhpcy5wYW5lbCA9IG5ldyBQYW5lbCh7XG4gICAgICBlbnRyaWVzOiAoKSA9PiB0aGlzLnJlZ2lzdHJ5Lmxpc3QoKSxcbiAgICAgIHJ1bjogKGVudHJ5KSA9PiB0aGlzLmhvc3QucnVuRW50cnkoZW50cnkpLFxuICAgICAgYmFkZ2U6IChlbnRyeSkgPT4gdGhpcy5iYWRnZU9mKGVudHJ5KSxcbiAgICAgIGRpbTogKGVudHJ5KSA9PiB0aGlzLmlzRGltKGVudHJ5KSxcbiAgICB9KTtcbiAgICAvLyDluIPlsYDlsLHnu6rlkI7lho3miavkuIDmrKHvvJrliKvnmoTmj5Lku7blj6/og73mr5TmnKzmj5Lku7bmmZogb25sb2Fk77yM6YKj5pe25ZG95Luk6KGo6L+Y5rKh6ZO65ruh44CCXG4gICAgLy8g5rOo5YaM5b+F6aG75pS+5Zyo6Z2i5p2/5bu65aW95LmL5ZCO4oCU4oCU5biD5bGA5bey5bCx57uq5pe26L+Z5Liq5Zue6LCD5Lya5ZCM5q2l5omn6KGM44CCXG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4ge1xuICAgICAgdGhpcy5yZWdpc3RyeS5kaXNjb3Zlcih0aGlzLmFwcCwgbmV3IFNldChDT01QQU5JT05TLm1hcCgoc3BlYykgPT4gc3BlYy5jb21tYW5kKSkpO1xuICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICB9KTtcbiAgICB0aGlzLmhvc3QgPSBuZXcgSG9zdE1hbmFnZXIodGhpcywgdGhpcy5wYW5lbCk7XG5cbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhIT01FX1ZJRVdfVFlQRSwgKGxlYWYpID0+IG5ldyBIb21lVmlldyhsZWFmLCB0aGlzLmhvc3QpKTtcblxuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICfmiZPlvIDlhaXlj6PpnaLmnb8nLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm9wZW4oKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWZsb2F0JywgbmFtZTogJ+WBnOmdoO+8mua1rueqlycsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3Quc2hvd0Zsb2F0KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1sZWZ0JywgbmFtZTogJ+WBnOmdoO+8muW3puagj+mhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuU2lkZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtcmlnaHQnLCBuYW1lOiAn5YGc6Z2g77ya5Y+z5qCP6aG1JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5ob3N0Lm9wZW5TaWRlKCdyaWdodCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtdGFiJywgbmFtZTogJ+WBnOmdoO+8muagh+etvumhtScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuVGFiKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdwbGFjZS1ib3R0b20nLCBuYW1lOiAn5YGc6Z2g77ya5bqV5qCPJywgY2FsbGJhY2s6ICgpID0+IHRoaXMuaG9zdC5tb3VudEJvdHRvbSgpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtaXNsYW5kJywgbmFtZTogJ+WBnOmdoO+8mueBteWKqOWymycsIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmhvc3QubW91bnRJc2xhbmQoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWVkZ2UtbGVmdCcsIG5hbWU6ICflgZzpnaDvvJrlt6botLTovrknLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50RWRnZSgnbGVmdCcpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAncGxhY2UtZWRnZS1yaWdodCcsIG5hbWU6ICflgZzpnaDvvJrlj7PotLTovrknLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50RWRnZSgncmlnaHQnKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXJpYmJvbicsIG5hbWU6ICflgZzpnaDvvJrlm77moIfljLonLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50UmliYm9uRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLXN0YXR1c2JhcicsIG5hbWU6ICflgZzpnaDvvJrnirbmgIHmoI8nLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50U3RhdHVzYmFyRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3BsYWNlLWhlYWRlcicsIG5hbWU6ICflgZzpnaDvvJrpobXnnInlm77moIcnLCBjYWxsYmFjazogKCkgPT4gdGhpcy5ob3N0Lm1vdW50SGVhZGVyRW50cnkoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoe1xuICAgICAgaWQ6ICdyZXNjYW4tZW50cmllcycsXG4gICAgICBuYW1lOiAn6YeN5paw5omr5o+P5YWl5Y+jJyxcbiAgICAgIGNhbGxiYWNrOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IG4gPSB0aGlzLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgICAgICBuZXcgTm90aWNlKG4gPiAwID8gYOaWsOWiniAke259IOS4quWFpeWPo2AgOiAn5rKh5pyJ5Y+R546w5paw5YWl5Y+jJyk7XG4gICAgICB9LFxuICAgIH0pO1xuXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKCkgPT4gdGhpcy5ob3N0Lm9uQWN0aXZlTGVhZkNoYW5nZSgpKSk7XG4gICAgdGhpcy5pbnN0YWxsQnJpZGdlKCk7XG4gICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBCekhvbWVTZXR0aW5nVGFiKHRoaXMpKTtcblxuICAgIGF3YWl0IHRoaXMuaG9zdC5yZXN0b3JlKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2hDb21wYW5pb25zKCk7XG4gIH1cblxuICBvbnVubG9hZCgpOiB2b2lkIHtcbiAgICBpZiAoKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSkge1xuICAgICAgZGVsZXRlICh3aW5kb3cgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilbQlJJREdFX0tFWV07XG4gICAgfVxuICAgIHRoaXMuaG9zdD8uZGlzcG9zZSgpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhoXnva7kuInkuKrphY3lpZfmj5Lku7YgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIC8qKiDkuInmnaHlhoXnva7lhaXlj6PvvJrlkI3lrZcgLyDlm77moIcgLyDlkb3ku6Tlm7rlrprvvIznirbmgIHlvILmraXooaXkuIrvvIjlhYjmuLLmn5PvvIzor7vlrozlho3ngbDvvIkgKi9cbiAgcHJpdmF0ZSByZWdpc3RlckNvbXBhbmlvbnMoKTogdm9pZCB7XG4gICAgQ09NUEFOSU9OUy5mb3JFYWNoKChzcGVjKSA9PiB7XG4gICAgICB0aGlzLnJlZ2lzdHJ5LnJlZ2lzdGVyKHtcbiAgICAgICAgaWQ6IHNwZWMuaWQsXG4gICAgICAgIG5hbWU6IHNwZWMuZW50cnlOYW1lLFxuICAgICAgICBpY29uOiBzcGVjLmljb24sXG4gICAgICAgIGNvbG9yOiBDT01QQU5JT05fQ09MT1Jbc3BlYy5pZF0sXG4gICAgICAgIGRlc2M6IHNwZWMuZGVzYyxcbiAgICAgICAgb3duZXI6ICdjb21wYW5pb24nLFxuICAgICAgICBvcmRlcjogQ09NUEFOSU9OX09SREVSW3NwZWMuaWRdID8/IDkwMCxcbiAgICAgICAgcnVuOiAoKSA9PiB2b2lkIHRoaXMub3BlbkNvbXBhbmlvbihzcGVjKSxcbiAgICAgIH0pO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIOihjOWwvueBsOWtl++8muWGhee9ruaPkuS7tueci+WuieijheeKtuaAge+8m+WFtuS9meWFpeWPo+S4jee7meeBsOWtl++8iOayoeacieWPr+S/oeWPo+W+hOWwseS4jee8lu+8iSAqL1xuICBwcml2YXRlIGJhZGdlT2YoZW50cnk6IEJ6SG9tZUVudHJ5KTogc3RyaW5nIHtcbiAgICBjb25zdCBzcGVjID0gY29tcGFuaW9uT2YoZW50cnkuaWQpO1xuICAgIGlmICghc3BlYykgcmV0dXJuICcnO1xuICAgIHJldHVybiBjb21wYW5pb25CYWRnZSh0aGlzLmNvbXBhbmlvblN0YXRlcy5nZXQoZW50cnkuaWQpLCBzcGVjKTtcbiAgfVxuXG4gIC8qKiDlj6rmnInjgIzmsqHoo4Xlpb3jgI3miY3ngbDvvIjoo4XkuobkvYbnpoHnlKjnnYDkuI3ngbDvvIzkuI4gYnog6aaW6aG15ZCM5Yik5o2u77yJICovXG4gIHByaXZhdGUgaXNEaW0oZW50cnk6IEJ6SG9tZUVudHJ5KTogYm9vbGVhbiB7XG4gICAgaWYgKCFjb21wYW5pb25PZihlbnRyeS5pZCkpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY29tcGFuaW9uU3RhdGVzLmdldChlbnRyeS5pZCk7XG4gICAgcmV0dXJuICEhc3RhdGUgJiYgIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSk7XG4gIH1cblxuICAvKiog6K+75LiJ5Liq5o+S5Lu255qE5pys5py654q25oCB77yI6K+755uY5aSx6LSl5L+d5oyB546w54q277yM54K55YWl5Y+j5pe25LyaIGZyZXNoIOmHjeafpe+8iSAqL1xuICBwcml2YXRlIGFzeW5jIHJlZnJlc2hDb21wYW5pb25zKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKENPTVBBTklPTlMubWFwKGFzeW5jIChzcGVjKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKHRoaXMuYXBwLCBzcGVjKSk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLyog5Y2V5Liq5aSx6LSl5LiN6L+e57Sv5Y+m5aSW5Lik5LiqICovXG4gICAgICB9XG4gICAgfSkpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gIH1cblxuICAvKiog6Z2i5p2/5q+P5qyh5pi+56S65pe26KGl5LiA5qyh54q25oCB77yI5a6J6KOFIC8g5ZCv55So5ZCO5LiN5b+F6YeN5byA5o+S5Lu277yJ77ybNCDnp5LlhoXkuI3ph43lpI3or7vnm5ggKi9cbiAgcmVmcmVzaENvbXBhbmlvblN0YXRlcygpOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSBEYXRlLm5vdygpO1xuICAgIGlmIChub3cgLSB0aGlzLmNvbXBhbmlvblJlZnJlc2hBdCA8IDQwMDApIHJldHVybjtcbiAgICB0aGlzLmNvbXBhbmlvblJlZnJlc2hBdCA9IG5vdztcbiAgICAvLyDpobrluKbooaXmiavlhaXlj6PvvJrnlKjmiLflj6/og73lnKjpnaLmnb/lhbPnnYDnmoTml7blgJnlkK/nlKjkuobliKvnmoTmj5Lku7ZcbiAgICBjb25zdCBhZGRlZCA9IHRoaXMucmVnaXN0cnkuZGlzY292ZXIodGhpcy5hcHAsIG5ldyBTZXQoQ09NUEFOSU9OUy5tYXAoKHNwZWMpID0+IHNwZWMuY29tbWFuZCkpKTtcbiAgICBpZiAoYWRkZWQgPiAwKSB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICB9XG5cbiAgLyoqIOeCueWGhee9ruWFpeWPo++8muayoeijhSDihpIg5a6J6KOF56qX77yb6KOF5LqG5rKh5ZCv55SoIOKGkiDlhYjlkK/nlKjvvJvlho3miafooYzlr7nmlrnlkb3ku6QgKi9cbiAgcHJpdmF0ZSBhc3luYyBvcGVuQ29tcGFuaW9uKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBsZXQgc3RhdGU6IENvbXBhbmlvblN0YXRlO1xuICAgIHRyeSB7XG4gICAgICBzdGF0ZSA9IGF3YWl0IHJlYWRDb21wYW5pb25TdGF0ZSh0aGlzLmFwcCwgc3BlYyk7XG4gICAgICB0aGlzLmNvbXBhbmlvblN0YXRlcy5zZXQoc3BlYy5pZCwgc3RhdGUpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgc3RhdGUgPSB7IGlkOiBzcGVjLmlkLCBkaXI6ICcnLCBpbnN0YWxsZWQ6IGZhbHNlLCB2ZXJzaW9uOiAnJywgZW5hYmxlZDogZmFsc2UsIGJyb2tlbjogZmFsc2UgfTtcbiAgICB9XG4gICAgaWYgKCFpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGUpKSB7XG4gICAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcbiAgICAgIG5ldyBDb21wYW5pb25JbnN0YWxsTW9kYWwoe1xuICAgICAgICBhcHA6IHRoaXMuYXBwLFxuICAgICAgICBzcGVjLFxuICAgICAgICBicm9rZW46IHN0YXRlLmJyb2tlbixcbiAgICAgICAgb25JbnN0YWxsZWQ6ICgpID0+IHRoaXMubGF1bmNoQ29tcGFuaW9uKHNwZWMpLFxuICAgICAgfSkub3BlbigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyDjgIzlvIDlhbPlhpnnnYDlvIDjgIHlrp7kvovlhbblrp7msqHliqDovb3jgI3kuZ/opoHotbDkuIDpgY3lkK/nlKjvvIjnnJ/mnLrlrp7mtYvkvJrnorDliLDvvIlcbiAgICBjb25zdCBsb2FkZWQgPSAhISh0aGlzLmFwcCBhcyB1bmtub3duIGFzIHsgcGx1Z2lucz86IHsgcGx1Z2lucz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0gfSlcbiAgICAgIC5wbHVnaW5zPy5wbHVnaW5zPy5bc3BlYy5pZF07XG4gICAgaWYgKCFzdGF0ZS5lbmFibGVkIHx8ICFsb2FkZWQpIHtcbiAgICAgIGNvbnN0IG9rID0gYXdhaXQgZW5hYmxlQ29tcGFuaW9uKHRoaXMuYXBwLCBzcGVjKTtcbiAgICAgIGlmICghb2spIHtcbiAgICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWuieijhe+8jOS9huayoeiDveiHquWKqOWQr+eUqO+8muWIsOOAjOiuvue9riDihpIg56ys5LiJ5pa55o+S5Lu244CN6YeM5ZCv55SoYCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoQ29tcGFuaW9ucygpO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLmxhdW5jaENvbXBhbmlvbihzcGVjKTtcbiAgfVxuXG4gIC8qKiDorqnkvY0g4oaSIOetieWvueaWueWRveS7pOazqOWGjCDihpIg5omn6KGMICovXG4gIHByaXZhdGUgYXN5bmMgbGF1bmNoQ29tcGFuaW9uKHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmhpZGVGb3JMYXVuY2goKTtcbiAgICBjb25zdCByZWFkeSA9IGF3YWl0IHdhaXRGb3JDb21tYW5kKHRoaXMuYXBwLCBzcGVjLmNvbW1hbmQsIENPTU1BTkRfV0FJVF9NUyk7XG4gICAgaWYgKCFyZWFkeSkge1xuICAgICAgbmV3IE5vdGljZShgJHtzcGVjLm5hbWV9IOW3suWwsee7qu+8jOS9huS4u+mdouadv+ayoeiDveiHquWKqOaJk+W8gO+8muS7juWug+iHquW3seeahOS+p+i+ueagj+Wbvuagh+aIluWRveS7pOmdouadv+i/m+WFpWApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgY29tbWFuZHMgPSAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7IGNvbW1hbmRzOiB7IGV4ZWN1dGVDb21tYW5kQnlJZDogKGlkOiBzdHJpbmcpID0+IHVua25vd24gfSB9KS5jb21tYW5kcztcbiAgICAgIGNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZChzcGVjLmNvbW1hbmQpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIG5ldyBOb3RpY2UoYOaJk+W8gCAke3NwZWMubmFtZX0g5aSx6LSl77yaJHtTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpfWApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGlkZUZvckxhdW5jaCgpOiB2b2lkIHtcbiAgICB0aGlzLmhvc3QuY2xvc2UoKTtcbiAgfVxuXG4gIC8qIC0tLS0tLS0tLS0tLS0tLS0g5pWw5o2u77yI5a6/5Li75b2i5oCBICsg6ZqQ6JeP5YWl5Y+j5YWx55So5LiA5LiqIGRhdGEuanNvbu+8iSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgZ2V0RGF0YSgpOiBQbHVnaW5EYXRhIHtcbiAgICByZXR1cm4gdGhpcy5kYXRhO1xuICB9XG5cbiAgcGF0Y2hEYXRhKHBhdGNoOiBQYXJ0aWFsPFBsdWdpbkRhdGE+KTogdm9pZCB7XG4gICAgdGhpcy5kYXRhID0geyAuLi50aGlzLmRhdGEsIC4uLnBhdGNoIH07XG4gICAgdm9pZCB0aGlzLnNhdmVEYXRhKHRoaXMuZGF0YSkuY2F0Y2goKGUpID0+IGNvbnNvbGUuZXJyb3IoJ1tiei1ob21lXSDkv53lrZjmlbDmja7lpLHotKUnLCBlKSk7XG4gIH1cblxuICAvKiog6ZqQ6JePL+aYvuekuuS4gOS4quWFpeWPo++8iOiuvue9rumhteS4juWQjue7reWPs+mUruiPnOWNleWFseeUqO+8iSAqL1xuICBzZXRFbnRyeUhpZGRlbihpZDogc3RyaW5nLCBoaWRkZW46IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdHJ5LnNldEhpZGRlbihpZCwgaGlkZGVuKTtcbiAgICB0aGlzLnBhdGNoRGF0YSh7IGhpZGRlbjogdGhpcy5yZWdpc3RyeS5oaWRkZW5JZHMoKSB9KTtcbiAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICB9XG5cbiAgLyogLS0tLS0tLS0tLS0tLS0tLSDlhajlsYDmoaUgLS0tLS0tLS0tLS0tLS0tLSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEJyaWRnZSgpOiB2b2lkIHtcbiAgICBjb25zdCBicmlkZ2U6IEJ6SG9tZUJyaWRnZSA9IHtcbiAgICAgIHZlcnNpb246IDEsXG4gICAgICByZWdpc3RlcjogKGVudHJ5OiBCekhvbWVFbnRyeSkgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnJlZ2lzdGVyKGVudHJ5KTtcbiAgICAgICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgICAgIH0sXG4gICAgICB1bnJlZ2lzdGVyOiAoaWQ6IHN0cmluZykgPT4ge1xuICAgICAgICB0aGlzLnJlZ2lzdHJ5LnVucmVnaXN0ZXIoaWQpO1xuICAgICAgICB0aGlzLnBhbmVsLnJlbmRlcigpO1xuICAgICAgfSxcbiAgICAgIHVucmVnaXN0ZXJPd25lcjogKG93bmVyOiBzdHJpbmcpID0+IHtcbiAgICAgICAgdGhpcy5yZWdpc3RyeS51bnJlZ2lzdGVyQnlPd25lcihvd25lcik7XG4gICAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgbGlzdDogKCkgPT4gdGhpcy5yZWdpc3RyeS5saXN0KCksXG4gICAgICBvcGVuOiAoKSA9PiB0aGlzLmhvc3Qub3BlbigpLFxuICAgIH07XG4gICAgKHdpbmRvdyBhcyB1bmtub3duIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtCUklER0VfS0VZXSA9IGJyaWRnZTtcbiAgfVxufVxuXG4vKiAtLS0tLS0tLS0tLS0tLS0tIOWRveS7pOetieW+hSAtLS0tLS0tLS0tLS0tLS0tICovXG5cbmludGVyZmFjZSBDb21tYW5kc0xpa2Uge1xuICBjb21tYW5kcz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBleGVjdXRlQ29tbWFuZEJ5SWQ/OiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bjtcbn1cblxuZnVuY3Rpb24gY29tbWFuZFJlYWR5KGFwcDogdW5rbm93biwgaWQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCBjb21tYW5kcyA9IChhcHAgYXMgeyBjb21tYW5kcz86IENvbW1hbmRzTGlrZSB9KT8uY29tbWFuZHM/LmNvbW1hbmRzO1xuICByZXR1cm4gISFjb21tYW5kcyAmJiBPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5LmNhbGwoY29tbWFuZHMsIGlkKTtcbn1cblxuZnVuY3Rpb24gc2xlZXAobXM6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgbXMpKTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gd2FpdEZvckNvbW1hbmQoYXBwOiB1bmtub3duLCBpZDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBkZWFkbGluZSA9IERhdGUubm93KCkgKyB0aW1lb3V0TXM7XG4gIGRvIHtcbiAgICBpZiAoY29tbWFuZFJlYWR5KGFwcCwgaWQpKSByZXR1cm4gdHJ1ZTtcbiAgICBhd2FpdCBzbGVlcCgyMDApO1xuICB9IHdoaWxlIChEYXRlLm5vdygpIDwgZGVhZGxpbmUpO1xuICByZXR1cm4gY29tbWFuZFJlYWR5KGFwcCwgaWQpO1xufVxuIiwgIi8qKlxuICogYnog5YaF5a656aaW6aG155qE44CM5Z+f5aSW6KeC6KGo44CN77ya5ZG95LukIGlkIOKGkiDlkI3lrZcgLyDlk4HniYzoibIgLyDmjpLkvY3jgIJcbiAqXG4gKiDov5nmmK8qKuWPquivu+eahOinhuinieWvuem9kOihqCoq77yM5LiN5piv5Lia5Yqh5pWw5o2u77yaXG4gKiDpgJrnlKjlhaXlj6PmnKzouqvkuI3mib/ovb3ku7vkvZXln5/nmoTnn6Xor4bvvIzkvYbml6LnhLbopoHmsYLjgIzmta7nqpflkowgYnog6aaW6aG16ZW/5b6X5LiA5qC344CN77yMXG4gKiDln5/lkI3jgIHln5/oibLjgIHooYzluo/lsLHlv4XpobvkuI4gYnog6aaW6aG177yIc3JjL2hvbWUvc2hhcmVkLnRzIOeahCBET01BSU5TIC8gRE9NQUlOX0RPVO+8ieWQjOa6kO+8jFxuICog5ZCm5YiZ5ZCM5LiA5Lu954mI5byP5LiL5Lya5piv5LiA54mH6buR5Zu+5qCH44CB5ou86Z+z5bqP44CB5ZKM5bim5o+S5Lu25YmN57yA55qE6KGM5ZCN44CCXG4gKlxuICog6KGo5aSW55qE5ZG95Luk54Wn5pS277yM6JC95Zyo5pyr5bC+44CB55So5Lit5oCn6Imy4oCU4oCUYnog5Lul5ZCO5Yqg5Z+f5LiN6ZyA6KaB5pS56L+Z6YeM5Lmf5LiN5Lya5ryP5YWl5Y+j44CCXG4gKi9cblxuZXhwb3J0IGludGVyZmFjZSBLbm93bkVudHJ5IHtcbiAgLyoqIOaYvuekuuWQje+8iGJ6IOmmlumhteWPo+W+hO+8muWOu+aOieWRveS7pOWQjemHjOeahOOAjGJ6IMK3IOOAjeWJjee8gOS4juOAjOiuoeWIki/pnaLmnb/jgI3ov5nnsbvlkI7nvIDvvIkgKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiog5ZOB54mM6Imy77yIYnog6aaW6aG1IERPTUFJTl9ET1Qg5ZCM5YC877yJICovXG4gIGNvbG9yOiBzdHJpbmc7XG4gIC8qKiDmjpLkvY3vvIhieiDpppbpobUgRE9NQUlOUyDmlbDnu4Tpobrluo8gw5cxMO+8iSAqL1xuICBvcmRlcjogbnVtYmVyO1xufVxuXG4vKiog5YaF572u5LiJ5Liq6YWN5aWX5o+S5Lu255qEIGlkIOKGkiDmjpLkvY3vvIjkuI4gYnog6aaW6aG15oqK6K+75LmmL+WkjeS5oC/orrDotKbmnKzlpLnlnKjln5/kuK3pl7TnmoTkvY3nva7kuIDoh7TvvIkgKi9cbmV4cG9ydCBjb25zdCBDT01QQU5JT05fT1JERVI6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7XG4gICdiei1yZWFkZXInOiA0MCxcbiAgJ2J6LXJldmlldyc6IDUwLFxuICAnYnotYmlsbCc6IDgwLFxufTtcblxuZXhwb3J0IGNvbnN0IEtOT1dOX0VOVFJJRVM6IFJlY29yZDxzdHJpbmcsIEtub3duRW50cnk+ID0ge1xuICAnYnotZGlhcnktb3Blbic6IHsgbmFtZTogJ+aXpeiusOacrCcsIGNvbG9yOiAnI2U2NzM0MScsIG9yZGVyOiAxMCB9LFxuICAnYnotbWVtby1vcGVuJzogeyBuYW1lOiAn5aSH5b+Y5b2VJywgY29sb3I6ICcjZTg1OTBjJywgb3JkZXI6IDIwIH0sXG4gICdiei1jaW5lbWEtb3Blbic6IHsgbmFtZTogJ+W9semZoicsIGNvbG9yOiAnI2U2OTUxZCcsIG9yZGVyOiAzMCB9LFxuICAnYnotcG9tb2Rvcm8tb3Blbic6IHsgbmFtZTogJ+eVquiMhOmSnycsIGNvbG9yOiAnI2U1NTM0YicsIG9yZGVyOiA2MCB9LFxuICAnYnotZmF2b3JpdGVzLW9wZW4nOiB7IG5hbWU6ICfmlLbol4/mnKwnLCBjb2xvcjogJyNmMGI0MjknLCBvcmRlcjogNzAgfSxcbiAgJ2J6LWNsaXBib29rLW9wZW4nOiB7IG5hbWU6ICfliarol4/mnKwnLCBjb2xvcjogJyMyZjllNWYnLCBvcmRlcjogOTAgfSxcbiAgJ2J6LXBlb3BsZS1vcGVuJzogeyBuYW1lOiAn6IS46LCxJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDEwMCB9LFxuICAnYnota25vd2xlZGdlLW9wZW4nOiB7IG5hbWU6ICfnn6Xor4bnm5InLCBjb2xvcjogJyNjMjU1OWQnLCBvcmRlcjogMTEwIH0sXG4gICdiei1ib29rc2hlbGYtb3Blbic6IHsgbmFtZTogJ+S5puW6kycsIGNvbG9yOiAnIzNkN2JkNicsIG9yZGVyOiAxMjAgfSxcbiAgJ2J6LWdhbWVzaGVsZi1vcGVuJzogeyBuYW1lOiAn5ri45oiP5bqTJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDEzMCB9LFxuICAnYnotc2Vjb25kYnJhaW4tb3Blbic6IHsgbmFtZTogJ+esrOS6jOWkp+iEkScsIGNvbG9yOiAnI2EzM2QyYScsIG9yZGVyOiAxNDAgfSxcbiAgJ2J6LWJlbG9uZ2luZ3Mtb3Blbic6IHsgbmFtZTogJ+W9kueJqeacrCcsIGNvbG9yOiAnIzQ1YTM1YycsIG9yZGVyOiAxNTAgfSxcbiAgJ2J6LWVuY3J5cHQtb3Blbic6IHsgbmFtZTogJ+S/nemZqeW6kycsIGNvbG9yOiAnIzhhOGY5OScsIG9yZGVyOiAxNjAgfSxcbiAgJ2J6LXBhc3N3b3JkLXZhdWx0LW9wZW4nOiB7IG5hbWU6ICflr4bnoIHmnKwnLCBjb2xvcjogJyNjOWEyMjcnLCBvcmRlcjogMTcwIH0sXG4gICdiei1kb2NrLW9wZW4nOiB7IG5hbWU6ICflt6XlhbflnZ4nLCBjb2xvcjogJyM1YzdjOWEnLCBvcmRlcjogMTgwIH0sXG4gICdiei1zZXR0aW5ncy1wYW5lbC1vcGVuJzogeyBuYW1lOiAn6K6+572uJywgY29sb3I6ICcjOGE4Zjk5Jywgb3JkZXI6IDE5MCB9LFxufTtcblxuLyoqXG4gKiDkuI7lhoXnva7lhaXlj6PlkIzkuYnnmoQgYnog5ZG95Luk77ya5pS25LqG5Lya5Ye6546w5Lik6KGM5ZCM5ZCN5YWl5Y+j77yI5YaF572u55qE44CM5aSN5Lmg44CN5LiO5aSW6YOo55qEXG4gKiDjgIzlpI3kuaDorqHliJLjgI3mmK/lkIzkuIDku7bkuovvvInvvIzmlYXlnKjlj5HnjrDpmLbmrrXot7Pov4fjgIJcbiAqL1xuZXhwb3J0IGNvbnN0IFNLSVBfQ09NTUFORFM6IFJlYWRvbmx5U2V0PHN0cmluZz4gPSBuZXcgU2V0KFsnYnotcmV2aWV3LW9wZW4nXSk7XG5cbi8qKiDooajlpJblkb3ku6TnmoTokL3kvY3vvJrpg73mjpLlnKjlhoXnva7kuI7lt7Lnn6Xln5/kuYvlkI7vvIzlvbzmraTkv53mjIHlkb3ku6Tooajpobrluo8gKi9cbmV4cG9ydCBjb25zdCBGQUxMQkFDS19PUkRFUiA9IDkwMDtcblxuZXhwb3J0IGZ1bmN0aW9uIGtub3duT2YoaWQ6IHN0cmluZyk6IEtub3duRW50cnkgfCB1bmRlZmluZWQge1xuICByZXR1cm4gS05PV05fRU5UUklFU1tpZF07XG59XG4iLCAiLyoqXG4gKiDlhaXlj6Pms6jlhozooajvvJpIb21lIOS4jeWGhee9ruS7u+S9leWfn++8jOWPquaUtuOAjOWIq+S6uue7meeahOWFpeWPo+OAjeOAglxuICpcbiAqIOS4pOS4quadpea6kO+8mlxuICogIDEuIOiHquWKqOWPkeeOsOKAlOKAlOWQr+WKqOaXtuaJq+S4gOmBjSBPYnNpZGlhbiDlkb3ku6TooajvvIzmiorlkITmj5Lku7bms6jlhoznmoQgYCotb3BlbmAg57G75ZG95LukXG4gKiAgICAg77yIYnog55qE5Z+f5YWl5Y+j5bCx5piv6L+Z5qC35p2l55qE77yMYGJ6LWRpYXJ5LW9wZW5gIOi/meenjeaJgeW5s+WGmeazleS5n+iupO+8ieaUtuaIkOWFpeWPo++8m1xuICogIDIuIOS4u+WKqOazqOWGjOKAlOKAlOWFtuS7luaPkuS7tumAmui/h+WFqOWxgOahpSBgd2luZG93LmJ6SG9tZS5yZWdpc3RlciguLi4pYCDmioroh6rlt7HnmoTlhaXlj6NcbiAqICAgICDvvIjlm77moIcgLyDlkI3np7AgLyDlkb3ku6TmiJblm57osIPvvInkuqTnu5kgSG9tZeOAglxuICpcbiAqIOazqOWGjOihqOWPqueuoeOAjOaUtuOAje+8jOS4jeeisCBET03vvJvorrDkuI3kvY/jgIznlKjmiLfpmpDol4/kuoblk6rkupvjgI3nlLHmj5Lku7bmlbDmja7lsYLotJ/otKPjgIJcbiAqL1xuXG5pbXBvcnQgeyBGQUxMQkFDS19PUkRFUiwgU0tJUF9DT01NQU5EUywga25vd25PZiB9IGZyb20gJy4va25vd24nO1xuXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUVudHJ5IHtcbiAgLyoqIOWUr+S4gCBpZO+8iOiHquWKqOWPkeeOsOeUqOWRveS7pCBpZO+8m+WklumDqOazqOWGjOeUqOWvueaWuee7meeahCBpZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCN77yb57y655yBIGJveCAqL1xuICBpY29uPzogc3RyaW5nO1xuICAvKiog5Zu+5qCH6aKc6Imy77yIYnog6aaW6aG15oyJ5Z+f6Imy552A6Imy77yb57y655yB57Sr77yJICovXG4gIGNvbG9yPzogc3RyaW5nO1xuICAvKiog5Ymv5qCH6aKY77ya5LiA5Y+l6K+d6K+06L+Z5Liq5YWl5Y+j5piv5bmy5Zib55qEICovXG4gIGRlc2M/OiBzdHJpbmc7XG4gIC8qKiDngrnlh7vmiafooYznmoTlkb3ku6QgaWTvvIjkuI4gcnVuIOS6jOmAieS4gO+8m+mDveacieaXtuS8mOWFiCBydW7vvIkgKi9cbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIOeCueWHu+aJp+ihjOeahOWbnuiwg++8iOWQjOi/m+eoi+aPkuS7tuWPr+ebtOaOpee7meWHveaVsO+8iSAqL1xuICBydW4/OiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgLyoqIOadpea6kOagh+etvu+8mmJ6IC8g5o+S5Lu2IGlkIC8g5omL5YqoICovXG4gIG93bmVyPzogc3RyaW5nO1xuICAvKiog5o6S5bqP5p2D6YeN77yI5bCP55qE5Zyo5YmN77yb57y655yB5oyJ5ZCN56ew77yJICovXG4gIG9yZGVyPzogbnVtYmVyO1xufVxuXG4vKiog6Ieq5Yqo5Y+R546w5pe255qE5ZG95Luk5Yik5a6a77ya5o+S5Lu25rOo5YaM55qE44CM5omT5byA44CN57G75ZG95Luk77yI5qC45b+D5ZG95Luk5LiN5pS277yJICovXG5mdW5jdGlvbiBsb29rc0xpa2VFbnRyeUNvbW1hbmQoYmFyZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGlmICghKGJhcmUgPT09ICdvcGVuJyB8fCAvLW9wZW4kLy50ZXN0KGJhcmUpIHx8IC9eb3Blbi0vLnRlc3QoYmFyZSkpKSByZXR1cm4gZmFsc2U7XG4gIC8vIOaKpeWRiiAvIOWIhuaekCAvIOe7n+iuoSAvIOe7g+S5oCDov5nnsbvmmK/mn5DkuKrln5/nmoTlrZDlhaXlj6PvvIzkuI3mmK/pppbpobXkuIrnmoTkuIDooYxcbiAgaWYgKC8oXnwtKShxdWl6fHJlcG9ydHxhbmFseXNpc3xzdGF0c3xjaGVja3VwfGd1aWRlfGNoYW5nZWxvZ3xoZWxwfHNhbmRib3h8YW5vdGhlcikoLXwkKS9pLnRlc3QoYmFyZSkpIHJldHVybiBmYWxzZTtcbiAgLy8g6K6+572u6Z2i5p2/5pivIGJ6IOmmlumhteeahOS4gOihjO+8jOWFtuS9meOAjOiuvue9ruOAjeexu+WRveS7pOS7jeaYr+WtkOWFpeWPo1xuICBpZiAoL3NldHRpbmdzfHNldHVwL2kudGVzdChiYXJlKSAmJiBiYXJlICE9PSAnc2V0dGluZ3MtcGFuZWwtb3BlbicpIHJldHVybiBmYWxzZTtcbiAgcmV0dXJuIHRydWU7XG59XG5cbi8qKiDliaXmjonlkb3ku6TlkI3ph4znmoTmj5Lku7bliY3nvIDvvJpgYnogwrcg5pel6K6w5pysYCDihpIgYOaXpeiusOacrGDvvIxgRm9vOiDmiZPlvIDigKZgIOKGkiBg5omT5byA4oCmYCAqL1xuZnVuY3Rpb24gc3RyaXBQcmVmaXgobmFtZTogc3RyaW5nLCBwcmVmaXg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGVzY2FwZWQgPSBwcmVmaXgucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcbiAgY29uc3Qgb3V0ID0gbmFtZS5yZXBsYWNlKG5ldyBSZWdFeHAoYF5cXFxccyoke2VzY2FwZWR9XFxcXHMqW8K3Ou+8mlxcXFwtXVxcXFxzKmAsICdpJyksICcnKS50cmltKCk7XG4gIHJldHVybiBvdXQgfHwgbmFtZTtcbn1cblxuZXhwb3J0IGNsYXNzIEVudHJ5UmVnaXN0cnkge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgQnpIb21lRW50cnk+KCk7XG4gIHByaXZhdGUgaGlkZGVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cbiAgLyoqIOS4u+WKqOazqOWGjO+8iOmHjeWkjSBpZCDopobnm5bvvJtvd25lciDlj6/nlKjkuo7liIbnu4Qv5riF55CG77yJICovXG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGlmICghZW50cnk/LmlkIHx8ICFlbnRyeS5uYW1lKSByZXR1cm47XG4gICAgdGhpcy5lbnRyaWVzLnNldChlbnRyeS5pZCwge1xuICAgICAgaWNvbjogJ2JveCcsXG4gICAgICAuLi5lbnRyeSxcbiAgICAgIG93bmVyOiBlbnRyeS5vd25lciB8fCAnZXh0ZXJuYWwnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5yZWdpc3RlcihpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gIH1cblxuICB1bnJlZ2lzdGVyQnlPd25lcihvd25lcjogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBbaWQsIGVdIG9mIFsuLi50aGlzLmVudHJpZXNdKSB7XG4gICAgICBpZiAoZS5vd25lciA9PT0gb3duZXIpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgIH1cbiAgfVxuXG4gIGhhcyhpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5oYXMoaWQpO1xuICB9XG5cbiAgLyoqIOWFqOmDqOWFpeWPo++8iOaMiSBvcmRlciDmjpLvvJvlkIwgb3JkZXIg5L+d5oyB5rOo5YaM6aG65bqP77yM5LiN5YaN5oyJ5ZCN5a2X6YeN5o6S77yJICovXG4gIGxpc3QoKTogQnpIb21lRW50cnlbXSB7XG4gICAgY29uc3QgYWxsID0gWy4uLnRoaXMuZW50cmllcy52YWx1ZXMoKV0uZmlsdGVyKChlKSA9PiAhdGhpcy5oaWRkZW4uaGFzKGUuaWQpKTtcbiAgICAvLyBBcnJheS5wcm90b3R5cGUuc29ydCDmmK/nqLPlrprmjpLluo/vvJpvcmRlciDnm7jlkIzljbPkv53mjIEgTWFwIOeahOaPkuWFpeW6j++8iD0gYnog5ZG95Luk6KGo55qE5rOo5YaM5bqP77yJXG4gICAgYWxsLnNvcnQoKGEsIGIpID0+IChhLm9yZGVyID8/IEZBTExCQUNLX09SREVSKSAtIChiLm9yZGVyID8/IEZBTExCQUNLX09SREVSKSk7XG4gICAgcmV0dXJuIGFsbDtcbiAgfVxuXG4gIC8qKiDlkKvpmpDol4/pobnvvIjorr7nva4v566h55CG55WM6Z2i55So77yJICovXG4gIGFsbCgpOiBCekhvbWVFbnRyeVtdIHtcbiAgICByZXR1cm4gWy4uLnRoaXMuZW50cmllcy52YWx1ZXMoKV07XG4gIH1cblxuICBpc0hpZGRlbihpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuaGlkZGVuLmhhcyhpZCk7XG4gIH1cblxuICBzZXRIaWRkZW4oaWQ6IHN0cmluZywgaGlkZGVuOiBib29sZWFuKTogdm9pZCB7XG4gICAgaWYgKGhpZGRlbikgdGhpcy5oaWRkZW4uYWRkKGlkKTtcbiAgICBlbHNlIHRoaXMuaGlkZGVuLmRlbGV0ZShpZCk7XG4gIH1cblxuICBoaWRkZW5JZHMoKTogc3RyaW5nW10ge1xuICAgIHJldHVybiBbLi4udGhpcy5oaWRkZW5dO1xuICB9XG5cbiAgcmVzdG9yZUhpZGRlbihpZHM6IHN0cmluZ1tdIHwgdW5kZWZpbmVkKTogdm9pZCB7XG4gICAgdGhpcy5oaWRkZW4gPSBuZXcgU2V0KEFycmF5LmlzQXJyYXkoaWRzKSA/IGlkcy5tYXAoU3RyaW5nKSA6IFtdKTtcbiAgfVxuXG4gIC8qKlxuICAgKiDku44gT2JzaWRpYW4g5ZG95Luk6KGo6Ieq5Yqo5pS25YWl5Y+j44CCXG4gICAqIOWPquaUtuOAjOW3suijheaPkuS7tuOAjeazqOWGjOeahOOAjOaJk+W8gOOAjeexu+WRveS7pO+8iOaguOW/g+WRveS7pOeahOWJjee8gOS4jeWcqOaPkuS7tua4heWNlemHjO+8jOWkqeeEtuaOkumZpO+8ie+8jFxuICAgKiDlt7Lms6jlhoznmoTlkIwgaWQg5LiN6KaG55uW77yI5aSW6YOo5rOo5YaM5LyY5YWI77yJ77ybYGV4Y2x1ZGVgIOmHjOeahOWRveS7pO+8iOWGhee9rumFjeWll+aPkuS7tu+8ieS4jemHjeWkjeaUtuOAglxuICAgKlxuICAgKiDlkb3ku6QgaWQg5pyJ5Lik56eN5YaZ5rOV77yM6YO96KaB6K6k77yaXG4gICAqICAgLSBg5o+S5Lu2aWQ65ZG95LukaWRg77yIT2JzaWRpYW4g5qCH5YeG77yJ77ybXG4gICAqICAgLSBg5o+S5Lu2aWQt5ZG95LukaWRg77yIYnog57O755qE5omB5bmz5YaZ5rOV77yM5aaCIGBiei1kaWFyeS1vcGVuYO+8ieOAglxuICAgKiDmiYHlubPlhpnms5XmsqHmnInlhpLlj7fvvIzkvYbnrKzkuIDmrrXku43mmK/mj5Lku7YgaWTvvIzmlYXmjInnrKzkuIDmrrXljrvmj5Lku7bmuIXljZXph4zmoLjjgIJcbiAgICovXG4gIGRpc2NvdmVyKGFwcDogdW5rbm93biwgZXhjbHVkZT86IFJlYWRvbmx5U2V0PHN0cmluZz4pOiBudW1iZXIge1xuICAgIGNvbnN0IGEgPSBhcHAgYXMge1xuICAgICAgY29tbWFuZHM/OiB7IGNvbW1hbmRzPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfTtcbiAgICAgIHBsdWdpbnM/OiB7IG1hbmlmZXN0cz86IFJlY29yZDxzdHJpbmcsIHVua25vd24+IH07XG4gICAgfTtcbiAgICBjb25zdCBjb21tYW5kcyA9IGE/LmNvbW1hbmRzPy5jb21tYW5kcztcbiAgICBjb25zdCBtYW5pZmVzdHMgPSBhPy5wbHVnaW5zPy5tYW5pZmVzdHMgPz8ge307XG4gICAgY29uc3QgcGx1Z2luSWRzID0gbmV3IFNldChPYmplY3Qua2V5cyhtYW5pZmVzdHMpKTtcbiAgICBpZiAoIWNvbW1hbmRzIHx8IHR5cGVvZiBjb21tYW5kcyAhPT0gJ29iamVjdCcpIHJldHVybiAwO1xuICAgIGxldCBhZGRlZCA9IDA7XG4gICAgbGV0IGZhbGxiYWNrID0gMDtcbiAgICBmb3IgKGNvbnN0IFtpZCwgcmF3XSBvZiBPYmplY3QuZW50cmllcyhjb21tYW5kcykpIHtcbiAgICAgIGlmIChleGNsdWRlPy5oYXMoaWQpKSBjb250aW51ZTtcbiAgICAgIGlmIChTS0lQX0NPTU1BTkRTLmhhcyhpZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgY21kID0gcmF3IGFzIHsgbmFtZT86IHN0cmluZzsgaWNvbj86IHN0cmluZyB9IHwgbnVsbDtcbiAgICAgIGlmICghY21kIHx8IHR5cGVvZiBjbWQubmFtZSAhPT0gJ3N0cmluZycpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2VwID0gaWQuaW5kZXhPZignOicpO1xuICAgICAgbGV0IHByZWZpeDogc3RyaW5nO1xuICAgICAgbGV0IGJhcmU6IHN0cmluZztcbiAgICAgIGlmIChzZXAgPiAwKSB7XG4gICAgICAgIHByZWZpeCA9IGlkLnNsaWNlKDAsIHNlcCk7XG4gICAgICAgIGJhcmUgPSBpZC5zbGljZShzZXAgKyAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGZsYXQgPSAvXihbYS16MC05XSspLSguKykkLy5leGVjKGlkKTtcbiAgICAgICAgaWYgKCFmbGF0KSBjb250aW51ZTtcbiAgICAgICAgcHJlZml4ID0gZmxhdFsxXTtcbiAgICAgICAgYmFyZSA9IGZsYXRbMl07XG4gICAgICB9XG4gICAgICBpZiAoIXBsdWdpbklkcy5oYXMocHJlZml4KSkgY29udGludWU7XG4gICAgICBpZiAocHJlZml4ID09PSAnYnotaG9tZScpIGNvbnRpbnVlOyAvLyDkuI3mlLboh6rlt7FcbiAgICAgIGlmIChwcmVmaXggPT09ICdieicgJiYgYmFyZSA9PT0gJ2hvbWUtb3BlbicpIGNvbnRpbnVlOyAvLyBieiDnmoTlhoXlrrnpppbpobXkuI4gSG9tZSDlkIzkuYnvvIzliKvmlLbmiJDlhaXlj6NcbiAgICAgIGlmICghbG9va3NMaWtlRW50cnlDb21tYW5kKGJhcmUpKSBjb250aW51ZTtcbiAgICAgIGlmICh0aGlzLmVudHJpZXMuaGFzKGlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBrbm93biA9IGtub3duT2YoaWQpO1xuICAgICAgdGhpcy5yZWdpc3Rlcih7XG4gICAgICAgIGlkLFxuICAgICAgICBuYW1lOiBrbm93bj8ubmFtZSA/PyBzdHJpcFByZWZpeChjbWQubmFtZSwgcHJlZml4KSxcbiAgICAgICAgaWNvbjogY21kLmljb24gfHwgJ2JveCcsXG4gICAgICAgIGNvbG9yOiBrbm93bj8uY29sb3IsXG4gICAgICAgIC8vIOihqOWkluWFpeWPo+ayoeacieWPr+S/oeeahOWJr+mimO+8iOWRveS7pOWQjeW3sue7j+ivtOS6huaYr+W5suS7gOS5iOeahO+8ie+8jOeVmeepuuavlOOAjOadpeiHqiBieuOAjeW5suWHgFxuICAgICAgICBkZXNjOiAnJyxcbiAgICAgICAgY29tbWFuZDogaWQsXG4gICAgICAgIG93bmVyOiBwcmVmaXgsXG4gICAgICAgIG9yZGVyOiBrbm93bj8ub3JkZXIgPz8gRkFMTEJBQ0tfT1JERVIgKyBmYWxsYmFjaysrLFxuICAgICAgfSk7XG4gICAgICBhZGRlZCsrO1xuICAgIH1cbiAgICByZXR1cm4gYWRkZWQ7XG4gIH1cbn1cblxuLyoqIOWFqOWxgOahpe+8muWFtuS7luaPkuS7tuWcqCBvbmxvYWQg6YeM5ou/5YiwIEhvbWUg5o+S5Lu25a6e5L6L5ZCO55SoICovXG5leHBvcnQgaW50ZXJmYWNlIEJ6SG9tZUJyaWRnZSB7XG4gIHZlcnNpb246IDE7XG4gIHJlZ2lzdGVyKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQ7XG4gIHVucmVnaXN0ZXIoaWQ6IHN0cmluZyk6IHZvaWQ7XG4gIHVucmVnaXN0ZXJPd25lcihvd25lcjogc3RyaW5nKTogdm9pZDtcbiAgbGlzdCgpOiBCekhvbWVFbnRyeVtdO1xuICBvcGVuKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBjb25zdCBCUklER0VfS0VZID0gJ2J6SG9tZSc7XG4iLCAiLyoqXG4gKiDlhaXlj6PpnaLmnb/vvJpIb21lIOWUr+S4gOeahOWGheWuueW9ouaAgeKAlOKAlOS4gOW8oOOAjOWFpeWPo+a4heWNleOAjeOAglxuICpcbiAqIOeJiOW8j+mAkOmhueWvuem9kCBieiDlhoXlrrnpppbpobXvvIg4ODDDlzY4MCDnurjpnaLmnb8gLyDlkajljoblpLTooYwgLyAyMzItMWZyLTIyNCDkuInmoI8gL1xuICog5YWl5Y+j6KGMIDEyLjVweCArIDExcHgg54Gw5a2XIC8g55m95Y2h56m65oCBIC8g57Sr5Y2h5o+Q56S677yJ44CCXG4gKiDlt67liKvlj6rlnKjlhoXlrrnvvJrlhaXlj6PmnaXoh6ogRW50cnlSZWdpc3Ryee+8jOS4reWPs+S4pOagj+S4jeaJv+i9veS7u+S9leWfn+eahOaVsOaNruOAglxuICpcbiAqIOexu+WQjee7n+S4gOeUqCBiemhtLSDliY3nvIDvvJpieiDpppbpobXkuZ/nlKggLmJ6LWhvbWUtKiDkuIDlpZfvvIzkuKTkuKrmj5Lku7blkIzml7blkK/nlKjml7blkIzlkI3kvJrkupLnm7hcbiAqIOimhueblu+8iOWunua1i+WktOihjCBwYWRkaW5n44CB5YWz6Zet6ZKu44CB5ZGo5Y6G6YO96KKr5a+55pa555qE5qC35byP6KGo5oqi6LWw77yJ77yM5pWF6L+Z6YeM5Yi75oSP5LiN5aSN55So5a6D55qE57G75ZCN44CCXG4gKlxuICog57uT5p6E77yaXG4gKiAgIOaLluWKqOaoquadoO+8iGhvdmVyIOaJjeeOsO+8jOS4jeWNoOW4g+WxgO+8iVxuICogICDlpLTooYzvvJrov5EgNyDlpKnlkajljobvvIjku4rlpKnlnKjmnIDlt6bvvIkrIOaXpeacn1xuICogICDkuInmoI/vvJrlt6YgPSDlhaXlj6PooYzvvJvkuK0gPSDnmb3ljaHnqbrmgIHvvJvlj7MgPSDntKvljaHvvIjlvZPliY3lvaLmgIEgLyDmjaLlvaLmgIHvvIlcbiAqL1xuaW1wb3J0IHsgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuL3JlZ2lzdHJ5JztcblxuZXhwb3J0IGludGVyZmFjZSBQYW5lbEFwaSB7XG4gIGVudHJpZXMoKTogQnpIb21lRW50cnlbXTtcbiAgcnVuKGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQ7XG4gIC8qKiDooYzlsL7ngbDlrZfvvJrlpJbpg6jmj5Lku7bnmoTlronoo4XnirbmgIHkvJjlhYjkuo7lia/popggKi9cbiAgYmFkZ2U/KGVudHJ5OiBCekhvbWVFbnRyeSk6IHN0cmluZztcbiAgLyoqIOivpeihjOaYr+WQpueBsOWMlu+8iOWklumDqOaPkuS7tuayoeijheWlve+8iSAqL1xuICBkaW0/KGVudHJ5OiBCekhvbWVFbnRyeSk6IGJvb2xlYW47XG59XG5cbmNvbnN0IFdFRUtEQVlTID0gWyfkuIAnLCAn5LqMJywgJ+S4iScsICflm5snLCAn5LqUJywgJ+WFrScsICfml6UnXTtcblxuY29uc3QgcGFkMiA9IChuOiBudW1iZXIpOiBzdHJpbmcgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XG5cbmV4cG9ydCBjbGFzcyBQYW5lbCB7XG4gIHJvb3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYXBpOiBQYW5lbEFwaTtcbiAgcHJpdmF0ZSBob3N0TGFiZWwgPSAn5rWu56qXJztcblxuICBjb25zdHJ1Y3RvcihhcGk6IFBhbmVsQXBpKSB7XG4gICAgdGhpcy5hcGkgPSBhcGk7XG4gIH1cblxuICAvKiog5bu65qC577yI5bmC562J77yJ77yb6L+U5Zue5YaF5a655qC5ICovXG4gIGVuc3VyZSgpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMucm9vdD8uaXNDb25uZWN0ZWQpIHJldHVybiB0aGlzLnJvb3Q7XG4gICAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJvb3QuY2xhc3NOYW1lID0gJ2J6LWhvbWUtaG9zdCc7XG4gICAgcm9vdC5pbm5lckhUTUwgPSB0aGlzLmZyYW1lSHRtbCgpO1xuICAgIHRoaXMucm9vdCA9IHJvb3Q7XG4gICAgdGhpcy5iaW5kKHJvb3QpO1xuICAgIHRoaXMuaW5zdGFsbFRpbHQocm9vdCk7XG4gICAgdGhpcy5yZW5kZXIoKTtcbiAgICByZXR1cm4gcm9vdDtcbiAgfVxuXG4gIC8qKiDlt7Llu7rlpb3nmoTmoLnvvIjlj6/og73kuI3lnKggRE9NIOmHjO+8iSAqL1xuICBnZXQoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5yb290O1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLnJvb3Q/LnJlbW92ZSgpO1xuICAgIHRoaXMucm9vdCA9IG51bGw7XG4gIH1cblxuICBzZXRIb3N0TGFiZWwobGFiZWw6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuaG9zdExhYmVsID0gbGFiZWw7XG4gICAgY29uc3QgZWwgPSB0aGlzLnJvb3Q/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnpobS1ub3cnKTtcbiAgICBpZiAoZWwpIGVsLnRleHRDb250ZW50ID0gYOW9k+WJje+8miR7bGFiZWx9YDtcbiAgfVxuXG4gIC8qKiDph43mlrDmuLLmn5PvvIjms6jlhozooajlj5jljJYgLyDmmL7npLrml7bvvIkgKi9cbiAgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnJvb3Q7XG4gICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgY29uc3QgbGlzdCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWVudHJpZXMnKTtcbiAgICBjb25zdCB0aWxlcyA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXRpbGVzJyk7XG4gICAgaWYgKCFsaXN0KSByZXR1cm47XG4gICAgY29uc3QgYWxsID0gdGhpcy5hcGkuZW50cmllcygpO1xuICAgIGlmICghYWxsLmxlbmd0aCkge1xuICAgICAgbGlzdC5pbm5lckhUTUwgPSB0aGlzLmVtcHR5SHRtbCgpO1xuICAgICAgaWYgKHRpbGVzKSB0aWxlcy5pbm5lckhUTUwgPSAnJztcbiAgICAgIGNvbnN0IGljID0gbGlzdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZW1wdHktaWMnKTtcbiAgICAgIGlmIChpYykgc2V0SWNvbihpYywgJ2luYm94Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGxpc3QuaW5uZXJIVE1MID0gYWxsLm1hcCgoZSkgPT4gdGhpcy5lbnRyeUh0bWwoZSwgZmFsc2UpKS5qb2luKCcnKTtcbiAgICBpZiAodGlsZXMpIHRpbGVzLmlubmVySFRNTCA9IGFsbC5tYXAoKGUpID0+IHRoaXMuZW50cnlIdG1sKGUsIHRydWUpKS5qb2luKCcnKTtcbiAgICBmb3IgKGNvbnN0IHJvdyBvZiBBcnJheS5mcm9tKHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWVudHJ5LWlkXScpKSkge1xuICAgICAgY29uc3QgaWQgPSByb3cuZGF0YXNldC5lbnRyeUlkIHx8ICcnO1xuICAgICAgY29uc3QgZW50cnkgPSBhbGwuZmluZCgoZSkgPT4gZS5pZCA9PT0gaWQpO1xuICAgICAgY29uc3Qgc2xvdCA9IHJvdy5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmJ6aG0tZWljJyk7XG4gICAgICBpZiAoZW50cnkgJiYgc2xvdCkgc2V0SWNvbihzbG90LCBlbnRyeS5pY29uIHx8ICdib3gnKTtcbiAgICB9XG4gIH1cblxuICAvKiAtLS0tLS0tLS0tLS0tLS0tIOWGhemDqCAtLS0tLS0tLS0tLS0tLS0tICovXG5cbiAgcHJpdmF0ZSBmcmFtZUh0bWwoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcGFuZWxcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZ3JpcFwiIHJvbGU9XCJidXR0b25cIiBhcmlhLWxhYmVsPVwi5ouW5Yqo5YiH5o2i5YGc6Z2g5b2i5oCBXCIgdGl0bGU9XCLmi5bliqjvvJrmta7nqpcgLyDlt6bmoI/pobUgLyDlj7PmoI/pobUgLyDmoIfnrb7pobUgLyDlupXmoI8gLyDngbXliqjlsptcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZ3JpcC1iYXJcIj48L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1oZWFkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0td2Vla1wiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCLov5HkuIPlpKlcIj4ke3RoaXMud2Vla0h0bWwoKX08L2Rpdj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZGF0ZVwiPiR7dGhpcy5kYXRlVGV4dCgpfTwvc3Bhbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ6aG0tY2xvc2VcIiBkYXRhLWhvbWUtY2xvc2UgYXJpYS1sYWJlbD1cIuWFs+mXrVwiIHRpdGxlPVwi5YWz6ZetXCI+PC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1ib2R5XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZ3JpZFwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZW50cmllc1wiIGFyaWEtbGFiZWw9XCLlhaXlj6NcIj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRpbGVzXCI+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1mbG93XCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLXRpbWVsaW5lXCI+XG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tZmxvdy1lbXB0eVwiPlxuICAgICAgICAgICAgICAgICAg6L+Z6YeM5Y+q5pS+5YWl5Y+j77yM5LiN5pS+5YaF5a6544CCPGJyIC8+XG4gICAgICAgICAgICAgICAgICDngrnlt6bovrnku7vmhI/kuIDooYzigJTigJQ8Yj7or7vkuaY8L2I+44CB5aSN5Lmg44CB6K6w6LSm5pys77yMPGJyIC8+XG4gICAgICAgICAgICAgICAgICDpg73lnKjlkIToh6rnmoTnqpfph4zmiZPlvIDjgIJcbiAgICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJiemhtLW5leHRcIj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tc2VjLXQgYnpobS1zZWMtdC0tYWlcIj7mjaIg5LiqIOW9oiDmgIE8L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ6aG0tcHJcIiByb2xlPVwiYnV0dG9uXCIgdGFiaW5kZXg9XCIwXCIgdGl0bGU9XCLmi5bliqjpobbpg6jmqKrmnaDmjaLlvaLmgIFcIj5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnpobS1wci1oXCI+5ouW5L2P6aG26YOo5qiq5p2gPC9kaXY+XG4gICAgICAgICAgICAgICAgPGRpdj7mnb7miYvokL3lnKjkvqfmoI/jgIHmoIfnrb7pobXjgIHlupXmoI/miJbogIXngbXliqjlspvjgII8L2Rpdj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tcHItZ28gYnpobS1ub3dcIj7lvZPliY3vvJoke3RoaXMuaG9zdExhYmVsfTwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5gO1xuICB9XG5cbiAgLyoqIOi/kSA3IOWkqeWAkuaOku+8muS7iuWkqeWcqOacgOW3pu+8jOW+gOWPs+i2iuaXqe+8iGJ6IOmmlumhteWQjOasvu+8m+S7iuWkqeeUqOWiqOWdl+agh+iusO+8iSAqL1xuICBwcml2YXRlIHdlZWtIdG1sKCk6IHN0cmluZyB7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA3OyBpICs9IDEpIHtcbiAgICAgIGNvbnN0IGQgPSBuZXcgRGF0ZShub3cuZ2V0RnVsbFllYXIoKSwgbm93LmdldE1vbnRoKCksIG5vdy5nZXREYXRlKCkgLSBpKTtcbiAgICAgIGNvbnN0IHdkID0gV0VFS0RBWVNbKGQuZ2V0RGF5KCkgKyA2KSAlIDddO1xuICAgICAgY29uc3Qga2V5ID0gYCR7ZC5nZXRGdWxsWWVhcigpfS0ke3BhZDIoZC5nZXRNb250aCgpICsgMSl9LSR7cGFkMihkLmdldERhdGUoKSl9YDtcbiAgICAgIGNvbnN0IHRvZGF5ID0gaSA9PT0gMDtcbiAgICAgIG91dC5wdXNoKFxuICAgICAgICBgPGRpdiByb2xlPVwiYnV0dG9uXCIgdGFiaW5kZXg9XCIwXCIgY2xhc3M9XCJiemhtLXdrJHt0b2RheSA/ICcgYnpobS13ay0tc2VsJyA6ICcnfVwiYFxuICAgICAgICArIGAgZGF0YS1kYXk9XCIke2tleX1cIiBhcmlhLXByZXNzZWQ9XCIke3RvZGF5fVwiIGFyaWEtbGFiZWw9XCIke3RvZGF5ID8gJ+S7iuWkqScgOiBg5ZGoJHt3ZH1gfVwiPmBcbiAgICAgICAgKyBgPGk+PC9pPjxzcGFuIGNsYXNzPVwiYnpobS13ay1uXCI+JHt3ZH08L3NwYW4+PC9kaXY+YCxcbiAgICAgICk7XG4gICAgfVxuICAgIHJldHVybiBvdXQuam9pbignJyk7XG4gIH1cblxuICBwcml2YXRlIGRhdGVUZXh0KCk6IHN0cmluZyB7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICByZXR1cm4gYCR7bm93LmdldEZ1bGxZZWFyKCl9LSR7cGFkMihub3cuZ2V0TW9udGgoKSArIDEpfS0ke3BhZDIobm93LmdldERhdGUoKSl9IGBcbiAgICAgICsgYOWRqCR7V0VFS0RBWVNbKG5vdy5nZXREYXkoKSArIDYpICUgN119IMK3ICR7cGFkMihub3cuZ2V0SG91cnMoKSl9OiR7cGFkMihub3cuZ2V0TWludXRlcygpKX1gO1xuICB9XG5cbiAgLyoqIOWPs+agj+aPkOekuuWNoe+8mjNEIOWAvuaWnCArIOi3n+aJi+WFieaWke+8iGJ6IOmmlumhtemihOWRiuWNoeWQjOasvuWKqOaViO+8iSAqL1xuICBwcml2YXRlIGluc3RhbGxUaWx0KHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgY2FyZCA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLXByJyk7XG4gICAgaWYgKCFjYXJkKSByZXR1cm47XG4gICAgY2FyZC5jbGFzc0xpc3QuYWRkKCdiemhtLXRpbHQnKTtcbiAgICBjb25zdCBnbGFyZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGdsYXJlLmNsYXNzTmFtZSA9ICdiemhtLWdsYXJlJztcbiAgICBjYXJkLmFwcGVuZENoaWxkKGdsYXJlKTtcbiAgICBpZiAoISh3aW5kb3cubWF0Y2hNZWRpYT8uKCcoaG92ZXI6IGhvdmVyKScpLm1hdGNoZXMgPz8gZmFsc2UpKSByZXR1cm47XG4gICAgY2FyZC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBjb25zdCByID0gY2FyZC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGNvbnN0IHB4ID0gKGUuY2xpZW50WCAtIHIubGVmdCkgLyBNYXRoLm1heCgxLCByLndpZHRoKTtcbiAgICAgIGNvbnN0IHB5ID0gKGUuY2xpZW50WSAtIHIudG9wKSAvIE1hdGgubWF4KDEsIHIuaGVpZ2h0KTtcbiAgICAgIGNhcmQuc3R5bGUuc2V0UHJvcGVydHkoJy0tZ3gnLCBgJHtNYXRoLnJvdW5kKHB4ICogMTAwKX0lYCk7XG4gICAgICBjYXJkLnN0eWxlLnNldFByb3BlcnR5KCctLWd5JywgYCR7TWF0aC5yb3VuZChweSAqIDEwMCl9JWApO1xuICAgICAgY2FyZC5zdHlsZS50cmFuc2Zvcm0gPSBgcGVyc3BlY3RpdmUoNzAwcHgpIHJvdGF0ZVgoJHsoKDAuNSAtIHB5KSAqIDYpLnRvRml4ZWQoMil9ZGVnKSByb3RhdGVZKCR7KChweCAtIDAuNSkgKiA2KS50b0ZpeGVkKDIpfWRlZylgO1xuICAgIH0pO1xuICAgIGNhcmQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4ge1xuICAgICAgY2FyZC5zdHlsZS50cmFuc2Zvcm0gPSAnJztcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZW50cnlIdG1sKGU6IEJ6SG9tZUVudHJ5LCB0aWxlOiBib29sZWFuKTogc3RyaW5nIHtcbiAgICBjb25zdCBkaW0gPSB0aGlzLmFwaS5kaW0/LihlKSA9PT0gdHJ1ZTtcbiAgICBjb25zdCBiYWRnZSA9IHRoaXMuYXBpLmJhZGdlPy4oZSkgfHwgJyc7XG4gICAgY29uc3QgY2xzID0gdGlsZSA/ICdiemhtLW0tdGlsZScgOiAnYnpobS1lcm93JztcbiAgICAvLyDlvanngrnlj6rlnKjjgIzku4rlpKnmnInliqjpnZnjgI3ml7bokL3oibLvvJvpgJrnlKjlhaXlj6Pmi7/kuI3liLDov5nkuKrlj6PlvoTvvIznu5/kuIDnu5nmnKrnnYDoibLnmoTnqbrlnIhcbiAgICAvLyDvvIhieiDpppbpobXmlbDmja7liLDkvY3kvYblvZPlpKnmsqHliqjpnZnml7blsLHmmK/ov5nkuKrop4LmhJ/vvIlcbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiByb2xlPVwiYnV0dG9uXCIgdGFiaW5kZXg9XCIwXCIgY2xhc3M9XCIke2Nsc30ke2RpbSA/IGAgJHtjbHN9LS1kaW1gIDogJyd9XCIgZGF0YS1lbnRyeS1pZD1cIiR7ZXNjYXBlQXR0cihlLmlkKX1cIiB0aXRsZT1cIiR7ZXNjYXBlQXR0cihlLmRlc2MgfHwgZS5uYW1lKX1cIj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWRvdCBiemhtLWRvdC0tb2ZmXCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJ6aG0tZWljXCIke2UuY29sb3IgPyBgIHN0eWxlPVwiY29sb3I6JHtlc2NhcGVBdHRyKGUuY29sb3IpfVwiYCA6ICcnfSBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbm1cIj4ke2VzY2FwZUh0bWwoZS5uYW1lKX08L3NwYW4+XG4gICAgICAgICR7YmFkZ2UgPyBgPHNwYW4gY2xhc3M9XCJiemhtLWVjdFwiPiR7ZXNjYXBlSHRtbChiYWRnZSl9PC9zcGFuPmAgOiAnJ31cbiAgICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIGVtcHR5SHRtbCgpOiBzdHJpbmcge1xuICAgIHJldHVybiBgPGRpdiBjbGFzcz1cImJ6aG0tZW1wdHlcIj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS1pY1wiPjwvc3Bhbj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiYnpobS1lbXB0eS10XCI+6L+Y5rKh5pyJ5YWl5Y+jPC9zcGFuPlxuICAgICAgPHNwYW4gY2xhc3M9XCJiemhtLWVtcHR5LWRcIj7lhbbku5bmj5Lku7blj6/nlKggPGNvZGU+d2luZG93LmJ6SG9tZS5yZWdpc3Rlcih7IGlkLCBuYW1lLCBpY29uLCBjb21tYW5kIH0pPC9jb2RlPiDms6jlhozvvJvoo4XkuoYgYnog5Lya6Ieq5Yqo5pS25a6D55qE5Z+f5YWl5Y+j44CCPC9zcGFuPlxuICAgIDwvZGl2PmA7XG4gIH1cblxuICBwcml2YXRlIGJpbmQocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBjbG9zZUJ0biA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5iemhtLWNsb3NlJyk7XG4gICAgaWYgKGNsb3NlQnRuKSBzZXRJY29uKGNsb3NlQnRuLCAneCcpO1xuICAgIHJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5iemhtLXdrJykuZm9yRWFjaCgoZWwpID0+IHtcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICByb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcuYnpobS13aycpLmZvckVhY2goKHgpID0+IHtcbiAgICAgICAgICBjb25zdCBvbiA9IHggPT09IGVsO1xuICAgICAgICAgIHguY2xhc3NMaXN0LnRvZ2dsZSgnYnpobS13ay0tc2VsJywgb24pO1xuICAgICAgICAgIHguc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBTdHJpbmcob24pKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICByb290LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgIGNvbnN0IHJvdyA9IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCkuY2xvc2VzdCgnLmJ6aG0tZXJvdywgLmJ6aG0tbS10aWxlJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgICAgaWYgKCFyb3cpIHJldHVybjtcbiAgICAgIGNvbnN0IGlkID0gcm93LmRhdGFzZXQuZW50cnlJZCB8fCAnJztcbiAgICAgIGNvbnN0IGVudHJ5ID0gdGhpcy5hcGkuZW50cmllcygpLmZpbmQoKHgpID0+IHguaWQgPT09IGlkKTtcbiAgICAgIGlmIChlbnRyeSkgdGhpcy5hcGkucnVuKGVudHJ5KTtcbiAgICB9KTtcbiAgfVxufVxuXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBTdHJpbmcocylcbiAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxuICAgIC5yZXBsYWNlKC88L2csICcmbHQ7JylcbiAgICAucmVwbGFjZSgvPi9nLCAnJmd0OycpXG4gICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKVxuICAgIC5yZXBsYWNlKC8nL2csICcmIzM5OycpO1xufVxuXG5mdW5jdGlvbiBlc2NhcGVBdHRyKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBlc2NhcGVIdG1sKHMpO1xufVxuIiwgIi8qKlxuICog5a6/5Li7566h55CG5Zmo77ya5oqK5ZCM5LiA5Lu95YWl5Y+j6Z2i5p2/77yILmJ6LWhvbWUtaG9zdO+8ieWBnOmdoOWIsCBPYnNpZGlhbiDlkITlpITjgIJcbiAqXG4gKiDlvaLmgIHvvJpcbiAqICAtIGZsb2F0ICAgICAg6Ieq55Sx5rWu56qX77yI5Y+v5ouW5Yqo44CB5Y+v57yp5pS+44CB5L2N572u6K6w5b+G77yJXG4gKiAgLSBsZWZ0L3JpZ2h0IOWOn+eUn+S+p+i+ueagj+mhte+8iEl0ZW1WaWV3IGxlYWbvvIzlj6/ooqvljp/nlJ/mi5blh7rmnaXvvIlcbiAqICAtIHRhYiAgICAgICAg5Y6f55Sf5qCH562+6aG177yISXRlbVZpZXcgbGVhZu+8iVxuICogIC0gZG9jayAgICAgICDlupXpg6jlt6XlhbfmnaHvvIhtYWNPUyBEb2NrIOW8j++8iVxuICogIC0gaXNsYW5kICAgICDpobbpg6jngbXliqjlsptcbiAqICAtIGVkZ2UtbGVmdCAvIGVkZ2UtcmlnaHQgIOS+p+agj+WFs+mXreaXtueahOi0tOi+ueiHquWKqOaYvumakFxuICogIC0gcmliYm9uICAgICDlt6bkvqflm77moIfljLpcbiAqICAtIHN0YXR1cyAgICAg54q25oCB5qCPXG4gKiAgLSBoZWFkZXIgICAgIOagh+etvumhteWPs+S4iuinkuaTjeS9nOWbvuagh+WMulxuICpcbiAqIOaLluWKqOWFpeWPo+aYr+mdouadv+mhtumDqOeahOaoquadoO+8iC5iei1ob21lLWdyaXDvvInvvJrmi5bliqjml7bpgJDljLrpq5jkuq7vvIzmnb7miYvlsLHmkKzlrrbvvJtcbiAqIOaQrOWutuWPquenu+WKqOWQjOS4gOS4qiBET00g6IqC54K577yM5LiN6YeN5bu65YaF5a6544CCXG4gKi9cbmltcG9ydCB0eXBlIHsgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IE5vdGljZSwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIEJ6SG9tZVBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB0eXBlIHsgQnpIb21lRW50cnkgfSBmcm9tICcuLi9yZWdpc3RyeSc7XG5pbXBvcnQgdHlwZSB7IFBhbmVsIH0gZnJvbSAnLi4vcGFuZWwnO1xuaW1wb3J0IHsgSE9NRV9WSUVXX1RZUEUsIEhvbWVWaWV3IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IHR5cGUgSG9zdEtpbmQgPVxuICB8ICdmbG9hdCcgfCAnbGVmdCcgfCAncmlnaHQnIHwgJ3RhYidcbiAgfCAnYm90dG9tJyB8ICdpc2xhbmQnIHwgJ2VkZ2UtbGVmdCcgfCAnZWRnZS1yaWdodCdcbiAgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic7XG5cbmNvbnN0IEtJTkRfTkFNRTogUmVjb3JkPEhvc3RLaW5kLCBzdHJpbmc+ID0ge1xuICBmbG9hdDogJ+a1rueqlycsXG4gIGxlZnQ6ICflt6bmoI/pobUnLFxuICByaWdodDogJ+WPs+agj+mhtScsXG4gIHRhYjogJ+agh+etvumhtScsXG4gIGJvdHRvbTogJ+W6leagjycsXG4gIGlzbGFuZDogJ+eBteWKqOWymycsXG4gICdlZGdlLWxlZnQnOiAn5bem6LS06L65JyxcbiAgJ2VkZ2UtcmlnaHQnOiAn5Y+z6LS06L65JyxcbiAgcmliYm9uOiAn5Zu+5qCH5Yy6JyxcbiAgc3RhdHVzYmFyOiAn54q25oCB5qCPJyxcbiAgaGVhZGVyOiAn6aG155yJ5Zu+5qCHJyxcbn07XG5cbi8qKiDml6fniYggZGF0YS5qc29uIOmHjOeahOW9ouaAgSBpZO+8iGRvY2sgLyBzdGF0dXPvvInihpIg546w6KGMIGlk77yM6K+75Yiw5pe26Z2Z6buY6L+B56e7ICovXG5jb25zdCBMRUdBQ1lfS0lORDogUmVjb3JkPHN0cmluZywgSG9zdEtpbmQ+ID0ge1xuICBkb2NrOiAnYm90dG9tJyxcbiAgc3RhdHVzOiAnc3RhdHVzYmFyJyxcbn07XG5cbmludGVyZmFjZSBIb3N0RGF0YSB7XG4gIGtpbmQ/OiBIb3N0S2luZDtcbiAgZmxvYXQ/OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xufVxuXG5pbnRlcmZhY2UgRHJvcFpvbmUge1xuICBraW5kOiBIb3N0S2luZDtcbiAgcmVjdD86IERPTVJlY3Q7XG59XG5cbmV4cG9ydCBjbGFzcyBIb3N0TWFuYWdlciB7XG4gIGtpbmQ6IEhvc3RLaW5kID0gJ2Zsb2F0JztcbiAgcHJpdmF0ZSBwbHVnaW46IEJ6SG9tZVBsdWdpbjtcbiAgcHJpdmF0ZSBwYW5lbDogUGFuZWw7XG4gIHByaXZhdGUgZmxvYXRQb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb2F0TGF5ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2hlbGY6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZ2hvc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZzoge1xuICAgIHBvaW50ZXJJZDogbnVtYmVyO1xuICAgIHN0YXJ0WDogbnVtYmVyO1xuICAgIHN0YXJ0WTogbnVtYmVyO1xuICAgIG9yaWdpbjogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9O1xuICAgIG1vdmVkOiBib29sZWFuO1xuICAgIGZyb21GbG9hdDogYm9vbGVhbjtcbiAgICByb290OiBIVE1MRWxlbWVudDtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHpvbmU6IERyb3Bab25lIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm90dG9tRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNsYW5kRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZWRnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVkZ2VDbG9zZVRpbWVyID0gMDtcbiAgcHJpdmF0ZSByaWJib25FbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGF0dXNiYXJFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBoZWFkZXJWaWV3cyA9IG5ldyBTZXQ8dW5rbm93bj4oKTtcbiAgcHJpdmF0ZSBoZWFkZXJBY3Rpb25zOiBIVE1MRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgc2F2ZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlc2NIYW5kbGVyOiAoKGU6IEtleWJvYXJkRXZlbnQpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IocGx1Z2luOiBCekhvbWVQbHVnaW4sIHBhbmVsOiBQYW5lbCkge1xuICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIHRoaXMucGFuZWwgPSBwYW5lbDtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0IGFwcCgpOiBhbnkge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi5hcHA7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDnlJ/lkb3lkajmnJ8gPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog5ZCv5Yqo5oGi5aSN77ya5Y+q5oyC5bi46am75b2i5oCB77yI5bqV5qCPIC8g54G15Yqo5bKbIC8g6LS06L65IC8g5Zu+5qCH5YWl5Y+j77yJ77yM5YaF5a655LiN6Ieq5Yqo5omT5byAICovXG4gIGFzeW5jIHJlc3RvcmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IHRoaXMucGx1Z2luLmdldERhdGEoKSBhcyBIb3N0RGF0YTtcbiAgICBpZiAoZGF0YT8uZmxvYXQgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueCkgJiYgTnVtYmVyLmlzRmluaXRlKGRhdGEuZmxvYXQueSkpIHtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHg6IGRhdGEuZmxvYXQueCwgeTogZGF0YS5mbG9hdC55IH07XG4gICAgfVxuICAgIGNvbnN0IHJhdyA9IFN0cmluZyhkYXRhPy5raW5kIHx8ICcnKTtcbiAgICBjb25zdCBraW5kID0gKExFR0FDWV9LSU5EW3Jhd10gPz8gcmF3KSBhcyBIb3N0S2luZCB8ICcnO1xuICAgIGlmICgha2luZCkgcmV0dXJuO1xuICAgIHRoaXMua2luZCA9IGtpbmQgYXMgSG9zdEtpbmQ7XG4gICAgaWYgKGtpbmQgPT09ICdib3R0b20nKSB0aGlzLm1vdW50Qm90dG9tKCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcpIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1sZWZ0JykgdGhpcy5tb3VudEVkZ2UoJ2xlZnQnKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZWRnZS1yaWdodCcpIHRoaXMubW91bnRFZGdlKCdyaWdodCcpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nKSB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICBlbHNlIGlmIChraW5kID09PSAnc3RhdHVzYmFyJykgdGhpcy5tb3VudFN0YXR1c2JhckVudHJ5KCk7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ2hlYWRlcicpIHRoaXMubW91bnRIZWFkZXJFbnRyeSgpO1xuICB9XG5cbiAgLyoqIOWRveS7pOWFpeWPo++8muaMieS4iuasoeW9ouaAgeaJk+W8gO+8m+W3suaYvuekuuWwseaUtui1tyAqL1xuICBvcGVuKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMuaXNWaXNpYmxlKCkgJiYgdGhpcy5vd25lck9mKHJvb3QpICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5raW5kKSB7XG4gICAgICBjYXNlICdsZWZ0JzpcbiAgICAgIGNhc2UgJ3JpZ2h0JzpcbiAgICAgICAgdm9pZCB0aGlzLm9wZW5TaWRlKHRoaXMua2luZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ3RhYic6XG4gICAgICAgIHZvaWQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIGNhc2UgJ2VkZ2UtbGVmdCc6XG4gICAgICBjYXNlICdlZGdlLXJpZ2h0JzpcbiAgICAgICAgdGhpcy5vcGVuRWRnZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICBjYXNlICdib3R0b20nOlxuICAgICAgY2FzZSAnaXNsYW5kJzpcbiAgICAgIGNhc2UgJ3JpYmJvbic6XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgY2FzZSAnaGVhZGVyJzpcbiAgICAgIGNhc2UgJ2Zsb2F0JzpcbiAgICAgIGRlZmF1bHQ6XG4gICAgICAgIHRoaXMuc2hvd0Zsb2F0KCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOWFs+mXreW9k+WJjeWuv+S4u++8iOa1rueql+makOiXjyAvIOWFs+mXreaIkeS7rOiHquW3seeahCBsZWFmIC8g5pS26LW357yp55Wl5b2i5oCB77yJICovXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG93bmVyID0gdGhpcy5vd25lck9mKHJvb3QpO1xuICAgIGlmIChvd25lciA9PT0gJ2Zsb2F0Jykge1xuICAgICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKG93bmVyID09PSAnbGVmdCcgfHwgb3duZXIgPT09ICdyaWdodCcgfHwgb3duZXIgPT09ICd0YWInKSB7XG4gICAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICAgIGlmIChsZWFmKSBsZWFmLmRldGFjaCgpO1xuICAgICAgZWxzZSB0aGlzLmhpZGVQYW5lbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAob3duZXIgPT09ICdlZGdlLWxlZnQnIHx8IG93bmVyID09PSAnZWRnZS1yaWdodCcpIHtcbiAgICAgIHRoaXMuZWRnZUVsPy5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWVkZ2UtLW9wZW4nKTtcbiAgICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBpc1Zpc2libGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKCFyb290Py5pc0Nvbm5lY3RlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIgJiYgcm9vdC5jbG9zZXN0KCcuYnotaG9tZS1mbG9hdC1sYXllcicpKSB7XG4gICAgICByZXR1cm4gdGhpcy5mbG9hdExheWVyLnN0eWxlLmRpc3BsYXkgIT09ICdub25lJztcbiAgICB9XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDmta7nqpcgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICBzaG93RmxvYXQoKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgY29uc3QgbGF5ZXIgPSB0aGlzLmVuc3VyZUZsb2F0TGF5ZXIoKTtcbiAgICBsYXllci5hcHBlbmRDaGlsZChyb290KTtcbiAgICBsYXllci5zdHlsZS5kaXNwbGF5ID0gJyc7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWZsb2F0Jyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJywgJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgIGlmICh0aGlzLmZsb2F0UG9zKSB0aGlzLmFwcGx5RmxvYXRQb3Mocm9vdCwgdGhpcy5mbG9hdFBvcyk7XG4gICAgZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgIH1cbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUUuZmxvYXQpO1xuICAgIHRoaXMua2luZCA9ICdmbG9hdCc7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICB0aGlzLmluc3RhbGxFc2MoKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGlkZUZsb2F0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXIpIHRoaXMuZmxvYXRMYXllci5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIHRoaXMucmVtb3ZlRXNjKCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZUZsb2F0TGF5ZXIoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLmZsb2F0TGF5ZXI/LmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5mbG9hdExheWVyO1xuICAgIGNvbnN0IGxheWVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgbGF5ZXIuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZmxvYXQtbGF5ZXInO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobGF5ZXIpO1xuICAgIHRoaXMuZmxvYXRMYXllciA9IGxheWVyO1xuICAgIHJldHVybiBsYXllcjtcbiAgfVxuXG4gIHByaXZhdGUgYXBwbHlGbG9hdFBvcyhyb290OiBIVE1MRWxlbWVudCwgcG9zOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgIHJvb3Quc3R5bGUubGVmdCA9IGAke01hdGgucm91bmQocG9zLngpfXB4YDtcbiAgICByb290LnN0eWxlLnRvcCA9IGAke01hdGgucm91bmQocG9zLnkpfXB4YDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWOn+eUn+S+p+agjyAvIOagh+etvumhtSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIGFzeW5jIG9wZW5TaWRlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJyk7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICBjb25zdCBsZWFmID0gYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmVuc3VyZVNpZGVMZWFmKEhPTUVfVklFV19UWVBFLCBzaWRlLCB7XG4gICAgICBhY3RpdmU6IHRydWUsXG4gICAgICByZXZlYWw6IHRydWUsXG4gICAgfSk7XG4gICAgYXdhaXQgdGhpcy5lbnN1cmVWaWV3KGxlYWYpO1xuICAgIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBIb21lVmlldykgdGhpcy5hdHRhY2hUb1ZpZXcobGVhZi52aWV3KTtcbiAgICB0aGlzLmtpbmQgPSBzaWRlO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5UYWIoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScpO1xuICAgIC8vIOWPquWkjeeUqOS4u+WMuuWfn+eahOmmlumhteagh+etvu+8m+S+p+agj+mHjOmCo+S7veS4jeeul++8iOWQpuWImeOAjOaLluWIsOagh+etvuagj+OAjeS8muaKiumdouadv+eVmeWcqOS+p+agj++8iVxuICAgIGNvbnN0IGV4aXN0aW5nID0gKHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoSE9NRV9WSUVXX1RZUEUpIGFzIFdvcmtzcGFjZUxlYWZbXSlcbiAgICAgIC5maW5kKChsKSA9PiB0aGlzLnNpZGVPZihsKSA9PT0gbnVsbCk7XG4gICAgY29uc3QgbGVhZjogV29ya3NwYWNlTGVhZiA9IGV4aXN0aW5nID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICBpZiAoZXhpc3RpbmcpIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGV4aXN0aW5nKTtcbiAgICBlbHNlIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogSE9NRV9WSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICBhd2FpdCB0aGlzLmVuc3VyZVZpZXcobGVhZik7XG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIEhvbWVWaWV3KSB0aGlzLmF0dGFjaFRvVmlldyhsZWFmLnZpZXcpO1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKGxlYWYpO1xuICAgIHRoaXMua2luZCA9ICd0YWInO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdExhYmVsKEtJTkRfTkFNRS50YWIpO1xuICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZW5zdXJlVmlldyhsZWFmOiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEobGVhZi52aWV3IGluc3RhbmNlb2YgSG9tZVZpZXcpKSB7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IEhPTUVfVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgfVxuICB9XG5cbiAgLyoqIOinhuWbvuaJk+W8gO+8mumdouadv+agueaQrOi/m+inhuWbvuWuueWZqCAqL1xuICBhdHRhY2hUb1ZpZXcodmlldzogSG9tZVZpZXcpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSB2aWV3LmNvbnRlbnRFbCkgdmlldy5jb250ZW50RWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVtYmVkZGVkJyk7XG4gICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcsICdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICByb290LnN0eWxlLmxlZnQgPSAnJztcbiAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICBjb25zdCBsZWFmID0gKHZpZXcgYXMgdW5rbm93biBhcyB7IGxlYWY/OiBXb3Jrc3BhY2VMZWFmIH0pLmxlYWY7XG4gICAgdGhpcy5raW5kID0gbGVhZiA/ICh0aGlzLnNpZGVPZihsZWFmKSA/PyAndGFiJykgOiAndGFiJztcbiAgICB0aGlzLnBhbmVsLnNldEhvc3RMYWJlbChLSU5EX05BTUVbdGhpcy5raW5kXSk7XG4gICAgdGhpcy5wbHVnaW4ucmVmcmVzaENvbXBhbmlvblN0YXRlcygpO1xuICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog6KeG5Zu+5YWz6Zet77yI55So5oi354K5IMOXIC8g5o+S5Lu25Y246L2977yJ77ya6Z2i5p2/5qC55YWI5a+E5a2Y77yM5LiN6ZSA5q+BICovXG4gIGRldGFjaEZyb21WaWV3KHZpZXc6IEhvbWVWaWV3KTogdm9pZCB7XG4gICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZ2V0KCk7XG4gICAgaWYgKHJvb3QgJiYgdmlldy5jb250ZW50RWwuY29udGFpbnMocm9vdCkpIHRoaXMuaGlkZVBhbmVsKCk7XG4gIH1cblxuICBwcml2YXRlIHNpZGVPZihsZWFmOiBXb3Jrc3BhY2VMZWFmKTogJ2xlZnQnIHwgJ3JpZ2h0JyB8IG51bGwge1xuICAgIGNvbnN0IGVsID0gKGxlYWYgYXMgdW5rbm93biBhcyB7IGNvbnRhaW5lckVsPzogSFRNTEVsZW1lbnQgfSkuY29udGFpbmVyRWw7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0JykpIHJldHVybiAnbGVmdCc7XG4gICAgaWYgKGVsPy5jbG9zZXN0KCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKSByZXR1cm4gJ3JpZ2h0JztcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW6lemDqCBEb2NrID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRCb3R0b20oKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKHRoaXMuYm90dG9tRWw/LmlzQ29ubmVjdGVkKSByZXR1cm47XG4gICAgY29uc3QgZG9jayA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGRvY2suY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tJztcbiAgICBjb25zdCBpdGVtcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGl0ZW1zLmNsYXNzTmFtZSA9ICdiei1ob21lLWJvdHRvbS1pdGVtcyc7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMucGx1Z2luLnJlZ2lzdHJ5Lmxpc3QoKS5zbGljZSgwLCAxMikpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnYnotaG9tZS1ib3R0b20taXRlbSc7XG4gICAgICBidG4udGl0bGUgPSBlLm5hbWU7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgZS5uYW1lKTtcbiAgICAgIGNvbnN0IGljID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWljJztcbiAgICAgIGlmIChlLmNvbG9yKSBpYy5zdHlsZS5jb2xvciA9IGUuY29sb3I7XG4gICAgICBzZXRJY29uKGljLCBlLmljb24gfHwgJ2JveCcpO1xuICAgICAgYnRuLmFwcGVuZENoaWxkKGljKTtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChldikgPT4ge1xuICAgICAgICBldi5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgdGhpcy5ydW5FbnRyeShlKTtcbiAgICAgIH0pO1xuICAgICAgaXRlbXMuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG4gICAgY29uc3QgaG9tZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIGhvbWUudHlwZSA9ICdidXR0b24nO1xuICAgIGhvbWUuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWl0ZW0gYnotaG9tZS1ib3R0b20taXRlbS0taG9tZSc7XG4gICAgaG9tZS50aXRsZSA9ICflhaXlj6MnO1xuICAgIGhvbWUuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ+WFpeWPoycpO1xuICAgIGNvbnN0IGhpYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBoaWMuY2xhc3NOYW1lID0gJ2J6LWhvbWUtYm90dG9tLWljJztcbiAgICBzZXRJY29uKGhpYywgJ2xheW91dC1ncmlkJyk7XG4gICAgaG9tZS5hcHBlbmRDaGlsZChoaWMpO1xuICAgIGhvbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgIGV2LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy5zaG93RmxvYXQoKTtcbiAgICB9KTtcbiAgICBkb2NrLmFwcGVuZChpdGVtcywgaG9tZSk7XG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChkb2NrKTtcbiAgICB0aGlzLmJvdHRvbUVsID0gZG9jaztcbiAgICB0aGlzLmtpbmQgPSAnYm90dG9tJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOmhtumDqOeBteWKqOWymyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50SXNsYW5kKCk6IHZvaWQge1xuICAgIHRoaXMuZGV0YWNoQWxsTGVhdmVzKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICB0aGlzLmhpZGVQYW5lbCgpO1xuICAgIGlmICh0aGlzLmlzbGFuZEVsPy5pc0Nvbm5lY3RlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGlzbGFuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGlzbGFuZC5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQnO1xuICAgIGlzbGFuZC50aXRsZSA9ICflhaXlj6MnO1xuICAgIGlzbGFuZC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gICAgaXNsYW5kLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICflhaXlj6MnKTtcbiAgICBjb25zdCBkb3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgZG90LmNsYXNzTmFtZSA9ICdiei1ob21lLWlzbGFuZC1kb3QnO1xuICAgIGNvbnN0IHRpbWUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgdGltZS5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtdGltZSc7XG4gICAgY29uc3Qgbm93ID0gbmV3IERhdGUoKTtcbiAgICB0aW1lLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG5vdy5nZXRIb3VycygpKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhub3cuZ2V0TWludXRlcygpKS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gICAgY29uc3Qgc3ViID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHN1Yi5jbGFzc05hbWUgPSAnYnotaG9tZS1pc2xhbmQtc3ViJztcbiAgICBzdWIudGV4dENvbnRlbnQgPSBgJHt0aGlzLnBsdWdpbi5yZWdpc3RyeS5saXN0KCkubGVuZ3RofSDkuKrlhaXlj6NgO1xuICAgIGlzbGFuZC5hcHBlbmQoZG90LCB0aW1lLCBzdWIpO1xuICAgIGlzbGFuZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoaXNsYW5kKTtcbiAgICB0aGlzLmlzbGFuZEVsID0gaXNsYW5kO1xuICAgIHRoaXMua2luZCA9ICdpc2xhbmQnO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g6LS06L656Ieq5Yqo5pi+6ZqQID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgbW91bnRFZGdlKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcpOiB2b2lkIHtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ3JpYmJvbicsICdzdGF0dXNiYXInLCAnaGVhZGVyJyk7XG4gICAgdGhpcy5oaWRlRmxvYXQoKTtcbiAgICBpZiAodGhpcy5lZGdlRWw/LmlzQ29ubmVjdGVkKSB7XG4gICAgICBpZiAodGhpcy5raW5kID09PSBgZWRnZS0ke3NpZGV9YCkgcmV0dXJuO1xuICAgICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2VkZ2UnKTtcbiAgICB9XG4gICAgY29uc3QgZWRnZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGVkZ2UuY2xhc3NOYW1lID0gYGJ6LWhvbWUtZWRnZSBiei1ob21lLWVkZ2UtLSR7c2lkZX1gO1xuICAgIGNvbnN0IHJhaWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByYWlsLmNsYXNzTmFtZSA9ICdiei1ob21lLWVkZ2UtcmFpbCc7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gICAgcmFpbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAn5YWl5Y+jJyk7XG4gICAgcmFpbC50aXRsZSA9ICflhaXlj6MnO1xuICAgIGNvbnN0IHBhbmVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcGFuZWwuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZWRnZS1wYW5lbCc7XG4gICAgZWRnZS5hcHBlbmQocmFpbCwgcGFuZWwpO1xuICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoZWRnZSk7XG4gICAgdGhpcy5lZGdlRWwgPSBlZGdlO1xuXG4gICAgY29uc3Qgb3BlbiA9ICgpOiB2b2lkID0+IHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5lZGdlQ2xvc2VUaW1lcik7XG4gICAgICBpZiAoZWRnZS5jbGFzc0xpc3QuY29udGFpbnMoJ2J6LWhvbWUtZWRnZS0tb3BlbicpKSByZXR1cm47XG4gICAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgICAgY29uc3Qgcm9vdCA9IHRoaXMucGFuZWwuZW5zdXJlKCk7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZWRnZScpO1xuICAgICAgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWZsb2F0JywgJ2J6LWhvbWUtaG9zdC0tcG9zaXRpb25lZCcpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gJyc7XG4gICAgICByb290LnN0eWxlLnRvcCA9ICcnO1xuICAgICAgcGFuZWwuYXBwZW5kQ2hpbGQocm9vdCk7XG4gICAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgICAgdGhpcy5pbnN0YWxsR3JpcChyb290KTtcbiAgICAgIHRoaXMuaW5zdGFsbEVzYygpO1xuICAgICAgdGhpcy5wYW5lbC5zZXRIb3N0TGFiZWwoc2lkZSA9PT0gJ2xlZnQnID8gS0lORF9OQU1FWydlZGdlLWxlZnQnXSA6IEtJTkRfTkFNRVsnZWRnZS1yaWdodCddKTtcbiAgICAgIHRoaXMucGx1Z2luLnJlZnJlc2hDb21wYW5pb25TdGF0ZXMoKTtcbiAgICAgIHRoaXMucGFuZWwucmVuZGVyKCk7XG4gICAgfTtcbiAgICBjb25zdCBzY2hlZHVsZUNsb3NlID0gKCk6IHZvaWQgPT4ge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmVkZ2VDbG9zZVRpbWVyKTtcbiAgICAgIHRoaXMuZWRnZUNsb3NlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiBlZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZWRnZS0tb3BlbicpLCA2MjApO1xuICAgIH07XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWVudGVyJywgb3Blbik7XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9wZW4pO1xuICAgIHBhbmVsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZWRnZUNsb3NlVGltZXIpKTtcbiAgICBwYW5lbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgZWRnZS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWxlYXZlJywgc2NoZWR1bGVDbG9zZSk7XG4gICAgdGhpcy5raW5kID0gYGVkZ2UtJHtzaWRlfWA7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5FZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IGVkZ2UgPSB0aGlzLmVkZ2VFbDtcbiAgICBpZiAoIWVkZ2UpIHJldHVybjtcbiAgICBlZGdlLmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtZWRnZS0tb3BlbicpO1xuICAgIGNvbnN0IHBhbmVsID0gZWRnZS5xdWVyeVNlbGVjdG9yKCcuYnotaG9tZS1lZGdlLXBhbmVsJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGlmICghcGFuZWwpIHJldHVybjtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5lbnN1cmUoKTtcbiAgICBpZiAocm9vdC5wYXJlbnRFbGVtZW50ICE9PSBwYW5lbCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLWVkZ2UnKTtcbiAgICAgIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnYnotaG9tZS1ob3N0LS1mbG9hdCcsICdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnKTtcbiAgICAgIHJvb3Quc3R5bGUubGVmdCA9ICcnO1xuICAgICAgcm9vdC5zdHlsZS50b3AgPSAnJztcbiAgICAgIHBhbmVsLmFwcGVuZENoaWxkKHJvb3QpO1xuICAgIH1cbiAgICB0aGlzLmluc3RhbGxHcmlwKHJvb3QpO1xuICAgIHRoaXMucGFuZWwuc2V0SG9zdExhYmVsKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gS0lORF9OQU1FWydlZGdlLXJpZ2h0J10gOiBLSU5EX05BTUVbJ2VkZ2UtbGVmdCddKTtcbiAgICB0aGlzLnBsdWdpbi5yZWZyZXNoQ29tcGFuaW9uU3RhdGVzKCk7XG4gICAgdGhpcy5wYW5lbC5yZW5kZXIoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOWbvuagh+WFpeWPo++8iHJpYmJvbiAvIOeKtuaAgeagjyAvIOWPs+S4iuinku+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIG1vdW50UmliYm9uRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3N0YXR1c2JhcicsICdoZWFkZXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgaWYgKCF0aGlzLnJpYmJvbkVsKSB7XG4gICAgICB0aGlzLnJpYmJvbkVsID0gdGhpcy5wbHVnaW4uYWRkUmliYm9uSWNvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4gdGhpcy5zaG93RmxvYXQoKSk7XG4gICAgfVxuICAgIHRoaXMua2luZCA9ICdyaWJib24nO1xuICAgIHRoaXMucGVyc2lzdCgpO1xuICB9XG5cbiAgbW91bnRTdGF0dXNiYXJFbnRyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmRldGFjaEFsbExlYXZlcygpO1xuICAgIHRoaXMuY2xlYXJQZXJpcGhlcmFsKCdib3R0b20nLCAnaXNsYW5kJywgJ2VkZ2UnLCAncmliYm9uJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuaGlkZUZsb2F0KCk7XG4gICAgdGhpcy5oaWRlUGFuZWwoKTtcbiAgICBpZiAoIXRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5wbHVnaW4uYWRkU3RhdHVzQmFySXRlbSgpO1xuICAgICAgZWwuYWRkQ2xhc3MoJ2J6LWhvbWUtc3RhdHVzYmFyJyk7XG4gICAgICBlbC5zZXRUZXh0KCflhaXlj6MnKTtcbiAgICAgIGVsLnRpdGxlID0gJ+WFpeWPoyc7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd0Zsb2F0KCkpO1xuICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IGVsO1xuICAgIH1cbiAgICB0aGlzLmtpbmQgPSAnc3RhdHVzYmFyJztcbiAgICB0aGlzLnBlcnNpc3QoKTtcbiAgfVxuXG4gIG1vdW50SGVhZGVyRW50cnkoKTogdm9pZCB7XG4gICAgdGhpcy5kZXRhY2hBbGxMZWF2ZXMoKTtcbiAgICB0aGlzLmNsZWFyUGVyaXBoZXJhbCgnYm90dG9tJywgJ2lzbGFuZCcsICdlZGdlJywgJ3JpYmJvbicsICdzdGF0dXNiYXInKTtcbiAgICB0aGlzLmhpZGVGbG9hdCgpO1xuICAgIHRoaXMuaGlkZVBhbmVsKCk7XG4gICAgdGhpcy5pbnN0YWxsSGVhZGVyQWN0aW9uKCk7XG4gICAgdGhpcy5raW5kID0gJ2hlYWRlcic7XG4gICAgdGhpcy5wZXJzaXN0KCk7XG4gIH1cblxuICAvKiog5Zyo5b2T5YmN5r+A5rS76KeG5Zu+55qE5Y+z5LiK6KeS5Yqg5LiA5p6a5pON5L2c5Zu+5qCH77yI5YiHIHRhYiDml7booaXmjILmlrDop4blm77vvIkgKi9cbiAgaW5zdGFsbEhlYWRlckFjdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmFjdGl2ZUxlYWY7XG4gICAgY29uc3QgdmlldyA9IGxlYWY/LnZpZXcgYXMgdW5rbm93biBhcyB7XG4gICAgICBhZGRBY3Rpb24/OiAoaWNvbjogc3RyaW5nLCB0aXRsZTogc3RyaW5nLCBjYjogKGU6IE1vdXNlRXZlbnQpID0+IHZvaWQpID0+IEhUTUxFbGVtZW50O1xuICAgIH0gfCBudWxsO1xuICAgIGlmICghdmlldz8uYWRkQWN0aW9uIHx8IHRoaXMuaGVhZGVyVmlld3MuaGFzKHZpZXcpKSByZXR1cm47XG4gICAgdGhpcy5oZWFkZXJWaWV3cy5hZGQodmlldyk7XG4gICAgY29uc3QgZWwgPSB2aWV3LmFkZEFjdGlvbignbGF5b3V0LWdyaWQnLCAn5YWl5Y+jJywgKCkgPT4gdGhpcy5zaG93RmxvYXQoKSk7XG4gICAgaWYgKGVsKSB0aGlzLmhlYWRlckFjdGlvbnMucHVzaChlbCk7XG4gIH1cblxuICAvKiA9PT09PT09PT09PT09PT09PT09PSDpnaLmnb/liqjkvZwgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuICAvKiog54K55YWl5Y+j77ya5omn6KGM5ZG95LukIC8g5Zue6LCD77yb5rWu56qX5b2i5oCB5LiL6K6p5L2NICovXG4gIHJ1bkVudHJ5KGVudHJ5OiBCekhvbWVFbnRyeSk6IHZvaWQge1xuICAgIGxldCBvayA9IGZhbHNlO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZW50cnkucnVuKSB7XG4gICAgICAgIHZvaWQgZW50cnkucnVuKCk7XG4gICAgICAgIG9rID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSBpZiAoZW50cnkuY29tbWFuZCkge1xuICAgICAgICBvayA9IHRoaXMuYXBwLmNvbW1hbmRzLmV4ZWN1dGVDb21tYW5kQnlJZChlbnRyeS5jb21tYW5kKSAhPT0gZmFsc2U7XG4gICAgICB9XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS5lcnJvcignW2J6LWhvbWVdIOWFpeWPo+aJp+ihjOWksei0pScsIGVudHJ5LmlkLCBlKTtcbiAgICB9XG4gICAgaWYgKCFvaykgbmV3IE5vdGljZShg44CMJHtlbnRyeS5uYW1lfeOAjeaaguaXtuS4jeWPr+eUqGApO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmIChyb290ICYmIHRoaXMub3duZXJPZihyb290KSA9PT0gJ2Zsb2F0JykgdGhpcy5oaWRlRmxvYXQoKTtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOW9ouaAgeWIh+aNoiAvIOa4heeQhiA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIC8qKiDlhbPmjonmiYDmnInnlLHmnKzmj5Lku7bliJvlu7rnmoTljp/nlJ/pobXvvIjov4Hnp7vliLDnvKnnlaXlvaLmgIHml7blhYjmlLbotbDvvIzpgb/lhY3nlZnkuIvnqbrmoIfnrb7vvIkgKi9cbiAgcHJpdmF0ZSBkZXRhY2hBbGxMZWF2ZXMoZXhjZXB0PzogV29ya3NwYWNlTGVhZik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKEhPTUVfVklFV19UWVBFKSBhcyBXb3Jrc3BhY2VMZWFmW10pIHtcbiAgICAgIGlmIChsZWFmID09PSBleGNlcHQpIGNvbnRpbnVlO1xuICAgICAgbGVhZi5kZXRhY2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhpZGVQYW5lbCgpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5wYW5lbC5nZXQoKTtcbiAgICBpZiAoIXJvb3QpIHJldHVybjtcbiAgICBjb25zdCBzaGVsZiA9IHRoaXMuZW5zdXJlU2hlbGYoKTtcbiAgICBzaGVsZi5hcHBlbmRDaGlsZChyb290KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlU2hlbGYoKTogSFRNTEVsZW1lbnQge1xuICAgIGlmICh0aGlzLnNoZWxmPy5pc0Nvbm5lY3RlZCkgcmV0dXJuIHRoaXMuc2hlbGY7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlbC5jbGFzc05hbWUgPSAnYnotaG9tZS1zaGVsZic7XG4gICAgZWwuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcbiAgICB0aGlzLnNoZWxmID0gZWw7XG4gICAgcmV0dXJuIGVsO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclBlcmlwaGVyYWwoLi4ua2luZHM6IEFycmF5PCdib3R0b20nIHwgJ2lzbGFuZCcgfCAnZWRnZScgfCAncmliYm9uJyB8ICdzdGF0dXNiYXInIHwgJ2hlYWRlcic+KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBraW5kIG9mIGtpbmRzKSB7XG4gICAgICBpZiAoa2luZCA9PT0gJ2JvdHRvbScgJiYgdGhpcy5ib3R0b21FbCkge1xuICAgICAgICB0aGlzLmJvdHRvbUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmJvdHRvbUVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2lzbGFuZCcgJiYgdGhpcy5pc2xhbmRFbCkge1xuICAgICAgICB0aGlzLmlzbGFuZEVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmlzbGFuZEVsID0gbnVsbDtcbiAgICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2VkZ2UnICYmIHRoaXMuZWRnZUVsKSB7XG4gICAgICAgIHRoaXMuZWRnZUVsLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmVkZ2VFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdyaWJib24nICYmIHRoaXMucmliYm9uRWwpIHtcbiAgICAgICAgdGhpcy5yaWJib25FbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5yaWJib25FbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdzdGF0dXNiYXInICYmIHRoaXMuc3RhdHVzYmFyRWwpIHtcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5zdGF0dXNiYXJFbCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdoZWFkZXInKSB7XG4gICAgICAgIGZvciAoY29uc3QgZWwgb2YgdGhpcy5oZWFkZXJBY3Rpb25zKSBlbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5oZWFkZXJBY3Rpb25zID0gW107XG4gICAgICAgIHRoaXMuaGVhZGVyVmlld3MuY2xlYXIoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvKiog6Z2i5p2/5qC55b2T5YmN5oyC5Zyo5ZOq56eN5a6/5Li76YeMICovXG4gIHByaXZhdGUgb3duZXJPZihyb290OiBIVE1MRWxlbWVudCk6IEhvc3RLaW5kIHwgbnVsbCB7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKSkgcmV0dXJuICdmbG9hdCc7XG4gICAgaWYgKHJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZWRnZScpKSB7XG4gICAgICByZXR1cm4gKHRoaXMua2luZCA9PT0gJ2VkZ2UtcmlnaHQnID8gJ2VkZ2UtcmlnaHQnIDogJ2VkZ2UtbGVmdCcpIGFzIEhvc3RLaW5kO1xuICAgIH1cbiAgICBjb25zdCBsZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAobGVhZikgcmV0dXJuIHRoaXMuc2lkZU9mKGxlYWYpID8/ICd0YWInO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBob3N0TGVhZihyb290OiBIVE1MRWxlbWVudCk6IFdvcmtzcGFjZUxlYWYgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShIT01FX1ZJRVdfVFlQRSkgYXMgV29ya3NwYWNlTGVhZltdKSB7XG4gICAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHVua25vd24gYXMgeyBjb250ZW50RWw/OiBIVE1MRWxlbWVudCB9O1xuICAgICAgaWYgKHZpZXc/LmNvbnRlbnRFbD8uY29udGFpbnMocm9vdCkpIHJldHVybiBsZWFmO1xuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IEVTQyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEVzYygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5lc2NIYW5kbGVyKSByZXR1cm47XG4gICAgdGhpcy5lc2NIYW5kbGVyID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScpIHJldHVybjtcbiAgICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgICAgaWYgKCFyb290KSByZXR1cm47XG4gICAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmIChhY3RpdmUgJiYgcm9vdC5jb250YWlucyhhY3RpdmUpICYmIGFjdGl2ZS5jbG9zZXN0KCcuYnotaG9tZS1zZWFyY2gnKSkgcmV0dXJuOyAvLyDmkJzntKLmoYboh6rlt7HlpITnkIZcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9O1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmVzY0hhbmRsZXIsIHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW1vdmVFc2MoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmVzY0hhbmRsZXIpIHJldHVybjtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5lc2NIYW5kbGVyLCB0cnVlKTtcbiAgICB0aGlzLmVzY0hhbmRsZXIgPSBudWxsO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5ouW5Yqo77yI5qiq5p2gIOKGkiDokL3ngrkg4oaSIOaQrOWutu+8iSA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgaW5zdGFsbEdyaXAocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBpZiAocm9vdC5kYXRhc2V0LmJ6Q2xvc2VCb3VuZCAhPT0gJzEnKSB7XG4gICAgICByb290LmRhdGFzZXQuYnpDbG9zZUJvdW5kID0gJzEnO1xuICAgICAgcm9vdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCkuY2xvc2VzdCgnW2RhdGEtaG9tZS1jbG9zZV0nKSkgdGhpcy5jbG9zZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIGNvbnN0IGdyaXAgPSByb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuYnotaG9tZS1ncmlwJyk7XG4gICAgaWYgKCFncmlwIHx8IGdyaXAuZGF0YXNldC5iekJvdW5kID09PSAnMScpIHJldHVybjtcbiAgICBncmlwLmRhdGFzZXQuYnpCb3VuZCA9ICcxJztcbiAgICBncmlwLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHRoaXMuYmVnaW5EcmFnKGUpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmVnaW5EcmFnKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgIGNvbnN0IGdyaXAgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICB0cnkge1xuICAgICAgZ3JpcC5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOWQiOaIkOS6i+S7ti/lt7Lph4rmlL7nmoTmjIfpkojvvJrmsqHmnIkgY2FwdHVyZSDkuZ/og73pnaAgd2luZG93IOebkeWQrOWujOaIkOaLluWKqCAqL1xuICAgIH1cbiAgICBjb25zdCByZWN0ID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBmcm9tRmxvYXQgPSAhIXJvb3QuY2xvc2VzdCgnLmJ6LWhvbWUtZmxvYXQtbGF5ZXInKTtcbiAgICB0aGlzLmRyYWcgPSB7XG4gICAgICBwb2ludGVySWQ6IGUucG9pbnRlcklkLFxuICAgICAgc3RhcnRYOiBlLmNsaWVudFgsXG4gICAgICBzdGFydFk6IGUuY2xpZW50WSxcbiAgICAgIG9yaWdpbjogeyB4OiByZWN0LmxlZnQsIHk6IHJlY3QudG9wIH0sXG4gICAgICBtb3ZlZDogZmFsc2UsXG4gICAgICBmcm9tRmxvYXQsXG4gICAgICByb290LFxuICAgIH07XG4gICAgaWYgKGZyb21GbG9hdCkge1xuICAgICAgcm9vdC5jbGFzc0xpc3QuYWRkKCdiei1ob21lLWhvc3QtLXBvc2l0aW9uZWQnLCAnYnotaG9tZS1ob3N0LS1kcmFnZ2luZycpO1xuICAgICAgcm9vdC5zdHlsZS5sZWZ0ID0gYCR7TWF0aC5yb3VuZChyZWN0LmxlZnQpfXB4YDtcbiAgICAgIHJvb3Quc3R5bGUudG9wID0gYCR7TWF0aC5yb3VuZChyZWN0LnRvcCl9cHhgO1xuICAgIH0gZWxzZSB7XG4gICAgICByb290LmNsYXNzTGlzdC5hZGQoJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgfVxuICAgIGNvbnN0IG1vdmUgPSAoZXY6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4gdGhpcy5vbkRyYWdNb3ZlKGV2KTtcbiAgICBjb25zdCB1cCA9IChldjogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBtb3ZlKTtcbiAgICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB1cCk7XG4gICAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgICAgIHZvaWQgdGhpcy5vbkRyYWdFbmQoZXYpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgbW92ZSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHVwKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EcmFnTW92ZShlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICBpZiAoIXN0KSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBzdC5zdGFydFg7XG4gICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSBzdC5zdGFydFk7XG4gICAgaWYgKCFzdC5tb3ZlZCAmJiBNYXRoLmFicyhkeCkgKyBNYXRoLmFicyhkeSkgPCA0KSByZXR1cm47XG4gICAgc3QubW92ZWQgPSB0cnVlO1xuICAgIGlmIChzdC5mcm9tRmxvYXQpIHtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih3aW5kb3cuaW5uZXJXaWR0aCAtIDgwLCBzdC5vcmlnaW4ueCArIGR4KSk7XG4gICAgICBjb25zdCB5ID0gTWF0aC5tYXgoOCwgTWF0aC5taW4od2luZG93LmlubmVySGVpZ2h0IC0gNjAsIHN0Lm9yaWdpbi55ICsgZHkpKTtcbiAgICAgIHRoaXMuZmxvYXRQb3MgPSB7IHgsIHkgfTtcbiAgICAgIHRoaXMuYXBwbHlGbG9hdFBvcyhzdC5yb290LCB7IHgsIHkgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hvd0dob3N0KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9XG4gICAgY29uc3Qgem9uZSA9IHRoaXMuaGl0VGVzdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgaWYgKHpvbmU/LmtpbmQgIT09IHRoaXMuem9uZT8ua2luZCkgdGhpcy5zZXRab25lKHpvbmUsIGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBlbHNlIGlmICh6b25lKSB0aGlzLnBvc2l0aW9uSGludChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIG9uRHJhZ0VuZChlOiBQb2ludGVyRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdCA9IHRoaXMuZHJhZztcbiAgICB0aGlzLmRyYWcgPSBudWxsO1xuICAgIGlmICghc3QpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgc3Qucm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdiei1ob21lLWhvc3QtLWRyYWdnaW5nJywgJ2J6LWhvbWUtaG9zdC0tZHJhZ2dpbmctb3V0Jyk7XG4gICAgaWYgKCFzdC5tb3ZlZCkgcmV0dXJuOyAvLyDljZXlh7vmqKrmnaDkuI3mkKzlrrZcbiAgICBpZiAoIXpvbmUgfHwgem9uZS5raW5kID09PSAnZmxvYXQnKSB7XG4gICAgICBpZiAoIXN0LmZyb21GbG9hdCkgdGhpcy5zaG93RmxvYXQoKTtcbiAgICAgIGVsc2UgdGhpcy5wZXJzaXN0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMubWlncmF0ZSh6b25lLmtpbmQpO1xuICB9XG5cbiAgLyoqIOaLluWKqOiQveeCueWIpOWumu+8iOaMieWPr+ingeWMuuWfn++8jOS4jemdoCBlbGVtZW50RnJvbVBvaW5077ya5rWu56qX6Ieq6Lqr5Lya5oyh5L2P5oyH6ZKI77yJICovXG4gIHByaXZhdGUgaGl0VGVzdCh4OiBudW1iZXIsIHk6IG51bWJlcik6IERyb3Bab25lIHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJlY3RPZiA9IChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogRE9NUmVjdCB8IG51bGwgPT4ge1xuICAgICAgaWYgKCFlbCB8fCAhZWwuaXNDb25uZWN0ZWQpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHIud2lkdGggPCAyIHx8IHIuaGVpZ2h0IDwgMikgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gcjtcbiAgICB9O1xuICAgIGNvbnN0IHdpdGhpbiA9IChyOiBET01SZWN0IHwgbnVsbCk6IGJvb2xlYW4gPT4gISFyICYmIHggPj0gci5sZWZ0ICYmIHggPD0gci5yaWdodCAmJiB5ID49IHIudG9wICYmIHkgPD0gci5ib3R0b207XG5cbiAgICBjb25zdCBzdGF0dXMgPSByZWN0T2YocSgnLnN0YXR1cy1iYXInKSk7XG4gICAgaWYgKHdpdGhpbihzdGF0dXMpKSByZXR1cm4geyBraW5kOiAnc3RhdHVzYmFyJywgcmVjdDogc3RhdHVzISB9O1xuXG4gICAgLy8g56qX5Y+j5pyA6aG26L65ID0g54G15Yqo5bKb77yI5YWI5LqO5qCH562+5p2h77ya5qCH562+5p2h5Lmf6LS0552A6aG26L6577yJXG4gICAgaWYgKHkgPD0gNCkgcmV0dXJuIHsga2luZDogJ2lzbGFuZCcgfTtcblxuICAgIGNvbnN0IGxlZnQgPSByZWN0T2YocSgnLndvcmtzcGFjZS1zcGxpdC5tb2QtbGVmdC1zcGxpdCcpKTtcbiAgICBjb25zdCByaWdodCA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpKTtcbiAgICBjb25zdCBsZWZ0T3BlbiA9ICEhbGVmdCAmJiBsZWZ0LndpZHRoID4gNDA7XG4gICAgY29uc3QgcmlnaHRPcGVuID0gISFyaWdodCAmJiByaWdodC53aWR0aCA+IDQwO1xuXG4gICAgLy8g5L6n5qCP5YWz552A5pe277yM56qX5Y+j5pyA5bemL+acgOWPsyA2cHgg5piv5ZC46ZmE5Yy677yb5YaN5b6A6YeM5omN5piv5Zu+5qCH5Yy6XG4gICAgaWYgKHggPD0gNiAmJiAhbGVmdE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLWxlZnQnIH07XG4gICAgaWYgKHggPj0gd2luZG93LmlubmVyV2lkdGggLSA2ICYmICFyaWdodE9wZW4pIHJldHVybiB7IGtpbmQ6ICdlZGdlLXJpZ2h0JyB9O1xuXG4gICAgY29uc3QgcmliYm9uID0gcmVjdE9mKHEoJy53b3Jrc3BhY2UtcmliYm9uLm1vZC1sZWZ0JykpO1xuICAgIGlmICh3aXRoaW4ocmliYm9uKSAmJiByaWJib24hLndpZHRoID4gOCkgcmV0dXJuIHsga2luZDogJ3JpYmJvbicsIHJlY3Q6IHJpYmJvbiEgfTtcblxuICAgIGlmICh3aXRoaW4obGVmdCkgJiYgbGVmdCEud2lkdGggPiA0MCkgcmV0dXJuIHsga2luZDogJ2xlZnQnLCByZWN0OiBsZWZ0ISB9O1xuICAgIGlmICh3aXRoaW4ocmlnaHQpICYmIHJpZ2h0IS53aWR0aCA+IDQwKSByZXR1cm4geyBraW5kOiAncmlnaHQnLCByZWN0OiByaWdodCEgfTtcblxuICAgIGNvbnN0IHRhYmJhciA9IHJlY3RPZihxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yb290IC53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKSlcbiAgICAgID8/IHJlY3RPZihxKCcud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykpO1xuICAgIGlmICh3aXRoaW4odGFiYmFyKSkge1xuICAgICAgLy8g5qCH562+5p2h5Y+z56uv6YKj5LiA5q61ID0g5Y+z5LiK6KeS5Zu+5qCH5Yy677yb5YW25L2ZID0g5qCH562+6aG1XG4gICAgICBpZiAodGFiYmFyICYmIHggPj0gdGFiYmFyLnJpZ2h0IC0gMTQwKSByZXR1cm4geyBraW5kOiAnaGVhZGVyJywgcmVjdDogdGFiYmFyIH07XG4gICAgICByZXR1cm4geyBraW5kOiAndGFiJywgcmVjdDogdGFiYmFyID8/IHVuZGVmaW5lZCB9O1xuICAgIH1cblxuICAgIGlmICh5ID49IHdpbmRvdy5pbm5lckhlaWdodCAtIDcyKSByZXR1cm4geyBraW5kOiAnYm90dG9tJyB9O1xuXG4gICAgcmV0dXJuIHsga2luZDogJ2Zsb2F0JyB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRab25lKHpvbmU6IERyb3Bab25lIHwgbnVsbCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyWm9uZSgpO1xuICAgIHRoaXMuem9uZSA9IHpvbmU7XG4gICAgaWYgKCF6b25lKSByZXR1cm47XG4gICAgaWYgKHpvbmUucmVjdCkge1xuICAgICAgY29uc3QgZWwgPSB0aGlzLnpvbmVFbGVtZW50KHpvbmUua2luZCk7XG4gICAgICBlbD8uY2xhc3NMaXN0LmFkZCgnYnotaG9tZS1kcm9wLXRhcmdldCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICBsZXQgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmICghaGludCkge1xuICAgICAgICBoaW50ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGhpbnQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJvcC1oaW50JztcbiAgICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChoaW50KTtcbiAgICAgIH1cbiAgICAgIGhpbnQudGV4dENvbnRlbnQgPSBLSU5EX05BTUVbem9uZS5raW5kXTtcbiAgICAgIGhpbnQuZGF0YXNldC5lZGdlID0gem9uZS5raW5kO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICAgIH1cbiAgICB0aGlzLnBvc2l0aW9uSGludCh4LCB5KTtcbiAgfVxuXG4gIHByaXZhdGUgcG9zaXRpb25IaW50KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoIWhpbnQgfHwgaGludC5zdHlsZS5kaXNwbGF5ID09PSAnbm9uZScpIHJldHVybjtcbiAgICBjb25zdCB6b25lID0gdGhpcy56b25lO1xuICAgIGlmICghem9uZSkgcmV0dXJuO1xuICAgIGlmICh6b25lLmtpbmQgPT09ICdib3R0b20nKSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSAnNTAlJztcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7d2luZG93LmlubmVySGVpZ2h0IC0gMTIwfXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSBpZiAoem9uZS5raW5kID09PSAnaXNsYW5kJykge1xuICAgICAgaGludC5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICBoaW50LnN0eWxlLnRvcCA9ICcxOHB4JztcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZVgoLTUwJSknO1xuICAgIH0gZWxzZSB7XG4gICAgICBoaW50LnN0eWxlLmxlZnQgPSBgJHt4fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudG9wID0gYCR7eSAtIDM2fXB4YDtcbiAgICAgIGhpbnQuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgtNTAlLCAwKSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB6b25lRWxlbWVudChraW5kOiBIb3N0S2luZCk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgY29uc3QgcSA9IChzZWw6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKHNlbCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1sZWZ0LXNwbGl0Jyk7XG4gICAgICBjYXNlICdyaWdodCc6IHJldHVybiBxKCcud29ya3NwYWNlLXNwbGl0Lm1vZC1yaWdodC1zcGxpdCcpO1xuICAgICAgY2FzZSAndGFiJzogcmV0dXJuIHEoJy53b3Jrc3BhY2Utc3BsaXQubW9kLXJvb3QgLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpID8/IHEoJy53b3Jrc3BhY2UtdGFiLWhlYWRlci1jb250YWluZXInKTtcbiAgICAgIGNhc2UgJ3JpYmJvbic6IHJldHVybiBxKCcud29ya3NwYWNlLXJpYmJvbi5tb2QtbGVmdCcpO1xuICAgICAgY2FzZSAnc3RhdHVzYmFyJzogcmV0dXJuIHEoJy5zdGF0dXMtYmFyJyk7XG4gICAgICBjYXNlICdoZWFkZXInOiByZXR1cm4gcSgnLndvcmtzcGFjZS1zcGxpdC5tb2Qtcm9vdCAud29ya3NwYWNlLXRhYi1oZWFkZXItY29udGFpbmVyJykgPz8gcSgnLndvcmtzcGFjZS10YWItaGVhZGVyLWNvbnRhaW5lcicpO1xuICAgICAgZGVmYXVsdDogcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclpvbmUoKTogdm9pZCB7XG4gICAgdGhpcy56b25lID0gbnVsbDtcbiAgICBmb3IgKGNvbnN0IGVsIG9mIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5iei1ob21lLWRyb3AtdGFyZ2V0JykpIHtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2J6LWhvbWUtZHJvcC10YXJnZXQnKTtcbiAgICB9XG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5iei1ob21lLWRyb3AtaGludCcpIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoaGludCkge1xuICAgICAgaGludC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgICAgaGludC5zdHlsZS5vcGFjaXR5ID0gJzAnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2hvd0dob3N0KHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmdob3N0KSB7XG4gICAgICBjb25zdCBnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBnLmNsYXNzTmFtZSA9ICdiei1ob21lLWRyYWctZ2hvc3QnO1xuICAgICAgY29uc3QgaWMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBpYy5jbGFzc05hbWUgPSAnYnotaG9tZS1kcmFnLWdob3N0LWljJztcbiAgICAgIHNldEljb24oaWMsICdsYXlvdXQtZ3JpZCcpO1xuICAgICAgY29uc3QgdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHQuY2xhc3NOYW1lID0gJ2J6LWhvbWUtZHJhZy1naG9zdC10aXRsZSc7XG4gICAgICB0LnRleHRDb250ZW50ID0gJ+WFpeWPoyc7XG4gICAgICBnLmFwcGVuZChpYywgdCk7XG4gICAgICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGcpO1xuICAgICAgdGhpcy5naG9zdCA9IGc7XG4gICAgfVxuICAgIHRoaXMuZ2hvc3Quc3R5bGUubGVmdCA9IGAke3ggKyAxNH1weGA7XG4gICAgdGhpcy5naG9zdC5zdHlsZS50b3AgPSBgJHt5ICsgMTR9cHhgO1xuICAgIHRoaXMuZ2hvc3Quc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJHaG9zdCgpOiB2b2lkIHtcbiAgICB0aGlzLmdob3N0Py5yZW1vdmUoKTtcbiAgICB0aGlzLmdob3N0ID0gbnVsbDtcbiAgfVxuXG4gIC8qID09PT09PT09PT09PT09PT09PT09IOi/geenuyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4gIHByaXZhdGUgYXN5bmMgbWlncmF0ZShraW5kOiBIb3N0S2luZCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLnBhbmVsLmdldCgpO1xuICAgIGlmICghcm9vdCkgcmV0dXJuO1xuICAgIGNvbnN0IG9sZExlYWYgPSB0aGlzLmhvc3RMZWFmKHJvb3QpO1xuICAgIHN3aXRjaCAoa2luZCkge1xuICAgICAgY2FzZSAnbGVmdCc6XG4gICAgICBjYXNlICdyaWdodCc6XG4gICAgICAgIGF3YWl0IHRoaXMub3BlblNpZGUoa2luZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAndGFiJzpcbiAgICAgICAgYXdhaXQgdGhpcy5vcGVuVGFiKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnYm90dG9tJzpcbiAgICAgICAgdGhpcy5tb3VudEJvdHRvbSgpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2lzbGFuZCc6XG4gICAgICAgIHRoaXMubW91bnRJc2xhbmQoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdlZGdlLWxlZnQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgnbGVmdCcpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2VkZ2UtcmlnaHQnOlxuICAgICAgICB0aGlzLm1vdW50RWRnZSgncmlnaHQnKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdyaWJib24nOlxuICAgICAgICB0aGlzLm1vdW50UmliYm9uRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdzdGF0dXNiYXInOlxuICAgICAgICB0aGlzLm1vdW50U3RhdHVzYmFyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdoZWFkZXInOlxuICAgICAgICB0aGlzLm1vdW50SGVhZGVyRW50cnkoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB0aGlzLnNob3dGbG9hdCgpO1xuICAgIH1cbiAgICAvLyDlhoXlrrnlt7Lnu4/mjILliLDmlrDlrr/kuLvlkI7lho3lhbPml6fnmoTljp/nlJ/pobXvvJpvbkNsb3NlIOmHjCBjb250YWlucyhyb290KSDkuLrlgYfvvIxcbiAgICAvLyDkuI3kvJrmiorliJrmkKzotbDnmoTpnaLmnb/lj4jmlLblm57lr4TlrZjmir3lsYnjgIJcbiAgICBjb25zdCBub3dMZWFmID0gdGhpcy5ob3N0TGVhZihyb290KTtcbiAgICBpZiAob2xkTGVhZiAmJiBvbGRMZWFmICE9PSBub3dMZWFmKSBvbGRMZWFmLmRldGFjaCgpO1xuICB9XG5cbiAgLyogPT09PT09PT09PT09PT09PT09PT0g5oyB5LmF5YyWID09PT09PT09PT09PT09PT09PT09ICovXG5cbiAgcHJpdmF0ZSBwZXJzaXN0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmVUaW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUaW1lcik7XG4gICAgdGhpcy5zYXZlVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnNhdmVUaW1lciA9IG51bGw7XG4gICAgICBjb25zdCBkYXRhOiBIb3N0RGF0YSA9IHsga2luZDogdGhpcy5raW5kLCBmbG9hdDogdGhpcy5mbG9hdFBvcyB9O1xuICAgICAgdGhpcy5wbHVnaW4ucGF0Y2hEYXRhKGRhdGEpO1xuICAgIH0sIDI1MCk7XG4gIH1cblxuICAvKiog5YiHIHRhYiDml7bmiorjgIzlj7PkuIrop5Llm77moIfjgI3ooaXliLDmlrDnmoTmv4DmtLvop4blm74gKi9cbiAgb25BY3RpdmVMZWFmQ2hhbmdlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmtpbmQgPT09ICdoZWFkZXInKSB0aGlzLmluc3RhbGxIZWFkZXJBY3Rpb24oKTtcbiAgfVxuXG4gIC8qKiDmj5Lku7bljbjovb3vvJrmkZjmjonmiYDmnInoh6rnu5jlrr/kuLsgKi9cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgICAgdGhpcy5zYXZlVGltZXIgPSBudWxsO1xuICAgIH1cbiAgICB0aGlzLnJlbW92ZUVzYygpO1xuICAgIHRoaXMuY2xlYXJHaG9zdCgpO1xuICAgIHRoaXMuY2xlYXJab25lKCk7XG4gICAgdGhpcy5jbGVhclBlcmlwaGVyYWwoJ2JvdHRvbScsICdpc2xhbmQnLCAnZWRnZScsICdyaWJib24nLCAnc3RhdHVzYmFyJywgJ2hlYWRlcicpO1xuICAgIHRoaXMuZmxvYXRMYXllcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5mbG9hdExheWVyID0gbnVsbDtcbiAgICB0aGlzLnNoZWxmPy5yZW1vdmUoKTtcbiAgICB0aGlzLnNoZWxmID0gbnVsbDtcbiAgICB0aGlzLnBhbmVsLmRlc3Ryb3koKTtcbiAgfVxufVxuIiwgIi8qKlxuICog6aaW6aG155qE5Y6f55Sf6KeG5Zu+77yI5L6n5qCP6aG1IC8g5qCH562+6aG15a6/5Li755qE6L295L2T77yJ44CCXG4gKiDop4blm77mnKzouqvkuI3muLLmn5PlhoXlrrnvvJrlhoXlrrnmoLnvvIguYnotaG9tZS1ob3N077yJ55Sx5a6/5Li7566h55CG5Zmo5pCs6L+b5p2l77yM6KeG5Zu+5Y+q5o+Q5L6b5a655Zmo44CCXG4gKi9cbmltcG9ydCB7IEl0ZW1WaWV3LCBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBIb3N0TWFuYWdlciB9IGZyb20gJy4vaG9zdCc7XG5cbmV4cG9ydCBjb25zdCBIT01FX1ZJRVdfVFlQRSA9ICdiei1ob21lLXZpZXcnO1xuXG5leHBvcnQgY2xhc3MgSG9tZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgbWFuYWdlcjogSG9zdE1hbmFnZXI7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgbWFuYWdlcjogSG9zdE1hbmFnZXIpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgICB0aGlzLm1hbmFnZXIgPSBtYW5hZ2VyO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gSE9NRV9WSUVXX1RZUEU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAn6aaW6aG1JztcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xheW91dC1ncmlkJztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS12aWV3LWNvbnRlbnQnKTtcbiAgICB0aGlzLm1hbmFnZXIuYXR0YWNoVG9WaWV3KHRoaXMpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1hbmFnZXIuZGV0YWNoRnJvbVZpZXcodGhpcyk7XG4gIH1cbn1cbiIsICIvKipcbiAqIOiuvue9rumhte+8mueuoeeQhuWFpeWPo++8iOaYvumakO+8ieS4juaJq+aPj+OAglxuICog5b2i5oCB5YiH5o2i5LiN55So6K6+572u6aG14oCU4oCU5ouW5Yqo5qiq5p2g5bCx5piv5Li76Lev5b6E77yM5ZG95Luk6Z2i5p2/5Y+m5pyJ55u06L6+6aG544CCXG4gKi9cbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSBCekhvbWVQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB7IENPTVBBTklPTlMgfSBmcm9tICcuL2NvbXBhbmlvbnMnO1xuXG5leHBvcnQgY2xhc3MgQnpIb21lU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBwcml2YXRlIHBsdWdpbjogQnpIb21lUGx1Z2luO1xuXG4gIGNvbnN0cnVjdG9yKHBsdWdpbjogQnpIb21lUGx1Z2luKSB7XG4gICAgc3VwZXIocGx1Z2luLmFwcCwgcGx1Z2luKTtcbiAgICB0aGlzLnBsdWdpbiA9IHBsdWdpbjtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuICAgIGNvbnRhaW5lckVsLmFkZENsYXNzKCdiei1ob21lLXNldHRpbmdzJyk7XG5cbiAgICBjb250YWluZXJFbC5jcmVhdGVFbCgnaDInLCB7IHRleHQ6ICflhaXlj6MnIH0pO1xuICAgIGNvbnRhaW5lckVsLmNyZWF0ZUVsKCdwJywge1xuICAgICAgdGV4dDogJ+WGhee9ruOAjOivu+S5piAvIOWkjeS5oCAvIOiusOi0puacrOOAjeS4ieS4qumFjeWll+aPkuS7tuWFpeWPo++8iOayoeijheaXtueCueS4gOS4i+WwseiDveijhe+8ie+8mydcbiAgICAgICAgKyAn5YW25L2Z5YWl5Y+j5p2l6Ieq5bey6KOF5o+S5Lu255qE44CM5omT5byA44CN57G75ZG95Luk77yM5Lul5Y+K5Yir55qE5o+S5Lu255SoIHdpbmRvdy5iekhvbWUucmVnaXN0ZXIoLi4uKSDkuLvliqjms6jlhoznmoTpobnjgIInXG4gICAgICAgICsgJ+WFs+aOieeahOWFpeWPo+S4jeS8muWHuueOsOWcqOmdouadv+mHjOOAgicsXG4gICAgICBjbHM6ICdiei1ob21lLXNldHRpbmdzLWRlc2MnLFxuICAgIH0pO1xuXG4gICAgbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG4gICAgICAuc2V0TmFtZSgn6YeN5paw5omr5o+PJylcbiAgICAgIC5zZXREZXNjKCflj5HnjrDmlrDoo4XnmoTmj5Lku7blkI7ngrnkuIDkuIvvvJvpnaLmnb/ph4znmoTlhaXlj6PkvJrlkIzmraXliLfmlrDjgIInKVxuICAgICAgLmFkZEJ1dHRvbigoYnRuKSA9PlxuICAgICAgICBidG4uc2V0QnV0dG9uVGV4dCgn5omr5o+PJykuc2V0Q3RhKCkub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgY29uc3QgbiA9IHRoaXMucGx1Z2luLnJlZ2lzdHJ5LmRpc2NvdmVyKHRoaXMuYXBwLCBuZXcgU2V0KENPTVBBTklPTlMubWFwKChzcGVjKSA9PiBzcGVjLmNvbW1hbmQpKSk7XG4gICAgICAgICAgdGhpcy5wbHVnaW4ucGFuZWwucmVuZGVyKCk7XG4gICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgYnRuLnNldEJ1dHRvblRleHQobiA+IDAgPyBg5paw5aKeICR7bn0g5LiqYCA6ICfmsqHmnInmlrDlop4nKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuXG4gICAgY29uc3QgYWxsID0gdGhpcy5wbHVnaW4ucmVnaXN0cnkuYWxsKCk7XG4gICAgaWYgKCFhbGwubGVuZ3RoKSB7XG4gICAgICBjb250YWluZXJFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ+i/mOayoeacieWPkeeOsOS7u+S9leWFpeWPo+OAgicsIGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtZGVzYycgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgbGlzdCA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtc2V0dGluZ3MtbGlzdCcgfSk7XG4gICAgZm9yIChjb25zdCBlIG9mIGFsbC5zb3J0KChhLCBiKSA9PiBhLm5hbWUubG9jYWxlQ29tcGFyZShiLm5hbWUsICd6aC1IYW5zLUNOJykpKSB7XG4gICAgICBjb25zdCBidWlsdGluID0gQ09NUEFOSU9OUy5zb21lKChzcGVjKSA9PiBzcGVjLmlkID09PSBlLmlkKTtcbiAgICAgIGNvbnN0IGRlc2MgPSBidWlsdGluID8gYCR7ZS5kZXNjIHx8IGUuaWR977yI5YaF572u6YWN5aWX5o+S5Lu277yJYCA6IChlLmRlc2MgfHwgZS5pZCk7XG4gICAgICBjb25zdCByb3cgPSBuZXcgU2V0dGluZyhsaXN0KS5zZXROYW1lKGUubmFtZSkuc2V0RGVzYyhkZXNjKTtcbiAgICAgIHJvdy5hZGRUb2dnbGUoKHQpID0+XG4gICAgICAgIHRcbiAgICAgICAgICAuc2V0VmFsdWUoIXRoaXMucGx1Z2luLnJlZ2lzdHJ5LmlzSGlkZGVuKGUuaWQpKVxuICAgICAgICAgIC5zZXRUb29sdGlwKCflnKjlhaXlj6PpnaLmnb/ph4zmmL7npLonKVxuICAgICAgICAgIC5vbkNoYW5nZSgodikgPT4gdGhpcy5wbHVnaW4uc2V0RW50cnlIaWRkZW4oZS5pZCwgIXYpKSxcbiAgICAgICk7XG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiDlhoXnva7lhaXlj6PvvJrkuInkuKrlt7LkuIrmnrbnmoTphY3lpZfmj5Lku7bvvIhieiByZWFkZXIgLyBieiByZXZpZXcgLyBieiBiaWxs77yJ44CCXG4gKlxuICogSG9tZSDkuI3muLLmn5PlroPku6znmoTku7vkvZXlhoXlrrnvvIzlj6rlgZrkuKTku7bkuovvvJpcbiAqICAxLiDor7vmnKzmnLrnirbmgIHvvIjoo4XmsqHoo4XjgIHlkK/nlKjmsqHlkK/nlKjvvInihpIg5YWl5Y+j6KGM55qE54Gw5YyW5LiO6KGM5bC+54Gw5a2X77ybXG4gKiAgMi4g5rKh6KOF5pe25LiA6ZSu6KOFIOKAlOKAlCDkuI4gYnog5byV5a+86aG15ZCM5LiA5p2h6ZO+6Lev77yaR2l0SHViIOS4u+mAmumBk++8iOWFjSB0YWcg5Yir5ZCN77yJXG4gKiAgICAg4oaSIOeggeS6keWkh+eUqO+8jOWGmSBtYWluLmpzIC8gc3R5bGVzLmNzcyAvIG1hbmlmZXN0Lmpzb27vvIzmnIDlkI7ova/liqDovb3lkK/nlKjjgIJcbiAqXG4gKiDlronoo4Xpk77ot6/ku44gYnog55qEIGNvcmUvcmVhZGVyLWluc3RhbGwg57K+566A6ICM5p2l77yM5Y+q5L+d55WZIEhvbWUg55So5b6X5Yiw55qE6YKj6YOo5YiG44CCXG4gKiDkuInkuKrmj5Lku7bnmoTlt67lvILlhajlnKggQ09NUEFOSU9OUyDnmoTkuInooYzmlbDmja7ph4zvvIzliqDnrKzlm5vkuKrmj5Lku7blj6rliqDkuIDooYzjgIJcbiAqL1xuaW1wb3J0IHsgcmVxdWVzdFVybCB9IGZyb20gJ29ic2lkaWFuJztcblxuLyogPT09PT09PT09PT09PT09PT09PT0g5o+S5Lu25o+P6L+wID09PT09PT09PT09PT09PT09PT09ICovXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uU3BlYyB7XG4gIC8qKiBPYnNpZGlhbiDmj5Lku7YgaWTvvIg9IOekvuWMuuebruW9lemUriA9IOWFtiBtYW5pZmVzdC5pZO+8iSAqL1xuICBpZDogc3RyaW5nO1xuICAvKiog5bGV56S65ZCN77yI5a6J6KOF56qX5Ymv6aKY55So77yJICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIOmmlumhteWFpeWPo+WQjSAqL1xuICBlbnRyeU5hbWU6IHN0cmluZztcbiAgLyoqIOWFpeWPo+WJr+mimO+8iOW3suWuieijheaXtuihjOWwvueahOeBsOWtl++8iSAqL1xuICBkZXNjOiBzdHJpbmc7XG4gIC8qKiBsdWNpZGUg5Zu+5qCH5ZCNICovXG4gIGljb246IHN0cmluZztcbiAgLyoqIOWvueaWueaPkuS7tueahOS4u+mdouadv+WRveS7pCAqL1xuICBjb21tYW5kOiBzdHJpbmc7XG4gIC8qKiDmupDnoIHku5PlupPvvIjkuI4gYnog55qEIFJFUE9fU0xVRyDkuI3mmK/lkIzkuIDkuKrvvIkgKi9cbiAgcmVwb1NsdWc6IHN0cmluZztcbiAgLyoqIOeggeS6kemVnOWDj++8iOWkh+eUqOmAmumBk++8iSAqL1xuICBnaXRlZVNsdWc6IHN0cmluZztcbn1cblxuLyoqIOmhuuW6j+acieWQq+S5ie+8mnJlYWRlciDihpIgcmV2aWV3IOacieecn+WunuS+nei1lu+8iOWkjeS5oOeahOWNoeadpeiHqumYheivu+eahOWIkue6v++8ie+8jGJpbGwg54us56uL5o6S5pyA5ZCOICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OUzogcmVhZG9ubHkgQ29tcGFuaW9uU3BlY1tdID0gW1xuICB7XG4gICAgaWQ6ICdiei1yZWFkZXInLFxuICAgIG5hbWU6ICdieiByZWFkZXInLFxuICAgIGVudHJ5TmFtZTogJ+ivu+S5picsXG4gICAgZGVzYzogJ0VQVUIgLyBQREYgwrcg5YiS57q/IMK3IOWQrOS5picsXG4gICAgaWNvbjogJ2Jvb2stb3Blbi10ZXh0JyxcbiAgICBjb21tYW5kOiAnYnotcmVhZGVyOm9wZW4nLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotcmVhZGVyJyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LXJlYWRlcicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2J6LXJldmlldycsXG4gICAgbmFtZTogJ2J6IHJldmlldycsXG4gICAgZW50cnlOYW1lOiAn5aSN5LmgJyxcbiAgICBkZXNjOiAn5Yiw5pyf5Y2h54mH6Zif5YiXJyxcbiAgICBpY29uOiAncmVwZWF0LTInLFxuICAgIGNvbW1hbmQ6ICdiei1yZXZpZXc6cmV2aWV3LW9wZW4nLFxuICAgIHJlcG9TbHVnOiAneWVzaGltZWkvYnotcmV2aWV3JyxcbiAgICBnaXRlZVNsdWc6ICdudGJsL2J6LXJldmlldycsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2J6LWJpbGwnLFxuICAgIG5hbWU6ICdieiBiaWxsJyxcbiAgICBlbnRyeU5hbWU6ICforrDotKbmnKwnLFxuICAgIGRlc2M6ICfmlLbmlK8gwrcg5YiG57G7IMK3IOWIhuaekCcsXG4gICAgaWNvbjogJ3dhbGxldCcsXG4gICAgY29tbWFuZDogJ2J6LWJpbGw6b3Blbi1ob21lJyxcbiAgICByZXBvU2x1ZzogJ3llc2hpbWVpL2J6LWJpbGwnLFxuICAgIGdpdGVlU2x1ZzogJ250YmwvYnotYmlsbCcsXG4gIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gY29tcGFuaW9uT2YoaWQ6IHN0cmluZyk6IENvbXBhbmlvblNwZWMgfCBudWxsIHtcbiAgcmV0dXJuIENPTVBBTklPTlMuZmluZCgoc3BlYykgPT4gc3BlYy5pZCA9PT0gaWQpID8/IG51bGw7XG59XG5cbi8qKiDkuInkuKrlhoXnva7lhaXlj6PnmoTlm77moIfoibLvvIjkuI4gYnog6aaW6aG1IERPTUFJTl9ET1Qg5ZCM5YC877yJICovXG5leHBvcnQgY29uc3QgQ09NUEFOSU9OX0NPTE9SOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAnYnotcmVhZGVyJzogJyM4YTZhM2EnLFxuICAnYnotcmV2aWV3JzogJyM3YzVjZDYnLFxuICAnYnotYmlsbCc6ICcjNWY3ZjU3Jyxcbn07XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOWwj+W3peWFtyA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5mdW5jdGlvbiB3aXRoVGltZW91dDxUPihwOiBQcm9taXNlPFQ+LCBtczogbnVtYmVyLCBsYWJlbDogc3RyaW5nKTogUHJvbWlzZTxUPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHJlamVjdChuZXcgRXJyb3IoYOivt+axgui2heaXtu+8iCR7bGFiZWx977yMJHttc31tc++8iWApKSwgbXMpO1xuICAgIHAudGhlbihcbiAgICAgICh2KSA9PiB7IGNsZWFyVGltZW91dCh0aW1lcik7IHJlc29sdmUodik7IH0sXG4gICAgICAoZSkgPT4geyBjbGVhclRpbWVvdXQodGltZXIpOyByZWplY3QoZSk7IH0sXG4gICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZVZlcnNpb24odmVyc2lvbjogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyh2ZXJzaW9uIHx8ICcnKS50cmltKCkucmVwbGFjZSgvXlt2Vl0vLCAnJyk7XG59XG5cbmZ1bmN0aW9uIGNvbXBhcmVWZXJzaW9ucyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gIGNvbnN0IHBhID0gbm9ybWFsaXplVmVyc2lvbihhKS5zcGxpdCgnLicpO1xuICBjb25zdCBwYiA9IG5vcm1hbGl6ZVZlcnNpb24oYikuc3BsaXQoJy4nKTtcbiAgY29uc3QgbiA9IE1hdGgubWF4KHBhLmxlbmd0aCwgcGIubGVuZ3RoKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHtcbiAgICBjb25zdCB4ID0gcGFyc2VJbnQocGFbaV0gfHwgJzAnLCAxMCkgfHwgMDtcbiAgICBjb25zdCB5ID0gcGFyc2VJbnQocGJbaV0gfHwgJzAnLCAxMCkgfHwgMDtcbiAgICBpZiAoeCAhPT0geSkgcmV0dXJuIHggPiB5ID8gMSA6IC0xO1xuICB9XG4gIHJldHVybiAwO1xufVxuXG5mdW5jdGlvbiBtZXNzYWdlT2YoZTogdW5rbm93bik6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSB8fCAnJyk7XG4gIHJldHVybiBtLmxlbmd0aCA+IDE2MCA/IGAke20uc2xpY2UoMCwgMTYwKX3igKZgIDogbTtcbn1cblxuZnVuY3Rpb24gdHJpbVNsYXNoZXMocDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIFN0cmluZyhwIHx8ICcnKS5yZXBsYWNlKC9eW1xcXFwvXSt8W1xcXFwvXSskL2csICcnKTtcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0gYXBwIOW9oueKtiA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG5pbnRlcmZhY2UgQWRhcHRlckxpa2Uge1xuICByZWFkPzogKHA6IHN0cmluZykgPT4gUHJvbWlzZTxzdHJpbmc+O1xuICB3cml0ZT86IChwOiBzdHJpbmcsIGQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPjtcbiAgbWtkaXI/OiAocDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICByZW5hbWU/OiAoYTogc3RyaW5nLCBiOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIHJlbW92ZT86IChwOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIGV4aXN0cz86IChwOiBzdHJpbmcpID0+IFByb21pc2U8Ym9vbGVhbj47XG59XG5cbmludGVyZmFjZSBNYW5pZmVzdFJlY29yZCB7XG4gIGRpcj86IHN0cmluZztcbiAgdmVyc2lvbj86IHN0cmluZztcbn1cblxuaW50ZXJmYWNlIFBsdWdpbnNMaWtlIHtcbiAgbWFuaWZlc3RzPzogUmVjb3JkPHN0cmluZywgTWFuaWZlc3RSZWNvcmQ+O1xuICBlbmFibGVkUGx1Z2lucz86IFNldDxzdHJpbmc+IHwgc3RyaW5nW107XG4gIHBsdWdpbnM/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgbG9hZE1hbmlmZXN0cz86ICgpID0+IFByb21pc2U8dm9pZD4gfCB2b2lkO1xuICBlbmFibGVQbHVnaW5BbmRTYXZlPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD47XG4gIGVuYWJsZVBsdWdpbj86IChpZDogc3RyaW5nKSA9PiBQcm9taXNlPHZvaWQ+O1xuICBzYXZlQ29uZmlnPzogKCkgPT4gUHJvbWlzZTx2b2lkPiB8IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGFkYXB0ZXJPZihhcHA6IHVua25vd24pOiBBZGFwdGVyTGlrZSB8IG51bGwge1xuICByZXR1cm4gKGFwcCBhcyB7IHZhdWx0PzogeyBhZGFwdGVyPzogQWRhcHRlckxpa2UgfSB9KT8udmF1bHQ/LmFkYXB0ZXIgPz8gbnVsbDtcbn1cblxuZnVuY3Rpb24gcGx1Z2luc09mKGFwcDogdW5rbm93bik6IFBsdWdpbnNMaWtlIHwgbnVsbCB7XG4gIHJldHVybiAoYXBwIGFzIHsgcGx1Z2lucz86IFBsdWdpbnNMaWtlIH0pPy5wbHVnaW5zID8/IG51bGw7XG59XG5cbmZ1bmN0aW9uIGNvbmZpZ0Rpck9mKGFwcDogdW5rbm93bik6IHN0cmluZyB7XG4gIGNvbnN0IHJhdyA9IFN0cmluZygoYXBwIGFzIHsgdmF1bHQ/OiB7IGNvbmZpZ0Rpcj86IHN0cmluZyB9IH0pPy52YXVsdD8uY29uZmlnRGlyIHx8ICcub2JzaWRpYW4nKTtcbiAgcmV0dXJuIHRyaW1TbGFzaGVzKHJhdykgfHwgJy5vYnNpZGlhbic7XG59XG5cbi8qID09PT09PT09PT09PT09PT09PT09IOeKtuaAgeivu+WPliA9PT09PT09PT09PT09PT09PT09PSAqL1xuXG4vKiogdmF1bHQg6YeM5LiA5Liq6YWN5aWX5o+S5Lu255qE6JC95L2N54q25oCBICovXG5leHBvcnQgaW50ZXJmYWNlIENvbXBhbmlvblN0YXRlIHtcbiAgaWQ6IHN0cmluZztcbiAgLyoqIHZhdWx0IOebuOWvueaPkuS7tuebruW9le+8iE9ic2lkaWFuIOiusOW9leeahOecn+WunuebruW9leS8mOWFiO+8iSAqL1xuICBkaXI6IHN0cmluZztcbiAgaW5zdGFsbGVkOiBib29sZWFuO1xuICAvKiog56OB55uY5LiK55qE54mI5pys77yI6K+75LiN5YiwID0g56m65Liy77yJICovXG4gIHZlcnNpb246IHN0cmluZztcbiAgZW5hYmxlZDogYm9vbGVhbjtcbiAgLyoqIOebruW9leWcqOOAgeS9hiBtYW5pZmVzdC5qc29uIOivu+S4jeWHui/kuI3mmK/ov5nkuKrmj5Lku7bvvIjljYroo4XmiJblnY/kuobvvIzlu7rorq7ph43oo4XvvIkgKi9cbiAgYnJva2VuOiBib29sZWFuO1xufVxuXG4vKiog5o+S5Lu255qE55uu5b2V77yIdmF1bHQg55u45a+577yJ77yaT2JzaWRpYW4g5riF5Y2V6K6w5b2V55qE6Lev5b6E5LyY5YWI77yM5YW25qyh5qCH5YeG5L2N572uICovXG5leHBvcnQgZnVuY3Rpb24gcGx1Z2luRGlyT2YoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgY29uc3QgZnJvbU1hbmlmZXN0cyA9IHRyaW1TbGFzaGVzKFN0cmluZyhwbHVnaW5zT2YoYXBwKT8ubWFuaWZlc3RzPy5bc3BlYy5pZF0/LmRpciB8fCAnJykpO1xuICBpZiAoZnJvbU1hbmlmZXN0cykgcmV0dXJuIGZyb21NYW5pZmVzdHM7XG4gIHJldHVybiBgJHtjb25maWdEaXJPZihhcHApfS9wbHVnaW5zLyR7c3BlYy5pZH1gO1xufVxuXG4vKiogT2JzaWRpYW4g5piv5ZCm5ZCv55So5LqG6L+Z5Liq5o+S5Lu277yI5YaF6YOoIEFQSe+8m+aLv+S4jeWIsOaMieOAjOayoeWQr+eUqOOAjeeul++8iSAqL1xuZnVuY3Rpb24gaXNQbHVnaW5FbmFibGVkKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IGJvb2xlYW4ge1xuICBjb25zdCBwbHVnaW5zID0gcGx1Z2luc09mKGFwcCk7XG4gIGlmICghcGx1Z2lucykgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBlbmFibGVkID0gcGx1Z2lucy5lbmFibGVkUGx1Z2lucztcbiAgaWYgKGVuYWJsZWQgJiYgdHlwZW9mIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5oYXMgPT09ICdmdW5jdGlvbicpIHtcbiAgICByZXR1cm4gKGVuYWJsZWQgYXMgU2V0PHN0cmluZz4pLmhhcyhzcGVjLmlkKTtcbiAgfVxuICBpZiAoQXJyYXkuaXNBcnJheShlbmFibGVkKSkgcmV0dXJuIGVuYWJsZWQuaW5jbHVkZXMoc3BlYy5pZCk7XG4gIHJldHVybiAhIXBsdWdpbnMucGx1Z2lucz8uW3NwZWMuaWRdO1xufVxuXG4vKipcbiAqIOivu+acrOacuueKtuaAge+8iOWPquivu+ejgeebmCArIOWGheWtmOa4heWNle+8jOS4jeiBlOe9ke+8ieOAglxuICog56OB55uY5piv5ZSv5LiA55yf5YC877ya5YaF5a2Y5riF5Y2V5Y+v6IO955WZ552A44CM55uu5b2V5bey6KKr5Yig5o6J44CN55qE5pen6K6w5b2V44CCXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkQ29tcGFuaW9uU3RhdGUoYXBwOiB1bmtub3duLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25TdGF0ZT4ge1xuICBjb25zdCByZWNvcmQgPSBwbHVnaW5zT2YoYXBwKT8ubWFuaWZlc3RzPy5bc3BlYy5pZF07XG4gIGNvbnN0IGRpciA9IHBsdWdpbkRpck9mKGFwcCwgc3BlYyk7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcblxuICBsZXQgaW5zdGFsbGVkID0gISFyZWNvcmQ7XG4gIGxldCB2ZXJzaW9uID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcocmVjb3JkPy52ZXJzaW9uIHx8ICcnKSk7XG4gIGxldCBmaWxlT2sgPSBmYWxzZTtcblxuICBpZiAoYWRhcHRlcj8ucmVhZCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByYXcgPSBhd2FpdCBhZGFwdGVyLnJlYWQoYCR7ZGlyfS9tYW5pZmVzdC5qc29uYCk7XG4gICAgICBjb25zdCBqc29uID0gSlNPTi5wYXJzZShyYXcpIGFzIHsgaWQ/OiBzdHJpbmc7IHZlcnNpb24/OiBzdHJpbmcgfTtcbiAgICAgIGlmIChqc29uICYmIGpzb24uaWQgPT09IHNwZWMuaWQpIHtcbiAgICAgICAgZmlsZU9rID0gdHJ1ZTtcbiAgICAgICAgaW5zdGFsbGVkID0gdHJ1ZTtcbiAgICAgICAgY29uc3QgdiA9IG5vcm1hbGl6ZVZlcnNpb24oU3RyaW5nKGpzb24udmVyc2lvbiB8fCAnJykpO1xuICAgICAgICBpZiAodikgdmVyc2lvbiA9IHY7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvKiDmnKrlronoo4UgLyDmlofku7blnY/kuobvvJrnlLEgYnJva2VuIOWIpOaNruWFnCAqL1xuICAgIH1cbiAgfVxuXG4gIC8vIG51bGwgPSDmsqHmn6XmiJDvvIhhZGFwdGVyIOacquWwsee7qiAvIOaKm+mUme+8ie+8muS4jeaLv+Wug+imhuebluWGheWtmOa4heWNleeahOWIpOaWrVxuICBsZXQgZGlyRXhpc3RzOiBib29sZWFuIHwgbnVsbCA9IG51bGw7XG4gIGlmICghZmlsZU9rICYmIGFkYXB0ZXI/LmV4aXN0cykge1xuICAgIHRyeSB7XG4gICAgICBkaXJFeGlzdHMgPSBhd2FpdCBhZGFwdGVyLmV4aXN0cyhkaXIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgZGlyRXhpc3RzID0gbnVsbDtcbiAgICB9XG4gIH1cbiAgaWYgKGRpckV4aXN0cyAhPT0gbnVsbCkgaW5zdGFsbGVkID0gZmlsZU9rIHx8IGRpckV4aXN0cztcblxuICByZXR1cm4ge1xuICAgIGlkOiBzcGVjLmlkLFxuICAgIGRpcixcbiAgICBpbnN0YWxsZWQsXG4gICAgdmVyc2lvbixcbiAgICBlbmFibGVkOiBpc1BsdWdpbkVuYWJsZWQoYXBwLCBzcGVjKSxcbiAgICBicm9rZW46ICFmaWxlT2sgJiYgaW5zdGFsbGVkICYmICFyZWNvcmQsXG4gIH07XG59XG5cbi8qKiDoo4Xlpb3kuJTlj6/nlKjvvIjmnKroo4UgLyDljYroo4Xpg73kuI3nrpfvvIkgKi9cbmV4cG9ydCBmdW5jdGlvbiBpc0NvbXBhbmlvbkhlYWx0aHkoc3RhdGU6IENvbXBhbmlvblN0YXRlKTogYm9vbGVhbiB7XG4gIHJldHVybiBzdGF0ZS5pbnN0YWxsZWQgJiYgIXN0YXRlLmJyb2tlbjtcbn1cblxuLyoqIOWFpeWPo+ihjOWwvueahOeBsOWtl++8iOacquijheaXtuaPkOekuuWuieijhe+8m+W3suijheacquWQr+eUqOaXtuaPkOekuuWQr+eUqO+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvbkJhZGdlKHN0YXRlOiBDb21wYW5pb25TdGF0ZSB8IG51bGwgfCB1bmRlZmluZWQsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBzdHJpbmcge1xuICBpZiAoIXN0YXRlKSByZXR1cm4gc3BlYy5kZXNjO1xuICBpZiAoIWlzQ29tcGFuaW9uSGVhbHRoeShzdGF0ZSkpIHJldHVybiAn5pyq5a6J6KOFIMK3IOeCueWHu+WuieijhSc7XG4gIGlmICghc3RhdGUuZW5hYmxlZCkgcmV0dXJuICflt7Llronoo4Ugwrcg54K55Ye75ZCv55SoJztcbiAgcmV0dXJuIHNwZWMuZGVzYztcbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5pyA5paw54mI77yIR2l0SHViIOS4uyDihpIg56CB5LqR5aSH77yJID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBDb21wYW5pb25SZWxlYXNlIHtcbiAgdmVyc2lvbjogc3RyaW5nO1xuICBtYW5pZmVzdFRleHQ6IHN0cmluZztcbiAgdGFnOiBzdHJpbmc7XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5jb25zdCBNQU5JRkVTVF9USU1FT1VUX01TID0gODAwMDtcbmNvbnN0IE1BSU5fVElNRU9VVF9NUyA9IDYwMDAwO1xuY29uc3QgU1RZTEVTX1RJTUVPVVRfTVMgPSAzMDAwMDtcblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hUZXh0KHVybDogc3RyaW5nLCB0aW1lb3V0TXM6IG51bWJlciwgbGFiZWw6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IHdvcmsgPSByZXF1ZXN0VXJsKHsgdXJsLCBtZXRob2Q6ICdHRVQnLCB0aHJvdzogZmFsc2UgfSkudGhlbigocikgPT4ge1xuICAgIGNvbnN0IHN0YXR1cyA9IE51bWJlcigociBhcyB7IHN0YXR1cz86IG51bWJlciB9KT8uc3RhdHVzKSB8fCAwO1xuICAgIGlmIChzdGF0dXMgPCAyMDAgfHwgc3RhdHVzID49IDMwMCkgdGhyb3cgbmV3IEVycm9yKGBIVFRQICR7c3RhdHVzfWApO1xuICAgIHJldHVybiBTdHJpbmcoKHIgYXMgeyB0ZXh0Pzogc3RyaW5nIH0pPy50ZXh0IHx8ICcnKTtcbiAgfSk7XG4gIHJldHVybiB3aXRoVGltZW91dCh3b3JrLCB0aW1lb3V0TXMsIGxhYmVsKTtcbn1cblxuZnVuY3Rpb24gcGFyc2VNYW5pZmVzdCh0ZXh0OiBzdHJpbmcsIGNoYW5uZWw6IHN0cmluZywgc3BlYzogQ29tcGFuaW9uU3BlYyk6IHsgdmVyc2lvbjogc3RyaW5nIH0ge1xuICBsZXQganNvbjogdW5rbm93bjtcbiAgdHJ5IHtcbiAgICBqc29uID0gSlNPTi5wYXJzZSh0ZXh0KTtcbiAgfSBjYXRjaCB7XG4gICAgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOi/lOWbnueahOS4jeaYryBtYW5pZmVzdC5qc29u77yI5Y+v6IO96KKr5Luj55CG5oiW6ZWc5YOP5pS55YaZ77yJYCk7XG4gIH1cbiAgY29uc3Qgb2JqID0ganNvbiBhcyB7IGlkPzogc3RyaW5nOyB2ZXJzaW9uPzogc3RyaW5nIH07XG4gIGlmICghb2JqIHx8IG9iai5pZCAhPT0gc3BlYy5pZCkgdGhyb3cgbmV3IEVycm9yKGAke2NoYW5uZWx9IOeahOa4heWNlSBpZCDkuI3mmK8gJHtzcGVjLmlkfWApO1xuICBjb25zdCB2ZXJzaW9uID0gbm9ybWFsaXplVmVyc2lvbihTdHJpbmcob2JqLnZlcnNpb24gfHwgJycpKTtcbiAgaWYgKCF2ZXJzaW9uKSB0aHJvdyBuZXcgRXJyb3IoYCR7Y2hhbm5lbH0g55qE5riF5Y2V5rKh5pyJ54mI5pys5Y+3YCk7XG4gIHJldHVybiB7IHZlcnNpb24gfTtcbn1cblxuZnVuY3Rpb24gZ2l0aHViTGF0ZXN0T2Yoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRodWIuY29tLyR7c3BlYy5yZXBvU2x1Z30vcmVsZWFzZXMvbGF0ZXN0L2Rvd25sb2FkYDtcbn1cblxuZnVuY3Rpb24gZ2l0ZWVCYXNlT2Yoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRlZS5jb20vJHtzcGVjLmdpdGVlU2x1Z31gO1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdEZyb21HaXRodWIoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICBjb25zdCB0ZXh0ID0gYXdhaXQgZmV0Y2hUZXh0KGAke2dpdGh1YkxhdGVzdE9mKHNwZWMpfS9tYW5pZmVzdC5qc29uYCwgTUFOSUZFU1RfVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSDmnIDmlrDniYjmuIXljZVgKTtcbiAgY29uc3QgeyB2ZXJzaW9uIH0gPSBwYXJzZU1hbmlmZXN0KHRleHQsICdHaXRIdWInLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWc6IHZlcnNpb24sIHZpYTogJ2dpdGh1YicgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMYXRlc3RGcm9tR2l0ZWUoc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Q29tcGFuaW9uUmVsZWFzZT4ge1xuICBsZXQgdGFnID0gJyc7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gYXdhaXQgZmV0Y2hUZXh0KFxuICAgICAgYGh0dHBzOi8vZ2l0ZWUuY29tL2FwaS92NS9yZXBvcy8ke3NwZWMuZ2l0ZWVTbHVnfS9yZWxlYXNlcy9sYXRlc3RgLFxuICAgICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICAgIGAke3NwZWMubmFtZX0g5pyA5paw54mI77yI56CB5LqRIEFQSe+8iWAsXG4gICAgKTtcbiAgICB0YWcgPSBTdHJpbmcoKEpTT04ucGFyc2UocmF3KSBhcyB7IHRhZ19uYW1lPzogc3RyaW5nIH0pPy50YWdfbmFtZSB8fCAnJyk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIEFQSSDpmZDmtYEgLyDlpLHotKXvvJrkuIvpnaLnlKggcmF3IG1hc3RlciDlhZzlupUgKi9cbiAgfVxuICBpZiAodGFnKSB7XG4gICAgY29uc3QgdGV4dCA9IGF3YWl0IGZldGNoVGV4dChcbiAgICAgIGAke2dpdGVlQmFzZU9mKHNwZWMpfS9yZWxlYXNlcy9kb3dubG9hZC8ke2VuY29kZVVSSUNvbXBvbmVudCh0YWcpfS9tYW5pZmVzdC5qc29uYCxcbiAgICAgIE1BTklGRVNUX1RJTUVPVVRfTVMsXG4gICAgICBgJHtzcGVjLm5hbWV9IOa4heWNle+8iOeggeS6kSBSZWxlYXNl77yJYCxcbiAgICApO1xuICAgIGNvbnN0IHsgdmVyc2lvbiB9ID0gcGFyc2VNYW5pZmVzdCh0ZXh0LCAn56CB5LqRJywgc3BlYyk7XG4gICAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWcsIHZpYTogJ2dpdGVlJyB9O1xuICB9XG4gIGNvbnN0IHRleHQgPSBhd2FpdCBmZXRjaFRleHQoXG4gICAgYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3Jhdy9tYXN0ZXIvbWFuaWZlc3QuanNvbmAsXG4gICAgTUFOSUZFU1RfVElNRU9VVF9NUyxcbiAgICBgJHtzcGVjLm5hbWV9IOa4heWNle+8iOeggeS6kSByYXfvvIlgLFxuICApO1xuICBjb25zdCB7IHZlcnNpb24gfSA9IHBhcnNlTWFuaWZlc3QodGV4dCwgJ+eggeS6kSByYXcnLCBzcGVjKTtcbiAgcmV0dXJuIHsgdmVyc2lvbiwgbWFuaWZlc3RUZXh0OiB0ZXh0LCB0YWc6IHZlcnNpb24sIHZpYTogJ2dpdGVlJyB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaExhdGVzdChzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTxDb21wYW5pb25SZWxlYXNlPiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIGF3YWl0IGZldGNoTGF0ZXN0RnJvbUdpdGh1YihzcGVjKTtcbiAgfSBjYXRjaCAoZ2hFcnIpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGZldGNoTGF0ZXN0RnJvbUdpdGVlKHNwZWMpO1xuICAgIH0gY2F0Y2ggKGdlRXJyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYOS4pOadoemAmumBk+mDveaLv+S4jeWIsOacgOaWsOeJiO+8mkdpdEh1YiAke21lc3NhZ2VPZihnaEVycil977yb56CB5LqRICR7bWVzc2FnZU9mKGdlRXJyKX1gKTtcbiAgICB9XG4gIH1cbn1cblxuLyogPT09PT09PT09PT09PT09PT09PT0g5LiL6L29IC8g5YaZ55uYIC8g5ZCv55SoID09PT09PT09PT09PT09PT09PT09ICovXG5cbmludGVyZmFjZSBDb21wYW5pb25Bc3NldHMge1xuICBtYWluSnM6IHN0cmluZztcbiAgc3R5bGVzOiBzdHJpbmc7XG4gIHZpYTogJ2dpdGh1YicgfCAnZ2l0ZWUnO1xufVxuXG5hc3luYyBmdW5jdGlvbiBmZXRjaEFzc2V0c0Zyb20oYmFzZTogc3RyaW5nLCBzcGVjOiBDb21wYW5pb25TcGVjKTogUHJvbWlzZTx7IG1haW5Kczogc3RyaW5nOyBzdHlsZXM6IHN0cmluZyB9PiB7XG4gIGNvbnN0IG1haW5KcyA9IGF3YWl0IGZldGNoVGV4dChgJHtiYXNlfS9tYWluLmpzYCwgTUFJTl9USU1FT1VUX01TLCBgJHtzcGVjLm5hbWV9IG1haW4uanNgKTtcbiAgY29uc3Qgc3R5bGVzID0gYXdhaXQgZmV0Y2hUZXh0KGAke2Jhc2V9L3N0eWxlcy5jc3NgLCBTVFlMRVNfVElNRU9VVF9NUywgYCR7c3BlYy5uYW1lfSBzdHlsZXMuY3NzYCk7XG4gIHJldHVybiB7IG1haW5Kcywgc3R5bGVzIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGRvd25sb2FkQXNzZXRzKHNwZWM6IENvbXBhbmlvblNwZWMsIHRhZzogc3RyaW5nKTogUHJvbWlzZTxDb21wYW5pb25Bc3NldHM+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBhID0gYXdhaXQgZmV0Y2hBc3NldHNGcm9tKGdpdGh1YkxhdGVzdE9mKHNwZWMpLCBzcGVjKTtcbiAgICByZXR1cm4geyAuLi5hLCB2aWE6ICdnaXRodWInIH07XG4gIH0gY2F0Y2ggKGdoRXJyKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGEgPSBhd2FpdCBmZXRjaEFzc2V0c0Zyb20oYCR7Z2l0ZWVCYXNlT2Yoc3BlYyl9L3JlbGVhc2VzL2Rvd25sb2FkLyR7ZW5jb2RlVVJJQ29tcG9uZW50KHRhZyl9YCwgc3BlYyk7XG4gICAgICByZXR1cm4geyAuLi5hLCB2aWE6ICdnaXRlZScgfTtcbiAgICB9IGNhdGNoIChnZUVycikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGDkuKTku7blpZfkuIvovb3lpLHotKXvvJpHaXRIdWIgJHttZXNzYWdlT2YoZ2hFcnIpfe+8m+eggeS6kSAke21lc3NhZ2VPZihnZUVycil9YCk7XG4gICAgfVxuICB9XG59XG5cbmZ1bmN0aW9uIGFzc2VydEFzc2V0KG5hbWU6IHN0cmluZywgdGV4dDogc3RyaW5nLCBtaW5CeXRlczogbnVtYmVyKTogdm9pZCB7XG4gIGlmICghdGV4dCB8fCB0ZXh0Lmxlbmd0aCA8IG1pbkJ5dGVzKSB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0g5YaF5a655LiN5a6M5pW077yIJHt0ZXh0Lmxlbmd0aH0g5a2X6IqC77yJYCk7XG4gIGNvbnN0IGhlYWQgPSB0ZXh0LnNsaWNlKDAsIDIwMCkudG9Mb3dlckNhc2UoKTtcbiAgaWYgKGhlYWQuaW5jbHVkZXMoJzwhZG9jdHlwZSBodG1sJykgfHwgaGVhZC5pbmNsdWRlcygnPGh0bWwnKSkge1xuICAgIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSDmi7/liLDnmoTmmK/nvZHpobXogIzkuI3mmK/mlofku7bvvIjpgJrpgZPooqvliqvmjIHmiJbplZzlg4/phY3plJnvvIlgKTtcbiAgfVxufVxuXG4vKiog6YCQ57qnIG1rZGly77yIT2JzaWRpYW4g55qEIGFkYXB0ZXIubWtkaXIg5LiN5L+d6K+B6YCS5b2S5bu654i257qn77yJICovXG5hc3luYyBmdW5jdGlvbiBlbnN1cmVEaXIoYXBwOiB1bmtub3duLCBkaXI6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBhZGFwdGVyID0gYWRhcHRlck9mKGFwcCk7XG4gIGlmICghYWRhcHRlcj8ubWtkaXIpIHJldHVybjtcbiAgbGV0IGN1ciA9ICcnO1xuICBmb3IgKGNvbnN0IHBhcnQgb2YgZGlyLnNwbGl0KCcvJykuZmlsdGVyKEJvb2xlYW4pKSB7XG4gICAgY3VyID0gY3VyID8gYCR7Y3VyfS8ke3BhcnR9YCA6IHBhcnQ7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGFkYXB0ZXIubWtkaXIoY3VyKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOW3suWtmOWcqCAqL1xuICAgIH1cbiAgfVxufVxuXG4vKiog5YWI6JC9IC5iei10bXAg5YaNIHJlbmFtZSDopobnm5bvvJtyZW5hbWUg5aSx6LSl6YCA5Zue55u05YaZICovXG5hc3luYyBmdW5jdGlvbiB3cml0ZVZhdWx0VGV4dChhcHA6IHVua25vd24sIHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhZGFwdGVyT2YoYXBwKTtcbiAgaWYgKCFhZGFwdGVyPy53cml0ZSkgdGhyb3cgbmV3IEVycm9yKCflvZPliY3njq/looPml6Dms5XlhpnlhaXmj5Lku7bmlofku7bvvIjpnIDopoHlnKjmoYzpnaLnq6/mk43kvZzvvIknKTtcbiAgY29uc3QgdG1wID0gYCR7cGF0aH0uYnotdG1wYDtcbiAgYXdhaXQgYWRhcHRlci53cml0ZSh0bXAsIHRleHQpO1xuICBpZiAoYWRhcHRlci5yZW5hbWUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgYWRhcHRlci5yZW5hbWUodG1wLCBwYXRoKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIOmAgOWbnuebtOWGmSAqL1xuICAgIH1cbiAgfVxuICBhd2FpdCBhZGFwdGVyLndyaXRlKHBhdGgsIHRleHQpO1xuICB0cnkge1xuICAgIGF3YWl0IGFkYXB0ZXIucmVtb3ZlPy4odG1wKTtcbiAgfSBjYXRjaCB7XG4gICAgLyog5bmC562JICovXG4gIH1cbn1cblxuLyoqIOi9r+WKoOi9ve+8mummluasoeWuieijheaXtuWGheWtmOa4heWNlei/mOayoei/meS4quebruW9le+8jOWFiOWIt+aWsOWGjeWQr+eUqCAqL1xuYXN5bmMgZnVuY3Rpb24gZW5hYmxlUGx1Z2luKGFwcDogdW5rbm93biwgc3BlYzogQ29tcGFuaW9uU3BlYyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBwbHVnaW5zID0gcGx1Z2luc09mKGFwcCk7XG4gIGlmICghcGx1Z2lucykgcmV0dXJuIGZhbHNlO1xuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHJldHVybiB0cnVlO1xuICAvLyDlt7LlkK/nlKjkvYblrp7kvovmsqHliqDovb3vvIjphY3nva7lhpnnnYDlvIDjgIHlrp7pmYXmsqHliqDovb3vvInvvJrlhYjlhbPmjonlho3lvIDvvIxlbmFibGVQbHVnaW5BbmRTYXZlIOaJjeS8muecn+atoyBsb2FkXG4gIGlmIChpc1BsdWdpbkVuYWJsZWQoYXBwLCBzcGVjKSkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkaXNhYmxlID0gKHBsdWdpbnMgYXMgeyBkaXNhYmxlUGx1Z2luPzogKGlkOiBzdHJpbmcpID0+IFByb21pc2U8dm9pZD4gfSkuZGlzYWJsZVBsdWdpbjtcbiAgICAgIGlmICh0eXBlb2YgZGlzYWJsZSA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgZGlzYWJsZS5jYWxsKHBsdWdpbnMsIHNwZWMuaWQpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUud2FybihgW2J6LWhvbWVdICR7c3BlYy5uYW1lfSDph43ovb3liY3lhbPpl63lpLHotKXvvIjnu6fnu63lsJ3or5XlkK/nlKjvvIk6YCwgbWVzc2FnZU9mKGUpKTtcbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHBsdWdpbnMubG9hZE1hbmlmZXN0cyA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgcGx1Z2lucy5sb2FkTWFuaWZlc3RzKCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5riF5Y2V5Yi35paw5aSx6LSl77yI57un57ut5bCd6K+V5ZCv55So77yJOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHBsdWdpbnMuZW5hYmxlUGx1Z2luQW5kU2F2ZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgYXdhaXQgcGx1Z2lucy5lbmFibGVQbHVnaW5BbmRTYXZlKHNwZWMuaWQpO1xuICAgIH0gZWxzZSBpZiAodHlwZW9mIHBsdWdpbnMuZW5hYmxlUGx1Z2luID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBhd2FpdCBwbHVnaW5zLmVuYWJsZVBsdWdpbihzcGVjLmlkKTtcbiAgICAgIGF3YWl0IHBsdWdpbnMuc2F2ZUNvbmZpZz8uKCk7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOiHquWKqOWQr+eUqOWksei0pe+8iOW3suijheWlve+8jOmcgOaJi+WKqOWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIC8vIOWGhemDqCBBUEkg55qEIGVuYWJsZSDlj6rmlLnkuoblvIDlhbPjgIHmsqHnnJ/mraPliqDovb3nmoTmg4XlhrXvvIjnnJ/mnLrlrp7mtYvvvInvvJrooaXkuIDmrKEgbG9hZFBsdWdpblxuICBpZiAocGx1Z2lucy5wbHVnaW5zPy5bc3BlYy5pZF0pIHtcbiAgICBhd2FpdCBtYXJrRW5hYmxlZChwbHVnaW5zLCBzcGVjKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuICB0cnkge1xuICAgIGNvbnN0IGxvYWQgPSAocGx1Z2lucyBhcyB7IGxvYWRQbHVnaW4/OiAoaWQ6IHN0cmluZykgPT4gUHJvbWlzZTx2b2lkPiB9KS5sb2FkUGx1Z2luO1xuICAgIGlmICh0eXBlb2YgbG9hZCA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgbG9hZC5jYWxsKHBsdWdpbnMsIHNwZWMuaWQpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS53YXJuKGBbYnotaG9tZV0gJHtzcGVjLm5hbWV9IOWKoOi9veWksei0pe+8iOW3suijheWlve+8jOmcgOaJi+WKqOWQr+eUqO+8iTpgLCBtZXNzYWdlT2YoZSkpO1xuICB9XG4gIGlmIChwbHVnaW5zLnBsdWdpbnM/LltzcGVjLmlkXSkge1xuICAgIGF3YWl0IG1hcmtFbmFibGVkKHBsdWdpbnMsIHNwZWMpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIHJldHVybiBmYWxzZTtcbn1cblxuLyoqIOaKiuaPkuS7tiBpZCDooaXlm57lkK/nlKjpm4blkIjlubbokL3nm5jvvIhsb2FkUGx1Z2luIOWPquWKoOi9veWunuS+i+OAgeS4jeS4gOWumuWGmeW8gOWFs++8iSAqL1xuYXN5bmMgZnVuY3Rpb24gbWFya0VuYWJsZWQocGx1Z2luczogUGx1Z2luc0xpa2UsIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgZW5hYmxlZCA9IHBsdWdpbnMuZW5hYmxlZFBsdWdpbnM7XG4gIHRyeSB7XG4gICAgaWYgKGVuYWJsZWQgJiYgdHlwZW9mIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5hZGQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIChlbmFibGVkIGFzIFNldDxzdHJpbmc+KS5hZGQoc3BlYy5pZCk7XG4gICAgICBhd2FpdCBwbHVnaW5zLnNhdmVDb25maWc/LigpO1xuICAgIH0gZWxzZSBpZiAoQXJyYXkuaXNBcnJheShlbmFibGVkKSAmJiAhZW5hYmxlZC5pbmNsdWRlcyhzcGVjLmlkKSkge1xuICAgICAgZW5hYmxlZC5wdXNoKHNwZWMuaWQpO1xuICAgICAgYXdhaXQgcGx1Z2lucy5zYXZlQ29uZmlnPy4oKTtcbiAgICB9XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBjb25zb2xlLndhcm4oYFtiei1ob21lXSAke3NwZWMubmFtZX0g5ZCv55So54q25oCB5YaZ5YWl5aSx6LSlOmAsIG1lc3NhZ2VPZihlKSk7XG4gIH1cbn1cblxuLyoqIOWPquWBmuWQr+eUqO+8iOS4jemHjeS4i+S4ieS7tuWll++8ie+8muW3suijheS9huemgeeUqOedgOeahOWFpeWPo+eCueWHu+aXtui1sOi/meadoSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVuYWJsZUNvbXBhbmlvbihhcHA6IHVua25vd24sIHNwZWM6IENvbXBhbmlvblNwZWMpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgcmV0dXJuIGVuYWJsZVBsdWdpbihhcHAsIHNwZWMpO1xufVxuXG4vKiA9PT09PT09PT09PT09PT09PT09PSDlronoo4UgPT09PT09PT09PT09PT09PT09PT0gKi9cblxuZXhwb3J0IGludGVyZmFjZSBDb21wYW5pb25JbnN0YWxsUmVzdWx0IHtcbiAgdmVyc2lvbjogc3RyaW5nO1xuICBkaXI6IHN0cmluZztcbiAgZW5hYmxlZDogYm9vbGVhbjtcbiAgdmlhOiAnZ2l0aHViJyB8ICdnaXRlZSc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tcGFuaW9uSW5zdGFsbEhvb2tzIHtcbiAgb25TdGFnZT86ICh0ZXh0OiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmNvbnN0IGluc3RhbGxJbkZsaWdodCA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+PigpO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5zdGFsbENvbXBhbmlvbihcbiAgYXBwOiB1bmtub3duLFxuICBzcGVjOiBDb21wYW5pb25TcGVjLFxuICBob29rczogQ29tcGFuaW9uSW5zdGFsbEhvb2tzID0ge30sXG4pOiBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+IHtcbiAgY29uc3QgcnVubmluZyA9IGluc3RhbGxJbkZsaWdodC5nZXQoc3BlYy5pZCk7XG4gIGlmIChydW5uaW5nKSByZXR1cm4gcnVubmluZztcbiAgY29uc3QgcnVuID0gaW5zdGFsbE9uZShhcHAsIHNwZWMsIGhvb2tzKS5maW5hbGx5KCgpID0+IHtcbiAgICBpZiAoaW5zdGFsbEluRmxpZ2h0LmdldChzcGVjLmlkKSA9PT0gcnVuKSBpbnN0YWxsSW5GbGlnaHQuZGVsZXRlKHNwZWMuaWQpO1xuICB9KTtcbiAgaW5zdGFsbEluRmxpZ2h0LnNldChzcGVjLmlkLCBydW4pO1xuICByZXR1cm4gcnVuO1xufVxuXG5hc3luYyBmdW5jdGlvbiBpbnN0YWxsT25lKFxuICBhcHA6IHVua25vd24sXG4gIHNwZWM6IENvbXBhbmlvblNwZWMsXG4gIGhvb2tzOiBDb21wYW5pb25JbnN0YWxsSG9va3MsXG4pOiBQcm9taXNlPENvbXBhbmlvbkluc3RhbGxSZXN1bHQ+IHtcbiAgY29uc3Qgc3RhZ2UgPSAodGV4dDogc3RyaW5nKTogdm9pZCA9PiBob29rcy5vblN0YWdlPy4odGV4dCk7XG5cbiAgc3RhZ2UoJ+iOt+WPluacgOaWsOeJiOKApicpO1xuICBjb25zdCByZWxlYXNlID0gYXdhaXQgZmV0Y2hMYXRlc3Qoc3BlYyk7XG5cbiAgc3RhZ2UoYOS4i+i9vSAke3JlbGVhc2UudmVyc2lvbn3igKZgKTtcbiAgY29uc3QgYXNzZXRzID0gYXdhaXQgZG93bmxvYWRBc3NldHMoc3BlYywgcmVsZWFzZS50YWcpO1xuICBhc3NlcnRBc3NldCgnbWFpbi5qcycsIGFzc2V0cy5tYWluSnMsIDEwMDApO1xuICBhc3NlcnRBc3NldCgnc3R5bGVzLmNzcycsIGFzc2V0cy5zdHlsZXMsIDEpO1xuXG4gIHN0YWdlKCflhpnlhaXmj5Lku7bnm67lvZXigKYnKTtcbiAgY29uc3QgZGlyID0gcGx1Z2luRGlyT2YoYXBwLCBzcGVjKTtcbiAgYXdhaXQgZW5zdXJlRGlyKGFwcCwgZGlyKTtcbiAgLy8gbWFuaWZlc3Qg5pyA5ZCO5YaZ77ya5Lit6YCU5aSx6LSl5pe2IE9ic2lkaWFuIOS7jeaMieaXp+eJiOWKoOi9ve+8jOS4jeS8mueVmeS4i+OAjOWjsOensOijheWlveWNtOaJk+S4jeW8gOOAjeeahOWdj+adoeebrlxuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vbWFpbi5qc2AsIGFzc2V0cy5tYWluSnMpO1xuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vc3R5bGVzLmNzc2AsIGFzc2V0cy5zdHlsZXMpO1xuICBhd2FpdCB3cml0ZVZhdWx0VGV4dChhcHAsIGAke2Rpcn0vbWFuaWZlc3QuanNvbmAsIHJlbGVhc2UubWFuaWZlc3RUZXh0KTtcblxuICBzdGFnZSgn5qC45a+55a6J6KOF57uT5p6c4oCmJyk7XG4gIGNvbnN0IGNoZWNrID0gYXdhaXQgcmVhZENvbXBhbmlvblN0YXRlKGFwcCwgc3BlYyk7XG4gIGlmICghY2hlY2suaW5zdGFsbGVkIHx8IGNvbXBhcmVWZXJzaW9ucyhjaGVjay52ZXJzaW9uLCByZWxlYXNlLnZlcnNpb24pICE9PSAwKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgYOWuieijheWQjueJiOacrOWvueS4jeS4iu+8iOejgeebmCAke2NoZWNrLnZlcnNpb24gfHwgJ+ivu+S4jeWIsCd977yM5pyf5pybICR7cmVsZWFzZS52ZXJzaW9ufe+8ie+8m+WPr+mHjeivleS4gOasoWAsXG4gICAgKTtcbiAgfVxuXG4gIHN0YWdlKCflkK/nlKjmj5Lku7bigKYnKTtcbiAgY29uc3QgZW5hYmxlZCA9IGF3YWl0IGVuYWJsZVBsdWdpbihhcHAsIHNwZWMpO1xuICByZXR1cm4geyB2ZXJzaW9uOiByZWxlYXNlLnZlcnNpb24sIGRpciwgZW5hYmxlZCwgdmlhOiBhc3NldHMudmlhIH07XG59XG5cbi8qKiDmiZPlvIDku5PlupPpobXvvIjlronoo4XnqpfnmoQgR2l0SHViIOaMiemSru+8iSAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhbmlvblJlcG9Vcmwoc3BlYzogQ29tcGFuaW9uU3BlYyk6IHN0cmluZyB7XG4gIHJldHVybiBgaHR0cHM6Ly9naXRodWIuY29tLyR7c3BlYy5yZXBvU2x1Z31gO1xufVxuIiwgIi8qKlxuICog5YaF572u5YWl5Y+j5pyq5a6J6KOF5pe255qE6K+05piOIC8g5a6J6KOF5bCP56qX44CCXG4gKlxuICog5Lqk5LqS5LiOIGJ6IOmmlumhteOAjOiusOi0puacrCAvIOWkjeS5oOOAjemCo+adoeWklumDqOWFpeWPo+S4gOiHtO+8mlxuICog6K+05piO5a6D5piv5LuA5LmIIOKGkiDngrnjgIzlronoo4XlubbmiZPlvIDjgI3ihpIg6LWwIGNvbXBhbmlvbnMudHMg55qE5a6J6KOF6ZO+6Lev77yIR2l0SHViIOS4uyDihpIg56CB5LqR5aSH77yJXG4gKiDihpIg6KOF5aW96Ieq5Yqo5ZCv55SoIOKGkiDlhbPnqpcg4oaSIOiuqeS9jeW5tuaJk+W8gOWug+OAglxuICovXG5pbXBvcnQgeyBNb2RhbCwgc2V0SWNvbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHtcbiAgQ09NUEFOSU9OX0NPTE9SLFxuICBjb21wYW5pb25SZXBvVXJsLFxuICBpbnN0YWxsQ29tcGFuaW9uLFxuICB0eXBlIENvbXBhbmlvblNwZWMsXG59IGZyb20gJy4vY29tcGFuaW9ucyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSW5zdGFsbE1vZGFsT3B0aW9ucyB7XG4gIGFwcDogQXBwO1xuICBzcGVjOiBDb21wYW5pb25TcGVjO1xuICAvKiog5Y2K6KOF77yI55uu5b2V5Zyo44CBbWFuaWZlc3Qg6K+75LiN5Ye677yJ77ya5oyJ6ZKu5pS544CM6YeN5paw5a6J6KOF44CNICovXG4gIGJyb2tlbj86IGJvb2xlYW47XG4gIC8qKiDoo4Xlpb3lubblkK/nlKjlkI7osIPnlKjvvJrosIPnlKjmlrnotJ/otKPorqnkvY3vvIjmlLbotbfpppbpobXvvInlubbmiZPlvIDlr7nmlrkgKi9cbiAgb25JbnN0YWxsZWQ6ICgpID0+IHZvaWQgfCBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgQ29tcGFuaW9uSW5zdGFsbE1vZGFsIGV4dGVuZHMgTW9kYWwge1xuICBwcml2YXRlIHNwZWM6IENvbXBhbmlvblNwZWM7XG4gIHByaXZhdGUgYnJva2VuOiBib29sZWFuO1xuICBwcml2YXRlIG9uSW5zdGFsbGVkOiAoKSA9PiB2b2lkIHwgUHJvbWlzZTx2b2lkPjtcbiAgcHJpdmF0ZSBidXN5ID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhZ2VFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGluc3RhbGxCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBsYXRlckJ0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlcG9CdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcihvcHRzOiBJbnN0YWxsTW9kYWxPcHRpb25zKSB7XG4gICAgc3VwZXIob3B0cy5hcHApO1xuICAgIHRoaXMuc3BlYyA9IG9wdHMuc3BlYztcbiAgICB0aGlzLmJyb2tlbiA9ICEhb3B0cy5icm9rZW47XG4gICAgdGhpcy5vbkluc3RhbGxlZCA9IG9wdHMub25JbnN0YWxsZWQ7XG4gIH1cblxuICBvbk9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250ZW50RWwsIG1vZGFsRWwsIHRpdGxlRWwgfSA9IHRoaXM7XG4gICAgbW9kYWxFbC5hZGRDbGFzcygnYnotaG9tZS1pbnN0YWxsLW1vZGFsJyk7XG4gICAgLy8g5qCH6aKY5Y+q55WZ5Zyo5YaF5a655Yy655qEIGhlcm8g6YeM77yI5LiOIGJ6IOmmlumhteeahOWuieijheWwj+eql+WQjOeJiOW8j++8ie+8jOWOn+eUn+agh+mimOagj+S4jemHjeWkjeaYvuekulxuICAgIHRpdGxlRWw/LmFkZENsYXNzKCdiei1ob21lLW1vZGFsLXRpdGxlLWhpZGRlbicpO1xuICAgIGNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIGNvbnRlbnRFbC5hZGRDbGFzcygnYnotaG9tZS1leHQnKTtcbiAgICBjb250ZW50RWwuc3R5bGUuc2V0UHJvcGVydHkoJy0taHgtYWNjZW50LWJhc2UnLCBDT01QQU5JT05fQ09MT1JbdGhpcy5zcGVjLmlkXSB8fCAnIzVmN2Y1NycpO1xuXG4gICAgLyogLS0tLS0tLS0tLSDlpLTpg6jvvJrlm77moIcgKyDlkI3lrZcgLS0tLS0tLS0tLSAqL1xuICAgIGNvbnN0IGhlcm8gPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1oZXJvJyk7XG4gICAgY29uc3QgaWNvbkJveCA9IGhlcm8uY3JlYXRlU3BhbignYnotaG9tZS1leHQtaWMnKTtcbiAgICBzZXRJY29uKGljb25Cb3gsIHRoaXMuc3BlYy5pY29uKTtcbiAgICBjb25zdCBtZXRhID0gaGVyby5jcmVhdGVEaXYoJ2J6LWhvbWUtZXh0LW1ldGEnKTtcbiAgICBtZXRhLmNyZWF0ZURpdih7IGNsczogJ2J6LWhvbWUtZXh0LXRpdGxlJywgdGV4dDogdGhpcy5zcGVjLmVudHJ5TmFtZSB9KTtcbiAgICBtZXRhLmNyZWF0ZURpdih7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1zdWInLFxuICAgICAgdGV4dDogYCR7dGhpcy5zcGVjLm5hbWV9IMK3IOeLrOeri+aPkuS7tiR7dGhpcy5icm9rZW4gPyAnIMK3IOWuieijheS4jeWujOaVtO+8jOmHjeijheS4gOS4iycgOiAnJ31gLFxuICAgIH0pO1xuXG4gICAgLyogLS0tLS0tLS0tLSDmj4/ov7DkuI7or7TmmI4gLS0tLS0tLS0tLSAqL1xuICAgIGNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgY2xzOiAnYnotaG9tZS1leHQtZGVzYycsIHRleHQ6IGNvbXBhbmlvbkRlc2ModGhpcy5zcGVjKSB9KTtcbiAgICBjb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7XG4gICAgICBjbHM6ICdiei1ob21lLWV4dC1ub3RlJyxcbiAgICAgIHRleHQ6ICflt7LlnKggT2JzaWRpYW4g56S+5Yy65o+S5Lu25biC5Zy65LiK5p6244CC5LiN55So6Lez5Ye65Y675om+77ya54K55LiL6Z2i55qE5oyJ6ZKu5bCx5Lya6KOF5aW944CB6Ieq5Yqo5ZCv55So5bm25omT5byA44CCJyxcbiAgICB9KTtcblxuICAgIC8qIC0tLS0tLS0tLS0g6Zi25q615o+Q56S677yI5a6J6KOF5pe25omN5Ye6546w77yJIC0tLS0tLS0tLS0gKi9cbiAgICB0aGlzLnN0YWdlRWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1zdGFnZScpO1xuICAgIHRoaXMuc3RhZ2VFbC5oaWRkZW4gPSB0cnVlO1xuXG4gICAgLyogLS0tLS0tLS0tLSDliqjkvZwgLS0tLS0tLS0tLSAqL1xuICAgIGNvbnN0IGFjdGlvbnMgPSBjb250ZW50RWwuY3JlYXRlRGl2KCdiei1ob21lLWV4dC1hY3Rpb25zJyk7XG4gICAgdGhpcy5yZXBvQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywgeyBjbHM6ICdiei1ob21lLWV4dC1yZXBvJywgdGV4dDogJ0dpdEh1YicgfSk7XG4gICAgdGhpcy5yZXBvQnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICBhY3Rpb25zLmNyZWF0ZVNwYW4oeyBjbHM6ICdiei1ob21lLWV4dC1zcGFjZXInIH0pO1xuICAgIHRoaXMubGF0ZXJCdG4gPSBhY3Rpb25zLmNyZWF0ZUVsKCdidXR0b24nLCB7IGNsczogJ2J6LWhvbWUtZXh0LWxhdGVyJywgdGV4dDogJ+eojeWQjicgfSk7XG4gICAgdGhpcy5sYXRlckJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgdGhpcy5pbnN0YWxsQnRuID0gYWN0aW9ucy5jcmVhdGVFbCgnYnV0dG9uJywge1xuICAgICAgY2xzOiAnYnotaG9tZS1leHQtaW5zdGFsbCcsXG4gICAgICB0ZXh0OiB0aGlzLmJyb2tlbiA/ICfph43mlrDlronoo4XlubbmiZPlvIAnIDogJ+WuieijheW5tuaJk+W8gCcsXG4gICAgfSk7XG4gICAgdGhpcy5pbnN0YWxsQnRuLnR5cGUgPSAnYnV0dG9uJztcblxuICAgIHRoaXMuaW5zdGFsbEJ0bi5vbmNsaWNrID0gKCkgPT4gdm9pZCB0aGlzLmRvSW5zdGFsbCgpO1xuICAgIHRoaXMubGF0ZXJCdG4ub25jbGljayA9ICgpID0+IHRoaXMuY2xvc2UoKTtcbiAgICB0aGlzLnJlcG9CdG4ub25jbGljayA9ICgpID0+IHdpbmRvdy5vcGVuKGNvbXBhbmlvblJlcG9VcmwodGhpcy5zcGVjKSwgJ19ibGFuaycpO1xuICB9XG5cbiAgb25DbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRTdGFnZSh0ZXh0OiBzdHJpbmcsIHRvbmU6ICdpbmZvJyB8ICd3YXJuJyB8ICdiYWQnID0gJ2luZm8nKTogdm9pZCB7XG4gICAgdGhpcy5zdGFnZUVsLmhpZGRlbiA9IGZhbHNlO1xuICAgIHRoaXMuc3RhZ2VFbC5zZXRUZXh0KHRleHQpO1xuICAgIHRoaXMuc3RhZ2VFbC50b2dnbGVDbGFzcygnaXMtd2FybicsIHRvbmUgPT09ICd3YXJuJyk7XG4gICAgdGhpcy5zdGFnZUVsLnRvZ2dsZUNsYXNzKCdpcy1iYWQnLCB0b25lID09PSAnYmFkJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRvSW5zdGFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5idXN5KSByZXR1cm47XG4gICAgdGhpcy5idXN5ID0gdHJ1ZTtcbiAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMucmVwb0J0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+WuieijheS4reKApicpO1xuICAgIHRoaXMuc2V0U3RhZ2UoJ+iOt+WPluacgOaWsOeJiOKApicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCBpbnN0YWxsQ29tcGFuaW9uKHRoaXMuYXBwLCB0aGlzLnNwZWMsIHtcbiAgICAgICAgb25TdGFnZTogKHRleHQpID0+IHRoaXMuc2V0U3RhZ2UodGV4dCksXG4gICAgICB9KTtcbiAgICAgIGlmICghcmVzdWx0LmVuYWJsZWQpIHtcbiAgICAgICAgLy8g5LiJ5Lu25aWX5bey6JC955uY77yM5Y+q5piv5rKh6IO96Ieq5Yqo5ZCv55So77ya6K+05riF5Y675ZOq5byA77yM5Yir5oqK44CM6KOF5aW95LqG44CN6K+05oiQ44CM6KOF5aSx6LSl44CNXG4gICAgICAgIHRoaXMuc2V0U3RhZ2UoYOW3suijheWlvSAke3Jlc3VsdC52ZXJzaW9ufe+8jOS9huayoeiDveiHquWKqOWQr+eUqO+8muWIsOOAjOiuvue9riDihpIg56ys5LiJ5pa55o+S5Lu244CN6YeM5ZCv55SoYCwgJ3dhcm4nKTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLnNldFRleHQoJ+WujOaIkCcpO1xuICAgICAgICB0aGlzLmluc3RhbGxCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5pbnN0YWxsQnRuLm9uY2xpY2sgPSAoKSA9PiB0aGlzLmNsb3NlKCk7XG4gICAgICAgIHRoaXMubGF0ZXJCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5idXN5ID0gZmFsc2U7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHRoaXMuc2V0U3RhZ2UoJ+W3suijheWlve+8jOato+WcqOaJk+W8gOKApicpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgICAgYXdhaXQgdGhpcy5vbkluc3RhbGxlZCgpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnN0IG1lc3NhZ2UgPSBTdHJpbmcoKGUgYXMgRXJyb3IpPy5tZXNzYWdlIHx8IGUpO1xuICAgICAgdGhpcy5zZXRTdGFnZShg5a6J6KOF5aSx6LSl77yaJHttZXNzYWdlfWAsICdiYWQnKTtcbiAgICAgIHRoaXMuaW5zdGFsbEJ0bi5zZXRUZXh0KCfph43or5UnKTtcbiAgICAgIHRoaXMuaW5zdGFsbEJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5sYXRlckJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5yZXBvQnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICB0aGlzLmJ1c3kgPSBmYWxzZTtcbiAgICB9XG4gIH1cbn1cblxuLyogR2l0SHViIEFib3V0IOeahOS4reaWh+WOn+aWh++8iOS4jiBieiDpppbpobXlhaXlj6PlkIzmupDvvIwyMDI2LTEyLTAxIOWvuei/h++8iSAqL1xuZnVuY3Rpb24gY29tcGFuaW9uRGVzYyhzcGVjOiBDb21wYW5pb25TcGVjKTogc3RyaW5nIHtcbiAgc3dpdGNoIChzcGVjLmlkKSB7XG4gICAgY2FzZSAnYnotcmVhZGVyJzpcbiAgICAgIHJldHVybiAn5oqKIE9ic2lkaWFuIOWPmOaIkOS4gOS4quiDveivu+S5pueahOWcsOaWueOAguahjOmdouerryArIOenu+WKqOerr+OAgeWkmuagvOW8j++8iOWMheaLrCBQREbvvIzmvKvnlLvvvInvvIwnXG4gICAgICAgICsgJ+WkmuivreiogOOAgUFJIOmUmuWumui/vemXriAvIOWFqOS5pumXruetlCAvIOivreS5ieaQnOe0oiAvIOefpeivhuW6k+OAgeemu+e6v+WQrOS5puOAgeWPjOmTvu+8jOe7n+iuoe+8jOaVsOaNruWFqOmDqOacrOWcsOOAgic7XG4gICAgY2FzZSAnYnotcmV2aWV3JzpcbiAgICAgIHJldHVybiAnYnogcmV2aWV3IOaKiuWItuWNoeOAgeaVtOWNoeS6pOe7mSBBSe+8jOiuqeS9oOS4k+azqOmYheivu+S4juWkjeS5oOOAgidcbiAgICAgICAgKyAn5YaF572uIEZTUlMg6Ze06ZqU6YeN5aSN566X5rOV77yM5L6d5o2u6K6w5b+G56iz5a6a5oCn5Yqo5oCB5o6S5pyf77yM5bm25oyJ5L2g55qE5aSN5Lmg6K6w5b2V6Ieq6YCC5bqU5ouf5ZCI5Y+C5pWw44CCJ1xuICAgICAgICArICfnlKjmm7TlsJHnmoTlpI3kuaDmrKHmlbDvvIzorrDlvpfmm7TniaLjgIInO1xuICAgIGNhc2UgJ2J6LWJpbGwnOlxuICAgICAgcmV0dXJuICdBSSDorrDotKbmnKzvvIzmm7Tlv6vjgIHmm7Tlh4bvvIzmm7Tmh4LkvaDjgILorqTllYbmiLfjgIHmoIfms6jliIbmrafjgIHnu5nlu7rorq7jgIHmiKrlm77pgJ/orrDvvIwnXG4gICAgICAgICsgJ+aUtuaUr+OAgeWIhuexu+OAgeiuoumYheS4juW8guW4uOWFqOaOjOaPoeOAgic7XG4gICAgZGVmYXVsdDpcbiAgICAgIHJldHVybiBzcGVjLmRlc2M7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBUUEsSUFBQUEsbUJBQStCOzs7QUNheEIsSUFBTSxrQkFBMEM7QUFBQSxFQUNyRCxhQUFhO0FBQUEsRUFDYixhQUFhO0FBQUEsRUFDYixXQUFXO0FBQ2I7QUFFTyxJQUFNLGdCQUE0QztBQUFBLEVBQ3ZELGlCQUFpQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDNUQsZ0JBQWdCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUMzRCxrQkFBa0IsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQzVELG9CQUFvQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcsT0FBTyxHQUFHO0FBQUEsRUFDL0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLEdBQUc7QUFBQSxFQUNoRSxvQkFBb0IsRUFBRSxNQUFNLE9BQU8sT0FBTyxXQUFXLE9BQU8sR0FBRztBQUFBLEVBQy9ELGtCQUFrQixFQUFFLE1BQU0sTUFBTSxPQUFPLFdBQVcsT0FBTyxJQUFJO0FBQUEsRUFDN0QscUJBQXFCLEVBQUUsTUFBTSxPQUFPLE9BQU8sV0FBVyxPQUFPLElBQUk7QUFBQSxFQUNqRSxxQkFBcUIsRUFBRSxNQUFNLE1BQU0sT0FBTyxXQUFXLE9BQU8sSUFBSTtBQUFBLEVBQ2hFLHFCQUFxQixFQUFFLE1BQU0sT0FBTyxPQUFPLFdBQVcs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

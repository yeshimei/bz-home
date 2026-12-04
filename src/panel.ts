/**
 * 入口面板：Home 唯一的内容形态——一张「入口清单」。
 *
 * 版式对齐 design/forms-prototype.html：880×680 纸面板 / 周历头行 /
 * 入口 1.02fr + 白卡 1fr + 形态 208px 三栏；入口行 44px、28px 图标瓦片、
 * 右栏 11 形态网格与底部提示卡。
 *
 * 类名统一用 bzhm- 前缀：bz 首页也用 .bz-home-* 一套，两个插件同时启用时同名会互相
 * 覆盖（实测头行 padding、关闭钮、周历都被对方的样式表抢走），故这里刻意不复用它的类名。
 *
 * 结构：
 *   拖动横杠（hover 才现，不占布局）
 *   头行：近 7 天周历（今天在最左）+ 日期
 *   三栏：左 = 入口行；中 = 白卡空态；右 = 形态网格 + 提示卡
 */
import { Platform, setIcon } from 'obsidian';
import type { BzHomeEntry } from './registry';

export interface PanelApi {
  entries(): BzHomeEntry[];
  run(entry: BzHomeEntry): void;
  /** 行尾灰字：外部插件的安装状态优先于副题 */
  badge?(entry: BzHomeEntry): string;
  /** 该行是否灰化（外部插件没装好） */
  dim?(entry: BzHomeEntry): boolean;
  /** 头部复制钮：复制当前面板副本 */
  duplicate?(): void;
  /** 副本名，右栏显示「当前 · 副本名 · 形态」 */
  copyName?: string;
  /** 右栏形态网格：直接切到另一种宿主 */
  place?(kind: string): void;
}

const SHAPES: Array<[string, string]> = [
  ['float', '浮窗'],
  ['left', '左栏页'],
  ['right', '右栏页'],
  ['tab', '标签页'],
  ['bottom', '底栏'],
  ['island', '灵动岛'],
  ['edge-left', '左贴边'],
  ['edge-right', '右贴边'],
  ['ribbon', '图标区'],
  ['statusbar', '状态栏'],
  ['header', '页眉图标'],
];

/** 移动端状态栏 / ribbon / 页眉 / 底栏这些原生宿主不一定存在，别把用户送进看不见的形态 */
const MOBILE_SHAPES = new Set(['float', 'left', 'right', 'tab']);
const shapesForUi = (): Array<[string, string]> => (
  Platform.isMobile ? SHAPES.filter(([kind]) => MOBILE_SHAPES.has(kind)) : SHAPES
);

const SHAPE_ICONS: Record<string, string> = {
  float: 'app-window',
  left: 'panel-left',
  right: 'panel-right',
  tab: 'file',
  bottom: 'panel-bottom',
  island: 'smartphone',
  'edge-left': 'chevrons-left',
  'edge-right': 'chevrons-right',
  ribbon: 'layout-grid',
  statusbar: 'activity',
  header: 'layout-template',
};

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

const pad2 = (n: number): string => String(n).padStart(2, '0');

export class Panel {
  root: HTMLElement | null = null;
  private api: PanelApi;
  private hostLabel = '浮窗';
  private hostKind = 'float';
  private copyName = '面板';
  /** 两份列表各自记住滚动位置：形态切换只搬 DOM，窄容器会临时把列表 display:none，DOM 里的 scrollTop 会被清零 */
  private listScroll = 0;
  private tilesScroll = 0;

  constructor(api: PanelApi) {
    this.api = api;
    this.copyName = api.copyName || '面板';
  }

  /** 建根（幂等）；返回内容根 */
  ensure(): HTMLElement {
    if (this.root?.isConnected) return this.root;
    const root = document.createElement('div');
    root.className = 'bz-home-host';
    root.innerHTML = this.frameHtml();
    this.root = root;
    this.bind(root);
    this.render();
    return root;
  }

  /** 已建好的根（可能不在 DOM 里） */
  get(): HTMLElement | null {
    return this.root;
  }

  destroy(): void {
    this.root?.remove();
    this.root = null;
  }

  setHostLabel(label: string): void {
    this.hostLabel = label;
    const el = this.root?.querySelector<HTMLElement>('.bzhm-now');
    if (el) el.textContent = `${this.copyName} · ${label}`;
  }

  /** 当前形态：同步右栏形态网格与「当前 · …」 */
  setHost(kind: string, label: string): void {
    this.hostKind = kind;
    this.setHostLabel(label);
    this.root?.querySelectorAll<HTMLElement>('.bzhm-shape-btn').forEach((el) => {
      const on = el.dataset.shape === kind;
      el.classList.toggle('bzhm-shape-btn--on', on);
      el.setAttribute('aria-pressed', String(on));
    });
  }

  setCopyName(name: string): void {
    this.copyName = name;
    this.setHostLabel(this.hostLabel);
  }

  /** 重新渲染（注册表变化 / 显示时）。重画前记住滚动位置：形态切换只搬 DOM，不该回到顶部 */
  render(): void {
    const root = this.root;
    if (!root) return;
    const list = root.querySelector<HTMLElement>('.bzhm-entries');
    const tiles = root.querySelector<HTMLElement>('.bzhm-tiles');
    if (!list) return;
    const all = this.api.entries();
    const count = String(all.length).padStart(2, '0');
    const cnt = root.querySelector<HTMLElement>('.bzhm-cnt[data-count="entries"]');
    if (cnt) cnt.textContent = count;
    const flowCount = root.querySelector<HTMLElement>('.bzhm-flow-count');
    if (flowCount) flowCount.textContent = count;
    if (!all.length) {
      list.innerHTML = this.emptyHtml();
      if (tiles) tiles.innerHTML = '';
      const ic = list.querySelector<HTMLElement>('.bzhm-empty-ic');
      if (ic) setIcon(ic, 'inbox');
      return;
    }
    list.innerHTML = all.map((e) => this.entryHtml(e, false)).join('');
    if (tiles) {
      tiles.innerHTML = all.map((e) => this.entryHtml(e, true)).join('');
      if (tiles.clientHeight > 0) tiles.scrollTop = this.tilesScroll;
    }
    if (list.clientHeight > 0) list.scrollTop = this.listScroll;
    for (const row of Array.from(root.querySelectorAll<HTMLElement>('[data-entry-id]'))) {
      const id = row.dataset.entryId || '';
      const entry = all.find((e) => e.id === id);
      const slot = row.querySelector<HTMLElement>('.bzhm-eic');
      if (entry && slot) setIcon(slot, entry.icon || 'box');
    }
  }

  /* ---------------- 内部 ---------------- */

  private frameHtml(): string {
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
            <button type="button" class="bzhm-icb bzhm-copy" data-home-copy aria-label="复制面板" title="复制面板"></button>
            <button type="button" class="bzhm-icb bzhm-close" data-home-close aria-label="关闭" title="关闭"></button>
          </div>
        </div>
        <div class="bzhm-body">
          <div class="bzhm-grid">
            <div class="bzhm-entries-col">
              <div class="bzhm-col-head">
                <span class="bzhm-lbl">入口</span>
                <span class="bzhm-cnt" data-count="entries">00</span>
              </div>
              <div class="bzhm-entries" aria-label="入口"></div>
              <div class="bzhm-tiles"></div>
              <div class="bzhm-meta">
                <span class="bzhm-tdots"><i></i><i></i><i></i></span>
                <span>只放入口</span>
              </div>
            </div>
            <div class="bzhm-flow">
              <div class="bzhm-flow-card">
                <div class="bzhm-flow-head">
                  <span class="bzhm-lbl">入口面板</span>
                  <span class="bzhm-mono bzhm-flow-count">00</span>
                </div>
                <div class="bzhm-flow-empty">
                  <span class="bzhm-flow-ring" data-icon="inbox" aria-hidden="true"></span>
                  <span class="bzhm-flow-t">这里只放入口</span>
                  <span class="bzhm-flow-d">点左边任意一行，<br>在各自的窗里打开。</span>
                  <span class="bzhm-flow-go">从左边开始 <span class="bzhm-flow-go-ic" data-icon="chevron-right" aria-hidden="true"></span></span>
                </div>
                <div class="bzhm-flow-foot">
                  <span class="bzhm-tdots"><i></i><i></i><i></i></span>
                  <span class="bzhm-mono">通用入口层</span>
                </div>
              </div>
            </div>
            <div class="bzhm-next">
              <div class="bzhm-col-head">
                <span class="bzhm-lbl">形态</span>
                <span class="bzhm-cnt">${shapesForUi().length}</span>
              </div>
              <div class="bzhm-shapes">${this.shapeHtml()}</div>
              <div class="bzhm-tip">
                <div class="bzhm-tip-h">
                  <span class="bzhm-tip-ic" data-icon="grip-horizontal" aria-hidden="true"></span>
                  <span>拖住顶部横杠</span>
                </div>
                <div class="bzhm-tip-d">松手落在侧栏、标签页、底栏或灵动岛。</div>
                <div class="bzhm-tip-now">
                  <span>当前</span>
                  <b class="bzhm-now">${escapeHtml(this.copyName)} · ${escapeHtml(this.hostLabel)}</b>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  private shapeHtml(): string {
    return shapesForUi().map(([kind, label]) => {
      const on = kind === this.hostKind;
      return `<button type="button" class="bzhm-shape-btn${on ? ' bzhm-shape-btn--on' : ''}"`
        + ` data-shape="${kind}" aria-pressed="${on}" title="切换到${label}">`
        + `<span class="bzhm-shape-ic" data-icon="${SHAPE_ICONS[kind] || 'square'}" aria-hidden="true"></span>`
        + `<span>${label}</span></button>`;
    }).join('');
  }

  /** 近 7 天倒排：今天在最左，往右越早（bz 首页同款；今天用墨块标记） */
  private weekHtml(): string {
    const now = new Date();
    const out: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const wd = WEEKDAYS[(d.getDay() + 6) % 7];
      const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const today = i === 0;
      out.push(
        `<div role="button" tabindex="0" class="bzhm-wk${today ? ' bzhm-wk--sel' : ''}"`
        + ` data-day="${key}" aria-pressed="${today}" aria-label="${today ? '今天' : `周${wd}`}">`
        + `<b>${d.getDate()}</b><span>${wd}</span></div>`,
      );
    }
    return out.join('');
  }

  private dateText(): string {
    const now = new Date();
    const wd = WEEKDAYS[(now.getDay() + 6) % 7];
    return `${now.getFullYear()}.${pad2(now.getMonth() + 1)}.${pad2(now.getDate())} `
      + `<span class="bzhm-dim">周${wd}</span>`;
  }

  private entryHtml(e: BzHomeEntry, tile: boolean): string {
    const dim = this.api.dim?.(e) === true;
    const badge = this.api.badge?.(e) || '';
    const cls = tile ? 'bzhm-m-tile' : 'bzhm-erow';
    // 彩点只在「今天有动静」时落色；通用入口拿不到这个口径，统一给未着色的空圈
    // （bz 首页数据到位但当天没动静时就是这个观感）
    return `
      <div role="button" tabindex="0" class="${cls}${dim ? ` ${cls}--dim` : ''}" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bzhm-dot bzhm-dot--off" aria-hidden="true"></span>
        <span class="bzhm-eic"${e.color ? ` style="color:${escapeAttr(e.color)}"` : ''} aria-hidden="true"></span>
        <span class="bzhm-enm">${escapeHtml(e.name)}</span>
        ${badge ? `<span class="bzhm-ect">${escapeHtml(badge)}</span>` : ''}
      </div>`;
  }

  private emptyHtml(): string {
    return `<div class="bzhm-empty">
      <span class="bzhm-empty-ic"></span>
      <span class="bzhm-empty-t">还没有入口</span>
      <span class="bzhm-empty-d">在设置里添加入口，或安装 bz 后自动接入。</span>
    </div>`;
  }

  private bind(root: HTMLElement): void {
    const closeBtn = root.querySelector<HTMLElement>('.bzhm-close');
    if (closeBtn) setIcon(closeBtn, 'x');
    const copyBtn = root.querySelector<HTMLElement>('.bzhm-copy');
    if (copyBtn) setIcon(copyBtn, 'copy');
    root.querySelectorAll<HTMLElement>('.bzhm-shape-ic').forEach((el) => {
      setIcon(el, el.dataset.icon || 'square');
    });
    root.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
      if (el.classList.contains('bzhm-shape-ic')) return;
      setIcon(el, el.dataset.icon || 'box');
    });
    const list = root.querySelector<HTMLElement>('.bzhm-entries');
    const tiles = root.querySelector<HTMLElement>('.bzhm-tiles');
    // 隐藏时（窄容器用瓦片）scrollTop 会被浏览器清零，这时不能把记忆值覆盖掉
    list?.addEventListener('scroll', () => {
      if (list.clientHeight > 0) this.listScroll = list.scrollTop;
    });
    tiles?.addEventListener('scroll', () => {
      if (tiles.clientHeight > 0) this.tilesScroll = tiles.scrollTop;
    });
    root.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((el) => {
      el.addEventListener('click', () => {
        root.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((x) => {
          const on = x === el;
          x.classList.toggle('bzhm-wk--sel', on);
          x.setAttribute('aria-pressed', String(on));
        });
      });
    });
    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-home-copy]')) {
        this.api.duplicate?.();
        return;
      }
      const shape = target.closest<HTMLElement>('[data-shape]');
      if (shape) {
        const kind = shape.dataset.shape || '';
        if (kind && kind !== this.hostKind) this.api.place?.(kind);
        return;
      }
      const row = target.closest('.bzhm-erow, .bzhm-m-tile') as HTMLElement | null;
      if (!row) return;
      const id = row.dataset.entryId || '';
      const entry = this.api.entries().find((x) => x.id === id);
      if (entry) this.api.run(entry);
    });
  }
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}

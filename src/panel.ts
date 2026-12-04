/**
 * 入口面板：Home 唯一的内容形态——一张「入口清单」。
 *
 * 版式逐项对齐 bz 内容首页（880×680 纸面板 / 周历头行 / 232-1fr-224 三栏 /
 * 入口行 12.5px + 11px 灰字 / 白卡空态 / 紫卡提示）。
 * 差别只在内容：入口来自 EntryRegistry，中右两栏不承载任何域的数据。
 *
 * 类名统一用 bzhm- 前缀：bz 首页也用 .bz-home-* 一套，两个插件同时启用时同名会互相
 * 覆盖（实测头行 padding、关闭钮、周历都被对方的样式表抢走），故这里刻意不复用它的类名。
 *
 * 结构：
 *   拖动横杠（hover 才现，不占布局）
 *   头行：近 7 天周历（今天在最左）+ 日期
 *   三栏：左 = 入口行；中 = 白卡空态；右 = 紫卡（当前形态 / 换形态）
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
  /** 副本名，右栏显示「当前：副本名 · 形态」 */
  copyName?: string;
  /** 右栏形态下拉：直接切到另一种宿主 */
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
    this.installTilt(root);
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
    if (el) el.textContent = `当前：${this.copyName} · ${label}`;
  }

  /** 当前形态：同步右栏下拉与「当前：…」 */
  setHost(kind: string, label: string): void {
    this.hostKind = kind;
    this.setHostLabel(label);
    const select = this.root?.querySelector<HTMLSelectElement>('.bzhm-shape');
    if (select && select.value !== kind) select.value = kind;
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
                  ${shapesForUi().map(([kind, label]) => `<option value="${kind}"${kind === this.hostKind ? ' selected' : ''}>${label}</option>`).join('')}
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
        + `<i></i><span class="bzhm-wk-n">${wd}</span></div>`,
      );
    }
    return out.join('');
  }

  private dateText(): string {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} `
      + `周${WEEKDAYS[(now.getDay() + 6) % 7]} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }

  /** 右栏提示卡：3D 倾斜 + 跟手光斑（bz 首页预告卡同款动效） */
  private installTilt(root: HTMLElement): void {
    const card = root.querySelector<HTMLElement>('.bzhm-pr');
    if (!card) return;
    card.classList.add('bzhm-tilt');
    const glare = document.createElement('div');
    glare.className = 'bzhm-glare';
    card.appendChild(glare);
    if (!(window.matchMedia?.('(hover: hover)').matches ?? false)) return;
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / Math.max(1, r.width);
      const py = (e.clientY - r.top) / Math.max(1, r.height);
      card.style.setProperty('--gx', `${Math.round(px * 100)}%`);
      card.style.setProperty('--gy', `${Math.round(py * 100)}%`);
      card.style.transform = `perspective(700px) rotateX(${((0.5 - py) * 6).toFixed(2)}deg) rotateY(${((px - 0.5) * 6).toFixed(2)}deg)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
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
      <span class="bzhm-empty-d">其他插件可用 <code>window.bzHome.register({ id, name, icon, command })</code> 注册；装了 bz 会自动收它的域入口。</span>
    </div>`;
  }

  private bind(root: HTMLElement): void {
    const closeBtn = root.querySelector<HTMLElement>('.bzhm-close');
    if (closeBtn) setIcon(closeBtn, 'x');
    const copyBtn = root.querySelector<HTMLElement>('.bzhm-copy');
    if (copyBtn) setIcon(copyBtn, 'copy');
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
    root.querySelector<HTMLSelectElement>('.bzhm-shape')?.addEventListener('change', (e) => {
      const select = e.target as HTMLSelectElement;
      this.api.place?.(select.value);
    });
    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-home-copy]')) {
        this.api.duplicate?.();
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

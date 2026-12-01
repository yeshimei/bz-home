/**
 * 入口面板：Home 唯一的内容形态——一张「入口清单」。
 *
 * 浮窗按 bz 内容首页的版式复刻：同样的 880×680 面板、同样的周历头行、
 * 同样的三栏 grid（入口列 / 主区 / 提示卡）、同样的入口行与字号。
 * 差别只在内容：入口来自 EntryRegistry，不承载任何域的内容。
 *
 * 结构：
 *   横杠（拖动换停靠形态）
 *   头行：本周周历 + 日期（与 bz 首页同款）
 *   三栏：左 = 入口行列表；中 = 白卡空态；右 = 紫卡（当前形态与换形态提示）
 */
import { setIcon } from 'obsidian';
import type { BzHomeEntry } from './registry';

export interface PanelApi {
  entries(): BzHomeEntry[];
  run(entry: BzHomeEntry): void;
  /** 行尾灰字：外部插件的安装状态优先于副题 */
  badge?(entry: BzHomeEntry): string;
  /** 该行是否灰化（外部插件没装好） */
  dim?(entry: BzHomeEntry): boolean;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export class Panel {
  root: HTMLElement | null = null;
  private api: PanelApi;
  private query = '';
  private hostLabel = '浮窗';
  private selectedDay = 0;

  constructor(api: PanelApi) {
    this.api = api;
  }

  /** 建根（幂等）；返回内容根 */
  ensure(): HTMLElement {
    if (this.root?.isConnected) return this.root;
    const root = document.createElement('div');
    root.className = 'bz-home-host';
    root.innerHTML = this.frameHtml();
    this.root = root;
    this.bind(root);
    this.paintWeek();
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
    const el = this.root?.querySelector<HTMLElement>('.bz-home-now');
    if (el) el.textContent = `当前：${label}`;
  }

  /** 重新渲染（注册表变化 / 搜索 / 显示时） */
  render(): void {
    const root = this.root;
    if (!root) return;
    const list = root.querySelector<HTMLElement>('.bz-home-entries');
    if (!list) return;
    const all = this.api.entries();
    const q = this.query.trim().toLowerCase();
    const shown = q
      ? all.filter((e) => e.name.toLowerCase().includes(q) || (e.desc || '').toLowerCase().includes(q))
      : all;
    const count = root.querySelector<HTMLElement>('.bz-home-n');
    if (count) count.textContent = String(shown.length);
    if (!shown.length) {      list.innerHTML = this.emptyHtml(q, all.length);
      const empty = list.querySelector<HTMLElement>('.bz-home-empty');
      if (empty) setIcon(empty.querySelector('.bz-home-empty-ic') as HTMLElement, q ? 'search-x' : 'inbox');
      return;
    }
    list.innerHTML = shown.map((e) => this.entryHtml(e)).join('');
    for (const btn of Array.from(list.querySelectorAll<HTMLElement>('.bz-home-erow'))) {
      const id = btn.dataset.entryId || '';
      const entry = all.find((e) => e.id === id);
      if (entry) setIcon(btn.querySelector('.bz-home-eic') as HTMLElement, entry.icon || 'box');
    }
  }

  /* ---------------- 内部 ---------------- */

  private frameHtml(): string {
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

  private weekHtml(): string {
    return WEEKDAYS.map((name, i) => `
      <button type="button" class="bz-home-wk" data-day="${i}" aria-label="周${name}">
        <span class="bz-home-wk-n">${name}</span><i></i>
      </button>`).join('');
  }

  private dateText(): string {
    const now = new Date();
    const label = `周${WEEKDAYS[(now.getDay() + 6) % 7]}`;
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${label} · ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  /** 今天高亮（与 bz 首页同一套类名：--hit 有动静 / --sel 选中） */
  private paintWeek(): void {
    const today = (new Date().getDay() + 6) % 7;
    this.selectedDay = today;
    this.root?.querySelectorAll<HTMLElement>('.bz-home-wk').forEach((el) => {
      const day = Number(el.dataset.day || 0);
      el.classList.toggle('bz-home-wk--sel', day === today);
    });
  }

  /** 右栏提示卡：3D 倾斜 + 跟手光斑（bz 首页明天预告卡同款动效） */
  private installTilt(root: HTMLElement): void {
    const card = root.querySelector<HTMLElement>('.bz-home-pr');
    if (!card) return;
    card.classList.add('bz-hm-tilt');
    const glare = document.createElement('div');
    glare.className = 'bz-hm-glare';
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

  private entryHtml(e: BzHomeEntry): string {
    const dim = this.api.dim?.(e) === true;
    const badge = this.api.badge?.(e) || e.desc || '';
    return `
      <button type="button" class="bz-home-erow${dim ? ' bz-home-erow--dim' : ''}" role="listitem" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bz-home-dot${dim ? ' bz-home-dot--off' : ''}" aria-hidden="true"></span>
        <span class="bz-home-eic"${e.color ? ` style="color:${escapeAttr(e.color)}"` : ''} aria-hidden="true"></span>
        <span class="bz-home-enm">${escapeHtml(e.name)}</span>
        <span class="bz-home-ect">${escapeHtml(badge)}</span>
      </button>`;
  }

  private emptyHtml(q: string, total: number): string {
    if (total > 0 && q) {
      return `<div class="bz-home-empty"><span class="bz-home-empty-ic"></span><span class="bz-home-empty-t">没有匹配「${escapeHtml(q)}」的入口</span></div>`;
    }
    return `<div class="bz-home-empty">
      <span class="bz-home-empty-ic"></span>
      <span class="bz-home-empty-t">还没有入口</span>
      <span class="bz-home-empty-d">其他插件可用 <code>window.bzHome.register({ id, name, icon, command })</code> 注册；装了 bz 会自动收它的域入口。</span>
    </div>`;
  }

  private bind(root: HTMLElement): void {
    const closeBtn = root.querySelector<HTMLElement>('.bz-home-close');
    if (closeBtn) setIcon(closeBtn, 'x');
    root.querySelectorAll<HTMLElement>('.bz-home-wk').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedDay = Number(el.dataset.day || 0);
        root.querySelectorAll<HTMLElement>('.bz-home-wk').forEach((x) => {
          x.classList.toggle('bz-home-wk--sel', x === el);
        });
      });
    });
    root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.bz-home-erow') as HTMLElement | null;
      if (!btn) return;
      const id = btn.dataset.entryId || '';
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

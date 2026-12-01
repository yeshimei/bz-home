/**
 * 入口面板：Home 唯一的内容形态——一张「入口清单」。
 *
 * 结构：
 *   横杠（拖动换停靠形态）
 *   头行：标题 + 入口数 + 搜索
 *   主体：入口卡（图标 / 名称 / 副题），窄容器自动单列
 *   脚注：随当前形态改文案
 *
 * 面板不绑定数据：入口由 EntryRegistry 供给，点击动作由宿主注入。
 */
import { setIcon } from 'obsidian';
import type { BzHomeEntry } from './registry';

export interface PanelApi {
  entries(): BzHomeEntry[];
  run(entry: BzHomeEntry): void;
}

export class Panel {
  root: HTMLElement | null = null;
  private api: PanelApi;
  private query = '';
  private hostLabel = '自由浮窗';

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
    const el = this.root?.querySelector<HTMLElement>('.bz-home-foot');
    if (el) el.textContent = this.footText();
  }

  /** 重新渲染（注册表变化 / 搜索 / 显示时） */
  render(): void {
    const root = this.root;
    if (!root) return;
    const grid = root.querySelector<HTMLElement>('.bz-home-grid');
    const count = root.querySelector<HTMLElement>('.bz-home-count');
    if (!grid) return;
    const all = this.api.entries();
    const q = this.query.trim().toLowerCase();
    const shown = q
      ? all.filter((e) => e.name.toLowerCase().includes(q) || (e.desc || '').toLowerCase().includes(q))
      : all;
    if (count) {
      count.textContent = q ? `${shown.length}/${all.length}` : String(all.length);
    }
    if (!shown.length) {
      grid.innerHTML = this.emptyHtml(q, all.length);
      const empty = grid.querySelector<HTMLElement>('.bz-home-empty');
      if (empty) setIcon(empty.querySelector('.bz-home-empty-ic') as HTMLElement, q ? 'search-x' : 'inbox');
      return;
    }
    grid.innerHTML = shown.map((e) => this.entryHtml(e)).join('');
    for (const btn of Array.from(grid.querySelectorAll<HTMLElement>('.bz-home-entry'))) {
      const id = btn.dataset.entryId || '';
      const entry = all.find((e) => e.id === id);
      if (entry) setIcon(btn.querySelector('.bz-home-entry-ic') as HTMLElement, entry.icon || 'box');
    }
  }

  focusSearch(): void {
    this.root?.querySelector<HTMLInputElement>('.bz-home-search-input')?.focus();
  }

  /* ---------------- 内部 ---------------- */

  private frameHtml(): string {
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

  private footText(): string {
    const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 768px)').matches;
    return narrow ? `当前：${this.hostLabel}` : `当前：${this.hostLabel} · 拖住顶部横杠可换位置`;
  }

  private entryHtml(e: BzHomeEntry): string {
    return `
      <button type="button" class="bz-home-entry" role="listitem" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bz-home-entry-ic" aria-hidden="true"></span>
        <span class="bz-home-entry-main">
          <span class="bz-home-entry-name">${escapeHtml(e.name)}</span>
          ${e.desc ? `<span class="bz-home-entry-desc">${escapeHtml(e.desc)}</span>` : ''}
        </span>
        <span class="bz-home-entry-go" aria-hidden="true">↗</span>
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
    const head = root.querySelector<HTMLElement>('.bz-home-search-ic');
    if (head) setIcon(head, 'search');
    const closeBtn = root.querySelector<HTMLElement>('.bz-home-close');
    if (closeBtn) setIcon(closeBtn, 'x');
    const input = root.querySelector<HTMLInputElement>('.bz-home-search-input');
    input?.addEventListener('input', () => {
      this.query = input.value;
      this.render();
    });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        input.value = '';
        this.query = '';
        this.render();
        e.stopPropagation();
        return;
      }
      if (e.key === 'Enter') {
        const first = root.querySelector<HTMLElement>('.bz-home-entry');
        if (first) first.click();
      }
    });
    root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.bz-home-entry') as HTMLElement | null;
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

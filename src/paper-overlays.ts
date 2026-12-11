/**
 * 纸感弹层：添加入口 / 设置。
 *
 * 不继承 Obsidian 原生 Modal 的外壳：层挂在 body，样式全部走 bzhm-mdl-*，
 * 这样边框、阴影、间距才能和 design/forms-prototype.html 对齐。
 */
import { App, Notice, setIcon } from 'obsidian';
import type BzHomePlugin from './main';
import type { IslandAppGroup } from './main';
import { entryGlyphHtml, hasIcon, iconHtml } from './panel';
import { ConfirmModal } from './confirm-modal';
import { aboutPageHTML, type AboutState, type AboutView, type LogView, type PageLinks } from './pages';
import { t } from './i18n';
import { REPO_URL, RELEASES_URL } from './data/plugin-update';
import type { EntryTargetKind } from './registry';
import {
  TARGET_COLOR,
  TARGET_ICON,
  descFromLink,
  entrySubText,
  isSafeExternalUrl,
  nameFromLink,
  nameFromPath,
  targetOf,
} from './targets';
import type { IndexEntry, IndexKind } from './vault-index';
import { debounce } from './vault-index';
import { badgeCount, type ArbiterResult } from './surface/arbiter';
import { sceneOfCard, sceneSpec } from './surface/scene-kit';
import type { SurfaceEntry } from './surface/registry';

interface AddCandidate {
  key: string;
  kind: EntryTargetKind;
  name: string;
  color: string;
  icon: string;
  /** 第二行：路径 / 链接 */
  sourceText: string;
  tag: string;
  desc?: string;
  path?: string;
  url?: string;
  /** 命令入口：Obsidian 命令 id */
  command?: string;
}

interface AddGroup {
  id: string;
  n: string;
  items: AddCandidate[];
}

/** 结果分组顺序：笔记 → 图片 → 视频 → 音频 → PDF → 脚本 → 其他文件 */
const GROUP_ORDER: Array<{ index: IndexKind; kind: EntryTargetKind; n: string; tag: string }> = [
  { index: 'note', kind: 'note', n: '笔记', tag: 'Markdown' },
  { index: 'image', kind: 'image', n: '图片', tag: '图片' },
  { index: 'video', kind: 'video', n: '视频', tag: '视频' },
  { index: 'audio', kind: 'audio', n: '音频', tag: '音频' },
  { index: 'pdf', kind: 'file', n: 'PDF', tag: 'PDF' },
  { index: 'script', kind: 'script', n: '脚本', tag: '脚本' },
  { index: 'file', kind: 'file', n: '文件', tag: '文件' },
];

const SPLIT_KEY = 'bz-home-panel-split';

/**
 * 灵动岛应用清单的稳定顺序。内置三项先写死：它们没连上 BSP 时也要在设置里
 * 有一行，用户才知道「装了但还没接入」；第三方只从运行中的 provider 里长。
 */
const BUILTIN_ISLAND_APPS = [
  { id: 'bz-reader', name: 'BZ Reader', icon: 'book-open', color: '#C9A46B', sub: '读书时把书名、章节和进度送上来' },
  { id: 'bz-review', name: 'BZ Review', icon: 'repeat', color: '#7C5CD6', sub: '到期复习还没接入灵动岛' },
  { id: 'bz-bill', name: 'BZ Bill', icon: 'wallet', color: '#5F7F57', sub: '记账与流水还没接入灵动岛' },
] as const;

interface IslandAppView {
  id: string;
  name: string;
  vendor: 'bz' | 'third';
  version: string;
  icon: string;
  color: string;
  sub: string;
  integrated: boolean;
  allowed: boolean;
  pending: boolean;
  cards: number;
  installed: boolean;
}

function escapeHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function swatch(color: string): string {
  return `style="color:${escapeHtml(color)};background:color-mix(in srgb, ${escapeHtml(color)} 12%, transparent)"`;
}

/**
 * 只负责纸感层本身；一个面板副本一个实例。
 * add/settings 共用同一个 layer，来回切换时保留「返回上一层」。
 */
export class PaperOverlay {
  private app: App;
  private plugin: BzHomePlugin;
  private copyId: string;
  private layer: HTMLElement | null = null;
  private mode: 'add' | 'settings' | null = null;
  private returnTo: 'add' | 'settings' | null = null;
  private addQuery = '';
  private setTab = 'general';
  /** 灵动岛的二级页：空 = 应用列表，否则是某个应用的内页 */
  private islandAppId = '';
  private islandFilter: 'all' | 'builtin' | 'third' = 'all';
  private islandRevokeConfirm = false;
  private islandFootTimer = 0;
  /** 设置页「关于」的内部二级页 / 更新日志的视图与版本下标 */
  private aboutView: AboutView = 'home';
  private logView: LogView = 'log';
  private logIndex = 0;
  private settingsScroll = 0;
  private addResultsScroll = 0;
  /** 结果分批渲染：首屏 20 条，滚到底追加 20 条 */
  private addRendered = 20;
  private addCustom: AddCandidate | null = null;
  private addGroups: AddGroup[] = [];
  private addTruncated = false;
  private searchDebounced = debounce(() => {
    if (this.mode !== 'add' || !this.layer) return;
    this.refreshAddResults();
  }, 140);
  private onLayerClick = (e: MouseEvent): void => this.handleClick(e);
  private onLayerInput = (e: Event): void => this.handleInput(e);
  private onLayerChange = (e: Event): void => this.handleChange(e);
  private onLayerScroll = (e: Event): void => this.handleScroll(e);
  private onLayerKey = (e: KeyboardEvent): void => this.handleKey(e);
  private onLayerPointerDown = (e: PointerEvent): void => this.startEntryDrag(e);
  private onDragMove = (e: PointerEvent): void => this.moveEntryDrag(e);
  private onDragUp = (): void => this.endEntryDrag();
  private dragEntry: HTMLElement | null = null;
  private dragList: HTMLElement | null = null;
  private lastAdded: string | null = null;
  /** 打开弹层前的触发元素：关闭后把焦点还回面板，不让焦点落在背景 Obsidian */
  private triggerEl: HTMLElement | null = null;

  constructor(app: App, plugin: BzHomePlugin, copyId: string) {
    this.app = app;
    this.plugin = plugin;
    this.copyId = copyId;
  }

  openAdd(back: 'settings' | null = null, opts: { quiet?: boolean } = {}): void {
    this.returnTo = back;
    this.mode = 'add';
    this.addQuery = '';
    this.addRendered = 20;
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }

  /** 文件菜单 / 当前笔记：直接带着路径打开，落在路径匹配那一行 */
  openAddForPath(path: string, back: 'settings' | null = null, opts: { quiet?: boolean } = {}): void {
    this.returnTo = back;
    this.mode = 'add';
    this.addQuery = path;
    this.addRendered = 20;
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }

  openSettings(tab = 'general', back: 'add' | null = null, opts: { quiet?: boolean } = {}): void {
    this.returnTo = back;
    this.mode = 'settings';
    this.setTab = tab;
    this.islandAppId = '';
    this.islandRevokeConfirm = false;
    if (tab !== 'about') this.aboutView = 'home';
    this.settingsScroll = 0;
    if (tab === 'island') this.plugin.copies.get(this.copyId)?.host.collapseIsland();
    this.mount(this.settingsHTML(), opts);
  }

  /** 直接落到「关于」的某个二级页：更新提示 / 首开日志都走这里 */
  openAbout(view: AboutView = 'home', logView: LogView = 'log'): void {
    this.aboutView = view;
    this.logView = logView;
    this.logIndex = 0;
    this.openSettings('about', null, { quiet: true });
  }

  /** 复制 QQ 群号：入口面板 / 关于页共用，复制完在按钮上回一句 */
  private async copyQqGroup(): Promise<void> {
    const group = this.plugin.qqGroupNumber();
    try {
      await navigator.clipboard.writeText(group);
      new Notice(t('已复制 QQ 群号 {group}', { group }));
    } catch {
      new Notice(t('复制失败，群号是 {group}', { group }));
    }
  }

  /** 面板销毁 / 插件卸载：只收层，不再按「返回上一层」跳回去 */
  dispose(): void {
    this.returnTo = null;
    this.triggerEl = null;
    this.destroyLayer();
  }

  close(): void {
    const back = this.returnTo;
    this.destroyLayer();
    this.restoreTriggerFocus();
    // add ↔ settings 来回属于整窗换：复用层外壳，跳过入场动画
    if (back === 'settings') this.openSettings('general', null, { quiet: true });
    else if (back === 'add') this.openAdd(null, { quiet: true });
  }

  /* ---------------- 层 ---------------- */

  private mount(html: string, opts: { quiet?: boolean } = {}): void {
    const mode = this.mode;
    this.destroyLayer();
    this.mode = mode;
    const layer = document.createElement('div');
    layer.className = 'bzhm-mdl-layer';
    if (opts.quiet) layer.classList.add('bzhm-is-quiet');
    layer.setAttribute('data-bzhm-mdl', this.mode || '');
    layer.innerHTML = html;
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onLayerClick);
    layer.addEventListener('input', this.onLayerInput);
    layer.addEventListener('change', this.onLayerChange);
    // scroll 事件不冒泡：父层用捕获阶段接收中段容器的滚动
    layer.addEventListener('scroll', this.onLayerScroll, true);
    layer.addEventListener('pointerdown', this.onLayerPointerDown);
    document.addEventListener('keydown', this.onLayerKey, true);
    this.hydrateIcons(layer);
    this.captureTrigger();
    this.focusOnOpen();
  }

  private destroyLayer(): void {
    this.cancelEntryDrag();
    if (!this.layer) return;
    this.layer.removeEventListener('click', this.onLayerClick);
    this.layer.removeEventListener('input', this.onLayerInput);
    this.layer.removeEventListener('change', this.onLayerChange);
    this.layer.removeEventListener('scroll', this.onLayerScroll, true);
    this.layer.removeEventListener('pointerdown', this.onLayerPointerDown);
    document.removeEventListener('keydown', this.onLayerKey, true);
    this.layer.remove();
    this.layer = null;
    this.mode = null;
  }

  private hydrateIcons(root: HTMLElement): void {
    for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-bz-lucide]'))) {
      setIcon(slot, slot.dataset.bzLucide || 'box');
    }
  }

  private focusAddSearch(): void {
    window.setTimeout(() => {
      this.layer?.querySelector<HTMLInputElement>('[data-add-search]')?.focus();
    }, 0);
  }

  /* ---------------- 焦点：陷阱 / 还原 ---------------- */

  private static FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [href], [tabindex]:not([tabindex="-1"])';

  private focusableInLayer(): HTMLElement[] {
    if (!this.layer) return [];
    return Array.from(this.layer.querySelectorAll<HTMLElement>(PaperOverlay.FOCUSABLE))
      .filter((el) => el === document.activeElement || el.offsetParent !== null);
  }

  /** 记录打开弹层时的焦点元素，关闭后还回去；拿不到就回面板根 */
  private captureTrigger(): void {
    const active = document.activeElement as HTMLElement | null;
    this.triggerEl = active && active !== document.body && typeof active.focus === 'function' ? active : null;
  }

  private restoreTriggerFocus(): void {
    const trigger = this.triggerEl;
    this.triggerEl = null;
    if (trigger && trigger.isConnected) {
      trigger.focus();
      return;
    }
    const root = this.plugin.copies.get(this.copyId)?.panel.get();
    const btn = root?.querySelector<HTMLElement>('[data-settings-open], [data-add]');
    (btn ?? root)?.focus?.();
  }

  /** 首焦：添加落搜索框；设置落当前导航标签，避免直接停在头行关闭钮上 */
  private focusOnOpen(): void {
    window.setTimeout(() => {
      if (!this.layer) return;
      if (this.mode === 'add') {
        this.layer.querySelector<HTMLInputElement>('[data-add-search]')?.focus();
        return;
      }
      const first = this.layer.querySelector<HTMLElement>('[data-set-tab].bzhm-is-on')
        ?? this.layer.querySelector<HTMLElement>('[data-set-tab]')
        ?? this.focusableInLayer()[0];
      first?.focus();
    }, 0);
  }

  /** 重绘前记下当前控件 key，重绘后按 key 把焦点还到同一个控件 */
  private captureFocusKey(): string | null {
    const el = document.activeElement as HTMLElement | null;
    if (!el || !this.layer?.contains(el)) return null;
    const toggle = el.closest<HTMLElement>('[data-set-toggle]');
    if (toggle?.dataset.setToggle) return `t:${toggle.dataset.setToggle}`;
    const seg = el.closest<HTMLElement>('[data-set-seg]');
    if (seg?.dataset.setSeg) return `s:${seg.dataset.setSeg}:${seg.dataset.value || ''}`;
    const tab = el.closest<HTMLElement>('[data-set-tab]');
    if (tab?.dataset.setTab) return `tab:${tab.dataset.setTab}`;
    return null;
  }

  private restoreFocus(key: string | null): void {
    if (!key || !this.layer) return;
    const sep = key.indexOf(':');
    const kind = key.slice(0, sep);
    const rest = key.slice(sep + 1);
    let el: HTMLElement | null = null;
    if (kind === 't') {
      el = this.layer.querySelector(`[data-set-toggle="${this.cssEscape(rest)}"]`);
    } else if (kind === 's') {
      const ci = rest.indexOf(':');
      const k = rest.slice(0, ci);
      const v = rest.slice(ci + 1);
      el = this.layer.querySelector(`[data-set-seg="${this.cssEscape(k)}"][data-value="${this.cssEscape(v)}"]`);
    } else if (kind === 'tab') {
      el = this.layer.querySelector(`[data-set-tab="${this.cssEscape(rest)}"]`);
    }
    el?.focus({ preventScroll: true });
  }

  private cssEscape(s: string): string {
    return typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/"/g, '\\"');
  }

  /* ---------------- 入口排序 ---------------- */

  /** 按住设置页入口行的抓手拖动：只改 DOM 顺序，松手才落盘，列表不重画、滚动位置不动 */
  private startEntryDrag(e: PointerEvent): void {
    if (e.button !== 0) return;
    const grip = (e.target as Element).closest('.bzhm-set-grip');
    if (!grip) return;
    const row = grip.closest<HTMLElement>('.bzhm-set-entry');
    const list = row?.parentElement;
    if (!row || !list) return;
    e.preventDefault();
    this.cancelEntryDrag();
    this.dragEntry = row;
    this.dragList = list;
    row.classList.add('bzhm-set-entry--drag');
    document.addEventListener('pointermove', this.onDragMove);
    document.addEventListener('pointerup', this.onDragUp);
    document.addEventListener('pointercancel', this.onDragUp);
  }

  private moveEntryDrag(e: PointerEvent): void {
    const row = this.dragEntry;
    const list = this.dragList;
    if (!row || !list) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const over = hit?.closest<HTMLElement>('.bzhm-set-entry') ?? null;
    if (over && over !== row && over.parentElement === list) {
      const rect = over.getBoundingClientRect();
      list.insertBefore(row, e.clientY < rect.top + rect.height / 2 ? over : over.nextSibling);
    }
    // 拖到列表上下边缘时自己滚，长列表不用先松手再滚
    const box = list.getBoundingClientRect();
    if (e.clientY < box.top + 28) list.scrollTop -= 12;
    else if (e.clientY > box.bottom - 28) list.scrollTop += 12;
  }

  private endEntryDrag(): void {
    const row = this.dragEntry;
    const list = this.dragList;
    if (row && list) {
      const ids = Array.from(list.querySelectorAll<HTMLElement>('.bzhm-set-entry'))
        .map((el) => el.dataset.entryId || '')
        .filter(Boolean);
      this.plugin.setEntryOrder(ids);
    }
    this.cancelEntryDrag();
  }

  private cancelEntryDrag(): void {
    document.removeEventListener('pointermove', this.onDragMove);
    document.removeEventListener('pointerup', this.onDragUp);
    document.removeEventListener('pointercancel', this.onDragUp);
    this.dragEntry?.classList.remove('bzhm-set-entry--drag');
    this.dragEntry = null;
    this.dragList = null;
  }

  /* ---------------- 添加 ---------------- */

  private addHTML(): string {
    return `<div class="bzhm-mdl-card bzhm-mdl-card--add" role="dialog" aria-modal="true" aria-label="${t('添加')}">
      ${this.modalHead(t('添加'))}
      <div class="bzhm-add-shell">
        <section class="bzhm-add-pane">
          <div class="bzhm-mdl-search">${iconHtml('search', 14)}<input data-add-search type="search" value="${escapeHtml(this.addQuery)}" placeholder="${t('搜索笔记、文件、命令（Ctrl+P 全集），或粘贴 obsidian:// 链接 / 库内路径…')}" aria-label="${t('搜索或粘贴链接、路径')}" autofocus></div>
          <div class="bzhm-add-results bzhm-noscroll" data-add-results>${this.addResultsHTML()}</div>
          <div class="bzhm-add-added">
            <div class="bzhm-add-added-head"><span class="bzhm-lbl">${t('已添加')}</span><span class="bzhm-add-cnt"><span data-added-count>${this.plugin.entriesFor(this.copyId).length}</span> ${t('个')}</span>
              <button type="button" class="bzhm-mdl-link" data-open-settings="entries">${t('管理')}</button></div>
            <div class="bzhm-add-chips bzhm-noscroll">${this.addChipsHTML()}</div>
          </div>
        </section>
      </div>
      <div class="bzhm-mdl-foot"><span class="bzhm-add-safe">${t('仅库内 .js，运行前确认 · 链接限 http(s)/obsidian')}</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>${t('完成')}</button></div>
    </div>`;
  }

  private addChipsHTML(): string {
    const entries = this.plugin.entriesFor(this.copyId);
    return entries.map((e) => {
      const color = e.color || '#6E56CF';
      return `<span class="bzhm-add-chip"><i style="background:${escapeHtml(color)}"></i>${escapeHtml(e.name)}</span>`;
    }).join('');
  }

  /** 计算当前查询的候选：链接行置顶，其余按类型分组；结果上限 50，超限标记截断 */
  private computeAddResults(): void {
    const q = this.addQuery.trim();
    this.addCustom = this.linkCandidate(q);
    const groups: AddGroup[] = GROUP_ORDER.map((g) => ({ id: g.index, n: t(g.n), items: [] }));
    const byId = new Map(groups.map((g) => [g.id, g]));
    // 命令是 Ctrl+P 的全集，只在有查询时出现：空查询下列 200 条会把笔记和文件挤没。
    const commands: AddGroup = {
      id: 'command',
      n: t('命令'),
      items: q ? this.commandCandidates(q).filter((c) => !this.alreadyAdded(c)) : [],
    };
    if (commands.items.length) groups.unshift(commands);
    const push = (entry: IndexEntry): void => {
      const meta = GROUP_ORDER.find((g) => g.index === entry.kind) || GROUP_ORDER[GROUP_ORDER.length - 1];
      const cand = this.candidateFromIndex(entry, meta);
      if (this.alreadyAdded(cand)) return;
      byId.get(meta.index)?.items.push(cand);
    };

    if (q) {
      const hits = this.plugin.vaultIndex.search(q, 50);
      this.addTruncated = hits.length >= 50;
      for (const h of hits) push(h.entry);
      // 直接给出的库内路径：子串打分没命中也放进来
      const direct = this.plugin.vaultIndex.byPath(q);
      if (direct && !hits.some((h) => h.entry.path === direct.path)) push(direct);
    } else {
      this.addTruncated = false;
      const recent = this.app.vault.getFiles()
        .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0))
        .slice(0, 20);
      for (const f of recent) {
        const entry = this.plugin.vaultIndex.byPath(f.path);
        if (entry) push(entry);
      }
    }
    this.addGroups = groups.filter((g) => g.items.length > 0);
  }

  /**
   * 全部 Obsidian 命令：与 Ctrl+P 同源（app.commands），按「完全命中 → 前缀 →
   * 名称包含 → id 包含」排序。插件自己的命令也在里面，加入口后就是普通命令入口。
   */
  private commandCandidates(q: string): AddCandidate[] {
    const api = (this.app as unknown as { commands?: { commands?: Record<string, unknown>; listCommands?: () => unknown[] } }).commands;
    if (!api) return [];
    let list: unknown[] = [];
    try {
      list = typeof api.listCommands === 'function'
        ? api.listCommands()
        : Object.values(api.commands || {});
    } catch {
      list = Object.values(api.commands || {});
    }
    const needle = q.toLowerCase();
    const scored: Array<{ score: number; id: string; name: string; icon?: string }> = [];
    for (const raw of list) {
      const item = raw as { id?: unknown; name?: unknown; icon?: unknown };
      const id = typeof item?.id === 'string' ? item.id : '';
      const name = typeof item?.name === 'string' ? item.name : '';
      if (!id || !name) continue;
      const n = name.toLowerCase();
      const i = id.toLowerCase();
      let score = -1;
      if (n === needle || i === needle) score = 0;
      else if (n.startsWith(needle)) score = 1;
      else if (n.includes(needle)) score = 2;
      else if (i.includes(needle)) score = 3;
      if (score < 0) continue;
      scored.push({ score, id, name, icon: typeof item.icon === 'string' ? item.icon : undefined });
    }
    scored.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    return scored.slice(0, 40).map((c) => ({
      key: `command:${c.id}`,
      kind: 'command' as EntryTargetKind,
      name: c.name,
      color: '#4C6FD6',
      icon: 'terminal',
      sourceText: c.id,
      tag: t('命令'),
      desc: t('命令 · {id}', { id: c.id }),
      command: c.id,
    }));
  }

  private candidateFromIndex(
    entry: IndexEntry,
    meta: { kind: EntryTargetKind; tag: string },
  ): AddCandidate {
    const epub = entry.ext === 'epub';
    const kind: EntryTargetKind = epub ? 'file' : meta.kind;
    return {
      key: `file:${entry.path}`,
      kind,
      name: nameFromPath(entry.name),
      color: epub ? '#2F9E5F' : (TARGET_COLOR[kind] || '#6E56CF'),
      icon: epub ? 'book' : (TARGET_ICON[kind] || 'box'),
      sourceText: entry.path,
      tag: epub ? 'EPUB' : t(meta.tag),
      desc: entry.path,
      path: entry.path,
    };
  }

  private addResultsHTML(): string {
    this.computeAddResults();
    const parts: string[] = [];
    if (this.addCustom) {
      parts.push(`<div class="bzhm-add-query">${this.addRowHTML(this.addCustom, true)}</div>`);
    }
    let budget = this.addRendered;
    for (const g of this.addGroups) {
      if (budget <= 0) break;
      const slice = g.items.slice(0, budget);
      budget -= slice.length;
      if (!slice.length) continue;
      parts.push(this.addGroupHTML(g, slice, g.items.length));
    }
    if (this.addTruncated) parts.push(`<div class="bzhm-add-truncated">${t('继续输入缩小范围')}</div>`);
    if (!parts.length) parts.push(`<div class="bzhm-add-empty">${t('没有找到')}</div>`);
    return parts.join('');
  }

  private addGroupHTML(g: AddGroup, items: AddCandidate[], total: number): string {
    return `<div class="bzhm-add-group" data-add-group="${g.id}">
      <div class="bzhm-add-group-head"><span class="bzhm-lbl">${escapeHtml(g.n)}</span><span class="bzhm-add-meta">${total}</span></div>
      ${items.map((c) => this.addRowHTML(c, false)).join('')}
    </div>`;
  }

  private addRowHTML(c: AddCandidate, custom: boolean): string {
    return `<div class="bzhm-add-row${custom ? ' bzhm-add-row--query' : ''}" data-add-key="${escapeHtml(c.key)}"${custom ? ' data-add-custom' : ''} data-kind="${c.kind}">
      <span class="bzhm-add-ic" ${swatch(c.color)}>${iconHtml(c.icon, 16)}</span>
      <div class="bzhm-add-main"><div class="bzhm-add-name"><b>${escapeHtml(c.name)}</b><span class="bzhm-add-tag" style="color:${escapeHtml(c.color)};background:color-mix(in srgb, ${escapeHtml(c.color)} 9%, transparent)">${escapeHtml(c.tag)}</span></div>
        <span>${escapeHtml(c.sourceText)}</span></div>
      <button type="button" class="bzhm-add-btn" data-add-action>${iconHtml('plus', 12)}<span>${t('添加')}</span></button>
    </div>`;
  }

  private alreadyAdded(c: AddCandidate): boolean {
    const entries = this.plugin.registry.all();
    if (c.command) return entries.some((e) => targetOf(e)?.kind === 'command' && targetOf(e)?.command === c.command);
    if (c.path) return entries.some((e) => targetOf(e)?.path === c.path);
    if (c.url) return entries.some((e) => targetOf(e)?.url === c.url);
    return false;
  }

  /** 粘贴的链接：http(s) / obsidian / mailto；obsidian:// 执行时走原生协议 */
  private linkCandidate(value: string): AddCandidate | null {
    const v = value.trim();
    if (!v) return null;
    if (!/^(https?|obsidian|mailto):/i.test(v)) return null;
    return {
      key: 'custom',
      kind: 'link',
      name: nameFromLink(v) || t('链接'),
      color: TARGET_COLOR.link,
      icon: TARGET_ICON.link,
      sourceText: descFromLink(v),
      tag: t('链接'),
      desc: descFromLink(v),
      url: v,
    };
  }

  private flatCandidates(): AddCandidate[] {
    return this.addGroups.flatMap((g) => g.items);
  }

  private addCandidate(c: AddCandidate, row: HTMLElement): void {
    let ok = false;
    if (c.kind === 'link' && c.url) {
      if (!isSafeExternalUrl(c.url)) {
        new Notice(t('链接只支持 http(s) / obsidian / mailto'));
        return;
      }
      ok = this.plugin.addEntryFromForm({ name: c.name, kind: 'link', url: c.url, icon: c.icon, color: c.color, desc: c.desc });
    } else if (c.kind === 'command' && c.command) {
      ok = this.plugin.addEntryFromForm({
        name: c.name,
        kind: 'command',
        path: c.command,
        icon: c.icon,
        color: c.color,
        desc: c.desc,
      });
    } else if (c.path) {
      ok = this.plugin.addEntryFromForm({
        name: c.name,
        kind: c.kind,
        path: c.path,
        icon: c.icon,
        color: c.color,
        desc: c.desc,
      });
    }
    if (!ok) return;
    this.lastAdded = c.key;
    row.classList.add('bzhm-is-added');
    this.plugin.renderAll();
    window.setTimeout(() => {
      if (this.mode !== 'add' || !this.layer) return;
      this.refreshAddResults();
    }, 180);
  }

  private refreshAddResults(): void {
    if (!this.layer) return;
    const box = this.layer.querySelector<HTMLElement>('.bzhm-add-results');
    if (box) {
      this.addResultsScroll = box.scrollTop;
      box.innerHTML = this.addResultsHTML();
      this.hydrateIcons(box);
      box.scrollTop = this.addResultsScroll;
    }
    const count = this.layer.querySelector<HTMLElement>('[data-added-count]');
    if (count) count.textContent = String(this.plugin.entriesFor(this.copyId).length);
    const chips = this.layer.querySelector<HTMLElement>('.bzhm-add-chips');
    if (chips) chips.innerHTML = this.addChipsHTML();
  }

  /** 结果滚到底：还有未渲染的就追加一批，保留当前滚动位置 */
  private handleScroll(e: Event): void {
    const box = (e.target as HTMLElement | null)?.closest?.('[data-add-results]') as HTMLElement | null;
    if (!box || !this.layer?.contains(box)) return;
    const total = this.addGroups.reduce((n, g) => n + g.items.length, 0) + (this.addCustom ? 1 : 0);
    if (this.addRendered >= total) return;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 24) {
      this.addRendered += 20;
      const top = box.scrollTop;
      box.innerHTML = this.addResultsHTML();
      this.hydrateIcons(box);
      box.scrollTop = top;
    }
  }

  /* ---------------- 设置 ---------------- */

  private settingsHTML(): string {
    const tabs = [
      { id: 'general', n: t('常规'), i: 'float' },
      { id: 'island', n: t('灵动岛'), i: 'smartphone', c: 'B1' },
      { id: 'entries', n: t('入口'), i: 'grip', c: String(this.plugin.registry.all().length) },
      { id: 'timeline', n: t('时间线'), i: 'graph', c: 'L2' },
      { id: 'about', n: t('关于'), i: 'settings' },
    ];
    return `<div class="bzhm-mdl-card bzhm-mdl-card--set" role="dialog" aria-modal="true" aria-label="${t('设置')}">
      ${this.modalHead(t('设置'))}
      <div class="bzhm-set-shell">
        <nav class="bzhm-set-nav" aria-label="${t('设置分组')}">
          ${tabs.map((tab) => `<button type="button" class="bzhm-set-tab${this.setTab === tab.id ? ' bzhm-is-on' : ''}" data-set-tab="${tab.id}">${this.islandIcon(tab.i, 14)}<span>${tab.n}</span>${tab.c ? `<span class="bzhm-set-count">${tab.c}</span>` : ''}</button>`).join('')}
        </nav>
        <div class="bzhm-set-pane bzhm-noscroll">${this.settingsPaneHTML()}</div>
      </div>
      <div class="bzhm-mdl-foot">
        <span class="bzhm-set-footnote" data-set-footnote>${t('所有改动即时生效')}</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>${t('完成')}</button></div>
    </div>`;
  }

  private settingsPaneHTML(): string {
    if (this.setTab === 'island') return this.islandPaneHTML();
    if (this.setTab === 'entries') return this.entriesPaneHTML();
    if (this.setTab === 'timeline') return this.timelinePaneHTML();
    if (this.setTab === 'about') return this.aboutPaneHTML();
    return this.generalPaneHTML();
  }

  /** 关于页的当前状态：版本、激活、当前二级页、更新检查结果 */
  private aboutState(): AboutState {
    const update = this.plugin.updateInfo();
    return {
      version: this.plugin.manifest.version,
      view: this.aboutView,
      logView: this.logView,
      logIndex: this.logIndex,
      latest: update.latest,
      checking: update.checking,
      checkedAt: update.checkedAt,
      failed: update.failed,
    };
  }

  private aboutPaneHTML(): string {
    return aboutPageHTML(this.aboutState(), this.pageLinks());
  }

  private pageLinks(): PageLinks {
    return {
      repo: REPO_URL,
      video: 'https://www.bilibili.com/video/BV1tK4E6KE1B',
      releases: RELEASES_URL,
      sponsor: 'https://wzyp.cn/shop/IFCEI5I3',
      qqGroup: this.plugin.qqGroupNumber(),
    };
  }

  /** 数据异步到达：只重画关于页，不动其它页签 */
  refreshAbout(): void {
    if (this.mode !== 'settings' || this.setTab !== 'about' || !this.layer) return;
    this.renderSettings(true);
  }

  private generalPaneHTML(): string {
    const pct = this.currentSplitPct();
    const form = this.plugin.defaultForm;
    return `<div class="bzhm-set-pane-head"><h4>${t('常规')}</h4></div>
      <div class="bzhm-set-group"><h5>${t('打开时')}</h5>
        ${this.setRowHTML(t('默认形态'), undefined, this.segmentHTML('form', [
          { v: 'float', n: t('浮窗') },
          { v: 'bottom', n: t('底栏') },
          { v: 'last', n: t('上次') },
        ], form, t('默认形态')))}
        ${this.setRowHTML(t('缩略形态'), undefined, this.switchHTML('hover-expand', this.plugin.hoverExpand, t('缩略形态')))}
        ${this.setRowHTML(t('恢复上次位置'), undefined, this.switchHTML('restore-float', this.plugin.restoreFloat, t('恢复上次位置')))}
      </div>
      <div class="bzhm-set-group"><h5>${t('外观')}</h5>
        ${this.setRowHTML(t('面板头行'), t('周历会按天筛时间线；日期牌与无头不筛'), this.segmentHTML('head', [
          { v: 'plate', n: t('日期牌') },
          { v: 'none', n: t('无头') },
          { v: 'week', n: t('周历') },
        ], this.plugin.headStyle, t('面板头行')))}
        ${this.setRowHTML(t('动效'), undefined, this.segmentHTML('motion', [
          { v: 'full', n: t('完整') },
          { v: 'lite', n: t('轻') },
          { v: 'off', n: t('关') },
        ], this.plugin.motionPref, t('动效档位')))}
        ${this.setRowHTML(t('舒适密度'), undefined, this.switchHTML('density', this.plugin.density === 'comfort', t('舒适密度')))}
      </div>
      <div class="bzhm-set-group"><h5>${t('语言')}</h5>
        ${this.setRowHTML(t('界面语言'), t('默认跟随 Obsidian 的语言；改完立即生效'),
          this.segmentHTML('lang', [
            { v: 'auto', n: t('跟随 Obsidian') },
            { v: 'zh', n: '中文' },
            { v: 'en', n: 'English' },
          ], this.plugin.langPref, t('界面语言')), 'bzhm-set-row--lang')}
      </div>
      <div class="bzhm-set-group"><h5>${t('浮窗尺寸')}</h5>
        ${this.setRowHTML(t('默认尺寸'), undefined, this.segmentHTML('size', [
          { v: '840', n: '840 × 600' },
          { v: '720', n: '720 × 520' },
          { v: 'last', n: t('跟随上次') },
        ], this.plugin.sizePreset, t('默认尺寸预设')))}
        ${this.setRowHTML(t('两栏比例'), t('入口 {a}% · 时间线 {b}%', { a: pct, b: 100 - pct }), `<button type="button" class="bzhm-mdl-link" data-split-reset>${t('复位 46%')}</button>`)}
      </div>
      <div class="bzhm-set-group"><h5>${t('脚本')}</h5>
        ${this.setRowHTML(t('执行脚本前确认'), undefined, this.switchHTML('script-confirm', this.plugin.getData().confirmScripts !== false, t('执行脚本前确认')))}
      </div>`;
  }

  private islandPaneHTML(): string {
    if (this.islandAppId) return this.islandAppPaneHTML(this.islandAppId);
    return this.islandAppListHTML();
  }

  /** 设置页 / 应用内页共用的应用清单：内置固定三项，第三方从运行中的 provider 长出来 */
  /** 设置层的图标：先走面板同一套 20×20，未知名字交给 Lucide 槽位 */
  private islandIcon(name: string, size = 14): string {
    const alias: Record<string, string> = {
      'book-open': 'book',
      'chevron-right': 'chevRight',
      'chevron-left': 'chevLeft',
      'refresh-cw': 'repeat',
      sparkles: 'plugin',
      smartphone: 'phone',
    };
    const next = alias[name] || name;
    if (hasIcon(next)) return iconHtml(next, size);
    return `<span data-bz-lucide="${escapeHtml(name || 'plugin')}" aria-hidden="true"></span>`;
  }

  private islandApps(): IslandAppView[] {    const states = this.plugin.surface.providerStates();
    const providerById = new Map(states.map((state) => [state.provider.id, state]));
    const manifests = (this.app as unknown as {
      plugins?: { manifests?: Record<string, { version?: string } | undefined> };
    }).plugins?.manifests || {};
    const builtin = BUILTIN_ISLAND_APPS.map((app) => {
      const state = providerById.get(app.id);
      const installed = !!manifests[app.id] || !!state;
      const integrated = app.id === 'bz-reader' && installed;
      return {
        id: app.id,
        name: app.name,
        vendor: 'bz' as const,
        version: String(state?.provider.version || manifests[app.id]?.version || ''),
        icon: app.icon,
        color: app.color,
        sub: app.sub,
        integrated,
        allowed: this.plugin.islandAppAllowed(app.id),
        pending: !!state?.pending,
        cards: state?.cards || 0,
        installed,
      };
    });
    const third = states
      .filter((state) => !state.provider.id.startsWith('bz-'))
      .map((state) => ({
        id: state.provider.id,
        name: state.provider.name,
        vendor: 'third' as const,
        version: state.provider.version,
        icon: state.provider.icon || 'box',
        color: state.provider.accent || '#6E56CF',
        sub: `第三方 · ${state.cards > 0 ? `${state.cards} 张卡在岛上` : '已连接'}`,
        integrated: true,
        allowed: state.allowed,
        pending: state.pending,
        cards: state.cards,
        installed: true,
      }));
    return [...builtin, ...third.sort((a, b) => a.name.localeCompare(b.name))];
  }

  private islandStatus(app: IslandAppView): { text: string; cls: string } {
    if (!app.installed) return { text: t('未安装'), cls: 'is-soon' };
    if (!app.integrated) return { text: t('未接入'), cls: 'is-soon' };
    if (!this.plugin.islandEnabled) return { text: t('已暂停'), cls: 'is-paused' };
    if (app.pending) return { text: t('待授权'), cls: 'is-warn' };
    if (!app.allowed) return { text: t('已关闭'), cls: 'is-paused' };
    if (app.cards > 0) return { text: t('正在使用'), cls: 'is-live' };
    return { text: t('已授权'), cls: 'is-live' };
  }

  /**
   * 设置页预览不是另画一颗胶囊，而是把真实岛当前 DOM 克隆进来。
   * 这样标题、副标题、角标、进度环、当前时间和三套皮肤都跟岛上同一份，
   * 不会再出现「预览 02:34，岛上却是另一张卡」的假预览。
   */
  private islandPreviewHTML(): string {
    const live = this.plugin.surface.snapshot();
    const on = this.plugin.islandEnabled;
    const actual = document.querySelector('.bzhm-island:not(.is-preview)') as HTMLElement | null;
    if (on && actual?.isConnected) return this.islandPreviewFromLive(actual, live);
    return this.islandPreviewFallback(live, on);
  }

  private islandPreviewFromLive(actual: HTMLElement, live: ArbiterResult): string {
    const clone = actual.cloneNode(true) as HTMLElement;
    const active = live.active;
    const width = active ? sceneSpec(sceneOfCard(active.card)).compactWidth : 208;

    clone.classList.remove('is-expanded', 'is-hover', 'is-wake', 'is-dragging');
    clone.classList.remove('bz-home-pop-trigger', 'bz-home-draggable', 'bz-home-trigger-enter--island');
    clone.classList.add('is-preview');
    clone.removeAttribute('id');
    clone.removeAttribute('role');
    clone.removeAttribute('tabindex');
    clone.removeAttribute('aria-label');
    clone.removeAttribute('aria-expanded');
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('.bzhm-island-panel, .bzhm-island-halo, .bzhm-island-feedback, .bzhm-island-x').forEach((node) => node.remove());
    clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));

    clone.style.position = 'relative';
    clone.style.inset = 'auto';
    clone.style.top = 'auto';
    clone.style.right = 'auto';
    clone.style.bottom = 'auto';
    clone.style.left = 'auto';
    clone.style.transform = 'none';
    clone.style.margin = '0 auto';
    clone.style.zIndex = '0';
    clone.style.width = `${width}px`;
    clone.style.height = '40px';
    clone.style.pointerEvents = 'none';
    clone.style.cursor = 'default';

    return `<div class="bzhm-island-preview" role="img" aria-label="${t('灵动岛实时预览')}">${clone.outerHTML}</div>`;
  }

  private islandPreviewFallback(live: ArbiterResult, on: boolean): string {
    const active = live.active;
    const style = escapeHtml(this.plugin.islandStyle);
    const isCard = !!active && on;
    const scene = active ? sceneOfCard(active.card) : 'idle';
    const width = active ? sceneSpec(sceneOfCard(active.card)).compactWidth : 208;
    const tint = active?.card.accent || active?.provider.accent || '#C9A46B';
    const idleText = on ? t('今天还没有动静') : t('状态卡已关');
    const clock = this.islandClockText();
    const body = isCard && active
      ? this.islandCardlineHTML(active, live)
      : `<div class="bzhm-island-idle">
          <span class="bzhm-island-dots"><i></i><i></i><i></i></span>
          <span class="bzhm-island-clock">${clock}</span>
          <span class="bzhm-island-div"></span>
          <span class="bzhm-island-sub">${escapeHtml(idleText)}</span>
        </div>`;
    return `<div class="bzhm-island-preview" role="img" aria-label="${t('灵动岛实时预览')}">
      <div class="bzhm-island is-preview ${isCard ? 'is-card' : 'is-idle'}" data-style="${style}" data-scene="${scene}" data-status="${active?.card.status || 'idle'}" aria-hidden="true" style="--tint:${escapeHtml(tint)};width:${width}px;height:40px">
        <i class="bzhm-island-tint" aria-hidden="true"></i>
        <i class="bzhm-island-sheen" aria-hidden="true"></i>
        <div class="bzhm-island-capsule" aria-hidden="true">${body}</div>
      </div>
    </div>`;
  }

  private islandCardlineHTML(entry: SurfaceEntry, live: ArbiterResult): string {
    const card = entry.card;
    const scene = sceneOfCard(card);
    let title = entry.provider.name;
    let sub = '';
    for (const block of card.blocks) {
      if (block.type === 'title') {
        title = block.text;
        sub = block.sub || '';
        break;
      }
    }
    if (!sub) {
      for (const block of card.blocks) {
        if (block.type === 'badge') {
          sub = block.text;
          break;
        }
      }
    }

    let progress: number | null = null;
    for (const block of card.blocks) {
      if (block.type === 'progress' && !block.indeterminate) {
        progress = Math.max(0, Math.min(1, block.value));
        break;
      }
    }
    const timer = progress === null ? this.islandTimerText(card) : '';
    const more = badgeCount(live);
    const hideMore = scene === 'queue' || scene === 'list' || scene === 'review' || scene === 'alert';
    const ringOffset = progress === null ? 0 : 50.3 * (1 - progress);

    return `<div class="bzhm-island-cardline">
      <span class="bzhm-island-b1ico">${this.islandIcon(entry.provider.icon || 'sparkles', 15)}</span>
      <span class="bzhm-island-b1text">
        <span class="bzhm-island-b1title">${escapeHtml(title)}</span>
        <span class="bzhm-island-b1sub"${sub ? '' : ' hidden'}>${escapeHtml(sub)}</span>
      </span>
      <span class="bzhm-island-more"${more > 0 && !hideMore ? '' : ' hidden'}>${more > 0 ? `+${more}` : ''}</span>
      <span class="bzhm-island-timer"${timer ? '' : ' hidden'}>${escapeHtml(timer)}</span>
      <svg class="bzhm-island-ring" viewBox="0 0 20 20" aria-hidden="true"${progress === null ? ' style="display:none"' : ''}>
        <circle class="bg" cx="10" cy="10" r="8"></circle>
        <circle class="fg" cx="10" cy="10" r="8" style="stroke-dashoffset:${ringOffset.toFixed(2)}"></circle>
      </svg>
    </div>`;
  }

  private islandClockText(): string {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  private islandTimerText(card: SurfaceEntry['card']): string {
    for (const block of card.blocks) {
      if (block.type !== 'timer') continue;
      let seconds = block.seconds ?? 0;
      if (block.running !== false && block.since) seconds += Math.max(0, (Date.now() - block.since) / 1000);
      const total = Math.max(0, Math.round(seconds));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return '';
  }

  private islandAppRowHTML(app: IslandAppView, index: number): string {
    const status = this.islandStatus(app);
    const disabled = !app.integrated || !this.plugin.islandEnabled;
    return `<div class="bzhm-island-app${app.allowed && app.integrated ? '' : ' is-off'}" data-island-app="${escapeHtml(app.id)}" role="button" tabindex="0" aria-label="${t('打开 {name} 的灵动岛设置', { name: app.name })}" style="--i:${index}">
      <span class="bzhm-island-app-ic" style="color:${escapeHtml(app.color)};background:color-mix(in srgb, ${escapeHtml(app.color)} 12%, transparent)">${this.islandIcon(app.icon, 15)}</span>
      <span class="bzhm-island-app-main"><b>${escapeHtml(app.name)}</b><span>${escapeHtml(app.sub)}</span></span>
      <span class="bzhm-island-app-state ${status.cls}"><i></i>${status.text}</span>
      ${this.switchHTML(`island-app:${app.id}:allowed`, app.allowed && app.integrated, t('允许 {name} 上岛', { name: app.name }), disabled)}
      <span class="bzhm-island-app-chev">${this.islandIcon('chevron-right', 13)}</span>
    </div>`;
  }

  private islandAppListHTML(): string {
    const apps = this.islandApps();
    const builtins = apps.filter((app) => app.vendor === 'bz');
    const third = apps.filter((app) => app.vendor === 'third');
    const showBuiltins = this.islandFilter !== 'third';
    const showThird = this.islandFilter !== 'builtin';
    const builtinRows = builtins.map((app, index) => this.islandAppRowHTML(app, index)).join('');
    const thirdRows = third.map((app, index) => this.islandAppRowHTML(app, index + builtins.length)).join('');
    const thirdLabel = showBuiltins
      ? `<div class="bzhm-island-third"><span class="bzhm-island-third-pill">${t('第三方插件')} <b>${third.length}</b></span><span class="bzhm-island-third-note">${t('由插件作者提供能力，BZ Home 只负责授权与仲裁')}</span></div>`
      : `<div class="bzhm-island-group-label">${t('第三方插件')} <span>${third.length}</span></div>`;
    return `<div class="bzhm-island-apps">
      <div class="bzhm-set-pane-head"><h4>${t('灵动岛')}</h4><p>${t('管理谁可以上岛，以及上岛后露出什么。')}</p></div>
      ${this.islandPreviewHTML()}
      <div class="bzhm-island-master${this.plugin.islandEnabled ? '' : ' is-off'}">
        <span class="bzhm-island-master-ic">${this.islandIcon('smartphone', 15)}</span>
        <span class="bzhm-island-master-copy"><b>${t('状态卡上岛')}</b><span>${t('关掉后所有应用暂停上岛，细化设置保留。')}</span></span>
        ${this.switchHTML('island-enabled', this.plugin.islandEnabled, t('状态卡上岛总开关'))}
      </div>
      <div class="bzhm-island-filter-row">
        <div class="bzhm-island-filters" role="group" aria-label="${t('应用筛选')}">
          ${this.islandFilterHTML('all', t('全部'), apps.length)}
          ${this.islandFilterHTML('builtin', t('BZ 内置'), builtins.length)}
          ${this.islandFilterHTML('third', t('第三方'), third.length)}
        </div>
        <span class="bzhm-island-filter-note">${t('内置优先 · 第三方靠后')}</span>
      </div>
      ${showBuiltins ? `<div class="bzhm-island-group-label">${t('BZ 内置')} <span>${builtins.length}</span></div>${builtinRows}` : ''}
      ${showThird ? `${thirdLabel}${thirdRows || `<p class="bzhm-island-empty">${t('还没有第三方插件连上来。')}</p>`}` : ''}
      <p class="bzhm-set-note">${t('应用总开关只控制“能不能上岛”。点应用这一行进入内页，再决定它在岛上出现什么、能做什么。')}</p>
      <div class="bzhm-island-demo-row"><button type="button" class="bzhm-mdl-btn" data-island-demo>${this.islandIcon('sparkles', 12)}${t('发一张演示卡')}</button><span>${t('走和第三方完全相同的握手、限额与仲裁。')}</span></div>
    </div>`;
  }

  private islandFilterHTML(filter: 'all' | 'builtin' | 'third', label: string, count: number): string {
    return `<button type="button" class="bzhm-island-filter${this.islandFilter === filter ? ' is-on' : ''}" data-island-filter="${filter}" aria-pressed="${this.islandFilter === filter ? 'true' : 'false'}">${label} <b>${count}</b></button>`;
  }

  private islandSettingRow(key: string, title: string, sub: string, on: boolean, disabled: boolean): string {
    return `<div class="bzhm-set-row${disabled ? ' is-off' : ''}">
      <div class="bzhm-set-l"><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></div>
      ${this.switchHTML(key, on, title, disabled)}
    </div>`;
  }

  private islandSceneRow(key: string, title: string, sub: string, mini: string, on: boolean, disabled: boolean): string {
    return `<div class="bzhm-island-scene${disabled ? ' is-off' : ''}">
      <span class="bzhm-island-scene-mini">${mini}</span>
      <div class="bzhm-island-scene-copy"><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></div>
      ${this.switchHTML(`island-app:bz-reader:scenes.${key}`, on, title, disabled)}
    </div>`;
  }

  private islandGroupHTML(title: string, body: string, count = ''): string {
    return `<section class="bzhm-island-detail-group">
      <div class="bzhm-island-detail-head"><h5>${escapeHtml(title)}</h5>${count ? `<span>${count}</span>` : ''}</div>
      <div class="bzhm-island-detail-body">${body}</div>
    </section>`;
  }

  private islandAppPaneHTML(appId: string): string {
    const app = this.islandApps().find((item) => item.id === appId);
    if (!app) {
      this.islandAppId = '';
      return this.islandAppListHTML();
    }
    if (appId !== 'bz-reader' || !app.integrated) return this.islandPlaceholderPaneHTML(app);
    const cfg = this.plugin.islandAppConfig(appId);
    const disabled = !this.plugin.islandEnabled || !app.allowed;
    const status = this.islandStatus(app);
    const count = (group: IslandAppGroup): number => Object.values(cfg[group] || {}).filter(Boolean).length;
    const moments = this.islandGroupHTML(t('出现时机'), [
      this.islandSettingRow(`island-app:${appId}:moments.open`, t('打开一本书时'), t('开始阅读后，推一张阅读卡'), cfg.moments?.open !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:moments.resume`, t('继续上次阅读'), t('打开书时，先给上次停下的位置'), cfg.moments?.resume !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:moments.chapter`, t('读完一章'), t('章节完成时，推一张进度卡'), cfg.moments?.chapter === true, disabled),
      this.islandSettingRow(`island-app:${appId}:moments.blur`, t('失焦暂停'), t('Obsidian 不在前台时，停止更新卡片'), cfg.moments?.blur !== false, disabled),
    ].join(''), `${count('moments')} / 4`);
    const content = this.islandGroupHTML(t('卡片内容'), [
      this.islandSettingRow(`island-app:${appId}:content.title`, t('书名与作者'), t('卡片第一行显示正在读什么'), cfg.content?.title !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:content.chapterName`, t('章节标题'), t('长章节名会截断，不撑破胶囊'), cfg.content?.chapterName !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:content.progress`, t('本章进度'), t('百分比 + 细进度条'), cfg.content?.progress !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:content.today`, t('今日阅读'), t('今天读了多久，跨天自动归零'), cfg.content?.today !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:content.remain`, t('预计剩余'), t('按当前速度估算读完本章的时间'), cfg.content?.remain !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:content.stats`, t('阅读统计'), t('累计时长、连续天数等长期数据'), cfg.content?.stats === true, disabled),
    ].join(''), `${count('content')} / 6`);
    const actions = this.islandGroupHTML(t('岛内动作'), [
      this.islandSettingRow(`island-app:${appId}:actions.pause`, t('暂停计时'), t('在岛上直接暂停本次阅读计时'), cfg.actions?.pause !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:actions.bookmark`, t('添加书签'), t('把当前位置收进书签，不打断阅读'), cfg.actions?.bookmark !== false, disabled),
      this.islandSettingRow(`island-app:${appId}:actions.focus`, t('进入专注'), t('拉起专注模式，隐藏其它入口'), cfg.actions?.focus === true, disabled),
      this.islandSettingRow(`island-app:${appId}:actions.next`, t('下一张卡'), t('把当前卡压回队列，换下一张'), cfg.actions?.next !== false, disabled),
    ].join(''), `${count('actions')} / 4`);
    const scenes = this.islandGroupHTML(t('场景与外观'), [
      this.islandSceneRow('reader', t('阅读中'), t('reader · 展开 280 px'),
        `<span class="bzhm-island-mini">${this.islandIcon('book-open', 12)}<b>${t('阅读中 · 42%')}</b></span>`, cfg.scenes?.reader !== false, disabled),
      this.islandSceneRow('brief', t('继续读'), t('brief · 收起 176 px'),
        `<span class="bzhm-island-mini is-brief">${this.islandIcon('book-open', 12)}<b>${t('第 12 章 · 继续')}</b></span>`, cfg.scenes?.brief !== false, disabled),
      `<div class="bzhm-set-row${disabled ? ' is-off' : ''}"><div class="bzhm-set-l"><b>${t('展开动效')}</b><span>${t('岛展开、收起时的节奏')}</span></div>${this.segmentHTML(`island-app:${appId}:motion`, [
        { v: 'full', n: t('完整') }, { v: 'lite', n: t('轻') }, { v: 'off', n: t('关') },
      ], cfg.motion || 'full', t('展开动效'), disabled)}</div>`,
      `<div class="bzhm-set-row${disabled ? ' is-off' : ''}"><div class="bzhm-set-l"><b>${t('自动收起')}</b><span>${t('展开后多久回到收起态')}</span></div>${this.segmentHTML(`island-app:${appId}:dwell`, [
        { v: '0', n: t('不收起') }, { v: '6', n: '6s' }, { v: '12', n: '12s' },
      ], String(cfg.dwell ?? 6), t('自动收起'), disabled)}</div>`,
    ].join(''));
    const privacy = this.islandGroupHTML(t('隐私与连接'), [
      this.islandSettingRow(`island-app:${appId}:privacy`, t('失焦打码'), t('窗口失焦时把书名、章节收起来'), cfg.privacy !== false, disabled),
      `<div class="bzhm-island-conn">
        <span>${t('Provider')}</span><span>${escapeHtml(app.id)}</span>
        <span>${t('版本')}</span><span>v${escapeHtml(app.version || '—')}</span>
        <span>${t('授权范围')}</span><span>island.read · island.action</span>
        <span>${t('最后握手')}</span><span>${app.cards > 0 ? t('刚刚') : t('等待开书')}</span>
      </div>
      <div class="bzhm-island-conn-actions">
        <button type="button" class="bzhm-mdl-btn" data-island-rehandshake>${this.islandIcon('refresh-cw', 12)}${t('重新握手')}</button>
        <button type="button" class="bzhm-island-danger" data-island-revoke>${t('撤销授权')}</button>
      </div>
      ${this.islandRevokeConfirm ? `<div class="bzhm-island-revoke"><p>${t('撤销后 BZ Reader 会立即下岛；下面的细化设置会保留，重新授权后继续生效。')}</p><div class="bzhm-island-revoke-actions"><button type="button" class="bzhm-mdl-btn" data-island-revoke-cancel>${t('取消')}</button><button type="button" class="bzhm-island-danger" data-island-revoke-confirm>${t('确认撤销')}</button></div></div>` : ''}`,
    ].join(''));
    return `<div class="bzhm-island-apps">
      <button type="button" class="bzhm-island-back" data-island-back>${this.islandIcon('chevron-left', 13)}${t('应用')}</button>
      <div class="bzhm-island-hero">
        <span class="bzhm-island-app-ic is-hero" style="color:${escapeHtml(app.color)};background:color-mix(in srgb, ${escapeHtml(app.color)} 12%, transparent)">${this.islandIcon(app.icon, 20)}</span>
        <div class="bzhm-island-hero-main"><span class="bzhm-island-hero-kicker">${t('BZ 内置')} · v${escapeHtml(app.version || '—')}</span><h2>${escapeHtml(app.name)}</h2><p>${escapeHtml(app.sub)}</p></div>
        ${this.switchHTML(`island-app:${appId}:allowed`, app.allowed, t('允许 {name} 上岛', { name: app.name }), !this.plugin.islandEnabled)}
      </div>
      <div class="bzhm-island-status${app.allowed ? '' : ' is-off'}"><i></i><span>${status.text}</span><i></i><span>${app.cards > 0 ? t('{n} 张卡在岛上', { n: app.cards }) : t('等待开书')}</span><span class="bzhm-island-status-count">${t('{n} 项开启', { n: Object.keys(cfg.moments || {}).filter((k) => cfg.moments?.[k]).length + Object.keys(cfg.content || {}).filter((k) => cfg.content?.[k]).length + Object.keys(cfg.actions || {}).filter((k) => cfg.actions?.[k]).length + Object.keys(cfg.scenes || {}).filter((k) => cfg.scenes?.[k]).length + (cfg.privacy !== false ? 1 : 0) })}${disabled ? ` · ${t('暂不生效')}` : ''}</span></div>
      ${disabled ? `<div class="bzhm-island-off-note">${t('总开关已关闭，下面的细分设置会保留，但暂不生效。')}</div>` : ''}
      <div class="bzhm-island-detail-grid"><div class="bzhm-island-detail-col">${moments}${content}${actions}</div><div class="bzhm-island-detail-col">${scenes}${privacy}</div></div>
      <p class="bzhm-set-note">${t('所有改动即时生效。关闭设置不会丢失，下一次上岛直接按这套规则走。')}</p>
    </div>`;
  }

  private islandPlaceholderPaneHTML(app: IslandAppView): string {
    const isThird = app.vendor === 'third';
    const status = this.islandStatus(app);
    return `<div class="bzhm-island-apps">
      <button type="button" class="bzhm-island-back" data-island-back>${this.islandIcon('chevron-left', 13)}${t('应用')}</button>
      <div class="bzhm-island-hero">
        <span class="bzhm-island-app-ic is-hero" style="color:${escapeHtml(app.color)};background:color-mix(in srgb, ${escapeHtml(app.color)} 12%, transparent)">${this.islandIcon(app.icon, 20)}</span>
        <div class="bzhm-island-hero-main"><span class="bzhm-island-hero-kicker">${isThird ? t('第三方插件') : t('BZ 内置')}${app.version ? ` · v${escapeHtml(app.version)}` : ''}</span><h2>${escapeHtml(app.name)}</h2><p>${escapeHtml(app.sub)}</p></div>
        ${this.switchHTML(`island-app:${app.id}:allowed`, app.allowed, t('允许 {name} 上岛', { name: app.name }), !app.integrated || !this.plugin.islandEnabled)}
      </div>
      <div class="bzhm-island-status${app.allowed ? '' : ' is-off'}"><i></i><span>${status.text}</span><i></i><span>${app.cards > 0 ? t('{n} 张卡在岛上', { n: app.cards }) : t('等待接入')}</span><span class="bzhm-island-status-count">${isThird ? t('第三方内页') : t('等待接入')}</span></div>
      <div class="bzhm-island-placeholder">${this.islandIcon(isThird ? 'link' : 'sparkles', 22)}<b>${isThird ? t('第三方应用只开放通用权限') : t('还没接入灵动岛')}</b><p>${isThird ? t('这个应用已经连上 BSP。当前版本只开放总开关；出现时机、卡片内容和岛内动作由插件作者声明后才会出现在这里。') : t('插件已经安装，但还没有声明 BSP 场景。接入后，这个内页会自动长出“出现时机 / 卡片内容 / 岛内动作”三组开关。')}</p><button type="button" class="bzhm-mdl-btn" data-island-back>${t('返回应用列表')}</button></div>
      <div class="bzhm-island-detail-group"><div class="bzhm-island-detail-head"><h5>${t('连接信息')}</h5></div><div class="bzhm-island-conn"><span>${t('Provider')}</span><span>${escapeHtml(app.id)}</span><span>${t('版本')}</span><span>${app.version ? `v${escapeHtml(app.version)}` : '—'}</span><span>${t('授权范围')}</span><span>${isThird ? 'island.read' : '—'}</span></div></div>
      <p class="bzhm-set-note">${isThird ? t('宿主只负责授权、仲裁和隐私边界；卡片内容仍由插件自己渲染。') : t('等它接入后，这个页面不用改结构，直接复用 BZ Reader 的内页骨架。')}</p>
    </div>`;
  }

  private entriesPaneHTML(): string {
    const all = this.plugin.registry.all();
    const rows = all.map((e) => {
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const sub = entrySubText(e);
      return `<div class="bzhm-set-entry" data-entry-id="${escapeHtml(e.id)}">
        <span class="bzhm-set-grip" title="${t('拖动排序')}">${iconHtml('grip', 12)}</span>
        <span class="bzhm-set-ic" style="color:${escapeHtml(e.color || '#6E56CF')};background:color-mix(in srgb, ${escapeHtml(e.color || '#6E56CF')} 11%, transparent)">${entryGlyphHtml(e, 13)}</span>
        <div class="bzhm-set-main"><b>${escapeHtml(e.name)}</b><span>${escapeHtml(sub)}</span></div>
        ${this.switchHTML(`entry:${e.id}`, !hidden, t('显示入口 {name}', { name: e.name }))}
      </div>`;
    }).join('');
    const bz = all.filter((e) => e.owner === 'bz' || e.owner === 'companion');
    const bzChips = bz.map((e) => {
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const color = e.color || '#6E56CF';
      return `<button type="button" class="bzhm-bz-chip${hidden ? ' is-off' : ''}" data-bz-chip="${escapeHtml(e.id)}" aria-pressed="${!hidden}" title="${escapeHtml(hidden ? t('点一下加回入口') : t('点一下从入口列收起'))}">`
        + `<span class="bzhm-bz-ic" style="color:${escapeHtml(color)};background:color-mix(in srgb, ${escapeHtml(color)} 11%, transparent)">${entryGlyphHtml(e, 15)}</span>`
        + `<span class="bzhm-bz-n">${escapeHtml(e.name)}</span></button>`;
    }).join('');
    return `<div class="bzhm-set-pane-head"><h4>${t('入口')}</h4></div>
      <button type="button" class="bzhm-set-addbtn" data-add-open>${iconHtml('plus', 13)}${t('添加入口')}</button>
      <div class="bzhm-set-group"><h5>${t('BZ 专区')} <span class="bzhm-set-h5cnt">${bz.length}</span></h5>
        ${bz.length ? `<div class="bzhm-bz-grid">${bzChips}</div>` : `<p class="bzhm-set-note">${t('还没有装 BZ 系列插件。装好后它们的主入口会收在这里。')}</p>`}
      </div>
      <div class="bzhm-set-sub"><h5>${t('全部入口')}</h5></div>
      <div class="bzhm-set-entries bzhm-noscroll">${rows || `<p class="bzhm-set-note">${t('还没有入口')}</p>`}</div>`;
  }

  private timelinePaneHTML(): string {
    const days = this.plugin.timelineDays;
    return `<div class="bzhm-set-pane-head"><h4>${t('时间线')}</h4></div>
      <div class="bzhm-set-group"><h5>${t('范围')}</h5>
        ${this.setRowHTML(t('显示时间线'), t('打开面板时把各入口的动作汇进右栏（只读、不动数据）'), this.switchHTML('record-timeline', this.plugin.recordTimeline, t('显示时间线')))}
        ${this.setRowHTML(t('保留范围'), t('超过这个时间的动作自动收起'), this.segmentHTML('days', [
          { v: '7', n: t('7 天') },
          { v: '30', n: t('30 天') },
          { v: '90', n: t('90 天') },
        ], String(days), t('保留范围')))}
        ${this.setRowHTML(t('数据源'), t('本机数据现算 · 由各入口的数据汇入'), `<span class="bzhm-set-pill">${t('只读')}</span>`)}
      </div>
      <p class="bzhm-set-note">${t('面板先出壳，时间线在后台按域现算，算完一个域就补一段；不抓正文、不写数据，也不补假数据。')}</p>
      <div class="bzhm-set-actions"><button type="button" class="bzhm-mdl-btn" data-timeline-export>${iconHtml('download', 12)}${t('导出 JSON')}</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger" data-timeline-clear>${iconHtml('trash', 12)}${t('清空记录')}</button></div>`;
  }

  private modalHead(title: string): string {
    return `<div class="bzhm-mdl-head">
      <div class="bzhm-mdl-title"><h3>${escapeHtml(title)}</h3>
        <button type="button" class="bzhm-mdl-x" data-mdl-close aria-label="${t('关闭')}">${iconHtml('x', 16)}</button></div>
    </div>`;
  }

  private setRowHTML(title: string, sub: string | undefined, control: string, cls = ''): string {
    const subHTML = sub ? `<span>${escapeHtml(sub)}</span>` : '';
    return `<div class="bzhm-set-row${cls ? ` ${cls}` : ''}"><div class="bzhm-set-l"><b>${escapeHtml(title)}</b>${subHTML}</div>${control}</div>`;
  }

  private segmentHTML(
    key: string,
    options: Array<{ v: string; n: string }>,
    value: string,
    label?: string,
    disabled = false,
  ): string {
    return `<div class="bzhm-set-seg" role="group"${label ? ` aria-label="${escapeHtml(label)}"` : ''}>${options.map((o) => `<button type="button" data-set-seg="${escapeHtml(key)}" data-value="${escapeHtml(o.v)}" aria-pressed="${o.v === value ? 'true' : 'false'}"${o.v === value ? ' class="bzhm-is-on"' : ''}${disabled ? ' disabled' : ''}>${escapeHtml(o.n)}</button>`).join('')}</div>`;
  }

  private switchHTML(key: string, on: boolean, label?: string, disabled = false): string {
    return `<label class="bzhm-set-switch"><input type="checkbox" data-set-toggle="${escapeHtml(key)}"${label ? ` aria-label="${escapeHtml(label)}"` : ''}${on ? ' checked' : ''}${disabled ? ' disabled' : ''}><i></i></label>`;
  }

  private currentSplitPct(): number {
    try {
      const raw = parseFloat(localStorage.getItem(SPLIT_KEY) || '');
      if (raw >= 0.2 && raw <= 0.8) return Math.round(raw * 100);
    } catch {
      /* 取不到就按默认 */
    }
    return 46;
  }

  private exportTimeline(): void {
    const items = this.plugin.timelineRecords();
    const actions = items.map((it) => ({
      name: it.name,
      title: it.title,
      sub: it.sub,
      at: it.at || 0,
      time: it.at ? new Date(it.at).toISOString() : `${it.day || ''} ${it.time}`.trim(),
    }));
    const payload = {
      app: 'bz home',
      version: this.plugin.manifest.version,
      exportedAt: new Date().toISOString(),
      rangeDays: this.plugin.timelineDays,
      actions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bz-home-timeline-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    new Notice(t('已导出 {n} 条时间线记录', { n: actions.length }));
  }

  private confirmClearTimeline(): void {
    new ConfirmModal(this.app, {
      title: t('清空时间线'),
      body: t('会清掉本机打开记录，并把此刻之前的时间线从本面板隐藏；各入口的数据文件都不受影响。'),
      cta: t('清空记录'),
      cancel: t('取消'),
      danger: true,
      onConfirm: () => {
        this.plugin.clearTimeline();
        this.renderSettings(true);
      },
    }).open();
  }

  /** 设置层底部的内联回执：不弹 Obsidian 通知，2.4 秒后回到默认句 */
  private setFootNote(text: string, muted = false): void {
    const el = this.layer?.querySelector<HTMLElement>('[data-set-footnote]');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-muted', muted);
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
    if (this.islandFootTimer) window.clearTimeout(this.islandFootTimer);
    this.islandFootTimer = window.setTimeout(() => {
      el.textContent = t('所有改动即时生效');
      el.classList.remove('is-muted');
    }, 2400);
  }

  /** 撤销确认是内联块：展开后把它推进视口，别让固定 footer 盖住确认按钮 */
  private revealIslandRevoke(): void {
    const box = this.layer?.querySelector<HTMLElement>('.bzhm-island-revoke');
    box?.scrollIntoView({ block: 'nearest' });
  }

  /* ---------------- 事件 ---------------- */

  private handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest('[data-mdl-close]')) {
      this.close();
      return;
    }
    const ext = target.closest<HTMLElement>('[data-ext]');
    if (ext) {
      const links = this.pageLinks();
      const key = ext.dataset.ext || '';
      const url = key === 'github' ? links.repo
        : key === 'video' ? links.video
          : key === 'sponsor' ? links.sponsor
            : key === 'releases' ? links.releases
              : '';
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    if (target.closest('[data-copy-qq]')) {
      void this.copyQqGroup();
      return;
    }
    if (target.closest('[data-upd-check]')) {
      void this.plugin.checkForUpdates(true);
      this.renderSettings(true);
      return;
    }
    const go = target.closest<HTMLElement>('[data-abt-go]');
    if (go) {
      const view = (go.dataset.abtGo || 'home') as AboutView;
      const logView = go.dataset.logView as LogView | undefined;
      this.aboutView = view === 'log' || view === 'support' ? view : 'home';
      if (logView) this.logView = logView;
      this.renderSettings();
      return;
    }
    if (target.closest('[data-abt-back]')) {
      this.aboutView = 'home';
      this.renderSettings();
      return;
    }
    const logView = target.closest<HTMLElement>('[data-log-view]');
    if (logView) {
      this.logView = (logView.dataset.logView || 'log') as LogView;
      this.aboutView = 'log';
      this.renderSettings();
      return;
    }
    const ver = target.closest<HTMLElement>('[data-chgn-index]');
    if (ver) {
      this.logIndex = Number(ver.dataset.chgnIndex || 0) || 0;
      this.renderSettings(true);
      return;
    }
    const tab = target.closest<HTMLElement>('[data-set-tab]');
    if (tab) {
      const next = tab.dataset.setTab || 'general';
      if (next !== 'about') this.aboutView = 'home';
      if (next !== 'island') this.islandAppId = '';
      this.islandRevokeConfirm = false;
      this.setTab = next;
      this.settingsScroll = 0;
      if (next === 'island') this.plugin.copies.get(this.copyId)?.host.collapseIsland();
      this.renderSettings();
      tab.focus();
      return;
    }
    const islandApp = target.closest<HTMLElement>('[data-island-app]');
    if (islandApp) {
      /* 开关自己处理 change；点这一行的其它位置才进内页 */
      if (target.closest('.bzhm-set-switch, input, button')) return;
      const id = islandApp.dataset.islandApp || '';
      if (!id) return;
      this.islandAppId = id;
      this.islandRevokeConfirm = false;
      this.settingsScroll = 0;
      this.renderSettings();
      return;
    }
    const islandFilter = target.closest<HTMLElement>('[data-island-filter]');
    if (islandFilter) {
      const value = islandFilter.dataset.islandFilter;
      this.islandFilter = value === 'builtin' || value === 'third' ? value : 'all';
      this.renderSettings(true);
      return;
    }
    if (target.closest('[data-island-back]')) {
      this.islandAppId = '';
      this.islandRevokeConfirm = false;
      this.settingsScroll = 0;
      this.renderSettings();
      return;
    }
    if (target.closest('[data-island-rehandshake]')) {
      this.plugin.surface.refresh();
      this.renderSettings(true);
      this.setFootNote(t('已重新握手，等 Reader 下一张卡'));
      return;
    }
    if (target.closest('[data-island-revoke]')) {
      this.islandRevokeConfirm = true;
      this.renderSettings(true);
      this.revealIslandRevoke();
      return;
    }
    if (target.closest('[data-island-revoke-cancel]')) {
      this.islandRevokeConfirm = false;
      this.renderSettings(true);
      return;
    }
    if (target.closest('[data-island-revoke-confirm]')) {
      this.plugin.setIslandAppAllowed('bz-reader', false);
      this.islandRevokeConfirm = false;
      this.renderSettings(true);
      this.setFootNote(t('已撤销 BZ Reader 的上岛授权'), true);
      return;
    }
    const add = target.closest<HTMLElement>('[data-add-action]');
    if (add) {
      const row = add.closest<HTMLElement>('[data-add-key]');
      const key = row?.dataset.addKey || '';
      const candidate = key === 'custom'
        ? this.addCustom
        : this.flatCandidates().find((c) => c.key === key);
      if (row && candidate) this.addCandidate(candidate, row);
      return;
    }
    const manage = target.closest<HTMLElement>('[data-open-settings]');
    if (manage) {
      this.openSettings(manage.dataset.openSettings || 'entries', 'add', { quiet: true });
      return;
    }
    if (target.closest('[data-add-open]')) {
      this.openAdd('settings', { quiet: true });
      return;
    }
    const bzChip = target.closest<HTMLElement>('[data-bz-chip]');
    if (bzChip) {
      const id = bzChip.dataset.bzChip || '';
      if (id) {
        const hidden = this.plugin.isCopyEntryHidden(this.copyId, id);
        this.plugin.setCopyEntryHidden(this.copyId, id, !hidden);
        this.plugin.renderAll();
        this.renderSettings(true);
        const again = this.layer?.querySelector<HTMLElement>(`[data-bz-chip="${this.cssEscape(id)}"]`);
        again?.focus();
      }
      return;
    }
    if (target.closest('[data-split-reset]')) {
      this.plugin.resetSplit(this.copyId);
      this.renderSettings(true);
      return;
    }
    if (target.closest('[data-island-demo]')) {
      this.plugin.pushIslandDemo();
      this.renderSettings(true);
      return;
    }
    if (target.closest('[data-timeline-export]')) {
      this.exportTimeline();
      return;
    }
    if (target.closest('[data-timeline-clear]')) {
      this.confirmClearTimeline();
      return;
    }
    const seg = target.closest<HTMLElement>('[data-set-seg]');
    if (seg) {
      const key = seg.dataset.setSeg || '';
      const value = seg.dataset.value || '';
      if (key.startsWith('island-app:')) {
        const rest = key.slice('island-app:'.length);
        const cut = rest.indexOf(':');
        const appId = cut < 0 ? rest : rest.slice(0, cut);
        const field = cut < 0 ? '' : rest.slice(cut + 1);
        if (appId && field === 'motion' && (value === 'full' || value === 'lite' || value === 'off')) {
          this.plugin.setIslandAppOption(appId, 'motion', value);
          this.renderSettings(true);
          return;
        }
        if (appId && field === 'dwell' && /^\d+$/.test(value)) {
          this.plugin.setIslandAppOption(appId, 'dwell', Number(value));
          this.renderSettings(true);
          return;
        }
      }
      if (key === 'form' && (value === 'float' || value === 'bottom' || value === 'last')) {
        this.plugin.setDefaultForm(value);
        this.renderSettings(true);
      } else if (key === 'head' && (value === 'plate' || value === 'none' || value === 'week')) {
        this.plugin.setHeadStyle(value);
        this.renderSettings(true);
      } else if (key === 'days' && (value === '7' || value === '30' || value === '90')) {
        this.plugin.setTimelineDays(Number(value) as 7 | 30 | 90);
        this.renderSettings(true);
      } else if (key === 'motion' && (value === 'full' || value === 'lite' || value === 'off')) {
        this.plugin.setMotion(value);
        this.renderSettings(true);
      } else if (key === 'size' && (value === '840' || value === '720' || value === 'last')) {
        this.plugin.setSizePreset(value);
        this.renderSettings(true);
      } else if (key === 'lang' && (value === 'auto' || value === 'zh' || value === 'en')) {
        this.plugin.setLangPref(value);
        this.renderSettings(true);
      } else if (key === 'island-style' && (value === 'capsule' || value === 'paper' || value === 'minimal')) {
        this.plugin.setIslandStyle(value);
        this.renderSettings(true);
      } else if (key === 'island-dwell' && /^\d+$/.test(value)) {
        this.plugin.setIslandDwell(Number(value));
        this.renderSettings(true);
      }
    }
  }

  private handleInput(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (!input.matches('[data-add-search]')) return;
    this.addQuery = input.value;
    this.addRendered = 20;
    this.addResultsScroll = 0;
    this.searchDebounced();
  }

  private handleChange(e: Event): void {
    const input = e.target as HTMLInputElement;
    const key = input.dataset.setToggle;
    if (!key) return;
    if (key === 'script-confirm') {
      this.plugin.setConfirmScripts(input.checked);
      return;
    }
    if (key === 'hover-expand') {
      this.plugin.setHoverExpand(input.checked);
      return;
    }
    if (key === 'restore-float') {
      this.plugin.setRestoreFloat(input.checked);
      return;
    }
    if (key === 'record-timeline') {
      this.plugin.setRecordTimeline(input.checked);
      return;
    }
    if (key === 'island-enabled') {
      this.plugin.setIslandEnabled(input.checked);
      this.renderSettings(true);
      return;
    }
    if (key === 'island-privacy') {
      this.plugin.setIslandPrivacy(input.checked);
      this.renderSettings(true);
      return;
    }
    if (key.startsWith('island-app:')) {
      const rest = key.slice('island-app:'.length);
      const cut = rest.indexOf(':');
      const appId = cut < 0 ? rest : rest.slice(0, cut);
      const field = cut < 0 ? '' : rest.slice(cut + 1);
      if (!appId || !field) return;
      if (field === 'allowed') this.plugin.setIslandAppAllowed(appId, input.checked);
      else if (field === 'privacy') this.plugin.setIslandAppOption(appId, 'privacy', input.checked);
      else {
        const dot = field.indexOf('.');
        if (dot > 0) {
          const group = field.slice(0, dot) as IslandAppGroup;
          const name = field.slice(dot + 1);
          this.plugin.setIslandAppFlag(appId, group, name, input.checked);
        }
      }
      this.renderSettings(true);
      return;
    }
    if (key.startsWith('provider:')) {
      const id = key.slice('provider:'.length);
      this.plugin.setProviderAllowed(id, input.checked);
      this.plugin.surface.registry.setAllowed(id, input.checked);
      this.renderSettings(true);
      return;
    }
    if (key === 'density') {
      this.plugin.setDensity(input.checked ? 'comfort' : 'normal');
      this.renderSettings(true);
      return;
    }
    if (key.startsWith('entry:')) {
      const id = key.slice('entry:'.length);
      this.plugin.setCopyEntryHidden(this.copyId, id, !input.checked);
      this.plugin.renderAll();
      this.renderSettings(true);
    }
  }

  private handleKey(e: KeyboardEvent): void {
    if (!this.layer) return;
    const keyTarget = e.target as HTMLElement | null;
    const keyApp = keyTarget?.closest<HTMLElement>('[data-island-app]');
    if (keyApp && (e.key === 'Enter' || e.key === ' ')) {
      if (keyTarget?.closest('.bzhm-set-switch, input, button')) return;
      e.preventDefault();
      e.stopPropagation();
      this.islandAppId = keyApp.dataset.islandApp || '';
      this.islandRevokeConfirm = false;
      this.settingsScroll = 0;
      this.renderSettings();
      return;
    }
    /* 确认窗 / 命令面板等 Obsidian 原生 Modal 在纸感层之上时，键盘先归它：
       否则 Esc 会关掉背后的设置层，Tab 也被困在设置层里。
       不同 Obsidian 版本给可见 Modal 的类不一样（is-visible / mod-dim），两种都认。 */
    if (document.querySelector('.modal-container.is-visible, .modal-container.mod-dim')) return;
    if (e.key === 'Escape') {
      // 关于的二级页先退一层，再按一次才关设置层
      if (this.mode === 'settings' && this.setTab === 'about' && this.aboutView !== 'home') {
        e.preventDefault();
        e.stopPropagation();
        this.aboutView = 'home';
        this.renderSettings();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      this.close();
      return;
    }
    if (e.key !== 'Tab') return;
    // 焦点陷阱：Tab / Shift+Tab 在 layer 内循环，不落到背景 Obsidian
    const items = this.focusableInLayer();
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement as HTMLElement | null;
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

  /**
   * 设置层原地更新：复用 layer 与遮罩，只替换 `.bzhm-set-pane` 的 innerHTML，
   * 不整窗重挂（不重播入场、不缩放）；保留滚动位置，重绘后按 key 恢复焦点。
   */
  private renderSettings(preserveScroll = false): void {
    if (!this.layer || this.mode !== 'settings') return;
    const pane = this.layer.querySelector<HTMLElement>('.bzhm-set-pane');
    if (!pane) {
      // 兜底：pane 丢失才整窗换，并跳过入场
      this.mount(this.settingsHTML(), { quiet: true });
      return;
    }
    const top = preserveScroll ? pane.scrollTop : 0;
    const focusKey = this.captureFocusKey();
    pane.innerHTML = this.settingsPaneHTML();
    this.syncSetTabs();
    this.syncSettingsChrome();
    this.hydrateIcons(pane);
    pane.scrollTop = top;
    this.settingsScroll = top;
    this.restoreFocus(focusKey);
  }

  /** 原地更新后同步左侧导航的选中态（导航按钮本身不重绘） */
  private syncSetTabs(): void {
    this.layer?.querySelectorAll<HTMLElement>('[data-set-tab]').forEach((btn) => {
      btn.classList.toggle('bzhm-is-on', btn.dataset.setTab === this.setTab);
    });
  }

  /** 换语言后外壳（标题 / 左侧导航 / 完成 / 关闭）也要跟着换，正文由 renderSettings 重绘 */
  private syncSettingsChrome(): void {
    const layer = this.layer;
    if (!layer) return;
    const title = layer.querySelector<HTMLElement>('.bzhm-mdl-title h3');
    if (title) title.textContent = t('设置');
    layer.querySelector<HTMLElement>('.bzhm-mdl-card--set')?.setAttribute('aria-label', t('设置'));
    const names: Record<string, string> = {
      general: t('常规'),
      island: t('灵动岛'),
      entries: t('入口'),
      timeline: t('时间线'),
      about: t('关于'),
    };
    layer.querySelectorAll<HTMLElement>('[data-set-tab]').forEach((btn) => {
      const next = names[btn.dataset.setTab || ''];
      const label = btn.querySelector<HTMLElement>('span');
      if (next && label) label.textContent = next;
    });
    const done = layer.querySelector<HTMLElement>('.bzhm-mdl-foot .bzhm-mdl-btn--primary');
    if (done) done.textContent = t('完成');
    const close = layer.querySelector<HTMLElement>('.bzhm-mdl-x');
    if (close) close.setAttribute('aria-label', t('关闭'));
    layer.querySelector<HTMLElement>('.bzhm-set-nav')?.setAttribute('aria-label', t('设置分组'));
  }

  /** 给面板/设置页复用：把设置层滚动位置留住 */
  private captureSettingsScroll(): void {
    const pane = this.layer?.querySelector<HTMLElement>('.bzhm-set-pane');
    if (pane) this.settingsScroll = pane.scrollTop;
  }
}

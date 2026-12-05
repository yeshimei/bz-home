/**
 * 纸感弹层：添加入口 / 设置。
 *
 * 不继承 Obsidian 原生 Modal 的外壳：层挂在 body，样式全部走 bzhm-mdl-*，
 * 这样边框、阴影、间距才能和 design/forms-prototype.html 对齐。
 */
import { App, Notice, TFile, setIcon } from 'obsidian';
import type BzHomePlugin from './main';
import { brandHtml, entryGlyphHtml, iconHtml } from './panel';
import { COMPANIONS, COMPANION_COLOR } from './companions';
import { ConfirmModal } from './confirm-modal';
import type { EntryTargetKind } from './registry';
import {
  inferTargetKind,
  isSafeExternalUrl,
  nameFromPath,
  targetOf,
} from './targets';

type SourceId = 'all' | 'bz' | 'plugin' | 'command' | 'note' | 'file' | 'link' | 'script';
type AddKind = Exclude<SourceId, 'all'>;

interface AddCandidate {
  key: string;
  source: AddKind;
  kind: EntryTargetKind;
  name: string;
  color: string;
  icon: string;
  /** 第二行：来源 / 路径 / 命令 id */
  sourceText: string;
  /** 行尾行为说明 */
  meta: string;
  tag: string;
  desc?: string;
  command?: string;
  path?: string;
  url?: string;
}

interface AddGroup {
  id: AddKind;
  n: string;
  sub: string;
}

const KIND_UI: Record<EntryTargetKind, { icon: string; color: string; tag: string; meta: string }> = {
  command: { icon: 'command', color: '#6E56CF', tag: '命令', meta: '执行命令' },
  note: { icon: 'file', color: '#B07A4A', tag: 'Markdown', meta: '打开笔记' },
  file: { icon: 'file', color: '#6B7A8F', tag: '文件', meta: '默认打开' },
  image: { icon: 'image', color: '#3D7BD6', tag: '图片', meta: '预览' },
  video: { icon: 'film', color: '#D98A1F', tag: '视频', meta: '内嵌播放' },
  audio: { icon: 'film', color: '#3D7BD6', tag: '音频', meta: '播放' },
  link: { icon: 'link', color: '#2F9E5F', tag: '链接', meta: '浏览器打开' },
  script: { icon: 'terminal', color: '#C2410C', tag: '脚本', meta: '运行前确认' },
};

const KINDS: Array<{ id: SourceId; n: string; i: string }> = [
  { id: 'all', n: '全部', i: 'layout' },
  { id: 'bz', n: 'BZ 系列', i: 'book' },
  { id: 'plugin', n: '插件', i: 'plugin' },
  { id: 'command', n: '命令', i: 'command' },
  { id: 'note', n: '笔记', i: 'file' },
  { id: 'file', n: '文件', i: 'file' },
  { id: 'link', n: '链接', i: 'link' },
  { id: 'script', n: '脚本', i: 'terminal' },
];

/** 与原型「全部」首屏顺序一致：命令 → 笔记 → 文件 → 链接 → 脚本 → BZ → 插件 */
const GROUPS: AddGroup[] = [
  { id: 'command', n: '命令', sub: '核心 / 插件' },
  { id: 'note', n: '笔记', sub: 'Markdown' },
  { id: 'file', n: '文件', sub: '任意格式' },
  { id: 'link', n: '链接', sub: 'http(s) / obsidian / mailto' },
  { id: 'script', n: '脚本', sub: '运行前确认' },
  { id: 'bz', n: 'BZ 系列', sub: '内置' },
  { id: 'plugin', n: '插件', sub: '已注册命令' },
];

const BZ_ICON: Record<string, string> = {
  'bz-reader': 'book',
  'bz-review': 'repeat',
  'bz-bill': 'wallet',
};

const BZ_COLOR: Record<string, string> = {
  'bz-reader': '#8A6A3A',
  'bz-review': '#6E56CF',
  'bz-bill': '#2F9E5F',
};

const SPLIT_KEY = 'bz-home-panel-split';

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
  private addKind: SourceId = 'all';
  private addQuery = '';
  private setTab = 'general';
  private settingsScroll = 0;
  private addResultsScroll = 0;
  private onLayerClick = (e: MouseEvent): void => this.handleClick(e);
  private onLayerInput = (e: Event): void => this.handleInput(e);
  private onLayerChange = (e: Event): void => this.handleChange(e);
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
    this.addKind = 'all';
    this.addQuery = '';
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }

  /** 文件菜单 / 当前笔记：直接带着路径打开，落在「自定义」那一行 */
  openAddForPath(path: string, back: 'settings' | null = null, opts: { quiet?: boolean } = {}): void {
    this.returnTo = back;
    this.mode = 'add';
    this.addKind = 'all';
    this.addQuery = path;
    this.addResultsScroll = 0;
    this.mount(this.addHTML(), opts);
    this.focusAddSearch();
  }

  openSettings(tab = 'general', back: 'add' | null = null, opts: { quiet?: boolean } = {}): void {
    this.returnTo = back;
    this.mode = 'settings';
    this.setTab = tab;
    this.settingsScroll = 0;
    this.mount(this.settingsHTML(), opts);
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

  /** 首焦：添加落搜索框；设置落第一个导航标签，避免直接停在头行关闭钮上 */
  private focusOnOpen(): void {
    window.setTimeout(() => {
      if (!this.layer) return;
      if (this.mode === 'add') {
        this.layer.querySelector<HTMLInputElement>('[data-add-search]')?.focus();
        return;
      }
      const first = this.layer.querySelector<HTMLElement>('[data-set-tab]') ?? this.focusableInLayer()[0];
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
    el?.focus();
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
    return `<div class="bzhm-mdl-card bzhm-mdl-card--add" role="dialog" aria-modal="true" aria-label="添加任何东西">
      ${this.modalHead('入口 · ANYTHING', '添加任何东西', '插件、命令、笔记、文件、链接、脚本，都能变成一页入口。海纳百川，有容乃大。')}
      <div class="bzhm-add-shell">
        <aside class="bzhm-add-side">
          <div class="bzhm-add-side-head">来源</div>
          ${KINDS.map((k) => this.addKindHTML(k)).join('')}
        </aside>
        <section class="bzhm-add-pane">
          <div class="bzhm-mdl-search">${iconHtml('search', 14)}<input data-add-search type="search" value="${escapeHtml(this.addQuery)}" placeholder="搜命令、笔记、文件，或粘贴链接 / 路径…" aria-label="搜索或粘贴链接、路径" autofocus></div>
          <div class="bzhm-add-results">${this.addResultsHTML()}</div>
          <div class="bzhm-add-added">
            <div class="bzhm-add-added-head"><span class="bzhm-lbl">已添加</span><span class="bzhm-add-cnt"><span data-added-count>${this.plugin.entriesFor(this.copyId).length}</span> 个</span>
              <button type="button" class="bzhm-mdl-link" data-open-settings="entries">管理</button></div>
            <div class="bzhm-add-chips">${this.addChipsHTML()}</div>
          </div>
        </section>
      </div>
      <div class="bzhm-mdl-foot"><span>拖入文件也可以 · 只存指针，不搬内容 · 脚本运行前确认</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>完成</button></div>
    </div>`;
  }

  private addKindHTML(k: { id: SourceId; n: string; i: string }): string {
    const ic = k.id === 'all' ? brandHtml(12) : iconHtml(k.i, 13);
    return `<button type="button" class="bzhm-add-kind${this.addKind === k.id ? ' bzhm-is-on' : ''}" data-add-kind="${k.id}">${ic}<span>${escapeHtml(k.n)}</span></button>`;
  }

  private addChipsHTML(): string {
    const entries = this.plugin.entriesFor(this.copyId);
    return entries.map((e) => {
      const color = e.color || '#6E56CF';
      return `<span class="bzhm-add-chip"><i style="background:${escapeHtml(color)}"></i>${escapeHtml(e.name)}</span>`;
    }).join('');
  }

  private addResultsHTML(): string {
    const candidates = this.candidates();
    const q = this.addQuery.trim().toLowerCase();
    const groups = GROUPS
      .filter((g) => this.addKind === 'all' || g.id === this.addKind)
      .map((g) => {
        const items = candidates.filter((c) => c.source === g.id
          && !this.alreadyAdded(c)
          && (!q || `${c.name} ${c.sourceText} ${c.tag} ${c.meta}`.toLowerCase().includes(q)));
        return items.length ? this.addGroupHTML(g, items) : '';
      }).join('');
    const customRaw = this.customFromQuery(this.addQuery);
    const custom = customRaw && !this.alreadyAdded(customRaw) ? customRaw : null;
    const customHTML = custom ? `<div class="bzhm-add-query">${this.addRowHTML(custom, true)}</div>` : '';
    const empty = !groups && !custom;
    return `${customHTML}${groups}${empty ? '<div class="bzhm-add-empty">没有找到。可以直接粘贴链接，或拖入一个文件。</div>' : ''}`;
  }

  private addGroupHTML(g: AddGroup, items: AddCandidate[]): string {
    return `<div class="bzhm-add-group" data-add-group="${g.id}">
      <div class="bzhm-add-group-head"><span class="bzhm-lbl">${escapeHtml(g.n)}</span><span class="bzhm-add-meta">${escapeHtml(g.sub)}</span></div>
      ${items.map((c) => this.addRowHTML(c, false)).join('')}
    </div>`;
  }

  private addRowHTML(c: AddCandidate, custom: boolean): string {
    return `<div class="bzhm-add-row${custom ? ' bzhm-add-row--query' : ''}" data-add-key="${escapeHtml(c.key)}"${custom ? ' data-add-custom' : ''} data-kind="${c.kind}">
      <span class="bzhm-add-ic" ${swatch(c.color)}>${iconHtml(c.icon, 16)}</span>
      <div class="bzhm-add-main"><div class="bzhm-add-name"><b>${escapeHtml(c.name)}</b><span class="bzhm-add-tag" style="color:${escapeHtml(c.color)};background:color-mix(in srgb, ${escapeHtml(c.color)} 9%, transparent)">${escapeHtml(c.tag)}</span></div>
        <span>${escapeHtml(c.sourceText)} · ${escapeHtml(c.meta)}</span></div>
      <button type="button" class="bzhm-add-btn" data-add-action>${iconHtml('plus', 12)}<span>添加</span></button>
    </div>`;
  }

  private candidates(): AddCandidate[] {
    const out: AddCandidate[] = [];
    const entries = this.plugin.registry.all();
    const usedPaths = new Set(entries.map((e) => targetOf(e)?.path).filter(Boolean) as string[]);
    const usedCommands = new Set(entries.map((e) => targetOf(e)?.command || e.command).filter(Boolean) as string[]);
    const commands = this.listCommands();
    const commandIds = new Set(commands.map((c) => c.id));

    // 核心命令 / 插件命令
    const core: AddCandidate[] = [];
    const pluginCmds: AddCandidate[] = [];
    for (const cmd of commands) {
      if (!cmd.id || !cmd.name) continue;
      if (cmd.id.startsWith('bz-home:')) continue;
      if (usedCommands.has(cmd.id)) continue;
      const prefix = this.pluginPrefix(cmd.id);
      const isPlugin = this.isPluginCommand(cmd.id);
      if (isPlugin && this.isBzCommand(cmd.id)) continue;
      const ui = KIND_UI.command;
      const item: AddCandidate = {
        key: `command:${cmd.id}`,
        source: isPlugin ? 'plugin' : 'command',
        kind: 'command',
        name: cmd.name,
        color: isPlugin ? '#3D7BD6' : ui.color,
        icon: isPlugin ? 'plugin' : 'command',
        sourceText: cmd.id,
        meta: '执行命令',
        tag: isPlugin ? '插件命令' : '核心命令',
        desc: cmd.id,
        command: cmd.id,
      };
      (isPlugin ? pluginCmds : core).push(item);
    }
    out.push(...core.slice(0, 12), ...pluginCmds.slice(0, 12));

    // BZ 系列：只列本机已注册的命令，避免把「点了没反应」的入口放进来
    for (const spec of COMPANIONS) {
      if (!commandIds.has(spec.command)) continue;
      if (usedCommands.has(spec.command)) continue;
      out.push({
        key: `bz:${spec.id}`,
        source: 'bz',
        kind: 'command',
        name: spec.entryName,
        color: BZ_COLOR[spec.id] || COMPANION_COLOR[spec.id] || '#6E56CF',
        icon: BZ_ICON[spec.id] || 'book',
        sourceText: `${spec.name} · ${spec.command}`,
        meta: spec.desc,
        tag: 'BZ',
        desc: spec.desc,
        command: spec.command,
      });
    }

    // 笔记 / 文件
    const files = this.app.vault.getFiles()
      .filter((f) => !usedPaths.has(f.path))
      .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0));
    const notes = files.filter((f) => f.extension === 'md').slice(0, 8);
    const others = files.filter((f) => f.extension !== 'md').slice(0, 8);
    for (const f of notes) out.push(this.fileCandidate(f, 'note'));
    for (const f of others) out.push(this.fileCandidate(f, inferTargetKind(f.path)));
    return out;
  }

  private fileCandidate(file: TFile, kind: EntryTargetKind): AddCandidate {
    const ui = KIND_UI[kind];
    const epub = file.extension.toLowerCase() === 'epub';
    const color = epub ? '#2F9E5F' : ui.color;
    const icon = epub ? 'book' : ui.icon;
    const tag = epub ? 'EPUB' : ui.tag;
    const meta = epub ? '用 bz Reader 打开' : ui.meta;
    return {
      key: `file:${file.path}`,
      source: kind === 'note' ? 'note' : 'file',
      kind,
      name: nameFromPath(file.path),
      color,
      icon,
      sourceText: file.path,
      meta,
      tag,
      desc: file.path,
      path: file.path,
    };
  }

  private listCommands(): Array<{ id: string; name: string; icon?: string }> {
    const commands = (this.app as unknown as {
      commands?: { listCommands?: () => Array<{ id: string; name: string; icon?: string }> };
    }).commands;
    if (!commands?.listCommands) return [];
    try {
      return commands.listCommands();
    } catch {
      return [];
    }
  }

  private pluginPrefix(id: string): string {
    const sep = id.indexOf(':');
    if (sep > 0) return id.slice(0, sep);
    const flat = /^([a-z0-9]+)-/i.exec(id);
    return flat ? flat[1] : '';
  }

  private isPluginCommand(id: string): boolean {
    const prefix = this.pluginPrefix(id);
    if (!prefix) return false;
    const manifests = (this.app as unknown as { plugins?: { manifests?: Record<string, unknown> } }).plugins?.manifests;
    return !!manifests && Object.prototype.hasOwnProperty.call(manifests, prefix);
  }

  private isBzCommand(id: string): boolean {
    return id.startsWith('bz:') || id.startsWith('bz-') || COMPANIONS.some((s) => id.startsWith(`${s.id}:`) || id.startsWith(`${s.id}-`));
  }

  private alreadyAdded(c: AddCandidate): boolean {
    const entries = this.plugin.registry.all();
    if (c.command) return entries.some((e) => (targetOf(e)?.command || e.command) === c.command);
    if (c.path) return entries.some((e) => targetOf(e)?.path === c.path);
    if (c.url) return entries.some((e) => targetOf(e)?.url === c.url);
    return false;
  }

  private customFromQuery(value: string): AddCandidate | null {
    const v = value.trim();
    if (!v) return null;
    if (/^(https?|obsidian|mailto):/i.test(v)) {
      const scheme = v.split(':')[0].toLowerCase();
      let host = '';
      try { host = new URL(v).hostname; } catch { /* mailto / 非标准链接 */ }
      const mail = scheme === 'mailto';
      return {
        key: 'custom',
        source: 'link',
        kind: 'link',
        name: host || (mail ? '邮件链接' : scheme === 'obsidian' ? 'Obsidian 链接' : '新链接'),
        color: '#2F9E5F',
        icon: 'link',
        sourceText: v,
        meta: mail ? '邮件' : '浏览器打开',
        tag: '链接',
        desc: v,
        url: v,
      };
    }
    const isPath = /^[A-Za-z]:[\\/]/.test(v) || /^\.{0,2}[\\/]/.test(v);
    const base = v.split(/[\\/]/).pop() || v;
    const ext = (base.split('.').pop() || '').toLowerCase();
    const known = ['epub', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'mov', 'webm', 'mp3', 'wav', 'm4a', 'md', 'js', 'json', 'css', 'zip'];
    if (!isPath && !known.includes(ext)) return null;
    const kind = ext === 'epub' ? 'file' : inferTargetKind(v);
    const ui = KIND_UI[kind];
    const epub = ext === 'epub';
    return {
      key: 'custom',
      source: epub ? 'file' : kind === 'script' ? 'script' : kind === 'link' ? 'link' : kind === 'note' ? 'note' : 'file',
      kind,
      name: nameFromPath(v),
      color: epub ? '#2F9E5F' : ui.color,
      icon: epub ? 'book' : ui.icon,
      sourceText: v,
      meta: epub ? '用 bz Reader 打开' : ui.meta,
      tag: epub ? 'EPUB' : ui.tag,
      desc: v,
      path: v,
    };
  }

  private addCandidate(c: AddCandidate, row: HTMLElement): void {
    let ok = false;
    if (c.kind === 'command' && c.command) {
      ok = this.plugin.addEntryFromForm({
        name: c.name,
        kind: 'command',
        path: c.command,
        icon: c.icon,
        color: c.color,
        desc: c.desc,
      });
    } else if (c.kind === 'link' && c.url) {
      if (!isSafeExternalUrl(c.url)) {
        new Notice('链接只支持 http(s) / obsidian / mailto');
        return;
      }
      ok = this.plugin.addEntryFromForm({ name: c.name, kind: 'link', url: c.url, icon: c.icon, color: c.color, desc: c.desc });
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
      box.scrollTop = this.addResultsScroll;
    }
    const count = this.layer.querySelector<HTMLElement>('[data-added-count]');
    if (count) count.textContent = String(this.plugin.entriesFor(this.copyId).length);
    const chips = this.layer.querySelector<HTMLElement>('.bzhm-add-chips');
    if (chips) chips.innerHTML = this.addChipsHTML();
  }

  /* ---------------- 设置 ---------------- */

  private settingsHTML(): string {
    const tabs = [
      { id: 'general', n: '常规', i: 'float' },
      { id: 'entries', n: '入口', i: 'grip', c: String(this.plugin.registry.all().length) },
      { id: 'timeline', n: '时间线', i: 'graph', c: 'L2' },
    ];
    return `<div class="bzhm-mdl-card bzhm-mdl-card--set" role="dialog" aria-modal="true" aria-label="设置">
      ${this.modalHead('bz home · SETTINGS', '设置', '面板怎么出现、入口怎么排、时间线记多久。所有开关都在这里，不跳 Obsidian 原生设置。')}
      <div class="bzhm-set-shell">
        <nav class="bzhm-set-nav" aria-label="设置分组">
          ${tabs.map((t) => `<button type="button" class="bzhm-set-tab${this.setTab === t.id ? ' bzhm-is-on' : ''}" data-set-tab="${t.id}">${iconHtml(t.i, 14)}<span>${t.n}</span>${t.c ? `<span class="bzhm-set-count">${t.c}</span>` : ''}</button>`).join('')}
          <div class="bzhm-set-nav-foot">bz home · ${escapeHtml(this.plugin.manifest.version)}</div>
        </nav>
        <div class="bzhm-set-pane">${this.settingsPaneHTML()}</div>
      </div>
      <div class="bzhm-mdl-foot"><span>设置只保存在本机 · 不写库</span>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-mdl-close>完成</button></div>
    </div>`;
  }

  private settingsPaneHTML(): string {
    if (this.setTab === 'entries') return this.entriesPaneHTML();
    if (this.setTab === 'timeline') return this.timelinePaneHTML();
    return this.generalPaneHTML();
  }

  private generalPaneHTML(): string {
    const pct = this.currentSplitPct();
    const form = this.plugin.defaultForm;
    return `<div class="bzhm-set-pane-head"><h4>常规</h4><p>面板怎么出现、默认停在哪儿。</p></div>
      <div class="bzhm-set-group"><h5>打开时</h5>
        ${this.setRowHTML('默认形态', '打开时先停在选中的形态；其余形态在右上角切换', this.segmentHTML('form', [
          { v: 'float', n: '浮窗' },
          { v: 'bottom', n: '底栏' },
          { v: 'last', n: '上次' },
        ], form, '默认形态'))}
        ${this.setRowHTML('缩略形态', '悬停短暂展开，移开自动收起', this.switchHTML('hover-expand', this.plugin.hoverExpand, '缩略形态'))}
        ${this.setRowHTML('恢复上次位置', '重启后回到上次的落点与尺寸', this.switchHTML('restore-float', this.plugin.restoreFloat, '恢复上次位置'))}
        ${this.setRowHTML('拖动引导', '首次打开时提示拖住顶部横杠停靠到任意位置；可以随时再看一次',
          '<button type="button" class="bzhm-mdl-link" data-replay-hint>再看一次</button>')}
      </div>
      <div class="bzhm-set-group"><h5>外观</h5>
        ${this.setRowHTML('动效', '完整 / 轻 / 关；系统开启「减少动效」时按关处理', this.segmentHTML('motion', [
          { v: 'full', n: '完整' },
          { v: 'lite', n: '轻' },
          { v: 'off', n: '关' },
        ], this.plugin.motionPref, '动效档位'))}
        ${this.setRowHTML('舒适密度', '辅助文字放大一档、行距略松；浅色 / 深色都即时生效', this.switchHTML('density', this.plugin.density === 'comfort', '舒适密度'))}
      </div>
      <div class="bzhm-set-group"><h5>浮窗</h5>
        ${this.setRowHTML('默认尺寸', '预设只影响下次首开；当前尺寸拖动浮窗右下角即可改', this.segmentHTML('size', [
          { v: '840', n: '840 × 600' },
          { v: '720', n: '720 × 520' },
          { v: 'last', n: '跟随上次' },
        ], this.plugin.sizePreset, '默认尺寸预设'))}
        ${this.setRowHTML('两栏比例', `入口 ${pct}% · 时间线 ${100 - pct}%`, `<button type="button" class="bzhm-mdl-link" data-split-reset>复位 46%</button>`)}
      </div>
      <div class="bzhm-set-group"><h5>脚本</h5>
        ${this.setRowHTML('执行脚本前确认', '关掉后，点击脚本入口会直接执行，不再弹确认窗。只建议在自己完全信任的库里关。', this.switchHTML('script-confirm', this.plugin.getData().confirmScripts !== false, '执行脚本前确认'))}
      </div>
      <p class="bzhm-set-note">拖动浮窗中间的分割线也能改比例；双击复位。设置只保存在本机。</p>`;
  }

  private entriesPaneHTML(): string {
    const all = this.plugin.registry.all();
    const rows = all.map((e) => {
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const sub = e.desc || targetOf(e)?.path || targetOf(e)?.command || e.id;
      return `<div class="bzhm-set-entry" data-entry-id="${escapeHtml(e.id)}">
        <span class="bzhm-set-grip" title="拖动排序">${iconHtml('grip', 12)}</span>
        <span class="bzhm-set-ic" style="color:${escapeHtml(e.color || '#6E56CF')};background:color-mix(in srgb, ${escapeHtml(e.color || '#6E56CF')} 11%, transparent)">${entryGlyphHtml(e, 13)}</span>
        <div class="bzhm-set-main"><b>${escapeHtml(e.name)}</b><span>${escapeHtml(sub)}</span></div>
        ${this.switchHTML(`entry:${e.id}`, !hidden, `显示入口 ${e.name}`)}
      </div>`;
    }).join('');
    return `<div class="bzhm-set-pane-head"><h4>入口</h4><p>拖动排序；关掉的入口不删数据。</p></div>
      <div class="bzhm-set-entries">${rows || '<p class="bzhm-set-note">还没有入口。</p>'}</div>
      <button type="button" class="bzhm-set-addbtn" data-add-open>${iconHtml('plus', 13)}添加入口</button>
      <p class="bzhm-set-note">入口只存指针，不搬内容；关掉后数据仍在原处。</p>`;
  }

  private timelinePaneHTML(): string {
    const days = this.plugin.timelineDays;
    return `<div class="bzhm-set-pane-head"><h4>时间线</h4><p>只记动作，不搬正文。</p></div>
      <div class="bzhm-set-group"><h5>记录</h5>
        ${this.setRowHTML('记录我的操作', '读书、复习、记账这些动作会出现在今天的时间线', this.switchHTML('record-timeline', this.plugin.recordTimeline, '记录我的操作'))}
        ${this.setRowHTML('保留范围', '超过这个时间的记录自动收起', this.segmentHTML('days', [
          { v: '7', n: '7 天' },
          { v: '30', n: '30 天' },
          { v: '90', n: '90 天' },
        ], String(days), '保留范围'))}
        ${this.setRowHTML('数据源', '本机行为流 · smartcat-behavior.json', '<span class="bzhm-set-pill">只读</span>')}
      </div>
      <p class="bzhm-set-note">优先读 bz 的小橘行为流（smartcat-behavior.json），缺失或损坏时回退本机「打开记录」；不抓正文、不抓卡片内容，也不补假数据。</p>
      <div class="bzhm-set-actions"><button type="button" class="bzhm-mdl-btn" data-timeline-export>${iconHtml('download', 12)}导出 JSON</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger" data-timeline-clear>${iconHtml('trash', 12)}清空记录</button></div>`;
  }

  private modalHead(kicker: string, title: string, sub: string): string {
    return `<div class="bzhm-mdl-head">
      <div class="bzhm-mdl-kicker">${brandHtml(12)}<span>${escapeHtml(kicker)}</span></div>
      <div class="bzhm-mdl-title"><h3>${escapeHtml(title)}</h3>
        <button type="button" class="bzhm-mdl-x" data-mdl-close aria-label="关闭">${iconHtml('x', 16)}</button></div>
      <p class="bzhm-mdl-sub">${escapeHtml(sub)}</p>
    </div>`;
  }

  private setRowHTML(title: string, sub: string, control: string): string {
    return `<div class="bzhm-set-row"><div class="bzhm-set-l"><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></div>${control}</div>`;
  }

  private segmentHTML(
    key: string,
    options: Array<{ v: string; n: string }>,
    value: string,
    label?: string,
  ): string {
    return `<div class="bzhm-set-seg" role="group"${label ? ` aria-label="${escapeHtml(label)}"` : ''}>${options.map((o) => `<button type="button" data-set-seg="${escapeHtml(key)}" data-value="${escapeHtml(o.v)}" aria-pressed="${o.v === value ? 'true' : 'false'}"${o.v === value ? ' class="bzhm-is-on"' : ''}>${escapeHtml(o.n)}</button>`).join('')}</div>`;
  }

  private switchHTML(key: string, on: boolean, label?: string): string {
    return `<label class="bzhm-set-switch"><input type="checkbox" data-set-toggle="${escapeHtml(key)}"${label ? ` aria-label="${escapeHtml(label)}"` : ''}${on ? ' checked' : ''}><i></i></label>`;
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
    new Notice(`已导出 ${actions.length} 条时间线记录`);
  }

  private confirmClearTimeline(): void {
    new ConfirmModal(this.app, {
      title: '清空时间线',
      body: '会清掉本机打开记录，并把此刻之前的 bz 行为流从本面板隐藏；入口、行为流原文件都不受影响。',
      cta: '清空记录',
      danger: true,
      onConfirm: () => {
        this.plugin.clearTimeline();
        this.renderSettings(true);
      },
    }).open();
  }

  /* ---------------- 事件 ---------------- */

  private handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest('[data-mdl-close]')) {
      this.close();
      return;
    }
    const tab = target.closest<HTMLElement>('[data-set-tab]');
    if (tab) {
      this.setTab = tab.dataset.setTab || 'general';
      this.settingsScroll = 0;
      this.renderSettings();
      tab.focus();
      return;
    }
    const kind = target.closest<HTMLElement>('[data-add-kind]');
    if (kind) {
      this.addKind = (kind.dataset.addKind || 'all') as SourceId;
      this.addResultsScroll = 0;
      this.renderAdd();
      return;
    }
    const add = target.closest<HTMLElement>('[data-add-action]');
    if (add) {
      const row = add.closest<HTMLElement>('[data-add-key]');
      const key = row?.dataset.addKey || '';
      const candidate = key === 'custom'
        ? this.customFromQuery(this.addQuery)
        : this.candidates().find((c) => c.key === key);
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
    if (target.closest('[data-replay-hint]')) {
      this.replayGripHint();
      return;
    }
    if (target.closest('[data-split-reset]')) {
      this.plugin.resetSplit(this.copyId);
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
      if (key === 'form' && (value === 'float' || value === 'bottom' || value === 'last')) {
        this.plugin.setDefaultForm(value);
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
      }
    }
  }

  /** 再看一次拖动引导：宿主侧提供 replayGripHint()；拿不到时留交接，不阻塞设置层 */
  private replayGripHint(): void {
    const rt = this.plugin.copies.get(this.copyId);
    const host = rt?.host as unknown as { replayGripHint?: () => void } | undefined;
    if (typeof host?.replayGripHint === 'function') {
      host.replayGripHint();
    } else {
      new Notice('拖动引导待宿主侧接入 replayGripHint()');
    }
  }

  private handleInput(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (!input.matches('[data-add-search]')) return;
    this.addQuery = input.value;
    this.refreshAddResults();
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
    if (e.key === 'Escape') {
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

  private renderAdd(): void {
    if (!this.layer || this.mode !== 'add') return;
    this.mount(this.addHTML(), { quiet: true });
    this.focusAddSearch();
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

  /** 给面板/设置页复用：把设置层滚动位置留住 */
  private captureSettingsScroll(): void {
    const pane = this.layer?.querySelector<HTMLElement>('.bzhm-set-pane');
    if (pane) this.settingsScroll = pane.scrollTop;
  }
}

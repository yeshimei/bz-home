/**
 * 图标链接：缩略形态（图标区 / 页眉图标 / 状态栏 / 灵动岛）那枚图标的右键菜单，
 * 以及「链接至其他」的纸感界面。
 *
 * 口径（2026-12-12 作者定）：
 *  - 右键菜单三项：「链接至首页浮窗」（默认，高亮）、「链接至其他」与「链接至 bz 功能」；
 *    已经改成别的目标后，第二项直接显示那个目标的名称；
 *  - 「链接至 bz 功能」悬停（或右方向键）展开二级菜单，列本副本面板里全部 bz 功能，
 *    点一条就把图标链接到那条入口（只存入口 id，名字 / 图标跟着入口实时解析）；
 *  - 「链接至其他」开独立界面：像添加入口一样搜索目标（命令 / 笔记 / 文件 / 链接），
 *    选中后自动带出名称与图标；名称、图标都能改，图标可以在 Obsidian 全部图标里搜索；
 *  - 菜单与弹层一律走 bz home 纸感（`bzhm-menu` / `bzhm-mdl-*` + `--bz*` 令牌），
 *    不使用 Obsidian 原生 Menu / Modal —— 这条已写进 AGENTS.md 硬约束。
 *  - 只改这枚图标的链接，不往面板里添加入口；已存在的 iconLink 数据原样可读。
 */
import { App, Notice, getIconIds, setIcon } from 'obsidian';
import type BzHomePlugin from './main';
import type { EntryTarget, EntryTargetKind, IconLink } from './registry';
import {
  TARGET_COLOR,
  TARGET_ICON,
  descFromLink,
  nameFromLink,
  nameFromPath,
} from './targets';
import { t } from './i18n';
import { iconHtml } from './panel';
import { setHtml } from './ui/dom';
import type { IndexEntry } from './vault-index';
import { debounce } from './vault-index';

function esc(s: unknown): string {
  return (typeof s === 'string' || typeof s === 'number' ? String(s) : '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 纸感层里的 Lucide 槽位：装完 HTML 再统一 setIcon，任意图标 id 都能画 */
function iconSlot(name: string, size: number): string {
  return `<span class="bzhm-il-slot" data-il-glyph="${esc(name || 'box')}" style="--il-size:${size}px" aria-hidden="true"></span>`;
}

function sameTarget(a: EntryTarget | null | undefined, b: EntryTarget): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (b.kind === 'command') return (a.command || '') === (b.command || '');
  if (b.kind === 'entry') return (a.entryId || '') === (b.entryId || '');
  if (b.kind === 'link') return (a.url || '') === (b.url || '');
  return (a.path || '') === (b.path || '');
}

/* ==================== 右键菜单 ==================== */

/** 二级菜单里的一条 bz 功能 */
export interface IconMenuBzItem {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface IconMenuState {
  /** 已配置的链接；没有 = 默认打开本副本的首页浮窗 */
  link?: IconLink;
  /** 解析后的目标名称 / 图标（已配置时才有意义） */
  name: string;
  icon: string;
  /** 「链接至 bz 功能」二级菜单：本副本当前可见的 bz 入口（面板同序） */
  bz: IconMenuBzItem[];
  /** 图标当前链接到的 bz 入口 id（没有则空） */
  entryId?: string;
}

export type IconMenuChoice = 'panel' | 'other' | 'bz';

/**
 * 缩略形态图标上的右键菜单：三项，纸感风格。
 * 「链接至 bz 功能」悬停 / 右方向键展开二级菜单，列本副本全部 bz 功能；
 * 位置贴着指针；右侧 / 底部不够时自动翻到另一侧，不超出视口。
 */
export class IconLinkMenu {
  private state: IconMenuState;
  private onChoose: (choice: IconMenuChoice, entryId?: string) => void;
  private el: HTMLElement | null = null;
  private bzBtn: HTMLElement | null = null;
  private flyout: HTMLElement | null = null;
  private bzOpen = false;
  /** 打开时的视口尺寸：只有尺寸真的变了才关，避免同尺寸重排把菜单抖掉 */
  private vw = 0;
  private vh = 0;

  constructor(state: IconMenuState, onChoose: (choice: IconMenuChoice, entryId?: string) => void) {
    this.state = state;
    this.onChoose = onChoose;
  }

  showAt(x: number, y: number): void {
    this.close();
    // 同一时刻只留一个菜单：别处残留的（长按 + 右键交替）先清掉
    document.querySelectorAll('.bzhm-menu').forEach((n) => n.remove());

    const el = createDiv({ cls: 'bzhm-menu' });
    el.setAttribute('role', 'menu');
    el.tabIndex = -1;
    setHtml(el, this.html());
    document.body.appendChild(el);
    this.el = el;
    this.bzBtn = el.querySelector<HTMLElement>('[data-sub="bz"]');
    this.flyout = el.querySelector<HTMLElement>('[data-bz-flyout]');
    this.hydrate(el);

    // 先量尺寸再夹到视口内：靠右 / 靠底时整块翻到指针另一侧
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.vw = vw;
    this.vh = vh;
    const left = Math.min(Math.max(8, x), Math.max(8, vw - rect.width - 8));
    const top = y + rect.height + 10 > vh ? Math.max(8, y - rect.height - 10) : y;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;

    el.addEventListener('click', this.onClick);
    el.addEventListener('keydown', this.onKey);
    el.addEventListener('mouseover', this.onOver);
    document.addEventListener('pointerdown', this.onDown, true);
    document.addEventListener('keydown', this.onEsc, true);
    document.addEventListener('scroll', this.onDismiss, true);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onDismiss);

    // 焦点先落在菜单本身：指针打开时不该有个像「已选中」的高亮环；
    // 按方向键再由下面的 keydown 把焦点交给具体条目。
    el.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.el) return;
    this.closeBz();
    this.el.removeEventListener('click', this.onClick);
    this.el.removeEventListener('keydown', this.onKey);
    this.el.removeEventListener('mouseover', this.onOver);
    document.removeEventListener('pointerdown', this.onDown, true);
    document.removeEventListener('keydown', this.onEsc, true);
    document.removeEventListener('scroll', this.onDismiss, true);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onDismiss);
    this.el.remove();
    this.el = null;
    this.bzBtn = null;
    this.flyout = null;
  }

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    // 「链接至 bz 功能」：点一下也能展开（触屏 / 键盘不靠悬停），鼠标点不会反手收起
    if (target.closest('[data-sub="bz"]')) {
      evt.preventDefault();
      this.openBz(true);
      return;
    }
    const pick = target.closest<HTMLElement>('[data-bz-pick]');
    if (pick?.dataset.bzPick) {
      evt.preventDefault();
      const id = pick.dataset.bzPick;
      this.close();
      this.onChoose('bz', id);
      return;
    }
    const item = target.closest<HTMLElement>('[data-choice]');
    if (!item) return;
    evt.preventDefault();
    const choice = item.dataset.choice as IconMenuChoice;
    this.close();
    this.onChoose(choice);
  };

  private onKey = (evt: KeyboardEvent): void => {
    if (evt.key === 'ArrowRight') {
      if (this.bzBtn && document.activeElement === this.bzBtn) {
        evt.preventDefault();
        this.openBz(true);
      }
      return;
    }
    if (evt.key === 'ArrowLeft') {
      if (this.flyout && !this.flyout.hidden && this.flyout.contains(document.activeElement)) {
        evt.preventDefault();
        this.closeBz();
        this.bzBtn?.focus();
      }
      return;
    }
    if (evt.key !== 'ArrowDown' && evt.key !== 'ArrowUp' && evt.key !== 'Tab') return;
    const items = this.focusItems();
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    evt.preventDefault();
    const step = evt.key === 'ArrowUp' ? -1 : 1;
    items[(at + step + items.length) % items.length]?.focus();
  };

  private onEsc = (evt: KeyboardEvent): void => {
    if (evt.key !== 'Escape') return;
    evt.preventDefault();
    evt.stopPropagation();
    if (this.bzOpen) {
      this.closeBz();
      this.bzBtn?.focus();
      return;
    }
    this.close();
  };

  private onDown = (evt: PointerEvent): void => {
    if (this.el?.contains(evt.target as Node)) return;
    this.close();
  };

  private onDismiss = (): void => this.close();

  private onResize = (): void => {
    if (window.innerWidth === this.vw && window.innerHeight === this.vh) return;
    this.close();
  };

  /** 鼠标只悬停「链接至 bz 功能」时展开二级菜单；移到别的项就收起 */
  private onOver = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-bz-row]')) this.openBz(false);
    else this.closeBz();
  };

  private focusItems(): HTMLElement[] {
    return Array.from(this.el?.querySelectorAll<HTMLElement>('.bzhm-menu-item, .bzhm-bz-item') ?? [])
      .filter((el) => el.offsetParent !== null);
  }

  private openBz(focusFirst: boolean): void {
    if (!this.el || !this.bzBtn || !this.flyout || this.bzOpen) return;
    this.flyout.hidden = false;
    this.bzOpen = true;
    this.bzBtn.setAttribute('aria-expanded', 'true');
    this.placeBz();
    if (focusFirst) this.flyout.querySelector<HTMLElement>('.bzhm-bz-item')?.focus();
  }

  private closeBz(): void {
    if (!this.flyout || !this.bzOpen) return;
    this.flyout.hidden = true;
    this.flyout.style.removeProperty('left');
    this.flyout.style.removeProperty('top');
    this.bzOpen = false;
    this.bzBtn?.setAttribute('aria-expanded', 'false');
  }

  /** 二级菜单贴着一级菜单：右边放不下就翻到左边，底部放不下就往上收 */
  private placeBz(): void {
    if (!this.el || !this.flyout || !this.bzBtn) return;
    const menuRect = this.el.getBoundingClientRect();
    const itemRect = this.bzBtn.getBoundingClientRect();
    const flyRect = this.flyout.getBoundingClientRect();
    const pad = 8;
    let left = menuRect.right + 4;
    if (left + flyRect.width > window.innerWidth - pad) left = menuRect.left - flyRect.width - 4;
    left = Math.max(pad, Math.min(left, window.innerWidth - flyRect.width - pad));
    let top = itemRect.top - 8;
    top = Math.min(top, window.innerHeight - flyRect.height - pad);
    top = Math.max(pad, top);
    this.flyout.style.left = `${Math.round(left)}px`;
    this.flyout.style.top = `${Math.round(top)}px`;
  }

  /** 站内图标一律先装槽位再 setIcon：自定义 / 第三方图标也能画出来 */
  private hydrate(root: HTMLElement): void {
    for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-il-glyph]'))) {
      setIcon(slot, slot.dataset.ilGlyph || 'box');
    }
  }

  private bzHTML(): string {
    if (!this.state.bz.length) return `<div class="bzhm-bz-empty">${t('还没有 bz 功能')}</div>`;
    return this.state.bz.map((item) => {
      const on = item.id === this.state.entryId;
      return `<button type="button" class="bzhm-bz-item${on ? ' bzhm-is-on' : ''}" role="menuitemradio" aria-checked="${on}" data-bz-pick="${esc(item.id)}">
        <span class="bzhm-bz-ic" style="color:${esc(item.color)};background:color-mix(in srgb, ${esc(item.color)} 12%, transparent)">${iconSlot(item.icon || 'box', 14)}</span>
        <span class="bzhm-bz-name">${esc(item.name)}</span>
        ${on ? `<span class="bzhm-menu-mark">${iconHtml('check', 12)}</span>` : ''}
      </button>`;
    }).join('');
  }

  private html(): string {
    const { link, name, icon, bz, entryId } = this.state;
    const has = !!link;
    const otherTitle = has ? name || t('链接至其他') : t('链接至其他');
    const current = entryId ? bz.find((item) => item.id === entryId) : undefined;
    return `<button type="button" class="bzhm-menu-item${has ? '' : ' bzhm-is-on'}" role="menuitemradio" aria-checked="${!has}" data-choice="panel">
        ${iconSlot('layout-grid', 15)}
        <span class="bzhm-menu-t">${t('链接至首页浮窗')}</span>
        ${has ? '' : `<span class="bzhm-menu-mark">${iconHtml('check', 13)}</span>`}
      </button>
      <button type="button" class="bzhm-menu-item${has ? ' bzhm-is-on' : ''}" role="menuitemradio" aria-checked="${has}" data-choice="other">
        ${iconSlot(has ? icon || TARGET_ICON.link : 'link', 15)}
        <span class="bzhm-menu-t">${esc(otherTitle)}</span>
        ${has ? `<span class="bzhm-menu-sub">${t('链接至其他')}</span>` : ''}
      </button>
      <div class="bzhm-menu-row" data-bz-row>
        <button type="button" class="bzhm-menu-item${current ? ' bzhm-is-on' : ''}" role="menuitem" aria-haspopup="menu" aria-expanded="false" data-sub="bz">
          ${iconSlot(current?.icon || TARGET_ICON.entry, 15)}
          <span class="bzhm-menu-t">${t('链接至 bz 功能')}</span>
          ${current ? `<span class="bzhm-menu-sub">${esc(current.name)}</span>` : ''}
          <span class="bzhm-menu-caret">${iconSlot('chevron-right', 13)}</span>
        </button>
        <div class="bzhm-menu bzhm-menu--bz" data-bz-flyout role="menu" aria-label="${t('bz 功能')}" hidden>${this.bzHTML()}</div>
      </div>`;
  }
}

/* ==================== 链接至其他：纸感界面 ==================== */

type PickGroup = 'link' | 'command' | 'note' | 'image' | 'video' | 'audio' | 'pdf' | 'script' | 'file';

interface PickedTarget {
  key: string;
  group: PickGroup;
  target: EntryTarget;
  name: string;
  icon: string;
  color: string;
  tag: string;
  /** 第二行：路径 / 命令 id / 链接说明 */
  source: string;
}

/** 结果分组顺序：命令 → 笔记 → 图片 → 视频 → 音频 → PDF → 脚本 → 文件；链接单独置顶 */
const GROUP_ORDER: Array<{ group: PickGroup; n: string; tag: string }> = [
  { group: 'command', n: '命令', tag: '命令' },
  { group: 'note', n: '笔记', tag: 'Markdown' },
  { group: 'image', n: '图片', tag: '图片' },
  { group: 'video', n: '视频', tag: '视频' },
  { group: 'audio', n: '音频', tag: '音频' },
  { group: 'pdf', n: 'PDF', tag: 'PDF' },
  { group: 'script', n: '脚本', tag: '脚本' },
  { group: 'file', n: '文件', tag: '文件' },
];

/** 缩略形态图标「链接至其他」的独立界面：搜索目标 → 带出名称 / 图标 → 可改 → 保存 */
export class IconLinkOverlay {
  private app: App;
  private plugin: BzHomePlugin;
  private copyId: string;
  private onSaved?: () => void;

  private layer: HTMLElement | null = null;
  private query = '';
  private iconQuery = '';
  private target: EntryTarget | null = null;
  private nameValue = '';
  private iconValue = '';
  /** 名称 / 图标是否是随目标自动填的：用户手改过就不再跟着换 */
  private nameTouched = false;
  private iconTouched = false;
  private iconPickerOpen = false;
  private iconRendered = 96;
  private icons: string[] = [];
  private candidates: PickedTarget[] = [];

  private onLayerClick = (e: MouseEvent): void => this.handleClick(e);
  private onLayerInput = (e: Event): void => this.handleInput(e);
  private onLayerKey = (e: KeyboardEvent): void => this.handleKey(e);
  private onLayerScroll = (e: Event): void => this.handleScroll(e);
  private searchLater = debounce(() => this.refreshResults(), 130);
  private iconSearchLater = debounce(() => this.refreshIcons(), 130);

  constructor(app: App, plugin: BzHomePlugin, copyId: string, onSaved?: () => void) {
    this.app = app;
    this.plugin = plugin;
    this.copyId = copyId;
    this.onSaved = onSaved;

    const preset = plugin.getIconLink(copyId);
    if (preset) {
      this.target = preset.target;
      this.nameValue = preset.name || '';
      this.iconValue = preset.icon || '';
      // 已存过的名字 / 图标先原样显示；这回没动手改，换目标时仍跟着目标自动换
      this.nameTouched = false;
      this.iconTouched = false;
    }
  }

  open(): void {
    this.close();
    const layer = createDiv();
    layer.className = 'bzhm-mdl-layer';
    layer.setAttribute('data-bzhm-mdl', 'iconlink');
    setHtml(layer, this.html());
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onLayerClick);
    layer.addEventListener('input', this.onLayerInput);
    layer.addEventListener('scroll', this.onLayerScroll, true);
    document.addEventListener('keydown', this.onLayerKey, true);
    this.hydrate(layer);
    window.setTimeout(() => {
      this.layer?.querySelector<HTMLInputElement>('[data-il-search]')?.focus();
    }, 0);
  }

  close(): void {
    this.searchLater.cancel();
    this.iconSearchLater.cancel();
    if (this.layer) {
      this.layer.removeEventListener('click', this.onLayerClick);
      this.layer.removeEventListener('input', this.onLayerInput);
      this.layer.removeEventListener('scroll', this.onLayerScroll, true);
      this.layer.remove();
      this.layer = null;
    }
    document.removeEventListener('keydown', this.onLayerKey, true);
  }

  /* ---------------- 渲染 ---------------- */

  private html(): string {
    return `<div class="bzhm-mdl-card bzhm-mdl-card--link" role="dialog" aria-modal="true" aria-label="${t('链接至其他')}">
      <div class="bzhm-mdl-head">
        <div class="bzhm-mdl-title"><h3>${t('链接至其他')}</h3>
          <button type="button" class="bzhm-mdl-x" data-mdl-close aria-label="${t('关闭')}">${iconHtml('x', 16)}</button></div>
        <p class="bzhm-mdl-sub">${t('选一条命令、笔记、文件或链接，自动带出名称与图标；名称和图标都能改。')}</p>
      </div>
      <div class="bzhm-il-shell">
        <section class="bzhm-il-pane">
          <div class="bzhm-mdl-search">${iconHtml('search', 14)}<input data-il-search type="search" value="${esc(this.query)}" placeholder="${t('搜索命令、笔记、文件，或粘贴链接 / 库内路径…')}" aria-label="${t('搜索目标')}" autofocus></div>
          <div class="bzhm-add-results bzhm-noscroll" data-il-results>${this.resultsHTML()}</div>
        </section>
        <aside class="bzhm-il-side">
          <div class="bzhm-il-current" data-il-current>
            <span class="bzhm-il-icbox" data-il-glyph="${esc(this.resolvedIcon())}"></span>
            <div class="bzhm-il-current-main">
              <b>${esc(this.resolvedName() || t('还没选目标'))}</b>
              <span class="bzhm-il-src">${esc(this.targetSource())}</span>
            </div>
          </div>
          <label class="bzhm-il-field"><span>${t('名称')}</span>
            <input class="bzhm-il-input" data-il-name value="${esc(this.nameValue)}" placeholder="${t('留空按目标自动给')}"></label>
          <div class="bzhm-il-field"><span>${t('图标')}</span>
            <div class="bzhm-il-iconrow">
              <span class="bzhm-il-icbox" data-il-preview data-il-glyph="${esc(this.resolvedIcon())}"></span>
              <input class="bzhm-il-input" data-il-icon value="${esc(this.iconValue)}" placeholder="${t('留空按目标类型自动')}">
              <button type="button" class="bzhm-mdl-btn" data-il-icon-toggle aria-expanded="${this.iconPickerOpen}">${t('搜索图标')}</button>
            </div>
          </div>
          <div class="bzhm-il-iconpick" data-il-iconpick${this.iconPickerOpen ? '' : ' hidden'}>
            <div class="bzhm-mdl-search">${iconHtml('search', 13)}<input data-il-icon-q type="search" value="${esc(this.iconQuery)}" placeholder="${t('搜索 Obsidian 全部图标…')}" aria-label="${t('搜索图标')}"></div>
            <div class="bzhm-il-icons bzhm-noscroll" data-il-icons>${this.iconsHTML()}</div>
            <div class="bzhm-il-iconhint" data-il-iconhint>${esc(this.iconHint())}</div>
          </div>
        </aside>
      </div>
      <div class="bzhm-mdl-foot">
        ${this.plugin.getIconLink(this.copyId)
          ? `<button type="button" class="bzhm-mdl-btn" data-il-reset>${iconHtml('layout', 12)}<span>${t('恢复为首页浮窗')}</span></button>`
          : `<span class="bzhm-il-footnote">${t('保存后，右键菜单第二项显示这个名称')}</span>`}
        <span class="bzhm-il-foot-actions">
          <button type="button" class="bzhm-mdl-btn" data-il-cancel>${t('取消')}</button>
          <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-il-save>${t('保存')}</button></span>
      </div>
    </div>`;
  }

  private hydrate(root: HTMLElement): void {
    for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-il-glyph]'))) {
      setIcon(slot, slot.dataset.ilGlyph || 'box');
    }
  }

  /** 名称：手填的 > 随目标自动的 > 空 */
  private resolvedName(): string {
    return this.nameValue.trim() || this.autoName();
  }

  private resolvedIcon(): string {
    return this.iconValue.trim() || this.autoIcon();
  }

  private autoName(): string {
    const target = this.target;
    if (!target) return '';
    if (target.kind === 'command') return this.commandMeta(target.command || '')?.name || '';
    if (target.kind === 'entry') return this.plugin.getEntry(target.entryId || '')?.name || '';
    if (target.kind === 'link') return nameFromLink(target.url || '');
    return nameFromPath(target.path || '');
  }

  private autoIcon(): string {
    const target = this.target;
    if (!target) return 'link';
    if (target.kind === 'command') return this.commandMeta(target.command || '')?.icon || TARGET_ICON.command;
    if (target.kind === 'entry') return this.plugin.getEntry(target.entryId || '')?.icon || TARGET_ICON.entry;
    return TARGET_ICON[target.kind];
  }

  private commandMeta(id: string): { name?: string; icon?: string } | undefined {
    if (!id) return undefined;
    const api = (this.app as unknown as { commands?: { commands?: Record<string, unknown> } }).commands;
    return api?.commands?.[id] as { name?: string; icon?: string } | undefined;
  }

  private targetSource(): string {
    const target = this.target;
    if (!target) return t('从左边挑一条，名称和图标会自动带出');
    if (target.kind === 'command') return target.command || '';
    if (target.kind === 'entry') {
      const entry = this.plugin.getEntry(target.entryId || '');
      return entry ? t('bz 功能 · {name}', { name: entry.name }) : t('bz 功能');
    }
    if (target.kind === 'link') return target.url || '';
    return target.path || '';
  }

  private iconHint(): string {
    const total = this.allIcons().length;
    return t('共 {n} 个图标，输入关键词缩小范围', { n: total });
  }

  private allIcons(): string[] {
    if (this.icons.length) return this.icons;
    try {
      // Obsidian 的内置图标 id 带 lucide- 前缀，和 setIcon / 入口里存的写法不一致；
      // 统一剥掉前缀并去重，存进 iconLink 的就是 panel-left 这种干净名字。
      const seen = new Set<string>();
      for (const raw of getIconIds()) {
        const id = raw.startsWith('lucide-') ? raw.slice(7) : raw;
        if (id) seen.add(id);
      }
      this.icons = [...seen].sort((a, b) => a.localeCompare(b));
    } catch {
      this.icons = [];
    }
    return this.icons;
  }

  /* ---------------- 目标搜索 ---------------- */

  private resultsHTML(): string {
    this.candidates = this.computeCandidates();
    if (!this.candidates.length) {
      return `<div class="bzhm-add-empty">${t('没有找到')}</div>`;
    }
    const parts: string[] = [];
    const link = this.candidates.filter((c) => c.group === 'link');
    if (link.length) {
      parts.push(`<div class="bzhm-add-group" data-il-group="link">${link.map((c) => this.rowHTML(c)).join('')}</div>`);
    }
    for (const meta of GROUP_ORDER) {
      const items = this.candidates.filter((c) => c.group === meta.group);
      if (!items.length) continue;
      parts.push(`<div class="bzhm-add-group" data-il-group="${meta.group}">
        <div class="bzhm-add-group-head"><span class="bzhm-lbl">${t(meta.n)}</span><span class="bzhm-add-meta">${items.length}</span></div>
        ${items.map((c) => this.rowHTML(c)).join('')}
      </div>`);
    }
    return parts.join('');
  }

  private rowHTML(c: PickedTarget): string {
    const on = sameTarget(this.target, c.target);
    return `<button type="button" class="bzhm-add-row bzhm-il-row${on ? ' bzhm-is-on' : ''}" data-il-pick="${esc(c.key)}" aria-pressed="${on}">
      <span class="bzhm-add-ic" style="color:${esc(c.color)};background:color-mix(in srgb, ${esc(c.color)} 12%, transparent)">${iconSlot(c.icon, 16)}</span>
      <div class="bzhm-add-main"><div class="bzhm-add-name"><b>${esc(c.name)}</b><span class="bzhm-add-tag" style="color:${esc(c.color)};background:color-mix(in srgb, ${esc(c.color)} 9%, transparent)">${esc(c.tag)}</span></div>
        <span>${esc(c.source)}</span></div>
      <span class="bzhm-il-check${on ? ' bzhm-is-on' : ''}">${iconHtml('check', 13)}</span>
    </button>`;
  }

  private computeCandidates(): PickedTarget[] {
    const q = this.query.trim();
    const out: PickedTarget[] = [];
    const push = (c: PickedTarget): void => {
      if (out.some((o) => o.key === c.key)) return;
      out.push(c);
    };
    if (q) {
      const link = this.linkCandidate(q);
      if (link) push(link);
      for (const c of this.commandCandidates(q)) push(c);
      for (const hit of this.plugin.vaultIndex.search(q, 40)) push(this.fromIndex(hit.entry));
      // 直接给出的库内路径：子串打分没命中也放进来
      const direct = this.plugin.vaultIndex.byPath(q);
      if (direct) push(this.fromIndex(direct));
    } else {
      const recent = this.app.vault.getFiles()
        .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0))
        .slice(0, 12);
      for (const f of recent) {
        const entry = this.plugin.vaultIndex.byPath(f.path);
        if (entry) push(this.fromIndex(entry));
      }
    }
    return out;
  }

  private fromIndex(entry: IndexEntry): PickedTarget {
    const epub = entry.ext === 'epub';
    const group: PickGroup = epub ? 'file' : entry.kind;
    const kind: EntryTargetKind = group === 'pdf' ? 'file' : group;
    const tag = epub ? 'EPUB' : (GROUP_ORDER.find((g) => g.group === group)?.tag || '文件');
    return {
      key: `file:${entry.path}`,
      group,
      target: { kind, path: entry.path },
      name: nameFromPath(entry.name),
      icon: epub ? 'book' : TARGET_ICON[kind],
      color: epub ? '#2F9E5F' : TARGET_COLOR[kind],
      tag: t(tag),
      source: entry.path,
    };
  }

  private commandCandidates(q: string): PickedTarget[] {
    const api = (this.app as unknown as {
      commands?: { commands?: Record<string, unknown>; listCommands?: () => unknown[] };
    }).commands;
    if (!api) return [];
    let list: unknown[] = [];
    try {
      list = typeof api.listCommands === 'function' ? api.listCommands() : Object.values(api.commands || {});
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
    return scored.slice(0, 24).map((c) => ({
      key: `command:${c.id}`,
      group: 'command',
      target: { kind: 'command', command: c.id },
      name: c.name,
      icon: c.icon || TARGET_ICON.command,
      color: TARGET_COLOR.command,
      tag: t('命令'),
      source: c.id,
    }));
  }

  private linkCandidate(value: string): PickedTarget | null {
    const v = value.trim();
    if (!v || !/^(https?|obsidian|mailto):/i.test(v)) return null;
    return {
      key: `link:${v}`,
      group: 'link',
      target: { kind: 'link', url: v },
      name: nameFromLink(v) || t('链接'),
      icon: TARGET_ICON.link,
      color: TARGET_COLOR.link,
      tag: t('链接'),
      source: descFromLink(v),
    };
  }

  /* ---------------- 图标网格 ---------------- */

  private iconsHTML(): string {
    const all = this.allIcons();
    const q = this.iconQuery.trim().toLowerCase();
    const hits = q ? all.filter((id) => id.toLowerCase().includes(q)) : all;
    const slice = hits.slice(0, this.iconRendered);
    if (!slice.length) return `<div class="bzhm-add-empty">${t('没有找到')}</div>`;
    const current = this.resolvedIcon();
    const more = hits.length > slice.length
      ? `<div class="bzhm-il-iconmore">${t('还有 {n} 个，继续输入缩小范围', { n: hits.length - slice.length })}</div>`
      : '';
    return slice.map((id) => `<button type="button" class="bzhm-il-icon${id === current ? ' bzhm-is-on' : ''}" data-il-icon-pick="${esc(id)}" title="${esc(id)}" aria-label="${esc(id)}">${iconSlot(id, 16)}</button>`).join('') + more;
  }

  private refreshIcons(): void {
    if (!this.layer) return;
    const box = this.layer.querySelector<HTMLElement>('[data-il-icons]');
    if (!box) return;
    const top = box.scrollTop;
    setHtml(box, this.iconsHTML());
    this.hydrate(box);
    box.scrollTop = top;
    const hint = this.layer.querySelector<HTMLElement>('[data-il-iconhint]');
    if (hint) hint.textContent = this.iconHint();
  }

  private refreshResults(): void {
    if (!this.layer) return;
    const box = this.layer.querySelector<HTMLElement>('[data-il-results]');
    if (!box) return;
    setHtml(box, this.resultsHTML());
    this.hydrate(box);
    box.scrollTop = 0;
  }

  /** 换目标 / 改名称 / 改图标：只重画选中态与侧栏，不打断输入框焦点 */
  private refreshSide(): void {
    if (!this.layer) return;
    const name = this.layer.querySelector<HTMLElement>('[data-il-current] b');
    if (name) name.textContent = this.resolvedName() || t('还没选目标');
    const src = this.layer.querySelector<HTMLElement>('[data-il-current] .bzhm-il-src');
    if (src) src.textContent = this.targetSource();
    for (const box of Array.from(this.layer.querySelectorAll<HTMLElement>('[data-il-current] .bzhm-il-icbox, [data-il-preview]'))) {
      box.dataset.ilGlyph = this.resolvedIcon();
      setIcon(box, this.resolvedIcon());
    }
    const results = this.layer.querySelector<HTMLElement>('[data-il-results]');
    if (results) {
      const top = results.scrollTop;
      setHtml(results, this.resultsHTML());
      this.hydrate(results);
      results.scrollTop = top;
    }
    const icons = this.layer.querySelector<HTMLElement>('[data-il-icons]');
    if (icons) {
      const top = icons.scrollTop;
      setHtml(icons, this.iconsHTML());
      this.hydrate(icons);
      icons.scrollTop = top;
    }
  }

  /* ---------------- 交互 ---------------- */

  private handleClick(evt: MouseEvent): void {
    const target = evt.target as HTMLElement | null;
    if (!target) return;

    if (target === this.layer) {
      this.close();
      return;
    }
    if (target.closest('[data-mdl-close], [data-il-cancel]')) {
      evt.preventDefault();
      this.close();
      return;
    }
    if (target.closest('[data-il-save]')) {
      evt.preventDefault();
      this.save();
      return;
    }
    if (target.closest('[data-il-reset]')) {
      evt.preventDefault();
      this.reset();
      return;
    }
    if (target.closest('[data-il-icon-toggle]')) {
      evt.preventDefault();
      this.toggleIconPicker();
      return;
    }
    const iconPick = target.closest<HTMLElement>('[data-il-icon-pick]');
    if (iconPick?.dataset.ilIconPick) {
      evt.preventDefault();
      this.iconValue = iconPick.dataset.ilIconPick;
      this.iconTouched = true;
      const input = this.layer?.querySelector<HTMLInputElement>('[data-il-icon]');
      if (input) input.value = this.iconValue;
      this.refreshSide();
      // 选完图标收起网格，把注意力还给名称与保存
      this.toggleIconPicker(false);
      return;
    }
    const pick = target.closest<HTMLElement>('[data-il-pick]');
    if (pick?.dataset.ilPick) {
      evt.preventDefault();
      this.pick(pick.dataset.ilPick);
    }
  }

  private handleInput(evt: Event): void {
    const el = evt.target as HTMLInputElement | null;
    if (!el) return;
    if (el.matches('[data-il-search]')) {
      this.query = el.value;
      this.searchLater();
      return;
    }
    if (el.matches('[data-il-icon-q]')) {
      this.iconQuery = el.value;
      this.iconRendered = 96;
      this.iconSearchLater();
      return;
    }
    if (el.matches('[data-il-name]')) {
      this.nameValue = el.value;
      this.nameTouched = el.value.trim().length > 0;
      const name = this.layer?.querySelector<HTMLElement>('[data-il-current] b');
      if (name) name.textContent = this.resolvedName() || t('还没选目标');
      return;
    }
    if (el.matches('[data-il-icon]')) {
      this.iconValue = el.value.trim();
      this.iconTouched = this.iconValue.length > 0;
      const prev = this.layer?.querySelector<HTMLElement>('[data-il-preview]');
      if (prev) {
        prev.dataset.ilGlyph = this.resolvedIcon();
        setIcon(prev, this.resolvedIcon());
      }
    }
  }

  private handleKey(evt: KeyboardEvent): void {
    if (!this.layer) return;
    if (evt.key === 'Tab') {
      // 焦点陷阱：Tab / Shift+Tab 在弹层内循环，不落到背后的 Obsidian
      const items = this.focusables();
      if (!items.length) {
        evt.preventDefault();
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? items.indexOf(active) : -1;
      evt.preventDefault();
      if (evt.shiftKey) {
        if (idx <= 0) items[items.length - 1]?.focus();
        else items[idx - 1]?.focus();
      } else if (idx < 0 || idx === items.length - 1) {
        items[0]?.focus();
      } else {
        items[idx + 1]?.focus();
      }
      return;
    }
    if (evt.key !== 'Escape') return;
    evt.preventDefault();
    evt.stopPropagation();
    if (this.iconPickerOpen) {
      this.toggleIconPicker(false);
      return;
    }
    this.close();
  }

  private focusables(): HTMLElement[] {
    if (!this.layer) return [];
    return Array.from(this.layer.querySelectorAll<HTMLElement>('button, input, [tabindex]:not([tabindex="-1"])'))
      .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
  }

  private handleScroll(evt: Event): void {
    const box = evt.target as HTMLElement | null;
    if (!box || !this.layer?.contains(box)) return;
    if (!box.matches('[data-il-icons]')) return;
    const all = this.allIcons();
    const q = this.iconQuery.trim().toLowerCase();
    const total = q ? all.filter((id) => id.toLowerCase().includes(q)).length : all.length;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - 24) return;
    if (this.iconRendered >= total) return;
    this.iconRendered = Math.min(total, this.iconRendered + 144);
    this.refreshIcons();
  }

  private toggleIconPicker(force?: boolean): void {
    this.iconPickerOpen = force ?? !this.iconPickerOpen;
    const pick = this.layer?.querySelector<HTMLElement>('[data-il-iconpick]');
    if (pick) pick.hidden = !this.iconPickerOpen;
    const btn = this.layer?.querySelector<HTMLElement>('[data-il-icon-toggle]');
    if (btn) btn.setAttribute('aria-expanded', String(this.iconPickerOpen));
    this.layer?.querySelector('.bzhm-il-shell')?.classList.toggle('bzhm-is-iconpicking', this.iconPickerOpen);
    if (this.iconPickerOpen) {
      this.iconRendered = 96;
      this.refreshIcons();
      window.setTimeout(() => this.layer?.querySelector<HTMLInputElement>('[data-il-icon-q]')?.focus(), 0);
    }
  }

  private pick(key: string): void {
    const cand = this.candidates.find((c) => c.key === key);
    if (!cand) return;
    this.target = cand.target;
    if (!this.nameTouched) {
      this.nameValue = '';
      const input = this.layer?.querySelector<HTMLInputElement>('[data-il-name]');
      if (input) input.value = '';
    }
    if (!this.iconTouched) {
      this.iconValue = '';
      const input = this.layer?.querySelector<HTMLInputElement>('[data-il-icon]');
      if (input) input.value = '';
    }
    this.refreshSide();
  }

  private save(): void {
    if (!this.target) {
      new Notice(t('先选一个目标'));
      return;
    }
    this.plugin.setIconLink(this.copyId, {
      target: this.target,
      name: this.nameValue.trim() || undefined,
      icon: this.iconValue.trim() || undefined,
    });
    this.onSaved?.();
    this.close();
  }

  private reset(): void {
    this.plugin.setIconLink(this.copyId, null);
    this.onSaved?.();
    this.close();
  }
}

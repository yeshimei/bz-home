/**
 * 纸感弹层：添加入口 / 设置。
 *
 * 不继承 Obsidian 原生 Modal 的外壳：层挂在 body，样式全部走 bzhm-mdl-*，
 * 这样边框、阴影、间距才能和 design/forms-prototype.html 对齐。
 */
import { App, Notice, setIcon } from 'obsidian';
import type BzHomePlugin from './main';
import { entryGlyphHtml, hasIcon, iconHtml } from './panel';
import { ConfirmModal } from './confirm-modal';
import { EntryDeleteDialog, EntryEditOverlay, EntryRepairDialog, EntryRowMenu } from './entry-edit-overlay';
import { aboutPageHTML, type AboutState, type AboutView, type PageLinks } from './pages';
import { openChangelogModal } from './changelog-modal';
import { openSupportModal } from './support-modal';
import { t } from './i18n';
import { REPO_URL, RELEASES_URL, VIDEO_URL } from './data/plugin-update';
import { isBzMainEntry, type EntryTargetKind } from './registry';
import {
  TARGET_COLOR,
  TARGET_ICON,
  descFromLink,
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
import { setHtml } from './ui/dom';
import { kindLabel } from './host/host';
import {
  LAYOUT_PRESETS,
  MULTI_FORMS,
  MULTI_FORM_NAME,
  PAGE_IDS,
  PAGE_NAME,
  SINGLE_FORM_NAME,
  TRIGGER_KEYS,
  TRIGGER_NAME,
  MAX_ITEMS,
  applyPreset,
  itemsEqual,
  mergeVisibleOrder,
  presetItems,
  removeItem,
  resetItems,
  setPageOrder,
  setSingle,
  setTrigger,
  singlePageFor,
  timelineLeadsEntries,
  togglePage,
  visiblePages,
} from './workbench/model';
import type {
  Domain,
  MultiFormKey,
  PageId,
  SingleFormKey,
  TriggerKey,
  WorkbenchConfig,
} from './workbench/types';
import { widgetDef } from './workbench/registry';
import type { WorkbenchBridge } from './workbench/view';
import { iconSlotHtml } from './icon-catalog';
import { CopyEditOverlay, CopyRowMenu } from './copy-edit-overlay';
import {
  isThirdParty,
  type ProviderSettings,
  type SettingsGroup,
  type SettingsItem,
  type SettingsValue,
} from './surface/protocol';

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

/**
 * 灵动岛应用清单：完全由运行中的 provider 长出来。
 * 内置项不再写死名字与颜色——它们和第三方一样靠 hello 声明，
 * 没连上时列表里出现的是「占位说明」，而不是一份宿主维护的名单。
 */
interface IslandAppView {
  id: string;
  name: string;
  vendor: 'bz' | 'third';
  order: number;
  version: string;
  icon: string;
  color: string;
  sub: string;
  /** 已连上（有声明设置 / 有卡 / 已授权） */
  connected: boolean;
  allowed: boolean;
  pending: boolean;
  cards: number;
  settings: ProviderSettings | null;
  values: Record<string, SettingsValue>;
}

function escapeHtml(s: unknown): string {
  return (typeof s === 'string' || typeof s === 'number' || typeof s === 'bigint'
    || typeof s === 'boolean' ? String(s) : '')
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
const isMultiForm = (v: string | undefined): v is MultiFormKey =>
  !!v && (MULTI_FORMS as readonly string[]).includes(v);
const isPageId = (v: string | undefined): v is PageId =>
  !!v && (PAGE_IDS as readonly string[]).includes(v);

/** 方案卡只用身份图标与领域标签表达差异，不再画布局缩略图 */
const WB_PRESET_ICON: Record<string, string> = {
  starter: '<path d="M12 21v-8"/><path d="M12 13c0-3.4 2.3-5.8 6-6 0 3.6-2.4 6-6 6Z"/><path d="M12 15c0-2.8-2-4.9-5.2-5 0 3 2 5 5.2 5Z"/>',
  classic: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z"/>',
  light: '<path d="M20 4c-6.2.2-10.8 3.8-12.4 9.2L6 18l4.8-1.6C16.2 14.8 19.8 10.2 20 4Z"/><path d="M4 20 13 11"/>',
  record: '<path d="M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15H6a1.8 1.8 0 0 1-1.8-1.8V5.3A1.8 1.8 0 0 1 6 3.5Z"/><path d="M8.5 8h5.5M8.5 12h4"/>',
  focus: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
  allday: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',
  exam: '<path d="M6 21V4"/><path d="M6 4.2h11.6l-2.1 4.2 2.1 4.2H6"/>',
  ledger: '<path d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19v17H6.5a2 2 0 0 1-2-2v-13Z"/><path d="M4.5 17.2h14.5"/><path d="M8.5 7.8h6M8.5 11.2h4.5"/>',
  'bz-tools': '<rect x="3.2" y="3.2" width="7" height="7" rx="1.6"/><rect x="13.8" y="3.2" width="7" height="7" rx="1.6"/><rect x="3.2" y="13.8" width="7" height="7" rx="1.6"/><rect x="13.8" y="13.8" width="7" height="7" rx="1.6"/>',
};
const WB_PRESET_TONE: Record<string, string> = {
  starter: 'var(--wb-green)',
  classic: 'var(--wb-accent)',
  light: 'var(--wb-c-reader)',
  record: 'var(--wb-c-bz)',
  focus: 'var(--wb-c-review)',
  allday: 'var(--wb-amber)',
  exam: 'var(--wb-c-sync)',
  ledger: 'var(--wb-c-bill)',
  'bz-tools': 'var(--wb-c-home)',
};
const WB_DOMAIN_ORDER: readonly Domain[] = ['reader', 'review', 'bill', 'sync', 'bz', 'home'];
const WB_DOMAIN_TAG: Record<Domain, readonly [label: string, color: string]> = {
  reader: ['阅读', 'var(--wb-c-reader)'],
  review: ['复习', 'var(--wb-c-review)'],
  bill: ['记账', 'var(--wb-c-bill)'],
  sync: ['同步', 'var(--wb-c-sync)'],
  bz: ['BZ', 'var(--wb-c-bz)'],
  home: ['自带', 'var(--wb-c-home)'],
};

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
  /** 设置页「关于」的内部二级页（支持作者）；更新日志已拆成独立弹窗 */
  private aboutView: AboutView = 'home';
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
  private onLayerDblClick = (e: MouseEvent): void => this.handleDblClick(e);
  private onLayerInput = (e: Event): void => this.handleInput(e);
  private onLayerChange = (e: Event): void => this.handleChange(e);
  private onLayerScroll = (e: Event): void => this.handleScroll(e);
  private onLayerKey = (e: KeyboardEvent): void => this.handleKey(e);
  private onLayerContext = (e: MouseEvent): void => this.showEntryMenu(e);
  private onLayerPointerDown = (e: PointerEvent): void => {
    this.beginEntryLongPress(e);
    this.startEntryDrag(e);
    this.startWbDrag(e);
  };
  private onDragMove = (e: PointerEvent): void => this.moveEntryDrag(e);
  private onDragUp = (): void => this.endEntryDrag();
  private entryMenu = new EntryRowMenu();
  private entryEdit: EntryEditOverlay | null = null;
  private entryDelete = new EntryDeleteDialog();
  private entryRepair = new EntryRepairDialog();
  private copyMenu = new CopyRowMenu();
  private copyEdit: CopyEditOverlay | null = null;
  private longPressTimer = 0;
  private longPressStart: { x: number; y: number; row: HTMLElement } | null = null;
  private suppressClickUntil = 0;
  private dragEntry: HTMLElement | null = null;
  private dragList: HTMLElement | null = null;
  /** 工作台设置页：页面编排预览块拖拽排序 */
  private wbDragRow: HTMLElement | null = null;
  private wbDragList: HTMLElement | null = null;
  private wbDragForm: MultiFormKey | null = null;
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
    this.plugin.checkAnnouncementOnSurface?.();
  }

  /** 设置页开着时，副本数据变化后只重画当前页 */
  refreshIfOpen(): void {
    if (this.layer && this.mode === 'settings') this.renderSettings(true);
  }

  /** 独立更新日志弹窗：升级后首开 / 关于页「更新日志」都走这里 */
  private openChangelog(): void {
    openChangelogModal({
      version: this.plugin.manifest.version,
      links: this.pageLinks(),
      onSupport: () => this.openSupport(),
    });
  }

  /** 独立「支持作者」弹窗：关于页入口与更新日志页脚共用 */
  private openSupport(): void {
    openSupportModal({ links: this.pageLinks() });
  }

  /** 直接落到「关于」的某个二级页：更新提示 / 关于入口走这里 */
  openAbout(view: AboutView | 'log' = 'home'): void {
    if (view === 'log') {
      this.openChangelog();
      return;
    }
    this.aboutView = view;
    this.openSettings('about', null, { quiet: true });
  }

  /** 面板销毁 / 插件卸载：只收层，不再按「返回上一层」跳回去 */
  dispose(): void {
    this.returnTo = null;
    this.triggerEl = null;
    this.copyMenu.close();
    this.copyEdit?.close();
    this.entryRepair.close();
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
    const layer = createDiv();
    layer.className = 'bzhm-mdl-layer';
    if (opts.quiet) layer.classList.add('bzhm-is-quiet');
    layer.setAttribute('data-bzhm-mdl', this.mode || '');
    setHtml(layer, html);
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onLayerClick);
    layer.addEventListener('dblclick', this.onLayerDblClick);
    layer.addEventListener('input', this.onLayerInput);
    layer.addEventListener('change', this.onLayerChange);
    // scroll 事件不冒泡：父层用捕获阶段接收中段容器的滚动
    layer.addEventListener('scroll', this.onLayerScroll, true);
    layer.addEventListener('pointerdown', this.onLayerPointerDown);
    layer.addEventListener('contextmenu', this.onLayerContext);
    document.addEventListener('keydown', this.onLayerKey, true);
    this.hydrateIcons(layer);
    this.centerActiveSettingsTab(layer);
    this.captureTrigger();
    this.focusOnOpen();
  }

  /** 窄屏设置导航横向滚动：打开或切换分组时把当前分组滚到可见处 */
  private centerActiveSettingsTab(layer: HTMLElement): void {
    const nav = layer.querySelector<HTMLElement>('.bzhm-set-nav');
    if (!nav || nav.scrollWidth <= nav.clientWidth + 1) return;
    const on = nav.querySelector<HTMLElement>('.bzhm-set-tab.bzhm-is-on');
    if (!on) return;
    nav.scrollLeft = Math.max(0, on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2);
  }

  private destroyLayer(): void {
    this.cancelEntryDrag();
    this.cancelWbDrag();
    this.cancelEntryLongPress();
    this.entryMenu.close();
    this.entryDelete.close();
    this.entryRepair.close();
    this.entryEdit?.close();
    this.entryEdit = null;
    if (!this.layer) return;
    this.layer.removeEventListener('click', this.onLayerClick);
    this.layer.removeEventListener('dblclick', this.onLayerDblClick);
    this.layer.removeEventListener('input', this.onLayerInput);
    this.layer.removeEventListener('change', this.onLayerChange);
    this.layer.removeEventListener('scroll', this.onLayerScroll, true);
    this.layer.removeEventListener('pointerdown', this.onLayerPointerDown);
    this.layer.removeEventListener('contextmenu', this.onLayerContext);
    document.removeEventListener('keydown', this.onLayerKey, true);
    this.layer.remove();
    this.layer = null;
    this.mode = null;
  }

  private hydrateIcons(root: HTMLElement): void {
    for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-bz-lucide]'))) {
      setIcon(slot, slot.dataset.bzLucide || 'box');
    }
    for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-il-glyph]'))) {
      setIcon(slot, slot.dataset.ilGlyph || 'box');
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

  /* ---------------- 自定义入口：右键 / 长按 / 编辑 ---------------- */

  private beginEntryLongPress(e: PointerEvent): void {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (e.button !== 0) return;
    const target = e.target as Element | null;
    const row = target?.closest<HTMLElement>('.bzhm-set-entry[data-custom="1"]');
    if (!row || !this.layer?.contains(row)) return;
    if (target?.closest('.bzhm-set-switch, input, button, .bzhm-set-grip')) return;
    this.cancelEntryLongPress();
    this.longPressStart = { x: e.clientX, y: e.clientY, row };
    this.longPressTimer = window.setTimeout(() => {
      const start = this.longPressStart;
      this.cancelEntryLongPress();
      if (!start) return;
      this.suppressClickUntil = Date.now() + 700;
      this.openEntryMenu(start.row, start.x, start.y);
    }, 480);
    document.addEventListener('pointermove', this.onLongPressMove, true);
    document.addEventListener('pointerup', this.onLongPressEnd, true);
    document.addEventListener('pointercancel', this.onLongPressEnd, true);
  }

  private onLongPressMove = (e: PointerEvent): void => {
    const start = this.longPressStart;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) this.cancelEntryLongPress();
  };

  private onLongPressEnd = (): void => this.cancelEntryLongPress();

  private cancelEntryLongPress(): void {
    if (this.longPressTimer) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = 0;
    }
    this.longPressStart = null;
    document.removeEventListener('pointermove', this.onLongPressMove, true);
    document.removeEventListener('pointerup', this.onLongPressEnd, true);
    document.removeEventListener('pointercancel', this.onLongPressEnd, true);
  }

  private showEntryMenu(e: MouseEvent): void {
    const target = e.target as Element | null;
    const row = target?.closest<HTMLElement>('.bzhm-set-entry[data-custom="1"]');
    if (!row || !this.layer?.contains(row)) return;
    const id = row.dataset.entryId || '';
    if (!id || !this.plugin.isCustomEntry(id)) return;
    e.preventDefault();
    const rect = row.getBoundingClientRect();
    this.openEntryMenu(row, e.clientX || rect.left + 24, e.clientY || rect.top + 20);
  }

  private openEntryMenu(row: HTMLElement, x: number, y: number): void {
    const id = row.dataset.entryId || '';
    if (!id || !this.plugin.isCustomEntry(id)) return;
    const entry = this.plugin.getEntry(id);
    this.entryMenu.close();
    this.entryMenu.showAt(
      x,
      y,
      () => this.openEntryEdit(id),
      () => this.askDeleteEntry(id, entry?.name || ''),
    );
  }

  private openEntryEdit(entryId: string): void {
    const entry = this.plugin.getEntry(entryId);
    if (!entry || !this.plugin.isCustomEntry(entryId)) return;
    this.entryMenu.close();
    this.entryEdit?.close();
    this.entryEdit = new EntryEditOverlay(this.plugin, entry, (saved) => {
      this.entryEdit = null;
      if (saved) this.renderSettings(true);
    });
    this.entryEdit.open();
  }

  private askDeleteEntry(entryId: string, name: string): void {
    this.entryMenu.close();
    this.entryDelete.open(name, () => {
      this.plugin.removeCustomEntry(entryId);
      this.renderSettings(true);
    });
  }

  /** 入口面板点到失效的自定义入口：弹修复窗（删掉入口 / 重新指定） */
  openDeadEntryDialog(entryId: string): void {
    const entry = this.plugin.getEntry(entryId);
    if (!entry || !this.plugin.isCustomEntry(entryId)) return;
    this.entryRepair.open(entry.name, {
      onRetarget: () => this.openEntryEdit(entryId),
      onDelete: () => {
        this.plugin.removeCustomEntry(entryId);
        if (this.layer && this.mode === 'settings') this.renderSettings(true);
      },
    });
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

  /* 工作台页面编排：预览色块横向拖拽重排 */

  private startWbDrag(e: PointerEvent): void {
    if (e.button !== 0) return;
    const grip = (e.target as Element).closest('[data-wb-pv-grip]');
    if (!grip) return;
    const blk = grip.closest<HTMLElement>('.bzhm-wb-pv-blk');
    const list = blk?.parentElement;
    const form = list?.dataset.wbPvBody as MultiFormKey | undefined;
    if (!blk || !list || !form || !list.classList.contains('bzhm-wb-pv-body')) return;
    e.preventDefault();
    this.cancelWbDrag();
    this.wbDragRow = blk;
    this.wbDragList = list;
    this.wbDragForm = form;
    blk.classList.add('bzhm-wb-pv-blk--drag');
    document.addEventListener('pointermove', this.onWbDragMove);
    document.addEventListener('pointerup', this.onWbDragUp);
    document.addEventListener('pointercancel', this.onWbDragUp);
  }

  private onWbDragMove = (e: PointerEvent): void => {
    const row = this.wbDragRow;
    const list = this.wbDragList;
    if (!row || !list) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const over = hit?.closest<HTMLElement>('.bzhm-wb-pv-blk') ?? null;
    if (over && over !== row && over.parentElement === list) {
      const rect = over.getBoundingClientRect();
      list.insertBefore(row, e.clientX < rect.left + rect.width / 2 ? over : over.nextSibling);
    }
    const pane = list.closest<HTMLElement>('.bzhm-set-pane');
    if (pane) {
      const box = pane.getBoundingClientRect();
      if (e.clientY < box.top + 36) pane.scrollTop -= 12;
      else if (e.clientY > box.bottom - 36) pane.scrollTop += 12;
    }
  };

  private onWbDragUp = (): void => {
    const row = this.wbDragRow;
    const list = this.wbDragList;
    const form = this.wbDragForm;
    const bridge = this.wbBridge();
    if (row && list && form && bridge) {
      const vis = Array.from(list.children)
        .filter((el): el is HTMLElement => el.classList.contains('bzhm-wb-pv-blk'))
        .map((el) => el.dataset.page)
        .filter(Boolean) as PageId[];
      const cfg = bridge.config();
      const cur = cfg.pages[form];
      const next = setPageOrder(cfg, form, mergeVisibleOrder(cur.order, cur.hidden, vis));
      this.cancelWbDrag();
      if (next !== cfg) this.wbCommit(next);
      return;
    }
    this.cancelWbDrag();
  };

  private cancelWbDrag(): void {
    document.removeEventListener('pointermove', this.onWbDragMove);
    document.removeEventListener('pointerup', this.onWbDragUp);
    document.removeEventListener('pointercancel', this.onWbDragUp);
    this.wbDragRow?.classList.remove('bzhm-wb-pv-blk--drag');
    this.wbDragRow = null;
    this.wbDragList = null;
    this.wbDragForm = null;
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
      <div class="bzhm-mdl-foot bzhm-mdl-foot--end">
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
      kind: 'command',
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
      setHtml(box, this.addResultsHTML());
      this.hydrateIcons(box);
      box.scrollTop = this.addResultsScroll;
    }
    const count = this.layer.querySelector<HTMLElement>('[data-added-count]');
    if (count) count.textContent = String(this.plugin.entriesFor(this.copyId).length);
    const chips = this.layer.querySelector<HTMLElement>('.bzhm-add-chips');
    if (chips) setHtml(chips, this.addChipsHTML());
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
      setHtml(box, this.addResultsHTML());
      this.hydrateIcons(box);
      box.scrollTop = top;
    }
  }

  /* ---------------- 设置 ---------------- */

  private settingsHTML(): string {
    const tabs = [
      { id: 'general', n: t('常规'), i: 'float', c: '10' },
      { id: 'island', n: t('灵动岛'), i: 'smartphone', c: String(2 + this.islandApps().length) },
      { id: 'entries', n: t('入口'), i: 'grip', c: String(this.plugin.orderedEntries().length) },
      { id: 'copies', n: t('副本'), i: 'copy', c: String(this.plugin.copies.size) },
      { id: 'timeline', n: t('时间线'), i: 'graph', c: '3' },
      { id: 'workbench', n: t('工作台'), i: 'layout', c: String(this.wbBridge()?.config().items.length ?? 0) },
      { id: 'about', n: t('关于'), i: 'settings' },
    ];
    return `<div class="bzhm-mdl-card bzhm-mdl-card--set" role="dialog" aria-modal="true" aria-label="${t('设置')}">
      <div class="bzhm-mdl-head bzhm-set-head">
        <div class="bzhm-set-brand"><span class="bzhm-seal bzhm-set-seal">bz</span><div class="bzhm-set-brand-txt"><span class="bzhm-set-kicker">BZ HOME</span><h3>${t('设置')}</h3></div></div>
        <button type="button" class="bzhm-mdl-x" data-mdl-close aria-label="${t('关闭')}">${iconHtml('x')}</button>
      </div>
      <div class="bzhm-set-shell">
        <nav class="bzhm-set-nav" aria-label="${t('设置分组')}">
          ${tabs.map((tab) => `<button type="button" class="bzhm-set-tab${this.setTab === tab.id ? ' bzhm-is-on' : ''}" data-set-tab="${tab.id}">${this.islandIcon(tab.i, 14)}<span>${tab.n}</span>${tab.c ? `<span class="bzhm-set-count">${tab.c}</span>` : ''}</button>`).join('')}
        </nav>
        <div class="bzhm-set-pane bzhm-noscroll">${this.settingsPaneHTML()}</div>
      </div>
      <span class="bzhm-sr-only" data-set-footnote aria-live="polite"></span>
    </div>`;
  }

  /** 每个设置分页的统一页头：上方英文 kicker + 下方标题，右侧可挂主按钮 */
  private setPaneHead(kicker: string, title: string, right = ''): string {
    return `<div class="bzhm-set-pane-head">
      <div><span class="bzhm-set-kicker">${kicker}</span><h4>${escapeHtml(title)}</h4></div>${right}
    </div>`;
  }

  private settingsPaneHTML(): string {
    if (this.setTab === 'island') return this.islandPaneHTML();
    if (this.setTab === 'entries') return this.entriesPaneHTML();
    if (this.setTab === 'copies') return this.copiesPaneHTML();
    if (this.setTab === 'timeline') return this.timelinePaneHTML();
    if (this.setTab === 'workbench') return this.workbenchPaneHTML();
    if (this.setTab === 'about') return this.aboutPaneHTML();
    return this.generalPaneHTML();
  }

  /** 关于页的当前状态：版本、当前二级页、更新检查结果 */
  private aboutState(): AboutState {
    const update = this.plugin.updateInfo();
    return {
      version: this.plugin.manifest.version,
      view: this.aboutView,
      latest: update.latest,
      checking: update.checking,
      checkedAt: update.checkedAt,
      failed: update.failed,
    };
  }

  private aboutPaneHTML(): string {
    return `${this.setPaneHead('ABOUT', t('关于'))}${aboutPageHTML(this.aboutState(), this.pageLinks())}`;
  }

  private pageLinks(): PageLinks {
    return {
      repo: REPO_URL,
      video: VIDEO_URL,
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
    const floatOrder = this.wbBridge()?.config().pages.float;
    const splitText = floatOrder && timelineLeadsEntries(floatOrder)
      ? t('时间线 {a}% · 入口 {b}%', { a: pct, b: 100 - pct })
      : t('入口 {a}% · 时间线 {b}%', { a: pct, b: 100 - pct });
    const form = this.plugin.defaultForm;
    const clamp = (n: number): number => Math.max(0, Math.min(100, n));
    return `${this.setPaneHead('GENERAL', t('常规'))}
      <div class="bzhm-set-stack">
      <div class="bzhm-set-group"><h5>${t('打开时')}</h5>
        <div class="bzhm-set-card bzhm-set-card--pad">
        ${this.setRowHTML(t('默认形态'), undefined, this.segmentHTML('form', [
          { v: 'float', n: t('浮窗') },
          { v: 'bottom', n: t('底栏') },
          { v: 'last', n: t('上次') },
        ], form, t('默认形态')))}
        ${this.setRowHTML(t('缩略形态'), undefined, this.switchHTML('hover-expand', this.plugin.hoverExpand, t('缩略形态')))}
        ${this.setRowHTML(t('恢复上次位置'), undefined, this.switchHTML('restore-float', this.plugin.restoreFloat, t('恢复上次位置')))}
        </div>
      </div>
      <div class="bzhm-set-group"><h5>${t('外观')}</h5>
        <div class="bzhm-set-card bzhm-set-card--pad">
        ${this.setRowHTML(t('面板头行'), undefined, this.segmentHTML('head', [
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
      </div>
      <div class="bzhm-set-group"><h5>${t('语言')}</h5>
        <div class="bzhm-set-card bzhm-set-card--pad">
        ${this.setRowHTML(t('界面语言'), undefined,
          this.segmentHTML('lang', [
            { v: 'auto', n: t('跟随 Obsidian') },
            { v: 'zh', n: '中文' },
            { v: 'en', n: 'English' },
          ], this.plugin.langPref, t('界面语言')), 'bzhm-set-row--lang')}
        </div>
      </div>
      <div class="bzhm-set-group"><h5>${t('脚本')}</h5>
        <div class="bzhm-set-card bzhm-set-card--pad">
        ${this.setRowHTML(t('执行脚本前确认'), undefined, this.switchHTML('script-confirm', this.plugin.getData().confirmScripts !== false, t('执行脚本前确认')))}
        </div>
      </div>
      <div class="bzhm-set-group"><h5>${t('浮窗尺寸')}</h5>
        <div class="bzhm-set-card bzhm-set-card--pad">
        ${this.setRowHTML(t('默认尺寸'), undefined, this.segmentHTML('size', [
          { v: '840', n: '840 × 600' },
          { v: '720', n: '720 × 520' },
          { v: 'last', n: t('跟随上次') },
        ], this.plugin.sizePreset, t('默认尺寸预设')))}
        <div class="bzhm-set-row bzhm-set-row--split">
          <div class="bzhm-set-l"><b>${t('两栏比例')}</b><span>${escapeHtml(splitText)}</span></div>
          <div class="bzhm-split">
            <div class="bzhm-split-bar"><i style="width:${clamp(pct)}%"></i></div>
            <button type="button" class="bzhm-mdl-link" data-split-reset>${t('复位')}</button>
          </div>
        </div>
        </div>
      </div>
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

  private islandApps(): IslandAppView[] {
    const states = this.plugin.surface.providerStates();
    const manifests = (this.app as unknown as {
      plugins?: { manifests?: Record<string, { version?: string } | undefined> };
    }).plugins?.manifests || {};
    return states
      /* 系统通道（授权卡 / 演示卡）不是「应用」，不进列表 */
      .filter((state) => state.provider.id !== 'bz-surface' && state.provider.id !== 'bz-home')
      .map((state) => {
        const provider = state.provider;
        const third = isThirdParty(provider.id);
        return {
          id: provider.id,
          name: provider.name,
          vendor: third ? 'third' as const : 'bz' as const,
          /* 内置默认排在第三方前面；具体顺序由插件自己声明 */
          order: typeof provider.order === 'number' ? provider.order : third ? 400 : 100,
          version: String(provider.version || manifests[provider.id]?.version || ''),
          icon: provider.icon || (third ? 'box' : 'sparkles'),
          color: provider.accent || (third ? '#6E56CF' : '#C9A46B'),
          sub: provider.sub || (third ? t('第三方插件') : t('未接入')),
          connected: !!state.settings || state.cards > 0 || state.allowed,
          allowed: state.allowed,
          pending: state.pending,
          cards: state.cards,
          settings: state.settings,
          values: state.values,
        };
      })
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }

  private islandStatus(app: IslandAppView): { text: string; cls: string } {
    if (!app.connected) return { text: t('未接入'), cls: 'is-soon' };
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
    const actual = document.querySelector<HTMLElement>('.bzhm-island:not(.is-preview)');
    if (on && actual?.isConnected) return this.islandPreviewFromLive(actual, live);
    return this.islandPreviewFallback(live, on);
  }

  private islandPreviewFromLive(actual: HTMLElement, live: ArbiterResult): string {
    const clone = actual.cloneNode(true) as HTMLElement;
    const active = live.active;
    const width = active ? sceneSpec(sceneOfCard(active.card)).compactWidth : 208;

    clone.classList.remove('is-expanded', 'is-hover', 'is-wake', 'is-dragging');
    clone.classList.remove('bzhm-host-pop-trigger', 'bzhm-host-draggable', 'bzhm-host-trigger-enter--island');
    clone.classList.add('is-preview');
    clone.removeAttribute('id');
    clone.removeAttribute('role');
    clone.removeAttribute('tabindex');
    clone.removeAttribute('aria-label');
    clone.removeAttribute('aria-expanded');
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('.bzhm-island-panel, .bzhm-island-halo, .bzhm-island-feedback, .bzhm-island-x').forEach((node) => node.remove());
    clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));

    clone.style.width = `${width}px`;

    return `<div class="bzhm-island-preview" role="img"><span class="bzhm-sr-only">${t('灵动岛实时预览')}</span>${clone.outerHTML}</div>`;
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
    return `<div class="bzhm-island-preview" role="img"><span class="bzhm-sr-only">${t('灵动岛实时预览')}</span>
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
    const disabled = !app.connected || !this.plugin.islandEnabled;
    return `<div class="bzhm-island-app${app.allowed && app.connected ? '' : ' is-off'}" data-island-app="${escapeHtml(app.id)}" role="button" tabindex="0" aria-label="${t('打开 {name} 的灵动岛设置', { name: app.name })}" style="--i:${index}">
      <span class="bzhm-island-app-ic" style="color:${escapeHtml(app.color)};background:color-mix(in srgb, ${escapeHtml(app.color)} 12%, transparent)">${this.islandIcon(app.icon, 15)}</span>
      <span class="bzhm-island-app-main"><b>${escapeHtml(app.name)}</b><span class="bzhm-island-app-state ${status.cls}"><i></i>${status.text}</span></span>
      ${this.switchHTML(`provider:${app.id}`, app.allowed && app.connected, t('允许 {name} 上岛', { name: app.name }), disabled)}
      <span class="bzhm-island-app-chev">${this.islandIcon('chevron-right', 13)}</span>
    </div>`;
  }

  private islandAppListHTML(): string {
    const apps = this.islandApps();
    const builtins = apps.filter((app) => app.vendor === 'bz');
    const third = apps.filter((app) => app.vendor === 'third');
    const showBuiltins = this.islandFilter !== 'third';
    const showThird = this.islandFilter !== 'builtin';
    const visible = [
      ...(showBuiltins ? builtins : []),
      ...(showThird ? third : []),
    ];
    const rows = visible.map((app, index) => this.islandAppRowHTML(app, index)).join('');
    const masterOff = this.plugin.islandEnabled ? '' : ' is-off';
    return `<div class="bzhm-island-apps">
      ${this.setPaneHead('ISLAND', t('灵动岛'))}
      <div class="bzhm-island-stage">${this.islandPreviewHTML()}</div>
      <div class="bzhm-set-card bzhm-set-card--pad">
        <div class="bzhm-set-row${masterOff}">
          <div class="bzhm-set-l"><b>${t('状态卡上岛')}</b></div>
          ${this.switchHTML('island-enabled', this.plugin.islandEnabled, t('状态卡上岛总开关'))}
        </div>
        <div class="bzhm-set-row${this.plugin.islandEnabled ? '' : ' is-off'}">
          <div class="bzhm-set-l"><b>${t('失焦打码')}</b></div>
          ${this.switchHTML('island-privacy', this.plugin.islandPrivacy, t('失焦打码'), !this.plugin.islandEnabled)}
        </div>
      </div>
      <div class="bzhm-island-filter-row">
        <div class="bzhm-island-filters" role="group" aria-label="${t('应用筛选')}">
          ${this.islandFilterHTML('all', t('全部'), apps.length)}
          ${this.islandFilterHTML('builtin', t('BZ 内置'), builtins.length)}
          ${this.islandFilterHTML('third', t('第三方'), third.length)}
        </div>
      </div>
      <div class="bzhm-set-card bzhm-set-card--pad bzhm-island-applist">
        ${rows || `<p class="bzhm-set-note">${t('还没有插件接入 BSP。任何插件握手后都会出现在这里。')}</p>`}
      </div>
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
    if (!app.settings) return this.islandPlaceholderPaneHTML(app);
    const disabled = !this.plugin.islandEnabled || !app.allowed;
    const status = this.islandStatus(app);
    const groups = this.islandSchemaHTML(app, disabled);
    const switches = app.settings.groups.reduce(
      (n, group) => n + group.items.filter(
        (item) => item.kind === 'switch' && app.values[`${group.id}.${item.id}`] === true,
      ).length,
      0,
    );
    return `<div class="bzhm-island-apps">
      <button type="button" class="bzhm-island-back" data-island-back>${this.islandIcon('chevron-left', 13)}${t('应用')}</button>
      <div class="bzhm-island-hero">
        <span class="bzhm-island-app-ic is-hero" style="color:${escapeHtml(app.color)};background:color-mix(in srgb, ${escapeHtml(app.color)} 12%, transparent)">${this.islandIcon(app.icon, 20)}</span>
        <div class="bzhm-island-hero-main"><span class="bzhm-island-hero-kicker">${app.vendor === 'third' ? t('第三方插件') : t('BZ 内置')}${app.version ? ` · v${escapeHtml(app.version)}` : ''}</span><h2>${escapeHtml(app.name)}</h2><p>${escapeHtml(app.sub)}</p></div>
        ${this.switchHTML(`provider:${app.id}`, app.allowed, t('允许 {name} 上岛', { name: app.name }), !this.plugin.islandEnabled)}
      </div>
      <div class="bzhm-island-status${app.allowed ? '' : ' is-off'}"><i></i><span>${status.text}</span><i></i><span>${app.cards > 0 ? t('{n} 张卡在岛上', { n: app.cards }) : t('还没推卡')}</span><span class="bzhm-island-status-count">${t('{n} 项开启', { n: switches })}${disabled ? ` · ${t('暂不生效')}` : ''}</span></div>
      ${disabled ? `<div class="bzhm-island-off-note">${t('总开关已关闭，下面的设置会保留，但暂不生效。')}</div>` : ''}
      ${groups}
      <div class="bzhm-island-detail-group">
        <div class="bzhm-island-detail-head"><h5>${t('连接信息')}</h5></div>
        <div class="bzhm-island-conn">
          <span>${t('Provider')}</span><span>${escapeHtml(app.id)}</span>
          <span>${t('版本')}</span><span>${app.version ? `v${escapeHtml(app.version)}` : '—'}</span>
          <span>${t('授权范围')}</span><span>${app.vendor === 'third' ? 'island.read' : 'island.read · island.action'}</span>
          <span>${t('设置来源')}</span><span>${t('插件自己保存')}</span>
        </div>
        <div class="bzhm-island-conn-actions">
          <button type="button" class="bzhm-mdl-btn" data-island-rehandshake>${this.islandIcon('refresh-cw', 12)}${t('重新握手')}</button>
          <button type="button" class="bzhm-island-danger" data-island-revoke>${t('撤销授权')}</button>
        </div>
        ${this.islandRevokeConfirm ? `<div class="bzhm-island-revoke"><p>${t('撤销后该插件会立即下岛；重新授权即可恢复。')}</p><div class="bzhm-island-revoke-actions"><button type="button" class="bzhm-mdl-btn" data-island-revoke-cancel>${t('取消')}</button><button type="button" class="bzhm-island-danger" data-island-revoke-confirm>${t('确认撤销')}</button></div></div>` : ''}
      </div>
    </div>`;
  }

  /** 按插件声明的 schema 铺设置组：组数不定，前一半进左列，其余右列 */
  private islandSchemaHTML(app: IslandAppView, disabled: boolean): string {
    const settings = app.settings;
    if (!settings) return '';
    const groups = settings.groups.map((group) => this.islandGroupHTML(
      group.label,
      group.items.map((item) => this.islandSchemaItemHTML(app, group, item, disabled)).join('')
        + (group.note ? `<p class="bzhm-set-note">${escapeHtml(group.note)}</p>` : ''),
      this.islandGroupCount(app, group),
    ));
    const half = Math.ceil(groups.length / 2);
    return `<div class="bzhm-island-detail-grid"><div class="bzhm-island-detail-col">${groups.slice(0, half).join('')}</div><div class="bzhm-island-detail-col">${groups.slice(half).join('')}</div></div>`;
  }

  private islandSchemaItemHTML(
    app: IslandAppView,
    group: SettingsGroup,
    item: SettingsItem,
    disabled: boolean,
  ): string {
    const off = disabled || item.disabled === true;
    const key = `settings:${app.id}:${group.id}.${item.id}`;
    const value = app.values[`${group.id}.${item.id}`];
    if (item.kind === 'segment') {
      return `<div class="bzhm-set-row${off ? ' is-off' : ''}"><div class="bzhm-set-l"><b>${escapeHtml(item.label)}</b>${item.sub ? `<span>${escapeHtml(item.sub)}</span>` : ''}</div>${this.segmentHTML(
        key,
        (item.options ?? []).map((option) => ({ v: option.value, n: option.label })),
        String(value ?? ''),
        item.label,
        off,
      )}</div>`;
    }
    return this.islandSettingRow(key, item.label, item.sub || '', value === true, off);
  }

  /** 只对开关计「开几个」；枚举组没有天然的总数，不显示计数 */
  private islandGroupCount(app: IslandAppView, group: SettingsGroup): string {
    const switches = group.items.filter((item) => item.kind === 'switch');
    if (!switches.length) return '';
    const on = switches.filter((item) => app.values[`${group.id}.${item.id}`] === true).length;
    return `${on} / ${switches.length}`;
  }

  /** 已连上 BSP 但没有声明设置项：和内置项共用同一页，不再给第三方留一间小屋 */
  private islandPlaceholderPaneHTML(app: IslandAppView): string {
    const status = this.islandStatus(app);
    return `<div class="bzhm-island-apps">
      <button type="button" class="bzhm-island-back" data-island-back>${this.islandIcon('chevron-left', 13)}${t('应用')}</button>
      <div class="bzhm-island-hero">
        <span class="bzhm-island-app-ic is-hero" style="color:${escapeHtml(app.color)};background:color-mix(in srgb, ${escapeHtml(app.color)} 12%, transparent)">${this.islandIcon(app.icon, 20)}</span>
        <div class="bzhm-island-hero-main"><span class="bzhm-island-hero-kicker">${app.vendor === 'third' ? t('第三方插件') : t('BZ 内置')}${app.version ? ` · v${escapeHtml(app.version)}` : ''}</span><h2>${escapeHtml(app.name)}</h2><p>${escapeHtml(app.sub)}</p></div>
        ${this.switchHTML(`provider:${app.id}`, app.allowed, t('允许 {name} 上岛', { name: app.name }), !this.plugin.islandEnabled)}
      </div>
      <div class="bzhm-island-status${app.allowed ? '' : ' is-off'}"><i></i><span>${status.text}</span><i></i><span>${app.cards > 0 ? t('{n} 张卡在岛上', { n: app.cards }) : t('还没推卡')}</span><span class="bzhm-island-status-count">${t('无设置项')}</span></div>
      <div class="bzhm-island-placeholder">${this.islandIcon('link', 22)}<b>${t('该插件没有声明可选设置')}</b><p>${t('它已经连上 BSP。岛上显示什么、有哪些动作，都由插件自己决定。')}</p><button type="button" class="bzhm-mdl-btn" data-island-back>${t('返回应用列表')}</button></div>
      <div class="bzhm-island-detail-group"><div class="bzhm-island-detail-head"><h5>${t('连接信息')}</h5></div><div class="bzhm-island-conn"><span>${t('Provider')}</span><span>${escapeHtml(app.id)}</span><span>${t('版本')}</span><span>${app.version ? `v${escapeHtml(app.version)}` : '—'}</span><span>${t('授权范围')}</span><span>${app.vendor === 'third' ? 'island.read' : 'island.read · island.action'}</span></div></div>
      <p class="bzhm-set-note">${t('宿主只负责授权、仲裁与渲染；卡片内容仍由插件自己决定。')}</p>
    </div>`;
  }

  private entriesPaneHTML(): string {
    const all = this.plugin.orderedEntries();
    const rows = all.map((e) => {
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const st = this.plugin.bzEntryStatus?.(e) ?? null;
      const stateText = st === 'missing' ? t('未安装') : st === 'disabled' ? t('未启用') : '';
      const stateCls = st === 'missing' ? ' is-missing' : st === 'disabled' ? ' is-disabled' : '';
      const custom = e.owner === 'user';
      return `<div class="bzhm-set-entry${custom ? ' bzhm-set-entry--custom' : ''}${stateCls}" data-entry-id="${escapeHtml(e.id)}" data-custom="${custom ? 1 : 0}"${custom ? ' tabindex="0" aria-haspopup="menu"' : ''}>
        <span class="bzhm-set-grip" title="${t('拖动排序')}">${iconHtml('grip', 12)}</span>
        <span class="bzhm-set-ic" style="color:${escapeHtml(e.color || '#6E56CF')};background:color-mix(in srgb, ${escapeHtml(e.color || '#6E56CF')} 11%, transparent)">${entryGlyphHtml(e, 13)}</span>
        <div class="bzhm-set-main"><b>${escapeHtml(e.name)}</b>${stateText ? `<span class="bzhm-set-entry-state">${stateText}</span>` : ''}</div>
        ${this.switchHTML(`entry:${e.id}`, !hidden, t('显示入口 {name}', { name: e.name }))}
      </div>`;
    }).join('');
    const bz = all.filter((e) => isBzMainEntry(e));
    const bzChips = bz.map((e) => {
      const hidden = this.plugin.isCopyEntryHidden(this.copyId, e.id);
      const color = e.color || '#6E56CF';
      const st = this.plugin.bzEntryStatus?.(e) ?? null;
      const stateText = st === 'missing' ? t('未安装') : st === 'disabled' ? t('未启用') : '';
      const stateCls = st === 'missing' ? ' is-missing' : st === 'disabled' ? ' is-disabled' : '';
      const tip = st === 'missing' ? t('未安装 · 点击安装') : st === 'disabled' ? t('未启用 · 点击启用并打开') : hidden ? t('点一下加回入口') : t('点一下从入口列收起');
      return `<button type="button" class="bzhm-bz-chip${hidden ? ' is-off' : ''}${stateCls}" data-bz-chip="${escapeHtml(e.id)}" aria-pressed="${!hidden}" title="${escapeHtml(tip)}">`
        + `<span class="bzhm-bz-ic" style="color:${escapeHtml(color)};background:color-mix(in srgb, ${escapeHtml(color)} 11%, transparent)">${entryGlyphHtml(e, 15)}</span>`
        + `<span class="bzhm-bz-main"><span class="bzhm-bz-n">${escapeHtml(e.name)}</span>${stateText ? `<span class="bzhm-bz-st">${stateText}</span>` : ''}</span></button>`;
    }).join('');
    const bzCount = { ready: 0, missing: 0, disabled: 0 };
    for (const e of bz) {
      const st = this.plugin.bzEntryStatus?.(e) ?? 'ready';
      if (st === 'missing') bzCount.missing += 1;
      else if (st === 'disabled') bzCount.disabled += 1;
      else bzCount.ready += 1;
    }
    const bzAllOk = bzCount.missing === 0 && bzCount.disabled === 0;
    const bzSummary = bzAllOk
      ? `<span class="bzhm-bz-sum-ok">${t('全部就绪')}</span>`
      : [
        bzCount.ready ? `<span>${t('已就绪 {n}', { n: bzCount.ready })}</span>` : '',
        bzCount.missing ? `<span class="is-missing">${t('未安装 {n}', { n: bzCount.missing })}</span>` : '',
        bzCount.disabled ? `<span class="is-disabled">${t('未启用 {n}', { n: bzCount.disabled })}</span>` : '',
      ].filter(Boolean).join('<span class="bzhm-bz-sep">·</span>');
    const addBtn = `<button type="button" class="bzhm-mdl-btn bzhm-set-addbtn" data-add-open>${iconHtml('plus', 13)}${t('添加入口')}</button>`;
    return `${this.setPaneHead('ENTRIES', t('入口'), addBtn)}
      <div class="bzhm-set-group"><h5>${t('BZ 专区')}<span class="bzhm-set-h5cnt">${bz.length}</span>${bz.length ? `<span class="bzhm-bz-sum" data-bz-summary>${bzSummary}</span>` : ''}</h5>
        ${bz.length ? `<div class="bzhm-bz-grid">${bzChips}</div>` : `<p class="bzhm-set-note">${t('还没有装 BZ 系列插件。装好后它们的主入口会收在这里。')}</p>`}
      </div>
      <div class="bzhm-set-group"><h5>${t('全部入口')}<span class="bzhm-set-h5cnt">${all.length}</span></h5>
        <div class="bzhm-set-card bzhm-set-card--pad bzhm-set-entries bzhm-noscroll">${rows || `<p class="bzhm-set-note">${t('还没有入口')}</p>`}</div>
      </div>`;
  }

  private copiesPaneHTML(): string {
    const rows = [...this.plugin.copies.values()].map((rt) => {
      const data = rt.data;
      const id = escapeHtml(data.id);
      const isMain = data.id === this.plugin.mainCopyId;
      const shown = rt.host.isShown();
      const active = shown && this.plugin.activeId === data.id;
      const color = data.color ? ` style="--c:${escapeHtml(data.color)}"` : '';
      const glyph = data.icon ? iconSlotHtml(data.icon, 13) : iconHtml(rt.host.kind, 13);
      const recent = data.lastOpenedAt ? this.recentLabel(data.lastOpenedAt) : '';
      const state = active
        ? `<em class="bzhm-set-copy-live">${t('使用中')}</em>`
        : recent ? `<span class="bzhm-set-copy-recent">${t('最近 {time}', { time: recent })}</span>` : '';
      return `<div class="bzhm-set-copy${isMain ? ' is-main' : ''}${active ? ' is-active' : ''}" data-copy-row="${id}">
        <span class="bzhm-set-copy-ic"${color}>${glyph}</span>
        <div class="bzhm-set-copy-main">
          <b data-copy-name="${id}" title="${t('双击重命名')}">${escapeHtml(data.name)}${isMain ? `<span class="bzhm-set-copy-badge">${t('主')}</span>` : ''}</b>
          <span class="bzhm-set-copy-sub"><button type="button" class="bzhm-set-copy-form" data-copy-form="${id}" data-form-menu aria-haspopup="listbox" aria-expanded="false">${escapeHtml(kindLabel(rt.host.kind))}${iconHtml('chevDown', 9)}</button><i class="bzhm-dotsep"></i><span>${shown ? t('开') : t('关')}</span>${state ? `<i class="bzhm-dotsep"></i>${state}` : ''}</span>
        </div>
        <div class="bzhm-set-copy-acts">
          <button type="button" class="bzhm-mdl-link bzhm-set-copy-toggle" data-copy-toggle="${id}">${shown ? t('关闭') : t('打开')}</button>
          ${isMain ? '' : `<button type="button" class="bzhm-mdl-link" data-copy-main="${id}">${t('设为主面板')}</button>`}
          <button type="button" class="bzhm-mdl-link bzhm-set-copy-more" data-copy-more="${id}" aria-label="${t('更多操作')}" title="${t('更多操作')}" aria-haspopup="menu">${iconHtml('more', 15)}</button>
        </div>
      </div>`;
    }).join('');
    const addBtn = `<button type="button" class="bzhm-mdl-btn bzhm-set-addbtn" data-copy-new>${iconHtml('plus', 13)}${t('新建副本')}</button>`;
    return `${this.setPaneHead('COPIES', t('副本'), addBtn)}
      <div class="bzhm-set-card bzhm-set-card--pad bzhm-set-copies">${rows}</div>
      <div class="bzhm-set-actions bzhm-set-copy-io">
        <button type="button" class="bzhm-mdl-btn" data-copy-import>${this.islandIcon('upload', 12)}${t('导入布局')}</button>
        <button type="button" class="bzhm-mdl-btn" data-copy-export>${iconHtml('download', 12)}${t('导出布局')}</button>
        <input type="file" accept="application/json,.json" data-copy-import-file hidden>
      </div>`;
  }

  private recentLabel(at: number): string {
    const diff = Date.now() - at;
    if (!Number.isFinite(diff) || diff < 0) return t('刚刚');
    if (diff < 60_000) return t('刚刚');
    if (diff < 3_600_000) return t('{n} 分钟前', { n: Math.max(1, Math.floor(diff / 60_000)) });
    if (diff < 86_400_000) return t('{n} 小时前', { n: Math.max(1, Math.floor(diff / 3_600_000)) });
    const d = new Date(at);
    return t('{m}月{d}日', { m: d.getMonth() + 1, d: d.getDate() });
  }

  private timelinePaneHTML(): string {
    const days = this.plugin.timelineDays;
    return `${this.setPaneHead('TIMELINE', t('时间线'))}
      <div class="bzhm-set-card bzhm-set-card--pad">
        ${this.setRowHTML(t('显示时间线'), undefined, this.switchHTML('record-timeline', this.plugin.recordTimeline, t('显示时间线')))}
        ${this.setRowHTML(t('保留范围'), undefined, this.segmentHTML('days', [
          { v: '7', n: t('7 天') },
          { v: '30', n: t('30 天') },
          { v: '90', n: t('90 天') },
        ], String(days), t('保留范围')))}
        ${this.setRowHTML(t('数据源'), undefined, `<span class="bzhm-set-pill">${t('只读')}</span>`)}
      </div>
      <div class="bzhm-set-actions bzhm-set-timeline-actions"><button type="button" class="bzhm-mdl-btn" data-timeline-export>${iconHtml('download', 12)}${t('导出 JSON')}</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger" data-timeline-clear>${iconHtml('trash', 12)}${t('清空记录')}</button></div>`;
  }

  /* ---------------- 工作台设置页 ---------------- */

  private wbBridge(): WorkbenchBridge | null {
    return this.plugin.copies.get(this.copyId)?.wbBridge ?? null;
  }

  private wbCommit(next: WorkbenchConfig): void {
    const bridge = this.wbBridge();
    if (!bridge) return;
    bridge.onChange(next);
    this.renderSettings(true);
  }

  /** 方案卡图标：只做方案身份符号，不做布局示意 */
  private wbPresetIconHtml(id: string): string {
    return `<svg class="bzhm-wb-pic-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WB_PRESET_ICON[id] ?? WB_PRESET_ICON.classic}</svg>`;
  }

  /** 方案卡领域标签：按预设实际用到的域去重，最多显示 4 个 */
  private wbPresetTagsHtml(preset: (typeof LAYOUT_PRESETS)[number]): string {
    const domains = new Set<Domain>();
    for (const it of preset.items) {
      const def = widgetDef(it.id);
      if (def) domains.add(def.domain);
    }
    const ordered = WB_DOMAIN_ORDER.filter((d) => domains.has(d));
    const shown = ordered.slice(0, 4);
    const rest = ordered.length - shown.length;
    const tags = shown.map((d) => {
      const [label, color] = WB_DOMAIN_TAG[d];
      return `<span class="bzhm-wb-ptag"><i style="--c:${color}"></i>${escapeHtml(t(label))}</span>`;
    }).join('');
    return tags + (rest > 0 ? `<span class="bzhm-wb-ptag bzhm-wb-ptag--more">+${rest}</span>` : '');
  }

  private workbenchPaneHTML(): string {
    const bridge = this.wbBridge();
    if (!bridge) return '';
    const cfg = bridge.config();

    const presetSig = cfg.items.map((it) => it.id).join(',');
    let curPresetName = '';
    const presets = LAYOUT_PRESETS.map((p, index) => {
      const active = p.items.map((x) => x.id).join(',') === presetSig;
      if (active) curPresetName = p.name;
      const count = presetItems(p).length;
      const num = String(index + 1).padStart(2, '0');
      const tone = WB_PRESET_TONE[p.id] ?? 'var(--wb-accent)';
      const meta = active
        ? `<span class="bzhm-wb-pcur">${t('当前')}</span>`
        : `<span class="bzhm-wb-pnum">${num}</span>`;
      return `<button type="button" class="bzhm-wb-preset bzhm-wb-pcard${active ? ' is-on' : ''}" data-wb-preset="${escapeHtml(p.id)}" aria-pressed="${active}" style="--pc:${tone}">
        <span class="bzhm-wb-ptop">
          <span class="bzhm-wb-pic">${this.wbPresetIconHtml(p.id)}</span>
          <span class="bzhm-wb-pright">${meta}</span>
        </span>
        <span class="bzhm-wb-pname">${escapeHtml(p.name)}</span>
        <span class="bzhm-wb-pdesc">${escapeHtml(p.desc)}</span>
        <span class="bzhm-wb-pft"><span class="bzhm-wb-ptags">${this.wbPresetTagsHtml(p)}</span><span class="bzhm-wb-pn">${t('{n} 张', { n: count })}</span></span>
      </button>`;
    }).join('');

    const chips = cfg.items.map((it) => {
      const def = widgetDef(it.id);
      const name = def?.name ?? it.id;
      const dc = def ? `var(--wb-c-${def.domain})` : 'var(--wb-amber)';
      return `<span class="bzhm-wb-set-chip"><i class="bzhm-wb-set-dot" style="--dc:${dc}"></i>${escapeHtml(name)}
        <button type="button" data-wb-chip-remove="${it.iid}" aria-label="${t('移除')}">${iconHtml('x', 11)}</button></span>`;
    }).join('');

    const singleRows = (['left', 'right'] as SingleFormKey[]).map((key) => this.wbSingleRowHtml(cfg, key)).join('');
    const thumbRows = (
      [
        this.wbMultiRowHtml(cfg, 'bottom'),
        this.wbMultiRowHtml(cfg, 'island'),
        this.wbSingleRowHtml(cfg, 'edge-left'),
        this.wbSingleRowHtml(cfg, 'edge-right'),
        ...TRIGGER_KEYS.filter((key) => key === 'ribbon' || key === 'statusbar' || key === 'header')
          .map((key) => this.wbTriggerRowHtml(cfg, key)),
      ]
    ).join('');
    const addBtn = cfg.items.length < MAX_ITEMS
      ? `<button type="button" class="bzhm-wb-set-add" data-wb-add>${iconHtml('plus', 11)}${t('添加组件')}</button>`
      : '';
    const curLabel = curPresetName ? t('当前 {name}', { name: curPresetName }) : t('自定义');
    return `<div class="bzhm-wb-set">
      ${this.setPaneHead('WORKBENCH', t('工作台'))}
      <div class="bzhm-set-group"><h5>${t('方案')}<span class="bzhm-set-cnt">${escapeHtml(curLabel)}</span></h5>
        <div class="bzhm-wb-pgrid">${presets}</div>
      </div>
      <div class="bzhm-set-group"><h5>${t('面板形态')}</h5>
        <div class="bzhm-wb-vstack">
          ${this.wbPvEditorHtml(cfg, 'float')}
          <div class="bzhm-set-card bzhm-set-card--pad bzhm-wb-rows">
            ${singleRows}${this.wbTabLockRowHtml()}
          </div>
        </div>
      </div>
      <div class="bzhm-set-group"><h5>${t('缩略形态')}</h5>
        <div class="bzhm-set-card bzhm-set-card--pad bzhm-wb-rows">${thumbRows}</div>
      </div>
      <div class="bzhm-set-group"><h5>${t('工作台组件')}<span class="bzhm-set-cnt bzhm-wb-set-count">${cfg.items.length} / ${MAX_ITEMS}</span></h5>
        <div class="bzhm-set-card bzhm-wb-set-wcard">
          <div class="bzhm-wb-set-chips">${chips || `<span class="bzhm-wb-set-empty">${t('没有组件')}</span>`}${addBtn}</div>
          <div class="bzhm-wb-set-wfoot">
            <button type="button" class="bzhm-mdl-link bzhm-wb-set-reset" data-wb-reset>${t('恢复默认')}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  /** 页面块底色：与入口 / 时间线 / 工作台的域色一致 */
  private wbPageTint(pid: PageId): string {
    return pid === 'entries' ? 'var(--wb-pg-entries)'
      : pid === 'timeline' ? 'var(--wb-pg-timeline)' : 'var(--wb-pg-workspace)';
  }

  /** 页面块里的微缩内容：让每一栏一眼可认 */
  private wbPvMicroHtml(pid: PageId): string {
    if (pid === 'entries') {
      const rows: Array<[boolean, string, string]> = [
        [true, 'var(--wb-pg-entries)', '日记本'],
        [true, 'var(--wb-c-reader)', '读书'],
        [true, 'var(--wb-c-review)', '复习'],
        [false, 'var(--wb-c-bill)', '记账本'],
        [false, 'var(--wb-amber)', '收藏本'],
      ];
      return rows.map(([on, color, name]) =>
        `<span class="bzhm-wb-pv-e"><i class="ed${on ? ' on' : ''}"></i><i class="sq" style="--c:${color}"></i><span>${escapeHtml(name)}</span></span>`).join('');
    }
    if (pid === 'timeline') {
      return `<div class="bzhm-wb-pv-tlh"><b>今天</b> · 8 件</div>`
        + `<div class="bzhm-wb-pv-rail"><i style="left:22%;--dc:var(--wb-c-reader)"></i><i style="left:46%;--dc:var(--wb-c-review)"></i><i style="left:70%;--dc:var(--wb-pg-entries)"></i></div>`
        + `<div class="bzhm-wb-pv-tli"><em>08:20</em><span><b style="--c:var(--wb-c-reader)">读书</b>读第 7 章</span></div>`
        + `<div class="bzhm-wb-pv-tli"><em>10:30</em><span><b style="--c:var(--wb-c-review)">复习</b>32 张</span></div>`
        + `<div class="bzhm-wb-pv-tli"><em>12:15</em><span><b style="--c:var(--wb-c-bill)">记账</b>午餐 ¥28</span></div>`;
    }
    return `<div class="bzhm-wb-pv-wb">`
      + `<div class="bzhm-wb-pv-wc"><div class="hd"><i style="--dc:var(--wb-c-reader)"></i>继续阅读</div><div class="bd"><div class="tt">置身事内</div><div class="bar"><i style="width:62%;--bc:var(--wb-c-reader)"></i></div></div></div>`
      + `<div class="bzhm-wb-pv-wc"><div class="hd"><i style="--dc:var(--wb-c-review)"></i>闪卡快测</div><div class="bd"><div class="nn">32<small>张待复习</small></div><div class="bar"><i style="width:68%;--bc:var(--wb-c-review)"></i></div></div></div>`
      + `<div class="bzhm-wb-pv-wc w2"><div class="hd"><i style="--dc:var(--wb-c-home)"></i>时钟</div><div class="bd"><div class="nn sm">21:36</div></div></div>`
      + `<div class="bzhm-wb-pv-wc w2"><div class="hd"><i style="--dc:var(--wb-c-review)"></i>今日到期</div><div class="bd"><div class="nn sm">32<small>张</small></div></div></div>`
      + `<div class="bzhm-wb-pv-wc w2"><div class="hd"><i style="--dc:var(--wb-c-home)"></i>待办</div><div class="bd"><div class="nn sm">2 / 4</div><div class="bar"><i style="width:50%;--bc:var(--wb-c-bill)"></i></div></div></div>`
      + `</div>`;
  }

  private wbPvBlockHtml(pid: PageId, locked: boolean): string {
    const eyeLabel = locked ? t('至少保留一栏') : t('隐藏「{name}」', { name: PAGE_NAME[pid] });
    return `<div class="bzhm-wb-pv-blk" data-page="${pid}" style="--c:${this.wbPageTint(pid)}">
      <div class="bzhm-wb-pv-hd">
        <span class="bzhm-wb-pv-grip" data-wb-pv-grip aria-label="${escapeHtml(t('拖动排序'))}">${iconHtml('grip', 10)}</span>
        <span class="bzhm-wb-pv-bdot"></span>
        <span class="bzhm-wb-pv-name">${escapeHtml(PAGE_NAME[pid])}</span>
        <button type="button" class="bzhm-wb-pv-eye" data-wb-pv-eye data-page="${pid}" aria-label="${escapeHtml(eyeLabel)}"${locked ? ' disabled' : ''}>${iconHtml('eye', 12)}</button>
      </div>
      <div class="bzhm-wb-pv-bd">${this.wbPvMicroHtml(pid)}</div>
    </div>`;
  }

  private wbPvEditorHtml(cfg: WorkbenchConfig, form: MultiFormKey): string {
    const page = cfg.pages[form];
    const visible = visiblePages(cfg, form);
    const hidden = page.order.filter((p) => page.hidden.includes(p));
    const blocks = visible.map((pid) => this.wbPvBlockHtml(pid, visible.length <= 1)).join('');
    const tray = hidden.length
      ? `<div class="bzhm-wb-pv-tray" data-wb-pv-tray="${form}"><span class="bzhm-wb-pv-tray-lbl">${t('已隐藏')}</span>`
        + hidden.map((pid) =>
          `<button type="button" class="bzhm-wb-pv-chip" data-wb-pv-restore="${form}" data-page="${pid}">${iconHtml('eyeOff', 11)}${escapeHtml(PAGE_NAME[pid])}</button>`).join('')
        + `</div>`
      : '';
    const isFloat = form === 'float';
    const chrome = isFloat
      ? `<div class="bzhm-wb-pv-chrome"><span class="bzhm-wb-pv-plate"><small>${t('今天')}</small><b>26</b></span><span class="bzhm-wb-pv-lbl">${escapeHtml(t('浮窗'))}</span><span class="bzhm-wb-pv-dots"><i></i><i></i><i></i></span></div>`
      : `<div class="bzhm-wb-pv-chrome"><span class="bzhm-wb-pv-lbl">${escapeHtml(t(MULTI_FORM_NAME[form]))}</span><span class="bzhm-wb-pv-dots"><i></i><i></i><i></i></span></div>`;
    return `<div class="bzhm-wb-pv${isFloat ? '' : ' bzhm-wb-pv--mini'}" data-wb-pv-editor="${form}">
      ${chrome}
      <div class="bzhm-wb-pv-body" data-wb-pv-body="${form}">${blocks}</div>
      ${tray}
    </div>`;
  }

  private wbSingleRowHtml(cfg: WorkbenchConfig, key: SingleFormKey): string {
    const cur = singlePageFor(cfg, key);
    const label = t(SINGLE_FORM_NAME[key]);
    const picks = PAGE_IDS.map((pid) =>
      `<button type="button" class="bzhm-wb-seg-pick${pid === cur ? ' is-on' : ''}" data-wb-single-pick="${key}" data-value="${pid}" aria-pressed="${pid === cur}"><i class="bzhm-pgd" style="--c:${this.wbPageTint(pid)}"></i>${escapeHtml(PAGE_NAME[pid])}</button>`).join('');
    return `<div class="bzhm-wb-row" data-wb-single-card="${key}">
      <span class="bzhm-wb-row-lbl">${iconHtml(key, 13)}<span class="bzhm-wb-row-n">${escapeHtml(label)}</span></span>
      <div class="bzhm-set-seg bzhm-wb-seg" role="group" aria-label="${escapeHtml(label)}">${picks}</div>
    </div>`;
  }

  private wbMultiRowHtml(cfg: WorkbenchConfig, form: MultiFormKey): string {
    const page = cfg.pages[form];
    const visible = visiblePages(cfg, form);
    const label = t(MULTI_FORM_NAME[form]);
    const picks = (['entries', 'timeline'] as PageId[]).map((pid) => {
      const on = !page.hidden.includes(pid);
      const only = on && visible.length <= 1;
      return `<button type="button" class="bzhm-wb-seg-pick${on ? ' is-on' : ''}" data-wb-multi-pick="${form}" data-value="${pid}" aria-pressed="${on}"${only ? ' disabled' : ''}><i class="bzhm-pgd" style="--c:${this.wbPageTint(pid)}"></i>${escapeHtml(PAGE_NAME[pid])}</button>`;
    }).join('');
    return `<div class="bzhm-wb-row" data-wb-multi-row="${form}">
      <span class="bzhm-wb-row-lbl">${iconHtml(form, 13)}<span class="bzhm-wb-row-n">${escapeHtml(label)}</span></span>
      <div class="bzhm-set-seg bzhm-wb-seg" role="group" aria-label="${escapeHtml(label)}">${picks}</div>
    </div>`;
  }

  private wbTabLockRowHtml(): string {
    return `<div class="bzhm-wb-row bzhm-wb-row--lock" data-wb-tab-lock>
      <span class="bzhm-wb-row-lbl">${iconHtml('tab', 13)}<span class="bzhm-wb-row-n">${escapeHtml(t('标签页'))}</span></span>
      <span class="bzhm-wb-lockv">${iconHtml('lock', 11)}${escapeHtml(t('固定'))} <b>${escapeHtml(PAGE_NAME.workspace)}</b></span>
    </div>`;
  }

  private wbTriggerRowHtml(cfg: WorkbenchConfig, key: TriggerKey): string {
    const trig = cfg.triggers[key];
    const cur = trig.mode === 'float' ? 'float' : trig.page;
    const label = t(TRIGGER_NAME[key]);
    const opts: Array<{ v: string; n: string }> = [
      { v: 'float', n: t('面板') },
      { v: 'entries', n: PAGE_NAME.entries },
      { v: 'timeline', n: PAGE_NAME.timeline },
      { v: 'workspace', n: PAGE_NAME.workspace },
    ];
    return `<div class="bzhm-wb-row" data-wb-trig-row="${key}">
      <span class="bzhm-wb-row-lbl">${iconHtml(key, 13)}<span class="bzhm-wb-row-n">${escapeHtml(label)}</span></span>
      <div class="bzhm-set-seg bzhm-wb-seg" role="group" aria-label="${escapeHtml(label)}">${opts.map((o) =>
        `<button type="button" class="bzhm-wb-seg-pick${o.v === cur ? ' is-on' : ''}" data-wb-trig-target="${key}" data-value="${o.v}" aria-pressed="${o.v === cur}">${o.v === 'float' ? '' : `<i class="bzhm-pgd" style="--c:${this.wbPageTint(o.v as PageId)}"></i>`}${escapeHtml(o.n)}</button>`).join('')}</div>
    </div>`;
  }

  private wbApplyPvToggle(form: MultiFormKey, page: PageId): void {
    const bridge = this.wbBridge();
    if (!bridge) return;
    const cfg = bridge.config();
    const hidden = cfg.pages[form].hidden.includes(page);
    this.wbCommit(togglePage(cfg, form, page, hidden));
  }

  private wbApplySingle(key: SingleFormKey, value: PageId): void {
    const bridge = this.wbBridge();
    if (!bridge) return;
    this.wbCommit(setSingle(bridge.config(), key, value));
  }

  private wbApplyTriggerTarget(key: TriggerKey, value: string): void {
    const bridge = this.wbBridge();
    if (!bridge) return;
    const cfg = bridge.config();
    const prev = cfg.triggers[key];
    const page = PAGE_IDS.find((p) => p === value);
    const next = value === 'float'
      ? setTrigger(cfg, key, { mode: 'float', page: prev.page })
      : page
        ? setTrigger(cfg, key, { mode: 'page', page })
        : cfg;
    if (next !== cfg) this.wbCommit(next);
  }

  /** 覆盖当前布局前的二次确认：取消不改，确认时才按最新配置重算并提交 */
  private wbConfirmReplace(title: string, body: string, cta: string, apply: () => void): void {
    new ConfirmModal(this.app, { title, body, cta, danger: true, onConfirm: apply }).open();
  }

  private wbApplyPreset(presetId: string): void {
    const bridge = this.wbBridge();
    if (!bridge) return;
    const cfg = bridge.config();
    const preset = LAYOUT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next = applyPreset(cfg, presetId);
    if (next === cfg || itemsEqual(cfg.items, next.items)) return;
    this.wbConfirmReplace(
      t('替换当前布局？'),
      t('「{name}」会用 {n} 个组件替换当前 {m} 个组件的排列，当前排列不会保留。', { name: preset.name, n: next.items.length, m: cfg.items.length }),
      t('替换布局'),
      () => {
        const live = this.wbBridge();
        if (live) this.wbCommit(applyPreset(live.config(), presetId));
      },
    );
  }

  private wbApplyResetItems(): void {
    const bridge = this.wbBridge();
    if (!bridge) return;
    const cfg = bridge.config();
    const next = resetItems(cfg);
    if (next === cfg || itemsEqual(cfg.items, next.items)) return;
    this.wbConfirmReplace(
      t('恢复默认布局？'),
      t('当前 {n} 个组件会恢复为缺省的 {m} 个组件，当前排列不会保留。', { n: cfg.items.length, m: next.items.length }),
      t('恢复默认'),
      () => {
        const live = this.wbBridge();
        if (live) this.wbCommit(resetItems(live.config()));
      },
    );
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
    return `<label class="bzhm-set-switch${disabled ? ' is-disabled' : ''}"><input type="checkbox" data-set-toggle="${escapeHtml(key)}"${label ? ` aria-label="${escapeHtml(label)}"` : ''}${on ? ' checked' : ''}${disabled ? ' disabled' : ''}><i></i></label>`;
  }

  private currentSplitPct(): number {
    const raw = this.plugin.copySplit(this.copyId);
    return raw >= 0.2 && raw <= 0.8 ? Math.round(raw * 100) : 46;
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
    const a = createEl('a');
    a.href = url;
    a.download = `bzhm-host-timeline-${new Date().toISOString().slice(0, 10)}.json`;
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
      el.textContent = '';
      el.classList.remove('is-muted');
    }, 2400);
  }

  /** 撤销确认是内联块：展开后把它推进视口，别让固定 footer 盖住确认按钮 */
  private revealIslandRevoke(): void {
    const box = this.layer?.querySelector<HTMLElement>('.bzhm-island-revoke');
    box?.scrollIntoView({ block: 'nearest' });
  }

  /* ---------------- 副本行菜单 / 编辑 / 布局 ---------------- */

  private openCopyMenu(id: string, anchor: HTMLElement): void {
    const rt = this.plugin.copies.get(id);
    if (!rt) return;
    const rect = anchor.getBoundingClientRect();
    this.copyMenu.showAt(rect.left, rect.bottom + 6, {
      isMain: id === this.plugin.mainCopyId,
      onRename: () => this.openCopyEdit(id, true),
      onDuplicate: () => {
        this.plugin.duplicateCopy(id);
        this.renderSettings(true);
      },
      onSettings: () => this.openCopyEdit(id, false),
      onReset: () => {
        this.plugin.resetCopyBounds(id);
        this.renderSettings(true);
        this.setFootNote(t('已复位「{name}」的浮窗位置与尺寸', { name: rt.data.name }));
      },
      onExport: () => this.exportCopyLayout(id),
      onDelete: () => {
        new ConfirmModal(this.app, {
          title: t('删除副本'),
          body: t('删除「{name}」？这份副本的入口显隐、形态与位置会一起删掉。', { name: rt.data.name }),
          cta: t('删除'),
          danger: true,
          onConfirm: () => {
            this.plugin.deleteCopy(id);
            if (id === this.copyId) this.close();
            else this.renderSettings(true);
          },
        }).open();
      },
    });
  }

  private openCopyEdit(id: string, focusName: boolean): void {
    if (!this.plugin.copies.has(id)) return;
    this.copyEdit?.close();
    this.copyEdit = new CopyEditOverlay(this.app, this.plugin, id, () => this.renderSettings(true));
    this.copyEdit.open(focusName);
  }

  private exportCopyLayout(onlyId?: string): void {
    const payload = this.plugin.copyLayout(onlyId);
    const suffix = onlyId ? `-${this.plugin.copyName(onlyId)}` : '';
    const base = `bzhm-copies${suffix}-${new Date().toISOString().slice(0, 10)}`;
    void (async () => {
      const adapter = this.app.vault.adapter;
      let path = `${base}.json`;
      let n = 2;
      while (await adapter.exists(path)) path = `${base}-${n++}.json`;
      await adapter.write(path, JSON.stringify(payload, null, 2));
      new Notice(t('已导出到 {path}', { path }));
    })();
  }

  private importCopyFile(file: File | undefined): void {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(typeof reader.result === 'string' ? reader.result : '');
      } catch {
        new Notice(t('JSON 文件格式不对'));
        return;
      }
      const count = Array.isArray((payload as { copies?: unknown[] } | null)?.copies)
        ? ((payload as { copies: unknown[] }).copies.length)
        : 0;
      if (!count) {
        new Notice(t('没有可导入的副本'));
        return;
      }
      new ConfirmModal(this.app, {
        title: t('导入副本布局'),
        body: t('导入 {n} 份副本？同名副本会更新配置，其余新增。', { n: count }),
        cta: t('导入'),
        onConfirm: () => {
          const result = this.plugin.importCopyLayout(payload);
          if (result.error) {
            new Notice(result.error);
            return;
          }
          this.renderSettings(true);
          this.setFootNote(t('已导入 {n} 份副本', { n: result.added + result.updated }));
        },
      }).open();
    };
    reader.onerror = () => new Notice(t('读不了这个文件'));
    reader.readAsText(file);
  }

  private handleDblClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    const name = target?.closest<HTMLElement>('[data-copy-name]');
    if (name?.dataset.copyName) {
      e.preventDefault();
      this.openCopyEdit(name.dataset.copyName, true);
    }
  }

  /* ---------------- 事件 ---------------- */

  private handleClick(e: MouseEvent): void {
    if (Date.now() < this.suppressClickUntil) return;
    this.entryMenu.close();
    const target = e.target as HTMLElement;
    if (target.closest('[data-mdl-close]')) {
      this.close();
      return;
    }
    if (target.closest('[data-changelog-open]')) {
      this.openChangelog();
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
    if (target.closest('[data-upd-check]')) {
      void this.plugin.checkForUpdates(true);
      this.renderSettings(true);
      return;
    }
    const go = target.closest<HTMLElement>('[data-abt-go]');
    if (go) {
      const view = (go.dataset.abtGo || 'home') as AboutView;
      if (view === 'support') {
        this.openSupport();
        return;
      }
      this.aboutView = 'home';
      this.renderSettings();
      return;
    }
    if (target.closest('[data-abt-back]')) {
      this.aboutView = 'home';
      this.renderSettings();
      return;
    }
    if (target.closest('[data-copy-new]')) {
      const rt = this.plugin.createCopy();
      this.renderSettings(true);
      this.setFootNote(t('已新建「{name}」', { name: rt.data.name }));
      return;
    }
    const copyForm = target.closest<HTMLElement>('[data-copy-form]');
    if (copyForm) {
      const id = copyForm.dataset.copyForm || '';
      const rt = this.plugin.copies.get(id);
      if (rt) {
        for (const other of this.plugin.copies.values()) {
          if (other.panel !== rt.panel) other.panel.closeShapeMenu();
        }
        rt.panel.setCopyName(rt.data.name);
        rt.panel.toggleFormMenuAt(copyForm);
      }
      return;
    }
    const copyMore = target.closest<HTMLElement>('[data-copy-more]');
    if (copyMore) {
      this.openCopyMenu(copyMore.dataset.copyMore || '', copyMore);
      return;
    }
    if (target.closest('[data-copy-export]')) {
      this.exportCopyLayout();
      return;
    }
    if (target.closest('[data-copy-import]')) {
      this.layer?.querySelector<HTMLInputElement>('[data-copy-import-file]')?.click();
      return;
    }
    const copyToggle = target.closest<HTMLElement>('[data-copy-toggle]');
    if (copyToggle) {
      const id = copyToggle.dataset.copyToggle || '';
      const rt = this.plugin.copies.get(id);
      if (rt) {
        if (rt.host.isShown()) {
          this.plugin.closeCopy(id);
          this.setFootNote(t('已关闭「{name}」', { name: rt.data.name }));
        } else {
          this.plugin.revealCopy(id);
          this.setFootNote(t('已打开「{name}」', { name: rt.data.name }));
        }
        this.renderSettings(true);
      }
      return;
    }
    const copyMain = target.closest<HTMLElement>('[data-copy-main]');
    if (copyMain) {
      const id = copyMain.dataset.copyMain || '';
      const name = this.plugin.copyName(id);
      if (this.plugin.setMainCopy(id)) {
        this.renderSettings(true);
        this.setFootNote(t('已设「{name}」为主面板', { name }));
      }
      return;
    }
    const copyDelete = target.closest<HTMLElement>('[data-copy-delete]');
    if (copyDelete) {
      const id = copyDelete.dataset.copyDelete || '';
      const name = this.plugin.copyName(id);
      new ConfirmModal(this.app, {
        title: t('删除副本'),
        body: t('删除「{name}」？这份副本的入口显隐、形态与位置会一起删掉。', { name }),
        cta: t('删除'),
        danger: true,
        onConfirm: () => {
          this.plugin.deleteCopy(id);
          if (id === this.copyId) this.close();
          else this.renderSettings(true);
        },
      }).open();
      return;
    }
    const wbEye = target.closest<HTMLElement>('[data-wb-pv-eye]');
    if (wbEye) {
      const form = wbEye.closest<HTMLElement>('[data-wb-pv-body]')?.dataset.wbPvBody;
      const page = wbEye.dataset.page;
      if (isMultiForm(form) && isPageId(page)) this.wbApplyPvToggle(form, page);
      return;
    }
    const wbChipRestore = target.closest<HTMLElement>('[data-wb-pv-restore]');
    if (wbChipRestore) {
      const form = wbChipRestore.dataset.wbPvRestore;
      const page = wbChipRestore.dataset.page;
      if (isMultiForm(form) && isPageId(page)) this.wbApplyPvToggle(form, page);
      return;
    }
        const wbMultiPick = target.closest<HTMLElement>('[data-wb-multi-pick]');
    if (wbMultiPick) {
      if (wbMultiPick.hasAttribute('disabled')) return;
      const form = wbMultiPick.dataset.wbMultiPick;
      const page = wbMultiPick.dataset.value;
      if (isMultiForm(form) && isPageId(page)) this.wbApplyPvToggle(form, page);
      return;
    }
    const wbSinglePick = target.closest<HTMLElement>('[data-wb-single-pick]');
    if (wbSinglePick) {
      this.wbApplySingle(wbSinglePick.dataset.wbSinglePick as SingleFormKey, wbSinglePick.dataset.value as PageId);
      return;
    }
    const wbTrigPick = target.closest<HTMLElement>('[data-wb-trig-target]');
    if (wbTrigPick) {
      this.wbApplyTriggerTarget(wbTrigPick.dataset.wbTrigTarget as TriggerKey, wbTrigPick.dataset.value || '');
      return;
    }
    const wbChip = target.closest<HTMLElement>('[data-wb-chip-remove]');
    if (wbChip) {
      const bridge = this.wbBridge();
      if (bridge) this.wbCommit(removeItem(bridge.config(), wbChip.dataset.wbChipRemove || ''));
      return;
    }
    if (target.closest('[data-wb-add]')) {
      this.close();
      this.wbBridge()?.openPicker?.();
      return;
    }
    if (target.closest('[data-wb-reset]')) {
      this.wbApplyResetItems();
      return;
    }
    const presetBtn = target.closest<HTMLElement>('[data-wb-preset]');
    if (presetBtn) {
      this.wbApplyPreset(presetBtn.dataset.wbPreset || '');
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
      this.plugin.surface.reannounce();
      this.renderSettings(true);
      this.setFootNote(t('已重新广播，等插件下一次握手'));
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
      const app = this.islandApps().find((item) => item.id === this.islandAppId);
      this.plugin.setProviderAllowed(this.islandAppId, false);
      this.islandRevokeConfirm = false;
      this.renderSettings(true);
      this.setFootNote(t('已撤销 {name} 的上岛授权', { name: app?.name || this.islandAppId }), true);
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
    const setRow = target.closest<HTMLElement>('.bzhm-set-entry[data-entry-id]');
    if (setRow && !target.closest('.bzhm-set-grip, input, button, [data-set-toggle]')) {
      const id = setRow.dataset.entryId || '';
      const entry = id ? this.plugin.getEntry(id) : undefined;
      const st = entry ? this.plugin.bzEntryStatus?.(entry) ?? null : null;
      if (entry && (st === 'missing' || st === 'disabled')) {
        this.close();
        void this.plugin.runEntry(entry, this.copyId);
      }
      return;
    }
    const bzChip = target.closest<HTMLElement>('[data-bz-chip]');
    if (bzChip) {
      const id = bzChip.dataset.bzChip || '';
      if (id) {
        const entry = this.plugin.getEntry(id);
        const st = entry ? this.plugin.bzEntryStatus?.(entry) ?? null : null;
        if (entry && (st === 'missing' || st === 'disabled')) {
          this.close();
          void this.plugin.runEntry(entry, this.copyId);
          return;
        }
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
      if (key.startsWith('settings:')) {
        const rest = key.slice('settings:'.length);
        const cut = rest.indexOf(':');
        if (cut > 0) {
          void this.applyProviderSetting(rest.slice(0, cut), rest.slice(cut + 1), value);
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

  /** 设置项的改动：交给 provider，失败只回内联脚注（不弹通知） */
  private async applyProviderSetting(appId: string, key: string, value: SettingsValue): Promise<void> {
    const result = await this.plugin.setProviderSetting(appId, key, value);
    this.renderSettings(true);
    if (!result.ok) this.setFootNote(result.message || t('设置没有保存'), true);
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
    if (input.matches('[data-copy-import-file]')) {
      const file = input.files?.[0];
      input.value = '';
      this.importCopyFile(file);
      return;
    }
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
    if (key.startsWith('settings:')) {
      const rest = key.slice('settings:'.length);
      const cut = rest.indexOf(':');
      if (cut < 0) return;
      void this.applyProviderSetting(rest.slice(0, cut), rest.slice(cut + 1), input.checked);
      return;
    }
    if (key.startsWith('provider:')) {
      const id = key.slice('provider:'.length);
      this.plugin.setProviderAllowed(id, input.checked);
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
    if (Array.from(document.querySelectorAll('.bzhm-mdl-layer')).some((el) => el !== this.layer)) return;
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
    const customRow = keyTarget?.closest<HTMLElement>('.bzhm-set-entry[data-custom="1"]');
    if (customRow && !keyTarget?.closest('input, button, .bzhm-set-switch, .bzhm-set-grip')) {
      const id = customRow.dataset.entryId || '';
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this.openEntryEdit(id);
        return;
      }
      if (e.key === 'Delete') {
        e.preventDefault();
        e.stopPropagation();
        this.askDeleteEntry(id, this.plugin.getEntry(id)?.name || '');
        return;
      }
    }
    if (e.key === 'Escape') {
      const layers = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-mdl-layer'));
      // 上面还压着确认窗 / 安装窗时，Esc 只关最上面那层
      if (layers.length && layers[layers.length - 1] !== this.layer) return;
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
    setHtml(pane, this.settingsPaneHTML());
    this.syncSetTabs();
    this.centerActiveSettingsTab(this.layer);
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

  /** 换语言后外壳（标题 / 左侧导航 / 关闭）也要跟着换，正文由 renderSettings 重绘 */
  private syncSettingsChrome(): void {
    const layer = this.layer;
    if (!layer) return;
    const title = layer.querySelector<HTMLElement>('.bzhm-set-head h3');
    if (title) title.textContent = t('设置');
    layer.querySelector<HTMLElement>('.bzhm-mdl-card--set')?.setAttribute('aria-label', t('设置'));
    const names: Record<string, string> = {
      general: t('常规'),
      island: t('灵动岛'),
      entries: t('入口'),
      copies: t('副本'),
      timeline: t('时间线'),
      workbench: t('工作台'),
      about: t('关于'),
    };
    layer.querySelectorAll<HTMLElement>('[data-set-tab]').forEach((btn) => {
      const next = names[btn.dataset.setTab || ''];
      const label = btn.querySelector<HTMLElement>('span');
      if (next && label) label.textContent = next;
      if (btn.dataset.setTab === 'island') {
        const count = btn.querySelector<HTMLElement>('.bzhm-set-count');
        if (count) count.textContent = String(2 + this.islandApps().length);
      }
      if (btn.dataset.setTab === 'entries') {
        const count = btn.querySelector<HTMLElement>('.bzhm-set-count');
        if (count) count.textContent = String(this.plugin.orderedEntries().length);
      }
      if (btn.dataset.setTab === 'copies') {
        const count = btn.querySelector<HTMLElement>('.bzhm-set-count');
        if (count) count.textContent = String(this.plugin.copies.size);
      }
      if (btn.dataset.setTab === 'workbench') {
        const count = btn.querySelector<HTMLElement>('.bzhm-set-count');
        if (count) count.textContent = String(this.wbBridge()?.config().items.length ?? 0);
      }
    });
    const close = layer.querySelector<HTMLElement>('.bzhm-mdl-x');
    if (close) close.setAttribute('aria-label', t('关闭'));
    layer.querySelector<HTMLElement>('.bzhm-set-nav')?.setAttribute('aria-label', t('设置分组'));
  }
}

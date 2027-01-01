/* ============================================================
 * bz home · 工作台 · 网格视图
 *
 * 职责：栅格卡片、拖拽排序（仅手柄）/ 缩放 / 头部 ⋯ 菜单 / 编辑态、
 * 放大查看、组件库（真实 widget 预览）、数据订阅重挂。
 * 不碰持久化：所有改动经 bridge.onChange 交回宿主。
 * 类名一律 bzhm- 前缀；弹层 z-index 高于面板与宿主。
 * ============================================================ */
import type {
  Domain,
  PaidDomain,
  WidgetContext,
  WidgetSettingDef,
  WidgetSettingValue,
  WorkbenchConfig,
  WorkbenchData,
  WorkbenchEntitlement,
  WorkbenchItem,
  WorkbenchWidgetDef,
} from './types';
import {
  addItem,
  applyPreset,
  blankWorkbench,
  duplicateItem,
  effCols,
  effSpan,
  growItem,
  itemsEqual,
  LAYOUT_PRESETS,
  layoutPreset,
  MAX_ITEMS,
  MAX_W,
  moveItem,
  removeItem,
  resetWidgetSettings,
  resizeItem,
  setWidgetSetting,
  widgetSettingsOf,
} from './model';
import { DOMAIN_LABEL, KNOWN_WIDGET_IDS, galleryWidgets, widgetDef } from './registry';
import { presetIconHtml, presetTagsHtml, presetVisual } from './preset-visual';
import { widgetStatusOf } from './status';
import { LOCK_PLUGIN_NAME, isWidgetLocked } from './entitlement';
import type { WorkbenchService } from './service';
import { DOMAIN_ORDER } from './service';
import { DOMAIN_CHANGE_EVENT } from './links';
import { setHtml, ownerDocumentOf } from '../ui/dom';
import { t } from '../i18n';

/** 组件所属域对应配套插件的落位状态；home 域恒为 ok */
/** 配套插件落位状态；'soon' = 该插件还没发布（如 bz sync），只标「即将上线」不给安装入口 */
export type CompanionStatus = 'ok' | 'disabled' | 'missing' | 'soon';

export interface WorkbenchBridge {
  /** 当前归一化后的副本工作台配置 */
  config(): WorkbenchConfig;
  service: WorkbenchService;
  onChange(next: WorkbenchConfig): void;
  /** 当前授权态（组件解锁用）；缺省回落到 service.entitlement() */
  entitlement?(): WorkbenchEntitlement;
  /** 打开本副本的工作台设置页（可选） */
  openSettings?(): void;
  /** 打开组件库画廊（可选） */
  openPicker?(): void;
  /** 编辑态切换（面板据此同步「编辑 / 完成」按钮文字） */
  onEditChange?(editing: boolean): void;
  /** 域对应配套插件的安装 / 启用状态；缺省按 ok（不打扰未接引导的宿主） */
  companionStatus?(domain: Domain): CompanionStatus;
  /** 缺插件 / 未启用 / 付费锁的引导动作；openIfReady = 已就绪时改为打开对方主面板 */
  openInstallGuide?(domain: Domain, opts?: { openIfReady?: boolean }): void;
  /** 套用方案覆盖当前布局前的纸感二次确认；缺省时直接套用（未接确认能力的宿主） */
  confirmReplace?(opts: { title: string; body: string; cta: string; danger?: boolean; onConfirm: () => void }): void;
}

interface MountedWidget {
  iid: string;
  card: HTMLElement;
  bd: HTMLElement;
  def: WorkbenchWidgetDef;
  timers: number[];
  cleanups: Array<() => void>;
  ctx?: WidgetContext;
}

/** 栅格行高与间距：2 行 128、3 行 198、4 行 268 */
export const ROW_H = 58;
export const GAP = 12;

type MenuAct = 'expand' | 'settings' | 'grow' | 'shrink' | 'duplicate' | 'remove';

const MENU_ITEMS: Array<{ act: MenuAct; label: string; danger?: boolean; sep?: boolean }> = [
  { act: 'expand', label: '放大查看' },
  { act: 'settings', label: '设置', sep: true },
  { act: 'grow', label: '放大', sep: true },
  { act: 'shrink', label: '缩小' },
  { act: 'duplicate', label: '复制', sep: true },
  { act: 'remove', label: '移除', danger: true, sep: true },
];

function parseCompanionState(raw: string | undefined): Exclude<CompanionStatus, 'ok'> {
  return raw === 'disabled' ? 'disabled' : raw === 'soon' ? 'soon' : 'missing';
}

function escapeHtml(s: string | number | boolean): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const HANDLE_SVG = '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">'
  + '<circle cx="3.5" cy="3" r="1"/><circle cx="8.5" cy="3" r="1"/>'
  + '<circle cx="3.5" cy="6" r="1"/><circle cx="8.5" cy="6" r="1"/>'
  + '<circle cx="3.5" cy="9" r="1"/><circle cx="8.5" cy="9" r="1"/></svg>';

const LOCK_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

const GEAR_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.22.62.81 1.03 1.47 1.03H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.41-1.51.97z"/></svg>';

const NEED_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';

/** 域 → 对应插件显示名；home 是自带域，没有外部插件 */
function domainPluginName(domain: Domain): string {
  if (domain === 'home') return '';
  if (domain === 'bz') return 'bz';
  return LOCK_PLUGIN_NAME[domain];
}

/** 带锁提示：免费用户（没检测到高级版 / 赞助人码）看到的就是这一块 */
function lockHtml(def: WorkbenchWidgetDef): string {
  const req = def.requires;
  if (!req) return '';
  const plugin = LOCK_PLUGIN_NAME[req];
  return `<div class="bzhm-wb-lock" data-wb-lock="${escapeHtml(req)}" role="note">
      <span class="bzhm-wb-lock-ic" aria-hidden="true">${LOCK_SVG}</span>
      <div class="bzhm-wb-lock-t">${escapeHtml(t('{name} 高级版', { name: plugin }))}</div>
      <div class="bzhm-wb-lock-s">${escapeHtml(t('或成为赞助人解锁'))}</div>
    </div>`;
}

/** 缺插件 / 已装未启用：不挂假数据，直接给可点的引导状态；未发布的插件只标「即将上线」 */
function needHtml(def: WorkbenchWidgetDef, status: Exclude<CompanionStatus, 'ok'>): string {
  const name = domainPluginName(def.domain) || t('对应插件');
  if (status === 'soon') {
    return `<div class="bzhm-wb-need bzhm-wb-need--soon" data-wb-need="${escapeHtml(def.domain)}" data-wb-need-state="soon" role="group">
      <span class="bzhm-wb-need-ic" aria-hidden="true">${NEED_SVG}</span>
      <div class="bzhm-wb-need-t">${escapeHtml(t('{name} 即将上线', { name }))}</div>
      <div class="bzhm-wb-need-s">${escapeHtml(t('发布后即可联动'))}</div>
    </div>`;
  }
  const missing = status === 'missing';
  return `<div class="bzhm-wb-need" data-wb-need="${escapeHtml(def.domain)}" data-wb-need-state="${status}" role="group">
      <span class="bzhm-wb-need-ic" aria-hidden="true">${NEED_SVG}</span>
      <div class="bzhm-wb-need-t">${escapeHtml(t('{name} {state}', { name, state: missing ? t('未安装') : t('未启用') }))}</div>
      <div class="bzhm-wb-need-s">${escapeHtml(missing ? t('安装后即可联动') : t('启用后即可联动'))}</div>
      <button type="button" class="bzhm-wb-need-btn" data-wb-install="${escapeHtml(def.domain)}">${escapeHtml(missing ? t('安装') : t('启用'))}</button>
    </div>`;
}

const ALERT_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M12 3 2 20h20Z"/><path d="M12 9v5M12 17h.01"/></svg>';

const REFRESH_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>';

const SEARCH_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>';

/** 读取失败：插件在、数据坏了；给错误信息和一个重试 */
function errorHtml(domain: Domain, message: string): string {
  const name = domainPluginName(domain) || t('对应插件');
  return `<div class="bzhm-wb-need bzhm-wb-err" data-wb-err="${escapeHtml(domain)}" role="group" aria-label="${escapeHtml(t('{name} 读取失败', { name }))}">
      <span class="bzhm-wb-need-ic" aria-hidden="true">${ALERT_SVG}</span>
      <div class="bzhm-wb-need-t">${escapeHtml(t('读取失败'))}</div>
      <div class="bzhm-wb-need-s">${escapeHtml(message || t('{name} 数据读取失败', { name }))}</div>
      <button type="button" class="bzhm-wb-need-btn" data-wb-retry="${escapeHtml(domain)}">${REFRESH_SVG} ${escapeHtml(t('重试'))}</button>
    </div>`;
}

/** 插件状态胶囊（首次进入状态条 / 卡片顶部汇总条 / 整块被挡清单共用） */
function plugChipHtml(domain: Domain, status: Exclude<CompanionStatus, 'ok'>): string {
  const name = domainPluginName(domain) || t('对应插件');
  const missing = status === 'missing';
  const cls = status === 'soon' ? ' is-soon' : missing ? ' is-missing' : ' is-disabled';
  const state = escapeHtml(status === 'soon' ? t('即将上线') : missing ? t('未安装 · 去安装') : t('未启用 · 去启用'));
  return `<button type="button" class="bzhm-wb-plug${cls}" data-wb-plug="${escapeHtml(domain)}" data-wb-plug-state="${status}">
      <i class="bzhm-wb-pdot" aria-hidden="true"></i><span>${escapeHtml(name)}</span><em>${state}</em>
    </button>`;
}

const ONBOARD_PLUGINS: readonly Exclude<Domain, 'home'>[] = ['bz', 'reader', 'review', 'bill'];

export class WorkbenchView {
  private host: HTMLElement;
  private bridge: WorkbenchBridge;
  private cfg: WorkbenchConfig;
  private data: WorkbenchData;

  private root: HTMLElement | null = null;
  private get doc(): Document {
    return ownerDocumentOf(this.root);
  }


  private stripEl: HTMLElement | null = null;
  private scroll: HTMLElement | null = null;
  private grid: HTMLElement | null = null;
  private mounted = new Map<string, MountedWidget>();
  private unsub: (() => void) | null = null;
  private ro: ResizeObserver | null = null;
  private colCache = 12;
  private disposed = false;
  private editing = false;

  /* 组件库 */
  private pickerLayer: HTMLElement | null = null;
  private pickerQuery = '';
  private pickerDomain = 'all';
  private previewMounted: MountedWidget[] = [];

  /* 卡片 ⋯ 菜单 */
  private menuEl: HTMLElement | null = null;
  private menuCard: HTMLElement | null = null;
  private menuReturn: HTMLElement | null = null;

  /* 放大查看 */
  private expandLayer: HTMLElement | null = null;
  private expandMounted: MountedWidget | null = null;

  /* 组件设置弹层 */
  private settingsLayer: HTMLElement | null = null;
  private settingsWidgetId = '';

  /* 缺插件 / 授权引导弹层 */
  private guideLayer: HTMLElement | null = null;
  /* 布局方案快速切换弹层 */
  private presetsLayer: HTMLElement | null = null;

  private onDocKeyBound = (e: KeyboardEvent): void => this.onDocKey(e);
  private onGuideDocClickBound = (e: MouseEvent): void => this.onGuideDocClick(e);
  private autoTimer: number | null = null;
  /** 跨插件联动：其它插件写完数据时刷新；窗口回焦 / 页签重新可见时也补一次 */
  private onDomainChangedBound = (): void => this.refreshIfIdle();
  private onWinFocusBound = (): void => this.refreshIfIdle();
  private onVisChangeBound = (): void => {
    if (typeof document !== 'undefined' && this.doc.visibilityState === 'visible') this.refreshIfIdle();
  };

  constructor(host: HTMLElement, bridge: WorkbenchBridge) {
    this.host = host;
    this.bridge = bridge;
    this.cfg = bridge.config();
    this.data = bridge.service.snapshot();
    this.build();
  }

  /** 当前挂载的宿主元素：面板重建骨架后据此判断旧视图是否还挂在活 DOM 上 */
  get hostEl(): HTMLElement {
    return this.host;
  }

  /* ---------------- 构建 ---------------- */

  private build(): void {
    const root = createDiv({ cls: 'bzhm-wb' });
    const strip = createDiv({ cls: 'bzhm-wb-plugstrip' });
    strip.hidden = true;
    const scroll = createDiv({ cls: 'bzhm-wb-scroll' });
    const grid = createDiv({ cls: 'bzhm-wb-grid' });
    scroll.appendChild(grid);
    root.appendChild(strip);
    root.appendChild(scroll);
    this.host.appendChild(root);
    this.root = root;
    this.stripEl = strip;
    this.scroll = scroll;
    this.grid = grid;

    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('dblclick', (e) => this.onDblClick(e));
    root.addEventListener('contextmenu', (e) => this.onContextMenu(e));
    root.addEventListener('dragstart', (e) => this.onDragStart(e));
    root.addEventListener('dragover', (e) => this.onDragOver(e));
    root.addEventListener('dragleave', (e) => this.onDragLeave(e));
    root.addEventListener('drop', (e) => this.onDrop(e));
    root.addEventListener('dragend', (e) => this.onDragEnd(e));
    root.addEventListener('pointerdown', (e) => this.onResizeStart(e));
    this.doc.addEventListener('keydown', this.onDocKeyBound, true);
    this.doc.addEventListener('click', this.onGuideDocClickBound, true);
    if (typeof document !== 'undefined') {
      this.doc.addEventListener(DOMAIN_CHANGE_EVENT, this.onDomainChangedBound);
      this.doc.addEventListener('visibilitychange', this.onVisChangeBound);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', this.onWinFocusBound);
      this.autoTimer = window.setInterval(this.onWinFocusBound, 20000);
    }

    this.unsub = this.bridge.service.subscribe((data, changed) => {
      this.data = data;
      /* 只重挂数据真正变了的域；整表刷新（changed 含全部域）才全量重挂 */
      if (changed && changed.length > 0 && changed.length < DOMAIN_ORDER.length) this.remountDomains(changed);
      else this.remountAll();
      if (this.pickerLayer) this.renderPicker();
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.layoutGrid());
      this.ro.observe(grid);
    }
    this.render();
  }

  /** 外部数据变化时的静默刷新：用户正在卡片输入框里打字就跳过，免得重建打断输入 */
  private refreshIfIdle(): void {
    if (this.disposed || !this.root) return;
    const active = typeof document !== 'undefined' ? this.doc.activeElement : null;
    if (active && this.root.contains(active)) {
      const tag = active.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (active as HTMLElement).isContentEditable) return;
    }
    void this.bridge.service.refresh();
  }

  /** 外部配置变化（onChange 回写后 / 宿主重画）：整份替换并重挂卡片 */
  setConfig(next: WorkbenchConfig): void {
    this.cfg = next;
    this.render();
  }

  /** 编辑态：虚线拖拽提示 + 常显手柄；统一由头部「编辑 / 完成」切换 */
  setEditing(on: boolean): void {
    if (this.editing === on) return;
    this.editing = on;
    if (this.root) {
      this.root.classList.toggle('is-editing', on);
      this.root.dataset.editing = on ? '1' : '';
    }
    this.closeCardMenu();
    this.bridge.onEditChange?.(on);
  }

  toggleEdit(): void {
    this.setEditing(!this.editing);
  }

  isEditing(): boolean {
    return this.editing;
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.closeCardMenu();
    this.closeWidgetSettings();
    this.closePicker();
    this.closeExpand();
    this.closeGuide();
    this.closePresets();
    this.ro?.disconnect();
    this.ro = null;
    this.unsub?.();
    this.unsub = null;
    this.doc.removeEventListener('keydown', this.onDocKeyBound, true);
    this.doc.removeEventListener('click', this.onGuideDocClickBound, true);
    if (typeof document !== 'undefined') {
      this.doc.removeEventListener(DOMAIN_CHANGE_EVENT, this.onDomainChangedBound);
      this.doc.removeEventListener('visibilitychange', this.onVisChangeBound);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', this.onWinFocusBound);
      if (this.autoTimer !== null) {
        window.clearInterval(this.autoTimer);
        this.autoTimer = null;
      }
    }
    this.cleanupMounted();
    this.host.replaceChildren();
    this.root = null;
    this.stripEl = null;
    this.scroll = null;
    this.grid = null;
  }

  /* ---------------- 渲染 ---------------- */

  private render(): void {
    const grid = this.grid;
    if (!grid) return;
    this.closeCardMenu();
    this.cleanupMounted();
    this.setStrip('');
    const items = this.cfg.items;
    if (this.cfg.onboarded !== true) {
      grid.classList.add('is-placeholder');
      setHtml(grid, this.onboardingHtml());
      this.layoutGrid();
      return;
    }
    if (!items.length) {
      grid.classList.add('is-placeholder');
      setHtml(grid, this.emptyHtml());
      this.layoutGrid();
      return;
    }
    const valid = items.filter((it) => !!widgetDef(it.id));
    const blocked = this.blockedInfo(valid);
    // 每张卡都在等插件：不摆一屏一样的缺口卡，换整块说明（布局原样保留，装好自动恢复）
    if (valid.length > 0 && blocked.count === valid.length) {
      grid.classList.add('is-placeholder');
      setHtml(grid, this.blockedHtml(valid.length, blocked.domains));
      this.layoutGrid();
      return;
    }
    if (blocked.count > 0) {
      this.setStrip(`<span class="bzhm-wb-strip-ic" aria-hidden="true">${NEED_SVG}</span>`
        + `<span class="bzhm-wb-strip-t">${escapeHtml(t('{n} 张卡片等插件就绪', { n: blocked.count }))}</span>`
        + blocked.domains.map((d) => plugChipHtml(d.domain, d.status)).join(''));
    }
    grid.classList.remove('is-placeholder');
    const frag = createFragment();
    for (const item of items) {
      const def = widgetDef(item.id);
      if (!def) continue;
      frag.appendChild(this.buildCard(item, def));
    }
    grid.replaceChildren(frag);
    this.layoutGrid();
    this.remountAll();
  }

  /** 域 → 插件落位状态；home 自带域恒为 ok */
  private statusOf(domain: Domain): CompanionStatus {
    if (domain === 'home') return 'ok';
    return this.bridge.companionStatus?.(domain) ?? 'ok';
  }

  /** 该域快照是不是「读取失败」：插件就绪但数据读不出来时给出 message */
  private domainError(domain: Domain): string | null {
    const snap = (this.data as unknown as Record<string, { status?: string; message?: string } | undefined>)[domain];
    if (!snap || snap.status !== 'error') return null;
    return snap.message || '';
  }

  /** 清单里被缺插件 / 未启用挡住的卡片数量 + 按首次出现顺序去重后的缺口域 */
  private blockedInfo(items: readonly WorkbenchItem[]): {
    count: number;
    domains: Array<{ domain: Domain; status: Exclude<CompanionStatus, 'ok'> }>;
  } {
    let count = 0;
    const seen = new Map<Domain, Exclude<CompanionStatus, 'ok'>>();
    for (const it of items) {
      const def = widgetDef(it.id);
      if (!def || def.domain === 'home') continue;
      const st = this.statusOf(def.domain);
      if (st === 'ok') continue;
      count += 1;
      if (!seen.has(def.domain)) seen.set(def.domain, st);
    }
    return { count, domains: Array.from(seen, ([domain, status]) => ({ domain, status })) };
  }

  private setStrip(html: string): void {
    const strip = this.stripEl;
    if (!strip) return;
    if (!html) {
      strip.hidden = true;
      strip.replaceChildren();
      return;
    }
    strip.hidden = false;
    setHtml(strip, html);
  }

  /** 首次进入 / 空工作台的插件状态条：只列还没就绪的四个插件；全就绪时整条不渲染 */
  private onboardingStripHtml(): string {
    const bad: Array<{ domain: Domain; status: Exclude<CompanionStatus, 'ok'> }> = [];
    for (const domain of ONBOARD_PLUGINS) {
      const status = this.statusOf(domain);
      if (status !== 'ok') bad.push({ domain, status });
    }
    if (!bad.length) return '';
    const allMissing = bad.every((b) => b.status === 'missing');
    const lead = allMissing
      ? 'BZ 系列插件还没装，先用自带组件也能开始：'
      : bad.length === ONBOARD_PLUGINS.length
        ? 'BZ 系列插件还没就绪，先用自带组件也能开始：'
        : `还有 ${bad.length} 个插件没就绪：`;
    return `<div class="bzhm-wb-plugstrip" data-wb-plugstrip>`
      + `<span class="bzhm-wb-plugstrip-lead">${escapeHtml(lead)}</span>`
      + bad.map((b) => plugChipHtml(b.domain, b.status)).join('')
      + '</div>';
  }

  /** 当前组件清单匹配哪套内置方案（用于方案弹层标出当前项） */
  private activePresetId(): string {
    const sig = this.cfg.items.map((it) => it.id).join(',');
    return LAYOUT_PRESETS.find((p) => p.items.map((x) => x.id).join(',') === sig)?.id ?? '';
  }

  /** 9 套内置方案的图标徽章卡（设置方案墙同款）；脚注按当前插件状态写清「未安装 / 未启用」 */
  private presetCardsHtml(activeId = ''): string {
    const badText = (d: Domain): string => {
      const st = this.statusOf(d);
      return `${domainPluginName(d)} ${st === 'soon' ? '即将上线' : st === 'missing' ? '未安装' : '未启用'}`;
    };
    return LAYOUT_PRESETS.map((p, index) => {
      const domains = new Set<Domain>();
      for (const it of p.items) {
        const def = widgetDef(it.id);
        if (def) domains.add(def.domain);
      }
      const bad = Array.from(domains).filter((d) => this.statusOf(d) !== 'ok').map(badText);
      const on = p.id === activeId;
      const num = String(index + 1).padStart(2, '0');
      const tone = presetVisual(p.id).tone;
      const meta = on
        ? `<span class="bzhm-wb-pcur">${escapeHtml('当前')}</span>`
        : p.isNew
          ? `<span class="bzhm-wb-preset-new">${escapeHtml('新增')}</span>`
          : `<span class="bzhm-wb-pnum">${num}</span>`;
      const status = bad.length
        ? `<span class="bzhm-wb-preset-need">${escapeHtml(bad.join(' · '))}</span>`
        : `<span class="bzhm-wb-preset-ready">${escapeHtml('开箱可用')}</span>`;
      return `<button type="button" class="bzhm-wb-preset bzhm-wb-preset-card bzhm-wb-pcard bzhm-wb-pcard--view${on ? ' is-on' : ''}" data-wb-start="${escapeHtml(p.id)}" aria-pressed="${on}" style="--pc:${tone}">
        <span class="bzhm-wb-ptop"><span class="bzhm-wb-pic">${presetIconHtml(p.id)}</span><span class="bzhm-wb-pright">${meta}</span></span>
        <span class="bzhm-wb-pname">${escapeHtml(p.name)}</span>
        <span class="bzhm-wb-pdesc">${escapeHtml(p.desc)}</span>
        <span class="bzhm-wb-preset-status">${status}</span>
        <span class="bzhm-wb-pft"><span class="bzhm-wb-ptags">${presetTagsHtml(domains)}</span><span class="bzhm-wb-pn">${p.items.length} 张</span></span>
      </button>`;
    }).join('');
  }

  /** 首次进入：让用户从内置方案里挑一套；没装插件时先给状态条和「起步」方案 */
  private onboardingHtml(): string {
    return `<div class="bzhm-wb-onboard">
      <div class="bzhm-wb-onboard-h">
        <div class="bzhm-wb-onboard-t">${escapeHtml('选一套工作台开始')}</div>
        <div class="bzhm-wb-onboard-s">${escapeHtml('按你的日常挑一套内置方案，之后随时可以切换或自己增删组件')}</div>
      </div>
      ${this.onboardingStripHtml()}
      <div class="bzhm-wb-pgrid">${this.presetCardsHtml()}</div>
      <div class="bzhm-wb-onboard-ft">
        <button type="button" class="bzhm-wb-btn bzhm-wb-btn--primary" data-wb-start="starter">${escapeHtml('用「起步」方案开始')}</button>
        <button type="button" class="bzhm-wb-btn" data-wb-scratch>${escapeHtml('自己挑组件')}</button>
      </div>
    </div>`;
  }

  /** 空态：同样能一键套用方案，或直接进组件库自己搭 */
  private emptyHtml(): string {
    return `<div class="bzhm-wb-empty">
      <span class="bzhm-wb-empty-ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/></svg></span>
      <div class="bzhm-wb-empty-t">${escapeHtml('工作台是空的')}</div>
      <div class="bzhm-wb-empty-s">${escapeHtml('挑一套内置方案快速开始，或从组件库自己搭')}</div>
      ${this.onboardingStripHtml()}
      <div class="bzhm-wb-empty-presets"><div class="bzhm-wb-pgrid">${this.presetCardsHtml()}</div></div>
      <div class="bzhm-wb-empty-ft">
        <button type="button" class="bzhm-wb-btn bzhm-wb-btn--primary" data-wb-start="starter">${escapeHtml('用「起步」方案开始')}</button>
        <button type="button" class="bzhm-wb-btn" data-pick-open>${escapeHtml(t('从组件库添加'))}</button>
      </div>
    </div>`;
  }

  /** 整套卡都被缺插件 / 未启用挡住：整块说明 + 每个插件一行 + 换个方案 / 从组件库添加 */
  private blockedHtml(count: number, domains: Array<{ domain: Domain; status: Exclude<CompanionStatus, 'ok'> }>): string {
    const pid = this.activePresetId();
    const preset = pid ? LAYOUT_PRESETS.find((p) => p.id === pid) : undefined;
    const title = preset ? t('这套「{name}」还差插件', { name: preset.name }) : t('这套布局还差插件');
    const rows = domains.map((d) => {
      const name = domainPluginName(d.domain) || t('对应插件');
      const soon = d.status === 'soon';
      const missing = d.status === 'missing';
      const dot = soon ? ' is-soon' : missing ? ' is-missing' : ' is-off';
      const state = soon ? t('即将上线') : missing ? t('未安装') : t('未启用');
      const btn = soon ? ''
        : `<button type="button" class="bzhm-wb-need-btn" data-wb-plug="${escapeHtml(d.domain)}" data-wb-plug-state="${d.status}">${escapeHtml(missing ? t('安装') : t('启用'))}</button>`;
      return `<div class="bzhm-wb-blocked-row">
        <i class="bzhm-wb-pdot${dot}" aria-hidden="true"></i>
        <b>${escapeHtml(name)}</b><em>${state}</em>
        ${btn}
      </div>`;
    }).join('');
    return `<div class="bzhm-wb-blocked">
      <span class="bzhm-wb-need-ic" aria-hidden="true">${NEED_SVG}</span>
      <div class="bzhm-wb-blocked-t">${escapeHtml(title)}</div>
      <div class="bzhm-wb-blocked-s">${escapeHtml(t('{n} 张卡片都在等对应插件，装好后会自动出现，你调好的布局不会丢。', { n: count }))}</div>
      <div class="bzhm-wb-blocked-list">${rows}</div>
      <div class="bzhm-wb-blocked-ft">
        <button type="button" class="bzhm-wb-btn" data-wb-presets-open>${escapeHtml(t('换个方案'))}</button>
        <button type="button" class="bzhm-wb-btn" data-pick-open>${escapeHtml(t('从组件库添加'))}</button>
      </div>
    </div>`;
  }

  private buildCard(item: WorkbenchItem, def: WorkbenchWidgetDef): HTMLElement {
    const card = createDiv({ cls: 'bzhm-wb-card' });
    card.dataset.iid = item.iid;
    card.dataset.id = item.id;
    card.dataset.domain = def.domain;
    card.style.gridRow = `span ${item.h}`;
    setHtml(card, `
      <div class="bzhm-wb-hd" data-wb-hd>
        <span class="bzhm-wb-hd-handle" draggable="true" role="button" aria-label="${escapeHtml(t('拖动 {name} 排序', { name: t(def.name) }))}" title="${escapeHtml(t('拖动排序'))}">${HANDLE_SVG}</span>
        <span class="bzhm-wb-dot"></span>
        <span class="bzhm-wb-name">${escapeHtml(t(def.name))}</span>
        <span class="bzhm-wb-hd-status" data-wb-status></span>
        <button type="button" class="bzhm-wb-more" data-wb-more aria-haspopup="menu" aria-expanded="false" aria-label="${escapeHtml(t('{name} 操作', { name: t(def.name) }))}" title="${escapeHtml(t('组件操作'))}">⋯</button>
      </div>
      <div class="bzhm-wb-bd"></div>
      <div class="bzhm-wb-rs" aria-hidden="true"></div>
      <div class="bzhm-wb-badge">${item.w} × ${item.h}</div>`);
    return card;
  }

  private layoutGrid(): void {
    const grid = this.grid;
    if (!grid) return;
    const width = grid.clientWidth || 0;
    const cols = effCols(width);
    this.colCache = cols;
    grid.style.setProperty('--cols', String(cols));
    grid.dataset.cols = String(cols);
    if (cols <= 8) grid.dataset.tight = '1';
    else delete grid.dataset.tight;
    const items = this.cfg.items;
    for (const card of Array.from(grid.querySelectorAll<HTMLElement>('.bzhm-wb-card'))) {
      const iid = card.dataset.iid;
      const item = items.find((x) => x.iid === iid);
      if (!item) continue;
      const span = effSpan(item.w, cols);
      card.style.gridColumn = `span ${span}`;
      card.dataset.span = String(span);
      card.dataset.w = String(item.w);
      card.dataset.h = String(item.h);
      card.style.gridRow = `span ${item.h}`;
      const badge = card.querySelector('.bzhm-wb-badge');
      if (badge) badge.textContent = `${item.w} × ${item.h}`;
    }
  }

  /* ---------------- 组件挂载 ---------------- */

  /** 仅重挂指定域的卡片（动作成功后按域刷新，不打乱其它域里用户正在操作的卡片） */
  private remountDomains(domains: Domain[]): void {
    const grid = this.grid;
    if (!grid) return;
    const set = new Set(domains);
    for (const mounted of Array.from(this.mounted.values())) {
      if (!set.has(mounted.def.domain)) continue;
      const card = mounted.card;
      if (!card.isConnected) continue;
      const item = this.cfg.items.find((x) => x.iid === mounted.iid);
      const def = item ? widgetDef(item.id) : undefined;
      if (!item || !def) continue;
      this.cleanupOne(mounted);
      this.mounted.delete(mounted.iid);
      this.mountWidget(card, item, def);
    }
    if (this.expandLayer && this.expandDef && set.has(this.expandDef.domain)) this.refreshExpand();
  }

  /** 更新卡片（或放大层）头部右侧的状态摘要 */
  private applyStatus(mounted: MountedWidget): void {
    const host = mounted.card.querySelector<HTMLElement>('[data-wb-status]');
    if (!host) return;
    let text = '';
    let tone = '';
    if (!mounted.card.classList.contains('is-need') && !mounted.card.classList.contains('is-locked') && !mounted.card.classList.contains('is-err')) {
      const st = widgetStatusOf(mounted.def, this.data, widgetSettingsOf(this.cfg, mounted.def));
      if (st) { text = st.text; tone = st.tone || ''; }
    }
    host.textContent = text;
    host.dataset.tone = tone;
    host.hidden = !text;
  }

  private remountAll(): void {
    const grid = this.grid;
    if (!grid) return;
    this.cleanupMounted();
    for (const card of Array.from(grid.querySelectorAll<HTMLElement>('.bzhm-wb-card'))) {
      const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
      const def = item ? widgetDef(item.id) : undefined;
      if (!item || !def) continue;
      this.mountWidget(card, item, def);
    }
    if (this.expandLayer) this.refreshExpand();
  }

  private makeCtx(mounted: MountedWidget, opts: { rerender: () => void }): WidgetContext {
    return {
      el: mounted.bd,
      card: mounted.card,
      item: this.cfg.items.find((x) => x.iid === mounted.iid) ?? {
        iid: mounted.iid, id: mounted.def.id, w: mounted.def.w, h: mounted.def.h,
      },
      def: mounted.def,
      data: this.data,
      svc: this.bridge.service,
      esc: escapeHtml,
      interval: (fn, ms) => {
        const t = window.setInterval(fn, ms);
        mounted.timers.push(t);
      },
      onCleanup: (fn) => mounted.cleanups.push(fn),
      rerender: opts.rerender,
      settings: widgetSettingsOf(this.cfg, mounted.def),
      companionStatus: this.bridge.companionStatus
        ? (domain: Domain) => this.bridge.companionStatus!(domain)
        : undefined,
    };
  }

  /** 当前授权态：优先 bridge 注入，其次 service 自己读到的 */
  private entitlement(): WorkbenchEntitlement {
    if (this.bridge.entitlement) return this.bridge.entitlement();
    return this.bridge.service.entitlement();
  }

  private lockedFor(def: WorkbenchWidgetDef): boolean {
    return isWidgetLocked(def, this.entitlement());
  }

  private mountInto(mounted: MountedWidget, opts: { rerender: () => void }): void {
    // 先判配套插件在不在：没装 / 没启用时显示安装引导，不拿空数据冒充联动
    const st = this.bridge.companionStatus?.(mounted.def.domain) ?? 'ok';
    if (st !== 'ok') {
      mounted.card.classList.add('is-need');
      mounted.card.classList.remove('is-locked', 'is-err');
      mounted.card.dataset.companion = st;
      delete mounted.card.dataset.locked;
      setHtml(mounted.bd, needHtml(mounted.def, st));
      this.applyStatus(mounted);
      return;
    }
    mounted.card.classList.remove('is-need');
    delete mounted.card.dataset.companion;
    // 免费用户 + 没检测到对应插件的高级版 / 赞助人码 → 只显示带锁提示，不挂载组件
    if (this.lockedFor(mounted.def)) {
      mounted.card.classList.add('is-locked');
      mounted.card.classList.remove('is-err');
      if (mounted.def.requires) mounted.card.dataset.locked = mounted.def.requires;
      setHtml(mounted.bd, lockHtml(mounted.def));
      this.applyStatus(mounted);
      return;
    }
    mounted.card.classList.remove('is-locked');
    delete mounted.card.dataset.locked;
    // 插件就绪但这一域的数据读坏了：给错误信息和重试，不把读失败当成业务空态
    const err = this.domainError(mounted.def.domain);
    mounted.card.classList.toggle('is-err', err !== null);
    if (err !== null) {
      setHtml(mounted.bd, errorHtml(mounted.def.domain, err));
      this.applyStatus(mounted);
      return;
    }
    mounted.ctx = this.makeCtx(mounted, opts);
    try {
      mounted.def.mount(mounted.ctx);
    } catch (e: unknown) {
      setHtml(mounted.bd, `<div class="bzhm-wb-state">
        <div class="bzhm-wb-state-s">${escapeHtml(e instanceof Error ? e.message : String(e))}</div>
      </div>`);
    }
    this.applyStatus(mounted);
  }

  private cleanupOne(mounted: MountedWidget): void {
    for (const t of mounted.timers) window.clearInterval(t);
    mounted.timers = [];
    for (const fn of mounted.cleanups) {
      try { fn(); } catch { /* 单个清理出错不影响其它 */ }
    }
    mounted.cleanups = [];
  }

  /** 卡片 / 放大层内的滚动列表：有溢出时加底部渐隐，滚到底自动撤掉 */
  private wireScrollFade(bd: HTMLElement, mounted: MountedWidget): void {
    const tune = (): void => {
      const targets: HTMLElement[] = [bd, ...Array.from(bd.querySelectorAll<HTMLElement>('*'))];
      for (const el of targets) {
        let cs: CSSStyleDeclaration;
        try {
          cs = getComputedStyle(el);
        } catch {
          continue;
        }
        if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue;
        const canScroll = el.scrollHeight > el.clientHeight + 1;
        el.classList.toggle('bzhm-wb-fade', canScroll);
        const syncEnd = (): void => {
          const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
          el.toggleAttribute('data-wb-at-end', atEnd);
        };
        if (canScroll) {
          syncEnd();
          if (!el.dataset.wbFadeBound) {
            el.dataset.wbFadeBound = '1';
            el.addEventListener('scroll', syncEnd, { passive: true });
          }
        } else {
          el.removeAttribute('data-wb-at-end');
        }
      }
    };
    tune();
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(tune);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => tune());
      ro.observe(bd);
      mounted.cleanups.push(() => ro.disconnect());
    }
  }

  private mountWidget(card: HTMLElement, item: WorkbenchItem, def: WorkbenchWidgetDef): void {
    const bd = card.querySelector<HTMLElement>('.bzhm-wb-bd');
    if (!bd) return;
    const mounted: MountedWidget = { iid: item.iid, card, bd, def, timers: [], cleanups: [] };
    this.mountInto(mounted, { rerender: () => this.remountOne(mounted) });
    this.wireScrollFade(bd, mounted);
    this.mounted.set(item.iid, mounted);
  }

  private remountOne(mounted: MountedWidget): void {
    const item = this.cfg.items.find((x) => x.iid === mounted.iid);
    if (!item) return;
    const def = widgetDef(item.id);
    if (!def) return;
    const idx = this.mounted.get(mounted.iid);
    if (idx) this.cleanupOne(idx);
    this.mountWidget(mounted.card, item, def);
  }

  private cleanupMounted(): void {
    for (const mounted of this.mounted.values()) this.cleanupOne(mounted);
    this.mounted.clear();
  }

  private cleanupPreviews(): void {
    for (const mounted of this.previewMounted) this.cleanupOne(mounted);
    this.previewMounted = [];
  }

  /* ---------------- 动作提交 ---------------- */

  private commit(next: WorkbenchConfig): void {
    this.cfg = next;
    this.bridge.onChange(next);
    this.render();
  }

  private actionOf(card: HTMLElement, act: string): void {
    const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
    if (!item) return;
    const def = widgetDef(item.id);
    switch (act) {
      case 'shrink':
        this.commit(growItem(this.cfg, item.iid, -2, def));
        break;
      case 'grow':
        this.commit(growItem(this.cfg, item.iid, 2, def));
        break;
      case 'duplicate': {
        const res = duplicateItem(this.cfg, item.iid);
        if (res) this.commit(res.cfg);
        break;
      }
      case 'remove':
        this.commit(removeItem(this.cfg, item.iid));
        break;
      case 'expand':
        this.openExpand(card, item, def);
        break;
      case 'settings':
        if (def?.settings?.length) this.openWidgetSettings(item.id);
        break;
      default:
        break;
    }
  }

  /* ---------------- 事件 ---------------- */

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const start = target.closest<HTMLElement>('[data-wb-start]');
    if (start) {
      const next = applyPreset(this.cfg, start.dataset.wbStart || '');
      if (next !== this.cfg) this.commit(next);
      return;
    }
    if (target.closest('[data-wb-scratch]')) {
      this.commit(blankWorkbench(this.cfg));
      this.openPicker();
      return;
    }
    if (target.closest('[data-wb-presets-open]')) {
      this.openPresets();
      return;
    }
    if (target.closest('[data-pick-open]')) {
      this.openPicker();
      return;
    }
    const more = target.closest<HTMLElement>('[data-wb-more]');
    if (more) {
      e.preventDefault();
      e.stopPropagation();
      const card = more.closest<HTMLElement>('.bzhm-wb-card');
      if (!card) return;
      if (this.menuEl && this.menuCard === card) this.closeCardMenu();
      else this.openCardMenu(card, more);
      return;
    }
  }

  private onDblClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest('[data-wb-more]')) return;
    const hd = target.closest<HTMLElement>('[data-wb-hd]');
    if (!hd) return;
    // 双击头部：放大查看（选中文字时不触发）
    const sel = window.getSelection?.();
    if (sel && !sel.isCollapsed && sel.toString().trim()) return;
    const card = hd.closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
    if (!item) return;
    this.openExpand(card, item, widgetDef(item.id));
  }

  private onContextMenu(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const hd = target.closest<HTMLElement>('[data-wb-hd]');
    if (!hd) return;
    const card = hd.closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    e.preventDefault();
    this.openCardMenu(card, null, { x: e.clientX, y: e.clientY });
  }

  /* ---------------- 卡片 ⋯ 菜单 ---------------- */

  private menuDocDown = (e: PointerEvent): void => {
    const menu = this.menuEl;
    if (!menu) return;
    const t = e.target as Element;
    if (t.closest('.bzhm-wb-menu') || t.closest('[data-wb-more]')) return;
    this.closeCardMenu();
  };

  private menuDocKey = (e: KeyboardEvent): void => this.onMenuKey(e);

  private menuWinChange = (): void => this.closeCardMenu(false);

  /** 打开卡片操作菜单：挂在 body 上，不会被卡片 overflow 裁切 */
  private openCardMenu(card: HTMLElement, trigger: HTMLElement | null, at?: { x: number; y: number }): void {
    this.closeCardMenu();
    const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
    if (!item) return;
    const def = widgetDef(item.id);
    const minW = def?.minW ?? 1;
    const canGrow = item.w < MAX_W;
    const canShrink = item.w > minW;
    const canDup = this.cfg.items.length < MAX_ITEMS;
    const menu = createDiv({ cls: 'bzhm-wb-menu' });
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', t('{name} 操作', { name: def ? t(def.name) : item.id }));
    // 「设置」只在组件声明了设置项时出现：不是所有组件都需要
    const menuItems = MENU_ITEMS.filter((m) => m.act !== 'settings' || (def?.settings?.length ?? 0) > 0);
    setHtml(menu, menuItems.map((m) => {
      const disabled = (m.act === 'grow' && !canGrow) || (m.act === 'shrink' && !canShrink) || (m.act === 'duplicate' && !canDup);
      return `${m.sep ? '<div class="bzhm-wb-menu-sep" role="separator"></div>' : ''}`
        + `<button type="button" class="bzhm-wb-menu-item${m.danger ? ' is-danger' : ''}" role="menuitem" data-wb-menu-act="${m.act}"${disabled ? ' disabled aria-disabled="true"' : ''}>${escapeHtml(t(m.label))}</button>`;
    }).join(''));
    this.doc.body.appendChild(menu);
    this.menuEl = menu;
    this.menuCard = card;
    this.menuReturn = trigger;
    if (trigger) trigger.setAttribute('aria-expanded', 'true');

    // 定位：优先贴着 ⋯ 按钮右缘下方，右键则在指针处
    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    const vw = this.doc.documentElement.clientWidth || window.innerWidth;
    const vh = this.doc.documentElement.clientHeight || window.innerHeight;
    let left = 0;
    let top = 0;
    if (at) {
      left = at.x;
      top = at.y;
    } else if (trigger) {
      const r = trigger.getBoundingClientRect();
      left = r.right - mw;
      top = r.bottom + 4;
      if (top + mh > vh - 8) top = Math.max(8, r.top - mh - 4);
    }
    left = Math.min(Math.max(8, left), Math.max(8, vw - mw - 8));
    top = Math.min(Math.max(8, top), Math.max(8, vh - mh - 8));
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;

    menu.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-wb-menu-act]');
      if (!btn || btn.disabled) return;
      e.stopPropagation();
      this.runMenuAct(btn.dataset.wbMenuAct as MenuAct);
    });
    this.doc.addEventListener('pointerdown', this.menuDocDown, true);
    this.doc.addEventListener('keydown', this.menuDocKey, true);
    const win = this.doc.defaultView ?? window;
    win.addEventListener('resize', this.menuWinChange);
    win.addEventListener('blur', this.menuWinChange);
    const first = menu.querySelector<HTMLButtonElement>('.bzhm-wb-menu-item:not(:disabled)');
    first?.focus({ preventScroll: true });
  }

  private runMenuAct(act: MenuAct): void {
    const card = this.menuCard;
    const ret = this.menuReturn;
    this.closeCardMenu(false);
    if (!card) return;
    if (act === 'expand') ret?.blur();
    this.actionOf(card, act);
  }

  private closeCardMenu(restoreFocus = true): void {
    const menu = this.menuEl;
    if (!menu) return;
    /* 菜单挂在哪份 document / 窗口上就从哪份摘监听 */
    const doc = menu.ownerDocument || this.doc;
    const win = doc.defaultView ?? window;
    menu.remove();
    this.menuEl = null;
    doc.removeEventListener('pointerdown', this.menuDocDown, true);
    doc.removeEventListener('keydown', this.menuDocKey, true);
    win.removeEventListener('resize', this.menuWinChange);
    win.removeEventListener('blur', this.menuWinChange);
    const trig = this.menuReturn;
    this.menuReturn = null;
    this.menuCard = null;
    if (trig) {
      try {
        trig.setAttribute('aria-expanded', 'false');
        if (restoreFocus && trig.isConnected) trig.focus({ preventScroll: true });
      } catch { /* 触发器已随重画移除 */ }
    }
  }

  private onMenuKey(e: KeyboardEvent): void {
    const menu = this.menuEl;
    if (!menu) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.closeCardMenu();
      return;
    }
    if (e.key === 'Tab') {
      this.closeCardMenu(false);
      return;
    }
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('.bzhm-wb-menu-item:not(:disabled)'));
    if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const active = this.doc.activeElement as HTMLElement | null;
      const at = active ? items.indexOf(active as HTMLButtonElement) : -1;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    }
  }

  /* 拖拽排序：只有手柄可拖（避免输入框选字 / 选中文字误拖） */

  private dragFrom = '';

  private onDragStart(e: DragEvent): void {
    const handle = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-hd-handle');
    if (!handle || !e.dataTransfer) return;
    const card = handle.closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    this.dragFrom = card.dataset.iid || '';
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dragFrom);
    try { e.dataTransfer.setDragImage(card, 24, 18); } catch { /* 某些环境不支持自定义拖影 */ }
    window.requestAnimationFrame(() => card.classList.add('is-dragging'));
    this.closeCardMenu(false);
  }

  private onDragOver(e: DragEvent): void {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    if (!card || !this.dragFrom) return;
    if (card.dataset.iid === this.dragFrom) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    for (const el of Array.from(this.grid?.querySelectorAll('.bzhm-wb-card.is-drop') ?? [])) {
      if (el !== card) el.classList.remove('is-drop');
    }
    card.classList.add('is-drop');
  }

  private onDragLeave(e: DragEvent): void {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    const rel = e.relatedTarget as Node | null;
    if (rel && card.contains(rel)) return;
    card.classList.remove('is-drop');
  }

  private onDrop(e: DragEvent): void {
    e.preventDefault();
    const target = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    const from = this.dragFrom;
    this.dragFrom = '';
    if (!target || !from) return;
    const to = target.dataset.iid || '';
    if (to && to !== from) this.commit(moveItem(this.cfg, from, to));
  }

  private onDragEnd(e: DragEvent): void {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    card?.classList.remove('is-dragging');
    for (const el of Array.from(this.grid?.querySelectorAll('.bzhm-wb-card.is-drop') ?? [])) el.classList.remove('is-drop');
    this.dragFrom = '';
  }

  /* 拖拽缩放 */

  private resizeState: {
    card: HTMLElement;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    minW: number;
    minH: number;
  } | null = null;

  private onResizeStart(e: PointerEvent): void {
    if (e.button !== 0) return;
    const rs = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-rs');
    if (!rs) return;
    const card = rs.closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
    const def = item ? widgetDef(item.id) : undefined;
    if (!item || !def) return;
    e.preventDefault();
    e.stopPropagation();
    this.closeCardMenu(false);
    this.resizeState = {
      card,
      startX: e.clientX,
      startY: e.clientY,
      startW: item.w,
      startH: item.h,
      minW: def.minW,
      minH: def.minH,
    };
    card.classList.add('is-resizing');
    this.doc.addEventListener('pointermove', this.onResizeMove);
    this.doc.addEventListener('pointerup', this.onResizeUp, { once: true });
    this.doc.addEventListener('pointercancel', this.onResizeUp, { once: true });
  }

  private lastResizeDx = 0;
  private lastResizeDy = 0;

  private onResizeMove = (e: PointerEvent): void => {
    const st = this.resizeState;
    const grid = this.grid;
    if (!st || !grid) return;
    const width = grid.clientWidth || 0;
    const cols = this.colCache || 12;
    const cellW = (width - GAP * (cols - 1)) / cols;
    this.lastResizeDx = e.clientX - st.startX;
    this.lastResizeDy = e.clientY - st.startY;
    const nw = Math.round(st.startW + this.lastResizeDx / cellW);
    const nh = Math.round(st.startH + this.lastResizeDy / (ROW_H + GAP));
    const item = this.cfg.items.find((x) => x.iid === st.card.dataset.iid);
    if (!item) return;
    const next = resizeItem(this.cfg, item.iid, nw, nh, { w: st.minW, h: st.minH });
    const nextItem = next.items.find((x) => x.iid === item.iid);
    if (!nextItem) return;
    st.card.style.gridColumn = `span ${effSpan(nextItem.w, cols)}`;
    st.card.style.gridRow = `span ${nextItem.h}`;
    const badge = st.card.querySelector('.bzhm-wb-badge');
    if (badge) badge.textContent = `${nextItem.w} × ${nextItem.h}`;
  };

  private onResizeUp = (): void => {
    const st = this.resizeState;
    this.resizeState = null;
    this.doc.removeEventListener('pointermove', this.onResizeMove);
    if (!st) return;
    st.card.classList.remove('is-resizing');
    const item = this.cfg.items.find((x) => x.iid === st.card.dataset.iid);
    if (!item) return;
    const width = this.grid?.clientWidth || 0;
    const cols = this.colCache || 12;
    const cellW = (width - GAP * (cols - 1)) / cols;
    const nw = Math.round(st.startW + this.lastResizeDx / cellW);
    const nh = Math.round(st.startH + this.lastResizeDy / (ROW_H + GAP));
    this.commit(resizeItem(this.cfg, item.iid, nw, nh, { w: st.minW, h: st.minH }));
  };

  /* 放大查看 */

  private openExpand(_card: HTMLElement, item: WorkbenchItem, def?: WorkbenchWidgetDef): void {
    this.closeExpand();
    const layer = createDiv({ cls: 'bzhm-wb-expand-layer' });
    layer.dataset.domain = def?.domain ?? 'home';
    setHtml(layer, `
      <div class="bzhm-wb-expand-scrim" data-expand-close></div>
      <div class="bzhm-wb-expand-card" data-domain="${escapeHtml(def?.domain ?? 'home')}" data-id="${escapeHtml(item.id)}">
        <div class="bzhm-wb-expand-hd">
          <span class="bzhm-wb-dot"></span>
          <span class="bzhm-wb-name">${escapeHtml(def?.name || item.id)}</span>
          <span class="bzhm-wb-hd-status" data-wb-status></span>
          <button type="button" class="bzhm-wb-x" data-expand-close aria-label="${escapeHtml(t('关闭'))}" title="${escapeHtml(t('关闭'))}">×</button>
        </div>
        <div class="bzhm-wb-expand-bd"></div>
      </div>`);
    this.doc.body.appendChild(layer);
    this.expandLayer = layer;
    this.expandItem = item;
    this.expandDef = def ?? null;

    const bd = layer.querySelector<HTMLElement>('.bzhm-wb-expand-bd');
    const xbtn = layer.querySelector<HTMLElement>('.bzhm-wb-x');
    if (bd && def) {
      const mounted: MountedWidget = { iid: `expand:${item.iid}`, card: layer, bd, def, timers: [], cleanups: [] };
      this.mountInto(mounted, { rerender: () => this.refreshExpand() });
      this.wireScrollFade(bd, mounted);
      this.expandMounted = mounted;
    }
    xbtn?.focus({ preventScroll: true });

    layer.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-expand-close]')) this.closeExpand();
    });
  }

  private expandItem: WorkbenchItem | null = null;
  private expandDef: WorkbenchWidgetDef | null = null;

  /** 数据刷新后重挂放大查看里的同一张组件 */
  private refreshExpand(): void {
    const mounted = this.expandMounted;
    if (!mounted || !this.expandLayer) return;
    this.cleanupOne(mounted);
    mounted.bd.replaceChildren();
    this.mountInto(mounted, { rerender: () => this.refreshExpand() });
  }

  private closeExpand(): void {
    if (this.expandMounted) this.cleanupOne(this.expandMounted);
    this.expandMounted = null;
    this.expandItem = null;
    this.expandDef = null;
    this.expandLayer?.remove();
    this.expandLayer = null;
  }

  /* ---------------- 组件库（真实 widget 预览） ---------------- */

  openPicker(): void {
    if (this.pickerLayer) return;
    this.closeCardMenu(false);
    const layer = createDiv({ cls: 'bzhm-wb-pick-layer' });
    setHtml(layer, `
      <div class="bzhm-wb-pick-scrim" data-pick-close></div>
      <div class="bzhm-wb-pick" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('组件库'))}">
        <header class="bzhm-wb-pick-hd">
          <b class="bzhm-wb-pick-title">${escapeHtml(t('组件库'))}</b>
          <label class="bzhm-wb-pick-searchbox">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5"/><path d="M12.8 12.8l3.6 3.6"/></svg>
            <input class="bzhm-wb-pick-search" data-pick-search type="search" placeholder="${escapeHtml(t('搜索组件'))}" aria-label="${escapeHtml(t('搜索组件'))}" autocomplete="off" spellcheck="false">
          </label>
          <button type="button" class="bzhm-wb-pick-x" data-pick-close aria-label="${escapeHtml(t('关闭'))}" title="${escapeHtml(t('关闭'))}">×</button>
        </header>
        <nav class="bzhm-wb-pick-filters bzhm-noscroll" data-pick-nav role="tablist" aria-label="${escapeHtml(t('按域筛选'))}"></nav>
        <div class="bzhm-wb-pick-main bzhm-wb-pick-scroll" data-pick-main><div class="bzhm-wb-pick-grid" data-pick-grid></div></div>
      </div>`);
    this.doc.body.appendChild(layer);
    this.pickerLayer = layer;

    layer.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-pick-close]')) { this.closePicker(); return; }
      const filter = target.closest<HTMLElement>('[data-pick-filter]');
      if (filter) {
        const next = filter.dataset.pickFilter || 'all';
        if (next !== this.pickerDomain) {
          this.pickerDomain = next;
          const main = layer.querySelector<HTMLElement>('[data-pick-main]');
          if (main) main.scrollTop = 0;
          this.renderPicker();
        }
        return;
      }
      const set = target.closest<HTMLButtonElement>('[data-pick-set]');
      if (set) { this.openWidgetSettings(set.dataset.pickSet || ''); return; }
      if (target.closest('[data-pick-clear]')) {
        this.pickerQuery = '';
        const input = layer.querySelector<HTMLInputElement>('[data-pick-search]');
        if (input) {
          input.value = '';
          input.focus({ preventScroll: true });
        }
        const main = layer.querySelector<HTMLElement>('[data-pick-main]');
        if (main) main.scrollTop = 0;
        this.renderPicker();
        return;
      }
      const add = target.closest<HTMLButtonElement>('[data-pick-add]');
      if (add && !add.disabled) this.addWidget(add.dataset.pickAdd || '');
    });
    layer.addEventListener('input', (e) => {
      const input = (e.target as HTMLElement).closest<HTMLInputElement>('[data-pick-search]');
      if (!input) return;
      this.pickerQuery = input.value.trim().toLowerCase();
      const main = layer.querySelector<HTMLElement>('[data-pick-main]');
      if (main) main.scrollTop = 0;
      this.renderPicker();
    });
    this.doc.addEventListener('keydown', this.onDocKeyBound, true);
    this.renderPicker();
    layer.querySelector<HTMLInputElement>('[data-pick-search]')?.focus({ preventScroll: true });
  }

  closePicker(): void {
    this.cleanupPreviews();
    this.pickerLayer?.remove();
    this.pickerLayer = null;
  }

  private addWidget(id: string): void {
    const def = widgetDef(id);
    if (!def) return;
    const res = addItem(this.cfg, id, def, KNOWN_WIDGET_IDS);
    if (!res) return;
    // 从首次进入（自己挑组件）直接添加时，同时标记已引导，避免关闭组件库后又回到选方案页
    const next = res.cfg.onboarded === true ? res.cfg : { ...res.cfg, onboarded: true };
    this.commit(next);
    this.renderPicker();
  }

  private mountPreview(mini: HTMLElement, def: WorkbenchWidgetDef): void {
    const bd = mini.querySelector<HTMLElement>('.bzhm-wb-bd');
    if (!bd) return;
    const mounted: MountedWidget = {
      iid: `pick:${def.id}`, card: mini, bd, def, timers: [], cleanups: [],
    };
    this.mountInto(mounted, { rerender: () => undefined });
    this.wireScrollFade(bd, mounted);
    this.previewMounted.push(mounted);
  }

  private renderPicker(): void {
    const layer = this.pickerLayer;
    if (!layer) return;
    this.cleanupPreviews();
    const main = layer.querySelector<HTMLElement>('[data-pick-main]');
    const keepScroll = main ? main.scrollTop : 0;

    const addedCount = new Map<string, number>();
    for (const it of this.cfg.items) addedCount.set(it.id, (addedCount.get(it.id) ?? 0) + 1);

    const groups = galleryWidgets();
    const nav = layer.querySelector<HTMLElement>('[data-pick-nav]');
    const grid = layer.querySelector<HTMLElement>('[data-pick-grid]');
    if (!nav || !grid) return;

    const stMark = (domain: string, short: boolean): string => {
      if (domain === 'all' || domain === 'home') return '';
      const st = this.statusOf(domain as Domain);
      if (st === 'ok') return '';
      const label = st === 'missing' ? (short ? t('未装') : t('未安装')) : st === 'soon' ? t('即将上线') : t('未启用');
      return `<i class="bzhm-wb-pick-st is-${st}">${label}</i>`;
    };
    const tabs: Array<{ key: string; label: string; count: number }> = [
      { key: 'all', label: t('全部'), count: groups.reduce((n, g) => n + g.defs.length, 0) },
      ...groups.map((g) => ({ key: g.domain, label: t(DOMAIN_LABEL[g.domain]), count: g.defs.length })),
    ];
    setHtml(nav, tabs.map((t) => `
      <button type="button" class="bzhm-wb-pick-tab${this.pickerDomain === t.key ? ' is-on' : ''}" role="tab" aria-selected="${this.pickerDomain === t.key}" data-pick-filter="${t.key}">
        <span>${escapeHtml(t.label)}</span><em>${t.count}</em>${stMark(t.key, true)}
      </button>`).join(''));

    const q = this.pickerQuery;
    const visible: Array<{ def: WorkbenchWidgetDef; added: number }> = [];
    for (const g of groups) {
      for (const def of g.defs) {
        if (this.pickerDomain !== 'all' && def.domain !== this.pickerDomain) continue;
        if (q) {
          const hay = `${t(def.name)} ${t(def.desc)} ${t(DOMAIN_LABEL[def.domain])} ${def.id}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        visible.push({ def, added: addedCount.get(def.id) ?? 0 });
      }
    }

    if (!visible.length) {
      grid.replaceChildren();
      const raw = layer.querySelector<HTMLInputElement>('[data-pick-search]')?.value.trim() || q;
      setHtml(grid, raw
        ? `<div class="bzhm-wb-pick-empty">
            <span class="bzhm-wb-pick-empty-ic" aria-hidden="true">${SEARCH_SVG}</span>
            <b class="bzhm-wb-pick-empty-t">${escapeHtml(t('没有找到「{q}」', { q: raw }))}</b>
            <span class="bzhm-wb-pick-empty-s">${escapeHtml(t('换个词试试，或看全部分类'))}</span>
            <button type="button" class="bzhm-wb-btn" data-pick-clear>${escapeHtml(t('清空搜索'))}</button>
          </div>`
        : `<div class="bzhm-wb-pick-empty"><b class="bzhm-wb-pick-empty-t">${escapeHtml(t('没有匹配的组件'))}</b></div>`);
      if (main) {
        main.classList.remove('bzhm-wb-fade');
        main.removeAttribute('data-wb-at-end');
      }
      return;
    }

    const full = this.cfg.items.length >= MAX_ITEMS;
    const frag = createFragment();
    for (const { def, added } of visible) {
      const tile = createDiv({ cls: 'bzhm-wb-pick-card' });
      tile.dataset.domain = def.domain;
      tile.dataset.id = def.id;

      const prev = createDiv({ cls: 'bzhm-wb-pick-prev' });
      prev.dataset.h = String(def.h);
      const mini = createDiv({ cls: 'bzhm-wb-card bzhm-wb-pick-mini' });
      mini.dataset.domain = def.domain;
      mini.dataset.w = String(def.w);
      mini.dataset.h = String(def.h);
      // 预览卡片模拟真实栅格跨度：窄容器查询按 3 / 4 / 6 档走
      if (def.w >= 6) mini.dataset.span = '6';
      else if (def.w >= 4) mini.dataset.span = '4';
      else if (def.w >= 3) mini.dataset.span = '3';
      setHtml(mini, `
        <div class="bzhm-wb-hd">
          <span class="bzhm-wb-dot"></span>
          <span class="bzhm-wb-name">${escapeHtml(t(def.name))}</span>
        </div>
        <div class="bzhm-wb-bd"></div>`);
      prev.appendChild(mini);
      tile.appendChild(prev);

      const foot = createDiv({ cls: 'bzhm-wb-pick-foot' });
      const badge = added > 0
        ? `<span class="bzhm-wb-pick-added">${escapeHtml(t('已添加 ✓'))}</span>`
        : `<button type="button" class="bzhm-wb-pick-add" data-pick-add="${escapeHtml(def.id)}"${full ? ' disabled' : ''}>${escapeHtml(t('添加'))}</button>`;
      setHtml(foot, `
        <span class="bzhm-wb-dot"></span>
        <span class="bzhm-wb-pick-name">${escapeHtml(t(def.name))}</span>
        ${stMark(def.domain, false)}
        <span class="bzhm-wb-pick-size">${def.w}×${def.h}</span>
        ${def.settings?.length ? `<button type="button" class="bzhm-wb-pick-set" data-pick-set="${escapeHtml(def.id)}" aria-label="${escapeHtml(t('{name} 设置', { name: t(def.name) }))}" title="${escapeHtml(t('设置'))}">${GEAR_SVG}</button>` : ''}
        ${badge}`);
      tile.appendChild(foot);
      frag.appendChild(tile);
      this.mountPreview(mini, def);
    }
    grid.replaceChildren(frag);
    if (main) {
      main.scrollTop = keepScroll;
      const tunePickFade = (): void => {
        const canScroll = main.scrollHeight > main.clientHeight + 1;
        main.classList.toggle('bzhm-wb-fade', canScroll);
        const atEnd = main.scrollTop + main.clientHeight >= main.scrollHeight - 2;
        main.toggleAttribute('data-wb-at-end', canScroll && atEnd);
      };
      if (!main.dataset.wbFadeBound) {
        main.dataset.wbFadeBound = '1';
        main.addEventListener('scroll', tunePickFade, { passive: true });
      }
      tunePickFade();
      if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(tunePickFade);
    }
  }

  /* ---------------- 组件设置弹层 ---------------- */

  /** 打开某个组件的设置弹层（组件库齿轮 / 卡片菜单「设置」） */
  openWidgetSettings(widgetId: string): void {
    const def = widgetDef(widgetId);
    if (!def?.settings?.length) return;
    this.closeCardMenu(false);
    this.closeWidgetSettings();
    const layer = createDiv({ cls: 'bzhm-wb-wset-layer' });
    setHtml(layer, `
      <div class="bzhm-wb-wset-scrim" data-wset-close></div>
      <div class="bzhm-wb-wset" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('{name} 设置', { name: t(def.name) }))}" data-domain="${escapeHtml(def.domain)}" data-id="${escapeHtml(def.id)}">
        <header class="bzhm-wb-wset-hd">
          <span class="bzhm-wb-dot"></span>
          <span class="bzhm-wb-wset-name">${escapeHtml(def.name)}</span>
          <button type="button" class="bzhm-wb-x" data-wset-close aria-label="${escapeHtml(t('关闭'))}" title="${escapeHtml(t('关闭'))}">×</button>
        </header>
        <div class="bzhm-wb-wset-bd" data-wset-body></div>
        <footer class="bzhm-wb-wset-ft">
          <button type="button" class="bzhm-wb-btn" data-wset-reset>${escapeHtml('恢复默认')}</button>
          <button type="button" class="bzhm-wb-btn bzhm-wb-btn--primary" data-wset-close>${escapeHtml('完成')}</button>
        </footer>
      </div>`);
    this.doc.body.appendChild(layer);
    this.settingsLayer = layer;
    this.settingsWidgetId = def.id;
    layer.addEventListener('click', (e) => this.onSettingsClick(e));
    layer.addEventListener('change', (e) => this.onSettingsChange(e));
    this.renderSettingsForm();
    layer.querySelector<HTMLElement>('.bzhm-wb-x')?.focus({ preventScroll: true });
  }

  closeWidgetSettings(): void {
    if (!this.settingsLayer) return;
    this.settingsLayer.remove();
    this.settingsLayer = null;
    this.settingsWidgetId = '';
  }

  private renderSettingsForm(): void {
    const layer = this.settingsLayer;
    const def = widgetDef(this.settingsWidgetId);
    const body = layer?.querySelector<HTMLElement>('[data-wset-body]');
    if (!layer || !def || !body) return;
    const vals = widgetSettingsOf(this.cfg, def);
    setHtml(body, (def.settings ?? []).map((f) => this.settingRowHtml(f, vals[f.key])).join(''));
  }

  private settingRowHtml(f: WidgetSettingDef, v: WidgetSettingValue): string {
    const label = `<span class="bzhm-wb-wset-lab">${escapeHtml(f.label)}</span>`;
    if (f.type === 'toggle') {
      const on = v === true;
      return `<div class="bzhm-wb-wset-row">${label}<button type="button" class="bzhm-wb-sw${on ? ' is-on' : ''}" role="switch" aria-checked="${on}" aria-label="${escapeHtml(f.label)}" data-wset-tog="${escapeHtml(f.key)}"><i></i></button></div>`;
    }
    if (f.type === 'select') {
      const cur = String(v);
      const segs = (f.options ?? []).map((o) => `<button type="button" class="bzhm-wb-wset-seg${o.value === cur ? ' is-on' : ''}" data-wset-seg="${escapeHtml(f.key)}" data-val="${escapeHtml(o.value)}" aria-pressed="${o.value === cur}">${escapeHtml(o.label)}</button>`).join('');
      return `<div class="bzhm-wb-wset-row bzhm-wb-wset-row--col">${label}<div class="bzhm-wb-wset-segs" role="group" aria-label="${escapeHtml(f.label)}">${segs}</div></div>`;
    }
    if (f.type === 'number') {
      const attrs = [
        typeof f.min === 'number' ? ` min="${f.min}"` : '',
        typeof f.max === 'number' ? ` max="${f.max}"` : '',
        ` step="${typeof f.step === 'number' ? f.step : 1}"`,
      ].join('');
      return `<div class="bzhm-wb-wset-row">${label}<input type="number" class="bzhm-wb-inp bzhm-wb-inp--num" data-wset-num="${escapeHtml(f.key)}" value="${escapeHtml(String(v))}"${attrs} aria-label="${escapeHtml(f.label)}"></div>`;
    }
    const type = f.type === 'date' ? 'date' : 'text';
    const maxlen = f.type === 'text' && typeof f.maxLength === 'number' ? ` maxlength="${f.maxLength}"` : '';
    const ph = f.placeholder ? ` placeholder="${escapeHtml(f.placeholder)}"` : '';
    return `<div class="bzhm-wb-wset-row">${label}<input type="${type}" class="bzhm-wb-inp" data-wset-text="${escapeHtml(f.key)}" value="${escapeHtml(String(v))}"${maxlen}${ph} aria-label="${escapeHtml(f.label)}" autocomplete="off" spellcheck="false"></div>`;
  }

  private onSettingsClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest('[data-wset-close]')) {
      this.closeWidgetSettings();
      return;
    }
    if (target.closest('[data-wset-reset]')) {
      const def = widgetDef(this.settingsWidgetId);
      if (!def) return;
      this.applyWidgetSettings(resetWidgetSettings(this.cfg, def.id));
      this.renderSettingsForm();
      return;
    }
    const tog = target.closest<HTMLElement>('[data-wset-tog]');
    if (tog) {
      const def = widgetDef(this.settingsWidgetId);
      if (!def) return;
      const key = tog.dataset.wsetTog || '';
      const cur = widgetSettingsOf(this.cfg, def)[key];
      this.applySetting(key, cur !== true);
      this.renderSettingsForm();
      return;
    }
    const seg = target.closest<HTMLElement>('[data-wset-seg]');
    if (seg) {
      this.applySetting(seg.dataset.wsetSeg || '', seg.dataset.val || '');
      this.renderSettingsForm();
    }
  }

  private onSettingsChange(e: Event): void {
    const target = e.target as HTMLElement;
    const num = target.closest<HTMLInputElement>('[data-wset-num]');
    if (num) {
      const v = Number(num.value);
      this.applySetting(num.dataset.wsetNum || '', Number.isFinite(v) ? v : 0);
      this.renderSettingsForm();
      return;
    }
    const txt = target.closest<HTMLInputElement>('[data-wset-text]');
    if (txt) {
      this.applySetting(txt.dataset.wsetText || '', txt.value);
      this.renderSettingsForm();
    }
  }

  private applySetting(key: string, value: WidgetSettingValue): void {
    const def = widgetDef(this.settingsWidgetId);
    if (!def || !key) return;
    this.applyWidgetSettings(setWidgetSetting(this.cfg, def.id, key, value));
  }

  private applyWidgetSettings(next: WorkbenchConfig): void {
    this.cfg = next;
    this.bridge.onChange(next);
    // 宿主回写后通常 setConfig 重画；测试桩未必回调，所以这里补一次重挂
    this.remountAll();
    if (this.pickerLayer) this.renderPicker();
  }

  /* ---------------- 缺插件 / 授权引导 & 方案切换 ---------------- */

  /** 点缺插件或带锁卡片时弹窗，说清缺什么、点一下就走安装 / 启用 / 打开 */
  openGuide(domain: Domain, kind: Exclude<CompanionStatus, 'ok'> | 'locked'): void {
    this.closeGuide();
    this.closePresets();
    this.closePicker();
    this.closeExpand();
    const name = domainPluginName(domain) || t('对应插件');
    const copy = kind === 'soon'
      ? {
        title: `${name} 即将上线`,
        desc: `${name} 还在发布前的最后准备，上线后这里就能一键安装并与卡片联动。`,
        act: '',
        ready: false,
      }
      : kind === 'missing'
      ? {
        title: `安装 ${name}`,
        desc: `${name} 还没安装。装好并启用后，这张卡就能和 ${name} 的数据实时联动。`,
        act: '安装并启用',
        ready: false,
      }
      : kind === 'disabled'
        ? {
          title: `启用 ${name}`,
          desc: `${name} 已经安装，但还没有启用。启用后这张卡就能与它联动。`,
          act: '启用插件',
          ready: false,
        }
        : {
          title: `解锁 ${name} 组件`,
          desc: `这张卡需要 ${name} 高级版，或任意 BZ 插件的赞助人码。打开 ${name} 激活后就能回来继续用。`,
          act: `打开 ${name}`,
          ready: true,
        };
    const layer = createDiv({ cls: 'bzhm-wb-guide-layer' });
    setHtml(layer, `
      <div class="bzhm-wb-guide-scrim" data-wb-guide-close></div>
      <div class="bzhm-wb-guide" role="dialog" aria-modal="true" aria-labelledby="bzhm-wb-guide-title" data-domain="${escapeHtml(domain)}" data-kind="${kind}">
        <header class="bzhm-wb-guide-hd">
          <span class="bzhm-wb-dot"></span>
          <b class="bzhm-wb-guide-title" id="bzhm-wb-guide-title">${escapeHtml(copy.title)}</b>
          <button type="button" class="bzhm-wb-x" data-wb-guide-close><span class="bzhm-wb-sr-only">关闭</span>×</button>
        </header>
        <p class="bzhm-wb-guide-desc">${escapeHtml(copy.desc)}</p>
        <footer class="bzhm-wb-guide-ft">
          <button type="button" class="bzhm-wb-btn" data-wb-guide-close>${escapeHtml(copy.act ? '稍后' : '知道了')}</button>
          ${copy.act ? `<button type="button" class="bzhm-wb-btn bzhm-wb-btn--primary" data-wb-guide-go>${escapeHtml(copy.act)}</button>` : ''}
        </footer>
      </div>`);
    this.doc.body.appendChild(layer);
    this.guideLayer = layer;
    layer.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-wb-guide-go]')) {
        this.closeGuide();
        this.bridge.openInstallGuide?.(domain, { openIfReady: copy.ready });
        return;
      }
      if (t.closest('[data-wb-guide-close]')) this.closeGuide();
    });
    layer.querySelector<HTMLElement>('[data-wb-guide-go]')?.focus({ preventScroll: true });
  }

  private closeGuide(): void {
    this.guideLayer?.remove();
    this.guideLayer = null;
  }

  /** 快速切换内置方案（顶部「方案」按钮） */
  openPresets(): void {
    this.closePresets();
    this.closeGuide();
    this.closeCardMenu(false);
    const layer = createDiv({ cls: 'bzhm-wb-presets-layer' });
    setHtml(layer, `
      <div class="bzhm-wb-presets-scrim" data-wb-presets-close></div>
      <div class="bzhm-wb-presets" role="dialog" aria-modal="true" aria-labelledby="bzhm-wb-presets-title">
        <header class="bzhm-wb-presets-hd">
          <b class="bzhm-wb-presets-title" id="bzhm-wb-presets-title">${escapeHtml('切换布局方案')}</b>
          <button type="button" class="bzhm-wb-x" data-wb-presets-close><span class="bzhm-wb-sr-only">关闭</span>×</button>
        </header>
        <div class="bzhm-wb-presets-body"><div class="bzhm-wb-pgrid">${this.presetCardsHtml(this.activePresetId())}</div></div>
      </div>`);
    this.doc.body.appendChild(layer);
    this.presetsLayer = layer;
    layer.addEventListener('click', (e) => {
      const t2 = e.target as HTMLElement;
      if (t2.closest('[data-wb-presets-close]')) { this.closePresets(); return; }
      const start = t2.closest<HTMLElement>('[data-wb-start]');
      if (!start) return;
      this.closePresets();
      this.pickPreset(start.dataset.wbStart || '');
    });
  }

  /**
   * 方案弹层里点中一套方案：当前已有布置时先二次确认，确认后才替换；
   * 与当前完全一致时什么都不做。首次引导 / 空工作台没有可丢的排列，直接套用。
   */
  private pickPreset(presetId: string): void {
    const preset = layoutPreset(presetId);
    if (!preset) return;
    const next = applyPreset(this.cfg, presetId);
    if (next === this.cfg || itemsEqual(this.cfg.items, next.items)) return;
    const apply = (): void => {
      const live = applyPreset(this.cfg, presetId);
      if (live !== this.cfg && !itemsEqual(this.cfg.items, live.items)) this.commit(live);
    };
    if (!this.cfg.onboarded || !this.cfg.items.length || !this.bridge.confirmReplace) {
      apply();
      return;
    }
    this.bridge.confirmReplace({
      title: t('替换当前布局？'),
      body: t('「{name}」会用 {n} 个组件替换当前 {m} 个组件的排列，当前排列不会保留。', {
        name: preset.name,
        n: next.items.length,
        m: this.cfg.items.length,
      }),
      cta: t('替换布局'),
      danger: true,
      onConfirm: apply,
    });
  }

  private closePresets(): void {
    this.presetsLayer?.remove();
    this.presetsLayer = null;
  }

  /** 安装 / 解锁引导：全局捕获，卡片、组件库预览、放大弹层里点都能弹窗 */
  private onGuideDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const retry = target.closest<HTMLElement>('[data-wb-retry]');
    if (retry) {
      // 读取失败重试：重新拉一遍五域快照，数据回来时订阅回调会重挂卡片
      e.preventDefault();
      e.stopPropagation();
      void this.bridge.service.refresh();
      return;
    }
    const plug = target.closest<HTMLElement>('[data-wb-plug]');
    if (plug) {
      const domain = plug.dataset.wbPlug as Domain | undefined;
      if (domain) {
        e.preventDefault();
        e.stopPropagation();
        this.openGuide(domain, parseCompanionState(plug.dataset.wbPlugState));
      }
      return;
    }
    const need = target.closest<HTMLElement>('[data-wb-need]');
    if (need) {
      const domain = need.dataset.wbNeed as Domain | undefined;
      if (domain) {
        e.preventDefault();
        e.stopPropagation();
        this.openGuide(domain, parseCompanionState(need.dataset.wbNeedState));
      }
      return;
    }
    const lock = target.closest<HTMLElement>('[data-wb-lock]');
    if (lock) {
      const req = lock.dataset.wbLock as PaidDomain | undefined;
      if (req) {
        e.preventDefault();
        e.stopPropagation();
        if (this.bridge.openInstallGuide) this.openGuide(req, 'locked');
        else this.bridge.service.toast?.(`${LOCK_PLUGIN_NAME[req]} 高级版或赞助人码可解锁`);
      }
    }
  }

  private onDocKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    if (this.guideLayer) { e.preventDefault(); e.stopPropagation(); this.closeGuide(); return; }
    if (this.presetsLayer) { e.preventDefault(); e.stopPropagation(); this.closePresets(); return; }
    if (this.menuEl) { e.preventDefault(); this.closeCardMenu(); return; }
    if (this.settingsLayer) { e.preventDefault(); e.stopPropagation(); this.closeWidgetSettings(); return; }
    if (this.pickerLayer) { e.preventDefault(); e.stopPropagation(); this.closePicker(); return; }
    if (this.expandLayer) { e.preventDefault(); this.closeExpand(); }
  }
}
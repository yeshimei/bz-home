import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Platform } from 'obsidian';
import { Panel, readPanelTab, writePanelTab, resolvePanelNarrow, type PanelApi } from '../src/panel';
import type { PageId } from '../src/workbench/types';
import { WorkbenchService } from '../src/workbench/service';
import { defaultWorkbench } from '../src/workbench/model';
import { unlockedEntitlement } from '../src/workbench/entitlement';
import type { WorkbenchBridge } from '../src/workbench/view';
import { t } from '../src/i18n';

function entry(id: string, name: string, over: Record<string, unknown> = {}) {
  return {
    id,
    owner: 'user',
    name,
    desc: '',
    target: { kind: 'entry', entryId: id },
    ...over,
  } as never;
}

function api(over: Partial<PanelApi> = {}): PanelApi {
  return {
    entries: () => [entry('bz-reader', '读书', { icon: 'book', color: '#C9A46B' })],
    run: vi.fn(),
    ...over,
  };
}

const NOW = Date.now();
const todayKey = (() => {
  const d = new Date(NOW);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

function mount(over: Partial<PanelApi> = {}) {
  const panel = new Panel(api(over));
  const root = panel.ensure();
  document.body.appendChild(root);
  return { panel, root };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  Platform.isMobile = false;
});

describe('面板骨架与入口列', () => {
  it('建根幂等，入口行带名字、计数与图标', () => {
    const { panel, root } = mount();
    expect(panel.ensure()).toBe(root);
    expect(root.querySelectorAll('.bzhm-erow')).toHaveLength(1);
    expect(root.querySelector('[data-count="entries"]')?.textContent).toBe('01');
    expect(root.querySelector('.bzhm-enm')?.textContent).toBe('读书');
    expect(root.querySelector('.bzhm-eic svg')).not.toBeNull();
    expect(root.querySelector('.bzhm-panel')?.getAttribute('data-head')).toBe('plate');
  });

  it('未知入口用 Lucide 槽位补图标；徽章、灰化、动点都落到行上', () => {
    const e = entry('user:1', '我的', { icon: 'star' });
    const { root } = mount({
      entries: () => [e],
      badge: () => '未安装',
      badgeKind: () => 'warn',
      badgeAction: () => '去安装',
      dim: () => true,
      hot: () => true,
    });
    const row = root.querySelector('.bzhm-erow') as HTMLElement;
    expect(row.classList.contains('bzhm-erow--dim')).toBe(true);
    expect(row.querySelector('.bzhm-dot')?.classList.contains('bzhm-dot--on')).toBe(true);
    expect(row.querySelector('.bzhm-ect-badge')?.textContent).toBe('未安装');
    expect(row.querySelector('.bzhm-ect-act')?.textContent).toBe('去安装');
    expect(row.querySelector('.bzhm-ect')?.classList.contains('bzhm-ect--warn')).toBe(true);
    expect(row.querySelector('.bzhm-eic [data-lucide]')?.getAttribute('data-icon')).toBe('star');
  });

  it('空列表显示添加入口，点按钮把面板交给 add', () => {
    const add = vi.fn();
    const { root } = mount({ entries: () => [], add });
    expect(root.querySelector('.bzhm-empty-t')?.textContent).toBe(t('还没有入口'));
    (root.querySelector('[data-add]') as HTMLElement).click();
    expect(add).toHaveBeenCalledWith(root.querySelector('.bzhm-panel'));
  });

  it('点行运行入口，Enter / 空格同样能开', () => {
    const run = vi.fn();
    const { root } = mount({ run });
    const row = root.querySelector('.bzhm-erow') as HTMLElement;
    row.click();
    expect(run).toHaveBeenCalledTimes(1);
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('入口减少时旧行被删掉，顺序跟 entries 走', () => {
    const a = entry('a', 'A');
    const b = entry('b', 'B');
    let list = [a, b];
    const panel = new Panel(api({ entries: () => list }));
    const root = panel.ensure();
    document.body.appendChild(root);
    expect(Array.from(root.querySelectorAll('.bzhm-enm')).map((x) => x.textContent)).toEqual(['A', 'B']);
    list = [b];
    panel.renderEntries();
    expect(Array.from(root.querySelectorAll('.bzhm-enm')).map((x) => x.textContent)).toEqual(['B']);
    expect(root.querySelector('[data-count="entries"]')?.textContent).toBe('01');
  });

  it('头部四个动作各走各的出口', () => {
    const duplicate = vi.fn();
    const close = vi.fn();
    const settings = vi.fn();
    const { root } = mount({ duplicate, close, settings });
    (root.querySelector('[data-home-copy]') as HTMLElement).click();
    (root.querySelector('[data-home-close]') as HTMLElement).click();
    (root.querySelector('[data-settings-open]') as HTMLElement).click();
    expect(duplicate).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(settings).toHaveBeenCalledWith(root.querySelector('.bzhm-panel'));
  });
});

describe('更新提示', () => {
  it('没有新版本时整条隐藏', () => {
    const { root } = mount();
    expect((root.querySelector('[data-upd]') as HTMLElement).hidden).toBe(true);
  });

  it('有新版本显示版本号，三个按钮回调', () => {
    const updateAction = vi.fn();
    const { panel, root } = mount({
      update: () => ({ latest: '1.2.0', current: '1.1.0' }),
      updateAction,
    });
    panel.renderUpdate();
    const box = root.querySelector('[data-upd]') as HTMLElement;
    expect(box.hidden).toBe(false);
    expect(box.textContent).toContain('有新版本 v1.2.0');
    expect(box.textContent).toContain('当前 v1.1.0');
    (box.querySelector('[data-upd-market]') as HTMLElement).click();
    (box.querySelector('[data-upd-github]') as HTMLElement).click();
    (box.querySelector('[data-upd-ignore]') as HTMLElement).click();
    expect(updateAction.mock.calls).toEqual([['market'], ['github'], ['ignore']]);
  });
});

describe('时间线', () => {
  it('空态 + 汇入中分别显示', () => {
    const { panel, root } = mount({ timeline: () => [], timelinePending: () => false });
    expect(root.querySelector('.bzhm-tl-empty')?.textContent).toContain(t('还没有动作'));
    expect(root.querySelector('[data-tl-cnt]')?.textContent).toBe(t('全部 0 件'));

    const pending = mount({ timeline: () => [], timelinePending: () => true });
    pending.panel.renderTimeline();
    expect(pending.root.querySelector('.bzhm-tl-empty')?.textContent).toContain(t('正在汇入…'));
    expect(pending.root.querySelector('[data-tl-cnt]')?.textContent).toBe(t('汇入中'));
    expect(pending.root.querySelector('[data-meta-t]')?.textContent).toBe(t('正在汇入中'));
  });

  it('有动作时按天分组、写首末时刻、日晷落点', () => {
    const { panel, root } = mount({
      timeline: () => [
        { day: '今天', time: '09:00', name: '读书', title: '读了一会', sub: 'abc', at: NOW - 1000 },
        { day: '今天', time: '10:30', name: '复习', title: '复习了 3 条', at: NOW },
      ],
    });
    panel.renderTimeline();
    expect(root.querySelectorAll('.bzhm-tl-item')).toHaveLength(2);
    expect(root.querySelector('.bzhm-tl-day')?.textContent).toContain('今天');
    expect(root.querySelector('.bzhm-tl-span')?.textContent).toBe('09:00–10:30');
    const dial = root.querySelector('[data-tl-dial]') as HTMLElement;
    expect(dial.hidden).toBe(false);
    expect(root.querySelectorAll('.bzhm-tl-dot')).toHaveLength(2);
  });

  it('没有 timeline 时回退到最近打开记录', () => {
    const recent = [
      { entry: entry('a', '甲'), time: '昨天' },
      { entry: entry('b', '乙', { hideDesc: true }), time: '昨天' },
    ];
    const { panel, root } = mount({ timeline: undefined, recent: () => recent });
    panel.renderTimeline();
    expect(root.querySelectorAll('.bzhm-tl-item')).toHaveLength(2);
    const subs = Array.from(root.querySelectorAll('.bzhm-tl-sub')).map((x) => x.textContent);
    expect(subs).toEqual([t('最近动作'), t('最近动作')]);
    expect(root.querySelector('.bzhm-tl-span')).toBeNull();
  });

  it('点周历筛到那一天，再点一次取消；筛选日没有记录给对应空态', () => {
    const { panel, root } = mount({
      timeline: () => [{ day: '今天', time: '09:00', name: '读书', title: '读了一会', at: NOW }],
      headStyle: () => 'week',
    });
    panel.renderHead();
    panel.renderTimeline();
    const today = root.querySelector(`.bzhm-wk[data-day="${todayKey}"]`) as HTMLElement;
    expect(today).not.toBeNull();
    today.click();
    expect(today.classList.contains('bzhm-wk--sel')).toBe(true);
    expect(today.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelectorAll('.bzhm-tl-item')).toHaveLength(1);
    expect(root.querySelector('[data-tl-cnt]')?.textContent).toContain('1 件');

    today.click();
    expect(today.classList.contains('bzhm-wk--sel')).toBe(false);
    expect(root.querySelectorAll('.bzhm-tl-item')).toHaveLength(1);
  });

  it('筛选到没动作的日期显示「这一天没有记录」', () => {
    const old = new Date(2020, 0, 1, 9).getTime();
    const { panel, root } = mount({
      timeline: () => [{ day: '很早', time: '09:00', name: '读书', title: '读', at: old }],
    });
    panel.renderTimeline();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const key = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    (root.querySelector(`.bzhm-wk[data-day="${key}"]`) as HTMLElement).click();
    expect(root.querySelector('.bzhm-tl-empty')?.textContent).toBe(t('这一天没有记录'));
  });

  it('meta 行：有动静 / 读取失败 / 进度', () => {
    const hot = mount({ timelineHot: () => 3, timeline: () => [] });
    expect(hot.root.querySelector('[data-meta-t]')?.textContent).toBe(t('{n} 个域今天有动静', { n: 3 }));
    expect(hot.root.querySelector('[data-meta-dot]')?.className).toContain('bzhm-live--on');

    const err = mount({ timelineError: () => true, timeline: () => [] });
    expect(err.root.querySelector('[data-meta-t]')?.textContent).toBe(t('时间线读取失败'));
    expect(err.root.querySelector('[data-meta-dot]')?.className).toContain('bzhm-live--err');

    const busy = mount({ timelinePending: () => true, timelineProgress: () => '3/12', timeline: () => [] });
    expect(busy.root.querySelector('[data-meta-t]')?.textContent).toBe(t('正在汇入 {p}', { p: '3/12' }));
  });
});

describe('形态菜单', () => {
  it('打开列出所有形态、当前项选中；点别的形态回调 place', () => {
    const place = vi.fn();
    const { root } = mount({ place });
    const trigger = root.querySelector('[data-form-menu]') as HTMLElement;
    trigger.click();
    const menu = document.querySelector('.bzhm-fmenu') as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.querySelectorAll('.bzhm-fmi')).toHaveLength(11);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const current = menu.querySelector('.bzhm-fmi.on') as HTMLElement;
    expect(current.dataset.menuForm).toBe('float');
    expect(menu.querySelectorAll('.bzhm-fmi.on')).toHaveLength(1);

    (menu.querySelector('[data-menu-form="left"]') as HTMLElement).click();
    expect(place).toHaveBeenCalledWith('left');
    expect(document.querySelector('.bzhm-fmenu')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('再点触发钮收起；Esc、外部点击也收起', () => {
    const { root } = mount();
    const trigger = root.querySelector('[data-form-menu]') as HTMLElement;
    trigger.click();
    trigger.click();
    expect(document.querySelector('.bzhm-fmenu')).toBeNull();

    trigger.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('.bzhm-fmenu')).toBeNull();

    trigger.click();
    document.body.click();
    expect(document.querySelector('.bzhm-fmenu')).toBeNull();
  });

  it('方向键 / Home / End 在形态间移动焦点，点当前形态不调 place', () => {
    const place = vi.fn();
    const { root } = mount({ place });
    const trigger = root.querySelector('[data-form-menu]') as HTMLElement;
    trigger.click();
    const menu = document.querySelector('.bzhm-fmenu') as HTMLElement;
    const items = Array.from(menu.querySelectorAll<HTMLElement>('.bzhm-fmi'));
    expect(document.activeElement).toBe(menu.querySelector('.bzhm-fmi.on'));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    expect(document.activeElement).toBe(items[1]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(document.activeElement).toBe(items[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    expect(document.activeElement).toBe(items[items.length - 1]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    expect(document.activeElement).toBe(items[0]);

    items[0].click();
    expect(place).not.toHaveBeenCalled();
  });

  it('移动端只列 5 种形态', () => {
    Platform.isMobile = true;
    const { root } = mount();
    (root.querySelector('[data-form-menu]') as HTMLElement).click();
    expect(document.querySelectorAll('.bzhm-fmi')).toHaveLength(5);
  });

  it('setHost 同步头像图标与菜单选中；setCopyName 改菜单标题', () => {
    const { panel, root } = mount();
    panel.setCopyName('侧栏');
    (root.querySelector('[data-form-menu]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-fmenu-copy')?.textContent).toBe('侧栏');

    panel.setCopyName('改名');
    expect(document.querySelector('.bzhm-fmenu-copy')?.textContent).toBe('改名');
    panel.setHost('island', '灵动岛');
    expect(root.querySelector('[data-form-glyph] svg')).not.toBeNull();
    expect(document.querySelector('.bzhm-fmenu')).toBeNull();
    (root.querySelector('[data-form-menu]') as HTMLElement).click();
    expect(document.querySelector('[data-menu-form="island"]')?.classList.contains('on')).toBe(true);
    expect(document.querySelector('[data-menu-form="float"]')?.classList.contains('on')).toBe(false);
    panel.closeShapeMenu();
    expect(document.querySelector('.bzhm-fmenu')).toBeNull();
  });

  it('设置页行内入口打开时向上展开', () => {
    const { panel, root } = mount();
    panel.toggleFormMenuAt(root.querySelector('[data-form-menu]') as HTMLElement);
    expect(document.querySelector('.bzhm-fmenu')?.classList.contains('bzhm-fmenu--above')).toBe(true);
  });
});

describe('两栏比例', () => {
  beforeEach(() => localStorage.clear());

  it('默认 0.46，setSplit 夹在 0.2–0.8', () => {
    const { panel, root } = mount();
    expect(panel.getSplit()).toBeCloseTo(0.46, 5);
    expect((root.querySelector('.bzhm-p-body') as HTMLElement).style.getPropertyValue('--bzhm-p-left')).toBe('46.00%');
    panel.setSplit(0.95);
    expect(panel.getSplit()).toBe(0.8);
    panel.setSplit(0.05);
    expect(panel.getSplit()).toBe(0.2);
    panel.setSplit(Number.NaN);
    expect(panel.getSplit()).toBeCloseTo(0.46, 5);
  });

  it('方向键微调 2% 并回写，双击复位', () => {
    const onSplitChange = vi.fn();
    const { panel, root } = mount({ onSplitChange, split: 0.5 });
    const split = root.querySelector('.bzhm-p-split') as HTMLElement;
    split.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(panel.getSplit()).toBeCloseTo(0.52, 5);
    expect(onSplitChange).toHaveBeenLastCalledWith(0.52);
    split.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(panel.getSplit()).toBeCloseTo(0.5, 5);
    expect(split.getAttribute('aria-valuenow')).toBe('50');
    expect(split.getAttribute('aria-valuetext')).toBe(t('入口 {a}% · 时间线 {b}%', { a: 50, b: 50 }));

    panel.setSplit(0.7);
    split.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(panel.getSplit()).toBeCloseTo(0.46, 5);
  });

  it('持久化的比例会被读回，越界值回默认', () => {
    localStorage.setItem('bzhm-host-panel-split', '0.65');
    expect(new Panel(api()).getSplit()).toBeCloseTo(0.65, 5);
    localStorage.setItem('bzhm-host-panel-split', '0.9');
    expect(new Panel(api()).getSplit()).toBeCloseTo(0.46, 5);
  });
});

describe('工作台页签记忆', () => {
  it('默认工作台，读回上次切到的时间线；非法值回落工作台', () => {
    localStorage.removeItem('bzhm-host-panel-tab');
    expect(readPanelTab()).toBe('workspace');
    writePanelTab('timeline');
    expect(localStorage.getItem('bzhm-host-panel-tab')).toBe('timeline');
    expect(readPanelTab()).toBe('timeline');
    localStorage.setItem('bzhm-host-panel-tab', 'bad-page');
    expect(readPanelTab()).toBe('workspace');
    writePanelTab('entries');
    expect(readPanelTab()).toBe('entries');
  });
});

describe('浮窗宽度策略：尽量早显示、晚隐藏，一列一列收放 / 移动端标签切换', () => {
  const three: PageId[] = ['entries', 'timeline', 'workspace'];
  const ew: PageId[] = ['entries', 'workspace'];
  const tw: PageId[] = ['timeline', 'workspace'];

  it('三页：各列最小可用宽之和 720 就并排三栏；再窄先收工作台，不会拖到很宽才显示', () => {
    expect(resolvePanelNarrow(1320, three, false)).toEqual({ tabs: false, narrow: false, pages: three });
    expect(resolvePanelNarrow(900, three, false)).toEqual({ tabs: false, narrow: false, pages: three });
    expect(resolvePanelNarrow(720, three, false)).toEqual({ tabs: false, narrow: false, pages: three });
    expect(resolvePanelNarrow(719, three, false)).toEqual({
      tabs: false, narrow: false, pages: ['entries', 'timeline'],
    });
    expect(resolvePanelNarrow(600, three, false)).toEqual({
      tabs: false, narrow: false, pages: ['entries', 'timeline'],
    });
  });

  it('入口 + 时间线两栏并排门槛 478；再窄才隐藏时间线只留入口并铺满', () => {
    expect(resolvePanelNarrow(478, three, false)).toEqual({
      tabs: false, narrow: false, pages: ['entries', 'timeline'],
    });
    expect(resolvePanelNarrow(477, three, false)).toEqual({
      tabs: false, narrow: false, pages: ['entries'],
    });
    expect(resolvePanelNarrow(320, three, false)).toEqual({
      tabs: false, narrow: false, pages: ['entries'],
    });
    expect(resolvePanelNarrow(800, ['entries', 'timeline'], false)).toEqual({
      tabs: false, narrow: false, pages: ['entries', 'timeline'],
    });
    expect(resolvePanelNarrow(477, ['entries', 'timeline'], false)).toEqual({
      tabs: false, narrow: false, pages: ['entries'],
    });
  });

  it('入口 + 工作台两页：480 就并排，再窄只留入口', () => {
    expect(resolvePanelNarrow(900, ew, false)).toEqual({ tabs: false, narrow: false, pages: ew });
    expect(resolvePanelNarrow(480, ew, false)).toEqual({ tabs: false, narrow: false, pages: ew });
    expect(resolvePanelNarrow(479, ew, false)).toEqual({ tabs: false, narrow: false, pages: ['entries'] });
  });

  it('时间线 + 工作台两页：520 就并排，再窄只留时间线（全宽）', () => {
    expect(resolvePanelNarrow(900, tw, false)).toEqual({ tabs: false, narrow: false, pages: tw });
    expect(resolvePanelNarrow(520, tw, false)).toEqual({ tabs: false, narrow: false, pages: tw });
    expect(resolvePanelNarrow(519, tw, false)).toEqual({ tabs: false, narrow: true, pages: ['timeline'] });
  });

  it('桌面端单页：入口任意宽度都铺满，时间线 / 工作台单页走全宽窄布局', () => {
    for (const w of [1200, 795, 320]) {
      expect(resolvePanelNarrow(w, ['entries'], false)).toEqual({ tabs: false, narrow: false, pages: ['entries'] });
      expect(resolvePanelNarrow(w, ['timeline'], false)).toEqual({ tabs: false, narrow: true, pages: ['timeline'] });
      expect(resolvePanelNarrow(w, ['workspace'], false)).toEqual({ tabs: false, narrow: true, pages: ['workspace'] });
    }
  });

  it('移动端含工作台的多页始终用顶部标签切换，不按宽度走逐级降级', () => {
    expect(resolvePanelNarrow(390, three, true)).toEqual({
      tabs: true, narrow: false, pages: three,
    });
    expect(resolvePanelNarrow(1200, three, true)).toMatchObject({
      tabs: true, pages: three,
    });
    expect(resolvePanelNarrow(390, ew, true)).toEqual({
      tabs: true, narrow: false, pages: ew,
    });
    expect(resolvePanelNarrow(390, ['entries', 'timeline'], true)).toEqual({
      tabs: false, narrow: true, pages: ['entries', 'timeline'],
    });
  });

  it('宽度未测量（0）不切换任何模式，默认保留全部可见页', () => {
    expect(resolvePanelNarrow(0, three, false)).toEqual({
      tabs: false, narrow: false, pages: three,
    });
  });

  it('自定义顺序：放不下时从排在最后的那一栏开始收，不按固定页序', () => {
    const ewt: PageId[] = ['entries', 'workspace', 'timeline'];
    expect(resolvePanelNarrow(720, ewt, false)).toEqual({ tabs: false, narrow: false, pages: ewt });
    expect(resolvePanelNarrow(719, ewt, false)).toEqual({ tabs: false, narrow: false, pages: ['entries', 'workspace'] });
    expect(resolvePanelNarrow(480, ewt, false)).toEqual({ tabs: false, narrow: false, pages: ['entries', 'workspace'] });
    expect(resolvePanelNarrow(479, ewt, false)).toEqual({ tabs: false, narrow: false, pages: ['entries'] });

    const te: PageId[] = ['timeline', 'entries'];
    expect(resolvePanelNarrow(478, te, false)).toEqual({ tabs: false, narrow: false, pages: te });
    expect(resolvePanelNarrow(477, te, false)).toEqual({ tabs: false, narrow: true, pages: ['timeline'] });

    const wt: PageId[] = ['workspace', 'timeline'];
    expect(resolvePanelNarrow(520, wt, false)).toEqual({ tabs: false, narrow: false, pages: wt });
    expect(resolvePanelNarrow(519, wt, false)).toEqual({ tabs: false, narrow: true, pages: ['workspace'] });
  });
});

describe('浮窗页面编排顺序落到实际栏位', () => {
  function mountFloat(order: PageId[], hidden: PageId[] = []) {
    const cfg = defaultWorkbench();
    cfg.pages.float = { order: [...order], hidden: [...hidden] };
    const service = new WorkbenchService({ app: null, entitlement: unlockedEntitlement(), toast: vi.fn() });
    const wb: WorkbenchBridge = { config: () => cfg, service, onChange: vi.fn(), onEditChange: vi.fn() };
    const mounted = mount({ workbench: wb, split: 0.5 });
    return { ...mounted, cfg, service };
  }

  it('三栏按编排顺序从左到右排列，编排变化后重新渲染跟着换', async () => {
    const { panel, root, cfg, service } = mountFloat(['entries', 'workspace', 'timeline']);
    const body = root.querySelector<HTMLElement>('.bzhm-p-body')!;
    const ord = (sel: string) => Number(body.querySelector<HTMLElement>(sel)!.style.order);
    expect(body.dataset.pages).toBe('entries workspace timeline');
    expect(body.dataset.firstCol).toBe('entries');
    expect(body.classList.contains('bzhm-p-body--swap')).toBe(false);
    expect(ord('.bzhm-entries-col')).toBe(0);
    expect(ord('.bzhm-wb-col')).toBe(2);
    expect(ord('.bzhm-p-tl')).toBe(4);

    cfg.pages.float = { order: ['timeline', 'workspace', 'entries'], hidden: [] };
    panel.render();
    expect(body.dataset.pages).toBe('timeline workspace entries');
    expect(body.dataset.firstCol).toBe('timeline');
    expect(ord('.bzhm-p-tl')).toBe(0);
    expect(ord('.bzhm-wb-col')).toBe(2);
    expect(ord('.bzhm-entries-col')).toBe(4);
    await service.load();
  });

  it('时间线排到入口前面：分隔条夹在两者之间，比例文案按左栏（时间线）读', async () => {
    const { root, service } = mountFloat(['timeline', 'entries', 'workspace'], ['workspace']);
    const body = root.querySelector<HTMLElement>('.bzhm-p-body')!;
    const ord = (sel: string) => Number(body.querySelector<HTMLElement>(sel)!.style.order);
    expect(body.dataset.pages).toBe('timeline entries');
    expect(body.classList.contains('bzhm-p-body--swap')).toBe(true);
    expect(body.dataset.firstCol).toBe('timeline');
    expect(ord('.bzhm-p-tl')).toBe(0);
    expect(ord('.bzhm-p-split')).toBe(1);
    expect(ord('.bzhm-entries-col')).toBe(2);
    const split = body.querySelector<HTMLElement>('.bzhm-p-split')!;
    expect(split.getAttribute('aria-valuetext')).toBe(t('时间线 {a}% · 入口 {b}%', { a: 50, b: 50 }));
    await service.load();
  });

  it('默认顺序不镜像，比例文案仍是入口在前', async () => {
    const { root, service } = mountFloat(['entries', 'timeline', 'workspace'], ['workspace']);
    const body = root.querySelector<HTMLElement>('.bzhm-p-body')!;
    expect(body.classList.contains('bzhm-p-body--swap')).toBe(false);
    const split = body.querySelector<HTMLElement>('.bzhm-p-split')!;
    expect(split.getAttribute('aria-valuetext')).toBe(t('入口 {a}% · 时间线 {b}%', { a: 50, b: 50 }));
    await service.load();
  });
});

describe('头行形态与销毁', () => {
  it('无头时动作组搬进入口列，再切回周历搬回头行', () => {
    let style: 'week' | 'plate' | 'none' = 'none';
    const { panel, root } = mount({ headStyle: () => style });
    panel.renderHead();
    const acts = root.querySelector('.bzhm-head-acts') as HTMLElement;
    expect(acts.parentElement?.classList.contains('bzhm-col-acts')).toBe(true);

    style = 'week';
    panel.renderHead();
    expect(acts.parentElement?.classList.contains('bzhm-head')).toBe(true);
    expect(root.querySelector('.bzhm-panel')?.getAttribute('data-head')).toBe('week');
  });

  it('从头行形态切走时清掉周历筛选', () => {
    let style: 'week' | 'plate' | 'none' = 'week';
    const { panel, root } = mount({
      headStyle: () => style,
      timeline: () => [{ day: '今天', time: '09:00', name: '读书', title: '读', at: NOW }],
    });
    panel.renderHead();
    panel.renderTimeline();
    (root.querySelector(`.bzhm-wk[data-day="${todayKey}"]`) as HTMLElement).click();
    expect(root.querySelectorAll('.bzhm-wk--sel')).toHaveLength(1);
    style = 'plate';
    panel.renderHead();
    expect(root.querySelectorAll('.bzhm-wk--sel')).toHaveLength(0);
    expect(root.querySelector('.bzhm-panel')?.getAttribute('data-head')).toBe('plate');
  });

  it('markDirty 不改 DOM，destroy 收掉根并回调宿主', () => {
    const destroy = vi.fn();
    const { panel, root } = mount({ destroy });
    panel.markDirty();
    expect(root.isConnected).toBe(true);
    panel.destroy();
    expect(root.isConnected).toBe(false);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(panel.get()).toBeNull();
  });
});

describe('入口面板空态与边界态', () => {
  it('bz 没装 / 未启用时列顶出现提示条，点按钮走 noticeAction；就绪后收起', () => {
    let notice: { kind: 'missing' | 'disabled'; title: string; desc: string; action: string } | null = {
      kind: 'missing',
      title: t('bz 还没装'),
      desc: t('装好 bz 后，{n} 个功能入口会亮起来', { n: 16 }),
      action: t('安装 bz'),
    };
    const noticeAction = vi.fn();
    const { panel, root } = mount({ notice: () => notice, noticeAction });
    const box = root.querySelector<HTMLElement>('[data-entry-notice]')!;
    expect(box.hidden).toBe(false);
    expect(box.querySelector('.bzhm-notice-main b')?.textContent).toBe('bz 还没装');
    expect(box.querySelector('.bzhm-notice-main span')?.textContent).toContain('16 个功能入口会亮起来');
    (box.querySelector('[data-notice-action]') as HTMLElement).click();
    expect(noticeAction).toHaveBeenCalledTimes(1);

    notice = { kind: 'disabled', title: t('bz 未启用'), desc: t('启用后，{n} 个功能入口就能用', { n: 16 }), action: t('启用 bz') };
    panel.renderEntries();
    expect(box.hidden).toBe(false);
    expect(box.dataset.kind).toBe('disabled');
    expect(box.querySelector('[data-notice-action]')?.textContent).toBe('启用 bz');

    notice = null;
    panel.renderEntries();
    expect(box.hidden).toBe(true);
    expect(box.textContent).toBe('');
  });

  it('入口全被副本隐藏时给「入口都被收起来了」，可一键恢复显示或添加入口', () => {
    let hidden = true;
    const resetEntries = vi.fn(() => { hidden = false; });
    const add = vi.fn();
    const { panel, root } = mount({
      entries: () => (hidden ? [] : [entry('bz-reader', '读书')]),
      entriesTotal: () => 19,
      resetEntries,
      add,
    });
    const empty = root.querySelector<HTMLElement>('.bzhm-empty--hidden')!;
    expect(empty).toBeTruthy();
    expect(empty.querySelector('.bzhm-empty-t')?.textContent).toBe('入口都被收起来了');
    expect(empty.querySelector('.bzhm-empty-s')?.textContent).toBe('这个副本隐藏了全部 19 个入口');
    const reset = empty.querySelector<HTMLElement>('[data-reset-entries]')!;
    expect(reset.textContent).toBe('恢复显示 19 个入口');
    reset.click();
    expect(resetEntries).toHaveBeenCalledTimes(1);

    const gridIcon = root.querySelector('.bzhm-empty--hidden .bzhm-empty-ic svg');
    expect(gridIcon).toBeTruthy();

    panel.renderEntries();
    expect(root.querySelector('.bzhm-empty--hidden')).toBeNull();
    expect(root.querySelectorAll('.bzhm-erow')).toHaveLength(1);

    hidden = true;
    panel.renderEntries();
    (root.querySelector('.bzhm-empty--hidden [data-add]') as HTMLElement).click();
    expect(add).toHaveBeenCalledWith(root.querySelector('.bzhm-panel'));
  });

  it('真正一个入口都没有（总数为 0）时仍显示「还没有入口」', () => {
    const { root } = mount({ entries: () => [], entriesTotal: () => 0 });
    expect(root.querySelector('.bzhm-empty--hidden')).toBeNull();
    expect(root.querySelector('.bzhm-empty-t')?.textContent).toBe(t('还没有入口'));
    expect(root.querySelector('[data-reset-entries]')).toBeNull();
  });

  it('启用过渡：行尾换「启用中…」并防连点，结束后恢复原徽章', () => {
    let busy = false;
    const run = vi.fn();
    const { panel, root } = mount({
      run,
      busy: () => busy,
      badge: () => '未启用',
      badgeKind: () => 'off',
      badgeAction: () => '点击启用 →',
    });
    const row = root.querySelector<HTMLElement>('.bzhm-erow')!;
    expect(row.querySelector('.bzhm-ect-badge')?.textContent).toBe('未启用');

    busy = true;
    panel.renderEntries();
    expect(row.classList.contains('bzhm-erow--busy')).toBe(true);
    expect(row.getAttribute('aria-busy')).toBe('true');
    expect(row.querySelector('.bzhm-ect-busy')?.textContent).toBe('启用中…');
    expect(row.querySelector('.bzhm-ect-badge')).toBeNull();
    row.click();
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(run).not.toHaveBeenCalled();

    busy = false;
    panel.renderEntries();
    expect(row.classList.contains('bzhm-erow--busy')).toBe(false);
    expect(row.hasAttribute('aria-busy')).toBe(false);
    expect(row.querySelector('.bzhm-ect-badge')?.textContent).toBe('未启用');
    row.click();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('失效的自定义入口：徽章标「已失效」、悬停「点击修复 →」，行带 dead 状态类', () => {
    const e = entry('user:1', '周报模板', { owner: 'user' });
    const { root } = mount({
      entries: () => [e],
      badge: () => '已失效',
      badgeKind: () => 'dead',
      badgeAction: () => '点击修复 →',
    });
    const row = root.querySelector<HTMLElement>('.bzhm-erow')!;
    expect(row.querySelector('.bzhm-ect-badge')?.textContent).toBe('已失效');
    expect(row.querySelector('.bzhm-ect-act')?.textContent).toBe('点击修复 →');
    expect(row.querySelector('.bzhm-ect')?.classList.contains('bzhm-ect--dead')).toBe(true);
  });
});

describe('工作台宿主重建', () => {
  it('骨架重建后工作台视图重新挂到新 host，不留空壳（移动端切布局不空白）', async () => {
    const cfg = defaultWorkbench();
    const service = new WorkbenchService({ app: null, entitlement: unlockedEntitlement(), toast: vi.fn() });
    const wb: WorkbenchBridge = {
      config: () => cfg,
      service,
      onChange: vi.fn(),
      onEditChange: vi.fn(),
    };
    const panel = new Panel(api({ workbench: wb }));
    const root = panel.ensure();
    document.body.appendChild(root);
    panel.setHost('tab', '标签页');
    panel.render();
    const firstHost = root.querySelector<HTMLElement>('.bzhm-wb-host')!;
    expect(firstHost.querySelectorAll('.bzhm-wb-card').length).toBeGreaterThan(0);

    // 模拟移动端工作区重建：旧根脱离文档后再 ensure 会新建整副骨架与新的 .bzhm-wb-host
    root.remove();
    const rebuilt = panel.ensure();
    document.body.appendChild(rebuilt);
    expect(rebuilt).not.toBe(root);
    const nextHost = rebuilt.querySelector<HTMLElement>('.bzhm-wb-host')!;
    expect(nextHost).not.toBe(firstHost);
    expect(firstHost.querySelectorAll('.bzhm-wb-card')).toHaveLength(0);
    expect(nextHost.querySelector('.bzhm-wb')).not.toBeNull();
    expect(nextHost.querySelectorAll('.bzhm-wb-card').length).toBeGreaterThan(0);
    await service.load();
  });
});
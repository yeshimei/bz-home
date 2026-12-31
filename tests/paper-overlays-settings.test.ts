import { afterEach, describe, expect, it, vi } from 'vitest';
import { __setIconIds, __notices } from 'obsidian';
import { PaperOverlay } from '../src/paper-overlays';
import { t } from '../src/i18n';
import { LAYOUT_PRESETS, defaultWorkbench } from '../src/workbench/model';
import type { WorkbenchConfig } from '../src/workbench/types';

__setIconIds(['lucide-box', 'lucide-star', 'lucide-layout', 'lucide-pen']);

function entry(id: string, name: string, over: Record<string, unknown> = {}) {
  return { id, name, owner: 'bz', color: '#C9A46B', desc: '', target: { kind: 'entry', entryId: id }, ...over } as never;
}

function runtime(id: string, name: string) {
  const data = { id, name, icon: '', color: undefined, kind: 'float', lastOpenedAt: 0 };
  return {
    data,
    panel: {
      get: () => null,
      setCopyName: vi.fn(),
      toggleFormMenuAt: vi.fn(),
      closeShapeMenu: vi.fn(),
    },
    host: { kind: 'float', isShown: () => true, collapseIsland: vi.fn() },
  };
}

function file(path: string, mtime: number) {
  return { path, stat: { mtime } };
}

function noteOf(path: string) {
  return { path, name: path.split('/').pop(), ext: 'md', kind: 'note' };
}

interface EnvOpts {
  entries?: unknown[];
  search?: Array<{ entry: Record<string, unknown> }>;
  byPath?: Record<string, Record<string, unknown> | null>;
  files?: Array<{ path: string; stat: { mtime: number } }>;
  states?: Record<string, 'missing' | 'disabled' | 'ready'>;
}

function env(opts: EnvOpts = {}) {
  const entries = opts.entries || [
    entry('bz-reader', '读书', { icon: 'book', owner: 'companion' }),
    entry('bz-review', '复习', { icon: 'repeat', owner: 'companion' }),
    entry('user:1', '我的笔记', { owner: 'user', color: '#123456', desc: '一条副题' }),
  ];
  const copies = new Map<string, ReturnType<typeof runtime>>([
    ['main', runtime('main', '主面板')],
    ['s1', runtime('s1', '侧栏副本')],
  ]);
  const plugin = {
    copies,
    mainCopyId: 'main',
    activeId: 'main',
    registry: { all: () => entries },
    orderedEntries: () => entries,
    entriesFor: () => entries.slice(0, 2),
    isCopyEntryHidden: vi.fn(() => false),
    setCopyEntryHidden: vi.fn(),
    copySplit: () => 0.5,
    resetSplit: vi.fn(),
    copyName: (id: string) => copies.get(id)?.data.name || '',
    defaultForm: 'float',
    hoverExpand: true,
    restoreFloat: false,
    headStyle: 'plate',
    motionPref: 'full',
    density: 'normal',
    langPref: 'auto',
    sizePreset: '840',
    islandEnabled: true,
    islandPrivacy: false,
    islandStyle: 'capsule',
    recordTimeline: true,
    timelineDays: 7,
    manifest: { version: '1.2.3' },
    getData: () => ({ confirmScripts: true }),
    updateInfo: () => ({ latest: '', checking: false, checkedAt: 0, failed: false }),
    qqGroupNumber: () => '123456',
    vaultIndex: {
      search: vi.fn(() => opts.search || []),
      byPath: vi.fn((p: string) => (opts.byPath || {})[p] || (opts.byPath ? null : noteOf(p))),
    },
    addEntryFromForm: vi.fn(() => true),
    renderAll: vi.fn(),
    runEntry: vi.fn(async () => {}),
    bzEntryStatus: vi.fn((e: { id: string }) => opts.states?.[e.id] ?? null),
    setEntryOrder: vi.fn(),
    isCustomEntry: (id: string) => id.startsWith('user:'),
    getEntry: (id: string) => (entries as Array<{ id: string }>).find((e) => e.id === id),
    removeCustomEntry: vi.fn(),
    setDefaultForm: vi.fn(),
    setHeadStyle: vi.fn(),
    setMotion: vi.fn(),
    setSizePreset: vi.fn(),
    setLangPref: vi.fn(),
    setHoverExpand: vi.fn(),
    setRestoreFloat: vi.fn(),
    setConfirmScripts: vi.fn(),
    setDensity: vi.fn(),
    setRecordTimeline: vi.fn(),
    setTimelineDays: vi.fn(),
    timelineRecords: () => [
      { name: '读书', title: '读了一会', sub: '', at: Date.now(), day: '今天', time: '09:00' },
      { name: '复习', title: '复习 3 条', sub: '', day: '昨天', time: '20:00' },
    ],
    clearTimeline: vi.fn(),
    createCopy: vi.fn(() => runtime('s2', '新副本')),
    duplicateCopy: vi.fn(),
    resetCopyBounds: vi.fn(),
    deleteCopy: vi.fn(),
    setMainCopy: vi.fn(() => true),
    closeCopy: vi.fn(),
    revealCopy: vi.fn(),
    copyLayout: vi.fn(() => ({ copies: [] })),
    importCopyLayout: vi.fn(() => ({ added: 1, updated: 0 })),
    checkForUpdates: vi.fn(async () => {}),
    getCopyData: (id: string) => copies.get(id)?.data,
    renameCopy: vi.fn(() => ''),
    setCopyIcon: vi.fn(),
    setCopyColor: vi.fn(),
    setCopyKind: vi.fn(),
    setCopyFloatSize: vi.fn(),
    setCopySplit: vi.fn(),
    surface: {
      providerStates: () => [
        {
          provider: { id: 'bz-reader', name: '读书', version: '1.0', icon: 'book', accent: '#C9A46B', order: 10, sub: '在读书' },
          settings: null,
          values: {},
          allowed: true,
          pending: false,
          cards: 0,
        },
        {
          provider: { id: 'foo', name: '第三方', version: '2.0', icon: 'star', accent: '#6E56CF', order: 400, sub: '外部' },
          settings: {
            groups: [
              {
                id: 'basic',
                label: '基础',
                items: [
                  { id: 'notify', kind: 'switch', label: '通知', sub: '' },
                  { id: 'mode', kind: 'segment', label: '模式', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
                ],
              },
            ],
          },
          values: { 'basic.notify': true, 'basic.mode': 'a' },
          allowed: true,
          pending: false,
          cards: 2,
        },
      ],
      snapshot: () => ({ active: null }),
      reannounce: vi.fn(),
    },
    setProviderAllowed: vi.fn(),
    setProviderSetting: vi.fn(async () => ({ ok: true })),
    setIslandEnabled: vi.fn(),
    setIslandPrivacy: vi.fn(),
    setIslandStyle: vi.fn(),
    setIslandDwell: vi.fn(),
  };
  const app = {
    vault: {
      getFiles: () => opts.files || [file('a.md', 2), file('b.md', 1)],
      adapter: { exists: vi.fn(async () => false), write: vi.fn(async () => {}) },
    },
    commands: {
      listCommands: () => [{ id: 'x:run', name: 'Run Thing' }],
    },
  };
  return { app, plugin, entries, copies };
}

function mountAdd(opts: EnvOpts = {}) {
  const { app, plugin } = env(opts);
  const overlay = new PaperOverlay(app as never, plugin as never, 'main');
  overlay.openAdd();
  return { overlay, app, plugin };
}

function mountSettings(tab: string, opts: EnvOpts = {}) {
  const base = env(opts);
  const overlay = new PaperOverlay(base.app as never, base.plugin as never, 'main');
  overlay.openSettings(tab);
  return { overlay, ...base };
}

function layer(): HTMLElement | null {
  return document.querySelector('[data-bzhm-mdl]');
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
  __notices.length = 0;
});

describe('添加入口', () => {
  it('空查询列最近文件，写已添加数量与 chips', () => {
    const { app, plugin } = env();
    const overlay = new PaperOverlay(app as never, plugin as never, 'main');
    overlay.openAdd();
    expect(layer()?.getAttribute('data-bzhm-mdl')).toBe('add');
    expect(document.querySelector('[data-add-search]')).not.toBeNull();
    expect(document.querySelectorAll('[data-add-key]')).toHaveLength(2);
    expect(document.querySelector('[data-added-count]')?.textContent).toBe('2');
    expect(document.querySelectorAll('.bzhm-add-chip')).toHaveLength(2);
    overlay.close();
  });

  it('输入链接给出置顶候选，添加后落库并标记', () => {
    vi.useFakeTimers();
    const { overlay, plugin } = mountAdd();
    const search = document.querySelector('[data-add-search]') as HTMLInputElement;
    search.value = 'https://example.com/x';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(140);
    const custom = document.querySelector('[data-add-key="custom"]') as HTMLElement;
    expect(custom).not.toBeNull();
    expect(custom.textContent).toContain('example.com');

    (custom.querySelector('[data-add-action]') as HTMLElement).click();
    expect(plugin.addEntryFromForm).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'link',
      url: 'https://example.com/x',
    }));
    expect(plugin.renderAll).toHaveBeenCalled();
    expect(custom.classList.contains('bzhm-is-added')).toBe(true);
    vi.advanceTimersByTime(200);
    overlay.close();
  });

  it('输入命令名给出命令组，添加带命令 id', () => {
    vi.useFakeTimers();
    const { overlay, plugin } = mountAdd();
    const search = document.querySelector('[data-add-search]') as HTMLInputElement;
    search.value = 'run';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(140);
    const row = document.querySelector('[data-add-key="command:x:run"]') as HTMLElement;
    expect(row).not.toBeNull();
    (row.querySelector('[data-add-action]') as HTMLElement).click();
    expect(plugin.addEntryFromForm).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'command',
      path: 'x:run',
    }));
    vi.advanceTimersByTime(200);
    overlay.close();
  });

  it('库内文件按类型分组，路径候选能加进来', () => {
    vi.useFakeTimers();
    const note = { path: 'note/a.md', name: 'a.md', ext: 'md', kind: 'note' };
    const { overlay, plugin } = mountAdd({ search: [{ entry: note }], byPath: { 'note/a.md': note } });
    const search = document.querySelector('[data-add-search]') as HTMLInputElement;
    search.value = 'note';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(140);
    const row = document.querySelector('[data-add-key="file:note/a.md"]') as HTMLElement;
    expect(row).not.toBeNull();
    expect(document.querySelector('[data-add-group="note"]')).not.toBeNull();
    (row.querySelector('[data-add-action]') as HTMLElement).click();
    expect(plugin.addEntryFromForm).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'note',
      path: 'note/a.md',
    }));
    vi.advanceTimersByTime(200);
    overlay.close();
  });

  it('已经加过的目标不再列出', () => {
    vi.useFakeTimers();
    const note = { path: 'note/a.md', name: 'a.md', ext: 'md', kind: 'note' };
    const existing = entry('user:9', '已加', { target: { kind: 'note', path: 'note/a.md' } });
    const { overlay } = mountAdd({
      search: [{ entry: note }],
      byPath: { 'note/a.md': note },
      entries: [existing],
    });
    const search = document.querySelector('[data-add-search]') as HTMLInputElement;
    search.value = 'note';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(140);
    expect(document.querySelector('[data-add-key="file:note/a.md"]')).toBeNull();
    overlay.close();
  });

  it('结果超过 50 条提示继续输入，滚到底再放一批', () => {
    vi.useFakeTimers();
    const hits = Array.from({ length: 55 }, (_, i) => ({
      entry: { path: `n${i}.md`, name: `n${i}.md`, ext: 'md', kind: 'note' },
    }));
    const { overlay } = mountAdd({ search: hits, byPath: {} });
    const search = document.querySelector('[data-add-search]') as HTMLInputElement;
    search.value = 'n';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(140);
    expect(document.querySelector('.bzhm-add-truncated')).not.toBeNull();
    expect(document.querySelectorAll('[data-add-key]')).toHaveLength(20);

    const box = document.querySelector('.bzhm-add-results') as HTMLElement;
    Object.defineProperty(box, 'scrollHeight', { value: 1000, configurable: true });
    Object.defineProperty(box, 'clientHeight', { value: 300, configurable: true });
    box.scrollTop = 700;
    box.dispatchEvent(new Event('scroll', { bubbles: true }));
    expect(document.querySelectorAll('[data-add-key]')).toHaveLength(40);
    overlay.close();
  });

  it('「管理」跳到入口设置，「完成」关闭；关闭后回到添加页', () => {
    const { overlay } = mountAdd();
    (document.querySelector('[data-open-settings]') as HTMLElement).click();
    expect(layer()?.getAttribute('data-bzhm-mdl')).toBe('settings');
    expect(document.querySelector('[data-set-tab="entries"]')?.classList.contains('bzhm-is-on')).toBe(true);

    (document.querySelector('[data-mdl-close]') as HTMLElement).click();
    expect(layer()?.getAttribute('data-bzhm-mdl')).toBe('add');

    (document.querySelector('[data-mdl-close]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-mdl-layer')).toBeNull();
    overlay.dispose();
  });

  it('带路径打开时预填搜索框', () => {
    const note = { path: 'x/y.md', name: 'y.md', ext: 'md', kind: 'note' };
    const { app, plugin } = env({ byPath: { 'x/y.md': note } });
    const overlay = new PaperOverlay(app as never, plugin as never, 'main');
    overlay.openAddForPath('x/y.md');
    expect((document.querySelector('[data-add-search]') as HTMLInputElement).value).toBe('x/y.md');
    expect(document.querySelector('[data-add-key="file:x/y.md"]')).not.toBeNull();
    overlay.close();
  });
});

describe('设置 · 常规', () => {
  it('七个分页与计数齐全，壳层无底栏、无改动即时生效胶囊', () => {
    const { overlay } = mountSettings('general');
    const tabs = Array.from(document.querySelectorAll('[data-set-tab]')).map((x) => (x as HTMLElement).dataset.setTab);
    expect(tabs).toEqual(['general', 'island', 'entries', 'copies', 'timeline', 'workbench', 'about']);
    expect(document.querySelector('[data-set-tab="general"]')?.classList.contains('bzhm-is-on')).toBe(true);
    const counts = Object.fromEntries(tabs.map((id) => [
      id,
      document.querySelector(`[data-set-tab="${id}"] .bzhm-set-count`)?.textContent || '',
    ]));
    expect(counts).toEqual({
      general: '10',
      island: '4',
      entries: '3',
      copies: '2',
      timeline: '3',
      workbench: '0',
      about: '',
    });
    expect(document.querySelector('.bzhm-set-seal')?.textContent).toBe('bz');
    expect(document.querySelector('.bzhm-set-head .bzhm-set-kicker')?.textContent).toBe('BZ HOME');
    expect(document.querySelector('.bzhm-mdl-foot')).toBeNull();
    expect(document.querySelector('[data-set-footnote]')?.classList.contains('bzhm-sr-only')).toBe(true);
    expect(document.querySelector('[data-set-seg="form"][data-value="float"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-set-seg="head"][data-value="plate"]')?.getAttribute('aria-pressed')).toBe('true');
    expect((document.querySelector('[data-set-toggle="hover-expand"]') as HTMLInputElement).checked).toBe(true);
    expect(document.querySelector('[data-split-reset]')?.textContent).toBe(t('复位'));
    expect(document.querySelectorAll('.bzhm-set-card--pad')).toHaveLength(5);
    overlay.close();
  });

  it('分段与开关分别调插件 setter', () => {
    const { overlay, plugin } = mountSettings('general');
    (document.querySelector('[data-set-seg="form"][data-value="bottom"]') as HTMLElement).click();
    expect(plugin.setDefaultForm).toHaveBeenCalledWith('bottom');
    (document.querySelector('[data-set-seg="head"][data-value="week"]') as HTMLElement).click();
    expect(plugin.setHeadStyle).toHaveBeenCalledWith('week');
    (document.querySelector('[data-set-seg="motion"][data-value="lite"]') as HTMLElement).click();
    expect(plugin.setMotion).toHaveBeenCalledWith('lite');
    (document.querySelector('[data-set-seg="size"][data-value="720"]') as HTMLElement).click();
    expect(plugin.setSizePreset).toHaveBeenCalledWith('720');
    (document.querySelector('[data-set-seg="lang"][data-value="en"]') as HTMLElement).click();
    expect(plugin.setLangPref).toHaveBeenCalledWith('en');

    const toggle = document.querySelector('[data-set-toggle="hover-expand"]') as HTMLInputElement;
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setHoverExpand).toHaveBeenCalledWith(false);

    const restore = document.querySelector('[data-set-toggle="restore-float"]') as HTMLInputElement;
    restore.checked = true;
    restore.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setRestoreFloat).toHaveBeenCalledWith(true);

    const confirm = document.querySelector('[data-set-toggle="script-confirm"]') as HTMLInputElement;
    confirm.checked = false;
    confirm.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setConfirmScripts).toHaveBeenCalledWith(false);

    const density = document.querySelector('[data-set-toggle="density"]') as HTMLInputElement;
    density.checked = true;
    density.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setDensity).toHaveBeenCalledWith('comfort');

    (document.querySelector('[data-split-reset]') as HTMLElement).click();
    expect(plugin.resetSplit).toHaveBeenCalledWith('main');
    overlay.close();
  });

  it('切换分组只换右栏，导航选中态跟随', () => {
    const { overlay } = mountSettings('general');
    (document.querySelector('[data-set-tab="timeline"]') as HTMLElement).click();
    expect(document.querySelector('[data-set-tab="timeline"]')?.classList.contains('bzhm-is-on')).toBe(true);
    expect(document.querySelector('.bzhm-set-pane h4')?.textContent).toBe(t('时间线'));
    overlay.close();
  });
});

describe('设置 · 入口', () => {
  it('列出全部入口与 BZ 专区，自定义行可编辑', () => {
    const { overlay } = mountSettings('entries');
    expect(document.querySelectorAll('.bzhm-set-entry')).toHaveLength(3);
    expect(document.querySelectorAll('.bzhm-bz-chip')).toHaveLength(2);
    const custom = document.querySelector('[data-entry-id="user:1"]') as HTMLElement;
    expect(custom.dataset.custom).toBe('1');
    expect(custom.tabIndex).toBe(0);

    custom.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(document.querySelector('[data-bzhm-mdl="entry-edit"]')).not.toBeNull();
    (document.querySelector('[data-ee-cancel]') as HTMLElement).click();
    overlay.close();
  });

  it('右键自定义行开菜单；删除走确认', () => {
    const { overlay, plugin } = mountSettings('entries');
    const custom = document.querySelector('[data-entry-id="user:1"]') as HTMLElement;
    custom.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 20, clientY: 20 }));
    expect(document.querySelector('.bzhm-menu--entry')).not.toBeNull();
    (document.querySelector('[data-entry-menu="delete"]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="entry-delete"]')).not.toBeNull();
    (document.querySelector('[data-ee-confirm-ok]') as HTMLElement).click();
    expect(plugin.removeCustomEntry).toHaveBeenCalledWith('user:1');
    overlay.close();
  });

  it('入口开关与 BZ 胶囊切换显隐', () => {
    const { overlay, plugin } = mountSettings('entries');
    const toggle = document.querySelector('[data-set-toggle="entry:bz-review"]') as HTMLInputElement;
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setCopyEntryHidden).toHaveBeenCalledWith('main', 'bz-review', true);
    expect(plugin.renderAll).toHaveBeenCalled();

    (document.querySelector('[data-bz-chip="bz-reader"]') as HTMLElement).click();
    expect(plugin.setCopyEntryHidden).toHaveBeenCalledWith('main', 'bz-reader', true);
    overlay.close();
  });

  it('拖抓手改顺序，松手才落盘', () => {
    const { overlay, plugin } = mountSettings('entries');
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-set-entry'));
    const grip = rows[0].querySelector('.bzhm-set-grip') as HTMLElement;
    grip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
    document.elementFromPoint = vi.fn(() => rows[2]);
    document.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 0, clientY: 0 }));
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    expect(plugin.setEntryOrder).toHaveBeenCalledTimes(1);
    const ids = (plugin.setEntryOrder as ReturnType<typeof vi.fn>).mock.calls[0][0] as string[];
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe('bz-review');
    expect(ids[ids.length - 1]).toBe('bz-reader');
    overlay.close();
  });

  it('未安装 / 未启用的 BZ 入口在设置里有虚线态与汇总说明，点胶囊与行都走启用或安装引导', () => {
    const { overlay, plugin } = mountSettings('entries', {
      states: { 'bz-reader': 'missing', 'bz-review': 'disabled' },
    });
    const chip = document.querySelector('[data-bz-chip="bz-reader"]') as HTMLElement;
    expect(chip.classList.contains('is-missing')).toBe(true);
    expect(chip.querySelector('.bzhm-bz-st')?.textContent).toBe(t('未安装'));
    expect(document.querySelector('[data-bz-chip="bz-review"] .bzhm-bz-st')?.textContent).toBe(t('未启用'));
    const row = document.querySelector('[data-entry-id="bz-reader"]') as HTMLElement;
    expect(row.textContent).toContain(t('未安装'));
    expect(row.classList.contains('is-missing')).toBe(true);
    const sum = document.querySelector('[data-bz-summary]')?.textContent || '';
    expect(sum).toContain('未安装 1');
    expect(sum).toContain('未启用 1');
    expect(sum).not.toContain('已就绪');
    expect(document.querySelector('[data-bz-hint]')).toBeNull();

    // 已安装但未启用：点胶囊直接启用并打开，不再切换显隐
    (document.querySelector('[data-bz-chip="bz-review"]') as HTMLElement).click();
    expect(plugin.runEntry).toHaveBeenCalledWith(expect.objectContaining({ id: 'bz-review' }), 'main');
    expect(plugin.setCopyEntryHidden).not.toHaveBeenCalled();
    expect(layer()).toBeNull();

    const again = mountSettings('entries', { states: { 'bz-reader': 'missing' } });
    (document.querySelector('[data-bz-chip="bz-reader"]') as HTMLElement).click();
    expect(again.plugin.runEntry).toHaveBeenCalledWith(expect.objectContaining({ id: 'bz-reader' }), 'main');
    again.overlay.close();

    const rowCheck = mountSettings('entries', { states: { 'bz-reader': 'missing' } });
    (document.querySelector('[data-entry-id="bz-reader"]') as HTMLElement).click();
    expect(rowCheck.plugin.runEntry).toHaveBeenCalledWith(expect.objectContaining({ id: 'bz-reader' }), 'main');
    rowCheck.overlay.close();
    overlay.close();
  });

  it('BZ 专区全就绪时汇总写「全部就绪」；只缺未启用时用对应文案', () => {
    const { overlay } = mountSettings('entries');
    expect(document.querySelector('[data-bz-summary]')?.textContent).toBe('全部就绪');
    expect(document.querySelector('[data-bz-hint]')).toBeNull();
    overlay.close();

    const onlyDisabled = mountSettings('entries', { states: { 'bz-review': 'disabled' } });
    expect(document.querySelector('[data-bz-summary]')?.textContent).toContain('已就绪 1');
    expect(document.querySelector('[data-bz-summary]')?.textContent).toContain('未启用 1');
    expect(document.querySelector('[data-bz-hint]')).toBeNull();
    onlyDisabled.overlay.close();
  });

  it('失效自定义入口：弹修复窗，删掉入口与重新指定都走通', () => {
    const { overlay, plugin } = mountSettings('entries');
    overlay.openDeadEntryDialog('user:1');
    const dlg = document.querySelector('[data-bzhm-mdl="entry-repair"]') as HTMLElement;
    expect(dlg).toBeTruthy();
    expect(dlg.textContent).toContain('我的笔记');
    (dlg.querySelector('[data-ee-repair-del]') as HTMLElement).click();
    expect(plugin.removeCustomEntry).toHaveBeenCalledWith('user:1');
    expect(document.querySelector('[data-bzhm-mdl="entry-repair"]')).toBeNull();

    overlay.openDeadEntryDialog('user:1');
    (document.querySelector('[data-ee-repair-retarget]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="entry-repair"]')).toBeNull();
    expect(document.querySelector('[data-bzhm-mdl="entry-edit"]')).toBeTruthy();
    overlay.close();
  });

  it('添加入口按钮从设置返回添加页', () => {
    const { overlay } = mountSettings('entries');
    (document.querySelector('[data-add-open]') as HTMLElement).click();
    expect(layer()?.getAttribute('data-bzhm-mdl')).toBe('add');
    overlay.close();
  });
});

describe('设置 · 副本', () => {
  it('列出副本、主副本带标记，开关与设为主面板可用', () => {
    const { overlay, plugin } = mountSettings('copies');
    expect(document.querySelectorAll('[data-copy-row]')).toHaveLength(2);
    expect(document.querySelector('[data-copy-row="main"]')?.classList.contains('is-main')).toBe(true);
    expect(document.querySelector('[data-copy-row="main"] .bzhm-set-copy-badge')?.textContent).toBe(t('主'));
    expect(document.querySelector('[data-copy-main="main"]')).toBeNull();

    (document.querySelector('[data-copy-toggle="s1"]') as HTMLElement).click();
    expect(plugin.closeCopy).toHaveBeenCalledWith('s1');

    (document.querySelector('[data-copy-main="s1"]') as HTMLElement).click();
    expect(plugin.setMainCopy).toHaveBeenCalledWith('s1');
    overlay.close();
  });

  it('更多菜单：复位 / 复制 / 删除（二次确认）', () => {
    const { overlay, plugin } = mountSettings('copies');
    (document.querySelector('[data-copy-more="s1"]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-menu--copy')).not.toBeNull();
    (document.querySelector('[data-copy-menu="reset"]') as HTMLElement).click();
    expect(plugin.resetCopyBounds).toHaveBeenCalledWith('s1');

    (document.querySelector('[data-copy-more="s1"]') as HTMLElement).click();
    (document.querySelector('[data-copy-menu="duplicate"]') as HTMLElement).click();
    expect(plugin.duplicateCopy).toHaveBeenCalledWith('s1');

    (document.querySelector('[data-copy-more="s1"]') as HTMLElement).click();
    (document.querySelector('[data-copy-menu="delete"]') as HTMLElement).click();
    const actions = document.querySelectorAll('.bzhm-ee-confirm-actions button');
    (actions[1] as HTMLElement).click();
    expect(plugin.deleteCopy).toHaveBeenCalledWith('s1');
    overlay.close();
  });

  it('新建副本、双击名字开副本设置', () => {
    const { overlay, plugin } = mountSettings('copies');
    (document.querySelector('[data-copy-new]') as HTMLElement).click();
    expect(plugin.createCopy).toHaveBeenCalled();

    (document.querySelector('[data-copy-name="main"]') as HTMLElement).dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true }),
    );
    expect(document.querySelector('[data-bzhm-mdl="copy-edit"]')).not.toBeNull();
    (document.querySelector('[data-copy-edit-cancel]') as HTMLElement).click();
    overlay.close();
  });

  it('导出布局写进库根，导入非法 JSON 给提示', async () => {
    const { overlay, plugin, app } = mountSettings('copies');
    (document.querySelector('[data-copy-export]') as HTMLElement).click();
    await vi.waitFor(() => expect(app.vault.adapter.write).toHaveBeenCalled());
    expect(plugin.copyLayout).toHaveBeenCalled();
    expect(__notices[0].message).toContain('已导出');

    const input = document.querySelector('[data-copy-import-file]') as HTMLInputElement;
    const bad = new File(['not json'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [bad], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(__notices.some((n) => n.message === t('JSON 文件格式不对'))).toBe(true));
    overlay.close();
  });
});

describe('设置 · 时间线', () => {
  it('范围与开关写回插件', () => {
    const { overlay, plugin } = mountSettings('timeline');
    (document.querySelector('[data-set-seg="days"][data-value="30"]') as HTMLElement).click();
    expect(plugin.setTimelineDays).toHaveBeenCalledWith(30);
    const record = document.querySelector('[data-set-toggle="record-timeline"]') as HTMLInputElement;
    record.checked = false;
    record.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setRecordTimeline).toHaveBeenCalledWith(false);
    overlay.close();
  });

  it('导出 JSON 生成下载并提示条数', () => {
    const create = vi.fn(() => 'blob:x');
    const revoke = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: create, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { overlay } = mountSettings('timeline');
    (document.querySelector('[data-timeline-export]') as HTMLElement).click();
    expect(create).toHaveBeenCalledTimes(1);
    expect(__notices[0].message).toBe(t('已导出 {n} 条时间线记录', { n: 2 }));
    overlay.close();
  });

  it('清空记录先二次确认', () => {
    const { overlay, plugin } = mountSettings('timeline');
    (document.querySelector('[data-timeline-clear]') as HTMLElement).click();
    const actions = document.querySelectorAll('.bzhm-ee-confirm-actions button');
    expect(actions).toHaveLength(2);
    (actions[1] as HTMLElement).click();
    expect(plugin.clearTimeline).toHaveBeenCalledTimes(1);
    overlay.close();
  });
});

describe('设置 · 关于', () => {
  it('点更新日志开独立弹窗（不嵌进设置），可切版本、外链与关闭', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { overlay } = mountSettings('about');
    expect(document.querySelector('[data-changelog-open]')).not.toBeNull();
    (document.querySelector('[data-changelog-open]') as HTMLElement).click();
    const chgn = document.querySelector('.bzhm-chgn-layer') as HTMLElement;
    expect(chgn).not.toBeNull();
    expect(chgn.classList.contains('bzhm-mdl-layer')).toBe(true);
    expect(chgn.querySelector('.bzhm-chgn-card[role="dialog"]')).not.toBeNull();
    // 更新日志不在设置层右侧 pane 里
    expect(document.querySelector('.bzhm-set-pane [data-chgn-index]')).toBeNull();
    const versions = chgn.querySelectorAll('[data-chgn-index]');
    (versions[1] as HTMLElement).click();
    expect(chgn.querySelectorAll('[data-chgn-index]')[1].classList.contains('is-on')).toBe(true);

    (chgn.querySelector('[data-ext="github"]') as HTMLElement).click();
    expect(open).toHaveBeenCalled();

    (chgn.querySelector('[data-chgn-close]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-chgn-layer')).toBeNull();
    // 设置层还在关于主页
    expect(document.querySelector('[data-changelog-open]')).not.toBeNull();

    (document.querySelector('[data-abt-go="support"]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-sup-layer')).not.toBeNull();
    expect(document.querySelector('[data-role="supsponsor"]')).not.toBeNull();
    (document.querySelector('[data-role="supdone"]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-sup-layer')).toBeNull();
    overlay.close();
  });

  it('日志弹窗里的「支持作者」关掉弹窗并打开支持作者弹窗', () => {
    const { overlay } = mountSettings('about');
    (document.querySelector('[data-changelog-open]') as HTMLElement).click();
    (document.querySelector('[data-chgn-support]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-chgn-layer')).toBeNull();
    expect(document.querySelector('.bzhm-sup-layer')).not.toBeNull();
    expect(document.querySelector('[data-role="supsponsor"]')).not.toBeNull();
    (document.querySelector('[data-role="supdone"]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-sup-layer')).toBeNull();
    overlay.close();
  });
});

describe('设置 · 灵动岛', () => {
  it('总开关、打码、应用清单与筛选', () => {
    const { overlay, plugin } = mountSettings('island');
    expect(document.querySelector('[data-island-app="bz-reader"]')).not.toBeNull();
    expect(document.querySelector('[data-island-app="foo"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-island-filter]')).toHaveLength(3);

    const master = document.querySelector('[data-set-toggle="island-enabled"]') as HTMLInputElement;
    master.checked = false;
    master.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setIslandEnabled).toHaveBeenCalledWith(false);

    const privacy = document.querySelector('[data-set-toggle="island-privacy"]') as HTMLInputElement;
    privacy.checked = true;
    privacy.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setIslandPrivacy).toHaveBeenCalledWith(true);

    (document.querySelector('[data-island-filter="third"]') as HTMLElement).click();
    expect(document.querySelector('[data-island-app="bz-reader"]')).toBeNull();
    expect(document.querySelector('[data-island-app="foo"]')).not.toBeNull();
    overlay.close();
  });

  it('进应用内页：设置项按 schema 铺开，改动交给 provider', async () => {
    const { overlay, plugin } = mountSettings('island');
    (document.querySelector('[data-island-app="foo"]') as HTMLElement).click();
    expect(document.querySelector('[data-island-back]')).not.toBeNull();
    const toggle = document.querySelector('[data-set-toggle="settings:foo:basic.notify"]') as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
    expect(plugin.setProviderSetting).toHaveBeenCalledWith('foo', 'basic.notify', false);

    (document.querySelector('[data-set-seg="settings:foo:basic.mode"][data-value="b"]') as HTMLElement).click();
    expect(plugin.setProviderSetting).toHaveBeenCalledWith('foo', 'basic.mode', 'b');

    await vi.waitFor(() => expect(document.querySelector('[data-island-back]')).not.toBeNull());
    (document.querySelector('[data-island-back]') as HTMLElement).click();
    expect(document.querySelector('[data-island-app="foo"]')).not.toBeNull();
    overlay.close();
  });

  it('撤销授权要二次确认，确认后写回授权', () => {
    const { overlay, plugin } = mountSettings('island');
    (document.querySelector('[data-island-app="foo"]') as HTMLElement).click();
    (document.querySelector('[data-island-revoke]') as HTMLElement).click();
    expect(document.querySelector('[data-island-revoke-confirm]')).not.toBeNull();
    (document.querySelector('[data-island-revoke-confirm]') as HTMLElement).click();
    expect(plugin.setProviderAllowed).toHaveBeenCalledWith('foo', false);
    overlay.close();
  });

  it('重新握手会重新广播', () => {
    const { overlay, plugin } = mountSettings('island');
    (document.querySelector('[data-island-app="foo"]') as HTMLElement).click();
    (document.querySelector('[data-island-rehandshake]') as HTMLElement).click();
    expect(plugin.surface.reannounce).toHaveBeenCalled();
    overlay.close();
  });
});

describe('设置 · 工作台 · 默认布局', () => {
  function mountWorkbench(cfg = defaultWorkbench()) {
    const base = env();
    let cur = cfg;
    const onChange = vi.fn((next: WorkbenchConfig) => { cur = next; });
    (base.copies.get('main') as unknown as Record<string, unknown>).wbBridge = {
      config: () => cur,
      onChange,
    };
    const overlay = new PaperOverlay(base.app as never, base.plugin as never, 'main');
    overlay.openSettings('workbench');
    return { overlay, onChange, getCfg: () => cur, ...base };
  }

  function confirmCard(): HTMLElement | null {
    const layers = document.querySelectorAll<HTMLElement>('.bzhm-mdl-layer');
    return layers.length > 1 ? layers[layers.length - 1].querySelector<HTMLElement>('.bzhm-host-confirm-modal') : null;
  }

  it('两栏比例文案跟随浮窗编排：时间线排在入口前面时按时间线在左显示', () => {
    const base = env();
    const cfg = defaultWorkbench();
    cfg.pages.float = { order: ['timeline', 'entries', 'workspace'], hidden: [] };
    (base.copies.get('main') as unknown as Record<string, unknown>).wbBridge = { config: () => cfg, onChange: vi.fn() };
    const overlay = new PaperOverlay(base.app as never, base.plugin as never, 'main');
    overlay.openSettings('general');
    const row = Array.from(layer()!.querySelectorAll<HTMLElement>('.bzhm-set-l'))
      .find((el) => el.querySelector('b')?.textContent === t('两栏比例'));
    expect(row?.querySelector('span')?.textContent).toBe(t('时间线 {a}% · 入口 {b}%', { a: 50, b: 50 }));
    overlay.close();
  });

  it('9 套默认方案以图标徽章卡列出，当前匹配的那套高亮；左侧工作台计数取当前组件数', () => {
    const { overlay } = mountWorkbench();
    expect(layer()!.querySelector('[data-set-tab="workbench"] .bzhm-set-count')?.textContent)
      .toBe(String(defaultWorkbench().items.length));
    expect(layer()!.querySelector('.bzhm-set-pane-head h4')?.textContent).toBe(t('工作台'));
    const pills = Array.from(layer()!.querySelectorAll<HTMLElement>('.bzhm-wb-preset'));
    expect(pills.length).toBe(LAYOUT_PRESETS.length);
    expect(pills.map((r) => r.getAttribute('data-wb-preset'))).toEqual(LAYOUT_PRESETS.map((p) => p.id));
    pills.forEach((card, i) => {
      expect(card.classList.contains('bzhm-wb-pcard')).toBe(true);
      expect(card.querySelector('.bzhm-wb-thumb')).toBeNull();
      expect(card.querySelector('.bzhm-wb-pic svg')).toBeTruthy();
      expect(card.querySelector('.bzhm-wb-pname')?.textContent).toBe(LAYOUT_PRESETS[i].name);
      expect(card.querySelector('.bzhm-wb-pdesc')?.textContent).toBe(LAYOUT_PRESETS[i].desc);
      expect(card.querySelectorAll('.bzhm-wb-ptag').length).toBeGreaterThan(0);
      expect(card.textContent).toContain(t('{n} 张', { n: LAYOUT_PRESETS[i].items.length }));
      if (!card.classList.contains('is-on')) {
        expect(card.querySelector('.bzhm-wb-pnum')?.textContent).toBe(String(i + 1).padStart(2, '0'));
      }
    });
    const active = pills.filter((r) => r.classList.contains('is-on'));
    expect(active.length).toBe(1);
    expect(active[0].getAttribute('data-wb-preset')).toBe('classic');
    expect(active[0].querySelector('.bzhm-wb-pcur')?.textContent).toBe(t('当前'));
    expect(layer()!.querySelector('.bzhm-set-group h5 .bzhm-set-cnt')?.textContent).toContain('经典');
    overlay.close();
  });

  it('点其它默认布局先弹二次确认；取消不改，确认后才替换组件且不动页面编排 / 组件设置', () => {
    const cfg = defaultWorkbench();
    cfg.widgetSettings = { 'home-clock': { seconds: false } };
    const { overlay, onChange, getCfg } = mountWorkbench(cfg);
    const btn = layer()!.querySelector<HTMLButtonElement>('[data-wb-preset="bz-tools"]')!;
    btn.click();
    expect(onChange).not.toHaveBeenCalled();
    const card = confirmCard();
    expect(card).toBeTruthy();
    // 取消：原配置不动、确认层关闭
    card!.querySelectorAll<HTMLButtonElement>('.bzhm-ee-confirm-actions button')[0]!.click();
    expect(onChange).not.toHaveBeenCalled();
    expect(confirmCard()).toBeNull();

    // 再点并确认
    layer()!.querySelector<HTMLButtonElement>('[data-wb-preset="bz-tools"]')!.click();
    const card2 = confirmCard();
    expect(card2).toBeTruthy();
    const buttons = card2!.querySelectorAll<HTMLButtonElement>('.bzhm-ee-confirm-actions button');
    buttons[buttons.length - 1]!.click();
    expect(onChange).toHaveBeenCalledTimes(1);
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    expect(next.items.map((x) => x.id)).toEqual(LAYOUT_PRESETS.find((p) => p.id === 'bz-tools')!.items.map((x) => x.id));
    expect(next.pages).toEqual(cfg.pages);
    expect(next.single).toEqual(cfg.single);
    expect(next.triggers).toEqual(cfg.triggers);
    expect(next.widgetSettings).toEqual({ 'home-clock': { seconds: false } });
    expect(getCfg().items.map((x) => x.id)).toEqual(next.items.map((x) => x.id));

    const active = Array.from(layer()!.querySelectorAll<HTMLElement>('.bzhm-wb-preset.is-on'));
    expect(active.map((r) => r.getAttribute('data-wb-preset'))).toEqual(['bz-tools']);
    expect(layer()!.querySelectorAll('.bzhm-wb-set-chip').length).toBe(next.items.length);
    overlay.close();
  });

  it('点当前已匹配的默认布局不弹窗也不提交', () => {
    const { overlay, onChange } = mountWorkbench();
    layer()!.querySelector<HTMLButtonElement>('[data-wb-preset="classic"]')!.click();
    expect(confirmCard()).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    overlay.close();
  });

  it('恢复默认组件先确认：取消不动，确认后回到缺省 11 组件', () => {
    const cfg = defaultWorkbench();
    cfg.items = cfg.items.slice(0, 2);
    const { overlay, onChange } = mountWorkbench(cfg);
    layer()!.querySelector<HTMLButtonElement>('[data-wb-reset]')!.click();
    expect(onChange).not.toHaveBeenCalled();
    const card = confirmCard();
    expect(card).toBeTruthy();
    const buttons = card!.querySelectorAll<HTMLButtonElement>('.bzhm-ee-confirm-actions button');
    buttons[buttons.length - 1]!.click();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0][0] as WorkbenchConfig).items.length).toBe(defaultWorkbench().items.length);
    overlay.close();
  });

  it('没有 wbBridge 时不渲染工作台面板，也不报错', () => {
    const { overlay } = mountSettings('workbench');
    expect(layer()!.querySelector('.bzhm-wb-set')).toBeNull();
    overlay.close();
  });

  it('形态行分段按钮不复用组件库弹窗的 bzhm-wb-pick 类名（同名会把按钮撑到整窗宽）', () => {
    const { overlay } = mountWorkbench();
    const picks = Array.from(layer()!.querySelectorAll<HTMLElement>('.bzhm-wb-seg button'));
    expect(picks.length).toBeGreaterThan(0);
    picks.forEach((b) => {
      expect(b.classList.contains('bzhm-wb-pick')).toBe(false);
      expect(b.classList.contains('bzhm-wb-seg-pick')).toBe(true);
    });
    overlay.close();
  });
});

describe('设置 · 工作台 · 页面编排可视化', () => {
  function mountWorkbench(cfg = defaultWorkbench()) {
    const base = env();
    let cur = cfg;
    const onChange = vi.fn((next: WorkbenchConfig) => { cur = next; });
    (base.copies.get('main') as unknown as Record<string, unknown>).wbBridge = {
      config: () => cur,
      onChange,
    };
    const overlay = new PaperOverlay(base.app as never, base.plugin as never, 'main');
    overlay.openSettings('workbench');
    return { overlay, onChange, getCfg: () => cur };
  }

  function blockPages(form: string): Array<string | undefined> {
    return Array.from(layer()!.querySelectorAll<HTMLElement>(`[data-wb-pv-body="${form}"] .bzhm-wb-pv-blk`))
      .map((el) => el.dataset.page);
  }

  it('只有浮窗三栏预览；底栏 / 灵动岛改单卡勾选，默认顺序与可见页正确', () => {
    const { overlay } = mountWorkbench();
    expect(blockPages('float')).toEqual(['entries', 'timeline', 'workspace']);
    // 只有浮窗有拖拽预览；底栏与灵动岛收进缩略形态行里的多选
    expect(layer()!.querySelector('[data-wb-pv-body="bottom"]')).toBeNull();
    expect(layer()!.querySelector('[data-wb-pv-body="island"]')).toBeNull();
    const bottomPicks = Array.from(
      layer()!.querySelectorAll<HTMLElement>('[data-wb-multi-row="bottom"] [data-wb-multi-pick="bottom"]'),
    );
    expect(bottomPicks.map((b) => b.dataset.value)).toEqual(['entries', 'timeline']);
    expect(bottomPicks.every((b) => b.classList.contains('is-on'))).toBe(true);
    expect(layer()!.querySelector('[data-wb-multi-row="bottom"]')).toBeTruthy();
    expect(layer()!.querySelector('[data-wb-multi-row="island"]')).toBeTruthy();
    // 浮窗三栏里每个块的微缩内容 / 眼睛都在
    expect(layer()!.querySelectorAll('[data-wb-pv-body="float"] .bzhm-wb-pv-eye').length).toBe(3);
    // 原型删掉了底部顺序 / 计数 / 恢复默认行
    expect(layer()!.querySelector('[data-wb-pv-foot]')).toBeNull();
    expect(layer()!.querySelector('.bzhm-wb-pv-foot')).toBeNull();
    expect(layer()!.querySelector('[data-wb-pv-reset]')).toBeNull();
    overlay.close();
  });

  it('浮窗点眼睛隐藏一栏：预览少一块、托盘出现恢复胶囊；最后一栏时眼睛禁用', () => {
    const { overlay, onChange } = mountWorkbench();
    const eyeTimeline = layer()!.querySelector<HTMLButtonElement>('[data-wb-pv-body="float"] [data-page="timeline"] [data-wb-pv-eye]')!;
    eyeTimeline.click();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(blockPages('float')).toEqual(['entries', 'workspace']);
    const chip = layer()!.querySelector<HTMLButtonElement>('[data-wb-pv-restore="float"][data-page="timeline"]')!;
    expect(chip).toBeTruthy();
    // 再把入口藏掉 → 只剩工作台，眼睛禁用
    layer()!.querySelector<HTMLButtonElement>('[data-wb-pv-body="float"] [data-page="entries"] [data-wb-pv-eye]')!.click();
    expect(blockPages('float')).toEqual(['workspace']);
    expect(layer()!.querySelector<HTMLButtonElement>('[data-wb-pv-body="float"] .bzhm-wb-pv-eye')!.disabled).toBe(true);
    // 点托盘胶囊恢复时间线：按原配置顺序回到入口之后
    layer()!.querySelector<HTMLButtonElement>('[data-wb-pv-restore="float"][data-page="timeline"]')!.click();
    expect(blockPages('float')).toEqual(['timeline', 'workspace']);
    overlay.close();
  });

  it('底栏多选隐藏只影响自身，最后一栏锁住；浮窗隐藏保留', () => {
    const { overlay } = mountWorkbench();
    // 先动浮窗
    layer()!.querySelector<HTMLButtonElement>('[data-wb-pv-body="float"] [data-page="timeline"] [data-wb-pv-eye]')!.click();
    // 底栏入口取消勾选
    layer()!.querySelector<HTMLButtonElement>('[data-wb-multi-row="bottom"] [data-wb-multi-pick="bottom"][data-value="entries"]')!.click();
    expect(layer()!.querySelector('[data-wb-multi-pick="bottom"][data-value="entries"]')?.classList.contains('is-on')).toBe(false);
    expect(blockPages('float')).toEqual(['entries', 'workspace']);
    // 只剩时间线：再点最后一个可见项被禁用，不能清空
    const last = layer()!.querySelector<HTMLButtonElement>('[data-wb-multi-pick="bottom"][data-value="timeline"]')!;
    expect(last.disabled).toBe(true);
    last.click();
    expect(layer()!.querySelector('[data-wb-multi-pick="bottom"][data-value="timeline"]')?.classList.contains('is-on')).toBe(true);
    // 点回入口恢复
    layer()!.querySelector<HTMLButtonElement>('[data-wb-multi-pick="bottom"][data-value="entries"]')!.click();
    expect(layer()!.querySelector('[data-wb-multi-pick="bottom"][data-value="entries"]')?.classList.contains('is-on')).toBe(true);
    expect(layer()!.querySelector('[data-wb-multi-pick="bottom"][data-value="timeline"]')?.classList.contains('is-on')).toBe(true);
    expect(blockPages('float')).toEqual(['entries', 'workspace']);
    // 复位底栏不再存在（底部状态行已删）
    expect(layer()!.querySelector('[data-wb-pv-reset]')).toBeNull();
    overlay.close();
  });

  it('单页形态点选：左栏页换成时间线并高亮；标签页固定只读', () => {
    const { overlay, onChange } = mountWorkbench();
    layer()!.querySelector<HTMLButtonElement>('[data-wb-single-pick="left"][data-value="timeline"]')!.click();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0][0] as WorkbenchConfig).single.left).toBe('timeline');
    const card = layer()!.querySelector<HTMLElement>('[data-wb-single-card="left"]')!;
    expect(card.querySelector('.bzhm-wb-row-lbl')?.textContent).toContain(t('左栏页'));
    expect(card.querySelector('[data-wb-single-pick="left"][data-value="timeline"]')?.classList.contains('is-on')).toBe(true);
    expect(card.querySelector('[data-wb-single-pick="left"][data-value="entries"]')?.classList.contains('is-on')).toBe(false);
    // 左贴边 / 右贴边也有单页三选一
    expect(layer()!.querySelector('[data-wb-single-card="edge-left"]')).toBeTruthy();
    expect(layer()!.querySelector('[data-wb-single-card="edge-right"]')).toBeTruthy();
    // 标签页锁定行存在且没有可点控件
    const lock = layer()!.querySelector<HTMLElement>('[data-wb-tab-lock]')!;
    expect(lock.textContent).toContain('标签页');
    expect(lock.textContent).toContain('固定');
    expect(lock.textContent).toContain('工作台');
    expect(lock.querySelectorAll('button').length).toBe(0);
    overlay.close();
  });

  it('拖拽预览色块：按横向中点插入，松手才回写顺序并保留隐藏页槽位', () => {
    const { overlay, onChange } = mountWorkbench();
    const body = layer()!.querySelector<HTMLElement>('[data-wb-pv-body=\"float\"]')!;
    const blocks = Array.from(body.querySelectorAll<HTMLElement>('.bzhm-wb-pv-blk'));
    const target = blocks[2];
    target.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40, x: 0, y: 0, toJSON() {} });
    const grip = blocks[0].querySelector<HTMLElement>('[data-wb-pv-grip]')!;
    grip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
    document.elementFromPoint = vi.fn(() => target);
    document.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 80, clientY: 10 }));
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0][0] as WorkbenchConfig).pages.float.order).toEqual(['timeline', 'workspace', 'entries']);
    expect(blockPages('float')).toEqual(['timeline', 'workspace', 'entries']);
    overlay.close();
  });

  it('触发形态四选一只保留图标区 / 状态栏 / 页眉图标；点页面切 page，点面板回 float 且保留原 page', () => {
    const { overlay, onChange, getCfg } = mountWorkbench();
    expect(layer()!.querySelectorAll('[data-wb-trig-row]').length).toBe(3);
    expect(layer()!.querySelector('[data-wb-trig-row="ribbon"]')).toBeTruthy();
    expect(layer()!.querySelector('[data-wb-trig-row="statusbar"]')).toBeTruthy();
    expect(layer()!.querySelector('[data-wb-trig-row="header"]')).toBeTruthy();
    // 底栏 / 灵动岛 / 左右贴边不再重复放触发目标，归缩略形态卡
    expect(layer()!.querySelector('[data-wb-trig-row="bottom"]')).toBeNull();
    layer()!.querySelector<HTMLButtonElement>('[data-wb-trig-target="ribbon"][data-value="timeline"]')!.click();
    expect(getCfg().triggers.ribbon).toEqual({ mode: 'page', page: 'timeline' });
    expect(layer()!.querySelector('[data-wb-trig-target="ribbon"][data-value="timeline"]')?.classList.contains('is-on')).toBe(true);
    layer()!.querySelector<HTMLButtonElement>('[data-wb-trig-target="ribbon"][data-value="float"]')!.click();
    expect(getCfg().triggers.ribbon).toEqual({ mode: 'float', page: 'timeline' });
    expect(onChange).toHaveBeenCalledTimes(2);
    overlay.close();
  });
});

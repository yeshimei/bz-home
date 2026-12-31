import { describe, expect, it, vi } from 'vitest';
import {
  domainOfPlugin,
  syncLink,
} from '../src/workbench/links';
import {
  actSync,
  emptySyncSnap,
  loadSync,
} from '../src/workbench/provider-sync';
import { SYNC_WIDGETS } from '../src/workbench/widgets-sync';
import { ALL_WIDGETS, DOMAIN_LABEL } from '../src/workbench/registry';
import { emptyEntitlement, isWidgetLocked } from '../src/workbench/entitlement';
import { WorkbenchService } from '../src/workbench/service';
import {
  RESERVED_ACCENTS,
  RESERVED_PROVIDER_IDS,
  isReservedAccent,
  isThirdParty,
} from '../src/surface/protocol';
import type {
  ProviderDeps,
  SyncSnap,
  WidgetContext,
  WidgetSettings,
  WorkbenchData,
  WorkbenchServices,
  WorkbenchWidgetDef,
} from '../src/workbench/types';

const NOW = Date.UTC(2026, 11, 31, 10, 0, 0);

function appWith(plugins: Record<string, unknown>): { plugins: { plugins: Record<string, unknown> } } {
  return { plugins: { plugins } };
}

function makeDeps(app: unknown, opts: { runCommand?: ReturnType<typeof vi.fn> } = {}): ProviderDeps {
  return {
    app,
    runCommand: opts.runCommand ?? vi.fn(() => true),
    now: () => NOW,
  };
}

const okApi = (over: Record<string, unknown> = {}) => ({
  snapshot: vi.fn(async () => ({ ok: true, data: okData() })),
  ...over,
});

function okData(): Record<string, unknown> {
  return {
    status: 'ok',
    loadedAt: NOW,
    paused: false,
    syncing: true,
    online: true,
    lastSyncAt: NOW - 60_000,
    devices: { total: 3, online: 2, names: ['Device Alpha', 'Device Beta'] },
    conflicts: { count: 1 },
    progress: { done: 3, total: 5 },
    recent: [
      { at: NOW - 60_000, ok: true, files: 12, bytes: 4096 },
      { at: NOW - 120_000, ok: false, files: 3 },
      { at: 'not-a-date', ok: true, files: 9 },
    ],
    storage: { bytes: 204_800, versions: 4, backups: 2 },
    license: { tier: 'pro', status: 'active' },
  };
}

describe('links · bz-sync 探测与域映射', () => {
  it('syncLink：缺插件 / 无 syncApi / syncApi 非对象 → null', () => {
    expect(syncLink(undefined)).toBeNull();
    expect(syncLink(appWith({}))).toBeNull();
    expect(syncLink(appWith({ 'bz-sync': {} }))).toBeNull();
    expect(syncLink(appWith({ 'bz-sync': { syncApi: 'x' } }))).toBeNull();
  });

  it('syncLink：syncApi 为对象时原样返回', () => {
    const api = { snapshot: vi.fn() };
    expect(syncLink(appWith({ 'bz-sync': { syncApi: api } }))).toBe(api);
  });

  it('domainOfPlugin：bz-sync 映射到 sync', () => {
    expect(domainOfPlugin('bz-sync')).toBe('sync');
    expect(domainOfPlugin('bz-bill')).toBe('bill');
    expect(domainOfPlugin('nope')).toBeNull();
  });
});

describe('loadSync 状态分支（安全降级，不抛错）', () => {
  it('插件未安装 → missing', async () => {
    const snap = await loadSync(makeDeps(appWith({})));
    expect(snap.status).toBe('missing');
    expect(snap.message).toBeTruthy();
    expect(snap.recent).toEqual([]);
  });

  it('插件在但没有 syncApi → missing', async () => {
    const snap = await loadSync(makeDeps(appWith({ 'bz-sync': {} })));
    expect(snap.status).toBe('missing');
  });

  it('syncApi 在但版本旧、没有 snapshot → missing', async () => {
    const snap = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: {} } })));
    expect(snap.status).toBe('missing');
  });

  it('snapshot 返回 ok:false → error + message', async () => {
    const api = { snapshot: vi.fn(async () => ({ ok: false, message: 'boom' })) };
    const snap = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: api } })));
    expect(snap.status).toBe('error');
    expect(snap.message).toBe('boom');
  });

  it('snapshot 抛错 → error，不抛出到上层', async () => {
    const api = { snapshot: vi.fn(async () => { throw new Error('disk gone'); }) };
    const snap = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: api } })));
    expect(snap.status).toBe('error');
    expect(snap.message).toBe('disk gone');
  });

  it('读到真实结构 → ok，字段收口映射，坏记录被滤掉', async () => {
    const snap = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: okApi() } })));
    expect(snap.status).toBe('ok');
    expect(snap.paused).toBe(false);
    expect(snap.syncing).toBe(true);
    expect(snap.online).toBe(true);
    expect(snap.lastSyncAt).toBe(NOW - 60_000);
    expect(snap.devices).toMatchObject({ total: 3, online: 2, names: ['Device Alpha', 'Device Beta'] });
    expect(snap.conflicts.count).toBe(1);
    expect(snap.progress).toEqual({ done: 3, total: 5 });
    expect(snap.storage).toEqual({ bytes: 204_800, versions: 4, backups: 2 });
    expect(snap.license).toEqual({ tier: 'pro', status: 'active' });
    expect(snap.recent).toHaveLength(2);
    expect(snap.recent[0]).toMatchObject({ ok: true, files: 12, bytes: 4096 });
    expect(snap.recent[1]).toMatchObject({ ok: false, files: 3 });
  });

  it('data.status 为 empty / missing / error 时按对应状态收口', async () => {
    const empty = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: { snapshot: vi.fn(async () => ({ ok: true, data: { status: 'empty' } })) } } })));
    expect(empty.status).toBe('empty');
    const missing = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: { snapshot: vi.fn(async () => ({ ok: true, data: { status: 'missing' } })) } } })));
    expect(missing.status).toBe('missing');
    const errored = await loadSync(makeDeps(appWith({ 'bz-sync': { syncApi: { snapshot: vi.fn(async () => ({ ok: true, data: { status: 'error', message: 'bad json' } })) } } })));
    expect(errored.status).toBe('error');
    expect(errored.message).toBe('bad json');
  });
});

describe('actSync 动作路由与降级', () => {
  it('open-center / sync-now / resume 走对应 syncApi 方法', async () => {
    const openCenter = vi.fn(async () => ({ ok: true }));
    const syncNow = vi.fn(async () => ({ ok: true, message: 'started' }));
    const resume = vi.fn(async () => ({ ok: true }));
    const api = { openCenter, syncNow, resume };
    const deps = makeDeps(appWith({ 'bz-sync': { syncApi: api } }));
    expect((await actSync(deps, 'open-center')).ok).toBe(true);
    expect(openCenter).toHaveBeenCalledTimes(1);
    expect((await actSync(deps, 'sync-now')).message).toBe('started');
    expect(syncNow).toHaveBeenCalledTimes(1);
    expect((await actSync(deps, 'resume')).ok).toBe(true);
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('resolve-conflict / unpair-device 缺 id 直接失败，不调 api', async () => {
    const resolveConflict = vi.fn();
    const unpairDevice = vi.fn();
    const api = { resolveConflict, unpairDevice };
    const deps = makeDeps(appWith({ 'bz-sync': { syncApi: api } }));
    expect((await actSync(deps, 'resolve-conflict', {})).ok).toBe(false);
    expect((await actSync(deps, 'unpair-device', { id: '  ' })).ok).toBe(false);
    expect(resolveConflict).not.toHaveBeenCalled();
    expect(unpairDevice).not.toHaveBeenCalled();
  });

  it('resolve-conflict 非法或缺失 choice 直接失败，不替用户按合并处理', async () => {
    const resolveConflict = vi.fn(async () => ({ ok: true }));
    const deps = makeDeps(appWith({ 'bz-sync': { syncApi: { resolveConflict } } }));
    expect((await actSync(deps, 'resolve-conflict', { id: 'c1', choice: 'bogus' })).ok).toBe(false);
    expect((await actSync(deps, 'resolve-conflict', { id: 'c1' })).ok).toBe(false);
    expect(resolveConflict).not.toHaveBeenCalled();
  });
  it('resolve-conflict 带 id 调 api 并透传选择', async () => {
    const resolveConflict = vi.fn(async () => ({ ok: true }));
    const api = { resolveConflict };
    const deps = makeDeps(appWith({ 'bz-sync': { syncApi: api } }));
    const res = await actSync(deps, 'resolve-conflict', { id: 'c1', choice: 'merge' });
    expect(res.ok).toBe(true);
    expect(resolveConflict).toHaveBeenCalledWith('c1', 'merge');
  });

  it('插件缺失时专用动作回落命令，命令执行成功即 ok', async () => {
    const runCommand = vi.fn(() => true);
    const deps = makeDeps(appWith({}), { runCommand });
    const res = await actSync(deps, 'open-center');
    expect(res.ok).toBe(true);
    expect(runCommand).toHaveBeenCalledWith('bz-sync:open-center');
  });

  it('未知动作走通用 invoke 门面；门面没有则诚实返回未知动作', async () => {
    const invoke = vi.fn(async () => ({ ok: true, data: { x: 1 } }));
    const api = { invoke };
    const deps = makeDeps(appWith({ 'bz-sync': { syncApi: api } }));
    const res = await actSync(deps, 'some-future-action', { a: 1 });
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({ x: 1 });
    expect(invoke).toHaveBeenCalledWith('some-future-action', { a: 1 });

    const noInvoke = makeDeps(appWith({ 'bz-sync': { syncApi: {} } }));
    expect((await actSync(noInvoke, 'some-future-action')).ok).toBe(false);
  });
});

describe('WorkbenchService · sync 域接入', () => {
  it('load() 把 sync 快照带进 data；其它域缺失不影响 sync', async () => {
    const api = okApi();
    const svc = new WorkbenchService({ app: appWith({ 'bz-sync': { syncApi: api } }) });
    const data = await svc.load();
    expect(data.sync.status).toBe('ok');
    expect(data.sync.conflicts.count).toBe(1);
    expect(api.snapshot).toHaveBeenCalled();
  });

  it("act('sync', ...) 路由到 actSync", async () => {
    const openCenter = vi.fn(async () => ({ ok: true }));
    const svc = new WorkbenchService({
      app: appWith({ 'bz-sync': { syncApi: { openCenter } } }),
    });
    await svc.load();
    const res = await svc.act('sync', 'open-center');
    expect(res.ok).toBe(true);
    expect(openCenter).toHaveBeenCalledTimes(1);
  });
});

/* ---------------- 组件定义与渲染 ---------------- */

interface SyncCtx {
  ctx: WidgetContext;
  svc: WorkbenchServices;
  el: HTMLElement;
}

function makeCtx(snap: SyncSnap, settings: WidgetSettings = {}): SyncCtx {
  const el = document.createElement('div');
  const card = document.createElement('div');
  const act = vi.fn().mockResolvedValue({ ok: true, message: 'ok' });
  const svc: WorkbenchServices = {
    act,
    openEntry: vi.fn(),
    toast: vi.fn(),
    log: vi.fn(),
    refresh: vi.fn(),
    openUrl: vi.fn(),
  };
  const ctx = {
    el,
    card,
    item: { iid: 'w1', id: 'x', w: 4, h: 3 },
    def: {} as WorkbenchWidgetDef,
    data: { sync: snap } as WorkbenchData,
    svc,
    esc: (s: unknown) => String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    interval: () => undefined,
    onCleanup: () => undefined,
    rerender: () => undefined,
    settings,
  } as WidgetContext;
  return { ctx, svc, el };
}

function mount(id: string, snap: SyncSnap): SyncCtx {
  const def = SYNC_WIDGETS.find((d) => d.id === id);
  if (!def) throw new Error(`未找到组件 ${id}`);
  const harness = makeCtx(snap);
  def.mount(harness.ctx);
  return harness;
}

describe('SYNC_WIDGETS 定义', () => {
  it('五张卡都是 sync 域；注册表 enrich 后 requires: sync', () => {
    expect(SYNC_WIDGETS.map((d) => d.id)).toEqual([
      'sync-overview', 'sync-conflicts', 'sync-devices', 'sync-records', 'sync-storage',
    ]);
    for (const def of SYNC_WIDGETS) expect(def.domain).toBe('sync');
    const enriched = ALL_WIDGETS.filter((d) => d.domain === 'sync');
    expect(enriched).toHaveLength(5);
    for (const def of enriched) expect(def.requires).toBe('sync');
  });

  it('注册表收录五张 sync 卡，域标签为「同步」', () => {
    expect(ALL_WIDGETS.filter((d) => d.domain === 'sync')).toHaveLength(5);
    expect(DOMAIN_LABEL.sync).toBe('同步');
  });
});

describe('sync 卡片渲染', () => {
  const okSnap: SyncSnap = { ...emptySyncSnap('ok'), ...okData() } as SyncSnap;

  it('总览卡渲染状态、上次同步与冲突数', () => {
    const { el } = mount('sync-overview', okSnap);
    expect(el.textContent).toContain('同步中');
    expect(el.textContent).toContain('1');
  });

  it('冲突卡：有冲突显示数量，无冲突显示空态', () => {
    const { el: withConflict } = mount('sync-conflicts', okSnap);
    expect(withConflict.textContent).toContain('1');
    const none: SyncSnap = { ...okSnap, conflicts: { count: 0 } };
    const { el: empty } = mount('sync-conflicts', none);
    expect(empty.textContent).toContain('没有待处理冲突');
  });

  it('设备卡渲染在线数与设备名', () => {
    const { el } = mount('sync-devices', okSnap);
    expect(el.textContent).toContain('2');
    expect(el.textContent).toContain('Device Alpha');
  });

  it('记录卡渲染最近记录；空记录显示空态', () => {
    const { el } = mount('sync-records', okSnap);
    expect(el.textContent).toContain('12');
    const empty: SyncSnap = { ...okSnap, recent: [] };
    const h = mount('sync-records', empty);
    expect(h.el.textContent).toContain('暂无同步记录');
  });

  it('占用卡渲染体积、版本与备份', () => {
    const { el } = mount('sync-storage', okSnap);
    expect(el.textContent).toContain('4');
    expect(el.textContent).toContain('2');
  });

  it('missing / error 快照渲染状态盒，不抛错', () => {
    const missing = emptySyncSnap('missing', 'bz sync 未启用');
    const h = mount('sync-overview', missing);
    expect(h.el.querySelector('.bzhm-wb-state')).toBeTruthy();
    const errored = emptySyncSnap('error', '解析出错');
    const h2 = mount('sync-records', errored);
    expect(h2.el.querySelector('.bzhm-wb-state')).toBeTruthy();
  });
});

describe('带锁态', () => {
  it('free 授权态下 sync 域组件上锁，pro 解锁', () => {
    const free = emptyEntitlement();
    const def = ALL_WIDGETS.find((d) => d.id === 'sync-overview')!;
    expect(isWidgetLocked(def, free)).toBe(true);
    const pro = { ...free, sync: 'pro' as const };
    expect(isWidgetLocked(def, pro)).toBe(false);
  });
});

describe('BSP 保留 id 与颜色', () => {
  it('bz-sync 进保留 provider id，#2E7D8C 进保留色', () => {
    expect(RESERVED_PROVIDER_IDS).toContain('bz-sync');
    expect(RESERVED_ACCENTS).toContain('#2E7D8C');
    expect(isThirdParty('bz-sync')).toBe(false);
    expect(isReservedAccent('#2e7d8c')).toBe(true);
    expect(isReservedAccent('#2E7D8C')).toBe(true);
  });
});

describe('sync 卡片监听清理', () => {
  it('卡片重挂时旧点击监听随 cleanup 释放，点击动作只触发一次', () => {
    const snap = { ...emptySyncSnap('ok'), ...okData() } as SyncSnap;
    const harness = makeCtx(snap);
    const cleanups: Array<() => void> = [];
    (harness.ctx as unknown as { onCleanup: (fn: () => void) => void }).onCleanup = (fn) => { cleanups.push(fn); };
    const def = SYNC_WIDGETS.find((d) => d.id === 'sync-overview')!;
    def.mount(harness.ctx);
    expect(cleanups.length).toBeGreaterThan(0);
    for (const fn of cleanups.splice(0)) fn();
    def.mount(harness.ctx);
    harness.el.querySelector<HTMLButtonElement>('[data-act="sync-now"]')!.click();
    expect(harness.svc.act).toHaveBeenCalledTimes(1);
  });
});

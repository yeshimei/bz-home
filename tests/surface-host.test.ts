import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SURFACE_HOST_EVENT,
  SURFACE_HOST_KEY,
  SURFACE_PROVIDER_EVENT,
  SURFACE_REVOKED_EVENT,
  type SurfaceProvider,
} from '../src/surface/protocol';
import { SurfaceHost } from '../src/surface/host';

const PROVIDER: SurfaceProvider = { id: 'plug', name: '插件' };

let enabled = true;
let providerAllowed = true;
const setProviderAllowed = vi.fn((_id: string, ok: boolean) => {
  providerAllowed = ok;
});

interface HostApi {
  hello: (p: SurfaceProvider, h?: unknown) => { ok: boolean };
  post: (m: unknown) => void;
  leave: (id: string) => void;
  ping: () => { ok: boolean };
}

function makeHost(patch: Record<string, unknown> = {}) {
  const app = {
    workspace: { onLayoutReady: (fn: () => void) => fn() },
    commands: { executeCommandById: vi.fn() },
  };
  const host = new SurfaceHost({
    app: app as never,
    settings: {
      enabled: () => enabled,
      style: () => 'capsule',
      dwellMs: () => 6000,
      privacy: () => false,
      isProviderAllowed: () => providerAllowed,
      setProviderAllowed,
    },
    onEffect: vi.fn(),
    onIslandInteract: vi.fn(),
    ...patch,
  });
  return { host, app };
}

function api(host: SurfaceHost): HostApi {
  return (window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY] as HostApi;
}

function cardOf(key: string, patch: Record<string, unknown> = {}) {
  return { v: 1, kind: 'card', id: 'm', from: 'plug', seq: 1, card: { key, status: 'ambient', since: Date.now(), ...patch } };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 10, 0, 0));
  enabled = true;
  providerAllowed = true;
  setProviderAllowed.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY];
  document.body.replaceChildren();
});

describe('SurfaceHost 安装', () => {
  it('挂上全局 API，广播宿主事件，ping 有回应', () => {
    const { host } = makeHost();
    const onHost = vi.fn();
    document.addEventListener(SURFACE_HOST_EVENT, onHost);
    host.install();
    const a = api(host);
    expect(a).toBeTruthy();
    expect(a.ping()).toMatchObject({ ok: true, v: 1 });
    expect(onHost).toHaveBeenCalled();
    document.removeEventListener(SURFACE_HOST_EVENT, onHost);
  });

  it('hello 成功会广播 provider 事件', () => {
    const { host } = makeHost();
    host.install();
    const onProvider = vi.fn();
    document.addEventListener(SURFACE_PROVIDER_EVENT, onProvider);
    const reply = api(host).hello(PROVIDER, {});
    expect(reply.ok).toBe(true);
    expect(onProvider).toHaveBeenCalled();
    document.removeEventListener(SURFACE_PROVIDER_EVENT, onProvider);
  });

  it('post 只收已握手、信封里有合法 from 的消息', () => {
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.post(null);
    a.post({ v: 1, kind: 'card', from: 'nobody', card: { key: 'x' } });
    expect(host.entries()).toHaveLength(0);

    a.hello(PROVIDER, {});
    a.post(cardOf('k'));
    expect(host.entries().map((e) => e.rawKey)).toEqual(['k']);
  });

  it('leave 清掉该 provider 的卡', () => {
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.hello(PROVIDER, {});
    a.post(cardOf('k'));
    a.leave('plug');
    expect(host.entries()).toHaveLength(0);
  });

  it('ping / hello 之外的方法拒绝非法 id', () => {
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.leave('Bad Id');
    a.post({ v: 1, kind: 'card', from: 3, card: {} });
    expect(host.providerStates()).toHaveLength(0);
  });

  it('每 5 秒清一次过期卡，销毁后停止', () => {
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.hello(PROVIDER, {});
    a.post(cardOf('k', { ttl: 100 }));
    vi.advanceTimersByTime(6000);
    expect(host.entries()).toHaveLength(0);
    host.destroy();
    expect((window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY]).toBeUndefined();
  });

  it('销毁后订阅清空、旧 api 不再生效', () => {
    const { host } = makeHost();
    host.install();
    const fn = vi.fn();
    host.subscribe(fn);
    host.destroy();
    host.refresh();
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('SurfaceHost 订阅与快照', () => {
  it('订阅者抛错不影响其他订阅者，退订生效', () => {
    const { host } = makeHost();
    const good = vi.fn();
    const bad = vi.fn(() => {
      throw new Error('炸');
    });
    const offGood = host.subscribe(good);
    host.subscribe(bad);
    expect(() => host.refresh()).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);
    offGood();
    host.refresh();
    expect(good).toHaveBeenCalledTimes(1);
  });

  it('总开关关掉时快照为空', () => {
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k'));
    expect(host.snapshot().count).toBe(1);
    enabled = false;
    expect(host.snapshot()).toEqual({ active: null, queue: [], count: 0, masked: false });
    expect(host.isEnabled()).toBe(false);
  });

  it('总开关关掉时不打扰用户要授权，卡照收', () => {
    enabled = false;
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k'));
    expect(host.pendingProviders()).toHaveLength(0);
    expect(host.entries().map((e) => e.rawKey)).toEqual(['k']);
  });

  it('cardFilter 只改展示副本，不改 provider 原始卡', () => {
    const { host } = makeHost({ cardFilter: (e: { card: { key: string } }) => ({ ...e.card, key: `${e.card.key}-x` }) });
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k'));
    const entry = host.entries()[0];
    expect(entry.card.key).toBe('k-x');
    expect(entry.rawKey).toBe('k');
    expect(host.registry.entries()[0].card.key).toBe('k');
  });
});

describe('SurfaceHost 授权卡', () => {
  it('未授权时先给一张系统授权卡，排在第三方卡前面', () => {
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k'));

    const entries = host.entries();
    expect(entries).toHaveLength(1);
    expect(entries[0].provider.id).toBe('bz-surface');
    expect(entries[0].rawKey).toBe('__consent:plug');
    expect(entries[0].card.status).toBe('due');
    expect(entries[0].card.importance).toBe(1000);
    expect(entries[0].card.sticky).toBe(true);
    expect(entries[0].card.actions?.map((a) => a.id)).toEqual(['__allow', '__deny']);
    expect(host.pendingProviders()).toHaveLength(1);

    const snap = host.snapshot();
    expect(snap.active?.rawKey).toBe('__consent:plug');
  });

  it('点允许：写设置、放行暂存的卡', async () => {
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.hello(PROVIDER, {});
    a.post(cardOf('k'));

    const res = await host.act(host.entries()[0], '__allow');
    expect(res.ok).toBe(true);
    expect(setProviderAllowed).toHaveBeenCalledWith('plug', true);
    expect(host.pendingProviders()).toHaveLength(0);
    expect(host.entries().map((e) => e.rawKey)).toEqual(['k']);
  });

  it('点拒绝：写设置、撤卡、清待办', async () => {
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.hello(PROVIDER, {});
    a.post(cardOf('k'));

    const res = await host.act(host.entries()[0], '__deny');
    expect(res.ok).toBe(true);
    expect(setProviderAllowed).toHaveBeenCalledWith('plug', false);
    expect(host.pendingProviders()).toHaveLength(0);
    expect(host.entries()).toHaveLength(0);
  });

  it('授权卡上不认识的动作被拒', async () => {
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k'));
    expect((await host.act(host.entries()[0], 'whatever')).ok).toBe(false);
  });

  it('授权请求 10 分钟不回应就退回设置页', () => {
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k'));
    expect(host.entries()).toHaveLength(1);
    vi.advanceTimersByTime(10 * 60_000 + 1000);
    expect(host.entries()).toHaveLength(0);
    expect(host.pendingProviders()).toHaveLength(0);
  });

  it('撤销授权后同一次会话里再次申请，授权卡会重新出现而不是被当成超时吞掉', async () => {
    providerAllowed = false;
    const { host } = makeHost();
    host.install();
    const a = api(host);
    a.hello(PROVIDER, {});
    a.post(cardOf('k'));
    await host.act(host.entries()[0], '__allow');
    expect(host.pendingProviders()).toHaveLength(0);
    /* 用户在设置里撤销了授权 */
    providerAllowed = false;
    host.registry.setAllowed('plug', false);
    /* 过了很久（远超 10 分钟申请有效期），插件又推了一张卡 */
    vi.advanceTimersByTime(20 * 60_000);
    a.post(cardOf('k2'));
    expect(host.pendingProviders()).toHaveLength(1);
    expect(host.entries().some((e) => e.rawKey === '__consent:plug')).toBe(true);
  });
});

describe('SurfaceHost 动作与效果', () => {
  function withHandler(result: unknown, reserved = false) {
    const effects: string[] = [];
    const app = { workspace: { onLayoutReady: (fn: () => void) => fn() }, commands: { executeCommandById: vi.fn() } };
    const host = new SurfaceHost({
      app: app as never,
      settings: {
        enabled: () => true,
        style: () => 'capsule',
        dwellMs: () => 6000,
        privacy: () => false,
        isProviderAllowed: () => true,
        setProviderAllowed,
      },
      onEffect: (kind: string) => effects.push(kind),
    });
    host.install();
    const id = reserved ? 'bz-reader' : 'plug';
    api(host).hello({ id, name: 'X' }, { act: async () => result });
    api(host).post({ ...cardOf('k'), from: id });
    return { host, app, effects, id };
  }

  it('动作结果里的 collapse / expand / refresh 转给宿主', async () => {
    const { host, effects, id } = withHandler({ ok: true, effects: [{ kind: 'collapse' }, { kind: 'expand' }, { kind: 'refresh' }] });
    await host.act(host.entries().find((e) => e.provider.id === id)!, 'go');
    expect(effects).toEqual(['collapse', 'expand', 'refresh']);
  });

  it('第三方不能借动作跑命令，bz 自家域可以', async () => {
    const third = withHandler({ ok: true, effects: [{ kind: 'command', command: 'editor:toggle' }] });
    await third.host.act(third.host.entries().find((e) => e.provider.id === 'plug')!, 'go');
    expect(third.app.commands.executeCommandById).not.toHaveBeenCalled();

    const own = withHandler({ ok: true, effects: [{ kind: 'command', command: 'editor:toggle' }] }, true);
    await own.host.act(own.host.entries().find((e) => e.provider.id === 'bz-reader')!, 'go');
    expect(own.app.commands.executeCommandById).toHaveBeenCalledWith('editor:toggle');
  });

  it('命令执行抛错不影响动作本身', async () => {
    const { host, app } = withHandler({ ok: true, effects: [{ kind: 'command', command: 'x' }] }, true);
    app.commands.executeCommandById.mockImplementation(() => {
      throw new Error('没这个命令');
    });
    const res = await host.act(host.entries().find((e) => e.provider.id === 'bz-reader')!, 'go');
    expect(res.ok).toBe(true);
  });

  it('setConfig 透传给 registry', async () => {
    const { host, id } = withHandler({ ok: true });
    const res = await host.setConfig(id, 'g.on', true);
    expect(res.ok).toBe(false);
    expect(res.message).toContain('没有这个设置项');
  });

  it('quiet / 交互会推安静期并通知面板', () => {
    const onIslandInteract = vi.fn();
    const { host } = makeHost({ onIslandInteract });
    host.install();
    api(host).hello(PROVIDER, {});
    api(host).post(cardOf('k', { status: 'due' }));
    host.interacted();
    expect(onIslandInteract).toHaveBeenCalledTimes(1);
    expect(host.snapshot().active?.rawKey).toBe('k');
  });

  it('reannounce / reannounceProvider 会重新广播', () => {
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    const onHost = vi.fn();
    const onProvider = vi.fn();
    document.addEventListener(SURFACE_HOST_EVENT, onHost);
    document.addEventListener(SURFACE_PROVIDER_EVENT, onProvider);
    host.reannounce();
    host.reannounceProvider('plug');
    host.reannounceProvider('nobody');
    expect(onHost).toHaveBeenCalled();
    expect(onProvider).toHaveBeenCalledTimes(1);
    document.removeEventListener(SURFACE_HOST_EVENT, onHost);
    document.removeEventListener(SURFACE_PROVIDER_EVENT, onProvider);
  });

  it('撤销授权会广播 revoked 事件', () => {
    const { host } = makeHost();
    host.install();
    api(host).hello(PROVIDER, {});
    const onRevoked = vi.fn();
    document.addEventListener(SURFACE_REVOKED_EVENT, onRevoked);
    providerAllowed = false;
    host.registry.setAllowed('plug', false);
    expect(onRevoked).toHaveBeenCalled();
    document.removeEventListener(SURFACE_REVOKED_EVENT, onRevoked);
  });
});
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOST_CAPS, type SurfaceCard } from '../src/surface/protocol';
import { SurfaceRegistry, type SurfaceRegistryOptions } from '../src/surface/registry';

let now = 1_000_000;
let allowed = new Set<string>();
let opts: SurfaceRegistryOptions;
let onChange: ReturnType<typeof vi.fn>;
let onConsent: ReturnType<typeof vi.fn>;
let onRevoked: ReturnType<typeof vi.fn>;

function make(): SurfaceRegistry {
  onChange = vi.fn();
  onConsent = vi.fn();
  onRevoked = vi.fn();
  opts = {
    now: () => now,
    isAllowed: (id) => allowed.has(id),
    onChange,
    onConsentNeeded: onConsent,
    onRevoked,
  };
  return new SurfaceRegistry(opts);
}

const provider = { id: 'plug', name: '插件' };

function hello(r: SurfaceRegistry, extra: Record<string, unknown> = {}, handler: unknown = null) {
  return r.hello({ ...provider, ...extra } as never, handler as never);
}

function cardMsg(from: string, card: Record<string, unknown>, v = 1) {
  return { v, kind: 'card', id: 'm', from, seq: 1, card } as never;
}

function rawCard(key: string, patch: Record<string, unknown> = {}): Record<string, unknown> {
  return { key, status: 'ambient', since: now, ...patch };
}

beforeEach(() => {
  now = 1_000_000;
  allowed = new Set<string>();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe('hello 准入', () => {
  it('id 不合法 / 名字为空 / 系统保留 id 都拒绝', () => {
    const r = make();
    expect(r.hello({ id: 'A', name: 'x' }, null).ok).toBe(false);
    expect(r.hello({ id: 'ok', name: '   ' }, null).ok).toBe(false);
    expect(r.hello({ id: 'bz-surface', name: 'x' }, null).ok).toBe(false);
    expect(r.hello({ id: 'bz-home', name: 'x' }, null).ok).toBe(false);
  });

  it('同一 id 换名字会被拒，同名重连可以', () => {
    const r = make();
    expect(hello(r).ok).toBe(true);
    expect(hello(r, { name: '另一个' }).ok).toBe(false);
    expect(hello(r).ok).toBe(true);
  });

  it('成功时返回版本、能力、前缀与设置摘要', () => {
    const r = make();
    const reply = hello(r, {
      version: '2.0.0',
      homepage: 'https://example.com',
      accent: '#AABBCC',
      settings: {
        groups: [{ id: 'g', items: [{ id: 'on', kind: 'switch', label: '开关' }] }],
      },
    });
    expect(reply).toMatchObject({ ok: true, v: 1, prefix: 'plug:', caps: HOST_CAPS });
    expect(reply.settings).toEqual({ groups: 1, items: 1 });
    expect(r.state()[0].provider).toMatchObject({
      version: '2.0.0',
      homepage: 'https://example.com',
      accent: '#aabbcc',
    });
  });

  it('provider 字段会被截断与过滤', () => {
    const r = make();
    hello(r, {
      name: 'x'.repeat(100),
      version: 'v'.repeat(50),
      homepage: 'javascript:alert(1)',
      scopes: ['a', 3, 'b'],
      accent: 'red',
      sub: '  简介  ',
      order: 3.6,
    });
    const p = r.state()[0].provider;
    expect(p.name).toHaveLength(40);
    expect(p.version).toHaveLength(24);
    expect(p.homepage).toBeUndefined();
    expect(p.scopes).toEqual(['a', 'b']);
    expect(p.accent).toBeUndefined();
    expect(p.sub).toBe('简介');
    expect(p.order).toBe(4);
  });

  it('设置摘要为空时给 null', () => {
    const r = make();
    expect(hello(r).settings).toBeNull();
  });
});

describe('信封与熔断', () => {
  it('没握手的 provider 发什么都不收', () => {
    const r = make();
    expect(r.post('plug', cardMsg('plug', rawCard('a')))).toBe(false);
  });

  it('版本或 from 不对记违规；三次越权熔断 5 分钟', () => {
    const r = make();
    hello(r);
    expect(r.post('plug', cardMsg('plug', rawCard('a'), 2))).toBe(false);
    expect(r.post('plug', cardMsg('other', rawCard('a')))).toBe(false);
    expect(r.post('plug', cardMsg('other', rawCard('a')))).toBe(false);
    // 第三次越权触发熔断
    expect(r.state()[0].mutedUntil).toBe(now + 5 * 60_000);
    expect(r.post('plug', cardMsg('plug', rawCard('a')))).toBe(false);
  });

  it('provider 反发 action 也是越权', () => {
    const r = make();
    hello(r);
    expect(r.post('plug', { v: 1, kind: 'action', id: 'm', from: 'plug', to: 'host', action: 'x' } as never)).toBe(false);
    expect(r.state()[0].violations).toBe(1);
  });

  it('卡片结构不合法计协议违规，不抛错', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    expect(r.post('plug', cardMsg('plug', {}))).toBe(false);
    expect(r.state()[0].violations).toBe(1);
  });

  it('超过 16KB 的卡被拒', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    expect(r.post('plug', cardMsg('plug', rawCard('big', { extensions: { big: 'x'.repeat(20_000) } })))).toBe(false);
    expect(r.state()[0].violations).toBe(1);
    expect(r.entries()).toHaveLength(0);
  });
});

describe('授权闸', () => {
  it('未授权先扣下第一张，并只弹一次授权', () => {
    const r = make();
    hello(r);
    expect(r.post('plug', cardMsg('plug', rawCard('a')))).toBe(false);
    expect(r.post('plug', cardMsg('plug', rawCard('b')))).toBe(false);
    expect(onConsent).toHaveBeenCalledTimes(1);
    expect(r.pendingProviders().map((p) => p.id)).toEqual(['plug']);
    expect(r.entries()).toHaveLength(0);
  });

  it('点允许后扣下的那张原样放行', () => {
    const r = make();
    hello(r);
    r.post('plug', cardMsg('plug', rawCard('a')));
    allowed.add('plug');
    r.setAllowed('plug', true);
    expect(r.entries().map((e) => e.rawKey)).toEqual(['a']);
    expect(r.pendingProviders()).toEqual([]);
  });

  it('撤销授权清掉卡并通知 provider 停心跳', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a')));
    r.setAllowed('plug', false);
    expect(r.entries()).toHaveLength(0);
    expect(onRevoked).toHaveBeenCalledWith('plug');
  });

  it('bz-home / bz-surface 永远放行，且不许撤销', () => {
    const r = make();
    expect(r.allowed('bz-home')).toBe(true);
    expect(r.allowed('bz-surface')).toBe(true);
    r.setAllowed('bz-home', false);
    expect(r.allowed('bz-home')).toBe(true);
  });

  it('dismissPending / forgetPending 只清待办', () => {
    const r = make();
    hello(r);
    r.post('plug', cardMsg('plug', rawCard('a')));
    r.dismissPending('plug');
    expect(r.pendingProviders()).toEqual([]);
    expect(onChange).toHaveBeenCalled();
  });

  it('未授权时 event 直接丢，不计违规', () => {
    const r = make();
    hello(r);
    const ok = r.post('plug', { v: 1, kind: 'event', id: 'e', from: 'plug', name: 'settings' } as never);
    expect(ok).toBe(false);
    expect(r.state()[0].violations).toBe(0);
  });
});

describe('资源限额', () => {
  it('每秒 2 条、突发 4 条：第 5 条被拒，等一秒恢复', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    for (let i = 0; i < 4; i++) {
      expect(r.post('plug', cardMsg('plug', rawCard(`k${i}`)))).toBe(true);
      now += 1;
    }
    expect(r.post('plug', cardMsg('plug', rawCard('k5')))).toBe(false);
    now += 1000;
    expect(r.post('plug', cardMsg('plug', rawCard('k5')))).toBe(true);
  });

  it('单 provider 最多 3 张，第 4 张挤掉分最低的', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    for (const [i, imp] of [100, 300, 200].entries()) {
      r.post('plug', cardMsg('plug', rawCard(`k${i}`, { importance: imp })));
      now += 1;
    }
    expect(r.post('plug', cardMsg('plug', rawCard('k3', { importance: 400 })))).toBe(true);
    const keys = r.entries().map((e) => e.rawKey);
    expect(keys).toHaveLength(3);
    expect(keys).not.toContain('k0');
    expect(keys).toContain('k3');
  });

  it('挤不掉（全是 sticky）时拒收并记违规', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    for (let i = 0; i < 3; i++) {
      r.post('plug', cardMsg('plug', rawCard(`k${i}`, { sticky: true })));
      now += 1;
    }
    expect(r.post('plug', cardMsg('plug', rawCard('k3')))).toBe(false);
    expect(r.state()[0].violations).toBe(1);
  });

  it('同 key 覆盖不占两张', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('k', { blocks: [{ type: 'text', text: '一' }] })));
    now += 1000;
    r.post('plug', cardMsg('plug', rawCard('k', { blocks: [{ type: 'text', text: '二' }] })));
    expect(r.entries()).toHaveLength(1);
    expect(r.entries()[0].card.blocks[0]).toEqual({ type: 'text', text: '二' });
  });
});

describe('过期与租约', () => {
  it('过期卡不进 entries，prune 报变化', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('k', { ttl: 100 })));
    expect(r.entries()).toHaveLength(1);
    now += 200;
    expect(r.entries()).toHaveLength(0);
    expect(r.prune()).toBe(true);
  });

  it('静默超过 5 分钟：live 下线，ambient 留着', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('live', { status: 'live' })));
    r.post('plug', cardMsg('plug', rawCard('amb', { status: 'ambient' })));
    now += 6 * 60_000;
    r.prune();
    expect(r.entries(now).map((e) => e.rawKey)).toEqual(['amb']);
  });

  it('countByStatus 只数窗口内的', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a', { status: 'live' })));
    r.post('plug', cardMsg('plug', rawCard('b', { status: 'live' })));
    expect(r.countByStatus('live')).toBe(2);
    expect(r.countByStatus('done')).toBe(0);
  });

  it('entries 按分数降序', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('low', { status: 'ambient', importance: 100 })));
    r.post('plug', cardMsg('plug', rawCard('high', { status: 'live', importance: 900 })));
    expect(r.entries().map((e) => e.rawKey)).toEqual(['high', 'low']);
  });
});

describe('动作闸', () => {
  it('没有 handler、没有卡都不给操作', async () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    const entry = { key: 'plug:a', rawKey: 'a', provider: r.state()[0].provider, card: {} as SurfaceCard, updatedAt: now };
    expect((await r.act(entry, 'go')).ok).toBe(false);
  });

  it('正常动作回结果，message 截到 120 字', async () => {
    const r = make();
    const handler = vi.fn(async () => ({ ok: true, message: 'x'.repeat(300) }));
    r.hello(provider, handler);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a')));
    const entry = r.entries()[0];
    const res = await r.act(entry, 'go', { x: 1 });
    expect(res.ok).toBe(true);
    expect(res.message).toHaveLength(120);
    expect(handler).toHaveBeenCalledWith('go', { x: 1 });
  });

  it('抛错算动作异常，连续 3 次熔断并清卡', async () => {
    const r = make();
    r.hello(provider, async () => {
      throw new Error('炸了');
    });
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a')));
    const entry = r.entries()[0];
    await r.act(entry, 'go');
    await r.act(entry, 'go');
    const third = await r.act(entry, 'go');
    expect(third.ok).toBe(false);
    expect(r.state()[0].mutedUntil).toBe(now + 5 * 60_000);
    expect(r.entries()).toHaveLength(0);
  });

  it('超时 6 秒算失败', async () => {
    vi.useFakeTimers();
    const r = make();
    r.hello(provider, () => new Promise(() => {}));
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a')));
    const entry = r.entries()[0];
    const p = r.act(entry, 'go');
    await vi.advanceTimersByTimeAsync(6000);
    const res = await p;
    expect(res).toEqual({ ok: false, message: '操作超时' });
  });

  it('熔断期间动作直接拒绝', async () => {
    const r = make();
    const handler = vi.fn(async () => ({ ok: true }));
    r.hello(provider, handler);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a')));
    const entry = r.entries()[0];
    // 用三次越权把 provider 熔断
    r.post('plug', cardMsg('other', rawCard('a')));
    r.post('plug', cardMsg('other', rawCard('a')));
    r.post('plug', cardMsg('other', rawCard('a')));
    const res = await r.act(entry, 'go');
    expect(res.ok).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('设置回传', () => {
  const schema = {
    groups: [
      {
        id: 'g',
        items: [
          { id: 'on', kind: 'switch', label: '开关' },
          { id: 'mode', kind: 'segment', label: '模式', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
          { id: 'off', kind: 'switch', label: '禁用项', disabled: true },
        ],
      },
    ],
  };

  it('不认识的 key / 类型不对 / 禁用项都拒绝', async () => {
    const r = make();
    r.hello({ ...provider, settings: schema } as never, null, async () => ({ ok: true }));
    expect((await r.setConfig('plug', 'g.nope', true)).ok).toBe(false);
    expect((await r.setConfig('plug', 'g.on', 'yes')).ok).toBe(false);
    expect(await r.setConfig('plug', 'g.off', true)).toMatchObject({ ok: false, message: '这一项当前不可改' });
  });

  it('provider 没有 config 实现时明说', async () => {
    const r = make();
    r.hello({ ...provider, settings: schema } as never, null);
    expect(await r.setConfig('plug', 'g.on', true)).toMatchObject({ ok: false, message: '该插件没有接收设置的实现' });
  });

  it('成功时乐观写值并通知重画', async () => {
    const r = make();
    const config = vi.fn(async () => ({ ok: true }));
    r.hello({ ...provider, settings: schema } as never, null, config);
    const res = await r.setConfig('plug', 'g.mode', 'b');
    expect(res.ok).toBe(true);
    expect(config).toHaveBeenCalledWith('g.mode', 'b');
    expect(r.state()[0].values['g.mode']).toBe('b');
  });

  it('event 里的设置更新是覆盖式增量', async () => {
    const r = make();
    r.hello({ ...provider, settings: schema } as never, null, async () => ({ ok: true }));
    allowed.add('plug');
    r.post('plug', {
      v: 1,
      kind: 'event',
      id: 'e',
      from: 'plug',
      name: 'settings',
      data: { values: { 'g.on': true } },
    } as never);
    expect(r.state()[0].values).toMatchObject({ 'g.on': true, 'g.mode': 'a' });
  });
});

describe('canInterrupt / 状态', () => {
  it('done / ambient 十分钟只打扰一次', () => {
    const r = make();
    hello(r);
    expect(r.canInterrupt('plug', 'live')).toBe(true);
    expect(r.canInterrupt('plug', 'due')).toBe(true);
    expect(r.canInterrupt('plug', 'done')).toBe(true);
    r.markShown('plug');
    expect(r.canInterrupt('plug', 'done')).toBe(false);
    expect(r.canInterrupt('plug', 'ambient')).toBe(false);
    now += 10 * 60_000 + 1;
    expect(r.canInterrupt('plug', 'done')).toBe(true);
  });

  it('没握手的 provider 不算打扰对象', () => {
    const r = make();
    expect(r.canInterrupt('nobody', 'done')).toBe(false);
    expect(r.canInterrupt('nobody', 'ambient')).toBe(false);
  });

  it('state 汇报卡数、授权、待办与违规总数', () => {
    const r = make();
    hello(r);
    allowed.add('plug');
    r.post('plug', cardMsg('plug', rawCard('a')));
    r.post('plug', cardMsg('other', rawCard('b')));
    expect(r.state()[0]).toMatchObject({ cards: 1, allowed: true, pending: false, violations: 1 });
    expect(r.caps()).toBe(HOST_CAPS);
  });
});
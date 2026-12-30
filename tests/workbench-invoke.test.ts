import { describe, expect, it, vi } from 'vitest';
import { actBz } from '../src/workbench/provider-bz';
import { actReader } from '../src/workbench/provider-reader';
import { actReview } from '../src/workbench/provider-review';
import { actBill } from '../src/workbench/provider-bill';
import type { ProviderDeps } from '../src/workbench/types';

function makeDeps(plugins: Record<string, unknown>): ProviderDeps {
  const app = {
    plugins: { plugins, manifests: {} },
    vault: { configDir: '.obsidian', adapter: { exists: async () => false, read: async () => '' } },
    commands: { executeCommandById: vi.fn(() => true) },
  };
  return { app, runCommand: vi.fn(() => true), now: () => 1700000000000 };
}

describe('通用域门面 invoke：新工作台组件无需改 provider', () => {
  it('四个域插件都转发任意 action 并透传 data', async () => {
    const invoke = vi.fn(async (action: string, payload?: Record<string, unknown>) => ({
      ok: true,
      data: { action, payload },
    }));
    const deps = makeDeps({
      bz: { bzApi: { invoke } },
      'bz-reader': { readerApi: { invoke } },
      'bz-review': { reviewApi: { invoke } },
      'bz-bill': { billApi: { invoke } },
    });
    const payload = { query: '任意新能力', args: [1, 2] };
    for (const [domain, act] of [
      ['bz', actBz],
      ['bz-reader', actReader],
      ['bz-review', actReview],
      ['bz-bill', actBill],
    ] as const) {
      const res = await act(deps, 'some-future-action', payload);
      expect(res.ok).toBe(true);
      expect(res.data).toEqual({ action: 'some-future-action', payload });
      const last = invoke.mock.calls[invoke.mock.calls.length - 1];
      expect(last).toEqual(['some-future-action', payload]);
      void domain;
    }
  });

  it('插件没有 invoke 时诚实返回未知动作，不假装成功', async () => {
    const deps = makeDeps({
      bz: { bzApi: {} },
      'bz-reader': { readerApi: {} },
      'bz-review': { reviewApi: {} },
      'bz-bill': { billApi: {} },
    });
    expect((await actBz(deps, 'future-action', {})).ok).toBe(false);
    expect((await actReader(deps, 'future-action', {})).ok).toBe(false);
    expect((await actReview(deps, 'future-action', {})).ok).toBe(false);
    expect((await actBill(deps, 'future-action', {})).ok).toBe(false);
  });

  it('invoke 返回非标准值时也包装成带 data 的成功结果', async () => {
    const deps = makeDeps({
      'bz-reader': { readerApi: { invoke: async () => ({ total: 3 }) } },
    });
    const res = await actReader(deps, 'anything', {});
    expect(res).toEqual({ ok: true, data: { total: 3 } });
  });
});
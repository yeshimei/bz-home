import { describe, expect, it } from 'vitest';
import {
  arbitrate,
  badgeCount,
  dwellFor,
  isIdleFace,
  statusLabel,
  type ArbiterContext,
} from '../src/surface/arbiter';
import { normalizeCard, type SurfaceProvider } from '../src/surface/protocol';
import type { SurfaceEntry } from '../src/surface/registry';
import {
  SCENE_IDS,
  SCENE_SPECS,
  inferScene,
  missingSceneLayouts,
  sceneOfCard,
  sceneSpec,
} from '../src/surface/scene-kit';

const P: SurfaceProvider = { id: 'a', name: 'A' };
const Q: SurfaceProvider = { id: 'b', name: 'B' };

function entry(key: string, patch: Record<string, unknown> = {}, provider: SurfaceProvider = P): SurfaceEntry {
  return {
    key: `${provider.id}:${key}`,
    rawKey: key,
    provider,
    card: normalizeCard({ key, ...patch }, provider)!,
    updatedAt: 0,
  };
}

function ctx(patch: Partial<ArbiterContext> = {}): ArbiterContext {
  return {
    now: 1000,
    focused: true,
    quietUntil: 0,
    canInterrupt: () => true,
    privacy: false,
    ...patch,
  };
}

describe('arbitrate 选卡', () => {
  it('只考虑声明了 island 的卡', () => {
    const r = arbitrate([entry('panel-only', { surfaces: ['panel'], status: 'live' })], ctx());
    expect(r.active).toBeNull();
    expect(r.count).toBe(0);
    expect(isIdleFace(r)).toBe(true);
  });

  it('空列表时隐私标记仍跟随焦点', () => {
    expect(arbitrate([], ctx()).masked).toBe(false);
    expect(arbitrate([], ctx({ focused: false, privacy: true })).masked).toBe(true);
  });

  it('按分数取最高：live 压过 done', () => {
    const done = entry('done', { status: 'done', importance: 600 });
    const live = entry('live', { status: 'live', importance: 900 });
    const r = arbitrate([done, live], ctx());
    expect(r.active?.rawKey).toBe('live');
    expect(r.queue.map((e) => e.rawKey)).toEqual(['done']);
    expect(r.count).toBe(2);
  });

  it('安静期只许 live 抢镜，done 不做候选但仍占收起态', () => {
    const done = entry('done', { status: 'done' });
    const r = arbitrate([done], ctx({ quietUntil: 2000 }));
    expect(r.active?.rawKey).toBe('done');

    const live = entry('live', { status: 'live' });
    expect(arbitrate([done, live], ctx({ quietUntil: 2000 })).active?.rawKey).toBe('live');
  });

  it('失焦不选 done / ambient，但收起态仍显示最高分', () => {
    const done = entry('done', { status: 'done' });
    const amb = entry('amb', { status: 'ambient' });
    expect(arbitrate([done], ctx({ focused: false })).active?.rawKey).toBe('done');
    expect(arbitrate([done, amb], ctx({ focused: false })).active?.rawKey).toBe('done');
  });

  it('canInterrupt 为假时跳过，有别的候选就换人', () => {
    const done = entry('done', { status: 'done' });
    const live = entry('live', { status: 'live' });
    const r = arbitrate([done, live], ctx({ canInterrupt: (e) => e.card.status === 'live' }));
    expect(r.active?.rawKey).toBe('live');
  });

  it('全是跳过项时退回最高分，count 仍算全员', () => {
    const done = entry('done', { status: 'done' });
    const r = arbitrate([done], ctx({ canInterrupt: () => false }));
    expect(r.active?.rawKey).toBe('done');
    expect(r.count).toBe(1);
  });

  it('队列顺序按分数，不含 active', () => {
    const a = entry('a', { status: 'live', importance: 900 });
    const b = entry('b', { status: 'due', importance: 700 });
    const c = entry('c', { status: 'ambient', importance: 400 });
    const r = arbitrate([c, a, b], ctx());
    expect(r.active?.rawKey).toBe('a');
    expect(r.queue.map((e) => e.rawKey)).toEqual(['b', 'c']);
  });
});

describe('arbitrate 打码', () => {
  it('有焦点不打码', () => {
    const r = arbitrate([entry('a', { privacy: true })], ctx({ privacy: true }));
    expect(r.masked).toBe(false);
  });

  it('失焦时全局隐私 / 卡级隐私 / 应用级隐私任一为真就打码', () => {
    expect(arbitrate([entry('a')], ctx({ focused: false, privacy: true })).masked).toBe(true);
    expect(arbitrate([entry('a', { privacy: true })], ctx({ focused: false })).masked).toBe(true);
    expect(
      arbitrate([entry('a')], ctx({ focused: false, privacyFor: () => true })).masked,
    ).toBe(true);
  });

  it('应用级隐私返回 false 时可放行，但全局隐私仍优先', () => {
    expect(arbitrate([entry('a')], ctx({ focused: false, privacyFor: () => false })).masked).toBe(false);
    expect(
      arbitrate([entry('a')], ctx({ focused: false, privacy: true, privacyFor: () => false })).masked,
    ).toBe(true);
  });
});

describe('badge / 文案 / 停留', () => {
  it('角标只在跨 provider 时出现，数目是 count-1', () => {
    const one = arbitrate([entry('a')], ctx());
    expect(badgeCount(one)).toBe(0);

    const same = arbitrate([entry('a'), entry('b')], ctx());
    expect(badgeCount(same)).toBe(0);

    const cross = arbitrate([entry('a'), entry('b', {}, Q)], ctx());
    expect(badgeCount(cross)).toBe(1);
  });

  it('状态标签四档', () => {
    expect(statusLabel('live')).toBe('正在进行');
    expect(statusLabel('due')).toBe('待处理');
    expect(statusLabel('done')).toBe('刚完成');
    expect(statusLabel('ambient')).toBe('安静');
  });

  it('sticky 不收、live 至少 8 秒、其余按设置', () => {
    expect(dwellFor(entry('a', { sticky: true }), 5000)).toBe(0);
    expect(dwellFor(entry('a', { status: 'live' }), 3000)).toBe(8000);
    expect(dwellFor(entry('a', { status: 'live' }), 12000)).toBe(12000);
    expect(dwellFor(entry('a', { status: 'due' }), 5000)).toBe(5000);
  });

  it('没有 active 就是静默脸', () => {
    expect(isIdleFace(arbitrate([], ctx()))).toBe(true);
    expect(isIdleFace(arbitrate([entry('a')], ctx()))).toBe(false);
  });
});

describe('SceneKit', () => {
  it('18 个场景与 CARD_LAYOUTS 完全对齐，没有漏项', () => {
    expect(SCENE_IDS).toHaveLength(18);
    expect(missingSceneLayouts()).toEqual([]);
  });

  it('关键规格：agent 更高、brief / minimal 更矮、minimal 是呼吸点', () => {
    expect(SCENE_SPECS.agent.minHeight).toBe(300);
    expect(SCENE_SPECS.brief.minHeight).toBe(176);
    expect(SCENE_SPECS.minimal).toMatchObject({ minHeight: 176, compactWidth: 44, compact: 'orb' });
    expect(SCENE_SPECS.alert.wake).toBe('danger');
    expect(SCENE_SPECS.queue.wake).toBe('never');
    expect(SCENE_SPECS.minimal.wake).toBe('never');
    expect(SCENE_SPECS.reader.wake).toBe('status');
  });

  it('未知场景退回 reader', () => {
    expect(sceneSpec('nope' as never)).toBe(SCENE_SPECS.reader);
  });

  it('auto 推导链：form → timer → series → rows → text/progress → reader', () => {
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'form', fields: [{ id: 'a', label: 'A' }], submit: { id: 's', label: 'S' } }] }, P)!)).toBe('form');
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'timer' }] }, P)!)).toBe('focus');
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'timer' }, { type: 'rows', items: [{ k: 'a', v: '1' }] }] }, P)!)).toBe('list');
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'series', values: [1, 2] }] }, P)!)).toBe('metric');
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'rows', items: [{ k: 'a', v: '1' }] }] }, P)!)).toBe('list');
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'text', text: 'x' }] }, P)!)).toBe('brief');
    expect(inferScene(normalizeCard({ key: 'k', blocks: [{ type: 'progress', value: 0.5 }] }, P)!)).toBe('brief');
    expect(inferScene(normalizeCard({ key: 'k' }, P)!)).toBe('reader');
  });

  it('显式 layout 优先，null 卡走 reader', () => {
    expect(sceneOfCard(normalizeCard({ key: 'k', layout: 'agent', blocks: [{ type: 'form', fields: [{ id: 'a', label: 'A' }], submit: { id: 's', label: 'S' } }] }, P)!)).toBe('agent');
    expect(sceneOfCard(normalizeCard({ key: 'k', layout: 'auto', blocks: [{ type: 'text', text: 'x' }] }, P)!)).toBe('brief');
    expect(sceneOfCard(normalizeCard({ key: 'k' }, P)!)).toBe('reader');
  });
});
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IslandView, type IslandViewOptions } from '../src/surface/view';
import { normalizeCard, type SurfaceProvider } from '../src/surface/protocol';
import type { ArbiterResult, SurfaceEntry } from '../src/surface/arbiter';

const PROVIDER: SurfaceProvider = { id: 'bz-bill', name: '记账', icon: 'wallet', accent: '#5f7f57', order: 10 };

const views: IslandView[] = [];

function make(): IslandView {
  const opts: IslandViewOptions = {
    idleText: () => ({ text: '空闲', hot: 0 }),
    idleSummary: () => ({ empty: true, date: '', sub: '', domains: [], recent: [] }) as never,
    onActivate: vi.fn(),
    onOpenPanel: vi.fn(),
    onOpenDomain: vi.fn(),
    onAction: vi.fn(async () => ({ ok: true })),
    onInteract: vi.fn(),
    onCollapse: vi.fn(),
    isFocused: () => false,
    privacy: () => false,
    motion: () => 'full',
    style: () => 'capsule',
    dwellMs: () => 8000,
    onShown: vi.fn(),
    now: () => Date.now(),
  };
  const view = new IslandView(opts);
  document.body.appendChild(view.el);
  views.push(view);
  return view;
}

function entry(layout: string): SurfaceEntry {
  const card = normalizeCard({
    key: `k-${layout}`,
    status: 'live',
    layout,
    blocks: [
      { type: 'title', text: '任务标题', sub: '说明' },
      { type: 'text', text: '正文一行' },
      { type: 'progress', value: 0.4, label: '进度' },
      { type: 'timer', mode: 'down', seconds: 125, running: true },
      { type: 'series', values: [1, 3, 2, 5], label: '本周' },
      { type: 'rows', items: [{ k: '阶段一', v: '完成', state: 'done' }, { k: '阶段二', v: '进行中', state: 'active' }] },
      { type: 'badge', text: '进行中' },
    ],
    actions: [{ id: 'go', label: '开始' }],
  }, PROVIDER);
  if (!card) throw new Error(layout);
  return { key: card.key, provider: PROVIDER, card } as SurfaceEntry;
}

function result(active: SurfaceEntry): ArbiterResult {
  return { active, queue: [], count: 1, masked: false } as ArbiterResult;
}

afterEach(() => {
  while (views.length) views.pop()?.destroy();
  vi.useRealTimers();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const LAYOUTS = [
  'focus', 'metric', 'split', 'rail', 'publish', 'pulse', 'capture', 'voice',
  'agenda', 'review', 'agent', 'alert', 'queue', 'minimal', 'brief', 'list',
];

describe('18 个场景模板', () => {
  for (const layout of LAYOUTS) {
    it(`${layout} 胶囊与展开面板都能渲染`, () => {
      const view = make();
      view.update(result(entry(layout)));
      expect(view.el.dataset.scene).toBe(layout);

      if (layout === 'minimal') {
        view.el.click();
        expect(view.el.classList.contains('is-expanded')).toBe(false);
        return;
      }
      view.el.click();
      expect(view.el.classList.contains('is-expanded')).toBe(true);
      if (layout === 'publish') expect(view.el.querySelector('.bzhm-scene-rail')).not.toBeNull();
      else if (layout === 'brief' || layout === 'list') expect(view.el.textContent).toContain('正文一行');
      else expect(view.el.querySelector(`.bzhm-scene-${layout}`)).not.toBeNull();
    });
  }

  it('没有 series 的 metric 退回普通正文', () => {
    const view = make();
    const card = normalizeCard({
      key: 'metric-only', status: 'live', layout: 'metric',
      blocks: [{ type: 'text', text: '没有数据' }],
    }, PROVIDER)!;
    view.update(result({ key: card.key, provider: PROVIDER, card } as SurfaceEntry));
    expect(view.el.dataset.scene).toBe('metric');
    expect(view.el.querySelector('.bzhm-scene-metric')).toBeNull();
    expect(view.el.textContent).toContain('没有数据');
  });

  it('队列跨 provider 只显示 +N，不显示全部条目', () => {
    const view = make();
    const a = entry('queue');
    const other: SurfaceProvider = { ...PROVIDER, id: 'bz-reader', name: '读书' };
    const b = normalizeCard({
      key: 'other', status: 'live', blocks: [{ type: 'text', text: '另一张' }],
    }, other)!;
    view.update({
      active: a,
      queue: [{ key: b.key, provider: other, card: b } as SurfaceEntry],
      count: 2,
      masked: false,
    } as ArbiterResult);
    expect(view.el.textContent).toContain('+1');
  });
});
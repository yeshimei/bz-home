import { afterEach, describe, expect, it, vi } from 'vitest';
import { IslandView, formatDuration, type IslandViewOptions } from '../src/surface/view';
import { normalizeCard, type SurfaceCard, type SurfaceProvider } from '../src/surface/protocol';
import type { ArbiterResult, SurfaceEntry } from '../src/surface/arbiter';
import { t } from '../src/i18n';

const PROVIDER: SurfaceProvider = {
  id: 'bz-bill',
  name: '记账',
  icon: 'wallet',
  accent: '#5f7f57',
  order: 10,
  sub: '本月支出',
};

const views: IslandView[] = [];

function summary(over: Record<string, unknown> = {}) {
  return {
    empty: false,
    date: '12.14 周日',
    sub: '2 个域有动静',
    domains: [
      { key: 'bookshelf', name: '书架', sub: '在读 2 本', meta: '12 分钟', icon: 'book', color: '#C9A46B', live: true },
      { key: 'bill', name: '记账', sub: '今天 3 笔', meta: '', icon: 'wallet', color: '#5f7f57', live: false },
    ],
    recent: [
      { text: '读完一章', sub: '读书', time: '09:12', color: '#C9A46B' },
      { text: '记了一笔', sub: '记账', time: '08:40', color: '#5f7f57' },
    ],
    ...over,
  };
}

function options(over: Partial<IslandViewOptions> = {}): IslandViewOptions {
  return {
    idleText: () => ({ text: '今天 2 个域有动静', hot: 2 }),
    idleSummary: () => summary() as never,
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
    ...over,
  };
}

function make(over: Partial<IslandViewOptions> = {}): IslandView {
  const view = new IslandView(options(over));
  document.body.appendChild(view.el);
  views.push(view);
  return view;
}

function card(raw: Record<string, unknown>, provider: SurfaceProvider = PROVIDER, key = 'card-1'): SurfaceCard {
  const out = normalizeCard({ key, ...raw }, provider);
  if (!out) throw new Error('卡片不合法');
  return out;
}

function entryOf(raw: Record<string, unknown>, key = 'k1', provider: SurfaceProvider = PROVIDER): SurfaceEntry {
  return { key, provider, card: card(raw, provider, key) } as SurfaceEntry;
}

function result(active: SurfaceEntry | null, queue: SurfaceEntry[] = [], masked = false): ArbiterResult {
  return { active, queue, count: (active ? 1 : 0) + queue.length, masked } as ArbiterResult;
}

afterEach(() => {
  while (views.length) views.pop()?.destroy();
  vi.useRealTimers();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('骨架与空闲态', () => {
  it('没有卡时显示静默脸与尺寸', () => {
    const view = make();
    view.update(result(null));
    expect(view.el.classList.contains('is-idle')).toBe(true);
    expect(view.el.dataset.scene).toBe('idle');
    expect(view.el.querySelector('[data-idle-sub]')?.textContent).toBe('今天 2 个域有动静');
    expect(view.el.style.width).toBe('208px');
    expect(view.el.style.height).toBe('40px');
  });

  it('样式随设置切换', () => {
    const view = make({ style: () => 'paper' });
    view.update(result(null));
    expect(view.el.dataset.style).toBe('paper');
  });

  it('空闲小组件：域卡、最近记录、点击域回调', () => {
    const onOpenDomain = vi.fn();
    const view = make({ onOpenDomain });
    view.update(result(null));
    view.el.click();
    expect(view.el.classList.contains('is-idle-open')).toBe(true);
    expect(view.el.getAttribute('aria-expanded')).toBe('true');
    expect(view.el.querySelectorAll('[data-island-domain]')).toHaveLength(2);
    expect(view.el.querySelectorAll('.bzhm-island-w-row')).toHaveLength(2);

    (view.el.querySelector('[data-island-domain="bookshelf"]') as HTMLElement).click();
    expect(onOpenDomain).toHaveBeenCalledWith('bookshelf');
    expect(view.el.classList.contains('is-idle-open')).toBe(true);
  });

  it('小组件的设置 / 打开面板 / 关闭各有归属', () => {
    const onActivate = vi.fn();
    const onOpenPanel = vi.fn();
    const view = make({ onActivate, onOpenPanel });
    view.update(result(null));

    view.el.click();
    (view.el.querySelector('[data-island-w-settings]') as HTMLElement).click();
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(view.el.classList.contains('is-idle-open')).toBe(false);

    view.el.click();
    (view.el.querySelector('[data-island-w-open]') as HTMLElement).click();
    expect(onOpenPanel).toHaveBeenCalledTimes(1);
  });

  it('空数据时显示空态区块', () => {
    const view = make({ idleSummary: () => summary({ empty: true, domains: [], recent: [] }) as never });
    view.update(result(null));
    view.el.click();
    expect(view.el.classList.contains('is-empty')).toBe(true);
    expect((view.el.querySelector('[data-w-recent]') as HTMLElement).hidden).toBe(true);
    expect((view.el.querySelector('[data-w-empty]') as HTMLElement).hidden).toBe(false);
  });
});

describe('胶囊', () => {
  it('文本卡显示标题与副题，场景跟着内容走', () => {
    const view = make();
    const entry = entryOf({
      status: 'live',
      blocks: [{ type: 'title', text: '正在写周报', sub: '还有 2 段' }, { type: 'text', text: '还有 2 段' }],
    });
    view.update(result(entry));
    expect(view.el.classList.contains('is-card')).toBe(true);
    expect(view.el.dataset.scene).toBe('brief');
    expect(view.el.querySelector('[data-card-title]')?.textContent).toBe('正在写周报');
    expect(view.el.querySelector('[data-card-sub]')?.textContent).toBe('还有 2 段');
  });

  it('打码时只显示「内容已隐藏」与来源', () => {
    const view = make();
    const entry = entryOf({ status: 'live', blocks: [{ type: 'text', text: '工资到账' }] });
    view.update(result(entry, [], true));
    expect(view.el.classList.contains('is-masked')).toBe(true);
    expect(view.el.querySelector('[data-card-title]')?.textContent).toBe(t('内容已隐藏'));
    expect(view.el.querySelector('[data-card-sub]')?.textContent).toBe('记账');
  });

  it('指标卡胶囊右侧是柱图，展开是大数字', () => {
    const view = make();
    const entry = entryOf({
      status: 'live',
      blocks: [
        { type: 'text', text: '本周支出' },
        { type: 'series', values: [10, 20], label: '最近 7 天', caption: '30 元' },
      ],
    });
    view.update(result(entry));
    expect(view.el.querySelector('.bzhm-cv-spark')).not.toBeNull();
    view.expand(true);
    expect(view.el.querySelector('.bzhm-scene-metric b')?.textContent).toBe('30');
  });

  it('队列里还有其他卡时胶囊显示 +N', () => {
    const view = make();
    const first = entryOf({ status: 'live', blocks: [{ type: 'text', text: 'A' }] }, 'a');
    const second = entryOf({ status: 'live', blocks: [{ type: 'text', text: 'B' }] }, 'b', { id: 'bz-review', name: '复习', icon: 'repeat' });
    view.update(result(first, [second]));
    expect(view.el.querySelector('[data-card-more]')?.textContent).toBe('+1');
  });
});

describe('展开面板', () => {
  it('点岛展开 / 再点收起，尺寸与 aria 同步', () => {
    const onInteract = vi.fn();
    const onCollapse = vi.fn();
    const view = make({ onInteract, onCollapse });
    const entry = entryOf({ status: 'live', blocks: [{ type: 'text', text: '正在写' }] });
    view.update(result(entry));

    view.el.click();
    expect(view.el.classList.contains('is-expanded')).toBe(true);
    expect(view.el.getAttribute('aria-expanded')).toBe('true');
    expect(onInteract).toHaveBeenCalledTimes(1);
    expect(view.el.style.width).toBe('368px');

    view.el.click();
    expect(view.el.classList.contains('is-expanded')).toBe(false);
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });

  it('按 Enter / 空格也能开合', () => {
    const view = make();
    view.update(result(entryOf({ status: 'live', blocks: [{ type: 'text', text: 'x' }] })));
    view.el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(view.el.classList.contains('is-expanded')).toBe(true);
    view.el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(view.el.classList.contains('is-expanded')).toBe(false);
  });

  it('Esc 收起；点面板外收起但不回执给宿主', () => {
    const onCollapse = vi.fn();
    const view = make({ onCollapse });
    view.update(result(entryOf({ status: 'live', blocks: [{ type: 'text', text: 'x' }] })));

    view.expand(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(view.el.classList.contains('is-expanded')).toBe(false);
    expect(onCollapse).toHaveBeenCalledTimes(1);

    view.expand(true);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(view.el.classList.contains('is-expanded')).toBe(false);
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });

  it('点面板正文不会收起', () => {
    const view = make();
    view.update(result(entryOf({ status: 'live', blocks: [{ type: 'text', text: '正文' }] })));
    view.expand(true);
    (view.el.querySelector('.bzhm-island-panel') as HTMLElement).click();
    expect(view.el.classList.contains('is-expanded')).toBe(true);
  });

  it('minimal 场景只回设置，不铺开面板', () => {
    const onActivate = vi.fn();
    const view = make({ onActivate });
    view.update(result(entryOf({ status: 'live', layout: 'minimal', blocks: [{ type: 'text', text: '小卡' }] })));
    view.el.click();
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(view.el.classList.contains('is-expanded')).toBe(false);
  });

  it('队列多于一张时底栏「下一张」轮换', () => {
    const view = make();
    const first = entryOf({ status: 'live', blocks: [{ type: 'title', text: '第一张' }] }, 'a');
    const second = entryOf({ status: 'live', blocks: [{ type: 'title', text: '第二张' }] }, 'b');
    view.update(result(first, [second]));
    view.expand(true);
    (view.el.querySelector('[data-island-next]') as HTMLElement).click();
    expect(view.el.querySelector('[data-head-title]')?.textContent).toBe('第二张');
  });

  it('关闭按钮收起并回执', () => {
    const onCollapse = vi.fn();
    const view = make({ onCollapse });
    view.update(result(entryOf({ status: 'live', blocks: [{ type: 'text', text: 'x' }] })));
    view.expand(true);
    (view.el.querySelector('[data-island-close]') as HTMLElement).click();
    expect(view.el.classList.contains('is-expanded')).toBe(false);
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });
});

describe('动作与回执', () => {
  it('点动作交给宿主，成功显示回执', async () => {
    const onAction = vi.fn(async () => ({ ok: true, message: '已记账' }));
    const view = make({ onAction });
    const entry = entryOf({
      status: 'live',
      blocks: [{ type: 'text', text: '记一笔' }],
      actions: [{ id: 'go', label: '记一笔' }],
    });
    view.update(result(entry));
    view.expand(true);
    (view.el.querySelector('[data-island-action="go"]') as HTMLElement).click();
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    expect(onAction.mock.calls[0][0].key).toBe('k1');
    await vi.waitFor(() => expect(view.el.querySelector('.bzhm-island-feedback.is-ok')?.textContent).toBe('已记账'));
  });

  it('失败时回执标红并带原因', async () => {
    const onAction = vi.fn(async () => ({ ok: false, message: '额度不够' }));
    const view = make({ onAction });
    view.update(result(entryOf({
      status: 'live',
      blocks: [{ type: 'text', text: 'x' }],
      actions: [{ id: 'go', label: '执行' }],
    })));
    view.expand(true);
    (view.el.querySelector('[data-island-action="go"]') as HTMLElement).click();
    await vi.waitFor(() => expect(view.el.querySelector('.bzhm-island-feedback.is-err')?.textContent).toBe('额度不够'));
  });

  it('二次确认：第一次只换文案，第二次才执行', async () => {
    const onAction = vi.fn(async () => ({ ok: true }));
    const view = make({ onAction });
    view.update(result(entryOf({
      status: 'live',
      blocks: [{ type: 'text', text: 'x' }],
      actions: [{ id: 'del', label: '删除', confirm: '确认删除', style: 'danger' }],
    })));
    view.expand(true);
    const btn = () => view.el.querySelector('[data-island-action="del"]') as HTMLElement;
    btn().click();
    expect(btn().textContent).toBe('确认删除');
    expect(onAction).not.toHaveBeenCalled();
    btn().click();
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  });

  it('确认超过 3.2 秒自动撤销', () => {
    vi.useFakeTimers();
    const view = make();
    view.update(result(entryOf({
      status: 'live',
      blocks: [{ type: 'text', text: 'x' }],
      actions: [{ id: 'del', label: '删除', confirm: '确认删除' }],
    })));
    view.expand(true);
    (view.el.querySelector('[data-island-action="del"]') as HTMLElement).click();
    expect(view.el.querySelector('[data-island-action="del"]')?.textContent).toBe('确认删除');
    vi.advanceTimersByTime(3300);
    expect(view.el.querySelector('[data-island-action="del"]')?.textContent).toBe('删除');
  });
});

describe('正文块', () => {
  it('进度块与顶部进度条同步', () => {
    const view = make();
    view.update(result(entryOf({
      status: 'live',
      blocks: [
        { type: 'text', text: '导出中' },
        { type: 'progress', value: 0.4, label: '打包' },
      ],
    })));
    view.expand(true);
    const fill = view.el.querySelector('[data-island-bar-fill]') as HTMLElement;
    expect(fill.style.width).toBe('40%');
  });

  it('行块带状态图标与时间，封面图占头部', () => {
    const view = make();
    view.update(result(entryOf({
      status: 'live',
      blocks: [
        { type: 'image', url: 'https://example.com/a.png', alt: '封面' },
        { type: 'text', text: '待办' },
        {
          type: 'rows',
          items: [
            { k: '写测试', v: '今天', meta: '10:00', state: 'done' },
            { k: '发版', v: '明天', state: 'active' },
          ],
        },
      ],
    })));
    view.expand(true);
    expect(view.el.querySelector('[data-head-glyph] img')?.getAttribute('src')).toBe('https://example.com/a.png');
    expect(view.el.querySelectorAll('.bzhm-island-row')).toHaveLength(2);
    expect(view.el.querySelector('.bzhm-island-row')?.getAttribute('data-state')).toBe('done');
  });

  it('计时卡走专注表盘，中央按秒显示', () => {
    const view = make();
    view.update(result(entryOf({
      status: 'live',
      blocks: [
        { type: 'text', text: '专注' },
        { type: 'timer', mode: 'up', seconds: 65, running: true },
      ],
    })));
    view.expand(true);
    expect(view.el.dataset.scene).toBe('focus');
    expect(view.el.querySelector('.bzhm-scene-dialtxt b')?.textContent).toBe('01:05');
    expect(view.el.querySelector('.bzhm-scene-focusline')?.textContent).toContain(t('进行中'));
  });

  it('表单块渲染输入与提交按钮', () => {
    const view = make();
    view.update(result(entryOf({
      status: 'live',
      blocks: [{
        type: 'form',
        fields: [{ id: 'amount', label: '金额', kind: 'text', placeholder: '0.00' }],
        submit: { id: 'save', label: '保存' },
      }],
    })));
    view.expand(true);
    expect(view.el.querySelector('.is-form input')).not.toBeNull();
    expect(view.el.querySelector('[data-island-submit]')).not.toBeNull();
  });
});

describe('bz Reader 皮肤', () => {
  const READER: SurfaceProvider = { id: 'bz-reader', name: '读书', icon: 'book-open' };

  it('阅读卡走专属胶囊与面板，动作在正文下方', () => {
    const view = make();
    const entry = entryOf({
      status: 'live',
      blocks: [
        { type: 'text', text: '在读《长夜》' },
        { type: 'rows', items: [{ k: '已读', v: '12 分钟' }] },
      ],
      actions: [{ id: 'pause', label: '暂停' }],
    }, 'bz-reader:reading:1', READER);
    view.update(result(entry));
    expect(view.el.dataset.skin).toBe('bzreader');
    expect(view.el.querySelector('.bzhm-rd-pct, .bzhm-island-cardline')).not.toBeNull();

    view.expand(true);
    expect(view.el.classList.contains('is-reader-panel')).toBe(true);
    expect(view.el.querySelector('.bzhm-rd-reading')).not.toBeNull();
    expect(view.el.querySelector('.bzhm-rd-act')?.textContent).toBe('暂停');
    (view.el.querySelector('.bzhm-rd-act') as HTMLElement).click();
    expect((view as unknown as { opts: IslandViewOptions }).opts.onAction).toHaveBeenCalled();
  });

  it('队列多于一张时阅读皮肤也露出「下一张」，能翻到后面的卡', () => {
    const view = make();
    const reading = entryOf({
      status: 'live',
      blocks: [
        { type: 'title', text: '围城' },
        { type: 'rows', items: [{ k: '今日', v: '0 / 18' }] },
      ],
      actions: [{ id: 'pause', label: '暂停' }],
    }, 'bz-reader:reading:1', READER);
    const week = entryOf({
      status: 'ambient',
      blocks: [{ type: 'title', text: '本周阅读' }],
    }, 'bz-reader:week', READER);
    view.update(result(reading, [week]));
    view.expand(true);
    const next = view.el.querySelector('[data-island-next]') as HTMLElement | null;
    expect(next).not.toBeNull();
    expect(view.el.classList.contains('has-queue')).toBe(true);
    next?.click();
    expect(view.el.querySelector('[data-head-title]')?.textContent).toBe('本周阅读');

    /* 单卡时不再露底栏 */
    view.update(result(reading));
    expect(view.el.querySelector('[data-island-next]')).toBeNull();
    expect(view.el.classList.contains('has-queue')).toBe(false);
  });

  it('封面图坏掉时回退成图标', () => {
    const view = make();
    const entry = entryOf({
      status: 'live',
      blocks: [
        { type: 'image', url: 'https://example.com/bad.png' },
        { type: 'text', text: '在读' },
      ],
    }, 'bz-reader:reading:2', READER);
    view.update(result(entry));
    const img = view.el.querySelector('img') as HTMLImageElement;
    expect(img).not.toBeNull();
    img.dispatchEvent(new Event('error'));
    expect(view.el.querySelector('.bzhm-island-glyph-ic')).not.toBeNull();
  });
});

describe('工具函数', () => {
  it('formatDuration 处理零、负值、时分秒', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(-5)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3661)).toBe('1:01:01');
  });
});

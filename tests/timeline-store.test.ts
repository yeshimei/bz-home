import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  impl: null as null | ((app: unknown, opts: unknown, cb: (domain: string, events: unknown[]) => void) => Promise<void>),
}));

vi.mock('../src/timeline/collect', () => ({
  TIMELINE_DOMAINS: ['reader', 'bill', 'home', 'review'],
  DOMAIN_META: {
    reader: { name: '阅读', color: 'var(--red)' },
    bill: { name: '记账', color: 'var(--blue)' },
    home: { name: '主页', color: 'var(--green)' },
    review: { name: '复习', color: 'var(--purple)' },
  },
  dayStartOf: (ts: number) => {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  },
  dayKeyOf: (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  },
  collectTimeline: (...args: never[]) =>
    state.impl!(args[0], args[1], args[2] as (domain: string, events: unknown[]) => void),
}));

import { TimelineStore } from '../src/timeline/store';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 14, 10, 0, 0).getTime();

let onChange: ReturnType<typeof vi.fn>;
let store: TimelineStore;
let cb: (domain: string, events: unknown[]) => void;
let resolveRun: () => void;
let rejectRun: (e: unknown) => void;

function event(domain: string, ts: number, text: string) {
  return { domain, ts, text };
}

function make(days = 7, clearedAt = 0) {
  onChange = vi.fn();
  return new TimelineStore({} as never, { days: () => days, clearedAt: () => clearedAt, onChange });
}

/** 手动控制采集：拿到回调与完成开关 */
function deferred(): void {
  state.impl = (_app, _opts, next) => {
    cb = next;
    return new Promise<void>((resolve, reject) => {
      resolveRun = resolve;
      rejectRun = reject;
    });
  };
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  store = make();
  deferred();
});

afterEach(() => {
  store.dispose();
  vi.useRealTimers();
});

describe('TimelineStore 汇入', () => {
  it('开局没有数据、不在跑', () => {
    expect(store.hasData).toBe(false);
    expect(store.hasRun).toBe(false);
    expect(store.isPending).toBe(false);
    expect(store.progressText).toBe('');
  });

  it('refresh 后四个域待汇入，逐个补进来看得到进度', async () => {
    const p = store.refresh();
    expect(store.isPending).toBe(true);
    expect(store.progressText).toBe('0/4');

    cb('reader', [event('reader', NOW, '读完一篇')]);
    expect(store.hasData).toBe(true);
    expect(store.progressText).toBe('1/4');
    expect(store.items().map((i) => i.title)).toEqual(['读完一篇']);

    resolveRun();
    await p;
    expect(store.isPending).toBe(false);
    expect(store.hasRun).toBe(true);
    expect(store.progressText).toBe('');
  });

  it('同一域重复事件只留一条，按时间倒序', async () => {
    const p = store.refresh();
    const a = event('reader', NOW, 'A');
    cb('reader', [a, a, event('reader', NOW - 60_000, 'B')]);
    resolveRun();
    await p;
    expect(store.items().map((i) => i.title)).toEqual(['A', 'B']);
  });

  it('一个域清空后旧数据被移除', async () => {
    const p = store.refresh();
    cb('reader', [event('reader', NOW, 'A')]);
    cb('reader', []);
    resolveRun();
    await p;
    expect(store.items()).toHaveLength(0);
  });

  it('采集抛错：记失败，没数据时 isError 为真', async () => {
    const p = store.refresh();
    rejectRun(new Error('炸'));
    await p;
    expect(store.isError).toBe(true);
    expect(store.hasRun).toBe(false);
    expect(store.isPending).toBe(false);
  });

  it('采集抛错但已有数据时不算错误', async () => {
    const first = store.refresh();
    cb('bill', [event('bill', NOW, '记一笔')]);
    resolveRun();
    await first;

    const second = store.refresh(true);
    rejectRun(new Error('又炸'));
    await second;
    expect(store.isError).toBe(false);
    expect(store.isPending).toBe(false);
    expect(store.items().map((i) => i.title)).toEqual(['记一笔']);
  });

  it('跑完 5 分钟内不重算，超时或 force 才重算', async () => {
    const impl = vi.fn(state.impl!);
    state.impl = impl as never;
    const p = store.refresh();
    cb('reader', []);
    resolveRun();
    await p;

    await store.refresh();
    expect(impl).toHaveBeenCalledTimes(1);

    vi.setSystemTime(NOW + 6 * 60_000);
    const p2 = store.refresh();
    expect(impl).toHaveBeenCalledTimes(2);
    resolveRun();
    await p2;

    const p3 = store.refresh(true);
    expect(impl).toHaveBeenCalledTimes(3);
    resolveRun();
    await p3;
  });

  it('同一时刻只跑一轮，重复调用拿同一个 Promise', async () => {
    const impl = vi.fn(state.impl!);
    state.impl = impl as never;
    const a = store.refresh();
    const b = store.refresh();
    expect(a).toBe(b);
    expect(impl).toHaveBeenCalledTimes(1);
    resolveRun();
    await a;
  });

  it('invalidate 后下一轮重算；kick 在有效期内不动', async () => {
    const impl = vi.fn(state.impl!);
    state.impl = impl as never;
    const p = store.refresh();
    cb('reader', []);
    resolveRun();
    await p;

    store.kick();
    await flush();
    expect(impl).toHaveBeenCalledTimes(1);

    store.invalidate();
    store.kick();
    await flush();
    expect(impl).toHaveBeenCalledTimes(2);
    resolveRun();
  });

  it('dispose 后不再采、不通知', async () => {
    const impl = vi.fn(state.impl!);
    state.impl = impl as never;
    store.dispose();
    await store.refresh();
    expect(impl).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('TimelineStore 视图', () => {
  it('窗口外的旧动作被过滤，清空时刻之前的也不显示', async () => {
    const oldStore = make(1, NOW - 45_000);
    const p = oldStore.refresh();
    expect(store).toBeTruthy();
    cb('reader', [
      event('reader', NOW - 5 * DAY, '太旧'),
      event('reader', NOW - 60_000, '被清空'),
      event('reader', NOW - 30_000, '保留'),
      event('reader', NOW + 2 * DAY, '未来太远'),
    ]);
    resolveRun();
    await p;
    expect(oldStore.items().map((i) => i.title)).toEqual(['保留']);
    oldStore.dispose();
  });

  it('今天 / 昨天 / 更早的日期标签', async () => {
    const p = store.refresh();
    cb('reader', [
      event('reader', NOW, '今天的事'),
      event('reader', NOW - DAY, '昨天的事'),
      event('reader', NOW - 3 * DAY, '三天前'),
    ]);
    resolveRun();
    await p;
    expect(store.items().map((i) => i.day)).toEqual(['今天', '昨天', '12.11']);
  });

  it('时间格式补零，域颜色与名字来自 DOMAIN_META', async () => {
    const p = store.refresh();
    cb('bill', [event('bill', new Date(2026, 11, 14, 9, 5).getTime(), '买咖啡')]);
    resolveRun();
    await p;
    expect(store.items()[0]).toMatchObject({
      time: '09:05',
      name: '记账',
      color: 'var(--blue)',
      sub: '',
      day: '今天',
    });
  });

  it('未知域用域 id 兜底', async () => {
    const p = store.refresh();
    cb('unknown', [event('unknown', NOW, '野的')]);
    resolveRun();
    await p;
    expect(store.items()[0]).toMatchObject({ name: 'unknown', color: 'var(--accent)' });
  });

  it('hotCount 只数今天出现过的域', async () => {
    const p = store.refresh();
    cb('reader', [event('reader', NOW, 'A'), event('reader', NOW - 5 * DAY, '旧')]);
    cb('bill', [event('bill', NOW - DAY, '昨天')]);
    cb('home', [event('home', NOW - 60_000, '刚才')]);
    resolveRun();
    await p;
    expect(store.hotCount()).toBe(2);
  });

  it('refreshView 与数据变化都会触发 onChange', async () => {
    const p = store.refresh();
    await flush();
    expect(onChange).toHaveBeenCalled();
    onChange.mockClear();
    cb('reader', [event('reader', NOW, 'A')]);
    await flush();
    expect(onChange).toHaveBeenCalled();
  });
});
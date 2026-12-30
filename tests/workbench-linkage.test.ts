import { describe, expect, it, vi } from 'vitest';
import {
  DOMAIN_CHANGE_EVENT,
  billLink,
  bzLink,
  domainOfPlugin,
  onDomainChange,
  readerLink,
  reviewLink,
} from '../src/workbench/links';
import { WorkbenchService } from '../src/workbench/service';
import type { BzPomodoroLive } from '../src/workbench/links';

function appWith(plugins: Record<string, unknown>) {
  return { plugins: { plugins } };
}

const LIVE: BzPomodoroLive = {
  phase: 'focus', paused: false, endTime: 1000, leftSec: 60, totalSec: 1500,
  cycleFocusCount: 1, task: '', workMin: 25, shortBreakMin: 5, longBreakMin: 15,
  longBreakInterval: 4, todayCount: 2, todayMinutes: 50, loaded: true,
};

describe('links 探测', () => {
  it('bzLink：有 bzApi 才返回，缺插件 / 旧版本 / 非对象返回 null', () => {
    expect(bzLink(undefined)).toBeNull();
    expect(bzLink(appWith({}))).toBeNull();
    expect(bzLink(appWith({ bz: {} }))).toBeNull();
    expect(bzLink(appWith({ bz: { bzApi: 'x' } }))).toBeNull();
    const api = { version: 1, pomodoro: { snapshot: () => LIVE } };
    expect(bzLink(appWith({ bz: { bzApi: api } }))).toBe(api);
  });

  it('readerLink / reviewLink / billLink 按各自实例字段探测', () => {
    expect(readerLink(appWith({ 'bz-reader': { readerApi: { ttsToggle: vi.fn() } } }))?.ttsToggle).toBeTypeOf('function');
    expect(reviewLink(appWith({ 'bz-review': { reviewApi: { rateCard: vi.fn() } } }))?.rateCard).toBeTypeOf('function');
    expect(billLink(appWith({ 'bz-bill': { openHome: vi.fn() } }))?.openHome).toBeTypeOf('function');
    expect(billLink(appWith({ 'bz-bill': {} }))).toBeNull();
    expect(readerLink(appWith({}))).toBeNull();
    expect(reviewLink(appWith({}))).toBeNull();
  });

  it('domainOfPlugin 把插件 id 映射到工作台域', () => {
    expect(domainOfPlugin('bz')).toBe('bz');
    expect(domainOfPlugin('bz-reader')).toBe('reader');
    expect(domainOfPlugin('bz-review')).toBe('review');
    expect(domainOfPlugin('bz-bill')).toBe('bill');
    expect(domainOfPlugin('other')).toBeNull();
  });
});

describe('onDomainChange 跨插件事件订阅', () => {
  it('收到事件后回调 detail，退订后不再收到', () => {
    const fn = vi.fn();
    const off = onDomainChange(fn);
    document.dispatchEvent(new CustomEvent(DOMAIN_CHANGE_EVENT, { detail: { plugin: 'bz', domain: 'memo' } }));
    expect(fn).toHaveBeenCalledWith({ plugin: 'bz', domain: 'memo' });
    off();
    document.dispatchEvent(new CustomEvent(DOMAIN_CHANGE_EVENT, { detail: { plugin: 'bz', domain: 'pomodoro' } }));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('回调抛错不影响事件分发；detail 缺失时给空串', () => {
    const bad = vi.fn(() => { throw new Error('boom'); });
    const good = vi.fn();
    const offBad = onDomainChange(bad);
    const offGood = onDomainChange(good);
    document.dispatchEvent(new CustomEvent(DOMAIN_CHANGE_EVENT));
    expect(good).toHaveBeenCalledWith({ plugin: '', domain: '' });
    offBad();
    offGood();
  });
});

describe('WorkbenchService 实时访问器', () => {
  it('pomodoroLive：读取 bz 快照并映射，缺接口 / 抛错返回 null', () => {
    const svc = new WorkbenchService({ app: appWith({ bz: { bzApi: { pomodoro: { snapshot: () => LIVE } } } }) });
    expect(svc.pomodoroLive()).toMatchObject({
      phase: 'focus', left: 60, total: 1500, todayCount: 2, workMin: 25, task: '',
    });
    expect(new WorkbenchService({ app: appWith({}) }).pomodoroLive()).toBeNull();
    const boom = new WorkbenchService({
      app: appWith({ bz: { bzApi: { pomodoro: { snapshot: () => { throw new Error('x'); } } } } }),
    });
    expect(boom.pomodoroLive()).toBeNull();
  });

  it('readerTts：读 bz-reader 的朗读状态与语速，缺接口 / 抛错返回 null', () => {
    const svc = new WorkbenchService({
      app: appWith({
        'bz-reader': { readerApi: { ttsState: () => ({ speaking: true, bookId: 'b1' }), getTtsRate: () => 1.5 } },
      }),
    });
    expect(svc.readerTts()).toEqual({ speaking: true, rate: 1.5, bookId: 'b1' });
    const noRate = new WorkbenchService({
      app: appWith({ 'bz-reader': { readerApi: { ttsState: () => ({ speaking: false, bookId: '' }) } } }),
    });
    expect(noRate.readerTts()).toEqual({ speaking: false, rate: 1 });
    expect(new WorkbenchService({ app: appWith({}) }).readerTts()).toBeNull();
    const boom = new WorkbenchService({
      app: appWith({ 'bz-reader': { readerApi: { ttsState: () => { throw new Error('x'); } } } }),
    });
    expect(boom.readerTts()).toBeNull();
  });
});

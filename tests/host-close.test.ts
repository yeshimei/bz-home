import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  afterHostSettingsClosed,
  closeHostSettings,
  HOST_CLOSE_MAX_WAIT_MS,
} from '../src/host-close';

function makeHost(withCloseButton = true): { host: HTMLElement; inner: HTMLElement } {
  const host = document.createElement('div');
  host.className = 'modal-container is-visible';
  if (withCloseButton) {
    const btn = document.createElement('button');
    btn.className = 'modal-close-button';
    host.appendChild(btn);
  }
  const inner = document.createElement('div');
  host.appendChild(inner);
  document.body.appendChild(host);
  return { host, inner };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('closeHostSettings', () => {
  it('不在宿主弹窗里：直接调 app.setting.close，返回 null', () => {
    const app = { setting: { close: vi.fn() } };
    const el = document.createElement('div');
    document.body.appendChild(el);
    expect(closeHostSettings(app, el)).toBeNull();
    expect(app.setting.close).toHaveBeenCalledTimes(1);
  });

  it('在宿主弹窗里：点关闭按钮，优先于 app.setting.close', () => {
    const { host, inner } = makeHost(true);
    const app = { setting: { close: vi.fn() } };
    const clicked = vi.fn();
    host.querySelector('.modal-close-button')!.addEventListener('click', clicked);

    expect(closeHostSettings(app, inner)).toBe(host);
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(app.setting.close).not.toHaveBeenCalled();
  });

  it('宿主弹窗没有关闭按钮时退回 app.setting.close', () => {
    const { host, inner } = makeHost(false);
    const app = { setting: { close: vi.fn() } };
    expect(closeHostSettings(app, inner)).toBe(host);
    expect(app.setting.close).toHaveBeenCalledTimes(1);
  });

  it('app 缺 setting 也不抛错', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    expect(() => closeHostSettings(null, el)).not.toThrow();
  });
});

describe('afterHostSettingsClosed', () => {
  it('没有宿主弹窗：同步执行', () => {
    const run = vi.fn();
    const el = document.createElement('div');
    document.body.appendChild(el);
    afterHostSettingsClosed({}, el, run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('宿主还在场：等它离场再执行', () => {
    const { host, inner } = makeHost(true);
    const run = vi.fn();
    afterHostSettingsClosed({}, inner, run);
    expect(run).not.toHaveBeenCalled();

    host.remove();
    vi.advanceTimersByTime(40);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('宿主移除 is-visible 后也算离场', () => {
    const { host, inner } = makeHost(true);
    const run = vi.fn();
    afterHostSettingsClosed({}, inner, run);

    host.classList.remove('is-visible');
    vi.advanceTimersByTime(40);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('宿主一直不退：到上限强制执行', () => {
    const { inner } = makeHost(true);
    const run = vi.fn();
    afterHostSettingsClosed({}, inner, run, 100);
    expect(run).not.toHaveBeenCalled();

    vi.advanceTimersByTime(120);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('maxWait=0 立即执行', () => {
    const { inner } = makeHost(true);
    const run = vi.fn();
    afterHostSettingsClosed({}, inner, run, 0);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('默认上限是 1 秒', () => {
    expect(HOST_CLOSE_MAX_WAIT_MS).toBe(1000);
  });
});
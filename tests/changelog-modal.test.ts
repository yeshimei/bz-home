import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __notices } from 'obsidian';
import {
  closeChangelogModal,
  isChangelogOpen,
  openChangelogModal,
} from '../src/changelog-modal';
import { RELEASES } from '../src/releases';
import type { PageLinks } from '../src/pages';

const links: PageLinks = {
  repo: 'https://github.com/yeshimei/bz-home',
  video: 'https://www.bilibili.com/video/BV1wkC4zrE7Z',
  releases: 'https://github.com/yeshimei/bz-home/releases',
  sponsor: 'https://wzyp.cn/shop/IFCEI5I3',
  qqGroup: '1130883117',
};

function layer(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.bzhm-chgn-layer');
}

function press(key: string, opts: KeyboardEventInit = {}): KeyboardEvent {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts });
  document.dispatchEvent(ev);
  return ev;
}

describe('独立更新日志弹窗', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.useFakeTimers();
  });

  afterEach(() => {
    closeChangelogModal();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('打开后挂到 body，独立纸感弹层 + 版本列表 + 默认当前版本高亮，焦点落在关闭钮', () => {
    const trigger = document.createElement('button');
    trigger.textContent = '打开';
    document.body.appendChild(trigger);
    trigger.focus();
    openChangelogModal({ version: '0.3.0', links, logIndex: 0 });
    expect(isChangelogOpen()).toBe(true);
    const el = layer()!;
    expect(el.getAttribute('data-bzhm-mdl')).toBe('changelog');
    expect(el.querySelector('[role="dialog"][aria-modal="true"]')).toBeTruthy();
    const items = el.querySelectorAll<HTMLElement>('[data-chgn-index]');
    expect(items.length).toBe(RELEASES.length);
    expect(items[0].classList.contains('is-on')).toBe(true);
    expect(el.querySelector('.bzhm-chgn-ver')?.textContent).toContain(`v${RELEASES[0].version}`);
    vi.runAllTimers();
    expect(document.activeElement).toBe(el.querySelector('[data-chgn-close]'));
    closeChangelogModal();
    expect(layer()).toBeNull();
    expect(isChangelogOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('点版本栏切换正文，重绘后焦点留在对应版本按钮', () => {
    openChangelogModal({ version: '0.3.0', links });
    const el = layer()!;
    el.querySelector<HTMLButtonElement>('[data-chgn-index="1"]')!.click();
    expect(el.querySelector('[data-chgn-index="1"]')?.classList.contains('is-on')).toBe(true);
    expect(el.querySelector('[data-chgn-index="0"]')?.classList.contains('is-on')).toBe(false);
    expect(el.querySelector('.bzhm-chgn-ver')?.textContent).toContain(`v${RELEASES[1].version}`);
    expect(document.activeElement).toBe(el.querySelector('[data-chgn-index="1"]'));
  });

  it('关闭钮 / 遮罩 / Esc 都能关；外层还有别的弹层时 Esc 让给上层', () => {
    openChangelogModal({ version: '0.3.0', links });
    press('Escape');
    expect(layer()).toBeNull();

    openChangelogModal({ version: '0.3.0', links });
    layer()!.click();
    expect(layer()).toBeNull();

    openChangelogModal({ version: '0.3.0', links });
    layer()!.querySelector<HTMLButtonElement>('[data-chgn-close]')!.click();
    expect(layer()).toBeNull();

    openChangelogModal({ version: '0.3.0', links });
    const other = document.createElement('div');
    other.className = 'bzhm-mdl-layer';
    document.body.appendChild(other);
    press('Escape');
    expect(layer()).toBeTruthy();
    other.remove();
    press('Escape');
    expect(layer()).toBeNull();
  });

  it('原生可见 Obsidian 弹窗挡在前面时 Esc 不关日志窗', () => {
    openChangelogModal({ version: '0.3.0', links });
    const native = document.createElement('div');
    native.className = 'modal-container is-visible';
    document.body.appendChild(native);
    press('Escape');
    expect(layer()).toBeTruthy();
  });

  it('Tab 焦点陷阱：单/多项时在层内循环并阻止默认', () => {
    openChangelogModal({ version: '0.3.0', links });
    const el = layer()!;
    const close = el.querySelector<HTMLButtonElement>('[data-chgn-close]')!;
    close.focus();
    const ev = press('Tab');
    expect(ev.defaultPrevented).toBe(true);
    expect(el.contains(document.activeElement)).toBe(true);
    const back = press('Tab', { shiftKey: true });
    expect(back.defaultPrevented).toBe(true);
    expect(el.contains(document.activeElement)).toBe(true);
  });

  it('底栏外链按钮走 window.open；支持作者先关窗再回调', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSupport = vi.fn();
    openChangelogModal({ version: '0.3.0', links, onSupport });
    const el = layer()!;
    el.querySelector<HTMLButtonElement>('[data-ext="github"]')!.click();
    expect(open).toHaveBeenCalledWith(links.repo, '_blank', 'noopener');
    el.querySelector<HTMLButtonElement>('[data-ext="video"]')!.click();
    expect(open).toHaveBeenCalledWith(links.video, '_blank', 'noopener');
    el.querySelector<HTMLButtonElement>('[data-chgn-support]')!.click();
    expect(layer()).toBeNull();
    expect(onSupport).toHaveBeenCalledTimes(1);

    // 没给回调时只关窗
    openChangelogModal({ version: '0.3.0', links });
    layer()!.querySelector<HTMLButtonElement>('[data-chgn-support]')!.click();
    expect(layer()).toBeNull();
  });

  it('重复打开先关旧窗；窗口卸载后 active 状态归零', () => {
    openChangelogModal({ version: '0.3.0', links });
    openChangelogModal({ version: '0.3.0', links, logIndex: 2 });
    expect(document.querySelectorAll('.bzhm-chgn-layer').length).toBe(1);
    expect(layer()!.querySelector('.bzhm-chgn-ver')?.textContent).toContain(`v${RELEASES[2].version}`);
    layer()!.remove();
    expect(isChangelogOpen()).toBe(false);
    closeChangelogModal();
  });

  it('复制 QQ 群号在剪贴板不可用时走降级，失败如实提示不误报已复制', async () => {
    const original = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    __notices.length = 0;
    try {
      openChangelogModal({ version: '0.3.0', links });
      layer()!.querySelector<HTMLButtonElement>('[data-ext="qq"]')!.click();
      await Promise.resolve();
      await Promise.resolve();
      expect(__notices.some((n) => n.message === '已复制 QQ 群号 1130883117')).toBe(false);
      expect(__notices.some((n) => n.message === '复制失败')).toBe(true);
    } finally {
      Object.defineProperty(navigator, 'clipboard', { value: original, configurable: true });
    }
  });
});


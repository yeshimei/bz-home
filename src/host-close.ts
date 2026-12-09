/**
 * 从 Obsidian 原生设置页跳进纸感设置层前，先把宿主设置收起来。
 *
 * 宿主设置是 Obsidian 自己的顶层 Modal，开着时攥着焦点与键盘 scope；自绘的纸感层
 * 虽然 z 序更高，输入焦点仍会被抢回宿主（移动端表现为输入法弹不出来）。
 * 做法与 bz 主插件同一条：先关宿主，轮询到它离场再开面板，最多等 1s。
 */

export const HOST_CLOSE_MAX_WAIT_MS = 1000;
const POLL_MS = 40;

interface HostSettingCloser {
  setting?: { close?: () => void };
}

export function closeHostSettings(app: unknown, containerEl: HTMLElement): HTMLElement | null {
  const host = containerEl.closest('.modal-container') as HTMLElement | null;
  if (!host) {
    (app as HostSettingCloser | null)?.setting?.close?.();
    return null;
  }
  const closeBtn = host.querySelector('.modal-close-button') as HTMLElement | null;
  if (closeBtn) closeBtn.click();
  else (app as HostSettingCloser | null)?.setting?.close?.();
  return host;
}

function hostStillVisible(host: HTMLElement): boolean {
  return host.isConnected && host.classList.contains('is-visible');
}

export function afterHostSettingsClosed(
  app: unknown,
  containerEl: HTMLElement,
  run: () => void,
  maxWaitMs: number = HOST_CLOSE_MAX_WAIT_MS,
): void {
  const host = closeHostSettings(app, containerEl);
  if (!host) {
    run();
    return;
  }
  const started = Date.now();
  const tick = (): void => {
    if (!hostStillVisible(host) || Date.now() - started >= maxWaitMs) {
      run();
      return;
    }
    window.setTimeout(tick, POLL_MS);
  };
  tick();
}

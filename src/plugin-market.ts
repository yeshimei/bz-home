/* ============================================================
 * bz home · 打开插件市场并搜好名字（src/plugin-market.ts）
 *
 * 与 bz Reader / bz Review / bz Bill 的 core/plugin-market 同一套做法：
 * 宿主没有「打开市场并搜索」的 API，只能按界面走三步（设置 → 第三方插件
 * → 点「浏览」→ 往搜索框里填词）。任何一步落空都只是停在第三方插件页，
 * 用户自己点一下就能继续，所以这里不报错、不弹窗。
 * ============================================================ */
import type { App } from 'obsidian';

/** 宿主设置页里「第三方插件」那张 tab 的 id */
export const MARKET_TAB_ID = 'community-plugins';

interface HostSetting {
  open?: () => void;
  openTabById?: (id: string) => void;
}

const TAB_DELAY_MS = 160;
const MODAL_DELAY_MS = 220;
const SEARCH_SETTLE_MS = 420;
const RETRY_DELAY_MS = 180;
const RETRY_TIMES = 3;

/** 「浏览」按钮：靠 mod-cta 认（排在第一颗，第二颗是「检查更新」），不认文案 */
function browseButton(): HTMLElement | null {
  const tab = document.querySelector<HTMLElement>('.vertical-tab-content');
  return tab?.querySelector<HTMLElement>('button.mod-cta') ?? null;
}

/** 市场弹窗里的搜索框：从后往前找第一个没有设置页左侧导航的 .modal-container */
function marketSearchInput(): HTMLInputElement | null {
  const modals = document.body.findAll('.modal-container');
  for (let i = modals.length - 1; i >= 0; i -= 1) {
    if (modals[i].querySelector('.vertical-tab-content')) continue;
    const input = modals[i].querySelector<HTMLInputElement>('input[type="search"]');
    if (input) return input;
  }
  return null;
}

function scrollToHit(scope: HTMLElement, query: string): void {
  const norm = (s: string): string => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const want = norm(query);
  if (!want) return;
  const cards = Array.from(scope.querySelectorAll<HTMLElement>('.community-item'));
  const hit = cards.find((el) => norm(el.textContent ?? '').startsWith(want));
  hit?.scrollIntoView({ block: 'center' });
}

function fillSearch(box: HTMLInputElement, query: string): void {
  box.value = query;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  const scope = box.closest<HTMLElement>('.modal-container') ?? document.body;
  window.setTimeout(() => scrollToHit(scope, query), SEARCH_SETTLE_MS);
}

function whenReady<T extends HTMLElement>(find: () => T | null, run: (el: T) => void, tries = 0): void {
  const hit = find();
  if (hit) {
    run(hit);
    return;
  }
  if (tries + 1 >= RETRY_TIMES) return;
  window.setTimeout(() => whenReady(find, run, tries + 1), RETRY_DELAY_MS);
}

/** 打开插件市场并把 query 填进搜索框；拿不到宿主设置入口就静默退出 */
export function openPluginMarket(app: App | undefined, query: string): void {
  const setting = (app as unknown as { setting?: HostSetting } | undefined)?.setting;
  if (!setting?.open) return;
  setting.open();
  setting.openTabById?.(MARKET_TAB_ID);

  const q = String(query ?? '').trim();
  window.setTimeout(() => {
    whenReady(browseButton, (btn) => {
      btn.click();
      if (!q) return;
      window.setTimeout(() => {
        whenReady(marketSearchInput, (input) => fillSearch(input, q));
      }, MODAL_DELAY_MS);
    });
  }, TAB_DELAY_MS);
}
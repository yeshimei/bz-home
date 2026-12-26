import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { WorkbenchView, type WorkbenchBridge } from '../src/workbench/view';
import { WorkbenchService } from '../src/workbench/service';
import {
  applyPreset,
  cloneWorkbench,
  defaultWorkbench,
  freshWorkbench,
  LAYOUT_PRESETS,
  normalizeWorkbench,
  skipOnboarding,
} from '../src/workbench/model';
import { emptyEntitlement, unlockedEntitlement } from '../src/workbench/entitlement';
import type { Domain, WorkbenchConfig, WorkbenchEntitlement } from '../src/workbench/types';

type CompanionStatus = 'ok' | 'disabled' | 'missing';

function makeBridge(
  initial: WorkbenchConfig,
  opts: {
    entitlement?: WorkbenchEntitlement;
    companionStatus?: (domain: Domain) => CompanionStatus;
  } = {},
) {
  let cfg = initial;
  const onChange = vi.fn((next: WorkbenchConfig) => { cfg = next; });
  const openInstallGuide = vi.fn();
  const toast = vi.fn();
  const service = new WorkbenchService({ app: null, entitlement: opts.entitlement ?? unlockedEntitlement(), toast });
  const bridge: WorkbenchBridge = {
    config: () => cfg,
    service,
    onChange,
    toast,
    companionStatus: opts.companionStatus ?? (() => 'ok'),
    openInstallGuide,
  };
  return { bridge, onChange, openInstallGuide, toast, getCfg: () => cfg };
}

const click = (el: Element): void => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
};

describe('工作台首次引导与方案切换', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { document.body.replaceChildren(); });

  it('首次进入展示全部内置方案，不直接渲染卡片', () => {
    const cfg = freshWorkbench();
    expect(cfg.onboarded).toBe(false);
    const { bridge } = makeBridge(cfg);
    const view = new WorkbenchView(host, bridge);
    expect(host.querySelector('.bzhm-wb-onboard')).toBeTruthy();
    expect(host.querySelectorAll('[data-wb-start]').length).toBe(LAYOUT_PRESETS.length);
    expect(host.querySelector('[data-wb-skip]')).toBeTruthy();
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBe(0);
    view.destroy();
  });

  it('点内置方案直接套用并标记已完成引导', () => {
    const { bridge, onChange, getCfg } = makeBridge(freshWorkbench());
    const view = new WorkbenchView(host, bridge);
    const target = LAYOUT_PRESETS.find((p) => p.id === 'focus')!;
    click(host.querySelector<HTMLElement>('[data-wb-start="focus"]')!);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(getCfg().onboarded).toBe(true);
    expect(getCfg().items.map((x) => x.id)).toEqual(target.items.map((x) => x.id));
    view.setConfig(getCfg());
    expect(host.querySelector('.bzhm-wb-onboard')).toBeNull();
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBe(target.items.length);
    view.destroy();
  });

  it('跳过引导保留经典布局并标记已完成', () => {
    const { bridge, getCfg } = makeBridge(freshWorkbench());
    const view = new WorkbenchView(host, bridge);
    click(host.querySelector<HTMLElement>('[data-wb-skip]')!);
    expect(getCfg().onboarded).toBe(true);
    expect(getCfg().items.map((x) => x.id)).toEqual(defaultWorkbench().items.map((x) => x.id));
    view.destroy();
  });

  it('已有用户的空工作台显示空态与快速方案切换', () => {
    const cfg = normalizeWorkbench({ items: [] });
    expect(cfg.onboarded).toBe(true);
    const { bridge, onChange, getCfg } = makeBridge(cfg);
    const view = new WorkbenchView(host, bridge);
    expect(host.querySelector('.bzhm-wb-empty')).toBeTruthy();
    expect(host.querySelector('[data-pick-open]')).toBeTruthy();
    expect(host.querySelectorAll('[data-wb-start]').length).toBe(LAYOUT_PRESETS.length);
    click(host.querySelector<HTMLElement>('[data-wb-start="light"]')!);
    expect(getCfg().items.length).toBe(LAYOUT_PRESETS.find((p) => p.id === 'light')!.items.length);
    expect(onChange).toHaveBeenCalled();
    view.destroy();
  });

  it('顶部方案入口可随时打开切换弹层并套用', () => {
    const { bridge, getCfg } = makeBridge(normalizeWorkbench({}));
    const view = new WorkbenchView(host, bridge);
    view.openPresets();
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-presets-layer')!;
    expect(layer).toBeTruthy();
    expect(layer.querySelectorAll('[data-wb-start]').length).toBe(LAYOUT_PRESETS.length);
    click(layer.querySelector<HTMLElement>('[data-wb-start="exam"]')!);
    expect(getCfg().items.map((x) => x.id)).toEqual(LAYOUT_PRESETS.find((p) => p.id === 'exam')!.items.map((x) => x.id));
    expect(document.querySelector('.bzhm-wb-presets-layer')).toBeNull();
    view.destroy();
  });
});

describe('工作台缺插件与授权引导', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { document.body.replaceChildren(); });

  it('未安装插件时卡片显示安装引导而不挂载假数据', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : 'ok'),
    });
    const view = new WorkbenchView(host, bridge);
    const card = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"]')!;
    const need = card.querySelector<HTMLElement>('.bzhm-wb-need')!;
    expect(need).toBeTruthy();
    expect(need.dataset.wbNeed).toBe('reader');
    expect(need.textContent).toContain('未安装');
    click(need);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide).toBeTruthy();
    expect(guide.textContent).toContain('bz reader');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('reader', { openIfReady: false });
    expect(document.querySelector('.bzhm-wb-guide-layer')).toBeNull();
    view.destroy();
  });

  it('已安装未启用时引导启用而不是重新安装', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'review' ? 'disabled' : 'ok'),
    });
    const view = new WorkbenchView(host, bridge);
    const need = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="review-flash"] .bzhm-wb-need')!;
    expect(need.dataset.wbNeedState).toBe('disabled');
    expect(need.textContent).toContain('未启用');
    click(need.querySelector<HTMLElement>('[data-wb-install]')!);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('启用');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('review', { openIfReady: false });
    view.destroy();
  });

  it('缺插件判断优先于付费锁，不让没装插件的用户误以为要付费', () => {
    const { bridge } = makeBridge(normalizeWorkbench({}), {
      entitlement: emptyEntitlement(),
      companionStatus: () => 'missing',
    });
    const view = new WorkbenchView(host, bridge);
    const card = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"]')!;
    expect(card.querySelector('.bzhm-wb-need')).toBeTruthy();
    expect(card.querySelector('.bzhm-wb-lock')).toBeNull();
    view.destroy();
  });

  it('已装且启用但免费时点锁弹窗引导打开插件激活', () => {
    const { bridge, openInstallGuide, toast } = makeBridge(normalizeWorkbench({}), {
      entitlement: emptyEntitlement(),
      companionStatus: () => 'ok',
    });
    const view = new WorkbenchView(host, bridge);
    const lock = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"] [data-wb-lock]')!;
    expect(lock).toBeTruthy();
    click(lock);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('高级版');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('reader', { openIfReady: true });
    expect(toast).not.toHaveBeenCalled();
    view.destroy();
  });

  it('组件库预览里缺插件组件显示引导状态，点击预览也能弹安装引导', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'bill' ? 'missing' : 'ok'),
    });
    const view = new WorkbenchView(host, bridge);
    view.openPicker();
    expect(document.querySelector('.bzhm-wb-guide-layer')).toBeNull();
    const tile = document.querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="bill-month"]')!;
    const need = tile.querySelector<HTMLElement>('.bzhm-wb-need')!;
    expect(need).toBeTruthy();
    click(need);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('bz bill');
    expect(document.querySelector('.bzhm-wb-pick-layer')).toBeNull();
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('bill', { openIfReady: false });
    view.destroy();
  });

  it('首次方案卡提前标出缺少的插件；引导弹层 Esc 可关', () => {
    const { bridge, getCfg } = makeBridge(freshWorkbench(), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : 'ok'),
    });
    const view = new WorkbenchView(host, bridge);
    const needs = Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-preset-need'));
    expect(needs.length).toBeGreaterThan(0);
    expect(needs[0].textContent).toContain('bz reader');
    click(host.querySelector<HTMLElement>('[data-wb-skip]')!);
    view.setConfig(getCfg());
    const card = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"] .bzhm-wb-need')!;
    click(card);
    expect(document.querySelector('.bzhm-wb-guide-layer')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.bzhm-wb-guide-layer')).toBeNull();
    view.destroy();
  });

  it('cloneWorkbench 保留 onboarded；applyPreset 与 skipOnboarding 标记已引导', () => {
    const fresh = freshWorkbench();
    expect(cloneWorkbench(fresh).onboarded).toBe(false);
    expect(applyPreset(fresh, 'classic').onboarded).toBe(true);
    expect(skipOnboarding(fresh).onboarded).toBe(true);
    expect(defaultWorkbench().onboarded).toBe(true);
    expect(normalizeWorkbench({ items: [] }).onboarded).toBe(true);
    expect(normalizeWorkbench(undefined).onboarded).toBe(true);
  });
});

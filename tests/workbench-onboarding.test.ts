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
  return { bridge, service, onChange, openInstallGuide, toast, getCfg: () => cfg };
}

const click = (el: Element): void => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
};

const views: WorkbenchView[] = [];
function mount(host: HTMLElement, bridge: WorkbenchBridge): WorkbenchView {
  const view = new WorkbenchView(host, bridge);
  views.push(view);
  return view;
}

beforeEach(() => { views.length = 0; });

afterEach(() => {
  while (views.length) {
    try { views.pop()?.destroy(); } catch { /* 已销毁 */ }
  }
  document.body.replaceChildren();
});

describe('工作台首次引导与方案切换', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });

  it('首次进入展示 9 套内置方案卡片、主按钮「用起步开始」与状态条，不直接渲染卡片', () => {
    const cfg = freshWorkbench();
    expect(cfg.onboarded).toBe(false);
    const { bridge } = makeBridge(cfg, { companionStatus: () => 'missing' });
    mount(host, bridge);
    expect(host.querySelector('.bzhm-wb-onboard')).toBeTruthy();
    expect(host.querySelectorAll('.bzhm-wb-preset-card[data-wb-start]').length).toBe(LAYOUT_PRESETS.length);
    expect(host.querySelectorAll('[data-wb-start]').length).toBe(LAYOUT_PRESETS.length + 1);
    const cta = host.querySelector<HTMLElement>('.bzhm-wb-onboard-ft [data-wb-start="starter"]')!;
    expect(cta.textContent).toBe('用「起步」方案开始');
    expect(host.querySelector('.bzhm-wb-onboard-ft [data-wb-scratch]')).toBeTruthy();
    expect(host.querySelector('[data-wb-skip]')).toBeNull();
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBe(0);

    // 状态条：四个插件都没装时用「先用自带组件开始」并列出 4 个胶囊
    const strip = host.querySelector<HTMLElement>('[data-wb-plugstrip]')!;
    expect(strip.textContent).toContain('BZ 系列插件还没装，先用自带组件也能开始：');
    expect(strip.querySelectorAll('.bzhm-wb-plug')).toHaveLength(4);
    expect(strip.querySelector('[data-wb-plug="bz"]')?.textContent).toContain('未安装 · 去安装');
    expect(strip.querySelector('[data-wb-plug="review"]')?.textContent).toContain('未安装 · 去安装');

    // 方案卡：starter 带「新增」标且开箱可用；缺插件的方案脚注标出插件名与状态
    const starter = host.querySelector<HTMLElement>('.bzhm-wb-preset-card[data-wb-start="starter"]')!;
    expect(starter.querySelector('.bzhm-wb-preset-new')?.textContent).toBe('新增');
    expect(starter.querySelector('.bzhm-wb-preset-need')).toBeNull();
    expect(starter.querySelector('.bzhm-wb-preset-ready')?.textContent).toBe('开箱可用');
    const classic = host.querySelector<HTMLElement>('.bzhm-wb-preset-card[data-wb-start="classic"]')!;
    expect(classic.querySelector('.bzhm-wb-preset-need')?.textContent).toContain('bz reader 未安装');
    expect(classic.querySelector('.bzhm-wb-preset-need')?.textContent).toContain('bz review 未安装');
    expect(classic.querySelector('.bzhm-wb-preset-need')?.textContent).toContain('bz bill 未安装');
  });

  it('状态条只列没就绪的插件；混合缺口时用「还有 N 个插件没就绪」', () => {
    const { bridge, openInstallGuide } = makeBridge(freshWorkbench(), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : d === 'review' ? 'disabled' : 'ok'),
    });
    mount(host, bridge);
    const strip = host.querySelector<HTMLElement>('[data-wb-plugstrip]')!;
    expect(strip.textContent).toContain('还有 2 个插件没就绪：');
    expect(strip.querySelectorAll('.bzhm-wb-plug')).toHaveLength(2);
    const disabled = strip.querySelector<HTMLElement>('[data-wb-plug="review"]')!;
    expect(disabled.textContent).toContain('未启用 · 去启用');

    // 点「未启用 · 去启用」打开启用引导，走统一的安装引导回调
    click(disabled);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('启用 bz review');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('review', { openIfReady: false });
  });

  it('四个插件都没就绪、但混有未启用时，状态条写「还没就绪」而不是「还没装」', () => {
    const { bridge } = makeBridge(freshWorkbench(), {
      companionStatus: (d) => (d === 'bz' ? 'disabled' : 'missing'),
    });
    mount(host, bridge);
    const strip = host.querySelector<HTMLElement>('[data-wb-plugstrip]')!;
    expect(strip.textContent).toContain('BZ 系列插件还没就绪，先用自带组件也能开始：');
    expect(strip.querySelector<HTMLElement>('[data-wb-plug="bz"]')?.textContent).toContain('未启用 · 去启用');
  });

  it('四个插件都就绪时首次进入不出状态条', () => {
    const { bridge } = makeBridge(freshWorkbench());
    mount(host, bridge);
    expect(host.querySelector('[data-wb-plugstrip]')).toBeNull();
    const rootStrip = host.querySelector<HTMLElement>('.bzhm-wb > .bzhm-wb-plugstrip')!;
    expect(rootStrip.hidden).toBe(true);
    expect(rootStrip.textContent).toBe('');
  });

  it('点内置方案卡直接套用并标记已完成引导', () => {
    const { bridge, onChange, getCfg } = makeBridge(freshWorkbench());
    mount(host, bridge);
    const target = LAYOUT_PRESETS.find((p) => p.id === 'focus')!;
    click(host.querySelector<HTMLElement>('.bzhm-wb-preset-card[data-wb-start="focus"]')!);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(getCfg().onboarded).toBe(true);
    expect(getCfg().items.map((x) => x.id)).toEqual(target.items.map((x) => x.id));
    views[0].setConfig(getCfg());
    expect(host.querySelector('.bzhm-wb-onboard')).toBeNull();
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBe(target.items.length);
  });

  it('主按钮「用起步方案开始」套用 starter 方案', () => {
    const { bridge, onChange, getCfg } = makeBridge(freshWorkbench());
    mount(host, bridge);
    const starter = LAYOUT_PRESETS.find((p) => p.id === 'starter')!;
    click(host.querySelector<HTMLElement>('.bzhm-wb-onboard-ft [data-wb-start="starter"]')!);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(getCfg().onboarded).toBe(true);
    expect(getCfg().items.map((x) => x.id)).toEqual(starter.items.map((x) => x.id));
  });

  it('自己挑组件：清空当前卡片、标记已完成并直接打开组件库', () => {
    const { bridge, getCfg } = makeBridge(freshWorkbench());
    const view = mount(host, bridge);
    click(host.querySelector<HTMLElement>('[data-wb-scratch]')!);
    expect(getCfg().onboarded).toBe(true);
    expect(getCfg().items).toEqual([]);
    expect(document.querySelector('.bzhm-wb-pick-layer')).toBeTruthy();
    view.setConfig(getCfg());
    expect(host.querySelector('.bzhm-wb-empty')).toBeTruthy();
  });

  it('已有用户的空工作台显示空态与方案卡，可直接套用或从组件库添加', () => {
    const cfg = normalizeWorkbench({ items: [] });
    expect(cfg.onboarded).toBe(true);
    const { bridge, onChange, getCfg } = makeBridge(cfg);
    mount(host, bridge);
    const empty = host.querySelector('.bzhm-wb-empty')!;
    expect(empty).toBeTruthy();
    expect(empty.textContent).toContain('工作台是空的');
    expect(empty.textContent).toContain('挑一套内置方案快速开始，或从组件库自己搭');
    expect(empty.querySelectorAll('.bzhm-wb-preset-card[data-wb-start]').length).toBe(LAYOUT_PRESETS.length);
    expect(empty.querySelector('.bzhm-wb-empty-ft [data-wb-start="starter"]')?.textContent).toBe('用「起步」方案开始');
    expect(empty.querySelector('[data-pick-open]')?.textContent).toBe('从组件库添加');
    click(host.querySelector<HTMLElement>('.bzhm-wb-preset-card[data-wb-start="light"]')!);
    expect(getCfg().items.length).toBe(LAYOUT_PRESETS.find((p) => p.id === 'light')!.items.length);
    expect(onChange).toHaveBeenCalled();
  });

  it('空工作台的「从组件库添加」按钮打开组件库', () => {
    const { bridge } = makeBridge(normalizeWorkbench({ items: [] }));
    mount(host, bridge);
    click(host.querySelector<HTMLElement>('.bzhm-wb-empty-ft [data-pick-open]')!);
    expect(document.querySelector('.bzhm-wb-pick-layer')).toBeTruthy();
  });

  it('顶部方案入口可随时打开切换弹层并套用', () => {
    const { bridge, getCfg } = makeBridge(normalizeWorkbench({}));
    const view = mount(host, bridge);
    view.openPresets();
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-presets-layer')!;
    expect(layer).toBeTruthy();
    expect(layer.querySelectorAll('[data-wb-start]').length).toBe(LAYOUT_PRESETS.length);
    click(layer.querySelector<HTMLElement>('[data-wb-start="exam"]')!);
    expect(getCfg().items.map((x) => x.id)).toEqual(LAYOUT_PRESETS.find((p) => p.id === 'exam')!.items.map((x) => x.id));
    expect(document.querySelector('.bzhm-wb-presets-layer')).toBeNull();
  });
});

describe('工作台缺插件与授权引导', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });

  it('未安装插件时卡片显示安装引导而不挂载假数据', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : 'ok'),
    });
    mount(host, bridge);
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
  });

  it('已安装未启用时引导启用而不是重新安装', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'review' ? 'disabled' : 'ok'),
    });
    mount(host, bridge);
    const need = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="review-flash"] .bzhm-wb-need')!;
    expect(need.dataset.wbNeedState).toBe('disabled');
    expect(need.textContent).toContain('未启用');
    click(need.querySelector<HTMLElement>('[data-wb-install]')!);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('启用');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('review', { openIfReady: false });
  });

  it('缺插件判断优先于付费锁，不让没装插件的用户误以为要付费', () => {
    const { bridge } = makeBridge(normalizeWorkbench({}), {
      entitlement: emptyEntitlement(),
      companionStatus: () => 'missing',
    });
    mount(host, bridge);
    for (const card of Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-card'))) {
      const need = card.querySelector('.bzhm-wb-need');
      if (!need) continue;
      expect(card.querySelector('.bzhm-wb-lock')).toBeNull();
    }
    const readerCard = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"]')!;
    expect(readerCard.querySelector('.bzhm-wb-need')).toBeTruthy();
    expect(readerCard.querySelector('.bzhm-wb-lock')).toBeNull();
  });

  it('已装且启用但免费时点锁弹窗引导打开插件激活', () => {
    const { bridge, openInstallGuide, toast } = makeBridge(normalizeWorkbench({}), {
      entitlement: emptyEntitlement(),
      companionStatus: () => 'ok',
    });
    mount(host, bridge);
    const lock = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"] [data-wb-lock]')!;
    expect(lock).toBeTruthy();
    click(lock);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('高级版');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('reader', { openIfReady: true });
    expect(toast).not.toHaveBeenCalled();
  });

  it('组件库预览里缺插件组件显示引导状态，点击预览也能弹安装引导', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'bill' ? 'missing' : 'ok'),
    });
    const view = mount(host, bridge);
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
  });

  it('首次方案卡提前标出缺少的插件；引导弹层 Esc 可关', () => {
    const { bridge, getCfg } = makeBridge(freshWorkbench(), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : 'ok'),
    });
    const view = mount(host, bridge);
    const needs = Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-preset-need'));
    expect(needs.length).toBeGreaterThan(0);
    expect(needs[0].textContent).toContain('bz reader');
    click(host.querySelector<HTMLElement>('.bzhm-wb-preset-card[data-wb-start="classic"]')!);
    view.setConfig(getCfg());
    const card = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"] .bzhm-wb-need')!;
    click(card);
    expect(document.querySelector('.bzhm-wb-guide-layer')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.bzhm-wb-guide-layer')).toBeNull();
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

describe('工作台空态：部分缺口 / 整套被挡 / 读取失败 / 组件库状态', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });

  it('部分卡片缺插件：照常出网格，顶部汇总条说明几张卡在等插件', () => {
    const { bridge, openInstallGuide } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : d === 'bill' ? 'disabled' : 'ok'),
    });
    mount(host, bridge);
    const strip = host.querySelector<HTMLElement>('.bzhm-wb-plugstrip')!;
    expect(strip.hidden).toBe(false);
    expect(strip.textContent).toContain('张卡片等插件就绪');
    // reader 2 张（reader-continue / reader-goal），bill 3 张（bill-month / bill-quick-add / bill-donut）
    expect(strip.textContent).toContain('5 张卡片等插件就绪');
    expect(strip.querySelector('[data-wb-plug="reader"]')?.textContent).toContain('未安装 · 去安装');
    expect(strip.querySelector('[data-wb-plug="bill"]')?.textContent).toContain('未启用 · 去启用');
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBeGreaterThan(0);

    click(strip.querySelector<HTMLElement>('[data-wb-plug="reader"]')!);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('bz reader');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('reader', { openIfReady: false });
  });

  it('整套卡都被挡住：整块说明替换网格，布局保留，可按插件安装或换方案', () => {
    const cfg = normalizeWorkbench({
      items: [{ id: 'reader-continue' }, { id: 'review-flash' }, { id: 'bill-month' }],
    });
    const { bridge, openInstallGuide } = makeBridge(cfg, {
      companionStatus: (d) => (d === 'reader' ? 'missing' : d === 'review' ? 'disabled' : d === 'bill' ? 'missing' : 'ok'),
    });
    mount(host, bridge);
    const blocked = host.querySelector<HTMLElement>('.bzhm-wb-blocked')!;
    expect(blocked).toBeTruthy();
    expect(blocked.querySelector('.bzhm-wb-blocked-t')?.textContent).toBe('这套布局还差插件');
    expect(blocked.querySelector('.bzhm-wb-blocked-s')?.textContent).toContain('3 张卡片都在等对应插件，装好后会自动出现，你调好的布局不会丢。');
    expect(host.querySelectorAll('.bzhm-wb-grid .bzhm-wb-card').length).toBe(0);
    const rows = Array.from(blocked.querySelectorAll<HTMLElement>('.bzhm-wb-blocked-row'));
    expect(rows.map((r) => r.querySelector('b')?.textContent)).toEqual(['bz reader', 'bz review', 'bz bill']);
    expect(rows[0].querySelector('.bzhm-wb-pdot')?.classList.contains('is-missing')).toBe(true);
    expect(rows[1].querySelector('.bzhm-wb-pdot')?.classList.contains('is-off')).toBe(true);
    expect(rows[1].querySelector('em')?.textContent).toBe('未启用');
    expect(rows[1].querySelector('button')?.textContent).toBe('启用');
    expect(blocked.querySelector('[data-wb-presets-open]')?.textContent).toBe('换个方案');
    expect(blocked.querySelector('[data-pick-open]')?.textContent).toBe('从组件库添加');

    click(rows[0].querySelector('button')!);
    const guide = document.querySelector<HTMLElement>('.bzhm-wb-guide-layer')!;
    expect(guide.textContent).toContain('bz reader');
    click(guide.querySelector<HTMLElement>('[data-wb-guide-go]')!);
    expect(openInstallGuide).toHaveBeenCalledWith('reader', { openIfReady: false });
  });

  it('整套被挡时点「换个方案」打开方案弹层', () => {
    const cfg = normalizeWorkbench({ items: [{ id: 'reader-continue' }] });
    const { bridge } = makeBridge(cfg, { companionStatus: (d) => (d === 'reader' ? 'missing' : 'ok') });
    mount(host, bridge);
    click(host.querySelector<HTMLElement>('.bzhm-wb-blocked [data-wb-presets-open]')!);
    expect(document.querySelector('.bzhm-wb-presets-layer')).toBeTruthy();
  });

  it('单个数据域读取失败：该域卡片显示「读取失败」+ message，点重试重新拉快照', async () => {
    const { bridge, service } = makeBridge(normalizeWorkbench({}), {
      companionStatus: () => 'ok',
    });
    const snap = service.snapshot();
    snap.reader = { ...snap.reader, status: 'error', message: '磁盘读不出来' };
    const refreshSpy = vi.spyOn(service, 'refresh').mockResolvedValue();
    mount(host, bridge);
    const err = host.querySelector<HTMLElement>('.bzhm-wb-card[data-id="reader-continue"] .bzhm-wb-err')!;
    expect(err).toBeTruthy();
    expect(err.textContent).toContain('读取失败');
    expect(err.textContent).toContain('磁盘读不出来');
    const retry = err.querySelector<HTMLElement>('[data-wb-retry="reader"]')!;
    expect(retry.textContent).toContain('重试');
    click(retry);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    // 其它正常的卡不受影响
    expect(host.querySelector('.bzhm-wb-card[data-id="home-clock"] .bzhm-wb-err')).toBeNull();
  });

  it('组件库分类 tab 与卡片页脚按状态打标：短「未装」/「未启用」、全称「未安装」/「未启用」', () => {
    const { bridge } = makeBridge(normalizeWorkbench({}), {
      companionStatus: (d) => (d === 'reader' ? 'missing' : d === 'review' ? 'disabled' : 'ok'),
    });
    const view = mount(host, bridge);
    view.openPicker();
    expect(document.querySelector('[data-pick-filter="reader"] .bzhm-wb-pick-st')?.textContent).toBe('未装');
    expect(document.querySelector('[data-pick-filter="review"] .bzhm-wb-pick-st')?.textContent).toBe('未启用');
    expect(document.querySelector('[data-pick-filter="bill"] .bzhm-wb-pick-st')).toBeNull();
    expect(document.querySelector('[data-pick-filter="home"] .bzhm-wb-pick-st')).toBeNull();
    const readerFoot = document.querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="reader-continue"] .bzhm-wb-pick-foot')!;
    expect(readerFoot.querySelector('.bzhm-wb-pick-st')?.textContent).toBe('未安装');
    const reviewFoot = document.querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="review-flash"] .bzhm-wb-pick-foot')!;
    expect(reviewFoot.querySelector('.bzhm-wb-pick-st')?.textContent).toBe('未启用');
    const billFoot = document.querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="bill-month"] .bzhm-wb-pick-foot')!;
    expect(billFoot.querySelector('.bzhm-wb-pick-st')).toBeNull();
  });

  it('组件库搜索无果显示带关键词的空态，点「清空搜索」恢复列表', () => {
    const { bridge } = makeBridge(normalizeWorkbench({}));
    const view = mount(host, bridge);
    view.openPicker();
    const input = document.querySelector<HTMLInputElement>('[data-pick-search]')!;
    input.value = '没有这个组件';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const empty = document.querySelector<HTMLElement>('.bzhm-wb-pick-empty')!;
    expect(empty.querySelector('.bzhm-wb-pick-empty-t')?.textContent).toBe('没有找到「没有这个组件」');
    expect(empty.querySelector('.bzhm-wb-pick-empty-s')?.textContent).toBe('换个词试试，或看全部分类');
    click(empty.querySelector<HTMLElement>('[data-pick-clear]')!);
    expect(document.querySelector('.bzhm-wb-pick-empty')).toBeNull();
    expect(document.querySelectorAll('.bzhm-wb-pick-card').length).toBeGreaterThan(0);
  });
});
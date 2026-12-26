import { describe, expect, it, vi } from 'vitest';
import {
  actBill,
  emptyBillSnap,
  loadBill,
} from '../src/workbench/provider-bill';
import { BILL_WIDGETS } from '../src/workbench/widgets-bill';
import type {
  BillSnap,
  ProviderDeps,
  WidgetContext,
  WidgetSettings,
  WorkbenchData,
  WorkbenchServices,
  WorkbenchWidgetDef,
} from '../src/workbench/types';

const NOW = new Date(2026, 11, 18, 10, 0, 0).getTime();

/* ---------------- 造 app / deps ---------------- */

interface MockAdapter {
  exists: (p: string) => Promise<boolean>;
  read: (p: string) => Promise<string>;
  listDir: (dir: string) => Promise<string[]>;
}

interface MockApp {
  plugins: {
    plugins: Record<string, unknown>;
    manifests: Record<string, unknown>;
  };
  vault: {
    configDir: string;
    adapter: MockAdapter;
  };
}

function makeFiles(): Record<string, string> {
  return {
    '.obsidian/plugins/bz-bill/data.json': JSON.stringify({ dataRoot: 'bz-bill' }),
    'bz-bill/txns/2026-12.jsonl': [
      JSON.stringify({ id: 'e1', date: '2026-12-18', occurredAt: '2026-12-18T09:12:00', amountCents: 3500, flowType: 'expense', merchant: '瑞幸咖啡', merchantKey: 'luckin', categoryId: 'cat_food_coffee', currency: 'CNY' }),
      JSON.stringify({ id: 'e2', date: '2026-12-17', amountCents: 22000, flowType: 'expense', merchant: '超市百货', categoryId: 'cat_shopping', currency: 'CNY' }),
      JSON.stringify({ id: 'e3', date: '2026-12-01', amountCents: 80000, flowType: 'income', merchant: '工资', categoryId: '', currency: 'CNY' }),
      JSON.stringify({ id: 'e4', date: '2026-12-16', amountCents: 500, flowType: 'refund', merchant: '瑞幸咖啡', categoryId: 'cat_food', currency: 'CNY' }),
      JSON.stringify({ id: 'e5', date: '2026-12-18', amountCents: 2000, flowType: 'transfer', merchant: '转账', categoryId: '', currency: 'CNY' }),
    ].join('\n'),
    'bz-bill/txns/2026-11.jsonl': [
      JSON.stringify({ id: 'e6', date: '2026-11-15', amountCents: 40000, flowType: 'expense', merchant: '房租', categoryId: 'cat_housing', currency: 'CNY' }),
    ].join('\n'),
    'bz-bill/budgets.jsonl': [
      JSON.stringify({ month: '2026-12', categoryId: '', limitCents: 100000 }),
    ].join('\n'),
    'bz-bill/last-import.json': JSON.stringify({
      version: 2,
      batches: [{
        batch: { id: 'b1' },
        txns: [{ id: 't1', date: '2026-12-18', amountCents: 1280, flowType: 'expense', merchant: '饿了么', categoryId: 'cat_food_takeout', currency: 'CNY' }],
        decisions: [{ txnId: 't1', action: 'unknown', state: 'pending', confidence: 0.3 }],
      }],
    }),
    'bz-bill/inbox/bill.zip': 'binary',
  };
}

function makeApp(files: Record<string, string> = {}, opts: { installed?: boolean; plugin?: unknown } = {}): MockApp {
  const adapter: MockAdapter = {
    exists: async (p) => Object.prototype.hasOwnProperty.call(files, p),
    read: async (p) => files[p],
    listDir: async (dir) => {
      const prefix = dir.replace(/\/+$/, '') + '/';
      const names = new Set<string>();
      for (const p of Object.keys(files)) {
        if (p.startsWith(prefix)) names.add(p.slice(prefix.length).split('/')[0]);
      }
      return [...names];
    },
  };
  return {
    plugins: {
      plugins: opts.plugin ? { 'bz-bill': opts.plugin } : opts.installed ? { 'bz-bill': {} } : {},
      manifests: opts.installed ? { 'bz-bill': {} } : {},
    },
    vault: { configDir: '.obsidian', adapter },
  };
}

function makeDeps(app: MockApp, opts: { runCommand?: ReturnType<typeof vi.fn> } = {}): ProviderDeps {
  return {
    app,
    runCommand: opts.runCommand ?? vi.fn(() => true),
    now: () => NOW,
  };
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/* ---------------- loadBill ---------------- */

describe('loadBill 状态分支', () => {
  it('插件未安装 / 未启用 → missing', async () => {
    const snap = await loadBill(makeDeps(makeApp({})));
    expect(snap.status).toBe('missing');
    expect(snap.message).toBeTruthy();
    expect(snap.monthExpense).toBe(0);
    expect(snap.recent).toEqual([]);
  });

  it('插件在但没有任何账本数据 → empty', async () => {
    const snap = await loadBill(makeDeps(makeApp({}, { installed: true })));
    expect(snap.status).toBe('empty');
    expect(snap.pendingReview).toBe(0);
    expect(snap.inboxCount).toBe(0);
  });

  it('读取抛错 → error + message', async () => {
    const files = makeFiles();
    const app = makeApp(files, { installed: true });
    app.vault.adapter.read = async () => {
      throw new Error('disk gone');
    };
    const snap = await loadBill(makeDeps(app));
    expect(snap.status).toBe('error');
    expect(snap.message).toBe('disk gone');
  });

  it('读到真实结构 → ok 且字段映射正确', async () => {
    const snap = await loadBill(makeDeps(makeApp(makeFiles(), { installed: true })));
    expect(snap.status).toBe('ok');
    expect(snap.month).toBe('2026-12');
    expect(snap.monthExpense).toBe(250);
    expect(snap.monthIncome).toBe(800);
    expect(snap.lastMonthExpense).toBe(400);
    expect(snap.todaySpent).toBe(35);
    expect(snap.refunds).toBe(5);
    expect(snap.budget).toBe(1000);

    expect(snap.categories).toHaveLength(2);
    expect(snap.categories[0]).toMatchObject({ name: '购物', value: 220 });
    expect(snap.categories[1]).toMatchObject({ name: '咖啡', value: 35 });

    expect(snap.merchants).toHaveLength(2);
    expect(snap.merchants[0]).toMatchObject({ name: '超市百货', v: 220 });

    expect(snap.recent).toHaveLength(6);
    expect(snap.recent[0]).toMatchObject({ merchant: '瑞幸咖啡', amount: -35, cat: '咖啡' });
    const salary = snap.recent.find((r) => r.merchant === '工资');
    expect(salary).toMatchObject({ amount: 800 });

    expect(snap.pendingReview).toBe(1);
    expect(snap.needJudge).toBe(1);
    expect(snap.inboxCount).toBe(1);
    expect(snap.pending[0]).toMatchObject({ merchant: '饿了么', guess: '外卖', amount: 12.8 });

    expect(snap.trend).toHaveLength(12);
    expect(snap.trend[11].v).toBe(250);
    expect(snap.trend[10].v).toBe(400);
    expect(snap.elapsedDays).toBe(18);
    expect(snap.totalDays).toBe(31);
  });

  it('回落扫描 pending/*.jsonl 补待审核，自定义分类落名', async () => {
    const files: Record<string, string> = {
      '.obsidian/plugins/bz-bill/data.json': JSON.stringify({}),
      'bz-bill/pending/b1.jsonl': [
        JSON.stringify({ id: 't9', date: '2026-12-18', amountCents: 660, flowType: 'expense', merchant: '美团', categoryId: 'cat_food', currency: 'CNY' }),
      ].join('\n'),
      'bz-bill/categories.jsonl': [
        JSON.stringify({ id: 'cat_custom', name: '手作', parentId: '' }),
        JSON.stringify({ id: 'cat_custom2', name: '', parentId: '' }),
      ].join('\n'),
    };
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.status).toBe('ok');
    expect(snap.pendingReview).toBe(1);
    expect(snap.pending[0]).toMatchObject({ merchant: '美团', guess: '餐饮' });
  });

  it('manifests 登记即视为已安装', async () => {
    const app = makeApp({}, { installed: false });
    app.plugins.manifests['bz-bill'] = {};
    const snap = await loadBill(makeDeps(app));
    expect(snap.status).not.toBe('missing');
  });

  it('dataRoot 越界路径回落默认账本目录', async () => {
    const files: Record<string, string> = {
      '.obsidian/plugins/bz-bill/data.json': JSON.stringify({ dataRoot: '../evil' }),
      'bz-bill/txns/2026-12.jsonl': JSON.stringify({ id: 'x1', date: '2026-12-18', amountCents: 1000, flowType: 'expense', merchant: '店', currency: 'CNY' }),
    };
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.status).toBe('ok');
    expect(snap.monthExpense).toBe(10);
  });

  it('外币带汇率折算进汇总', async () => {
    const files = makeFiles();
    files['bz-bill/txns/2026-12.jsonl'] = [
      JSON.stringify({ id: 'u1', date: '2026-12-18', amountCents: 100000, flowType: 'expense', merchant: '境外店', categoryId: '', currency: 'USD', fxRate: 7_200_000 }),
    ].join('\n');
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.monthExpense).toBe(7200);
  });

  it('外币且没有汇率的账不进汇总', async () => {
    const files = makeFiles();
    files['bz-bill/txns/2026-12.jsonl'] = [
      JSON.stringify({ id: 'f1', date: '2026-12-18', amountCents: 99900, flowType: 'expense', merchant: '境外店', categoryId: '', currency: 'USD' }),
    ].join('\n');
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.status).toBe('ok');
    expect(snap.monthExpense).toBe(0);
    expect(snap.recent.some((r) => r.merchant === '境外店')).toBe(true);
  });
});

/* ---------------- actBill ---------------- */

describe('actBill 动作', () => {
  it('打开主界面：优先调插件实例方法，回落命令', async () => {
    const openHome = vi.fn();
    const app = makeApp({}, { plugin: { openHome } });
    const res = await actBill(makeDeps(app), 'open-home');
    expect(res.ok).toBe(true);
    expect(openHome).toHaveBeenCalled();

    const runCommand = vi.fn(() => true);
    const bills = await actBill(makeDeps(makeApp({}, { installed: true }), { runCommand }), 'open-bills');
    expect(bills.ok).toBe(true);
    expect(runCommand).toHaveBeenCalledWith('bz-bill:open-bills');
  });

  it('打开审核页 / 导入入口', async () => {
    const openReview = vi.fn();
    const pickFile = vi.fn();
    const app = makeApp({}, { plugin: { openReview, pickFile } });
    const review = await actBill(makeDeps(app), 'open-review');
    expect(review.ok).toBe(true);
    expect(openReview).toHaveBeenCalled();

    const imp = await actBill(makeDeps(app), 'import');
    expect(imp.ok).toBe(true);
    expect(pickFile).toHaveBeenCalled();
  });

  it('open-bills 走插件实例方法', async () => {
    const openBills = vi.fn();
    const app = makeApp({}, { plugin: { openBills } });
    const res = await actBill(makeDeps(app), 'open-bills');
    expect(res.ok).toBe(true);
    expect(openBills).toHaveBeenCalled();
  });

  it('确认 / 忽略：实例方法存在时直接调用', async () => {
    const confirmPending = vi.fn();
    const ignorePending = vi.fn();
    const app = makeApp({}, { plugin: { confirmPending, ignorePending } });
    const c = await actBill(makeDeps(app), 'confirm-pending', { id: 't1' });
    expect(c.ok).toBe(true);
    expect(confirmPending).toHaveBeenCalledWith('t1');
    const i = await actBill(makeDeps(app), 'ignore-pending', { id: 't1' });
    expect(i.ok).toBe(true);
    expect(ignorePending).toHaveBeenCalledWith('t1');
  });

  it('add-txn：实例方法写入成功 → ok', async () => {
    const importManualEntry = vi.fn(async () => ({ added: 1, skipped: 0 }));
    const app = makeApp({}, { plugin: { importManualEntry } });
    const res = await actBill(makeDeps(app), 'add-txn', { amount: 12.5, merchant: '瑞幸咖啡', flow: 'expense', description: '咖啡' });
    expect(res.ok).toBe(true);
    expect(importManualEntry).toHaveBeenCalledWith(expect.objectContaining({
      merchant: '瑞幸咖啡',
      amount: '12.5',
      flow: 'expense',
      date: '2026-12-18',
    }));
  });

  it('add-txn：金额 / 商户校验失败，不调插件', async () => {
    const importManualEntry = vi.fn();
    const app = makeApp({}, { plugin: { importManualEntry } });
    const badAmount = await actBill(makeDeps(app), 'add-txn', { amount: 0, merchant: '店' });
    expect(badAmount.ok).toBe(false);
    expect(badAmount.message).toBeTruthy();
    expect(importManualEntry).not.toHaveBeenCalled();

    const badMerchant = await actBill(makeDeps(app), 'add-txn', { amount: 10, merchant: '  ' });
    expect(badMerchant.ok).toBe(false);
    expect(importManualEntry).not.toHaveBeenCalled();
  });

  it('add-txn：插件没暴露录入接口 → 诚实降级', async () => {
    const res = await actBill(makeDeps(makeApp({}, { installed: true })), 'add-txn', { amount: 10, merchant: '店' });
    expect(res.ok).toBe(false);
    expect(res.message).toBeTruthy();
  });

  it('add-txn：实例返回 0 条 → 未写入', async () => {
    const importManualEntry = vi.fn(async () => ({ added: 0, skipped: 1, duplicate: true }));
    const app = makeApp({}, { plugin: { importManualEntry } });
    const res = await actBill(makeDeps(app), 'add-txn', { amount: 10, merchant: '店' });
    expect(res.ok).toBe(false);
    expect(res.message).toBe('重复，未写入');
  });

  it('确认 / 忽略待审核：无实例方法时回落审核页，不假装成功', async () => {
    const deps = makeDeps(makeApp({}, { installed: true }));
    const confirm = await actBill(deps, 'confirm-pending', { id: 't1' });
    expect(confirm.ok).toBe(false);
    expect(confirm.message).toBeTruthy();
    const ignore = await actBill(deps, 'ignore-pending', { id: 't1' });
    expect(ignore.ok).toBe(false);
  });

  it('未知动作 → ok:false', async () => {
    const res = await actBill(makeDeps(makeApp({}, { installed: true })), 'nope');
    expect(res.ok).toBe(false);
    expect(res.message).toBeTruthy();
  });
});

/* ---------------- 组件挂载上下文 ---------------- */

function okSnap(): BillSnap {
  return {
    status: 'ok',
    month: '2026-12',
    monthExpense: 250,
    monthIncome: 800,
    lastMonthExpense: 400,
    budget: 1000,
    todaySpent: 35,
    elapsedDays: 18,
    totalDays: 31,
    pendingReview: 1,
    needJudge: 1,
    inboxCount: 1,
    refunds: 5,
    categories: [
      { name: '购物', value: 220, color: 'var(--wb-c-bill)' },
      { name: '咖啡', value: 35, color: 'var(--wb-accent)' },
    ],
    trend: [
      { m: '07月', v: 180 }, { m: '08月', v: 210 }, { m: '09月', v: 190 },
      { m: '10月', v: 240 }, { m: '11月', v: 400 }, { m: '12月', v: 250 },
    ],
    merchants: [{ name: '超市百货', v: 220 }, { name: '瑞幸咖啡', v: 35 }],
    recent: [
      { id: 'e1', merchant: '瑞幸咖啡', cat: '咖啡', amount: -35, time: '09:12', at: 1 },
      { id: 'e2', merchant: '超市百货', cat: '购物', amount: -220, time: '12:00', at: 2 },
      { id: 'e3', merchant: '工资', cat: '其他', amount: 800, time: '08:00', at: 3 },
    ],
    pending: [{ id: 't1', merchant: '饿了么', amount: 12.8, guess: '外卖' }],
  };
}

interface CtxHarness {
  ctx: WidgetContext;
  svc: WorkbenchServices;
  el: HTMLElement;
  cleanups: Array<() => void>;
}

function defDefaults(id: string): WidgetSettings {
  const def = BILL_WIDGETS.find((d) => d.id === id);
  const out: WidgetSettings = {};
  for (const f of def?.settings ?? []) out[f.key] = f.default;
  return out;
}

function makeCtx(snap: BillSnap, settings?: WidgetSettings): CtxHarness {
  const el = document.createElement('div');
  const card = document.createElement('div');
  const act = vi.fn().mockResolvedValue({ ok: true, message: 'ok' });
  const svc = {
    act,
    openEntry: vi.fn(),
    toast: vi.fn(),
    log: vi.fn(),
    refresh: vi.fn(),
    openUrl: vi.fn(),
  };
  const cleanups: Array<() => void> = [];
  const ctx: WidgetContext = {
    el,
    card,
    item: { iid: 'w1', id: 'x', w: 4, h: 3 },
    def: {} as WorkbenchWidgetDef,
    data: { bill: snap } as WorkbenchData,
    svc,
    esc: (s: unknown) => String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    interval: () => undefined,
    onCleanup: (fn) => cleanups.push(fn),
    rerender: () => undefined,
    settings: settings ?? {},
  };
  return { ctx, svc, el, cleanups };
}

function mount(id: string, snap: BillSnap, settings?: WidgetSettings): CtxHarness {
  const def = BILL_WIDGETS.find((d) => d.id === id);
  if (!def) throw new Error(`未找到组件 ${id}`);
  const harness = makeCtx(snap, { ...defDefaults(id), ...(settings ?? {}) });
  def.mount(harness.ctx);
  return harness;
}

function click(el: HTMLElement, selector: string): void {
  el.querySelector(selector)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

describe('组件注册', () => {
  it('12 个组件 id / 尺寸与契约一致', () => {
    const expectSizes: Record<string, [number, number, number, number]> = {
      'bill-month': [6, 2, 4, 2],
      'bill-quick-add': [4, 3, 4, 3],
      'bill-donut': [4, 3, 4, 3],
      'bill-trend': [6, 3, 4, 3],
      'bill-budget': [3, 2, 3, 2],
      'bill-pending': [4, 3, 4, 3],
      'bill-recent': [4, 3, 4, 3],
      'bill-today': [3, 2, 3, 2],
      'bill-top': [3, 3, 3, 3],
      'bill-import': [4, 3, 4, 3],
      'bill-cashflow': [4, 2, 3, 2],
      'bill-pace': [4, 3, 3, 2],
    };
    expect(BILL_WIDGETS).toHaveLength(12);
    for (const def of BILL_WIDGETS) {
      expect(def.domain).toBe('bill');
      const [w, h, minW, minH] = expectSizes[def.id];
      expect([def.w, def.h, def.minW, minH]).toEqual([w, h, minW, minH]);
    }
  });

  it('设置项声明：key / type / default 与现状一致', () => {
    const byId = Object.fromEntries(BILL_WIDGETS.map((d) => [d.id, d]));
    const trend = byId['bill-trend'].settings ?? [];
    expect(trend).toEqual([
      { key: 'months', label: '显示月数', type: 'select', default: '6',
        options: [{ label: '3 个月', value: '3' }, { label: '6 个月', value: '6' }, { label: '12 个月', value: '12' }] },
    ]);
    const donut = byId['bill-donut'].settings ?? [];
    expect(donut).toEqual([{ key: 'topN', label: '前 N 类', type: 'number', default: 6, min: 2, max: 8, step: 1 }]);
    const recent = byId['bill-recent'].settings ?? [];
    expect(recent).toEqual([{ key: 'count', label: '显示条数', type: 'number', default: 5, min: 3, max: 8, step: 1 }]);
  });

  it('缺 / 错 / 空状态：诚实降级，空账本仍可记第一笔与导入', () => {
    const states: Array<['missing' | 'error' | 'empty', string]> = [
      ['missing', 'bz Bill 未启用'],
      ['error', '读取失败'],
      ['empty', '还没有账本'],
    ];
    for (const def of BILL_WIDGETS) {
      for (const [status, text] of states) {
        const snap = emptyBillSnap(status, status === 'error' ? '数据损坏' : undefined);
        const harness = makeCtx(snap);
        def.mount(harness.ctx);
        const actionable = status === 'empty' && (def.id === 'bill-quick-add' || def.id === 'bill-import');
        if (actionable) {
          expect(harness.el.querySelector('.bzhm-wb-state')).toBeNull();
          expect(harness.el.querySelector('.bzhm-wb-bill-root')).toBeTruthy();
        } else {
          expect(harness.el.textContent).toContain(text);
          expect(harness.el.querySelector('.bzhm-wb-state')).toBeTruthy();
        }
      }
    }
  });
});

describe('bill-month', () => {
  it('渲染本月支出 / 收入 / 结余 / 日均', () => {
    const { el } = mount('bill-month', okSnap());
    expect(el.textContent).toContain('¥250.00');
    expect(el.textContent).toContain('¥800.00');
    expect(el.textContent).toContain('¥550.00');
  });
});

describe('bill-quick-add', () => {
  it('填金额与商户提交 → act add-txn', async () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    const amount = el.querySelector('.bzhm-wb-bill-amount') as HTMLInputElement;
    const merchant = el.querySelector('.bzhm-wb-bill-merchant') as HTMLInputElement;
    amount.value = '12.5';
    merchant.value = '瑞幸咖啡';
    click(el, '[data-action="save"]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({
      amount: 12.5,
      merchant: '瑞幸咖啡',
      flow: 'expense',
    }));
    await flush();
  });

  it('空金额 → 内联提示，不发起动作', () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    click(el, '[data-action="save"]');
    expect(svc.act).not.toHaveBeenCalled();
    expect(svc.toast).toHaveBeenCalledWith('填一下金额');
  });

  it('切换分类筹码', () => {
    const { el } = mount('bill-quick-add', okSnap());
    const chips = el.querySelectorAll('.bzhm-wb-bill-chip');
    expect(chips.length).toBeGreaterThan(0);
    click(el, '.bzhm-wb-bill-chip[data-cat="交通"]');
    expect(el.querySelector('.bzhm-wb-bill-chip.is-on')).toBeTruthy();
  });
});

describe('bill-donut', () => {
  it('渲染分类环与图例', () => {
    const { el } = mount('bill-donut', okSnap());
    expect(el.querySelectorAll('.bzhm-wb-bill-lg-row')).toHaveLength(2);
    expect(el.textContent).toContain('购物');
    expect(el.textContent).toContain('咖啡');
  });

  it('悬停图例后移出恢复默认态', () => {
    const { el } = mount('bill-donut', okSnap());
    el.querySelector('.bzhm-wb-bill-lg-row')?.dispatchEvent(new Event('mouseover', { bubbles: true }));
    el.querySelector('.bzhm-wb-bill-lg-row')?.dispatchEvent(new Event('mouseout', { bubbles: true }));
    expect(el.textContent).toContain('本月支出');
  });
});

describe('bill-trend', () => {
  it('渲染近 6 月柱', () => {
    const { el } = mount('bill-trend', okSnap());
    expect(el.querySelectorAll('.bzhm-wb-bill-trend-svg rect[data-i]')).toHaveLength(6);
  });

  it('悬停柱子出金额提示', () => {
    const { el } = mount('bill-trend', okSnap());
    const rect = el.querySelector('rect[data-i="5"]');
    rect?.dispatchEvent(new Event('mouseover', { bubbles: true }));
    const svg = el.querySelector('.bzhm-wb-bill-trend-svg');
    expect(svg?.querySelector('text')).toBeTruthy();
  });
});

describe('bill-budget', () => {
  it('渲染剩余 / 超支与进度', () => {
    const { el } = mount('bill-budget', okSnap());
    expect(el.textContent).toContain('剩余 ¥750.00');
    expect(el.textContent).toContain('25%');
  });

  it('超支态', () => {
    const snap = okSnap();
    snap.budget = 200;
    const { el } = mount('bill-budget', snap);
    expect(el.textContent).toContain('超支 ¥50.00');
    expect(el.querySelector('.is-over')).toBeTruthy();
  });
});

describe('bill-pending', () => {
  it('渲染待审核行，「去审核」打开真实审核页，不再有只写本地假动作的确认/忽略钮', () => {
    const { el, svc } = mount('bill-pending', okSnap());
    expect(el.textContent).toContain('饿了么');
    expect(el.textContent).toContain('外卖');
    expect(el.querySelector('[data-action="confirm"]')).toBeNull();
    expect(el.querySelector('[data-action="ignore"]')).toBeNull();
    click(el, '[data-action="review"]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'open-review');
  });

  it('没有待审 → 空态', () => {
    const snap = okSnap();
    snap.pending = [];
    snap.pendingReview = 0;
    const { el } = mount('bill-pending', snap);
    expect(el.textContent).toContain('全部处理完了');
  });
});

describe('bill-recent', () => {
  it('渲染流水，切到收入只显示收入行', () => {
    const { el } = mount('bill-recent', okSnap());
    expect(el.textContent).toContain('瑞幸咖啡');
    click(el, '[data-f="income"]');
    expect(el.textContent).toContain('工资');
    expect(el.textContent).not.toContain('瑞幸咖啡');
    click(el, '[data-f="expense"]');
    expect(el.textContent).toContain('瑞幸咖啡');
  });
});

describe('bill-today', () => {
  it('渲染今日花费与日均对比', () => {
    const { el } = mount('bill-today', okSnap());
    expect(el.textContent).toContain('¥35.00');
    expect(el.textContent).toContain('日均');
  });
});

describe('bill-top', () => {
  it('渲染商户排行 Top 3', () => {
    const { el } = mount('bill-top', okSnap());
    expect(el.textContent).toContain('超市百货');
    expect(el.textContent).toContain('瑞幸咖啡');
    expect(el.querySelectorAll('.bzhm-wb-bill-top-row')).toHaveLength(2);
  });
});

describe('bill-import', () => {
  it('显示信箱数，点击区域打开文件选择器', () => {
    const { el, svc } = mount('bill-import', okSnap());
    expect(el.textContent).toContain('信箱待导入 1 份');
    const input = el.querySelector('.bzhm-wb-bill-import-file') as HTMLInputElement;
    const clickSpy = vi.spyOn(input, 'click').mockImplementation(() => undefined);
    click(el, '.bzhm-wb-bill-import-zone');
    expect(clickSpy).toHaveBeenCalled();
    expect(svc.act).not.toHaveBeenCalled();
    clickSpy.mockRestore();
  });

  it('拖入文件读成字节交给 bz-bill 真实导入，清理回调可执行', async () => {
    const { el, svc, cleanups } = mount('bill-import', okSnap());
    const file = {
      name: 'alipay.csv',
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    } as unknown as File;
    const ev = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'dataTransfer', { value: { files: [file] } });
    el.dispatchEvent(ev);
    await new Promise((r) => setTimeout(r, 0));
    expect(svc.act).toHaveBeenCalledWith('bill', 'import-files', {
      files: [{ name: 'alipay.csv', bytes: expect.any(Uint8Array) }],
    });
    expect(cleanups.length).toBeGreaterThan(0);
    cleanups.forEach((fn) => fn());
  });
});

describe('bill-cashflow', () => {
  it('渲染收入 / 支出 / 结余', () => {
    const { el } = mount('bill-cashflow', okSnap());
    expect(el.textContent).toContain('¥800.00');
    expect(el.textContent).toContain('¥250.00');
    expect(el.textContent).toContain('¥550.00');
  });

  it('结余为负时标红', () => {
    const snap = okSnap();
    snap.monthIncome = 100;
    snap.monthExpense = 250;
    const { el } = mount('bill-cashflow', snap);
    expect(el.textContent).toContain('-¥150.00');
    expect(el.querySelector('.bzhm-wb-bill-is-out')).toBeTruthy();
  });
});

describe('bill-pace', () => {
  it('有预算：进度 / 日均 / 预计月底 / 剩余', () => {
    const { el } = mount('bill-pace', okSnap());
    expect(el.textContent).toContain('25%');
    expect(el.textContent).toContain('剩余');
    expect(el.textContent).toContain('¥750.00');
    expect(el.textContent).toContain('¥13.89');
    expect(el.textContent).toContain('¥430.56');
    expect(el.textContent).toContain('预计结余');
  });

  it('无预算：显示天数节奏，不出现预算进度条', () => {
    const snap = okSnap();
    snap.budget = 0;
    const { el } = mount('bill-pace', snap);
    expect(el.textContent).toContain('18/31 天');
    expect(el.textContent).not.toContain('预算进度');
    expect(el.querySelector('.bzhm-wb-bill-budget-bar')).toBeFalsy();
  });

  it('超支态', () => {
    const snap = okSnap();
    snap.budget = 200;
    const { el } = mount('bill-pace', snap);
    expect(el.textContent).toContain('超支');
    expect(el.textContent).toContain('¥50.00');
    expect(el.querySelector('.is-over')).toBeTruthy();
  });
});

describe('bill-trend 设置', () => {
  it('months=3 画 3 根，months=12 画 12 根', () => {
    const snap = okSnap();
    snap.trend = Array.from({ length: 12 }, (_, i) => ({ m: `${i + 1}月`, v: i * 10 }));
    const few = mount('bill-trend', snap, { months: '3' });
    expect(few.el.querySelectorAll('rect[data-i]')).toHaveLength(3);
    const all = mount('bill-trend', snap, { months: '12' });
    expect(all.el.querySelectorAll('rect[data-i]')).toHaveLength(12);
  });
});

describe('bill-donut 设置', () => {
  it('topN=2 合并其余为其他', () => {
    const snap = okSnap();
    snap.categories = [
      { name: '购物', value: 220, color: 'var(--wb-c-bill)' },
      { name: '交通', value: 100, color: 'var(--wb-accent)' },
      { name: '咖啡', value: 35, color: 'var(--wb-c-reader)' },
    ];
    const { el } = mount('bill-donut', snap, { topN: 2 });
    expect(el.querySelectorAll('.bzhm-wb-bill-lg-row')).toHaveLength(3);
    expect(el.textContent).toContain('其他');
  });
});

describe('bill-recent 设置', () => {
  it('count=3 截断到 3 条', () => {
    const snap = okSnap();
    snap.recent = [1, 2, 3, 4, 5].map((i) => ({
      id: `r${i}`, merchant: `商户${i}`, cat: '购物', amount: -10, time: '10:00', at: i,
    }));
    const { el } = mount('bill-recent', snap, { count: 3 });
    expect(el.querySelectorAll('.bzhm-wb-bill-row')).toHaveLength(3);
  });
});

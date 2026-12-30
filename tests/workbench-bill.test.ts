import { describe, expect, it, vi } from 'vitest';
import {
  actBill,
  catColorOf,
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

/* ---------------- loadBill：记账域地基（分类全表 / 二级分类 / 分类预算 / 付款方式） ---------------- */

describe('loadBill 记账域数据', () => {
  it('分类全表走实例 allCategories：带 id/parentId/kind，隐藏项不出现，不再只给 8 个', async () => {
    const cats = [
      { id: 'cat_food', name: '餐饮', kind: 'expense', builtin: true, hidden: false, order: 1 },
      { id: 'cat_food_coffee', name: '咖啡', kind: 'expense', parentId: 'cat_food', builtin: false, hidden: false, order: 2 },
      { id: 'cat_food_takeout', name: '外卖', kind: 'expense', parentId: 'cat_food', hidden: false },
      { id: 'cat_transport', name: '交通', kind: 'expense' },
      { id: 'cat_shopping', name: '购物', kind: 'expense' },
      { id: 'cat_housing', name: '居住', kind: 'expense' },
      { id: 'cat_fun', name: '娱乐', kind: 'expense' },
      { id: 'cat_med', name: '医疗', kind: 'expense' },
      { id: 'cat_edu', name: '学习', kind: 'expense' },
      { id: 'cat_secret', name: '隐藏类', kind: 'expense', hidden: true },
      { id: 'cat_salary', name: '工资', kind: 'income' },
      { id: 'cat_transfer', name: '转账', kind: 'transfer' },
    ];
    const files = makeFiles();
    files['bz-bill/txns/2026-12.jsonl'] = [
      JSON.stringify({ id: 'a1', date: '2026-12-18', amountCents: 3500, flowType: 'expense', merchant: '瑞幸', categoryId: 'cat_food_coffee', currency: 'CNY' }),
      JSON.stringify({ id: 'a2', date: '2026-12-18', amountCents: 10000, flowType: 'expense', merchant: '食堂', categoryId: 'cat_food', currency: 'CNY' }),
      JSON.stringify({ id: 'a3', date: '2026-12-18', amountCents: 5000, flowType: 'expense', merchant: '地铁', categoryId: 'cat_transport', currency: 'CNY' }),
    ].join('\n');
    files['bz-bill/txns/2026-11.jsonl'] = '';
    const app = makeApp(files, { installed: true, plugin: { allCategories: () => cats } });
    const snap = await loadBill(makeDeps(app));
    expect(snap.status).toBe('ok');
    const opts = snap.catOptions ?? [];
    expect(opts.length).toBe(11);
    expect(opts.some((o) => o.id === 'cat_secret')).toBe(false);
    expect(opts.find((o) => o.id === 'cat_food_coffee')).toMatchObject({ name: '咖啡', kind: 'expense', parentId: 'cat_food', monthValue: 35 });
    expect(opts.find((o) => o.id === 'cat_food_coffee')?.id).toBe('cat_food_coffee');
    // 父类本月花费 = 自己直接记的 100 + 子类咖啡 35
    expect(opts.find((o) => o.id === 'cat_food')?.monthValue).toBe(135);
    expect(opts.find((o) => o.id === 'cat_transport')?.monthValue).toBe(50);
    expect(opts.find((o) => o.id === 'cat_salary')).toMatchObject({ name: '工资', kind: 'income' });
    expect(opts.find((o) => o.id === 'cat_transfer')).toMatchObject({ name: '转账', kind: 'transfer' });
    // 子类优先展示：咖啡那笔的占比条目是咖啡，不是餐饮
    const coffee = snap.categories.find((c) => c.name === '咖啡');
    expect(coffee).toMatchObject({ id: 'cat_food_coffee', value: 35 });
    expect(snap.categories.find((c) => c.name === '交通')).toMatchObject({ id: 'cat_transport', value: 50 });
    expect(snap.recent.find((r) => r.merchant === '瑞幸')?.cat).toBe('咖啡');
  });

  it('categories 不再截断到 8 类，每类带 id 且颜色按 id 固定', async () => {
    const rows = Array.from({ length: 10 }, (_, i) => JSON.stringify({
      id: `m${i}`, date: '2026-12-18', amountCents: 1000 * (i + 1), flowType: 'expense',
      merchant: `商户${i}`, categoryId: `cat_c${i}`, currency: 'CNY',
    }));
    const files = makeFiles();
    files['bz-bill/txns/2026-12.jsonl'] = rows.join('\n');
    files['bz-bill/txns/2026-11.jsonl'] = '';
    files['bz-bill/budgets.jsonl'] = '';
    files['bz-bill/last-import.json'] = '{}';
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.categories).toHaveLength(10);
    for (const c of snap.categories) {
      expect(c.id).toBeTruthy();
      expect(c.color).toBe(catColorOf(c.id ?? ''));
    }
    // 同 id 调两次颜色一致
    expect(catColorOf('cat_c3')).toBe(catColorOf('cat_c3'));
  });

  it('subCategoryId 优先当末级分类；recent 与商户排行用明细', async () => {
    const files = makeFiles();
    files['bz-bill/txns/2026-12.jsonl'] = [
      JSON.stringify({ id: 's1', date: '2026-12-18', occurredAt: '2026-12-18T09:12:00', amountCents: 3500, flowType: 'expense', merchant: '瑞幸', merchantKey: 'luckin', categoryId: 'cat_food', subCategoryId: 'cat_food_coffee', currency: 'CNY' }),
    ].join('\n');
    files['bz-bill/txns/2026-11.jsonl'] = '';
    files['bz-bill/budgets.jsonl'] = '';
    files['bz-bill/last-import.json'] = '{}';
    files['bz-bill/categories.jsonl'] = [
      JSON.stringify({ id: 'cat_food', name: '餐饮', parentId: '' }),
      JSON.stringify({ id: 'cat_food_coffee', name: '咖啡', parentId: 'cat_food' }),
    ].join('\n');
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.categories).toHaveLength(1);
    expect(snap.categories[0]).toMatchObject({ id: 'cat_food_coffee', name: '咖啡', value: 35 });
    expect(snap.recent[0]).toMatchObject({ merchant: '瑞幸', cat: '咖啡' });
    expect(snap.merchants[0]).toMatchObject({ name: '瑞幸', v: 35 });
  });

  it('预算：分类月预算不当总预算；当月覆盖通用；同 id 后写覆盖前写；限额为 0 忽略', async () => {
    const files = makeFiles();
    // 咖啡挂在餐饮下面：餐饮预算要同时算上自己直接记的和子类
    files['bz-bill/categories.jsonl'] = [
      JSON.stringify({ id: 'cat_food', name: '餐饮', parentId: '' }),
      JSON.stringify({ id: 'cat_food_coffee', name: '咖啡', parentId: 'cat_food' }),
    ].join('\n');
    files['bz-bill/budgets.jsonl'] = [
      JSON.stringify({ id: 'b1', month: '', categoryId: 'cat_food', limitCents: 50000 }),
      JSON.stringify({ id: 'b3', month: '2026-12', categoryId: 'cat_food', limitCents: 20000 }),
      JSON.stringify({ id: 'b4', month: '', categoryId: 'cat_shopping', limitCents: 30000 }),
      JSON.stringify({ id: 'b5', month: '2026-12', categoryId: 'cat_housing', limitCents: 0 }),
      JSON.stringify({ id: 'b6', month: '2026-11', categoryId: 'cat_transport', limitCents: 8000 }),
    ].join('\n');
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    // 只有分类预算、没有 categoryId 为空的总预算 → 总预算必须是 0
    expect(snap.budget).toBe(0);
    const list = snap.budgets ?? [];
    // 按使用比例倒序：购物 220/300 比餐饮 35/200 更紧，排前面
    expect(list.map((x) => x.categoryId)).toEqual(['cat_shopping', 'cat_food']);
    expect(list.find((x) => x.categoryId === 'cat_food')).toMatchObject({ name: '餐饮', limit: 200, spent: 30 });
    expect(list.find((x) => x.categoryId === 'cat_shopping')).toMatchObject({ name: '购物', limit: 300, spent: 220 });
  });

  it('预算：同 id 后写覆盖；总预算只在 categoryId 为空时生效', async () => {
    const files = makeFiles();
    files['bz-bill/budgets.jsonl'] = [
      JSON.stringify({ id: 'x', month: '2026-12', categoryId: 'cat_food', limitCents: 90000 }),
      JSON.stringify({ id: 'x', month: '2026-12', categoryId: 'cat_food', limitCents: 40000 }),
      JSON.stringify({ id: 't', month: '', categoryId: '', limitCents: 120000 }),
    ].join('\n');
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.budget).toBe(1200);
    expect(snap.budgets?.[0]).toMatchObject({ categoryId: 'cat_food', limit: 400 });
  });

  it('付款方式：读设置的 paymentMethods / lastPaymentMethod；空数组表示用户删光了', async () => {
    const files = makeFiles();
    files['.obsidian/plugins/bz-bill/data.json'] = JSON.stringify({
      dataRoot: 'bz-bill',
      paymentMethods: [
        { name: '微信', enabled: true },
        { name: '现金', enabled: false },
        { name: '信用卡', enabled: true },
        { name: '微信', enabled: true },
      ],
      lastPaymentMethod: '信用卡',
    });
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.payMethods).toEqual(['微信', '信用卡']);
    expect(snap.defaultPayMethod).toBe('信用卡');

    files['.obsidian/plugins/bz-bill/data.json'] = JSON.stringify({ dataRoot: 'bz-bill', paymentMethods: [] });
    const none = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(none.payMethods).toEqual([]);
    expect(none.defaultPayMethod).toBe('');
  });

  it('付款方式：没配置时给默认六种，默认选中上次用过的', async () => {
    const files = makeFiles();
    files['.obsidian/plugins/bz-bill/data.json'] = JSON.stringify({ dataRoot: 'bz-bill', lastPaymentMethod: '支付宝' });
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.payMethods).toEqual(['现金', '银行卡', '信用卡', '支付宝', '微信', '花呗']);
    expect(snap.defaultPayMethod).toBe('支付宝');

    files['.obsidian/plugins/bz-bill/data.json'] = JSON.stringify({ dataRoot: 'bz-bill', lastPaymentMethod: '不存在' });
    const fallback = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(fallback.defaultPayMethod).toBe('现金');
  });

  it('近期商户按出现频次排序', async () => {
    const files = makeFiles();
    const snap = await loadBill(makeDeps(makeApp(files, { installed: true })));
    expect(snap.recentMerchants?.[0]).toBe('瑞幸咖啡');
    expect(snap.recentMerchants).toContain('超市百货');
  });

  it('空账本也给分类选项与付款方式，记第一笔时就能选', async () => {
    const snap = await loadBill(makeDeps(makeApp({}, { installed: true })));
    expect(snap.status).toBe('empty');
    expect((snap.catOptions ?? []).length).toBeGreaterThan(4);
    expect(snap.catOptions?.every((o) => o.id && o.kind)).toBe(true);
    expect(snap.payMethods?.length).toBe(6);
    expect(snap.defaultPayMethod).toBe('现金');
    expect(snap.recentMerchants).toEqual([]);
    expect(snap.budgets).toEqual([]);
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

  it('open-bills 走插件实例方法，并透传分类 / 商户 / 流水下钻条件', async () => {
    const openBills = vi.fn();
    const app = makeApp({}, { plugin: { openBills } });
    const res = await actBill(makeDeps(app), 'open-bills');
    expect(res.ok).toBe(true);
    expect(openBills).toHaveBeenCalledWith({});

    await actBill(makeDeps(app), 'open-bills', { categoryId: 'food', merchant: '面馆', id: 'e1' });
    expect(openBills).toHaveBeenLastCalledWith({ categoryId: 'food', merchant: '面馆', id: 'e1' });
  });

  it('确认 / 忽略：实例方法存在时直接调用并检查返回值', async () => {
    const confirmPending = vi.fn(async () => true);
    const ignorePending = vi.fn(async () => true);
    const app = makeApp({}, { plugin: { confirmPending, ignorePending } });
    const c = await actBill(makeDeps(app), 'confirm-pending', { id: 't1' });
    expect(c.ok).toBe(true);
    expect(confirmPending).toHaveBeenCalledWith('t1');
    const i = await actBill(makeDeps(app), 'ignore-pending', { id: 't1' });
    expect(i.ok).toBe(true);
    expect(ignorePending).toHaveBeenCalledWith('t1');
    const failed = makeApp({}, { plugin: { confirmPending: vi.fn(async () => false), ignorePending: vi.fn(async () => false) } });
    expect((await actBill(makeDeps(failed), 'confirm-pending', { id: 't1' })).ok).toBe(false);
    expect((await actBill(makeDeps(failed), 'ignore-pending', { id: 't1' })).ok).toBe(false);
    expect((await actBill(makeDeps(app), 'confirm-pending', {})).ok).toBe(false);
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
      time: '10:00',
    }), { open: false });
  });

  it('add-txn：分类 / 付款方式 / 备注原样转给 bz-bill，非法 flow 回落 expense', async () => {
    const importManualEntry = vi.fn(async () => ({ added: 1, skipped: 0 }));
    const app = makeApp({}, { plugin: { importManualEntry } });
    await actBill(makeDeps(app), 'add-txn', {
      amount: '18.8', merchant: '瑞幸咖啡', flow: 'income', date: '2026-12-16', time: '08:30',
      categoryId: 'cat_food', subCategoryId: 'cat_food_coffee', payMethod: '微信', note: '拿铁',
    });
    expect(importManualEntry).toHaveBeenCalledWith(expect.objectContaining({
      flow: 'income', date: '2026-12-16', time: '08:30',
      categoryId: 'cat_food', subCategoryId: 'cat_food_coffee', payMethod: '微信', note: '拿铁',
    }), { open: false });

    importManualEntry.mockClear();
    await actBill(makeDeps(app), 'add-txn', { amount: 5, merchant: '店', flow: 'hack' });
    expect(importManualEntry).toHaveBeenCalledWith(expect.objectContaining({ flow: 'expense' }), { open: false });
  });

  it('open-entry：优先调实例 openQuickEntry，回落 entry-manual 命令', async () => {
    const openQuickEntry = vi.fn();
    const viaInst = await actBill(makeDeps(makeApp({}, { plugin: { openQuickEntry } })), 'open-entry');
    expect(viaInst.ok).toBe(true);
    expect(openQuickEntry).toHaveBeenCalled();

    const runCommand = vi.fn(() => true);
    const viaCmd = await actBill(makeDeps(makeApp({}, { installed: true }), { runCommand }), 'open-entry');
    expect(viaCmd.ok).toBe(true);
    expect(runCommand).toHaveBeenCalledWith('bz-bill:entry-manual');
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
    catOptions: [
      { id: 'cat_shopping', name: '购物', kind: 'expense', monthValue: 220 },
      { id: 'cat_food', name: '餐饮', kind: 'expense', monthValue: 120 },
      { id: 'cat_food_coffee', name: '咖啡', kind: 'expense', parentId: 'cat_food', monthValue: 35 },
      { id: 'cat_transport', name: '交通', kind: 'expense', monthValue: 0 },
      { id: 'cat_housing', name: '居住', kind: 'expense', monthValue: 0 },
      { id: 'cat_salary', name: '工资', kind: 'income', monthValue: 800 },
      { id: 'cat_transfer', name: '转账', kind: 'transfer', monthValue: 0 },
    ],
    payMethods: ['现金', '微信', '信用卡'],
    defaultPayMethod: '微信',
    recentMerchants: ['瑞幸咖啡', '超市百货'],
    budgets: [],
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
  it('11 个组件 id / 尺寸与契约一致', () => {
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
      'bill-pace': [4, 3, 3, 3],
    };
    expect(BILL_WIDGETS).toHaveLength(11);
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
    expect(el.textContent).toContain('收入 ¥800');
    expect(el.textContent).toContain('结余 ¥550');
  });
});

function setVal(el: HTMLElement, selector: string, value: string, ev = 'input'): void {
  const node = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
  if (!node) throw new Error(`未找到 ${selector}`);
  node.value = value;
  node.dispatchEvent(new Event(ev, { bubbles: true }));
}

describe('bill-quick-add', () => {
  it('填金额与商户提交 → act add-txn，成功后原地显示已记一笔', async () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    setVal(el, '.bzhm-wb-bill-qa-amount', '12.5');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '瑞幸咖啡');
    click(el, '[data-save]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({
      amount: 12.5,
      merchant: '瑞幸咖啡',
      flow: 'expense',
    }));
    await flush();
    expect(el.querySelector('[data-pane="done"]')?.hasAttribute('hidden')).toBe(false);
    expect(el.querySelector('.bzhm-wb-bill-qa-done-t')?.textContent).toContain('已记一笔 · ¥12.50');
    expect(svc.toast).not.toHaveBeenCalled();
  });

  it('空金额 → 卡内内联提示，不发起动作也不弹 toast', () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    click(el, '[data-save]');
    expect(svc.act).not.toHaveBeenCalled();
    expect(svc.toast).not.toHaveBeenCalled();
    const err = el.querySelector('.bzhm-wb-bill-qa-err');
    expect(err?.hasAttribute('hidden')).toBe(false);
    expect(err?.textContent).toBe('先填金额');
  });

  it('先选分类再填金额保存：金额与商户不被重绘清空，保存读到的是最新值（回归）', async () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    setVal(el, '.bzhm-wb-bill-qa-amount', '23');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '地铁');
    click(el, '[data-chip="cat_transport"]');
    expect(el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-amount')?.value).toBe('23');
    expect(el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-merchant')?.value).toBe('地铁');
    expect(el.querySelector('.bzhm-wb-bill-chip.is-on')?.textContent).toContain('交通');
    click(el, '[data-save]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({
      amount: 23, merchant: '地铁', flow: 'expense', categoryId: 'cat_transport',
    }));
    const payload = (svc.act as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[2] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('description');
    expect(payload).not.toHaveProperty('subCategoryId');
    await flush();
  });

  it('常用分类按本月花费排序，再点一下取消选择', () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    const chips = Array.from(el.querySelectorAll<HTMLElement>('.bzhm-wb-bill-chip[data-chip]'));
    expect(chips.map((c) => c.dataset.chip)).toEqual(['cat_shopping', 'cat_food', 'cat_transport', 'cat_housing']);
    click(el, '[data-chip="cat_shopping"]');
    expect(el.querySelector('.bzhm-wb-bill-chip.is-on')?.textContent).toContain('购物');
    click(el, '[data-chip="cat_shopping"]');
    expect(el.querySelector('.bzhm-wb-bill-chip.is-on')).toBeNull();
    setVal(el, '.bzhm-wb-bill-qa-amount', '9');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '小店');
    click(el, '[data-save]');
    const payload = (svc.act as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[2] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('categoryId');
  });

  it('切到收入 / 退款 / 转账：胶囊与可选项跟着换，旧分类不兼容会被清掉', () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    click(el, '[data-chip="cat_shopping"]');
    click(el, '[data-flow="income"]');
    expect(el.querySelector('.bzhm-wb-bill-chip.is-on')).toBeNull();
    const chips = Array.from(el.querySelectorAll<HTMLElement>('.bzhm-wb-bill-chip[data-chip]'));
    expect(chips.map((c) => c.dataset.chip)).toEqual(['cat_salary']);
    click(el, '[data-chip="cat_salary"]');
    setVal(el, '.bzhm-wb-bill-qa-amount', '800');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '工资');
    click(el, '[data-save]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({
      flow: 'income', categoryId: 'cat_salary', amount: 800,
    }));

    click(el, '[data-flow="refund"]');
    const refundChips = Array.from(el.querySelectorAll<HTMLElement>('.bzhm-wb-bill-chip[data-chip]'));
    expect(refundChips.map((c) => c.dataset.chip)).toContain('cat_shopping');
    click(el, '[data-flow="transfer"]');
    expect(el.querySelector('.bzhm-wb-bill-chip[data-chip="cat_transfer"]')).toBeTruthy();
  });

  it('展开更多：二级分类按 一级+二级 传、付款方式默认上次用的、日期时间备注原样带上', async () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    expect(el.querySelector('.bzhm-wb-bill-qa-more')?.hasAttribute('hidden')).toBe(true);
    click(el, '[data-more]');
    expect(el.querySelector('.bzhm-wb-bill-qa-more')?.hasAttribute('hidden')).toBe(false);
    // 更多字段是整卡浮层（根节点的直接子元素，不在表单面板里），并锁住根滚动，卡片固定高度下字段和保存键都看得见
    const rootEl = el.querySelector('.bzhm-wb-bill-qa');
    expect(el.querySelector('.bzhm-wb-bill-qa-more')?.parentElement).toBe(rootEl);
    expect(rootEl?.classList.contains('is-more')).toBe(true);
    expect(el.querySelector('.bzhm-wb-bill-qa-more [data-save]')).toBeTruthy();
    // 付款方式默认选中上次用过的
    expect(el.querySelector<HTMLSelectElement>('.bzhm-wb-bill-qa-pay')?.value).toBe('微信');
    // 完整分类下拉有 optgroup（餐饮下挂咖啡）
    expect(el.querySelector('.bzhm-wb-bill-qa-cat optgroup[label="餐饮"]')).toBeTruthy();

    setVal(el, '.bzhm-wb-bill-qa-amount', '18');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '瑞幸咖啡');
    setVal(el, '.bzhm-wb-bill-qa-cat', 'cat_food_coffee', 'change');
    setVal(el, '.bzhm-wb-bill-qa-pay', '信用卡', 'change');
    setVal(el, '.bzhm-wb-bill-qa-date', '2026-12-16');
    setVal(el, '.bzhm-wb-bill-qa-time', '08:30');
    setVal(el, '.bzhm-wb-bill-qa-note', '拿铁');
    click(el, '[data-save]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({
      amount: 18, merchant: '瑞幸咖啡', flow: 'expense',
      categoryId: 'cat_food', subCategoryId: 'cat_food_coffee',
      payMethod: '信用卡', date: '2026-12-16', time: '08:30', note: '拿铁',
    }));
    // 保存成功后浮层收起、根节点恢复可滚
    await Promise.resolve();
    await Promise.resolve();
    expect(el.querySelector('.bzhm-wb-bill-qa-more')?.hasAttribute('hidden')).toBe(true);
    expect(rootEl?.classList.contains('is-more')).toBe(false);
  });

  it('商户不填时用分类名兜底；付款方式选「不指定」不传 payMethod；商户候选用近期商户', () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    expect(el.querySelectorAll('.bzhm-wb-bill-qa-mlist option')).toHaveLength(2);
    click(el, '[data-chip="cat_food"]');
    setVal(el, '.bzhm-wb-bill-qa-amount', '30');
    click(el, '[data-more]');
    setVal(el, '.bzhm-wb-bill-qa-pay', '', 'change');
    click(el, '[data-save]');
    const payload = (svc.act as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[2] as Record<string, unknown>;
    expect(payload.merchant).toBe('餐饮');
    expect(payload).not.toHaveProperty('payMethod');
  });

  it('提交中禁用按钮；失败内联报错并保留输入', async () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    let resolve: (v: { ok: boolean; message?: string }) => void = () => undefined;
    (svc.act as unknown as ReturnType<typeof vi.fn>).mockImplementation(() => new Promise((r) => { resolve = r; }));
    setVal(el, '.bzhm-wb-bill-qa-amount', '10');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '店');
    click(el, '[data-save]');
    const saveBtn = el.querySelector<HTMLButtonElement>('[data-save]');
    expect(saveBtn?.disabled).toBe(true);
    click(el, '[data-save]');
    expect(svc.act).toHaveBeenCalledTimes(1);
    resolve({ ok: false, message: '未写入' });
    await flush();
    expect(saveBtn?.disabled).toBe(false);
    expect(el.querySelector('.bzhm-wb-bill-qa-err')?.textContent).toBe('未写入');
    expect(el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-amount')?.value).toBe('10');
    expect(el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-merchant')?.value).toBe('店');
  });

  it('再记一笔：回到表单、金额商户清空、保留收支类型与分类；完整记账走 open-entry', async () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    click(el, '[data-chip="cat_food"]');
    setVal(el, '.bzhm-wb-bill-qa-amount', '10');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '店');
    click(el, '[data-save]');
    await flush();
    click(el, '[data-again]');
    expect(el.querySelector('[data-pane="form"]')?.hasAttribute('hidden')).toBe(false);
    expect(el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-amount')?.value).toBe('');
    expect(el.querySelector('.bzhm-wb-bill-chip.is-on')?.textContent).toContain('餐饮');
    click(el, '[data-open-entry]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'open-entry');
  });

  it('回车提交；金额输入过滤非法字符', () => {
    const { el, svc } = mount('bill-quick-add', okSnap());
    setVal(el, '.bzhm-wb-bill-qa-amount', '1a2.5.6');
    expect(el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-amount')?.value).toBe('12.56');
    setVal(el, '.bzhm-wb-bill-qa-merchant', '店');
    el.querySelector('.bzhm-wb-bill-qa-merchant')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({ amount: 12.56 }));
  });

  it('数据刷新整卡重挂时，正在填的金额、商户、展开状态都还在', () => {
    const def = BILL_WIDGETS.find((d) => d.id === 'bill-quick-add')!;
    const h = makeCtx(okSnap(), { ...defDefaults('bill-quick-add') });
    def.mount(h.ctx);
    setVal(h.el, '.bzhm-wb-bill-qa-amount', '42');
    setVal(h.el, '.bzhm-wb-bill-qa-merchant', '超市');
    click(h.el, '[data-more]');
    // 模拟 service 刷新：同一 el 重新 mount，新 ctx 对象
    const ctx2 = { ...h.ctx, data: { bill: okSnap() } as WorkbenchData };
    def.mount(ctx2);
    expect(h.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-amount')?.value).toBe('42');
    expect(h.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-merchant')?.value).toBe('超市');
    expect(h.el.querySelector('.bzhm-wb-bill-qa-more')?.hasAttribute('hidden')).toBe(false);
    h.cleanups.forEach((fn) => fn());
  });

  it('卡片壳被其它状态覆写后重挂：重建表单而不是拿旧状态套空壳', () => {
    const def = BILL_WIDGETS.find((d) => d.id === 'bill-quick-add')!;
    const h = makeCtx(okSnap(), { ...defDefaults('bill-quick-add') });
    def.mount(h.ctx);
    h.cleanups.forEach((fn) => fn());
    // 模拟切到「插件未启用」把卡片内容冲掉
    h.el.replaceChildren();
    const ctx2 = { ...h.ctx, data: { bill: okSnap() } as WorkbenchData };
    def.mount(ctx2);
    expect(h.el.querySelector('.bzhm-wb-bill-qa-amount')).toBeTruthy();
    expect(h.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-qa-amount')?.value).toBe('');
    h.cleanups.forEach((fn) => fn());
  });

  it('卸载清理后点击不再触发动作，避免监听器叠加', () => {
    const { el, svc, cleanups } = mount('bill-quick-add', okSnap());
    cleanups.forEach((fn) => fn());
    setVal(el, '.bzhm-wb-bill-qa-amount', '10');
    click(el, '[data-save]');
    expect(svc.act).not.toHaveBeenCalled();
  });

  it('空账本能直接记第一笔', async () => {
    const snap = emptyBillSnap('empty');
    const { el, svc } = mount('bill-quick-add', snap);
    expect(el.querySelector('.bzhm-wb-bill-qa-amount')).toBeTruthy();
    setVal(el, '.bzhm-wb-bill-qa-amount', '15');
    click(el, '[data-save]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'add-txn', expect.objectContaining({ amount: 15, merchant: '支出' }));
    await flush();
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

  it('没有总预算但有分类预算：逐项列分类进度，不再假装 0% 或拿分类预算当总预算', () => {
    const snap = okSnap();
    snap.budget = 0;
    snap.budgets = [
      { categoryId: 'cat_food', name: '餐饮', limit: 200, spent: 150 },
      { categoryId: 'cat_shopping', name: '购物', limit: 300, spent: 330 },
    ];
    const { el } = mount('bill-budget', snap);
    expect(el.textContent).toContain('分类预算');
    expect(el.querySelectorAll('.bzhm-wb-bill-cbud')).toHaveLength(2);
    expect(el.textContent).toContain('餐饮');
    expect(el.textContent).toContain('¥150 / ¥200');
    expect(el.textContent).toContain('剩 ¥50');
    expect(el.textContent).toContain('超 ¥30');
    expect(el.querySelectorAll('.bzhm-wb-bill-cbud .is-over').length).toBeGreaterThan(0);
  });

  it('总预算与分类预算都没有：诚实空态', () => {
    const snap = okSnap();
    snap.budget = 0;
    snap.budgets = [];
    const { el } = mount('bill-budget', snap);
    expect(el.textContent).toContain('还没有设置分类预算');
    expect(el.querySelector('.bzhm-wb-bill-budget-bar')).toBeNull();
  });
});

describe('bill-pending', () => {
  it('渲染待审核行，行内确认 / 忽略走真实接口，「去审核」打开真实审核页', () => {
    const { el, svc } = mount('bill-pending', okSnap());
    expect(el.textContent).toContain('饿了么');
    expect(el.textContent).toContain('外卖');
    expect(el.querySelector('[data-action="confirm"]')).toBeNull();
    click(el, '[data-pend="ok"]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'confirm-pending', { id: 't1' });
    click(el, '[data-pend="no"]');
    expect(svc.act).toHaveBeenCalledWith('bill', 'ignore-pending', { id: 't1' });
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
    expect(el.textContent).toContain('昨天');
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
    cleanups.forEach((fn) => fn());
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
    expect(el.textContent).toContain('结余');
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

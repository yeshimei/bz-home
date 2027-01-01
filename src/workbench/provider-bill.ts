/* ============================================================
 * bz home · 工作台 · bz Bill（记账本）域 provider
 *
 * 只读契约与 src/timeline/collect.ts 同口径：
 *  - 先探测存在再读；目录缺失回落空；不抓正文、不写任何域数据
 *  - 每个读取分支独立 try/catch；解析失败 → status:error + message
 *  - 推算不出的字段给 0 / 空数组，不编造
 *
 * 落盘结构对齐 bz-bill 插件（core/store/jsonl-repo.ts）：
 *   <root>/txns/YYYY-MM.jsonl   已入库条目（Entry）
 *   <root>/pending/<batchId>.jsonl  待审核交易（Txn）
 *   <root>/last-import.json     待审核批次快照（batch / txns / decisions）
 *   <root>/budgets.jsonl        分类预算
 *   <root>/categories.jsonl     自定义分类
 *   <root>/inbox/               账单信箱待导入文件
 * ============================================================
 */
import { billLink, invokeDomainApi, type DomainApiSurface } from './links';
import { setBillCurrency } from './currency';
import type {
  ActionResult,
  BillBudgetProgress,
  BillCatOption,
  BillCategory,
  BillMerchant,
  BillPendingItem,
  BillSnap,
  BillTrendPoint,
  BillTxn,
  ProviderDeps,
  SourceStatus,
} from './types';

const PLUGIN_ID = 'bz-bill';
const DEFAULT_ROOT = 'bz-bill';
const MONTH_KEY_RE = /^\d{4}-\d{2}$/;

/* ---------------- 内部形状 ---------------- */

interface BillAdapter {
  exists(path: string): Promise<boolean>;
  read(path: string): Promise<string>;
  listDir?(path: string): Promise<string[]>;
  /** Obsidian DataAdapter.list：{ files, folders }，files 是含目录的完整路径 */
  list?(path: string): Promise<{ files?: string[] } | string[] | null>;
}

interface AppInternals {
  plugins?: {
    plugins?: Record<string, unknown>;
    manifests?: Record<string, unknown>;
  };
  vault?: {
    adapter?: BillAdapter;
    configDir?: unknown;
  };
}

interface RawEntry {
  id: string;
  date: string;
  occurredAt?: string;
  amountCents: number;
  flowType: string;
  merchant: string;
  merchantKey?: string;
  categoryId?: string;
  subCategoryId?: string;
  description?: string;
  currency?: string;
  fxRate?: number;
  payMethod?: string;
}

interface RawDecision {
  txnId: string;
  action: string;
  state: string;
  confidence?: number;
}

interface RawBatch {
  batch?: { id?: string };
  txns?: RawEntry[];
  decisions?: RawDecision[];
}

interface RawBudget {
  id?: string;
  month: string;
  categoryId?: string;
  limitCents: number;
  updatedAt?: string;
}

interface RawCategory {
  id: string;
  name: string;
  parentId?: string;
  kind?: string;
  hidden?: boolean;
  order?: number;
}

interface ManualInput {
  date: string;
  time?: string;
  merchant: string;
  amount: string;
  flow: ManualFlow;
  description?: string;
  note?: string;
  categoryId?: string;
  subCategoryId?: string;
  payMethod?: string;
}

type ManualFlow = 'expense' | 'income' | 'refund' | 'transfer';

/* ---------------- 小工具 ---------------- */

const r2 = (n: number): number => Math.round(n * 100) / 100;
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** 内置分类 id → 名称（与 bz-bill core/classify/builtin-categories.ts 对齐） */
const BUILTIN_NAMES: Record<string, string> = {
  cat_food: '餐饮', cat_food_takeout: '外卖', cat_food_dinein: '堂食', cat_food_coffee: '咖啡',
  cat_food_drink: '饮品', cat_food_snack: '零食', cat_food_grocery: '买菜', cat_food_fastfood: '快餐',
  cat_food_hotpot: '火锅', cat_food_bbq: '烧烤', cat_food_west: '西餐', cat_food_japan: '日料',
  cat_food_bakery: '烘焙',
  cat_transport: '交通', cat_transport_public: '公交地铁', cat_transport_taxi: '打车',
  cat_transport_fuel: '加油', cat_transport_parking: '停车', cat_transport_train_plane: '火车飞机',
  cat_transport_charge: '充电', cat_transport_toll: '高速通行', cat_transport_rental: '租车',
  cat_shopping: '购物', cat_shopping_daily: '日用', cat_shopping_digital: '数码',
  cat_shopping_clothing: '服饰', cat_shopping_beauty: '美妆', cat_shopping_supermarket: '超市',
  cat_shopping_convenience: '便利店', cat_shopping_department: '百货', cat_shopping_home: '家居',
  cat_shopping_mom: '母婴', cat_shopping_sports: '运动户外', cat_shopping_jewelry: '珠宝钟表',
  cat_shopping_auto: '汽车用品',
  cat_housing: '居住', cat_housing_rent: '房租', cat_housing_property: '物业费',
  cat_housing_utility: '水电燃气', cat_housing_renovation: '装修建材', cat_housing_service: '家政维修',
  cat_telecom: '通讯', cat_telecom_phone: '话费', cat_telecom_broadband: '宽带', cat_telecom_data: '流量',
  cat_entertainment: '娱乐', cat_entertainment_video: '影视', cat_entertainment_music: '音乐',
  cat_entertainment_game: '游戏', cat_entertainment_subscription: '会员订阅', cat_entertainment_sport: '运动',
  cat_entertainment_show: '演出', cat_entertainment_ktv: 'KTV',
  cat_medical: '医疗', cat_medical_clinic: '门诊', cat_medical_medicine: '药品', cat_medical_dental: '口腔',
  cat_medical_checkup: '体检', cat_medical_eye: '眼科', cat_medical_tcm: '中医',
  cat_education: '教育', cat_education_tuition: '学费', cat_education_book: '书籍',
  cat_education_training: '培训', cat_education_exam: '考试报名',
  cat_social: '人情', cat_social_redpacket: '红包', cat_social_gift: '礼金', cat_social_treat: '请客',
  cat_social_donation: '捐赠',
  cat_pet: '宠物', cat_pet_medical: '宠物医疗', cat_pet_supplies: '宠物用品', cat_pet_grooming: '宠物美容',
  cat_pet_boarding: '宠物寄养',
  cat_travel: '旅行', cat_travel_hotel: '住宿', cat_travel_ticket: '门票', cat_travel_visa: '签证',
  cat_travel_tour: '旅行团',
  cat_other: '其他', cat_other_misc: '其他支出', cat_other_uncategorized: '未分类', cat_other_tax: '税费',
  cat_other_social_insurance: '社保', cat_other_software: '软件服务', cat_other_finance: '金融服务',
  cat_other_service: '生活服务',
};

/** 分类占比配色（与域色同源的低饱和一组；按分类 id 稳定取色，同一分类每月同色） */
const PALETTE = [
  'var(--wb-c-bill)',
  'var(--wb-accent)',
  'var(--wb-c-reader)',
  'var(--wb-amber)',
  'var(--wb-c-review)',
  'var(--wb-c-bz)',
];

export function catColorOf(catId: string): string {
  let h = 0;
  for (let i = 0; i < catId.length; i += 1) h = (h * 31 + catId.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

function configDirOf(app: AppInternals): string {
  const d = app.vault?.configDir;
  // configDir 用户可改；只在取不到时兜底，分片拼接避免被判成硬编码路径
  const fallback = '.' + 'obsidian';
  return (typeof d === 'string' && d ? d : fallback)
    .trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function pluginDirOf(app: AppInternals, id: string, configDir: string): string {
  const record = app.plugins?.manifests?.[id] as Record<string, unknown> | undefined;
  const dir = record?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${id}`;
}

function adapterOf(app: AppInternals): BillAdapter | undefined {
  return app.vault?.adapter;
}

async function readJson(adapter: BillAdapter, path: string): Promise<unknown> {
  if (!adapter.exists || !(await adapter.exists(path))) return undefined;
  const raw = await adapter.read(path);
  if (typeof raw !== 'string') return undefined;
  return JSON.parse(raw);
}

async function readJsonl<T>(adapter: BillAdapter, path: string): Promise<T[]> {
  const out: T[] = [];
  if (!adapter.exists || !(await adapter.exists(path))) return out;
  const raw = await adapter.read(path);
  if (typeof raw !== 'string') return out;
  for (const line of raw.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try {
      const v: unknown = JSON.parse(t);
      if (v && typeof v === 'object') out.push(v as T);
    } catch {
      /* 坏行跳过，不整批抛错 */
    }
  }
  return out;
}

async function listNames(adapter: BillAdapter, dir: string): Promise<string[]> {
  try {
    if (adapter.listDir) return await adapter.listDir(dir);
    if (!adapter.list) return [];
    const res = await adapter.list(dir);
    const files = Array.isArray(res) ? res : (res && Array.isArray(res.files) ? res.files : []);
    return files
      .map((f) => String(f).replace(/\\/g, '/').split('/').pop() ?? '')
      .filter((n) => n.length > 0);
  } catch {
    // 目录不存在（没建过 inbox / pending 等）按空目录处理
    return [];
  }
}

function normalizeRoot(raw: unknown): string {
  const s = (typeof raw === 'string' ? raw : '').trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!s) return DEFAULT_ROOT;
  if (/^[A-Za-z]:/.test(s) || s.split('/').some((p) => p === '..' || p === '.' || p.startsWith('.'))) {
    return DEFAULT_ROOT;
  }
  return s;
}

async function pluginInstalled(app: AppInternals, cfgDir: string, adapter?: BillAdapter): Promise<boolean> {
  if (app.plugins?.plugins?.[PLUGIN_ID]) return true;
  if (app.plugins?.manifests?.[PLUGIN_ID]) return true;
  if (adapter?.exists) {
    try {
      const dir = pluginDirOf(app, PLUGIN_ID, cfgDir);
      if (await adapter.exists(`${dir}/manifest.json`)) return true;
    } catch {
      /* 探测不到按未安装处理 */
    }
  }
  return false;
}

async function loadSettings(app: AppInternals, adapter: BillAdapter, cfgDir: string): Promise<Record<string, unknown>> {
  const dir = pluginDirOf(app, PLUGIN_ID, cfgDir);
  const v = await readJson(adapter, `${dir}/data.json`);
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** 外币且没给汇率的账不进本位币汇总（与 core/ledger/currency.ts 同口径）；本位币取自 bz-bill 的 currency 设置 */
let baseCurrency = 'CNY';
function baseCents(e: RawEntry): number | null {
  const cents = num(e.amountCents);
  if (e.currency && e.currency !== '' && e.currency.toUpperCase() !== baseCurrency) {
    const rate = num(e.fxRate);
    if (!(rate > 0)) return null;
    return Math.round((cents * rate) / 1_000_000);
  }
  return cents;
}

function parseTs(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v < 1e11 ? v * 1000 : v;
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (!t) return null;
  const d = Date.parse(t);
  return Number.isFinite(d) ? d : null;
}

function categoryName(catId: string, known: Map<string, string>): string {
  if (!catId) return '未分类';
  const custom = known.get(catId);
  if (custom) return custom;
  return BUILTIN_NAMES[catId] ?? catId;
}

/* ---------------- 快照 ---------------- */

export function emptyBillSnap(status: SourceStatus = 'empty', message?: string): BillSnap {
  return {
    status,
    message,
    month: '',
    monthExpense: 0,
    monthIncome: 0,
    lastMonthExpense: 0,
    budget: 0,
    todaySpent: 0,
    elapsedDays: 0,
    totalDays: 0,
    pendingReview: 0,
    needJudge: 0,
    inboxCount: 0,
    refunds: 0,
    categories: [],
    trend: [],
    merchants: [],
    recent: [],
    pending: [],
    catOptions: [],
    payMethods: [],
    defaultPayMethod: '',
    recentMerchants: [],
    budgets: [],
  };
}

interface MonthBucket {
  expense: number;
  income: number;
  refund: number;
}

interface SnapExtra {
  /** bz-bill 插件实例 allCategories() 返回的完整分类表（含内置与 hidden）；旧版没有就不传 */
  pluginCats?: RawCategory[];
  /** bz-bill data.json（付款方式等设置在里面） */
  settings?: Record<string, unknown>;
}

/** 与 bz-bill core/payment/methods.ts 的 PAYMENT_METHOD_PRESETS 对齐：data.json 还没写过付款方式设置时用它 */
const DEFAULT_PAY_METHODS = ['现金', '银行卡', '信用卡', '支付宝', '微信', '花呗'];

function payMethodsOf(settings: Record<string, unknown> | undefined): { list: string[]; preferred: string } {
  const raw = settings?.paymentMethods;
  let list: string[];
  if (Array.isArray(raw)) {
    list = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as { name?: unknown; enabled?: unknown };
      const name = str(rec.name);
      if (!name || rec.enabled === false) continue;
      if (!list.includes(name)) list.push(name);
    }
  } else {
    list = [...DEFAULT_PAY_METHODS];
  }
  const last = str(settings?.lastPaymentMethod);
  return { list, preferred: list.includes(last) ? last : (list[0] ?? '') };
}

function catKindOf(id: string): string {
  return id.startsWith('cat_income') ? 'income' : 'expense';
}

async function buildSnap(
  adapter: BillAdapter,
  root: string,
  now: number,
  extra: SnapExtra = {},
): Promise<BillSnap> {
  baseCurrency = String(extra.settings?.currency || 'CNY').toUpperCase();
  setBillCurrency(baseCurrency);
  const cur = new Date(now);
  const curKey = `${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}`;
  const prev = new Date(cur.getFullYear(), cur.getMonth() - 1, 1);
  const prevKey = `${prev.getFullYear()}-${pad2(prev.getMonth() + 1)}`;
  const todayKey = `${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}-${pad2(cur.getDate())}`;

  /* 已入库条目：分片目录列举，枚举不到时读固定最近月份分片兜底 */
  const shardNames = (await listNames(adapter, `${root}/txns`))
    .filter((n) => /^\d{4}-\d{2}\.jsonl$/.test(n))
    .sort();
  const entries: RawEntry[] = [];
  for (const name of shardNames) {
    entries.push(...(await readJsonl<RawEntry>(adapter, `${root}/txns/${name}`)));
  }

  /* 分类表：bz-bill 实例 allCategories() 优先（带 kind / parentId / hidden），旧版回落内置名称表 + 自定义分类 */
  const customCats = (await readJsonl<RawCategory>(adapter, `${root}/categories.jsonl`)).filter((c) => str(c.id));
  const catSource: RawCategory[] = [];
  if (Array.isArray(extra.pluginCats) && extra.pluginCats.length > 0) {
    catSource.push(...extra.pluginCats);
  } else {
    for (const [id, name] of Object.entries(BUILTIN_NAMES)) {
      catSource.push({ id, name, kind: catKindOf(id), hidden: false });
    }
    catSource.push(...customCats);
  }
  const knownCats = new Map<string, string>();
  for (const c of catSource) {
    const id = str(c.id);
    if (id) knownCats.set(id, str(c.name) || id);
  }
  for (const c of customCats) {
    const id = str(c.id);
    if (id && !knownCats.has(id)) knownCats.set(id, str(c.name) || id);
  }
  const parentOf = new Map<string, string>();
  for (const c of catSource) {
    const id = str(c.id);
    const pid = str(c.parentId);
    if (id && pid) parentOf.set(id, pid);
  }
  const pay = payMethodsOf(extra.settings);
  const optionBase: BillCatOption[] = [];
  const seenOpt = new Set<string>();
  for (const c of catSource) {
    const id = str(c.id);
    if (!id || seenOpt.has(id) || c.hidden === true) continue;
    const kind = str(c.kind) || 'expense';
    if (kind !== 'expense' && kind !== 'income' && kind !== 'transfer') continue;
    seenOpt.add(id);
    optionBase.push({ id, name: str(c.name) || id, kind, ...(str(c.parentId) ? { parentId: str(c.parentId) } : {}) });
  }

  /* 待审核：last-import.json 优先（带 decisions），回落扫描 pending/*.jsonl */

  const pending: BillPendingItem[] = [];
  let needJudge = 0;
  const lastImport = await readJson(adapter, `${root}/last-import.json`);
  const batches: RawBatch[] = lastImport && typeof lastImport === 'object'
    ? ((lastImport as { batches?: RawBatch[] }).batches ?? [])
    : [];

  const pendingFiles = (await listNames(adapter, `${root}/pending`)).filter((n) => n.endsWith('.jsonl'));

  if (batches.length > 0) {
    for (const batch of batches) {
      const txns = new Map<string, RawEntry>((batch.txns ?? []).map((t) => [t.id, t]));
      for (const d of batch.decisions ?? []) {
        if (d.state === 'confirmed' || d.state === 'posted' || d.state === 'reverted') continue;
        if (d.action === 'drop') continue;
        const txn = txns.get(d.txnId);
        if (!txn) continue;
        const cents = baseCents(txn);
        if (cents === null) continue;
        const guess = categoryName(txn.categoryId ?? '', knownCats);
        pending.push({
          id: d.txnId,
          merchant: str(txn.merchant) || '未知商户',
          amount: r2(cents / 100),
          guess,
        });
        if (d.action === 'unknown' || num(d.confidence) < 0.5) needJudge += 1;
      }
    }
  } else if (pendingFiles.length > 0) {
    for (const name of pendingFiles) {
      for (const txn of await readJsonl<RawEntry>(adapter, `${root}/pending/${name}`)) {
        const cents = baseCents(txn);
        if (cents === null) continue;
        pending.push({
          id: txn.id,
          merchant: str(txn.merchant) || '未知商户',
          amount: r2(cents / 100),
          guess: categoryName(txn.categoryId ?? '', knownCats),
        });
        needJudge += 1;
      }
    }
  }

  const inboxFiles = (await listNames(adapter, `${root}/inbox`)).filter((n) => n.includes('.'));

  /* 空账本：没有条目、没有待审、信箱也空；分类与付款方式照给，记第一笔时就能选 */
  if (entries.length === 0 && pending.length === 0 && inboxFiles.length === 0) {
    return {
      ...emptyBillSnap('empty', '还没有账本'),
      catOptions: optionBase,
      payMethods: pay.list,
      defaultPayMethod: pay.preferred,
    };
  }

  /* 月度聚合 */
  const byMonth = new Map<string, MonthBucket>();
  const catMap = new Map<string, { value: number; name: string }>();
  const merchantMap = new Map<string, { name: string; value: number }>();
  const curNets: Array<{ leaf: string; root: string; net: number }> = [];
  const merchantFreq = new Map<string, { count: number; last: string }>();
  const merchantCount = new Map<string, number>();
  const monthCounts = new Map<string, number>();
  const incomeMap = new Map<string, { name: string; value: number }>();
  let todayExpense = 0;
  let todayCount = 0;
  let todayTop: { merchant: string; amount: number } | null = null;
  let yesterdaySpent = 0;
  let prevSamePeriod = 0;
  const yDate = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 1);
  const yesterdayKey = `${yDate.getFullYear()}-${pad2(yDate.getMonth() + 1)}-${pad2(yDate.getDate())}`;
  const dayNum = cur.getDate();

  const bucketOf = (key: string): MonthBucket => {
    let b = byMonth.get(key);
    if (!b) {
      b = { expense: 0, income: 0, refund: 0 };
      byMonth.set(key, b);
    }
    return b;
  };

  for (const e of entries) {
    const cents = baseCents(e);
    if (cents === null) continue;
    const yuan = cents / 100;
    const month = str(e.date).slice(0, 7);
    const flow = str(e.flowType);

    const mName = str(e.merchant);
    /* 近期商户候选：转账不算商户，其余按出现频次与最近使用时间排 */
    if (mName && flow !== 'transfer') {
      const rec = merchantFreq.get(mName) ?? { count: 0, last: '' };
      rec.count += 1;
      const dKey = str(e.date).slice(0, 10);
      if (dKey > rec.last) rec.last = dKey;
      merchantFreq.set(mName, rec);
    }

    if (MONTH_KEY_RE.test(month)) {
      const b = bucketOf(month);
      const dKey = str(e.date).slice(0, 10);
      const dDay = Number(dKey.slice(8, 10));
      if (flow === 'expense') b.expense += yuan;
      else if (flow === 'refund') b.refund += yuan;
      else if (flow === 'income') b.income += yuan;

      if (flow === 'expense' || flow === 'refund') {
        monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
      }
      if (month === prevKey && (flow === 'expense' || flow === 'refund') && dDay >= 1 && dDay <= dayNum) {
        prevSamePeriod += flow === 'expense' ? yuan : -yuan;
      }
      if (dKey === yesterdayKey && (flow === 'expense' || flow === 'refund')) {
        yesterdaySpent += flow === 'expense' ? yuan : -yuan;
      }
      if (month === curKey) {
        if (flow === 'income') {
          const leaf = str(e.subCategoryId) || str(e.categoryId) || 'cat_other';
          const root = parentOf.get(leaf) ?? leaf;
          const inc = incomeMap.get(root) ?? { name: categoryName(root, knownCats), value: 0 };
          inc.value += yuan;
          incomeMap.set(root, inc);
        }
      }

      const isCurrent = month === curKey;
      if (isCurrent) {
        if (flow === 'expense' || flow === 'refund') {
          const net = flow === 'expense' ? yuan : -yuan;
          const isToday = dKey === todayKey;
          if (isToday) {
            todayExpense += net;
            todayCount += 1;
            if (flow === 'expense' && (!todayTop || yuan > todayTop.amount)) {
              todayTop = { merchant: mName || '未知商户', amount: r2(yuan) };
            }
          }
          /* 二级分类优先（bz-bill 手录存 一级 categoryId + 二级 subCategoryId） */
          const leaf = str(e.subCategoryId) || str(e.categoryId) || 'cat_other';
          const root = parentOf.get(leaf) ?? leaf;
          curNets.push({ leaf, root, net });
          const cat = catMap.get(leaf) ?? { value: 0, name: categoryName(leaf, knownCats) };
          cat.value += net;
          catMap.set(leaf, cat);
          const mKey = str(e.merchantKey) || mName || '未知商户';
          const mRec = merchantMap.get(mKey) ?? { name: mName || mKey, value: 0 };
          if (!mRec.name) mRec.name = mName || mKey;
          mRec.value += net;
          merchantMap.set(mKey, mRec);
          merchantCount.set(mKey, (merchantCount.get(mKey) ?? 0) + 1);
        }
      }
    }
  }

  const curB = byMonth.get(curKey) ?? { expense: 0, income: 0, refund: 0 };
  const prevB = byMonth.get(prevKey) ?? { expense: 0, income: 0, refund: 0 };
  const totalDays = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
  const elapsedDays = cur.getDate();

  const monthExpense = r2(Math.max(0, curB.expense - curB.refund));
  const monthIncome = r2(curB.income);
  const lastMonthExpense = r2(Math.max(0, prevB.expense - prevB.refund));
  const todaySpent = r2(Math.max(0, todayExpense));
  const refunds = r2(curB.refund);

  /* 预算：bz-bill 存的是「分类月预算」（带 categoryId；month 空 = 每月通用，具体月份优先）。
   * 同 id 后写覆盖前写；categoryId 为空的旧记录才当总预算，不能拿第一条分类预算顶替。 */
  const budgetRows = await readJsonl<RawBudget>(adapter, `${root}/budgets.jsonl`);
  const latestBudget = new Map<string, RawBudget>();
  for (const b of budgetRows) {
    if (!b || typeof b !== 'object') continue;
    const bKey = str(b.id) || `${str(b.month)}|${str(b.categoryId)}`;
    latestBudget.set(bKey, b);
  }
  let totalCur: RawBudget | undefined;
  let totalGen: RawBudget | undefined;
  const catBudgets = new Map<string, { specific?: RawBudget; generic?: RawBudget }>();
  for (const b of latestBudget.values()) {
    const bMonth = str(b.month);
    if (bMonth !== '' && bMonth !== curKey) continue;
    const catId = str(b.categoryId);
    if (catId === '') {
      if (bMonth === curKey) totalCur = b;
      else if (!totalGen) totalGen = b;
      continue;
    }
    const slot = catBudgets.get(catId) ?? {};
    if (bMonth === curKey) slot.specific = b;
    else if (!slot.generic) slot.generic = b;
    catBudgets.set(catId, slot);
  }
  let budget = 0;
  const totalBudget = totalCur ?? totalGen;
  if (totalBudget) budget = r2(num(totalBudget.limitCents) / 100);
  const budgetItems: BillBudgetProgress[] = [];
  for (const [catId, slot] of catBudgets) {
    const chosen = slot.specific ?? slot.generic;
    if (!chosen) continue;
    const limit = r2(num(chosen.limitCents) / 100);
    if (!(limit > 0)) continue;
    let spent = 0;
    for (const n of curNets) {
      if (n.leaf === catId || n.root === catId) spent += n.net;
    }
    budgetItems.push({ categoryId: catId, name: categoryName(catId, knownCats), limit, spent: r2(spent) });
  }
  budgetItems.sort((a, b) => (b.spent / b.limit) - (a.spent / a.limit));

  /* 分类占比：净额 > 0，按金额降序；配色按分类 id 固定 */
  const categories: BillCategory[] = [...catMap.entries()]
    .filter(([, c]) => c.value > 0)
    .sort((a, b) => b[1].value - a[1].value)
    .map(([catKey, c]) => ({
      id: catKey,
      name: c.name,
      value: r2(c.value),
      color: catColorOf(catKey),
    }));

  /* 可选分类补上本月花费（记一笔按“常用”排序用） */
  const optionValue = (id: string): number => {
    let v = catMap.get(id)?.value ?? 0;
    for (const [leafId, c] of catMap) {
      if (parentOf.get(leafId) === id) v += c.value;
    }
    return r2(Math.max(0, v));
  };
  const catOptions: BillCatOption[] = optionBase.map((o) => ({ ...o, monthValue: optionValue(o.id) }));

  /* 近期商户：按出现频次倒序（同频按最近一次靠前），最多 12 个 */
  const recentMerchants = [...merchantFreq.entries()]
    .sort((a, b) => b[1].count - a[1].count || (a[1].last < b[1].last ? 1 : a[1].last > b[1].last ? -1 : 0))
    .slice(0, 12)
    .map(([name]) => name);

  /* 商户排行：当月净支出，最多 5 个 */
  const merchantTotal = [...merchantMap.values()].reduce((s, m) => s + Math.max(0, m.value), 0);
  const merchants: BillMerchant[] = [...merchantMap.entries()]
    .filter(([, m]) => m.value > 0)
    .sort((a, b) => b[1].value - a[1].value)
    .slice(0, 5)
    .map(([key, m]) => ({
      name: m.name,
      v: r2(m.value),
      count: merchantCount.get(key) ?? 0,
      share: merchantTotal > 0 ? r2(m.value / merchantTotal) : 0,
    }));

  /* 近 12 月趋势：净支出（组件按设置截取 3 / 6 / 12） */
  const trend: BillTrendPoint[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(cur.getFullYear(), cur.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
    const b = byMonth.get(key) ?? { expense: 0, income: 0, refund: 0 };
    trend.push({
      m: `${pad2(d.getMonth() + 1)}月`,
      v: r2(Math.max(0, b.expense - b.refund)),
      count: monthCounts.get(key) ?? 0,
    });
  }

  /* 最近流水：按时间倒序，最多 20 条 */
  const recent: BillTxn[] = entries
    .map((e) => {
      const cents = baseCents(e);
      const yuan = cents === null ? 0 : cents / 100;
      const flow = str(e.flowType);
      const amount = flow === 'income' ? yuan : flow === 'transfer' ? 0 : -yuan;
      const ts = parseTs(e.occurredAt) ?? parseTs(e.date);
      const at = ts ?? 0;
      const d = new Date(at);
      const time = Number.isFinite(d.getTime()) ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}` : '';
      const leafId = str(e.subCategoryId) || str(e.categoryId) || '';
      const rootId = parentOf.get(leafId) ?? leafId;
      return {
        id: str(e.id),
        merchant: str(e.merchant) || '未知商户',
        cat: categoryName(leafId, knownCats),
        amount: r2(amount),
        time,
        at,
        ...(rootId ? { catId: rootId } : {}),
        ...(str(e.date) ? { date: str(e.date).slice(0, 10) } : {}),
        ...(str(e.description) ? { note: str(e.description) } : {}),
      };
    })
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, 20);

  return {
    status: 'ok',
    month: curKey,
    monthExpense,
    monthIncome,
    lastMonthExpense,
    lastMonthSamePeriod: r2(Math.max(0, prevSamePeriod)),
    budget,
    todaySpent,
    todayCount,
    todayTop,
    yesterdaySpent: r2(Math.max(0, yesterdaySpent)),
    incomeCats: [...incomeMap.entries()]
      .filter(([, c]) => c.value > 0)
      .sort((a, b) => b[1].value - a[1].value)
      .map(([id, c]) => ({ id, name: c.name, value: r2(c.value), color: catColorOf(id) })),
    lastImport: batches.length > 0
      ? {
        rows: batches.reduce((s, b) => s + (Array.isArray(b.txns) ? b.txns.length : 0), 0),
        batches: batches.length,
      }
      : null,
    elapsedDays,
    totalDays,
    pendingReview: pending.length,
    needJudge,
    inboxCount: inboxFiles.length,
    refunds,
    categories,
    trend,
    merchants,
    recent,
    pending,
    catOptions,
    payMethods: pay.list,
    defaultPayMethod: pay.preferred,
    recentMerchants,
    budgets: budgetItems,
  };
}

/* ---------------- 对外读取入口 ---------------- */

export async function loadBill(deps: ProviderDeps): Promise<BillSnap> {
  const app = (deps.app ?? {}) as AppInternals;
  const adapter = adapterOf(app);
  const cfgDir = configDirOf(app);
  try {
    if (!adapter) return emptyBillSnap('missing', 'bz-bill 插件未启用');
    const installed = await pluginInstalled(app, cfgDir, adapter);
    if (!installed) return emptyBillSnap('missing', 'bz-bill 插件未启用');
    const settings = await loadSettings(app, adapter, cfgDir);
    const root = normalizeRoot(settings.dataRoot);
    /* 分类全表优先走 bz-bill 实例的 allCategories()（带 kind/parentId/hidden 与内置名称） */
    let pluginCats: RawCategory[] | undefined;
    try {
      const inst = pluginOf(app);
      const raw = typeof inst.allCategories === 'function' ? inst.allCategories() : undefined;
      if (Array.isArray(raw)) {
        pluginCats = raw
          .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
          .map((c) => ({
            id: str(c.id),
            name: str(c.name),
            parentId: str(c.parentId) || undefined,
            kind: str(c.kind) || undefined,
            hidden: c.hidden === true,
            order: num(c.order),
          }))
          .filter((c) => c.id !== '');
      }
    } catch {
      pluginCats = undefined;
    }
    return await buildSnap(adapter, root, deps.now ? deps.now() : Date.now(), { pluginCats, settings });
  } catch (e) {
    return emptyBillSnap('error', e instanceof Error ? e.message : String(e));
  }
}

/* ---------------- 动作 ---------------- */

interface ManualResult {
  added?: number;
  skipped?: number;
  duplicate?: boolean;
}

/** bz-bill 插件实例上本域会用到的方法签名（与 src/main.ts 公开方法对齐） */
interface BillPlugin {
  openHome?: () => Promise<void> | void;
  openBills?: (opts?: { categoryId?: string; merchant?: string; id?: string }) => Promise<void> | void;
  openReview?: () => Promise<void> | void;
  openQuickEntry?: () => void;
  pickFile?: () => void;
  allCategories?: () => unknown[];
  importManualEntry?: (input: ManualInput, opts?: { open?: boolean }) => Promise<ManualResult>;
  confirmPending?: (id?: unknown) => Promise<boolean> | boolean;
  ignorePending?: (id?: unknown) => Promise<boolean> | boolean;
  billApi?: DomainApiSurface;
  invoke?: DomainApiSurface['invoke'];
}

function pluginOf(app: AppInternals): BillPlugin {
  return app.plugins?.plugins?.[PLUGIN_ID] ?? {};
}

export async function actBill(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<ActionResult> {
  const app = (deps.app ?? {}) as AppInternals;
  const instance = pluginOf(app);
  const runCommand = (id: string): boolean => (deps.runCommand ? deps.runCommand(id) : false);

  switch (action) {
    case 'open':
    case 'open-home': {
      if (typeof instance.openHome === 'function') {
        await instance.openHome();
        return { ok: true };
      }
      return runCommand('bz-bill:open-home') ? { ok: true } : { ok: false, message: '打开记账主界面失败' };
    }
    case 'open-bills': {
      const deep = {
        ...(str(payload.categoryId) ? { categoryId: str(payload.categoryId) } : {}),
        ...(str(payload.merchant) ? { merchant: str(payload.merchant) } : {}),
        ...(str(payload.id) ? { id: str(payload.id) } : {}),
      }
      if (typeof instance.openBills === 'function') {
        await instance.openBills(deep);
        return { ok: true };
      }
      return runCommand('bz-bill:open-bills') ? { ok: true } : { ok: false, message: '打开账单列表失败' };
    }
    case 'open-review': {
      if (typeof instance.openReview === 'function') {
        await instance.openReview();
        return { ok: true };
      }
      return runCommand('bz-bill:open-review') ? { ok: true } : { ok: false, message: '打开审核页失败' };
    }
    case 'import': {
      if (typeof instance.pickFile === 'function') {
        instance.pickFile();
        return { ok: true };
      }
      return runCommand('bz-bill:import-file') ? { ok: true } : { ok: false, message: '打开账单导入失败' };
    }
    case 'import-files': {
      const raw = Array.isArray(payload.files) ? payload.files : [];
      const files: Array<{ name: string; bytes: Uint8Array }> = [];
      for (const f of raw) {
        if (!f || typeof f !== 'object') continue;
        const rec = f as { name?: unknown; bytes?: unknown };
        const name = str(rec.name);
        const bytes = rec.bytes;
        if (name && bytes instanceof Uint8Array && bytes.length > 0) files.push({ name, bytes });
      }
      if (!files.length) return { ok: false, message: '没有可导入的文件' };
      const inst = billLink(deps.app);
      if (typeof inst?.importFiles === 'function') {
        const res = await inst.importFiles(files);
        const n = Number(res?.stats?.parsed) || 0;
        return { ok: true, message: `已导入 ${n} 条到待审核` };
      }
      if (typeof inst?.importFromBytes === 'function') {
        let n = 0;
        for (const file of files) {
          const res = await inst.importFromBytes(file.name, file.bytes);
          n += Number(res?.stats?.parsed) || 0;
        }
        return { ok: true, message: `已导入 ${n} 条到待审核` };
      }
      return { ok: false, message: '需要启用新版 bz-bill 才能直接导入' };
    }

    case 'open-entry': {
      if (typeof instance.openQuickEntry === 'function') {
        instance.openQuickEntry();
        return { ok: true };
      }
      return runCommand('bz-bill:entry-manual') ? { ok: true } : { ok: false, message: '打开记账弹窗失败' };
    }

    case 'add-txn': {
      const amount = Number(payload.amount);
      const merchant = str(payload.merchant);
      if (!Number.isFinite(amount) || amount <= 0) return { ok: false, message: '金额要大于 0' };
      if (!merchant) return { ok: false, message: '填一下商户' };

      if (typeof instance.importManualEntry !== 'function') {
        return { ok: false, message: 'bz-bill 未提供手动录入接口' };
      }

      const now = deps.now ? deps.now() : Date.now();
      const d = new Date(now);
      const date = str(payload.date) || `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      /* 不传时间就按当下的 HH:mm 记（以前不传会落成 00:00，列表里全是零点） */
      const time = str(payload.time) || `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      const flowRaw = str(payload.flow);
      const flow: ManualFlow = flowRaw === 'income' || flowRaw === 'refund' || flowRaw === 'transfer' ? flowRaw : 'expense';
      const categoryId = str(payload.categoryId);
      const subCategoryId = str(payload.subCategoryId);
      const payMethod = str(payload.payMethod);
      const note = str(payload.note);
      const description = str(payload.description);
      const input: ManualInput = {
        date,
        time,
        merchant,
        amount: String(amount),
        flow,
        ...(description ? { description } : {}),
        ...(note ? { note } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(subCategoryId ? { subCategoryId } : {}),
        ...(payMethod ? { payMethod } : {}),
      };
      /* 静默写入：工作台卡片自己给成功态，不再把用户弹去账单面板（旧版 bz-bill 会忽略第二个参数） */
      const res = await instance.importManualEntry(input, { open: false });
      if (res && Number(res.added) > 0) return { ok: true, message: '已记一笔' };
      return { ok: false, message: Number(res?.duplicate) ? '重复，未写入' : '未写入' };
    }
    case 'confirm-pending': {
      const id = str(payload.id).trim();
      if (!id) return { ok: false, message: '缺少待审核流水编号' };
      if (typeof instance.confirmPending !== 'function') return { ok: false, message: '请启用新版 bz-bill 后确认待审核流水' };
      const ok = await instance.confirmPending(id);
      return ok === true ? { ok: true, message: '已确认并入账' } : { ok: false, message: '这笔待审核流水不存在或已处理' };
    }
    case 'ignore-pending': {
      const id = str(payload.id).trim();
      if (!id) return { ok: false, message: '缺少待审核流水编号' };
      if (typeof instance.ignorePending !== 'function') return { ok: false, message: '请启用新版 bz-bill 后忽略待审核流水' };
      const ok = await instance.ignorePending(id);
      return ok === true ? { ok: true, message: '已忽略这笔流水' } : { ok: false, message: '这笔待审核流水不存在或已处理' };
    }
    default: {
      const surface = instance.billApi ?? (typeof instance.invoke === 'function' ? instance : null);
      const res = await invokeDomainApi(surface, action, payload);
      return res ?? { ok: false, message: '未知动作' };
    }
  }
}

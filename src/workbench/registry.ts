/* ============================================================
 * bz home · 工作台 · 组件注册表
 * 六个域的组件定义汇总到一处；未知 id 永不注册。
 * ============================================================ */
import { DOMAIN_ORDER, PAID_DOMAINS, type Domain, type PaidDomain, type WorkbenchWidgetDef } from './types';
import { READER_WIDGETS } from './widgets-reader';
import { REVIEW_WIDGETS } from './widgets-review';
import { BILL_WIDGETS } from './widgets-bill';
import { SYNC_WIDGETS } from './widgets-sync';
import { HOME_WIDGETS } from './widgets-home';
import { BZ_WIDGETS } from './widgets-bz';
import { WIDGET_STATUS } from './status';

const PAID_SET: ReadonlySet<Domain> = new Set(PAID_DOMAINS);

function enrich(def: WorkbenchWidgetDef): WorkbenchWidgetDef {
  const status = def.status ?? WIDGET_STATUS[def.id];
  const requires = def.requires ?? (PAID_SET.has(def.domain) ? (def.domain as PaidDomain) : undefined);
  if (status === undefined && requires === undefined) return def;
  return { ...def, ...(requires ? { requires } : {}), ...(status !== undefined ? { status } : {}) };
}

export const ALL_WIDGETS: WorkbenchWidgetDef[] = [
  ...READER_WIDGETS,
  ...REVIEW_WIDGETS,
  ...BILL_WIDGETS,
  ...SYNC_WIDGETS,
  ...HOME_WIDGETS,
  ...BZ_WIDGETS,
].map(enrich);

const BY_ID = new Map<string, WorkbenchWidgetDef>();
for (const def of ALL_WIDGETS) if (!BY_ID.has(def.id)) BY_ID.set(def.id, def);

export const KNOWN_WIDGET_IDS: ReadonlySet<string> = new Set(BY_ID.keys());

export function widgetDef(id: string): WorkbenchWidgetDef | undefined {
  return BY_ID.get(id);
}

export function widgetsOf(domain: Domain): WorkbenchWidgetDef[] {
  return ALL_WIDGETS.filter((d) => d.domain === domain);
}

/** 画廊顺序：按域分组，域内按注册顺序 */
export function galleryWidgets(): Array<{ domain: Domain; defs: WorkbenchWidgetDef[] }> {
  return DOMAIN_ORDER.map((domain) => ({ domain, defs: widgetsOf(domain) })).filter((g) => g.defs.length > 0);
}

export const DOMAIN_LABEL: Record<Domain, string> = {
  reader: '读书',
  review: '复习',
  bill: '记账',
  sync: '同步',
  home: '首页',
  bz: 'BZ 工具',
};
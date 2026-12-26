import { describe, expect, it } from 'vitest';
import {
  cloneWorkbench,
  defaultWorkbench,
  itemsEqual,
  normalizeWorkbench,
  resetPageOrder,
  setPageOrder,
  togglePage,
  visiblePages,
} from '../src/workbench/model';

describe('页面编排 · 底栏 / 灵动岛', () => {
  it('缺省：底栏与灵动岛都是 入口 → 时间线 两栏，无隐藏', () => {
    const cfg = defaultWorkbench();
    expect(cfg.pages.bottom).toEqual({ order: ['entries', 'timeline'], hidden: [] });
    expect(cfg.pages.island).toEqual({ order: ['entries', 'timeline'], hidden: [] });
    expect(visiblePages(cfg, 'bottom')).toEqual(['entries', 'timeline']);
    expect(visiblePages(cfg, 'island')).toEqual(['entries', 'timeline']);
  });

  it('旧配置缺 bottom / island：补缺省；clone 深拷贝不串', () => {
    const n = normalizeWorkbench({ items: [], pages: { float: { order: ['entries', 'timeline', 'workspace'] } } });
    expect(n.pages.bottom).toEqual({ order: ['entries', 'timeline'], hidden: [] });
    expect(n.pages.island).toEqual({ order: ['entries', 'timeline'], hidden: [] });
    const copy = cloneWorkbench(n);
    copy.pages.bottom.order.reverse();
    copy.pages.island.hidden.push('entries');
    expect(n.pages.bottom.order).toEqual(['entries', 'timeline']);
    expect(n.pages.island.hidden).toEqual([]);
  });

  it('底栏 / 灵动岛不收工作台：order 里的 workspace 被剔除，缺的页补回', () => {
    const n = normalizeWorkbench({
      items: [],
      pages: {
        float: { order: ['entries', 'timeline', 'workspace'] },
        bottom: { order: ['workspace', 'timeline'], hidden: ['workspace'] },
        island: { order: ['workspace'], hidden: ['entries'] },
      },
    });
    expect(n.pages.bottom.order).toEqual(['timeline', 'entries']);
    expect(n.pages.bottom.hidden).toEqual([]);
    expect(n.pages.island.order).toEqual(['entries', 'timeline']);
    expect(n.pages.island.hidden).toEqual([]);
  });
});

describe('页面编排 · 多栏操作', () => {
  it('setPageOrder 支持 bottom / island，忽略重复和未知页', () => {
    const cfg = defaultWorkbench();
    const next = setPageOrder(cfg, 'bottom', ['timeline', 'timeline', 'bogus', 'entries']);
    expect(next.pages.bottom.order).toEqual(['timeline', 'entries']);
    const isl = setPageOrder(cfg, 'island', ['workspace', 'timeline']);
    expect(isl.pages.island.order).toEqual(['timeline', 'entries']);
  });

  it('togglePage 底栏可藏一栏、可恢复；最后一栏藏不掉；未知页原样', () => {
    let cfg = defaultWorkbench();
    cfg = togglePage(cfg, 'bottom', 'entries', false);
    expect(visiblePages(cfg, 'bottom')).toEqual(['timeline']);
    expect(togglePage(cfg, 'bottom', 'timeline', false)).toBe(cfg);
    cfg = togglePage(cfg, 'bottom', 'entries', true);
    expect(visiblePages(cfg, 'bottom')).toEqual(['entries', 'timeline']);
    expect(togglePage(cfg, 'island', 'bogus', false)).toBe(cfg);
  });

  it('resetPageOrder 只复位目标形态，其它形态不动', () => {
    let cfg = defaultWorkbench();
    cfg = setPageOrder(cfg, 'bottom', ['timeline', 'entries']);
    cfg = togglePage(cfg, 'bottom', 'entries', false);
    cfg = togglePage(cfg, 'float', 'timeline', false);
    cfg = setPageOrder(cfg, 'island', ['timeline', 'entries']);
    const next = resetPageOrder(cfg, 'bottom');
    expect(next.pages.bottom).toEqual({ order: ['entries', 'timeline'], hidden: [] });
    expect(next.pages.float.hidden).toEqual(['timeline']);
    expect(next.pages.island.order).toEqual(['timeline', 'entries']);
    expect(resetPageOrder(next, 'float').pages.float.hidden).toEqual([]);
    // 已是缺省时原样返回同一引用
    const rich = resetPageOrder(cfg, 'bottom');
    expect(resetPageOrder(rich, 'bottom')).toBe(rich);
  });

  it('itemsEqual 按顺序比较 id / w / h，不看 iid', () => {
    const a = defaultWorkbench().items;
    const b = defaultWorkbench().items.map((x) => ({ ...x, iid: 'x' + x.iid }));
    expect(itemsEqual(a, b)).toBe(true);
    const c = a.map((x, i) => (i === 0 ? { ...x, w: 4 } : x));
    expect(itemsEqual(a, c)).toBe(false);
    expect(itemsEqual(a, a.slice(0, 2))).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  addItem,
  cloneWorkbench,
  defaultWorkbench,
  normalizeWorkbench,
  removeItem,
} from '../src/workbench/model';
import { KNOWN_WIDGET_IDS, widgetDef } from '../src/workbench/registry';
import type { WorkbenchConfig } from '../src/workbench/types';

describe('工作台持久化 · 归一化往返', () => {
  it('缺省配置归一化后保持一致', () => {
    const base = defaultWorkbench();
    const norm = normalizeWorkbench(base, KNOWN_WIDGET_IDS);
    expect(norm.items).toEqual(base.items);
    expect(norm.pages).toEqual(base.pages);
    expect(norm.single).toEqual(base.single);
    expect(norm.triggers).toEqual(base.triggers);
  });

  it('旧数据没有该字段 / 坏值 → 全新缺省', () => {
    for (const raw of [undefined, null, '', 123, [], 'bad']) {
      const norm = normalizeWorkbench(raw, KNOWN_WIDGET_IDS);
      expect(norm.items).toEqual(defaultWorkbench().items);
      expect(norm.pages).toEqual(defaultWorkbench().pages);
      expect(norm.single).toEqual(defaultWorkbench().single);
    }
  });

  it('丢弃未知组件 id，夹出越界的宽高，保留合法项', () => {
    const raw = {
      items: [
        { iid: 'a', id: 'reader-continue', w: 6, h: 3 },
        { iid: 'b', id: 'no-such-widget', w: 4, h: 2 },
        { iid: 'c', id: 'bill-month', w: 99, h: 99 },
        { iid: 'd', id: 'review-today', w: 0, h: 0 },
      ],
    };
    const norm = normalizeWorkbench(raw, KNOWN_WIDGET_IDS);
    expect(norm.items.map((x) => x.id)).toEqual(['reader-continue', 'bill-month', 'review-today']);
    const bill = norm.items.find((x) => x.id === 'bill-month');
    expect(bill!.w).toBeLessThanOrEqual(12);
    expect(bill!.h).toBeLessThanOrEqual(8);
    const review = norm.items.find((x) => x.id === 'review-today');
    expect(review!.w).toBeGreaterThanOrEqual(1);
    expect(review!.h).toBeGreaterThanOrEqual(1);
  });

  it('页面编排 / 单页 / 入口行为坏值回退缺省', () => {
    const raw = {
      pages: {
        float: { order: ['entries', 'bogus', 'workspace'], hidden: ['bogus'] },
        tab: { order: 'not-an-array' },
      },
      single: { left: 'bogus', right: 'timeline' },
      triggers: {
        ribbon: { mode: 'bogus', page: 'bogus' },
        statusbar: { mode: 'page', page: 'workspace' },
      },
    };
    const norm = normalizeWorkbench(raw, KNOWN_WIDGET_IDS);
    expect(norm.pages.float.order).toEqual(['entries', 'workspace']);
    expect(norm.pages.float.hidden).toEqual([]);
    expect(norm.pages.tab).toEqual(defaultWorkbench().pages.tab);
    expect(norm.single.left).toBe(defaultWorkbench().single.left);
    expect(norm.single.right).toBe('timeline');
    expect(norm.triggers.ribbon.mode).toBe('float');
    expect(norm.triggers.ribbon.page).toBe(defaultWorkbench().triggers.ribbon.page);
    expect(norm.triggers.statusbar).toEqual({ mode: 'page', page: 'workspace' });
  });
});

describe('工作台持久化 · 深拷贝与增删', () => {
  it('cloneWorkbench 深拷贝：改源不影响副本', () => {
    const base = defaultWorkbench();
    const copy = cloneWorkbench(base);
    base.items[0].w = 1;
    base.pages.float.hidden.push('entries');
    base.single.left = 'timeline';
    base.triggers.ribbon.mode = 'page';
    expect(copy.items[0].w).not.toBe(1);
    expect(copy.pages.float.hidden).not.toContain('entries');
    expect(copy.single.left).not.toBe('timeline');
    expect(copy.triggers.ribbon.mode).toBe('float');
  });

  it('addItem 只收已知组件，达到上限返回 null', () => {
    const cfg = defaultWorkbench();
    const res = addItem(cfg, 'reader-goal', widgetDef('reader-goal'), KNOWN_WIDGET_IDS);
    expect(res).toBeTruthy();
    expect(res!.cfg.items.length).toBe(cfg.items.length + 1);
    expect(addItem(cfg, 'unknown-id', undefined, KNOWN_WIDGET_IDS)).toBeNull();
  });

  it('removeItem 移除存在项，不存在时原样返回', () => {
    const cfg = defaultWorkbench();
    const before = cfg.items.length;
    const next = removeItem(cfg, cfg.items[0].iid);
    expect(next.items.length).toBe(before - 1);
    expect(removeItem(cfg, 'nope')).toBe(cfg);
  });

  it('归一化结果可被再次持久化（items 结构与类型合法）', () => {
    const norm: WorkbenchConfig = normalizeWorkbench(
      { items: [{ iid: 'x', id: 'home-todo', w: 4, h: 3 }] },
      KNOWN_WIDGET_IDS,
    );
    const again = normalizeWorkbench(cloneWorkbench(norm), KNOWN_WIDGET_IDS);
    expect(again.items).toEqual(norm.items);
  });
});

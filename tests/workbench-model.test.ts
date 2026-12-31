import { describe, expect, it } from 'vitest';
import {
  MAX_H,
  MAX_ITEMS,
  MAX_W,
  PAGE_IDS,
  SINGLE_FORMS,
  TRIGGER_KEYS,
  WB_SCHEMA,
  WIDGET_IDS,
  WIDGET_SIZES,
  addItem,
  cloneWorkbench,
  defaultWorkbench,
  duplicateItem,
  effCols,
  effSpan,
  growItem,
  moveItem,
  normalizeWorkbench,
  removeItem,
  resetItems,
  resizeItem,
  setPageOrder,
  setSingle,
  setTrigger,
  singlePageFor,
  triggerOpens,
  togglePage,
  visiblePages,
  DEFAULT_SINGLE,
  DEFAULT_TRIGGERS,
  LAYOUT_PRESETS,
  layoutPreset,
  presetItems,
  applyPreset,
  blankWorkbench,
  widgetSettingsOf,
  setWidgetSetting,
  resetWidgetSettings,
  normalizeWidgetSettings,
} from '../src/workbench/model';
import { ALL_WIDGETS, widgetDef } from '../src/workbench/registry';
import type { PageId, WidgetSettingDef, WorkbenchConfig } from '../src/workbench/types';

/** 缺省 11 张卡（与 model.ts 内 DEFAULT_ITEMS 同序；四带拼满 12 列） */
const EXPECTED_DEFAULT = [
  { id: 'reader-continue', w: 6, h: 3 },
  { id: 'review-flash', w: 6, h: 3 },
  { id: 'home-clock', w: 3, h: 2 },
  { id: 'review-today', w: 3, h: 2 },
  { id: 'bill-month', w: 6, h: 2 },
  { id: 'bill-quick-add', w: 4, h: 3 },
  { id: 'bill-donut', w: 4, h: 3 },
  { id: 'home-todo', w: 4, h: 3 },
  { id: 'home-today', w: 4, h: 3 },
  { id: 'home-note', w: 4, h: 3 },
  { id: 'reader-goal', w: 4, h: 3 },
];

const DEFAULT_ORDER: PageId[] = ['entries', 'timeline', 'workspace'];
const TAB_ORDER: PageId[] = ['workspace'];

function makeRaw(items: unknown, over: Record<string, unknown> = {}) {
  return { items, ...over };
}

describe('常量与字典', () => {
  it('页面 / 单页宿主 / 触发器键与尺寸上限对齐约定', () => {
    expect(PAGE_IDS).toEqual(DEFAULT_ORDER);
    expect(SINGLE_FORMS).toEqual(['left', 'right', 'edge-left', 'edge-right']);
    expect(TRIGGER_KEYS).toEqual(['ribbon', 'statusbar', 'header', 'island', 'bottom', 'edge-left', 'edge-right']);
    expect(WIDGET_IDS).toHaveLength(51);
    expect(MAX_ITEMS).toBe(64);
    expect(MAX_W).toBe(12);
    expect(MAX_H).toBe(8);
    expect(WB_SCHEMA).toBe(2);
    expect(DEFAULT_SINGLE).toEqual({ left: 'workspace', right: 'timeline', 'edge-left': 'entries', 'edge-right': 'timeline' });
    expect(DEFAULT_TRIGGERS.ribbon).toEqual({ mode: 'float', page: 'entries' });
  });

  it('WIDGET_SIZES 覆盖全部 51 个组件，且与组件定义表逐个同值', () => {
    expect(Object.keys(WIDGET_SIZES).sort()).toEqual([...WIDGET_IDS].sort());
    expect(ALL_WIDGETS).toHaveLength(51);
    expect(ALL_WIDGETS.map((d) => d.id).sort()).toEqual([...WIDGET_IDS].sort());
    for (const def of ALL_WIDGETS) {
      const s = WIDGET_SIZES[def.id];
      expect(s, def.id).toBeTruthy();
      expect([s.w, s.h, s.minW, s.minH], def.id).toEqual([def.w, def.h, def.minW, def.minH]);
      expect(s.minW, `${def.id} minW<=w`).toBeLessThanOrEqual(s.w);
      expect(s.minH, `${def.id} minH<=h`).toBeLessThanOrEqual(s.h);
    }
  });
});

describe('defaultWorkbench', () => {
  it('十一张默认卡 iid w1..w11，尺寸与缺省清单一致', () => {
    const cfg = defaultWorkbench();
    expect(cfg.schema).toBe(WB_SCHEMA);
    expect(cfg.items).toHaveLength(11);
    expect(cfg.items.map((x) => x.iid)).toEqual(Array.from({ length: 11 }, (_, i) => 'w' + (i + 1)));
    expect(cfg.items.map((x) => ({ id: x.id, w: x.w, h: x.h }))).toEqual(EXPECTED_DEFAULT);
  });

  it('默认板面 12 列四带拼满：每带宽度和 = 12，无空洞', () => {
    const bands: Array<[number, number]> = [[0, 2], [2, 5], [5, 8], [8, 11]];
    for (const [from, to] of bands) {
      const slice = EXPECTED_DEFAULT.slice(from, to);
      const h = slice[0].h;
      expect(slice.every((x) => x.h === h), `带 ${from}-${to - 1} 等高`).toBe(true);
      expect(slice.reduce((n, x) => n + x.w, 0), `带 ${from}-${to - 1} 满 12 列`).toBe(12);
    }
  });

  it('浮窗三页并排；标签页 / 笔记固定只显示工作台', () => {
    const cfg = defaultWorkbench();
    expect(cfg.pages.float.order).toEqual(DEFAULT_ORDER);
    expect(cfg.pages.float.hidden).toEqual([]);
    expect(cfg.pages.tab.order).toEqual(TAB_ORDER);
    expect(cfg.pages.tab.hidden).toEqual([]);
  });

  it('single 默认左栏工作台 / 右栏时间线 / 左贴边入口 / 右贴边时间线', () => {
    const cfg = defaultWorkbench();
    expect(cfg.single).toEqual({ ...DEFAULT_SINGLE });
  });

  it('triggers 缺省入口行为按七类形态配齐', () => {
    const cfg = defaultWorkbench();
    expect(cfg.triggers).toEqual({
      ribbon: { mode: 'float', page: 'entries' },
      statusbar: { mode: 'page', page: 'workspace' },
      header: { mode: 'page', page: 'timeline' },
      island: { mode: 'float', page: 'entries' },
      bottom: { mode: 'float', page: 'entries' },
      'edge-left': { mode: 'page', page: 'entries' },
      'edge-right': { mode: 'page', page: 'timeline' },
    });
  });

  it('两次调用返回互不影响的新对象', () => {
    const a = defaultWorkbench();
    const b = defaultWorkbench();
    expect(a).not.toBe(b);
    a.items[0].w = 1;
    a.pages.float.order = ['workspace'];
    a.single.left = 'timeline';
    a.triggers.ribbon.page = 'timeline';
    expect(b.items[0].w).toBe(6);
    expect(b.pages.float.order).toEqual(DEFAULT_ORDER);
    expect(b.single.left).toBe('workspace');
    expect(b.triggers.ribbon.page).toBe('entries');
  });
});

describe('cloneWorkbench', () => {
  it('深拷贝：改副本不影响原配置', () => {
    const cfg = defaultWorkbench();
    const copy = cloneWorkbench(cfg);
    expect(copy).toEqual(cfg);
    expect(copy).not.toBe(cfg);

    copy.items[0].w = 9;
    copy.pages.float.order = ['workspace'];
    copy.pages.tab.hidden = ['workspace'];
    copy.single.left = 'timeline';
    copy.triggers.ribbon.mode = 'page';
    copy.triggers.statusbar.page = 'entries';

    expect(cfg.items[0].w).toBe(6);
    expect(cfg.pages.float.order).toEqual(DEFAULT_ORDER);
    expect(cfg.pages.tab.hidden).toEqual([]);
    expect(cfg.single.left).toBe('workspace');
    expect(cfg.triggers.ribbon.mode).toBe('float');
    expect(cfg.triggers.statusbar.page).toBe('workspace');
  });
});

describe('normalizeWorkbench', () => {
  it('undefined / null / 非对象输入回落缺省', () => {
    for (const raw of [undefined, null, 5, 'x', true, Symbol('s')]) {
      expect(normalizeWorkbench(raw)).toEqual(defaultWorkbench());
    }
  });

  it('空对象回落缺省', () => {
    expect(normalizeWorkbench({})).toEqual(defaultWorkbench());
  });

  it('items 非数组时保留默认十一卡', () => {
    for (const bad of ['x', 5, {}, null]) {
      expect(normalizeWorkbench(makeRaw(bad)).items).toHaveLength(11);
    }
  });

  it('items 为空数组时保留空清单', () => {
    expect(normalizeWorkbench(makeRaw([])).items).toEqual([]);
  });

  it('未知 id 的条目被过滤；条目非对象 / id 非字符串同样跳过', () => {
    const raw = makeRaw([
      { id: 'bogus-widget' },
      null,
      42,
      { id: 123 },
      { id: 'reader-continue' },
    ]);
    const n = normalizeWorkbench(raw);
    expect(n.items.map((x) => x.id)).toEqual(['reader-continue']);
  });

  it('可用 knownIds 自定义白名单', () => {
    const raw = makeRaw([{ id: 'reader-continue' }, { id: 'home-clock' }]);
    const n = normalizeWorkbench(raw, new Set(['home-clock']));
    expect(n.items.map((x) => x.id)).toEqual(['home-clock']);
  });

  it('当前 schema 下非法宽高：负数 / 超上限钳制，0 / 字符串 / NaN 回落兜底档', () => {
    const raw = makeRaw([
      { id: 'reader-continue', w: 0, h: 0 },
      { id: 'home-clock', w: -3, h: -3 },
      { id: 'review-today', w: 'abc', h: 'xyz' },
      { id: 'bill-month', w: Number.NaN, h: Number.NaN },
      { id: 'review-flash', w: 99, h: 99 },
      { id: 'bill-quick-add', w: '13', h: '9' },
    ], { schema: WB_SCHEMA });
    const n = normalizeWorkbench(raw);
    expect(n.items.map((x) => ({ w: x.w, h: x.h }))).toEqual([
      { w: 4, h: 3 },
      { w: 1, h: 1 },
      { w: 4, h: 3 },
      { w: 4, h: 3 },
      { w: 12, h: 8 },
      { w: 12, h: 8 },
    ]);
  });

  it('缺失或重复 iid 自动分配且不冲突', () => {
    const raw = makeRaw([
      { id: 'reader-continue', iid: 'w5' },
      { id: 'home-clock', iid: 'w5' },
      { id: 'review-today' },
      { id: 'bill-month', iid: '   ' },
    ]);
    const n = normalizeWorkbench(raw);
    expect(n.items.map((x) => x.iid)).toEqual(['w5', 'w6', 'w7', 'w8']);
    expect(new Set(n.items.map((x) => x.iid)).size).toBe(4);
  });

  it('超过 MAX_ITEMS(64) 截断到 64', () => {
    const raw = makeRaw(Array.from({ length: MAX_ITEMS + 6 }, (_, i) => ({ id: WIDGET_IDS[i % WIDGET_IDS.length] })));
    const n = normalizeWorkbench(raw);
    expect(n.items).toHaveLength(MAX_ITEMS);
  });

  it('pages 缺失 / 非法类型回落缺省', () => {
    expect(normalizeWorkbench(makeRaw([], { pages: undefined })).pages).toEqual(defaultWorkbench().pages);
    expect(normalizeWorkbench(makeRaw([], { pages: 'x' })).pages).toEqual(defaultWorkbench().pages);
    expect(normalizeWorkbench(makeRaw([], { pages: 5 })).pages).toEqual(defaultWorkbench().pages);
  });

  it('order 去重、剔除未知页；空 order 回落缺省；pages.tab 历史值一律忽略', () => {
    const raw = makeRaw([], {
      pages: {
        float: { order: ['timeline', 'timeline', 'bogus', 'entries'] },
        tab: { order: ['entries', 'timeline', 'workspace'], hidden: ['workspace'] },
      },
    });
    const n = normalizeWorkbench(raw);
    expect(n.pages.float.order).toEqual(['timeline', 'entries']);
    expect(n.pages.float.hidden).toEqual([]);
    expect(n.pages.tab).toEqual({ order: ['workspace'], hidden: [] });
  });

  it('hidden 是 order 子集：重叠页保留，不在 order 的未知页剔除；重复去重；hidden 非数组忽略', () => {
    const raw = makeRaw([], {
      pages: {
        float: { order: ['entries', 'timeline'], hidden: ['timeline', 'entries', 'timeline', 'workspace', 'bogus'] },
        tab: { order: DEFAULT_ORDER, hidden: 'not-an-array' },
      },
    });
    const n = normalizeWorkbench(raw);
    expect(n.pages.float.order).toEqual(['entries', 'timeline']);
    expect(n.pages.float.hidden).toEqual(['timeline', 'entries']);
    expect(n.pages.tab).toEqual({ order: ['workspace'], hidden: [] });
  });

  it('single 非法值保留缺省，缺失字段不动', () => {
    const raw = makeRaw([], { single: { left: 'bogus', right: '' } });
    const n = normalizeWorkbench(raw);
    expect(n.single).toEqual({ ...DEFAULT_SINGLE });
  });

  it('triggers 缺 mode / page 按 float 与缺省 page 补齐，非法值忽略，整条缺失保留缺省', () => {
    const raw = makeRaw([], {
      triggers: {
        ribbon: {},
        statusbar: { mode: 'bogus', page: 'bogus' },
        header: { mode: 'page' },
        island: null,
      },
    });
    const n = normalizeWorkbench(raw);
    expect(n.triggers.ribbon).toEqual({ mode: 'float', page: 'entries' });
    expect(n.triggers.statusbar).toEqual({ mode: 'float', page: 'workspace' });
    expect(n.triggers.header).toEqual({ mode: 'page', page: 'timeline' });
    expect(n.triggers.island).toEqual({ mode: 'float', page: 'entries' });
    expect(n.triggers['edge-left']).toEqual({ mode: 'page', page: 'entries' });
  });

  it('整体幂等：归一化两次结果深相等', () => {
    const raw = makeRaw(
      [
        { id: 'reader-continue', iid: 'w3', w: 7, h: 4 },
        { id: 'home-clock' },
        { id: 'bogus' },
      ],
      {
        pages: { float: { order: ['workspace', 'entries'], hidden: ['entries'] }, tab: { order: DEFAULT_ORDER } },
        single: { left: 'timeline' },
        triggers: { ribbon: { mode: 'page', page: 'workspace' } },
      },
    );
    const n1 = normalizeWorkbench(raw);
    const n2 = normalizeWorkbench(n1);
    expect(n2).toEqual(n1);
  });
});

describe('schema 迁移（旧版大卡 → 新版行高体系）', () => {
  it('无 schema 的旧配置：保留已选组件、顺序与 iid，尺寸重置为组件新默认值', () => {
    const raw = {
      items: [
        { iid: 'w1', id: 'reader-continue', w: 7, h: 5 },
        { iid: 'w2', id: 'home-clock', w: 2, h: 1 },
        { iid: 'w9', id: 'review-quiz', w: 12, h: 8 },
      ],
    };
    const n = normalizeWorkbench(raw);
    expect(n.schema).toBe(WB_SCHEMA);
    expect(n.items).toEqual([
      { iid: 'w1', id: 'reader-continue', w: 6, h: 3 },
      { iid: 'w2', id: 'home-clock', w: 3, h: 2 },
      { iid: 'w9', id: 'review-quiz', w: 6, h: 4 },
    ]);
  });

  it('schema 1（上一轮落盘的旧布局）同样按组件默认尺寸迁移', () => {
    const raw = {
      schema: 1,
      items: [{ iid: 'w1', id: 'bill-donut', w: 6, h: 3 }, { iid: 'w2', id: 'reader-goal', w: 3, h: 3 }],
    };
    const n = normalizeWorkbench(raw);
    expect(n.items).toEqual([
      { iid: 'w1', id: 'bill-donut', w: 4, h: 3 },
      { iid: 'w2', id: 'reader-goal', w: 4, h: 3 },
    ]);
  });

  it('当前 schema 的自定义尺寸原样保留（只做上下限钳制）', () => {
    const raw = {
      schema: WB_SCHEMA,
      items: [{ iid: 'w1', id: 'reader-continue', w: 7, h: 5 }, { iid: 'w2', id: 'bill-donut', w: 20, h: 1 }],
    };
    const n = normalizeWorkbench(raw);
    expect(n.items).toEqual([
      { iid: 'w1', id: 'reader-continue', w: 7, h: 5 },
      { iid: 'w2', id: 'bill-donut', w: 12, h: 1 },
    ]);
  });

  it('主库那种旧 data.json 形状（7×5 继续阅读 + tab 三页 historically）：迁移后比例正常且 tab 固定工作台', () => {
    const legacy = {
      items: [
        { iid: 'w1', id: 'reader-continue', w: 7, h: 5 },
        { iid: 'w2', id: 'home-clock', w: 3, h: 2 },
        { iid: 'w5', id: 'review-flash', w: 6, h: 4 },
        { iid: 'w6', id: 'bill-quick-add', w: 6, h: 4 },
      ],
      pages: {
        float: { order: ['entries', 'timeline', 'workspace'], hidden: [] },
        tab: { order: ['entries', 'timeline', 'workspace'], hidden: [] },
      },
      single: { left: 'workspace', right: 'timeline', 'edge-left': 'entries', 'edge-right': 'timeline' },
    };
    const n = normalizeWorkbench(legacy);
    expect(n.schema).toBe(WB_SCHEMA);
    expect(n.items.map((x) => `${x.iid}:${x.id}:${x.w}x${x.h}`)).toEqual([
      'w1:reader-continue:6x3',
      'w2:home-clock:3x2',
      'w5:review-flash:6x3',
      'w6:bill-quick-add:4x3',
    ]);
    expect(visiblePages(n, 'tab')).toEqual(['workspace']);
    expect(visiblePages(n, 'float')).toEqual(['entries', 'timeline', 'workspace']);
    // 迁移后再归一化不再变化
    expect(normalizeWorkbench(n)).toEqual(n);
  });
});

describe('addItem', () => {
  it('成功追加并分配下一个 wN，尺寸按 def 钳制', () => {
    const cfg = defaultWorkbench();
    const res = addItem(cfg, 'reader-stats', { w: 5, h: 3 });
    expect(res).not.toBeNull();
    expect(res!.iid).toBe('w12');
    expect(res!.cfg.items).toHaveLength(12);
    expect(res!.cfg.items.at(-1)).toMatchObject({ id: 'reader-stats', w: 5, h: 3 });

    const clamped = addItem(cfg, 'review-quiz', { w: 99, h: -5 });
    expect(clamped!.cfg.items.at(-1)).toMatchObject({ w: MAX_W, h: 1 });
  });

  it('未知 id 返回 null', () => {
    expect(addItem(defaultWorkbench(), 'bogus', { w: 4, h: 2 })).toBeNull();
  });

  it('没有 def 返回 null', () => {
    expect(addItem(defaultWorkbench(), 'reader-stats', undefined)).toBeNull();
  });

  it('满 MAX_ITEMS 张时返回 null', () => {
    const full = normalizeWorkbench({
      items: Array.from({ length: MAX_ITEMS + 2 }, (_, i) => ({ id: WIDGET_IDS[i % WIDGET_IDS.length] })),
    });
    expect(full.items).toHaveLength(MAX_ITEMS);
    expect(addItem(full, 'reader-stats', { w: 4, h: 2 })).toBeNull();
  });
});

describe('removeItem', () => {
  it('存在则移除并返回新配置', () => {
    const cfg = defaultWorkbench();
    const next = removeItem(cfg, 'w1');
    expect(next).not.toBe(cfg);
    expect(next.items).toHaveLength(10);
    expect(next.items.some((x) => x.iid === 'w1')).toBe(false);
  });

  it('不存在时原样返回同一引用', () => {
    const cfg = defaultWorkbench();
    expect(removeItem(cfg, 'nope')).toBe(cfg);
  });
});

describe('duplicateItem', () => {
  it('插在源卡后面，新 iid 唯一且复制尺寸', () => {
    const cfg = defaultWorkbench();
    const res = duplicateItem(cfg, 'w2');
    expect(res).not.toBeNull();
    expect(res!.iid).toBe('w12');
    expect(res!.cfg.items).toHaveLength(12);
    expect(res!.cfg.items[2]).toMatchObject({ id: cfg.items[1].id, w: cfg.items[1].w, h: cfg.items[1].h });
    expect(new Set(res!.cfg.items.map((x) => x.iid)).size).toBe(12);
  });

  it('源不存在返回 null', () => {
    expect(duplicateItem(defaultWorkbench(), 'nope')).toBeNull();
  });

  it('满 MAX_ITEMS 张返回 null', () => {
    const full = normalizeWorkbench({
      items: Array.from({ length: MAX_ITEMS }, (_, i) => ({ id: WIDGET_IDS[i % WIDGET_IDS.length] })),
    });
    expect(duplicateItem(full, full.items[0].iid)).toBeNull();
  });
});

describe('moveItem', () => {
  const ALL = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11'];

  it('向前挪到目标位置之后', () => {
    const cfg = defaultWorkbench();
    const next = moveItem(cfg, 'w1', 'w3');
    expect(next.items.map((x) => x.iid)).toEqual(['w2', 'w3', 'w1', ...ALL.slice(3)]);
  });

  it('向后挪到目标位置之前', () => {
    const cfg = defaultWorkbench();
    const next = moveItem(cfg, 'w3', 'w1');
    expect(next.items.map((x) => x.iid)).toEqual(['w3', 'w1', 'w2', ...ALL.slice(3)]);
  });

  it('同源目标原样返回；不存在原样返回', () => {
    const cfg = defaultWorkbench();
    expect(moveItem(cfg, 'w1', 'w1')).toBe(cfg);
    expect(moveItem(cfg, 'w1', 'nope')).toBe(cfg);
    expect(moveItem(cfg, 'nope', 'w1')).toBe(cfg);
  });
});

describe('resizeItem', () => {
  it('正常改宽高', () => {
    const cfg = defaultWorkbench();
    const next = resizeItem(cfg, 'w1', 8, 4);
    expect(next.items[0]).toMatchObject({ w: 8, h: 4 });
  });

  it('按 min 下限钳制', () => {
    const cfg = defaultWorkbench();
    const next = resizeItem(cfg, 'w1', 1, 1, { w: 3, h: 2 });
    expect(next.items[0]).toMatchObject({ w: 3, h: 2 });
  });

  it('按 MAX 上限钳制', () => {
    const cfg = defaultWorkbench();
    const next = resizeItem(cfg, 'w1', 99, 99);
    expect(next.items[0]).toMatchObject({ w: MAX_W, h: MAX_H });
  });

  it('尺寸未变返回同一引用；不存在原样返回', () => {
    const cfg = defaultWorkbench();
    expect(resizeItem(cfg, 'w1', 6, 3)).toBe(cfg);
    expect(resizeItem(cfg, 'nope', 8, 5)).toBe(cfg);
  });
});

describe('growItem', () => {
  it('±2 放大缩小，行数不动', () => {
    const cfg = defaultWorkbench();
    const up = growItem(cfg, 'w1', 2);
    expect(up.items[0]).toMatchObject({ w: 8, h: 3 });
    const down = growItem(up, 'w1', -2);
    expect(down.items[0]).toMatchObject({ w: 6, h: 3 });
  });

  it('不越上下界；可带 min 下限', () => {
    const cfg = defaultWorkbench();
    cfg.items[0].w = MAX_W;
    const up = growItem(cfg, 'w1', 2);
    expect(up.items[0].w).toBe(MAX_W);

    cfg.items[0].w = 1;
    const down = growItem(cfg, 'w1', -2);
    expect(down.items[0].w).toBe(1);

    const minGrow = growItem(cfg, 'w1', 2, { w: 4, h: 2 });
    expect(minGrow.items[0].w).toBe(4);
  });

  it('不存在原样返回', () => {
    const cfg = defaultWorkbench();
    expect(growItem(cfg, 'nope', 2)).toBe(cfg);
  });
});

describe('resetItems', () => {
  it('还原默认十一卡，不动 pages / single / triggers', () => {
    let cfg = defaultWorkbench();
    cfg = togglePage(cfg, 'float', 'timeline', false);
    cfg = setSingle(cfg, 'left', 'timeline');
    cfg = removeItem(cfg, 'w1');
    expect(cfg.items).toHaveLength(10);

    const next = resetItems(cfg);
    expect(next.items).toHaveLength(11);
    expect(next.items.map((x) => ({ id: x.id, w: x.w, h: x.h }))).toEqual(EXPECTED_DEFAULT);
    expect(next.pages.float.hidden).toEqual(['timeline']);
    expect(next.single.left).toBe('timeline');
    expect(next.triggers).toEqual(cfg.triggers);
  });
});

describe('effCols', () => {
  it('按宽度分四档：边界 359/360、599/600、719/720 与 ∞', () => {
    expect(effCols(359)).toBe(2);
    expect(effCols(360)).toBe(6);
    expect(effCols(599)).toBe(6);
    expect(effCols(600)).toBe(8);
    expect(effCols(719)).toBe(8);
    expect(effCols(720)).toBe(12);
    expect(effCols(Number.POSITIVE_INFINITY)).toBe(12);
    expect(effCols(0)).toBe(2);
    expect(effCols(-10)).toBe(2);
  });
});

describe('effSpan', () => {
  it('cols ≤6 时每张卡满宽', () => {
    expect(effSpan(12, 6)).toBe(6);
    expect(effSpan(1, 2)).toBe(2);
  });

  it('8 / 12 列栅格按比例四舍五入，不小于 1、不超过 cols', () => {
    expect(effSpan(6, 12)).toBe(6);
    expect(effSpan(1, 12)).toBe(1);
    expect(effSpan(13, 12)).toBe(12);
    expect(effSpan(0, 12)).toBe(1);
    expect(effSpan(6, 8)).toBe(4);
    expect(effSpan(3, 8)).toBe(2);
    expect(effSpan(1, 8)).toBe(1);
    expect(effSpan(12, 8)).toBe(8);
  });
});

describe('visiblePages', () => {
  it('浮窗按配置顺序列出三页；标签页 / 笔记固定只有工作台', () => {
    const cfg = defaultWorkbench();
    expect(visiblePages(cfg, 'float')).toEqual(DEFAULT_ORDER);
    expect(visiblePages(cfg, 'tab')).toEqual(['workspace']);
  });

  it('隐藏后只剩可见页', () => {
    let cfg = defaultWorkbench();
    cfg = togglePage(cfg, 'float', 'timeline', false);
    expect(visiblePages(cfg, 'float')).toEqual(['entries', 'workspace']);
  });

  it('tab 页即使被历史数据写坏也仍只返回工作台', () => {
    const cfg: WorkbenchConfig = {
      ...defaultWorkbench(),
      pages: { float: defaultWorkbench().pages.float, tab: { order: ['entries', 'timeline'], hidden: ['entries'] } },
    };
    expect(visiblePages(cfg, 'tab')).toEqual(['workspace']);
  });
});

describe('setPageOrder', () => {
  it('正常重排', () => {
    const cfg = defaultWorkbench();
    const next = setPageOrder(cfg, 'float', ['workspace', 'entries', 'timeline']);
    expect(next.pages.float.order).toEqual(['workspace', 'entries', 'timeline']);
  });

  it('忽略重复与未知页', () => {
    const cfg = defaultWorkbench();
    const next = setPageOrder(cfg, 'float', ['workspace', 'workspace', 'bogus', 'entries']);
    expect(next.pages.float.order).toEqual(['workspace', 'entries', 'timeline']);
  });

  it('标签页固定，不改排序', () => {
    const cfg = defaultWorkbench();
    expect(setPageOrder(cfg, 'tab', ['entries', 'timeline', 'workspace'])).toBe(cfg);
  });

  it('缺页按原序补齐', () => {
    const cfg = defaultWorkbench();
    const next = setPageOrder(cfg, 'float', ['workspace']);
    expect(next.pages.float.order).toEqual(['workspace', 'entries', 'timeline']);
  });

  it('长度不符原样返回同一引用', () => {
    const weird: WorkbenchConfig = {
      ...defaultWorkbench(),
      pages: {
        float: { order: ['entries', 'entries', 'timeline'], hidden: [] },
        tab: { order: [...DEFAULT_ORDER], hidden: [] },
      },
    };
    expect(setPageOrder(weird, 'float', ['entries'])).toBe(weird);
  });
});

describe('togglePage', () => {
  it('隐藏一页，再显示回来', () => {
    let cfg = defaultWorkbench();
    cfg = togglePage(cfg, 'float', 'timeline', false);
    expect(cfg.pages.float.hidden).toEqual(['timeline']);
    cfg = togglePage(cfg, 'float', 'timeline', true);
    expect(cfg.pages.float.hidden).toEqual([]);
  });

  it('状态无变化原样返回；未知页原样返回；标签页固定不改', () => {
    const cfg = defaultWorkbench();
    expect(togglePage(cfg, 'float', 'timeline', true)).toBe(cfg);
    expect(togglePage(cfg, 'float', 'bogus', false)).toBe(cfg);
    expect(togglePage(cfg, 'tab', 'workspace', false)).toBe(cfg);
  });

  it('最后一页不可隐藏', () => {
    let cfg = defaultWorkbench();
    cfg = togglePage(cfg, 'float', 'entries', false);
    cfg = togglePage(cfg, 'float', 'timeline', false);
    const before = cfg;
    expect(togglePage(cfg, 'float', 'workspace', false)).toBe(before);
    expect(visiblePages(cfg, 'float')).toEqual(['workspace']);
  });
});

describe('setSingle', () => {
  it('合法值改单页宿主配置', () => {
    const cfg = defaultWorkbench();
    const next = setSingle(cfg, 'left', 'timeline');
    expect(next.single.left).toBe('timeline');
  });

  it('非法 key / 非法 page 原样返回；同值原样返回', () => {
    const cfg = defaultWorkbench();
    expect(setSingle(cfg, 'bogus' as never, 'timeline')).toBe(cfg);
    expect(setSingle(cfg, 'left', 'bogus' as never)).toBe(cfg);
    expect(setSingle(cfg, 'left', 'workspace')).toBe(cfg);
  });
});

describe('singlePageFor', () => {
  it('读配置，缺省值回落 DEFAULT_SINGLE', () => {
    const cfg = defaultWorkbench();
    expect(singlePageFor(cfg, 'left')).toBe('workspace');
    expect(singlePageFor(cfg, 'edge-right')).toBe('timeline');

    const custom = setSingle(cfg, 'right', 'entries');
    expect(singlePageFor(custom, 'right')).toBe('entries');

    const empty: WorkbenchConfig = { ...cfg, single: { ...cfg.single, left: '' as PageId } };
    expect(singlePageFor(empty, 'left')).toBe('workspace');
  });
});

describe('setTrigger', () => {
  it('改 mode 保留原 page', () => {
    const cfg = defaultWorkbench();
    const next = setTrigger(cfg, 'ribbon', { mode: 'page' });
    expect(next.triggers.ribbon).toEqual({ mode: 'page', page: 'entries' });
  });

  it('改 page 保留原 mode', () => {
    const cfg = defaultWorkbench();
    const next = setTrigger(cfg, 'ribbon', { page: 'timeline' });
    expect(next.triggers.ribbon).toEqual({ mode: 'float', page: 'timeline' });
  });

  it('空补丁与非法值忽略；无变化原样返回；非法 key 原样返回', () => {
    const cfg = defaultWorkbench();
    expect(setTrigger(cfg, 'ribbon', {})).toBe(cfg);
    const bad = setTrigger(cfg, 'ribbon', { mode: 'bogus', page: 'bogus' });
    expect(bad).toBe(cfg);
    expect(setTrigger(cfg, 'bogus' as never, { mode: 'page' })).toBe(cfg);
  });
});

describe('triggerOpens', () => {
  it('float 走可见页，tab 固定工作台，单页宿主走 single 表', () => {
    const cfg = defaultWorkbench();
    expect(triggerOpens('float', cfg)).toEqual(visiblePages(cfg, 'float'));
    expect(triggerOpens('tab', cfg)).toEqual(['workspace']);
    expect(triggerOpens('left', cfg)).toEqual([cfg.single.left]);
    expect(triggerOpens('right', cfg)).toEqual([cfg.single.right]);
    expect(triggerOpens('edge-left', cfg)).toEqual([cfg.single['edge-left']]);
    expect(triggerOpens('edge-right', cfg)).toEqual([cfg.single['edge-right']]);
  });
});

describe('组件设置（widgetSettings）', () => {
  const DEF: WidgetSettingDef[] = [
    { key: 'h24', label: '24 小时制', type: 'toggle', default: true },
    { key: 'span', label: '天数', type: 'select', default: '14', options: [{ label: '7 天', value: '7' }, { label: '14 天', value: '14' }] },
    { key: 'count', label: '条数', type: 'number', default: 5, min: 3, max: 12, step: 1 },
    { key: 'label', label: '名称', type: 'text', default: '考研', maxLength: 8 },
    { key: 'day', label: '日期', type: 'date', default: '2026-12-31' },
  ];
  const target = { id: 'demo-widget', settings: DEF };

  it('未声明设置 → 空对象；未保存 → 全取 default', () => {
    const cfg = defaultWorkbench();
    expect(widgetSettingsOf(cfg, { id: 'home-clock' })).toEqual({});
    expect(widgetSettingsOf(cfg, target)).toEqual({ h24: true, span: '14', count: 5, label: '考研', day: '2026-12-31' });
  });

  it('保存值覆盖 default；越界 / 非法 / 类型错回落或夹紧', () => {
    let cfg = defaultWorkbench();
    cfg = setWidgetSetting(cfg, 'demo-widget', 'h24', false);
    cfg = setWidgetSetting(cfg, 'demo-widget', 'span', '7');
    cfg = setWidgetSetting(cfg, 'demo-widget', 'count', 99);
    cfg = setWidgetSetting(cfg, 'demo-widget', 'label', '  二战的 日子  ');
    cfg = setWidgetSetting(cfg, 'demo-widget', 'day', '2027-01-15');
    expect(widgetSettingsOf(cfg, target)).toEqual({ h24: false, span: '7', count: 12, label: '二战的 日子', day: '2027-01-15' });

    const dirty: WorkbenchConfig = {
      ...cfg,
      widgetSettings: {
        'demo-widget': { h24: 'yes', span: '999', count: 'abc', label: 5, day: '2026/12/31' },
      },
    };
    expect(widgetSettingsOf(dirty, target)).toEqual({ h24: true, span: '14', count: 5, label: '考研', day: '2026-12-31' });

    const zeros: WorkbenchConfig = { ...cfg, widgetSettings: { 'demo-widget': { count: 0, day: '' } } };
    expect(widgetSettingsOf(zeros, target)).toMatchObject({ count: 3, day: '' });
  });

  it('setWidgetSetting 不原地改原配置；resetWidgetSettings 清掉该组件全部设置', () => {
    const base = defaultWorkbench();
    const next = setWidgetSetting(base, 'demo-widget', 'count', 8);
    expect(next).not.toBe(base);
    expect(base.widgetSettings).toEqual({});
    expect(next.widgetSettings).toEqual({ 'demo-widget': { count: 8 } });
    expect(widgetSettingsOf(next, target).count).toBe(8);

    const reset = resetWidgetSettings(next, 'demo-widget');
    expect(reset.widgetSettings).toEqual({});
    expect(widgetSettingsOf(reset, target).count).toBe(5);
    expect(resetWidgetSettings(base, 'demo-widget')).toBe(base);
    expect(resetWidgetSettings(next, 'other')).toBe(next);
  });

  it('非法入参原样返回', () => {
    const cfg = defaultWorkbench();
    expect(setWidgetSetting(cfg, '', 'k', 1)).toBe(cfg);
    expect(setWidgetSetting(cfg, 'x', '', 1)).toBe(cfg);
  });

  it('cloneWorkbench 深拷贝 widgetSettings；normalizeWorkbench 保留合法设置并丢弃脏值', () => {
    const cfg = setWidgetSetting(defaultWorkbench(), 'demo-widget', 'count', 8);
    const copy = cloneWorkbench(cfg);
    copy.widgetSettings!['demo-widget'].count = 3;
    expect(cfg.widgetSettings!['demo-widget'].count).toBe(8);

    const raw = {
      schema: WB_SCHEMA,
      items: [{ id: 'home-clock' }],
      widgetSettings: {
        'demo-widget': { count: 6, label: '考研', h24: true, bad: { x: 1 } },
        '': { count: 1 },
        bogus: 'not-object',
        ['x'.repeat(60)]: { count: 1 },
      },
    };
    const n = normalizeWorkbench(raw);
    expect(n.widgetSettings).toEqual({ 'demo-widget': { count: 6, label: '考研', h24: true } });
    expect(normalizeWidgetSettings(null)).toEqual({});
    expect(normalizeWidgetSettings([1, 2])).toEqual({});
    expect(normalizeWidgetSettings({ a: { b: Number.NaN, c: Number.POSITIVE_INFINITY } })).toEqual({});
  });

  it('normalizeWorkbench 幂等保留 widgetSettings', () => {
    const cfg = setWidgetSetting(defaultWorkbench(), 'home-clock', 'seconds', false);
    const n = normalizeWorkbench(cfg);
    expect(n.widgetSettings).toEqual({ 'home-clock': { seconds: false } });
    expect(normalizeWorkbench(n)).toEqual(n);
  });
});

describe('默认布局预设（LAYOUT_PRESETS）', () => {
  it('9 套预设：id 唯一、名称/说明齐全、每条组件都在 WIDGET_IDS 里且不重复', () => {
    expect(LAYOUT_PRESETS).toHaveLength(9);
    expect(new Set(LAYOUT_PRESETS.map((p) => p.id)).size).toBe(9);
    expect(LAYOUT_PRESETS.map((p) => p.id)).toEqual(['starter', 'classic', 'light', 'record', 'focus', 'allday', 'exam', 'ledger', 'bz-tools']);
    for (const p of LAYOUT_PRESETS) {
      expect(p.name, p.id).toBeTruthy();
      expect(p.desc, p.id).toBeTruthy();
      expect(p.items.length, p.id).toBeGreaterThan(0);
      expect(p.items.length, p.id).toBeLessThanOrEqual(MAX_ITEMS);
      const ids = p.items.map((x) => x.id);
      expect(new Set(ids).size, `${p.id} 不重复`).toBe(ids.length);
      for (const id of ids) expect(WIDGET_IDS, `${p.id}:${id}`).toContain(id);
    }
    expect(layoutPreset('classic')?.name).toBe('经典');
    expect(layoutPreset('nope')).toBeUndefined();
  });

  it('classic 预设与缺省工作台的组件清单一致', () => {
    const items = presetItems(layoutPreset('classic')!);
    expect(items.map((x) => ({ id: x.id, w: x.w, h: x.h }))).toEqual(EXPECTED_DEFAULT);
  });

  it('presetItems：缺省尺寸取 WIDGET_SIZES，自定义尺寸受上下限钳制，iid 从 w1 顺排', () => {
    const preset = { id: 't', name: 't', desc: 't', items: [{ id: 'home-clock' }, { id: 'reader-continue', w: 99, h: 0 }] };
    const items = presetItems(preset);
    expect(items[0]).toEqual({ iid: 'w1', id: 'home-clock', w: 3, h: 2 });
    expect(items[1]).toEqual({ iid: 'w2', id: 'reader-continue', w: 12, h: 1 });

    const bad = { id: 'b', name: 'b', desc: 'b', items: [{ id: 'nope' }, { id: 'home-clock' }] };
    expect(presetItems(bad).map((x) => x.id)).toEqual(['home-clock']);
  });

  it('applyPreset：只换 items，页面编排 / 单页宿主 / 入口行为 / 组件设置不动', () => {
    let cfg = defaultWorkbench();
    cfg = togglePage(cfg, 'float', 'timeline', false);
    cfg = setSingle(cfg, 'left', 'timeline');
    cfg = setTrigger(cfg, 'ribbon', { mode: 'page' });
    cfg = setWidgetSetting(cfg, 'home-clock', 'seconds', false);
    const next = applyPreset(cfg, 'bz-tools');
    expect(next).not.toBe(cfg);
    expect(next.items.map((x) => x.id)).toEqual(layoutPreset('bz-tools')!.items.map((x) => x.id));
    expect(next.items.map((x) => x.iid)).toEqual(next.items.map((_, i) => 'w' + (i + 1)));
    expect(next.pages).toEqual(cfg.pages);
    expect(next.single).toEqual(cfg.single);
    expect(next.triggers).toEqual(cfg.triggers);
    expect(next.widgetSettings).toEqual({ 'home-clock': { seconds: false } });
    // 原配置不被改
    expect(cfg.items).toHaveLength(11);
    // 未知预设原样返回
    expect(applyPreset(cfg, 'nope')).toBe(cfg);
  });

  it('starter 预设只用 bz home 自带组件，是唯一标「新增」的整套方案', () => {
    const p = layoutPreset('starter')!;
    expect(p.name).toBe('起步');
    expect(p.isNew).toBe(true);
    expect(p.items.every((x) => x.id.startsWith('home-'))).toBe(true);
    expect(LAYOUT_PRESETS.filter((x) => x.isNew).map((x) => x.id)).toEqual(['starter']);
  });

  it('blankWorkbench：清空卡片并标记已过首次进入，其它编排不动', () => {
    let cfg = defaultWorkbench();
    cfg = setTrigger(cfg, 'ribbon', { mode: 'page' });
    const next = blankWorkbench(cfg);
    expect(next.items).toEqual([]);
    expect(next.onboarded).toBe(true);
    expect(next.triggers).toEqual(cfg.triggers);
    expect(normalizeWorkbench(next)).toEqual(next);
  });

  it('每套预设的组件至少覆盖一个新组件或 bz 组件（不是空壳换皮）', () => {
    const fresh = new Set([
      'reader-milestone', 'review-forecast', 'review-today', 'review-ratings',
      'bill-pace', 'bz-memo', 'bz-diary', 'bz-favorites', 'bz-clipbook',
      'bz-belongings', 'bz-cinema', 'bz-knowledge',
    ]);
    for (const p of LAYOUT_PRESETS) {
      // classic 保留缺省，light 沿用原型轻装布局，starter 是纯自带组件的开箱方案，其余至少含一个新组件
      if (p.id === 'classic' || p.id === 'light' || p.id === 'starter') continue;
      expect(p.items.some((x) => fresh.has(x.id)), p.id).toBe(true);
    }
  });

  it('预设里的组件定义都带合法 settings 声明（有 settings 时 key 唯一且 default 类型匹配）', () => {
    for (const def of ALL_WIDGETS) {
      const fields = def.settings ?? [];
      if (!fields.length) continue;
      expect(def.settings, def.id).toBeTruthy();
      expect(new Set(fields.map((f) => f.key)).size, `${def.id} key 唯一`).toBe(fields.length);
      for (const f of fields) {
        expect(f.label, `${def.id}.${f.key}`).toBeTruthy();
        if (f.type === 'select') {
          expect(f.options?.length, `${def.id}.${f.key} options`).toBeGreaterThan(0);
          expect(f.options!.some((o) => o.value === String(f.default)), `${def.id}.${f.key} default 在 options 内`).toBe(true);
        }
        if (f.type === 'number') {
          expect(typeof f.default).toBe('number');
          if (typeof f.min === 'number') expect(f.default as number).toBeGreaterThanOrEqual(f.min);
          if (typeof f.max === 'number') expect(f.default as number).toBeLessThanOrEqual(f.max);
        }
        if (f.type === 'toggle') expect(typeof f.default).toBe('boolean');
      }
      // 设置声明所在组件本身在注册表里
      expect(widgetDef(def.id)).toBeTruthy();
    }
  });
});
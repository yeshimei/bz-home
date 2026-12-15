import { describe, expect, it } from 'vitest';
import {
  BLOCK_TYPES,
  CARD_LAYOUTS,
  DEFAULT_STATUS_IMPORTANCE,
  DEFAULT_TTL_MS,
  HOST_CAPS,
  MAX_ACTIONS,
  MAX_BLOCKS,
  RESERVED_ACCENTS,
  RESERVED_PROVIDER_IDS,
  STATUSES,
  cardBytes,
  cardScore,
  clampImportance,
  clampText,
  coerceSettingsValue,
  isBlockType,
  isCardLayout,
  isCardStatus,
  isExpired,
  isProviderId,
  isReservedAccent,
  isRowState,
  isSurfaceId,
  isThirdParty,
  normalizeBlock,
  normalizeCard,
  normalizeSettings,
  normalizeSettingsValues,
  safeAccent,
  settingsItemByKey,
  utf8Bytes,
} from '../src/surface/protocol';

const provider = { id: 'p1', name: 'P1' };

function card(overrides: Record<string, unknown> = {}) {
  return normalizeCard({ key: 'k', ...overrides }, provider)!;
}

describe('协议常量', () => {
  it('状态四档、块十种、布局含 auto 与 18 个场景', () => {
    expect(STATUSES).toEqual(['live', 'due', 'done', 'ambient']);
    expect(BLOCK_TYPES).toHaveLength(10);
    expect(CARD_LAYOUTS[0]).toBe('auto');
    expect(CARD_LAYOUTS).toHaveLength(19);
  });

  it('宿主限额与文档一致', () => {
    expect(HOST_CAPS.maxCards).toBe(3);
    expect(HOST_CAPS.maxCardBytes).toBe(16 * 1024);
    expect(HOST_CAPS.ratePerSecond).toBe(2);
    expect(HOST_CAPS.leaseMs).toBe(5 * 60_000);
    expect(HOST_CAPS.effects).toEqual(['command', 'collapse', 'expand', 'refresh']);
  });
});

describe('类型判定', () => {
  it('isSurfaceId / isCardStatus / isCardLayout / isBlockType / isRowState', () => {
    expect(isSurfaceId('island')).toBe(true);
    expect(isSurfaceId('desktop')).toBe(false);
    expect(isCardStatus('live')).toBe(true);
    expect(isCardStatus('running')).toBe(false);
    expect(isCardLayout('auto')).toBe(true);
    expect(isCardLayout('reader')).toBe(true);
    expect(isCardLayout('unknown')).toBe(false);
    expect(isBlockType('rows')).toBe(true);
    expect(isBlockType('table')).toBe(false);
    expect(isRowState('warn')).toBe(true);
    expect(isRowState('pending')).toBe(false);
    expect(isSurfaceId(3)).toBe(false);
  });
});

describe('clampText', () => {
  it('压平空白并去首尾', () => {
    expect(clampText('  a\n\t b  ')).toBe('a b');
    expect(clampText('a   b')).toBe('a b');
  });

  it('超长截断成 max-1 个字符加省略号', () => {
    expect(clampText('x'.repeat(10), 5)).toBe('xxxx…');
    expect(clampText('x'.repeat(5), 5)).toBe('xxxxx');
  });

  it('数字与布尔转字符串，其余给空串', () => {
    expect(clampText(3)).toBe('3');
    expect(clampText(true)).toBe('true');
    expect(clampText(null)).toBe('');
    expect(clampText({})).toBe('');
  });

  it('默认上限 240', () => {
    expect(clampText('y'.repeat(300))).toHaveLength(240);
  });
});

describe('clampImportance', () => {
  it('四舍五入并夹在 0–1000', () => {
    expect(clampImportance(12.6, 0)).toBe(13);
    expect(clampImportance(-5, 0)).toBe(0);
    expect(clampImportance(5000, 0)).toBe(1000);
  });

  it('非数字用兜底值', () => {
    expect(clampImportance('x', 700)).toBe(700);
    expect(clampImportance(Number.NaN, 700)).toBe(700);
    expect(clampImportance(Number.POSITIVE_INFINITY, 700)).toBe(700);
    expect(clampImportance(undefined, 400)).toBe(400);
  });
});

describe('safeAccent / isReservedAccent', () => {
  it('只认六位十六进制，统一小写', () => {
    expect(safeAccent('#AABBCC')).toBe('#aabbcc');
    expect(safeAccent(' #123456 ')).toBe('#123456');
    expect(safeAccent('abc')).toBeUndefined();
    expect(safeAccent('#abc')).toBeUndefined();
    expect(safeAccent('rgb(1,2,3)')).toBeUndefined();
    expect(safeAccent(3)).toBeUndefined();
  });

  it('保留色大小写不敏感，其余不算', () => {
    expect(isReservedAccent(RESERVED_ACCENTS[0])).toBe(true);
    expect(isReservedAccent(RESERVED_ACCENTS[0].toLowerCase())).toBe(true);
    expect(isReservedAccent('#123456')).toBe(false);
  });
});

describe('utf8Bytes / cardBytes', () => {
  it('ASCII 1 字节、中文 3 字节、emoji 4 字节', () => {
    expect(utf8Bytes('abc')).toBe(3);
    expect(utf8Bytes('中')).toBe(3);
    expect(utf8Bytes('😀')).toBe(4);
    expect(utf8Bytes('a中')).toBe(4);
  });

  it('cardBytes 是 JSON 的 UTF-8 长度', () => {
    const c = card({ blocks: [{ type: 'text', text: '中' }] });
    expect(cardBytes(c)).toBe(utf8Bytes(JSON.stringify(c)));
  });
});

describe('isProviderId / isThirdParty', () => {
  it('2–48 位小写字母数字与 . _ -', () => {
    expect(isProviderId('ab')).toBe(true);
    expect(isProviderId('bz-reader')).toBe(true);
    expect(isProviderId('a.b_c-d')).toBe(true);
    expect(isProviderId('a')).toBe(false);
    expect(isProviderId('Ab')).toBe(false);
    expect(isProviderId('a b')).toBe(false);
    expect(isProviderId('a'.repeat(49))).toBe(false);
    expect(isProviderId(3)).toBe(false);
  });

  it('主机保留 id 不算第三方', () => {
    for (const id of RESERVED_PROVIDER_IDS) expect(isThirdParty(id)).toBe(false);
    expect(isThirdParty('someone')).toBe(true);
  });
});

describe('normalizeSettings', () => {
  const schema = {
    groups: [
      {
        id: 'main',
        label: '常规',
        items: [
          { id: 'on', kind: 'switch', label: '开关' },
          { id: 'mode', kind: 'segment', label: '模式', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
        ],
      },
    ],
  };

  it('接受合法 schema，switch 默认 false、segment 默认第一项', () => {
    const s = normalizeSettings(schema)!;
    expect(s.groups).toHaveLength(1);
    expect(s.groups[0].items[0]).toMatchObject({ id: 'on', kind: 'switch', default: false });
    expect(s.groups[0].items[1]).toMatchObject({ id: 'mode', kind: 'segment', default: 'a' });
    expect(s.groups[0].items[1].options).toHaveLength(2);
  });

  it('组 / 项 id 不合法、重复、空组的都丢', () => {
    expect(normalizeSettings(null)).toBeNull();
    expect(normalizeSettings({})).toBeNull();
    expect(normalizeSettings({ groups: [] })).toBeNull();
    expect(
      normalizeSettings({
        groups: [
          { id: 'Bad Id', items: [{ id: 'a', kind: 'switch', label: 'A' }] },
          { id: 'g', items: [] },
          { id: 'g', items: [{ id: 'a', kind: 'switch', label: 'x' }] },
          { id: 'g', items: [{ id: 'a', kind: 'switch', label: 'x' }] },
        ],
      })?.groups,
    ).toHaveLength(1);
  });

  it('认不出的控件、缺 label、分段不足两个选项整项丢', () => {
    const s = normalizeSettings({
      groups: [
        {
          id: 'g',
          items: [
            { id: 'a', kind: 'slider', label: 'A' },
            { id: 'b', kind: 'switch', label: '' },
            { id: 'c', kind: 'segment', label: 'C', options: [{ value: 'a', label: 'A' }] },
            { id: 'd', kind: 'switch', label: 'D' },
          ],
        },
      ],
    });
    expect(s?.groups[0].items.map((i) => i.id)).toEqual(['d']);
  });

  it('选项去重、默认值必须在选项里否则回退第一项', () => {
    const s = normalizeSettings({
      groups: [
        {
          id: 'g',
          items: [
            {
              id: 'm',
              kind: 'segment',
              label: 'M',
              options: [
                { value: 'a', label: 'A' },
                { value: 'a', label: '重复' },
                { value: 'b', label: 'B' },
              ],
              default: 'zzz',
            },
          ],
        },
      ],
    });
    expect(s?.groups[0].items[0].options).toHaveLength(2);
    expect(s?.groups[0].items[0].default).toBe('a');
  });

  it('label 空时用 id，note 保留；disabled 透传', () => {
    const s = normalizeSettings({
      groups: [
        {
          id: 'g',
          label: '',
          note: '  说明  ',
          items: [{ id: 'a', kind: 'switch', label: 'A', disabled: true }],
        },
      ],
    })!;
    expect(s.groups[0].label).toBe('g');
    expect(s.groups[0].note).toBe('说明');
    expect(s.groups[0].items[0].disabled).toBe(true);
  });

  it('超过 8KB 的 schema 整份不可用', () => {
    const big = Array.from({ length: 6 }, (_, g) => ({
      id: `g${g}`,
      items: Array.from({ length: 12 }, (_, i) => ({
        id: `i${i}`,
        kind: 'switch',
        label: 'x'.repeat(24),
        sub: 'y'.repeat(60),
      })),
    }));
    expect(normalizeSettings({ groups: big })).toBeNull();
  });
});

describe('设置取值收口', () => {
  const settings = normalizeSettings({
    groups: [
      {
        id: 'g',
        items: [
          { id: 'on', kind: 'switch', label: '开关' },
          { id: 'mode', kind: 'segment', label: '模式', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
        ],
      },
    ],
  });

  it('未知 key 丢掉，类型不对回默认值', () => {
    expect(normalizeSettingsValues({ 'g.on': 'yes', 'g.mode': 'b', other: 1 }, settings)).toEqual({
      'g.on': false,
      'g.mode': 'b',
    });
  });

  it('没有 schema 给空对象', () => {
    expect(normalizeSettingsValues({ a: 1 }, null)).toEqual({});
    expect(normalizeSettingsValues(null, settings)).toEqual({ 'g.on': false, 'g.mode': 'a' });
  });

  it('settingsItemByKey 能按 group.item 找到', () => {
    expect(settingsItemByKey(settings, 'g.mode')?.kind).toBe('segment');
    expect(settingsItemByKey(settings, 'g.nope')).toBeNull();
    expect(settingsItemByKey(null, 'g.mode')).toBeNull();
  });

  it('coerceSettingsValue 按类型收口', () => {
    const sw = settingsItemByKey(settings, 'g.on')!;
    const seg = settingsItemByKey(settings, 'g.mode')!;
    expect(coerceSettingsValue(sw, true)).toBe(true);
    expect(coerceSettingsValue(sw, 'true')).toBeUndefined();
    expect(coerceSettingsValue(seg, 'a')).toBe('a');
    expect(coerceSettingsValue(seg, 'c')).toBeUndefined();
    expect(coerceSettingsValue(seg, 1)).toBeUndefined();
  });
});

describe('normalizeCard', () => {
  it('最小卡：key 必填，其余给默认值', () => {
    expect(normalizeCard({}, provider)).toBeNull();
    expect(normalizeCard({ key: '   ' }, provider)).toBeNull();
    const c = card();
    expect(c).toMatchObject({
      key: 'k',
      status: 'ambient',
      sticky: false,
      privacy: false,
      blocks: [],
      actions: [],
      surfaces: ['island'],
      ttl: DEFAULT_TTL_MS.ambient,
      importance: DEFAULT_STATUS_IMPORTANCE.ambient,
    });
  });

  it('status 不认识时降级 ambient；since 非数字用当前时间', () => {
    const before = Date.now();
    const c = card({ status: 'weird', since: 'x' });
    expect(c.status).toBe('ambient');
    expect(c.since).toBeGreaterThanOrEqual(before);
  });

  it('surfaces 只留合法值，全不合法时退回 island', () => {
    expect(card({ surfaces: ['panel', 'nope'] }).surfaces).toEqual(['panel']);
    expect(card({ surfaces: ['nope'] }).surfaces).toEqual(['island']);
    expect(card({ surfaces: 'island' }).surfaces).toEqual(['island']);
  });

  it('accent 不合法时用 provider 的，两者都坏就不带', () => {
    expect(card({ accent: '#AABBCC' }).accent).toBe('#aabbcc');
    expect(normalizeCard({ key: 'k', accent: 'bad' }, { id: 'p', name: 'P', accent: '#112233' })?.accent).toBe('#112233');
    expect(card({ accent: 'bad' }).accent).toBeUndefined();
  });

  it('ttl 夹在 0–24 小时；importance 夹在 0–1000', () => {
    expect(card({ ttl: -1 }).ttl).toBe(0);
    expect(card({ ttl: 10 * 24 * 3600_000 }).ttl).toBe(24 * 3600_000);
    expect(card({ importance: 5000 }).importance).toBe(1000);
  });

  it('sticky / privacy 只认 true', () => {
    expect(card({ sticky: 1, privacy: 'yes' }).sticky).toBe(false);
    expect(card({ sticky: true, privacy: true })).toMatchObject({ sticky: true, privacy: true });
  });

  it('compact / layout / extensions 收口', () => {
    const c = card({
      compact: { title: '标题', sub: '副题', value: '42', tail: 'nope' },
      layout: 'reader',
      extensions: { x: 1 },
    });
    expect(c.compact).toEqual({ title: '标题', sub: '副题', value: '42' });
    expect(c.layout).toBe('reader');
    expect(c.extensions).toEqual({ x: 1 });
    expect(card({ layout: 'auto' }).layout).toBeUndefined();
    expect(card({ compact: {} }).compact).toBeUndefined();
  });

  it('blocks 最多 12 条、actions 最多 4 条', () => {
    const manyBlocks = Array.from({ length: 20 }, () => ({ type: 'text', text: 'x' }));
    expect(card({ blocks: manyBlocks }).blocks).toHaveLength(MAX_BLOCKS);
    const manyActions = Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, label: `A${i}` }));
    expect(card({ actions: manyActions }).actions).toHaveLength(MAX_ACTIONS);
  });

  it('动作缺 id / label 的丢掉，style 不认识退 plain', () => {
    const c = card({
      actions: [
        { id: '', label: 'x' },
        { id: 'a', label: '' },
        { id: 'b', label: 'B', style: 'weird', icon: 'star', confirm: '确定？' },
      ],
    });
    expect(c.actions).toEqual([{ id: 'b', label: 'B', style: 'plain', icon: 'star', confirm: '确定？' }]);
  });
});

describe('normalizeBlock', () => {
  it('未知类型降级成 dim 的 text；连 text 都没有就 null', () => {
    expect(normalizeBlock({ type: 'table', text: '表格' })).toEqual({ type: 'text', text: '表格', dim: true });
    expect(normalizeBlock({ type: 'table' })).toBeNull();
    expect(normalizeBlock(null)).toBeNull();
  });

  it('title 要 text，sub 可选', () => {
    expect(normalizeBlock({ type: 'title', text: '标题', sub: '副' })).toEqual({ type: 'title', text: '标题', sub: '副' });
    expect(normalizeBlock({ type: 'title', text: '' })).toBeNull();
  });

  it('progress 夹 0–1，支持 indeterminate 与 label', () => {
    expect(normalizeBlock({ type: 'progress', value: 3, label: '进度', indeterminate: true })).toEqual({
      type: 'progress',
      value: 1,
      label: '进度',
      indeterminate: true,
    });
    expect(normalizeBlock({ type: 'progress', value: 'x' })).toEqual({ type: 'progress', value: 0 });
  });

  it('timer 默认正计时，秒数取整不为负，running 保留暂停', () => {
    expect(normalizeBlock({ type: 'timer' })).toEqual({ type: 'timer', mode: 'up' });
    expect(normalizeBlock({ type: 'timer', mode: 'down', seconds: -5, running: false, label: '倒计时' })).toEqual({
      type: 'timer',
      mode: 'down',
      seconds: 0,
      running: false,
      label: '倒计时',
    });
  });

  it('rows 最多 8 条，空行丢，状态 / mono / meta / cover 收口', () => {
    const rows = normalizeBlock({
      type: 'rows',
      items: Array.from({ length: 10 }, (_, i) => ({
        k: `k${i}`,
        v: `v${i}`,
        mono: i === 0,
        meta: 'meta',
        state: i === 0 ? 'done' : 'weird',
        cover: 'https://x/y.png',
      })),
    });
    expect(rows?.type).toBe('rows');
    const items = (rows as { items: unknown[] }).items;
    expect(items).toHaveLength(8);
    expect(items[0]).toMatchObject({ k: 'k0', v: 'v0', mono: true, meta: 'meta', state: 'done', cover: 'https://x/y.png' });
    expect(items[1]).not.toHaveProperty('mono');
    expect(items[1]).not.toHaveProperty('state');
  });

  it('rows 全空返回 null', () => {
    expect(normalizeBlock({ type: 'rows', items: [{ k: '', v: '' }] })).toBeNull();
  });

  it('controls 复用动作收口，没动作返回 null', () => {
    expect(normalizeBlock({ type: 'controls', actions: [] })).toBeNull();
    expect(normalizeBlock({ type: 'controls', actions: [{ id: 'a', label: 'A', style: 'danger' }] })).toEqual({
      type: 'controls',
      actions: [{ id: 'a', label: 'A', style: 'danger' }],
    });
  });

  it('form 需要至少一个字段与一个提交动作', () => {
    const ok = normalizeBlock({
      type: 'form',
      fields: [{ id: 'q', label: '问题', value: '值', placeholder: '输入', multiline: true }],
      submit: { id: 'send', label: '发送' },
    });
    expect(ok).toEqual({
      type: 'form',
      fields: [{ id: 'q', label: '问题', value: '值', placeholder: '输入', multiline: true }],
      submit: { id: 'send', label: '发送', style: 'plain' },
    });
    expect(normalizeBlock({ type: 'form', fields: [{ id: 'q', label: 'Q' }] })).toBeNull();
    expect(normalizeBlock({ type: 'form', fields: [], submit: { id: 's', label: 'S' } })).toBeNull();
  });

  it('series 只留有限数字，最多 14 个，空则 null', () => {
    const b = normalizeBlock({ type: 'series', values: [1, 'x', Number.NaN, 2, ...Array(20).fill(3)] });
    expect((b as { values: number[] }).values).toHaveLength(14);
    expect((b as { values: number[] }).values.slice(0, 2)).toEqual([1, 2]);
    expect(normalizeBlock({ type: 'series', values: ['x'] })).toBeNull();
  });

  it('badge 默认 info，tone 只认 ok / warn', () => {
    expect(normalizeBlock({ type: 'badge', text: '好' })).toEqual({ type: 'badge', text: '好', tone: 'info' });
    expect(normalizeBlock({ type: 'badge', text: '坏', tone: 'warn' })).toEqual({ type: 'badge', text: '坏', tone: 'warn' });
    expect(normalizeBlock({ type: 'badge', text: 'x', tone: 'danger' })).toEqual({ type: 'badge', text: 'x', tone: 'info' });
  });

  it('image 只放行安全地址，坏地址降级成 text', () => {
    expect(normalizeBlock({ type: 'image', url: 'https://x/y.png', text: '图', alt: 'a', ratio: 9, fit: 'contain' })).toEqual({
      type: 'image',
      url: 'https://x/y.png',
      text: '图',
      alt: 'a',
      ratio: 3,
      fit: 'contain',
    });
    expect(normalizeBlock({ type: 'image', url: 'javascript:alert(1)', text: '坏图' })).toEqual({
      type: 'text',
      text: '坏图',
      dim: true,
    });
    expect(normalizeBlock({ type: 'image', url: 'file:///x.png' })).toBeNull();
    expect(normalizeBlock({ type: 'image', url: 'data:image/png;base64,AAAA' })?.type).toBe('image');
  });
});

describe('isExpired / cardScore', () => {
  it('sticky 与 ttl=0 永不过期，其余按 since+ttl', () => {
    const base = card({ since: 1000, ttl: 500 });
    expect(isExpired(base, 1500)).toBe(false);
    expect(isExpired(base, 1501)).toBe(true);
    expect(isExpired(card({ since: 1000, ttl: 0 }), 9e12)).toBe(false);
    expect(isExpired(card({ since: 1000, ttl: 500, sticky: true }), 9e12)).toBe(false);
  });

  it('分数 = 重要性 + 新近加成 + 粘性微调', () => {
    const c = card({ status: 'live', since: 1000 });
    expect(cardScore(c, 1000)).toBe(900 + 80);
    expect(cardScore(c, 1000 + 60_000)).toBe(900);
    expect(cardScore(card({ status: 'live', since: 1000, sticky: true }), 1000 + 60_000)).toBe(910);
  });

  it('done 永远压不过 live', () => {
    const live = card({ status: 'live', since: 0, importance: 900 });
    const done = card({ status: 'done', since: 0, importance: 600 });
    expect(cardScore(live, 0)).toBeGreaterThan(cardScore(done, 0));
  });
});
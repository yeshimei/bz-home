import { describe, expect, it, vi } from 'vitest';
import {
  TIMELINE_DOMAINS,
  clip,
  collectTimeline,
  dayKeyOf,
  dayStartOf,
  parseWhen,
} from '../src/timeline/collect';

const NOW = new Date(2026, 11, 14, 10, 0, 0).getTime();
const DAY = 86_400_000;

interface FakeFile {
  path: string;
  basename: string;
  stat: { mtime: number };
  frontmatter?: Record<string, unknown>;
}

function md(path: string, patch: Partial<FakeFile> = {}): FakeFile {
  return {
    path,
    basename: path.split('/').pop()?.replace(/\.md$/, '') ?? path,
    stat: { mtime: NOW },
    ...patch,
  };
}

interface AppOpts {
  mdFiles?: FakeFile[];
  manifests?: Record<string, { dir?: string }>;
  plugins?: Record<string, unknown>;
  daily?: { folder?: string; format?: string };
}

function fakeApp(files: Record<string, string>, opts: AppOpts = {}) {
  const store = new Map(Object.entries(files));
  return {
    vault: {
      configDir: '.obsidian',
      adapter: {
        exists: async (p: string) => store.has(p),
        read: async (p: string) => {
          if (!store.has(p)) throw new Error(`ENOENT ${p}`);
          return store.get(p)!;
        },
      },
      getMarkdownFiles: () => opts.mdFiles ?? [],
      cachedRead: async (f: { path: string }) => {
        if (!store.has(f.path)) throw new Error(`ENOENT ${f.path}`);
        return store.get(f.path)!;
      },
      getConfig: () => 'root',
    },
    plugins: {
      manifests: opts.manifests ?? {},
      plugins: opts.plugins ?? {},
    },
    internalPlugins: {
      getPluginById: (id: string) => (id === 'daily-notes' ? { instance: { options: opts.daily ?? {} } } : null),
    },
    metadataCache: {
      getFileCache: (f: FakeFile) => ({ frontmatter: f.frontmatter ?? {} }),
    },
  };
}

async function collect(files: Record<string, string>, opts: AppOpts & { days?: number } = {}) {
  const app = fakeApp(files, opts);
  const got = new Map<string, Array<{ ts: number; text: string }>>();
  await collectTimeline(app as never, { days: opts.days ?? 7, now: NOW }, (domain, events) => {
    got.set(domain, events.map((e) => ({ ts: e.ts, text: e.text })));
  });
  return got;
}

const BZ_SETTINGS = '.obsidian/plugins/bz/data.json';
const STORAGE = '.obsidian/plugins/bz/storage';

describe('时间工具', () => {
  it('parseWhen：秒 / 毫秒 / 日期 / 本地时间 / ISO', () => {
    expect(parseWhen(1_700_000_000)).toBe(1_700_000_000_000);
    expect(parseWhen(1_700_000_000_000)).toBe(1_700_000_000_000);
    expect(parseWhen('2026-12-14')).toBe(new Date(2026, 11, 14).getTime());
    expect(parseWhen('2026-12-14 08:30')).toBe(new Date(2026, 11, 14, 8, 30).getTime());
    expect(parseWhen('2026-12-14 08:30:15')).toBe(new Date(2026, 11, 14, 8, 30, 15).getTime());
    expect(parseWhen('2026-12-14T01:00:00.000Z')).toBe(Date.parse('2026-12-14T01:00:00.000Z'));
  });

  it('parseWhen：空 / 负数 / 乱写都给 null', () => {
    for (const v of [null, undefined, '', '   ', -1, 0, '不是日期', {}, Number.NaN]) {
      expect(parseWhen(v)).toBeNull();
    }
  });

  it('clip 按字数截断并补省略号', () => {
    expect(clip('一二三四', 2)).toBe('一二…');
    expect(clip('一二', 2)).toBe('一二');
    expect(clip('  ', 3)).toBe('');
  });

  it('dayStartOf / dayKeyOf 用本地零点', () => {
    expect(dayStartOf(NOW)).toBe(new Date(2026, 11, 14).getTime());
    expect(dayKeyOf(NOW)).toBe('2026-12-14');
  });
});

describe('collectTimeline 骨架', () => {
  it('十二个域都回调一次，缺数据给空数组', async () => {
    const got = await collect({});
    expect([...got.keys()].sort()).toEqual([...TIMELINE_DOMAINS].sort());
    for (const events of got.values()) expect(events).toEqual([]);
  });

  it('窗口外的动作被过滤，天数被夹在 1–90', async () => {
    const tooOld = new Date(2026, 11, 1, 9).getTime();
    const files = {
      [STORAGE + '/memo.json']: JSON.stringify({ items: [
        { title: '太旧', created: tooOld },
        { title: '窗口内', created: NOW - DAY },
      ] }),
    };
    const got = await collect(files, { days: 7 });
    expect(got.get('memo')?.map((e) => e.text)).toEqual(['记下『窗口内』']);

    const oneDay = await collect(files, { days: 0 });
    expect(oneDay.get('memo')).toEqual([]);
  });

  it('坏 JSON 只丢这个域，其他域照常', async () => {
    const files = {
      [STORAGE + '/memo.json']: '{坏',
      [STORAGE + '/clipbook.json']: JSON.stringify({ items: [{ title: '文章', created: NOW }] }),
    };
    const got = await collect(files);
    expect(got.get('memo')).toEqual([]);
    expect(got.get('clipping')?.[0].text).toContain('文章');
  });
});

describe('备忘 / 归物 / 剪藏 / 收藏 / 知识 / 番茄 / 脸谱', () => {
  it('备忘录：记下与办完各一条，办完带挂了几天', async () => {
    const got = await collect({
      [STORAGE + '/memo.json']: JSON.stringify({ items: [
        { title: '买牛奶', created: '2026-12-10', due: '2026-12-12 09:00', completed: '2026-12-12' },
      ] }),
    });
    const texts = got.get('memo')!.map((e) => e.text);
    expect(texts[0]).toBe('记下『买牛奶』，2026-12-12 前要办');
    expect(texts[1]).toBe('办完『买牛奶』，挂了 2 天');
  });

  it('归物本：登记 + 闲置 / 转卖 / 丢弃三种状态', async () => {
    const got = await collect({
      [STORAGE + '/belongings.json']: JSON.stringify({ items: {
        a: { name: '键盘', created_date: '2026-12-10', current_status: '闲置', status_at: '2026-12-12', purchase_price: 399 },
        b: { name: '相机', created_date: '2026-12-10', current_status: '已转卖', status_at: '2026-12-13', sold_price: 1200.5 },
        c: { name: '旧手机', created_date: '2026-12-10', current_status: '已丢弃', status_at: '2026-12-11' },
        d: { name: '', created_date: '2026-12-10' },
      } }),
    });
    const texts = got.get('belongings')!.map((e) => e.text);
    expect(texts).toContain('登记了『键盘』 · ¥399');
    expect(texts).toContain('把『键盘』挂成闲置');
    expect(texts).toContain('转卖了『相机』，回了 ¥1200.50');
    expect(texts).toContain('把『旧手机』丢掉了');
    expect(texts).toHaveLength(6);
  });

  it('剪藏与收藏：标题回退到 URL，收藏含描述与归档', async () => {
    const got = await collect({
      [STORAGE + '/clipbook.json']: JSON.stringify({ clips: [{ url: 'https://a.com/x', created: NOW }] }),
      [STORAGE + '/favorites.json']: JSON.stringify({ items: [
        { title: '好歌', description: '循环了一周', created: NOW, archivedAt: NOW },
      ] }),
    });
    expect(got.get('clipping')?.[0].text).toBe('收藏文章『https://a.com/x』');
    const favs = got.get('favorites')!.map((e) => e.text);
    expect(favs[0]).toBe('收藏了『好歌』 —— 循环了一周');
    expect(favs[1]).toBe('把『好歌』收进归档');
  });

  it('知识盒：四种类型与处理完成', async () => {
    const got = await collect({
      [STORAGE + '/knowledge.json']: JSON.stringify({ tasks: [
        { title: '术语A', kind: 'term', created: NOW },
        { title: '段落B', kind: 'passage', created: NOW },
        { title: '图C', type: 'image', created: NOW },
        { title: '视频D', kind: 'video', created: NOW, processedAt: NOW },
      ] }),
    });
    const texts = got.get('knowledge')!.map((e) => e.text);
    expect(texts).toEqual([
      '生成术语『术语A』',
      '整理段落『段落B』',
      '读图『图C』',
      '转化视频『视频D』',
      '处理完『视频D』',
    ]);
  });

  it('番茄钟：毫秒时长转分钟，缺省 25 分钟，带任务名', async () => {
    const got = await collect({
      [STORAGE + '/pomodoro.json']: JSON.stringify({ history: [
        { ts: NOW, duration: 30 * 60_000, task: '写代码' },
        { ts: NOW - 3600_000 },
      ] }),
    });
    const texts = got.get('pomodoro')!.map((e) => e.text);
    expect(texts).toContain('专注 30 分钟 · 写代码');
    expect(texts).toContain('专注了 25 分钟');
  });

  it('脸谱：联系人 + 每条记录，正文回退 content', async () => {
    const got = await collect({
      [STORAGE + '/people.json']: JSON.stringify({ people: [
        { name: '小王', createdAt: '2026-12-10', events: [
          { createdAt: '2026-12-12', text: '一起吃饭' },
          { ts: '2026-12-13', content: '聊了工作' },
          { ts: '' },
        ] },
        { name: '' },
      ] }),
    });
    const texts = got.get('people')!.map((e) => e.text);
    expect(texts).toEqual(['添加了联系人『小王』', '给『小王』记了一笔：一起吃饭', '给『小王』记了一笔：聊了工作']);
  });
});

describe('复习', () => {
  it('没装 bz-review 时读 bz 的 storage', async () => {
    const got = await collect({
      [STORAGE + '/review.json']: JSON.stringify({ items: [
        { title: '卡片A', reviewStart: '2026-12-10', lastReviewed: '2026-12-13 09:00' },
        { filePath: '笔记/B.md', reviewStart: '2026-12-11', lastReviewed: '2026-12-13 10:00' },
      ] }),
    });
    const texts = got.get('review')!.map((e) => e.text);
    expect(texts).toContain('《卡片A》加入复习');
    expect(texts).toContain('《B》加入复习');
    expect(texts).toContain('复习了 2 条');
  });

  it('装了 bz-review 时按它自己的 storagePath 读', async () => {
    const got = await collect(
      {
        '.obsidian/plugins/bz-review/data.json': JSON.stringify({ storagePath: '复习/数据' }),
        '复习/数据/review.json': JSON.stringify([{ title: '卡片C', reviewStart: NOW }]),
      },
      { manifests: { 'bz-review': {} } },
    );
    expect(got.get('review')!.map((e) => e.text)).toContain('《卡片C》加入复习');
  });

  it('storagePath 带 .. 或点开头时退回默认目录', async () => {
    const got = await collect(
      {
        '.obsidian/plugins/bz-review/data.json': JSON.stringify({ storagePath: '../外面' }),
        'bz-review/storage/review.json': JSON.stringify([{ title: '安全', reviewStart: NOW }]),
      },
      { manifests: { 'bz-review': {} } },
    );
    expect(got.get('review')!.map((e) => e.text)).toContain('《安全》加入复习');
  });
});

describe('书库', () => {
  it('按 dataDir 找数据；同 vaultPath 只留最近一本；起读与读完', async () => {
    const got = await collect({
      '.obsidian/plugins/bz-reader/data.json': JSON.stringify({ dataDir: '我的书架' }),
      '我的书架/bz-reader.json': JSON.stringify({ books: [
        {
          fileRef: { vaultPath: 'a.epub' },
          meta: { title: '深书' },
          reading: { position: { percent: 0.4 }, stats: { lastReadTime: NOW - 2 * DAY, completedTime: NOW - DAY } },
        },
        {
          fileRef: { vaultPath: 'a.epub' },
          meta: { title: '深书旧' },
          updatedAt: NOW - 5 * DAY,
          reading: { position: { percent: 0.1 }, stats: { lastReadTime: NOW - 6 * DAY } },
        },
        { fileRef: { vaultPath: 'b.epub' }, meta: { title: '没开始' }, reading: { position: { percent: 0 }, stats: {} } },
      ] }),
    });
    const texts = got.get('bookshelf')!.map((e) => e.text);
    expect(texts).toEqual(['翻开《深书》', '读完《深书》，用了 1 天']);
  });

  it('没有 bz-reader 配置时退回老目录 bz 阅读', async () => {
    const got = await collect({
      'bz 阅读/bz-reader.json': JSON.stringify({ books: [
        { fileRef: { vaultPath: 'c.epub' }, meta: { title: '老书' }, reading: { position: { percent: 0.6 }, stats: { startReadTime: NOW - DAY } } },
      ] }),
    });
    expect(got.get('bookshelf')!.map((e) => e.text)).toEqual(['翻开《老书》']);
  });
});

describe('游戏库', () => {
  const folder = { [BZ_SETTINGS]: JSON.stringify({ gameshelfFolderPath: '游戏' }) };

  it('最后游玩折算小时；成就只收已解锁', async () => {
    const got = await collect(
      {
        ...folder,
        '游戏/《塞尔达》.md': [
          '---',
          'AppID: 123',
          '最后游玩: 2026-12-13',
          '游玩分钟: 90',
          '有成就: true',
          '---',
          '成就:',
          '  - 初次通关 | 描述 | 1 | 2026-12-13 | 12.5 | ach_1',
          '  - 没解锁 | 描述 | 0 | 2026-12-13 | 3.5 | ach_2',
          '',
        ].join('\n'),
      },
      { mdFiles: [md('游戏/《塞尔达》.md', { frontmatter: { AppID: 123, 最后游玩: '2026-12-13', 游玩分钟: 90, 有成就: true } })] },
    );
    const texts = got.get('gameshelf')!.map((e) => e.text);
    expect(texts).toContain('玩了《塞尔达》，累计 1.5 小时');
    expect(texts).toContain('解锁『初次通关』（《塞尔达》 · 全球 12.5% 拥有）');
    expect(texts.some((x) => x.includes('没解锁'))).toBe(false);
  });

  it('没有 AppID / 目录外 / 成就块坏都不进时间线', async () => {
    const got = await collect(
      {
        ...folder,
        '游戏/无 id.md': '成就:\n  - a | b | 1 | 2026-12-13 | 1 | x\n',
        '别处/《外》.md': '',
      },
      {
        mdFiles: [
          md('游戏/无 id.md', { frontmatter: {} }),
          md('别处/《外》.md', { frontmatter: { AppID: 5 } }),
          md('游戏/坏块.md', { frontmatter: { AppID: 7, 有成就: true } }),
        ],
      },
    );
    expect(got.get('gameshelf')).toEqual([]);
  });
});

describe('影院', () => {
  it('想看 / 在看 / 已看 / 影评 / 重映都进时间线', async () => {
    const content = [
      '---',
      '想看日期: 2026-12-10',
      '在看日期: 2026-12-11',
      '已看日期: 2026-12-12',
      '评分: 8.5',
      '影评: 很好看',
      '---',
      '重映:',
      '  - 2026-12-13 20:00',
      '',
    ].join('\n');
    const got = await collect(
      { [BZ_SETTINGS]: JSON.stringify({ cinemaFolderPath: '电影' }), '电影/某片.md': content },
      { mdFiles: [md('电影/某片.md')] },
    );
    const texts = got.get('cinema')!.map((e) => e.text);
    expect(texts[0]).toBe('把《某片》加入片单');
    expect(texts[1]).toBe('开始看《某片》');
    expect(texts[2]).toBe('看完《某片》，给了 ★8.5');
    expect(texts[3]).toBe('写了《某片》的影评：很好看');
    expect(texts[4]).toBe('重温《某片》');
  });

  it('没配置影院目录 / 太老的笔记都不读', async () => {
    const got = await collect(
      { '电影/某片.md': '---\n已看日期: 2026-12-12\n---\n' },
      { mdFiles: [md('电影/某片.md')] },
    );
    expect(got.get('cinema')).toEqual([]);

    const got2 = await collect(
      { [BZ_SETTINGS]: JSON.stringify({ cinemaFolderPath: '电影' }), '电影/某片.md': '---\n已看日期: 2026-12-12\n---\n' },
      { mdFiles: [md('电影/某片.md', { stat: { mtime: NOW - 30 * DAY } })] },
    );
    expect(got2.get('cinema')).toEqual([]);
  });
});

describe('日记本与信', () => {
  const settings = JSON.stringify({
    diaryDirectory: '日记',
    letterDirectory: '信',
    diaryTypes: [{ tag: '生活', emoji: '🍀' }],
  });

  it('按标题时间切段，emoji 映射出分类，字数不算空白', async () => {
    const content = ['# 🍀 08:30', '今天 写了三行字。', '', '# ☀️ 12:00', '午休。'].join('\n');
    const got = await collect(
      { [BZ_SETTINGS]: settings, '日记/2026-12-14.md': content },
      { mdFiles: [md('日记/2026-12-14.md')] },
    );
    const texts = got.get('diary')!.map((e) => e.text);
    expect(texts).toHaveLength(2);
    expect(texts[0]).toMatch(/^写了一段生活，\d+ 字$/);
    expect(texts[1]).toBe('写了一段日记，3 字');
  });

  it('条目格式文件名：正文 category 作为分类', async () => {
    const got = await collect(
      {
        [BZ_SETTINGS]: settings,
        '日记/2612140830.md': '---\ncategory: 复盘\n---\n今天想清楚了一件事。',
      },
      { mdFiles: [md('日记/2612140830.md')] },
    );
    expect(got.get('diary')!.map((e) => e.text)[0]).toMatch(/^写了一段复盘，\d+ 字$/);
  });

  it('信按 frontmatter 日期落点，没有日期就跳过', async () => {
    const got = await collect(
      {
        [BZ_SETTINGS]: settings,
        '信/给未来的自己.md': '---\ndate: 2026-12-12\n---\n你好。',
        '信/没有日期.md': '你好。',
      },
      { mdFiles: [md('信/给未来的自己.md'), md('信/没有日期.md')] },
    );
    expect(got.get('diary')!.map((e) => e.text)).toEqual(['写了信『给未来的自己』']);
  });

  it('日记目录可以由核心「日记」插件配置兜底', async () => {
    const got = await collect(
      { '日志/2026-12-14.md': '# 🍀 09:00\n写了点东西。' },
      { mdFiles: [md('日志/2026-12-14.md')], daily: { folder: '日志' } },
    );
    expect(got.get('diary')!.map((e) => e.text)[0]).toMatch(/^写了一段日记/);
  });
});

describe('同步域', () => {
  it('从 syncApi.snapshot 最近记录映射时间线，坏时间戳跳过', async () => {
    const snapshot = vi.fn(async () => ({
      ok: true,
      data: {
        recent: [
          { at: NOW - 3600_000, ok: true, files: 5 },
          { at: NOW - 7200_000, ok: false, files: 2 },
          { at: 'not-a-date', ok: true, files: 9 },
        ],
      },
    }));
    const got = await collect({}, { plugins: { 'bz-sync': { syncApi: { snapshot } } } });
    const events = got.get('sync')!;
    expect(events).toHaveLength(2);
    expect(events[0].text).toBe('同步了 5 个文件');
    expect(events[1].text).toBe('同步失败');
  });

  it('缺门面 / snapshot 失败 / 抛错都回落空数组', async () => {
    const plain = await collect({});
    expect(plain.get('sync')).toEqual([]);

    const bad = vi.fn(async () => ({ ok: false, message: 'boom' }));
    const failed = await collect({}, { plugins: { 'bz-sync': { syncApi: { snapshot: bad } } } });
    expect(failed.get('sync')).toEqual([]);

    const thrown = vi.fn(async () => { throw new Error('gone'); });
    const errored = await collect({}, { plugins: { 'bz-sync': { syncApi: { snapshot: thrown } } } });
    expect(errored.get('sync')).toEqual([]);
  });
});
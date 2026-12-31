import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BZR_CACHE_KEY,
  BZR_CACHE_VERSION,
  HOME_ROADMAP_FALLBACK,
  _resetBzrDataForTests,
  _setBzrHttpForTests,
  announcementExpired,
  bzrDataFetchedAt,
  bzrDataStatus,
  currentAnnouncement,
  currentBzrData,
  currentQqGroupNumber,
  feedbackCommitUrl,
  onBzrDataChange,
  parseBzrAnnouncement,
  parseBzrData,
  parseQqGroup,
  purchaseUrlFor,
  refreshBzrData,
  safeFeedbackUrl,
  safePurchaseUrl,
} from '../src/data/bzr-data';
import { _resetRemoteSourceForTests } from '../src/data/remote-source';

const NOW = new Date(2026, 11, 14, 10, 0, 0).getTime();

function l10n(zh: string, en = `${zh}-en`) {
  return { zh, en };
}

function sampleDoc(patch: Record<string, unknown> = {}) {
  return {
    version: 5,
    updatedAt: '2026-12-02',
    changelog: [
      {
        version: '1.2.0',
        date: '2026-12-01',
        added: [{ domain: l10n('首页'), text: l10n('新入口'), issue: 12 }],
        improved: [{ domain: l10n('面板'), text: l10n('更快'), qq: 'https://pd.qq.com/x' }],
        fixed: [{ domain: l10n('岛'), text: l10n('不闪') }],
      },
    ],
    roadmap: [
      {
        theme: '入口',
        color: '#123456',
        order: 2,
        items: [
          {
            title: '拖拽排序',
            state: 'doing',
            src: 'github',
            plugin: 'home',
            fb: { kind: 'issue', n: 34, label: '#34', href: '' },
          },
        ],
      },
    ],
    feedback: [
      {
        key: 'bug',
        items: [
          {
            id: 'f1',
            source: 'github-issue',
            summary: '闪一下',
            title: '面板闪烁',
            submittedAt: '2026-12-02 10:00',
            doneAt: '2026-12-03',
            state: 'done',
            commitRepo: 'bz',
            commitId: 'ABCDEF12',
          },
          {
            id: 'f2',
            source: 'qq-group',
            summary: '想要搜索',
            title: '搜索入口',
            submittedAt: '2026-12-01',
            rejectedAt: '2026-12-04',
            self: true,
          },
        ],
      },
    ],
    stats: { reward: 12.7, pro: -3, patrons: 5 },
    links: {
      support: 'https://wzyp.cn/shop/support',
      buy: 'https://wzyp.cn/shop/buy',
      buyCn: 'https://wzyp.cn/shop/cn',
      buyIntl: 'https://www.creem.io/stores/baizai',
      qqGroup: '1130883117',
    },
    announcement: {
      id: 'a1',
      until: '2026-12-20',
      plugins: ['bz-home', 'bz-reader'],
      title: l10n('公告标题'),
      summary: l10n('一句摘要'),
      blocks: [
        { type: 'text', text: l10n('正文') },
        { type: 'image', src: 'https://example.com/x.png' },
        { type: 'link', text: l10n('链接'), href: 'https://example.com/y' },
        { type: 'video', href: 'https://example.com/z.mp4' },
      ],
    },
    ...patch,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  localStorage.clear();
  _resetBzrDataForTests();
  _resetRemoteSourceForTests();
});

afterEach(() => {
  vi.useRealTimers();
  _setBzrHttpForTests(null);
});

describe('链接白名单', () => {
  it('购买链接只挡危险协议，不锁域名', () => {
    expect(safePurchaseUrl('https://new-shop.example/x')).toBe('https://new-shop.example/x');
    expect(safePurchaseUrl('http://a.com')).toBe('http://a.com/');
    expect(safePurchaseUrl('javascript:alert(1)')).toBeNull();
    expect(safePurchaseUrl('ftp://a.com')).toBeNull();
    expect(safePurchaseUrl('')).toBeNull();
    expect(safePurchaseUrl(3 as never)).toBeNull();
  });

  it('反馈链接按 host 精确白名单', () => {
    expect(safeFeedbackUrl('https://github.com/a/b/issues/1')).toBeTruthy();
    expect(safeFeedbackUrl('https://www.bilibili.com/video/x')).toBeTruthy();
    expect(safeFeedbackUrl('https://pd.qq.com/x')).toBeTruthy();
    expect(safeFeedbackUrl('https://wzyp.cn/shop/x')).toBeTruthy();
    expect(safeFeedbackUrl('https://github.com.evil.com/x')).toBeNull();
    expect(safeFeedbackUrl('https://evil.com/github.com')).toBeNull();
    expect(safeFeedbackUrl('javascript:alert(1)')).toBeNull();
    expect(safeFeedbackUrl('不是链接')).toBeNull();
  });

  it('QQ 群号只认 5–12 位数字', () => {
    expect(parseQqGroup(' 1130883117 ')).toBe('1130883117');
    expect(parseQqGroup('1234')).toBe('');
    expect(parseQqGroup('1234567890123')).toBe('');
    expect(parseQqGroup('12345a')).toBe('');
    expect(parseQqGroup(12345 as never)).toBe('');
  });
});

describe('parseBzrData 主体', () => {
  it('完整文档各块都收口', () => {
    const d = parseBzrData(sampleDoc())!;
    expect(d.version).toBe(5);
    expect(d.updatedAt).toBe('2026-12-02');
    expect(d.changelog).toHaveLength(1);
    expect(d.changelog[0].added?.[0].issue).toBe(12);
    expect(d.changelog[0].improved?.[0].qq).toContain('pd.qq.com');
    expect(d.roadmap[0]).toMatchObject({ theme: '入口', color: '#123456', order: 2 });
    expect(d.roadmap[0].items[0]).toMatchObject({ state: 'doing', plugin: 'home', src: 'github' });
    expect(d.feedback?.map((g) => g.key)).toEqual(['bug', 'feature']);
    expect(d.feedback?.[0].items).toHaveLength(2);
    expect(d.stats).toEqual({ reward: 13, pro: 0, patrons: 5 });
    expect(d.links.support).toBe('https://wzyp.cn/shop/support');
    expect(d.links.qqGroup).toBe('1130883117');
    expect(d.announcement?.blocks).toHaveLength(4);
  });

  it('字符串输入会先 JSON.parse，坏 JSON 返回 null', () => {
    expect(parseBzrData(JSON.stringify(sampleDoc()))?.version).toBe(5);
    expect(parseBzrData('{oops')).toBeNull();
  });

  it('非对象 / 数组 / null 都是 null', () => {
    for (const raw of [null, 1, '[]', []]) expect(parseBzrData(raw)).toBeNull();
  });

  it('日志为空、购买链接缺失或非法都判整份不可用', () => {
    expect(parseBzrData(sampleDoc({ changelog: [] }))).toBeNull();
    expect(parseBzrData(sampleDoc({ links: { support: 'https://wzyp.cn/x' } }))).toBeNull();
    expect(parseBzrData(sampleDoc({ links: { support: 'javascript:x', buy: 'https://wzyp.cn/x' } }))).toBeNull();
  });

  it('路线图可以空（作者会清演示数据），日志与链接在就可用', () => {
    const d = parseBzrData(sampleDoc({ roadmap: [] }))!;
    expect(d.roadmap).toEqual([]);
  });

  it('buyCn / buyIntl 缺省不算无效', () => {
    const d = parseBzrData(sampleDoc({ links: { support: 'https://wzyp.cn/a', buy: 'https://wzyp.cn/b' } }))!;
    expect(d.links.buyCn).toBe('');
    expect(d.links.buyIntl).toBe('');
  });

  it('版本 / 日期 / 统计非法时给默认值', () => {
    const d = parseBzrData(sampleDoc({ version: 'x', updatedAt: '2026/12/02', stats: { reward: 'x' } }))!;
    expect(d.version).toBe(1);
    expect(d.updatedAt).toBe('');
    expect(d.stats).toEqual({ reward: 0, pro: 0, patrons: 0 });
  });

  it('反馈块缺省时补两组空组', () => {
    const d = parseBzrData(sampleDoc({ feedback: undefined }))!;
    expect(d.feedback).toEqual([{ key: 'bug', items: [] }, { key: 'feature', items: [] }]);
  });
});

describe('changelog / roadmap 条目收口', () => {
  it('日志条目缺双语、issue 越界、qq 非白名单都会被丢', () => {
    const d = parseBzrData(
      sampleDoc({
        changelog: [
          {
            version: '2.0.0',
            added: [
              { domain: { zh: '只有中文' }, text: l10n('坏') },
              { domain: l10n('域'), text: l10n('好'), issue: 0 },
              { domain: l10n('域'), text: l10n('好'), issue: 1_000_000 },
              { domain: l10n('域'), text: l10n('好'), qq: 'https://evil.com/x' },
              { domain: l10n('域'), text: l10n('留下'), issue: 7 },
            ],
          },
        ],
      }),
    )!;
    const added = d.changelog[0].added!;
    expect(added).toHaveLength(4);
    expect(added[0].issue).toBeUndefined();
    expect(added[1].issue).toBeUndefined();
    expect(added[2].qq).toBeUndefined();
    expect(added[3]).toMatchObject({ issue: 7 });
    expect(d.changelog[0].improved).toBeUndefined();
  });

  it('整条 release 没有任何分组：日志清空，整份判不可用', () => {
    expect(parseBzrData(sampleDoc({ changelog: [{ version: '9.9.9' }] }))).toBeNull();
  });

  it('路线图只收 plugin=home；state / src / fb 不合法都丢', () => {
    const d = parseBzrData(
      sampleDoc({
        roadmap: [
          {
            theme: '混合',
            items: [
              { title: '读者功能', state: 'plan', src: 'builtin', plugin: 'reader', fb: { kind: 'issue', n: 1, label: '#1', href: '' } },
              { title: '坏状态', state: 'someday', src: 'builtin', plugin: 'home', fb: { kind: 'issue', n: 1, label: '#1', href: '' } },
              { title: '坏来源', state: 'plan', src: 'remote', plugin: 'home', fb: { kind: 'issue', n: 1, label: '#1', href: '' } },
              { title: 'issue 缺编号', state: 'plan', src: 'builtin', plugin: 'home', fb: { kind: 'issue', label: '#1', href: '' } },
              { title: '留下的', state: 'plan', src: 'builtin', plugin: 'home', fb: { kind: 'bili', label: '视频', href: 'https://www.bilibili.com/x' } },
            ],
          },
        ],
      }),
    )!;
    expect(d.roadmap).toHaveLength(1);
    expect(d.roadmap[0].items.map((i) => i.title)).toEqual(['留下的']);
    expect(d.roadmap[0].color).toBe('#7856d6');
    expect(d.roadmap[0].order).toBe(99);
  });

  it('主题里条目全坏则整主题丢掉；空 items 也算坏', () => {
    const bad = {
      theme: '空',
      items: [{ title: '读者', state: 'plan', src: 'builtin', plugin: 'reader', fb: { kind: 'issue', n: 1, label: '#1', href: '' } }],
    };
    expect(parseBzrData(sampleDoc({ roadmap: [bad] }))!.roadmap).toEqual([]);
    expect(parseBzrData(sampleDoc({ roadmap: [{ theme: '空' }] }))!.roadmap).toEqual([]);
  });
});

describe('反馈条目', () => {
  it('五态：显式优先，其次按 doneAt / rejectedAt 推导', () => {
    const base = {
      id: 'x',
      source: 'github-issue',
      summary: '摘要',
      title: '标题',
      submittedAt: '2026-12-01',
    };
    const d = parseBzrData(
      sampleDoc({
        feedback: [
          { key: 'feature', items: [
            { ...base, state: 'doing' },
            { ...base, id: 'y', rejectedAt: '2026-12-02' },
            { ...base, id: 'z', doneAt: '2026-12-03' },
            { ...base, id: 'w' },
            { ...base, id: 'v', state: '乱写', doneAt: '2026-12-04' },
          ] },
        ],
      }),
    )!;
    const items = d.feedback!.find((g) => g.key === 'feature')!.items;
    expect(items.map((i) => i.state)).toEqual(['doing', 'rejected', 'done', 'accepted', 'done']);
    expect(items.map((i) => i.id)).toEqual(['x', 'y', 'z', 'w', 'v']);
  });

  it('来源与日期不合法、必填缺失的条目丢掉', () => {
    const ok = { id: 'ok', source: 'qq-group', summary: 's', title: 't', submittedAt: '2026-12-01' };
    const d = parseBzrData(
      sampleDoc({
        feedback: [
          { key: 'bug', items: [
            { ...ok, id: 'a', source: 'weibo' },
            { ...ok, id: 'b', submittedAt: '2026/12/01' },
            { ...ok, id: 'c', submittedAt: '2026-13-01' },
            { ...ok, id: 'd', submittedAt: '2026-12-01 25:00' },
            { ...ok, id: 'e', title: '' },
            { ...ok, id: 'f', summary: '' },
            ok,
          ] },
        ],
      }),
    )!;
    expect(d.feedback![0].items.map((i) => i.id)).toEqual(['ok']);
  });

  it('提交 id / 仓库 / 版本号都做白名单收口', () => {
    const d = parseBzrData(
      sampleDoc({
        feedback: [
          { key: 'bug', items: [
            {
              id: 'a',
              source: 'github-issue',
              summary: 's',
              title: 't',
              submittedAt: '2026-12-01',
              commitRepo: 'evil/repo',
              commitId: 'javascript:alert(1)',
              commitDate: '不是日期',
              releaseVersion: 'v'.repeat(40),
              plugin: 'other',
              self: 'yes',
            },
          ] },
        ],
      }),
    )!;
    const it0 = d.feedback![0].items[0];
    expect(it0.commitRepo).toBe('');
    expect(it0.commitId).toBe('');
    expect(it0.commitDate).toBe('');
    expect(it0.releaseVersion).toHaveLength(20);
    expect(it0.plugin).toBe('');
    expect(it0.self).toBe(false);
  });

  it('commit 链接只在仓库与 8 位 id 都合法时拼', () => {
    const base = d();
    function d() {
      return parseBzrData(sampleDoc())!.feedback![0].items[0];
    }
    expect(feedbackCommitUrl(base)).toBe('https://github.com/yeshimei/bz/commit/abcdef12');
    expect(feedbackCommitUrl({ ...base, commitId: '' })).toBe('');
    expect(feedbackCommitUrl({ ...base, commitRepo: 'x' })).toBe('');
  });
});

describe('公告', () => {
  it('四种块都收，标题 / 摘要 / 截止 / 定向插件可选', () => {
    const a = parseBzrAnnouncement(sampleDoc().announcement)!;
    expect(a).toMatchObject({ id: 'a1', until: '2026-12-20' });
    expect(a.plugins).toEqual(['bz-home', 'bz-reader']);
    expect(a.blocks.map((b) => b.type)).toEqual(['text', 'image', 'link', 'video']);
  });

  it('没有 id / 一块都不剩 → null；块文案缺 zh 也丢', () => {
    expect(parseBzrAnnouncement({ blocks: [{ type: 'text', text: l10n('x') }] })).toBeNull();
    // 公告块文案：zh 必填，en 可缺；缺 zh 的块丢弃后一块不剩 → null
    expect(parseBzrAnnouncement({ id: 'a', blocks: [{ type: 'text', text: { en: 'only en' } }] })).toBeNull();
    expect(parseBzrAnnouncement({ id: 'a', blocks: [{ type: 'text', text: { zh: 'x' } }] })).not.toBeNull();
    expect(parseBzrAnnouncement(null)).toBeNull();
  });

  it('媒体只收 https，坏块丢掉，最多 8 块', () => {
    const blocks = [
      { type: 'image', src: 'http://example.com/x.png' },
      { type: 'video', href: 'javascript:alert(1)' },
      ...Array.from({ length: 10 }, () => ({ type: 'image', src: 'https://example.com/y.png' })),
    ];
    const a = parseBzrAnnouncement({ id: 'a', blocks })!;
    expect(a.blocks).toHaveLength(8);
    expect(a.blocks.every((b) => b.type === 'image')).toBe(true);
  });

  it('插件白名单只留六个已知插件 id，未知值丢弃', () => {
    const a = parseBzrAnnouncement({
      id: 'a',
      plugins: ['bz-home', 'bz-reader', 'Bad Id', 3, ...Array.from({ length: 10 }, (_, i) => `p${i}`)],
      blocks: [{ type: 'text', text: l10n('x') }],
    })!;
    expect(a.plugins).toEqual(['bz-home', 'bz-reader']);
  });

  it('到期判断：北京时间当天 23:59:59.999 前仍显示，过后才算过期', () => {
    const a = parseBzrAnnouncement({ id: 'a', until: '2026-12-14', blocks: [{ type: 'text', text: l10n('x') }] })!;
    // 2026-12-14 23:59:59.999 +08 = 2026-12-14 15:59:59.999Z
    expect(announcementExpired(a, new Date('2026-12-14T15:59:59.999Z'))).toBe(false);
    expect(announcementExpired(a, new Date('2026-12-14T16:00:00.000Z'))).toBe(true);
    expect(announcementExpired({ ...a, until: undefined })).toBe(false);
    expect(announcementExpired({ ...a, until: '乱写' })).toBe(false);
  });
});

describe('内存 / 缓存 / 刷新', () => {
  it('没有数据时给内置兜底：空日志、赞助链接、群号', () => {
    const d = currentBzrData();
    expect(d.changelog).toEqual([]);
    expect(d.links.support).toBeTruthy();
    expect(d.links.qqGroup).toBe('1130883117');
    expect(currentQqGroupNumber()).toBe('1130883117');
    expect(bzrDataStatus()).toBe('idle');
    expect(HOME_ROADMAP_FALLBACK.length).toBeGreaterThan(0);
  });

  it('刷新成功：状态 ready、通知订阅者、写缓存', async () => {
    const fn = vi.fn();
    const off = onBzrDataChange(fn);
    let calls = 0;
    _setBzrHttpForTests(async (url) => {
      calls += 1;
      return url.startsWith('https://raw.githubusercontent.com') ? JSON.stringify(sampleDoc()) : null;
    });
    expect(await refreshBzrData()).toBe(true);
    expect(calls).toBe(1);
    expect(bzrDataStatus()).toBe('ready');
    expect(fn).toHaveBeenCalled();
    expect(currentBzrData().version).toBe(5);
    expect(localStorage.getItem(BZR_CACHE_KEY)).toBeTruthy();
    off();
  });

  it('GitHub 挂了会换反代，内容一样能用', async () => {
    _setBzrHttpForTests(async (url) =>
      url.startsWith('https://gh-proxy.com/') ? JSON.stringify(sampleDoc()) : null,
    );
    expect(await refreshBzrData()).toBe(true);
    expect(currentBzrData().version).toBe(5);
  });

  it('三条都拿不到：首次失败状态 failed 并通知，返回 false', async () => {
    const fn = vi.fn();
    onBzrDataChange(fn);
    _setBzrHttpForTests(async () => null);
    expect(await refreshBzrData()).toBe(false);
    expect(bzrDataStatus()).toBe('failed');
    expect(fn).toHaveBeenCalled();
  });

  it('坏数据不覆盖已有好数据', async () => {
    _setBzrHttpForTests(async () => JSON.stringify(sampleDoc()));
    await refreshBzrData({ force: true });

    _setBzrHttpForTests(async () => '<html>被劫持</html>');
    expect(await refreshBzrData({ force: true })).toBe(false);
    expect(currentBzrData().version).toBe(5);
    expect(bzrDataStatus()).toBe('ready');
  });

  it('缓存恢复：重置内存后从 localStorage 读回', async () => {
    _setBzrHttpForTests(async () => JSON.stringify(sampleDoc()));
    await refreshBzrData({ force: true });
    const at = bzrDataFetchedAt();
    expect(at).toBeGreaterThan(0);

    _resetBzrDataForTests();
    expect(currentBzrData()).toMatchObject({ version: 5 });
    expect(bzrDataFetchedAt()).toBe(at);
    expect(bzrDataStatus()).toBe('ready');
  });

  it('缓存版本对不上 / JSON 坏掉都忽略', () => {
    const valid = { v: BZR_CACHE_VERSION - 1, at: NOW, data: sampleDoc() };
    localStorage.setItem(BZR_CACHE_KEY, JSON.stringify(valid));
    expect(currentBzrData().version).toBe(1);

    localStorage.setItem(BZR_CACHE_KEY, '{oops');
    _resetBzrDataForTests();
    expect(currentBzrData().version).toBe(1);
  });

  it('24 小时内不重复请求；force 可以强制刷', async () => {
    let calls = 0;
    _setBzrHttpForTests(async () => {
      calls += 1;
      return JSON.stringify(sampleDoc());
    });
    await refreshBzrData({ force: true });
    expect(calls).toBe(1);

    expect(await refreshBzrData()).toBe(false);
    expect(calls).toBe(1);

    vi.setSystemTime(NOW + 25 * 60 * 60 * 1000);
    expect(await refreshBzrData()).toBe(true);
    expect(calls).toBe(2);
  });

  it('失败后 60 秒内不重试', async () => {
    let calls = 0;
    _setBzrHttpForTests(async () => {
      calls += 1;
      return null;
    });
    await refreshBzrData({ force: true });
    expect(calls).toBe(3);
    expect(await refreshBzrData()).toBe(false);
    expect(calls).toBe(3);
  });

  it('并发刷新共用一次请求', async () => {
    let calls = 0;
    _setBzrHttpForTests(async () => {
      calls += 1;
      return JSON.stringify(sampleDoc());
    });
    const a = refreshBzrData({ force: true });
    const b = refreshBzrData({ force: true });
    expect(await a).toBe(true);
    expect(await b).toBe(true);
    expect(calls).toBe(1);
  });

  it('没有公告 / 公告过期 / 定向别的插件时返回 null', async () => {
    _setBzrHttpForTests(async () => JSON.stringify(sampleDoc()));
    await refreshBzrData({ force: true });
    expect(currentAnnouncement(new Date('2026-12-19T10:00:00Z'))).toBeTruthy();
    expect(currentAnnouncement(new Date('2026-12-21T10:00:00Z'))).toBeNull();

    _setBzrHttpForTests(async () => JSON.stringify(sampleDoc({
      announcement: { id: 'b', plugins: ['bz-reader'], blocks: [{ type: 'text', text: l10n('x') }] },
    })));
    await refreshBzrData({ force: true });
    expect(currentAnnouncement()).toBeNull();
  });

  it('购买链接按语言取，远程缺省时回内置', () => {
    const d = parseBzrData(sampleDoc())!;
    expect(purchaseUrlFor(true, d)).toBe('https://wzyp.cn/shop/cn');
    expect(purchaseUrlFor(false, d)).toBe('https://www.creem.io/stores/baizai');
    expect(purchaseUrlFor(true, null)).toContain('wzyp.cn');
    expect(purchaseUrlFor(false, null)).toContain('creem.io');
  });

  it('订阅者抛错不影响其他订阅者', async () => {
    const good = vi.fn();
    onBzrDataChange(() => {
      throw new Error('炸');
    });
    onBzrDataChange(good);
    _setBzrHttpForTests(async () => JSON.stringify(sampleDoc()));
    await refreshBzrData({ force: true });
    expect(good).toHaveBeenCalled();
  });
});

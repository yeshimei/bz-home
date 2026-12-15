import { beforeEach, describe, expect, it } from 'vitest';
import {
  PATRON_CACHE_KEY,
  _resetPatronsForTests,
  _setPatronsHttpForTests,
  refreshPatrons,
  type Patron,
} from '../src/data/patrons';
import { RELEASES } from '../src/releases';
import { aboutHomeHTML, aboutPageHTML, logHTML, supportHTML, type AboutState, type PageLinks } from '../src/pages';

const links: PageLinks = {
  repo: 'https://github.com/yeshimei/bz-home',
  video: 'https://www.bilibili.com/video/BV1wkC4zrE7Z',
  releases: 'https://github.com/yeshimei/bz-home/releases',
  sponsor: 'https://wzyp.cn/shop/IFCEI5I3',
  qqGroup: '1130883117',
};

const baseState = (patch: Partial<AboutState> = {}): AboutState => ({
  version: '0.2.1',
  view: 'home',
  logIndex: 0,
  latest: '',
  checking: false,
  checkedAt: 0,
  ...patch,
});

function seed(list: Patron[], at = Date.now()): void {
  window.localStorage.setItem(PATRON_CACHE_KEY, JSON.stringify({ v: 1, at, list }));
  _resetPatronsForTests();
}

beforeEach(() => {
  _resetPatronsForTests();
});

describe('aboutHomeHTML', () => {
  it('品牌区带版本号与两个页面入口', () => {
    const html = aboutHomeHTML(baseState(), links);
    expect(html).toContain('bz home');
    expect(html).toContain('v0.2.1 · 可停靠的入口面板');
    expect(html).toContain('更新日志');
    expect(html).toContain('支持作者');
    expect(html).toContain(`data-abt-go="log"`);
    expect(html).toContain('data-ext="github"');
  });

  it('线上更新状态分五种写法', () => {
    expect(aboutHomeHTML(baseState({ latest: '0.3.0' }), links)).toContain('线上最新 v0.3.0');
    expect(aboutHomeHTML(baseState({ latest: '0.2.1' }), links)).toContain('已是最新版本');
    expect(aboutHomeHTML(baseState({ latest: '0.1.0' }), links)).toContain('本地版本比线上新');
    expect(aboutHomeHTML(baseState({ failed: true }), links)).toContain('这次没查到，稍后再试');
    expect(aboutHomeHTML(baseState({ latest: '' }), links)).toContain('还没有查到线上版本');
  });

  it('可更新时出现「可更新」胶囊', () => {
    expect(aboutHomeHTML(baseState({ latest: '0.3.0' }), links)).toContain('bzhm-set-pill">可更新');
    expect(aboutHomeHTML(baseState({ latest: '0.2.1' }), links)).not.toContain('>可更新<');
  });

  it('检查中：按钮禁用、文案换成检查中', () => {
    const html = aboutHomeHTML(baseState({ checking: true }), links);
    expect(html).toContain('正在检查…');
    expect(html).toContain('data-upd-check disabled');
    expect(html).toContain('检查中…');
  });

  it('检查失败优先显示失败文案，即使 checking 已结束', () => {
    expect(aboutHomeHTML(baseState({ failed: true, latest: '9.9.9' }), links)).toContain('这次没查到');
  });

  it('没查过时显示「还没查过」', () => {
    expect(aboutHomeHTML(baseState(), links)).toContain('还没查过');
  });

  it('查过时间按本地口径格式化', () => {
    const ts = new Date(2026, 0, 5, 9, 7).getTime();
    expect(aboutHomeHTML(baseState({ checkedAt: ts }), links)).toContain('2026.01.05 09:07');
  });

  it('有支持者时显示人数', () => {
    seed([
      { name: '甲', amount: 6, date: '2026-01-01' },
      { name: '乙', amount: 'patron', date: '2026-01-02' },
    ]);
    const html = aboutHomeHTML(baseState(), links);
    expect(html).toContain('bzhm-pg-cell-n">2');
  });
});

describe('logHTML / changelog', () => {
  it('左栏列出全部版本，当前版本高亮', () => {
    const html = logHTML(baseState({ logIndex: 1 }), links);
    for (const r of RELEASES) expect(html).toContain(`v${r.version}`);
    expect(html).toContain('data-chgn-index="1"');
    expect((html.match(/is-on/g) ?? []).length).toBe(1);
    expect(html).toContain(`bz home · ${RELEASES.length} 个版本`);
  });

  it('logIndex 越界被夹到合法范围', () => {
    const last = logHTML(baseState({ logIndex: 999 }), links);
    expect(last).toContain(`v${RELEASES[RELEASES.length - 1].version}`);
    const first = logHTML(baseState({ logIndex: -5 }), links);
    expect(first).toContain(`v${RELEASES[0].version}`);
  });

  it('当前版本标「当前」，其余标日期', () => {
    const html = logHTML(baseState({ logIndex: 0, version: RELEASES[0].version }), links);
    expect(html).toContain('<small>当前</small>');
  });

  it('三种分组按 新增 / 改进 / 修复 出现', () => {
    const html = logHTML(baseState({ logIndex: 0 }), links);
    expect(html).toContain('bzhm-chgn-g-add');
    expect(html).toMatch(/新增|改进|修复/);
    expect(html).toContain('条');
  });

  it('返回按钮回到关于页', () => {
    expect(logHTML(baseState(), links)).toContain('data-abt-back');
  });
});

describe('supportHTML', () => {
  it('没有名单且从没拉过：提示稍后再试', () => {
    expect(supportHTML(links)).toContain('名单还没拉到，稍后再试。');
  });

  it('正在拉：提示加载中', () => {
    _setPatronsHttpForTests(() => new Promise(() => {}));
    void refreshPatrons({ force: true });
    expect(supportHTML(links)).toContain('名单正在加载…');
  });

  it('有名单：序号倒排、金额、日期、留言', () => {
    seed([
      { name: '甲', amount: 6, date: '2026-01-01', message: '加油' },
      { name: '乙', amount: 'patron', date: '2026-01-02' },
    ]);
    const html = supportHTML(links);
    expect(html).toContain('02');
    expect(html).toContain('01');
    expect(html).toContain('甲');
    expect(html).toContain('¥6');
    expect(html).toContain('赞助人');
    expect(html).toContain('2026.01.01');
    expect(html).toContain('加油');
    expect(html).toContain('支持者名单');
    expect(html).toContain('data-sup-count>2<');
  });

  it('昵称与留言走转义，不会变成标签', () => {
    seed([{ name: '<b>甲</b>', amount: 1, date: '2026-01-01', message: '<img src=x>' }]);
    const html = supportHTML(links);
    expect(html).toContain('&lt;b&gt;甲&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).not.toContain('<img src=x>');
  });

  it('金额非数字时原样转义显示，不出现 ¥NaN', () => {
    seed([{ name: '甲', amount: 'x' as unknown as number, date: '2026-01-01' }]);
    const html = supportHTML(links);
    expect(html).not.toContain('¥NaN');
  });

  it('赞助店与 Star 入口都在', () => {
    const html = supportHTML(links);
    expect(html).toContain('data-ext="sponsor"');
    expect(html).toContain('data-ext="github"');
    expect(html).toContain('微信赞赏码');
  });
});

describe('aboutPageHTML', () => {
  it('按 view 分发三个页面', () => {
    expect(aboutPageHTML(baseState({ view: 'home' }), links)).toContain('bzhm-pg-about');
    expect(aboutPageHTML(baseState({ view: 'log' }), links)).toContain('bzhm-pg-log');
    expect(aboutPageHTML(baseState({ view: 'support' }), links)).toContain('bzhm-pg-sup');
  });
});
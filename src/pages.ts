/* ============================================================
 * bz home · 设置页里的关于 / 更新日志 / 路线图 / 支持作者
 *
 * 这些页面不再各自弹窗：全部渲染进设置层的 `.bzhm-set-pane`，由
 * PaperOverlay 负责事件与重绘。版式沿用 bz / bz Reader 的同一套纸感令牌，
 * 只把「弹窗壳」换成「页」。
 * ============================================================ */
import { brandHtml, iconHtml } from './panel';
import type { ActivationRecord } from './activation';
import { RELEASES, type Release } from './releases';
import {
  HOME_ROADMAP_FALLBACK,
  currentBzrData,
  feedbackCommitUrl,
  safeFeedbackUrl,
  type BzrFeedback,
  type RoadmapItem,
  type RoadmapState,
  type RoadmapTheme,
} from './data/bzr-data';
import { currentPatrons, patronsStatus, type Patron } from './data/patrons';
import { formatRewardDate } from './data/reward';
import { hasUpdate } from './data/plugin-update';
import { locale, t } from './i18n';
import { REWARD_CODE } from './reward-code';

export type AboutView = 'home' | 'log' | 'support';
export type LogView = 'log' | 'roadmap' | 'feature' | 'bug';

export interface AboutState {
  version: string;
  activation: ActivationRecord | null;
  view: AboutView;
  logView: LogView;
  logIndex: number;
  latest: string;
  checking: boolean;
  checkedAt: number;
  failed?: boolean;
}

export interface PageLinks {
  repo: string;
  video: string;
  releases: string;
  sponsor: string;
  qqGroup: string;
}

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const IC = {
  github:
    '<path d="M10 2.9a7.1 7.1 0 0 0-2.24 13.84c.35.06.48-.15.48-.34v-1.2c-1.97.43-2.39-.95-2.39-.95-.32-.82-.79-1.04-.79-1.04-.65-.44.05-.43.05-.43.72.05 1.1.74 1.1.74.64 1.1 1.68.78 2.09.6.06-.47.25-.78.45-.96-1.57-.18-3.22-.79-3.22-3.5 0-.78.28-1.41.74-1.91-.08-.18-.32-.9.07-1.88 0 0 .6-.19 1.96.73a6.8 6.8 0 0 1 3.6 0c1.36-.92 1.96-.73 1.96-.73.39.98.15 1.7.07 1.88.46.5.74 1.13.74 1.91 0 2.72-1.66 3.32-3.24 3.5.26.22.49.66.49 1.33v1.98c0 .19.13.4.49.34A7.1 7.1 0 0 0 10 2.9Z"/>',
  video: '<rect x="3.2" y="4.6" width="13.6" height="10.8" rx="2.2"/><path d="M8.3 7.7l4.4 2.3-4.4 2.3Z"/>',
  heart: '<path d="M10 16.1S3.6 12.4 3.6 7.9A3.4 3.4 0 0 1 10 6a3.4 3.4 0 0 1 6.4 1.9c0 4.5-6.4 8.2-6.4 8.2Z"/>',
  spark: '<path d="M10 3v3M10 14v3M3 10h3M14 10h3M5 5l2 2M13 13l2 2M15 5l-2 2M7 13l-2 2"/>',
  chat: '<path d="M3.4 5.6a2 2 0 0 1 2-2h9.2a2 2 0 0 1 2 2v5.2a2 2 0 0 1-2 2H9l-3.4 3v-3H5.4a2 2 0 0 1-2-2Z"/>',
};

function svg(path: string, size = 14): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function fmtTime(ts: number): string {
  if (!ts) return t('还没查过');
  const d = new Date(ts);
  const p = (n: number): string => String(n).padStart(2, '0');
  return locale() === 'en'
    ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
    : `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function releaseCount(r: Release): number {
  return (r.add?.length || 0) + (r.imp?.length || 0) + (r.fix?.length || 0);
}

function noteText(note: { zh: string; en: string }): string {
  return locale() === 'en' ? note.en : note.zh;
}

/* ---------------- 关于 ---------------- */

export function aboutHomeHTML(s: AboutState, links: PageLinks): string {
  const act = s.activation;
  const badge = act
    ? `<span class="bzhm-about-badge${act.kind === 'patron' ? ' bzhm-about-badge--patron' : ''}">${
      act.kind === 'patron' ? t('赞助人') : t('内测版')
    }</span>`
    : '';
  const patronCount = currentPatrons().length;
  const roadmapCount = roadmapThemes().reduce((n, th) => n + th.items.length, 0);
  const logCount = RELEASES.length;
  const canUpdate = Boolean(s.latest && hasUpdate(s.version, s.latest));
  const updateLine = s.failed && !s.checking
    ? t('这次没查到，稍后再试')
    : !s.latest
      ? t('还没有查到线上版本')
      : canUpdate
        ? t('线上最新 v{latest}', { latest: s.latest })
        : s.latest === s.version
          ? t('已是最新版本')
          : t('本地版本比线上新');

  return `<div class="bzhm-pg bzhm-pg-about">
    <div class="bzhm-pg-brand">
      <span class="bzhm-pg-logo">${brandHtml(26)}</span>
      <div class="bzhm-pg-id">
        <b>bz home</b>
        <span>${t('v{version} · 可停靠的入口面板', { version: s.version })}</span>
      </div>
      ${badge}
      <div class="bzhm-pg-exits">
        <button type="button" class="bzhm-pg-exit" data-ext="github" title="${t('GitHub 仓库')}" aria-label="${t('GitHub 仓库')}">${svg(IC.github, 15)}</button>
        <button type="button" class="bzhm-pg-exit" data-ext="video" title="${t('视频教程')}" aria-label="${t('视频教程')}">${svg(IC.video, 15)}</button>
        <button type="button" class="bzhm-pg-exit" data-copy-qq title="${t('复制 QQ 群号')}" aria-label="${t('复制 QQ 群号')}">${svg(IC.chat, 15)}</button>
        <button type="button" class="bzhm-pg-exit bzhm-pg-exit--heart" data-abt-go="support" title="${t('支持作者')}" aria-label="${t('支持作者')}">${svg(IC.heart, 15)}</button>
        <button type="button" class="bzhm-pg-exit bzhm-pg-exit--spark" data-abt-go="log" title="${t('更新日志')}" aria-label="${t('更新日志')}">${svg(IC.spark, 15)}</button>
      </div>
    </div>
    <p class="bzhm-pg-lead">${t('本身不渲染任何域内容，只把读书、复习、记账和 Obsidian 命令收进一页入口。面板可以停靠到浮窗、侧栏、底栏、图标区、页眉等 11 种形态。')}</p>
    <div class="bzhm-pg-cells">
      <button type="button" class="bzhm-pg-cell" data-abt-go="log">
        <span class="bzhm-pg-cell-ic bzhm-pg-cell-ic--spark">${svg(IC.spark, 16)}</span>
        <span class="bzhm-pg-cell-t"><b>${t('更新日志')}</b></span>
        <span class="bzhm-pg-cell-n">${logCount}</span>
        <span class="bzhm-pg-cell-go">${iconHtml('chevRight', 12)}</span>
      </button>
      <button type="button" class="bzhm-pg-cell" data-abt-go="support">
        <span class="bzhm-pg-cell-ic bzhm-pg-cell-ic--heart">${svg(IC.heart, 16)}</span>
        <span class="bzhm-pg-cell-t"><b>${t('支持作者')}</b></span>
        <span class="bzhm-pg-cell-n">${patronCount || ''}</span>
        <span class="bzhm-pg-cell-go">${iconHtml('chevRight', 12)}</span>
      </button>
      <button type="button" class="bzhm-pg-cell" data-abt-go="log" data-log-view="roadmap">
        <span class="bzhm-pg-cell-ic">${iconHtml('graph', 16)}</span>
        <span class="bzhm-pg-cell-t"><b>${t('路线图')}</b></span>
        <span class="bzhm-pg-cell-n">${roadmapCount || ''}</span>
        <span class="bzhm-pg-cell-go">${iconHtml('chevRight', 12)}</span>
      </button>
    </div>
    <div class="bzhm-pg-group">
      <h5>${t('版本')}</h5>
      <div class="bzhm-set-row"><div class="bzhm-set-l"><b>${t('当前版本')}</b><span>v${esc(s.version)}</span></div>
        ${canUpdate ? `<span class="bzhm-set-pill">${t('可更新')}</span>` : ''}</div>
      <div class="bzhm-set-row"><div class="bzhm-set-l"><b>${t('检查更新')}</b><span data-upd-line>${
        s.checking ? t('正在检查…') : esc(updateLine)
      }</span></div>
        <button type="button" class="bzhm-mdl-btn" data-upd-check${s.checking ? ' disabled' : ''}>${
          s.checking ? t('检查中…') : t('立即检查')
        }</button></div>
      <div class="bzhm-set-row"><div class="bzhm-set-l"><b>${t('上次检查')}</b><span>${esc(fmtTime(s.checkedAt))}</span></div>
        <span class="bzhm-set-pill">${t('24 小时一次')}</span></div>
    </div>
    <div class="bzhm-pg-facts">
      <span><i></i>${t('11 种形态')}</span>
      <span><i></i>${t('多副本独立停靠')}</span>
      <span><i></i>${t('全局命令入口')}</span>
    </div>
    <p class="bzhm-pg-foot-note">${t('MIT · yeshimei · 免费插件')}</p>
  </div>`;
}

/* ---------------- 更新日志 ---------------- */

const GROUP_META: Array<{ key: 'add' | 'imp' | 'fix'; cls: string }> = [
  { key: 'add', cls: 'add' },
  { key: 'imp', cls: 'imp' },
  { key: 'fix', cls: 'fix' },
];

function groupLabel(key: 'add' | 'imp' | 'fix'): string {
  if (key === 'add') return t('新增');
  if (key === 'imp') return t('改进');
  return t('修复');
}

function releaseBody(r: Release): string {
  const groups = GROUP_META.map((g) => {
    const notes = r[g.key] || [];
    if (!notes.length) return '';
    return `<section class="bzhm-chgn-grp">
      <h4 class="bzhm-chgn-grp-hd"><i class="bzhm-chgn-g-${g.cls}"></i>${groupLabel(g.key)}<span class="bzhm-chgn-grp-cnt">${notes.length}</span></h4>
      ${notes.map((n) => `<div class="bzhm-chgn-row"><span class="bzhm-chgn-k">${esc(noteText(n.k))}</span><span class="bzhm-chgn-t">${esc(noteText(n.t))}</span></div>`).join('')}
    </section>`;
  }).join('');
  return groups || `<div class="bzhm-chgn-empty">${t('这个版本没有记录。')}</div>`;
}

function changelogHTML(s: AboutState, links: PageLinks): string {
  const active = Math.min(Math.max(0, s.logIndex), RELEASES.length - 1);
  const r = RELEASES[active];
  const patronCount = currentPatrons().length;
  return `<aside class="bzhm-chgn-rail">
      <div class="bzhm-chgn-rail-hd"><b>bz home</b><span>CHANGELOG</span></div>
      <div class="bzhm-chgn-vers bzhm-noscroll" data-chgn-list>
        ${RELEASES.map((rel, i) => `<button type="button" class="bzhm-chgn-v${i === active ? ' is-on' : ''}" data-chgn-index="${i}">
          <span class="v">v${esc(rel.version)}</span>
          <span class="d">${esc(formatRewardDate(rel.date))}</span>
          <span class="n">${releaseCount(rel)}</span>
        </button>`).join('')}
      </div>
      <div class="bzhm-chgn-rail-ft">${t('bz home · {n} 个版本', { n: RELEASES.length })}</div>
    </aside>
    <div class="bzhm-chgn-main">
      <div class="bzhm-chgn-hd">
        <div class="bzhm-chgn-eyebrow">RELEASE NOTES</div>
        <h3 class="bzhm-chgn-ver">v${esc(r.version)}<small>${r.version === s.version ? t('当前') : esc(formatRewardDate(r.date))}</small></h3>
        <div class="bzhm-chgn-meta"><span>${esc(formatRewardDate(r.date))}</span><i class="bzhm-chgn-sep"></i><span>${t('{n} 条', { n: releaseCount(r) })}</span><i class="bzhm-chgn-sep"></i><span>bz home</span></div>
      </div>
      <div class="bzhm-chgn-body bzhm-noscroll">${releaseBody(r)}</div>
      <div class="bzhm-chgn-ft">
        <button type="button" class="bzhm-chgn-link" data-ext="github" aria-label="${t('GitHub 仓库')}" title="${t('GitHub 仓库')}">${svg(IC.github, 15)}</button>
        <button type="button" class="bzhm-chgn-link" data-ext="video" aria-label="${t('视频教程')}" title="${t('视频教程')}">${svg(IC.video, 15)}</button>
        <button type="button" class="bzhm-chgn-support" data-abt-go="support">${svg(IC.heart, 14)}${t('支持作者')}<span class="bzhm-chgn-count">${patronCount > 99 ? '99+' : patronCount || ''}</span></button>
      </div>`;
}

/* ---------------- 路线图 ---------------- */

function stateLabel(state: RoadmapState): string {
  if (state === 'done') return t('已做');
  if (state === 'doing') return t('在做');
  return t('计划');
}

function roadmapThemes(): RoadmapTheme[] {
  const data = currentBzrData();
  const mine = data.roadmap
    .map((theme) => ({
      ...theme,
      items: theme.items.filter((it) => it.plugin === 'home'),
    }))
    .filter((theme) => theme.items.length > 0)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  // 远程数据还没补上首页条目时用内置兜底，测试版也不至于空着
  return mine.length ? mine : HOME_ROADMAP_FALLBACK;
}

function roadmapItemHTML(it: RoadmapItem): string {
  const fb = it.fb;
  const href = fb?.href ? safeFeedbackUrl(fb.href) : null;
  const label = fb?.label ? esc(t(fb.label)) : '';
  const fbHTML = href
    ? `<a class="bzhm-road-fb" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label || t('进展')} ↗</a>`
    : label
      ? `<span class="bzhm-road-fb">${label}</span>`
      : '';
  return `<div class="bzhm-road-item bzhm-road-item--${it.state}">
    <span class="bzhm-road-dot bzhm-road-dot--${it.state}" title="${stateLabel(it.state)}" aria-label="${stateLabel(it.state)}"></span>
    <span class="bzhm-road-t">${esc(t(it.title))}</span>
    ${fbHTML}
  </div>`;
}

function roadmapHTML(): string {
  const themes = roadmapThemes();
  if (!themes.length) {
    return `<div class="bzhm-pg-empty">${t('路线图还没拉到。联网后会自动补上，也可以稍后再打开这一页。')}</div>`;
  }
  return `<div class="bzhm-pg-road">
    <p class="bzhm-pg-hint">${t('按主题排。状态点：绿=已做，琥珀=在做，灰=计划。右侧标签是它落地或讨论的位置。')}</p>
    ${themes.map((theme) => `<section class="bzhm-road-theme">
      <h4 class="bzhm-road-thead"><i class="bzhm-road-swatch" style="background:${esc(theme.color || 'var(--accent)')}"></i>${esc(t(theme.theme))}<span>${t('{n} 项', { n: theme.items.length })}</span></h4>
      <div class="bzhm-road-list">${theme.items.map(roadmapItemHTML).join('')}</div>
    </section>`).join('')}
  </div>`;
}

/* ---------------- 反馈 ---------------- */

function feedbackStateLabel(state: string | undefined): string {
  switch (state) {
    case 'accepted': return t('已采纳');
    case 'rejected': return t('暂不做');
    case 'done': return t('已做');
    case 'doing': return t('在做');
    case 'invalid': return t('无效');
    default: return t('已收到');
  }
}

function feedbackItemHTML(it: BzrFeedback): string {
  const commit = feedbackCommitUrl(it);
  const href = it.href ? safeFeedbackUrl(it.href) : null;
  const link = href || (commit ? safeFeedbackUrl(commit) : null);
  const scheme = link ? `<a class="bzhm-fb-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${t('查看')} ↗</a>` : '';
  const date = it.submittedAt ? esc(it.submittedAt) : '';
  return `<div class="bzhm-fb-item">
    <span class="bzhm-fb-state bzhm-fb-state--${esc(it.state || 'accepted')}">${feedbackStateLabel(it.state)}</span>
    <span class="bzhm-fb-t">${esc(it.summary || it.title || '')}</span>
    <span class="bzhm-fb-meta">${esc(date)}${scheme}</span>
  </div>`;
}

function homeFeedback(kind: 'feature' | 'bug'): BzrFeedback[] {
  const group = (currentBzrData().feedback || []).find((g) => g.key === kind);
  return (group?.items || []).filter((it) => it.plugin === 'home' || it.domain === 'home');
}

function feedbackHTML(kind: 'feature' | 'bug'): string {
  const items = homeFeedback(kind);
  if (!items.length) {
    return `<div class="bzhm-pg-empty">${kind === 'feature'
      ? t('还没有功能建议。发到 QQ 频道或 GitHub issue 的都会被收进来。')
      : t('还没有问题反馈。遇到问题在 QQ 频道或 GitHub issue 里说一声。')}</div>`;
  }
  return `<div class="bzhm-pg-fb">
    <p class="bzhm-pg-hint">${kind === 'feature'
      ? t('按提交时间倒序；状态由作者标注。')
      : t('按提交时间倒序；已修的在提交链接里能看到改动。')}</p>
    <div class="bzhm-fb-list">${items.map(feedbackItemHTML).join('')}</div>
  </div>`;
}

/* ---------------- 日志页外壳 ---------------- */

export function logHTML(s: AboutState, links: PageLinks): string {
  const views: Array<{ id: LogView; label: string; count: number }> = [
    { id: 'log', label: t('更新日志'), count: RELEASES.length },
    { id: 'roadmap', label: t('路线图'), count: roadmapThemes().reduce((n, th) => n + th.items.length, 0) },
    { id: 'feature', label: t('功能建议'), count: homeFeedback('feature').length },
    { id: 'bug', label: t('问题反馈'), count: homeFeedback('bug').length },
  ];
  const view = s.logView;
  const body = view === 'roadmap'
    ? roadmapHTML()
    : view === 'feature'
      ? feedbackHTML('feature')
      : view === 'bug'
        ? feedbackHTML('bug')
        : null;
  return `<div class="bzhm-pg bzhm-pg-log">
    <div class="bzhm-pg-nav">
      <button type="button" class="bzhm-pg-back" data-abt-back>${iconHtml('chevLeft', 13)}${t('关于')}</button>
      <div class="bzhm-pg-views" role="tablist">
        ${views.map((v) => `<button type="button" role="tab" aria-selected="${view === v.id}" class="bzhm-pg-view${view === v.id ? ' bzhm-is-on' : ''}" data-log-view="${v.id}">${v.label}${v.count ? `<i>${v.count}</i>` : ''}</button>`).join('')}
      </div>
    </div>
    ${body ? `<div class="bzhm-pg-body bzhm-pg-body--box bzhm-noscroll">${body}</div>`
      : `<div class="bzhm-pg-body bzhm-pg-body--chgn bzhm-noscroll"><div class="bzhm-pg-chgn">${changelogHTML(s, links)}</div></div>`}
  </div>`;
}

/* ---------------- 支持作者 ---------------- */

function amountText(p: Patron): string {
  return p.amount === 'patron' ? t('赞助人') : `¥${Number(p.amount).toString()}`;
}

function patronRows(list: readonly Patron[]): string {
  if (!list.length) {
    return `<div class="bzhm-sup-empty">${patronsStatus() === 'loading' ? t('名单正在加载…') : t('名单还没拉到，稍后再试。')}</div>`;
  }
  const total = list.length;
  const items = list.map((p, i) => `<li class="bzhm-sup-item">
      <span class="bzhm-sup-no">${String(total - i).padStart(2, '0')}</span>
      <div class="bzhm-sup-who-col">
        <div class="bzhm-sup-who-row">
          <b class="bzhm-sup-who">${esc(p.name)}</b>
          <span class="bzhm-sup-meta">
            <span class="bzhm-sup-amt">${esc(amountText(p))}</span>
            <time class="bzhm-sup-when">${esc(formatRewardDate(p.date))}</time>
          </span>
        </div>
        ${p.message ? `<p class="bzhm-sup-msg">${esc(p.message)}</p>` : ''}
      </div>
    </li>`).join('');
  return `<ol class="bzhm-sup-names">${items}</ol>`;
}

export function supportHTML(links: PageLinks): string {
  const list = currentPatrons();
  return `<div class="bzhm-pg bzhm-pg-sup">
    <div class="bzhm-pg-nav">
      <button type="button" class="bzhm-pg-back" data-abt-back>${iconHtml('chevLeft', 13)}${t('关于')}</button>
      <div class="bzhm-pg-nav-title">${t('支持作者')}</div>
    </div>
    <div class="bzhm-pg-body bzhm-pg-body--box bzhm-noscroll">
      <p class="bzhm-pg-lead">${t('插件、教程和维护都是一个人在做。用得顺手的话，扫码赞赏一杯咖啡；留名会出现在下面的名单里。')}</p>
      <div class="bzhm-sup-code">
        <div class="bzhm-sup-code-box"><img src="${REWARD_CODE}" alt="${t('微信赞赏码')}" draggable="false"></div>
        <p class="bzhm-sup-ways">${t('扫码后用微信赞赏')}</p>
        <div class="bzhm-sup-exits">
          <button type="button" class="bzhm-sup-sponsor" data-ext="sponsor">${t('成为赞助人')}</button>
          <span class="bzhm-sup-exit-sep" aria-hidden="true">·</span>
          <button type="button" class="bzhm-sup-star" data-ext="github">${t('给个 Star')}</button>
        </div>
      </div>
      <div class="bzhm-sup-list">
        <div class="bzhm-sup-list-hd">
          <b>${t('支持者名单')}</b>
          <span data-sup-count>${list.length || ''}</span>
        </div>
        <div class="bzhm-sup-list-body" data-sup-rows>${patronRows(list)}</div>
      </div>
      <p class="bzhm-pg-foot-note">${t('谢谢每一位留名的人')}</p>
    </div>
  </div>`;
}

export function aboutPageHTML(s: AboutState, links: PageLinks): string {
  if (s.view === 'log') return logHTML(s, links);
  if (s.view === 'support') return supportHTML(links);
  return aboutHomeHTML(s, links);
}

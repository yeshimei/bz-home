/* ============================================================
 * bz home · 设置页里的关于 / 支持作者；更新日志独立弹窗正文
 *
 * 关于与支持作者渲染进设置层的 `.bzhm-set-pane`；更新日志不再内嵌，
 * 由 changelog-modal.ts 挂在独立的纸感弹层里（桌面与移动端同构）。
 * ============================================================ */
import { iconHtml } from './panel';
import { RELEASES, type Release } from './releases';
import { currentPatrons, patronsStatus, type Patron } from './data/patrons';
import { formatRewardDate } from './data/reward';
import { hasUpdate } from './data/plugin-update';
import { locale, t } from './i18n';
import { REWARD_CODE } from './reward-code';

export type AboutView = 'home' | 'support';

export interface AboutState {
  version: string;
  view: AboutView;
  latest: string;
  checking: boolean;
  checkedAt: number;
  failed?: boolean;
}

export interface ChangelogState {
  version: string;
  logIndex: number;
}

export interface PageLinks {
  repo: string;
  video: string;
  releases: string;
  sponsor: string;
  qqGroup: string;
}

function esc(s: unknown): string {
  return (typeof s === 'string' || typeof s === 'number' || typeof s === 'bigint'
    || typeof s === 'boolean' ? String(s) : '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* 更新日志页脚图标：path 与 bz Reader 的 githubIcon / QQ_SVG / BILI_SVG / HEART_SVG 逐字相同。 */
const CHGN_GITHUB_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>'
const CHGN_QQ_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M21.395 15.035a40 40 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836l-1.08 2.695a39 39 0 0 0-.802 2.264c-1.021 3.283-.69 4.643-.438 4.673.54.065 2.103-2.472 2.103-2.472 0 1.469.756 3.387 2.394 4.771-.612.188-1.363.479-1.845.835-.434.32-.379.646-.301.778.343.578 5.883.369 7.482.189 1.6.18 7.14.389 7.483-.189.078-.132.132-.458-.301-.778-.483-.356-1.233-.646-1.846-.836 1.637-1.384 2.393-3.302 2.393-4.771 0 0 1.563 2.537 2.103 2.472.251-.03.581-1.39-.438-4.673"/></svg>'
const CHGN_BILI_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"/></svg>'
const CHGN_HEART_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>'

const IC = {
  github:
    '<path d="M10 2.9a7.1 7.1 0 0 0-2.24 13.84c.35.06.48-.15.48-.34v-1.2c-1.97.43-2.39-.95-2.39-.95-.32-.82-.79-1.04-.79-1.04-.65-.44.05-.43.05-.43.72.05 1.1.74 1.1.74.64 1.1 1.68.78 2.09.6.06-.47.25-.78.45-.96-1.57-.18-3.22-.79-3.22-3.5 0-.78.28-1.41.74-1.91-.08-.18-.32-.9.07-1.88 0 0 .6-.19 1.96.73a6.8 6.8 0 0 1 3.6 0c1.36-.92 1.96-.73 1.96-.73.39.98.15 1.7.07 1.88.46.5.74 1.13.74 1.91 0 2.72-1.66 3.32-3.24 3.5.26.22.49.66.49 1.33v1.98c0 .19.13.4.49.34A7.1 7.1 0 0 0 10 2.9Z"/>',
  video: '<rect x="3.2" y="4.6" width="13.6" height="10.8" rx="2.2"/><path d="M8.3 7.7l4.4 2.3-4.4 2.3Z"/>',
  heart: '<path d="M10 16.1S3.6 12.4 3.6 7.9A3.4 3.4 0 0 1 10 6a3.4 3.4 0 0 1 6.4 1.9c0 4.5-6.4 8.2-6.4 8.2Z"/>',
  ext: '<path d="M8 5H5.2A1.2 1.2 0 0 0 4 6.2v8.6A1.2 1.2 0 0 0 5.2 16h8.6a1.2 1.2 0 0 0 1.2-1.2V12"/><path d="M10.5 4.5h5v5M15.2 4.8l-6 6"/>',
  note: '<rect x="4" y="3.8" width="12" height="12.4" rx="2"/><path d="M7 8h6M7 11.2h4.2"/>',
  play: '<circle cx="10" cy="10" r="6.2"/><path d="M8.4 7.4l4.6 2.6-4.6 2.6Z"/>',
};

function svg(path: string, size = 14): string {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function releaseCount(r: Release): number {
  return (r.add?.length || 0) + (r.imp?.length || 0) + (r.fix?.length || 0);
}

function noteText(note: { zh: string; en: string }): string {
  return locale() === 'en' ? note.en : note.zh;
}

/* ---------------- 关于 ---------------- */

export function aboutHomeHTML(s: AboutState, links: PageLinks): string {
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
  const ok = !s.checking && !s.failed && s.latest === s.version;
  const link = (icon: string, color: string, label: string, attrs: string): string =>
    `<button type="button" class="bzhm-linkrow" ${attrs}>
      <span class="bzhm-itile bzhm-itile--sm" style="--dc:${color}">${icon}</span>
      <b>${label}</b>${iconHtml('chevRight', 13)}
    </button>`;
  return `<div class="bzhm-about2">
    <section class="bzhm-about-hero2">
      <div class="bzhm-about-top2">
        <span class="bzhm-seal bzhm-seal--lg">bz</span>
        <div>
          <div class="bzhm-about-name2">bz home <span class="bzhm-about-ver2">v${esc(s.version)}</span></div>
          <div class="bzhm-about-desc2">${t('可停靠的超级首页，纸感、轻巧。')}</div>
        </div>
      </div>
      <div class="bzhm-about-acts2">
        <span class="bzhm-about-status2${ok ? ' is-ok' : ''}" data-upd-line>${
          s.checking ? t('正在检查…') : esc(updateLine)
        }</span>
        <button type="button" class="bzhm-mdl-btn" data-upd-check${s.checking ? ' disabled' : ''}>${
          s.checking ? t('检查中…') : t('检查更新')
        }</button>
      </div>
    </section>
    <div class="bzhm-set-group">
      <h5>${t('链接')}</h5>
      <div class="bzhm-set-card bzhm-set-card--pad bzhm-about-links2">
        ${link(svg(IC.ext, 14), '#4E4A41', t('开源仓库'), 'data-ext="github"')}
        ${link(svg(IC.note, 14), '#6E56CF', t('更新日志'), 'data-changelog-open')}
        ${link(svg(IC.play, 14), '#D98A1F', t('视频教程'), 'data-ext="video"')}
        ${link(svg(IC.heart, 14), '#C74A2C', t('赞助支持'), 'data-abt-go="support"')}
      </div>
    </div>
    <div class="bzhm-about-foot2">BZ HOME · MADE FOR OBSIDIAN</div>
  </div>`;
}

/* ---------------- 更新日志（独立弹窗正文，与其余五插件同一套版式） ---------------- */

const GROUP_META: Array<{ key: 'add' | 'imp' | 'fix'; cls: string; label: string }> = [
  { key: 'add', cls: 'add', label: '新功能' },
  { key: 'imp', cls: 'imp', label: '体验优化' },
  { key: 'fix', cls: 'fix', label: '修复' },
];

const STAT_HEART =
  '<svg class="bzhm-chgn-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>';
const STAT_STAR =
  '<svg class="bzhm-chgn-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>';
const STAT_SHIELD =
  '<svg class="bzhm-chgn-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6Z"/><path d="m9 12 2 2 4-4"/></svg>';
const CLOSE_SVG =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
const CLOCK_SVG =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>';

function statsHTML(): string {
  const chev = '<i class="bzhm-chgn-mini-chev" aria-hidden="true">›</i>';
  // 六插件统一：更新日志顶栏统计走发版时更新的固定口径（打赏 7 / 高级用户 151 / 赞助人 62）
  const patrons = 62;
  return (
    `<button class="bzhm-chgn-mini-stat reward" type="button" data-stat="reward">${STAT_HEART}<b>7</b><span>${t('打赏')}</span>${chev}</button>` +
    `<button class="bzhm-chgn-mini-stat" type="button" data-stat="pro">${STAT_STAR}<b>151</b><span>${t('高级用户')}</span>${chev}</button>` +
    `<button class="bzhm-chgn-mini-stat sponsor" type="button" data-stat="patrons">${STAT_SHIELD}<b>${patrons}</b><span>${t('赞助人')}</span>${chev}</button>`
  );
}

function releaseBody(r: Release): string {
  const groups = GROUP_META.map((g) => {
    const notes = r[g.key] || [];
    if (!notes.length) return '';
    return `<section class="bzhm-chgn-grp">
      <h4 class="bzhm-chgn-grp-hd"><i class="bzhm-chgn-g-${g.cls}"></i>${t(g.label)}<span class="bzhm-chgn-grp-cnt">${notes.length}</span></h4>
      ${notes.map((n) => `<div class="bzhm-chgn-row"><span class="bzhm-chgn-k">${esc(noteText(n.k))}</span><span class="bzhm-chgn-t">${esc(noteText(n.t))}</span></div>`).join('')}
    </section>`;
  }).join('');
  return groups || `<div class="bzhm-chgn-empty">${t('这个版本没有记录。')}</div>`;
}

function mobileReleaseHTML(r: Release, isNewest: boolean, version: string): string {
  const blocks = GROUP_META.map((g) => {
    const notes = r[g.key] || [];
    if (!notes.length) return '';
    return `<div class="bzhm-chgn-mblk">
      <div class="bzhm-chgn-mblk-t"><i class="bzhm-chgn-g-${g.cls}"></i>${t(g.label)}<span class="bzhm-chgn-mcnt">${notes.length}</span></div>
      ${notes.map((n) => `<div class="bzhm-chgn-mit"><span class="bzhm-chgn-mdom">${esc(noteText(n.k))}</span><span class="bzhm-chgn-mtxt">${esc(noteText(n.t))}</span></div>`).join('')}
    </div>`;
  }).join('');
  return `<section class="bzhm-chgn-mrel">
    <div class="bzhm-chgn-mrel-hd">
      <span class="bzhm-chgn-mver">v${esc(r.version)}</span>
      ${isNewest ? `<span class="bzhm-chgn-mcur">${t('当前')}</span>` : ''}
      <span class="bzhm-chgn-mdate">${esc(formatRewardDate(r.date))}</span>
    </div>
    ${blocks || `<div class="bzhm-chgn-empty">${t('这个版本没有记录。')}</div>`}
  </section>`;
}

function changelogLinksHTML(links: PageLinks): string {
  const qqLabel = t('QQ 交流群 {num} · 点击复制群号', { num: links.qqGroup });
  return (
    `<button type="button" class="bzhm-chgn-link" data-ext="github"><span class="bzhm-sr-only">${esc(t('GitHub 仓库'))}</span>${CHGN_GITHUB_SVG}</button>` +
    `<button type="button" class="bzhm-chgn-link" data-ext="qq"><span class="bzhm-sr-only">${esc(qqLabel)}</span>${CHGN_QQ_SVG}</button>` +
    `<button type="button" class="bzhm-chgn-link" data-ext="video"><span class="bzhm-sr-only">${esc(t('视频教程'))}</span>${CHGN_BILI_SVG}</button>`
  );
}

function supportButtonHTML(patronCount: number): string {
  return `<button type="button" class="bzhm-chgn-support" data-chgn-support><span class="bzhm-sr-only">${t('支持作者')}</span>${CHGN_HEART_SVG}<span>${t('支持作者')}</span><span class="bzhm-chgn-count">${patronCount > 99 ? '99+' : patronCount || ''}</span></button>`;
}

/** 独立更新日志弹窗内部：左版本栏 + 右正文 + 右上下载与关闭 + 手机整篇文档流 */
export function changelogHTML(s: ChangelogState, links: PageLinks): string {
  const active = Math.min(Math.max(0, s.logIndex), RELEASES.length - 1);
  const r = RELEASES[active] ?? RELEASES[0];
  const patronCount = 62;
  const linksHtml = changelogLinksHTML(links);
  const support = supportButtonHTML(patronCount);
  const meta = `${esc(formatRewardDate(r.date))}<span class="bzhm-chgn-sep"></span>${t('{n} 条', { n: releaseCount(r) })}<span class="bzhm-chgn-sep"></span>bz home`;
  return `<aside class="bzhm-chgn-rail">
      <div class="bzhm-chgn-rail-hd"><b>${t('版本历史')}</b><span>${t('{n} 版', { n: RELEASES.length })}</span></div>
      <div class="bzhm-chgn-vers bzhm-noscroll" data-chgn-list>
        ${RELEASES.map((rel, i) => `<button type="button" class="bzhm-chgn-v${i === active ? ' is-on' : ''}" data-chgn-index="${i}">
          <span class="v">v${esc(rel.version)}</span>
          <span class="d">${esc(formatRewardDate(rel.date))}</span>
          <span class="n">${t('{n} 条', { n: releaseCount(rel) })}</span>
        </button>`).join('')}
      </div>
    </aside>
    <main class="bzhm-chgn-main">
      <div class="bzhm-chgn-hd">
        <div class="bzhm-chgn-eyebrow">${r.version === s.version ? t('本次更新') : t('历史版本')}</div>
        <h3 class="bzhm-chgn-ver">v${esc(r.version)}<small>${r.version === s.version ? t('当前') : esc(formatRewardDate(r.date))}</small></h3>
        <div class="bzhm-chgn-meta">${meta}</div>
      </div>
      <div class="bzhm-chgn-topbar"><div class="bzhm-chgn-toolbar"><div class="bzhm-chgn-mini">${statsHTML()}</div></div></div>
      <div class="bzhm-chgn-wrap">
        <div class="bzhm-chgn-fade-top"></div>
        <div class="bzhm-chgn-body bzhm-noscroll">${releaseBody(r)}</div>
        <div class="bzhm-chgn-fade-bot"></div>
      </div>
    </main>
    <footer class="bzhm-chgn-ft">${linksHtml}${support}</footer>
    <button type="button" class="bzhm-chgn-close" data-chgn-close aria-label="${t('关闭')}">${CLOSE_SVG}</button>
    <div class="bzhm-chgn-m">
      <div class="bzhm-chgn-mbar">
        <div class="bzhm-chgn-mtitle">${CLOCK_SVG}${t('更新日志')}</div>
        <button type="button" class="bzhm-chgn-close" data-chgn-close aria-label="${t('关闭')}">${CLOSE_SVG}</button>
      </div>
      <div class="bzhm-chgn-mtop"><div class="bzhm-chgn-toolbar"><div class="bzhm-chgn-mini">${statsHTML()}</div></div></div>
      <div class="bzhm-chgn-mpage bzhm-noscroll">${RELEASES.map((rel, i) => mobileReleaseHTML(rel, i === 0, s.version)).join('')}</div>
      <div class="bzhm-chgn-mtools">${linksHtml}${support}</div>
    </div>`;
}

export function changelogModalHTML(s: ChangelogState, links: PageLinks): string {
  return `<section class="bzhm-chgn-card" role="dialog" aria-modal="true" aria-label="${t('更新日志')}">${changelogHTML(s, links)}</section>`;
}

/* ---------------- 支持作者 ---------------- */

function amountText(p: Patron): string {
  if (p.amount === 'patron') return t('赞助人');
  const n = Number(p.amount);
  return Number.isFinite(n) ? `¥${n}` : esc(String(p.amount ?? ''));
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
  if (s.view === 'support') return supportHTML(links);
  return aboutHomeHTML(s, links);
}

/** 独立「支持作者」弹窗：与其余五插件同一套 DOM / 版式 / 动线。
 *  设置页里的支持作者子页仍保留（主题联动），但更新日志与关于页入口统一开这个弹窗。 */
export function supportModalHTML(): string {
  const list = currentPatrons();
  return `<div class="bzhm-sup-card" role="dialog" aria-modal="true" aria-label="${t('支持作者')}">
    <button class="bzhm-sup-x" type="button" data-role="supclose"><span class="bzhm-sr-only">${t('关闭')}</span>${CLOSE_SVG}</button>
    <header class="bzhm-sup-hd">
      <div class="bzhm-sup-kicker">${t('支持作者')}</div>
      <p class="bzhm-sup-lead">${t('插件、教程和维护都是一个人在做。用得顺手的话，扫码赞赏一杯咖啡；留名会出现在下面的名单里。')}</p>
    </header>
    <div class="bzhm-sup-code">
      <div class="bzhm-sup-code-box"><img src="${REWARD_CODE}" alt="${t('微信赞赏码')}" draggable="false"></div>
      <p class="bzhm-sup-ways">${t('扫码后用微信赞赏')}</p>
      <div class="bzhm-sup-exits">
        <button class="bzhm-sup-sponsor" type="button" data-role="supsponsor">${t('成为赞助人')}</button>
        <span class="bzhm-sup-exit-sep" aria-hidden="true">·</span>
        <button class="bzhm-sup-star" type="button" data-role="supstar">${t('给个 Star')}</button>
      </div>
    </div>
    <div class="bzhm-sup-list">
      <div class="bzhm-sup-list-hd">
        <b>${t('支持者名单')}</b>
        <span data-role="supcount">${list.length}</span>
      </div>
      <div class="bzhm-sup-list-body" data-role="suplistbody">${patronRows(list)}</div>
    </div>
    <footer class="bzhm-sup-ft">
      <span class="bzhm-sup-note">${t('谢谢每一位留名的人')}</span>
      <button class="bzhm-sup-done" type="button" data-role="supdone">${t('知道了')}</button>
    </footer>
  </div>`;
}
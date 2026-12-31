/* ============================================================
 * bz home · 工作台 · 方案卡视觉（图标徽章 / 主题色 / 领域标签）
 * 设置页方案墙、首次引导、空态与快捷切换共用一份定义。
 * ============================================================ */
import { t } from '../i18n';
import { escapeHtml } from '../ui/dom';
import type { Domain } from './types';

export interface PresetVisual {
  icon: string;
  tone: string;
}

/** 方案卡只用身份图标与主题色表达差异，不再画布局缩略图 */
export const WB_PRESET_VISUAL: Record<string, PresetVisual> = {
  starter: {
    icon: '<path d="M12 21v-8"/><path d="M12 13c0-3.4 2.3-5.8 6-6 0 3.6-2.4 6-6 6Z"/><path d="M12 15c0-2.8-2-4.9-5.2-5 0 3 2 5 5.2 5Z"/>',
    tone: 'var(--wb-green)',
  },
  classic: {
    icon: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z"/>',
    tone: 'var(--wb-accent)',
  },
  light: {
    icon: '<path d="M20 4c-6.2.2-10.8 3.8-12.4 9.2L6 18l4.8-1.6C16.2 14.8 19.8 10.2 20 4Z"/><path d="M4 20 13 11"/>',
    tone: 'var(--wb-c-reader)',
  },
  record: {
    icon: '<path d="M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15H6a1.8 1.8 0 0 1-1.8-1.8V5.3A1.8 1.8 0 0 1 6 3.5Z"/><path d="M8.5 8h5.5M8.5 12h4"/>',
    tone: 'var(--wb-c-bz)',
  },
  focus: {
    icon: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    tone: 'var(--wb-c-review)',
  },
  allday: {
    icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',
    tone: 'var(--wb-amber)',
  },
  exam: {
    icon: '<path d="M6 21V4"/><path d="M6 4.2h11.6l-2.1 4.2 2.1 4.2H6"/>',
    tone: 'var(--wb-c-sync)',
  },
  ledger: {
    icon: '<path d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19v17H6.5a2 2 0 0 1-2-2v-13Z"/><path d="M4.5 17.2h14.5"/><path d="M8.5 7.8h6M8.5 11.2h4.5"/>',
    tone: 'var(--wb-c-bill)',
  },
  'bz-tools': {
    icon: '<rect x="3.2" y="3.2" width="7" height="7" rx="1.6"/><rect x="13.8" y="3.2" width="7" height="7" rx="1.6"/><rect x="3.2" y="13.8" width="7" height="7" rx="1.6"/><rect x="13.8" y="13.8" width="7" height="7" rx="1.6"/>',
    tone: 'var(--wb-c-home)',
  },
};

export function presetVisual(id: string): PresetVisual {
  return WB_PRESET_VISUAL[id] ?? WB_PRESET_VISUAL.classic;
}

export function presetIconHtml(id: string): string {
  return `<svg class="bzhm-wb-pic-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${presetVisual(id).icon}</svg>`;
}

/** 方案卡的领域标签展示顺序（bz 工具排在首页前面，与工作台画廊顺序不同，不要混用） */
export const SCHEME_TAG_ORDER: readonly Domain[] = ['reader', 'review', 'bill', 'sync', 'bz', 'home'];

export const WB_DOMAIN_TAG: Record<Domain, readonly [label: string, color: string]> = {
  reader: ['阅读', 'var(--wb-c-reader)'],
  review: ['复习', 'var(--wb-c-review)'],
  bill: ['记账', 'var(--wb-c-bill)'],
  sync: ['同步', 'var(--wb-c-sync)'],
  bz: ['BZ', 'var(--wb-c-bz)'],
  home: ['自带', 'var(--wb-c-home)'],
};

/** 方案卡领域标签：按预设实际用到的域去重，最多显示 4 个 */
export function presetTagsHtml(domains: Iterable<Domain>): string {
  const set = new Set(domains);
  const ordered = SCHEME_TAG_ORDER.filter((d) => set.has(d));
  const shown = ordered.slice(0, 4);
  const rest = ordered.length - shown.length;
  const tags = shown.map((d) => {
    const [label, color] = WB_DOMAIN_TAG[d];
    return `<span class="bzhm-wb-ptag"><i style="--c:${color}"></i>${escapeHtml(t(label))}</span>`;
  }).join('');
  return tags + (rest > 0 ? `<span class="bzhm-wb-ptag bzhm-wb-ptag--more">+${rest}</span>` : '');
}

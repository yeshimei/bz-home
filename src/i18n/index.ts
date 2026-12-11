/**
 * i18n 核心：当前语言、翻译、语言变化通知。
 *
 * 语言包是编译进包体的 TS 对象，不做运行时读盘 / fetch——插件必须离线可用。
 *
 * 基准包是中文：`t('中文原文')` 以中文为键，英文包按同一串映射。
 * 键就是用户看到的原文，漏翻时英文界面会退回中文而不是空字符串，界面不会坏；
 * `scripts/check-i18n.mjs` 在构建前扫一遍，漏一条就报错。
 *
 * 两种语言：zh / en。偏好三档：auto（跟随 Obsidian）/ zh / en。
 * 默认 auto；探测不到宿主语言时退回中文（现网中文用户占多数）。
 */
import { getLanguage, requireApiVersion } from 'obsidian';
import { EN } from './en';

export type Locale = 'zh' | 'en';
export type LangPref = 'auto' | 'zh' | 'en';
export type MsgParams = Record<string, string | number>;

/** 语言偏好顺序：设置页按这个顺序铺按钮 */
export const LANG_PREFS: readonly LangPref[] = ['auto', 'zh', 'en'];

/** 每种语言用自己的语言标注自己，不随界面语言变化 */
export const LANG_NAMES: Record<LangPref, string> = {
  auto: '跟随 Obsidian',
  zh: '中文',
  en: 'English',
};

export function isLangPref(v: unknown): v is LangPref {
  return v === 'auto' || v === 'zh' || v === 'en';
}

/** 宿主语言代码 → 我们支持的语言。zh-* 都算中文，其余非空都算英文 */
export function normalizeLocale(code: string | null | undefined): Locale {
  const raw = String(code ?? '').trim().toLowerCase().replace(/_/g, '-');
  if (!raw) return 'zh';
  return raw.split('-')[0] === 'zh' ? 'zh' : 'en';
}

function hostLanguageCode(): string {
  // getLanguage() 要 1.8.7+；minAppVersion 已对齐 1.8.7，仍留 requireApiVersion 兜底
  if (!requireApiVersion('1.8.7')) return '';
  try {
    return String(getLanguage() ?? '');
  } catch {
    return '';
  }
}

export function resolveLocale(pref: LangPref, hostCode?: string | null): Locale {
  if (pref === 'zh' || pref === 'en') return pref;
  return normalizeLocale(hostCode ?? hostLanguageCode());
}

let current: Locale = 'zh';
const listeners = new Set<() => void>();

export function initLocale(pref: LangPref, hostCode?: string | null): Locale {
  current = resolveLocale(pref, hostCode);
  return current;
}

export function locale(): Locale {
  return current;
}

export function setLocale(next: Locale): void {
  if (next === current) return;
  current = next;
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      /* 一个订阅者抛错不挡其它重绘 */
    }
  }
}

export function onLocaleChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * 翻译：中文原文进，当前语言的文案出。
 * 占位符写成 `{name}`，参数按名替换；缺参数时原样保留占位符（便于发现）。
 */
export function t(zh: string, vars?: MsgParams): string {
  const raw = current === 'en' ? (EN[zh] ?? zh) : zh;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (all, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : all,
  );
}

/**
 * 带单复数的计数文案：英文按 n === 1 选单数，中文始终用 zh 模板。
 * 英文模板本身是完整句子，不必进词典（t 找不到键会原样返回）。
 */
export function tn(n: number, zh: string, enOne: string, enMany: string): string {
  return t(current === 'en' ? (n === 1 ? enOne : enMany) : zh, { n });
}

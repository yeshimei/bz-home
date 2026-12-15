import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  initLocale,
  isLangPref,
  locale,
  normalizeLocale,
  onLocaleChange,
  resolveLocale,
  setLocale,
  t,
  tn,
} from '../src/i18n';

beforeEach(() => {
  initLocale('zh');
});

afterEach(() => {
  initLocale('zh');
});

describe('normalizeLocale', () => {
  it('空值退回中文', () => {
    expect(normalizeLocale('')).toBe('zh');
    expect(normalizeLocale(null)).toBe('zh');
    expect(normalizeLocale(undefined)).toBe('zh');
    expect(normalizeLocale('   ')).toBe('zh');
  });

  it('zh 开头（含下划线写法）都算中文', () => {
    expect(normalizeLocale('zh')).toBe('zh');
    expect(normalizeLocale('zh-CN')).toBe('zh');
    expect(normalizeLocale('zh_TW')).toBe('zh');
    expect(normalizeLocale('ZH-Hans')).toBe('zh');
  });

  it('其余非空语言都算英文', () => {
    expect(normalizeLocale('en-US')).toBe('en');
    expect(normalizeLocale('ja')).toBe('en');
    expect(normalizeLocale('de-DE')).toBe('en');
  });
});

describe('resolveLocale / 语言偏好', () => {
  it('手动指定优先于宿主语言', () => {
    expect(resolveLocale('zh', 'en-US')).toBe('zh');
    expect(resolveLocale('en', 'zh-CN')).toBe('en');
  });

  it('auto 跟随宿主，宿主为空退回中文', () => {
    expect(resolveLocale('auto', 'en-GB')).toBe('en');
    expect(resolveLocale('auto', '')).toBe('zh');
    expect(resolveLocale('auto', null)).toBe('zh');
  });

  it('auto 且没给宿主语言时读 Obsidian 语言（桩为 zh-CN）', () => {
    expect(resolveLocale('auto')).toBe('zh');
  });

  it('isLangPref 只认三档', () => {
    expect(isLangPref('auto')).toBe(true);
    expect(isLangPref('zh')).toBe(true);
    expect(isLangPref('en')).toBe(true);
    expect(isLangPref('fr')).toBe(false);
    expect(isLangPref(null)).toBe(false);
  });
});

describe('locale / setLocale / onLocaleChange', () => {
  it('initLocale 设定当前语言', () => {
    expect(initLocale('en', 'zh-CN')).toBe('en');
    expect(locale()).toBe('en');
  });

  it('语言变化只通知一次，设成同值不通知', () => {
    const fn = vi.fn();
    const off = onLocaleChange(fn);
    setLocale('en');
    expect(fn).toHaveBeenCalledTimes(1);
    setLocale('en');
    expect(fn).toHaveBeenCalledTimes(1);
    setLocale('zh');
    expect(fn).toHaveBeenCalledTimes(2);
    off();
    setLocale('en');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('一个订阅者抛错不影响其它订阅者', () => {
    const good = vi.fn();
    onLocaleChange(() => {
      throw new Error('boom');
    });
    onLocaleChange(good);
    expect(() => setLocale('en')).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);
  });
});

describe('t / tn', () => {
  it('中文就是原文', () => {
    expect(t('关闭')).toBe('关闭');
  });

  it('英文包按中文键映射，缺键退回中文', () => {
    setLocale('en');
    expect(t('关闭')).toBe('Close');
    expect(t('取消')).toBe('Cancel');
    expect(t('这条肯定没翻译')).toBe('这条肯定没翻译');
  });

  it('占位符按名替换，缺参数时原样保留', () => {
    expect(t('共 {n} 条', { n: 3 })).toBe('共 3 条');
    expect(t('共 {n} 条', { n: '三' })).toBe('共 三 条');
    expect(t('共 {n} 条', { m: 1 })).toBe('共 {n} 条');
    expect(t('共 {n} 条')).toBe('共 {n} 条');
  });

  it('tn 中文不分单复数，英文按 n 选模板', () => {
    const zh = '{n} 条笔记';
    const one = '{n} note';
    const many = '{n} notes';
    expect(tn(1, zh, one, many)).toBe('1 条笔记');
    expect(tn(2, zh, one, many)).toBe('2 条笔记');

    setLocale('en');
    expect(tn(1, zh, one, many)).toBe('1 note');
    expect(tn(2, zh, one, many)).toBe('2 notes');
  });
});
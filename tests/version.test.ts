import { describe, expect, it } from 'vitest';
import { compareVersions } from '../src/core/version';

describe('compareVersions', () => {
  it('数字段逐段比较，1.2.10 > 1.2.9', () => {
    expect(compareVersions('1.2.10', '1.2.9')).toBe(1);
    expect(compareVersions('1.2.9', '1.2.10')).toBe(-1);
  });

  it('忽略前缀 v，缺段补 0', () => {
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.0.1', '1.0')).toBe(1);
  });

  it('空值与非数字段按 0 处理', () => {
    expect(compareVersions('', '0.0.0')).toBe(0);
    expect(compareVersions('x.y.z', '0.0.0')).toBe(0);
    expect(compareVersions('1.2.0-beta', '1.2.0')).toBe(0);
    expect(compareVersions('1.2.1-beta', '1.2.0')).toBe(1);
  });

  it('相等返回 0', () => {
    expect(compareVersions('0.1.1', '0.1.1')).toBe(0);
  });
});
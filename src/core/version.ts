/**
 * 版本号比较：只认数字段，`1.2.10 > 1.2.9`。
 *
 * 从 bz Reader 的 core/version.ts 抄来，口径保持一致：去掉前缀 `v`，
 * 非数字段按 0 处理，缺的段补 0。发版号只有 `x.y.z`，不做预发布排序。
 */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string): number[] =>
    String(v || '')
      .trim()
      .replace(/^v/i, '')
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part.replace(/[^\d].*$/, ''), 10);
        return Number.isFinite(n) ? n : 0;
      });
  const left = parse(a);
  const right = parse(b);
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    const l = left[i] ?? 0;
    const r = right[i] ?? 0;
    if (l !== r) return l > r ? 1 : -1;
  }
  return 0;
}

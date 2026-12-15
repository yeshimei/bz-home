import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/**
 * 单元测试配置。
 *
 * obsidian 包在 Node 里没有运行时，统一用 tests/mocks/obsidian.ts 顶替；
 * tests/setup.ts 再补上 Obsidian 给 HTMLElement 打的那套 DOM 扩展。
 * 测试文件不进 tsconfig 的 include，`tsc --noEmit` 的门禁范围不变。
 */
export default defineConfig({
  resolve: {
    alias: {
      obsidian: fileURLToPath(new URL('./tests/mocks/obsidian.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text-summary', 'json-summary', 'text'],
      reportsDirectory: 'coverage',
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 75,
      },
    },
  },
});
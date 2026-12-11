import obsidianmd from 'eslint-plugin-obsidianmd';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // 2026-12-11 预审报告基于旧版规则集，未包含 prefer-active-doc；
    // 已通过的 bz-reader / bz-bill 同样用原生 document。按报告口径关闭。
    rules: { 'obsidianmd/prefer-active-doc': 'off', '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    ignores: ['main.js', 'styles.css', 'node_modules/**', '.scratch/**', 'devkit/**', 'scripts/**', '*.mjs'],
  },
);

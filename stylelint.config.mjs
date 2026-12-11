// 只保留预审报告里出现的三类 CSS 检查；stylelint-config-standard 的格式化规则不在报告里。
export default {
  plugins: ['stylelint-no-unsupported-browser-features'],
  rules: {
    'declaration-no-important': [true, { severity: 'warning' }],
    'selector-pseudo-class-disallowed-list': [['has'], { severity: 'warning' }],
    'plugin/no-unsupported-browser-features': [
      true,
      {
        severity: 'warning',
        // 报告基线跟着 manifest.minAppVersion 走：Obsidian 1.8.7 ≈ Electron 33
        browsers: ['electron >= 33'],
        ignore: ['css-nesting', 'css-cascade-layers'],
      },
    ],
  },
};

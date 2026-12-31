/* 浮窗两栏比例的无障碍文案：时间线排到入口前面时左栏是时间线 */
import { t } from '../i18n';

export function splitRatioText(pct: number, timelineLeads: boolean): string {
  return timelineLeads
    ? t('时间线 {a}% · 入口 {b}%', { a: pct, b: 100 - pct })
    : t('入口 {a}% · 时间线 {b}%', { a: pct, b: 100 - pct });
}

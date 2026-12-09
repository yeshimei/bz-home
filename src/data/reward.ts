/**
 * 支持作者的公共常量与类型（从 bz Reader 的 data/reward.ts 摘出需要的部分）。
 *
 * 名单是 bz 主仓的公开数据，字段口径与 Reader 完全一致；这里只放类型与
 * 两处跳转地址，避免首页为了一个字符串把整份奖励逻辑搬过来。
 */

/** 名单里的一条：赞赏码来的人，或赞助商店来的人 */
export interface RewardName {
  name: string;
  /**
   * 金额位：
   *  - 数字：微信赞赏码实际收到的金额（元）；
   *  - `'patron'`：赞助商店买的，显示「赞助人」。
   */
  amount: number | 'patron';
  /** YYYY-MM-DD */
  date: string;
  message?: string;
}

/** 赞助商店（链动小铺） */
export const SPONSOR_URL = 'https://wzyp.cn/shop/IFCEI5I3';

/** 名单里的日期统一点分：2026.12.08，不做语言化 */
export function formatRewardDate(date: string): string {
  return String(date || '').replace(/-/g, '.');
}

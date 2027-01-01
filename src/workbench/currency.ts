const SYMBOLS: Record<string, string> = {
  CNY: '¥', USD: '$', EUR: '€', GBP: '£', JPY: 'JP¥', HKD: 'HK$', TWD: 'NT$', KRW: '₩',
  SGD: 'S$', AUD: 'A$', CAD: 'C$', CHF: 'CHF', RUB: '₽', INR: '₹', THB: '฿', MYR: 'RM',
};
let symbol = '¥';

export function currencySymbolOf(code: unknown): string {
  const k = String(code || 'CNY').toUpperCase();
  return SYMBOLS[k] ?? k;
}

/** Provider 每次构建快照时按 bz-bill 的 currency 设置刷新；组件与卡头摘要共用 */
export function setBillCurrency(code: unknown): string {
  symbol = currencySymbolOf(code);
  return symbol;
}

export function billCurrencySymbol(): string {
  return symbol;
}

/* ============================================================
 * BSP v1 · 仲裁
 *
 * 「谁上岛」不归 provider 管，也不归某张卡管。这一层只看三件事：
 *   1. 用户现在允许被打扰吗（窗口焦点 / 面板开着 / 刚操作过）
 *   2. 卡有多急（live > due > done > ambient）
 *   3. 它是不是同一个 provider 十分钟内已经打扰过一次
 *
 * 纯函数，node 里可直接测；岛只消费结果，不再自己判断优先级。
 * ============================================================ */

import { cardScore, type CardStatus } from './protocol';
import type { SurfaceEntry } from './registry';

export interface ArbiterContext {
  now: number;
  /** 窗口有焦点吗；失焦时 live 只留一个点，不自动展开 */
  focused: boolean;
  /** 用户刚点过岛 / 面板开着：短时间内不要换卡 */
  quietUntil: number;
  /** 是否允许主动冒泡（不冒泡时只更新收起态的小字） */
  canInterrupt: (entry: SurfaceEntry) => boolean;
  /** 隐私模式：失焦时收起正文 */
  privacy: boolean;
  /** 应用级隐私：返回 undefined 时退回全局 */
  privacyFor?: (entry: SurfaceEntry) => boolean | undefined;
}

export interface ArbiterResult {
  /** 当前该在岛上显示的那张卡 */
  active: SurfaceEntry | null;
  /** 排在后面的（角标 +1 / 轮换用） */
  queue: SurfaceEntry[];
  /** 岛上有几张卡（含 active） */
  count: number;
  /** 失焦 + 隐私：正文要不要打码 */
  masked: boolean;
}

const AMBIENT_MIN_GAP_MS = 10 * 60_000;

export function arbitrate(entries: SurfaceEntry[], ctx: ArbiterContext): ArbiterResult {
  const island = entries.filter((e) => (e.card.surfaces ?? ['island']).includes('island'));
  const sorted = [...island].sort((a, b) => cardScore(b.card, ctx.now) - cardScore(a.card, ctx.now));

  if (!sorted.length) {
    return { active: null, queue: [], count: 0, masked: ctx.privacy && !ctx.focused };
  }

  const quiet = ctx.now < ctx.quietUntil;
  let candidate: SurfaceEntry | null = null;

  for (const entry of sorted) {
    const status = entry.card.status;
    /* 安静期只允许 live 抢镜：用户正在面板里点东西时，别被一张 done 卡顶掉 */
    if (quiet && status !== 'live') continue;
    /* 失焦不主动弹 done / ambient */
    if (!ctx.focused && (status === 'done' || status === 'ambient')) continue;
    /* 同一 provider 的 done / ambient 十分钟只打扰一次 */
    if (!ctx.canInterrupt(entry)) continue;
    /* ambient 只做「收起态的一行小字」，不主动展开 */
    if (status === 'ambient' && !ctx.focused) continue;
    candidate = entry;
    break;
  }

  /* 如果没有合格的候选，收起态仍然显示最高分的那张（只显示不展开） */
  const active = candidate ?? sorted[0];
  const queue = sorted.filter((e) => e.key !== active.key);
  /* 全局隐私模式，或这张卡自己声明了 privacy，失焦都要收正文 */
  const appPrivacy = ctx.privacyFor?.(active);
  const masked = !ctx.focused && (ctx.privacy || appPrivacy === true || active.card.privacy === true);
  return { active, queue, count: sorted.length, masked };
}

/** 角标：同 provider 多张卡时合并成 +n，不同 provider 才计数 */
export function badgeCount(result: ArbiterResult): number {
  if (!result.active || result.count <= 1) return 0;
  const providers = new Set([result.active.provider.id, ...result.queue.map((e) => e.provider.id)]);
  return providers.size > 1 ? result.count - 1 : 0;
}

export function statusLabel(status: CardStatus): string {
  switch (status) {
    case 'live': return '正在进行';
    case 'due': return '待处理';
    case 'done': return '刚完成';
    default: return '安静';
  }
}

/** 静默脸：没有任何卡时，岛保留时钟和「今天还没有动静」 */
export function isIdleFace(result: ArbiterResult): boolean {
  return !result.active;
}

/** 自动收起的等待时长：live 且 sticky 不自动收；其余按设置 */
export function dwellFor(entry: SurfaceEntry, dwellMs: number): number {
  if (entry.card.sticky) return 0;
  if (entry.card.status === 'live') return Math.max(dwellMs, 8_000);
  return dwellMs;
}

/** 新卡到达时，是否值得把用户从「安静」里叫出来 */
export function shouldWake(entry: SurfaceEntry, ctx: ArbiterContext): boolean {
  if (!ctx.focused) return false;
  if (ctx.now < ctx.quietUntil) return false;
  if (!ctx.canInterrupt(entry)) return false;
  if (entry.card.status === 'ambient') return false;
  if (entry.card.status === 'done') {
    return ctx.now - entry.card.since < AMBIENT_MIN_GAP_MS;
  }
  return true;
}

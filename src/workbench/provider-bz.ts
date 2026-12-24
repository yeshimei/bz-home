/* ============================================================
 * bz home · 工作台 · 「BZ 工具」域 provider（bz 本体）
 *
 * 只读 bz 主插件的 CONFIG/STORAGE 数据：备忘录 / 日记本 / 收藏本 /
 * 剪藏本 / 归物本 / 影院 / 知识盒。不写任何域数据；读不到给诚实空值。
 * ============================================================ */
import type { ActionResult, BzSnap, ProviderDeps, SourceStatus } from './types';

const KEY_COMMAND: Record<string, string> = {
  memo: 'bz-memo-open',
  diary: 'bz-diary-open',
  favorites: 'bz-favorites-open',
  clipbook: 'bz-clipbook-open',
  belongings: 'bz-belongings-open',
  cinema: 'bz-cinema-open',
  knowledge: 'bz-knowledge-open',
};

export function emptyBzSnap(status: SourceStatus = 'empty', message?: string): BzSnap {
  return {
    status,
    message,
    memo: { open: 0, total: 0, overdue: 0, dueToday: 0, doneToday: 0, items: [] },
    diary: { written: false, words: 0, streak: 0, days: [] },
    favorites: { total: 0, pinned: 0, recent: [] },
    clipbook: { readThisWeek: 0, readTotal: 0, secondsTotal: 0, recent: [] },
    belongings: { total: 0, value: 0, recent: [], categories: [] },
    cinema: { want: 0, doing: 0, done: 0, recent: [] },
    knowledge: { pending: 0, done: 0, total: 0, recent: [] },
  };
}

export async function loadBz(_deps: ProviderDeps): Promise<BzSnap> {
  return emptyBzSnap('empty');
}

export async function actBz(deps: ProviderDeps, action: string, payload: Record<string, unknown> = {}): Promise<ActionResult> {
  if (action === 'open') {
    const cmd = KEY_COMMAND[String(payload.key ?? '')];
    if (!cmd) return { ok: false, message: '未知入口' };
    if (!deps.runCommand) return { ok: false, message: '未配置命令执行' };
    return deps.runCommand(cmd) ? { ok: true } : { ok: false, message: '命令未找到' };
  }
  return { ok: false, message: `未知动作 ${action}` };
}
/* ============================================================
 * bz home · 插件更新检查（src/data/plugin-update.ts）
 *
 * 口径与 bz Reader 完全相同（2026-11-22 作者定）：
 *   1. 默认自动查，没有开关；启动后后台查一次，24 小时最多一次；
 *   2. 有更新才提示，每个新版本只提醒一次；「忽略这一版」只压这一版，
 *      下一版发布仍会提示；
 *   3. 失败静默：离线、被墙、清单坏了都不出声；
 *   4. 只认 Release：`releases/latest/download/manifest.json` 随发布
 *      自动指向最新 tag，不读 master 的清单。
 *
 * 三源按优先级：GitHub → GitHub 反代 → 码云，与名单/在线数据同一套。
 * 只提示，不下载、不替换插件目录。
 * ============================================================ */
import { requestUrl } from 'obsidian';
import { compareVersions } from '../core/version';
import { BUDGET_MS, TIMEOUT_JSON_MS, fetchFirstValid } from './remote-source';

/** 自动检查间隔：24 小时 */
export const UPDATE_CHECK_GAP_MS = 24 * 60 * 60 * 1000;

/** 本插件 id：清单里的 id 必须是它，防拿错仓库 */
const PLUGIN_ID = 'bz-home';

const GITHUB_LATEST = `https://github.com/yeshimei/bz-home/releases/latest/download/manifest.json`;

export const UPDATE_SOURCES = {
  githubManifest: GITHUB_LATEST,
  proxyManifest: `https://gh-proxy.com/${GITHUB_LATEST}`,
  giteeApi: 'https://gitee.com/api/v5/repos/ntbl/bz-home/releases/latest',
} as const;

export const UPDATE_STATE_KEY = 'bz-home:update-check:v1';

export const REPO_URL = 'https://github.com/yeshimei/bz-home';
export const RELEASES_URL = `${REPO_URL}/releases/latest`;

/** 教程与演示视频（B 站）；关于页与内测卡「去了解」共用这一条 */
export const VIDEO_URL = 'https://www.bilibili.com/video/BV1wkC4zrE7Z';

export interface UpdateState {
  /** 上次成功查到版本的时间，0 = 从没查到过 */
  checkedAt: number;
  /** 已经弹过提示的版本 */
  notified: string;
  /** 用户点过「忽略这一版」的版本 */
  ignored: string;
  /** 上次成功拿到的线上版本号 */
  latest: string;
}

export const EMPTY_UPDATE_STATE: UpdateState = {
  checkedAt: 0,
  notified: '',
  ignored: '',
  latest: '',
};

async function requestText(url: string, timeoutMs: number): Promise<string | null> {
  let timer: number | null = null;
  try {
    const timeout = new Promise<null>((resolve) => {
      timer = window.setTimeout(() => resolve(null), timeoutMs);
    });
    const req = requestUrl({ url, method: 'GET', throw: false }).then((resp) =>
      resp && resp.status >= 200 && resp.status < 300 ? resp.text : null,
    );
    return await Promise.race([req, timeout]);
  } catch {
    return null;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

/** 从 manifest 文本取版本号；不是本插件 / 坏 JSON 一律 null */
export function versionFromManifest(text: string | null): string | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as { id?: unknown; version?: unknown };
    if (m?.id !== PLUGIN_ID) return null;
    if (typeof m.version !== 'string') return null;
    const v = m.version.trim();
    return v || null;
  } catch {
    return null;
  }
}

/** 码云 release JSON 里 manifest.json 资产的下载地址 */
export function giteeManifestUrl(json: string | null): string | null {
  if (!json) return null;
  try {
    const assets = (JSON.parse(json) as { assets?: unknown } | null)?.assets;
    if (!Array.isArray(assets)) return null;
    const hit = (assets as Array<{ name?: unknown; browser_download_url?: unknown }>).find(
      (a) => a?.name === 'manifest.json',
    );
    const url = hit?.browser_download_url;
    if (typeof url !== 'string' || !url.trim()) return null;
    /* 只认码云自己的域名：release 内容被改也不能把更新指到别处 */
    try {
      const u = new URL(url.trim());
      if (u.protocol !== 'https:') return null;
      if (u.hostname !== 'gitee.com' && !u.hostname.endsWith('.gitee.com')) return null;
      return u.toString();
    } catch {
      return null;
    }
  } catch {
    return null;
  }
}

/** 拉线上最新版本；三源都不通返回 null（调用方不许当异常） */
export async function fetchLatestVersion(
  timeoutMs = TIMEOUT_JSON_MS,
  budgetMs = BUDGET_MS,
): Promise<string | null> {
  const got = await fetchFirstValid(
    async (source, ms) => {
      if (source === 'gitee') {
        const release = await requestText(UPDATE_SOURCES.giteeApi, ms);
        const url = giteeManifestUrl(release);
        return url ? requestText(url, ms) : null;
      }
      const url = source === 'proxy' ? UPDATE_SOURCES.proxyManifest : UPDATE_SOURCES.githubManifest;
      return requestText(url, ms);
    },
    (text) => versionFromManifest(text) !== null,
    { timeoutMs, budgetMs },
  );
  return got ? versionFromManifest(got.text) : null;
}

export function shouldCheck(state: UpdateState, now: number): boolean {
  if (!state.checkedAt) return true;
  const since = now - state.checkedAt;
  /* 记录时间在未来（系统时间被改过）：当成过期重查，不能永久冻住 */
  return since < 0 || since >= UPDATE_CHECK_GAP_MS;
}

export function hasUpdate(current: string, latest: string): boolean {
  const c = String(current || '').trim();
  const l = String(latest || '').trim();
  if (!c || !l) return false;
  return compareVersions(l, c) > 0;
}

/** 这个版本还没提示过、也没被忽略过 */
export function shouldNotify(state: UpdateState, latest: string): boolean {
  const v = String(latest || '').trim();
  return !!v && state.notified !== v && state.ignored !== v;
}

export function parseUpdateState(raw: unknown): UpdateState {
  if (raw === null || raw === undefined || raw === '') return { ...EMPTY_UPDATE_STATE };
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw) return { ...EMPTY_UPDATE_STATE };
    try {
      obj = JSON.parse(raw);
    } catch {
      return { ...EMPTY_UPDATE_STATE };
    }
  }
  if (!obj || typeof obj !== 'object') return { ...EMPTY_UPDATE_STATE };
  const p = obj as Partial<UpdateState>;
  const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  return {
    checkedAt: typeof p.checkedAt === 'number' && p.checkedAt > 0 ? p.checkedAt : 0,
    notified: str(p.notified),
    ignored: str(p.ignored),
    latest: str(p.latest),
  };
}

export function readUpdateState(): UpdateState {
  try {
    return parseUpdateState(window.localStorage.getItem(UPDATE_STATE_KEY));
  } catch {
    return { ...EMPTY_UPDATE_STATE };
  }
}

export function writeUpdateState(state: UpdateState): void {
  try {
    window.localStorage.setItem(
      UPDATE_STATE_KEY,
      JSON.stringify({
        checkedAt: state.checkedAt,
        notified: state.notified,
        ignored: state.ignored,
        latest: state.latest,
      }),
    );
  } catch {
    /* 存不下：本次仍然可用 */
  }
}

let inflight: Promise<string | null> | null = null;

/**
 * 拿线上最新版；24 小时内成功查过直接用缓存。
 * 拉不到时回退上次拿到的版本，从没拿到过才 null。
 */
export function ensureLatestVersion(now = Date.now(), budgetMs = BUDGET_MS): Promise<string | null> {
  if (inflight) return inflight;
  const state = readUpdateState();
  const since = now - state.checkedAt;
  if (state.latest && since >= 0 && since < UPDATE_CHECK_GAP_MS) {
    return Promise.resolve(state.latest);
  }
  inflight = (async () => {
    const latest = await fetchLatestVersion(TIMEOUT_JSON_MS, budgetMs);
    if (!latest) return state.latest || null;
    writeUpdateState({ ...state, checkedAt: Date.now(), latest });
    return latest;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

export function markNotified(latest: string): void {
  const state = readUpdateState();
  if (state.notified === latest) return;
  writeUpdateState({ ...state, notified: latest });
}

export function ignoreVersion(latest: string): void {
  const state = readUpdateState();
  writeUpdateState({ ...state, notified: latest, ignored: latest });
}

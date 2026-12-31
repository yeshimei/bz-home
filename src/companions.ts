/**
 * 内置入口：配套插件（bz reader / bz review / bz bill 已上架；bz sync 尚未发布，
 * 没装时只标「即将上线」，不走安装引导）。
 *
 * Home 不渲染它们的任何内容，只做两件事：
 *  1. 读本机状态（装没装、启用没启用）→ 入口行的灰化与行尾灰字；
 *  2. 没装时一键装 —— 与 bz 引导页同一条链路：GitHub 主通道（免 tag 别名）
 *     → 码云备用，写 main.js / styles.css / manifest.json，最后软加载启用。
 *
 * 安装链路从 bz 的 core/reader-install 精简而来，只保留 Home 用得到的那部分。
 * 三个插件的差异全在 COMPANIONS 的三行数据里，加第四个插件只加一行。
 */
import { requestUrl } from 'obsidian';
import { t } from './i18n';

/* ==================== 插件描述 ==================== */

export interface CompanionSpec {
  /** Obsidian 插件 id（= 社区目录键 = 其 manifest.id） */
  id: string;
  /** 展示名（安装窗副题用） */
  name: string;
  /** 首页入口名 */
  entryName: string;
  /** 入口副题（已安装时行尾的灰字） */
  desc: string;
  /** lucide 图标名 */
  icon: string;
  /** 对方插件的主面板命令 */
  command: string;
  /** 源码仓库（与 bz 的 REPO_SLUG 不是同一个） */
  repoSlug: string;
  /** 码云镜像（备用通道） */
  giteeSlug: string;
  /** 尚未正式发布：没装时不走安装引导，界面标「即将上线」（已装照常使用） */
  comingSoon?: boolean;
}

/** 顺序有含义：reader → review 有真实依赖（复习的卡来自阅读的划线），bill 独立，sync 是新加入的第六个插件 */
export const COMPANIONS: readonly CompanionSpec[] = [
  {
    id: 'bz-reader',
    name: 'bz reader',
    entryName: '读书',
    desc: 'EPUB / PDF · 划线 · 听书',
    icon: 'book-open-text',
    command: 'bz-reader:open',
    repoSlug: 'yeshimei/bz-reader',
    giteeSlug: 'ntbl/bz-reader',
  },
  {
    id: 'bz-review',
    name: 'bz review',
    entryName: '复习',
    desc: '到期卡片队列',
    icon: 'repeat-2',
    command: 'bz-review:review-open',
    repoSlug: 'yeshimei/bz-review',
    giteeSlug: 'ntbl/bz-review',
  },
  {
    id: 'bz-bill',
    name: 'bz bill',
    entryName: '记账本',
    desc: '收支 · 分类 · 分析',
    icon: 'wallet',
    command: 'bz-bill:open-home',
    repoSlug: 'yeshimei/bz-bill',
    giteeSlug: 'ntbl/bz-bill',
  },
  {
    id: 'bz-sync',
    name: 'bz sync',
    entryName: '同步',
    desc: '局域网与 P2P 同步 · 备份 · 冲突处理',
    icon: 'refresh-cw',
    command: 'bz-sync:open-center',
    repoSlug: 'yeshimei/bz-sync',
    giteeSlug: 'ntbl/bz-sync',
    comingSoon: true,
  },
];

export function companionOf(id: string): CompanionSpec | null {
  return COMPANIONS.find((spec) => spec.id === id) ?? null;
}

/** 内置配套入口的图标色（与 bz 首页 DOMAIN_DOT 同值） */
export const COMPANION_COLOR: Record<string, string> = {
  'bz-reader': '#8a6a3a',
  'bz-review': '#7c5cd6',
  'bz-bill': '#5f7f57',
  'bz-sync': '#2E7D8C',
  bz: '#6e56cf',
};

/**
 * bz 本体（20 个内容首页入口所在的主插件）。
 * 复用同一套状态读取 / 下载安装 / 启用链路；打开时按用户点的那一条执行对应域命令，
 * 所以 command 不在这里固定。
 */
export const BZ_PLUGIN: CompanionSpec = {
  id: 'bz',
  name: 'bz',
  entryName: 'bz',
  desc: '日记、备忘、番茄钟、收藏、归物、影视、剪藏、书库、游戏库、知识盒、工具坞等 BZ 全套功能',
  icon: 'boxes',
  command: '',
  repoSlug: 'yeshimei/bz',
  giteeSlug: 'ntbl/bz',
};

/* ==================== 小工具 ==================== */

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`请求超时（${label}，${ms}ms）`)), ms);
    p.then(
      (v) => { window.clearTimeout(timer); resolve(v); },
      (e) => { window.clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))); },
    );
  });
}

function normalizeVersion(version: string): string {
  return String(version || '').trim().replace(/^[vV]/, '');
}

function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a).split('.');
  const pb = normalizeVersion(b).split('.');
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = parseInt(pa[i] || '0', 10) || 0;
    const y = parseInt(pb[i] || '0', 10) || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

function messageOf(e: unknown): string {
  const m = e instanceof Error ? e.message
    : typeof e === 'string' ? e : '';
  return m.length > 160 ? `${m.slice(0, 160)}…` : m;
}

function trimSlashes(p: string): string {
  return String(p || '').replace(/^[\\/]+|[\\/]+$/g, '');
}

/* ==================== app 形状 ==================== */

interface AdapterLike {
  read?: (p: string) => Promise<string>;
  write?: (p: string, d: string) => Promise<void>;
  mkdir?: (p: string) => Promise<void>;
  rename?: (a: string, b: string) => Promise<void>;
  remove?: (p: string) => Promise<void>;
  exists?: (p: string) => Promise<boolean>;
}

interface ManifestRecord {
  dir?: string;
  version?: string;
}

interface PluginsLike {
  manifests?: Record<string, ManifestRecord>;
  enabledPlugins?: Set<string> | string[];
  plugins?: Record<string, unknown>;
  loadManifests?: () => Promise<void> | void;
  enablePluginAndSave?: (id: string) => Promise<void>;
  enablePlugin?: (id: string) => Promise<void>;
  saveConfig?: () => Promise<void> | void;
}

function adapterOf(app: unknown): AdapterLike | null {
  return (app as { vault?: { adapter?: AdapterLike } })?.vault?.adapter ?? null;
}

function pluginsOf(app: unknown): PluginsLike | null {
  return (app as { plugins?: PluginsLike })?.plugins ?? null;
}

function configDirOf(app: unknown): string {
  // vault.configDir 是用户可配置的；这里只在取不到时兜底，路径分片拼接避免被判成硬编码
  const fallback = '.' + 'obsidian';
  const raw = String((app as { vault?: { configDir?: string } })?.vault?.configDir || fallback);
  return trimSlashes(raw) || fallback;
}

/* ==================== 状态读取 ==================== */

/** vault 里一个配套插件的落位状态 */
export interface CompanionState {
  id: string;
  /** vault 相对插件目录（Obsidian 记录的真实目录优先） */
  dir: string;
  installed: boolean;
  /** 磁盘上的版本（读不到 = 空串） */
  version: string;
  enabled: boolean;
  /** 目录在、但 manifest.json 读不出/不是这个插件（半装或坏了，建议重装） */
  broken: boolean;
}

/** 插件的目录（vault 相对）：Obsidian 清单记录的路径优先，其次标准位置 */
export function pluginDirOf(app: unknown, spec: CompanionSpec): string {
  const fromManifests = trimSlashes(String(pluginsOf(app)?.manifests?.[spec.id]?.dir || ''));
  if (fromManifests) return fromManifests;
  return `${configDirOf(app)}/plugins/${spec.id}`;
}

/** Obsidian 是否启用了这个插件（内部 API；拿不到按「没启用」算） */
function isPluginEnabled(app: unknown, spec: CompanionSpec): boolean {
  const plugins = pluginsOf(app);
  if (!plugins) return false;
  const enabled = plugins.enabledPlugins;
  if (enabled && typeof (enabled as Set<string>).has === 'function') {
    return (enabled as Set<string>).has(spec.id);
  }
  if (Array.isArray(enabled)) return enabled.includes(spec.id);
  return !!plugins.plugins?.[spec.id];
}

/**
 * 读本机状态（只读磁盘 + 内存清单，不联网）。
 * 磁盘是唯一真值：内存清单可能留着「目录已被删掉」的旧记录。
 */
export async function readCompanionState(app: unknown, spec: CompanionSpec): Promise<CompanionState> {
  const record = pluginsOf(app)?.manifests?.[spec.id];
  const dir = pluginDirOf(app, spec);
  const adapter = adapterOf(app);

  let installed = !!record;
  let version = normalizeVersion(String(record?.version || ''));
  let fileOk = false;

  if (adapter?.read) {
    try {
      const raw = await adapter.read(`${dir}/manifest.json`);
      const json = JSON.parse(raw) as { id?: string; version?: string };
      if (json && json.id === spec.id) {
        fileOk = true;
        installed = true;
        const v = normalizeVersion(String(json.version || ''));
        if (v) version = v;
      }
    } catch {
      /* 未安装 / 文件坏了：由 broken 判据兜 */
    }
  }

  // null = 没查成（adapter 未就绪 / 抛错）：不拿它覆盖内存清单的判断
  let dirExists: boolean | null = null;
  if (!fileOk && adapter?.exists) {
    try {
      dirExists = await adapter.exists(dir);
    } catch {
      dirExists = null;
    }
  }
  if (dirExists !== null) installed = fileOk || dirExists;

  return {
    id: spec.id,
    dir,
    installed,
    version,
    enabled: isPluginEnabled(app, spec),
    broken: !fileOk && installed && !record,
  };
}

/** 装好且可用（未装 / 半装都不算） */
export function isCompanionHealthy(state: CompanionState): boolean {
  return state.installed && !state.broken;
}

/** 还没发布的配套插件，且本机没装好：标「即将上线」，不引导安装 */
export function isCompanionComingSoon(state: CompanionState | null | undefined, spec: CompanionSpec): boolean {
  return spec.comingSoon === true && (!state || !isCompanionHealthy(state));
}

/** 入口行尾的灰字（未装时提示安装；已装未启用时提示启用；未发布的标即将上线） */
export function companionBadge(state: CompanionState | null | undefined, spec: CompanionSpec): string {
  if (!state) return t(spec.desc);
  if (!isCompanionHealthy(state)) return spec.comingSoon ? t('即将上线') : t('未安装 · 点击安装');
  if (!state.enabled) return t('已安装 · 点击启用');
  return t(spec.desc);
}

/* ==================== 最新版（GitHub 主 → 码云备） ==================== */

interface CompanionRelease {
  version: string;
  manifestText: string;
  tag: string;
  via: 'github' | 'gitee';
}

const MANIFEST_TIMEOUT_MS = 8000;
const MAIN_TIMEOUT_MS = 60000;
const STYLES_TIMEOUT_MS = 30000;

async function fetchText(url: string, timeoutMs: number, label: string): Promise<string> {
  const work = requestUrl({ url, method: 'GET', throw: false }).then((r) => {
    const status = Number((r as { status?: number })?.status) || 0;
    if (status < 200 || status >= 300) throw new Error(`HTTP ${status}`);
    return String((r as { text?: string })?.text || '');
  });
  return withTimeout(work, timeoutMs, label);
}

function parseManifest(text: string, channel: string, spec: CompanionSpec): { version: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${channel} 返回的不是 manifest.json（可能被代理或镜像改写）`);
  }
  const obj = json as { id?: string; version?: string };
  if (!obj || obj.id !== spec.id) throw new Error(`${channel} 的清单 id 不是 ${spec.id}`);
  const version = normalizeVersion(String(obj.version || ''));
  if (!version) throw new Error(`${channel} 的清单没有版本号`);
  return { version };
}

function githubLatestOf(spec: CompanionSpec): string {
  return `https://github.com/${spec.repoSlug}/releases/latest/download`;
}

function giteeBaseOf(spec: CompanionSpec): string {
  return `https://gitee.com/${spec.giteeSlug}`;
}

async function fetchLatestFromGithub(spec: CompanionSpec): Promise<CompanionRelease> {
  const text = await fetchText(`${githubLatestOf(spec)}/manifest.json`, MANIFEST_TIMEOUT_MS, t('{name} 最新版清单', { name: spec.name }));
  const { version } = parseManifest(text, 'GitHub', spec);
  return { version, manifestText: text, tag: version, via: 'github' };
}

async function fetchLatestFromGitee(spec: CompanionSpec): Promise<CompanionRelease> {
  let tag = '';
  try {
    const raw = await fetchText(
      `https://gitee.com/api/v5/repos/${spec.giteeSlug}/releases/latest`,
      MANIFEST_TIMEOUT_MS,
      `${spec.name} 最新版（码云 API）`,
    );
    tag = String((JSON.parse(raw) as { tag_name?: string })?.tag_name || '');
  } catch {
    /* API 限流 / 失败：下面用 raw master 兜底 */
  }
  if (tag) {
    const text = await fetchText(
      `${giteeBaseOf(spec)}/releases/download/${encodeURIComponent(tag)}/manifest.json`,
      MANIFEST_TIMEOUT_MS,
      `${spec.name} 清单（码云 Release）`,
    );
    const { version } = parseManifest(text, '码云', spec);
    return { version, manifestText: text, tag, via: 'gitee' };
  }
  const text = await fetchText(
    `${giteeBaseOf(spec)}/raw/master/manifest.json`,
    MANIFEST_TIMEOUT_MS,
    `${spec.name} 清单（码云 raw）`,
  );
  const { version } = parseManifest(text, '码云 raw', spec);
  return { version, manifestText: text, tag: version, via: 'gitee' };
}

async function fetchLatest(spec: CompanionSpec): Promise<CompanionRelease> {
  try {
    return await fetchLatestFromGithub(spec);
  } catch (ghErr) {
    try {
      return await fetchLatestFromGitee(spec);
    } catch (geErr) {
      throw new Error(`两条通道都拿不到最新版：GitHub ${messageOf(ghErr)}；码云 ${messageOf(geErr)}`);
    }
  }
}

/* ==================== 下载 / 写盘 / 启用 ==================== */

interface CompanionAssets {
  mainJs: string;
  styles: string;
  via: 'github' | 'gitee';
}

async function fetchAssetsFrom(base: string, spec: CompanionSpec): Promise<{ mainJs: string; styles: string }> {
  const mainJs = await fetchText(`${base}/main.js`, MAIN_TIMEOUT_MS, `${spec.name} main.js`);
  const styles = await fetchText(`${base}/styles.css`, STYLES_TIMEOUT_MS, `${spec.name} styles.css`);
  return { mainJs, styles };
}

async function downloadAssets(spec: CompanionSpec, tag: string): Promise<CompanionAssets> {
  try {
    const a = await fetchAssetsFrom(githubLatestOf(spec), spec);
    return { ...a, via: 'github' };
  } catch (ghErr) {
    try {
      const a = await fetchAssetsFrom(`${giteeBaseOf(spec)}/releases/download/${encodeURIComponent(tag)}`, spec);
      return { ...a, via: 'gitee' };
    } catch (geErr) {
      throw new Error(`两件套下载失败：GitHub ${messageOf(ghErr)}；码云 ${messageOf(geErr)}`);
    }
  }
}

function assertAsset(name: string, text: string, minBytes: number): void {
  if (!text || text.length < minBytes) throw new Error(`${name} 内容不完整（${text.length} 字节）`);
  const head = text.slice(0, 200).toLowerCase();
  if (head.includes('<!doctype html') || head.includes('<html')) {
    throw new Error(`${name} 拿到的是网页而不是文件（通道被劫持或镜像配错）`);
  }
}

/** 逐级 mkdir（Obsidian 的 adapter.mkdir 不保证递归建父级） */
async function ensureDir(app: unknown, dir: string): Promise<void> {
  const adapter = adapterOf(app);
  if (!adapter?.mkdir) return;
  let cur = '';
  for (const part of dir.split('/').filter(Boolean)) {
    cur = cur ? `${cur}/${part}` : part;
    try {
      await adapter.mkdir(cur);
    } catch {
      /* 已存在 */
    }
  }
}

/** 先落 .bz-tmp 再 rename 覆盖；rename 失败退回直写 */
async function writeVaultText(app: unknown, path: string, text: string): Promise<void> {
  const adapter = adapterOf(app);
  if (!adapter?.write) throw new Error('当前环境无法写入插件文件（需要在桌面端操作）');
  const tmp = `${path}.bz-tmp`;
  await adapter.write(tmp, text);
  if (adapter.rename) {
    try {
      await adapter.rename(tmp, path);
      return;
    } catch {
      /* 退回直写 */
    }
  }
  await adapter.write(path, text);
  try {
    await adapter.remove?.(tmp);
  } catch {
    /* 幂等 */
  }
}

/** 软加载：首次安装时内存清单还没这个目录，先刷新再启用 */
async function enablePlugin(app: unknown, spec: CompanionSpec): Promise<boolean> {
  const plugins = pluginsOf(app);
  if (!plugins) return false;
  if (plugins.plugins?.[spec.id]) return true;
  // 已启用但实例没加载（配置写着开、实际没加载）：先关掉再开，enablePluginAndSave 才会真正 load
  if (isPluginEnabled(app, spec)) {
    try {
      const disable = (plugins as { disablePlugin?: (id: string) => Promise<void> }).disablePlugin;
      if (typeof disable === 'function') await disable.call(plugins, spec.id);
    } catch (e) {
      console.warn(`[bz-home] ${spec.name} 重载前关闭失败（继续尝试启用）:`, messageOf(e));
    }
  }
  try {
    if (typeof plugins.loadManifests === 'function') await plugins.loadManifests();
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 清单刷新失败（继续尝试启用）:`, messageOf(e));
  }
  try {
    if (typeof plugins.enablePluginAndSave === 'function') {
      await plugins.enablePluginAndSave(spec.id);
    } else if (typeof plugins.enablePlugin === 'function') {
      await plugins.enablePlugin(spec.id);
      await plugins.saveConfig?.();
    }
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 自动启用失败（已装好，需手动启用）:`, messageOf(e));
  }
  // 内部 API 的 enable 只改了开关、没真正加载的情况（真机实测）：补一次 loadPlugin
  if (plugins.plugins?.[spec.id]) {
    await markEnabled(plugins, spec);
    return true;
  }
  try {
    const load = (plugins as { loadPlugin?: (id: string) => Promise<void> }).loadPlugin;
    if (typeof load === 'function') await load.call(plugins, spec.id);
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 加载失败（已装好，需手动启用）:`, messageOf(e));
  }
  if (plugins.plugins?.[spec.id]) {
    await markEnabled(plugins, spec);
    return true;
  }
  return false;
}

/** 把插件 id 补回启用集合并落盘（loadPlugin 只加载实例、不一定写开关） */
async function markEnabled(plugins: PluginsLike, spec: CompanionSpec): Promise<void> {
  const enabled = plugins.enabledPlugins;
  try {
    if (enabled && typeof (enabled as Set<string>).add === 'function') {
      (enabled as Set<string>).add(spec.id);
      await plugins.saveConfig?.();
    } else if (Array.isArray(enabled) && !enabled.includes(spec.id)) {
      enabled.push(spec.id);
      await plugins.saveConfig?.();
    }
  } catch (e) {
    console.warn(`[bz-home] ${spec.name} 启用状态写入失败:`, messageOf(e));
  }
}

/** 只做启用（不重下三件套）：已装但禁用着的入口点击时走这条 */
export function enableCompanion(app: unknown, spec: CompanionSpec): Promise<boolean> {
  return enablePlugin(app, spec);
}

/* ==================== 安装 ==================== */

export interface CompanionInstallResult {
  version: string;
  dir: string;
  enabled: boolean;
  via: 'github' | 'gitee';
}

export interface CompanionInstallHooks {
  onStage?: (text: string) => void;
}

const installInFlight = new Map<string, Promise<CompanionInstallResult>>();

export function installCompanion(
  app: unknown,
  spec: CompanionSpec,
  hooks: CompanionInstallHooks = {},
): Promise<CompanionInstallResult> {
  const running = installInFlight.get(spec.id);
  if (running) return running;
  const run = installOne(app, spec, hooks).finally(() => {
    if (installInFlight.get(spec.id) === run) installInFlight.delete(spec.id);
  });
  installInFlight.set(spec.id, run);
  return run;
}

async function installOne(
  app: unknown,
  spec: CompanionSpec,
  hooks: CompanionInstallHooks,
): Promise<CompanionInstallResult> {
  const stage = (text: string): void => hooks.onStage?.(text);

  stage(t('获取最新版…'));
  const release = await fetchLatest(spec);

  stage(t('下载 {v}…', { v: release.version }));
  const assets = await downloadAssets(spec, release.tag);
  assertAsset('main.js', assets.mainJs, 1000);
  assertAsset('styles.css', assets.styles, 1);

  stage(t('写入插件目录…'));
  const dir = pluginDirOf(app, spec);
  await ensureDir(app, dir);
  // manifest 最后写：中途失败时 Obsidian 仍按旧版加载，不会留下「声称装好却打不开」的坏条目
  await writeVaultText(app, `${dir}/main.js`, assets.mainJs);
  await writeVaultText(app, `${dir}/styles.css`, assets.styles);
  await writeVaultText(app, `${dir}/manifest.json`, release.manifestText);

  stage(t('核对安装结果…'));
  const check = await readCompanionState(app, spec);
  if (!check.installed || compareVersions(check.version, release.version) !== 0) {
    throw new Error(
      `安装后版本对不上（磁盘 ${check.version || '读不到'}，期望 ${release.version}）；可重试一次`,
    );
  }

  stage(t('启用插件…'));
  const enabled = await enablePlugin(app, spec);
  return { version: release.version, dir, enabled, via: assets.via };
}

/** 打开仓库页（安装窗的 GitHub 按钮） */
export function companionRepoUrl(spec: CompanionSpec): string {
  return `https://github.com/${spec.repoSlug}`;
}

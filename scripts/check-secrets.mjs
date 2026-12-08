#!/usr/bin/env node
/**
 * 密钥与激活码扫描器。
 *
 * 允许出现：BZHOME1. 前缀、Ed25519 公钥。
 * 绝不允许出现：旧式明文激活码、私钥块、私钥 JSON、签发私钥文件名。
 *
 * 失败时只报告文件和行号，不回显命中的内容，避免把密钥打进入口日志。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE_RE = new RegExp(['BZHOME', '(?:BETA|PATRON)', '[A-Z0-9-]{4,}'].join('-'), 'g');
const SIGNED_CODE_RE = new RegExp(['(?:BZHOME1|BZP1)', '[A-Za-z0-9_-]{16,}', '[A-Za-z0-9_-]{16,}'].join('\\.'));
const BETA_LITERAL_RE = new RegExp(['BZB', '[0-9A-Z]{8}'].join('-'));
const PRIVATE_KEY_RE = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
const SECRET_JSON_RE = /"secretKey"\s*:\s*"[A-Za-z0-9+/=]{40,}"/;
const KEY_FILE_RE = /patron-signing-key\.json/;
const TEXT_EXT = new Set(['.ts', '.js', '.mjs', '.cjs', '.mts', '.cts', '.json', '.css', '.md', '.txt', '.html', '.sh', '.yml', '.yaml', '.toml', '.env']);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'qa', '.obsidian', '.sessions', 'dist']);
const DEFAULT_PATHS = ['src', 'scripts', 'main.js', 'styles.css', 'manifest.json', 'package.json', 'README.md', 'AGENTS.md', '.githooks'];

export class SecretGuardError extends Error {
  constructor(findings) {
    super(`发现 ${findings.length} 处疑似密钥/激活码，构建已阻断`);
    this.name = 'SecretGuardError';
    this.findings = findings;
  }
}

function walk(absPath, out) {
  let stat;
  try {
    stat = fs.statSync(absPath);
  } catch {
    return;
  }
  if (stat.isDirectory()) {
    const name = path.basename(absPath);
    if (SKIP_DIRS.has(name)) return;
    for (const entry of fs.readdirSync(absPath)) walk(path.join(absPath, entry), out);
    return;
  }
  if (!stat.isFile()) return;
  if (isScannable(absPath)) out.push(absPath);
}

function scanContent(file, content, findings) {
  const productFile = /(^|[\\/])src[\\/]/.test(file) || path.basename(file) === 'main.js';
  const lines = content.split(/\r?\n/);
  lines.forEach((line, index) => {
    CODE_RE.lastIndex = 0;
    if (CODE_RE.test(line)) findings.push({ file, line: index + 1, rule: '旧式明文激活码' });
    if (SIGNED_CODE_RE.test(line)) findings.push({ file, line: index + 1, rule: '签名激活码明文' });
    if (BETA_LITERAL_RE.test(line)) findings.push({ file, line: index + 1, rule: '内测短码明文' });
    if (PRIVATE_KEY_RE.test(line)) findings.push({ file, line: index + 1, rule: '私钥块' });
    if (SECRET_JSON_RE.test(line)) findings.push({ file, line: index + 1, rule: '私钥 JSON' });
    if (productFile && KEY_FILE_RE.test(line)) findings.push({ file, line: index + 1, rule: '私钥文件名' });
  });
}

export function scanFiles(files) {
  const findings = [];
  for (const file of files) {
    let content;
    try {
      content = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    scanContent(path.resolve(file), content, findings);
  }
  return findings;
}

function isScannable(absPath) {
  return /(^|[\\/])\.githooks[\\/]/.test(absPath)
    || TEXT_EXT.has(path.extname(absPath).toLowerCase())
    || /(^|[\\/])(main|styles)\.(js|css)$/.test(absPath);
}

function trackedFiles() {
  const winGit = 'C:/Program Files/Git/cmd/git.exe';
  const git = process.env.GIT_BIN || (process.platform === 'win32' && fs.existsSync(winGit) ? winGit : 'git');
  try {
    const out = execFileSync(git, ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\0').filter(Boolean).map((rel) => path.resolve(ROOT, rel));
  } catch {
    return [];
  }
}

export function collectDefaultFiles() {
  const files = new Set();
  for (const entry of DEFAULT_PATHS) {
    const collected = [];
    walk(path.join(ROOT, entry), collected);
    for (const file of collected) files.add(file);
  }
  // 已跟踪文件也全部扫，防止新加的 docs / 配置 / 工作流绕过默认目录。
  for (const file of trackedFiles()) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    if (rel.split('/').some((part) => SKIP_DIRS.has(part))) continue;
    if (isScannable(file)) files.add(file);
  }
  return [...files];
}

export function assertNoSecrets(extraFiles = []) {
  const files = [...collectDefaultFiles(), ...extraFiles.map((f) => path.resolve(f))];
  const findings = scanFiles(files);
  if (!findings.length) return;
  for (const hit of findings) {
    const rel = path.relative(ROOT, hit.file) || hit.file;
    console.error(`[secret-guard] ${rel}:${hit.line} ${hit.rule}`);
  }
  throw new SecretGuardError(findings);
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : '';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = arg('only');
  try {
    if (only) {
      const findings = scanFiles([path.resolve(only)]);
      if (findings.length) {
        for (const hit of findings) console.error(`[secret-guard] ${hit.file}:${hit.line} ${hit.rule}`);
        process.exit(1);
      }
    } else {
      assertNoSecrets();
    }
    console.log('[secret-guard] clean');
  } catch (e) {
    if (e instanceof SecretGuardError) process.exit(1);
    throw e;
  }
}

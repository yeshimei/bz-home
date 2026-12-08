#!/usr/bin/env node
/**
 * 全历史扫描：确保旧式明文激活码和私钥块没有留在任何可达提交里。
 * 只输出提交/文件位置，不回显命中内容。
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

function resolveGit() {
  if (process.env.GIT_BIN) return process.env.GIT_BIN;
  const win = 'C:/Program Files/Git/cmd/git.exe';
  if (process.platform === 'win32' && fs.existsSync(win)) return win;
  return 'git';
}

const git = resolveGit();
const run = (args, opts = {}) => spawnSync(git, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...opts });

const revs = run(['rev-list', '--all']);
if (revs.status !== 0) {
  console.error(`[secret-guard] 无法读取 git 历史：${(revs.stderr || '').trim()}`);
  process.exit(1);
}
const revisions = revs.stdout.split(/\r?\n/).filter(Boolean);
if (!revisions.length) {
  console.log('[secret-guard] history clean (no commits)');
  process.exit(0);
}

const patterns = [
  { label: '旧式明文激活码', re: ['BZHOME', '(BETA|PATRON)', '[A-Z0-9-]{4,}'].join('-') },
  { label: '签名激活码明文', re: ['(BZHOME1|BZP1)', '[A-Za-z0-9_-]{16,}', '[A-Za-z0-9_-]{16,}'].join('\\.') },
  { label: '内测短码明文', re: ['BZB', '[0-9A-Z]{8}'].join('-') },
  { label: '私钥块', re: '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' },
];

let failed = false;
for (const { label, re } of patterns) {
  const res = run(['grep', '-l', '-E', '-e', re, ...revisions]);
  if (res.status === 0) {
    failed = true;
    const locations = res.stdout.split(/\r?\n/).filter(Boolean).slice(0, 20);
    console.error(`[secret-guard] 历史中发现${label}，已阻断：`);
    for (const loc of locations) console.error(`  ${loc}`);
  } else if (res.status !== 1) {
    console.error(`[secret-guard] 历史扫描失败：${(res.stderr || '').trim()}`);
    process.exit(1);
  }
}

if (failed) process.exit(1);
console.log('[secret-guard] history clean');

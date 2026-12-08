#!/usr/bin/env node
/** 安装仓库级 pre-commit 钩子：所有提交先过密钥扫描和历史扫描。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const winGit = 'C:/Program Files/Git/cmd/git.exe';
const git = process.env.GIT_BIN || (process.platform === 'win32' && fs.existsSync(winGit) ? winGit : 'git');

execFileSync(git, ['config', 'core.hooksPath', '.githooks'], { cwd: root, stdio: 'inherit' });
console.log('[secret-guard] core.hooksPath -> .githooks');

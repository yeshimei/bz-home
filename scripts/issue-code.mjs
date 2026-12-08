#!/usr/bin/env node
/**
 * bz-home 激活码签发器（私钥只在本机，绝不进入仓库）
 *
 * 运行前设置：
 *   $env:BZ_SIGNING_KEY = "D:\Obsidian\bz-home-secrets\patron-signing-key.json"
 *
 * 用法：
 *   node scripts/issue-code.mjs --kind patron --id BZP-0001 --days 3650
 *   node scripts/issue-code.mjs --kind beta --id beta-2026-12 --days 30
 *
 * 不传 --days 表示长期有效。输出只有激活码，私钥不打印。
 */
import fs from 'node:fs';
import path from 'node:path';
import nacl from 'tweetnacl';

const args = process.argv.slice(2);
const get = (name, fallback = '') => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const keyFile = get('key', process.env.BZ_SIGNING_KEY || '');
const kind = get('kind');
const id = get('id');
const days = Number(get('days', '0'));

if (!keyFile) {
  console.error('缺少私钥文件：设置 BZ_SIGNING_KEY 或传 --key');
  process.exit(1);
}
if (kind !== 'patron' && kind !== 'beta') {
  console.error('必须指定 --kind patron 或 --kind beta');
  process.exit(1);
}
if (!id) {
  console.error('必须指定 --id（赞助人编号 / 内测批次号）');
  process.exit(1);
}
if (!Number.isFinite(days) || days < 0) {
  console.error('--days 必须是非负数字');
  process.exit(1);
}

const key = JSON.parse(fs.readFileSync(path.resolve(keyFile), 'utf8'));
const secretKey = Buffer.from(key.secretKey, 'base64');
const payload = {
  v: 1,
  k: kind,
  i: id,
  a: Date.now(),
  ...(days > 0 ? { e: Date.now() + Math.round(days * 86400000) } : {}),
};
const payloadBytes = Buffer.from(JSON.stringify(payload), 'utf8');
const signature = nacl.sign.detached(payloadBytes, secretKey);
const b64url = (buf) => Buffer.from(buf).toString('base64url');
const token = `BZHOME1.${b64url(payloadBytes)}.${b64url(signature)}`;

if (args.includes('--json')) {
  console.log(JSON.stringify({ kind, id, token }));
} else {
  console.log(token);
}

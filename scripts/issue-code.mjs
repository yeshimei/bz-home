#!/usr/bin/env node
/**
 * bz-home 激活码签发器（私钥只在本机，绝不进入仓库）
 *
 * 内测短码（不需要私钥，输出 8 位码 + SHA-512 哈希）：
 *   node scripts/issue-code.mjs --kind beta --out D:\Obsidian\bz-home-secrets\beta-code.txt
 *   把输出的 BETA_HASH_B64 加进 src/activation.ts 的 BETA_HASHES_B64。
 *
 * 赞助人码（Ed25519 私钥在仓库外）：
 *   $env:BZ_SIGNING_KEY = "D:\Obsidian\bz-home-secrets\patron-signing-key.json"
 *   node scripts/issue-code.mjs --kind patron --id BZP-0001 --days 3650
 *
 * 不传 --days 表示赞助人码长期有效。私钥不打印，也不写盘。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import nacl from 'tweetnacl';

const BETA_DOMAIN = 'bz-home:beta:v1:';
const BETA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BETA_LENGTH = 8;
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const get = (name, fallback = '') => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const kind = get('kind');
if (kind !== 'patron' && kind !== 'beta') {
  console.error('必须指定 --kind patron 或 --kind beta');
  process.exit(1);
}

if (kind === 'beta') {
  const requested = get('code');
  const code = requested ? normalizeBeta(requested) : generateBeta();
  if (!code) {
    console.error('内测码格式必须是 BZB- 加 8 位大写字母/数字');
    process.exit(1);
  }
  const hash = Buffer.from(nacl.hash(Buffer.from(BETA_DOMAIN + code, 'utf8'))).toString('base64');
  const out = get('out');
  let outAbs = '';
  if (out) {
    outAbs = path.resolve(out);
    assertOutsideRepo(outAbs);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, `${code}\n`, { encoding: 'utf8', mode: 0o600 });
  }
  if (args.includes('--json')) {
    console.log(JSON.stringify({ kind, hash, file: outAbs || undefined, code: outAbs ? undefined : code }));
  } else {
    if (!outAbs) console.log(`BETA_CODE=${code}`);
    console.log(`BETA_HASH_B64=${hash}`);
    if (outAbs) console.log(`BETA_CODE_FILE=${outAbs}`);
  }
  process.exit(0);
}

const keyFile = get('key', process.env.BZ_SIGNING_KEY || '');
const id = get('id');
const days = Number(get('days', '0'));
if (!keyFile) {
  console.error('缺少私钥文件：设置 BZ_SIGNING_KEY 或传 --key');
  process.exit(1);
}
if (!id) {
  console.error('赞助人码必须指定 --id');
  process.exit(1);
}
if (!Number.isFinite(days) || days < 0) {
  console.error('--days 必须是非负数字');
  process.exit(1);
}

const key = JSON.parse(fs.readFileSync(path.resolve(keyFile), 'utf8'));
const secretKey = Buffer.from(key.secretKey, 'base64');
if (secretKey.length !== 64) {
  console.error('私钥格式不对：secretKey 应为 64 字节');
  process.exit(1);
}
const payload = {
  v: 1,
  k: 'patron',
  i: id,
  a: Date.now(),
  ...(days > 0 ? { e: Date.now() + Math.round(days * 86400000) } : {}),
};
const payloadBytes = Buffer.from(JSON.stringify(payload), 'utf8');
const signature = nacl.sign.detached(payloadBytes, secretKey);
const b64url = (buf) => Buffer.from(buf).toString('base64url');
const token = `BZP1.${b64url(payloadBytes)}.${b64url(signature)}`;

if (args.includes('--json')) {
  console.log(JSON.stringify({ kind, id, token }));
} else {
  console.log(token);
}

function generateBeta() {
  let out = 'BZB-';
  for (let i = 0; i < BETA_LENGTH; i++) out += BETA_ALPHABET[crypto.randomInt(BETA_ALPHABET.length)];
  return out;
}

function normalizeBeta(raw) {
  const compact = String(raw).trim().toUpperCase().replace(/[\s-]/g, '');
  if (!new RegExp(`^BZB[0-9A-Z]{${BETA_LENGTH}}$`).test(compact)) return null;
  return `BZB-${compact.slice(3)}`;
}

function assertOutsideRepo(target) {
  const root = REPO_ROOT.toLowerCase() + path.sep;
  if (target.toLowerCase() === REPO_ROOT.toLowerCase() || target.toLowerCase().startsWith(root)) {
    console.error('拒绝把内测码写进仓库；--out 必须指向仓库外');
    process.exit(1);
  }
}

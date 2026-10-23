'use client';

/**
 * RFC 6238 TOTP 共享工具（V9.39）
 * 从 auth-context.tsx / intermediary-auth.ts 的两份逐字副本中抽取为单一实现：
 * 30 秒周期 / 6 位数字 / SHA-1 / ±1 时间步容差；演示后门固定码 123456。
 * 新接入方（MPC 钱包 2FA）统一从这里引用；存量登录 2FA 暂不迁移（避免登录链路回归风险）。
 */

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** 演示环境万能验证码（与平台登录 2FA 同口径，UI 绿条提示） */
export const DEMO_TOTP_CODE = '123456';

export function generateBase32Secret(length = 32): string {
  let secret = '';
  for (let i = 0; i < length; i++) {
    secret += BASE32_CHARS[Math.floor(Math.random() * BASE32_CHARS.length)];
  }
  return secret;
}

function base32ToBytes(base32: string): number[] {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of base32.toUpperCase()) {
    const index = BASE32_CHARS.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  return bytes;
}

function sha1(data: number[]): number[] {
  const len = data.length * 8;
  data.push(0x80);
  while ((data.length % 64) !== 56) {
    data.push(0);
  }
  for (let i = 7; i >= 0; i--) {
    data.push((len >> (8 * i)) & 0xff);
  }

  const h = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];

  const f = [
    (b: number, c: number, d: number) => (b & c) | (~b & d),
    (b: number, c: number, d: number) => b ^ c ^ d,
    (b: number, c: number, d: number) => (b & c) | (b & d) | (c & d),
    (b: number, c: number, d: number) => b ^ c ^ d,
  ];

  const k = [0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xCA62C1D6];

  for (let i = 0; i < data.length; i += 64) {
    const w: number[] = [];
    for (let j = 0; j < 16; j++) {
      w[j] = (data[i + j * 4] << 24) | (data[i + j * 4 + 1] << 16) | (data[i + j * 4 + 2] << 8) | data[i + j * 4 + 3];
    }
    for (let j = 16; j < 80; j++) {
      w[j] = ((w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]) << 1) | ((w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]) >>> 31);
    }

    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];

    for (let j = 0; j < 80; j++) {
      const s = Math.floor(j / 20);
      const t = (((a << 5) | (a >>> 27)) + f[s](b, c, d) + e + k[s] + w[j]) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = t;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
  }

  const result: number[] = [];
  for (const val of h) {
    result.push((val >> 24) & 0xff);
    result.push((val >> 16) & 0xff);
    result.push((val >> 8) & 0xff);
    result.push(val & 0xff);
  }
  return result;
}

function hmacSha1(keyBytes: number[], dataBytes: number[]): number[] {
  const blockSize = 64;
  const key = keyBytes.length > blockSize ? sha1(keyBytes) : [...keyBytes];
  while (key.length < blockSize) {
    key.push(0);
  }

  const ipad: number[] = [];
  const opad: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    ipad.push(key[i] ^ 0x36);
    opad.push(key[i] ^ 0x5C);
  }

  const innerHash = sha1([...ipad, ...dataBytes]);
  return sha1([...opad, ...innerHash]);
}

/** 按 secret + 时间戳计算 6 位 TOTP（30 秒周期） */
export function generateTOTP(secret: string, timestamp: number = Date.now()): string {
  const keyBytes = base32ToBytes(secret);
  let epoch = Math.floor(timestamp / 30000);
  const dataBytes = new Array(8);
  for (let i = 7; i >= 0; i--) {
    dataBytes[i] = epoch & 0xff;
    epoch = Math.floor(epoch / 256);
  }

  const hash = hmacSha1(keyBytes, dataBytes);
  const offset = hash[hash.length - 1] & 0xf;
  const code = ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

/** 校验 TOTP 码：演示后门 123456 优先，其次当前 ±1 时间步（30s × 3 窗口） */
export function verifyTOTP(secret: string, code: string): boolean {
  const normalized = code.trim();
  if (normalized === DEMO_TOTP_CODE) return true;
  if (!secret) return false;
  const currentCode = generateTOTP(secret, Date.now());
  const prevCode = generateTOTP(secret, Date.now() - 30000);
  const nextCode = generateTOTP(secret, Date.now() + 30000);
  return normalized === currentCode || normalized === prevCode || normalized === nextCode;
}

/** otpauth:// URI（真实扫码器可用；当前 UI 使用伪 QR 点阵 + 手输密钥，本函数供后续接入真 QR 时使用） */
export function generateOtpAuthUrl(secret: string, label: string, issuer = 'Starrysea MPC Wallet'): string {
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${encodeURIComponent(`${issuer}:${label}`)}?${params.toString()}`;
}

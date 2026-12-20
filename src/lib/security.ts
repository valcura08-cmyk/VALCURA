import crypto from 'crypto';
import { NextRequest } from 'next/server';

/**
 * Ephemeral per-process fallback secret if no env secret is configured.
 * Ensures forged tokens using any static public string from git history can NEVER verify.
 */
const globalForSecurity = globalThis as unknown as {
  __valcuraEphemeralSecret?: string;
  __valcuraRateLimitMap?: Map<string, { count: number; resetTime: number }>;
  __valcuraLockoutMap?: Map<string, { failedAttempts: number; lockedUntil: number }>;
};

function getSigningSecret(): string {
  const envSecret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RAZORPAY_KEY_SECRET;

  if (envSecret && envSecret.trim().length >= 16) {
    return crypto
      .createHmac('sha256', 'valcura-signing-key-domain-v2')
      .update(envSecret.trim(), 'utf8')
      .digest('hex');
  }

  if (!globalForSecurity.__valcuraEphemeralSecret) {
    globalForSecurity.__valcuraEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForSecurity.__valcuraEphemeralSecret;
}

export function sanitizeOrderForClient<T extends Record<string, any>>(order: T): T {
  if (!order || typeof order !== 'object') return order;
  const copy = { ...order };
  delete (copy as Record<string, any>).razorpaySignature;
  return copy;
}

const MAX_TRACKED_KEYS = 10000;
const rateLimitMap =
  globalForSecurity.__valcuraRateLimitMap ||
  (globalForSecurity.__valcuraRateLimitMap = new Map());
const lockoutMap =
  globalForSecurity.__valcuraLockoutMap ||
  (globalForSecurity.__valcuraLockoutMap = new Map());

function pruneExpiredMaps() {
  const now = Date.now();
  if (rateLimitMap.size > MAX_TRACKED_KEYS) {
    rateLimitMap.forEach((record, key) => {
      if (now > record.resetTime) rateLimitMap.delete(key);
    });
    // If still oversized, clear oldest entries
    if (rateLimitMap.size > MAX_TRACKED_KEYS) {
      rateLimitMap.clear();
    }
  }
  if (lockoutMap.size > MAX_TRACKED_KEYS) {
    lockoutMap.forEach((record, key) => {
      if (now > record.lockedUntil) lockoutMap.delete(key);
    });
    if (lockoutMap.size > MAX_TRACKED_KEYS) {
      lockoutMap.clear();
    }
  }
}

/**
 * 1. Constant-time Secret / Signature Comparison
 */
export function verifySecretMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const hashA = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyHexSignature(providedHex: string, expectedHex: string): boolean {
  if (!providedHex || !expectedHex) return false;
  try {
    const bufA = Buffer.from(providedHex, 'hex');
    const bufB = Buffer.from(expectedHex, 'hex');
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

/**
 * 2. Scrypt Password Hashing & Verification (for customer email accounts)
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

/**
 * 3. Generic HMAC-SHA256 Signed Token Helpers
 */
function signPayload(payloadObj: Record<string, unknown>): string {
  const payloadBase64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const hmac = crypto.createHmac('sha256', getSigningSecret());
  hmac.update(payloadBase64);
  const signature = hmac.digest('base64url');
  return `${payloadBase64}.${signature}`;
}

function verifySignedPayload<T extends Record<string, any>>(
  token: string | undefined | null
): { valid: boolean; payload?: T; error?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Missing token' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, error: 'Malformed token' };
  }

  const [payloadBase64, providedSignature] = parts;
  const hmac = crypto.createHmac('sha256', getSigningSecret());
  hmac.update(payloadBase64);
  const expectedSignature = hmac.digest('base64url');

  try {
    const sigA = Buffer.from(providedSignature, 'base64url');
    const sigB = Buffer.from(expectedSignature, 'base64url');
    if (sigA.length === 0 || sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      return { valid: false, error: 'Invalid cryptographic signature' };
    }
  } catch {
    return { valid: false, error: 'Signature verification error' };
  }

  try {
    const payloadJson = Buffer.from(payloadBase64, 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as T;

    if (!payload.exp || Date.now() > payload.exp) {
      return { valid: false, error: 'Session token expired' };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, error: 'Corrupt token payload' };
  }
}

/**
 * 4. Admin Session Tokens (24-Hour Expiration)
 */
export function createAdminSessionToken(username: string): string {
  const iat = Date.now();
  const exp = iat + 24 * 60 * 60 * 1000; // 24 hours
  const nonce = crypto.randomBytes(16).toString('hex');

  return signPayload({
    scope: 'admin',
    username: username.toLowerCase().trim(),
    iat,
    exp,
    nonce,
  });
}

export function verifyAdminSessionToken(token: string | undefined | null): {
  valid: boolean;
  username?: string;
  error?: string;
} {
  const res = verifySignedPayload<{ scope?: string; username?: string }>(token);
  if (!res.valid || !res.payload) {
    return { valid: false, error: res.error };
  }
  if (res.payload.scope !== 'admin' || !res.payload.username) {
    return { valid: false, error: 'Invalid admin token scope' };
  }
  return { valid: true, username: res.payload.username };
}

/**
 * 5. Customer Session Tokens (7-Day Expiration)
 */
export function createCustomerSessionToken(email: string): string {
  const iat = Date.now();
  const exp = iat + 7 * 24 * 60 * 60 * 1000; // 7 days
  const nonce = crypto.randomBytes(12).toString('hex');

  return signPayload({
    scope: 'customer',
    email: email.toLowerCase().trim(),
    iat,
    exp,
    nonce,
  });
}

export function verifyCustomerSessionToken(token: string | undefined | null): {
  valid: boolean;
  email?: string;
  error?: string;
} {
  const res = verifySignedPayload<{ scope?: string; email?: string }>(token);
  if (!res.valid || !res.payload) {
    return { valid: false, error: res.error };
  }
  if (res.payload.scope !== 'customer' || !res.payload.email) {
    return { valid: false, error: 'Invalid customer token scope' };
  }
  return { valid: true, email: res.payload.email };
}

/**
 * 6. Capability Token for Order Confirmation & Payment (30-Day Expiration)
 * Prevents order enumeration / IDOR attacks on VAL-ORD-XXXXXX.
 */
export function createOrderAccessToken(orderId: string): string {
  const iat = Date.now();
  const exp = iat + 30 * 24 * 60 * 60 * 1000;
  return signPayload({
    scope: 'order',
    orderId: orderId.trim(),
    iat,
    exp,
  });
}

export function verifyOrderAccessToken(
  orderId: string,
  token: string | undefined | null
): boolean {
  const res = verifySignedPayload<{ scope?: string; orderId?: string }>(token);
  if (!res.valid || !res.payload) return false;
  return res.payload.scope === 'order' && res.payload.orderId === orderId.trim();
}

/**
 * 7. Cryptographically Secure Order / Record ID Generator
 */
export function generateSecureOrderId(): string {
  const digits = crypto.randomInt(100000, 999999);
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `VAL-ORD-${digits}-${suffix}`;
}

export function generateSecureId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

export function generateCustomerAccountId(email: string, phone: string = ''): string {
  const seed = (email + phone).toLowerCase();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const code = Math.abs(hash % 90000) + 10000;
  return `VAL-CUST-${code}`;
}

/**
 * 8. CSRF / Same-Origin Request Validator
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');

  // If browser sent neither Origin nor Referer, check sec-fetch-site
  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site' && secFetchSite !== 'none') {
    return false;
  }

  const allowedHosts = new Set<string>();
  if (host) allowedHosts.add(host.toLowerCase());

  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      allowedHosts.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host.toLowerCase());
    } catch {
      // ignore invalid env URL
    }
  }

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return allowedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return allowedHosts.has(refererHost);
    } catch {
      return false;
    }
  }

  // Allow non-browser or same-origin calls without origin/referer only in non-production
  return process.env.NODE_ENV !== 'production';
}

/**
 * 9. Client IP Extractor
 */
export function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0].trim();
    if (firstIp) return firstIp;
  }
  return '127.0.0.1';
}

/**
 * 10. Anti-Brute-Force Login Tracker (5 attempts / 15 minutes)
 */
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export function isIpLockedOut(ip: string): boolean {
  const record = lockoutMap.get(ip);
  if (!record) return false;
  if (Date.now() < record.lockedUntil && record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    return true;
  }
  if (Date.now() >= record.lockedUntil) {
    lockoutMap.delete(ip);
  }
  return false;
}

export function recordFailedLogin(ip: string): {
  isLocked: boolean;
  remainingAttempts: number;
  lockoutSeconds: number;
} {
  pruneExpiredMaps();
  const now = Date.now();
  let record = lockoutMap.get(ip);

  if (!record || now > record.lockedUntil) {
    record = { failedAttempts: 1, lockedUntil: now + LOCKOUT_WINDOW_MS };
  } else {
    record.failedAttempts += 1;
    record.lockedUntil = now + LOCKOUT_WINDOW_MS;
  }

  const isLocked = record.failedAttempts >= MAX_FAILED_ATTEMPTS;
  lockoutMap.set(ip, record);

  const remainingAttempts = Math.max(0, MAX_FAILED_ATTEMPTS - record.failedAttempts);
  const lockoutSeconds = Math.ceil((record.lockedUntil - now) / 1000);

  return { isLocked, remainingAttempts, lockoutSeconds };
}

export function clearFailedLogin(ip: string): void {
  lockoutMap.delete(ip);
}

/**
 * 11. General Rate Limiter (Sliding Window)
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  pruneExpiredMaps();
  const now = Date.now();
  let record = rateLimitMap.get(key);

  if (!record || now > record.resetTime) {
    record = { count: 1, resetTime: now + windowMs };
    rateLimitMap.set(key, record);
    return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
  }

  record.count += 1;
  rateLimitMap.set(key, record);

  if (record.count > limit) {
    const retryAfterSec = Math.max(1, Math.ceil((record.resetTime - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  return { allowed: true, remaining: limit - record.count, retryAfterSec: 0 };
}

/**
 * 12. Input Sanitizers & Strict Field Validators
 */
export function sanitizeString(input: unknown, maxLength: number = 500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/\0/g, '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeFilename(filename: string): string {
  if (typeof filename !== 'string') return 'unnamed_file';
  const clean = filename
    .replace(/\.\./g, '')
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .trim();
  return clean || `file_${Date.now()}`;
}

export function isValidEmail(email: string): boolean {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length > 254) return false;
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(trimmed);
}

export function normalizeIndianPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(phone: string): boolean {
  const normalized = normalizeIndianPhone(phone);
  return /^[6-9]\d{9}$/.test(normalized);
}

export function isValidPincode(pincode: string): boolean {
  return /^[1-9]\d{5}$/.test((pincode || '').trim());
}

export async function parseJsonBody<T = Record<string, any>>(
  req: NextRequest
): Promise<{ ok: true; data: T } | { ok: false }> {
  try {
    const data = (await req.json()) as T;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false };
    }
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

import crypto from 'node:crypto';
import type http from 'node:http';

const COOKIE_NAME = 'yangge_admin_session';
const DEFAULT_TTL_SECONDS = 8 * 60 * 60;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILURES = 10;

export interface AdminAuthConfig {
  username: string;
  password: string;
  tokenSecret: string;
  cookieSecure?: boolean;
  sessionTtlSeconds?: number;
  trustProxy?: boolean;
}

export interface VerifiedAdminSession {
  username: string;
  expiresAt: string;
}

interface TokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

function sha256Digest(input: string): Buffer {
  return crypto.createHash('sha256').update(input, 'utf8').digest();
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Digest(a), sha256Digest(b));
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) {
    return result;
  }
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function getClientIp(req: http.IncomingMessage, trustProxy = false): string {
  if (trustProxy) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress ?? 'unknown';
}

export class AdminAuthService {
  private readonly username: string;
  private readonly password: string;
  private readonly tokenSecret: string;
  private readonly cookieSecure: boolean;
  private readonly sessionTtlSeconds: number;
  private readonly trustProxy: boolean;
  private readonly failuresByIp = new Map<string, number[]>();

  constructor(config: AdminAuthConfig) {
    this.username = config.username;
    this.password = config.password;
    this.tokenSecret = config.tokenSecret;
    this.cookieSecure = Boolean(config.cookieSecure);
    this.sessionTtlSeconds = config.sessionTtlSeconds ?? DEFAULT_TTL_SECONDS;
    this.trustProxy = Boolean(config.trustProxy);
  }

  resolveClientIp(req: http.IncomingMessage): string {
    return getClientIp(req, this.trustProxy);
  }

  private pruneFailures(ip: string, now: number): number[] {
    const list = this.failuresByIp.get(ip) ?? [];
    const active = list.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (active.length > 0) {
      this.failuresByIp.set(ip, active);
    } else {
      this.failuresByIp.delete(ip);
    }
    return active;
  }

  isRateLimited(ip: string): boolean {
    const active = this.pruneFailures(ip, Date.now());
    return active.length >= RATE_LIMIT_MAX_FAILURES;
  }

  recordLoginFailure(ip: string): void {
    const now = Date.now();
    if (this.failuresByIp.size > 5000 && !this.failuresByIp.has(ip)) {
      for (const [key] of this.failuresByIp) {
        this.pruneFailures(key, now);
      }
      if (this.failuresByIp.size > 5000) {
        const oldestKey = this.failuresByIp.keys().next().value;
        if (oldestKey) {
          this.failuresByIp.delete(oldestKey);
        }
      }
    }
    const active = this.pruneFailures(ip, now);
    active.push(now);
    this.failuresByIp.set(ip, active);
  }

  clearLoginFailures(ip: string): void {
    this.failuresByIp.delete(ip);
  }

  verifyCredentials(username: string, password: string): boolean {
    const userOk = timingSafeStringEqual(username.trim(), this.username);
    const passOk = timingSafeStringEqual(password, this.password);
    return userOk && passOk;
  }

  issueToken(username: string): { token: string; expiresAt: string } {
    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + this.sessionTtlSeconds;
    const payload: TokenPayload = {
      sub: username,
      iat: nowSec,
      exp: expSec,
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.tokenSecret)
      .update(encodedPayload)
      .digest('base64url');
    return {
      token: `${encodedPayload}.${signature}`,
      expiresAt: new Date(expSec * 1000).toISOString(),
    };
  }

  verifyToken(token: string): VerifiedAdminSession | null {
    const parts = token.split('.');
    if (parts.length !== 2) {
      return null;
    }
    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) {
      return null;
    }
    const expectedSig = crypto
      .createHmac('sha256', this.tokenSecret)
      .update(encodedPayload)
      .digest('base64url');

    if (!timingSafeStringEqual(signature, expectedSig)) {
      return null;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as Partial<TokenPayload>;
      if (
        typeof parsed.sub !== 'string' ||
        typeof parsed.exp !== 'number' ||
        !Number.isFinite(parsed.exp)
      ) {
        return null;
      }
      if (parsed.exp * 1000 <= Date.now()) {
        return null;
      }
      return {
        username: parsed.sub,
        expiresAt: new Date(parsed.exp * 1000).toISOString(),
      };
    } catch {
      return null;
    }
  }

  authenticateRequest(req: http.IncomingMessage): VerifiedAdminSession | null {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const bearerToken = authHeader.slice(7).trim();
      if (bearerToken) {
        return this.verifyToken(bearerToken);
      }
    }

    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[COOKIE_NAME];
    if (cookieToken) {
      return this.verifyToken(cookieToken);
    }

    return null;
  }

  buildSessionCookie(token: string): string {
    const attrs = [
      `${COOKIE_NAME}=${encodeURIComponent(token)}`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/api/admin',
      `Max-Age=${this.sessionTtlSeconds}`,
    ];
    if (this.cookieSecure) {
      attrs.push('Secure');
    }
    return attrs.join('; ');
  }

  buildClearCookie(): string {
    const attrs = [
      `${COOKIE_NAME}=`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/api/admin',
      'Max-Age=0',
    ];
    if (this.cookieSecure) {
      attrs.push('Secure');
    }
    return attrs.join('; ');
  }
}

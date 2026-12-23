import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const QUOTA_COOKIE_NAME = "styleai_tryon_quota";
const WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_VISITOR_LIMIT = 5;
const DEFAULT_IP_LIMIT = 6;
const DEFAULT_COOLDOWN_MS = 12 * 1000; // 12 seconds

export interface QuotaState {
  used: number;
  windowStart: number;
  lastAt: number;
}

interface IpEntry extends QuotaState {
  expiresAt: number;
}

const ipBuckets = new Map<string, IpEntry>();

function getPositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function getSigningSecret(): string {
  const explicit = process.env.TRYON_GUARD_SECRET?.trim();
  if (explicit) return explicit;
  const seed = process.env.CLOTHSY_API_KEY?.trim() || process.env.CLOTHSY_API_KEYS?.trim() || "local-dev";
  return crypto.createHash("sha256").update(`styleai-quota:${seed}`).digest("hex");
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payloadB64)
    .digest("base64url");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export function isAllowedOrigin(req: NextRequest): boolean {
  const host = req.headers.get("host")?.toLowerCase() ?? "";
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  const checkHostMatches = (urlStr: string): boolean => {
    try {
      const parsed = new URL(urlStr);
      const targetHost = parsed.host.toLowerCase();
      if (targetHost === host) return true;
      if (
        (targetHost.startsWith("localhost:") || targetHost.startsWith("127.0.0.1:")) &&
        (host.startsWith("localhost:") || host.startsWith("127.0.0.1:"))
      ) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  if (origin) {
    return checkHostMatches(origin);
  }
  if (referer) {
    return checkHostMatches(referer);
  }

  // Allow direct local development requests without Origin header; block bare scripts in production
  const isLocal = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  return isLocal;
}

export function hasValidBypassCode(req: NextRequest): boolean {
  const configured = process.env.JUDGE_ACCESS_CODE?.trim();
  if (!configured) return false;
  const headerCode = req.headers.get("x-judge-code")?.trim();
  const cookieCode = req.cookies.get("styleai_judge_pass")?.value?.trim();
  if (headerCode && timingSafeEqualStr(headerCode, configured)) return true;
  if (cookieCode && timingSafeEqualStr(cookieCode, configured)) return true;
  return false;
}

export function readQuotaCookie(req: NextRequest, now: number): QuotaState {
  const fresh: QuotaState = { used: 0, windowStart: now, lastAt: 0 };
  const raw = req.cookies.get(QUOTA_COOKIE_NAME)?.value;
  if (!raw) return fresh;

  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return fresh;

  const payloadB64 = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = signPayload(payloadB64);
  if (!timingSafeEqualStr(sig, expectedSig)) return fresh;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Partial<QuotaState>;
    const used = typeof parsed.used === "number" && parsed.used >= 0 ? Math.floor(parsed.used) : 0;
    const windowStart =
      typeof parsed.windowStart === "number" && Number.isFinite(parsed.windowStart)
        ? parsed.windowStart
        : now;
    const lastAt =
      typeof parsed.lastAt === "number" && Number.isFinite(parsed.lastAt) ? parsed.lastAt : 0;

    if (now - windowStart >= WINDOW_MS) {
      return fresh;
    }
    return { used, windowStart, lastAt };
  } catch {
    return fresh;
  }
}

export function attachQuotaCookie(res: NextResponse, state: QuotaState): void {
  const payloadB64 = Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  res.cookies.set(QUOTA_COOKIE_NAME, `${payloadB64}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.ceil(WINDOW_MS / 1000)
  });
}

function getIpState(ip: string, now: number): QuotaState {
  // Light opportunistic cleanup so the Map stays tiny
  if (ipBuckets.size > 500) {
    for (const [k, v] of ipBuckets.entries()) {
      if (v.expiresAt <= now) ipBuckets.delete(k);
    }
  }

  const existing = ipBuckets.get(ip);
  if (!existing || now - existing.windowStart >= WINDOW_MS) {
    return { used: 0, windowStart: now, lastAt: 0 };
  }
  return { used: existing.used, windowStart: existing.windowStart, lastAt: existing.lastAt };
}

export interface RateCheckResult {
  allowed: boolean;
  status?: number;
  code?: string;
  error?: string;
  retryAfterSeconds?: number;
  nextCookieState: QuotaState;
  remainingVisitorQuota: number;
}

export function checkTryOnRateLimit(req: NextRequest, now: number): RateCheckResult {
  const visitorLimit = getPositiveIntEnv("TRYON_DAILY_LIMIT_PER_VISITOR", DEFAULT_VISITOR_LIMIT);
  const ipLimit = getPositiveIntEnv("TRYON_DAILY_LIMIT_PER_IP", DEFAULT_IP_LIMIT);
  const cooldownMs = getPositiveIntEnv("TRYON_COOLDOWN_SECONDS", DEFAULT_COOLDOWN_MS / 1000) * 1000;

  const ip = getClientIp(req);
  const cookieState = readQuotaCookie(req, now);
  const ipState = getIpState(ip, now);

  const lastActivity = Math.max(cookieState.lastAt, ipState.lastAt);
  if (cooldownMs > 0 && lastActivity > 0 && now - lastActivity < cooldownMs) {
    const waitSec = Math.max(1, Math.ceil((cooldownMs - (now - lastActivity)) / 1000));
    return {
      allowed: false,
      status: 429,
      code: "RATE_COOLDOWN",
      error: `Please wait ${waitSec}s before starting another live virtual try-on. Cached looks remain instant.`,
      retryAfterSeconds: waitSec,
      nextCookieState: cookieState,
      remainingVisitorQuota: Math.max(0, visitorLimit - cookieState.used)
    };
  }

  if (cookieState.used >= visitorLimit) {
    return {
      allowed: false,
      status: 429,
      code: "DAILY_VISITOR_LIMIT",
      error: `You've reached the daily demo limit of ${visitorLimit} live virtual try-ons. You can still browse all cached renders and your Saved Lookbook.`,
      nextCookieState: cookieState,
      remainingVisitorQuota: 0
    };
  }

  if (ipState.used >= ipLimit) {
    return {
      allowed: false,
      status: 429,
      code: "DAILY_IP_LIMIT",
      error: `Daily live demo quota reached for this network (${ipLimit} live try-ons / 24h). Cached looks remain available anytime.`,
      nextCookieState: cookieState,
      remainingVisitorQuota: 0
    };
  }

  const nextCookieState: QuotaState = {
    used: cookieState.used + 1,
    windowStart: cookieState.windowStart,
    lastAt: now
  };

  return {
    allowed: true,
    nextCookieState,
    remainingVisitorQuota: Math.max(0, visitorLimit - nextCookieState.used)
  };
}

export function commitIpUsage(req: NextRequest, now: number): void {
  const ip = getClientIp(req);
  const current = getIpState(ip, now);
  ipBuckets.set(ip, {
    used: current.used + 1,
    windowStart: current.windowStart,
    lastAt: now,
    expiresAt: current.windowStart + WINDOW_MS
  });
}

export function getReserveFloor(): number {
  return getPositiveIntEnv("CLOTHSY_RESERVE_FLOOR", 0);
}

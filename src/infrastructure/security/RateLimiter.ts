import type { NextRequest } from "next/server";
import { AppError } from "./AppError";

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const bucket = buckets.get(key) ?? { hits: [] };
  const cutoff = now - windowMs;
  bucket.hits = bucket.hits.filter((timestamp) => timestamp > cutoff);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  if (buckets.size > MAX_BUCKETS) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }
  return { allowed: true, remaining: limit - bucket.hits.length, retryAfterSeconds: 0 };
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}

export function getClientIp(request: NextRequest | Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  return forwarded?.split(",")[0]?.trim() || realIp?.trim() || "local";
}

export function getClientKey(request: NextRequest | Request, action: string): string {
  return `${action}:${getClientIp(request)}`;
}

export function enforceRateLimit(
  request: NextRequest | Request,
  action: string,
  limit: number,
  windowMs: number
): void {
  const result = checkRateLimit(getClientKey(request, action), limit, windowMs);
  if (!result.allowed) {
    throw new AppError(
      429,
      "Too many requests. Please wait a moment and try again.",
      "RATE_LIMITED",
      undefined,
      result.retryAfterSeconds
    );
  }
}

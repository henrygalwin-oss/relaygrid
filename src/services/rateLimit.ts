export interface BackoffOptions {
  retries?: number;
  baseMs?: number;
  maxMs?: number;
  jitter?: boolean;
}

function isRetryableError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const record = error as Record<string, unknown>;
  const status = record["status"] ?? record["statusCode"] ?? record["code"];
  if (status === 429 || status === 503 || status === "429" || status === "503") {
    return true;
  }
  const message =
    typeof record["message"] === "string" ? record["message"] : "";
  return /\b(429|503)\b|rate.?limit|unavailable/i.test(message);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withBackoff<T>(
  fn: () => Promise<T>,
  options: BackoffOptions = {}
): Promise<T> {
  const retries = options.retries ?? 3;
  const baseMs = options.baseMs ?? 400;
  const maxMs = options.maxMs ?? 3000;
  const jitter = options.jitter ?? true;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      if (attempt === retries || !isRetryableError(error)) {
        throw error;
      }
      const rawDelay = Math.min(maxMs, baseMs * Math.pow(2, attempt));
      const delay = jitter
        ? Math.round(rawDelay * (0.75 + Math.random() * 0.5))
        : rawDelay;
      await sleep(delay);
    }
  }
  throw lastError;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

interface Bucket {
  tokens: number;
  lastRefillMs: number;
}

export interface Limiter {
  check(key: string): RateLimitResult;
  reset(): void;
}

export function createLimiter(options: { maxPerMinute: number }): Limiter {
  const capacity = Math.max(1, options.maxPerMinute);
  const refillPerMs = capacity / 60_000;
  const buckets = new Map<string, Bucket>();

  return {
    check(key: string): RateLimitResult {
      const now = Date.now();
      const existing = buckets.get(key);
      if (!existing) {
        buckets.set(key, { tokens: capacity - 1, lastRefillMs: now });
        return { allowed: true, retryAfterSec: 0 };
      }

      const elapsed = Math.max(0, now - existing.lastRefillMs);
      const refilled = Math.min(
        capacity,
        existing.tokens + elapsed * refillPerMs
      );

      if (refilled >= 1) {
        buckets.set(key, { tokens: refilled - 1, lastRefillMs: now });
        return { allowed: true, retryAfterSec: 0 };
      }

      const missingTokens = 1 - refilled;
      const waitMs = missingTokens / refillPerMs;
      buckets.set(key, { tokens: refilled, lastRefillMs: now });
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
      };
    },
    reset(): void {
      buckets.clear();
    },
  };
}

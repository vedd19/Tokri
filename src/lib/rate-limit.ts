/**
 * Small in-memory rate limiter (sliding window).
 * Good for a single server. When running several servers, swap for Redis/Upstash
 * with the same function signature.
 */
type Bucket = { hits: number[] };
const g = globalThis as unknown as { __tokriRate?: Map<string, Bucket> };
const buckets: Map<string, Bucket> = (g.__tokriRate ??= new Map<string, Bucket>());

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket);
    return false;
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  if (buckets.size > 10_000) {
    for (const [k, b] of buckets) if (!b.hits.some((t) => now - t < windowMs)) buckets.delete(k);
  }
  return true;
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "local";
}

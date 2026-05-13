import type { RateLimitsConfig } from "./compiler/roles-compiler.js";

interface Bucket {
  tokens: number;
  lastRefill: number;
}

export class RateLimiter {
  private buckets: Map<string, Bucket> = new Map();
  private defaultRpm: number;
  private defaultBurst: number;

  constructor(config?: RateLimitsConfig) {
    this.defaultRpm = config?.default?.requests_per_minute ?? 60;
    this.defaultBurst = config?.default?.burst ?? 10;
  }

  // Returns true if the request is allowed, false if rate limited.
  check(identity: string): boolean {
    const now = Date.now();
    let bucket = this.buckets.get(identity);

    if (!bucket) {
      bucket = { tokens: this.defaultBurst, lastRefill: now };
      this.buckets.set(identity, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = (now - bucket.lastRefill) / 1000; // seconds
    const refill = elapsed * (this.defaultRpm / 60);
    bucket.tokens = Math.min(this.defaultBurst, bucket.tokens + refill);
    bucket.lastRefill = now;

    if (bucket.tokens < 1) return false;
    bucket.tokens -= 1;
    return true;
  }
}

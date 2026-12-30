import { createHash } from 'crypto';

export type Call1Cached = {
  faithfulTranslation: string;
  expansionTerms: string[];
};

type Entry = { value: Call1Cached; expiresAt: number };

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 500;

/**
 * Short-TTL in-memory cache for Call #1. Keys are hashes only (no PII in key).
 * Bounded size + opportunistic expired-key sweep.
 */
export class Call1Cache {
  private readonly store = new Map<string, Entry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(
    ttlMs: number = DEFAULT_TTL_MS,
    maxEntries: number = DEFAULT_MAX_ENTRIES,
  ) {
    this.ttlMs = ttlMs;
    this.maxEntries = Math.max(1, maxEntries);
  }

  static buildKey(params: {
    userId: string;
    domain: string;
    languageCode: string;
    queryText: string;
    contextHashMaterial: string;
  }): string {
    const h = createHash('sha256');
    h.update(params.userId);
    h.update('\0');
    h.update(params.domain);
    h.update('\0');
    h.update(params.languageCode.trim().toLowerCase());
    h.update('\0');
    h.update(params.queryText.trim().toLowerCase());
    h.update('\0');
    h.update(params.contextHashMaterial);
    return h.digest('hex');
  }

  get(key: string): Call1Cached | null {
    this.sweepExpired();
    const e = this.store.get(key);
    if (!e) return null;
    if (Date.now() > e.expiresAt) {
      this.store.delete(key);
      return null;
    }
    // Refresh insertion order for LRU-ish eviction (Map preserves order)
    this.store.delete(key);
    this.store.set(key, e);
    return e.value;
  }

  set(key: string, value: Call1Cached): void {
    this.sweepExpired();
    if (this.store.has(key)) this.store.delete(key);
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value as string | undefined;
      if (oldest == null) break;
      this.store.delete(oldest);
    }
  }

  /** Visible for tests. */
  get size(): number {
    return this.store.size;
  }

  private sweepExpired(): void {
    const now = Date.now();
    for (const [k, e] of this.store) {
      if (now > e.expiresAt) this.store.delete(k);
    }
  }

  /** Redacted preview for logs — never log raw query. */
  static redactedKeyPreview(key: string): string {
    return `call1:${key.slice(0, 8)}…`;
  }
}

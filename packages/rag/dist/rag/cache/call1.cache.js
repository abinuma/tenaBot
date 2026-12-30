"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Call1Cache = void 0;
const crypto_1 = require("crypto");
const DEFAULT_TTL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 500;
class Call1Cache {
    constructor(ttlMs = DEFAULT_TTL_MS, maxEntries = DEFAULT_MAX_ENTRIES) {
        this.store = new Map();
        this.ttlMs = ttlMs;
        this.maxEntries = Math.max(1, maxEntries);
    }
    static buildKey(params) {
        const h = (0, crypto_1.createHash)('sha256');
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
    get(key) {
        this.sweepExpired();
        const e = this.store.get(key);
        if (!e)
            return null;
        if (Date.now() > e.expiresAt) {
            this.store.delete(key);
            return null;
        }
        this.store.delete(key);
        this.store.set(key, e);
        return e.value;
    }
    set(key, value) {
        this.sweepExpired();
        if (this.store.has(key))
            this.store.delete(key);
        this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
        while (this.store.size > this.maxEntries) {
            const oldest = this.store.keys().next().value;
            if (oldest == null)
                break;
            this.store.delete(oldest);
        }
    }
    get size() {
        return this.store.size;
    }
    sweepExpired() {
        const now = Date.now();
        for (const [k, e] of this.store) {
            if (now > e.expiresAt)
                this.store.delete(k);
        }
    }
    static redactedKeyPreview(key) {
        return `call1:${key.slice(0, 8)}…`;
    }
}
exports.Call1Cache = Call1Cache;
//# sourceMappingURL=call1.cache.js.map
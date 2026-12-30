export type Call1Cached = {
    faithfulTranslation: string;
    expansionTerms: string[];
};
export declare class Call1Cache {
    private readonly store;
    private readonly ttlMs;
    private readonly maxEntries;
    constructor(ttlMs?: number, maxEntries?: number);
    static buildKey(params: {
        userId: string;
        domain: string;
        languageCode: string;
        queryText: string;
        contextHashMaterial: string;
    }): string;
    get(key: string): Call1Cached | null;
    set(key: string, value: Call1Cached): void;
    get size(): number;
    private sweepExpired;
    static redactedKeyPreview(key: string): string;
}

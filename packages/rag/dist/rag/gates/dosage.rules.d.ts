export declare const INCIDENTAL_QUANTITY_RE: RegExp;
export declare function stripNonDosageIdioms(text: string): string;
export declare function hasDosageIntent(text: string | null | undefined): boolean;
export declare function anyDosageIntent(texts: Array<string | null | undefined>): boolean;
export declare function hasIncidentalQuantity(text: string | null | undefined): boolean;
export declare function extractQuantityTokens(text: string): string[];
export declare function redactUngroundedQuantities(answer: string, chunkText: string): string;
export declare function redactIncidentalQuantities(answer: string): string;

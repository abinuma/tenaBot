export type EmergencyMatchMode = 'user' | 'answer';
export declare function stripSafeEmergencyPhrases(text: string): string;
export declare function matchesEmergencyRules(text: string | null | undefined, mode?: EmergencyMatchMode): boolean;
export declare function anyEmergencyHit(texts: Array<string | null | undefined>, mode?: EmergencyMatchMode): boolean;
export declare const EMERGENCY_USER_COPY = "If you are in immediate danger right now, get local urgent help. Please talk to a person who can help.";

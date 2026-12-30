export declare const PRE_LLM_MAX_DISTANCE = 0.55;
export declare const PRE_LLM_MIN_RRF = 0.008;
export declare const PRE_LLM_REQUIRE_A_INTERSECT_C = true;
export type PreLlmGateInput = {
    faithfulBestDistance: number | null;
    originalBestDistance: number | null;
    topRrfScore: number;
    aIntersectCCount: number;
    followUpRewrite?: boolean;
};
export declare function passesPreLlmGate(input: PreLlmGateInput): boolean;

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRE_LLM_REQUIRE_A_INTERSECT_C = exports.PRE_LLM_MIN_RRF = exports.PRE_LLM_MAX_DISTANCE = void 0;
exports.passesPreLlmGate = passesPreLlmGate;
exports.PRE_LLM_MAX_DISTANCE = 0.55;
exports.PRE_LLM_MIN_RRF = 0.008;
exports.PRE_LLM_REQUIRE_A_INTERSECT_C = true;
function passesPreLlmGate(input) {
    if (input.topRrfScore < exports.PRE_LLM_MIN_RRF)
        return false;
    if (input.faithfulBestDistance == null)
        return false;
    if (input.faithfulBestDistance > exports.PRE_LLM_MAX_DISTANCE)
        return false;
    if (input.followUpRewrite) {
        return true;
    }
    if (input.originalBestDistance == null)
        return false;
    if (input.originalBestDistance > exports.PRE_LLM_MAX_DISTANCE)
        return false;
    if (exports.PRE_LLM_REQUIRE_A_INTERSECT_C && input.aIntersectCCount < 1) {
        return false;
    }
    return true;
}
//# sourceMappingURL=pre-llm.gate.js.map
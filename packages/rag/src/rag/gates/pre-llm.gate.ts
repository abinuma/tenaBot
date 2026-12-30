/**
 * Pre-LLM confidence gate on faithful + original scores (+ A∩C overlap).
 * Expansion terms are never used for confidence.
 *
 * Follow-ups: Call1 already produced a standalone faithful rewrite; raw query
 * ("thanks", "tell me more") is a weak Leg C signal — gate on faithful + RRF only.
 *
 * Thresholds calibrated in eval/THRESHOLDS.md — keep fail-closed defaults.
 */
export const PRE_LLM_MAX_DISTANCE = 0.55;
export const PRE_LLM_MIN_RRF = 0.008;
export const PRE_LLM_REQUIRE_A_INTERSECT_C = true;

export type PreLlmGateInput = {
  /** Best (lowest) cosine distance from Leg A (faithful). */
  faithfulBestDistance: number | null;
  /** Best (lowest) cosine distance from Leg C (original). */
  originalBestDistance: number | null;
  /** Top RRF score among fused results. */
  topRrfScore: number;
  /** Chunk ids in both Leg A and Leg C top sets. */
  aIntersectCCount: number;
  /**
   * True when Leg C was not a meaningful signal: Call1 follow-up rewrite,
   * non-EN raw script, or faithful === original (identical Leg C skipped).
   * Gate then uses faithful distance + fused RRF only (no Leg C / A∩C).
   */
  followUpRewrite?: boolean;
};

export function passesPreLlmGate(input: PreLlmGateInput): boolean {
  if (input.topRrfScore < PRE_LLM_MIN_RRF) return false;
  if (input.faithfulBestDistance == null) return false;
  if (input.faithfulBestDistance > PRE_LLM_MAX_DISTANCE) return false;

  if (input.followUpRewrite) {
    // Faithful + fused RRF only — fail closed if faithful retrieval is weak
    return true;
  }

  if (input.originalBestDistance == null) return false;
  if (input.originalBestDistance > PRE_LLM_MAX_DISTANCE) return false;
  if (PRE_LLM_REQUIRE_A_INTERSECT_C && input.aIntersectCCount < 1) {
    return false;
  }
  return true;
}

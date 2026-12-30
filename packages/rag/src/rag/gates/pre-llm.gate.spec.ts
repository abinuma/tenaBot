import { passesPreLlmGate } from './pre-llm.gate';

describe('passesPreLlmGate', () => {
  it('passes strong A∩C agreement', () => {
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.2,
        originalBestDistance: 0.25,
        topRrfScore: 0.02,
        aIntersectCCount: 2,
      }),
    ).toBe(true);
  });

  it('fails weak distance or no intersection (standalone ask)', () => {
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.9,
        originalBestDistance: 0.2,
        topRrfScore: 0.02,
        aIntersectCCount: 1,
      }),
    ).toBe(false);
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.2,
        originalBestDistance: 0.2,
        topRrfScore: 0.02,
        aIntersectCCount: 0,
      }),
    ).toBe(false);
  });

  it('follow-up rewrite: faithful + RRF only (ignores weak Leg C / A∩C)', () => {
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.2,
        originalBestDistance: 0.9,
        topRrfScore: 0.02,
        aIntersectCCount: 0,
        followUpRewrite: true,
      }),
    ).toBe(true);
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.8,
        originalBestDistance: null,
        topRrfScore: 0.02,
        aIntersectCCount: 0,
        followUpRewrite: true,
      }),
    ).toBe(false);
  });
});

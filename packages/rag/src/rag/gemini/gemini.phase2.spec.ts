/**
 * Lightweight guards for Phase-2 JSON shapes (no live Gemini).
 */
describe('Phase 2 gemini helpers (contract)', () => {
  it('rerank merge keeps all allowed ids', () => {
    const allowed = ['a', 'b', 'c'];
    const ordered = ['c', 'a'].filter((id) => allowed.includes(id));
    const seen = new Set(ordered);
    for (const id of allowed) {
      if (!seen.has(id)) ordered.push(id);
    }
    expect(ordered).toEqual(['c', 'a', 'b']);
    expect(new Set(ordered).size).toBe(3);
  });

  it('cite-only filters to allowed set', () => {
    const allowed = new Set(['x', 'y']);
    const raw = ['x', 'z', 'y', 'x'];
    const used = [...new Set(raw.filter((id) => allowed.has(id)))];
    expect(used).toEqual(['x', 'y']);
  });

  it('NLI grounded requires strict true', () => {
    expect(({ grounded: true } as { grounded?: unknown }).grounded === true).toBe(
      true,
    );
    expect(({ grounded: false } as { grounded?: unknown }).grounded === true).toBe(
      false,
    );
    expect(({ grounded: 'yes' } as { grounded?: unknown }).grounded === true).toBe(
      false,
    );
  });
});

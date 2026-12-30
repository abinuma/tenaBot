/** Nest validates used_chunk_ids ⊆ retrieved ids */
function filterUsed(used: string[], allowed: Set<string>): string[] {
  return used.filter((id) => allowed.has(id));
}

describe('citation subset', () => {
  it('drops invented chunk ids', () => {
    const allowed = new Set(['a', 'b']);
    expect(filterUsed(['a', 'x', 'b'], allowed)).toEqual(['a', 'b']);
    expect(filterUsed(['x'], allowed)).toEqual([]);
  });
});

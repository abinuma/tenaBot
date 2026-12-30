/**
 * Map user Religion.type → corpus tradition filter.
 * Corpus traditions: catholic | muslim | protestant.
 * Fail closed (null) when unmappable — caller must refuse religion-domain asks.
 */
export type RagTradition = 'catholic' | 'muslim' | 'protestant';

const MAP: Record<string, RagTradition> = {
  catholic: 'catholic',
  muslim: 'muslim',
  islam: 'muslim',
  protestant: 'protestant',
  adventist: 'protestant',
  orthodox: 'protestant',
};

export function mapUserReligionToTradition(
  religionType: string | null | undefined,
): RagTradition | null {
  if (!religionType) return null;
  const key = religionType.trim().toLowerCase();
  return MAP[key] ?? null;
}

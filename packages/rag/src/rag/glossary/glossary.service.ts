import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  appendGlossaryTerms,
  type GlossaryEntry,
} from './glossary.append';

@Injectable()
export class GlossaryService {
  constructor(private readonly prisma: PrismaService) {}

  async buildRetrievalQuery(
    domain: string,
    faithfulEn: string,
    expansionTerms: string[] = [],
  ): Promise<{ retrievalQuery: string; appended: string[] }> {
    const rows = await this.prisma.ragGlossaryTerm.findMany({
      where: { domain },
      select: { canonicalEn: true, synonymsEn: true },
    });
    const entries: GlossaryEntry[] = rows.map((r) => ({
      canonicalEn: r.canonicalEn,
      synonymsEn: r.synonymsEn ?? [],
    }));
    const { retrievalQuery, appended } = appendGlossaryTerms(
      faithfulEn,
      entries,
    );
    const expansion = expansionTerms
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
    const withExpansion =
      expansion.length > 0
        ? `${retrievalQuery} ${expansion.join(' ')}`.trim()
        : retrievalQuery;
    return { retrievalQuery: withExpansion, appended };
  }
}

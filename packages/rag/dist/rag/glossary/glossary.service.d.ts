import { PrismaService } from '../../prisma/prisma.service';
export declare class GlossaryService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    buildRetrievalQuery(domain: string, faithfulEn: string, expansionTerms?: string[]): Promise<{
        retrievalQuery: string;
        appended: string[];
    }>;
}

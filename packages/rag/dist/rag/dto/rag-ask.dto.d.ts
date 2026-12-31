export declare class RagPriorTurnDto {
    role: 'user' | 'assistant';
    text: string;
}
export declare class RagAskRequestDto {
    query: string;
    languageCode: string;
    languageName?: string;
    domain: 'auto' | 'clinical' | 'religion';
    religionType?: string;
    tradition?: 'catholic' | 'muslim' | 'protestant';
    priorTurns?: RagPriorTurnDto[];
}
export declare class RagCitationDto {
    chunkId: string;
    documentId: string;
    title: string;
    section?: string | null;
    page?: number | null;
    sourceFile?: string | null;
    version?: number;
}
export declare class RagAskResponseDto {
    status: 'ok' | 'refuse' | 'emergency';
    answer?: string;
    citations?: RagCitationDto[];
    escalate?: boolean;
    refuseKind?: string;
}

import { RagAskRequestDto, RagAskResponseDto } from './dto/rag-ask.dto';
import { RagService } from './rag.service';
type HostRequest = {
    user?: {
        id?: string;
        sub?: string;
    };
    ip?: string;
    socket?: {
        remoteAddress?: string;
    };
};
export declare class RagController {
    private readonly ragService;
    constructor(ragService: RagService);
    ask(dto: RagAskRequestDto, subjectHeader: string | undefined, req: HostRequest): Promise<RagAskResponseDto>;
}
export {};

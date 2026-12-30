import { Body, Controller, Headers, Post, Req, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RagAskRequestDto, RagAskResponseDto } from './dto/rag-ask.dto';
import { RagThrottlerGuard } from './guards/rag-throttler.guard';
import { RagService } from './rag.service';

type HostRequest = {
  user?: { id?: string; sub?: string };
  ip?: string;
  socket?: { remoteAddress?: string };
};

@ApiTags('RAG')
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('ask')
  @UseGuards(RagThrottlerGuard)
  @ApiHeader({
    name: 'x-rag-subject-id',
    required: false,
    description: 'Stable caller id from the host auth system. Used for throttle and sticky safety.',
  })
  @ApiOperation({
    summary: 'Ask RAG',
    description:
      'Hybrid retrieval + Gemini grounded answer. Host app should wrap this route with its own auth. Disabled unless RAG_ASK_ENABLED=true. Unsupported langs wal|hdy|ktb|sid return 403.',
  })
  @ApiResponse({ status: 200, type: RagAskResponseDto })
  @ApiResponse({ status: 403, description: 'Unsupported language' })
  @ApiResponse({ status: 503, description: 'RAG_ASK_ENABLED off' })
  async ask(
    @Body() dto: RagAskRequestDto,
    @Headers('x-rag-subject-id') subjectHeader: string | undefined,
    @Req() req: HostRequest,
  ): Promise<RagAskResponseDto> {
    const subjectId = resolveSubjectId(subjectHeader, req);
    return this.ragService.ask(subjectId, dto);
  }
}

function resolveSubjectId(header: string | undefined, req: HostRequest): string {
  const fromHeader = header?.trim();
  if (fromHeader) return fromHeader;
  const fromUser = req.user?.id ?? req.user?.sub;
  if (typeof fromUser === 'string' && fromUser.trim()) return fromUser.trim();
  const ip = req.ip ?? req.socket?.remoteAddress ?? 'anonymous';
  return `ip:${ip}`;
}

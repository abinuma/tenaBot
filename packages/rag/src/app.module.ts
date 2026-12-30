import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { RagModule } from './rag/rag.module';

@Controller()
class HealthController {
  @Get('health')
  health() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.RAG_ASK_THROTTLE_TTL_MS || 60_000),
        limit: Number(process.env.RAG_ASK_THROTTLE_LIMIT || 20),
      },
    ]),
    RagModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

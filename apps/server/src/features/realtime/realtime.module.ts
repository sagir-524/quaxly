import { Module } from '@nestjs/common';
import { AuthModule } from '../auth';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';

/**
 * Realtime push over Socket.IO (gateway + `RealtimeService`). Needs the
 * `RedisIoAdapter` from core/realtime, installed in main.ts.
 */
@Module({
  imports: [AuthModule],
  providers: [RealtimeGateway, RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}

import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AppConfigService } from '../config';

/** Shared BullMQ connection (Redis). Modules register their own queues with `BullModule.registerQueue()`. */
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        connection: { url: config.get('REDIS_URL') },
      }),
    }),
  ],
})
export class QueueModule {}

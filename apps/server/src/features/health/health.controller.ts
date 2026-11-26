import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import Redis from 'ioredis';
import { ZodResponse } from 'nestjs-zod';
import { Public } from '../auth/public.decorator';
import { Database, InjectDb } from '../../core/database';
import { InjectRedis } from '../../core/redis';
import { HealthDto } from './health.dto';

@Public()
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectDb() private readonly db: Database,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  @Get()
  @ZodResponse({
    type: HealthDto,
    description: 'Service, database and Redis are up',
  })
  async check() {
    const [db, redis] = await Promise.all([
      this.db.execute(sql`select 1`).then(
        () => 'up' as const,
        () => 'down' as const,
      ),
      this.redis.ping().then(
        () => 'up' as const,
        () => 'down' as const,
      ),
    ]);
    if (db === 'down' || redis === 'down') {
      throw new ServiceUnavailableException({ status: 'error', db, redis });
    }
    return { status: 'ok' as const, db, redis };
  }
}

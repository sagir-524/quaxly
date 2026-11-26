import { Inject } from '@nestjs/common';
import { REDIS } from './redis.constants';

/** Injects the shared ioredis client: `constructor(@InjectRedis() private readonly redis: Redis) {}` */
export const InjectRedis = () => Inject(REDIS);

import { Inject } from '@nestjs/common';
import { DRIZZLE } from './database.constants';

/** Injects the Drizzle client: `constructor(@InjectDb() private readonly db: Database) {}` */
export const InjectDb = () => Inject(DRIZZLE);

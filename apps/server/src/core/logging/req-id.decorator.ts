import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** The current request's ID (see LoggingModule), e.g. to pass into background jobs. */
export const ReqId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): string | undefined => {
    const id = ctx.switchToHttp().getRequest<Request>().id;
    return id === undefined ? undefined : String(id);
  },
);

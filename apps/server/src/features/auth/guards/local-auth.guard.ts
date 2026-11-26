import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { loginRequestSchema } from '@quaxly/shared';
import { LOCAL_STRATEGY } from '../auth.types';

/**
 * Runs the `local` strategy for POST /auth/login. Guards run before pipes, so the body
 * is validated (and the email normalized) here, giving the usual 400 for a bad body.
 * The authenticated user row ends up on `req.loginUser`.
 */
@Injectable()
export class LocalAuthGuard extends AuthGuard(LOCAL_STRATEGY) {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request>();
    const parsed = loginRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new ZodValidationException(parsed.error);
    req.body = parsed.data;
    return (await super.canActivate(ctx)) as boolean;
  }

  override getAuthenticateOptions() {
    return { property: 'loginUser' };
  }
}

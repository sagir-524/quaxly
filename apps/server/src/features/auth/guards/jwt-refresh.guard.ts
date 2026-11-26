import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import { AuthCookiesService } from '../auth-cookies.service';
import { JWT_REFRESH_STRATEGY } from '../auth.types';

/**
 * Runs the `jwt-refresh` strategy; the verified payload ends up on `req.refreshSession`.
 * On failure the (useless) auth cookies are cleared.
 */
@Injectable()
export class JwtRefreshGuard extends AuthGuard(JWT_REFRESH_STRATEGY) {
  constructor(private readonly cookies: AuthCookiesService) {
    super();
  }

  override getAuthenticateOptions() {
    return { property: 'refreshSession' };
  }

  override handleRequest<T>(
    err: unknown,
    payload: T,
    _info: unknown,
    ctx: ExecutionContext,
  ): T {
    if (err || !payload) {
      this.cookies.clear(ctx.switchToHttp().getResponse<Response>());
      throw err instanceof Error ? err : new UnauthorizedException();
    }
    return payload;
  }
}

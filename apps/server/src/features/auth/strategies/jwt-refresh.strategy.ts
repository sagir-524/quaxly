import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../core/config';
import {
  JWT_REFRESH_STRATEGY,
  REFRESH_COOKIE,
  type RefreshTokenPayload,
} from '../auth.types';

/**
 * Verifies the refresh-token cookie's signature and expiry only. Whether the token is
 * still the session's current one (single use) is decided by TokenService.rotate().
 */
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  JWT_REFRESH_STRATEGY,
) {
  constructor(config: AppConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => req.cookies?.[REFRESH_COOKIE] ?? null,
      ]),
      secretOrKey: config.get('JWT_REFRESH_SECRET'),
      algorithms: ['HS256'],
    });
  }

  validate(payload: RefreshTokenPayload): RefreshTokenPayload | false {
    return payload.typ === 'refresh' ? payload : false;
  }
}

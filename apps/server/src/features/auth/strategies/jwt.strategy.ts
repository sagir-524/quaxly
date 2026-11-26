import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfigService } from '../../../core/config';
import {
  ACCESS_COOKIE,
  type AccessTokenPayload,
  type AuthUser,
  JWT_STRATEGY,
} from '../auth.types';

/** Stateless access-token check (http-only cookie). Used by the global JwtAuthGuard. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, JWT_STRATEGY) {
  constructor(config: AppConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => req.cookies?.[ACCESS_COOKIE] ?? null,
      ]),
      secretOrKey: config.get('JWT_ACCESS_SECRET'),
      algorithms: ['HS256'],
    });
  }

  validate(payload: AccessTokenPayload): AuthUser | false {
    if (payload.typ !== 'access') return false;
    return { id: payload.sub, isSuperadmin: payload.sa };
  }
}

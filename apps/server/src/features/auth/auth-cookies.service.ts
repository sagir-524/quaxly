import { Injectable } from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { AppConfigService } from '../../core/config';
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_PATH,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
} from './auth.types';
import type { TokenPair } from './token.service';

/** Writes/clears the http-only auth cookies. */
@Injectable()
export class AuthCookiesService {
  constructor(private readonly config: AppConfigService) {}

  set(res: Response, tokens: TokenPair): void {
    res.cookie(ACCESS_COOKIE, tokens.accessToken, {
      ...this.base(ACCESS_COOKIE_PATH),
      maxAge: this.config.get('JWT_ACCESS_TTL_SECONDS') * 1000,
    });
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...this.base(REFRESH_COOKIE_PATH),
      maxAge: this.config.get('JWT_REFRESH_TTL_SECONDS') * 1000,
    });
  }

  clear(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, this.base(ACCESS_COOKIE_PATH));
    res.clearCookie(REFRESH_COOKIE, this.base(REFRESH_COOKIE_PATH));
  }

  private base(path: string): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.cookieSecure,
      sameSite: 'strict',
      path,
      domain: this.config.get('COOKIE_DOMAIN'),
    };
  }
}

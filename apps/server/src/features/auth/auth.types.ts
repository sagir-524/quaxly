import type { User as UserRow } from '../../core/database/schema';

/** The identity behind a request, from the access token. */
export interface AuthUser {
  id: string;
  isSuperadmin: boolean;
}

export interface AccessTokenPayload {
  sub: string;
  sa: boolean;
  typ: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  /** Unique id of this refresh token. */
  jti: string;
  /** Session (token family) id, fixed for the lifetime of a login. */
  fid: string;
  typ: 'refresh';
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    /** `req.user`, set by the global JWT guard (Passport's `jwt` strategy). */
    // eslint-disable-next-line @typescript-eslint/no-empty-interface, @typescript-eslint/no-empty-object-type
    interface User extends AuthUser {}

    interface Request {
      /** Set by LocalAuthGuard (Passport `local` strategy) on login. */
      loginUser?: UserRow;
      /** Set by JwtRefreshGuard (Passport `jwt-refresh` strategy): the verified refresh token. */
      refreshSession?: RefreshTokenPayload;
    }
  }
}

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
/** The access cookie goes to every API route; the refresh cookie only to /api/auth/*. */
export const ACCESS_COOKIE_PATH = '/api';
export const REFRESH_COOKIE_PATH = '/api/auth';

/** Passport strategy names. */
export const LOCAL_STRATEGY = 'local';
export const JWT_STRATEGY = 'jwt';
export const JWT_REFRESH_STRATEGY = 'jwt-refresh';

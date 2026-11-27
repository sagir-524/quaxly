import { randomUUID } from 'node:crypto';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import Redis from 'ioredis';
import { AppConfigService } from '../../core/config';
import { InjectRedis } from '../../core/redis';
import type {
  AccessTokenPayload,
  AuthUser,
  RefreshTokenPayload,
} from './auth.types';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * Atomic compare-and-swap of a session's current refresh-token id.
 *  1  → `jti` was current; rotated to the new id.
 *  0  → no such session (logged out, expired or already revoked).
 * -1  → `jti` was already used (replay): the session is deleted.
 */
const ROTATE_SCRIPT = `
local current = redis.call('GET', KEYS[1])
if not current then return 0 end
if current ~= ARGV[1] then
  redis.call('DEL', KEYS[1])
  return -1
end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
return 1
`;

/**
 * Issues access/refresh JWTs and keeps refresh tokens single-use. (Verifying tokens on
 * requests is done by the Passport `jwt` / `jwt-refresh` strategies.)
 *
 * Each login starts a session ("token family"). Redis stores only the id of the session's
 * *current* refresh token, with a TTL equal to the refresh lifetime, so expired sessions
 * disappear by themselves. Using a refresh token rotates it; presenting one that was
 * already rotated means it leaked, so the whole session is revoked.
 *
 * Keys:
 *   auth:session:{fid}           → current refresh jti   (TTL = refresh lifetime)
 *   auth:user-sessions:{userId}  → set of fids          (for "log out everywhere")
 */
@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  private get refreshTtlSeconds(): number {
    return this.config.get('JWT_REFRESH_TTL_SECONDS');
  }

  /**
   * Verifies an access token outside of an HTTP request (e.g. a WebSocket handshake),
   * with the same rules as the `jwt` Passport strategy. Returns null when invalid.
   */
  async verifyAccessToken(
    token: string | undefined,
  ): Promise<(AuthUser & { expiresAt: Date }) | null> {
    if (!token) return null;
    try {
      const payload = await this.jwt.verifyAsync<
        AccessTokenPayload & { exp: number }
      >(token, {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        algorithms: ['HS256'],
      });
      if (payload.typ !== 'access') return null;
      return {
        id: payload.sub,
        isSuperadmin: payload.sa,
        expiresAt: new Date(payload.exp * 1000),
      };
    } catch {
      return null;
    }
  }

  /** Starts a new session for a freshly authenticated user. */
  async issueSession(user: AuthUser): Promise<TokenPair> {
    const fid = randomUUID();
    const jti = randomUUID();
    await this.redis
      .multi()
      .set(sessionKey(fid), jti, 'EX', this.refreshTtlSeconds)
      .sadd(userSessionsKey(user.id), fid)
      .expire(userSessionsKey(user.id), this.refreshTtlSeconds)
      .exec();
    return this.signPair(user, fid, jti);
  }

  /**
   * Replaces a (signature-verified) refresh token with a new pair in the same session.
   * `loadUser` re-reads the user so deactivated accounts can't refresh.
   */
  async rotate<U extends AuthUser>(
    payload: RefreshTokenPayload,
    loadUser: (id: string) => Promise<U | null>,
  ): Promise<{ user: U; tokens: TokenPair }> {
    const nextJti = randomUUID();
    const result = (await this.redis.eval(
      ROTATE_SCRIPT,
      1,
      sessionKey(payload.fid),
      payload.jti,
      nextJti,
      this.refreshTtlSeconds,
    )) as number;

    if (result === -1) {
      this.logger.warn(
        { userId: payload.sub, sessionId: payload.fid },
        'Refresh token reuse detected — session revoked',
      );
      await this.redis.srem(userSessionsKey(payload.sub), payload.fid);
    }
    if (result !== 1) throw new UnauthorizedException();

    const user = await loadUser(payload.sub);
    if (!user) {
      await this.revokeSession(payload.sub, payload.fid);
      throw new UnauthorizedException();
    }

    await this.redis.expire(userSessionsKey(user.id), this.refreshTtlSeconds);
    return { user, tokens: await this.signPair(user, payload.fid, nextJti) };
  }

  /**
   * Ends the session a refresh token belongs to. Lenient on purpose (expired or invalid
   * tokens are ignored) so logout always succeeds.
   */
  async revoke(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    try {
      const payload = await this.jwt.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        {
          secret: this.config.get('JWT_REFRESH_SECRET'),
          algorithms: ['HS256'],
          ignoreExpiration: true,
        },
      );
      if (payload.typ === 'refresh') {
        await this.revokeSession(payload.sub, payload.fid);
      }
    } catch {
      // invalid token: nothing to revoke
    }
  }

  /** Ends every session of a user (e.g. after deactivation or a password change). */
  async revokeAll(userId: string): Promise<void> {
    const fids = await this.redis.smembers(userSessionsKey(userId));
    await this.redis.del(...fids.map(sessionKey), userSessionsKey(userId));
  }

  private async revokeSession(userId: string, fid: string): Promise<void> {
    await this.redis
      .multi()
      .del(sessionKey(fid))
      .srem(userSessionsKey(userId), fid)
      .exec();
  }

  private async signPair(
    user: AuthUser,
    fid: string,
    jti: string,
  ): Promise<TokenPair> {
    const access: AccessTokenPayload = {
      sub: user.id,
      sa: user.isSuperadmin,
      typ: 'access',
    };
    const refresh: RefreshTokenPayload = {
      sub: user.id,
      jti,
      fid,
      typ: 'refresh',
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(access, {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        expiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS'),
      }),
      this.jwt.signAsync(refresh, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.refreshTtlSeconds,
      }),
    ]);
    return { accessToken, refreshToken };
  }
}

const sessionKey = (fid: string) => `auth:session:${fid}`;
const userSessionsKey = (userId: string) => `auth:user-sessions:${userId}`;

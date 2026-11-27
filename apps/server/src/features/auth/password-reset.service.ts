import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import Redis from 'ioredis';
import { AppConfigService } from '../../core/config';
import { generateToken, hashPassword, hashToken } from '../../core/crypto';
import { Database, InjectDb } from '../../core/database';
import { User, users } from '../../core/database/schema';
import { MailService } from '../../core/mail';
import { InjectRedis } from '../../core/redis';
import { PasswordResetMail } from './password-reset.mail';
import { TokenService } from './token.service';

const INVALID_RESET_LINK = 'This reset link is invalid or has expired';
/** At most one reset email per user per this many seconds. */
const COOLDOWN_SECONDS = 60;

/**
 * Self-service password reset. Tokens live only in Redis (by hash) and expire by TTL.
 *
 * Keys:
 *   auth:password-reset:{tokenHash}        → userId            (TTL = reset lifetime)
 *   auth:password-reset-user:{userId}      → current tokenHash (same TTL; a new request
 *                                                               invalidates the old link)
 *   auth:password-reset-cooldown:{userId}  → "1"               (TTL = COOLDOWN_SECONDS)
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly config: AppConfigService,
    private readonly mail: MailService,
    private readonly tokens: TokenService,
  ) {}

  private get ttlMinutes(): number {
    return this.config.get('PASSWORD_RESET_TTL_MINUTES');
  }

  /**
   * Emails a reset link if the address belongs to an active user. Always resolves the
   * same way, so callers can't learn which emails have accounts.
   */
  async request(email: string, reqId?: string): Promise<void> {
    const user = await this.db.query.users.findFirst({
      where: sql`lower(${users.email}) = ${email.toLowerCase()}`,
    });
    if (!user || user.deactivatedAt) return;

    const cooling = await this.redis.set(
      cooldownKey(user.id),
      '1',
      'EX',
      COOLDOWN_SECONDS,
      'NX',
    );
    if (cooling === null) {
      this.logger.log({ userId: user.id }, 'Password reset throttled');
      return;
    }

    const { token, tokenHash } = generateToken();
    const ttlSeconds = this.ttlMinutes * 60;
    const previous = await this.redis.get(userKey(user.id));
    const tx = this.redis.multi();
    if (previous) tx.del(tokenKey(previous));
    await tx
      .set(tokenKey(tokenHash), user.id, 'EX', ttlSeconds)
      .set(userKey(user.id), tokenHash, 'EX', ttlSeconds)
      .exec();

    const resetUrl = new URL('/reset-password', this.config.get('APP_URL'));
    resetUrl.searchParams.set('token', token);
    await this.mail.enqueue(
      PasswordResetMail,
      user.email,
      {
        name: user.name,
        resetUrl: resetUrl.toString(),
        ttlMinutes: this.ttlMinutes,
      },
      { reqId },
    );
    this.logger.log({ userId: user.id }, 'Password reset requested');
  }

  /** Checks a reset link without using it up (for the reset page). */
  async verify(token: string): Promise<void> {
    const userId = await this.redis.get(tokenKey(hashToken(token)));
    if (!userId || !(await this.findActiveUser(userId))) {
      throw new NotFoundException(INVALID_RESET_LINK);
    }
  }

  /** Sets the new password, consumes the link and signs the user out everywhere. */
  async reset(token: string, password: string): Promise<void> {
    const tokenHash = hashToken(token);
    // GETDEL: the link works once, even with concurrent requests.
    const userId = await this.redis.getdel(tokenKey(tokenHash));
    const user = userId ? await this.findActiveUser(userId) : null;
    if (!user) throw new NotFoundException(INVALID_RESET_LINK);

    await this.db
      .update(users)
      .set({ passwordHash: await hashPassword(password) })
      .where(eq(users.id, user.id));
    await this.redis.del(userKey(user.id));
    await this.tokens.revokeAll(user.id);
    this.logger.log({ userId: user.id }, 'Password reset completed');
  }

  private async findActiveUser(id: string): Promise<User | null> {
    const user = await this.db.query.users.findFirst({
      where: eq(users.id, id),
    });
    return user && !user.deactivatedAt ? user : null;
  }
}

const tokenKey = (tokenHash: string) => `auth:password-reset:${tokenHash}`;
const userKey = (userId: string) => `auth:password-reset-user:${userId}`;
const cooldownKey = (userId: string) =>
  `auth:password-reset-cooldown:${userId}`;

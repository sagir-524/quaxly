import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '../../core/crypto';
import { Database, InjectDb } from '../../core/database';
import { User, users } from '../../core/database/schema';
import type { RefreshTokenPayload } from './auth.types';
import { TokenPair, TokenService } from './token.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Verified against when the email is unknown, so response time doesn't reveal which emails exist. */
  private dummyHash?: Promise<string>;

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly tokens: TokenService,
  ) {}

  /** Used by the Passport `local` strategy. */
  async validateCredentials(email: string, password: string): Promise<User> {
    const user = await this.db.query.users.findFirst({
      where: sql`lower(${users.email}) = ${email.toLowerCase()}`,
    });

    this.dummyHash ??= hashPassword('dummy-password-for-timing');
    const ok = await verifyPassword(
      user?.passwordHash ?? (await this.dummyHash),
      password,
    );
    if (!user || !ok || user.deactivatedAt) {
      this.logger.warn({ email }, 'Failed login attempt');
      throw new UnauthorizedException('Invalid email or password');
    }
    return user;
  }

  /** Starts a session for an authenticated user (login, accepted invitation). */
  async startSession(user: User): Promise<TokenPair> {
    await this.db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));
    return this.tokens.issueSession(user);
  }

  refresh(payload: RefreshTokenPayload) {
    return this.tokens.rotate(payload, (id) => this.findActiveUser(id));
  }

  logout(refreshToken: string | undefined): Promise<void> {
    return this.tokens.revoke(refreshToken);
  }

  async findActiveUser(id: string): Promise<User | null> {
    const user = await this.db.query.users.findFirst({
      where: eq(users.id, id),
    });
    return user && !user.deactivatedAt ? user : null;
  }
}

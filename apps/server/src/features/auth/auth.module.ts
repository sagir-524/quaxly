import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { MailModule } from '../../core/mail';
import { AuthzModule, PermissionsGuard } from '../authz';
import { AuthCookiesService } from './auth-cookies.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { PasswordResetMail } from './password-reset.mail';
import { PasswordResetService } from './password-reset.service';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';
import { TokenService } from './token.service';

/**
 * Passport-based auth. Strategies: `local` (email + password), `jwt` (access-token cookie,
 * applied globally) and `jwt-refresh` (refresh-token cookie). Add new login methods
 * (OAuth, OIDC, SAML, API keys…) as further strategies that end in `AuthService.startSession()`.
 */
@Module({
  imports: [
    PassportModule.register({ session: false }),
    // Secrets are passed per call (separate access/refresh secrets).
    JwtModule.register({}),
    MailModule.forFeature([PasswordResetMail]),
    AuthzModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthCookiesService,
    TokenService,
    PasswordResetService,
    LocalStrategy,
    JwtStrategy,
    JwtRefreshStrategy,
    LocalAuthGuard,
    JwtRefreshGuard,
    // Order matters: authenticate first (sets req.user), then check permissions.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useExisting: PermissionsGuard },
  ],
  exports: [AuthService, AuthCookiesService, TokenService],
})
export class AuthModule {}

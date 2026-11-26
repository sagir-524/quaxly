import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ZodResponse } from 'nestjs-zod';
import { AuthCookiesService } from './auth-cookies.service';
import { LoginDto, toUserDto, UserDto } from './auth.dto';
import { AuthService } from './auth.service';
import { type AuthUser, REFRESH_COOKIE } from './auth.types';
import { CurrentUser } from './current-user.decorator';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { Public } from './public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: AuthCookiesService,
  ) {}

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiBody({ type: LoginDto })
  @ZodResponse({
    type: UserDto,
    description: 'Logged in; sets the access_token and refresh_token cookies',
  })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  async login(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = req.loginUser;
    if (!user) throw new UnauthorizedException();
    this.cookies.set(res, await this.auth.startSession(user));
    return toUserDto(user);
  }

  @Public()
  @UseGuards(JwtRefreshGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({
    type: UserDto,
    description:
      'Rotates the refresh token (single use) and issues a new access token',
  })
  @ApiUnauthorizedResponse({
    description:
      'Missing, expired, revoked or reused refresh token; reuse also revokes the session',
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = req.refreshSession;
    if (!session) throw new UnauthorizedException();
    try {
      const { user, tokens } = await this.auth.refresh(session);
      this.cookies.set(res, tokens);
      return toUserDto(user);
    } catch (err) {
      this.cookies.clear(res);
      throw err;
    }
  }

  /** Public and lenient so it also works after the access/refresh token has expired. */
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Session revoked and auth cookies cleared',
  })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    this.cookies.clear(res);
  }

  @Get('me')
  @ApiCookieAuth()
  @ZodResponse({ type: UserDto })
  @ApiUnauthorizedResponse()
  async me(@CurrentUser() current: AuthUser) {
    const user = await this.auth.findActiveUser(current.id);
    if (!user) throw new UnauthorizedException();
    return toUserDto(user);
  }
}

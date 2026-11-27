import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ZodResponse } from 'nestjs-zod';
import {
  type AuthUser,
  AuthCookiesService,
  AuthService,
  CurrentUser,
  Public,
  toUserDto,
  UserDto,
} from '../auth';
import { ReqId } from '../../core/logging';
import { PermissionService, RequirePermission } from '../authz';
import {
  AcceptInvitationDto,
  CreateInvitationDto,
  DeclineInvitationDto,
  InvitationDto,
  InvitationListDto,
  InvitationPreviewDto,
  ListInvitationsQueryDto,
  VerifyInvitationDto,
} from './invitations.dto';
import { InvitationsService } from './invitations.service';

@ApiTags('invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(
    private readonly invitations: InvitationsService,
    private readonly auth: AuthService,
    private readonly cookies: AuthCookiesService,
    private readonly permissions: PermissionService,
  ) {}

  @Post()
  @ApiCookieAuth()
  @RequirePermission('invitations.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: InvitationDto,
    description:
      'Invitation created and email queued. Supersedes any open invitation for the same email.',
  })
  @ApiConflictResponse({ description: 'A user with this email already exists' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateInvitationDto,
    @ReqId() reqId?: string,
  ) {
    return this.invitations.create(user.id, body, reqId);
  }

  @Get()
  @ApiCookieAuth()
  @RequirePermission('invitations.view')
  @ZodResponse({
    type: InvitationListDto,
    description:
      'Superadmins see every invitation; everyone else only the ones they sent',
  })
  list(@CurrentUser() user: AuthUser, @Query() query: ListInvitationsQueryDto) {
    return this.invitations.list(query, user);
  }

  /** POST (token in the body) so the token never lands in URLs or access logs. */
  @Public()
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({
    type: InvitationPreviewDto,
    description: 'The invitation is valid; shows who it is for',
  })
  @ApiNotFoundResponse({ description: 'Invalid, used, revoked or expired' })
  verify(@Body() body: VerifyInvitationDto) {
    return this.invitations.preview(body.token);
  }

  @Public()
  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({
    type: UserDto,
    description:
      'Account created with the chosen password; the new user is logged in (auth cookies set)',
  })
  @ApiNotFoundResponse({ description: 'Invalid, used, revoked or expired' })
  @ApiConflictResponse({ description: 'A user with this email already exists' })
  async accept(
    @Body() body: AcceptInvitationDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.invitations.accept(body);
    this.cookies.set(res, await this.auth.startSession(user));
    return toUserDto(user, await this.permissions.getAccess(user));
  }

  @Public()
  @Post('decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Invitation declined; the inviter is notified',
  })
  @ApiNotFoundResponse({ description: 'Invalid, used, revoked or expired' })
  decline(@Body() body: DeclineInvitationDto) {
    return this.invitations.decline(body.token);
  }

  @Delete(':id')
  @ApiCookieAuth()
  @RequirePermission('invitations.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Invitation revoked' })
  @ApiNotFoundResponse({
    description: 'No such invitation, or it was sent by someone else',
  })
  @ApiConflictResponse({ description: 'Already accepted, declined or revoked' })
  revoke(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invitations.revoke(id, user);
  }
}

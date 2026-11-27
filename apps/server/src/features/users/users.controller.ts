import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser } from '../auth';
import { RequirePermission } from '../authz';
import {
  AdminUserDto,
  AdminUserListDto,
  ListUsersQueryDto,
  SetUserRolesDto,
  UpdateUserStatusDto,
} from './users.dto';
import { UsersService } from './users.service';

const GUARD_RAILS =
  'CANNOT_MODIFY_SELF: you cannot change your own account. CANNOT_MODIFY_SUPERADMIN: superadmins cannot be changed.';

@ApiTags('users')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermission('users.view')
  @ZodResponse({ type: AdminUserListDto })
  list(@Query() query: ListUsersQueryDto) {
    return this.users.list(query);
  }

  @Get(':id')
  @RequirePermission('users.view')
  @ZodResponse({ type: AdminUserDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.users.getById(id);
  }

  @Patch(':id/status')
  @RequirePermission('users.manage')
  @ZodResponse({
    type: AdminUserDto,
    description:
      'Enabled or disabled. Disabling signs the user out everywhere.',
  })
  @ApiForbiddenResponse({ description: GUARD_RAILS })
  @ApiNotFoundResponse()
  setStatus(
    @CurrentUser() actor: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateUserStatusDto,
  ) {
    return this.users.setStatus(actor, id, body.active);
  }

  @Put(':id/roles')
  @RequirePermission('users.manage')
  @ZodResponse({
    type: AdminUserDto,
    description: "Replaces the user's roles; applies immediately",
  })
  @ApiBadRequestResponse({ description: 'One or more roles do not exist' })
  @ApiForbiddenResponse({ description: GUARD_RAILS })
  @ApiNotFoundResponse()
  setRoles(
    @CurrentUser() actor: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SetUserRolesDto,
  ) {
    return this.users.setRoles(actor, id, body.roleIds);
  }
}

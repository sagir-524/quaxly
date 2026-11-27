import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  type PermissionDef,
  type PermissionInfo,
  PERMISSION_KEYS,
  PERMISSIONS,
} from '@quaxly/shared';
import { ZodResponse } from 'nestjs-zod';
import { RequirePermission } from '../authz';
import {
  ListRolesQueryDto,
  PermissionCatalogueDto,
  RoleDto,
  RoleListDto,
  SaveRoleDto,
  UpdateRoleStatusDto,
} from './roles.dto';
import { RolesService } from './roles.service';

@ApiTags('roles')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermission('roles.view')
  @ZodResponse({ type: RoleListDto })
  list(@Query() query: ListRolesQueryDto) {
    return this.roles.list(query);
  }

  /** Declared before `:id` so "permissions" isn't parsed as an id. */
  @Get('permissions')
  @RequirePermission('roles.view')
  @ZodResponse({
    type: PermissionCatalogueDto,
    description: 'Every permission, grouped, with what it requires',
  })
  catalogue(): PermissionInfo[] {
    return PERMISSION_KEYS.map((key) => {
      const def: PermissionDef = PERMISSIONS[key];
      return {
        key,
        group: def.group,
        label: def.label,
        description: def.description,
        requires: def.requires as PermissionInfo['requires'],
      };
    });
  }

  @Get(':id')
  @RequirePermission('roles.view')
  @ZodResponse({ type: RoleDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.roles.getById(id);
  }

  @Post()
  @RequirePermission('roles.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: RoleDto,
    description: 'Role created; permissions are stored with what they require',
  })
  @ApiConflictResponse({ description: 'A role with this name already exists' })
  create(@Body() body: SaveRoleDto) {
    return this.roles.create(body);
  }

  @Patch(':id')
  @RequirePermission('roles.manage')
  @ZodResponse({
    type: RoleDto,
    description:
      'Name, description and permissions replaced; holders get the change immediately',
  })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A role with this name already exists' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SaveRoleDto,
  ) {
    return this.roles.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('roles.manage')
  @ZodResponse({
    type: RoleDto,
    description:
      'Activated or deactivated. A deactivated role grants nothing, but stays assigned.',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateRoleStatusDto,
  ) {
    return this.roles.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('roles.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Role deleted' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({
    description: 'System role, or the role is still assigned to users',
  })
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.roles.delete(id);
  }
}

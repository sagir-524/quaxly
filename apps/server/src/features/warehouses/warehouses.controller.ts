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
import { ZodResponse } from 'nestjs-zod';
import { RequirePermission } from '../authz';
import {
  ListWarehousesQueryDto,
  SaveWarehouseDto,
  UpdateWarehouseStatusDto,
  WarehouseDto,
  WarehouseListDto,
} from './warehouses.dto';
import { WarehousesService } from './warehouses.service';

@ApiTags('warehouses')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('warehouses')
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  @Get()
  @RequirePermission('warehouses.view')
  @ZodResponse({ type: WarehouseListDto })
  list(@Query() query: ListWarehousesQueryDto) {
    return this.warehouses.list(query);
  }

  @Get(':id')
  @RequirePermission('warehouses.view')
  @ZodResponse({ type: WarehouseDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.warehouses.getById(id);
  }

  @Post()
  @RequirePermission('warehouses.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: WarehouseDto,
    description: 'Warehouse created with its address',
  })
  @ApiConflictResponse({ description: 'A warehouse with this name already exists' })
  create(@Body() body: SaveWarehouseDto) {
    return this.warehouses.create(body);
  }

  @Patch(':id')
  @RequirePermission('warehouses.manage')
  @ZodResponse({
    type: WarehouseDto,
    description: 'Details and address replaced',
  })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A warehouse with this name already exists' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SaveWarehouseDto,
  ) {
    return this.warehouses.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('warehouses.manage')
  @ZodResponse({
    type: WarehouseDto,
    description: 'Activated or deactivated (soft delete, reversible)',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateWarehouseStatusDto,
  ) {
    return this.warehouses.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('warehouses.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Warehouse and its address deleted' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'It has stock history; deactivate it instead' })
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.warehouses.delete(id);
  }
}

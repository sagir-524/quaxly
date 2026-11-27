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
  ListSuppliersQueryDto,
  SaveSupplierDto,
  UpdateSupplierStatusDto,
  SupplierDto,
  SupplierListDto,
} from './suppliers.dto';
import { SuppliersService } from './suppliers.service';

@ApiTags('suppliers')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  @RequirePermission('suppliers.view')
  @ZodResponse({ type: SupplierListDto })
  list(@Query() query: ListSuppliersQueryDto) {
    return this.suppliers.list(query);
  }

  @Get(':id')
  @RequirePermission('suppliers.view')
  @ZodResponse({ type: SupplierDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.suppliers.getById(id);
  }

  @Post()
  @RequirePermission('suppliers.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: SupplierDto,
    description: 'Supplier created (with its address, if given)',
  })
  @ApiConflictResponse({ description: 'A supplier with this name already exists' })
  create(@Body() body: SaveSupplierDto) {
    return this.suppliers.create(body);
  }

  @Patch(':id')
  @RequirePermission('suppliers.manage')
  @ZodResponse({
    type: SupplierDto,
    description: 'Details and address replaced; `address: null` removes the address',
  })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A supplier with this name already exists' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SaveSupplierDto,
  ) {
    return this.suppliers.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('suppliers.manage')
  @ZodResponse({
    type: SupplierDto,
    description: 'Activated or deactivated (soft delete, reversible)',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateSupplierStatusDto,
  ) {
    return this.suppliers.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('suppliers.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Supplier and its address (if any) deleted' })
  @ApiNotFoundResponse()
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.suppliers.delete(id);
  }
}

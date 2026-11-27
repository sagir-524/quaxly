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
  ApiBadRequestResponse,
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
  CreateSupplierPriceDto,
  ListSupplierPricesQueryDto,
  SupplierPriceDto,
  SupplierPriceListDto,
  UpdateSupplierPriceDto,
} from './supplier-prices.dto';
import { SupplierPricesService } from './supplier-prices.service';

@ApiTags('supplier-prices')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('supplier-prices')
export class SupplierPricesController {
  constructor(private readonly service: SupplierPricesService) {}

  @Get()
  @RequirePermission('supplier-prices.view')
  @ZodResponse({ type: SupplierPriceListDto })
  list(@Query() query: ListSupplierPricesQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @RequirePermission('supplier-prices.view')
  @ZodResponse({ type: SupplierPriceDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getById(id);
  }

  @Post()
  @RequirePermission('supplier-prices.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: SupplierPriceDto,
    description: 'Supplier price created',
  })
  @ApiBadRequestResponse({ description: 'The product item or supplier was not found or is deactivated' })
  @ApiConflictResponse({ description: 'The supplier already has a price for this item' })
  create(@Body() body: CreateSupplierPriceDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @RequirePermission('supplier-prices.manage')
  @ZodResponse({
    type: SupplierPriceDto,
    description: 'Details replaced',
  })
  @ApiBadRequestResponse({ description: 'The product item or supplier was not found or is deactivated' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'The supplier already has a price for this item' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateSupplierPriceDto,
  ) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @RequirePermission('supplier-prices.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Supplier price deleted' })
  @ApiNotFoundResponse()
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.delete(id);
  }
}

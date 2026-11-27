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
  CreateProductBrandDto,
  ListProductBrandsQueryDto,
  ProductBrandDto,
  ProductBrandListDto,
  UpdateProductBrandDto,
  UpdateProductBrandStatusDto,
} from './product-brands.dto';
import { ProductBrandsService } from './product-brands.service';

@ApiTags('product-brands')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('product-brands')
export class ProductBrandsController {
  constructor(private readonly service: ProductBrandsService) {}

  @Get()
  @RequirePermission('products.view')
  @ZodResponse({ type: ProductBrandListDto })
  list(@Query() query: ListProductBrandsQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @RequirePermission('products.view')
  @ZodResponse({ type: ProductBrandDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getById(id);
  }

  @Post()
  @RequirePermission('products.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: ProductBrandDto,
    description: 'Product item created',
  })
  @ApiBadRequestResponse({ description: 'The product or brand was not found or is deactivated' })
  @ApiConflictResponse({ description: 'The product already has an item for that brand, or the SKU is taken' })
  create(@Body() body: CreateProductBrandDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @RequirePermission('products.manage')
  @ZodResponse({
    type: ProductBrandDto,
    description: 'Details replaced',
  })
  @ApiBadRequestResponse({ description: 'The product or brand was not found or is deactivated' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'The product already has an item for that brand, or the SKU is taken' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProductBrandDto,
  ) {
    return this.service.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('products.manage')
  @ZodResponse({
    type: ProductBrandDto,
    description: 'Activated or deactivated (soft delete, reversible)',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProductBrandStatusDto,
  ) {
    return this.service.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('products.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Product item deleted with its supplier prices' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'It has stock history; deactivate it instead' })
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.delete(id);
  }
}

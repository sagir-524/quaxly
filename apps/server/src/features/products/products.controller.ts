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
  ListProductsQueryDto,
  ProductDto,
  ProductListDto,
  SaveProductDto,
  UpdateProductStatusDto,
} from './products.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Get()
  @RequirePermission('products.view')
  @ZodResponse({ type: ProductListDto })
  list(@Query() query: ListProductsQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @RequirePermission('products.view')
  @ZodResponse({ type: ProductDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getById(id);
  }

  @Post()
  @RequirePermission('products.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: ProductDto,
    description: 'Product created',
  })
  @ApiBadRequestResponse({ description: 'A category was not found' })
  @ApiConflictResponse({ description: 'A product with this name already exists' })
  create(@Body() body: SaveProductDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @RequirePermission('products.manage')
  @ZodResponse({
    type: ProductDto,
    description: 'Details replaced',
  })
  @ApiBadRequestResponse({ description: 'A category was not found' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A product with this name already exists' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SaveProductDto,
  ) {
    return this.service.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('products.manage')
  @ZodResponse({
    type: ProductDto,
    description: 'Activated or deactivated (soft delete, reversible)',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProductStatusDto,
  ) {
    return this.service.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('products.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Product deleted with its brand items and their supplier prices' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'It has stock history; deactivate it instead' })
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.delete(id);
  }
}

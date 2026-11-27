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
  ListBrandsQueryDto,
  SaveBrandDto,
  UpdateBrandStatusDto,
  BrandDto,
  BrandListDto,
} from './brands.dto';
import { BrandsService } from './brands.service';

@ApiTags('brands')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('brands')
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get()
  @RequirePermission('brands.view')
  @ZodResponse({ type: BrandListDto })
  list(@Query() query: ListBrandsQueryDto) {
    return this.brands.list(query);
  }

  @Get(':id')
  @RequirePermission('brands.view')
  @ZodResponse({ type: BrandDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.brands.getById(id);
  }

  @Post()
  @RequirePermission('brands.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: BrandDto,
    description: 'Brand created',
  })
  @ApiConflictResponse({ description: 'A brand with this name already exists' })
  create(@Body() body: SaveBrandDto) {
    return this.brands.create(body);
  }

  @Patch(':id')
  @RequirePermission('brands.manage')
  @ZodResponse({
    type: BrandDto,
    description: 'Details replaced',
  })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A brand with this name already exists' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SaveBrandDto,
  ) {
    return this.brands.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('brands.manage')
  @ZodResponse({
    type: BrandDto,
    description: 'Activated or deactivated (soft delete, reversible)',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateBrandStatusDto,
  ) {
    return this.brands.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('brands.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Brand deleted' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'The brand is used by products' })
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.brands.delete(id);
  }
}

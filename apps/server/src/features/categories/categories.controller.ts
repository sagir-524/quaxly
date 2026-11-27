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
  ListCategoriesQueryDto,
  CategoryDto,
  CategoryListDto,
  SaveCategoryDto,
  UpdateCategoryStatusDto,
} from './categories.dto';
import { CategoriesService } from './categories.service';

@ApiTags('categories')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  @RequirePermission('products.view')
  @ZodResponse({ type: CategoryListDto })
  list(@Query() query: ListCategoriesQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @RequirePermission('products.view')
  @ZodResponse({ type: CategoryDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getById(id);
  }

  @Post()
  @RequirePermission('products.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: CategoryDto,
    description: 'Category created',
  })
  @ApiBadRequestResponse({ description: 'Parent category not found, or the move would create a cycle' })
  @ApiConflictResponse({ description: 'A category with this name already exists under this parent' })
  create(@Body() body: SaveCategoryDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @RequirePermission('products.manage')
  @ZodResponse({
    type: CategoryDto,
    description: 'Details replaced',
  })
  @ApiBadRequestResponse({ description: 'Parent category not found, or the move would create a cycle' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A category with this name already exists under this parent' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SaveCategoryDto,
  ) {
    return this.service.update(id, body);
  }

  @Patch(':id/status')
  @RequirePermission('products.manage')
  @ZodResponse({
    type: CategoryDto,
    description: 'Activated or deactivated (soft delete, reversible)',
  })
  @ApiNotFoundResponse()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateCategoryStatusDto,
  ) {
    return this.service.setStatus(id, body.active);
  }

  @Delete(':id')
  @RequirePermission('products.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Category deleted (products lose the category)' })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'The category has subcategories' })
  delete(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.delete(id);
  }
}

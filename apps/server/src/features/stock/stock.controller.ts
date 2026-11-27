import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { RequirePermission } from '../authz';
import {
  ListStockQueryDto,
  SetReorderLevelDto,
  StockLevelDto,
  StockListDto,
} from './stock.dto';
import { StockService } from './stock.service';

@ApiTags('stock')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('stock')
export class StockController {
  constructor(private readonly service: StockService) {}

  @Get()
  @RequirePermission('stock.view')
  @ZodResponse({ type: StockListDto })
  list(@Query() query: ListStockQueryDto) {
    return this.service.listLevels(query);
  }

  @Put('reorder-level')
  @RequirePermission('stock.manage')
  @ZodResponse({ type: StockLevelDto, description: 'Reorder level set or cleared' })
  @ApiBadRequestResponse({ description: 'The warehouse or product item was not found' })
  setReorderLevel(@Body() body: SetReorderLevelDto) {
    return this.service.setReorderLevel(body);
  }
}

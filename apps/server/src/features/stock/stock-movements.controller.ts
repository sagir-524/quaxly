import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser } from '../auth';
import { RequirePermission } from '../authz';
import {
  AdjustStockDto,
  ListStockMovementsQueryDto,
  StockMovementDto,
  StockMovementListDto,
} from './stock.dto';
import { StockService } from './stock.service';

const INACTIVE = 'The warehouse or product item was not found or is deactivated';
const NOT_ENOUGH = 'Not enough stock in the warehouse';

/** The stock ledger. Movements are append only: there is no update or delete. */
@ApiTags('stock')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('stock-movements')
export class StockMovementsController {
  constructor(private readonly service: StockService) {}

  @Get()
  @RequirePermission('stock.view')
  @ZodResponse({ type: StockMovementListDto })
  list(@Query() query: ListStockMovementsQueryDto) {
    return this.service.listMovements(query);
  }

  @Post('adjustments')
  @RequirePermission('stock.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: StockMovementDto,
    description: 'Stock adjusted',
  })
  @ApiBadRequestResponse({ description: INACTIVE })
  @ApiConflictResponse({ description: NOT_ENOUGH })
  adjust(@CurrentUser() user: AuthUser, @Body() body: AdjustStockDto) {
    return this.service.adjust(body, user.id);
  }
}

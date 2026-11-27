import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthzErrorCode } from '@quaxly/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser } from '../auth';
import { forbidden, PermissionService, RequirePermission } from '../authz';
import {
  ApproveStockTransferDto,
  CancelStockTransferDto,
  CreateStockTransferDto,
  ListStockTransfersQueryDto,
  StockTransferDto,
  StockTransferListDto,
  StockTransferStepDto,
} from './stock-transfers.dto';
import { StockTransfersService } from './stock-transfers.service';

const WRONG_STATUS = 'The transfer is not in a status that allows this step';

/** Transfer requests between warehouses and their workflow steps. */
@ApiTags('stock transfers')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('stock-transfers')
export class StockTransfersController {
  constructor(
    private readonly service: StockTransfersService,
    private readonly permissions: PermissionService,
  ) {}

  @Get()
  @RequirePermission('stock-transfers.view')
  @ZodResponse({ type: StockTransferListDto })
  list(@Query() query: ListStockTransfersQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @RequirePermission('stock-transfers.view')
  @ZodResponse({ type: StockTransferDto })
  @ApiNotFoundResponse()
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.get(id);
  }

  @Post()
  @RequirePermission('stock-transfers.request')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: StockTransferDto,
    description: 'Transfer requested (pending approval)',
  })
  @ApiBadRequestResponse({
    description: 'A warehouse or product item was not found or is deactivated',
  })
  create(@CurrentUser() user: AuthUser, @Body() body: CreateStockTransferDto) {
    return this.service.create(body, user.id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('stock-transfers.approve')
  @ZodResponse({ type: StockTransferDto, description: 'Approved; the stock is reserved' })
  @ApiBadRequestResponse({ description: 'The estimated delivery is not in the future' })
  @ApiConflictResponse({
    description: `${WRONG_STATUS}, or not enough stock is available to reserve`,
  })
  @ApiNotFoundResponse()
  approve(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ApproveStockTransferDto,
  ) {
    return this.service.approve(id, body, user.id);
  }

  /** Cancel or decline: needs either the request or the approve permission. */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('stock-transfers.view')
  @ZodResponse({
    type: StockTransferDto,
    description:
      'Cancelled; any reservation is released. Requires stock-transfers.request or stock-transfers.approve',
  })
  @ApiConflictResponse({ description: `${WRONG_STATUS} (already picked up?)` })
  @ApiNotFoundResponse()
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CancelStockTransferDto,
  ) {
    const allowed =
      (await this.permissions.can(user, 'stock-transfers.request')) ||
      (await this.permissions.can(user, 'stock-transfers.approve'));
    if (!allowed) throw forbidden(AuthzErrorCode.PermissionDenied);
    return this.service.cancel(id, body, user.id);
  }

  @Post(':id/pickup')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('stock-transfers.process')
  @ZodResponse({ type: StockTransferDto, description: 'Picked up' })
  @ApiConflictResponse({ description: WRONG_STATUS })
  @ApiNotFoundResponse()
  pickup(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: StockTransferStepDto,
  ) {
    return this.service.pickup(id, body, user.id);
  }

  @Post(':id/deliver')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('stock-transfers.process')
  @ZodResponse({ type: StockTransferDto, description: 'Delivered' })
  @ApiConflictResponse({ description: WRONG_STATUS })
  @ApiNotFoundResponse()
  deliver(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: StockTransferStepDto,
  ) {
    return this.service.deliver(id, body, user.id);
  }

  @Post(':id/receive')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('stock-transfers.process')
  @ZodResponse({
    type: StockTransferDto,
    description: 'Received; the stock moved to the destination warehouse',
  })
  @ApiConflictResponse({ description: WRONG_STATUS })
  @ApiNotFoundResponse()
  receive(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: StockTransferStepDto,
  ) {
    return this.service.receive(id, body, user.id);
  }
}

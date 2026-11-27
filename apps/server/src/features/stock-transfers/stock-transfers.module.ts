import { Module } from '@nestjs/common';
import { AuthzModule } from '../authz';
import { StockModule } from '../stock';
import { StockTransfersController } from './stock-transfers.controller';
import { StockTransfersService } from './stock-transfers.service';

@Module({
  imports: [StockModule, AuthzModule],
  controllers: [StockTransfersController],
  providers: [StockTransfersService],
  exports: [StockTransfersService],
})
export class StockTransfersModule {}

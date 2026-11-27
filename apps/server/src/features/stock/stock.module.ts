import { Module } from '@nestjs/common';
import { StockMovementsController } from './stock-movements.controller';
import { StockController } from './stock.controller';
import { StockLedgerService } from './stock-ledger.service';
import { StockService } from './stock.service';

@Module({
  controllers: [StockController, StockMovementsController],
  providers: [StockService, StockLedgerService],
  exports: [StockService, StockLedgerService],
})
export class StockModule {}

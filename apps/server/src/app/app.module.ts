import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { AuthModule } from '../features/auth';
import { BrandsModule } from '../features/brands';
import { AppConfigModule } from '../core/config';
import { DatabaseModule } from '../core/database';
import { HealthModule } from '../features/health/health.module';
import { InvitationsModule } from '../features/invitations/invitations.module';
import { LoggingModule } from '../core/logging';
import { NotificationsModule } from '../features/notifications';
import { MailModule } from '../core/mail';
import { ProductBrandsModule } from '../features/product-brands';
import { CategoriesModule } from '../features/categories';
import { ProductsModule } from '../features/products';
import { ProfileModule } from '../features/profile/profile.module';
import { QueueModule } from '../core/queue';
import { RedisModule } from '../core/redis';
import { RolesModule } from '../features/roles';
import { StockModule } from '../features/stock';
import { StockTransfersModule } from '../features/stock-transfers';
import { SupplierPricesModule } from '../features/supplier-prices';
import { SuppliersModule } from '../features/suppliers';
import { UsersModule } from '../features/users/users.module';
import { WarehousesModule } from '../features/warehouses';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ZodSerializationExceptionFilter } from './zod-serialization-exception.filter';

@Module({
  imports: [
    // core: reusable infrastructure
    AppConfigModule,
    LoggingModule,
    DatabaseModule,
    RedisModule,
    QueueModule,
    MailModule.forRoot(),
    // features
    AuthModule,
    InvitationsModule,
    NotificationsModule,
    ProfileModule,
    RolesModule,
    UsersModule,
    WarehousesModule,
    BrandsModule,
    SuppliersModule,
    CategoriesModule,
    ProductsModule,
    ProductBrandsModule,
    SupplierPricesModule,
    StockModule,
    StockTransfersModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_FILTER, useClass: ZodSerializationExceptionFilter },
  ],
})
export class AppModule {}

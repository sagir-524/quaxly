import { Module } from '@nestjs/common';
import { AuthModule } from '../auth';
import { AuthzModule } from '../authz';
import { RealtimeModule } from '../realtime';
import { RolesModule } from '../roles';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AuthModule, AuthzModule, RealtimeModule, RolesModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}

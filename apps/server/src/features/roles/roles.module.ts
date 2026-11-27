import { Module } from '@nestjs/common';
import { AuthzModule } from '../authz';
import { RealtimeModule } from '../realtime';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
  imports: [AuthzModule, RealtimeModule],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService],
})
export class RolesModule {}

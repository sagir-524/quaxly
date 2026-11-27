import { Module } from '@nestjs/common';
import { PermissionSyncService } from './permission-sync.service';
import { PermissionService } from './permission.service';
import { PermissionsGuard } from './permissions.guard';

/**
 * Roles & permissions enforcement. Depends only on core (database, Redis), so any
 * feature can import it. The global PermissionsGuard is registered by AuthModule,
 * right after JwtAuthGuard, so it always runs once `req.user` is known.
 */
@Module({
  providers: [PermissionService, PermissionSyncService, PermissionsGuard],
  exports: [PermissionService, PermissionsGuard],
})
export class AuthzModule {}

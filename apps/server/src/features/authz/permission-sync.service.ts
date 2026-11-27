import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { PERMISSION_KEYS, PERMISSIONS } from '@quaxly/shared';
import {
  Database,
  InjectDb,
  syncPermissionCatalogue,
} from '../../core/database';
import { PermissionService } from './permission.service';

/**
 * Mirrors the permission catalogue from `@quaxly/shared` into the `permissions`
 * table on every startup. Removed permissions disappear from every role (FK
 * cascade), and the affected users' cached permissions are dropped.
 */
@Injectable()
export class PermissionSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PermissionSyncService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly permissions: PermissionService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const { affectedUserIds, removedKeys } = await syncPermissionCatalogue(
      this.db,
      PERMISSION_KEYS.map((key) => ({ key, ...PERMISSIONS[key] })),
    );
    await this.permissions.invalidateUsers(affectedUserIds);
    if (removedKeys.length) {
      this.logger.warn(
        { removedKeys, affectedUsers: affectedUserIds.length },
        'Removed permissions that are no longer in the catalogue',
      );
    }
    this.logger.log(
      { permissions: PERMISSION_KEYS.length },
      'Permission catalogue synced',
    );
  }
}

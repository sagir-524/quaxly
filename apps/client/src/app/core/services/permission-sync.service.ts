import { isPlatformBrowser } from '@angular/common';
import {
  effect,
  inject,
  PLATFORM_ID,
  Service,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { RealtimeEvent } from '@quaxly/shared';
import { requiredPermissions } from '../guards/permission.guard';
import { notifyPermissionDenied } from '../utils/permission-denied';
import { DEFAULT_SIGNED_IN_URL } from '../utils/safe-return-url';
import { AuthService } from './auth.service';
import { RealtimeService } from './realtime.service';

/**
 * Keeps the signed-in user's permissions current while the app is open. Started
 * by the shell (browser only).
 *
 * - The server pushes `permissions:changed` when the user's roles, a role's
 *   permissions or a role's status change: re-read GET /api/auth/me.
 * - After a socket *re*connect, re-read it too (a push may have been missed).
 * - When the permissions shrink and the current page needs one the user no longer
 *   has, warn and go to the dashboard (what the route guard does on navigation).
 */
@Service()
export class PermissionSyncService {
  private readonly auth = inject(AuthService);
  private readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;

    this.realtime
      .on(RealtimeEvent.PermissionsChanged)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.auth.reloadSession());

    let connectedBefore = false;
    effect(() => {
      if (!this.realtime.connected()) return;
      if (connectedBefore) untracked(() => this.auth.reloadSession());
      connectedBefore = true;
    });

    effect(() => {
      // Tracks the user's permissions; reads the route untracked.
      if (!this.auth.user()) return;
      this.auth.permissions();
      untracked(() => this.leavePageIfForbidden());
    });
  }

  private leavePageIfForbidden(): void {
    const required = requiredPermissions(this.router.routerState.snapshot.root);
    if (!required.length || this.auth.can(...required)) return;
    notifyPermissionDenied(
      'Your access has changed and you can no longer view that page.',
    );
    void this.router.navigateByUrl(DEFAULT_SIGNED_IN_URL);
  }
}

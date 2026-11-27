import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import {
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  type CanMatchFn,
  type Route,
  Router,
  type UrlTree,
} from '@angular/router';
import type { Permission } from '@quaxly/shared';
import { map, type Observable } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { notifyPermissionDenied } from '../utils/permission-denied';
import { DEFAULT_SIGNED_IN_URL } from '../utils/safe-return-url';
import { resolvedUser } from './session';

/**
 * Permissions a route needs, declared in its data:
 *   `data: { permissions: ['users.view'] }`.
 * The guards below read them, and so does the shell when permissions change while
 * the user is on a page (see `requiredPermissions`).
 */
export const ROUTE_PERMISSIONS = 'permissions';

export function routePermissions(route: Route | null | undefined): Permission[] {
  const value: unknown = route?.data?.[ROUTE_PERMISSIONS];
  return Array.isArray(value) ? (value as Permission[]) : [];
}

/** Permissions needed by every route of the active branch, from the root down. */
export function requiredPermissions(root: ActivatedRouteSnapshot): Permission[] {
  const all: Permission[] = [];
  for (let r: ActivatedRouteSnapshot | null = root; r; r = r.firstChild) {
    all.push(...routePermissions(r.routeConfig));
  }
  return all;
}

/**
 * Lets the user in when they hold the route's permissions. Otherwise warns with a
 * toast (browser only) and sends them to the dashboard. Signed-out users go to sign
 * in (normally authGuard on the shell handles them first).
 */
function check(required: Permission[]): Observable<true | UrlTree> {
  const auth = inject(AuthService);
  const router = inject(Router);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  return resolvedUser(auth).pipe(
    map((user) => {
      if (!user) return router.createUrlTree(['/login']);
      if (auth.can(...required)) return true;
      if (isBrowser) notifyPermissionDenied();
      return router.parseUrl(DEFAULT_SIGNED_IN_URL);
    }),
  );
}

/** `canMatch`: runs before the page's lazy chunk is downloaded. */
export const permissionMatchGuard: CanMatchFn = (route) =>
  check(routePermissions(route));

/** `canActivate`: also re-checked on every navigation to the route. */
export const permissionGuard: CanActivateFn = (route) =>
  check(routePermissions(route.routeConfig));

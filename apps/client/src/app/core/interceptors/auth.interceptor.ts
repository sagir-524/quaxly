import {
  HttpErrorResponse,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { type ApiErrorResponse, AuthzErrorCode } from '@quaxly/shared';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { notifyPermissionDenied } from '../utils/permission-denied';

/** Endpoints where a 401 is a real answer, not an expired access token. */
const NO_REFRESH = [
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/invitations/verify',
  '/api/invitations/accept',
];

/**
 * - 401 (the 15-minute access token expired): renew the session with the refresh
 *   cookie and retry the call once. If renewal fails, AuthService signs the user out
 *   and the original 401 is passed on.
 * - 403 PERMISSION_DENIED: the user's permissions changed since the UI last loaded
 *   them. Warn, and re-read them so the UI hides what they can no longer do. Other
 *   403 codes (e.g. CANNOT_MODIFY_SELF) are left to the caller to show inline.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (
    !req.url.startsWith('/api/') ||
    NO_REFRESH.some((p) => req.url.startsWith(p))
  ) {
    return next(req);
  }
  const auth = inject(AuthService);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) return throwError(() => err);
      if (err.status === 403) {
        const body = err.error as Partial<ApiErrorResponse> | null;
        if (body?.code === AuthzErrorCode.PermissionDenied) {
          if (isBrowser) {
            notifyPermissionDenied(
              "You don't have permission to do that. Your access may have changed.",
            );
          }
          // Not for /auth/me itself: that would loop if it ever answered 403.
          if (!req.url.startsWith('/api/auth/')) auth.reloadSession();
        }
        return throwError(() => err);
      }
      if (err.status !== 401) return throwError(() => err);
      return auth.refresh().pipe(
        catchError(() => throwError(() => err)),
        switchMap(() => next(req)),
      );
    }),
  );
};

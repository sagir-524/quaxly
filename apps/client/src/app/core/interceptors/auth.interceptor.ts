import {
  HttpErrorResponse,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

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
 * When an API call fails with 401 (the 15-minute access token expired), renew
 * the session with the refresh cookie and retry the call once. If renewal fails,
 * AuthService signs the user out and the original 401 is passed on.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (
    !req.url.startsWith('/api/') ||
    NO_REFRESH.some((p) => req.url.startsWith(p))
  ) {
    return next(req);
  }
  const auth = inject(AuthService);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        catchError(() => throwError(() => err)),
        switchMap(() => next(req)),
      );
    }),
  );
};

import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { DEFAULT_SIGNED_IN_URL } from '../utils/safe-return-url';
import { resolvedUser } from './session';

/** Keeps signed-in users away from signed-out pages (sign in, forgot/reset password). */
export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return resolvedUser(inject(AuthService)).pipe(
    map((user) => (user ? router.parseUrl(DEFAULT_SIGNED_IN_URL) : true)),
  );
};

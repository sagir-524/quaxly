import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { resolvedUser } from './session';

/** Lets signed-in users through; everyone else goes to sign in and comes back afterwards. */
export const authGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  return resolvedUser(inject(AuthService)).pipe(
    map(
      (user) =>
        !!user ||
        router.createUrlTree(['/login'], {
          queryParams: { returnUrl: state.url },
        }),
    ),
  );
};

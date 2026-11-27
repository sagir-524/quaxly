import { toObservable } from '@angular/core/rxjs-interop';
import type { User } from '@quaxly/shared';
import { filter, map, type Observable, take } from 'rxjs';
import type { AuthService } from '../services/auth.service';

/** Emits the user (or null) once the session check has finished. Call in an injection context. */
export function resolvedUser(auth: AuthService): Observable<User | null> {
  return toObservable(auth.sessionChecked).pipe(
    filter(Boolean),
    take(1),
    map(() => auth.user()),
  );
}

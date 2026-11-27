import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Profile, UpdateProfileRequest } from '@quaxly/shared';
import { type Observable, tap } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * The signed-in user's own profile. GET → httpResource, PATCH → Observable
 * (see .claude/rules/angular-data-access.md).
 */
@Service()
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /** Call from an injection context (e.g. a component field) so the resource lives with its owner. */
  getProfile(): HttpResourceRef<Profile | undefined> {
    return httpResource<Profile>(() => '/api/profile');
  }

  /** Saves and keeps the header (name, avatar) in sync. 400: validation failed. */
  updateProfile(body: UpdateProfileRequest): Observable<Profile> {
    return this.http.patch<Profile>('/api/profile', body).pipe(
      tap((profile) =>
        this.auth.patchUser({
          name: profile.name,
          avatarUrl: profile.avatarUrl,
        }),
      ),
    );
  }
}

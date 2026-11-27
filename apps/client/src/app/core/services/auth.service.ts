import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import {
  type AcceptInvitationRequest,
  can,
  type ForgotPasswordRequest,
  type InvitationPreview,
  type LoginRequest,
  type Permission,
  type ResetPasswordRequest,
  type User,
} from '@quaxly/shared';
import {
  catchError,
  finalize,
  type Observable,
  of,
  shareReplay,
  tap,
} from 'rxjs';

const API = '/api';

/**
 * Owns the signed-in user and talks to the auth endpoints. Sessions live in
 * http-only cookies set by the API, so the client never sees a token: it only
 * knows who is signed in (from GET /api/auth/me, login, refresh or accept).
 *
 * GET → httpResource (signals); mutations → Observables the caller subscribes to.
 * See .claude/rules/angular-data-access.md.
 */
@Service()
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /**
   * The session, loaded once from GET /api/auth/me when the service is first used.
   * An expired access token is renewed by the auth interceptor along the way.
   * Login, refresh, accept and logout write into it with `set()`.
   */
  private readonly session = httpResource<User | null>(() => `${API}/auth/me`, {
    defaultValue: null,
  });

  private refresh$?: Observable<User>;

  /** The signed-in user, or null when signed out (or not checked yet). */
  readonly user = computed(() =>
    this.session.hasValue() ? this.session.value() : null,
  );

  /** The signed-in user's active roles. Superadmins have none (they need none). */
  readonly roles = computed(() => this.user()?.roles ?? []);

  /** Effective permissions, from the same GET /api/auth/me response as the user. */
  readonly permissions = computed(() => this.user()?.permissions ?? []);

  /**
   * True when the signed-in user holds every given permission (superadmins hold
   * all). Reads signals, so it's reactive in templates, computed() and effects.
   * UI only: the API enforces the same permissions.
   */
  can(...permissions: Permission[]): boolean {
    const user = this.user();
    return !!user && can(user, ...permissions);
  }

  /**
   * Re-reads GET /api/auth/me, e.g. after the server says the user's roles changed.
   * The current user stays available while it loads.
   */
  reloadSession(): void {
    if (this.user()) this.session.reload();
  }

  /** False until GET /api/auth/me has answered (or the session was set locally). */
  readonly sessionChecked = computed(() => {
    const status = this.session.status();
    return status !== 'idle' && status !== 'loading' && status !== 'reloading';
  });

  /** A 401 means wrong credentials (or a deactivated account). */
  login(body: LoginRequest): Observable<User> {
    return this.http
      .post<User>(`${API}/auth/login`, body)
      .pipe(tap((user) => this.session.set(user)));
  }

  /** Always ends signed out on /login, even if the request fails. */
  logout(): Observable<void> {
    return this.http.post<void>(`${API}/auth/logout`, null).pipe(
      // The cookies may already be gone; signing out locally is what matters.
      catchError(() => of(undefined)),
      tap(() => {
        this.session.set(null);
        void this.router.navigateByUrl('/login');
      }),
    );
  }

  /**
   * Swaps the refresh cookie for a new token pair. Concurrent callers share one
   * request (refresh tokens are single use). Errors when the session is over,
   * after signing the user out.
   */
  refresh(): Observable<User> {
    this.refresh$ ??= this.http.post<User>(`${API}/auth/refresh`, null).pipe(
      tap({
        next: (user) => this.session.set(user),
        error: () => this.handleSessionEnded(),
      }),
      finalize(() => (this.refresh$ = undefined)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refresh$;
  }

  /** Updates the cached user after the profile changed (name, avatar). */
  patchUser(changes: Partial<Pick<User, 'name' | 'avatarUrl'>>): void {
    const user = this.user();
    if (user) this.session.set({ ...user, ...changes });
  }

  /** 404: the invitation is invalid, used, revoked or expired. */
  verifyInvitation(token: string): Observable<InvitationPreview> {
    return this.http.post<InvitationPreview>(`${API}/invitations/verify`, {
      token,
    });
  }

  /** 404: the invitation is no longer valid; 409: the account already exists. */
  acceptInvitation(body: AcceptInvitationRequest): Observable<User> {
    return this.http
      .post<User>(`${API}/invitations/accept`, body)
      .pipe(tap((user) => this.session.set(user)));
  }

  /** Turns the invitation down; the inviter is notified. 404: no longer valid. */
  declineInvitation(token: string): Observable<void> {
    return this.http.post<void>(`${API}/invitations/decline`, { token });
  }

  /** Succeeds whether or not the email has an account. */
  forgotPassword(body: ForgotPasswordRequest): Observable<void> {
    return this.http.post<void>(`${API}/auth/forgot-password`, body);
  }

  /** 404: the reset link is invalid, used or expired. */
  verifyPasswordReset(token: string): Observable<void> {
    return this.http.post<void>(`${API}/auth/reset-password/verify`, {
      token,
    });
  }

  /** Signs the user out everywhere; they sign in again with the new password. */
  resetPassword(body: ResetPasswordRequest): Observable<void> {
    return this.http
      .post<void>(`${API}/auth/reset-password`, body)
      .pipe(tap(() => this.session.set(null)));
  }

  /** The session can't be renewed: forget the user and, if they were signed in, send them to sign in. */
  private handleSessionEnded(): void {
    const wasSignedIn = !!this.user();
    this.session.set(null);
    if (wasSignedIn) {
      void this.router.navigate(['/login'], {
        queryParams: { returnUrl: this.router.url },
      });
    }
  }
}

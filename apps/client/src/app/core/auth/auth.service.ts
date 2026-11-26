import { inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import type {
  AcceptInvitationRequest,
  LoginRequest,
  User,
} from '@quaxly/shared';

/** Stand-in user until the API is wired up. */
const MOCK_USER: User = {
  id: '00000000-0000-4000-8000-000000000000',
  email: 'ada@example.com',
  name: 'Ada Lovelace',
  isSuperadmin: true,
};

/** Simulated network latency, so pending states are visible during development. */
const STUB_DELAY_MS = 600;

/**
 * Owns the signed-in user.
 *
 * STUB: nothing talks to the API yet. Each method notes the endpoint it will
 * call. Components only use this service, so wiring the API later means
 * changing these bodies (plus adding the interceptor and guards), not the pages.
 */
@Service()
export class AuthService {
  private readonly router = inject(Router);
  private readonly userState = signal<User | null>(MOCK_USER);

  /** The signed-in user, or null when signed out. */
  readonly user = this.userState.asReadonly();

  // TODO(api): POST /api/auth/login with { email, password }. A 401 means bad credentials.
  async login(body: LoginRequest): Promise<User> {
    await delay(STUB_DELAY_MS);
    const user: User = { ...MOCK_USER, email: body.email.trim().toLowerCase() };
    this.userState.set(user);
    return user;
  }

  // TODO(api): POST /api/invitations/accept with { token, name, password }.
  // A 404 means the invitation is no longer valid; a 409 means the account exists.
  async acceptInvitation(body: AcceptInvitationRequest): Promise<User> {
    await delay(STUB_DELAY_MS);
    const user: User = { ...MOCK_USER, name: body.name.trim() };
    this.userState.set(user);
    return user;
  }

  // TODO(api): POST /api/auth/logout (always succeeds), then clear the user.
  async logout(): Promise<void> {
    this.userState.set(null);
    await this.router.navigateByUrl('/login');
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

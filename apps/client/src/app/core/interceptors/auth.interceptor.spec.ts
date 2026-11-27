import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

const USER = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ada@example.com',
  name: 'Ada',
  isSuperadmin: false,
  avatarUrl: null,
  roles: [],
  permissions: [],
};

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;

  /** Runs pending effects (the session resource starts its request in one) and promise callbacks. */
  const settle = async () => {
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    // AuthService checks the session (GET /api/auth/me) as soon as it exists: start signed in.
    auth = TestBed.inject(AuthService);
    await settle();
    backend.expectOne('/api/auth/me').flush(USER);
    await settle();
    expect(auth.user()).toEqual(USER);
  });

  afterEach(() => backend.verify());

  it('refreshes once on a 401 and retries the request', async () => {
    const result = firstValueFrom(http.get('/api/profile'));
    backend
      .expectOne('/api/profile')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/auth/refresh').flush(USER);
    backend.expectOne('/api/profile').flush({ ok: true });
    await expect(result).resolves.toEqual({ ok: true });
  });

  it('shares one refresh between concurrent 401s', async () => {
    const a = firstValueFrom(http.get('/api/a'));
    const b = firstValueFrom(http.get('/api/b'));
    for (const url of ['/api/a', '/api/b']) {
      backend.expectOne(url).flush(null, { status: 401, statusText: 'x' });
    }
    backend.expectOne('/api/auth/refresh').flush(USER);
    backend.expectOne('/api/a').flush(1);
    backend.expectOne('/api/b').flush(2);
    await expect(Promise.all([a, b])).resolves.toEqual([1, 2]);
  });

  it('signs a signed-in user out when the refresh fails', async () => {
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    const result = firstValueFrom(http.get('/api/profile'));
    backend
      .expectOne('/api/profile')
      .flush(null, { status: 401, statusText: 'x' });
    backend
      .expectOne('/api/auth/refresh')
      .flush(null, { status: 401, statusText: 'x' });
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(auth.user()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/' },
    });
  });

  it('does not try to refresh for a failed login', async () => {
    const result = firstValueFrom(
      http.post('/api/auth/login', { email: 'a', password: 'b' }),
    );
    backend
      .expectOne('/api/auth/login')
      .flush(null, { status: 401, statusText: 'x' });
    await expect(result).rejects.toMatchObject({ status: 401 });
    backend.expectNone('/api/auth/refresh');
  });
});

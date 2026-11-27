import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  provideRouter,
  Router,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';
import { AuthService } from './core/services/auth.service';

describe('appRoutes', () => {
  let verifyInvitation: ReturnType<typeof vi.fn>;
  const session = { user: signal(null), sessionChecked: signal(true) };

  beforeEach(() => {
    verifyInvitation = vi.fn().mockReturnValue(
      of({
        email: 'ada@example.com',
        name: null,
        invitedBy: 'Grace',
        expiresAt: '2030-01-01T00:00:00.000Z',
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes, withComponentInputBinding()),
        {
          provide: AuthService,
          useValue: { ...session, verifyInvitation },
        },
      ],
    });
  });

  it('passes the invitation token from the query string to the accept page', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/accept-invite?token=abc');
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(verifyInvitation).toHaveBeenCalledWith('abc');
    expect(harness.routeNativeElement?.textContent).toContain(
      'Accept your invitation',
    );
  });

  it('protects the app shell', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/dashboard');
    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fdashboard');
  });
});

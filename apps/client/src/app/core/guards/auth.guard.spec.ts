import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';
import { guestGuard } from './guest.guard';

@Component({ template: 'page' })
class Page {}

describe('auth guards', () => {
  const user = signal<{ id: string } | null>(null);
  const sessionChecked = signal(true);

  beforeEach(() => {
    user.set(null);
    sessionChecked.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Page, canActivate: [guestGuard] },
          { path: 'dashboard', component: Page, canActivate: [authGuard] },
          { path: 'settings', component: Page, canActivate: [authGuard] },
        ]),
        { provide: AuthService, useValue: { user, sessionChecked } },
      ],
    });
  });

  it('sends signed-out users to sign in with a returnUrl', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/settings?tab=1');
    expect(TestBed.inject(Router).url).toBe(
      '/login?returnUrl=%2Fsettings%3Ftab%3D1',
    );
  });

  it('lets signed-in users into the app and away from sign in', async () => {
    user.set({ id: '1' });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/settings');
    expect(TestBed.inject(Router).url).toBe('/settings');
    await harness.navigateByUrl('/login');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });

  it('waits for the session check before deciding', async () => {
    sessionChecked.set(false);
    const harness = await RouterTestingHarness.create();
    const navigation = harness.navigateByUrl('/settings');
    await new Promise((r) => setTimeout(r));
    expect(TestBed.inject(Router).url).toBe('/');

    user.set({ id: '1' });
    sessionChecked.set(true);
    await navigation;
    expect(TestBed.inject(Router).url).toBe('/settings');
  });
});

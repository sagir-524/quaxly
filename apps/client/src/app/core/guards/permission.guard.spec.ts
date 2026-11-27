import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { can, type Permission } from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { AuthService } from '../services/auth.service';
import { permissionGuard, permissionMatchGuard } from './permission.guard';

@Component({ template: 'page' })
class Page {}

describe('permission guards', () => {
  const user = signal<{
    id: string;
    isSuperadmin: boolean;
    permissions: Permission[];
  } | null>(null);
  let warning: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    user.set({ id: '1', isSuperadmin: false, permissions: [] });
    warning = vi.spyOn(toast, 'warning').mockReturnValue('id');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'dashboard', component: Page },
          { path: 'login', component: Page },
          {
            path: 'roles',
            component: Page,
            data: { permissions: ['roles.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
          },
        ]),
        {
          provide: AuthService,
          useValue: {
            user,
            sessionChecked: signal(true),
            can: (...p: Permission[]) => {
              const u = user();
              return !!u && can(u, ...p);
            },
          },
        },
      ],
    });
  });

  afterEach(() => warning.mockRestore());

  it('lets users with the permission in, without a warning', async () => {
    user.set({ id: '1', isSuperadmin: false, permissions: ['roles.view'] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/roles');
    expect(TestBed.inject(Router).url).toBe('/roles');
    expect(warning).not.toHaveBeenCalled();
  });

  it('lets superadmins in whatever their permissions', async () => {
    user.set({ id: '1', isSuperadmin: true, permissions: [] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/roles');
    expect(TestBed.inject(Router).url).toBe('/roles');
  });

  it('warns and sends everyone else to the dashboard', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/roles');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('sends signed-out visitors to sign in', async () => {
    user.set(null);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/roles');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(warning).not.toHaveBeenCalled();
  });
});

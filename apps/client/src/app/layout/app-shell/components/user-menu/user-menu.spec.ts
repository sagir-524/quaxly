import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import type { User } from '@quaxly/shared';
import { AuthService } from '../../../../core/services/auth.service';
import { initialsOf, UserMenu } from './user-menu';

describe('initialsOf', () => {
  it.each([
    ['Ada Lovelace', 'AL'],
    ['ada', 'A'],
    ['  grace   brewster murray hopper ', 'GH'],
    ['', '?'],
  ])('%s → %s', (name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });
});

describe('UserMenu', () => {
  const user = signal<User | null>({
    id: '00000000-0000-4000-8000-000000000001',
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    isSuperadmin: false,
    avatarUrl: null,
    roles: [],
    permissions: [],
  });
  const logout = vi.fn().mockReturnValue(of(undefined));

  beforeEach(() => {
    logout.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, logout } },
      ],
    });
  });

  it('shows the initials and opens a menu that logs out', async () => {
    const fixture = TestBed.createComponent(UserMenu);
    await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;
    expect(trigger.textContent?.trim()).toBe('AL');
    expect(trigger.getAttribute('aria-label')).toBe(
      'Account menu for Ada Lovelace',
    );

    trigger.click();
    await fixture.whenStable();
    const menu = document.querySelector('hlm-dropdown-menu');
    expect(menu?.textContent).toContain('ada@example.com');
    expect(menu?.querySelector('a[href="/profile"]')?.textContent).toContain(
      'Profile',
    );

    const logoutItem = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="dropdown-menu-item"]',
      ),
    ).find((item) => item.textContent?.includes('Log out'));
    logoutItem?.click();
    await fixture.whenStable();
    expect(logout).toHaveBeenCalledOnce();
  });
});

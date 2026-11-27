import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { provideRouter, Router } from '@angular/router';
import type { User } from '@quaxly/shared';
import { AuthService } from '../../../core/services/auth.service';
import { Login } from './login';

const USER: User = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ada@example.com',
  name: 'Ada',
  isSuperadmin: false,
  avatarUrl: null,
  roles: [],
  permissions: [],
};

describe('Login', () => {
  let login: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    login = vi.fn().mockReturnValue(of(USER));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login } },
      ],
    });
  });

  async function render(returnUrl?: string, reset?: string) {
    const fixture = TestBed.createComponent(Login);
    if (returnUrl !== undefined)
      fixture.componentRef.setInput('returnUrl', returnUrl);
    if (reset !== undefined) fixture.componentRef.setInput('reset', reset);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);

    const type = async (selector: string, value: string) => {
      const input = host.querySelector<HTMLInputElement>(selector);
      if (!input) throw new Error(`No input ${selector}`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const submit = async () => {
      host
        .querySelector('form')
        ?.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    const visibleErrors = () =>
      Array.from(host.querySelectorAll('hlm-field-error:not([hidden])')).map(
        (el) => el.textContent?.trim(),
      );

    return { fixture, host, navigate, type, submit, visibleErrors };
  }

  it('shows no errors before the user interacts', async () => {
    const { visibleErrors } = await render();
    expect(visibleErrors()).toEqual([]);
  });

  it('shows required errors on an empty submit and does not sign in', async () => {
    const { submit, visibleErrors } = await render();
    await submit();
    expect(visibleErrors()).toEqual([
      'Enter your email.',
      'Enter your password.',
    ]);
    expect(login).not.toHaveBeenCalled();
  });

  it('rejects an invalid email', async () => {
    const { type, submit, visibleErrors } = await render();
    await type('#login-email', 'not-an-email');
    await type('#login-password', 'secret');
    await submit();
    expect(visibleErrors()).toEqual(['Enter a valid email address.']);
    expect(login).not.toHaveBeenCalled();
  });

  it('signs in and goes to the dashboard by default', async () => {
    const { type, submit, navigate } = await render();
    await type('#login-email', 'ada@example.com');
    await type('#login-password', 'secret');
    await submit();
    expect(login).toHaveBeenCalledWith({
      email: 'ada@example.com',
      password: 'secret',
    });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('returns to a safe returnUrl', async () => {
    const { type, submit, navigate } = await render('/settings?tab=profile');
    await type('#login-email', 'ada@example.com');
    await type('#login-password', 'secret');
    await submit();
    expect(navigate).toHaveBeenCalledWith('/settings?tab=profile');
  });

  it('ignores an external returnUrl', async () => {
    const { type, submit, navigate } = await render('//evil.example.com');
    await type('#login-email', 'ada@example.com');
    await type('#login-password', 'secret');
    await submit();
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('disables the button while signing in', async () => {
    const response = new Subject<User>();
    login.mockReturnValue(response);
    const { fixture, host, type, submit } = await render();
    await type('#login-email', 'ada@example.com');
    await type('#login-password', 'secret');
    host
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();

    const button = host.querySelector<HTMLButtonElement>('button[type=submit]');
    expect(button?.disabled).toBe(true);
    expect(host.querySelector('hlm-spinner')).not.toBeNull();

    response.next(USER);
    response.complete();
    await submit();
  });

  it('shows an alert when sign-in fails', async () => {
    login.mockReturnValue(throwError(() => new Error('boom')));
    const { host, type, submit, navigate } = await render();
    await type('#login-email', 'ada@example.com');
    await type('#login-password', 'secret');
    await submit();
    expect(host.querySelector('[hlmAlert]')?.textContent).toContain(
      'Something went wrong',
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says the credentials are wrong on a 401', async () => {
    login.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );
    const { host, type, submit } = await render();
    await type('#login-email', 'ada@example.com');
    await type('#login-password', 'wrong');
    await submit();
    expect(host.querySelector('[hlmAlert]')?.textContent).toContain(
      'Invalid email or password.',
    );
  });

  it('confirms a password reset', async () => {
    const { host } = await render(undefined, '1');
    expect(host.querySelector('[hlmAlert]')?.textContent).toContain(
      'Your password has been updated',
    );
  });
});

import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ResetPassword } from './reset-password';

const TOKEN = 'b'.repeat(43);
const GOOD_PASSWORD = 'correct horse battery';

describe('ResetPassword', () => {
  let verifyPasswordReset: ReturnType<typeof vi.fn>;
  let resetPassword: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    verifyPasswordReset = vi.fn().mockReturnValue(of(undefined));
    resetPassword = vi.fn().mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { verifyPasswordReset, resetPassword },
        },
      ],
    });
  });

  async function render(token?: string) {
    const fixture = TestBed.createComponent(ResetPassword);
    if (token !== undefined) fixture.componentRef.setInput('token', token);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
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
    return { host, navigate, type, submit, visibleErrors };
  }

  it('shows the invalid state without a token', async () => {
    const { host } = await render();
    expect(host.textContent).toContain('Reset link not valid');
    expect(host.querySelector('a[href="/forgot-password"]')).not.toBeNull();
    expect(verifyPasswordReset).not.toHaveBeenCalled();
  });

  it('shows the invalid state when the link is expired or used', async () => {
    verifyPasswordReset.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    const { host } = await render(TOKEN);
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('Reset link not valid');
  });

  it('validates the new password', async () => {
    const { type, submit, visibleErrors } = await render(TOKEN);
    await submit();
    expect(visibleErrors()).toEqual([
      'Enter a password.',
      'Confirm your new password.',
    ]);
    await type('#reset-password', GOOD_PASSWORD);
    await type('#reset-confirm', 'something else!!');
    await submit();
    expect(visibleErrors()).toEqual(["The passwords don't match."]);
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('resets the password and sends the user to sign in', async () => {
    const { type, submit, navigate } = await render(TOKEN);
    await type('#reset-password', GOOD_PASSWORD);
    await type('#reset-confirm', GOOD_PASSWORD);
    await submit();
    expect(resetPassword).toHaveBeenCalledWith({
      token: TOKEN,
      password: GOOD_PASSWORD,
    });
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reset: 1 },
    });
  });

  it('switches to the invalid state if the link expired meanwhile', async () => {
    resetPassword.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    const { host, type, submit, navigate } = await render(TOKEN);
    await type('#reset-password', GOOD_PASSWORD);
    await type('#reset-confirm', GOOD_PASSWORD);
    await submit();
    expect(host.textContent).toContain('Reset link not valid');
    expect(navigate).not.toHaveBeenCalled();
  });
});

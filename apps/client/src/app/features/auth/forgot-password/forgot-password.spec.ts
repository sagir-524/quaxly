import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ForgotPassword } from './forgot-password';

describe('ForgotPassword', () => {
  let forgotPassword: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    forgotPassword = vi.fn().mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { forgotPassword } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(ForgotPassword);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const type = async (value: string) => {
      const input = host.querySelector<HTMLInputElement>('#forgot-email');
      if (!input) throw new Error('No email input');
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
    return { fixture, host, type, submit, visibleErrors };
  }

  it('validates the email before sending', async () => {
    const { type, submit, visibleErrors } = await render();
    await submit();
    expect(visibleErrors()).toEqual(['Enter your email.']);
    await type('nope');
    await submit();
    expect(visibleErrors()).toEqual(['Enter a valid email address.']);
    expect(forgotPassword).not.toHaveBeenCalled();
  });

  it('sends the link and shows the same confirmation for any email', async () => {
    const { host, type, submit } = await render();
    await type(' ada@example.com ');
    await submit();
    expect(forgotPassword).toHaveBeenCalledWith({ email: 'ada@example.com' });
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('Check your email');
    expect(host.textContent).toContain('ada@example.com');
  });

  it('lets the user go back and try again', async () => {
    const { fixture, host, type, submit } = await render();
    await type('ada@example.com');
    await submit();
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('try again'))
      ?.click();
    await fixture.whenStable();
    expect(host.querySelector('form')).not.toBeNull();
  });

  it('shows an alert when sending fails', async () => {
    forgotPassword.mockReturnValue(throwError(() => new Error('offline')));
    const { host, type, submit } = await render();
    await type('ada@example.com');
    await submit();
    expect(host.querySelector('[hlmAlert]')?.textContent).toContain(
      'Something went wrong',
    );
    expect(host.querySelector('form')).not.toBeNull();
  });
});

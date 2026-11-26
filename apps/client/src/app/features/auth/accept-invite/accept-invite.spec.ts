import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AcceptInvite } from './accept-invite';

const TOKEN = 'a'.repeat(32);
const GOOD_PASSWORD = 'correct horse battery';

describe('AcceptInvite', () => {
  let acceptInvitation: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    acceptInvitation = vi.fn().mockResolvedValue({});
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { acceptInvitation } },
      ],
    });
  });

  async function render(token?: string) {
    const fixture = TestBed.createComponent(AcceptInvite);
    if (token !== undefined) fixture.componentRef.setInput('token', token);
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

    return { host, navigate, type, submit, visibleErrors };
  }

  it('shows the invalid-link state without a token', async () => {
    const { host } = await render();
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('Invitation link not valid');
    expect(host.querySelector('a[href="/login"]')).not.toBeNull();
  });

  it('shows the form with a token', async () => {
    const { host } = await render(TOKEN);
    expect(host.querySelector('form')).not.toBeNull();
    expect(host.textContent).toContain('At least 12 characters');
  });

  it('requires every field', async () => {
    const { submit, visibleErrors } = await render(TOKEN);
    await submit();
    expect(visibleErrors()).toEqual([
      'Enter your name.',
      'Enter a password.',
      'Confirm your password.',
    ]);
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it('rejects a short password', async () => {
    const { type, submit, visibleErrors } = await render(TOKEN);
    await type('#invite-name', 'Ada');
    await type('#invite-password', 'short');
    await type('#invite-confirm', 'short');
    await submit();
    expect(visibleErrors()).toEqual(['Use at least 12 characters.']);
  });

  it('rejects mismatched passwords', async () => {
    const { type, submit, visibleErrors } = await render(TOKEN);
    await type('#invite-name', 'Ada');
    await type('#invite-password', GOOD_PASSWORD);
    await type('#invite-confirm', GOOD_PASSWORD + '!');
    await submit();
    expect(visibleErrors()).toEqual(["The passwords don't match."]);
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it('accepts the invitation and goes to the dashboard', async () => {
    const { type, submit, navigate } = await render(TOKEN);
    await type('#invite-name', '  Ada Lovelace ');
    await type('#invite-password', GOOD_PASSWORD);
    await type('#invite-confirm', GOOD_PASSWORD);
    await submit();
    expect(acceptInvitation).toHaveBeenCalledWith({
      token: TOKEN,
      name: 'Ada Lovelace',
      password: GOOD_PASSWORD,
    });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });
});

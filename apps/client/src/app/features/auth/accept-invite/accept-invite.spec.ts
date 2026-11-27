import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AcceptInvite } from './accept-invite';

const TOKEN = 'a'.repeat(32);
const GOOD_PASSWORD = 'correct horse battery';
const PREVIEW = {
  email: 'ada@example.com',
  name: 'Ada',
  invitedBy: 'Grace',
  expiresAt: '2030-01-01T00:00:00.000Z',
};

describe('AcceptInvite', () => {
  let acceptInvitation: ReturnType<typeof vi.fn>;
  let verifyInvitation: ReturnType<typeof vi.fn>;
  let declineInvitation: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    acceptInvitation = vi.fn().mockReturnValue(of({}));
    verifyInvitation = vi.fn().mockReturnValue(of(PREVIEW));
    declineInvitation = vi.fn().mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { acceptInvitation, verifyInvitation, declineInvitation },
        },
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
    const fill = async (name: string, password: string, confirm = password) => {
      await type('#invite-name', name);
      await type('#invite-password', password);
      await type('#invite-confirm', confirm);
    };

    const decline = async () => {
      const button = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Decline invitation'),
      );
      if (!button) throw new Error('No decline button');
      button.click();
      await fixture.whenStable();
    };

    return { host, navigate, type, submit, visibleErrors, fill, decline };
  }

  it('shows the invalid-link state without a token', async () => {
    const { host } = await render();
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('Invitation link not valid');
    expect(verifyInvitation).not.toHaveBeenCalled();
  });

  it('shows the invalid-link state when the API says 404', async () => {
    verifyInvitation.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    const { host } = await render(TOKEN);
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('Invitation link not valid');
  });

  it('shows who invited them and pre-fills the suggested name', async () => {
    const { host } = await render(TOKEN);
    expect(verifyInvitation).toHaveBeenCalledWith(TOKEN);
    expect(host.textContent).toContain('Grace invited');
    expect(host.textContent).toContain('ada@example.com');
    expect(host.querySelector<HTMLInputElement>('#invite-name')?.value).toBe(
      'Ada',
    );
  });

  it('requires a password and its confirmation', async () => {
    const { submit, visibleErrors } = await render(TOKEN);
    await submit();
    expect(visibleErrors()).toEqual([
      'Enter a password.',
      'Confirm your password.',
    ]);
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it('rejects a short password', async () => {
    const { fill, submit, visibleErrors } = await render(TOKEN);
    await fill('Ada', 'short');
    await submit();
    expect(visibleErrors()).toEqual(['Use at least 12 characters.']);
  });

  it('rejects mismatched passwords', async () => {
    const { fill, submit, visibleErrors } = await render(TOKEN);
    await fill('Ada', GOOD_PASSWORD, GOOD_PASSWORD + '!');
    await submit();
    expect(visibleErrors()).toEqual(["The passwords don't match."]);
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it('accepts the invitation and goes to the dashboard', async () => {
    const { fill, submit, navigate } = await render(TOKEN);
    await fill('  Ada Lovelace ', GOOD_PASSWORD);
    await submit();
    expect(acceptInvitation).toHaveBeenCalledWith({
      token: TOKEN,
      name: 'Ada Lovelace',
      password: GOOD_PASSWORD,
    });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('suggests signing in when the account already exists (409)', async () => {
    acceptInvitation.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409 })),
    );
    const { host, fill, submit, navigate } = await render(TOKEN);
    await fill('Ada', GOOD_PASSWORD);
    await submit();
    expect(host.textContent).toContain(
      'An account with this email already exists',
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('switches to the invalid state when accepting returns 404', async () => {
    acceptInvitation.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    const { host, fill, submit } = await render(TOKEN);
    await fill('Ada', GOOD_PASSWORD);
    await submit();
    expect(host.textContent).toContain('Invitation link not valid');
  });

  it('declines the invitation and confirms the inviter was told', async () => {
    const { host, decline, navigate } = await render(TOKEN);
    await decline();
    expect(declineInvitation).toHaveBeenCalledWith(TOKEN);
    expect(acceptInvitation).not.toHaveBeenCalled();
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain("You declined Grace's invitation.");
    expect(navigate).not.toHaveBeenCalled();
  });

  it('switches to the invalid state when declining returns 404', async () => {
    declineInvitation.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    const { host, decline } = await render(TOKEN);
    await decline();
    expect(host.textContent).toContain('Invitation link not valid');
  });
});

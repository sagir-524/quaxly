import { Component, inject, input, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import { PASSWORD_MIN_LENGTH } from '@quaxly/shared/constants';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { AuthService } from '../../../core/services/auth.service';
import { DEFAULT_SIGNED_IN_URL } from '../../../core/utils/safe-return-url';

interface AcceptInviteModel {
  name: string;
  password: string;
  confirmPassword: string;
}

/**
 * Landing page for invitation emails (`/accept-invite?token=…`): the invitee
 * picks a name and password to create their account.
 *
 * TODO(api): verify the token on load (POST /api/invitations/verify) to show
 * who invited them, their email and the expiry, and handle invalid links (404).
 */
@Component({
  selector: 'app-accept-invite',
  imports: [
    FormRoot,
    FormField,
    RouterLink,
    NgIcon,
    HlmAlertImports,
    HlmButtonImports,
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  template: `
    @if (token()) {
      <form hlmCard [formRoot]="inviteForm">
        <div hlmCardHeader>
          <h1 hlmCardTitle>Accept your invitation</h1>
          <p hlmCardDescription>Choose your name and a password to finish setting up your account.</p>
        </div>

        <div hlmCardContent class="flex flex-col gap-4">
          @if (error(); as message) {
            <div hlmAlert variant="destructive">
              <ng-icon name="lucideCircleAlert" />
              <p hlmAlertDescription>{{ message }}</p>
            </div>
          }

          <div hlmFieldGroup>
            <div hlmField>
              <label hlmFieldLabel for="invite-name">Name</label>
              <input
                hlmInput
                id="invite-name"
                autocomplete="name"
                [formField]="inviteForm.name"
              />
              <hlm-field-error validator="required">Enter your name.</hlm-field-error>
            </div>

            <div hlmField>
              <label hlmFieldLabel for="invite-password">Password</label>
              <input
                hlmInput
                id="invite-password"
                type="password"
                autocomplete="new-password"
                [formField]="inviteForm.password"
              />
              <p hlmFieldDescription>At least {{ minLength }} characters.</p>
              <hlm-field-error validator="required">Enter a password.</hlm-field-error>
              <hlm-field-error validator="minLength">
                Use at least {{ minLength }} characters.
              </hlm-field-error>
            </div>

            <div hlmField>
              <label hlmFieldLabel for="invite-confirm">Confirm password</label>
              <input
                hlmInput
                id="invite-confirm"
                type="password"
                autocomplete="new-password"
                [formField]="inviteForm.confirmPassword"
              />
              <hlm-field-error validator="required">Confirm your password.</hlm-field-error>
              <hlm-field-error validator="passwordMismatch">
                The passwords don't match.
              </hlm-field-error>
            </div>
          </div>
        </div>

        <div hlmCardFooter>
          <button hlmBtn type="submit" class="w-full" [disabled]="inviteForm().submitting()">
            @if (inviteForm().submitting()) {
              <hlm-spinner aria-label="Creating your account" />
            }
            Create account
          </button>
        </div>
      </form>
    } @else {
      <section hlmCard>
        <div hlmCardHeader>
          <h1 hlmCardTitle>Invitation link not valid</h1>
        </div>
        <div hlmCardContent>
          <div hlmAlert variant="destructive">
            <ng-icon name="lucideCircleAlert" />
            <p hlmAlertDescription>
              This invitation link is invalid, already used or expired. Ask whoever invited you to
              send a new one.
            </p>
          </div>
        </div>
        <div hlmCardFooter>
          <a hlmBtn variant="outline" class="w-full" routerLink="/login">Go to sign in</a>
        </div>
      </section>
    }
  `,
})
export class AcceptInvite {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** The invitation token from the `token` query param. */
  readonly token = input<string>();

  protected readonly minLength = PASSWORD_MIN_LENGTH;
  protected readonly error = signal<string | null>(null);

  private readonly model = signal<AcceptInviteModel>({
    name: '',
    password: '',
    confirmPassword: '',
  });

  protected readonly inviteForm = form(
    this.model,
    (path) => {
      required(path.name);
      required(path.password);
      minLength(path.password, PASSWORD_MIN_LENGTH);
      required(path.confirmPassword);
      validate(path.confirmPassword, ({ value, valueOf }) =>
        value() && value() !== valueOf(path.password)
          ? { kind: 'passwordMismatch' }
          : null,
      );
    },
    { submission: { action: () => this.accept() } },
  );

  private async accept(): Promise<undefined> {
    const token = this.token();
    if (!token) return;
    this.error.set(null);
    const { name, password } = this.model();
    try {
      await this.auth.acceptInvitation({ token, name: name.trim(), password });
    } catch {
      // TODO(api): 404 → invitation no longer valid; 409 → account exists, sign in instead.
      this.error.set('Something went wrong. Please try again.');
      return;
    }
    await this.router.navigateByUrl(DEFAULT_SIGNED_IN_URL);
  }
}

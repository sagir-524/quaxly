import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import { PASSWORD_MIN_LENGTH } from '@quaxly/shared/constants';
import { firstValueFrom } from 'rxjs';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { AuthService } from '../../../core/services/auth.service';
import { httpStatus } from '../../../core/utils/http-error';
import { newPasswordRules } from '../../../core/utils/password-validators';
import { SchemaErrorPipe } from '../../../shared/forms/schema-error.pipe';

type LinkState = 'checking' | 'valid' | 'invalid';

/**
 * Landing page for reset emails (`/reset-password?token=…`). Checks the link on
 * load, then lets the user choose a new password. On success every session is
 * revoked and the user signs in again.
 */
@Component({
  selector: 'app-reset-password',
  imports: [
    FormRoot,
    FormField,
    RouterLink,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmButtonImports,
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPassword {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** The reset token from the `token` query param. */
  readonly token = input<string>();

  protected readonly minLength = PASSWORD_MIN_LENGTH;
  /** Checks the link on load (and whenever the token changes) without using it up. */
  protected readonly verification = rxResource({
    params: () => this.token() || undefined,
    stream: ({ params: token }) => this.auth.verifyPasswordReset(token),
  });
  /** Set when the link stops working between loading the page and submitting. */
  private readonly expiredOnSubmit = signal(false);

  protected readonly linkState = computed<LinkState>(() => {
    if (!this.token() || this.expiredOnSubmit()) return 'invalid';
    if (this.verification.isLoading()) return 'checking';
    // Only a definite "no" hides the form; on network errors let them try.
    const status = httpStatus(this.verification.error());
    return status === 404 || status === 400 ? 'invalid' : 'valid';
  });
  protected readonly error = signal<string | null>(null);

  private readonly model = signal({ password: '', confirmPassword: '' });

  protected readonly resetForm = form(
    this.model,
    (path) => newPasswordRules(path.password, path.confirmPassword),
    { submission: { action: () => this.reset() } },
  );

  private async reset(): Promise<undefined> {
    const token = this.token();
    if (!token) return;
    this.error.set(null);
    try {
      await firstValueFrom(
        this.auth.resetPassword({ token, password: this.model().password }),
      );
    } catch (err) {
      if (httpStatus(err) === 404) {
        this.expiredOnSubmit.set(true);
      } else {
        this.error.set('Something went wrong. Please try again.');
      }
      return;
    }
    await this.router.navigate(['/login'], { queryParams: { reset: 1 } });
  }
}

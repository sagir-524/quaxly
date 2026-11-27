import { Component, inject, input, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideCircleCheck } from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import { type LoginRequest, loginRequestSchema } from '@quaxly/shared';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { AuthService } from '../../../core/services/auth.service';
import { httpStatus } from '../../../core/utils/http-error';
import { safeReturnUrl } from '../../../core/utils/safe-return-url';
import { SchemaErrorPipe } from '../../../shared/forms/schema-error.pipe';

@Component({
  selector: 'app-login',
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
  providers: [provideIcons({ lucideCircleAlert, lucideCircleCheck })],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Where to go after signing in, from the `returnUrl` query param. */
  readonly returnUrl = input<string>();

  /** Set (`?reset=1`) after a successful password reset. */
  readonly reset = input<string>();

  /** Shown above the form when sign-in fails (e.g. the API's 401). */
  protected readonly error = signal<string | null>(null);

  private readonly model = signal<LoginRequest>({ email: '', password: '' });

  protected readonly loginForm = form(
    this.model,
    (path) => {
      // required() marks the inputs as required; the messages come from the shared schema.
      required(path.email);
      required(path.password);
      validateStandardSchema(path, loginRequestSchema);
    },
    { submission: { action: () => this.signIn() } },
  );

  private async signIn(): Promise<undefined> {
    this.error.set(null);
    try {
      await firstValueFrom(this.auth.login(this.model()));
    } catch (err) {
      this.error.set(
        httpStatus(err) === 401
          ? 'Invalid email or password.'
          : 'Something went wrong. Please try again.',
      );
      return;
    }
    await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
  }
}

import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideMailCheck } from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import {
  type ForgotPasswordRequest,
  forgotPasswordRequestSchema,
} from '@quaxly/shared';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { AuthService } from '../../../core/services/auth.service';
import { SchemaErrorPipe } from '../../../shared/forms/schema-error.pipe';

/**
 * Asks for an email and sends a reset link. The confirmation is the same whether
 * or not the email has an account, so the page can't be used to discover accounts.
 */
@Component({
  selector: 'app-forgot-password',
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
  providers: [provideIcons({ lucideCircleAlert, lucideMailCheck })],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);

  protected readonly error = signal<string | null>(null);
  /** The address the link was sent to; switches the page to the confirmation. */
  protected readonly sentTo = signal<string | null>(null);

  private readonly model = signal<ForgotPasswordRequest>({ email: '' });

  protected readonly forgotForm = form(
    this.model,
    (path) => {
      required(path.email);
      validateStandardSchema(path, forgotPasswordRequestSchema);
    },
    { submission: { action: () => this.send() } },
  );

  private async send(): Promise<undefined> {
    this.error.set(null);
    const address = this.model().email.trim();
    try {
      await firstValueFrom(this.auth.forgotPassword({ email: address }));
    } catch {
      this.error.set('Something went wrong. Please try again.');
      return;
    }
    this.sentTo.set(address);
  }

  /** Back to the form to correct the address or send another link. */
  protected startOver(): void {
    this.sentTo.set(null);
  }
}

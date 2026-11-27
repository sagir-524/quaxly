import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import { personNameSchema } from '@quaxly/shared';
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
import { DEFAULT_SIGNED_IN_URL } from '../../../core/utils/safe-return-url';
import { SchemaErrorPipe } from '../../../shared/forms/schema-error.pipe';

interface AcceptInviteModel {
  name: string;
  password: string;
  confirmPassword: string;
}

type InviteState = 'checking' | 'valid' | 'invalid' | 'declined';

/**
 * Landing page for invitation emails (`/accept-invite?token=…`). Verifies the
 * token to show who invited them, then the invitee picks a name and password,
 * or declines (the inviter is notified either way).
 */
@Component({
  selector: 'app-accept-invite',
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
  templateUrl: './accept-invite.html',
  styleUrl: './accept-invite.css',
})
export class AcceptInvite {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** The invitation token from the `token` query param. */
  readonly token = input<string>();

  protected readonly minLength = PASSWORD_MIN_LENGTH;
  /** Verifies the token on load to show who the invitation is from. */
  protected readonly invitation = rxResource({
    params: () => this.token() || undefined,
    stream: ({ params: token }) => this.auth.verifyInvitation(token),
  });
  protected readonly preview = computed(() =>
    this.invitation.hasValue() ? this.invitation.value() : null,
  );
  /** Set when accepting or declining reveals the invitation is no longer valid. */
  private readonly invalidOnSubmit = signal(false);
  private readonly declined = signal(false);
  protected readonly declining = signal(false);

  protected readonly state = computed<InviteState>(() => {
    if (this.declined()) return 'declined';
    if (!this.token() || this.invalidOnSubmit()) return 'invalid';
    if (this.invitation.isLoading()) return 'checking';
    // Only a definite "no" hides the form; on network errors let them try.
    const status = httpStatus(this.invitation.error());
    return status === 404 || status === 400 ? 'invalid' : 'valid';
  });
  protected readonly error = signal<string | null>(null);
  /** Set on 409: an account already exists for this email. */
  protected readonly accountExists = signal(false);

  private readonly model = signal<AcceptInviteModel>({
    name: '',
    password: '',
    confirmPassword: '',
  });

  protected readonly inviteForm = form(
    this.model,
    (path) => {
      required(path.name);
      validateStandardSchema(path.name, personNameSchema);
      newPasswordRules(path.password, path.confirmPassword);
    },
    { submission: { action: () => this.accept() } },
  );

  constructor() {
    // Pre-fill the name the inviter suggested, unless the user typed one already.
    effect(() => {
      const suggested = this.preview()?.name;
      if (suggested && !untracked(this.model).name) {
        this.model.update((m) => ({ ...m, name: suggested }));
      }
    });
  }

  protected async decline(): Promise<void> {
    const token = this.token();
    if (!token || this.declining()) return;
    this.error.set(null);
    this.declining.set(true);
    try {
      await firstValueFrom(this.auth.declineInvitation(token));
      this.declined.set(true);
    } catch (err) {
      if (httpStatus(err) === 404) {
        this.invalidOnSubmit.set(true);
      } else {
        this.error.set('Something went wrong. Please try again.');
      }
    } finally {
      this.declining.set(false);
    }
  }

  private async accept(): Promise<undefined> {
    const token = this.token();
    if (!token) return;
    this.error.set(null);
    this.accountExists.set(false);
    const { name, password } = this.model();
    try {
      await firstValueFrom(
        this.auth.acceptInvitation({ token, name: name.trim(), password }),
      );
    } catch (err) {
      const status = httpStatus(err);
      if (status === 404) {
        this.invalidOnSubmit.set(true);
      } else if (status === 409) {
        this.accountExists.set(true);
      } else {
        this.error.set('Something went wrong. Please try again.');
      }
      return;
    }
    await this.router.navigateByUrl(DEFAULT_SIGNED_IN_URL);
  }
}

import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import {
  emailSchema,
  type Invitation,
  personNameSchema,
} from '@quaxly/shared';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../shared/forms/schema-error.pipe';
import { RolePicker } from '../../components/role-picker/role-picker';
import { InvitationsApiService } from '../../services/invitations-api.service';

interface InviteFormModel {
  email: string;
  /** Empty means "let the invitee choose". */
  name: string;
}

/**
 * Sends an invitation by email, with the roles the new user gets when they accept.
 * Closes with the created invitation.
 */
@Component({
  selector: 'app-invite-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    RolePicker,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './invite-dialog.html',
  styleUrl: './invite-dialog.css',
})
export class InviteDialog {
  private readonly api = inject(InvitationsApiService);
  private readonly dialogRef = inject<BrnDialogRef<Invitation>>(BrnDialogRef);

  protected readonly error = signal<string | null>(null);
  protected readonly roleIds = signal<string[]>([]);

  private readonly model = signal<InviteFormModel>({ email: '', name: '' });

  protected readonly inviteForm = form(
    this.model,
    (path) => {
      required(path.email);
      validateStandardSchema(path.email, emailSchema);
      // Optional, but when given it must be a valid name.
      validateStandardSchema(path.name, ({ value }) =>
        value().trim() ? personNameSchema : undefined,
      );
    },
    { submission: { action: () => this.send() } },
  );

  private async send(): Promise<undefined> {
    this.error.set(null);
    const { email, name } = this.model();
    try {
      const invitation = await firstValueFrom(
        this.api.create({
          email,
          name: name.trim() || undefined,
          roleIds: this.roleIds(),
        }),
      );
      this.dialogRef.close(invitation);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}

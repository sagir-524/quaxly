import { Component, inject, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import type { AdminUser } from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { RolePicker } from '../../components/role-picker/role-picker';
import { UsersApiService } from '../../services/users-api.service';

export interface UserRolesDialogContext {
  readonly user: AdminUser;
}

/** Replaces a user's roles. Closes with the updated user. */
@Component({
  selector: 'app-user-roles-dialog',
  imports: [
    NgIcon,
    RolePicker,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmSpinnerImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './user-roles-dialog.html',
  styleUrl: './user-roles-dialog.css',
})
export class UserRolesDialog {
  private readonly api = inject(UsersApiService);
  private readonly dialogRef = inject<BrnDialogRef<AdminUser>>(BrnDialogRef);
  protected readonly user = injectBrnDialogContext<UserRolesDialogContext>().user;

  protected readonly roleIds = signal(this.user.roles.map((r) => r.id));
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async save(): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const user = await firstValueFrom(
        this.api.setRoles(this.user.id, this.roleIds()),
      );
      this.dialogRef.close(user);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    } finally {
      this.saving.set(false);
    }
  }
}

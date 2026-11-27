import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideEllipsis,
  lucidePencil,
  lucidePlus,
  lucideShield,
  lucideShieldCheck,
  lucideShieldOff,
  lucideTrash2,
} from '@ng-icons/lucide';
import { type Role, ROLE_SORT_COLUMNS } from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { AuthService } from '../../../core/services/auth.service';
import {
  ConfirmDialog,
  type ConfirmDialogContext,
} from '../../../shared/components/confirm-dialog/confirm-dialog';
import { injectOpenDialog } from '../../../shared/components/open-dialog';
import { Can } from '../../../shared/directives/can.directive';
import { ListPagination } from '../../../shared/list/list-pagination/list-pagination';
import { injectListQuery } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import {
  RoleFormDialog,
  type RoleFormDialogContext,
} from '../dialogs/role-form-dialog/role-form-dialog';
import { RolesApiService } from '../services/roles-api.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';

/** Roles: search, filter by status, sort; create, edit, (de)activate and delete. */
@Component({
  selector: 'app-roles',
  imports: [
    PageHeader,
    DatePipe,
    NgIcon,
    Can,
    SearchInput,
    SortHeader,
    ListPagination,
    HlmBadgeImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmEmptyImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTableImports,
  ],
  providers: [
    provideIcons({
      lucideEllipsis,
      lucidePencil,
      lucidePlus,
      lucideShield,
      lucideShieldCheck,
      lucideShieldOff,
      lucideTrash2,
    }),
  ],
  templateUrl: './roles.html',
  styleUrl: './roles.css',
})
export class Roles {
  private readonly auth = inject(AuthService);
  private readonly api = inject(RolesApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: ROLE_SORT_COLUMNS,
    defaultSort: 'name',
    filters: { status: ['active', 'deactivated'] },
  });
  protected readonly roles = this.api.list(() => this.list.params());

  protected readonly canManage = computed(() => this.auth.can('roles.manage'));
  protected readonly skeletonRows = [1, 2, 3, 4];

  /** Why a role can't be deleted, or null when it can. */
  protected deleteBlocker(role: Role): string | null {
    if (role.isSystem) return 'System roles can’t be deleted';
    if (role.userCount) {
      return `Assigned to ${role.userCount} ${role.userCount === 1 ? 'user' : 'users'}`;
    }
    return null;
  }

  protected create(): void {
    this.openForm({});
  }

  protected edit(role: Role): void {
    this.openForm({ role });
  }

  protected toggleStatus(role: Role): void {
    const deactivating = role.status === 'active';
    const affected = role.userCount
      ? ` ${role.userCount} ${role.userCount === 1 ? 'user' : 'users'}`
      : '';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating
        ? `Deactivate “${role.name}”?`
        : `Activate “${role.name}”?`,
      description: deactivating
        ? `${affected ? `The${affected} with this role` : 'Users with this role'} lose its permissions right away. The role stays assigned, so activating it again restores them.`
        : `${affected ? `The${affected} with this role` : 'Users with this role'} get its permissions back right away.`,
      confirmLabel: deactivating ? 'Deactivate role' : 'Activate role',
      destructive: deactivating,
      action: () => this.api.setStatus(role.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${role.name}” was deactivated.`
          : `“${role.name}” was activated.`,
      );
      this.roles.reload();
    });
  }

  protected delete(role: Role): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Delete “${role.name}”?`,
      description:
        'This can’t be undone. Pending invitations that include this role will no longer grant it.',
      confirmLabel: 'Delete role',
      destructive: true,
      action: () => this.api.delete(role.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${role.name}” was deleted.`);
      this.roles.reload();
    });
  }

  private openForm(context: RoleFormDialogContext): void {
    this.openDialog<Role, RoleFormDialogContext>(RoleFormDialog, context, {
      contentClass: 'sm:max-w-xl',
    }).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.role
          ? `“${saved.name}” was updated.`
          : `“${saved.name}” was created.`,
      );
      this.roles.reload();
    });
  }
}

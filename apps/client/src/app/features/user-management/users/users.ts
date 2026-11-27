import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideEllipsis,
  lucideShieldCheck,
  lucideUserCheck,
  lucideUsers,
  lucideUserX,
} from '@ng-icons/lucide';
import { type AdminUser, USER_SORT_COLUMNS } from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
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
import { injectListQuery, isUuid } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import {
  UserRolesDialog,
  type UserRolesDialogContext,
} from '../dialogs/user-roles-dialog/user-roles-dialog';
import { RolesApiService } from '../services/roles-api.service';
import { UsersApiService } from '../services/users-api.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';

/** Users: search, filter by status and role, sort; enable/disable and set roles. */
@Component({
  selector: 'app-users',
  imports: [
    PageHeader,
    DatePipe,
    NgIcon,
    Can,
    SearchInput,
    SortHeader,
    ListPagination,
    HlmAvatarImports,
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
      lucideShieldCheck,
      lucideUserCheck,
      lucideUsers,
      lucideUserX,
    }),
  ],
  templateUrl: './users.html',
  styleUrl: './users.css',
})
export class Users {
  private readonly auth = inject(AuthService);
  private readonly api = inject(UsersApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: USER_SORT_COLUMNS,
    defaultSort: 'name',
    filters: { status: ['active', 'disabled'], roleId: isUuid },
  });
  protected readonly users = this.api.list(() => this.list.params());

  /** The role filter needs the role list, which needs `roles.view`. */
  protected readonly canFilterByRole = computed(() =>
    this.auth.can('roles.view'),
  );
  protected readonly roles = inject(RolesApiService).allRoles(() =>
    this.canFilterByRole(),
  );

  protected readonly canManage = computed(() => this.auth.can('users.manage'));
  private readonly myId = computed(() => this.auth.user()?.id);

  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  /** Superadmins and your own account can't be changed here. */
  protected isEditable(user: AdminUser): boolean {
    return !user.isSuperadmin && user.id !== this.myId();
  }

  protected isMe(user: AdminUser): boolean {
    return user.id === this.myId();
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  }

  protected manageRoles(user: AdminUser): void {
    this.openDialog<AdminUser, UserRolesDialogContext>(
      UserRolesDialog,
      { user },
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((updated) => {
      if (!updated) return;
      toast.success(`Roles updated for ${updated.name}.`);
      this.users.reload();
    });
  }

  protected toggleStatus(user: AdminUser): void {
    const disabling = user.status === 'active';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: disabling ? `Disable ${user.name}?` : `Enable ${user.name}?`,
      description: disabling
        ? 'They will be signed out everywhere and won\'t be able to sign in until enabled again.'
        : 'They will be able to sign in again with their existing password.',
      confirmLabel: disabling ? 'Disable user' : 'Enable user',
      destructive: disabling,
      action: () => this.api.setStatus(user.id, !disabling),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        disabling ? `${user.name} was disabled.` : `${user.name} was enabled.`,
      );
      this.users.reload();
    });
  }
}

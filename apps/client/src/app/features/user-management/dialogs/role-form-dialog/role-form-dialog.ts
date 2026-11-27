import { Component, computed, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideLock } from '@ng-icons/lucide';
import {
  expandPermissions,
  type Permission,
  PERMISSION_KEYS,
  PERMISSIONS,
  requiredBy,
  type Role,
  type SaveRoleRequest,
  saveRoleRequestSchema,
} from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../shared/forms/schema-error.pipe';
import { RolesApiService } from '../../services/roles-api.service';

export interface RoleFormDialogContext {
  /** Edit this role; omit to create one. */
  readonly role?: Role;
}

/** The form's model: the request, with the description always a string (it's a textarea). */
interface RoleFormModel extends SaveRoleRequest {
  description: string;
  permissions: Permission[];
}

interface PermissionGroup {
  readonly name: string;
  readonly permissions: readonly Permission[];
}

/** Catalogue grouped for display, in catalogue order. */
const GROUPS: readonly PermissionGroup[] = PERMISSION_KEYS.reduce<
  PermissionGroup[]
>((groups, key) => {
  const name = PERMISSIONS[key].group;
  const group = groups.find((g) => g.name === name);
  if (group) (group.permissions as Permission[]).push(key);
  else groups.push({ name, permissions: [key] });
  return groups;
}, []);

/**
 * Create or edit a role. Ticking a permission also ticks what it depends on
 * (e.g. "Manage roles" needs "View roles"); a permission another ticked one needs
 * stays locked until that one is unticked. Closes with the saved role.
 */
@Component({
  selector: 'app-role-form-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert, lucideLock })],
  templateUrl: './role-form-dialog.html',
  styleUrl: './role-form-dialog.css',
})
export class RoleFormDialog {
  private readonly api = inject(RolesApiService);
  private readonly dialogRef = inject<BrnDialogRef<Role>>(BrnDialogRef);
  private readonly ctx = injectBrnDialogContext<RoleFormDialogContext>();

  protected readonly editing = this.ctx.role;
  protected readonly groups = GROUPS;
  protected readonly catalogue = PERMISSIONS;
  protected readonly error = signal<string | null>(null);

  private readonly model = signal<RoleFormModel>({
    name: this.ctx.role?.name ?? '',
    description: this.ctx.role?.description ?? '',
    permissions: expandPermissions(this.ctx.role?.permissions ?? []),
  });

  protected readonly roleForm = form(
    this.model,
    (path) => {
      required(path.name);
      validateStandardSchema(path, saveRoleRequestSchema);
    },
    { submission: { action: () => this.save() } },
  );

  private readonly selected = computed(() => this.model().permissions);

  /** For each locked permission: the labels of the ticked permissions needing it. */
  private readonly lockedBy = computed(() => {
    const selected = this.selected();
    const map = new Map<Permission, string>();
    for (const p of selected) {
      const needers = requiredBy(p, selected);
      if (needers.length) {
        map.set(p, needers.map((n) => PERMISSIONS[n].label).join(', '));
      }
    }
    return map;
  });

  protected isSelected(p: Permission): boolean {
    return this.selected().includes(p);
  }

  protected lockedReason(p: Permission): string | undefined {
    return this.lockedBy().get(p);
  }

  protected toggle(p: Permission, checked: boolean): void {
    this.model.update((m) => ({
      ...m,
      permissions: checked
        ? expandPermissions([...m.permissions, p])
        : this.lockedBy().has(p)
          ? m.permissions
          : m.permissions.filter((x) => x !== p),
    }));
    this.roleForm.permissions().markAsTouched();
  }

  private async save(): Promise<undefined> {
    this.error.set(null);
    const body = this.model();
    try {
      const role = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, body)
          : this.api.create(body),
      );
      this.dialogRef.close(role);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}

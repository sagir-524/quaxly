import { Component, computed, inject, input, model } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RolesApiService } from '../../services/roles-api.service';

/**
 * Checkbox list of roles. Active roles can be picked; a deactivated role only shows
 * when it's already selected (so saving doesn't silently drop it), marked as such.
 */
@Component({
  selector: 'app-role-picker',
  imports: [
    HlmBadgeImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmSkeletonImports,
  ],
  templateUrl: './role-picker.html',
  styleUrl: './role-picker.css',
})
export class RolePicker {
  /** Selected role ids. */
  readonly selected = model.required<string[]>();
  readonly legend = input('Roles');
  readonly idPrefix = input('role');

  protected readonly roles = inject(RolesApiService).allRoles();

  protected readonly options = computed(() => {
    if (!this.roles.hasValue()) return [];
    const selected = this.selected();
    return (this.roles.value()?.items ?? []).filter(
      (r) => r.status === 'active' || selected.includes(r.id),
    );
  });

  protected isSelected(id: string): boolean {
    return this.selected().includes(id);
  }

  protected toggle(id: string, checked: boolean): void {
    this.selected.update((ids) =>
      checked ? [...new Set([...ids, id])] : ids.filter((i) => i !== id),
    );
  }
}

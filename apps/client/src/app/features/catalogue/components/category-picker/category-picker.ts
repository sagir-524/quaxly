import { Component, computed, inject, input, model } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { CategoriesApiService } from '../../categories/categories-api.service';
import { categoryTree } from '../../categories/category-tree';

/**
 * Checkbox list of categories, indented as a tree. Active categories can be picked;
 * a deactivated one only shows when it's already selected (so saving doesn't
 * silently drop it), marked as such.
 */
@Component({
  selector: 'app-category-picker',
  imports: [
    HlmBadgeImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmSkeletonImports,
  ],
  templateUrl: './category-picker.html',
  styleUrl: './category-picker.css',
})
export class CategoryPicker {
  /** Selected category ids. */
  readonly selected = model.required<string[]>();
  readonly legend = input('Categories');
  readonly idPrefix = input('category');

  protected readonly categories = inject(CategoriesApiService).all();

  protected readonly options = computed(() => {
    const selected = this.selected();
    return categoryTree(this.categories.value()?.items ?? []).filter(
      (n) => n.category.status === 'active' || selected.includes(n.category.id),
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

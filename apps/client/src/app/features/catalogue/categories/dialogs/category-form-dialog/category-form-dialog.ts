import { Component, computed, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import { type Category, saveCategoryRequestSchema } from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { CategoriesApiService } from '../../categories-api.service';
import { categoryTree, subtreeIds } from '../../category-tree';

export interface CategoryFormDialogContext {
  /** Edit this category; omit to create one. */
  readonly category?: Category;
  /** Preselected parent when creating. */
  readonly parentId?: string | null;
}

/** Form model: every field is a string; '' parent means top level. */
interface CategoryFormModel {
  name: string;
  parentId: string;
  description: string;
}

const schema = saveCategoryRequestSchema.shape;

/** Create or edit a category. Closes with the saved category. */
@Component({
  selector: 'app-category-form-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './category-form-dialog.html',
  styleUrl: './category-form-dialog.css',
})
export class CategoryFormDialog {
  private readonly api = inject(CategoriesApiService);
  private readonly dialogRef = inject<BrnDialogRef<Category>>(BrnDialogRef);
  private readonly ctx = injectBrnDialogContext<CategoryFormDialogContext>();

  protected readonly editing = this.ctx.category;
  protected readonly error = signal<string | null>(null);
  protected readonly categories = this.api.all();

  /**
   * Possible parents in tree order: active ones (plus the current parent), never
   * the category itself or one of its subcategories.
   */
  protected readonly parentOptions = computed(() => {
    const items = this.categories.value()?.items ?? [];
    const excluded = this.editing
      ? subtreeIds(items, this.editing.id)
      : new Set<string>();
    const current = this.editing?.parentId ?? this.ctx.parentId;
    return categoryTree(items).filter(
      (n) =>
        !excluded.has(n.category.id) &&
        (n.category.status === 'active' || n.category.id === current),
    );
  });

  private readonly model = signal<CategoryFormModel>({
    name: this.editing?.name ?? '',
    parentId: (this.editing ? this.editing.parentId : this.ctx.parentId) ?? '',
    description: this.editing?.description ?? '',
  });

  protected readonly categoryForm = form(
    this.model,
    (path) => {
      required(path.name);
      validateStandardSchema(path.name, schema.name);
      validateStandardSchema(path.description, schema.description);
    },
    { submission: { action: () => this.save() } },
  );

  protected indent(depth: number): string {
    return '   '.repeat(depth);
  }

  private async save(): Promise<undefined> {
    this.error.set(null);
    const { parentId, ...rest } = this.model();
    const body = { ...rest, parentId: parentId || null };
    try {
      const category = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, body)
          : this.api.create(body),
      );
      this.dialogRef.close(category);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}

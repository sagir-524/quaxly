import type { ComponentType } from '@angular/cdk/portal';
import { inject } from '@angular/core';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { first, type Observable } from 'rxjs';

/**
 * Returns a function that opens `component` in a dialog with `context` (read in the
 * component with `injectBrnDialogContext()`), and emits once with the value the
 * dialog closes with (undefined when dismissed). Call in an injection context.
 */
export function injectOpenDialog() {
  const dialogs = inject(HlmDialogService);
  return <TResult, TContext extends object>(
    component: ComponentType<unknown>,
    context: TContext,
    options: { contentClass?: string } = {},
  ): Observable<TResult | undefined> =>
    dialogs
      .open<TResult, TContext>(component, {
        context,
        contentClass: options.contentClass,
      })
      .closed$.pipe(first());
}

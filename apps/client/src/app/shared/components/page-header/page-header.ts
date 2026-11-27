import { Component, input } from '@angular/core';

/**
 * Page title with an optional description and actions. Project the actions
 * (e.g. a "Create" button) as content, so the page keeps its own click handler:
 *
 * ```html
 * <app-page-header title="Brands" description="…">
 *   <button hlmBtn (click)="create()">Create brand</button>
 * </app-page-header>
 * ```
 */
@Component({
  selector: 'app-page-header',
  host: {
    class: 'block',
    // `title` is also a native attribute: don't show it as a tooltip on the host.
    '[attr.title]': 'null',
  },
  templateUrl: './page-header.html',
  styleUrl: './page-header.css',
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly description = input<string>();
  /** Id for the `<h1>`, for `aria-labelledby` on the page's section. */
  readonly titleId = input<string>();
}

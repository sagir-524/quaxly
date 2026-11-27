import { Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowDown, lucideArrowUp, lucideArrowUpDown } from '@ng-icons/lucide';
import type { ListQuery } from '../list-query';

/**
 * A sortable column header: `<th hlmTh appSortHeader="name" [list]="list">Name</th>`.
 * Sets `aria-sort` on the header cell and toggles the list's sort on click.
 */
@Component({
  // Attribute selector on purpose: aria-sort must sit on the header cell itself.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'th[appSortHeader]',
  imports: [NgIcon],
  providers: [provideIcons({ lucideArrowDown, lucideArrowUp, lucideArrowUpDown })],
  host: {
    '[attr.aria-sort]': 'ariaSort()',
  },
  templateUrl: './sort-header.html',
  styleUrl: './sort-header.css',
})
export class SortHeader {
  readonly column = input.required<string>({ alias: 'appSortHeader' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly list = input.required<ListQuery<any, any>>();

  protected readonly active = computed(
    () => this.list().sort() === this.column(),
  );

  protected readonly ariaSort = computed(() =>
    this.active()
      ? this.list().order() === 'asc'
        ? 'ascending'
        : 'descending'
      : 'none',
  );

  protected readonly icon = computed(() =>
    !this.active()
      ? 'lucideArrowUpDown'
      : this.list().order() === 'asc'
        ? 'lucideArrowUp'
        : 'lucideArrowDown',
  );

  protected toggle(): void {
    this.list().toggleSort(this.column());
  }
}

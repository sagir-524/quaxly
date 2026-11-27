import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch } from '@ng-icons/lucide';
import { HlmInputImports } from '@spartan-ng/helm/input';

/** Search box that reports what was typed once the user pauses (300 ms). */
@Component({
  selector: 'app-search-input',
  imports: [NgIcon, HlmInputImports],
  providers: [provideIcons({ lucideSearch })],
  templateUrl: './search-input.html',
  styleUrl: './search-input.css',
})
export class SearchInput {
  /** Current search (e.g. from the URL). */
  readonly value = input('');
  readonly label = input.required<string>();
  readonly placeholder = input('Search…');
  readonly searchChange = output<string>();

  protected readonly draft = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Follow outside changes (back/forward, cleared filters).
    effect(() => {
      const value = this.value();
      untracked(() => this.draft.set(value));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected onInput(value: string): void {
    this.draft.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.searchChange.emit(value), 300);
  }
}

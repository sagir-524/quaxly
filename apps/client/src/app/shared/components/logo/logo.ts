import { Component, input } from '@angular/core';

/**
 * The Quaxly logo: a rounded mark, plus the wordmark in the `full` variant.
 * Placeholder artwork until there is a real logo asset.
 */
@Component({
  selector: 'app-logo',
  host: { class: 'inline-flex items-center gap-2' },
  templateUrl: './logo.html',
  styleUrl: './logo.css',
})
export class Logo {
  readonly variant = input<'full' | 'mark'>('full');
}

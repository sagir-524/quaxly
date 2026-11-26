import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMonitor, lucideMoon, lucideSun } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { ThemeMode, ThemeService } from '../../../core/services/theme.service';

interface ThemeOption {
  readonly mode: ThemeMode;
  readonly label: string;
  readonly icon: string;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { mode: 'light', label: 'Light', icon: 'lucideSun' },
  { mode: 'dark', label: 'Dark', icon: 'lucideMoon' },
  { mode: 'system', label: 'System', icon: 'lucideMonitor' },
];

/** Icon button that opens a menu to pick light, dark or system color mode. */
@Component({
  selector: 'app-theme-toggle',
  imports: [HlmButtonImports, HlmDropdownMenuImports, NgIcon],
  providers: [provideIcons({ lucideSun, lucideMoon, lucideMonitor })],
  templateUrl: './theme-toggle.html',
  styleUrl: './theme-toggle.css',
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly options = THEME_OPTIONS;

  /** The trigger shows the theme currently on screen: sun or moon. */
  protected readonly triggerIcon = computed(() =>
    this.theme.resolved() === 'dark' ? 'lucideMoon' : 'lucideSun',
  );

  protected readonly currentLabel = computed(
    () => THEME_OPTIONS.find((o) => o.mode === this.theme.mode())?.label ?? '',
  );
}

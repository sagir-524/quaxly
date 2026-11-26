import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMonitor, lucideMoon, lucideSun } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { ThemeMode, ThemeService } from './theme.service';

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
  template: `
    <button
      hlmBtn
      variant="ghost"
      size="icon"
      align="end"
      [hlmDropdownMenuTrigger]="menu"
      [attr.aria-label]="'Color mode: ' + currentLabel()"
    >
      <ng-icon [name]="triggerIcon()" />
    </button>

    <ng-template #menu>
      <hlm-dropdown-menu class="w-36">
        <hlm-dropdown-menu-group>
          <hlm-dropdown-menu-label>Color mode</hlm-dropdown-menu-label>
          @let mode = theme.mode();
          @for (option of options; track option.mode) {
            <button
              hlmDropdownMenuRadio
              [checked]="mode === option.mode"
              (triggered)="theme.setMode(option.mode)"
            >
              <ng-icon [name]="option.icon" />
              {{ option.label }}
              <hlm-dropdown-menu-radio-indicator />
            </button>
          }
        </hlm-dropdown-menu-group>
      </hlm-dropdown-menu>
    </ng-template>
  `,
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

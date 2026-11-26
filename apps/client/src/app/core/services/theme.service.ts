import {
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  inject,
  PLATFORM_ID,
  Service,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** Keep in sync with the inline no-flash script in `src/index.html`. */
export const THEME_STORAGE_KEY = 'quaxly-theme';

const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Owns the color mode. The user picks light, dark or system (the default), and
 * the choice is persisted to localStorage. The service toggles the `dark` class
 * on <html> and follows OS changes while in system mode.
 *
 * The inline script in index.html applies the stored mode before first paint,
 * so this service only keeps it in sync afterwards. On the server it does nothing.
 */
@Service()
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly mediaQuery = this.isBrowser
    ? this.document.defaultView?.matchMedia?.(DARK_QUERY)
    : undefined;

  private readonly systemPrefersDark = signal(
    this.mediaQuery?.matches ?? false,
  );
  private readonly modeState = signal<ThemeMode>(this.readStoredMode());

  /** The mode the user picked. */
  readonly mode = this.modeState.asReadonly();

  /** The theme actually shown, with `system` resolved against the OS. */
  readonly resolved = computed<ResolvedTheme>(() => {
    const mode = this.modeState();
    if (mode !== 'system') return mode;
    return this.systemPrefersDark() ? 'dark' : 'light';
  });

  constructor() {
    if (!this.isBrowser) return;

    const onSystemChange = (event: MediaQueryListEvent) =>
      this.systemPrefersDark.set(event.matches);
    this.mediaQuery?.addEventListener('change', onSystemChange);
    inject(DestroyRef).onDestroy(() =>
      this.mediaQuery?.removeEventListener('change', onSystemChange),
    );

    effect(() => {
      this.document.documentElement.classList.toggle(
        'dark',
        this.resolved() === 'dark',
      );
    });

    effect(() => this.writeStoredMode(this.modeState()));
  }

  setMode(mode: ThemeMode): void {
    this.modeState.set(mode);
  }

  private readStoredMode(): ThemeMode {
    if (!this.isBrowser) return 'system';
    try {
      const stored =
        this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return THEME_MODES.find((mode) => mode === stored) ?? 'system';
    } catch {
      // Storage can be unavailable (private mode, blocked site data).
      return 'system';
    }
  }

  private writeStoredMode(mode: ThemeMode): void {
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Storage is unavailable, so the choice lasts only for this session.
    }
  }
}

import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

type ChangeListener = (event: MediaQueryListEvent) => void;

/** Minimal controllable stand-in for `matchMedia('(prefers-color-scheme: dark)')`. */
function mockSystemTheme(prefersDark: boolean) {
  const listeners = new Set<ChangeListener>();
  const query = {
    matches: prefersDark,
    addEventListener: (_: string, listener: ChangeListener) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: ChangeListener) =>
      listeners.delete(listener),
  };
  vi.spyOn(window, 'matchMedia').mockReturnValue(
    query as unknown as MediaQueryList,
  );
  return {
    change(matches: boolean) {
      query.matches = matches;
      listeners.forEach((listener) =>
        listener({ matches } as MediaQueryListEvent),
      );
    },
  };
}

const isDark = () => document.documentElement.classList.contains('dark');

describe('ThemeService', () => {
  beforeEach(() => {
    // jsdom has no matchMedia; define it so it can be spied on.
    window.matchMedia ??= (() => null) as unknown as typeof window.matchMedia;
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => vi.restoreAllMocks());

  it('defaults to system and follows the OS preference', () => {
    const system = mockSystemTheme(true);
    const service = TestBed.inject(ThemeService);
    TestBed.tick();

    expect(service.mode()).toBe('system');
    expect(service.resolved()).toBe('dark');
    expect(isDark()).toBe(true);

    system.change(false);
    TestBed.tick();
    expect(service.resolved()).toBe('light');
    expect(isDark()).toBe(false);
  });

  it('restores a stored mode and ignores the OS preference', () => {
    mockSystemTheme(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const service = TestBed.inject(ThemeService);
    TestBed.tick();

    expect(service.mode()).toBe('light');
    expect(isDark()).toBe(false);
  });

  it('falls back to system for an invalid stored value', () => {
    mockSystemTheme(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(TestBed.inject(ThemeService).mode()).toBe('system');
  });

  it('applies and persists an explicit choice', () => {
    mockSystemTheme(false);
    const service = TestBed.inject(ThemeService);

    service.setMode('dark');
    TestBed.tick();

    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('does nothing on the server', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia');
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
    const service = TestBed.inject(ThemeService);

    service.setMode('dark');
    TestBed.tick();

    expect(service.resolved()).toBe('dark');
    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(matchMedia).not.toHaveBeenCalled();
  });
});

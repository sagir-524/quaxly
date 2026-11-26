import { TestBed } from '@angular/core/testing';
import { ThemeToggle } from './theme-toggle';
import { ThemeService } from '../../../core/services/theme.service';

describe('ThemeToggle', () => {
  beforeEach(() => {
    // jsdom has no matchMedia.
    window.matchMedia ??= ((query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList) as typeof window.matchMedia;
    localStorage.clear();
  });

  async function render() {
    const fixture = TestBed.createComponent(ThemeToggle);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      host,
      trigger: host.querySelector('button') as HTMLButtonElement,
    };
  }

  it('labels the trigger with the current mode', async () => {
    const { fixture, trigger } = await render();
    expect(trigger.getAttribute('aria-label')).toBe('Color mode: System');

    TestBed.inject(ThemeService).setMode('dark');
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-label')).toBe('Color mode: Dark');
  });

  it('opens a menu and switches the mode', async () => {
    const { fixture, trigger } = await render();
    trigger.click();
    await fixture.whenStable();

    const items = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="dropdown-menu-radio-item"]',
      ),
    );
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'Light',
      'Dark',
      'System',
    ]);

    items[1].click();
    await fixture.whenStable();
    expect(TestBed.inject(ThemeService).mode()).toBe('dark');
  });
});

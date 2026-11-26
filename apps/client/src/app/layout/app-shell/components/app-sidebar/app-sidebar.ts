import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLayoutDashboard } from '@ng-icons/lucide';
import { HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { Logo } from '../../../../shared/components/logo/logo';

interface NavItem {
  readonly label: string;
  readonly path: string;
  readonly icon: string;
}

/** Add new top-level pages here (and register their icon below). */
const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: 'lucideLayoutDashboard' },
];

/**
 * The app's left navigation. On desktop it collapses to an icon rail, where
 * items show their label as a tooltip; on mobile it opens as a sheet.
 */
@Component({
  selector: 'app-sidebar',
  imports: [HlmSidebarImports, RouterLink, RouterLinkActive, NgIcon, Logo],
  providers: [provideIcons({ lucideLayoutDashboard })],
  // Let <hlm-sidebar> sit directly in the wrapper's flex row.
  host: { class: 'contents' },
  templateUrl: './app-sidebar.html',
  styleUrl: './app-sidebar.css',
})
export class AppSidebar {
  private readonly sidebar = inject(HlmSidebarService);

  protected readonly navItems = NAV_ITEMS;

  /** The icon rail only exists on desktop; the mobile sheet always shows the full logo. */
  protected readonly collapsed = computed(
    () => this.sidebar.state() === 'collapsed' && !this.sidebar.isMobile(),
  );
}

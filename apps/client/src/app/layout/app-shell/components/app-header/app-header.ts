import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMenu } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { ThemeToggle } from '../../../../shared/components/theme-toggle/theme-toggle';
import { Breadcrumbs } from '../breadcrumbs/breadcrumbs';
import { NotificationBell } from '../notification-bell/notification-bell';
import { UserMenu } from '../user-menu/user-menu';

/** Top bar of the app shell: sidebar toggle and breadcrumb on the left, actions on the right. */
@Component({
  selector: 'app-header',
  imports: [
    HlmButtonImports,
    HlmSeparatorImports,
    NgIcon,
    Breadcrumbs,
    ThemeToggle,
    NotificationBell,
    UserMenu,
  ],
  providers: [provideIcons({ lucideMenu })],
  host: {
    class:
      'bg-background/95 supports-backdrop-filter:bg-background/80 sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur',
  },
  templateUrl: './app-header.html',
  styleUrl: './app-header.css',
})
export class AppHeader {
  protected readonly sidebar = inject(HlmSidebarService);

  protected readonly expanded = computed(() =>
    this.sidebar.isMobile() ? this.sidebar.openMobile() : this.sidebar.open(),
  );

  protected readonly toggleLabel = computed(() =>
    this.expanded() ? 'Collapse sidebar' : 'Expand sidebar',
  );
}

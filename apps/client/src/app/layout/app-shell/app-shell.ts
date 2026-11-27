import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmToasterImports } from '@spartan-ng/helm/sonner';
import { PermissionSyncService } from '../../core/services/permission-sync.service';
import { ThemeService } from '../../core/services/theme.service';
import { AppHeader } from './components/app-header/app-header';
import { AppSidebar } from './components/app-sidebar/app-sidebar';

/**
 * Layout for signed-in pages: collapsible sidebar on the left, header and page content
 * on the right. Hosts the toaster for live notifications.
 */
@Component({
  selector: 'app-shell',
  imports: [
    HlmSidebarImports,
    HlmToasterImports,
    RouterOutlet,
    AppSidebar,
    AppHeader,
  ],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
})
export class AppShell {
  protected readonly theme = inject(ThemeService).resolved;

  constructor() {
    // Live permission updates for as long as someone is signed in.
    inject(PermissionSyncService);
  }
}

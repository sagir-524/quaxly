import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { AppHeader } from './components/app-header/app-header';
import { AppSidebar } from './components/app-sidebar/app-sidebar';

/** Layout for signed-in pages: collapsible sidebar on the left, header and page content on the right. */
@Component({
  selector: 'app-shell',
  imports: [HlmSidebarImports, RouterOutlet, AppSidebar, AppHeader],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
})
export class AppShell {}

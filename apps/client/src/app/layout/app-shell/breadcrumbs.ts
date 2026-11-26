import { Component, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { HlmBreadcrumbImports } from '@spartan-ng/helm/breadcrumb';
import { BreadcrumbService } from './breadcrumb.service';

/** The header's breadcrumb trail. The last item is the current page. */
@Component({
  selector: 'app-breadcrumbs',
  imports: [HlmBreadcrumbImports, NgIcon],
  providers: [provideIcons({ lucideChevronRight })],
  templateUrl: './breadcrumbs.html',
  styleUrl: './breadcrumbs.css',
})
export class Breadcrumbs {
  protected readonly breadcrumbs = inject(BreadcrumbService).breadcrumbs;
}

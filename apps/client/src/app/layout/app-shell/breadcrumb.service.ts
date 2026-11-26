import { inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

export interface Breadcrumb {
  readonly label: string;
  /** Absolute URL of the route that declared the breadcrumb. */
  readonly url: string;
}

/**
 * Builds the breadcrumb trail from the active route tree. A route opts in by
 * declaring `data: { breadcrumb: 'Label' }`; routes without one are skipped.
 */
@Service()
export class BreadcrumbService {
  private readonly router = inject(Router);

  readonly breadcrumbs = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => buildBreadcrumbs(this.router.routerState.snapshot.root)),
    ),
    { initialValue: buildBreadcrumbs(this.router.routerState.snapshot.root) },
  );
}

export function buildBreadcrumbs(root: ActivatedRouteSnapshot): Breadcrumb[] {
  const trail: Breadcrumb[] = [];
  const segments: string[] = [];

  for (
    let route: ActivatedRouteSnapshot | null = root;
    route;
    route = route.firstChild
  ) {
    segments.push(...route.url.map((segment) => segment.path));
    // Read from routeConfig so a parent's breadcrumb isn't inherited by its children.
    const label: unknown = route.routeConfig?.data?.['breadcrumb'];
    if (typeof label === 'string' && label) {
      trail.push({ label, url: '/' + segments.join('/') });
    }
  }
  return trail;
}

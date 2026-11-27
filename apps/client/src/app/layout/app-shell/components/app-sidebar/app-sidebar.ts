import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeftRight,
  lucideBox,
  lucideBoxes,
  lucideChevronRight,
  lucideFolderTree,
  lucideLibrary,
  lucideLayoutDashboard,
  lucideMail,
  lucidePackage,
  lucideShieldCheck,
  lucideTag,
  lucideTruck,
  lucideUserCog,
  lucideUsers,
  lucideWarehouse,
} from '@ng-icons/lucide';
import type { Permission } from '@quaxly/shared';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { AuthService } from '../../../../core/services/auth.service';
import { Logo } from '../../../../shared/components/logo/logo';

interface NavLink {
  readonly kind: 'link';
  readonly label: string;
  readonly path: string;
  readonly icon: string;
  /** Hidden unless the user holds it. Keep in sync with the route's `data.permissions`. */
  readonly permission?: Permission;
}

interface NavGroup {
  readonly kind: 'group';
  readonly label: string;
  readonly icon: string;
  /** URL prefix of the children: the group starts expanded while one is active. */
  readonly basePath: string;
  readonly children: readonly NavLink[];
}

type NavEntry = NavLink | NavGroup;

/** Add new pages here (and register their icon below). */
const NAV: readonly NavEntry[] = [
  {
    kind: 'link',
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'lucideLayoutDashboard',
  },
  {
    kind: 'group',
    label: 'User Management',
    icon: 'lucideUserCog',
    basePath: '/user-management',
    children: [
      {
        kind: 'link',
        label: 'Users',
        path: '/user-management/users',
        icon: 'lucideUsers',
        permission: 'users.view',
      },
      {
        kind: 'link',
        label: 'Invitations',
        path: '/user-management/invitations',
        icon: 'lucideMail',
        permission: 'invitations.view',
      },
      {
        kind: 'link',
        label: 'Roles',
        path: '/user-management/roles',
        icon: 'lucideShieldCheck',
        permission: 'roles.view',
      },
    ],
  },
  {
    kind: 'group',
    label: 'Inventory',
    icon: 'lucidePackage',
    basePath: '/inventory',
    children: [
      {
        kind: 'link',
        label: 'Stock',
        path: '/inventory/stock',
        icon: 'lucideBoxes',
        permission: 'stock.view',
      },
      {
        kind: 'link',
        label: 'Transfers',
        path: '/inventory/transfers',
        icon: 'lucideArrowLeftRight',
        permission: 'stock-transfers.view',
      },
      {
        kind: 'link',
        label: 'Warehouses',
        path: '/inventory/warehouses',
        icon: 'lucideWarehouse',
        permission: 'warehouses.view',
      },
      {
        kind: 'link',
        label: 'Brands',
        path: '/inventory/brands',
        icon: 'lucideTag',
        permission: 'brands.view',
      },
      {
        kind: 'link',
        label: 'Suppliers',
        path: '/inventory/suppliers',
        icon: 'lucideTruck',
        permission: 'suppliers.view',
      },
    ],
  },
  {
    kind: 'group',
    label: 'Catalogue',
    icon: 'lucideLibrary',
    basePath: '/catalogue',
    children: [
      {
        kind: 'link',
        label: 'Products',
        path: '/catalogue/products',
        icon: 'lucideBox',
        permission: 'products.view',
      },
      {
        kind: 'link',
        label: 'Categories',
        path: '/catalogue/categories',
        icon: 'lucideFolderTree',
        permission: 'products.view',
      },
    ],
  },
];

/**
 * The app's left navigation. Shows only the pages the user may open, and updates
 * live when their permissions change. On desktop it collapses to an icon rail,
 * where items show their label as a tooltip; on mobile it opens as a sheet.
 */
@Component({
  selector: 'app-sidebar',
  imports: [
    HlmSidebarImports,
    HlmCollapsibleImports,
    RouterLink,
    RouterLinkActive,
    NgIcon,
    Logo,
  ],
  providers: [
    provideIcons({
      lucideArrowLeftRight,
      lucideBox,
      lucideBoxes,
      lucideChevronRight,
      lucideFolderTree,
      lucideLibrary,
      lucideLayoutDashboard,
      lucideMail,
      lucidePackage,
      lucideShieldCheck,
      lucideTag,
      lucideTruck,
      lucideUserCog,
      lucideUsers,
      lucideWarehouse,
    }),
  ],
  // Let <hlm-sidebar> sit directly in the wrapper's flex row.
  host: { class: 'contents' },
  templateUrl: './app-sidebar.html',
  styleUrl: './app-sidebar.css',
})
export class AppSidebar {
  private readonly sidebar = inject(HlmSidebarService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Links the user may open; groups without any such child are dropped. */
  protected readonly navItems = computed(() => {
    const allowed = (link: NavLink) =>
      !link.permission || this.auth.can(link.permission);
    const visible: NavEntry[] = [];
    for (const entry of NAV) {
      if (entry.kind === 'link') {
        if (allowed(entry)) visible.push(entry);
        continue;
      }
      const children = entry.children.filter(allowed);
      if (children.length) visible.push({ ...entry, children });
    }
    return visible;
  });

  /** Expanded groups, by label. Starts with the group of the current page open. */
  private readonly expanded = signal<ReadonlySet<string>>(
    new Set(
      NAV.filter(
        (e) => e.kind === 'group' && this.router.url.startsWith(e.basePath),
      ).map((e) => e.label),
    ),
  );

  /** The icon rail only exists on desktop; the mobile sheet always shows the full logo. */
  protected readonly collapsed = computed(
    () => this.sidebar.state() === 'collapsed' && !this.sidebar.isMobile(),
  );

  protected isExpanded(group: NavGroup): boolean {
    return this.expanded().has(group.label);
  }

  protected setExpanded(group: NavGroup, open: boolean): void {
    this.expanded.update((set) => {
      const next = new Set(set);
      if (open) next.add(group.label);
      else next.delete(group.label);
      return next;
    });
  }

  /** On the icon rail a group has no room for its children: widen the sidebar first. */
  protected onGroupClick(group: NavGroup): void {
    if (this.collapsed()) {
      this.sidebar.setOpen(true);
      this.setExpanded(group, true);
    }
  }

  protected isGroupActive(group: NavGroup): boolean {
    return this.router.url.startsWith(group.basePath);
  }
}

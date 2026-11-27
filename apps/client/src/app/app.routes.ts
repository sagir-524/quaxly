import { Route } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import {
  permissionGuard,
  permissionMatchGuard,
} from './core/guards/permission.guard';

/**
 * Two lazy-loaded layouts: AuthLayout for signed-out pages and AppShell for
 * everything else, so the login page doesn't download the shell and vice versa.
 * The shell requires a session (authGuard). Signed-out pages send signed-in users
 * to the dashboard (guestGuard), except accept-invite, which must work even when
 * someone is signed in.
 *
 * Pages that need permissions declare them in `data.permissions` and use both
 * permission guards: canMatch (before the lazy chunk loads) and canActivate.
 * Without the permission: a warning toast and a redirect to the dashboard.
 */
export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: '',
    loadComponent: () =>
      import('./layout/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'Sign in · Quaxly',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'forgot-password',
        title: 'Forgot password · Quaxly',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password').then(
            (m) => m.ForgotPassword,
          ),
      },
      {
        path: 'reset-password',
        title: 'Reset password · Quaxly',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/reset-password/reset-password').then(
            (m) => m.ResetPassword,
          ),
      },
      {
        path: 'accept-invite',
        title: 'Accept invitation · Quaxly',
        loadComponent: () =>
          import('./features/auth/accept-invite/accept-invite').then(
            (m) => m.AcceptInvite,
          ),
      },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/app-shell/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard · Quaxly',
        data: { breadcrumb: 'Dashboard' },
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'profile',
        title: 'Profile · Quaxly',
        data: { breadcrumb: 'Profile' },
        loadComponent: () =>
          import('./features/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'user-management',
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'users' },
          {
            path: 'users',
            title: 'Users · Quaxly',
            data: { breadcrumb: 'Users', permissions: ['users.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/user-management/users/users').then(
                (m) => m.Users,
              ),
          },
          {
            path: 'invitations',
            title: 'Invitations · Quaxly',
            data: {
              breadcrumb: 'Invitations',
              permissions: ['invitations.view'],
            },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/user-management/invitations/invitations').then(
                (m) => m.Invitations,
              ),
          },
          {
            path: 'roles',
            title: 'Roles · Quaxly',
            data: { breadcrumb: 'Roles', permissions: ['roles.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/user-management/roles/roles').then(
                (m) => m.Roles,
              ),
          },
        ],
      },
      {
        path: 'inventory',
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'warehouses' },
          {
            path: 'stock',
            data: { breadcrumb: 'Stock', permissions: ['stock.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            children: [
              {
                path: '',
                title: 'Stock · Quaxly',
                loadComponent: () =>
                  import('./features/inventory/stock/stock').then((m) => m.Stock),
              },
              {
                path: 'movements',
                title: 'Stock movements · Quaxly',
                data: { breadcrumb: 'Movements' },
                loadComponent: () =>
                  import(
                    './features/inventory/stock/stock-movements/stock-movements'
                  ).then((m) => m.StockMovements),
              },
            ],
          },
          {
            path: 'transfers',
            data: { breadcrumb: 'Transfers', permissions: ['stock-transfers.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            children: [
              {
                path: '',
                title: 'Stock transfers · Quaxly',
                loadComponent: () =>
                  import('./features/inventory/stock-transfers/stock-transfers').then(
                    (m) => m.StockTransfers,
                  ),
              },
              {
                path: 'new',
                title: 'Request transfer · Quaxly',
                data: {
                  breadcrumb: 'New',
                  permissions: ['stock-transfers.request'],
                },
                canActivate: [permissionGuard],
                loadComponent: () =>
                  import(
                    './features/inventory/stock-transfers/new-stock-transfer/new-stock-transfer'
                  ).then((m) => m.NewStockTransfer),
              },
              {
                path: ':id',
                title: 'Stock transfer · Quaxly',
                data: { breadcrumb: 'Transfer' },
                loadComponent: () =>
                  import(
                    './features/inventory/stock-transfers/stock-transfer-detail/stock-transfer-detail'
                  ).then((m) => m.StockTransferDetail),
              },
            ],
          },
          {
            path: 'warehouses',
            title: 'Warehouses · Quaxly',
            data: { breadcrumb: 'Warehouses', permissions: ['warehouses.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/inventory/warehouses/warehouses').then(
                (m) => m.Warehouses,
              ),
          },
          {
            path: 'brands',
            title: 'Brands · Quaxly',
            data: { breadcrumb: 'Brands', permissions: ['brands.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/inventory/brands/brands').then(
                (m) => m.Brands,
              ),
          },
          {
            path: 'suppliers',
            title: 'Suppliers · Quaxly',
            data: { breadcrumb: 'Suppliers', permissions: ['suppliers.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/inventory/suppliers/suppliers').then(
                (m) => m.Suppliers,
              ),
          },
        ],
      },
      {
        path: 'catalogue',
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'products' },
          {
            path: 'categories',
            title: 'Categories · Quaxly',
            data: { breadcrumb: 'Categories', permissions: ['products.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            loadComponent: () =>
              import('./features/catalogue/categories/categories').then(
                (m) => m.Categories,
              ),
          },
          {
            path: 'products',
            data: { breadcrumb: 'Products', permissions: ['products.view'] },
            canMatch: [permissionMatchGuard],
            canActivate: [permissionGuard],
            children: [
              {
                path: '',
                title: 'Products · Quaxly',
                loadComponent: () =>
                  import('./features/catalogue/products/products').then(
                    (m) => m.Products,
                  ),
              },
              {
                path: ':id',
                title: 'Product · Quaxly',
                data: { breadcrumb: 'Product' },
                loadComponent: () =>
                  import(
                    './features/catalogue/products/product-detail/product-detail'
                  ).then((m) => m.ProductDetail),
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

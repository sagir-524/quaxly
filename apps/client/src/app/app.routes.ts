import { Route } from '@angular/router';

/**
 * Two lazy-loaded layouts: AuthLayout for signed-out pages and AppShell for
 * everything else, so the login page doesn't download the shell and vice versa.
 * TODO(api): add guestGuard to the auth routes (except accept-invite, which must
 * work even when someone is signed in) and authGuard to the shell.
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
        loadComponent: () =>
          import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'forgot-password',
        title: 'Forgot password · Quaxly',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password').then(
            (m) => m.ForgotPassword,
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
    ],
  },
  { path: '**', redirectTo: '' },
];

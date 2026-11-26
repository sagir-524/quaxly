import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/components/logo/logo';

/**
 * Layout for signed-out pages (login, forgot password, accept invite):
 * a centred column with the logo, the page's card, and a small footer.
 * Each page renders its own card so it controls its title and actions.
 */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, Logo],
  host: {
    class:
      'bg-muted/40 flex min-h-svh flex-col items-center justify-center gap-6 p-4 sm:p-6',
  },
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {
  protected readonly year = new Date().getFullYear();
}

import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLogOut, lucideUserRound } from '@ng-icons/lucide';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { AuthService } from '../../../../core/services/auth.service';

/** Avatar button opening the account menu: who is signed in, profile, and log out. */
@Component({
  selector: 'app-user-menu',
  imports: [
    RouterLink,
    HlmAvatarImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucideLogOut, lucideUserRound })],
  templateUrl: './user-menu.html',
  styleUrl: './user-menu.css',
})
export class UserMenu {
  protected readonly auth = inject(AuthService);

  protected readonly initials = computed(() =>
    initialsOf(this.auth.user()?.name ?? ''),
  );

  protected logout(): void {
    this.auth.logout().subscribe();
  }
}

/** "Ada Lovelace" → "AL", "ada" → "A", "" → "?". */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

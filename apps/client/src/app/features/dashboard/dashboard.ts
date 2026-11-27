import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { PageHeader } from '../../shared/components/page-header/page-header';

/** Placeholder landing page inside the app shell. */
@Component({
  selector: 'app-dashboard',
  imports: [PageHeader],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  private readonly user = inject(AuthService).user;

  protected readonly greeting = computed(() => {
    const name = this.user()?.name;
    return name ? `Welcome, ${name}` : 'Welcome';
  });
}

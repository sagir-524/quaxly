import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

/** Placeholder landing page inside the app shell. */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  protected readonly user = inject(AuthService).user;
}

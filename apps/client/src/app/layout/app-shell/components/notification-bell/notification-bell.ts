import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBell } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NotificationService } from '../../../../core/services/notification.service';

/** Bell button with an unread count badge. The badge is hidden at zero. */
@Component({
  selector: 'app-notification-bell',
  imports: [HlmButtonImports, HlmBadgeImports, NgIcon],
  providers: [provideIcons({ lucideBell })],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.css',
})
export class NotificationBell {
  private readonly count = inject(NotificationService).unreadCount;

  protected readonly badge = computed(() => {
    const count = this.count();
    if (count <= 0) return null;
    return count > 99 ? '99+' : String(count);
  });

  protected readonly label = computed(() => {
    const count = this.count();
    return count > 0 ? `Notifications, ${count} unread` : 'Notifications';
  });
}

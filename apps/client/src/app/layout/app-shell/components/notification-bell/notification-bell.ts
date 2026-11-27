import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBell, lucideCheckCheck } from '@ng-icons/lucide';
import type { Notification } from '@quaxly/shared';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { NotificationService } from '../../../../core/services/notification.service';
import { notificationMessage } from '../../../../core/utils/notifications';

/**
 * Bell button with an unread count badge (hidden at zero). Opens a menu with the
 * recent notifications; choosing one marks it read.
 */
@Component({
  selector: 'app-notification-bell',
  imports: [
    DatePipe,
    HlmButtonImports,
    HlmBadgeImports,
    HlmDropdownMenuImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucideBell, lucideCheckCheck })],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.css',
})
export class NotificationBell {
  private readonly notifications = inject(NotificationService);

  protected readonly count = this.notifications.unreadCount;
  protected readonly items = computed(() =>
    this.notifications
      .items()
      .map((n) => ({ ...n, message: notificationMessage(n) })),
  );

  protected readonly badge = computed(() => {
    const count = this.count();
    if (count <= 0) return null;
    return count > 99 ? '99+' : String(count);
  });

  protected readonly label = computed(() => {
    const count = this.count();
    return count > 0 ? `Notifications, ${count} unread` : 'Notifications';
  });

  protected markRead(n: Notification): void {
    if (!n.readAt) this.notifications.markRead(n.id).subscribe();
  }

  protected markAllRead(): void {
    this.notifications.markAllRead().subscribe();
  }
}

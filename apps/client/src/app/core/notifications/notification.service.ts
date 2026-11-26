import { Service, signal } from '@angular/core';

/**
 * Unread notification count for the header bell.
 *
 * STUB: the API has no notifications yet, so the count is fixed to make the
 * badge visible during development.
 */
@Service()
export class NotificationService {
  // TODO(api): load from the notifications endpoint once it exists.
  private readonly unreadCountState = signal(3);

  readonly unreadCount = this.unreadCountState.asReadonly();
}

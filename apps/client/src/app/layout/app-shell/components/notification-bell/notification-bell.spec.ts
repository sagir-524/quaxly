import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '../../../../core/services/notification.service';
import { NotificationBell } from './notification-bell';

describe('NotificationBell', () => {
  const unreadCount = signal(0);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: NotificationService,
          useValue: { unreadCount, items: signal([]) },
        },
      ],
    });
  });

  async function render(count: number) {
    unreadCount.set(count);
    const fixture = TestBed.createComponent(NotificationBell);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    return {
      button: host.querySelector('button') as HTMLButtonElement,
      badge: host.querySelector('[hlmBadge]'),
    };
  }

  it('hides the badge with no unread notifications', async () => {
    const { button, badge } = await render(0);
    expect(badge).toBeNull();
    expect(button.getAttribute('aria-label')).toBe('Notifications');
  });

  it('shows the count and announces it', async () => {
    const { button, badge } = await render(3);
    expect(badge?.textContent?.trim()).toBe('3');
    expect(button.getAttribute('aria-label')).toBe('Notifications, 3 unread');
  });

  it('caps the badge at 99+', async () => {
    const { button, badge } = await render(150);
    expect(badge?.textContent?.trim()).toBe('99+');
    expect(button.getAttribute('aria-label')).toBe('Notifications, 150 unread');
  });
});

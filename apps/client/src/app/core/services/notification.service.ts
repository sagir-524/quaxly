import { HttpClient, httpResource } from '@angular/common/http';
import {
  computed,
  effect,
  inject,
  Service,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type Notification,
  type NotificationList,
  type NotificationsReadEvent,
  RealtimeEvent,
} from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { type Observable, tap } from 'rxjs';
import {
  mergeNotifications,
  notificationMessage,
} from '../utils/notifications';
import { AuthService } from './auth.service';
import { RealtimeService } from './realtime.service';

const API = '/api/notifications';

/**
 * The signed-in user's notifications for the header bell.
 *
 * State = the last server snapshot (GET /api/notifications) + notifications pushed
 * over the socket since + ids marked read locally (see `mergeNotifications`). The
 * snapshot is re-read on every socket (re)connect, so anything pushed while the
 * socket was down still shows up.
 */
@Service()
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly realtime = inject(RealtimeService);

  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  private readonly snapshot = httpResource<NotificationList>(() =>
    this.userId() ? API : undefined,
  );
  private readonly pushed = signal<Notification[]>([]);
  private readonly readIds = signal<ReadonlySet<string>>(new Set());

  private readonly state = computed(() =>
    mergeNotifications(
      this.snapshot.hasValue() ? this.snapshot.value() : undefined,
      this.pushed(),
      this.readIds(),
    ),
  );

  /** Most recent first. */
  readonly items = computed(() => this.state().items);
  readonly unreadCount = computed(() => this.state().unreadCount);

  constructor() {
    // A different user (or none): forget the previous user's local state.
    effect(() => {
      this.userId();
      untracked(() => {
        this.pushed.set([]);
        this.readIds.set(new Set());
      });
    });

    // Resync after every (re)connect: covers pushes missed while disconnected and
    // the gap between the first load and the socket connecting.
    effect(() => {
      if (this.realtime.connected()) untracked(() => this.snapshot.reload());
    });

    this.realtime
      .on<Notification>(RealtimeEvent.NotificationNew)
      .pipe(takeUntilDestroyed())
      .subscribe((n) => {
        if (this.pushed().some((p) => p.id === n.id)) return;
        this.pushed.update((list) => [n, ...list]);
        toast(notificationMessage(n));
      });

    // Read in another tab or on another device.
    this.realtime
      .on<NotificationsReadEvent>(RealtimeEvent.NotificationsRead)
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if ('all' in event) {
          this.markLocallyRead(this.items().map((n) => n.id));
          this.snapshot.reload();
        } else {
          this.markLocallyRead(event.ids);
        }
      });
  }

  /** Idempotent; 404 when the notification doesn't exist. */
  markRead(id: string): Observable<void> {
    return this.http
      .post<void>(`${API}/${id}/read`, null)
      .pipe(tap(() => this.markLocallyRead([id])));
  }

  markAllRead(): Observable<void> {
    return this.http.post<void>(`${API}/read-all`, null).pipe(
      tap(() => {
        this.markLocallyRead(this.items().map((n) => n.id));
        // Unread ones older than the loaded page were cleared too: refresh the count.
        this.snapshot.reload();
      }),
    );
  }

  private markLocallyRead(ids: readonly string[]): void {
    this.readIds.update((set) => new Set([...set, ...ids]));
  }
}

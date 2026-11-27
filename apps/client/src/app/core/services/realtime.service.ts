import { isPlatformBrowser } from '@angular/common';
import {
  computed,
  DestroyRef,
  effect,
  inject,
  PLATFORM_ID,
  Service,
  signal,
  untracked,
} from '@angular/core';
import { REALTIME_PATH } from '@quaxly/shared';
import { filter, map, type Observable, Subject } from 'rxjs';
import { io, type Socket } from 'socket.io-client';
import { AuthService } from './auth.service';

/** The server rejects the handshake with this message when the access token is missing or expired. */
const UNAUTHORIZED = 'unauthorized';
/** Consecutive refresh-and-retry attempts before giving up on an unauthorized socket. */
const MAX_AUTH_RETRIES = 2;

/**
 * The signed-in user's Socket.IO connection (server → client push).
 *
 * - Connects while someone is signed in and disconnects on sign-out. Browser only:
 *   it does nothing during server-side rendering.
 * - Websocket transport only, matching the server (no sticky sessions needed).
 * - Auth rides on the http-only access cookie. The server drops the socket when that
 *   token expires; we reconnect right away (the cookie may already be fresh), and if
 *   the server rejects it, refresh the session once and try again.
 * - Pushes are best-effort. Consumers re-read their state whenever `connected` turns
 *   true, which covers anything missed while disconnected.
 */
@Service()
export class RealtimeService {
  private readonly auth = inject(AuthService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private socket?: Socket;
  private authRetries = 0;
  private readonly events$ = new Subject<{ event: string; payload: unknown }>();
  private readonly connectedState = signal(false);

  /** True while the socket is connected. Turns true again after every reconnect. */
  readonly connected = this.connectedState.asReadonly();

  /** Keyed on the id so a profile update (new user object, same person) doesn't reconnect. */
  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  constructor() {
    if (!this.isBrowser) return;
    effect(() => {
      const userId = this.userId();
      untracked(() => {
        this.disconnect();
        if (userId) this.connect();
      });
    });
    inject(DestroyRef).onDestroy(() => this.disconnect());
  }

  /** Server-pushed events of one type. */
  on<T>(event: string): Observable<T> {
    return this.events$.pipe(
      filter((e) => e.event === event),
      map((e) => e.payload as T),
    );
  }

  private connect(): void {
    const socket = io({
      path: REALTIME_PATH,
      transports: ['websocket'],
      autoConnect: false,
    });
    socket.onAny((event: string, payload: unknown) =>
      this.events$.next({ event, payload }),
    );
    socket.on('connect', () => {
      this.authRetries = 0;
      this.connectedState.set(true);
    });
    socket.on('disconnect', (reason) => {
      this.connectedState.set(false);
      // The server ended it (token expiry). Socket.IO won't retry on its own here.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (err) => {
      // Network errors are retried by Socket.IO; a rejected handshake is not.
      if (err.message === UNAUTHORIZED) this.refreshAndReconnect(socket);
    });
    this.socket = socket;
    socket.connect();
  }

  private refreshAndReconnect(socket: Socket): void {
    if (this.authRetries >= MAX_AUTH_RETRIES) return;
    this.authRetries++;
    // On failure the auth service signs the user out, which disconnects us.
    this.auth.refresh().subscribe({
      next: () => {
        if (this.socket === socket) socket.connect();
      },
      error: () => undefined,
    });
  }

  private disconnect(): void {
    this.socket?.removeAllListeners();
    this.socket?.offAny();
    this.socket?.disconnect();
    this.socket = undefined;
    this.authRetries = 0;
    this.connectedState.set(false);
  }
}

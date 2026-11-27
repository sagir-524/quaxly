import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { parseCookie } from 'cookie';
import type { Server, Socket } from 'socket.io';
import { ACCESS_COOKIE, type AuthUser, TokenService } from '../auth';

/** `connect_error` message the client reacts to by refreshing its session. */
export const UNAUTHORIZED = 'unauthorized';

/** Every socket of a user joins this room; emit to it to reach all their tabs and devices. */
export const userRoom = (userId: string) => `user:${userId}`;

/** setTimeout's maximum delay (~24.8 days). */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

interface SocketData {
  user: AuthUser & { expiresAt: Date };
  expiryTimer?: NodeJS.Timeout;
}
type AppSocket = Socket<
  Record<string, never>,
  Record<string, never>,
  Record<string, never>,
  SocketData
>;

/**
 * Authenticated Socket.IO endpoint (path, transport and the Redis adapter are set by
 * `RedisIoAdapter` in main.ts).
 *
 * - The handshake carries the http-only access-token cookie (same origin, under /api).
 *   Cross-site pages can't ride on it: the cookie is SameSite=Strict.
 * - Access tokens are stateless and short-lived, so a socket is disconnected when its
 *   token expires; the client refreshes the session and reconnects with the new cookie.
 *
 * The gateway only pushes (server → client); features emit through `RealtimeService`.
 */
@WebSocketGateway()
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly tokens: TokenService) {}

  afterInit(server: Server) {
    server.use((socket, next) => {
      this.authenticate(socket as AppSocket).then(
        (ok) => next(ok ? undefined : new Error(UNAUTHORIZED)),
        (err: unknown) =>
          next(err instanceof Error ? err : new Error(String(err))),
      );
    });
  }

  async handleConnection(socket: AppSocket) {
    const { user } = socket.data;
    await socket.join(userRoom(user.id));
    const msLeft = user.expiresAt.getTime() - Date.now();
    socket.data.expiryTimer = setTimeout(
      () => socket.disconnect(true),
      Math.min(Math.max(msLeft, 0), MAX_TIMEOUT_MS),
    );
    this.logger.debug(
      { userId: user.id, socketId: socket.id },
      'Socket connected',
    );
  }

  handleDisconnect(socket: AppSocket) {
    clearTimeout(socket.data.expiryTimer);
  }

  /** Verifies the access-token cookie of the handshake and stores the user on the socket. */
  async authenticate(socket: AppSocket): Promise<boolean> {
    const cookies = parseCookie(socket.handshake.headers.cookie ?? '');
    const user = await this.tokens.verifyAccessToken(cookies[ACCESS_COOKIE]);
    if (!user) return false;
    socket.data.user = user;
    return true;
  }
}

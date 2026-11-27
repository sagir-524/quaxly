import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type Redis from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';

export interface RedisIoAdapterOptions {
  /** Socket.IO endpoint path, e.g. `/api/realtime`. */
  path: string;
}

/**
 * Socket.IO adapter for running several app instances (processes, containers or
 * cluster workers) behind a load balancer.
 *
 * - Broadcasts go through Redis pub/sub (`@socket.io/redis-adapter`), so emitting to a
 *   room on one instance reaches the matching sockets on every instance.
 * - Websocket transport only: HTTP long-polling spreads one session over several
 *   requests, which then all have to reach the same instance (sticky sessions).
 *   A websocket is a single long-lived connection, so no stickiness is needed.
 *
 * Usage (main.ts):
 *   const adapter = new RedisIoAdapter(app, { path });
 *   await adapter.connectToRedis(app.get(REDIS));
 *   app.useWebSocketAdapter(adapter);
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly log = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;
  private pubClient?: Redis;
  private subClient?: Redis;

  constructor(
    app: INestApplicationContext,
    private readonly options: RedisIoAdapterOptions,
  ) {
    super(app);
  }

  /**
   * Opens the two dedicated Redis connections the adapter needs: a connection in
   * subscriber mode can't run other commands, so it can't be the shared client.
   */
  async connectToRedis(redis: Redis): Promise<void> {
    this.pubClient = redis.duplicate({ connectionName: 'quaxly-realtime-pub' });
    this.subClient = redis.duplicate({ connectionName: 'quaxly-realtime-sub' });
    await Promise.all([
      waitUntilReady(this.pubClient),
      waitUntilReady(this.subClient),
    ]);
    this.adapterConstructor = createAdapter(this.pubClient, this.subClient);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    if (!this.adapterConstructor) {
      throw new Error('RedisIoAdapter: call connectToRedis() before use');
    }
    const server: Server = super.createIOServer(port, {
      ...options,
      path: this.options.path,
      transports: ['websocket'],
      serveClient: false,
    });
    server.adapter(this.adapterConstructor);
    return server;
  }

  override async dispose(): Promise<void> {
    await super.dispose();
    await Promise.allSettled([this.pubClient?.quit(), this.subClient?.quit()]);
    this.log.log('Realtime Redis connections closed');
  }
}

function waitUntilReady(client: Redis): Promise<void> {
  if (client.status === 'ready') return Promise.resolve();
  return new Promise((resolve, reject) => {
    client.once('ready', () => resolve());
    client.once('error', reject);
  });
}

import { Injectable } from '@nestjs/common';
import { RealtimeGateway, userRoom } from './realtime.gateway';

/** Pushes events to connected clients, on whichever instance they are connected to. */
@Injectable()
export class RealtimeService {
  constructor(private readonly gateway: RealtimeGateway) {}

  /**
   * Sends an event to every socket of a user (all tabs and devices). Goes through the
   * Redis adapter, so it reaches sockets connected to other instances too. Delivery is
   * best-effort (offline users miss it), so only push state that is also persisted.
   */
  emitToUser(userId: string, event: string, payload: unknown): void {
    this.gateway.server.to(userRoom(userId)).emit(event, payload);
  }
}

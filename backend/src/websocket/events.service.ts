import { Injectable } from '@nestjs/common';
import { AppGateway } from './app.gateway';

/**
 * EventsService — injected into business services to emit socket events
 * after DB transactions commit. The gateway itself never writes data.
 */
@Injectable()
export class EventsService {
  constructor(private readonly gateway: AppGateway) {}

  /**
   * Emit an event to all sockets in a project room.
   */
  emitToProject(projectId: string, event: string, payload: any) {
    if (this.gateway.server) {
      this.gateway.server.to(`project:${projectId}`).emit(event, payload);
    }
  }

  /**
   * Emit an event to a specific user's personal room.
   * Used for cross-project pushes (e.g., "assigned to me").
   */
  emitToUser(userId: string, event: string, payload: any) {
    if (this.gateway.server) {
      this.gateway.server.to(`user:${userId}`).emit(event, payload);
    }
  }
}

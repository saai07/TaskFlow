import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
})
export class AppGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AppGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Auth handshake on connection — verify JWT, auto-join user room.
   * Reject connection outright if token is invalid.
   */
  async handleConnection(socket: Socket) {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        socket.disconnect(true);
        return;
      }

      const payload = this.jwtService.verify(token);
      socket.data.userId = payload.sub;
      socket.data.email = payload.email;

      // Auto-join personal room
      socket.join(`user:${payload.sub}`);

      this.logger.log(`Socket connected: ${payload.email} (${socket.id})`);
    } catch {
      // Invalid/expired token — reject connection
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: Socket) {
    if (socket.data.email) {
      this.logger.log(`Socket disconnected: ${socket.data.email} (${socket.id})`);
    }
  }

  /**
   * Join a project room. Re-checks membership at join time —
   * never trust a client-supplied projectId without verification.
   */
  @SubscribeMessage('project:join')
  async handleProjectJoin(
    @ConnectedSocket() socket: Socket,
    @MessageBody() data: { projectId: string },
  ) {
    const userId = socket.data.userId;
    if (!userId || !data?.projectId) return;

    // Verify membership
    const membership = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: data.projectId, userId },
      },
    });

    if (!membership) {
      socket.emit('error', { message: 'Not a member of this project.' });
      return;
    }

    socket.join(`project:${data.projectId}`);
    socket.emit('project:joined', { projectId: data.projectId });
  }

  /**
   * Leave a project room.
   */
  @SubscribeMessage('project:leave')
  handleProjectLeave(
    @ConnectedSocket() socket: Socket,
    @MessageBody() data: { projectId: string },
  ) {
    if (data?.projectId) {
      socket.leave(`project:${data.projectId}`);
    }
  }
}

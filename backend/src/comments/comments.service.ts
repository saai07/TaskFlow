import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ActivityType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { EventsService } from '../websocket/events.service';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly eventsService: EventsService,
  ) {}

  /**
   * Add a comment to a task.
   * Checks that the user is a member of the task's project.
   */
  async create(taskId: string, body: string, authorId: string) {
    if (!body || !body.trim()) {
      throw new BadRequestException({
        error: {
          code: 'EMPTY_COMMENT',
          message: 'Comment body cannot be empty.',
          fields: { body: 'Comment body is required.' },
        },
      });
    }

    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true, title: true, projectId: true },
    });

    if (!task) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Task not found.' },
      });
    }

    // Check membership
    const membership = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: task.projectId, userId: authorId },
      },
    });

    if (!membership) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Task not found.' },
      });
    }

    const comment = await this.prisma.comment.create({
      data: {
        taskId,
        authorId,
        body: body.trim(),
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    // Log activity
    await this.activityService.log({
      projectId: task.projectId,
      actorId: authorId,
      type: ActivityType.COMMENT_ADDED,
      metadata: { taskTitle: task.title, taskId: task.id, commentPreview: body.trim().slice(0, 100) },
    });

    // Emit socket events
    this.eventsService.emitToProject(task.projectId, 'comment:added', {
      data: comment,
      taskId: task.id,
    });
    this.eventsService.emitToProject(task.projectId, 'activity:new', {
      type: ActivityType.COMMENT_ADDED,
      metadata: { taskTitle: task.title },
    });

    return { data: comment };
  }

  /**
   * List comments for a task (chronological order).
   */
  async findAll(taskId: string, userId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { projectId: true },
    });

    if (!task) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Task not found.' },
      });
    }

    // Check membership
    const membership = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: task.projectId, userId },
      },
    });

    if (!membership) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Task not found.' },
      });
    }

    const comments = await this.prisma.comment.findMany({
      where: { taskId },
      orderBy: { createdAt: 'asc' },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    return { data: comments };
  }
}

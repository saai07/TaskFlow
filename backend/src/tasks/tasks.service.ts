import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ActivityType, TaskStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { EventsService } from '../websocket/events.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly eventsService: EventsService,
  ) {}

  /**
   * Create a task in a project.
   * Validates: title non-empty, due date not in past, assignee is project member.
   */
  async create(projectId: string, dto: CreateTaskDto, creatorId: string) {
    // Validate due date (creation only — not re-validated on edit)
    if (dto.dueDate) {
      const dueDate = new Date(dto.dueDate);
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (dueDate < startOfToday) {
        throw new BadRequestException({
          error: {
            code: 'INVALID_DUE_DATE',
            message: 'Due date cannot be in the past.',
            fields: { dueDate: 'Due date cannot be in the past.' },
          },
        });
      }
    }

    // Validate assignee is a project member
    if (dto.assigneeId) {
      await this.validateAssigneeMembership(projectId, dto.assigneeId);
    }

    const task = await this.prisma.task.create({
      data: {
        projectId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        status: dto.status || TaskStatus.TODO,
        priority: dto.priority || undefined,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        creatorId,
        assigneeId: dto.assigneeId || null,
      },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    // Log activity
    await this.activityService.log({
      projectId,
      actorId: creatorId,
      type: ActivityType.TASK_CREATED,
      metadata: { taskTitle: task.title, taskId: task.id },
    });

    // Emit socket events
    this.eventsService.emitToProject(projectId, 'task:created', { data: task });
    this.eventsService.emitToProject(projectId, 'activity:new', {
      type: ActivityType.TASK_CREATED,
      metadata: { taskTitle: task.title },
    });

    // If assigned, also emit to the assignee's personal room
    if (task.assigneeId) {
      this.eventsService.emitToProject(projectId, 'task:assigned', {
        data: task,
      });
      this.eventsService.emitToUser(task.assigneeId, 'task:assigned', {
        data: task,
      });
    }

    return { data: task };
  }

  /**
   * Paginated, sorted, filtered task list (backlog view).
   * Builds one Prisma query with AND-combined filters.
   */
  async findAll(projectId: string, query: TaskQueryDto) {
    const page = query.page || 1;
    const pageSize = Math.min(query.pageSize || 20, 100);
    const sortBy = query.sortBy || 'createdAt';
    const sortDir = query.sortDir || 'desc';

    const where: Prisma.TaskWhereInput = {
      projectId,
      ...(query.status && { status: query.status }),
      ...(query.assigneeId && { assigneeId: query.assigneeId }),
      ...(query.priority && { priority: query.priority }),
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' },
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        orderBy: { [sortBy]: sortDir },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          creator: { select: { id: true, name: true, email: true } },
          assignee: { select: { id: true, name: true, email: true } },
          _count: { select: { comments: true } },
        },
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  /**
   * Board view — unpaginated, grouped by status.
   * Capped at 200 tasks per column.
   */
  async findBoard(projectId: string) {
    const tasks = await this.prisma.task.findMany({
      where: { projectId },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      include: {
        creator: { select: { id: true, name: true, email: true } },
        assignee: { select: { id: true, name: true, email: true } },
        _count: { select: { comments: true } },
      },
      take: 600, // 200 per column max
    });

    const board = {
      TODO: tasks.filter((t) => t.status === TaskStatus.TODO),
      IN_PROGRESS: tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS),
      DONE: tasks.filter((t) => t.status === TaskStatus.DONE),
    };

    return { data: board };
  }

  /**
   * Get a single task with full details.
   */
  async findOne(taskId: string, userId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        assignee: { select: { id: true, name: true, email: true } },
        comments: {
          include: {
            author: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        project: { select: { id: true, name: true, ownerId: true } },
      },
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

    return { data: task };
  }

  /**
   * Update a task. Handles status transitions with Done-boundary rule
   * and completedAt auto-set/clear.
   */
  async update(taskId: string, dto: UpdateTaskDto, userId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: { select: { id: true, ownerId: true } },
      },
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

    // ─── Done-boundary rule ───────────────────────────────────────
    // Only the task's assignee or the project owner can move to/from DONE
    if (dto.status) {
      const isStatusChangeToDone = dto.status === TaskStatus.DONE && task.status !== TaskStatus.DONE;
      const isStatusChangeFromDone = task.status === TaskStatus.DONE && dto.status !== TaskStatus.DONE;

      if (isStatusChangeToDone || isStatusChangeFromDone) {
        const isAssignee = task.assigneeId === userId;
        const isOwner = task.project.ownerId === userId;

        if (!isAssignee && !isOwner) {
          throw new ForbiddenException({
            error: {
              code: 'FORBIDDEN',
              message: 'Only the task assignee or project owner can mark a task as Done or reopen it.',
            },
          });
        }
      }
    }

    // ─── Validate assignee ────────────────────────────────────────
    if (dto.assigneeId) {
      await this.validateAssigneeMembership(task.projectId, dto.assigneeId);
    }

    // ─── Build update data ────────────────────────────────────────
    const updateData: Prisma.TaskUncheckedUpdateInput = {};

    if (dto.title !== undefined) updateData.title = dto.title.trim();
    if (dto.description !== undefined) updateData.description = dto.description?.trim() || null;
    if (dto.priority !== undefined) updateData.priority = dto.priority;
    if (dto.dueDate !== undefined) updateData.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;

    // Handle assignee change
    if (dto.assigneeId !== undefined) {
      updateData.assigneeId = dto.assigneeId || null;
    }

    // Handle status change with completedAt auto-set/clear
    if (dto.status !== undefined) {
      updateData.status = dto.status;
      if (dto.status === TaskStatus.DONE && task.status !== TaskStatus.DONE) {
        updateData.completedAt = new Date();
      } else if (task.status === TaskStatus.DONE && dto.status !== TaskStatus.DONE) {
        updateData.completedAt = null;
      }
    }

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: updateData,
      include: {
        creator: { select: { id: true, name: true, email: true } },
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true } },
      },
    });

    // ─── Activity logging ─────────────────────────────────────────
    if (dto.status && dto.status !== task.status) {
      await this.activityService.log({
        projectId: task.projectId,
        actorId: userId,
        type: ActivityType.TASK_MOVED,
        metadata: {
          taskTitle: updated.title,
          taskId: updated.id,
          fromStatus: task.status,
          toStatus: dto.status,
        },
      });
      this.eventsService.emitToProject(task.projectId, 'task:moved', {
        data: updated,
        fromStatus: task.status,
        toStatus: dto.status,
      });
    } else {
      await this.activityService.log({
        projectId: task.projectId,
        actorId: userId,
        type: ActivityType.TASK_UPDATED,
        metadata: { taskTitle: updated.title, taskId: updated.id },
      });
      this.eventsService.emitToProject(task.projectId, 'task:updated', {
        data: updated,
      });
    }

    // Handle assignee change events
    if (dto.assigneeId !== undefined && dto.assigneeId !== task.assigneeId) {
      if (task.assigneeId) {
        // Unassigned from previous
        this.eventsService.emitToProject(task.projectId, 'task:unassigned', {
          taskId: updated.id,
          oldAssigneeId: task.assigneeId,
        });
        this.eventsService.emitToUser(task.assigneeId, 'task:unassigned', {
          taskId: updated.id,
          projectId: task.projectId,
        });
      }
      if (dto.assigneeId) {
        // Assigned to new
        await this.activityService.log({
          projectId: task.projectId,
          actorId: userId,
          type: ActivityType.TASK_ASSIGNED,
          metadata: {
            taskTitle: updated.title,
            taskId: updated.id,
            assigneeName: updated.assignee?.name,
          },
        });
        this.eventsService.emitToProject(task.projectId, 'task:assigned', {
          data: updated,
        });
        this.eventsService.emitToUser(dto.assigneeId, 'task:assigned', {
          data: updated,
        });
      }
    }

    this.eventsService.emitToProject(task.projectId, 'activity:new', {
      type: dto.status !== task.status ? ActivityType.TASK_MOVED : ActivityType.TASK_UPDATED,
      metadata: { taskTitle: updated.title },
    });

    return { data: updated };
  }

  /**
   * Delete a task. Any project member can delete.
   */
  async remove(taskId: string, userId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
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

    await this.prisma.task.delete({
      where: { id: taskId },
    });

    // Emit socket events
    this.eventsService.emitToProject(task.projectId, 'task:deleted', {
      taskId: task.id,
      status: task.status,
    });
    this.eventsService.emitToProject(task.projectId, 'activity:new', {
      type: 'TASK_DELETED',
      metadata: { taskTitle: task.title },
    });

    return { data: { message: 'Task deleted successfully.' } };
  }

  // ─── Private helpers ─────────────────────────────────────────────────

  private async validateAssigneeMembership(projectId: string, assigneeId: string) {
    const membership = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId, userId: assigneeId },
      },
    });

    if (!membership) {
      throw new BadRequestException({
        error: {
          code: 'ASSIGNEE_NOT_MEMBER',
          message: 'The assignee must be a member of this project.',
          fields: { assigneeId: 'Assignee is not a member of this project.' },
        },
      });
    }
  }
}

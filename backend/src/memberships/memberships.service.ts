import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ActivityType, ProjectRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { EventsService } from '../websocket/events.service';

@Injectable()
export class MembershipsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly eventsService: EventsService,
  ) {}

  /**
   * List all members of a project with their roles.
   */
  async findAll(projectId: string) {
    const members = await this.prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return { data: members };
  }

  /**
   * Invite a user to a project by email.
   * - 404 if no registered user has that email
   * - 409 if already a member
   * - Only owner can invite (enforced by guard)
   */
  async invite(projectId: string, email: string, actorId: string) {
    const userToInvite = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: { id: true, name: true, email: true },
    });

    if (!userToInvite) {
      throw new NotFoundException({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'No registered user found with this email.',
          fields: { email: 'No registered user found with this email.' },
        },
      });
    }

    // Check if already a member
    const existing = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId, userId: userToInvite.id },
      },
    });

    if (existing) {
      throw new ConflictException({
        error: {
          code: 'ALREADY_MEMBER',
          message: 'This user is already a member of the project.',
          fields: { email: 'User is already a project member.' },
        },
      });
    }

    const membership = await this.prisma.projectMember.create({
      data: {
        projectId,
        userId: userToInvite.id,
        role: ProjectRole.MEMBER,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    // Log activity
    await this.activityService.log({
      projectId,
      actorId,
      type: ActivityType.MEMBER_INVITED,
      metadata: { invitedUserName: userToInvite.name, invitedUserEmail: userToInvite.email },
    });

    // Emit socket events
    this.eventsService.emitToProject(projectId, 'member:invited', { data: membership });
    this.eventsService.emitToProject(projectId, 'activity:new', {
      type: ActivityType.MEMBER_INVITED,
      metadata: { invitedUserName: userToInvite.name },
    });

    return { data: membership };
  }

  /**
   * Remove a member from a project.
   * - Owner cannot be removed (they must delete the project instead)
   * - Auto-unassign tasks in the same transaction (§4, §17)
   * - Only owner can remove (enforced by guard)
   */
  async remove(projectId: string, userId: string, actorId: string) {
    // Check if the member exists
    const membership = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId, userId },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!membership) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Member not found in this project.' },
      });
    }

    // Owner cannot be removed
    if (membership.role === ProjectRole.OWNER) {
      throw new ForbiddenException({
        error: {
          code: 'CANNOT_REMOVE_OWNER',
          message: 'The project owner cannot be removed. Delete the project instead.',
        },
      });
    }

    // Auto-unassign tasks + delete membership in one transaction
    const affectedTasks = await this.prisma.task.findMany({
      where: { projectId, assigneeId: userId },
      select: { id: true, title: true },
    });

    await this.prisma.$transaction([
      this.prisma.task.updateMany({
        where: { projectId, assigneeId: userId },
        data: { assigneeId: null },
      }),
      this.prisma.projectMember.delete({
        where: { projectId_userId: { projectId, userId } },
      }),
    ]);

    // Log activity
    await this.activityService.log({
      projectId,
      actorId,
      type: ActivityType.MEMBER_REMOVED,
      metadata: {
        removedUserName: membership.user.name,
        removedUserEmail: membership.user.email,
        unassignedTaskCount: affectedTasks.length,
      },
    });

    // Emit socket events
    this.eventsService.emitToProject(projectId, 'member:removed', {
      userId,
      userName: membership.user.name,
    });
    this.eventsService.emitToUser(userId, 'member:removed', {
      projectId,
      message: 'You have been removed from this project.',
    });

    // Emit task:unassigned for each affected task
    for (const task of affectedTasks) {
      this.eventsService.emitToProject(projectId, 'task:unassigned', {
        taskId: task.id,
        oldAssigneeId: userId,
      });
      this.eventsService.emitToUser(userId, 'task:unassigned', {
        taskId: task.id,
        projectId,
      });
    }

    this.eventsService.emitToProject(projectId, 'activity:new', {
      type: ActivityType.MEMBER_REMOVED,
      metadata: { removedUserName: membership.user.name },
    });

    return { data: { message: 'Member removed successfully.' } };
  }
}

import { Injectable } from '@nestjs/common';
import { TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Dashboard aggregation — 5 independent queries run concurrently.
   */
  async getDashboard(userId: string) {
    // Get user's project IDs first
    const memberships = await this.prisma.projectMember.findMany({
      where: { userId },
      select: { projectId: true },
    });
    const projectIds = memberships.map((m) => m.projectId);

    // Start of current week (Monday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    startOfWeek.setHours(0, 0, 0, 0);

    const [
      projectCount,
      assignedByStatus,
      completedThisWeek,
      busiestProject,
      recentActivity,
    ] = await Promise.all([
      // 1. Projects the user is in
      this.prisma.projectMember.count({ where: { userId } }),

      // 2. Assigned tasks grouped by status
      this.prisma.task.groupBy({
        by: ['status'],
        where: { assigneeId: userId },
        _count: { id: true },
      }),

      // 3. Completed this week
      this.prisma.task.count({
        where: {
          assigneeId: userId,
          status: TaskStatus.DONE,
          completedAt: { gte: startOfWeek },
        },
      }),

      // 4. Project with most open tasks (scoped to user's projects)
      projectIds.length > 0
        ? this.prisma.task
            .groupBy({
              by: ['projectId'],
              where: {
                projectId: { in: projectIds },
                status: { not: TaskStatus.DONE },
              },
              _count: { id: true },
              orderBy: { _count: { id: 'desc' } },
              take: 1,
            })
            .then(async (result) => {
              if (result.length === 0) return null;
              const project = await this.prisma.project.findUnique({
                where: { id: result[0].projectId },
                select: { id: true, name: true },
              });
              return project ? { ...project, openTaskCount: result[0]._count.id } : null;
            })
        : Promise.resolve(null),

      // 5. Recent activity across user's projects
      projectIds.length > 0
        ? this.prisma.activityLog.findMany({
            where: { projectId: { in: projectIds } },
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: {
              actor: { select: { id: true, name: true, email: true } },
              project: { select: { id: true, name: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    // Format assignedByStatus into a clean object
    const assignedStats = {
      TODO: 0,
      IN_PROGRESS: 0,
      DONE: 0,
    };
    for (const group of assignedByStatus) {
      assignedStats[group.status] = group._count.id;
    }

    return {
      data: {
        projectCount,
        assignedByStatus: assignedStats,
        completedThisWeek,
        busiestProject,
        recentActivity,
      },
    };
  }

  /**
   * Cross-project "assigned to me" tasks.
   */
  async getAssignedTasks(userId: string, page: number = 1, pageSize: number = 20) {
    const take = Math.min(pageSize, 100);
    const skip = (page - 1) * take;

    const [data, total] = await Promise.all([
      this.prisma.task.findMany({
        where: { assigneeId: userId },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
        include: {
          project: { select: { id: true, name: true } },
          creator: { select: { id: true, name: true, email: true } },
          _count: { select: { comments: true } },
        },
      }),
      this.prisma.task.count({ where: { assigneeId: userId } }),
    ]);

    return {
      data,
      meta: {
        page,
        pageSize: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    };
  }
}

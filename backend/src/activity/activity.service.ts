import { Injectable } from '@nestjs/common';
import { ActivityType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface LogActivityParams {
  projectId: string;
  actorId: string;
  type: ActivityType;
  metadata?: Record<string, any>;
}

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Log an activity event. Called by other services after mutations.
   */
  async log(params: LogActivityParams) {
    return this.prisma.activityLog.create({
      data: {
        projectId: params.projectId,
        actorId: params.actorId,
        type: params.type,
        metadata: params.metadata ?? undefined,
      },
    });
  }

  /**
   * Get paginated activity feed for a project (reverse-chronological).
   */
  async findAll(projectId: string, page: number = 1, pageSize: number = 20) {
    const take = Math.min(pageSize, 100);
    const skip = (page - 1) * take;

    const [data, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
      }),
      this.prisma.activityLog.count({ where: { projectId } }),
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

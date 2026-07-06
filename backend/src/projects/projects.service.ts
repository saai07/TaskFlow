import { Injectable, NotFoundException } from '@nestjs/common';
import { ProjectRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a project. The creator automatically becomes the OWNER member
   * in the same transaction.
   */
  async create(dto: CreateProjectDto, userId: string) {
    const project = await this.prisma.$transaction(async (tx) => {
      const proj = await tx.project.create({
        data: {
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          ownerId: userId,
        },
      });

      await tx.projectMember.create({
        data: {
          projectId: proj.id,
          userId,
          role: ProjectRole.OWNER,
        },
      });

      return proj;
    });

    return {
      data: project,
    };
  }

  /**
   * List all projects the user is a member of.
   */
  async findAllForUser(userId: string) {
    const memberships = await this.prisma.projectMember.findMany({
      where: { userId },
      include: {
        project: {
          include: {
            _count: { select: { tasks: true, members: true } },
            owner: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { project: { createdAt: 'desc' } },
    });

    const projects = memberships.map((m) => ({
      ...m.project,
      role: m.role,
    }));

    return { data: projects };
  }

  /**
   * Get a single project's details.
   * ProjectMemberGuard already ensures the user is a member.
   */
  async findOne(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        _count: { select: { tasks: true } },
      },
    });

    if (!project) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Project not found.' },
      });
    }

    return { data: project };
  }

  /**
   * Delete a project. Cascades through members, tasks, comments, activity.
   * ProjectRoleGuard(OWNER) ensures only the owner can call this.
   */
  async remove(projectId: string) {
    await this.prisma.project.delete({
      where: { id: projectId },
    });

    return { data: { message: 'Project deleted successfully.' } };
  }
}

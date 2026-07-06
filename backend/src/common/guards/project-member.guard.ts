import {
  Injectable,
  CanActivate,
  ExecutionContext,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Guard that checks if the authenticated user is a member of the project
 * specified by :projectId in the route params.
 *
 * Returns 404 (not 403) when the user is not a member — avoids leaking
 * that the project exists to non-members.
 *
 * Attaches the membership row (with role) to `req.projectMembership`
 * so downstream guards/controllers don't need to re-query.
 */
@Injectable()
export class ProjectMemberGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const projectId = request.params.projectId;

    if (!user || !projectId) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Project not found.' },
      });
    }

    const membership = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId, userId: user.id },
      },
    });

    if (!membership) {
      throw new NotFoundException({
        error: { code: 'NOT_FOUND', message: 'Project not found.' },
      });
    }

    // Attach membership for downstream use
    request.projectMembership = membership;
    return true;
  }
}

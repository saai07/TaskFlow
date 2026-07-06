import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  mixin,
  Type,
} from '@nestjs/common';
import { ProjectRole } from '@prisma/client';

/**
 * Factory guard that checks if the authenticated user has the required role
 * in the current project. Must run AFTER ProjectMemberGuard (which attaches
 * req.projectMembership).
 *
 * Usage: @UseGuards(JwtAuthGuard, ProjectMemberGuard, ProjectRoleGuard(ProjectRole.OWNER))
 */
export function ProjectRoleGuard(requiredRole: ProjectRole): Type<CanActivate> {
  @Injectable()
  class ProjectRoleGuardMixin implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const request = context.switchToHttp().getRequest();
      const membership = request.projectMembership;

      if (!membership) {
        throw new ForbiddenException({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to perform this action.',
          },
        });
      }

      if (membership.role !== requiredRole) {
        throw new ForbiddenException({
          error: {
            code: 'INSUFFICIENT_ROLE',
            message: `This action requires the ${requiredRole} role.`,
          },
        });
      }

      return true;
    }
  }

  return mixin(ProjectRoleGuardMixin);
}

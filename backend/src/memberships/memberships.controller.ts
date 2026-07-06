import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ProjectRole } from '@prisma/client';
import { MembershipsService } from './memberships.service';
import { InviteMemberDto } from './dto/invite-member.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ProjectMemberGuard } from '../common/guards/project-member.guard';
import { ProjectRoleGuard } from '../common/guards/project-role.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('projects/:projectId/members')
@UseGuards(JwtAuthGuard, ProjectMemberGuard)
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Get()
  findAll(@Param('projectId') projectId: string) {
    return this.membershipsService.findAll(projectId);
  }

  @Post()
  @UseGuards(ProjectRoleGuard(ProjectRole.OWNER))
  invite(
    @Param('projectId') projectId: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.membershipsService.invite(projectId, dto.email, actorId);
  }

  @Delete(':userId')
  @UseGuards(ProjectRoleGuard(ProjectRole.OWNER))
  remove(
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.membershipsService.remove(projectId, userId, actorId);
  }
}

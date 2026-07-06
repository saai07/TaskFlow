import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ProjectMemberGuard } from '../common/guards/project-member.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller()
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  // ─── Project-scoped task endpoints ───────────────────────────────

  @Post('projects/:projectId/tasks')
  @UseGuards(JwtAuthGuard, ProjectMemberGuard)
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateTaskDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.tasksService.create(projectId, dto, userId);
  }

  @Get('projects/:projectId/tasks')
  @UseGuards(JwtAuthGuard, ProjectMemberGuard)
  findAll(
    @Param('projectId') projectId: string,
    @Query() query: TaskQueryDto,
  ) {
    return this.tasksService.findAll(projectId, query);
  }

  @Get('projects/:projectId/tasks/board')
  @UseGuards(JwtAuthGuard, ProjectMemberGuard)
  findBoard(@Param('projectId') projectId: string) {
    return this.tasksService.findBoard(projectId);
  }

  // ─── Task-level endpoints (no :projectId in URL) ──────────────

  @Get('tasks/:id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.tasksService.findOne(id, userId);
  }

  @Patch('tasks/:id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.tasksService.update(id, dto, userId);
  }

  @Delete('tasks/:id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.tasksService.remove(id, userId);
  }
}

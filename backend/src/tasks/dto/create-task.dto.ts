import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, IsDateString } from 'class-validator';
import { TaskStatus, Priority } from '@prisma/client';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty({ message: 'Task title is required.' })
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(TaskStatus, { message: 'Status must be TODO, IN_PROGRESS, or DONE.' })
  @IsOptional()
  status?: TaskStatus;

  @IsEnum(Priority, { message: 'Priority must be LOW, MEDIUM, or HIGH.' })
  @IsOptional()
  priority?: Priority;

  @IsDateString({}, { message: 'Due date must be a valid ISO date string.' })
  @IsOptional()
  dueDate?: string;

  @IsUUID('4', { message: 'Assignee ID must be a valid UUID.' })
  @IsOptional()
  assigneeId?: string;
}

import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { TaskStatus, Priority } from '@prisma/client';

export class TaskQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  pageSize?: number;

  @IsEnum(TaskStatus)
  @IsOptional()
  status?: TaskStatus;

  @IsUUID('4')
  @IsOptional()
  assigneeId?: string;

  @IsEnum(Priority)
  @IsOptional()
  priority?: Priority;

  @IsString()
  @IsOptional()
  search?: string;

  @IsEnum(['priority', 'dueDate', 'createdAt'], {
    message: 'sortBy must be priority, dueDate, or createdAt.',
  })
  @IsOptional()
  sortBy?: 'priority' | 'dueDate' | 'createdAt';

  @IsEnum(['asc', 'desc'], { message: 'sortDir must be asc or desc.' })
  @IsOptional()
  sortDir?: 'asc' | 'desc';
}

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueDate: string | null;
  completedAt: string | null;
  creatorId: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  creator: { id: string; name: string; email: string };
  assignee: { id: string; name: string; email: string } | null;
  _count?: { comments: number };
  comments?: Array<{
    id: string;
    body: string;
    createdAt: string;
    author: { id: string; name: string; email: string };
  }>;
  project?: { id: string; name: string; ownerId: string };
}

export interface TasksBoard {
  TODO: Task[];
  IN_PROGRESS: Task[];
  DONE: Task[];
}

export interface BacklogResponse {
  data: Task[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface BacklogFilters {
  page?: number;
  pageSize?: number;
  status?: string;
  assigneeId?: string;
  priority?: string;
  search?: string;
  sortBy?: string;
  sortDir?: string;
}

export function useTasksBoard(projectId: string | undefined) {
  return useQuery<TasksBoard>({
    queryKey: ['tasks', 'board', projectId],
    queryFn: async () => {
      const res = await apiClient.get(`/projects/${projectId}/tasks/board`);
      return res.data.data;
    },
    enabled: !!projectId,
  });
}

export function useTasksBacklog(projectId: string | undefined, filters: BacklogFilters) {
  return useQuery<BacklogResponse>({
    queryKey: ['tasks', 'backlog', projectId, filters],
    queryFn: async () => {
      const res = await apiClient.get(`/projects/${projectId}/tasks`, { params: filters });
      return res.data;
    },
    enabled: !!projectId,
  });
}

export function useTaskDetail(taskId: string | undefined) {
  return useQuery<Task>({
    queryKey: ['task', taskId],
    queryFn: async () => {
      const res = await apiClient.get(`/tasks/${taskId}`);
      return res.data.data;
    },
    enabled: !!taskId,
  });
}

export function useCreateTask(projectId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      title: string;
      description?: string;
      status?: string;
      priority?: string;
      dueDate?: string;
      assigneeId?: string;
    }) => {
      const res = await apiClient.post(`/projects/${projectId}/tasks`, data);
      return res.data.data;
    },
    onSuccess: () => {
      // Invalidate board and backlog caches
      queryClient.invalidateQueries({ queryKey: ['tasks', 'board', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', 'backlog', projectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateTask(projectId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId, data }: { taskId: string; data: any }) => {
      const res = await apiClient.patch(`/tasks/${taskId}`, data);
      return res.data.data;
    },
    onSuccess: (updatedTask) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'board', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', 'backlog', projectId] });
      queryClient.invalidateQueries({ queryKey: ['task', updatedTask.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['assigned-tasks'] });
    },
  });
}

export function useDeleteTask(projectId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const res = await apiClient.delete(`/tasks/${taskId}`);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'board', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', 'backlog', projectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['assigned-tasks'] });
    },
  });
}

export function useCreateComment(taskId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: string) => {
      const res = await apiClient.post(`/tasks/${taskId}/comments`, { body });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    },
  });
}

export function useAssignedTasks(page: number = 1, pageSize: number = 20) {
  return useQuery<BacklogResponse>({
    queryKey: ['assigned-tasks', page, pageSize],
    queryFn: async () => {
      const res = await apiClient.get('/me/assigned-tasks', {
        params: { page, pageSize },
      });
      return res.data;
    },
    refetchOnMount: 'always',
  });
}

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: 'OWNER' | 'MEMBER';
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export function useProjectMembers(projectId: string | undefined) {
  return useQuery<ProjectMember[]>({
    queryKey: ['project-members', projectId],
    queryFn: async () => {
      const res = await apiClient.get(`/projects/${projectId}/members`);
      return res.data.data;
    },
    enabled: !!projectId,
  });
}

export function useInviteMember(projectId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (email: string) => {
      const res = await apiClient.post(`/projects/${projectId}/members`, { email });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useRemoveMember(projectId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiClient.delete(`/projects/${projectId}/members/${userId}`);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      // Invalidate tasks as unassignment may have triggered
      queryClient.invalidateQueries({ queryKey: ['tasks', 'board', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', 'backlog', projectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

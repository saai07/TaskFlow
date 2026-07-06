import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';

export interface DashboardData {
  projectCount: number;
  assignedByStatus: {
    TODO: number;
    IN_PROGRESS: number;
    DONE: number;
  };
  completedThisWeek: number;
  busiestProject: {
    id: string;
    name: string;
    openTaskCount: number;
  } | null;
  recentActivity: Array<{
    id: string;
    projectId: string;
    actorId: string;
    type: string;
    metadata: any;
    createdAt: string;
    actor: { id: string; name: string; email: string };
    project: { id: string; name: string };
  }>;
}

export function useDashboard() {
  return useQuery<DashboardData>({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await apiClient.get('/dashboard');
      return res.data.data;
    },
    refetchOnMount: 'always',
  });
}

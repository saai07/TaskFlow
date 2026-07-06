import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';

export interface ActivityResponse {
  data: Array<{
    id: string;
    projectId: string;
    actorId: string;
    type: string;
    metadata: any;
    createdAt: string;
    actor: { id: string; name: string; email: string };
  }>;
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function useProjectActivity(
  projectId: string | undefined,
  page: number = 1,
  pageSize: number = 20,
) {
  return useQuery<ActivityResponse>({
    queryKey: ['project-activity', projectId, page, pageSize],
    queryFn: async () => {
      const res = await apiClient.get(`/projects/${projectId}/activity`, {
        params: { page, pageSize },
      });
      return res.data;
    },
    enabled: !!projectId,
  });
}

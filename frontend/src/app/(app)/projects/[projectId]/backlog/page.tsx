'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useProjects } from '../../../../../hooks/useProjects';
import { useTasksBacklog, BacklogFilters } from '../../../../../hooks/useTasks';
import { useSocket, useProjectRoom } from '../../../../../providers/socket-provider';
import ProjectHeader from '../../../../../components/projects/ProjectHeader';
import FilterBar from '../../../../../components/tasks/FilterBar';
import PaginationControl from '../../../../../components/tasks/PaginationControl';
import TaskDetailModal from '../../../../../components/tasks/TaskDetailModal';
import { Calendar, User, MessageSquare } from 'lucide-react';

export default function ProjectBacklogPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const socket = useSocket();
  const projectId = params?.projectId as string;

  const { projects, isLoading: projectsLoading } = useProjects();

  const [filters, setFilters] = useState<BacklogFilters>({
    page: 1,
    pageSize: 10,
    status: undefined,
    priority: undefined,
    assigneeId: undefined,
    search: undefined,
    sortBy: 'createdAt',
    sortDir: 'desc',
  });

  const { data: backlog, isLoading: backlogLoading, isError } = useTasksBacklog(projectId, filters);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  // Join/leave real-time gateway
  useProjectRoom(projectId);

  const currentProject = projects.find((p) => p.id === projectId);

  // Real-time invalidations on task events
  useEffect(() => {
    if (!socket || !projectId) return;

    const invalidateBacklog = () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'backlog', projectId] });
    };

    socket.on('task:created', invalidateBacklog);
    socket.on('task:updated', invalidateBacklog);
    socket.on('task:moved', invalidateBacklog);
    socket.on('task:assigned', invalidateBacklog);
    socket.on('task:unassigned', invalidateBacklog);
    socket.on('task:deleted', invalidateBacklog);

    return () => {
      socket.off('task:created', invalidateBacklog);
      socket.off('task:updated', invalidateBacklog);
      socket.off('task:moved', invalidateBacklog);
      socket.off('task:assigned', invalidateBacklog);
      socket.off('task:unassigned', invalidateBacklog);
      socket.off('task:deleted', invalidateBacklog);
    };
  }, [socket, projectId, queryClient]);

  if (projectsLoading || backlogLoading) {
    return (
      <div className="page-container" style={{ gap: '24px' }}>
        <div className="skeleton" style={{ height: '140px' }}></div>
        <div className="skeleton" style={{ height: '40px' }}></div>
        <div className="skeleton" style={{ height: '300px' }}></div>
      </div>
    );
  }

  if (isError || !backlog || !currentProject) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
        <h2 style={{ color: 'var(--danger)' }}>Project Not Found</h2>
        <p style={{ color: 'var(--text-secondary)' }}>You are not authorized to access this workspace.</p>
        <button className="btn btn-primary" onClick={() => router.push('/dashboard')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  const handlePageChange = (newPage: number) => {
    setFilters({ ...filters, page: newPage });
  };

  const handleFiltersChange = (newFilters: BacklogFilters) => {
    setFilters(newFilters);
  };

  return (
    <div className="page-container">
      <ProjectHeader
        projectId={projectId}
        projectName={currentProject.name}
        role={currentProject.role}
      />

      {/* Filter and Control Bar */}
      <FilterBar
        projectId={projectId}
        filters={filters}
        onChange={handleFiltersChange}
      />

      {/* Backlog Table */}
      <div className="table-container">
        {backlog.data.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '48px 0',
            color: 'var(--text-secondary)',
          }}>
            No tasks match the selected filters.
          </div>
        ) : (
          <table className="task-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Due Date</th>
                <th>Created At</th>
              </tr>
            </thead>
            <tbody>
              {backlog.data.map((task) => {
                const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'DONE';
                const statusBadges = {
                  TODO: 'badge-todo',
                  IN_PROGRESS: 'badge-in-progress',
                  DONE: 'badge-done',
                };
                return (
                  <tr key={task.id} onClick={() => setActiveTaskId(task.id)}>
                    <td style={{ fontWeight: 600 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{task.title}</span>
                        {task._count && task._count.comments > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.75rem', color: 'var(--text-muted)' }} title="Comments">
                            <MessageSquare size={12} />
                            <span>{task._count.comments}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${statusBadges[task.status]}`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${task.priority.toLowerCase()}`}>
                        {task.priority}
                      </span>
                    </td>
                    <td>
                      {task.assignee ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div
                            className="task-card-assignee"
                            style={{ width: '20px', height: '20px', fontSize: '0.65rem' }}
                          >
                            {task.assignee.name[0]}
                          </div>
                          <span style={{ fontSize: '0.85rem' }}>{task.assignee.name}</span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Unassigned</span>
                      )}
                    </td>
                    <td>
                      {task.dueDate ? (
                        <span className={isOverdue ? 'error-text' : ''} style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px', marginTop: 0 }}>
                          <Calendar size={12} />
                          {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>-</span>
                      )}
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                      {new Date(task.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination component */}
      <PaginationControl
        page={filters.page || 1}
        pageSize={filters.pageSize || 10}
        total={backlog.meta.total}
        totalPages={backlog.meta.totalPages}
        onPageChange={handlePageChange}
      />

      {/* Task detail Modal trigger */}
      {activeTaskId && (
        <TaskDetailModal
          taskId={activeTaskId}
          projectId={projectId}
          onClose={() => setActiveTaskId(null)}
        />
      )}
    </div>
  );
}

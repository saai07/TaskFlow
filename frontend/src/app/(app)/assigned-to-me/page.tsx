'use client';

import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAssignedTasks } from '../../../hooks/useTasks';
import { useSocket } from '../../../providers/socket-provider';
import { useAuthStore } from '../../../stores/auth-store';
import PaginationControl from '../../../components/tasks/PaginationControl';
import TaskDetailModal from '../../../components/tasks/TaskDetailModal';
import { Calendar, Inbox, CheckCircle2 } from 'lucide-react';

export default function AssignedToMePage() {
  const queryClient = useQueryClient();
  const socket = useSocket();
  const { user: currentUser } = useAuthStore();
  const [page, setPage] = useState(1);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [activeProjId, setActiveProjId] = useState<string | null>(null);

  const { data: backlog, isLoading, isError, refetch } = useAssignedTasks(page, 10);

  // Real-time assignment listener (bound to personal room 'user:{userId}')
  useEffect(() => {
    if (!socket || !currentUser) return;

    const handleInvalidate = () => {
      queryClient.invalidateQueries({ queryKey: ['assigned-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    };

    // Events emitted specifically to this user or project room
    socket.on('task:assigned', handleInvalidate);
    socket.on('task:unassigned', handleInvalidate);
    socket.on('task:moved', handleInvalidate);
    socket.on('task:deleted', handleInvalidate);

    return () => {
      socket.off('task:assigned', handleInvalidate);
      socket.off('task:unassigned', handleInvalidate);
      socket.off('task:moved', handleInvalidate);
      socket.off('task:deleted', handleInvalidate);
    };
  }, [socket, currentUser, queryClient]);

  if (isLoading) {
    return (
      <div className="page-container" style={{ gap: '24px' }}>
        <h1 style={{ fontFamily: 'Outfit', fontSize: '2rem' }}>Assigned to Me</h1>
        <div className="skeleton" style={{ height: '300px' }}></div>
      </div>
    );
  }

  if (isError || !backlog) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
        <h2 style={{ color: 'var(--danger)' }}>Failed to load Assigned Tasks</h2>
        <p style={{ color: 'var(--text-secondary)' }}>Check connection and try again.</p>
        <button className="btn btn-primary" onClick={() => refetch()}>
          Retry
        </button>
      </div>
    );
  }

  const handleRowClick = (taskId: string, projectId: string) => {
    setActiveTaskId(taskId);
    setActiveProjId(projectId);
  };

  return (
    <div className="page-container">
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontFamily: 'Outfit', fontSize: '2rem', fontWeight: 700, marginBottom: '6px' }}>Assigned to Me</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Tasks across all workspaces assigned specifically to you.</p>
      </div>

      {/* Task List Table */}
      <div className="table-container">
        {backlog.data.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '64px 24px',
            color: 'var(--text-secondary)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px',
          }}>
            <Inbox size={36} style={{ color: 'var(--text-muted)' }} />
            <div>
              <span style={{ display: 'block', fontSize: '1rem', fontWeight: 600, color: '#ffffff' }}>All caught up!</span>
              <span style={{ display: 'block', fontSize: '0.85rem', marginTop: '4px' }}>No tasks currently assigned to you.</span>
            </div>
          </div>
        ) : (
          <table className="task-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Project</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Due Date</th>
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
                  <tr key={task.id} onClick={() => handleRowClick(task.id, task.projectId)}>
                    <td style={{ fontWeight: 600 }}>{task.title}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>📁 {task.project?.name}</td>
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
                      {task.dueDate ? (
                        <span className={isOverdue ? 'error-text' : ''} style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px', marginTop: 0 }}>
                          <Calendar size={12} />
                          {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <PaginationControl
        page={page}
        pageSize={10}
        total={backlog.meta.total}
        totalPages={backlog.meta.totalPages}
        onPageChange={setPage}
      />

      {/* Task Settings Modal */}
      {activeTaskId && activeProjId && (
        <TaskDetailModal
          taskId={activeTaskId}
          projectId={activeProjId}
          onClose={() => {
            setActiveTaskId(null);
            setActiveProjId(null);
          }}
        />
      )}
    </div>
  );
}

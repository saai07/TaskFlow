'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useProjects } from '../../../../../hooks/useProjects';
import { useTasksBoard, TasksBoard, Task } from '../../../../../hooks/useTasks';
import { useSocket, useProjectRoom } from '../../../../../providers/socket-provider';
import ProjectHeader from '../../../../../components/projects/ProjectHeader';
import TaskDetailModal from '../../../../../components/tasks/TaskDetailModal';
import BoardColumn from '../../../../../components/tasks/BoardColumn';
import TaskCard from '../../../../../components/tasks/TaskCard';

export default function ProjectBoardPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const socket = useSocket();
  const projectId = params?.projectId as string;

  const { projects, isLoading: projectsLoading } = useProjects();
  const { data: board, isLoading: boardLoading, isError } = useTasksBoard(projectId);

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  // Join/leave the socket room for this project
  useProjectRoom(projectId);

  // Find current project details
  const currentProject = projects.find((p) => p.id === projectId);

  // Set up real-time listener cache updates
  useEffect(() => {
    if (!socket || !projectId) return;

    // Helper to update board columns
    const updateColumnCache = (updater: (oldBoard: TasksBoard) => TasksBoard) => {
      queryClient.setQueryData<TasksBoard>(['tasks', 'board', projectId], (old) => {
        if (!old) return old;
        return updater(old);
      });
    };

    socket.on('task:created', (payload: { data: Task }) => {
      const newTask = payload.data;
      updateColumnCache((old) => {
        const col = newTask.status;
        // Check if already exists to prevent duplicate
        if (old[col].some((t) => t.id === newTask.id)) return old;
        return {
          ...old,
          [col]: [newTask, ...old[col]],
        };
      });
    });

    socket.on('task:updated', (payload: { data: Task }) => {
      const updatedTask = payload.data;
      updateColumnCache((old) => {
        const col = updatedTask.status;
        return {
          ...old,
          [col]: old[col].map((t) => (t.id === updatedTask.id ? updatedTask : t)),
        };
      });
    });

    socket.on('task:moved', (payload: { data: Task; fromStatus: string; toStatus: string }) => {
      const { data: movedTask, fromStatus, toStatus } = payload;
      updateColumnCache((old) => {
        const sourceCol = fromStatus as keyof TasksBoard;
        const destCol = toStatus as keyof TasksBoard;
        
        // Remove from source column
        const filteredSource = old[sourceCol]?.filter((t) => t.id !== movedTask.id) || [];
        // Add to dest column
        const destList = old[destCol] || [];
        const existsInDest = destList.some((t) => t.id === movedTask.id);
        const updatedDest = existsInDest
          ? destList.map((t) => (t.id === movedTask.id ? movedTask : t))
          : [movedTask, ...destList];

        return {
          ...old,
          [sourceCol]: filteredSource,
          [destCol]: updatedDest,
        };
      });
    });

    socket.on('task:assigned', (payload: { data: Task }) => {
      const updatedTask = payload.data;
      updateColumnCache((old) => {
        const col = updatedTask.status;
        return {
          ...old,
          [col]: old[col].map((t) => (t.id === updatedTask.id ? updatedTask : t)),
        };
      });
    });

    socket.on('task:unassigned', (payload: { taskId: string; oldAssigneeId: string }) => {
      updateColumnCache((old) => {
        const newBoard = { ...old };
        (['TODO', 'IN_PROGRESS', 'DONE'] as const).forEach((col) => {
          newBoard[col] = newBoard[col].map((t) => {
            if (t.id === payload.taskId) {
              return { ...t, assigneeId: null, assignee: null };
            }
            return t;
          });
        });
        return newBoard;
      });
    });

    socket.on('task:deleted', (payload: { taskId: string; status: string }) => {
      updateColumnCache((old) => {
        const col = payload.status as keyof TasksBoard;
        return {
          ...old,
          [col]: old[col]?.filter((t) => t.id !== payload.taskId) || [],
        };
      });
    });

    return () => {
      socket.off('task:created');
      socket.off('task:updated');
      socket.off('task:moved');
      socket.off('task:assigned');
      socket.off('task:unassigned');
      socket.off('task:deleted');
    };
  }, [socket, projectId, queryClient]);

  if (projectsLoading || boardLoading) {
    return (
      <div className="page-container" style={{ gap: '24px' }}>
        <div className="skeleton" style={{ height: '140px' }}></div>
        <div style={{ display: 'flex', gap: '20px', flexGrow: 1 }}>
          <div className="skeleton" style={{ flex: 1, height: '400px' }}></div>
          <div className="skeleton" style={{ flex: 1, height: '400px' }}></div>
          <div className="skeleton" style={{ flex: 1, height: '400px' }}></div>
        </div>
      </div>
    );
  }

  if (isError || !board || !currentProject) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
        <h2 style={{ color: 'var(--danger)' }}>Project Not Found</h2>
        <p style={{ color: 'var(--text-secondary)' }}>You are not authorized to access this workspace or it has been deleted.</p>
        <button className="btn btn-primary" onClick={() => router.push('/dashboard')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="page-container">
      <ProjectHeader
        projectId={projectId}
        projectName={currentProject.name}
        role={currentProject.role}
      />

      {/* Board Layout columns */}
      <div className="board-container">
        {(['TODO', 'IN_PROGRESS', 'DONE'] as const).map((colKey) => {
          const list = board[colKey] || [];
          const titles = {
            TODO: 'To Do',
            IN_PROGRESS: 'In Progress',
            DONE: 'Done',
          };
          const badges = {
            TODO: 'badge-todo',
            IN_PROGRESS: 'badge-in-progress',
            DONE: 'badge-done',
          };

          return (
            <BoardColumn
              key={colKey}
              title={titles[colKey]}
              badgeClass={badges[colKey]}
              count={list.length}
            >
              {list.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '32px 0',
                  color: 'var(--text-muted)',
                  fontSize: '0.85rem',
                  border: '1px dashed var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                }}>
                  No tasks in this column.
                </div>
              ) : (
                list.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onClick={() => setActiveTaskId(task.id)}
                  />
                ))
              )}
            </BoardColumn>
          );
        })}
      </div>

      {/* Task Details Popup */}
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

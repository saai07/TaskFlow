'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTaskDetail, useUpdateTask, useCreateComment } from '../../hooks/useTasks';
import { useProjectMembers } from '../../hooks/useMembers';
import { useAuthStore } from '../../stores/auth-store';
import {
  X,
  Calendar,
  User,
  AlertCircle,
  MessageSquare,
  Send,
  Trash
} from 'lucide-react';

interface TaskDetailModalProps {
  taskId: string;
  projectId: string;
  onClose: () => void;
  onDeleteSuccess?: () => void;
}

const taskSchema = z.object({
  title: z.string().min(1, 'Task title is required.'),
  description: z.string().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.string().nullable().optional(),
});

type TaskFields = z.infer<typeof taskSchema>;

export default function TaskDetailModal({
  taskId,
  projectId,
  onClose,
  onDeleteSuccess
}: TaskDetailModalProps) {
  const { user: currentUser } = useAuthStore();
  const { data: task, isLoading, isError, refetch } = useTaskDetail(taskId);
  const updateTask = useUpdateTask(projectId);
  const createComment = useCreateComment(taskId);
  const { data: members = [] } = useProjectMembers(projectId);

  const [activeTab, setActiveTab] = useState<'details' | 'comments'>('details');
  const [commentBody, setCommentBody] = useState('');
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<TaskFields>({
    resolver: zodResolver(taskSchema),
  });

  // Reset form when task loads
  useEffect(() => {
    if (task) {
      reset({
        title: task.title,
        description: task.description || '',
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
        assigneeId: task.assigneeId || '',
      });
    }
  }, [task, reset]);

  if (isLoading) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" style={{ padding: '40px', alignItems: 'center', justifyContent: 'center' }}>
          <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }}></div>
          <p style={{ marginTop: '16px', color: 'var(--text-secondary)' }}>Loading task details...</p>
        </div>
      </div>
    );
  }

  if (isError || !task) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" style={{ padding: '40px', alignItems: 'center', justifyContent: 'center' }}>
          <AlertCircle size={40} style={{ color: 'var(--danger)' }} />
          <p style={{ marginTop: '16px', color: 'var(--text-secondary)' }}>Failed to load task details.</p>
          <button className="btn btn-secondary" onClick={onClose} style={{ marginTop: '16px' }}>
            Close
          </button>
        </div>
      </div>
    );
  }

  const isOwnerOrAssignee = task.project?.ownerId === currentUser?.id || task.assigneeId === currentUser?.id;

  const onSubmit = async (data: TaskFields) => {
    setApiError(null);
    const updatedData: any = {
      title: data.title,
      description: data.description || null,
      status: data.status,
      priority: data.priority,
      dueDate: data.dueDate || null,
      assigneeId: data.assigneeId || null,
    };

    try {
      await updateTask.mutateAsync({ taskId, data: updatedData });
      refetch();
    } catch (err: any) {
      setApiError(err.response?.data?.error?.message || 'Failed to update task.');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim() || createComment.isPending) return;
    try {
      await createComment.mutateAsync(commentBody);
      setCommentBody('');
      refetch();
    } catch (err: any) {
      setApiError(err.response?.data?.error?.message || 'Failed to add comment.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Task Settings</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Tab Selection */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-color)',
          padding: '0 32px',
        }}>
          <button
            onClick={() => setActiveTab('details')}
            style={{
              padding: '16px 20px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'details' ? '2px solid var(--primary)' : '2px solid transparent',
              color: activeTab === 'details' ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '0.9rem',
            }}
          >
            Details
          </button>
          <button
            onClick={() => setActiveTab('comments')}
            style={{
              padding: '16px 20px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'comments' ? '2px solid var(--primary)' : '2px solid transparent',
              color: activeTab === 'comments' ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <MessageSquare size={16} /> Comments
            <span style={{ fontSize: '0.75rem', backgroundColor: 'var(--border-color)', padding: '2px 6px', borderRadius: '4px' }}>
              {task.comments?.length || 0}
            </span>
          </button>
        </div>

        <div className="modal-body" style={{ minHeight: '320px' }}>
          {apiError && (
            <div style={{
              padding: '12px 16px',
              backgroundColor: 'var(--danger-light)',
              border: '1px solid var(--danger)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--danger)',
              fontSize: '0.85rem',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <AlertCircle size={16} />
              <span>{apiError}</span>
            </div>
          )}

          {activeTab === 'details' ? (
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="form-group">
                <label className="form-label">Task Title</label>
                <input
                  type="text"
                  className="form-input"
                  disabled={updateTask.isPending}
                  {...register('title')}
                />
                {errors.title && <span className="error-text">{errors.title.message}</span>}
              </div>

              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                  <label className="form-label">Status</label>
                  <select
                    className="filter-select"
                    style={{ width: '100%', padding: '12px' }}
                    disabled={updateTask.isPending}
                    {...register('status')}
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="DONE">Done</option>
                  </select>
                  {errors.status && <span className="error-text">{errors.status.message}</span>}
                  {/* Inform user of Done-boundary constraint if they are not owner or assignee */}
                  {!isOwnerOrAssignee && (
                    <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                      * Only owner/assignee can change to/from Done status.
                    </span>
                  )}
                </div>

                <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                  <label className="form-label">Priority</label>
                  <select
                    className="filter-select"
                    style={{ width: '100%', padding: '12px' }}
                    disabled={updateTask.isPending}
                    {...register('priority')}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                  {errors.priority && <span className="error-text">{errors.priority.message}</span>}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                  <label className="form-label">Assignee</label>
                  <select
                    className="filter-select"
                    style={{ width: '100%', padding: '12px' }}
                    disabled={updateTask.isPending}
                    {...register('assigneeId')}
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.user.name} ({m.role.toLowerCase()})
                      </option>
                    ))}
                  </select>
                  {errors.assigneeId && <span className="error-text">{errors.assigneeId.message}</span>}
                </div>

                <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                  <label className="form-label">Due Date</label>
                  <input
                    type="date"
                    className="form-input"
                    disabled={updateTask.isPending}
                    {...register('dueDate')}
                  />
                  {errors.dueDate && <span className="error-text">{errors.dueDate.message}</span>}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input"
                  rows={4}
                  placeholder="Describe the task details..."
                  style={{ resize: 'none' }}
                  disabled={updateTask.isPending}
                  {...register('description')}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!isDirty || updateTask.isPending}
                >
                  {updateTask.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            /* Comments section */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
              <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '12px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Write a comment..."
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  disabled={createComment.isPending}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0 16px' }}
                  disabled={!commentBody.trim() || createComment.isPending}
                >
                  <Send size={16} />
                </button>
              </form>

              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                maxHeight: '280px',
                overflowY: 'auto',
                paddingRight: '6px',
              }}>
                {task.comments?.length === 0 ? (
                  <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0', fontSize: '0.9rem' }}>
                    No comments yet. Write the first one!
                  </p>
                ) : (
                  task.comments?.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        padding: '12px 16px',
                        backgroundColor: 'var(--bg-sidebar)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.8rem' }}>
                        <strong style={{ color: '#ffffff' }}>{c.author.name}</strong>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {new Date(c.createdAt).toLocaleDateString()} {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.9rem', lineHeight: '1.4', color: 'var(--text-primary)' }}>{c.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

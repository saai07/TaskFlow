'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useCreateTask } from '../../hooks/useTasks';
import { useProjectMembers } from '../../hooks/useMembers';
import { X, Calendar, AlertCircle } from 'lucide-react';

interface CreateTaskModalProps {
  projectId: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required.'),
  description: z.string().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  dueDate: z.string().optional().nullable().refine((val) => {
    if (!val) return true;
    const date = new Date(val);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date >= today;
  }, { message: 'Due date cannot be in the past.' }),
  assigneeId: z.string().optional().nullable(),
});

type CreateTaskFields = z.infer<typeof createTaskSchema>;

export default function CreateTaskModal({
  projectId,
  onClose,
  onSuccess
}: CreateTaskModalProps) {
  const createTask = useCreateTask(projectId);
  const { data: members = [] } = useProjectMembers(projectId);
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateTaskFields>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      status: 'TODO',
      priority: 'MEDIUM',
      title: '',
      description: '',
      dueDate: '',
      assigneeId: '',
    }
  });

  const onSubmit = async (data: CreateTaskFields) => {
    setApiError(null);
    try {
      const payload = {
        title: data.title,
        description: data.description || undefined,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate || undefined,
        assigneeId: data.assigneeId || undefined,
      };

      await createTask.mutateAsync(payload);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setApiError(err.response?.data?.error?.message || 'Failed to create task.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Create New Task</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="modal-body">
            {apiError && (
              <div style={{
                padding: '10px 14px',
                backgroundColor: 'var(--danger-light)',
                border: '1px solid var(--danger)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--danger)',
                fontSize: '0.85rem',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}>
                <AlertCircle size={16} />
                <span>{apiError}</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Task Title</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Design Landing Page"
                disabled={createTask.isPending}
                {...register('title')}
              />
              {errors.title && <span className="error-text">{errors.title.message}</span>}
            </div>

            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
                <label className="form-label">Initial Status</label>
                <select
                  className="filter-select"
                  style={{ width: '100%', padding: '12px' }}
                  disabled={createTask.isPending}
                  {...register('status')}
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                </select>
              </div>

              <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
                <label className="form-label">Priority</label>
                <select
                  className="filter-select"
                  style={{ width: '100%', padding: '12px' }}
                  disabled={createTask.isPending}
                  {...register('priority')}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
                <label className="form-label">Assignee</label>
                <select
                  className="filter-select"
                  style={{ width: '100%', padding: '12px' }}
                  disabled={createTask.isPending}
                  {...register('assigneeId')}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
                <label className="form-label">Due Date</label>
                <input
                  type="date"
                  className="form-input"
                  disabled={createTask.isPending}
                  {...register('dueDate')}
                />
                {errors.dueDate && <span className="error-text">{errors.dueDate.message}</span>}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Description (Optional)</label>
              <textarea
                className="form-input"
                rows={3}
                placeholder="Details about the deliverables..."
                style={{ resize: 'none' }}
                disabled={createTask.isPending}
                {...register('description')}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={createTask.isPending}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={createTask.isPending}
            >
              {createTask.isPending ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

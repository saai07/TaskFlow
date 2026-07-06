import React from 'react';
import { Calendar, User, MessageSquare } from 'lucide-react';
import { Task } from '../../hooks/useTasks';

interface TaskCardProps {
  task: Task;
  onClick: () => void;
}

export default function TaskCard({ task, onClick }: TaskCardProps) {
  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'DONE';

  return (
    <div className="task-card" onClick={onClick}>
      <div className="task-card-title">{task.title}</div>

      <div style={{ display: 'flex', gap: '6px' }}>
        <span
          className={`badge badge-${task.priority.toLowerCase()}`}
          style={{ fontSize: '0.65rem', padding: '2px 6px' }}
        >
          {task.priority}
        </span>
      </div>

      <div className="task-card-meta">
        {task.dueDate ? (
          <div className={`task-card-date ${isOverdue ? 'overdue' : ''}`}>
            <Calendar size={12} />
            <span>{new Date(task.dueDate).toLocaleDateString()}</span>
          </div>
        ) : (
          <div />
        )}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {task._count && task._count.comments > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
              }}
            >
              <MessageSquare size={12} />
              <span>{task._count.comments}</span>
            </div>
          )}

          {task.assignee ? (
            <div
              className="task-card-assignee"
              title={`Assigned to ${task.assignee.name}`}
            >
              {task.assignee.name[0]}
            </div>
          ) : (
            <div
              className="task-card-assignee"
              style={{
                backgroundColor: 'transparent',
                border: '1px dashed var(--border-color)',
                color: 'var(--text-muted)',
              }}
              title="Unassigned"
            >
              <User size={12} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

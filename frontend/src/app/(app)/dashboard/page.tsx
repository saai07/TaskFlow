'use client';

import React from 'react';
import Link from 'next/link';
import { useDashboard } from '../../../hooks/useDashboard';
import {
  FolderKanban,
  CheckCircle2,
  ListTodo,
  TrendingUp,
  Activity,
  User,
  ArrowRight
} from 'lucide-react';

export default function DashboardPage() {
  const { data: stats, isLoading, isError, refetch } = useDashboard();

  if (isLoading) {
    return (
      <div className="page-container" style={{ gap: '24px' }}>
        <h1 style={{ fontFamily: 'Outfit', fontSize: '2rem' }}>Dashboard</h1>
        <div className="dashboard-grid">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: '110px' }}></div>
          ))}
        </div>
        <div className="skeleton" style={{ height: '350px' }}></div>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
        <h2 style={{ color: 'var(--danger)' }}>Failed to load Dashboard data</h2>
        <p style={{ color: 'var(--text-secondary)' }}>Please check your backend connection and try again.</p>
        <button className="btn btn-primary" onClick={() => refetch()}>
          Retry Fetch
        </button>
      </div>
    );
  }

  // Format activity action helper
  const formatActivityText = (type: string, actorName: string, metadata: any) => {
    switch (type) {
      case 'TASK_CREATED':
        return (
          <>
            <strong>{actorName}</strong> created task <strong>"{metadata?.taskTitle}"</strong>
          </>
        );
      case 'TASK_UPDATED':
        return (
          <>
            <strong>{actorName}</strong> updated task <strong>"{metadata?.taskTitle}"</strong>
          </>
        );
      case 'TASK_MOVED':
        return (
          <>
            <strong>{actorName}</strong> moved <strong>"{metadata?.taskTitle}"</strong> from{' '}
            <span className="badge badge-todo">{metadata?.fromStatus}</span> to{' '}
            <span className="badge badge-in-progress" style={{
              backgroundColor: metadata?.toStatus === 'DONE' ? 'var(--success-light)' : 'rgba(99, 102, 241, 0.15)',
              color: metadata?.toStatus === 'DONE' ? 'var(--success)' : 'var(--primary)',
            }}>{metadata?.toStatus}</span>
          </>
        );
      case 'TASK_ASSIGNED':
        return (
          <>
            <strong>{actorName}</strong> assigned <strong>"{metadata?.taskTitle}"</strong> to{' '}
            <strong>{metadata?.assigneeName}</strong>
          </>
        );
      case 'TASK_UNASSIGNED':
        return (
          <>
            <strong>{actorName}</strong> unassigned <strong>"{metadata?.taskTitle}"</strong>
          </>
        );
      case 'MEMBER_INVITED':
        return (
          <>
            <strong>{actorName}</strong> invited <strong>{metadata?.invitedUserName}</strong> to the project
          </>
        );
      case 'MEMBER_REMOVED':
        return (
          <>
            <strong>{actorName}</strong> removed <strong>{metadata?.removedUserName}</strong> from the project
          </>
        );
      case 'COMMENT_ADDED':
        return (
          <>
            <strong>{actorName}</strong> commented on <strong>"{metadata?.taskTitle}"</strong>:{' '}
            <em style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '4px', borderLeft: '2px solid var(--border-color)', paddingLeft: '8px' }}>
              "{metadata?.commentPreview}"
            </em>
          </>
        );
      default:
        return <span>System activity log.</span>;
    }
  };

  const totalAssignedTasks =
    (stats.assignedByStatus.TODO || 0) +
    (stats.assignedByStatus.IN_PROGRESS || 0) +
    (stats.assignedByStatus.DONE || 0);

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div>
          <h1 style={{ fontFamily: 'Outfit', fontSize: '2rem', fontWeight: 700, marginBottom: '6px' }}>Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>An aggregated snapshot of your workspace metrics.</p>
        </div>
      </div>

      {/* Stats Cards Grid */}
      <div className="dashboard-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <FolderKanban size={24} />
          </div>
          <div className="stat-details">
            <span className="stat-value">{stats.projectCount}</span>
            <span className="stat-label">Active Projects</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(99, 102, 241, 0.15)', color: 'var(--primary)' }}>
            <ListTodo size={24} />
          </div>
          <div className="stat-details">
            <span className="stat-value">{totalAssignedTasks}</span>
            <span className="stat-label">My Assigned Tasks</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)' }}>
            <CheckCircle2 size={24} />
          </div>
          <div className="stat-details">
            <span className="stat-value">{stats.completedThisWeek}</span>
            <span className="stat-label">Completed This Week</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)' }}>
            <TrendingUp size={24} />
          </div>
          <div className="stat-details" style={{ overflow: 'hidden' }}>
            <span className="stat-value" style={{ fontSize: stats.busiestProject ? '1.25rem' : '1.8rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', maxWidth: '150px' }}>
              {stats.busiestProject ? stats.busiestProject.name : 'None'}
            </span>
            <span className="stat-label">
              {stats.busiestProject
                ? `Busiest (${stats.busiestProject.openTaskCount} open)`
                : 'No active projects'}
            </span>
          </div>
        </div>
      </div>

      {/* Task Status Breakdown & Recent Activity Splits */}
      <div style={{ display: 'flex', gap: '32px', flexWrap: 'wrap' }}>
        {/* Status breakdown card */}
        <div style={{
          flex: 1,
          minWidth: '300px',
          backgroundColor: 'var(--bg-sidebar)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          padding: '28px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit', fontSize: '1.2rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={20} style={{ color: 'var(--primary)' }} /> Task Breakdown
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {['TODO', 'IN_PROGRESS', 'DONE'].map((status) => {
                const count = stats.assignedByStatus[status as keyof typeof stats.assignedByStatus] || 0;
                const pct = totalAssignedTasks > 0 ? (count / totalAssignedTasks) * 100 : 0;
                const statusColors = {
                  TODO: 'var(--text-muted)',
                  IN_PROGRESS: 'var(--primary)',
                  DONE: 'var(--success)',
                };
                return (
                  <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600 }}>
                      <span className="badge" style={{
                        backgroundColor: status === 'TODO' ? 'rgba(148, 163, 184, 0.1)' : status === 'IN_PROGRESS' ? 'rgba(99, 102, 241, 0.15)' : 'var(--success-light)',
                        color: statusColors[status as keyof typeof statusColors],
                      }}>{status.replace('_', ' ')}</span>
                      <span>{count} tasks ({Math.round(pct)}%)</span>
                    </div>
                    <div style={{ height: '8px', backgroundColor: 'var(--bg-main)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        width: `${pct}%`,
                        backgroundColor: statusColors[status as keyof typeof statusColors],
                        borderRadius: '4px',
                      }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '24px', paddingTop: '20px' }}>
            <Link href="/assigned-to-me" className="btn btn-secondary" style={{ width: '100%', gap: '8px' }}>
              Go to My Tasks <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {/* Recent Activity card */}
        <div style={{
          flex: 2,
          minWidth: '400px',
          backgroundColor: 'var(--bg-sidebar)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          padding: '28px',
          boxShadow: 'var(--shadow-md)',
        }}>
          <h2 style={{ fontFamily: 'Outfit', fontSize: '1.2rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={20} style={{ color: 'var(--primary)' }} /> Recent Activity
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '350px', overflowY: 'auto', paddingRight: '8px' }}>
            {stats.recentActivity.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                No recent activity logged.
              </div>
            ) : (
              stats.recentActivity.map((act) => (
                <div key={act.id} style={{ display: 'flex', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--bg-card-hover)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <User size={14} style={{ color: 'var(--text-secondary)' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>
                      {formatActivityText(act.type, act.actor.name, act.metadata)}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      <span>project: <strong>{act.project.name}</strong></span>
                      <span>•</span>
                      <span>{new Date(act.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

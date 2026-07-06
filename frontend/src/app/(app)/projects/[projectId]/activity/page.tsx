'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useProjects } from '../../../../../hooks/useProjects';
import { useProjectActivity, ActivityResponse } from '../../../../../hooks/useActivity';
import { useSocket, useProjectRoom } from '../../../../../providers/socket-provider';
import ProjectHeader from '../../../../../components/projects/ProjectHeader';
import PaginationControl from '../../../../../components/tasks/PaginationControl';
import { Activity, User } from 'lucide-react';

export default function ProjectActivityPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const socket = useSocket();
  const projectId = params?.projectId as string;

  const [page, setPage] = useState(1);

  const { projects, isLoading: projectsLoading } = useProjects();
  const { data: feed, isLoading: activityLoading, isError } = useProjectActivity(projectId, page, 20);

  // Join/leave real-time gateway room
  useProjectRoom(projectId);

  const currentProject = projects.find((p) => p.id === projectId);

  // Real-time socket activity pusher
  useEffect(() => {
    if (!socket || !projectId) return;

    socket.on('activity:new', (newLog: any) => {
      // Only prepend if we are on the first page
      if (page !== 1) return;

      queryClient.setQueryData<ActivityResponse>(['project-activity', projectId, page, 20], (old) => {
        if (!old) return old;
        
        // Prevent duplicate logs
        if (old.data.some((l) => l.id === newLog.id)) return old;

        return {
          ...old,
          data: [newLog, ...old.data],
          meta: {
            ...old.meta,
            total: old.meta.total + 1,
          },
        };
      });
    });

    return () => {
      socket.off('activity:new');
    };
  }, [socket, projectId, page, queryClient]);

  if (projectsLoading || activityLoading) {
    return (
      <div className="page-container" style={{ gap: '24px' }}>
        <div className="skeleton" style={{ height: '140px' }}></div>
        <div className="skeleton" style={{ height: '300px' }}></div>
      </div>
    );
  }

  if (isError || !feed || !currentProject) {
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

  const formatActivityText = (type: string, actorName: string, metadata: any) => {
    const actor = <strong>{actorName}</strong>;
    switch (type) {
      case 'TASK_CREATED':
        return (
          <>
            {actor} created task <strong>"{metadata?.taskTitle}"</strong>
          </>
        );
      case 'TASK_UPDATED':
        return (
          <>
            {actor} updated task <strong>"{metadata?.taskTitle}"</strong>
          </>
        );
      case 'TASK_MOVED':
        return (
          <>
            {actor} moved <strong>"{metadata?.taskTitle}"</strong> from{' '}
            <span className="badge badge-todo" style={{ textTransform: 'lowercase' }}>{metadata?.fromStatus}</span> to{' '}
            <span className="badge badge-in-progress" style={{
              backgroundColor: metadata?.toStatus === 'DONE' ? 'var(--success-light)' : 'rgba(99, 102, 241, 0.15)',
              color: metadata?.toStatus === 'DONE' ? 'var(--success)' : 'var(--primary)',
              textTransform: 'lowercase',
            }}>{metadata?.toStatus}</span>
          </>
        );
      case 'TASK_ASSIGNED':
        return (
          <>
            {actor} assigned <strong>"{metadata?.taskTitle}"</strong> to{' '}
            <strong>{metadata?.assigneeName}</strong>
          </>
        );
      case 'TASK_UNASSIGNED':
        return (
          <>
            {actor} unassigned <strong>"{metadata?.taskTitle}"</strong>
          </>
        );
      case 'MEMBER_INVITED':
        return (
          <>
            {actor} invited <strong>{metadata?.invitedUserName}</strong> to the project
          </>
        );
      case 'MEMBER_REMOVED':
        return (
          <>
            {actor} removed <strong>{metadata?.removedUserName}</strong> from the project
          </>
        );
      case 'COMMENT_ADDED':
        return (
          <>
            {actor} commented on <strong>"{metadata?.taskTitle}"</strong>:{' '}
            <em style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '4px', borderLeft: '2px solid var(--border-color)', paddingLeft: '8px' }}>
              "{metadata?.commentPreview}"
            </em>
          </>
        );
      default:
        return <span>System activity log.</span>;
    }
  };

  return (
    <div className="page-container">
      <ProjectHeader
        projectId={projectId}
        projectName={currentProject.name}
        role={currentProject.role}
      />

      {/* Activity Log Feed */}
      <div style={{ flexGrow: 1, marginBottom: '24px' }}>
        <h2 style={{
          fontFamily: 'Outfit',
          fontSize: '1.25rem',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          color: '#ffffff',
        }}>
          <Activity size={20} style={{ color: 'var(--primary)' }} /> Audit Trails
        </h2>

        {feed.data.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '48px',
            backgroundColor: 'var(--bg-sidebar)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-lg)',
            color: 'var(--text-secondary)',
          }}>
            No activity logged for this project yet.
          </div>
        ) : (
          <div className="activity-feed">
            {feed.data.map((log) => (
              <div key={log.id} className="activity-item">
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <User size={16} style={{ color: 'var(--text-secondary)' }} />
                </div>
                <div className="activity-content">
                  <div className="activity-text">
                    {formatActivityText(log.type, log.actor?.name || 'Unknown User', log.metadata)}
                  </div>
                  <span className="activity-time">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      <PaginationControl
        page={page}
        pageSize={20}
        total={feed.meta.total}
        totalPages={feed.meta.totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import InviteMemberModal from './InviteMemberModal';
import ProjectSettingsPanel from './ProjectSettingsPanel';
import CreateTaskModal from '../tasks/CreateTaskModal';
import {
  ListTodo,
  TableProperties,
  History,
  UserPlus,
  Settings,
  Plus
} from 'lucide-react';

interface ProjectHeaderProps {
  projectId: string;
  projectName: string;
  role: 'OWNER' | 'MEMBER';
}

export default function ProjectHeader({
  projectId,
  projectName,
  role
}: ProjectHeaderProps) {
  const pathname = usePathname();

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);

  const isOwner = role === 'OWNER';

  return (
    <div style={{
      marginBottom: '24px',
      borderBottom: '1px solid var(--border-color)',
      paddingBottom: '16px',
    }}>
      {/* Top section: Title and Action Buttons */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px',
        flexWrap: 'wrap',
        gap: '16px',
      }}>
        <div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>Project Workspace</span>
          <h1 style={{ fontFamily: 'Outfit', fontSize: '1.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            📁 {projectName}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => setShowCreateTaskModal(true)}
            className="btn btn-primary"
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Plus size={16} /> Add Task
          </button>

          {isOwner && (
            <>
              <button
                onClick={() => setShowInviteModal(true)}
                className="btn btn-secondary"
                style={{ padding: '8px 14px', fontSize: '0.85rem' }}
              >
                <UserPlus size={16} /> Invite
              </button>
              <button
                onClick={() => setShowSettingsModal(true)}
                className="btn btn-secondary"
                style={{ padding: '8px 14px', fontSize: '0.85rem' }}
              >
                <Settings size={16} /> Settings
              </button>
            </>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Link
          href={`/projects/${projectId}/board`}
          className={`sidebar-link ${pathname.endsWith('/board') ? 'active' : ''}`}
          style={{ padding: '8px 16px', borderRadius: 'var(--radius-sm)' }}
        >
          <ListTodo size={16} /> Board
        </Link>
        <Link
          href={`/projects/${projectId}/backlog`}
          className={`sidebar-link ${pathname.endsWith('/backlog') ? 'active' : ''}`}
          style={{ padding: '8px 16px', borderRadius: 'var(--radius-sm)' }}
        >
          <TableProperties size={16} /> Backlog
        </Link>
        <Link
          href={`/projects/${projectId}/activity`}
          className={`sidebar-link ${pathname.endsWith('/activity') ? 'active' : ''}`}
          style={{ padding: '8px 16px', borderRadius: 'var(--radius-sm)' }}
        >
          <History size={16} /> Activity Log
        </Link>
      </div>

      {/* Modals */}
      {showInviteModal && (
        <InviteMemberModal
          projectId={projectId}
          onClose={() => setShowInviteModal(false)}
        />
      )}

      {showSettingsModal && (
        <ProjectSettingsPanel
          projectId={projectId}
          projectName={projectName}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showCreateTaskModal && (
        <CreateTaskModal
          projectId={projectId}
          onClose={() => setShowCreateTaskModal(false)}
        />
      )}
    </div>
  );
}

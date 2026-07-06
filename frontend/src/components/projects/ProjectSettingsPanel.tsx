'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useProjectMembers, useRemoveMember } from '../../hooks/useMembers';
import { useAuthStore } from '../../stores/auth-store';
import { apiClient } from '../../lib/api-client';
import {
  X,
  Users,
  Trash2,
  AlertTriangle,
  UserX
} from 'lucide-react';

interface ProjectSettingsPanelProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

export default function ProjectSettingsPanel({
  projectId,
  projectName,
  onClose
}: ProjectSettingsPanelProps) {
  const router = useRouter();
  const { user: currentUser } = useAuthStore();
  const { data: members = [], refetch } = useProjectMembers(projectId);
  const removeMember = useRemoveMember(projectId);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleRemoveMember = async (userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to remove ${userName} from the project? Their tasks will be unassigned.`)) {
      return;
    }
    try {
      await removeMember.mutateAsync(userId);
      refetch();
    } catch (e) {
      alert('Failed to remove member.');
    }
  };

  const handleDeleteProject = async () => {
    setIsDeleting(true);
    setDeleteError('');
    try {
      await apiClient.delete(`/projects/${projectId}`);
      onClose();
      router.push('/dashboard');
    } catch (err: any) {
      setDeleteError(err.response?.data?.error?.message || 'Failed to delete project.');
      setIsDeleting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Project Settings</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Members list section */}
          <div>
            <h3 style={{
              fontSize: '1rem',
              fontWeight: 600,
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#ffffff',
            }}>
              <Users size={18} /> Manage Team Members
            </h3>

            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '8px',
              maxHeight: '220px',
              overflowY: 'auto',
            }}>
              {members.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
                    <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{m.user.name}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{m.user.email}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      fontSize: '0.7rem',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      backgroundColor: m.role === 'OWNER' ? 'var(--primary-light)' : 'rgba(255, 255, 255, 0.05)',
                      color: m.role === 'OWNER' ? 'var(--primary)' : 'var(--text-secondary)',
                    }}>
                      {m.role}
                    </span>

                    {m.role !== 'OWNER' && (
                      <button
                        onClick={() => handleRemoveMember(m.userId, m.user.name)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          padding: '4px',
                          borderRadius: '4px',
                          display: 'flex',
                        }}
                        title="Remove Member"
                      >
                        <UserX size={16} className="btn-icon-hover" style={{ color: 'var(--danger)' }} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />

          {/* Delete project section */}
          <div>
            <h3 style={{
              fontSize: '1rem',
              fontWeight: 600,
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: 'var(--danger)',
            }}>
              <AlertTriangle size={18} /> Danger Zone
            </h3>

            {deleteError && (
              <div style={{ padding: '8px 12px', backgroundColor: 'var(--danger-light)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-sm)', color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '12px' }}>
                {deleteError}
              </div>
            )}

            {!confirmDelete ? (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px',
                backgroundColor: 'rgba(239, 68, 68, 0.05)',
                border: '1px solid rgba(239, 68, 68, 0.1)',
                borderRadius: 'var(--radius-md)',
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '300px' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Delete this project</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Once deleted, all tasks, comments, and project histories will be permanently removed.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ padding: '8px 14px', fontSize: '0.85rem' }}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            ) : (
              <div style={{
                padding: '16px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid var(--danger)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#ffffff' }}>
                  Are you absolutely sure you want to delete "{projectName}"?
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  This action is irreversible. Write-back relations and references will be purged.
                </span>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setConfirmDelete(false)}
                    disabled={isDeleting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleDeleteProject}
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Deleting...' : 'Yes, Delete Project'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

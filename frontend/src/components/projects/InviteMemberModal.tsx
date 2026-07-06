'use client';

import React, { useState } from 'react';
import { useInviteMember } from '../../hooks/useMembers';
import { X, Mail, AlertCircle } from 'lucide-react';

interface InviteMemberModalProps {
  projectId: string;
  onClose: () => void;
}

export default function InviteMemberModal({ projectId, onClose }: InviteMemberModalProps) {
  const inviteMember = useInviteMember(projectId);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }

    try {
      await inviteMember.mutateAsync(email);
      setSuccess(true);
      setEmail('');
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to invite member.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Invite Project Member</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: '1.4' }}>
              Add team members to collaborate on this project. The user must be a registered TaskFlow user.
            </p>

            {error && (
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
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div style={{
                padding: '10px 14px',
                backgroundColor: 'var(--success-light)',
                border: '1px solid var(--success)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--success)',
                fontSize: '0.85rem',
                marginBottom: '16px',
                fontWeight: 600,
              }}>
                Member added successfully!
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Email Address</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={inviteMember.isPending || success}
                  style={{ paddingLeft: '40px' }}
                />
                <Mail size={16} style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }} />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={inviteMember.isPending || success}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={inviteMember.isPending || success}
            >
              {inviteMember.isPending ? 'Adding...' : 'Invite Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

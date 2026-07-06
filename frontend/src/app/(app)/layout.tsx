'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '../../stores/auth-store';
import { useProjects } from '../../hooks/useProjects';
import { apiClient } from '../../lib/api-client';
import { useSocket } from '../../providers/socket-provider';
import {
  LayoutDashboard,
  CheckSquare,
  Plus,
  LogOut,
  Folder,
  X,
  Bell
} from 'lucide-react';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const socket = useSocket();
  const { user, clearAuth } = useAuthStore();
  const { projects, createProject, isCreating } = useProjects();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [formError, setFormError] = useState('');
  const [notification, setNotification] = useState<string | null>(null);

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (e) {
      // Ignore logout errors, clear client auth anyway
    }
    clearAuth();
    router.push('/login');
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!projName.trim()) {
      setFormError('Project name is required.');
      return;
    }
    try {
      const res = await createProject({ name: projName, description: projDesc });
      setShowCreateModal(false);
      setProjName('');
      setProjDesc('');
      router.push(`/projects/${res.id}/board`);
    } catch (err: any) {
      setFormError(err.response?.data?.error?.message || 'Failed to create project.');
    }
  };

  // Listen to member:removed event globally for this user
  useEffect(() => {
    if (!socket || !user) return;

    const handleMemberRemoved = (data: { projectId: string; message: string }) => {
      setNotification(`Security Alert: ${data.message}`);
      
      // If we are currently inside the project from which we were removed, redirect to dashboard
      if (pathname.includes(`/projects/${data.projectId}`)) {
        router.replace('/dashboard');
      }
    };

    socket.on('member:removed', handleMemberRemoved);

    return () => {
      socket.off('member:removed', handleMemberRemoved);
    };
  }, [socket, user, pathname, router]);

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          ⚡ Task<span>Flow</span>
        </div>

        <nav className="sidebar-nav">
          <Link
            href="/dashboard"
            className={`sidebar-link ${pathname === '/dashboard' ? 'active' : ''}`}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </Link>
          <Link
            href="/assigned-to-me"
            className={`sidebar-link ${pathname === '/assigned-to-me' ? 'active' : ''}`}
          >
            <CheckSquare size={18} />
            Assigned to Me
          </Link>

          <div className="sidebar-section-title">Projects</div>
          
          <div className="sidebar-projects-list">
            {projects.map((project) => {
              const isActive = pathname.includes(`/projects/${project.id}`);
              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}/board`}
                  className={`sidebar-project-link ${isActive ? 'active' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                    <Folder size={16} style={{ color: isActive ? 'var(--primary)' : 'var(--text-secondary)', flexShrink: 0 }} />
                    <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {project.name}
                    </span>
                  </div>
                  {project.role === 'OWNER' && (
                    <span style={{ fontSize: '0.65rem', padding: '2px 4px', backgroundColor: 'rgba(99,102,241,0.1)', color: 'var(--primary)', borderRadius: '4px', fontWeight: 600 }}>
                      Owner
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-secondary"
            style={{ width: '100%', padding: '10px', fontSize: '0.85rem', marginTop: '12px' }}
          >
            <Plus size={16} /> New Project
          </button>
        </nav>

        {/* User Card */}
        {user && (
          <div className="sidebar-user">
            <div className="user-info">
              <span className="user-name">{user.name}</span>
              <span className="user-email">{user.email}</span>
            </div>
            <button onClick={handleLogout} className="logout-btn" title="Sign Out">
              <LogOut size={16} />
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Pane */}
      <main className="main-content">
        {/* Global Toast Notification */}
        {notification && (
          <div style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--danger)',
            borderRadius: 'var(--radius-md)',
            padding: '16px 24px',
            zIndex: 1000,
            boxShadow: 'var(--shadow-xl)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            animation: 'scaleUp 0.2s ease',
          }}>
            <Bell size={18} style={{ color: 'var(--danger)' }} />
            <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{notification}</span>
            <button onClick={() => setNotification(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', marginLeft: '8px' }}>
              <X size={16} />
            </button>
          </div>
        )}

        {children}
      </main>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h2>Create New Project</h2>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="modal-body">
                {formError && (
                  <div style={{ padding: '8px 12px', backgroundColor: 'var(--danger-light)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-sm)', color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '16px' }}>
                    {formError}
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Project Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Website Redesign"
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    disabled={isCreating}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Description (Optional)</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    placeholder="Brief description of project scope..."
                    style={{ resize: 'none' }}
                    value={projDesc}
                    onChange={(e) => setProjDesc(e.target.value)}
                    disabled={isCreating}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isCreating}
                >
                  {isCreating ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

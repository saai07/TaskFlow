'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '../stores/auth-store';
import { apiClient } from '../lib/api-client';

const PUBLIC_ROUTES = ['/login', '/register'];

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, accessToken, isInitialized, setToken, clearAuth, initialize } = useAuthStore();
  const [loading, setLoading] = useState(true);

  // Initialize store and check silent refresh
  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    const checkAuth = async () => {
      // If we have a user in localStorage but no access token, try silent refresh
      if (user && !accessToken) {
        try {
          const res = await apiClient.post('/auth/refresh');
          const { accessToken: newAccess, user: newUser } = res.data.data;
          setToken(newAccess, newUser);
        } catch (e) {
          clearAuth();
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, [user, accessToken, setToken, clearAuth]);

  // Route guarding
  useEffect(() => {
    if (loading) return;

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    if (!user && !isPublicRoute) {
      router.replace('/login');
    } else if (user && isPublicRoute) {
      router.replace('/dashboard');
    }
  }, [user, pathname, loading, router]);

  if (loading || (!user && !PUBLIC_ROUTES.includes(pathname))) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        backgroundColor: '#f0e6f7',
        color: '#1e1d24',
        gap: '16px',
      }}>
        <div className="skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }}></div>
        <p style={{ color: '#6e6c7a', fontSize: '0.9rem', fontWeight: 500 }}>Verifying Session...</p>
      </div>
    );
  }

  return <>{children}</>;
}

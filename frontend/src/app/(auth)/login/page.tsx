'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuthStore } from '../../../stores/auth-store';
import { apiClient } from '../../../lib/api-client';

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required.').email('Please provide a valid email.'),
  password: z.string().min(1, 'Password is required.'),
});

type LoginFields = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const [apiError, setApiError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFields>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFields) => {
    setApiError(null);
    try {
      const res = await apiClient.post('/auth/login', data);
      const { accessToken, user } = res.data.data;
      setToken(accessToken, user);
      router.push('/dashboard');
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || 'Login failed. Please try again.';
      setApiError(errMsg);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-logo">
          ⚡ Task<span>Flow</span>
        </div>
        <div className="auth-header">
          <h1>Welcome back</h1>
          <p>Sign in to collaborate on your tasks</p>
        </div>

        {apiError && (
          <div style={{
            padding: '12px 16px',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            borderRadius: '10px',
            color: '#ef4444',
            fontSize: '0.875rem',
            marginBottom: '20px',
            textAlign: 'center',
          }}>
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              className="form-input"
              placeholder="you@example.com"
              disabled={isSubmitting}
              {...register('email')}
            />
            {errors.email && <span className="error-text">{errors.email.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="form-input"
              placeholder="••••••••"
              disabled={isSubmitting}
              {...register('password')}
            />
            {errors.password && <span className="error-text">{errors.password.message}</span>}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '12px', height: '48px' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{
          marginTop: '24px',
          textAlign: 'center',
          fontSize: '0.875rem',
          color: '#94a3b8',
        }}>
          Don't have an account?{' '}
          <Link href="/register" style={{ color: '#6366f1', fontWeight: 600 }}>
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}

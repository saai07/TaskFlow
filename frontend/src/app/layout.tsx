import React from 'react';
import './globals.css';
import QueryProvider from '../providers/query-provider';
import SocketProvider from '../providers/socket-provider';
import AuthProvider from '../providers/auth-provider';

export const metadata = {
  title: 'TaskFlow — Real-Time Collaborative Workspace',
  description: 'Manage tasks, track progress, and collaborate in real-time with your team.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <SocketProvider>
            <AuthProvider>{children}</AuthProvider>
          </SocketProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

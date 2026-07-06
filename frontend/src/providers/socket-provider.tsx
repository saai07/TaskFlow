'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/auth-store';
import { createSocket } from '../lib/socket-client';

const SocketContext = createContext<Socket | null>(null);

export const useSocket = () => useContext(SocketContext);

export default function SocketProvider({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((state) => state.accessToken);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    // Recreate socket when token changes (including after refresh)
    const newSocket = createSocket(token);
    setSocket(newSocket);
    newSocket.connect();

    newSocket.on('connect', () => {
      // Socket connected
    });

    newSocket.on('disconnect', () => {
      // Socket disconnected
    });

    return () => {
      newSocket.disconnect();
    };
  }, [token]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

/**
 * Custom hook to join/leave a project room.
 * Handles auto-rejoining room on reconnection.
 */
export function useProjectRoom(projectId: string | undefined) {
  const socket = useSocket();

  useEffect(() => {
    if (!socket || !projectId) return;

    // Join room
    socket.emit('project:join', { projectId });

    // In case of reconnection, auto-rejoin the room
    const handleConnect = () => {
      socket.emit('project:join', { projectId });
    };

    socket.on('connect', handleConnect);

    return () => {
      socket.off('connect', handleConnect);
      socket.emit('project:leave', { projectId });
    };
  }, [socket, projectId]);
}

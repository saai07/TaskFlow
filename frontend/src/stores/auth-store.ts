import { create } from 'zustand';

interface User {
  id: string;
  name: string;
  email: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isInitialized: boolean;
  setToken: (token: string, user: User) => void;
  clearAuth: () => void;
  initialize: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isInitialized: false,
  setToken: (token, user) => set({ accessToken: token, user, isInitialized: true }),
  clearAuth: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tf_user');
    }
    set({ accessToken: null, user: null, isInitialized: true });
  },
  initialize: () => {
    if (typeof window !== 'undefined') {
      try {
        const storedUser = localStorage.getItem('tf_user');
        if (storedUser) {
          set({ user: JSON.parse(storedUser), isInitialized: false });
          return;
        }
      } catch (e) {
        localStorage.removeItem('tf_user');
      }
    }
    set({ isInitialized: true });
  },
}));

// Listen for store updates and persist user info in localStorage
if (typeof window !== 'undefined') {
  useAuthStore.subscribe((state) => {
    if (state.user) {
      localStorage.setItem('tf_user', JSON.stringify(state.user));
    }
  });
}

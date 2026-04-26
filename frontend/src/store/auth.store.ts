import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '../lib/api';

interface User { id: string; email: string; role: string; preferredLang: string; loyaltyPoints: number; }

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null, refreshToken: null, user: null, isAuthenticated: false,

      login: async (email, password) => {
        const res = await authApi.login({ email, password });
        const { accessToken, refreshToken, user } = res.data;
        if (typeof window !== 'undefined') localStorage.setItem('accessToken', accessToken);
        set({ accessToken, refreshToken, user, isAuthenticated: true });
      },

      register: async (data) => {
        const res = await authApi.register(data);
        const { accessToken, refreshToken, user } = res.data;
        if (typeof window !== 'undefined') localStorage.setItem('accessToken', accessToken);
        set({ accessToken, refreshToken, user, isAuthenticated: true });
      },

      logout: () => {
        authApi.logout().catch(() => {});
        if (typeof window !== 'undefined') localStorage.removeItem('accessToken');
        set({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false });
      },
    }),
    { name: 'market-auth', partialize: (s) => ({ refreshToken: s.refreshToken, user: s.user, isAuthenticated: s.isAuthenticated }) },
  ),
);

import type { AuthSession, AuthUser } from '@sevasadan/shared';
import { create } from 'zustand';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  /** "unknown" until the first silent sign-in attempt on page load has finished. */
  status: 'unknown' | 'authenticated' | 'anonymous';
  setSession: (session: AuthSession) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  status: 'unknown',
  setSession: (session) =>
    set({ user: session.user, accessToken: session.accessToken, status: 'authenticated' }),
  clear: () => set({ user: null, accessToken: null, status: 'anonymous' }),
}));

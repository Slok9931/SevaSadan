import { apiRequestVoid, refreshSession } from './api';
import { useAuthStore } from './auth-store';

/** Called once when the site opens: restores the session from the refresh cookie, if any. */
export async function bootstrapSession(): Promise<void> {
  await refreshSession();
  const { status, clear } = useAuthStore.getState();
  if (status === 'unknown') clear();
}

export async function signOut(): Promise<void> {
  try {
    await apiRequestVoid('/auth/logout', { method: 'POST', csrf: true });
  } finally {
    useAuthStore.getState().clear();
  }
}

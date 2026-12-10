import { useMutation } from '@tanstack/react-query';
import {
  authSessionResponseSchema,
  codeSentResponseSchema,
  type PilgrimCodeRequest,
  type PilgrimCodeVerify,
} from '@sevasadan/shared';
import { apiRequest } from './api';
import { useAuthStore } from './auth-store';

export function useGoogleSignIn() {
  const setSession = useAuthStore((state) => state.setSession);
  return useMutation({
    mutationFn: (credential: string) =>
      apiRequest('/auth/google', authSessionResponseSchema, {
        method: 'POST',
        body: { credential },
      }),
    onSuccess: (response) => setSession(response.data),
  });
}

export function useRequestPilgrimCode() {
  return useMutation({
    mutationFn: (input: PilgrimCodeRequest) =>
      apiRequest('/auth/pilgrim/code', codeSentResponseSchema, { method: 'POST', body: input }),
  });
}

export function useVerifyPilgrimCode() {
  const setSession = useAuthStore((state) => state.setSession);
  return useMutation({
    mutationFn: (input: PilgrimCodeVerify) =>
      apiRequest('/auth/pilgrim/verify', authSessionResponseSchema, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (response) => setSession(response.data),
  });
}

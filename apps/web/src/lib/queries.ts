import { useQuery } from '@tanstack/react-query';
import { healthResponseSchema, publicConfigResponseSchema } from '@sevasadan/shared';
import { apiGet } from './api';

/** A sleeping free-tier API can take about a minute to wake, so retry patiently. */
const patientRetry = {
  retry: 7,
  retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 15_000),
};

export function usePublicConfig() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: async () => (await apiGet('/config/public', publicConfigResponseSchema)).data,
    staleTime: 10 * 60 * 1000,
    ...patientRetry,
  });
}

export function useServerStatus() {
  return useQuery({
    queryKey: ['server-status'],
    queryFn: () => apiGet('/health', healthResponseSchema),
    staleTime: 60 * 1000,
    ...patientRetry,
  });
}

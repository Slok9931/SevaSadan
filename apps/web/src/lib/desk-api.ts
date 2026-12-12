import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  bookingListResponseSchema,
  bookingResponseSchema,
  deskSummaryResponseSchema,
  type WalkInValues,
} from '@sevasadan/shared';
import { apiRequest } from './api';

export interface DeskFilter {
  premisesId?: string;
  status?: string;
  arrivalDate?: string;
  q?: string;
}

const REFRESH_MS = 60_000;

/** Bookings for the desk. A search containing a dot is a scanned pass code, looked up exactly. */
export function useDeskBookings(filter: DeskFilter, enabled = true) {
  return useQuery({
    queryKey: ['desk', 'bookings', filter],
    enabled,
    refetchInterval: REFRESH_MS,
    queryFn: async () => {
      if (filter.q?.includes('.')) {
        const params = new URLSearchParams({ code: filter.q });
        const found = await apiRequest(`/admin/bookings/lookup?${params}`, bookingResponseSchema, {
          auth: true,
        }).catch(() => null);
        return found ? [found.data] : [];
      }
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(filter)) if (value) params.set(key, value);
      return (
        await apiRequest(`/admin/bookings?${params}`, bookingListResponseSchema, { auth: true })
      ).data;
    },
  });
}

export function useDeskSummary(premisesId: string) {
  return useQuery({
    queryKey: ['desk', 'summary', premisesId],
    enabled: Boolean(premisesId),
    refetchInterval: REFRESH_MS,
    queryFn: async () =>
      (
        await apiRequest(`/admin/summary?premisesId=${premisesId}`, deskSummaryResponseSchema, {
          auth: true,
        })
      ).data,
  });
}

function useDeskAction<TInput>(path: (input: TInput) => string, body?: (input: TInput) => unknown) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TInput) =>
      (
        await apiRequest(path(input), bookingResponseSchema, {
          method: 'POST',
          body: body?.(input) ?? {},
          auth: true,
        })
      ).data,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['desk'] }),
        queryClient.invalidateQueries({ queryKey: ['rooms'] }),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      ]),
  });
}

export const useCheckIn = () =>
  useDeskAction<{ id: string; roomIds: string[] }>(
    ({ id }) => `/admin/bookings/${id}/check-in`,
    ({ roomIds }) => ({ roomIds }),
  );
export const useCheckOut = () => useDeskAction<string>((id) => `/admin/bookings/${id}/check-out`);
export const useDeskCancel = () => useDeskAction<string>((id) => `/admin/bookings/${id}/cancel`);
export const useNoShow = () => useDeskAction<string>((id) => `/admin/bookings/${id}/no-show`);
export const useWalkIn = () =>
  useDeskAction<WalkInValues>(
    () => '/admin/bookings/walk-in',
    (values) => values,
  );

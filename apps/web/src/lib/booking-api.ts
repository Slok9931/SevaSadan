import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  availabilityResponseSchema,
  bookingListResponseSchema,
  bookingResponseSchema,
  isValidDateString,
  passResponseSchema,
  type BookingValues,
} from '@sevasadan/shared';
import { apiGet, apiRequest } from './api';

interface StayQuery {
  premisesId: string;
  arrivalDate: string;
  departureDate: string;
}

export function useAvailability(query: StayQuery) {
  const valid =
    /^[0-9a-f]{24}$/i.test(query.premisesId) &&
    isValidDateString(query.arrivalDate) &&
    isValidDateString(query.departureDate) &&
    query.departureDate > query.arrivalDate;

  return useQuery({
    queryKey: ['availability', query],
    enabled: valid,
    queryFn: async () => {
      const params = new URLSearchParams({ ...query });
      return (await apiGet(`/availability?${params}`, availabilityResponseSchema)).data;
    },
    staleTime: 15_000,
    retry: 1,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: BookingValues) =>
      (
        await apiRequest('/bookings', bookingResponseSchema, {
          method: 'POST',
          body: input,
          auth: true,
        })
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  });
}

export function useMyBookings() {
  return useQuery({
    queryKey: ['bookings', 'mine'],
    queryFn: async () =>
      (await apiRequest('/bookings/mine', bookingListResponseSchema, { auth: true })).data,
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (
        await apiRequest(`/bookings/${id}/cancel`, bookingResponseSchema, {
          method: 'POST',
          auth: true,
        })
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  });
}

export function usePass(reference: string | undefined, code: string | null) {
  return useQuery({
    queryKey: ['pass', reference, code],
    enabled: Boolean(reference && code),
    queryFn: async () => {
      const params = new URLSearchParams({ code: code ?? '' });
      return (await apiGet(`/passes/${reference}?${params}`, passResponseSchema)).data;
    },
    retry: false,
  });
}

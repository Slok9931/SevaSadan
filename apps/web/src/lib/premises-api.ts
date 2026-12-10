import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  premisesListResponseSchema,
  premisesResponseSchema,
  roomListResponseSchema,
  roomResponseSchema,
  type PremisesInput,
  type RoomValues,
} from '@sevasadan/shared';
import { apiGet, apiRequest, apiRequestVoid } from './api';

const patient = {
  retry: 3,
  retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 10_000),
};

export function usePublicPremises() {
  return useQuery({
    queryKey: ['premises', 'public'],
    queryFn: async () => (await apiGet('/premises', premisesListResponseSchema)).data,
    staleTime: 5 * 60 * 1000,
    ...patient,
  });
}

export function useAdminPremisesList() {
  return useQuery({
    queryKey: ['premises', 'admin'],
    queryFn: async () =>
      (await apiRequest('/admin/premises', premisesListResponseSchema, { auth: true })).data,
  });
}

export function useAdminPremises(id: string | undefined) {
  return useQuery({
    queryKey: ['premises', 'admin', id],
    enabled: Boolean(id),
    queryFn: async () =>
      (await apiRequest(`/admin/premises/${id}`, premisesResponseSchema, { auth: true })).data,
  });
}

export function useSavePremises(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PremisesInput) =>
      (
        await apiRequest(id ? `/admin/premises/${id}` : '/admin/premises', premisesResponseSchema, {
          method: id ? 'PUT' : 'POST',
          body: input,
          auth: true,
        })
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['premises'] }),
  });
}

export function useRooms(premisesId: string) {
  return useQuery({
    queryKey: ['rooms', premisesId],
    queryFn: async () =>
      (
        await apiRequest(`/admin/premises/${premisesId}/rooms`, roomListResponseSchema, {
          auth: true,
        })
      ).data,
  });
}

export function useSaveRoom(premisesId: string, roomId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: RoomValues) =>
      (
        await apiRequest(
          roomId
            ? `/admin/premises/${premisesId}/rooms/${roomId}`
            : `/admin/premises/${premisesId}/rooms`,
          roomResponseSchema,
          { method: roomId ? 'PUT' : 'POST', body: input, auth: true },
        )
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rooms', premisesId] }),
  });
}

export function useDeleteRoom(premisesId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roomId: string) =>
      apiRequestVoid(`/admin/premises/${premisesId}/rooms/${roomId}`, {
        method: 'DELETE',
        auth: true,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rooms', premisesId] }),
  });
}

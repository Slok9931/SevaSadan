import { useMutation, useQuery } from '@tanstack/react-query';
import {
  donationListResponseSchema,
  donationOrderResponseSchema,
  donationResponseSchema,
  receiptResponseSchema,
  type DonationValues,
  type DonationVerify,
} from '@sevasadan/shared';
import { ApiError, apiGet, apiRequest, apiRequestBlob } from './api';

export function useCreateDonationOrder() {
  return useMutation({
    mutationFn: async (input: DonationValues) =>
      (
        await apiRequest('/donations/order', donationOrderResponseSchema, {
          method: 'POST',
          body: input,
          auth: true, // signs the donation to the pilgrim when signed in; guests are fine too
        })
      ).data,
  });
}

export function useConfirmDonation() {
  return useMutation({
    mutationFn: async (input: DonationVerify) =>
      (
        await apiRequest('/donations/verify', donationResponseSchema, {
          method: 'POST',
          body: input,
        })
      ).data,
  });
}

/** Retries for a few seconds: the receipt number can take a moment right after payment. */
export function useReceipt(token: string | undefined) {
  return useQuery({
    queryKey: ['receipt', token],
    enabled: Boolean(token),
    queryFn: async () => (await apiGet(`/donations/receipts/${token}`, receiptResponseSchema)).data,
    retry: (count, error) => count < 5 && error instanceof ApiError && error.status === 404,
    retryDelay: 2000,
  });
}

export function useMyDonations() {
  return useQuery({
    queryKey: ['donations', 'mine'],
    queryFn: async () =>
      (
        await apiRequest('/donations/mine', donationListResponseSchema.pick({ data: true }), {
          auth: true,
        })
      ).data,
  });
}

export function useAdminDonations(range: { from: string; to: string }) {
  return useQuery({
    queryKey: ['donations', 'admin', range],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '500' });
      if (range.from) params.set('from', range.from);
      if (range.to) params.set('to', range.to);
      return apiRequest(`/admin/donations?${params}`, donationListResponseSchema, { auth: true });
    },
  });
}

/** Downloads the spreadsheet through a temporary link, with the sign-in header attached. */
export async function downloadDonationsCsv(range: { from: string; to: string }): Promise<void> {
  const params = new URLSearchParams();
  if (range.from) params.set('from', range.from);
  if (range.to) params.set('to', range.to);
  const blob = await apiRequestBlob(`/admin/donations/export.csv?${params}`, { auth: true });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'donations.csv';
  link.click();
  URL.revokeObjectURL(url);
}

import { z } from 'zod';

const localisedText = z.object({ en: z.string(), hi: z.string() });

/** Response of GET /api/v1/config/public, shared by the API and the website. */
export const publicConfigResponseSchema = z.object({
  data: z.object({
    brand: z.object({ name: localisedText, subtitle: localisedText }),
    contact: z.object({
      whatsappBusinessNumber: z.string(),
      helplineNumber: z.string(),
      supportEmail: z.string(),
    }),
    donation: z.object({
      /** False until the payment keys have been added on the server. */
      enabled: z.boolean(),
      minimumAmountInr: z.number(),
      suggestedAmountsInr: z.array(z.number()),
    }),
  }),
});
export type PublicConfigResponse = z.infer<typeof publicConfigResponseSchema>;
export type PublicConfig = PublicConfigResponse['data'];

/** Response of GET /health. */
export const healthResponseSchema = z.object({
  ok: z.boolean(),
  uptimeSeconds: z.number(),
  time: z.string().datetime(),
});

import { z } from 'zod';
import { emailSchema, indianPhoneSchema, objectIdSchema } from './common';

export const DONATION_STATUSES = ['CREATED', 'PAID'] as const;
export type DonationStatus = (typeof DONATION_STATUSES)[number];

/** Amounts are entered in whole rupees and stored in paise (1 rupee = 100 paise). */
export const rupeesToPaise = (rupees: number): number => Math.round(rupees * 100);

export const donationInputSchema = z.object({
  amountRupees: z.coerce.number().int('Enter a whole number of rupees').min(1).max(1_000_000),
  donorName: z.string().trim().min(2, 'Enter your name').max(80),
  email: emailSchema,
  phone: z.preprocess((value) => (value === '' ? undefined : value), indianPhoneSchema.optional()),
  note: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().trim().max(200).optional(),
  ),
});
export type DonationInput = z.input<typeof donationInputSchema>;
export type DonationValues = z.output<typeof donationInputSchema>;

/** What the browser needs to open the Razorpay checkout. */
export const donationOrderResponseSchema = z.object({
  data: z.object({
    donationId: objectIdSchema,
    reference: z.string(),
    orderId: z.string(),
    keyId: z.string(),
    amountPaise: z.number(),
    currency: z.literal('INR'),
  }),
});
export type DonationOrder = z.infer<typeof donationOrderResponseSchema>['data'];

/** Sent by the browser after Razorpay reports success. The server checks the signature. */
export const donationVerifySchema = z.object({
  donationId: objectIdSchema,
  razorpayOrderId: z.string().min(5).max(60),
  razorpayPaymentId: z.string().min(5).max(60),
  razorpaySignature: z.string().min(20).max(200),
});
export type DonationVerify = z.infer<typeof donationVerifySchema>;

export const donationSchema = z.object({
  id: objectIdSchema,
  reference: z.string(),
  receiptNumber: z.string().optional(),
  amountPaise: z.number(),
  donorName: z.string(),
  email: z.string(),
  phone: z.string().optional(),
  note: z.string().optional(),
  status: z.enum(DONATION_STATUSES),
  paidAt: z.string().optional(),
  createdAt: z.string(),
  /** Secret link to the receipt. Only returned to the donor right after paying. */
  receiptToken: z.string().optional(),
});
export type Donation = z.infer<typeof donationSchema>;

export const donationResponseSchema = z.object({ data: donationSchema });
export const donationListResponseSchema = z.object({
  data: z.array(donationSchema),
  summary: z.object({ count: z.number(), totalPaise: z.number() }),
});

export const receiptSchema = z.object({
  receiptNumber: z.string(),
  paidAt: z.string(),
  amountPaise: z.number(),
  donorName: z.string(),
  email: z.string(),
  note: z.string().optional(),
  paymentId: z.string().optional(),
  organisation: z.object({
    legalName: z.string(),
    address: z.string(),
    registrationNumber: z.string(),
    pan: z.string(),
    section80G: z.string(),
  }),
});
export type Receipt = z.infer<typeof receiptSchema>;
export const receiptResponseSchema = z.object({ data: receiptSchema });

export const donationListQuerySchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

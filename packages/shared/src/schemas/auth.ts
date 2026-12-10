import { z } from 'zod';
import { ROLES } from '../roles';
import { emailSchema, indianPhoneSchema } from './common';

/** Body of POST /auth/google. The credential is the ID token issued by Google sign-in. */
export const googleLoginInputSchema = z.object({
  credential: z.string().min(20, 'Missing Google credential'),
});

const nameSchema = z.string().trim().min(2, 'Enter your name').max(80);

/**
 * Body of POST /auth/pilgrim/code. A code is emailed to prove the pilgrim owns the address.
 * The account is identified by this verified email. The phone number is stored as contact
 * information and stays unverified until an SMS or WhatsApp provider is connected.
 */
export const pilgrimCodeRequestSchema = z.object({
  name: nameSchema,
  phone: indianPhoneSchema,
  email: emailSchema,
});

/** Body of POST /auth/pilgrim/verify. */
export const pilgrimCodeVerifySchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export const authUserSchema = z.object({
  id: z.string(),
  role: z.enum(ROLES),
  name: z.string(),
  email: z.string().optional(),
  phone: z.string().optional(),
  phoneVerified: z.boolean().default(false),
});
export type AuthUser = z.infer<typeof authUserSchema>;

/** Returned after sign-in and token refresh. The refresh token travels in an httpOnly cookie. */
export const authSessionResponseSchema = z.object({
  data: z.object({
    accessToken: z.string(),
    user: authUserSchema,
  }),
});
export type AuthSession = z.infer<typeof authSessionResponseSchema>['data'];

export const codeSentResponseSchema = z.object({
  data: z.object({ expiresInSeconds: z.number(), resendAfterSeconds: z.number() }),
});

export type PilgrimCodeRequest = z.infer<typeof pilgrimCodeRequestSchema>;
export type PilgrimCodeVerify = z.infer<typeof pilgrimCodeVerifySchema>;

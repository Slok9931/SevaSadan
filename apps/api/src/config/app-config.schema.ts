import { z } from 'zod';
import { emailSchema } from '@sevasadan/shared';

const emailList = z.array(emailSchema).default([]);

export const appConfigSchema = z.object({
  staffEmails: z.object({
    SUPER_ADMIN: emailList,
    TRUST_ADMIN: emailList,
    RECEPTIONIST: emailList,
  }),
  contact: z.object({
    /** International format, for example "+919876543210". Leave empty until the number is ready. */
    whatsappBusinessNumber: z
      .string()
      .regex(/^(\+\d{10,15})?$/, 'Use international format, e.g. +919876543210'),
    helplineNumber: z.string().max(30),
    supportEmail: z.union([emailSchema, z.literal('')]),
  }),
  verification: z.object({
    /**
     * How pilgrim sign-in codes are delivered. Only "email" is available today. "sms" and
     * "whatsapp" are reserved for when a provider is connected; choosing them now stops the
     * server at startup with an explanation.
     */
    phoneCodeDelivery: z.enum(['email', 'sms', 'whatsapp']),
  }),
  booking: z.object({
    /** Longest stay a pilgrim can book online. Reception can still extend by booking again. */
    maxNights: z.number().int().min(1).max(60),
    /** How far ahead a stay can be booked. */
    maxAdvanceDays: z.number().int().min(1).max(730),
    maxPeoplePerBooking: z.number().int().min(1).max(500),
    /** Upcoming bookings one pilgrim can hold at once. Stops one person blocking many rooms. */
    maxUpcomingBookingsPerPilgrim: z.number().int().min(1).max(20),
    /** A confirmed booking is marked "no show" this many days after its arrival date. */
    noShowAfterDays: z.number().int().min(0).max(14),
  }),
  donation: z.object({
    minimumAmountInr: z.number().int().min(1),
    suggestedAmountsInr: z.array(z.number().int().min(1)).max(8),
    /** Printed on every receipt. Fill in what applies to the trust; empty lines are left out. */
    organisation: z.object({
      legalName: z.string(),
      address: z.string(),
      registrationNumber: z.string(),
      pan: z.string(),
      section80G: z.string(),
    }),
    /** Receipt numbers start with this, for example SS/2026-27/000001. */
    receiptPrefix: z.string().regex(/^[A-Z]{1,6}$/),
  }),
  retention: z.object({
    /** Booking and visit records older than this are deleted to keep the free database small. */
    dataRetentionYears: z.number().int().min(1).max(10),
    /** Donation records are kept for accounts. Turn this on only if the trust does not need them. */
    deleteDonationsAfterRetention: z.boolean(),
  }),
});

export type AppConfig = z.infer<typeof appConfigSchema>;

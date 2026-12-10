import { z } from 'zod';
import { indianPhoneSchema, objectIdSchema } from './common';

const localisedText = (max: number) =>
  z.object({
    en: z.string().trim().min(1, 'Required').max(max),
    hi: z.string().trim().min(1, 'Required').max(max),
  });

export const ROOM_TYPES = ['ROOM', 'DORMITORY', 'HALL'] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ROOM_STATUSES = ['AVAILABLE', 'OUT_OF_SERVICE'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

/** Create or update a premises. Names and addresses are kept in English and Hindi. */
export const premisesInputSchema = z.object({
  name: localisedText(120),
  address: localisedText(300),
  contactPhone: z.preprocess(
    (value) => (value === '' ? undefined : value),
    indianPhoneSchema.optional(),
  ),
  isActive: z.boolean().default(true),
});
export type PremisesInput = z.infer<typeof premisesInputSchema>;

export const premisesSchema = z.object({
  id: objectIdSchema,
  name: z.object({ en: z.string(), hi: z.string() }),
  address: z.object({ en: z.string(), hi: z.string() }),
  contactPhone: z.string().optional(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Premises = z.infer<typeof premisesSchema>;

export const premisesListResponseSchema = z.object({ data: z.array(premisesSchema) });
export const premisesResponseSchema = z.object({ data: premisesSchema });

/** Create or update a room, dormitory or hall inside a premises. */
export const roomInputSchema = z.object({
  number: z.string().trim().min(1, 'Required').max(20),
  type: z.enum(ROOM_TYPES),
  /** Number of people it sleeps. For a dormitory, the number of beds. */
  capacity: z.coerce.number().int().min(1).max(200),
  floor: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce.number().int().min(0).max(50).optional(),
  ),
  status: z.enum(ROOM_STATUSES).default('AVAILABLE'),
  notes: z.string().trim().max(300).optional(),
});
export type RoomInput = z.input<typeof roomInputSchema>;
export type RoomValues = z.output<typeof roomInputSchema>;

export const roomSchema = z.object({
  id: objectIdSchema,
  premisesId: objectIdSchema,
  number: z.string(),
  type: z.enum(ROOM_TYPES),
  capacity: z.number(),
  floor: z.number().optional(),
  status: z.enum(ROOM_STATUSES),
  notes: z.string().optional(),
  /** Set while a checked-in booking is using the room. */
  occupiedByBookingId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Room = z.infer<typeof roomSchema>;

export const roomListResponseSchema = z.object({ data: z.array(roomSchema) });
export const roomResponseSchema = z.object({ data: roomSchema });

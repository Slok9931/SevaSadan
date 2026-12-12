import { z } from 'zod';
import { isValidDateString } from '../utils/dates';
import { aadhaarNumberSchema, indianPhoneSchema, objectIdSchema } from './common';

export const BOOKING_STATUSES = [
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
  'NO_SHOW',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_SOURCES = ['ONLINE', 'WALK_IN'] as const;

export const dateSchema = z.string().refine(isValidDateString, { message: 'Enter a valid date' });

const headcount = {
  adults: z.coerce.number().int().min(1, 'At least one adult is needed').max(50),
  children: z.coerce.number().int().min(0).max(50).default(0),
};

/** What a pilgrim submits to pre-book a stay. */
export const bookingInputSchema = z
  .object({
    premisesId: objectIdSchema,
    arrivalDate: dateSchema,
    departureDate: dateSchema,
    ...headcount,
    /** Optional. Only the format is checked. It is not verified with any authority. */
    aadhaarNumber: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      aadhaarNumberSchema.optional(),
    ),
  })
  .refine((value) => value.departureDate > value.arrivalDate, {
    path: ['departureDate'],
    message: 'Departure must be after arrival',
  });
export type BookingInput = z.input<typeof bookingInputSchema>;
export type BookingValues = z.output<typeof bookingInputSchema>;

/** Reception books a walk-in guest who arrives today and is placed in rooms straight away. */
export const walkInInputSchema = z.object({
  premisesId: objectIdSchema,
  name: z.string().trim().min(2, 'Enter the name').max(80),
  phone: indianPhoneSchema,
  ...headcount,
  nights: z.coerce.number().int().min(1).max(30).default(1),
  roomIds: z.array(objectIdSchema).min(1, 'Choose at least one room'),
});
export type WalkInInput = z.input<typeof walkInInputSchema>;
export type WalkInValues = z.output<typeof walkInInputSchema>;

export const checkInInputSchema = z.object({
  roomIds: z.array(objectIdSchema).min(1, 'Choose at least one room'),
});
export type CheckInValues = z.infer<typeof checkInInputSchema>;

export const bookingSchema = z.object({
  id: objectIdSchema,
  reference: z.string(),
  premisesId: objectIdSchema,
  source: z.enum(BOOKING_SOURCES),
  leadName: z.string(),
  phone: z.string(),
  email: z.string().optional(),
  adults: z.number(),
  children: z.number(),
  people: z.number(),
  arrivalDate: z.string(),
  departureDate: z.string(),
  nights: z.number(),
  status: z.enum(BOOKING_STATUSES),
  roomIds: z.array(z.string()),
  roomNumbers: z.array(z.string()),
  aadhaarLast4: z.string().optional(),
  /** Secret part of the pass. Only returned to the booking's owner. */
  passCode: z.string().optional(),
  checkedInAt: z.string().optional(),
  checkedOutAt: z.string().optional(),
  cancelledAt: z.string().optional(),
  createdAt: z.string(),
});
export type Booking = z.infer<typeof bookingSchema>;

export const bookingResponseSchema = z.object({ data: bookingSchema });
export const bookingListResponseSchema = z.object({ data: z.array(bookingSchema) });

export const availabilityResponseSchema = z.object({
  data: z.object({
    capacity: z.number(),
    nights: z.array(z.object({ date: z.string(), remaining: z.number() })),
    /** The largest group that fits on every night of the stay. */
    maxPeople: z.number(),
  }),
});
export type Availability = z.infer<typeof availabilityResponseSchema>['data'];

export const availabilityQuerySchema = z.object({
  premisesId: objectIdSchema,
  arrivalDate: dateSchema,
  departureDate: dateSchema,
});

/** The pass shown to a pilgrim and checked at reception. */
export const passResponseSchema = z.object({
  data: z.object({
    booking: bookingSchema.omit({ phone: true, email: true, aadhaarLast4: true }),
    premises: z.object({
      name: z.object({ en: z.string(), hi: z.string() }),
      address: z.object({ en: z.string(), hi: z.string() }),
      contactPhone: z.string().optional(),
    }),
  }),
});
export type PassResponse = z.infer<typeof passResponseSchema>['data'];

export const deskSummaryResponseSchema = z.object({
  data: z.object({
    capacity: z.number(),
    arrivingToday: z.object({ bookings: z.number(), people: z.number() }),
    inHouse: z.object({ bookings: z.number(), people: z.number() }),
    /** Today and the six nights after, with how many people are booked each night. */
    nights: z.array(z.object({ date: z.string(), booked: z.number(), remaining: z.number() })),
  }),
});
export type DeskSummary = z.infer<typeof deskSummaryResponseSchema>['data'];

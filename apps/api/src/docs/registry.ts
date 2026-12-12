import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  authSessionResponseSchema,
  deskSummaryResponseSchema,
  donationInputSchema,
  donationListQuerySchema,
  donationListResponseSchema,
  donationOrderResponseSchema,
  donationResponseSchema,
  donationVerifySchema,
  receiptResponseSchema,
  availabilityQuerySchema,
  availabilityResponseSchema,
  bookingInputSchema,
  bookingListResponseSchema,
  bookingResponseSchema,
  checkInInputSchema,
  passResponseSchema,
  walkInInputSchema,
  BRAND,
  codeSentResponseSchema,
  googleLoginInputSchema,
  healthResponseSchema,
  pilgrimCodeRequestSchema,
  pilgrimCodeVerifySchema,
  premisesInputSchema,
  premisesListResponseSchema,
  premisesResponseSchema,
  publicConfigResponseSchema,
  roomInputSchema,
  roomListResponseSchema,
  roomResponseSchema,
} from '@sevasadan/shared';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

const bearerAuth = registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const body = <T extends z.ZodType>(schema: T) => ({ content: json(schema), required: true });
const ok = <T extends z.ZodType>(description: string, schema: T) => ({
  description,
  content: json(schema),
});
const secured = [{ [bearerAuth.name]: [] }];
const idParam = z.object({ id: z.string().length(24) });
const roomParams = z.object({ id: z.string().length(24), roomId: z.string().length(24) });
const errorResponses = {
  401: { description: 'Not signed in' },
  403: { description: 'Not allowed for this role' },
  422: { description: 'Some of the details are not valid' },
};

const readyResponse = z.object({ ok: z.boolean(), database: z.enum(['up', 'down']) });

registry.registerPath({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'Liveness check used by the keep-alive pinger',
  responses: {
    200: {
      description: 'The API is running',
      content: { 'application/json': { schema: healthResponseSchema } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/ready',
  tags: ['System'],
  summary: 'Readiness check including the database',
  responses: {
    200: {
      description: 'Database connected',
      content: { 'application/json': { schema: readyResponse } },
    },
    503: {
      description: 'Database not connected',
      content: { 'application/json': { schema: readyResponse } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/config/public',
  tags: ['Public'],
  summary: 'Non-secret settings for the website',
  responses: {
    200: {
      description: 'Public settings',
      content: { 'application/json': { schema: publicConfigResponseSchema } },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/google',
  tags: ['Auth'],
  summary: 'Staff sign-in with a Google ID token. Sets the refresh cookie.',
  request: { body: body(googleLoginInputSchema) },
  responses: {
    200: ok('Session', authSessionResponseSchema),
    403: { description: 'Account not listed for staff access' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/pilgrim/code',
  tags: ['Auth'],
  summary: 'Email a 6-digit sign-in code to a pilgrim',
  request: { body: body(pilgrimCodeRequestSchema) },
  responses: {
    200: ok('Code sent', codeSentResponseSchema),
    429: { description: 'Too many requests' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/pilgrim/verify',
  tags: ['Auth'],
  summary: 'Check the emailed code and sign the pilgrim in',
  request: { body: body(pilgrimCodeVerifySchema) },
  responses: {
    200: ok('Session', authSessionResponseSchema),
    400: { description: 'Wrong or expired code' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/refresh',
  tags: ['Auth'],
  summary: 'Swap the refresh cookie for a new session (send header X-Requested-With: sevasadan)',
  responses: {
    200: ok('Session', authSessionResponseSchema),
    401: { description: 'No valid refresh cookie' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/logout',
  tags: ['Auth'],
  summary: 'End the session (send header X-Requested-With: sevasadan)',
  responses: { 204: { description: 'Signed out' } },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/premises',
  tags: ['Premises'],
  summary: 'Active premises, for pilgrims',
  responses: { 200: ok('Premises', premisesListResponseSchema) },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/premises',
  tags: ['Admin'],
  summary: 'All premises including inactive (permission room:read)',
  security: secured,
  responses: { 200: ok('Premises', premisesListResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/admin/premises',
  tags: ['Admin'],
  summary: 'Create a premises (permission premises:manage)',
  security: secured,
  request: { body: body(premisesInputSchema) },
  responses: { 201: ok('Created', premisesResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'put',
  path: '/api/v1/admin/premises/{id}',
  tags: ['Admin'],
  summary: 'Update a premises (permission premises:manage)',
  security: secured,
  request: { params: idParam, body: body(premisesInputSchema) },
  responses: {
    200: ok('Updated', premisesResponseSchema),
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/premises/{id}/rooms',
  tags: ['Admin'],
  summary: 'Rooms of a premises (permission room:read)',
  security: secured,
  request: { params: idParam },
  responses: { 200: ok('Rooms', roomListResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/admin/premises/{id}/rooms',
  tags: ['Admin'],
  summary: 'Add a room (permission room:manage)',
  security: secured,
  request: { params: idParam, body: body(roomInputSchema) },
  responses: {
    201: ok('Created', roomResponseSchema),
    409: { description: 'Room number already used' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'put',
  path: '/api/v1/admin/premises/{id}/rooms/{roomId}',
  tags: ['Admin'],
  summary: 'Update a room (permission room:manage)',
  security: secured,
  request: { params: roomParams, body: body(roomInputSchema) },
  responses: {
    200: ok('Updated', roomResponseSchema),
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/premises/{id}/rooms/{roomId}',
  tags: ['Admin'],
  summary: 'Delete a room (permission room:manage)',
  security: secured,
  request: { params: roomParams },
  responses: {
    204: { description: 'Deleted' },
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

const bookingIdParam = z.object({ id: z.string().length(24) });

registry.registerPath({
  method: 'get',
  path: '/api/v1/availability',
  tags: ['Bookings'],
  summary: 'Free space per night for a stay',
  request: { query: availabilityQuerySchema },
  responses: { 200: ok('Availability', availabilityResponseSchema) },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/passes/{reference}',
  tags: ['Bookings'],
  summary: 'The pass for a booking. Needs the secret code from the email as ?code=',
  request: { params: z.object({ reference: z.string() }), query: z.object({ code: z.string() }) },
  responses: {
    200: ok('Pass', passResponseSchema),
    404: { description: 'Wrong reference or code' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/bookings',
  tags: ['Bookings'],
  summary: 'Pre-book a stay. Confirmed instantly when there is space.',
  security: secured,
  request: { body: body(bookingInputSchema) },
  responses: {
    201: ok('Confirmed', bookingResponseSchema),
    409: { description: 'No space for this group' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/bookings/mine',
  tags: ['Bookings'],
  summary: "The signed-in pilgrim's bookings",
  security: secured,
  responses: {
    200: ok('Bookings', bookingListResponseSchema),
    401: { description: 'Not signed in' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/bookings/{id}/cancel',
  tags: ['Bookings'],
  summary: 'Cancel your own booking before check-in',
  security: secured,
  request: { params: bookingIdParam },
  responses: {
    200: ok('Cancelled', bookingResponseSchema),
    409: { description: 'Cannot be cancelled' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/bookings',
  tags: ['Reception'],
  summary: 'Search bookings by premises, status, arrival date, reference, phone or name',
  security: secured,
  responses: { 200: ok('Bookings', bookingListResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/bookings/lookup',
  tags: ['Reception'],
  summary: 'Find a booking from a scanned or typed code',
  security: secured,
  request: { query: z.object({ code: z.string() }) },
  responses: {
    200: ok('Booking', bookingResponseSchema),
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/admin/bookings/walk-in',
  tags: ['Reception'],
  summary: 'Register a guest who arrives without a booking and place them in rooms',
  security: secured,
  request: { body: body(walkInInputSchema) },
  responses: {
    201: ok('Checked in', bookingResponseSchema),
    409: { description: 'No space or room taken' },
    ...errorResponses,
  },
});

for (const [action, summary] of [
  ['check-in', 'Place a confirmed booking in rooms'],
  ['check-out', 'Check out and free the rooms and any unused nights'],
  ['cancel', 'Cancel a booking (permission booking:manage)'],
  ['no-show', 'Mark a confirmed booking as a no-show and free its nights'],
] as const) {
  registry.registerPath({
    method: 'post',
    path: `/api/v1/admin/bookings/{id}/${action}`,
    tags: ['Reception'],
    summary,
    security: secured,
    request:
      action === 'check-in'
        ? { params: bookingIdParam, body: body(checkInInputSchema) }
        : { params: bookingIdParam },
    responses: {
      200: ok('Updated booking', bookingResponseSchema),
      409: { description: 'Not allowed in the current state' },
      ...errorResponses,
    },
  });
}

registry.registerPath({
  method: 'post',
  path: '/api/v1/donations/order',
  tags: ['Donations'],
  summary: 'Start a donation. Returns what the Razorpay checkout needs. No sign-in required.',
  request: { body: body(donationInputSchema) },
  responses: {
    201: ok('Order created', donationOrderResponseSchema),
    503: { description: 'Donations are not open yet' },
    422: errorResponses[422],
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/donations/verify',
  tags: ['Donations'],
  summary: 'Confirm a payment from the browser. The signature is checked on the server.',
  request: { body: body(donationVerifySchema) },
  responses: {
    200: ok('Paid, with the receipt number', donationResponseSchema),
    400: { description: 'Payment could not be verified' },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/donations/receipts/{token}',
  tags: ['Donations'],
  summary: 'A receipt, opened from the secret link in the email',
  request: { params: z.object({ token: z.string() }) },
  responses: { 200: ok('Receipt', receiptResponseSchema), 404: { description: 'No such receipt' } },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/donations/mine',
  tags: ['Donations'],
  summary: "The signed-in pilgrim's paid donations",
  security: secured,
  responses: {
    200: ok('Donations', z.object({ data: donationListResponseSchema.shape.data })),
    401: { description: 'Not signed in' },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/donations',
  tags: ['Admin'],
  summary: 'Paid donations with a total (permission donation:read_all)',
  security: secured,
  request: { query: donationListQuerySchema },
  responses: { 200: ok('Donations', donationListResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/donations/export.csv',
  tags: ['Admin'],
  summary: 'Spreadsheet of paid donations (permission donation:export)',
  security: secured,
  request: { query: donationListQuerySchema },
  responses: { 200: { description: 'CSV file' }, ...errorResponses },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/webhooks/razorpay',
  tags: ['Donations'],
  summary: 'Razorpay webhook. The X-Razorpay-Signature header is checked against the raw body.',
  responses: { 200: { description: 'Accepted' }, 400: { description: 'Invalid signature' } },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/summary',
  tags: ['Reception'],
  summary: 'Arrivals today, guests in house and the next seven nights',
  security: secured,
  request: { query: z.object({ premisesId: z.string().length(24) }) },
  responses: { 200: ok('Summary', deskSummaryResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/audit',
  tags: ['Admin'],
  summary: 'Who changed what, newest first (permission audit:view)',
  security: secured,
  responses: { 200: { description: 'Audit entries' }, ...errorResponses },
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.3',
    info: {
      title: `${BRAND.name.en} API`,
      version: '0.1.0',
      description: `Backend for ${BRAND.name.en} (${BRAND.subtitle.en}).`,
    },
    servers: [{ url: '/' }],
  });
}

import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  availabilityQuerySchema,
  BOOKING_STATUSES,
  bookingInputSchema,
  checkInInputSchema,
  dateSchema,
  objectIdSchema,
  walkInInputSchema,
} from '@sevasadan/shared';
import { z } from 'zod';
import type { AuthMiddleware } from '../../middleware/authenticate';
import type { AuditService } from '../audit/audit.service';
import type { BookingService } from './booking.service';

const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many bookings. Please try again later' },
  },
});

const passParamsSchema = z.object({ reference: z.string().min(4).max(20) });
const passQuerySchema = z.object({ code: z.string().min(4).max(30) });

const adminListQuerySchema = z.object({
  premisesId: objectIdSchema.optional(),
  status: z
    .string()
    .optional()
    .transform((value) => value?.split(',').filter(Boolean))
    .pipe(z.array(z.enum(BOOKING_STATUSES)).optional()),
  arrivalDate: dateSchema.optional(),
  q: z.string().trim().min(1).max(60).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

/** No sign-in needed: availability for the booking form and the pass link from the email. */
export function createPublicBookingRouter(service: BookingService): Router {
  const router = Router();

  router.get('/availability', async (req, res) => {
    const { premisesId, arrivalDate, departureDate } = availabilityQuerySchema.parse(req.query);
    res.json({ data: await service.availability(premisesId, arrivalDate, departureDate) });
  });

  router.get('/passes/:reference', async (req, res) => {
    const { reference } = passParamsSchema.parse(req.params);
    const { code } = passQuerySchema.parse(req.query);
    res.json({ data: await service.getPass(reference, code) });
  });

  return router;
}

/** A signed-in pilgrim's own bookings. */
export function createPilgrimBookingRouter(service: BookingService, auth: AuthMiddleware): Router {
  const { authenticate, requirePermission } = auth;
  const router = Router();

  // Sign-in is checked per route. This router is mounted at /api/v1, so a router-wide check
  // would also block public routes that are mounted after it.
  router.post(
    '/bookings',
    authenticate,
    createLimiter,
    requirePermission('booking:create'),
    async (req, res) => {
      const booking = await service.create(req.auth!.userId, bookingInputSchema.parse(req.body));
      res.status(201).json({ data: booking });
    },
  );

  router.get(
    '/bookings/mine',
    authenticate,
    requirePermission('booking:read_own'),
    async (req, res) => {
      res.json({ data: await service.listMine(req.auth!.userId) });
    },
  );

  router.get(
    '/bookings/:id',
    authenticate,
    requirePermission('booking:read_own'),
    async (req, res) => {
      res.json({
        data: await service.getMine(req.auth!.userId, objectIdSchema.parse(req.params.id)),
      });
    },
  );

  router.post(
    '/bookings/:id/cancel',
    authenticate,
    requirePermission('booking:cancel_own'),
    async (req, res) => {
      res.json({
        data: await service.cancel(objectIdSchema.parse(req.params.id), req.auth!.userId),
      });
    },
  );

  return router;
}

/** Reception and trust staff. Mounted under /admin. */
export function createAdminBookingRouter(
  service: BookingService,
  auth: AuthMiddleware,
  audit: AuditService,
): Router {
  const { authenticate, requirePermission } = auth;
  const router = Router();
  router.use(authenticate);

  router.get('/bookings', requirePermission('booking:read_all'), async (req, res) => {
    const { premisesId, status, arrivalDate, q, limit } = adminListQuerySchema.parse(req.query);
    res.json({
      data: await service.search({ premisesId, statuses: status, arrivalDate, q, limit }),
    });
  });

  router.get('/summary', requirePermission('booking:read_all'), async (req, res) => {
    const { premisesId } = z.object({ premisesId: objectIdSchema }).parse(req.query);
    res.json({ data: await service.summary(premisesId) });
  });

  router.get('/bookings/lookup', requirePermission('booking:read_all'), async (req, res) => {
    const { code } = passQuerySchema.parse(req.query);
    res.json({ data: await service.lookup(code) });
  });

  router.post('/bookings/walk-in', requirePermission('walkin:create'), async (req, res) => {
    const booking = await service.walkIn(walkInInputSchema.parse(req.body));
    await audit.record(req.auth!, {
      action: 'booking.walk-in',
      entityType: 'booking',
      entityId: booking.id,
      summary: `Walk-in ${booking.reference}: ${booking.people} people in room ${booking.roomNumbers.join(', ')}`,
    });
    res.status(201).json({ data: booking });
  });

  router.post('/bookings/:id/check-in', requirePermission('stay:check_in'), async (req, res) => {
    const { roomIds } = checkInInputSchema.parse(req.body);
    const booking = await service.checkIn(objectIdSchema.parse(req.params.id), roomIds);
    await audit.record(req.auth!, {
      action: 'booking.check-in',
      entityType: 'booking',
      entityId: booking.id,
      summary: `Checked in ${booking.reference} to room ${booking.roomNumbers.join(', ')}`,
    });
    res.json({ data: booking });
  });

  router.post('/bookings/:id/check-out', requirePermission('stay:check_out'), async (req, res) => {
    const booking = await service.checkOut(objectIdSchema.parse(req.params.id));
    await audit.record(req.auth!, {
      action: 'booking.check-out',
      entityType: 'booking',
      entityId: booking.id,
      summary: `Checked out ${booking.reference}`,
    });
    res.json({ data: booking });
  });

  router.post('/bookings/:id/cancel', requirePermission('booking:manage'), async (req, res) => {
    const booking = await service.cancel(objectIdSchema.parse(req.params.id));
    await audit.record(req.auth!, {
      action: 'booking.cancel',
      entityType: 'booking',
      entityId: booking.id,
      summary: `Cancelled ${booking.reference}`,
    });
    res.json({ data: booking });
  });

  router.post('/bookings/:id/no-show', requirePermission('booking:manage'), async (req, res) => {
    const booking = await service.markNoShow(objectIdSchema.parse(req.params.id));
    await audit.record(req.auth!, {
      action: 'booking.no-show',
      entityType: 'booking',
      entityId: booking.id,
      summary: `Marked as not arrived ${booking.reference}`,
    });
    res.json({ data: booking });
  });

  return router;
}

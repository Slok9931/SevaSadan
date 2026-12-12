import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  donationInputSchema,
  donationListQuerySchema,
  donationVerifySchema,
} from '@sevasadan/shared';
import { z } from 'zod';
import { errors } from '../../lib/errors';
import type { AuthMiddleware } from '../../middleware/authenticate';
import type { AuditService } from '../audit/audit.service';
import type { DonationService } from './donation.service';

const donateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please try again later' },
  },
});

const tokenParamsSchema = z.object({ token: z.string().min(20).max(80) });

/** Donating needs no account. A signed-in pilgrim's donations are also listed under their name. */
export function createPublicDonationRouter(service: DonationService, auth: AuthMiddleware): Router {
  const { authenticate, optionalAuthenticate, requirePermission } = auth;
  const router = Router();

  router.post('/donations/order', donateLimiter, optionalAuthenticate, async (req, res) => {
    const order = await service.createOrder(donationInputSchema.parse(req.body), req.auth?.userId);
    res.status(201).json({ data: order });
  });

  router.post('/donations/verify', donateLimiter, async (req, res) => {
    res.json({ data: await service.confirm(donationVerifySchema.parse(req.body)) });
  });

  router.get(
    '/donations/mine',
    authenticate,
    requirePermission('donation:read_own'),
    async (req, res) => {
      res.json({ data: await service.listMine(req.auth!.userId) });
    },
  );

  router.get('/donations/receipts/:token', async (req, res) => {
    res.json({ data: await service.getReceipt(tokenParamsSchema.parse(req.params).token) });
  });

  return router;
}

/** Trust staff: the donation list and the spreadsheet download. Mounted under /admin. */
export function createAdminDonationRouter(
  service: DonationService,
  auth: AuthMiddleware,
  audit: AuditService,
): Router {
  const { authenticate, requirePermission } = auth;
  const router = Router();

  router.get(
    '/donations',
    authenticate,
    requirePermission('donation:read_all'),
    async (req, res) => {
      res.json(await service.list(donationListQuerySchema.parse(req.query)));
    },
  );

  router.get(
    '/donations/export.csv',
    authenticate,
    requirePermission('donation:export'),
    async (req, res) => {
      const { from, to } = donationListQuerySchema.parse(req.query);
      await audit.record(req.auth!, {
        action: 'donations.export',
        entityType: 'donation',
        summary: `Downloaded the donations spreadsheet (${from ?? 'start'} to ${to ?? 'today'})`,
      });
      res
        .type('text/csv; charset=utf-8')
        .set('Content-Disposition', 'attachment; filename="donations.csv"')
        .send(`\uFEFF${await service.exportCsv({ from, to })}`);
    },
  );

  return router;
}

/** Razorpay's server-to-server messages. The body must arrive unparsed so its signature can be checked. */
export function createWebhookRouter(service: DonationService): Router {
  const router = Router();

  router.post('/razorpay', async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !Buffer.isBuffer(req.body))
      throw errors.badRequest('Invalid webhook');
    if (!(await service.handleWebhook(req.body, signature)))
      throw errors.badRequest('Invalid signature');
    res.json({ ok: true });
  });

  return router;
}

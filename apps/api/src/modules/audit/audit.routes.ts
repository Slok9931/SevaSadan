import { Router } from 'express';
import { z } from 'zod';
import type { AuthMiddleware } from '../../middleware/authenticate';
import type { AuditService } from './audit.service';

const querySchema = z.object({ limit: z.coerce.number().int().min(1).max(200).default(100) });

export function createAuditRouter(service: AuditService, auth: AuthMiddleware): Router {
  const router = Router();

  router.get(
    '/audit',
    auth.authenticate,
    auth.requirePermission('audit:view'),
    async (req, res) => {
      res.json({ data: await service.list(querySchema.parse(req.query).limit) });
    },
  );

  return router;
}

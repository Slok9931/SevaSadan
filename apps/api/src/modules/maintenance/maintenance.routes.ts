import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { errors } from '../../lib/errors';
import type { MaintenanceService } from './maintenance.service';

/**
 * Lets an outside scheduler (such as the keep-alive workflow) trigger the maintenance tasks.
 * Disabled unless MAINTENANCE_TOKEN is set. The tasks are safe to run at any time.
 */
export function createMaintenanceRouter(
  service: MaintenanceService,
  token: string | undefined,
): Router {
  const router = Router();

  router.post('/internal/maintenance', async (req, res) => {
    if (!token) throw errors.notFound('Route');
    const given = Buffer.from(String(req.headers['x-maintenance-token'] ?? ''));
    const expected = Buffer.from(token);
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      throw errors.unauthorized();
    res.json({ data: await service.run() });
  });

  return router;
}

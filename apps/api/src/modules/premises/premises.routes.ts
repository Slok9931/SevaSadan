import { Router } from 'express';
import { objectIdSchema, premisesInputSchema, roomInputSchema } from '@sevasadan/shared';
import type { AuthMiddleware } from '../../middleware/authenticate';
import type { PremisesService } from './premises.service';

/** Public: pilgrims browse the active premises. */
export function createPublicPremisesRouter(service: PremisesService): Router {
  const router = Router();

  router.get('/premises', async (_req, res) => {
    res.json({ data: await service.listPublic() });
  });

  router.get('/premises/:id', async (req, res) => {
    res.json({ data: await service.getPublic(objectIdSchema.parse(req.params.id)) });
  });

  return router;
}

/** Staff: manage premises and rooms. Mounted under /admin. */
export function createAdminPremisesRouter(service: PremisesService, auth: AuthMiddleware): Router {
  const { authenticate, requirePermission } = auth;
  const router = Router();
  router.use(authenticate);

  router.get('/premises', requirePermission('room:read'), async (_req, res) => {
    res.json({ data: await service.listAll() });
  });

  router.post('/premises', requirePermission('premises:manage'), async (req, res) => {
    res.status(201).json({ data: await service.create(premisesInputSchema.parse(req.body)) });
  });

  router.get('/premises/:id', requirePermission('room:read'), async (req, res) => {
    res.json({ data: await service.get(objectIdSchema.parse(req.params.id)) });
  });

  router.put('/premises/:id', requirePermission('premises:manage'), async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    res.json({ data: await service.update(id, premisesInputSchema.parse(req.body)) });
  });

  router.get('/premises/:id/rooms', requirePermission('room:read'), async (req, res) => {
    res.json({ data: await service.listRooms(objectIdSchema.parse(req.params.id)) });
  });

  router.post('/premises/:id/rooms', requirePermission('room:manage'), async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    res.status(201).json({ data: await service.createRoom(id, roomInputSchema.parse(req.body)) });
  });

  router.put('/premises/:id/rooms/:roomId', requirePermission('room:manage'), async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    const roomId = objectIdSchema.parse(req.params.roomId);
    res.json({ data: await service.updateRoom(id, roomId, roomInputSchema.parse(req.body)) });
  });

  router.delete(
    '/premises/:id/rooms/:roomId',
    requirePermission('room:manage'),
    async (req, res) => {
      await service.deleteRoom(
        objectIdSchema.parse(req.params.id),
        objectIdSchema.parse(req.params.roomId),
      );
      res.status(204).end();
    },
  );

  return router;
}

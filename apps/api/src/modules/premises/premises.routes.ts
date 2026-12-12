import { Router } from 'express';
import { objectIdSchema, premisesInputSchema, roomInputSchema } from '@sevasadan/shared';
import type { AuthMiddleware } from '../../middleware/authenticate';
import type { AuditService } from '../audit/audit.service';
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
export function createAdminPremisesRouter(
  service: PremisesService,
  auth: AuthMiddleware,
  audit: AuditService,
): Router {
  const { authenticate, requirePermission } = auth;
  const router = Router();
  router.use(authenticate);

  router.get('/premises', requirePermission('room:read'), async (_req, res) => {
    res.json({ data: await service.listAll() });
  });

  router.post('/premises', requirePermission('premises:manage'), async (req, res) => {
    const created = await service.create(premisesInputSchema.parse(req.body));
    await audit.record(req.auth!, {
      action: 'premises.create',
      entityType: 'premises',
      entityId: created.id,
      summary: `Added premises "${created.name.en}"`,
    });
    res.status(201).json({ data: created });
  });

  router.get('/premises/:id', requirePermission('room:read'), async (req, res) => {
    res.json({ data: await service.get(objectIdSchema.parse(req.params.id)) });
  });

  router.put('/premises/:id', requirePermission('premises:manage'), async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    const updated = await service.update(id, premisesInputSchema.parse(req.body));
    await audit.record(req.auth!, {
      action: 'premises.update',
      entityType: 'premises',
      entityId: id,
      summary: `Changed premises "${updated.name.en}"${updated.isActive ? '' : ' (hidden from pilgrims)'}`,
    });
    res.json({ data: updated });
  });

  router.get('/premises/:id/rooms', requirePermission('room:read'), async (req, res) => {
    res.json({ data: await service.listRooms(objectIdSchema.parse(req.params.id)) });
  });

  router.post('/premises/:id/rooms', requirePermission('room:manage'), async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    const room = await service.createRoom(id, roomInputSchema.parse(req.body));
    await audit.record(req.auth!, {
      action: 'room.create',
      entityType: 'room',
      entityId: room.id,
      summary: `Added room ${room.number} (sleeps ${room.capacity})`,
    });
    res.status(201).json({ data: room });
  });

  router.put('/premises/:id/rooms/:roomId', requirePermission('room:manage'), async (req, res) => {
    const id = objectIdSchema.parse(req.params.id);
    const roomId = objectIdSchema.parse(req.params.roomId);
    const room = await service.updateRoom(id, roomId, roomInputSchema.parse(req.body));
    await audit.record(req.auth!, {
      action: 'room.update',
      entityType: 'room',
      entityId: roomId,
      summary: `Changed room ${room.number} (sleeps ${room.capacity}, ${room.status.toLowerCase().replace('_', ' ')})`,
    });
    res.json({ data: room });
  });

  router.delete(
    '/premises/:id/rooms/:roomId',
    requirePermission('room:manage'),
    async (req, res) => {
      const roomId = objectIdSchema.parse(req.params.roomId);
      await service.deleteRoom(objectIdSchema.parse(req.params.id), roomId);
      await audit.record(req.auth!, {
        action: 'room.delete',
        entityType: 'room',
        entityId: roomId,
        summary: `Deleted room ${roomId}`,
      });
      res.status(204).end();
    },
  );

  return router;
}

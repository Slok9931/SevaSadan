import type { PremisesInput, RoomValues } from '@sevasadan/shared';
import { errors } from '../../lib/errors';
import type { PremisesRepository, RoomRepository } from './premises.ports';

export function createPremisesService(deps: {
  premises: PremisesRepository;
  rooms: RoomRepository;
}) {
  async function requirePremises(id: string) {
    const premises = await deps.premises.findById(id);
    if (!premises) throw errors.notFound('Premises');
    return premises;
  }

  return {
    listPublic: () => deps.premises.list({ activeOnly: true }),

    async getPublic(id: string) {
      const premises = await requirePremises(id);
      if (!premises.isActive) throw errors.notFound('Premises');
      return premises;
    },

    listAll: () => deps.premises.list({ activeOnly: false }),
    get: requirePremises,
    create: (input: PremisesInput) => deps.premises.create(input),

    async update(id: string, input: PremisesInput) {
      const updated = await deps.premises.update(id, input);
      if (!updated) throw errors.notFound('Premises');
      return updated;
    },

    async listRooms(premisesId: string) {
      await requirePremises(premisesId);
      return deps.rooms.listByPremises(premisesId);
    },

    async createRoom(premisesId: string, input: RoomValues) {
      await requirePremises(premisesId);
      return deps.rooms.create(premisesId, input);
    },

    async updateRoom(premisesId: string, roomId: string, input: RoomValues) {
      const updated = await deps.rooms.update(premisesId, roomId, input);
      if (!updated) throw errors.notFound('Room');
      return updated;
    },

    async deleteRoom(premisesId: string, roomId: string) {
      const room = (await deps.rooms.listByPremises(premisesId)).find((item) => item.id === roomId);
      if (room?.occupiedByBookingId)
        throw errors.conflict('This room is in use. Check the guests out first');
      if (!(await deps.rooms.delete(premisesId, roomId))) throw errors.notFound('Room');
    },
  };
}

export type PremisesService = ReturnType<typeof createPremisesService>;

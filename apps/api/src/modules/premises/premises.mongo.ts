import type { Premises, PremisesInput, Room, RoomValues } from '@sevasadan/shared';
import { isValidObjectId } from 'mongoose';
import { errors } from '../../lib/errors';
import type { PremisesRepository, RoomRepository } from './premises.ports';
import { PremisesModel, RoomModel } from './premises.models';

function toPremises(doc: InstanceType<typeof PremisesModel>): Premises {
  return {
    id: doc.id as string,
    name: { en: doc.name.en, hi: doc.name.hi },
    address: { en: doc.address.en, hi: doc.address.hi },
    contactPhone: doc.contactPhone ?? undefined,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toRoom(doc: InstanceType<typeof RoomModel>): Room {
  return {
    id: doc.id as string,
    premisesId: String(doc.premisesId),
    number: doc.number,
    type: doc.type,
    capacity: doc.capacity,
    floor: doc.floor ?? undefined,
    status: doc.status,
    notes: doc.notes ?? undefined,
    occupiedByBookingId: doc.occupiedByBookingId ?? undefined,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

const isDuplicateKey = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

const duplicateRoom = () =>
  errors.conflict('A room with this number already exists in this premises');

export class MongoPremisesRepository implements PremisesRepository {
  async list(options: { activeOnly: boolean }) {
    const docs = await PremisesModel.find(options.activeOnly ? { isActive: true } : {}).sort({
      'name.en': 1,
    });
    return docs.map(toPremises);
  }

  async findById(id: string) {
    if (!isValidObjectId(id)) return null;
    const doc = await PremisesModel.findById(id);
    return doc ? toPremises(doc) : null;
  }

  async create(input: PremisesInput) {
    return toPremises(
      await PremisesModel.create({ ...input, contactPhone: input.contactPhone ?? null }),
    );
  }

  async update(id: string, input: PremisesInput) {
    const doc = await PremisesModel.findByIdAndUpdate(
      id,
      { $set: { ...input, contactPhone: input.contactPhone ?? null } },
      { new: true },
    );
    return doc ? toPremises(doc) : null;
  }
}

export class MongoRoomRepository implements RoomRepository {
  async listByPremises(premisesId: string) {
    const docs = await RoomModel.find({ premisesId })
      .sort({ number: 1 })
      .collation({ locale: 'en', numericOrdering: true });
    return docs.map(toRoom);
  }

  async create(premisesId: string, input: RoomValues) {
    try {
      return toRoom(
        await RoomModel.create({
          ...input,
          premisesId,
          floor: input.floor ?? null,
          notes: input.notes ?? null,
        }),
      );
    } catch (error) {
      throw isDuplicateKey(error) ? duplicateRoom() : error;
    }
  }

  async update(premisesId: string, roomId: string, input: RoomValues) {
    if (!isValidObjectId(roomId)) return null;
    try {
      const doc = await RoomModel.findOneAndUpdate(
        { _id: roomId, premisesId },
        { $set: { ...input, floor: input.floor ?? null, notes: input.notes ?? null } },
        { new: true },
      );
      return doc ? toRoom(doc) : null;
    } catch (error) {
      throw isDuplicateKey(error) ? duplicateRoom() : error;
    }
  }

  async delete(premisesId: string, roomId: string) {
    if (!isValidObjectId(roomId)) return false;
    const result = await RoomModel.deleteOne({ _id: roomId, premisesId });
    return result.deletedCount === 1;
  }

  async claim(premisesId: string, roomIds: string[], bookingId: string) {
    const result = await RoomModel.updateMany(
      { _id: { $in: roomIds }, premisesId, occupiedByBookingId: null },
      { $set: { occupiedByBookingId: bookingId } },
    );
    if (result.modifiedCount === roomIds.length) return true;
    // Some room was taken: hand back the ones just claimed so nothing stays half-assigned.
    await RoomModel.updateMany(
      { _id: { $in: roomIds }, occupiedByBookingId: bookingId },
      { $set: { occupiedByBookingId: null } },
    );
    return false;
  }

  async releaseByBooking(bookingId: string) {
    await RoomModel.updateMany(
      { occupiedByBookingId: bookingId },
      { $set: { occupiedByBookingId: null } },
    );
  }
}

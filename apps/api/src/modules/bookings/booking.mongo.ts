import type { BookingStatus } from '@sevasadan/shared';
import { errors } from '../../lib/errors';
import type {
  BookingFilter,
  BookingPatch,
  BookingRecord,
  BookingRepository,
  InventoryRepository,
  NewBooking,
} from './booking.ports';
import { BookingModel, InventoryModel } from './booking.models';

function toRecord(doc: InstanceType<typeof BookingModel>): BookingRecord {
  return {
    id: doc.id as string,
    reference: doc.reference,
    passCode: doc.passCode,
    premisesId: String(doc.premisesId),
    pilgrimId: doc.pilgrimId ? String(doc.pilgrimId) : undefined,
    source: doc.source,
    leadName: doc.leadName,
    phone: doc.phone,
    email: doc.email ?? undefined,
    adults: doc.adults,
    children: doc.children,
    people: doc.people,
    arrivalDate: doc.arrivalDate,
    departureDate: doc.departureDate,
    nights: doc.nights,
    status: doc.status,
    roomIds: doc.roomIds,
    roomNumbers: doc.roomNumbers,
    aadhaarLast4: doc.aadhaarLast4 ?? undefined,
    aadhaarHash: doc.aadhaarHash ?? undefined,
    checkedInAt: doc.checkedInAt?.toISOString(),
    checkedOutAt: doc.checkedOutAt?.toISOString(),
    cancelledAt: doc.cancelledAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isDuplicateKey = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

export class MongoBookingRepository implements BookingRepository {
  async create(input: NewBooking) {
    const nights = Math.round(
      (Date.parse(`${input.departureDate}T00:00:00Z`) -
        Date.parse(`${input.arrivalDate}T00:00:00Z`)) /
        86_400_000,
    );
    try {
      return toRecord(
        await BookingModel.create({ ...input, people: input.adults + input.children, nights }),
      );
    } catch (error) {
      throw isDuplicateKey(error) ? errors.conflict('Reference already in use') : error;
    }
  }

  async findById(id: string) {
    if (!/^[0-9a-fA-F]{24}$/.test(id)) return null;
    const doc = await BookingModel.findById(id);
    return doc ? toRecord(doc) : null;
  }

  async findByReference(reference: string) {
    const doc = await BookingModel.findOne({ reference });
    return doc ? toRecord(doc) : null;
  }

  async listByPilgrim(pilgrimId: string) {
    const docs = await BookingModel.find({ pilgrimId })
      .sort({ arrivalDate: -1, createdAt: -1 })
      .limit(100);
    return docs.map(toRecord);
  }

  countUpcomingForPilgrim(pilgrimId: string, fromDate: string) {
    return BookingModel.countDocuments({
      pilgrimId,
      status: { $in: ['CONFIRMED', 'CHECKED_IN'] },
      departureDate: { $gt: fromDate },
    });
  }

  async search(filter: BookingFilter) {
    const query: Record<string, unknown> = {};
    if (filter.premisesId) query.premisesId = filter.premisesId;
    if (filter.statuses?.length) query.status = { $in: filter.statuses };
    if (filter.arrivalDate) query.arrivalDate = filter.arrivalDate;
    if (filter.q) {
      const digits = filter.q.replace(/\D/g, '');
      query.$or = [
        { reference: { $regex: `^${escapeRegex(filter.q.toUpperCase())}` } },
        { leadName: { $regex: escapeRegex(filter.q), $options: 'i' } },
        ...(digits.length >= 4 ? [{ phone: { $regex: `${escapeRegex(digits)}$` } }] : []),
      ];
    }
    const docs = await BookingModel.find(query)
      .sort({ arrivalDate: 1, createdAt: 1 })
      .limit(filter.limit);
    return docs.map(toRecord);
  }

  async transition(id: string, from: BookingStatus[], patch: BookingPatch) {
    const doc = await BookingModel.findOneAndUpdate(
      { _id: id, status: { $in: from } },
      { $set: patch },
      { new: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async findConfirmedArrivingBefore(date: string) {
    const docs = await BookingModel.find({ status: 'CONFIRMED', arrivalDate: { $lt: date } }).limit(
      500,
    );
    return docs.map(toRecord);
  }

  async deleteDepartedBefore(date: string) {
    const result = await BookingModel.deleteMany({ departureDate: { $lt: date } });
    return result.deletedCount;
  }
}

export class MongoInventoryRepository implements InventoryRepository {
  async booked(premisesId: string, nights: string[]) {
    const docs = await InventoryModel.find({ premisesId, date: { $in: nights } });
    return Object.fromEntries(docs.map((doc) => [doc.date, doc.booked]));
  }

  async reserve(premisesId: string, nights: string[], people: number, capacity: number) {
    try {
      await InventoryModel.bulkWrite(
        nights.map((date) => ({
          updateOne: {
            filter: { premisesId, date },
            update: { $setOnInsert: { booked: 0 } },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    } catch (error) {
      // Two people creating the same night at once is harmless: the record exists either way.
      if (!isDuplicateKey(error) && !String(error).includes('E11000')) throw error;
    }

    const reserved: string[] = [];
    for (const date of nights) {
      // The condition and the increment are one atomic step, so two requests cannot both take the last space.
      const result = await InventoryModel.updateOne(
        { premisesId, date, $expr: { $lte: [{ $add: ['$booked', people] }, capacity] } },
        { $inc: { booked: people } },
      );
      if (result.modifiedCount !== 1) {
        await this.release(premisesId, reserved, people);
        return false;
      }
      reserved.push(date);
    }
    return true;
  }

  async release(premisesId: string, nights: string[], people: number) {
    if (nights.length === 0) return;
    await InventoryModel.updateMany(
      { premisesId, date: { $in: nights }, booked: { $gte: people } },
      { $inc: { booked: -people } },
    );
  }

  async deleteBefore(date: string) {
    const result = await InventoryModel.deleteMany({ date: { $lt: date } });
    return result.deletedCount;
  }
}

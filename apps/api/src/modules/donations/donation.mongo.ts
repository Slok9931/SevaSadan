import { errors } from '../../lib/errors';
import type {
  CounterRepository,
  DonationFilter,
  DonationRecord,
  DonationRepository,
  NewDonation,
} from './donation.ports';
import { CounterModel, DonationModel } from './donation.models';

function toRecord(doc: InstanceType<typeof DonationModel>): DonationRecord {
  return {
    id: doc.id as string,
    reference: doc.reference,
    receiptToken: doc.receiptToken,
    userId: doc.userId ? String(doc.userId) : undefined,
    amountPaise: doc.amountPaise,
    donorName: doc.donorName,
    email: doc.email,
    phone: doc.phone ?? undefined,
    note: doc.note ?? undefined,
    status: doc.status,
    orderId: doc.orderId ?? undefined,
    paymentId: doc.paymentId ?? undefined,
    receiptNumber: doc.receiptNumber ?? undefined,
    paidAt: doc.paidAt ?? undefined,
    createdAt: doc.createdAt,
  };
}

const paidRange = (filter: Omit<DonationFilter, 'limit'>) => ({
  status: 'PAID' as const,
  ...(filter.paidFrom || filter.paidTo
    ? {
        paidAt: {
          ...(filter.paidFrom ? { $gte: filter.paidFrom } : {}),
          ...(filter.paidTo ? { $lt: filter.paidTo } : {}),
        },
      }
    : {}),
});

const isDuplicateKey = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

export class MongoDonationRepository implements DonationRepository {
  async create(input: NewDonation) {
    try {
      return toRecord(await DonationModel.create(input));
    } catch (error) {
      throw isDuplicateKey(error) ? errors.conflict('Reference already in use') : error;
    }
  }

  async findById(id: string) {
    if (!/^[0-9a-fA-F]{24}$/.test(id)) return null;
    const doc = await DonationModel.findById(id);
    return doc ? toRecord(doc) : null;
  }

  async findByOrderId(orderId: string) {
    const doc = await DonationModel.findOne({ orderId });
    return doc ? toRecord(doc) : null;
  }

  async findByReceiptToken(token: string) {
    const doc = await DonationModel.findOne({ receiptToken: token });
    return doc ? toRecord(doc) : null;
  }

  async setOrderId(id: string, orderId: string) {
    await DonationModel.updateOne({ _id: id }, { $set: { orderId } });
  }

  async markPaid(id: string, details: { paymentId: string; paidAt: Date }) {
    // Only a donation that is still "created" can become paid, so a repeat or a webhook that
    // arrives at the same time changes nothing.
    const doc = await DonationModel.findOneAndUpdate(
      { _id: id, status: 'CREATED' },
      { $set: { status: 'PAID', ...details } },
      { new: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async setReceiptNumber(id: string, receiptNumber: string) {
    const doc = await DonationModel.findOneAndUpdate(
      { _id: id, status: 'PAID', receiptNumber: { $exists: false } },
      { $set: { receiptNumber } },
      { new: true },
    );
    return doc ? toRecord(doc) : null;
  }

  async listPaidWithoutReceipt(paidBefore: Date) {
    const docs = await DonationModel.find({
      status: 'PAID',
      receiptNumber: { $exists: false },
      paidAt: { $lt: paidBefore },
    })
      .sort({ paidAt: 1 })
      .limit(100);
    return docs.map(toRecord);
  }

  async listPaid(filter: DonationFilter) {
    const docs = await DonationModel.find(paidRange(filter))
      .sort({ paidAt: -1 })
      .limit(filter.limit);
    return docs.map(toRecord);
  }

  async totalPaid(filter: Omit<DonationFilter, 'limit'>) {
    const [result] = await DonationModel.aggregate<{ count: number; totalPaise: number }>([
      { $match: paidRange(filter) },
      { $group: { _id: null, count: { $sum: 1 }, totalPaise: { $sum: '$amountPaise' } } },
    ]);
    return { count: result?.count ?? 0, totalPaise: result?.totalPaise ?? 0 };
  }

  async listByUser(userId: string) {
    const docs = await DonationModel.find({ userId, status: 'PAID' })
      .sort({ paidAt: -1 })
      .limit(100);
    return docs.map(toRecord);
  }

  async deleteUnpaidBefore(date: Date) {
    const result = await DonationModel.deleteMany({ status: 'CREATED', createdAt: { $lt: date } });
    return result.deletedCount;
  }

  async deletePaidBefore(date: Date) {
    const result = await DonationModel.deleteMany({ status: 'PAID', paidAt: { $lt: date } });
    return result.deletedCount;
  }
}

export class MongoCounterRepository implements CounterRepository {
  async next(key: string) {
    // One atomic step: two donors paying at once always get different numbers.
    const doc = await CounterModel.findOneAndUpdate(
      { _id: key },
      { $inc: { value: 1 } },
      { upsert: true, new: true },
    );
    return doc.value;
  }
}

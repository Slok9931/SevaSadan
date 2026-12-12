import { createHash } from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import { AuditModel } from '../modules/audit/audit.models';
import { UserModel } from '../modules/auth/auth.models';
import { BookingModel, InventoryModel } from '../modules/bookings/booking.models';
import { CounterModel, DonationModel } from '../modules/donations/donation.models';
import { PremisesModel, RoomModel } from '../modules/premises/premises.models';

const seedPrefix = 'seed-demo-v1';
const allowRemote = process.argv.includes('--allow-remote');
const dayMs = 86_400_000;

function stableId(key: string): Types.ObjectId {
  return new Types.ObjectId(createHash('sha256').update(`${seedPrefix}:${key}`).digest('hex').slice(0, 24));
}

function pick<T>(values: readonly T[], index: number): T {
  return values[index % values.length]!;
}

function dateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function todayInIndia(): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)!.value;
  return new Date(`${part('year')}-${part('month')}-${part('day')}T00:00:00.000Z`);
}

function plusDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * dayMs);
}

function assertSafeTarget(uri: string): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seeding is disabled when NODE_ENV=production.');
  }

  const parsed = new URL(uri);
  const local = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
  if (!local && !allowRemote) {
    throw new Error(
      `Refusing to seed remote MongoDB host ${parsed.hostname}. Review the target, then rerun with --allow-remote.`,
    );
  }

  console.info(
    `Seed target: ${parsed.hostname}/${parsed.pathname.slice(1) || '(driver default database)'}`,
  );
}

async function upsertMany(
  model: mongoose.Model<any>,
  docs: Array<{ _id: Types.ObjectId; [key: string]: any }>,
): Promise<void> {
  if (docs.length === 0) return;
  await model.bulkWrite(
    docs.map(({ _id, ...fields }) => ({
      updateOne: { filter: { _id }, update: { $set: fields }, upsert: true },
    })) as never,
    { ordered: true },
  );
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required.');
  assertSafeTarget(uri);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  const today = todayInIndia();

  const premisesSpecs = [
    ['Mathura Seva Sadan', 'मथुरा सेवा सदन', 'Dwarkadhish Road, Mathura, Uttar Pradesh'],
    ['Vrindavan Seva Kendra', 'वृंदावन सेवा केंद्र', 'Parikrama Marg, Vrindavan, Uttar Pradesh'],
    ['Govardhan Yatri Niwas', 'गोवर्धन यात्री निवास', 'Mansi Ganga Road, Govardhan, Uttar Pradesh'],
    ['Barsana Bhakt Nivas', 'बरसाना भक्त निवास', 'Ladli Ji Road, Barsana, Uttar Pradesh'],
  ] as const;

  const premises = premisesSpecs.map(([name, hindiName, address], index) => ({
    _id: stableId(`premises:${index}`),
    name: { en: name, hi: hindiName },
    address: { en: address, hi: `${hindiName}, उत्तर प्रदेश` },
    contactPhone: `+9198765432${String(index).padStart(2, '0')}`,
    isActive: index !== 3,
  }));
  await upsertMany(PremisesModel, premises);

  const rooms = premises.flatMap((place, placeIndex) =>
    Array.from({ length: 32 }, (_, index) => {
      const type = index < 20 ? 'ROOM' : index < 29 ? 'DORMITORY' : 'HALL';
      return {
        _id: stableId(`room:${placeIndex}:${index + 1}`),
        premisesId: place._id,
        number: `S${placeIndex + 1}-${String(index + 1).padStart(3, '0')}`,
        type,
        capacity: type === 'ROOM' ? 2 + (index % 3) : type === 'DORMITORY' ? 8 + (index % 5) : 20 + index,
        floor: Math.floor(index / 8),
        status: index === 31 ? 'OUT_OF_SERVICE' : 'AVAILABLE',
        notes: index === 31 ? 'Demo room temporarily unavailable' : null,
        occupiedByBookingId: null,
      };
    }),
  );
  await upsertMany(RoomModel, rooms);

  const firstNames = ['Aarav', 'Ananya', 'Rohan', 'Kavita', 'Vivek', 'Meera', 'Arjun', 'Pooja', 'Sanjay', 'Neha', 'Rahul', 'Isha'];
  const lastNames = ['Sharma', 'Verma', 'Singh', 'Gupta', 'Mishra', 'Yadav', 'Jha', 'Agarwal', 'Kumar', 'Das'];
  const users = Array.from({ length: 120 }, (_, index) => ({
    _id: stableId(`user:${index}`),
    role: 'PILGRIM',
    name: `${pick(firstNames, index)} ${pick(lastNames, index * 7)}`,
    email: `pilgrim${String(index + 1).padStart(3, '0')}@example.com`,
    phone: `+9198${String(10000000 + index).slice(-8)}`,
    phoneVerifiedAt: null,
    status: index === 119 ? 'BLOCKED' : 'ACTIVE',
    lastLoginAt: plusDays(today, -(index % 90)),
  }));
  await upsertMany(UserModel, users);

  const roomsByPremises = premises.map((place) => rooms.filter((room) => room.premisesId.equals(place._id)));
  const inventory = new Map<string, { _id: Types.ObjectId; premisesId: Types.ObjectId; date: string; booked: number }>();
  const bookings = Array.from({ length: 240 }, (_, index) => {
    const placeIndex = index % premises.length;
    const place = premises[placeIndex]!;
    const guest = users[(index * 7) % users.length]!;
    const arrivalOffset = ((index * 37) % 301) - 120;
    const nights = 1 + (index % 5);
    const arrival = plusDays(today, arrivalOffset);
    const departure = plusDays(arrival, nights);
    let status: string;
    if (index % 13 === 0) status = 'CANCELLED';
    else if (arrivalOffset < -nights) status = index % 11 === 0 ? 'NO_SHOW' : 'CHECKED_OUT';
    else if (arrivalOffset <= 0 && arrivalOffset + nights > 0 && index % 7 === 0) status = 'CHECKED_IN';
    else status = 'CONFIRMED';

    const occupiedRoom = status === 'CHECKED_IN' ? roomsByPremises[placeIndex]![index % 20]! : undefined;
    const roomIds = occupiedRoom ? [String(occupiedRoom._id)] : [];
    const roomNumbers = occupiedRoom ? [occupiedRoom.number] : [];
    const adults = 1 + (index % 4);
    const children = index % 3;
    const id = stableId(`booking:${index}`);
    const arrivalDate = dateString(arrival);
    const departureDate = dateString(departure);

    if (status === 'CONFIRMED' || status === 'CHECKED_IN') {
      for (let offset = 0; offset < nights; offset += 1) {
        const date = dateString(plusDays(arrival, offset));
        const key = `${placeIndex}:${date}`;
        const record = inventory.get(key) ?? {
          _id: stableId(`inventory:${placeIndex}:${date}`),
          premisesId: place._id,
          date,
          booked: 0,
        };
        record.booked += adults + children;
        inventory.set(key, record);
      }
    }

    return {
      _id: id,
      reference: `SEED-BK-${String(index + 1).padStart(5, '0')}`,
      passCode: `DEMO${String(index + 1).padStart(6, '0')}`,
      premisesId: place._id,
      pilgrimId: guest._id,
      source: index % 3 === 0 ? 'WALK_IN' : 'ONLINE',
      leadName: guest.name,
      phone: guest.phone,
      email: guest.email,
      adults,
      children,
      people: adults + children,
      arrivalDate,
      departureDate,
      nights,
      status,
      roomIds,
      roomNumbers,
      ...(status === 'CHECKED_IN' ? { checkedInAt: arrival } : {}),
      ...(status === 'CHECKED_OUT' ? { checkedOutAt: departure } : {}),
      ...(status === 'CANCELLED' ? { cancelledAt: plusDays(arrival, -2) } : {}),
    };
  });
  await upsertMany(BookingModel, bookings);
  await upsertMany(InventoryModel, [...inventory.values()]);

  const donations = Array.from({ length: 160 }, (_, index) => {
    const donor = users[(index * 11) % users.length]!;
    const paid = index % 5 !== 0;
    const paidAt = plusDays(today, -((index * 9) % 365));
    const financialYearStart = paidAt.getUTCMonth() >= 3 ? paidAt.getUTCFullYear() : paidAt.getUTCFullYear() - 1;
    const financialYear = `${financialYearStart}-${String(financialYearStart + 1).slice(-2)}`;
    return {
      _id: stableId(`donation:${index}`),
      reference: `SEED-DN-${String(index + 1).padStart(5, '0')}`,
      receiptToken: `demo-receipt-${createHash('sha256').update(`receipt:${index}`).digest('hex')}`,
      userId: donor._id,
      amountPaise: pick([50000, 100000, 210000, 501000, 1100000, 2500000], index),
      donorName: donor.name,
      email: donor.email,
      phone: donor.phone,
      note: pick(['For seva and accommodation', 'For prasad distribution', 'With gratitude', 'For maintenance'], index),
      status: paid ? 'PAID' : 'CREATED',
      ...(paid
        ? {
            paymentId: `demo_payment_${String(index + 1).padStart(6, '0')}`,
            receiptNumber: `DEMO/${financialYear}/${String(index + 1).padStart(6, '0')}`,
            paidAt,
          }
        : {}),
    };
  });
  await upsertMany(DonationModel, donations);
  const currentFinancialYearStart = today.getUTCMonth() >= 3 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
  const currentFinancialYear = `${currentFinancialYearStart}-${String(currentFinancialYearStart + 1).slice(-2)}`;
  await CounterModel.updateOne(
    { _id: `receipt:${currentFinancialYear}` },
    { $setOnInsert: { value: 1000 } },
    { upsert: true },
  );

  const actor = users[0]!;
  const auditEntries = Array.from({ length: 200 }, (_, index) => ({
    _id: stableId(`audit:${index}`),
    actorId: String(actor._id),
    actorName: 'Demo Reception Staff',
    actorRole: 'RECEPTIONIST',
    action: pick(['booking.created', 'booking.checked_in', 'booking.checked_out', 'donation.recorded', 'room.updated'], index),
    entityType: pick(['Booking', 'Donation', 'Room'], index * 3),
    entityId: String(stableId(`audit-entity:${index}`)),
    summary: `Demo activity entry ${index + 1}: ${pick(['guest arrival recorded', 'stay completed', 'donation received', 'room details updated'], index)}`,
    at: plusDays(today, -(index % 365)),
  }));
  await upsertMany(AuditModel, auditEntries);

  console.info(
    `Seeded ${premises.length} premises, ${rooms.length} rooms, ${users.length} users, ${bookings.length} bookings, ${inventory.size} inventory nights, ${donations.length} donations, and ${auditEntries.length} audit entries.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Demo data seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

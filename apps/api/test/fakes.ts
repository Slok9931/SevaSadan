import { randomUUID } from 'node:crypto';
import type { StaffRole } from '@sevasadan/shared';
import type { EmailMessage, EmailSender } from '../src/lib/email/email-sender';
import type {
  CodeRecord,
  CodeRepository,
  GoogleIdentity,
  GoogleVerifier,
  RefreshTokenRecord,
  RefreshTokenRepository,
  UserRecord,
  UserRepository,
} from '../src/modules/auth/auth.ports';

export class FakeUserRepository implements UserRepository {
  readonly users = new Map<string, UserRecord & { googleSub?: string }>();

  async findById(id: string) {
    return this.users.get(id) ?? null;
  }

  async upsertStaff(input: { email: string; name: string; googleSub: string; role: StaffRole }) {
    const existing = [...this.users.values()].find(
      (user) => user.email === input.email && user.role === input.role,
    );
    const record: UserRecord = existing
      ? { ...existing, name: input.name, role: input.role }
      : {
          id: randomUUID(),
          role: input.role,
          name: input.name,
          email: input.email,
          phoneVerified: false,
          status: 'ACTIVE',
        };
    this.users.set(record.id, record);
    return record;
  }

  async updateRole(id: string, role: StaffRole) {
    const user = this.users.get(id);
    if (user) this.users.set(id, { ...user, role });
  }

  async upsertPilgrim(input: { email: string; name: string; phone: string }) {
    const existing = [...this.users.values()].find(
      (user) => user.email === input.email && user.role === 'PILGRIM',
    );
    const record: UserRecord = {
      id: existing?.id ?? randomUUID(),
      role: 'PILGRIM',
      name: input.name,
      email: input.email,
      phone: input.phone,
      phoneVerified: false,
      status: existing?.status ?? 'ACTIVE',
    };
    this.users.set(record.id, record);
    return record;
  }

  block(id: string) {
    const user = this.users.get(id);
    if (user) this.users.set(id, { ...user, status: 'BLOCKED' });
  }
}

export class FakeRefreshTokenRepository implements RefreshTokenRepository {
  readonly tokens = new Map<string, RefreshTokenRecord>();

  async create(input: Omit<RefreshTokenRecord, 'id' | 'revokedAt'>) {
    const record = { ...input, id: randomUUID() };
    this.tokens.set(record.id, record);
    return record;
  }

  async findByHash(tokenHash: string) {
    return [...this.tokens.values()].find((token) => token.tokenHash === tokenHash) ?? null;
  }

  async revoke(id: string) {
    const token = this.tokens.get(id);
    if (token) this.tokens.set(id, { ...token, revokedAt: new Date() });
  }

  async revokeFamily(familyId: string) {
    for (const token of this.tokens.values()) {
      if (token.familyId === familyId)
        this.tokens.set(token.id, { ...token, revokedAt: new Date() });
    }
  }

  activeCount() {
    return [...this.tokens.values()].filter((token) => !token.revokedAt).length;
  }
}

export class FakeCodeRepository implements CodeRepository {
  readonly codes: CodeRecord[] = [];

  constructor(private readonly now: () => Date) {}

  async create(input: Omit<CodeRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>) {
    const record: CodeRecord = { ...input, id: randomUUID(), attempts: 0, createdAt: this.now() };
    this.codes.push(record);
    return record;
  }

  async findLatest(email: string) {
    return [...this.codes].reverse().find((code) => code.email === email) ?? null;
  }

  async incrementAttempts(id: string) {
    const record = this.codes.find((code) => code.id === id);
    if (!record) return 0;
    record.attempts += 1;
    return record.attempts;
  }

  async consume(id: string) {
    const record = this.codes.find((code) => code.id === id);
    if (record) record.consumedAt = this.now();
  }

  async countSince(email: string, since: Date) {
    return this.codes.filter((code) => code.email === email && code.createdAt >= since).length;
  }
}

export class FakeEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  async send(message: EmailMessage) {
    this.sent.push(message);
  }
}

export class FakeGoogleVerifier implements GoogleVerifier {
  constructor(private readonly identities: Record<string, GoogleIdentity>) {}

  async verify(credential: string) {
    const identity = this.identities[credential];
    if (!identity) throw new Error('Invalid credential');
    return identity;
  }
}

// ---------- premises ----------
import type { Premises, PremisesInput, Room, RoomValues } from '@sevasadan/shared';
import { errors } from '../src/lib/errors';
import type { PremisesRepository, RoomRepository } from '../src/modules/premises/premises.ports';

const objectId = () => randomUUID().replace(/-/g, '').slice(0, 24);

export class FakePremisesRepository implements PremisesRepository {
  readonly items = new Map<string, Premises>();

  async list(options: { activeOnly: boolean }) {
    return [...this.items.values()].filter((item) => !options.activeOnly || item.isActive);
  }

  async findById(id: string) {
    return this.items.get(id) ?? null;
  }

  async create(input: PremisesInput) {
    const stamp = new Date().toISOString();
    const record: Premises = { id: objectId(), ...input, createdAt: stamp, updatedAt: stamp };
    this.items.set(record.id, record);
    return record;
  }

  async update(id: string, input: PremisesInput) {
    const existing = this.items.get(id);
    if (!existing) return null;
    const record: Premises = { ...existing, ...input, updatedAt: new Date().toISOString() };
    this.items.set(id, record);
    return record;
  }
}

export class FakeRoomRepository implements RoomRepository {
  readonly items = new Map<string, Room>();

  async listByPremises(premisesId: string) {
    return [...this.items.values()].filter((room) => room.premisesId === premisesId);
  }

  private numberTaken(premisesId: string, number: string, exceptId?: string) {
    return [...this.items.values()].some(
      (room) => room.premisesId === premisesId && room.number === number && room.id !== exceptId,
    );
  }

  async create(premisesId: string, input: RoomValues) {
    if (this.numberTaken(premisesId, input.number))
      throw errors.conflict('Room number already exists');
    const stamp = new Date().toISOString();
    const record: Room = {
      id: objectId(),
      premisesId,
      ...input,
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.items.set(record.id, record);
    return record;
  }

  async update(premisesId: string, roomId: string, input: RoomValues) {
    const existing = this.items.get(roomId);
    if (!existing || existing.premisesId !== premisesId) return null;
    if (this.numberTaken(premisesId, input.number, roomId))
      throw errors.conflict('Room number already exists');
    const record: Room = { ...existing, ...input, updatedAt: new Date().toISOString() };
    this.items.set(roomId, record);
    return record;
  }

  async delete(premisesId: string, roomId: string) {
    const existing = this.items.get(roomId);
    if (!existing || existing.premisesId !== premisesId) return false;
    return this.items.delete(roomId);
  }

  async claim(premisesId: string, roomIds: string[], bookingId: string) {
    const rooms = roomIds.map((id) => this.items.get(id));
    if (rooms.some((room) => !room || room.premisesId !== premisesId || room.occupiedByBookingId)) {
      return false;
    }
    for (const room of rooms)
      this.items.set(room!.id, { ...room!, occupiedByBookingId: bookingId });
    return true;
  }

  async releaseByBooking(bookingId: string) {
    for (const room of this.items.values()) {
      if (room.occupiedByBookingId === bookingId) {
        this.items.set(room.id, { ...room, occupiedByBookingId: undefined });
      }
    }
  }
}

// ---------- bookings ----------
import { daysBetween, type BookingStatus } from '@sevasadan/shared';
import type {
  BookingFilter,
  BookingPatch,
  BookingRecord,
  BookingRepository,
  InventoryRepository,
  NewBooking,
} from '../src/modules/bookings/booking.ports';

export class FakeBookingRepository implements BookingRepository {
  readonly items = new Map<string, BookingRecord>();

  async create(input: NewBooking) {
    if ([...this.items.values()].some((item) => item.reference === input.reference)) {
      throw errors.conflict('Reference already in use');
    }
    const record: BookingRecord = {
      ...input,
      id: objectId(),
      people: input.adults + input.children,
      nights: daysBetween(input.arrivalDate, input.departureDate),
      status: 'CONFIRMED',
      roomIds: [],
      roomNumbers: [],
      createdAt: new Date().toISOString(),
    };
    this.items.set(record.id, record);
    return record;
  }

  async findById(id: string) {
    return this.items.get(id) ?? null;
  }

  async findByReference(reference: string) {
    return [...this.items.values()].find((item) => item.reference === reference) ?? null;
  }

  async listByPilgrim(pilgrimId: string) {
    return [...this.items.values()].filter((item) => item.pilgrimId === pilgrimId);
  }

  async countUpcomingForPilgrim(pilgrimId: string, fromDate: string) {
    return [...this.items.values()].filter(
      (item) =>
        item.pilgrimId === pilgrimId &&
        ['CONFIRMED', 'CHECKED_IN'].includes(item.status) &&
        item.departureDate > fromDate,
    ).length;
  }

  async search(filter: BookingFilter) {
    const q = filter.q?.toLowerCase();
    const digits = filter.q?.replace(/\D/g, '') ?? '';
    return [...this.items.values()]
      .filter((item) => !filter.premisesId || item.premisesId === filter.premisesId)
      .filter((item) => !filter.statuses?.length || filter.statuses.includes(item.status))
      .filter((item) => !filter.arrivalDate || item.arrivalDate === filter.arrivalDate)
      .filter(
        (item) =>
          !q ||
          item.reference.toLowerCase().startsWith(q) ||
          item.leadName.toLowerCase().includes(q) ||
          (digits.length >= 4 && item.phone.endsWith(digits)),
      )
      .slice(0, filter.limit);
  }

  async transition(id: string, from: BookingStatus[], patch: BookingPatch) {
    const existing = this.items.get(id);
    if (!existing || !from.includes(existing.status)) return null;
    const { checkedInAt, checkedOutAt, cancelledAt, ...rest } = patch;
    const record: BookingRecord = {
      ...existing,
      ...rest,
      checkedInAt: checkedInAt?.toISOString() ?? existing.checkedInAt,
      checkedOutAt: checkedOutAt?.toISOString() ?? existing.checkedOutAt,
      cancelledAt: cancelledAt?.toISOString() ?? existing.cancelledAt,
    };
    this.items.set(id, record);
    return record;
  }

  async findConfirmedArrivingBefore(date: string) {
    return [...this.items.values()].filter(
      (item) => item.status === 'CONFIRMED' && item.arrivalDate < date,
    );
  }

  async deleteDepartedBefore(date: string) {
    let removed = 0;
    for (const item of [...this.items.values()]) {
      if (item.departureDate < date) {
        this.items.delete(item.id);
        removed += 1;
      }
    }
    return removed;
  }
}

export class FakeInventoryRepository implements InventoryRepository {
  readonly counts = new Map<string, number>();
  private key = (premisesId: string, date: string) => `${premisesId}|${date}`;

  async booked(premisesId: string, nights: string[]) {
    return Object.fromEntries(
      nights.map((date) => [date, this.counts.get(this.key(premisesId, date)) ?? 0]),
    );
  }

  // Everything in this method is synchronous, so like the database version it cannot interleave.
  async reserve(premisesId: string, nights: string[], people: number, capacity: number) {
    const fits = nights.every(
      (date) => (this.counts.get(this.key(premisesId, date)) ?? 0) + people <= capacity,
    );
    if (!fits) return false;
    for (const date of nights) {
      const key = this.key(premisesId, date);
      this.counts.set(key, (this.counts.get(key) ?? 0) + people);
    }
    return true;
  }

  async release(premisesId: string, nights: string[], people: number) {
    for (const date of nights) {
      const key = this.key(premisesId, date);
      const current = this.counts.get(key) ?? 0;
      if (current >= people) this.counts.set(key, current - people);
    }
  }

  async deleteBefore(date: string) {
    let removed = 0;
    for (const key of [...this.counts.keys()]) {
      if (key.split('|')[1]! < date) {
        this.counts.delete(key);
        removed += 1;
      }
    }
    return removed;
  }
}

// ---------- donations ----------
import type {
  CounterRepository,
  DonationFilter,
  DonationRecord,
  DonationRepository,
  NewDonation,
  PaymentGateway,
} from '../src/modules/donations/donation.ports';

export class FakeDonationRepository implements DonationRepository {
  readonly items = new Map<string, DonationRecord>();

  constructor(private readonly now: () => Date) {}

  async create(input: NewDonation) {
    const clash = [...this.items.values()].some(
      (item) => item.reference === input.reference || item.receiptToken === input.receiptToken,
    );
    if (clash) throw errors.conflict('Reference already in use');
    const record: DonationRecord = {
      ...input,
      id: objectId(),
      status: 'CREATED',
      createdAt: this.now(),
    };
    this.items.set(record.id, record);
    return record;
  }

  async findById(id: string) {
    return this.items.get(id) ?? null;
  }

  async findByOrderId(orderId: string) {
    return [...this.items.values()].find((item) => item.orderId === orderId) ?? null;
  }

  async findByReceiptToken(token: string) {
    return [...this.items.values()].find((item) => item.receiptToken === token) ?? null;
  }

  async setOrderId(id: string, orderId: string) {
    const item = this.items.get(id);
    if (item) this.items.set(id, { ...item, orderId });
  }

  async markPaid(id: string, details: { paymentId: string; paidAt: Date }) {
    const item = this.items.get(id);
    if (!item || item.status !== 'CREATED') return null;
    const record: DonationRecord = { ...item, status: 'PAID', ...details };
    this.items.set(id, record);
    return record;
  }

  async setReceiptNumber(id: string, receiptNumber: string) {
    const item = this.items.get(id);
    if (!item || item.status !== 'PAID' || item.receiptNumber) return null;
    const record = { ...item, receiptNumber };
    this.items.set(id, record);
    return record;
  }

  async listPaidWithoutReceipt(paidBefore: Date) {
    return [...this.items.values()]
      .filter((item) => item.status === 'PAID' && !item.receiptNumber && item.paidAt! < paidBefore)
      .sort((a, b) => a.paidAt!.getTime() - b.paidAt!.getTime());
  }

  private paid(filter: Omit<DonationFilter, 'limit'>) {
    return [...this.items.values()].filter(
      (item) =>
        item.status === 'PAID' &&
        (!filter.paidFrom || item.paidAt! >= filter.paidFrom) &&
        (!filter.paidTo || item.paidAt! < filter.paidTo),
    );
  }

  async listPaid(filter: DonationFilter) {
    return this.paid(filter)
      .sort((a, b) => b.paidAt!.getTime() - a.paidAt!.getTime())
      .slice(0, filter.limit);
  }

  async totalPaid(filter: Omit<DonationFilter, 'limit'>) {
    const paid = this.paid(filter);
    return {
      count: paid.length,
      totalPaise: paid.reduce((sum, item) => sum + item.amountPaise, 0),
    };
  }

  async listByUser(userId: string) {
    return [...this.items.values()].filter(
      (item) => item.userId === userId && item.status === 'PAID',
    );
  }

  private deleteWhere(test: (item: DonationRecord) => boolean) {
    let removed = 0;
    for (const item of [...this.items.values()]) {
      if (test(item)) {
        this.items.delete(item.id);
        removed += 1;
      }
    }
    return removed;
  }

  async deleteUnpaidBefore(date: Date) {
    return this.deleteWhere((item) => item.status === 'CREATED' && item.createdAt < date);
  }

  async deletePaidBefore(date: Date) {
    return this.deleteWhere((item) => item.status === 'PAID' && item.paidAt! < date);
  }
}

export class FakeCounterRepository implements CounterRepository {
  private readonly values = new Map<string, number>();

  async next(key: string) {
    const value = (this.values.get(key) ?? 0) + 1;
    this.values.set(key, value);
    return value;
  }
}

/** A payment gateway with simple, predictable signatures for tests. */
export class FakePaymentGateway implements PaymentGateway {
  private orders = 0;
  failOrders = false;

  async createOrder() {
    if (this.failOrders) throw new Error('gateway down');
    this.orders += 1;
    return { orderId: `order_TEST${this.orders}` };
  }

  static paymentSignature(orderId: string, paymentId: string) {
    return `valid-signature-${orderId}-${paymentId}`;
  }

  verifyPaymentSignature(input: { orderId: string; paymentId: string; signature: string }) {
    return input.signature === FakePaymentGateway.paymentSignature(input.orderId, input.paymentId);
  }

  verifyWebhookSignature(_rawBody: Buffer, signature: string) {
    return signature === 'valid-webhook-signature';
  }
}

// ---------- audit ----------
import type { AuditEntry, AuditRepository, NewAuditEntry } from '../src/modules/audit/audit.ports';

export class FakeAuditRepository implements AuditRepository {
  readonly entries: AuditEntry[] = [];

  async add(entry: NewAuditEntry) {
    this.entries.unshift({ ...entry, id: objectId(), at: new Date().toISOString() });
  }

  async list(limit: number) {
    return this.entries.slice(0, limit);
  }
}

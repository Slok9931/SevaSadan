import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import {
  addDays,
  daysBetween,
  eachNight,
  todayInIndia,
  type Availability,
  type Booking,
  type DeskSummary,
  type BookingValues,
  type PassResponse,
  type Premises,
  type Room,
  type WalkInValues,
} from '@sevasadan/shared';
import type { AppConfig } from '../../config/app-config.schema';
import type { EmailSender } from '../../lib/email/email-sender';
import { AppError, errors } from '../../lib/errors';
import { logger } from '../../lib/logger';
import type { UserRepository } from '../auth/auth.ports';
import type { PremisesRepository, RoomRepository } from '../premises/premises.ports';
import type {
  BookingFilter,
  BookingRecord,
  BookingRepository,
  InventoryRepository,
} from './booking.ports';

// No 0/O or 1/I/L, so references are easy to read out over the phone.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomText = (length: number) =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export interface BookingServiceDeps {
  bookings: BookingRepository;
  inventory: InventoryRepository;
  premises: PremisesRepository;
  rooms: RoomRepository;
  users: UserRepository;
  emailSender: EmailSender;
  limits: AppConfig['booking'];
  idHashSecret: string;
  webBaseUrl: string;
  now?: () => Date;
  generateReference?: () => string;
  generatePassCode?: () => string;
}

export function createBookingService(deps: BookingServiceDeps) {
  const now = deps.now ?? (() => new Date());
  const today = () => todayInIndia(now());
  const generateReference = deps.generateReference ?? (() => `SS-${randomText(6)}`);
  const generatePassCode = deps.generatePassCode ?? (() => randomText(10));

  const capacityOf = (rooms: Room[]) =>
    rooms
      .filter((room) => room.status === 'AVAILABLE')
      .reduce((total, room) => total + room.capacity, 0);

  const toBooking = (record: BookingRecord, includePassCode: boolean): Booking => {
    const { pilgrimId: _pilgrimId, aadhaarHash: _aadhaarHash, passCode, ...rest } = record;
    return includePassCode ? { ...rest, passCode } : rest;
  };

  async function activePremises(id: string): Promise<Premises> {
    const premises = await deps.premises.findById(id);
    if (!premises || !premises.isActive) throw errors.notFound('Premises');
    return premises;
  }

  function checkStayDates(arrival: string, departure: string): void {
    const current = today();
    if (arrival < current) throw errors.badRequest('The arrival date cannot be in the past');
    if (daysBetween(arrival, departure) > deps.limits.maxNights) {
      throw errors.badRequest(`A stay can be at most ${deps.limits.maxNights} nights`);
    }
    if (arrival > addDays(current, deps.limits.maxAdvanceDays)) {
      throw errors.badRequest(`Bookings open ${deps.limits.maxAdvanceDays} days ahead`);
    }
  }

  async function createRecord(input: Parameters<BookingRepository['create']>[0]) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await deps.bookings.create({
          ...input,
          reference: generateReference(),
          passCode: generatePassCode(),
        });
      } catch (error) {
        if (!(error instanceof AppError && error.status === 409)) throw error;
      }
    }
    throw new Error('Could not generate a unique booking reference');
  }

  async function sendConfirmation(record: BookingRecord, premises: Premises) {
    if (!record.email) return;
    const link = `${deps.webBaseUrl}/pass/${record.reference}?code=${record.passCode}`;
    try {
      await deps.emailSender.send({
        to: record.email,
        subject: `Booking confirmed ${record.reference} / बुकिंग पक्की ${record.reference}`,
        text: [
          `Hello ${record.leadName},`,
          '',
          `Your stay at ${premises.name.en} is confirmed.`,
          `Reference: ${record.reference}`,
          `Arrival: ${record.arrivalDate}   Departure: ${record.departureDate}`,
          `People: ${record.people}`,
          '',
          `Your pass (show the QR code at the reception): ${link}`,
          '',
          `नमस्ते ${record.leadName},`,
          '',
          `${premises.name.hi} में आपका ठहरना पक्का हो गया है।`,
          `संदर्भ: ${record.reference}`,
          `आगमन: ${record.arrivalDate}   प्रस्थान: ${record.departureDate}`,
          `लोग: ${record.people}`,
          '',
          `आपका पास (रिसेप्शन पर क्यूआर कोड दिखाएँ): ${link}`,
          '',
          'बिहारी जी मित्र मंडल / Bihari Ji Mitra Mandal',
        ].join('\n'),
      });
    } catch (error) {
      // The booking is confirmed whether or not the email goes out.
      logger.warn({ err: error, reference: record.reference }, 'Could not send the booking email');
    }
  }

  async function releaseNights(record: BookingRecord, nights: string[]) {
    await deps.inventory.release(record.premisesId, nights, record.people);
  }

  async function requirePremisesExists(id: string): Promise<void> {
    if (!(await deps.premises.findById(id))) throw errors.notFound('Premises');
  }

  async function requireBooking(id: string): Promise<BookingRecord> {
    const record = await deps.bookings.findById(id);
    if (!record) throw errors.notFound('Booking');
    return record;
  }

  async function usableRooms(premisesId: string, roomIds: string[]): Promise<Room[]> {
    const all = await deps.rooms.listByPremises(premisesId);
    const chosen = roomIds.map((id) => all.find((room) => room.id === id));
    if (chosen.some((room) => !room || room.status !== 'AVAILABLE')) {
      throw errors.badRequest('One or more of the chosen rooms are not available');
    }
    return chosen as Room[];
  }

  return {
    async availability(
      premisesId: string,
      arrival: string,
      departure: string,
    ): Promise<Availability> {
      await activePremises(premisesId);
      if (departure <= arrival) throw errors.badRequest('Departure must be after arrival');
      if (daysBetween(arrival, departure) > deps.limits.maxNights) {
        throw errors.badRequest(`A stay can be at most ${deps.limits.maxNights} nights`);
      }
      const capacity = capacityOf(await deps.rooms.listByPremises(premisesId));
      const nights = eachNight(arrival, departure);
      const booked = await deps.inventory.booked(premisesId, nights);
      const perNight = nights.map((date) => ({
        date,
        remaining: Math.max(0, capacity - (booked[date] ?? 0)),
      }));
      return {
        capacity,
        nights: perNight,
        maxPeople: Math.min(...perNight.map((n) => n.remaining)),
      };
    },

    /** The numbers reception looks at first thing: who is arriving, who is here, and how full the week is. */
    async summary(premisesId: string): Promise<DeskSummary> {
      await requirePremisesExists(premisesId);
      const current = today();
      const count = (records: BookingRecord[]) => ({
        bookings: records.length,
        people: records.reduce((total, record) => total + record.people, 0),
      });
      const [arriving, inHouse, rooms] = await Promise.all([
        deps.bookings.search({
          premisesId,
          statuses: ['CONFIRMED'],
          arrivalDate: current,
          limit: 500,
        }),
        deps.bookings.search({ premisesId, statuses: ['CHECKED_IN'], limit: 500 }),
        deps.rooms.listByPremises(premisesId),
      ]);
      const capacity = capacityOf(rooms);
      const nights = eachNight(current, addDays(current, 7));
      const booked = await deps.inventory.booked(premisesId, nights);
      return {
        capacity,
        arrivingToday: count(arriving),
        inHouse: count(inHouse),
        nights: nights.map((date) => ({
          date,
          booked: booked[date] ?? 0,
          remaining: Math.max(0, capacity - (booked[date] ?? 0)),
        })),
      };
    },

    async create(userId: string, input: BookingValues): Promise<Booking> {
      const user = await deps.users.findById(userId);
      if (!user || user.status === 'BLOCKED') throw errors.unauthorized();
      if (!user.phone)
        throw errors.badRequest('Add a mobile number to your profile before booking');

      const people = input.adults + input.children;
      if (people > deps.limits.maxPeoplePerBooking) {
        throw errors.badRequest(
          `A booking can be for at most ${deps.limits.maxPeoplePerBooking} people`,
        );
      }
      checkStayDates(input.arrivalDate, input.departureDate);
      const premises = await activePremises(input.premisesId);

      const upcoming = await deps.bookings.countUpcomingForPilgrim(userId, today());
      if (upcoming >= deps.limits.maxUpcomingBookingsPerPilgrim) {
        throw errors.conflict(
          `You already have ${deps.limits.maxUpcomingBookingsPerPilgrim} upcoming bookings. Cancel one to book another`,
        );
      }

      const capacity = capacityOf(await deps.rooms.listByPremises(premises.id));
      if (capacity === 0)
        throw errors.conflict('This place has no rooms open for booking right now');

      const nights = eachNight(input.arrivalDate, input.departureDate);
      if (!(await deps.inventory.reserve(premises.id, nights, people, capacity))) {
        throw errors.conflict(
          `There is not enough space for ${people} people on all of these nights. Try fewer people or other dates`,
        );
      }

      const aadhaar = input.aadhaarNumber;
      let record: BookingRecord;
      try {
        record = await createRecord({
          reference: '',
          passCode: '',
          premisesId: premises.id,
          pilgrimId: userId,
          source: 'ONLINE',
          leadName: user.name,
          phone: user.phone,
          email: user.email,
          adults: input.adults,
          children: input.children,
          arrivalDate: input.arrivalDate,
          departureDate: input.departureDate,
          // Only the last four digits and a keyed hash are kept, never the full number.
          aadhaarLast4: aadhaar?.slice(-4),
          aadhaarHash: aadhaar
            ? createHmac('sha256', deps.idHashSecret).update(`aadhaar:${aadhaar}`).digest('hex')
            : undefined,
        });
      } catch (error) {
        await deps.inventory.release(premises.id, nights, people);
        throw error;
      }

      await sendConfirmation(record, premises);
      return toBooking(record, true);
    },

    async listMine(userId: string): Promise<Booking[]> {
      return (await deps.bookings.listByPilgrim(userId)).map((record) => toBooking(record, true));
    },

    async getMine(userId: string, id: string): Promise<Booking> {
      const record = await deps.bookings.findById(id);
      if (!record || record.pilgrimId !== userId) throw errors.notFound('Booking');
      return toBooking(record, true);
    },

    /** Cancels a booking that has not been checked in. Pass `ownerId` to restrict it to the owner. */
    async cancel(id: string, ownerId?: string): Promise<Booking> {
      const record = await requireBooking(id);
      if (ownerId !== undefined && record.pilgrimId !== ownerId) throw errors.notFound('Booking');

      const updated = await deps.bookings.transition(id, ['CONFIRMED'], {
        status: 'CANCELLED',
        cancelledAt: now(),
      });
      if (!updated) throw errors.conflict('This booking can no longer be cancelled');

      const current = today();
      await releaseNights(
        updated,
        eachNight(updated.arrivalDate, updated.departureDate).filter((date) => date >= current),
      );
      return toBooking(updated, ownerId !== undefined);
    },

    /** The pass page: needs the reference and the secret code from the email. */
    async getPass(reference: string, code: string): Promise<PassResponse> {
      const record = await deps.bookings.findByReference(reference.trim().toUpperCase());
      const given = Buffer.from(code.trim().toUpperCase());
      const expected = Buffer.from(record?.passCode ?? '');
      if (!record || given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw errors.notFound('Pass');
      }
      const premises = await deps.premises.findById(record.premisesId);
      if (!premises) throw errors.notFound('Pass');

      const {
        phone: _phone,
        email: _email,
        aadhaarLast4: _last4,
        ...booking
      } = toBooking(record, false);
      return {
        booking,
        premises: {
          name: premises.name,
          address: premises.address,
          contactPhone: premises.contactPhone,
        },
      };
    },

    async search(filter: BookingFilter): Promise<Booking[]> {
      return (await deps.bookings.search(filter)).map((record) => toBooking(record, false));
    },

    /** Finds a booking from a scanned code ("SS-ABC234.PASSCODE") or a typed reference. */
    async lookup(code: string): Promise<Booking> {
      const reference = code.trim().toUpperCase().split(/[.\s]/)[0] ?? '';
      const record = reference ? await deps.bookings.findByReference(reference) : null;
      if (!record) throw errors.notFound('Booking');
      return toBooking(record, false);
    },

    async checkIn(id: string, roomIds: string[]): Promise<Booking> {
      const record = await requireBooking(id);
      if (record.status !== 'CONFIRMED')
        throw errors.conflict('Only a confirmed booking can be checked in');
      if (record.arrivalDate > today()) {
        throw errors.badRequest('Guests can be checked in from their arrival date');
      }
      const rooms = await usableRooms(record.premisesId, [...new Set(roomIds)]);

      if (
        !(await deps.rooms.claim(
          record.premisesId,
          rooms.map((room) => room.id),
          id,
        ))
      ) {
        throw errors.conflict('One of these rooms is already occupied');
      }
      const updated = await deps.bookings.transition(id, ['CONFIRMED'], {
        status: 'CHECKED_IN',
        roomIds: rooms.map((room) => room.id),
        roomNumbers: rooms.map((room) => room.number),
        checkedInAt: now(),
      });
      if (!updated) {
        await deps.rooms.releaseByBooking(id);
        throw errors.conflict('This booking was changed by someone else. Please refresh');
      }
      return toBooking(updated, false);
    },

    async checkOut(id: string): Promise<Booking> {
      const updated = await deps.bookings.transition(id, ['CHECKED_IN'], {
        status: 'CHECKED_OUT',
        checkedOutAt: now(),
      });
      if (!updated) {
        await requireBooking(id);
        throw errors.conflict('Only guests who are checked in can be checked out');
      }
      await deps.rooms.releaseByBooking(id);
      // Leaving early frees the nights that have not started yet.
      const current = today();
      await releaseNights(
        updated,
        eachNight(updated.arrivalDate, updated.departureDate).filter((date) => date > current),
      );
      return toBooking(updated, false);
    },

    async markNoShow(id: string): Promise<Booking> {
      const updated = await deps.bookings.transition(id, ['CONFIRMED'], { status: 'NO_SHOW' });
      if (!updated) {
        await requireBooking(id);
        throw errors.conflict('Only a confirmed booking can be marked as a no-show');
      }
      const current = today();
      await releaseNights(
        updated,
        eachNight(updated.arrivalDate, updated.departureDate).filter((date) => date >= current),
      );
      return toBooking(updated, false);
    },

    /** A guest who arrives without a booking: booked for tonight and placed in rooms at once. */
    async walkIn(input: WalkInValues): Promise<Booking> {
      const premises = await activePremises(input.premisesId);
      const rooms = await usableRooms(premises.id, [...new Set(input.roomIds)]);
      const people = input.adults + input.children;
      const arrival = today();
      const departure = addDays(arrival, input.nights);
      const nights = eachNight(arrival, departure);

      const capacity = capacityOf(await deps.rooms.listByPremises(premises.id));
      if (!(await deps.inventory.reserve(premises.id, nights, people, capacity))) {
        throw errors.conflict('There is not enough space for this group on all of these nights');
      }

      let record: BookingRecord | undefined;
      try {
        record = await createRecord({
          reference: '',
          passCode: '',
          premisesId: premises.id,
          source: 'WALK_IN',
          leadName: input.name,
          phone: input.phone,
          adults: input.adults,
          children: input.children,
          arrivalDate: arrival,
          departureDate: departure,
        });
        if (
          !(await deps.rooms.claim(
            premises.id,
            rooms.map((room) => room.id),
            record.id,
          ))
        ) {
          throw errors.conflict('One of these rooms is already occupied');
        }
        const checkedIn = await deps.bookings.transition(record.id, ['CONFIRMED'], {
          status: 'CHECKED_IN',
          roomIds: rooms.map((room) => room.id),
          roomNumbers: rooms.map((room) => room.number),
          checkedInAt: now(),
        });
        if (!checkedIn) throw errors.conflict('Could not place the guests. Please try again');
        return toBooking(checkedIn, false);
      } catch (error) {
        // Undo whatever was done so no space or room stays blocked by a failed walk-in.
        await deps.inventory.release(premises.id, nights, people);
        if (record) {
          await deps.rooms.releaseByBooking(record.id);
          await deps.bookings.transition(record.id, ['CONFIRMED', 'CHECKED_IN'], {
            status: 'CANCELLED',
            cancelledAt: now(),
          });
        }
        throw error;
      }
    },
  };
}

export type BookingService = ReturnType<typeof createBookingService>;

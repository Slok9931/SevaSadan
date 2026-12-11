import { beforeEach, describe, expect, it } from 'vitest';
import { eachNight } from '@sevasadan/shared';
import { buildTestApp } from '../../../test/helpers';

// The test clock is 10 December 2026, 11:30 in India.
const TODAY = '2026-12-10';
const stay = (premisesId: string, extra = {}) => ({
  premisesId,
  arrivalDate: '2026-12-12',
  departureDate: '2026-12-14',
  adults: 2,
  children: 0,
  ...extra,
});

let ctx: ReturnType<typeof buildTestApp>;
let premisesId: string;
let rooms: { id: string; number: string }[];
let pilgrimId: string;

beforeEach(async () => {
  ctx = buildTestApp();
  const seeded = await ctx.seedPremises([
    { number: '101', capacity: 4 },
    { number: '102', capacity: 4 },
  ]);
  premisesId = seeded.premises.id;
  rooms = seeded.rooms;
  pilgrimId = (await ctx.pilgrim()).user.id;
});

describe('creating a booking', () => {
  it('confirms instantly, counts the people on every night, and emails the pass', async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);

    expect(booking).toMatchObject({ status: 'CONFIRMED', people: 2, nights: 2, source: 'ONLINE' });
    expect(booking.reference).toBe('SS-TEST01');
    expect(booking.passCode).toBeTruthy();
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-12`)).toBe(2);
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-13`)).toBe(2);
    expect(ctx.inventory.counts.has(`${premisesId}|2026-12-14`)).toBe(false);

    expect(ctx.emailSender.sent).toHaveLength(1);
    expect(ctx.emailSender.sent[0]!.text).toContain(
      'https://sevasadan.test/pass/SS-TEST01?code=' + booking.passCode,
    );
  });

  it('stores only the last four Aadhaar digits and a hash', async () => {
    const aadhaar = '234567890124';
    // 234567890124 does not need a valid checksum here: the service trusts the validated input.
    const booking = await ctx.bookings.create(
      pilgrimId,
      stay(premisesId, { aadhaarNumber: aadhaar }) as never,
    );
    expect(booking.aadhaarLast4).toBe('0124');
    const stored = [...ctx.bookingRepository.items.values()][0]!;
    expect(stored.aadhaarHash).toHaveLength(64);
    expect(JSON.stringify(stored)).not.toContain(aadhaar);
  });

  it('rejects past dates, over-long stays, and bookings too far ahead', async () => {
    const book = (extra: object) =>
      ctx.bookings.create(pilgrimId, stay(premisesId, extra) as never);
    await expect(
      book({ arrivalDate: '2026-12-09', departureDate: '2026-12-11' }),
    ).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      book({ arrivalDate: '2026-12-12', departureDate: '2026-12-25' }),
    ).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      book({ arrivalDate: '2027-06-01', departureDate: '2027-06-02' }),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it('allows a booking that starts today', async () => {
    const booking = await ctx.bookings.create(
      pilgrimId,
      stay(premisesId, { arrivalDate: TODAY, departureDate: '2026-12-11' }) as never,
    );
    expect(booking.arrivalDate).toBe(TODAY);
  });

  it('refuses when the place is full and lists exactly what is free', async () => {
    await ctx.bookings.create(pilgrimId, stay(premisesId, { adults: 6 }) as never);
    const availability = await ctx.bookings.availability(premisesId, '2026-12-12', '2026-12-14');
    expect(availability).toMatchObject({ capacity: 8, maxPeople: 2 });

    await expect(
      ctx.bookings.create(pilgrimId, stay(premisesId, { adults: 3 }) as never),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      ctx.bookings.create(pilgrimId, stay(premisesId, { adults: 2 }) as never),
    ).resolves.toBeTruthy();
  });

  it('does not count rooms that are out of service', async () => {
    await ctx.roomRepository.update(premisesId, rooms[1]!.id, {
      number: '102',
      type: 'ROOM',
      capacity: 4,
      status: 'OUT_OF_SERVICE',
    });
    const availability = await ctx.bookings.availability(premisesId, '2026-12-12', '2026-12-13');
    expect(availability.capacity).toBe(4);
  });

  it('limits upcoming bookings per pilgrim', async () => {
    for (const day of ['12', '14', '16']) {
      await ctx.bookings.create(
        pilgrimId,
        stay(premisesId, {
          arrivalDate: `2026-12-${day}`,
          departureDate: `2026-12-${Number(day) + 1}`,
        }) as never,
      );
    }
    await expect(
      ctx.bookings.create(
        pilgrimId,
        stay(premisesId, { arrivalDate: '2026-12-20', departureDate: '2026-12-21' }) as never,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('never double-allocates when many people book the last space at the same moment', async () => {
    const pilgrims = await Promise.all(
      Array.from({ length: 12 }, (_, index) =>
        ctx.pilgrim(`p${index}@example.com`, `Pilgrim ${index}`),
      ),
    );
    const results = await Promise.allSettled(
      pilgrims.map(({ user }) =>
        ctx.bookings.create(user.id, stay(premisesId, { adults: 2 }) as never),
      ),
    );

    // Capacity is 8 people, so exactly four groups of two fit.
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(4);
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-12`)).toBe(8);
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-13`)).toBe(8);
  });

  it('leaves no space blocked when a booking fails part way', async () => {
    // Night one has room for 8, night two is nearly full, so a group of 6 fits on night one only.
    await ctx.inventory.reserve(premisesId, ['2026-12-13'], 6, 8);
    await expect(
      ctx.bookings.create(pilgrimId, stay(premisesId, { adults: 6 }) as never),
    ).rejects.toMatchObject({ status: 409 });
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-12`) ?? 0).toBe(0);
  });
});

describe('cancelling', () => {
  it('frees every night and refuses a second cancel', async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    const cancelled = await ctx.bookings.cancel(booking.id, pilgrimId);
    expect(cancelled.status).toBe('CANCELLED');
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-12`)).toBe(0);
    await expect(ctx.bookings.cancel(booking.id, pilgrimId)).rejects.toMatchObject({ status: 409 });
  });

  it("will not let one pilgrim cancel another's booking", async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    const other = await ctx.pilgrim('other@example.com', 'Other');
    await expect(ctx.bookings.cancel(booking.id, other.user.id)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('the pass', () => {
  it('needs the secret code and hides contact details', async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    const pass = await ctx.bookings.getPass(
      booking.reference.toLowerCase(),
      booking.passCode!.toLowerCase(),
    );
    expect(pass.booking.reference).toBe(booking.reference);
    expect(pass.premises.name.en).toBe('Main Guest House');
    expect(pass.booking).not.toHaveProperty('phone');
    expect(pass.booking).not.toHaveProperty('email');

    await expect(ctx.bookings.getPass(booking.reference, 'WRONGCODE1')).rejects.toMatchObject({
      status: 404,
    });
    await expect(ctx.bookings.getPass('SS-NOPE99', booking.passCode!)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('check-in and check-out', () => {
  it('places guests in rooms, blocks double use, and releases on check-out', async () => {
    const first = await ctx.bookings.create(
      pilgrimId,
      stay(premisesId, { arrivalDate: TODAY, departureDate: '2026-12-12' }) as never,
    );
    const second = await ctx.bookings.create(
      (await ctx.pilgrim('b@example.com', 'B')).user.id,
      stay(premisesId, { arrivalDate: TODAY, departureDate: '2026-12-12' }) as never,
    );

    const checkedIn = await ctx.bookings.checkIn(first.id, [rooms[0]!.id]);
    expect(checkedIn).toMatchObject({ status: 'CHECKED_IN', roomNumbers: ['101'] });

    await expect(ctx.bookings.checkIn(second.id, [rooms[0]!.id])).rejects.toMatchObject({
      status: 409,
    });
    await expect(ctx.bookings.checkIn(first.id, [rooms[1]!.id])).rejects.toMatchObject({
      status: 409,
    });

    await ctx.bookings.checkOut(first.id);
    expect(
      (await ctx.roomRepository.listByPremises(premisesId))[0]!.occupiedByBookingId,
    ).toBeUndefined();
    await expect(ctx.bookings.checkIn(second.id, [rooms[0]!.id])).resolves.toMatchObject({
      status: 'CHECKED_IN',
    });
  });

  it('will not check in before the arrival date or into an unknown room', async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    await expect(ctx.bookings.checkIn(booking.id, [rooms[0]!.id])).rejects.toMatchObject({
      status: 400,
    });

    const today = await ctx.bookings.create(
      (await ctx.pilgrim('c@example.com', 'C')).user.id,
      stay(premisesId, { arrivalDate: TODAY, departureDate: '2026-12-11' }) as never,
    );
    await expect(ctx.bookings.checkIn(today.id, ['b'.repeat(24)])).rejects.toMatchObject({
      status: 400,
    });
  });

  it('frees the unused nights when guests leave early', async () => {
    const booking = await ctx.bookings.create(
      pilgrimId,
      stay(premisesId, { arrivalDate: TODAY, departureDate: '2026-12-14' }) as never,
    );
    await ctx.bookings.checkIn(booking.id, [rooms[0]!.id]);
    await ctx.bookings.checkOut(booking.id);

    const counts = Object.fromEntries(
      eachNight(TODAY, '2026-12-14').map((date) => [
        date,
        ctx.inventory.counts.get(`${premisesId}|${date}`),
      ]),
    );
    // Tonight was used; the nights after today are free again.
    expect(counts).toEqual({ '2026-12-10': 2, '2026-12-11': 0, '2026-12-12': 0, '2026-12-13': 0 });
  });

  it('only checks out guests who are checked in', async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    await expect(ctx.bookings.checkOut(booking.id)).rejects.toMatchObject({ status: 409 });
  });
});

describe('walk-ins', () => {
  it('books tonight and places the guests in one step', async () => {
    const booking = await ctx.bookings.walkIn({
      premisesId,
      name: 'Sita Devi',
      phone: '+919812345678',
      adults: 3,
      children: 1,
      nights: 2,
      roomIds: [rooms[0]!.id],
    });
    expect(booking).toMatchObject({
      source: 'WALK_IN',
      status: 'CHECKED_IN',
      people: 4,
      arrivalDate: TODAY,
      departureDate: '2026-12-12',
      roomNumbers: ['101'],
    });
    expect(ctx.inventory.counts.get(`${premisesId}|${TODAY}`)).toBe(4);
  });

  it('rolls everything back when a room is already taken', async () => {
    const walkIn = (roomId: string) =>
      ctx.bookings.walkIn({
        premisesId,
        name: 'Guest',
        phone: '+919812345678',
        adults: 1,
        children: 0,
        nights: 1,
        roomIds: [roomId],
      });
    await walkIn(rooms[0]!.id);
    await expect(walkIn(rooms[0]!.id)).rejects.toMatchObject({ status: 409 });

    expect(ctx.inventory.counts.get(`${premisesId}|${TODAY}`)).toBe(1);
    const statuses = [...ctx.bookingRepository.items.values()].map((item) => item.status).sort();
    expect(statuses).toEqual(['CANCELLED', 'CHECKED_IN']);
  });
});

describe('searching', () => {
  it('finds a booking by reference, phone ending, or name, and looks up a scanned code', async () => {
    const booking = await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    const find = (q: string) => ctx.bookings.search({ q, limit: 10 });

    expect(await find('ss-test')).toHaveLength(1);
    expect(await find('3210')).toHaveLength(1);
    expect(await find('ramesh')).toHaveLength(1);
    expect(await find('nobody')).toHaveLength(0);

    expect((await ctx.bookings.lookup(`${booking.reference}.${booking.passCode}`)).id).toBe(
      booking.id,
    );
    expect((await ctx.bookings.lookup(` ${booking.reference.toLowerCase()} `)).id).toBe(booking.id);
    await expect(ctx.bookings.lookup('SS-NOPE99')).rejects.toMatchObject({ status: 404 });
  });

  it('never exposes the pass code to reception', async () => {
    await ctx.bookings.create(pilgrimId, stay(premisesId) as never);
    const [found] = await ctx.bookings.search({ limit: 10 });
    expect(found).not.toHaveProperty('passCode');
  });
});

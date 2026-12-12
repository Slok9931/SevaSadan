import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { bookingSchema, passResponseSchema } from '@sevasadan/shared';
import { buildTestApp } from './helpers';

let ctx: ReturnType<typeof buildTestApp>;
let premisesId: string;
let roomId: string;

const body = (extra = {}) => ({
  premisesId,
  arrivalDate: '2026-12-10',
  departureDate: '2026-12-12',
  adults: 2,
  ...extra,
});

beforeEach(async () => {
  ctx = buildTestApp();
  const seeded = await ctx.seedPremises([{ number: '101', capacity: 4 }]);
  premisesId = seeded.premises.id;
  roomId = seeded.rooms[0]!.id;
});

describe('public endpoints', () => {
  it('shows availability without signing in', async () => {
    const response = await request(ctx.app)
      .get('/api/v1/availability')
      .query({ premisesId, arrivalDate: '2026-12-12', departureDate: '2026-12-14' })
      .expect(200);
    expect(response.body.data).toMatchObject({ capacity: 4, maxPeople: 4 });
    expect(response.body.data.nights).toHaveLength(2);
  });

  it('rejects a malformed availability request', async () => {
    await request(ctx.app).get('/api/v1/availability').query({ premisesId: 'x' }).expect(422);
  });

  it('shows the pass only with the right code', async () => {
    const { header } = await ctx.pilgrim();
    const created = await request(ctx.app)
      .post('/api/v1/bookings')
      .set('Authorization', header)
      .send(body())
      .expect(201);
    const { reference, passCode } = created.body.data;

    const pass = await request(ctx.app)
      .get(`/api/v1/passes/${reference}`)
      .query({ code: passCode })
      .expect(200);
    expect(passResponseSchema.parse(pass.body).data.premises.name.hi).toBe('मुख्य अतिथि गृह');
    await request(ctx.app)
      .get(`/api/v1/passes/${reference}`)
      .query({ code: 'WRONGCODE1' })
      .expect(404);
    await request(ctx.app).get(`/api/v1/passes/${reference}`).expect(422);
  });
});

describe('a pilgrim booking', () => {
  it('needs sign-in', async () => {
    await request(ctx.app).post('/api/v1/bookings').send(body()).expect(401);
    await request(ctx.app).get('/api/v1/bookings/mine').expect(401);
  });

  it('creates, lists and cancels their own booking', async () => {
    const { header } = await ctx.pilgrim();
    const created = await request(ctx.app)
      .post('/api/v1/bookings')
      .set('Authorization', header)
      .send(body())
      .expect(201);
    expect(bookingSchema.parse(created.body.data).status).toBe('CONFIRMED');

    const mine = await request(ctx.app)
      .get('/api/v1/bookings/mine')
      .set('Authorization', header)
      .expect(200);
    expect(mine.body.data).toHaveLength(1);

    const cancelled = await request(ctx.app)
      .post(`/api/v1/bookings/${created.body.data.id}/cancel`)
      .set('Authorization', header)
      .expect(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
  });

  it("hides another pilgrim's booking", async () => {
    const owner = await ctx.pilgrim();
    const other = await ctx.pilgrim('other@example.com', 'Other');
    const created = await request(ctx.app)
      .post('/api/v1/bookings')
      .set('Authorization', owner.header)
      .send(body())
      .expect(201);
    const url = `/api/v1/bookings/${created.body.data.id}`;
    await request(ctx.app).get(url).set('Authorization', other.header).expect(404);
    await request(ctx.app).post(`${url}/cancel`).set('Authorization', other.header).expect(404);
  });

  it('validates the request', async () => {
    const { header } = await ctx.pilgrim();
    const response = await request(ctx.app)
      .post('/api/v1/bookings')
      .set('Authorization', header)
      .send(body({ departureDate: '2026-12-10', adults: 0 }));
    expect(response.status).toBe(422);
  });
});

describe('the reception desk', () => {
  it('lets reception search, check in and check out, but not cancel or see the pass code', async () => {
    const { header } = await ctx.pilgrim();
    const created = await request(ctx.app)
      .post('/api/v1/bookings')
      .set('Authorization', header)
      .send(body())
      .expect(201);
    const id = created.body.data.id as string;
    const desk = await ctx.staff('RECEPTIONIST');

    const list = await request(ctx.app)
      .get('/api/v1/admin/bookings')
      .query({ arrivalDate: '2026-12-10', status: 'CONFIRMED' })
      .set('Authorization', desk)
      .expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).not.toHaveProperty('passCode');

    const found = await request(ctx.app)
      .get('/api/v1/admin/bookings/lookup')
      .query({ code: `${created.body.data.reference}.${created.body.data.passCode}` })
      .set('Authorization', desk)
      .expect(200);
    expect(found.body.data.id).toBe(id);

    const checkedIn = await request(ctx.app)
      .post(`/api/v1/admin/bookings/${id}/check-in`)
      .set('Authorization', desk)
      .send({ roomIds: [roomId] })
      .expect(200);
    expect(checkedIn.body.data).toMatchObject({ status: 'CHECKED_IN', roomNumbers: ['101'] });

    await request(ctx.app)
      .post(`/api/v1/admin/bookings/${id}/check-out`)
      .set('Authorization', desk)
      .expect(200);
  });

  it('checks permissions on every desk action', async () => {
    const pilgrim = (await ctx.pilgrim()).header;
    const unknownId = 'a'.repeat(24);
    const actions = [
      ['get', '/api/v1/admin/bookings'],
      ['get', '/api/v1/admin/bookings/lookup?code=SS-AAAAAA'],
      ['post', `/api/v1/admin/bookings/${unknownId}/check-in`],
      ['post', `/api/v1/admin/bookings/${unknownId}/check-out`],
      ['post', `/api/v1/admin/bookings/${unknownId}/cancel`],
      ['post', `/api/v1/admin/bookings/${unknownId}/no-show`],
    ] as const;

    for (const [method, url] of actions) {
      await request(ctx.app)[method](url).expect(401);
      await request(ctx.app)[method](url).set('Authorization', pilgrim).expect(403);
    }

    // With the right role the request gets past the permission check and fails only because
    // the booking does not exist.
    const desk = await ctx.staff('RECEPTIONIST');
    await request(ctx.app)
      .post(`/api/v1/admin/bookings/${unknownId}/cancel`)
      .set('Authorization', desk)
      .expect(404);
  });

  it('registers a walk-in guest in one step', async () => {
    const desk = await ctx.staff('RECEPTIONIST');
    const response = await request(ctx.app)
      .post('/api/v1/admin/bookings/walk-in')
      .set('Authorization', desk)
      .send({
        premisesId,
        name: 'Sita Devi',
        phone: '98123 45678',
        adults: 2,
        nights: 1,
        roomIds: [roomId],
      })
      .expect(201);
    expect(response.body.data).toMatchObject({ status: 'CHECKED_IN', phone: '+919812345678' });
    await request(ctx.app)
      .post('/api/v1/admin/bookings/walk-in')
      .set('Authorization', await ctx.bearer('PILGRIM'))
      .send({})
      .expect(403);
  });
});

describe('the desk summary', () => {
  it('counts arrivals, guests in house and the coming nights', async () => {
    const { user } = await ctx.pilgrim();
    const book = (adults: number) =>
      ctx.bookings.create(user.id, {
        premisesId,
        arrivalDate: '2026-12-10',
        departureDate: '2026-12-12',
        adults,
        children: 0,
      } as never);
    const arriving = await book(1);
    const staying = await book(2);
    await ctx.bookings.checkIn(staying.id, [roomId]);
    const desk = await ctx.staff('RECEPTIONIST');

    const response = await request(ctx.app)
      .get('/api/v1/admin/summary')
      .query({ premisesId })
      .set('Authorization', desk)
      .expect(200);
    expect(response.body.data).toMatchObject({
      capacity: 4,
      arrivingToday: { bookings: 1, people: 1 },
      inHouse: { bookings: 1, people: 2 },
    });
    expect(response.body.data.nights).toHaveLength(7);
    expect(response.body.data.nights[0]).toEqual({ date: '2026-12-10', booked: 3, remaining: 1 });
    expect(response.body.data.nights[2]).toEqual({ date: '2026-12-12', booked: 0, remaining: 4 });
    expect(arriving.status).toBe('CONFIRMED');

    await request(ctx.app).get('/api/v1/admin/summary').query({ premisesId }).expect(401);
    await request(ctx.app)
      .get('/api/v1/admin/summary')
      .query({ premisesId: 'a'.repeat(24) })
      .set('Authorization', desk)
      .expect(404);
  });
});

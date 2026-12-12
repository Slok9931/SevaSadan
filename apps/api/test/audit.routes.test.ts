import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildTestApp } from './helpers';

describe('the audit log', () => {
  it('records who did what for premises, rooms, desk actions and exports', async () => {
    const ctx = buildTestApp();
    // A real staff account, so the entry can show their name.
    const header = await ctx.staffUser('TRUST_ADMIN', 'Trustee Ji');
    const api = (method: 'post' | 'put' | 'get', url: string) =>
      request(ctx.app)[method](url).set('Authorization', header);

    const premises = (
      await api('post', '/api/v1/admin/premises').send({
        name: { en: 'Guest House', hi: 'अतिथि गृह' },
        address: { en: 'Temple Road', hi: 'मंदिर मार्ग' },
      })
    ).body.data;
    const room = (
      await api('post', `/api/v1/admin/premises/${premises.id}/rooms`).send({
        number: '101',
        type: 'ROOM',
        capacity: 4,
      })
    ).body.data;
    await api('put', `/api/v1/admin/premises/${premises.id}/rooms/${room.id}`).send({
      number: '101',
      type: 'ROOM',
      capacity: 6,
    });
    await request(ctx.app)
      .delete(`/api/v1/admin/premises/${premises.id}/rooms/${room.id}`)
      .set('Authorization', header)
      .expect(204);
    await api('get', '/api/v1/admin/donations/export.csv').expect(200);

    const log = await api('get', '/api/v1/admin/audit').expect(200);
    expect(log.body.data.map((entry: { action: string }) => entry.action)).toEqual([
      'donations.export',
      'room.delete',
      'room.update',
      'room.create',
      'premises.create',
    ]);
    expect(log.body.data[4]).toMatchObject({
      actorName: 'Trustee Ji',
      actorRole: 'TRUST_ADMIN',
      summary: 'Added premises "Guest House"',
    });
  });

  it('records desk actions with the booking reference', async () => {
    const ctx = buildTestApp();
    const seeded = await ctx.seedPremises([{ number: '101', capacity: 4 }]);
    const desk = await ctx.staff('RECEPTIONIST');
    await request(ctx.app)
      .post('/api/v1/admin/bookings/walk-in')
      .set('Authorization', desk)
      .send({
        premisesId: seeded.premises.id,
        name: 'Sita Devi',
        phone: '9812345678',
        adults: 2,
        nights: 1,
        roomIds: [seeded.rooms[0]!.id],
      })
      .expect(201);
    expect(ctx.auditRepository.entries[0]).toMatchObject({
      action: 'booking.walk-in',
      actorRole: 'RECEPTIONIST',
    });
    expect(ctx.auditRepository.entries[0]!.summary).toContain('SS-TEST01');
  });

  it('can be read only by roles with the audit permission', async () => {
    const ctx = buildTestApp();
    await request(ctx.app).get('/api/v1/admin/audit').expect(401);
    await request(ctx.app)
      .get('/api/v1/admin/audit')
      .set('Authorization', await ctx.staff('RECEPTIONIST'))
      .expect(403);
    await request(ctx.app)
      .get('/api/v1/admin/audit')
      .set('Authorization', await ctx.staff('SUPER_ADMIN'))
      .expect(200);
  });

  it('never makes the real action fail when writing the entry fails', async () => {
    const ctx = buildTestApp();
    ctx.auditRepository.add = async () => {
      throw new Error('database down');
    };
    await request(ctx.app)
      .post('/api/v1/admin/premises')
      .set('Authorization', await ctx.staff('TRUST_ADMIN'))
      .send({ name: { en: 'A', hi: 'अ' }, address: { en: 'B', hi: 'ब' } })
      .expect(201);
  });
});

describe('desk actions all leave a trace', () => {
  it('records check-in, check-out, cancel and no-show', async () => {
    const ctx = buildTestApp();
    const seeded = await ctx.seedPremises([{ number: '101', capacity: 8 }]);
    const { user } = await ctx.pilgrim();
    const book = (arrival: string, departure: string) =>
      ctx.bookings.create(user.id, {
        premisesId: seeded.premises.id,
        arrivalDate: arrival,
        departureDate: departure,
        adults: 1,
        children: 0,
      } as never);
    const first = await book('2026-12-10', '2026-12-12');
    const second = await book('2026-12-20', '2026-12-21');
    const third = await book('2026-12-22', '2026-12-23');
    const desk = await ctx.staff('TRUST_ADMIN');
    const post = (url: string, body = {}) =>
      request(ctx.app).post(url).set('Authorization', desk).send(body).expect(200);

    await post(`/api/v1/admin/bookings/${first.id}/check-in`, { roomIds: [seeded.rooms[0]!.id] });
    await post(`/api/v1/admin/bookings/${first.id}/check-out`);
    await post(`/api/v1/admin/bookings/${second.id}/cancel`);
    await post(`/api/v1/admin/bookings/${third.id}/no-show`);

    expect(ctx.auditRepository.entries.map((entry) => entry.action)).toEqual([
      'booking.no-show',
      'booking.cancel',
      'booking.check-out',
      'booking.check-in',
    ]);
  });
});

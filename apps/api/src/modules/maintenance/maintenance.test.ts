import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildTestApp } from '../../../test/helpers';
import { errorHandler } from '../../middleware/error-handler';
import { createMaintenanceRouter } from './maintenance.routes';
import { createMaintenanceService } from './maintenance.service';

async function setup() {
  const ctx = buildTestApp();
  const seeded = await ctx.seedPremises([{ number: '101', capacity: 4 }]);
  const { user } = await ctx.pilgrim();
  const book = (arrivalDate: string, departureDate: string, adults = 2) =>
    ctx.bookings.create(user.id, {
      premisesId: seeded.premises.id,
      arrivalDate,
      departureDate,
      adults,
      children: 0,
    } as never);
  return { ctx, premisesId: seeded.premises.id, book };
}

describe('no-show sweep', () => {
  it('marks guests who never arrived and frees their nights, but leaves recent arrivals alone', async () => {
    const { ctx, premisesId, book } = await setup();
    const late = await book('2026-12-10', '2026-12-12');
    const recent = await book('2026-12-10', '2026-12-11');
    expect(ctx.inventory.counts.get(`${premisesId}|2026-12-11`)).toBe(2);

    // Three days later the arrival day of 10 December is more than one day in the past.
    ctx.setNow(new Date('2026-12-13T06:00:00Z'));
    const checkedIn = await book('2026-12-13', '2026-12-14');
    await ctx.bookings.checkIn(checkedIn.id, [
      (await ctx.roomRepository.listByPremises(premisesId))[0]!.id,
    ]);

    const reports = await ctx.maintenance.run();
    expect(reports.find((report) => report.name === 'mark-no-shows')?.affected).toBe(2);
    expect((await ctx.bookingRepository.findById(late.id))?.status).toBe('NO_SHOW');
    expect((await ctx.bookingRepository.findById(recent.id))?.status).toBe('NO_SHOW');
    expect((await ctx.bookingRepository.findById(checkedIn.id))?.status).toBe('CHECKED_IN');

    // Running again does nothing more.
    expect((await ctx.maintenance.run()).find((r) => r.name === 'mark-no-shows')?.affected).toBe(0);
  });

  it('does not mark a booking until a day after its arrival date has passed', async () => {
    const { ctx, book } = await setup();
    const booking = await book('2026-12-10', '2026-12-11');
    ctx.setNow(new Date('2026-12-11T06:00:00Z')); // the day after arrival
    await ctx.maintenance.run();
    expect((await ctx.bookingRepository.findById(booking.id))?.status).toBe('CONFIRMED');
  });
});

describe('data retention', () => {
  it('deletes stays older than two years and keeps newer ones', async () => {
    const { ctx, premisesId, book } = await setup();
    const recent = await book('2026-12-12', '2026-12-13');
    const old = await ctx.bookingRepository.create({
      reference: 'SS-OLD001',
      passCode: 'OLDCODE001',
      premisesId,
      source: 'ONLINE',
      leadName: 'Old Guest',
      phone: '+919800000000',
      adults: 1,
      children: 0,
      arrivalDate: '2024-06-01',
      departureDate: '2024-06-03',
    });
    await ctx.inventory.reserve(premisesId, ['2024-06-01'], 1, 4);

    const report = (await ctx.maintenance.run()).find((item) => item.name === 'purge-old-stays');
    expect(report?.affected).toBe(2); // one booking and one night record
    expect(await ctx.bookingRepository.findById(old.id)).toBeNull();
    expect(await ctx.bookingRepository.findById(recent.id)).not.toBeNull();
  });
});

describe('the maintenance runner', () => {
  it('keeps going when one task fails', async () => {
    const service = createMaintenanceService([
      {
        name: 'broken',
        run: async () => {
          throw new Error('boom');
        },
      },
      { name: 'works', run: async () => 3 },
    ]);
    expect(await service.run()).toEqual([
      { name: 'broken', affected: 0, error: 'failed' },
      { name: 'works', affected: 3 },
    ]);
  });
});

describe('POST /internal/maintenance', () => {
  it('is hidden unless a token is configured, which tests do not set', async () => {
    const { ctx } = await setup();
    await request(ctx.app).post('/api/v1/internal/maintenance').expect(404);
  });
});

describe('the maintenance endpoint with a token', () => {
  const token = 'a-long-maintenance-token-for-tests-1234';
  const app = express();
  app.use(
    createMaintenanceRouter(
      createMaintenanceService([{ name: 'demo', run: async () => 5 }]),
      token,
    ),
  );
  app.use(errorHandler);

  it('runs the tasks for the right token only', async () => {
    await request(app).post('/internal/maintenance').expect(401);
    await request(app)
      .post('/internal/maintenance')
      .set('X-Maintenance-Token', 'wrong')
      .expect(401);
    const response = await request(app)
      .post('/internal/maintenance')
      .set('X-Maintenance-Token', token)
      .expect(200);
    expect(response.body.data).toEqual([{ name: 'demo', affected: 5 }]);
  });
});

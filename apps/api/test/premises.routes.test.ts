import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from './helpers';

const premises = {
  name: { en: 'Main Guest House', hi: 'मुख्य अतिथि गृह' },
  address: { en: 'Temple Road', hi: 'मंदिर मार्ग' },
  contactPhone: '9876543210',
};
const room = { number: '101', type: 'ROOM', capacity: 4, floor: 1 };

let ctx: ReturnType<typeof buildTestApp>;
beforeEach(() => {
  ctx = buildTestApp();
});

async function createPremises(role: 'TRUST_ADMIN' | 'SUPER_ADMIN' = 'TRUST_ADMIN') {
  const response = await request(ctx.app)
    .post('/api/v1/admin/premises')
    .set('Authorization', await ctx.bearer(role))
    .send(premises)
    .expect(201);
  return response.body.data as { id: string };
}

describe('access control', () => {
  it('rejects anonymous and under-privileged callers', async () => {
    await request(ctx.app).get('/api/v1/admin/premises').expect(401);
    await request(ctx.app)
      .get('/api/v1/admin/premises')
      .set('Authorization', await ctx.bearer('PILGRIM'))
      .expect(403);
    await request(ctx.app)
      .post('/api/v1/admin/premises')
      .set('Authorization', await ctx.bearer('RECEPTIONIST'))
      .send(premises)
      .expect(403);
  });

  it('lets reception view rooms but not change them', async () => {
    const { id } = await createPremises();
    const reception = await ctx.bearer('RECEPTIONIST');
    await request(ctx.app)
      .get(`/api/v1/admin/premises/${id}/rooms`)
      .set('Authorization', reception)
      .expect(200);
    await request(ctx.app)
      .post(`/api/v1/admin/premises/${id}/rooms`)
      .set('Authorization', reception)
      .send(room)
      .expect(403);
  });
});

describe('premises', () => {
  it('creates a premises, normalising the phone, and shows only active ones publicly', async () => {
    const { id } = await createPremises();
    const admin = await ctx.bearer('TRUST_ADMIN');

    const publicList = await request(ctx.app).get('/api/v1/premises').expect(200);
    expect(publicList.body.data).toHaveLength(1);
    expect(publicList.body.data[0].contactPhone).toBe('+919876543210');

    await request(ctx.app)
      .put(`/api/v1/admin/premises/${id}`)
      .set('Authorization', admin)
      .send({ ...premises, isActive: false })
      .expect(200);

    expect((await request(ctx.app).get('/api/v1/premises').expect(200)).body.data).toHaveLength(0);
    await request(ctx.app).get(`/api/v1/premises/${id}`).expect(404);
    expect(
      (await request(ctx.app).get('/api/v1/admin/premises').set('Authorization', admin).expect(200))
        .body.data,
    ).toHaveLength(1);
  });

  it('validates input and returns 404 for an unknown premises', async () => {
    const admin = await ctx.bearer('TRUST_ADMIN');
    const invalid = await request(ctx.app)
      .post('/api/v1/admin/premises')
      .set('Authorization', admin)
      .send({ ...premises, name: { en: 'Only English', hi: '' } });
    expect(invalid.status).toBe(422);

    await request(ctx.app)
      .get('/api/v1/admin/premises/not-an-id')
      .set('Authorization', admin)
      .expect(422);
    await request(ctx.app)
      .get('/api/v1/admin/premises/aaaaaaaaaaaaaaaaaaaaaaaa')
      .set('Authorization', admin)
      .expect(404);
  });
});

describe('rooms', () => {
  it('creates, updates and deletes a room', async () => {
    const { id } = await createPremises();
    const admin = await ctx.bearer('TRUST_ADMIN');

    const created = await request(ctx.app)
      .post(`/api/v1/admin/premises/${id}/rooms`)
      .set('Authorization', admin)
      .send(room)
      .expect(201);
    expect(created.body.data).toMatchObject({ number: '101', capacity: 4, status: 'AVAILABLE' });
    const roomId = created.body.data.id as string;

    const updated = await request(ctx.app)
      .put(`/api/v1/admin/premises/${id}/rooms/${roomId}`)
      .set('Authorization', admin)
      .send({ ...room, capacity: 6, status: 'OUT_OF_SERVICE' })
      .expect(200);
    expect(updated.body.data).toMatchObject({ capacity: 6, status: 'OUT_OF_SERVICE' });

    await request(ctx.app)
      .delete(`/api/v1/admin/premises/${id}/rooms/${roomId}`)
      .set('Authorization', admin)
      .expect(204);
    await request(ctx.app)
      .delete(`/api/v1/admin/premises/${id}/rooms/${roomId}`)
      .set('Authorization', admin)
      .expect(404);
  });

  it('refuses a duplicate room number in the same premises', async () => {
    const { id } = await createPremises();
    const admin = await ctx.bearer('TRUST_ADMIN');
    const url = `/api/v1/admin/premises/${id}/rooms`;
    await request(ctx.app).post(url).set('Authorization', admin).send(room).expect(201);
    const duplicate = await request(ctx.app).post(url).set('Authorization', admin).send(room);
    expect(duplicate.status).toBe(409);
  });

  it('rejects an invalid room', async () => {
    const { id } = await createPremises();
    const response = await request(ctx.app)
      .post(`/api/v1/admin/premises/${id}/rooms`)
      .set('Authorization', await ctx.bearer('TRUST_ADMIN'))
      .send({ number: '', type: 'SUITE', capacity: 0 });
    expect(response.status).toBe(422);
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(3);
  });
});

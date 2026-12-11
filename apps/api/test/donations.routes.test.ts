import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  donationOrderResponseSchema,
  donationResponseSchema,
  receiptResponseSchema,
} from '@sevasadan/shared';
import { FakePaymentGateway } from './fakes';
import { buildTestApp } from './helpers';

const donor = {
  amountRupees: 501,
  donorName: 'Ramesh Kumar',
  email: 'ramesh@example.com',
  phone: '98765 43210',
};

let ctx: ReturnType<typeof buildTestApp>;
beforeEach(() => {
  ctx = buildTestApp();
});

async function donateAndPay(extra: { header?: string } = {}) {
  const req = request(ctx.app).post('/api/v1/donations/order');
  if (extra.header) req.set('Authorization', extra.header);
  const order = donationOrderResponseSchema.parse((await req.send(donor).expect(201)).body).data;
  const paid = await request(ctx.app)
    .post('/api/v1/donations/verify')
    .send({
      donationId: order.donationId,
      razorpayOrderId: order.orderId,
      razorpayPaymentId: 'pay_ROUTE1',
      razorpaySignature: FakePaymentGateway.paymentSignature(order.orderId, 'pay_ROUTE1'),
    })
    .expect(200);
  return { order, donation: donationResponseSchema.parse(paid.body).data };
}

describe('donating as a guest', () => {
  it('creates an order, verifies the payment and serves the receipt, with no sign-in', async () => {
    const { donation } = await donateAndPay();
    expect(donation).toMatchObject({
      status: 'PAID',
      receiptNumber: 'SS/2026-27/000001',
      phone: '+919876543210',
    });

    const receipt = await request(ctx.app)
      .get(`/api/v1/donations/receipts/${donation.receiptToken}`)
      .expect(200);
    expect(receiptResponseSchema.parse(receipt.body).data.donorName).toBe('Ramesh Kumar');
    await request(ctx.app)
      .get(`/api/v1/donations/receipts/${'z'.repeat(30)}`)
      .expect(404);
  });

  it('validates the donation details', async () => {
    const response = await request(ctx.app)
      .post('/api/v1/donations/order')
      .send({ amountRupees: 0, donorName: 'R', email: 'nope' });
    expect(response.status).toBe(422);
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  it('answers 503 when donations are not set up', async () => {
    const closed = buildTestApp({ donationsEnabled: false });
    await request(closed.app).post('/api/v1/donations/order').send(donor).expect(503);
  });

  it('lists a signed-in pilgrim’s own donations', async () => {
    const { header } = await ctx.pilgrim();
    await donateAndPay({ header });
    await donateAndPay(); // a guest donation must not appear
    const mine = await request(ctx.app)
      .get('/api/v1/donations/mine')
      .set('Authorization', header)
      .expect(200);
    expect(mine.body.data).toHaveLength(1);
    await request(ctx.app).get('/api/v1/donations/mine').expect(401);
  });

  it('does not let a bad token stop a guest from donating', async () => {
    await request(ctx.app)
      .post('/api/v1/donations/order')
      .set('Authorization', 'Bearer expired-or-wrong')
      .send(donor)
      .expect(201);
  });
});

describe('the webhook route', () => {
  it('reads the raw body, checks the signature and settles the payment', async () => {
    const order = donationOrderResponseSchema.parse(
      (await request(ctx.app).post('/api/v1/donations/order').send(donor).expect(201)).body,
    ).data;
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: { id: 'pay_HOOK1', order_id: order.orderId, amount: order.amountPaise },
        },
      },
    });

    await request(ctx.app)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', 'forged')
      .send(body)
      .expect(400);
    await request(ctx.app)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', 'valid-webhook-signature')
      .send(body)
      .expect(200);

    expect((await ctx.donationRepository.findById(order.donationId))?.status).toBe('PAID');
    await request(ctx.app).post('/api/v1/webhooks/razorpay').send(body).expect(400);
  });
});

describe('the trust’s donation list', () => {
  it('is limited to roles that may see all donations or export them', async () => {
    await donateAndPay();
    const admin = await ctx.staff('TRUST_ADMIN');
    const desk = await ctx.staff('RECEPTIONIST');

    await request(ctx.app).get('/api/v1/admin/donations').expect(401);
    await request(ctx.app).get('/api/v1/admin/donations').set('Authorization', desk).expect(403);
    await request(ctx.app)
      .get('/api/v1/admin/donations/export.csv')
      .set('Authorization', await ctx.bearer('PILGRIM'))
      .expect(403);

    const list = await request(ctx.app)
      .get('/api/v1/admin/donations')
      .set('Authorization', admin)
      .expect(200);
    expect(list.body.summary).toEqual({ count: 1, totalPaise: 50_100 });
    expect(list.body.data[0]).not.toHaveProperty('receiptToken');

    const csv = await request(ctx.app)
      .get('/api/v1/admin/donations/export.csv')
      .set('Authorization', admin)
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('donations.csv');
    expect(csv.text).toContain('SS/2026-27/000001');
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { FakePaymentGateway } from '../../../test/fakes';
import { buildTestApp } from '../../../test/helpers';
import { csvCell } from './donation.service';

// The test clock is 10 December 2026, so receipts belong to financial year 2026-27.
const donor = { amountRupees: 501, donorName: 'Ramesh Kumar', email: 'ramesh@example.com' };

let ctx: ReturnType<typeof buildTestApp>;
beforeEach(() => {
  ctx = buildTestApp();
});

const verifyInput = (order: { donationId: string; orderId: string }, paymentId = 'pay_TEST1') => ({
  donationId: order.donationId,
  razorpayOrderId: order.orderId,
  razorpayPaymentId: paymentId,
  razorpaySignature: FakePaymentGateway.paymentSignature(order.orderId, paymentId),
});

const webhookBody = (order: { orderId: string }, paymentId = 'pay_TEST1', amount = 50_100) =>
  Buffer.from(
    JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: order.orderId, amount } } },
    }),
  );

describe('starting a donation', () => {
  it('creates a razorpay order for the amount in paise and remembers it', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    expect(order).toMatchObject({ amountPaise: 50_100, currency: 'INR', keyId: 'rzp_test_key' });
    expect(order.reference).toMatch(/^DN-[A-Z0-9]{6}$/);
    const stored = await ctx.donationRepository.findById(order.donationId);
    expect(stored).toMatchObject({
      status: 'CREATED',
      orderId: order.orderId,
      amountPaise: 50_100,
    });
  });

  it('refuses amounts below the minimum', async () => {
    await expect(
      ctx.donations.createOrder({ ...donor, amountRupees: 5 } as never),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it('says donations are not open when no payment keys are set', async () => {
    const closed = buildTestApp({ donationsEnabled: false });
    await expect(closed.donations.createOrder(donor as never)).rejects.toMatchObject({
      status: 503,
    });
  });

  it('reports a failure when the gateway is down', async () => {
    ctx.gateway.failOrders = true;
    await expect(ctx.donations.createOrder(donor as never)).rejects.toMatchObject({ status: 503 });
  });
});

describe('confirming a payment from the browser', () => {
  it('marks it paid, numbers the receipt and emails it', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    const paid = await ctx.donations.confirm(verifyInput(order));

    expect(paid).toMatchObject({
      status: 'PAID',
      receiptNumber: 'SS/2026-27/000001',
      amountPaise: 50_100,
    });
    expect(paid.receiptToken).toBeTruthy();
    expect(ctx.emailSender.sent).toHaveLength(1);
    expect(ctx.emailSender.sent[0]!.text).toContain(
      `https://sevasadan.test/receipt/${paid.receiptToken}`,
    );
    expect(ctx.emailSender.sent[0]!.text).toContain('SS/2026-27/000001');
  });

  it('does nothing more when confirmed again', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    const first = await ctx.donations.confirm(verifyInput(order));
    const second = await ctx.donations.confirm(verifyInput(order));
    expect(second.receiptNumber).toBe(first.receiptNumber);
    expect(ctx.emailSender.sent).toHaveLength(1);
  });

  it('rejects a payment whose signature is wrong or that belongs to another order', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    await expect(
      ctx.donations.confirm({ ...verifyInput(order), razorpaySignature: 'f'.repeat(30) }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      ctx.donations.confirm({ ...verifyInput(order), razorpayOrderId: 'order_OTHER' }),
    ).rejects.toMatchObject({ status: 404 });
    expect((await ctx.donationRepository.findById(order.donationId))?.status).toBe('CREATED');
  });
});

describe('the razorpay webhook', () => {
  it('settles a payment even when the donor closed the browser', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    expect(await ctx.donations.handleWebhook(webhookBody(order), 'valid-webhook-signature')).toBe(
      true,
    );
    expect(await ctx.donationRepository.findById(order.donationId)).toMatchObject({
      status: 'PAID',
      receiptNumber: 'SS/2026-27/000001',
      paymentId: 'pay_TEST1',
    });
  });

  it('rejects a wrong signature and ignores a mismatched amount or an unrelated event', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    expect(await ctx.donations.handleWebhook(webhookBody(order), 'forged')).toBe(false);
    expect(
      await ctx.donations.handleWebhook(
        webhookBody(order, 'pay_X', 100),
        'valid-webhook-signature',
      ),
    ).toBe(true);
    expect(
      await ctx.donations.handleWebhook(
        Buffer.from('{"event":"refund.created"}'),
        'valid-webhook-signature',
      ),
    ).toBe(true);
    expect((await ctx.donationRepository.findById(order.donationId))?.status).toBe('CREATED');
  });

  it('accepts a signed message it cannot read without failing', async () => {
    expect(
      await ctx.donations.handleWebhook(Buffer.from('not json'), 'valid-webhook-signature'),
    ).toBe(true);
  });
});

describe('receipt numbers', () => {
  it('have no repeats and no gaps when the browser and the webhook report at the same moment', async () => {
    const orders = await Promise.all(
      Array.from({ length: 6 }, () => ctx.donations.createOrder(donor as never)),
    );
    await Promise.all(
      orders.flatMap((order) => [
        ctx.donations.confirm(verifyInput(order)),
        ctx.donations.handleWebhook(webhookBody(order), 'valid-webhook-signature'),
      ]),
    );

    const numbers = [...ctx.donationRepository.items.values()]
      .map((item) => item.receiptNumber)
      .sort();
    expect(numbers).toEqual(
      Array.from({ length: 6 }, (_, i) => `SS/2026-27/${String(i + 1).padStart(6, '0')}`),
    );
    expect(ctx.emailSender.sent).toHaveLength(6);
  });

  it('restart from 000001 in a new financial year', async () => {
    const before = await ctx.donations.createOrder(donor as never);
    await ctx.donations.confirm(verifyInput(before));

    // The service reads the clock it was built with, so build a second app on the later date.
    const later = buildTestApp({ now: new Date('2027-04-01T06:00:00Z') });
    const order = await later.donations.createOrder(donor as never);
    const paid = await later.donations.confirm(verifyInput(order));
    expect(paid.receiptNumber).toBe('SS/2027-28/000001');
  });

  it('are completed later for a payment that was left without one', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    // Simulate a crash between "paid" and "numbered".
    await ctx.donationRepository.markPaid(order.donationId, {
      paymentId: 'pay_LATE',
      paidAt: new Date('2026-12-10T05:00:00Z'),
    });
    const recent = await ctx.donations.createOrder(donor as never);
    await ctx.donationRepository.markPaid(recent.donationId, {
      paymentId: 'pay_NEW',
      paidAt: new Date('2026-12-10T05:59:30Z'),
    });

    expect(await ctx.donations.numberPendingReceipts()).toBe(1); // the recent one is left alone
    expect((await ctx.donationRepository.findById(order.donationId))?.receiptNumber).toBe(
      'SS/2026-27/000001',
    );
    expect(
      (await ctx.donationRepository.findById(recent.donationId))?.receiptNumber,
    ).toBeUndefined();
  });
});

describe('receipts and reports', () => {
  it('shows a receipt only for a paid donation, with the trust details', async () => {
    const order = await ctx.donations.createOrder(donor as never);
    const created = await ctx.donationRepository.findById(order.donationId);
    await expect(ctx.donations.getReceipt(created!.receiptToken)).rejects.toMatchObject({
      status: 404,
    });

    const paid = await ctx.donations.confirm(verifyInput(order));
    const receipt = await ctx.donations.getReceipt(paid.receiptToken!);
    expect(receipt).toMatchObject({
      receiptNumber: 'SS/2026-27/000001',
      donorName: 'Ramesh Kumar',
      amountPaise: 50_100,
      organisation: { legalName: 'Bihari Ji Mitra Mandal', registrationNumber: 'REG-123' },
    });
    await expect(ctx.donations.getReceipt('x'.repeat(30))).rejects.toMatchObject({ status: 404 });
  });

  it('lists and totals paid donations by Indian calendar day', async () => {
    const pay = async (paidAt: string, rupees: number) => {
      const order = await ctx.donations.createOrder({ ...donor, amountRupees: rupees } as never);
      await ctx.donationRepository.markPaid(order.donationId, {
        paymentId: `pay_${paidAt}`,
        paidAt: new Date(paidAt),
      });
    };
    // 19:00 UTC on 10 December is already 00:30 on 11 December in India.
    await pay('2026-12-10T19:00:00Z', 100);
    await pay('2026-12-10T10:00:00Z', 200);
    await pay('2026-12-12T10:00:00Z', 400);

    const day = await ctx.donations.list({ from: '2026-12-11', to: '2026-12-11', limit: 50 });
    expect(day.data).toHaveLength(1);
    expect(day.summary).toEqual({ count: 1, totalPaise: 10_000 });

    const all = await ctx.donations.list({ limit: 50 });
    expect(all.summary).toEqual({ count: 3, totalPaise: 70_000 });
  });

  it('exports a spreadsheet that cannot run formulas', async () => {
    const order = await ctx.donations.createOrder({
      ...donor,
      donorName: '=HYPERLINK("x")',
      note: 'a, "b"',
    } as never);
    await ctx.donations.confirm(verifyInput(order));
    const csv = await ctx.donations.exportCsv({});
    expect(csv.split('\r\n')[0]).toBe(
      'Receipt number,Date,Donor,Email,Phone,Amount (INR),Reference,Note',
    );
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('501.00');
    expect(csv).toContain('"a, ""b"""');
  });
});

describe('csvCell', () => {
  it('quotes when needed and defuses formulas', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('+91 98765')).toBe("'+91 98765");
    expect(csvCell('@sum')).toBe("'@sum");
  });
});

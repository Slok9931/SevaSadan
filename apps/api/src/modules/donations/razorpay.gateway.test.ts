import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RazorpayGateway } from './razorpay.gateway';

const hmac = (secret: string, payload: string) =>
  createHmac('sha256', secret).update(payload).digest('hex');

afterEach(() => vi.restoreAllMocks());

describe('RazorpayGateway', () => {
  const gateway = new RazorpayGateway('rzp_test_key', 'secret-key', 'hook-secret');

  it('creates an order with basic auth and returns its id', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 'order_ABC123' }), { status: 200 }));

    const result = await gateway.createOrder({
      amountPaise: 50_100,
      receipt: 'DN-ABC234',
      notes: { a: 'b' },
    });

    expect(result).toEqual({ orderId: 'order_ABC123' });
    const [url, init] = spy.mock.calls[0]!;
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    expect((init!.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from('rzp_test_key:secret-key').toString('base64')}`,
    );
    expect(JSON.parse(init!.body as string)).toEqual({
      amount: 50_100,
      currency: 'INR',
      receipt: 'DN-ABC234',
      notes: { a: 'b' },
    });
  });

  it('fails when Razorpay rejects the order', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 400 }));
    await expect(
      gateway.createOrder({ amountPaise: 100, receipt: 'x', notes: {} }),
    ).rejects.toThrow(/400/);
  });

  it('accepts only the correct payment signature', () => {
    const signature = hmac('secret-key', 'order_1|pay_1');
    expect(
      gateway.verifyPaymentSignature({ orderId: 'order_1', paymentId: 'pay_1', signature }),
    ).toBe(true);
    expect(
      gateway.verifyPaymentSignature({ orderId: 'order_1', paymentId: 'pay_2', signature }),
    ).toBe(false);
    expect(
      gateway.verifyPaymentSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: 'bad' }),
    ).toBe(false);
  });

  it('accepts only a correctly signed webhook body, and none without a webhook secret', () => {
    const body = Buffer.from('{"event":"payment.captured"}');
    const signature = hmac('hook-secret', body.toString());
    expect(gateway.verifyWebhookSignature(body, signature)).toBe(true);
    expect(gateway.verifyWebhookSignature(Buffer.from('{"event":"other"}'), signature)).toBe(false);
    expect(new RazorpayGateway('k', 's').verifyWebhookSignature(body, signature)).toBe(false);
  });
});

import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentGateway } from './donation.ports';

const ORDERS_URL = 'https://api.razorpay.com/v1/orders';

function safeEqualHex(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

const sign = (secret: string, payload: string | Buffer) =>
  createHmac('sha256', secret).update(payload).digest('hex');

/** Talks to Razorpay. The secret key stays on the server and never reaches the browser. */
export class RazorpayGateway implements PaymentGateway {
  constructor(
    private readonly keyId: string,
    private readonly keySecret: string,
    private readonly webhookSecret?: string,
  ) {}

  async createOrder(input: {
    amountPaise: number;
    receipt: string;
    notes: Record<string, string>;
  }) {
    const response = await fetch(ORDERS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: 'INR',
        receipt: input.receipt,
        notes: input.notes,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Razorpay rejected the order with status ${response.status}`);
    const order = (await response.json()) as { id?: string };
    if (!order.id) throw new Error('Razorpay did not return an order id');
    return { orderId: order.id };
  }

  /** Checks that the payment really belongs to this order, using the key secret. */
  verifyPaymentSignature(input: { orderId: string; paymentId: string; signature: string }) {
    return safeEqualHex(
      sign(this.keySecret, `${input.orderId}|${input.paymentId}`),
      input.signature,
    );
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string) {
    return this.webhookSecret ? safeEqualHex(sign(this.webhookSecret, rawBody), signature) : false;
  }
}

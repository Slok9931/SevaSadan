import type { DonationOrder } from '@sevasadan/shared';
import { BRAND } from '@sevasadan/shared';

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact?: string };
  theme: { color: string };
  handler: (response: RazorpaySuccess) => void;
  modal: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptPromise: Promise<void> | null = null;

function loadCheckout(): Promise<void> {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Could not load the payment window'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

interface CheckoutCallbacks {
  onSuccess: (response: RazorpaySuccess) => void;
  onDismiss: () => void;
}

/** Opens Razorpay's payment window for an order the server created. */
export async function openCheckout(
  order: DonationOrder,
  prefill: RazorpayOptions['prefill'],
  description: string,
  { onSuccess, onDismiss }: CheckoutCallbacks,
): Promise<void> {
  await loadCheckout();
  if (!window.Razorpay) throw new Error('The payment window is not available');

  const color = getComputedStyle(document.documentElement)
    .getPropertyValue('--theme-color-hex')
    .trim();
  new window.Razorpay({
    key: order.keyId,
    order_id: order.orderId,
    amount: order.amountPaise,
    currency: order.currency,
    name: `${BRAND.name.en} · ${BRAND.subtitle.en}`,
    description,
    prefill,
    theme: { color },
    handler: onSuccess,
    modal: { ondismiss: onDismiss },
  }).open();
}

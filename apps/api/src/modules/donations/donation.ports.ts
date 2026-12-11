import type { DonationStatus } from '@sevasadan/shared';

export interface DonationRecord {
  id: string;
  reference: string;
  receiptToken: string;
  userId?: string;
  amountPaise: number;
  donorName: string;
  email: string;
  phone?: string;
  note?: string;
  status: DonationStatus;
  orderId?: string;
  paymentId?: string;
  receiptNumber?: string;
  paidAt?: Date;
  createdAt: Date;
}

export type NewDonation = Pick<
  DonationRecord,
  'reference' | 'receiptToken' | 'userId' | 'amountPaise' | 'donorName' | 'email' | 'phone' | 'note'
>;

export interface DonationFilter {
  /** Paid between these instants (inclusive start, exclusive end). */
  paidFrom?: Date;
  paidTo?: Date;
  limit: number;
}

export interface DonationRepository {
  create(input: NewDonation): Promise<DonationRecord>;
  findById(id: string): Promise<DonationRecord | null>;
  findByOrderId(orderId: string): Promise<DonationRecord | null>;
  findByReceiptToken(token: string): Promise<DonationRecord | null>;
  setOrderId(id: string, orderId: string): Promise<void>;
  /** Marks a created donation as paid. Returns null when it was already paid or does not exist. */
  markPaid(
    id: string,
    details: { paymentId: string; paidAt: Date },
  ): Promise<DonationRecord | null>;
  /** Sets the receipt number once. Returns null when the donation already has one. */
  setReceiptNumber(id: string, receiptNumber: string): Promise<DonationRecord | null>;
  /** Paid donations that still have no receipt number, oldest first. */
  listPaidWithoutReceipt(paidBefore: Date): Promise<DonationRecord[]>;
  listPaid(filter: DonationFilter): Promise<DonationRecord[]>;
  totalPaid(filter: Omit<DonationFilter, 'limit'>): Promise<{ count: number; totalPaise: number }>;
  listByUser(userId: string): Promise<DonationRecord[]>;
  deleteUnpaidBefore(date: Date): Promise<number>;
  deletePaidBefore(date: Date): Promise<number>;
}

/** Hands out numbers one at a time without gaps or repeats, even with simultaneous requests. */
export interface CounterRepository {
  next(key: string): Promise<number>;
}

export interface PaymentGateway {
  createOrder(input: {
    amountPaise: number;
    receipt: string;
    notes: Record<string, string>;
  }): Promise<{ orderId: string }>;
  verifyPaymentSignature(input: { orderId: string; paymentId: string; signature: string }): boolean;
  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean;
}

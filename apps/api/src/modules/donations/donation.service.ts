import { randomInt } from 'node:crypto';
import {
  financialYear,
  rupeesToPaise,
  todayInIndia,
  type Donation,
  type DonationOrder,
  type DonationValues,
  type DonationVerify,
  type Receipt,
} from '@sevasadan/shared';
import { z } from 'zod';
import type { AppConfig } from '../../config/app-config.schema';
import type { EmailSender } from '../../lib/email/email-sender';
import { AppError, errors } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { generateOpaqueToken } from '../auth/token.service';
import type {
  CounterRepository,
  DonationRecord,
  DonationRepository,
  PaymentGateway,
} from './donation.ports';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomText = (length: number) =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export interface DonationServiceDeps {
  donations: DonationRepository;
  counters: CounterRepository;
  /** Null until the Razorpay keys are configured. */
  gateway: PaymentGateway | null;
  keyId: string | undefined;
  emailSender: EmailSender;
  config: AppConfig['donation'];
  webBaseUrl: string;
  now?: () => Date;
}

/** The parts of a Razorpay webhook that this service reads. */
const webhookSchema = z.object({
  event: z.string(),
  payload: z
    .object({
      payment: z
        .object({
          entity: z.object({ id: z.string(), order_id: z.string(), amount: z.number() }),
        })
        .optional(),
    })
    .optional(),
});

const IST_OFFSET = '+05:30';
/** Start of an Indian calendar day as an exact moment. */
export const startOfIndianDay = (date: string) => new Date(`${date}T00:00:00${IST_OFFSET}`);

export function createDonationService(deps: DonationServiceDeps) {
  const now = deps.now ?? (() => new Date());

  const toDonation = (record: DonationRecord, includeToken: boolean): Donation => ({
    id: record.id,
    reference: record.reference,
    receiptNumber: record.receiptNumber,
    amountPaise: record.amountPaise,
    donorName: record.donorName,
    email: record.email,
    phone: record.phone,
    note: record.note,
    status: record.status,
    paidAt: record.paidAt?.toISOString(),
    createdAt: record.createdAt.toISOString(),
    ...(includeToken ? { receiptToken: record.receiptToken } : {}),
  });

  const requireGateway = () => {
    if (!deps.gateway || !deps.keyId)
      throw errors.serviceUnavailable('Online donations are not open yet');
    return { gateway: deps.gateway, keyId: deps.keyId };
  };

  async function sendReceiptEmail(record: DonationRecord) {
    const link = `${deps.webBaseUrl}/receipt/${record.receiptToken}`;
    const amount = `Rs. ${(record.amountPaise / 100).toLocaleString('en-IN')}`;
    try {
      await deps.emailSender.send({
        to: record.email,
        subject: `Donation receipt ${record.receiptNumber} / दान की रसीद ${record.receiptNumber}`,
        text: [
          `Dear ${record.donorName},`,
          '',
          `Thank you for your donation of ${amount} to ${deps.config.organisation.legalName}.`,
          `Receipt number: ${record.receiptNumber}`,
          `Your receipt: ${link}`,
          '',
          `प्रिय ${record.donorName},`,
          '',
          `${deps.config.organisation.legalName} को ${amount} के दान के लिए धन्यवाद।`,
          `रसीद संख्या: ${record.receiptNumber}`,
          `आपकी रसीद: ${link}`,
        ].join('\n'),
      });
    } catch (error) {
      logger.warn({ err: error, reference: record.reference }, 'Could not send the receipt email');
    }
  }

  /** Gives a paid donation the next receipt number and emails the receipt. */
  async function numberReceipt(record: DonationRecord): Promise<DonationRecord> {
    const year = financialYear(todayInIndia(record.paidAt ?? now()));
    const sequence = await deps.counters.next(`receipt:${year}`);
    const receiptNumber = `${deps.config.receiptPrefix}/${year}/${String(sequence).padStart(6, '0')}`;
    const numbered = await deps.donations.setReceiptNumber(record.id, receiptNumber);
    if (!numbered) return (await deps.donations.findById(record.id)) ?? record;
    await sendReceiptEmail(numbered);
    return numbered;
  }

  /**
   * Turns a created donation into a paid one. Safe to call twice for the same payment, which
   * happens whenever the browser and the Razorpay webhook both report it: only the call that wins
   * the change numbers the receipt, so receipt numbers have no repeats and no gaps.
   */
  async function settle(donation: DonationRecord, paymentId: string): Promise<DonationRecord> {
    if (donation.status === 'PAID') return donation;

    const paid = await deps.donations.markPaid(donation.id, { paymentId, paidAt: now() });
    if (!paid) return (await deps.donations.findById(donation.id)) ?? donation;
    return numberReceipt(paid);
  }

  return {
    async createOrder(input: DonationValues, userId?: string): Promise<DonationOrder> {
      const { gateway, keyId } = requireGateway();
      if (input.amountRupees < deps.config.minimumAmountInr) {
        throw errors.badRequest(`The smallest donation is Rs. ${deps.config.minimumAmountInr}`);
      }

      const amountPaise = rupeesToPaise(input.amountRupees);
      let record: DonationRecord | undefined;
      for (let attempt = 0; attempt < 5 && !record; attempt += 1) {
        try {
          record = await deps.donations.create({
            reference: `DN-${randomText(6)}`,
            receiptToken: generateOpaqueToken(),
            userId,
            amountPaise,
            donorName: input.donorName,
            email: input.email,
            phone: input.phone,
            note: input.note,
          });
        } catch (error) {
          if (!(error instanceof AppError && error.status === 409)) throw error;
        }
      }
      if (!record) throw new Error('Could not generate a unique donation reference');

      try {
        const { orderId } = await gateway.createOrder({
          amountPaise,
          receipt: record.reference,
          notes: { donationId: record.id, donor: input.donorName.slice(0, 60) },
        });
        await deps.donations.setOrderId(record.id, orderId);
        return {
          donationId: record.id,
          reference: record.reference,
          orderId,
          keyId,
          amountPaise,
          currency: 'INR',
        };
      } catch (error) {
        logger.error(
          { err: error, reference: record.reference },
          'Could not create the Razorpay order',
        );
        throw errors.serviceUnavailable(
          'Could not start the payment. Please try again in a moment',
        );
      }
    },

    /** Called by the browser after Razorpay reports success. */
    async confirm(input: DonationVerify): Promise<Donation> {
      const { gateway } = requireGateway();
      const donation = await deps.donations.findById(input.donationId);
      if (!donation || donation.orderId !== input.razorpayOrderId)
        throw errors.notFound('Donation');

      const genuine = gateway.verifyPaymentSignature({
        orderId: input.razorpayOrderId,
        paymentId: input.razorpayPaymentId,
        signature: input.razorpaySignature,
      });
      if (!genuine) throw errors.badRequest('The payment could not be verified');

      return toDonation(await settle(donation, input.razorpayPaymentId), true);
    },

    /**
     * Razorpay calls this when a payment succeeds, even if the donor closed the browser.
     * Returns false when the signature is wrong. Unknown or irrelevant events are accepted and ignored.
     */
    async handleWebhook(rawBody: Buffer, signature: string): Promise<boolean> {
      if (!deps.gateway?.verifyWebhookSignature(rawBody, signature)) return false;

      let event: z.infer<typeof webhookSchema>;
      try {
        event = webhookSchema.parse(JSON.parse(rawBody.toString('utf8')));
      } catch {
        return true; // Signed but not something we use.
      }
      const payment = event.payload?.payment?.entity;
      if (!['payment.captured', 'order.paid'].includes(event.event) || !payment) return true;

      const donation = await deps.donations.findByOrderId(payment.order_id);
      if (!donation) return true;
      if (donation.amountPaise !== payment.amount) {
        logger.error(
          { reference: donation.reference },
          'Webhook amount does not match the donation',
        );
        return true;
      }
      await settle(donation, payment.id);
      return true;
    },

    async getReceipt(token: string): Promise<Receipt> {
      const record = await deps.donations.findByReceiptToken(token);
      if (!record || record.status !== 'PAID' || !record.receiptNumber || !record.paidAt) {
        throw errors.notFound('Receipt');
      }
      return {
        receiptNumber: record.receiptNumber,
        paidAt: record.paidAt.toISOString(),
        amountPaise: record.amountPaise,
        donorName: record.donorName,
        email: record.email,
        note: record.note,
        paymentId: record.paymentId,
        organisation: deps.config.organisation,
      };
    },

    /** Numbers any receipt that a crash left without one. Run by the maintenance job. */
    async numberPendingReceipts(): Promise<number> {
      // Wait a couple of minutes so a payment that is being settled right now is left alone.
      const pending = await deps.donations.listPaidWithoutReceipt(
        new Date(now().getTime() - 2 * 60 * 1000),
      );
      for (const record of pending) await numberReceipt(record);
      return pending.length;
    },

    async listMine(userId: string): Promise<Donation[]> {
      return (await deps.donations.listByUser(userId)).map((record) => toDonation(record, true));
    },

    async list(filter: { from?: string; to?: string; limit: number }) {
      const range = {
        paidFrom: filter.from ? startOfIndianDay(filter.from) : undefined,
        // The "to" date is included, so the range ends at the start of the next day.
        paidTo: filter.to
          ? new Date(startOfIndianDay(filter.to).getTime() + 24 * 3600 * 1000)
          : undefined,
      };
      const [records, summary] = await Promise.all([
        deps.donations.listPaid({ ...range, limit: filter.limit }),
        deps.donations.totalPaid(range),
      ]);
      return { data: records.map((record) => toDonation(record, false)), summary };
    },

    /** A spreadsheet of paid donations for the trust's accounts. */
    async exportCsv(filter: { from?: string; to?: string }): Promise<string> {
      const { data } = await this.list({ ...filter, limit: 5000 });
      const header = [
        'Receipt number',
        'Date',
        'Donor',
        'Email',
        'Phone',
        'Amount (INR)',
        'Reference',
        'Note',
      ];
      const rows = data.map((item) => [
        item.receiptNumber ?? '',
        item.paidAt ?? '',
        item.donorName,
        item.email,
        item.phone ?? '',
        (item.amountPaise / 100).toFixed(2),
        item.reference,
        item.note ?? '',
      ]);
      return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    },
  };
}

/** Quotes a cell, and defuses text that a spreadsheet would run as a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export type DonationService = ReturnType<typeof createDonationService>;

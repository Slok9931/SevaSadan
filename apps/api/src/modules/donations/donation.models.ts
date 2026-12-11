import { DONATION_STATUSES } from '@sevasadan/shared';
import { model, Schema } from 'mongoose';

const donationSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true },
    receiptToken: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    amountPaise: { type: Number, required: true },
    donorName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    note: { type: String },
    status: { type: String, enum: DONATION_STATUSES, default: 'CREATED' },
    orderId: { type: String },
    paymentId: { type: String },
    receiptNumber: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: true },
);
donationSchema.index({ orderId: 1 }, { sparse: true });
donationSchema.index({ receiptNumber: 1 }, { unique: true, sparse: true });
donationSchema.index({ status: 1, paidAt: -1 });
donationSchema.index({ userId: 1, createdAt: -1 });

const counterSchema = new Schema({ _id: { type: String }, value: { type: Number, default: 0 } });

export const DonationModel = model('Donation', donationSchema);
export const CounterModel = model('Counter', counterSchema);

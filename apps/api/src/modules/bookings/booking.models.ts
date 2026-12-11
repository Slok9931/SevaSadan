import { BOOKING_SOURCES, BOOKING_STATUSES } from '@sevasadan/shared';
import { model, Schema } from 'mongoose';

const bookingSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true },
    passCode: { type: String, required: true },
    premisesId: { type: Schema.Types.ObjectId, ref: 'Premises', required: true },
    pilgrimId: { type: Schema.Types.ObjectId, ref: 'User' },
    source: { type: String, enum: BOOKING_SOURCES, required: true },
    leadName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    adults: { type: Number, required: true },
    children: { type: Number, required: true },
    people: { type: Number, required: true },
    arrivalDate: { type: String, required: true },
    departureDate: { type: String, required: true },
    nights: { type: Number, required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'CONFIRMED' },
    roomIds: { type: [String], default: [] },
    roomNumbers: { type: [String], default: [] },
    aadhaarLast4: { type: String },
    aadhaarHash: { type: String },
    checkedInAt: { type: Date },
    checkedOutAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true },
);
bookingSchema.index({ premisesId: 1, arrivalDate: 1, status: 1 });
bookingSchema.index({ pilgrimId: 1, status: 1 });
bookingSchema.index({ status: 1, arrivalDate: 1 });
bookingSchema.index({ departureDate: 1 });

/** One record per premises per night, counting the people booked. */
const inventorySchema = new Schema({
  premisesId: { type: Schema.Types.ObjectId, required: true },
  date: { type: String, required: true },
  booked: { type: Number, default: 0 },
});
inventorySchema.index({ premisesId: 1, date: 1 }, { unique: true });

export const BookingModel = model('Booking', bookingSchema);
export const InventoryModel = model('Inventory', inventorySchema);

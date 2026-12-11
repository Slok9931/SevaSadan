import { ROOM_STATUSES, ROOM_TYPES } from '@sevasadan/shared';
import { model, Schema } from 'mongoose';

const localised = { en: { type: String, required: true }, hi: { type: String, required: true } };

const premisesSchema = new Schema(
  {
    name: { type: localised, required: true },
    address: { type: localised, required: true },
    contactPhone: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
premisesSchema.index({ isActive: 1 });

const roomSchema = new Schema(
  {
    premisesId: { type: Schema.Types.ObjectId, ref: 'Premises', required: true },
    number: { type: String, required: true },
    type: { type: String, enum: ROOM_TYPES, required: true },
    capacity: { type: Number, required: true },
    floor: { type: Number, default: null },
    status: { type: String, enum: ROOM_STATUSES, default: 'AVAILABLE' },
    notes: { type: String, default: null },
    occupiedByBookingId: { type: String, default: null },
  },
  { timestamps: true },
);
roomSchema.index({ premisesId: 1, number: 1 }, { unique: true });

export const PremisesModel = model('Premises', premisesSchema);
export const RoomModel = model('Room', roomSchema);

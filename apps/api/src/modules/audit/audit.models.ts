import { model, Schema } from 'mongoose';

const auditSchema = new Schema(
  {
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String },
    summary: { type: String, required: true },
    at: { type: Date, default: Date.now, required: true },
  },
  { versionKey: false },
);
auditSchema.index({ at: -1 });
// Entries are deleted after two years, like the other records, to keep the free database small.
auditSchema.index({ at: 1 }, { expireAfterSeconds: 2 * 365 * 24 * 3600 });

export const AuditModel = model('AuditEntry', auditSchema);

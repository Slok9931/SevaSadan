import type { AuditEntry, AuditRepository, NewAuditEntry } from './audit.ports';
import { AuditModel } from './audit.models';

export class MongoAuditRepository implements AuditRepository {
  async add(entry: NewAuditEntry) {
    await AuditModel.create(entry);
  }

  async list(limit: number) {
    const docs = await AuditModel.find().sort({ at: -1 }).limit(limit);
    return docs.map((doc): AuditEntry => ({
      id: doc.id as string,
      at: doc.at.toISOString(),
      actorId: doc.actorId,
      actorName: doc.actorName,
      actorRole: doc.actorRole,
      action: doc.action,
      entityType: doc.entityType,
      entityId: doc.entityId ?? undefined,
      summary: doc.summary,
    }));
  }
}

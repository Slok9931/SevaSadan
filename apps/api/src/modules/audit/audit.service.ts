import type { Role } from '@sevasadan/shared';
import { logger } from '../../lib/logger';
import type { UserRepository } from '../auth/auth.ports';
import type { AuditRepository } from './audit.ports';

export interface AuditActor {
  userId: string;
  role: Role;
}

export interface AuditEvent {
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
}

/** A record of who changed what. Writing to it never makes the real action fail. */
export function createAuditService(deps: { audit: AuditRepository; users: UserRepository }) {
  return {
    async record(actor: AuditActor, event: AuditEvent): Promise<void> {
      try {
        const user = await deps.users.findById(actor.userId);
        await deps.audit.add({
          actorId: actor.userId,
          actorName: user?.name ?? 'Unknown',
          actorRole: actor.role,
          ...event,
        });
      } catch (error) {
        logger.error({ err: error, action: event.action }, 'Could not write the audit entry');
      }
    },

    list: (limit: number) => deps.audit.list(limit),
  };
}

export type AuditService = ReturnType<typeof createAuditService>;

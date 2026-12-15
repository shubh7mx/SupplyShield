import { randomUUID } from "node:crypto";
import { query } from "./db";

export async function writeAudit(input: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  await query(
    `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
    [
      randomUUID(),
      input.actorId ?? null,
      input.action,
      input.entityType,
      input.entityId ?? null,
      JSON.stringify(input.metadata ?? {}),
      input.ipAddress ?? "",
    ],
  );
}

export async function addWorkflowEvent(input: {
  supplierId: string;
  actorId: string;
  action: string;
  comment?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await query(
    `INSERT INTO workflow_events (id, supplier_id, actor_id, action, comment, metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      randomUUID(),
      input.supplierId,
      input.actorId,
      input.action,
      input.comment ?? "",
      JSON.stringify(input.metadata ?? {}),
    ],
  );
}

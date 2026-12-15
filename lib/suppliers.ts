import { randomUUID } from "node:crypto";
import { addWorkflowEvent, writeAudit } from "./audit";
import { query } from "./db";
import { getRiskPolicy, evaluateSupplier } from "./risk-service";
import type {
  Certification,
  ComplianceStatus,
  RiskLevel,
  SupplierStatus,
} from "./types";
import type { z } from "zod";
import type {
  assessmentUpdateSchema,
  documentsUpdateSchema,
  supplierCreateSchema,
} from "./validation";

export type SupplierCreateInput = z.infer<typeof supplierCreateSchema>;
export type DocumentsUpdateInput = z.infer<typeof documentsUpdateSchema>;
export type AssessmentUpdateInput = z.infer<typeof assessmentUpdateSchema>;

export async function createSupplier(
  input: SupplierCreateInput,
  actorId: string,
  metadata: { source?: string; ipAddress?: string } = {},
): Promise<string> {
  const id = randomUUID();
  const policy = await getRiskPolicy();
  const certifications: Certification[] = (policy.requiredCertifications[input.businessCategory] ?? []).map((name) => ({
    name,
    submitted: false,
    verified: false,
    expiryDate: null,
  }));

  await query(
    `INSERT INTO suppliers (
      id, name, contact_name, contact_email, contact_phone, registration_number,
      business_category, location, status, created_by
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9)`,
    [
      id, input.name, input.contactName, input.contactEmail, input.contactPhone,
      input.registrationNumber, input.businessCategory, input.location, actorId,
    ],
  );
  await query(
    `INSERT INTO supplier_documents (
      supplier_id, gst_submitted, gst_number, gst_verified, gst_expiry,
      business_license_submitted, business_license_number, business_license_verified,
      business_license_expiry, certifications, updated_by
    ) VALUES ($1,FALSE,'',FALSE,NULL,FALSE,'',FALSE,NULL,$2::jsonb,$3)`,
    [id, JSON.stringify(certifications), actorId],
  );
  await query(
    `INSERT INTO assessments (
      id, supplier_id, delivery_capacity_met, on_time_delivery_rate, lead_time_days,
      quality_rating, quality_complaints_12m, repeat_complaints, financial_stability,
      compliance_status, notes, created_by
    ) VALUES ($1,$2,NULL,NULL,NULL,NULL,NULL,FALSE,NULL,'unassessed','', $3)`,
    [randomUUID(), id, actorId],
  );
  await evaluateSupplier(id);
  await addWorkflowEvent({ supplierId: id, actorId, action: "supplier_registered", comment: "Supplier registered and queued for due diligence." });
  await writeAudit({
    actorId,
    action: "supplier_created",
    entityType: "supplier",
    entityId: id,
    metadata: { name: input.name, source: metadata.source ?? "web" },
    ipAddress: metadata.ipAddress,
  });
  return id;
}

export async function updateSupplierDocuments(
  supplierId: string,
  input: DocumentsUpdateInput,
  actorId: string,
  ipAddress = "",
) {
  const existing = await query<{ status: SupplierStatus }>("SELECT status FROM suppliers WHERE id = $1 LIMIT 1", [supplierId]);
  if (!existing[0]) throw new Error("Supplier not found.");

  await query(
    `UPDATE supplier_documents SET
      gst_submitted=$1, gst_number=$2, gst_verified=$3, gst_expiry=$4,
      business_license_submitted=$5, business_license_number=$6, business_license_verified=$7,
      business_license_expiry=$8, certifications=$9::jsonb, updated_by=$10, updated_at=NOW()
     WHERE supplier_id=$11`,
    [
      input.gstSubmitted, input.gstNumber, input.gstVerified, input.gstExpiry,
      input.businessLicenseSubmitted, input.businessLicenseNumber, input.businessLicenseVerified,
      input.businessLicenseExpiry, JSON.stringify(input.certifications), actorId, supplierId,
    ],
  );
  const nextStatus: SupplierStatus = existing[0].status === "pending" ? "pending" : "pending";
  await query("UPDATE suppliers SET status=$1, updated_at=NOW() WHERE id=$2", [nextStatus, supplierId]);
  const risk = await evaluateSupplier(supplierId);
  await addWorkflowEvent({
    supplierId, actorId, action: "documents_updated",
    comment: "Document verification evidence was updated and risk recalculated.",
    metadata: { riskScore: risk.score, riskLevel: risk.level },
  });
  await writeAudit({
    actorId, action: "documents_updated", entityType: "supplier", entityId: supplierId,
    metadata: { riskScore: risk.score, riskLevel: risk.level }, ipAddress,
  });
  return risk;
}

export async function saveSupplierAssessment(
  supplierId: string,
  input: AssessmentUpdateInput,
  actorId: string,
  ipAddress = "",
) {
  const existing = await query<{ id: string }>("SELECT id FROM suppliers WHERE id = $1 LIMIT 1", [supplierId]);
  if (!existing[0]) throw new Error("Supplier not found.");

  const assessmentId = randomUUID();
  await query(
    `INSERT INTO assessments (
      id, supplier_id, delivery_capacity_met, on_time_delivery_rate, lead_time_days,
      quality_rating, quality_complaints_12m, repeat_complaints, financial_stability,
      compliance_status, notes, created_by
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      assessmentId, supplierId, input.deliveryCapacityMet, input.onTimeDeliveryRate,
      input.leadTimeDays, input.qualityRating, input.qualityComplaints12m,
      input.repeatComplaints, input.financialStability, input.complianceStatus,
      input.notes, actorId,
    ],
  );
  await query("UPDATE suppliers SET status='pending', updated_at=NOW() WHERE id=$1", [supplierId]);
  const risk = await evaluateSupplier(supplierId);
  await addWorkflowEvent({
    supplierId, actorId, action: "assessment_recorded",
    comment: "Supplier performance and compliance assessment recorded.",
    metadata: { assessmentId, riskScore: risk.score, riskLevel: risk.level },
  });
  await writeAudit({
    actorId, action: "assessment_recorded", entityType: "supplier", entityId: supplierId,
    metadata: { assessmentId, riskScore: risk.score, riskLevel: risk.level }, ipAddress,
  });
  return risk;
}

export async function recordSupplierDecision(
  supplierId: string,
  input: { decision: "approved" | "rejected" | "request_documents"; comment: string; overrideReason?: string; requestedItems?: string[] },
  actorId: string,
  ipAddress = "",
) {
  const rows = await query<{ status: SupplierStatus; risk_level: RiskLevel; risk_score: number; name: string }>(
    "SELECT status, risk_level, risk_score, name FROM suppliers WHERE id = $1 LIMIT 1",
    [supplierId],
  );
  const supplier = rows[0];
  if (!supplier) throw new Error("Supplier not found.");
  if (supplier.status === "approved" || supplier.status === "rejected") {
    throw new Error("This supplier already has a final decision. Update its evidence to reopen the review.");
  }
  if (input.decision === "approved" && supplier.risk_level === "high" && (input.overrideReason ?? "").trim().length < 5) {
    throw new Error("High-risk approval requires a documented override reason.");
  }

  const status: SupplierStatus = input.decision === "request_documents" ? "additional_documents" : input.decision;
  await query("UPDATE suppliers SET status=$1, updated_at=NOW() WHERE id=$2", [status, supplierId]);
  const action = input.decision === "request_documents" ? "documents_requested" : input.decision;
  await addWorkflowEvent({
    supplierId, actorId, action, comment: input.comment,
    metadata: {
      override: input.decision === "approved" && supplier.risk_level === "high",
      overrideReason: input.overrideReason || undefined,
      requestedItems: input.requestedItems?.length ? input.requestedItems : undefined,
      riskScore: Number(supplier.risk_score),
      riskLevel: supplier.risk_level,
    },
  });
  await writeAudit({
    actorId, action: `supplier_${action}`, entityType: "supplier", entityId: supplierId,
    metadata: {
      supplierName: supplier.name, previousStatus: supplier.status, newStatus: status,
      riskLevel: supplier.risk_level, override: Boolean(input.overrideReason),
    },
    ipAddress,
  });
  return { status };
}

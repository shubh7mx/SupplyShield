import { randomUUID } from "node:crypto";
import { query } from "./db";
import { parseJsonField } from "./json";
import { evaluateRisk, type RiskResult } from "./risk";
import {
  DEFAULT_POLICY,
  type Certification,
  type ComplianceStatus,
  type RiskPolicy,
  type SupplierAssessment,
  type SupplierDocuments,
} from "./types";

export async function getRiskPolicy(): Promise<RiskPolicy> {
  const rows = await query<{ config: unknown; version: number }>(
    "SELECT config, version FROM risk_policies WHERE id = 1 LIMIT 1",
  );
  if (!rows[0]) return DEFAULT_POLICY;
  const config = parseJsonField<RiskPolicy>(rows[0].config, DEFAULT_POLICY);
  return { ...config, version: Number(rows[0].version) };
}

type RiskDocumentRow = {
  gst_submitted: boolean;
  gst_number: string;
  gst_verified: boolean;
  gst_expiry: string | null;
  business_license_submitted: boolean;
  business_license_number: string;
  business_license_verified: boolean;
  business_license_expiry: string | null;
  certifications: unknown;
};

type RiskAssessmentRow = {
  id: string;
  delivery_capacity_met: boolean | null;
  on_time_delivery_rate: number | null;
  lead_time_days: number | null;
  quality_rating: string | number | null;
  quality_complaints_12m: number | null;
  repeat_complaints: boolean;
  financial_stability: string | number | null;
  compliance_status: ComplianceStatus;
  notes: string;
};

export async function evaluateSupplier(supplierId: string): Promise<RiskResult & { evaluationId: string; assessmentId: string }> {
  const [supplierRows, docRows, assessmentRows, policy] = await Promise.all([
    query<{ business_category: string }>("SELECT business_category FROM suppliers WHERE id = $1 LIMIT 1", [supplierId]),
    query<RiskDocumentRow>("SELECT * FROM supplier_documents WHERE supplier_id = $1 LIMIT 1", [supplierId]),
    query<RiskAssessmentRow>("SELECT * FROM assessments WHERE supplier_id = $1 ORDER BY created_at DESC LIMIT 1", [supplierId]),
    getRiskPolicy(),
  ]);
  if (!supplierRows[0]) throw new Error("Supplier not found.");
  const doc = docRows[0];
  const documents: SupplierDocuments = doc ? {
    gstSubmitted: Boolean(doc.gst_submitted),
    gstNumber: doc.gst_number,
    gstVerified: Boolean(doc.gst_verified),
    gstExpiry: doc.gst_expiry,
    businessLicenseSubmitted: Boolean(doc.business_license_submitted),
    businessLicenseNumber: doc.business_license_number,
    businessLicenseVerified: Boolean(doc.business_license_verified),
    businessLicenseExpiry: doc.business_license_expiry,
    certifications: parseJsonField<Certification[]>(doc.certifications, []),
  } : {
    gstSubmitted: false,
    gstVerified: false,
    businessLicenseSubmitted: false,
    businessLicenseVerified: false,
    certifications: [],
  };

  const row = assessmentRows[0];
  const assessment: SupplierAssessment = row ? {
    deliveryCapacityMet: row.delivery_capacity_met,
    onTimeDeliveryRate: row.on_time_delivery_rate === null ? null : Number(row.on_time_delivery_rate),
    leadTimeDays: row.lead_time_days === null ? null : Number(row.lead_time_days),
    qualityRating: row.quality_rating === null ? null : Number(row.quality_rating),
    qualityComplaints12m: row.quality_complaints_12m === null ? null : Number(row.quality_complaints_12m),
    repeatComplaints: Boolean(row.repeat_complaints),
    financialStability: row.financial_stability === null ? null : Number(row.financial_stability),
    complianceStatus: row.compliance_status,
    notes: row.notes,
  } : {
    deliveryCapacityMet: null,
    onTimeDeliveryRate: null,
    leadTimeDays: null,
    qualityRating: null,
    qualityComplaints12m: null,
    repeatComplaints: false,
    financialStability: null,
    complianceStatus: "unassessed",
  };

  const risk = evaluateRisk({
    category: supplierRows[0].business_category,
    documents,
    assessment,
  }, policy);
  const evaluationId = randomUUID();

  await Promise.all([
    query(
      `INSERT INTO risk_evaluations (
      id, supplier_id, assessment_id, score, level, confidence, factors, signals,
      hard_gates, summary, policy_version
    ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11)`,
      [
        evaluationId, supplierId, row?.id ?? null, risk.score, risk.level, risk.confidence,
        JSON.stringify(risk.factors), JSON.stringify(risk.signals), JSON.stringify(risk.hardGates),
        risk.summary, risk.policyVersion,
      ],
    ),
    query(
      `UPDATE suppliers
     SET risk_level = $1, risk_score = $2, confidence = $3, risk_summary = $4,
         hard_gates = $5::jsonb, updated_at = NOW()
     WHERE id = $6`,
      [risk.level, risk.score, risk.confidence, risk.summary, JSON.stringify(risk.hardGates), supplierId],
    ),
  ]);

  return { ...risk, evaluationId, assessmentId: row?.id ?? "" };
}

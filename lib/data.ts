import { query } from "./db";
import { parseJsonField } from "./json";
import { getRiskPolicy } from "./risk-service";
import type {
  Certification,
  ComplianceStatus,
  RiskLevel,
  RiskPolicy,
  SupplierAssessment,
  SupplierDocuments,
  SupplierStatus,
} from "./types";

export interface SupplierListItem {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  registrationNumber: string;
  businessCategory: string;
  location: string;
  status: SupplierStatus;
  riskLevel: RiskLevel;
  riskScore: number;
  confidence: number;
  riskSummary: string;
  hardGates: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowTimelineItem {
  id: string;
  action: string;
  comment: string;
  metadata: Record<string, unknown>;
  actorName: string | null;
  createdAt: string;
}

export interface RiskHistoryItem {
  id: string;
  score: number;
  level: RiskLevel;
  confidence: number;
  summary: string;
  policyVersion: number;
  createdAt: string;
}

export interface SupplierDetail extends SupplierListItem {
  documents: SupplierDocuments;
  assessment: SupplierAssessment;
  factors: Array<{
    key: string;
    label: string;
    risk: number;
    weight: number;
    contribution: number;
    detail: string;
  }>;
  signals: Array<{
    key: string;
    label: string;
    status: "ok" | "warning" | "critical";
    risk: number;
    detail: string;
  }>;
  policyVersion: number;
  timeline: WorkflowTimelineItem[];
  riskHistory: RiskHistoryItem[];
}

interface SupplierRow {
  id: string;
  name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  registration_number: string;
  business_category: string;
  location: string;
  status: SupplierStatus;
  risk_level: RiskLevel;
  risk_score: number;
  confidence: number;
  risk_summary: string;
  hard_gates: unknown;
  created_at: string | Date;
  updated_at: string | Date;
}

const toIso = (value: string | Date) => value instanceof Date ? value.toISOString() : new Date(value).toISOString();

export function mapSupplierRow(row: SupplierRow): SupplierListItem {
  return {
    id: row.id,
    name: row.name,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    registrationNumber: row.registration_number,
    businessCategory: row.business_category,
    location: row.location,
    status: row.status,
    riskLevel: row.risk_level,
    riskScore: Number(row.risk_score),
    confidence: Number(row.confidence),
    riskSummary: row.risk_summary,
    hardGates: parseJsonField<string[]>(row.hard_gates, []),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export interface SupplierFilters {
  q?: string;
  category?: string;
  risk?: string;
  status?: string;
  limit?: number;
}

export async function listSuppliers(filters: SupplierFilters = {}): Promise<SupplierListItem[]> {
  const conditions = ["1=1"];
  const params: unknown[] = [];
  if (filters.q?.trim()) {
    params.push(`%${filters.q.trim()}%`);
    const n = params.length;
    conditions.push(`(s.name ILIKE $${n} OR s.registration_number ILIKE $${n} OR s.location ILIKE $${n} OR s.contact_name ILIKE $${n})`);
  }
  if (filters.category) {
    params.push(filters.category);
    conditions.push(`s.business_category = $${params.length}`);
  }
  if (filters.risk) {
    params.push(filters.risk);
    conditions.push(`s.risk_level = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`s.status = $${params.length}`);
  }
  const limit = Math.min(200, Math.max(1, filters.limit ?? 100));
  params.push(limit);
  const rows = await query<SupplierRow>(
    `SELECT s.* FROM suppliers s
     WHERE ${conditions.join(" AND ")}
     ORDER BY CASE s.risk_level WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
              s.updated_at DESC
     LIMIT $${params.length}`,
    params,
  );
  return rows.map(mapSupplierRow);
}

interface SupplierDocumentRow {
  gst_submitted: boolean;
  gst_number: string;
  gst_verified: boolean;
  gst_expiry: string | null;
  business_license_submitted: boolean;
  business_license_number: string;
  business_license_verified: boolean;
  business_license_expiry: string | null;
  certifications: unknown;
}

interface AssessmentRow {
  delivery_capacity_met: boolean | null;
  on_time_delivery_rate: number | null;
  lead_time_days: number | null;
  quality_rating: string | number | null;
  quality_complaints_12m: number | null;
  repeat_complaints: boolean;
  financial_stability: string | number | null;
  compliance_status: ComplianceStatus;
  notes: string;
}

interface EvaluationRow {
  factors: unknown;
  signals: unknown;
  policy_version: number;
}

interface TimelineRow {
  id: string;
  action: string;
  comment: string;
  metadata: unknown;
  actor_name: string | null;
  created_at: string | Date;
}

interface HistoryRow {
  id: string;
  score: number;
  level: RiskLevel;
  confidence: number;
  summary: string;
  policy_version: number;
  created_at: string | Date;
}

export async function getSupplierDetail(id: string): Promise<SupplierDetail | null> {
  const [
    supplierRows,
    documentRows,
    assessmentRows,
    evaluationRows,
    timelineRows,
    historyRows,
  ] = await Promise.all([
    query<SupplierRow>("SELECT * FROM suppliers WHERE id = $1 LIMIT 1", [id]),
    query<SupplierDocumentRow>("SELECT * FROM supplier_documents WHERE supplier_id = $1 LIMIT 1", [id]),
    query<AssessmentRow>("SELECT * FROM assessments WHERE supplier_id = $1 ORDER BY created_at DESC LIMIT 1", [id]),
    query<EvaluationRow>("SELECT factors, signals, policy_version FROM risk_evaluations WHERE supplier_id = $1 ORDER BY created_at DESC LIMIT 1", [id]),
    query<TimelineRow>(
      `SELECT w.id, w.action, w.comment, w.metadata, u.name AS actor_name, w.created_at
       FROM workflow_events w LEFT JOIN users u ON u.id = w.actor_id
       WHERE w.supplier_id = $1 ORDER BY w.created_at DESC LIMIT 40`,
      [id],
    ),
    query<HistoryRow>(
      `SELECT id, score, level, confidence, summary, policy_version, created_at
       FROM risk_evaluations WHERE supplier_id = $1 ORDER BY created_at DESC LIMIT 12`,
      [id],
    ),
  ]);
  if (!supplierRows[0]) return null;
  const supplier = mapSupplierRow(supplierRows[0]);
  const doc = documentRows[0];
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
    gstSubmitted: false, gstVerified: false, businessLicenseSubmitted: false,
    businessLicenseVerified: false, certifications: [],
  };

  const a = assessmentRows[0];
  const assessment: SupplierAssessment = a ? {
    deliveryCapacityMet: a.delivery_capacity_met,
    onTimeDeliveryRate: a.on_time_delivery_rate === null ? null : Number(a.on_time_delivery_rate),
    leadTimeDays: a.lead_time_days === null ? null : Number(a.lead_time_days),
    qualityRating: a.quality_rating === null ? null : Number(a.quality_rating),
    qualityComplaints12m: a.quality_complaints_12m === null ? null : Number(a.quality_complaints_12m),
    repeatComplaints: Boolean(a.repeat_complaints),
    financialStability: a.financial_stability === null ? null : Number(a.financial_stability),
    complianceStatus: a.compliance_status,
    notes: a.notes,
  } : {
    deliveryCapacityMet: null, onTimeDeliveryRate: null, leadTimeDays: null,
    qualityRating: null, qualityComplaints12m: null, repeatComplaints: false,
    financialStability: null, complianceStatus: "unassessed", notes: "",
  };

  const evalRow = evaluationRows[0];

  return {
    ...supplier,
    documents,
    assessment,
    factors: parseJsonField(evalRow?.factors, []),
    signals: parseJsonField(evalRow?.signals, []),
    policyVersion: Number(evalRow?.policy_version ?? 1),
    timeline: timelineRows.map((item) => ({
      id: item.id,
      action: item.action,
      comment: item.comment,
      metadata: parseJsonField(item.metadata, {}),
      actorName: item.actor_name,
      createdAt: toIso(item.created_at),
    })),
    riskHistory: historyRows.map((item) => ({
      id: item.id,
      score: Number(item.score),
      level: item.level,
      confidence: Number(item.confidence),
      summary: item.summary,
      policyVersion: Number(item.policy_version),
      createdAt: toIso(item.created_at),
    })),
  };
}

export async function getDashboardData() {
  const suppliers = await listSuppliers({ limit: 200 });
  const total = suppliers.length;
  const approved = suppliers.filter((supplier) => supplier.status === "approved").length;
  const pending = suppliers.filter((supplier) => supplier.status === "pending" || supplier.status === "additional_documents").length;
  const highRisk = suppliers.filter((supplier) => supplier.riskLevel === "high" && supplier.status !== "rejected").length;
  const low = suppliers.filter((supplier) => supplier.riskLevel === "low").length;
  const medium = suppliers.filter((supplier) => supplier.riskLevel === "medium").length;
  const high = suppliers.filter((supplier) => supplier.riskLevel === "high").length;
  const avgRisk = total ? Math.round(suppliers.reduce((sum, supplier) => sum + supplier.riskScore, 0) / total) : 0;
  const avgConfidence = total ? Math.round(suppliers.reduce((sum, supplier) => sum + supplier.confidence, 0) / total) : 0;
  const categories = [...new Set(suppliers.map((supplier) => supplier.businessCategory))].map((category) => ({
    category,
    total: suppliers.filter((supplier) => supplier.businessCategory === category).length,
    high: suppliers.filter((supplier) => supplier.businessCategory === category && supplier.riskLevel === "high").length,
    medium: suppliers.filter((supplier) => supplier.businessCategory === category && supplier.riskLevel === "medium").length,
    low: suppliers.filter((supplier) => supplier.businessCategory === category && supplier.riskLevel === "low").length,
  }));
  return {
    metrics: { total, approved, pending, highRisk, avgRisk, avgConfidence },
    riskDistribution: { low, medium, high },
    categories,
    recent: [...suppliers].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6),
    attention: suppliers.filter((supplier) => supplier.status !== "approved" && supplier.status !== "rejected" && (supplier.riskLevel === "high" || supplier.status === "additional_documents")).slice(0, 6),
    all: suppliers,
  };
}

export async function getAdminData() {
  const [users, audits, suppliers, policy] = await Promise.all([
    query<{ id: string; name: string; email: string; role: string; is_active: boolean; created_at: string | Date }>(
      "SELECT id, name, email, role, is_active, created_at FROM users ORDER BY created_at ASC",
    ),
    query<{
      id: string; action: string; entity_type: string; entity_id: string | null; metadata: unknown;
      ip_address: string; created_at: string | Date; actor_name: string | null;
    }>(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.metadata, a.ip_address, a.created_at, u.name AS actor_name
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 80`,
    ),
    listSuppliers({ limit: 200 }),
    getRiskPolicy(),
  ]);
  return { users, audits, suppliers, policy };
}

export async function updateRiskPolicy(policy: RiskPolicy, actorId: string): Promise<RiskPolicy> {
  const nextPolicy: RiskPolicy = { ...policy, version: policy.version + 1 };
  await query(
    "UPDATE risk_policies SET version = $1, config = $2::jsonb, updated_by = $3, updated_at = NOW() WHERE id = 1",
    [nextPolicy.version, JSON.stringify(nextPolicy), actorId],
  );
  return nextPolicy;
}

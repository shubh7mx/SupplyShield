"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  FileCheck2,
  FileWarning,
  Gauge,
  History,
  LoaderCircle,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
  XCircle,
} from "lucide-react";
import { RiskBadge, StatusBadge } from "./RiskBadge";
import { apiFetch } from "@/lib/client";
import type { SupplierDetail } from "@/lib/data";
import { formatDate, humanizeAction, timeAgo } from "@/lib/format";
import type { Certification, ComplianceStatus, RiskLevel, UserRole } from "@/lib/types";

const COMPLIANCE_OPTIONS: Array<{ value: ComplianceStatus; label: string }> = [
  { value: "compliant", label: "Compliant" },
  { value: "minor_issues", label: "Minor issues" },
  { value: "non_compliant", label: "Non-compliant" },
];

function normalizeDocuments(detail: SupplierDetail, required: string[]) {
  const existing = detail.documents.certifications ?? [];
  const certifications: Certification[] = required.map((name) => {
    const found = existing.find((cert) => cert.name.toLowerCase() === name.toLowerCase());
    return found ?? { name, submitted: false, verified: false, expiryDate: null };
  });
  for (const cert of existing) {
    if (!certifications.some((item) => item.name.toLowerCase() === cert.name.toLowerCase())) certifications.push(cert);
  }
  return {
    gstSubmitted: detail.documents.gstSubmitted,
    gstNumber: detail.documents.gstNumber ?? "",
    gstVerified: detail.documents.gstVerified,
    gstExpiry: detail.documents.gstExpiry ?? "",
    businessLicenseSubmitted: detail.documents.businessLicenseSubmitted,
    businessLicenseNumber: detail.documents.businessLicenseNumber ?? "",
    businessLicenseVerified: detail.documents.businessLicenseVerified,
    businessLicenseExpiry: detail.documents.businessLicenseExpiry ?? "",
    certifications,
  };
}

function initialAssessment(detail: SupplierDetail) {
  const assessed = detail.assessment.complianceStatus !== "unassessed";
  return {
    deliveryCapacityMet: detail.assessment.deliveryCapacityMet ?? true,
    onTimeDeliveryRate: detail.assessment.onTimeDeliveryRate ?? 70,
    leadTimeDays: detail.assessment.leadTimeDays ?? 14,
    qualityRating: detail.assessment.qualityRating ?? 3,
    qualityComplaints12m: detail.assessment.qualityComplaints12m ?? 0,
    repeatComplaints: detail.assessment.repeatComplaints,
    financialStability: detail.assessment.financialStability ?? 3,
    complianceStatus: assessed ? detail.assessment.complianceStatus as Exclude<ComplianceStatus, "unassessed"> : "minor_issues" as const,
    notes: detail.assessment.notes ?? "",
  };
}

export function SupplierWorkspace({
  supplier,
  user,
  requiredCertifications,
  initialTab = "overview",
}: {
  supplier: SupplierDetail;
  user: { id: string; name: string; role: UserRole };
  requiredCertifications: string[];
  initialTab?: "overview" | "documents" | "assessment" | "workflow";
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"overview" | "documents" | "assessment" | "workflow">(initialTab);
  const [documents, setDocuments] = useState(() => normalizeDocuments(supplier, requiredCertifications));
  const [assessment, setAssessment] = useState(() => initialAssessment(supplier));
  const [docLoading, setDocLoading] = useState(false);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [docError, setDocError] = useState("");
  const [assessmentError, setAssessmentError] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [notice, setNotice] = useState("");
  const [decision, setDecision] = useState<"approved" | "rejected" | "request_documents">("approved");
  const [comment, setComment] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [requestedItems, setRequestedItems] = useState("");
  const requirementsKey = requiredCertifications.join("|");

  useEffect(() => {
    setDocuments(normalizeDocuments(supplier, requiredCertifications));
    setAssessment(initialAssessment(supplier));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplier.id, supplier.updatedAt, requirementsKey]);

  const ringDash = 251.2 * (1 - supplier.riskScore / 100);
  const history = [...supplier.riskHistory].reverse().slice(-10);
  const missingEvidence = supplier.signals.filter((signal) => signal.status !== "ok").length;
  const isFinal = supplier.status === "approved" || supplier.status === "rejected";
  const canDecide = user.role === "manager" && !isFinal && (supplier.status === "pending" || supplier.status === "additional_documents");

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 5000);
  };

  const updateCertification = (index: number, patch: Partial<Certification>) => {
    setDocuments((current) => ({
      ...current,
      certifications: current.certifications.map((cert, certIndex) => certIndex === index ? { ...cert, ...patch } : cert),
    }));
  };

  const saveDocuments = async (event: React.FormEvent) => {
    event.preventDefault();
    setDocLoading(true);
    setDocError("");
    try {
      const response = await apiFetch(`/api/suppliers/${supplier.id}/documents`, {
        method: "PUT",
        body: JSON.stringify({
          ...documents,
          gstExpiry: documents.gstExpiry || null,
          businessLicenseExpiry: documents.businessLicenseExpiry || null,
          certifications: documents.certifications.map((cert) => ({
            ...cert,
            verified: cert.submitted ? cert.verified : false,
            expiryDate: cert.expiryDate || null,
          })),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setDocError(data.error || "Unable to save document verification.");
        return;
      }
      flash(`Documents saved. Risk recalculated at ${data.risk?.score}/100 (${data.risk?.level} risk).`);
      router.refresh();
    } catch {
      setDocError("The server could not be reached. Please try again.");
    } finally {
      setDocLoading(false);
    }
  };

  const saveAssessment = async (event: React.FormEvent) => {
    event.preventDefault();
    setAssessmentLoading(true);
    setAssessmentError("");
    try {
      const response = await apiFetch(`/api/suppliers/${supplier.id}/assessment`, {
        method: "PUT",
        body: JSON.stringify(assessment),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAssessmentError(data.error || "Unable to save the assessment.");
        return;
      }
      flash(`Assessment recorded. Risk recalculated at ${data.risk?.score}/100 (${data.risk?.level} risk).`);
      router.refresh();
    } catch {
      setAssessmentError("The server could not be reached. Please try again.");
    } finally {
      setAssessmentLoading(false);
    }
  };

  const submitDecision = async (event: React.FormEvent) => {
    event.preventDefault();
    setDecisionLoading(true);
    setDecisionError("");
    try {
      const response = await apiFetch(`/api/suppliers/${supplier.id}/decision`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          comment,
          overrideReason: decision === "approved" && supplier.riskLevel === "high" ? overrideReason : "",
          requestedItems: decision === "request_documents" ? requestedItems.split(",").map((item) => item.trim()).filter(Boolean) : [],
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setDecisionError(data.error || "Unable to record the decision.");
        return;
      }
      flash("Decision recorded and added to the audit trail.");
      setComment("");
      setOverrideReason("");
      setRequestedItems("");
      router.refresh();
    } catch {
      setDecisionError("The server could not be reached. Please try again.");
    } finally {
      setDecisionLoading(false);
    }
  };

  return (
    <>
      <Link href="/suppliers" className="section-link animate-in" style={{ marginBottom: 14 }}><ArrowLeft size={14} /> Back to supplier directory</Link>

      <section className="supplier-hero animate-in" style={{ "--delay": "50ms" }}>
        <div className="supplier-hero-grid">
          <div>
            <div className="eyebrow">Supplier 360 · {supplier.businessCategory}</div>
            <h1>{supplier.name}</h1>
            <div className="supplier-hero-meta">
              <span>{supplier.registrationNumber}</span><span className="dot" />
              <span><MapPin size={12} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />{supplier.location}</span><span className="dot" />
              <span>{supplier.contactName}</span>
            </div>
            <div className="supplier-hero-badges">
              <RiskBadge level={supplier.riskLevel} />
              <StatusBadge status={supplier.status} />
              {supplier.hardGates.length > 0 && <span className="risk-badge risk-high"><ShieldAlert size={13} /> {supplier.hardGates.length} hard gate{supplier.hardGates.length === 1 ? "" : "s"}</span>}
            </div>
          </div>
          <div className="risk-orbit">
            <div className={`risk-ring ${supplier.riskLevel}`}>
              <svg viewBox="0 0 94 94" aria-hidden="true">
                <circle className="track" cx="47" cy="47" r="40" />
                <circle className="value" cx="47" cy="47" r="40" style={{ "--ring-dash": ringDash } as React.CSSProperties} />
              </svg>
              <div className="risk-ring-label"><div><strong>{supplier.riskScore}</strong><span>/ 100 risk</span></div></div>
            </div>
            <div className="risk-orbit-copy">
              <strong>{supplier.confidence}% evidence confidence</strong>
              <span>Risk policy v{supplier.policyVersion}</span>
              <span>Reassessed {timeAgo(supplier.updatedAt)}</span>
            </div>
          </div>
        </div>
      </section>

      {notice && <div className="success-banner animate-in" role="status"><CheckCircle2 size={17} /><span>{notice}</span></div>}

      <div className="workspace-tabs animate-in" style={{ "--delay": "100ms" }} role="tablist" aria-label="Supplier sections">
        {([
          ["overview", "Risk overview", Gauge],
          ["documents", "Documents", FileCheck2],
          ["assessment", "Assessment", ClipboardList],
          ["workflow", "Decision & timeline", History],
        ] as const).map(([key, label, Icon]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={`workspace-tab ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}>
            <Icon size={15} />{label}
            {key === "documents" && missingEvidence > 0 && <span style={{ marginLeft: 6, fontSize: 10, background: "#feecef", color: "#b72e3a", borderRadius: 99, padding: "1px 6px" }}>{missingEvidence}</span>}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="workspace-grid animate-in">
          <div className="stack">
            <section className="card card-pad">
              <div className="card-header">
                <div><h2>Why this supplier received {supplier.riskLevel} risk</h2><p>Deterministic explanation generated from policy v{supplier.policyVersion}.</p></div>
                <Sparkles size={18} color="#0a9d83" />
              </div>
              <div className="risk-summary-card"><p>{supplier.riskSummary}</p></div>
              {supplier.hardGates.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div className="form-section-title" style={{ color: "#a82d39" }}><ShieldAlert size={16} /> Mandatory risk gates</div>
                  <div className="gate-list">{supplier.hardGates.map((gate) => <div className="gate-item" key={gate}><AlertTriangle size={14} style={{ flex: "0 0 auto", marginTop: 1 }} /><span>{gate}</span></div>)}</div>
                </div>
              )}
            </section>

            <section className="card card-pad">
              <div className="card-header"><div><h2>Risk factor breakdown</h2><p>Weighted contribution of each assessment dimension.</p></div></div>
              <div className="factor-list">
                {supplier.factors.map((factor, index) => (
                  <div className="factor-row" key={factor.key}>
                    <div className="factor-head"><strong>{factor.label}</strong><span>{factor.risk}/100 × {factor.weight}% = <strong>{factor.contribution} pts</strong></span></div>
                    <div className="factor-track"><div className="factor-fill" style={{ "--bar-width": `${factor.risk}%`, animationDelay: `${index * 90}ms` } as React.CSSProperties} /></div>
                    <div className="factor-detail">{factor.detail}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="card card-pad">
              <div className="card-header"><div><h2>Evidence signals</h2><p>Document verification and compliance posture behind the score.</p></div></div>
              <div className="signal-list">
                {supplier.signals.map((signal) => (
                  <div className="signal-row" key={signal.key}>
                    <span className={`signal-dot ${signal.status}`} />
                    <div className="signal-copy"><strong>{signal.label}</strong><span>{signal.detail}</span></div>
                    <span className="signal-risk">{signal.risk === 0 ? "Clear" : `${signal.risk} risk`}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="stack">
            <section className="card card-pad">
              <div className="card-header"><div><h2>Supplier profile</h2><p>Identity and primary contact.</p></div></div>
              <div className="info-grid">
                <div className="info-cell"><span>Category</span><strong><Building2 size={14} />{supplier.businessCategory}</strong></div>
                <div className="info-cell"><span>Location</span><strong><MapPin size={14} />{supplier.location}</strong></div>
                <div className="info-cell"><span>Contact</span><strong><UserRound size={14} />{supplier.contactName}</strong></div>
                <div className="info-cell"><span>Phone</span><strong><Phone size={14} />{supplier.contactPhone}</strong></div>
                <div className="info-cell" style={{ gridColumn: "span 2" }}><span>Email</span><strong><Mail size={14} />{supplier.contactEmail}</strong></div>
              </div>
            </section>

            <section className="card card-pad">
              <div className="card-header">
                <div><h2>Mandatory evidence</h2><p>Required for {supplier.businessCategory}.</p></div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab("documents")}><FileCheck2 size={14} /> Verify</button>
              </div>
              <div className="doc-list">
                {["GST registration", "Business licence", ...requiredCertifications].map((item) => {
                  let signalKey = item === "GST registration" ? "gst" : item === "Business licence" ? "license" : `cert-${item}`;
                  const signal = supplier.signals.find((entry) => entry.key === signalKey);
                  const status = signal?.status ?? "warning";
                  return (
                    <div className="doc-item" key={item} style={{ padding: 10 }}>
                      <span className="doc-item-icon" style={status === "critical" ? { background: "#feecef", color: "#b62f3b" } : status === "warning" ? { background: "#fff3dd", color: "#aa6b0b" } : undefined}>{status === "ok" ? <Check size={15} /> : status === "critical" ? <XCircle size={15} /> : <Clock3 size={15} />}</span>
                      <div className="doc-item-main"><strong>{item}</strong><span>{signal?.detail ?? "Review required"}</span></div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="card card-pad">
              <div className="card-header"><div><h2>Risk trajectory</h2><p>Latest {history.length} evaluation snapshots.</p></div><History size={17} color="#70859b" /></div>
              <div className="history-bars">
                {history.map((item) => <div key={item.id} className={`history-bar ${item.level}`} title={`${item.score}/100 · ${formatDate(item.createdAt, true)}`} style={{ "--bar-height": `${Math.max(8, item.score)}%` } as React.CSSProperties} />)}
              </div>
              <div className="directory-meta" style={{ margin: "8px 0 0" }}><span>Oldest</span><span>Risk score over time</span><span>Latest</span></div>
            </section>
          </aside>
        </div>
      )}

      {tab === "documents" && (
        <form className="card form-card animate-in" onSubmit={saveDocuments}>
          <div className="card-header">
            <div><h2>Document verification</h2><p>Record submission and verification status. Changes immediately recalculate risk and reopen any final decision.</p></div>
            <FileCheck2 size={20} color="#0a9d83" />
          </div>
          {docError && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{docError}</span></div>}

          <div className="form-section-title"><FileCheck2 size={16} /> Statutory registration</div>
          <div className="form-grid">
            <div className="doc-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="doc-item-icon"><BadgeCheck size={16} /></span>
                <div className="doc-item-main"><strong>GST registration</strong><span>Valid tax registration evidence</span></div>
                <label className="switch" aria-label="GST submitted"><input type="checkbox" checked={documents.gstSubmitted} onChange={(e) => setDocuments({ ...documents, gstSubmitted: e.target.checked, gstVerified: e.target.checked ? documents.gstVerified : false })} /><span className="switch-track" /></label>
              </div>
              <div className="form-grid" style={{ marginTop: 12, gap: 10 }}>
                <div className="field" style={{ margin: 0 }}><label htmlFor="gstNumber">GST number</label><input id="gstNumber" className="input" value={documents.gstNumber} onChange={(e) => setDocuments({ ...documents, gstNumber: e.target.value })} placeholder="27ABCDE1234F1Z5" /></div>
                <div className="field" style={{ margin: 0 }}><label htmlFor="gstExpiry">Valid until</label><input id="gstExpiry" className="input" type="date" value={documents.gstExpiry} onChange={(e) => setDocuments({ ...documents, gstExpiry: e.target.value })} /></div>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 11, fontSize: 12, color: "#4c6076" }}><input type="checkbox" checked={documents.gstVerified} disabled={!documents.gstSubmitted} onChange={(e) => setDocuments({ ...documents, gstVerified: e.target.checked })} /> Evidence reviewed and verified</label>
            </div>

            <div className="doc-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="doc-item-icon"><ClipboardCheck size={16} /></span>
                <div className="doc-item-main"><strong>Business licence</strong><span>Operating licence and legal entity record</span></div>
                <label className="switch" aria-label="Business licence submitted"><input type="checkbox" checked={documents.businessLicenseSubmitted} onChange={(e) => setDocuments({ ...documents, businessLicenseSubmitted: e.target.checked, businessLicenseVerified: e.target.checked ? documents.businessLicenseVerified : false })} /><span className="switch-track" /></label>
              </div>
              <div className="form-grid" style={{ marginTop: 12, gap: 10 }}>
                <div className="field" style={{ margin: 0 }}><label htmlFor="licenseNumber">Licence number</label><input id="licenseNumber" className="input" value={documents.businessLicenseNumber} onChange={(e) => setDocuments({ ...documents, businessLicenseNumber: e.target.value })} /></div>
                <div className="field" style={{ margin: 0 }}><label htmlFor="licenseExpiry">Valid until</label><input id="licenseExpiry" className="input" type="date" value={documents.businessLicenseExpiry} onChange={(e) => setDocuments({ ...documents, businessLicenseExpiry: e.target.value })} /></div>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 11, fontSize: 12, color: "#4c6076" }}><input type="checkbox" checked={documents.businessLicenseVerified} disabled={!documents.businessLicenseSubmitted} onChange={(e) => setDocuments({ ...documents, businessLicenseVerified: e.target.checked })} /> Evidence reviewed and verified</label>
            </div>
          </div>

          <div className="form-section-title" style={{ marginTop: 26 }}><BadgeCheck size={16} /> Mandatory certifications</div>
          <div className="doc-list">
            {documents.certifications.map((cert, index) => (
              <div className="doc-item" key={`${cert.name}-${index}`}>
                <span className="doc-item-icon"><FileCheck2 size={16} /></span>
                <div className="doc-item-main"><strong>{cert.name}</strong><span>{cert.submitted ? (cert.verified ? "Submitted and verified" : "Submitted, awaiting verification") : "Not submitted"}</span></div>
                <div className="doc-controls">
                  <input className="input" type="date" aria-label={`${cert.name} expiry date`} value={cert.expiryDate ?? ""} onChange={(e) => updateCertification(index, { expiryDate: e.target.value || null })} />
                  <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5 }}><input type="checkbox" checked={cert.submitted} onChange={(e) => updateCertification(index, { submitted: e.target.checked, verified: e.target.checked ? cert.verified : false })} /> Submitted</label>
                  <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5 }}><input type="checkbox" checked={cert.verified} disabled={!cert.submitted} onChange={(e) => updateCertification(index, { verified: e.target.checked })} /> Verified</label>
                </div>
              </div>
            ))}
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDocuments(normalizeDocuments(supplier, requiredCertifications))} disabled={docLoading}>Reset</button>
            <button className="btn btn-primary" type="submit" disabled={docLoading}>{docLoading ? <LoaderCircle size={17} className="sending-spinner" /> : <Save size={17} />}{docLoading ? "Recalculating risk…" : "Save & recalculate risk"}</button>
          </div>
        </form>
      )}

      {tab === "assessment" && (
        <form className="card form-card animate-in" onSubmit={saveAssessment}>
          <div className="card-header">
            <div><h2>Supplier performance assessment</h2><p>Record quality, delivery, financial, and compliance evidence. Each save creates a new auditable assessment snapshot.</p></div>
            <ClipboardList size={20} color="#0a9d83" /></div>
          {assessmentError && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{assessmentError}</span></div>}
          {supplier.assessment.complianceStatus === "unassessed" && <div className="form-notice"><CircleAlert size={16} /><span>This supplier has not been assessed yet. Neutral defaults are shown for review; update every field from actual evidence before saving.</span></div>}

          <div className="form-section-title"><Gauge size={16} /> Delivery capability</div>
          <div className="form-grid">
            <div className="field"><label htmlFor="onTime">On-time delivery rate (%)</label><input id="onTime" className="input" type="number" min={0} max={100} value={assessment.onTimeDeliveryRate} onChange={(e) => setAssessment({ ...assessment, onTimeDeliveryRate: Number(e.target.value) })} required /><span className="field-hint">Percentage of committed delivery windows met.</span></div>
            <div className="field"><label htmlFor="leadTime">Average lead time (days)</label><input id="leadTime" className="input" type="number" min={0} max={365} value={assessment.leadTimeDays} onChange={(e) => setAssessment({ ...assessment, leadTimeDays: Number(e.target.value) })} required /></div>
            <div className="field span-2"><div className="toggle-row"><div className="toggle-copy"><strong>Can meet required delivery schedule</strong><span>Capacity, logistics, and schedule commitment confirmed</span></div><label className="switch"><input type="checkbox" checked={assessment.deliveryCapacityMet} onChange={(e) => setAssessment({ ...assessment, deliveryCapacityMet: e.target.checked })} /><span className="switch-track" /></label></div></div>
          </div>

          <div className="form-section-title" style={{ marginTop: 26 }}><Sparkles size={16} /> Quality performance</div>
          <div className="form-grid">
            <div className="field"><label htmlFor="qualityRating">Quality rating (1–5)</label><input id="qualityRating" className="input" type="number" min={1} max={5} step={0.1} value={assessment.qualityRating} onChange={(e) => setAssessment({ ...assessment, qualityRating: Number(e.target.value) })} required /></div>
            <div className="field"><label htmlFor="complaints">Quality complaints in last 12 months</label><input id="complaints" className="input" type="number" min={0} max={999} value={assessment.qualityComplaints12m} onChange={(e) => setAssessment({ ...assessment, qualityComplaints12m: Number(e.target.value) })} required /></div>
            <div className="field span-2"><div className="toggle-row"><div className="toggle-copy"><strong>Repeated quality complaints</strong><span>A recurring issue has appeared across multiple lots or periods</span></div><label className="switch"><input type="checkbox" checked={assessment.repeatComplaints} onChange={(e) => setAssessment({ ...assessment, repeatComplaints: e.target.checked })} /><span className="switch-track" /></label></div></div>
          </div>

          <div className="form-section-title" style={{ marginTop: 26 }}><ShieldCheck size={16} /> Financial & compliance posture</div>
          <div className="form-grid">
            <div className="field"><label htmlFor="financialStability">Financial stability rating (1–5)</label><input id="financialStability" className="input" type="number" min={1} max={5} step={0.1} value={assessment.financialStability} onChange={(e) => setAssessment({ ...assessment, financialStability: Number(e.target.value) })} required /><span className="field-hint">Based on liquidity, leverage, profitability, and credit evidence.</span></div>
            <div className="field"><label htmlFor="compliance">Compliance review</label><select id="compliance" className="select" value={assessment.complianceStatus} onChange={(e) => setAssessment({ ...assessment, complianceStatus: e.target.value as typeof assessment.complianceStatus })}>{COMPLIANCE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><span className="field-hint">Non-compliant status triggers a mandatory high-risk gate.</span></div>
            <div className="field span-2"><label htmlFor="assessmentNotes">Assessment notes</label><textarea id="assessmentNotes" className="textarea" maxLength={1500} value={assessment.notes} onChange={(e) => setAssessment({ ...assessment, notes: e.target.value })} placeholder="Record evidence source, observations, or corrective actions…" /></div>
          </div>
          <div className="form-actions"><button type="button" className="btn btn-ghost" onClick={() => setAssessment(initialAssessment(supplier))} disabled={assessmentLoading}>Reset</button><button className="btn btn-primary" type="submit" disabled={assessmentLoading}>{assessmentLoading ? <LoaderCircle size={17} className="sending-spinner" /> : <Save size={17} />}{assessmentLoading ? "Calculating risk…" : "Save assessment & recalculate"}</button></div>
        </form>
      )}

      {tab === "workflow" && (
        <div className="workspace-grid animate-in">
          <section className="card card-pad">
            <div className="card-header"><div><h2>Approval decision</h2><p>Decisions are tied to the current risk evaluation and audit trail.</p></div><ClipboardCheck size={19} color="#0a9d83" /></div>
            {isFinal ? (
              <div className="risk-summary-card"><p>This supplier is <strong>{supplier.status}</strong>. Editing documents or recording a new assessment will reopen the review so the decision reflects current evidence.</p></div>
            ) : user.role !== "manager" ? (
              <div className="form-notice"><ShieldCheck size={17} /><span>Administrator accounts manage risk policy and access. Approval, rejection, and document requests are reserved for procurement managers.</span></div>
            ) : canDecide ? (
              <form onSubmit={submitDecision}>
                {decisionError && <div className="form-error" role="alert"><CircleAlert size={16} /><span>{decisionError}</span></div>}
                {supplier.riskLevel === "high" && decision === "approved" && <div className="form-notice" style={{ background: "#fff1f2", borderColor: "#f3c3c8", color: "#992a35" }}><AlertTriangle size={17} style={{ flex: "0 0 auto" }} /><span><strong>High-risk override.</strong> Approving this supplier requires a documented override reason and will be visibly flagged in the audit log.</span></div>}
                <div className="field"><label>Decision</label><div className="decision-grid">
                  <div className="decision-option"><input type="radio" id="approve" name="decision" checked={decision === "approved"} onChange={() => setDecision("approved")} /><label htmlFor="approve"><CheckCircle2 size={18} />Approve</label></div>
                  <div className="decision-option reject"><input type="radio" id="reject" name="decision" checked={decision === "rejected"} onChange={() => setDecision("rejected")} /><label htmlFor="reject"><XCircle size={18} />Reject</label></div>
                  <div className="decision-option"><input type="radio" id="request" name="decision" checked={decision === "request_documents"} onChange={() => setDecision("request_documents")} /><label htmlFor="request"><FileWarning size={18} />Request documents</label></div>
                </div></div>
                {decision === "request_documents" && <div className="field"><label htmlFor="requestedItems">Requested evidence</label><input id="requestedItems" className="input" value={requestedItems} onChange={(e) => setRequestedItems(e.target.value)} placeholder="IATF 16949 certificate, updated GST proof" /><span className="field-hint">Separate multiple items with commas.</span></div>}
                {decision === "approved" && supplier.riskLevel === "high" && <div className="field"><label htmlFor="overrideReason">High-risk override reason</label><textarea id="overrideReason" className="textarea" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Explain mitigating evidence and who approved the exception…" required /></div>}
                <div className="field"><label htmlFor="decisionComment">Decision note</label><textarea id="decisionComment" className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Summarize the evidence reviewed and reason for this decision…" required minLength={3} /></div>
                <div className="form-actions" style={{ marginTop: 12 }}><button className="btn btn-primary" type="submit" disabled={decisionLoading}>{decisionLoading ? <LoaderCircle size={17} className="sending-spinner" /> : <ClipboardCheck size={17} />}{decisionLoading ? "Recording decision…" : "Record decision"}</button></div>
              </form>
            ) : <div className="empty-state"><Clock3 size={28} /><strong>Decision not available in this state</strong>Submit the supplier for review first.</div>}
          </section>

          <section className="card card-pad">
            <div className="card-header"><div><h2>Audit timeline</h2><p>Every evidence change, assessment, and decision.</p></div><History size={18} color="#71859a" /></div>
            {supplier.timeline.length ? (
              <div className="timeline">
                {supplier.timeline.map((item) => {
                  const requested = Array.isArray(item.metadata.requestedItems) ? item.metadata.requestedItems as string[] : [];
                  const override = typeof item.metadata.overrideReason === "string" ? item.metadata.overrideReason : "";
                  return (
                    <div className="timeline-item" key={item.id}>
                      <strong>{humanizeAction(item.action)}</strong>
                      {item.comment && <p>{item.comment}</p>}
                      {requested.length > 0 && <p><strong>Requested:</strong> {requested.join(", ")}</p>}
                      {override && <p><strong>Override reason:</strong> {override}</p>}
                      <span>{item.actorName || "System"} · {formatDate(item.createdAt, true)}</span>
                    </div>
                  );
                })}
              </div>
            ) : <div className="empty-state"><MessageSquareText size={28} /><strong>No workflow activity yet</strong>Events will appear as evidence and decisions are recorded.</div>}
          </section>
        </div>
      )}
    </>
  );
}

import type {
  RiskLevel,
  RiskPolicy,
  SupplierAssessment,
  SupplierDocuments,
} from "./types";

export interface RiskInput {
  category: string;
  documents: SupplierDocuments;
  assessment: SupplierAssessment;
  asOf?: Date;
}

export interface RiskFactor {
  key: "documentation" | "quality" | "delivery" | "financial";
  label: string;
  risk: number;
  weight: number;
  contribution: number;
  detail: string;
}

export interface EvidenceSignal {
  key: string;
  label: string;
  status: "ok" | "warning" | "critical";
  risk: number;
  detail: string;
}

export interface RiskResult {
  score: number;
  level: RiskLevel;
  confidence: number;
  factors: RiskFactor[];
  signals: EvidenceSignal[];
  hardGates: string[];
  summary: string;
  policyVersion: number;
}

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value);

function isExpired(value: string | null | undefined, asOf: Date): boolean {
  if (!value) return false;
  const expiry = new Date(`${value}T23:59:59`);
  return !Number.isNaN(expiry.getTime()) && expiry < asOf;
}

function normalize(value: number | null, divisor: number, fallback: number): number {
  if (value === null || Number.isNaN(value)) return fallback;
  return clamp((value / divisor) * 100);
}

export function evaluateRisk(
  input: RiskInput,
  policy: RiskPolicy,
): RiskResult {
  const asOf = input.asOf ?? new Date();
  const { documents, assessment, category } = input;
  const requiredCerts = policy.requiredCertifications[category] ?? policy.requiredCertifications.Other ?? [];
  const hardGates: string[] = [];
  const signals: EvidenceSignal[] = [];

  const gstExpired = isExpired(documents.gstExpiry, asOf);
  let gstRisk = 0;
  if (!documents.gstSubmitted) {
    gstRisk = 100;
    hardGates.push("GST registration has not been submitted");
    signals.push({ key: "gst", label: "GST registration", status: "critical", risk: 100, detail: "Not submitted" });
  } else if (gstExpired) {
    gstRisk = 100;
    hardGates.push("GST registration has expired");
    signals.push({ key: "gst", label: "GST registration", status: "critical", risk: 100, detail: "Expired" });
  } else if (!documents.gstVerified) {
    gstRisk = 55;
    signals.push({ key: "gst", label: "GST registration", status: "warning", risk: 55, detail: "Submitted, awaiting verification" });
  } else {
    signals.push({ key: "gst", label: "GST registration", status: "ok", risk: 0, detail: "Verified and current" });
  }

  const licenseExpired = isExpired(documents.businessLicenseExpiry, asOf);
  let licenseRisk = 0;
  if (!documents.businessLicenseSubmitted) {
    licenseRisk = 100;
    hardGates.push("Business licence has not been submitted");
    signals.push({ key: "license", label: "Business licence", status: "critical", risk: 100, detail: "Not submitted" });
  } else if (licenseExpired) {
    licenseRisk = 100;
    hardGates.push("Business licence has expired");
    signals.push({ key: "license", label: "Business licence", status: "critical", risk: 100, detail: "Expired" });
  } else if (!documents.businessLicenseVerified) {
    licenseRisk = 55;
    signals.push({ key: "license", label: "Business licence", status: "warning", risk: 55, detail: "Submitted, awaiting verification" });
  } else {
    signals.push({ key: "license", label: "Business licence", status: "ok", risk: 0, detail: "Verified and current" });
  }

  const certRisks: number[] = [];
  for (const required of requiredCerts) {
    const cert = documents.certifications.find(
      (item) => item.name.trim().toLowerCase() === required.trim().toLowerCase(),
    );
    if (!cert || !cert.submitted) {
      certRisks.push(100);
      hardGates.push(`Missing mandatory certification: ${required}`);
      signals.push({ key: `cert-${required}`, label: required, status: "critical", risk: 100, detail: "Mandatory certification missing" });
    } else if (isExpired(cert.expiryDate, asOf)) {
      certRisks.push(100);
      hardGates.push(`Expired mandatory certification: ${required}`);
      signals.push({ key: `cert-${required}`, label: required, status: "critical", risk: 100, detail: "Expired" });
    } else if (!cert.verified) {
      certRisks.push(55);
      signals.push({ key: `cert-${required}`, label: required, status: "warning", risk: 55, detail: "Submitted, awaiting verification" });
    } else {
      certRisks.push(0);
      signals.push({ key: `cert-${required}`, label: required, status: "ok", risk: 0, detail: "Verified and current" });
    }
  }

  const documentRisk = clamp((gstRisk + licenseRisk + certRisks.reduce((sum, risk) => sum + risk, 0)) / (2 + certRisks.length));

  let complianceRisk = 55;
  if (assessment.complianceStatus === "compliant") complianceRisk = 0;
  if (assessment.complianceStatus === "minor_issues") complianceRisk = 55;
  if (assessment.complianceStatus === "non_compliant") {
    complianceRisk = 100;
    hardGates.push("Supplier failed minimum compliance standards");
  }
  if (assessment.complianceStatus === "unassessed") {
    signals.push({ key: "compliance", label: "Compliance review", status: "warning", risk: 55, detail: "Not assessed" });
  } else {
    signals.push({
      key: "compliance",
      label: "Compliance review",
      status: assessment.complianceStatus === "compliant" ? "ok" : assessment.complianceStatus === "minor_issues" ? "warning" : "critical",
      risk: complianceRisk,
      detail: assessment.complianceStatus.replace("_", " "),
    });
  }
  const documentationRisk = clamp(documentRisk * 0.72 + complianceRisk * 0.28);

  const ratingRisk = assessment.qualityRating === null ? 55 : normalize(5 - assessment.qualityRating, 4, 0.55);
  const complaintRisk = assessment.qualityComplaints12m === null
    ? 55
    : clamp(assessment.qualityComplaints12m * 18 + (assessment.repeatComplaints ? 25 : 0));
  const qualityRisk = clamp(ratingRisk * 0.55 + complaintRisk * 0.45);

  const onTimeRisk = assessment.onTimeDeliveryRate === null
    ? 55
    : clamp(100 - assessment.onTimeDeliveryRate);
  const capacityRisk = assessment.deliveryCapacityMet === null
    ? 55
    : assessment.deliveryCapacityMet ? 0 : 100;
  const deliveryRisk = clamp(onTimeRisk * 0.75 + capacityRisk * 0.25);

  const financialRisk = assessment.financialStability === null
    ? 55
    : normalize(5 - assessment.financialStability, 4, 0.55);

  const factors: RiskFactor[] = [
    {
      key: "documentation",
      label: "Documentation & compliance",
      risk: round(documentationRisk),
      weight: policy.weights.documentation,
      contribution: round((documentationRisk * policy.weights.documentation) / 100 * 10) / 10,
      detail: hardGates.length
        ? `${hardGates.length} mandatory gate${hardGates.length === 1 ? "" : "s"} triggered`
        : "Registration and compliance evidence is in order",
    },
    {
      key: "quality",
      label: "Quality performance",
      risk: round(qualityRisk),
      weight: policy.weights.quality,
      contribution: round((qualityRisk * policy.weights.quality) / 100 * 10) / 10,
      detail: `${assessment.qualityRating ?? "—"}/5 rating · ${assessment.qualityComplaints12m ?? "—"} complaint${assessment.qualityComplaints12m === 1 ? "" : "s"} in 12 months`,
    },
    {
      key: "delivery",
      label: "Delivery capability",
      risk: round(deliveryRisk),
      weight: policy.weights.delivery,
      contribution: round((deliveryRisk * policy.weights.delivery) / 100 * 10) / 10,
      detail: `${assessment.onTimeDeliveryRate ?? "—"}% on time · delivery capacity ${assessment.deliveryCapacityMet === false ? "not met" : assessment.deliveryCapacityMet ? "met" : "unassessed"}`,
    },
    {
      key: "financial",
      label: "Financial stability",
      risk: round(financialRisk),
      weight: policy.weights.financial,
      contribution: round((financialRisk * policy.weights.financial) / 100 * 10) / 10,
      detail: assessment.financialStability === null ? "Not assessed" : `${assessment.financialStability}/5 stability rating`,
    },
  ];

  let score = round(
    factors.reduce((sum, factor) => sum + (factor.risk * factor.weight) / 100, 0),
  );

  if (assessment.repeatComplaints && score < policy.thresholds.lowMax) {
    score = policy.thresholds.lowMax;
  }
  if (hardGates.length > 0 && score < policy.thresholds.highMin) {
    score = policy.thresholds.highMin;
  }
  score = clamp(score);

  const level: RiskLevel = hardGates.length > 0 || score >= policy.thresholds.highMin
    ? "high"
    : score < policy.thresholds.lowMax
      ? "low"
      : "medium";

  const verifiedCerts = requiredCerts.filter((required) => {
    const cert = documents.certifications.find(
      (item) => item.name.trim().toLowerCase() === required.trim().toLowerCase(),
    );
    return Boolean(cert?.submitted && cert.verified && !isExpired(cert.expiryDate, asOf));
  }).length;
  const verifiedDocs = Number(documents.gstSubmitted && documents.gstVerified && !gstExpired)
    + Number(documents.businessLicenseSubmitted && documents.businessLicenseVerified && !licenseExpired)
    + verifiedCerts;
  const totalDocs = 2 + requiredCerts.length;
  const assessmentFields = [
    assessment.deliveryCapacityMet,
    assessment.onTimeDeliveryRate,
    assessment.qualityRating,
    assessment.qualityComplaints12m,
    assessment.financialStability,
    assessment.complianceStatus === "unassessed" ? null : assessment.complianceStatus,
  ];
  const assessmentCompleteness = assessmentFields.filter((value) => value !== null).length / assessmentFields.length;
  const confidence = round(clamp((verifiedDocs / totalDocs * 0.65 + assessmentCompleteness * 0.35) * 100));

  const topFactors = [...factors].sort((a, b) => b.contribution - a.contribution).slice(0, 2);
  const driverText = topFactors.map((factor) => `${factor.label.toLowerCase()} (${factor.risk}/100)`).join(" and ");
  const summary = [
    `${level === "high" ? "High" : level === "medium" ? "Medium" : "Low"} risk score of ${score}/100.`,
    `The strongest drivers are ${driverText}.`,
    hardGates.length > 0 ? `Mandatory gates triggered: ${hardGates.join("; ")}.` : "No mandatory risk gates were triggered.",
    `Evidence confidence is ${confidence}% based on verified documents and assessment completeness.`,
  ].join(" ");

  return {
    score,
    level,
    confidence,
    factors,
    signals,
    hardGates,
    summary,
    policyVersion: policy.version,
  };
}

export function validatePolicy(policy: RiskPolicy): void {
  const weights = Object.values(policy.weights);
  if (weights.some((weight) => !Number.isFinite(weight) || weight < 0 || weight > 100)) {
    throw new Error("Risk weights must be between 0 and 100.");
  }
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (Math.abs(sum - 100) > 0.01) throw new Error("Risk weights must add up to 100.");
  if (!(policy.thresholds.lowMax > 0 && policy.thresholds.lowMax < policy.thresholds.highMin && policy.thresholds.highMin <= 100)) {
    throw new Error("Thresholds must satisfy 0 < lowMax < highMin <= 100.");
  }
}

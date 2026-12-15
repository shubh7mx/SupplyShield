import assert from "node:assert/strict";
import test from "node:test";
import { evaluateRisk, validatePolicy } from "../lib/risk";
import { DEFAULT_POLICY, type RiskPolicy, type SupplierAssessment, type SupplierDocuments } from "../lib/types";

const strongAssessment: SupplierAssessment = {
  deliveryCapacityMet: true,
  onTimeDeliveryRate: 97,
  leadTimeDays: 10,
  qualityRating: 4.8,
  qualityComplaints12m: 0,
  repeatComplaints: false,
  financialStability: 4.7,
  complianceStatus: "compliant",
  notes: "",
};

const completeDocuments: SupplierDocuments = {
  gstSubmitted: true,
  gstNumber: "27ABCDE1234F1Z5",
  gstVerified: true,
  gstExpiry: "2030-12-31",
  businessLicenseSubmitted: true,
  businessLicenseNumber: "MH-12345",
  businessLicenseVerified: true,
  businessLicenseExpiry: "2030-12-31",
  certifications: [
    { name: "ISO 9001", submitted: true, verified: true, expiryDate: "2030-12-31" },
    { name: "IATF 16949", submitted: true, verified: true, expiryDate: "2030-12-31" },
    { name: "RoHS", submitted: true, verified: true, expiryDate: "2030-12-31" },
  ],
};

test("complete evidence and strong performance produces low risk", () => {
  const result = evaluateRisk({
    category: "Electronic Components",
    documents: completeDocuments,
    assessment: strongAssessment,
    asOf: new Date("2026-12-15T00:00:00Z"),
  }, DEFAULT_POLICY);
  assert.equal(result.level, "low");
  assert.ok(result.score < 30);
  assert.equal(result.confidence, 100);
  assert.equal(result.hardGates.length, 0);
  assert.match(result.summary, /Low risk score/);
});

test("missing mandatory certification triggers a high-risk hard gate", () => {
  const documents = {
    ...completeDocuments,
    certifications: completeDocuments.certifications.map((cert) => cert.name === "IATF 16949" ? { ...cert, submitted: false } : cert),
  };
  const result = evaluateRisk({ category: "Electronic Components", documents, assessment: strongAssessment }, DEFAULT_POLICY);
  assert.equal(result.level, "high");
  assert.ok(result.score >= DEFAULT_POLICY.thresholds.highMin);
  assert.ok(result.hardGates.includes("Missing mandatory certification: IATF 16949"));
});

test("expired business licence triggers a high-risk hard gate", () => {
  const result = evaluateRisk({
    category: "Electronic Components",
    documents: { ...completeDocuments, businessLicenseExpiry: "2025-01-01" },
    assessment: strongAssessment,
    asOf: new Date("2026-12-15T00:00:00Z"),
  }, DEFAULT_POLICY);
  assert.equal(result.level, "high");
  assert.ok(result.hardGates.some((gate) => /Business licence has expired/.test(gate)));
});

test("repeated complaints enforce a minimum medium classification", () => {
  const result = evaluateRisk({
    category: "Electronic Components",
    documents: completeDocuments,
    assessment: { ...strongAssessment, repeatComplaints: true },
  }, DEFAULT_POLICY);
  assert.equal(result.score, DEFAULT_POLICY.thresholds.lowMax);
  assert.equal(result.level, "medium");
});

test("non-compliance always classifies high risk", () => {
  const result = evaluateRisk({
    category: "Electronic Components",
    documents: completeDocuments,
    assessment: { ...strongAssessment, complianceStatus: "non_compliant" },
  }, DEFAULT_POLICY);
  assert.equal(result.level, "high");
  assert.ok(result.hardGates.includes("Supplier failed minimum compliance standards"));
});

test("policy validation rejects weights that do not total 100", () => {
  const invalid: RiskPolicy = {
    ...DEFAULT_POLICY,
    weights: { documentation: 50, quality: 25, delivery: 20, financial: 20 },
  };
  assert.throws(() => validatePolicy(invalid), /add up to 100/);
  assert.doesNotThrow(() => validatePolicy(DEFAULT_POLICY));
});

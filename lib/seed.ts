import { randomUUID } from "node:crypto";
import { hashPassword } from "./passwords";
import { evaluateRisk } from "./risk";
import { DEFAULT_POLICY, type SupplierAssessment, type SupplierDocuments, type SupplierStatus } from "./types";

type RawQuery = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

interface SeedSupplier {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  registration: string;
  category: string;
  location: string;
  status: SupplierStatus;
  daysAgo: number;
  gstNumber: string;
  licenseNumber: string;
  missingCerts?: string[];
  unverifiedCerts?: string[];
  gstVerified?: boolean;
  licenseVerified?: boolean;
  licenseExpired?: boolean;
  assessment: SupplierAssessment;
}

const isoDate = (offsetDays: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
};

function buildDocuments(supplier: SeedSupplier): SupplierDocuments {
  const required = DEFAULT_POLICY.requiredCertifications[supplier.category] ?? [];
  return {
    gstSubmitted: true,
    gstNumber: supplier.gstNumber,
    gstVerified: supplier.gstVerified ?? true,
    gstExpiry: isoDate(540),
    businessLicenseSubmitted: true,
    businessLicenseNumber: supplier.licenseNumber,
    businessLicenseVerified: supplier.licenseVerified ?? true,
    businessLicenseExpiry: isoDate(supplier.licenseExpired ? -25 : 720),
    certifications: required.map((name) => ({
      name,
      submitted: !(supplier.missingCerts ?? []).includes(name),
      verified: !(supplier.unverifiedCerts ?? []).includes(name),
      expiryDate: isoDate(supplier.missingCerts?.includes(name) ? -10 : 480),
    })),
  };
}

const SEED_SUPPLIERS: SeedSupplier[] = [
  {
    id: "sup-apex", name: "Apex Precision Components", contactName: "Riya Mehta",
    contactEmail: "riya@apexprecision.example", contactPhone: "+91 98200 11021",
    registration: "U29253PN2016PTC102981", category: "Electronic Components", location: "Pune, Maharashtra", status: "approved", daysAgo: 128,
    gstNumber: "27ABCDE1234F1Z5", licenseNumber: "MH-PN-2016-102981",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 97, leadTimeDays: 12, qualityRating: 4.8, qualityComplaints12m: 0, repeatComplaints: false, financialStability: 4.7, complianceStatus: "compliant", notes: "Preferred precision supplier with consistently strong delivery." },
  },
  {
    id: "sup-northstar", name: "Northstar Alloy Works", contactName: "Arjun Rao",
    contactEmail: "arjun@northstaralloy.example", contactPhone: "+91 93310 44218",
    registration: "U27100JH2014PTC008812", category: "Raw Materials", location: "Jamshedpur, Jharkhand", status: "pending", daysAgo: 24,
    gstNumber: "20AAACN4512K1Z2", licenseNumber: "JH-JS-2014-008812",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 74, leadTimeDays: 21, qualityRating: 3.1, qualityComplaints12m: 2, repeatComplaints: false, financialStability: 3.2, complianceStatus: "compliant", notes: "Two delayed shipments during monsoon season." },
  },
  {
    id: "sup-voltcore", name: "VoltCore Circuits", contactName: "Sneha Iyer",
    contactEmail: "sneha@voltcore.example", contactPhone: "+91 98450 73112",
    registration: "U32109KA2018PTC114200", category: "Electronic Components", location: "Bengaluru, Karnataka", status: "pending", daysAgo: 9,
    gstNumber: "29AAECV7731Q1Z8", licenseNumber: "KA-BR-2018-114200", missingCerts: ["IATF 16949"],
    assessment: { deliveryCapacityMet: false, onTimeDeliveryRate: 68, leadTimeDays: 28, qualityRating: 2.4, qualityComplaints12m: 5, repeatComplaints: true, financialStability: 2.8, complianceStatus: "minor_issues", notes: "Repeated solder-mask defects and two missed schedule windows." },
  },
  {
    id: "sup-meridian", name: "Meridian Fasteners", contactName: "Karthik Raman",
    contactEmail: "karthik@meridianfasteners.example", contactPhone: "+91 99400 31870",
    registration: "U28999TN2013PTC092441", category: "Spare Parts", location: "Chennai, Tamil Nadu", status: "approved", daysAgo: 194,
    gstNumber: "33AABCM9204L1Z4", licenseNumber: "TN-CH-2013-092441",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 94, leadTimeDays: 10, qualityRating: 4.5, qualityComplaints12m: 1, repeatComplaints: false, financialStability: 4.3, complianceStatus: "compliant", notes: "Reliable fastener supplier across three vehicle programs." },
  },
  {
    id: "sup-kestrel", name: "Kestrel Polymer Solutions", contactName: "Meera Shah",
    contactEmail: "meera@kestrelpolymer.example", contactPhone: "+91 98980 20566",
    registration: "U25209GJ2017PTC107782", category: "Raw Materials", location: "Ahmedabad, Gujarat", status: "additional_documents", daysAgo: 18,
    gstNumber: "24AAECK1182D1Z1", licenseNumber: "GJ-AH-2017-107782", missingCerts: ["ISO 14001"],
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 72, leadTimeDays: 16, qualityRating: 3.2, qualityComplaints12m: 3, repeatComplaints: false, financialStability: 3.0, complianceStatus: "minor_issues", notes: "Environmental certificate is missing and complaint trend needs review." },
  },
  {
    id: "sup-orion", name: "Orion Brake Systems", contactName: "Nikhil Joshi",
    contactEmail: "nikhil@orionbrake.example", contactPhone: "+91 97650 61044",
    registration: "U29309PN2015PTC099310", category: "Spare Parts", location: "Pune, Maharashtra", status: "pending", daysAgo: 6,
    gstNumber: "27AAACO2291H1Z7", licenseNumber: "MH-PN-2015-099310",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 78, leadTimeDays: 15, qualityRating: 3.4, qualityComplaints12m: 2, repeatComplaints: false, financialStability: 3.5, complianceStatus: "minor_issues", notes: "Capacity is adequate; packaging defects need corrective action." },
  },
  {
    id: "sup-nexa", name: "Nexa Semiconductor Supply", contactName: "Asha Reddy",
    contactEmail: "asha@nexasemi.example", contactPhone: "+91 90000 19223",
    registration: "U31900TG2019PTC133590", category: "Electronic Components", location: "Hyderabad, Telangana", status: "approved", daysAgo: 212,
    gstNumber: "36AABCN5502R1Z6", licenseNumber: "TS-HY-2019-133590",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 96, leadTimeDays: 14, qualityRating: 4.7, qualityComplaints12m: 0, repeatComplaints: false, financialStability: 4.6, complianceStatus: "compliant", notes: "Audited Q3 2026 with zero critical findings." },
  },
  {
    id: "sup-trident", name: "Trident Metal Castings", contactName: "Vikram Desai",
    contactEmail: "vikram@tridentcastings.example", contactPhone: "+91 94430 81109",
    registration: "U27310TZ2012PTC080123", category: "Raw Materials", location: "Coimbatore, Tamil Nadu", status: "rejected", daysAgo: 53,
    gstNumber: "33AABCT1190M1Z9", licenseNumber: "TN-CB-2012-080123", licenseExpired: true,
    assessment: { deliveryCapacityMet: false, onTimeDeliveryRate: 58, leadTimeDays: 35, qualityRating: 2.1, qualityComplaints12m: 7, repeatComplaints: true, financialStability: 2.2, complianceStatus: "non_compliant", notes: "Rejected after expired licence and repeated safety non-conformances." },
  },
  {
    id: "sup-helix", name: "Helix Wire & Cable", contactName: "Pooja Kulkarni",
    contactEmail: "pooja@helixwire.example", contactPhone: "+91 88880 45520",
    registration: "U31300MH2020PTC144912", category: "Electronic Components", location: "Nashik, Maharashtra", status: "pending", daysAgo: 3,
    gstNumber: "27AAACH8842P1Z3", licenseNumber: "MH-NS-2020-144912",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 91, leadTimeDays: 11, qualityRating: 4.2, qualityComplaints12m: 1, repeatComplaints: false, financialStability: 4.0, complianceStatus: "compliant", notes: "Strong technical review; awaiting final procurement sign-off." },
  },
  {
    id: "sup-crestline", name: "Crestline Industrial Services", contactName: "Devika Nair",
    contactEmail: "devika@crestline.example", contactPhone: "+91 90220 77165",
    registration: "U74999KL2018PTC058219", category: "Other", location: "Kochi, Kerala", status: "pending", daysAgo: 12,
    gstNumber: "32AAACC6602E1Z5", licenseNumber: "KL-ER-2018-058219",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 79, leadTimeDays: 18, qualityRating: 3.5, qualityComplaints12m: 2, repeatComplaints: true, financialStability: 3.3, complianceStatus: "minor_issues", notes: "Two repeat packaging complaints in the last year." },
  },
  {
    id: "sup-axiom", name: "Axiom Rubber Technologies", contactName: "Rahul Verma",
    contactEmail: "rahul@axiomrubber.example", contactPhone: "+91 96500 28441",
    registration: "U25111DL2016PTC301178", category: "Raw Materials", location: "New Delhi, Delhi", status: "approved", daysAgo: 176,
    gstNumber: "07AABCA4201N1Z0", licenseNumber: "DL-ND-2016-301178",
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 93, leadTimeDays: 13, qualityRating: 4.4, qualityComplaints12m: 1, repeatComplaints: false, financialStability: 4.2, complianceStatus: "compliant", notes: "Approved with quarterly quality review." },
  },
  {
    id: "sup-bluepeak", name: "BluePeak Sensors", contactName: "Ishaan Chatterjee",
    contactEmail: "ishaan@bluepeaksensors.example", contactPhone: "+91 98310 66204",
    registration: "U32110WB2019PTC132180", category: "Electronic Components", location: "Kolkata, West Bengal", status: "additional_documents", daysAgo: 15,
    gstNumber: "19AABCB3310G1Z4", licenseNumber: "WB-KO-2019-132182", unverifiedCerts: ["IATF 16949"],
    assessment: { deliveryCapacityMet: true, onTimeDeliveryRate: 74, leadTimeDays: 19, qualityRating: 3.2, qualityComplaints12m: 2, repeatComplaints: false, financialStability: 3.6, complianceStatus: "minor_issues", notes: "IATF certificate submitted; verification still pending." },
  },
];

export async function seedDatabase(
  raw: RawQuery,
  externalAuth?: { adminId: string; managerId: string },
): Promise<void> {
  const adminId = externalAuth?.adminId ?? randomUUID();
  const managerId = externalAuth?.managerId ?? randomUUID();
  const now = new Date();

  await raw(
    "INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, 'admin'), ($5, $6, $7, $8, 'manager')",
    [
      adminId, "Aarav Kapoor", "admin@supplyshield.demo", externalAuth ? "supabase-auth" : hashPassword("Admin123!"),
      managerId, "Nisha Sharma", "manager@supplyshield.demo", externalAuth ? "supabase-auth" : hashPassword("Manager123!"),
    ],
  );
  await raw(
    "INSERT INTO risk_policies (id, version, config, updated_by) VALUES (1, $1, $2::jsonb, $3)",
    [DEFAULT_POLICY.version, JSON.stringify(DEFAULT_POLICY), adminId],
  );

  for (const supplier of SEED_SUPPLIERS) {
    const createdAt = new Date(now.getTime() - supplier.daysAgo * 86_400_000).toISOString();
    const documents = buildDocuments(supplier);
    const risk = evaluateRisk({ category: supplier.category, documents, assessment: supplier.assessment, asOf: now }, DEFAULT_POLICY);
    const assessmentId = randomUUID();
    const evaluationId = randomUUID();

    await raw(
      `INSERT INTO suppliers (
        id, name, contact_name, contact_email, contact_phone, registration_number,
        business_category, location, status, risk_level, risk_score, confidence,
        risk_summary, hard_gates, created_by, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16,$17)`,
      [
        supplier.id, supplier.name, supplier.contactName, supplier.contactEmail,
        supplier.contactPhone, supplier.registration, supplier.category, supplier.location,
        supplier.status, risk.level, risk.score, risk.confidence, risk.summary,
        JSON.stringify(risk.hardGates), managerId, createdAt, createdAt,
      ],
    );
    await raw(
      `INSERT INTO supplier_documents (
        supplier_id, gst_submitted, gst_number, gst_verified, gst_expiry,
        business_license_submitted, business_license_number, business_license_verified,
        business_license_expiry, certifications, updated_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)`,
      [
        supplier.id, documents.gstSubmitted, documents.gstNumber, documents.gstVerified,
        documents.gstExpiry, documents.businessLicenseSubmitted, documents.businessLicenseNumber,
        documents.businessLicenseVerified, documents.businessLicenseExpiry,
        JSON.stringify(documents.certifications), managerId,
      ],
    );
    await raw(
      `INSERT INTO assessments (
        id, supplier_id, delivery_capacity_met, on_time_delivery_rate, lead_time_days,
        quality_rating, quality_complaints_12m, repeat_complaints, financial_stability,
        compliance_status, notes, created_by, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        assessmentId, supplier.id, supplier.assessment.deliveryCapacityMet,
        supplier.assessment.onTimeDeliveryRate, supplier.assessment.leadTimeDays,
        supplier.assessment.qualityRating, supplier.assessment.qualityComplaints12m,
        supplier.assessment.repeatComplaints, supplier.assessment.financialStability,
        supplier.assessment.complianceStatus, supplier.assessment.notes ?? "", managerId, createdAt,
      ],
    );
    await raw(
      `INSERT INTO risk_evaluations (
        id, supplier_id, assessment_id, score, level, confidence, factors, signals,
        hard_gates, summary, policy_version, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11,$12)`,
      [
        evaluationId, supplier.id, assessmentId, risk.score, risk.level, risk.confidence,
        JSON.stringify(risk.factors), JSON.stringify(risk.signals), JSON.stringify(risk.hardGates),
        risk.summary, risk.policyVersion, createdAt,
      ],
    );

    const baseEvent = randomUUID();
    await raw(
      "INSERT INTO workflow_events (id, supplier_id, actor_id, action, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
      [baseEvent, supplier.id, managerId, "supplier_registered", "Supplier registered through onboarding workflow.", createdAt],
    );

    if (supplier.status === "approved") {
      await raw(
        "INSERT INTO workflow_events (id, supplier_id, actor_id, action, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
        [randomUUID(), supplier.id, managerId, "approved", "Risk review completed and supplier approved.", new Date(now.getTime() - Math.max(1, supplier.daysAgo - 4) * 86_400_000).toISOString()],
      );
    } else if (supplier.status === "rejected") {
      await raw(
        "INSERT INTO workflow_events (id, supplier_id, actor_id, action, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
        [randomUUID(), supplier.id, managerId, "rejected", "Rejected due to expired licence and failed compliance review.", new Date(now.getTime() - Math.max(1, supplier.daysAgo - 5) * 86_400_000).toISOString()],
      );
    } else if (supplier.status === "additional_documents") {
      await raw(
        "INSERT INTO workflow_events (id, supplier_id, actor_id, action, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
        [randomUUID(), supplier.id, managerId, "documents_requested", "Please provide the missing or unverified compliance evidence.", new Date(now.getTime() - Math.max(1, supplier.daysAgo - 3) * 86_400_000).toISOString()],
      );
    }
  }
}

export async function bootstrapDatabase(raw: RawQuery, externalAdminId?: string): Promise<void> {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) {
    throw new Error("Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (minimum 8 characters) when SEED_DEMO_DATA=false.");
  }
  const adminId = randomUUID();
  await raw(
    "INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, 'admin')",
    [externalAdminId ?? adminId, "System Administrator", email, externalAdminId ? "supabase-auth" : hashPassword(password)],
  );
  await raw(
    "INSERT INTO risk_policies (id, version, config, updated_by) VALUES (1, $1, $2::jsonb, $3)",
    [DEFAULT_POLICY.version, JSON.stringify(DEFAULT_POLICY), externalAdminId ?? adminId],
  );
}

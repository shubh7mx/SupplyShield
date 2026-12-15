export type UserRole = "admin" | "manager";
export type RiskLevel = "low" | "medium" | "high";
export type SupplierStatus =
  | "pending"
  | "additional_documents"
  | "approved"
  | "rejected";
export type ComplianceStatus = "compliant" | "minor_issues" | "non_compliant" | "unassessed";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  csrfToken: string;
}

export interface Certification {
  name: string;
  submitted: boolean;
  verified: boolean;
  expiryDate?: string | null;
}

export interface SupplierDocuments {
  gstSubmitted: boolean;
  gstNumber?: string | null;
  gstVerified: boolean;
  gstExpiry?: string | null;
  businessLicenseSubmitted: boolean;
  businessLicenseNumber?: string | null;
  businessLicenseVerified: boolean;
  businessLicenseExpiry?: string | null;
  certifications: Certification[];
}

export interface SupplierAssessment {
  deliveryCapacityMet: boolean | null;
  onTimeDeliveryRate: number | null;
  leadTimeDays: number | null;
  qualityRating: number | null;
  qualityComplaints12m: number | null;
  repeatComplaints: boolean;
  financialStability: number | null;
  complianceStatus: ComplianceStatus;
  notes?: string | null;
}

export interface RiskPolicy {
  version: number;
  weights: {
    documentation: number;
    quality: number;
    delivery: number;
    financial: number;
  };
  thresholds: { lowMax: number; highMin: number };
  requiredCertifications: Record<string, string[]>;
}

export const DEFAULT_POLICY: RiskPolicy = {
  version: 1,
  weights: { documentation: 35, quality: 25, delivery: 20, financial: 20 },
  thresholds: { lowMax: 30, highMin: 60 },
  requiredCertifications: {
    "Raw Materials": ["ISO 9001", "ISO 14001"],
    "Spare Parts": ["ISO 9001", "IATF 16949"],
    "Electronic Components": ["ISO 9001", "IATF 16949", "RoHS"],
    Other: ["ISO 9001"],
  },
};

export const BUSINESS_CATEGORIES = [
  "Raw Materials",
  "Spare Parts",
  "Electronic Components",
  "Other",
] as const;

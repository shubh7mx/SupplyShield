import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
});

export const supplierCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email().max(200),
  contactPhone: z.string().trim().min(6).max(30),
  registrationNumber: z.string().trim().min(5).max(80),
  businessCategory: z.enum(["Raw Materials", "Spare Parts", "Electronic Components", "Other"]),
  location: z.string().trim().min(2).max(120),
});

const certificationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  submitted: z.boolean(),
  verified: z.boolean(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const documentsUpdateSchema = z.object({
  gstSubmitted: z.boolean(),
  gstNumber: z.string().trim().max(40),
  gstVerified: z.boolean(),
  gstExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  businessLicenseSubmitted: z.boolean(),
  businessLicenseNumber: z.string().trim().max(80),
  businessLicenseVerified: z.boolean(),
  businessLicenseExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  certifications: z.array(certificationSchema).max(20),
});

export const assessmentUpdateSchema = z.object({
  deliveryCapacityMet: z.boolean(),
  onTimeDeliveryRate: z.number().int().min(0).max(100),
  leadTimeDays: z.number().int().min(0).max(365),
  qualityRating: z.number().min(1).max(5),
  qualityComplaints12m: z.number().int().min(0).max(999),
  repeatComplaints: z.boolean(),
  financialStability: z.number().min(1).max(5),
  complianceStatus: z.enum(["compliant", "minor_issues", "non_compliant"]),
  notes: z.string().trim().max(1500),
});

export const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected", "request_documents"]),
  comment: z.string().trim().min(3).max(1200),
  overrideReason: z.string().trim().max(1200).optional().default(""),
  requestedItems: z.array(z.string().trim().min(1).max(120)).max(12).optional().default([]),
});

export const userUpdateSchema = z.object({
  role: z.enum(["admin", "manager"]).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => value.role !== undefined || value.isActive !== undefined, {
  message: "Provide a role or active status change.",
});

export const policyUpdateSchema = z.object({
  weights: z.object({
    documentation: z.number().min(0).max(100),
    quality: z.number().min(0).max(100),
    delivery: z.number().min(0).max(100),
    financial: z.number().min(0).max(100),
  }),
  thresholds: z.object({
    lowMax: z.number().int().min(1).max(98),
    highMin: z.number().int().min(2).max(100),
  }),
  requiredCertifications: z.record(z.string(), z.array(z.string().trim().min(1).max(80)).max(12)),
});

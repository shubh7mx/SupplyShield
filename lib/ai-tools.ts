import type { NextRequest } from "next/server";
import { z } from "zod";
import { getClientIp } from "./auth";
import { getDashboardData, getSupplierDetail, listSuppliers } from "./data";
import { getRiskPolicy } from "./risk-service";
import { createSupplier } from "./suppliers";
import { supplierCreateSchema } from "./validation";
import type { SessionUser } from "./types";

export const AI_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_dashboard_summary",
      description: "Get live supplier portfolio metrics, risk distribution, category summary, and suppliers requiring attention.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "search_suppliers",
      description: "Search and filter suppliers by name, registration number, location, category, risk level, or approval status.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Supplier name, registration number, location, or contact name" },
          category: { type: "string", enum: ["Raw Materials", "Spare Parts", "Electronic Components", "Other"] },
          riskLevel: { type: "string", enum: ["low", "medium", "high"] },
          status: { type: "string", enum: ["pending", "additional_documents", "approved", "rejected"] },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_supplier_details",
      description: "Get a supplier's verified documents, assessment, risk score breakdown, hard gates, explanation, and recent timeline. Provide supplierId or supplierName.",
      parameters: {
        type: "object",
        properties: {
          supplierId: { type: "string", description: "Exact supplier ID when known" },
          supplierName: { type: "string", description: "Supplier name or partial name" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_action_queue",
      description: "List suppliers requiring procurement action: pending reviews, additional document requests, and open high-risk suppliers.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_risk_policy",
      description: "Get the active risk model weights, thresholds, and mandatory certification requirements by supplier category.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "register_supplier",
      description: "Register a new supplier after all required identity and location fields are available. The risk engine immediately evaluates the new supplier.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          contactName: { type: "string" },
          contactEmail: { type: "string" },
          contactPhone: { type: "string" },
          registrationNumber: { type: "string" },
          businessCategory: { type: "string", enum: ["Raw Materials", "Spare Parts", "Electronic Components", "Other"] },
          location: { type: "string" },
        },
        required: ["name", "contactName", "contactEmail", "contactPhone", "registrationNumber", "businessCategory", "location"],
      },
    },
  },
] as const;

const emptyArgs = z.object({}).passthrough();
const searchArgs = z.object({
  query: z.string().max(120).optional(),
  category: z.enum(["Raw Materials", "Spare Parts", "Electronic Components", "Other"]).optional(),
  riskLevel: z.enum(["low", "medium", "high"]).optional(),
  status: z.enum(["pending", "additional_documents", "approved", "rejected"]).optional(),
});
const detailArgs = z.object({
  supplierId: z.string().max(100).optional(),
  supplierName: z.string().max(120).optional(),
});

export interface ToolExecution {
  ok: boolean;
  data?: unknown;
  error?: string;
  summary: string;
}

export async function executeAiTool(
  name: string,
  rawArguments: string,
  user: SessionUser,
  request: NextRequest,
): Promise<ToolExecution> {
  let args: unknown;
  try {
    args = rawArguments.trim() ? JSON.parse(rawArguments) : {};
  } catch {
    return { ok: false, error: "Tool arguments were not valid JSON.", summary: `${name} failed: invalid arguments` };
  }

  try {
    if (name === "get_dashboard_summary") {
      emptyArgs.parse(args);
      const data = await getDashboardData();
      return {
        ok: true,
        data: {
          metrics: data.metrics,
          riskDistribution: data.riskDistribution,
          categories: data.categories,
          attention: data.attention.map((supplier) => ({
            id: supplier.id, name: supplier.name, risk: supplier.riskLevel, score: supplier.riskScore,
            status: supplier.status, gates: supplier.hardGates,
          })),
        },
        summary: `Loaded portfolio summary: ${data.metrics.total} suppliers, ${data.metrics.highRisk} open high risk`,
      };
    }

    if (name === "search_suppliers") {
      const parsed = searchArgs.parse(args);
      const results = await listSuppliers({
        q: parsed.query,
        category: parsed.category,
        risk: parsed.riskLevel,
        status: parsed.status,
        limit: 25,
      });
      return {
        ok: true,
        data: results.map((supplier) => ({
          id: supplier.id, name: supplier.name, category: supplier.businessCategory,
          location: supplier.location, status: supplier.status, riskLevel: supplier.riskLevel,
          riskScore: supplier.riskScore, confidence: supplier.confidence, hardGates: supplier.hardGates,
        })),
        summary: `Found ${results.length} supplier${results.length === 1 ? "" : "s"}`,
      };
    }

    if (name === "get_supplier_details") {
      const parsed = detailArgs.parse(args);
      if (!parsed.supplierId && !parsed.supplierName) {
        return { ok: false, error: "Provide supplierId or supplierName.", summary: "Supplier lookup failed" };
      }
      let supplierId = parsed.supplierId;
      if (!supplierId && parsed.supplierName) {
        const matches = await listSuppliers({ q: parsed.supplierName, limit: 5 });
        supplierId = matches[0]?.id;
      }
      if (!supplierId) {
        return { ok: false, error: "No matching supplier was found.", summary: "Supplier not found" };
      }
      const detail = await getSupplierDetail(supplierId);
      if (!detail) {
        return { ok: false, error: "Supplier not found.", summary: "Supplier not found" };
      }
      return {
        ok: true,
        data: {
          id: detail.id, name: detail.name, category: detail.businessCategory, location: detail.location,
          contact: { name: detail.contactName, email: detail.contactEmail, phone: detail.contactPhone },
          status: detail.status, risk: { level: detail.riskLevel, score: detail.riskScore, confidence: detail.confidence, summary: detail.riskSummary },
          hardGates: detail.hardGates, factors: detail.factors, signals: detail.signals,
          documents: detail.documents, assessment: detail.assessment,
          recentTimeline: detail.timeline.slice(0, 5),
        },
        summary: `Loaded ${detail.name} (${detail.riskLevel} risk, ${detail.riskScore}/100)`,
      };
    }

    if (name === "list_action_queue") {
      emptyArgs.parse(args);
      const suppliers = await listSuppliers({ limit: 200 });
      const queue = suppliers
        .filter((supplier) => supplier.status === "pending" || supplier.status === "additional_documents" || (supplier.riskLevel === "high" && supplier.status !== "rejected"))
        .sort((a, b) => b.riskScore - a.riskScore)
        .map((supplier) => ({
          id: supplier.id, name: supplier.name, status: supplier.status, riskLevel: supplier.riskLevel,
          riskScore: supplier.riskScore, gates: supplier.hardGates, updatedAt: supplier.updatedAt,
        }));
      return {
        ok: true,
        data: queue,
        summary: `Loaded ${queue.length} action item${queue.length === 1 ? "" : "s"}`,
      };
    }

    if (name === "get_risk_policy") {
      emptyArgs.parse(args);
      return {
        ok: true,
        data: await getRiskPolicy(),
        summary: "Loaded active risk policy",
      };
    }

    if (name === "register_supplier") {
      const parsed = supplierCreateSchema.parse(args);
      const id = await createSupplier(parsed, user.id, {
        source: "ai_tool",
        ipAddress: getClientIp(request),
      });
      const detail = await getSupplierDetail(id);
      return {
        ok: true,
        data: { id, name: parsed.name, riskLevel: detail?.riskLevel, riskScore: detail?.riskScore, gates: detail?.hardGates },
        summary: `Registered ${parsed.name} and calculated initial ${detail?.riskLevel ?? "high"} risk`,
      };
    }

    return { ok: false, error: `Unknown tool: ${name}`, summary: `${name} is not available` };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Tool execution failed.",
      summary: `${name} failed`,
    };
  }
}

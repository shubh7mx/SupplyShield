import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/auth";
import { authorizeApi, parseBody } from "@/lib/api-helpers";
import { query } from "@/lib/db";
import { updateRiskPolicy } from "@/lib/data";
import { getRiskPolicy, evaluateSupplier } from "@/lib/risk-service";
import { validatePolicy } from "@/lib/risk";
import { policyUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, { roles: ["admin"], csrf: false });
  if ("error" in auth) return auth.error;
  return NextResponse.json({ policy: await getRiskPolicy() });
}

export async function PUT(request: NextRequest) {
  const auth = await authorizeApi(request, { roles: ["admin"], csrf: true });
  if ("error" in auth) return auth.error;
  const parsed = await parseBody(request, policyUpdateSchema);
  if ("error" in parsed) return parsed.error;
  const current = await getRiskPolicy();
  const candidate = { ...current, ...parsed.data };
  try {
    validatePolicy(candidate);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid risk policy." }, { status: 400 });
  }

  const previousVersion = current.version;
  const saved = await updateRiskPolicy(candidate, auth.user.id);
  const supplierRows = await query<{ id: string }>("SELECT id FROM suppliers");
  for (const supplier of supplierRows) {
    await evaluateSupplier(supplier.id);
  }
  await writeAudit({
    actorId: auth.user.id,
    action: "risk_policy_updated",
    entityType: "risk_policy",
    entityId: "1",
    metadata: { previousVersion, newVersion: saved.version, weights: saved.weights, thresholds: saved.thresholds },
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ ok: true, policy: saved, reevaluated: supplierRows.length });
}

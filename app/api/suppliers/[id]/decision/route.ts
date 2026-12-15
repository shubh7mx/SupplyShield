import { NextResponse, type NextRequest } from "next/server";
import { getClientIp } from "@/lib/auth";
import { authorizeApi, parseBody } from "@/lib/api-helpers";
import { recordSupplierDecision } from "@/lib/suppliers";
import { decisionSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, { roles: ["manager"], csrf: true });
  if ("error" in auth) return auth.error;
  const parsed = await parseBody(request, decisionSchema);
  if ("error" in parsed) return parsed.error;
  const { id } = await context.params;
  try {
    const result = await recordSupplierDecision(id, parsed.data, auth.user.id, getClientIp(request));
    return NextResponse.json({ ok: true, status: result.status });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to record decision." }, { status: 400 });
  }
}

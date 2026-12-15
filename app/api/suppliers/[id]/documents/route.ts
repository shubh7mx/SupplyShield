import { NextResponse, type NextRequest } from "next/server";
import { getClientIp } from "@/lib/auth";
import { authorizeApi, parseBody } from "@/lib/api-helpers";
import { updateSupplierDocuments } from "@/lib/suppliers";
import { documentsUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, { csrf: true });
  if ("error" in auth) return auth.error;
  const parsed = await parseBody(request, documentsUpdateSchema);
  if ("error" in parsed) return parsed.error;
  const { id } = await context.params;
  try {
    const risk = await updateSupplierDocuments(id, parsed.data, auth.user.id, getClientIp(request));
    return NextResponse.json({ ok: true, risk: { score: risk.score, level: risk.level, confidence: risk.confidence, summary: risk.summary } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update documents." }, { status: 400 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { authorizeApi } from "@/lib/api-helpers";
import { getSupplierDetail } from "@/lib/data";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, { csrf: false });
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const supplier = await getSupplierDetail(id);
  if (!supplier) return NextResponse.json({ error: "Supplier not found." }, { status: 404 });
  return NextResponse.json({ supplier });
}

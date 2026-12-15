import { NextResponse, type NextRequest } from "next/server";
import { authorizeApi, parseBody } from "@/lib/api-helpers";
import { listSuppliers } from "@/lib/data";
import { createSupplier } from "@/lib/suppliers";
import { supplierCreateSchema } from "@/lib/validation";
import { getClientIp } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, { csrf: false });
  if ("error" in auth) return auth.error;
  const search = request.nextUrl.searchParams;
  const suppliers = await listSuppliers({
    q: search.get("q") ?? undefined,
    category: search.get("category") ?? undefined,
    risk: search.get("risk") ?? undefined,
    status: search.get("status") ?? undefined,
  });
  return NextResponse.json({ suppliers });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, { csrf: true });
  if ("error" in auth) return auth.error;
  const parsed = await parseBody(request, supplierCreateSchema);
  if ("error" in parsed) return parsed.error;
  try {
    const id = await createSupplier(parsed.data, auth.user.id, { source: "web", ipAddress: getClientIp(request) });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create supplier.";
    if (/unique|duplicate/i.test(message)) {
      return NextResponse.json({ error: "A supplier with this registration number already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

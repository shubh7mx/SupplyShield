import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/audit";
import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  deleteSession,
  getClientIp,
  getSession,
  isValidCsrf,
} from "@/lib/auth";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await getSession();
  if (user && !isValidCsrf(request, user)) {
    return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
  }
  if (isSupabaseAuthConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } else {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    await deleteSession(token);
  }
  if (user) {
    await writeAudit({ actorId: user.id, action: "logout", entityType: "auth", ipAddress: getClientIp(request) });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", maxAge: 0, path: "/" });
  response.cookies.set(CSRF_COOKIE, "", { httpOnly: false, sameSite: "lax", maxAge: 0, path: "/" });
  return response;
}

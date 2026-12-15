import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { writeAudit } from "@/lib/audit";
import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  createCsrfToken,
  createSession,
  csrfCookieOptions,
  getClientIp,
  sessionCookieOptions,
} from "@/lib/auth";
import { getDb, query } from "@/lib/db";
import { verifyPassword } from "@/lib/passwords";
import { checkRateLimit, clearRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import type { UserRole } from "@/lib/types";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const limitKey = `login:${ip}:${email}`;
  const rate = checkRateLimit(limitKey, 5, 10 * 60 * 1000);
  if (!rate.allowed) {
    await writeAudit({ action: "login_rate_limited", entityType: "auth", metadata: { email }, ipAddress: ip });
    return NextResponse.json(
      { error: "Too many login attempts. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  // Initializes the schema and Supabase Auth demo/bootstrap profiles on first use.
  await getDb();

  type ProfileRow = {
    id: string;
    email: string;
    role: UserRole;
    is_active: boolean;
  };

  if (isSupabaseAuthConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: parsed.data.password });
    if (error || !data.user) {
      await writeAudit({ action: "login_failed", entityType: "auth", metadata: { email, provider: "supabase" }, ipAddress: ip });
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const rows = await query<ProfileRow>(
      "SELECT id, email, role, is_active FROM users WHERE id = $1 LIMIT 1",
      [data.user.id],
    );
    const profile = rows[0];
    if (!profile || !profile.is_active) {
      await supabase.auth.signOut();
      await writeAudit({ actorId: data.user.id, action: "login_profile_denied", entityType: "auth", metadata: { email, provider: "supabase" }, ipAddress: ip });
      return NextResponse.json({ error: "This account is not active in the procurement workspace." }, { status: 403 });
    }
    clearRateLimit(limitKey);
    const csrfToken = createCsrfToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const cookieStore = await cookies();
    cookieStore.set(CSRF_COOKIE, csrfToken, csrfCookieOptions(expiresAt));
    await writeAudit({ actorId: profile.id, action: "login_succeeded", entityType: "auth", metadata: { role: profile.role, provider: "supabase" }, ipAddress: ip });
    return NextResponse.json({ ok: true, role: profile.role, redirect: "/dashboard" });
  }

  const rows = await query<ProfileRow & { password_hash: string }>(
    "SELECT id, email, password_hash, role, is_active FROM users WHERE LOWER(email) = $1 LIMIT 1",
    [email],
  );
  const user = rows[0];
  if (!user || !user.is_active || !verifyPassword(parsed.data.password, user.password_hash)) {
    await writeAudit({ action: "login_failed", entityType: "auth", metadata: { email }, ipAddress: ip });
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }

  clearRateLimit(limitKey);
  const session = await createSession(user.id);
  await writeAudit({ actorId: user.id, action: "login_succeeded", entityType: "auth", metadata: { role: user.role }, ipAddress: ip });
  const response = NextResponse.json({
    ok: true,
    role: user.role,
    redirect: "/dashboard",
  });
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  response.cookies.set(CSRF_COOKIE, session.csrfToken, csrfCookieOptions(session.expiresAt));
  return response;
}

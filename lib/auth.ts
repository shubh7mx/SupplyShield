import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { cache } from "react";
import { query } from "./db";
import { isSupabaseAuthConfigured } from "./supabase/config";
import { createSupabaseServerClient } from "./supabase/server";
import type { SessionUser, UserRole } from "./types";

export const SESSION_COOKIE = "supply_session";
export const CSRF_COOKIE = "supply_csrf";
const SESSION_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function createCsrfToken(): string {
  return randomBytes(24).toString("base64url");
}

export function getClientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || "local";
}

export async function createSession(userId: string): Promise<{
  token: string;
  csrfToken: string;
  expiresAt: Date;
}> {
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await query(
    "INSERT INTO sessions (id, user_id, csrf_token, expires_at) VALUES ($1, $2, $3, $4)",
    [hashToken(token), userId, csrfToken, expiresAt.toISOString()],
  );
  return { token, csrfToken, expiresAt };
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await query("DELETE FROM sessions WHERE id = $1", [hashToken(token)]);
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    expires: expiresAt,
    path: "/",
  };
}

export function csrfCookieOptions(expiresAt: Date) {
  return {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    expires: expiresAt,
    path: "/",
  };
}

async function getSessionUncached(): Promise<SessionUser | null> {
  const store = await cookies();

  if (isSupabaseAuthConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getClaims();
    const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
    if (error || !userId) return null;
    const rows = await query<{
      id: string;
      name: string;
      email: string;
      role: UserRole;
    }>(
      "SELECT id, name, email, role FROM users WHERE id = $1 AND is_active = TRUE LIMIT 1",
      [userId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      csrfToken: store.get(CSRF_COOKIE)?.value ?? "",
    };
  }

  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await query<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    csrf_token: string;
  }>(
    `SELECT u.id, u.name, u.email, u.role, s.csrf_token
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = $1 AND s.expires_at > NOW() AND u.is_active = TRUE
     LIMIT 1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    csrfToken: row.csrf_token,
  };
}

export const getSession = cache(getSessionUncached);

export async function requireUser(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

export function isValidCsrf(request: NextRequest, user: SessionUser): boolean {
  const header = request.headers.get("x-csrf-token") ?? "";
  const expected = user.csrfToken;
  if (header.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(header), Buffer.from(expected));
  } catch {
    return false;
  }
}

import { NextResponse, type NextRequest } from "next/server";
import type { ZodType } from "zod";
import { getSession, isValidCsrf } from "./auth";
import type { SessionUser, UserRole } from "./types";

export function apiError(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function authorizeApi(
  request: NextRequest,
  options: { roles?: UserRole[]; csrf?: boolean } = {},
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const user = await getSession();
  if (!user) return { error: apiError("Authentication required.", 401) };
  if (options.csrf !== false && !isValidCsrf(request, user)) {
    return { error: apiError("Invalid or missing CSRF token.", 403) };
  }
  if (options.roles && !options.roles.includes(user.role)) {
    return { error: apiError("You do not have permission to perform this action.", 403) };
  }
  return { user };
}

export async function parseBody<T>(
  request: NextRequest,
  schema: ZodType<T>,
): Promise<{ data: T } | { error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { error: apiError("Invalid JSON request body.", 400) };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    return {
      error: apiError("Please check the submitted fields.", 400, {
        fields: result.error.flatten().fieldErrors,
      }),
    };
  }
  return { data: result.data };
}

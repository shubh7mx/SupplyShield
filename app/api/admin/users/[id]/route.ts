import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/auth";
import { authorizeApi, parseBody } from "@/lib/api-helpers";
import { query } from "@/lib/db";
import { userUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, { roles: ["admin"], csrf: true });
  if ("error" in auth) return auth.error;
  const parsed = await parseBody(request, userUpdateSchema);
  if ("error" in parsed) return parsed.error;
  const { id } = await context.params;

  const targetRows = await query<{ id: string; role: string; is_active: boolean; name: string }>(
    "SELECT id, role, is_active, name FROM users WHERE id = $1 LIMIT 1",
    [id],
  );
  const target = targetRows[0];
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (target.id === auth.user.id && parsed.data.isActive === false) {
    return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
  }
  const removesAdmin = target.role === "admin" && (parsed.data.role === "manager" || parsed.data.isActive === false);
  if (removesAdmin) {
    const activeAdmins = await query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM users WHERE role = 'admin' AND is_active = TRUE",
    );
    if (Number(activeAdmins[0]?.count ?? 0) <= 1) {
      return NextResponse.json({ error: "At least one active administrator must remain." }, { status: 400 });
    }
  }

  const role = parsed.data.role ?? target.role;
  const isActive = parsed.data.isActive ?? target.is_active;
  await query("UPDATE users SET role = $1, is_active = $2 WHERE id = $3", [role, isActive, id]);
  if (!isActive) await query("DELETE FROM sessions WHERE user_id = $1", [id]);
  await writeAudit({
    actorId: auth.user.id,
    action: "user_updated",
    entityType: "user",
    entityId: id,
    metadata: { userName: target.name, role, isActive },
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ ok: true });
}

import { AdminConsole } from "@/components/AdminConsole";
import { requireAdmin } from "@/lib/auth";
import { getAdminData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireAdmin();
  const data = await getAdminData();
  return (
    <AdminConsole
      currentUserId={user.id}
      policy={data.policy}
      users={data.users.map((row) => ({
        id: row.id, name: row.name, email: row.email, role: row.role as "admin" | "manager",
        isActive: Boolean(row.is_active), createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      }))}
      audits={data.audits.map((row) => ({
        id: row.id, action: row.action, entityType: row.entity_type, entityId: row.entity_id,
        metadata: (typeof row.metadata === "object" && row.metadata !== null ? row.metadata : {}) as Record<string, unknown>,
        ipAddress: row.ip_address, actorName: row.actor_name,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      }))}
      supplierCount={data.suppliers.length}
    />
  );
}

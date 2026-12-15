import { createSupabaseAdminClient } from "./admin";

export async function ensureSupabaseUser(input: {
  email: string;
  password: string;
  name: string;
}): Promise<string> {
  const admin = createSupabaseAdminClient();
  const email = input.email.trim().toLowerCase();
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw new Error(`Unable to inspect Supabase Auth users: ${listed.error.message}`);
  const existing = listed.data.users.find((user) => user.email?.toLowerCase() === email);
  if (existing) return existing.id;

  const created = await admin.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { name: input.name, app: "supplyshield" },
  });
  if (created.error || !created.data.user) {
    throw new Error(`Unable to create Supabase Auth user ${email}: ${created.error?.message ?? "unknown error"}`);
  }
  return created.data.user.id;
}

import { SCHEMA_STATEMENTS } from "./database-schema";
import { getRawDb } from "./db-connection";
import { bootstrapDatabase, seedDatabase } from "./seed";
import { isSupabaseAuthConfigured } from "./supabase/config";
import { ensureSupabaseUser } from "./supabase/provision";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

declare global {
  // eslint-disable-next-line var-declared
  var __supplyshieldDb: Promise<Query> | undefined;
}

async function initializeDb(): Promise<Query> {
  const raw = await getRawDb();
  const [schema] = await raw<{ table_count: number; rls_ready: boolean }>(`
    SELECT (
      COUNT(*)
    )::int AS table_count,
    COALESCE(BOOL_AND(c.relrowsecurity), FALSE) AS rls_ready
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN (
        'users', 'sessions', 'risk_policies', 'suppliers', 'supplier_documents',
        'assessments', 'risk_evaluations', 'workflow_events', 'audit_logs'
      )
  `);
  if (Number(schema?.table_count ?? 0) < 9) {
    for (const statement of SCHEMA_STATEMENTS) {
      await raw(statement);
    }
  } else if (!schema?.rls_ready) {
    for (const statement of SCHEMA_STATEMENTS.filter((item) => item.includes("ENABLE ROW LEVEL SECURITY"))) {
      await raw(statement);
    }
  }

  const [state] = await raw<{ policy_count: string; user_count: string }>(`
    SELECT
      (SELECT COUNT(*) FROM risk_policies)::text AS policy_count,
      (SELECT COUNT(*) FROM users)::text AS user_count
  `);
  if (Number(state?.policy_count ?? 0) === 0 && Number(state?.user_count ?? 0) === 0) {
    const useSupabaseAuth = isSupabaseAuthConfigured();
    if (process.env.SEED_DEMO_DATA === "false") {
      const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
      const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
      const externalAdminId = useSupabaseAuth && email && password
        ? await ensureSupabaseUser({ email, password, name: "System Administrator" })
        : undefined;
      await bootstrapDatabase(raw, externalAdminId);
    } else if (useSupabaseAuth) {
      const [adminId, managerId] = await Promise.all([
        ensureSupabaseUser({ email: "admin@supplyshield.demo", password: "Admin123!", name: "Aarav Kapoor" }),
        ensureSupabaseUser({ email: "manager@supplyshield.demo", password: "Manager123!", name: "Nisha Sharma" }),
      ]);
      await seedDatabase(raw, { adminId, managerId });
    } else {
      await seedDatabase(raw);
    }
  }

  return raw;
}

export function getDb(): Promise<Query> {
  if (!globalThis.__supplyshieldDb) {
    const initialization = initializeDb();
    globalThis.__supplyshieldDb = initialization;
    initialization.catch(() => {
      if (globalThis.__supplyshieldDb === initialization) globalThis.__supplyshieldDb = undefined;
    });
  }
  return globalThis.__supplyshieldDb;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const db = await getDb();
  return db<T>(text, params);
}

export async function execute(text: string, params: unknown[] = []): Promise<void> {
  await query(text, params);
}

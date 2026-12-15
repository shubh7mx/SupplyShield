type RawQuery = <T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) => Promise<T[]>;

declare global {
  // eslint-disable-next-line var-declared
  var __supplyshieldRawDb: Promise<RawQuery> | undefined;
}

async function createRawDb(): Promise<RawQuery> {
  const forceLocalDb = process.env.FORCE_LOCAL_DB === "true";
  const databaseUrl = forceLocalDb ? undefined : process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(databaseUrl, {
      prepare: false,
      max: process.env.VERCEL ? 1 : 3,
      max_pipeline: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      query_timeout: 20,
    });
    return async <T>(text: string, params: unknown[] = []) => {
      const rows = await sql.unsafe(text, params as never[]);
      return Array.from(rows) as unknown as T[];
    };
  }

  const [{ PGlite }, { default: path }, { default: fs }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("node:path"),
    import("node:fs"),
  ]);
  const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(path.dirname(dataDir), { recursive: true });
  const pg = new PGlite(dataDir);
  await pg.waitReady;

  return async <T>(text: string, params: unknown[] = []) => {
    const result = await pg.query<T>(text, params);
    return result.rows;
  };
}

export function getRawDb(): Promise<RawQuery> {
  if (!globalThis.__supplyshieldRawDb) {
    const initialization = createRawDb();
    globalThis.__supplyshieldRawDb = initialization;
    initialization.catch(() => {
      if (globalThis.__supplyshieldRawDb === initialization) globalThis.__supplyshieldRawDb = undefined;
    });
  }
  return globalThis.__supplyshieldRawDb;
}

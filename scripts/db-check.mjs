import fs from "node:fs";
import postgres from "postgres";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.trimStart().startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
    }),
);

const sql = postgres(env.DATABASE_URL, { prepare: false, max: 1, connect_timeout: 10 });
try {
  const rows = await sql`
    select current_user as user,
           current_database() as database,
           version() as version,
           (select count(*) from suppliers)::int as supplier_count,
           (select count(*) from users)::int as user_count
  `;
  console.log(`DB_OK user=${rows[0].user} database=${rows[0].database} version=${String(rows[0].version).split(" ")[1]} suppliers=${rows[0].supplier_count} users=${rows[0].user_count}`);
} catch (error) {
  console.log(`DB_ERROR code=${error.code ?? "unknown"} message=${error.message}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 1 });
}

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl === undefined || databaseUrl.trim() === "") throw new Error("DATABASE_URL is required");

const migrationsDirectory = join(process.cwd(), "infrastructure", "migrations");
const files = (await readdir(migrationsDirectory)).filter((file) => file.endsWith(".sql")).sort();
const pool = new Pool({ connectionString: databaseUrl });

try {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
  const migrationState = await pool.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM schema_migrations");
  const existingSchema = await pool.query<{ exists: boolean }>("SELECT to_regclass('public.simulation_state_checkpoints') IS NOT NULL AS exists");
  if (migrationState.rows[0]?.count === "0" && existingSchema.rows[0]?.exists) {
    await pool.query("INSERT INTO schema_migrations (filename) VALUES ('001_initial_schema.sql'), ('002_agent_lifecycle.sql'), ('003_family_and_position.sql'), ('004_current_state_checkpoint.sql') ON CONFLICT DO NOTHING");
  }
  for (const file of files) {
    const applied = await pool.query("SELECT 1 FROM schema_migrations WHERE filename = $1", [file]);
    if (applied.rowCount !== 0) {
      console.log(`Skipped ${file}`);
      continue;
    }
    const sql = await readFile(join(migrationsDirectory, file), "utf8");
    await pool.query("BEGIN");
    try {
      await pool.query(sql);
      await pool.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
      await pool.query("COMMIT");
    } catch (error) {
      await pool.query("ROLLBACK");
      throw error;
    }
    console.log(`Applied ${file}`);
  }
} finally {
  await pool.end();
}

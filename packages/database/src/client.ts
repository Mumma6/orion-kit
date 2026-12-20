import { Pool, type PoolClient } from "pg";
export function database(connectionString: string) {
  const pool = new Pool({
    connectionString,
    ssl: ["localhost", "127.0.0.1", "[::1]"].includes(new URL(connectionString).hostname)
      ? false
      : { rejectUnauthorized: true },
    max: 10,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
    options: "-c timezone=UTC",
  });
  pool.on("error", () => console.error(JSON.stringify({ event: "database.connection_error" })));
  return pool;
}
export async function transaction<T>(pool: Pool, work: (client: PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
export { Problem } from "@workspace/types/errors";

// Minimum compatible schema. Later additive migrations may already be present during rollout.
export async function ready(pool: Pool) {
  const result = await pool.query(
    "SELECT 1 FROM orion_versions WHERE file='004_customer_ownership.sql'",
  );
  return result.rowCount === 1;
}

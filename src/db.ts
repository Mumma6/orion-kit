import { Pool, type PoolClient } from "pg";
export function database(connectionString: string) {
  const pool = new Pool({
    connectionString,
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
export class Problem extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

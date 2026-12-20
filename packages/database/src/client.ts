import { Client } from "@neondatabase/serverless";
import { drizzle as neon } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as local } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";
import { isLoopback } from "./urls";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

// One scoped connection per invocation. Both drivers support interactive transactions.
export async function withDatabase<T>(url: string, run: (db: Database) => Promise<T>): Promise<T> {
  if (isLoopback(url)) {
    const client = postgres(url, { max: 1, connect_timeout: 5, connection: { timezone: "UTC" } });
    try {
      return await run(local(client, { schema }));
    } finally {
      await client.end();
    }
  }

  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    return await run(neon(client, { schema }));
  } finally {
    await client.end();
  }
}

export { localUrl } from "./urls";

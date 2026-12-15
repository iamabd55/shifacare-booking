import { Pool, type PoolClient } from "pg";

// Kept on globalThis so hot reload in development does not open new pools.
const store = globalThis as typeof globalThis & { clinicPool?: Pool };

export function db(): Pool {
  if (!store.clinicPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    const isLocal = ["127.0.0.1", "localhost"].includes(new URL(connectionString).hostname);
    // The local PGlite server accepts one connection at a time.
    store.clinicPool = new Pool({ connectionString, max: isLocal ? 1 : 5, ssl: isLocal ? false : true });
    store.clinicPool.on("error", (error) => console.error("Idle database connection failed:", error.message));
  }
  return store.clinicPool;
}

/** Runs fn in one transaction. Inside fn, use only the given client. */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

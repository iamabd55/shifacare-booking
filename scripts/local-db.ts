// A local Postgres (PGlite) for development on port 5433. Run with: npm run db:local
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

async function main() {
  const database = await PGlite.create(".pglite");
  await new PGLiteSocketServer({ db: database, port: 5433, host: "127.0.0.1" }).start();
  console.log("Local database listening on port 5433");
}
main().catch((error) => { console.error(error); process.exit(1); });

// Creates the tables, demo accounts and seed data. Run with: npm run db:setup
import { readFile } from "node:fs/promises";
import { db } from "../src/lib/db";
import { resetDemo, seedAccounts } from "../src/lib/seed";

async function main() {
  await db().query(await readFile("db/schema.sql", "utf8"));
  await seedAccounts();
  await resetDemo();
  await db().end();
  console.log("Database ready: 8 accounts, 3 doctors, 3 appointments.");
}
main().catch((error) => { console.error(error); process.exit(1); });

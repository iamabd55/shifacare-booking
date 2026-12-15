// Creates the tables, demo accounts and seed data. Run with: npm run db:setup
// npm run db:migrate updates the tables and accounts but keeps every appointment and chat.
import { readFile } from "node:fs/promises";
import { db } from "../src/lib/db";
import { resetDemo, seedAccounts } from "../src/lib/seed";

const keepData = process.argv.includes("--keep-data");

async function main() {
  await db().query(await readFile("db/schema.sql", "utf8"));
  await seedAccounts();
  if (!keepData) await resetDemo();
  await db().end();
  console.log(keepData ? "Tables and accounts updated. Appointments and chats kept." : "Database ready: 8 accounts, 3 doctors, 3 appointments.");
}
main().catch((error) => { console.error(error); process.exit(1); });

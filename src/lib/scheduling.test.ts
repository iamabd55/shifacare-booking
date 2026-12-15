// Runs against the local database only: npm run db:local, then npm test
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { readFile } from "node:fs/promises";

process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:5433/postgres";

let s: typeof import("./scheduling");
let database: typeof import("./db");
let seed: typeof import("./seed");
const ids: Record<string, string> = {};
const friday = { date: "2026-12-18", time: "11:00" };

before(async () => {
  [s, database, seed] = await Promise.all([import("./scheduling"), import("./db"), import("./seed")]);
  await database.db().query(await readFile("db/schema.sql", "utf8"));
  await seed.seedAccounts();
  for (const row of (await database.db().query("SELECT id, email FROM users")).rows) ids[row.email.split("@")[0]] = row.id;
});
beforeEach(() => seed.resetDemo());
after(() => database.db().end());

const book = (who: string, target = friday) =>
  s.createProposal(ids[who], { action: "book", doctorId: "nadia", appointmentId: null, target, language: "en" });
const moveBilal = async (target = friday) => {
  const [appointment] = await s.getMyAppointments(ids.bilal);
  return s.createProposal(ids.bilal, { action: "reschedule", doctorId: "nadia", appointmentId: appointment.id, target, language: "en" });
};

test("reset restores exactly the three seeds", async () => {
  await s.confirmProposal(ids.hira, (await book("hira")).id);
  await seed.resetDemo();
  const all = await s.listAllAppointments({});
  assert.deepEqual(all.map((a) => `${a.patientName} ${a.doctorId} ${a.date} ${a.time} ${a.status}`).sort(), [
    "Bilal Hassan nadia 2026-12-17 11:00 BOOKED", "Rabia Anwar amna 2026-12-17 11:00 BOOKED", "Usama Tariq kashif 2026-12-16 16:00 BOOKED",
  ]);
  assert.equal((await s.getMyAppointments(ids.hira)).length, 0);
});

test("a proposal changes nothing; confirming moves it, frees the old slot and logs it", async () => {
  const proposal = await moveBilal();
  assert.equal((await s.getMyAppointments(ids.bilal))[0].date, "2026-12-17");
  assert.equal((await s.confirmProposal(ids.bilal, proposal.id)).ok, true);
  assert.equal((await s.getMyAppointments(ids.bilal))[0].date, "2026-12-18");
  assert.deepEqual(await s.checkSlot("nadia", "2026-12-17", "11:00"), { ok: true });
  assert.deepEqual(await s.checkSlot("nadia", "2026-12-18", "11:00"), { ok: false, problem: "taken" });
  const [change] = (await s.listAllAppointments({ doctor: "nadia" }))[0].changes;
  assert.equal(change.action, "RESCHEDULED");
  assert.equal(change.old?.date, "2026-12-17");
  assert.equal(change.by, "Bilal Hassan (patient)");
});

test("two patients confirming one slot: exactly one wins", async () => {
  const [a, b] = [await book("hira"), await book("usama")];
  const results = await Promise.all([s.confirmProposal(ids.hira, a.id), s.confirmProposal(ids.usama, b.id)]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  const loser = results.find((r) => !r.ok);
  assert.equal(loser && !loser.ok && loser.problem, "taken");
});

test("double click books once", async () => {
  const { id } = await book("hira");
  const results = await Promise.all([s.confirmProposal(ids.hira, id), s.confirmProposal(ids.hira, id)]);
  assert.ok(results.every((r) => r.ok));
  assert.equal((await s.getMyAppointments(ids.hira)).length, 1);
});

test("cancelled, replaced and other patients' proposals cannot be confirmed", async () => {
  const first = await book("hira");
  assert.equal((await s.confirmProposal(ids.usama, first.id)).ok, false);
  const second = await book("hira", { date: "2026-12-18", time: "11:30" });
  assert.equal((await s.confirmProposal(ids.hira, first.id)).ok, false);
  assert.equal(await s.cancelProposal(ids.hira, second.id), true);
  assert.equal((await s.confirmProposal(ids.hira, second.id)).ok, false);
  assert.equal((await s.getMyAppointments(ids.hira)).length, 0);
});

test("schedule rules", async () => {
  const problem = async (doctor: "nadia" | "kashif" | "amna", date: string, time: string) => {
    const check = await s.checkSlot(doctor, date, time);
    return check.ok ? "ok" : check.problem;
  };
  assert.equal(await problem("nadia", "2026-12-19", "11:00"), "clinic_closed");
  assert.equal(await problem("kashif", "2026-12-22", "16:00"), "doctor_off");
  assert.equal(await problem("nadia", "2026-12-18", "12:30"), "ok");
  assert.equal(await problem("nadia", "2026-12-18", "13:00"), "outside_hours");
  assert.equal(await problem("nadia", "2026-12-18", "11:15"), "not_on_grid");
  assert.equal(await problem("nadia", "2026-12-14", "11:00"), "past");
  // Saving is blocked too, even if a bad proposal somehow exists.
  const bad = await book("hira", { date: "2026-12-19", time: "11:00" });
  assert.equal((await s.confirmProposal(ids.hira, bad.id)).ok, false);
});

test("alternatives are real free slots", async () => {
  assert.deepEqual((await s.findAlternatives("nadia", "2026-12-17", "11:00", 2)).map((x) => x.time), ["10:30", "11:30"]);
  const dentist = await s.findAlternatives("kashif", "2026-12-15", "16:00", 4);
  assert.deepEqual([...new Set(dentist.map((x) => x.date))], ["2026-12-16", "2026-12-18"]);
  assert.ok(!dentist.some((x) => x.date === "2026-12-16" && x.time === "16:00"));
});

test("the live schedule hides who booked a slot", async () => {
  const { days } = await s.getSchedule(ids.bilal);
  const at = (date: string, doctor: "nadia" | "kashif", time: string) =>
    days.find((d) => d.date === date)!.slots[doctor].find((x) => x.time === time);
  assert.deepEqual(at("2026-12-17", "nadia", "11:00"), { time: "11:00", status: "mine" });
  assert.deepEqual(at("2026-12-16", "kashif", "16:00"), { time: "16:00", status: "booked" });
  assert.equal(at("2026-12-18", "nadia", "11:00")?.status, "free");
  assert.equal(days.find((d) => d.date === "2026-12-19")!.slots.nadia.length, 0);
});

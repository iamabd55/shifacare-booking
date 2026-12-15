// Runs against the local database only: npm run db:local, then npm test
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { readFile } from "node:fs/promises";

process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:5433/postgres";

let proposeVisit: typeof import("./visits").proposeVisit;
let s: typeof import("./scheduling");
let database: typeof import("./db");
let seed: typeof import("./seed");
const ids: Record<string, string> = {};
const friday = { date: "2026-12-18", time: "11:00" };

before(async () => {
  [s, database, seed] = await Promise.all([import("./scheduling"), import("./db"), import("./seed")]);
  ({ proposeVisit } = await import("./visits"));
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

test("a foreign appointment is indistinguishable from a missing appointment", async () => {
  const [visit] = await s.getMyAppointments(ids.bilal);
  const missing = { status: 404, message: "Appointment not found." };
  await assert.rejects(s.getMyVisits(ids.hira, visit.id), missing);
  await assert.rejects(s.getMyVisits(ids.hira, crypto.randomUUID()), missing);
  await assert.rejects(proposeVisit(ids.hira, { action: "cancel", appointmentId: visit.id }), missing);
});

test("manual review uses the original doctor and records only confirmed changes", async () => {
  const [visit] = await s.getMyAppointments(ids.bilal);
  const move = await proposeVisit(ids.bilal, {
    action: "reschedule", doctorId: "kashif", appointmentId: visit.id, ...friday,
  });
  assert.equal(move.doctorId, visit.doctorId);
  assert.deepEqual(await s.getMyAppointments(ids.bilal), [visit]);
  assert.deepEqual((await s.getMyVisits(ids.bilal))[0].changes, []);
  assert.ok((await s.confirmProposal(ids.bilal, move.id)).ok);

  const cancel = await proposeVisit(ids.bilal, { action: "cancel", appointmentId: visit.id });
  assert.equal((await s.getMyAppointments(ids.bilal))[0].date, friday.date);
  assert.ok((await s.confirmProposal(ids.bilal, cancel.id)).ok);
  assert.deepEqual(await s.getMyAppointments(ids.bilal), []);
  const [past] = await s.getMyVisits(ids.bilal, visit.id);
  assert.equal(past.status, "CANCELLED");
  assert.equal(past.canChange, false);
  assert.deepEqual(past.changes.map((c) => [c.action, c.old, c.new]), [
    ["RESCHEDULED", { date: visit.date, time: visit.time }, friday],
    ["CANCELLED", friday, null],
  ]);
});

test("manual booking rejects a taken slot and offers real alternatives", async () => {
  const [visit] = await s.getMyAppointments(ids.bilal);
  const request = { action: "book", doctorId: visit.doctorId, date: visit.date, time: visit.time };
  await assert.rejects(proposeVisit(ids.hira, request), {
    status: 409, alternatives: await s.findAlternatives(visit.doctorId, visit.date, visit.time),
  });
  assert.equal(await s.getPendingProposal(ids.hira), null);
  const proposal = await proposeVisit(ids.hira, { ...request, ...friday });
  assert.deepEqual(await s.getMyAppointments(ids.hira), []);
  assert.ok((await s.confirmProposal(ids.hira, proposal.id)).ok);
  assert.equal((await s.getMyVisits(ids.hira))[0].changes[0].action, "BOOKED");
});

test("manual review rejects invalid, identical, busy and closed slots", async () => {
  const [visit] = await s.getMyAppointments(ids.bilal);
  const request = { action: "book", doctorId: "amna", date: visit.date, time: "11:30" };
  await assert.rejects(proposeVisit(ids.bilal, { ...request, patientId: ids.hira }), { status: 400 });
  await assert.rejects(proposeVisit(ids.bilal, { ...request, date: "2026-02-30" }), { status: 400 });
  await assert.rejects(proposeVisit(ids.bilal, { ...request, date: "2026-12-19" }), { status: 409 });
  await assert.rejects(proposeVisit(ids.bilal, {
    action: "reschedule", appointmentId: visit.id, date: visit.date, time: visit.time,
  }), { status: 409, message: "That’s already your appointment time." });
  const booked = await proposeVisit(ids.bilal, request);
  assert.ok((await s.confirmProposal(ids.bilal, booked.id)).ok);
  await assert.rejects(proposeVisit(ids.bilal, { ...request, doctorId: "nadia" }), {
    status: 409, message: "You already have an appointment at this time.",
  });
  await seed.resetDemo();
});

test("a doctor sees only their own patients, and other logins see nothing", async () => {
  const visits = await s.listDoctorAppointments(ids.nadia);
  assert.deepEqual(visits.map((v) => `${v.patientName} ${v.doctorId}`), ["Bilal Hassan nadia"]);
  for (const who of ["bilal", "reception"]) {
    await assert.rejects(s.listDoctorAppointments(ids[who]), { status: 403 });
  }
  await database.db().query("UPDATE users SET doctor_id = NULL WHERE id = $1", [ids.amna]);
  try {
    await assert.rejects(s.listDoctorAppointments(ids.amna), { status: 403 });
  } finally {
    await seed.seedAccounts();
  }
});

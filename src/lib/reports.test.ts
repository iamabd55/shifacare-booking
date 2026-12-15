import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { PDFDocument, PageSizes } from "pdf-lib";
import { dateAt, dateTime, weekday } from "./clinic";
import { db, withTransaction } from "./db";
import { reportPdf } from "./pdf";
import { analyseReport, analysisRequest, getReport, type AppointmentReport } from "./reports";
import type { SessionUser } from "./types";

process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:5433/postgres";

const sampleReport: AppointmentReport = {
  scope: "patient",
  clinicDate: dateAt(0),
  figures: { booked: 1, cancelled: 0, moved: 1, byDoctor: [], byDay: [], slots: { booked: 1, free: 12, days: [] } },
  visits: [{
    id: randomUUID(), patientName: "Sample Patient", doctorId: "nadia", doctorName: "Dr. Nadia Rehman",
    speciality: "General Physician", status: "BOOKED", reason: null, date: dateAt(1), time: "11:00",
    changes: [{
      id: randomUUID(), action: "RESCHEDULED", old: { date: dateAt(1), time: "10:00" },
      new: { date: dateAt(1), time: "11:00" }, by: "Sample Patient", at: new Date().toISOString(),
    }],
  }],
};

test("A4 PDF paginates long Unicode visit and change data", async () => {
  const visit = sampleReport.visits[0];
  const bytes = await reportPdf({
    ...sampleReport,
    visits: Array.from({ length: 55 }, () => ({
      ...visit,
      patientName: "日本語 🩺 " + "Very long names wrap. ".repeat(20),
      changes: [{ ...visit.changes[0], by: "مریض".repeat(130) }],
    })),
  });
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), "%PDF");
  const pdf = await PDFDocument.load(bytes);
  const { width, height } = pdf.getPage(0).getSize();
  assert.deepEqual([width, height], PageSizes.A4);
  assert.ok(pdf.getPageCount() > 2);
});

test("questions are optional and constrained to short text", () => {
  assert.equal(analysisRequest.safeParse({}).success, true);
  assert.equal(analysisRequest.safeParse({ question: "   " }).success, true);
  assert.equal(analysisRequest.safeParse({ question: " ".repeat(301) }).success, false);
  assert.equal(analysisRequest.safeParse({ question: [1] }).success, false);
  assert.equal(analysisRequest.safeParse({ scope: "reception" }).success, false);
});

function mockReply(summary: string) {
  return Response.json({ choices: [{ finish_reason: "stop", message: {
    content: JSON.stringify({ summary, points: [] }),
  } }] });
}

test("AI accepts grounded figures after a rejected numeric answer", async (t) => {
  process.env.GEMINI_API_KEY = "fixture-key";
  process.env.GROQ_API_KEY = "fixture-key";
  let calls = 0;
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return mockReply(calls === 1 ? "You have 1.25 booked visits." : "You have 1 booked visit.");
  });
  assert.deepEqual(await analyseReport(sampleReport, ""), {
    summary: "You have 1 booked visit.", points: [], source: "ai",
  });
  assert.equal(fetch.mock.callCount(), 2);
});

test("AI returns the rules summary when both models invent figures", async (t) => {
  process.env.GEMINI_API_KEY = "fixture-key";
  process.env.GROQ_API_KEY = "fixture-key";
  const fetch = t.mock.method(globalThis, "fetch", async () => mockReply("There are 7777 booked visits."));
  const answer = await analyseReport(sampleReport, "");
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(answer.source, "rules");
  assert.ok(!answer.summary.includes("7777"));
});

describe("local database report scope", () => {
  function patient(name: string): SessionUser {
    const id = randomUUID();
    return { id, email: `report-test-${id}@example.test`, name, role: "patient" };
  }

  const own = patient("TestSana Unicode青");
  const other = patient("TestTalha Private魚");
  const empty = patient("TestHira Empty");
  const ids = [own.id, other.id, empty.id];
  const reception: SessionUser = { ...own, role: "reception" };
  let day = dateAt(56);
  while (weekday(day) > 5) day = dateAt(1, day);
  let ownVisit: string;
  let foreignVisit: string;
  let report: AppointmentReport;

  before(async () => {
    [ownVisit, foreignVisit] = await withTransaction(async (client) => {
      for (const user of [own, other, empty]) {
        await client.query(
          "INSERT INTO users (id, name, email, role, password_hash) VALUES ($1, $2, $3, $4, 'fixture')",
          [user.id, user.name, user.email, user.role],
        );
      }
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO appointments (patient_id, doctor_id, start_at, status, reason)
         VALUES ($1, 'nadia', $3, 'BOOKED', 'private note'), ($2, 'nadia', $4, 'CANCELLED', 'foreign note') RETURNING id`,
        [own.id, other.id, dateTime(day, "12:00"), dateTime(day, "12:30")],
      );
      await client.query(
        `INSERT INTO change_log (appointment_id, action, old_start, new_start, by_user)
         VALUES ($1, 'RESCHEDULED', $5, $6, $3), ($2, 'CANCELLED', $7, NULL, $4)`,
        [rows[0].id, rows[1].id, own.id, other.id, dateTime(day, "11:30"), dateTime(day, "12:00"), dateTime(day, "12:30")],
      );
      return [rows[0].id, rows[1].id];
    });
    report = await getReport(own);
  });

  after(async () => {
    try {
      if (ownVisit) {
        await withTransaction(async (client) => {
          await client.query("DELETE FROM change_log WHERE by_user = ANY($1::uuid[])", [ids]);
          await client.query("DELETE FROM appointments WHERE patient_id = ANY($1::uuid[])", [ids]);
          await client.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [ids]);
        });
      }
    } finally {
      await db().end();
    }
  });

  test("visit and history scope comes from the session; slot figures span eight clinic days", async () => {
    assert.equal(report.scope, "patient");
    assert.deepEqual(report.visits.map((visit) => visit.id), [ownVisit]);
    assert.deepEqual(report.visits[0].changes.map((change) => change.action), ["RESCHEDULED"]);
    assert.ok(!JSON.stringify(report).includes(other.name));
    assert.deepEqual(report.figures.byDay, [{ date: day, booked: 1, cancelled: 0, moved: 1 }]);

    const whole = await getReport(reception);
    const foreign = whole.visits.find((visit) => visit.id === foreignVisit)!;
    assert.equal(whole.scope, "reception");
    assert.equal(foreign.patientName, other.name);
    assert.equal(foreign.changes[0].action, "CANCELLED");
    assert.equal((await getReport(empty)).visits.length, 0);
    await assert.rejects(getReport({ ...own, role: "doctor" }), { status: 403 });

    const slots = report.figures.slots;
    assert.equal(slots.days.length, 8);
    assert.ok(slots.days.every(({ date }) => weekday(date) <= 5));
    assert.equal(slots.days.reduce((n, row) => n + row.free, 0), slots.free);
    assert.equal(slots.days.reduce((n, row) => n + row.booked, 0), slots.booked);
    assert.ok(slots.free + slots.booked > 0);
  });

  test("AI discards invented numbers, even when the question mentions one, and redacts names", async (t) => {
    process.env.GEMINI_API_KEY = "fixture-key";
    process.env.GROQ_API_KEY = "fixture-key";
    const fetch = t.mock.method(globalThis, "fetch", async () => mockReply("There are 7777 bookings."));
    const answer = await analyseReport(report, `Show 7777 visits for ${own.name} and TESTTALHA.`);
    assert.equal(answer.source, "rules");
    assert.equal(answer.summary.includes("7777"), false);
    assert.equal(fetch.mock.callCount(), 2);

    for (const { arguments: args } of fetch.mock.calls) {
      const init = (args as unknown[])[1] as RequestInit;
      const body = JSON.parse(String(init.body));
      const content = JSON.parse(body.messages[1].content);
      assert.equal(body.response_format.json_schema.strict, true);
      assert.equal(content.data.visits.length, 1);
      assert.deepEqual(Object.keys(content.data.visits[0]), ["doctorName", "date", "time", "status"]);
      const sent = JSON.stringify(content).toLowerCase();
      for (const value of ["testsana", "unicode青", "testtalha", "private note", "foreign note", ownVisit, foreignVisit]) {
        assert.ok(!sent.includes(value));
      }
    }
  });
});

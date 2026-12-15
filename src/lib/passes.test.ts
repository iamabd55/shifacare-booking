import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { jwtVerify } from "jose";
import { PDFDocument, PageSizes } from "pdf-lib";
import { dateAt, dateTime, weekday } from "./clinic";
import { db, withTransaction } from "./db";
import { getAppointmentPass, verifyAppointmentPass } from "./passes";
import { appointmentPassPdf } from "./pdf";
import { confirmProposal, createProposal } from "./scheduling";
import type { SessionUser } from "./types";

process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:5433/postgres";
process.env.SESSION_SECRET = "local-pass-test-key";

const patient: SessionUser = {
  id: randomUUID(), email: `pass-test-${randomUUID()}@example.test`, name: "Pass Test", role: "patient",
};
const foreign: SessionUser = { ...patient, id: randomUUID() };
let day = dateAt(42);
while (weekday(day) > 5) day = dateAt(1, day);
let appointmentId: string | undefined;

before(async () => {
  appointmentId = await withTransaction(async (client) => {
    await client.query(
      "INSERT INTO users (id, name, email, role, password_hash) VALUES ($1, $2, $3, $4, 'fixture')",
      [patient.id, patient.name, patient.email, patient.role],
    );
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO appointments (patient_id, doctor_id, start_at) VALUES ($1, 'nadia', $2) RETURNING id",
      [patient.id, dateTime(day, "12:00")],
    );
    return rows[0].id;
  });
});

after(async () => {
  try {
    if (appointmentId) {
      await withTransaction(async (client) => {
        await client.query("DELETE FROM change_log WHERE appointment_id = $1", [appointmentId]);
        await client.query("DELETE FROM proposals WHERE patient_id = $1", [patient.id]);
        await client.query("DELETE FROM appointments WHERE id = $1", [appointmentId]);
        await client.query("DELETE FROM users WHERE id = $1", [patient.id]);
      });
    }
  } finally {
    await db().end();
  }
});

test("ownership, tampering, malformed tokens and reception-only verification", async () => {
  const pass = await getAppointmentPass(patient, appointmentId!);
  assert.match(pass.reference, /^SC-[A-F0-9]{6}$/);
  const expected404 = { status: 404, message: "Appointment not found." };
  await assert.rejects(getAppointmentPass(foreign, appointmentId!), expected404);
  await assert.rejects(getAppointmentPass(null, appointmentId!), expected404);
  await assert.rejects(getAppointmentPass({ ...patient, role: "reception" }, appointmentId!), expected404);
  await assert.rejects(getAppointmentPass(patient, "not-a-uuid"), expected404);

  for (const role of [undefined, "patient"] as const) {
    assert.deepEqual(await verifyAppointmentPass(pass.token, role), { valid: true, reference: pass.reference });
  }
  assert.deepEqual(await verifyAppointmentPass(pass.token, "reception"), {
    valid: true, reference: pass.reference, patientName: patient.name,
    doctorName: pass.appointment.doctorName, date: day, time: "12:00",
  });

  const flipped = pass.token.endsWith("A") ? "B" : "A";
  for (const bad of ["", "x.y.z", pass.token.slice(0, -1) + flipped, pass.token + ".", "a".repeat(200)]) {
    assert.equal((await verifyAppointmentPass(bad)).valid, false);
  }
  await assert.rejects(jwtVerify(pass.token, new TextEncoder().encode(process.env.SESSION_SECRET)));

  const bytes = await appointmentPassPdf(pass, "http://localhost:3000");
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), "%PDF");
  const doc = await PDFDocument.load(bytes);
  const { width, height } = doc.getPage(0).getSize();
  assert.deepEqual([width, height], PageSizes.A6);
});

test("the original pass becomes invalid when a visit is moved, and the replacement when cancelled", async () => {
  const id = appointmentId!;
  const old = await getAppointmentPass(patient, id);
  const move = await createProposal(patient.id, {
    action: "reschedule", doctorId: "nadia", appointmentId: id, language: "en", target: { date: day, time: "12:30" },
  });
  assert.equal((await verifyAppointmentPass(old.token)).valid, true);
  assert.equal((await confirmProposal(patient.id, move.id)).ok, true);
  assert.equal((await verifyAppointmentPass(old.token)).valid, false);
  const current = await getAppointmentPass(patient, id);
  assert.notEqual(current.token, old.token);
  assert.equal(current.reference, old.reference);
  assert.equal((await verifyAppointmentPass(current.token)).valid, true);

  const cancel = await createProposal(patient.id, {
    action: "cancel", doctorId: "nadia", appointmentId: id, language: "en", target: null,
  });
  assert.equal((await confirmProposal(patient.id, cancel.id)).ok, true);
  assert.deepEqual(await verifyAppointmentPass(current.token, "reception"), {
    valid: false, reason: "This appointment was cancelled.", reference: current.reference,
  });
  await assert.rejects(getAppointmentPass(patient, id), { status: 404 });
});

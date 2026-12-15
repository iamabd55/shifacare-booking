// Every schedule rule and every change to an appointment lives here. The AI never writes to the database.
import { db, withTransaction } from "./db";
import { HttpError } from "./http";
import { CLINIC_NOW, SLOT_MINUTES, dateAt, dateTime, isPast, weekday } from "./clinic";
import type {
  AdminAppointment, Appointment, Change, ChatMessage, ConfirmResult, Doctor, DoctorId,
  NewChatMessage, NewProposal, Proposal, Schedule, ScheduleDay, Slot, SlotCheck, SlotProblem,
} from "./types";

type Row = Record<string, any>;

// Timestamps are read as clinic-local "YYYY-MM-DD HH:MM" text, so the server's time zone never matters.
const local = (column: string) => `to_char(${column} AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD HH24:MI')`;
const toSlot = (value: string | null): Slot | null =>
  value ? { date: value.slice(0, 10), time: value.slice(11, 16) } : null;

// ---------- Doctors and availability ----------

const toDoctor = (row: Row): Doctor => ({
  id: row.id, name: row.name, speciality: row.speciality, weekdays: row.weekdays.map(Number),
  opens: row.opens.slice(0, 5), closes: row.closes.slice(0, 5),
});

export async function listDoctors(): Promise<Doctor[]> {
  const { rows } = await db().query("SELECT * FROM doctors ORDER BY name DESC");
  return rows.map(toDoctor);
}

export async function getDoctor(id: DoctorId): Promise<Doctor> {
  const { rows } = await db().query("SELECT * FROM doctors WHERE id = $1", [id]);
  if (!rows[0]) throw new Error(`Unknown doctor: ${id}`);
  return toDoctor(rows[0]);
}

/** Every slot start in the doctor's working hours, e.g. 10:00 ... 12:30. */
function slotTimes(doctor: Doctor): string[] {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const times: string[] = [];
  for (let m = minutes(doctor.opens); m + SLOT_MINUTES <= minutes(doctor.closes); m += SLOT_MINUTES) {
    times.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return times;
}

/** Schedule rules that do not depend on other bookings. */
function ruleProblem(doctor: Doctor, { date, time }: Slot): SlotProblem | null {
  if (weekday(date) > 5) return "clinic_closed";
  if (!doctor.weekdays.includes(weekday(date))) return "doctor_off";
  if (time < doctor.opens || time >= doctor.closes) return "outside_hours";
  if (!slotTimes(doctor).includes(time)) return "not_on_grid";
  if (isPast(date, time)) return "past";
  return null;
}

export async function checkSlot(
  doctorId: DoctorId, date: string, time: string, opts: { ignoreAppointmentId?: string } = {},
): Promise<SlotCheck> {
  const problem = ruleProblem(await getDoctor(doctorId), { date, time });
  if (problem) return { ok: false, problem };
  const { rows } = await db().query(
    "SELECT id FROM appointments WHERE doctor_id = $1 AND start_at = $2 AND status = 'BOOKED'",
    [doctorId, dateTime(date, time)],
  );
  const taken = rows.some((row) => row.id !== opts.ignoreAppointmentId);
  return taken ? { ok: false, problem: "taken" } : { ok: true };
}

/** Free slots for each of the next `days` days on which the doctor has any. */
async function freeDays(doctorId: DoctorId, from: string, days: number, patientId?: string): Promise<{ date: string; times: string[] }[]> {
  const doctor = await getDoctor(doctorId);
  const { rows } = await db().query(
    `SELECT ${local("start_at")} AS start FROM appointments
     WHERE (doctor_id = $1 OR patient_id = $4) AND status = 'BOOKED' AND start_at >= $2 AND start_at < $3`,
    [doctorId, dateTime(from, "00:00"), dateTime(dateAt(days, from), "00:00"), patientId ?? null],
  );
  const taken = new Set(rows.map((row) => row.start));
  return Array.from({ length: days }, (_, i) => dateAt(i, from))
    .map((date) => ({
      date,
      times: slotTimes(doctor).filter((time) => !ruleProblem(doctor, { date, time }) && !taken.has(`${date} ${time}`)),
    }))
    .filter((day) => day.times.length > 0);
}

export async function getAvailableSlots(doctorId: DoctorId, date: string): Promise<string[]> {
  return (await freeDays(doctorId, date, 1))[0]?.times ?? [];
}

/** Nearest free slots: the requested day first, otherwise spread over the next two working days. */
export async function findAlternatives(
  doctorId: DoctorId, date: string, time: string | null, limit = 3, patientId?: string,
): Promise<Slot[]> {
  const start = isPast(date, "23:59") ? dateAt(0) : date;
  const days = await freeDays(doctorId, start, 21, patientId);
  const distance = (t: string) =>
    time ? Math.abs(Date.parse(dateTime(start, t)) - Date.parse(dateTime(start, time))) : 0;
  const perDay = days[0]?.date === date ? limit : Math.ceil(limit / 2);

  const picked: Slot[] = [];
  for (const day of days) {
    const nearest = [...day.times].sort((a, b) => distance(a) - distance(b));
    const count = Math.min(perDay, limit - picked.length);
    picked.push(...nearest.slice(0, count).map((t) => ({ date: day.date, time: t })));
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

/** Every slot for the coming days. Says only "booked" for other people's slots, never who booked them. */
export async function getSchedule(userId: string, length = 8): Promise<Schedule> {
  const doctors = await listDoctors();
  const { rows } = await db().query(
    `SELECT doctor_id, patient_id, ${local("start_at")} AS start FROM appointments
     WHERE status = 'BOOKED' AND start_at >= $1 AND start_at < $2`,
    [dateTime(dateAt(0), "00:00"), dateTime(dateAt(length), "00:00")],
  );
  const owner = new Map(rows.map((row) => [`${row.doctor_id} ${row.start}`, row.patient_id]));
  const statusOf = (doctor: Doctor, date: string, time: string) => {
    const bookedBy = owner.get(`${doctor.id} ${date} ${time}`);
    if (bookedBy) return bookedBy === userId ? "mine" : "booked";
    return isPast(date, time) ? "past" : "free";
  };
  const days = Array.from({ length }, (_, i) => dateAt(i)).map((date) => ({
    date,
    slots: Object.fromEntries(doctors.map((doctor) => [
      doctor.id,
      doctor.weekdays.includes(weekday(date)) ? slotTimes(doctor).map((time) => ({ time, status: statusOf(doctor, date, time) })) : [],
    ])) as ScheduleDay["slots"],
  }));
  return { doctors, days };
}

// ---------- Appointments ----------

const APPOINTMENT_FIELDS = `a.id, a.doctor_id, a.status, a.reason, ${local("a.start_at")} AS start,
  d.name AS doctor_name, d.speciality`;

const toAppointment = (row: Row): Appointment => ({
  id: row.id, doctorId: row.doctor_id, doctorName: row.doctor_name, speciality: row.speciality,
  status: row.status, reason: row.reason, ...toSlot(row.start)!,
});

export async function getMyAppointments(patientId: string): Promise<Appointment[]> {
  const { rows } = await db().query(
    `SELECT ${APPOINTMENT_FIELDS} FROM appointments a JOIN doctors d ON d.id = a.doctor_id
     WHERE a.patient_id = $1 AND a.status = 'BOOKED' AND a.start_at >= $2 ORDER BY a.start_at`,
    [patientId, CLINIC_NOW],
  );
  return rows.map(toAppointment);
}

/** Reception only: everyone's appointments with their change history. */
export async function listAllAppointments(filter: { doctor?: string | null; date?: string | null }): Promise<AdminAppointment[]> {
  const { rows } = await db().query(
    `SELECT ${APPOINTMENT_FIELDS}, u.name AS patient_name
     FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN users u ON u.id = a.patient_id
     WHERE ($1::text IS NULL OR a.doctor_id = $1)
       AND ($2::text IS NULL OR to_char(a.start_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') = $2)
     ORDER BY a.start_at, a.status, u.name`,
    [filter.doctor || null, filter.date || null],
  );
  const changesOf = await loadChanges(rows.map((row) => row.id));
  return rows.map((row) => ({ ...toAppointment(row), patientName: row.patient_name, changes: changesOf(row.id) }));
}

/** Doctor only: the visits booked with the doctor this login belongs to. */
export async function listDoctorAppointments(userId: string): Promise<AdminAppointment[]> {
  const { rows: [row] } = await db().query("SELECT doctor_id FROM users WHERE id = $1 AND role = 'doctor'", [userId]);
  // Without this check an unlinked login would reach the unfiltered list.
  if (!row?.doctor_id) throw new HttpError(403, "This login is not linked to a doctor.");
  return listAllAppointments({ doctor: row.doctor_id });
}

/** Only load history for IDs already visible to the caller. */
async function loadChanges(ids: string[]) {
  const log = await db().query(
    `SELECT c.id, c.appointment_id, c.action, ${local("c.old_start")} AS old, ${local("c.new_start")} AS new,
            c.created_at, u.name || ' (' || u.role || ')' AS by
     FROM change_log c JOIN users u ON u.id = c.by_user
     WHERE c.appointment_id = ANY($1::uuid[]) ORDER BY c.created_at`, [ids],
  );
  const changesOf = (id: string): Change[] => log.rows.filter((row) => row.appointment_id === id).map((row) => ({
    id: row.id, action: row.action, old: toSlot(row.old), new: toSlot(row.new), by: row.by, at: row.created_at.toISOString(),
  }));
  return changesOf;
}

export async function getMyVisits(patientId: string, appointmentId?: string) {
  const { rows } = await db().query(
    `SELECT ${APPOINTMENT_FIELDS} FROM appointments a JOIN doctors d ON d.id = a.doctor_id
     WHERE a.patient_id = $1 AND ($2::uuid IS NULL OR a.id = $2) ORDER BY a.start_at`,
    [patientId, appointmentId ?? null],
  );
  if (appointmentId && !rows.length) throw new HttpError(404, "Appointment not found.");
  const changesOf = await loadChanges(rows.map((row) => row.id));
  return rows.map((row) => {
    const visit = toAppointment(row);
    const canChange = visit.status === "BOOKED" && !isPast(visit.date, visit.time);
    return { ...visit, canChange, changes: changesOf(visit.id) };
  });
}

// ---------- Proposals: suggested, then confirmed ----------

const PROPOSAL_QUERY = `SELECT p.id, p.action, p.doctor_id, p.appointment_id, p.reason, p.language, d.name AS doctor_name,
    ${local("p.old_start")} AS old, ${local("p.new_start")} AS new,
    CASE WHEN p.status = 'PENDING' AND p.expires_at < now() THEN 'EXPIRED' ELSE p.status END AS status
  FROM proposals p JOIN doctors d ON d.id = p.doctor_id`;

const toProposal = (row: Row): Proposal => ({
  id: row.id, action: row.action, doctorId: row.doctor_id, doctorName: row.doctor_name, appointmentId: row.appointment_id,
  current: toSlot(row.old), target: toSlot(row.new), language: row.language, reason: row.reason, status: row.status,
});

/** Saves a suggestion only. The appointments table is not touched. */
export async function createProposal(patientId: string, p: NewProposal): Promise<Proposal> {
  return withTransaction(async (client) => {
    await client.query("UPDATE proposals SET status = 'SUPERSEDED' WHERE patient_id = $1 AND status = 'PENDING'", [patientId]);
    let current: Row | undefined;
    if (p.action !== "book") {
      const found = await client.query(
        "SELECT start_at, version FROM appointments WHERE id = $1 AND patient_id = $2 AND status = 'BOOKED'",
        [p.appointmentId, patientId],
      );
      current = found.rows[0];
      if (!current) throw new Error("Appointment not found for this patient");
    }
    const { rows } = await client.query(
      `INSERT INTO proposals (patient_id, action, doctor_id, appointment_id, expected_version, old_start, new_start, reason, language)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [patientId, p.action, p.doctorId, p.action === "book" ? null : p.appointmentId, current?.version ?? null,
        current?.start_at ?? null, p.target ? dateTime(p.target.date, p.target.time) : null, p.reason ?? null, p.language],
    );
    return toProposal((await client.query(`${PROPOSAL_QUERY} WHERE p.id = $1`, [rows[0].id])).rows[0]);
  });
}

/** Structured choices for a failed confirmation, without parsing the assistant's text. */
export async function retrySlots(patientId: string, proposalId: string) {
  const { rows } = await db().query(
    `${PROPOSAL_QUERY} WHERE p.patient_id = $1 AND p.id = $2`, [patientId, proposalId],
  );
  if (!rows.length) return [];
  const { doctorId, target } = toProposal(rows[0]);
  return target ? findAlternatives(doctorId, target.date, target.time, 3, patientId) : [];
}

export async function getPendingProposal(patientId: string): Promise<Proposal | null> {
  const { rows } = await db().query(
    `${PROPOSAL_QUERY} WHERE p.patient_id = $1 AND p.status = 'PENDING' AND p.expires_at >= now()`, [patientId],
  );
  return rows[0] ? toProposal(rows[0]) : null;
}

export async function cancelProposal(patientId: string, proposalId: string): Promise<boolean> {
  const { rowCount } = await db().query(
    "UPDATE proposals SET status = 'CANCELLED' WHERE id = $1 AND patient_id = $2 AND status = 'PENDING'",
    [proposalId, patientId],
  );
  return rowCount === 1;
}

/** Stops a confirmation and rolls back everything done so far. */
class Rejected extends Error {
  constructor(public problem: Extract<ConfirmResult, { ok: false }>["problem"]) { super(problem); }
}

/** The only function that changes appointments. Everything is checked again, in one transaction. */
export async function confirmProposal(patientId: string, proposalId: string): Promise<ConfirmResult> {
  let proposal: Proposal | null = null;
  try {
    return await withTransaction(async (client): Promise<ConfirmResult> => {
      // Lock the row, so a double click waits here and then sees CONFIRMED.
      const { rows: [saved] } = await client.query(
        "SELECT * FROM proposals WHERE id = $1 AND patient_id = $2 FOR UPDATE", [proposalId, patientId],
      );
      if (!saved) throw new Rejected("not_pending");
      const current = toProposal((await client.query(`${PROPOSAL_QUERY} WHERE p.id = $1`, [proposalId])).rows[0]);
      proposal = current;
      if (current.status === "CONFIRMED") return { ok: true, proposal: current, alreadyDone: true };
      if (current.status !== "PENDING") throw new Rejected("not_pending");

      if (current.target) {
        const doctor = toDoctor((await client.query("SELECT * FROM doctors WHERE id = $1", [current.doctorId])).rows[0]);
        const problem = ruleProblem(doctor, current.target);
        if (problem) throw new Rejected(problem);
      }

      let appointmentId = current.appointmentId;
      if (current.action === "book") {
        const { rows } = await client.query(
          "INSERT INTO appointments (patient_id, doctor_id, start_at, reason) VALUES ($1, $2, $3, $4) RETURNING id",
          [patientId, saved.doctor_id, saved.new_start, saved.reason],
        );
        appointmentId = rows[0].id;
      } else {
        // The version check fails if the appointment changed after the proposal was made.
        const { rowCount } = await client.query(
          `UPDATE appointments SET version = version + 1, doctor_id = $4, start_at = COALESCE($5, start_at), status = $6
           WHERE id = $1 AND patient_id = $2 AND version = $3 AND status = 'BOOKED'`,
          [appointmentId, patientId, saved.expected_version, saved.doctor_id, saved.new_start,
            current.action === "cancel" ? "CANCELLED" : "BOOKED"],
        );
        if (rowCount !== 1) throw new Rejected("appointment_changed");
      }

      const action = { book: "BOOKED", reschedule: "RESCHEDULED", cancel: "CANCELLED" }[current.action];
      await client.query(
        "INSERT INTO change_log (appointment_id, action, old_start, new_start, by_user) VALUES ($1, $2, $3, $4, $5)",
        [appointmentId, action, saved.old_start, saved.new_start, patientId],
      );
      await client.query("UPDATE proposals SET status = 'CONFIRMED', appointment_id = $2 WHERE id = $1", [proposalId, appointmentId]);
      return { ok: true, proposal: { ...current, appointmentId, status: "CONFIRMED" }, alreadyDone: false };
    });
  } catch (error) {
    const problem = rejectionReason(error);
    if (!problem) throw error;
    // This proposal can no longer succeed, so its Confirm button must not stay active.
    await db().query("UPDATE proposals SET status = 'EXPIRED' WHERE id = $1 AND patient_id = $2 AND status = 'PENDING'", [proposalId, patientId]);
    return { ok: false, problem, proposal };
  }
}

/** Turns a rejection, or a unique index violation from Postgres, into a reason we can explain. */
function rejectionReason(error: unknown): Rejected["problem"] | null {
  if (error instanceof Rejected) return error.problem;
  const { code, constraint } = error as { code?: string; constraint?: string };
  if (code !== "23505") return null;
  return constraint === "one_booking_per_patient_slot" ? "patient_busy" : "taken";
}

// ---------- Conversation ----------

export async function getConversation(patientId: string): Promise<{ messages: ChatMessage[]; state: unknown }> {
  const saved = await db().query("SELECT id, content, created_at FROM messages WHERE patient_id = $1 ORDER BY seq", [patientId]);
  const proposals = await db().query(`${PROPOSAL_QUERY} WHERE p.patient_id = $1`, [patientId]);
  const state = await db().query("SELECT state FROM conversations WHERE patient_id = $1", [patientId]);
  const live = new Map(proposals.rows.map((row) => [row.id, toProposal(row)]));
  const messages = saved.rows.map((row): ChatMessage => {
    const content = row.content as NewChatMessage;
    const proposal = content.proposal && (live.get(content.proposal.id) ?? content.proposal);
    return { ...content, proposal, id: row.id, createdAt: row.created_at.toISOString() };
  });
  return { messages, state: state.rows[0]?.state ?? null };
}

export async function saveMessage(patientId: string, message: NewChatMessage): Promise<ChatMessage> {
  const { rows } = await db().query(
    "INSERT INTO messages (patient_id, content) VALUES ($1, $2) RETURNING id, created_at", [patientId, JSON.stringify(message)],
  );
  return { ...message, id: rows[0].id, createdAt: rows[0].created_at.toISOString() };
}

export async function saveState(patientId: string, state: unknown): Promise<void> {
  await db().query(
    `INSERT INTO conversations (patient_id, state) VALUES ($1, $2)
     ON CONFLICT (patient_id) DO UPDATE SET state = EXCLUDED.state`,
    [patientId, JSON.stringify(state ?? null)],
  );
}

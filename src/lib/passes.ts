import { createHmac, timingSafeEqual } from "node:crypto";
import { requireUser } from "./auth";
import { db } from "./db";
import { HttpError } from "./http";
import type { Appointment, Role, SessionUser } from "./types";

export interface Pass {
  token: string;
  reference: string;
  appointment: Appointment;
  patientName: string;
}

type PassRow = Appointment & { patientName: string; version: number };
type Verification =
  | { valid: false; reason: string; reference: string | null }
  | { valid: true; reference: string; patientName?: string; doctorName?: string; date?: string; time?: string };

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const passQuery = `
  SELECT a.id, a.version, a.status, a.reason, a.doctor_id AS "doctorId",
         d.name AS "doctorName", d.speciality, u.name AS "patientName",
         to_char(a.start_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') AS date,
         to_char(a.start_at AT TIME ZONE 'Asia/Karachi', 'HH24:MI') AS time
  FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN users u ON u.id = a.patient_id`;

export function appointmentReference(id: string): string {
  return "SC-" + id.slice(0, 6).toUpperCase();
}

function signature(value: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return createHmac("sha256", secret + ":appointment-pass").update(value).digest("base64url");
}

export async function passViewer(): Promise<SessionUser | null> {
  try {
    return await requireUser();
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) return null;
    throw error;
  }
}

export async function getAppointmentPass(user: SessionUser | null, id: string): Promise<Pass> {
  const missing = new HttpError(404, "Appointment not found.");
  if (user?.role !== "patient" || !uuid.test(id)) throw missing;

  const { rows: [row] } = await db().query<PassRow>(
    `${passQuery} WHERE a.id = $1 AND a.patient_id = $2 AND a.status = 'BOOKED'`,
    [id, user.id],
  );
  if (!row) throw missing;
  const { version, patientName, ...appointment } = row;
  const payload = `${appointment.id}.${version}`;
  return {
    token: `${payload}.${signature(payload)}`,
    reference: appointmentReference(appointment.id),
    appointment,
    patientName,
  };
}

export async function verifyAppointmentPass(token: string, role?: Role): Promise<Verification> {
  const invalid = { valid: false, reason: "This pass could not be verified.", reference: null } as const;
  if (token.length > 91) return invalid;
  const [id, version, supplied, extra] = token.split(".");
  if (extra !== undefined || !uuid.test(id) || !/^[1-9]\d{0,9}$/.test(version) ||
      !/^[A-Za-z0-9_-]{43}$/.test(supplied)) return invalid;

  const expected = signature(`${id}.${version}`);
  if (!timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return invalid;

  const reference = appointmentReference(id);
  const { rows: [row] } = await db().query<PassRow>(`${passQuery} WHERE a.id = $1`, [id]);
  if (!row) return { ...invalid, reference };
  if (row.status !== "BOOKED") return { valid: false, reason: "This appointment was cancelled.", reference };
  if (String(row.version) !== version) return { valid: false, reason: "This appointment was changed.", reference };
  if (role !== "reception") return { valid: true, reference };

  const { patientName, doctorName, date, time } = row;
  return { valid: true, reference, patientName, doctorName, date, time };
}

import { z } from "zod";
import { replies } from "./assistant/replies";
import { HttpError } from "./http";
import { checkSlot, createProposal, findAlternatives, getMyAppointments, getMyVisits, getDoctor } from "./scheduling";
import type { Slot } from "./types";

const doctorId = z.enum(["nadia", "kashif", "amna"]);
const existing = { appointmentId: z.uuid(), doctorId: doctorId.optional() };
const when = { date: z.iso.date(), time: z.iso.time({ precision: -1 }) };
const choice = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("book"), doctorId, ...when }),
  z.strictObject({ action: z.literal("reschedule"), ...existing, ...when }),
  z.strictObject({ action: z.literal("cancel"), ...existing }),
]);

const same = (a: Slot, b: Slot) => a.date === b.date && a.time === b.time;

/** Validate a manual selection using the same rules as the assistant. */
export async function proposeVisit(patientId: string, body: unknown) {
  const input = choice.safeParse(body);
  if (!input.success) throw new HttpError(400, "Check the doctor, appointment, date and time.");
  const data = input.data;
  const current = data.action === "book" ? null : (await getMyVisits(patientId, data.appointmentId))[0];
  if (current && !current.canChange) throw new HttpError(409, "Only upcoming visits can be changed.", []);

  const doctor = data.action === "book" ? data.doctorId : current!.doctorId;
  const target = data.action === "cancel" ? null : { date: data.date, time: data.time };
  if (target) {
    const mine = await getMyAppointments(patientId);
    const check = await checkSlot(doctor, target.date, target.time);
    const reason = current && same(current, target) ? replies("en").same
      : mine.some((visit) => same(visit, target)) ? "You already have an appointment at this time."
      : !check.ok ? replies("en").reason(check.problem, await getDoctor(doctor))
      : null;
    if (reason) throw new HttpError(409, reason, await findAlternatives(doctor, target.date, target.time, 3, patientId));
  }
  return createProposal(patientId, {
    action: data.action, appointmentId: current?.id ?? null, doctorId: doctor, target, language: "en",
  });
}

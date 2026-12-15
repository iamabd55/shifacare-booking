export type Role = "patient" | "reception" | "doctor";
export type DoctorId = "nadia" | "kashif" | "amna";
export type Language = "en" | "roman-urdu";
export type Action = "book" | "reschedule" | "cancel";

export interface SessionUser { id: string; name: string; email: string; role: Role }
export interface Slot { date: string; time: string } // YYYY-MM-DD, HH:MM (clinic local)

export interface Doctor {
  id: DoctorId; name: string; speciality: string;
  weekdays: number[]; // 1 = Monday ... 7 = Sunday
  opens: string; closes: string; // HH:MM
}

export interface Appointment extends Slot {
  id: string; doctorId: DoctorId; doctorName: string; speciality: string;
  status: "BOOKED" | "CANCELLED"; reason: string | null;
}

export interface Change {
  id: string; action: "BOOKED" | "RESCHEDULED" | "CANCELLED";
  old: Slot | null; new: Slot | null; by: string; at: string; // at = real ISO timestamp
}
export interface AdminAppointment extends Appointment { patientName: string; changes: Change[] }

export type SlotProblem = "clinic_closed" | "doctor_off" | "outside_hours" | "not_on_grid" | "past" | "taken";
export type SlotCheck = { ok: true } | { ok: false; problem: SlotProblem };

export interface NewProposal {
  action: Action; doctorId: DoctorId;
  appointmentId: string | null; // null when booking
  target: Slot | null; // null when cancelling
  language: Language; reason?: string | null;
}
export interface Proposal extends NewProposal {
  id: string; doctorName: string; current: Slot | null;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "SUPERSEDED" | "EXPIRED";
}
export type ConfirmResult =
  | { ok: true; proposal: Proposal; alreadyDone: boolean }
  | { ok: false; problem: SlotProblem | "not_pending" | "appointment_changed" | "patient_busy"; proposal: Proposal | null };

export type MessageKind = "text" | "proposal" | "success" | "warning" | "emergency" | "error";
export interface ChatOption { label: string; send: string } // clicking sends `send` as the patient's message
export interface NewChatMessage {
  role: "user" | "assistant"; text: string; kind: MessageKind;
  proposal?: Proposal; // live status is joined in when messages are read
  options?: ChatOption[];
  steps?: string[]; // checks that were really performed
  source?: "ai" | "rules";
}
export interface ChatMessage extends NewChatMessage { id: string; createdAt: string }

export type ChatEvent =
  | { type: "progress"; text: string }
  | { type: "message"; message: ChatMessage; appointmentsChanged: boolean }
  | { type: "error"; error: string };

export type SlotStatus = "free" | "booked" | "mine" | "past";
export interface ScheduleDay { date: string; slots: Record<DoctorId, { time: string; status: SlotStatus }[]> }
export interface Schedule { doctors: Doctor[]; days: ScheduleDay[] }

import Link from "next/link";
import { ArrowRight, ArrowRightLeft, QrCode, X } from "lucide-react";
import { DoctorIcon } from "./doctors";
import { clinicDateLabel } from "@/lib/clinic";
import type { Appointment } from "@/lib/types";

/** "Tomorrow", "In 3 days": counted from the clinic date, not the real one. */
export function daysUntil(date: string, today: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
}

type OnVisit = (appointment: Appointment) => void;

export function AppointmentList({ appointments, changedIds, today, busy, onOpen, onDoctor, onMove, onCancel, onPass }: {
  appointments: Appointment[]; changedIds: string[]; today: string; busy: boolean;
  onOpen: OnVisit; onDoctor: OnVisit; onMove: OnVisit; onCancel: OnVisit; onPass: OnVisit;
}) {
  return (
    <section className="visits" aria-live="polite">
      <div className="section-head">
        <h2>My appointments</h2>
        <Link className="text-link" href="/patient/appointments">See all <ArrowRight size={15} aria-hidden /></Link>
      </div>
      {appointments.length === 0 && (
        <div className="empty visit"><p>No upcoming appointments.</p><small>Ask the assistant, or pick a free time in the live schedule.</small></div>
      )}
      {appointments.map((a) => (
        <article key={`${a.id} ${a.date} ${a.time}`} className={`visit ${changedIds.includes(a.id) ? "changed" : ""}`}>
          <button className="visit-open" aria-label={`Details of your visit on ${clinicDateLabel(a.date)} at ${a.time}`} onClick={() => onOpen(a)}>
            <span className="visit-time"><b>{a.time}</b><em>{daysUntil(a.date, today)}</em></span>
            <span className="visit-date">{clinicDateLabel(a.date)}</span>
          </button>
          <button className="visit-doctor" onClick={() => onDoctor(a)}>
            <DoctorIcon id={a.doctorId} size={30} stroke={3} />
            <span><strong>{a.doctorName}</strong><small>{a.speciality}{a.reason ? `. ${a.reason}` : ""}</small></span>
          </button>
          <div className="row">
            <button className="button quiet small" disabled={busy} onClick={() => onMove(a)}><ArrowRightLeft size={15} aria-hidden /> Move</button>
            <button className="button quiet small" disabled={busy} onClick={() => onCancel(a)}><X size={15} aria-hidden /> Cancel visit</button>
            <button className="button quiet small" onClick={() => onPass(a)}><QrCode size={15} aria-hidden /> Pass</button>
          </div>
        </article>
      ))}
    </section>
  );
}

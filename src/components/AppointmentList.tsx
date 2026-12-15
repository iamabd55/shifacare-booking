import { ArrowRightLeft, CalendarCheck, CalendarX2, Clock, X } from "lucide-react";
import { DoctorIcon } from "./doctors";
import { clinicDateLabel } from "@/lib/clinic";
import type { Appointment } from "@/lib/types";

/** "Tomorrow", "In 3 days": counted from the clinic date, not the real one. */
export function daysUntil(date: string, today: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
}

export function AppointmentList({ appointments, changedIds, today, busy, onMove, onCancel }: {
  appointments: Appointment[]; changedIds: string[]; today: string; busy: boolean;
  onMove: (a: Appointment) => void; onCancel: (a: Appointment) => void;
}) {
  return (
    <section className="panel visits" id="appointments" aria-live="polite">
      <h2><CalendarCheck size={21} aria-hidden /> My appointments {appointments.length > 0 && <span className="count">{appointments.length}</span>}</h2>
      {appointments.length === 0 && (
        <div className="empty"><CalendarX2 size={30} aria-hidden /><p>No upcoming appointments.</p><small>Ask the assistant or pick a free time in the live schedule.</small></div>
      )}
      {appointments.map((a) => (
        <article key={a.id} className={`visit ${a.doctorId} ${changedIds.includes(a.id) ? "changed" : ""}`}>
          <div className="visit-top"><DoctorIcon id={a.doctorId} /><div><strong>{a.doctorName}</strong><small>{a.speciality}{a.reason ? `. ${a.reason}` : ""}</small></div></div>
          <div className="visit-when"><strong>{clinicDateLabel(a.date)}</strong><span><Clock size={16} aria-hidden /> {a.time}</span><em>{daysUntil(a.date, today)}</em></div>
          <div className="row">
            <button className="button quiet small" disabled={busy} onClick={() => onMove(a)}><ArrowRightLeft size={15} aria-hidden /> Move</button>
            <button className="button quiet small" disabled={busy} onClick={() => onCancel(a)}><X size={15} aria-hidden /> Cancel visit</button>
          </div>
        </article>
      ))}
    </section>
  );
}

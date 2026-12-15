import { CalendarCheck, Clock } from "lucide-react";
import { clinicDateLabel } from "@/lib/clinic";
import type { Appointment } from "@/lib/types";

const DOCTORS = [
  ["Dr. Nadia Rehman", "General Physician", "Mon to Fri, 10:00 - 13:00"],
  ["Dr. Kashif Mir", "Dentist", "Mon, Wed, Fri, 15:00 - 18:00"],
  ["Dr. Amna Farooq", "Paediatrician (children)", "Tue, Thu, 11:00 - 14:00"],
];

export function AppointmentList({ appointments, changedIds }: { appointments: Appointment[]; changedIds: string[] }) {
  return (
    <aside className="side">
      <section className="panel" aria-live="polite">
        <h2><CalendarCheck size={20} aria-hidden /> My appointments</h2>
        {appointments.length === 0 && <p className="muted">You have no upcoming appointments.</p>}
        {appointments.map((a) => (
          <article key={a.id} className={`appointment ${changedIds.includes(a.id) ? "changed" : ""}`}>
            <div className="appointment-when">
              <strong>{clinicDateLabel(a.date)}</strong>
              <span><Clock size={15} aria-hidden /> {a.time}</span>
            </div>
            <div>{a.doctorName}</div>
            <small>{a.speciality}{a.reason ? `. ${a.reason}` : ""}</small>
          </article>
        ))}
      </section>
      <section className="panel doctors">
        <h2>Doctors and hours</h2>
        {DOCTORS.map(([name, speciality, hours]) => (
          <div key={name}><strong>{name}</strong><small>{speciality}</small><small>{hours}</small></div>
        ))}
      </section>
    </aside>
  );
}

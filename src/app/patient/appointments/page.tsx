"use client";

import { useState } from "react";
import { ArrowRight, CalendarPlus, Clock3, QrCode } from "lucide-react";
import { PatientShell } from "@/components/PatientShell";
import {
  BookVisitModal, CancelVisitModal, DoctorDetailsModal, MoveVisitModal, VisitDetailsModal,
} from "@/components/dashboard/modals";
import { Failure, History, useResource, type VisitRecord } from "@/components/dashboard/shared";
import { PassModal } from "@/components/passes/PassModal";
import { ReportPanel } from "@/components/reports/ReportPanel";
import styles from "@/components/dashboard/dashboard.module.css";
import { clinicDateLabel, SLOT_MINUTES } from "@/lib/clinic";
import type { Appointment, DoctorId } from "@/lib/types";

type View =
  | { kind: "book"; doctorId?: DoctorId }
  | { kind: "doctor"; doctorId: DoctorId }
  | { kind: "details" | "move" | "cancel" | "pass"; visit: Appointment };

function Appointments() {
  const { data, error, reload } = useResource<{ appointments: VisitRecord[] }>("/api/appointments?scope=all");
  const [view, setView] = useState<View | null>(null);
  const close = () => setView(null);
  const move = (visit: Appointment) => setView({ kind: "move", visit });
  const cancel = (visit: Appointment) => setView({ kind: "cancel", visit });
  const pass = (visit: Appointment) => setView({ kind: "pass", visit });
  const appointments = data?.appointments ?? [];

  function group(title: string, visits: VisitRecord[], empty: string) {
    return (
      <section className={styles.group}>
        <h2>{title}</h2>
        {!visits.length && <p className="muted">{empty}</p>}
        {visits.map((visit) => (
          <article key={visit.id} className={styles.visit}>
            <div>
              <h3>{clinicDateLabel(visit.date)}</h3>
              <p className={styles.time}><Clock3 size={16} aria-hidden />{visit.time} · {SLOT_MINUTES} minutes</p>
            </div>
            <div>
              <button className={styles.doctorLink} onClick={() => setView({ kind: "doctor", doctorId: visit.doctorId })}>
                {visit.doctorName}
              </button>
              <p className="muted">{visit.speciality}</p>
              {visit.reason && <p>{visit.reason}</p>}
            </div>
            <span className={visit.canChange ? "status booked" : "status cancelled"}>
              {visit.status === "CANCELLED" ? "Cancelled" : visit.canChange ? "Booked" : "Past"}
            </span>
            <div className={styles.tools}>
              <button className="text-link" onClick={() => setView({ kind: "details", visit })}>
                Details <ArrowRight size={16} aria-hidden />
              </button>
              {visit.canChange && <>
                <button className="button quiet small" onClick={() => pass(visit)}><QrCode size={16} aria-hidden />Pass</button>
                <button className="button quiet small" onClick={() => move(visit)}>Move</button>
                <button className="button quiet small" onClick={() => cancel(visit)}>Cancel visit</button>
              </>}
            </div>
            {visit.changes.length > 0 && (
              <details className={styles.log}>
                <summary>Change history ({visit.changes.length})</summary>
                <History changes={visit.changes} />
              </details>
            )}
          </article>
        ))}
      </section>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.title}>
        <h1>My appointments</h1>
        <button className="button" onClick={() => setView({ kind: "book" })}>
          <CalendarPlus size={18} aria-hidden />Book a visit
        </button>
      </header>
      {error ? <Failure message={error} retry={reload} /> : !data ? <p role="status">Loading your visits...</p> : (
        <>
          {group("Upcoming", appointments.filter((a) => a.canChange), "You have no upcoming appointments.")}
          {group("Past or cancelled", appointments.filter((a) => !a.canChange).reverse(), "No past or cancelled visits.")}
          <ReportPanel version={data} />
        </>
      )}
      <VisitDetailsModal appointment={view?.kind === "details" ? view.visit : null} onClose={close} onMove={move} onCancel={cancel} onPass={pass} />
      <PassModal appointment={view?.kind === "pass" ? view.visit : null} onClose={close} />
      <DoctorDetailsModal doctorId={view?.kind === "doctor" ? view.doctorId : null} onClose={close}
        onBook={(doctorId) => setView({ kind: "book", doctorId })} />
      <BookVisitModal open={view?.kind === "book"} initial={view?.kind === "book" ? { doctorId: view.doctorId } : undefined}
        onClose={close} onDone={reload} />
      <MoveVisitModal appointment={view?.kind === "move" ? view.visit : null} onClose={close} onDone={reload} />
      <CancelVisitModal appointment={view?.kind === "cancel" ? view.visit : null} onClose={close} onDone={reload} />
    </div>
  );
}

export default function AppointmentsPage() {
  return <PatientShell active="appointments">{() => <Appointments />}</PatientShell>;
}

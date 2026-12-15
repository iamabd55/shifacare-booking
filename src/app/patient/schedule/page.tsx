"use client";

import { useState } from "react";
import { LiveSchedule } from "@/components/LiveSchedule";
import { PatientShell } from "@/components/PatientShell";
import { BookVisitModal } from "@/components/dashboard/modals";
import styles from "@/components/dashboard/dashboard.module.css";
import type { DoctorId, Slot } from "@/lib/types";

export default function SchedulePage() {
  const [version, setVersion] = useState(0);
  const [slot, setSlot] = useState<Slot & { doctorId: DoctorId }>();
  return (
    <PatientShell active="schedule">
      {() => (
        <div className={styles.page}>
          <header className={styles.title}><h1>Next eight days</h1></header>
          <LiveSchedule version={version}
            onPick={(doctor, date, time) => setSlot({ doctorId: doctor.id, date, time })} />
          <BookVisitModal open={!!slot} initial={slot} onClose={() => setSlot(undefined)}
            onDone={() => setVersion((n) => n + 1)} />
        </div>
      )}
    </PatientShell>
  );
}

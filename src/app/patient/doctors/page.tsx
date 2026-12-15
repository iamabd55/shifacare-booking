"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { PatientShell } from "@/components/PatientShell";
import { DoctorIcon } from "@/components/doctors";
import { BookVisitModal } from "@/components/dashboard/modals";
import { Failure, SlotChoices, useResource, workingDays, type Profile } from "@/components/dashboard/shared";
import styles from "@/components/dashboard/dashboard.module.css";
import type { DoctorId, Slot } from "@/lib/types";

function Doctors() {
  const { data, error, reload } = useResource<{ doctors: Profile[] }>("/api/doctors");
  const [booking, setBooking] = useState<{ doctorId: DoctorId } & Partial<Slot>>();
  return (
    <div className={styles.page}>
      <header className={styles.title}><h1>Doctors</h1></header>
      {error ? <Failure message={error} retry={reload} /> : !data ? <p role="status">Checking availability...</p>
        : !data.doctors.length ? <p>No doctors are available.</p> : data.doctors.map((doctor) => (
          <article key={doctor.id} className={styles.profile}>
            <div className={styles.identity}>
              <DoctorIcon id={doctor.id} size={68} stroke={2.5} />
              <div>
                <h2>{doctor.name}</h2>
                <p className="muted">{doctor.speciality}</p>
              </div>
            </div>
            <div>
              <small>Working hours</small>
              <p>{workingDays(doctor)}</p>
              <p>{doctor.opens} to {doctor.closes}</p>
            </div>
            <div>
              <small>Next free times</small>
              <SlotChoices slots={doctor.nextSlots} pick={(slot) => setBooking({ doctorId: doctor.id, ...slot })} />
            </div>
            <button className="text-link" onClick={() => setBooking({ doctorId: doctor.id })}>
              Book a visit <ArrowRight size={18} aria-hidden />
            </button>
          </article>
        ))}
      <BookVisitModal open={!!booking} initial={booking} onClose={() => setBooking(undefined)} onDone={reload} />
    </div>
  );
}

export default function DoctorsPage() {
  return <PatientShell active="doctors">{() => <Doctors />}</PatientShell>;
}

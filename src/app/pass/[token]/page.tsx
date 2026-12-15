import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, CircleCheck } from "lucide-react";
import { clinicDateLabel, fullDate } from "@/lib/clinic";
import { passViewer, verifyAppointmentPass } from "@/lib/passes";
import styles from "@/components/passes/passes.module.css";

export const metadata: Metadata = {
  title: "Appointment pass | ShifaCare",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PassPage({ params }: { params: Promise<{ token: string }> }) {
  const viewer = await passViewer();
  const result = await verifyAppointmentPass((await params).token, viewer?.role);

  return (
    <main className={styles.verify}>
      <header>
        <span>ShifaCare Family Clinic</span>
        {viewer && <small>Clinic date {clinicDateLabel()}</small>}
      </header>
      <section className={styles.verification} aria-labelledby="pass-status">
        <p>Appointment pass{result.reference && ` · ${result.reference}`}</p>
        <h1 id="pass-status" className={result.valid ? styles.valid : styles.invalid}>
          {result.valid ? <CircleCheck aria-hidden /> : <AlertCircle aria-hidden />}
          {result.valid ? "Valid" : "Not valid"}
        </h1>
        {!result.valid && <p>{result.reason}</p>}
        {result.valid && result.patientName && result.date && result.time && (
          <dl className={styles.details}>
            <div><dt>Patient</dt><dd>{result.patientName}</dd></div>
            <div><dt>Doctor</dt><dd>{result.doctorName}</dd></div>
            <div><dt>Visit</dt><dd>{fullDate(result.date, result.time)}</dd></div>
          </dl>
        )}
        {viewer?.role !== "reception" && (
          <p className={styles.receptionNote}>
            Reception can <Link href="/login">sign in</Link> and scan the pass again to see visit details.
          </p>
        )}
      </section>
    </main>
  );
}

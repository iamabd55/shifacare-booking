"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ClinicHeader, type Me } from "@/components/ClinicHeader";
import { Failure, History, useResource } from "@/components/dashboard/shared";
import { getJson, HOME } from "@/lib/client";
import { clinicDateLabel, dateAt, dateTime, fullDate, shortDate, SLOT_MINUTES } from "@/lib/clinic";
import type { AdminAppointment } from "@/lib/types";
import styles from "./doctor.module.css";

// The clinic clock is fixed: it is always 09:00 on the clinic date from /api/me.
const NOW = "09:00";
const REFRESH_MS = 5000;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** "Now", "In 2 hours 30 minutes", "Tomorrow" or "In 3 days". */
function howSoon({ date, time }: AdminAppointment, today: string): string {
  if (date === dateAt(1, today)) return "Tomorrow";
  if (date !== today) return `In ${(Date.parse(date) - Date.parse(today)) / 86_400_000} days`;
  const total = (Date.parse(dateTime(date, time)) - Date.parse(dateTime(today, NOW))) / 60_000;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!total) return "Now";
  return "In " + [hours && plural(hours, "hour"), minutes && plural(minutes, "minute")].filter(Boolean).join(" ");
}

function dayName(date: string, today: string): string {
  if (date === today) return "Today,";
  return date === dateAt(1, today) ? "Tomorrow," : "";
}

/** The browser keeps <details> open or closed by itself, so a refresh does not close it. */
function ChangeLog({ visit }: { visit: AdminAppointment }) {
  if (!visit.changes.length) return null;
  return (
    <details className={styles.log}>
      <summary>Change history ({visit.changes.length})</summary>
      <History changes={visit.changes} />
    </details>
  );
}

function NextVisit({ visit, today }: { visit: AdminAppointment; today: string }) {
  return (
    <section className={styles.next} aria-labelledby="next-title">
      <div>
        <h2 id="next-title">Next visit</h2>
        <p className={styles.bigTime}>{visit.time}</p>
        <p className={styles.soon}>{howSoon(visit, today)}</p>
      </div>
      <div className={styles.person}>
        <h3>{visit.patientName}</h3>
        <p>{fullDate(visit.date, visit.time)}, {SLOT_MINUTES} minutes</p>
        <div className={styles.reason}>
          <small>Reason for the visit</small>
          {visit.reason ? <p>{visit.reason}</p> : <p className="muted">None given</p>}
        </div>
        <ChangeLog visit={visit} />
      </div>
    </section>
  );
}

function LaterVisits({ visits, today }: { visits: AdminAppointment[]; today: string }) {
  const days = [...new Set(visits.map((visit) => visit.date))];
  return (
    <section className={styles.later}>
      <h2>After that</h2>
      {!days.length && <p className={styles.none}>No other visits are booked.</p>}
      {days.map((date) => (
        <div key={date} className={styles.day}>
          <h3>{dayName(date, today)} {clinicDateLabel(date)}</h3>
          <ul>
            {visits.filter((visit) => visit.date === date).map((visit) => (
              <li key={visit.id} className={styles.visit}>
                <p className={styles.time}>{visit.time}</p>
                <div>
                  <h4>{visit.patientName}</h4>
                  {visit.reason && <p className="muted">{visit.reason}</p>}
                  <ChangeLog visit={visit} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function OldVisits({ visits }: { visits: AdminAppointment[] }) {
  if (!visits.length) return <p className={styles.none}>No past or cancelled visits.</p>;
  return (
    <details className={styles.old}>
      <summary>Past or cancelled visits ({visits.length})</summary>
      <ul>
        {visits.map((visit) => {
          const cancelled = visit.status === "CANCELLED";
          return (
            <li key={visit.id}>
              <div>
                <p className={cancelled ? styles.struck : undefined}>{shortDate(visit.date, visit.time)}</p>
                <p className="status cancelled">{cancelled ? <><X size={16} aria-hidden />Cancelled</> : "Past"}</p>
              </div>
              <div>
                <h3>{visit.patientName}</h3>
                {visit.reason && <p className="muted">{visit.reason}</p>}
                <ChangeLog visit={visit} />
              </div>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export default function DoctorPage() {
  const { data: me, error: meError, reload: reloadMe } = useResource<Me>("/api/me");
  const [visits, setVisits] = useState<AdminAppointment[] | null>(null);
  const [error, setError] = useState("");
  const loading = useRef(false);
  const role = me?.user.role;

  const load = useCallback(async () => {
    if (loading.current) return; // never two requests at once, so an old answer cannot replace a newer one
    loading.current = true;
    try {
      setVisits((await getJson<{ appointments: AdminAppointment[] }>("/api/doctor/appointments")).appointments);
      setError("");
    } catch (e) {
      setError((e as Error).message); // the last good list stays on screen
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    if (role && role !== "doctor") window.location.replace(HOME[role]);
  }, [role]);

  // Bookings can change at any moment: refresh every 5 seconds, and at once when the doctor returns to this tab.
  useEffect(() => {
    if (role !== "doctor") return;
    const refresh = () => { if (document.visibilityState === "visible") load(); };
    load();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [role, load]);

  function retry() {
    setError("");
    load();
  }

  if (!me || role !== "doctor") {
    return (
      <main className={`page-status ${styles.status}`}>
        {meError ? <Failure message={meError} retry={reloadMe} /> : <p role="status">Loading your visits...</p>}
      </main>
    );
  }

  const today = me.clinicDate.iso;
  // YYYY-MM-DD and HH:MM sort correctly as plain text.
  const isComing = (visit: AdminAppointment) =>
    visit.status === "BOOKED" && `${visit.date} ${visit.time}` >= `${today} ${NOW}`;
  const [next, ...later] = visits?.filter(isComing) ?? [];
  const old = visits?.filter((visit) => !isComing(visit)).reverse() ?? [];
  const todayCount = visits?.filter((visit) => visit.status === "BOOKED" && visit.date === today).length;

  return (
    <div className="app">
      <ClinicHeader me={me} />
      <main className={`shell-main ${styles.page}`}>
        <header className={styles.title}>
          <h1>{me.user.name}</h1>
          {visits && (
            <p>
              {todayCount ? `${plural(todayCount, "visit")} booked for today` : "No visits booked for today"}, {clinicDateLabel(today)}
              <small>Updates every 5 seconds</small>
            </p>
          )}
        </header>
        {error && (
          <Failure retry={retry}
            message={visits ? `The list could not be updated and may be out of date. ${error}` : error} />
        )}
        {!visits && !error && <p className={styles.none} role="status">Loading your visits...</p>}
        {visits && (
          <>
            {next ? <NextVisit key={next.id} visit={next} today={today} /> : (
              <section className={styles.empty}>
                <h2>No upcoming visits</h2>
                <p className="muted">A new booking will appear here by itself.</p>
              </section>
            )}
            {next && <LaterVisits visits={later} today={today} />}
            <OldVisits visits={old} />
          </>
        )}
      </main>
    </div>
  );
}

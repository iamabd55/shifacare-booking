"use client";

import { useEffect, useState } from "react";
import { CircleAlert } from "lucide-react";
import { getJson } from "@/lib/client";
import { CLINIC_TZ, shortDate } from "@/lib/clinic";
import type { Appointment, Change, Doctor, Slot } from "@/lib/types";
import styles from "./dashboard.module.css";

export type VisitRecord = Appointment & { canChange: boolean; changes: Change[] };
export type Profile = Doctor & { nextSlots: Slot[] };

export function useResource<T>(url: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    getJson<T>(url).then(
      (value) => { if (active) setData(value); },
      (e: Error) => { if (active) setError(e.message); },
    );
    return () => { active = false; };
  }, [url, version]);
  function reload() {
    setError("");
    setVersion((v) => v + 1);
  }
  return { data, error, reload };
}

export function Failure({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className={styles.failure} role="alert">
      <CircleAlert size={19} aria-hidden />
      <span>{message}</span>
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  );
}

const weekdays = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function workingDays({ weekdays: days }: Doctor) {
  return days.length > 2 && days.at(-1)! - days[0] === days.length - 1
    ? weekdays[days[0]] + " to " + weekdays[days.at(-1)!]
    : days.map((day) => weekdays[day]).join(", ");
}

export function SlotChoices({ slots, pick }: { slots: Slot[]; pick?: (slot: Slot) => void }) {
  if (!slots.length) return <p className="muted">No free times found. Try another day.</p>;
  return (
    <ul className={styles.choices}>
      {slots.map((slot) => (
        <li key={slot.date + slot.time}>
          {pick ? <button onClick={() => pick(slot)}>{shortDate(slot.date, slot.time)}</button>
            : shortDate(slot.date, slot.time)}
        </li>
      ))}
    </ul>
  );
}

const recordedAt = new Intl.DateTimeFormat("en-GB", {
  timeZone: CLINIC_TZ, dateStyle: "medium", timeStyle: "short",
});

export function History({ changes }: { changes: Change[] }) {
  if (!changes.length) return <p className="muted">No changes recorded.</p>;
  return (
    <ol className={styles.history}>
      {changes.map((change) => (
        <li key={change.id}>
          {change.action === "BOOKED" ? "Booked" : change.action === "CANCELLED" ? "Cancelled" : "Moved from"}
          {change.old && " " + shortDate(change.old.date, change.old.time)}
          {change.old && change.new && " to"}
          {change.new && " " + shortDate(change.new.date, change.new.time)}
          <small>{change.by} · {recordedAt.format(new Date(change.at))} PKT</small>
        </li>
      ))}
    </ol>
  );
}

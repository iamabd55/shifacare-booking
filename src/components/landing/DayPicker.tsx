"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { resolveDate } from "@/lib/assistant/dates";
import { clinicDateLabel, dateAt, weekday } from "@/lib/clinic";

const PHRASES = ["kal", "parson", "Friday", "Saturday", "next Monday", "agle mangal"];

/** Hover a phrase to see the day it means. Uses the same date code as the real assistant. */
export function DayPicker({ today }: { today: string }) {
  const [phrase, setPhrase] = useState("parson");
  const chosen = resolveDate(phrase, today)[0];
  const days = Array.from({ length: 8 }, (_, i) => dateAt(i, today));
  const closed = weekday(chosen) > 5;
  return (
    <div className="days">
      <div className="days-phrases">
        {PHRASES.map((p) => (
          <button key={p} aria-pressed={p === phrase} onPointerEnter={() => setPhrase(p)} onFocus={() => setPhrase(p)} onClick={() => setPhrase(p)}>
            &ldquo;{p}&rdquo;
          </button>
        ))}
      </div>
      <div className="days-strip" aria-hidden>
        {days.map((date) => {
          const [name, number] = clinicDateLabel(date).split(" ");
          return (
            <div key={date} className={`day ${weekday(date) > 5 ? "closed" : ""} ${date === chosen ? "chosen" : ""}`}>
              {date === chosen && <motion.span layoutId="chosen-day" className={`day-marker ${closed ? "red" : ""}`} transition={{ type: "spring", duration: 0.45, bounce: 0.18 }} />}
              <small>{date === today ? "Today" : name}</small><b>{number}</b>
            </div>
          );
        })}
      </div>
      <p className="days-answer" aria-live="polite">
        <strong>{clinicDateLabel(chosen)}.</strong> {closed ? "The clinic is closed, so you get the next free times instead." : "Open. You see the free times straight away."}
      </p>
    </div>
  );
}

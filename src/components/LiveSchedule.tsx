"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { DoctorIcon } from "./doctors";
import { getJson } from "@/lib/client";
import { clinicDateLabel, weekday } from "@/lib/clinic";
import type { Doctor, DoctorId, Schedule } from "@/lib/types";

const LABEL = { free: "Free", booked: "Booked", mine: "Yours", past: "Past" };

/** Free and booked slots from the database. `version` changes when the page knows a booking changed. */
export function LiveSchedule({ version, href, onPick, nameAt }: {
  version: unknown;
  href?: string; // link to the full page
  onPick?: (doctor: Doctor, date: string, time: string) => void;
  nameAt?: (doctor: DoctorId, date: string, time: string) => string | undefined; // reception only
}) {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [doctorId, setDoctorId] = useState<DoctorId>("nadia");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    getJson<Schedule>("/api/schedule").then((next) => { setSchedule(next); setError(""); }, (e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 8000);
    return () => clearInterval(timer);
  }, [load, version]);

  const doctor = schedule?.doctors.find((d) => d.id === doctorId);
  return (
    <section className="schedule" id="schedule">
      <div className="section-head">
        <div><h2>Live schedule {href && <Link className="text-link" href={href}>Full page <ArrowRight size={15} aria-hidden /></Link>}</h2>
          <p className="muted">{onPick ? "Pick a free time to book it. Nothing is saved until you confirm." : "Every slot for the next eight days."}</p></div>
        <ul className="legend"><li className="free">Free</li><li className="booked">Booked</li>{onPick && <li className="mine">Yours</li>}</ul>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!schedule || !doctor ? !error && <div className="schedule-loading" role="status">Loading the schedule...</div> : (
        <>
          <div className="doctor-tabs">
            {schedule.doctors.map((d) => (
              <button key={d.id} aria-pressed={d.id === doctorId} onClick={() => setDoctorId(d.id)}>
                {d.id === doctorId && <motion.span layoutId="doctor-tab" className="tab-marker" transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} />}
                <DoctorIcon id={d.id} size={30} stroke={3} />
                <span><strong>{d.name}</strong><small>{d.speciality}, {d.opens} to {d.closes}</small></span>
              </button>
            ))}
          </div>
          <div className="schedule-days" key={doctorId} tabIndex={0} aria-label={`Slots for ${doctor.name}`}>
            {schedule.days.map(({ date, slots }, index) => {
              const [name, number, month] = clinicDateLabel(date).split(" ");
              return (
                <div key={date} className="schedule-day">
                  <div className="schedule-date"><small>{index === 0 ? "Today" : name}</small><strong>{number} {month}</strong></div>
                  {slots[doctorId].map(({ time, status }) => {
                    const patient = nameAt?.(doctorId, date, time);
                    const text = <><b>{time}</b><small>{patient ?? LABEL[status]}</small></>;
                    return status === "free" && onPick
                      ? <button key={time} className="slot free" aria-label={`Book ${clinicDateLabel(date)} at ${time}`} onClick={() => onPick(doctor, date, time)}>{text}</button>
                      : <div key={time} className={`slot ${status}`}>{text}</div>;
                  })}
                  {!slots[doctorId].length && <div className="slot off">{weekday(date) > 5 ? "Clinic closed" : "Not working"}</div>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

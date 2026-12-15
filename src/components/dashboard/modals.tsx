"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, CalendarPlus, QrCode } from "lucide-react";
import { DoctorIcon } from "@/components/doctors";
import { clinicDateLabel, fullDate, SLOT_MINUTES } from "@/lib/clinic";
import type { Appointment, DoctorId, Schedule, Slot } from "@/lib/types";
import { Dialog } from "./Dialog";
import { Review } from "./Review";
import { Failure, History, SlotChoices, useResource, workingDays, type Profile, type VisitRecord } from "./shared";
import styles from "./dashboard.module.css";

type Initial = { doctorId?: DoctorId; date?: string; time?: string };
type Close = { onClose: () => void };
type Edit = Close & { onDone: () => void };
type Visit = { appointment: Appointment | null };
type Details = Close & Visit & {
  onMove: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
  onPass: (appointment: Appointment) => void;
};
type DoctorDetails = Close & { doctorId: DoctorId | null; onBook: (doctorId: DoctorId) => void };

export function BookVisitModal({ open, ...props }: Edit & { open: boolean; initial?: Initial }) {
  return open ? <Picker {...props} /> : null;
}

export function MoveVisitModal({ appointment, ...props }: Edit & Visit) {
  return appointment ? <Picker key={appointment.id} appointment={appointment} {...props} /> : null;
}

export function CancelVisitModal({ appointment, ...props }: Edit & Visit) {
  return appointment ? <Review key={appointment.id} appointment={appointment} {...props} /> : null;
}

function Picker({ appointment, initial, onClose, onDone }: Edit & { appointment?: Appointment; initial?: Initial }) {
  const { data, error, reload } = useResource<Schedule>("/api/schedule");
  const [doctorId, setDoctorId] = useState(appointment?.doctorId ?? initial?.doctorId);
  const [date, setDate] = useState(initial?.date);
  const [time, setTime] = useState(initial?.time);
  const doctor = data?.doctors.find((d) => d.id === doctorId);
  const title = !doctorId ? "Choose a doctor" : !date ? "Choose a day" : "Choose a time";

  function pick(slot: Slot) {
    setDate(slot.date);
    setTime(slot.time);
  }
  function back() {
    if (date) setDate(undefined);
    else setDoctorId(undefined);
    setTime(undefined);
  }

  if (doctor && date && time) return (
    <Review key={date + time} doctor={doctor} target={{ date, time }} appointment={appointment}
      onClose={onClose} onDone={onDone} onBack={() => { setTime(undefined); reload(); }} onPick={pick} />
  );

  const days = doctor ? data?.days.filter((day) => day.slots[doctor.id].length).map((day) => {
    const busy = Object.values(day.slots).flat().filter((s) => s.status === "mine");
    const free = day.slots[doctor.id].filter((s) => s.status === "free" && !busy.some((b) => b.time === s.time));
    return { date: day.date, free };
  }) : [];
  const times = days?.find((day) => day.date === date)?.free;

  return (
    <Dialog title={title} onClose={onClose}>
      {error && <Failure message={error} retry={reload} />}
      {!data && !error && <p role="status">Loading the clinic schedule...</p>}
      {data && !doctor && (
        <div className={styles.rows}>
          {data.doctors.map((d) => (
            <button key={d.id} onClick={() => setDoctorId(d.id)}>
              <DoctorIcon id={d.id} size={38} stroke={3} />
              <span>{d.name}<small>{d.speciality}</small></span>
              <ArrowRight size={19} aria-hidden />
            </button>
          ))}
          {!data.doctors.length && <p>No doctors are available.</p>}
        </div>
      )}
      {doctor && (
        <>
          <div>
            <h3>{doctor.name}</h3>
            <p className="muted">{doctor.speciality} · {doctor.opens} to {doctor.closes}</p>
            {appointment && <p className={styles.current}>Current visit<br />{fullDate(appointment.date, appointment.time)}</p>}
          </div>
          {date ? (
            <div>
              <p>{clinicDateLabel(date)} · {SLOT_MINUTES} minutes</p>
              <div className={styles.times}>
                {times?.map((s) => <button key={s.time} onClick={() => setTime(s.time)}>{s.time}</button>)}
              </div>
              {!times?.length && <p className="muted">No free times. Choose another day.</p>}
            </div>
          ) : (
            <div className={styles.rows}>
              {days?.map((day) => (
                <button key={day.date} disabled={!day.free.length} onClick={() => setDate(day.date)}>
                  <span>{clinicDateLabel(day.date)}</span>
                  <small>{day.free.length ? day.free.length + " free" : "Full"}</small>
                  <ArrowRight size={18} aria-hidden />
                </button>
              ))}
              {!days?.some((day) => day.free.length) && <p>No free visits in the next eight days.</p>}
            </div>
          )}
          {(date || !appointment) && <button className="text-link" onClick={back}>
            <ArrowLeft size={18} aria-hidden /> {date ? "Change day" : "Change doctor"}
          </button>}
        </>
      )}
    </Dialog>
  );
}

export function VisitDetailsModal({ appointment, ...props }: Details) {
  return appointment ? <VisitDetails key={appointment.id} id={appointment.id} {...props} /> : null;
}

function VisitDetails({ id, onClose, onMove, onCancel, onPass }: Omit<Details, "appointment"> & { id: string }) {
  const { data, error, reload } = useResource<{ appointment: VisitRecord }>(`/api/appointments/${id}`);
  const visit = data?.appointment;
  return (
    <Dialog title="Visit details" onClose={onClose}>
      {error ? <Failure message={error} retry={reload} /> : !visit ? <p role="status">Loading your visit...</p> : (
        <>
          <div>
            <h3>{visit.doctorName}</h3>
            <p className="muted">{visit.speciality}</p>
          </div>
          <div>
            <p>{fullDate(visit.date, visit.time)}</p>
            <p className="muted">{SLOT_MINUTES} minutes · {visit.status === "CANCELLED" ? "Cancelled" : visit.canChange ? "Booked" : "Past"}</p>
          </div>
          <div><small>Reason for visit</small>{visit.reason || "No reason provided"}</div>
          <div><h4>Change history</h4><History changes={visit.changes} /></div>
          {visit.canChange && <div className={styles.actions}>
            <button className="button quiet" onClick={() => onCancel(visit)}>Cancel visit</button>
            <button className="button quiet" onClick={() => onPass(visit)}><QrCode size={18} aria-hidden />Pass</button>
            <button className="button" onClick={() => onMove(visit)}>Move visit</button>
          </div>}
        </>
      )}
    </Dialog>
  );
}

export function DoctorDetailsModal({ doctorId, ...props }: DoctorDetails) {
  return doctorId ? <DoctorProfile key={doctorId} doctorId={doctorId} {...props} /> : null;
}

function DoctorProfile({ doctorId, onClose, onBook }: DoctorDetails) {
  const { data, error, reload } = useResource<{ doctors: Profile[] }>("/api/doctors");
  const doctor = data?.doctors.find((d) => d.id === doctorId);
  return (
    <Dialog title={doctor?.name ?? "Doctor details"} onClose={onClose}>
      {error ? <Failure message={error} retry={reload} /> : !data ? <p role="status">Loading profile...</p>
        : !doctor ? <p>This doctor is unavailable.</p> : (
          <>
            <div className={styles.identity}>
              <DoctorIcon id={doctor.id} size={52} stroke={3} />
              <h3>{doctor.speciality}</h3>
            </div>
            <div><small>Working hours</small>{workingDays(doctor)}<br />{doctor.opens} to {doctor.closes}</div>
            <div><h4>Next free times</h4><SlotChoices slots={doctor.nextSlots} /></div>
            <div className={styles.actions}>
              <button className="button" onClick={() => onBook(doctor.id)}><CalendarPlus size={18} aria-hidden />Book a visit</button>
            </div>
          </>
        )}
    </Dialog>
  );
}

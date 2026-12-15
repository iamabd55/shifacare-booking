"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { DoctorIcon } from "../doctors";
import { askAfterLogin } from "./ask";
import type { DoctorId } from "@/lib/types";

const DOCTORS: { id: DoctorId; first: string; name: string; speciality: string; days: string; week: number[]; hours: string }[] = [
  { id: "nadia", first: "Nadia", name: "Nadia Rehman", speciality: "General Physician", days: "Monday to Friday", week: [1, 2, 3, 4, 5], hours: "10:00 to 13:00" },
  { id: "kashif", first: "Kashif", name: "Kashif Mir", speciality: "Dentist", days: "Monday, Wednesday, Friday", week: [1, 3, 5], hours: "15:00 to 18:00" },
  { id: "amna", first: "Amna", name: "Amna Farooq", speciality: "Paediatrician (children)", days: "Tuesday, Thursday", week: [2, 4], hours: "11:00 to 14:00" },
];

/** Large names. Pointing at one, or tabbing to it, shows that doctor's week and drawing. */
export function Doctors() {
  const [active, setActive] = useState(DOCTORS[0]);
  return (
    <div className="doctors">
      <ul>
        {DOCTORS.map((doctor) => (
          <li key={doctor.id} className={doctor.id === active.id ? "active" : ""} onPointerEnter={() => setActive(doctor)}>
            <button aria-pressed={doctor.id === active.id} onFocus={() => setActive(doctor)} onClick={() => setActive(doctor)}>
              <span className="doctor-name"><i>Dr.</i> {doctor.name}</span>
              <span className="doctor-facts">{doctor.speciality}. {doctor.days}, {doctor.hours}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="doctor-detail" key={active.id}>
        <DoctorIcon id={active.id} size={220} stroke={1.6} />
        <div className="doctor-week" role="img" aria-label={`Works ${active.days}`}>
          {["Mon", "Tue", "Wed", "Thu", "Fri"].map((day, i) => <span key={day} className={active.week.includes(i + 1) ? "on" : ""}>{day}</span>)}
        </div>
        <p>{active.hours}</p>
        <Link className="text-link" href="/login" onClick={() => askAfterLogin(`Book me with Dr. ${active.first} on `)}>Book with Dr. {active.first} <ArrowRight size={17} aria-hidden /></Link>
      </div>
    </div>
  );
}

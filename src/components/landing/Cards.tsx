"use client";
import Link from "next/link";
import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Check, LockKeyhole, Phone } from "lucide-react";

/** Fades content in once, the first time it is scrolled into view. */
export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const still = useReducedMotion();
  return (
    <motion.div className={className} initial={{ opacity: 0, transform: still ? "none" : "translateY(22px)" }}
      whileInView={{ opacity: 1, transform: still ? "none" : "translateY(0px)" }} viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, delay, ease: [0.23, 1, 0.32, 1] }}>{children}</motion.div>
  );
}

/** A card with a soft light that follows the cursor. */
function GlowCard({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const glow = useRef<HTMLDivElement>(null);
  return (
    <article className={`glow-card ${className}`} onPointerMove={(e) => {
      const box = e.currentTarget.getBoundingClientRect();
      if (glow.current) glow.current.style.transform = `translate(${e.clientX - box.left - 180}px, ${e.clientY - box.top - 180}px)`;
    }}>
      <div ref={glow} className="glow" aria-hidden />{children}
    </article>
  );
}

export function Promises() {
  return (
    <div className="promises">
      <Reveal className="wide"><GlowCard>
        <div className="art art-slots" aria-hidden><span>11:00<i className="first">You</i></span><span>11:30<i className="second">Next</i></span><span>12:00</span></div>
        <h3>One slot, one patient</h3>
        <p>If someone already has that time, you are told at once and offered the nearest free ones.</p>
      </GlowCard></Reveal>
      <Reveal delay={0.06}><GlowCard>
        <div className="art art-confirm" aria-hidden><span><Check size={18} /> Confirm</span></div>
        <h3>You have the last word</h3>
        <p>Nothing is booked, moved or cancelled until you confirm it.</p>
      </GlowCard></Reveal>
      <Reveal><GlowCard>
        <div className="art art-private" aria-hidden><span /><span className="mine"><LockKeyhole size={15} /> Your visit</span><span /></div>
        <h3>Your visits stay yours</h3>
        <p>Other patients can never see your name or your appointments.</p>
      </GlowCard></Reveal>
      <Reveal className="wide" delay={0.06}><GlowCard className="urgent">
        <a className="art art-urgent" href="tel:1122"><Phone size={30} aria-hidden /> 1122</a>
        <h3>Some things cannot wait for a slot</h3>
        <p>Describe an emergency and the assistant stops booking and sends you to urgent help.</p>
      </GlowCard></Reveal>
    </div>
  );
}

const WEEK = ["M", "T", "W", "T", "F"];
const DOCTORS = [
  { name: "Dr. Nadia Rehman", role: "General Physician", hours: "10:00 - 13:00", days: [0, 1, 2, 3, 4], when: "Monday to Friday" },
  { name: "Dr. Kashif Mir", role: "Dentist", hours: "15:00 - 18:00", days: [0, 2, 4], when: "Monday, Wednesday, Friday" },
  { name: "Dr. Amna Farooq", role: "Paediatrician (children)", hours: "11:00 - 14:00", days: [1, 3], when: "Tuesday, Thursday" },
];

export function Doctors() {
  return (
    <div className="doctor-list">
      {DOCTORS.map((doctor, i) => (
        <Reveal key={doctor.name} delay={i * 0.05}>
          <Link href="/login" className="doctor-row">
            <div><h3>{doctor.name}</h3><p>{doctor.role}</p></div>
            <div className="doctor-week" role="img" aria-label={doctor.when}>
              {WEEK.map((letter, d) => <span key={d} className={doctor.days.includes(d) ? "on" : ""} style={{ transitionDelay: `${d * 35}ms` }}>{letter}</span>)}
            </div>
            <strong>{doctor.hours}</strong>
            <ArrowUpRight className="doctor-arrow" size={26} aria-hidden />
          </Link>
        </Reveal>
      ))}
    </div>
  );
}

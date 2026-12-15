"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { ArrowRight, Check, CircleCheck, LoaderCircle } from "lucide-react";

// What happens at each stage, and how long it stays before the next one.
const ASKED = 1, LOOKING = 2, CHECKING = 3, PROPOSED = 4, CONFIRMED = 5;
const STAY = [500, 900, 1000, 1400, 3800, 4600];
const TIMES = ["10:00", "10:30", "11:00", "11:30", "12:00"];
const enter = {
  initial: { opacity: 0, transform: "translateY(10px)" },
  animate: { opacity: 1, transform: "translateY(0px)" },
  exit: { opacity: 0 },
  transition: { duration: 0.35, ease: [0.23, 1, 0.32, 1] as const },
};

/** An example conversation. The visitor can press Confirm, or it continues by itself. */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const still = useReducedMotion();
  const [stage, setStage] = useState(0);
  const rotateX = useSpring(useMotionValue(0), { stiffness: 120, damping: 18 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 120, damping: 18 });

  useEffect(() => {
    if (still) return setStage((s) => Math.max(s, PROPOSED));
    if (!visible) return;
    const timer = setTimeout(() => setStage((s) => (s + 1) % STAY.length), STAY[stage]);
    return () => clearTimeout(timer);
  }, [stage, visible, still]);

  function tilt(e: React.PointerEvent<HTMLDivElement>) {
    if (still || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    rotateY.set(((e.clientX - box.left) / box.width - 0.5) * 9);
    rotateX.set((0.5 - (e.clientY - box.top) / box.height) * 9);
  }

  const day = stage === CONFIRMED ? "Fri" : "Thu";
  return (
    <div ref={ref} className="demo" onPointerMove={tilt} onPointerLeave={() => { rotateX.set(0); rotateY.set(0); }}>
      <motion.div className="demo-scene" style={{ rotateX, rotateY }}>
        <div className="demo-chat">
          <AnimatePresence>
            {stage >= ASKED && <motion.p key="ask" {...enter} className="demo-ask">Parson busy hoon, Friday kar do</motion.p>}
            {stage >= LOOKING && (
              <motion.ul key="steps" {...enter} className="demo-steps">
                <Step done={stage > LOOKING}>Looking up your appointment</Step>
                {stage >= CHECKING && <motion.div {...enter}><Step done={stage > CHECKING}>Checking Dr. Nadia on Friday</Step></motion.div>}
              </motion.ul>
            )}
            {stage >= PROPOSED && (
              <motion.div key="card" {...enter} className="demo-card">
                <div className="demo-move"><span>Thu 17 Dec, 11:00</span><ArrowRight size={16} aria-label="to" /><strong>Fri 18 Dec, 11:00</strong></div>
                {stage === CONFIRMED
                  ? <motion.p {...enter} className="demo-done"><CircleCheck size={18} aria-hidden /> Ho gaya. Appointment moved.</motion.p>
                  : <button className="l-button small" onClick={() => setStage(CONFIRMED)}><Check size={16} aria-hidden /> Confirm</button>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="demo-calendar" aria-hidden>
          <span />{["Thu 17", "Fri 18"].map((label) => <b key={label}>{label}</b>)}
          {TIMES.map((time) => (
            <div key={time} className="demo-row">
              <span>{time}</span>
              {["Thu", "Fri"].map((column) => (
                <div key={column} className={`demo-slot ${stage === CHECKING && column === "Fri" && time === "11:00" ? "checking" : ""}`}>
                  {time === "11:00" && day === column && (
                    <motion.div layoutId="visit" className="demo-visit" transition={{ type: "spring", duration: 0.7, bounce: 0.22 }}>Bilal</motion.div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
  return <li>{done ? <Check size={15} aria-hidden /> : <LoaderCircle size={15} className="spin" aria-hidden />}{children}</li>;
}

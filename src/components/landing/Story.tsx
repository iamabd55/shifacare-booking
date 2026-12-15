"use client";
import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { useMotionValueEvent, useScroll } from "motion/react";

const STAGES = [
  { title: "Ask", text: "Write the way you speak, in English or Roman Urdu. You can also record your voice." },
  { title: "Find", text: "ShifaCare works out the date and reads the clinic schedule. You only see times that are free." },
  { title: "Confirm", text: "Check the doctor, the day and the time. Your visit is booked only after you press Confirm." },
];
const WEEK = [["Tue", 15], ["Wed", 16], ["Thu", 17], ["Fri", 18], ["Mon", 21]] as const;
const TIMES = ["10:30", "11:00", "11:30", "12:00"];

/** One picture with three states. CSS moves it between them using data-stage. */
function StoryPicture({ stage }: { stage: number }) {
  return (
    <div className="story-picture" data-stage={stage} role="img"
      aria-label="Example: a patient asks for Friday at 11 in Roman Urdu, free times appear, and the visit is confirmed.">
      <p className="story-message"><span>Jumma ko Dr. Nadia se <b>11 baje</b> milna hai</span></p>
      <div className="story-week">
        {WEEK.map(([day, number]) => <div key={day} className={number === 18 ? "match" : ""}><small>{day}</small>{number}</div>)}
      </div>
      <div className="story-times">
        {TIMES.map((time) => <span key={time} className={time === "11:00" ? "match" : ""}>{time}</span>)}
      </div>
      <div className="story-done">
        <span><Check size={30} strokeWidth={2.5} aria-hidden /></span>
        <p>Visit booked<small>Dr. Nadia Rehman, Fri 18 Dec 2026 at 11:00</small></p>
      </div>
    </div>
  );
}

/** The picture stays in place while the three texts scroll past it. On phones each text has its own picture. */
export function Story() {
  const section = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start center", "end center"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => setStage(Math.max(0, Math.min(2, Math.floor(v * 3)))));
  return (
    <section id="how" className="story" ref={section}>
      <div className="story-texts">
        {STAGES.map(({ title, text }, i) => (
          <div key={title} className={`story-stage ${i === stage ? "active" : ""}`}>
            <h2>{title}</h2>
            <p>{text}</p>
            <div className="story-phone"><StoryPicture stage={i} /></div>
          </div>
        ))}
      </div>
      <div className="story-sticky"><StoryPicture stage={stage} /></div>
    </section>
  );
}

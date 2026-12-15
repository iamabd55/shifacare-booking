"use client";
import { useState } from "react";
import { ArrowDown, Check, LockKeyhole, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

const ITEMS = [
  {
    title: "Times that are really free",
    text: "Every answer is checked against the clinic schedule. If someone has just taken a time, you are told, and shown the nearest free ones.",
    picture: <ul className="why-times">{[["10:00", "Booked"], ["10:30", "Booked"], ["11:00", "Free"], ["11:30", "Free"], ["12:00", "Booked"]].map(([time, state]) => <li key={time} className={state.toLowerCase()}><b>{time}</b>{state}</li>)}</ul>,
  },
  {
    title: "English and Roman Urdu",
    text: "Say kal, parson, Jumma or next Monday. ShifaCare turns it into the correct date and shows it before anything is booked.",
    picture: <dl className="why-words">{[["kal", "Wed 16 Dec"], ["parson", "Thu 17 Dec"], ["Jumma", "Fri 18 Dec"]].map(([word, date]) => <div key={word}><dt>{word}</dt><dd>{date}</dd></div>)}</dl>,
  },
  {
    title: "Nothing changes before you confirm",
    text: "You see the old time and the new time side by side. Until you press Confirm, your visit stays exactly as it was.",
    picture: <div className="why-move"><p>Thu 17 Dec, 11:00<small>Still booked</small></p><ArrowDown size={34} strokeWidth={1.5} aria-hidden /><p>Fri 18 Dec, 11:00<small>Waiting for you to confirm</small></p></div>,
  },
  {
    title: "Your visits stay private",
    text: "You only see your own appointments. Other patients never see your name, your doctor or your reason for coming in.",
    picture: <ul className="why-private"><li><LockKeyhole size={24} aria-hidden /><span /></li><li className="own"><Check size={24} aria-hidden />Your visit, 11:00</li><li><LockKeyhole size={24} aria-hidden /><span /></li><li><LockKeyhole size={24} aria-hidden /><span /></li></ul>,
  },
];

export function Why() {
  const [open, setOpen] = useState(0);
  return (
    <div className="why">
      <div className="why-picture" aria-hidden>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={open} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16, transition: { duration: 0.15 } }} transition={{ duration: 0.45, ease: EASE }}>
            {ITEMS[open].picture}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="why-items">
        {ITEMS.map(({ title, text }, i) => (
          <motion.div key={title} layout="position" className="why-item" transition={{ duration: 0.35, ease: EASE }}>
            <h3><button aria-expanded={open === i} aria-controls={`why-${i}`} onClick={() => setOpen(i)}>{title}<Plus size={26} strokeWidth={1.5} aria-hidden /></button></h3>
            <p id={`why-${i}`} hidden={open !== i}>{text}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

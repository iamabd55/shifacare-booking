"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { askAfterLogin } from "./ask";

const EXAMPLES = ["Kal subah appointment chahiye", "Can I see Dr. Nadia on Friday?", "Meri appointment Monday ko kar do"];

/** Types each example, waits, removes it, then starts the next one. */
function useTypedExample() {
  const still = useReducedMotion();
  const [state, setState] = useState({ example: 0, length: 0, removing: false });
  const text = EXAMPLES[state.example];
  useEffect(() => {
    if (still) return;
    const full = !state.removing && state.length === text.length;
    const timer = setTimeout(() => setState(({ example, length, removing }) => {
      if (full) return { example, length, removing: true };
      if (removing && length === 0) return { example: (example + 1) % EXAMPLES.length, length: 0, removing: false };
      return { example, length: length + (removing ? -1 : 1), removing };
    }), full ? 2000 : state.removing ? 18 : 48);
    return () => clearTimeout(timer);
  }, [state, still, text]);
  return still ? EXAMPLES[0] : text.slice(0, state.length);
}

export function AskBox() {
  const [text, setText] = useState("");
  const example = useTypedExample();
  const router = useRouter();
  return (
    <form className="ask-box" onSubmit={(e) => { e.preventDefault(); askAfterLogin(text); router.push("/login"); }}>
      <div>
        <input aria-label="What do you need? You can write in English or Roman Urdu" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
        {!text && <span className="typed" aria-hidden>{example}<i /></span>}
      </div>
      <button className="button">Continue <ArrowRight size={19} aria-hidden /></button>
    </form>
  );
}

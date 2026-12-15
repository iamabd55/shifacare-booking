"use client";
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/** Two example lines beside the heart: the patient asks, ShifaCare types, then answers. */
export function HeroChat() {
  const still = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = [1300, 2300, 3900].map((delay, i) => setTimeout(() => setStep(i + 1), still ? 0 : delay));
    return () => timers.forEach(clearTimeout);
  }, [still]);
  return (
    <div className="hero-chat" role="group" aria-label="Example conversation">
      {step >= 1 && <p className="line patient">Kal 11 baje appointment mil sakti hai?</p>}
      {step === 2 && <p className="line reply typing" aria-hidden><i /><i /><i /></p>}
      {step >= 3 && <p className="line reply">Wed 16 Dec at 11:00 is free with Dr. Nadia. Confirm?</p>}
    </div>
  );
}

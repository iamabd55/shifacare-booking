"use client";
import Link from "next/link";
import { useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { Logo } from "../Logo";

/** Sits on the page itself. A thin line appears once the page has scrolled. */
export function Nav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12));
  return (
    <header className={`l-nav ${scrolled ? "scrolled" : ""}`}>
      <Link href="/" aria-label="ShifaCare home"><Logo size={30} /></Link>
      <nav aria-label="Main"><a href="#how">How it works</a><a href="#doctors">Doctors</a><a href="#why">Why ShifaCare</a></nav>
      <Link className="l-login" href="/login">Log in</Link>
    </header>
  );
}

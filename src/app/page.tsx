import Link from "next/link";
import { ArrowRight, HeartPulse } from "lucide-react";
import { Doctors, Promises, Reveal } from "@/components/landing/Cards";
import { DayPicker } from "@/components/landing/DayPicker";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { CLINIC_TODAY } from "@/lib/clinic";
import "./landing.css";

const Brand = () => <span className="brand"><HeartPulse size={24} aria-hidden /> ShifaCare</span>;

export default function LandingPage() {
  return (
    <div className="landing">
      <SmoothScroll />
      <header className="l-nav">
        <Link href="/"><Brand /></Link>
        <nav aria-label="Main"><a href="#days">How it works</a><a href="#promises">Why ShifaCare</a><a href="#doctors">Doctors</a></nav>
        <Link className="l-button small" href="/login">Log in</Link>
      </header>
      <main>
        <section className="hero">
          <div className="hero-text">
            <h1><span>Say it your way.</span> <span>We find the time.</span></h1>
            <p>Book, move or cancel a doctor&rsquo;s visit by chatting in English or Roman Urdu. We check the real schedule and you confirm.</p>
            <div className="hero-actions">
              <Link className="l-button light" href="/login">Book an appointment <ArrowRight size={18} aria-hidden /></Link>
              <a className="hero-link" href="#days">See how it works</a>
            </div>
          </div>
          <HeroDemo />
        </section>
        <section id="days" className="l-section split">
          <Reveal><h2>Kal, parson or next Monday. It knows the day.</h2><p className="lead">Talk about time the way you do at home. Point at a phrase to see the date it means.</p></Reveal>
          <Reveal delay={0.08}><DayPicker today={CLINIC_TODAY} /></Reveal>
        </section>
        <section id="promises" className="l-section">
          <Reveal><h2>Easy to ask. Hard to get wrong.</h2></Reveal>
          <Promises />
        </section>
        <section id="doctors" className="l-section">
          <Reveal><h2>Three doctors, one conversation.</h2></Reveal>
          <Doctors />
        </section>
        <Reveal><section className="closing">
          <h2>When would you like to come in?</h2>
          <Link className="l-button light" href="/login">Tell the assistant <ArrowRight size={18} aria-hidden /></Link>
        </section></Reveal>
      </main>
      <footer className="l-footer"><Brand /><p>ShifaCare Family Clinic, Islamabad. Closed Saturday and Sunday.</p><p>Emergency: <a href="tel:1122">1122</a></p></footer>
    </div>
  );
}

import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { AskBox } from "@/components/landing/AskBox";
import { Doctors } from "@/components/landing/Doctors";
import { Heart } from "@/components/landing/Heart";
import { HeroChat } from "@/components/landing/HeroChat";
import { Nav } from "@/components/landing/Nav";
import { Reveal } from "@/components/landing/Reveal";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { Story } from "@/components/landing/Story";
import { Why } from "@/components/landing/Why";
import { Logo } from "@/components/Logo";
import "./landing.css";

export default function LandingPage() {
  return (
    <div className="landing">
      <SmoothScroll />
      <Nav />
      <main>
        <section className="hero">
          <div className="hero-text">
            <p className="hero-label">ShifaCare Family Clinic, Islamabad</p>
            <h1><span><span>Healthcare that</span></span> <span><span className="green">understands you.</span></span></h1>
            <p className="hero-lead">Book, move or cancel a doctor&rsquo;s visit by writing one message, in English or Roman Urdu.</p>
            <AskBox />
          </div>
          <div className="hero-visual"><Heart /><HeroChat /></div>
        </section>
        <Story />
        <section id="doctors" className="l-section">
          <Reveal><h2>Our doctors</h2></Reveal>
          <Reveal><Doctors /></Reveal>
        </section>
        <section id="why" className="l-section">
          <Reveal><h2>Why ShifaCare</h2></Reveal>
          <Reveal><Why /></Reveal>
        </section>
        <section className="l-emergency" aria-labelledby="emergency-title">
          <div><h2 id="emergency-title">Is it an emergency?</h2><p>Do not book a visit. Call 1122 or go to the nearest emergency department now.</p></div>
          <a href="tel:1122"><Phone size={22} aria-hidden /> Call 1122</a>
        </section>
        <section className="closing">
          <Reveal><h2>When would you like to come in?</h2></Reveal>
          <Reveal delay={0.1}><Link href="/login">Book a visit <ArrowRight aria-hidden /></Link></Reveal>
        </section>
      </main>
      <footer className="l-footer">
        <div><Logo size={30} /><p>ShifaCare Family Clinic<br />Islamabad</p></div>
        <nav aria-label="Footer"><h3>Pages</h3><a href="#how">How it works</a><a href="#doctors">Doctors</a><a href="#why">Why ShifaCare</a><Link href="/login">Log in</Link></nav>
        <div><h3>Doctors</h3><p>Dr. Nadia Rehman<br />Dr. Kashif Mir<br />Dr. Amna Farooq</p></div>
        <div><h3>Open</h3><p>Monday to Friday<br />Closed Saturday and Sunday</p></div>
        <div><h3>Emergency</h3><a className="footer-call" href="tel:1122">1122</a></div>
      </footer>
    </div>
  );
}

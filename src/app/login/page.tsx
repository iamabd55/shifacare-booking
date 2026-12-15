"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ChevronDown, Eye, EyeOff } from "lucide-react";
import { HeartMark, Logo } from "@/components/Logo";
import { HOME, postJson } from "@/lib/client";
import type { SessionUser } from "@/lib/types";
import "./login.css";

const DEMO_PASSWORD = "Demo123!";
const DEMO_ACCOUNTS = [
  ["reception@shifacare.example", "Reception", "Front desk"], ["bilal@shifacare.example", "Bilal Hassan", "Patient"],
  ["usama@shifacare.example", "Usama Tariq", "Patient"], ["rabia@shifacare.example", "Rabia Anwar", "Patient"],
  ["hira@shifacare.example", "Hira Siddiqui", "Patient"],
  ["nadia@shifacare.example", "Dr. Nadia Rehman", "Doctor"], ["kashif@shifacare.example", "Dr. Kashif Mir", "Doctor"],
  ["amna@shifacare.example", "Dr. Amna Farooq", "Doctor"],
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { user } = await postJson<{ user: SessionUser }>("/api/login", { email, password });
      window.location.href = HOME[user.role];
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login-art">
        <Link href="/" aria-label="ShifaCare home"><Logo size={30} /></Link>
        <div className="login-heart" aria-hidden><HeartMark size={420} /></div>
        <p>ShifaCare Family Clinic, Islamabad</p>
      </section>
      <section className="login-side">
        <div className="login-form">
          <Link href="/" className="text-link"><ArrowLeft size={16} aria-hidden /> Back to home</Link>
          <h1>Welcome back</h1>
          <form onSubmit={submit}>
            <label>Email<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Password
              <span className="password">
                <input type={visible ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
                </button>
              </span>
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button" disabled={busy}>{busy ? "Logging in..." : "Log in"}</button>
          </form>
          <details open>
            <summary>Demo accounts <ChevronDown size={18} aria-hidden /></summary>
            <p className="muted">Choose one to fill in the form, then log in.</p>
            {DEMO_ACCOUNTS.map(([address, name, role]) => (
              <button key={address} type="button" aria-pressed={email === address}
                onClick={() => { setEmail(address); setPassword(DEMO_PASSWORD); setError(""); }}>{name}<small>{role}</small></button>
            ))}
          </details>
        </div>
      </section>
    </main>
  );
}

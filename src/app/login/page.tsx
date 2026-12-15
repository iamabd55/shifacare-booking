"use client";
import Link from "next/link";
import { useState } from "react";
import { HeartPulse } from "lucide-react";
import { postJson } from "@/lib/client";
import type { SessionUser } from "@/lib/types";

const DEMO_ACCOUNTS = [
  ["reception@shifacare.example", "Reception"], ["bilal@shifacare.example", "Bilal Hassan"],
  ["usama@shifacare.example", "Usama Tariq"], ["rabia@shifacare.example", "Rabia Anwar"],
  ["hira@shifacare.example", "Hira Siddiqui"],
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { user } = await postJson<{ user: SessionUser }>("/api/login", { email, password });
      window.location.href = user.role === "reception" ? "/reception" : "/patient";
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login-intro">
        <Link href="/" className="brand"><HeartPulse size={28} aria-hidden /> ShifaCare <span>Family Clinic</span></Link>
        <h1>Book your doctor the way you would say it.</h1>
        <p>Ask in English or Roman Urdu. We check the real schedule, and nothing changes until you confirm.</p>
        <p className="muted">Islamabad. Open Monday to Friday.</p>
      </section>
      <section className="panel login-card">
        <h2>Log in</h2>
        <form onSubmit={submit}>
          <label>Email<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{busy ? "Logging in..." : "Log in"}</button>
        </form>
        <h3>Demo accounts</h3>
        <div className="demo-accounts">
          {DEMO_ACCOUNTS.map(([address, name]) => (
            <button key={address} type="button" className={email === address ? "selected" : ""}
              onClick={() => { setEmail(address); setPassword("Demo123!"); setError(""); }}>{name}</button>
          ))}
        </div>
      </section>
    </main>
  );
}

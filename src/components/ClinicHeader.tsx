"use client";
import { useState } from "react";
import { CalendarDays, HeartPulse, LogOut } from "lucide-react";
import type { SessionUser } from "@/lib/types";

export interface Me { user: SessionUser; clinicDate: { iso: string; label: string } }

export function ClinicHeader({ me, children }: { me: Me; children?: React.ReactNode }) {
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  return (
    <header className="topbar">
      <div className="brand"><HeartPulse size={24} aria-hidden /> ShifaCare <span>Family Clinic</span></div>
      <div className="clinic-date"><CalendarDays size={16} aria-hidden /> Clinic date: <strong>{me.clinicDate.label}</strong></div>
      {children}
      <div className="topbar-user">
        <div><strong>{me.user.name}</strong><small>{me.user.role === "reception" ? "Front desk" : "Patient"}</small></div>
        <button className="button quiet" disabled={busy} onClick={logout}><LogOut size={16} aria-hidden /> Log out</button>
      </div>
    </header>
  );
}

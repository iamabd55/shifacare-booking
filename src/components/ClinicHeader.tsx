"use client";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { Logo } from "./Logo";
import type { Role, SessionUser } from "@/lib/types";

const ROLE_LABEL: Record<Role, string> = { patient: "Patient", reception: "Front desk", doctor: "Doctor" };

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
      <Logo />
      {children}
      <div className="topbar-end">
        <div className="clinic-date"><span>Clinic date </span><strong>{me.clinicDate.label}</strong></div>
        <div className="topbar-user">
          <div>{me.user.name}<small>{ROLE_LABEL[me.user.role]}</small></div>
          <button className="button quiet small" disabled={busy} onClick={logout}><LogOut size={16} aria-hidden /> Log out</button>
        </div>
      </div>
    </header>
  );
}

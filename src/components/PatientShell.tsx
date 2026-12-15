"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, CalendarClock, MessageCircle, Stethoscope } from "lucide-react";
import { ClinicHeader, type Me } from "./ClinicHeader";
import { getJson, HOME } from "@/lib/client";

const LINKS = [
  { id: "assistant", href: "/patient", icon: MessageCircle, label: "Assistant" },
  { id: "appointments", href: "/patient/appointments", icon: CalendarCheck, label: "My appointments" },
  { id: "schedule", href: "/patient/schedule", icon: CalendarClock, label: "Schedule" },
  { id: "doctors", href: "/patient/doctors", icon: Stethoscope, label: "Doctors" },
] as const;

// Remembered while moving between pages, so the header does not flash. Logging out reloads and clears it.
let known: Me | null = null;

/** Every patient page sits in this shell: it checks the login and shows the header with the page links. */
export function PatientShell({ active, children }: {
  active: (typeof LINKS)[number]["id"];
  children: (me: Me) => React.ReactNode;
}) {
  const [me, setMe] = useState(known);
  const [error, setError] = useState("");

  useEffect(() => {
    getJson<Me>("/api/me").then((profile) => {
      if (profile.user.role !== "patient") window.location.replace(HOME[profile.user.role]);
      else setMe((known = profile));
    }).catch((e: Error) => setError(e.message));
  }, []);

  if (!me) return <main className="page-status" role="status">{error || "Loading your account..."}</main>;
  return (
    <div className="app">
      <ClinicHeader me={me}>
        <nav className="app-nav" aria-label="Patient pages">
          {LINKS.map(({ id, href, icon: Icon, label }) => (
            <Link key={id} href={href} aria-current={id === active ? "page" : undefined}><Icon size={18} aria-hidden /> {label}</Link>
          ))}
        </nav>
      </ClinicHeader>
      <main className="shell-main">{children(me)}</main>
    </div>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowRightLeft, CalendarCheck, CalendarPlus, CalendarX2, RotateCcw, Users, X } from "lucide-react";
import { ClinicHeader, type Me } from "@/components/ClinicHeader";
import { DoctorIcon } from "@/components/doctors";
import { LiveSchedule } from "@/components/LiveSchedule";
import { getJson, postJson } from "@/lib/client";
import { clinicDateLabel, shortDate } from "@/lib/clinic";
import type { AdminAppointment, Change, Slot } from "@/lib/types";

const DOCTORS = [["nadia", "Dr. Nadia Rehman"], ["kashif", "Dr. Kashif Mir"], ["amna", "Dr. Amna Farooq"]];
const when = (slot: Slot | null) => (slot ? shortDate(slot.date, slot.time) : "");

function describe({ action, old, new: next, by }: Change): string {
  if (action === "RESCHEDULED") return `Rescheduled from ${when(old)} to ${when(next)} by ${by}`;
  if (action === "CANCELLED") return `Cancelled by ${by}`;
  return `Booked for ${when(next)} by ${by}`;
}

export default function ReceptionPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [all, setAll] = useState<AdminAppointment[] | null>(null);
  const [doctor, setDoctor] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [askReset, setAskReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      setAll((await getJson<{ appointments: AdminAppointment[] }>("/api/admin/appointments")).appointments);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    getJson<Me>("/api/me").then((profile) => {
      if (profile.user.role !== "reception") window.location.replace("/patient");
      else setMe(profile);
    }).catch((e: Error) => setError(e.message));
  }, []);

  // Patients can change bookings at any moment, so the list refreshes itself.
  useEffect(() => {
    if (!me) return;
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [me, load]);

  async function reset() {
    setResetting(true);
    try {
      await postJson("/api/admin/reset");
      setDoctor(""); setDate("");
      await load();
      setNotice("Demo data is reset: three appointments restored, all chats deleted.");
      setTimeout(() => setNotice(""), 6000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setResetting(false); setAskReset(false);
    }
  }

  if (!me) return <main className="page-status" role="status">{error || "Loading reception..."}</main>;

  // Filtering here is instant, and the totals always cover every appointment.
  const rows = all?.filter((row) => (!doctor || row.doctorId === doctor) && (!date || row.date === date));
  const booked = all?.filter((row) => row.status === "BOOKED") ?? [];
  const changes = (all ?? []).flatMap((row) => row.changes.map((change) => ({ ...change, row }))).sort((a, b) => b.at.localeCompare(a.at));
  const tiles = [
    { icon: CalendarCheck, label: "Booked visits", value: booked.length, tone: "green" },
    { icon: Users, label: "Patients with a visit", value: new Set(booked.map((row) => row.patientName)).size, tone: "blue" },
    { icon: ArrowRightLeft, label: "Times moved", value: changes.filter((c) => c.action === "RESCHEDULED").length, tone: "amber" },
    { icon: CalendarX2, label: "Cancelled", value: changes.filter((c) => c.action === "CANCELLED").length, tone: "red" },
  ];
  return (
    <div className="app">
      <ClinicHeader me={me} />
      <main className="reception">
        <div className="reception-head">
          <div><h1>Front desk</h1><p className="muted">Every booking and change, updated automatically.</p></div>
          <button className="button danger" onClick={() => setAskReset(true)}><RotateCcw size={16} aria-hidden /> Reset demo data</button>
        </div>
        <div className="tiles">
          {tiles.map(({ icon: Icon, label, value, tone }) => (
            <div key={label} className={`tile ${tone}`}><span><Icon size={22} aria-hidden /></span><div><strong key={value}>{all ? value : "-"}</strong><small>{label}</small></div></div>
          ))}
        </div>
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="filters">
          <div className="chips" role="group" aria-label="Filter by doctor">
            <button aria-pressed={!doctor} onClick={() => setDoctor("")}>All doctors</button>
            {DOCTORS.map(([id, name]) => <button key={id} aria-pressed={doctor === id} onClick={() => setDoctor(id)}>{name}</button>)}
          </div>
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          {(doctor || date) && <button className="button quiet" onClick={() => { setDoctor(""); setDate(""); }}>Clear filters</button>}
        </div>
        <div className="desk">
        <div className="panel table-panel">
          {!rows ? <p className="muted" role="status">Loading appointments...</p> : rows.length === 0 ? <p className="muted">No appointments match.</p> : (
            <table>
              <thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th><th>Change history</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={row.status === "CANCELLED" ? "cancelled" : ""}>
                    <td data-label="Patient"><strong>{row.patientName}</strong>{row.reason && <small>{row.reason}</small>}</td>
                    <td data-label="Doctor"><div className="cell-doctor"><DoctorIcon id={row.doctorId} size={17} /><div>{row.doctorName}<small>{row.speciality}</small></div></div></td>
                    <td data-label="Date">{clinicDateLabel(row.date)}</td>
                    <td data-label="Time"><strong>{row.time}</strong></td>
                    <td data-label="Status"><span className={`status ${row.status.toLowerCase()}`}>{row.status === "BOOKED" ? "Booked" : "Cancelled"}</span></td>
                    <td data-label="History" className="history">
                      {row.changes.length ? row.changes.map((change) => <div key={change.id}>{describe(change)}</div>) : <span className="muted">No changes</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <section className="panel activity">
          <h2><Activity size={20} aria-hidden /> Recent activity</h2>
          {!changes.length && <div className="empty"><p>No changes yet.</p><small>New bookings, moves and cancellations appear here.</small></div>}
          <ul>{changes.slice(0, 7).map((change) => {
            const Icon = { BOOKED: CalendarPlus, RESCHEDULED: ArrowRightLeft, CANCELLED: X }[change.action];
            return <li key={change.id} className={change.action.toLowerCase()}><span><Icon size={16} aria-hidden /></span><div><strong>{change.row.patientName}</strong><small>{change.row.doctorName}. {describe(change)}</small></div></li>;
          })}</ul>
        </section>
        </div>
        <LiveSchedule version={all?.map((row) => `${row.id}${row.status}${row.date}${row.time}`).join()}
          nameAt={(id, day, time) => booked.find((row) => row.doctorId === id && row.date === day && row.time === time)?.patientName} />
      </main>
      {askReset && (
        <div className="backdrop">
          <div className="panel modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
            <h2 id="reset-title">Reset demo data?</h2>
            <p>This deletes all appointments and chats, then restores the three starting appointments.</p>
            <div className="row">
              <button className="button danger" autoFocus disabled={resetting} onClick={reset}>{resetting ? "Resetting..." : "Reset data"}</button>
              <button className="button quiet" disabled={resetting} onClick={() => setAskReset(false)}>Keep data</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

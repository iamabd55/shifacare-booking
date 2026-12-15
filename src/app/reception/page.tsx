"use client";
import { useCallback, useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ClinicHeader, type Me } from "@/components/ClinicHeader";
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
  const [rows, setRows] = useState<AdminAppointment[] | null>(null);
  const [doctor, setDoctor] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [askReset, setAskReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const query = new URLSearchParams({ doctor, date });
      setRows((await getJson<{ appointments: AdminAppointment[] }>(`/api/admin/appointments?${query}`)).appointments);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [doctor, date]);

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
      setRows((await getJson<{ appointments: AdminAppointment[] }>("/api/admin/appointments")).appointments);
      setNotice("Demo data is reset: three appointments restored, all chats deleted.");
      setTimeout(() => setNotice(""), 6000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setResetting(false); setAskReset(false);
    }
  }

  if (!me) return <main className="page-status" role="status">{error || "Loading reception..."}</main>;

  const booked = rows?.filter((row) => row.status === "BOOKED").length ?? 0;
  const changed = rows?.filter((row) => row.changes.length).length ?? 0;
  return (
    <div className="app">
      <ClinicHeader me={me} />
      <main className="reception">
        <div className="reception-head">
          <div>
            <h1>All appointments</h1>
            <p className="muted">{booked} booked, {(rows?.length ?? 0) - booked} cancelled, {changed} with changes. Updates automatically.</p>
          </div>
          <button className="button danger" onClick={() => setAskReset(true)}><RotateCcw size={16} aria-hidden /> Reset demo data</button>
        </div>
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="filters">
          <label>Doctor
            <select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
              <option value="">All doctors</option>
              {DOCTORS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          {(doctor || date) && <button className="button quiet" onClick={() => { setDoctor(""); setDate(""); }}>Clear filters</button>}
        </div>
        <div className="panel table-panel">
          {!rows ? <p className="muted" role="status">Loading appointments...</p> : rows.length === 0 ? <p className="muted">No appointments match.</p> : (
            <table>
              <thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th><th>Change history</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={row.status === "CANCELLED" ? "cancelled" : ""}>
                    <td data-label="Patient"><strong>{row.patientName}</strong>{row.reason && <small>{row.reason}</small>}</td>
                    <td data-label="Doctor">{row.doctorName}<small>{row.speciality}</small></td>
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

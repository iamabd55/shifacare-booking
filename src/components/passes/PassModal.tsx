"use client";

import QRCode from "qrcode";
import { AlertCircle, Download, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { getJson } from "@/lib/client";
import { fullDate } from "@/lib/clinic";
import type { Pass } from "@/lib/passes";
import type { Appointment } from "@/lib/types";
import styles from "./passes.module.css";

function PassCode({ token }: { token: string }) {
  const url = new URL(`/pass/${token}`, window.location.origin).href;
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const { size } = modules;
  const path: string[] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (modules.get(row, column)) path.push(`M${column} ${row}h1v1h-1z`);
    }
  }
  return (
    <svg className={styles.qr} viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      role="img" aria-label="Appointment pass QR code" shapeRendering="crispEdges">
      <path d={path.join("")} fill="currentColor" />
    </svg>
  );
}

export function PassModal({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const label = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<{ key: string; pass?: Pass; error?: string } | null>(null);
  const id = appointment?.id;
  const key = appointment ? `${appointment.id}/${appointment.date}/${appointment.time}/${appointment.status}` : "";
  const api = id ? `/api/passes/${encodeURIComponent(id)}` : "";

  useEffect(() => {
    if (!key) return;
    const element = dialog.current!;
    const trigger = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, [key]);

  useEffect(() => {
    if (!api) return;
    let active = true;
    setState(null);
    getJson<Pass>(api).then(
      (pass) => { if (active) setState({ key, pass }); },
      (error) => { if (active) setState({ key, error: error.message }); },
    );
    return () => { active = false; };
  }, [api, key]);

  if (!appointment) return null;
  const current = state?.key === key ? state : null;
  const pass = current?.pass;

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={label} aria-busy={!current}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={styles.ticket} data-lenis-prevent>
        <header className={styles.header}>
          <h2 id={label}>Appointment pass</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close appointment pass">
            <X size={22} aria-hidden />
          </button>
        </header>
        {!current && <p className={styles.waiting} role="status">Loading your pass…</p>}
        {current?.error && (
          <p className={styles.error} role="alert"><AlertCircle size={20} aria-hidden />{current.error}</p>
        )}
        {pass && (
          <>
            <div className={styles.visit}>
              <span className={styles.reference}>{pass.reference}</span>
              <p className={styles.doctor}>{pass.appointment.doctorName}</p>
              <p>{fullDate(pass.appointment.date, pass.appointment.time)}</p>
              <p className={styles.patient}>{pass.patientName}</p>
            </div>
            <div className={styles.stub}>
              <PassCode token={pass.token} />
              <p>Show this code at reception.</p>
              <a className={styles.button} href={api + "/pdf"} download>
                <Download size={18} aria-hidden /> Download PDF
              </a>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

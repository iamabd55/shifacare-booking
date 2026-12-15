"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { postJson, RequestError } from "@/lib/client";
import { fullDate, SLOT_MINUTES } from "@/lib/clinic";
import type { Appointment, ChatMessage, Doctor, Proposal, Slot } from "@/lib/types";
import { Dialog } from "./Dialog";
import { Failure, SlotChoices } from "./shared";
import styles from "./dashboard.module.css";

type ReviewProps = {
  appointment?: Appointment;
  doctor?: Doctor;
  target?: Slot;
  onBack?: () => void;
  onPick?: (slot: Slot) => void;
  onClose: () => void;
  onDone: () => void;
};

function decide(id: string, decision: "confirm" | "cancel") {
  return postJson<{ message: ChatMessage; alternatives?: Slot[] }>(`/api/proposals/${id}`, { decision });
}

/** Each review owns one pending proposal. Only the Confirm button can apply it. */
export function Review({ appointment, doctor, target, onBack, onPick, onClose, onDone }: ReviewProps) {
  const action = !appointment ? "book" : target ? "reschedule" : "cancel";
  const title = { book: "Review your visit", reschedule: "Review your move", cancel: "Cancel this visit?" }[action];
  const [proposal, setProposal] = useState<Proposal>();
  const [error, setError] = useState("");
  const [alternatives, setAlternatives] = useState<Slot[]>();
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef<string | null>(null);
  const appointmentId = appointment?.id;
  const doctorId = doctor?.id;
  const date = target?.date;
  const time = target?.time;

  useEffect(() => {
    let active = true;
    // Defer past React's development-only mount and cleanup.
    const timer = setTimeout(async () => {
      try {
        const { proposal } = await postJson<{ proposal: Proposal }>("/api/proposals", {
          action, appointmentId, doctorId, date, time,
        });
        if (!active) {
          await decide(proposal.id, "cancel");
          return;
        }
        pending.current = proposal.id;
        setProposal(proposal);
      } catch (e) {
        if (active) {
          setError((e as Error).message);
          if (e instanceof RequestError) setAlternatives(e.alternatives);
        }
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
      // Navigation can unmount the review without a click on Close.
      if (pending.current) void decide(pending.current, "cancel").catch(() => {});
    };
  }, [action, appointmentId, doctorId, date, time, attempt]);

  async function submit(leave?: () => void) {
    if (saving) return;
    if (!proposal) return leave?.();
    setSaving(true);
    pending.current = null;
    try {
      const { message, alternatives } = await decide(proposal.id, leave ? "cancel" : "confirm");
      setProposal(undefined);
      if (leave) return leave();
      if (message.kind === "success") {
        setSuccess(message.text);
        onDone();
      } else {
        setError(message.text);
        setAlternatives(alternatives);
      }
    } catch (e) {
      pending.current = proposal.id;
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function retry() {
    setError("");
    setAlternatives(undefined);
    setAttempt((n) => n + 1);
  }

  const current = proposal?.current ?? appointment;
  const next = proposal?.target ?? target;
  const close = () => submit(onClose);
  if (success) return (
    <Dialog title="Visit updated" onClose={onClose}>
      <p className="notice" role="status"><CheckCircle2 size={22} aria-hidden />{success}</p>
      <div className={styles.actions}><button className="button" onClick={onClose}>Done</button></div>
    </Dialog>
  );

  return (
    <Dialog title={title} busy={saving} onClose={close}>
      <div>
        <h3>{proposal?.doctorName ?? doctor?.name ?? appointment?.doctorName}</h3>
        <p className="muted">{doctor?.speciality ?? appointment?.speciality} · {SLOT_MINUTES} minutes</p>
        {doctor && <p className="muted">Working hours {doctor.opens} to {doctor.closes}</p>}
      </div>
      {current && <div><small>Current visit</small>{fullDate(current.date, current.time)}</div>}
      {next && <div className={styles.newTime}><small>{current ? "New visit" : "Visit time"}</small>{fullDate(next.date, next.time)}</div>}
      {appointment?.reason && <p>Reason for visit: {appointment.reason}</p>}
      {!proposal && !error && <p role="status">Checking your visit...</p>}
      {error && <Failure message={error} retry={!proposal && !alternatives ? retry : undefined} />}
      {alternatives && onPick && <SlotChoices slots={alternatives} pick={onPick} />}
      <div className={styles.actions}>
        {onBack ? <button className="button quiet" disabled={saving} onClick={() => submit(onBack)}>Change time</button>
          : <button className="button quiet" disabled={saving} onClick={close}>Keep visit</button>}
        {proposal && <button className="button" disabled={saving} onClick={() => submit()}>
          {saving ? "Saving..." : action === "cancel" ? "Cancel visit" : "Confirm"}
        </button>}
      </div>
    </Dialog>
  );
}

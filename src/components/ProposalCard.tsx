import { ArrowRight, Check, X } from "lucide-react";
import { DoctorIcon } from "./doctors";
import { shortDate } from "@/lib/clinic";
import type { Proposal, Slot } from "@/lib/types";

const TITLES = { book: "New appointment", reschedule: "Move appointment", cancel: "Cancel appointment" };
const CLOSED = {
  CONFIRMED: "Confirmed", CANCELLED: "Not confirmed. Nothing was changed.",
  SUPERSEDED: "Replaced by a newer request.", EXPIRED: "No longer available. Nothing was changed.",
};

const when = (slot: Slot) => shortDate(slot.date, slot.time);

export function ProposalCard({ proposal, busy, onDecide }: {
  proposal: Proposal; busy: boolean; onDecide: (decision: "confirm" | "cancel") => void;
}) {
  const { action, current, target, status } = proposal;
  return (
    <div className={`proposal-card ${status === "PENDING" ? "pending" : ""}`}>
      <div className="proposal-title">
        <DoctorIcon id={proposal.doctorId} /> {TITLES[action]} <span>{proposal.doctorName}</span>
      </div>
      <div className="proposal-times">
        {current && <div className={action === "book" ? "" : "old"}><small>Current</small><span>{when(current)}</span></div>}
        {current && target && <ArrowRight size={18} aria-label="to" />}
        {target && <div className="new"><small>New</small><span>{when(target)}</span></div>}
      </div>
      {status === "PENDING" ? (
        <>
          <div className="row">
            <button className="button" disabled={busy} onClick={() => onDecide("confirm")}>
              <Check size={17} aria-hidden /> {busy ? "Saving..." : "Confirm"}
            </button>
            <button className="button quiet" disabled={busy} onClick={() => onDecide("cancel")}>
              <X size={17} aria-hidden /> Cancel
            </button>
          </div>
          <small>Nothing changes until you confirm.</small>
        </>
      ) : (
        <small className={status === "CONFIRMED" ? "confirmed" : ""}>{status === "CONFIRMED" && <Check size={15} aria-hidden />}{CLOSED[status]}</small>
      )}
    </div>
  );
}

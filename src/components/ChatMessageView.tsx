import { Check, CircleAlert, CircleCheck, LoaderCircle, Phone, Siren } from "lucide-react";
import { ProposalCard } from "./ProposalCard";
import type { ChatMessage, Proposal } from "@/lib/types";

const ICONS = { success: CircleCheck, warning: CircleAlert, error: CircleAlert, emergency: Siren };

/** The checks the server is doing right now, or did for a finished reply. */
export function Steps({ steps, live = false }: { steps: string[]; live?: boolean }) {
  return (
    <ul className={`steps ${live ? "live" : ""}`}>
      {steps.map((step, i) => {
        const running = live && i === steps.length - 1;
        return (
          <li key={i} className={running ? "running" : ""}>
            {running ? <LoaderCircle size={17} className="spin" aria-hidden /> : <Check size={15} aria-hidden />}
            {running ? step : step.replace(/\.\.\.$/, "")}
          </li>
        );
      })}
    </ul>
  );
}

export function ChatMessageView({ message, latest, busy, onSend, onDecide }: {
  message: ChatMessage; latest: boolean; busy: boolean;
  onSend: (text: string) => void; onDecide: (proposal: Proposal, decision: "confirm" | "cancel") => void;
}) {
  const Icon = ICONS[message.kind as keyof typeof ICONS];
  if (message.role === "user") return <div className="bubble user">{message.text}</div>;
  return (
    <div className={`bubble ${message.kind}`} role={message.kind === "emergency" ? "alert" : undefined}>
      {!!message.steps && message.steps.length > 1 && <Steps steps={message.steps.slice(1)} />}
      <div className="bubble-text">{Icon && <Icon size={20} aria-hidden />}<p>{message.text}</p></div>
      {message.kind === "emergency" && (
        <a className="button emergency-call" href="tel:1122"><Phone size={18} aria-hidden /> Call 1122</a>
      )}
      {message.proposal && (
        <ProposalCard proposal={message.proposal} busy={busy} onDecide={(d) => onDecide(message.proposal!, d)} />
      )}
      {/* Old choices may no longer be free, so only the latest reply keeps its buttons. */}
      {latest && !!message.options?.length && (
        <div className="options">
          {message.options.map((option) => (
            <button key={option.send} disabled={busy} onClick={() => onSend(option.send)}>{option.label}</button>
          ))}
        </div>
      )}
      {message.source === "rules" && <small className="basic-mode">Basic mode: the AI service is unavailable right now</small>}
    </div>
  );
}

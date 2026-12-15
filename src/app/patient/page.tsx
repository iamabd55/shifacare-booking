"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowRightLeft, CalendarPlus, RotateCcw, Search, SendHorizontal } from "lucide-react";
import { AppointmentList, daysUntil } from "@/components/AppointmentList";
import { ChatMessageView, Steps } from "@/components/ChatMessageView";
import type { Me } from "@/components/ClinicHeader";
import { BookVisitModal, CancelVisitModal, DoctorDetailsModal, MoveVisitModal, VisitDetailsModal } from "@/components/dashboard/modals";
import { ASK_KEY } from "@/components/landing/ask";
import { LiveSchedule } from "@/components/LiveSchedule";
import { PassModal } from "@/components/passes/PassModal";
import { PatientShell } from "@/components/PatientShell";
import { VoiceInput } from "@/components/VoiceInput";
import { clinicDateLabel } from "@/lib/clinic";
import { getJson, postJson, readEvents } from "@/lib/client";
import type { Appointment, ChatMessage, DoctorId, Proposal } from "@/lib/types";

const EXAMPLES = [
  "Book me with the dentist on Wednesday at 5",
  "When is Dr. Amna free on Thursday?",
  "Kal Dr. Nadia se 11 baje milna hai",
];

/** The one dialog that is open on this page, if any. */
type Dialog =
  | { type: "book"; doctorId?: DoctorId; date?: string; time?: string }
  | { type: "move" | "cancel" | "details" | "pass"; appointment: Appointment }
  | { type: "doctor"; doctorId: DoctorId };

export default function PatientPage() {
  return <PatientShell active="assistant">{(me) => <PatientHome me={me} />}</PatientShell>;
}

function PatientHome({ me }: { me: Me }) {
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [changedIds, setChangedIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState<string | null>(null); // the message now being answered
  const [steps, setSteps] = useState<string[]>([]);
  const [deciding, setDeciding] = useState(false);
  const [error, setError] = useState<{ text: string; retry?: string } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const busy = sending !== null || deciding;

  // Starts a sentence that the patient finishes in their own words.
  function startMessage(text: string) {
    setInput(text);
    composer.current?.focus();
  }

  const loadAppointments = useCallback(async (highlight = false) => {
    const { appointments: next } = await getJson<{ appointments: Appointment[] }>("/api/appointments");
    setAppointments((old) => {
      const before = new Set(old.map((a) => `${a.id} ${a.date} ${a.time}`));
      if (highlight) setChangedIds(next.filter((a) => !before.has(`${a.id} ${a.date} ${a.time}`)).map((a) => a.id));
      return next;
    });
  }, []);
  const loadChat = useCallback(async () => {
    setMessages((await getJson<{ messages: ChatMessage[] }>("/api/chat")).messages);
  }, []);

  useEffect(() => {
    Promise.all([loadAppointments(), loadChat()])
      .catch((e: Error) => setError({ text: e.message }))
      .finally(() => setLoaded(true));
  }, [loadAppointments, loadChat]);

  // A request typed on the landing page waits here. It is never sent by itself.
  useEffect(() => {
    const waiting = sessionStorage.getItem(ASK_KEY);
    if (!waiting) return;
    sessionStorage.removeItem(ASK_KEY);
    setInput(waiting);
    composer.current?.focus();
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, steps, sending, error]);

  async function send(text: string) {
    text = text.trim();
    if (!text || busy) return;
    setInput(""); setError(null); setSteps([]); setSending(text);
    try {
      await readEvents("/api/chat", { text }, async (event) => {
        if (event.type === "progress") setSteps((old) => [...old, event.text]);
        if (event.type === "error") throw new Error(event.error);
        if (event.type === "message" && event.appointmentsChanged) await loadAppointments(true);
      });
      await loadChat();
    } catch (e) {
      await loadChat().catch(() => {});
      setError({ text: (e as Error).message, retry: text });
    } finally {
      setSending(null);
    }
  }

  async function decide(proposal: Proposal, decision: "confirm" | "cancel") {
    if (busy) return;
    setDeciding(true); setError(null);
    try {
      const result = await postJson<{ appointmentsChanged: boolean }>(`/api/proposals/${proposal.id}`, { decision });
      await Promise.all([loadChat(), result.appointmentsChanged ? loadAppointments(true) : null]);
    } catch (e) {
      setError({ text: (e as Error).message });
    } finally {
      setDeciding(false);
    }
  }

  /** After a dialog has saved a change. The schedule reloads because the appointments changed. */
  async function refresh() {
    await Promise.all([loadAppointments(true), loadChat()]).catch((e: Error) => setError({ text: e.message }));
  }

  const next = appointments[0];
  const close = () => setDialog(null);
  const visitFor = (type: Dialog["type"]) => (dialog && "appointment" in dialog && dialog.type === type ? dialog.appointment : null);
  return (
    <>
      <section className="greeting">
        <div>
          <h1>Assalam o Alaikum, {me.user.name.split(" ")[0]}</h1>
          <p>{!loaded ? "Loading your appointments..." : next ? <>Next visit: <strong>{next.doctorName}, {clinicDateLabel(next.date)} at {next.time}</strong> ({daysUntil(next.date, me.clinicDate.iso).toLowerCase()})</> : "You have no upcoming visits."}</p>
        </div>
        <div className="quick-actions">
          <button className="button small" onClick={() => setDialog({ type: "book" })}><CalendarPlus size={17} aria-hidden /> Book</button>
          <button className="button quiet small" onClick={() => (next ? setDialog({ type: "move", appointment: next }) : startMessage("Move my appointment to "))}><ArrowRightLeft size={16} aria-hidden /> Move</button>
          <button className="button quiet small" onClick={() => startMessage("When is Dr. Nadia free on ")}><Search size={16} aria-hidden /> Free times</button>
        </div>
      </section>
      <div className="workspace">
        <section className="chat" id="assistant" aria-label="Booking assistant">
          <div className="messages" ref={scroller} aria-live="polite">
            {loaded && !messages.length && !sending && (
              <div className="welcome">
                <h2>What do you need?</h2>
                <p className="muted">Write in English or Roman Urdu, or try one of these.</p>
                <div className="examples">
                  {EXAMPLES.map((example) => <button key={example} onClick={() => send(example)}>{example} <ArrowRight size={17} aria-hidden /></button>)}
                </div>
              </div>
            )}
            {messages.map((message, i) => (
              <ChatMessageView key={message.id} message={message} latest={i === messages.length - 1 && !sending}
                busy={busy} onSend={send} onDecide={decide} />
            ))}
            {sending && <div className="bubble user">{sending}</div>}
            {sending && <div className="bubble" role="status"><Steps live steps={steps.length ? steps : ["Sending your message..."]} /></div>}
            {error && (
              <div className="bubble error" role="alert">
                <p>{error.text}</p>
                {error.retry && <button className="button quiet" onClick={() => send(error.retry!)}><RotateCcw size={16} aria-hidden /> Try again</button>}
              </div>
            )}
          </div>
          <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <textarea ref={composer} aria-label="Your message" rows={1} maxLength={500} value={input}
              placeholder="Type your message" onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); }
              }} />
            <VoiceInput disabled={busy} onError={(text) => setError({ text })}
              onText={(text) => { setError(null); setInput((old) => `${old} ${text}`.trim().slice(0, 500)); composer.current?.focus(); }} />
            <button className="button" disabled={busy || !input.trim()}><SendHorizontal size={18} aria-hidden /> Send</button>
          </form>
        </section>
        <aside className="side" id="appointments">
          <AppointmentList appointments={appointments} changedIds={changedIds} today={me.clinicDate.iso} busy={busy}
            onOpen={(appointment) => setDialog({ type: "details", appointment })}
            onDoctor={({ doctorId }) => setDialog({ type: "doctor", doctorId })}
            onMove={(appointment) => setDialog({ type: "move", appointment })}
            onCancel={(appointment) => setDialog({ type: "cancel", appointment })}
            onPass={(appointment) => setDialog({ type: "pass", appointment })} />
          <p className="side-note">Only you can see your visits. In an emergency, do not book. Call <a href="tel:1122">1122</a>.</p>
        </aside>
      </div>
      <LiveSchedule version={appointments} href="/patient/schedule"
        onPick={(doctor, date, time) => setDialog({ type: "book", doctorId: doctor.id, date, time })} />

      <BookVisitModal open={dialog?.type === "book"} initial={dialog?.type === "book" ? dialog : undefined} onClose={close} onDone={refresh} />
      <MoveVisitModal appointment={visitFor("move")} onClose={close} onDone={refresh} />
      <CancelVisitModal appointment={visitFor("cancel")} onClose={close} onDone={refresh} />
      <VisitDetailsModal appointment={visitFor("details")} onClose={close}
        onMove={(appointment) => setDialog({ type: "move", appointment })} onCancel={(appointment) => setDialog({ type: "cancel", appointment })}
        onPass={(appointment) => setDialog({ type: "pass", appointment })} />
      <PassModal appointment={visitFor("pass")} onClose={close} />
      <DoctorDetailsModal doctorId={dialog?.type === "doctor" ? dialog.doctorId : null} onClose={close} onBook={(doctorId) => setDialog({ type: "book", doctorId })} />
    </>
  );
}

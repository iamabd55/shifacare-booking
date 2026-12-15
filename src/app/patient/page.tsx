"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowRightLeft, CalendarCheck, CalendarClock, CalendarPlus, Languages, MessageCircle, RotateCcw, Search, SendHorizontal, ShieldCheck, Siren, X } from "lucide-react";
import { AppointmentList, daysUntil } from "@/components/AppointmentList";
import { ChatMessageView, Steps } from "@/components/ChatMessageView";
import { ClinicHeader, type Me } from "@/components/ClinicHeader";
import { LiveSchedule } from "@/components/LiveSchedule";
import { clinicDateLabel } from "@/lib/clinic";
import { VoiceInput } from "@/components/VoiceInput";
import { getJson, postJson, readEvents } from "@/lib/client";
import type { Appointment, ChatMessage, Proposal } from "@/lib/types";

const EXAMPLES = [
  "Book me with the dentist on Wednesday at 5",
  "When is Dr. Amna free on Thursday?",
  "Kal Dr. Nadia se 11 baje milna hai",
];
// Quick actions start the sentence; the patient finishes it in their own words.
const ACTIONS = [
  { icon: CalendarPlus, label: "Book a visit", text: "Book me with " },
  { icon: ArrowRightLeft, label: "Move a visit", text: "Move my appointment to " },
  { icon: X, label: "Cancel a visit", text: "Cancel my appointment" },
  { icon: Search, label: "Find free times", text: "When is Dr. Nadia free on " },
];
const SECTIONS = [
  { id: "assistant", icon: MessageCircle, label: "Assistant" },
  { id: "appointments", icon: CalendarCheck, label: "My appointments" },
  { id: "schedule", icon: CalendarClock, label: "Live schedule" },
];
const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function PatientPage() {
  const [me, setMe] = useState<Me | null>(null);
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

  function startMessage(text: string) {
    setInput(text);
    goTo("assistant");
    composer.current?.focus({ preventScroll: true });
  }
  function ask(text: string) {
    goTo("assistant");
    send(text);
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
    (async () => {
      const profile = await getJson<Me>("/api/me");
      if (profile.user.role !== "patient") return window.location.replace("/reception");
      await Promise.all([loadAppointments(), loadChat()]);
      setMe(profile);
    })().catch((e: Error) => setError({ text: e.message }));
  }, [loadAppointments, loadChat]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, steps, sending, error, me]);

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

  if (!me) return <main className="page-status" role="status">{error?.text ?? "Loading your appointments..."}</main>;

  const next = appointments[0];
  const longDate = (date: string) => clinicDateLabel(date).split(" ").slice(1).join(" ");
  return (
    <div className="app">
      <ClinicHeader me={me}>
        <nav className="section-nav" aria-label="Sections">
          {SECTIONS.map(({ id, icon: Icon, label }) => <button key={id} onClick={() => goTo(id)}><Icon size={18} aria-hidden /> {label}</button>)}
        </nav>
      </ClinicHeader>
      <main className="dashboard">
        <section className="welcome-strip">
          <div>
            <h1>Assalam o Alaikum, {me.user.name.split(" ")[0]}</h1>
            <p>{next ? <>Your next visit is with <strong>{next.doctorName}</strong> on <strong>{clinicDateLabel(next.date)} at {next.time}</strong> ({daysUntil(next.date, me.clinicDate.iso).toLowerCase()}).</> : "You have no upcoming visits. When would you like to come in?"}</p>
          </div>
          <div className="quick-actions">
            {ACTIONS.map(({ icon: Icon, label, text }) => <button key={label} onClick={() => startMessage(text)}><Icon size={20} aria-hidden /> {label}</button>)}
          </div>
        </section>
        <section className="panel chat" id="assistant">
          <div className="chat-head"><span><MessageCircle size={20} aria-hidden /></span><div><h2>Booking assistant</h2><small>English or Roman Urdu. You confirm every change.</small></div></div>
          <div className="messages" ref={scroller} aria-live="polite">
            {!messages.length && !sending && (
              <div className="welcome">
                <span className="welcome-icon"><MessageCircle size={30} aria-hidden /></span>
                <h2>What do you need?</h2>
                <p className="muted">Write it in your own words, or try one of these.</p>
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
              placeholder="e.g. Move my appointment to Friday" onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); }
              }} />
            <VoiceInput disabled={busy} onError={(text) => setError({ text })}
              onText={(text) => { setError(null); setInput((old) => `${old} ${text}`.trim().slice(0, 500)); composer.current?.focus(); }} />
            <button className="button" disabled={busy || !input.trim()}><SendHorizontal size={18} aria-hidden /> Send</button>
          </form>
        </section>
        <div className="side">
          <AppointmentList appointments={appointments} changedIds={changedIds} today={me.clinicDate.iso} busy={busy}
            onMove={(a) => startMessage(`Move my ${a.doctorName} appointment on ${longDate(a.date)} to `)}
            onCancel={(a) => ask(`Cancel my ${a.doctorName} appointment on ${longDate(a.date)} at ${a.time}`)} />
          <section className="panel facts">
            <div><ShieldCheck size={20} aria-hidden /><p><strong>Private to you.</strong> Other patients never see your visits.</p></div>
            <div><Languages size={20} aria-hidden /><p><strong>Roman Urdu works too.</strong> Try &ldquo;parson&rdquo; or &ldquo;shaam 4 baje&rdquo;.</p></div>
            <div className="emergency-fact"><Siren size={20} aria-hidden /><p><strong>Emergency?</strong> Do not book. Call <a href="tel:1122">1122</a>.</p></div>
          </section>
        </div>
        <LiveSchedule version={appointments} onPick={(doctor, date, time) => ask(`Book ${doctor.name} on ${longDate(date)} at ${time}`)} />
      </main>
    </div>
  );
}

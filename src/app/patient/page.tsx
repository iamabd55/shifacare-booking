"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, SendHorizontal } from "lucide-react";
import { AppointmentList } from "@/components/AppointmentList";
import { ChatMessageView, Steps } from "@/components/ChatMessageView";
import { ClinicHeader, type Me } from "@/components/ClinicHeader";
import { getJson, postJson, readEvents } from "@/lib/client";
import type { Appointment, ChatMessage, Proposal } from "@/lib/types";

const EXAMPLES = [
  "Move my appointment to Friday, same time",
  "Book me with the dentist on Wednesday at 5",
  "When is Dr. Amna free on Thursday?",
  "Kal Dr. Nadia se 11 baje milna hai",
];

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
  const busy = sending !== null || deciding;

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

  return (
    <div className="app">
      <ClinicHeader me={me} />
      <main className="patient-grid">
        <section className="panel chat">
          <h1>Booking assistant</h1>
          <div className="messages" ref={scroller} aria-live="polite">
            {!messages.length && !sending && (
              <div className="welcome">
                <h2>Assalam o Alaikum, {me.user.name.split(" ")[0]}.</h2>
                <p>Book, move or cancel an appointment in your own words, in English or Roman Urdu.</p>
                <div className="options">
                  {EXAMPLES.map((example) => <button key={example} onClick={() => send(example)}>{example}</button>)}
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
            <textarea aria-label="Your message" rows={1} maxLength={500} value={input} autoFocus
              placeholder="e.g. Move my appointment to Friday" onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); }
              }} />
            <button className="button" disabled={busy || !input.trim()}><SendHorizontal size={18} aria-hidden /> Send</button>
          </form>
        </section>
        <AppointmentList appointments={appointments} changedIds={changedIds} />
      </main>
    </div>
  );
}

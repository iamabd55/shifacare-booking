import * as scheduling from "@/lib/scheduling";
import { CLINIC_TODAY } from "../clinic";
import type {
  Action,
  Appointment,
  Doctor,
  Language,
  NewChatMessage,
  Proposal,
  SessionUser,
  Slot,
} from "../types";
import { extract, type Extraction } from "./extract";
import { parseRules } from "./rules";
import { resolveDate, resolveTime } from "./dates";
import { day, replies } from "./replies";
import { emergency, language, privacy } from "./safety";

type Database = Pick<
  typeof scheduling,
  | "listDoctors"
  | "getMyAppointments"
  | "getConversation"
  | "getPendingProposal"
  | "saveMessage"
  | "saveState"
  | "checkSlot"
  | "findAlternatives"
  | "getAvailableSlots"
  | "createProposal"
  | "confirmProposal"
  | "cancelProposal"
>;
type Draft = Partial<Extraction> & { action: Action; appointmentId?: string };
type Offer = { label: string; patch: Partial<Draft> };
type State = { language?: Language; draft?: Draft; offers?: Offer[] };
type Emit = (step: string) => void | Promise<void>;
const same = (a: Slot, b: Slot) => a.date === b.date && a.time === b.time;
const fromProposal = (p: Proposal): Draft => ({
  action: p.action,
  doctor: p.doctorId,
  appointmentId: p.appointmentId ?? undefined,
  targetDate: p.target?.date,
  targetTime: p.target?.time,
});
const offerSlots = (slots: Slot[], r: ReturnType<typeof replies>) =>
  slots.map((s) => ({
    label: r.slot(s),
    patch: { targetDate: s.date, targetTime: s.time, sameTime: false },
  }));

const isYes = (text: string) =>
  /^(((yes|yeah|yep|yup|sure|ok(ay)?|haan?|han|ji|jee|bilkul|theek hai|thee?k|perfect|great)[,\s]*)?(please|ji|haan?|confirm|confirm it|confirm kar ?do|confirm kar ?dein|kar ?do|kar ?dein|go ahead|do it|book it|move it|that works|sounds good)?)[.!\s]*$/i.test(
    text,
  ) &&
  /[a-z]/i.test(text) &&
  !/^please[.!\s]*$/i.test(text);
const isNo = (text: string) =>
  /^(no|nope|nah|nahi|nahin|nhi|don'?t|rehne ?do|rehne ?dein|leave it|never ?mind|no,? (thanks|thank you|leave it|don'?t)|nahi[n]?,? (rehne ?do|rehne ?dein|shukriya|chahiye))[.!\s]*$/i.test(
    text,
  );

export function createEngine(
  db: Database = scheduling,
  interpret = extract,
  today = CLINIC_TODAY,
  delay = 700,
) {
  async function turn(
    user: SessionUser,
    input: string,
    emit: Emit,
    button?: { id: string; confirm: boolean },
  ) {
    if (user.role !== "patient") throw Error("Patients only");
    const id = user.id,
      text = input.trim();
    const steps: string[] = [];
    let lang = language(text),
      r = replies(lang);
    const progress = async (step: string) => {
      steps.push(step);
      await emit(step);
    };

    const { messages, state } = await db.getConversation(id);
    const prior = (state || {}) as State;
    if (!button) await progress(replies(language(text, prior.language)).start);
    const pending = await db.getPendingProposal(id);
    lang = button ? pending?.language || prior.language || lang : language(text, prior.language);
    r = replies(lang);
    await db.saveMessage(id, {
      role: "user",
      kind: "text",
      text: button
        ? button.confirm
          ? lang === "en"
            ? "Confirm"
            : "Haan"
          : lang === "en"
            ? "No"
            : "Nahi"
        : text,
    });
    let source: NewChatMessage["source"];
    async function reply(
      body: string,
      kind: NewChatMessage["kind"] = "text",
      next?: State,
      proposal?: Proposal,
      appointmentsChanged = false,
    ) {
      if (next) await db.saveState(id, { ...next, language: lang });
      const options = next?.offers?.map(({ label }) => ({ label, send: label }));
      const message = await db.saveMessage(id, {
        role: "assistant",
        kind,
        text: body,
        options,
        steps,
        proposal,
        source,
      });
      return { message, appointmentsChanged };
    }
    // An emergency drops any waiting booking, so a later "ok" cannot confirm it.
    const urgent = async () => {
      if (pending) await db.cancelProposal(id, pending.id);
      return reply(r.emergency, "emergency", {});
    };
    if (emergency(text)) return urgent();
    // Plain yes/no is matched here in code. The AI's opinion never confirms a change.
    const yes = isYes(text);
    const no = (!!pending && /^cancel[.!]*$/i.test(text)) || isNo(text);
    if (button || yes || no) {
      const proposalId = button?.id ?? pending?.id;
      if (no || button?.confirm === false) {
        if (proposalId && !(await db.cancelProposal(id, proposalId))) return reply(r.stale, "warning");
        return reply(r.no, "text", {});
      }
      if (!proposalId) return reply(prior.offers?.length ? r.pick : r.stale, "warning");
      const result = await db.confirmProposal(id, proposalId);
      if (result.ok) return reply(r.done(result.proposal), "success", {}, undefined, !result.alreadyDone);
      const target = result.proposal?.target;
      if (!target || result.problem === "not_pending" || result.problem === "appointment_changed")
        return reply(r.stale, "warning", {});
      const d = (await db.listDoctors()).find((d) => d.id === result.proposal!.doctorId)!;
      const mine = await db.getMyAppointments(id);
      const why = r.reason(result.problem, d);
      return alternatives(d, fromProposal(result.proposal!), mine, target.date, target.time, why);
    }
    const own = async () => {
      const visits = await db.getMyAppointments(id);
      return visits.length
        ? r.yours + "\n" + visits.map((a) => a.doctorName + ", " + r.slot(a)).join("\n")
        : r.none;
    };
    if (privacy(text)) return reply(r.privacy + "\n" + (await own()), "warning");
    const offers = prior.offers || [];
    const previous = pending ? fromProposal(pending) : prior.draft;
    const local = parseRules(text);
    // An option button sends its own label back.
    const clicked = offers.findIndex((o) => o.label.toLowerCase() === text.toLowerCase());
    const numbered = text.match(/^(?:option |#)(\d+)$/i);
    const click = clicked >= 0 ? clicked + 1 : numbered ? Number(numbered[1]) : null;
    const explicitTime =
      offers.length && local.targetTime && !local.targetDate && local.intent === "followup";
    if (local.intent === "reschedule" || local.intent === "cancel" || local.intent === "list") {
      await progress(r.lookup);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    const mine = await db.getMyAppointments(id);
    const parsed =
      click || explicitTime || local.intent === "medical"
        ? { data: local, source: undefined }
        : await interpret(text, {
            messages,
            pending,
            appointments: mine,
            offers: offers.map((o) => o.label),
            draft: previous,
          });
    source = parsed.source;
    const x = parsed.data;
    if (x.intent === "emergency") return urgent();
    if (x.intent === "privacy") return reply(r.privacy + "\n" + (await own()), "warning");
    if (x.intent === "list") return reply(await own());
    const newDetails = x.targetDate || x.targetTime || x.doctor || x.sameTime || x.sourceDate || x.sourceTime;
    if (x.answer === "no" && !newDetails && (pending || offers.length)) {
      if (pending) await db.cancelProposal(id, pending.id);
      return reply(r.no, "text", {});
    }
    // The AI thinks this is a yes, but the words were not a plain yes: show the card again instead.
    if (x.answer === "yes" && !newDetails && pending)
      return reply(r.details(pending), "proposal", undefined, pending);
    const doctors = await db.listDoctors();
    const doctor = (key: Draft["doctor"]) => doctors.find((d) => d.id === key);
    if (x.intent === "medical") {
      const d = doctor(x.doctor || "nadia")!;
      if (pending) await db.cancelProposal(id, pending.id);
      return reply(r.medical(d.name), "text", { draft: { action: "book", doctor: d.id } });
    }
    const index = click
      ? click
      : (local.option ??
        (offers.length && /^\d$/.test(text) && offers[Number(text) - 1]
          ? Number(text)
          : x.answer === "select" && !x.targetTime
            ? x.option
            : null));
    let patch = index !== null ? offers[index - 1]?.patch : undefined;
    if (index !== null && !patch) return reply(r.stale, "warning");
    if (!patch && x.targetTime && !x.targetDate && previous && x.intent === "followup") {
      const t = resolveTime(x.targetTime, doctor(previous.doctor));
      const matches = offers.filter((o) => o.patch.targetTime === t);
      if (matches.length > 1) return reply(r.choose, "text", { draft: previous, offers: matches });
      patch = matches[0]?.patch;
    }
    if (!patch && previous && offers.length && x.intent === "followup") {
      const requested = x.targetDate ? resolveDate(x.targetDate, today) : [];
      const matches = offers.filter((o) => {
        const a = mine.find((a) => a.id === o.patch.appointmentId);
        if (!a) return false;
        return (
          (!x.doctor || a.doctorId === x.doctor) &&
          (!x.targetDate || requested.includes(a.date)) &&
          (!x.targetTime || resolveTime(x.targetTime, doctor(a.doctorId)) === a.time)
        );
      });
      if (matches.length === 1 && (x.targetTime || x.targetDate || x.doctor)) patch = matches[0].patch;
    }
    if (!patch && x.intent === "unknown" && !x.targetDate && !x.targetTime && !x.doctor)
      return reply(source === "rules" ? r.retry : r.help, source === "rules" ? "error" : "text");
    if (
      pending &&
      x.intent === "followup" &&
      !patch &&
      !x.targetDate &&
      !x.targetTime &&
      !x.doctor &&
      !x.sameTime &&
      !x.sourceDate &&
      !x.sourceTime &&
      !x.sourceOrdinal
    )
      return reply(r.help);
    const continuation =
      patch ||
      x.intent === "followup" ||
      (local.intent === "followup" && x.intent === "book") ||
      /^(yes|no|actually|instead|rather|but)\b/i.test(text);
    const action =
      continuation && previous
        ? previous.action
        : x.intent === "reschedule" || x.intent === "cancel"
          ? x.intent
          : "book";
    const draft: Draft = continuation && previous ? { ...previous } : { action };
    if (!patch) {
      for (const key of [
        "doctor",
        "sourceDate",
        "sourceTime",
        "targetDate",
        "targetTime",
        "sourceOrdinal",
      ] as const) {
        if (x[key] != null) Object.assign(draft, { [key]: x[key] });
      }
      if (x.targetTime) draft.sameTime = false;
      if (x.sameTime) {
        draft.sameTime = true;
        draft.targetTime = null;
      }
      if (x.sourceDate || x.sourceTime || x.sourceOrdinal) delete draft.appointmentId;
    } else Object.assign(draft, patch);
    if (pending) await db.cancelProposal(id, pending.id);
    const ask = (body: string, offers?: Offer[]) => reply(body, "text", { draft, offers });
    const choose = (values: string[], key: "sourceDate" | "targetDate") =>
      ask(
        r.choose,
        values.map((v) => ({ label: day(v), patch: { [key]: v } })),
      );
    let current: Appointment | undefined;
    if (action !== "book") {
      if (!mine.length) return reply(r.none, "text", {});
      let dates = draft.sourceDate ? resolveDate(draft.sourceDate, today) : null;
      // "I'm busy tomorrow, move it to Friday": the busy day need not be the visit's day if there is only one visit.
      if (action === "reschedule" && mine.length === 1 && !dates?.includes(mine[0].date)) dates = null;
      if (dates && dates.length > 1) return choose(dates, "sourceDate");
      const candidates = mine.filter(
        (a) =>
          (!draft.appointmentId || a.id === draft.appointmentId) &&
          (!draft.doctor || a.doctorId === draft.doctor) &&
          (!dates || dates.includes(a.date)) &&
          (!draft.sourceTime || resolveTime(draft.sourceTime, doctor(a.doctorId)) === a.time),
      );
      current = draft.sourceOrdinal
        ? candidates[draft.sourceOrdinal - 1]
        : candidates.length === 1
          ? candidates[0]
          : undefined;
      if (!current) {
        const matched = candidates.length && !draft.sourceOrdinal;
        return ask(
          matched ? r.which : r.unmatched,
          (matched ? candidates : mine).map((a) => ({
            label: a.doctorName + " · " + r.slot(a),
            patch: {
              appointmentId: a.id,
              doctor: a.doctorId,
              sourceOrdinal: null,
              sourceDate: null,
              sourceTime: null,
            },
          })),
        );
      }
      // The selected ID now pins the visit across later corrections.
      draft.sourceOrdinal = null;
      draft.appointmentId = current.id;
      draft.doctor = current.doctorId;
    }
    const d = doctor(draft.doctor);
    if (!d)
      return ask(
        r.doctor,
        doctors.map((d) => ({ label: d.name, patch: { doctor: d.id } })),
      );
    async function propose(doc: Doctor, target: Slot | null) {
      const p = await db.createProposal(id, {
        action,
        doctorId: doc.id,
        appointmentId: current?.id || null,
        target,
        language: lang,
      });
      return reply(r.details(p), "proposal", { draft }, p);
    }
    if (action === "cancel") return propose(d, null);
    const dates = draft.targetDate ? resolveDate(draft.targetDate, today) : [];
    if (dates.length > 1) return choose(dates, "targetDate");
    const date = dates[0] || (!draft.targetDate && draft.targetTime && current?.date);
    if (!date) return ask(r.date);
    draft.targetDate = date;
    const time = draft.targetTime ? resolveTime(draft.targetTime, d) : current?.time;
    if (draft.targetTime && !time) return ask(r.time);
    await progress(r.checking(d, date));
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (!time) {
      const slots = (await db.getAvailableSlots(d.id, date)).map((time) => ({ date, time }));
      const free = slots.filter((s) => !mine.some((a) => same(a, s)));
      if (free.length) return ask(d.name + " · " + day(date) + ". " + r.free, offerSlots(free, r));
      const check = await db.checkSlot(d.id, date, d.opens);
      const reason = slots.length
        ? "patient_busy"
        : check.ok || check.problem === "taken"
          ? "full"
          : check.problem;
      return alternatives(d, draft, mine, date, null, r.reason(reason, d));
    }
    const target = { date, time };
    const check = await db.checkSlot(d.id, date, time, { ignoreAppointmentId: current?.id });
    const reason =
      current && same(current, target)
        ? r.same
        : mine.some((a) => same(a, target))
          ? r.reason("patient_busy", d)
          : !check.ok
            ? r.reason(check.problem, d)
            : null;
    if (reason) return alternatives(d, draft, mine, date, time, reason);
    return propose(d, target);

    async function alternatives(
      doc: Doctor,
      draft: Draft,
      own: Appointment[],
      date: string,
      time: string | null,
      why: string,
    ) {
      const start = date < today ? today : date;
      const available = (s: Slot) => !own.some((a) => same(a, s));
      const slots = await db.findAlternatives(doc.id, start, time, 3);
      let free = slots.filter(available);
      if (free.length < slots.length)
        free = (await db.findAlternatives(doc.id, start, time, own.length + 3)).filter(available).slice(0, 3);
      return reply(
        r.unavailable(doc, date, time, why) + " " + (free.length ? r.nearest : r.empty),
        "warning",
        { draft, offers: offerSlots(free, r) },
      );
    }
  }
  return {
    handleMessage: (user: SessionUser, text: string, emit: Emit) => turn(user, text, emit),
    handleDecision: (user: SessionUser, id: string, decision: "confirm" | "cancel") =>
      turn(user, "", () => {}, { id, confirm: decision === "confirm" }),
  };
}
export const { handleMessage, handleDecision } = createEngine();

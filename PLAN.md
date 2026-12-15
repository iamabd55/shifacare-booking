# Plan and contracts
Stack: Next.js App Router + TypeScript + Tailwind (Vercel), Postgres via `pg` (Neon in production), OpenRouter, zod.
Principle: the AI only turns a message into validated JSON. Code and database resolve dates, check slots, propose and save.

Flow: message -> emergency check (code) -> exact yes/no check (code) -> AI extraction -> date resolver -> DB checks -> proposal saved -> Confirm -> transaction rechecks everything -> appointment + change_log.

## Conventions
- Local clinic values are strings: date `YYYY-MM-DD`, time `HH:MM` (24h), Asia/Karachi (+05:00, no DST). DB stores timestamptz.
- Clinic "now" is CLINIC_TODAY at 09:00. Read only in `src/lib/clinic.ts`. Never use the real date for scheduling.
- Full date in assistant text: `Friday 18 December 2026 at 11:00`. Short in cards: `Fri 18 Dec 2026, 11:00`.
- Doctor ids: `nadia`, `kashif`, `amna`. Schedules live in the `doctors` table.

## Shared types: `src/lib/types.ts` (already written; change only through the orchestrator)

## Modules and owners
| Files | Owner |
|---|---|
| `src/lib/clinic.ts`, `db.ts`, `auth.ts`, `scheduling.ts`, `db/schema.sql`, `scripts/*`, all `src/app/api/**` | BACKEND |
| `src/lib/assistant/**` (extract, dates, safety, replies, engine, tests) | AI |
| `src/app/**` except api, `src/components/**`, `globals.css` | UI |

### scheduling.ts (BACKEND provides, AI calls)
```ts
listDoctors(): Promise<Doctor[]>
getMyAppointments(patientId: string): Promise<Appointment[]>            // BOOKED, upcoming, by start
checkSlot(doctorId, date, time, opts?: {ignoreAppointmentId?: string}): Promise<SlotCheck>
getAvailableSlots(doctorId, date): Promise<string[]>                    // free HH:MM, [] if not working
findAlternatives(doctorId, date, time: string|null, limit?=3): Promise<Slot[]> // nearest free: same day by closeness to time, then next working days
createProposal(patientId, p: NewProposal): Promise<Proposal>            // supersedes any PENDING one
getPendingProposal(patientId): Promise<Proposal | null>
cancelProposal(patientId, proposalId): Promise<boolean>
confirmProposal(patientId, proposalId): Promise<ConfirmResult>          // one transaction, row locks, idempotent, writes change_log
getConversation(patientId): Promise<{messages: ChatMessage[]; state: unknown}>
saveMessage(patientId, m: NewChatMessage): Promise<ChatMessage>
saveState(patientId, state: unknown): Promise<void>
```
### assistant/engine.ts (AI provides, BACKEND's chat route calls)
```ts
handleMessage(user: SessionUser, text: string, emit: (progress: string) => void | Promise<void>): Promise<{message: ChatMessage; appointmentsChanged: boolean}>
handleDecision(user: SessionUser, proposalId: string, decision: 'confirm'|'cancel'): Promise<{message: ChatMessage; appointmentsChanged: boolean}>
```
The engine saves both the user message and the reply.

## HTTP API
| Route | Body / query | Response |
|---|---|---|
| POST /api/login | {email,password} | {user} or 401 {error} |
| POST /api/logout | | {ok} |
| GET /api/me | | {user, clinicDate:{iso,label}} or 401 |
| GET /api/appointments | | {appointments} (session patient only) |
| GET /api/chat | | {messages} |
| POST /api/chat | {text} | NDJSON stream of ChatEvent |
| POST /api/proposals/[id] | {decision} | {message, appointmentsChanged} |
| GET /api/admin/appointments | ?doctor=&date= | {appointments: AdminAppointment[]} with changes |
| POST /api/admin/reset | | {ok} |
Errors are `{error: string}` with a right status. Admin routes require role `reception` (403 otherwise).

## Behaviour decisions
- A proposal never changes an appointment. Confirm by button, or by a typed plain yes to a PENDING proposal. "Yes, but Friday" is a correction, not a yes.
- `next Friday` (said on Tue 15) is ambiguous: ask 18 or 25 December, as options. `next Monday`=21, `next Tuesday`=22, `Friday`/`this Friday`=18. Bare weekday equal to today means today.
- Hours without am/pm: pick the reading inside the doctor's hours ("at 4" -> 16:00, "at 1" -> 13:00).
- Reschedule without a time: suggest the original time. Several matching appointments: ask which.
- Taken slot: say it is already booked, never by whom, and offer the nearest free slots as options.
- Emergency beats everything: no booking, call 1122 or go to the nearest emergency department now.
- Reply in the patient's language: English or Roman Urdu.
- AI down: fallback model, then a small rule-based parser with `source:'rules'` shown in the UI. If that cannot understand, an honest error and Retry.

## Local environment
- This machine's network is slow. Node needs `NODE_OPTIONS=--network-family-autoselection-attempt-timeout=3000` (agents/run.sh sets it).
- The orchestrator is installing packages: next, react, react-dom, tailwindcss 4, pg, zod, jose, bcryptjs, lucide-react, tsx, @electric-sql/pglite(-socket). Do NOT run npm install. Write code first; if node_modules is not ready when you want to test, wait for `.agent-logs/install.done` (check every 20s, up to 12 minutes).
- Local database: `npm run db:local` (PGlite over the Postgres protocol, port 5433, one connection at a time), so `pg` code is identical to production.

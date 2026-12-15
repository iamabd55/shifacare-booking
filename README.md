# ShifaCare Family Clinic

[Open the live demo](https://shifacare-booking-jade.vercel.app) · [Problem statement](PROBLEM.md)

Patients at this fictional Islamabad clinic can check availability, book, reschedule or cancel visits in English or Roman Urdu. They can type, dictate a message or choose a slot from the schedule. Each booked visit has a QR pass that reception can scan. Reception can filter appointments by doctor or date, inspect change history and ask AI about the clinic's appointment figures. Doctors see the visits booked with them.

## Try the demo

All public accounts below use **`Demo123!`**. The clinic clock starts at **Tuesday 15 December 2026, 09:00 Asia/Karachi** and stays fixed. Visits last 30 minutes. The clinic closes on weekends.

| Account | Email | After reset |
|---|---|---|
| Reception | `reception@shifacare.example` | All appointments and change history |
| Bilal Hassan | `bilal@shifacare.example` | Dr. Nadia Rehman · Thu 17 Dec, 11:00 |
| Usama Tariq | `usama@shifacare.example` | Dr. Kashif Mir · Wed 16 Dec, 16:00 |
| Rabia Anwar | `rabia@shifacare.example` | Dr. Amna Farooq · Thu 17 Dec, 11:00 for her child |
| Hira Siddiqui | `hira@shifacare.example` | No appointments |
| Dr. Nadia Rehman | `nadia@shifacare.example` | Bilal's visit |
| Dr. Kashif Mir | `kashif@shifacare.example` | Usama's visit |
| Dr. Amna Farooq | `amna@shifacare.example` | Rabia's visit |

1. Sign in as reception and select **Reset demo data**. This clears everyone's chats, proposals, appointments and history, then restores the three visits above.
2. As Bilal, ask “I'm busy the day after tomorrow. Can we move my appointment to Friday, same time?” Check that My appointments still shows Thursday. Select **Confirm** and verify Friday 18 December at 11:00.
3. As reception, filter by Dr. Nadia and check the move. As Hira, request the same Friday slot. The assistant should offer free alternatives without identifying the patient.

## How a booking works

Next.js App Router, React, TypeScript and Tailwind CSS run on Vercel. Server routes use `pg` for PostgreSQL, Zod for validation, bcryptjs for passwords and jose for signed sessions.

```mermaid
flowchart LR
  P[Patient] --> A[Next.js API]
  A <--> M[Speech and intent models]
  A --> S[Scheduling code]
  S <--> D[(PostgreSQL)]
  R[Reception] --> A
  A --> D
```

1. The server identifies the patient from a signed HTTP-only cookie, loads their conversation and checks for emergencies. Code handles explicit answers to pending proposals.
2. For natural language requests, the server accepts only schema-validated JSON from the model. It checks that requested date and time words came from the message. TypeScript resolves phrases such as “kal” and “Friday” against the clinic clock.
3. Scheduling code checks working days, hours, half-hour boundaries, past times and existing bookings. Chat streams progress, asks for missing details or suggests nearby free times.
4. **No appointment changes before confirmation.** A saved proposal holds no slot. Confirm or a plain affirmative reply such as “yes” approves the pending change. Declining leaves the appointment intact. The model cannot authorize a write.
5. In one transaction, `confirmProposal` locks the patient's proposal, rechecks schedule rules, checks ownership and version for edits, writes the appointment and records the change. Repeating a confirmed request does not duplicate it.

[Database schema](db/schema.sql) · [Scheduling code](src/lib/scheduling.ts) · [Chat engine](src/lib/assistant/engine.ts)

| Tables | Purpose |
|---|---|
| `users`, `doctors` | Accounts, roles, specialties and working hours. `users.doctor_id` links a doctor's login to their schedule |
| `messages`, `conversations` | Chat history and follow-up context |
| `proposals` | At most one pending change per patient |
| `appointments`, `change_log` | Visit status, start time, version and history of changes |

Partial unique indexes on `(doctor_id, start_at)` and `(patient_id, start_at)` apply only to `BOOKED` rows. If two patients confirm the same slot concurrently, only one write can succeed. Moving or cancelling frees the old slot.

## AI, voice and privacy

[Intent extraction](src/lib/assistant/extract.ts) tries these models in order by default, with a six-second timeout per request.

1. `gemini:gemini-3.5-flash-lite`
2. `groq:openai/gpt-oss-120b`
3. `gemini:gemini-3.1-flash-lite`
4. `groq:qwen/qwen3.8-27b`
5. `openrouter:nvidia/nemotron-3.5-super-vl:free`

Missing keys, failed calls and invalid responses move to the next model. If all fail, chat labels the local rule-based parser **Basic mode**. It understands fewer phrasings. The same scheduling and confirmation checks apply.

**Voice** requires microphone permission. Record up to 30 seconds and review the draft before sending. Groq tries `whisper-large-v3-turbo`, then `whisper-large-v3`. For Urdu or Hindi script, Gemini Flash Lite then Groq GPT-OSS convert the text to Roman Urdu. If transcription fails, type instead.

**Use fictional data only.** Demo credentials are public. Chat persists in the database. External providers may receive message text, recent conversation, appointment context and recorded audio. Patient routes scope records to the session. Other patients' slots appear as booked without names. Only reception can view all visits or reset the demo.

The assistant declines diagnosis and medication advice. Detected emergencies interrupt booking and display instructions to call 1122 or go to the nearest emergency department. Detection can miss unfamiliar wording. This demo is for scheduling only.

## Passes and reports

**Passes.** The QR code links to `/pass/[token]`. The token holds the appointment ID, its version and an HMAC signature. It stops verifying once the visit is moved or cancelled. Anyone with the link sees only whether the pass is valid. Signed-in reception also sees the patient, doctor and time. [Pass code](src/lib/passes.ts)

**Reports.** Code and the database calculate every figure. Patients get their own visits, reception gets the whole clinic, and both can download a PDF. The AI only explains the figures: patient names are removed from the question, and an answer containing a number that is not in the data is rejected. If both models fail, a basic summary is shown and labelled as such. [Report code](src/lib/reports.ts)

## Pages and API

| Pages | Purpose |
|---|---|
| `/`, `/login` | Clinic overview and sign-in |
| `/patient`, `/patient/appointments` | Chat and personal visits |
| `/patient/doctors`, `/patient/schedule` | Doctor directory and eight-day schedule |
| `/reception` | Appointment list, filters, history, report and reset |
| `/doctor` | The signed-in doctor's own visits, read-only |
| `/pass/[token]` | Check an appointment pass |

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/login`, `/api/logout` | Start or end a session |
| GET | `/api/me` | User and clinic date |
| GET | `/api/doctors`, `/api/schedule` | Doctors and slot availability |
| GET | `/api/appointments`, `/api/appointments/[id]` | Upcoming visits, all with `?scope=all`, or one visit |
| GET, POST | `/api/chat` | Read history or send text and stream newline-delimited JSON |
| POST | `/api/transcribe` | Convert multipart audio to a draft |
| POST | `/api/proposals`, `/api/proposals/[id]` | Propose a change, then confirm or decline it |
| GET | `/api/admin/appointments` | Reception list with optional `doctor` and `date` filters |
| POST | `/api/admin/reset` | Restore demo data |
| GET | `/api/doctor/appointments` | The signed-in doctor's visits |
| GET | `/api/passes/[id]`, `/api/passes/[id]/pdf` | A patient's own pass, or its PDF |
| GET | `/api/passes/verify/[token]` | Check a pass |
| GET | `/api/reports`, `/api/reports/pdf` | Appointment figures, or the PDF |
| POST | `/api/reports/analysis` | Ask AI about the figures |

## Local setup

Use Node.js 22 and npm. From the repository root, run `npm ci`. Copy `.env.example` to `.env` if absent. Keep secrets in the ignored local file.

- `DATABASE_URL` — use the local PGlite connection from the example or a dedicated PostgreSQL demo database.
- `SESSION_SECRET` — generate a long random signing secret.
- `CLINIC_TODAY` — clinic date in YYYY-MM-DD format. Changing it leaves seeded visits on their original dates.
- `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` — configure at least one for live extraction. Voice requires Groq.
- `AI_MODELS` — optional comma-separated provider and model list overriding the default order above.

For PGlite, keep `npm run db:local` running in one terminal. In another, run `npm run db:setup` once, then `npm run dev`. Open [localhost:3000](http://localhost:3000).

**Use a disposable database.** Setup reseeds accounts and resets booking and chat data. To update the tables and demo accounts of an existing database without deleting appointments or chats, run `npm run db:migrate`.

## Tests and limits

- `npm run typecheck` checks TypeScript. `npm test` runs all unit and database tests with simulated AI calls. It needs `npm run db:local` running, always uses that local database and resets it.
- With the local app running and the original clinic date, run `npm run test:judge` for the HTTP scenarios. **This repeatedly resets the target database** and can call configured AI providers.
- The demo has fixed accounts and three doctor schedules. The doctor screen is read-only. Chat accepts up to 500 characters per message and voice uploads up to 4 MB.

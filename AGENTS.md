# Infinity Hack (15 Dec 2026), AI & Automation track
Solo participant, reg. number SP24-BCS-003. 3-hour build of a working MVP for the organizers' problem statement.
The problem statement goes in PROBLEM.md, verbatim. The agreed plan and API contracts go in PLAN.md. Read both, if present, before working.

## Hackathon rules that affect the work
- No solution code before the official problem statement is announced. No coding after time is called.
- Solve the assigned problem, not our own idea. No pre-built project; libraries, frameworks, templates and AI tools are allowed.
- Live demo is mandatory, and judges may enter their own inputs. A short backup video is recommended.
- The user must be able to explain the code, architecture, AI, database and APIs, so prefer simple and conventional.
- Judged on: problem understanding, working MVP, technical implementation, innovation, practical applicability, UI/UX, presentation.
- A small thing that works beats a large unfinished one.

## Engineering rules
- Secrets only in `.env` (git-ignored). Never print, log or commit them. Keep `.env.example` current.
- AI calls: server-side only, structured output validated against a schema, timeout, retry, and a fallback model.
- If AI fails, show an honest error or a clearly labelled fallback. Never present canned output as live AI.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Design rules (from the user, 15 Dec) - these override everything older
1. Colours: ONE green, white, black. Nothing else. No gradients, glows, glass, teal, mint, peach or per-doctor colours.
   Neutral greys and hairlines are black at low opacity. Selected or hovered surfaces may use the same green at 6-10% opacity.
   Errors and emergencies: solid black block, white text, icon and clear words. Never colour alone.
2. One font family everywhere: Albert Sans (next/font). Hierarchy comes from size and weight; bold is rare.
3. Fresh and editorial, not a template: no bento grid, no floating white pill navbar, no tilted dashboard card, no card around everything, small radii, real whitespace.
4. Motion is wanted: deliberate, smooth, transform and opacity only. Easing cubic-bezier(0.22, 1, 0.36, 1). Hover 180-250ms, sections 600-800ms, text reveal 700-900ms. Honour prefers-reduced-motion. Hover effects only for a real mouse.
5. Honest content: no invented statistics, reviews, phone numbers, addresses or portraits of the fictional doctors. Plain short sentences, no slogans.
6. Every fact on screen comes from the API or PROBLEM.md. Clinic date stays visible after login.

## Tokens in globals.css :root (use these names)
--green #0a7d3c; --green-dark #07602e; --green-tint rgb(10 125 60 / 0.08); --black #0b0d0c; --white #fff;
--muted rgb(11 13 12 / 0.64); --line rgb(11 13 12 / 0.14); --surface rgb(11 13 12 / 0.035); --radius 10px; --ease cubic-bezier(0.22, 1, 0.36, 1)

## File ownership while both agents work
UI agent: src/app/page.tsx, landing.css, globals.css, layout.tsx, login/**, reception/**, src/app/patient/page.tsx, src/components/** except dashboard/**
FEATURE agent (astra): src/components/dashboard/**, src/app/patient/{appointments,schedule,doctors}/page.tsx, src/app/api/**, src/lib/**

## Contract between them
UI provides, first thing: `src/components/PatientShell.tsx`
  PatientShell({ active, children }: { active: "assistant" | "appointments" | "schedule" | "doctors"; children: (me: Me) => React.ReactNode })
  It loads /api/me, redirects, and shows the header with links to /patient, /patient/appointments, /patient/schedule, /patient/doctors. Children render inside <main>.
FEATURE provides, first thing: `src/components/dashboard/modals.tsx` exporting
  BookVisitModal({ open, initial, onClose, onDone }: { open: boolean; initial?: { doctorId?: DoctorId; date?: string; time?: string }; onClose: () => void; onDone: () => void })
  MoveVisitModal({ appointment, onClose, onDone }), CancelVisitModal({ appointment, onClose, onDone })   // appointment: Appointment | null, null = closed
  VisitDetailsModal({ appointment, onClose, onMove, onCancel })   // onMove/onCancel receive the appointment
  DoctorDetailsModal({ doctorId, onClose, onBook })               // doctorId: DoctorId | null; onBook(doctorId)
/patient always keeps the chat and the My appointments panel together: the judge tests exactly that.

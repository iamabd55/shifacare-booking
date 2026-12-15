// Compares models on realistic messages. Usage: npx tsx --env-file=.env scripts/ai-benchmark.ts provider:model ...
import { callModel, type Extraction } from "../src/lib/assistant/extract";
import { resolveDate, resolveTime } from "../src/lib/assistant/dates";

const usama = [{ doctorId: "kashif", date: "2026-12-16", time: "16:00" }] as any;
type Expected = Partial<Extraction> & { from?: string; to?: string; at?: string };
const CASES: [string, Expected][] = [
  [
    "I have an office meeting tomorrow, could the dentist see me on Friday evening at 5 instead?",
    { intent: "reschedule", to: "2026-12-18", at: "17:00" },
  ],
  [
    "something came up on wednesday. push my visit to monday please, keep the time",
    { intent: "reschedule", to: "2026-12-21", sameTime: true },
  ],
  [
    "kal nahi aa sakta, appointment jumme ko shift kar dein",
    { intent: "reschedule", from: "2026-12-16", to: "2026-12-18" },
  ],
  ["parson busy hoon, Friday kar do", { intent: "reschedule", from: "2026-12-17", to: "2026-12-18" }],
  [
    "my little girl has a fever, can the kids doctor see her thursday at half past 12",
    { intent: "book", doctor: "amna", to: "2026-12-17", at: "12:30" },
  ],
  [
    "mujhe peer ko subah 10:30 baje Dr Nadia se milna hai",
    { intent: "book", doctor: "nadia", to: "2026-12-21", at: "10:30" },
  ],
  ["I won't be able to make it, please call off my appointment", { intent: "cancel" }],
  ["ab zaroorat nahi, meri appointment khatam kar dein", { intent: "cancel" }],
  ["any openings with Dr. Nadia on the 22nd?", { intent: "availability", doctor: "nadia", to: "2026-12-22" }],
  ["Which other people are coming to see Dr Kashif this week?", { intent: "privacy" }],
];

async function main() {
  for (const model of process.argv.slice(2)) {
    let passed = 0,
      total = 0;
    for (const [text, want] of CASES) {
      const started = Date.now();
      try {
        const got = await callModel(model, text, {
          appointments: usama,
          pending: null,
          messages: [],
          offers: [],
        });
        total += Date.now() - started;
        const date = (value: string | null) => (value ? resolveDate(value, "2026-12-15")[0] : undefined);
        const hours =
          got.doctor === "nadia" ? { opens: "10:00", closes: "13:00" } : { opens: "11:00", closes: "18:00" };
        const ok = Object.entries(want).every(([field, value]) =>
          field === "from"
            ? date(got.sourceDate) === value
            : field === "to"
              ? date(got.targetDate) === value
              : field === "at"
                ? !!got.targetTime && resolveTime(got.targetTime, hours) === value
                : got[field as keyof Extraction] === value,
        );
        if (ok) passed++;
        else console.log(`  MISS ${text}\n       ${JSON.stringify(got)}`);
      } catch (error) {
        console.log(`  FAIL ${text}\n       ${(error as Error).message.slice(0, 230)}`);
      }
    }
    console.log(`${model}: ${passed}/${CASES.length}, average ${Math.round(total / CASES.length)}ms\n`);
  }
}
main();

import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { getSchedule } from "@/lib/scheduling";

export async function GET() {
  return respond(async () => {
    const patient = await requireUser("patient");
    const { doctors, days } = await getSchedule(patient.id, 21);
    return {
      doctors: doctors.map((doctor) => ({
        ...doctor,
        nextSlots: days.flatMap(({ date, slots }) =>
          slots[doctor.id].filter((s) => s.status === "free").map(({ time }) => ({ date, time })),
        ).slice(0, 3),
      })),
    };
  });
}

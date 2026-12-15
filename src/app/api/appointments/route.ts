import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { HttpError, respond } from "@/lib/http";
import { getMyAppointments, getMyVisits } from "@/lib/scheduling";

export async function GET(request: Request) {
  return respond(async () => {
    const user = await requireUser("patient");
    const scope = z.literal("all").nullable().safeParse(new URL(request.url).searchParams.get("scope"));
    if (!scope.success) throw new HttpError(400, "Invalid appointment scope.");
    return { appointments: scope.data ? await getMyVisits(user.id) : await getMyAppointments(user.id) };
  });
}

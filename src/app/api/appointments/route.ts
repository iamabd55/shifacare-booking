import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { getMyAppointments } from "@/lib/scheduling";

export async function GET() {
  return respond(async () => {
    const user = await requireUser("patient");
    return { appointments: await getMyAppointments(user.id) };
  });
}

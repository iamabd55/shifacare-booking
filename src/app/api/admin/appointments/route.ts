import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { listAllAppointments } from "@/lib/scheduling";

export async function GET(request: Request) {
  return respond(async () => {
    await requireUser("reception");
    const query = new URL(request.url).searchParams;
    return {
      appointments: await listAllAppointments({ doctor: query.get("doctor"), date: query.get("date") }),
    };
  });
}

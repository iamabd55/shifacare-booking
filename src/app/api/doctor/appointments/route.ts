import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { listDoctorAppointments } from "@/lib/scheduling";

export async function GET() {
  return respond(async () => ({
    appointments: await listDoctorAppointments((await requireUser("doctor")).id),
  }));
}

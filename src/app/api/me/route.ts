import { requireUser } from "@/lib/auth";
import { CLINIC_TODAY, clinicDateLabel } from "@/lib/clinic";
import { respond } from "@/lib/http";

export async function GET() {
  return respond(async () => ({
    user: await requireUser(),
    clinicDate: { iso: CLINIC_TODAY, label: clinicDateLabel() },
  }));
}

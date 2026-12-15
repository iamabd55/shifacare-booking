import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { getSchedule } from "@/lib/scheduling";

export async function GET() {
  return respond(async () => getSchedule((await requireUser()).id));
}

import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { getReport } from "@/lib/reports";

export async function GET() {
  const response = await respond(async () => getReport(await requireUser()));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

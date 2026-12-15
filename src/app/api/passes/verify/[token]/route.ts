import { respond } from "@/lib/http";
import { passViewer, verifyAppointmentPass } from "@/lib/passes";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const response = await respond(async () => verifyAppointmentPass((await params).token, (await passViewer())?.role));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

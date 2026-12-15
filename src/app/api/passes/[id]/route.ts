import { respond } from "@/lib/http";
import { getAppointmentPass, passViewer } from "@/lib/passes";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const response = await respond(async () => getAppointmentPass(await passViewer(), (await params).id));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

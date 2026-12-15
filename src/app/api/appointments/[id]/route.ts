import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { HttpError, respond } from "@/lib/http";
import { getMyVisits } from "@/lib/scheduling";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const user = await requireUser("patient");
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) throw new HttpError(404, "Appointment not found.");
    const [appointment] = await getMyVisits(user.id, id.data);
    return { appointment };
  });
}

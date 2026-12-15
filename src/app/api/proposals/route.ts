import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { proposeVisit } from "@/lib/visits";

export async function POST(request: Request) {
  return respond(async () => {
    const user = await requireUser("patient");
    const body = await request.json().catch(() => null);
    return { proposal: await proposeVisit(user.id, body) };
  });
}

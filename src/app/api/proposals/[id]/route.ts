import { z } from "zod";
import { handleDecision } from "@/lib/assistant/engine";
import { retrySlots } from "@/lib/scheduling";
import { requireUser } from "@/lib/auth";
import { HttpError, respond } from "@/lib/http";

const Input = z.object({ id: z.string().uuid(), decision: z.enum(["confirm", "cancel"]) });

/** The Confirm and Cancel buttons. No AI is involved here. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const user = await requireUser("patient");
    const body = await request.json().catch(() => ({}));
    const input = Input.safeParse({ id: (await params).id, decision: body?.decision });
    if (!input.success) throw new HttpError(400, "That confirmation is not valid.");
    const { id, decision } = input.data;
    const result = await handleDecision(user, id, decision);
    if (decision === "confirm" && result.message.kind === "warning" && result.message.options?.length) {
      return { ...result, alternatives: await retrySlots(user.id, id) };
    }
    return result;
  });
}

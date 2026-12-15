import { handleMessage } from "@/lib/assistant/engine";
import { requireUser } from "@/lib/auth";
import { HttpError, respond } from "@/lib/http";
import { getConversation } from "@/lib/scheduling";
import type { ChatEvent, SessionUser } from "@/lib/types";

export const maxDuration = 60;

export async function GET() {
  return respond(async () => {
    const user = await requireUser("patient");
    return { messages: (await getConversation(user.id)).messages };
  });
}

/** Streams one JSON event per line: progress while checking, then the reply. */
export async function POST(request: Request) {
  let user: SessionUser;
  let text: string;
  try {
    user = await requireUser("patient");
    text = String((await request.json().catch(() => ({}))).text ?? "").trim();
    if (!text || text.length > 500)
      throw new HttpError(400, "Please write a message of up to 500 characters.");
  } catch (error) {
    return respond(async () => {
      throw error;
    });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChatEvent) => {
        // If the patient closed the page, carry on so the reply is still saved.
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {}
      };
      try {
        const result = await handleMessage(user, text, (progress) =>
          send({ type: "progress", text: progress }),
        );
        send({ type: "message", ...result });
      } catch (error) {
        console.error(error);
        send({
          type: "error",
          error: "Sorry, I could not process that. Nothing has been changed. Please try again.",
        });
      }
      try {
        controller.close();
      } catch {}
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

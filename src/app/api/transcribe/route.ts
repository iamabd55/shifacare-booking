import { requireUser } from "@/lib/auth";
import { HttpError, respond } from "@/lib/http";
import { transcribe } from "@/lib/assistant/speech";

const maxBytes = 4 * 1024 * 1024;

export async function POST(request: Request) {
  return respond(async () => {
    await requireUser("patient");
    const tooLarge = new HttpError(400, "Recording exceeds 4 MB. Please record a shorter message.");
    if (Number(request.headers.get("content-length")) > maxBytes + 65536) throw tooLarge;
    const form = await request.formData().catch(() => null);
    const audio = form?.get("audio");
    if (!(audio instanceof File) || !audio.type.startsWith("audio/")) {
      throw new HttpError(400, "Please provide an audio recording.");
    }
    if (audio.size < 1024) throw new HttpError(400, "I could not hear anything. Please try again.");
    if (audio.size > maxBytes) throw tooLarge;
    return { text: await transcribe(audio) };
  });
}

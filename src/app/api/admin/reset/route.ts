import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { resetDemo } from "@/lib/seed";

export async function POST() {
  return respond(async () => {
    await requireUser("reception");
    await resetDemo();
    return { ok: true };
  });
}

import { logout } from "@/lib/auth";
import { respond } from "@/lib/http";

export async function POST() {
  return respond(async () => {
    await logout();
    return { ok: true };
  });
}

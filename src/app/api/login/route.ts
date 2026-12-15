import { login } from "@/lib/auth";
import { respond } from "@/lib/http";

export async function POST(request: Request) {
  return respond(async () => {
    const body = await request.json().catch(() => ({}));
    return { user: await login(String(body.email ?? ""), String(body.password ?? "")) };
  });
}

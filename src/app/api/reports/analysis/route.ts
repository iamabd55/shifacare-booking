import { requireUser } from "@/lib/auth";
import { HttpError, respond } from "@/lib/http";
import { analyseReport, analysisRequest, getReport } from "@/lib/reports";

export async function POST(request: Request) {
  const response = await respond(async () => {
    const user = await requireUser();
    const body = await request.text();
    const parsed = analysisRequest.safeParse(body ? parseJson(body) : {});
    if (!parsed.success) throw new HttpError(400, "Enter a question of up to 300 characters.");
    const report = await getReport(user);
    return analyseReport(report, parsed.data.question ?? "");
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

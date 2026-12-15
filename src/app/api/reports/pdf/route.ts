import { requireUser } from "@/lib/auth";
import { pdfDownload, reportPdf } from "@/lib/pdf";
import { getReport } from "@/lib/reports";

export async function GET() {
  return pdfDownload(async () => {
    const report = await getReport(await requireUser());
    return { name: `appointment-report-${report.clinicDate}.pdf`, bytes: await reportPdf(report) };
  });
}

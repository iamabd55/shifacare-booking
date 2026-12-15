import { getAppointmentPass, passViewer } from "@/lib/passes";
import { appointmentPassPdf, pdfDownload } from "@/lib/pdf";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return pdfDownload(async () => {
    const pass = await getAppointmentPass(await passViewer(), (await params).id);
    return {
      name: `appointment-${pass.reference}.pdf`,
      bytes: await appointmentPassPdf(pass, new URL(request.url).origin),
    };
  });
}

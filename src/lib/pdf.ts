import { PDFDocument, PageSizes, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { CLINIC_TZ, clinicDateLabel, fullDate } from "./clinic";
import { respond } from "./http";
import { appointmentReference, type Pass } from "./passes";
import type { AppointmentReport } from "./reports";
import type { Slot } from "./types";

const black = rgb(0.043, 0.051, 0.047);
const green = rgb(0.039, 0.49, 0.235);
const line = rgb(0.86, 0.86, 0.86);
const surface = rgb(0.96, 0.96, 0.96);

export async function pdfDownload(generate: () => Promise<{ name: string; bytes: Uint8Array }>) {
  try {
    const { name, bytes } = await generate();
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return respond(async () => { throw error; });
  }
}

function textWrapper(font: PDFFont) {
  const supported = new Set(font.getCharacterSet());
  return (value: string | number, width: number, size: number): string[] => {
    const text = [...String(value).normalize("NFC").replace(/\s+/g, " ").trim()]
      .map((character) => supported.has(character.codePointAt(0)!) ? character : "?").join("");
    const lines = [];
    let current = "";
    for (const word of text.split(" ")) {
      const joined = current ? current + " " + word : word;
      if (font.widthOfTextAtSize(joined, size) <= width) {
        current = joined;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      for (const character of word) {
        if (current && font.widthOfTextAtSize(current + character, size) > width) {
          lines.push(current);
          current = "";
        }
        current += character;
      }
    }
    lines.push(current);
    return lines;
  };
}

export async function appointmentPassPdf(pass: Pass, origin: string) {
  const doc = await PDFDocument.create();
  doc.setTitle("ShifaCare appointment pass");
  const page = doc.addPage(PageSizes.A6);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const wrap = textWrapper(font);
  const width = page.getWidth();
  const margin = 25;
  const draw = (text: string, y: number, size: number, color = black) => {
    const lines = wrap(text, width - margin * 2, size);
    for (const [index, value] of lines.slice(0, 2).entries()) {
      const clipped = index === 1 && lines.length > 2 ? value.slice(0, -3) + "..." : value;
      page.drawText(clipped, { x: margin, y: y - index * 15, size, font, color });
    }
  };

  draw("ShifaCare Family Clinic", 386, 11, green);
  draw("Appointment pass", 357, 23);
  draw(pass.reference, 335, 12, green);
  draw("Patient", 310, 10);
  draw(pass.patientName, 293, 14);
  draw("Doctor", 256, 10);
  draw(pass.appointment.doctorName, 239, 14);
  draw(fullDate(pass.appointment.date, pass.appointment.time), 201, 12);

  page.drawLine({
    start: { x: margin, y: 179 }, end: { x: width - margin, y: 179 },
    color: black, thickness: 0.6, dashArray: [3, 4],
  });
  const url = new URL(`/pass/${pass.token}`, origin).href;
  const image = await doc.embedPng(await QRCode.toBuffer(url, { margin: 4, width: 512, errorCorrectionLevel: "M" }));
  const size = 147;
  page.drawImage(image, { x: (width - size) / 2, y: 28, width: size, height: size });

  const instruction = "Show this code at reception";
  page.drawText(instruction, {
    x: (width - font.widthOfTextAtSize(instruction, 10)) / 2, y: 23, size: 10, font, color: green,
  });
  return doc.save();
}

type Column = [label: string, width: number];
type Row = (string | number)[];
const slotText = (slot: Slot | null) => slot ? `${slot.date} ${slot.time}` : "";
const changeLabel = { BOOKED: "Booked", RESCHEDULED: "Moved", CANCELLED: "Cancelled" };
const loggedAt = new Intl.DateTimeFormat("en-GB", {
  timeZone: CLINIC_TZ, dateStyle: "short", timeStyle: "short", hour12: false,
});

export async function reportPdf(report: AppointmentReport) {
  const doc = await PDFDocument.create();
  doc.setTitle("ShifaCare appointment report");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const wrap = textWrapper(font);
  const [width, height] = PageSizes.A4;
  const margin = 42;
  const bottom = 45;
  const contentWidth = width - margin * 2;
  const size = 10;
  const pad = 6;
  const leading = 13;
  let page: PDFPage;
  let y: number;

  function write(value: string, x: number, baseline: number, fontSize = size, weight = font, color = black) {
    page.drawText(value, { x, y: baseline, size: fontSize, font: weight, color });
  }

  function newPage() {
    page = doc.addPage(PageSizes.A4);
    y = height - margin;
    write("ShifaCare Family Clinic", margin, y, 11, bold, green);
    y -= 25;
    write("Appointment report", margin, y, 21);
    y -= 19;
    write(`Clinic date ${clinicDateLabel(report.clinicDate)}  |  ${report.scope === "reception" ? "Whole clinic" : "Your visits"}`, margin, y);
    y -= 29;
  }

  function table(title: string, columns: Column[], rows: Row[]) {
    const header = (continued = false) => {
      write(title + (continued ? " (continued)" : ""), margin, y, 13, bold);
      y -= 8;
      const headerWidth = columns.reduce((sum, [, columnWidth]) => sum + columnWidth, 0);
      page.drawRectangle({ x: margin, y: y - 22, width: headerWidth, height: 22, color: surface });
      let x = margin;
      for (const [label, columnWidth] of columns) {
        write(label, x + pad, y - 15, size, bold);
        x += columnWidth;
      }
      y -= 22;
    };
    if (!rows.length) {
      if (y < bottom + 24) newPage();
      write(title, margin, y, 13, bold);
      write("No entries.", margin, y - 20);
      y -= 43;
      return;
    }
    if (y < bottom + 30 + pad * 2 + leading) newPage();
    header();
    for (const row of rows) {
      const cells = row.map((value, index) => wrap(value, columns[index][1] - pad * 2, size));
      const length = Math.max(...cells.map((cell) => cell.length));
      for (let start = 0; start < length;) {
        if (y < bottom + pad * 2 + leading) {
          newPage();
          header(true);
        }
        const count = Math.min(length - start, Math.floor((y - bottom - pad * 2) / leading));
        let x = margin;
        for (const [index, values] of cells.entries()) {
          for (const [offset, value] of values.slice(start, start + count).entries()) {
            write(value, x + pad, y - pad - size - offset * leading);
          }
          x += columns[index][1];
        }
        y -= pad * 2 + count * leading;
        page.drawLine({ start: { x: margin, y }, end: { x, y }, color: line, thickness: 0.5 });
        start += count;
      }
    }
    y -= 19;
  }

  newPage();
  const { booked, cancelled, moved, byDoctor, byDay, slots } = report.figures;
  table("Visit totals", [["Booked", 90], ["Cancelled", 90], ["Moves", 90]], [[booked, cancelled, moved]]);
  table("Visits by doctor", [["Doctor", 236], ["Booked", 72], ["Cancelled", 78], ["Moves", 72]],
    byDoctor.map((row) => [row.doctorName, row.booked, row.cancelled, row.moved]));
  table("Visits by day", [["Clinic day", 136], ["Booked", 72], ["Cancelled", 78], ["Moves", 72]],
    byDay.map((row) => [row.date, row.booked, row.cancelled, row.moved]));
  table("Clinic slots over the next 8 clinic days", [["Clinic day", 136], ["Free", 72], ["Booked", 72]], [
    ["Total", slots.free, slots.booked], ...slots.days.map((day) => [day.date, day.free, day.booked]),
  ]);
  table("Visits", [["Reference", 76], ["Patient", 119], ["Doctor", 123], ["Date and time", 113], ["Status", 72]],
    report.visits.map((visit) => [
      appointmentReference(visit.id), visit.patientName, visit.doctorName, slotText(visit), changeLabel[visit.status],
    ]));
  table("Change history", [["Reference", 75], ["Change", 66], ["Previous slot", 92], ["New slot", 92], ["Changed by", 102], ["Recorded", 84]],
    report.visits.flatMap((visit) => visit.changes.map((change) => [
      appointmentReference(visit.id), changeLabel[change.action], slotText(change.old), slotText(change.new),
      change.by, loggedAt.format(new Date(change.at)),
    ])));

  const pages = doc.getPages();
  for (const [index, sheet] of pages.entries()) {
    const label = `Page ${index + 1} of ${pages.length}`;
    sheet.drawText(label, { x: margin + contentWidth - font.widthOfTextAtSize(label, 9), y: 24, size: 9, font });
  }
  return doc.save();
}

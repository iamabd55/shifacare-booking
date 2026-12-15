import { Baby, Smile, Stethoscope } from "lucide-react";
import type { DoctorId } from "@/lib/types";

const ICONS = { nadia: Stethoscope, kashif: Smile, amna: Baby };

/** Each doctor has one icon and one colour everywhere in the app. Colours are set in globals.css. */
export function DoctorIcon({ id, size = 20 }: { id: DoctorId; size?: number }) {
  const Icon = ICONS[id];
  return <span className={`doctor-icon ${id}`}><Icon size={size} aria-hidden /></span>;
}

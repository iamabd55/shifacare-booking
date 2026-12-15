import type { DoctorId } from "@/lib/types";

// One line drawing per speciality: a stethoscope, a tooth and a teddy bear. `accent` is drawn in green.
const DRAWINGS: Record<DoctorId, { lines: string[]; accent: string[] }> = {
  nadia: {
    lines: ["M14 8h-4v14a12 12 0 0 0 24 0V8h-4", "M22 34v8a11 11 0 0 0 22 0v-6"],
    accent: ["M44 24a6 6 0 1 0 0 12 6 6 0 1 0 0-12Z", "M44 29.500v1"],
  },
  kashif: {
    lines: ["M32 13c-4-3-8-5-12-4-7 1.500-9 8-8 15 1 6 3.500 8 4.500 14 1 7 1.500 17 5.500 17 5 0 3-16 10-16s5 16 10 16c4 0 4.500-10 5.500-17 1-6 3.500-8 4.500-14 1-7-1-13.500-8-15-4-1-8 1-12 4Z"],
    accent: ["M19 21c0-3 1.500-5 4.500-5.500", "M54 6v8", "M50 10h8"],
  },
  amna: {
    lines: ["M32 14c11 0 19 8 19 19s-8 18-19 18-19-7-19-18 8-19 19-19Z", "M17 22c-6-1-8-6-6-10s9-5 12 3", "M47 22c6-1 8-6 6-10s-9-5-12 3", "M25 29v1", "M39 29v1"],
    accent: ["M32 34c5 0 8 2.500 8 6s-3 6-8 6-8-2.500-8-6 3-6 8-6Z", "M30 38.500h4l-2 2.500Z"],
  },
};

export function DoctorIcon({ id, size = 24, stroke = 4 }: { id: DoctorId; size?: number; stroke?: number }) {
  const { lines, accent } = DRAWINGS[id];
  return (
    <svg className="doctor-drawing" width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {lines.map((d) => <path key={d} d={d} pathLength={1} />)}
      {accent.map((d) => <path key={d} d={d} pathLength={1} className="accent" />)}
    </svg>
  );
}

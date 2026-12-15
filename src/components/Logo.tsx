/** The ShifaCare mark: a heart with one heartbeat cut through it. Also the fallback for the 3D heart. */
export function HeartMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="currentColor" d="M24 43C10 33 4 25.5 4 16.8 4 10.2 9 5.5 14.8 5.5c3.8 0 7.2 2 9.2 5.4 2-3.4 5.400-5.400 9.200-5.400C39 5.500 44 10.200 44 16.800 44 25.500 38 33 24 43Z" />
      <path fill="none" stroke="#fff" strokeWidth="2.800" strokeLinejoin="round" strokeLinecap="round" d="M10 23h8l3.500-8 5.500 15 3.500-7H38" />
    </svg>
  );
}

export const Logo = ({ size = 26 }: { size?: number }) => <span className="brand"><HeartMark size={size} /> ShifaCare</span>;

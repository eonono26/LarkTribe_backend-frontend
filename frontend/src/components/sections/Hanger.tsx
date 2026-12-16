export default function Hanger({ className = "", wood = false }: { className?: string; wood?: boolean }) {
  return (
    <svg viewBox="0 0 60 30" className={className} aria-hidden="true" fill={wood ? "#c9a06f" : "none"} stroke={wood ? "#8a5a2b" : "#6f6252"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M30 13c0-4 6-4 6-8a6 6 0 0 0-12 0" fill="none" />
      <path d="M30 13 4 27h52z" />
    </svg>
  );
}

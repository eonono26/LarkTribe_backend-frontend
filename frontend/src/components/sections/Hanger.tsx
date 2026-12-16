export default function Hanger({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 30" className={className} aria-hidden="true" fill="none" stroke="#6f6252" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M30 13c0-4 6-4 6-8a6 6 0 0 0-12 0" />
      <path d="M30 13 4 27h52z" />
    </svg>
  );
}

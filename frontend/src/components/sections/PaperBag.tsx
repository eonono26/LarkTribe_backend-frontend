import { forwardRef } from "react";

const PaperBag = forwardRef<HTMLDivElement, { shown: boolean; className?: string }>(function PaperBag({ shown, className = "" }, ref) {
  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none absolute z-30 transition-[opacity,transform] duration-500 ease-out ${shown ? "scale-100 opacity-100" : "scale-90 opacity-0"} ${className}`}>
      <svg viewBox="0 0 120 44" className="mx-auto -mb-1 h-9 w-20 sm:h-11 sm:w-24" fill="none" stroke="#8c1d2c" strokeWidth="3" strokeLinecap="round"><path d="M32 44V20c0-16 56-16 56 0v24" /></svg>
      <div className="grid aspect-[4/5] w-28 place-items-center bg-white shadow-[0_22px_44px_rgba(0,0,0,.2)] sm:w-40">
        <span className="font-sans text-lg font-black uppercase tracking-[-.04em] text-[#1d1b18] sm:text-2xl">LarkTribe</span>
      </div>
    </div>
  );
});
export default PaperBag;

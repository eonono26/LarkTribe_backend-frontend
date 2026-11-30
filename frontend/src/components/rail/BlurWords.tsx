"use client";

import { useEffect, useRef, useState } from "react";

/** Headline whose words blur-in one by one when scrolled into view ("Turn it around"). */
export default function BlurWords({ text, as: Tag = "h2", className = "" }: { text: string; as?: "h1" | "h2" | "h3"; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} className={`blurwords ${on ? "on" : ""} ${className}`} aria-label={text}>
      {text.split(" ").map((w, i) => <span key={i} aria-hidden style={{ transitionDelay: `${i * 70}ms` }}>{w}&nbsp;</span>)}
    </Tag>
  );
}

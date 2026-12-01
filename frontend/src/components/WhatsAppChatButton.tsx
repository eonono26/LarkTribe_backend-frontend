"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { features } from "@/lib/features-api";

export default function WhatsAppChatButton() {
  const [number, setNumber] = useState("");
  useEffect(() => {
    features.publicConfig().then((config) => setNumber((config.whatsapp_number || "").replace(/\D/g, ""))).catch(() => {});
  }, []);
  if (!number) return null;
  const href = `https://wa.me/${number}?text=${encodeURIComponent("Hello LarkTribe, I need shopping assistance.")}`;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with LarkTribe on WhatsApp"
      className="fixed bottom-20 sm:bottom-24 right-20 sm:right-5 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-[#1f9d58] text-white shadow-lg transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
      <MessageCircle size={21} strokeWidth={1.8} />
    </a>
  );
}

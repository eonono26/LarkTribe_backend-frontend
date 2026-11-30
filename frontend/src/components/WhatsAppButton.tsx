"use client";

// Backwards-compatible entry point; the live number is read from backend public
// configuration so an unset number never falls back to a fake contact.
export { default } from "@/components/WhatsAppChatButton";

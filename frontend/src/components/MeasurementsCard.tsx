"use client";

import { useEffect, useState } from "react";
import { Ruler } from "lucide-react";
import { api, apiErrorMessage } from "@/lib/api";
import type { BodyProfile } from "@/lib/types";

const FIELDS: { key: keyof Omit<BodyProfile, "usual_size">; label: string }[] = [
  { key: "height_cm", label: "Height" },
  { key: "chest_cm", label: "Chest" },
  { key: "waist_cm", label: "Waist" },
  { key: "hips_cm", label: "Hips" },
];

/** Customer-entered measurements, stored on the backend (cm). */
export default function MeasurementsCard() {
  const [p, setP] = useState<BodyProfile | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const [err, setErr] = useState("");

  useEffect(() => { api.bodyProfile().then(setP).catch(() => setP(null)); }, []);
  if (!p) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy"); setErr("");
    try { setP(await api.saveBodyProfile(p!)); setState("saved"); }
    catch (ex) { setErr(apiErrorMessage(ex, "Couldn't save measurements.")); setState("error"); }
  }

  return (
    <section className="border hair p-5 sm:p-8 mb-10" aria-label="Measurements">
      <h2 className="t-title !text-[1.5rem] flex items-center gap-3 mb-6"><Ruler size={20} strokeWidth={1.25} /> Measurements</h2>
      <form onSubmit={save} className="grid grid-cols-2 sm:grid-cols-5 gap-4 items-end">
        {FIELDS.map(({ key, label }) => (
          <label key={key} className="block">
            <span className="t-label-sm text-[var(--color-stone)]">{label} (cm)</span>
            <input inputMode="numeric" value={p[key] ?? ""} onChange={(e) => setP({ ...p, [key]: e.target.value === "" ? null : Number(e.target.value.replace(/\D/g, "")) })}
              className="mt-2 w-full border-b hair bg-transparent py-2 outline-none focus:border-[var(--color-ink)] t-body" />
          </label>
        ))}
        <label className="block">
          <span className="t-label-sm text-[var(--color-stone)]">Usual size</span>
          <input value={p.usual_size} maxLength={10} onChange={(e) => setP({ ...p, usual_size: e.target.value.toUpperCase() })}
            className="mt-2 w-full border-b hair bg-transparent py-2 outline-none focus:border-[var(--color-ink)] t-body" />
        </label>
        <button type="submit" disabled={state === "busy"} className="hb hb-primary col-span-2 sm:col-span-5 sm:w-fit">Save measurements</button>
      </form>
      {state === "saved" && <p role="status" className="t-small text-[var(--color-stone)] mt-3">Saved.</p>}
      {state === "error" && <p role="alert" className="t-small mt-3">{err}</p>}
    </section>
  );
}

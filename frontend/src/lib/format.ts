/** "ASYMMETRIC DRAPED GOWN" / "asymmetric draped gown" -> "Asymmetric draped gown". */
export function sentenceCase(input: string | null | undefined): string {
  const s = (input || "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  const lower = s.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

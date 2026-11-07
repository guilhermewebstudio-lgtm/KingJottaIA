/** Aceita "2026-11-06T10:00:00.000Z" (ISO) ou "2026-11-06 10:00:00" (SQLite, UTC). */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const iso = value.includes("T") ? value : value.replace(" ", "T") + "Z";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short" });
}

// Formatting helpers for UK English display.
import { FREQUENCIES, type Frequency } from "@/lib/types";

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export const fmtDays = (n: number) => (n === 0 ? "today" : plural(n, "day"));

export const fmtHours = (n: number) => `${Math.round(n).toLocaleString("en-GB")} hrs`;

export const fmtGbp = (n: number) => `£${Math.round(n).toLocaleString("en-GB")}`;

export const fmtNumber = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-GB") : n.toFixed(1));

export const frequencyLabel = (f: Frequency | null) => (f ? FREQUENCIES[f].label : "—");

export function fmtMinutes(m: number | null) {
  if (m == null) return "—";
  if (m >= 120 && m % 60 === 0) return plural(m / 60, "hour");
  if (m >= 90) return `${fmtNumber(m / 60)} hours`;
  return plural(m, "minute");
}

import { TIME_ZONE } from "./domain";

const NBSP = " ";

/**
 * Rand amounts the South African way: R1 250 000 (spaces between thousands).
 * Cents are shown only when there are any: R1 250 000,50.
 */
export function formatRand(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") return "";
  const value = Number(amount);
  if (!Number.isFinite(value)) return "";
  const negative = value < 0;
  const [whole, cents] = Math.abs(value).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${negative ? "-" : ""}R${grouped}${cents === "00" ? "" : `,${cents}`}`;
}

/** Dates as 16 Dec 2026, in South African time. */
export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value.length === 10 ? `${value}T12:00:00Z` : value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-ZA", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")} ${get("month").replace(".", "")} ${get("year")}`;
}

/** Date and time as 16 Dec 2026, 14:30 in South African time. */
export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const time = new Intl.DateTimeFormat("en-ZA", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatDate(date)}, ${time}`;
}

/** Square metres: 1 250 m². */
export function formatArea(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const rounded = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
  return `${rounded.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)}${NBSP}m²`;
}

/**
 * Turns any way of writing a South African number into +27XXXXXXXXX, for
 * storing, duplicate checks and wa.me links. Returns null if it isn't one.
 */
export function normalisePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `27${digits.slice(1)}`;
  if (!/^27\d{9}$/.test(digits)) return null;
  return `+${digits}`;
}

/** Phone numbers for display: 082 123 4567 (local) or +27 82 123 4567 (international). */
export function formatPhone(input: string | null | undefined, style: "local" | "international" = "local"): string {
  const normalised = normalisePhone(input);
  if (!normalised) return input ?? "";
  const n = normalised.slice(3); // nine digits after +27
  return style === "local"
    ? `0${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}`
    : `+27 ${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}`;
}

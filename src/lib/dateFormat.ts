/**
 * Formats a date/time value as "DD/MM/YY | HH:MM AM/PM".
 */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);

  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yy = String(dt.getFullYear()).slice(-2);

  let hours = dt.getHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const hh = String(hours).padStart(2, "0");
  const min = String(dt.getMinutes()).padStart(2, "0");

  return `${dd}/${mm}/${yy} | ${hh}:${min} ${ampm}`;
}

/**
 * Formats a date-only value (YYYY-MM-DD or Date) as "DD/MM/YY".
 */
export function formatDateOnly(value: string | Date | null | undefined): string {
  if (!value) return "TBD";
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);

  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yy = String(dt.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

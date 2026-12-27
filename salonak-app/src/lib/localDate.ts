/**
 * Calendar day (YYYY-MM-DD) in the computer's local time.
 * toISOString() gives the UTC day, which in Egypt is the previous day
 * for anything between midnight and 2–3 AM.
 */
export function toLocalDateString(value: Date | string | number = new Date()): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError("Invalid date");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

import { moneyWhole, todayInZone } from "./format";

/** Smallest amount a single expense can have: ₱20. */
export const MIN_AMOUNT = 20;

/** Largest amount a single expense can have: one billion. */
export const MAX_AMOUNT = 1_000_000_000;

/** True for a real calendar date written as YYYY-MM-DD (rejects 2026-02-31, "abc", etc.). */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Error message for a bad expense date, or null when it's fine. */
export function checkDate(value: string): string | null {
  if (!isRealDate(value)) return "Enter a valid date.";
  // ISO dates compare correctly as strings. "Today" is in the app's time zone.
  if (value > todayInZone().iso) {
    return "The date can't be in the future. Pick today or an earlier date.";
  }
  return null;
}

export type AmountResult =
  | { ok: true; value: number }
  | { ok: false; error: string };


export function parseAmount(raw: string): AmountResult {
  const s = raw.trim();

  if (!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(s)) {
    return {
      ok: false,
      error: "Enter a valid amount, with up to 2 decimal places.",
    };
  }

  const value = Number(s);

  if (value < MIN_AMOUNT) {
    return {
      ok: false,
      error: `The amount must be at least ${moneyWhole(MIN_AMOUNT)}.`,
    };
  }
  if (value > MAX_AMOUNT) {
    return {
      ok: false,
      error: `The amount can't be more than ${moneyWhole(MAX_AMOUNT)}.`,
    };
  }

  return { ok: true, value };
}

/** Longest description an expense can have. */
export const MAX_DESCRIPTION = 200;

/** Turns line breaks and runs of spaces into single spaces, so a description is always one line. */
export function cleanDescription(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

// Error message for a bad description, or null when it's fine. Pass the cleaned text. 
export function checkDescription(clean: string): string | null {
  if (!clean) return "Enter a description.";
  if (clean.length > MAX_DESCRIPTION) {
    return `The description can't be longer than ${MAX_DESCRIPTION} characters.`;
  }
  return null;
}

// Error message for the date filter "From" can't be later than "To"; the same day for both is allowed.

export function checkRange(start?: string, end?: string): string | null {
  if ((start && !isRealDate(start)) || (end && !isRealDate(end))) {
    return "Enter valid dates.";
  }
  if (start && end && start > end) {
    return "The “From” date can't be later than the “To” date.";
  }
  return null;
}

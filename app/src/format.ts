const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 1250 → "$12.50" */
export const money = (cents: number) => usd.format(cents / 100);

/** ISO time → "14:32" */
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

/** ISO time or Date → "Dec 7" */
export const shortDate = (date: string | Date) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** → "December 2026" */
export const monthLabel = (year: number, month: number) =>
  new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** "2026-12-07" → "Mon" */
export const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });

/** The phone's time zone, so "today" on the server means the technician's today. */
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const BRAND_NAMES = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', discover: 'Discover' };

/** Digits → "4242 4242 4242 4242" (Amex: "3782 822463 10005"). */
export function formatCardNumber(digits: string, amex: boolean) {
  const groups = amex ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const parts: string[] = [];
  let start = 0;
  for (const size of groups) {
    if (start >= digits.length) break;
    parts.push(digits.slice(start, start + size));
    start += size;
  }
  return parts.join(' ');
}

/** Typed digits → "MM/YY": the slash appears after the month. */
export const formatExpiry = (digits: string) =>
  digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}` : digits;

/** Keeps only digits, up to `max` of them. */
export const onlyDigits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);

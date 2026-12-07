const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 1250 → "$12.50" */
export const money = (cents: number) => usd.format(cents / 100);

/** ISO time → "14:32" */
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

/** ISO time → "Dec 7" */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** "2026-12-07" → "Mon" */
export const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });

/** The phone's time zone, so "today" on the server means the technician's today. */
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const BRAND_NAMES = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', discover: 'Discover' };

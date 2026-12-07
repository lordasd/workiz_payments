import { randomUUID } from 'node:crypto';
import { cardBrand, type CardBrand, type CreatePayment, METHODS, STATUSES } from '../validation.js';

export type Method = (typeof METHODS)[number];
export type Status = (typeof STATUSES)[number];

/** What we store and return. Never holds a full card number, CVV or full account number. */
export interface Payment {
  id: string;
  amountCents: number;
  customerName: string;
  method: Method;
  status: Status;
  createdAt: string; // ISO 8601
  card?: { brand: CardBrand; last4: string; expiry: string; holderName: string };
  check?: { routingNumber: string; accountLast4: string; checkNumber: string };
}

/**
 * Simulated processor: cards are approved, except test numbers ending in 0002, which are
 * declined. Checks stay pending until they clear.
 */
export function toPayment(input: CreatePayment, now = new Date()): Payment {
  const base = {
    id: randomUUID(),
    amountCents: input.amountCents,
    customerName: input.customerName,
    createdAt: now.toISOString(),
  };
  if (input.method === 'check') {
    const { routingNumber, accountNumber, checkNumber } = input.check;
    return {
      ...base,
      method: 'check',
      status: 'pending',
      check: { routingNumber, accountLast4: accountNumber.slice(-4), checkNumber },
    };
  }
  const { number, expiry, holderName } = input.card;
  return {
    ...base,
    method: 'card',
    status: number.endsWith('0002') ? 'declined' : 'approved',
    card: { brand: cardBrand(number)!, last4: number.slice(-4), expiry, holderName },
  };
}

export function totals(payments: Payment[]) {
  // One { count, amountCents } per status, all starting at zero.
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, { count: 0, amountCents: 0 }])) as Record<
    Status,
    { count: number; amountCents: number }
  >;
  for (const p of payments) {
    byStatus[p.status].count++;
    byStatus[p.status].amountCents += p.amountCents;
  }
  return {
    count: payments.length,
    amountCents: payments.reduce((sum, p) => sum + p.amountCents, 0),
    byStatus,
  };
}

/** "YYYY-MM-DD" of a moment in the given time zone. */
export function dayKey(time: number, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short' }).format(time);
}

/**
 * Home screen statistics over the last 7 days (in the technician's time zone).
 * "Collected" means not declined: approved cards plus pending checks.
 */
export function stats(recent: Payment[], latest: Payment[], tz: string, now = Date.now()) {
  // Step back by calendar days from today's local date: subtracting 24h blocks would skip or repeat
  // a day around daylight-saving changes, when a local day is 23 or 25 hours long.
  const [year, month, day] = dayKey(now, tz).split('-').map(Number);
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(year, month - 1, day - 6 + i)).toISOString().slice(0, 10),
  );
  const inWeek = recent.filter((p) => days.includes(dayKey(Date.parse(p.createdAt), tz)));
  const collected = inWeek.filter((p) => p.status !== 'declined');
  const sum = (list: Payment[]) => list.reduce((s, p) => s + p.amountCents, 0);
  const today = collected.filter((p) => dayKey(Date.parse(p.createdAt), tz) === days[6]);

  return {
    today: { count: today.length, amountCents: sum(today) },
    week: { count: collected.length, amountCents: sum(collected) },
    last7Days: days.map((date) => ({
      date,
      amountCents: sum(collected.filter((p) => dayKey(Date.parse(p.createdAt), tz) === date)),
    })),
    byMethod: {
      card: sum(collected.filter((p) => p.method === 'card')),
      check: sum(collected.filter((p) => p.method === 'check')),
    },
    successRate: inWeek.length ? collected.length / inWeek.length : null,
    avgTicketCents: collected.length ? Math.round(sum(collected) / collected.length) : 0,
    latest,
  };
}

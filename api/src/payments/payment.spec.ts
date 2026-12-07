import { type Payment, stats, toPayment, totals } from './payment.js';

const card = { number: '4242424242424242', expiry: '12/30', cvv: '123', holderName: 'Jane Smith' };

describe('toPayment', () => {
  it('approves a card and keeps only brand, last 4 and expiry', () => {
    const p = toPayment({ amountCents: 1000, customerName: 'Jane', method: 'card', card });
    expect(p.status).toBe('approved');
    expect(p.card).toEqual({ brand: 'visa', last4: '4242', expiry: '12/30', holderName: 'Jane Smith' });
    expect(JSON.stringify(p)).not.toContain('4242424242424242');
    expect(JSON.stringify(p)).not.toContain('"123"');
  });

  it('declines the test card ending in 0002', () => {
    const p = toPayment({ amountCents: 1000, customerName: 'Jane', method: 'card', card: { ...card, number: '4000000000000002' } });
    expect(p.status).toBe('declined');
  });

  it('keeps checks pending and masks the account number', () => {
    const check = { routingNumber: '021000021', accountNumber: '123456789', checkNumber: '1042' };
    const p = toPayment({ amountCents: 1000, customerName: 'Jane', method: 'check', check });
    expect(p.status).toBe('pending');
    expect(p.check).toEqual({ routingNumber: '021000021', accountLast4: '6789', checkNumber: '1042' });
  });
});

const make = (amountCents: number, status: Payment['status'], createdAt: string, method: Payment['method'] = 'card'): Payment => ({
  id: createdAt + amountCents,
  amountCents,
  customerName: 'Jane',
  method,
  status,
  createdAt,
});

describe('totals', () => {
  it('sums all payments and groups them by status', () => {
    const t = totals([
      make(1000, 'approved', '2026-12-07T10:00:00Z'),
      make(500, 'declined', '2026-12-07T10:00:00Z'),
      make(250, 'approved', '2026-12-07T10:00:00Z'),
    ]);
    expect(t.count).toBe(3);
    expect(t.amountCents).toBe(1750);
    expect(t.byStatus.approved).toEqual({ count: 2, amountCents: 1250 });
    expect(t.byStatus.declined).toEqual({ count: 1, amountCents: 500 });
    expect(t.byStatus.pending).toEqual({ count: 0, amountCents: 0 });
  });
});

describe('stats', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');

  it('counts today in the given time zone and excludes declined payments', () => {
    const recent = [
      make(1000, 'approved', '2026-12-07T09:00:00Z'),
      make(2000, 'pending', '2026-12-07T09:30:00Z', 'check'),
      make(9999, 'declined', '2026-12-07T10:00:00Z'),
      make(500, 'approved', '2026-12-06T09:00:00Z'),
      make(700, 'approved', '2026-11-20T09:00:00Z'), // older than 7 days
    ];
    const s = stats(recent, [], 'UTC', now);
    expect(s.today).toEqual({ count: 2, amountCents: 3000 });
    expect(s.week).toEqual({ count: 3, amountCents: 3500 });
    expect(s.last7Days).toHaveLength(7);
    expect(s.last7Days.at(-1)).toEqual({ date: '2026-12-07', amountCents: 3000 });
    expect(s.last7Days.at(-2)).toEqual({ date: '2026-12-06', amountCents: 500 });
    expect(s.byMethod).toEqual({ card: 1500, check: 2000 });
    expect(s.successRate).toBe(3 / 4);
    expect(s.avgTicketCents).toBe(Math.round(3500 / 3));
  });

  it('uses the technician time zone for day boundaries', () => {
    // 23:30 UTC on Dec 6 is already Dec 7 in Jerusalem (UTC+2).
    const s = stats([make(1000, 'approved', '2026-12-06T23:30:00Z')], [], 'Asia/Jerusalem', now);
    expect(s.today.amountCents).toBe(1000);
  });

  it.each([
    // 00:30 on Mar 9 in New York: Mar 8 was a 23-hour day (clocks went forward).
    ['spring forward', '2026-03-09T04:30:00Z', '2026-03-03', '2026-03-09'],
    // 23:30 on Nov 1 in New York: Nov 1 was a 25-hour day (clocks went back).
    ['fall back', '2026-11-02T04:30:00Z', '2026-10-26', '2026-11-01'],
  ])('lists 7 consecutive days across a daylight-saving change (%s)', (_, at, first, last) => {
    const dates = stats([], [], 'America/New_York', Date.parse(at)).last7Days.map((d) => d.date);
    expect(dates[0]).toBe(first);
    expect(dates[6]).toBe(last);
    expect(new Set(dates).size).toBe(7);
  });

  it('handles no payments', () => {
    const s = stats([], [], 'UTC', now);
    expect(s.successRate).toBeNull();
    expect(s.avgTicketCents).toBe(0);
  });
});

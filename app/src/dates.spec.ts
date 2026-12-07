// A US time zone, so the daylight saving tests are real (set before any date is created).
process.env.TZ = 'America/New_York';

import { describe, expect, it } from 'vitest';
import { addDays, monthGrid, presetRange, rangeQuery, sameDay } from './dates';

const HOUR = 60 * 60 * 1000;
const now = new Date(2026, 11, 7, 15, 30); // Mon Dec 7 2026, 15:30

describe('presetRange', () => {
  it('today is just today', () => {
    const r = presetRange('today', now);
    expect(r.start).toEqual(new Date(2026, 11, 7));
    expect(r.end).toEqual(new Date(2026, 11, 7));
  });

  it('last 7 and last 30 days include today', () => {
    expect(presetRange('last7', now).start).toEqual(new Date(2026, 11, 1));
    expect(presetRange('last30', now).start).toEqual(new Date(2026, 10, 8));
  });

  it('this month starts on the 1st', () => {
    expect(presetRange('thisMonth', now)).toEqual({ start: new Date(2026, 11, 1), end: new Date(2026, 11, 7) });
  });
});

describe('rangeQuery', () => {
  it('covers whole days, both ends included', () => {
    const { from, to } = rangeQuery(presetRange('today', now));
    expect(from).toBe(new Date(2026, 11, 7).getTime());
    expect(to).toBe(new Date(2026, 11, 7, 23, 59, 59, 999).getTime());
  });

  it('a day is 23 hours when clocks go forward (Mar 8 2026)', () => {
    const day = new Date(2026, 2, 8);
    const { from, to } = rangeQuery({ start: day, end: day });
    expect(to - from + 1).toBe(23 * HOUR);
  });

  it('a day is 25 hours when clocks go back (Nov 1 2026)', () => {
    const day = new Date(2026, 10, 1);
    const { from, to } = rangeQuery({ start: day, end: day });
    expect(to - from + 1).toBe(25 * HOUR);
  });
});

describe('addDays', () => {
  it('stays at midnight across a daylight saving change', () => {
    const next = addDays(new Date(2026, 2, 7), 2);
    expect(next).toEqual(new Date(2026, 2, 9));
    expect(next.getHours()).toBe(0);
  });

  it('crosses months and years', () => {
    expect(addDays(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
  });
});

describe('sameDay', () => {
  it('ignores the time of day', () => {
    expect(sameDay(now, new Date(2026, 11, 7))).toBe(true);
    expect(sameDay(now, new Date(2026, 11, 8))).toBe(false);
  });
});

describe('monthGrid', () => {
  it('pads the first week to the right weekday (Dec 2026 starts on a Tuesday)', () => {
    const weeks = monthGrid(2026, 11);
    expect(weeks).toHaveLength(5);
    expect(weeks[0].slice(0, 3)).toEqual([null, null, new Date(2026, 11, 1)]);
    expect(weeks[4].filter(Boolean)).toEqual([27, 28, 29, 30, 31].map((d) => new Date(2026, 11, d))); // Sun-Thu
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('needs no padding when the month fits exactly (Feb 2026)', () => {
    const weeks = monthGrid(2026, 1);
    expect(weeks).toHaveLength(4);
    expect(weeks.flat().every(Boolean)).toBe(true);
  });
});

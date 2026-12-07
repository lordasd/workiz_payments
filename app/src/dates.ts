// Calendar days in the phone's local time. A day is a Date at local midnight. New dates are built from
// year/month/day (never by adding 24h), so a daylight saving change can't skip or repeat a day.

/** A range of whole days; both ends are included. */
export interface Range {
  start: Date;
  end: Date;
}

export type Preset = 'today' | 'last7' | 'last30' | 'thisMonth';
export const PRESETS: Preset[] = ['today', 'last7', 'last30', 'thisMonth'];

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

export const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();

export function presetRange(preset: Preset, now = new Date()): Range {
  const today = startOfDay(now);
  switch (preset) {
    case 'today':
      return { start: today, end: today };
    case 'last7':
      return { start: addDays(today, -6), end: today };
    case 'last30':
      return { start: addDays(today, -29), end: today };
    case 'thisMonth':
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: today };
  }
}

/** The server's from/to (inclusive, epoch ms): from the first moment of the first day to the last of the last. */
export const rangeQuery = (range: Range) => ({
  from: range.start.getTime(),
  to: addDays(range.end, 1).getTime() - 1,
});

/** A month's weeks for the calendar, Sunday first. Empty cells before the 1st and after the last day are null. */
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array(new Date(year, month, 1).getDay()).fill(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(new Date(year, month, day));
  while (cells.length % 7) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

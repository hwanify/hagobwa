import { describe, expect, it } from 'vitest';

import { addDays, dayKey, startOfDay, startOfWeek, WEEKDAY_LABELS } from '../dates';
import { minutesOf } from '../format';
import { capFor } from '../timebank';

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min, 0, 0).getTime();

describe('dates', () => {
  it('day keys are local calendar days, zero-padded', () => {
    expect(dayKey(at(2027, 1, 2, 0, 0))).toBe('2027-01-02');
    expect(dayKey(at(2027, 1, 2, 23, 59))).toBe('2027-01-02');
    expect(dayKey(at(2026, 11, 14, 12))).toBe('2026-11-14');
  });

  it('a day starts at local midnight', () => {
    expect(startOfDay(at(2027, 1, 2, 23, 59))).toBe(at(2027, 1, 2));
    expect(startOfDay(at(2027, 1, 2))).toBe(at(2027, 1, 2));
  });

  it('adding days crosses months and years, keeping the time of day', () => {
    expect(addDays(at(2026, 12, 31, 8, 30), 1)).toBe(at(2027, 1, 1, 8, 30));
    expect(addDays(at(2027, 1, 1), -1)).toBe(at(2026, 12, 31));
    expect(addDays(at(2027, 2, 28), 1)).toBe(at(2027, 3, 1)); // 2027 is not a leap year
    expect(addDays(at(2028, 2, 28), 1)).toBe(at(2028, 2, 29)); // 2028 is
    expect(addDays(at(2027, 1, 2, 12), 0)).toBe(at(2027, 1, 2, 12));
  });

  it('weeks start on Monday', () => {
    // Saturday 2 Jan 2027 belongs to the week of Monday 28 Dec 2026.
    expect(startOfWeek(at(2027, 1, 2, 15))).toBe(at(2026, 12, 28));
    // Sunday is the last day of that week, not the first of the next.
    expect(startOfWeek(at(2027, 1, 3, 23, 59))).toBe(at(2026, 12, 28));
    // Monday starts its own week, from the first minute.
    expect(startOfWeek(at(2027, 1, 4))).toBe(at(2027, 1, 4));
    expect(startOfWeek(at(2027, 1, 4, 0, 1))).toBe(at(2027, 1, 4));
    expect(WEEKDAY_LABELS).toEqual(['월', '화', '수', '목', '금', '토', '일']);
    // The label for a day is its distance from the week's Monday.
    const sat = at(2027, 1, 2);
    expect(WEEKDAY_LABELS[Math.round((startOfDay(sat) - startOfWeek(sat)) / 86400e3)]).toBe('토');
  });
});

describe('small helpers the screens rely on', () => {
  it('whole minutes, never negative', () => {
    expect(minutesOf(0)).toBe(0);
    expect(minutesOf(59)).toBe(0);
    expect(minutesOf(60)).toBe(1);
    expect(minutesOf(1380)).toBe(23);
    expect(minutesOf(-30)).toBe(0);
  });

  it('the most that can be charged is the chosen hours, at least one', () => {
    expect(capFor(2)).toBe(7200);
    expect(capFor(4)).toBe(14400);
    expect(capFor(0)).toBe(3600);
  });
});

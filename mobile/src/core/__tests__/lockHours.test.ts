import { describe, expect, it } from 'vitest';

import { clockLabel, countsFrom, currentPeriod, hoursLabel, inLockTime, loosens, overnight, stepTime, type LockHours } from '../lockHours';

const at = (h: number, m = 0, day = 10) => new Date(2027, 0, day, h, m, 0, 0).getTime();
const NIGHT: LockHours = { on: true, start: 22 * 60, end: 7 * 60 };
const WORK: LockHours = { on: true, start: 9 * 60, end: 18 * 60 };
const OFF: LockHours = { on: false, start: 22 * 60, end: 7 * 60 };

describe('lock hours', () => {
  it('off means locked around the clock', () => {
    expect(inLockTime(OFF, at(3))).toBe(true);
    expect(inLockTime(OFF, at(15))).toBe(true);
    expect(currentPeriod(OFF, at(15))).toBeNull();
  });

  it('a night period holds across midnight', () => {
    expect(overnight(NIGHT)).toBe(true);
    expect(inLockTime(NIGHT, at(21, 59))).toBe(false);
    expect(inLockTime(NIGHT, at(22))).toBe(true);
    expect(inLockTime(NIGHT, at(23, 59))).toBe(true);
    expect(inLockTime(NIGHT, at(0))).toBe(true);
    expect(inLockTime(NIGHT, at(6, 59))).toBe(true);
    expect(inLockTime(NIGHT, at(7))).toBe(false);
    expect(inLockTime(NIGHT, at(15))).toBe(false);
  });

  it('a day period', () => {
    expect(overnight(WORK)).toBe(false);
    expect(inLockTime(WORK, at(8, 59))).toBe(false);
    expect(inLockTime(WORK, at(9))).toBe(true);
    expect(inLockTime(WORK, at(17, 59))).toBe(true);
    expect(inLockTime(WORK, at(18))).toBe(false);
  });

  it('the period in force, or the next one', () => {
    // Afternoon: tonight's period is next.
    expect(currentPeriod(NIGHT, at(15))).toEqual({ start: at(22), end: at(7, 0, 11), inside: false });
    // Late evening and after midnight: the same period, already started.
    expect(currentPeriod(NIGHT, at(23))).toEqual({ start: at(22), end: at(7, 0, 11), inside: true });
    expect(currentPeriod(NIGHT, at(2, 0, 11))).toEqual({ start: at(22), end: at(7, 0, 11), inside: true });
    // Right at the end it is over: the next one is tonight.
    expect(currentPeriod(NIGHT, at(7, 0, 11))).toEqual({ start: at(22, 0, 11), end: at(7, 0, 12), inside: false });
    expect(currentPeriod(WORK, at(12))).toEqual({ start: at(9), end: at(18), inside: true });
    expect(currentPeriod(WORK, at(20))).toEqual({ start: at(9, 0, 11), end: at(18, 0, 11), inside: false });
  });

  it('use counts from the next start, or from now', () => {
    expect(countsFrom(NIGHT, at(15))).toBe(at(22));
    expect(countsFrom(NIGHT, at(23))).toBe(at(23));
    expect(countsFrom(OFF, at(15))).toBe(at(15));
  });

  it('a period that ends at midnight', () => {
    const toMidnight: LockHours = { on: true, start: 20 * 60, end: 0 };
    expect(overnight(toMidnight)).toBe(true);
    expect(inLockTime(toMidnight, at(23, 59))).toBe(true);
    expect(inLockTime(toMidnight, at(0, 0, 11))).toBe(false);
    expect(currentPeriod(toMidnight, at(21))).toEqual({ start: at(20), end: at(0, 0, 11), inside: true });
  });

  it('loosening: any time that was locked and no longer is', () => {
    expect(loosens(OFF, NIGHT)).toBe(true); // always -> nights only
    expect(loosens(NIGHT, OFF)).toBe(false); // nights only -> always
    expect(loosens(NIGHT, NIGHT)).toBe(false);
    expect(loosens(NIGHT, { ...NIGHT, start: 21 * 60 })).toBe(false); // starts earlier
    expect(loosens(NIGHT, { ...NIGHT, end: 8 * 60 })).toBe(false); // ends later
    expect(loosens(NIGHT, { ...NIGHT, start: 23 * 60 })).toBe(true); // starts later
    expect(loosens(NIGHT, { ...NIGHT, end: 6 * 60 + 30 })).toBe(true); // ends earlier
    expect(loosens(NIGHT, WORK)).toBe(true); // moved
  });

  it('steps wrap around midnight', () => {
    expect(stepTime(23 * 60 + 30, 1)).toBe(0);
    expect(stepTime(0, -1)).toBe(23 * 60 + 30);
    expect(stepTime(7 * 60, 1)).toBe(7 * 60 + 30);
  });

  it('labels', () => {
    expect(clockLabel(7 * 60)).toBe('오전 7시');
    expect(clockLabel(22 * 60 + 30)).toBe('오후 10시 30분');
    expect(clockLabel(0)).toBe('자정');
    expect(clockLabel(30)).toBe('오전 12시 30분');
    expect(clockLabel(12 * 60)).toBe('낮 12시');
    expect(clockLabel(12 * 60 + 30)).toBe('오후 12시 30분');
    expect(hoursLabel(OFF)).toBe('항상');
    expect(hoursLabel(NIGHT)).toBe('오후 10시 ~ 오전 7시');
  });
});

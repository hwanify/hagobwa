/**
 * Lock hours: the picked apps lock only during one period a day (say 22:00 to 07:00).
 * Outside it they stay open and no charged time is used. Off = locked around the clock,
 * which is how the app works without this setting.
 */
export interface LockHours {
  on: boolean;
  /** Minutes from midnight, in STEP_MIN steps. start !== end; end <= start runs past midnight. */
  start: number;
  end: number;
}

export const STEP_MIN = 30;
const DAY_MIN = 24 * 60;

export const DEFAULT_LOCK_HOURS: LockHours = { on: false, start: 22 * 60, end: 7 * 60 };

/** True when the period runs past midnight (22:00 to 07:00, or to midnight itself). */
export function overnight(h: LockHours): boolean {
  return h.end <= h.start;
}

function covers(h: LockHours, minute: number): boolean {
  if (!h.on) return true;
  return overnight(h) ? minute >= h.start || minute < h.end : minute >= h.start && minute < h.end;
}

/** Is the lock in force at `now`? Always true when lock hours are off. */
export function inLockTime(h: LockHours, now: number): boolean {
  const d = new Date(now);
  return covers(h, d.getHours() * 60 + d.getMinutes());
}

/** The next time the clock shows `minute` (minutes from midnight), strictly after `now`. */
function nextClock(now: number, minute: number): number {
  const d = new Date(now);
  d.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/**
 * The period that matters now: the one in force, or else the next one. `start` is in the past
 * while the lock is in force. Null when lock hours are off.
 */
export function currentPeriod(h: LockHours, now: number): { start: number; end: number; inside: boolean } | null {
  if (!h.on) return null;
  const inside = inLockTime(h, now);
  if (inside) {
    const end = nextClock(now, h.end);
    const length = ((h.end - h.start + DAY_MIN - 1) % DAY_MIN) + 1;
    return { start: end - length * 60_000, end, inside };
  }
  const start = nextClock(now, h.start);
  return { start, end: nextClock(start, h.end), inside };
}

/**
 * When use starts to count after a sync at `now`: right away, or at the next start when the
 * period hasn't begun. Usage iOS reports for an earlier time can't be real.
 */
export function countsFrom(h: LockHours, now: number): number {
  const p = currentPeriod(h, now);
  return p && !p.inside ? p.start : now;
}

/**
 * Does `after` leave the apps open at a time `before` locked them? Loosening the hours is the
 * same way around the lock as taking an app off the list, so it follows the same rule.
 */
export function loosens(before: LockHours, after: LockHours): boolean {
  for (let m = 0; m < DAY_MIN; m += STEP_MIN) {
    if (covers(before, m) && !covers(after, m)) return true;
  }
  return false;
}

/** Move a time by one step, wrapping around midnight. */
export function stepTime(minute: number, dir: 1 | -1): number {
  return (minute + dir * STEP_MIN + DAY_MIN) % DAY_MIN;
}

/**
 * Move the start or the end by one step. The two can't be the same time (that would be no
 * period at all), so a step that would land on the other one goes past it.
 */
export function moveTime(h: LockHours, key: 'start' | 'end', dir: 1 | -1): LockHours {
  const other = key === 'start' ? h.end : h.start;
  const next = stepTime(h[key], dir);
  return { ...h, [key]: next === other ? stepTime(next, dir) : next };
}

/** "오전 7시", "오후 10시 30분", "자정", "낮 12시" */
export function clockLabel(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  const tail = m > 0 ? ` ${m}분` : '';
  if (h === 0) return m > 0 ? `오전 12시${tail}` : '자정';
  if (h === 12) return m > 0 ? `오후 12시${tail}` : '낮 12시';
  return `${h < 12 ? '오전' : '오후'} ${h % 12}시${tail}`;
}

/** "항상" or "오후 10시 ~ 오전 7시" */
export function hoursLabel(h: LockHours): string {
  return h.on ? `${clockLabel(h.start)} ~ ${clockLabel(h.end)}` : '항상';
}

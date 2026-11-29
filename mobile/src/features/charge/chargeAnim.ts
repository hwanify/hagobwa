/**
 * A charge that just happened, so the home screen can show the remaining-time ring filling up
 * from the old balance when the user gets there. In memory only.
 */
let pending: { fromSec: number; addedSec: number; at: number } | null = null;

/** Called by the charge screen right after a workout is saved. */
export function noteCharge(fromSec: number, addedSec: number, now = Date.now()): void {
  pending = { fromSec, addedSec, at: now };
}

/** The charge to animate on home (once), if it happened in the last 2 minutes. */
export function takeCharge(now = Date.now()): { fromSec: number; addedSec: number } | null {
  const p = pending;
  pending = null;
  return p && now - p.at < 120_000 ? { fromSec: p.fromSec, addedSec: p.addedSec } : null;
}

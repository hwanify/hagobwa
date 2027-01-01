import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LockHours } from '@/core/lockHours';

/**
 * Lock hours from the store down to Screen Time, with iOS played by the test: it decides when a
 * start, an end or a usage event arrives, so late and missing ones can be tried too.
 */
const S = vi.hoisted(() => ({ d: {} as any, acts: {} as any, shield: false, refuse: false }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: { addEventListener: () => ({ remove() {} }) }, Alert: { alert() {} } }));
vi.mock('expo-asset', () => ({ Asset: {} }));
vi.mock('expo-updates', () => ({}));
vi.mock('@/platform/ask', () => ({ ask: () => {} }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
vi.mock('react-native-device-activity', () => ({
  isAvailable: () => true, AuthorizationStatus: { approved: 2 }, getAuthorizationStatus: () => 2, UIBlurEffectStyle: {},
  getFamilyActivitySelectionId: () => 'tok', activitySelectionMetadata: () => ({ applicationCount: 1 }),
  isShieldActive: () => S.shield, updateShield() {}, userDefaultsGet: (k: string) => S.d[k], userDefaultsSet: (k: string, v: any) => { S.d[k] = v; }, userDefaultsRemove: (k: string) => { delete S.d[k]; },
  configureActions: (a: any) => { S.d[`actions_for_${a.activityName}_${a.callbackName}${a.eventName ? '_' + a.eventName : ''}`] = a.actions; },
  cleanUpAfterActivity: (n: string) => { for (const k of Object.keys(S.d)) if (k.startsWith(`actions_for_${n}`) || k.startsWith(`events_${n}`)) delete S.d[k]; },
  resetBlocks: () => { S.shield = false; }, blockSelection: () => { S.shield = true; },
  stopMonitoring: (n: string[]) => n.forEach((x) => delete S.acts[x]), getActivities: () => Object.keys(S.acts),
  startMonitoring: async (n: string, sch: any, ev: any) => { if (S.refuse && n.startsWith('hagobwa.hours')) throw new Error('refused'); S.acts[n] = { sch, ev }; },
  getEvents: (n: string) => Object.keys(S.d).filter((k) => k.startsWith(`events_${n}`)).map((k) => { const [, a, c, e] = k.split('_'); return { activityName: a, callbackName: c, eventName: e, lastCalledAt: new Date(S.d[k]) }; }),
}));
/** iOS calls the extension: run the actions set for that callback, then record it. */
const fire = (name: string, cb: string, ev?: string) => {
  const k = `${name}_${cb}${ev ? '_' + ev : ''}`;
  for (const a of S.d[`actions_for_${k}`] ?? []) {
    if (a.neverTriggerBefore && Date.now() < +a.neverTriggerBefore) continue;
    if (a.type === 'blockSelection') S.shield = true;
    if (a.type === 'unblockSelection') S.shield = false;
    if (a.type === 'stopMonitoring') a.activityNames.forEach((x: string) => delete S.acts[x]);
  }
  S.d[`events_${k}`] = Date.now();
};
const t = (h: number, m = 0, day = 10) => vi.setSystemTime(new Date(2027, 0, day, h, m));
const A = 'hagobwa.hoursA', B = 'hagobwa.hoursB', U = 'hagobwa.usage';
let st: any;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.resetModules(); S.d = {}; S.acts = {}; S.shield = false; S.refuse = false;
  st = (await import('@/store/app-store')).useAppStore;
});
afterEach(() => vi.useRealTimers());
const setup = async (hours: LockHours, bal: number) => { st.setState({ onboarded: true, lockHours: hours, bank: { ...st.getState().bank, balanceSec: bal } }); await st.getState().syncBlocker(); };
const N: LockHours = { on: true, start: 22 * 60, end: 7 * 60 };
const W: LockHours = { on: true, start: 9 * 60, end: 18 * 60 };
const balance = () => st.getState().bank.balanceSec;
const reopen = () => st.getState().syncBlocker({ restart: false });

describe('lock hours, iOS on time', () => {
  it('charged time opens the apps until it is used; the end opens them; the next night locks', async () => {
    t(15); await setup(N, 600); expect(S.shield).toBe(false);
    t(22); fire(A, 'intervalDidStart'); expect(S.shield).toBe(false);
    t(22, 30); fire(U, 'eventDidReachThreshold', 'm10'); expect(S.shield).toBe(true);
    t(0, 0, 11); fire(A, 'intervalDidEnd'); fire(B, 'intervalDidStart'); expect(S.shield).toBe(true);
    t(7, 0, 11); fire(B, 'intervalDidEnd'); expect(S.shield).toBe(false);
    t(22, 0, 11); fire(A, 'intervalDidStart'); expect(S.shield).toBe(true);
  });
  it('nothing charged: locks at the start, opens at the end', async () => {
    t(8); await setup(W, 0); expect(S.shield).toBe(false);
    t(9); fire(A, 'intervalDidStart'); expect(S.shield).toBe(true);
    t(18); fire(A, 'intervalDidEnd'); expect(S.shield).toBe(false);
  });
  it('charged time still left at midnight stays usable', async () => {
    t(15); await setup(N, 1800); t(22); fire(A, 'intervalDidStart');
    t(0, 0, 11); fire(A, 'intervalDidEnd'); fire(B, 'intervalDidStart'); expect(S.shield).toBe(false);
  });
  it('back to around the clock: locked at once, schedules gone', async () => {
    t(15); await setup(N, 0); await setup({ ...N, on: false }, 0);
    expect(S.shield).toBe(true); expect(S.acts[A]).toBeUndefined(); expect(S.acts[B]).toBeUndefined();
  });
  it('used minutes are charged from the start', async () => {
    t(15); await setup(N, 1800); t(22, 10); fire(U, 'eventDidReachThreshold', 'm5');
    await reopen(); expect(balance()).toBe(1500);
  });
});

describe('lock hours, iOS late or wrong', () => {
  it('a late start does not lock charged time', async () => {
    t(15); await setup(N, 1800); t(22, 40); fire(A, 'intervalDidStart'); expect(S.shield).toBe(false);
  });
  it('usage events at the very start are not charged', async () => {
    t(15); await setup(N, 1800); t(22);
    for (let m = 1; m <= 30; m++) fire(U, 'eventDidReachThreshold', `m${m}`);
    await reopen(); expect(balance()).toBe(1800); expect(S.shield).toBe(false);
  });
  it('a missed start: opening the app locks', async () => {
    t(15); await setup(N, 0); t(22, 30); expect(S.shield).toBe(false);
    await reopen(); expect(S.shield).toBe(true);
  });
  it('a missed start: midnight locks', async () => {
    t(15); await setup(N, 0); t(0, 0, 11); fire(B, 'intervalDidStart'); expect(S.shield).toBe(true);
  });
  it('a missed end: opening the app unlocks', async () => {
    t(15); await setup(N, 0); t(22); fire(A, 'intervalDidStart');
    t(8, 0, 11); await reopen(); expect(S.shield).toBe(false);
  });
  it('locked by mistake with time left: opening the app unlocks', async () => {
    t(15); await setup(N, 1800); t(22, 10); S.shield = true; await reopen(); expect(S.shield).toBe(false);
  });
  it('opening the app does not cut an emergency unlock from the lock screen short', async () => {
    t(15); await setup(N, 0); t(22); fire(A, 'intervalDidStart');
    t(22, 5); S.shield = false; S.d.hagobwaEmergencyAt = Date.now();
    t(22, 6); await reopen(); expect(S.shield).toBe(false);
  });
  it('a refused schedule goes back to around the clock and still charges use', async () => {
    S.refuse = true; t(15); await setup(N, 1800); expect(st.getState().lockHours.on).toBe(false);
    t(15, 10); fire(U, 'eventDidReachThreshold', 'm5'); await reopen(); expect(balance()).toBe(1500);
  });
  it('around the clock is left alone', async () => {
    t(15); await setup({ ...N, on: false }, 0); S.shield = false;
    await reopen(); expect(S.shield).toBe(false);
  });
});

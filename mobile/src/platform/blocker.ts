import { Asset } from 'expo-asset';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import * as ScreenTime from 'react-native-device-activity';

import { currentPeriod, overnight, type LockHours } from '@/core/lockHours';
import { emergencyGuardMarks, usageCheckpoints } from '@/core/timebank';


/**
 * The OS-level app blocker.
 *
 *  - iOS: Screen Time API (FamilyControls + ManagedSettings + DeviceActivity extensions) through
 *    react-native-device-activity. The user picks apps in Apple's picker; we only ever hold opaque
 *    tokens, so the app never learns which apps were chosen.
 *  - Web / Android (for now): simulated. The app keeps the balance and shows its own block screen.
 *
 * How iOS blocking follows the balance:
 *  - balance < 1 min  -> shield the picked apps.
 *  - balance > 0      -> lift the shield and start a usage monitor with checkpoints
 *                        (1, 2, 3 ... min). The last checkpoint re-shields the apps by itself,
 *                        even while 하고봐 is closed. The app reads the checkpoints that fired to
 *                        charge used minutes against the balance (see usedSecondsSince).
 *  - midnight         -> iOS resets usage counters, so the apps are shielded again until the
 *                        app is opened and re-syncs the remaining balance.
 *
 * With lock hours on (core/lockHours) all of that only holds during the daily period; see setHours.
 */
export interface AppBlocker {
  readonly kind: 'simulated' | 'ios-screentime';
  /** Short Korean explanation for the settings screen. */
  readonly description: string;
  requestAuthorization(): Promise<boolean>;
  /** True when Screen Time access was turned off, so picked apps aren't being locked. */
  accessOff(): Promise<boolean>;
  /** Whether the user already picked apps in the OS picker (always true when simulated). */
  hasSelection(): boolean;
  /** Seconds of usage the OS reported since `since` (0 when simulated). */
  usedSecondsSince(since: number): number;
  /**
   * Shield or unshield to match the balance. `reps10` = push-ups that earn 10 minutes.
   * Returns when the usage window ends (0 = no window running).
   * `hours`: lock only during that daily period (off or missing = around the clock).
   */
  apply(balanceSec: number, reps10?: number, hours?: LockHours): Promise<number>;
  /**
   * Lock hours: the shield isn't what it should be right now, because iOS sent a start or an end
   * late or not at all. The next apply puts it right. Always false around the clock.
   */
  outOfStep(balanceSec: number, hours: LockHours): boolean;
  /** One-line status for bug reports (empty when simulated). */
  diagnose(): string;
  /** Usage events iOS has reported for the current window (diagnostics). */
  eventCount(): number;
}

/** familyActivitySelectionId shared with the picker views. */
export const SELECTION_ID = 'hagobwa.locked';
const ACTIVITY = 'hagobwa.usage';
/**
 * Usage window length. Within one window iOS keeps counting across midnight; every charge
 * starts a new one. Kept just under a week, the longest window iOS is documented to allow.
 */
const WINDOW_MS = 7 * 24 * 3600_000 - 10 * 60_000;
const USE_WEEK_WINDOW = true;
let monitorUntil = 0;
let monitorMode: 'none' | 'week' | 'day' = 'none';

/** When the current usage window ends (0 if none). The app re-syncs before that. */
export function monitorEndsAt(): number {
  return monitorUntil;
}

/** Saved in the App Group so diagnostics survive app restarts and OTA reloads. */
function rememberMode(mode: typeof monitorMode, until: number) {
  try {
    ScreenTime.userDefaultsSet('hagobwaMonitor', { mode, until, at: Date.now() });
  } catch {
    // diagnostics only
  }
}

function dateParts(d: Date) {
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
    second: d.getSeconds(),
  };
}

/** No underscores: the library splits stored event keys on '_'. */
const EVENT_PREFIX = 'm';
/** iOS sometimes fires usage events right after monitoring starts; ignore anything that early. */
const EARLY_MS = 30_000;

const simulated: AppBlocker = {
  kind: 'simulated',
  description:
    Platform.OS === 'web'
      ? '웹 체험판이라 실제 앱은 잠그지 않아요. 잠긴 앱을 누르면 하고봐 안에서 차단 화면과 사용 시간을 보여줘요.'
      : '이 기기에서는 아직 실제 앱 잠금이 연결되지 않았어요. 하고봐 안에서 차단 화면과 사용 시간을 보여줘요.',
  async requestAuthorization() {
    return true;
  },
  accessOff: async () => false,
  hasSelection: () => true,
  usedSecondsSince: () => 0,
  async apply() {
    return 0;
  },
  outOfStep: () => false,
  diagnose: () => '',
  eventCount: () => 0,
};

// 하고봐 palette (src/theme): paper background, ink text, red accent.
const RED = { red: 224, green: 69, blue: 74 };
const PAPER = { red: 255, green: 255, blue: 255 };
const INK = { red: 28, green: 28, blue: 26 };
const MUTE = { red: 106, green: 110, blue: 117 };
const WHITE = { red: 255, green: 255, blue: 255 };
const ICON_FILE = 'hagobwa-shield-zero.png';

function selection() {
  return { activitySelectionId: SELECTION_ID } as const;
}

/** Copy the app icon into the shared App Group folder so the shield extension can show it. */
async function prepareShieldIcon(): Promise<boolean> {
  try {
    const asset = Asset.fromModule(require('../../assets/images/shield-zero.png'));
    await asset.downloadAsync();
    const dir = ScreenTime.getAppGroupFileDirectory();
    if (!asset.localUri || !dir) return false;
    ScreenTime.copyFile(asset.localUri, `${dir.replace(/\/?$/, '/')}${ICON_FILE}`, true);
    return true;
  } catch {
    return false;
  }
}

let shieldKey = '';
/** Usage window for an emergency unlock started from the lock screen. */
export const EMERGENCY_ACTIVITY = 'hagobwaEmergency';
const EMERGENCY_MIN = 5;

/**
 * L-4 lock screen: paper background and a big red "0분", plus an emergency button that opens
 * the apps right there for 5 minutes of use, once a day (the daily limit lives in our patch of
 * the ShieldAction extension: patches/react-native-device-activity+*.patch).
 */
async function ensureShield(reps10: number, token: string) {
  const key = `${reps10}|${token}`;
  if (shieldKey === key) return;
  shieldKey = key;
  const hasIcon = await prepareShieldIcon();
  const emergency = {
    behavior: 'defer' as const,
    hagobwaEmergency: true,
    // Re-locking after 5 minutes of use comes from the guard monitor started while locked
    // (see apply), which uses the same reliable window as normal charging.
    actions: [{ type: 'unblockSelection' as const, familyActivitySelectionId: SELECTION_ID }],
  };
  ScreenTime.updateShield(
    {
      // Opaque paper with a light blur so no coloured edge shows in the app switcher.
      backgroundColor: PAPER,
      backgroundBlurStyle: ScreenTime.UIBlurEffectStyle.extraLight,
      title: '지금은 잠겨 있어요',
      titleColor: INK,
      subtitle: `하고봐에서 푸시업 ${reps10}개면 10분 열려요`,
      subtitleColor: MUTE,
      ...(hasIcon ? { iconAppGroupRelativePath: ICON_FILE } : { iconSystemName: 'lock.fill', iconTint: RED }),
      primaryButtonLabel: '확인',
      primaryButtonLabelColor: WHITE,
      primaryButtonBackgroundColor: INK,
      // Short enough for one line; hidden by our ShieldConfiguration patch once used today.
      secondaryButtonLabel: `비상 ${EMERGENCY_MIN}분 열기`,
      secondaryButtonLabelColor: MUTE,
      hagobwaEmergencyButton: true,
    } as unknown as ScreenTime.ShieldConfiguration,
    // `hagobwaEmergency` is read by our ShieldAction patch; the library's type doesn't know it.
    { primary: { behavior: 'close' }, secondary: emergency as unknown as ScreenTime.ShieldAction },
  );
}

/**
 * While locked, keep a usage monitor running whose checkpoints re-lock the apps every 5 minutes
 * of use. Locked apps aren't used, so it only matters after an emergency unlock from the lock
 * screen: then it locks again within 5 minutes of use. Names start with 'e' so they are never
 * charged as balance usage (those start with 'm').
 */
async function startGuard(token: string): Promise<number> {
  const now = Date.now();
  const marks: number[] = [];
  for (let m = EMERGENCY_MIN; m <= 120; m += EMERGENCY_MIN) marks.push(m);
  for (let m = 150; m <= 24 * 60; m += 30) marks.push(m);
  for (const m of marks) {
    ScreenTime.configureActions({
      activityName: ACTIVITY,
      callbackName: 'eventDidReachThreshold',
      eventName: `e${m}`,
      actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION_ID }],
    });
  }
  const end = now + WINDOW_MS;
  try {
    await ScreenTime.startMonitoring(
      ACTIVITY,
      { intervalStart: dateParts(new Date(now)), intervalEnd: dateParts(new Date(end)), repeats: false },
      marks.map((m) => ({
        eventName: `e${m}`,
        familyActivitySelection: token,
        threshold: { hour: Math.floor(m / 60), minute: m % 60 },
        includesPastActivity: false,
      })),
    );
  } catch {
    return 0;
  }
  monitorUntil = end;
  monitorMode = 'week';
  rememberMode('week', end);
  return end;
}

/* ---------- Lock hours ---------- */

let hoursRefused = false;
/** True when the last apply asked for lock hours and iOS refused the schedule (locked around the clock instead). */
export function lockHoursRefused(): boolean {
  return hoursRefused;
}

// No underscores in these names either (see EVENT_PREFIX).
const HOURS_A = 'hagobwa.hoursA';
const HOURS_B = 'hagobwa.hoursB';
/** Which schedule is running ("start-end-selection"), so an unchanged one isn't restarted. */
const HOURS_KEY = 'hagobwaHours';
const HOURS_GUARD = `e${EMERGENCY_MIN}`;

type Actions = Parameters<typeof ScreenTime.configureActions>[0]['actions'];

function hoursRunning(): string | undefined {
  try {
    return ScreenTime.userDefaultsGet<string>(HOURS_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function setHoursActions(name: string, start: Actions, end: Actions, guard: Actions) {
  ScreenTime.configureActions({ activityName: name, callbackName: 'intervalDidStart', actions: start });
  ScreenTime.configureActions({ activityName: name, callbackName: 'intervalDidEnd', actions: end });
  ScreenTime.configureActions({ activityName: name, callbackName: 'eventDidReachThreshold', eventName: HOURS_GUARD, actions: guard });
}

/** Stop the daily schedule. Its actions are emptied first, because stopping reports intervalDidEnd. */
function clearHours() {
  for (const name of [HOURS_A, HOURS_B]) setHoursActions(name, [], [], []);
  ScreenTime.stopMonitoring([HOURS_A, HOURS_B]);
  ScreenTime.userDefaultsRemove(HOURS_KEY);
}

function shortHash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/**
 * Lock hours: a schedule that repeats every day and acts by itself while 하고봐 is closed.
 *  - period starts -> shield the picked apps, and again at midnight when the period runs past it
 *                     (in case iOS missed the start). Skipped until `blockAfter`: the end of the
 *                     period charged time is used in, since iOS can report its start late.
 *  - period ends   -> stop the usage monitor and lift the shield, so nothing is locked or
 *                     charged until the next period. (`endAfter` ignores the intervalDidEnd
 *                     that stopping a monitor reports.)
 *  - 5 min of use  -> shield again. Only matters after an emergency unlock in a period where
 *                     nothing else is counting; skipped until `guardAfter` while charged time
 *                     is being used.
 * From the second period on the apps start shielded whatever the balance: the extension can't
 * know how much of it the last period used. Opening 하고봐 applies what is left.
 *
 * A period past midnight is two schedules (start to 23:59:59, 00:00 to end), each inside one day.
 * Returns false when iOS refused the schedule; the caller then locks around the clock.
 */
async function setHours(h: LockHours, token: string, plan: { blockAfter: number; guardAfter: number; endAfter: number }): Promise<boolean> {
  const block = (after: number): Actions => [
    { type: 'blockSelection', familyActivitySelectionId: SELECTION_ID, ...(after > 0 ? { neverTriggerBefore: new Date(after) } : {}) },
  ];
  const open: Actions = [
    { type: 'stopMonitoring', activityNames: [ACTIVITY], neverTriggerBefore: new Date(plan.endAfter) },
    { type: 'unblockSelection', familyActivitySelectionId: SELECTION_ID, neverTriggerBefore: new Date(plan.endAfter) },
  ];
  const split = overnight(h) && h.end > 0;
  const signature = `${h.start}-${h.end}-${shortHash(token)}`;
  const running =
    hoursRunning() === signature &&
    safe(() => {
      const names = ScreenTime.getActivities();
      return names.includes(HOURS_A) && (!split || names.includes(HOURS_B));
    }, false);
  if (!running) clearHours();
  // Actions before monitoring starts, so a callback that arrives right away already finds them.
  setHoursActions(HOURS_A, block(plan.blockAfter), split ? [] : open, block(plan.guardAfter));
  if (split) setHoursActions(HOURS_B, block(plan.blockAfter), open, block(plan.guardAfter));
  if (running) return true;

  const guard = [{ eventName: HOURS_GUARD, familyActivitySelection: token, threshold: { minute: EMERGENCY_MIN }, includesPastActivity: false }];
  const clock = (m: number) => ({ hour: Math.floor(m / 60), minute: m % 60, second: 0 });
  try {
    await ScreenTime.startMonitoring(
      HOURS_A,
      { intervalStart: clock(h.start), intervalEnd: overnight(h) ? { hour: 23, minute: 59, second: 59 } : clock(h.end), repeats: true },
      guard,
    );
    if (split) await ScreenTime.startMonitoring(HOURS_B, { intervalStart: clock(0), intervalEnd: clock(h.end), repeats: true }, guard);
    ScreenTime.userDefaultsSet(HOURS_KEY, signature);
    return true;
  } catch {
    clearHours();
    return false;
  }
}

/** Day key of the last emergency unlock (lock screen or app), shared with the extension. */
export function emergencyDayUsed(): string | undefined {
  try {
    return ScreenTime.userDefaultsGet<string>('hagobwaEmergencyDay');
  } catch {
    return undefined;
  }
}

export function markEmergencyDay(day: string): void {
  try {
    ScreenTime.userDefaultsSet('hagobwaEmergencyDay', day);
  } catch {
    // simulated / unavailable
  }
}

const screenTime: AppBlocker = {
  kind: 'ios-screentime',
  diagnose: () => '',
  eventCount(): number {
    try {
      return ScreenTime.getEvents(ACTIVITY).filter((e) => e.callbackName === 'eventDidReachThreshold').length;
    } catch {
      return -1;
    }
  },
  description: '스크린타임으로 고른 앱을 잠가요. 충전한 시간만큼 열리고, 다 쓰면 하고봐를 닫아 둬도 다시 잠겨요.',

  async requestAuthorization() {
    try {
      if (ScreenTime.getAuthorizationStatus() === ScreenTime.AuthorizationStatus.approved) {
        return true;
      }
      await ScreenTime.requestAuthorization('individual');
      const ok = ScreenTime.getAuthorizationStatus() === ScreenTime.AuthorizationStatus.approved;
      return ok;
    } catch {
      return false;
    }
  },

  async accessOff() {
    try {
      // Right after launch iOS can report "not determined" for a moment: give it time to settle.
      const status = await ScreenTime.pollAuthorizationStatus({ pollIntervalMs: 500, maxAttempts: 8 });
      return status === ScreenTime.AuthorizationStatus.denied || status === ScreenTime.AuthorizationStatus.notDetermined;
    } catch {
      return false;
    }
  },

  hasSelection() {
    const token = ScreenTime.getFamilyActivitySelectionId(SELECTION_ID);
    if (!token) return false;
    const meta = ScreenTime.activitySelectionMetadata({ activitySelectionToken: token });
    return !!meta && (meta.applicationCount ?? 0) + (meta.categoryCount ?? 0) + (meta.webDomainCount ?? 0) > 0;
  },

  usedSecondsSince(since) {
    let maxMin = 0;
    for (const e of ScreenTime.getEvents(ACTIVITY)) {
      if (e.callbackName !== 'eventDidReachThreshold' || !e.eventName?.startsWith(EVENT_PREFIX)) continue;
      const min = Number(e.eventName.slice(EVENT_PREFIX.length)) || 0;
      // N minutes of use can't be reached sooner than N minutes after the monitor started.
      if (new Date(e.lastCalledAt).getTime() < since + min * 60_000 - EARLY_MS) continue;
      maxMin = Math.max(maxMin, min);
    }
    return maxMin * 60;
  },

  outOfStep(balanceSec, hours) {
    const period = currentPeriod(hours, Date.now());
    if (!period) return false;
    try {
      if (ScreenTime.getAuthorizationStatus() !== ScreenTime.AuthorizationStatus.approved || !this.hasSelection()) return false;
      const locked = ScreenTime.isShieldActive();
      if (!period.inside || balanceSec >= 60) return locked;
      // Opened from the lock screen during this period: the guard locks it again after 5 minutes of use.
      const emergencyAt = Number(ScreenTime.userDefaultsGet<number>('hagobwaEmergencyAt')) || 0;
      return !locked && emergencyAt < period.start;
    } catch {
      return false;
    }
  },

  async apply(balanceSec, reps10 = 10, hours) {
    if (ScreenTime.getAuthorizationStatus() !== ScreenTime.AuthorizationStatus.approved) return 0;
    const token = ScreenTime.getFamilyActivitySelectionId(SELECTION_ID);
    if (token) await ensureShield(reps10, token);
    // A new sync replaces any emergency window started from the lock screen.
    ScreenTime.stopMonitoring([ACTIVITY, EMERGENCY_ACTIVITY]);
    ScreenTime.cleanUpAfterActivity(ACTIVITY);
    // Start from a clean slate so apps removed from the selection don't stay shielded.
    ScreenTime.resetBlocks('hagobwa:sync');
    monitorUntil = 0;
    monitorMode = 'none';
    rememberMode('none', 0);
    const picked = !!token && this.hasSelection();
    // Lock hours that were on and aren't any more: back to around the clock. (Never on = nothing to do.)
    if (!(hours?.on && picked) && hoursRunning()) clearHours();
    if (!token || !picked) return 0;

    const marks = usageCheckpoints(balanceSec);
    // Lock hours: outside the period the apps stay open, and counting waits for the next start.
    let waitUntil = 0;
    hoursRefused = false;
    const period = hours?.on ? currentPeriod(hours, Date.now()) : null;
    const endAfter = period ? period.end - 120_000 : 0;
    if (hours && period) {
      const ok = await setHours(hours, token, {
        blockAfter: marks.length > 0 ? period.end : 0,
        guardAfter: marks.length > 0 ? period.end : 0,
        endAfter,
      });
      hoursRefused = !ok;
      if (ok && !period.inside) waitUntil = period.start;
    }

    if (marks.length === 0) {
      // Nothing charged and the period hasn't started: the schedule shields the apps when it does.
      if (waitUntil > 0) return 0;
      ScreenTime.blockSelection(selection(), 'hagobwa:empty');
      return startGuard(token);
    }

    const now = waitUntil > 0 ? waitUntil : Date.now();
    const last = marks[marks.length - 1];
    ScreenTime.configureActions({
      activityName: ACTIVITY,
      callbackName: 'eventDidReachThreshold',
      eventName: `${EVENT_PREFIX}${last}`,
      actions: [
        {
          type: 'blockSelection',
          familyActivitySelectionId: SELECTION_ID,
          neverTriggerBefore: new Date(now + last * 60_000 - EARLY_MS),
        },
      ],
    });
    const events = marks.map((m) => ({
      eventName: `${EVENT_PREFIX}${m}`,
      familyActivitySelection: token,
      threshold: { hour: Math.floor(m / 60), minute: m % 60 },
      includesPastActivity: false,
    }));
    // Past the end of the balance: lock again 5 minutes of use after an emergency unlock from the
    // lock screen (same 'e' names as the guard, so they are never charged).
    const guards = emergencyGuardMarks(balanceSec);
    for (const g of guards) {
      ScreenTime.configureActions({
        activityName: ACTIVITY,
        callbackName: 'eventDidReachThreshold',
        eventName: `e${g}`,
        actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION_ID, neverTriggerBefore: new Date(now + g * 60_000 - EARLY_MS) }],
      });
    }
    const guardEvents = guards.map((g) => ({
      eventName: `e${g}`,
      familyActivitySelection: token,
      threshold: { hour: Math.floor(g / 60), minute: g % 60 },
      includesPastActivity: false,
    }));
    // When the window really ends, shield again (stopMonitoring above also reports
    // intervalDidEnd, so only honour it near the real end).
    const relockAt = (end: number) =>
      ScreenTime.configureActions({
        activityName: ACTIVITY,
        callbackName: 'intervalDidEnd',
        actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION_ID, neverTriggerBefore: new Date(end - 120_000) }],
      });

    // One window from now that doesn't reset at midnight, so usage carries across days.
    const end = now + WINDOW_MS;
    if (USE_WEEK_WINDOW) relockAt(end);
    // With the emergency guards first; if iOS refuses that, the way it was started before them.
    if (USE_WEEK_WINDOW) for (const set of [[...events, ...guardEvents], events]) try {
      await ScreenTime.startMonitoring(
        ACTIVITY,
        { intervalStart: dateParts(new Date(now)), intervalEnd: dateParts(new Date(end)), repeats: false },
        set,
      );
      monitorUntil = end;
      monitorMode = 'week';
      rememberMode('week', end);
      return end;
    } catch {
      // iOS refused the long window: fall back to a daily window (re-locks at midnight).
    }
    if (hours && waitUntil > 0) {
      // No window that starts later: shield at the start instead. Opening 하고봐 then applies the balance.
      await setHours(hours, token, { blockAfter: 0, guardAfter: 0, endAfter });
      return 0;
    }
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    relockAt(midnight.getTime());
    await ScreenTime.startMonitoring(
      ACTIVITY,
      { intervalStart: { hour: 0, minute: 0, second: 0 }, intervalEnd: { hour: 23, minute: 59, second: 59 }, repeats: true },
      events,
    );
    monitorUntil = midnight.getTime();
    monitorMode = 'day';
    rememberMode('day', monitorUntil);
    return monitorUntil;
  },
};

function safe<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}

screenTime.diagnose = () => {
  const auth = safe(() => ScreenTime.getAuthorizationStatus(), -1);
  const token = safe(() => ScreenTime.getFamilyActivitySelectionId(SELECTION_ID), undefined);
  const meta = safe(() => ScreenTime.activitySelectionMetadata({ activitySelectionId: SELECTION_ID }), undefined);
  const picked = `${meta ? `${meta.applicationCount}/${meta.categoryCount}/${meta.webDomainCount}` : '?'} 토큰${token ? token.length : '없음'}`;
  const shield = safe(() => (ScreenTime.isShieldActive() ? '켜짐' : '꺼짐'), '?');
  const monitors = safe(() => ScreenTime.getActivities().length, -1);
  const last = safe(
    () => ScreenTime.userDefaultsGet<{ triggeredBy?: string; blockedAt?: string; blocklistAppCount?: number }>('lastBlockUpdate'),
    undefined,
  );
  const lastText = last
    ? `${(last.triggeredBy ?? '?').replace('actions_for_', '확장:').replace('hagobwa.usage_', '')} ${last.blocklistAppCount ?? '?'}개 ${(last.blockedAt ?? '').slice(11, 19)}`
    : '없음';
  const mon = safe(() => ScreenTime.userDefaultsGet<{ mode?: string; until?: number }>('hagobwaMonitor'), undefined);
  const monText = mon?.mode
    ? `${mon.mode}${mon.until ? ` ~${new Date(mon.until).getMonth() + 1}/${new Date(mon.until).getDate()} ${String(new Date(mon.until).getHours()).padStart(2, '0')}:${String(new Date(mon.until).getMinutes()).padStart(2, '0')}` : ''}`
    : '기록없음';
  const ota = safe(() => (Updates.updateId ?? 'embedded').slice(0, 8), '?');
  return `권한 ${auth === 2 ? 'O' : auth} · 선택 ${picked} · 잠금 ${shield} · 모니터 ${monitors}(${monText}) · 시간표 ${hoursRunning() ?? '없음'} · 마지막잠금변경 ${lastText} · v${ota}`;
};

function pick(): AppBlocker {
  if (Platform.OS !== 'ios') return simulated;
  try {
    return ScreenTime.isAvailable() ? screenTime : simulated;
  } catch {
    return simulated;
  }
}

export const blocker: AppBlocker = pick();

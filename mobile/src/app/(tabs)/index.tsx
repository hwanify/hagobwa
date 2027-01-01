import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppTile, BigNum, Button, Chevron, Divider, GHOST_HEIGHT, ListRow, Muted, Num, Ring, Row, Screen, T, Tap } from '@/components/ui';
import { appById, type AppId } from '@/core/apps';
import { formatDuration, minutesOf } from '@/core/format';
import { inLockTime } from '@/core/lockHours';
import { capFor, emergencyLeft, streakDays, todayReps } from '@/core/timebank';
import { takeCharge } from '@/features/charge/chargeAnim';
import { EmergencyUnlock } from '@/features/lock/EmergencyUnlock';
import { useAccessOff, useLockPicker } from '@/features/lock/LockPicker';
import { blocker } from '@/platform/blocker';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

export default function Home() {
  const now = useNow(30_000);
  const bank = useAppStore((s) => s.bank);
  const goalHours = useAppStore((s) => s.goalHours);

  const balance = bank.balanceSec;
  // Right after a charge: the ring and minutes count up from the old balance.
  const [fill, setFill] = useState<{ fromSec: number; addedSec: number; t: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useFocusEffect(
    useCallback(() => {
      const c = takeCharge();
      if (!c) return;
      const start = Date.now();
      setFill({ ...c, t: 0 });
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => {
        const t = Math.min(1, (Date.now() - start - 250) / 1200);
        setFill((f) => (f ? { ...f, t: Math.max(0, t) } : f));
        if (t >= 1 && timer.current) clearInterval(timer.current);
      }, 16);
    }, []),
  );
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);
  useEffect(() => {
    if (!fill || fill.t < 1) return;
    const id = setTimeout(() => setFill(null), 2500);
    return () => clearTimeout(id);
  }, [fill]);
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  const shown = fill && fill.t < 1 ? fill.fromSec + (balance - fill.fromSec) * ease(fill.t) : balance;
  const streak = streakDays(bank, now);
  const reps = todayReps(bank, now);
  const native = blocker.kind === 'ios-screentime';
  const picked = useLockPicker().count;
  const demoLocked = useAppStore((s) => s.lockedApps).length;
  const count = native ? picked : demoLocked;
  // Picked apps that Screen Time isn't locking: don't claim they are.
  const off = useAccessOff() && count > 0;
  // Lock hours: outside the daily period nothing is locked, so there is nothing to open.
  const lockTime = inLockTime(useAppStore((s) => s.lockHours), now);
  const emergency = native && lockTime && balance < 60 && count > 0 && !off && emergencyLeft(bank, now) > 0;

  return (
    <Screen
      edges={['top']}
      footer={
        <>
          <Button label="운동하기" onPress={() => router.push('/workout')} />
          {emergency && <EmergencyUnlock />}
        </>
      }>
      <Row style={{ justifyContent: 'space-between' }}>
        <T style={styles.logo}>
          하고봐<T style={[styles.logo, { color: colors.red }]}>.</T>
        </T>
        {/* One day is not yet a streak. */}
        {streak > 1 && <Num style={{ fontSize: 15 }}>{streak}일 연속</Num>}
      </Row>

      {/* The button that appears under 운동하기 when the apps lock takes its room from the space the ring is centred in.
          Moving the ring back by half of it keeps the ring where it was, so only the buttons move. */}
      <View style={[styles.center, emergency && { transform: [{ translateY: GHOST_HEIGHT / 2 }] }]}>
        <Ring ratio={shown / capFor(goalHours)} size={240} stroke={12}>
          <BigNum value={minutesOf(shown)} unit="분" size={72} moving={!!fill && fill.t < 1} />
          {fill ? (
            <Num style={[styles.caption, { color: colors.red }]}>+{formatDuration(fill.addedSec)}</Num>
          ) : (
            <Muted style={styles.caption}>{count === 0 || off || !lockTime ? '충전한 시간' : balance >= 60 ? '쓸 수 있어요' : '잠겨 있어요'}</Muted>
          )}
        </Ring>
        {/* Always takes its line, so the ring doesn't move after the day's first set. */}
        <Muted style={styles.today}>{reps > 0 ? `오늘 ${reps}회` : ' '}</Muted>
      </View>

      {native ? <PickedApps count={count} off={off} /> : <DemoApps />}
    </Screen>
  );
}

/** iOS: shown only while something is left to do. The picked apps themselves live in the 잠금 tab. */
function PickedApps({ count, off }: { count: number; off: boolean }) {
  if (count > 0 && !off) return null;
  return (
    <View style={styles.apps}>
      <ListRow label={off ? '스크린타임이 꺼져 있어요' : '잠글 앱 고르기'} onPress={() => router.navigate('/lock')} />
    </View>
  );
}

/** Where apps can't really be locked (web): tap one to see how locking feels. */
function DemoApps() {
  const locked = useAppStore((s) => s.lockedApps);
  const openApp = useAppStore((s) => s.openApp);
  const onApp = (id: AppId) => {
    if (openApp(id)) router.push({ pathname: '/session', params: { app: id } });
    else router.push({ pathname: '/blocked', params: { app: id } });
  };
  return (
    <View>
      {locked.map((id, i) => (
        <View key={id}>
          {i > 0 && <Divider />}
          <Tap onPress={() => onApp(id)} style={styles.appRow}>
            <AppTile appId={id} size={34} />
            <T style={{ flex: 1, fontSize: 16, fontWeight: '600' }}>{appById(id)?.name ?? id}</T>
            <Chevron />
          </Tap>
        </View>
      ))}
      <Muted style={{ fontSize: 13, marginTop: 12 }}>체험판이라 실제 앱은 잠기지 않아요.</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { fontSize: 24, fontWeight: '900', letterSpacing: -1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  caption: { fontSize: 15, fontWeight: '600' },
  today: { fontSize: 15, marginTop: 20 },
  apps: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
});

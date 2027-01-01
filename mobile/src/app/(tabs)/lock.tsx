import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppTile, Button, Chevron, Divider, H1, ListRow, Muted, Row, Screen, T, Tap, Toggle } from '@/components/ui';
import { LOCKABLE_APPS, type AppId } from '@/core/apps';
import { formatDuration } from '@/core/format';
import { clockLabel, hoursLabel, inLockTime } from '@/core/lockHours';
import { hasPlusFeature } from '@/core/plan';
import { EmergencyUnlock } from '@/features/lock/EmergencyUnlock';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { LockHoursSheet } from '@/features/lock/LockHoursSheet';
import { turnAccessOn, useAccessOff, useLockPicker, useRemovalBlock } from '@/features/lock/LockPicker';
import { blocker } from '@/platform/blocker';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** The locked apps: which ones, whether they open right now, and editing. */
export default function Lock() {
  const balance = useAppStore((s) => s.bank.balanceSec);
  const native = blocker.kind === 'ios-screentime';
  const picker = useLockPicker({ keepWhileLocked: true });
  // While the apps are locked the picker only adds, so the link says so.
  const addOnly = useRemovalBlock() !== null;
  const lockedApps = useAppStore((s) => s.lockedApps);
  const update = useAppStore((s) => s.updateSettings);
  const count = native ? picker.count : lockedApps.length;
  const open = balance >= 60;
  // Lock hours: outside the daily period nothing is locked, whatever the balance.
  const hours = useAppStore((s) => s.lockHours);
  const now = useNow(30_000);
  const lockTime = inLockTime(hours, now);
  const [hoursOpen, setHoursOpen] = useState(false);
  // Still being tried on a real phone: shown once turned on in the hidden test tools (or already in use).
  const showHours = useAppStore((s) => s.labs) || hours.on;
  const off = useAccessOff() && count > 0;

  const toggle = (id: AppId) =>
    update({ lockedApps: lockedApps.includes(id) ? lockedApps.filter((x) => x !== id) : [...lockedApps, id] });

  const footer =
    native && count === 0 ? (
      <Button label="잠글 앱 고르기" onPress={() => void picker.open()} loading={picker.saving} />
    ) : off ? (
      // Leads to iOS's permission prompt, so the label stays neutral (App Review 5.1.1(iv)).
      <Button label="계속" onPress={() => void turnAccessOn()} />
    ) : !open && lockTime && count > 0 ? (
      <>
        <Button label="운동하기" onPress={() => router.push('/workout')} />
        <EmergencyUnlock />
      </>
    ) : undefined;

  return (
    <Screen edges={['top']} footer={footer}>
      <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
        <H1>잠근 앱</H1>
        {/* The picker's result lands a moment after it closes: say so where "편집" was tapped. */}
        {native && count > 0 && picker.saving && <ActivityIndicator accessibilityLabel="반영하는 중" color={colors.mute} />}
        {native && count > 0 && !picker.saving && (
          <Tap onPress={() => void picker.open()} hitSlop={12}>
            <T style={{ fontSize: 16, fontWeight: '700' }}>{addOnly ? '추가' : '편집'}</T>
          </Tap>
        )}
      </Row>
      <Muted style={styles.state}>
        {count === 0
          ? '아직 없어요'
          : off
            ? '스크린타임이 꺼져 있어 잠기지 않아요'
            : !lockTime
              ? `${clockLabel(hours.start)}부터 잠겨요`
              : open
                ? `${formatDuration(Math.floor(balance / 60) * 60)} 쓸 수 있어요`
                : '지금은 잠겨 있어요'}
      </Muted>

      {native ? (
        <View style={picker.saving && { opacity: 0.35 }}>
          <LockedAppList />
        </View>
      ) : (
        LOCKABLE_APPS.map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divider />}
            <Row style={styles.appRow}>
              <AppTile appId={a.id} size={34} />
              <T style={{ flex: 1, fontSize: 16, fontWeight: '600' }}>{a.name}</T>
              <Toggle label={a.name} value={lockedApps.includes(a.id)} onChange={() => toggle(a.id)} />
            </Row>
          </View>
        ))
      )}
      {native && count > 0 && showHours && hasPlusFeature('schedule') && (
        <View style={styles.hours}>
          <ListRow
            label="잠그는 시간"
            onPress={() => setHoursOpen(true)}
            right={
              <Row style={{ gap: 6 }}>
                <Muted>{hoursLabel(hours)}</Muted>
                <Chevron />
              </Row>
            }
          />
        </View>
      )}
      <LockHoursSheet visible={hoursOpen} onClose={() => setHoursOpen(false)} />
      {picker.element}
    </Screen>
  );
}

const styles = StyleSheet.create({
  state: { fontSize: 15, marginTop: 2, marginBottom: 20 },
  appRow: { gap: 12, paddingVertical: 10 },
  hours: { marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});

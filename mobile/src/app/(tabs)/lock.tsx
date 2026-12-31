import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppTile, Button, Divider, H1, Muted, Row, Screen, T, Toggle } from '@/components/ui';
import { LOCKABLE_APPS, type AppId } from '@/core/apps';
import { formatDuration } from '@/core/format';
import { EmergencyUnlock } from '@/features/lock/EmergencyUnlock';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { turnAccessOn, useAccessOff, useLockPicker } from '@/features/lock/LockPicker';
import { blocker } from '@/platform/blocker';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

/** The locked apps: which ones, whether they open right now, and editing. */
export default function Lock() {
  const balance = useAppStore((s) => s.bank.balanceSec);
  const native = blocker.kind === 'ios-screentime';
  const picker = useLockPicker();
  const lockedApps = useAppStore((s) => s.lockedApps);
  const update = useAppStore((s) => s.updateSettings);
  const count = native ? picker.count : lockedApps.length;
  const open = balance >= 60;
  const off = useAccessOff() && count > 0;

  const toggle = (id: AppId) =>
    update({ lockedApps: lockedApps.includes(id) ? lockedApps.filter((x) => x !== id) : [...lockedApps, id] });

  const footer =
    native && count === 0 ? (
      <Button label="잠글 앱 고르기" onPress={() => void picker.open()} disabled={picker.saving} />
    ) : off ? (
      // Leads to iOS's permission prompt, so the label stays neutral (App Review 5.1.1(iv)).
      <Button label="계속" onPress={() => void turnAccessOn()} />
    ) : !open && count > 0 ? (
      <>
        <Button label="운동하기" onPress={() => router.push('/workout')} />
        <EmergencyUnlock />
      </>
    ) : undefined;

  return (
    <Screen edges={['top']} footer={footer}>
      <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
        <H1>잠근 앱</H1>
        {native && count > 0 && (
          <Pressable accessibilityRole="button" onPress={() => void picker.open()} hitSlop={12} disabled={picker.saving}>
            <T style={{ fontSize: 16, fontWeight: '700', color: picker.saving ? colors.mute : colors.ink }}>편집</T>
          </Pressable>
        )}
      </Row>
      <Muted style={styles.state}>
        {count === 0
          ? '아직 없어요'
          : off
            ? '스크린타임이 꺼져 있어 잠기지 않아요'
            : open
              ? `${formatDuration(Math.floor(balance / 60) * 60)} 쓸 수 있어요`
              : '지금은 잠겨 있어요'}
      </Muted>

      {native ? (
        <LockedAppList />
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
      {picker.element}
    </Screen>
  );
}

const styles = StyleSheet.create({
  state: { fontSize: 15, marginTop: 2, marginBottom: 20 },
  appRow: { gap: 12, paddingVertical: 10 },
});

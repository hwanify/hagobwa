import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Screen, T } from '@/components/ui';
import { appById } from '@/core/apps';
import { withJosa } from '@/core/josa';
import { repsNeeded } from '@/core/rates';
import { emergencyLeft, EMERGENCY_WAIT_SEC } from '@/core/timebank';
import { closeScreen } from '@/navigation';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

const UNLOCK_SEC = 10 * 60;

/** Stand-in for the lock screen where apps can't really be locked (iOS draws its own, see blocker.ts). */
export default function Blocked() {
  const { app } = useLocalSearchParams<{ app?: string }>();
  const target = appById(app ?? '') ?? appById('youtube')!;
  const bank = useAppStore((s) => s.bank);
  const difficulty = useAppStore((s) => s.difficulty);
  const emergencyUnlock = useAppStore((s) => s.emergencyUnlock);
  const openApp = useAppStore((s) => s.openApp);
  const [wait, setWait] = useState<number | null>(null);

  const left = emergencyLeft(bank, Date.now());
  const reps = repsNeeded(UNLOCK_SEC, 'pushup', difficulty);

  useEffect(() => {
    if (wait === null) return;
    if (wait <= 0) {
      setWait(null);
      if (emergencyUnlock() && openApp(target.id)) {
        router.replace({ pathname: '/session', params: { app: target.id } });
      }
      return;
    }
    const id = setTimeout(() => setWait((w) => (w === null ? null : w - 1)), 1000);
    return () => clearTimeout(id);
  }, [wait, emergencyUnlock, openApp, target.id]);

  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button label="운동하기" onPress={() => router.replace({ pathname: '/workout', params: { back: target.id } })} />
          <Pressable
            accessibilityRole="button"
            disabled={left <= 0 || wait !== null}
            onPress={() => setWait(EMERGENCY_WAIT_SEC)}
            style={{ paddingVertical: 14 }}
          >
            <T style={styles.emergency}>
              {wait !== null ? `${wait}초 뒤에 열려요` : left > 0 ? '비상 5분 열기' : '오늘 비상 해제를 다 썼어요'}
            </T>
          </Pressable>
        </>
      }
    >
      <Pressable accessibilityRole="button" onPress={closeScreen} hitSlop={12} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
        <T style={{ fontSize: 16, fontWeight: '600', color: colors.mute }}>닫기</T>
      </Pressable>
      <View style={styles.center}>
        <T style={styles.title}>{withJosa(target.name, '은/는')}{'\n'}잠겨 있어요</T>
        <T style={styles.sub}>푸시업 {reps}개면 10분 열려요</T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  title: { fontSize: 34, fontWeight: '800', lineHeight: 42, letterSpacing: -0.8 },
  sub: { fontSize: 17, fontWeight: '600', color: colors.mute, marginTop: 12 },
  emergency: { textAlign: 'center', fontWeight: '600', fontSize: 15, color: colors.mute },
});

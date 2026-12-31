import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import {  Platform, StyleSheet, View  } from 'react-native';

import { Button, Num, Screen, T } from '@/components/ui';
import { appById } from '@/core/apps';
import { formatClock } from '@/core/format';
import { goHome } from '@/navigation';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

/**
 * Stand-in for "the user is inside the locked app".
 * On a real device the OS shows the app itself and the native blocker re-locks it;
 * here we show the countdown so the whole loop can be tried in the browser.
 */
export default function Session() {
  const { app } = useLocalSearchParams<{ app?: string }>();
  const target = appById(app ?? '') ?? appById('youtube')!;
  const balance = useAppStore((s) => s.bank.balanceSec);
  const active = useAppStore((s) => s.bank.session);
  const tickSession = useAppStore((s) => s.tickSession);
  const skipAhead = useAppStore((s) => s.skipAhead);
  const closeApp = useAppStore((s) => s.closeApp);

  useEffect(() => {
    const id = setInterval(() => {
      if (tickSession().exhausted) {
        router.replace({ pathname: '/blocked', params: { app: target.id } });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [tickSession, target.id]);

  useEffect(() => {
    if (!active && balance <= 0) router.replace({ pathname: '/blocked', params: { app: target.id } });
  }, [active, balance, target.id]);

  const stop = () => {
    closeApp();
    goHome();
  };

  const skip = () => {
    if (skipAhead(60).exhausted) router.replace({ pathname: '/blocked', params: { app: target.id } });
  };

  return (
    <Screen bg={colors.ink} scroll={false} footer={<Button variant="paper" label="그만 보기" onPress={stop} />}>
      <View style={styles.center}>
        <T style={styles.app}>{target.name} 보는 중</T>
        <Num style={styles.clock}>{formatClock(balance)}</Num>
        <T style={styles.note}>
          {Platform.OS === 'web' ? '체험판이에요. 실제로는 앱이 그대로 열리고, 0이 되면 잠겨요.' : '0이 되면 다시 잠겨요.'}
        </T>
      </View>
      {Platform.OS === 'web' && <Button variant="ghost" label="1분 건너뛰기" onPress={skip} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  app: { color: 'rgba(255,255,255,0.7)', fontSize: 17, fontWeight: '600' },
  clock: { color: colors.white, fontSize: 80, lineHeight: 92, fontWeight: '800', letterSpacing: -3 },
  note: { color: 'rgba(255,255,255,0.5)', fontSize: 13, marginTop: 8, textAlign: 'center' },
});

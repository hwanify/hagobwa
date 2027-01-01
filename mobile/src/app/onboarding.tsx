import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';

import { Button, H1, Muted, Screen, T, Tap } from '@/components/ui';
import { DEFAULT_LOCKED } from '@/core/apps';
import { useLockPicker } from '@/features/lock/LockPicker';
import { blocker } from '@/platform/blocker';
import { useAppStore } from '@/store/app-store';

/**
 * One screen: what the app does, then iOS's permission and app picker. The maximum and the
 * difficulty start at sensible defaults and live in 설정.
 *
 * App Review 5.1.1(iv): the button before the permission prompt stays neutral ("계속"), and
 * after a "no" we say what doesn't work and where to change it, without pleading.
 */
export default function Onboarding() {
  const complete = useAppStore((s) => s.completeOnboarding);
  const goalHours = useAppStore((s) => s.goalHours);
  const native = blocker.kind === 'ios-screentime';
  const picker = useLockPicker();
  const [denied, setDenied] = useState(false);

  const pick = async () => {
    setDenied(!(await picker.open()));
  };
  const finish = () => {
    complete({ goalHours, lockedApps: native ? [] : DEFAULT_LOCKED });
    router.replace({ pathname: '/workout', params: { first: '1' } });
  };

  const picked = native && picker.count > 0;
  const skippable = native && !picked && (denied || picker.closedOnce);

  return (
    <Screen
      footer={
        <>
          {picked ? (
            <Button label={`${picker.count}개 잠그고 시작하기`} onPress={finish} loading={picker.saving} />
          ) : (
            <Button label="계속" onPress={native ? () => void pick() : finish} loading={picker.saving} />
          )}
          {picked && <Button variant="ghost" label="다시 고르기" onPress={() => void pick()} disabled={picker.saving} />}
          {skippable && <Button variant="ghost" label="나중에 고르기" onPress={finish} />}
        </>
      }
    >
      <H1 style={styles.title}>운동한 만큼만{'\n'}앱이 열려요</H1>
      <Muted style={styles.body}>푸시업 1개에 1분. 다 쓰면 다시 잠겨요.</Muted>

      <View style={styles.artWrap}>
        <Image source={require('../../assets/images/guide/pushup-place.jpg')} style={styles.art} resizeMode="contain" />
      </View>

      {denied ? (
        // One line, so the way to Settings stays on screen on a small phone with large text.
        <View style={styles.denied}>
          <T style={styles.note}>스크린타임이 꺼져 있어요.</T>
          <Tap role="link" onPress={() => void Linking.openSettings()} hitSlop={12}>
            <T style={[styles.note, { fontWeight: '700' }]}>설정 열기</T>
          </Tap>
        </View>
      ) : (
        // Said before the picker opens; once apps are picked there is nothing left to explain.
        !picked && (
          <Muted style={styles.note}>
            잠글 앱은 아이폰 스크린타임에서 골라요.{'\n'}어떤 앱을 골랐는지 하고봐는 알 수 없어요.
          </Muted>
        )
      )}
      {picker.element}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 34, lineHeight: 42, marginTop: 40 },
  body: { fontSize: 17, lineHeight: 25, marginTop: 12 },
  // The figure grows with the room left between the text blocks.
  artWrap: { flexGrow: 1, minHeight: 180, maxHeight: 420, marginVertical: 16, overflow: 'hidden' },
  art: { position: 'absolute', width: '100%', height: '100%' },
  note: { fontSize: 15, lineHeight: 22 },
  denied: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
});

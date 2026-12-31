import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Muted, T } from '@/components/ui';
import type { ExerciseId } from '@/core/rates';
import { colors, MAX_WIDTH } from '@/theme';

const STEPS: Record<ExerciseId, { art: number; title: string; body: string }[]> = {
  pushup: [
    { art: require('../../../assets/images/guide/pushup-place.jpg'), title: '폰을 머리 앞에 세워요', body: '50cm쯤 떨어진 바닥에, 화면이 나를 보게.' },
    { art: require('../../../assets/images/guide/pushup-view.jpg'), title: '팔 펴고 1초 멈추면 시작', body: '머리와 양손이 화면에 보여야 해요.' },
  ],
  squat: [
    { art: require('../../../assets/images/guide/squat-place.jpg'), title: '폰을 두세 걸음 앞에 세워요', body: '바닥에, 화면이 나를 보게.' },
    { art: require('../../../assets/images/guide/squat-view.jpg'), title: '바로 서서 1초 멈추면 시작', body: '허벅지가 바닥과 나란할 때까지 앉으면 1회예요.' },
  ],
};

/** First workout of each kind: where the phone goes, then how counting starts. */
export default function SetupGuide({ exercise, visible, onClose }: { exercise: ExerciseId; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const s = STEPS[exercise][step];
  const last = step === STEPS[exercise].length - 1;
  const close = () => {
    setStep(0);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="닫기" onPress={close} style={{ flex: 1 }} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.art}>
            <Image source={s.art} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          </View>
          <T style={styles.title}>{s.title}</T>
          <Muted style={styles.body}>{s.body}</Muted>
          <Button label={last ? '시작하기' : '다음'} onPress={() => (last ? close() : setStep(step + 1))} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: colors.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 24, paddingTop: 20 },
  art: { width: '100%', aspectRatio: 900 / 604 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 8 },
  body: { fontSize: 16, lineHeight: 23, marginTop: 4, marginBottom: 24 },
});

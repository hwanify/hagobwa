import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import type { ExerciseId } from '@/core/rates';
import { colors } from '@/theme';

import { PhonePlacement, StartPose } from './Figures';

const STEPS: Record<ExerciseId, { title: string; body: string }[]> = {
  pushup: [
    { title: '폰을 바닥에 세워요', body: '엎드렸을 때 머리 앞 50cm쯤에 화면이 나를 보게 세워요. 세울 곳이 없으면 물병이나 신발에 기대 두세요.' },
    { title: '머리와 양손이 보이게', body: '엎드려서 화면에 머리, 어깨, 양손이 다 들어오는지 봐요. 옆에서 찍어도 돼요.' },
    { title: '팔 펴고 1초 멈추면 시작', body: '선이 빨갛게 바뀌고 "시작!" 소리가 나면 세기 시작해요. 엎드려 있어도 소리로 알려 줘요.' },
  ],
  squat: [
    { title: '폰을 두세 걸음 앞에', body: '바닥이나 낮은 곳에 화면이 나를 보게 세워요. 세울 곳이 없으면 물병이나 신발에 기대 두세요.' },
    { title: '머리부터 발끝까지 보이게', body: '화면에 온몸이 들어오게 서요. 옆이나 비스듬히 찍어도 돼요.' },
    { title: '바로 서서 1초 멈추면 시작', body: '선이 빨갛게 바뀌고 "시작!" 소리가 나면 세기 시작해요. 허벅지가 바닥과 나란할 만큼 앉아야 1회예요.' },
  ],
};

/** First workout of each kind: three quick cards on where the phone goes and how to start. */
export default function SetupGuide({ exercise, visible, onClose }: { exercise: ExerciseId; visible: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const steps = STEPS[exercise];
  const s = steps[step];
  const last = step === steps.length - 1;
  const close = () => {
    setStep(0);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topRow}>
            <T style={styles.count}>
              {step + 1} / {steps.length}
            </T>
            <Pressable accessibilityRole="button" onPress={close} hitSlop={12}>
              <T style={styles.skip}>건너뛰기</T>
            </Pressable>
          </View>

          <View style={styles.art}>
            {step === 0 ? (
              <PhonePlacement exercise={exercise} ink={colors.ink} accent={colors.red} width={280} />
            ) : (
              <View style={styles.screen}>
                <StartPose exercise={exercise} color={step === 2 ? '#FF5A5F' : 'rgba(255,255,255,0.85)'} size={150} />
              </View>
            )}
          </View>

          <T style={styles.title}>{s.title}</T>
          <T style={styles.body}>{s.body}</T>

          <View style={styles.dots}>
            {steps.map((_, i) => (
              <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
            ))}
          </View>
          <Button label={last ? '시작하기' : '다음'} onPress={() => (last ? close() : setStep(step + 1))} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(22,24,27,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { color: colors.mute, fontWeight: '700', fontSize: 13 },
  skip: { color: colors.mute, fontSize: 13, fontWeight: '600' },
  art: { height: 170, alignItems: 'center', justifyContent: 'center' },
  screen: { width: 150, height: 170, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  body: { fontSize: 15, lineHeight: 22, color: colors.mute },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginVertical: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.red, width: 18 },
});

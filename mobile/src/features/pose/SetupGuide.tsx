import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import type { ExerciseId } from '@/core/rates';
import { colors } from '@/theme';

const ART: Record<ExerciseId, { place: number; view: number }> = {
  pushup: { place: require('../../../assets/images/guide/pushup-place.jpg'), view: require('../../../assets/images/guide/pushup-view.jpg') },
  squat: { place: require('../../../assets/images/guide/squat-place.jpg'), view: require('../../../assets/images/guide/squat-view.jpg') },
};

const STEPS: Record<ExerciseId, { title: string; body: string }[]> = {
  pushup: [
    { title: '폰을 바닥에 세워요', body: '엎드렸을 때 머리 앞 50cm쯤에 화면이 나를 보게 세워요. 세울 곳이 없으면 물병이나 신발에 기대 두세요.' },
    { title: '머리와 양손이 보이게', body: '엎드려서 화면에 머리, 어깨, 양손이 다 들어오는지 봐요. 옆에서 찍어도 돼요.' },
    { title: '팔 펴고 1초 멈추면 시작', body: '몸 위의 선이 빨갛게 바뀌고 진동이 오면 세기 시작해요.' },
  ],
  squat: [
    { title: '폰을 두세 걸음 앞에', body: '바닥이나 낮은 곳에 화면이 나를 보게 세워요. 세울 곳이 없으면 물병이나 신발에 기대 두세요.' },
    { title: '머리부터 발끝까지 보이게', body: '화면에 온몸이 들어오게 서요. 옆이나 비스듬히 찍어도 돼요.' },
    { title: '바로 서서 1초 멈추면 시작', body: '몸 위의 선이 빨갛게 바뀌고 진동이 오면 세기 시작해요. 허벅지가 바닥과 나란할 만큼 앉아야 1회예요.' },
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

          <View style={[styles.art, step === 2 && styles.artCounting]}>
            <Image source={step === 0 ? ART[exercise].place : ART[exercise].view} style={styles.img} resizeMode="cover" />
            {step === 2 && (
              <View style={styles.badge}>
                <T style={styles.badgeText}>세는 중</T>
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
  art: { width: '100%', aspectRatio: 900 / 605, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.ground },
  artCounting: { borderWidth: 3, borderColor: colors.red },
  img: { width: '100%', height: '100%' },
  badge: { position: 'absolute', top: 10, left: 10, backgroundColor: colors.red, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  body: { fontSize: 15, lineHeight: 22, color: colors.mute },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginVertical: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.red, width: 18 },
});

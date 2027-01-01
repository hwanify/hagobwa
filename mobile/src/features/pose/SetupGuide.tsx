import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Muted, T } from '@/components/ui';
import type { ExerciseId } from '@/core/rates';
import { colors, MAX_WIDTH } from '@/theme';

const GUIDE: Record<ExerciseId, { art: number; title: string; body: string }> = {
  pushup: { art: require('../../../assets/images/guide/pushup-place.jpg'), title: '폰을 머리 앞에 세워요', body: '50cm쯤 떨어진 바닥에, 화면이 나를 보게.' },
  squat: { art: require('../../../assets/images/guide/squat-place.jpg'), title: '폰을 두세 걸음 앞에 세워요', body: '바닥에, 화면이 나를 보게.' },
};

/** First workout of each kind: where the phone goes. How counting starts is said on the camera. */
export default function SetupGuide({ exercise, visible, onClose }: { exercise: ExerciseId; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const g = GUIDE[exercise];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="닫기" onPress={onClose} style={{ flex: 1 }} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.art}>
            <Image source={g.art} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          </View>
          <T style={styles.title}>{g.title}</T>
          <Muted style={styles.body}>{g.body}</Muted>
          <Button label="시작하기" onPress={onClose} />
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

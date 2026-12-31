import { Image, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import type { Guide } from '@/core/guide';
import type { ExerciseId } from '@/core/rates';
import { colors } from '@/theme';

import type { CameraStatus } from './types';

/** Start pose outline shown on the camera until counting starts. */
const OUTLINE = {
  pushup: require('../../../assets/images/guide/pushup-outline.png'),
  squat: require('../../../assets/images/guide/squat-outline.png'),
};

/** Why the camera didn't start: turned off in Settings, or anything else. */
export type CameraProblem = 'denied' | 'failed';

/**
 * What sits on the camera picture: while it starts, when it can't, and one direction at a
 * time until counting runs. Nothing while a set goes well.
 */
export function CameraOverlay({
  exercise,
  status,
  problem,
  guide,
  counting,
  top,
  onRetry,
}: {
  exercise: ExerciseId;
  status: CameraStatus;
  problem: CameraProblem;
  guide: Guide | null;
  counting: boolean;
  /** Space taken by the controls above. */
  top: number;
  onRetry: () => void;
}) {
  if (status === 'error') {
    const settings = problem === 'denied' && Platform.OS !== 'web';
    return (
      <View style={styles.cover}>
        <T style={styles.message}>{problem === 'denied' ? '카메라가 꺼져 있어요' : '카메라를 켜지 못했어요'}</T>
        <Pressable accessibilityRole="button" onPress={settings ? () => void Linking.openSettings() : onRetry} style={styles.action}>
          <T style={{ fontSize: 15, fontWeight: '700' }}>{settings ? '설정 열기' : '다시 시도'}</T>
        </Pressable>
      </View>
    );
  }
  if (status !== 'running') {
    return (
      <View style={styles.cover}>
        <T style={styles.message}>카메라 켜는 중</T>
        <T style={styles.sub}>영상은 저장하지 않아요</T>
      </View>
    );
  }
  return (
    <>
      {!counting && (
        <View pointerEvents="none" style={[styles.outlineWrap, { paddingTop: top + 64 }]}>
          <Image source={OUTLINE[exercise]} style={styles.outline} resizeMode="contain" />
        </View>
      )}
      {guide && !guide.ok && (
        <View pointerEvents="none" style={[styles.banner, { top: top + 12 }]}>
          <T style={styles.bannerText}>{guide.title}</T>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  message: { color: colors.white, fontSize: 20, fontWeight: '700' },
  sub: { color: 'rgba(255,255,255,0.6)', fontSize: 15, marginTop: 6 },
  action: { marginTop: 20, backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  outlineWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingBottom: 24 },
  outline: { width: '70%', height: '100%', opacity: 0.45 },
  banner: { position: 'absolute', alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' },
  // Read from the floor or two steps away.
  bannerText: { color: colors.white, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
});

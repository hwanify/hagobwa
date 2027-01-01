import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { T, Tap } from '@/components/ui';
import type { Guide } from '@/core/guide';
import { colors } from '@/theme';

import type { CameraStatus } from './types';

/** Why counting can't start: camera off in Settings, the pose model didn't download, or anything else. */
export type CameraProblem = 'denied' | 'offline' | 'failed';

const PROBLEM: Record<CameraProblem, string> = {
  denied: '카메라가 꺼져 있어요',
  offline: '인터넷 연결을 확인해 주세요',
  failed: '카메라를 켜지 못했어요',
};

/**
 * What sits on the camera picture: while it starts, when it can't, and one direction at a
 * time until counting runs. Nothing while a set goes well.
 */
export function CameraOverlay({
  status,
  problem,
  guide,
  top,
  onRetry,
}: {
  status: CameraStatus;
  problem: CameraProblem;
  guide: Guide | null;
  /** Space taken by the controls above. */
  top: number;
  onRetry: () => void;
}) {
  if (status === 'error') {
    const settings = problem === 'denied' && Platform.OS !== 'web';
    return (
      <View style={styles.cover}>
        <T style={styles.message}>{PROBLEM[problem]}</T>
        <Tap onPress={settings ? () => void Linking.openSettings() : onRetry} style={styles.action}>
          <T style={{ fontSize: 15, fontWeight: '700' }}>{settings ? '설정 열기' : '다시 시도'}</T>
        </Tap>
      </View>
    );
  }
  if (status !== 'running') return <Starting />;
  if (!guide || guide.ok) return null;
  return (
    <View pointerEvents="none" style={[styles.banner, { top: top + 12 }]}>
      <T style={styles.bannerText}>{guide.title}</T>
    </View>
  );
}

/** The first start downloads the pose model, which can take a while: say so once it does. */
function Starting() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={styles.cover}>
      <T style={styles.message}>카메라 켜는 중</T>
      <T style={styles.sub}>{slow ? '처음 한 번은 조금 걸려요' : '영상은 저장하지 않아요'}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  message: { color: colors.white, fontSize: 20, fontWeight: '700' },
  sub: { color: 'rgba(255,255,255,0.6)', fontSize: 15, marginTop: 6 },
  action: { marginTop: 20, backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  banner: { position: 'absolute', alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' },
  // Read from the floor or two steps away.
  bannerText: { color: colors.white, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
});

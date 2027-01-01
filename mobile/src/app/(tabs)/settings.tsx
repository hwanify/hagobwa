import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button, H1, ListRow, Muted, Screen, Segmented, T, Toggle } from '@/components/ui';
import { DIFFICULTIES, rateLabel } from '@/core/rates';
import { clearPicked, hasPicked, tellRemovalBlocked } from '@/features/lock/LockPicker';
import { removalBlock } from '@/core/timebank';
import { ask } from '@/platform/ask';
import { blocker } from '@/platform/blocker';
import { useAppStore } from '@/store/app-store';

const PRIVACY_URL = 'https://hwanify.github.io/hagobwa/privacy/';
const SUPPORT_EMAIL = 'hwanify@gmail.com';

const HOURS = [1, 2, 3, 4].map((h) => ({ id: String(h), label: `${h}시간` }));

/** Opens the mail app with the address, a subject and the app version filled in. */
function mailSupport() {
  const subject = encodeURIComponent('[하고봐] 문의');
  const body = encodeURIComponent(`\n\n---\n${versionText()}`);
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(() => {});
}

function versionText(): string {
  const v = Constants.expoConfig?.version ?? '';
  const ota = Updates.updateId ? ` (${Updates.updateId.slice(0, 8)})` : '';
  return `하고봐 ${v}${ota}`;
}

function open(url: string) {
  WebBrowser.openBrowserAsync(url).catch(() => {});
}

/** Test builds: how the current usage window is doing (start, end, minutes iOS reported). */
function usageDiag(since: number, until: number, charged: number): string {
  const t = (ms: number) => {
    const d = new Date(ms);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const used = since > 0 ? Math.round(blocker.usedSecondsSince(since) / 60) : 0;
  const end = until > 0 ? t(until) : until === 0 ? '없음' : '모름';
  return `창 ${since > 0 ? t(since) : '-'} → ${end} · iOS 보고 ${used}분 · 차감 ${Math.round(charged / 60)}분 · 이벤트 ${blocker.eventCount()}개`;
}

export default function Settings() {
  const s = useAppStore();
  // Hidden test tools: tap the title 7 times.
  const [taps, setTaps] = useState(0);
  const dev = taps >= 7;

  const reset = () => {
    // A reset lifts every lock, so it follows the same rule as taking an app off the list.
    const block = hasPicked() ? removalBlock(useAppStore.getState().bank, Date.now()) : null;
    if (block) return tellRemovalBlocked(block, '초기화할');
    ask('전부 지울까요?', '운동 기록과 설정이 지워지고, 잠근 앱도 모두 풀려요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          // Forget the picked apps first so the reset also lifts every lock.
          clearPicked();
          s.resetAll();
          router.replace('/onboarding');
        },
      },
    ]);
  };

  return (
    <Screen edges={['top']}>
      <Pressable onPress={() => setTaps((n) => n + 1)} accessible={false}>
        <H1 style={{ marginTop: 8 }}>설정</H1>
      </Pressable>

      <T style={styles.label}>최대 충전 시간</T>
      <Segmented options={HOURS} value={String(s.goalHours)} onChange={(h) => s.updateSettings({ goalHours: Number(h) })} />

      <T style={styles.label}>난이도</T>
      <Segmented options={DIFFICULTIES} value={s.difficulty} onChange={(d) => s.updateSettings({ difficulty: d })} />
      <Muted style={styles.hint}>
        푸시업 {rateLabel('pushup', s.difficulty)} · 스쿼트 {rateLabel('squat', s.difficulty)}
      </Muted>

      <View style={{ marginTop: 24 }}>
        <ListRow
          label="횟수 소리로 세기"
          right={<Toggle label="횟수 소리로 세기" value={s.sound} onChange={(sound) => s.updateSettings({ sound })} />}
        />
        <ListRow label="문의하기" onPress={mailSupport} />
        <ListRow label="개인정보처리방침" onPress={() => open(PRIVACY_URL)} />
        <ListRow label="초기화" tone="red" right={null} onPress={reset} />
      </View>

      <Muted style={styles.version}>{versionText()}</Muted>

      {dev && (
        <Button variant="ghost" label="테스트: 남은 시간 0으로" disabled={s.bank.balanceSec <= 0} onPress={s.clearBalance} />
      )}
      {dev && (
        <Button variant="ghost" label={s.labs ? '테스트: 잠그는 시간 숨기기' : '테스트: 잠그는 시간 보이기'} onPress={() => s.updateSettings({ labs: !s.labs })} />
      )}
      {dev && blocker.kind === 'ios-screentime' && (
        <Muted style={{ fontSize: 11 }}>
          {blocker.diagnose()}
          {'\n'}
          {usageDiag(s.blockerSince, s.blockerUntil, s.blockerCharged)}
        </Muted>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: '600', marginTop: 28, marginBottom: 10 },
  hint: { fontSize: 13, marginTop: 8 },
  version: { fontSize: 13, marginTop: 16, marginBottom: 8 },
});

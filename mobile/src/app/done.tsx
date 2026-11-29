import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { Button, Muted, Row, Screen, T } from '@/components/ui';
import { appById } from '@/core/apps';
import { formatDuration } from '@/core/format';
import { EXERCISE_LABEL } from '@/core/rates';
import { streakDays, todayReps } from '@/core/timebank';
import { noteCharge } from '@/features/charge/chargeAnim';
import { closeScreen, goHome } from '@/navigation';
import { successFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

function formatWhen(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Charge result: a workout card (reps, time charged, streak). Home then shows the ring filling.
 *  - Right after a workout: /done?id=<record>&fresh=1[&back=<app>][&added=<sec>]
 *  - From the history list: /done?id=<record>
 */
export default function Done() {
  const p = useLocalSearchParams<{ id?: string; fresh?: string; back?: string; added?: string; first?: string }>();
  const fresh = p.fresh === '1';
  const bank = useAppStore((s) => s.bank);
  const openApp = useAppStore((s) => s.openApp);
  const record = bank.workouts.find((w) => w.id === p.id);
  const backApp = fresh && p.back ? appById(p.back) : undefined;
  const [shareNote, setShareNote] = useState('');

  useEffect(() => {
    if (!fresh) return;
    successFeedback();
    // Home shows the remaining time filling up from where it was.
    const r = useAppStore.getState().bank.workouts.find((w) => w.id === p.id);
    if (r) {
      const add = p.added !== undefined ? Number(p.added) : r.earnedSec;
      noteCharge(Math.max(0, useAppStore.getState().bank.balanceSec - add), add);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  if (!record) {
    return (
      <Screen footer={<Button label="닫기" onPress={closeScreen} />}>
        <Muted style={{ marginTop: 40, textAlign: 'center' }}>이 충전 기록을 찾을 수 없어요.</Muted>
      </Screen>
    );
  }

  const added = p.added !== undefined ? Number(p.added) : record.earnedSec;
  const capped = fresh && added < record.earnedSec;
  const now = Date.now();
  const streak = streakDays(bank, now);
  const dayReps = todayReps(bank, record.at);

  const share = async () => {
    const message = `${EXERCISE_LABEL[record.exercise]} ${record.reps}회 · ${formatDuration(record.earnedSec)} 충전 · 🔥 ${streak}일 연속 #하고봐`;
    try {
      await Share.share({ message });
    } catch {
      setShareNote('이 기기에서는 공유를 열 수 없어요.');
    }
  };

  const goBackToApp = () => {
    if (backApp && openApp(backApp.id)) router.replace({ pathname: '/session', params: { app: backApp.id } });
    else goHome();
  };

  const footer = fresh ? (
    backApp ? (
      <Button label={`${backApp.name} 보러 가기`} onPress={goBackToApp} icon={<Ionicons name="arrow-forward" size={18} color={colors.white} />} />
    ) : (
      <Button label="홈으로" onPress={goHome} />
    )
  ) : (
    <Button variant="paper" label="닫기" onPress={closeScreen} />
  );

  return (
    <Screen footer={footer} bg={colors.ink} scroll={false}>
      <StatusBar style="light" />
      <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
        <T style={styles.date}>{formatWhen(record.at)}</T>
        {fresh ? (
          <T style={styles.logo}>
            하고봐<T style={[styles.logo, { color: colors.red }]}>.</T>
          </T>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={10}>
            <Ionicons name="close" size={24} color="rgba(247,247,243,0.7)" />
          </Pressable>
        )}
      </Row>

      {/* The whole screen is the workout card: what was done, and the time it bought. */}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <T style={styles.kind}>{EXERCISE_LABEL[record.exercise]}</T>
        <T style={styles.reps} numberOfLines={1} adjustsFontSizeToFit>
          {record.reps}
          <T style={styles.repsUnit}>회</T>
        </T>
        <T style={styles.gain}>+{formatDuration(record.earnedSec)} 충전</T>
        {capped && <T style={styles.note}>최대 충전량이 꽉 차서 {formatDuration(added)}만 쌓였어요.</T>}
      </View>

      <Row style={styles.stats}>
        <View style={{ flex: 1 }}>
          <T style={styles.statLabel}>{fresh ? '오늘 운동' : '그날 운동'}</T>
          <T style={styles.statValue}>{dayReps}회</T>
        </View>
        <View style={styles.divider} />
        <View style={{ flex: 1, paddingLeft: 20 }}>
          <T style={styles.statLabel}>연속</T>
          <T style={styles.statValue}>🔥 {streak}일</T>
        </View>
      </Row>

      <Pressable accessibilityRole="button" onPress={share} hitSlop={8} style={styles.share}>
        <Ionicons name="share-outline" size={17} color={colors.paper} />
        <T style={{ fontWeight: '700', fontSize: 15, color: colors.paper }}>친구에게 자랑하기</T>
      </Pressable>
      {shareNote ? <T style={[styles.note, { textAlign: 'center' }]}>{shareNote}</T> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  date: { color: 'rgba(247,247,243,0.55)', fontSize: 14, fontWeight: '700' },
  logo: { color: colors.paper, fontSize: 20, fontWeight: '900' },
  kind: { color: 'rgba(247,247,243,0.8)', fontSize: 20, fontWeight: '700' },
  reps: { color: colors.paper, fontSize: 150, fontWeight: '800', letterSpacing: -7, lineHeight: 150 },
  repsUnit: { color: 'rgba(247,247,243,0.55)', fontSize: 44, fontWeight: '700', letterSpacing: 0 },
  gain: { color: '#FF6B6F', fontSize: 26, fontWeight: '800', marginTop: -6 },
  note: { color: 'rgba(247,247,243,0.6)', fontSize: 12, marginTop: 8 },
  stats: { paddingTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(247,247,243,0.2)' },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: 'rgba(247,247,243,0.2)' },
  statLabel: { color: 'rgba(247,247,243,0.55)', fontSize: 13, fontWeight: '600' },
  statValue: { color: colors.paper, fontSize: 24, fontWeight: '800', marginTop: 4 },
  share: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 22, paddingVertical: 10 },
});

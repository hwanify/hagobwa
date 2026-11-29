import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Button, Card, Mono, Muted, Row, Screen, T } from '@/components/ui';
import { appById } from '@/core/apps';
import { formatDuration, minutesOf } from '@/core/format';
import { EXERCISE_LABEL } from '@/core/rates';
import { capFor, streakDays, todayReps } from '@/core/timebank';
import { closeScreen, goHome } from '@/navigation';
import { successFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';
import { colors, radius } from '@/theme';

function formatWhen(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Charge result: the reps first, then the time they bought on the balance ring.
 *  - Right after a workout: /done?id=<record>&fresh=1[&back=<app>][&added=<sec>]
 *  - From the history list: /done?id=<record>
 */
export default function Done() {
  const p = useLocalSearchParams<{ id?: string; fresh?: string; back?: string; added?: string; first?: string }>();
  const fresh = p.fresh === '1';
  const bank = useAppStore((s) => s.bank);
  const openApp = useAppStore((s) => s.openApp);
  const goalHours = useAppStore((s) => s.goalHours);
  const record = bank.workouts.find((w) => w.id === p.id);
  const backApp = fresh && p.back ? appById(p.back) : undefined;
  const [shareNote, setShareNote] = useState('');

  useEffect(() => {
    if (fresh) successFeedback();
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
    <Button variant="quiet" label="닫기" onPress={closeScreen} />
  );

  return (
    <Screen footer={footer}>
      <Row style={{ justifyContent: 'space-between', marginTop: 16 }}>
        <Muted style={{ fontWeight: '600' }}>{fresh ? (p.first === '1' ? '첫 충전 완료' : '충전 완료') : `충전 기록 · ${formatWhen(record.at)}`}</Muted>
        {!fresh && (
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={10}>
            <Ionicons name="close" size={22} color={colors.mute} />
          </Pressable>
        )}
      </Row>

      {/* What you did is the headline; the time it bought sits under it. */}
      <View style={{ alignItems: 'center', marginTop: 20 }}>
        <Muted style={{ fontSize: 16, fontWeight: '700' }}>{EXERCISE_LABEL[record.exercise]}</Muted>
        <Mono style={styles.reps}>
          {record.reps}
          <T style={styles.repsUnit}>회</T>
        </Mono>
        <View style={styles.pill}>
          <T style={styles.pillText}>+{formatDuration(record.earnedSec)} 충전</T>
        </View>
        {capped && <Muted style={{ fontSize: 12, marginTop: 8 }}>최대 충전량이 꽉 차서 {formatDuration(added)}만 쌓였어요.</Muted>}
      </View>

      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <ChargeRing before={fresh ? Math.max(0, bank.balanceSec - added) : 0} after={bank.balanceSec} cap={capFor(goalHours)}>
          <Muted style={{ fontSize: 12, fontWeight: '600' }}>남은 시간</Muted>
          <Mono style={{ fontSize: 44, letterSpacing: -1 }}>
            {minutesOf(bank.balanceSec)}
            <T style={{ fontSize: 18, fontWeight: '700' }}>분</T>
          </Mono>
          <Muted style={{ fontSize: 11 }}>최대 {goalHours}시간</Muted>
        </ChargeRing>
      </View>

      <Row style={{ gap: 8, marginTop: 24 }}>
        <Card style={{ flex: 1 }}>
          <Muted style={{ fontSize: 12 }}>{fresh ? '오늘 운동' : '그날 운동'}</Muted>
          <T style={styles.stat}>{dayReps}회</T>
        </Card>
        <Card style={{ flex: 1 }}>
          <Muted style={{ fontSize: 12 }}>연속</Muted>
          <T style={styles.stat}>🔥 {streak}일</T>
        </Card>
      </Row>

      <Pressable accessibilityRole="button" onPress={share} hitSlop={8} style={styles.share}>
        <Ionicons name="share-outline" size={16} color={colors.ink} />
        <T style={{ fontWeight: '700', fontSize: 15 }}>친구에게 자랑하기</T>
      </Pressable>
      {shareNote ? <Muted style={{ marginTop: 6, fontSize: 12, textAlign: 'center' }}>{shareNote}</Muted> : null}
    </Screen>
  );
}

/** The balance ring: what was already there in light red, this charge filling in after it in red. */
function ChargeRing({ before, after, cap, children }: { before: number; after: number; cap: number; children: ReactNode }) {
  const size = 190;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = (v: number) => Math.max(0, Math.min(1, v / Math.max(1, cap)));
  const [shown, setShown] = useState(ratio(before));
  useEffect(() => {
    // Fill up from the old balance to the new one.
    const from = ratio(before);
    const to = ratio(after);
    if (to <= from) return setShown(to);
    const start = Date.now();
    const id = setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / 900);
      setShown(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t >= 1) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [before, after, cap]);
  const arc = (v: number, color: string) => (
    <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - v)} />
  );
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.dim} strokeWidth={stroke} fill="none" />
        {shown > 0 && arc(shown, colors.red)}
        {ratio(before) > 0 && arc(Math.min(shown, ratio(before)), '#F2A7A9')}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  reps: { fontSize: 96, letterSpacing: -4, lineHeight: 104, color: colors.ink },
  repsUnit: { fontSize: 32, fontWeight: '700', color: colors.mute, letterSpacing: 0 },
  pill: { marginTop: 10, backgroundColor: 'rgba(224,69,74,0.12)', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  pillText: { color: colors.red, fontWeight: '800', fontSize: 16 },
  stat: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  share: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18, paddingVertical: 8 },
});

import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { MonthCalendar, WeekBars } from '@/components/charts';
import { BigNum, Chevron, Divider, H1, Muted, Num, Row, Screen, Segmented, T, Tap } from '@/components/ui';
import { addDays, startOfDay, startOfWeek, WEEKDAY_LABELS } from '@/core/dates';
import { formatDuration } from '@/core/format';
import { EXERCISE_LABEL } from '@/core/rates';
import { dailyTotals, dayLogs, exerciseTotals, usageBetween, type DayLog, type WorkoutRecord } from '@/core/timebank';
import { openCharge } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

type Period = 'today' | 'week' | 'month' | 'all';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: '오늘' },
  { id: 'week', label: '이번 주' },
  { id: 'month', label: '이번 달' },
  { id: 'all', label: '전체' },
];

function dayTitle(day: number, today: number): string {
  if (day === today) return '오늘';
  if (day === addDays(today, -1)) return '어제';
  const d = new Date(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAY_LABELS[(d.getDay() + 6) % 7]}요일`;
}

function timeOf(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "푸시업 15회 · 스쿼트 20회", only what was done. */
function splitText(pushup: number, squat: number): string {
  return [pushup > 0 && `푸시업 ${pushup}회`, squat > 0 && `스쿼트 ${squat}회`].filter(Boolean).join(' · ');
}

/** The period's total, what it was made of, and the time it bought next to the time used. */
function Summary({ pushup, squat, earnedSec, usedSec }: { pushup: number; squat: number; earnedSec: number; usedSec: number }) {
  const total = pushup + squat;
  return (
    <View style={{ marginTop: 28 }}>
      <BigNum value={total.toLocaleString('ko-KR')} unit="회" size={56} color={total === 0 ? colors.faint : undefined} />
      {/* With one kind of exercise the split would only repeat the total. */}
      {pushup > 0 && squat > 0 && <Muted style={{ fontSize: 15 }}>{splitText(pushup, squat)}</Muted>}
      <Row style={{ marginTop: 20, gap: 32 }}>
        <Figure label="충전" sec={earnedSec} />
        <Figure label="사용" sec={usedSec} />
      </Row>
    </View>
  );
}

function Figure({ label, sec }: { label: string; sec: number }) {
  return (
    <Row style={{ gap: 8 }}>
      <Muted style={{ fontSize: 15 }}>{label}</Muted>
      <Num style={{ fontSize: 15 }}>{formatDuration(Math.floor(sec / 60) * 60)}</Num>
    </Row>
  );
}

/** One workout: time, what was done, the time it earned. Opens its 충전 screen. */
function RecordRow({ w, today }: { w: WorkoutRecord; today: number }) {
  return (
    <Tap
      label={`${dayTitle(startOfDay(w.at), today)} ${timeOf(w.at)} ${EXERCISE_LABEL[w.exercise]} ${w.reps}회, ${formatDuration(w.earnedSec)} 충전`}
      onPress={() => openCharge(w.id)}
      style={styles.record}
    >
      <Num style={styles.recordTime}>{timeOf(w.at)}</Num>
      <T style={{ flex: 1, fontSize: 16, fontWeight: '600' }}>
        {EXERCISE_LABEL[w.exercise]} {w.reps}회
      </T>
      <Num style={{ fontSize: 15, fontWeight: '600', color: colors.mute }}>+{formatDuration(w.earnedSec)}</Num>
      <Chevron />
    </Tap>
  );
}

function Records({ log, today }: { log: DayLog; today: number }) {
  return (
    <>
      {log.workouts.map((w, i) => (
        <View key={w.id}>
          {i > 0 && <Divider />}
          <RecordRow w={w} today={today} />
        </View>
      ))}
    </>
  );
}

export default function Stats() {
  const now = useNow(60_000);
  const bank = useAppStore((s) => s.bank);
  const [period, setPeriod] = useState<Period>('today');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);

  const nowDate = new Date(now);
  const weekStart = startOfWeek(now);
  const monthStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();
  const monthDays = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
  const from = period === 'today' ? today : period === 'week' ? weekStart : period === 'month' ? monthStart : 0;
  const totals = exerciseTotals(bank, from, tomorrow);

  let body: ReactNode;
  if (period === 'week') {
    body = <WeekBars days={dailyTotals(bank, weekStart, 7)} today={today} />;
  } else if (period === 'month') {
    const month = dailyTotals(bank, monthStart, monthDays);
    const selected = selectedDay ?? today;
    const day = month.find((d) => d.day === selected);
    body = (
      <>
        <MonthCalendar days={month} today={today} selected={selected} onSelect={(d) => setSelectedDay(d.day)} />
        {day && (
          <Row style={styles.dayLine}>
            <T style={{ fontSize: 15, fontWeight: '700' }}>{dayTitle(day.day, today)}</T>
            <Muted style={{ fontSize: 15 }}>{splitText(day.pushup, day.squat) || '쉰 날'}</Muted>
          </Row>
        )}
      </>
    );
  } else {
    const logs = dayLogs(bank, from, tomorrow);
    body = (
      <View style={{ gap: 24 }}>
        {logs.map((log) => (
          <View key={log.day}>
            {period === 'all' && <Muted style={styles.dayHead}>{dayTitle(log.day, today)}</Muted>}
            <Records log={log} today={today} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <Screen edges={['top']}>
      <H1 style={{ marginTop: 8, marginBottom: 16 }}>기록</H1>
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />
      <Summary
        pushup={totals.pushup.reps}
        squat={totals.squat.reps}
        earnedSec={totals.pushup.earnedSec + totals.squat.earnedSec}
        usedSec={usageBetween(bank, from, tomorrow)}
      />
      <View style={{ marginTop: 32 }}>{body}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  record: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16 },
  // At least this wide so the times line up; wider when the phone's text is set large.
  recordTime: { minWidth: 48, fontSize: 15, fontWeight: '600', color: colors.mute },
  dayHead: { fontSize: 13, fontWeight: '600' },
  dayLine: { justifyContent: 'space-between', marginTop: 24 },
});

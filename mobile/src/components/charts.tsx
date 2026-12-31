import { Pressable, StyleSheet, View } from 'react-native';

import { Muted, Num, T } from '@/components/ui';
import { WEEKDAY_LABELS } from '@/core/dates';
import type { DayTotal } from '@/core/timebank';
import { colors } from '@/theme';

/** Reps in a day → how red its calendar square is. One hue, light → dark. */
const HEAT = ['transparent', '#F9D5D6', '#F2A3A6', colors.red, '#A82A30'];

function heatLevel(reps: number): number {
  if (reps <= 0) return 0;
  if (reps < 20) return 1;
  if (reps < 35) return 2;
  if (reps < 50) return 3;
  return 4;
}

/** This week, one row per weekday (Mon..Sun). One red for every bar: in the month view next door the shade means how many reps. */
export function WeekBars({ days, today }: { days: DayTotal[]; today: number }) {
  const max = Math.max(1, ...days.map((d) => d.pushup + d.squat));
  return (
    <View>
      {days.map((d, i) => {
        const total = d.pushup + d.squat;
        const isToday = d.day === today;
        return (
          <View
            key={d.day}
            accessible
            accessibilityLabel={`${WEEKDAY_LABELS[i]}요일 푸시업 ${d.pushup}회 스쿼트 ${d.squat}회`}
            style={styles.weekRow}
          >
            <T style={[styles.weekDay, isToday && { color: colors.ink, fontWeight: '800' }]}>{WEEKDAY_LABELS[i]}</T>
            <View style={{ flex: 1 }}>
              {total > 0 && (
                <View style={[styles.weekBar, { width: `${(total / max) * 100}%`, backgroundColor: colors.red }]} />
              )}
            </View>
            <Num style={styles.weekTotal}>{total || ''}</Num>
          </View>
        );
      })}
    </View>
  );
}

/** The month as a calendar: the more reps, the redder the day. Tap a past day to pick it. */
export function MonthCalendar({
  days,
  today,
  selected,
  onSelect,
}: {
  days: DayTotal[];
  today: number;
  selected: number;
  onSelect: (d: DayTotal) => void;
}) {
  const first = new Date(days[0]?.day ?? today);
  const lead = (first.getDay() + 6) % 7;
  const cells: (DayTotal | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <View style={{ gap: 4 }}>
      <View style={styles.calRow}>
        {WEEKDAY_LABELS.map((w) => (
          <Muted key={w} style={styles.calHead}>
            {w}
          </Muted>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.calRow}>
          {week.map((d, di) => {
            if (!d) return <View key={di} style={styles.calSlot} />;
            const total = d.pushup + d.squat;
            const level = heatLevel(total);
            const future = d.day > today;
            const n = new Date(d.day).getDate();
            return (
              <Pressable
                key={di}
                accessibilityRole="button"
                accessibilityLabel={`${n}일 ${total}회`}
                accessibilityState={{ selected: selected === d.day, disabled: future }}
                disabled={future}
                onPress={() => onSelect(d)}
                style={styles.calSlot}
              >
                <View style={[styles.calDay, { backgroundColor: HEAT[level] }, selected === d.day && styles.calSelected]}>
                  <Num
                    style={[
                      styles.calNum,
                      { color: level >= 3 ? colors.white : future ? colors.faint : level > 0 ? colors.ink : colors.mute },
                      d.day === today && { fontWeight: '800' },
                      d.day === today && level === 0 && { color: colors.red },
                    ]}
                  >
                    {n}
                  </Num>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 40 },
  weekDay: { width: 18, fontSize: 15, fontWeight: '600', color: colors.mute },
  weekBar: { height: 12, borderRadius: 3 },
  weekTotal: { width: 34, textAlign: 'right', fontSize: 15 },
  calRow: { flexDirection: 'row' },
  calHead: { flex: 1, textAlign: 'center', fontSize: 13, marginBottom: 4 },
  calSlot: { flex: 1, alignItems: 'center' },
  calDay: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  calSelected: { borderWidth: 2, borderColor: colors.ink },
  calNum: { fontSize: 15, fontWeight: '600' },
});

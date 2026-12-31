import { Pressable, StyleSheet, View } from 'react-native';

import { Muted, Num, T } from '@/components/ui';
import { WEEKDAY_LABELS } from '@/core/dates';
import type { DayTotal } from '@/core/timebank';
import { colors } from '@/theme';

/** This week, one row per weekday (Mon..Sun). */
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

/** The month as a calendar: days with a workout in bold, the rest faint. Tap a past day to pick it. */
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
    <View>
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
            const future = d.day > today;
            const picked = selected === d.day;
            const n = new Date(d.day).getDate();
            return (
              <Pressable
                key={di}
                accessibilityRole="button"
                accessibilityLabel={`${n}일 ${total}회`}
                accessibilityState={{ selected: picked, disabled: future }}
                disabled={future}
                onPress={() => onSelect(d)}
                style={styles.calSlot}
              >
                <View style={[styles.calDay, picked && { backgroundColor: colors.ink }]}>
                  <T
                    style={[
                      styles.calNum,
                      total > 0 ? { fontWeight: '700' } : { color: colors.faint },
                      d.day === today && { color: colors.red, fontWeight: '700' },
                      picked && { color: colors.white },
                    ]}
                  >
                    {n}
                  </T>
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
  calSlot: { flex: 1, alignItems: 'center', paddingVertical: 5 },
  calDay: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  calNum: { fontSize: 16, fontWeight: '500' },
});

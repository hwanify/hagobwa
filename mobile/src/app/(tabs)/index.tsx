import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppTile, Button, Divider, Muted, Num, Ring, Row, Screen, T } from "@/components/ui";
import { BarbellIcon } from "@/components/tab-icons";
import { appById, type AppId } from "@/core/apps";
import { addDays, startOfWeek } from "@/core/dates";
import { formatDuration, minutesOf } from "@/core/format";
import { capFor, streakDays, todayReps, usageBetween } from "@/core/timebank";
import { takeCharge } from "@/features/charge/chargeAnim";
import { EmergencyUnlock } from "@/features/lock/EmergencyUnlock";
import { useLockPicker } from "@/features/lock/LockPicker";
import { blocker } from "@/platform/blocker";
import { useAppStore, useNow } from "@/store/app-store";
import { colors } from "@/theme";

export default function Home() {
  const now = useNow(30_000);
  const bank = useAppStore((s) => s.bank);
  const goalHours = useAppStore((s) => s.goalHours);
  const locked = useAppStore((s) => s.lockedApps);
  const openApp = useAppStore((s) => s.openApp);

  const balance = bank.balanceSec;
  // Right after a charge: the ring and minutes count up from the old balance.
  const [fill, setFill] = useState<{ fromSec: number; addedSec: number; t: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useFocusEffect(
    useCallback(() => {
      const c = takeCharge();
      if (!c) return;
      const start = Date.now();
      setFill({ ...c, t: 0 });
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => {
        const t = Math.min(1, (Date.now() - start - 250) / 1200);
        setFill((f) => (f ? { ...f, t: Math.max(0, t) } : f));
        if (t >= 1 && timer.current) clearInterval(timer.current);
      }, 16);
    }, []),
  );
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);
  useEffect(() => {
    if (!fill || fill.t < 1) return;
    const id = setTimeout(() => setFill(null), 2500);
    return () => clearTimeout(id);
  }, [fill]);
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  const shown = fill && fill.t < 1 ? fill.fromSec + (balance - fill.fromSec) * ease(fill.t) : balance;
  const streak = streakDays(bank, now);
  const reps = todayReps(bank, now);
  const week = startOfWeek(now);
  const weekUsed = usageBetween(bank, week, addDays(week, 7));

  const onApp = (id: AppId) => {
    if (openApp(id)) router.push({ pathname: "/session", params: { app: id } });
    else router.push({ pathname: "/blocked", params: { app: id } });
  };

  const native = blocker.kind === "ios-screentime";

  return (
    <Screen
      edges={["top"]}
      footer={
        <Button
          label="운동하고 충전하기"
          icon={<BarbellIcon color={colors.white} size={20} />}
          onPress={() => router.push("/workout")}
        />
      }
    >
      <Row style={{ justifyContent: "space-between" }}>
        <T style={styles.logo}>
          하고봐<T style={[styles.logo, { color: colors.red }]}>.</T>
        </T>
        {streak > 0 && (
          <Row style={{ gap: 3 }}>
            <Ionicons name="flame" size={15} color={colors.red} />
            <Num style={{ fontSize: 14, fontWeight: "700" }}>{streak}일 연속</Num>
          </Row>
        )}
      </Row>

      <View style={{ alignItems: "center", marginTop: 28 }}>
        {native ? <NativeStatusLine open={balance >= 60} /> : <StatusLine open={balance > 0} />}
        <View style={{ marginTop: 14 }}>
          <Ring ratio={shown / capFor(goalHours)} size={224} stroke={12}>
            <Num style={styles.minutes}>
              {minutesOf(shown)}
              <T style={styles.minutesUnit}>분</T>
            </Num>
            {fill ? (
              <Num style={{ fontSize: 14, fontWeight: "800", color: colors.red, marginTop: 2 }}>
                +{formatDuration(fill.addedSec)} 충전
              </Num>
            ) : (
              <Muted style={{ fontSize: 13, marginTop: 2 }}>
                {balance > 0 ? "남았어요" : "운동하면 채워져요"}
              </Muted>
            )}
          </Ring>
        </View>
        <Muted style={styles.summary}>
          {reps > 0 ? `오늘 ${reps}회 운동` : "오늘은 아직 운동 전이에요"}
          {weekUsed > 0 ? ` · 이번 주 ${formatDuration(weekUsed)} 사용` : ""}
        </Muted>
      </View>

      {native ? (
        <NativeLockStatus open={balance >= 60} />
      ) : (
        <View style={{ marginTop: 36 }}>
          <Row style={{ justifyContent: "space-between", marginBottom: 2 }}>
            <T style={styles.section}>잠긴 앱 {locked.length}</T>
            <Muted style={{ fontSize: 12 }}>눌러서 열어보기</Muted>
          </Row>
          {locked.length === 0 ? (
            <Muted style={{ paddingVertical: 12 }}>설정에서 잠글 앱을 골라 주세요.</Muted>
          ) : (
            locked.map((id, i) => {
              const app = appById(id);
              const open = balance > 0;
              return (
                <View key={id}>
                  {i > 0 && <Divider />}
                  <Pressable accessibilityRole="button" onPress={() => onApp(id)} style={styles.appRow}>
                    <AppTile appId={id} size={34} />
                    <T style={{ flex: 1, fontSize: 15, fontWeight: "600" }}>{app?.name ?? id}</T>
                    <Ionicons
                      name={open ? "lock-open-outline" : "lock-closed"}
                      size={18}
                      color={open ? colors.mute : colors.red}
                    />
                  </Pressable>
                </View>
              );
            })
          )}
          <Muted style={{ fontSize: 12, lineHeight: 18, marginTop: 16 }}>{blocker.description}</Muted>
        </View>
      )}
    </Screen>
  );
}

/** One line above the ring: can the locked apps be opened right now? */
function StatusLine({ open, none }: { open: boolean; none?: boolean }) {
  const text = none ? "잠근 앱이 없어요" : open ? "열려 있어요" : "잠겨 있어요";
  const tone = none ? colors.mute : open ? colors.ink : colors.red;
  return (
    <Row style={{ gap: 6 }}>
      <View style={[styles.dot, { backgroundColor: tone }]} />
      <T style={{ fontSize: 14, fontWeight: "700", color: tone }}>{text}</T>
    </Row>
  );
}

function NativeStatusLine({ open }: { open: boolean }) {
  const picker = useLockPicker();
  return <StatusLine open={open} none={picker.count === 0} />;
}

/** iOS: a compact lock summary; the 잠금 tab has the list, editing and emergency unlock. */
function NativeLockStatus({ open }: { open: boolean }) {
  const picker = useLockPicker();
  const locked = !open && picker.count > 0;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/lock')} style={styles.lockRow}>
        <Ionicons name={locked ? 'lock-closed' : 'lock-open-outline'} size={20} color={locked ? colors.red : colors.mute} />
        <View style={{ flex: 1 }}>
          <T style={{ fontSize: 15, fontWeight: '700' }}>
            {picker.count === 0 ? '잠근 앱이 없어요' : `잠긴 앱 ${picker.count} · ${locked ? '잠겨 있어요' : '열려 있어요'}`}
          </T>
          <Muted style={{ fontSize: 12 }}>
            {picker.count === 0 ? '눌러서 잠글 앱을 골라 주세요' : locked ? '운동하고 충전하면 열려요' : '충전한 시간을 다 쓰면 다시 잠겨요'}
          </Muted>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.mute} />
      </Pressable>
      {locked && <EmergencyUnlock />}
    </>
  );
}

const styles = StyleSheet.create({
  logo: { fontSize: 24, fontWeight: "900", letterSpacing: -1 },
  minutes: { fontSize: 64, fontWeight: "800", letterSpacing: -2.5, lineHeight: 68 },
  minutesUnit: { fontSize: 22, fontWeight: "700", letterSpacing: -0.5 },
  summary: { fontSize: 13, marginTop: 18, textAlign: "center" },
  section: { fontSize: 15, fontWeight: "700" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  appRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  lockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 36,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
});

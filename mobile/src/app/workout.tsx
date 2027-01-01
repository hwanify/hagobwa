import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Row, Segmented, T, Tap } from '@/components/ui';
import { formatDuration } from '@/core/format';
import { withJosa } from '@/core/josa';
import { earnedSeconds, EXERCISES, type ExerciseId } from '@/core/rates';
import { capFor } from '@/core/timebank';
import PoseCamera from '@/features/pose/PoseCamera';
import SetupGuide from '@/features/pose/SetupGuide';
import type { CameraStatus } from '@/features/pose/types';
import { closeScreen, goHome } from '@/navigation';
import { preloadCounts, releaseCounts, sayCount, tapFeedback } from '@/platform/feedback';
import { ask } from '@/platform/ask';
import { useHoldUpdates } from '@/platform/updates';
import { useAppStore } from '@/store/app-store';
import { colors, MAX_WIDTH } from '@/theme';

export default function Workout() {
  const params = useLocalSearchParams<{ back?: string; first?: string }>();
  const first = params.first === '1';
  const back = params.back ?? '';

  const difficulty = useAppStore((s) => s.difficulty);
  const sound = useAppStore((s) => s.sound);
  const update = useAppStore((s) => s.updateSettings);
  const logWorkout = useAppStore((s) => s.logWorkout);
  const balanceSec = useAppStore((s) => s.bank.balanceSec);
  const goalHours = useAppStore((s) => s.goalHours);
  const guideSeen = useAppStore((s) => s.guideSeen);

  const [exercise, setExercise] = useState<ExerciseId>('pushup');
  const [count, setCount] = useState(0);
  const insets = useSafeAreaInsets();
  // Each rep nudges the number once.
  const [scale] = useState(() => new Animated.Value(1));
  const [camera, setCamera] = useState<CameraStatus>('idle');
  // First time with each exercise: where the phone goes and how to start. "?" shows it again.
  const [guideOpen, setGuideOpen] = useState(() => !guideSeen.includes('pushup'));
  const closeGuide = () => {
    setGuideOpen(false);
    if (!useAppStore.getState().guideSeen.includes(exercise)) update({ guideSeen: [...useAppStore.getState().guideSeen, exercise] });
  };

  // The phone sits on the floor untouched during a set: don't let the screen lock,
  // and don't let an app update restart in the middle of counting.
  useKeepAwake();
  useHoldUpdates();

  const countRef = useRef(0);
  const live = useRef({ sound });
  live.current = { sound };
  useEffect(() => {
    preloadCounts();
    return releaseCounts;
  }, []);
  const finishedRef = useRef(false);

  const addRep = useCallback(() => {
    if (finishedRef.current) return;
    const n = countRef.current + 1;
    countRef.current = n;
    setCount(n);
    scale.setValue(1.12);
    Animated.timing(scale, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    tapFeedback();
    if (live.current.sound) sayCount(n);
  }, [scale]);

  const finish = useCallback(() => {
    const reps = countRef.current;
    if (reps <= 0 || finishedRef.current || earnedSeconds(exercise, reps, difficulty) === 0) return;
    const saved = logWorkout(exercise, reps);
    if (!saved) return;
    finishedRef.current = true;
    router.replace({
      pathname: '/done',
      params: { id: saved.id, fresh: '1', added: String(saved.earnedSec), back, first: first ? '1' : '' },
    });
  }, [back, difficulty, exercise, first, logWorkout]);

  const reset = () => {
    countRef.current = 0;
    setCount(0);
  };

  const leave = () => {
    if (first) goHome();
    else closeScreen();
  };

  // What the button will really add: the reps' worth, but no more than the bank has room for.
  const worth = earnedSeconds(exercise, count, difficulty);
  const room = Math.max(0, capFor(goalHours) - balanceSec);
  const gainPreview = Math.floor(Math.min(worth, room) / 60) * 60;
  // With the bank full the workout is still kept (today's count, the streak), but adds no time.
  const full = room < 60;

  // Counted reps are only kept by charging: ask before throwing them away.
  const close = () => {
    if (count === 0) return leave();
    if (gainPreview > 0) {
      ask(`${count}회 했어요`, `나가기 전에 ${withJosa(formatDuration(gainPreview), '을/를')} 충전할 수 있어요.`, [
        { text: '계속하기', style: 'cancel' },
        { text: '그냥 나가기', style: 'destructive', onPress: leave },
        { text: '충전하고 나가기', onPress: finish },
      ]);
    } else if (full && worth > 0) {
      // Nothing to charge with the bank full, but the workout can still be kept.
      ask(`${count}회 했어요`, '나가기 전에 기록할 수 있어요.', [
        { text: '계속하기', style: 'cancel' },
        { text: '그냥 나가기', style: 'destructive', onPress: leave },
        { text: '기록하고 나가기', onPress: finish },
      ]);
    } else {
      ask('나갈까요?', `지금까지 한 ${count}회는 사라져요.`, [
        { text: '계속하기', style: 'cancel' },
        { text: '나가기', style: 'destructive', onPress: leave },
      ]);
    }
  };

  const switchExercise = (e: ExerciseId) => {
    if (e === exercise) return;
    const go = () => {
      setExercise(e);
      reset();
      if (!useAppStore.getState().guideSeen.includes(e)) setGuideOpen(true);
    };
    if (count === 0) return go();
    ask('종목을 바꿀까요?', `지금까지 한 ${count}회는 사라져요.`, [
      { text: '취소', style: 'cancel' },
      { text: '바꾸기', style: 'destructive', onPress: go },
    ]);
  };

  const top = insets.top + 8;

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        <PoseCamera exercise={exercise} onRep={addRep} onStatus={setCamera} top={top + CONTROL} />
        <Row style={[styles.controls, { top }]}>
          <Tap label="닫기" onPress={close} hitSlop={6} style={styles.round}>
            <Ionicons name="close-outline" size={28} color={colors.white} />
          </Tap>
          <Segmented options={EXERCISES} value={exercise} onChange={switchExercise} onVideo />
          <Tap label="폰 놓는 법" onPress={() => setGuideOpen(true)} hitSlop={6} style={styles.round}>
            <Ionicons name="help" size={22} color={colors.white} />
          </Tap>
        </Row>
      </View>

      <View style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>
        <Animated.View accessible accessibilityLabel={`${count}회`} style={{ transform: [{ scale }] }}>
          <T maxFontSizeMultiplier={1} style={styles.count}>{count}</T>
        </Animated.View>
        <Row style={{ gap: 8 }}>
          {/* Tapping is only for when the camera can't be used; otherwise the camera counts. */}
          {camera === 'error' && <Button variant="paper" style={{ flex: 1 }} label="1회 더하기" onPress={addRep} />}
          <Button
            style={{ flex: 1 }}
            onDark
            label={gainPreview > 0 ? `${formatDuration(gainPreview)} 충전하기` : full ? '기록하기' : '충전하기'}
            onPress={finish}
            disabled={worth === 0}
          />
        </Row>
      </View>
      <SetupGuide exercise={exercise} visible={guideOpen} onClose={closeGuide} />
    </View>
  );
}

/** Height of the round buttons over the camera. */
const CONTROL = 42;

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: colors.ink },
  controls: { position: 'absolute', left: 16, right: 16, justifyContent: 'space-between' },
  round: { width: CONTROL, height: CONTROL, borderRadius: CONTROL / 2, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  // Same margins as the button at the bottom of every other screen (Screen's footer), so it doesn't shift on the way to the next one.
  panel: { paddingHorizontal: 24, paddingTop: 8 },
  // Big enough to read from the floor.
  count: { color: colors.white, fontSize: 120, lineHeight: 132, fontWeight: '800', letterSpacing: -5, textAlign: 'center' },
});

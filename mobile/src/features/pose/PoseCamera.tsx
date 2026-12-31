import { useCallback, useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import {  PermissionsAndroid, Platform, StyleSheet, View  } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import { guideFor, type Guide } from '@/core/guide';
import { RepCounter, type Landmark } from '@/core/repCounter';
import { tapFeedback } from '@/platform/feedback';
import { colors } from '@/theme';

import { CameraOverlay, type CameraProblem } from './CameraOverlay';
import { POSE_HTML } from './pose-html';
import type { CameraStatus, PoseCameraProps } from './types';

type Status = CameraStatus;

// react-native-webview's class typings resolve to `never` props under React 19 types; give it explicit ones.
const CameraWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

type Msg =
  | { t: 'ready' }
  | { t: 'status'; s: 'loading' | 'running' }
  | { t: 'error'; name: string; msg: string }
  | { t: 'lm'; ts: number; lm: [number, number, number][] | null };

/**
 * Phone rep counter.
 *
 * Camera + MediaPipe Pose run inside a WebView (the same model the web build uses);
 * it posts joint positions back here and the shared, unit-tested RepCounter counts reps.
 * Video stays on the device. The model (~6 MB) downloads once and is then cached.
 */
export default function PoseCamera({ exercise, onRep, onStatus, top }: PoseCameraProps) {
  const webRef = useRef<WebView>(null);
  const counterRef = useRef(new RepCounter(exercise));
  const onRepRef = useRef(onRep);
  const exerciseRef = useRef(exercise);
  exerciseRef.current = exercise;
  const readyRef = useRef(false);
  const pendingStartRef = useRef(false);
  const lastUiRef = useRef(0);
  const setReadyRef = useRef(false);
  const [status, setStatus] = useState<Status>('idle');
  const [problem, setProblem] = useState<CameraProblem>('failed');
  // Setup directions on the camera until counting runs.
  const [guide, setGuide] = useState<Guide | null>(null);
  const [counting, setCounting] = useState(false);
  // A new number loads the page afresh: a failed download or a crashed page doesn't recover by itself.
  const [page, setPage] = useState(0);

  useEffect(() => {
    onRepRef.current = onRep;
  }, [onRep]);
  useEffect(() => {
    counterRef.current.setExercise(exercise);
    inject(`window.hagoSetExercise && window.hagoSetExercise('${exercise}')`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise]);

  const inject = (js: string) => webRef.current?.injectJavaScript(`${js};true;`);

  useEffect(() => () => inject('window.hagoStop && window.hagoStop()'), []);

  const start = async () => {
    if (status === 'loading' || status === 'running') return;
    if (Platform.OS === 'android') {
      const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (res !== PermissionsAndroid.RESULTS.GRANTED) {
        setStatus('error');
        setProblem('denied');
        return;
      }
    }
    counterRef.current.reset();
    setCounting(false);
    setGuide(null);
    setReadyRef.current = false;
    inject('window.hagoSetReady && window.hagoSetReady(false)');
    setStatus('loading');
    if (status === 'error' && problem !== 'denied') {
      readyRef.current = false;
      pendingStartRef.current = true;
      setPage((n) => n + 1);
    } else if (readyRef.current) inject('window.hagoStart()');
    else pendingStartRef.current = true;
  };

  useEffect(() => {
    onStatus?.(status);
  }, [onStatus, status]);
  useEffect(() => {
    // The page may still be loading: start() then waits for its 'ready' message.
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let msg: Msg;
    try {
      msg = JSON.parse(e.nativeEvent.data) as Msg;
    } catch {
      return;
    }
    switch (msg.t) {
      case 'ready':
        readyRef.current = true;
        webRef.current?.injectJavaScript(`window.hagoSetExercise('${exerciseRef.current}');true;`);
        if (pendingStartRef.current) {
          pendingStartRef.current = false;
          webRef.current?.injectJavaScript('window.hagoStart();true;');
        }
        return;
      case 'status':
        setStatus(msg.s);
        return;
      case 'error':
        setStatus('error');
        setProblem(msg.name === 'NotAllowedError' ? 'denied' : msg.name === 'ModelLoad' ? 'offline' : 'failed');
        return;
      case 'lm': {
        // Counting waits for the start position (plank / standing), see RepCounter.
        const lm: Landmark[] | undefined = msg.lm?.map(([x, y, visibility]) => ({ x, y, visibility }));
        const u = counterRef.current.update(lm, msg.ts);
        if (u.ready !== setReadyRef.current) {
          // Counting starts (or pauses): the lines turn red (or white), and a tap says "go".
          setReadyRef.current = u.ready;
          setCounting(u.ready);
          webRef.current?.injectJavaScript(`window.hagoSetReady && window.hagoSetReady(${u.ready});true;`);
          if (u.ready) tapFeedback();
        }
        const g = guideFor(exerciseRef.current, u.hint, u.ready);
        if (u.repCompleted) {
          onRepRef.current();
          webRef.current?.injectJavaScript('window.hagoFlash && window.hagoFlash();true;');
        }
        if (msg.ts - lastUiRef.current > 150) {
          lastUiRef.current = msg.ts;
          setGuide(g);
        }
        return;
      }
    }
  }, []);

  return (
    <View style={styles.web}>
      <CameraWebView
        key={page}
        ref={webRef}
        source={{ html: POSE_HTML, baseUrl: 'https://hagobwa.app/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onContentProcessDidTerminate={() => {
          setProblem('failed');
          setStatus('error');
        }}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        scrollEnabled={false}
        bounces={false}
        style={styles.web}
        containerStyle={styles.web}
      />
      <CameraOverlay
        exercise={exercise}
        status={status}
        problem={problem}
        guide={guide}
        counting={counting}
        top={top}
        onRetry={() => void start()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: colors.ink },
});

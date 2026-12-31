import { useEffect, useRef, useState } from 'react';
import {  StyleSheet, View  } from 'react-native';

import { guideFor, type Guide } from '@/core/guide';
import { RepCounter, type Landmark } from '@/core/repCounter';
import { colors } from '@/theme';

import { CameraOverlay, type CameraProblem } from './CameraOverlay';
import type { CameraStatus, PoseCameraProps } from './types';

const MP_VERSION = '0.10.14';
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';


type Status = CameraStatus;

interface Landmarker {
  detectForVideo(video: HTMLVideoElement, ts: number): { landmarks: Landmark[][] };
  close(): void;
}

/**
 * Browser rep counter: webcam + MediaPipe Pose Landmarker, all on-device.
 * Frames never leave the browser.
 */
export default function PoseCamera({ exercise, onRep, onStatus, top }: PoseCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const counterRef = useRef(new RepCounter(exercise));
  const onRepRef = useRef(onRep);
  const exerciseRef = useRef(exercise);
  exerciseRef.current = exercise;
  const [status, setStatus] = useState<Status>('idle');
  const [problem, setProblem] = useState<CameraProblem>('failed');
  const [guide, setGuide] = useState<Guide | null>(null);
  const [counting, setCounting] = useState(false);

  useEffect(() => {
    onRepRef.current = onRep;
  }, [onRep]);
  useEffect(() => {
    counterRef.current.setExercise(exercise);
  }, [exercise]);
  useEffect(() => () => stopRef.current?.(), []);

  async function start() {
    if (status === 'loading' || status === 'running') return;
    setStatus('loading');
    let stream: MediaStream | null = null;
    let loadingModel = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) throw new Error('video element missing');
      video.srcObject = stream;
      await video.play();

      loadingModel = true;
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      const make = (delegate: 'GPU' | 'CPU') =>
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numPoses: 1,
        }) as unknown as Promise<Landmarker>;
      let landmarker: Landmarker;
      try {
        landmarker = await make('GPU');
      } catch {
        landmarker = await make('CPU');
      }

      const ctx = canvas.getContext('2d');
      counterRef.current.reset();
      let raf = 0;
      let lastVideoTime = -1;
      let lastUi = 0;
      let lastDetect = 0;
      let flashUntil = 0;

      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
        const now = performance.now();
        if (now - lastDetect < 55) return; // ~18 fps is plenty and keeps it light
        lastDetect = now;
        lastVideoTime = video.currentTime;
        const lm = landmarker.detectForVideo(video, now).landmarks[0];
        // Same units as the phone page: y over the frame width, so geometry isn't squashed.
        const ar = video.videoHeight / (video.videoWidth || 1);
        const u = counterRef.current.update(lm?.map((p) => ({ ...p, y: p.y * ar })), now);
        if (u.repCompleted) {
          onRepRef.current();
          flashUntil = now + 260;
        }
        if (ctx) draw(ctx, canvas, video, lm, exerciseRef.current, now < flashUntil);
        if (now - lastUi > 150) {
          lastUi = now;
          setCounting(u.ready);
          setGuide(guideFor(exerciseRef.current, u.hint, u.ready));
        }
      };
      raf = requestAnimationFrame(loop);

      const s = stream;
      stopRef.current = () => {
        cancelAnimationFrame(raf);
        s.getTracks().forEach((t) => t.stop());
        landmarker.close();
        video.srcObject = null;
        stopRef.current = null;
      };
      setStatus('running');
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      setStatus('error');
      const name = err instanceof DOMException ? err.name : '';
      setProblem(name === 'NotAllowedError' ? 'denied' : loadingModel ? 'offline' : 'failed');
    }
  }

  useEffect(() => {
    onStatus?.(status);
  }, [onStatus, status]);
  useEffect(() => {
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.frame}>
      <video ref={videoRef} playsInline muted style={mediaStyle} />
      <canvas ref={canvasRef} style={mediaStyle} />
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

const BODY: [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [11, 13], [13, 15], [12, 14], [14, 16],
];
const LIMB = { pushup: { left: [11, 13, 15], right: [12, 14, 16] }, squat: { left: [23, 25, 27], right: [24, 26, 28] } };

/** Body in faint white, the working limb in glowing red; brighter for a moment after a rep. */
function draw(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  lm: Landmark[] | undefined,
  exercise: 'pushup' | 'squat',
  flash: boolean,
) {
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!lm) return;
  const W = canvas.width;
  const H = canvas.height;
  const u = Math.max(W, H) / 640;
  const vis = (i: number) => lm[i]?.visibility ?? 0;
  const ok = (i: number) => vis(i) >= 0.4;
  const P = (i: number): [number, number] => [lm[i].x * W, lm[i].y * H];
  const score = (ids: number[]) => ids.reduce((n, i) => n + vis(i), 0);
  const sides = LIMB[exercise];
  // From in front of the head both arms are in view: light up both.
  const d = (a: number, b: number) => Math.hypot((lm[a].x - lm[b].x) * W, (lm[a].y - lm[b].y) * H);
  const front = exercise === 'pushup' && ok(11) && ok(12) && d(11, 12) >= 0.7 * Math.max(d(11, 13), d(12, 14));
  // Squats facing the camera: hips wide next to the thighs (both legs in view).
  const thigh = Math.max(ok(25) ? d(23, 25) : 0, ok(26) ? d(24, 26) : 0);
  const squatFront = exercise === 'squat' && ok(23) && ok(24) && thigh > 0 && d(23, 24) >= 0.45 * thigh;
  const limbs = front || squatFront ? [sides.left, sides.right] : [score(sides.left) >= score(sides.right) ? sides.left : sides.right];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3 * u;
  for (const [a, b] of BODY) {
    if (limbs.some((l) => l.includes(a) && l.includes(b)) || !ok(a) || !ok(b)) continue;
    ctx.beginPath();
    ctx.moveTo(...P(a));
    ctx.lineTo(...P(b));
    ctx.stroke();
  }
  for (const limb of limbs) {
    if (!limb.every(ok)) continue;
    ctx.shadowColor = 'rgba(224,69,74,0.95)';
    ctx.shadowBlur = (flash ? 34 : 18) * u;
    ctx.strokeStyle = flash ? '#FF8A8D' : '#FF5A5F';
    ctx.lineWidth = (flash ? 9 : 7) * u;
    ctx.beginPath();
    ctx.moveTo(...P(limb[0]));
    ctx.lineTo(...P(limb[1]));
    ctx.lineTo(...P(limb[2]));
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    for (const i of limb) {
      const [x, y] = P(i);
      ctx.beginPath();
      ctx.arc(x, y, 5 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const mediaStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  transform: 'scaleX(-1)',
};

const styles = StyleSheet.create({
  frame: { flex: 1, overflow: 'hidden', backgroundColor: colors.ink },
});

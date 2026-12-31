import type { ExerciseId } from '@/core/rates';

export type CameraStatus = 'idle' | 'loading' | 'running' | 'error';

export interface PoseCameraProps {
  exercise: ExerciseId;
  /** Called once per counted rep. */
  onRep: () => void;
  /** Height of the controls laid over the top of the picture. */
  top: number;
  /** Reports camera state, e.g. to offer tap counting only when the camera can't be used. */
  onStatus?: (status: CameraStatus) => void;
}

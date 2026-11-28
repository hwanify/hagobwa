import type { ExerciseId } from './rates';
import type { Hint } from './repCounter';

/**
 * What to tell someone setting up the camera, from the counter's hint: a short big line on
 * the camera and an arrow when moving fixes it.
 */
export type GuideArrow = 'back' | 'in' | null;

export interface Guide {
  /** Big line on the camera. */
  title: string;
  arrow: GuideArrow;
  /** Everything is in place: counting runs. */
  ok: boolean;
}

export function guideFor(exercise: ExerciseId, hint: Hint, ready: boolean): Guide {
  if (ready && hint === '') return { title: '좋아요! 세는 중', arrow: null, ok: true };
  const squat = exercise === 'squat';
  switch (hint) {
    case 'no-person':
      return {
        title: squat ? '화면 안으로 들어와 주세요' : '폰 앞에 엎드려 주세요',
        arrow: 'in',
        ok: false,
      };
    case 'show-legs':
      return { title: '한두 걸음 뒤로', arrow: 'back', ok: false };
    case 'show-hands':
      return { title: '폰을 조금 더 멀리', arrow: 'back', ok: false };
    case 'show-head':
      return { title: '머리가 잘려요', arrow: 'back', ok: false };
    case 'show-arms':
      return { title: '어깨부터 손목까지 보이게', arrow: 'back', ok: false };
    case 'straighten':
      return { title: '허리를 펴 주세요', arrow: null, ok: false };
    case 'stand-ready':
      return { title: '바로 서서 1초 멈추기', arrow: null, ok: false };
    case 'get-ready':
    default:
      return squat
        ? { title: '바로 서서 1초 멈추기', arrow: null, ok: false }
        : { title: '팔 펴고 1초 멈추기', arrow: null, ok: false };
  }
}

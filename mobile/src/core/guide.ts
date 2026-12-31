import type { ExerciseId } from './rates';
import type { Hint } from './repCounter';

/** What to tell someone setting up the camera, from the counter's hint: one short line. */
export interface Guide {
  title: string;
  /** Everything is in place: counting runs. */
  ok: boolean;
}

export function guideFor(exercise: ExerciseId, hint: Hint, ready: boolean): Guide {
  if (ready && hint === '') return { title: '', ok: true };
  const squat = exercise === 'squat';
  const start = squat ? '바로 서서 1초 멈추기' : '팔 펴고 1초 멈추기';
  const title: Record<Hint, string> = {
    '': start,
    'get-ready': start,
    'stand-ready': '바로 서서 1초 멈추기',
    'no-person': squat ? '화면 안에 서 주세요' : '폰 앞에 엎드려 주세요',
    'show-legs': '한두 걸음 뒤로',
    'show-hands': '폰을 조금 더 멀리',
    'show-head': '머리가 잘려요',
    'show-arms': '어깨부터 손목까지 보이게',
    straighten: '허리를 펴 주세요',
  };
  return { title: title[hint], ok: false };
}

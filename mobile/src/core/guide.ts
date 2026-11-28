import type { ExerciseId } from './rates';
import type { Hint } from './repCounter';

/**
 * What to tell someone setting up the camera, from the counter's hint: a short big line on
 * the camera, an arrow when moving fixes it, and a sentence to say out loud (while getting
 * into position the screen is often out of sight, e.g. lying face down).
 */
export type GuideArrow = 'back' | 'in' | null;

export interface Guide {
  /** Big line on the camera. */
  title: string;
  arrow: GuideArrow;
  /** Said out loud. */
  speech: string;
  /** Everything is in place: counting runs. */
  ok: boolean;
}

export function guideFor(exercise: ExerciseId, hint: Hint, ready: boolean): Guide {
  if (ready && hint === '') return { title: '좋아요! 세는 중', arrow: null, speech: '시작!', ok: true };
  const squat = exercise === 'squat';
  switch (hint) {
    case 'no-person':
      return {
        title: squat ? '화면 안으로 들어와 주세요' : '폰 앞에 엎드려 주세요',
        arrow: 'in',
        speech: squat ? '폰 앞, 두세 걸음 떨어져 서 주세요.' : '폰 앞에 머리를 두고 엎드려 주세요.',
        ok: false,
      };
    case 'show-legs':
      return { title: '한두 걸음 뒤로', arrow: 'back', speech: '발끝까지 보이게 한두 걸음 뒤로 가 주세요.', ok: false };
    case 'show-hands':
      return { title: '폰을 조금 더 멀리', arrow: 'back', speech: '양손이 보이게 폰을 조금 더 멀리 두세요.', ok: false };
    case 'show-head':
      return { title: '머리가 잘려요', arrow: 'back', speech: '머리가 잘려요. 폰을 조금 더 멀리 두세요.', ok: false };
    case 'show-arms':
      return { title: '어깨부터 손목까지 보이게', arrow: 'back', speech: '어깨부터 손목까지 보이게 해 주세요.', ok: false };
    case 'straighten':
      return { title: '허리를 펴 주세요', arrow: null, speech: '허리를 펴 주세요.', ok: false };
    case 'stand-ready':
      return { title: '바로 서서 1초 멈추기', arrow: null, speech: '바로 서서 잠깐 멈추면 시작해요.', ok: false };
    case 'get-ready':
    default:
      return squat
        ? { title: '바로 서서 1초 멈추기', arrow: null, speech: '바로 서서 잠깐 멈추면 시작해요.', ok: false }
        : { title: '팔 펴고 1초 멈추기', arrow: null, speech: '팔을 펴고 잠깐 멈추면 시작해요.', ok: false };
  }
}

/** How long a guide must stay before it's said, and the quiet gap between two sayings. */
export const SPEAK_AFTER_MS = 1500;
export const SPEAK_GAP_MS = 5000;

/**
 * Decides when to say a guide: only once it has stayed a moment (no chatter while the person
 * moves through positions), not too often, never the same line twice in a row unless it
 * stayed long, and "시작!" right away when counting starts.
 */
export class GuideVoice {
  private shown: { speech: string; since: number } | null = null;
  private lastSaid = { speech: '', at: -Infinity };

  /** Returns the line to say now, if any. */
  update(g: Guide, now: number): string | null {
    if (!this.shown || this.shown.speech !== g.speech) this.shown = { speech: g.speech, since: now };
    if (g.ok) {
      if (this.lastSaid.speech === g.speech) return null;
      return this.said(g.speech, now);
    }
    if (now - this.shown.since < SPEAK_AFTER_MS) return null;
    if (now - this.lastSaid.at < SPEAK_GAP_MS) return null;
    // The same advice again only after a longer while.
    if (this.lastSaid.speech === g.speech && now - this.lastSaid.at < 3 * SPEAK_GAP_MS) return null;
    return this.said(g.speech, now);
  }

  reset(): void {
    this.shown = null;
    this.lastSaid = { speech: '', at: -Infinity };
  }

  private said(speech: string, now: number): string {
    this.lastSaid = { speech, at: now };
    return speech;
  }
}

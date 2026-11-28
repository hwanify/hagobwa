import { describe, expect, it } from 'vitest';

import { GuideVoice, guideFor, SPEAK_AFTER_MS, SPEAK_GAP_MS } from '../guide';

describe('camera setup guide', () => {
  it('turns counter hints into short directions', () => {
    expect(guideFor('squat', 'show-legs', false)).toMatchObject({ title: '한두 걸음 뒤로', arrow: 'back', ok: false });
    expect(guideFor('pushup', 'show-hands', false).arrow).toBe('back');
    expect(guideFor('pushup', 'no-person', false).title).toBe('폰 앞에 엎드려 주세요');
    expect(guideFor('pushup', 'get-ready', false).title).toBe('팔 펴고 1초 멈추기');
    expect(guideFor('squat', 'stand-ready', false).title).toBe('바로 서서 1초 멈추기');
    expect(guideFor('squat', '', true)).toMatchObject({ ok: true, speech: '시작!' });
  });

  it('speaks only after a guide stays, not too often, and says start at once', () => {
    const v = new GuideVoice();
    const back = guideFor('squat', 'show-legs', false);
    expect(v.update(back, 0)).toBeNull();
    expect(v.update(back, SPEAK_AFTER_MS - 1)).toBeNull();
    expect(v.update(back, SPEAK_AFTER_MS)).toBe(back.speech);
    // Same line: not again soon.
    expect(v.update(back, SPEAK_AFTER_MS + SPEAK_GAP_MS + 100)).toBeNull();
    // A new line that stays: said once the gap has passed.
    const ready = guideFor('squat', 'stand-ready', false);
    const t = SPEAK_AFTER_MS + SPEAK_GAP_MS + 200;
    expect(v.update(ready, t)).toBeNull();
    expect(v.update(ready, t + SPEAK_AFTER_MS)).toBe(ready.speech);
    // Counting starts: right away, once.
    const go = guideFor('squat', '', true);
    expect(v.update(go, t + SPEAK_AFTER_MS + 10)).toBe('시작!');
    expect(v.update(go, t + SPEAK_AFTER_MS + 2000)).toBeNull();
  });

  it('stays quiet while the person moves through positions', () => {
    const v = new GuideVoice();
    const hints = ['no-person', 'show-legs', 'stand-ready', 'show-legs', 'no-person'] as const;
    let said = 0;
    hints.forEach((h, i) => {
      if (v.update(guideFor('squat', h, false), i * 400)) said++;
    });
    expect(said).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';

import { guideFor } from '../guide';

describe('camera setup guide', () => {
  it('turns counter hints into short directions', () => {
    expect(guideFor('squat', 'show-legs', false)).toEqual({ title: '한두 걸음 뒤로', ok: false });
    expect(guideFor('pushup', 'show-hands', false).title).toBe('폰을 조금 더 멀리');
    expect(guideFor('pushup', 'no-person', false).title).toBe('폰 앞에 엎드려 주세요');
    expect(guideFor('pushup', 'get-ready', false).title).toBe('팔 펴고 1초 멈추기');
    expect(guideFor('squat', 'stand-ready', false).title).toBe('바로 서서 1초 멈추기');
    expect(guideFor('squat', '', true).ok).toBe(true);
  });
  it('still corrects form while counting', () => {
    expect(guideFor('pushup', 'straighten', true)).toEqual({ title: '허리를 펴 주세요', ok: false });
  });
});

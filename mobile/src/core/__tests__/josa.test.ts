import { describe, expect, it } from 'vitest';

import { josa, withJosa } from '../josa';

describe('josa', () => {
  it('picks the particle from the last syllable', () => {
    expect(withJosa('유튜브', '은/는')).toBe('유튜브는');
    expect(withJosa('인스타그램', '은/는')).toBe('인스타그램은');
    expect(withJosa('틱톡', '을/를')).toBe('틱톡을');
    expect(withJosa('네이버 웹툰', '이/가')).toBe('네이버 웹툰이');
    expect(withJosa('치지직', '과/와')).toBe('치지직과');
  });
  it('handles 으로/로 with ㄹ', () => {
    expect(josa('카메라', '으로/로')).toBe('로');
    expect(josa('탭', '으로/로')).toBe('으로');
    expect(josa('설정 앱', '으로/로')).toBe('으로');
    expect(josa('지하철', '으로/로')).toBe('로');
  });
  it('reads Latin names and digits', () => {
    expect(withJosa('X', '은/는')).toBe('X는');
    expect(withJosa('YouTube', '은/는')).toBe('YouTube는');
    expect(withJosa('3', '이/가')).toBe('3이');
  });
});

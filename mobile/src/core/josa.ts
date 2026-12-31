/**
 * Korean particles that depend on the last syllable: 유튜브는 / 인스타그램은, 틱톡을 / 유튜브를.
 * Words ending in a non-Hangul character (X, 3) are read by their usual pronunciation where it
 * matters for app names; anything else falls back to the vowel form.
 */
type Pair = '은/는' | '이/가' | '을/를' | '과/와' | '으로/로';

const BATCHIM_LATIN = /(?:[lmnr]|ng|[bkpt])$/i;
const DIGIT_BATCHIM: Record<string, boolean> = { '0': true, '1': true, '2': false, '3': true, '4': false, '5': false, '6': true, '7': true, '8': true, '9': false };

function batchim(word: string): { has: boolean; rieul: boolean } {
  const w = word.trim();
  const last = w.charCodeAt(w.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    const jong = (last - 0xac00) % 28;
    return { has: jong !== 0, rieul: jong === 8 };
  }
  const ch = w[w.length - 1] ?? '';
  if (ch in DIGIT_BATCHIM) return { has: DIGIT_BATCHIM[ch], rieul: ch === '1' || ch === '7' || ch === '8' };
  const has = BATCHIM_LATIN.test(w);
  return { has, rieul: /[lr]$/i.test(w) };
}

/** The particle alone: josa('유튜브', '은/는') → '는'. */
export function josa(word: string, pair: Pair): string {
  const { has, rieul } = batchim(word);
  switch (pair) {
    case '은/는':
      return has ? '은' : '는';
    case '이/가':
      return has ? '이' : '가';
    case '을/를':
      return has ? '을' : '를';
    case '과/와':
      return has ? '과' : '와';
    case '으로/로':
      return has && !rieul ? '으로' : '로';
  }
}

/** Word plus particle: withJosa('틱톡', '을/를') → '틱톡을'. */
export function withJosa(word: string, pair: Pair): string {
  return word + josa(word, pair);
}

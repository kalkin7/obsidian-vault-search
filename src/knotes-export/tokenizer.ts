/** Dedicated pure-TS tokenizer for K_Notes Mobile PWA (`9_System/knotes-mobile/`).
 *  Recommended compromise (v2):
 *   - Preserves raw surface tokens (length >= 2)
 *   - Applies Seek's conservative unambiguous Korean particle list so nouns like
 *     입주자대표회의 / 고속도로 / 정형외과 / 경기도 stay intact
 *   - Emits optional low-weight Hangul 2-grams (`bg:`) for compound-noun recall
 *  Completely isolated from Vault Search PC Kiwi and legacy `src/mobile/tokenizer.ts`.
 *  Zero Obsidian, Node, or DOM imports. */

export const KNOTES_TOKENIZER_VERSION = 2;

const WORD_RE = /[0-9a-zA-Z가-힣]+/g;
const PURE_HANGUL_3_PLUS = /^[가-힣]{3,}$/;
const HANGUL_RUN_RE = /[가-힣]{3,}/g;

const KOREAN_PARTICLES: readonly string[] = [
  // 3-char unambiguous compound particles
  "에서는", "에서도", "에서만",
  "으로는", "으로도", "으로만",
  "에게는", "에게도", "에게서",
  "로부터", "까지는", "까지도",
  "부터는", "부터도", "이라는",
  "이라고",
  // 2-char unambiguous particles
  "에서", "으로", "에게", "한테", "부터", "까지",
  "보다", "처럼", "만큼", "마저", "조차", "밖에",
  "들의", "들은", "들을", "들이", "들도", "들에",
  // 1-char unambiguous topic/object particles only
  "은", "는", "을", "를",
];

export interface KnotesTokenizeOptions {
  includeBigrams?: boolean;
}

export interface KnotesTokens {
  terms: string[];
  bigrams: string[];
}

export function normalizeKnotesKoreanParticle(word: string): string | null {
  if (!PURE_HANGUL_3_PLUS.test(word)) return null;
  for (const suffix of KOREAN_PARTICLES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 2) {
      return word.slice(0, word.length - suffix.length);
    }
  }
  return null;
}

export function tokenizeKnotesText(
  text: string,
  options: KnotesTokenizeOptions = {},
): KnotesTokens {
  const includeBigrams = options.includeBigrams !== false;
  const lowered = text.toLowerCase();
  const terms: string[] = [];
  const seenTerms = new Set<string>();
  const addTerm = (token: string) => {
    if (token.length >= 2 && !seenTerms.has(token)) {
      seenTerms.add(token);
      terms.push(token);
    }
  };

  const bigrams: string[] = [];
  const seenBigrams = new Set<string>();
  const addBigrams = (word: string) => {
    if (!includeBigrams) return;
    const runs = word.match(HANGUL_RUN_RE);
    if (!runs) return;
    for (const run of runs) {
      for (let i = 0; i < run.length - 1; i++) {
        const bg = `bg:${run.slice(i, i + 2)}`;
        if (!seenBigrams.has(bg)) {
          seenBigrams.add(bg);
          bigrams.push(bg);
        }
      }
    }
  };

  const matches = lowered.match(WORD_RE) || [];
  for (const word of matches) {
    if (word.length < 2) continue;
    addTerm(word);
    const stem = normalizeKnotesKoreanParticle(word);
    if (stem) {
      addTerm(stem);
      addBigrams(stem);
    } else {
      addBigrams(word);
    }
  }

  return { terms, bigrams };
}

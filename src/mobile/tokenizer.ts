/** Pure-TS mobile query tokenizer matching the desktop dual-index exporter. */

const WORD_RE = /[0-9a-zA-Z가-힣]+/g;
const HANGUL_ONLY_RE = /^[가-힣]+$/;
const HANGUL_RUN_RE = /[가-힣]{3,}/g;

const KOREAN_PARTICLES = [
  "에서는",
  "으로는",
  "으로서",
  "으로써",
  "에서",
  "으로",
  "에게",
  "한테",
  "부터",
  "까지",
  "처럼",
  "보다",
  "하고",
  "이나",
  "라도",
  "은",
  "는",
  "이",
  "가",
  "을",
  "를",
  "의",
  "에",
  "와",
  "과",
  "도",
  "만",
  "로",
];

export interface MobileQueryTokens {
  terms: string[];
  bigrams: string[];
}

export function stripKoreanParticle(word: string): string | null {
  if (!HANGUL_ONLY_RE.test(word)) return null;
  for (const particle of KOREAN_PARTICLES) {
    if (word.endsWith(particle)) {
      const stem = word.slice(0, word.length - particle.length);
      if (stem.length >= 2) return stem;
    }
  }
  return null;
}

export function tokenizeMobileQuery(query: string): MobileQueryTokens {
  const lowered = query.toLowerCase();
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
    const stem = stripKoreanParticle(word);
    if (stem) {
      addTerm(stem);
      addBigrams(stem);
    } else {
      addBigrams(word);
    }
  }

  return { terms, bigrams };
}

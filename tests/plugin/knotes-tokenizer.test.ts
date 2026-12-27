import { describe, expect, it } from "vitest";
import {
  KNOTES_TOKENIZER_VERSION,
  normalizeKnotesKoreanParticle,
  tokenizeKnotesText,
} from "../../src/knotes-export/tokenizer";

describe("K_Notes hybrid tokenizer (recommended compromise)", () => {
  it("exposes tokenizerVersion 2", () => {
    expect(KNOTES_TOKENIZER_VERSION).toBe(2);
  });

  it("preserves nouns with ambiguous 1-char endings (Seek conservative rule)", () => {
    expect(normalizeKnotesKoreanParticle("입주자대표회의")).toBeNull();
    expect(normalizeKnotesKoreanParticle("고속도로")).toBeNull();
    expect(normalizeKnotesKoreanParticle("정형외과")).toBeNull();
    expect(normalizeKnotesKoreanParticle("경기도")).toBeNull();
    expect(normalizeKnotesKoreanParticle("어린이")).toBeNull();
  });

  it("strips unambiguous Korean particles while keeping surface token and bigrams", () => {
    expect(normalizeKnotesKoreanParticle("주차장은")).toBe("주차장");
    expect(normalizeKnotesKoreanParticle("경사로에서")).toBe("경사로");
    expect(normalizeKnotesKoreanParticle("견적서를")).toBe("견적서");
    expect(normalizeKnotesKoreanParticle("업체들의")).toBe("업체");

    const tokens = tokenizeKnotesText("지하주차장에서 견적서를 검토");
    expect(tokens.terms).toContain("지하주차장에서");
    expect(tokens.terms).toContain("지하주차장");
    expect(tokens.terms).toContain("견적서를");
    expect(tokens.terms).toContain("견적서");
    expect(tokens.bigrams).toContain("bg:주차");
    expect(tokens.bigrams).toContain("bg:하주");

    const withoutBigrams = tokenizeKnotesText("지하주차장에서 견적서를 검토", {
      includeBigrams: false,
    });
    expect(withoutBigrams.bigrams).toEqual([]);
    expect(withoutBigrams.terms).toContain("지하주차장");
  });
});

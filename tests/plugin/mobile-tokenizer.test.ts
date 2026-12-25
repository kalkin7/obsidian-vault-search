import { describe, expect, it } from "vitest";
import { stripKoreanParticle, tokenizeMobileQuery } from "../../src/mobile/tokenizer";

describe("mobile tokenizer", () => {
  it("strips common Korean particles when stem length >= 2", () => {
    expect(stripKoreanParticle("충전소에서")).toBe("충전소");
    expect(stripKoreanParticle("주차관리를")).toBe("주차관리");
    expect(stripKoreanParticle("보험은")).toBe("보험");
    expect(stripKoreanParticle("이")).toBeNull();
    expect(stripKoreanParticle("가는")).toBeNull(); // stem "가" has length 1
  });

  it("keeps both original surface word and stripped stem plus Hangul bigrams", () => {
    const out = tokenizeMobileQuery("충전소에서 주차관리 API 2026");
    expect(out.terms).toContain("충전소에서");
    expect(out.terms).toContain("충전소");
    expect(out.terms).toContain("주차관리");
    expect(out.terms).toContain("api");
    expect(out.terms).toContain("2026");

    expect(out.bigrams).toContain("bg:충전");
    expect(out.bigrams).toContain("bg:전소");
    expect(out.bigrams).toContain("bg:주차");
    expect(out.bigrams).toContain("bg:차관");
    expect(out.bigrams).toContain("bg:관리");
  });

  it("deduplicates terms and bigrams", () => {
    const out = tokenizeMobileQuery("충전소 충전소 충전소");
    expect(out.terms).toEqual(["충전소"]);
    expect(out.bigrams).toEqual(["bg:충전", "bg:전소"]);
  });
});

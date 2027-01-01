import { describe, expect, it } from "vitest";
import {
  FILTER_HINT_CHIPS,
  applyFilterSuggestion,
  getFilterSuggestions,
} from "../../src/search-filter-hints";

describe("search filter hints & autocomplete", () => {
  const vocab = {
    tags: ["시설/전기", "주차", "회의록"],
    folders: ["1_Journal/daily", "2_Notes/회의 목록", "8_Wiki/issues"],
  };

  it("exposes core inline filter hint chips", () => {
    const labels = FILTER_HINT_CHIPS.map((c) => c.label);
    expect(labels).toContain("#태그");
    expect(labels).toContain("path:폴더");
    expect(labels).toContain("[속성:값]");
    expect(labels).toContain("after:");
    expect(labels).toContain("-제외어");
  });

  it("suggests matching tags and applies replacement cleanly", () => {
    const query = "점검 #전";
    const suggestions = getFilterSuggestions(query, query.length, vocab);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].label).toBe("#시설/전기");
    const applied = applyFilterSuggestion(query, suggestions[0]);
    expect(applied.value).toBe("점검 #시설/전기 ");
    expect(applied.caret).toBe(applied.value.length);
  });

  it("quotes folder paths containing spaces", () => {
    const query = "path:회의";
    const suggestions = getFilterSuggestions(query, query.length, vocab);
    expect(suggestions[0].replacement).toBe('path:"2_Notes/회의 목록" ');
  });

  it("suggests bracketed property examples and date samples", () => {
    expect(getFilterSuggestions("[", 1, vocab).length).toBeGreaterThan(0);
    expect(getFilterSuggestions("after:", 6, vocab).length).toBeGreaterThan(0);
    expect(getFilterSuggestions("일반 검색어", 6, vocab)).toEqual([]);
  });
});

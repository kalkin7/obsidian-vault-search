/** Synthetic example dataset mirroring knotes-dashboard/examples/.
 *  Used ONLY when the user explicitly opens preview/sample mode — never
 *  injected as initial vault data. */

export interface SampleCitation {
  id: string;
  path: string;
  line: number;
  headings: string[];
  excerpt: string;
}

export interface SampleClaimItem {
  text: string;
  refs: string[];
}

export interface SampleTimelineItem {
  date: string | null;
  text: string;
  refs: string[];
}

export interface SampleComparisonItem {
  subject: string;
  field: string;
  text: string;
  refs: string[];
}

export interface SampleRelation {
  from: string;
  to: string;
  kind: "source" | "wikilink";
}

export interface SampleAnswerTurn {
  version: 1;
  conversationId: string;
  turnId: string;
  question: string;
  grounding: "supported" | "partial" | "insufficient";
  asOf: string | null;
  markdown: string;
  summary: SampleClaimItem[];
  timeline: SampleTimelineItem[];
  comparison: SampleComparisonItem[];
  openItems: SampleClaimItem[];
  citations: SampleCitation[];
  relations: SampleRelation[];
  warnings: string[];
}

export const SAMPLE_SESSION_TURNS: SampleAnswerTurn[] = [
  {
    version: 1,
    conversationId: "sample-park",
    turnId: "q1",
    question: "지하주차장 도색은 어디까지 진행됐지?",
    grounding: "supported",
    asOf: "2026-12-18",
    markdown: "현장 점검을 마치고 두 업체의 견적을 비교하고 있습니다. [S1] [S2]",
    summary: [
      {
        text: "현장 점검 후 견적 비교 중",
        refs: ["S1", "S2"],
      },
    ],
    timeline: [
      {
        date: "2026-12-18",
        text: "현장 점검을 마쳤고 업체 견적을 비교 중이다. 동일 범위로 재견적을 요청할 예정이다.",
        refs: ["S1"],
      },
      {
        date: "2026-12-16",
        text: "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다.",
        refs: ["S2"],
      },
      {
        date: "2026-12-12",
        text: "입구와 출구 경사로의 도막 벗겨짐을 점검했다.",
        refs: ["S3"],
      },
      {
        date: "2026-12-05",
        text: "비가 올 때 미끄러지는 경사로를 우선 점검하기로 했다.",
        refs: ["S4"],
      },
    ],
    comparison: [],
    openItems: [
      {
        text: "동일 범위로 재견적 요청 예정",
        refs: ["S1"],
      },
    ],
    citations: [
      {
        id: "S1",
        path: "8_Wiki/issues/apt/주차장 도색 공사.md",
        line: 17,
        headings: ["주차장 도색 공사"],
        excerpt:
          "현장 점검을 마쳤고 업체 견적을 비교 중이다. 동일 범위로 재견적을 요청할 예정이다.",
      },
      {
        id: "S2",
        path: "1_Journal/daily/2026-12-16 업무일지.md",
        line: 7,
        headings: ["경사로 도색 견적 검토"],
        excerpt:
          "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다.",
      },
      {
        id: "S3",
        path: "1_Journal/daily/2026-12-12 업무일지.md",
        line: 7,
        headings: ["현장 합동 점검"],
        excerpt: "입구와 출구 경사로의 도막 벗겨짐을 점검했다.",
      },
      {
        id: "S4",
        path: "2_Notes/주차장 미끄럼 방지 대책.md",
        line: 7,
        headings: ["주차장 미끄럼 방지 대책"],
        excerpt: "비가 올 때 미끄러지는 경사로를 우선 점검하기로 했다.",
      },
    ],
    relations: [
      { from: "S1", to: "S2", kind: "source" },
      { from: "S1", to: "S3", kind: "source" },
      { from: "S1", to: "S4", kind: "source" },
    ],
    warnings: [],
  },
  {
    version: 1,
    conversationId: "sample-park",
    turnId: "q2",
    question: "두 업체의 견적 차이는?",
    grounding: "supported",
    asOf: "2026-12-16",
    markdown:
      "바탕면 보수를 가람은 포함하고 나래는 별도 비용으로 표시했습니다. [S1]",
    summary: [
      {
        text: "두 업체의 보수 비용 반영 방식이 다릅니다.",
        refs: ["S1"],
      },
    ],
    timeline: [],
    comparison: [
      {
        subject: "가람",
        field: "바탕면 보수",
        text: "포함",
        refs: ["S1"],
      },
      {
        subject: "나래",
        field: "바탕면 보수",
        text: "별도 비용",
        refs: ["S1"],
      },
    ],
    openItems: [],
    citations: [
      {
        id: "S1",
        path: "1_Journal/daily/2026-12-16 업무일지.md",
        line: 7,
        headings: ["경사로 도색 견적 검토"],
        excerpt:
          "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다.",
      },
    ],
    relations: [],
    warnings: [],
  },
  {
    version: 1,
    conversationId: "sample-park",
    turnId: "q3",
    question: "계약 확정 금액은?",
    grounding: "insufficient",
    asOf: null,
    markdown: "현재 자료에서 확정 금액을 확인할 수 없습니다.",
    summary: [],
    timeline: [],
    comparison: [],
    openItems: [],
    citations: [],
    relations: [],
    warnings: ["계약서 또는 의결 자료 확인 필요"],
  },
];

export const SAMPLE_VAULT_DOCS: Record<string, string> = {
  "8_Wiki/issues/apt/주차장 도색 공사.md": [
    "---",
    "type: issue",
    "title: 주차장 도색 공사",
    "status: 진행중",
    "summary: 현장 점검 후 업체 견적 비교 중",
    "coverage_until: 2026-12-18",
    "verification_status: draft",
    "last_updated: 2026-12-18",
    "sources:",
    "  - 1_Journal/daily/2026-12-16 업무일지.md",
    "  - 1_Journal/daily/2026-12-12 업무일지.md",
    "  - 2_Notes/주차장 미끄럼 방지 대책.md",
    "---",
    "",
    "# 주차장 도색 공사",
    "",
    "현장 점검을 마쳤고 업체 견적을 비교 중이다. 동일 범위로 재견적을 요청할 예정이다.",
  ].join("\n"),
  "1_Journal/daily/2026-12-16 업무일지.md": [
    "---",
    "date: 2026-12-16",
    "---",
    "",
    "# 경사로 도색 견적 검토",
    "",
    "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다.",
  ].join("\n"),
  "1_Journal/daily/2026-12-12 업무일지.md": [
    "---",
    "date: 2026-12-12",
    "---",
    "",
    "# 현장 합동 점검",
    "",
    "입구와 출구 경사로의 도막 벗겨짐을 점검했다.",
  ].join("\n"),
  "2_Notes/주차장 미끄럼 방지 대책.md": [
    "---",
    "date: 2026-12-05",
    "---",
    "",
    "# 주차장 미끄럼 방지 대책",
    "",
    "비가 올 때 미끄러지는 경사로를 우선 점검하기로 했다.",
  ].join("\n"),
};

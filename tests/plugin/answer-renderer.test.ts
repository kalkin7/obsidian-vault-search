import { describe, expect, it, vi } from "vitest";
import { AnswerRenderer, toNoteMarkdown } from "../../src/answer-renderer";
import type { Citation } from "../../src/types";

interface FakeEl {
	children: FakeEl[];
	textContent: string;
	tag: string;
	cls: string;
	attrs: Record<string, string>;
	handlers: Record<string, () => void>;
	createDiv(options?: Record<string, unknown>): FakeEl;
	createSpan(options?: Record<string, unknown>): FakeEl;
	createEl(tag: string, options?: Record<string, unknown>): FakeEl;
	empty(): void;
	setText(value: string): void;
	addEventListener(type: string, handler: () => void): void;
}

function makeEl(): FakeEl {
	const element: FakeEl = {
		children: [],
		textContent: "",
		tag: "",
		cls: "",
		attrs: {},
		handlers: {},
		createDiv(options?: Record<string, unknown>): FakeEl {
			return this.createEl("div", options);
		},
		createSpan(options?: Record<string, unknown>): FakeEl {
			return this.createEl("span", options);
		},
		createEl(tag: string, options?: Record<string, unknown>): FakeEl {
			const child = makeEl();
			child.tag = tag;
			child.textContent = String(options?.text ?? "");
			child.cls = String(options?.cls ?? "");
			child.attrs = {
				...(options?.attr as Record<string, string> | undefined),
			};
			this.children.push(child);
			return child;
		},
		empty(): void {
			this.children = [];
			this.textContent = "";
		},
		setText(value: string): void {
			this.textContent = value;
		},
		addEventListener(type: string, handler: () => void): void {
			this.handlers[type] = handler;
		},
	};
	return element;
}

function find(el: FakeEl, predicate: (node: FakeEl) => boolean): FakeEl[] {
	const hits: FakeEl[] = [];
	const walk = (node: FakeEl) => {
		if (predicate(node)) hits.push(node);
		for (const child of node.children) walk(child);
	};
	walk(el);
	return hits;
}

describe("AnswerRenderer", () => {
	it("renders markdown blocks, bold, and Google-style citation pills", () => {
		const container = makeEl();
		const citation: Citation = {
			id: "S1",
			file_path: "Notes/state.md",
			start_line: 42,
			heading_path: ["현재 상태"],
			rank: 1,
			score: 0.82,
		};
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("# 제목\n\n**굵게** [S1]\n\n- 항목1\n- 항목2\n\n끝 [S9]", [
			citation,
		]);

		const headings = find(container, (node) => node.tag === "h3");
		expect(headings).toHaveLength(1);
		// Inline content is rendered into child spans of the block element.
		expect(headings[0].children[0].textContent).toBe("제목");

		const strong = find(container, (node) => node.tag === "strong");
		expect(strong[0].textContent).toBe("굵게");

		const pills = find(
			container,
			(node) => node.cls === "vault-answer-citation",
		);
		expect(pills).toHaveLength(1);
		// Label comes from the heading path; the unknown [S9] stays as plain text.
		expect(pills[0].textContent).toBe("현재 상태");

		const items = find(container, (node) => node.tag === "li");
		expect(items.map((item) => item.children[0].textContent)).toEqual([
			"항목1",
			"항목2",
		]);
	});

	it("renders markdown tables with a header row", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render(
			"| 단계 | 공사 |\n| --- | --- |\n| 1단계 | 조경 변경 |\n| 2단계 | 충전기 설치 |",
			[],
		);
		const table = find(container, (node) => node.tag === "table");
		expect(table).toHaveLength(1);
		const th = find(table[0], (node) => node.tag === "th");
		expect(th.map((cell) => cell.children[0].textContent)).toEqual([
			"단계",
			"공사",
		]);
		const td = find(table[0], (node) => node.tag === "td");
		expect(td).toHaveLength(4);
	});

	it("renders nested bullet sublists inside one continuous numbered list", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render(
			[
				"1. 일반 차량 불법주차",
				"   - 지상 충전소 앞 단속을 계속하고 있습니다.",
				"   - 전기차만 들어오도록 하는 방안이 검토됐습니다.",
				"1. 후문 주변 주차관리",
				"   - 후문 충전소 주변의 임시주차구역 설정을 검토 중입니다.",
				"1. 보험",
				"   - 사고배상책임보험 가입을 확인했습니다.",
			].join("\n"),
			[],
		);
		const lists = find(container, (node) => node.tag === "ol");
		// One <ol>: the browser numbers the items 1, 2, 3 continuously.
		expect(lists).toHaveLength(1);
		const topItems = lists[0].children.filter((node) => node.tag === "li");
		expect(topItems).toHaveLength(3);
		for (const item of topItems) {
			const nested = item.children.filter((node) => node.tag === "ul");
			expect(nested).toHaveLength(1);
		}
	});

	it("keeps consecutive 1. items in one list so numbering continues", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("1. a\n1. b\n1. c", []);
		const lists = find(container, (node) => node.tag === "ol");
		expect(lists).toHaveLength(1);
		expect(lists[0].children.filter((node) => node.tag === "li")).toHaveLength(
			3,
		);
	});

	it("keeps numbered items together across blank-line separators", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		// Regression: an LLM answer that separates numbered items (each with
		// indented sub-bullets) by blank lines previously split every item into
		// its own <ol>, so the browser renumbered each item from 1 — the whole
		// list showed "1." instead of 1, 2, 3, …
		renderer.render(
			[
				"1. 신청서",
				"   - 수수료 발생",
				"",
				"2. 위치도",
				"   - 경계선 표시",
				"",
				"3. 원색사진",
				"",
				"4. 사업자등록증",
			].join("\n"),
			[],
		);
		const lists = find(container, (node) => node.tag === "ol");
		expect(lists).toHaveLength(1);
		const topItems = lists[0].children.filter((node) => node.tag === "li");
		// Fake elements don't aggregate child text, so read the inline spans.
		const itemText = (item: FakeEl): string =>
			item.children
				.filter((node) => node.tag === "span")
				.map((node) => node.textContent)
				.join("");
		expect(topItems.map(itemText)).toEqual([
			"신청서",
			"위치도",
			"원색사진",
			"사업자등록증",
		]);
		// Each sub-bulleted item keeps its nested <ul>.
		for (const item of topItems.slice(0, 2)) {
			expect(item.children.filter((node) => node.tag === "ul")).toHaveLength(1);
		}
	});

	it("ends a list at a blank line followed by a paragraph", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("1. a\n2. b\n\n다음 단락입니다.", []);
		const lists = find(container, (node) => node.tag === "ol");
		expect(lists).toHaveLength(1);
		expect(lists[0].children.filter((node) => node.tag === "li")).toHaveLength(
			2,
		);
		const paragraphs = find(
			container,
			(node) => node.cls === "vault-answer-paragraph",
		);
		expect(paragraphs.map((p) => p.children[0].textContent)).toEqual([
			"다음 단락입니다.",
		]);
	});

	it("renders task-list markers as read-only checkboxes, not literal [ ]", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render(
			["- [ ] 사전 검토 항목", "- [x] 제출 서류 항목", "- 일반 불릿"].join("\n"),
			[],
		);
		// Task items and plain bullets share one list (same as Obsidian).
		const lists = find(container, (node) => node.tag === "ul");
		expect(lists).toHaveLength(1);
		expect(
			lists[0].children.filter((node) => node.tag === "li"),
		).toHaveLength(3);
		const checkboxes = find(container, (node) => node.tag === "input");
		expect(checkboxes).toHaveLength(2);
		expect(
			checkboxes.every(
				(node) =>
					node.attrs["type"] === "checkbox" &&
					node.attrs["disabled"] === "disabled",
			),
		).toBe(true);
		expect(checkboxes[0].attrs["checked"]).toBeUndefined();
		expect(checkboxes[1].attrs["checked"]).toBe("checked");
		// The literal "[ ]" marker never reaches the text.
		const text = find(container, (node) => node.tag === "span")
			.map((node) => node.textContent)
			.join("");
		expect(text).not.toContain("[ ]");
		expect(text).toContain("사전 검토 항목");
		expect(text).toContain("제출 서류 항목");
	});

	it("renders 4+-hash headings (with or without a space) as h6", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("####지상 설치와 용도변경", []);
		const headings = find(container, (node) => node.tag === "h6");
		expect(headings).toHaveLength(1);
		expect(headings[0].children[0].textContent).toBe("지상 설치와 용도변경");
	});

	it("turns [S#] citations into clickable circled-number links and a mapped 근거 list", () => {
		const first: Citation = {
			id: "S1",
			file_path: "5_Wiki/law/지상_화단_전기차충전소_용도변경_요건.md",
			start_line: 42,
			heading_path: ["요약"],
			rank: 1,
			score: 0.8,
		};
		const second: Citation = {
			id: "S2",
			file_path: "5_Wiki/law/지상_화단_전기차충전소_용도변경_요건.md",
			start_line: 45,
			heading_path: ["요약"],
			rank: 2,
			score: 0.7,
		};
		const note = toNoteMarkdown("공사 진행 [S1] 완료 [S2] [S99]", [
			first,
			second,
		]);
		// Direct one-hop links: inline wikilinks labeled ① (same file deduped).
		expect(note.match(/\|①\]\]/g) ?? []).toHaveLength(2);
		expect(note).not.toContain("②");
		expect(note).toContain("[S99]"); // unknown marker kept as-is
		expect(note).toContain("## 근거");
		expect(note).toContain(
			"- ① [[5_Wiki/law/지상_화단_전기차충전소_용도변경_요건]]",
		);
	});

	it("assigns distinct circled numbers to distinct source files", () => {
		const first: Citation = {
			id: "S1",
			file_path: "5_Wiki/law/a.md",
			start_line: 1,
			heading_path: [],
			rank: 1,
			score: 0.8,
		};
		const second: Citation = {
			id: "S2",
			file_path: "5_Wiki/issues/b.md",
			start_line: 1,
			heading_path: [],
			rank: 2,
			score: 0.7,
		};
		const note = toNoteMarkdown("A [S1] B [S2]", [first, second]);
		expect(note).toContain("[[5_Wiki/law/a|①]]");
		expect(note).toContain("[[5_Wiki/issues/b|②]]");
		expect(note).toContain("- ② [[5_Wiki/issues/b]]");
	});

	it("terminates and renders lone heading markers and 7+ hashes as text", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		// Regression: "#" alone previously matched the paragraph terminator but
		// not the heading branch, so index never advanced — an infinite loop.
		// The renderer clears the container per call, so render once with
		// blank-line separators.
		renderer.render("#\n\n####\n\n####### text", []);
		const paragraphs = find(
			container,
			(node) => node.cls === "vault-answer-paragraph",
		);
		expect(paragraphs.length).toBeGreaterThanOrEqual(3);
		expect(
			find(container, (node) => node.textContent === "#").length,
		).toBeGreaterThan(0);
		expect(
			find(container, (node) => node.textContent === "####").length,
		).toBeGreaterThan(0);
		expect(
			find(container, (node) => node.textContent === "####### text").length,
		).toBeGreaterThan(0);
	});

	it("keeps [S#] markers inside code and existing links untouched", () => {
		const citation: Citation = {
			id: "S1",
			file_path: "5_Wiki/law/a.md",
			start_line: 1,
			heading_path: [],
			rank: 1,
			score: 0.8,
		};
		const answer = [
			"코드: `[S1]` 안 건드림",
			"```",
			"[S1]",
			"```",
			"위키링크: [[existing [S1]]]",
			"마크다운 링크: [텍스트 [S1]](https://example.com)",
			"본문 [S1]",
		].join("\n");
		const note = toNoteMarkdown(answer, [citation]);
		expect(note).toContain("`[S1]`");
		expect(note).toContain("```\n[S1]\n```");
		expect(note).toContain("[[existing [S1]]]");
		expect(note).toContain("[텍스트 [S1]](https://example.com)");
		expect(note).toContain("본문 [[5_Wiki/law/a|①]]");
		expect(note).toContain("## 근거");
	});

	it("escapes Obsidian link metacharacters in citation paths", () => {
		const citation: Citation = {
			id: "S1",
			file_path: "5_Wiki/law/C#.md",
			start_line: 1,
			heading_path: [],
			rank: 1,
			score: 0.8,
		};
		const note = toNoteMarkdown("본문 [S1]", [citation]);
		expect(note).toContain("[[5_Wiki/law/C%23|①]]");
		expect(note).toContain("- ① [[5_Wiki/law/C%23]]");
	});

	it("copy button calls back with the raw answer", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		const answer = "복사할 답변 [S1]";
		let copied = "";
		renderer.render(answer, [], (text) => {
			copied = text;
		});
		const copyButton = find(
			container,
			(node) => node.cls.includes("vault-answer-copy"),
		);
		expect(copyButton).toHaveLength(1);
		copyButton[0].handlers.click?.();
		expect(copied).toBe(answer);
	});

	it("renders citations inside bold spans and preserves fenced code blocks", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		const citation: Citation = {
			id: "S1",
			file_path: "Notes/a.md",
			start_line: 1,
			heading_path: [],
			rank: 1,
			score: 0.9,
		};
		const answer = "**핵심 [S1]**\n\n```\n# not a heading\n```";
		renderer.render(answer, [citation]);
		expect(
			find(container, (node) => node.cls.includes("vault-answer-citation")),
		).toHaveLength(1);
		expect(
			find(container, (node) => node.cls.includes("vault-answer-code")),
		).toHaveLength(1);
		expect(find(container, (node) => node.tag === "h3")).toHaveLength(0);
	});

	it("renders action buttons when AnswerToolbarActions are provided", () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		const answer = "테스트 답변";
		let copied = "";
		let created = "";
		let inserted = "";

		renderer.render(answer, [], {
			onCopy: (text) => {
				copied = text;
			},
			onCreateNote: (text) => {
				created = text;
				return true;
			},
			onInsertToActive: (text) => {
				inserted = text;
				return true;
			},
		});

		const buttons = find(container, (node) =>
			node.cls.includes("vault-answer-btn"),
		);
		expect(buttons).toHaveLength(3);

		const copyBtn = find(container, (node) =>
			node.cls.includes("vault-answer-copy"),
		);
		const newNoteBtn = find(container, (node) =>
			node.cls.includes("vault-answer-new-note"),
		);
		const insertBtn = find(container, (node) =>
			node.cls.includes("vault-answer-insert"),
		);

		expect(copyBtn).toHaveLength(1);
		expect(newNoteBtn).toHaveLength(1);
		expect(insertBtn).toHaveLength(1);

		copyBtn[0].handlers.click?.();
		expect(copied).toBe(answer);

		newNoteBtn[0].handlers.click?.();
		expect(created).toBe(answer);

		insertBtn[0].handlers.click?.();
		expect(inserted).toBe(answer);
	});

	it("shows '생성됨 ✓' on note creation success and reverts after timeout", async () => {
		vi.useFakeTimers();
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("테스트 답변", [], {
			onCreateNote: async () => true,
		});

		const newNoteBtn = find(container, (node) =>
			node.cls.includes("vault-answer-new-note"),
		)[0];

		newNoteBtn.handlers.click?.();
		await Promise.resolve(); // flush microtasks

		expect(newNoteBtn.textContent).toBe("생성됨 ✓");
		vi.advanceTimersByTime(1500);
		expect(newNoteBtn.textContent).toBe("새 노트");
		vi.useRealTimers();
	});

	it("does not show '생성됨 ✓' when note creation fails", async () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("테스트 답변", [], {
			onCreateNote: async () => false,
		});

		const newNoteBtn = find(container, (node) =>
			node.cls.includes("vault-answer-new-note"),
		)[0];

		newNoteBtn.handlers.click?.();
		await Promise.resolve(); // flush microtasks

		expect(newNoteBtn.textContent).toBe("새 노트");
	});

	it("restores button text when onCreateNote throws an error", async () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("테스트 답변", [], {
			onCreateNote: async () => {
				throw new Error("저장 실패");
			},
		});

		const newNoteBtn = find(container, (node) =>
			node.cls.includes("vault-answer-new-note"),
		)[0];

		newNoteBtn.handlers.click?.();
		await Promise.resolve();

		expect(newNoteBtn.textContent).toBe("새 노트");
	});

	it("shows '복사됨 ✓' on copy success and reverts after timeout", async () => {
		vi.useFakeTimers();
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("테스트 답변", [], {
			onCopy: async () => true,
		});

		const copyBtn = find(container, (node) =>
			node.cls.includes("vault-answer-copy"),
		)[0];

		copyBtn.handlers.click?.();
		await Promise.resolve();

		expect(copyBtn.textContent).toBe("복사됨 ✓");
		vi.advanceTimersByTime(1500);
		expect(copyBtn.textContent).toBe("복사");
		vi.useRealTimers();
	});

	it("does not show '복사됨 ✓' when onCopy returns false", async () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("테스트 답변", [], {
			onCopy: async () => false,
		});

		const copyBtn = find(container, (node) =>
			node.cls.includes("vault-answer-copy"),
		)[0];

		copyBtn.handlers.click?.();
		await Promise.resolve();

		expect(copyBtn.textContent).toBe("복사");
	});

	it("restores button text when onCopy throws an error", async () => {
		const container = makeEl();
		const renderer = new AnswerRenderer(container as unknown as HTMLElement, {
			openCitation: async () => undefined,
		});
		renderer.render("테스트 답변", [], {
			onCopy: async () => {
				throw new Error("클립보드 실패");
			},
		});

		const copyBtn = find(container, (node) =>
			node.cls.includes("vault-answer-copy"),
		)[0];

		copyBtn.handlers.click?.();
		await Promise.resolve();

		expect(copyBtn.textContent).toBe("복사");
	});
});

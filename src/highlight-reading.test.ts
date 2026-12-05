import { describe, expect, it } from "vitest";

// @vitest-environment jsdom
import type { AnnotationEntry } from "./annotation-parser";
import { highlightPostProcessor } from "./highlight-reading";

const makeStore = (entries: AnnotationEntry[]) => ({
	getAnnotations: () => entries,
});

describe("highlightPostProcessor", () => {
	it("highlights text in a separate Obsidian window", () => {
		const frame = document.createElement("iframe");
		document.body.append(frame);
		try {
			const popup = frame.contentDocument;
			if (popup === null) {
				throw new Error("Expected a separate document");
			}
			const paragraph = popup.createElement("p");
			paragraph.textContent = "A quote";
			const entry: AnnotationEntry = {
				blockId: "ann-1",
				comment: "",
				quote: "quote",
				type: "note",
			};
			highlightPostProcessor(makeStore([entry]))(paragraph, { sourcePath: "Note.md" });
			expect(paragraph.querySelector(".reading-annotation-hl-note")?.textContent).toBe(
				"quote"
			);
		} finally {
			frame.remove();
		}
	});

	it("highlights the full quote span in a single text node paragraph", () => {
		const text =
			"2025年は「AIエージェントを試す・使う」という1年でした。2026年は「AIエージェントを実際に組織で機能させ、アウトカムに変える」ことが主題の1年になると思います。";
		const quote =
			"2026年は「AIエージェントを実際に組織で機能させ、アウトカムに変える」ことが主題の1年になると思います。";

		const el = document.createElement("div");
		const p = document.createElement("p");
		p.textContent = text;
		el.append(p);

		const entry: AnnotationEntry = {
			blockId: "ann-test",
			comment: "",
			quote,
			type: "important",
		};

		const processor = highlightPostProcessor(makeStore([entry]));
		processor(el, { sourcePath: "40-raw/test.md" });

		const span = el.querySelector("span.reading-annotation-hl-important");
		expect(span?.textContent).toBe(quote);
	});

	it("highlights every occurrence of a repeated quote", () => {
		const el = document.createElement("div");
		const p = document.createElement("p");
		p.append(document.createTextNode("cat dog cat"));
		el.append(p);

		const entry: AnnotationEntry = {
			blockId: "ann-1",
			comment: "",
			quote: "cat",
			type: "note",
		};

		highlightPostProcessor(makeStore([entry]))(el, { sourcePath: "40-raw/x.md" });

		expect(el.querySelectorAll("span.reading-annotation-hl-note")).toHaveLength(2);
	});

	it("highlights two quotes that fall in the same text node", () => {
		const el = document.createElement("div");
		const p = document.createElement("p");
		p.append(document.createTextNode("alpha beta gamma"));
		el.append(p);

		const entries: AnnotationEntry[] = [
			{ blockId: "ann-1", comment: "", quote: "alpha", type: "note" },
			{ blockId: "ann-2", comment: "", quote: "gamma", type: "important" },
		];

		highlightPostProcessor(makeStore(entries))(el, { sourcePath: "40-raw/x.md" });

		expect(el.querySelector("span.reading-annotation-hl-note")?.textContent).toBe("alpha");
		expect(el.querySelector("span.reading-annotation-hl-important")?.textContent).toBe("gamma");
	});
});

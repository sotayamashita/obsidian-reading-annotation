import { describe, expect, it } from "vitest";

import { parseAnnotationFile } from "./annotation-parser";
import { ANNOTATION_TYPES } from "./annotation-types";
import { changeAnnotation, replaceAnnotationType } from "./annotation-updater";

describe("replaceAnnotationType", () => {
	const sampleContent = [
		"---",
		'source: "[[40-raw/Article]]"',
		"date: 2026-04-06",
		"type: reading-annotation",
		"---",
		"",
		"> Some quoted text ^ann-abc123",
		"",
		"> [!surprise]",
		"> My comment",
	].join("\n");

	it("replaces the callout type for a matching block ID", () => {
		const result = replaceAnnotationType(sampleContent, "ann-abc123", "question");
		expect(result).toContain("> [!question] 疑問");
		expect(result).not.toContain("> [!surprise]");
		expect(result).toContain("> Some quoted text ^ann-abc123");
		expect(result).toContain("> My comment");
	});

	it("writes a custom label with literal replacement characters", () => {
		const label = { color: "#123456", icon: "tag", id: "label123", label: "費用 $& $$" };
		const result = replaceAnnotationType(sampleContent, "ann-abc123", label.id, [label]);
		expect(result).toContain("> [!label123] 費用 $& $$");
		expect(parseAnnotationFile(result)[0]?.type).toBe(label.id);
	});

	it("returns content unchanged for non-matching block ID", () => {
		const result = replaceAnnotationType(sampleContent, "ann-nonexistent", "question");
		expect(result).toBe(sampleContent);
	});

	it("only changes the targeted entry in multi-entry content", () => {
		const multiContent = [
			"---",
			'source: "[[40-raw/Article]]"',
			"date: 2026-04-06",
			"type: reading-annotation",
			"---",
			"",
			"> First text ^ann-first",
			"",
			"> [!surprise]",
			"> Comment one",
			"",
			"---",
			"",
			"> Second text ^ann-second",
			"",
			"> [!resonance]",
			"> Comment two",
		].join("\n");

		const result = replaceAnnotationType(multiContent, "ann-second", "caution");
		expect(result).toContain("> [!surprise]");
		expect(result).toContain("> [!caution] 注意");
		expect(result).not.toContain("> [!resonance]");
	});

	it("does not rewrite a sibling whose block ID extends the target id", () => {
		const multiContent = [
			"---",
			"type: reading-annotation",
			"---",
			"",
			"> First ^ann-1",
			"",
			"> [!surprise] 驚き",
			"> c1",
			"",
			"---",
			"",
			"> Second ^ann-1x",
			"",
			"> [!resonance] 共感",
			"> c2",
		].join("\n");

		const result = replaceAnnotationType(multiContent, "ann-1", "caution");
		expect(result).toContain("> [!caution] 注意");
		expect(result).toContain("> [!resonance] 共感");
		expect(result.match(/\[!caution\]/gu)).toHaveLength(1);
	});

	it("changes the callout header, not a quote line that starts with [!word]", () => {
		const content = [
			"---",
			"type: reading-annotation",
			"---",
			"",
			"> [!important] keep this quote ^ann-xyz",
			"",
			"> [!surprise] 驚き",
			"> my comment",
		].join("\n");

		const result = replaceAnnotationType(content, "ann-xyz", "question");
		expect(result).toContain("> [!important] keep this quote ^ann-xyz");
		expect(result).toContain("> [!question] 疑問");
		expect(result).not.toContain("> [!surprise] 驚き");
	});
});

describe("changeAnnotation", () => {
	const first = "> Same ^ann-a\n\n> [!note] メモ\n> one";
	const second = "> Same ^ann-ab\n\n> [!note] メモ\n> two";
	const header = "---\ntype: reading-annotation\n---\n";
	const content = `${header}\n${first}\n\n---\n\n${second}`;
	const entry = { blockId: "ann-a", comment: "one", quote: "Same", type: "note" };

	it("updates only the selected entry and keeps its block link", () => {
		const result = changeAnnotation(content, entry, {
			comment: "new\ncomment",
			type: ANNOTATION_TYPES[2],
		});
		expect(parseAnnotationFile(result)[0]).toEqual({
			...entry,
			comment: "new\ncomment",
			type: "question",
		});
		expect(result.endsWith(second)).toBe(true);
	});

	it("removes only the selected entry, preserving the frontmatter and sibling", () => {
		expect(changeAnnotation(content, entry)).toBe(`${header}\n${second}`);
	});

	it("deleting an appended annotation restores the previous file byte for byte", () => {
		const last = { ...entry, blockId: "ann-ab", comment: "two" };
		expect(changeAnnotation(content, last)).toBe(`${header}\n${first}`);
	});

	it("rejects a stale edit or deletion", () => {
		expect(() => changeAnnotation(content.replace("> one", "> changed"), entry)).toThrow(
			"Annotation has changed"
		);
	});
});

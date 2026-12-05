import { TFile } from "obsidian";
import { describe, expect, it, vi } from "vitest";

import { createHighlightStore } from "./highlight-store";

const makeVault = (content: string) => {
	const file = Object.assign(new TFile(), { path: "annotation/Article.md" });
	return {
		cachedRead: vi.fn().mockResolvedValue(content),
		getAbstractFileByPath: (path: string) => (path === file.path ? file : null),
	};
};

describe("highlight-store", () => {
	it("notifies listeners with the changed sourcePath", async () => {
		const content = `---
source: "[[40-raw/Article]]"
date: 2026-04-07
type: reading-annotation
---

> Hello World ^ann-x
`;
		const vault = makeVault(content);
		const store = createHighlightStore(vault);

		const calls: string[] = [];
		store.onDidChange((path) => {
			calls.push(path);
		});

		await store.refreshForPath("40-raw/Article.md");

		expect(calls).toEqual(["40-raw/Article.md"]);
	});
});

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

	it("keeps deleted annotations out of the cache when an earlier read finishes", async () => {
		const path = "Article.md";
		const content =
			"---\ntype: reading-annotation\n---\n\n> Quote ^ann-x\n\n> [!note]\n> Comment";
		const vault = makeVault(content);
		const findFile = vi.fn(vault.getAbstractFileByPath);
		const store = createHighlightStore({ ...vault, getAbstractFileByPath: findFile });
		await store.refreshForPath(path);
		expect(store.getAnnotations(path)).toHaveLength(1);

		let finishRead!: (text: string) => void;
		vault.cachedRead.mockReturnValueOnce(
			// oxlint-disable-next-line promise/avoid-new -- The test controls exactly when the pending vault read finishes.
			new Promise<string>((resolve) => {
				finishRead = resolve;
			})
		);
		const reading = store.refreshForPath(path);
		findFile.mockReturnValue(null);
		await store.refreshForPath(path);
		expect(store.getAnnotations(path)).toEqual([]);

		finishRead(content);
		await reading;
		expect(store.getAnnotations(path)).toEqual([]);
	});
});

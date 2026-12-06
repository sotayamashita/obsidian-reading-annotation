import { App, TFile, WorkspaceLeaf } from "obsidian";
import { describe, expect, it, vi } from "vitest";

import { openPdfLink } from "./pdf-link";

const source = "annotation/book.pdf.md";
const target = "books/book.pdf#page=8&selection=7,0,7,7";

const setup = (paths: string[]) => {
	const file = Object.assign(new TFile(), { path: "books/book.pdf" });
	const leaves = paths.map((path) =>
		Object.assign(new WorkspaceLeaf(), {
			getViewState: () => ({ state: { file: path }, type: "pdf" }),
			openFile: vi.fn().mockReturnValue(Promise.resolve()),
			view: {
				viewer: {
					child: {
						getPage: () => ({
							textLayer: {
								renderingDone: true,
								textLayer: { textDivs: Array.from({ length: 10 }) },
							},
						}),
						highlightText: vi.fn(),
						subpathHighlight: {
							page: 8,
							range: [
								[7, 0],
								[7, 7],
							],
							type: "text",
						},
					},
				},
			},
		})
	);
	const workspace = {
		getLeavesOfType: () => leaves,
		getMostRecentLeaf: () => leaves[0],
		openLinkText: vi.fn().mockReturnValue(Promise.resolve()),
		revealLeaf: vi.fn().mockReturnValue(Promise.resolve()),
	};
	const app = Object.assign(new App(), {
		metadataCache: { getFirstLinkpathDest: () => file },
		workspace,
	});
	return { app, file, leaves, workspace };
};

describe("PDF page links in the annotation sidebar", () => {
	it("navigates the existing tab for the linked PDF to the selected text", async () => {
		const { app, file, leaves, workspace } = setup(["other/book.pdf", "books/book.pdf"]);
		await openPdfLink(app, target, source);
		expect(workspace.openLinkText).not.toHaveBeenCalled();
		expect(leaves[1]?.openFile).toHaveBeenCalledWith(file, {
			active: true,
			eState: { subpath: "#page=8&selection=7,0,7,7" },
		});
		expect(leaves[1]?.view.viewer.child.highlightText).toHaveBeenCalledWith(8, [
			[7, 0],
			[7, 7],
		]);
		expect(leaves[0]?.openFile).not.toHaveBeenCalled();
	});

	it("opens a tab for a PDF that is not open", async () => {
		const { app, workspace } = setup(["other/book.pdf"]);
		await openPdfLink(app, target, source);
		expect(workspace.openLinkText).toHaveBeenCalledExactlyOnceWith(target, source, "tab");
	});
});

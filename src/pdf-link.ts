import type { App, View, WorkspaceLeaf } from "obsidian";

type PdfRange = [[number, number], [number, number]];

interface PdfPage {
	textLayer?: { renderingDone: boolean; textLayer?: { textDivs: Element[] } };
}

interface PdfViewer {
	subpathHighlight?: { type: string; page: number; range?: PdfRange } | null;
	getPage?: (page: number) => PdfPage | undefined;
	highlightText?: (page: number, range: PdfRange) => void;
}

// Obsidian applies a selection when PDF.js renders the text layer. A cached
// page skips that event, so reapply the viewer's parsed selection in that case.
const highlightCachedPage = (
	view: View & { viewer?: { child?: PdfViewer } },
	subpath: string
): void => {
	const child = view.viewer?.child;
	const highlight = child?.subpathHighlight;
	if (highlight?.type !== "text" || !highlight.range) {
		return;
	}
	const { page, range } = highlight;
	if (subpath !== `#page=${page}&selection=${range.join(",")}`) {
		return;
	}
	const layer = child?.getPage?.(page)?.textLayer;
	if (
		layer?.renderingDone === true &&
		range[0][0] >= 0 &&
		range[0][0] <= range[1][0] &&
		range[1][0] < (layer.textLayer?.textDivs.length ?? 0)
	) {
		child?.highlightText?.(page, range);
	}
};

export const openPdfLink = async (
	app: App,
	target: string,
	annotationPath: string
): Promise<void> => {
	const fragment = target.indexOf("#");
	const file = app.metadataCache.getFirstLinkpathDest(target.slice(0, fragment), annotationPath);
	const { workspace } = app;
	const matches = (leaf: WorkspaceLeaf): boolean =>
		leaf.getViewState().state?.["file"] === file?.path;
	const leaves = workspace.getLeavesOfType("pdf");
	const recent = workspace.getMostRecentLeaf();
	const leaf =
		recent && leaves.includes(recent) && matches(recent) ? recent : leaves.find(matches);
	if (file && leaf) {
		await workspace.revealLeaf(leaf);
		const subpath = target.slice(fragment);
		await leaf.openFile(file, { active: true, eState: { subpath } });
		highlightCachedPage(leaf.view, subpath);
		return;
	}
	await workspace.openLinkText(target, annotationPath, "tab");
};

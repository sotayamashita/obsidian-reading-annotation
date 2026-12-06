import type { Plugin } from "obsidian";
import { FileView } from "obsidian";

const getTextOffset = (span: Element, node: Node, offset: number): number => {
	const prefix = span.ownerDocument.createRange();
	prefix.selectNodeContents(span);
	prefix.setEnd(node, offset);
	return prefix.toString().length;
};

const textSpan = (node: Node): HTMLElement | null =>
	(node.instanceOf(Element) ? node : node.parentElement)?.closest<HTMLElement>(
		".textLayer [data-idx]"
	) ?? null;

export const getPdfSelection = (view: FileView) => {
	const selection = view.containerEl.ownerDocument.getSelection();
	if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !view.file) {
		return null;
	}
	const range = selection.getRangeAt(0);
	const start = textSpan(range.startContainer);
	const end = textSpan(range.endContainer);
	const page = start?.closest<HTMLElement>("[data-page-number]");
	const pageNumber = page?.dataset["pageNumber"];
	const text = selection.toString().trim();
	if (
		!start ||
		!end ||
		!page ||
		pageNumber === undefined ||
		!text ||
		!view.containerEl.contains(range.commonAncestorContainer)
	) {
		return null;
	}
	let target = `#page=${pageNumber}`;
	if (page.contains(end)) {
		const offsets = [
			start.dataset["idx"],
			getTextOffset(start, range.startContainer, range.startOffset),
			end.dataset["idx"],
			getTextOffset(end, range.endContainer, range.endOffset),
		];
		target += `&selection=${offsets.join(",")}`;
	}
	return { link: `[[${view.file.path}${target}|p. ${pageNumber}]]`, text };
};

// The command palette moves focus into its search box and clears the native
// selection. Remember completed gestures in the PDF that supplied the text.
export const trackPdfSelection = (plugin: Plugin) => {
	let last: { path: string; selection: ReturnType<typeof getPdfSelection> } | null = null;
	let activeView: FileView | null = null;
	const update = (): void => {
		if (activeView?.file) {
			last = { path: activeView.file.path, selection: getPdfSelection(activeView) };
		}
	};
	const rememberSelection = (): void => {
		if (activeView?.file) {
			const selection = getPdfSelection(activeView);
			if (selection) {
				last = { path: activeView.file.path, selection };
			}
		}
	};
	const detach = (): void => {
		activeView?.containerEl.ownerDocument.removeEventListener(
			"selectionchange",
			rememberSelection
		);
		activeView?.containerEl.removeEventListener("pointerup", update, true);
		activeView?.containerEl.removeEventListener("keyup", update, true);
		last = null;
	};
	const activate = (): void => {
		const view = plugin.app.workspace.getActiveViewOfType(FileView);
		if (view === activeView) {
			return;
		}
		detach();
		activeView = view;
		if (activeView?.getViewType() === "pdf") {
			activeView.containerEl.ownerDocument.addEventListener(
				"selectionchange",
				rememberSelection
			);
			activeView.containerEl.addEventListener("pointerup", update, true);
			activeView.containerEl.addEventListener("keyup", update, true);
		}
	};
	activate();
	plugin.registerEvent(plugin.app.workspace.on("active-leaf-change", activate));
	plugin.register(detach);
	return (view: FileView) =>
		getPdfSelection(view) ??
		(activeView === view && last?.path === view.file?.path ? last?.selection : null);
};

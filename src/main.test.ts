// @vitest-environment jsdom
import { EditorView } from "@codemirror/view";
import { App, MarkdownView, TFile, WorkspaceLeaf } from "obsidian";
import type { MarkdownPostProcessor, MarkdownPostProcessorContext } from "obsidian";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import manifest from "../manifest.json";
import ReadingAnnotationPlugin from "./main";

const makeFile = (path: string) =>
	Object.assign(new TFile(), {
		basename: path.split("/").pop()?.replace(/\.md$/u, "") ?? "",
		path,
	});

const makeView = (path: string | null, mode: "source" | "preview") => {
	const cm = new EditorView();
	onTestFinished(() => {
		cm.destroy();
	});
	const dispatch = vi.spyOn(cm, "dispatch");
	const leaf = new WorkspaceLeaf();
	const view = Object.assign(new MarkdownView(leaf), {
		editor: { cm },
		file: path === null ? null : makeFile(path),
		getMode: () => mode,
		previewMode: { rerender: vi.fn() },
	});
	return { dispatch, leaf: Object.assign(leaf, { view }), rerender: view.previewMode.rerender };
};

const countHighlights = async (processor: MarkdownPostProcessor, sourcePath: string) => {
	const el = document.createElement("div");
	const quote = "fox";
	el.textContent = quote;
	const ctx: MarkdownPostProcessorContext = {
		addChild: vi.fn<() => void>(),
		docId: "test",
		frontmatter: null,
		getSectionInfo: () => null,
		sourcePath,
	};
	await processor(el, ctx);
	return el.querySelectorAll(".reading-annotation-hl").length;
};

describe("initial highlight loading", () => {
	it.each([
		[true, "annotation"],
		[false, "annotation"],
		[true, "Reading/Annotations"],
		[false, "Reading/Annotations"],
	] as const)(
		"loads all open notes when layout is ready (already ready: %s, folder: %s)",
		async (ready, directory) => {
			const editor = makeView("notes/Editor.md", "source");
			const preview = makeView("notes/Preview.md", "preview");
			const duplicate = makeView("notes/Editor.md", "preview");
			const empty = makeView("notes/Empty.md", "source");
			const leaves = [
				editor.leaf,
				preview.leaf,
				duplicate.leaf,
				empty.leaf,
				makeView(null, "source").leaf,
				new WorkspaceLeaf(),
			];
			const files = ["Editor", "Preview"].map((name) => makeFile(`${directory}/${name}.md`));
			const cachedRead = vi.fn(async (file: TFile) => {
				await Promise.resolve();
				return `---
source: "[[notes/${file.basename}]]"
type: reading-annotation
---

> fox ^ann-1

> [!surprise] test
> reload
`;
			});
			const onLayoutReady = vi.fn<(listener: () => void) => void>((listener) => {
				if (ready) {
					listener();
				}
			});
			const rightSplit = {};
			const restored = {
				getRoot: () => rightSplit,
				loadIfDeferred: vi.fn().mockReturnValue(Promise.resolve()),
			};
			const app = Object.assign(new App(), {
				vault: {
					cachedRead,
					getAbstractFileByPath: (path: string) =>
						files.find((file) => file.path === path),
					on: vi.fn(),
				},
				workspace: {
					ensureSideLeaf: vi.fn().mockResolvedValue(new WorkspaceLeaf()),
					getActiveViewOfType: () => null,
					getLeavesOfType: () => (ready ? [] : [restored]),
					iterateAllLeaves: (visit: (leaf: WorkspaceLeaf) => void) => {
						for (const leaf of leaves) {
							visit(leaf);
						}
					},
					on: vi.fn(),
					onLayoutReady,
					rightSplit,
				},
			});
			const registerProcessor = vi.fn<(processor: MarkdownPostProcessor) => void>();
			const plugin = Object.assign(new ReadingAnnotationPlugin(app, manifest), {
				app,
				loadData: vi
					.fn()
					.mockResolvedValue(
						directory === "annotation" ? null : { annotationDirectory: directory }
					),
				register: vi.fn(),
				registerEditorExtension: vi.fn(),
				registerMarkdownPostProcessor: registerProcessor,
				saveData: vi.fn<() => Promise<void>>().mockReturnValue(Promise.resolve()),
			});
			await plugin.onload();
			if (!ready) {
				expect(app.workspace.ensureSideLeaf).not.toHaveBeenCalled();
				expect(cachedRead).not.toHaveBeenCalled();
				const [listener] = onLayoutReady.mock.calls[0] ?? [];
				if (!listener) {
					throw new Error("Layout listener was not registered");
				}
				listener();
			}
			await vi.waitFor(() => {
				if (ready) {
					expect(app.workspace.ensureSideLeaf).toHaveBeenCalledExactlyOnceWith(
						"reading-annotation-view",
						"right",
						{ active: false, reveal: false }
					);
				} else {
					expect(restored.loadIfDeferred).toHaveBeenCalledOnce();
					expect(app.workspace.ensureSideLeaf).not.toHaveBeenCalled();
				}
			});
			await vi.waitFor(() => {
				expect(duplicate.dispatch).toHaveBeenCalledTimes(1);
			});
			expect(editor.dispatch).toHaveBeenCalledTimes(1);
			expect(preview.dispatch).toHaveBeenCalledTimes(1);
			const [processor] = registerProcessor.mock.calls[0] ?? [];
			if (!processor) {
				throw new Error("Highlight processor was not registered");
			}
			expect(await countHighlights(processor, "notes/Editor.md")).toBe(1);
			expect(await countHighlights(processor, "notes/Preview.md")).toBe(1);
			expect(await countHighlights(processor, "notes/Empty.md")).toBe(0);
			expect(cachedRead).toHaveBeenCalledTimes(2);
			expect(preview.rerender).toHaveBeenCalledExactlyOnceWith(true);
			expect(duplicate.rerender).toHaveBeenCalledExactlyOnceWith(true);
			expect(editor.rerender).not.toHaveBeenCalled();
			expect(empty.rerender).not.toHaveBeenCalled();
			await plugin.setAnnotationDirectory("Another/Folder/");
			expect(plugin.saveData).toHaveBeenCalledWith({
				annotationDirectory: "Another/Folder",
				annotationTypes: plugin.annotationTypes,
			});
			expect(plugin.annotationDirectory).toBe("Another/Folder");
			expect(await countHighlights(processor, "notes/Editor.md")).toBe(0);
			expect(await countHighlights(processor, "notes/Preview.md")).toBe(0);
			expect(preview.rerender).toHaveBeenCalledTimes(2);
			await plugin.setAnnotationDirectory(directory);
			expect(await countHighlights(processor, "notes/Editor.md")).toBe(1);
			expect(await countHighlights(processor, "notes/Preview.md")).toBe(1);
		}
	);
});

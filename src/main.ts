import type { EditorView } from "@codemirror/view";
import type { Editor } from "obsidian";
import { FileView, MarkdownView, Plugin, TFile } from "obsidian";

import { openAnnotationModal, showNotice } from "./annotate";
import { ANNOTATION_DIR, getAnnotationType, isAnnotationPath } from "./annotation-types";
import type { AnnotationType } from "./annotation-types";
import { AnnotationView, VIEW_TYPE_ANNOTATION } from "./annotation-view";
import { getAnnotationPath } from "./annotation-writer";
import { createHighlightExtension, dispatchRefreshHighlights } from "./highlight-editor";
import { highlightPostProcessor } from "./highlight-reading";
import { createHighlightStore } from "./highlight-store";
import type { HighlightStore } from "./highlight-store";
import { registerPdfMenu } from "./pdf-menu";
import { trackPdfSelection } from "./pdf-selection";
import {
	AnnotationSettingTab,
	normalizeAnnotationDirectory,
	readAnnotationSettings,
	isLabelColor,
	isLabelText,
} from "./settings";

const getEditorView = (editor: Editor & { readonly cm?: EditorView }): EditorView | null =>
	editor.cm ?? null;

const refreshHighlights = (mdView: MarkdownView): void => {
	// Refresh the editor decorations even while the editor is hidden
	// behind reading mode, so switching back shows fresh highlights.
	const cmView = getEditorView(mdView.editor);
	if (cmView) {
		dispatchRefreshHighlights(cmView);
	}
	// Reading mode is rendered by post-processors, which the CM
	// dispatch does not re-run — re-render the preview as well.
	if (mdView.getMode() === "preview") {
		mdView.previewMode.rerender(true);
	}
};

export default class ReadingAnnotationPlugin extends Plugin {
	annotationDirectory = ANNOTATION_DIR;
	annotationTypes: readonly AnnotationType[] = [];
	private pendingSave = Promise.resolve();
	private store!: HighlightStore;
	private pdfSelection!: ReturnType<typeof trackPdfSelection>;

	override async onload(): Promise<void> {
		const settings = await readAnnotationSettings(this);
		this.annotationDirectory = settings.annotationDirectory;
		this.annotationTypes = settings.annotationTypes;
		this.addSettingTab(new AnnotationSettingTab(this.app, this));

		const getDirectory = () => this.annotationDirectory;
		this.pdfSelection = trackPdfSelection(this);
		registerPdfMenu(this);
		const store = createHighlightStore(this.app.vault, getDirectory);
		this.store = store;
		this.registerView(VIEW_TYPE_ANNOTATION, (leaf) => new AnnotationView(leaf, store, this));

		const getColor = (id: string) => getAnnotationType(id, this.annotationTypes)?.color;
		this.registerMarkdownPostProcessor(highlightPostProcessor(store, getDirectory, getColor));
		this.registerEditorExtension(createHighlightExtension(store, getDirectory, getColor));

		const dispatchToFile = (path: string): void => {
			for (const mdView of this.openMarkdownViews()) {
				if (mdView.file?.path !== path) {
					continue;
				}
				refreshHighlights(mdView);
			}
		};

		this.register(store.onDidChange(dispatchToFile));

		this.app.workspace.onLayoutReady(() => {
			this.scheduleAnnotationTab();
			void this.refreshOpenNotes();
		});

		// Refresh every open pane whose annotation file changed — created,
		// modified, deleted, or renamed — not just the active one, so split
		// panes and background notes stay in sync with what is on disk.
		const refreshAffectedSources = (annotationPath: string): void => {
			const sourcePaths = new Set<string>();
			for (const file of this.openSourceFiles()) {
				if (getAnnotationPath(file.path, getDirectory()) === annotationPath) {
					sourcePaths.add(file.path);
				}
			}
			for (const path of sourcePaths) {
				void store.refreshForPath(path);
			}
		};

		// Only annotation-file changes affect highlights; a non-annotation path
		// never matches a source note's annotation path, so skip it instead of
		// scanning every open leaf on each unrelated vault event.
		const onAnnotationFileChanged = (path: string): void => {
			if (isAnnotationPath(path, getDirectory())) {
				refreshAffectedSources(path);
			}
		};

		this.registerEvent(
			this.app.vault.on("create", (file) => {
				onAnnotationFileChanged(file.path);
			})
		);
		this.registerEvent(
			this.app.vault.on("modify", (file) => {
				onAnnotationFileChanged(file.path);
			})
		);
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				onAnnotationFileChanged(file.path);
			})
		);
		this.registerEvent(
			this.app.vault.on("rename", (file, oldPath) => {
				onAnnotationFileChanged(oldPath);
				onAnnotationFileChanged(file.path);
				// A source note moved → re-resolve its highlights for the new path.
				if (file instanceof TFile && !isAnnotationPath(file.path, getDirectory())) {
					void store.refreshForPath(file.path);
				}
			})
		);

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", () => {
				const activeFile = this.app.workspace.getActiveFile();
				if (!activeFile) {
					return;
				}
				void store.refreshForPath(activeFile.path);
			})
		);

		this.addCommand({
			callback: () => {
				void this.activateView();
			},
			id: "open-annotation-panel",
			name: "Open annotation panel",
		});

		this.addCommand({
			checkCallback: (checking) => this.annotateSelection(checking),
			id: "annotate",
			name: "Annotate selection",
		});

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor, view) => {
				const selection = editor.getSelection();
				if (!selection) {
					return;
				}

				menu.addItem((item) => {
					item.setTitle("Annotate")
						.setIcon("message-square")
						.onClick(() => {
							if (view instanceof MarkdownView) {
								openAnnotationModal(this, selection, view.file);
							}
						});
				});
			})
		);
	}

	private async queueSave(save: () => Promise<void>): Promise<void> {
		const previous = this.pendingSave;
		this.pendingSave = (async () => {
			try {
				await previous;
			} catch {
				// The caller handles its own save error. Later changes can still be saved.
			}
			await save();
		})();
		await this.pendingSave;
	}

	async setAnnotationDirectory(value: string): Promise<void> {
		const directory = normalizeAnnotationDirectory(value);
		await this.queueSave(async () => {
			if (directory === this.annotationDirectory) {
				return;
			}
			await this.saveData({
				annotationDirectory: directory,
				annotationTypes: this.annotationTypes,
			});
			this.annotationDirectory = directory;
			await this.refreshOpenNotes();
			this.refreshPanels();
		});
	}

	async saveLabel(id: string, label: string, color: string): Promise<void> {
		if (!isLabelText(label) || !isLabelColor(color)) {
			throw new Error("Enter a label name and choose a color.");
		}
		await this.queueSave(async () => {
			const types = [...this.annotationTypes];
			const index = types.findIndex((type) => type.id === id);
			const type = { color, icon: types[index]?.icon ?? "tag", id, label: label.trim() };
			if (index === -1) {
				types.push(type);
			} else {
				types[index] = type;
			}
			await this.saveData({
				annotationDirectory: this.annotationDirectory,
				annotationTypes: types,
			});
			this.annotationTypes = types;
			for (const view of this.openMarkdownViews()) {
				refreshHighlights(view);
			}
			this.refreshPanels();
		});
	}

	private refreshPanels(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ANNOTATION)) {
			if (leaf.view instanceof AnnotationView) {
				leaf.view.refresh();
			}
		}
	}

	private scheduleAnnotationTab(): void {
		// Obsidian temporarily turns restored plugin tabs into empty leaves during reload.
		const sidebarTimer = window.setTimeout(() => {
			const { workspace } = this.app;
			const existing = workspace
				.getLeavesOfType(VIEW_TYPE_ANNOTATION)
				.find((leaf) => leaf.getRoot() === workspace.rightSplit);
			if (existing) {
				void existing.loadIfDeferred();
			} else {
				void workspace.ensureSideLeaf(VIEW_TYPE_ANNOTATION, "right", {
					active: false,
					reveal: false,
				});
			}
		}, 250);
		this.register(() => {
			window.clearTimeout(sidebarTimer);
		});
	}

	private async refreshOpenNotes(): Promise<void> {
		const paths = new Set<string>();
		for (const file of this.openSourceFiles()) {
			paths.add(file.path);
		}
		await Promise.all(
			[...paths].map(async (path) => {
				await this.store.refreshForPath(path);
			})
		);
	}

	private annotateSelection(checking: boolean): boolean {
		const { workspace } = this.app;
		const markdown = workspace.getActiveViewOfType(MarkdownView);
		if (markdown) {
			if (!checking) {
				openAnnotationModal(this, markdown.editor.getSelection(), markdown.file);
			}
			return true;
		}
		const view = workspace.getActiveViewOfType(FileView);
		if (view?.getViewType() !== "pdf") {
			return false;
		}
		const selection = this.pdfSelection(view);
		if (selection && !checking) {
			openAnnotationModal(this, selection.text, view.file, selection.link);
		}
		return Boolean(selection);
	}

	private openSourceFiles(): TFile[] {
		const files: TFile[] = [];
		this.app.workspace.iterateAllLeaves(({ view }) => {
			if (
				(view instanceof MarkdownView ||
					(view instanceof FileView && view.getViewType() === "pdf")) &&
				view.file
			) {
				files.push(view.file);
			}
		});
		return files;
	}

	private openMarkdownViews(): MarkdownView[] {
		const views: MarkdownView[] = [];
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView) {
				views.push(leaf.view);
			}
		});
		return views;
	}

	private async activateView(): Promise<void> {
		const { workspace } = this.app;
		const leaves = workspace.getLeavesOfType(VIEW_TYPE_ANNOTATION);

		let [leaf] = leaves;
		if (!leaf) {
			const rightLeaf = workspace.getRightLeaf(false);
			if (!rightLeaf) {
				showNotice("Could not open the annotation panel");
				return;
			}
			leaf = rightLeaf;
			await leaf.setViewState({ active: true, type: VIEW_TYPE_ANNOTATION });
		}

		await workspace.revealLeaf(leaf);
	}
}

import { Component, debounce, ItemView, MarkdownRenderer, Menu, setIcon, TFile } from "obsidian";
import type { WorkspaceLeaf } from "obsidian";

import { renderHeader } from "./annotation-header";
import { AnnotationModal } from "./annotation-modal";
import type { AnnotationEntry } from "./annotation-parser";
import { badgeTextColor, getAnnotationType } from "./annotation-types";
import { changeAnnotation, replaceAnnotationType } from "./annotation-updater";
import { getAnnotationPath } from "./annotation-writer";
import type { HighlightStore } from "./highlight-store";
import type ReadingAnnotationPlugin from "./main";
import { openPdfLink } from "./pdf-link";
import { truncateQuote } from "./truncate-quote";

export const VIEW_TYPE_ANNOTATION = "reading-annotation-view";

const DEBOUNCE_MS = 300;

export class AnnotationView extends ItemView {
	private readonly store: HighlightStore;
	private readonly plugin: ReadingAnnotationPlugin;
	private lastFilePath: string | null = null;
	private pendingFlashBlockId: string | null = null;
	private renderComponent: Component | null = null;
	private readonly debouncedRefresh = debounce(() => {
		this.refresh();
	}, DEBOUNCE_MS);

	constructor(leaf: WorkspaceLeaf, store: HighlightStore, plugin: ReadingAnnotationPlugin) {
		super(leaf);
		this.store = store;
		this.plugin = plugin;
	}

	private readonly title = "Annotations";
	override icon = "message-square";
	readonly type = VIEW_TYPE_ANNOTATION;
	override getViewType(): string {
		return this.type;
	}

	override getDisplayText(): string {
		return this.title;
	}

	override async onOpen(): Promise<void> {
		// Switch the displayed file when the active leaf changes.
		this.registerEvent(
			this.app.workspace.on("active-leaf-change", () => {
				const newPath = this.app.workspace.getActiveFile()?.path ?? null;
				if (newPath !== this.lastFilePath) {
					this.refresh();
				}
			})
		);
		// Re-render when the store's entries for the active file change, instead
		// of re-reading and re-parsing the annotation file ourselves.
		this.register(
			this.store.onDidChange((sourcePath) => {
				if (sourcePath === this.app.workspace.getActiveFile()?.path) {
					this.debouncedRefresh();
				}
			})
		);
		await super.onOpen();
		this.refresh();
	}

	override async onClose(): Promise<void> {
		this.debouncedRefresh.cancel();
		this.contentEl.empty();
		await super.onClose();
	}

	refresh(): void {
		const container = this.contentEl;
		// Unload the markdown child components from the previous render; empty()
		// only clears the DOM and would otherwise leak one Component per refresh.
		if (this.renderComponent) {
			// oxlint-disable-next-line unicorn/prefer-dom-node-remove -- Obsidian Component.removeChild unloads the child and detaches it from its lifecycle owner.
			this.removeChild(this.renderComponent);
			this.renderComponent = null;
		}
		container.empty();

		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			this.lastFilePath = null;
			container.createEl("p", {
				cls: "reading-annotation-empty",
				text: "No active file",
			});
			return;
		}

		this.lastFilePath = activeFile.path;
		const entries = this.store.getAnnotations(activeFile.path);

		if (entries.length === 0) {
			container.createEl("p", {
				cls: "reading-annotation-empty",
				text: "No annotations for this file",
			});
			return;
		}

		const annotationPath = getAnnotationPath(activeFile.path, this.plugin.annotationDirectory);
		const annotationFile = this.app.vault.getAbstractFileByPath(annotationPath);
		const editableFile = annotationFile instanceof TFile ? annotationFile : null;

		const header = container.createDiv({
			cls: "reading-annotation-header",
		});
		renderHeader(header, entries.length, () => {
			void this.app.workspace.openLinkText(annotationPath, "");
		});

		const list = container.createDiv({ cls: "reading-annotation-list" });

		// One child component per render pass; unloaded at the next refresh.
		const renderComponent = new Component();
		this.addChild(renderComponent);
		this.renderComponent = renderComponent;

		for (const entry of entries) {
			this.renderCard(list, entry, editableFile, annotationPath, renderComponent);
		}
	}

	private editAnnotation(entry: AnnotationEntry, file: TFile): void {
		const sourceLink =
			/(?:^|\n\n)(?<link>\[\[[^\n]+\.pdf#page=\d+(?:&selection=[\d,]+)?\|p\. \d+\]\])$/iu.exec(
				entry.comment
			);
		const comment = sourceLink ? entry.comment.slice(0, sourceLink.index) : entry.comment;
		new AnnotationModal(
			this.app,
			entry.quote,
			this.plugin.annotationTypes,
			async (type, value) => {
				const fullComment = [value, sourceLink?.groups?.["link"]]
					.filter(Boolean)
					.join("\n\n");
				await this.app.vault.process(file, (data) =>
					changeAnnotation(data, entry, { comment: fullComment, type })
				);
			},
			{
				comment,
				remove: async () => {
					await this.app.vault.process(file, (data) => changeAnnotation(data, entry));
				},
				type: entry.type,
			}
		).open();
	}

	private renderCard(
		list: HTMLElement,
		entry: AnnotationEntry,
		editableFile: TFile | null,
		annotationPath: string,
		renderComponent: Component
	): void {
		const cardClasses = ["reading-annotation-card", `reading-annotation-card-${entry.type}`];
		if (entry.blockId && entry.blockId === this.pendingFlashBlockId) {
			cardClasses.push("reading-annotation-card-flash");
			this.pendingFlashBlockId = null;
		}
		const card = list.createDiv({ cls: cardClasses });

		const cardHeader = card.createDiv({ cls: "reading-annotation-card-header" });

		const badgeClasses = ["reading-annotation-badge", `reading-annotation-badge-${entry.type}`];
		if (entry.blockId && editableFile) {
			badgeClasses.push("reading-annotation-badge-interactive");
		}
		const type = getAnnotationType(entry.type, this.plugin.annotationTypes);
		if (type) {
			card.style.setProperty("--ra-label-color", type.color);
			card.style.setProperty("--ra-badge-text", badgeTextColor(type.color));
		}
		const badge = cardHeader.createEl("span", {
			cls: badgeClasses,
			text: type?.label ?? entry.type,
		});

		if (entry.blockId && editableFile) {
			badge.setAttribute("role", "button");
			badge.setAttribute("aria-label", "Change annotation type");
			badge.addEventListener("click", (e) => {
				const menu = new Menu();
				for (const t of this.plugin.annotationTypes) {
					if (t.id === entry.type) {
						continue;
					}
					menu.addItem((item) => {
						item.setTitle(t.label)
							.setIcon(t.icon)
							.onClick(() => {
								this.pendingFlashBlockId = entry.blockId;
								void this.app.vault.process(editableFile, (data) =>
									replaceAnnotationType(
										data,
										entry.blockId,
										t.id,
										this.plugin.annotationTypes
									)
								);
							});
					});
				}
				menu.showAtMouseEvent(e);
			});
		}

		const actions = cardHeader.createDiv({ cls: "reading-annotation-card-actions" });
		if (editableFile) {
			const edit = actions.createEl("button", {
				attr: { "aria-label": "Edit annotation" },
				cls: "clickable-icon",
			});
			setIcon(edit, "pencil");
			edit.addEventListener("click", () => {
				this.editAnnotation(entry, editableFile);
			});
		}
		if (entry.blockId) {
			const linkBtn = actions.createEl("button", {
				attr: { "aria-label": "Open in annotation file" },
				cls: "reading-annotation-card-link clickable-icon",
			});
			setIcon(linkBtn, "external-link");
			linkBtn.addEventListener("click", () => {
				void this.app.workspace.openLinkText(`${annotationPath}#^${entry.blockId}`, "");
			});
		}

		const quoteEl = card.createEl("blockquote", {
			cls: "reading-annotation-quote",
		});
		void MarkdownRenderer.render(
			this.app,
			truncateQuote(entry.quote, 150),
			quoteEl,
			annotationPath,
			renderComponent
		);

		if (entry.comment) {
			const commentEl = card.createDiv({
				cls: "reading-annotation-comment",
			});
			commentEl.addEventListener("click", (event) => {
				const link =
					event.target instanceof
					(commentEl.ownerDocument.defaultView?.Element ?? Element)
						? event.target.closest<HTMLAnchorElement>("a.internal-link")
						: null;
				const target = link?.dataset["href"];
				if (target !== undefined && /\.pdf#page=\d+/iu.test(target)) {
					event.preventDefault();
					event.stopPropagation();
					void openPdfLink(this.app, target, annotationPath);
				}
			});
			void MarkdownRenderer.render(
				this.app,
				entry.comment,
				commentEl,
				annotationPath,
				renderComponent
			);
		}
	}
}

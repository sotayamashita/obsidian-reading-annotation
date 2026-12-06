import type { App } from "obsidian";
import { ButtonComponent, Modal, Notice, Setting } from "obsidian";

import { getAnnotationType } from "./annotation-types";
import type { AnnotationType } from "./annotation-types";
import { truncateQuote } from "./truncate-quote";

interface ExistingAnnotation {
	type: string;
	comment: string;
	remove: () => Promise<void>;
}

const PREVIEW_MAX_LENGTH = 200;

export class AnnotationModal extends Modal {
	private readonly types: readonly AnnotationType[];
	private selectedType: AnnotationType | undefined;
	private comment = "";
	private busy = false;
	private readonly existing: ExistingAnnotation | undefined;
	private readonly selectedText: string;
	private readonly onSubmit: (annotationType: AnnotationType, comment: string) => Promise<void>;

	constructor(
		app: App,
		selectedText: string,
		types: readonly AnnotationType[],
		onSubmit: (annotationType: AnnotationType, comment: string) => Promise<void>,
		existing?: ExistingAnnotation
	) {
		super(app);
		this.types = types;
		this.existing = existing;
		if (existing) {
			this.selectedType = getAnnotationType(existing.type, types);
			this.comment = existing.comment;
		}
		this.selectedText = selectedText;
		this.onSubmit = onSubmit;
	}

	override onOpen(): void {
		this.setTitle(this.existing ? "Edit annotation" : "Annotate");
		const { contentEl } = this;

		const preview = truncateQuote(this.selectedText, PREVIEW_MAX_LENGTH);

		const previewEl = contentEl.createDiv({
			cls: "reading-annotation-preview",
		});
		previewEl.createEl("blockquote", { text: preview });

		new Setting(contentEl).setName("Type").addDropdown((dropdown) => {
			dropdown.addOption("", "Select a type");
			for (const t of this.types) {
				dropdown.addOption(t.id, t.label);
			}
			dropdown.setValue(this.selectedType?.id ?? "");
			dropdown.onChange((value) => {
				this.selectedType = getAnnotationType(value, this.types);
			});
		});

		new Setting(contentEl).setName("Comment").addTextArea((textarea) => {
			textarea.setValue(this.comment);
			const { inputEl } = textarea;
			inputEl.rows = 4;
			inputEl.addClass("reading-annotation-comment-input");
			textarea.onChange((value) => {
				this.comment = value;
			});
			inputEl.addEventListener("keydown", (e: KeyboardEvent) => {
				// Ignore Enter while an IME composition is in flight, so confirming
				// a Japanese conversion does not submit and close the modal.
				if (e.isComposing) {
					return;
				}
				if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
					e.preventDefault();
					this.submit();
				}
			});
		});

		const actions = contentEl.createDiv({ cls: "reading-annotation-modal-actions" });
		const { existing } = this;
		if (existing) {
			new ButtonComponent(actions)
				.setButtonText("Delete")
				.setDestructive()
				.setClass("reading-annotation-delete")
				.onClick(() => {
					void this.run(existing.remove);
				});
		}
		new ButtonComponent(actions).setButtonText("Cancel").onClick(() => {
			if (!this.busy) {
				this.close();
			}
		});
		new ButtonComponent(actions)
			.setButtonText("Save")
			.setCta()
			.onClick(() => {
				this.submit();
			});
	}

	override onClose(): void {
		this.contentEl.empty();
	}

	private submit(): void {
		const type = this.selectedType;
		if (!type) {
			void new Notice("Select an annotation type");
			return;
		}
		void this.run(async () => {
			await this.onSubmit(type, this.comment);
		});
	}

	private async run(action: () => Promise<void>): Promise<void> {
		if (this.busy) {
			return;
		}
		this.busy = true;
		try {
			await action();
			this.close();
		} catch (error) {
			void new Notice(error instanceof Error ? error.message : "Could not update annotation");
		} finally {
			this.busy = false;
		}
	}
}

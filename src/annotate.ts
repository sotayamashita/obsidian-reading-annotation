import { Notice } from "obsidian";
import type { App, Editor, MarkdownView } from "obsidian";

import { AnnotationModal } from "./annotation-modal";
import { ANNOTATION_DIR } from "./annotation-types";
import { writeAnnotation } from "./annotation-writer";

export const showNotice = (message: string) => new Notice(message);

/**
 * Open the annotation modal for the current selection and persist the result.
 * Lives outside main.ts so the plugin entry point stays focused on lifecycle.
 */
export const openAnnotationModal = (
	app: App,
	editor: Editor,
	view: MarkdownView,
	directory = ANNOTATION_DIR
): void => {
	const selection = editor.getSelection();
	if (!selection) {
		showNotice("Select text to annotate");
		return;
	}

	const { file } = view;
	if (!file) {
		showNotice("No active file");
		return;
	}

	const modal = new AnnotationModal(app, selection, async (annotationType, comment) => {
		try {
			await writeAnnotation(
				app.vault,
				file.path,
				selection,
				annotationType,
				comment,
				directory
			);
			showNotice("Annotation saved");
		} catch (error) {
			console.error("Reading Annotation:", error);
			showNotice(error instanceof Error ? error.message : "Failed to save annotation");
		}
	});
	modal.open();
};

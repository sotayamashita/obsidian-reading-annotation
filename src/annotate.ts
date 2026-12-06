import { Notice } from "obsidian";
import type { TFile } from "obsidian";

import { AnnotationModal } from "./annotation-modal";
import { writeAnnotation } from "./annotation-writer";
import type ReadingAnnotationPlugin from "./main";

export const showNotice = (message: string) => new Notice(message);

/**
 * Open the annotation modal for the current selection and persist the result.
 * Lives outside main.ts so the plugin entry point stays focused on lifecycle.
 */
export const openAnnotationModal = (
	plugin: ReadingAnnotationPlugin,
	selection: string,
	file: TFile | null,
	sourceLink = ""
): void => {
	if (!selection) {
		showNotice("Select text to annotate");
		return;
	}

	if (!file) {
		showNotice("No active file");
		return;
	}

	const directory = plugin.annotationDirectory;
	const modal = new AnnotationModal(
		plugin.app,
		selection,
		plugin.annotationTypes,
		async (annotationType, comment) => {
			try {
				await writeAnnotation(
					plugin.app.vault,
					file.path,
					selection,
					annotationType,
					[comment, sourceLink].filter(Boolean).join("\n\n"),
					directory
				);
				showNotice("Annotation saved");
			} catch (error) {
				console.error("Reading Annotation:", error);
				showNotice(error instanceof Error ? error.message : "Failed to save annotation");
			}
		}
	);
	modal.open();
};

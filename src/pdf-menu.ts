import { around } from "monkey-around";
import { FileView, Menu } from "obsidian";

import { openAnnotationModal } from "./annotate";
import type ReadingAnnotationPlugin from "./main";
import { getPdfSelection } from "./pdf-selection";

const addPdfAction = (
	plugin: ReadingAnnotationPlugin,
	menu: Menu,
	target: EventTarget | null
): void => {
	for (const { view } of plugin.app.workspace.getLeavesOfType("pdf")) {
		if (!(view instanceof FileView) || !view.file) {
			continue;
		}
		const { containerEl, file } = view;
		if (
			!(target instanceof (containerEl.ownerDocument.defaultView?.Element ?? Element)) ||
			!containerEl.contains(target) ||
			!target.closest(".page")
		) {
			continue;
		}
		const selection = getPdfSelection(view);
		if (selection) {
			menu.addItem((item) => {
				item.setSection("selection")
					.setTitle("Annotate")
					.setIcon("message-square")
					.onClick(() => {
						openAnnotationModal(plugin, selection.text, file, selection.link);
					});
			});
		}
		return;
	}
};

export const registerPdfMenu = (plugin: ReadingAnnotationPlugin): void => {
	// The PDF viewer creates its own Menu without emitting editor-menu.
	plugin.register(
		around(Menu.prototype, {
			showAtMouseEvent: (next) =>
				function showPdfMenu(this: Menu, event: MouseEvent) {
					if (event.type === "contextmenu") {
						addPdfAction(plugin, this, event.target);
					}
					return next.call(this, event);
				},
		})
	);
};

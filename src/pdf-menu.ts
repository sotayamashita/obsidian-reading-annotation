import { around } from "monkey-around";
import { FileView, Menu } from "obsidian";
import type { App, Plugin } from "obsidian";

import { openAnnotationModal } from "./annotate";
import { getPdfSelection } from "./pdf-selection";

const addPdfAction = (
	app: App,
	menu: Menu,
	target: EventTarget | null,
	getDirectory: () => string
): void => {
	for (const { view } of app.workspace.getLeavesOfType("pdf")) {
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
						openAnnotationModal(
							app,
							selection.text,
							file,
							getDirectory(),
							selection.link
						);
					});
			});
		}
		return;
	}
};

export const registerPdfMenu = (plugin: Plugin, getDirectory: () => string): void => {
	// The PDF viewer creates its own Menu without emitting editor-menu.
	plugin.register(
		around(Menu.prototype, {
			showAtMouseEvent: (next) =>
				function showPdfMenu(this: Menu, event: MouseEvent) {
					if (event.type === "contextmenu") {
						addPdfAction(plugin.app, this, event.target, getDirectory);
					}
					return next.call(this, event);
				},
		})
	);
};

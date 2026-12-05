import { setIcon } from "obsidian";

export interface HeaderContainer {
	createEl: (
		tag: keyof HTMLElementTagNameMap,
		opts?: {
			text?: string;
			cls?: string;
			attr?: Record<string, string>;
		}
	) => HTMLElement;
}

export const renderHeader = (
	container: HeaderContainer,
	count: number,
	onOpenFile: () => void
): void => {
	container.createEl("div", {
		cls: "reading-annotation-header-title",
		text: `Annotations (${count})`,
	});

	const btn = container.createEl("button", {
		attr: { "aria-label": "Open annotation file" },
		cls: "reading-annotation-open-file clickable-icon",
	});
	setIcon(btn, "external-link");
	btn.addEventListener("click", onOpenFile);
};

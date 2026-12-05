// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { renderHeader } from "./annotation-header";

const makeContainer = () => {
	const root = document.createElement("div");
	return {
		createEl: (
			tag: string,
			options?: { text?: string; cls?: string; attr?: Record<string, string> }
		) => {
			const element = document.createElement(tag);
			element.className = options?.cls ?? "";
			element.textContent = options?.text ?? "";
			for (const [name, value] of Object.entries(options?.attr ?? {})) {
				element.setAttribute(name, value);
			}
			root.append(element);
			return element;
		},
		root,
	};
};

describe("renderHeader", () => {
	it("renders annotation count and open-file button", () => {
		const container = makeContainer();
		renderHeader(container, 3, vi.fn<() => void>());
		expect(container.root.querySelector(".reading-annotation-header-title")?.textContent).toBe(
			"Annotations (3)"
		);
		expect(
			container.root
				.querySelector("button")
				?.classList.contains("reading-annotation-open-file")
		).toBe(true);
	});
	it("calls onOpenFile when the button is clicked", () => {
		const container = makeContainer();
		const open = vi.fn<() => void>();
		renderHeader(container, 2, open);
		container.root.querySelector("button")?.click();
		expect(open).toHaveBeenCalledOnce();
	});
});

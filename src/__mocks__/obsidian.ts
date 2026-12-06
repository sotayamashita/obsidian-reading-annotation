import { vi } from "vitest";

export const App = vi.fn();
export const WorkspaceLeaf = vi.fn();
export const TFile = vi.fn();
export const TFolder = vi.fn();
export const FileView = vi.fn();
export const MarkdownView = vi.fn();
export const PluginSettingTab = vi.fn();
export const ItemView = vi.fn();
export const Modal = vi.fn();
export const Notice = vi.fn();
export const Setting = vi.fn();
export const Menu = vi.fn();
export const Component = vi.fn();
export const MarkdownRenderer = { render: vi.fn() };
export const setIcon = vi.fn();
export const editorInfoField = Symbol("editorInfoField");

export class Plugin {
	addCommand = vi.fn();
	addSettingTab = vi.fn();
	registerEvent = vi.fn();
	registerView = vi.fn();
}

export const debounce = <Args extends readonly object[]>(fn: (...args: Args) => void) =>
	Object.assign(
		(...args: Args) => {
			fn(...args);
		},
		{ cancel: vi.fn() }
	);

export const normalizePath = (path: string): string =>
	path.split("\\").join("/").split("/").filter(Boolean).join("/");

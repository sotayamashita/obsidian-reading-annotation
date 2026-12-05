import { normalizePath, PluginSettingTab } from "obsidian";
import type { App, SettingDefinitionItem } from "obsidian";

import { ANNOTATION_DIR } from "./annotation-types";
import type ReadingAnnotationPlugin from "./main";

const hasControlCharacter = (path: string) => {
	for (const ch of path) {
		if (ch < " ") {
			return true;
		}
	}
	return false;
};
const isDirectoryString = (value: unknown): value is string => typeof value === "string";

export const hasStoredDirectory = (data: unknown): data is { annotationDirectory: string } =>
	typeof data === "object" &&
	data !== null &&
	"annotationDirectory" in data &&
	isDirectoryString(data.annotationDirectory);

export const normalizeAnnotationDirectory = (value: string | null | undefined): string => {
	const trimmed = value?.trim() ?? "";
	if (trimmed === "") {
		return ANNOTATION_DIR;
	}

	const path = trimmed.split("\\").join("/");
	if (
		path.startsWith("/") ||
		/[:*?"<>|]/u.test(path) ||
		hasControlCharacter(path) ||
		path.split("/").some((part) => part === "." || part === "..")
	) {
		throw new Error("Enter a folder path relative to the vault.");
	}

	return normalizePath(path);
};

export class AnnotationSettingTab extends PluginSettingTab {
	private readonly plugin: ReadingAnnotationPlugin;
	constructor(app: App, plugin: ReadingAnnotationPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	private readonly definitions: SettingDefinitionItem[] = [
		{
			control: {
				key: "annotationDirectory",
				placeholder: ANNOTATION_DIR,
				type: "folder",
				validate: (value) => {
					let message: string | undefined;
					try {
						normalizeAnnotationDirectory(value);
					} catch (error) {
						message = error instanceof Error ? error.message : "Invalid folder path.";
					}
					return message;
				},
			},
			desc: "Annotations will be saved in this folder.",
			name: "Annotation folder location",
		},
	];
	override getSettingDefinitions(): SettingDefinitionItem[] {
		return this.definitions;
	}

	override getControlValue(_key: string): string {
		return this.plugin.annotationDirectory;
	}

	override setControlValue: PluginSettingTab["setControlValue"] = async (_key, value) => {
		await this.plugin.setAnnotationDirectory(isDirectoryString(value) ? value : ANNOTATION_DIR);
	};
}

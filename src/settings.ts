import { Modal, Notice, normalizePath, PluginSettingTab, Setting } from "obsidian";
import type { App, SettingDefinitionItem } from "obsidian";

import type { AnnotationType } from "./annotation-types";
import { ANNOTATION_DIR, ANNOTATION_TYPES, badgeTextColor } from "./annotation-types";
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

const hasStoredDirectory = (data: unknown): data is { annotationDirectory: string } =>
	typeof data === "object" &&
	data !== null &&
	"annotationDirectory" in data &&
	isDirectoryString(data.annotationDirectory);

type StoredLabel = Pick<AnnotationType, "id" | "label" | "color">;

export const isLabelColor = (color: unknown): color is string =>
	typeof color === "string" && /^#[a-f\d]{6}$/iu.test(color);

export const isLabelText = (label: unknown): label is string =>
	typeof label === "string" && label.trim() !== "" && !/[\r\n]/u.test(label);

const isStoredLabel = (value: unknown): value is StoredLabel =>
	typeof value === "object" &&
	value !== null &&
	"id" in value &&
	typeof value.id === "string" &&
	/^\w+$/u.test(value.id) &&
	"label" in value &&
	isLabelText(value.label) &&
	"color" in value &&
	isLabelColor(value.color);

const hasStoredLabels = (data: unknown): data is { annotationTypes: unknown[] } =>
	typeof data === "object" &&
	data !== null &&
	"annotationTypes" in data &&
	Array.isArray(data.annotationTypes);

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

export const readAnnotationSettings = async (plugin: Pick<ReadingAnnotationPlugin, "loadData">) => {
	const data: unknown = await plugin.loadData();
	const types = new Map<string, AnnotationType>(ANNOTATION_TYPES.map((type) => [type.id, type]));
	if (hasStoredLabels(data)) {
		for (const { id, label, color } of data.annotationTypes.filter(isStoredLabel)) {
			types.set(id, { color, icon: types.get(id)?.icon ?? "tag", id, label: label.trim() });
		}
	}
	return {
		annotationDirectory: normalizeAnnotationDirectory(
			hasStoredDirectory(data) ? data.annotationDirectory : null
		),
		annotationTypes: [...types.values()],
	};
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
		return [
			...this.definitions,
			{
				addItem: {
					action: () => {
						this.editLabel();
					},
					name: "Add label",
				},
				heading: "Annotation labels",
				items: this.plugin.annotationTypes.map((type) => ({
					name: type.label,
					render: (setting) => {
						setting.nameEl.empty();
						const badge = setting.nameEl.createSpan({
							cls: "reading-annotation-badge",
							text: type.label,
						});
						badge.style.setProperty("--ra-label-color", type.color);
						badge.style.setProperty("--ra-badge-text", badgeTextColor(type.color));
						setting.addExtraButton((button) =>
							button
								.setIcon("pencil")
								.setTooltip(`Edit ${type.label}`)
								.onClick(() => {
									this.editLabel(type);
								})
						);
					},
				})),
				type: "list",
			},
		];
	}

	private editLabel(type?: AnnotationType): void {
		const modal = new Modal(this.app);
		modal.setTitle(type ? "Edit label" : "Add label");
		let label = type?.label ?? "";
		let color = type?.color ?? "#419586";
		const id = type?.id ?? `label${crypto.randomUUID().split("-").join("")}`;
		new Setting(modal.contentEl).setName("Label name").addText((input) => {
			input.inputEl.setAttribute("aria-label", "Label name");
			input.setValue(label).onChange((value) => {
				label = value;
			});
		});
		const colorSetting = new Setting(modal.contentEl).setName("Color");
		colorSetting.addColorPicker((picker) => {
			picker.setValue(color).onChange((value) => {
				color = value;
			});
		});
		colorSetting.controlEl.querySelector("input")?.setAttribute("aria-label", "Label color");
		new Setting(modal.contentEl).addButton((button) => {
			button
				.setButtonText("Save")
				.setCta()
				.onClick(async () => {
					button.setDisabled(true);
					try {
						await this.plugin.saveLabel(id, label, color);
						this.update();
						modal.close();
					} catch (error) {
						void new Notice(
							error instanceof Error ? error.message : "Could not save label."
						);
						button.setDisabled(false);
					}
				});
		});
		modal.open();
	}

	override getControlValue(_key: string): string {
		return this.plugin.annotationDirectory;
	}

	override setControlValue: PluginSettingTab["setControlValue"] = async (_key, value) => {
		await this.plugin.setAnnotationDirectory(isDirectoryString(value) ? value : ANNOTATION_DIR);
	};
}

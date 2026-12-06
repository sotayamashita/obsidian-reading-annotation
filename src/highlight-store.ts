import { TFile } from "obsidian";
import type { Vault } from "obsidian";

import { parseAnnotationFile } from "./annotation-parser";
import type { AnnotationEntry } from "./annotation-parser";
import { ANNOTATION_DIR } from "./annotation-types";
import { getAnnotationPath } from "./annotation-writer";

export interface HighlightStore {
	getAnnotations: (sourcePath: string) => AnnotationEntry[];
	refreshForPath: (sourcePath: string) => Promise<void>;
	onDidChange: (listener: (sourcePath: string) => void) => () => void;
}

const entriesEqual = (a: AnnotationEntry[], b: AnnotationEntry[]): boolean =>
	a.length === b.length &&
	a.every((entry, index) => {
		const other = b[index];
		return (
			other !== undefined &&
			entry.quote === other.quote &&
			entry.type === other.type &&
			entry.comment === other.comment &&
			entry.blockId === other.blockId
		);
	});

export const createHighlightStore = (
	vault: Pick<Vault, "cachedRead" | "getAbstractFileByPath">,
	getDirectory = () => ANNOTATION_DIR
): HighlightStore => {
	const cache = new Map<string, AnnotationEntry[]>();
	const listeners = new Set<(sourcePath: string) => void>();

	const notify = (sourcePath: string): void => {
		for (const listener of listeners) {
			listener(sourcePath);
		}
	};

	return {
		getAnnotations(sourcePath: string): AnnotationEntry[] {
			return cache.get(sourcePath) ?? [];
		},

		onDidChange(listener: (sourcePath: string) => void): () => void {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},

		async refreshForPath(sourcePath: string): Promise<void> {
			const annotationPath = getAnnotationPath(sourcePath, getDirectory());
			const file = vault.getAbstractFileByPath(annotationPath);

			if (!(file instanceof TFile)) {
				const hadEntries = cache.has(sourcePath);
				cache.delete(sourcePath);
				if (hadEntries) {
					notify(sourcePath);
				}
				return;
			}

			const content = await vault.cachedRead(file);
			if (
				annotationPath !== getAnnotationPath(sourcePath, getDirectory()) ||
				vault.getAbstractFileByPath(annotationPath) !== file
			) {
				return;
			}
			const entries = parseAnnotationFile(content);
			const previous = cache.get(sourcePath);

			if (previous && entriesEqual(previous, entries)) {
				return;
			}

			cache.set(sourcePath, entries);
			notify(sourcePath);
		},
	};
};

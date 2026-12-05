import { TFile, TFolder } from "obsidian";
import type { Vault } from "obsidian";

import { ANNOTATION_DIR } from "./annotation-types";
import type { AnnotationType } from "./annotation-types";

const BLOCK_ID_PREFIX = "ann-";
export const BLOCK_ID_PATTERN = /\s\^(?<id>ann-[a-z0-9]+)$/u;
export const CALLOUT_HEADER_PATTERN = /^(?<prefix>>\s*)\[!(?:\w+)\].*/mu;

export const generateBlockId = (text: string): string => {
	let hash = 0;
	for (let i = 0; i < text.length; i += 1) {
		const char = text.charAt(i).codePointAt(0) ?? 0;
		hash = Math.imul(hash, 31) + char;
		hash = Math.imul(hash, 1);
	}
	return `${BLOCK_ID_PREFIX}${Math.abs(hash).toString(36)}`;
};

const BLOCK_ID_SCAN_PATTERN = /\^ann-[a-z0-9]+/gu;

export const extractBlockIds = (content: string): Set<string> => {
	const ids = new Set<string>();
	for (const token of content.match(BLOCK_ID_SCAN_PATTERN) ?? []) {
		ids.add(token.slice(1));
	}
	return ids;
};

/**
 * Make a block id unique within a file. generateBlockId hashes the quote text,
 * so identical (or hash-colliding) selections would otherwise share an id —
 * which makes a single type change rewrite all of them and `#^id` deep links
 * ambiguous. When the base id is taken, append a base36 suffix until it is free.
 */
export const ensureUniqueBlockId = (baseId: string, existingIds: Set<string>): string => {
	if (!existingIds.has(baseId)) {
		return baseId;
	}
	for (let n = 2; ; n += 1) {
		const candidate = `${baseId}${n.toString(36)}`;
		if (!existingIds.has(candidate)) {
			return candidate;
		}
	}
};

export const extractAnnotationSource = (content: string): string | null => {
	const match = /^source:\s*"\[\[(?<source>[^\]]+)\]\]"/mu.exec(content);
	return match?.groups?.["source"] ?? null;
};

export const getAnnotationPath = (sourcePath: string, directory = ANNOTATION_DIR): string => {
	const fileName = sourcePath.split("/").pop() ?? sourcePath;
	return `${directory}/${fileName}`;
};

export const toBlockquote = (text: string): string =>
	text
		.split("\n")
		.map((line) => `> ${line}`)
		.join("\n");

export const formatEntry = (
	selectedText: string,
	annotationType: AnnotationType,
	comment: string,
	blockId: string = generateBlockId(selectedText)
): string => {
	const quotedLines = toBlockquote(selectedText).split("\n");
	// Attach the block id to the last non-empty quote line. A selection that
	// ends in a newline yields a trailing "> " line, and a block ref on a blank
	// line is not a valid Obsidian block-reference target — so drop those first.
	while (quotedLines.length > 1 && quotedLines.slice(-1).includes("> ")) {
		quotedLines.pop();
	}
	const lastIdx = quotedLines.length - 1;
	quotedLines[lastIdx] = `${quotedLines[lastIdx] ?? ""} ^${blockId}`;
	const withBlockId = quotedLines.join("\n");

	const calloutHeader = `> [!${annotationType.id}] ${annotationType.label}`;
	const calloutBody = comment.trim() === "" ? ">" : toBlockquote(comment);

	return `${withBlockId}\n\n${calloutHeader}\n${calloutBody}`;
};

export const formatFrontmatter = (sourcePath: string): string => {
	const sourceWithoutExt = sourcePath.replace(/\.md$/u, "");
	const date = new Date().toISOString().slice(0, 10);
	return `---\nsource: "[[${sourceWithoutExt}]]"\ndate: ${date}\ntype: reading-annotation\n---`;
};

type AnnotationVault = Pick<Vault, "getAbstractFileByPath" | "process" | "create" | "createFolder">;

const appendUniqueEntry = async (
	vault: AnnotationVault,
	file: TFile,
	sourcePath: string,
	selectedText: string,
	annotationType: AnnotationType,
	comment: string
): Promise<void> => {
	await vault.process(file, (existingContent) => {
		const owner = extractAnnotationSource(existingContent);
		const current = sourcePath.replace(/\.md$/u, "");
		if (owner !== null && owner !== current) {
			throw new Error(
				`Annotation file "${file.path}" already belongs to a different note ("${owner}"). ` +
					`Rename one of the same-named notes to annotate this one.`
			);
		}
		const blockId = ensureUniqueBlockId(
			generateBlockId(selectedText),
			extractBlockIds(existingContent)
		);
		const entry = formatEntry(selectedText, annotationType, comment, blockId);
		return `${existingContent}\n\n---\n\n${entry}`;
	});
};

export const writeAnnotation = async (
	vault: AnnotationVault,
	sourcePath: string,
	selectedText: string,
	annotationType: AnnotationType,
	comment: string,
	directory = ANNOTATION_DIR
): Promise<void> => {
	const annotationPath = getAnnotationPath(sourcePath, directory);
	const existing = vault.getAbstractFileByPath(annotationPath);

	if (existing instanceof TFile) {
		await appendUniqueEntry(vault, existing, sourcePath, selectedText, annotationType, comment);
		return;
	}

	if (!(vault.getAbstractFileByPath(directory) instanceof TFolder)) {
		try {
			await vault.createFolder(directory);
		} catch (error) {
			if (!(vault.getAbstractFileByPath(directory) instanceof TFolder)) {
				throw error;
			}
		}
	}

	const content = `${formatFrontmatter(sourcePath)}\n\n${formatEntry(selectedText, annotationType, comment)}`;
	try {
		await vault.create(annotationPath, content);
	} catch (error) {
		const file = vault.getAbstractFileByPath(annotationPath);
		if (file instanceof TFile) {
			await appendUniqueEntry(vault, file, sourcePath, selectedText, annotationType, comment);
		} else {
			throw error;
		}
	}
};

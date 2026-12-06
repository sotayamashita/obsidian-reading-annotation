import { parseBlock } from "./annotation-parser";
import type { AnnotationEntry } from "./annotation-parser";
import type { AnnotationType } from "./annotation-types";
import { getAnnotationType } from "./annotation-types";
import { toBlockquote, CALLOUT_HEADER_PATTERN } from "./annotation-writer";

const escapeRegExp = (text: string): string => {
	let escaped = "";
	for (const character of text) {
		if (/[.*+?^${}()|[\]\\]/u.test(character)) {
			escaped += "\\";
		}
		escaped += character;
	}
	return escaped;
};

export const replaceAnnotationType = (
	content: string,
	blockId: string,
	newTypeId: string,
	types?: readonly AnnotationType[]
): string => {
	if (!blockId) {
		return content;
	}
	const newType = getAnnotationType(newTypeId, types);
	const label = newType ? ` ${newType.label}` : "";
	// Match the exact block-id token, not a prefix of a longer id, so changing
	// one annotation's type never rewrites a sibling whose id extends this one
	// (e.g. "ann-1" must not match "ann-1x").
	const idRegex = new RegExp(`\\^${escapeRegExp(blockId)}(?![a-z0-9])`, "u");
	const blocks = content.split(/\n---\n/u);
	const result = blocks.map((block) => {
		const match = idRegex.exec(block);
		if (!match) {
			return block;
		}
		// The callout header always follows the block-id line, so only rewrite
		// the part after the id. This avoids clobbering a quote line that itself
		// starts with "[!word]" (which would destroy the quote and the ^id).
		const splitAt = match.index + match[0].length;
		const head = block.slice(0, splitAt);
		const tail = block.slice(splitAt);
		return (
			head +
			tail.replace(
				CALLOUT_HEADER_PATTERN,
				(_header, prefix: string) => `${prefix}[!${newTypeId}]${label}`
			)
		);
	});
	return result.join("\n---\n");
};

const findEntry = (parts: string[], entry: AnnotationEntry): number => {
	const matches: number[] = [];
	for (let position = 0; position < parts.length; position += 2) {
		const block = parts[position] ?? "";
		const current = parseBlock(block);
		if (
			current.blockId === entry.blockId &&
			current.quote === entry.quote &&
			current.type === entry.type &&
			current.comment === entry.comment
		) {
			matches.push(position);
		}
	}
	const [index] = matches;
	if (matches.length !== 1 || index === undefined) {
		throw new Error("Annotation has changed. Reopen it and try again.");
	}
	return index;
};

export const changeAnnotation = (
	content: string,
	entry: AnnotationEntry,
	edit?: { type: AnnotationType; comment: string }
): string => {
	const newline = content.includes("\r\n") ? "\r\n" : "\n";
	const normalized = content.split(newline).join("\n");
	const header = /^---\n[\s\S]*?\n---(?:\n|$)/u.exec(normalized)?.[0];
	if (header === undefined) {
		throw new Error("Annotation file has no frontmatter.");
	}
	const parts = normalized.slice(header.length).split(/(?<divider>\n{1,2}---\n{1,2})/u);
	const index = findEntry(parts, entry);
	const block = parts[index] ?? "";
	// Only replace the quoted entry; preserve hand-written notes around it.
	const region = /^(?<quote>>[^\n]*(?:\n>[^\n]*)*\n\s*\n)> \[!\w+\][^\n]*(?:\n>[^\n]*)*/mu;
	const match = region.exec(block);
	if (!match) {
		throw new Error("Could not locate the annotation.");
	}
	const replacement = edit
		? `${match.groups?.["quote"] ?? ""}> [!${edit.type.id}] ${edit.type.label}\n${edit.comment.trim() ? toBlockquote(edit.comment) : ">"}`
		: "";
	const updated =
		block.slice(0, match.index) + replacement + block.slice(match.index + match[0].length);
	if (updated.trim()) {
		parts[index] = updated;
	} else if (index === 0) {
		parts.splice(0, 2, parts.length > 1 ? updated : "");
	} else {
		parts.splice(index - 1, 2);
	}
	return (header + parts.join("")).split("\n").join(newline);
};

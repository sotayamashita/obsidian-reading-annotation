import { BLOCK_ID_PATTERN, CALLOUT_HEADER_PATTERN } from "./annotation-writer";

export interface AnnotationEntry {
	quote: string;
	type: string;
	comment: string;
	blockId: string;
}

export const parseBlockquoteLine = (line: string): string | null => {
	if (line.startsWith("> ")) {
		return line.slice(2);
	}
	return line === ">" ? "" : null;
};

// The writer puts the reference on the last quote line. Older files can have
// it on an earlier line. A literal ^ann-id inside a quote can look identical.
export const findBlockReference = (lines: readonly string[]) => {
	let reference: { index: number; id: string; quote: string } | undefined;
	for (const [index, line] of lines.entries()) {
		if (line.trim() === "") {
			break;
		}
		const text = parseBlockquoteLine(line.replace(/\r$/u, ""));
		const match = text?.match(BLOCK_ID_PATTERN);
		const id = match?.groups?.["id"];
		if (text !== null && match && id !== undefined) {
			const candidate = { id, index, quote: text.slice(0, match.index) };
			if (lines[index + 1]?.trim() === "") {
				const afterQuote = lines.slice(index + 2).find((rest) => rest.trim() !== "");
				if (afterQuote !== undefined && CALLOUT_HEADER_PATTERN.test(afterQuote)) {
					return candidate;
				}
			}
			reference ??= candidate;
		}
	}
	return reference;
};

export const parseBlock = (block: string): AnnotationEntry => {
	const lines = block.trim().split("\n");
	const quote: string[] = [];
	const reference = findBlockReference(lines);
	let index = 0;
	for (const line of lines) {
		index += 1;
		if (line.trim() === "") {
			break;
		}
		const text = parseBlockquoteLine(line);
		if (text === null) {
			continue;
		}
		if (reference?.index === index - 1) {
			quote.push(reference.quote);
			break;
		}
		quote.push(text);
	}
	const rest = lines
		.slice(index)
		.map(parseBlockquoteLine)
		.filter((line) => line !== null);
	const header = /^\s*\[!(?<type>\w+)\]/u;
	const headerIndex = rest.findIndex((line) => header.test(line));
	const trailingQuote = headerIndex === -1 ? rest : rest.slice(0, headerIndex);
	return {
		blockId: reference?.id ?? "",
		comment:
			headerIndex === -1
				? ""
				: rest
						.slice(headerIndex + 1)
						.join("\n")
						.trim(),
		quote: [...quote, ...trailingQuote].join("\n").trim(),
		type: rest[headerIndex]?.match(header)?.groups?.["type"] ?? "",
	};
};

export const parseAnnotationFile = (content: string): AnnotationEntry[] => {
	const normalized = content.split("\r\n").join("\n");
	const body = /^---\n[\s\S]*?\n---\n(?<body>[\s\S]*)$/u.exec(normalized)?.groups?.["body"];
	if (body === undefined) {
		return [];
	}
	return body
		.split(/\n---\n/u)
		.filter((block) => /^>/mu.test(block))
		.map(parseBlock);
};

import { BLOCK_ID_PATTERN } from "./annotation-writer";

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

export const parseBlock = (block: string): AnnotationEntry => {
	const lines = block.trim().split("\n");
	const quote: string[] = [];
	let blockId = "";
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
		const match = text.match(BLOCK_ID_PATTERN);
		quote.push(match ? text.slice(0, match.index) : text);
		if (match) {
			blockId = match.groups?.["id"] ?? "";
			break;
		}
	}
	const rest = lines
		.slice(index)
		.map(parseBlockquoteLine)
		.filter((line) => line !== null);
	const header = /^\s*\[!(?<type>\w+)\]/u;
	const headerIndex = rest.findIndex((line) => header.test(line));
	const trailingQuote = headerIndex === -1 ? rest : rest.slice(0, headerIndex);
	return {
		blockId,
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

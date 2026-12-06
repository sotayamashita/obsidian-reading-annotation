const WHITESPACE = /\s+/gu;
const SINGLE_WHITESPACE = /\s/u;

export const normalizeWhitespace = (text: string): string => text.replace(WHITESPACE, " ").trim();

const isWhitespace = (char: string): boolean => SINGLE_WHITESPACE.test(char);

/**
 * Builds a position map: walks `original` and produces an array `pos` of length
 * `normalized.length + 1`, where `pos[i]` is the original index corresponding to
 * the i-th normalized character. `pos[normalized.length]` is the original index
 * just past the last non-trailing-whitespace character.
 *
 * Internal whitespace runs collapse to a single space at the original position
 * of the first whitespace char in the run. Leading/trailing whitespace is skipped.
 */
const buildPositionMap = (original: string): number[] => {
	const pos: number[] = [];
	let i = 0;

	while (i < original.length && isWhitespace(original.charAt(i))) {
		i += 1;
	}

	while (i < original.length) {
		if (isWhitespace(original.charAt(i))) {
			let j = i;
			while (j < original.length && isWhitespace(original.charAt(j))) {
				j += 1;
			}
			if (j === original.length) {
				break;
			}
			pos.push(i);
			i = j;
		} else {
			pos.push(i);
			i += 1;
		}
	}
	pos.push(i);
	return pos;
};

const mapWithPositions = (
	pos: number[],
	normalizedStart: number,
	normalizedEnd: number
): { from: number; to: number } | null => {
	const maxNormalized = pos.length - 1;
	if (normalizedStart < 0 || normalizedEnd > maxNormalized || normalizedStart > normalizedEnd) {
		return null;
	}
	const from = pos[normalizedStart];
	const to = pos[normalizedEnd];
	return from === undefined || to === undefined ? null : { from, to };
};

export const mapNormalizedRange = (
	originalText: string,
	normalizedStart: number,
	normalizedEnd: number
): { from: number; to: number } | null =>
	mapWithPositions(buildPositionMap(originalText), normalizedStart, normalizedEnd);

export interface AnnotationRange {
	from: number;
	to: number;
	type: string;
}

export const highlightClass = (type: string): string =>
	`reading-annotation-hl reading-annotation-hl-${type}`;

/**
 * Find every occurrence of every entry's quote within `docText` (whitespace-
 * insensitive) and return the original-text ranges sorted in document order.
 * Shared by the editor decorations and the reading-mode post-processor so the
 * match semantics stay in one place.
 */
export const findAnnotationRanges = (
	entries: readonly { quote: string; type: string }[],
	docText: string
): AnnotationRange[] => {
	const normalizedDoc = normalizeWhitespace(docText);
	const pos = buildPositionMap(docText);
	const ranges: AnnotationRange[] = [];

	for (const entry of entries) {
		const normalizedQuote = normalizeWhitespace(entry.quote);
		if (normalizedQuote === "") {
			continue;
		}

		let searchFrom = 0;
		while (searchFrom < normalizedDoc.length) {
			const matchIndex = normalizedDoc.indexOf(normalizedQuote, searchFrom);
			if (matchIndex === -1) {
				break;
			}
			const range = mapWithPositions(pos, matchIndex, matchIndex + normalizedQuote.length);
			if (range) {
				ranges.push({ ...range, type: entry.type });
			}
			searchFrom = matchIndex + normalizedQuote.length;
		}
	}

	ranges.sort((a, b) => a.from - b.from || a.to - b.to);
	return ranges;
};

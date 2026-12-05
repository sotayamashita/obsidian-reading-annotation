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

export const mapNormalizedRange = (
	originalText: string,
	normalizedStart: number,
	normalizedEnd: number
): { from: number; to: number } | null => {
	const pos = buildPositionMap(originalText);
	const maxNormalized = pos.length - 1;
	if (normalizedStart < 0 || normalizedEnd > maxNormalized || normalizedStart > normalizedEnd) {
		return null;
	}
	const from = pos[normalizedStart];
	const to = pos[normalizedEnd];
	return from === undefined || to === undefined ? null : { from, to };
};

/**
 * Find every occurrence of `normalizedQuote` within `normalizedDoc` and map each
 * back to an original-text range (shifted by `offset`). Shared by the editor
 * decorations and the reading-mode post-processor so the match semantics stay
 * in one place.
 */
export const findQuoteRanges = (
	normalizedDoc: string,
	docText: string,
	normalizedQuote: string,
	offset: number
): { from: number; to: number }[] => {
	const ranges: { from: number; to: number }[] = [];

	let searchFrom = 0;
	while (searchFrom < normalizedDoc.length) {
		const matchIndex = normalizedDoc.indexOf(normalizedQuote, searchFrom);
		if (matchIndex === -1) {
			break;
		}

		const originalRange = mapNormalizedRange(
			docText,
			matchIndex,
			matchIndex + normalizedQuote.length
		);

		if (originalRange) {
			ranges.push({
				from: originalRange.from + offset,
				to: originalRange.to + offset,
			});
		}

		searchFrom = matchIndex + normalizedQuote.length;
	}

	return ranges;
};

const SENTENCE_BOUNDARIES = ["。", ". "];

/**
 * Append a closing `**` when the input has an odd number of bold markers,
 * so a truncation that lands mid-emphasis still renders as valid markdown.
 * Single `*` is left alone because it collides with list markers and is
 * harder to disambiguate; we only handle the common bold case.
 */
const closeDanglingBold = (text: string): string => {
	const matches = text.match(/\*\*/gu);
	if (matches && matches.length % 2 === 1) {
		return `${text}**`;
	}
	return text;
};

/**
 * Truncate a quote at the latest sentence boundary that still fits within
 * `limit` characters, so we don't chop mid-sentence. Falls back to a hard
 * character cut when no boundary exists before the limit.
 */
export const truncateQuote = (quote: string, limit: number): string => {
	if (quote.length <= limit) {
		return quote;
	}

	const window = quote.slice(0, limit + 1);
	let cut = -1;
	for (const boundary of SENTENCE_BOUNDARIES) {
		const idx = window.lastIndexOf(boundary);
		if (idx !== -1) {
			const end = idx + boundary.length;
			if (end > cut) {
				cut = end;
			}
		}
	}

	const sliced = cut > 0 ? quote.slice(0, cut) : quote.slice(0, limit);
	return `${closeDanglingBold(sliced.replace(/\s+$/u, ""))}…`;
};

import { ANNOTATION_DIR, getAnnotationType, isAnnotationPath } from "./annotation-types";
import type { HighlightStore } from "./highlight-store";
import { findAnnotationRanges, highlightClass } from "./text-match";

interface TextSegment {
	node: Text;
	start: number;
	text: string;
}

const isTextNode = (node: Node): node is Text => node.nodeType === Node.TEXT_NODE;

const collectTextSegments = (el: HTMLElement): TextSegment[] => {
	const segments: TextSegment[] = [];
	const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	let offset = 0;

	let node = walker.nextNode();
	while (node !== null && isTextNode(node)) {
		const text = node.textContent ?? "";
		segments.push({ node, start: offset, text });
		offset += text.length;
		node = walker.nextNode();
	}

	return segments;
};

const wrapMatchInSegments = (
	segments: TextSegment[],
	matchStart: number,
	matchEnd: number,
	cssClass: string,
	color: string | undefined
): void => {
	for (const segment of segments) {
		const { ownerDocument } = segment.node;
		const segEnd = segment.start + segment.text.length;
		if (segEnd <= matchStart || segment.start >= matchEnd) {
			continue;
		}

		const overlapStart = Math.max(0, matchStart - segment.start);
		const overlapEnd = Math.min(segment.text.length, matchEnd - segment.start);

		const span = ownerDocument.createElement("span");
		span.className = cssClass;
		span.style.setProperty("--ra-label-color", color ?? "var(--text-muted)");
		if (overlapStart === 0 && overlapEnd === segment.text.length) {
			segment.node.parentNode?.replaceChild(span, segment.node);
			span.append(segment.node);
		} else {
			const before = segment.text.slice(0, overlapStart);
			const match = segment.text.slice(overlapStart, overlapEnd);
			const after = segment.text.slice(overlapEnd);

			const frag = ownerDocument.createDocumentFragment();

			if (before) {
				frag.append(before);
			}

			span.textContent = match;
			frag.append(span);

			if (after) {
				frag.append(after);
			}

			segment.node.parentNode?.replaceChild(frag, segment.node);
		}
	}
};

export const highlightPostProcessor =
	(
		store: Pick<HighlightStore, "getAnnotations">,
		getDirectory = () => ANNOTATION_DIR,
		getColor: (id: string) => string | undefined = (id) => getAnnotationType(id)?.color
	): ((el: HTMLElement, ctx: { sourcePath: string }) => void) =>
	(el: HTMLElement, ctx: { sourcePath: string }) => {
		if (isAnnotationPath(ctx.sourcePath, getDirectory())) {
			return;
		}

		const entries = store.getAnnotations(ctx.sourcePath);
		if (entries.length === 0) {
			return;
		}

		const segments = collectTextSegments(el);
		if (segments.length === 0) {
			return;
		}

		// Collect every match range first (all entries, every occurrence) against
		// the stable full text, before any DOM mutation.
		const fullText = segments.map((s) => s.text).join("");
		const ranges = findAnnotationRanges(entries, fullText);

		// Apply non-overlapping ranges. Re-collect segments before each wrap:
		// wrapMatchInSegments replaces text nodes, so a cached segments array
		// would point at detached nodes and silently drop a later highlight that
		// lands in the same original text node.
		let lastTo = -1;
		for (const range of ranges) {
			if (range.from < lastTo) {
				continue;
			}
			wrapMatchInSegments(
				collectTextSegments(el),
				range.from,
				range.to,
				highlightClass(range.type),
				getColor(range.type)
			);
			lastTo = range.to;
		}
	};

import { RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { Decoration, ViewPlugin } from "@codemirror/view";
import type { DecorationSet, EditorView, ViewUpdate } from "@codemirror/view";
import { editorInfoField } from "obsidian";

import { ANNOTATION_DIR, isAnnotationPath } from "./annotation-types";
import type { HighlightStore } from "./highlight-store";
import { findQuoteRanges, normalizeWhitespace } from "./text-match";

const refreshHighlightsEffect = StateEffect.define();

const refreshHighlightsField = StateField.define<number>({
	create() {
		return 0;
	},
	update(value, tr) {
		for (const effect of tr.effects) {
			if (effect.is(refreshHighlightsEffect)) {
				return value + 1;
			}
		}
		return value;
	},
});

export const dispatchRefreshHighlights = (view: EditorView): void => {
	view.dispatch({ effects: refreshHighlightsEffect.of(null) });
};

export const createHighlightExtension = (
	store: HighlightStore,
	getDirectory = () => ANNOTATION_DIR
): Extension => {
	const buildDecorations = (view: EditorView): DecorationSet => {
		const info = view.state.field(editorInfoField);
		const filePath = info?.file?.path;
		if (
			filePath === undefined ||
			filePath === "" ||
			isAnnotationPath(filePath, getDirectory())
		) {
			return Decoration.none;
		}

		const entries = store.getAnnotations(filePath);
		if (entries.length === 0) {
			return Decoration.none;
		}

		const allRanges: { from: number; to: number; type: string }[] = [];

		// Search the whole document, not each visible range slice: a quote
		// that straddles a viewport (or fold) boundary is split across
		// slices and would otherwise never match.
		const docText = view.state.doc.toString();
		const normalizedDoc = normalizeWhitespace(docText);

		for (const entry of entries) {
			const normalizedQuote = normalizeWhitespace(entry.quote);
			if (normalizedQuote === "") {
				continue;
			}

			const ranges = findQuoteRanges(normalizedDoc, docText, normalizedQuote, 0);
			for (const range of ranges) {
				allRanges.push({ ...range, type: entry.type });
			}
		}

		// CodeMirror requires decorations in document order
		allRanges.sort((a, b) => a.from - b.from || a.to - b.to);

		const builder = new RangeSetBuilder<Decoration>();
		for (const range of allRanges) {
			builder.add(
				range.from,
				range.to,
				Decoration.mark({
					class: `reading-annotation-hl reading-annotation-hl-${range.type}`,
				})
			);
		}

		return builder.finish();
	};

	const highlightPlugin = ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = buildDecorations(view);
			}

			update(update: ViewUpdate): void {
				const hasRefreshEffect = update.transactions.some((tr) =>
					tr.effects.some((e) => e.is(refreshHighlightsEffect))
				);

				// Decorations are computed over the whole document, so they do
				// not depend on the viewport — only rebuild when the text or the
				// annotation set actually changes.
				if (update.docChanged || hasRefreshEffect) {
					this.decorations = buildDecorations(update.view);
				}
			}
		},
		{
			decorations: (v) => v.decorations,
		}
	);

	return [refreshHighlightsField, highlightPlugin];
};

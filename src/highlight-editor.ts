import { RangeSetBuilder, StateEffect } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { Decoration, ViewPlugin } from "@codemirror/view";
import type { DecorationSet, EditorView, ViewUpdate } from "@codemirror/view";
import { editorInfoField } from "obsidian";

import { ANNOTATION_DIR, getAnnotationType, isAnnotationPath } from "./annotation-types";
import type { HighlightStore } from "./highlight-store";
import { findAnnotationRanges, highlightClass } from "./text-match";

const refreshHighlightsEffect = StateEffect.define();

export const dispatchRefreshHighlights = (view: EditorView): void => {
	view.dispatch({ effects: refreshHighlightsEffect.of(null) });
};

export const createHighlightExtension = (
	store: HighlightStore,
	getDirectory = () => ANNOTATION_DIR,
	getColor: (id: string) => string | undefined = (id) => getAnnotationType(id)?.color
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

		// Search the whole document, not each visible range slice: a quote
		// that straddles a viewport (or fold) boundary is split across
		// slices and would otherwise never match.
		const ranges = findAnnotationRanges(entries, view.state.doc.toString());

		const builder = new RangeSetBuilder<Decoration>();
		for (const range of ranges) {
			builder.add(
				range.from,
				range.to,
				Decoration.mark({
					attributes: {
						style: `--ra-label-color: ${getColor(range.type) ?? "var(--text-muted)"}`,
					},
					class: highlightClass(range.type),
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

	return highlightPlugin;
};

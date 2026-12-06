import { describe, expect, it, vi } from "vitest";

import { ANNOTATION_TYPES } from "./annotation-types";
import { normalizeAnnotationDirectory, readAnnotationSettings } from "./settings";

describe("annotation directory setting", () => {
	it.each([undefined, null, "", "   "])("uses the existing default for %s", (value) => {
		expect(normalizeAnnotationDirectory(value)).toBe("annotation");
	});

	it("normalizes a nested vault path", () => {
		expect(normalizeAnnotationDirectory(" Reading//Annotations/ ")).toBe("Reading/Annotations");
		expect(normalizeAnnotationDirectory("Reading\\Annotations")).toBe("Reading/Annotations");
	});

	it.each(["/tmp/notes", "../notes", "notes/../other", "./notes", "C:\\notes", "notes?"])(
		"rejects an invalid directory: %s",
		(path) => {
			expect(() => normalizeAnnotationDirectory(path)).toThrow();
		}
	);
});

describe("annotation label settings", () => {
	it("keeps all six original labels when upgrading a folder-only configuration", async () => {
		const settings = await readAnnotationSettings({
			loadData: vi.fn().mockResolvedValue({ annotationDirectory: "Reading" }),
		});
		expect(settings).toEqual({
			annotationDirectory: "Reading",
			annotationTypes: ANNOTATION_TYPES,
		});
	});

	it("loads renamed and custom labels by ID without losing defaults to invalid entries", async () => {
		const custom = { color: "#a1b2c3", id: "labelabc", label: " 再読 " };
		const settings = await readAnnotationSettings({
			loadData: vi.fn().mockResolvedValue({
				annotationTypes: [
					{ ...custom, id: "note" },
					custom,
					{ ...custom, id: "bad-id" },
					{ ...custom, color: "bad", id: "note" },
					null,
				],
			}),
		});
		expect(settings.annotationTypes).toHaveLength(7);
		expect(settings.annotationTypes.slice(-2)).toEqual([
			{ ...custom, icon: "pencil", id: "note", label: "再読" },
			{ ...custom, icon: "tag", label: "再読" },
		]);
	});
});

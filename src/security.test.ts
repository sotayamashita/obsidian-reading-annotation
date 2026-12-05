import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const SOURCE_FILES = [
	"src/main.ts",
	"src/annotation-types.ts",
	"src/annotation-modal.ts",
	"src/annotation-writer.ts",
	"src/annotation-view.ts",
	"src/annotation-header.ts",
	"src/annotation-updater.ts",
];

const DANGEROUS_PATTERNS = [
	{ label: "eval(", pattern: /\beval\s*\(/u },
	{ label: "new Function(", pattern: /\bnew\s+Function\s*\(/u },
	{ label: ".innerHTML", pattern: /\.innerHTML\b/u },
	{ label: ".outerHTML", pattern: /\.outerHTML\b/u },
	{ label: ".insertAdjacentHTML", pattern: /\.insertAdjacentHTML\b/u },
];

describe("static security guardrails", () => {
	for (const file of SOURCE_FILES) {
		describe(file, () => {
			const content = readFileSync(new URL(`../${file}`, import.meta.url), "utf-8");

			for (const { pattern, label } of DANGEROUS_PATTERNS) {
				it(`does not use ${label}`, () => {
					expect(content).not.toMatch(pattern);
				});
			}
		});
	}
});

import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";

export default defineConfig({
	env: {
		browser: true,
		node: true,
	},
	extends: [core, antiSlop],
	ignorePatterns: [...(core.ignorePatterns ?? []), ".agents/**", ".claude/**", "main.js"],
	jsPlugins: [
		{
			name: "obsidianmd",
			specifier: "eslint-plugin-obsidianmd",
		},
		"oxlint-plugin-complexity",
	],
	options: {
		typeAware: true,
	},
	overrides: [
		{
			files: ["src/settings.ts"],
			// Obsidian loads untyped JSON and supplies untyped values to the settings tab.
			rules: { "anti-slop/no-runtime-typeof": ["error", { allowInTypeGuards: true }] },
		},
		{
			files: ["src/**/*.ts"],
			rules: {
				"no-alert": "error",
				"no-console": [
					"error",
					{
						allow: ["warn", "error", "debug"],
					},
				],
				"no-eval": "error",
				"no-implied-eval": "error",
				"obsidianmd/commands/no-command-in-command-id": "error",
				"obsidianmd/commands/no-command-in-command-name": "error",
				"obsidianmd/commands/no-default-hotkeys": "error",
				"obsidianmd/commands/no-plugin-id-in-command-id": "error",
				"obsidianmd/commands/no-plugin-name-in-command-name": "error",
				"obsidianmd/detach-leaves": "error",
				"obsidianmd/hardcoded-config-path": "error",
				"obsidianmd/no-forbidden-elements": "error",
				"obsidianmd/no-sample-code": "error",
				"obsidianmd/no-static-styles-assignment": "error",
				"obsidianmd/no-tfile-tfolder-cast": "error",
				"obsidianmd/object-assign": "error",
				"obsidianmd/platform": "error",
				"obsidianmd/prefer-abstract-input-suggest": "error",
				"obsidianmd/regex-lookbehind": "error",
				"obsidianmd/sample-names": "error",
				"obsidianmd/settings-tab/no-manual-html-headings": "error",
				"obsidianmd/settings-tab/no-problematic-settings-headings": "error",
				"obsidianmd/ui/sentence-case": [
					"error",
					{
						enforceCamelCaseLower: true,
					},
				],
				"obsidianmd/validate-license": ["error"],
				"obsidianmd/validate-manifest": "error",
				"obsidianmd/vault/iterate": "error",
				"typescript/no-explicit-any": [
					"error",
					{
						fixToUnknown: true,
					},
				],
			},
		},
	],
	rules: {
		complexity: "off",
		"complexity/complexity": "error",
		"no-param-reassign": [
			"error",
			{
				props: true,
			},
		],
	},
});

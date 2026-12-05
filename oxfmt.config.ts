import { defineConfig } from "oxfmt";
import preset from "ultracite/oxfmt";

export default defineConfig({
	...preset,
	ignorePatterns: [
		...(preset.ignorePatterns ?? []),
		".agents/**",
		".claude/**",
		"AGENTS.md",
		"CLAUDE.md",
		"README.md",
		"pnpm-lock.yaml",
		"main.js",
	],
	printWidth: 100,
	sortPackageJson: false,
	tabWidth: 4,
	useTabs: true,
});

import type { KnipConfig } from "knip";

export default {
	entry: ["src/**/*.test.ts"],
	// Obsidianがエントリーポイントを読み込み、hkがCLIを呼び出す。
	ignoreDependencies: ["@commitlint/cli"],
	project: ["src/**/*.ts", "*.{ts,mts,mjs,js}"],
} satisfies KnipConfig;

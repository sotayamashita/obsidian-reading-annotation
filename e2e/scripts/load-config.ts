import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

import * as z from "zod/mini";

const singleLine = z.string().check(
	z.regex(/^[^\r\n]+$/u),
	z.refine((value) => value.trim() !== "")
);
const configSchema = z.object({
	caseDir: singleLine,
	obsidianCommand: singleLine,
	obsidianVaultPath: singleLine,
	reportDir: singleLine,
});

const readConfig = (repositoryPath: string) => {
	const configPath = path.resolve(repositoryPath, "e2e/config.json");
	const config = configSchema.parse(JSON.parse(readFileSync(configPath, "utf-8")));

	const command = config.obsidianCommand;
	const isCommandName = !command.includes("/");
	assert.ok(
		isCommandName || path.isAbsolute(command),
		"obsidianCommand: use a command name or an absolute executable path"
	);

	const vaultPath = config.obsidianVaultPath;
	assert.ok(path.isAbsolute(vaultPath), "obsidianVaultPath: use an absolute path");
	assert.notEqual(
		path.resolve(vaultPath),
		path.parse(vaultPath).root,
		"obsidianVaultPath: the filesystem root cannot be a test vault"
	);
	assert.notEqual(
		vaultPath,
		"/absolute/path/to/reading-annotation-test",
		"obsidianVaultPath: replace the example with your test vault path"
	);

	for (const field of ["reportDir", "caseDir"] as const) {
		const directory = config[field];
		assert.ok(!path.isAbsolute(directory), `${field}: use a path relative to the repository`);
		assert.ok(
			!directory.split("/").includes(".."),
			`${field}: parent traversal is not allowed`
		);
	}

	const caseDirectory = path.resolve(repositoryPath, config.caseDir);
	assert.ok(statSync(caseDirectory).isDirectory(), "caseDir: expected an existing directory");

	return config;
};

const readPluginId = (repositoryPath: string): string => {
	const manifestPath = path.resolve(repositoryPath, "manifest.json");
	return z.object({ id: singleLine }).parse(JSON.parse(readFileSync(manifestPath, "utf-8"))).id;
};

const repositoryPath = process.cwd();
const config = readConfig(repositoryPath);
const pluginId = readPluginId(repositoryPath);

// Keep this order in sync with the Bash read block in e2e/scripts/session.sh.
// Standard output contains only these values so paths are never evaluated as shell code.
const shellValues = [
	repositoryPath,
	config.obsidianCommand,
	config.obsidianVaultPath,
	path.basename(config.obsidianVaultPath),
	path.resolve(repositoryPath, config.reportDir),
	path.resolve(repositoryPath, config.caseDir),
	pluginId,
];

console.log(shellValues.join("\n"));

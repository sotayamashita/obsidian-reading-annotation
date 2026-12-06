import { TFile, TFolder } from "obsidian";

const makeFile = (path: string) => Object.assign(new TFile(), { path });

export const makeVault = (initial: Record<string, string> = {}) => {
	const files = new Map(Object.entries(initial));
	const folders = new Set<string>();
	const vault = {
		create: async (p: string, data: string) => {
			await Promise.resolve();
			if (files.has(p)) {
				throw new Error("exists");
			}
			files.set(p, data);
			return makeFile(p);
		},
		createFolder: async (p: string) => {
			await Promise.resolve();
			if (folders.has(p)) {
				throw new Error("folder exists");
			}
			folders.add(p);
			return new TFolder();
		},
		files,
		getAbstractFileByPath: (p: string) => {
			if (folders.has(p)) {
				return new TFolder();
			}
			return files.has(p) ? makeFile(p) : null;
		},
		process: async (file: TFile, update: (content: string) => string) => {
			await Promise.resolve();
			const current = files.get(file.path);
			if (current === undefined) {
				throw new Error("missing file");
			}
			const result = update(current);
			files.set(file.path, result);
			return result;
		},
	};
	return vault;
};

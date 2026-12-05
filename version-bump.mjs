import { readFileSync, writeFileSync } from "node:fs";

import * as z from "zod/mini";

const targetVersion = z.string().check(z.minLength(1)).parse(process.env.npm_package_version);

// read minAppVersion from manifest.json and bump version to target version
const manifest = z
	.looseObject({ minAppVersion: z.string(), version: z.string() })
	.parse(JSON.parse(readFileSync("manifest.json", "utf-8")));
const { minAppVersion } = manifest;
manifest.version = targetVersion;
writeFileSync("manifest.json", JSON.stringify(manifest, null, "\t"));

// update versions.json with target version and minAppVersion from manifest.json
// but only if the target version is not already in versions.json
const versions = z
	.record(z.string(), z.string())
	.parse(JSON.parse(readFileSync("versions.json", "utf-8")));
if (!Object.values(versions).includes(minAppVersion)) {
	versions[targetVersion] = minAppVersion;
	writeFileSync("versions.json", JSON.stringify(versions, null, "\t"));
}

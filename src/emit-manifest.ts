import type { EmittedFile } from "./emit-template.js";
import type { PermissionCoverage } from "./permission-sets.js";

export const MANIFEST_FILE_NAME = "permission-manifest.json";

export function emitManifest(coverage: PermissionCoverage): EmittedFile {
	return {
		fileName: MANIFEST_FILE_NAME,
		content: `${JSON.stringify(coverage, null, 2)}\n`,
	};
}

export function emitPackageJson(
	packageName: string,
	packageVersion: string,
	fileNames: string[],
): EmittedFile {
	const exports = Object.fromEntries(
		[...new Set(fileNames)]
			.sort((a, b) => a.localeCompare(b))
			.map((fileName) => [`./${fileName}`, `./${fileName}`]),
	);

	return {
		fileName: "package.json",
		content: `${JSON.stringify(
			{
				name: packageName,
				version: packageVersion,
				type: "module",
				exports,
			},
			null,
			2,
		)}\n`,
	};
}

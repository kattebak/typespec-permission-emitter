import type { EmitContext } from "@typespec/compiler";
import { emitFile, resolvePath } from "@typespec/compiler";
import { emitManifest, emitPackageJson } from "./emit-manifest.js";
import type { EmittedFile } from "./emit-template.js";
import { emitPolicyTemplate } from "./emit-template.js";
import type { PermissionEmitterOptions } from "./lib.js";
import { collectMutatingOperations } from "./mutations.js";
import { resolveCoverage, validateCoverage } from "./permission-sets.js";

export async function $onEmit(
	context: EmitContext<PermissionEmitterOptions>,
): Promise<void> {
	const mutations = collectMutatingOperations(
		context.program,
		context.program.getGlobalNamespaceType(),
	);
	const coverage = resolveCoverage(
		context.program,
		mutations,
		context.options,
		context.emitterOutputDir,
	);

	if (!validateCoverage(context.program, mutations, coverage)) return;
	if (
		coverage.permissionSets.length === 0 &&
		coverage.tlmOnlyActions.length === 0
	)
		return;

	const files: EmittedFile[] = [
		emitManifest(coverage),
		...coverage.permissionSets.map(emitPolicyTemplate),
	];

	const packageName = context.options["package-name"];
	const packageVersion = context.options["package-version"];
	if (packageName && packageVersion) {
		files.push(
			emitPackageJson(
				packageName,
				packageVersion,
				files.map((file) => file.fileName),
			),
		);
	}

	for (const file of files) {
		await emitFile(context.program, {
			path: resolvePath(context.emitterOutputDir, file.fileName),
			content: file.content,
		});
	}
}

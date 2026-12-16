export {
	$permissionSet,
	$tlmOnly,
	collectDeclaredPermissionSets,
	getPermissionSet,
	isTlmOnly,
	namespace,
	type PermissionSetTarget,
	resolvePermissionSet,
} from "./decorators.js";
export { emitManifest, MANIFEST_FILE_NAME } from "./emit-manifest.js";
export { type EmittedFile, emitPolicyTemplate } from "./emit-template.js";
export { $onEmit } from "./emitter.js";
export { $lib, type PermissionEmitterOptions } from "./lib.js";
export {
	collectMutatingOperations,
	isMutatingVerb,
	type MutatingOperation,
} from "./mutations.js";
export {
	type PermissionManifest,
	type PermissionSetEntry,
	resolveCoverage,
	resolveServiceName,
	templatePath,
	validateCoverage,
} from "./permission-sets.js";

import { fileURLToPath } from "node:url";
import { resolvePath } from "@typespec/compiler";
import {
	createTestLibrary,
	type TypeSpecTestLibrary,
} from "@typespec/compiler/testing";

export const PermissionEmitterTestLibrary: TypeSpecTestLibrary =
	createTestLibrary({
		name: "@kattebak/typespec-permission-emitter",
		packageRoot: resolvePath(fileURLToPath(import.meta.url), "../../../"),
		typespecFileFolder: "tsp",
		jsFileFolder: "dist",
	});

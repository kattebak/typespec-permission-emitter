import assert from "node:assert/strict";
import type { Diagnostic, Program } from "@typespec/compiler";
import {
	type BasicTestRunner,
	createTestHost,
	createTestWrapper,
} from "@typespec/compiler/testing";
import { HttpTestLibrary } from "@typespec/http/testing";
import type { PermissionEmitterOptions } from "../lib.js";
import {
	collectMutatingOperations,
	type MutatingOperation,
} from "../mutations.js";
import {
	type PermissionManifest,
	resolveCoverage,
	validateCoverage,
} from "../permission-sets.js";
import { PermissionEmitterTestLibrary } from "./index.js";

export async function createPermissionRunner(): Promise<BasicTestRunner> {
	const host = await createTestHost({
		libraries: [HttpTestLibrary, PermissionEmitterTestLibrary],
	});

	return createTestWrapper(host, {
		autoImports: ["@typespec/http", "@kattebak/typespec-permission-emitter"],
		autoUsings: ["TypeSpec.Http", "Kattebak.Permissions"],
	});
}

export interface CompiledFixture {
	program: Program;
	mutations: MutatingOperation[];
}

export async function compileFixture(code: string): Promise<CompiledFixture> {
	const runner = await createPermissionRunner();
	const diagnostics = await runner.diagnose(code);
	assert.deepEqual(
		diagnostics.filter((diagnostic) => diagnostic.severity === "error"),
		[],
	);

	return {
		program: runner.program,
		mutations: collectMutatingOperations(
			runner.program,
			runner.program.getGlobalNamespaceType(),
		),
	};
}

export const TEST_OUTPUT_DIR = "/build/products-permissions";

export async function coverageOf(
	code: string,
	options: PermissionEmitterOptions = {},
): Promise<PermissionManifest> {
	const { program, mutations } = await compileFixture(code);
	return resolveCoverage(program, mutations, options, TEST_OUTPUT_DIR);
}

export interface GateResult {
	valid: boolean;
	diagnostics: Diagnostic[];
	codes: string[];
}

export async function gateOf(
	code: string,
	options: PermissionEmitterOptions = {},
): Promise<GateResult> {
	const { program, mutations } = await compileFixture(code);
	const before = program.diagnostics.length;
	const coverage = resolveCoverage(
		program,
		mutations,
		options,
		TEST_OUTPUT_DIR,
	);
	const valid = validateCoverage(program, mutations, coverage);
	const diagnostics = program.diagnostics.slice(before);

	return {
		valid,
		diagnostics,
		codes: diagnostics.map((diagnostic) =>
			diagnostic.code.replace("@kattebak/typespec-permission-emitter/", ""),
		),
	};
}

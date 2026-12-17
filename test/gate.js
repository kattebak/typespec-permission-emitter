import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import test from "node:test";

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");

function compile(fixture) {
	rmSync(`build/${fixture}-permissions`, { recursive: true, force: true });
	const result = spawnSync(
		"npx",
		[
			"tsp",
			"compile",
			`test/${fixture}/main.tsp`,
			"--config",
			`test/${fixture}/tspconfig.yaml`,
		],
		{
			encoding: "utf8",
			env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
		},
	);

	return {
		status: result.status,
		output: `${result.stdout}${result.stderr}`.replace(ANSI, ""),
		emitted: existsSync(`build/${fixture}-permissions`),
	};
}

test("a permission set with an empty action list fails the compile", () => {
	const { status, output, emitted } = compile("empty-set");

	assert.notEqual(status, 0);
	assert.ok(
		output.includes(
			"@kattebak/typespec-permission-emitter/empty-permission-set",
		),
		output,
	);
	assert.ok(
		output.includes(
			"permission set ProductsPermission.ProductHeadRead covers no mutating operation",
		),
		output,
	);
	assert.equal(emitted, false);
});

function readEmitted(fixture, fileName) {
	return JSON.parse(
		readFileSync(`build/${fixture}-permissions/${fileName}`, "utf8"),
	);
}

test("a mutation with no permission set is left out of every set", () => {
	const { status, output } = compile("uncovered");

	assert.equal(status, 0, output);
	assert.deepEqual(readEmitted("uncovered", "permission-manifest.json"), {
		service: "uncovered",
		permissionSets: [
			{
				permissionSetId: "ProductCatalogueEdit",
				description:
					"Create and edit products, terms presets and trade templates.",
				actions: ["createProduct"],
				policyTemplate: "templates/ProductCatalogueEdit.cedar",
			},
		],
	});
});

test("a service with mutations and no permission set emits a manifest with no set", () => {
	const { status, output } = compile("no-sets");

	assert.equal(status, 0, output);
	assert.deepEqual(readEmitted("no-sets", "permission-manifest.json"), {
		service: "no-sets",
		permissionSets: [],
	});
});

test("an operation with no set sharing a Cedar action ID with a permission set fails the compile", () => {
	const { status, output, emitted } = compile("action-overlap");

	assert.notEqual(status, 0);
	assert.ok(
		output.includes(
			"error @kattebak/typespec-permission-emitter/conflicting-action-id: operation createProduct in namespace ProductImportGraphQLOperations carries no @permissionSet but emits Cedar action createProduct, which permission set ProductCatalogueEdit grants.",
		),
		output,
	);
	assert.equal(emitted, false);
});

test("a read-only service with a permission set emits nothing", () => {
	const { status, output, emitted } = compile("read-only");

	assert.equal(status, 0, output);
	assert.equal(emitted, false);
});

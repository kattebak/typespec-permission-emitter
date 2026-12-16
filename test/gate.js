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

test("an uncovered mutation fails the compile and emits nothing", () => {
	const { status, output, emitted } = compile("uncovered");

	assert.notEqual(status, 0);
	assert.ok(
		output.includes(
			"error @kattebak/typespec-permission-emitter/uncovered-mutation: operation createCharacteristic (POST /characteristics) carries neither @permissionSet nor @tlmOnly. Add @permissionSet, or @tlmOnly for a write only the TLM makes, to the operation or to namespace CharacteristicGraphQLOperations.",
		),
		output,
	);
	assert.equal(emitted, false);
});

test("a service with mutations and no permission set fails the compile", () => {
	const { status, output, emitted } = compile("no-sets");

	assert.notEqual(status, 0);
	assert.ok(
		output.includes("@kattebak/typespec-permission-emitter/no-permission-sets"),
		output,
	);
	assert.ok(
		output.includes('service "no-sets" declares 1 mutating operations'),
		output,
	);
	assert.equal(emitted, false);
});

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

test("a TLM-only service emits a manifest with no set and its TLM-only actions", () => {
	const { status, output } = compile("tlm-only");

	assert.equal(status, 0, output);
	assert.deepEqual(readEmitted("tlm-only", "permission-manifest.json"), {
		service: "markets",
		permissionSets: [],
		tlmOnlyActions: ["createMarketInstrument", "publishMarketPrice"],
	});
	assert.deepEqual(readEmitted("tlm-only", "package.json").exports, {
		"./permission-manifest.json": "./permission-manifest.json",
	});
});

test("a TLM-only operation next to a permission set counts as covered", () => {
	const { status, output } = compile("mixed");
	const manifest = readEmitted("mixed", "permission-manifest.json");

	assert.equal(status, 0, output);
	assert.deepEqual(manifest.permissionSets[0].actions, ["createProduct"]);
	assert.deepEqual(manifest.tlmOnlyActions, ["importProduct"]);
});

test("a @tlmOnly operation inside a @permissionSet namespace fails the compile and names both sites", () => {
	const { status, output, emitted } = compile("conflicting");

	assert.notEqual(status, 0);
	assert.ok(
		output.includes(
			"error @kattebak/typespec-permission-emitter/conflicting-coverage: operation importProduct (POST /products) is covered by permission set ProductsPermission.ProductCatalogueEdit (from namespace ProductGraphQLOperations) and by @tlmOnly (from operation importProduct). Remove one: a TLM-only operation belongs to no permission set.",
		),
		output,
	);
	assert.equal(emitted, false);
});

test("a TLM-only operation sharing a Cedar action ID with a permission set fails the compile", () => {
	const { status, output, emitted } = compile("action-overlap");

	assert.notEqual(status, 0);
	assert.ok(
		output.includes(
			"error @kattebak/typespec-permission-emitter/conflicting-action-id: TLM-only operation createProduct in namespace ProductImportGraphQLOperations emits Cedar action createProduct, which permission set ProductCatalogueEdit also grants.",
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

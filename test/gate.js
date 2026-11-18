import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import test from "node:test";

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");

function compile(fixture) {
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
			"error @kattebak/typespec-permission-emitter/uncovered-mutation: operation createCharacteristic (POST /characteristics) carries no @permissionSet. Add @permissionSet to the operation or to namespace CharacteristicGraphQLOperations.",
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

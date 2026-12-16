import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const EMIT_DIR = "build/products-permissions";
const PACKAGE_EMIT_DIR = "build/products-permissions-package";

test("emits one manifest and one template per permission set", async () => {
	const root = (await readdir(EMIT_DIR)).sort();
	const templates = (await readdir(`${EMIT_DIR}/templates`)).sort();

	assert.deepEqual(root, ["permission-manifest.json", "templates"]);
	assert.deepEqual(templates, [
		"CharacteristicLifecycle.cedar",
		"ProductCatalogueEdit.cedar",
		"ProductSpecificationEdit.cedar",
	]);
});

test("manifest names the service, the sets, their docs and their actions", async () => {
	const manifest = JSON.parse(
		await readFile(`${EMIT_DIR}/permission-manifest.json`, "utf8"),
	);

	assert.deepEqual(manifest, {
		service: "products",
		permissionSets: [
			{
				permissionSetId: "ProductCatalogueEdit",
				description:
					"Create and edit products, terms presets and trade templates.",
				actions: ["createProduct", "updateProduct", "createTermsPreset"],
				policyTemplate: "templates/ProductCatalogueEdit.cedar",
			},
			{
				permissionSetId: "ProductSpecificationEdit",
				description:
					"Create and edit component specifications, leg specifications and characteristics.",
				actions: ["createCharacteristic"],
				policyTemplate: "templates/ProductSpecificationEdit.cedar",
			},
			{
				permissionSetId: "CharacteristicLifecycle",
				description:
					"Activate, disable and rename a characteristic the catalogue already uses.",
				actions: ["disableCharacteristic", "activateCharacteristic"],
				policyTemplate: "templates/CharacteristicLifecycle.cedar",
			},
		],
		tlmOnlyActions: [],
	});
});

test("a read-only namespace contributes no action and no set", async () => {
	const manifest = JSON.parse(
		await readFile(`${EMIT_DIR}/permission-manifest.json`, "utf8"),
	);
	const actions = manifest.permissionSets.flatMap((set) => set.actions);

	assert.ok(!actions.includes("listProducts"));
	assert.ok(!actions.includes("getProduct"));
	assert.ok(!actions.includes("listProductHeads"));
});

test("template carries the ?principal slot and the Mutation resource", async () => {
	const template = await readFile(
		`${EMIT_DIR}/templates/ProductCatalogueEdit.cedar`,
		"utf8",
	);

	assert.equal(
		template,
		`permit (
  principal in ?principal,
  action in [
    OpsFabric::Action::"createProduct",
    OpsFabric::Action::"updateProduct",
    OpsFabric::Action::"createTermsPreset"
  ],
  resource == OpsFabric::Type::"Mutation"
);
`,
	);
});

test("an operation set replaces the set of its namespace", async () => {
	const lifecycle = await readFile(
		`${EMIT_DIR}/templates/CharacteristicLifecycle.cedar`,
		"utf8",
	);
	const specification = await readFile(
		`${EMIT_DIR}/templates/ProductSpecificationEdit.cedar`,
		"utf8",
	);

	assert.ok(lifecycle.includes('OpsFabric::Action::"disableCharacteristic"'));
	assert.ok(lifecycle.includes('OpsFabric::Action::"activateCharacteristic"'));
	assert.ok(
		!specification.includes('OpsFabric::Action::"disableCharacteristic"'),
	);
	assert.ok(
		specification.includes('OpsFabric::Action::"createCharacteristic"'),
	);
});

test("package-name and package-version write the emitted package", async () => {
	const packageJson = JSON.parse(
		await readFile(`${PACKAGE_EMIT_DIR}/package.json`, "utf8"),
	);

	assert.equal(packageJson.name, "@stxgroup/products-permissions");
	assert.equal(packageJson.version, "0.0.1");
	assert.deepEqual(packageJson.exports, {
		"./permission-manifest.json": "./permission-manifest.json",
		"./templates/CharacteristicLifecycle.cedar":
			"./templates/CharacteristicLifecycle.cedar",
		"./templates/ProductCatalogueEdit.cedar":
			"./templates/ProductCatalogueEdit.cedar",
		"./templates/ProductSpecificationEdit.cedar":
			"./templates/ProductSpecificationEdit.cedar",
	});
});

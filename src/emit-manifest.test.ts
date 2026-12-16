import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emitManifest, emitPackageJson } from "./emit-manifest.js";

const COVERAGE = {
	service: "products",
	permissionSets: [
		{
			permissionSetId: "ProductCatalogueEdit",
			description:
				"Create and edit products, terms presets and trade templates.",
			actions: ["createProduct", "updateProduct", "createTermsPreset"],
			policyTemplate: "templates/ProductCatalogueEdit.cedar",
		},
	],
	tlmOnlyActions: ["createMarketInstrument"],
};

describe("emitManifest", () => {
	it("names the service, the set, its description, its actions and its template", () => {
		const file = emitManifest(COVERAGE);

		assert.equal(file.fileName, "permission-manifest.json");
		assert.deepEqual(JSON.parse(file.content), {
			service: "products",
			permissionSets: [
				{
					permissionSetId: "ProductCatalogueEdit",
					description:
						"Create and edit products, terms presets and trade templates.",
					actions: ["createProduct", "updateProduct", "createTermsPreset"],
					policyTemplate: "templates/ProductCatalogueEdit.cedar",
				},
			],
			tlmOnlyActions: ["createMarketInstrument"],
		});
	});
});

describe("emitPackageJson", () => {
	it("exports every emitted artifact under its own subpath", () => {
		const file = emitPackageJson("@stxgroup/products-permissions", "0.0.1", [
			"permission-manifest.json",
			"templates/ProductCatalogueEdit.cedar",
		]);

		assert.deepEqual(JSON.parse(file.content), {
			name: "@stxgroup/products-permissions",
			version: "0.0.1",
			type: "module",
			exports: {
				"./permission-manifest.json": "./permission-manifest.json",
				"./templates/ProductCatalogueEdit.cedar":
					"./templates/ProductCatalogueEdit.cedar",
			},
		});
	});
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emitPackageJson } from "./emit-manifest.js";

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

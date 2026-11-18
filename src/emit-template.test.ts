import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emitPolicyTemplate } from "./emit-template.js";

describe("emitPolicyTemplate", () => {
	it("writes one template per set, with a ?principal slot and the Mutation resource", () => {
		const file = emitPolicyTemplate({
			permissionSetId: "ProductCatalogueEdit",
			description: "Create and edit products.",
			actions: ["createProduct", "updateProduct", "createTermsPreset"],
			policyTemplate: "templates/ProductCatalogueEdit.cedar",
		});

		assert.equal(file.fileName, "templates/ProductCatalogueEdit.cedar");
		assert.equal(
			file.content,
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

	it("writes a single action without a trailing comma", () => {
		const file = emitPolicyTemplate({
			permissionSetId: "CharacteristicLifecycle",
			description: "",
			actions: ["disableCharacteristic"],
			policyTemplate: "templates/CharacteristicLifecycle.cedar",
		});

		assert.match(
			file.content,
			/action in \[\n {4}OpsFabric::Action::"disableCharacteristic"\n {2}\],/,
		);
	});
});

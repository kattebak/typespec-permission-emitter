import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isMutatingVerb } from "./mutations.js";
import { compileFixture } from "./testing/fixtures.js";

describe("isMutatingVerb", () => {
	it("accepts POST, PUT, PATCH and DELETE and rejects the read verbs", () => {
		assert.equal(isMutatingVerb("post"), true);
		assert.equal(isMutatingVerb("PUT"), true);
		assert.equal(isMutatingVerb("patch"), true);
		assert.equal(isMutatingVerb("delete"), true);
		assert.equal(isMutatingVerb("get"), false);
		assert.equal(isMutatingVerb("head"), false);
	});
});

describe("collectMutatingOperations", () => {
	it("skips the reads in a namespace and keeps the four mutating verbs", async () => {
		const { mutations } = await compileFixture(`
      model Product { productId: string; }

      enum ProductsPermission { ProductCatalogueEdit }

      @route("/products")
      @permissionSet(ProductsPermission.ProductCatalogueEdit)
      namespace ProductGraphQLOperations {
        @get op listProducts(): Product[];
        @get op getProduct(@path productId: string): Product;
        @post op createProduct(@body input: Product): Product;
        @put op replaceProduct(@path productId: string, @body input: Product): Product;
        @patch op updateProduct(@path productId: string, @body input: Product): Product;
        @delete op deleteProduct(@path productId: string): void;
      }
    `);

		assert.deepEqual(
			mutations.map((mutation) => mutation.name),
			["createProduct", "replaceProduct", "updateProduct", "deleteProduct"],
		);
	});

	it("resolves the verb, the route and the enclosing namespace of a mutation", async () => {
		const { mutations } = await compileFixture(`
      model Characteristic { characteristicId: string; }

      enum ProductsPermission { CharacteristicLifecycle }

      @route("/characteristics")
      @permissionSet(ProductsPermission.CharacteristicLifecycle)
      namespace CharacteristicGraphQLOperations {
        @route("/{characteristicId}/disable")
        @post
        op disableCharacteristic(@path characteristicId: string): Characteristic;
      }
    `);

		assert.deepEqual(mutations, [
			{
				operation: mutations[0].operation,
				name: "disableCharacteristic",
				verb: "POST",
				path: "/characteristics/{characteristicId}/disable",
				namespaceName: "CharacteristicGraphQLOperations",
				coverage: mutations[0].coverage,
			},
		]);
		assert.equal(mutations[0].coverage.kind, "PermissionSet");
	});

	it("collects a mutation declared in an interface", async () => {
		const { mutations } = await compileFixture(`
      model Product { productId: string; }

      enum ProductsPermission { ProductCatalogueEdit }

      @permissionSet(ProductsPermission.ProductCatalogueEdit)
      namespace Api {
        @route("/products")
        interface Products {
          @post createProduct(@body input: Product): Product;
          @get getProduct(@path productId: string): Product;
        }
      }
    `);

		assert.deepEqual(
			mutations.map((mutation) => [mutation.name, mutation.namespaceName]),
			[["createProduct", "Api"]],
		);
	});
});

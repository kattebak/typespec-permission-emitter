import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveServiceName } from "./permission-sets.js";
import { coverageOf, gateOf } from "./testing/fixtures.js";

const PRODUCTS = `
  model Product { productId: string; }
  model Characteristic { characteristicId: string; }

  enum ProductsPermission {
    @doc("Create and edit products, terms presets and trade templates.")
    ProductCatalogueEdit,

    @doc("Activate, disable and rename a characteristic the catalogue already uses.")
    CharacteristicLifecycle,
  }

  @route("/products")
  @permissionSet(ProductsPermission.ProductCatalogueEdit)
  namespace ProductGraphQLOperations {
    @get op listProducts(): Product[];
    @post op createProduct(@body input: Product): Product;
    @patch op updateProduct(@path productId: string, @body input: Product): Product;
  }

  @route("/characteristics")
  @permissionSet(ProductsPermission.ProductCatalogueEdit)
  namespace CharacteristicGraphQLOperations {
    @post op createCharacteristic(@body input: Characteristic): Characteristic;

    @route("/{characteristicId}/disable")
    @post
    @permissionSet(ProductsPermission.CharacteristicLifecycle)
    op disableCharacteristic(@path characteristicId: string): Characteristic;
  }
`;

describe("resolveCoverage", () => {
	it("gives an operation the set of its namespace, and an operation set wins over it", async () => {
		const coverage = await coverageOf(PRODUCTS, {
			"package-name": "@stxgroup/products-permissions",
		});

		assert.deepEqual(coverage.permissionSets, [
			{
				permissionSetId: "ProductCatalogueEdit",
				description:
					"Create and edit products, terms presets and trade templates.",
				actions: ["createProduct", "updateProduct", "createCharacteristic"],
				policyTemplate: "templates/ProductCatalogueEdit.cedar",
			},
			{
				permissionSetId: "CharacteristicLifecycle",
				description:
					"Activate, disable and rename a characteristic the catalogue already uses.",
				actions: ["disableCharacteristic"],
				policyTemplate: "templates/CharacteristicLifecycle.cedar",
			},
		]);
	});

	it("takes the set of the nearest enclosing namespace", async () => {
		const coverage = await coverageOf(`
      model Product { productId: string; }

      enum ProductsPermission { Outer, Inner }

      @permissionSet(ProductsPermission.Outer)
      namespace Catalogue {
        @route("/products")
        @post op createProduct(@body input: Product): Product;

        @route("/drafts")
        @permissionSet(ProductsPermission.Inner)
        namespace Drafts {
          @post op createDraft(@body input: Product): Product;
        }
      }
    `);

		assert.deepEqual(
			coverage.permissionSets.map((set) => [set.permissionSetId, set.actions]),
			[
				["Outer", ["createProduct"]],
				["Inner", ["createDraft"]],
			],
		);
	});

	it("leaves the description empty when the member carries no @doc", async () => {
		const coverage = await coverageOf(`
      model Product { productId: string; }

      enum ProductsPermission { ProductCatalogueEdit }

      @route("/products")
      @permissionSet(ProductsPermission.ProductCatalogueEdit)
      namespace Products {
        @post op createProduct(@body input: Product): Product;
      }
    `);

		assert.equal(coverage.permissionSets[0].description, "");
	});
});

describe("resolveServiceName", () => {
	it("falls back to the emitter output directory when package-name is absent", () => {
		assert.equal(
			resolveServiceName({}, "/build/products-permissions"),
			"products",
		);
	});

	it("strips the scope and the -permissions suffix from package-name", () => {
		assert.equal(
			resolveServiceName(
				{ "package-name": "@stxgroup/products-permissions" },
				"/build/ignored",
			),
			"products",
		);
		assert.equal(resolveServiceName({ "package-name": "tlm" }, "/x"), "tlm");
	});
});

describe("validateCoverage", () => {
	it("passes a spec where every mutation carries a set", async () => {
		const { valid, codes } = await gateOf(PRODUCTS);

		assert.equal(valid, true);
		assert.deepEqual(codes, []);
	});

	it("passes a spec that declares no mutation at all", async () => {
		const { valid, codes } = await gateOf(`
      model Product { productId: string; }

      @route("/products")
      namespace Products {
        @get op listProducts(): Product[];
      }
    `);

		assert.equal(valid, true);
		assert.deepEqual(codes, []);
	});

	it("reports uncovered-mutation naming the operation, the route and the namespace", async () => {
		const { valid, codes, diagnostics } = await gateOf(`
      model Product { productId: string; }

      enum ProductsPermission { ProductCatalogueEdit }

      @route("/products")
      @permissionSet(ProductsPermission.ProductCatalogueEdit)
      namespace ProductGraphQLOperations {
        @post op createProduct(@body input: Product): Product;
      }

      @route("/characteristics")
      namespace CharacteristicGraphQLOperations {
        @post op createCharacteristic(@body input: Product): Product;
      }
    `);

		assert.equal(valid, false);
		assert.deepEqual(codes, ["uncovered-mutation"]);
		assert.equal(
			diagnostics[0].message,
			"operation createCharacteristic (POST /characteristics) carries neither @permissionSet nor @tlmOnly. Add @permissionSet, or @tlmOnly for a write only the TLM makes, to the operation or to namespace CharacteristicGraphQLOperations.",
		);
	});

	it("reports no-permission-sets once for a service that declares none", async () => {
		const { valid, codes, diagnostics } = await gateOf(
			`
      model Product { productId: string; }

      @route("/products")
      namespace Products {
        @post op createProduct(@body input: Product): Product;
        @delete op deleteProduct(@path productId: string): void;
      }
    `,
			{ "package-name": "@stxgroup/products-permissions" },
		);

		assert.equal(valid, false);
		assert.deepEqual(codes, ["no-permission-sets"]);
		assert.match(
			diagnostics[0].message,
			/service "products" declares 2 mutating operations and no @permissionSet/,
		);
	});

	it("reports empty-permission-set for a set that covers only reads", async () => {
		const { valid, codes, diagnostics } = await gateOf(`
      model Product { productId: string; }

      enum ProductsPermission { ProductCatalogueEdit, ProductHeadRead }

      @route("/products")
      @permissionSet(ProductsPermission.ProductCatalogueEdit)
      namespace Products {
        @post op createProduct(@body input: Product): Product;
      }

      @route("/product-heads")
      @permissionSet(ProductsPermission.ProductHeadRead)
      namespace ProductHeads {
        @get op listProductHeads(): Product[];
      }
    `);

		assert.equal(valid, false);
		assert.deepEqual(codes, ["empty-permission-set"]);
		assert.match(
			diagnostics[0].message,
			/permission set ProductsPermission\.ProductHeadRead covers no mutating operation/,
		);
	});
});
